# CLAUDE.md · Bike Rush · Santander

> **Documento vivo.** Es la memoria del proyecto: decisiones, ideas, convenciones y estado.
> **Protocolo obligatorio en cada cambio:**
> 1. **Antes** de tocar código, lee este archivo entero y comprueba que el cambio no contradice una decisión registrada (§3, §5). Si la contradice, avísalo al usuario antes de seguir.
> 2. **Después** del cambio, actualiza este archivo: añade una entrada al registro de iteraciones (§8), corrige las secciones que hayan quedado desfasadas (arquitectura, cifras, pendientes) y mueve a "Resuelto" lo que se haya arreglado.
> 3. Si el usuario expresa una preferencia o rechaza algo, anótalo en §3 con el motivo.
> 4. Mantén el README.md coherente con lo que se diga aquí (el README es el entregable; este archivo es el cuaderno interno).
> 5. Si el cambio toca la arquitectura, el flujo de datos, el modelo o el despliegue, actualiza también `EXPLICACION.md` (explicación técnica completa para ingenieros que no conocen el proyecto).
> 6. Antes de dar un cambio por terminado, `cd web && npm run check` (lint + pruebas + auditoría de la ciudad + build) tiene que pasar. Si cambia `pipeline.py`, regenera y comprueba que las pruebas siguen en verde.
>
> Última revisión: 2026-12-10 · iteración 15 (subida a GitHub de las iteraciones 10–14). Hoja de ruta profesional en `REVISION.md`.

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
- **Modo simulación** (iteración 6): situaciones guionizadas por pasos, con una interfaz propia y más minimalista. Simulación 01: *Tormenta repentina* (*Sudden Storm*). Simulación 02: *Ola de calor* (*Heat Wave*), activa desde la iteración 11.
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
| Primero se pule la tormenta; la ola de calor se queda como "En desarrollo" y en gris | Iteración 6 (superada en la 11) |
| Botón para descargar un **informe PDF** con el resumen de los datos al final de las cartas, al final de cada simulación y en cualquier momento en la isla. Debe ser **útil para directivos** que toman decisiones con esta herramienta | Iteración 12 |
| **Reto de decisión periódico** en la columna de misiones de la isla, con la estética del juego de cartas del inicio: cada cierto tiempo sale una pregunta distinta (dos cartas, relacionada con toma de decisiones); se responde con un botón de play, si aciertas sumas puntos y después aparece una cuenta atrás hasta la siguiente. **1 minuto entre preguntas** para poder observarlo | Iteración 13 |
| `EXPLICACION.md` es **solo local**: no se sube a GitHub (excluido en `.git/info/exclude`) ni se enlaza desde el README | Iteración 15 |
| Ola de calor: (1) zoom a la playa con gente en la arena y bicis pasando → (2) vapor, humo y efectos de calor → (3) la gente se baja de la bici y se acerca a la costa, el uso baja y salta la alerta de ola de calor → (4) **las mismas opciones** que en la tormenta → (5) consecuencias adaptadas a la situación. Reutilizar los recursos de la tormenta para que haya cohesión | Iteración 11 |

## 4. Arquitectura actual

