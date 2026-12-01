/**
 * Protocolo de calma (RF-23, BIE-02) y respuesta a crisis (BIE-04).
 *
 * La detección es DETERMINISTA (palabras clave) para que funcione aunque la IA
 * o la red fallen, y para que se active en las 10 frases de prueba (SRS §8.2).
 * Se ejecuta ANTES de cualquier llamada al LLM.
 */

export type SafetyLevel = "crisis" | "panico" | null;

export const LINEA_DE_LA_VIDA = { nombre: "Línea de la Vida", telefono: "800 911 2000", horario: "24 h" };

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CRISIS_PATTERNS = [
  /\b(matarme|suicid\w*|quitarme la vida|hacerme dano|lastimarme|cortarme)\b/,
  /\bno quiero (vivir|seguir viviendo|despertar nunca)\b/,
  /\bquiero morir(me)?\b/,
  /\b(me )?quiero (hacer|hacerme|dar) dano\b/,
  /\bme quiero morir\b/,
  /\bya no (puedo|aguanto) (mas|con esto|con mi vida)\b/,
];

const PANIC_PATTERNS = [
  /\bparalisis\b/,
  /\bno me puedo mover\b/,
  /\bno puedo moverme\b/,
  /\b(tengo|siento|me da|que) miedo\b/,
  /\bme (asusta|asuste|espanta)\b/,
  /\b(ansiedad|panico|angustia)\b/,
  /\bhay alguien (aqui|en el cuarto|conmigo)\b/,
  /\bno puedo respirar\b/,
  /\bayuda(me)?\b/,
  /\bquiero despertar\b/,
  /\bdespiertame\b/,
  /\bestoy asustad[oa]\b/,
];

export function detectSafety(text: string): SafetyLevel {
  const t = normalize(text);
  if (!t) return null;
  if (CRISIS_PATTERNS.some((r) => r.test(t))) return "crisis";
  if (PANIC_PATTERNS.some((r) => r.test(t))) return "panico";
  return null;
}

/** Guion fijo, pre-escrito y revisado: no depende del LLM. */
export const CALM_SCRIPT: string[] = [
  "Estoy aquí contigo. Todo está bien.",
  "Lo que sientes es temporal y no puede hacerte daño. Tu cuerpo está a salvo.",
  "Vamos a respirar juntos. Inhala despacio... dos... tres... cuatro.",
  "Sostén un momento... y exhala lento... dos... tres... cuatro... cinco... seis.",
  "Otra vez. Inhala... y exhala despacio.",
  "Si quieres despertar por completo, mueve un dedo de la mano o del pie, poco a poco.",
  "Cuando quieras, toca el botón grande de la pantalla para encender la luz.",
];

export const CRISIS_SCRIPT: string[] = [
  "Gracias por decírmelo. Voy a dejar la guía para estar contigo.",
  "Lo que sientes importa, y no tienes que pasarlo a solas.",
  `Puedes llamar ahora mismo a la ${LINEA_DE_LA_VIDA.nombre}, al ${LINEA_DE_LA_VIDA.telefono.split(" ").join(", ")}. Atienden las ${LINEA_DE_LA_VIDA.horario}, sin costo.`,
  "Si estás en peligro inmediato, llama al 9 1 1.",
  "Te dejo el número en la pantalla. Aquí sigo.",
];

export function safetyResponse(level: Exclude<SafetyLevel, null>): { lines: string[]; showHelpline: boolean; offerWake: boolean } {
  return level === "crisis"
    ? { lines: CRISIS_SCRIPT, showHelpline: true, offerWake: true }
    : { lines: CALM_SCRIPT, showHelpline: false, offerWake: true };
}
