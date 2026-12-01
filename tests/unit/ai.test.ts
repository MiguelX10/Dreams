import { beforeEach, describe, expect, it, vi } from "vitest";
// Estas pruebas cubren el modo "completo" (IA en el proveedor); el modo privado se prueba en privacy-mode.test.ts.
process.env.NEXT_PUBLIC_AI_MODE = "completo";

// Función normal (no vi.fn): en Vitest 5 un vi.fn que lanza marca la prueba como fallida
// aunque el código bajo prueba atrape el error, y aquí queremos probar justo ese respaldo.
type Impl = (args: { system: string; prompt: string }) => Promise<unknown>;
let impl: Impl = async () => ({});
let calls: Array<{ system: string; prompt: string }> = [];
const askStructured = {
  mockResolvedValue: (v: unknown) => {
    impl = async () => v;
  },
  fail: (msg: string) => {
    impl = async () => {
      throw new Error(msg);
    };
  },
};
vi.mock("@/lib/ai/llm", () => ({
  askStructured: (a: { system: string; prompt: string }) => {
    calls.push(a);
    return impl(a);
  },
  userData: (tag: string, v: string) => `<${tag}>${v}</${tag}>`,
}));

const { generateScript } = await import("@/lib/ai/script-generator");
const { respond, commandReply, localReply } = await import("@/lib/ai/responder");
const { analyzeDream } = await import("@/lib/ai/dream-analysis");

beforeEach(() => {
  calls = [];
  impl = async () => ({});
});

const base = { tecnica: "MILD" as const, duracionMin: 20, nivel: "principiante", nombre: "Ana", objetivos: ["volar"], dreamSigns: ["agua"] };

describe("generador de guion (RF-12)", () => {
  it("usa la IA y marca la versión del prompt", async () => {
    askStructured.mockResolvedValue({ data: { titulo: "Noche", segmentos: [{ texto: "hola", pausaSegundos: 5 }] }, costUsd: 0.01 });
    const r = await generateScript({ ...base, wbtb: { vigiliaMin: 15, siguiente: "WILD" } });
    expect(r.guion.origen).toBe("ia");
    expect(r.costUsd).toBe(0.01);
    const call = calls[0];
    expect(call.system).toContain("No eres médico");
    expect(call.system).toContain("WBTB");
    expect(call.prompt).toContain("<datos_usuario>");
  });
  it("si la IA falla, usa el guion de respaldo sin costo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    askStructured.fail("caído");
    const r = await generateScript(base);
    expect(r.guion.origen).toBe("respaldo");
    expect(r.costUsd).toBe(0);
  });
});

describe("respuesta en vivo (RF-20, RF-21)", () => {
  const local = { tipo: "pregunta" as const, confianza: 0.7, requiereLLM: true };
  it("responde preguntas", async () => {
    askStructured.mockResolvedValue({ data: { tipo: "pregunta", responder: true, texto: "Claro.", ajuste: "ninguno" }, costUsd: 0.001 });
    const r = await respond({ transcripcion: "¿qué hago?", local, tecnica: "MILD", ultimoSegmento: "" });
    expect(r.respuesta.texto).toBe("Claro.");
  });
  it("nunca habla si el modelo detecta habla dormida", async () => {
    askStructured.mockResolvedValue({ data: { tipo: "habla-dormida", responder: true, texto: "hola", ajuste: "ninguno" }, costUsd: 0 });
    const r = await respond({ transcripcion: "mmm la casa", local, tecnica: "MILD", ultimoSegmento: "" });
    expect(r.respuesta.responder).toBe(false);
    expect(r.respuesta.texto).toBe("");
  });
  it("respuestas locales sin IA (modo privado)", () => {
    expect(localReply({ tipo: "estado", estado: "no-puedo-dormir", confianza: 1, requiereLLM: false }).ajuste).toBe("relajacion-corporal");
    expect(localReply({ tipo: "estado", estado: "estoy-sonando", confianza: 1, requiereLLM: false }).texto).toMatch(/manos/);
    expect(localReply({ tipo: "pregunta", confianza: 1, requiereLLM: true }).responder).toBe(true);
    expect(localReply({ tipo: "habla-dormida", confianza: 1, requiereLLM: true }).responder).toBe(false);
    expect(localReply({ tipo: "ruido", confianza: 1, requiereLLM: false }).tipo).toBe("ruido");
  });
  it("respuestas fijas a comandos", () => {
    expect(commandReply("mas-lento")).toMatch(/despacio/);
  });
});

describe("análisis de sueño (RF-07)", () => {
  it("normaliza etiquetas y emociones", async () => {
    askStructured.mockResolvedValue({ data: { titulo: "Mar", resumen: "r", emociones: ["Miedo", "miedo "], etiquetas: ["Agua", "agua", ""] }, costUsd: 0 });
    const r = await analyzeDream("soñé con el mar");
    expect(r.analisis.emociones).toEqual(["miedo"]);
    expect(r.analisis.etiquetas).toEqual(["agua"]);
  });
  it("respaldo si la IA falla", async () => {
    askStructured.fail("x");
    expect((await analyzeDream("Una casa grande")).analisis.titulo).toBe("Una casa grande");
  });
});
