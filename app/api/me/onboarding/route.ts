import { z } from "zod";
import { saveOnboarding, updateConsents } from "@/lib/server/repo";
import { guard } from "@/lib/security/guard";
import { handle, json, readJson } from "@/lib/security/http";
import { Consentimientos, Onboarding } from "@/lib/types";

const Body = z.strictObject({ onboarding: Onboarding, consentimientos: Consentimientos });

/** POST /api/me/onboarding — cuestionario inicial (RF-02) + consentimientos (SEG-04). */
export const POST = handle(async (req: Request) => {
  const user = await guard(req);
  const body = await readJson(req, Body);
  await saveOnboarding(user.uid, user.email, body.onboarding);
  await updateConsents(user.uid, body.consentimientos);
  return json({ ok: true }, { status: 201 });
});
