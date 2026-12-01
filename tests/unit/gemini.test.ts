import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

let response: Record<string, unknown> = {};
let failWith: number | null = null;
const models: string[] = [];
let lastParams: Record<string, unknown> = {};
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = {
      create: async (p: Record<string, unknown>) => {
        lastParams = p;
        models.push(p.model as string);
        if (failWith && p.model === "gemini-3.8-flash") throw Object.assign(new Error("ocupado"), { status: failWith });
        return response;
      },
    };
  },
}));
const envVals = { GEMINI_API_KEY: "k", GEMINI_MODEL: "gemini-3.8-flash", GEMINI_FAST_MODEL: "gemini-3.5-flash-lite", GEMINI_TIER: "free", GEMINI_TTS_MODEL: "tts", GEMINI_STT_MODEL: "stt" };
vi.mock("@/lib/env", () => ({ env: () => envVals }));

const { askGemini } = await import("@/lib/ai/providers/gemini");
const { transcribeGemini, synthesizeGemini } = await import("@/lib/voice/providers/gemini-speech");
const schema = z.object({ titulo: z.string().max(10) });

beforeEach(() => {
  response = {};
  lastParams = {};
  failWith = null;
  models.length = 0;
});

describe("proveedor Gemini", () => {
  it("pide JSON con esquema y valida con zod", async () => {
    response = { output_text: '{"titulo":"Mar"}' };
    const r = await askGemini({ system: "s", prompt: "p", schema, effort: "medium" });
    expect(r.data).toEqual({ titulo: "Mar" });
    expect(r.costUsd).toBe(0); // plan gratuito
    expect(lastParams.model).toBe("gemini-3.8-flash");
    expect((lastParams.response_format as { schema: object }).schema).toMatchObject({ type: "object" });
  });
  it("usa el modelo rápido para respuestas en vivo", async () => {
    response = { output_text: '{"titulo":"x"}' };
    await askGemini({ system: "s", prompt: "p", schema, effort: "low" });
    expect(lastParams.model).toBe("gemini-3.5-flash-lite");
  });
  it("si el modelo principal está saturado (503/429) reintenta con el rápido", async () => {
    response = { output_text: '{"titulo":"ok"}' };
    for (const status of [503, 429]) {
      failWith = status;
      models.length = 0;
      await askGemini({ system: "s", prompt: "p", schema, effort: "high" });
      expect(models).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
    }
    failWith = 400;
    await expect(askGemini({ system: "s", prompt: "p", schema, effort: "high" })).rejects.toThrow();
  });
  it("rechaza respuestas vacías, no JSON o fuera del esquema", async () => {
    response = {};
    await expect(askGemini({ system: "s", prompt: "p", schema })).rejects.toThrow(/vacía/);
    response = { output_text: "no json" };
    await expect(askGemini({ system: "s", prompt: "p", schema })).rejects.toThrow(/formato/);
    response = { output_text: '{"titulo":"demasiado largo para el esquema"}' };
    await expect(askGemini({ system: "s", prompt: "p", schema })).rejects.toThrow(/esquema/);
  });
  it("transcribe audio y sintetiza voz", async () => {
    response = { output_text: "  más despacio  " };
    expect((await transcribeGemini(new Uint8Array([1, 2]), "audio/wav")).text).toBe("más despacio");
    response = { output_audio: { data: Buffer.from("RIFF").toString("base64") } };
    const v = await synthesizeGemini("hola", { voz: "luna", tono: "calmado", velocidad: 0.8 });
    expect(v.mime).toBe("audio/mpeg");
    expect((lastParams.response_format as { mime_type: string }).mime_type).toBe("audio/mp3");
    expect(Buffer.from(v.audio).toString()).toBe("RIFF");
    response = {};
    await expect(synthesizeGemini("hola", { voz: "sol", tono: "neutro", velocidad: 1 })).rejects.toThrow(/sin audio/);
  });
});
