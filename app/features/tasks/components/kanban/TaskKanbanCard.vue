<script setup lang="ts">
import TaskAssigneeAvatars from '~/features/tasks/components/shared/TaskAssigneeAvatars.vue'
import TaskStatusCircle from '~/features/tasks/components/shared/TaskStatusCircle.vue'
import { QUICK_ADVANCE_KEY } from '~/features/tasks/composables/shared/useQuickAdvanceTask'
import TaskMentionBadge from '~/features/tasks/components/shared/TaskMentionBadge.vue'
import TaskTokenButton from '~/features/tasks/components/shared/TaskTokenButton.vue'
import TaskReviewButton from '~/features/tasks/components/shared/TaskReviewButton.vue'
import TaskReviewChip from '~/features/tasks/components/shared/TaskReviewChip.vue'
import { useTaskMentions } from '~/features/tasks/composables/shared/useTaskMentions'
import { useTaskReviewState } from '~/features/tasks/composables/shared/useTaskReviewState'
import type { Task } from '~/features/tasks/types/task.types'
import TaskQuickDuePopover from '~/features/tasks/components/shared/TaskQuickDuePopover.vue'
import { pushTaskDetail } from '~/features/tasks/utils/task-detail-nav.util'
import { usePhoneLayout } from '~/shared/composables/useLandscapePhone'

const props = withDefaults(
  defineProps<{
    task: Task
    columnId: string | number
    selected?: boolean
    dragging?: boolean
    draggable?: boolean
    /** «Creadas por mí»: sin avance rápido de fase (solo los asignados la mueven) y «Sin asignar» si no tiene asignados. */
    delegated?: boolean
  }>(),
  {
    selected: false,
    dragging: false,
    draggable: true,
    delegated: false,
  },
)

const emit = defineEmits<{
  select: [taskId: number]
  dragStart: [payload: { taskId: number, columnId: string | number }]
  dragEnd: []
}>()

const { t } = useI18n()
const { user, isSuperuser } = useAuth()
const {
  typeMeta,
  priorityMeta,
  // requiresAttention, // oculto de momento: genera confusión
  closeApprovalsProgress,
  assignees,
  projectName,
  isOverdue,
  dueLabel,
} = useTaskCardPresentation(() => props.task)
const { mentionsMe } = useTaskMentions(() => props.task.mentions)
const { isReviewed } = useTaskReviewState()
const reviewed = computed(() => isReviewed(props.task))
/** En backlog la marca solo se muestra (ahí no se reordena). */
const reviewReadonly = computed(() => props.task.status === 'backlog' || props.task.backlog === true)

// Solo hay círculo cuando el tablero lo provee (no en Pendientes de aprobación).
const quickAdvance = inject(QUICK_ADVANCE_KEY, null)
// Mover la tarea (arrastrarla o con el círculo) es editarla: sin `task.can_update` el círculo solo muestra el estatus.
const { can } = usePermissions()
const canMove = computed(() => can('task', 'update'))
const advanceStep = computed(() => (canMove.value ? quickAdvance?.stepOf(props.task) ?? null : null))
const advanceBlocked = computed(() => canMove.value && (quickAdvance?.isBlocked(props.task) ?? false))

const didDrag = ref(false)

/**
 * Teléfono (vertical u horizontal): las acciones (token · revisada · abrir, y 📎 / 💬) van en un renglón ANTES del
 * nombre, y el nombre usa el ancho completo de la tarjeta con hasta 4 renglones (~150 caracteres) antes de los «…».
 */
const isPhone = usePhoneLayout()

const [DefineFileButtons, ReuseFileButtons] = createReusableTemplate<{ vertical: boolean }>()
const [DefineReview, ReuseReview] = createReusableTemplate()

/** Mover la tarea de columna cambia su estado: solo quien participa en ella puede hacerlo. */
const isDraggable = computed(() =>
  props.draggable && canMove.value && (props.task.backlog === true || isTaskParticipant(props.task, user.value?.id)),
)

/**
 * Atajo: clic en la fecha para cambiarla sin abrir la tarea (misma regla que editar). En «Creadas por mí» todas son
 * mías (la lista no trae `created_by`), así que también puedo cambiarla mientras siga viva.
 */
