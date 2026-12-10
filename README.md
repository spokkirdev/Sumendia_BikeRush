# Bike Rush · Santander

Simulador web que convierte datos en decisiones: cómo cambia la demanda de bicis al modificar la hora, el clima, la temperatura y el tipo de jornada.

- **Demo:** https://spokkirdev.github.io/Sumendia_BikeRush/
- **Repositorio:** https://github.com/spokkirdev/Sumendia_BikeRush

## Cómo arrancarlo

Requisitos: [uv](https://docs.astral.sh/uv/) y [Node.js](https://nodejs.org/) 20.19 o superior.

1. Instala uv (si no lo tienes):
   - macOS / Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`
   - Windows (PowerShell): `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`
2. Clona el repositorio:
   ```bash
   git clone https://github.com/spokkirdev/Sumendia_BikeRush.git
   cd Sumendia_BikeRush
   ```
3. Instala Python y las dependencias y reproduce el análisis (entrena el modelo y regenera `web/src/data/*.json`):
   ```bash
   uv sync
   uv run python analysis/pipeline.py
   ```
4. Arranca la web y abre **http://localhost:5173**:
   ```bash
   cd web
   npm ci
   npm run dev
   ```

Versión estática (la misma que se publica en Pages): `npm run build` y después `uv run python -m http.server 8000 -d dist`, y abre **http://localhost:8000**. `npm run check` ejecuta lint, pruebas, auditoría de la ciudad y build.

## Hallazgo del análisis

El tipo de jornada no cambia tanto la cantidad como la **forma** de la demanda: en laborable hay dos picos de desplazamiento (8:00 con 477 alquileres/h y 17:00 con 525/h); en festivo, una sola curva de ocio con el máximo a las 13:00. Además, la lluvia ligera reduce la demanda un 45 %.

## Técnica elegida y su error

- **Modelo:** `DecisionTreeRegressor` (scikit-learn), profundidad 13 y hoja mínima 5, elegidos con `TimeSeriesSplit` dentro del entrenamiento.
- **Variables:** `hr`, `workingday`, `weathersit`, `temp` y `yr` (sin `casual` ni `registered`).
- **Validación:** último 20 % cronológico como prueba (3.476 horas, desde el 07/08/2012).
- **Error:** **MAE = 56,6 bicis/h** (≈ 23 % de la media de prueba), frente a 175,0 de la media global y 92,6 de un árbol de profundidad 5 con las mismas variables.
- El árbol se exporta a JSON y la web lo recorre en el navegador: todas las cifras salen del estimador o del histórico.

## Limitaciones

- Los datos son de Washington D.C. (2011–2012): Santander es una metáfora visual y no se predice su demanda real ni la actual.
- La categoría «Tormenta» solo tiene 3 horas en el histórico; el árbol la estima igual que la lluvia.
- El árbol da una salida escalonada y no extrapola fuera de los rangos observados (p. ej., 2013).
- El efecto de las decisiones de precio en las simulaciones se basa en supuestos de negocio explícitos, no en datos.

## Herramientas de IA

**Claude Code** (Anthropic) para construir los prototipos y probar las ideas rápido: pipeline de análisis, exportación del estimador, escena 3D, interfaz, pruebas y documentación. Las cifras se comprobaron contra el pipeline y las pruebas automáticas.

## Reparto del trabajo

Trabajo 100 % conjunto entre Asier y Alicia, en llamada durante todo el proyecto; todas las decisiones se tomaron en común.

## Datos y licencia

*Bike Sharing Dataset* (`data/hour.csv`), Hadi Fanaee-T, UCI Machine Learning Repository, licencia CC BY 4.0. Tipografías Inter y Space Grotesk (SIL OFL).

## Estructura

```
analysis/pipeline.py   análisis, entrenamiento, validación y exportación a JSON
data/hour.csv          dataset original
web/                   prototipo (Vite + React + Three.js); GitHub Pages publica web/dist con .github/workflows/deploy.yml
```
