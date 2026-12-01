import { addEvent, getSession } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json, readJson } from "@/lib/security/http";
import { EventInput } from "@/lib/types";

/** POST /api/session/[id]/events — registra eventos detectados en el cliente (RF-21). */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await guard(req);
  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new HttpError(404, "No encontrada");
  if (!(await getSession(user.uid, id))) throw new HttpError(404, "No encontrada");
  await addEvent(user.uid, id, await readJson(req, EventInput));
  return json({ ok: true }, { status: 201 });
});
