# Bike Rush · Santander

**Un simulador de movilidad que convierte datos en decisiones.**
Aplicación web de una sola pantalla para explorar cómo cambia la demanda de bicicletas al modificar la hora, el clima, la temperatura, el tipo de jornada y la madurez del servicio. Está pensada para altos directivos: un panel con KPIs que resulta familiar, pero con mecánicas de juego.

1. **Explorar (juego de cartas).** En 7 rondas aparecen dos cartas por tendencia del histórico: una es verdad y la otra no. Al elegir, la carta se gira, se muestra el resumen con su gráfico y, si aciertas, sumas puntos con bonus por racha.
2. **Estimar, interactuar y visualizar (la isla).** Santander como isla 3D flotante, que se puede girar y acercar. Aparecen el Palacio de la Magdalena, el Centro Botín, la Catedral, las playas de El Sardinero, el Gran Casino, el Faro de Cabo Mayor, el estadio, la Grúa de Piedra, el puerto con el ferry, la Isla de Mouro y Peña Cabarga. Los ciclistas que circulan por los carriles bici son proporcionales a la estimación (1 ciclista ≈ 3 alquileres/hora) y la cifra flota sobre la ciudad junto con su variación frente al escenario de referencia.

### Novedades de la iteración 2

* **Ciudad más viva.** Hay una red viaria con coches (anillo y cuatro calles, con semáforos y pasos de cebra), peatones en aceras, el paseo marítimo y la playa, y autobuses urbanos. Los coches siguen el perfil horario medio del histórico. Los ciclistas, que vienen del estimador, siguen siendo lo más visible: son algo más grandes y llevan un halo luminoso en el carril bici.
* **Cámara fluida.** Usa `camera-controls`, con inercia suave, zoom hacia el cursor, vuelos amortiguados a cada zona, límites para no perder la isla y un giro lento automático tras 25 s sin tocar nada.
* **Misión guiada.** Bajo el nivel aparece siempre la misión actual (10 en total), con el objetivo, una pista y un botón **Guíame** que vuela a la zona y abre el control correspondiente. El icono flotante implicado se marca con la etiqueta "Misión". Al completarla se explica qué ha cambiado en la ciudad y se pasa a la siguiente, para descubrir paso a paso la hora punta, la noche, la tormenta, la nieve, la playa, 2011 y más.

### Novedades de la iteración 3

* **Trazado revisado y auditado.** La ciudad se ha rediseñado sobre un plano coherente: el anillo de la bahía con carril bici, la avenida y el paseo marítimo, las calles Burgos, San Fernando, Cádiz y Joaquín Costa unidas al anillo, y los bucles del Centro, La Magdalena y las lomas del oeste. Los edificios se colocan de forma determinista (`web/src/scene/layout.js`), alineados a las calles y nunca sobre calzadas, carriles, monumentos ni la costa. `node web/tools/audit.mjs` comprueba con rectángulos orientados (SAT) que no se solapa nada: 437 objetos, 0 solapes.
* **Más parecido a Santander.** Se han añadido los Jardines de Pereda con su templete, el Banco Santander con el arco sobre San Fernando, el Ayuntamiento, el Mercado de la Esperanza, la Plaza Porticada, el Hotel Real, el Palacete del Embarcadero y la dársena de Puertochico. También hay una fila de casas con mansarda frente a la bahía, como en el Paseo de Pereda.
* **Variedad de edificios.** Hay manzanas del ensanche con miradores blancos acristalados, tejados a cuatro aguas, mansardas con buhardillas, torres de cristal, villas con tejado a dos aguas en El Sardinero, naves en la zona portuaria y azoteas con depósitos y aparatos de aire. Además, árboles (incluidos tamarices en el paseo), farolas, bancos y estaciones de bici.
* **Mar y alrededores con vida.** Hay surfistas en El Sardinero y Somo, olas rompiendo en la orilla, gaviotas, delfines, un mercante y pesqueros con estela, boyas, kayaks, una avioneta con pancarta y la costa de enfrente (Somo y Pedreña) con casas y pinares.

### Novedades de la iteración 5: modo simulación

Al terminar las cartas se elige entre **Comenzar simulación** y **Visitar la isla**. También se llega desde la isla, con el botón *Simulaciones*.

* **Tormenta repentina (*Sudden Storm*).** Es un guion de 5 pasos con cámara dirigida: el jugador no puede mover la cámara hasta terminar.
  1. **Calma:** sábado a las 13:00, con sol y 24 °C. El estimador da 612 alquileres/h.
  2. **Aviso:** temblor de cámara, destello, rayos y la lluvia que entra poco a poco.
  3. **Refugio:** los ciclistas aparcan la bici en el carril y corren al edificio más cercano. Flotan marcadores −3 (1 ciclista ≈ 3 alquileres/h) y el KPI baja hasta 335/h (−45 %).
  4. **Decisión:** rebajar el precio (10–50 %), dar minutos gratis (5–30 min) o no hacer nada.
  5. **Consecuencias:** se revela el efecto en alquileres e ingresos, con efectos visuales (etiquetas sobre las estaciones, ciclistas que vuelven a montar con +3) y una comparativa con las demás opciones. Las insignias *Caja protegida* y *Ciudad en marcha* dan puntos.
