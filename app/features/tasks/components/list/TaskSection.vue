<script setup lang="ts">
import type { Task } from '~/features/tasks/types/task.types'
import TaskItem from '~/features/tasks/components/list/TaskItem.vue'
import TaskSectionBadgeFallback from '~/features/tasks/components/shared/TaskSectionBadgeFallback.vue'
import { useQuickAdvanceTask } from '~/features/tasks/composables/shared/useQuickAdvanceTask'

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
  <!-- Subdivisión de la tabla única (TaskTable): renglón colapsable con su nombre y conteo, y sus filas debajo. -->
  <section>
    <div
      class="flex h-10 items-center gap-2 bg-card px-3 sm:px-4 max-md:sticky max-md:left-0 max-md:w-[calc(100vw-2.75rem)] landscape-phone:sticky landscape-phone:left-0 landscape-phone:w-[calc(100vw-3.5rem-env(safe-area-inset-left)-env(safe-area-inset-right)-1.25rem)]"
      :class="open ? 'border-b border-border' : ''"
    >
      <button
        type="button"
        class="flex min-w-0 items-center gap-2 self-stretch text-left text-[13px] font-semibold transition-colors"
        :class="[minimal ? 'text-muted-foreground hover:text-foreground' : 'text-foreground', $slots.afterTitle ? '' : 'flex-1']"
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
      <!-- Control pegado al título (p. ej. «Ver todas» de Aceptadas). -->
      <template v-if="$slots.afterTitle">
        <div
          class="flex shrink-0 items-center"
          @click.stop
        >
          <slot name="afterTitle" />
        </div>
        <span class="flex-1" aria-hidden="true" />
      </template>
      <div
        v-if="$slots.toolbar"
        class="flex shrink-0 items-center"
        @click.stop
      >
        <slot name="toolbar" />
      </div>
    </div>

    <div v-show="open">
      <div v-if="loading" class="divide-y divide-border">
        <div v-for="n in 3" :key="n" class="flex h-11 items-center gap-3 px-3">
          <USkeleton class="size-4 rounded-full" />
          <USkeleton class="h-3.5 flex-1 rounded" />
          <USkeleton class="hidden h-3.5 w-28 rounded md:block" />
        </div>
      </div>

      <p v-else-if="error" class="px-4 py-3 text-sm text-error">
        {{ t('tasks.loadError') }}
      </p>

      <template v-else>
        <p
          v-if="!tasks.length"
          class="px-4 py-3 text-sm text-muted-foreground"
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

        <!-- Scroll infinito: al verse este punto se pide la siguiente página (sin contador ni barra). -->
        <div
          v-if="hasNextPage && !isFetchingNextPage"
          ref="loadMoreSentinel"
          class="h-px"
          aria-hidden="true"
        />
        <div
          v-if="isFetchingNextPage"
          class="flex justify-center border-t border-border py-2"
        >
          <UIcon
            name="i-lucide-loader-circle"
            class="size-4 animate-spin text-muted-foreground"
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
