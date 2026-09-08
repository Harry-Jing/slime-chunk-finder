// @vitest-environment happy-dom

import ui from "@nuxt/ui/vue-plugin";
import { mount } from "@vue/test-utils";
import { beforeAll, expect, test } from "vitest";
import { setLocale } from "../../i18n/uiText";
import { AppError, type SearchResponse } from "../../platform/gateway";
import SearchResults from "./SearchResults.vue";
import type { SearchStatus } from "./useSearch";

beforeAll(() => {
  setLocale("en");
});

const response: SearchResponse = {
  seed: { input: "glacier", value: "-1424435330", source: "text" },
  coverage: { innerRadius: 24, outerRadius: 128, blockCount: 1000 },
  results: [
    { x: 120, z: -340, coveredBlocks: 250, fullChunks: 1, partialChunks: 3 },
    { x: -1500, z: 20, coveredBlocks: 100, fullChunks: 0, partialChunks: 2 },
  ],
  stats: { positionsEvaluated: 16_008_001, elapsedMs: 42 },
};

function mountResults(props: {
  response: SearchResponse | null;
  status: SearchStatus;
  error: AppError | null;
  selectedIndex: number | null;
}) {
  return mount(SearchResults, { props, global: { plugins: [ui] } });
}

test("invites a search before any results exist", () => {
  const wrapper = mountResults({
    response: null,
    status: "idle",
    error: null,
    selectedIndex: null,
  });

  expect(wrapper.text()).toContain(
    "Run a search to list the best center positions.",
  );
  expect(wrapper.find("table").exists()).toBe(false);
});

test("announces a running search", () => {
  const wrapper = mountResults({
    response: null,
    status: "searching",
    error: null,
    selectedIndex: null,
  });

  expect(wrapper.find("[aria-live='polite']").text()).toBe("Searching…");
});

test("shows the localized host error when the search failed", () => {
  const wrapper = mountResults({
    response: null,
    status: "failed",
    error: new AppError("search_too_large", "host text"),
    selectedIndex: null,
  });
  const alert = wrapper.find("[role='alert']");

  expect(alert.exists()).toBe(true);
  expect(alert.text()).toContain("Search failed");
  expect(alert.text()).toContain("This search is too large.");
  expect(alert.text()).not.toContain("host text");
});

test("summarizes the response and lists results best first", () => {
  const wrapper = mountResults({
    response,
    status: "done",
    error: null,
    selectedIndex: 0,
  });
  const text = wrapper.text();

  expect(text).toContain("Seed -1424435330 (hashed from “glacier”)");
  expect(text).toContain("Coverage 24–128 blocks · 1,000 block positions max");
  expect(text).toContain("16,008,001 positions evaluated in 42 ms");

  const rows = wrapper.findAll("tbody tr");
  expect(rows).toHaveLength(2);
  expect(rows[0]?.attributes("aria-selected")).toBe("true");
  expect(rows[1]?.attributes("aria-selected")).toBe("false");
  expect(rows[0]?.text()).toContain("120");
  expect(rows[0]?.text()).toContain("-340");
  expect(rows[0]?.text()).toContain("250");
  expect(rows[0]?.text()).toContain("25% of max");
  expect(rows[1]?.text()).toContain("10% of max");
});

test("selects a row on click and keyboard activation", async () => {
  const wrapper = mountResults({
    response,
    status: "done",
    error: null,
    selectedIndex: 0,
  });
  const rows = wrapper.findAll("tbody tr");

  await rows[1]?.trigger("click");
  await rows[0]?.trigger("keydown", { key: "Enter" });
  await rows[1]?.trigger("keydown", { key: " " });

  expect(wrapper.emitted("select")).toEqual([[1], [0], [1]]);
});

test("explains an empty result list", () => {
  const wrapper = mountResults({
    response: { ...response, results: [] },
    status: "done",
    error: null,
    selectedIndex: null,
  });

  expect(wrapper.find("table").exists()).toBe(false);
  expect(wrapper.text()).toContain(
    "No position in this region covers a slime chunk.",
  );
});
