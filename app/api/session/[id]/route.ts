import { getSession } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, HttpError, json } from "@/lib/security/http";

/** GET /api/session/[id] — datos y guion de una sesión propia. */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await guard(req);
  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new HttpError(404, "No encontrada");
  const sesion = await getSession(user.uid, id);
  if (!sesion) throw new HttpError(404, "No encontrada");
  return json({ sesion });
});
