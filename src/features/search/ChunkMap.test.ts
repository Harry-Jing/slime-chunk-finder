// @vitest-environment happy-dom

import ui from "@nuxt/ui/vue-plugin";
import { mount } from "@vue/test-utils";
import { beforeAll, expect, test } from "vitest";
import { setLocale } from "../../i18n/uiText";
import type { ChunkMap, Coverage } from "../../platform/gateway";
import ChunkMapComponent from "./ChunkMap.vue";

beforeAll(() => {
  setLocale("en");
});

// A 3×3 map around chunk (0, 0) whose center block is (0, 0).
const map: ChunkMap = {
  centerX: 0,
  centerZ: 0,
  originChunkX: -1,
  originChunkZ: -1,
  width: 3,
  height: 3,
  cells: [
    { slime: true, coveredBlocks: 64 },
    { slime: false, coveredBlocks: 100 },
    { slime: false, coveredBlocks: 0 },
    { slime: false, coveredBlocks: 200 },
    { slime: true, coveredBlocks: 256 },
    { slime: true, coveredBlocks: 192 },
    { slime: true, coveredBlocks: 0 },
    { slime: false, coveredBlocks: 0 },
    { slime: false, coveredBlocks: 0 },
  ],
};

const circle: Coverage = { innerRadius: 0, outerRadius: 20 };
const ring: Coverage = { innerRadius: 8, outerRadius: 20 };

function mountMap(props: {
  map: ChunkMap | null;
  coverage: Coverage | null;
  loading: boolean;
}) {
  return mount(ChunkMapComponent, { props, global: { plugins: [ui] } });
}

test("draws one titled square per chunk with the fill for its kind", () => {
  const wrapper = mountMap({ map, coverage: circle, loading: false });
  const rects = wrapper.findAll("rect");

  expect(rects).toHaveLength(9);
  expect(rects[4]?.attributes("fill")).toBe("var(--ui-primary)");
  expect(rects[4]?.attributes("fill-opacity")).toBe("1");
  expect(rects[0]?.attributes("fill")).toBe("var(--ui-primary)");
  expect(rects[0]?.attributes("fill-opacity")).toBe("0.3");
  expect(rects[5]?.attributes("fill-opacity")).toBe("0.75");
  expect(rects[1]?.attributes("fill")).toBe("var(--ui-bg-accented)");
  expect(rects[2]?.attributes("fill")).toBe("var(--ui-bg-elevated)");
  expect(rects[6]?.attributes("fill")).toBe("var(--ui-bg-elevated)");
  expect(rects[4]?.attributes("x")).toBe("16");
  expect(rects[4]?.attributes("y")).toBe("16");
  expect(rects[4]?.find("title").text()).toBe(
    "Chunk 0, 0 · slime chunk · 256 covered blocks",
  );
  expect(rects[1]?.find("title").text()).toBe(
    "Chunk 0, -1 · not a slime chunk · 100 covered blocks",
  );
});

test("reserves a label margin and names the map after its center", () => {
  const wrapper = mountMap({ map, coverage: circle, loading: false });
  const svg = wrapper.find("svg");

  expect(svg.attributes("viewBox")).toBe("-16 -16 64 64");
  expect(svg.attributes("aria-label")).toBe("Chunk map around 0, 0");
  expect(svg.attributes("role")).toBe("img");
  expect(wrapper.findAll("text").map((label) => label.text())).toEqual([
    "-1",
    "0",
    "1",
    "-1",
    "0",
    "1",
  ]);
});

test("draws the outer circle and center marker, plus the inner circle for rings", () => {
  const circleWrapper = mountMap({ map, coverage: circle, loading: false });
  const circleShapes = circleWrapper.findAll("circle");

  expect(circleShapes).toHaveLength(2);
  expect(circleShapes[0]?.attributes("r")).toBe("20");
  expect(circleShapes[0]?.attributes("cx")).toBe("16.5");
  expect(circleShapes[0]?.attributes("cy")).toBe("16.5");

  const ringWrapper = mountMap({ map, coverage: ring, loading: false });
  const ringShapes = ringWrapper.findAll("circle");

  expect(ringShapes).toHaveLength(3);
  expect(ringShapes[1]?.attributes("r")).toBe("8");
});

test("shows the legend with every cell kind", () => {
  const wrapper = mountMap({ map, coverage: circle, loading: false });
  const text = wrapper.text();

  expect(text).toContain("Slime chunk, fully covered");
  expect(text).toContain("Slime chunk, partially covered");
  expect(text).toContain("Covered, not a slime chunk");
  expect(text).toContain("Not covered");
  expect(text).toContain("Center and coverage boundary");
});

test("shows a skeleton while the first map loads and a hint before any selection", () => {
  const loading = mountMap({ map: null, coverage: null, loading: true });
  expect(loading.find("svg").exists()).toBe(false);
  expect(loading.find(".animate-pulse").exists()).toBe(true);

  const empty = mountMap({ map: null, coverage: null, loading: false });
  expect(empty.find("svg").exists()).toBe(false);
  expect(empty.find(".animate-pulse").exists()).toBe(false);
  expect(empty.text()).toContain("Select a result to see its chunks.");
});

test("keeps the current map visible but busy while another one loads", () => {
  const wrapper = mountMap({ map, coverage: circle, loading: true });
  const svg = wrapper.find("svg");

  expect(svg.exists()).toBe(true);
  expect(svg.attributes("aria-busy")).toBe("true");
  expect(svg.classes()).toContain("opacity-60");
});
