<script setup lang="ts">
import TaskWeekCalendar from '~/features/tasks/components/shared/TaskWeekCalendar.vue'

/**
 * Fecha límite del modal «Nueva tarea» (maqueta UX-01): atajos Hoy · Mañana · próximo viernes · Otra (calendario) y,
 * debajo, la fecha elegida completa. Trabaja en días de CDMX (YYYY-MM-DD), igual que `TaskDatePicker`.
 */
const model = defineModel<string>({ default: '' })

const props = defineProps<{
  /** Primer día permitido (YYYY-MM-DD); por defecto hoy en CDMX. */
  min?: string
  invalid?: boolean
}>()

const { t, locale } = useI18n()
const calendarOpen = ref(false)

const today = computed(() => props.min ?? businessToday())
const tomorrow = computed(() => addDaysToDayKey(today.value, 1))

/** Próximo viernes después de mañana (si mañana ya es viernes o fin de semana, el de la semana siguiente). */
const nextFriday = computed(() => {
  const weekday = new Date(`${tomorrow.value}T00:00:00Z`).getUTCDay()
  const daysToFriday = ((5 - weekday + 7) % 7) || 7
  return addDaysToDayKey(tomorrow.value, daysToFriday)
})

function format(day: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))
}

/** «Vie 27 nov»: día corto con mayúscula inicial. */
function shortLabel(day: string) {
  const label = format(day, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', '')
  return label.charAt(0).toUpperCase() + label.slice(1)
}

const quickOptions = computed(() => [
  { value: today.value, label: t('tasks.form.dueQuick.today') },
  { value: tomorrow.value, label: t('tasks.form.dueQuick.tomorrow') },
  { value: nextFriday.value, label: shortLabel(nextFriday.value) },
])

const isOther = computed(() => !!model.value && !quickOptions.value.some(option => option.value === model.value))

const fullLabel = computed(() => {
  if (!model.value) {
    return t('tasks.form.datePlaceholder')
  }
  const label = format(model.value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    .replace(/\./g, '')
    .replace(/,/g, '')
  return label.charAt(0).toUpperCase() + label.slice(1)
})

function onPick(day: string | null) {
  if (day) {
    model.value = day
  }
  calendarOpen.value = false
}

const chipBase = 'inline-flex h-8 pointer-coarse:h-9 items-center gap-1.5 rounded-md border px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
const chipOn = 'border-primary bg-aeto-teal-light font-semibold text-aeto-teal-dark'
const chipOff = 'border-border-strong text-foreground hover:bg-muted'
</script>

<template>
  <div class="flex flex-col gap-1">
    <div
      role="radiogroup"
      :aria-label="t('tasks.form.dueDate')"
      class="flex flex-wrap gap-1.5"
    >
      <button
        v-for="option in quickOptions"
        :key="option.label"
        type="button"
        role="radio"
        :aria-checked="model === option.value"
        :class="[chipBase, model === option.value ? chipOn : chipOff]"
        @click="model = option.value"
      >
        {{ option.label }}
      </button>

      <UPopover v-model:open="calendarOpen">
        <button
          type="button"
          role="radio"
          :aria-checked="isOther"
          :class="[chipBase, isOther ? chipOn : chipOff]"
        >
          <UIcon
            name="i-lucide-calendar"
            class="size-4 shrink-0"
            :class="isOther ? '' : 'text-muted-foreground'"
          />
          {{ isOther ? shortLabel(model) : t('tasks.form.dueQuick.other') }}
        </button>

        <template #content>
          <TaskWeekCalendar
            :model-value="model || null"
            :min="today"
            class="p-2"
            @pick="onPick"
          />
        </template>
      </UPopover>
    </div>
    <span
      class="font-mono text-xs leading-4"
      :class="invalid && !model ? 'text-danger' : 'text-muted-foreground'"
    >{{ fullLabel }}</span>
  </div>
</template>
