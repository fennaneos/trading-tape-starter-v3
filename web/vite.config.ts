import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nm = (p: string) => path.resolve(__dirname, "node_modules", p);

export default defineConfig({
  root: __dirname,                      // lock Vite to this folder
  plugins: [react()],
  resolve: {
    alias: {
      // ✅ Force a single React from THIS app’s node_modules
      react: nm("react"),
      "react/jsx-runtime": nm("react/jsx-runtime"),
      "react-dom": nm("react-dom"),
      "react-dom/client": nm("react-dom/client"),
    },
    dedupe: ["react", "react-dom"],
    preserveSymlinks: false,            // important if you used `npm link`
  },
  server: {
    port: 5173,
    fs: { strict: true, allow: [__dirname] }, // don’t resolve up the tree
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-dom/client"],
  },
});
