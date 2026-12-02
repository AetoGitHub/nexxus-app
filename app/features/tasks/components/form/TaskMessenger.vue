<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { useCreateTaskMessage } from '~/features/tasks/composables/form/useCreateTaskMessage'
import { useTaskDetail } from '~/features/tasks/composables/form/useTaskDetail'
import { useMentionCompany } from '~/features/tasks/composables/shared/useMentionCompany'
import { usePrivateProjects } from '~/features/projects/composables/usePrivateProjects'
import { useTaskMessages } from '~/features/tasks/composables/form/useTaskMessages'
import { useTaskMessagesSocket } from '~/features/tasks/composables/form/useTaskMessagesSocket'
import { useUpdateTaskMessage } from '~/features/tasks/composables/form/useUpdateTaskMessage'
import type { TaskMessage } from '~/features/tasks/types/task.types'
import { fileNameFromUrl, fileTypeIcon, resolveTaskMessageContent } from '~/features/tasks/utils/form/task-message.util'
import TaskMessageAttachments from '~/features/tasks/components/form/TaskMessageAttachments.vue'
import TaskMessageDeleteConfirmModal from '~/features/tasks/components/form/TaskMessageDeleteConfirmModal.vue'
import {
  buildTaskMessageUploadDirectory,
  buildTaskUploadFileName,
} from '~/features/tasks/utils/form/task-file-upload.util'
import { useFirebaseUpload } from '~/shared/composables/useFirebaseUpload'
import { removeFileWithThumbnail, splitFilesAndThumbnails } from '~/features/tasks/utils/form/file-thumbnail-pair.util'
import { pastedFiles } from '~/shared/utils/clipboard-files.util'
import { getInitials } from '~/shared/utils/initials'

const props = withDefaults(
  defineProps<{
    taskId: number
    /** Tarea archivada: solo lectura, sin composer de mensajes. */
    readonly?: boolean
    /** Solo mensajes de personas: oculta los eventos del sistema (creada, iniciada, cerrada…). */
    hideSystem?: boolean
    /** Título del encabezado (por defecto «Actividad y chat»). */
    title?: string
  }>(),
  {
    readonly: false,
    hideSystem: false,
    title: undefined,
  },
)

const emit = defineEmits<{
  /** El backend cerró el chat porque ya no hay acceso a la tarea. */
  accessLost: []
}>()

const { t, locale } = useI18n()
const { user, organization, selectedCompanyId } = useAuth()
const { uploadFileWithPreview } = useFirebaseUpload()
const toast = useToast()

const {
  messages,
  isPending,
  isError,
  errorMessage,
} = useTaskMessages(() => props.taskId)

const { status: socketStatus } = useTaskMessagesSocket(() => props.taskId, {
  onAccessDenied: () => emit('accessLost'),
})
/** Las menciones del chat solo sugieren a miembros de la compañía del proyecto de la tarea. */
const taskDetail = useTaskDetail(() => props.taskId)
const companyForMentions = useMentionCompany(() => taskDetail.data.value?.project)
const { isPrivateProject } = usePrivateProjects()
/** En una tarea de un proyecto privado no hay menciones (el backend responde 400): se apaga el autocompletado. */
const isPersonalTask = computed(() =>
  taskDetail.data.value?.is_personal === true || isPrivateProject(taskDetail.data.value?.project),
)
const mentionCompanyId = computed(() => (isPersonalTask.value ? null : companyForMentions.value))
const { mutateAsync: createMessage, isPending: isSending } = useCreateTaskMessage()
const { mutateAsync: updateMessage, isPending: isUpdating } = useUpdateTaskMessage()

/** Ventana durante la que un mensaje propio puede editarse tras enviarse. */
const EDIT_WINDOW_MS = 10 * 60 * 1000
/** Se refresca periódicamente para que el botón de editar desaparezca solo al vencer la ventana. */
const nowTick = ref(Date.now())
let nowTickInterval: ReturnType<typeof setInterval> | null = null

