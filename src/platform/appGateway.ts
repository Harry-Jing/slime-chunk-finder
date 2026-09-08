// Host gateway for the app. The interface is implemented once per environment
// (Tauri IPC, browser-only preview, unsupported) and selected a single time at
// startup, so composables and components never branch on the environment.

import { isTauri } from "@tauri-apps/api/core";
import { AppError, type AppGateway } from "./gateway";
import { createPreviewAppGateway } from "./preview/gateway";
import { createTauriAppGateway } from "./tauri/gateway";

export type HostKind = "tauri" | "preview" | "unsupported";

function createUnsupportedAppGateway(): AppGateway {
  const reject = () =>
    Promise.reject(
      new AppError(
        "host_unsupported",
        "This page must run inside the Slime Chunk Finder app.",
      ),
    );

  return {
    searchSlimeChunks: reject,
    getChunkMap: reject,
  };
}

export function detectHostKind(): HostKind {
  if (isTauri()) {
    return "tauri";
  }
  if (import.meta.env.DEV) {
    return "preview";
  }
  return "unsupported";
}

export function createAppGateway(
  kind: HostKind = detectHostKind(),
): AppGateway {
  switch (kind) {
    case "tauri":
      return createTauriAppGateway();
    case "preview":
      return createPreviewAppGateway();
    case "unsupported":
      return createUnsupportedAppGateway();
  }
}
