import { invoke } from "@tauri-apps/api/core";
import {
  type AppGateway,
  type ChunkMapRequest,
  type ChunkMapResponse,
  type SearchRequest,
  type SearchResponse,
  toAppError,
} from "../gateway";
import { TAURI_COMMANDS } from "./ipc";

export type TauriInvoke = <Result>(
  command: string,
  args?: Record<string, unknown>,
) => Promise<Result>;

async function call<Result>(
  invokeCommand: TauriInvoke,
  command: string,
  request: unknown,
): Promise<Result> {
  try {
    return await invokeCommand<Result>(command, { request });
  } catch (cause) {
    throw toAppError(cause);
  }
}

export function createTauriAppGateway(
  invokeCommand: TauriInvoke = invoke,
): AppGateway {
  return {
    searchSlimeChunks: (request: SearchRequest) =>
      call<SearchResponse>(
        invokeCommand,
        TAURI_COMMANDS.searchSlimeChunks,
        request,
      ),
    getChunkMap: (request: ChunkMapRequest) =>
      call<ChunkMapResponse>(
        invokeCommand,
        TAURI_COMMANDS.getChunkMap,
        request,
      ),
  };
}