/** Mensaje que se está editando (null = composer en modo "nuevo mensaje"). */
const editingMessage = ref<TaskMessage | null>(null)
/** Adjuntos ya subidos del mensaje en edición; se conservan salvo que el usuario los quite. */
const editingExistingFiles = ref<string[]>([])

/** Mensaje pendiente de confirmar eliminación (null = modal cerrado). */
const deletingMessageId = ref<number | null>(null)
const deleteConfirmOpen = ref(false)

const draft = ref('')
const listEl = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const fileInputEl = ref<HTMLInputElement | null>(null)
const draftInput = useTemplateRef<{ textareaRef: HTMLTextAreaElement | null }>('draftInput')
/** Archivos elegidos, pendientes de subir a Firebase al enviar el mensaje. */
const pendingFiles = ref<File[]>([])
const isUploadingFiles = ref(false)
/** Overlay de drag & drop: activo mientras el usuario arrastra archivos sobre el chat. */
const isDraggingFilesOver = ref(false)
/** Cuenta dragenter/dragleave anidados (hijos del contenedor) para no parpadear el overlay. */
let dragDepth = 0
/** Mientras el usuario esté al final, la vista queda anclada al mensaje más reciente. */
const isPinnedToBottom = ref(true)

const isBusy = computed(() => isSending.value || isUpdating.value || isUploadingFiles.value)
const canSend = computed(() => {
  if (isBusy.value) {
    return false
  }
  const hasContent = draft.value.trim().length > 0
  const hasFiles = pendingFiles.value.length > 0
    || (editingMessage.value != null && editingExistingFiles.value.length > 0)
  return hasContent || hasFiles
})

/**
 * En pantallas táctiles (teclado en pantalla) Enter da salto de línea y solo el botón envía: ahí no existe Shift+Enter,
 * así que con Enter = enviar no habría forma de escribir varios párrafos.
 */
const isTouchInput = useMediaQuery('(pointer: coarse)')

/** Alto visible real: con el teclado abierto en el celular `innerHeight` no cambia, `visualViewport` sí. */
const viewportHeight = ref(800)
function updateViewportHeight() {
  viewportHeight.value = window.visualViewport?.height ?? window.innerHeight
}
onMounted(updateViewportHeight)
useEventListener(import.meta.client ? (window.visualViewport ?? window) : undefined, 'resize', updateViewportHeight)

/** El campo crece hasta el 40 % del alto visible (nunca menos de los 112 px de antes) y a partir de ahí hace scroll. */
const DRAFT_MIN_MAX_HEIGHT_PX = 112
const draftMaxHeight = computed(() => Math.max(DRAFT_MIN_MAX_HEIGHT_PX, Math.round(viewportHeight.value * 0.4)))

/** Con más de ~6 líneas se ofrece expandir el mensaje a un editor grande. */
const DRAFT_EXPAND_FROM_PX = 120
const isDraftExpandable = ref(false)
const expandedOpen = ref(false)

function measureDraft() {
  const el = draftInput.value?.textareaRef
  isDraftExpandable.value = el != null && el.scrollHeight > DRAFT_EXPAND_FROM_PX
}

watch(draft, () => {
  void nextTick(measureDraft)
}, { flush: 'post' })
watch(draftMaxHeight, () => {
  void nextTick(measureDraft)
})

watch(expandedOpen, (isOpen) => {
  if (!isOpen) {
    void nextTick(() => {
      measureDraft()
      draftInput.value?.textareaRef?.focus()
    })
  }
})

/** Enviar desde el editor expandido y cerrarlo si el mensaje salió (el borrador queda vacío). */
async function sendFromExpanded() {
  await sendMessage()
  if (!draft.value.trim()) {
    expandedOpen.value = false
  }
}

const messageCount = computed(() =>
  messages.value.filter(message => !isSystemMessage(message.type)).length,
)

const countLabel = computed(() =>
  t('tasks.messenger.messageCount', { n: messageCount.value }),
)

