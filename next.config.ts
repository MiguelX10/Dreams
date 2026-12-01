import type { NextConfig } from "next";

/**
 * Cabeceras de seguridad que aplican a TODAS las rutas (páginas, API y estáticos).
 * La Content-Security-Policy va en `proxy.ts` porque necesita un nonce por petición.
 */
const securityHeaders = [
  // Forzar HTTPS por 2 años, incluidos subdominios (SEG-07).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Evitar que el navegador "adivine" tipos MIME.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Anti-clickjacking para navegadores viejos (los nuevos usan frame-ancestors en la CSP).
  { key: "X-Frame-Options", value: "DENY" },
  // No filtrar rutas privadas (ej. /diario/abc) a otros sitios.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Solo este origen puede pedir micrófono / wake lock; todo lo demás apagado.
  {
    key: "Permissions-Policy",
    value:
      "microphone=(self), screen-wake-lock=(self), camera=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()",
  },
  // Aislar la ventana; permite el popup de Google Sign-In de Firebase.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Nunca publicar source maps del navegador en producción.
  productionBrowserSourceMaps: false,
  turbopack: {
    // Fija la raíz al proyecto (hay otro package-lock.json en una carpeta superior).
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        // Las respuestas de la API nunca se cachean (contienen datos personales).
        source: "/api/(.*)",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "Pragma", value: "no-cache" },
        ],
      },
      {
        // El service worker debe poder actualizarse siempre.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
