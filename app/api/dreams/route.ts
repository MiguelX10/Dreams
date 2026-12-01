import { analyzeDream } from "@/lib/ai/dream-analysis";
import { createDream, getUsuario, listDreams, recordMetric } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, json, readJson } from "@/lib/security/http";
import { rateLimit } from "@/lib/security/rate-limit";
import { DreamInput } from "@/lib/types";

/**
 * GET /api/dreams?q=&lucido=1&etiqueta=&desde=&hasta= — lista y filtra (RF-10).
 * El filtrado de texto se hace en el servidor después de descifrar (el texto
 * cifrado no se puede consultar en la base).
 */
export const GET = handle(async (req: Request) => {
  const user = await guard(req);
  const p = new URL(req.url).searchParams;
  const q = (p.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  const etiqueta = (p.get("etiqueta") ?? "").trim().toLowerCase().slice(0, 40);
  const desde = p.get("desde") ?? "";
  const hasta = p.get("hasta") ?? "";

  let suenos = await listDreams(user.uid, 200);
  if (p.get("lucido") === "1") suenos = suenos.filter((s) => s.esLucido);
  if (etiqueta) suenos = suenos.filter((s) => s.etiquetas.includes(etiqueta));
  if (/^\d{4}-\d{2}-\d{2}$/.test(desde)) suenos = suenos.filter((s) => s.fecha >= desde);
  if (/^\d{4}-\d{2}-\d{2}$/.test(hasta)) suenos = suenos.filter((s) => s.fecha <= hasta);
  if (q) suenos = suenos.filter((s) => `${s.titulo} ${s.texto} ${s.etiquetas.join(" ")}`.toLowerCase().includes(q));

  return json({ suenos });
});

/** POST /api/dreams — crea una entrada del diario a partir de texto (RF-05/06/07/09). */
export const POST = handle(async (req: Request) => {
  const user = await guard(req);
  const input = await readJson(req, DreamInput);
  await rateLimit(user.uid, "llm");
  const perfil = await getUsuario(user.uid);
  // El nombre del usuario se censura si el texto llega a enviarse a la IA (modo completo).
  const { analisis, costUsd } = await analyzeDream(input.texto, perfil?.nombre ? [perfil.nombre] : []);
  const id = await createDream(user.uid, input, {
    titulo: input.titulo || analisis.titulo,
    resumen: analisis.resumen,
    emociones: analisis.emociones,
    etiquetas: input.etiquetas ?? analisis.etiquetas,
  });
  await recordMetric({ costoUsd: costUsd });
  return json({ id }, { status: 201 });
});