```
bike-rush/
  data/hour.csv              Dataset UCI (17.379 filas)
  analysis/pipeline.py       Exploración → entrenamiento → validación → exportación JSON
  pyproject.toml, uv.lock, .python-version (3.12)   Entorno Python (pandas, scikit-learn, numpy)
  .editorconfig              UTF-8, LF, salto final
  .github/workflows/ci.yml   CI en cada push y PR: lint, pruebas, auditoría de la ciudad, npm audit, build y reproducibilidad del modelo (regenera los JSON y exige git diff vacío)
  .github/workflows/deploy.yml  Action: en cada push a main → npm ci, lint, pruebas, auditoría, build y publicación en GitHub Pages
  .github/dependabot.yml     PR automáticos de actualización (npm semanal; uv y Actions mensual)
  README.md                  Entregable
  EXPLICACION.md             (solo local, no se sube) Explicación técnica completa (arquitectura, tecnologías, flujo de datos, 3D, rendimiento, despliegue), pensada para ingenieros nuevos y para usar como contexto en Claude
  REVISION.md                Revisión de ingeniería (iteración 14): qué se corrigió y hoja de ruta hacia un uso profesional (datos de cliente, ciclo de vida del modelo, escalado)
  web/                       Vite 7 + React 18 + three 0.170 + R3F 8 + drei 9 + postprocessing + zustand 5 + jspdf 4 (bajo demanda). Node ≥ 20.19
    vite.config.js           base './'; CSP inyectada en el build; chunks `three` y `react` aparte (caché entre versiones); configuración de Vitest
    eslint.config.js         ESLint 9: recomendadas + hooks de React (el espacio de no separación en textos está permitido)
    tools/audit.mjs          Auditoría geométrica (SAT con rectángulos orientados)
    test/                    Vitest (Node): model.test.js (paridad con scikit-learn en los 18.432 escenarios de la interfaz), content.test.js (simulaciones, misiones, retos), reports.test.js (los tres PDF)
      fixtures/model-parity.json  Predicciones de scikit-learn por escenario  ← GENERADO por pipeline.py
    src/
      main.jsx               Monta App dentro de ErrorBoundary; expone window.bikeRush (store) solo en desarrollo o con ?debug (y, en desarrollo, window.__gl / window.__scene)
      ui/ErrorBoundary.jsx   Barreras de error: la de la escena muestra SceneFallback (sin WebGL la interfaz sigue funcionando); la general, AppFallback con «Volver a cargar»
      App.jsx                HUD: TopLeft (nivel + MissionCard + lista), Menu (parámetros), Zones (ir a), Dock (KPIs), botón Tendencias
      store.js               zustand: phase, params, reference, score, misiones (MISSIONS + check), level(), currentMission(), quality/qualityMode
      lib/quality.js         Niveles de calidad (PRESETS high/medium/low), detectTier(), modo guardado en localStorage o ?q=
      lib/model.js           Recorre el árbol exportado: leafOf(), predict(), predictDay(), WEATHER, fmtHour
      data/model.json        Árbol (nodos f/t/l/r, hojas v/lo/hi/n), meta (SHA-256 del dataset, versión de scikit-learn, semilla), métricas, cvGrid  ← GENERADO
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
      sim/common.js          Común a las simulaciones: supuestos ECON/FARE, makeOptions, makeNumbers (N), makeOutcome, makeBadges, decisionLook
      sim/index.js           Registro: SIMS = { storm, heat }, simById(id), SIMULATIONS (tarjetas del selector)
      sim/storm.js           "Tormenta repentina": BASE/STORM, HIST (trends.stormSim), N, outcome, OPTIONS, BADGES, STEPS, SHOTS, sceneFor(), UI (textos y efectos)
      sim/heat.js            "Ola de calor": BASE/HEAT (35 °C), HIST (trends.heatSim), misma forma que storm.js; planos en la playa del Sardinero
      sim/SimHud.jsx         SimPicker (selector) + SimHud (marcador, aviso superior, KPI en vivo con termómetro opcional, gráficas laterales, panel narrativo con play/decisión/resultado); lee la simulación activa con simById
      scene/Heat.jsx         Ola de calor: HeatFx (vapor como nube de puntos animada en la GPU) y Swimmers (bañistas y flotadores)
      quiz/questions.js      Retos de decisión: 11 preguntas generadas con cifras del histórico, del estimador o de las simulaciones; QUIZ_EVERY (60 s), QUIZ_PTS (75), quizQuestion(n)
      quiz/Quiz.jsx          QuizCard (tarjeta en la columna de misiones: disponible o cuenta atrás), QuizModal (dos cartas, reutiliza TwoCards y CardChart de CardGame), useQuiz()
      ui/ReportButton.jsx    Botón «Informe PDF»: carga src/report y jsPDF con import dinámico solo al pulsarlo
      report/pdf.js          Maquetación del PDF (clase Report sobre jsPDF): portada, indicadores, texto con negritas, tablas, curvas, barras, tornado, dispersión, pie de página
      report/reports.js      Contenido de los tres informes: cardsReport (claves de la demanda), islandReport (escenario y sensibilidad), simReport (matriz de decisión); download(kind, args)
      styles.css             Tema oscuro "glass"; tipografías Inter + Space Grotesk
```

