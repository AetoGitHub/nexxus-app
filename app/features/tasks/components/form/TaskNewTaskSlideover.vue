<script setup lang="ts">
import type { DropdownMenuItem, FormSubmitEvent } from '@nuxt/ui'
import { useQueryClient } from '@tanstack/vue-query'
import type {
  CloseTaskProcessStatus,
  CreateTaskSubtaskPayload,
  NewTaskFormType,
  ReturnTaskProcessTarget,
  TaskEffort,
  TaskGroupBy,
  TaskView,
  UpdateTaskPayload,
} from '~/features/tasks/types/task.types'
import { useCreateTask } from '~/features/tasks/composables/form/useCreateTask'
import { useCreateBacklogTask } from '~/features/tasks/composables/form/useCreateBacklogTask'
import { usePromoteBacklogTask } from '~/features/tasks/composables/form/usePromoteBacklogTask'
import { useUpdateTask } from '~/features/tasks/composables/form/useUpdateTask'
import { useUpdateBacklogTask } from '~/features/tasks/composables/form/useUpdateBacklogTask'
import { useUpdateTaskFiles } from '~/features/tasks/composables/form/useUpdateTaskFiles'
import { useProjectsDropdown } from '~/features/tasks/composables/shared/useProjectsDropdown'
import { useAllUsersDropdown } from '~/features/tasks/composables/shared/useAllUsersDropdown'
import { useUsersDropdown } from '~/features/tasks/composables/shared/useUsersDropdown'
import { useTaskDetail } from '~/features/tasks/composables/form/useTaskDetail'
import { useMentionCompany } from '~/features/tasks/composables/shared/useMentionCompany'
import { usePrivateProjects } from '~/features/projects/composables/usePrivateProjects'
import { useAssignSelfToNewTask } from '~/features/tasks/composables/shared/useAssignSelfToNewTask'
import { useFirebaseUpload } from '~/shared/composables/useFirebaseUpload'
import TaskAttachmentsField from '~/features/tasks/components/form/TaskAttachmentsField.vue'
import TaskMoreTasksField from '~/features/tasks/components/form/TaskMoreTasksField.vue'
import TaskProjectOptionLabel from '~/features/tasks/components/form/TaskProjectOptionLabel.vue'
import TaskVoiceButton from '~/features/tasks/components/form/TaskVoiceButton.vue'
import type { VoiceTaskCatalogItem, VoiceTaskResponse } from '~/features/tasks/types/voice-task.types'
import {
  resolveVoiceEffort,
  resolveVoiceTaskType,
  toVoiceProjects,
  toVoiceUsers,
  voiceSubtaskRows,
} from '~/features/tasks/utils/form/voice-task.util'
import TaskSubtasksField from '~/features/tasks/components/form/TaskSubtasksField.vue'
import TaskSubtaskChecklist from '~/features/tasks/components/form/TaskSubtaskChecklist.vue'
import TaskCreatedByBadge from '~/features/tasks/components/shared/TaskCreatedByBadge.vue'
import TaskTokenButton from '~/features/tasks/components/shared/TaskTokenButton.vue'
import TaskReviewButton from '~/features/tasks/components/shared/TaskReviewButton.vue'
import TaskReviewChip from '~/features/tasks/components/shared/TaskReviewChip.vue'
import TaskArchiveProcessModal from '~/features/tasks/components/form/TaskArchiveProcessModal.vue'
import TaskArchiveRepeatModal from '~/features/tasks/components/form/TaskArchiveRepeatModal.vue'
import TaskUnarchiveProcessModal from '~/features/tasks/components/form/TaskUnarchiveProcessModal.vue'
import TaskMessenger from '~/features/tasks/components/form/TaskMessenger.vue'
import TaskAssigneeAvatars from '~/features/tasks/components/shared/TaskAssigneeAvatars.vue'
import { useTaskReview } from '~/features/tasks/composables/shared/useTaskReview'
import { useTaskReviewState } from '~/features/tasks/composables/shared/useTaskReviewState'
import { useTaskTokens } from '~/features/tasks/composables/shared/useTaskTokens'
import { useTaskTokenCooldown } from '~/features/tasks/composables/shared/useTaskTokenCooldown'
import TaskReopenProcessModal from '~/features/tasks/components/form/TaskReopenProcessModal.vue'
import TaskHistoryModal from '~/features/tasks/components/form/TaskHistoryModal.vue'
import TaskReturnProcessModal from '~/features/tasks/components/form/TaskReturnProcessModal.vue'
import TaskReviewDecisionModal from '~/features/tasks/components/form/TaskReviewDecisionModal.vue'
import { useTaskProcessActions } from '~/features/tasks/composables/shared/useTaskProcessActions'
import TaskDatePicker from '~/features/tasks/components/shared/TaskDatePicker.vue'
import TaskDueDateChips from '~/features/tasks/components/form/TaskDueDateChips.vue'
import TaskRepeatConfigFields from '~/features/tasks/components/form/TaskRepeatConfigFields.vue'
import {
  buildCreateBacklogTaskPayload,
  buildCreateTaskPayload,
  buildPromoteBacklogTaskPayload,
  buildUpdateBacklogTaskPayload,
  buildUpdateTaskPayload,
  createEmptySubtaskRow,
  resolveMoreTaskNames,
  findCloseApprovalForUser,
  findPendingCloseApproval,
  taskDetailToFormInput,
  type NewTaskFormInput,
  type MoreTaskFormRow,
  type SubtaskFormRow,
} from '~/features/tasks/utils/form/task-form.util'
import {
  applyNewTaskFormDefaults,
  type NewTaskFormDefaults,
} from '~/features/tasks/utils/form/new-task-defaults.util'
import {
  createDefaultRepeatConfig,
  isRepeatConfigComplete,
} from '~/features/tasks/utils/form/repeat-config.util'
import {
  buildBacklogUploadDirectory,
  buildTaskDocumentsUploadDirectory,
  buildTaskSubtaskUploadDirectory,
  buildTaskUploadFileName,
} from '~/features/tasks/utils/form/task-file-upload.util'
import { taskAssigneeName, taskStatusMeta, taskStatusPillClass } from '~/features/tasks/utils/task-format.util'
import { personInitials } from '~/features/tasks/utils/task-initials.util'
import type { ToUpdateSectionId } from '~/features/to-update/types/to-update.types'

interface NewTaskFormState extends NewTaskFormInput {
  volumeCountWhat: string
  volumePeriodGoal: string
  volumePointsPerUnit: string
  volumeVerifyDates: boolean
  volumeRejectDuplicates: boolean
  volumeNexxaAiAnalysis: boolean
  setAsMaster: boolean
  applyToAll: boolean
}

const open = defineModel<boolean>('open', { default: false })
const taskId = defineModel<number | null>('taskId', { default: null })

const props = withDefaults(
  defineProps<{
    view?: TaskView
    groupBy?: TaskGroupBy
    /** Prefills al crear (proyecto / usuario / grupo desde columna Kanban). */
    initialDefaults?: NewTaskFormDefaults | null
    /** Modo autorización desde pending-approval. */
    authorizeMode?: boolean
    /** Sección de pending-approval desde la que se abrió el detalle. */
    toUpdateSection?: ToUpdateSectionId | null
    /** Id de la tarea cuando el detalle se abrió arrastrando Backlog → Pendiente en Kanban. */
    promotingBacklogTaskId?: number | null
    /** Tarea dictada con el atajo de voz: el formulario se abre ya rellenado con ella. */
    voiceDraft?: VoiceTaskResponse | null
    /**
     * Selector CSS de un elemento de la página que sigue siendo interactivo mientras el detalle está abierto
     * (p. ej. la lista de tareas del Dashboard fijada a su izquierda). Con él el panel no es modal: sin overlay y
     * sin cerrarse al hacer clic en ese elemento; un clic en cualquier otro lado lo cierra como siempre.
     */
    outsideInteractiveSelector?: string | null
    /** Página de la tarea: texto del enlace «← …» (la vista desde la que se abrió). */
    backLabel?: string
    /** Página de la tarea: pestaña inicial (📎 de las listas abre Documentos). */
    initialTab?: 'info' | 'subtasks' | 'documents' | 'history'
    /** Página de la tarea: en el teléfono, arrancar en Mensajes (💬 de las listas). */
    initialPanel?: 'detail' | 'messages'
  }>(),
  {
    view: 'list',
    groupBy: 'all',
    initialDefaults: null,
    authorizeMode: false,
    toUpdateSection: null,
    promotingBacklogTaskId: null,
    voiceDraft: null,
    outsideInteractiveSelector: null,
    backLabel: undefined,
    initialTab: undefined,
    initialPanel: undefined,
  },
)

const emit = defineEmits<{
  /** Página de la tarea: «← Regresar». */
  back: []
  /** Página de la tarea: la tarea ya no se puede ver aquí (archivada, sin acceso): regresar a la vista anterior. */
  leave: []
}>()

const { t } = useI18n()
const { user, managedGroups, organization, selectedCompanyId, isSuperuser } = useAuth()
// Editar (`task.can_update`) y archivar/restaurar (`task.can_delete`); el backend también lo valida.
const { can } = usePermissions()
const toast = useToast()
const queryClient = useQueryClient()

const formId = 'new-task-form'
const submitError = ref('')
const reviewDecisionModalOpen = ref(false)
const reopenProcessModalOpen = ref(false)
const returnProcessModalOpen = ref(false)
const returnProcessTarget = ref<ReturnTaskProcessTarget>('backlog')
const archiveProcessModalOpen = ref(false)
const archiveRepeatModalOpen = ref(false)
const unarchiveProcessModalOpen = ref(false)
const historyModalOpen = ref(false)
/** Con taskId el slideover es detalle (view-only salvo modo edición). */
const isDetailView = computed(() => taskId.value != null)
const isEditing = ref(false)
/**
 * Modo "promover backlog a pendiente": edición completa con todos los campos
 * y footer con "Enviar a pendiente" como submit. Arranca en true si el detalle
 * se abrió por drag Backlog → Pendiente en Kanban; también se activa al dar
 * clic en "Enviar a pendiente" desde el detalle normal de una tarea backlog.
 */
const isPromotingBacklog = ref(false)
/** Evita que el watcher de hidratación pise ediciones en curso tras el primer prefill. */
const hasHydratedDetail = ref(false)
/** Campos bloqueados: detalle sin edición activa. */
const isReadOnly = computed(() => isDetailView.value && !isEditing.value)
/** En mobile: panel visible (mensajes o detalle). En sm+ se muestran ambos. */
const mobilePanel = ref<'detail' | 'messages'>('detail')
/** Modo creación rápida en backlog: solo name/description/project, type fijo en manual. */
const isBacklog = ref(false)

/**
 * Responsables opcionales de un backlog nuevo (y de sus `more_tasks`). Aparte de `state.assignedTo`: el backlog nace
 * sin dueño por defecto y el interruptor «Agregarme a mí» (que precarga `assignedTo`) no debe asignarlo sin querer.
 */
const backlogAssignedTo = ref<number[]>([])

/** Hoy en CDMX (YYYY-MM-DD) para deshabilitar días pasados: la tarea vence en ese día, no en el del navegador. */
const minDueDate = computed(() => businessToday())

const { mutateAsync: createTask, isPending } = useCreateTask()
const { mutateAsync: createBacklogTask, isPending: isCreatingBacklog } = useCreateBacklogTask()
const { mutateAsync: promoteBacklogTask, isPending: isPromotingBacklogTask } = usePromoteBacklogTask()
const { mutateAsync: updateTask, isPending: isUpdating } = useUpdateTask()
const { mutateAsync: updateBacklogTask, isPending: isUpdatingBacklog } = useUpdateBacklogTask()
const { mutateAsync: updateTaskFiles } = useUpdateTaskFiles()
const { uploadFile, uploadFileWithPreview } = useFirebaseUpload()
const taskDetailQuery = useTaskDetail(() => (open.value ? taskId.value : null))
/** Preferencia persistida del switch "Agregarme a mí" al crear una tarea. */
const assignSelfOnCreate = useAssignSelfToNewTask()

/**
 * El switch "Agregarme a mí" se ofrece al crear una tarea y también al enviar un backlog a pendiente (mismo campo
 * "Asignado a"); en el detalle normal de una tarea no.
 */
const showAssignSelfSwitch = computed(() => !isDetailView.value || isPromotingBacklog.value)

/**
 * Al crear, el switch refleja la preferencia guardada; al promover un backlog refleja si yo ya estoy en "Asignado a"
 * (la promoción me precarga como asignado), sin tocar esa preferencia.
 */
const assignSelfChecked = computed(() => {
  const currentUserId = user.value?.id
  return isPromotingBacklog.value
    ? currentUserId != null && state.assignedTo.includes(currentUserId)
    : assignSelfOnCreate.value
})

/** Sincroniza el switch con `state.assignedTo` mientras se crea una tarea o se promueve un backlog. */
function onToggleAssignSelf(value: boolean) {
  if (!isPromotingBacklog.value) {
    assignSelfOnCreate.value = value
  }
  const currentUserId = user.value?.id
  if ((isDetailView.value && !isPromotingBacklog.value) || currentUserId == null) {
    return
  }
  state.assignedTo = value
    ? (state.assignedTo.includes(currentUserId) ? state.assignedTo : [...state.assignedTo, currentUserId])
    : state.assignedTo.filter(id => id !== currentUserId)
}

/** Documentos (TaskFile) locales aún no subidos a Firebase; se suben al confirmar el submit. */
const pendingAttachments = ref<File[]>([])
/** URLs ya subidas a Firebase (documentos existentes al editar una tarea). */
const existingAttachments = ref<string[]>([])
const isAttachingFiles = ref(false)

/**
 * Subtareas del formulario de creación (viajan anidadas en el POST de la
 * tarea); ver `TaskSubtasksField`. En el detalle de una tarea ya existente el
 * checklist lo maneja `TaskSubtaskChecklist` con sus propios endpoints.
 */
const subtaskRows = ref<SubtaskFormRow[]>([])

/** Nombres de las tareas extra (`more_tasks`) que se crean con el mismo cuerpo; solo al crear (normal o backlog). */
const moreTaskRows = ref<MoreTaskFormRow[]>([])

/**
 * Lo que entendió la IA al dictar la tarea por voz: la transcripción y, si dudó de algo (`needs_review`), sus dudas.
 * La tarea nunca se crea sola: el formulario se rellena y la persona la confirma con «Crear tarea».
 */
const voiceReview = ref<Pick<VoiceTaskResponse, 'transcript' | 'ambiguities' | 'needs_review'> | null>(null)
/**
 * Transcripción de lo dictado: viaja en `voice_text` (y marca `created_by_voice`) al crear la tarea. A diferencia de
 * `voiceReview`, no se borra al cerrar el aviso: la tarea sigue siendo "creada por voz" aunque se descarte el aviso.
 */
const voiceText = ref('')
const isUploadingSubtaskImages = ref(false)

const isSaving = computed(() =>
  isPending.value
  || isCreatingBacklog.value
  || isPromotingBacklogTask.value
  || isUpdating.value
  || isUpdatingBacklog.value
  || isAttachingFiles.value
  || isUploadingSubtaskImages.value,
)

/** El detalle abierto es una tarea de backlog (aún no promovida a pendiente). */
const isBacklogTask = computed(() => taskDetailQuery.data.value?.backlog === true)

/**
 * Backlog: al crear (toggle), o al ver/editar el detalle de una tarea de
 * backlog existente que todavía no se está promoviendo a pendiente. En
 * ambos casos solo aplican name/description/project.
 */
const isBacklogMode = computed(() =>
  (!isDetailView.value && isBacklog.value)
  || (isDetailView.value && isBacklogTask.value && !isPromotingBacklog.value),
)

/** El tipo se puede elegir al crear, y también al promover un backlog a pendiente. */
const canEditTaskType = computed(() => !isDetailView.value || isPromotingBacklog.value)

/** Campos obligatorios listos para crear/guardar. */
const canSubmit = computed(() => {
  if (!state.name.trim()) {
    return false
  }
  if (state.project == null) {
    return false
  }
  if (isBacklogMode.value) {
    return true
  }
  if (!state.assignedTo.length) {
    return false
  }
  if (!state.dueDate) {
    return false
  }
  if (!isDetailView.value && state.group == null) {
    return false
  }
  if (state.type === 'repeat' && !isRepeatConfigComplete(state.repeatConfig)) {
    return false
  }
  return true
})

/** Registro de close_approvals del usuario logueado (si existe). */
const userCloseApproval = computed(() =>
  findCloseApprovalForUser(
    taskDetailQuery.data.value?.close_approvals,
    user.value?.id,
  ),
)

/** Aprobación pendiente del usuario logueado en close_approvals. */
const pendingApprovalForUser = computed(() =>
  findPendingCloseApproval(
    taskDetailQuery.data.value?.close_approvals,
    user.value?.id,
  ),
)

/** El usuario ya registró su autorización (closed: true). */
const hasUserAlreadyAuthorized = computed(() => userCloseApproval.value?.closed === true)

/** En accepted solo se muestra Close; en el resto Rejected + Authorize. */
const isAcceptedToUpdateSection = computed(() => props.toUpdateSection === 'accepted')

/** La tarea está archivada: solo lectura (sin editar, mensajes ni cambios de estado). */
const isArchived = computed(() => taskDetailQuery.data.value?.archived === true)

/** Badge de status del header del detalle (pendiente/progreso/revisión/completada, con su color). */
const statusMeta = computed(() => {
  const status = taskDetailQuery.data.value?.status
  return status ? taskStatusMeta(status) : null
})

/** Backlog aún no promovida: el botón "Enviar a pendiente" se ofrece en vista y en edición. */
const showPromoteBacklogButton = computed(() =>
  isDetailView.value
  // Sacarla de backlog la mueve de fase: `task.can_update`.
  && can('task', 'update')
  && isBacklogTask.value
  && !isPromotingBacklog.value
  && !isArchived.value,
)

/**
 * Acciones Rejected/Authorize en pending-approval (todas las secciones menos
 * accepted). Solo aplican con la tarea en revisión: en cualquier otro status
 * no hay nada que autorizar/rechazar todavía.
 */
const showAuthorizeActions = computed(() =>
  props.authorizeMode
  && can('task', 'update')
  && isDetailView.value
  && !isEditing.value
  && !isAcceptedToUpdateSection.value
  && !isArchived.value
  && taskDetailQuery.data.value?.status === 'in_review',
)

const canAuthorize = computed(() => pendingApprovalForUser.value != null)

/** Cierre múltiple: se detecta por type (y boolean de respaldo). */
const isMultipleCloseTask = computed(() => {
  const detail = taskDetailQuery.data.value
  return detail?.type === 'multiple_close' || detail?.multiple_close === true
})

