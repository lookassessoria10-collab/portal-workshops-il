import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

// Next.js 16 removeu o `next lint`; o ESLint roda direto com a configuração plana do Next.
export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    rules: {
      // Desestruturar para descartar um campo (`const { a, ...resto } = obj`) é intencional.
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true, argsIgnorePattern: "^_" }],
      // Legado: linhas do Supabase e simulações de teste ainda tipadas com `any`.
      // Aviso (não erro) até a tipagem ser apertada aos poucos.
      "@typescript-eslint/no-explicit-any": "warn"
    }
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "node_modules/**", "work/**", "scripts/**"])
]);
