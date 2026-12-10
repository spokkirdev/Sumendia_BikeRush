"""
Bike Rush · pipeline de análisis y modelado.

1. Explora hour.csv y extrae tendencias (patrones) del histórico.
2. Entrena un estimador de `cnt` (árbol de decisión) con validación cronológica
   (último 20 % del tiempo como prueba) y calcula su MAE frente a referencias.
3. Exporta a JSON el árbol entrenado y las tendencias para que la web
   haga la estimación en el navegador, sin servidor.

Uso:  uv run python analysis/pipeline.py
"""
from __future__ import annotations

import hashlib
import itertools
import json
import re
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import TimeSeriesSplit
from sklearn.tree import DecisionTreeRegressor

# Tildes y símbolos (°, ·, ±) siempre en UTF-8, también en consolas de Windows (cp1252).
# Los JSON se escriben con escapes \uXXXX (solo ASCII), así que se leen bien con cualquier codificación.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "hour.csv"
OUT = ROOT / "web" / "src" / "data"
# Predicciones de scikit-learn para todos los escenarios que admite la interfaz: la prueba
# web/test/model.test.js comprueba que el árbol recorrido en el navegador da exactamente lo mismo.
PARITY = ROOT / "web" / "test" / "fixtures" / "model-parity.json"

# Variables de entrada. NUNCA usamos `casual` ni `registered` (son partes de cnt).
FEATURES = ["hr", "workingday", "weathersit", "temp", "yr"]
FEATURES_MIN = ["hr", "workingday", "weathersit", "temp"]
TARGET = "cnt"
T_MIN, T_MAX = -8.0, 39.0  # temp normalizada = (t - t_min) / (t_max - t_min)
WEATHER = {1: "Despejado", 2: "Nublado / niebla", 3: "Lluvia ligera", 4: "Tormenta"}
DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]


def to_c(t):
    return T_MIN + np.asarray(t) * (T_MAX - T_MIN)


def r(x, n=1):
    return float(round(float(x), n))


REQUIRED = ["dteday", "yr", "mnth", "hr", "weekday", "workingday", "weathersit", "temp", "casual", "registered", "cnt"]


def validate(df: pd.DataFrame) -> None:
    """Comprueba el contrato del CSV antes de entrenar. Si se cambia de fuente de datos
    (por ejemplo, los de un cliente), un fallo aquí es mejor que un modelo silenciosamente malo."""
    missing = [c for c in REQUIRED if c not in df.columns]
    problems = [f"faltan columnas: {missing}"] if missing else []
    if not missing:
        checks = {
            "valores vacíos": df[REQUIRED].isna().any(axis=1),
            "hr fuera de 0–23": ~df["hr"].between(0, 23),
            "workingday distinto de 0/1": ~df["workingday"].isin([0, 1]),
            "weathersit fuera de 1–4": ~df["weathersit"].isin([1, 2, 3, 4]),
            "temp fuera de 0–1 (normalizada)": ~df["temp"].between(0, 1),
            "yr distinto de 0/1": ~df["yr"].isin([0, 1]),
            "cnt negativo": df["cnt"] < 0,
            "cnt distinto de casual + registered": df["cnt"] != df["casual"] + df["registered"],
            "hora repetida (dteday, hr)": df.duplicated(["dteday", "hr"]),
        }
        problems += [f"{name}: {int(bad.sum())} filas" for name, bad in checks.items() if bad.any()]
    if problems:
        raise SystemExit(f"{DATA.name} no cumple el formato esperado:\n  - " + "\n  - ".join(problems))


def load() -> pd.DataFrame:
    df = pd.read_csv(DATA, parse_dates=["dteday"])
    validate(df)
    df = df.sort_values(["dteday", "hr"]).reset_index(drop=True)
    df["temp_c"] = to_c(df["temp"])
    return df


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def parity_grid(model: DecisionTreeRegressor) -> dict:
    """Todos los escenarios posibles en la interfaz (temperaturas enteras) y la predicción de scikit-learn."""
    temps = list(range(int(T_MIN), int(T_MAX) + 1))
    grid = pd.DataFrame(list(itertools.product(range(24), (0, 1), (1, 2, 3, 4), temps, (0, 1))),
                        columns=["hr", "workingday", "weathersit", "temp_c", "yr"])
    grid["temp"] = (grid["temp_c"] - T_MIN) / (T_MAX - T_MIN)
    pred = model.predict(grid[FEATURES])
    return {"order": ["hr", "workingday", "weathersit", "tempC", "yr"],
            "values": {"hr": list(range(24)), "workingday": [0, 1], "weathersit": [1, 2, 3, 4], "tempC": temps, "yr": [0, 1]},
            "pred": [r(v) for v in pred]}


