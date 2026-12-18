import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves the app at https://<user>.github.io/<repo>/,
// so the workflow passes --base=/<repo>/ at build time. Locally the base is "/".
export default defineConfig({
  plugins: [react()],
});