/**
 * El usuario logueado está entre los asignados de la tarea. En vistas donde
 * un admin/manager ve tareas de otros (vista total, por grupo, por
 * proyecto), esto evita mostrarle botones de acción (iniciar, completar,
 * reabrir) sobre tareas que no le pertenecen.
 */
const isMyTask = computed(() => {
  const currentUserId = user.value?.id
  if (currentUserId == null) {
    return false
  }
  return (taskDetailQuery.data.value?.assigned_to ?? []).some(assignee => assignee.id === currentUserId)
})

/**
 * Puede modificar esta tarea (editar, archivar, desarchivar). Quien no es parte de
 * ella (asignado o revisor), p. ej. un manager que la ve desde Tareas por proyecto,
 * solo la consulta.
 */
const canModifyThisTask = computed(() => {
  if (!isDetailView.value) {
    return true
  }
  const detail = taskDetailQuery.data.value
  return detail != null && canModifyTask(detail, user.value?.id, isSuperuser.value)
})

/** El usuario logueado está entre los que deben confirmar el cierre múltiple. */
const isMultipleCloseReviewer = computed(() => userCloseApproval.value != null)

/**
 * Acciones reservadas al dueño de la tarea: iniciar, enviar a revisión/
 * completar, reabrir. En cierre múltiple, un revisor que no es el dueño NO
 * debe ver estas — solo el paso de confirmar (ver `canReviewTask`).
 */
const showProcessActions = computed(() =>
  isDetailView.value
  // Mover la tarea de fase (iniciar, cerrar, reabrir, regresar) es editarla: `task.can_update`.
  && can('task', 'update')
  && !isEditing.value
  && !props.authorizeMode
  && !isArchived.value
  && isMyTask.value
  && (props.view === 'list' || props.view === 'kanban' || props.view === 'calendar'),
)

/** Pending: acción para iniciar proceso. */
const showStartProcess = computed(() =>
  showProcessActions.value
  && taskDetailQuery.data.value?.status === 'pending',
)

/** In Progress: avanzar a in_review / complete. */
const showCloseProcess = computed(() =>
  showProcessActions.value
  && taskDetailQuery.data.value?.status === 'wip',
)

/** multiple_close solo permite enviar a revisión (no complete directo). */
const showCompleteAction = computed(() =>
  showCloseProcess.value
  && !isMultipleCloseTask.value,
)

/**
 * Puede ver el paso de revisión: el dueño de la tarea, o -en cierre
 * múltiple- cualquier usuario que deba confirmar, aunque no sea el dueño.
 * Si no soy dueño ni revisor de ningún modo, no veo nada aquí.
 */
const canReviewTask = computed(() =>
  isDetailView.value
  // Confirmar / rechazar el cierre también pide `task.can_update`.
  && can('task', 'update')
  && !isEditing.value
  && !props.authorizeMode
  && !isArchived.value
  && (props.view === 'list' || props.view === 'kanban' || props.view === 'calendar')
  && (isMyTask.value || (isMultipleCloseTask.value && isMultipleCloseReviewer.value)),
)

/**
 * In review: rechazar / completar / autorizar.
 * Si el usuario ya autorizó en close_approvals, no se muestran acciones.
 */
const showReviewDecision = computed(() =>
  canReviewTask.value
  && taskDetailQuery.data.value?.status === 'in_review'
  && !hasUserAlreadyAuthorized.value,
)

/**
 * En in_review con close_approval pendiente: Rejected + Autorizar
 * (misma base que el contador closed/total de All List/Kanban).
 */
const showReviewAuthorizeActions = computed(() =>
  showReviewDecision.value
  && pendingApprovalForUser.value != null,
)

const showReviewCompleteAction = computed(() =>
  showReviewDecision.value
  && !isMultipleCloseTask.value
  && !showReviewAuthorizeActions.value,
)

/** Complete: reabrir hacia En progreso. */
const showReopenProcess = computed(() =>
  showProcessActions.value
  && taskDetailQuery.data.value?.status === 'complete',
)

/**
 * La tarea pasó por backlog (nació ahí): el backend solo la deja regresar a backlog en ese caso
 * (si no, responde 400 «This task was never in backlog»), así que el botón solo se ofrece entonces.
 */
const wasInBacklog = computed(() =>
  (taskDetailQuery.data.value?.process_tasks ?? []).some(entry => entry.status === 'backlog'),
)

/** Pending: regresar a backlog (solo tareas que nacieron en backlog). */
const showReturnToBacklog = computed(() =>
  showProcessActions.value
  && taskDetailQuery.data.value?.status === 'pending'
  && wasInBacklog.value
  // Proyecto sin backlog: el backend respondería 400.
  && !taskProjectDisallowsBacklog.value,
)

/** In progress: regresar a pendiente. */
const showReturnToPending = computed(() =>
  showProcessActions.value
  && taskDetailQuery.data.value?.status === 'wip',
)

/** Botón de regreso a un estatus anterior: va a la izquierda del footer, con la flecha hacia atrás. */
const showReturnAction = computed(() => showReturnToBacklog.value || showReturnToPending.value)

/**
 * El footer del detalle solo lleva acciones (el panel se cierra con la X de arriba): si no hay ninguna,
 * no se muestra la barra.
 */
const showDetailFooter = computed(() =>
  isDetailView.value
  && (
    isPromotingBacklog.value
    || isEditing.value
    || showPromoteBacklogButton.value
    || showAuthorizeActions.value
    || showStartProcess.value
    || showCloseProcess.value
    || showReviewDecision.value
    || showReopenProcess.value
    || showReturnAction.value
  ),
)

/**
 * Archivar. Un backlog lo archivan su creador, sus asignados y un superusuario (el backend rechaza a cualquier otro: antes
 * bastaba con ser el creador); el resto de las tareas, quien puede modificarlas.
 */
const canArchiveThisTask = computed(() => {
  const detail = taskDetailQuery.data.value
  if (!detail || !can('task', 'delete')) {
    return false
  }
  if (isBacklogTask.value) {
    const userId = user.value?.id
    return isSuperuser.value
      || (userId != null && detail.created_by?.id === userId)
      || (detail.assigned_to ?? []).some(assignee => assignee.id === userId)
  }
  return canModifyThisTask.value
})

/** Detalle: archivar (oculto si ya está archivada). */
const showArchiveProcess = computed(() =>
  isDetailView.value
  && !isEditing.value
  && taskDetailQuery.data.value != null
  && !isArchived.value
  && canArchiveThisTask.value,
)

/** Las tareas repetitivas se eliminan con su propio flujo: pueden archivar también las futuras de la serie. */
const isRepeatTask = computed(() => taskDetailQuery.data.value?.type === 'repeat')

/** Historial de la tarea: solo con `task.can_view_history` (sin él, sus endpoints responden 403). */
const canViewHistory = computed(() => can('task', 'view_history'))

/** Móvil: acciones del menú «…» (historial y archivar, cada uno con su permiso). */
const mobileMoreActions = computed(() => {
  const items: { label: string, icon: string, color?: 'error', onSelect: () => void }[] = []
  if (canViewHistory.value) {
    items.push({
      label: t('tasks.history.button'),
      icon: 'i-lucide-history',
      onSelect: openHistoryModal,
    })
  }
  if (showArchiveProcess.value) {
    items.push({
      label: isRepeatTask.value ? t('tasks.repeatArchive.submit') : t('tasks.processArchive.submit'),
      icon: 'i-lucide-trash-2',
      color: 'error',
      onSelect: openArchiveProcessModal,
    })
  }
  return items
})

/** Detalle: desarchivar (solo si ya está archivada). */
const showUnarchiveProcess = computed(() =>
  isDetailView.value
  && !isEditing.value
  && isArchived.value
  && canModifyThisTask.value
  && can('task', 'delete'),
)

/** Completada o archivada: sin lápiz; solo se edita tras reabrir/desarchivar. */
const isTaskLocked = computed(() =>
  taskDetailQuery.data.value?.status === 'complete'
  || isArchived.value,
)

const canEditTask = computed(() =>
  !isTaskLocked.value
  && canModifyThisTask.value
  && can('task', 'update'),
)

const state = reactive<NewTaskFormState>({
  type: 'manual',
  name: '',
  description: '',
  project: undefined,
  group: undefined,
  assignedTo: [],
  taskReviewer: [],
  dueDate: '',
  urgent: false,
  requiresCloseFile: false,
  effort: undefined,
  volumeCountWhat: '',
  volumePeriodGoal: '',
  volumePointsPerUnit: '',
  volumeVerifyDates: true,
  volumeRejectDuplicates: true,
  volumeNexxaAiAnalysis: true,
  repeatConfig: createDefaultRepeatConfig(),
  setAsMaster: false,
  applyToAll: false,
})

const { projects: privateProjects, isPrivateProject } = usePrivateProjects()

/** 404 al abrir una tarea (p. ej. el enlace de una tarea privada ajena): se avisa «No disponible» en vez de un error genérico. */
const detailNotFound = computed(() => {
  const error = taskDetailQuery.error.value as { status?: number, statusCode?: number } | null
  return (error?.status ?? error?.statusCode) === 404
})

/**
 * El proyecto de la tarea es privado (el elegido al crear o el de la tarea abierta): tarea personal. El backend rechaza con
 * 400 que tenga otros asignados, revisores, cierre múltiple, menciones o que cambie de proyecto; aquí se evitan.
 */
const isPersonalProject = computed(() =>
  isPrivateProject(state.project) || taskDetailQuery.data.value?.is_personal === true,
)

/** Las menciones de nombre y descripción solo sugieren a miembros de la compañía del proyecto elegido; en una tarea personal no hay menciones. */
const companyForMentions = useMentionCompany(() => state.project)
const mentionCompanyId = computed(() => (isPersonalProject.value ? null : companyForMentions.value))

const taskTypeOptions: { value: NewTaskFormType, icon: string, descriptionKey: string }[] = [
  { value: 'manual', icon: 'i-lucide-hand', descriptionKey: 'tasks.form.typeDescriptions.manual' },
  { value: 'repeat', icon: 'i-lucide-repeat', descriptionKey: 'tasks.form.typeDescriptions.repeat' },
  { value: 'volume', icon: 'i-lucide-chart-bar', descriptionKey: 'tasks.form.typeDescriptions.volume' },
  { value: 'multiple_close', icon: 'i-lucide-users', descriptionKey: 'tasks.form.typeDescriptions.multiple_close' },
]

/** En backlog el único tipo disponible es Manual. */
const visibleTaskTypeOptions = computed(() => {
  if (isBacklogMode.value) {
    return taskTypeOptions.filter(option => option.value === 'manual')
  }
  // Una tarea personal no tiene revisores: sin «cierre múltiple».
  return isPersonalProject.value
    ? taskTypeOptions.filter(option => option.value !== 'multiple_close')
    : taskTypeOptions
})

const effortOptions: { value: TaskEffort, icon: string, labelKey: string, hintKey: string }[] = [
  { value: 'quick', icon: 'i-lucide-zap', labelKey: 'tasks.form.effortQuick', hintKey: 'tasks.form.effortQuickHint' },
  { value: 'normal', icon: 'i-lucide-clock', labelKey: 'tasks.form.effortNormal', hintKey: 'tasks.form.effortNormalHint' },
  { value: 'complex', icon: 'i-lucide-brain-circuit', labelKey: 'tasks.form.effortComplex', hintKey: 'tasks.form.effortComplexHint' },
]

const nexxtepSuggestions = [
  { key: 'tasks.form.nexxtepSuggestions.contact', confidence: 97, dotClass: 'bg-aeto-teal' },
  { key: 'tasks.form.nexxtepSuggestions.schedule', confidence: 91, dotClass: 'bg-violet-500' },
  { key: 'tasks.form.nexxtepSuggestions.evidence', confidence: 74, dotClass: 'bg-orange-500' },
] as const

const projectSearchTerm = ref('')
const userSearchTerm = ref('')

const {
  projects: projectsQuery,
  items: fetchedProjectItems,
  allItems: allProjectItems,
  isSearching: isSearchingProjects,
} = useProjectsDropdown({
  enabled: () => open.value,
  searchTerm: projectSearchTerm,
  // Crear/editar en backlog: solo proyectos que admiten backlog (?backlog=true). Tareas normales: sin filtro.
  backlog: () => (isBacklogMode.value ? true : undefined),
})

/** El proyecto de la tarea no admite backlog (dato del dropdown; si no se conoce, se asume que sí). */
const taskProjectDisallowsBacklog = computed(() => {
  const projectId = taskDetailQuery.data.value?.project
  if (projectId == null) {
    return false
  }
  return allProjectItems.value.find(item => item.value === projectId)?.backlog === false
})

const {
  users: usersQuery,
  list: usersList,
  items: fetchedUserItems,
  allItems: allUserItems,
  isSearching: isSearchingUsers,
} = useUsersDropdown(
  () => open.value,
  { searchTerm: userSearchTerm },
)

/**
 * Todos los usuarios (todas las páginas): `usersList` solo trae la primera página y lo que se busca, y el dictado por
 * voz puede asignar a alguien de cualquier página; sin él no se podría deducir su grupo.
 */
const { list: allUsersList } = useAllUsersDropdown(() => open.value)

/** Usuarios para consultar el grupo de un asignado: los del dropdown más los de todas las páginas. */
const lookupUsers = computed(() => {
  const byId = new Map(allUsersList.value.map(user => [user.id, user]))
  usersList.value.forEach(user => byId.set(user.id, user))
  return [...byId.values()]
})

function withSelectedItems<T extends { value: string | number }>(
  items: T[],
  selected: Array<string | number | undefined | null>,
  catalog: T[],
): T[] {
  const present = new Set(items.map(item => item.value))
  const extras = selected
    .filter((value): value is string | number => value != null && !present.has(value))
    .map(value => catalog.find(item => item.value === value))
    .filter((item): item is T => item != null)
  return extras.length ? [...extras, ...items] : items
}

/** Fallback inmediato para el usuario logueado, mientras el dropdown de usuarios aún no cargó. */
const currentUserFallbackItems = computed(() => {
  if (user.value?.id == null) {
    return []
  }
  return [{ label: user.value.username, value: user.value.id }]
})

/**
 * Fallback con los asignados que ya vienen en el detalle (id + username).
 * El dropdown de usuarios está paginado/buscado: un asignado del detalle puede
 * no estar en su catálogo, y sin este fallback el SelectMenu mostraba el ID crudo.
 */
const detailAssignedToFallbackItems = computed(() =>
  (taskDetailQuery.data.value?.assigned_to ?? []).map(assignee => ({
    label: taskAssigneeName(assignee),
    value: assignee.id,
  })),
)

const userItems = computed(() =>
  withSelectedItems(
    fetchedUserItems.value,
    [...state.assignedTo, ...backlogAssignedTo.value, ...state.taskReviewer],
    [...allUserItems.value, ...currentUserFallbackItems.value, ...detailAssignedToFallbackItems.value],
  ),
)

/**
 * Lo seleccionado va arriba (en el orden en que se eligió) y el resto debajo en su orden normal: al deseleccionar,
 * la opción vuelve a bajar a su lugar.
 */
function selectedFirst<T extends { value: string | number }>(
  items: T[],
  selected: Array<string | number | undefined | null>,
): T[] {
  const chosen = selected.filter((value): value is string | number => value != null)
  if (!chosen.length) {
    return items
  }
  const byValue = new Map(items.map(item => [item.value, item]))
  const top = chosen.map(value => byValue.get(value)).filter((item): item is T => item != null)
  const topValues = new Set(top.map(item => item.value))
  return [...top, ...items.filter(item => !topValues.has(item.value))]
}

const userSelectItems = computed(() =>
  withEmptySelectItems(userItems.value, t('common.noUsers'), {
    pending: usersQuery.isPending.value || isSearchingUsers.value,
  }),
)

/** Responsable(s): los elegidos arriba. */
const assigneeSelectItems = computed(() => selectedFirst(userItems.value, state.assignedTo))

/** Revisores del cierre múltiple: los elegidos arriba. */
const reviewerSelectItems = computed(() =>
  withEmptySelectItems(selectedFirst(userItems.value, state.taskReviewer), t('common.noUsers'), {
    pending: usersQuery.isPending.value || isSearchingUsers.value,
  }),
)

/** Valor especial: no es un proyecto, redirige a crear uno. */
const CREATE_PROJECT_VALUE = '__create_project__'

/**
 * Fallback con el proyecto del detalle (id + project_name). El dropdown de
 * proyectos está paginado/buscado: el proyecto del detalle puede no estar en
 * su catálogo, y sin este fallback el SelectMenu mostraba el ID crudo.
 */
const detailProjectFallbackItems = computed(() => {
  const detail = taskDetailQuery.data.value
  if (detail?.project == null) {
    return []
  }
  return [{ label: detail.project_name || String(detail.project), value: detail.project }]
})

/**
 * Mis proyectos privados como destino de una tarea nueva. Solo al crear: una tarea de la empresa nunca se mueve a un
 * privado ni una personal sale de él, así que en el detalle no se ofrecen.
 */
const privateProjectItems = computed(() => {
  if (isDetailView.value) {
    return []
  }
  const term = projectSearchTerm.value.trim().toLowerCase()
  return privateProjects.value
    // En backlog solo los que lo admiten (sin el campo = sí).
    .filter(project => !isBacklogMode.value || project.backlog !== false)
    .filter(project => !term || project.name.toLowerCase().includes(term))
    .map(project => ({
      label: project.name,
      value: project.id,
      icon: 'i-lucide-lock',
      projectDescription: project.description?.trim() || undefined,
    }))
})

/**
 * Descripción del proyecto elegido: va como leyenda bajo el selector (crear, backlog y editar) para confirmar que es el
 * proyecto correcto. Sale de las listas ya cargadas (compañía o privados); sin descripción no se muestra nada.
 */
const selectedProjectDescription = computed(() => {
  const projectId = state.project
  if (projectId == null) {
    return ''
  }
  const fromPrivate = privateProjects.value.find(project => project.id === projectId)
  if (fromPrivate) {
    return fromPrivate.description?.trim() ?? ''
  }
  return allProjectItems.value.find(item => item.value === projectId)?.projectDescription ?? ''
})

/** Descripción de una opción del selector (para la tarjeta que sale al dejar el puntero encima). */
function projectOptionDescription(item: unknown): string | undefined {
  return typeof item === 'object' && item !== null && 'projectDescription' in item
    ? (item as { projectDescription?: string }).projectDescription
    : undefined
}

