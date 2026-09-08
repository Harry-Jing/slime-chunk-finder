<script setup lang="ts">
import { computed } from "vue";
import { formatInteger } from "../../i18n/format";
import { uiText, type UiStaticMessageKey } from "../../i18n/uiText";
import {
  CHUNK_SIZE,
  type ChunkMap,
  type Coverage,
} from "../../platform/gateway";
import {
  axisLabels,
  CELL_FILLS,
  chunkCellViews,
  mapCenter,
  MIN_PARTIAL_OPACITY,
  DENSE_LABEL_THRESHOLD,
  type CellKind,
  type ChunkCellView,
} from "./chunkMapView";

const props = defineProps<{
  map: ChunkMap | null;
  coverage: Coverage | null;
  loading: boolean;
}>();

// One chunk of space along the top and left edges holds the axis labels.
const LABEL_MARGIN = CHUNK_SIZE;
const MARKER_STROKE = "var(--ui-text-highlighted)";

const cells = computed(() => (props.map ? chunkCellViews(props.map) : []));

const columnLabels = computed(() =>
  props.map ? axisLabels(props.map.originChunkX, props.map.width) : [],
);

const rowLabels = computed(() =>
  props.map ? axisLabels(props.map.originChunkZ, props.map.height) : [],
);

// Large maps render each chunk small, so their sparser labels are drawn bigger.
const labelFontSize = computed(() =>
  props.map && props.map.width > DENSE_LABEL_THRESHOLD ? 9 : 6,
);

const viewBox = computed(() => {
  const map = props.map;
  if (!map) {
    return "0 0 1 1";
  }
  const width = map.width * CHUNK_SIZE + LABEL_MARGIN;
  const height = map.height * CHUNK_SIZE + LABEL_MARGIN;
  return `${String(-LABEL_MARGIN)} ${String(-LABEL_MARGIN)} ${String(width)} ${String(height)}`;
});

const center = computed(() => (props.map ? mapCenter(props.map) : null));

const ariaLabel = computed(() =>
  props.map
    ? uiText("map.ariaLabel", {
        x: formatInteger(props.map.centerX),
        z: formatInteger(props.map.centerZ),
      })
    : "",
);

function cellTitle(view: ChunkCellView) {
  return uiText("map.cellTitle", {
    chunkX: formatInteger(view.chunkX),
    chunkZ: formatInteger(view.chunkZ),
    slime: uiText(view.cell.slime ? "map.slimeYes" : "map.slimeNo"),
    coveredBlocks: formatInteger(view.cell.coveredBlocks),
  });
}

const legend: readonly Readonly<{
  kind: CellKind;
  labelKey: UiStaticMessageKey;
  opacity: number;
}>[] = [
  { kind: "slimeFull", labelKey: "map.legend.slimeFull", opacity: 1 },
  {
    kind: "slimePartial",
    labelKey: "map.legend.slimePartial",
    opacity: (1 + MIN_PARTIAL_OPACITY) / 2,
  },
  { kind: "coveredOther", labelKey: "map.legend.coveredOther", opacity: 1 },
  { kind: "uncovered", labelKey: "map.legend.uncovered", opacity: 1 },
];
</script>

<template>
  <div class="grid gap-3">
    <USkeleton
      v-if="loading && map === null"
      class="mx-auto aspect-square w-full max-w-[70dvh]"
    />

    <p v-else-if="map === null" class="text-sm text-muted">
      {{ uiText("map.empty") }}
    </p>

    <svg
      v-else
      :aria-busy="loading"
      :aria-label="ariaLabel"
      class="mx-auto block h-auto max-h-[70dvh] w-full transition-opacity"
      :class="loading ? 'opacity-60' : ''"
      role="img"
      :viewBox="viewBox"
    >
      <g
        shape-rendering="crispEdges"
        stroke="var(--ui-border-muted)"
        stroke-width="0.5"
      >
        <rect
          v-for="view in cells"
          :key="view.key"
          :fill="view.fill"
          :fill-opacity="view.opacity"
          :height="CHUNK_SIZE"
          :width="CHUNK_SIZE"
          :x="view.x"
          :y="view.y"
        >
          <title>{{ cellTitle(view) }}</title>
        </rect>
      </g>

      <g
        fill="var(--ui-text-muted)"
        :font-size="labelFontSize"
        font-family="inherit"
      >
        <text
          v-for="label in columnLabels"
          :key="`column-${String(label.index)}`"
          text-anchor="middle"
          :x="label.index * CHUNK_SIZE + CHUNK_SIZE / 2"
          :y="-LABEL_MARGIN / 4"
        >
          {{ label.chunk }}
        </text>
        <text
          v-for="label in rowLabels"
          :key="`row-${String(label.index)}`"
          dominant-baseline="central"
          text-anchor="end"
          :x="-LABEL_MARGIN / 4"
          :y="label.index * CHUNK_SIZE + CHUNK_SIZE / 2"
        >
          {{ label.chunk }}
        </text>
      </g>

      <g
        v-if="center !== null && coverage !== null"
        fill="none"
        :stroke="MARKER_STROKE"
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      >
        <circle
          :cx="center.x"
          :cy="center.y"
          :r="coverage.outerRadius"
          vector-effect="non-scaling-stroke"
        />
        <circle
          v-if="coverage.innerRadius > 0"
          :cx="center.x"
          :cy="center.y"
          :r="coverage.innerRadius"
          stroke-dasharray="4 3"
          vector-effect="non-scaling-stroke"
        />
        <circle
          :cx="center.x"
          :cy="center.y"
          :fill="MARKER_STROKE"
          :r="CHUNK_SIZE / 6"
          stroke="none"
        />
      </g>
    </svg>

    <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <li
        v-for="entry in legend"
        :key="entry.kind"
        class="flex items-center gap-1.5"
      >
        <span
          aria-hidden="true"
          class="inline-block size-3 shrink-0 rounded-xs border border-muted"
          :style="{
            backgroundColor: CELL_FILLS[entry.kind],
            opacity: entry.opacity,
          }"
        />
        <span>{{ uiText(entry.labelKey) }}</span>
      </li>
      <li class="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          class="inline-block size-3 shrink-0 rounded-full border-2"
          :style="{ borderColor: MARKER_STROKE }"
        />
        <span>{{ uiText("map.legend.center") }}</span>
      </li>
    </ul>
  </div>
</template>
