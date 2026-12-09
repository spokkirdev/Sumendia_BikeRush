# CLAUDE.md · Bike Rush · Santander

> **Documento vivo.** Es la memoria del proyecto: decisiones, ideas, convenciones y estado.
> **Protocolo obligatorio en cada cambio:**
> 1. **Antes** de tocar código, lee este archivo entero y comprueba que el cambio no contradice una decisión registrada (§3, §5). Si la contradice, avísalo al usuario antes de seguir.
> 2. **Después** del cambio, actualiza este archivo: añade una entrada al registro de iteraciones (§8), corrige las secciones que hayan quedado desfasadas (arquitectura, cifras, pendientes) y mueve a "Resuelto" lo que se haya arreglado.
> 3. Si el usuario expresa una preferencia o rechaza algo, anótalo en §3 con el motivo.
> 4. Mantén el README.md coherente con lo que se diga aquí (el README es el entregable; este archivo es el cuaderno interno).
>
> Última revisión: 2026-12-09 · iteración 9 (rendimiento y diseño móvil).

---

## 1. El reto (enunciado resumido)

**RETO PRÁCTICO / DATA + UX · "Bike Rush: un simulador de movilidad que convierte datos en decisiones".**
Pregunta: *¿cómo cambia la demanda de bicicletas si modificas la hora, el clima o el tipo de jornada?*

- **Datos:** UCI Bike Sharing, `hour.csv` (alquileres horarios 2011–2012, Washington D.C.). Autor: Hadi Fanaee-T, CC BY 4.0.
  Campos clave: `hr` (0–23), `workingday` (0/1), `weathersit` (1–4), `temp` (normalizada 0–1), `cnt` (objetivo).
- **Mínimo funcional:** 01 Explorar (al menos un patrón) · 02 Estimar (estimador de `cnt` + métrica de error) · 03 Interactuar (≥ 3 parámetros) · 04 Visualizar (valor estimado y variación frente a un escenario de referencia) · 05 Integrar (prototipo local, una pantalla principal).
- **Ruta sugerida:** pandas (groupby/mean) → `DecisionTreeRegressor(max_depth=5)` o medias agrupadas → validación con el **último 20 % cronológico** y **MAE**. **Prohibido** usar `casual` y `registered` como entradas.
- **Ejemplo de interacción:** comparar 08:00 y 18:00 con el resto fijo. *La diferencia debe salir del estimador, no de cifras inventadas.*
- **Entrega:** prototipo ejecutable en local + código + README breve (cómo arrancar, un hallazgo, técnica y error, limitaciones, herramientas de IA, reparto del trabajo). Recomendado **uv** (`pyproject.toml`, `uv.lock`, `.python-version`, sin `.venv`) e instrucciones paso a paso repetibles.
- **Fuera de alcance:** mapas reales de estaciones, rutas, autenticación, despliegue, redes neuronales. La ciudad puede ser una metáfora visual; el modelo no predice la demanda actual.
- **Evaluación:** 35 % UX/originalidad · 35 % análisis · 15 % integración · 10 % claridad · 5 % uso de IA.
- **Lema:** "Lo esencial, sin ruido. Una buena idea bien ejecutada vale más que muchas funcionalidades a medias."

## 2. Concepto elegido

**"Bike Rush: la sala de mando"**, ambientado en **Santander** como isla 3D flotante (metáfora visual; los datos son de Washington).