* **Ola de calor (*Heat Wave*, iteración 11).** El mismo formato y las mismas opciones, en la playa del Sardinero.
  1. **Calma:** el mismo sábado a las 13:00 con 24 °C, playa llena y bicis por el paseo (612 alquileres/h).
  2. **Aviso:** el termómetro sube a 35 °C, salta la alerta por ola de calor, sube vapor del asfalto y de la arena, y el aire se llena de calima.
  3. **A la orilla:** los ciclistas aparcan la bici y bajan a la costa; la arena y el agua se llenan de bañistas y las calles se vacían. El KPI baja a 479/h (−22 %).
  4. **Decisión:** las mismas tres medidas que en la tormenta.
  5. **Consecuencias:** textos y efectos propios del calor (por ejemplo, los minutos gratis llenan otra vez el paseo con trayectos cortos a la playa, pero cada viaje corto deja de facturar).
* **Qué es dato y qué es supuesto:**
  * La caída de la demanda sale del **estimador**: mismo escenario y solo cambia el clima.
  * Que los ocasionales abandonen más que los abonados sale del **histórico**, fines de semana de 11 a 15 h: con lluvia, −52 % frente a −42 % (`trends.stormSim`); con calor extremo (≥ 33 °C frente a 22–29 °C, despejado), −37 % frente a −15 % (`trends.heatSim`).
  * La tarifa (0,15 €/min, 15 min de media), la elasticidad (−0,5) y el "efecto precio cero" (×1,5) son **supuestos de negocio**, porque el dataset no tiene precios. Son los mismos en las dos simulaciones, están en `web/src/sim/common.js` y se muestran en la interfaz.

### Novedades de la iteración 9: rendimiento y móvil

* **Calidad gráfica adaptativa.** Al arrancar se elige *Alta*, *Media* o *Baja* según el dispositivo (núcleos, memoria, pantalla táctil y GPU). Si los FPS se hunden, baja un nivel sola. También se puede fijar en *Parámetros → Calidad gráfica* o con `?q=alta|media|baja` en la URL. En todos los niveles se ven **los mismos ciclistas y las mismas cifras**: solo cambian las sombras, el resplandor, la resolución y la cantidad de decorado (peatones, coches, gaviotas, gotas).
* **Mucho menos trabajo por fotograma**, con el mismo aspecto: de unas 1.400 llamadas de dibujo y 1,2 millones de triángulos a unas 300 y 300.000 en calidad alta (unas 200 en baja). Cómo se ha conseguido:
  * Las piezas estáticas que comparten material (monumentos, rocas, carreteras, estaciones, mobiliario) se fusionan en una sola malla (`scene/Merged.jsx`).
  * Autobuses, veleros y la playa pasan a ser instancias.
  * Solo se dibujan los ciclistas, coches y peatones visibles.
  * La sombra de las figuras pequeñas queda solo para la calidad alta.
  * El viñeteado es CSS y el desenfoque de cristal solo se usa en calidad alta.
  * Detrás de la intro y de las cartas, la isla se dibuja a menos resolución y, en calidad media y baja, se congela.
* **Interfaz para móvil y tableta en vertical.** La isla manda:
  * Arriba, una barra fina con el nivel, la misión plegada en una línea (con *Guíame*) y botones de icono.
  * Abajo, un panel bajo con la cifra y la variación, y encima los accesos a zonas, que se deslizan.
  * Parámetros y Tendencias se abren como hojas inferiores.
  * En la simulación, el KPI se compacta, las gráficas se abren con un botón y el relato va en una hoja inferior.
  * El encuadre de la cámara se adapta a la pantalla vertical.

### Novedades de la iteración 12: informes PDF

Un botón **Informe PDF** genera en el navegador un resumen de 3 páginas pensado para dirección, con las cifras de esa pantalla:

* **Al terminar las cartas — *Claves de la demanda*.** Los 7 hallazgos del histórico, sus implicaciones para el negocio (reequilibrio de flota antes de los picos, clima, temporada, clientes y tarifas, capacidad, previsión) y 6 gráficas.
* **En la isla, en cualquier momento — *Informe de escenario*.** Estimación con su rango probable, comparación con la referencia (avisa si la diferencia es menor que el error del modelo), curva de 24 h y un análisis de sensibilidad: cuánto cambia la demanda si cambia una sola condición.
* **Al final de cada simulación — *Informe de simulación*.** Impacto del imprevisto, quién deja la bici, la decisión tomada, la mejor opción según la prioridad (caja o viajes), una matriz con las 9 opciones posibles, el gráfico viajes frente a ingresos y los supuestos de negocio.

