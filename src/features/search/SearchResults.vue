<script setup lang="ts">
import { computed } from "vue";
import { formatInteger, formatPercent } from "../../i18n/format";
import { appErrorMessage, uiText } from "../../i18n/uiText";
import type { AppError, SearchResponse } from "../../platform/gateway";
import type { SearchStatus } from "./useSearch";

const props = defineProps<{
  response: SearchResponse | null;
  status: SearchStatus;
  error: AppError | null;
  selectedIndex: number | null;
}>();

const emit = defineEmits<{
  select: [index: number];
}>();

const columns = [
  { key: "rank", labelKey: "results.columns.rank" },
  { key: "x", labelKey: "results.columns.x" },
  { key: "z", labelKey: "results.columns.z" },
  { key: "coveredBlocks", labelKey: "results.columns.coveredBlocks" },
  { key: "fullChunks", labelKey: "results.columns.fullChunks" },
  { key: "partialChunks", labelKey: "results.columns.partialChunks" },
] as const;

const summary = computed(() => {
  const response = props.response;
  if (response === null) {
    return null;
  }
  const { seed, coverage, stats } = response;
  return {
    seed:
      seed.source === "text"
        ? uiText("results.summary.seedText", {
            input: seed.input,
            value: seed.value,
          })
        : uiText("results.summary.seedNumeric", { value: seed.value }),
    coverage: uiText("results.summary.coverage", {
      inner: formatInteger(coverage.innerRadius),
      outer: formatInteger(coverage.outerRadius),
      blocks: formatInteger(coverage.blockCount),
    }),
    stats: uiText("results.summary.stats", {
      positions: formatInteger(stats.positionsEvaluated),
      ms: formatInteger(stats.elapsedMs),
    }),
  };
});

function coveredShare(coveredBlocks: number) {
  const total = props.response?.coverage.blockCount ?? 0;
  return total > 0
    ? uiText("results.coveredShare", {
        percent: formatPercent(coveredBlocks / total),
      })
    : "";
}

function select(index: number) {
  emit("select", index);
}
</script>

<template>
  <UCard :ui="{ body: 'p-4 sm:p-5', footer: 'py-3 sm:py-3' }">
    <template #header>
      <h2 class="text-base font-semibold text-highlighted">
        {{ uiText("results.title") }}
      </h2>
      <p class="mt-1 text-sm text-muted">
        {{ uiText("results.description") }}
      </p>
    </template>

    <UAlert
      v-if="status === 'failed' && error !== null"
      color="error"
      :description="appErrorMessage(error)"
      icon="i-lucide-circle-alert"
      role="alert"
      :title="uiText('results.errorTitle')"
      variant="subtle"
    />

    <p
      v-else-if="status === 'searching'"
      aria-live="polite"
      class="flex items-center gap-2 text-sm text-muted"
    >
      <UIcon
        aria-hidden="true"
        class="size-4 shrink-0 animate-spin"
        name="i-lucide-loader-circle"
      />
      <span>{{ uiText("results.searching") }}</span>
    </p>

    <p
      v-else-if="response === null || summary === null"
      class="text-sm text-muted"
    >
      {{ uiText("results.empty") }}
    </p>

    <div v-else class="grid gap-4">
      <div class="grid gap-1 text-sm">
        <p class="font-medium break-all text-highlighted">{{ summary.seed }}</p>
        <p class="text-muted">{{ summary.coverage }}</p>
        <p class="text-muted">{{ summary.stats }}</p>
      </div>

      <p v-if="response.results.length === 0" class="text-sm text-muted">
        {{ uiText("results.none") }}
      </p>

      <div v-else class="grid gap-2">
        <div class="-mx-4 overflow-x-auto sm:-mx-5">
          <table
            :aria-label="uiText('results.tableLabel')"
            class="w-full text-sm whitespace-nowrap"
          >
            <thead>
              <tr class="text-xs tracking-wide text-muted uppercase">
                <th
                  v-for="column in columns"
                  :key="column.key"
                  class="px-3 py-2 text-right font-medium first:ps-4 last:pe-4 sm:first:ps-5 sm:last:pe-5"
                  scope="col"
                >
                  {{ uiText(column.labelKey) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(result, index) in response.results"
                :key="index"
                :aria-selected="index === selectedIndex"
                class="cursor-pointer border-t border-default transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
                :class="
                  index === selectedIndex
                    ? 'bg-primary/10 text-highlighted'
                    : 'hover:bg-elevated/60'
                "
                tabindex="0"
                @click="select(index)"
                @keydown.enter.prevent="select(index)"
                @keydown.space.prevent="select(index)"
              >
                <td class="px-3 py-2.5 ps-4 text-right tabular-nums sm:ps-5">
                  {{ formatInteger(index + 1) }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums">
                  {{ formatInteger(result.x) }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums">
                  {{ formatInteger(result.z) }}
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums">
                  <span class="font-medium">
                    {{ formatInteger(result.coveredBlocks) }}
                  </span>
                  <span class="block text-xs text-muted">
                    {{ coveredShare(result.coveredBlocks) }}
                  </span>
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums">
                  {{ formatInteger(result.fullChunks) }}
                </td>
                <td class="px-3 py-2.5 pe-4 text-right tabular-nums sm:pe-5">
                  {{ formatInteger(result.partialChunks) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="text-xs text-muted">
          {{ uiText("results.selectHint") }}
        </p>
      </div>
    </div>

    <template #footer>
      <p class="text-xs text-muted">
        {{ uiText("app.disclaimer") }}
      </p>
    </template>
  </UCard>
</template>