const canEditDue = computed(() =>
  // `task.can_update_date`: sin él la fecha solo se muestra y no abre el calendario.
  can('task', 'update_date')
  && (
    canQuickEditDueDate(props.task, user.value?.id, isSuperuser.value)
    || (props.delegated && props.task.status !== 'complete' && props.task.archived !== true && props.task.backlog !== true)
  ),
)

/** 📎 / 💬: abre la página de la tarea directo en Documentos o en Mensajes. */
const router = useRouter()
const route = useRoute()
function openAt(section: 'documents' | 'messages') {
  void pushTaskDetail(router, route, props.task.id, section === 'documents' ? { tab: 'documents' } : { panel: 'messages' })
}

function onSelect() {
  if (didDrag.value) {
    didDrag.value = false
    return
  }
  emit('select', props.task.id)
}

/**
 * Un toque/clic que empieza en un control de la ficha (`data-no-drag`, p. ej. "Revisada") no debe arrastrarla:
 * el dragstart lo recibe la tarjeta, así que se recuerda dónde empezó el puntero.
 */
const pointerOnControl = ref(false)

function onPointerDownCapture(event: PointerEvent) {
  pointerOnControl.value = event.target instanceof Element && event.target.closest('[data-no-drag]') != null
}

function onDragStart(event: DragEvent) {
  if (!isDraggable.value || pointerOnControl.value) {
    event.preventDefault()
    return
  }
  didDrag.value = true
  if (!event.dataTransfer) {
    return
  }
  event.dataTransfer.setData('application/x-nexxus-task', String(props.task.id))
  event.dataTransfer.setData('application/x-nexxus-from-column', String(props.columnId))
  event.dataTransfer.effectAllowed = 'move'
  emit('dragStart', { taskId: props.task.id, columnId: props.columnId })
}

function onDragEnd() {
  emit('dragEnd')
}
</script>

