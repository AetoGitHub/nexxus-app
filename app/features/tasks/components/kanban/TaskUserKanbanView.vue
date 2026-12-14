<script setup lang="ts">
import TaskKanbanBoard from '~/features/tasks/components/kanban/TaskKanbanBoard.vue'
import TaskGroupVisibilityBar from '~/features/tasks/components/shared/TaskGroupVisibilityBar.vue'
import type { KanbanCreateColumn, TaskListFilters } from '~/features/tasks/types/task.types'
import { sectionsToKanbanColumns } from '~/features/tasks/utils/kanban/kanban.util'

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
}>()

// Solo los usuarios filtrados, activos y con tareas (salvo «Ver todos los usuarios»).
const { users, visibleSections, hiddenCount, showAll, loadMore } = useAssignedTasks(() => props.filters)

const columns = computed(() => sectionsToKanbanColumns(visibleSections.value))
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <TaskGroupVisibilityBar
      v-model:show-all="showAll"
      class="shrink-0"
      kind="user"
      :hidden-count="hiddenCount"
    />
    <TaskKanbanBoard
      class="min-h-0 flex-1"
      :columns="columns"
      :selected-task-id="selectedTaskId"
      :loading="users.isPending.value"
      :error="users.isError.value"
      @select="emit('select', $event)"
      @create="emit('create', $event)"
      @load-more="loadMore"
    />
  </div>
</template>
