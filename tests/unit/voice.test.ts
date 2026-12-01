import { describe, expect, it } from "vitest";
import { durationSeconds, encodeWav } from "@/lib/voice/wav";
import { pauseMultiplier, voiceGain } from "@/lib/voice/fade";

describe("encodeWav", () => {
  it("genera cabecera RIFF/WAVE válida de 16 bits mono", () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1]));
    const v = new DataView(wav.buffer);
    const str = (o: number) => String.fromCharCode(...wav.slice(o, o + 4));
    expect(str(0)).toBe("RIFF");
    expect(str(8)).toBe("WAVE");
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint32(40, true)).toBe(10);
    expect(wav.byteLength).toBe(54);
    expect(v.getInt16(44 + 6, true)).toBe(32767);
    expect(v.getInt16(44 + 8, true)).toBe(-32768);
  });
  it("recorta valores fuera de rango", () => {
    const v = new DataView(encodeWav(new Float32Array([2, -3])).buffer);
    expect(v.getInt16(44, true)).toBe(32767);
    expect(v.getInt16(46, true)).toBe(-32768);
  });
  it("calcula duración", () => {
    expect(durationSeconds(new Float32Array(32000))).toBe(2);
  });
});

describe("fade out de la voz (RF-14)", () => {
  it("volumen completo antes del fade", () => {
    expect(voiceGain(0)).toBe(1);
    expect(voiceGain(0.7)).toBe(1);
  });
  it("baja de forma monótona hasta el piso", () => {
    const vals = [0.75, 0.8, 0.9, 1].map((p) => voiceGain(p));
    for (let i = 1; i < vals.length; i++) expect(vals[i]).toBeLessThan(vals[i - 1]);
    expect(voiceGain(1)).toBeCloseTo(0.08);
    expect(voiceGain(5)).toBeCloseTo(0.08);
  });
  it("multiplicador de pausas acotado", () => {
    expect(pauseMultiplier(1)).toBe(1);
    expect(pauseMultiplier(0.25)).toBe(2);
    expect(pauseMultiplier(4)).toBe(0.5);
  });
});

import { percentile } from "@/lib/voice/metrics";

describe("percentile", () => {
  it("calcula p50 y p95", () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(v, 50)).toBe(50);
    expect(percentile(v, 95)).toBe(95);
    expect(percentile([], 50)).toBe("–");
    expect(percentile([7], 95)).toBe(7);
  });
});
