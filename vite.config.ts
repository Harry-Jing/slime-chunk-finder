import { defineConfig, type ServerOptions } from "vite";
import vue from "@vitejs/plugin-vue";
import ui from "@nuxt/ui/vite";
import process from "node:process";

// `tauri android dev` / `tauri ios dev` set TAURI_DEV_HOST so the device can
// reach the Vite dev server over the network.
const host = process.env["TAURI_DEV_HOST"];

const server: ServerOptions = {
  // Must match `build.devUrl` in `src-tauri/tauri.conf.json`.
  port: 1420,
  strictPort: true,
  host: host ?? false,
  watch: {
    ignored: ["**/src-tauri/**"],
  },
};

if (host) {
  server.hmr = {
    protocol: "ws",
    host,
    port: 1421,
  };
}

export default defineConfig({
  plugins: [
    vue(),
    ui({
      autoImport: false,
      components: {
        dirs: [],
      },
      icon: {
        clientBundle: {
          scan: {
            globInclude: ["src/**/*.{vue,ts}"],
          },
          sizeLimitKb: 32,
        },
      },
    }),
  ],

  // Keep Rust/Tauri errors visible in the same terminal.
  clearScreen: false,
  server,
});
