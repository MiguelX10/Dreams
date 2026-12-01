import { classifyLocal } from "@/lib/ai/classifier";
import { commandReply, respond } from "@/lib/ai/responder";
import { safetyResponse } from "@/lib/safety/calm-protocol";
import { addEvent, addSessionCost, DEFAULT_PREFS, getSession, getUsuario, recordMetric } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json, readAudio } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { Tecnica, type TipoEvento } from "@/lib/types";
import { speechSeconds, synthesize, transcribe } from "@/lib/voice/providers/speech";
import { isPrivate } from "@/lib/ai/mode";

export const maxDuration = 30;

const MAX_AUDIO_BYTES = 16000 * 2 * 30 + 44; // 30 s de WAV 16 kHz mono

/**
 * POST /api/voice/turn — un turno de escucha activa (opción B, pipeline).
 * Recibe SOLO el segmento con voz detectado por el VAD (SEG-01), lo transcribe,
 * lo clasifica y decide si responder. El audio se descarta al terminar (SEG-02).
 */
export const POST = handle(async (req: Request) => {
  const t0 = Date.now();
  // Modo privado (D-06): el audio nunca se envía a un proveedor de IA.
  if (isPrivate()) throw new HttpError(403, "No disponible en modo privado");
  const url = new URL(req.url);
  const user = await guard(req);
  const perfil = await getUsuario(user.uid);
  if (!perfil?.consentimientos.microfonoEnSesion) {
    throw new HttpError(403, "Activa el consentimiento de micrófono en Ajustes");
  }

  const { bytes, type } = await readAudio(req, MAX_AUDIO_BYTES);
  const audioSeconds = Math.ceil(Math.max(0, bytes.byteLength - 44) / 32000);
  await rateLimit(user.uid, "voz", audioSeconds);

  // Contexto de la sesión: se lee del servidor, no se confía en texto del cliente.
  const sesionId = url.searchParams.get("sesion");
  const sesion = sesionId ? await getSession(user.uid, sesionId) : null;
  if (sesionId && !sesion) throw new HttpError(404, "Sesión no encontrada");
  const idx = Number(url.searchParams.get("segmento") ?? "0");
  const ultimoSegmento = sesion?.guion.segmentos[Math.max(0, Math.min(idx, sesion.guion.segmentos.length - 1))]?.texto ?? "";
  const tecnica = sesion?.tecnica ?? Tecnica.catch("MILD").parse(url.searchParams.get("tecnica"));

  const { text } = await transcribe(bytes, type, req.signal);
  // El buffer de audio sale de alcance aquí; no se guarda en ningún lado.

  const prefs = perfil.preferencias ?? DEFAULT_PREFS;
  const local = classifyLocal(text, { wakeWord: prefs.palabraClave });

  let tipo: TipoEvento = local.tipo;
  let accion: "nada" | "responder" | "comando" | "calma" | "crisis" = "nada";
  let texto = "";
  let ajuste: string | undefined;
  let showHelpline = false;
  let costUsd = 0;

  if (local.tipo === "crisis") {
    const r = safetyResponse("crisis");
    accion = "crisis";
    texto = r.lines.join(" ");
    showHelpline = true;
  } else if (local.tipo === "estado" && local.estado === "otro") {
    accion = "calma";
    texto = safetyResponse("panico").lines.slice(0, 3).join(" ");
  } else if (local.tipo === "comando" && local.comando) {
    accion = "comando";
    texto = commandReply(local.comando);
    ajuste = local.comando;
  } else if (local.requiereLLM || local.tipo === "pregunta" || local.tipo === "estado") {
    await rateLimit(user.uid, "llm");
    const r = await respond({ transcripcion: text, local, tecnica, ultimoSegmento, signal: req.signal });
    costUsd += r.costUsd;
    tipo = r.respuesta.tipo;
    if (r.respuesta.responder && r.respuesta.texto) {
      accion = "responder";
      texto = r.respuesta.texto;
      ajuste = r.respuesta.ajuste;
    }
  }

  let audioB64: string | undefined;
  let audioMime: string | undefined;
  if (texto) {
    await rateLimit(user.uid, "voz", speechSeconds(texto));
    const voz = await synthesize(texto, { ...prefs, velocidad: Math.min(prefs.velocidad, 0.95) }, req.signal);
    audioB64 = Buffer.from(voz.audio).toString("base64");
    audioMime = voz.mime;
  }

  const latencia = Date.now() - t0;
  if (sesion) {
    await addEvent(user.uid, sesion.id, { tipo, transcripcion: text, respuestaIA: texto, latenciaMs: latencia });
    await addSessionCost(user.uid, sesion.id, costUsd);
  }
  await recordMetric({ costoUsd: costUsd, latenciaMs: texto ? latencia : undefined });

  return json({
    transcripcion: text,
    tipo,
    accion,
    comando: local.comando,
    ajuste,
    texto,
    audioB64,
    audioMime,
    showHelpline,
    latenciaServidorMs: latencia,
  });
});