# ---------------------------------------------------------------- tendencias
def trends(df: pd.DataFrame) -> dict:
    t: dict = {}
    hw = df.groupby(["workingday", "hr"])[TARGET].mean().unstack(0)
    t["hourly"] = {
        "hours": list(range(24)),
        "workday": [r(v) for v in hw[1]],
        "offday": [r(v) for v in hw[0]],
        "all": [r(v) for v in df.groupby("hr")[TARGET].mean()],
    }
    w = df.groupby("weathersit")[TARGET].agg(["mean", "size"])
    clear = w.loc[1, "mean"]
    t["weather"] = [
        {"code": int(k), "label": WEATHER[int(k)], "mean": r(v["mean"]), "n": int(v["size"]),
         "vsClear": r((v["mean"] / clear - 1) * 100)}
        for k, v in w.iterrows()
    ]
    bins = list(range(-8, 41, 4))
    tb = df.groupby(pd.cut(df["temp_c"], bins=bins), observed=True)[TARGET].agg(["mean", "size"])
    t["temperature"] = [
        {"from": int(i.left), "to": int(i.right), "mean": r(v["mean"]), "n": int(v["size"])}
        for i, v in tb.iterrows() if v["size"] >= 30
    ]
    m = df.groupby(["yr", "mnth"])[TARGET].mean().unstack(0)
    t["monthly"] = {"months": list(range(1, 13)), "y2011": [r(v) for v in m[0]], "y2012": [r(v) for v in m[1]]}
    hm = df.groupby(["weekday", "hr"])[TARGET].mean().unstack(1)
    t["heatmap"] = {"days": DAYS, "values": [[r(v, 0) for v in hm.loc[d]] for d in range(7)]}
    cs = df.groupby("workingday")[["casual", "registered", TARGET]].sum()
    t["casualShare"] = {"workday": r(cs.loc[1, "casual"] / cs.loc[1, TARGET] * 100),
                        "offday": r(cs.loc[0, "casual"] / cs.loc[0, TARGET] * 100)}
    yr = df.groupby("yr")[TARGET].mean()
    t["growth"] = {"y2011": r(yr[0]), "y2012": r(yr[1]), "pct": r((yr[1] / yr[0] - 1) * 100)}
    # Simulación "Tormenta repentina": quién deja la bici cuando llueve (fin de semana, 11–15 h)
    sw = df[(df["workingday"] == 0) & df["hr"].between(11, 15)]
    sun, rain = sw[sw["weathersit"] == 1], sw[sw["weathersit"] >= 3]
    t["stormSim"] = {
        "hours": [11, 15], "nSun": int(len(sun)), "nRain": int(len(rain)),
        "casualShareSun": r(sun["casual"].sum() / sun[TARGET].sum() * 100),
        "casualShareRain": r(rain["casual"].sum() / rain[TARGET].sum() * 100),
        "casualDrop": r((rain["casual"].mean() / sun["casual"].mean() - 1) * 100),
        "registeredDrop": r((rain["registered"].mean() / sun["registered"].mean() - 1) * 100),
        "totalDrop": r((rain[TARGET].mean() / sun[TARGET].mean() - 1) * 100),
    }
    # Simulación "Ola de calor": quién deja la bici con calor extremo (fin de semana, 11–15 h, despejado)
    # agradable = 22–29 °C; calor extremo = 33 °C o más
    hw = sw[sw["weathersit"] == 1]
    mild, hot = hw[hw["temp_c"].between(22, 29)], hw[hw["temp_c"] >= 33]
    t["heatSim"] = {
        "hours": [11, 15], "mild": [22, 29], "hot": 33, "nMild": int(len(mild)), "nHot": int(len(hot)),
        "casualShareMild": r(mild["casual"].sum() / mild[TARGET].sum() * 100),
        "casualShareHot": r(hot["casual"].sum() / hot[TARGET].sum() * 100),
        "casualDrop": r((hot["casual"].mean() / mild["casual"].mean() - 1) * 100),
        "registeredDrop": r((hot["registered"].mean() / mild["registered"].mean() - 1) * 100),
        "totalDrop": r((hot[TARGET].mean() / mild[TARGET].mean() - 1) * 100),
    }
    t["overall"] = {"mean": r(df[TARGET].mean()), "max": int(df[TARGET].max()), "rows": int(len(df)),
                    "from": str(df.dteday.min().date()), "to": str(df.dteday.max().date())}
    return t


