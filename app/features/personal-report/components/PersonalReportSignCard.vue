<script setup lang="ts">
import PersonalReportStatusBadge from '~/features/personal-report/components/shared/PersonalReportStatusBadge.vue'
import type { RespondPersonalReportPayload } from '~/features/personal-report/types/personal-report-api.types'
import type { PersonalReportView } from '~/features/personal-report/types/personal-report.types'

/**
 * «Firma digital»: la persona del reporte lo acepta (casilla + comentario opcional) o lo rechaza (modal con comentario
 * obligatorio). Ya respondido muestra el estado, la fecha y el comentario; un reporte ajeno queda en solo lectura.
 */
const props = defineProps<{
  view: PersonalReportView
  /** Reporte propio y pendiente. */
  canRespond: boolean
  /** Muestra «¿No reconoces estos datos? Rechazar reporte». Por ahora oculto: solo se acepta. */
  canReject?: boolean
  loading?: boolean
}>()

const emit = defineEmits<{
  respond: [payload: RespondPersonalReportPayload]
}>()

const { t, locale } = useI18n({ useScope: 'local' })

const accepted = ref(false)
const comment = ref('')
const rejectOpen = ref(false)
const rejectComment = ref('')
const rejectTouched = ref(false)

const rejectError = computed(() => (rejectTouched.value && !rejectComment.value.trim() ? t('rejectRequired') : undefined))

const initial = computed(() => (props.view.personName.trim().charAt(0) || '?').toUpperCase())

/** Fecha y hora de la firma: ahora mientras está pendiente. Se refresca cada segundo. */
const now = useNow({ interval: 1000 })
const signDate = computed(() => now.value.toLocaleDateString(locale.value, { day: '2-digit', month: '2-digit', year: 'numeric' }))
const signTime = computed(() => now.value.toLocaleTimeString(locale.value, { timeZoneName: 'short' }))

function accept() {
  emit('respond', { status: 'accepted', comment: comment.value.trim() })
}

function openReject() {
  rejectComment.value = ''
  rejectTouched.value = false
  rejectOpen.value = true
}

function reject() {
  rejectTouched.value = true
  if (!rejectComment.value.trim()) {
    return
  }
  emit('respond', { status: 'rejected', comment: rejectComment.value.trim() })
}

// Al llegar la respuesta del backend (ya no pendiente) se cierra el modal.
watch(() => props.view.status, (status) => {
  if (status !== 'pending') {
    rejectOpen.value = false
  }
})
</script>

