<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import TaskAssigneeAvatars from '~/features/tasks/components/shared/TaskAssigneeAvatars.vue'
import TaskStatusCircle from '~/features/tasks/components/shared/TaskStatusCircle.vue'
import TaskMentionBadge from '~/features/tasks/components/shared/TaskMentionBadge.vue'
import TaskReviewChip from '~/features/tasks/components/shared/TaskReviewChip.vue'
import TaskQuickDuePopover from '~/features/tasks/components/shared/TaskQuickDuePopover.vue'
import { useTaskMentions } from '~/features/tasks/composables/shared/useTaskMentions'
import { useTaskReview } from '~/features/tasks/composables/shared/useTaskReview'
import { useTaskReviewState } from '~/features/tasks/composables/shared/useTaskReviewState'
import { useTaskTokens } from '~/features/tasks/composables/shared/useTaskTokens'
import type { Task } from '~/features/tasks/types/task.types'
import { taskStatusPillClass } from '~/features/tasks/utils/task-format.util'
import { isQuickAdvanceBlocked, resolveQuickAdvance } from '~/features/tasks/utils/task-quick-advance.util'
import { TASK_TABLE_GRID } from '~/features/tasks/utils/task-table.util'

/**
 * Fila de las tablas de lista (maqueta UX-02): ○ · Tarea (+ chips) · Proyecto · Estado · Resp. · Fecha límite · ⋯.
 * En el teléfono la misma fila va en dos renglones (círculo + título / proyecto · estado · fecha · responsables).
 */
const props = withDefaults(
  defineProps<{
    task: Task
    selected?: boolean
    /** Pill de estado (columna Estado). Sin él la columna queda vacía. */
    showStatus?: boolean
    /** «Eliminar» en el menú ⋯, p. ej. en la vista de archivadas. */
    deletable?: boolean
    /** Fila de la vista de archivadas: sin token ni «Revisada». */
    archivedView?: boolean
    /**
     * Qué hace el círculo: avanzar la tarea al siguiente estado con un clic, sin modal (default; si la tarea no se
     * puede avanzar es solo el indicador de su estado) o autorizarla directamente (Pendiente de aprobación).
     */
    checkAction?: 'advance' | 'approve'
    /** Spinner en el check mientras se autoriza (solo checkAction="approve"). */
    approveLoading?: boolean
    /** Spinner en el círculo mientras la tarea avanza (solo checkAction="advance"). */
    advancing?: boolean
  }>(),
  {
    selected: false,
    showStatus: false,
    deletable: false,
    archivedView: false,
    checkAction: 'advance',
    approveLoading: false,
    advancing: false,
  },
)

const emit = defineEmits<{
  select: [taskId: number]
  approve: [taskId: number]
  advance: [taskId: number]
  delete: [taskId: number]
}>()

const { t } = useI18n()
const { user } = useAuth()
const {
  typeMeta,
  statusMeta,
  closeApprovalsProgress,
  assignees,
  projectName,
  isOverdue,
  dueLabel,
} = useTaskCardPresentation(() => props.task)
const { mentionsMe } = useTaskMentions(() => props.task.mentions)
const { isReviewed } = useTaskReviewState()
const { markReviewed } = useTaskReview()
const { displayCount, giveToken } = useTaskTokens()
const reviewed = computed(() => isReviewed(props.task))
/** Backlog y archivadas: sin atajos ("Revisada" ni token); de la marca solo se muestra el chip. */
const isArchivedTask = computed(() => props.archivedView || props.task.archived === true)
const reviewReadonly = computed(() => props.task.status === 'backlog' || props.task.backlog === true || isArchivedTask.value)
const tokens = computed(() => displayCount(props.task.id, props.task.tokens_count))

const { can } = usePermissions()
// Sin `task.can_update` el círculo solo muestra el estatus: no avanza la tarea ni confirma el cierre.
const canMove = computed(() => can('task', 'update'))
const advanceStep = computed(() =>
  canMove.value && props.checkAction === 'advance' ? resolveQuickAdvance(props.task, user.value?.id) : null,
)
const advanceBlocked = computed(() =>
  canMove.value && props.checkAction === 'advance' && isQuickAdvanceBlocked(props.task, user.value?.id),
)
const canDelete = computed(() => props.deletable && can('task', 'delete') && canModifyTask(props.task, user.value?.id))

