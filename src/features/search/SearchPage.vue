<script setup lang="ts">
import { computed } from "vue";
import ChunkMap from "./ChunkMap.vue";
import SearchForm from "./SearchForm.vue";
import SearchResults from "./SearchResults.vue";
import { appErrorMessage, uiText } from "../../i18n/uiText";
import type { SearchRequest } from "../../platform/gateway";
import { useSearch } from "./useSearch";

const {
  status,
  response,
  error,
  selectedIndex,
  chunkMap,
  chunkMapStatus,
  chunkMapError,
  search,
  select,
} = useSearch();

const coverage = computed(() => response.value?.coverage ?? null);

function runSearch(request: SearchRequest) {
  void search(request);
}

function selectResult(index: number) {
  void select(index);
}
</script>

<template>
  <div class="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
    <SearchForm
      class="lg:tall:sticky lg:tall:top-5 lg:tall:max-h-[calc(100dvh-2.5rem)] lg:tall:overflow-y-auto"
      :searching="status === 'searching'"
      @submit="runSearch"
    />

    <div
      class="grid min-w-0 gap-5 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] 2xl:items-start"
    >
      <SearchResults
        :error="error"
        :response="response"
        :selected-index="selectedIndex"
        :status="status"
        @select="selectResult"
      />

      <UCard class="2xl:sticky 2xl:top-5" :ui="{ body: 'p-4 sm:p-5' }">
        <template #header>
          <h2 class="text-base font-semibold text-highlighted">
            {{ uiText("map.title") }}
          </h2>
          <p class="mt-1 text-sm text-muted">
            {{ uiText("map.description") }}
          </p>
        </template>

        <UAlert
          v-if="chunkMapStatus === 'failed' && chunkMapError !== null"
          class="mb-4"
          color="error"
          :description="appErrorMessage(chunkMapError)"
          icon="i-lucide-circle-alert"
          role="alert"
          :title="uiText('map.errorTitle')"
          variant="subtle"
        />

        <ChunkMap
          :coverage="coverage"
          :loading="chunkMapStatus === 'loading'"
          :map="chunkMap"
        />
      </UCard>
    </div>
  </div>
</template>
