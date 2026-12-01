import { exportAll } from "@/lib/server/repo";
import { listAudio } from "@/lib/server/storage";
import { guard } from "@/lib/security/guard";
import { handle } from "@/lib/security/http";

/** GET /api/me/export — descarga de todos tus datos en JSON (RF-04, derecho de acceso ARCO). */
export const GET = handle(async (req: Request) => {
  const user = await guard(req);
  const data = await exportAll(user.uid);
  const audios = await listAudio(user.uid).catch(() => []);
  return new Response(JSON.stringify({ ...data, audiosGuardados: audios }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="oneiro-mis-datos-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
