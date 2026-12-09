<script setup lang="ts">
import type { KanbanColumn, KanbanCreateColumn, KanbanTaskMove } from '~/features/tasks/types/task.types'
import TaskKanbanColumn from '~/features/tasks/components/kanban/TaskKanbanColumn.vue'
import { QUICK_ADVANCE_KEY, useQuickAdvanceTask } from '~/features/tasks/composables/shared/useQuickAdvanceTask'
import { useScrollRestoration } from '~/shared/composables/useScrollRestoration'

const props = withDefaults(
  defineProps<{
    columns: KanbanColumn[]
    selectedTaskId?: number | null
    loading?: boolean
    error?: boolean
    /**
     * true: no mueve en cliente; emite `move` para abrir modal (All/Due/Project).
     * false: move local cosmético (otras vistas).
     */
    confirmBeforeMove?: boolean
    /** Botón crear tarea al pie de cada columna. */
    showCreate?: boolean
    /** Si se define, el botón solo aparece en esas columnas. */
    createColumnIds?: Array<string | number> | null
    /** Las tarjetas llevan el círculo que avanza la tarea de estado con un clic (no aplica a Pendientes de aprobación). */
    quickAdvance?: boolean
  }>(),
  {
    selectedTaskId: null,
    loading: false,
    error: false,
    confirmBeforeMove: false,
    showCreate: true,
    createColumnIds: null,
    quickAdvance: true,
  },
)

const emit = defineEmits<{
  select: [taskId: number]
  create: [column: KanbanCreateColumn]
  /** Drop entre columnas; en All/Due/Project dispara el flujo de confirmación. */
  move: [payload: KanbanTaskMove]
  loadMore: [columnId: string | number]
}>()

const { t } = useI18n()
const { localColumns, moveTask } = useKanbanBoardState(() => props.columns)

// Una tarea que exige evidencia no se puede cerrar de un clic: se abre su detalle para subirla al chat.
const quickAdvanceApi = useQuickAdvanceTask({ onNeedsEvidence: taskId => emit('select', taskId) })
if (props.quickAdvance) {
  provide(QUICK_ADVANCE_KEY, quickAdvanceApi)
}

// Scroll horizontal del tablero: al regresar de una tarea vuelve a la misma columna.
const boardScroller = useTemplateRef<HTMLElement>('boardScroller')
useScrollRestoration(boardScroller, 'kanban-board')

/**
 * Arrastrar para desplazar (mouse/pluma): agarrar cualquier parte del tablero que no sea una tarjeta (fondo de la
 * columna, encabezado, espacio vacío) lo mueve de lado. Las tarjetas se siguen arrastrando para cambiarlas de columna y
 * los botones, campos y enlaces funcionan igual. En pantallas táctiles ya se desliza solo.
 */
const PAN_IGNORE = '[data-kanban-card], button, a, input, textarea, select, label, [role="button"], [role="menuitem"], [contenteditable="true"]'
const PAN_THRESHOLD_PX = 5
const isPanning = ref(false)
/** El tablero tiene desborde horizontal: el cursor muestra la mano para indicar que se puede arrastrar. */
const canPan = ref(false)

function updateCanPan() {
  const el = boardScroller.value
  canPan.value = !!el && el.scrollWidth > el.clientWidth
}
let panStart: { x: number, scrollLeft: number, pointerId: number } | null = null

function onBoardPointerDown(event: PointerEvent) {
  const el = boardScroller.value
  if (!el || event.button !== 0 || event.pointerType === 'touch') {
    return
  }
  if ((event.target as Element | null)?.closest(PAN_IGNORE)) {
    return
  }
  // Sin desborde horizontal no hay nada que desplazar.
  if (el.scrollWidth <= el.clientWidth) {
    return
  }
  // Clic sobre la barra de scroll (debajo del área visible): se deja al navegador para arrastrarla.
  if (event.clientY > el.getBoundingClientRect().top + el.clientHeight) {
    return
  }
  // Sin esto, el navegador empieza a seleccionar texto o un arrastre nativo (que cancela el puntero) y el tablero no se
  // mueve desde el cuerpo de la columna.
  event.preventDefault()
  panStart = { x: event.clientX, scrollLeft: el.scrollLeft, pointerId: event.pointerId }
}

useEventListener(window, 'pointermove', (event: PointerEvent) => {
  const el = boardScroller.value
  if (!panStart || !el || event.pointerId !== panStart.pointerId) {
    return
  }
  const dx = event.clientX - panStart.x
  if (!isPanning.value) {
    if (Math.abs(dx) < PAN_THRESHOLD_PX) {
      return
    }
    isPanning.value = true
    // Si el mouse alcanzó a seleccionar texto antes de pasar el umbral, se suelta.
    window.getSelection()?.removeAllRanges()
  }
  event.preventDefault()
  el.scrollLeft = panStart.scrollLeft - dx
})

