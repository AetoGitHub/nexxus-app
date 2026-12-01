<script setup lang="ts">
import TaskAssigneeAvatars from '~/features/tasks/components/shared/TaskAssigneeAvatars.vue'
import TaskStatusCircle from '~/features/tasks/components/shared/TaskStatusCircle.vue'
import TaskMentionBadge from '~/features/tasks/components/shared/TaskMentionBadge.vue'
import TaskTokenButton from '~/features/tasks/components/shared/TaskTokenButton.vue'
import TaskReviewButton from '~/features/tasks/components/shared/TaskReviewButton.vue'
import TaskReviewChip from '~/features/tasks/components/shared/TaskReviewChip.vue'
import TaskQuickDuePopover from '~/features/tasks/components/shared/TaskQuickDuePopover.vue'
import { useTaskMentions } from '~/features/tasks/composables/shared/useTaskMentions'
import { useTaskReviewState } from '~/features/tasks/composables/shared/useTaskReviewState'
import type { Task } from '~/features/tasks/types/task.types'
import { taskStatusPillClass } from '~/features/tasks/utils/task-format.util'
import { isQuickAdvanceBlocked, resolveQuickAdvance } from '~/features/tasks/utils/task-quick-advance.util'
import { TASK_TABLE_GRID } from '~/features/tasks/utils/task-table.util'
import { pushTaskDetail } from '~/features/tasks/utils/task-detail-nav.util'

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
const reviewed = computed(() => isReviewed(props.task))
/** Backlog y archivadas: sin atajos ("Revisada" ni token); de la marca solo se muestra el chip. */
const isArchivedTask = computed(() => props.archivedView || props.task.archived === true)
const reviewReadonly = computed(() => props.task.status === 'backlog' || props.task.backlog === true || isArchivedTask.value)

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

/** Nombre largo → primera palabra + «…» (el tooltip trae el completo). */
const PROJECT_NAME_MAX = 14
const shortProjectName = computed(() => {
  const name = projectName.value
  if (name.length <= PROJECT_NAME_MAX) {
    return name
  }
  const firstWord = name.split(/\s+/)[0] ?? name
  return `${firstWord.length > PROJECT_NAME_MAX ? firstWord.slice(0, PROJECT_NAME_MAX) : firstWord}…`
})

