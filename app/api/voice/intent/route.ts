import { z } from "zod";
import { classifyLocal } from "@/lib/ai/classifier";
import { commandReply, localReply } from "@/lib/ai/responder";
import { safetyResponse } from "@/lib/safety/calm-protocol";
import { addEvent, DEFAULT_PREFS, getSession, getUsuario } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json, readJson } from "@/lib/security/http";

const Body = z.strictObject({
  transcripcion: z.string().max(2000),
  sesionId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
});

/**
 * POST /api/voice/intent — escucha activa en MODO PRIVADO (D-06).
 * El navegador transcribe en el dispositivo y manda solo el texto a NUESTRO servidor.
 * Aquí se clasifica y se decide la respuesta con reglas locales: nada va a un proveedor de IA.
 * La respuesta la dice la voz del propio dispositivo.
 */
export const POST = handle(async (req: Request) => {
  const t0 = Date.now();
  const user = await guard(req);
  const perfil = await getUsuario(user.uid);
  if (!perfil?.consentimientos.microfonoEnSesion) throw new HttpError(403, "Activa el consentimiento de micrófono en Ajustes");
  const { transcripcion, sesionId } = await readJson(req, Body);
  if (sesionId && !(await getSession(user.uid, sesionId))) throw new HttpError(404, "Sesión no encontrada");

  const local = classifyLocal(transcripcion, { wakeWord: (perfil.preferencias ?? DEFAULT_PREFS).palabraClave });
  let accion: "nada" | "responder" | "comando" | "calma" | "crisis" = "nada";
  let texto = "";
  let ajuste: string | undefined;
  let tipo = local.tipo;

  if (local.tipo === "crisis") {
    accion = "crisis";
    texto = safetyResponse("crisis").lines.join(" ");
  } else if (local.tipo === "estado" && local.estado === "otro") {
    accion = "calma";
    texto = safetyResponse("panico").lines.slice(0, 3).join(" ");
  } else if (local.tipo === "comando" && local.comando) {
    accion = "comando";
    texto = commandReply(local.comando);
    ajuste = local.comando;
  } else {
    const r = localReply(local);
    tipo = r.tipo;
    if (r.responder) {
      accion = "responder";
      texto = r.texto;
      ajuste = r.ajuste;
    }
  }

  if (sesionId) await addEvent(user.uid, sesionId, { tipo, transcripcion, respuestaIA: texto, latenciaMs: Date.now() - t0 });
  return json({ transcripcion, tipo, accion, comando: local.comando, ajuste, texto, showHelpline: accion === "crisis", latenciaServidorMs: Date.now() - t0 });
});
