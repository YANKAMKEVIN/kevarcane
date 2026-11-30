import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: { target: "es2020", assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      // Logique pure (moteur, données, sauvegarde, bot, manette) : mesurée ici.
      // L'interface DOM (src/ui, main.ts) est couverte par les parcours Playwright (e2e/).
      include: ["src/engine/**", "src/data/**", "src/save/**", "src/bot/**", "src/input/**"],
      reporter: ["text-summary", "text"],
      // Seuils bloquants (mesuré au 30/11 : lignes 99,6 %, branches 93,9 %, fonctions 100 %).
      thresholds: {
        lines: 98,
        statements: 98,
        branches: 91,
        functions: 97,
        "src/engine/**": { lines: 97, branches: 90, functions: 95 },
        "src/save/**": { lines: 99, branches: 93, functions: 100 },
      },
    },
  },
} as never);
