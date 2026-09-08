// State of one search page: the last request's outcome, the selected result,
// and that result's chunk map. Requests are numbered so a slow response never
// overwrites the state of a newer request.

import { ref, shallowRef } from "vue";
import { createAppGateway } from "../../platform/appGateway";
import {
  toAppError,
  type AppError,
  type AppGateway,
  type ChunkMap,
  type SearchRequest,
  type SearchResponse,
} from "../../platform/gateway";

export type SearchStatus = "idle" | "searching" | "done" | "failed";

export type ChunkMapStatus = "idle" | "loading" | "done" | "failed";

export function useSearch(gateway: AppGateway = createAppGateway()) {
  const status = ref<SearchStatus>("idle");
  const response = shallowRef<SearchResponse | null>(null);
  const error = shallowRef<AppError | null>(null);
  const selectedIndex = ref<number | null>(null);
  const chunkMap = shallowRef<ChunkMap | null>(null);
  const chunkMapStatus = ref<ChunkMapStatus>("idle");
  const chunkMapError = shallowRef<AppError | null>(null);

  let searchSequence = 0;
  let chunkMapSequence = 0;
  let activeRequest: SearchRequest | null = null;

  function clearSelection() {
    chunkMapSequence += 1;
    selectedIndex.value = null;
    chunkMap.value = null;
    chunkMapStatus.value = "idle";
    chunkMapError.value = null;
  }

  async function select(index: number): Promise<void> {
    const current = response.value;
    const request = activeRequest;
    const target = current?.results[index];
    if (current === null || request === null || target === undefined) {
      return;
    }

    chunkMapSequence += 1;
    const sequence = chunkMapSequence;
    const searchAtStart = searchSequence;
    const isCurrent = () =>
      sequence === chunkMapSequence && searchAtStart === searchSequence;

    selectedIndex.value = index;
    chunkMapStatus.value = "loading";
    chunkMapError.value = null;

    try {
      const result = await gateway.getChunkMap({
        seed: request.seed,
        center: { x: target.x, z: target.z },
        coverage: request.coverage,
      });
      if (!isCurrent()) {
        return;
      }
      chunkMap.value = result.map;
      chunkMapStatus.value = "done";
    } catch (cause) {
      if (!isCurrent()) {
        return;
      }
      chunkMap.value = null;
      chunkMapStatus.value = "failed";
      chunkMapError.value = toAppError(cause);
    }
  }

  async function search(request: SearchRequest): Promise<void> {
    searchSequence += 1;
    const sequence = searchSequence;
    activeRequest = request;
    status.value = "searching";
    response.value = null;
    error.value = null;
    clearSelection();

    let result: SearchResponse;
    try {
      result = await gateway.searchSlimeChunks(request);
    } catch (cause) {
      if (sequence !== searchSequence) {
        return;
      }
      status.value = "failed";
      error.value = toAppError(cause);
      return;
    }
    if (sequence !== searchSequence) {
      return;
    }

    response.value = result;
    status.value = "done";
    if (result.results.length > 0) {
      await select(0);
    }
  }

  return {
    status,
    response,
    error,
    selectedIndex,
    chunkMap,
    chunkMapStatus,
    chunkMapError,
    search,
    select,
  };
}
