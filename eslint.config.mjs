import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      // Evita filtrar datos personales a la consola/logs (usa lib/logger.ts).
      "no-console": ["error", { allow: ["warn", "error"] }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    // El cliente admin (service role) solo puede usarse en estos módulos de servidor.
    files: ["**/*.{ts,tsx}"],
    ignores: [
      "features/reservas/server/**",
      "features/lista-espera/server/**",
      "features/recordatorios/**",
      "app/api/cron/**",
      "lib/supabase/admin.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/supabase/admin",
              message:
                "La service role key solo se usa en los módulos de reserva pública, lista de espera, token y cron.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "public/sw*",
    "public/swe-worker*",
    "lib/database.types.ts",
  ]),
]);

export default eslintConfig;
