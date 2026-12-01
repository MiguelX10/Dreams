import { describe, expect, it } from "vitest";
import { alarmVolume, msUntil, wbtbWakeTime } from "@/lib/wbtb";

describe("WBTB (RF-26, RF-27)", () => {
  it("calcula 5 h después de dormir por defecto, cruzando medianoche", () => {
    expect(wbtbWakeTime("23:00")).toBe("04:00");
    expect(wbtbWakeTime("21:30", 4.5)).toBe("02:00");
  });
  it("acota entre 4 y 6 horas", () => {
    expect(wbtbWakeTime("00:00", 2)).toBe("04:00");
    expect(wbtbWakeTime("00:00", 9)).toBe("06:00");
  });
  it("tiempo hasta la siguiente ocurrencia", () => {
    const now = new Date(2026, 11, 1, 23, 0, 0);
    expect(msUntil("23:30", now)).toBe(30 * 60_000);
    expect(msUntil("04:00", now)).toBe(5 * 3600_000);
    expect(msUntil("23:00", now)).toBe(24 * 3600_000);
  });
  it("la alarma sube de volumen de forma progresiva", () => {
    expect(alarmVolume(0)).toBeCloseTo(0.02);
    expect(alarmVolume(45)).toBeLessThan(alarmVolume(60));
    expect(alarmVolume(500)).toBeCloseTo(0.6);
  });
});
