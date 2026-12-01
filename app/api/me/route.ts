import { getUsuario } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, json } from "@/lib/security/http";

/** GET /api/me — perfil del usuario autenticado (null si no ha hecho onboarding). */
export const GET = handle(async (req: Request) => {
  const user = await guard(req);
  const perfil = await getUsuario(user.uid);
  return json({ perfil: perfil && perfil.nivel ? perfil : null, isAdmin: user.isAdmin });
});
