<script setup lang="ts">
import { useTaskReview } from '~/features/tasks/composables/shared/useTaskReview'
import { useTaskReviewState } from '~/features/tasks/composables/shared/useTaskReviewState'

/**
 * Una sola ✓✓ «Revisada» (tablero, lista y detalle).
 * - Clic: marca la tarea con la hora actual y la manda al final de tus listas. Siempre vuelve a marcar (ciclo sin
 *   fin): nunca se apaga con el clic.
 * - Ya revisada (verde): con el cursor encima sale «Revisada a las 10:35» y la ✕ para quitar la marca. En pantallas
 *   táctiles (sin cursor) aparece una ✕ chiquita al lado: al tocarla muestra la hora y «Quitar revisada».
 * Ni el clic ni el toque abren la ficha o arrastran la tarjeta (`data-no-drag`).
 */
const props = withDefaults(
  defineProps<{
    taskId: number
    /** `reviewed_at` que trae la tarea (lista, Kanban o detalle). */
    reviewedAt?: string | null
  }>(),
  {
    reviewedAt: null,
  },
)

const { t } = useI18n()
const { reviewedAtOf, timeLabelOf } = useTaskReviewState()
const { markReviewed, unmarkReviewed, isPending } = useTaskReview()
const isTouchInput = useMediaQuery('(pointer: coarse)')

const current = computed(() => reviewedAtOf(props.taskId, props.reviewedAt))
const pending = computed(() => isPending(props.taskId))
const timeText = computed(() => (current.value ? t('tasks.review.tooltip', { time: timeLabelOf(current.value) }) : ''))
const markLabel = computed(() => (current.value
  ? t('tasks.review.activeTooltip', { time: timeLabelOf(current.value) })
  : t('tasks.review.mark')))

const infoOpen = ref(false)

function onMark() {
  if (pending.value) {
    return
  }
  void markReviewed(props.taskId, props.reviewedAt)
}

function onUnmark() {
  if (pending.value) {
    return
  }
  infoOpen.value = false
  void unmarkReviewed(props.taskId)
}

const [DefineMark, ReuseMark] = createReusableTemplate()
const [DefineInfo, ReuseInfo] = createReusableTemplate()
</script>

<template>
  <DefineMark>
    <button
      type="button"
      draggable="false"
      data-no-drag
      class="relative inline-flex size-6 shrink-0 items-center justify-center rounded-md transition-colors before:absolute before:-inset-2 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      :class="[
        current
          ? 'bg-aeto-teal/15 text-aeto-teal-dark hover:bg-aeto-teal/25'
          : 'text-muted-foreground hover:bg-muted hover:text-aeto-teal',
        pending ? 'cursor-wait opacity-60' : '',
      ]"
      :aria-label="markLabel"
      @click.stop="onMark"
      @dblclick.stop
      @pointerdown.stop
      @mousedown.stop
      @touchstart.stop.passive
      @keydown.enter.stop
      @keydown.space.stop
    >
      <UIcon
        name="i-lucide-check-check"
        class="size-5 shrink-0"
      />
    </button>
  </DefineMark>

  <!-- «Revisada a las 10:35» + ✕ quitar. -->
  <DefineInfo>
    <div
      class="flex items-center gap-2 py-1 pl-2.5 pr-1 text-xs"
      data-no-drag
      @click.stop
      @pointerdown.stop
      @mousedown.stop
    >
      <UIcon
        name="i-lucide-check-check"
        class="size-3.5 shrink-0 text-aeto-teal"
      />
      <span class="whitespace-nowrap text-foreground">{{ timeText }}</span>
      <UTooltip :text="t('tasks.review.unmark')">
        <button
          type="button"
          class="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-error/10 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          :class="pending ? 'cursor-wait opacity-60' : ''"
          :aria-label="t('tasks.review.unmark')"
          @click.stop="onUnmark"
        >
          <UIcon
            name="i-lucide-x"
            class="size-4"
          />
        </button>
      </UTooltip>
    </div>
  </DefineInfo>

  <!-- Sin revisar: solo la ✓✓ gris con su tooltip. -->
  <UTooltip
    v-if="!current"
    :text="markLabel"
  >
    <ReuseMark />
  </UTooltip>

  <!-- Revisada con cursor: al pasar encima sale la hora y la ✕. -->
  <UPopover
    v-else-if="!isTouchInput"
    mode="hover"
    :open-delay="200"
    :close-delay="150"
    :content="{ side: 'top', sideOffset: 4 }"
    :ui="{ content: 'p-0' }"
  >
    <ReuseMark />
    <template #content>
      <ReuseInfo />
    </template>
  </UPopover>

  <!-- Revisada en pantalla táctil: la ✓✓ y una ✕ chiquita que muestra la hora y «Quitar». -->
  <span
    v-else
    class="inline-flex shrink-0 items-center"
  >
    <ReuseMark />
    <UPopover
      v-model:open="infoOpen"
      :content="{ side: 'top', sideOffset: 4 }"
      :ui="{ content: 'p-0' }"
    >
      <button
        type="button"
        draggable="false"
        data-no-drag
        class="relative -ml-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground before:absolute before:-inset-1.5 before:content-['']"
        :aria-label="timeText"
        @click.stop
        @pointerdown.stop
        @mousedown.stop
        @touchstart.stop.passive
      >
        <UIcon
          name="i-lucide-x"
          class="size-3"
        />
      </button>
      <template #content>
        <ReuseInfo />
      </template>
    </UPopover>
  </span>
</template>
