import { describe, expect, it } from "vitest";
import { redact, restoreDeep } from "@/lib/ai/redact";

describe("seudonimización (D-06)", () => {
  it("oculta nombres propios, correos, teléfonos y números, y los restaura", () => {
    const original = "Soñé que Marlene y yo íbamos a Guadalajara. Me escribió a ana@correo.com y su número era 33 1234 5678, vivía en el 4521.";
    const r = redact(original);
    expect(r.text).not.toMatch(/Marlene|Guadalajara|ana@correo|1234|4521/);
    expect(r.text).toContain("[NOMBRE_1]");
    expect(r.text).toContain("[CORREO_1]");
    expect(r.restore(r.text)).toBe(original);
    expect(r.count).toBeGreaterThanOrEqual(5);
  });
  it("oculta nombres conocidos aunque estén en minúscula y usa la misma etiqueta", () => {
    const r = redact("miguel soñaba. Luego Miguel despertó", ["Miguel"]);
    expect(r.text).not.toMatch(/miguel/i);
    expect(r.text.match(/\[NOMBRE_1\]/g)).toHaveLength(2);
  });
  it("no censura palabras comunes al inicio de frase", () => {
    const r = redact("Entonces el agua subía. Luego volé.");
    expect(r.count).toBe(0);
    expect(r.text).toBe("Entonces el agua subía. Luego volé.");
  });
  it("restaura etiquetas dentro de respuestas estructuradas", () => {
    const r = redact("Estaba con Rodrigo en la playa");
    const respuesta = { titulo: "La playa con [NOMBRE_1]", etiquetas: ["[NOMBRE_1]", "playa"], n: 1 };
    expect(restoreDeep(respuesta, r.restore)).toEqual({ titulo: "La playa con Rodrigo", etiquetas: ["Rodrigo", "playa"], n: 1 });
  });
});

describe("nombres al inicio de oración", () => {
  it("no censura la primera palabra común, pero sí un nombre visto antes a media oración", () => {
    const r = redact("Soñé con Marlene en la playa. Marlene reía.");
    expect(r.text).toBe("Soñé con [NOMBRE_1] en la playa. [NOMBRE_1] reía.");
  });
});
