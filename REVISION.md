# Revisión de ingeniería · Bike Rush · Santander

> Iteración 14 · 2026-12-10. Revisión completa del código (pipeline de Python, estimador, estado, escena 3D, simulaciones, retos, informes PDF, CI/CD y documentación) pensando en que el proyecto pueda crecer, mantenerse y llegar a un uso profesional.
> Este documento recoge **qué se encontró, qué se ha corregido ya y qué falta**, ordenado por prioridad. El estado vivo del proyecto sigue en `CLAUDE.md`; la explicación técnica, en `EXPLICACION.md`.

## 1. Veredicto

**La base es buena.** La arquitectura es sencilla y está bien pensada para su alcance: el modelo se entrena una vez en Python y viaja al navegador como datos (sin servidor que mantener ni datos que proteger en tránsito); la lógica de negocio está separada de la interfaz (`sim/common.js`, `sim/*.js`, registro de simulaciones); la regla «ninguna cifra inventada» se cumple casi siempre; el rendimiento está medido y tiene reglas escritas; y el pipeline es reproducible.

**Lo que faltaba para considerarlo profesional** era la red de seguridad: no había ni una prueba automática (el árbol de JavaScript podía divergir de scikit-learn sin que nadie lo notara), ni lint, ni barrera ante errores (sin WebGL, la pantalla quedaba en blanco), las dependencias de producción tenían **avisos de seguridad críticos**, y la Action publicaba en cada push a `main` sin comprobar nada salvo la geometría. Todo eso queda resuelto en esta iteración.

**Para un uso comercial con datos de un cliente** el cambio importante no es de código sino de **despliegue y gobierno del dato** (§4): hoy todo es público por diseño.

## 2. Qué se ha corregido en esta revisión

| Área | Problema | Corrección |
|---|---|---|
| Seguridad | `jspdf` 2.5.2 arrastraba DOMPurify con avisos críticos y altos (XSS, contaminación de prototipos). `vite` 5 tenía un aviso en el servidor de desarrollo (esbuild). `npm audit`: 4 vulnerabilidades (1 crítica, 2 altas) | `jspdf` 4.2 y `vite` 7.3 → **0 vulnerabilidades**. Los tres PDF verificados en Node y en Chrome |
| Seguridad | Sin política de seguridad de contenido | CSP estricta inyectada en el build (`vite.config.js`): solo el propio sitio, sin `eval`, sin conexiones a terceros, `object-src 'none'`, `form-action 'none'`, `referrer: no-referrer`. Verificado sin violaciones en Chrome |
| Seguridad | `window.bikeRush` (el store completo) expuesto en producción: cualquiera podía alterar puntos o escenario desde la consola | Solo en desarrollo o con `?debug` |
| Corrección del modelo | Nada garantizaba que el árbol recorrido en JS diera lo mismo que scikit-learn (redondeo de umbrales a 4 decimales, conversión de °C) | Prueba de **paridad exhaustiva**: los 18.432 escenarios posibles de la interfaz dan exactamente la misma hoja |
| Datos | El pipeline aceptaba cualquier CSV sin comprobarlo | `validate()`: columnas, vacíos, rangos, `cnt = casual + registered`, horas duplicadas. Falla con un mensaje claro |
| Trazabilidad | `model.json` no decía de qué datos ni con qué versión salía | `meta`: SHA-256 del dataset, filas, versión de scikit-learn, semilla (sin fecha, para que siga siendo reproducible) |
| Cifras | La misión «Viaje a 2011» decía «un 38 % menor»; el dato es 38,7 % → **39 %** (se truncó en vez de redondear) | La cifra se calcula del histórico; la excepción de §5 desaparece. Las de «Hora punta» (700 bicis/h, más de 230 ciclistas) y «Ciudad dormida» (< 15) quedan cubiertas por pruebas |
| Cifras | Los retos «Previsión de lluvia» y «¿Qué pesa más?» escribían el signo «−» a mano: tras un reentrenamiento podían mostrar un signo falso | El signo sale del cálculo (`spct`) |
| Robustez | Sin barrera de errores: un fallo de WebGL o de un componente dejaba la pantalla en blanco | `ui/ErrorBoundary.jsx`: sin WebGL, aviso en lugar de la isla y el resto sigue funcionando (verificado con Chrome sin WebGL); fallo general → pantalla con «Volver a cargar» |
| Accesibilidad | «Reducir movimiento» del sistema no desactivaba el doble destello blanco a pantalla completa ni el temblor de cámara | Ambos se anulan con `prefers-reduced-motion` |
| Accesibilidad | En simulación, Intro/Espacio avanzaban el paso aunque el foco estuviera en un botón (p. ej. «Salir de la simulación» hacía lo contrario de lo esperado). Las opciones de decisión no respondían a Espacio e Intro reiniciaba la cantidad elegida | El teclado global respeta el elemento con foco; opciones accesibles con Intro y Espacio |
| Fugas | El oyente `wake` de la cámara no se retiraba al desmontar | Se retira |
| Limpieza | Estado `toasts` que se escribía con un temporizador pero nunca se pintaba; barajado sesgado de los retos (`sort(() => Math.random() - 0.5)`); 5 avisos de lint (código no usado, carácter invisible en una expresión regular) | Eliminado / Fisher-Yates / corregidos |
| Rendimiento | Un único JS de 1,4 MB: cada actualización obligaba a descargar también three.js y React | Tres chunks (`three`, `react`, código propio). Una actualización de la app descarga ~100 kB comprimidos en vez de ~400 kB |
| Calidad | Sin lint ni pruebas | ESLint 9 (recomendadas + hooks de React) y Vitest: 45 pruebas (paridad, invariantes de las simulaciones, misiones, retos, informes). `npm run check` lo encadena todo |
| CI/CD | La Action publicaba sin pasar pruebas; nada se comprobaba en otras ramas | `ci.yml` en cada push y PR (lint, pruebas, auditoría de la ciudad, `npm audit`, build y **reproducibilidad del modelo**: regenera los JSON y exige que no cambien); `deploy.yml` no publica si falla el lint o una prueba; Dependabot para npm, uv y Actions |

