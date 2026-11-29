<script setup lang="ts">
import type { Task } from '~/features/tasks/types/task.types'
import TaskItem from '~/features/tasks/components/list/TaskItem.vue'
import TaskSectionBadgeFallback from '~/features/tasks/components/shared/TaskSectionBadgeFallback.vue'
import { useQuickAdvanceTask } from '~/features/tasks/composables/shared/useQuickAdvanceTask'
import { TASK_TABLE_GRID } from '~/features/tasks/utils/task-table.util'

const props = withDefaults(
  defineProps<{
    title: string
    dotColor: string
    tasks: Task[]
    count?: number
    loading?: boolean
    error?: boolean
    selectedTaskId?: number | null
    /** Badge de status en cada fila. */
    showStatus?: boolean
    /** Botón crear tarea al pie de la sección. */
    showCreate?: boolean
    hasNextPage?: boolean
    isFetchingNextPage?: boolean
    /** Estado inicial del collapsible. Las secciones secundarias (ej. archivado) inician cerradas. */
    defaultOpen?: boolean
    /** Trigger apagado tipo footer (chevron + texto), en vez del header con badge de color. */
    minimal?: boolean
    /** Botón de eliminar (hover) en cada fila, p. ej. en la vista de archivadas. */
    deletable?: boolean
    /** Vista de archivadas: sin atajos de "Revisada" ni token en las filas. */
    archivedView?: boolean
    /** Qué hace el círculo de cada fila: avanzar la tarea de estado con un clic (default) o autorizar directo. */
    checkAction?: 'advance' | 'approve'
    /** Ids de tareas con la autorización en curso (solo checkAction="approve"). */
    approvingIds?: Set<number>
  }>(),
  {
    count: undefined,
    loading: false,
    error: false,
    selectedTaskId: null,
    showStatus: false,
    showCreate: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    defaultOpen: true,
    minimal: false,
    deletable: false,
    archivedView: false,
    checkAction: 'advance',
    approvingIds: () => new Set(),
  },
)

// «Crear tarea» de la sección: además del prop, pide permiso `task.can_create`.
const { can } = usePermissions()
const canShowCreate = computed(() => props.showCreate && can('task', 'create'))

const emit = defineEmits<{
  select: [taskId: number]
  approve: [taskId: number]
  delete: [taskId: number]
  create: []
  loadMore: []
}>()

const { t } = useI18n()
// Una tarea que exige evidencia no se puede cerrar de un clic: se abre su detalle para subirla al chat.
const quickAdvance = useQuickAdvanceTask({ onNeedsEvidence: taskId => emit('select', taskId) })
const loadMoreSentinel = useTemplateRef<HTMLElement>('loadMoreSentinel')
const open = ref(props.defaultOpen)

useIntersectionObserver(loadMoreSentinel, ([entry]) => {
  if (entry?.isIntersecting && props.hasNextPage && !props.isFetchingNextPage) {
    emit('loadMore')
  }
})
</script>