const projectItems = computed(() => {
  // El proyecto elegido va arriba de su grupo.
  const items = selectedFirst(withSelectedItems(
    fetchedProjectItems.value,
    [state.project],
    [...allProjectItems.value, ...detailProjectFallbackItems.value],
  ), [state.project])
  const privateItems = selectedFirst(privateProjectItems.value, [state.project])
  if (!projectsQuery.isPending.value && !isSearchingProjects.value && fetchedProjectItems.value.length === 0 && !privateItems.length) {
    return [{
      label: t('tasks.form.createProject'),
      value: CREATE_PROJECT_VALUE,
      icon: 'i-lucide-plus',
    }]
  }
  if (!privateItems.length) {
    return items
  }
  // Dos grupos: primero «Mis proyectos privados» (suelen ser pocos y los más usados) y luego los de la compañía.
  // Si el elegido es de la compañía, su grupo va primero: así el seleccionado queda hasta arriba de toda la lista.
  const privateGroup = [{ type: 'label' as const, label: t('privateProjects.form.privateGroup') }, ...privateItems]
  const companyGroup = [...(items.length ? [{ type: 'label' as const, label: t('privateProjects.form.companyGroup') }] : []), ...items]
  const selectedIsCompany = state.project != null
    && !privateItems.some(item => item.value === state.project)
    && items.some(item => item.value === state.project)
  return selectedIsCompany ? [companyGroup, privateGroup] : [privateGroup, companyGroup]
})

/** Al elegir un proyecto privado la tarea queda solo para mí: sin otros asignados, sin revisores ni cierre múltiple. */
watch(isPersonalProject, (personal) => {
  const currentUserId = user.value?.id
  if (personal && !isDetailView.value && currentUserId != null) {
    // En un proyecto privado el único responsable posible del backlog es el dueño.
    backlogAssignedTo.value = backlogAssignedTo.value.filter(id => id === currentUserId)
  }
  if (!personal || isDetailView.value || currentUserId == null) {
    return
  }
  state.assignedTo = [currentUserId]
  state.taskReviewer = []
  if (state.type === 'multiple_close') {
    state.type = 'manual'
  }
  for (const row of subtaskRows.value) {
    row.assignedTo = currentUserId
  }
})

/**
 * Acceso rápido al crear: al quitarme de «Asignado a» (con el switch «Agregarme a mí» o desde el selector), la tarea
 * pasa a cierre múltiple conmigo como revisor y se avisa 15 s. Solo desde Manual (o si ya era cierre múltiple); el tipo
 * se puede cambiar libremente después.
 */
const autoReviewer = ref<'idle' | 'applied' | 'dismissed'>('idle')
let autoReviewerTimer: ReturnType<typeof setTimeout> | undefined

function dismissAutoReviewerNotice() {
  clearTimeout(autoReviewerTimer)
  autoReviewer.value = 'dismissed'
}

const AUTO_REVIEWER_NOTICE_MS = 15_000

watch(
  () => (user.value?.id != null && state.assignedTo.includes(user.value.id)),
  (isAssigned, wasAssigned) => {
    const currentUserId = user.value?.id
    if (
      !wasAssigned
      || isAssigned
      || currentUserId == null
      || !open.value
      || isDetailView.value
      || isBacklogMode.value
      || isPersonalProject.value
      || (state.type !== 'manual' && state.type !== 'multiple_close')
    ) {
      return
    }
    state.type = 'multiple_close'
    if (!state.taskReviewer.includes(currentUserId)) {
      state.taskReviewer = [...state.taskReviewer, currentUserId]
    }
    autoReviewer.value = 'applied'
    clearTimeout(autoReviewerTimer)
    autoReviewerTimer = setTimeout(dismissAutoReviewerNotice, AUTO_REVIEWER_NOTICE_MS)
  },
)

const showAutoReviewerNotice = computed(() => autoReviewer.value === 'applied' && state.type === 'multiple_close')

onBeforeUnmount(() => clearTimeout(autoReviewerTimer))

/** Selector de responsables del backlog: en un proyecto privado solo el dueño. */
const backlogAssigneeItems = computed(() =>
  isPersonalProject.value
    ? currentUserFallbackItems.value
    // Los elegidos arriba.
    : withEmptySelectItems(selectedFirst(userItems.value, backlogAssigneesModel.value), t('common.noUsers'), {
        pending: usersQuery.isPending.value || isSearchingUsers.value,
      }),
)

/** Crear un backlog permite elegirlos; en el detalle de un backlog que ya los tiene se muestran de solo lectura. */
const showBacklogAssignees = computed(() =>
  isBacklogMode.value && (!isDetailView.value || state.assignedTo.length > 0),
)

const backlogAssigneesModel = computed<number[]>({
  get: () => (isDetailView.value ? state.assignedTo : backlogAssignedTo.value),
  set: (value) => {
    if (!isDetailView.value) {
      backlogAssignedTo.value = value
    }
  },
})

/** Selector de asignado de las subtareas: en una tarea personal solo yo. */
const subtaskUserItems = computed(() =>
  isPersonalProject.value ? currentUserFallbackItems.value : userSelectItems.value,
)

function onProjectSelect(value: string | number | undefined | null) {
  if (value === CREATE_PROJECT_VALUE) {
    open.value = false
    void navigateTo('/tasks/settings')
    return
  }
  state.project = typeof value === 'number' ? value : undefined
}

/**
 * El usuario logueado administra grupo pero no trae `group_id` en el
 * dropdown de usuarios (ej. autoasignado al promover un backlog): usa el
 * primer grupo que administra según el token de sesión (`managed_groups`).
 */
const selfManagedGroupFallback = computed(() => {
  const currentUserId = user.value?.id
  if (currentUserId == null || !state.assignedTo.includes(currentUserId)) {
    return null
  }
  return managedGroups.value[0] ?? null
})

/** Grupo: del asignado, del manager logueado (fallback), del detalle, o prefill Kanban. */
const selectedGroupLabel = computed(() => {
  for (const id of state.assignedTo) {
    const match = lookupUsers.value.find(user => user.id === id)
    if (match?.group_name) {
      return match.group_name
    }
  }
  if (selfManagedGroupFallback.value) {
    return selfManagedGroupFallback.value.name
  }
  return taskDetailQuery.data.value?.group_name
    ?? props.initialDefaults?.groupName
    ?? ''
})

/** Prioriza el grupo del asignado; si no hay, el que administra (fallback); si no, conserva el prefill de Kanban. */
function groupIdForAssignees(ids: number[]): number | undefined {
  const match = ids
    .map(id => lookupUsers.value.find(user => user.id === id))
    .find(user => user?.group_id != null)
  return match?.group_id ?? selfManagedGroupFallback.value?.id ?? props.initialDefaults?.group ?? undefined
}

watch(
  [() => [...state.assignedTo], lookupUsers],
  ([ids]) => {
    if (isReadOnly.value) {
      return
    }
    state.group = groupIdForAssignees(ids)
  },
)

/** Usuarios y proyectos que se le mandan a la IA para que resuelva nombres como «Héctor» o «NEXXUS TASK». */
const voiceUsers = computed<VoiceTaskCatalogItem[]>(() => toVoiceUsers(lookupUsers.value))

const voiceProjects = computed<VoiceTaskCatalogItem[]>(() => toVoiceProjects(allProjectItems.value))

/** Rellena el formulario con la tarea que entendió la IA. Solo toca lo que ella devolvió; el resto queda como estaba. */
function applyVoiceTask(task: VoiceTaskResponse) {
  state.name = task.name
  state.description = task.description

  // Avisos que se suman a las dudas de la IA: lo que el formulario completó por su cuenta y hay que revisar.
  const ambiguities = [...task.ambiguities]
  let needsReview = task.needs_review
  if (!task.name.trim() && !ambiguities.length) {
    ambiguities.push(t('tasks.form.voice.nameMissing'))
  }

  if (task.in_backlog) {
    isBacklog.value = true
  }
  else {
    const type = resolveVoiceTaskType(task.task_type)
    if (type) {
      state.type = type
    }
    if (type === 'repeat') {
      // Una tarea repetitiva necesita su configuración para poder crearse: la dictada o, si no, una por defecto a revisar.
      state.repeatConfig = task.repeat_config ? { ...task.repeat_config } : createDefaultRepeatConfig()
      if (task.repeat_assumed || !task.repeat_config) {
        ambiguities.push(t('tasks.form.voice.repeatReview'))
        needsReview = true
      }
    }
  }

  if (task.project_id != null) {
    state.project = task.project_id
  }
  if (task.assignee_ids.length) {
    state.assignedTo = [...task.assignee_ids]
  }
  // El grupo es el del asignado; se fija aquí mismo (no solo con el watcher) para que no dependa del orden de las cargas.
  state.group = groupIdForAssignees(state.assignedTo)
  if (task.due_date) {
    state.dueDate = task.due_date
  }
  if (task.urgent) {
    state.urgent = true
  }
  const effort = resolveVoiceEffort(task.effort)
  if (effort) {
    // Urgente y esfuerzo son excluyentes en el formulario (el watcher de urgente borra el esfuerzo).
    if (state.urgent) {
      ambiguities.push(t('tasks.form.voice.effortIgnoredUrgent'))
    }
    else {
      state.effort = effort
    }
  }

  const subtaskRowsFromVoice = voiceSubtaskRows(task.subtasks, task.assignee_ids[0] ?? user.value?.id)
  if (subtaskRowsFromVoice.length) {
    subtaskRows.value = subtaskRowsFromVoice
  }

  voiceReview.value = {
    transcript: task.transcript,
    ambiguities,
    needs_review: needsReview,
  }
  voiceText.value = task.transcript.trim()
}

function resetForm() {
  state.type = 'manual'
  state.name = ''
  state.description = ''
  state.project = undefined
  state.group = undefined
  state.assignedTo = []
  state.taskReviewer = []
  state.dueDate = ''
  state.urgent = false
  state.requiresCloseFile = false
  state.effort = undefined
  state.volumeCountWhat = ''
  state.volumePeriodGoal = ''
  state.volumePointsPerUnit = ''
  state.volumeVerifyDates = true
  state.volumeRejectDuplicates = true
  state.volumeNexxaAiAnalysis = true
  state.repeatConfig = createDefaultRepeatConfig()
  state.setAsMaster = false
  state.applyToAll = false
  isBacklog.value = false
  backlogAssignedTo.value = []
  clearTimeout(autoReviewerTimer)
  autoReviewer.value = 'idle'
}

function applyFormInput(input: NewTaskFormInput) {
  state.type = input.type
  state.name = input.name
  state.description = input.description
  state.project = input.project
  state.group = input.group
  state.assignedTo = [...input.assignedTo]
  state.taskReviewer = [...input.taskReviewer]
  state.dueDate = input.dueDate
  state.urgent = input.urgent
  state.requiresCloseFile = input.requiresCloseFile
  state.effort = input.effort
  state.repeatConfig = { ...input.repeatConfig }
  state.setAsMaster = false
  state.applyToAll = false
}

function close() {
  // Página de la tarea: terminar una edición o una acción no sale de la página; se refresca el detalle.
  if (isDetailView.value) {
    finishDetailAction()
    return
  }
  isEditing.value = false
  mobilePanel.value = 'detail'
  open.value = false
}

/** Tras guardar, mover de estatus, rechazar, reabrir o regresar: la página se queda y vuelve a pedir la tarea. */
function finishDetailAction() {
  isEditing.value = false
  isPromotingBacklog.value = false
  submitError.value = ''
  pendingAttachments.value = []
  hasHydratedDetail.value = false
  if (taskId.value != null) {
    void queryClient.invalidateQueries({ queryKey: ['tasks', 'detail', taskId.value], exact: true })
  }
}

/**
 * El backend cerró el chat con 4403: se perdió el acceso a la tarea. Se avisa, se cierra el panel (sin reintentos) y,
 * ya con el panel cerrado, se limpia lo cargado de esa tarea y se refrescan las listas, que ya no deben mostrarla.
 */
async function onTaskAccessLost() {
  const lostTaskId = taskId.value
  toast.add({
    title: t('tasks.messenger.accessLostTitle'),
    description: t('tasks.messenger.accessLostDescription'),
    color: 'warning',
    icon: 'i-lucide-lock',
  })
  emit('leave')
  if (lostTaskId == null) {
    return
  }

  // Con el panel ya desmontado las consultas quedan inactivas y se pueden quitar sin que se vuelvan a pedir.
  await nextTick()
  queryClient.removeQueries({ queryKey: ['tasks', 'messages', lostTaskId], exact: true })
  queryClient.removeQueries({ queryKey: ['tasks', 'detail', lostTaskId], exact: true })
  void queryClient.invalidateQueries({
    queryKey: ['tasks'],
    type: 'active',
    predicate: query => query.queryKey[1] !== 'messages' && query.queryKey[1] !== 'detail',
  })
}

function startEditing() {
  if (!canEditTask.value) {
    return
  }
  submitError.value = ''
  mobilePanel.value = 'detail'
  // Al entrar a editar, el formulario arranca con lo que ya tiene la tarea (nombre, descripción, proyecto,
  // responsables, fechas, prioridad, tipo…), aunque el detalle haya llegado antes de montar el formulario.
  const detail = taskDetailQuery.data.value
  if (detail) {
    applyFormInput(taskDetailToFormInput(detail))
    existingAttachments.value = [...(detail.files ?? [])]
    hasHydratedDetail.value = true
  }
  state.setAsMaster = false
  state.applyToAll = false
  isEditing.value = true
}

/**
 * Al promover Backlog -> Pendiente, precarga asignado (yo) y vencimiento
 * (hoy) si vienen vacíos, para no obligar a llenarlos a mano en el caso común.
 */
function applyPromoteBacklogDefaults() {
  if (!state.assignedTo.length && user.value?.id != null) {
    state.assignedTo = [user.value.id]
  }
  if (!state.dueDate) {
    state.dueDate = minDueDate.value
  }
}

/** Pasa de detalle/edición limitada de un backlog a edición completa para promover a pendiente. */
function startPromoteBacklog() {
  submitError.value = ''
  mobilePanel.value = 'detail'
  isPromotingBacklog.value = true
  isEditing.value = true
  applyPromoteBacklogDefaults()
}

/** Tarea repetitiva autogenerada a partir de una maestra. */
const generatedFromId = computed(() => {
  const value = taskDetailQuery.data.value?.generated_from
  return typeof value === 'number' && value > 0 ? value : null
})

const isRepeatSeriesEdit = computed(() =>
  isDetailView.value && isEditing.value && state.type === 'repeat',
)

/** set_as_master solo en instancias (tienen generated_from). */
const showSetAsMaster = computed(() =>
  isRepeatSeriesEdit.value && generatedFromId.value != null,
)

/**
 * apply_to_all solo en ocurrencias generadas: el backend lo rechaza en la maestra (en la maestra los cambios ya
 * son los de la serie).
 */
const showApplyToAll = computed(() => isRepeatSeriesEdit.value && generatedFromId.value != null)

function cancelEditing() {
  submitError.value = ''
  isEditing.value = false
  const detail = taskDetailQuery.data.value
  if (detail) {
    applyFormInput(taskDetailToFormInput(detail))
    existingAttachments.value = [...(detail.files ?? [])]
  }
  pendingAttachments.value = []
}

function showMobileMessages() {
  mobilePanel.value = 'messages'
}

function showMobileDetail() {
  mobilePanel.value = 'detail'
}

/**
 * Avanzar de estado (iniciar, enviar a revisión, completar, autorizar) se aplica directo, sin modal ni comentario; al
 * terminar se cierra el panel. Si la tarea exige evidencia y falta, se avisa y el panel sigue abierto: el chat de la
 * tarea está justo ahí para subir el archivo.
 */
const { startTask, closeTask, authorizeTask } = useTaskProcessActions()
const isAdvancing = ref(false)

async function advanceTask(run: () => Promise<boolean>, { leave = false }: { leave?: boolean } = {}) {
  if (isAdvancing.value) {
    return
  }
  isAdvancing.value = true
  try {
    if (await run()) {
      if (leave) {
        emit('leave')
      }
      else {
        close()
      }
    }
  }
  finally {
    isAdvancing.value = false
  }
}

function startProcess() {
  if (taskId.value != null) {
    const id = taskId.value
    void advanceTask(() => startTask(id))
  }
}

function closeProcess(status: CloseTaskProcessStatus) {
  if (taskId.value != null) {
    const id = taskId.value
    void advanceTask(() => closeTask(id, status, taskDetailQuery.data.value?.requires_close_file))
  }
}

/** Rechazar es un regreso: sigue pidiendo confirmación y comentario. */
function openRejectModal() {
  reviewDecisionModalOpen.value = true
}

function openReopenProcessModal() {
  reopenProcessModalOpen.value = true
}

function openReturnProcessModal(target: ReturnTaskProcessTarget) {
  returnProcessTarget.value = target
  returnProcessModalOpen.value = true
}

function openHistoryModal() {
  historyModalOpen.value = true
}

function openArchiveProcessModal() {
  if (isRepeatTask.value) {
    archiveRepeatModalOpen.value = true
    return
  }
  archiveProcessModalOpen.value = true
}

function openUnarchiveProcessModal() {
  unarchiveProcessModalOpen.value = true
}

// Abierta desde «Por aprobar»: al decidir (aprobar o rechazar) se regresa al panel, en la posición donde estaba.
function onReviewDecision() {
  if (props.authorizeMode) {
    emit('leave')
    return
  }
  close()
}

function onProcessReopened() {
  close()
}

function onProcessReturned() {
  close()
}

// Archivar o desarchivar saca la tarea de la vista donde estaba: se regresa a ella.
function onProcessArchived() {
  emit('leave')
}

function onRepeatArchived() {
  emit('leave')
}

function onProcessUnarchived() {
  finishDetailAction()
}

function onAuthorize() {
  const approval = pendingApprovalForUser.value
  const id = taskId.value
  if (!approval || id == null) {
    return
  }
  void advanceTask(() => authorizeTask(id, approval.id), { leave: props.authorizeMode })
}

/** Hay archivos nuevos por subir, o se quitó alguno de los que ya tenía la tarea. */
function attachmentsChanged(): boolean {
  if (pendingAttachments.value.length) {
    return true
  }
  const stored = taskDetailQuery.data.value?.files ?? []
  return stored.length !== existingAttachments.value.length
    || stored.some(url => !existingAttachments.value.includes(url))
}

/**
 * Sube los documentos pendientes a Firebase y adjunta la lista completa
 * (existentes + nuevos) a la tarea; también persiste los que se quitaron. No lanza: si algo falla, avisa por toast
 * y deja los archivos en `pendingAttachments` (el submit del resto de la
 * tarea ya se completó y no debe bloquearse por esto).
 */
