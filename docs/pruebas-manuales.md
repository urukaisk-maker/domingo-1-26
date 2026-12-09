# Guion de pruebas manuales — Urukais-El clima 0.6.1

> **Estado:** guion **sin ejecución registrada** en dispositivos reales. La web está publicada con HTTPS en <https://urukais.com/domingo-1-26/> y las comprobaciones automáticas (Chromium, Axe, pruebas unitarias y el contenedor en CI) están descritas en el [README](../README.md), pero **no hay ninguna sesión manual anotada** en este documento. Hasta que la tabla de «Registro de ejecuciones» tenga filas, esta lista es material de trabajo, no un certificado.

> Las comprobaciones de esta lista que se refieren a la web publicada deben hacerse sobre **la URL de Pages**, no solo en local: es el único entorno donde se aplican la ruta base `/domingo-1-26/` y la política de seguridad insertada en el HTML.

Sirve para una revisión humana antes de integrar en `master` o publicar una versión. Anota fecha, dispositivo, navegador, sistema, resultado y captura. Si algo falla, abre una incidencia con pasos reproducibles, sin incluir coordenadas privadas.

## 1. Preparación

1. `npm ci && npm run dev` en el equipo de desarrollo. Para revisar la compilación final sin contenedor: `npm run build && npm run serve` y abre `http://localhost:8081`.
2. Abre `http://localhost:4173/` (o el puerto que muestre Vite) en el navegador del escritorio. `localhost` es un origen seguro: el GPS puede probarse ahí.
3. En el móvil de la misma red, abre `http://IP-DEL-EQUIPO:4173/`. **En HTTP la geolocalización suele estar bloqueada**; es el comportamiento esperado. La búsqueda manual debe seguir funcionando.
4. Para la web publicada, abre <https://urukais.com/domingo-1-26/> en un móvil con datos y en el ordenador. Impide que el navegador use caché si repites mediciones de tiempos, o pulsa **Actualizar datos**.

## 2. Portada y jerarquía (escritorio, tableta y móvil)

| #   | Comprobación                                                      | Resultado esperado                                                                                                                                                     |
| --- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Abrir la portada en 360 × 740, 390 × 844, 768 × 1024, 1440 × 900  | Ciudad, temperatura, estado del cielo y hora válida son legibles sin desplazar la página en 390 px de ancho; en 360 px el resumen aparece al inicio del desplazamiento |
| 2   | Orden en móvil                                                    | El buscador y el contexto aparecen **antes** que la imagen y el resumen; nada queda tapado por el resumen                                                              |
| 3   | Ciudad con nombre largo (p. ej. una pedanía con nombre compuesto) | El texto se ajusta en varias líneas sin desbordar ni cortar la temperatura                                                                                             |
| 4   | Giro a horizontal en móvil                                        | Sin desplazamiento horizontal; la consola sigue siendo usable                                                                                                          |
| 5   | Zoom del navegador al 200 %                                       | Sin pérdida de contenido ni solapamientos; el buscador sigue accesible                                                                                                 |

## 3. Lectura del tiempo y de la previsión

| #   | Comprobación                       | Resultado esperado                                                                                                                |
| --- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 6   | Bloque de viento                   | Se distingue **velocidad** de **rachas**; si no hay rachas, aparece «No disponible», nunca 0 inventado                            |
| 7   | Bloque de precipitación            | Se distingue probabilidad (%) de cantidad (mm); se explica el intervalo acumulado                                                 |
| 8   | Línea temporal horaria             | Cada hora muestra hora local de la ciudad, no la del dispositivo; la probabilidad se etiqueta como probabilidad, no como cantidad |
| 9   | Días con mínima negativa           | Las cifras negativas se leen con su signo; la barra decorativa respeta el extremo frío                                            |
| 10  | Día con un extremo ausente         | No se dibuja barra para ese día y se indica la ausencia; no se inventa ningún valor                                               |
| 11  | Cambio de día en la línea temporal | Se anuncia la nueva fecha                                                                                                         |
| 12  | Vista nocturna                     | Con hora local nocturna o `is_day = 0`, el panel usa el tema nocturno; nunca depende de la hora del dispositivo                   |
| 13  | Comparador                         | Dos ciudades con su propia hora válida; si los momentos no coinciden, se advierte con texto, no solo con color                    |

## 4. Búsqueda, estaciones y privacidad

| #   | Comprobación             | Resultado esperado                                                                                                        |
| --- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| 14  | Buscador con pausa       | Tras escribir, aparecen sugerencias y se anuncian a lectores de pantalla                                                  |
| 15  | Selección con teclado    | Flechas, Enter y Escape funcionan; el foco visible permanece                                                              |
| 16  | Favorita individual      | Se guarda, se consulta y se borra una sola estación con confirmación por botón dedicado                                   |
| 17  | Borrado colectivo        | «Borrar favoritas / historial / todas» pide confirmación explícita y se puede cancelar                                    |
| 18  | Almacenamiento bloqueado | El navegador con almacenamiento restringido muestra un aviso comprensible y la consulta sigue funcionando                 |
| 19  | «Mi ubicación»           | Solo se pide permiso después de la explicación y de pulsar el botón                                                       |
| 20  | Rechazo de ubicación     | Mensaje claro y búsqueda manual todavía operativa                                                                         |
| 21  | Enlace compartido        | Solo contiene el ID público de la ciudad; al abrirlo se consultan datos nuevos y nunca el pronóstico guardado             |
| 22  | GPS                      | Con permiso en `localhost`, se consulta la zona cercana; no aparece en historial, favoritas, caché persistente ni enlaces |
| 23  | GPS en HTTP de red local | Puede fallar por seguridad del navegador; debe explicarse y ofrecer la búsqueda manual                                    |