<template>
  <!-- Tabla separada por sección (maqueta UX-02): encabezado colapsable · columnas · filas · pie con el conteo. -->
  <section
    class="overflow-hidden rounded-[14px] border border-border bg-card shadow-[0_1px_3px_rgba(20,23,28,0.06)] dark:shadow-none"
  >
    <div
      class="flex h-10 items-center gap-2 px-3 sm:px-4"
      :class="open ? 'border-b border-border' : ''"
    >
      <button
        type="button"
        class="flex min-w-0 flex-1 items-center gap-2 self-stretch text-left text-[13px] font-semibold transition-colors"
        :class="minimal ? 'text-muted-foreground hover:text-foreground' : 'text-foreground'"
        :aria-expanded="open"
        @click="open = !open"
      >
        <UIcon
          :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
          class="size-4 shrink-0 text-muted-foreground"
        />
        <span
          class="size-2 shrink-0 rounded-full"
          :style="{ backgroundColor: dotColor }"
          aria-hidden="true"
        />
        <span class="truncate">{{ title }}</span>
        <span
          v-if="count !== undefined"
          class="shrink-0 font-mono font-medium text-muted-foreground"
        >{{ count }}</span>
        <TaskSectionBadgeFallback v-else />
      </button>
      <div
        v-if="$slots.toolbar"
        class="flex shrink-0 items-center"
        @click.stop
      >
        <slot name="toolbar" />
      </div>
    </div>

    <div v-show="open">
      <!-- Columnas (solo desde md; en el teléfono cada fila va en dos renglones). -->
      <div
        class="hidden h-9 border-b border-border bg-input px-2 text-xs font-medium text-muted-foreground"
        :class="TASK_TABLE_GRID"
      >
        <span />
        <span>{{ t('tasks.table.task') }}</span>
        <span class="text-center">{{ t('tasks.table.project') }}</span>
        <span>{{ t('tasks.table.status') }}</span>
        <span class="text-center">{{ t('tasks.table.assignee') }}</span>
        <span class="text-center">{{ t('tasks.table.due') }}</span>
        <span class="text-center">{{ t('tasks.table.actionsHeader') }}</span>
      </div>

      <div v-if="loading" class="divide-y divide-border">
        <div v-for="n in 3" :key="n" class="flex h-11 items-center gap-3 px-3">
          <USkeleton class="size-4 rounded-full" />
          <USkeleton class="h-3.5 flex-1 rounded" />
          <USkeleton class="hidden h-3.5 w-28 rounded md:block" />
        </div>
      </div>

      <p v-else-if="error" class="px-4 py-4 text-sm text-error">
        {{ t('tasks.loadError') }}
      </p>

      <template v-else>
        <p
          v-if="!tasks.length"
          class="px-4 py-4 text-sm text-muted-foreground"
        >
          {{ t('tasks.empty') }}
        </p>

        <TransitionGroup
          v-else
          name="list-task"
          tag="div"
          class="divide-y divide-border"
        >
          <TaskItem
            v-for="task in tasks"
            :key="task.id"
            :task="task"
            :selected="selectedTaskId === task.id"
            :show-status="showStatus"
            :deletable="deletable"
            :archived-view="archivedView"
            :check-action="checkAction"
            :approve-loading="approvingIds.has(task.id)"
            :advancing="quickAdvance.isAdvancing(task.id)"
            @select="emit('select', $event)"
            @approve="emit('approve', $event)"
            @advance="quickAdvance.advance(task)"
            @delete="emit('delete', $event)"
          />
        </TransitionGroup>

        <!-- Al verse este punto se pide la siguiente página (scroll infinito). -->
        <div
          v-if="hasNextPage && !isFetchingNextPage"
          ref="loadMoreSentinel"
          class="h-px"
          aria-hidden="true"
        />

        <button
          v-if="canShowCreate"
          type="button"
          class="flex h-10 w-full items-center gap-2 border-t border-border px-3 text-left text-[13px] text-muted-foreground transition-colors hover:bg-input/60 hover:text-foreground pointer-coarse:h-12 sm:px-4"
          @click="emit('create')"
        >
          <UIcon name="i-lucide-plus" class="size-4 shrink-0" />
          {{ t('tasks.kanban.createTask') }}
        </button>

        <!-- Pie: «Mostrando 1–N de total» + spinner mientras llega la siguiente página. -->
        <div
          v-if="tasks.length"
          class="flex h-9 items-center justify-between gap-3 border-t border-border px-3 text-xs text-muted-foreground sm:px-4"
        >
          <span class="tabular-nums">{{ t('tasks.table.showing', { from: 1, to: tasks.length, total: Math.max(count ?? tasks.length, tasks.length) }) }}</span>
          <UIcon
            v-if="isFetchingNextPage"
            name="i-lucide-loader-circle"
            class="size-4 animate-spin"
            :aria-label="t('tasks.loadingMore')"
          />
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.list-task-enter-active {
  transition:
    opacity 320ms ease-out,
    transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.list-task-enter-from {
  opacity: 0;
  transform: translateY(-8px) scale(0.98);
}

.list-task-move {
  transition: transform 200ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .list-task-enter-active,
  .list-task-move {
    transition: none;
  }
}
</style>