async function attachPendingFiles(taskId: number, extraTaskIds: number[] = []) {
  if (!attachmentsChanged()) {
    return
  }

  isAttachingFiles.value = true
  try {
    const organizationId = organization.value?.id
    const companyId = selectedCompanyId.value
    if (organizationId == null || companyId == null) {
      throw new Error('missing_upload_context')
    }

    const directory = buildTaskDocumentsUploadDirectory(organizationId, companyId, taskId)
    const uploaded = (await Promise.all(
      pendingAttachments.value.map(file =>
        uploadFileWithPreview(file, directory, buildTaskUploadFileName(file.name)),
      ),
    )).flat()
    const files = [...existingAttachments.value, ...uploaded]
    await updateTaskFiles({ taskId, payload: { files } })
    // Las tareas extra son copias de esta: llevan los mismos archivos (ya subidos, no se vuelven a subir).
    for (const extraTaskId of extraTaskIds) {
      await updateTaskFiles({ taskId: extraTaskId, payload: { files } })
    }
    existingAttachments.value = files
    pendingAttachments.value = []
  }
  catch (error) {
    const isMissingContext = error instanceof Error && error.message === 'missing_upload_context'
    toast.add({
      title: t('tasks.form.attachments.uploadErrorTitle'),
      description: isMissingContext
        ? t('tasks.form.attachments.missingContext')
        : parseFetchError(error),
      color: 'error',
    })
  }
  finally {
    isAttachingFiles.value = false
  }
}

function validationMessage(code: string): string {
  const messages: Record<string, string> = {
    name_required: t('tasks.form.validation.nameRequired'),
    project_required: t('tasks.form.validation.projectRequired'),
    group_required: t('tasks.form.validation.groupRequired'),
    assigned_to_required: t('tasks.form.validation.assignedToRequired'),
    due_date_required: t('tasks.form.validation.dueDateRequired'),
    task_reviewer_required: t('tasks.form.validation.taskReviewerRequired'),
    repeat_config_required: t('tasks.form.validation.repeatConfigRequired'),
    subtask_assigned_to_required: t('tasks.form.validation.subtaskAssignedToRequired'),
    missing_upload_context: t('tasks.form.attachments.missingContext'),
  }
  return messages[code] ?? t('tasks.form.createError')
}

/** Cada fila con descripción necesita un responsable antes de subir nada. */
function validateSubtaskRows() {
  const hasIncompleteRow = subtaskRows.value.some(
    row => row.shortDescription.trim().length > 0 && row.assignedTo == null,
  )
  if (hasIncompleteRow) {
    throw new Error('subtask_assigned_to_required')
  }
}

/**
 * Sube a Firebase las imágenes pendientes de cada subtarea. A diferencia de
 * `attachPendingFiles`, esto corre ANTES de crear la tarea: las URLs deben ir
 * ya resueltas dentro del propio body de `POST /api/tasks/create/`, así que
 * un fallo aquí sí debe abortar el submit completo.
 */
async function uploadPendingSubtaskImages() {
  if (!subtaskRows.value.some(row => row.pendingImages.length)) {
    return
  }

  isUploadingSubtaskImages.value = true
  try {
    const organizationId = organization.value?.id
    const companyId = selectedCompanyId.value
    if (organizationId == null || companyId == null) {
      throw new Error('missing_upload_context')
    }

    for (const row of subtaskRows.value) {
      if (!row.pendingImages.length) {
        continue
      }
      const directory = buildTaskSubtaskUploadDirectory(organizationId, companyId, row.key)
      const uploaded = await Promise.all(
        row.pendingImages.map(file => uploadFile(file, directory, buildTaskUploadFileName(file.name))),
      )
      row.images = [...row.images, ...uploaded]
      row.pendingImages = []
    }
  }
  finally {
    isUploadingSubtaskImages.value = false
  }
}

/**
 * Sube a Firebase los adjuntos de una tarea de backlog ANTES de crearla: sus URLs van en `files` del body de
 * `POST /api/tasks/backlog/create/`. Un fallo aborta el envío (no se crea un backlog sin los archivos pedidos).
 */
async function uploadBacklogAttachments(): Promise<string[]> {
  if (!pendingAttachments.value.length) {
    return [...existingAttachments.value]
  }

  isAttachingFiles.value = true
  try {
    const organizationId = organization.value?.id
    const companyId = selectedCompanyId.value
    if (organizationId == null || companyId == null) {
      throw new Error('missing_upload_context')
    }

    const directory = buildBacklogUploadDirectory(organizationId, companyId, String(Date.now()))
    const uploaded = (await Promise.all(
      pendingAttachments.value.map(file => uploadFileWithPreview(file, directory, buildTaskUploadFileName(file.name))),
    )).flat()
    return [...existingAttachments.value, ...uploaded]
  }
  finally {
    isAttachingFiles.value = false
  }
}

/** Descarta filas sin descripción (vacías) y resuelve el shape que espera el API. */
function buildSubtasksPayload(): CreateTaskSubtaskPayload[] {
  return subtaskRows.value
    .filter(row => row.shortDescription.trim().length > 0)
    .map(row => ({
      short_description: row.shortDescription.trim(),
      assigned_to: row.assignedTo!,
      images: row.images,
    }))
}

/**
 * true si `payload` no cambia nada respecto a lo ya guardado: evita el PATCH
 * de la tarea completa (y su invalidación amplia de listas/counts) cuando
 * "Guardar" solo cierra el modo edición después de un cambio que ya viajó
 * por su propio endpoint (p. ej. renombrar una subtarea).
 */
function isSameAsStoredTask(payload: UpdateTaskPayload): boolean {
  const detail = taskDetailQuery.data.value
  if (!detail || state.setAsMaster || state.applyToAll) {
    return false
  }
  try {
    const input = taskDetailToFormInput(detail)
    const original = buildUpdateTaskPayload(
      input,
      detail.start_date,
      { generatedFrom: generatedFromId.value, setAsMaster: false, applyToAll: false },
      detail.requires_close_file,
    )
    return JSON.stringify(payload) === JSON.stringify(original)
  }
  catch {
    return false
  }
}

async function onSubmit(_event: FormSubmitEvent<NewTaskFormState>) {
  if (isDetailView.value && !isEditing.value) {
    return
  }

  submitError.value = ''

  try {
    if (isPromotingBacklog.value && taskId.value != null) {
      // Sin cambios en los asignados no se manda `assigned_to`: el backend conserva los que ya tenía el backlog.
      const storedAssignedTo = (taskDetailQuery.data.value?.assigned_to ?? []).map(assignee => assignee.id)
      const payload = buildPromoteBacklogTaskPayload(state, taskId.value, storedAssignedTo)
      await promoteBacklogTask(payload)
      await attachPendingFiles(taskId.value)
      close()
      return
    }

    if (isEditing.value && taskId.value != null && isBacklogMode.value) {
      const payload = buildUpdateBacklogTaskPayload(state)
      await updateBacklogTask({ taskId: taskId.value, payload })
      await attachPendingFiles(taskId.value)
      close()
      return
    }

    if (isEditing.value && taskId.value != null) {
      const payload = buildUpdateTaskPayload(
        state,
        taskDetailQuery.data.value?.start_date,
        {
          generatedFrom: generatedFromId.value,
          setAsMaster: state.setAsMaster,
          applyToAll: state.applyToAll,
        },
        taskDetailQuery.data.value?.requires_close_file,
      )
      if (isSameAsStoredTask(payload) && !attachmentsChanged()) {
        close()
        return
      }
      await updateTask({ taskId: taskId.value, payload })
      await attachPendingFiles(taskId.value)
      close()
      return
    }

    if (isBacklogMode.value) {
      const files = await uploadBacklogAttachments()
      const payload = buildCreateBacklogTaskPayload(state, resolveMoreTaskNames(moreTaskRows.value), files, voiceText.value, backlogAssignedTo.value)
      await createBacklogTask(payload)
      close()
      return
    }

    validateSubtaskRows()
    await uploadPendingSubtaskImages()
    const payload = buildCreateTaskPayload(state, buildSubtasksPayload(), resolveMoreTaskNames(moreTaskRows.value), voiceText.value)
    const created = await createTask(payload)
    await attachPendingFiles(created.id, created.more_tasks_ids ?? [])
    close()
  }
  catch (error) {
    if (error instanceof Error && !('data' in error)) {
      submitError.value = validationMessage(error.message)
      return
    }
    submitError.value = parseFetchError(error)
      || (isEditing.value ? t('tasks.form.updateErrorTitle') : t('tasks.form.createError'))
  }
}

watch(isBacklog, (isOn) => {
  if (isOn) {
    state.type = 'manual'
  }
})

// Al pasar a backlog, si el proyecto elegido no lo admite se quita para que elija otro (el backend respondería 400).
watch([isBacklogMode, allProjectItems, privateProjects], ([backlogMode]) => {
  if (!backlogMode || isDetailView.value || state.project == null) {
    return
  }
  const fromPrivate = privateProjects.value.find(project => project.id === state.project)
  const disallowed = fromPrivate
    ? fromPrivate.backlog === false
    : allProjectItems.value.length > 0 && !allProjectItems.value.some(item => item.value === state.project)
  if (disallowed) {
    state.project = undefined
  }
})

watch(() => state.urgent, (isUrgent) => {
  if (isReadOnly.value) {
    return
  }
  if (isUrgent) {
    state.effort = undefined
  }
})

watch(open, (isOpen) => {
  if (!isOpen) {
    resetForm()
    projectSearchTerm.value = ''
    userSearchTerm.value = ''
    submitError.value = ''
    reviewDecisionModalOpen.value = false
    reopenProcessModalOpen.value = false
    returnProcessModalOpen.value = false
    archiveProcessModalOpen.value = false
    archiveRepeatModalOpen.value = false
    unarchiveProcessModalOpen.value = false
    isEditing.value = false
    isPromotingBacklog.value = false
    mobilePanel.value = 'detail'
    taskId.value = null
    hasHydratedDetail.value = false
    pendingAttachments.value = []
    existingAttachments.value = []
    subtaskRows.value = []
    moreTaskRows.value = []
    backlogAssignedTo.value = []
    voiceReview.value = null
    voiceText.value = ''
    return
  }

  if (taskId.value == null) {
    applyNewTaskFormDefaults(state, props.initialDefaults)
    // Al abrir «Crear» siempre arranco asignado: el switch «Agregarme a mí» se reinicia encendido.
    assignSelfOnCreate.value = true
    if (user.value?.id != null && !state.assignedTo.includes(user.value.id)) {
      state.assignedTo = [...state.assignedTo, user.value.id]
    }
    if (!state.dueDate) {
      state.dueDate = minDueDate.value
    }
    // Atajo de voz: va al final para que lo dictado gane sobre los valores por defecto.
    if (props.voiceDraft) {
      applyVoiceTask(props.voiceDraft)
    }
  }
  else if (props.promotingBacklogTaskId === taskId.value) {
    isPromotingBacklog.value = true
    isEditing.value = true
  }
})

watch(
  () => taskDetailQuery.data.value,
  (detail) => {
    if (!open.value || !detail || taskId.value == null) {
      return
    }
    // Ya se hidrató una vez: no pisar una edición en curso con un refetch en segundo plano.
    if (isEditing.value && hasHydratedDetail.value) {
      return
    }
    applyFormInput(taskDetailToFormInput(detail))
    existingAttachments.value = [...(detail.files ?? [])]
    if (isPromotingBacklog.value) {
      applyPromoteBacklogDefaults()
    }
    hasHydratedDetail.value = true
  },
  // Inmediato: en la página de la tarea el detalle puede venir ya de caché al montar.
  { immediate: true },
)


/*
 * ── Modal «Nueva tarea» (maqueta UX-01) ───────────────────────────────────────────────────────────────────────────
 * Crear se muestra como ventana al centro de la pantalla; el detalle y la edición siguen en el panel lateral. Ambos
 * usan el mismo estado, validaciones y envío de este componente.
 */

/** Se decide al abrir y se conserva al cerrar, para que la animación de salida sea la del mismo contenedor. */
const showAsModal = ref(!isDetailView.value)
watch([open, isDetailView], ([isOpen, detail]) => {
  if (isOpen) {
    showAsModal.value = !detail
  }
}, { immediate: true })

/**
 * En el teléfono (y acostado, con poca altura) el modal ocupa toda la pantalla: teclado, listas largas y la PWA.
 * A pantalla completa respeta la muesca y la barra de inicio (safe-area) arriba y abajo.
 */
const isPhoneScreen = useMediaQuery('(max-width: 639px), (max-height: 520px)')

const createModalUi = computed(() => ({
  content: 'sm:max-w-[640px] sm:rounded-2xl',
  header: isPhoneScreen.value
    ? 'min-h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] pb-0 px-3 gap-2 border-b border-border'
    : 'h-14 min-h-14 py-0 sm:py-0 px-4 sm:px-5 gap-2 border-b border-border',
  wrapper: 'flex-1 min-w-0',
  title: 'text-base font-semibold truncate',
  description: 'sr-only',
  body: 'p-0 sm:p-0 overscroll-contain scrollbar-none',
  footer: isPhoneScreen.value
    ? 'px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-border'
    : 'px-4 sm:px-5 py-3 border-t border-border',
}))

/** Bloques que comparten el modal de creación y el panel de edición (sin duplicar su marcado). */
const [DefineTypeCards, ReuseTypeCards] = createReusableTemplate()
const [DefineTypeExtras, ReuseTypeExtras] = createReusableTemplate()
const [DefineEffortCards, ReuseEffortCards] = createReusableTemplate()

/**
 * Barra de opciones del modal: cada chip abre su sección abajo (una a la vez; volver a tocarlo la cierra).
 * «Evidencia» no abre nada: es un interruptor directo.
 */
type CreateOptionKey = 'description' | 'moreTasks' | 'subtasks' | 'type' | 'attachments'
const activeOption = ref<CreateOptionKey | null>(null)

function toggleOption(key: CreateOptionKey) {
  activeOption.value = activeOption.value === key ? null : key
}

watch(open, (isOpen) => {
  if (!isOpen) {
    activeOption.value = null
  }
})

/** Chips de la barra, con su contador o marca cuando ya tienen algo capturado (p. ej. por dictado). */
const createOptionChips = computed(() => {
  const subtasks = subtaskRows.value.filter(row => row.shortDescription.trim()).length
  const moreTasks = moreTaskRows.value.filter(row => row.name.trim()).length
  const chips: { key: CreateOptionKey, icon: string, label: string, badge?: string, filled: boolean }[] = [
    { key: 'description', icon: 'i-lucide-align-left', label: t('tasks.form.description'), filled: !!state.description.trim() },
    { key: 'subtasks', icon: 'i-lucide-list-checks', label: t('tasks.form.subtasks.label'), badge: subtasks ? String(subtasks) : undefined, filled: subtasks > 0 },
    { key: 'moreTasks', icon: 'i-lucide-copy-plus', label: t('tasks.form.moreTasks.label'), badge: moreTasks ? String(moreTasks) : undefined, filled: moreTasks > 0 },
    {
      key: 'type',
      icon: 'i-lucide-shapes',
      label: t('tasks.form.typeSummary', { type: t(`tasks.types.${state.type}`) }),
      filled: state.type !== 'manual',
    },
    { key: 'attachments', icon: 'i-lucide-paperclip', label: t('tasks.form.attachments.label'), badge: pendingAttachments.value.length ? String(pendingAttachments.value.length) : undefined, filled: pendingAttachments.value.length > 0 },
  ]
  // Backlog solo usa descripción, más tareas y adjuntos (sin subtareas ni tipo: siempre es manual).
  return chips.filter(chip => !(isBacklogMode.value && (chip.key === 'subtasks' || chip.key === 'type')))
})

// Al mandar a backlog se cierra la sección de un chip que ya no aplica (tipo o subtareas).
watch(isBacklogMode, (backlog) => {
  if (backlog && (activeOption.value === 'type' || activeOption.value === 'subtasks')) {
    activeOption.value = null
  }
})

/** Descripción accesible del modal (lo que se puede agregar desde la barra). */
const moreOptionsSummary = computed(() => createOptionChips.value.map(chip => chip.label).join(' · '))

// El dictado llenó la descripción o subtareas: se abre esa sección para que se vea.
watch(() => [state.description, subtaskRows.value.length] as const, () => {
  if (!open.value || isDetailView.value || activeOption.value) {
    return
  }
  if (state.description.trim()) {
    activeOption.value = 'description'
  }
  else if (subtaskRows.value.some(row => row.shortDescription.trim())) {
    activeOption.value = 'subtasks'
  }
})

/** El usuario ya intentó crear: se marcan en rojo los obligatorios vacíos. */
const createAttempted = ref(false)
watch(open, (isOpen) => {
  if (!isOpen) {
    createAttempted.value = false
  }
})

/** «Falta: proyecto, responsable…» del pie del modal (lo mismo que exige `canSubmit`). */
const missingFields = computed(() => {
  const missing: string[] = []
  if (!state.name.trim()) {
    missing.push(t('tasks.form.name'))
  }
  if (state.project == null) {
    missing.push(t('tasks.form.project'))
  }
  if (!isBacklogMode.value) {
    if (!state.assignedTo.length) {
      missing.push(t('tasks.form.assignedTo'))
    }
    if (!state.dueDate) {
      missing.push(t('tasks.form.dueDate'))
    }
    if (state.assignedTo.length && state.group == null) {
      missing.push(t('tasks.form.group'))
    }
    if (state.type === 'repeat' && !isRepeatConfigComplete(state.repeatConfig)) {
      missing.push(t('tasks.types.repeat'))
    }
  }
  return missing
})

function onCreateClick(event: MouseEvent) {
  if (!canSubmit.value) {
    event.preventDefault()
    createAttempted.value = true
  }
}

/**
 * Prioridad de 4 niveles del modal. Es la misma que ya mandaba el formulario (ver `buildCreateTaskPayload`):
 * Baja = esfuerzo rápido · Normal · Alta = esfuerzo complejo · Urgente = urgente. Así el esfuerzo vive aquí.
 */
type CreatePriority = 'low' | 'normal' | 'high' | 'urgent'

const priorityOptions: { value: CreatePriority, labelKey: string, icon?: string, activeClass: string }[] = [
  { value: 'low', labelKey: 'tasks.form.priorityLow', activeClass: 'bg-card text-foreground shadow-sm' },
  { value: 'normal', labelKey: 'tasks.form.priorityNormal', activeClass: 'bg-card text-foreground shadow-sm' },
  { value: 'high', labelKey: 'tasks.form.priorityHigh', icon: 'i-lucide-flag', activeClass: 'bg-warning/15 text-warning-text' },
  { value: 'urgent', labelKey: 'tasks.form.priorityUrgent', icon: 'i-lucide-flag', activeClass: 'bg-danger-soft text-danger' },
]