/**
 * Atajo: clic en la fecha para cambiarla sin abrir la tarea (misma regla que editar). Además pide `task.can_update_date`:
 * sin él la fecha solo se muestra y no abre el calendario.
 */
const canEditDue = computed(() => can('task', 'update_date') && canQuickEditDueDate(props.task, user.value?.id))

const priorityFlag = computed(() => {
  if (props.task.priority === 'urgent') {
    return { class: 'text-danger', label: t('tasks.table.urgent') }
  }
  if (props.task.priority === 'high') {
    return { class: 'text-warning-text', label: t('tasks.table.high') }
  }
  return null
})

/** Menú ⋯: abrir · dar token · marcar revisada · eliminar (cada uno según su regla de siempre). */
const menuItems = computed<DropdownMenuItem[][]>(() => {
  const main: DropdownMenuItem[] = [
    { label: t('tasks.rowMenu.open'), icon: 'i-lucide-panel-right-open', onSelect: onSelect },
  ]
  if (!isArchivedTask.value) {
    main.push({
      label: t('tasks.rowMenu.token'),
      icon: 'i-lucide-pointer',
      onSelect: () => { void giveToken(props.task.id) },
    })
  }
  if (!reviewReadonly.value) {
    main.push({
      label: t('tasks.rowMenu.review'),
      icon: 'i-lucide-eye',
      onSelect: () => { void markReviewed(props.task.id, props.task.reviewed_at) },
    })
  }
  const groups = [main]
  if (canDelete.value) {
    groups.push([{
      label: t('tasks.rowMenu.delete'),
      icon: 'i-lucide-trash-2',
      color: 'error',
      onSelect: () => emit('delete', props.task.id),
    }])
  }
  return groups
})

function onSelect() {
  emit('select', props.task.id)
}

function onApproveClick() {
  emit('approve', props.task.id)
}
</script>

