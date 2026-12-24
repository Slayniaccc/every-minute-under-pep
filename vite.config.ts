import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./", // relative paths, so the build can be hosted in any folder
  plugins: [react()],
});
