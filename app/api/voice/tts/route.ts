import { z } from "zod";
import { CALM_SCRIPT, CRISIS_SCRIPT } from "@/lib/safety/calm-protocol";
import { DEFAULT_PREFS, getSession, getUsuario } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, readJson } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { speechSeconds, synthesize } from "@/lib/voice/providers/speech";
import { isPrivate } from "@/lib/ai/mode";

export const maxDuration = 30;

/**
 * POST /api/voice/tts — narra un segmento del guion de UNA sesión propia, o una línea
 * de los guiones fijos de calma/crisis. No acepta texto libre: así nadie puede usar
 * la API como sintetizador gratuito (abuso de costos, SEG-11).
 */
const Body = z.union([
  z.strictObject({ sesionId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), segmento: z.number().int().min(0).max(200) }),
  z.strictObject({ fijo: z.enum(["calma", "crisis"]), linea: z.number().int().min(0).max(20) }),
]);

export const POST = handle(async (req: Request) => {
  // Modo privado (D-06): el audio nunca se envía a un proveedor de IA.
  if (isPrivate()) throw new HttpError(403, "No disponible en modo privado");
  const user = await guard(req);
  const body = await readJson(req, Body);

  let texto: string | undefined;
  if ("sesionId" in body) {
    const sesion = await getSession(user.uid, body.sesionId);
    if (!sesion) throw new HttpError(404, "No encontrada");
    texto = sesion.guion.segmentos[body.segmento]?.texto;
  } else {
    texto = (body.fijo === "calma" ? CALM_SCRIPT : CRISIS_SCRIPT)[body.linea];
  }
  if (!texto) throw new HttpError(404, "Segmento no encontrado");

  await rateLimit(user.uid, "voz", speechSeconds(texto));
  const perfil = await getUsuario(user.uid);
  const voz = await synthesize(texto, perfil?.preferencias ?? DEFAULT_PREFS, req.signal);
  return new Response(voz.audio, {
    headers: { "Content-Type": voz.mime, "Cache-Control": "private, no-store" },
  });
});
