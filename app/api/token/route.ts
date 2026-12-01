import { SAFETY_RULES } from "@/lib/ai/prompts";
import { getUsuario, DEFAULT_PREFS } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json } from "@/lib/security/http";
import { realtimeClientSecret } from "@/lib/voice/providers/openai";

/**
 * POST /api/token — token efímero (60 s) para el canal realtime (SEG-09).
 * La llave real del proveedor nunca sale del servidor.
 */
export const POST = handle(async (req: Request) => {
  // Cada token habilita hasta ~1 min de voz: se cobra contra la cuota diaria.
  const user = await guard(req, "voz", 60);
  const perfil = await getUsuario(user.uid);
  if (!perfil?.consentimientos.microfonoEnSesion) {
    throw new HttpError(403, "Activa el consentimiento de micrófono en Ajustes");
  }
  const instructions = `${SAFETY_RULES}\nResponde en susurro, máximo 2 frases. Si solo escuchas ruido o habla dormida, no respondas.`;
  const secret = await realtimeClientSecret(instructions, perfil.preferencias ?? DEFAULT_PREFS);
  return json(secret);
});
