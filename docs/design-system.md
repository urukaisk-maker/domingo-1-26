# Sistema visual — Observatorio atmosférico

Guía de diseño para **Urukais-El clima 0.7.0**. La información meteorológica, la ciudad y la hora válida tienen prioridad sobre cualquier efecto o imagen. Los colores están centralizados en `src/observatory.css`; el aspecto base y las adaptaciones heredadas están en `src/styles.css`.

## Paleta y jerarquía

| Token          | Valor     | Uso                                |
| -------------- | --------- | ---------------------------------- |
| `--obs-void`   | `#080d12` | Fondo negro espacial               |
| `--obs-navy`   | `#0d151c` | Capas oscuras                      |
| `--obs-panel`  | `#151d23` | Consolas y tarjetas                |
| `--obs-line`   | `#40515a` | Separaciones                       |
| `--obs-orange` | `#ff914d` | Temperatura y acciones principales |
| `--obs-green`  | `#bcf39b` | Navegación, indicadores y foco     |
| `--obs-white`  | `#f4f6f2` | Contenido principal                |
| `--obs-muted`  | `#bfcbc8` | Descripciones                      |

Mantener una distribución aproximada de 70 % oscuros, 20 % texto blanco/gris y 10 % acentos. Usar texto además de color para estados (ej.: «Hora en curso», «Favorita», «No disponible»). No poner grillas fuertes detrás de cifras o párrafos. La imagen de portada es decorativa; el resumen superpuesto se alimenta de la respuesta real de la API.

## Tipografía, espaciado y controles

- DM Sans para texto y botones; Space Grotesk para títulos y temperatura; `ui-monospace` del sistema para etiquetas, horas y números técnicos. Las fuentes se sirven localmente; no se añaden pesos nuevos.
- Contenido limitado a 1320 px; ancho reducido con márgenes de 36/20/14 px según el espacio disponible. Separación habitual 8/16/24/32/64 px; los controles táctiles principales miden al menos 44 px de alto.
- Acción principal naranja con texto muy oscuro; secundarios oscuros con borde visible; acciones delicadas muestran texto y confirmación. Foco visible verde de 2 px, navegación por teclado y enlaces reales, sin estados expresados solo en color.
- Paneles de fondo grafito/azul negro, borde fino y esquinas de 5–8 px. Evitar sombras o brillos que borren los límites entre paneles.
- Campo de búsqueda oscuro con icono verde, resultado con nombre, región y país, foco visible, estado de espera y botón naranja. «Modificar búsqueda» conserva el texto para corregirla.

## Elementos meteorológicos

- `WeatherGlyph` (`src/components/WeatherGlyph.tsx`) dibuja localmente sol, luna, nubes, lluvia, nieve, tormenta, niebla y viento con SVG de fondo transparente. **Siempre** va acompañado por `weatherLabel`, una etiqueta textual o texto del contexto. Lucide permanece para controles y navegación (ISC).
- El panel principal cambia su fondo **estáticamente** según el código y `is_day`: cálido, nocturno, nuboso, lluvia, nieve o niebla. La legibilidad se conserva sobre una base oscura; la imagen de portada nunca representa el tiempo real consultado.
- Previsión horaria: línea, puntos, hora local, descripción, temperatura, probabilidad y separador de fecha; la primera hora tiene rótulo explícito. Desplazamiento horizontal y flechas visibles en móvil, región enfocada para teclado.
- Previsión diaria: mínimo y máximo numéricos más barra **decorativa** calculada a partir del rango real de los días disponibles (`temperatureRange` en `src/lib/weather.ts`, con pruebas para negativos, valores iguales y ausencias). Si falta uno de los extremos, o la máxima es menor que la mínima, no se dibuja la barra; nunca se inventa el valor que falta. La cifra siempre acompaña a la barra, de modo que el color no es el único portador de información. Las unidades se obtienen de la preferencia, sin consultas adicionales por favorita.
- Viento y rachas se muestran juntos pero etiquetados por separado; probabilidad (%) y cantidad (mm) de precipitación nunca comparten cifra ni unidad. La vista nocturna depende de `is_day` y de la hora local de la ciudad.
- Comparador: una tarjeta principal (acento naranja) y una secundaria (acento verde) separadas por un nodo «VS/COMPARAR»; antes de elegir la segunda hay una tarjeta con borde discontinuo y **una sola** acción. El color nunca es el único identificador: cada tarjeta lleva su etiqueta textual de estación.
- «Tus estaciones»: tarjetas de favoritas con etiqueta, nombre, región, «Consultar» naranja y «Quitar de favoritas»; historial en filas compactas. Borrado de listas al final y con confirmación; «Restablecer unidades y horario» vive en el panel de personalización, no aquí.
- Paneles editoriales numerados (01–04) para «Acerca del observatorio»: título blanco, numeración naranja, línea superior verde de 1 px y texto gris claro.
- Comparador: dos consolas con mismas unidades y horas válidas; «VS» es solo una división visual. Si los momentos no son simultáneos se muestra advertencia textual.
- Respuestas de error y ausencia de datos mantienen título, explicación y acción por delante de la imagen decorativa. No hay indicadores «En directo», coordenadas decorativas, valores ficticios ni animaciones continuas.