/** 📎 / 💬: abre la página de la tarea directo en Documentos o en Mensajes. */
const router = useRouter()
const route = useRoute()
function openAt(section: 'documents' | 'messages') {
  void pushTaskDetail(router, route, props.task.id, section === 'documents' ? { tab: 'documents' } : { panel: 'messages' })
}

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
    class="group relative grid grid-cols-[28px_minmax(0,1fr)_auto] items-center h-16 content-center gap-x-2 gap-y-1 overflow-hidden px-2 md:h-11 md:gap-y-0 cursor-pointer transition-colors hover:bg-input/60 focus-visible:outline-none focus-visible:bg-input/60"
    :class="[TASK_TABLE_GRID, mentionsMe ? 'task-mention-me' : '', selected ? 'bg-aeto-teal-light/60' : '', reviewed ? 'opacity-75' : '']"
    @click="onSelect"
    @keydown.enter.self.prevent="onSelect"
    @keydown.space.self.prevent="onSelect"
  >
    <!-- ○ Avanzar a la siguiente fase (o aprobar directo en «Por aprobar»). -->
    <div class="row-span-2 flex items-center justify-center self-center md:row-span-1">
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
    <div class="flex min-w-0 items-center gap-1.5 max-md:col-span-2 max-md:row-start-1 max-md:col-start-2">
      <span
        class="min-w-0 text-[13px] font-medium leading-[18px] truncate"
        :class="task.status === 'complete' ? 'text-muted-foreground line-through' : 'text-foreground'"
      >
        <MentionText :text="task.short_description" />
      </span>
      <!-- 📎 archivos / 💬 mensajes (has_files / has_messages del backend): abren la tarea en esa sección. -->
      <span
        v-if="task.has_files || task.has_messages"
        class="flex shrink-0 items-center gap-0.5"
      >
        <UTooltip
          v-if="task.has_files"
          :text="t('tasks.table.hasFiles')"
        >
          <button
            type="button"
            class="inline-flex size-6 items-center justify-center rounded-md bg-aeto-teal/15 text-aeto-teal-dark transition-colors hover:bg-aeto-teal/25"
            :aria-label="t('tasks.table.hasFiles')"
            @click.stop="openAt('documents')"
          >
            <UIcon name="i-lucide-file-text" class="size-3.5" />
          </button>
        </UTooltip>
        <UTooltip
          v-if="task.has_messages"
          :text="t('tasks.table.hasMessages')"
        >
          <button
            type="button"
            class="inline-flex size-6 items-center justify-center rounded-md bg-aeto-teal/15 text-aeto-teal-dark transition-colors hover:bg-aeto-teal/25"
            :aria-label="t('tasks.table.hasMessages')"
            @click.stop="openAt('messages')"
          >
            <UIcon name="i-lucide-message-circle" class="size-3.5" />
          </button>
        </UTooltip>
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
          class="inline-flex size-[18px] items-center justify-center rounded-full bg-muted text-muted-foreground max-md:hidden"
          :title="t(typeMeta.labelKey)"
          :aria-label="t(typeMeta.labelKey)"
        >
          <UIcon :name="typeMeta.icon" class="size-3" />
        </span>
        <span
          v-if="closeApprovalsProgress"
          class="inline-flex h-[18px] items-center gap-0.5 rounded-full bg-warning/15 px-1.5 font-mono text-[11px] font-medium text-warning-text max-md:hidden"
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
      </span>
    </div>

    <!-- Segundo renglón en el teléfono (proyecto · estado · fecha … responsables); columnas propias desde md
         (display: contents). -->
    <div class="col-start-2 col-span-2 flex min-w-0 flex-nowrap items-center gap-x-2 overflow-hidden md:contents">
      <!-- Proyecto: alineado a la izquierda; si el nombre es largo se abrevia a su primera palabra y el cursor muestra
           el nombre completo. -->
      <span class="flex min-w-0 items-center md:px-2">
        <UTooltip
          :text="projectName ? (task.is_personal ? `${projectName} · ${t('privateProjects.lockTooltip')}` : projectName) : undefined"
          :disabled="!projectName"
          :content="{ side: 'top' }"
        >
          <span class="flex min-w-0 max-w-full items-center gap-1.5 text-xs text-muted-foreground md:text-[13px]">
            <UIcon
              :name="task.is_personal ? 'i-lucide-lock' : 'i-lucide-folder'"
              class="size-3.5 shrink-0 md:size-4"
            />
            <span class="truncate">{{ projectName ? shortProjectName : t('tasks.table.noProject') }}</span>
          </span>
        </UTooltip>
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

      <!-- Responsable: avatares centrados (uno o varios); hover con todos los asignados. En el teléfono, a la derecha. -->
      <span class="flex shrink-0 items-center max-md:order-last max-md:ml-auto md:justify-center">
        <TaskAssigneeAvatars
          popover
          :assignees="assignees"
          :max="2"
        />
      </span>

      <!-- Fecha límite (con el atajo para cambiarla) -->
      <span class="flex shrink-0 items-center whitespace-nowrap md:justify-center">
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

    <!-- Acciones (pegaditas): 👆 dar token · 👁 marcar revisada · ↗ ver la tarea (· 🗑 eliminar en archivadas). -->
    <div
      class="hidden items-center justify-center gap-0.5 md:flex"
      @click.stop
    >
      <TaskTokenButton
        v-if="!isArchivedTask"
        :task-id="task.id"
        :count="task.tokens_count"
      />
      <TaskReviewButton
        v-if="!reviewReadonly"
        :task-id="task.id"
        :reviewed-at="task.reviewed_at"
      />
      <UTooltip :text="t('tasks.rowMenu.open')">
        <UButton
          icon="i-lucide-square-arrow-out-up-right"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          class="size-7 rounded-lg text-muted-foreground hover:text-foreground pointer-coarse:size-9"
          :aria-label="t('tasks.rowMenu.open')"
          @click="onSelect"
        />
      </UTooltip>
      <UTooltip
        v-if="canDelete"
        :text="t('tasks.rowMenu.delete')"
      >
        <UButton
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          size="xs"
          square
          class="size-7 rounded-lg pointer-coarse:size-9"
          :aria-label="t('tasks.rowMenu.delete')"
          @click="emit('delete', task.id)"
        />
      </UTooltip>
    </div>
  </div>
</template>
