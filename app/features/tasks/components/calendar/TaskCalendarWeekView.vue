<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import TaskCalendarModeSwitch from '~/features/tasks/components/calendar/TaskCalendarModeSwitch.vue'
import { useCalendarWeekTasks } from '~/features/tasks/composables/calendar/useCalendarWeekTasks'
import type { CalendarMode, CalendarShowBy, Task, TaskListFilters } from '~/features/tasks/types/task.types'
import { taskBarColor, taskStatusMeta } from '~/features/tasks/utils/task-format.util'

/**
 * Calendario · vista «Semana» (maqueta UX-08, la principal): los 7 días de la semana (lunes a domingo) con las tareas
 * que caen en cada uno por fecha límite o por fecha de inicio. En el teléfono los días van en lista.
 */
const props = defineProps<{
  filters: TaskListFilters
  /** Lunes de la semana visible (YYYY-MM-DD, día CDMX). */
  weekStart: string
  showBy: CalendarShowBy
  mode: CalendarMode
}>()

const emit = defineEmits<{
  'select': [taskId: number]
  'update:weekStart': [dayKey: string]
  'update:showBy': [value: CalendarShowBy]
  'update:mode': [value: CalendarMode]
}>()

const { t, locale } = useI18n()

const tasksQuery = useCalendarWeekTasks(() => props.weekStart, () => props.filters, () => props.showBy)

const today = computed(() => businessToday())

/** Los 7 días (YYYY-MM-DD) de la semana. */
const dayKeys = computed(() => Array.from({ length: 7 }, (_, index) => addDaysToDayKey(props.weekStart, index)))

function utcDate(dayKey: string) {
  return new Date(`${dayKey}T00:00:00Z`)
}