<template>
  <div
    role="button"
    tabindex="0"
    class="group relative grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-2 py-2.5 md:h-11 md:gap-y-0 md:py-0 cursor-pointer transition-colors hover:bg-input/60 focus-visible:outline-none focus-visible:bg-input/60"
    :class="[TASK_TABLE_GRID, mentionsMe ? 'task-mention-me' : '', selected ? 'bg-aeto-teal-light/60' : '', reviewed ? 'opacity-75' : '']"
    @click="onSelect"
    @keydown.enter.self.prevent="onSelect"
    @keydown.space.self.prevent="onSelect"
  >
    <!-- ○ Avanzar a la siguiente fase (o aprobar directo en «Por aprobar»). -->
    <div class="row-span-2 flex items-center justify-center self-start pt-px md:row-span-1 md:self-center md:pt-0">
      <button
        v-if="checkAction === 'approve' && canMove"
        type="button"
        class="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground/40 transition-colors hover:border-aeto-teal"
        :disabled="approveLoading"
        :aria-label="t('tasks.toUpdate.authorize.submit')"
        @click.stop="onApproveClick"
      >
        <UIcon
          v-if="approveLoading"
          name="i-lucide-loader-circle"
          class="size-3 animate-spin text-muted-foreground"
        />
      </button>
      <TaskStatusCircle
        v-else
        :status="task.status"
        :step="advanceStep"
        :blocked="advanceBlocked"
        :loading="advancing"
        @advance="emit('advance', task.id)"
      />
    </div>

    <!-- Tarea: título + chips chicos (prioridad, menciones, tipo, aprobaciones, revisada, tokens). -->
    <div class="flex min-w-0 items-center gap-1.5 max-md:row-start-1 max-md:col-start-2">
      <span
        class="min-w-0 text-[13px] font-medium leading-[18px] max-md:line-clamp-2 md:truncate"
        :class="task.status === 'complete' ? 'text-muted-foreground line-through' : 'text-foreground'"
      >
        <MentionText :text="task.short_description" />
      </span>
      <span class="flex shrink-0 items-center gap-1 [&>*]:shrink-0">
        <UIcon
          v-if="priorityFlag"
          name="i-lucide-flag"
          class="size-3.5"
          :class="priorityFlag.class"
          role="img"
          :aria-label="priorityFlag.label"
          :title="priorityFlag.label"
        />
        <TaskMentionBadge :mentions="task.mentions" />
        <span
          v-if="task.type !== 'manual'"
          class="inline-flex size-[18px] items-center justify-center rounded-full bg-muted text-muted-foreground"
          :title="t(typeMeta.labelKey)"
          :aria-label="t(typeMeta.labelKey)"
        >
          <UIcon :name="typeMeta.icon" class="size-3" />
        </span>
        <span
          v-if="closeApprovalsProgress"
          class="inline-flex h-[18px] items-center gap-0.5 rounded-full bg-warning/15 px-1.5 font-mono text-[11px] font-medium text-warning-text"
          :aria-label="t('tasks.toUpdate.closeApprovalsProgress', {
            closed: closeApprovalsProgress.closed,
            total: closeApprovalsProgress.total,
          })"
        >
          <UIcon name="i-lucide-check-check" class="size-3" />
          {{ closeApprovalsProgress.closed }}/{{ closeApprovalsProgress.total }}
        </span>
        <TaskReviewChip
          :task-id="task.id"
          :reviewed-at="task.reviewed_at"
          :removable="!reviewReadonly"
        />
        <span
          v-if="tokens > 0"
          class="inline-flex h-[18px] items-center gap-0.5 rounded-full bg-aeto-teal/15 px-1.5 font-mono text-[11px] font-medium text-aeto-teal-dark"
          :title="t('tasks.table.tokens', { n: tokens })"
          :aria-label="t('tasks.table.tokens', { n: tokens })"
        >
          <UIcon name="i-lucide-pointer" class="size-3" />
          {{ tokens }}
        </span>
      </span>
    </div>

    <!-- Segundo renglón en el teléfono; columnas propias desde md (display: contents). -->
    <div class="col-start-2 col-span-2 flex min-w-0 items-center gap-2 md:contents">
      <!-- Proyecto -->
      <span
        class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground md:pr-3 md:text-[13px]"
        :title="task.is_personal ? t('privateProjects.lockTooltip') : (projectName || undefined)"
      >
        <UIcon
          :name="task.is_personal ? 'i-lucide-lock' : 'i-lucide-folder'"
          class="size-3.5 shrink-0 md:size-4"
        />
        <span class="truncate">{{ projectName || t('tasks.table.noProject') }}</span>
      </span>

      <!-- Estado (columna fija de la tabla en todas las listas) -->
      <span class="shrink-0 md:min-w-0">
        <span
          class="inline-flex h-[22px] max-w-full items-center rounded-full px-2 text-xs font-medium"
          :class="taskStatusPillClass(task.status)"
        >
          <span class="truncate">{{ t(statusMeta.labelKey) }}</span>
        </span>
      </span>

      <!-- Resp. (en el teléfono va al final, a la derecha) -->
      <span class="flex shrink-0 items-center max-md:order-last max-md:ml-auto">
        <TaskAssigneeAvatars
          popover
          :assignees="assignees"
          :max="2"
        />
      </span>

      <!-- Fecha límite (con el atajo para cambiarla) -->
      <span class="flex shrink-0 items-center md:justify-end">
        <TaskQuickDuePopover
          v-if="dueLabel && canEditDue"
          :task-id="task.id"
          :current-limit-day="limitDayOf(task)"
        >
          <button
            type="button"
            class="touch-target rounded-md px-1.5 py-0.5 font-mono text-xs tabular-nums transition-colors hover:bg-muted"
            :class="isOverdue ? 'text-danger font-medium' : 'text-muted-foreground hover:text-foreground'"
            :title="t('tasks.quickDue.title')"
            :aria-label="`${t('tasks.quickDue.title')}: ${dueLabel}`"
            @click.stop
            @keydown.enter.stop
            @keydown.space.stop
          >
            {{ dueLabel }}
          </button>
        </TaskQuickDuePopover>
        <span
          v-else-if="dueLabel"
          class="px-1.5 font-mono text-xs tabular-nums"
          :class="isOverdue ? 'text-danger font-medium' : 'text-muted-foreground'"
        >
          {{ dueLabel }}
        </span>
      </span>
    </div>

    <!-- ⋯ Más acciones -->
    <div class="row-start-1 col-start-3 flex justify-end md:row-auto md:col-auto md:justify-center">
      <UDropdownMenu
        :items="menuItems"
        :content="{ align: 'end' }"
      >
        <UButton
          icon="i-lucide-ellipsis"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          class="size-7 rounded-lg text-muted-foreground"
          :aria-label="t('tasks.table.actions')"
          @click.stop
          @keydown.enter.stop
          @keydown.space.stop
        />
      </UDropdownMenu>
    </div>
  </div>
</template>