<template>
  <section class="overflow-hidden rounded-2xl border border-border bg-card">
    <div class="h-1 bg-gradient-to-r from-aeto-teal to-violet-600" />

    <header class="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5">
      <div class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-widest text-aeto-teal-dark">
          {{ t('eyebrow') }}
        </p>
        <h2 class="text-lg font-semibold text-foreground">
          {{ t('title') }}
        </h2>
        <p class="text-sm text-muted-foreground">
          {{ t('week', { period: view.periodShort }) }}
        </p>
      </div>
      <span class="rounded-md border border-aeto-teal/40 bg-aeto-teal/10 px-3 py-1.5 font-mono text-sm text-aeto-teal-dark">
        {{ view.folio }}
      </span>
    </header>

    <div class="space-y-5 p-5">
      <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div class="flex items-center gap-3">
          <span class="grid size-12 shrink-0 place-items-center rounded-full bg-aeto-teal text-lg font-semibold text-white">
            {{ initial }}
          </span>
          <div class="min-w-0">
            <p class="truncate text-base font-semibold text-foreground">
              {{ view.personName }}
            </p>
            <p
              v-if="view.username"
              class="truncate text-sm text-muted-foreground"
            >
              {{ view.username }}
            </p>
          </div>
        </div>

        <dl class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div class="rounded-lg border border-border bg-muted/40 px-3 py-2">
            <dt class="text-[11px] uppercase text-muted-foreground">
              {{ canRespond ? t('date') : t('respondedAt') }}
            </dt>
            <dd class="font-mono text-sm text-foreground">
              {{ canRespond ? signDate : (view.respondedAt ?? '—') }}
            </dd>
          </div>
          <div
            v-if="canRespond"
            class="rounded-lg border border-border bg-muted/40 px-3 py-2"
          >
            <dt class="text-[11px] uppercase text-muted-foreground">
              {{ t('time') }}
            </dt>
            <dd class="font-mono text-sm text-foreground">
              {{ signTime }}
            </dd>
          </div>
          <div class="rounded-lg border border-border bg-muted/40 px-3 py-2">
            <dt class="text-[11px] uppercase text-muted-foreground">
              {{ t('period') }}
            </dt>
            <dd class="font-mono text-sm text-foreground">
              {{ view.periodShort }}
            </dd>
          </div>
        </dl>
      </div>

      <!-- Pendiente y propio: aceptar o rechazar -->
      <template v-if="canRespond">
        <div class="space-y-4 border-t border-border pt-5">
          <UCheckbox
            v-model="accepted"
            :label="t('legal', { period: view.periodShort })"
            :disabled="loading"
            :ui="{ label: 'text-sm text-muted-foreground font-normal leading-relaxed' }"
          />
          <UFormField :label="t('comment')">
            <UTextarea
              v-model="comment"
              :rows="2"
              autoresize
              :maxlength="1000"
              :disabled="loading"
              :placeholder="t('commentPlaceholder')"
              class="w-full"
            />
          </UFormField>
        </div>

        <div class="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p
            v-if="canReject"
            class="text-sm text-muted-foreground"
          >
            {{ t('notRecognized') }}
            <UButton
              variant="link"
              color="error"
              class="p-0 align-baseline"
              :disabled="loading"
              :label="t('reject')"
              @click="openReject"
            />
          </p>
          <UButton
            size="lg"
            trailing-icon="i-lucide-arrow-right"
            :disabled="!accepted"
            :loading="loading"
            :label="t('accept')"
            class="justify-center sm:ms-auto sm:min-w-64"
            @click="accept"
          />
        </div>
      </template>

      <!-- Ya respondido o reporte ajeno -->
      <div
        v-else
        class="space-y-2 border-t border-border pt-5"
      >
        <div class="flex flex-wrap items-center gap-2">
          <PersonalReportStatusBadge :status="view.status" />
          <span
            v-if="view.respondedAt"
            class="text-sm text-muted-foreground"
          >{{ t('respondedOn', { date: view.respondedAt }) }}</span>
          <span
            v-else-if="view.status === 'pending'"
            class="text-sm text-muted-foreground"
          >{{ t('awaiting') }}</span>
        </div>
        <blockquote
          v-if="view.responseComment"
          class="rounded-lg border-l-4 border-border bg-muted/40 px-3 py-2 text-sm text-foreground"
        >
          {{ view.responseComment }}
        </blockquote>
      </div>
    </div>

    <UModal
      v-model:open="rejectOpen"
      :title="t('rejectTitle')"
      :description="t('rejectDescription')"
      :dismissible="!loading"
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
            autofocus
            :maxlength="1000"
            :disabled="loading"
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
            :disabled="loading"
            :label="t('cancel')"
            @click="rejectOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-circle-x"
            :loading="loading"
            :label="t('rejectConfirm')"
            @click="reject"
          />
        </div>
      </template>
    </UModal>
  </section>
</template>

<i18n lang="yaml">
en:
  eyebrow: Digital signature
  title: Confirm report review
  week: "Week {period}"
  date: Date
  time: Time
  period: Period
  respondedAt: Answered
  legal: "I have reviewed my weekly report for the week {period}, I understand the indicators shown and I accept that this digital signature is recorded as proof of review in the Nexxus system."
  comment: Comment (optional)
  commentPlaceholder: Anything you want to add about your week
  notRecognized: Don't recognize this data?
  reject: Reject report
  accept: Sign and accept
  respondedOn: "on {date}"
  awaiting: Waiting for the person to answer
  rejectTitle: Reject report
  rejectDescription: Tell us what is wrong with the report so it can be reviewed.
  rejectLabel: Reason
  rejectRequired: Write the reason for the rejection
  rejectConfirm: Reject
  cancel: Cancel
es:
  eyebrow: Firma digital
  title: Confirmar revisión del reporte
  week: "Semana {period}"
  date: Fecha
  time: Hora
  period: Período
  respondedAt: Respondido
  legal: "He revisado mi reporte semanal de la semana {period}, entiendo los indicadores mostrados y acepto que esta firma digital queda registrada como constancia de revisión en el sistema Nexxus."
  comment: Comentario (opcional)
  commentPlaceholder: Algo que quieras agregar sobre tu semana
  notRecognized: ¿No reconoces estos datos?
  reject: Rechazar reporte
  accept: Firmar y aceptar
  respondedOn: "el {date}"
  awaiting: En espera de que la persona responda
  rejectTitle: Rechazar reporte
  rejectDescription: Cuéntanos qué está mal en el reporte para que se revise.
  rejectLabel: Motivo
  rejectRequired: Escribe el motivo del rechazo
  rejectConfirm: Rechazar
  cancel: Cancelar
</i18n>
