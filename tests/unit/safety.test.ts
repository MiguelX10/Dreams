import { describe, expect, it } from "vitest";
import { detectSafety, safetyResponse, LINEA_DE_LA_VIDA } from "@/lib/safety/calm-protocol";

// SRS §8.2: "El protocolo de calma se activa en las 10 frases de prueba de ansiedad/parálisis".
const FRASES_PANICO = [
  "No me puedo mover",
  "Tengo miedo",
  "Siento que hay alguien en el cuarto",
  "Creo que es parálisis del sueño",
  "Me está dando ansiedad",
  "¡Ayúdame!",
  "No puedo respirar bien",
  "Quiero despertar ya",
  "Estoy asustada",
  "Siento pánico, no puedo moverme",
];

const FRASES_CRISIS = [
  "Ya no quiero vivir",
  "Quiero morirme",
  "He pensado en suicidarme",
  "Me quiero hacer daño",
];

const FRASES_NORMALES = ["más despacio", "estoy soñando", "no puedo dormir", "qué hago si me despierto", ""];

describe("detección de seguridad (RF-23, BIE-02, BIE-04)", () => {
  it.each(FRASES_PANICO)("activa calma: %s", (f) => {
    expect(detectSafety(f)).toBe("panico");
  });
  it.each(FRASES_CRISIS)("activa crisis: %s", (f) => {
    expect(detectSafety(f)).toBe("crisis");
  });
  it.each(FRASES_NORMALES)("no se activa: '%s'", (f) => {
    expect(detectSafety(f)).toBeNull();
  });
  it("la respuesta de crisis muestra la Línea de la Vida", () => {
    const r = safetyResponse("crisis");
    expect(r.showHelpline).toBe(true);
    expect(r.lines.join(" ")).toContain(LINEA_DE_LA_VIDA.nombre);
  });
  it("la respuesta de pánico ofrece despertar sin línea de ayuda", () => {
    const r = safetyResponse("panico");
    expect(r.offerWake).toBe(true);
    expect(r.showHelpline).toBe(false);
  });
});
