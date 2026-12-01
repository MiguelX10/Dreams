import { describe, expect, it } from "vitest";
import { initialState, progress, reduce } from "@/lib/voice/session-state";

const cmd = (comando: Parameters<typeof reduce>[1] extends infer A ? (A extends { tipo: "comando"; comando: infer C } ? C : never) : never) =>
  ({ tipo: "comando", comando }) as const;

describe("estado de la sesión (RF-15, RF-20)", () => {
  it("avanza y pasa a modo pasivo al terminar el guion (CU-02 paso 7)", () => {
    let s = initialState(2);
    s = reduce(s, { tipo: "siguiente" });
    expect(s.indice).toBe(1);
    s = reduce(s, { tipo: "siguiente" });
    expect(s.modo).toBe("pasivo");
    expect(progress(s)).toBe(1);
  });
  it("pausa, reanuda y termina", () => {
    let s = reduce(initialState(5), cmd("pausar"));
    expect(s.pausada).toBe(true);
    s = reduce(s, cmd("reanudar"));
    expect(s.pausada).toBe(false);
    s = reduce(s, cmd("terminar"));
    expect(s.modo).toBe("terminada");
    expect(reduce(s, { tipo: "siguiente" })).toBe(s);
  });
  it("'más lento' baja la velocidad con límites", () => {
    let s = initialState(5, 1);
    s = reduce(s, cmd("mas-lento"));
    expect(s.velocidad).toBe(0.85);
    for (let i = 0; i < 10; i++) s = reduce(s, cmd("mas-lento"));
    expect(s.velocidad).toBe(0.5);
    s = reduce(s, cmd("mas-rapido"));
    expect(s.velocidad).toBe(0.65);
  });
  it("volumen acotado entre 0.1 y 1", () => {
    let s = initialState(5);
    for (let i = 0; i < 10; i++) s = reduce(s, cmd("mas-bajo"));
    expect(s.volumen).toBe(0.1);
    for (let i = 0; i < 10; i++) s = reduce(s, cmd("mas-alto"));
    expect(s.volumen).toBe(1);
  });
  it("calma y crisis: la crisis tiene prioridad", () => {
    let s = reduce(initialState(5), { tipo: "crisis" });
    s = reduce(s, { tipo: "calma" });
    expect(s.modo).toBe("crisis");
    s = reduce(s, { tipo: "salir-calma" });
    expect(s.modo).toBe("guia");
  });
  it("repetir mantiene el segmento y quita la pausa", () => {
    let s = reduce(initialState(5), { tipo: "siguiente" });
    s = reduce(reduce(s, cmd("pausar")), cmd("repetir"));
    expect(s.indice).toBe(1);
    expect(s.pausada).toBe(false);
  });
});
