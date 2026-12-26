import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { viteSingleFile } from "vite-plugin-singlefile"
import { defineConfig } from "vite"

// One self-contained index.html: the server and the preview both serve the same file.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  // "admin" builds the owner's page, which members never load
  build: { target: "es2022", assetsInlineLimit: 1e8, emptyOutDir: mode !== "admin", rollupOptions: { input: mode === "admin" ? "admin.html" : "index.html" } },
}))
