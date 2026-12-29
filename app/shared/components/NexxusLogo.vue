<script setup lang="ts">
defineOptions({ inheritAttrs: false })

const attrs = useAttrs()
const colorMode = useColorMode()

interface Props {
  /** When true, shows only the isotipo (mark) instead of the full wordmark. */
  collapsed?: boolean
  /** Siempre la versión para fondo oscuro (barra lateral, que es oscura en ambos temas). */
  forceDark?: boolean
  /** Siempre la versión para fondo claro (documentos blancos dentro de la app en oscuro). */
  forceLight?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  collapsed: false,
  forceDark: false,
  forceLight: false,
})

const isDark = computed(() => !props.forceLight && (props.forceDark || colorMode.value === 'dark'))

/** Transparent PNG variants for UI (no baked background). */
const LOGO = {
  full: {
    dark: '/logos/Nexxus_EAM_Task_DarkMode.png',
    light: '/logos/Nexxus_EAM_Task_LightMode.svg',
  },
  mark: {
    dark: '/logos/Nexxus_Isotipo_Mono_Blanco.png',
    light: '/logos/Nexxus_Isotipo_Mono_Negro.png',
  },
} as const

const src = computed(() => {
  const variant = props.collapsed ? LOGO.mark : LOGO.full
  return isDark.value ? variant.dark : variant.light
})
</script>

<template>
  <ClientOnly>
    <template #fallback>
      <USkeleton
        :class="[
          'rounded-lg h-6',
          { 'w-[140px]': !collapsed, 'w-8': collapsed },
        ]"
      />
    </template>

    <div
      v-bind="attrs"
      class="inline-flex items-center justify-center"
    >
      <img
        :src="src"
        alt="Nexxus"
        class="max-h-full max-w-full object-contain"
      >
    </div>
  </ClientOnly>
</template>
