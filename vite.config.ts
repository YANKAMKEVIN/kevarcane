import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: { target: "es2020", assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      // Logique pure (moteur, données, sauvegarde, bot) : mesurée ici.
      // L'interface DOM (src/ui, main.ts) est couverte par les parcours Playwright (e2e/).
      include: ["src/engine/**", "src/data/**", "src/save/**", "src/bot/**"],
      reporter: ["text-summary", "text"],
      // Seuils bloquants (mesuré au 30/11 : lignes 99,1 %, branches 92,6 %, fonctions 97,5 %).
      thresholds: {
        lines: 97,
        statements: 97,
        branches: 89,
        functions: 95,
        "src/engine/**": { lines: 97, branches: 90, functions: 95 },
        "src/save/**": { lines: 99, branches: 93, functions: 100 },
      },
    },
  },
} as never);
