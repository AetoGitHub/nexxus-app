<script setup lang="ts">
/**
 * Botón de filtro de la barra de Mis tareas (maqueta UX-04): 36 px, radio 10, borde fuerte y chevron. Activo (hay un
 * valor aplicado) se pinta en teal. Al tocarlo abre un popover con el contenido del filtro (slot por defecto).
 */
const props = withDefaults(
  defineProps<{
    label: string
    active?: boolean
    disabled?: boolean
    /** Explica por qué está deshabilitado (tooltip). */
    disabledReason?: string
    icon?: string
    /** Ancho del popover. */
    contentClass?: string
    /** Celular acostado: el botón se colapsa a solo este icono (el texto queda en title / aria-label). */
    collapsedIcon?: string
  }>(),
  {
    active: false,
    disabled: false,
    disabledReason: undefined,
    icon: undefined,
    collapsedIcon: undefined,
    contentClass: 'w-64',
  },
)

const open = defineModel<boolean>('open', { default: false })

/**
 * En pantallas táctiles el popover no enfoca nada al abrirse: si lo hacía, enfocaba el buscador (Proyecto,
 * Responsable…) y salía el teclado tapando la lista. El buscador solo se activa si la persona lo toca.
 */
const isTouchInput = useMediaQuery('(pointer: coarse)')
const popoverContent = computed(() => ({
  side: 'bottom' as const,
  align: 'start' as const,
  sideOffset: 6,
  collisionPadding: 8,
  onOpenAutoFocus: (event: Event) => {
    if (isTouchInput.value) {
      event.preventDefault()
    }
  },
}))
</script>

<template>
  <UTooltip
    v-if="disabled"
    :text="disabledReason"
    :disabled="!disabledReason"
  >
    <button
      type="button"
      disabled
      class="inline-flex h-9 max-w-64 shrink-0 cursor-default items-center gap-1.5 rounded-[10px] border pl-3 pr-2.5 text-[13px] font-medium pointer-coarse:h-10"
      :class="active
        ? 'border-primary/60 bg-aeto-teal-light text-aeto-teal-dark'
        : 'border-border-strong bg-card text-foreground opacity-50'"
      :aria-label="disabledReason ? `${label}. ${disabledReason}` : label"
    >
      <UIcon v-if="icon" :name="icon" class="size-4 shrink-0" />
      <span class="truncate">{{ label }}</span>
      <!-- Bloqueado y activo (p. ej. «Responsable: Yo» en Mis tareas): sin flecha, no se despliega. -->
      <UIcon v-if="!active" name="i-lucide-chevron-down" class="size-4 shrink-0" />
    </button>
  </UTooltip>

  <UPopover
    v-else
    v-model:open="open"
    :content="popoverContent"
    :ui="{ content: `${props.contentClass} max-w-[calc(100vw-1rem)] p-1.5` }"
  >
    <button
      type="button"
      class="inline-flex h-9 max-w-64 shrink-0 items-center gap-1.5 rounded-[10px] border pl-3 pr-2.5 text-[13px] font-medium transition-colors pointer-coarse:h-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      :class="[
        active
          ? 'border-primary bg-aeto-teal-light text-aeto-teal-dark'
          : 'border-border-strong bg-card text-foreground hover:bg-muted',
        collapsedIcon ? 'landscape-phone:h-9! landscape-phone:w-9 landscape-phone:justify-center landscape-phone:px-0' : '',
      ]"
      :aria-expanded="open"
      :aria-label="collapsedIcon ? label : undefined"
      :title="collapsedIcon ? label : undefined"
    >
      <UIcon v-if="collapsedIcon" :name="collapsedIcon" class="hidden size-4 shrink-0 landscape-phone:block" />
      <UIcon v-if="icon" :name="icon" class="size-4 shrink-0" :class="collapsedIcon ? 'landscape-phone:hidden' : ''" />
      <span class="truncate" :class="collapsedIcon ? 'landscape-phone:hidden' : ''">{{ label }}</span>
      <UIcon
        name="i-lucide-chevron-down"
        class="size-4 shrink-0 transition-transform"
        :class="[open ? 'rotate-180' : '', collapsedIcon ? 'landscape-phone:hidden' : '']"
      />
    </button>

    <template #content>
      <slot :close="() => { open = false }" />
    </template>
  </UPopover>
</template>