- **Público:** altos directivos. Debe ser fácil e intuitivo, **familiar pero no igual** que el software empresarial (KPIs, benchmark, curvas) y a la vez **entretenido y con ganas de seguir jugando** (puntos, niveles, misiones, logros).
- **Flujo de una sola pantalla:** `intro` → `cards` (juego de cartas de 7 rondas, "Explorar") → al terminar, dos caminos: **Comenzar simulación** (`simpick` → `sim`) o **Visitar la isla** (`island`, exploración libre con misiones). Desde la isla, el botón *Simulaciones* vuelve a `simpick`.
- **Modo simulación** (iteración 6): situaciones guionizadas por pasos, con una interfaz propia y más minimalista. Simulación 01: *Tormenta repentina* (*Sudden Storm*). Simulación 02: *Ola de calor* (*Heat Wave*), visible en gris como "En desarrollo".
- **Ideas descartadas o aparcadas** de la lluvia de ideas inicial: "Adivina la demanda" con ranking, "Gestor de flota" (repartir N bicis por franjas), "Duelo de escenarios" como pantalla propia, "Retos diarios". Parte de su espíritu vive en las cartas (verdad o mentira), las misiones y el dock de referencia. La idea de rondas de decisión "¿cuántas bicis despliegas…?" con ingresos frente a bicis ociosas **no se implementó**; es candidata si se quiere más enganche.

## 3. Preferencias y decisiones del usuario (no contradecir sin preguntar)

| Decisión | Motivo / origen |
|---|---|
| Web visitable, gamificada | Petición inicial |
| Orientada a directivos: intuitiva, atractiva, modo oscuro elegante, nada de tablas grises | Petición inicial |
| Ciudad en **3D** (Three.js / React Three Fiber) | El usuario preguntó si podía ser 3D; se aceptó |
| Cámara fija o con giro suave; nada que cueste manejar | Consejo aceptado; iteración 2 pidió más fluidez |
| Geometría **procedural**, sin modelos externos | El usuario ofreció GLB, pero no llegaron; todo se hizo con formas simples. Si los aportan: glTF/GLB, low-poly, < 5 MB en total, licencia compatible |
| Los **ciclistas son lo más notorio**; coches y peatones son decorado secundario | Iteración 2 |
| Misiones en la esquina superior izquierda (bajo el nivel) + tarjeta destacada con la misión actual, objetivo, pista y botón **Guíame** | Iteración 2: "me gusta el lugar donde están", pero estaban escondidas |
| La ciudad tiene que **tener sentido**: nada encima de calles, carriles ni costa, sin solapes | Iteración 3: requisito explícito, se verifica con `tools/audit.mjs` |
| Más parecido a Santander y más variedad de edificios; isla y mar con vida | Iteración 3 |
| Todos los textos en **español correcto**, con tildes y ñ visibles en todas partes (también en rótulos 3D) | Iteración 4 |
| Escenario inicial a las **13:00** para que la primera misión (08:00) no se cumpla sola | Iteración 2 |
| Tras las cartas, elegir entre **simulación** y **visitar la isla** | Iteración 6 |
| Modo simulación con **interfaz distinta y minimalista**: puntuación arriba a la izquierda, **sin misiones**; el **panel central inferior** gana protagonismo (contexto del paso y **botón de play** que avisa cuando se puede avanzar); KPI y gráficas flotantes más grandes, que **solo aparecen cuando son relevantes**; avisos de eventos en una ventana flotante superior | Iteración 6 |
| En simulación **el jugador no mueve la cámara** hasta terminar; al acabar, la cámara queda fija en el último plano con la isla viva | Iteración 6 |
| Tormenta: (1) vista panorámica con zoom hacia la ciudad → (2) temblor de cámara, mirada al cielo y efectos de tormenta → (3) zoom a una zona con ciclistas que se bajan y corren a los edificios, el número baja y aparecen gráficas → (4) decisión: rebajar el precio un X %, X minutos gratis o no hacer nada → (5) consecuencia con efectos según la decisión; **el jugador no conoce la consecuencia hasta decidir** | Iteración 6 (los pasos son orientativos: "puedes variarlos") |
| Primero se pule la tormenta; la ola de calor se queda como "En desarrollo" y en gris | Iteración 6 |

## 4. Arquitectura actual