function endPan() {
  if (isPanning.value) {
    // El clic que llega al soltar no debe abrir ni activar nada.
    window.addEventListener('click', stopClick, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', stopClick, { capture: true }), 50)
  }
  panStart = null
  isPanning.value = false
}

function stopClick(event: MouseEvent) {
  event.stopPropagation()
  event.preventDefault()
}

/**
 * Rueda del mouse: donde no hay scroll vertical (encabezados, columnas vacías o con pocas tarjetas, huecos) la rueda
 * mueve el tablero de lado. En una columna con más tarjetas de las que caben, la rueda baja la columna como siempre.
 * Shift + rueda y el desplazamiento lateral del trackpad los maneja el navegador.
 */
function onBoardWheel(event: WheelEvent) {
  const el = boardScroller.value
  if (!el || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
    return
  }
  if (el.scrollWidth <= el.clientWidth) {
    return
  }
  const column = (event.target as Element | null)?.closest<HTMLElement>('[data-kanban-column-scroller]')
  if (column && column.scrollHeight > column.clientHeight) {
    return
  }
  event.preventDefault()
  // Firefox puede reportar la rueda en líneas (deltaMode 1) en vez de píxeles.
  el.scrollLeft += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
}

useEventListener(boardScroller, 'wheel', onBoardWheel, { passive: false })

useEventListener(window, 'pointerup', endPan)
useEventListener(window, 'pointercancel', endPan)

/**
 * Indicador de scroll horizontal en el teléfono: la barra nativa no se ve (iOS la oculta), así que abajo del tablero va
 * una barra propia siempre visible que dice en qué parte del tablero estás; también se arrastra (o se toca) para moverlo.
 */
const boardContent = useTemplateRef<HTMLElement>('boardContent')
const indicator = reactive({ size: 1, offset: 0 })
const showIndicator = computed(() => indicator.size < 0.995)
const indicatorDragging = ref(false)

function updateIndicator() {
  const el = boardScroller.value
  if (!el || !el.scrollWidth) {
    return
  }
  indicator.size = Math.min(1, el.clientWidth / el.scrollWidth)
  indicator.offset = el.scrollLeft / el.scrollWidth
}

useEventListener(boardScroller, 'scroll', updateIndicator, { passive: true })
useResizeObserver(boardScroller, updateIndicator)
useResizeObserver(boardContent, updateIndicator)

const indicatorTrack = useTemplateRef<HTMLElement>('indicatorTrack')
/** Dónde se tomó la barra (fracción del ancho de la pista respecto al inicio del pulgar). */
let indicatorGrab = 0

function scrollFromIndicator(clientX: number) {
  const el = boardScroller.value
  const track = indicatorTrack.value
  if (!el || !track) {
    return
  }
  const rect = track.getBoundingClientRect()
  const fraction = (clientX - rect.left) / rect.width - indicatorGrab
  el.scrollLeft = Math.max(0, Math.min(1 - indicator.size, fraction)) * el.scrollWidth
}

function onIndicatorPointerDown(event: PointerEvent) {
  const track = indicatorTrack.value
  if (!track) {
    return
  }
  const rect = track.getBoundingClientRect()
  const at = (event.clientX - rect.left) / rect.width
  const onThumb = at >= indicator.offset && at <= indicator.offset + indicator.size
  // Sobre el pulgar se arrastra desde donde se tomó; fuera de él, el pulgar salta centrado al dedo.
  indicatorGrab = onThumb ? at - indicator.offset : indicator.size / 2
  indicatorDragging.value = true
  track.setPointerCapture(event.pointerId)
  scrollFromIndicator(event.clientX)
}

function onIndicatorPointerMove(event: PointerEvent) {
  if (indicatorDragging.value) {
    scrollFromIndicator(event.clientX)
  }
}

function onIndicatorPointerUp() {
  indicatorDragging.value = false
}

const draggingTaskId = ref<number | null>(null)
const dropTargetId = ref<string | number | null>(null)

function onDragStart(payload: { taskId: number, columnId: string | number }) {
  draggingTaskId.value = payload.taskId
}

function onDragEnd() {
  draggingTaskId.value = null
  dropTargetId.value = null
}

function onDragOverColumn(columnId: string | number) {
  dropTargetId.value = columnId
}

function onDropTask(payload: KanbanTaskMove) {
  draggingTaskId.value = null
  dropTargetId.value = null

  if (props.confirmBeforeMove) {
    if (payload.fromColumnId === payload.toColumnId) {
      return
    }
    emit('move', payload)
    return
  }

  const moved = moveTask(payload)
  if (moved) {
    emit('move', payload)
  }
}

function canCreateInColumn(columnId: string | number) {
  if (!props.showCreate) {
    return false
  }
  if (props.createColumnIds == null) {
    return true
  }
  return props.createColumnIds.includes(columnId)
}
</script>

<template>
  <!--
    Tablero fijo a la altura del viewport disponible:
    scroll X en el board (touch-pan-x en mobile), scroll Y independiente por columna.
  -->
  <div class="flex h-full min-h-0 w-full flex-col">
  <div
    ref="boardScroller"
    class="min-h-0 w-full flex-1 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x scrollbar-subtle max-sm:scrollbar-none max-sm:snap-x max-sm:scroll-px-3"
    :class="[
      isPanning ? 'cursor-grabbing select-none' : canPan ? 'cursor-grab' : '',
      // Mientras se arrastra el indicador no se «imanta» a cada columna; al soltar vuelve a acomodarse.
      indicatorDragging ? '' : 'max-sm:snap-mandatory',
    ]"
    @pointerenter="updateCanPan"
    @pointerdown.capture="onBoardPointerDown"
    @dragstart.capture="panStart && $event.preventDefault()"
  >
    <div v-if="loading && !localColumns.length" class="flex h-full items-stretch gap-3 px-0.5 pb-1.5">
      <USkeleton v-for="n in 3" :key="n" class="h-full w-[min(280px,82vw)] sm:w-auto sm:min-w-[300px] sm:flex-1 shrink-0 rounded-[14px]" />
    </div>

    <p v-else-if="error" class="px-2 py-6 text-sm text-error">
      {{ t('tasks.loadError') }}
    </p>

    <p v-else-if="!localColumns.length" class="px-2 py-6 text-sm text-muted-foreground">
      {{ t('tasks.empty') }}
    </p>

    <!-- Todas las columnas al mismo nivel (alto completo del tablero); cada una baja con scroll infinito y sin
         barra visible. En el teléfono se acomodan una por una al deslizar (snap). -->
    <!-- Computadora: el tablero ocupa todo el ancho y las columnas se reparten el espacio (mín. 300 px cada una; si no
         caben, scroll horizontal). -->
    <div v-else ref="boardContent" class="flex h-full min-h-0 items-stretch gap-3 max-sm:min-w-max sm:w-full pb-1.5 px-0.5">
      <TaskKanbanColumn
        v-for="column in localColumns"
        :key="column.id"
        :column="column"
        :selected-task-id="selectedTaskId"
        :dragging-task-id="draggingTaskId"
        :drop-target-id="dropTargetId"
        :show-create="canCreateInColumn(column.id)"
        @select="emit('select', $event)"
        @create="emit('create', $event)"
        @drag-start="onDragStart"
        @drag-end="onDragEnd"
        @drag-over-column="onDragOverColumn"
        @drop-task="onDropTask"
        @load-more="emit('loadMore', $event)"
      >
        <template #header-extra>
          <slot name="column-header-extra" :column="column" />
        </template>
        <template
          v-if="$slots['column-collapsed-extra']"
          #collapsed-extra
        >
          <slot name="column-collapsed-extra" :column="column" />
        </template>
      </TaskKanbanColumn>
    </div>
  </div>

  <!-- Solo teléfono: barra de scroll horizontal siempre visible (pista + pulgar), con área táctil amplia. -->
  <div
    v-if="showIndicator"
    ref="indicatorTrack"
    class="relative shrink-0 touch-none py-2 sm:hidden"
    role="scrollbar"
    aria-orientation="horizontal"
    :aria-valuenow="Math.round((indicator.offset / Math.max(0.0001, 1 - indicator.size)) * 100)"
    aria-valuemin="0"
    aria-valuemax="100"
    @pointerdown="onIndicatorPointerDown"
    @pointermove="onIndicatorPointerMove"
    @pointerup="onIndicatorPointerUp"
    @pointercancel="onIndicatorPointerUp"
  >
    <div class="relative h-1.5 w-full rounded-full bg-muted">
      <div
        class="absolute inset-y-0 rounded-full transition-colors"
        :class="indicatorDragging ? 'bg-aeto-teal' : 'bg-muted-foreground/60'"
        :style="{ left: `${indicator.offset * 100}%`, width: `${indicator.size * 100}%` }"
      />
    </div>
  </div>
  </div>
</template>
