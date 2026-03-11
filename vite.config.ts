import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import cssInjectedByJs from "vite-plugin-css-injected-by-js";

export default defineConfig({
  plugins: [vue(), cssInjectedByJs({ topExecutionPriority: false })],
  define: {
    // Shim process.env for libraries that expect Node.js globals (like Fabric 5)
    "process.env": {},
  },
  build: { 
    lib: { 
      entry: "./src/main.ts", 
      formats: ["es"], 
      name: "DuffyPainterWidget",
      fileName: (format) => `duffy_painter_widget.js` 
    },
    rollupOptions: {
      external: ["/scripts/app.js", "/scripts/api.js"],
      output: { 
        dir: "web/js", 
        globals: {
          "/scripts/app.js": "app",
          "/scripts/api.js": "api"
        }
      },
    },
    minify: false,
  }
});
