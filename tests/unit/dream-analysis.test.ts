import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/claude", () => ({ askStructured: vi.fn(), userData: (t: string, v: string) => v }));
const { fallbackAnalysis, recurringSigns } = await import("@/lib/ai/dream-analysis");

describe("dream signs (RF-08)", () => {
  it("cuenta etiquetas repetidas entre sueños, una vez por sueño", () => {
    const r = recurringSigns([["agua", "escuela", "agua"], ["escuela", "perro"], ["escuela", "agua"], ["gato"]]);
    expect(r).toEqual([
      { nombre: "escuela", apariciones: 3 },
      { nombre: "agua", apariciones: 2 },
    ]);
  });
  it("respeta el tope", () => {
    expect(recurringSigns([["a", "b"], ["a", "b"]], 2, 1)).toHaveLength(1);
  });
});

describe("análisis de respaldo", () => {
  it("usa las primeras palabras como título", () => {
    expect(fallbackAnalysis("Estaba en una casa enorme con muchas puertas").titulo).toBe("Estaba en una casa enorme con");
    expect(fallbackAnalysis("   ").titulo).toBe("Sueño");
  });
});