const socketBadge = computed(() => {
  switch (socketStatus.value) {
    case 'connected':
      return {
        label: t('tasks.messenger.connected'),
        icon: 'i-lucide-wifi',
        color: 'success' as const,
      }
    case 'connecting':
      return {
        label: t('tasks.messenger.connecting'),
        icon: 'i-lucide-loader-circle',
        color: 'warning' as const,
      }
    case 'reconnecting':
      return {
        label: t('tasks.messenger.reconnecting'),
        icon: 'i-lucide-loader-circle',
        color: 'warning' as const,
      }
    case 'error':
      return {
        label: t('tasks.messenger.offline'),
        icon: 'i-lucide-wifi-off',
        color: 'error' as const,
      }
    default:
      return {
        label: t('tasks.messenger.offline'),
        icon: 'i-lucide-wifi-off',
        color: 'neutral' as const,
      }
  }
})

const socketTooltip = computed(() =>
  socketStatus.value === 'error'
    ? t('tasks.messenger.connectionErrorTitle')
    : socketBadge.value.label,
)

function isOwnMessage(profileId: number, username: string) {
  const current = user.value
  if (!current) {
    return false
  }
  return current.id === profileId || current.username === username
}

function isSystemMessage(type: string | undefined) {
  return type != null && type !== 'user'
}

function canEditMessage(message: TaskMessage) {
  if (props.readonly || isSystemMessage(message.type)) {
    return false
  }
  if (!isOwnMessage(message.profile, message.profile_username)) {
    return false
  }
  const createdAt = new Date(message.created_at).getTime()
  if (Number.isNaN(createdAt)) {
    return false
  }
  return nowTick.value - createdAt < EDIT_WINDOW_MS
}

function startEditMessage(message: TaskMessage) {
  if (isBusy.value) {
    return
  }
  editingMessage.value = message
  editingExistingFiles.value = [...(message.files ?? [])]
  pendingFiles.value = []
  draft.value = message.content
  nextTick(() => {
    draftInput.value?.textareaRef?.focus()
  })
}

function cancelEditMessage() {
  editingMessage.value = null
  editingExistingFiles.value = []
  draft.value = ''
  pendingFiles.value = []
}

/** Al editar solo se listan los archivos: sus miniaturas viajan con ellos y se quitan juntos. */
const visibleEditingFiles = computed(() => splitFilesAndThumbnails(editingExistingFiles.value).files)

function removeEditingExistingFile(fileUrl: string) {
  editingExistingFiles.value = removeFileWithThumbnail(editingExistingFiles.value, fileUrl)
}

function isMessageEdited(message: TaskMessage) {
  return message.edited_at != null || message.edited_by != null || message.edited_by_username != null
}

/** Menú de opciones (editar/eliminar): solo en mensajes propios, no eliminados. */
function canShowMessageMenu(message: TaskMessage) {
  if (props.readonly || isSystemMessage(message.type) || message.deleted) {
    return false
  }
  return isOwnMessage(message.profile, message.profile_username)
}

function requestDeleteMessage(message: TaskMessage) {
  deletingMessageId.value = message.id
  deleteConfirmOpen.value = true
}

function onMessageDeleted() {
  if (editingMessage.value?.id === deletingMessageId.value) {
    cancelEditMessage()
  }
  deletingMessageId.value = null
}

function messageMenuItems(message: TaskMessage): DropdownMenuItem[][] {
  return [
    [
      {
        label: t('tasks.messenger.editMessage'),
        icon: 'i-lucide-pencil',
        disabled: !canEditMessage(message),
        onSelect: () => startEditMessage(message),
      },
      {
        label: t('tasks.messenger.deleteMessage'),
        icon: 'i-lucide-trash-2',
        color: 'error',
        onSelect: () => requestDeleteMessage(message),
      },
    ],
  ]
}

/** Color del punto de cada evento del sistema (mismos colores que el tablero). */
const SYSTEM_DOT_CLASS: Record<string, string> = {
  task_created: 'bg-muted-foreground',
  task_updated: 'bg-[#f97316]',
  task_started: 'bg-[#facc15]',
  task_sent_to_review: 'bg-[#ffb020]',
  task_reopened: 'bg-[#ffb020]',
  task_rejected: 'bg-danger',
  close_approved_by: 'bg-aeto-teal',
  task_closed: 'bg-danger',
}