## 3. Estado por áreas

### 3.1 Arquitectura y mantenibilidad

**Bien:**
- Tres piezas desacopladas (datos → JSON → web estática) con un contrato claro.
- Simulaciones como módulos con la misma forma y un registro: añadir una nueva no toca la interfaz.
- Economía compartida (`ECON`) separada del guion; supuestos visibles para el usuario.
- Documentación muy por encima de lo habitual (`CLAUDE.md`, `EXPLICACION.md`).

**A vigilar:**
- **El store es un solo bloque** (`store.js`) que mezcla fase, parámetros, misiones, simulación, retos y calidad. Con dos o tres funcionalidades más conviene partirlo en *slices* de zustand (`createParamsSlice`, `createSimSlice`, `createQuizSlice`…).
- **Contenido mezclado con código:** misiones, preguntas, textos de simulación y de informes están en JS. Para varios clientes o idiomas, extraerlos a ficheros de contenido (y usar un sistema de i18n) evita tocar código para cambiar un texto.
- **Sin tipos.** El contrato de `model.json`/`trends.json` y la forma de una simulación solo están documentados. Siguiente paso barato: JSDoc + `checkJs`, o migración gradual a TypeScript empezando por `lib/`, `sim/` y `report/` (lógica pura, ya cubierta por pruebas).
- `App.jsx` re-renderiza el árbol completo ~30 veces por segundo durante las transiciones de luz (`useSmoothParams`). Hoy no es un problema medido, pero si la escena crece, mover esa interpolación a `useFrame` o a un store aparte evitaría reconciliar React en cada paso.

### 3.2 Datos y modelo

**Bien:** validación cronológica correcta (último 20 %), selección de hiperparámetros solo dentro de train (`TimeSeriesSplit`), comparación honesta con referencias, `casual`/`registered` nunca como entrada, rango P25–P75 por hoja, límites declarados.

**A vigilar:**
- El árbol **no extrapola** y tiene saltos (36 °C → 333/h). Para un producto, un *gradient boosting* (LightGBM/XGBoost) exportado como lista de árboles daría mejor error y curvas más suaves; el intérprete de JS se generaliza sumando árboles y **la prueba de paridad se reutiliza tal cual**.
- **Sin ciclo de vida del modelo:** no hay calendario de reentrenamiento, ni seguimiento del error con datos nuevos (deriva), ni ficha del modelo publicada. Con datos reales de un cliente es imprescindible (§4).
- La «tormenta» tiene 3 horas en el histórico: el modelo la trata como lluvia. Está documentado; en un producto habría que avisarlo en la propia interfaz.

### 3.3 Seguridad y privacidad

**Situación actual: superficie de ataque mínima.** La web es estática, no tiene servidor, no tiene formularios, no hace peticiones a ningún sitio, no usa cookies ni analítica y solo guarda en `localStorage` la preferencia de calidad gráfica. **No trata datos personales**: el dataset son recuentos agregados por hora con licencia CC BY 4.0. No hay `innerHTML`, `eval` ni contenido de usuario renderizado. Con la CSP y las dependencias al día, no hay vulnerabilidades conocidas.

**El riesgo aparece al usar datos de un cliente** (ver §4.1).

### 3.4 Rendimiento y eficiencia

**Bien:** niveles de calidad adaptativos, fusión de mallas (~1.390 → ~300 llamadas por fotograma), instancias con `mesh.count`, cálculo del modelo en microsegundos en el navegador, jsPDF bajo demanda, chunks cacheables.

