<script setup lang="ts">
import { computed, reactive } from "vue";
import { formatInteger } from "../../i18n/format";
import { uiText } from "../../i18n/uiText";
import { LIMITS, type SearchRequest } from "../../platform/gateway";
import {
  COVERAGE_PRESETS,
  coverageForPreset,
  presetForCoverage,
  type CoveragePresetId,
} from "./coveragePresets";
import {
  createDefaultSearchForm,
  toSearchRequest,
  validateSearchForm,
} from "./searchForm";

const props = defineProps<{
  searching: boolean;
}>();

const emit = defineEmits<{
  submit: [request: SearchRequest];
}>();

const state = reactive(createDefaultSearchForm());

const coordinateFields = [
  { name: "minX", labelKey: "form.region.minX" },
  { name: "maxX", labelKey: "form.region.maxX" },
  { name: "minZ", labelKey: "form.region.minZ" },
  { name: "maxZ", labelKey: "form.region.maxZ" },
] as const;

const presetItems = computed(() =>
  COVERAGE_PRESETS.map((preset) => ({
    label: uiText(preset.labelKey),
    value: preset.id,
  })),
);

const presetDescription = computed(() => {
  const preset = COVERAGE_PRESETS.find((entry) => entry.id === state.preset);
  return preset === undefined ? "" : uiText(preset.descriptionKey);
});

// Whole blocks only, without grouping separators, so coordinates read the
// same way they do in the game.
const integerFormat: Intl.NumberFormatOptions = {
  useGrouping: false,
  maximumFractionDigits: 0,
};

// 44px tall controls stay comfortable to tap on phones.
const inputUi = { base: "min-h-11" };

function applyPreset(id: CoveragePresetId) {
  const coverage = coverageForPreset(id);
  if (coverage !== null) {
    state.innerRadius = coverage.innerRadius;
    state.outerRadius = coverage.outerRadius;
  }
}

function syncPresetToRadii() {
  state.preset = presetForCoverage({
    innerRadius: state.innerRadius,
    outerRadius: state.outerRadius,
  });
}

function submit() {
  if (props.searching) {
    return;
  }
  emit("submit", toSearchRequest(state));
}
</script>

<template>
  <UCard :ui="{ body: 'p-4 sm:p-5' }">
    <template #header>
      <h2 class="text-base font-semibold text-highlighted">
        {{ uiText("form.title") }}
      </h2>
      <p class="mt-1 text-sm text-muted">
        {{ uiText("form.description") }}
      </p>
    </template>

    <UForm
      class="grid gap-4"
      :state="state"
      :validate="validateSearchForm"
      @submit="submit"
    >
      <UFormField
        :description="uiText('form.seed.description')"
        :label="uiText('form.seed.label')"
        name="seed"
        required
        size="lg"
      >
        <UInput
          v-model="state.seed"
          autocapitalize="off"
          autocomplete="off"
          autocorrect="off"
          class="w-full"
          enterkeyhint="search"
          :placeholder="uiText('form.seed.placeholder')"
          spellcheck="false"
          :ui="inputUi"
        />
      </UFormField>

      <fieldset class="grid min-w-0 gap-3">
        <legend class="mb-1 text-sm font-medium text-default">
          {{ uiText("form.region.legend") }}
        </legend>
        <p class="text-sm text-muted">
          {{ uiText("form.region.description") }}
        </p>
        <div class="grid grid-cols-2 gap-3">
          <UFormField
            v-for="field in coordinateFields"
            :key="field.name"
            :label="uiText(field.labelKey)"
            :name="field.name"
            size="lg"
          >
            <UInputNumber
              v-model="state[field.name]"
              class="w-full"
              :decrement="false"
              :format-options="integerFormat"
              :increment="false"
              :ui="inputUi"
            />
          </UFormField>
        </div>
      </fieldset>

      <fieldset class="grid min-w-0 gap-3">
        <legend class="mb-1 text-sm font-medium text-default">
          {{ uiText("form.coverage.legend") }}
        </legend>
        <p class="text-sm text-muted">
          {{ uiText("form.coverage.description") }}
        </p>
        <URadioGroup
          v-model="state.preset"
          :items="presetItems"
          :legend="uiText('form.coverage.presetLegend')"
          name="preset"
          orientation="vertical"
          size="lg"
          :ui="{ legend: 'sr-only' }"
          variant="table"
          @update:model-value="applyPreset"
        />
        <p class="text-sm text-muted">
          {{ presetDescription }}
        </p>
        <div class="grid grid-cols-2 gap-3">
          <UFormField
            :label="uiText('form.coverage.innerRadius')"
            name="innerRadius"
            size="lg"
          >
            <UInputNumber
              v-model="state.innerRadius"
              class="w-full"
              :format-options="integerFormat"
              :max="LIMITS.maxOuterRadius"
              :min="0"
              :ui="inputUi"
              @update:model-value="syncPresetToRadii"
            />
          </UFormField>
          <UFormField
            :label="uiText('form.coverage.outerRadius')"
            name="outerRadius"
            size="lg"
          >
            <UInputNumber
              v-model="state.outerRadius"
              class="w-full"
              :format-options="integerFormat"
              :max="LIMITS.maxOuterRadius"
              :min="1"
              :ui="inputUi"
              @update:model-value="syncPresetToRadii"
            />
          </UFormField>
        </div>
      </fieldset>

      <UFormField
        :description="
          uiText('form.limit.description', {
            max: formatInteger(LIMITS.maxResultLimit),
          })
        "
        :label="uiText('form.limit.label')"
        name="limit"
        size="lg"
      >
        <UInputNumber
          v-model="state.limit"
          class="w-full"
          :format-options="integerFormat"
          :max="LIMITS.maxResultLimit"
          :min="1"
          :ui="inputUi"
        />
      </UFormField>

      <UButton
        block
        class="min-h-11"
        icon="i-lucide-search"
        :label="searching ? uiText('form.submitting') : uiText('form.submit')"
        :loading="searching"
        size="lg"
        type="submit"
      />
    </UForm>
  </UCard>
</template>
