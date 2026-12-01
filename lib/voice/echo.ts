/**
 * Filtro de eco (modo privado): el micrófono puede captar la voz del guía que sale
 * por la bocina. Si lo transcrito se parece mucho a lo último que dijo el guía, se ignora.
 */
const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zñ0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

export function isEcho(heard: string, lastSpoken: string, threshold = 0.6): boolean {
  const h = words(heard);
  if (h.length === 0) return false;
  const spoken = new Set(words(lastSpoken));
  if (spoken.size === 0) return false;
  const overlap = h.filter((w) => spoken.has(w)).length / h.length;
  return overlap >= threshold;
}
