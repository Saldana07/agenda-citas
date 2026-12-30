import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", "e2e/**", ".next/**", "supabase/**"],
    // Las pruebas corren en UTC para detectar dependencias accidentales de la zona local.
    env: { TZ: "UTC" },
    coverage: { provider: "v8", include: ["lib/**", "features/**"] },
  },
});
