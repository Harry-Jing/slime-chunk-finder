import { expect, test, vi } from "vitest";
import {
  AppError,
  type AppGateway,
  type ChunkMapResponse,
  type Position,
  type SearchRequest,
  type SearchResponse,
  type SearchResult,
} from "../../platform/gateway";
import { useSearch } from "./useSearch";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((complete, fail) => {
    resolve = complete;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const request: SearchRequest = {
  seed: "hello",
  region: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
  coverage: { innerRadius: 0, outerRadius: 32 },
  limit: 5,
};

const first: SearchResult = {
  x: 10,
  z: -20,
  coveredBlocks: 700,
  fullChunks: 2,
  partialChunks: 3,
};

const second: SearchResult = {
  x: -40,
  z: 55,
  coveredBlocks: 512,
  fullChunks: 2,
  partialChunks: 0,
};

function searchResponse(results: readonly SearchResult[]): SearchResponse {
  return {
    seed: { input: "hello", value: "99162322", source: "text" },
    coverage: { innerRadius: 0, outerRadius: 32, blockCount: 3209 },
    results,
    stats: { positionsEvaluated: 40_401, elapsedMs: 12 },
  };
}

function chunkMapResponse(center: Position): ChunkMapResponse {
  return {
    seed: { input: "hello", value: "99162322", source: "text" },
    map: {
      centerX: center.x,
      centerZ: center.z,
      originChunkX: -2,
      originChunkZ: -2,
      width: 5,
      height: 5,
      cells: Array.from({ length: 25 }, () => ({
        slime: false,
        coveredBlocks: 0,
      })),
    },
  };
}

function fakeGateway() {
  const searchSlimeChunks = vi.fn<AppGateway["searchSlimeChunks"]>();
  const getChunkMap = vi.fn<AppGateway["getChunkMap"]>();
  getChunkMap.mockImplementation((mapRequest) =>
    Promise.resolve(chunkMapResponse(mapRequest.center)),
  );
  const gateway: AppGateway = { searchSlimeChunks, getChunkMap };
  return { gateway, searchSlimeChunks, getChunkMap };
}

test("starts idle with nothing selected", () => {
  const search = useSearch(fakeGateway().gateway);

  expect(search.status.value).toBe("idle");
  expect(search.response.value).toBeNull();
  expect(search.error.value).toBeNull();
  expect(search.selectedIndex.value).toBeNull();
  expect(search.chunkMap.value).toBeNull();
  expect(search.chunkMapStatus.value).toBe("idle");
});

test("a successful search selects the best result and loads its chunk map", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  searchSlimeChunks.mockResolvedValue(searchResponse([first, second]));
  const search = useSearch(gateway);

  const pending = search.search(request);
  expect(search.status.value).toBe("searching");
  await pending;

  expect(search.status.value).toBe("done");
  expect(search.response.value).toEqual(searchResponse([first, second]));
  expect(search.error.value).toBeNull();
  expect(search.selectedIndex.value).toBe(0);
  expect(search.chunkMapStatus.value).toBe("done");
  expect(search.chunkMap.value?.centerX).toBe(first.x);
  expect(search.chunkMap.value?.centerZ).toBe(first.z);
  expect(getChunkMap).toHaveBeenCalledTimes(1);
  expect(getChunkMap).toHaveBeenCalledWith({
    seed: "hello",
    center: { x: first.x, z: first.z },
    coverage: request.coverage,
  });
});

test("selecting another result loads its chunk map", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  searchSlimeChunks.mockResolvedValue(searchResponse([first, second]));
  const search = useSearch(gateway);
  await search.search(request);

  await search.select(1);

  expect(search.selectedIndex.value).toBe(1);
  expect(search.chunkMap.value?.centerX).toBe(second.x);
  expect(search.chunkMap.value?.centerZ).toBe(second.z);
  expect(getChunkMap).toHaveBeenCalledTimes(2);
});

test("ignores selections outside the result list", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  searchSlimeChunks.mockResolvedValue(searchResponse([first]));
  const search = useSearch(gateway);
  await search.search(request);

  await search.select(1);
  await search.select(-1);

  expect(search.selectedIndex.value).toBe(0);
  expect(getChunkMap).toHaveBeenCalledTimes(1);
});

test("an empty result list selects nothing and fetches no map", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  searchSlimeChunks.mockResolvedValue(searchResponse([]));
  const search = useSearch(gateway);

  await search.search(request);

  expect(search.status.value).toBe("done");
  expect(search.response.value?.results).toEqual([]);
  expect(search.selectedIndex.value).toBeNull();
  expect(search.chunkMapStatus.value).toBe("idle");
  expect(getChunkMap).not.toHaveBeenCalled();
});