<template>
  <!-- 📎 archivos / 💬 mensajes (has_files / has_messages): abren la tarea en esa sección. -->
  <DefineFileButtons v-slot="{ vertical }">
    <span
      v-if="task.has_files || task.has_messages"
      class="flex shrink-0 items-center gap-0.5"
      :class="vertical ? 'flex-col' : ''"
    >
      <!-- Archivo primero y mensaje después (si no hay archivo, el mensaje va primero). -->
      <button
        v-if="task.has_files"
        type="button"
        draggable="false"
        data-no-drag
        class="inline-flex items-center justify-center rounded-md bg-aeto-teal/15 text-aeto-teal-dark transition-colors hover:bg-aeto-teal/25"
        :class="vertical ? 'size-[18px]' : 'size-6'"
        :title="t('tasks.table.hasFiles')"
        :aria-label="t('tasks.table.hasFiles')"
        @click.stop="openAt('documents')"
      >
        <UIcon name="i-lucide-file-text" :class="vertical ? 'size-3' : 'size-3.5'" />
      </button>
      <button
        v-if="task.has_messages"
        type="button"
        draggable="false"
        data-no-drag
        class="inline-flex items-center justify-center rounded-md bg-aeto-teal/15 text-aeto-teal-dark transition-colors hover:bg-aeto-teal/25"
        :class="vertical ? 'size-[18px]' : 'size-6'"
        :title="t('tasks.table.hasMessages')"
        :aria-label="t('tasks.table.hasMessages')"
        @click.stop="openAt('messages')"
      >
        <UIcon name="i-lucide-message-circle" :class="vertical ? 'size-3' : 'size-3.5'" />
      </button>
    </span>
  </DefineFileButtons>

  <!-- Una sola ✓✓: clic = marcar (siempre vuelve a marcar); revisada, el cursor muestra la hora y la ✕ para quitarla.
       En backlog solo se muestra. -->
  <DefineReview>
    <TaskReviewButton
      v-if="!reviewReadonly"
      :task-id="task.id"
      :reviewed-at="task.reviewed_at"
    />
    <TaskReviewChip
      v-else
      :task-id="task.id"
      :reviewed-at="task.reviewed_at"
    />
  </DefineReview>

  <div
    data-kanban-card
    :draggable="isDraggable"
    :class="[isDraggable ? 'cursor-grab active:cursor-grabbing' : '', dragging ? 'opacity-40' : '']"
    @pointerdown.capture="onPointerDownCapture"
    @dragstart="onDragStart"
    @dragend="onDragEnd"
  >
    <!-- Tarjeta de la maqueta UX-04: título · 📁 proyecto · [pills] ··· fecha · avatar.
         div en vez de button: dentro van botones (token, fecha, revisada) y un button no puede anidar otro. -->
    <div
      role="button"
      tabindex="0"
      class="relative w-full cursor-pointer text-left max-h-[168px] overflow-hidden rounded-[10px] border border-border bg-card p-3 flex flex-col gap-2.5 text-foreground max-md:max-h-none max-md:gap-2 landscape-phone:max-h-none landscape-phone:gap-1 landscape-phone:p-2 hover:border-border-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      :class="[selected ? 'border-aeto-teal/50! bg-aeto-teal-light/30!' : '', mentionsMe ? 'task-mention-me' : '', reviewed ? 'opacity-75' : '']"
      @click="onSelect"
      @keydown.enter.self.prevent="onSelect"
      @keydown.space.self.prevent="onSelect"
    >
      <!-- 0. Teléfono: acciones antes del nombre (👆 token · ✓✓ revisada · ↗ abrir … 📎 💬). -->
      <div
        v-if="isPhone"
        class="flex h-6 items-center gap-1 text-xs landscape-phone:h-5 landscape-phone:text-[11px]"
      >
        <TaskTokenButton
          :task-id="task.id"
          :count="task.tokens_count"
        />
        <ReuseReview />
        <button
          type="button"
          draggable="false"
          data-no-drag
          class="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          :title="t('tasks.rowMenu.open')"
          :aria-label="t('tasks.rowMenu.open')"
          @click.stop="emit('select', task.id)"
        >
          <UIcon name="i-lucide-square-arrow-out-up-right" class="size-4" />
        </button>
        <span class="flex-1" aria-hidden="true" />
        <ReuseFileButtons :vertical="false" />
      </div>

      <!-- 1. Título (con el círculo de avance rápido cuando el tablero lo ofrece). -->
      <div class="flex items-start gap-2">
        <TaskStatusCircle
          v-if="quickAdvance && !delegated"
          class="mt-px"
          :status="task.status"
          :step="advanceStep"
          :blocked="advanceBlocked"
          :loading="quickAdvance.isAdvancing(task.id)"
          @advance="quickAdvance.advance(task)"
        />
        <p
          class="min-w-0 flex-1 text-[13px] font-medium leading-[18px] landscape-phone:text-xs landscape-phone:leading-4"
          :class="isPhone ? 'line-clamp-4' : 'line-clamp-3'"
          :title="task.short_description"
        >
          <MentionText :text="task.short_description" />
        </p>
        <!-- Computadora: 📎 / 💬 al final del nombre, uno abajo del otro (en el teléfono van en el renglón de acciones). -->
        <ReuseFileButtons
          v-if="!isPhone"
          :vertical="true"
        />
      </div>

      <!-- 2. Proyecto: carpeta (o candado si es privado) + nombre, en texto tenue. Celular acostado: se omite para que
           quepan más tarjetas (el proyecto sigue en el detalle). -->
      <span
        class="flex h-4 min-w-0 items-center gap-1.5 text-xs text-muted-foreground landscape-phone:hidden"
        :title="projectName ? (task.is_personal ? `${projectName} · ${t('privateProjects.lockTooltip')}` : projectName) : undefined"
        :aria-label="task.is_personal ? `${t('tasks.projectName', { name: projectName })} · ${t('privateProjects.lockAria')}` : t('tasks.projectName', { name: projectName })"
      >
        <UIcon
          :name="task.is_personal ? 'i-lucide-lock' : 'i-lucide-folder'"
          class="size-3.5 shrink-0"
        />
        <span class="min-w-0 flex-1 truncate">{{ projectName || t('tasks.table.noProject') }}</span>
        <!-- @ menciones: a la derecha del proyecto (no le quita espacio a la fecha de abajo). -->
        <span
          v-if="task.mentions?.length"
          class="flex shrink-0 items-center"
          data-no-drag
        >
          <TaskMentionBadge
            :mentions="task.mentions"
            size="xs"
          />
        </span>
      </span>

      <!-- 3. Uno tras otro: renglón de pills (estatus primero) y abajo el renglón de token · fecha · revisar · responsables.
           Las pills nunca se parten en dos líneas. -->
      <div class="flex flex-col gap-2 text-xs landscape-phone:gap-1">
        <div class="flex h-[22px] flex-nowrap items-center gap-1 overflow-hidden [&>*]:shrink-0 [&>*]:whitespace-nowrap landscape-phone:h-[18px] landscape-phone:text-[10px] landscape-phone:[&>*]:h-[18px]! landscape-phone:[&>*]:px-1.5!">
          <span
            class="inline-flex h-[22px] items-center rounded-full px-2 font-medium"
            :class="taskStatusPillClass(task.status)"
          >{{ t(taskStatusMeta(task.status).labelKey) }}</span>
          <span
            v-if="priorityMeta"
            class="inline-flex h-[22px] items-center gap-1 rounded-full px-2 font-medium"
            :class="task.priority === 'urgent'
              ? 'bg-danger-soft text-danger'
              : 'bg-warning/15 text-warning-text'"
          >
            <UIcon name="i-lucide-flag" class="size-3 shrink-0" />
            {{ t(priorityMeta.labelKey) }}
          </span>
          <!-- Tipo solo si no es el de siempre (manual). -->
          <span
            v-if="task.type !== 'manual'"
            class="inline-flex h-[22px] items-center gap-1 rounded-full bg-muted px-2 font-medium text-muted-foreground"
            :title="t(typeMeta.labelKey)"
          >
            <UIcon :name="typeMeta.icon" class="size-3 shrink-0" />
            <span class="max-sm:sr-only">{{ t(typeMeta.labelKey) }}</span>
          </span>
          <span
            v-if="closeApprovalsProgress"
            class="inline-flex h-[22px] items-center gap-1 rounded-full bg-warning/15 px-2 font-mono font-medium text-warning-text"
            :aria-label="t('tasks.toUpdate.closeApprovalsProgress', {
              closed: closeApprovalsProgress.closed,
              total: closeApprovalsProgress.total,
            })"
          >
            <UIcon name="i-lucide-check-check" class="size-3 shrink-0" />
            {{ closeApprovalsProgress.closed }}/{{ closeApprovalsProgress.total }}
          </span>
        </div>

        <div class="flex h-6 items-center gap-1.5 landscape-phone:h-5 landscape-phone:text-[11px]">
          <!-- En el teléfono el token y la revisada van arriba, antes del nombre. -->
          <TaskTokenButton
            v-if="!isPhone"
            :task-id="task.id"
            :count="task.tokens_count"
          />
          <!-- Atajo: cambiar la fecha límite sin abrir la tarea (solo quien puede editarla). -->
          <TaskQuickDuePopover
            v-if="dueLabel && canEditDue"
            :task-id="task.id"
            :current-limit-day="limitDayOf(task)"
          >
            <button
              type="button"
              draggable="false"
              data-no-drag
              class="touch-target rounded-md px-1 py-0.5 font-mono tabular-nums transition-colors hover:bg-muted"
              :class="isOverdue ? 'text-danger' : 'text-muted-foreground hover:text-foreground'"
              :title="t('tasks.quickDue.title')"
              :aria-label="`${t('tasks.quickDue.title')}: ${dueLabel}`"
              @click.stop
              @keydown.enter.stop
              @keydown.space.stop
              @mousedown.stop
            >
              {{ dueLabel }}
            </button>
          </TaskQuickDuePopover>
          <span
            v-else-if="dueLabel"
            class="px-1 font-mono tabular-nums"
            :class="isOverdue ? 'text-danger' : 'text-muted-foreground'"
          >
            {{ dueLabel }}
          </span>
          <ReuseReview v-if="!isPhone" />
          <span class="flex-1" aria-hidden="true" />
          <span
            v-if="delegated && !assignees.length"
            class="inline-flex size-6 items-center justify-center rounded-full bg-input text-muted-foreground"
            :title="t('tasks.kanban.unassigned')"
            :aria-label="t('tasks.kanban.unassigned')"
          >
            <UIcon name="i-lucide-user-x" class="size-3.5" />
          </span>
          <TaskAssigneeAvatars
            v-else
            :assignees="assignees"
            :max="2"
          />
        </div>
      </div>
    </div>

  </div>
</template>
