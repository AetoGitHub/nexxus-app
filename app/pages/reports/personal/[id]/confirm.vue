<script setup lang="ts">
import PersonalReportSheet from '~/features/personal-report/components/PersonalReportSheet.vue'
import { usePersonalReportDetail } from '~/features/personal-report/composables/usePersonalReportDetail'
import { useRespondPersonalReport } from '~/features/personal-report/composables/usePersonalReportMutations'
import type { RespondPersonalReportPayload } from '~/features/personal-report/types/personal-report-api.types'
import { buildPersonalReportView, formatWeekBounds } from '~/features/personal-report/utils/personal-report-adapter.util'

/**
 * Pantalla bloqueante del reporte semanal OBLIGATORIO (403 `must_answer_report`). Mientras no se responda, la guarda
 * global regresa aquí cualquier navegación (también el botón atrás del sistema). Sin menú, campana ni buscador: solo el
 * reporte en solo lectura, «Confirmar», «No estoy de acuerdo» y «Cerrar sesión».
 */
definePageMeta({ middleware: 'auth', layout: false })

const { t, locale } = useI18n({ useScope: 'local' })
const route = useRoute()
const toast = useToast()
const { logout, setPendingReportId, checkBlocking } = useAuth()

const reportId = computed(() => {
  const id = Number(route.params.id)
  return Number.isInteger(id) && id > 0 ? id : null
})

const detail = usePersonalReportDetail(reportId)
const report = computed(() => detail.data.value ?? null)
const view = computed(() => (report.value ? buildPersonalReportView(report.value, locale.value) : null))

const intro = computed(() => {
  if (!report.value) {
    return ''
  }
  const { from, to } = formatWeekBounds(report.value.period_start, report.value.period_end, locale.value)
  return t('intro', { from, to })
})

useSeoMeta({ title: () => t('title') })

const respond = useRespondPersonalReport()
const isSending = computed(() => respond.isPending.value)

const comment = ref('')
const rejectOpen = ref(false)
const rejectComment = ref('')
const rejectTouched = ref(false)
const rejectError = computed(() =>
  rejectTouched.value && !rejectComment.value.trim() ? t('rejectRequired') : undefined,
)

/**
 * Ya respondido: se libera la app y se vuelve a preguntar a la API. Si hay otro reporte obligatorio, el interceptor lo
 * guarda y manda a confirmarlo; si no, se entra al inicio.
 */
let leaving = false
async function leave() {
  // Lo piden a la vez la respuesta y el cambio de estado del reporte: una sola salida.
  if (leaving) {
    return
  }
  leaving = true
  try {
    setPendingReportId(null)
    // Si hay otro reporte obligatorio, `checkBlocking` lo guarda y lleva a confirmarlo.
    const next = await checkBlocking()
    if (next == null) {
      await navigateTo('/', { replace: true })
    }
  }
  finally {
    leaving = false
  }
}

async function send(payload: RespondPersonalReportPayload) {
  if (reportId.value == null || isSending.value) {
    return
  }
  try {
    await respond.mutateAsync({ id: reportId.value, ...payload })
    rejectOpen.value = false
    toast.add({
      title: payload.status === 'accepted' ? t('acceptedToast') : t('rejectedToast'),
      color: payload.status === 'accepted' ? 'success' : 'warning',
      icon: payload.status === 'accepted' ? 'i-lucide-circle-check' : 'i-lucide-message-square-warning',
    })
    await leave()
  }
  catch (error) {
    // 400: sin comentario al rechazar o ya respondido; el mensaje viene en `status`.
    toast.add({
      title: t('respondError'),
      description: parseFetchError(error),
      color: 'error',
      icon: 'i-lucide-circle-alert',
    })
    // Pudo haberse respondido en otro dispositivo: si ya no está pendiente, se libera.
    const fresh = await detail.refetch()
    if (fresh.data && fresh.data.status !== 'pending') {
      await leave()
    }
  }
}

function confirm() {
  void send({ status: 'accepted', comment: comment.value.trim() })
}

function openReject() {
  rejectComment.value = comment.value
  rejectTouched.value = false
  rejectOpen.value = true
}

function reject() {
  rejectTouched.value = true
  if (!rejectComment.value.trim()) {
    return
  }
  void send({ status: 'rejected', comment: rejectComment.value.trim() })
}

// Otro reporte obligatorio (el interceptor cambió de id): se empieza de cero.
watch(reportId, () => {
  comment.value = ''
  rejectComment.value = ''
  rejectOpen.value = false
})

