import { describe, expect, it } from "vitest";
import { fallbackScript } from "@/lib/ai/prompts/fallback-scripts";
import { TECNICAS } from "@/lib/types";

describe("guiones de respaldo (RF-16, RNF-08)", () => {
  it.each(TECNICAS)("%s produce un guion válido", (t) => {
    const g = fallbackScript(t, 20);
    expect(g.origen).toBe("respaldo");
    expect(g.segmentos.length).toBeGreaterThan(8);
    g.segmentos.forEach((s) => {
      expect(s.pausaSegundos).toBeGreaterThanOrEqual(0);
      expect(s.pausaSegundos).toBeLessThanOrEqual(60);
    });
  });
  it("las pausas crecen hacia el final (fade out)", () => {
    const g = fallbackScript("MILD", 30);
    expect(g.segmentos.at(-1)!.pausaSegundos).toBeGreaterThan(g.segmentos[0].pausaSegundos);
  });
});
