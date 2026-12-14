<script setup lang="ts">
import { usePhoneLayout } from '~/shared/composables/useLandscapePhone'

/**
 * Nombre de un proyecto dentro del selector. La lista se ve igual que siempre (solo el nombre); si el proyecto tiene
 * descripción, al dejar el puntero encima más de 2 s se abre una tarjeta flotante con ella.
 */
defineProps<{
  label: string
  description?: string
}>()

/** Tiempo con el puntero encima antes de mostrar la descripción (no estorba al recorrer la lista). */
const HOVER_DELAY_MS = 2000

/**
 * Teléfono: a un lado de la lista no cabe (la lista ocupa todo el ancho y la tarjeta quedaba fuera de la pantalla), así
 * que sale arriba del proyecto, centrada y sin salirse de los bordes. En pantallas anchas, a la derecha como antes.
 */
const isNarrow = usePhoneLayout()
const tooltipContent = computed(() => (isNarrow.value
  ? { side: 'top' as const, align: 'center' as const, sideOffset: 6, collisionPadding: 8 }
  : { side: 'right' as const, align: 'start' as const, sideOffset: 14, collisionPadding: 8 }))
</script>

<template>
  <UTooltip
    v-if="description"
    :delay-duration="HOVER_DELAY_MS"
    :content="tooltipContent"
    :ui="{ content: 'h-auto max-w-[min(20rem,calc(100vw-1rem))] flex-col items-start gap-1.5 rounded-xl p-3 shadow-lg ring-1 ring-default' }"
  >
    <span class="block truncate">{{ label }}</span>

    <template #content>
      <p class="flex items-center gap-1.5 text-xs font-semibold text-highlighted">
        <UIcon
          name="i-lucide-folder"
          class="h-3.5 w-3.5 shrink-0 text-aeto-teal"
        />
        <span class="truncate">{{ label }}</span>
      </p>
      <p class="text-xs leading-relaxed text-muted whitespace-pre-line wrap-break-word">
        {{ description }}
      </p>
    </template>
  </UTooltip>
  <span
    v-else
    class="block truncate"
  >{{ label }}</span>
</template>
