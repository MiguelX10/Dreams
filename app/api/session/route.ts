import { recurringSigns } from "@/lib/ai/dream-analysis";
import { generateScript } from "@/lib/ai/script-generator";
import { createSession, getUsuario, listDreams, recordMetric, wbtbNightsLastWeek } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json, readJson } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { SessionInput } from "@/lib/types";

export const maxDuration = 120;

/**
 * POST /api/session — crea una sesión y genera su guion personalizado (RF-11, RF-12).
 * Aplica los límites de bienestar antes de gastar en IA.
 */
export const POST = handle(async (req: Request) => {
  const user = await guard(req);
  const input = await readJson(req, SessionInput);
  const perfil = await getUsuario(user.uid);
  if (!perfil?.nivel) throw new HttpError(409, "Completa tu perfil primero");

  if ((input.tecnica === "WBTB" || input.tecnica === "WILD") && !perfil.consentimientos.avisoSalud) {
    throw new HttpError(403, "Acepta el aviso de salud antes de usar WBTB o WILD"); // BIE-01
  }
  if (input.tecnica === "WBTB" && (await wbtbNightsLastWeek(user.uid)) >= perfil.wbtbNochesPorSemana) {
    throw new HttpError(429, "Ya usaste WBTB las noches permitidas esta semana"); // BIE-05
  }
  if (input.escuchaActiva && !perfil.consentimientos.microfonoEnSesion) {
    throw new HttpError(403, "Activa el consentimiento de micrófono para la escucha activa"); // SEG-04
  }

  if (input.tecnica === "WBTB" && !input.wbtb) throw new HttpError(400, "Falta la configuración de WBTB");
  // La duración incluye la vigilia (RF-27) más la inducción.
  if (input.wbtb) input.duracionMin = Math.min(60, Math.max(input.duracionMin, input.wbtb.vigiliaMin + 10));

  await rateLimit(user.uid, "llm");
  const suenos = await listDreams(user.uid, 60);
  const dreamSigns = recurringSigns(suenos.map((s) => s.etiquetas)).map((d) => d.nombre);

  const { guion, costUsd } = await generateScript({
    tecnica: input.tecnica,
    duracionMin: input.duracionMin,
    nivel: perfil.nivel,
    nombre: perfil.nombre,
    objetivos: perfil.objetivos,
    dreamSigns,
    wbtb: input.tecnica === "WBTB" ? input.wbtb : undefined,
  });
  const id = await createSession(user.uid, input, guion, costUsd);
  await recordMetric({ sesiones: 1, costoUsd: costUsd });
  return json({ id, guion: { titulo: guion.titulo, segmentos: guion.segmentos, origen: guion.origen } }, { status: 201 });
});
