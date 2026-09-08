import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config.ts";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      isolate: true,
      pool: "forks",
      retry: 0,
      sequence: {
        shuffle: {
          files: false,
          tests: false,
        },
      },
      testTimeout: 10_000,
    },
  }),
);
