import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({ db: () => ({}) }));
vi.mock("@/lib/env", () => ({ env: () => ({}) }));

const { applyLimit } = await import("@/lib/security/rate-limit");
const { HttpError } = await import("@/lib/security/http");

const limits = { perMinute: 3, voiceSecondsPerDay: 120, llmPerDay: 2 };
const t = new Date("2026-12-01T03:15:20Z");

describe("rate limit (SEG-11)", () => {
  it("cuenta peticiones por minuto y bloquea al exceder", () => {
    let s = applyLimit(undefined, t, { bucket: "api" }, limits);
    s = applyLimit(s, t, { bucket: "api" }, limits);
    s = applyLimit(s, t, { bucket: "api" }, limits);
    expect(s.peticiones).toBe(3);
    try {
      applyLimit(s, t, { bucket: "api" }, limits);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(HttpError);
      expect((e as InstanceType<typeof HttpError>).status).toBe(429);
      expect((e as InstanceType<typeof HttpError>).headers?.["Retry-After"]).toBe("40");
    }
  });

  it("reinicia el contador en un minuto nuevo", () => {
    const s = applyLimit({ minuto: "2026-12-01T03:14", peticiones: 99 }, t, { bucket: "api" }, limits);
    expect(s.peticiones).toBe(1);
  });

  it("aplica cuota diaria de voz", () => {
    const s = applyLimit(undefined, t, { bucket: "voz", amount: 100 }, limits);
    expect(s.vozSegundos).toBe(100);
    expect(() => applyLimit({ ...s, peticiones: 0 }, t, { bucket: "voz", amount: 30 }, limits)).toThrow(/voz/);
  });

  it("aplica cuota diaria de LLM y la reinicia al día siguiente", () => {
    let s = applyLimit(undefined, t, { bucket: "llm" }, limits);
    s = applyLimit({ ...s, peticiones: 0 }, t, { bucket: "llm" }, limits);
    expect(() => applyLimit({ ...s, peticiones: 0 }, t, { bucket: "llm" }, limits)).toThrow(/IA/);
    const manana = new Date("2026-12-02T03:15:20Z");
    expect(applyLimit(s, manana, { bucket: "llm" }, limits).llm).toBe(1);
  });
});