**Flujo de datos:** `params` (store) → `predict()` (árbol en el navegador, sin servidor) → `pred` → Dock, Counter, nº de ciclistas (`ridersFor`: 1 ciclista ≈ 3 alquileres/h, entre 2 y 320) y comprobación de misiones. `environment()` deriva cielo, luz, niebla, noche y calor de hora, clima y temperatura (interpolados con `useSmoothParams` en App).

**Flujo en simulación:** `store.sim = { id, step, ready, choice, result, gained, fresh }`. App sustituye los parámetros del jugador por `simById(sim.id).sceneFor(sim)` (clima o temperatura, demanda, refugio de los ciclistas, autobuses, coches, peatones, multitud de playa, bañistas, halo, etiquetas y dónde ponerlas). En la ola de calor (`heatFx`), App calcula `env.heat` (0–1) a partir de la temperatura suavizada: tiñe cielo, sol y niebla (calima), activa el velo CSS `.heat-veil` y la intensidad del vapor. La demanda de la escena es la del guion (sol, tormenta o resultado de la decisión). CameraRig aplica `SHOTS[step.shot]`, el lienzo tiene `pointer-events: none` y no hay giro automático. SimHud lanza los efectos (`triggerShake`, `triggerStrike`, destello CSS) y marca `ready` cuando pasa `step.dur`. Teclas: Espacio, Intro o → para avanzar.

**Parámetros:** `hr`, `workingday`, `weathersit`, `tempC` (convertido a normalizado con `tempRange` [-8, 39]) y `yr` (2011/2012). Por defecto: `{ hr: 13, workingday: 1, weathersit: 1, tempC: 20, yr: 1 }`.

## 5. Convenciones y reglas técnicas

- **Ninguna cifra inventada.** Toda cifra visible debe salir de `pipeline.py` (JSON) o del estimador en vivo. Las únicas cifras escritas a mano que quedan son objetivos de juego en `store.js` (700 bicis/h, "más de 230 ciclistas", < 15 bicis/h) y `content.test.js` comprueba que siguen siendo alcanzables y ciertas; el «% menor» de 2011 ya se calcula (`DROP_2011`). Los signos de las variaciones tampoco se escriben a mano (usa `spct` o equivalente).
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
- **Simulación nueva:** añadir un `sim/<id>.js` con la misma forma que `storm.js` y `heat.js` (`N`, `HIST`, `outcome`, `OPTIONS`, `BADGES`, `STEPS` con `kind` intro/event/impact/decide/outcome, `SHOTS`, `sceneFor`, `UI`), registrarlo en `SIMS` y en `SIMULATIONS` (`sim/index.js`). SimHud, App y World no se tocan: todo lo propio (textos, avisos, efectos, gráficas) va en `UI`. Las piezas económicas comunes salen de `common.js`.
- **Ciclistas en simulación** (`Cyclists dismount`): los que sobran pasan por wait → run → parked. Aparcan la bici en el carril (sin halo ni luz, porque el alquiler se ha cerrado), corren como figura de pie (`runnerGeo`) y desaparecen. Con `refuge="shelter"` (tormenta) van a la fachada más cercana (`BUILDINGS`, a menos de 12 unidades); con `refuge="coast"` (ola de calor) bajan a la orilla (`COAST`: arena del Sardinero, que "tira" más, o el borde de la costa) y van descendiendo por la arena. Si la demanda sube, vuelven a montar en su bici. Emiten `popQueue` (−3 / +3) que pinta `Pops`.
- **Clima fraccionario:** `environment()` acepta `weathersit` decimal y App lo interpola (2,6 s), para que el cielo se cierre de forma gradual. La lluvia también entra en rampa.
- **Rendimiento (iteración 9), reglas para no perderlo:**
  - **Calidad:** todo lo que dependa del nivel sale de `PRESETS[quality]` (`lib/quality.js`). Nunca reducir el número de **ciclistas** por calidad (representan la estimación); sí el decorado (`peds`, `cars`, `gulls`, `rain`, `stars`).
  - **Piezas estáticas nuevas:** dentro de un `<Merged>` se fusionan solas. Si una pieza se anima o se muestra/oculta, márcala con `userData={{ noMerge: true }}` (como el haz del faro). Si un componente monta o desmonta piezas según un dato, envuélvelo en `<Merged key={dato}>` (como las estaciones con `yr`). Los materiales transparentes o con `onBeforeCompile` no se fusionan: usa `alphaTest` si basta con recortar.
  - **Muchas copias de una figura:** `instancedMesh` y `mesh.count` = última instancia visible + 1 (ver Cyclists, Cars, Pedestrians, Buses, Boats). No basta con escalar a cero: lo escalado a cero también se dibuja.
  - **Nada de `backdrop-filter` nuevo sin comprobar `.q-medium`/`.q-low`:** ahí se anula y los paneles ganan opacidad.
  - **Medir:** en desarrollo, `window.__gl.info.render` (con `autoReset = false` para sumar las pasadas) y `window.__scene`. `?nomerge` desactiva la fusión para comparar. Cifras de referencia en §8.
