import { getUsuario } from "@/lib/server/repo";
import { saveAudioOptIn } from "@/lib/server/storage";
import { guard } from "@/lib/security/guard";
import { handle, json, readAudio } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { transcribe } from "@/lib/voice/providers/speech";
import { isPrivate } from "@/lib/ai/mode";
import { HttpError } from "@/lib/security/http";

export const maxDuration = 60;

const MAX_BYTES = 8 * 1024 * 1024; // ~5 min de opus

/**
 * POST /api/dreams/transcribe — transcribe el relato grabado (RF-06).
 * El audio se descarta tras transcribir, salvo opt-in explícito (SEG-02).
 */
export const POST = handle(async (req: Request) => {
  // Modo privado (D-06): el audio nunca se envía a un proveedor de IA.
  if (isPrivate()) throw new HttpError(403, "No disponible en modo privado");
  const user = await guard(req);
  const { bytes, type } = await readAudio(req, MAX_BYTES);
  // Estimación conservadora de duración para la cuota (opus ~ 4 KB/s).
  await rateLimit(user.uid, "voz", Math.ceil(bytes.byteLength / 4000));
  const { text } = await transcribe(bytes, type, req.signal);

  const perfil = await getUsuario(user.uid);
  let audioGuardado = false;
  if (perfil?.consentimientos.guardarAudio) {
    await saveAudioOptIn(user.uid, bytes, type);
    audioGuardado = true;
  }
  return json({ texto: text, audioGuardado });
});
