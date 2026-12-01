import { updateConsents } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, json, readJson } from "@/lib/security/http";
import { Consentimientos } from "@/lib/types";

/** PUT /api/me/consentimientos — cada consentimiento se puede cambiar por separado (SEG-04). */
export const PUT = handle(async (req: Request) => {
  const user = await guard(req);
  await updateConsents(user.uid, await readJson(req, Consentimientos));
  return json({ ok: true });
});
