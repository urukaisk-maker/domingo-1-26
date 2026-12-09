import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";

// GitHub Pages no permite cabeceras HTTP propias, así que en la compilación se
// añade la política de seguridad como <meta>. El contenedor Nginx sigue
// enviándola como cabecera; en ambos casos se limita a los dos dominios de API.
const CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; " +
  "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com; " +
  "img-src 'self' data:; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'";

function cspMeta(): Plugin {
  return {
    name: "csp-meta",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "</title>",
        `</title>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

// La base se puede cambiar al publicar en un subdirectorio (por ejemplo,
// GitHub Pages con /NOMBRE-DEL-REPOSITORIO/) sin tocar el resto del código.
export default defineConfig({
  base: process.env.SITE_BASE ?? "/",
  plugins: [react(), cspMeta()],
  server: { host: "0.0.0.0", allowedHosts: [".e2b.app"] },
  preview: { host: "0.0.0.0", allowedHosts: [".e2b.app"] },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    css: true,
    exclude: ["e2e/**", "node_modules/**"],
  },
});