```
bike-rush/
  data/hour.csv              Dataset UCI (17.379 filas)
  analysis/pipeline.py       Exploración → entrenamiento → validación → exportación JSON
  pyproject.toml, uv.lock, .python-version (3.12)   Entorno Python (pandas, scikit-learn, numpy)
  .editorconfig              UTF-8, LF, salto final
  .github/workflows/deploy.yml  Action: en cada push a main → npm ci, audit, build y publicación en GitHub Pages
  README.md                  Entregable
  web/                       Vite 5 + React 18 + three 0.170 + R3F 8 + drei 9 + postprocessing + zustand 5
    vite.config.js           base './' (para GitHub Pages / abrir dist desde cualquier ruta)
    tools/audit.mjs          Auditoría geométrica (SAT con rectángulos orientados)
    src/
      main.jsx               Monta App; expone window.bikeRush (store) para depurar (y, en desarrollo, window.__gl / window.__scene)
      App.jsx                HUD: TopLeft (nivel + MissionCard + lista), Menu (parámetros), Zones (ir a), Dock (KPIs), botón Tendencias
      store.js               zustand: phase, params, reference, score, misiones (MISSIONS + check), level(), currentMission(), quality/qualityMode
      lib/quality.js         Niveles de calidad (PRESETS high/medium/low), detectTier(), modo guardado en localStorage o ?q=
      lib/model.js           Recorre el árbol exportado: predict(), predictDay(), WEATHER, fmtHour
      data/model.json        Árbol (nodos f/t/l/r, hojas v/lo/hi/n), métricas, cvGrid  ← GENERADO
      data/trends.json       Tendencias del histórico + cartas del juego               ← GENERADO
      cards/CardGame.jsx     Intro + 7 cartas (verdad/mentira) con gráfico e insight
      scene/World.jsx        Canvas, luces, niebla, CameraRig (camera-controls), etiquetas, postproceso, ResponsiveFov, AutoQuality
      scene/Merged.jsx       Fusiona mallas estáticas por material (color por vértice en las lisas); red de seguridad que deshace grupos que cambian
      scene/geo.js           Geografía: LAND, SOUTH, PUNTAL, URBAN, LOOPS, ROADS, LANDMARKS, FOOTPRINTS, VIEWS, environment()
      scene/layout.js        Colocación determinista sin solapes (edificios, árboles, farolas, bancos, estaciones) → ALL_OBJECTS
      scene/Diorama.jsx      Agua, base de la isla, playa, carreteras, rocas
      scene/City.jsx         Edificios instanciados (texturas de fachada, tejados, miradores), árboles, farolas, bancos, estaciones
      scene/Landmarks.jsx    Monumentos (Magdalena, Botín, Catedral, Casino, Faro, Estadio, Grúa, Puerto, Pereda, Banco, Ayto, Mercado, Porticada, Hotel Real, Embarcadero, Puertochico, Cabarga, Mouro)
      scene/Life.jsx         Ciclistas (ridersFor), autobuses, barcos, vida de playa
      scene/Traffic.jsx      Coches (carsFor), peatones, semáforos/mobiliario
      scene/Sea.jsx          Surfistas, olas, gaviotas, delfines, barcos, boyas, kayaks, avioneta, costa sur
      scene/Weather.jsx      Nubes, lluvia/nieve, relámpagos
      scene/Markers.jsx      Iconos flotantes clicables que abren cada control (hr, weathersit, tempC, workingday, yr)
      scene/Counter.jsx      Cifra flotante sobre la ciudad (count-up)
      ui/Controls.jsx        Controles de parámetros (reutilizados en menú y marcadores)
      ui/ChartsPanel.jsx     Panel Tendencias: Tu escenario, Laborable vs festivo, Clima, Temperatura, Semana, Crecimiento, El modelo
      ui/charts.jsx          Gráficos SVG propios (LineChart, BarChart, HBars, Heatmap)
      ui/useMedia.js         useCompact(): misma media query que el diseño compacto de styles.css
      sim/storm.js           Simulación "Tormenta repentina": escenario BASE/STORM, cifras (N), supuestos (ECON), opciones, outcome(), guion STEPS, planos SHOTS, sceneFor()
      sim/SimHud.jsx         SimPicker (selector) + SimHud (marcador, aviso superior, KPI en vivo, gráficas laterales, panel narrativo con play/decisión/resultado)
      styles.css             Tema oscuro "glass"; tipografías Inter + Space Grotesk
```