- **Diseño compacto:** `@media (max-width: 640px), (max-height: 500px), (orientation: portrait) and (max-width: 1100px)` en `styles.css` y `COMPACT_Q` en `ui/useMedia.js` deben coincidir. Los textos largos de botones van en `.lbl` (se ocultan) y los cortos en `.lbl-s`. En compacto el contador 3D no se monta (la cifra está en el dock).
- **Cámara en vertical:** `ResponsiveFov` abre el campo de visión (máx. 62°) y sube el encuadre un 9 % con `setViewOffset`; por eso `camera.manual = true` y el formato lo gestiona ese componente.
- **Reto periódico** (`src/quiz/`): el estado vive en el store (`quizAt`, `quizN`, `quizHits`, `quizLast`, `quizOpen`; `answerQuiz(ok, pts, every)` suma puntos y programa el siguiente con `Date.now() + every`). El intervalo es `QUIZ_EVERY` en `questions.js` (60 s por petición del usuario, para observarlo; en un uso real, mucho más). Pregunta nueva = una función más en `QUESTIONS` que devuelva `{ id, icon, title, question, correct, wrong, insight, chart }`; la respuesta correcta y las cifras del *insight* se calculan, y la carta falsa es un distractor que se revela como tal. `chart` admite los tipos de `CardChart` o `null`. No persiste entre recargas (empieza disponible al entrar en la isla).
- **Informes PDF** (`src/report/`): misma regla de cifras que la interfaz (histórico, estimador o `ECON`), nada escrito a mano. Los textos propios de cada simulación van en `UI.report` de su módulo (`situation`, `ref`, `short`, `event`, `cause`, `hist`, `caveat`). Helvetica estándar solo admite WinAnsi: `safe()` sustituye −, ≈, ≥, ≤ y →; el espacio de no separación evita cortes y se dibuja como espacio normal. Los anchos se miden carácter a carácter (sin interletraje) porque jsPDF mide con kerning y dibuja sin él. jsPDF y el generador van en un chunk aparte (~390 kB, 130 kB gzip) que solo se descarga al pulsar el botón; no importarlos de forma estática.
- **Pruebas visuales:** Chrome headless por CDP (`window.bikeRush` para manejar el store, en desarrollo o con `?debug` en el build; `window.__boltHold = true` en desarrollo mantiene visible el rayo). Ojo: en headless (SwiftShader) los FPS son bajos y el tiempo de animación va más lento que el real. Para probar el caso sin WebGL: Chrome con `--disable-3d-apis`.
- **Pruebas automáticas** (`web/test/`, Vitest en Node): la lógica pura (modelo, simulaciones, retos, informes) se prueba sin navegador. Simulación nueva → entra sola en `content.test.js` (recorre `SIMS`); pregunta nueva → igual (recorre `QUIZ_COUNT`). Si cambias el modelo y una prueba de cifras documentadas falla, actualiza a la vez la prueba, §6 y los textos afectados. Los JSON de `test/fixtures/` se generan con el pipeline.
- **Seguridad:** la web es estática y no envía datos a ningún sitio; mantenerlo así. La CSP del build (`vite.config.js`) solo permite el propio sitio: **nada de scripts, fuentes o servicios de terceros (CDN, analítica) sin revisar la CSP y la privacidad**; nada de `eval`, `new Function` ni `innerHTML` con contenido variable. `npm audit --omit=dev --audit-level=high` debe estar limpio (lo exige la CI). Datos de un cliente: ver `REVISION.md` §4.1 antes de tocar nada (no se suben a git ni se publican en Pages).
- **Accesibilidad:** efectos de destello o de movimiento de cámara nuevos deben respetar `prefers-reduced-motion` (como `.sim-flash` y `Shake`). Atajos de teclado globales: no actuar si el foco está en un botón o campo.

