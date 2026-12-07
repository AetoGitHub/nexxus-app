<script setup lang="ts">
import { parseDate } from '@internationalized/date'
import type { KanbanCompleteDateRange, KanbanCompleteFilterMode } from '~/features/tasks/composables/kanban/useKanbanCompleteDateFilter'

const mode = defineModel<KanbanCompleteFilterMode>('mode', { required: true })
const range = defineModel<KanbanCompleteDateRange | null>('range', { required: true })

const props = withDefaults(
  defineProps<{
    /** Llave i18n con los tooltips `week`, `range` y `all` (Completado o Pendiente). */
    labelsKey?: string
  }>(),
  { labelsKey: 'tasks.kanban.completeFilter' },
)

const { t, locale } = useI18n()
/** Tooltip de cada botón según la columna (Completado o Pendiente). */
const label = (key: 'week' | 'range' | 'all') => t(`${props.labelsKey}.${key}`)
const popoverOpen = ref(false)

const calendarValue = computed({
  get: () => range.value ?? undefined,
  set: (value) => {
    if (!value?.start || !value?.end) {
      return
    }
    range.value = { start: value.start, end: value.end }
    mode.value = 'range'
    popoverOpen.value = false
  },
})

const formatter = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', timeZone: 'UTC' }))

const rangeLabel = computed(() => {
  if (!range.value) {
    return null
  }
  const start = formatter.value.format(new Date(`${range.value.start.toString()}T00:00:00Z`))
  const end = formatter.value.format(new Date(`${range.value.end.toString()}T00:00:00Z`))
  return `${start} – ${end}`
})

const rangeTooltip = computed(() => rangeLabel.value ?? label('range'))

/** Rango inicial del calendario si el usuario nunca ha elegido uno: hoy (hora local). */
function openRangePicker() {
  if (!range.value) {
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const todayDate = parseDate(iso)
    range.value = { start: todayDate, end: todayDate }
  }
  popoverOpen.value = true
}
</script>

<template>
  <div class="flex items-center gap-1 shrink-0">
    <UTooltip :text="label('week')">
      <UButton
        icon="i-lucide-calendar-days"
        size="xs"
        square
        :color="mode === 'week' ? 'primary' : 'neutral'"
        :variant="mode === 'week' ? 'solid' : 'ghost'"
        :aria-label="label('week')"
        @click="mode = 'week'"
      />
    </UTooltip>

    <UPopover v-model:open="popoverOpen">
      <UTooltip :text="rangeTooltip">
        <UButton
          icon="i-lucide-calendar-range"
          size="xs"
          square
          :color="mode === 'range' ? 'primary' : 'neutral'"
          :variant="mode === 'range' ? 'solid' : 'ghost'"
          :aria-label="rangeTooltip"
          @click="openRangePicker"
        />
      </UTooltip>

      <template #content>
        <UCalendar
          v-model="calendarValue"
          range
          class="p-2"
        />
      </template>
    </UPopover>

    <UTooltip :text="label('all')">
      <UButton
        icon="i-lucide-list-checks"
        size="xs"
        square
        :color="mode === 'all' ? 'primary' : 'neutral'"
        :variant="mode === 'all' ? 'solid' : 'ghost'"
        :aria-label="label('all')"
        @click="mode = 'all'"
      />
    </UTooltip>
  </div>
</template>
