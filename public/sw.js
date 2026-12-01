/* Service worker de Oneiro (RNF-11, RF-16).
 *
 * Seguridad/privacidad:
 * - /api/* NUNCA se cachea (datos personales y tokens).
 * - Solo se cachean recursos estáticos del propio origen.
 * - Al cerrar sesión la app borra los cachés "oneiro-data*".
 */
const VERSION = "v1";
const STATIC_CACHE = `oneiro-static-${VERSION}`;
const PAGES_CACHE = `oneiro-pages-${VERSION}`;
const PRECACHE = ["/icons/icon-192.png", "/icons/icon-512.png", "/vad/silero_vad_v5.onnx", "/vad/vad.worklet.bundle.min.js"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((c) => c.addAll(PRECACHE))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC_CACHE, PAGES_CACHE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // red siempre

  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/vad/") ||
    url.pathname.startsWith("/audio/");

  if (isStatic) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === "navigate") {
    // Red primero; sin conexión, la última versión de la página (la app se renderiza en el cliente).
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGES_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/inicio")).then((hit) => hit || Response.error())),
    );
  }
});