## 6. Análisis y modelo (cifras vigentes, de `pipeline.py`)

- **Entradas del modelo:** `hr, workingday, weathersit, temp, yr`. Se añadió `yr` porque la demanda creció un **63 %** de 2011 a 2012 y sin él el modelo subestima todo el periodo de prueba.
- **División:** cronológica, 80 % de entrenamiento (hasta el 07/08/2012) y 20 % de prueba (3.476 horas).
- **Hiperparámetros:** `TimeSeriesSplit(4)` **solo dentro de train**, rejilla de profundidad 4–14 × `min_samples_leaf` {5, 10, 20, 40} → **profundidad 13, hoja mínima 5**.
- **MAE en prueba:** media global 175,0 · media hora × tipo de día 101,6 · árbol prof. 5 (4 variables) 99,4 · árbol prof. 5 (+ año) 92,6 · **elegido 56,6** (≈ 23 % de la media de prueba).
- Las hojas guardan P25/P75 de train → "rango probable".
- **Hallazgos:** dos picos en laborable (8 h: 477/h; 17 h: 525/h) frente a una joroba de ocio en festivo (máximo a las 13 h); la lluvia ligera reduce un 45 %; entre 28 y 32 °C hay unas 9 veces más demanda que entre −8 y −4 °C; los ocasionales son el 32 % en festivo y el 13 % en laborable; el mínimo está en la madrugada (4 h).
- **Simulación de la tormenta** (`trends.stormSim`, fines de semana de 11 a 15 h, lluvia = weathersit ≥ 3 frente a sol): los ocasionales son el 37,4 % de los viajes con sol y el 33,1 % con lluvia; con lluvia los ocasionales caen un −51,9 %, los abonados un −42,0 % y el total un −45,7 % (78 horas de lluvia frente a 821 de sol). Estimador para el sábado a las 13:00 con 24 °C en 2012: sol 612/h, tormenta 335/h (−45 %). **El árbol no separa la tormenta (4) de la lluvia (3).**
- **Supuestos de negocio de la simulación** (`ECON`): 0,15 €/min, 15 min de media (2,25 €/viaje ocasional), elasticidad −0,5 solo para ocasionales, efecto precio cero ×1,5, abonados con cuota fija. Ingresos/h: sol 515 €, tormenta 249 €. Consecuencia típica: ninguna medida compensa; rebajar o regalar minutos recupera viajes (de +6/h con una rebaja del 10 % a +72/h con 30 min gratis) pero reduce ingresos. Insignias: *Caja protegida* (≥ 90 % de los ingresos de no hacer nada) y *Ciudad en marcha* (≥ +5 % de viajes). Ninguna opción consigue las dos (verificado para todas las X): el dilema es intencionado. Solo «Sin medidas» y la rebaja del 10 % protegen la caja; la del 20 % no consigue ninguna (término medio sin premio).
- **Simulación de la ola de calor** (`trends.heatSim`, fines de semana de 11 a 15 h, despejado, 22–29 °C frente a ≥ 33 °C; 205 frente a 46 horas): los ocasionales son el 41,1 % de los viajes con temperatura agradable y el 34,1 % con calor extremo; con calor caen un −37,1 % los ocasionales, un −15,1 % los abonados y un −24,2 % el total. Estimador para el mismo sábado a las 13:00 en 2012: 24 °C → 612/h, **35 °C → 479/h (−22 %)**, coherente con el −24 % del histórico. Se eligió 35 °C porque a partir de 36 °C el árbol salta a 333/h (hoja con pocas horas tan calurosas). Ingresos/h: 566 € con 24 °C, 368 € con 35 °C. Mismos `ECON` que la tormenta. Consecuencias: sin medidas 479 y 368 €; −10 % → 487 y 347 € (*Caja protegida*); −20 % → 495 y 323 € (sin insignia); 10 min gratis → 539 y 258 € (*Ciudad en marcha*). Tampoco aquí ninguna opción consigue las dos insignias (comprobado para todas las X).
- **Limitaciones:** datos de Washington (Santander es metáfora); "Tormenta" solo tiene 3 horas; salida escalonada del árbol; no extrapola.