function systemDotClass(message: TaskMessage) {
  return SYSTEM_DOT_CLASS[message.system_key ?? ''] ?? 'bg-muted-foreground'
}

/** «22 oct 2026 · 18:36» en hora de CDMX. */
function formatSystemDate(iso: string) {
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Mexico_City',
  }).format(new Date(iso)).replace(/\./g, '').replace(',', ' ·')
}

/** Lo que se pinta: con hideSystem solo los mensajes de personas. */
const visibleMessages = computed(() =>
  props.hideSystem ? messages.value.filter(message => !isSystemMessage(message.type)) : messages.value,
)

/** Primer mensaje de un bloque consecutivo del mismo remitente (no propio). */
function isFirstIncomingInGroup(message: TaskMessage, index: number) {
  if (isSystemMessage(message.type) || isOwnMessage(message.profile, message.profile_username)) {
    return false
  }

  if (index === 0) {
    return true
  }

  const previous = visibleMessages.value[index - 1]
  if (!previous || isSystemMessage(previous.type)) {
    return true
  }

  return previous.profile !== message.profile
}

function formatTime(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function messageContent(message: TaskMessage) {
  return resolveTaskMessageContent(message, (key, params) => t(key, params ?? {}))
}

function scrollToLatest() {
  if (!listEl.value) {
    return
  }
  listEl.value.scrollTop = listEl.value.scrollHeight
}

async function scrollToLatestAfterRender() {
  await nextTick()
  scrollToLatest()
}

function onListScroll() {
  if (!listEl.value) {
    return
  }

  const distance = listEl.value.scrollHeight
    - listEl.value.scrollTop
    - listEl.value.clientHeight

  isPinnedToBottom.value = distance <= 80
}

function openFilePicker() {
  fileInputEl.value?.click()
}


function onFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const files = input.files ? Array.from(input.files) : []
  pendingFiles.value = [...pendingFiles.value, ...files]
  input.value = ''
}

function removePendingFile(index: number) {
  pendingFiles.value = pendingFiles.value.filter((_, i) => i !== index)
}

/**
 * Ctrl+V con una imagen (captura de pantalla, imagen copiada) o archivos copiados: se adjunta directo, sin guardarla
 * antes en el equipo. Si el portapapeles trae texto, el pegado sigue normal. No se propaga para que el campo de adjuntos
 * del formulario (que también escucha el pegado) no la tome por segunda vez.
 */
