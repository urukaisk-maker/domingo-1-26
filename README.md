# NEXA WEATHER

Aplicación meteorológica frontend en español, adaptable a móvil, tableta y escritorio. Busca ciudades del mundo, muestra tiempo actual y previsión horaria y diaria con datos reales de [Open-Meteo](https://open-meteo.com/). Arranca en **Reus (Tarragona)** sin pedir permiso de ubicación. No hay cuentas, backend ni base de datos.

## Requisitos

- Docker con el complemento Compose **o** Node.js 24 y npm.
- Conexión a Internet desde el navegador para consultar Open-Meteo. La app no incluye datos simulados en producción.
- Para «Mi ubicación», navegador con geolocalización y contexto seguro (HTTPS o `localhost`) y permiso explícito del usuario.

En Garuda Linux (Arch), puedes instalar Docker y Compose y arrancar el servicio así:

```bash
sudo pacman -Syu docker docker-compose
sudo systemctl enable --now docker
```

Por defecto, el acceso al socket de Docker requiere permisos de administrador; usa `sudo docker compose` en los comandos siguientes, o configura el acceso de tu usuario **solo si comprendes que el grupo `docker` da privilegios equivalentes a root**. Si no deseas configurar Docker, usa la opción npm de abajo.

## Arranque con Docker

```bash
sudo docker compose up --build -d
```

Abre **http://localhost:8080**. Para detenerlo: `sudo docker compose down`. Si el puerto 8080 está ocupado, cambia el mapeo de puertos en `compose.yaml`.

## Desarrollo local

```bash
npm ci
npm run dev
```

Abre la dirección que muestra Vite (por defecto `http://localhost:5173`).

```bash
npm run check       # ESLint, Vitest, TypeScript, build y Prettier
npm run test:e2e    # requiere: npx playwright install chromium
npm run build       # salida estática en dist/
```

En Garuda, si ya tienes `chromium` instalado pero no puedes descargar el navegador de Playwright, también puedes probar con `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e` (puede haber incompatibilidades si las versiones son muy distintas).

## Funcionamiento

1. Escribe al menos dos letras y pulsa **Explorar**. Selecciona una ciudad en los resultados (ciudad, región y país cuando existan).
2. Consulta temperatura, sensación térmica, humedad, viento, próximas horas y próximos siete días. «—» indica datos no disponibles.
3. **Mi ubicación** solicita permiso solo al pulsarlo. Las coordenadas se envían directamente desde el navegador a Open-Meteo para la previsión; no se guardan en esta aplicación. Si se deniega el permiso, siempre se puede buscar por ciudad.
4. **Actualizar datos** y **Reintentar** permiten repetir una consulta fallida sin recargar la página.

Los tiempos y fechas se muestran en la zona horaria devuelta por la API. La API de geocodificación consulta `geocoding-api.open-meteo.com`; la previsión consulta `api.open-meteo.com`. No se necesita clave para el **uso inicial no comercial**.

## Datos, límites y atribución

Los datos meteorológicos y de geocodificación son de [Open-Meteo](https://open-meteo.com/) y se atribuyen junto a la información meteorológica en la interfaz. Los datos de la API se distribuyen bajo [CC BY 4.0](https://open-meteo.com/en/licence). Consulta los [términos actuales](https://open-meteo.com/en/terms) antes de publicarla: la API gratuita es **solo para uso no comercial** y tiene límites de peticiones (a fecha de redacción: 10 000/día, 5 000/hora y 600/minuto). Para uso comercial se requiere un plan apropiado. Las previsiones son orientativas: **no sirven como alerta de emergencia**. Esta aplicación no es un servicio oficial de meteorología.

Las tres ilustraciones de `public/images/` son recursos originales generados para este proyecto y optimizados en WebP. Los iconos de interfaz provienen de [Lucide](https://lucide.dev/) (licencia ISC). La interfaz usa DM Sans y Space Grotesk distribuidas localmente mediante Fontsource (licencia SIL Open Font License); si no están disponibles, se usa la tipografía del sistema.

## Estructura

- `src/lib/weather.ts`: consultas a Open-Meteo, tipos y formato de datos.
- `src/App.tsx`: experiencia de búsqueda, permisos y estados de la interfaz.
- `src/styles.css`: diseño adaptable, contraste, foco de teclado y movimiento reducido.
- `src/**/*.test.*` y `e2e/`: pruebas unitarias, de interfaz y de navegador con respuestas simuladas.
- `Dockerfile`, `compose.yaml`, `nginx.conf`: construcción y servicio estático.
- `.github/workflows/ci.yml`: controles automáticos en GitHub Actions.

Versión: 0.1.0. Código fuente: [urukaisk-maker/domingo-1-26](https://github.com/urukaisk-maker/domingo-1-26). No se declara una licencia de código hasta que el titular elija una; la licencia CC BY de los datos **no** es la licencia del código.