**Flujo de datos:** `params` (store) → `predict()` (árbol en el navegador, sin servidor) → `pred` → Dock, Counter, nº de ciclistas (`ridersFor`: 1 ciclista ≈ 3 alquileres/h, entre 2 y 320) y comprobación de misiones. `environment()` deriva cielo, luz, niebla, noche y calor de hora, clima y temperatura (interpolados con `useSmoothParams` en App).

**Flujo en simulación:** `store.sim = { id, step, ready, choice, result, gained, fresh }`. App sustituye los parámetros del jugador por `sceneFor(sim)` (clima, demanda, autobuses, coches, halo, etiquetas). La demanda de la escena es la del guion (sol, tormenta o resultado de la decisión). CameraRig aplica `SHOTS[step.shot]`, el lienzo tiene `pointer-events: none` y no hay giro automático. SimHud lanza los efectos (`triggerShake`, `triggerStrike`, destello CSS) y marca `ready` cuando pasa `step.dur`. Teclas: Espacio, Intro o → para avanzar.

**Parámetros:** `hr`, `workingday`, `weathersit`, `tempC` (convertido a normalizado con `tempRange` [-8, 39]) y `yr` (2011/2012). Por defecto: `{ hr: 13, workingday: 1, weathersit: 1, tempC: 20, yr: 1 }`.

## 5. Convenciones y reglas técnicas

