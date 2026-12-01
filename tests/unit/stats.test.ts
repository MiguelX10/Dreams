import { describe, expect, it } from "vitest";
import { streak, techniqueEffectiveness, weekly } from "@/lib/stats";

const d = (fecha: string, esLucido = false) => ({ fecha, esLucido });

describe("racha", () => {
  it("cuenta días seguidos hasta hoy", () => {
    expect(streak([d("2026-12-01"), d("2026-11-30"), d("2026-11-29"), d("2026-11-27")], "2026-12-01")).toBe(3);
  });
  it("si hoy aún no registra, cuenta desde ayer", () => {
    expect(streak([d("2026-11-30"), d("2026-11-29")], "2026-12-01")).toBe(2);
  });
  it("sin sueños recientes es 0", () => {
    expect(streak([d("2026-11-20")], "2026-12-01")).toBe(0);
  });
});

describe("semanas (RF-32)", () => {
  it("agrupa de lunes a domingo y calcula tasa de recuerdo", () => {
    // 2026-12-01 es martes → semana inicia lunes 2026-11-30
    const w = weekly([d("2026-11-30", true), d("2026-12-01"), d("2026-12-01"), d("2026-11-29")], "2026-12-01", 2);
    expect(w).toHaveLength(2);
    expect(w[1]).toEqual({ semana: "2026-11-30", registrados: 3, lucidos: 1, tasaRecuerdo: 2 / 7 });
    expect(w[0].semana).toBe("2026-11-23");
    expect(w[0].registrados).toBe(1);
  });
});

describe("efectividad por técnica (RF-33)", () => {
  it("cuenta noches con lucidez esa noche o la mañana siguiente", () => {
    const r = techniqueEffectiveness(
      [d("2026-11-29", true), d("2026-11-25", true)],
      [
        { fecha: "2026-11-28", tecnica: "MILD" },
        { fecha: "2026-11-26", tecnica: "MILD" },
        { fecha: "2026-11-25", tecnica: "WBTB" },
        { fecha: "2026-11-25", tecnica: "WBTB" },
      ],
    );
    expect(r[0]).toMatchObject({ tecnica: "WBTB", noches: 1, lucidas: 1, tasa: 1 });
    expect(r[1]).toMatchObject({ tecnica: "MILD", noches: 2, lucidas: 1, tasa: 0.5 });
  });
});