**A vigilar:**
- La primera carga sigue siendo de ~400 kB comprimidos de JS (three.js manda). En móvil con mala red, una pantalla de carga con progreso mejoraría la percepción; cargar el panel de tendencias bajo demanda ahorraría algo más.
- `Merged` compara las matrices y el aspecto de cada pieza fusionada cada 45 fotogramas: con muchas más piezas convendría muestrear por lotes.
- Falta medir en móviles reales (pendiente ya anotado en `CLAUDE.md`).

### 3.5 Calidad, pruebas y CI/CD

Ahora hay lint, 45 pruebas, auditoría geométrica, auditoría de dependencias, comprobación de reproducibilidad y despliegue condicionado a todo ello. **Lo que falta:**
- **Pruebas de extremo a extremo** en navegador (Playwright): recorrer intro → cartas → isla → simulación → PDF en cada PR. Hoy se hace a mano con Chrome sin interfaz (en esta revisión, con un script de CDP).
- **Pruebas de componentes** (Testing Library) para `SimHud`, `QuizModal` y `Dock`.
- Lint de Python (`ruff`) y una prueba de `validate()` con un CSV roto.
- Protección de la rama `main` en GitHub (exigir que `ci.yml` pase y revisión de PR antes de fusionar). Se activa en *Settings → Branches*; la tiene que activar el propietario del repositorio.

### 3.6 Accesibilidad

El lienzo 3D no es accesible por naturaleza, pero la información esencial está también en HTML (dock, paneles, informes). Pendiente: auditoría WCAG 2.2 AA (contraste de los paneles de cristal, foco visible, **gestión del foco en las ventanas modales** — el reto y las hojas no atrapan el foco ni lo devuelven al cerrar —, `role="dialog"`/`aria-modal`, textos alternativos de las gráficas SVG).

## 4. Hoja de ruta hacia un producto profesional

### 4.1 Antes de usar datos de un cliente (bloqueante)

1. **No publicar en un sitio público.** GitHub Pages sirve todo a cualquiera con el enlace, y el bundle contiene el modelo (umbrales, recuentos por hoja, P25/P75) y las tendencias derivadas de los datos. Con datos de un cliente eso es información de negocio expuesta. Opciones: alojamiento con autenticación corporativa (SSO) delante de la web estática (Azure Static Web Apps, Cloudflare Access, un bucket privado con CDN firmada) o un despliegue dentro de la red del cliente.
2. **Los datos del cliente no van a git.** Hoy `data/hour.csv` está versionado porque es público. Los datos de un cliente deben vivir en almacenamiento controlado (con cifrado en reposo y acceso por rol) y el pipeline leerlos de ahí; en el repositorio, como mucho, un CSV sintético para pruebas. Añadir esas rutas a `.gitignore` antes de la primera ejecución.
3. **Minimización y anonimización.** El pipeline solo necesita recuentos horarios agregados. Si el cliente entrega viajes individuales (con identificadores de usuario, tarjetas u orígenes y destinos), agregarlos y descartar los identificadores **antes** del pipeline, y documentarlo (RGPD: base jurídica, encargado del tratamiento, y una evaluación de impacto si hay datos de localización de personas).
4. **Contrato del dato.** `validate()` es la primera barrera; con datos reales conviene un esquema formal (pandera o Great Expectations) y un informe de calidad del dato en cada ejecución.
5. **Supuestos de negocio por cliente.** `ECON` (tarifa, duración, elasticidad) debe salir de la configuración del cliente, no del código, y la interfaz debe seguir mostrándolos como supuestos.

### 4.2 Para operar el modelo

6. **Artefacto de modelo versionado** que la web cargue en tiempo de ejecución (en vez de compilarlo dentro del bundle), validado con un esquema y con su `meta`. Permite reentrenar sin recompilar la web y servir un modelo distinto a cada cliente.
7. **Reentrenamiento programado** (mensual o semanal) con el mismo pipeline en CI, la prueba de paridad y un umbral de MAE que impida publicar un modelo peor.
8. **Seguimiento:** error del modelo con los datos nuevos, deriva de las variables y ficha del modelo publicada junto al artefacto.

### 4.3 Para escalar el equipo y el producto

9. TypeScript gradual y *slices* en el store (§3.1).
10. Contenido (misiones, retos, textos) e idioma fuera del código.
11. Pruebas de extremo a extremo y de componentes en CI; protección de `main`.
12. Monitorización de errores en producción (con aviso de privacidad y sin datos personales) y métricas de rendimiento reales (Web Vitals).
13. Auditoría de accesibilidad WCAG 2.2 AA.
14. `LICENSE` del proyecto y aviso de terceros (el dataset ya se atribuye; faltan las licencias de dependencias en el entregable si se distribuye).

## 5. Cómo verificar todo lo anterior

```bash
cd web
npm run check                 # lint + 45 pruebas + auditoría de la ciudad + build
npm audit --omit=dev          # 0 vulnerabilidades
cd .. && uv run python analysis/pipeline.py && git diff --stat web/src/data web/test/fixtures   # sin cambios = reproducible
```
