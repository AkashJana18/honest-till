import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const cn = fileURLToPath(new URL("src/ui/cn.ts", import.meta.url));

export default defineConfig({
  base: "./", // works from any folder, such as a GitHub Pages project site
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@/lib/utils": cn, "@/utils/cn": cn } }, // where Aceternity's files look for it
  build: { chunkSizeWarningLimit: 1500 },
});
