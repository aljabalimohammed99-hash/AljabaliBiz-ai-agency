import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // مشروع Expo له إعداداته المستقلة (tsconfig/eslint خاص)
    "mobile/**",
  ]),
  {
    rules: {
      // أنماط جلب البيانات عند الفتح (fetch-on-mount) مقبولة في هذا التطبيق
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
