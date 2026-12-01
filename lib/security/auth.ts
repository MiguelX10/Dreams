import "server-only";
import { adminAppCheck, adminAuth } from "@/lib/firebase/admin";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/security/http";

export interface AuthUser {
  uid: string;
  email: string | null;
  isAdmin: boolean;
  /** Segundos desde el último inicio de sesión real (no refresco de token). */
  authAgeSec: number;
}

/**
 * Verifica la identidad del usuario en cada petición a la API:
 * 1. Token de Firebase en `Authorization: Bearer` con revisión de revocación
 *    (si el usuario cierra sesión en todos lados o se borra la cuenta, el token deja de servir).
 * 2. Correo verificado para cuentas de correo/contraseña.
 * 3. Token de App Check si está habilitado (bloquea bots y scripts fuera de la app).
 */
export async function requireUser(req: Request): Promise<AuthUser> {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(header);
  if (!match) throw new HttpError(401, "No autenticado");

  if (process.env.APP_CHECK_ENFORCE === "true") {
    const appCheck = req.headers.get("x-firebase-appcheck");
    if (!appCheck) throw new HttpError(401, "App no verificada");
    try {
      await adminAppCheck().verifyToken(appCheck);
    } catch {
      throw new HttpError(401, "App no verificada");
    }
  }

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(match[1], true);
  } catch {
    throw new HttpError(401, "Sesión inválida o expirada");
  }

  // Solo se acepta Google (D-05). Si alguien activara otro proveedor en la consola
  // por error, la API seguiría rechazando esas cuentas.
  if (decoded.firebase?.sign_in_provider !== "google.com") {
    throw new HttpError(403, "Método de inicio de sesión no permitido");
  }

  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    isAdmin: env().ADMIN_UIDS.includes(decoded.uid),
    authAgeSec: Math.floor(Date.now() / 1000) - decoded.auth_time,
  };
}

/** Para acciones destructivas: exige haber iniciado sesión hace menos de 5 minutos. */
export function requireRecentLogin(user: AuthUser, maxAgeSec = 300): void {
  if (user.authAgeSec > maxAgeSec) throw new HttpError(401, "Vuelve a iniciar sesión para confirmar");
}

export async function requireAdmin(req: Request): Promise<AuthUser> {
  const user = await requireUser(req);
  if (!user.isAdmin) throw new HttpError(403, "Prohibido");
  return user;
}
