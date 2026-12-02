<script setup lang="ts">
import TaskSection from '~/features/tasks/components/list/TaskSection.vue'
import TaskTable from '~/features/tasks/components/list/TaskTable.vue'
import type { TaskListFilters } from '~/features/tasks/types/task.types'
import type { ToUpdateSectionId } from '~/features/to-update/types/to-update.types'
import { findPendingCloseApproval } from '~/features/tasks/utils/form/task-form.util'
import { useAuthorizeCloseApproval } from '~/features/tasks/composables/form/useAuthorizeCloseApproval'
import { useKanbanCompleteDateFilter } from '~/features/tasks/composables/kanban/useKanbanCompleteDateFilter'

const props = withDefaults(
  defineProps<{
    filters: TaskListFilters
    selectedTaskId?: number | null
  }>(),
  {
    selectedTaskId: null,
  },
)

const emit = defineEmits<{
  select: [taskId: number, sectionId: ToUpdateSectionId]
}>()

const { t } = useI18n()
const { user } = useAuth()
/**
 * Aceptadas: por default solo las de la semana actual (se manda date_from/date_to de lunes a domingo); «Ver todas»
 * quita el rango. Solo afecta a esa sección y a su conteo, no al resto.
 */
const acceptedFilter = useKanbanCompleteDateFilter()
const acceptedMode = acceptedFilter.mode
const { sections } = useToUpdateTasks(() => props.filters, acceptedFilter.query)
const { mutateAsync: authorizeCloseApproval } = useAuthorizeCloseApproval()

/** Tareas con la autorización en curso, para el spinner del check. */
const approvingIds = ref<Set<number>>(new Set())

/**
 * Click directo en el check de la fila: autoriza sin modal ni slideover.
 * Si el usuario logueado no tiene una aprobación pendiente en esa tarea
 * (p. ej. "Sin atender"), no hace nada — mismo guard que ya usaba el modal.
 */
async function onApprove(taskId: number) {
  const task = sections.value.flatMap(section => section.tasks).find(item => item.id === taskId)
  const approval = findPendingCloseApproval(task?.close_approvals, user.value?.id)
  if (!approval) {
    return
  }

  approvingIds.value = new Set(approvingIds.value).add(taskId)
  try {
    await authorizeCloseApproval(approval.id)
  }
  finally {
    const next = new Set(approvingIds.value)
    next.delete(taskId)
    approvingIds.value = next
  }
}
</script>

<template>
  <TaskTable>
    <TaskSection
      v-for="section in sections"
      :key="section.id"
      :title="t(section.labelKey)"
      :dot-color="section.color"
      :count="section.count"
      :tasks="section.tasks"
      :loading="section.loading"
      :error="section.error"
      :selected-task-id="selectedTaskId"
      :default-open="section.defaultOpen ?? true"
      show-status
      check-action="approve"
      :approving-ids="approvingIds"
      @select="emit('select', $event, section.id)"
      @approve="onApprove"
    >
      <template
        v-if="section.id === 'accepted'"
        #afterTitle
      >
        <!-- Un solo botón: con la semana actual dice «Ver todas»; con todas, «Esta semana» para regresar. -->
        <button
          type="button"
          class="inline-flex h-6 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors"
          :class="acceptedMode === 'all'
            ? 'border-primary/60 bg-aeto-teal-light text-aeto-teal-dark'
            : 'border-border-strong bg-input text-muted-foreground hover:text-foreground'"
          :aria-pressed="acceptedMode === 'all'"
          @click="acceptedMode = acceptedMode === 'all' ? 'week' : 'all'"
        >
          <UIcon
            :name="acceptedMode === 'all' ? 'i-lucide-calendar-days' : 'i-lucide-list'"
            class="size-3.5 shrink-0"
          />
          {{ t(acceptedMode === 'all' ? 'tasks.kanban.completeFilter.week' : 'tasks.kanban.completeFilter.all') }}
        </button>
      </template>
    </TaskSection>
  </TaskTable>
</template>
