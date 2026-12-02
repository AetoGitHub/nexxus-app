<script setup lang="ts">
import type { KanbanColumn, KanbanCreateColumn, KanbanTaskMove } from '~/features/tasks/types/task.types'
import TaskKanbanColumn from '~/features/tasks/components/kanban/TaskKanbanColumn.vue'
import { QUICK_ADVANCE_KEY, useQuickAdvanceTask } from '~/features/tasks/composables/shared/useQuickAdvanceTask'

const props = withDefaults(
  defineProps<{
    columns: KanbanColumn[]
    selectedTaskId?: number | null
    loading?: boolean
    error?: boolean
    /**
     * true: no mueve en cliente; emite `move` para abrir modal (All/Due/Project).
     * false: move local cosmético (otras vistas).
     */
    confirmBeforeMove?: boolean
    /** Botón crear tarea al pie de cada columna. */
    showCreate?: boolean
    /** Si se define, el botón solo aparece en esas columnas. */
    createColumnIds?: Array<string | number> | null
    /** Las tarjetas llevan el círculo que avanza la tarea de estado con un clic (no aplica a Pendientes de aprobación). */
    quickAdvance?: boolean
  }>(),
  {
    selectedTaskId: null,
    loading: false,
    error: false,
    confirmBeforeMove: false,
    showCreate: true,
    createColumnIds: null,
    quickAdvance: true,
  },
)

const emit = defineEmits<{
  select: [taskId: number]
  create: [column: KanbanCreateColumn]
  /** Drop entre columnas; en All/Due/Project dispara el flujo de confirmación. */
  move: [payload: KanbanTaskMove]
  loadMore: [columnId: string | number]
}>()

const { t } = useI18n()
const { localColumns, moveTask } = useKanbanBoardState(() => props.columns)

// Una tarea que exige evidencia no se puede cerrar de un clic: se abre su detalle para subirla al chat.
const quickAdvanceApi = useQuickAdvanceTask({ onNeedsEvidence: taskId => emit('select', taskId) })
if (props.quickAdvance) {
  provide(QUICK_ADVANCE_KEY, quickAdvanceApi)
}

const draggingTaskId = ref<number | null>(null)
const dropTargetId = ref<string | number | null>(null)

function onDragStart(payload: { taskId: number, columnId: string | number }) {
  draggingTaskId.value = payload.taskId
}

function onDragEnd() {
  draggingTaskId.value = null
  dropTargetId.value = null
}

function onDragOverColumn(columnId: string | number) {
  dropTargetId.value = columnId
}

function onDropTask(payload: KanbanTaskMove) {
  draggingTaskId.value = null
  dropTargetId.value = null

  if (props.confirmBeforeMove) {
    if (payload.fromColumnId === payload.toColumnId) {
      return
    }
    emit('move', payload)
    return
  }

  const moved = moveTask(payload)
  if (moved) {
    emit('move', payload)
  }
}

function canCreateInColumn(columnId: string | number) {
  if (!props.showCreate) {
    return false
  }
  if (props.createColumnIds == null) {
    return true
  }
  return props.createColumnIds.includes(columnId)
}
</script>

<template>
  <!--
    Tablero fijo a la altura del viewport disponible:
    scroll X en el board (touch-pan-x en mobile), scroll Y independiente por columna.
  -->
  <div
    class="h-full min-h-0 w-full overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x scrollbar-none max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-3"
  >
    <div v-if="loading && !localColumns.length" class="flex h-full items-stretch gap-3 px-0.5 pb-1.5">
      <USkeleton v-for="n in 3" :key="n" class="h-full w-[min(280px,82vw)] sm:w-auto sm:min-w-[300px] sm:flex-1 shrink-0 rounded-[14px]" />
    </div>

    <p v-else-if="error" class="px-2 py-6 text-sm text-error">
      {{ t('tasks.loadError') }}
    </p>

    <p v-else-if="!localColumns.length" class="px-2 py-6 text-sm text-muted-foreground">
      {{ t('tasks.empty') }}
    </p>

    <!-- Todas las columnas al mismo nivel (alto completo del tablero); cada una baja con scroll infinito y sin
         barra visible. En el teléfono se acomodan una por una al deslizar (snap). -->
    <!-- Computadora: el tablero ocupa todo el ancho y las columnas se reparten el espacio (mín. 300 px cada una; si no
         caben, scroll horizontal). -->
    <div v-else class="flex h-full min-h-0 items-stretch gap-3 max-sm:min-w-max sm:w-full pb-1.5 px-0.5">
      <TaskKanbanColumn
        v-for="column in localColumns"
        :key="column.id"
        :column="column"
        :selected-task-id="selectedTaskId"
        :dragging-task-id="draggingTaskId"
        :drop-target-id="dropTargetId"
        :show-create="canCreateInColumn(column.id)"
        @select="emit('select', $event)"
        @create="emit('create', $event)"
        @drag-start="onDragStart"
        @drag-end="onDragEnd"
        @drag-over-column="onDragOverColumn"
        @drop-task="onDropTask"
        @load-more="emit('loadMore', $event)"
      >
        <template #header-extra>
          <slot name="column-header-extra" :column="column" />
        </template>
        <template
          v-if="$slots['column-collapsed-extra']"
          #collapsed-extra
        >
          <slot name="column-collapsed-extra" :column="column" />
        </template>
      </TaskKanbanColumn>
    </div>
  </div>
</template>
