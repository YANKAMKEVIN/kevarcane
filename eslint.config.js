import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "android", "ios", "mobile", "e2e/android*.mjs", "e2e/ios.mjs", "e2e/out", "test-results", "playwright-report", "scripts/*.cjs", "scripts/*.mjs", "natif/**/build", "natif/.gradle", "natif/.kotlin", "natif/iosApp"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-constant-condition": ["error", { checkLoops: false }],
      complexity: ["warn", 40],
      "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
    },
  },
);
