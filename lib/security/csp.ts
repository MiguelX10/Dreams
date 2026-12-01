/**
 * Construye la Content-Security-Policy estricta de Oneiro.
 *
 * - Scripts solo con nonce + 'strict-dynamic' (bloquea XSS por inyección de <script>).
 * - 'wasm-unsafe-eval' es necesario para Silero VAD (onnxruntime-web en WebAssembly).
 * - connect-src limitado a Firebase y al proveedor de voz realtime.
 */
export function buildCsp(nonce: string, opts: { isDev: boolean; authDomain?: string }): string {
  const { isDev, authDomain } = opts;
  const firebaseAuthOrigin = authDomain ? `https://${authDomain}` : "https://*.firebaseapp.com";

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      "'wasm-unsafe-eval'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`],
    "img-src": ["'self'", "blob:", "data:", "https://lh3.googleusercontent.com"],
    "font-src": ["'self'"],
    "media-src": ["'self'", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "connect-src": [
      "'self'",
      "https://*.googleapis.com",
      "https://*.firebaseio.com",
      "wss://*.firebaseio.com",
      firebaseAuthOrigin,
      // Canal de voz realtime (opción A): intercambio SDP de WebRTC con token efímero.
      "https://api.openai.com",
      ...(isDev ? ["ws://localhost:*", "http://localhost:*"] : []),
    ],
    // Google Sign-In (popup de Firebase) y reCAPTCHA Enterprise de App Check.
    "frame-src": [
      firebaseAuthOrigin,
      "https://accounts.google.com",
      "https://www.google.com",
      "https://recaptcha.google.com",
    ],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!isDev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** Nonce aleatorio criptográficamente seguro (128 bits) en base64. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
