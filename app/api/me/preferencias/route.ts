import { z } from "zod";
import { updatePrefs } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, json, readJson } from "@/lib/security/http";
import { PreferenciasVoz } from "@/lib/types";

const Body = z.strictObject({
  preferencias: PreferenciasVoz,
  wbtbNochesPorSemana: z.number().int().min(1).max(7),
});

/** PUT /api/me/preferencias — voz, velocidad, tono (RF-03), palabra clave (RF-24) y límite WBTB (BIE-05). */
export const PUT = handle(async (req: Request) => {
  const user = await guard(req);
  const body = await readJson(req, Body);
  await updatePrefs(user.uid, body.preferencias, body.wbtbNochesPorSemana);
  return json({ ok: true });
});
