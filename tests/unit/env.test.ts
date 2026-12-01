import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";

const base = {
  APP_URL: "http://localhost:3000",
  FIREBASE_PROJECT_ID: "p",
  FIREBASE_CLIENT_EMAIL: "sa@p.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\\nX\\n-----END PRIVATE KEY-----\\n",
  DATA_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
};

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v);
});

describe("variables de entorno", () => {
  it("carga la configuración con valores por defecto", async () => {
    vi.stubEnv("GEMINI_API_KEY", "llave");
    const { env } = await import("@/lib/env");
    const e = env();
    expect(e.GEMINI_API_KEY).toBe("llave");
    expect(e.GEMINI_TIER).toBe("free");
    expect(e.FIREBASE_PRIVATE_KEY).toContain("\n");
  });
  it("exige la llave del proveedor elegido y no muestra valores", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("DATA_ENCRYPTION_KEY", "secreto-invalido");
    const { env } = await import("@/lib/env");
    expect(() => env()).toThrow(/GEMINI_API_KEY/);
    try {
      env();
    } catch (err) {
      expect(String(err)).not.toContain("secreto-invalido");
    }
  });
});
