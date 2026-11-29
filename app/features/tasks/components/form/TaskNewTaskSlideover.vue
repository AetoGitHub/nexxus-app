<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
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
import { taskStatusMeta } from '~/features/tasks/utils/task-format.util'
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
  },
)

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
  return detail != null && canModifyTask(detail, user.value?.id)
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
    label: assignee.username,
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

const userSelectItems = computed(() =>
  withEmptySelectItems(userItems.value, t('common.noUsers'), {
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
    .map(project => ({ label: project.name, value: project.id, icon: 'i-lucide-lock' }))
})

const projectItems = computed(() => {
  const items = withSelectedItems(
    fetchedProjectItems.value,
    [state.project],
    [...allProjectItems.value, ...detailProjectFallbackItems.value],
  )
  const privateItems = privateProjectItems.value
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
  return [
    [{ type: 'label' as const, label: t('privateProjects.form.privateGroup') }, ...privateItems],
    [...(items.length ? [{ type: 'label' as const, label: t('privateProjects.form.companyGroup') }] : []), ...items],
  ]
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
  isPersonalProject.value ? currentUserFallbackItems.value : userSelectItems.value,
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
  isEditing.value = false
  mobilePanel.value = 'detail'
  open.value = false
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
  close()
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

/** apply_to_all en instancias o en la maestra (generated_from null). */
const showApplyToAll = computed(() => isRepeatSeriesEdit.value)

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

async function advanceTask(run: () => Promise<boolean>) {
  if (isAdvancing.value) {
    return
  }
  isAdvancing.value = true
  try {
    if (await run()) {
      close()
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

function onReviewDecision() {
  close()
}

function onProcessReopened() {
  close()
}

function onProcessReturned() {
  close()
}

function onProcessArchived() {
  close()
}

function onRepeatArchived() {
  close()
}

function onProcessUnarchived() {
  close()
}

function onAuthorize() {
  const approval = pendingApprovalForUser.value
  const id = taskId.value
  if (!approval || id == null) {
    return
  }
  void advanceTask(() => authorizeTask(id, approval.id))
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
)

/** Ver `outsideInteractiveSelector`: el clic en ese elemento no cuenta como «clic afuera». */
const slideoverContent = computed(() => {
  const selector = props.outsideInteractiveSelector
  if (!selector) {
    return undefined
  }
  return {
    onInteractOutside: (event: Event) => {
      const target = (event as CustomEvent<{ originalEvent?: Event }>).detail?.originalEvent?.target ?? event.target
      if (target instanceof Element && target.closest(selector)) {
        event.preventDefault()
      }
    },
  }
})

const slideoverUi = computed(() => {
  if (isDetailView.value) {
    return {
      content: 'w-full max-w-md sm:max-w-[60rem] p-0 overflow-hidden',
      header: 'hidden',
      body: 'p-0 flex-1 min-h-0 overflow-hidden',
      footer: 'hidden',
    }
  }

  return {
    content: 'w-full max-w-md sm:max-w-xl',
    body: 'p-0',
    footer: 'border-t border-border',
  }
})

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
</script>

<template>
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
              :items="userSelectItems"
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
            />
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
              :items="userItems"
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
          color="primary"
          type="submit"
          :form="formId"
          :loading="isSaving"
          :disabled="isSaving"
          :aria-disabled="!canSubmit"
          class="h-10 justify-center rounded-[10px] px-4 font-semibold text-on-teal max-sm:flex-1 sm:h-9"
          :class="canSubmit ? 'shadow-[0_4px_20px_rgba(40,205,168,0.35)]' : 'opacity-50'"
          @click="onCreateClick"
        />
      </div>
    </template>
  </UModal>

  <!-- Detalle y edición: panel lateral. -->
  <USlideover
    v-else
    v-model:open="open"
    side="right"
    :close="isDetailView ? false : true"
    :modal="!outsideInteractiveSelector"
    :content="slideoverContent"
    :ui="slideoverUi"
  >
    <template
      v-if="!isDetailView"
      #header
    >
      <div class="flex items-center gap-2 min-w-0">
        <UIcon
          name="i-lucide-plus"
          class="h-5 w-5 text-foreground shrink-0"
        />
        <h2 class="text-base font-semibold text-foreground truncate">
          {{ t('tasks.newTask') }}
        </h2>
        <UBadge
          :label="t(`tasks.types.${state.type}`)"
          color="neutral"
          variant="subtle"
          size="sm"
          class="uppercase tracking-wide shrink-0"
        />
      </div>
    </template>

    <template #body>
      <div class="flex h-full min-h-0 w-full">
        <div
          v-if="isDetailView && taskId != null"
          class="h-full min-h-0 flex-col"
          :class="mobilePanel === 'messages'
            ? 'flex w-full flex-1'
            : 'hidden sm:flex sm:w-80 sm:shrink-0'"
        >
          <TaskMessenger
            :task-id="taskId"
            :readonly="isArchived"
            class="h-full"
            @access-lost="onTaskAccessLost"
          >
            <template #header-actions>
              <UButton
                class="sm:hidden"
                icon="i-lucide-file-text"
                color="neutral"
                variant="ghost"
                size="xs"
                square
                :aria-label="t('tasks.messenger.showDetail')"
                @click="showMobileDetail"
              />
            </template>
          </TaskMessenger>
        </div>

        <div
          class="min-h-0 min-w-0 flex-1 flex-col"
          :class="mobilePanel === 'detail' ? 'flex' : 'hidden sm:flex'"
        >
          <div
            v-if="isDetailView"
            class="flex shrink-0 flex-wrap items-center gap-x-1.5 gap-y-2 border-b border-border px-4 py-3 sm:flex-nowrap sm:justify-between sm:gap-2"
          >
            <!-- En mobile el grupo se "disuelve" (contents): chips y botones fluyen y saltan de línea sin encimarse. -->
            <div class="contents sm:flex sm:min-w-0 sm:items-center sm:gap-2">
              <UIcon
                name="i-lucide-file-text"
                class="h-5 w-5 text-foreground shrink-0 max-sm:hidden"
              />
              <UBadge
                :label="t(`tasks.types.${state.type}`)"
                color="neutral"
                variant="subtle"
                size="sm"
                class="uppercase tracking-wide shrink-0"
              />
              <UBadge
                v-if="statusMeta"
                :label="t(statusMeta.labelKey)"
                :color="statusMeta.color"
                variant="soft"
                size="sm"
                class="uppercase tracking-wide shrink-0"
              />
              <UBadge
                v-if="isDetailView && taskDetailQuery.data.value && !canModifyThisTask"
                :label="t('tasks.form.readOnly')"
                :title="t('tasks.form.readOnlyHint')"
                icon="i-lucide-eye"
                color="neutral"
                variant="subtle"
                size="sm"
                class="uppercase tracking-wide shrink-0"
              />
              <UBadge
                v-if="props.authorizeMode"
                :label="t('tasks.toUpdate.authorize.label')"
                color="warning"
                variant="subtle"
                size="sm"
                class="uppercase tracking-wide shrink-0"
              />
              <TaskCreatedByBadge
                v-if="taskDetailQuery.data.value?.created_by"
                :created-by="taskDetailQuery.data.value.created_by"
              />
            </div>
            <div class="ml-auto flex shrink-0 items-center gap-1">
              <!-- Acción directa (fuera del menú ⋯ en móvil); en backlog solo se muestra la marca. -->
              <TaskReviewButton
                v-if="taskId != null && !isBacklogMode"
                :task-id="taskId"
                :reviewed-at="taskDetailQuery.data.value?.reviewed_at"
              />
              <TaskTokenButton
                v-if="taskId != null"
                :task-id="taskId"
                :count="taskDetailQuery.data.value?.tokens_count"
                :givers="taskDetailQuery.data.value?.tokens_by_user ?? []"
              />
              <UButton
                v-if="!isEditing"
                class="sm:hidden"
                icon="i-lucide-messages-square"
                color="neutral"
                variant="ghost"
                size="md"
                square
                :aria-label="t('tasks.messenger.showMessages')"
                @click="showMobileMessages"
              />
              <!-- Móvil: historial y archivar quedan en un menú (el icono rojo junto al del chat se tocaba sin querer). -->
              <UDropdownMenu
                v-if="taskId != null && mobileMoreActions.length"
                :items="mobileMoreActions"
              >
                <UButton
                  class="sm:hidden"
                  icon="i-lucide-ellipsis-vertical"
                  color="neutral"
                  variant="ghost"
                  size="md"
                  square
                  :aria-label="t('tasks.form.moreActions')"
                />
              </UDropdownMenu>
              <UTooltip
                v-if="taskId != null && canViewHistory"
                :text="t('tasks.history.button')"
              >
                <UButton
                  class="hidden sm:inline-flex"
                  icon="i-lucide-history"
                  color="neutral"
                  variant="ghost"
                  size="md"
                  square
                  :aria-label="t('tasks.history.button')"
                  @click="openHistoryModal"
                />
              </UTooltip>
              <UTooltip
                v-if="showArchiveProcess"
                :text="isRepeatTask ? t('tasks.repeatArchive.submit') : t('tasks.processArchive.submit')"
              >
                <UButton
                  class="hidden sm:inline-flex"
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="soft"
                  size="md"
                  square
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
                  size="md"
                  square
                  :aria-label="t('tasks.processUnarchive.submit')"
                  @click="openUnarchiveProcessModal"
                />
              </UTooltip>
              <UButton
                v-if="!isEditing && canEditTask"
                icon="i-lucide-pencil"
                color="neutral"
                variant="ghost"
                size="md"
                square
                :aria-label="t('tasks.form.edit')"
                :disabled="taskDetailQuery.isPending.value || taskDetailQuery.isError.value"
                @click="startEditing"
              />
              <UButton
                v-else-if="isEditing && !isPromotingBacklog"
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="md"
                square
                :aria-label="t('tasks.form.cancelEdit')"
                :disabled="isSaving"
                @click="cancelEditing"
              />
              <UButton
                v-if="!isEditing"
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="md"
                square
                :aria-label="t('tasks.form.close')"
                @click="close"
              />
            </div>
          </div>

          <!-- Texto completo de la marca "Revisada" (en las fichas solo va la hora). -->
          <TaskReviewChip
            v-if="isDetailView && taskId != null"
            :task-id="taskId"
            :reviewed-at="taskDetailQuery.data.value?.reviewed_at"
            full
            class="shrink-0 border-b border-border px-4 py-2"
          />

          <UForm
            :id="formId"
            :state="state"
            class="flex min-h-0 flex-1 flex-col"
            @submit="onSubmit"
          >
            <div class="flex-1 overflow-y-auto px-4 py-5 space-y-6">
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
              />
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
                :items="userItems"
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

          <div
            v-if="showDetailFooter"
            class="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-3"
          >
            <template v-if="isPromotingBacklog">
              <UButton
                :label="t('tasks.form.cancel')"
                color="neutral"
                variant="ghost"
                :disabled="isSaving"
                @click="close"
              />
              <UButton
                :label="t('tasks.form.promoteToPending')"
                :color="canSubmit ? 'primary' : 'neutral'"
                type="submit"
                :form="formId"
                :loading="isSaving"
                :disabled="isSaving || !canSubmit"
                class="disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </template>
            <template v-else-if="isEditing">
              <UButton
                v-if="showPromoteBacklogButton"
                :label="t('tasks.form.promoteToPending')"
                color="primary"
                variant="outline"
                :disabled="isSaving"
                @click="startPromoteBacklog"
              />
              <UButton
                :label="t('tasks.form.save')"
                :color="canSubmit ? 'primary' : 'neutral'"
                type="submit"
                :form="formId"
                :loading="isSaving"
                :disabled="isSaving || !canSubmit"
                class="disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </template>
            <template v-else>
              <!-- El panel se cierra con la X de arriba: aquí solo van acciones. Regresar de estatus, a la izquierda. -->
              <UButton
                v-if="showReturnToBacklog"
                :label="t('tasks.processReturn.backlog.button')"
                icon="i-lucide-arrow-left"
                color="neutral"
                variant="outline"
                class="mr-auto"
                :disabled="isSaving"
                @click="openReturnProcessModal('backlog')"
              />
              <UButton
                v-if="showReturnToPending"
                :label="t('tasks.processReturn.pending.button')"
                icon="i-lucide-arrow-left"
                color="neutral"
                variant="outline"
                class="mr-auto"
                :disabled="isSaving"
                @click="openReturnProcessModal('pending')"
              />
              <UButton
                v-if="showPromoteBacklogButton"
                :label="t('tasks.form.promoteToPending')"
                color="primary"
                :disabled="isSaving"
                @click="startPromoteBacklog"
              />
              <template v-if="showAuthorizeActions">
                <UButton
                  :label="t('tasks.processReview.rejected')"
                  color="error"
                  variant="solid"
                  @click="openRejectModal"
                />
                <UButton
                  :label="t('tasks.toUpdate.authorize.submit')"
                  color="warning"
                  :loading="isAdvancing"
                  :disabled="!canAuthorize || isAdvancing"
                  @click="onAuthorize"
                />
              </template>
              <UButton
                v-else-if="showStartProcess"
                :label="t('tasks.processStart.submit')"
                color="primary"
                :loading="isAdvancing"
                :disabled="isAdvancing"
                @click="startProcess"
              />
              <template v-else-if="showCloseProcess">
                <UButton
                  :label="t('tasks.processClose.inReview')"
                  color="neutral"
                  variant="outline"
                  :disabled="isAdvancing"
                  @click="closeProcess('in_review')"
                />
                <UButton
                  v-if="showCompleteAction"
                  :label="t('tasks.processClose.complete')"
                  color="primary"
                  :loading="isAdvancing"
                  :disabled="isAdvancing"
                  @click="closeProcess('complete')"
                />
              </template>
              <template v-else-if="showReviewDecision">
                <UButton
                  :label="t('tasks.processReview.rejected')"
                  color="error"
                  variant="solid"
                  @click="openRejectModal"
                />
                <UButton
                  v-if="showReviewAuthorizeActions"
                  :label="t('tasks.toUpdate.authorize.submit')"
                  color="warning"
                  :loading="isAdvancing"
                  :disabled="!canAuthorize || isAdvancing"
                  @click="onAuthorize"
                />
                <UButton
                  v-else-if="showReviewCompleteAction"
                  :label="t('tasks.processReview.complete')"
                  color="primary"
                  :loading="isAdvancing"
                  :disabled="isAdvancing"
                  @click="closeProcess('complete')"
                />
              </template>
              <UButton
                v-else-if="showReopenProcess"
                :label="t('tasks.processReopen.submit')"
                color="primary"
                @click="openReopenProcessModal"
              />
            </template>
          </div>
        </div>
      </div>
    </template>

    <template
      v-if="!isDetailView"
      #footer
    >
      <div class="flex items-center justify-end gap-2 w-full">
        <UButton
          :label="t('tasks.form.cancel')"
          color="neutral"
          variant="ghost"
          :disabled="isSaving"
          @click="close"
        />
        <UButton
          :label="t('tasks.form.create')"
          :color="canSubmit ? 'primary' : 'neutral'"
          type="submit"
          :form="formId"
          :loading="isSaving"
          :disabled="isSaving || !canSubmit"
          class="disabled:opacity-50 disabled:cursor-not-allowed"
        />
      </div>
    </template>
  </USlideover>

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
