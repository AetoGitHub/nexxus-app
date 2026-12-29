<script setup lang="ts">
import type { PersonalReportTaskKind } from '~/features/personal-report/types/personal-report-api.types'
import type { PersonalReportTaskView } from '~/features/personal-report/types/personal-report.types'

/** «Hechas en la semana»: tareas completadas con tipo, fecha de cierre, días de resolución y si fue a tiempo. */
defineProps<{
  tasks: PersonalReportTaskView[]
}>()

const { t } = useI18n({ useScope: 'local' })

const KIND_CLASS: Record<PersonalReportTaskKind, string> = {
  manual: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  auto: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  recurrent: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
}
</script>

<template>
  <section class="space-y-3">
    <div>
      <p class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <span class="size-1.5 rounded-full bg-aeto-teal" />
        {{ t('eyebrow') }}
      </p>
      <h2 class="text-lg font-semibold text-foreground">
        {{ t('title') }}
      </h2>
    </div>

    <p
      v-if="!tasks.length"
      class="rounded-lg border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground"
    >
      {{ t('empty') }}
    </p>

    <div
      v-else
      class="overflow-x-auto rounded-lg border border-border bg-card"
    >
      <table class="w-full min-w-[640px] text-sm">
        <thead class="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th class="px-3.5 py-2.5 text-left font-semibold">
              #
            </th>
            <th class="px-3.5 py-2.5 text-left font-semibold">
              {{ t('task') }}
            </th>
            <th class="px-3.5 py-2.5 text-left font-semibold">
              {{ t('kind') }}
            </th>
            <th class="px-3.5 py-2.5 text-left font-semibold">
              {{ t('date') }}
            </th>
            <th class="px-3.5 py-2.5 text-left font-semibold">
              {{ t('days') }}
            </th>
            <th class="px-3.5 py-2.5 text-left font-semibold">
              {{ t('status') }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr
            v-for="task in tasks"
            :key="task.id"
          >
            <td class="px-3.5 py-2.5 text-muted-foreground tabular-nums">
              {{ task.index }}
            </td>
            <td class="px-3.5 py-2.5">
              <p class="font-medium text-foreground">
                {{ task.name }}
              </p>
              <p
                v-if="task.project"
                class="text-xs text-muted-foreground"
              >
                {{ task.project }}
              </p>
            </td>
            <td class="px-3.5 py-2.5">
              <span
                class="inline-flex rounded-md px-2 py-0.5 text-xs font-semibold"
                :class="KIND_CLASS[task.kind]"
              >{{ t(`kinds.${task.kind}`) }}</span>
            </td>
            <td class="px-3.5 py-2.5 font-mono text-muted-foreground tabular-nums">
              {{ task.date }}
            </td>
            <td class="px-3.5 py-2.5 font-mono text-aeto-teal-dark tabular-nums">
              {{ task.days }}
            </td>
            <td class="px-3.5 py-2.5 font-medium">
              <span
                v-if="task.onTime === true"
                class="text-aeto-teal-dark"
              >✓ {{ t('onTime') }}</span>
              <span
                v-else-if="task.onTime === false"
                class="text-amber-600 dark:text-amber-500"
              >⚠ {{ t('late') }}</span>
              <span
                v-else
                class="text-muted-foreground"
              >—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<i18n lang="yaml">
en:
  eyebrow: Completed tasks
  title: Done this week
  empty: No tasks completed this week
  task: Task
  kind: Type
  date: Date
  days: Days
  status: Status
  onTime: On time
  late: Late
  kinds:
    manual: Manual
    auto: Auto
    recurrent: Recurring
es:
  eyebrow: Tareas completadas
  title: Hechas en la semana
  empty: Sin tareas completadas en la semana
  task: Tarea
  kind: Tipo
  date: Fecha
  days: Días
  status: Estado
  onTime: A tiempo
  late: Tarde
  kinds:
    manual: Manual
    auto: Auto
    recurrent: Recurrente
</i18n>