- **Ninguna cifra inventada.** Toda cifra visible debe salir de `pipeline.py` (JSON) o del estimador en vivo. Excepción conocida: textos de misiones en `store.js` con cifras escritas a mano (700 bicis/h, "más de 230 ciclistas", "un 38 % menor"). Si se reentrena, **hay que revisarlas a mano**.
- **Coches, peatones, barcos, etc. son decorado:** se derivan del perfil horario histórico o de heurísticas. **Solo los ciclistas** representan la estimación.
- **Los JSON de `web/src/data/` se generan**, no se editan a mano. Para cambiar textos de las cartas, edita `pipeline.py` y regenera.
- **Codificación:** `pipeline.py` escribe JSON con `json.dumps` por defecto (`ensure_ascii=True` → escapes `\uXXXX`) y `encoding="utf-8"`, y reconfigura stdout a UTF-8. No cambiar a `ensure_ascii=False` sin forzar UTF-8. Todos los archivos en UTF-8 (`.editorconfig`).
- **Espacio de no separación** (` `) entre cifra y unidad (`13 %`, `28 °C`) en las cartas, para que no se partan.
- **Trazado:** todo objeto urbano se coloca en `layout.js` de forma determinista (`rng(seed)`), respetando `ROADS` (semiancho `hw`), `FOOTPRINTS` y la costa. Tras cualquier cambio en `geo.js`, `layout.js`, `Landmarks.jsx` o las vías, ejecutar `node web/tools/audit.mjs` y exigir **"OK: sin solapes"** (si hay problemas, sale con código 1 y la Action de Pages falla sin publicar).
- **Monumento nuevo:** añadir `LANDMARKS` (nombre y posición), `FOOTPRINTS` (huella), altura de etiqueta en `LH` (`World.jsx`) y, si procede, una vista en `VIEWS`.
- **Misión nueva:** añadir a `MISSIONS` en `store.js` con `id, title, goal, hint, marker, view, pts, learn, check(ctx)`. `ctx = { params, pred, reference, chartsOpen }`. Las misiones se pueden completar en cualquier orden; la tarjeta guía por la primera pendiente.
- **Cámara:** `CameraControls` (drei / camera-controls). `smoothTime` 0,75 en vuelos y 0,14 al arrastrar. Límites en `setBoundary`. Giro automático lento tras 25 s sin interacción (y en intro/cartas). Distancia entre 12 y 190.
- **Interfaz en español**, tono claro para directivos. Unidades: "bicis/h" o "alquileres/h".
- `?clean` en la URL oculta la interfaz (para capturas).
- **Simulaciones: separar dato y supuesto.** La demanda sale siempre del estimador (`predict`). Lo que no está en el dataset (precios, elasticidades) va en `ECON` dentro de `sim/*.js`, se muestra en la interfaz ("Supuestos de negocio") y se documenta en el README. Nada de cifras de negocio escondidas en los componentes.
- **Simulación nueva:** añadir un `sim/<id>.js` con la misma forma que `storm.js` (STEPS, SHOTS, sceneFor, outcome) y activarla en `SIMULATIONS` (`ready: true`). Hoy SimHud importa `storm.js` directamente: con la segunda simulación habrá que generalizarlo con un registro por `id`.
- **Ciclistas en simulación** (`Cyclists dismount`): los que sobran pasan por wait → run → parked. Aparcan la bici en el carril (sin halo ni luz, porque el alquiler se ha cerrado), corren como figura de pie (`runnerGeo`) a la fachada más cercana (`BUILDINGS`, a menos de 12 unidades) y desaparecen. Si la demanda sube, vuelven a montar en su bici. Emiten `popQueue` (−3 / +3) que pinta `Pops`.
- **Clima fraccionario:** `environment()` acepta `weathersit` decimal y App lo interpola (2,6 s), para que el cielo se cierre de forma gradual. La lluvia también entra en rampa.
- **Rendimiento (iteración 9), reglas para no perderlo:**
  - **Calidad:** todo lo que dependa del nivel sale de `PRESETS[quality]` (`lib/quality.js`). Nunca reducir el número de **ciclistas** por calidad (representan la estimación); sí el decorado (`peds`, `cars`, `gulls`, `rain`, `stars`).
  - **Piezas estáticas nuevas:** dentro de un `<Merged>` se fusionan solas. Si una pieza se anima o se muestra/oculta, márcala con `userData={{ noMerge: true }}` (como el haz del faro). Si un componente monta o desmonta piezas según un dato, envuélvelo en `<Merged key={dato}>` (como las estaciones con `yr`). Los materiales transparentes o con `onBeforeCompile` no se fusionan: usa `alphaTest` si basta con recortar.
  - **Muchas copias de una figura:** `instancedMesh` y `mesh.count` = última instancia visible + 1 (ver Cyclists, Cars, Pedestrians, Buses, Boats). No basta con escalar a cero: lo escalado a cero también se dibuja.
  - **Nada de `backdrop-filter` nuevo sin comprobar `.q-medium`/`.q-low`:** ahí se anula y los paneles ganan opacidad.
  - **Medir:** en desarrollo, `window.__gl.info.render` (con `autoReset = false` para sumar las pasadas) y `window.__scene`. `?nomerge` desactiva la fusión para comparar. Cifras de referencia en §8.
- **Diseño compacto:** `@media (max-width: 640px), (max-height: 500px), (orientation: portrait) and (max-width: 1100px)` en `styles.css` y `COMPACT_Q` en `ui/useMedia.js` deben coincidir. Los textos largos de botones van en `.lbl` (se ocultan) y los cortos en `.lbl-s`. En compacto el contador 3D no se monta (la cifra está en el dock).
- **Cámara en vertical:** `ResponsiveFov` abre el campo de visión (máx. 62°) y sube el encuadre un 9 % con `setViewOffset`; por eso `camera.manual = true` y el formato lo gestiona ese componente.
- **Pruebas visuales:** Chrome headless por CDP (`window.bikeRush` para manejar el store; `window.__boltHold = true` en desarrollo mantiene visible el rayo). Ojo: en headless (SwiftShader) los FPS son bajos y el tiempo de animación va más lento que el real.

