import { describe, expect, it } from "vitest";
import { classifyLocal } from "@/lib/ai/classifier";

describe("clasificador local (RF-19)", () => {
  it.each([
    ["para", "pausar"],
    ["Para, por favor", "pausar"],
    ["más lento", "mas-lento"],
    ["habla más despacio", "mas-lento"],
    ["repite", "repetir"],
    ["otra vez", "repetir"],
    ["baja el volumen", "mas-bajo"],
    ["sigue", "reanudar"],
    ["ya basta", "terminar"],
  ])("comando '%s' → %s", (texto, cmd) => {
    const c = classifyLocal(texto);
    expect(c.tipo).toBe("comando");
    expect(c.comando).toBe(cmd);
    expect(c.requiereLLM).toBe(false);
  });

  it("'para' como preposición no es comando", () => {
    expect(classifyLocal("¿para qué sirve mirar mis manos?").tipo).toBe("pregunta");
  });

  it("'ya no puedo dormir' es estado, no terminar", () => {
    const c = classifyLocal("ya no puedo dormir");
    expect(c.tipo).toBe("estado");
    expect(c.estado).toBe("no-puedo-dormir");
  });

  it("detecta 'estoy soñando'", () => {
    expect(classifyLocal("creo que estoy soñando").estado).toBe("estoy-sonando");
  });

  it("ruido: vacío, monosílabo o baja confianza", () => {
    expect(classifyLocal("").tipo).toBe("ruido");
    expect(classifyLocal("mm").tipo).toBe("ruido");
    expect(classifyLocal("la casa del perro azul", { sttConfidence: 0.2 }).tipo).toBe("ruido");
  });

  it("crisis y pánico tienen prioridad y no requieren LLM", () => {
    expect(classifyLocal("no quiero vivir").tipo).toBe("crisis");
    const p = classifyLocal("no me puedo mover, tengo miedo");
    expect(p.tipo).toBe("estado");
    expect(p.requiereLLM).toBe(false);
  });

  it("habla dormida repetitiva no dispara respuesta", () => {
    expect(classifyLocal("no no no no el el").tipo).toBe("habla-dormida");
  });

  it("frases ambiguas van al LLM", () => {
    expect(classifyLocal("estaba en una playa con mi abuela").requiereLLM).toBe(true);
  });

  it("con palabra clave obligatoria, ignora comandos sin ella (RF-24)", () => {
    expect(classifyLocal("para", { wakeWord: "Oneiro", requireWakeWord: true }).tipo).not.toBe("comando");
    const c = classifyLocal("Oneiro, para", { wakeWord: "Oneiro", requireWakeWord: true });
    expect(c.comando).toBe("pausar");
  });

  it("preguntas requieren LLM", () => {
    const c = classifyLocal("¿es normal sentir vibraciones?");
    expect(c.tipo).toBe("pregunta");
    expect(c.requiereLLM).toBe(true);
  });
});
