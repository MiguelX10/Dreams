import "server-only";
import { env } from "@/lib/env";
import { requireUser, type AuthUser } from "@/lib/security/auth";
import { assertSameOrigin } from "@/lib/security/http";
import { rateLimit, type Bucket } from "@/lib/security/rate-limit";

/**
 * Guardia común de todas las rutas de la API, en este orden:
 * 1. Origen (anti-CSRF)  2. Identidad (token + App Check)  3. Rate limit / cuota.
 */
export async function guard(req: Request, bucket: Bucket = "api", amount?: number): Promise<AuthUser> {
  assertSameOrigin(req, env().APP_URL);
  const user = await requireUser(req);
  await rateLimit(user.uid, bucket, amount);
  return user;
}