## 6. Análisis y modelo (cifras vigentes, de `pipeline.py`)

- **Entradas del modelo:** `hr, workingday, weathersit, temp, yr`. Se añadió `yr` porque la demanda creció un **63 %** de 2011 a 2012 y sin él el modelo subestima todo el periodo de prueba.
- **División:** cronológica, 80 % de entrenamiento (hasta el 07/08/2012) y 20 % de prueba (3.476 horas).
- **Hiperparámetros:** `TimeSeriesSplit(4)` **solo dentro de train**, rejilla de profundidad 4–14 × `min_samples_leaf` {5, 10, 20, 40} → **profundidad 13, hoja mínima 5**.
- **MAE en prueba:** media global 175,0 · media hora × tipo de día 101,6 · árbol prof. 5 (4 variables) 99,4 · árbol prof. 5 (+ año) 92,6 · **elegido 56,6** (≈ 23 % de la media de prueba).
- Las hojas guardan P25/P75 de train → "rango probable".
- **Hallazgos:** dos picos en laborable (8 h: 477/h; 17 h: 525/h) frente a una joroba de ocio en festivo (máximo a las 13 h); la lluvia ligera reduce un 45 %; entre 28 y 32 °C hay unas 9 veces más demanda que entre −8 y −4 °C; los ocasionales son el 32 % en festivo y el 13 % en laborable; el mínimo está en la madrugada (4 h).
- **Simulación de la tormenta** (`trends.stormSim`, fines de semana de 11 a 15 h, lluvia = weathersit ≥ 3 frente a sol): los ocasionales son el 37,4 % de los viajes con sol y el 33,1 % con lluvia; con lluvia los ocasionales caen un −51,9 %, los abonados un −42,0 % y el total un −45,7 % (78 horas de lluvia frente a 821 de sol). Estimador para el sábado a las 13:00 con 24 °C en 2012: sol 612/h, tormenta 335/h (−45 %). **El árbol no separa la tormenta (4) de la lluvia (3).**
- **Supuestos de negocio de la simulación** (`ECON`): 0,15 €/min, 15 min de media (2,25 €/viaje ocasional), elasticidad −0,5 solo para ocasionales, efecto precio cero ×1,5, abonados con cuota fija. Ingresos/h: sol 515 €, tormenta 249 €. Consecuencia típica: ninguna medida compensa; rebajar o regalar minutos recupera viajes (de +6/h con una rebaja del 10 % a +72/h con 30 min gratis) pero reduce ingresos. Insignias: *Caja protegida* (≥ 90 % de los ingresos de no hacer nada) y *Ciudad en marcha* (≥ +5 % de viajes). Ninguna opción consigue las dos (verificado para todas las X): el dilema es intencionado. Solo «Sin medidas» y la rebaja del 10 % protegen la caja; la del 20 % no consigue ninguna (término medio sin premio).
- **Limitaciones:** datos de Washington (Santander es metáfora); "Tormenta" solo tiene 3 horas; salida escalonada del árbol; no extrapola.

## 7. Cómo ejecutar y verificar

```bash
cd bike-rush
uv sync && uv run python analysis/pipeline.py   # opcional: regenera web/src/data/*.json
cd web && npm install && npm run dev            # http://localhost:5173
node tools/audit.mjs                            # debe terminar en "OK: sin solapes"
npm run build && npm run preview                # versión estática en dist/
```

Entorno visto en el análisis: Windows 11, Node v26, `.venv` y `node_modules` ya presentes.

**Repositorio:** https://github.com/spokkirdev/Sumendia_BikeRush (rama `main`). La raíz del repositorio es `bike-rush/`, así que el `CLAUDE.md` puntero de la carpeta padre no se sube. `.gitignore` excluye `.venv/`, `web/node_modules/`, `web/dist/`, zips, logs y `.env`. `.gitattributes` fuerza LF.

## 8. Registro de iteraciones

