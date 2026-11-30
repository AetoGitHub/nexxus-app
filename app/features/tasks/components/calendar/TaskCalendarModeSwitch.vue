<script setup lang="ts">
import type { CalendarMode } from '~/features/tasks/types/task.types'

/** Segmentado «Semana | Mes» del calendario (maqueta UX-08). */
const model = defineModel<CalendarMode>({ required: true })

const { t } = useI18n()
const modes: CalendarMode[] = ['week', 'month']
</script>

<template>
  <div
    role="group"
    :aria-label="t('tasks.calendarWeek.modeLabel')"
    class="inline-flex h-9 shrink-0 rounded-[10px] border border-border-strong bg-card p-[3px]"
  >
    <button
      v-for="mode in modes"
      :key="mode"
      type="button"
      class="rounded-[7px] px-3 text-[13px] transition-colors"
      :class="model === mode
        ? 'bg-aeto-teal-light font-semibold text-aeto-teal-dark'
        : 'font-medium text-muted-foreground hover:text-foreground'"
      :aria-pressed="model === mode"
      @click="model = mode"
    >
      {{ t(mode === 'week' ? 'tasks.calendarWeek.modeWeek' : 'tasks.calendarWeek.modeMonth') }}
    </button>
  </div>
</template>