const createPriority = computed<CreatePriority>(() => {
  if (state.urgent) {
    return 'urgent'
  }
  if (state.effort === 'quick') {
    return 'low'
  }
  if (state.effort === 'complex') {
    return 'high'
  }
  return 'normal'
})

/**
 * Elegir el tipo desde las tarjetas. Al crear, elegir «Cierre múltiple» me saca de responsable y me pone de revisor
 * (lo inverso de la regla de `autoReviewer`, que al quitarme pasa a cierre múltiple). Va en el clic y no en un watch
 * para que el dictado o la promoción de backlog no me quiten de responsable sin pedirlo.
 */
function selectTaskType(value: NewTaskFormState['type']) {
  if (!canEditTaskType.value) {
    return
  }
  state.type = value
  const currentUserId = user.value?.id
  if (
    value !== 'multiple_close'
    || isDetailView.value
    || isBacklogMode.value
    || isPersonalProject.value
    || currentUserId == null
  ) {
    return
  }
  if (!state.taskReviewer.includes(currentUserId)) {
    state.taskReviewer = [...state.taskReviewer, currentUserId]
  }
  assignSelfOnCreate.value = false
  state.assignedTo = state.assignedTo.filter(id => id !== currentUserId)
}

function setPriority(value: CreatePriority) {
  state.urgent = value === 'urgent'
  state.effort = value === 'low' ? 'quick' : value === 'high' ? 'complex' : undefined
}
/*
 * ── Página de la tarea (maqueta UX-06) ────────────────────────────────────────────────────────────────────────────
 * El detalle ya no es un panel: se ve en /tasks/:id. Reusa todas las banderas y acciones de arriba (permisos y estatus).
 */
const pageDetail = computed(() => taskDetailQuery.data.value ?? null)

// La página monta el componente ya abierto: el watch de `open` no corre, así que la promoción de backlog se activa aquí.
onMounted(() => {
  if (taskId.value != null && props.promotingBacklogTaskId === taskId.value) {
    isPromotingBacklog.value = true
    isEditing.value = true
  }
})

const pagePriority = computed(() => {
  const priority = pageDetail.value?.priority
  if (priority === 'urgent') {
    return { label: t('tasks.table.urgent'), class: 'bg-danger-soft text-danger' }
  }
  if (priority === 'high') {
    return { label: t('tasks.table.high'), class: 'bg-warning/15 text-warning-text' }
  }
  return null
})

const { locale } = useI18n()

function formatPageDateTime(iso: string | null | undefined) {
  if (!iso) {
    return ''
  }
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  }).format(new Date(iso)).replace(/\./g, '').replace(',', ' ·')
}

function formatPageDay(dayKey: string) {
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${dayKey}T00:00:00Z`))
    .replace(/\./g, '')
}

/** «30 nov 2026 · en 8 d» / «… · vencida hace 2 d» (en rojo). */
const pageDue = computed(() => {
  const detail = pageDetail.value
  const day = detail?.limit_day ?? detail?.limit_date?.slice(0, 10)
  if (!day) {
    return null
  }
  const diff = diffDayKeys(day, businessToday())
  const relative = diff === 0
    ? t('tasks.detail.today')
    : diff > 0
      ? t('tasks.detail.inDays', { n: diff })
      : t('tasks.detail.overdueDays', { n: -diff })
  const overdue = diff < 0 && detail?.status !== 'complete'
  return { label: `${formatPageDay(day)} · ${relative}`, overdue }
})

/** Quién creó la tarea (nombre y apellidos), para el encabezado. */
const pageCreatorName = computed(() => {
  const creator = pageDetail.value?.created_by
  return creator ? `${creator.first_name ?? ''} ${creator.last_name ?? ''}`.trim() : ''
})

const pageCreated = computed(() => {
  const detail = pageDetail.value
  if (!detail) {
    return ''
  }
  const when = formatPageDateTime(detail.created_at)
  const by = detail.created_by ? `${detail.created_by.first_name ?? ''} ${detail.created_by.last_name ?? ''}`.trim() : ''
  return by ? `${when} · ${t('tasks.detail.createdBy', { name: by })}` : when
})

function pageUserName(profileId: number) {
  const match = lookupUsers.value.find(item => item.id === profileId)
  if (!match) {
    return `#${profileId}`
  }
  return `${match.first_name ?? ''} ${match.last_name ?? ''}`.trim() || match.username
}

/** Cierre: revisores (cierre múltiple) con su ✓, o «La cierra el responsable». */
const pageClose = computed(() => {
  const approvals = pageDetail.value?.close_approvals ?? []
  if (!approvals.length) {
    return { label: t('tasks.detail.closeByAssignee'), approvals: [] }
  }
  return {
    label: t('tasks.detail.closeReviewers', { names: approvals.map(item => pageUserName(item.profile)).join(', ') }),
    approvals: approvals.map(item => ({ id: item.id, name: pageUserName(item.profile), closed: item.closed })),
  }
})

const pageAssignees = computed(() => pageDetail.value?.assigned_to ?? [])

/** Documentos de la tarea (URLs de Firebase): nombre legible sacado de la URL. */
const pageFiles = computed(() =>
  (pageDetail.value?.files ?? []).map((url) => {
    let name = url
    try {
      name = decodeURIComponent(url.split('?')[0] ?? url).split('/').pop() ?? url
    }
    catch {
      name = url.split('/').pop() ?? url
    }
    return { url, name: name.replace(/^\d{10,}[-_]/, '') }
  }),
)

/** «Solo lectura: la editan … y quien la creó». */
const pageReadOnlyNotice = computed(() => {
  if (!pageDetail.value || canModifyThisTask.value) {
    return ''
  }
  const names = pageAssignees.value.map(item => taskAssigneeName(item)).join(', ') || t('tasks.detail.unassigned')
  return t('tasks.detail.readOnlyNotice', { names })
})

/** Pestañas de la página: Info general · Subtareas N · Documentos N · Historial (con su permiso). */
type PageTab = 'info' | 'subtasks' | 'documents' | 'history'
// «history» ya no es pestaña (se abre en su ventana): un enlace viejo con ella cae en Info general.
const pageTab = ref<PageTab>(props.initialTab && props.initialTab !== 'history' ? props.initialTab : 'info')
if (props.initialPanel === 'messages') {
  mobilePanel.value = 'messages'
}
const pageTabs = computed(() => {
  const tabs: { id: PageTab, label: string, count?: number }[] = [
    { id: 'info', label: t('tasks.detail.tabs.info') },
  ]
  if (!isBacklogMode.value) {
    tabs.push({ id: 'subtasks', label: t('tasks.detail.tabs.subtasks'), count: pageDetail.value?.subtasks?.length ?? 0 })
  }
  tabs.push({ id: 'documents', label: t('tasks.detail.tabs.documents'), count: pageFiles.value.length })
  // Historial ya no es pestaña: se abre con su ícono 🕘 (o desde ⋯ en el teléfono).
  return tabs
})

/** Hay alguna acción de estatus para el botón principal. */
const hasPageStatusActions = computed(() =>
  showPromoteBacklogButton.value
  || showAuthorizeActions.value
  || showStartProcess.value
  || showCloseProcess.value
  || showReviewDecision.value
  || showReopenProcess.value
  || showReturnAction.value,
)

/**
 * Menú ⋯: ya vacío. «Regresar a pendiente / backlog» volvieron a ser botones a la vista junto a las acciones de
 * estatus (y en la barra de abajo del teléfono); historial, editar y archivar van como íconos en el encabezado.
 */
const pageMenuItems = computed<DropdownMenuItem[][]>(() => [])

/** Revisada y toques de la página (para el menú ⋮ del teléfono). */
const { reviewedAtOf, timeLabelOf } = useTaskReviewState()
const { markReviewed, unmarkReviewed } = useTaskReview()
const { displayCount, giveToken } = useTaskTokens()
const { isCoolingDown: isTokenCoolingDown } = useTaskTokenCooldown()

/**
 * Menú ⋮ «Opciones» del teléfono: revisada, dar toque, historial, editar, regresar y archivar/desarchivar van juntos
 * aquí (cada uno con su permiso de siempre).
 */
const pageMobileMenuItems = computed<DropdownMenuItem[][]>(() => {
  const quick: DropdownMenuItem[] = []
  const detail = pageDetail.value
  if (detail && !isBacklogMode.value) {
    const reviewedAt = reviewedAtOf(detail.id, detail.reviewed_at)
    // Igual que la ✓✓: marcar siempre vuelve a marcar; ya revisada, además sale la hora con la ✕ para quitarla.
    quick.push({
      label: t('tasks.review.mark'),
      icon: 'i-lucide-check-check',
      onSelect: () => { void markReviewed(detail.id, detail.reviewed_at) },
    })
    if (reviewedAt) {
      quick.push({
        label: t('tasks.detail.unmarkReviewed', { time: timeLabelOf(reviewedAt) }),
        icon: 'i-lucide-x',
        color: 'primary',
        onSelect: () => { void unmarkReviewed(detail.id) },
      })
    }
  }
  if (detail) {
    const tokens = displayCount(detail.id, detail.tokens_count)
    quick.push({
      label: t('tasks.detail.giveToken', { n: tokens }),
      icon: 'i-lucide-pointer',
      disabled: isTokenCoolingDown(detail.id),
      onSelect: () => { void giveToken(detail.id) },
    })
  }
  const main: DropdownMenuItem[] = []
  if (canViewHistory.value) {
    main.push({ label: t('tasks.history.button'), icon: 'i-lucide-history', onSelect: openHistoryModal })
  }
  if (canEditTask.value) {
    main.push({ label: t('tasks.form.edit'), icon: 'i-lucide-pencil', onSelect: startEditing })
  }
  const groups: DropdownMenuItem[][] = []
  if (quick.length) {
    groups.push(quick)
  }
  if (main.length) {
    groups.push(main)
  }
  groups.push(...pageMenuItems.value)
  const danger: DropdownMenuItem[] = []
  if (showArchiveProcess.value) {
    danger.push({
      label: isRepeatTask.value ? t('tasks.repeatArchive.submit') : t('tasks.processArchive.submit'),
      icon: 'i-lucide-trash-2',
      color: 'error',
      onSelect: openArchiveProcessModal,
    })
  }
  if (showUnarchiveProcess.value) {
    danger.push({ label: t('tasks.processUnarchive.submit'), icon: 'i-lucide-archive-restore', onSelect: openUnarchiveProcessModal })
  }
  if (danger.length) {
    groups.push(danger)
  }
  return groups
})

/** Botones de estatus compartidos entre el encabezado (escritorio) y la barra de abajo (teléfono). */
const [DefineStatusActions, ReuseStatusActions] = createReusableTemplate()
</script>

