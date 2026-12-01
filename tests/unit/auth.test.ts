import { beforeEach, describe, expect, it, vi } from "vitest";

const verifyIdToken = vi.fn();
const verifyToken = vi.fn();
vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: () => ({ verifyIdToken }),
  adminAppCheck: () => ({ verifyToken }),
}));
vi.mock("@/lib/env", () => ({ env: () => ({ ADMIN_UIDS: ["admin1"] }) }));

const { requireUser, requireAdmin, requireRecentLogin } = await import("@/lib/security/auth");

const TOKEN = "a".repeat(40);
const req = (headers: Record<string, string> = {}) => new Request("https://x/api", { headers });
const now = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  verifyIdToken.mockReset();
  verifyToken.mockReset();
  delete process.env.APP_CHECK_ENFORCE;
});

describe("requireUser", () => {
  it("rechaza sin token o con formato inválido", async () => {
    await expect(requireUser(req())).rejects.toMatchObject({ status: 401 });
    await expect(requireUser(req({ authorization: "Bearer <script>" }))).rejects.toMatchObject({ status: 401 });
  });
  it("verifica con revisión de revocación", async () => {
    verifyIdToken.mockResolvedValue({ uid: "u1", email: "a@b.c", auth_time: now(), firebase: { sign_in_provider: "google.com" } });
    const u = await requireUser(req({ authorization: `Bearer ${TOKEN}` }));
    expect(verifyIdToken).toHaveBeenCalledWith(TOKEN, true);
    expect(u).toMatchObject({ uid: "u1", isAdmin: false });
  });
  it("token inválido → 401", async () => {
    verifyIdToken.mockRejectedValue(new Error("expired"));
    await expect(requireUser(req({ authorization: `Bearer ${TOKEN}` }))).rejects.toMatchObject({ status: 401 });
  });
  it("solo acepta cuentas de Google (D-05)", async () => {
    for (const provider of ["password", "anonymous", "phone", "custom"]) {
      verifyIdToken.mockResolvedValue({ uid: "u1", auth_time: now(), firebase: { sign_in_provider: provider } });
      await expect(requireUser(req({ authorization: `Bearer ${TOKEN}` }))).rejects.toMatchObject({ status: 403 });
    }
  });
  it("App Check obligatorio cuando está activado", async () => {
    process.env.APP_CHECK_ENFORCE = "true";
    await expect(requireUser(req({ authorization: `Bearer ${TOKEN}` }))).rejects.toMatchObject({ status: 401 });
    verifyToken.mockRejectedValue(new Error("bad"));
    await expect(requireUser(req({ authorization: `Bearer ${TOKEN}`, "x-firebase-appcheck": "x" }))).rejects.toMatchObject({ status: 401 });
    verifyToken.mockResolvedValue({});
    verifyIdToken.mockResolvedValue({ uid: "u1", auth_time: now(), firebase: { sign_in_provider: "google.com" } });
    await expect(requireUser(req({ authorization: `Bearer ${TOKEN}`, "x-firebase-appcheck": "x" }))).resolves.toMatchObject({ uid: "u1" });
  });
});

describe("requireAdmin y login reciente", () => {
  it("solo UIDs configurados son admin", async () => {
    verifyIdToken.mockResolvedValue({ uid: "u1", auth_time: now(), firebase: { sign_in_provider: "google.com" } });
    await expect(requireAdmin(req({ authorization: `Bearer ${TOKEN}` }))).rejects.toMatchObject({ status: 403 });
    verifyIdToken.mockResolvedValue({ uid: "admin1", auth_time: now(), firebase: { sign_in_provider: "google.com" } });
    await expect(requireAdmin(req({ authorization: `Bearer ${TOKEN}` }))).resolves.toMatchObject({ isAdmin: true });
  });
  it("acciones destructivas exigen login de < 5 min", () => {
    expect(() => requireRecentLogin({ uid: "u", email: null, isAdmin: false, authAgeSec: 60 })).not.toThrow();
    expect(() => requireRecentLogin({ uid: "u", email: null, isAdmin: false, authAgeSec: 3600 })).toThrow(/iniciar sesión/);
  });
});
