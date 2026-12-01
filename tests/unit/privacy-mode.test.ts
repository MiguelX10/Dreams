import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeLocal } from "@/lib/ai/local-analysis";
import { personalizeScript } from "@/lib/ai/personalize";
import { isEcho } from "@/lib/voice/echo";
import { aiMode } from "@/lib/ai/mode";

afterEach(() => {
  delete process.env.NEXT_PUBLIC_AI_MODE;
  vi.resetModules();
});

describe("modo de IA (D-06)", () => {
  it("privado por defecto; completo solo si se pide explícitamente", () => {
    expect(aiMode()).toBe("privado");
    process.env.NEXT_PUBLIC_AI_MODE = "completo";
    expect(aiMode()).toBe("completo");
    process.env.NEXT_PUBLIC_AI_MODE = "cualquier-cosa";
    expect(aiMode()).toBe("privado");
  });
});

describe("análisis local de sueños", () => {
  it("detecta emociones y etiquetas sin IA externa", () => {
    const a = analyzeLocal("Estaba en la escuela y me perseguía un perro enorme. Tenía mucho miedo. Luego el perro desapareció y volé sobre la escuela.");
    expect(a.emociones).toEqual(expect.arrayContaining(["miedo", "asombro"]));
    expect(a.etiquetas.slice(0, 2)).toEqual(expect.arrayContaining(["escuela", "perro"]));
    expect(a.titulo).toBe("Estaba en la escuela y me");
    expect(a.etiquetas).not.toContain("estaba");
  });
  it("texto vacío", () => {
    expect(analyzeLocal("   ").titulo).toBe("Sueño");
  });
});

describe("personalización local del guion", () => {
  const base = Array.from({ length: 10 }, (_, i) => ({ texto: `Frase ${i}`, pausaSegundos: 5 }));
  it("inserta nombre, dream signs y objetivo, marcados como personales", () => {
    const out = personalizeScript(base, { nombre: "Ana", objetivos: ["volar"], dreamSigns: ["agua", "escuela"] });
    expect(out[0]).toMatchObject({ texto: "Ana, frase 0", personal: true });
    const personales = out.filter((s) => s.personal).map((s) => s.texto).join(" ");
    expect(personales).toContain("agua");
    expect(personales).toContain("volar");
    expect(out.filter((s) => !s.personal).map((s) => s.texto).join(" ")).not.toMatch(/Ana|agua|escuela|volar/);
    expect(out.map((s) => s.texto).join(" ")).toContain("agua, escuela");
    expect(out.map((s) => s.texto).join(" ")).toContain("volar");
    expect(out.length).toBe(13);
    expect(base[0].texto).toBe("Frase 0");
  });
  it("sin nombre en la voz cuando se pide (modo privado)", () => {
    const out = personalizeScript(base, { nombre: "Ana", objetivos: [], dreamSigns: [] }, { conNombre: false });
    expect(out[0]).toEqual(base[0]);
  });
  it("limpia caracteres peligrosos de los datos del usuario", () => {
    const out = personalizeScript(base, { nombre: "<b>Ana</b>", objetivos: [], dreamSigns: ["{x}"] });
    expect(out.map((s) => s.texto).join(" ")).not.toMatch(/[<>{}]/);
  });
  it("sin datos personales deja el guion igual", () => {
    expect(personalizeScript(base, { nombre: "", objetivos: [], dreamSigns: [] })).toEqual(base);
  });
});

describe("filtro de eco", () => {
  it("ignora lo que repite la voz del guía", () => {
    expect(isEcho("respira despacio y suelta los hombros", "Respira despacio. Suelta los hombros.")).toBe(true);
  });
  it("deja pasar comandos y frases nuevas", () => {
    expect(isEcho("más despacio por favor", "Imagina que vuelas sobre el mar")).toBe(false);
    expect(isEcho("", "algo")).toBe(false);
    expect(isEcho("hola", "")).toBe(false);
  });
});

describe("rutas según el modo", () => {
  it("en modo privado el análisis y el guion no llaman a la IA con datos personales", async () => {
    const calls: Array<{ prompt: string }> = [];
    vi.doMock("@/lib/ai/llm", () => ({
      askStructured: async (a: { prompt: string }) => {
        calls.push(a);
        return { data: { titulo: "T", segmentos: Array.from({ length: 6 }, () => ({ texto: "x", pausaSegundos: 1 })) }, costUsd: 0 };
      },
      userData: (t: string, v: string) => v,
    }));
    const { analyzeDream } = await import("@/lib/ai/dream-analysis");
    const { generateScript } = await import("@/lib/ai/script-generator");
    const r = await analyzeDream("Soñé con Marlene en Guadalajara");
    expect(calls).toHaveLength(0);
    expect(r.costUsd).toBe(0);
    const g = await generateScript({ tecnica: "MILD", duracionMin: 20, nivel: "principiante", nombre: "Ana", objetivos: ["volar"], dreamSigns: ["agua"] });
    expect(calls).toHaveLength(1);
    expect(calls[0].prompt).not.toMatch(/Ana|volar|agua/);
    // En modo privado el nombre no se dice; los dream signs y objetivos van en frases personales.
    expect(g.guion.segmentos.map((x) => x.texto).join(" ")).not.toContain("Ana");
    expect(g.guion.segmentos.filter((x) => x.personal).map((x) => x.texto).join(" ")).toMatch(/agua/);
  });

  it("en modo completo el sueño se envía censurado y se restaura", async () => {
    process.env.NEXT_PUBLIC_AI_MODE = "completo";
    let sent = "";
    vi.doMock("@/lib/ai/llm", () => ({
      askStructured: async (a: { prompt: string }) => {
        sent = a.prompt;
        return { data: { titulo: "Con [NOMBRE_2]", resumen: "", emociones: [], etiquetas: ["[NOMBRE_2]"] }, costUsd: 0 };
      },
      userData: (t: string, v: string) => v,
    }));
    const { analyzeDream } = await import("@/lib/ai/dream-analysis");
    const r = await analyzeDream("Soñé que Ana y Marlene iban juntas", ["Ana"]);
    expect(sent).not.toMatch(/Ana|Marlene/);
    expect(r.analisis.titulo).toBe("Con Marlene");
    expect(r.analisis.etiquetas).toEqual(["marlene"]);
  });
});