test("a failed search exposes the host error and clears earlier results", async () => {
  const { gateway, searchSlimeChunks } = fakeGateway();
  searchSlimeChunks.mockResolvedValueOnce(searchResponse([first]));
  searchSlimeChunks.mockRejectedValueOnce(
    new AppError("search_too_large", "too big"),
  );
  const search = useSearch(gateway);
  await search.search(request);

  await search.search(request);

  expect(search.status.value).toBe("failed");
  expect(search.error.value?.code).toBe("search_too_large");
  expect(search.error.value?.message).toBe("too big");
  expect(search.response.value).toBeNull();
  expect(search.selectedIndex.value).toBeNull();
  expect(search.chunkMap.value).toBeNull();
  expect(search.chunkMapStatus.value).toBe("idle");
});

test("wraps non-AppError failures as unknown errors", async () => {
  const { gateway, searchSlimeChunks } = fakeGateway();
  searchSlimeChunks.mockRejectedValue(new Error("boom"));
  const search = useSearch(gateway);

  await search.search(request);

  expect(search.status.value).toBe("failed");
  expect(search.error.value?.code).toBe("unknown");
  expect(search.error.value?.message).toBe("boom");
});

test("a superseded search cannot overwrite the newer one", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  const slow = deferred<SearchResponse>();
  const fast = deferred<SearchResponse>();
  searchSlimeChunks.mockReturnValueOnce(slow.promise);
  searchSlimeChunks.mockReturnValueOnce(fast.promise);
  const search = useSearch(gateway);

  const slowSearch = search.search(request);
  const fastSearch = search.search({ ...request, seed: "newer" });
  fast.resolve(searchResponse([second]));
  await fastSearch;
  slow.resolve(searchResponse([first]));
  await slowSearch;

  expect(search.status.value).toBe("done");
  expect(search.response.value?.results).toEqual([second]);
  expect(search.selectedIndex.value).toBe(0);
  expect(search.chunkMap.value?.centerX).toBe(second.x);
  expect(getChunkMap).toHaveBeenCalledTimes(1);
  expect(getChunkMap).toHaveBeenCalledWith(
    expect.objectContaining({ seed: "newer" }),
  );
});

test("a superseded search failure is ignored as well", async () => {
  const { gateway, searchSlimeChunks } = fakeGateway();
  const slow = deferred<SearchResponse>();
  searchSlimeChunks.mockReturnValueOnce(slow.promise);
  searchSlimeChunks.mockResolvedValueOnce(searchResponse([first]));
  const search = useSearch(gateway);

  const slowSearch = search.search(request);
  await search.search(request);
  slow.reject(new AppError("internal", "late failure"));
  await slowSearch;

  expect(search.status.value).toBe("done");
  expect(search.error.value).toBeNull();
  expect(search.response.value?.results).toEqual([first]);
});

test("a superseded chunk map load cannot overwrite the newer selection", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  searchSlimeChunks.mockResolvedValue(searchResponse([first, second]));
  const search = useSearch(gateway);
  await search.search(request);

  const slow = deferred<ChunkMapResponse>();
  const fast = deferred<ChunkMapResponse>();
  getChunkMap.mockReturnValueOnce(slow.promise);
  getChunkMap.mockReturnValueOnce(fast.promise);

  const slowSelect = search.select(1);
  const fastSelect = search.select(0);
  expect(search.chunkMapStatus.value).toBe("loading");
  fast.resolve(chunkMapResponse({ x: first.x, z: first.z }));
  await fastSelect;
  slow.resolve(chunkMapResponse({ x: second.x, z: second.z }));
  await slowSelect;

  expect(search.selectedIndex.value).toBe(0);
  expect(search.chunkMapStatus.value).toBe("done");
  expect(search.chunkMap.value?.centerX).toBe(first.x);
});

test("a new search discards a chunk map that is still loading", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  searchSlimeChunks.mockResolvedValue(searchResponse([first]));
  const pendingMap = deferred<ChunkMapResponse>();
  getChunkMap.mockReturnValueOnce(pendingMap.promise);
  const search = useSearch(gateway);

  const firstSearch = search.search(request);
  await Promise.resolve();
  await Promise.resolve();
  expect(search.chunkMapStatus.value).toBe("loading");

  await search.search(request);
  pendingMap.resolve(chunkMapResponse({ x: 999, z: 999 }));
  await firstSearch;

  expect(search.chunkMapStatus.value).toBe("done");
  expect(search.chunkMap.value?.centerX).toBe(first.x);
  expect(getChunkMap).toHaveBeenCalledTimes(2);
});

test("a failed chunk map load keeps the selection and exposes the error", async () => {
  const { gateway, searchSlimeChunks, getChunkMap } = fakeGateway();
  searchSlimeChunks.mockResolvedValue(searchResponse([first]));
  getChunkMap.mockRejectedValueOnce(new AppError("internal", "map failed"));
  const search = useSearch(gateway);

  await search.search(request);

  expect(search.status.value).toBe("done");
  expect(search.selectedIndex.value).toBe(0);
  expect(search.chunkMap.value).toBeNull();
  expect(search.chunkMapStatus.value).toBe("failed");
  expect(search.chunkMapError.value?.code).toBe("internal");
});
