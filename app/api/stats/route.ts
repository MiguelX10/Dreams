import { recurringSigns } from "@/lib/ai/dream-analysis";
import { getUsuario, listDreams, listSessionsLite } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, json } from "@/lib/security/http";
import { streak, techniqueEffectiveness, weekly } from "@/lib/stats";

function safeTz(tz: string | undefined): string {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return tz || "America/Mexico_City";
  } catch {
    return "America/Mexico_City";
  }
}

/** GET /api/stats — progreso del usuario (RF-32, RF-33, RF-08). `?resumen=1` para la pantalla de inicio. */
export const GET = handle(async (req: Request) => {
  const user = await guard(req);
  const perfil = await getUsuario(user.uid);
  const tz = safeTz(perfil?.zonaHoraria);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  const suenos = await listDreams(user.uid, 200);
  const lite = suenos.map((s) => ({ fecha: s.fecha, esLucido: s.esLucido }));

  if (new URL(req.url).searchParams.get("resumen") === "1") {
    return json({
      racha: streak(lite, today),
      recientes: suenos.slice(0, 5).map((s) => ({ id: s.id, titulo: s.titulo, fecha: s.fecha, esLucido: s.esLucido })),
    });
  }

  const sesiones = await listSessionsLite(user.uid, tz);
  return json({
    racha: streak(lite, today),
    total: suenos.length,
    lucidos: suenos.filter((s) => s.esLucido).length,
    semanas: weekly(lite, today, 8),
    tecnicas: techniqueEffectiveness(lite, sesiones),
    dreamSigns: recurringSigns(suenos.map((s) => s.etiquetas)),
  });
});
