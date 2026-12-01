import "server-only";
import { z } from "zod";

/** Error de API con código HTTP y mensaje seguro para el cliente. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly publicMessage: string,
    public readonly headers?: Record<string, string>,
  ) {
    super(publicMessage);
  }
}

const MAX_JSON_BYTES = 64 * 1024; // 64 KB para JSON

/**
 * Valida que una petición que modifica datos venga de nuestro propio origen (anti-CSRF).
 * Los tokens van en Authorization (no cookies), pero se valida igual como defensa en profundidad.
 */
export function assertSameOrigin(req: Request, appUrl: string): void {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;

  const allowed = new URL(appUrl).origin;
  const origin = req.headers.get("origin");
  if (origin) {
    if (origin !== allowed) throw new HttpError(403, "Origen no permitido");
    return;
  }
  // Sin Origin: aceptar solo si Sec-Fetch-Site indica mismo origen.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    throw new HttpError(403, "Origen no permitido");
  }
}

/** Lee y valida un cuerpo JSON con límite de tamaño y esquema zod estricto. */
export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    throw new HttpError(415, "Content-Type debe ser application/json");
  }
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_JSON_BYTES) throw new HttpError(413, "Cuerpo demasiado grande");

  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_JSON_BYTES) throw new HttpError(413, "Cuerpo demasiado grande");

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new HttpError(400, "JSON inválido");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new HttpError(400, "Datos inválidos");
  return parsed.data;
}

/** Lee un audio binario con límite de tamaño y tipos permitidos. */
export async function readAudio(req: Request, maxBytes: number): Promise<{ bytes: Uint8Array; type: string }> {
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const allowed = ["audio/wav", "audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4"];
  if (!allowed.includes(type)) throw new HttpError(415, "Formato de audio no permitido");

  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw new HttpError(413, "Audio demasiado grande");

  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.byteLength === 0) throw new HttpError(400, "Audio vacío");
  if (buf.byteLength > maxBytes) throw new HttpError(413, "Audio demasiado grande");
  return { bytes: buf, type };
}

export function json(data: unknown, init?: ResponseInit): Response {
  return Response.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) },
  });
}

/**
 * Envuelve un handler: convierte errores en respuestas sin filtrar detalles internos
 * (stack traces, mensajes del proveedor, rutas) al cliente.
 */
export function handle<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) {
        return json({ error: err.publicMessage }, { status: err.status, headers: err.headers });
      }
      const id = crypto.randomUUID();
      console.error(`[api] error ${id}`, err instanceof Error ? err.message : "desconocido");
      return json({ error: "Error interno", id }, { status: 500 });
    }
  };
}
