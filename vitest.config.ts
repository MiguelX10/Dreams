import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
      // `server-only` lanza fuera de Next; en pruebas se sustituye por un módulo vacío.
      "server-only": fileURLToPath(new URL("./tests/unit/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["lib/voice/**", "lib/ai/**", "lib/safety/**", "lib/security/**", "lib/wbtb.ts"],
      // Solo navegador (Web Audio / WebRTC / micrófono): se validan a mano en /lab y en cama.
      exclude: ["**/*.d.ts", "lib/voice/providers/**", "lib/voice/vad.ts", "lib/voice/transport.ts", "lib/voice/player.ts", "lib/security/guard.ts"],
      thresholds: { lines: 70, functions: 70, statements: 70, branches: 60 },
    },
  },
});