Todas las cifras salen del histórico, del estimador o de los supuestos declarados, y cada informe termina con el método y sus límites. La librería del PDF (jsPDF) solo se descarga al pulsar el botón.

### Novedades de la iteración 13: reto de decisión periódico

En la isla, bajo la misión actual, aparece la tarjeta **Reto de decisión**. Cada cierto tiempo (ahora, 1 minuto, para poder verlo) sale una pregunta nueva planteada como una decisión de negocio: dónde reforzar la flota antes de un pico, cuándo hacer mantenimiento, cuándo lanzar una promoción, qué hacer con las tarifas en una tormenta, cuánto fiarse del modelo… Se responde con el botón *Responder*, con las mismas dos cartas del juego del inicio. Si aciertas, sumas 75 puntos; después, la tarjeta muestra la cuenta atrás hasta la siguiente pregunta. Las respuestas correctas y sus cifras se calculan con el histórico, el estimador o las simulaciones.

### Textos y tildes

Antes, en Windows, `analysis/pipeline.py` escribía los JSON con la codificación por defecto del sistema (cp1252). La web los lee como UTF-8, así que todas las tildes y la ñ de las cartas aparecían como `�`. Ahora el script escribe los JSON en UTF-8 y con escapes `\uXXXX` (solo ASCII), de modo que se leen bien sin importar la codificación. La consola de salida también se configura en UTF-8. El repositorio incluye un `.editorconfig` para que los editores guarden en UTF-8. Además, cifra y unidad (`13 %`, `28 °C`) van unidas por un espacio de no separación para que nunca se partan en dos líneas.

## Cómo arrancarlo