## Imágenes y movimiento

Las seis variantes nuevas de `src/images/observatory-*.webp` derivan de cuatro imágenes generadas específicamente para esta propuesta (portada, montaña, órbita y error). Están optimizadas con ImageMagick; tamaños aproximados de 8–100 KiB, sin recursos externos ni texto incrustado. La portada es fondo decorativo; la imagen de «Acerca de» tiene alt descriptivo y dimensiones; la Tierra y el error son decorativos. Las imágenes de fondo **no** son una captura del clima real ni se deben interpretar como datos. Antes de redistribuir imágenes fuera de este proyecto, revisar condiciones de las herramientas que las generaron; la MIT del código no se presenta como licencia de ilustraciones.

La aparición de la consola dura 260 ms y nunca bloquea el contenido. El movimiento se anula con `prefers-reduced-motion: reduce`; no hay parpadeos, loops de fondo ni destellos. Para dispositivos de bajo rendimiento se usan fondos estáticos y WebP pequeños.

## Puntos de control

- La portada en móvil prioriza ciudad, temperatura, cielo y hora válida: el buscador no se empuja bajo la imagen y el resumen arranca al inicio del desplazamiento. Comprobar con nombres de ciudad largos.
- Probar 320, 390, 800, 1024 y 1440 px, zoom 200 %, navegación con teclado y lector de pantalla. Verificar siempre sin desbordamiento y con búsqueda antes de imagen en móvil.
- Mantener `npm run check` y `npm run test:e2e` (incluye Axe) antes de integrar; Axe no reemplaza la revisión humana de contraste, zoom y tecnologías de asistencia. El guion pendiente está en `docs/pruebas-manuales.md`; no dar por verificados dispositivos reales ni un despliegue público sin ejecutarlo.
- Al añadir otra sección, reutilizar tokens, botones y tipos de tarjeta; no introducir nuevas tonalidades de naranja/verde ni cifras o marcas técnicas que parezcan mediciones inventadas.

## Estilos dinámicos y política de seguridad

El despliegue en GitHub Pages no permite cabeceras HTTP propias, así que la política de seguridad se inserta como `<meta http-equiv>` al compilar, con `style-src 'self'` y **sin** `'unsafe-inline'` (`vite.config.ts`, plugin `cspMeta`; `nginx.conf` mantiene la cabecera equivalente).

Comprobado en Chromium sirviendo la compilación real bajo subruta: con esa política, las barras de temperatura diaria se dibujan correctamente (ancho calculado) y la consola queda limpia. React aplica las propiedades `style` a través del CSSOM, que la CSP no bloquea; aun así, los valores calculados se publican como **variables CSS** para que la posición viva en la hoja de estilos:

```tsx
<span style={rangeVars(range)} /> // solo variables --range-*
```

```css
.day-range > span {
  left: var(--range-left, 0%);
  width: var(--range-width, 0%);
}
```

Regla para futuras aportaciones: no introducir `'unsafe-inline'` en la CSP para "arreglar" un estilo. Si un componente necesita valores dinámicos, usar variables CSS y una regla en `observatory.css`. La prueba de navegador comprueba que la barra diaria tiene ancho real, de modo que un cambio de política que la rompa falle en CI.

### Ajustes de 0.6.1

- Las dos tarjetas del comparador comparten altura en escritorio y se apilan en móvil; los acentos (naranja continuo / verde discontinuo) acompañan, nunca sustituyen, a las etiquetas «ESTACIÓN PRINCIPAL» y «ESTACIÓN COMPARADA».
- «Hora del dato» y «Fecha válida» se muestran separadas, con la nota de que no es un reloj en directo.
- Estados vacíos de «Tus estaciones» con icono de antena o brújula, acción principal «Buscar una ciudad» y contador con texto alternativo para lectores de pantalla.
- Los botones de borrado usan borde fino y no compiten con «Consultar»; permanecen desactivados cuando la lista está vacía.

### Ajustes de 0.7.0

- La cifra de probabilidad diaria se compone de etiqueta («Prob. máx.») y valor: en escritorio se apilan en dos líneas; en móvil comparten línea a la derecha para no crecer en alto. La etiqueta nunca es la única fuente de significado: hay texto alternativo completo en el elemento.
- «Hoy» aparece como etiqueta con borde, no como color, en la primera fila de la previsión diaria.
- La guía de las tres horas vive en «Sobre estos datos» como lista corta con filete lateral; se lee en orden y no depende de posición ni de color.
- La franja superior mantiene separación explícita entre celdas (`column-gap`) para que «FUENTE: OPEN-METEO» y «COBERTURA GLOBAL» no se lean como una sola cadena al copiar el texto.
