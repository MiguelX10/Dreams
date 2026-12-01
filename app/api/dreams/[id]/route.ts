import { deleteDream, getDream, updateDream } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json, readJson } from "@/lib/security/http";
import { DreamInput } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

const safeId = (id: string) => {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new HttpError(404, "No encontrado");
  return id;
};

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const user = await guard(req);
  const sueno = await getDream(user.uid, safeId((await ctx.params).id));
  if (!sueno) throw new HttpError(404, "No encontrado");
  return json({ sueno });
});

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const user = await guard(req);
  const ok = await updateDream(user.uid, safeId((await ctx.params).id), await readJson(req, DreamInput));
  if (!ok) throw new HttpError(404, "No encontrado");
  return json({ ok: true });
});

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  const user = await guard(req);
  const ok = await deleteDream(user.uid, safeId((await ctx.params).id));
  if (!ok) throw new HttpError(404, "No encontrado");
  return json({ ok: true });
});
