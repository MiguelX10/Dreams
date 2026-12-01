import { z } from "zod";
import { adminAuth } from "@/lib/firebase/admin";
import { deleteAllData, getUsuario } from "@/lib/server/repo";
import { deleteAllAudio } from "@/lib/server/storage";
import { requireRecentLogin } from "@/lib/security/auth";
import { guard } from "@/lib/security/guard";
import { handle, json, readJson } from "@/lib/security/http";

/** GET /api/me — perfil del usuario autenticado (null si no ha hecho onboarding). */
export const GET = handle(async (req: Request) => {
  const user = await guard(req);
  const perfil = await getUsuario(user.uid);
  return json({ perfil: perfil && perfil.nivel ? perfil : null, isAdmin: user.isAdmin });
});

const DeleteBody = z.strictObject({ confirmacion: z.literal("BORRAR") });

/**
 * DELETE /api/me — borra la cuenta y TODOS los datos (RF-04, cancelación ARCO).
 * Exige confirmación escrita e inicio de sesión reciente (< 5 min).
 */
export const DELETE = handle(async (req: Request) => {
  const user = await guard(req);
  await readJson(req, DeleteBody);
  requireRecentLogin(user);

  await deleteAllData(user.uid);
  await deleteAllAudio(user.uid).catch(() => undefined);
  // Revocar sesiones y borrar la identidad al final (si algo falla antes, el usuario puede reintentar).
  await adminAuth().revokeRefreshTokens(user.uid);
  await adminAuth().deleteUser(user.uid);
  return json({ ok: true });
});