## 5. Acerca del observatorio, enlaces y licencias

| #   | Comprobación                      | Resultado esperado                                                                                                                      |
| --- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 24  | Sección «Acerca del observatorio» | Explica autor, Open-Meteo, límites del dato, privacidad, diseño, repositorio y licencia MIT del código                                  |
| 25  | Enlaces externos                  | Abren en pestaña nueva con `rel="noopener noreferrer"`; autor y libro verificados; no hay enlaces ficticios de contacto o redes         |
| 26  | Licencia MIT                      | `LICENSE.txt` accesible desde la aplicación; no se presenta como licencia de datos ni de ilustraciones                                  |
| 27  | Atribución de datos               | Coincide con los [términos de Open-Meteo](https://open-meteo.com/en/terms) del día de la revisión (API gratuita, solo uso no comercial) |

## 6. Accesibilidad y movimiento

| #   | Comprobación                                | Resultado esperado                                                                                                                   |
| --- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 28  | Navegación completa con Tab                 | Orden lógico, foco visible, sin trampas de foco; el enlace «Saltar al contenido» es el primero                                       |
| 29  | Lector de pantalla (NVDA, Orca o VoiceOver) | Ciudades, unidades, probabilidad y cantidad se leen con su etiqueta; los avisos se anuncian                                          |
| 30  | Contraste manual                            | Texto sobre los seis fondos (despejado, noche, nube, lluvia, nieve, niebla) legible; no hay texto en color solo como único indicador |
| 31  | `prefers-reduced-motion`                    | Se anulan las transiciones; el contenido aparece sin animación                                                                       |
| 32  | Zoom de texto 200 %                         | Sin recortes; controles de al menos 44 px                                                                                            |
| 33  | Teclado en móvil (teclado en pantalla)      | Al enfocar el buscador, el resultado no queda oculto por el teclado                                                                  |

## 7. Rendimiento y red

| #   | Comprobación                 | Resultado esperado                                                                     |
| --- | ---------------------------- | -------------------------------------------------------------------------------------- |
| 34  | Perfil «Slow 4G» en DevTools | El contenido textual aparece antes que las imágenes; no hay bloqueo por fuentes        |
| 35  | Sin conexión tras cargar     | Se informa del error y se ofrece reintento; no se muestran datos inventados            |
| 36  | Fallo 503 de la API          | Aviso con reintento y conservación del último dato válido, marcado como tal            |
| 37  | Medición Lighthouse          | Anotar puntuaciones de rendimiento, accesibilidad y buenas prácticas desde `localhost` |

## 8. Cierre de la revisión

Registra en la incidencia o PR: versión `0.6.1`, commit revisado, dispositivos y navegadores usados, comprobaciones fallidas y capturas. La web publicada y la publicación de GitHub son artefactos distintos: la primera se regenera en cada push a `master`; la segunda documenta una versión concreta. Si una comprobación falla en la web publicada pero no en local, sospecha primero de la ruta base (`/domingo-1-26/`) o de la política de seguridad.

## Registro de ejecuciones

Rellena una fila por sesión. **No** marques una casilla sin haberla comprobado.

| Fecha | Dispositivo / navegador    | Versión y commit | Comprobaciones (n.º) | Fallos encontrados | Incidencia |
| ----- | -------------------------- | ---------------- | -------------------- | ------------------ | ---------- |
| —     | _Sin sesiones registradas_ | —                | —                    | —                  | —          |

### Docker local

| Fecha | Equipo / sistema                 | Comando                        | Resultado | Evidencia |
| ----- | -------------------------------- | ------------------------------ | --------- | --------- |
| —     | _Sin ejecución local registrada_ | `docker compose up --build -d` | —         | —         |

La única verificación del contenedor hasta hoy es la de CI (job `docker`: construcción, arranque y respuesta HTTP). Ese job **no** es Docker local ni sustituye una prueba en Garuda; si la ejecutas, anota versión de Docker, salida de `docker compose ps` y la URL comprobada.

## Consejos para la sesión

- Prueba primero **sin mirar el código ni este documento**: el objetivo es detectar dudas, no confirmar lo que ya sabemos.
- Anota la tarea exacta, lo que hizo la persona, dónde dudó y qué esperaba. Una duda repetida en dos personas es una mejora candidata más fuerte que una opinión aislada.
- Si algo falla, captura la URL, la hora local de la ciudad, el texto del error y el navegador. No incluyas coordenadas exactas.
