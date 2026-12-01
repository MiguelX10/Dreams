import { z } from "zod";
import { finishSession } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json, readJson } from "@/lib/security/http";

const Body = z.strictObject({ resultado: z.enum(["completada", "interrumpida"]) });

/** POST /api/session/[id]/finish — cierra la sesión. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await guard(req);
  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new HttpError(404, "No encontrada");
  const { resultado } = await readJson(req, Body);
  if (!(await finishSession(user.uid, id, resultado))) throw new HttpError(404, "No encontrada");
  return json({ ok: true });
});