| # | Cambio | Detalle |
|---|---|---|
| 0 | Lluvia de ideas | 5 conceptos → "sala de mando" para directivos → 3D en el navegador |
| 1 | Primera versión | Juego de cartas de 7 rondas con tendencias reales + isla 3D de Santander (giro y zoom). Hora, clima y temperatura cambian la isla y los ciclistas siguen la estimación. Árbol de decisión, MAE ±56,6. README y ZIP |
| 2 | Vida y guía | Carreteras con coches, semáforos y pasos de cebra, peatones y autobuses. Ciclistas más grandes y con halo. Cámara con `camera-controls` (inercia, zoom al cursor, vuelos, límites, giro en reposo). Tarjeta de misión actual con Guíame y etiqueta "Misión" en el marcador. 10 misiones. Escenario inicial a las 13:00 |
| 3 | Ciudad coherente | Trazado rediseñado (anillo de la bahía, avenida, paseo, calles Burgos, San Fernando, Cádiz y Joaquín Costa, bucles Centro, Magdalena y lomas). `layout.js` determinista + `tools/audit.mjs` (437 objetos, 0 solapes). Nuevos monumentos: Pereda, Banco Santander, Ayuntamiento, Mercado de la Esperanza, Porticada, Hotel Real, Embarcadero, Puertochico. Tipologías: ensanche con miradores, mansardas, torres, villas, naves. Mar con surfistas, delfines, gaviotas, mercante, pesqueros, boyas, kayaks, avioneta y costa de Somo y Pedreña |
| 4 | Tildes | Causa: `write_text` sin codificación en Windows (cp1252) → `�`. Arreglo: JSON en UTF-8 con escapes ASCII, stdout en UTF-8, `.editorconfig`, espacio de no separación entre cifra y unidad, revisión de cortes de línea |
| 5 | CLAUDE.md | Creado este documento a partir del historial de prompts y de un análisis del código (2026-12-08) |
| 6 | Modo simulación | Tras las cartas: Comenzar simulación / Visitar la isla. Selector con *Tormenta repentina* (activa) y *Ola de calor* (en desarrollo, en gris). Guion de 5 pasos (Calma, Aviso, Refugio, Decisión, Resultado) con cámara dirigida y bloqueada, temblor, destello, rayos quebrados con ramas, lluvia gradual, cielo que se oscurece poco a poco, ciclistas que aparcan y corren a los edificios, marcadores ±3, más autobuses y coches. HUD propio: marcador, aviso superior, KPI en vivo con su evolución, gráficas contextuales (curva del día con y sin tormenta, quién deja la bici, lo que está en juego, comparativa de opciones) y panel narrativo con botón de play, decisión y consecuencias. Pipeline: nuevo bloque `stormSim` (el modelo regenerado es idéntico). Botón *Simulaciones* en la isla. Arreglado de paso el bug `m.desc` → `m.goal`. Verificado con capturas headless de todos los pasos y de la isla, sin errores en consola; build y auditoría OK (2026-12-09) |
| 7 | Repositorio | `git init` en `bike-rush/`, `.gitattributes` (LF), `.gitignore` ampliado (logs, `.env`, `.claude/settings.local.json`). Primer commit subido a GitHub: spokkirdev/Sumendia_BikeRush, rama `main` (2026-12-09) |
| 8 | GitHub Pages | `.github/workflows/deploy.yml` (Node 22: `npm ci` → `audit.mjs` → `vite build` → `deploy-pages`). `audit.mjs` devuelve código 1 si hay solapes. README actualizado con la URL de Pages. Build y auditoría verificados en local (2026-12-09) |
| 9 | Rendimiento y móvil | Calidad adaptativa (alta/media/baja, detección del dispositivo, bajada automática por FPS con `PerformanceMonitor`, selector en Parámetros y `?q=`). `Merged` fusiona monumentos, Diorama, carreteras, mobiliario y estaciones; autobuses, veleros y playa instanciados; `mesh.count` en figuras; geometría de ciclistas más ligera; sombras de figuras solo en alta; sombras a ~15 Hz en media; viñeteado CSS; sin desenfoque de cristal en media/baja; intro a dpr 0,6 y congelada en media/baja; bloom fuera de la intro (arreglado un bug de búferes a baja resolución al salir de ella). Medido en Chrome headless (SwiftShader), isla de día: **1.390 → ~300 llamadas/fotograma y 1,23 M → ~0,3 M triángulos** en alta; ~200 llamadas en baja; móvil emulado 390×844 de 2–3 a ~22 FPS. Diseño compacto para móvil (vertical y horizontal) y tableta en vertical: barra superior fina, misión plegable, botones de icono, dock bajo, zonas deslizables, hojas inferiores para Parámetros/Tendencias, simulación con KPI compacto, botón *Gráficas* y relato en hoja. Encuadre vertical con `ResponsiveFov`. Verificado con capturas en 390×844, 844×390, 820×1180 y 1440×900, comparación con `?nomerge`, build de producción sin errores y auditoría OK (2026-12-09) |

