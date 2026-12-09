# Urukais-El clima

**Web:** <https://urukais.com/domingo-1-26/> · **Código:** MIT · **Datos:** [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)

Aplicación meteorológica en español, adaptable a móvil y escritorio. Consulta ciudades del mundo, compara dos ubicaciones y muestra condiciones actuales y pronósticos con datos de [Open-Meteo](https://open-meteo.com/). Arranca en Reus (Tarragona) sin pedir ubicación. El **nombre del repositorio de GitHub no cambia**.

![Interfaz de Urukais-El clima en escritorio, con datos simulados para la captura](docs/observatorio-prueba.webp)

![Vista móvil del observatorio con datos simulados](docs/observatorio-movil.webp)

![Comparador con dos ciudades, con datos simulados](docs/observatorio-comparador.webp)

![Panel Tus estaciones con una favorita y el historial vacío, con datos simulados](docs/observatorio-estaciones.webp)

![Sección Acerca del observatorio en escritorio, con datos simulados](docs/observatorio-acerca.webp)

> Las cinco capturas usan una **respuesta de prueba simulada** (Reus, 9 de diciembre, 21:40). No representan datos meteorológicos reales ni una consulta en vivo.

## Estado de esta versión

- **Web publicada con GitHub Pages** en <https://urukais.com/domingo-1-26/> (la dirección `urukaisk-maker.github.io/domingo-1-26/` redirige allí), servida por HTTPS por GitHub. Consulta [Publicación en GitHub Pages](#publicación-en-github-pages) para saber qué cubre y qué no.
- El despliegue en Pages **no usa Docker**: publica la compilación estática de Vite. El contenedor Nginx sigue disponible y probado en CI, pero no es el medio de publicación elegido.
- Las pruebas automáticas se ejecutaron en Chromium de escritorio con respuestas simuladas de la API; incluyen Axe con contraste en cuatro temas.
- **Validación manual: no registrada.** No hay sesiones anotadas en [`docs/pruebas-manuales.md`](docs/pruebas-manuales.md) ni pruebas en dispositivos Android o iPhone físicos. El despliegue está verificado (carga, datos y rutas), pero eso no equivale a una validación de uso real.
- **No** se han probado dispositivos Android o iPhone reales. El guion para hacerlo está en [`docs/pruebas-manuales.md`](docs/pruebas-manuales.md), con una tabla de registro todavía vacía.
- **Docker local no se pudo probar en el entorno de esta revisión** (sin Docker, Podman ni Nginx instalados). La imagen y el arranque HTTP del contenedor **sí** se comprueban en CI; si construyes la imagen en tu equipo, confírmalo antes de afirmar que funciona.
- La geolocalización puede probarse en `localhost` (origen seguro). En HTTP público el navegador puede bloquearla; la búsqueda manual de ciudades sigue funcionando sin GPS.

## Novedades de 0.7.0

- **Tres horas distinguidas y explicadas**: «Hora del dato» (cuándo vale el dato del modelo), «Consultado a las» (cuándo se pidió) y la previsión de esa misma hora. El bloque «Sobre estos datos» las define una por una en vez de darlas por entendidas.
- **Probabilidad diaria con etiqueta**: la cifra de lluvia de cada día lleva «Prob. máx.» visible y un `aria-label` completo, de modo que un «0 %» no aparece huérfano. El primer día se marca como «Hoy» y la nota explica que el icono resume el código diario de Open-Meteo.
- **Periodo de precipitación literal**: se sigue leyendo de `current.interval` que devuelve la API («Acumulada en los 15 min anteriores», «1 hora anterior»), nunca fijado en el texto.
- **Historial y favoritas, sin contradicción**: guardar una ciudad no la añade a consultas recientes y el texto vacío lo dice; **comparar una ciudad sí cuenta como consulta**, pero solo entra al historial cuando su pronóstico llega correctamente. Si la consulta falla, no se guarda nada, y las ubicaciones GPS temporales nunca se registran.
- **Compartir más claro**: «Preparar enlace» pasa a «Compartir ciudad», que abre una confirmación con «Copiar o compartir enlace» antes de tocar el portapapeles.
- **Ajustes de caché**: la clave de memoria incluye el formato horario, así que cambiar entre 12 h y 24 h ya no muestra horas con el formato anterior hasta refrescar.

## Retoques de 0.6.1

- **Comparador equilibrado**: en escritorio la tarjeta con datos y la tarjeta vacía comparten altura (comprobado en la prueba de navegador). La primera lleva borde naranja discreto; la segunda, borde verde discontinuo con la única acción «Añadir segunda ciudad».
- **Hora frente a dato**: se separan «Hora del dato» y «Fecha válida» y se añade la aclaración «Es la hora del dato consultado, no un reloj en directo».
- **Estaciones**: icono SVG de antena en el estado vacío, «Buscar una ciudad» como acción principal y contadores con etiqueta accesible («0 de 5 favoritas guardadas»). Los botones de borrado pasan a ser discretos y siguen desactivados con listas vacías.
- **Más aire** entre comparador, estaciones y cierre, sin añadir efectos.

## Publicación en GitHub Pages

La aplicación es un frontend que consulta Open-Meteo desde el navegador, así que se publica como sitio estático: **no requiere servidor propio ni Docker**.

| Pieza           | Detalle                                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| URL             | <https://urukaisk-maker.github.io/domingo-1-26/>                                                                                               |
| Flujo           | `.github/workflows/deploy-pages.yml` en cada push a `master` o manualmente                                                                     |
| Origen de Pages | **GitHub Actions** (Settings → Pages)                                                                                                          |
| Ruta base       | `/domingo-1-26/`, tomada del nombre del repositorio en el flujo. Debe coincidir **exactamente**, incluidas mayúsculas                          |
| HTTPS           | Lo aporta GitHub; por eso el navegador puede pedir la ubicación GPS                                                                            |
| Cabeceras       | Pages no permite cabeceras propias: la CSP se inserta como `<meta http-equiv>` al compilar, y `nginx.conf` la mantiene como cabecera en Docker |
| Rutas           | Aplicación de una sola página: la ciudad viaja en `?city=ID`. `public/404.html` da una salida clara si se abre una ruta inexistente            |

Antes de publicar, el flujo ejecuta `npm ci`, lint y las pruebas unitarias; si algo falla, no se despliega. `npm run build -- --base=/NOMBRE-DEL-REPOSITORIO/` permite reproducir la compilación de Pages en local.

**Qué no demuestra este despliegue.** Pages aloja la web, pero no sustituye las comprobaciones manuales: no hay pruebas en dispositivos Android/iPhone reales y la geolocalización debe probarse en la URL publicada con el permiso del navegador. El repositorio y la publicación de GitHub (v0.7.0) distribuyen el código; la web es un artefacto aparte que se regenera en cada push.

## Observatorio atmosférico — 0.5.1

Revisión de contenido y rediseño de las secciones de cierre, sin cambiar el funcionamiento de las consultas.

- **Comparador con una sola acción.** Antes de elegir la segunda ciudad hay una tarjeta vacía con borde discontinuo y un único botón «Añadir segunda ciudad»; el duplicado «Añadir ciudad» ha desaparecido. Con dos ciudades, las acciones son «Cambiar ciudad» y «Quitar ciudad». Cada tarjeta lleva «ESTACIÓN PRINCIPAL» (naranja) o «ESTACIÓN COMPARADA» (verde), ciudad, temperatura, cielo, sensación, **hora local** y **dato válido** con fecha.
- **«Tus estaciones» como centro personal.** Favoritas en tarjetas con etiqueta «ESTACIÓN GUARDADA», botón naranja «Consultar» y acción visible «Quitar de favoritas»; historial en filas compactas separadas. Los botones de borrado quedan al final de cada lista, con la confirmación intacta. El historial vacío desactiva «Borrar historial».
- **Reus ya no se presenta como favorita.** Es solo la ciudad de arranque: no entra en favoritas ni en el historial hasta que la guardas o la consultas explícitamente; las listas vacías lo explican.
- **Privacidad coherente.** El pie ya no dice «no se comparten» a secas: «se envía a Open-Meteo para consultar el tiempo cercano; la aplicación no la guarda en listas, caché ni enlaces compartidos».
- **Preferencias y borrado, sin ambigüedad.** «Tus estaciones» borra **ciudades**; las unidades y el formato horario se restablecen con «Restablecer unidades y horario» en el panel de personalización. Ambos textos lo dicen así.
- **Imagen del observatorio.** Mantiene texto alternativo descriptivo, etiqueta «OBSERVATORIO / URUKAIS 001» separada de la imagen y un pie visible con una línea naranja→verde que aclara que es una ilustración, no el tiempo real.
- **Pie renovado.** Franja de cierre «EL MUNDO CAMBIA. / MANTENTE UN PASO ADELANTE.», columnas Explorar, Recursos e Información, y dos líneas de créditos que separan licencia del código (MIT), datos (CC BY 4.0) e ilustraciones.
- **Acerca del observatorio** en cuatro paneles numerados (01 proyecto, 02 datos y límites, 03 privacidad, 04 diseño y código) con títulos blancos, numeración naranja y línea verde fina.

## Observatorio atmosférico — 0.5.0

La portada mantiene la prioridad de la información: ciudad, temperatura, cielo y hora válida. En móvil el buscador sigue antes que la imagen y el resumen aparece al inicio del desplazamiento, sin empujar la búsqueda fuera de la pantalla. Los títulos largos y las temperaturas de dos cifras negativas se ajustan sin desbordar.

- **Viento y rachas** son dos lecturas distintas dentro de la misma tarjeta; **probabilidad** (%) y **cantidad** (mm) de precipitación se separan por texto, no por color.
- Las barras diarias se calculan solo con datos completos: sin un extremo, no se dibuja barra; con mínimas negativas, la escala es real. Las cifras siempre acompañan a la barra.
- La vista nocturna depende de la hora local de la ciudad y del indicador `is_day`, nunca del reloj del dispositivo.
- **Tus estaciones** permite consultar una guardada, borrarla individualmente o confirmar el borrado de favoritas, historial o todo junto. Tras borrar se anuncia el resultado y el foco pasa al botón de borrado, que queda desactivado si la lista está vacía.
- Nueva sección **«Acerca del observatorio»** con autor, libro, fuente de datos, límites, privacidad, diseño, repositorio y licencia.
- Transiciones más cortas y separadores discretos entre secciones; con `prefers-reduced-motion` se desactivan.

## Observatorio atmosférico — 0.4.0

Portada cinematográfica en dos zonas (texto y buscador antes de la imagen en móvil), resumen alimentado por los datos consultados y consola meteorológica con fondos estáticos que responden al código del tiempo. Iconos SVG locales, línea temporal horaria y barras diarias calculadas sobre valores reales; sin estados «en directo» ni cifras decorativas que se puedan confundir con mediciones. Cuatro imágenes originales para este proyecto, optimizadas en seis variantes WebP (aprox. 8–100 KiB por archivo). Consulta la [guía del sistema visual](docs/design-system.md) para paleta, componentes, contraste, movimiento y criterios de accesibilidad.

## Funciones

- Búsqueda con sugerencias tras una pausa de 450 ms, resultados diferenciados por región y país, búsqueda manual y avisos de error con reintento.
- Condiciones actuales separadas de la **previsión para esta hora**: cada dato muestra su hora local y unidad. Fechas sin ambigüedad («9 dic»); máxima, mínima y probabilidad de precipitación etiquetadas.
- Personalización de °C/°F, km/h/mph y reloj de 24/12 horas. Panel desplegable de lluvia, rachas, amanecer, atardecer, UV, visibilidad, presión al nivel del mar y nubes cuando la API devuelve estos datos. Se pueden restablecer las preferencias locales.
- Comparación de **dos** ciudades con la hora local de cada una, favoritas e historial de hasta cinco ciudades; borrado individual o con confirmación de listas, solo tras completar una consulta (Reus inicial es un ejemplo). Enlaces compartibles con **ID público de ciudad** que consultan datos nuevos al abrirse.
- «Mi ubicación» explica el uso antes de pedir permiso. Nunca se almacena la ubicación GPS exacta ni se incluye en un enlace compartido. Para compartir una ciudad hay que confirmar explícitamente el ID público que saldrá en el enlace; al abrirlo se consultan datos nuevos.
- Estados de carga, datos no disponibles, errores y posible antigüedad del dato. La fuente se atribuye junto a las previsiones. No hay cuentas ni backend.

## Requisitos e instalación en Garuda Linux

- Docker y su complemento Compose, o Node.js 24 y npm.
- Conexión a Internet **desde el navegador** para las llamadas a Open-Meteo. No se necesita clave para la API gratuita **solo en uso no comercial**.
- La geolocalización necesita permiso explícito y un origen seguro (HTTPS o `localhost`). En una publicación usa HTTPS.

```bash
sudo pacman -Syu docker docker-compose
sudo systemctl enable --now docker
sudo docker compose up --build -d
```

Abre **http://localhost:8080**. Detén la aplicación con `sudo docker compose down`. Si 8080 está ocupado, cambia el lado izquierdo de `"8080:8080"` en `compose.yaml` (por ejemplo, `"8081:8080"`). El contenedor construye la app con Node 24 y la sirve como usuario sin privilegios con Nginx en el puerto interno 8080. Usar el grupo `docker` en lugar de `sudo` da permisos equivalentes a root: valora ese riesgo antes de configurarlo.

### Sin Docker: probar la compilación de producción en local

Si no tienes Docker (o quieres revisar el resultado final sin contenedor), puedes servir la compilación estática con un servidor incluido que replica las cabeceras de seguridad de Nginx:

```bash
npm ci
npm run build
npm run serve          # http://localhost:8081
```

No sustituye a la prueba del contenedor: sirve para revisar la interfaz compilada. Bindea en `0.0.0.0`, así que en un equipo de confianza puedes abrir `http://IP-LOCAL:8081` desde el móvil; recuerda que **en HTTP la geolocalización puede estar bloqueada** y que la búsqueda manual debe seguir funcionando. Este servidor es solo para desarrollo: no incluye TLS, ni compresión, ni caché persistente, y no debe usarse como publicación.

## Desarrollo y pruebas

```bash
npm ci
npm run dev            # http://localhost:5173
npm run check          # ESLint, pruebas, TypeScript, build y formato
npx playwright install chromium
npm run test:e2e       # 26 pruebas con respuestas simuladas y Axe
npm run build          # salida estática en dist/
```

En Garuda, si la descarga de Playwright falla y ya tienes Chromium instalado, puedes intentar `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e` (puede haber incompatibilidades de versión). El CI ejecuta también un **arranque y respuesta HTTP del contenedor**; es la única comprobación de Docker realizada en esta versión. El guion de revisión manual está en [`docs/pruebas-manuales.md`](docs/pruebas-manuales.md). Los tests no dependen de la disponibilidad de Open-Meteo.

## Funcionamiento, hora y datos

La búsqueda usa `geocoding-api.open-meteo.com`; el pronóstico usa `api.open-meteo.com`. El navegador hace peticiones directamente a esos dominios. La selección de una ciudad no se infiere de un nombre ambiguo: hay que escoger un resultado. Reus inicial es solo el ejemplo de arranque; no entra en el historial hasta que se elija explícitamente y se complete la consulta. La previsión marca la hora en curso y los cambios de día. Las fechas y las horas de los pronósticos son las **horas locales de la ciudad** que devuelve Open-Meteo, no las del dispositivo. La hora de la última consulta se convierte a la zona horaria devuelta por la API. «Condiciones actuales» y «previsión para esta hora» pueden dar números distintos: son productos diferentes. Las cifras ausentes se muestran como **No disponible**, nunca como cero.

La vista nocturna usa la hora local de la ciudad y el campo `is_day` de Open-Meteo; si tu dispositivo está en otro huso horario, la aplicación no cambia de tema por ello. La probabilidad horaria de precipitación es un **porcentaje para la hora anterior a la indicada**; la probabilidad diaria es el máximo de las horas del día y no es la cantidad de lluvia en mm. La precipitación actual en mm se acumula durante `current.interval` segundos, que se indica cuando la API lo devuelve. La presión mostrada es la reducida al nivel del mar. El UV se clasifica en bajo/moderado/alto/muy alto/extremo. El desplegable ofrece ambos datos por separado cuando existen. La señal «desactualizado» aparece si la hora del dato actual tiene más de tres horas de antigüedad respecto al reloj del dispositivo; si ese reloj es incorrecto, la advertencia puede ser inexacta. El botón **Actualizar datos** fuerza una consulta nueva. La caché meteorológica dura **5 minutos, solo en memoria**, diferenciada por coordenadas y unidades; la UI indica cuándo la usa. No se cachea la ubicación GPS exacta. El historial y las favoritas están limitados a cinco ubicaciones cada uno.

## Privacidad y seguridad

- La geolocalización solo se solicita tras pulsar el botón de confirmación. Sus coordenadas se envían desde tu navegador a **Open-Meteo para consultar el tiempo**; no usamos un servicio de geocodificación inversa ni afirmamos conocer tu ciudad exacta. No se guardan coordenadas GPS en `localStorage`, en la caché ni en enlaces compartidos.
- Si eliges una ciudad mediante búsqueda, se guardan **solo en este navegador** hasta cinco ciudades recientes y cinco favoritas (nombre, ID público y coordenadas de la ciudad), junto con unidades y formato horario. No se sincronizan. Se pueden borrar individualmente o tras confirmar el borrado de listas desde **Tus estaciones**, o al borrar los datos del navegador. Si el almacenamiento está bloqueado, se informa de ello.
- No hay analítica, anuncios ni cuentas. Las fuentes e imágenes se sirven localmente; Open-Meteo recibe la petición directa del navegador. Quien abra un enlace `?city=ID` consultará datos nuevos de esa ciudad, nunca una captura del pronóstico.
- Nginx añade Content-Security-Policy limitada a los dos dominios de API, `nosniff`, Referrer-Policy y Permissions-Policy. Publica con **HTTPS**; la configuración Docker local usa HTTP para `localhost`. No guardes secretos en el repositorio.

## Atribución y limitaciones

Los datos meteorológicos y de geocodificación proceden de [Open-Meteo](https://open-meteo.com/) y se atribuyen junto a su visualización. La API ofrece datos bajo [CC BY 4.0](https://open-meteo.com/en/licence) y sus fuentes de ubicaciones incluyen [GeoNames](https://www.geonames.org/). Revisa los [términos vigentes](https://open-meteo.com/en/terms) antes de publicar: la API gratuita es **solo para uso no comercial** y tiene límites de llamadas (a diciembre de 2026: 10 000/día, 5 000/hora y 600/minuto). Para uso comercial se requiere un plan adecuado.

Los pronósticos son orientativos, cambian con los modelos y **no sustituyen avisos oficiales de emergencia**. Consulta el servicio meteorológico oficial de tu país para alertas; aquí no se enlaza a uno específico porque la cobertura es global. Algunas variables no están disponibles para todos los lugares. La aplicación no ofrece sincronización entre dispositivos. Las herramientas de generación de las ilustraciones deben revisarse antes de redistribuirlas fuera de este proyecto.

Las ilustraciones WebP de `src/images/` (Vite las reescribe con hash al compilar) fueron generadas para este proyecto. Los iconos meteorológicos son SVG propios; los iconos generales provienen de [Lucide](https://lucide.dev/) (ISC); las fuentes DM Sans y Space Grotesk se sirven localmente mediante Fontsource (SIL OFL). El **código** tiene [licencia MIT](LICENSE), copyright © 2026 Manuel Casimiro Carrasco. Los **datos** de Open-Meteo están bajo CC BY 4.0; esta atribución no licencia el código ni las ilustraciones. Autor: [Manuel Casimiro Carrasco](https://urukais.com/); su [Libro del Desarrollador Web](https://libro.urukais.com/) está enlazado en la aplicación.

## Estructura y contribuciones

- `src/images/`, `public/favicon.svg`, `public/LICENSE.txt`, `public/404.html`: recursos estáticos.
- `src/lib/weather.ts`: API, formatos de fecha/hora, caché temporal y tipos.
- `src/lib/storage.ts`: preferencias, historial y favoritas con validación de datos almacenados.
- `src/App.tsx`, `src/styles.css`, `src/observatory.css`, `src/components/WeatherGlyph.tsx`: interfaz, iconos, accesibilidad y diseño adaptable.
- `docs/design-system.md`: guía de paleta, espaciado, componentes y movimiento.
- `docs/pruebas-manuales.md`: guion de revisión en navegador, móvil real, accesibilidad, GPS y red, con tabla de registro de sesiones.
- `docs/plan-0.7.0.md`: criterios para convertir problemas observados en cambios, sin añadir funciones sin motivo.
- `src/**/*.test.*`, `e2e/`: pruebas unitarias y de navegador con respuestas simuladas.
- `Dockerfile`, `compose.yaml`, `nginx-main.conf`, `nginx.conf`: construcción multi-etapa, servidor no privilegiado y cabeceras.
- `scripts/serve-local.mjs`: servidor estático opcional (`npm run serve`) con las mismas cabeceras, solo para revisar la compilación en local.
- `.github/workflows/ci.yml`: pruebas, análisis, construcción y prueba HTTP del contenedor en cada push/PR.
- `.github/workflows/deploy-pages.yml`: compilación y publicación en GitHub Pages desde `master`.
- `.github/dependabot.yml`, `.github/ISSUE_TEMPLATE/`: actualizaciones y plantillas para informar problemas/proponer funciones.

Para contribuir, abre una incidencia con pasos reproducibles o una propuesta y envía una PR pequeña con pruebas y `npm run check` pasando. No compartas coordenadas privadas en incidencias. Las pruebas automáticas Axe cubren una parte de WCAG 2.2 AA; todavía hacen falta revisión manual con lector de pantalla, contraste y zoom, y una medición Lighthouse en un entorno con acceso real a la API. La protección de `master` requiere decisión del propietario. Versión: **0.7.0**. Código fuente: [urukaisk-maker/domingo-1-26](https://github.com/urukaisk-maker/domingo-1-26).