# ---------------------------------------------------------------- modelo
def export_tree(model: DecisionTreeRegressor, X: pd.DataFrame, y: pd.Series) -> dict:
    tr = model.tree_
    leaf_of = model.apply(X)
    q = pd.DataFrame({"leaf": leaf_of, "y": y.values}).groupby("leaf")["y"].quantile([0.25, 0.75]).unstack()
    nodes = []
    for i in range(tr.node_count):
        leaf = tr.children_left[i] == -1
        node = {"v": r(tr.value[i][0][0]), "n": int(tr.n_node_samples[i])}
        if leaf:
            node["lo"] = r(q.loc[i, 0.25]) if i in q.index else node["v"]
            node["hi"] = r(q.loc[i, 0.75]) if i in q.index else node["v"]
        else:
            node.update(f=int(tr.feature[i]), t=r(tr.threshold[i], 4),
                        l=int(tr.children_left[i]), r=int(tr.children_right[i]))
        nodes.append(node)
    return {"features": list(X.columns), "nodes": nodes}


def main() -> None:
    df = load()
    n = len(df)
    cut = int(n * 0.8)
    train, test = df.iloc[:cut], df.iloc[cut:]
    Xtr, ytr, Xte, yte = train[FEATURES], train[TARGET], test[FEATURES], test[TARGET]

    # Referencias
    naive = mean_absolute_error(yte, np.full(len(yte), ytr.mean()))
    g = train.groupby(["hr", "workingday"])[TARGET].mean()
    grouped = mean_absolute_error(yte, test.set_index(["hr", "workingday"]).index.map(g))
    d5_min = DecisionTreeRegressor(max_depth=5, random_state=0).fit(train[FEATURES_MIN], ytr)
    tree5_min = mean_absolute_error(yte, d5_min.predict(test[FEATURES_MIN]))
    d5 = DecisionTreeRegressor(max_depth=5, random_state=0).fit(Xtr, ytr)
    tree5 = mean_absolute_error(yte, d5.predict(Xte))

    # Ajuste de profundidad SOLO con datos de entrenamiento (validación cruzada temporal)
    tss = TimeSeriesSplit(n_splits=4)
    best = None
    grid = []
    for depth in range(4, 15):
        for leaf in (5, 10, 20, 40):
            errs = []
            for a, b in tss.split(Xtr):
                mdl = DecisionTreeRegressor(max_depth=depth, min_samples_leaf=leaf, random_state=0)
                mdl.fit(Xtr.iloc[a], ytr.iloc[a])
                errs.append(mean_absolute_error(ytr.iloc[b], mdl.predict(Xtr.iloc[b])))
            cv = float(np.mean(errs))
            grid.append({"depth": depth, "leaf": leaf, "cv": r(cv)})
            if best is None or cv < best[0]:
                best = (cv, depth, leaf)
    _, depth, leaf = best
    model = DecisionTreeRegressor(max_depth=depth, min_samples_leaf=leaf, random_state=0).fit(Xtr, ytr)
    pred = model.predict(Xte)
    final = mean_absolute_error(yte, pred)
    rel = final / yte.mean() * 100

    # Error por hora (para el gráfico del modelo)
    err_h = pd.Series(np.abs(pred - yte.values), index=test["hr"].values).groupby(level=0).mean()
    # Una semana de prueba: real vs estimado
    wk = test.iloc[:24 * 7]
    week = {"actual": [int(v) for v in wk[TARGET]], "pred": [r(v, 0) for v in model.predict(wk[FEATURES])],
            "from": str(wk.dteday.min().date())}

    imp = dict(zip(FEATURES, model.feature_importances_))
    metrics = {
        "split": {"train": int(len(train)), "test": int(len(test)),
                  "trainTo": str(train.dteday.max().date()), "testFrom": str(test.dteday.min().date()),
                  "testTo": str(test.dteday.max().date())},
        "mae": r(final), "maeRel": r(rel), "testMean": r(yte.mean()),
        "depth": int(depth), "minLeaf": int(leaf), "leaves": int(model.get_n_leaves()),
        "baselines": [
            {"name": "Media global", "mae": r(naive)},
            {"name": "Media por hora × tipo de día", "mae": r(grouped)},
            {"name": "Árbol prof. 5 (4 variables)", "mae": r(tree5_min)},
            {"name": "Árbol prof. 5 (+ año)", "mae": r(tree5)},
            {"name": f"Árbol prof. {depth} (elegido)", "mae": r(final)},
        ],
        "importance": [{"feature": k, "value": r(v * 100)} for k, v in sorted(imp.items(), key=lambda kv: -kv[1])],
        "errorByHour": [r(err_h.get(h, 0)) for h in range(24)],
        "week": week,
    }

    t = trends(df)
    hourly = t["hourly"]
    wpk = int(np.argmax(hourly["workday"]))
    opk = int(np.argmax(hourly["offday"]))
    morning = int(np.argmax(hourly["workday"][:12]))
    rain = next(x for x in t["weather"] if x["code"] == 3)
    temps = t["temperature"]
    cold, hot = temps[0], max(temps, key=lambda x: x["mean"])
    night = int(np.argmin(hourly["all"]))
    imp_top = metrics["importance"][0]
    fname = {"hr": "la hora del día", "temp": "la temperatura", "yr": "el año", "workingday": "el tipo de jornada",
             "weathersit": "el clima"}

    cards = [
        {"id": "peak", "icon": "clock", "title": "La hora punta",
         "question": "En un día laborable, ¿cuándo se alcanza el máximo de alquileres?",
         "correct": f"A las {wpk}:00, con {hourly['workday'][wpk]:.0f} alquileres de media por hora",
         "wrong": f"A las 13:00, con {hourly['workday'][13]*2.1:.0f} alquileres de media por hora",
         "insight": f"La salida del trabajo manda: a las {wpk}:00 se alcanzan {hourly['workday'][wpk]:.0f} alquileres/hora "
                    f"y hay un segundo pico a las {morning}:00 ({hourly['workday'][morning]:.0f}). A las 13:00 solo hay {hourly['workday'][13]:.0f}.",
         "chart": "hourly-workday"},
        {"id": "daytype", "icon": "calendar", "title": "Laborable vs. festivo",
         "question": "¿Cómo es la curva de un día no laborable?",
         "correct": f"Una sola joroba suave con el máximo a las {opk}:00",
         "wrong": "Los mismos dos picos que un laborable, pero algo más bajos",
         "insight": f"Sin oficina no hay picos de ida y vuelta: el fin de semana la demanda crece despacio y culmina a las {opk}:00 "
                    f"({hourly['offday'][opk]:.0f}/h). Es ocio, no desplazamiento.",
         "chart": "hourly-both"},
        {"id": "rain", "icon": "rain", "title": "El efecto de la lluvia",
         "question": "¿Cuánto cae la demanda media con lluvia ligera frente a un día despejado?",
         "correct": f"Cae un {abs(rain['vsClear']):.0f} %",
         "wrong": f"Cae solo un {abs(rain['vsClear'])/5:.0f} %",
         "insight": f"Con lluvia ligera la media baja de {t['weather'][0]['mean']:.0f} a {rain['mean']:.0f} alquileres/hora "
                    f"({rain['vsClear']:.0f} %). El clima es una palanca de demanda de primer nivel.",
         "chart": "weather"},
        {"id": "temp", "icon": "thermo", "title": "Termómetro y pedales",
         "question": "¿Qué ocurre con la demanda cuando sube la temperatura?",
         "correct": f"Se multiplica: de {cold['mean']:.0f}/h con frío (entre {cold['from']} y {cold['to']} °C) a {hot['mean']:.0f}/h (entre {hot['from']} y {hot['to']} °C)",
         "wrong": "Apenas cambia: la gente pedalea igual con frío que con calor",
         "insight": f"Entre {cold['from']} y {cold['to']} °C se alquilan {cold['mean']:.0f} bicis/hora; entre {hot['from']} y {hot['to']} °C, {hot['mean']:.0f}: "
                    f"{hot['mean']/cold['mean']:.0f} veces más. Con calor extremo (más de 36 °C) la demanda vuelve a bajar.",
         "chart": "temperature"},
        {"id": "growth", "icon": "growth", "title": "Un servicio que despega",
         "question": "¿Cómo evolucionó la demanda media de 2011 a 2012?",
         "correct": f"Creció un {t['growth']['pct']:.0f} %",
         "wrong": f"Se mantuvo estable (+{t['growth']['pct']/12:.0f} %)",
         "insight": f"La media pasó de {t['growth']['y2011']:.0f} a {t['growth']['y2012']:.0f} alquileres/hora. "
                    "Por eso el estimador incluye el año: sin él, subestima 2012.",
         "chart": "monthly"},
        {"id": "casual", "icon": "users", "title": "¿Quién pedalea el fin de semana?",
         "question": "¿Qué parte de los alquileres de días no laborables hacen usuarios ocasionales (sin abono)?",
         "correct": f"El {t['casualShare']['offday']:.0f} %, frente al {t['casualShare']['workday']:.0f} % en laborables",
         "wrong": f"El {t['casualShare']['workday']:.0f} %, igual que en laborables",
         "insight": f"En festivo, {t['casualShare']['offday']:.0f} de cada 100 viajes son de turistas u ocasionales. "
                    f"En laborable, solo {t['casualShare']['workday']:.0f}: el abonado domina la semana.",
         "chart": "casual"},
        {"id": "model", "icon": "brain", "title": "Lo que más pesa",
         "question": "Para nuestro estimador, ¿qué variable explica más la demanda?",
         "correct": f"{fname[imp_top['feature']].capitalize()} ({imp_top['value']:.0f} % de la importancia)",
         "wrong": "El clima, por encima de todo lo demás",
         "insight": f"En el árbol de decisión, {fname[imp_top['feature']]} acumula el {imp_top['value']:.0f} % de la importancia. "
                    f"Su error medio en prueba es de ±{final:.0f} bicis/hora.",
         "chart": "importance"},
    ]

    # Espacio de no separación entre cifra y unidad ("13 %", "28 °C") para que no se partan en dos líneas.
    nb = lambda v: re.sub(r"(\d) (%|°C)", "\\1\u00a0\\2", v) if isinstance(v, str) else v
    cards = [{k: nb(v) for k, v in c.items()} for c in cards]

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "model.json").write_text(json.dumps({
        **export_tree(model, Xtr, ytr),
        # trazabilidad: con qué datos y qué versión se entrenó (sin fecha, para que el JSON sea reproducible)
        "meta": {"dataset": DATA.name, "sha256": sha256(DATA), "rows": n, "sklearn": sklearn.__version__,
                 "trainRows": int(len(train)), "seed": 0},
        "tempRange": [T_MIN, T_MAX], "weather": WEATHER, "metrics": metrics, "cvGrid": grid,
    }), encoding="utf-8")
    (OUT / "trends.json").write_text(json.dumps({**t, "cards": cards, "nightLow": night}), encoding="utf-8")
    PARITY.parent.mkdir(parents=True, exist_ok=True)
    PARITY.write_text(json.dumps(parity_grid(model), separators=(",", ":")), encoding="utf-8")

    print(f"Filas: {n} · train {len(train)} hasta {train.dteday.max().date()} · test {len(test)}")
    for b in metrics["baselines"]:
        print(f"  MAE {b['name']:<34} {b['mae']:>7.1f}")
    print(f"Elegido por CV temporal: depth={depth}, min_samples_leaf={leaf}, hojas={model.get_n_leaves()}")
    print(f"MAE prueba = {final:.1f} ({rel:.0f} % de la media de prueba {yte.mean():.0f})")
    print("Importancia:", metrics["importance"])
    print(f"Pico laborable {wpk}h, pico festivo {opk}h, mínimo {night}h, lluvia {rain['vsClear']} %, crecimiento {t['growth']['pct']} %")


if __name__ == "__main__":
    main()
