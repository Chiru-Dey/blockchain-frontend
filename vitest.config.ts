import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

const srcDir = path.resolve(__dirname, "./src");

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "./vitest.setup.ts",
    include: ["src/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
    globals: true,
    alias: {
      "@/": srcDir + "/",
    },
  },
  resolve: {
    alias: {
      "@/": srcDir + "/",
    },
  },
});
