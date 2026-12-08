<script setup lang="ts">
import CeoReportPage from '~/features/ceo-report/components/shared/CeoReportPage.vue'
import type { CeoCategory, CeoReport } from '~/features/ceo-report/types/ceo-report.types'
import { RATING_HEX } from '~/features/ceo-report/utils/ceo-report.util'

defineProps<{
  report: CeoReport
  pageNumber: number
  items: CeoCategory[]
  intro: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <CeoReportPage
    :page-number="pageNumber"
    :period-label="report.meta.periodLabel"
  >
    <div class="cr-page__body">
      <div class="cr-eyebrow">
        {{ t('ceoReport.categories.eyebrow') }}
      </div>
      <h2 class="cr-title">
        {{ intro ? t('ceoReport.categories.title') : t('ceoReport.categories.continued') }}
      </h2>
      <div class="cr-title-rule" />
      <hr class="cr-hr">
      <p
        v-if="intro && report.categories.intro"
        class="cr-lead"
      >
        {{ report.categories.intro }}
      </p>

      <div style="margin-top: 14px">
        <div
          v-for="cat in items"
          :key="cat.name"
          class="cr-cat"
          :class="{ 'cr-cat--compact': !cat.reason }"
        >
          <div>
            <div class="cr-cat__name">
              {{ cat.name }}
            </div>
            <span
              v-for="team in cat.teams ?? []"
              :key="team"
              class="cr-chip"
            >{{ team }}</span>
          </div>

          <div>
            <div
              class="cr-cat__pct"
              :class="`cr-c-${cat.rating}`"
            >
              {{ cat.completion }}%
            </div>
            <div class="cr-bar cr-cat__bar">
              <span :style="{ width: `${cat.completion}%`, background: RATING_HEX[cat.rating] }" />
            </div>
          </div>

          <!-- Tareas: total, hechas y las que faltan. Misma altura que la columna del % (la fila no crece). -->
          <div class="cr-cat__tasks">
            <div class="cr-cat__tasks-total">
              {{ cat.tasks }} <small>{{ t('ceoReport.categories.tasks', cat.tasks) }}</small>
            </div>
            <div class="cr-cat__tasks-split">
              <span class="cr-cat__tasks-pill cr-cat__tasks-pill--done">
                <b>{{ cat.completed }}</b> {{ t('ceoReport.categories.done') }}
              </span>
              <span
                class="cr-cat__tasks-pill"
                :class="cat.tasks - cat.completed > 0 ? 'cr-cat__tasks-pill--left' : 'cr-cat__tasks-pill--none'"
              >
                <b>{{ cat.tasks - cat.completed }}</b> {{ t('ceoReport.categories.left') }}
              </span>
            </div>
          </div>

          <div>
            <div
              v-if="cat.overdue != null"
              class="cr-cat__over"
              :class="`cr-tint--${cat.rating}`"
            >
              <b :class="`cr-c-${cat.rating}`">{{ cat.overdue }}</b>
              <span :class="`cr-c-${cat.rating}`">{{ t('ceoReport.categories.overdue') }}</span>
            </div>
            <div
              class="cr-cat__avg"
              :class="`cr-c-${cat.rating}`"
              :style="{ marginTop: cat.overdue != null ? '5px' : '0', textAlign: 'center' }"
            >
              {{ cat.avgResolution }} <small>{{ t('ceoReport.categories.avg') }}</small>
            </div>
          </div>

          <div
            v-if="cat.reason"
            class="cr-tint"
            :class="`cr-tint--${cat.rating}`"
          >
            <div
              class="cr-tint__title"
              :style="{ color: RATING_HEX[cat.rating] }"
            >
              {{ cat.reasonTitle }}
            </div>
            <div class="cr-tint__text">
              {{ cat.reason }}
            </div>
          </div>
        </div>
      </div>

      <div
        v-for="alert in report.categories.alerts ?? []"
        :key="alert.text"
        class="cr-alert"
        :class="`cr-alert--${alert.tone}`"
      >
        <UIcon
          :name="alert.tone === 'bad' ? 'i-lucide-triangle-alert' : 'i-lucide-check'"
          class="cr-alert__icon"
        />
        {{ alert.text }}
      </div>
    </div>
  </CeoReportPage>
</template>
