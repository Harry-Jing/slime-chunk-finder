// @ts-check
import { globalIgnores } from "eslint/config";
import js from "@eslint/js";
import {
  configureVueProject,
  defineConfigWithVueTs,
  vueTsConfigs,
} from "@vue/eslint-config-typescript";
import skipFormatting from "eslint-config-prettier/flat";
import pluginVue from "eslint-plugin-vue";

configureVueProject({
  rootDir: import.meta.dirname,
});

export default defineConfigWithVueTs(
  {
    name: "app/files-to-lint",
    files: ["src/**/*.{vue,ts}"],
  },

  globalIgnores(
    [
      "node_modules/**",
      "dist/**",
      "dist-ssr/**",
      "src-tauri/**",
      "components.d.ts",
      ".tmp/**",
    ],
    "app/global-ignores",
  ),

  {
    name: "app/linter-options",
    linterOptions: {
      reportUnusedDisableDirectives: "error",
      reportUnusedInlineConfigs: "error",
    },
  },

  js.configs.recommended,
  ...pluginVue.configs["flat/recommended-error"],
  vueTsConfigs.strictTypeChecked,

  {
    name: "app/type-imports",
    files: ["src/**/*.{vue,ts}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          fixStyle: "inline-type-imports",
          prefer: "type-imports",
        },
      ],
    },
  },

  {
    name: "app/vue-component-shape",
    files: ["src/**/*.vue"],
    rules: {
      "vue/block-lang": ["error", { script: { lang: "ts" } }],
      "vue/component-api-style": ["error", ["script-setup"]],
      "vue/component-name-in-template-casing": [
        "error",
        "PascalCase",
        { registeredComponentsOnly: false },
      ],
      // Every user-visible string goes through `uiText` so the UI stays
      // localizable; see docs/adr/0003-localize-the-ui-in-the-frontend.md.
      "vue/no-bare-strings-in-template": [
        "error",
        {
          attributes: {
            "/.+/": [
              "title",
              "label",
              "description",
              "placeholder",
              "alt",
              "aria-label",
              "aria-placeholder",
              "aria-roledescription",
              "aria-valuetext",
            ],
          },
        },
      ],
    },
  },

  {
    // Tauri IPC is an implementation detail of the platform layer. Feature
    // code talks to the typed app gateway so it can also run in a browser.
    name: "app/platform-seam",
    files: ["src/**/*.{vue,ts}"],
    ignores: ["src/platform/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@tauri-apps/*", "@tauri-apps/**"],
              message:
                "Tauri APIs must stay behind src/platform/. Use the app gateway instead.",
            },
          ],
        },
      ],
    },
  },

  {
    name: "app/no-debug-output",
    files: ["src/**/*.{vue,ts}"],
    rules: {
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },

  skipFormatting,
);
