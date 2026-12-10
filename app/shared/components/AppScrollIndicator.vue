<script setup lang="ts">
/**
 * Barra de scroll horizontal propia, siempre visible (en el teléfono la nativa no se ve: iOS la oculta). Dice en qué
 * parte del contenido vas y también se arrastra (o se toca) para moverlo. Se pone justo abajo del elemento con scroll.
 */
const props = defineProps<{
  /** Elemento con `overflow-x: auto`. */
  target: HTMLElement | null | undefined
  /** Contenido interno, para recalcular cuando cambia de ancho sin que cambie el contenedor. */
  content?: HTMLElement | null
}>()

/** `true` mientras se arrastra (p. ej. para apagar el snap del contenedor). */
const dragging = defineModel<boolean>('dragging', { default: false })

const indicator = reactive({ size: 1, offset: 0 })
const visible = computed(() => indicator.size < 0.995)

function update() {
  const el = props.target
  if (!el || !el.scrollWidth) {
    return
  }
  indicator.size = Math.min(1, el.clientWidth / el.scrollWidth)
  indicator.offset = el.scrollLeft / el.scrollWidth
}

useEventListener(() => props.target, 'scroll', update, { passive: true })
useResizeObserver(() => props.target, update)
useResizeObserver(() => props.content, update)
watch(() => props.target, () => nextTick(update))

const track = useTemplateRef<HTMLElement>('track')
/** Dónde se tomó el pulgar (fracción del ancho de la pista respecto a su inicio). */
let grab = 0

function scrollFrom(clientX: number) {
  const el = props.target
  if (!el || !track.value) {
    return
  }
  const rect = track.value.getBoundingClientRect()
  const fraction = (clientX - rect.left) / rect.width - grab
  el.scrollLeft = Math.max(0, Math.min(1 - indicator.size, fraction)) * el.scrollWidth
}

function onPointerDown(event: PointerEvent) {
  if (!track.value) {
    return
  }
  const rect = track.value.getBoundingClientRect()
  const at = (event.clientX - rect.left) / rect.width
  const onThumb = at >= indicator.offset && at <= indicator.offset + indicator.size
  // Sobre el pulgar se arrastra desde donde se tomó; fuera de él, el pulgar salta centrado al dedo.
  grab = onThumb ? at - indicator.offset : indicator.size / 2
  dragging.value = true
  track.value.setPointerCapture(event.pointerId)
  scrollFrom(event.clientX)
}

function onPointerMove(event: PointerEvent) {
  if (dragging.value) {
    scrollFrom(event.clientX)
  }
}

function onPointerUp() {
  dragging.value = false
}

defineExpose({ update })
</script>

<template>
  <div
    v-if="visible"
    ref="track"
    class="relative shrink-0 touch-none py-1.5"
    role="scrollbar"
    aria-orientation="horizontal"
    :aria-valuenow="Math.round((indicator.offset / Math.max(0.0001, 1 - indicator.size)) * 100)"
    aria-valuemin="0"
    aria-valuemax="100"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <div class="relative h-1 w-full rounded-full bg-muted">
      <div
        class="absolute inset-y-0 rounded-full transition-colors"
        :class="dragging ? 'bg-aeto-teal' : 'bg-muted-foreground/50'"
        :style="{ left: `${indicator.offset * 100}%`, width: `${indicator.size * 100}%` }"
      />
    </div>
  </div>
</template>