<template>
  <!-- Botones según el estatus de la tarea (mismas banderas y permisos de siempre). -->
  <DefineStatusActions>
    <template v-if="isPromotingBacklog || isEditing">
      <UButton
        :label="t('tasks.form.cancel')"
        color="neutral"
        variant="outline"
        class="h-9 rounded-[10px] max-sm:flex-1 max-sm:justify-center"
        :disabled="isSaving"
        @click="isPromotingBacklog ? close() : cancelEditing()"
      />
      <UButton
        :label="isPromotingBacklog ? t('tasks.form.promoteToPending') : t('tasks.form.save')"
        :color="canSubmit ? 'primary' : 'neutral'"
        :variant="canSubmit ? 'solid' : 'soft'"
        type="submit"
        :form="formId"
        :loading="isSaving"
        :disabled="isSaving || !canSubmit"
        :icon="canSubmit ? undefined : 'i-lucide-lock'"
        class="h-9 rounded-[10px] font-semibold max-sm:flex-1 max-sm:justify-center"
        :class="canSubmit ? 'text-on-teal' : 'cursor-not-allowed text-muted-foreground disabled:opacity-100'"
      />
    </template>
    <template v-else>
      <!-- Regresar a un estatus anterior (como antes, a la vista): En progreso → Pendiente y, si nació en backlog,
           Pendiente → Backlog. Piden confirmación con comentario opcional. -->
      <UButton
        v-if="showReturnToPending"
        :label="t('tasks.processReturn.pending.modalTitle')"
        icon="i-lucide-undo-2"
        color="neutral"
        variant="outline"
        class="h-9 rounded-[10px] max-sm:flex-1 max-sm:justify-center"
        :disabled="isAdvancing"
        @click="openReturnProcessModal('pending')"
      />
      <UButton
        v-if="showReturnToBacklog"
        :label="t('tasks.processReturn.backlog.modalTitle')"
        icon="i-lucide-undo-2"
        color="neutral"
        variant="outline"
        class="h-9 rounded-[10px] max-sm:flex-1 max-sm:justify-center"
        :disabled="isAdvancing"
        @click="openReturnProcessModal('backlog')"
      />
      <UButton
        v-if="showPromoteBacklogButton"
        :label="t('tasks.form.promoteToPending')"
        icon="i-lucide-arrow-right"
        color="primary"
        class="h-9 rounded-[10px] font-semibold text-on-teal max-sm:flex-1 max-sm:justify-center"
        :disabled="isSaving"
        @click="startPromoteBacklog"
      />
      <template v-if="showAuthorizeActions">
        <UButton
          :label="t('tasks.processReview.rejected')"
          color="error"
          variant="soft"
          class="h-9 rounded-[10px] max-sm:flex-1 max-sm:justify-center"
          @click="openRejectModal"
        />
        <UButton
          :label="t('tasks.toUpdate.authorize.submit')"
          icon="i-lucide-check"
          color="primary"
          class="h-9 rounded-[10px] font-semibold text-on-teal max-sm:flex-1 max-sm:justify-center"
          :loading="isAdvancing"
          :disabled="!canAuthorize || isAdvancing"
          @click="onAuthorize"
        />
      </template>
      <UButton
        v-else-if="showStartProcess"
        :label="t('tasks.processStart.submit')"
        icon="i-lucide-play"
        color="primary"
        class="h-9 rounded-[10px] font-semibold text-on-teal shadow-[0_4px_20px_rgba(40,205,168,0.35)] max-sm:flex-1 max-sm:justify-center"
        :loading="isAdvancing"
        :disabled="isAdvancing"
        @click="startProcess"
      />
      <template v-else-if="showCloseProcess">
        <UButton
          :label="t('tasks.processClose.inReview')"
          color="neutral"
          variant="outline"
          class="h-9 rounded-[10px] max-sm:flex-1 max-sm:justify-center"
          :disabled="isAdvancing"
          @click="closeProcess('in_review')"
        />
        <UButton
          v-if="showCompleteAction"
          :label="t('tasks.processClose.complete')"
          icon="i-lucide-check"
          color="primary"
          class="h-9 rounded-[10px] font-semibold text-on-teal max-sm:flex-1 max-sm:justify-center"
          :loading="isAdvancing"
          :disabled="isAdvancing"
          @click="closeProcess('complete')"
        />
      </template>
      <template v-else-if="showReviewDecision">
        <UButton
          :label="t('tasks.processReview.rejected')"
          color="error"
          variant="soft"
          class="h-9 rounded-[10px] max-sm:flex-1 max-sm:justify-center"
          @click="openRejectModal"
        />
        <UButton
          v-if="showReviewAuthorizeActions"
          :label="t('tasks.toUpdate.authorize.submit')"
          icon="i-lucide-check"
          color="primary"
          class="h-9 rounded-[10px] font-semibold text-on-teal max-sm:flex-1 max-sm:justify-center"
          :loading="isAdvancing"
          :disabled="!canAuthorize || isAdvancing"
          @click="onAuthorize"
        />
        <UButton
          v-else-if="showReviewCompleteAction"
          :label="t('tasks.processReview.complete')"
          icon="i-lucide-check"
          color="primary"
          class="h-9 rounded-[10px] font-semibold text-on-teal max-sm:flex-1 max-sm:justify-center"
          :loading="isAdvancing"
          :disabled="isAdvancing"
          @click="closeProcess('complete')"
        />
      </template>
      <UButton
        v-else-if="showReopenProcess"
        :label="t('tasks.processReopen.submit')"
        icon="i-lucide-rotate-ccw"
        color="primary"
        class="h-9 rounded-[10px] font-semibold text-on-teal max-sm:flex-1 max-sm:justify-center"
        @click="openReopenProcessModal"
      />
    </template>
  </DefineStatusActions>

  <!-- Bloques compartidos entre el modal de creación y el panel de edición. -->
  <DefineTypeCards>
            <p class="text-xs font-medium text-muted-foreground">
              {{ t('tasks.form.taskType') }}
            </p>
            <!-- Tipos como píldoras chicas (ícono + nombre); la explicación de cada uno va en el tooltip. -->
            <div
              role="radiogroup"
              :aria-label="t('tasks.form.taskType')"
              class="flex flex-wrap gap-1.5"
            >
              <UTooltip
                v-for="option in visibleTaskTypeOptions"
                :key="option.value"
                :text="t(option.descriptionKey)"
                :content="{ side: 'top' }"
              >
                <button
                  type="button"
                  role="radio"
                  :aria-checked="state.type === option.value"
                  class="inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors pointer-coarse:h-9"
                  :class="[
                    state.type === option.value
                      ? 'border-primary bg-aeto-teal-light font-semibold text-aeto-teal-dark'
                      : 'border-border-strong font-medium text-foreground',
                    canEditTaskType
                      ? (state.type === option.value ? '' : 'hover:bg-muted')
                      : 'cursor-default opacity-90',
                  ]"
                  :disabled="!canEditTaskType"
                  @click="selectTaskType(option.value)"
                >
                  <UIcon
                    :name="option.icon"
                    class="size-3.5 shrink-0"
                    :class="state.type === option.value ? 'text-aeto-teal-dark' : 'text-muted-foreground'"
                  />
                  {{ t(`tasks.types.${option.value}`) }}
                </button>
              </UTooltip>
            </div>
  </DefineTypeCards>
  <DefineTypeExtras>
          <div
            v-if="state.type === 'volume'"
            class="space-y-3 rounded-[10px] border border-aeto-teal/30 bg-aeto-teal-light/30 p-3"
          >
            <UFormField
              :label="t('tasks.form.volume.countWhat')"
              name="volumeCountWhat"
              :required="!isReadOnly"
              size="sm"
              :ui="{ label: 'text-xs font-medium' }"
            >
              <UInput
                v-model="state.volumeCountWhat"
                :placeholder="t('tasks.form.volume.countWhatPlaceholder')"
                :disabled="isReadOnly"
                class="w-full"
              />
            </UFormField>

            <div class="grid grid-cols-2 gap-3">
              <UFormField
                :label="t('tasks.form.volume.periodGoal')"
                name="volumePeriodGoal"
                :required="!isReadOnly"
                size="sm"
                :ui="{ label: 'text-xs font-medium' }"
              >
                <UInput
                  v-model="state.volumePeriodGoal"
                  type="number"
                  min="0"
                  :placeholder="t('tasks.form.volume.periodGoalPlaceholder')"
                  :disabled="isReadOnly"
                  class="w-full [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </UFormField>

              <UFormField
                :label="t('tasks.form.volume.pointsPerUnit')"
                name="volumePointsPerUnit"
                :required="!isReadOnly"
                :help="t('tasks.form.volume.pointsPerUnitHelp')"
                size="sm"
                :ui="{ label: 'text-xs font-medium', help: 'text-[11px]' }"
              >
                <UInput
                  v-model="state.volumePointsPerUnit"
                  type="number"
                  min="0"
                  :placeholder="t('tasks.form.volume.pointsPerUnitPlaceholder')"
                  :disabled="isReadOnly"
                  class="w-full [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </UFormField>
            </div>

            <div class="space-y-2">
              <USwitch
                v-model="state.volumeVerifyDates"
                size="sm"
                :label="t('tasks.form.volume.verifyDates')"
                :disabled="isReadOnly"
              />
              <USwitch
                v-model="state.volumeRejectDuplicates"
                size="sm"
                :label="t('tasks.form.volume.rejectDuplicates')"
                :disabled="isReadOnly"
              />
              <USwitch
                v-model="state.volumeNexxaAiAnalysis"
                size="sm"
                :label="t('tasks.form.volume.nexxaAiAnalysis')"
                :disabled="isReadOnly"
              />
            </div>
          </div>

          <div
            v-else-if="state.type === 'multiple_close'"
            class="space-y-2 rounded-[10px] border border-aeto-teal/30 bg-aeto-teal-light/30 p-3"
          >
            <p class="text-xs font-medium text-foreground">
              {{ t('tasks.form.multipleClose.title') }}
              <span
                v-if="!isReadOnly"
                class="text-error"
              >*</span>
              <span class="font-normal text-muted-foreground"> · {{ t('tasks.form.multipleClose.description') }}</span>
            </p>
            <USelect
              v-model="state.taskReviewer"
              multiple
              size="sm"
              :items="reviewerSelectItems"
              :placeholder="t('tasks.form.multipleClose.searchPlaceholder')"
              :loading="usersQuery.isPending.value"
              :disabled="isReadOnly"
              icon="i-lucide-search"
              class="w-full"
            />
          </div>

          <TaskRepeatConfigFields
            v-else-if="state.type === 'repeat'"
            v-model="state.repeatConfig"
            :disabled="isReadOnly"
          />
  </DefineTypeExtras>
  <DefineEffortCards>
            <p class="text-xs font-medium text-muted-foreground">
              {{ t('tasks.form.effort') }}
              <span class="font-normal">({{ t('tasks.form.effortOptional') }})</span>
            </p>
            <!-- Esfuerzo como píldoras chicas; la pista de cada nivel va en el tooltip. -->
            <div class="flex flex-wrap gap-1.5">
              <UTooltip
                v-for="option in effortOptions"
                :key="option.value"
                :text="t(option.hintKey)"
                :content="{ side: 'top' }"
              >
                <button
                  type="button"
                  :disabled="isReadOnly"
                  :aria-pressed="state.effort === option.value"
                  class="inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors disabled:cursor-not-allowed pointer-coarse:h-9"
                  :class="state.effort === option.value
                    ? 'border-primary bg-aeto-teal-light font-semibold text-aeto-teal-dark'
                    : 'border-border-strong font-medium text-foreground hover:bg-muted'"
                  @click="!isReadOnly && (state.effort = state.effort === option.value ? undefined : option.value)"
                >
                  <UIcon
                    :name="option.icon"
                    class="size-3.5 shrink-0"
                    :class="state.effort === option.value ? 'text-aeto-teal-dark' : 'text-muted-foreground'"
                  />
                  {{ t(option.labelKey) }}
                </button>
              </UTooltip>
            </div>
  </DefineEffortCards>

  <!--
    Crear tarea (maqueta UX-01): ventana al centro. Nombre · Proyecto | Responsable · Fecha límite | Prioridad ·
    «Más opciones» (descripción, más tareas, subtareas, tipo, backlog, adjuntos, evidencia, esfuerzo). En el teléfono
    ocupa toda la pantalla.
  -->
  <UModal
    v-if="showAsModal"
    v-model:open="open"
    :title="t('tasks.newTask')"
    :description="moreOptionsSummary"
    :fullscreen="isPhoneScreen"
    :dismissible="!isSaving"
    :close="false"
    :ui="createModalUi"
  >
    <!-- Dictar y cerrar juntos a la derecha del título (la ✕ de Nuxt UI flota en la esquina; esta va en la fila). -->
    <template #actions>
      <div class="flex shrink-0 items-center gap-1.5">
        <TaskVoiceButton
          v-if="can('task', 'voice')"
          toolbar
          :user-id="user?.id"
          :users="voiceUsers"
          :projects="voiceProjects"
          :default-project-id="state.project ?? null"
          :disabled="isSaving"
          @result="applyVoiceTask"
        />
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          square
          class="size-9 rounded-[10px] text-muted-foreground hover:text-foreground"
          :aria-label="t('tasks.form.close')"
          :disabled="isSaving"
          @click="close"
        />
      </div>
    </template>

    <template #body>
      <UForm
        :id="formId"
        :state="state"
        class="flex flex-col gap-3.5 px-3 py-3 min-[380px]:px-4 min-[380px]:py-4 sm:px-5"
        @submit="onSubmit"
      >
        <UAlert
          v-if="submitError"
          color="error"
          variant="subtle"
          :title="submitError"
        />

        <UAlert
          v-if="voiceReview"
          :color="voiceReview.needs_review ? 'warning' : 'info'"
          variant="subtle"
          icon="i-lucide-mic"
          :title="voiceReview.needs_review ? t('tasks.form.voice.reviewTitle') : t('tasks.form.voice.filledTitle')"
          :close="{ 'aria-label': t('tasks.form.voice.dismiss') }"
          @update:open="voiceReview = null"
        >
          <template #description>
            <p
              v-if="voiceReview.transcript"
              class="italic"
            >
              «{{ voiceReview.transcript }}»
            </p>
            <ul
              v-if="voiceReview.ambiguities.length"
              class="mt-1.5 list-disc space-y-0.5 pl-4"
            >
              <li
                v-for="ambiguity in voiceReview.ambiguities"
                :key="ambiguity"
              >
                {{ ambiguity }}
              </li>
            </ul>
            <p
              v-if="voiceReview.needs_review"
              class="mt-1.5 font-medium"
            >
              {{ t('tasks.form.voice.reviewHint') }}
            </p>
          </template>
        </UAlert>

        <div class="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
          <!-- Nombre -->
          <UFormField
            :label="t('tasks.form.name')"
            name="name"
            required
            class="sm:col-span-2"
            :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
            :error="createAttempted && !state.name.trim() ? true : undefined"
          >
            <MentionTextarea
              v-model="state.name"
              :company-id="mentionCompanyId"
              :mentions-enabled="!isPersonalProject"
              :placeholder="t('tasks.form.namePlaceholder')"
              :rows="1"
              autoresize
              class="w-full"
            />
          </UFormField>

          <!-- Proyecto (con buscador) -->
          <UFormField
            :label="t('tasks.form.project')"
            name="project"
            required
            :class="isBacklogMode ? 'sm:col-span-2' : ''"
            :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
            :error="createAttempted && state.project == null ? t('tasks.form.projectRequiredHint') : undefined"
          >
            <USelectMenu
              :model-value="state.project"
              v-model:search-term="projectSearchTerm"
              value-key="value"
              :items="projectItems"
              :placeholder="t('tasks.form.projectPlaceholder')"
              :loading="projectsQuery.isPending.value"
              icon="i-lucide-folder"
              :search-input="{
                icon: 'i-lucide-search',
                placeholder: t('tasks.form.projectSearchPlaceholder'),
                loading: isSearchingProjects,
              }"
              ignore-filter
              class="w-full"
              @update:model-value="onProjectSelect"
            >
              <template #item-label="{ item }">
                <TaskProjectOptionLabel
                  :label="String((item as { label?: string }).label ?? '')"
                  :description="projectOptionDescription(item)"
                />
              </template>
            </USelectMenu>
            <!-- Leyenda: de qué trata el proyecto elegido (completa en el tooltip). -->
            <UTooltip
              v-if="selectedProjectDescription"
              :text="selectedProjectDescription"
              :content="{ side: 'bottom', align: 'start' }"
              :ui="{ content: 'h-auto max-w-sm py-1.5', text: 'whitespace-pre-line wrap-break-word' }"
            >
              <p class="mt-1.5 flex items-start gap-1.5 text-xs leading-snug text-muted-foreground">
                <UIcon
                  name="i-lucide-info"
                  class="mt-px h-3.5 w-3.5 shrink-0 text-aeto-teal/80"
                />
                <span class="line-clamp-2 wrap-break-word">{{ selectedProjectDescription }}</span>
              </p>
            </UTooltip>
          </UFormField>

          <!-- Responsable (con buscador) + grupo -->
          <UFormField
            v-if="!isBacklogMode"
            :label="t('tasks.form.responsible')"
            name="assignedTo"
            :required="!isPersonalProject"
            :ui="{ label: 'text-xs font-medium text-muted-foreground', container: 'mt-1' }"
            :error="createAttempted && !state.assignedTo.length ? true : undefined"
          >
            <!-- «Agregarme a mí» al lado de la etiqueta «Responsable» (no abajo). -->
            <template
              v-if="showAssignSelfSwitch && !isPersonalProject"
              #hint
            >
              <USwitch
                :model-value="assignSelfChecked"
                :label="t('tasks.form.assignSelfOnCreate')"
                size="xs"
                :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
                @update:model-value="onToggleAssignSelf"
              />
            </template>
            <USelectMenu
              v-if="!isPersonalProject"
              v-model="state.assignedTo"
              v-model:search-term="userSearchTerm"
              multiple
              value-key="value"
              :items="assigneeSelectItems"
              :placeholder="t('tasks.form.assignedToPlaceholder')"
              :loading="usersQuery.isPending.value"
              icon="i-lucide-user-search"
              :search-input="{
                icon: 'i-lucide-search',
                placeholder: t('tasks.form.assignedToSearchPlaceholder'),
                loading: isSearchingUsers,
              }"
              ignore-filter
              class="w-full"
            />
            <p
              v-else
              class="flex h-9 items-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 text-sm text-muted-foreground"
            >
              <UIcon
                name="i-lucide-lock"
                class="size-3.5 shrink-0"
              />
              {{ t('privateProjects.form.onlyYou') }}
            </p>
            <p
              v-if="selectedGroupLabel"
              class="mt-1 text-xs text-muted-foreground"
            >
              {{ t('tasks.form.groupHint', { name: selectedGroupLabel }) }}
            </p>
            <UAlert
              v-if="showAutoReviewerNotice"
              color="info"
              variant="subtle"
              icon="i-lucide-users"
              :title="t('tasks.form.autoReviewer.changed')"
              close
              class="mt-2"
              @update:open="dismissAutoReviewerNotice"
            />
          </UFormField>

          <!-- Backlog: responsables opcionales -->
          <UFormField
            v-if="showBacklogAssignees"
            :label="t('tasks.form.backlogAssignedTo')"
            name="backlogAssignedTo"
            :help="t('tasks.form.backlogAssignedToHelp')"
            class="sm:col-span-2"
            :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
          >
            <USelectMenu
              v-model="backlogAssigneesModel"
              v-model:search-term="userSearchTerm"
              multiple
              value-key="value"
              :items="backlogAssigneeItems"
              :placeholder="t('tasks.form.backlogAssignedToPlaceholder')"
              :loading="usersQuery.isPending.value"
              icon="i-lucide-user-search"
              :search-input="{
                icon: 'i-lucide-search',
                placeholder: t('tasks.form.assignedToSearchPlaceholder'),
                loading: isSearchingUsers,
              }"
              ignore-filter
              class="w-full"
            />
          </UFormField>

          <!-- Fecha límite: Hoy · Mañana · viernes · Otra -->
          <UFormField
            v-if="!isBacklogMode"
            :label="t('tasks.form.dueDate')"
            name="dueDate"
            required
            :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
          >
            <TaskDueDateChips
              v-model="state.dueDate"
              :min="minDueDate"
              :invalid="createAttempted"
            />
          </UFormField>

          <!-- Prioridad: Baja · Normal · 🚩 Alta · 🚩 Urgente (incluye el esfuerzo: rápido = baja, complejo = alta). -->
          <UFormField
            v-if="!isBacklogMode"
            :label="t('tasks.form.priority')"
            name="urgent"
            :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
          >
            <div
              role="radiogroup"
              :aria-label="t('tasks.form.priority')"
              class="flex h-9 w-full items-stretch rounded-[10px] border border-border-strong bg-input p-[3px]"
            >
              <button
                v-for="option in priorityOptions"
                :key="option.value"
                type="button"
                role="radio"
                :aria-checked="createPriority === option.value"
                class="flex flex-1 items-center justify-center gap-1 rounded-[7px] px-1 text-xs min-[380px]:px-1.5 min-[380px]:text-[13px] transition-colors"
                :class="createPriority === option.value
                  ? `${option.activeClass} font-semibold`
                  : 'font-medium text-muted-foreground hover:text-foreground'"
                @click="setPriority(option.value)"
              >
                <UIcon
                  v-if="option.icon"
                  :name="option.icon"
                  class="size-3.5 shrink-0 max-[359px]:hidden"
                />
                {{ t(option.labelKey) }}
              </button>
            </div>
          </UFormField>

          <!-- Barra de opciones: cada chip abre su sección abajo; «Evidencia» es un interruptor directo. -->
          <div
            class="flex flex-wrap gap-1.5 sm:col-span-2"
            role="toolbar"
            :aria-label="moreOptionsSummary"
          >
            <button
              v-for="chip in createOptionChips"
              :key="chip.key"
              type="button"
              class="inline-flex h-8 pointer-coarse:h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              :class="activeOption === chip.key
                ? 'border-primary bg-aeto-teal-light font-semibold text-aeto-teal-dark'
                : chip.filled
                  ? 'border-primary/60 font-medium text-foreground hover:bg-muted'
                  : 'border-dashed border-border-strong font-medium text-muted-foreground hover:bg-muted hover:text-foreground'"
              :aria-expanded="activeOption === chip.key"
              @click="toggleOption(chip.key)"
            >
              <UIcon
                :name="chip.icon"
                class="size-4 shrink-0"
              />
              {{ chip.label }}
              <span
                v-if="chip.badge"
                class="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 font-mono text-[11px] font-semibold text-on-teal"
              >{{ chip.badge }}</span>
              <UIcon
                v-else-if="chip.filled && activeOption !== chip.key"
                name="i-lucide-check"
                class="size-3.5 shrink-0 text-aeto-teal-dark"
              />
            </button>

            <UTooltip
              v-if="!isBacklogMode"
              :text="t('tasks.form.requiresCloseFileHelp')"
            >
              <button
                type="button"
                role="switch"
                :aria-checked="state.requiresCloseFile"
                class="inline-flex h-8 pointer-coarse:h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                :class="state.requiresCloseFile
                  ? 'border-primary bg-aeto-teal-light font-semibold text-aeto-teal-dark'
                  : 'border-dashed border-border-strong font-medium text-muted-foreground hover:bg-muted hover:text-foreground'"
                @click="state.requiresCloseFile = !state.requiresCloseFile"
              >
                <UIcon
                  :name="state.requiresCloseFile ? 'i-lucide-file-check' : 'i-lucide-file-plus'"
                  class="size-4 shrink-0"
                />
                {{ t('tasks.form.evidenceChip') }}
              </button>
            </UTooltip>

            <!-- Backlog: casilla aparte. Marcada, solo quedan nombre, proyecto, usuarios, descripción, más tareas y
                 adjuntos (lo único que usa un backlog). -->
            <UCheckbox
              v-model="isBacklog"
              :label="t('tasks.form.backlogCheckbox')"
              :title="t('tasks.form.backlogToggle')"
              class="flex h-8 items-center max-sm:w-full sm:ml-auto"
              :ui="{ label: 'text-[13px] font-medium text-foreground' }"
            />
          </div>

          <!-- Sección del chip activo (montadas siempre para no perder lo capturado; solo se muestra una). -->
          <div
            v-show="activeOption"
            class="rounded-[12px] border border-border bg-input/40 p-3 sm:col-span-2"
          >
            <UFormField
              v-show="activeOption === 'description'"
              :label="t('tasks.form.description')"
              name="description"
            >
              <MentionTextarea
                v-model="state.description"
                :company-id="mentionCompanyId"
                :mentions-enabled="!isPersonalProject"
                :placeholder="t('tasks.form.descriptionPlaceholder')"
                :rows="3"
                :maxrows="10"
                autoresize
                class="w-full"
              />
            </UFormField>

            <div v-show="activeOption === 'moreTasks'">
              <TaskMoreTasksField
                v-model:rows="moreTaskRows"
                :backlog="isBacklogMode"
              />
            </div>

            <div v-show="activeOption === 'subtasks'">
              <TaskSubtasksField
                v-if="!isBacklogMode"
                v-model:rows="subtaskRows"
                :user-items="subtaskUserItems"
                :users-loading="usersQuery.isPending.value || isSearchingUsers"
              />
            </div>

            <div
              v-show="activeOption === 'type'"
              class="space-y-4"
            >
              <div class="space-y-2">
                <ReuseTypeCards />
              </div>
              <ReuseTypeExtras />
            </div>

            <div v-show="activeOption === 'attachments'">
              <TaskAttachmentsField
                v-model:pending-files="pendingAttachments"
                v-model:existing-files="existingAttachments"
              />
            </div>
          </div>
        </div>
      </UForm>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap items-center gap-2">
        <span
          v-if="missingFields.length"
          class="mr-auto inline-flex min-w-0 items-center gap-1.5 text-xs leading-4 text-warning-text max-sm:w-full"
          aria-live="polite"
        >
          <UIcon
            name="i-lucide-circle-alert"
            class="size-4 shrink-0"
          />
          <span class="truncate">{{ t('tasks.form.missing', { fields: missingFields.join(', ').toLocaleLowerCase() }) }}</span>
        </span>
        <span
          v-else
          class="mr-auto"
        />
        <UButton
          :label="t('tasks.form.cancel')"
          color="neutral"
          variant="outline"
          class="h-10 justify-center rounded-[10px] px-3.5 max-sm:flex-1 sm:h-9"
          :disabled="isSaving"
          @click="close"
        />
        <UButton
          :label="t('tasks.form.create')"
          :color="canSubmit ? 'primary' : 'neutral'"
          :variant="canSubmit ? 'solid' : 'soft'"
          type="submit"
          :form="formId"
          :loading="isSaving"
          :disabled="isSaving"
          :aria-disabled="!canSubmit"
          :icon="canSubmit ? undefined : 'i-lucide-lock'"
          class="h-10 justify-center rounded-[10px] px-4 font-semibold max-sm:flex-1 sm:h-9"
          :class="canSubmit ? 'text-on-teal shadow-[0_4px_20px_rgba(40,205,168,0.35)]' : 'cursor-not-allowed text-muted-foreground'"
          @click="onCreateClick"
        />
      </div>
    </template>
  </UModal>

  <!--
    Página de la tarea (maqueta UX-06): todo en una sola pantalla (encabezado, datos, descripción, subtareas y
    documentos) y, a la derecha, solo los mensajes. En teléfono/tablet: pestañas Detalle | Mensajes.
  -->
  <div
    v-else
    class="flex h-full min-h-0 w-full flex-col lg:flex-row"
  >
    <!-- Pestañas en teléfono/tablet -->
    <nav
      class="flex h-10 shrink-0 items-stretch gap-1 border-b border-border px-3 lg:hidden"
      :aria-label="t('tasks.detail.tabs.detail')"
    >
      <button
        v-for="panel in (['detail', 'messages'] as const)"
        :key="panel"
        type="button"
        class="-mb-px flex items-center border-b-2 px-3 text-[13px] transition-colors"
        :class="mobilePanel === panel
          ? 'border-primary font-semibold text-foreground'
          : 'border-transparent font-medium text-muted-foreground hover:text-foreground'"
        @click="mobilePanel = panel"
      >
        {{ t(`tasks.detail.tabs.${panel}`) }}
      </button>
    </nav>

    <!-- Columna principal -->
    <main
      class="min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain scrollbar-none"
      :class="mobilePanel === 'detail' ? 'flex' : 'hidden lg:flex'"
    >
      <div class="flex flex-col gap-3.5 px-3 pb-6 pt-4 sm:px-6">
        <button
          type="button"
          class="inline-flex items-center gap-1 self-start text-xs text-muted-foreground transition-colors hover:text-foreground"
          @click="emit('back')"
        >
          <UIcon name="i-lucide-chevron-left" class="size-4" />
          {{ backLabel || t('tasks.detail.back') }}
        </button>

        <div
          v-if="taskDetailQuery.isPending.value"
          class="space-y-3"
        >
          <USkeleton class="h-6 w-1/2" />
          <USkeleton class="h-8 w-full" />
          <USkeleton class="h-28 w-full" />
          <USkeleton class="h-16 w-full" />
        </div>

        <UAlert
          v-else-if="taskDetailQuery.isError.value"
          color="error"
          variant="subtle"
          :title="detailNotFound ? t('privateProjects.unavailable.title') : t('tasks.loadError')"
          :description="detailNotFound ? t('privateProjects.unavailable.description') : undefined"
        />

        <template v-else-if="pageDetail">
          <!-- Editando (computadora): solo los botones Cancelar / Guardar, arriba a la derecha donde van las acciones, y
               fijos al bajar por el formulario (sin barra: alto 0, flotan sobre el contenido). -->
          <div
            v-if="isEditing || isPromotingBacklog"
            class="pointer-events-none sticky top-2 z-20 -mb-3.5 hidden h-0 justify-end sm:flex"
          >
            <div class="pointer-events-auto flex items-center gap-2 rounded-xl bg-background/90 p-1 shadow-sm backdrop-blur">
              <ReuseStatusActions />
            </div>
          </div>

          <!-- Encabezado: chips · nombre · acciones -->
          <div class="relative flex flex-wrap items-start gap-3">
            <div class="flex min-w-0 flex-[1_1_420px] flex-col gap-2">
              <div class="flex flex-wrap items-center gap-1.5 text-xs max-sm:pr-11">
                <span class="font-mono text-[13px] text-muted-foreground">TSK-{{ pageDetail.id }}</span>
                <span
                  v-if="statusMeta"
                  class="inline-flex h-[22px] items-center rounded-full px-2 font-medium"
                  :class="taskStatusPillClass(pageDetail.status)"
                >{{ t(statusMeta.labelKey) }}</span>
                <span
                  v-if="pagePriority"
                  class="inline-flex h-[22px] items-center gap-1 rounded-full px-2 font-medium"
                  :class="pagePriority.class"
                >
                  <UIcon name="i-lucide-flag" class="size-3" />
                  {{ pagePriority.label }}
                </span>
                <span class="inline-flex h-[22px] items-center rounded-md border border-border px-2 text-muted-foreground">
                  {{ t(`tasks.types.${state.type}`) }}
                </span>
                <!-- Quién la creó. -->
                <span
                  v-if="pageCreatorName"
                  class="inline-flex h-[22px] min-w-0 max-w-full items-center gap-1 rounded-md border border-border pl-0.5 pr-2 text-muted-foreground"
                  :title="pageCreated"
                >
                  <!-- Círculo de quien la creó (como en la tabla de datos). -->
                  <UserAvatar
                    :user-id="pageDetail.created_by!.id"
                    :initials="personInitials(pageCreatorName)"
                    :name="pageCreatorName"
                    :size="18"
                    :font-size="8"
                    class="shrink-0"
                  />
                  <span class="truncate">{{ t('tasks.detail.createdByLabel', { name: pageCreatorName }) }}</span>
                </span>
                <span
                  v-if="isArchived"
                  class="inline-flex h-[22px] items-center rounded-md bg-muted px-2 text-muted-foreground"
                >{{ t('tasks.sections.archived') }}</span>
                <span
                  v-if="props.authorizeMode"
                  class="inline-flex h-[22px] items-center rounded-full bg-warning/15 px-2 font-medium text-warning-text"
                >{{ t('tasks.toUpdate.authorize.label') }}</span>
                <!-- Desde sm la única ✓✓ es el botón de acciones; aquí solo se ve en el teléfono (ahí el botón va en ⋮)
                     o en backlog (no se puede marcar). -->
                <span
                  class="contents"
                  :class="isBacklogMode ? '' : 'sm:hidden'"
                >
                  <TaskReviewChip
                    :task-id="pageDetail.id"
                    :reviewed-at="pageDetail.reviewed_at"
                    :removable="!isBacklogMode"
                  />
                </span>
              </div>
              <h1 class="text-lg font-semibold leading-[26px] text-foreground [text-wrap:balance] sm:text-xl">
                <MentionText :text="pageDetail.short_description" />
              </h1>
            </div>

            <!-- En el teléfono el ⋮ va en el mismo renglón que el estado, a la derecha (sin renglón vacío arriba). -->
            <div class="flex flex-wrap items-center gap-2 max-sm:absolute max-sm:-top-1.5 max-sm:right-0">

              <!-- Revisada y Dar toque: a la vista desde sm; en el teléfono van dentro de ⋮ «Opciones». Al editar
                   se ocultan: ahí va Cancelar / Guardar, fijo arriba. -->
              <span
                v-if="!isEditing && !isPromotingBacklog"
                class="contents max-sm:hidden"
              >
                <TaskReviewButton
                  v-if="!isBacklogMode"
                  :task-id="pageDetail.id"
                  :reviewed-at="pageDetail.reviewed_at"
                />
                <TaskTokenButton
                  labeled
                  :task-id="pageDetail.id"
                  :count="pageDetail.tokens_count"
                  :givers="pageDetail.tokens_by_user ?? []"
                />
              </span>
              <!-- Acción principal según estatus (en el teléfono va en la barra de abajo). Editando, Cancelar / Guardar
                   van en el bloque fijo de arriba (mismo lugar, pero se queda a la vista al bajar). -->
              <div
                v-if="hasPageStatusActions && !isEditing && !isPromotingBacklog"
                class="hidden items-center gap-2 sm:flex"
              >
                <ReuseStatusActions />
              </div>
              <!-- Acciones a la vista (como en el panel de antes): historial · archivar/desarchivar · editar.
                   En el teléfono van dentro de ⋯ «Opciones». -->
              <template v-if="!isEditing">
                <UTooltip
                  v-if="canViewHistory"
                  :text="t('tasks.history.button')"
                >
                  <UButton
                    icon="i-lucide-history"
                    color="neutral"
                    variant="ghost"
                    square
                    class="size-9 rounded-[10px] text-muted-foreground max-sm:hidden"
                    :aria-label="t('tasks.history.button')"
                    @click="openHistoryModal"
                  />
                </UTooltip>
                <UTooltip
                  v-if="showArchiveProcess"
                  :text="isRepeatTask ? t('tasks.repeatArchive.submit') : t('tasks.processArchive.submit')"
                >
                  <UButton
                    icon="i-lucide-trash-2"
                    color="error"
                    variant="soft"
                    square
                    class="size-9 rounded-[10px] max-sm:hidden"
                    :aria-label="isRepeatTask ? t('tasks.repeatArchive.submit') : t('tasks.processArchive.submit')"
                    @click="openArchiveProcessModal"
                  />
                </UTooltip>
                <UTooltip
                  v-if="showUnarchiveProcess"
                  :text="t('tasks.processUnarchive.submit')"
                >
                  <UButton
                    icon="i-lucide-archive-restore"
                    color="primary"
                    variant="ghost"
                    square
                    class="size-9 rounded-[10px] max-sm:hidden"
                    :aria-label="t('tasks.processUnarchive.submit')"
                    @click="openUnarchiveProcessModal"
                  />
                </UTooltip>
                <UTooltip
                  v-if="canEditTask"
                  :text="t('tasks.form.edit')"
                >
                  <UButton
                    icon="i-lucide-pencil"
                    color="neutral"
                    variant="ghost"
                    square
                    class="size-9 rounded-[10px] text-muted-foreground max-sm:hidden"
                    :aria-label="t('tasks.form.edit')"
                    :disabled="taskDetailQuery.isPending.value || taskDetailQuery.isError.value"
                    @click="startEditing"
                  />
                </UTooltip>
              </template>
              <!-- ⋯ en computadora: solo «Regresar a pendiente / backlog». -->
              <UDropdownMenu
                v-if="pageMenuItems.length && !isEditing"
                :items="pageMenuItems"
                :content="{ align: 'end' }"
              >
                <UButton
                  icon="i-lucide-ellipsis"
                  color="neutral"
                  variant="ghost"
                  square
                  class="size-9 rounded-[10px] text-muted-foreground max-sm:hidden"
                  :aria-label="t('tasks.detail.moreActions')"
                />
              </UDropdownMenu>
              <!-- ⋯ «Opciones» en el teléfono: historial, editar, regresar y archivar. -->
              <UDropdownMenu
                v-if="pageMobileMenuItems.length && !isEditing"
                :items="pageMobileMenuItems"
                :content="{ align: 'end' }"
              >
                <UButton
                  icon="i-lucide-ellipsis-vertical"
                  color="neutral"
                  variant="ghost"
                  square
                  class="size-9 rounded-[10px] text-muted-foreground sm:hidden"
                  :aria-label="t('tasks.detail.options')"
                />
              </UDropdownMenu>
            </div>
          </div>

          <p
            v-if="pageReadOnlyNotice && !isEditing"
            class="flex items-start gap-2 rounded-[10px] bg-input px-3 py-2 text-xs leading-4 text-muted-foreground"
          >
            <UIcon name="i-lucide-lock" class="mt-px size-4 shrink-0" />
            {{ pageReadOnlyNotice }}
          </p>

          <UAlert
            v-if="submitError"
            color="error"
            variant="subtle"
            :title="submitError"
          />

          <!-- Edición en la misma página: los campos de siempre. -->
          <template v-if="isEditing">
            <p class="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {{ t('tasks.detail.editing') }}
            </p>
          <UForm
            :id="formId"
            :state="state"
            class="flex flex-col"
            @submit="onSubmit"
          >
            <div class="space-y-6">
              <div
                v-if="isDetailView && taskDetailQuery.isPending.value"
                class="space-y-3"
              >
                <USkeleton class="h-10 w-full" />
                <USkeleton class="h-24 w-full" />
                <USkeleton class="h-10 w-full" />
                <USkeleton class="h-10 w-2/3" />
              </div>

              <UAlert
                v-else-if="isDetailView && taskDetailQuery.isError.value"
                color="error"
                variant="subtle"
                :title="detailNotFound ? t('privateProjects.unavailable.title') : t('tasks.loadError')"
                :description="detailNotFound ? t('privateProjects.unavailable.description') : undefined"
                class="mb-2"
              />

              <UAlert
                v-if="submitError"
                color="error"
                variant="subtle"
                :title="submitError"
                class="mb-2"
              />

              <UAlert
                v-if="voiceReview && !isDetailView"
                :color="voiceReview.needs_review ? 'warning' : 'info'"
                variant="subtle"
                icon="i-lucide-mic"
                :title="voiceReview.needs_review ? t('tasks.form.voice.reviewTitle') : t('tasks.form.voice.filledTitle')"
                :close="{ 'aria-label': t('tasks.form.voice.dismiss') }"
                @update:open="voiceReview = null"
              >
                <template #description>
                  <p
                    v-if="voiceReview.transcript"
                    class="italic"
                  >
                    «{{ voiceReview.transcript }}»
                  </p>
                  <ul
                    v-if="voiceReview.ambiguities.length"
                    class="mt-1.5 list-disc space-y-0.5 pl-4"
                  >
                    <li
                      v-for="ambiguity in voiceReview.ambiguities"
                      :key="ambiguity"
                    >
                      {{ ambiguity }}
                    </li>
                  </ul>
                  <p
                    v-if="voiceReview.needs_review"
                    class="mt-1.5 font-medium"
                  >
                    {{ t('tasks.form.voice.reviewHint') }}
                  </p>
                </template>
              </UAlert>

              <template v-if="!isDetailView || taskDetailQuery.data.value">
          <UFormField
            :label="t('tasks.form.name')"
            name="name"
            :required="!isReadOnly"
          >
            <template
              v-if="!isDetailView && can('task', 'voice')"
              #hint
            >
              <TaskVoiceButton
                :user-id="user?.id"
                :users="voiceUsers"
                :projects="voiceProjects"
                :default-project-id="state.project ?? null"
                :disabled="isSaving"
                @result="applyVoiceTask"
              />
            </template>
            <MentionTextarea
              v-if="!isReadOnly"
              v-model="state.name"
              :company-id="mentionCompanyId"
              :mentions-enabled="!isPersonalProject"
              :placeholder="t('tasks.form.namePlaceholder')"
              :rows="1"
              autoresize
              class="w-full"
            />
            <p
              v-else
              class="text-sm text-foreground whitespace-pre-wrap break-words"
            >
              <MentionText :text="state.name" />
            </p>
          </UFormField>

          <TaskMoreTasksField
            v-if="!isDetailView"
            v-model:rows="moreTaskRows"
            :backlog="isBacklogMode"
          />

          <UFormField :label="t('tasks.form.description')" name="description">
            <MentionTextarea
              v-if="!isReadOnly"
              v-model="state.description"
              :company-id="mentionCompanyId"
              :mentions-enabled="!isPersonalProject"
              :placeholder="t('tasks.form.descriptionPlaceholder')"
              :rows="3"
              :maxrows="20"
              autoresize
              class="w-full"
            />
            <p
              v-else-if="state.description"
              class="text-sm text-foreground whitespace-pre-wrap break-words"
            >
              <MentionText :text="state.description" />
            </p>
            <p
              v-else
              class="text-sm text-muted-foreground italic"
            >
              {{ t('tasks.form.descriptionPlaceholder') }}
            </p>
          </UFormField>

          <TaskSubtasksField
            v-if="!isBacklogMode && !isDetailView"
            v-model:rows="subtaskRows"
            :user-items="subtaskUserItems"
            :users-loading="usersQuery.isPending.value || isSearchingUsers"
          />

          <TaskSubtaskChecklist
            v-if="isDetailView && !isBacklogMode && taskId != null"
            :task-id="taskId"
            :subtasks="taskDetailQuery.data.value?.subtasks ?? []"
            :disabled="isTaskLocked"
            :restricted="!canModifyThisTask"
            :editing="isEditing"
            :user-items="subtaskUserItems"
            :users-loading="usersQuery.isPending.value || isSearchingUsers"
          />

          <!-- En el detalle de solo lectura el tipo ya va en la etiqueta del encabezado: en móvil las tarjetas sobran. -->
          <div
            class="space-y-2"
            :class="isDetailView && !isEditing ? 'hidden sm:block' : ''"
          >
            <ReuseTypeCards />
          </div>

          <UFormField
            v-if="!isDetailView"
            name="backlog"
          >
            <USwitch
              v-model="isBacklog"
              :label="t('tasks.form.backlogToggle')"
            />
          </UFormField>

          <ReuseTypeExtras />

          <div
            v-if="showSetAsMaster || showApplyToAll"
            class="space-y-3"
          >
            <USwitch
              v-if="showSetAsMaster"
              v-model="state.setAsMaster"
              :label="t('tasks.form.repeat.setAsMaster')"
              :description="t('tasks.form.repeat.setAsMasterHelp')"
            />
            <USwitch
              v-if="showApplyToAll"
              v-model="state.applyToAll"
              :label="t('tasks.form.repeat.applyToAll')"
              :description="t('tasks.form.repeat.applyToAllHelp')"
            />
          </div>

          <TaskAttachmentsField
            v-model:pending-files="pendingAttachments"
            v-model:existing-files="existingAttachments"
            :disabled="isReadOnly"
          />

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <UFormField
              :label="t('tasks.form.project')"
              name="project"
              :required="!isReadOnly"
              :class="isBacklogMode ? 'sm:col-span-2' : ''"
            >
              <USelectMenu
                :model-value="state.project"
                v-model:search-term="projectSearchTerm"
                value-key="value"
                :items="projectItems"
                :placeholder="t('tasks.form.projectPlaceholder')"
                :loading="projectsQuery.isPending.value"
                :disabled="isReadOnly || (isDetailView && isPersonalProject)"
                :search-input="{
                  icon: 'i-lucide-search',
                  placeholder: t('tasks.form.projectSearchPlaceholder'),
                  loading: isSearchingProjects,
                }"
                ignore-filter
                class="w-full"
                @update:model-value="onProjectSelect"
              >
                <template #item-label="{ item }">
                  <TaskProjectOptionLabel
                    :label="String((item as { label?: string }).label ?? '')"
                    :description="projectOptionDescription(item)"
                  />
                </template>
              </USelectMenu>
              <UTooltip
                v-if="selectedProjectDescription"
                :text="selectedProjectDescription"
                :content="{ side: 'bottom', align: 'start' }"
                :ui="{ content: 'h-auto max-w-sm py-1.5', text: 'whitespace-pre-line wrap-break-word' }"
              >
                <p class="mt-1.5 flex items-start gap-1.5 text-xs leading-snug text-muted-foreground">
                  <UIcon
                    name="i-lucide-info"
                    class="mt-px h-3.5 w-3.5 shrink-0 text-aeto-teal/80"
                  />
                  <span class="line-clamp-2 wrap-break-word">{{ selectedProjectDescription }}</span>
                </p>
              </UTooltip>
              <p
                v-if="isDetailView && isPersonalProject"
                class="mt-1 flex items-center gap-1 text-xs text-muted-foreground"
              >
                <UIcon
                  name="i-lucide-lock"
                  class="h-3 w-3 shrink-0"
                />
                {{ t('privateProjects.form.projectLocked') }}
              </p>
            </UFormField>

            <UFormField
              v-if="!isBacklogMode"
              :label="t('tasks.form.dueDate')"
              name="dueDate"
              :required="!isReadOnly"
            >
              <TaskDatePicker
                v-model="state.dueDate"
                :min="isReadOnly ? undefined : minDueDate"
                :disabled="isReadOnly"
              />
            </UFormField>
          </div>

          <div
            v-if="!isBacklogMode"
            class="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <UFormField
              v-if="!isPersonalProject"
              :label="t('tasks.form.assignedTo')"
              name="assignedTo"
              :required="!isReadOnly"
            >
              <USelectMenu
                v-model="state.assignedTo"
                v-model:search-term="userSearchTerm"
                multiple
                value-key="value"
                :items="assigneeSelectItems"
                :placeholder="t('tasks.form.assignedToPlaceholder')"
                :loading="usersQuery.isPending.value"
                :disabled="isReadOnly"
                icon="i-lucide-user-search"
                :search-input="{
                  icon: 'i-lucide-search',
                  placeholder: t('tasks.form.assignedToSearchPlaceholder'),
                  loading: isSearchingUsers,
                }"
                ignore-filter
                class="w-full"
              />
              <USwitch
                v-if="showAssignSelfSwitch"
                :model-value="assignSelfChecked"
                :label="t('tasks.form.assignSelfOnCreate')"
                class="mt-2"
                @update:model-value="onToggleAssignSelf"
              />
              <UAlert
                v-if="showAutoReviewerNotice"
                color="info"
                variant="subtle"
                icon="i-lucide-users"
                :title="t('tasks.form.autoReviewer.changed')"
                close
                class="mt-2"
                @update:open="dismissAutoReviewerNotice"
              />
            </UFormField>

            <UFormField
              v-else
              :label="t('tasks.form.assignedTo')"
              name="assignedTo"
            >
              <p class="flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                <UIcon
                  name="i-lucide-lock"
                  class="h-3.5 w-3.5 shrink-0"
                />
                {{ t('privateProjects.form.onlyYou') }}
              </p>
            </UFormField>

            <UFormField
              :label="t('tasks.form.group')"
              name="group"
            >
              <UInput
                :model-value="selectedGroupLabel"
                :placeholder="t('tasks.form.groupPlaceholder')"
                disabled
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField
            v-if="showBacklogAssignees"
            :label="isDetailView ? t('tasks.form.assignedTo') : t('tasks.form.backlogAssignedTo')"
            name="backlogAssignedTo"
            :help="isDetailView ? undefined : t('tasks.form.backlogAssignedToHelp')"
          >
            <USelectMenu
              v-model="backlogAssigneesModel"
              v-model:search-term="userSearchTerm"
              multiple
              value-key="value"
              :items="backlogAssigneeItems"
              :placeholder="t('tasks.form.backlogAssignedToPlaceholder')"
              :loading="usersQuery.isPending.value"
              :disabled="isDetailView"
              icon="i-lucide-user-search"
              :search-input="{
                icon: 'i-lucide-search',
                placeholder: t('tasks.form.assignedToSearchPlaceholder'),
                loading: isSearchingUsers,
              }"
              ignore-filter
              class="w-full"
            />
          </UFormField>

          <UFormField
            v-if="!isBacklogMode"
            name="urgent"
          >
            <USwitch
              v-model="state.urgent"
              :label="t('tasks.form.markUrgent')"
              :disabled="isReadOnly"
            />
          </UFormField>

          <UFormField
            v-if="!isBacklogMode"
            name="requiresCloseFile"
            :help="t('tasks.form.requiresCloseFileHelp')"
          >
            <USwitch
              v-model="state.requiresCloseFile"
              :label="t('tasks.form.requiresCloseFile')"
              :disabled="isReadOnly"
            />
          </UFormField>

          <!-- Una tarea urgente ya tiene su prioridad: el esfuerzo no aplica y se oculta (también al abrir una existente). -->
          <div
            v-if="!isBacklogMode && !state.urgent"
            class="space-y-2"
          >
            <ReuseEffortCards />
          </div>

          <!-- Oculto de momento: aún no funciona -->
          <div
            v-if="false"
            class="rounded-lg border border-aeto-teal/40 bg-aeto-teal-light/40 p-4 space-y-4"
          >
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-bot" class="h-4 w-4 text-aeto-teal-dark" />
              <p class="text-sm font-medium text-foreground">
                {{ t('tasks.form.nexxtepTitle') }}
              </p>
            </div>

            <ul class="space-y-2">
              <li
                v-for="suggestion in nexxtepSuggestions"
                :key="suggestion.key"
                class="flex items-center justify-between gap-3 text-sm"
              >
                <span class="flex items-center gap-2 min-w-0">
                  <span
                    class="h-2 w-2 rounded-full shrink-0"
                    :class="suggestion.dotClass"
                  />
                  <span class="text-foreground truncate">{{ t(suggestion.key) }}</span>
                </span>
                <UBadge
                  :label="`${suggestion.confidence}%`"
                  color="neutral"
                  variant="subtle"
                  size="sm"
                  class="shrink-0"
                />
              </li>
            </ul>

            <div
              v-if="!isDetailView"
              class="flex flex-wrap gap-2"
            >
              <UButton
                :label="t('tasks.form.nexxtepAccept')"
                color="primary"
                size="sm"
              />
              <UButton
                :label="t('tasks.form.nexxtepDecline')"
                color="neutral"
                variant="outline"
                size="sm"
              />
            </div>
          </div>
              </template>
            </div>
          </UForm>
          </template>

          <template v-else>
            <!-- Pestañas de la tarea (maqueta UX-06): Info general · Subtareas · Documentos · Historial. -->
            <nav
              class="-mx-3 flex h-10 shrink-0 items-stretch gap-1 overflow-x-auto border-b border-border px-3 scrollbar-none sm:mx-0 sm:px-0"
              :aria-label="t('tasks.detail.tabs.label')"
            >
              <button
                v-for="tab in pageTabs"
                :key="tab.id"
                type="button"
                class="-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13px] transition-colors"
                :class="pageTab === tab.id
                  ? 'border-primary font-semibold text-foreground'
                  : 'border-transparent font-medium text-muted-foreground hover:text-foreground'"
                :aria-current="pageTab === tab.id ? 'page' : undefined"
                @click="pageTab = tab.id"
              >
                {{ tab.label }}
                <span
                  v-if="tab.count !== undefined"
                  class="font-mono"
                >{{ tab.count }}</span>
              </button>
            </nav>

            <template v-if="pageTab === 'info'">
            <!-- Datos -->
            <section class="grid grid-cols-1 gap-px overflow-hidden rounded-[14px] border border-border bg-border min-[480px]:grid-cols-2 lg:grid-cols-3">
              <div class="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 py-2.5">
                <span class="text-xs font-medium text-muted-foreground">{{ t('tasks.detail.facts.project') }}</span>
                <UTooltip :text="pageDetail.project_name ?? undefined" :disabled="!pageDetail.project_name">
                  <span class="flex min-w-0 items-center gap-1.5 text-[13px] text-foreground">
                    <UIcon v-if="isPersonalProject" name="i-lucide-lock" class="size-3.5 shrink-0 text-muted-foreground" />
                    <span class="truncate">{{ pageDetail.project_name || t('tasks.detail.noProject') }}</span>
                  </span>
                </UTooltip>
              </div>
              <div class="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 py-2.5">
                <span class="text-xs font-medium text-muted-foreground">{{ t('tasks.detail.facts.assignee') }}</span>
                <span class="flex min-w-0 items-center gap-2 text-[13px] text-foreground">
                  <TaskAssigneeAvatars
                    popover
                    :assignees="pageAssignees"
                    :max="3"
                    :size="22"
                  />
                  <span class="truncate">{{ pageAssignees.map(item => taskAssigneeName(item)).join(', ') || t('tasks.detail.unassigned') }}</span>
                </span>
              </div>
              <div class="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 py-2.5">
                <span class="text-xs font-medium text-muted-foreground">{{ t('tasks.detail.facts.group') }}</span>
                <span class="truncate text-[13px] text-foreground">{{ pageDetail.group_name || t('tasks.detail.noGroup') }}</span>
              </div>
              <div
                v-if="pageDue"
                class="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 py-2.5"
              >
                <span class="text-xs font-medium text-muted-foreground">{{ t('tasks.detail.facts.due') }}</span>
                <span
                  class="truncate font-mono text-[13px]"
                  :class="pageDue.overdue ? 'text-danger' : 'text-foreground'"
                >{{ pageDue.label }}</span>
              </div>
              <div class="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 py-2.5">
                <span class="text-xs font-medium text-muted-foreground">{{ t('tasks.detail.facts.created') }}</span>
                <UTooltip :text="pageCreated">
                  <!-- «1 dic 2026 · 15:39 · por (CS)»: el nombre completo va en el tooltip. -->
                  <span class="flex min-w-0 items-center gap-1.5 font-mono text-[13px] text-muted-foreground">
                    <span class="truncate">{{ formatPageDateTime(pageDetail.created_at) }}</span>
                    <template v-if="pageDetail.created_by">
                      <span class="shrink-0">· {{ t('tasks.detail.createdBy', { name: '' }).trim() }}</span>
                      <UserAvatar
                        :user-id="pageDetail.created_by.id"
                        :initials="personInitials(pageCreatorName)"
                        :name="pageCreatorName"
                        :size="20"
                        :font-size="9"
                        class="shrink-0"
                      />
                    </template>
                  </span>
                </UTooltip>
              </div>
              <div class="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 py-2.5">
                <span class="text-xs font-medium text-muted-foreground">{{ t('tasks.detail.facts.close') }}</span>
                <span
                  v-if="!pageClose.approvals.length"
                  class="truncate text-[13px] text-muted-foreground"
                >{{ pageClose.label }}</span>
                <span
                  v-else
                  class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px]"
                >
                  <span
                    v-for="approval in pageClose.approvals"
                    :key="approval.id"
                    class="inline-flex min-w-0 items-center gap-1"
                    :class="approval.closed ? 'text-aeto-teal-dark' : 'text-muted-foreground'"
                  >
                    <UIcon :name="approval.closed ? 'i-lucide-circle-check' : 'i-lucide-circle'" class="size-3.5 shrink-0" />
                    <span class="truncate">{{ approval.name }}</span>
                  </span>
                </span>
              </div>
              <div
                v-if="pageDetail.finish_at"
                class="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 py-2.5"
              >
                <span class="text-xs font-medium text-muted-foreground">{{ t('tasks.detail.facts.finished') }}</span>
                <span class="truncate font-mono text-[13px] text-muted-foreground">{{ formatPageDateTime(pageDetail.finish_at) }}</span>
              </div>
            </section>

            <p
              v-if="pageDetail.requires_close_file"
              class="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <UIcon name="i-lucide-file-check" class="size-4 shrink-0" />
              {{ t('tasks.detail.evidenceRequired') }}
            </p>

            <!-- Descripción -->
            <section class="flex flex-col gap-1.5">
              <h2 class="text-xs font-medium text-muted-foreground">
                {{ t('tasks.detail.description') }}
              </h2>
              <p
                v-if="pageDetail.long_description"
                class="max-w-[72ch] whitespace-pre-wrap break-words text-[13px] leading-5 text-foreground"
              >
                <MentionText :text="pageDetail.long_description" />
              </p>
              <p
                v-else
                class="text-[13px] italic text-muted-foreground"
              >
                {{ t('tasks.detail.noDescription') }}
              </p>
            </section>

            <!-- Atajo a los documentos (también en su pestaña): solo si hay alguno. -->
            <section
              v-if="pageFiles.length"
              class="flex flex-col gap-1.5"
            >
              <h2 class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                {{ t('tasks.detail.documents') }}
                <span class="font-mono">{{ pageFiles.length }}</span>
                <button
                  v-if="pageFiles.length > 3"
                  type="button"
                  class="ml-auto font-medium text-aeto-teal-dark hover:underline"
                  @click="pageTab = 'documents'"
                >
                  {{ t('tasks.detail.viewAllDocuments', { n: pageFiles.length }) }}
                </button>
              </h2>
              <ul class="flex max-w-[520px] flex-col gap-1.5">
                <li
                  v-for="file in pageFiles.slice(0, 3)"
                  :key="file.url"
                >
                  <a
                    :href="file.url"
                    target="_blank"
                    rel="noopener"
                    class="flex h-11 items-center gap-2.5 rounded-[10px] border border-border bg-card px-3 transition-colors hover:bg-muted"
                    :aria-label="`${t('tasks.detail.openDocument')}: ${file.name}`"
                  >
                    <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-[#6c8cff]/15 text-[#6c8cff]">
                      <UIcon name="i-lucide-file-text" class="size-4" />
                    </span>
                    <span class="min-w-0 flex-1 truncate text-[13px] text-foreground">{{ file.name }}</span>
                    <UIcon name="i-lucide-download" class="size-[18px] shrink-0 text-muted-foreground" />
                  </a>
                </li>
              </ul>
            </section>
            </template>

            <!-- Subtareas (quién la hizo y cuándo) -->
            <template v-else-if="pageTab === 'subtasks'">
            <TaskSubtaskChecklist
              v-if="taskId != null && (pageDetail.subtasks?.length ?? 0) > 0"
              :task-id="taskId"
              :subtasks="pageDetail.subtasks ?? []"
              :disabled="isTaskLocked"
              :restricted="!canModifyThisTask"
              :editing="false"
              :user-items="subtaskUserItems"
              :users-loading="usersQuery.isPending.value || isSearchingUsers"
            />
            <p
              v-else
              class="flex flex-col items-center gap-2 rounded-[14px] border border-dashed border-border px-4 py-10 text-center text-[13px] text-muted-foreground"
            >
              <UIcon name="i-lucide-list-checks" class="size-6" />
              {{ t('tasks.detail.noSubtasks') }}
            </p>
            </template>

            <!-- Documentos -->
            <template v-else-if="pageTab === 'documents'">
            <section class="flex flex-col gap-1.5">
              <ul
                v-if="pageFiles.length"
                class="flex max-w-[520px] flex-col gap-1.5"
              >
                <li
                  v-for="file in pageFiles"
                  :key="file.url"
                >
                  <a
                    :href="file.url"
                    target="_blank"
                    rel="noopener"
                    class="flex h-11 items-center gap-2.5 rounded-[10px] border border-border bg-card px-3 transition-colors hover:bg-muted"
                    :aria-label="`${t('tasks.detail.openDocument')}: ${file.name}`"
                  >
                    <span class="grid size-7 shrink-0 place-items-center rounded-lg bg-[#6c8cff]/15 text-[#6c8cff]">
                      <UIcon name="i-lucide-file-text" class="size-4" />
                    </span>
                    <span class="min-w-0 flex-1 truncate text-[13px] text-foreground">{{ file.name }}</span>
                    <UIcon name="i-lucide-download" class="size-[18px] shrink-0 text-muted-foreground" />
                  </a>
                </li>
              </ul>
              <p
                v-else
                class="flex flex-col items-center gap-2 rounded-[14px] border border-dashed border-border px-4 py-10 text-center text-[13px] text-muted-foreground"
              >
                <UIcon name="i-lucide-file-text" class="size-6" />
                {{ t('tasks.detail.noDocuments') }}
              </p>
            </section>
            </template>

          </template>
        </template>
      </div>

      <!-- Teléfono: acción principal fija abajo (encima del menú inferior). -->
      <div
        v-if="pageDetail && (hasPageStatusActions || isEditing)"
        class="sticky bottom-0 z-10 mt-auto flex gap-2 border-t border-border bg-background/95 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:hidden"
      >
        <ReuseStatusActions />
      </div>
    </main>

    <!-- Mensajes (solo los de las personas) -->
    <aside
      v-if="taskId != null"
      class="min-h-0 flex-col border-border lg:w-[380px] lg:shrink-0 lg:border-l"
      :class="mobilePanel === 'messages' ? 'flex flex-1' : 'hidden lg:flex'"
    >
      <TaskMessenger
        :task-id="taskId"
        :readonly="isArchived"
        :title="t('tasks.detail.messages')"
        class="h-full rounded-none border-0 ring-0"
        @access-lost="onTaskAccessLost"
      />
    </aside>
  </div>

  <TaskReviewDecisionModal
    v-if="taskId != null"
    v-model:open="reviewDecisionModalOpen"
    :task-id="taskId"
    target-status="rejected"
    @success="onReviewDecision"
  />

  <TaskHistoryModal
    v-if="taskId != null && canViewHistory"
    v-model:open="historyModalOpen"
    :task-id="taskId"
  />
  <TaskReopenProcessModal
    v-if="taskId != null"
    v-model:open="reopenProcessModalOpen"
    :task-id="taskId"
    @success="onProcessReopened"
  />

  <TaskReturnProcessModal
    v-if="taskId != null"
    v-model:open="returnProcessModalOpen"
    :task-id="taskId"
    :target="returnProcessTarget"
    @success="onProcessReturned"
  />

  <TaskArchiveProcessModal
    v-if="taskId != null"
    v-model:open="archiveProcessModalOpen"
    :task-id="taskId"
    @success="onProcessArchived"
  />

  <TaskArchiveRepeatModal
    v-if="taskId != null && isRepeatTask"
    v-model:open="archiveRepeatModalOpen"
    :task-id="taskId"
    :start-date="taskDetailQuery.data.value?.start_date"
    @success="onRepeatArchived"
  />

  <TaskUnarchiveProcessModal
    v-if="taskId != null"
    v-model:open="unarchiveProcessModalOpen"
    :task-id="taskId"
    @success="onProcessUnarchived"
  />
</template>
