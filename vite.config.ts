import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  // Keep the translation runtime and App on the same locale module in development.
  optimizeDeps: { exclude: ["@town/i18n", "@town/i18n/jsx-dev-runtime", "@town/i18n/jsx-runtime"] },
  resolve: { alias: { "@town/i18n": fileURLToPath(new URL("./src/ui/i18n", import.meta.url)) } },
  plugins: [react()],
  oxc: { jsx: { importSource: "@town/i18n" } },
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: "vendor", test: /node_modules/ }] } },
    },
  },
  server: { host: "0.0.0.0", port: 4317, strictPort: true },
  preview: { host: "0.0.0.0", port: 4317, strictPort: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
