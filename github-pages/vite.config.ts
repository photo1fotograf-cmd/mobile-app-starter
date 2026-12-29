import react from "@vitejs/plugin-react";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = dirname(fileURLToPath(import.meta.url));

// Builds the invitation as plain static files with relative links, for GitHub Pages or any other file host.
export default defineConfig({
  root: here,
  base: "./",
  publicDir: resolve(here, "public"),
  plugins: [react()],
  build: { outDir: process.env["PAGES_OUT"] ?? resolve(here, "dist"), emptyOutDir: true },
});