// Ya respondido (p. ej. en otro dispositivo): no hay nada que confirmar aquí.
watch(
  () => report.value?.status,
  (status) => {
    if (status && status !== 'pending' && !isSending.value) {
      void leave()
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="min-h-dvh bg-background">
    <header class="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
      <div class="mx-auto flex w-full max-w-[920px] items-center justify-between gap-3 px-4 py-3">
        <NexxusLogo class="h-7 w-32" />
        <div class="flex items-center gap-1">
          <UColorModeButton />
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-log-out"
            :label="t('logout')"
            :disabled="isSending"
            @click="logout"
          />
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-[920px] space-y-5 px-4 pb-56 pt-5 sm:pb-44">
      <div class="space-y-1">
        <h1 class="text-xl font-semibold text-foreground">
          {{ t('title') }}
        </h1>
        <p
          v-if="intro"
          class="text-sm text-muted-foreground"
        >
          {{ intro }}
        </p>
      </div>

      <div
        v-if="detail.isPending.value && !detail.error.value"
        class="space-y-4"
        role="status"
      >
        <USkeleton class="h-24 w-full rounded-xl" />
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <USkeleton
            v-for="n in 4"
            :key="n"
            class="h-28 rounded-xl"
          />
        </div>
        <USkeleton class="h-64 w-full rounded-xl" />
      </div>

      <div
        v-else-if="detail.error.value"
        class="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-4 py-12 text-center"
        role="alert"
      >
        <UIcon
          name="i-lucide-circle-alert"
          class="size-8 text-muted-foreground"
        />
        <p class="text-foreground">
          {{ t('loadError') }}
        </p>
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-refresh-cw"
          :label="t('retry')"
          @click="detail.refetch()"
        />
      </div>

      <PersonalReportSheet
        v-else-if="view"
        :view="view"
      />
    </main>

    <!-- Barra fija: comentario opcional y las dos respuestas. -->
    <div
      v-if="view && report?.status === 'pending'"
      class="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div class="mx-auto flex w-full max-w-[920px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-end">
        <UFormField
          :label="t('comment')"
          class="min-w-0 flex-1"
        >
          <UTextarea
            v-model="comment"
            :rows="1"
            autoresize
            :maxrows="4"
            :maxlength="1000"
            :disabled="isSending"
            :placeholder="t('commentPlaceholder')"
            class="w-full"
          />
        </UFormField>
        <div class="flex gap-2">
          <UButton
            color="neutral"
            variant="outline"
            size="lg"
            icon="i-lucide-message-square-warning"
            :label="t('disagree')"
            :disabled="isSending"
            class="flex-1 justify-center sm:flex-none"
            @click="openReject"
          />
          <UButton
            size="lg"
            icon="i-lucide-check"
            :label="t('confirm')"
            :loading="isSending && !rejectOpen"
            :disabled="isSending"
            class="flex-1 justify-center sm:flex-none sm:min-w-40"
            @click="confirm"
          />
        </div>
      </div>
    </div>

    <UModal
      v-model:open="rejectOpen"
      :title="t('rejectTitle')"
      :description="t('rejectHelp')"
      :dismissible="!isSending"
      :close="!isSending"
    >
      <template #body>
        <UFormField
          :label="t('rejectLabel')"
          :error="rejectError"
          required
        >
          <UTextarea
            v-model="rejectComment"
            :rows="4"
            autoresize
            :maxlength="1000"
            :disabled="isSending"
            :placeholder="t('rejectPlaceholder')"
            class="w-full"
            @blur="rejectTouched = true"
          />
        </UFormField>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="t('cancel')"
            :disabled="isSending"
            @click="rejectOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-send"
            :label="t('rejectSend')"
            :loading="isSending"
            :disabled="isSending"
            @click="reject"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
en:
  title: Confirm last week's activities
  intro: "Before continuing, review and confirm your activities for the week of {from} to {to}."
  logout: Sign out
  comment: Comments (optional)
  commentPlaceholder: Anything you want to add…
  confirm: Confirm
  disagree: I don't agree
  rejectTitle: I don't agree with the report
  rejectHelp: Your comment will be seen by your manager.
  rejectLabel: What's wrong?
  rejectPlaceholder: Explain what doesn't match your week…
  rejectRequired: Write a comment to continue
  rejectSend: Send
  cancel: Cancel
  acceptedToast: Report confirmed
  rejectedToast: Your comment was sent to your manager
  respondError: Couldn't save your answer
  loadError: Couldn't load your report
  retry: Retry
es:
  title: Confirma tus actividades de la semana pasada
  intro: "Antes de continuar, revisa y confirma tus actividades de la semana del {from} al {to}."
  logout: Cerrar sesión
  comment: Comentarios (opcional)
  commentPlaceholder: Algo que quieras agregar…
  confirm: Confirmar
  disagree: No estoy de acuerdo
  rejectTitle: No estoy de acuerdo con el reporte
  rejectHelp: Tu comentario lo verá tu manager.
  rejectLabel: ¿Qué no está bien?
  rejectPlaceholder: Explica qué no coincide con tu semana…
  rejectRequired: Escribe un comentario para continuar
  rejectSend: Enviar
  cancel: Cancelar
  acceptedToast: Reporte confirmado
  rejectedToast: Tu comentario se envió a tu manager
  respondError: No se pudo guardar tu respuesta
  loadError: No se pudo cargar tu reporte
  retry: Reintentar
</i18n>
