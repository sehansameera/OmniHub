import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: "supabase", test: /@supabase/ }] },
      },
    },
  },
  plugins: [react(), tailwind()],
});
