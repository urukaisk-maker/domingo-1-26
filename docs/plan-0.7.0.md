# Plan de Urukais-El clima 0.7.0 — basado en uso real

> **Estado:** plan abierto, **sin datos de campo todavía**. No hay ninguna prueba de usuario registrada. Este documento fija qué se va a medir y con qué criterio se decidirá qué se cambia; no decide cambios por adelantado.

## Principio

La 0.7.0 no añade funciones por añadir. Cada cambio debe responder a un problema **observado** en una sesión de uso registrada en [`pruebas-manuales.md`](./pruebas-manuales.md). Si un problema aparece en una sola persona y no se puede reproducir, se anota como hipótesis, no como tarea.

## Qué se quiere observar

Cinco tareas, enunciadas igual para todas las personas, sin ayuda durante la ejecución:

1. Buscar una ciudad y comprobar que los datos corresponden a ese lugar.
2. Guardarla en favoritas, recargar y volver a consultarla.
3. Compararla con otra ciudad.
4. Explicar en voz alta **cuándo son válidos** los datos que está viendo.
5. Cambiar las unidades y borrar una ciudad guardada.

Para cada sesión se anota: tarea, pasos intentados, punto de duda, expectativa de la persona y tiempo aproximado. Nada de nombres de personas ni coordenadas exactas.

## Cómo se priorizará

| Prioridad  | Criterio objetivo                                                                   | ¿Cuándo se aplica?                                  |
| ---------- | ----------------------------------------------------------------------------------- | --------------------------------------------------- |
| Alta       | La persona **no completa** la tarea, o la completa solo con ayuda                   | En la 0.7.0                                         |
| Alta       | Dos o más personas dudan en el mismo punto aunque terminen la tarea                 | En la 0.7.0                                         |
| Media      | Una persona duda, o el problema es de redacción menor (etiquetas, mensajes, fechas) | En la 0.7.0 si hay margen; si no, en la 0.7.1       |
| Baja       | Preferencia estética sin impacto en comprensión ni en completar una tarea           | Solo si no compite con lo anterior                  |
| Descartado | Complica una tarea que hoy funciona y no resuelve un problema observado             | Se anota el motivo en el registro para no reabrirlo |

Áreas candidatas, **pendientes de confirmar** con las sesiones:

- **Etiquetas y fechas de los datos** (alta si generan dudas): «hora del dato», «fecha válida», diferencia entre condiciones actuales y previsión de esa hora.
- **Búsqueda y errores** (alta si cuesta encontrar ciudades o recuperarse): ambigüedad de nombres, resultados homónimos, reintentos.
- **Favoritas y comparador** (media si requieren demasiados pasos): número de clics hasta comparar dos ciudades.
- **Lectura de la previsión** (media): distinguir lluvia, viento y cambio de temperatura de un vistazo.
- **Ajustes visuales** (baja): solo cuando ayuden a comprender o a usar la aplicación.

## Criterios de aceptación para cualquier cambio de la 0.7.0

- Resuelve un problema que aparece en el registro, con al menos una cita concreta de la sesión.
- No rompe una tarea que ya se completaba sin ayuda.
- Conserva la jerarquía actual: ciudad, temperatura, cielo y hora válida primero.
- Incluye o actualiza pruebas (unitaria o de navegador) que fallen si el problema vuelve.
- Se revisa en móvil y escritorio, con teclado y con movimiento reducido.
- La privacidad sigue siendo explícita y verificable; no se añade ninguna recogida de datos nueva sin necesidad y sin documentarla.

## Antes de publicar la 0.7.0

1. `npm run check` y `npm run test:e2e` en verde.
2. Contenedor: job `docker` de CI **y**, si hay equipo disponible, una ejecución local registrada en la tabla de Docker.
3. Comprobación de la web publicada en `https://urukais.com/domingo-1-26/` tras el despliegue: carga, búsqueda, comparador, favoritas y licencia.
4. Repaso de las condiciones y límites vigentes de Open-Meteo y de la atribución mostrada.
5. Nueva fila en el registro de pruebas manuales, aunque la sesión se haya hecho en escritorio.

## Qué no se hará en la 0.7.0

- Cuentas de usuario, sincronización entre dispositivos o backend propio.
- Analítica o rastreo de visitantes.
- Notificaciones de alertas: la aplicación no es un servicio oficial y no debe parecerlo.
- Funciones nuevas sin problema observado que las justifique.