function format(dayKey: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' }).format(utcDate(dayKey)).replace(/\./g, '')
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** «16 – 22 nov 2026» (o «30 nov – 6 dic 2026» si cruza de mes). */
const rangeTitle = computed(() => {
  const start = props.weekStart
  const end = addDaysToDayKey(start, 6)
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .formatRange(utcDate(start), utcDate(end))
    .replace(/\./g, '')
})

/** Día en que cae la tarea según «Mostrar por». */
function dayOf(task: Task): string | null {
  return props.showBy === 'limit' ? limitDayOf(task) : businessDayKey(task.start_date)
}

function isOverdue(task: Task) {
  const day = limitDayOf(task)
  return task.status !== 'complete' && day != null && day < today.value
}

const STATUS_ORDER: Record<string, number> = { rejected: 0, wip: 1, in_review: 2, pending: 3, reopened: 3, complete: 5 }

/** Tareas de cada día: vencidas primero, luego por estatus y nombre. */
const days = computed(() => {
  const tasks = tasksQuery.data.value ?? []
  return dayKeys.value.map((dayKey) => {
    const items = tasks
      .filter(task => dayOf(task) === dayKey)
      .sort((a, b) =>
        Number(isOverdue(b)) - Number(isOverdue(a))
        || (STATUS_ORDER[a.status] ?? 4) - (STATUS_ORDER[b.status] ?? 4)
        || a.short_description.localeCompare(b.short_description),
      )
    return {
      key: dayKey,
      name: capitalize(format(dayKey, { weekday: 'short' })),
      number: format(dayKey, { day: 'numeric' }),
      isToday: dayKey === today.value,
      items,
    }
  })
})

const totalCount = computed(() => days.value.reduce((sum, day) => sum + day.items.length, 0))

/** Punto y texto de estado de cada tarjeta (vencida manda sobre el estatus). */
function statusDot(task: Task) {
  if (isOverdue(task)) {
    return { class: 'bg-danger', label: t('tasks.calendarWeek.overdue') }
  }
  const color: Record<string, string> = {
    wip: 'bg-aeto-teal',
    pending: 'bg-[#ffb020]',
    reopened: 'bg-[#ffb020]',
    in_review: 'bg-[#f97316]',
    rejected: 'bg-danger',
    complete: 'bg-[#4c6ef5]',
  }
  return { class: color[task.status] ?? 'bg-muted-foreground', label: t(taskStatusMeta(task.status).labelKey) }
}

function goWeek(offset: number) {
  emit('update:weekStart', addDaysToDayKey(props.weekStart, offset * 7))
}

function goToday() {
  emit('update:weekStart', today.value)
}

const isCurrentWeek = computed(() => dayKeys.value.includes(today.value))

const showByItems = computed<DropdownMenuItem[][]>(() => [[
  {
    label: t('tasks.calendarWeek.showByLimit'),
    icon: props.showBy === 'limit' ? 'i-lucide-check' : undefined,
    onSelect: () => emit('update:showBy', 'limit'),
  },
  {
    label: t('tasks.calendarWeek.showByStart'),
    icon: props.showBy === 'start' ? 'i-lucide-check' : undefined,
    onSelect: () => emit('update:showBy', 'start'),
  },
]])

const legend = computed(() => [
  { class: 'bg-danger', label: t('tasks.calendarWeek.overdue') },
  { class: 'bg-aeto-teal', label: t(taskStatusMeta('wip').labelKey) },
  { class: 'bg-[#ffb020]', label: t(taskStatusMeta('pending').labelKey) },
  { class: 'bg-[#f97316]', label: t(taskStatusMeta('in_review').labelKey) },
])
</script>

<template>
  <div class="flex min-h-0 flex-col gap-3">
    <!-- Barra: ‹ Hoy › · rango · Mostrar por · Semana | Mes -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="mr-1 flex items-center gap-1">
        <button
          type="button"
          class="grid size-9 place-items-center rounded-[10px] border border-border-strong bg-card text-foreground transition-colors hover:bg-muted"
          :aria-label="t('tasks.calendarWeek.prev')"
          :title="t('tasks.calendarWeek.prev')"
          @click="goWeek(-1)"
        >
          <UIcon name="i-lucide-chevron-left" class="size-[18px]" />
        </button>
        <button
          type="button"
          class="h-9 rounded-[10px] border border-border-strong bg-card px-3 text-[13px] font-medium transition-colors hover:bg-muted"
          :class="isCurrentWeek ? 'text-muted-foreground' : 'text-foreground'"
          @click="goToday"
        >
          {{ t('tasks.calendarWeek.today') }}
        </button>
        <button
          type="button"
          class="grid size-9 place-items-center rounded-[10px] border border-border-strong bg-card text-foreground transition-colors hover:bg-muted"
          :aria-label="t('tasks.calendarWeek.next')"
          :title="t('tasks.calendarWeek.next')"
          @click="goWeek(1)"
        >
          <UIcon name="i-lucide-chevron-right" class="size-[18px]" />
        </button>
      </div>

      <h2 class="mr-auto text-lg font-semibold leading-[26px] text-foreground sm:text-xl">
        {{ rangeTitle }}
      </h2>

      <UDropdownMenu
        :items="showByItems"
        :content="{ align: 'end' }"
      >
        <button
          type="button"
          class="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border-strong bg-card pl-3 pr-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-muted"
        >
          <span class="text-muted-foreground">{{ t('tasks.calendarWeek.showBy') }}</span>
          {{ showBy === 'limit' ? t('tasks.calendarWeek.showByLimit') : t('tasks.calendarWeek.showByStart') }}
          <UIcon name="i-lucide-chevron-down" class="size-4 text-muted-foreground" />
        </button>
      </UDropdownMenu>

      <TaskCalendarModeSwitch
        :model-value="mode"
        @update:model-value="emit('update:mode', $event)"
      />
    </div>

    <UAlert
      v-if="tasksQuery.isError.value"
      color="error"
      variant="subtle"
      :title="t('tasks.loadError')"
      :actions="[{ label: t('tasks.calendarWeek.retry'), onClick: () => { void tasksQuery.refetch() } }]"
    />

    <!-- Escritorio: 7 columnas -->
    <div class="hidden min-h-[520px] grid-cols-7 gap-px overflow-hidden rounded-[14px] border border-border bg-border md:grid">
      <section
        v-for="day in days"
        :key="day.key"
        class="flex min-w-0 flex-col gap-1.5 p-2"
        :class="day.isToday ? 'bg-kanban-column' : 'bg-card'"
        :aria-current="day.isToday ? 'date' : undefined"
      >
        <h3 class="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {{ day.name }}
          <span
            class="grid size-[26px] place-items-center rounded-full font-mono text-[13px]"
            :class="day.isToday ? 'bg-primary text-on-teal' : 'text-foreground'"
          >{{ day.number }}</span>
          <span
            v-if="day.items.length"
            class="ml-auto font-mono"
          >{{ day.items.length }}</span>
        </h3>

        <template v-if="tasksQuery.isPending.value">
          <USkeleton
            v-for="n in 2"
            :key="n"
            class="h-14 w-full rounded-md"
          />
        </template>
        <div
          v-else
          class="flex min-h-0 flex-col gap-1.5 overflow-y-auto scrollbar-none"
        >
          <button
            v-for="task in day.items"
            :key="task.id"
            type="button"
            class="flex min-w-0 flex-col gap-1 rounded-md border-l-2 bg-input p-2 text-left transition-colors hover:bg-muted"
            :style="{ borderLeftColor: taskBarColor(task) }"
            :title="task.short_description"
            @click="emit('select', task.id)"
          >
            <span class="line-clamp-2 text-[13px] font-medium leading-[18px] text-foreground">
              <MentionText :text="task.short_description" />
            </span>
            <span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span
                class="size-1.5 shrink-0 rounded-full"
                :class="statusDot(task).class"
              />
              <span class="truncate">{{ statusDot(task).label }}<template v-if="task.project_name"> · {{ task.project_name }}</template></span>
            </span>
          </button>
        </div>
      </section>
    </div>

    <!-- Teléfono: días en lista -->
    <div class="flex flex-col gap-2 md:hidden">
      <section
        v-for="day in days"
        :key="day.key"
        class="rounded-[12px] border p-2.5"
        :class="day.isToday ? 'border-primary/50 bg-kanban-column' : 'border-border bg-card'"
        :aria-current="day.isToday ? 'date' : undefined"
      >
        <h3 class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span
            class="grid size-[26px] place-items-center rounded-full font-mono text-[13px]"
            :class="day.isToday ? 'bg-primary text-on-teal' : 'text-foreground'"
          >{{ day.number }}</span>
          {{ day.name }}
          <span
            v-if="day.items.length"
            class="ml-auto font-mono"
          >{{ day.items.length }}</span>
          <span
            v-else-if="!tasksQuery.isPending.value"
            class="ml-auto"
          >{{ t('tasks.calendarWeek.dayEmpty') }}</span>
        </h3>
        <div
          v-if="tasksQuery.isPending.value"
          class="mt-2"
        >
          <USkeleton class="h-12 w-full rounded-md" />
        </div>
        <div
          v-else-if="day.items.length"
          class="mt-2 flex flex-col gap-1.5"
        >
          <button
            v-for="task in day.items"
            :key="task.id"
            type="button"
            class="flex min-w-0 flex-col gap-1 rounded-md border-l-2 bg-input p-2.5 text-left transition-colors active:bg-muted"
            :style="{ borderLeftColor: taskBarColor(task) }"
            @click="emit('select', task.id)"
          >
            <span class="line-clamp-2 text-[13px] font-medium leading-[18px] text-foreground">
              <MentionText :text="task.short_description" />
            </span>
            <span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span
                class="size-1.5 shrink-0 rounded-full"
                :class="statusDot(task).class"
              />
              <span class="truncate">{{ statusDot(task).label }}<template v-if="task.project_name"> · {{ task.project_name }}</template></span>
            </span>
          </button>
        </div>
      </section>
    </div>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span
        v-for="item in legend"
        :key="item.label"
        class="inline-flex items-center gap-1.5"
      >
        <span
          class="size-1.5 rounded-full"
          :class="item.class"
        />
        {{ item.label }}
      </span>
      <span
        v-if="!tasksQuery.isPending.value && totalCount === 0"
        class="ml-auto"
      >{{ t('tasks.calendarWeek.empty') }}</span>
    </div>
  </div>
</template>
