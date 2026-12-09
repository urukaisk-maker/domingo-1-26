// Servidor estático mínimo para probar la compilación de producción en local.
// Replica las cabeceras de seguridad de nginx.conf (CSP, nosniff, Referrer-Policy,
// Permissions-Policy) para que la revisión local se parezca al contenedor.
// Uso: npm run build && npm run serve   →  http://localhost:8081
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const root = resolve(process.argv[2] ?? "dist");
const port = Number(process.env.PORT ?? 8081);
const host = "0.0.0.0";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

const headers = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
  "Content-Security-Policy":
    "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com; img-src 'self' data:; font-src 'self'; style-src 'self'; script-src 'self'",
};

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

const server = createServer(async (request, response) => {
  const url = decodeURIComponent((request.url ?? "/").split("?")[0]);
  // normalize() evita rutas con ".." que salgan de dist/.
  let file = join(root, normalize(url));
  if (!file.startsWith(root + sep) && file !== root) {
    response.writeHead(403, headers).end("403");
    return;
  }
  // Navegación de una sola página: cualquier ruta desconocida devuelve index.html.
  if (url.endsWith("/") || !(await isFile(file))) {
    file = join(root, "index.html");
  }
  try {
    const body = await readFile(file);
    response.writeHead(200, {
      ...headers,
      "Content-Type": types[extname(file)] ?? "application/octet-stream",
      "Cache-Control": url.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    });
    response.end(body);
  } catch {
    response.writeHead(404, {
      ...headers,
      "Content-Type": "text/plain; charset=utf-8",
    });
    response.end("404");
  }
});

server.listen(port, host, () => {
  console.log(
    `Sirviendo ${root} en http://localhost:${port} (sin HTTPS, solo local).`,
  );
});