## 7. Cómo ejecutar y verificar

```bash
cd bike-rush
uv sync && uv run python analysis/pipeline.py   # opcional: regenera web/src/data/*.json
cd web && npm install && npm run dev            # http://localhost:5173
npm run check                                   # lint + pruebas + auditoría de la ciudad + build (obligatorio antes de cerrar un cambio)
node tools/audit.mjs                            # debe terminar en "OK: sin solapes"
npm run build && npm run preview                # versión estática en dist/ (con CSP; ?debug para window.bikeRush)
```

Entorno visto en el análisis: Windows 11, Node v26, uv 0.13, `.venv` y `node_modules` ya presentes. Vite 7 exige Node ≥ 20.19 (la CI usa 22).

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
| 10 | EXPLICACION.md | Documento técnico de unas 1.000 líneas para un ingeniero sin conocimiento previo del área: glosario, mapa del repo, pipeline y modelo (con el recorrido real del árbol para las 08:00), formato de los JSON, stack web, store y máquina de fases, flujo de datos, escena 3D (geografía, colocación y auditoría, ciclistas, ciudad, cámara), HUD, cartas y misiones, simulación (fórmula de `outcome` con ejemplos calculados), rendimiento (niveles, `Merged`, cifras), diseño compacto, CI/CD, recetas, limitaciones y preguntas para profundizar con Claude. Cifras comprobadas contra el código y el modelo actual (2026-12-09) |
| 11 | Ola de calor | Segunda simulación (*Heat Wave*), activa en el selector. Guion de 5 pasos en la playa del Sardinero: Calma (612/h, playa llena) → Aviso (el termómetro sube a 35 °C en ~4 s, alerta naranja, destellos de bochorno, vapor que sube del asfalto y la arena, calima dorada, cielo blanquecino) → A la orilla (los ciclistas aparcan y bajan a la costa, la playa y el agua se llenan de bañistas, las calles se vacían; 479/h, −22 %) → Decisión (mismas tres opciones) → Consecuencias con textos propios del calor. Pipeline: bloque `trends.heatSim` (modelo regenerado idéntico). Refactor: `sim/common.js` (economía compartida), `sim/index.js` (registro), `STEPS` con `kind`, SimHud/App/World genéricos; `Cyclists` con `refuge` (`shelter`/`coast`); `scene/Heat.jsx` (vapor en GPU, 900/500/240 puntos según calidad, y bañistas instanciados); `environment()` acepta `heat`. Corregido de paso «frente a el sol» → «frente al sol». Verificado con capturas headless de los 5 pasos (escritorio y móvil 390×844), regresión de la tormenta con cifras idénticas, sin errores en consola; build y auditoría OK (2026-12-09) |
| 12 | Informes PDF | Botón «Informe PDF» en tres sitios: resumen final de las cartas («Descargar el resumen en PDF»), panel de consecuencias de cada simulación y barra superior de la isla (icono en móvil). Tres informes A4 de 3 páginas con resumen ejecutivo, «Lectura para dirección» y método y límites: **Claves de la demanda** (4 indicadores, los 7 hallazgos, 6 implicaciones para el negocio —flota, clima, temporada, clientes, capacidad, previsión— y 6 gráficas); **Informe de escenario** (estimación con rango, comparación con la referencia y aviso si la diferencia es menor que el MAE, curva de 24 h, tornado de sensibilidad y tabla «una condición cada vez»); **Simulación** (impacto, quién se va, tu decisión, mejor opción según prioridad, matriz de decisión con las 9 opciones, dispersión viajes frente a ingresos, curva del día y supuestos de negocio). Dependencia nueva: `jspdf` 2.5, cargada bajo demanda (el bundle principal apenas cambia). En móvil, la tarjeta de nivel deja sitio al tercer botón. Verificado: PDF generados con Vite SSR y revisados como imagen; en Chrome headless (1440×900 y 390×844) los tres botones descargan su PDF sin errores en consola; build OK (2026-12-09) |
| 13 | Reto de decisión periódico | Nueva tarjeta «Reto de decisión» bajo la misión actual (y fila en la lista de misiones): cuando hay pregunta muestra «¡Nueva pregunta!» con botón *Responder* (y brillo pulsante); tras responder, cuenta atrás «Siguiente pregunta en m:ss» con anillo de progreso y el balance de aciertos. Al pulsar se abre una ventana con la estética del juego de cartas (dos cartas que giran, «Acertada / Descartada», explicación con gráfico del histórico cuando lo hay): +75 puntos si aciertas. 11 preguntas de decisión con cifras calculadas: reequilibrio antes del pico, ventana de mantenimiento, promoción para ocasionales, previsión de lluvia (estimador), flota en verano, qué palanca pesa más (estimador), tormenta y caja (`storm.outcome`), quién abandona con calor (`heatSim`), fiarse del modelo (MAE), servicio nocturno y planificar el crecimiento. Intervalo de 1 min. Refactor: `TwoCards` y `CardChart` exportados desde `CardGame.jsx`. Verificado en Chrome headless (1440×900 y 390×844): pregunta, acierto y fallo, puntos, cuenta atrás, desbloqueo de la siguiente pregunta al vencer el plazo, sin errores en consola; build y auditoría OK (2026-12-09) |
| 14 | Revisión de ingeniería | Revisión completa del código con criterio profesional (ver `REVISION.md`). **Seguridad:** `jspdf` 2.5 → 4.2 (DOMPurify con avisos críticos) y `vite` 5 → 7.3 → `npm audit` de 4 vulnerabilidades (1 crítica, 2 altas) a 0; CSP estricta en el build; `window.bikeRush` solo en desarrollo o con `?debug`. **Calidad:** ESLint 9 (5 avisos corregidos) y Vitest con 45 pruebas, entre ellas la paridad exhaustiva del estimador JS con scikit-learn (18.432 escenarios, todos idénticos); `npm run check`. **Pipeline:** `validate()` del CSV, `meta` en `model.json` (SHA-256, versión, semilla) y `test/fixtures/model-parity.json`; modelo regenerado idéntico. **Fallos corregidos:** misión «Viaje a 2011» decía 38 % y el dato redondeado es 39 % (ahora se calcula); signos escritos a mano en dos retos; oyente `wake` de la cámara sin retirar; Intro/Espacio en simulación pisaban al botón con foco; opciones de decisión sin Espacio y con Intro que reiniciaba la cantidad; barajado sesgado de los retos; estado `toasts` muerto; antetítulo del resultado escrito a mano. **Robustez:** barreras de error (sin WebGL, aviso y la interfaz sigue funcionando). **Accesibilidad:** `prefers-reduced-motion` anula los destellos y el temblor de cámara. **Rendimiento:** chunks `three`/`react`/propio (una actualización descarga ~100 kB comprimidos en vez de ~400 kB). **CI/CD:** `ci.yml` (lint, pruebas, auditorías, build y reproducibilidad del modelo en cada push y PR), `deploy.yml` no publica si fallan lint o pruebas, Dependabot. Verificado: `npm run check` en verde, pipeline reproducible, Chrome headless contra el build con CSP (intro → isla → PDF descargado y revisado → simulación con teclado) sin errores ni violaciones de CSP, Chrome sin WebGL con la interfaz operativa y servidor de desarrollo de Vite 7 sin errores (2026-12-10) |
| 15 | Subida a GitHub | Commit y push a `main` de las iteraciones 11–14 tras `npm run check` en verde. Por petición del usuario, `EXPLICACION.md` se queda en local (excluido en `.git/info/exclude`) y se retira su enlace del README (2026-12-10) |