## 9. Pendientes y problemas conocidos

- [ ] **Simulación de tormenta, para pulir con el usuario:** validar con él los supuestos `ECON`, los planos de cámara, el ritmo (`dur` de cada paso) y si quiere más opciones de decisión (por ejemplo, reubicar bicis o avisos push). Posibles mejoras: paraguas o charcos, cola en las paradas de autobús, sonido (trueno).
- [ ] **Ola de calor:** sin implementar (solo la tarjeta en gris).
- [ ] SimHud está acoplado a `storm.js`: generalizarlo cuando llegue la segunda simulación.
- [ ] En escritorio con pantallas bajas (≤ 820 px de alto) solo se ve la primera gráfica lateral de la simulación; en anchos de 1100–1400 px la gráfica lateral y el panel de decisión pueden rozarse. (En móvil y tableta en vertical ya no aplica: diseño compacto.)
- [ ] Probar en móviles reales (Android de gama baja e iPhone): la detección de nivel y los FPS solo se han medido con emulación y SwiftShader. Ajustar `detectTier()` si algún dispositivo cae en un nivel equivocado.
- [ ] Portátiles de 641–1100 px en horizontal (p. ej. tableta apaisada de 1024×768) usan el diseño de escritorio: revisar si se solapan dock y zonas.
- [ ] README → sección **"Reparto del trabajo"** sin completar (la tiene que rellenar el equipo).
- [ ] El README habla de "Novedades de la iteración 2 y 3"; antes de entregar, conviene reducirlo al formato "breve" que pide el enunciado.
- [ ] Cifras escritas a mano en los textos de las misiones (ver §5): validarlas si cambia el modelo.
- [ ] GitHub Pages: la Action está subida, pero hay que activar *Settings → Pages → Source: GitHub Actions* (una vez; lo hace el usuario) y comprobar que la primera ejecución publica https://spokkirdev.github.io/Sumendia_BikeRush/. Todo push a `main` queda publicado; para pruebas, usar otra rama. Se puede retirar con *Unpublish site* o haciendo privado el repositorio.
- [ ] Idea sin implementar: rondas de decisión de negocio ("¿cuántas bicis despliegas…?") con puntuación de ingresos frente a bicis ociosas.
- [ ] Chunk JS grande (~1,36 MB, 385 kB gzip; `chunkSizeWarningLimit: 2000`): la primera carga en móvil con mala conexión tarda. Posible mejora: dividir three/drei en un chunk aparte o cargar el panel de tendencias bajo demanda.

### Resuelto
- Rendimiento en equipos modestos y HUD que tapaba la ciudad en el móvil (iteración 9).
- Repositorio git creado y subido a GitHub (iteración 7).
- Bug `m.desc` en la lista de misiones (iteración 6).
- Tildes y ñ ilegibles en Windows (iteración 4).
- Objetos sobre calles y costa (iteración 3, auditado).
- Misiones poco visibles (iteración 2).