function onPaste(event: ClipboardEvent) {
  if (props.readonly) {
    return
  }
  const files = pastedFiles(event)
  if (!files.length) {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  pendingFiles.value = [...pendingFiles.value, ...files]
}

/** Miniatura de las imágenes por adjuntar (incluidas las pegadas); se liberan al quitarlas o al cerrar el chat. */
const previewUrls = new Map<File, string>()

function previewUrl(file: File): string | null {
  if (!file.type.startsWith('image/')) {
    return null
  }
  let url = previewUrls.get(file)
  if (!url) {
    url = URL.createObjectURL(file)
    previewUrls.set(file, url)
  }
  return url
}

onUnmounted(() => {
  previewUrls.forEach(url => URL.revokeObjectURL(url))
  previewUrls.clear()
})

function isFileDrag(event: DragEvent) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

function onDragEnter(event: DragEvent) {
  if (props.readonly || !isFileDrag(event)) {
    return
  }
  dragDepth += 1
  isDraggingFilesOver.value = true
}

function onDragLeave() {
  if (dragDepth > 0) {
    dragDepth -= 1
  }
  if (dragDepth === 0) {
    isDraggingFilesOver.value = false
  }
}

function onFilesDropped(event: DragEvent) {
  dragDepth = 0
  isDraggingFilesOver.value = false
  if (props.readonly) {
    return
  }
  const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
  if (files.length) {
    pendingFiles.value = [...pendingFiles.value, ...files]
  }
}

/** Sube los adjuntos pendientes a Firebase (vía n8n) y devuelve sus URLs finales. */
async function uploadPendingFiles(): Promise<string[]> {
  const organizationId = organization.value?.id
  const companyId = selectedCompanyId.value
  if (organizationId == null || companyId == null) {
    throw new Error('missing_upload_context')
  }

  const directory = buildTaskMessageUploadDirectory(organizationId, companyId, props.taskId)

  isUploadingFiles.value = true
  try {
    const uploaded = await Promise.all(
      pendingFiles.value.map(file =>
        uploadFileWithPreview(file, directory, buildTaskUploadFileName(file.name)),
      ),
    )
    return uploaded.flat()
  }
  finally {
    isUploadingFiles.value = false
  }
}

/** Sube los adjuntos pendientes; en error muestra el toast y devuelve null (nada que enviar). */
async function tryUploadPendingFiles(): Promise<string[] | null> {
  if (!pendingFiles.value.length) {
    return []
  }
  try {
    return await uploadPendingFiles()
  }
  catch (error) {
    const isMissingContext = error instanceof Error && error.message === 'missing_upload_context'
    toast.add({
      title: t('tasks.messenger.attachments.uploadErrorTitle'),
      description: isMissingContext
        ? t('tasks.messenger.attachments.missingContext')
        : parseFetchError(error),
      color: 'error',
    })
    return null
  }
}

async function sendMessage() {
  if (isBusy.value) {
    return
  }

  if (editingMessage.value) {
    await submitEdit()
    return
  }

  const content = draft.value.trim()
  if (!content && pendingFiles.value.length === 0) {
    return
  }

  const uploaded = await tryUploadPendingFiles()
  if (uploaded === null) {
    return
  }

  await createMessage({
    task: props.taskId,
    content,
    files: uploaded.length ? uploaded : undefined,
  })
  draft.value = ''
  pendingFiles.value = []
  isPinnedToBottom.value = true
  await scrollToLatestAfterRender()
  draftInput.value?.textareaRef?.focus()
}

async function submitEdit() {
  const message = editingMessage.value
  if (!message) {
    return
  }

  const content = draft.value.trim()
  if (!content && pendingFiles.value.length === 0 && editingExistingFiles.value.length === 0) {
    return
  }

  const uploaded = await tryUploadPendingFiles()
  if (uploaded === null) {
    return
  }

  await updateMessage({
    id: message.id,
    payload: {
      task: props.taskId,
      content,
      files: [...editingExistingFiles.value, ...uploaded],
    },
  })
  cancelEditMessage()
  isPinnedToBottom.value = true
  await scrollToLatestAfterRender()
  draftInput.value?.textareaRef?.focus()
}

function onKeydown(event: KeyboardEvent) {
  if (isTouchInput.value) {
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    void sendMessage()
  }
}

// El slideover entra animado: el alto real de la lista llega después del primer render,
// así que reanclamos en cada cambio de tamaño mientras el usuario siga al final.
useResizeObserver(contentEl, () => {
  if (isPinnedToBottom.value) {
    scrollToLatest()
  }
})

watch(
  messages,
  () => {
    if (isPinnedToBottom.value) {
      void scrollToLatestAfterRender()
    }
  },
)

watch(
  () => props.taskId,
  () => {
    isPinnedToBottom.value = true
    pendingFiles.value = []
    cancelEditMessage()
    deleteConfirmOpen.value = false
    deletingMessageId.value = null
  },
)

onMounted(() => {
  nowTickInterval = setInterval(() => {
    nowTick.value = Date.now()
  }, 15_000)
})

onUnmounted(() => {
  if (nowTickInterval) {
    clearInterval(nowTickInterval)
  }
})
</script>

<template>
  <div
    class="relative flex h-full min-h-0 w-full flex-col"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent
    @dragleave.prevent="onDragLeave"
    @drop.prevent="onFilesDropped"
    @paste="onPaste"
  >
    <UCard
      variant="outline"
      class="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-none"
      :ui="{
        root: 'divide-y divide-border',
        header: 'px-4 py-3',
        body: 'flex-1 min-h-0 overflow-hidden p-0',
        footer: 'px-3 py-3',
      }"
    >
    <template #header>
      <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-1.5">
          <h2 class="font-semibold truncate">
            {{ title ?? t('tasks.messenger.title') }}
          </h2>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <slot name="header-actions" />
          <UTooltip :text="socketTooltip">
            <UBadge
              :label="socketBadge.label"
              :icon="socketBadge.icon"
              :color="socketBadge.color"
              variant="subtle"
              size="sm"
              :class="{
                '**:data-[slot=leading-icon]:animate-spin': socketStatus === 'connecting'
                  || socketStatus === 'reconnecting',
              }"
            />
          </UTooltip>
          <span class="text-xs text-muted-foreground">
            {{ countLabel }}
          </span>
        </div>
      </div>
    </template>

    <div
      ref="listEl"
      class="h-full min-h-0 overflow-y-auto p-3"
      @scroll.passive="onListScroll"
    >
      <div
        v-if="isPending"
        class="flex h-full items-center justify-center"
      >
        <UIcon
          name="i-lucide-loader-circle"
          class="h-5 w-5 animate-spin text-muted-foreground"
        />
      </div>

      <UAlert
        v-else-if="isError"
        color="error"
        variant="subtle"
        :title="t('tasks.messenger.loadError')"
        :description="errorMessage"
      />

      <div
        v-else-if="visibleMessages.length === 0"
        class="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground"
      >
        {{ t('tasks.messenger.empty') }}
      </div>

      <ul
        v-else
        ref="contentEl"
        class="flex flex-col gap-1.5"
      >
        <li
          v-for="(message, index) in visibleMessages"
          :key="message.id"
          class="flex"
          :class="isSystemMessage(message.type)
            ? 'justify-start'
            : isOwnMessage(message.profile, message.profile_username)
              ? 'justify-end'
              : 'justify-start'"
        >
          <!-- Evento del sistema (maqueta UX-06): punto de color · qué pasó · cuándo. -->
          <div
            v-if="isSystemMessage(message.type)"
            class="my-1.5 flex w-full gap-2.5 px-1"
          >
            <span
              class="mt-[5px] size-2 shrink-0 rounded-full"
              :class="systemDotClass(message)"
              aria-hidden="true"
            />
            <div class="flex min-w-0 flex-col gap-0.5">
              <p class="whitespace-pre-wrap wrap-break-word text-[13px] font-medium leading-[18px] text-foreground">
                <MentionText :text="messageContent(message)" />
              </p>
              <p class="text-xs leading-4 text-muted-foreground">
                {{ formatSystemDate(message.created_at) }}
              </p>
            </div>
          </div>

          <div
            v-else-if="isOwnMessage(message.profile, message.profile_username)"
            class="group flex max-w-[85%] items-end gap-1"
          >
            <div class="min-w-0 rounded-2xl rounded-br-md bg-primary-700 px-3 py-2 text-sm text-white dark:bg-primary/70">
              <p
                v-if="message.deleted"
                class="flex items-center gap-1.5 italic text-white/70"
              >
                <UIcon name="i-lucide-ban" class="h-3.5 w-3.5 shrink-0" />
                {{ t('tasks.messenger.deletedMessage') }}
              </p>
              <template v-else>
                <p
                  v-if="messageContent(message)"
                  class="whitespace-pre-wrap wrap-break-word"
                >
                  <MentionText
                    :text="messageContent(message)"
                    tone="own"
                  />
                </p>
                <TaskMessageAttachments
                  v-if="message.files?.length"
                  :files="message.files"
                  tone="own"
                />
              </template>
              <p class="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/80">
                <span v-if="isMessageEdited(message)">{{ t('tasks.messenger.edited') }} ·</span>
                {{ formatTime(message.created_at) }}
              </p>
            </div>
            <UDropdownMenu
              v-if="canShowMessageMenu(message)"
              :items="messageMenuItems(message)"
              :content="{ align: 'end', sideOffset: 4 }"
            >
              <UButton
                icon="i-lucide-ellipsis"
                color="neutral"
                variant="ghost"
                size="xs"
                square
                class="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
                :disabled="isBusy"
                :aria-label="t('tasks.messenger.messageOptions')"
                @click.stop
              />
            </UDropdownMenu>
          </div>

          <div
            v-else
            class="flex max-w-[85%] items-end gap-2"
          >
            <!-- Avatar nativo: círculo de iniciales (mismo patrón que grupos). -->
            <UserAvatar
              v-if="isFirstIncomingInGroup(message, index)"
              :user-id="message.profile"
              :initials="getInitials(message.profile_username)"
              :size="28"
              :font-size="11"
              :name="message.profile_username"
            />
            <span
              v-else
              class="size-7 shrink-0"
              aria-hidden="true"
            />

            <div class="min-w-0 rounded-2xl rounded-bl-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
              <p
                v-if="isFirstIncomingInGroup(message, index)"
                class="mb-0.5 text-[12px] font-semibold text-teal-500 dark:text-teal-400"
              >
                {{ message.profile_username }}
              </p>
              <p
                v-if="message.deleted"
                class="flex items-center gap-1.5 italic text-muted-foreground"
              >
                <UIcon name="i-lucide-ban" class="h-3.5 w-3.5 shrink-0" />
                {{ t('tasks.messenger.deletedMessage') }}
              </p>
              <template v-else>
                <p
                  v-if="messageContent(message)"
                  class="whitespace-pre-wrap wrap-break-word"
                >
                  <MentionText :text="messageContent(message)" />
                </p>
                <TaskMessageAttachments
                  v-if="message.files?.length"
                  :files="message.files"
                  tone="incoming"
                />
              </template>
              <p class="mt-1 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
                <span v-if="isMessageEdited(message)">{{ t('tasks.messenger.edited') }} ·</span>
                {{ formatTime(message.created_at) }}
              </p>
            </div>
          </div>
        </li>
      </ul>
    </div>

    <template #footer>
      <p
        v-if="props.readonly"
        class="text-center text-xs text-muted-foreground"
      >
        {{ t('tasks.messenger.archivedNotice') }}
      </p>
      <div
        v-else
        class="flex flex-col gap-2"
      >
        <div
          v-if="editingMessage"
          class="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground"
        >
          <span class="flex min-w-0 items-center gap-1.5">
            <UIcon name="i-lucide-pencil" class="h-3.5 w-3.5 shrink-0" />
            <span class="truncate">{{ t('tasks.messenger.editingMessage') }}</span>
          </span>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="xs"
            square
            :aria-label="t('tasks.messenger.cancelEdit')"
            @click="cancelEditMessage"
          />
        </div>

        <ul
          v-if="visibleEditingFiles.length"
          class="flex flex-wrap gap-1.5"
        >
          <li
            v-for="fileUrl in visibleEditingFiles"
            :key="fileUrl"
            class="flex max-w-56 min-w-0 items-center gap-1.5 rounded-lg border border-border bg-muted/40 py-1 pl-2 pr-1 text-xs text-foreground"
          >
            <UIcon
              :name="fileTypeIcon(fileUrl)"
              class="h-3.5 w-3.5 shrink-0 text-muted-foreground"
            />
            <span
              class="min-w-0 truncate"
              :title="fileNameFromUrl(fileUrl)"
            >{{ fileNameFromUrl(fileUrl) }}</span>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              :disabled="isBusy"
              :aria-label="t('tasks.messenger.attachments.remove')"
              @click="removeEditingExistingFile(fileUrl)"
            />
          </li>
        </ul>

        <ul
          v-if="pendingFiles.length"
          class="flex flex-wrap gap-1.5"
        >
          <li
            v-for="(file, index) in pendingFiles"
            :key="`${file.name}-${index}`"
            class="flex max-w-56 min-w-0 items-center gap-1.5 rounded-lg border border-border bg-muted/40 py-1 pl-2 pr-1 text-xs text-foreground"
          >
            <img
              v-if="previewUrl(file)"
              :src="previewUrl(file)!"
              alt=""
              class="h-5 w-5 shrink-0 rounded object-cover"
            >
            <UIcon
              v-else
              :name="fileTypeIcon(file.name)"
              class="h-3.5 w-3.5 shrink-0 text-muted-foreground"
            />
            <span
              class="min-w-0 truncate"
              :title="file.name"
            >{{ file.name }}</span>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              :disabled="isBusy"
              :aria-label="t('tasks.messenger.attachments.remove')"
              @click="removePendingFile(index)"
            />
          </li>
        </ul>

        <div class="flex items-end gap-2">
          <input
            ref="fileInputEl"
            type="file"
            multiple
            class="hidden"
            @change="onFilesSelected"
          >
          <UButton
            icon="i-lucide-paperclip"
            color="neutral"
            variant="ghost"
            size="md"
            square
            :disabled="isBusy"
            :aria-label="t('tasks.messenger.attachments.add')"
            @click="openFilePicker"
          />
          <div
            class="relative min-w-0 flex-1"
            :style="{ '--draft-max-h': `${draftMaxHeight}px` }"
          >
            <MentionTextarea
              ref="draftInput"
              v-model="draft"
              :company-id="mentionCompanyId"
              :mentions-enabled="!isPersonalTask"
              :placeholder="t('tasks.messenger.placeholder')"
              :rows="1"
              autoresize
              :ui="{ base: ['max-h-[var(--draft-max-h)]', isDraftExpandable && 'pr-9'] }"
              @keydown="onKeydown"
            />
            <UButton
              v-if="isDraftExpandable"
              icon="i-lucide-maximize-2"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              class="absolute right-1.5 top-1.5"
              :aria-label="t('tasks.messenger.expandDraft')"
              @click="expandedOpen = true"
            />
          </div>
          <UButton
            :icon="editingMessage ? 'i-lucide-check' : 'i-lucide-send'"
            color="primary"
            size="md"
            square
            :loading="isBusy"
            :disabled="!canSend"
            :aria-label="editingMessage ? t('tasks.messenger.editMessage') : t('tasks.messenger.send')"
            @click="sendMessage"
          />
        </div>
      </div>
    </template>
    </UCard>

    <div
      v-if="isDraggingFilesOver"
      class="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary bg-primary/5 backdrop-blur-sm"
    >
      <UIcon
        name="i-lucide-upload"
        class="h-8 w-8 text-primary"
      />
      <p class="text-sm font-medium text-primary">
        {{ t('tasks.messenger.attachments.dropHint') }}
      </p>
    </div>

    <UModal
      v-model:open="expandedOpen"
      :title="t('tasks.messenger.expandedTitle')"
      :description="isTouchInput ? undefined : t('tasks.messenger.expandedHint')"
      :fullscreen="isTouchInput"
      :ui="{ content: 'sm:max-w-2xl', body: 'flex-1 min-h-0 h-full', footer: 'justify-end' }"
    >
      <template #body>
        <MentionTextarea
          v-model="draft"
          :company-id="mentionCompanyId"
              :mentions-enabled="!isPersonalTask"
          :placeholder="t('tasks.messenger.placeholder')"
          :rows="isTouchInput ? 6 : 14"
          class="w-full"
          :ui="isTouchInput ? { root: 'h-full', base: 'h-full resize-none' } : { base: 'resize-none' }"
          @keydown.ctrl.enter.prevent="sendFromExpanded"
          @keydown.meta.enter.prevent="sendFromExpanded"
        />
      </template>
      <template #footer>
        <UButton
          icon="i-lucide-send"
          color="primary"
          :label="t('tasks.messenger.send')"
          :loading="isBusy"
          :disabled="!canSend"
          @click="sendFromExpanded"
        />
      </template>
    </UModal>

    <TaskMessageDeleteConfirmModal
      v-if="deletingMessageId != null"
      v-model:open="deleteConfirmOpen"
      :message-id="deletingMessageId"
      :task-id="taskId"
      @success="onMessageDeleted"
    />
  </div>
</template>
