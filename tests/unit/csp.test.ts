import { describe, expect, it } from "vitest";
import { buildCsp, generateNonce } from "@/lib/security/csp";

describe("CSP", () => {
  it("producción: sin unsafe-inline/unsafe-eval y con nonce", () => {
    const csp = buildCsp("abc", { isDev: false, authDomain: "gia-dream.firebaseapp.com" });
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("https://gia-dream.firebaseapp.com");
    expect(csp).toContain("upgrade-insecure-requests");
  });
  it("desarrollo permite eval para React y no fuerza https", () => {
    const csp = buildCsp("n", { isDev: true });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
  it("nonces únicos de 128 bits", () => {
    const a = generateNonce();
    expect(Buffer.from(a, "base64")).toHaveLength(16);
    expect(generateNonce()).not.toBe(a);
  });
});
