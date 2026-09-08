<script setup lang="ts">
import { en as englishLocale, zh_cn as chineseLocale } from "@nuxt/ui/locale";
import { computed } from "vue";
import { locale, setLocale, uiText } from "./i18n/uiText";
import { detectHostKind } from "./platform/appGateway";

const componentLocale = computed(() =>
  locale.value === "zh-CN" ? chineseLocale : englishLocale,
);

const isPreview = detectHostKind() === "preview";

function toggleLocale() {
  setLocale(locale.value === "zh-CN" ? "en" : "zh-CN");
}
</script>

<template>
  <UApp :locale="componentLocale">
    <div class="min-h-dvh bg-muted app-safe-area text-default">
      <div
        class="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 2xl:max-w-[100rem]"
      >
        <header
          class="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2"
        >
          <div class="min-w-0">
            <h1 class="text-lg font-semibold tracking-tight text-highlighted">
              {{ uiText("app.name") }}
            </h1>
            <p class="text-sm text-muted">
              {{ uiText("app.tagline") }}
            </p>
          </div>

          <div class="flex shrink-0 items-center gap-2">
            <UBadge
              v-if="isPreview"
              color="warning"
              icon="i-lucide-flask-conical"
              :label="uiText('app.previewData')"
              :title="uiText('app.previewData.description')"
              variant="subtle"
            />
            <UButton
              :aria-label="uiText('locale.switchDescription')"
              color="neutral"
              icon="i-lucide-languages"
              :label="uiText('locale.switchLabel')"
              size="sm"
              :title="uiText('locale.switchDescription')"
              variant="ghost"
              @click="toggleLocale"
            />
          </div>
        </header>

        <main class="min-w-0">
          <RouterView />
        </main>
      </div>
    </div>
  </UApp>
</template>