## 9. Pendientes y problemas conocidos

- [ ] **Simulación de tormenta, para pulir con el usuario:** validar con él los supuestos `ECON`, los planos de cámara, el ritmo (`dur` de cada paso) y si quiere más opciones de decisión (por ejemplo, reubicar bicis o avisos push). Posibles mejoras: paraguas o charcos, cola en las paradas de autobús, sonido (trueno).
- [ ] **Ola de calor, para pulir con el usuario:** validar los planos de la playa, la intensidad de la calima y el vapor, y el ritmo. Ideas: espejismo sobre el asfalto, ventiladores o fuentes, colas en los chiringuitos. Hoy los efectos de calor solo existen en la simulación; podrían activarse también en la isla con temperaturas altas.
- [ ] En escritorio con pantallas bajas (≤ 820 px de alto) solo se ve la primera gráfica lateral de la simulación; en anchos de 1100–1400 px la gráfica lateral y el panel de decisión pueden rozarse. (En móvil y tableta en vertical ya no aplica: diseño compacto.)
- [ ] Probar en móviles reales (Android de gama baja e iPhone): la detección de nivel y los FPS solo se han medido con emulación y SwiftShader. Ajustar `detectTier()` si algún dispositivo cae en un nivel equivocado.
- [ ] Portátiles de 641–1100 px en horizontal (p. ej. tableta apaisada de 1024×768) usan el diseño de escritorio: revisar si se solapan dock y zonas.
- [ ] README → sección **"Reparto del trabajo"** sin completar (la tiene que rellenar el equipo).
- [ ] El README habla de "Novedades de la iteración 2 y 3"; antes de entregar, conviene reducirlo al formato "breve" que pide el enunciado.
- [ ] Cifras escritas a mano en los textos de las misiones (ver §5): ya las vigila `content.test.js`; si una prueba falla tras reentrenar, ajustar el texto o el objetivo.
- [ ] GitHub Pages: la Action está subida, pero hay que activar *Settings → Pages → Source: GitHub Actions* (una vez; lo hace el usuario) y comprobar que la primera ejecución publica https://spokkirdev.github.io/Sumendia_BikeRush/. Todo push a `main` queda publicado; para pruebas, usar otra rama. Se puede retirar con *Unpublish site* o haciendo privado el repositorio.
- [ ] Idea sin implementar: rondas de decisión de negocio ("¿cuántas bicis despliegas…?") con puntuación de ingresos frente a bicis ociosas.
- [ ] Reto periódico: decidir el intervalo definitivo (hoy 1 min para la demostración), si debe guardarse entre sesiones (localStorage) y si conviene un aviso (toast o sonido) cuando sale una pregunta nueva. Ampliar el banco de preguntas (hoy 11; al agotarse se repiten en el mismo orden).
- [ ] Informes PDF: validar con el usuario el contenido y el tono (¿añadir logotipo propio, una portada de empresa o una captura de la isla?). Hoy no incluyen imágenes de la escena 3D.
- [ ] Primera carga de ~400 kB comprimidos de JS (three.js manda; ya dividido en chunks cacheables en la iteración 14). En móvil con mala red: pantalla de carga con progreso o panel de tendencias bajo demanda.
- [ ] **Antes de usar datos de un cliente** (bloqueante, `REVISION.md` §4.1): alojamiento con autenticación en vez de Pages público, datos fuera de git, anonimización/minimización, `ECON` por cliente.
- [ ] Activar la protección de `main` en GitHub (exigir `ci.yml` en verde y revisión de PR). Lo hace el propietario en *Settings → Branches*. Confirmar que el job `data` de `ci.yml` pasa en Linux en su primera ejecución (en Windows el pipeline es reproducible bit a bit).
- [ ] Pruebas de extremo a extremo (Playwright) y de componentes en CI; `ruff` para Python y una prueba de `validate()` con un CSV roto.
- [ ] Accesibilidad: gestión del foco en las ventanas modales (reto, hojas inferiores: `role="dialog"`, `aria-modal`, atrapar y devolver el foco) y auditoría WCAG 2.2 AA.
- [ ] Escalado del código (`REVISION.md` §3.1): *slices* en el store, contenido e idioma fuera del código, TypeScript gradual empezando por `lib/`, `sim/` y `report/`.

### Resuelto
- Vulnerabilidades de dependencias, ausencia de pruebas/lint/CSP, pantalla en blanco sin WebGL y cifra de la misión «Viaje a 2011» (iteración 14).
- Reto de decisión periódico en la isla (iteración 13).
- Informes PDF descargables en cartas, simulaciones e isla (iteración 12).
- Ola de calor implementada y SimHud desacoplado de `storm.js` con un registro de simulaciones (iteración 11).
- Rendimiento en equipos modestos y HUD que tapaba la ciudad en el móvil (iteración 9).
- Repositorio git creado y subido a GitHub (iteración 7).
- Bug `m.desc` en la lista de misiones (iteración 6).
- Tildes y ñ ilegibles en Windows (iteración 4).
- Objetos sobre calles y costa (iteración 3, auditado).
- Misiones poco visibles (iteración 2).