Requisitos: [uv](https://docs.astral.sh/uv/) (Python) y Node.js 20.19 o superior.

```bash
# 1) Análisis + modelo (regenera web/src/data/*.json a partir de data/hour.csv)
uv sync
uv run python analysis/pipeline.py

# 2) Web
cd web
npm install
npm run dev          # abre http://localhost:5173
```

Los JSON ya están generados en el repositorio, así que el paso 1 solo es necesario si queréis reentrenar el modelo.

Comprobaciones (las mismas que ejecuta la integración continua):

```bash
cd web
npm run check        # lint + pruebas + auditoría de la ciudad + build
npm test             # solo las pruebas: incluye la paridad del estimador con scikit-learn en los 18.432 escenarios posibles
```

Versión estática (por ejemplo, para GitHub Pages):

```bash
cd web
npm run build        # genera web/dist/ (rutas relativas, base './')
npm run preview      # sirve dist/ en http://localhost:4173
```

El repositorio incluye dos Actions: `ci.yml` (en cada push y pull request: lint, pruebas, auditoría de dependencias y comprobación de que los JSON publicados salen del pipeline) y `deploy.yml`, que en cada push a `main` pasa las pruebas, audita la ciudad, compila la web y la publica en GitHub Pages: https://spokkirdev.github.io/Sumendia_BikeRush/. Solo hay que activarla una vez en *Settings → Pages → Source: GitHub Actions*.

## Estructura

```
data/hour.csv              Dataset UCI Bike Sharing (horario, 2011–2012)
analysis/pipeline.py       Exploración, entrenamiento, validación y exportación a JSON
pyproject.toml, uv.lock    Entorno Python reproducible (uv)
web/                       Vite + React + Three.js (React Three Fiber)
  src/data/model.json      Árbol de decisión exportado (nodos, umbrales, rangos por hoja)
  src/data/trends.json     Tendencias y cartas del juego calculadas del histórico
  src/lib/model.js         Estimador en el navegador: recorre el árbol
  src/cards/               Juego de cartas (Explorar)
  src/scene/               Isla 3D procedural: costa, ciudad, monumentos, ciclistas, clima
  src/scene/layout.js      Colocación sin solapes de edificios, árboles y mobiliario
  src/scene/Merged.jsx     Fusión automática de mallas estáticas (menos llamadas de dibujo)
  src/lib/quality.js       Niveles de calidad gráfica y detección del dispositivo
  src/ui/                  Menú de parámetros, panel de tendencias, gráficos SVG
  src/sim/                 Modo simulación: supuestos comunes (common.js), registro (index.js),
                           guiones y cifras (storm.js, heat.js) e interfaz (SimHud.jsx)
  src/quiz/                Reto de decisión periódico: preguntas (questions.js) e interfaz (Quiz.jsx)
  src/report/              Informes PDF: maquetación (pdf.js) y contenido de los tres informes (reports.js)
  tools/audit.mjs          Auditoría geométrica de solapes (node tools/audit.mjs)
  test/                    Pruebas (Vitest): paridad del estimador, simulaciones, misiones, retos e informes
  eslint.config.js         Reglas de lint (JavaScript y hooks de React)
```

## Hallazgos del análisis

* **Dos ciudades en una.** Los laborables tienen dos picos de desplazamiento, a las 8:00 (477 alquileres/h) y a las 17:00 (525/h). Los no laborables forman una sola curva de ocio con el máximo a las 13:00. El tipo de jornada no sube ni baja la demanda: le **cambia la forma**.
* La **lluvia ligera** reduce la demanda media un **45 %** frente a un día despejado.
* La **temperatura** multiplica la demanda: entre 28 y 32 °C se alquilan unas 9 veces más bicis por hora (335) que entre −8 y −4 °C (37). Con calor extremo vuelve a bajar.
* De 2011 a 2012 la demanda media creció un **63 %**, con el servicio en plena adopción. Por eso el modelo incluye el año como variable de entrada: sin él, subestima todo el periodo de prueba.
* Los usuarios ocasionales hacen el **32 %** de los viajes en festivos, frente al **13 %** en laborables.

## Técnica elegida y error

* **Modelo:** `DecisionTreeRegressor` (scikit-learn) con las entradas `hr`, `workingday`, `weathersit`, `temp` y `yr`. **No** usa `casual` ni `registered`.
* **Validación:** división cronológica. Se entrena con el 80 % más antiguo (hasta el 07/08/2012) y se prueba con el 20 % final (3.476 horas).
* **Selección de hiperparámetros:** validación cruzada temporal (`TimeSeriesSplit`, 4 cortes) **solo dentro del entrenamiento**. Resultado: profundidad 13 y `min_samples_leaf=5`.
* **Error (MAE en prueba):**

| Modelo | MAE (bicis/h) |
|---|---|
| Media global | 175,0 |
| Media por hora × tipo de día | 101,6 |
| Árbol profundidad 5 (4 variables del enunciado) | 99,4 |
| Árbol profundidad 5 (+ año) | 92,6 |
| **Árbol profundidad 13 (elegido)** | **56,6** (≈ 23 % de la media de prueba) |

* **En el navegador:** el árbol se exporta a JSON y la web lo recorre en cada cambio de parámetro, así que no hace falta servidor. Para cada hoja se guardan también los percentiles 25 y 75 de los datos de entrenamiento, que se muestran como "rango probable".
* La comparación 08:00 frente a 18:00 (o cualquier otra) sale del estimador. Usad **Fijar como referencia** y cambiad un parámetro: la variación en % y la curva de 24 h del panel *Tendencias → Tu escenario* se recalculan con el modelo.

## Limitaciones

* Los datos son de **Washington D.C. (Capital Bikeshare, 2011–2012)**. Santander es una **metáfora visual**: la isla no predice la demanda real de Santander ni la actual.
* La categoría "Tormenta" (`weathersit = 4`) solo tiene 3 horas en el histórico, así que su estimación es orientativa.
* Un árbol de decisión da una salida **escalonada**: pequeñas variaciones de temperatura pueden no cambiar la cifra o hacerla saltar.
* El modelo es interpolativo: fuera de los rangos observados (por ejemplo, 2013 o climas extremos) no extrapola tendencias.
* En el modelo, "Tormenta" y "Lluvia ligera" dan la misma estimación (el árbol no separa la categoría 4, con solo 3 horas). El efecto de las decisiones de precio en la simulación se basa en supuestos de negocio explícitos, no en datos.
* Ola de calor: el estimador da 479/h a 35 °C (−22 %, en línea con el −24 % del histórico), pero a partir de 36 °C salta a 333/h porque hay muy pocas horas tan calurosas. Por eso la simulación usa 35 °C.
* La geografía es estilizada y procedural (sin modelos 3D externos). Las posiciones son aproximadas.
* En móviles muy modestos, la calidad *Baja* renuncia a las sombras y al resplandor nocturno para mantener la fluidez.

## Herramientas de IA usadas

* **Claude (Anthropic) con Claude Code**: generación del pipeline de análisis, del estimador exportable, de la escena 3D procedural, de la interfaz y de este README, con iteraciones guiadas por capturas de pantalla.
* Todas las cifras de la interfaz y del README salen de `analysis/pipeline.py` sobre `hour.csv`. No hay números inventados.

## Reparto del trabajo

> _Completar por el equipo:_ quién definió el concepto y la UX, quién validó el análisis y el modelo, quién revisó la integración y las pruebas, etc.

## Créditos

Datos: *Bike Sharing Dataset*, Hadi Fanaee-T, UCI Machine Learning Repository, licencia CC BY 4.0. Tipografías: Inter y Space Grotesk (SIL OFL).
