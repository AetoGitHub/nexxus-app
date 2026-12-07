<script setup lang="ts">
import TaskKanbanBoard from '~/features/tasks/components/kanban/TaskKanbanBoard.vue'
import TaskBacklogMineToggle from '~/features/tasks/components/shared/TaskBacklogMineToggle.vue'
import TaskBacklogCreatedToggle from '~/features/tasks/components/shared/TaskBacklogCreatedToggle.vue'
import TaskRepeatScopeFilter from '~/features/tasks/components/shared/TaskRepeatScopeFilter.vue'
import TaskKanbanCompleteFilter from '~/features/tasks/components/kanban/TaskKanbanCompleteFilter.vue'
import TaskReopenProcessModal from '~/features/tasks/components/form/TaskReopenProcessModal.vue'
import TaskReturnProcessModal from '~/features/tasks/components/form/TaskReturnProcessModal.vue'
import TaskReviewDecisionModal from '~/features/tasks/components/form/TaskReviewDecisionModal.vue'
import type { KanbanCreateColumn, KanbanTaskMove, TaskListFilters } from '~/features/tasks/types/task.types'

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
  select: [taskId: number]
  create: [column: KanbanCreateColumn]
  /** Drag Backlog → Pendiente: se abre el detalle en vez del flujo de proceso. */
  promoteBacklog: [taskId: number]
}>()

const { columns, loadMore, completeFilter, pendingScope, pendingDateFilter } = useKanbanTasks(() => props.filters, { allowCreatedView: true })
// Una tarea que exige evidencia no se puede cerrar al soltarla: se abre su detalle para subirla al chat.
const {
  pendingTaskId,
  reviewDecisionModalOpen,
  reopenProcessModalOpen,
  returnProcessModalOpen,
  returnProcessTarget,
  requestMove,
  onProcessSuccess,
} = useKanbanProcessMove({ onNeedsEvidence: taskId => emit('select', taskId) })

function onMove(payload: KanbanTaskMove) {
  const task = columns.value
    .flatMap(column => column.tasks)
    .find(item => item.id === payload.taskId)

  if (!task) {
    return
  }

  if (payload.fromColumnId === 'backlog' && payload.toColumnId === 'pending') {
    emit('promoteBacklog', payload.taskId)
    return
  }

  requestMove({ ...payload, task })
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <TaskKanbanBoard
      class="min-h-0 flex-1"
      :columns="columns"
      :selected-task-id="selectedTaskId"
      confirm-before-move
      :create-column-ids="['pending']"
      @select="emit('select', $event)"
      @create="emit('create', $event)"
      @move="onMove"
      @load-more="loadMore"
    >
      <template #column-header-extra="{ column }">
        <TaskKanbanCompleteFilter
          v-if="column.id === 'complete'"
          v-model:mode="completeFilter.mode.value"
          v-model:range="completeFilter.range.value"
        />
        <div
          v-else-if="column.id === 'backlog'"
          class="flex shrink-0 items-center gap-1"
        >
          <!-- «Asignadas a mí» no aplica a «Creadas por mí» (ahí nunca estoy asignado). -->
          <TaskBacklogMineToggle v-if="!column.delegated" />
          <TaskBacklogCreatedToggle />
        </div>
        <!-- Pendiente: fecha límite (vencidas + esta semana · rango · todas) y, aparte, ↻ de repetitivas. -->
        <div
          v-else-if="column.id === 'pending'"
          class="flex shrink-0 items-center gap-1"
        >
          <TaskKanbanCompleteFilter
            v-model:mode="pendingDateFilter.mode.value"
            v-model:range="pendingDateFilter.range.value"
            labels-key="tasks.kanban.pendingFilter"
          />
          <TaskRepeatScopeFilter v-model:mode="pendingScope.mode.value" />
        </div>
      </template>
      <!-- Columna Backlog colapsada: el cambio Backlog ↔ «Creadas por mí» sigue a la mano. -->
      <template #column-collapsed-extra="{ column }">
        <TaskBacklogCreatedToggle
          v-if="column.id === 'backlog'"
          tooltip-side="right"
        />
      </template>
    </TaskKanbanBoard>
  </div>

  <TaskReviewDecisionModal
    v-if="pendingTaskId != null"
    v-model:open="reviewDecisionModalOpen"
    :task-id="pendingTaskId"
    target-status="rejected"
    @success="onProcessSuccess"
  />

  <TaskReopenProcessModal
    v-if="pendingTaskId != null"
    v-model:open="reopenProcessModalOpen"
    :task-id="pendingTaskId"
    @success="onProcessSuccess"
  />

  <TaskReturnProcessModal
    v-if="pendingTaskId != null"
    v-model:open="returnProcessModalOpen"
    :task-id="pendingTaskId"
    :target="returnProcessTarget"
    @success="onProcessSuccess"
  />
</template>
