<script setup lang="ts">
const { t } = useI18n()
const { tasksItems, bottomNavItems, isActive, navigate } = useAppNav()

const moreOpen = ref(false)
/** Celular acostado: la barra es un riel a la izquierda y la hoja «Más» sale de lado (de abajo no cabe). */
const isLandscapePhone = useLandscapePhone()
// «Atrás» en el celular cierra la hoja en vez de salir de la pantalla.
const { closeForNavigation } = useBackToClose(moreOpen)

/** Resalta "Más" cuando la ruta activa vive solo dentro de la hoja (admin, grupo, proyecto, ajustes...). */
const isMoreActive = computed(() =>
  tasksItems.value.some(item => item.bottomNav === false && isActive(item)),
)

/** Los enlaces de la hoja navegan a otra pantalla: se cierra sin `back()` para no cancelar esa navegación. */
function closeMore() {
  closeForNavigation()
}
</script>

<template>
  <nav
    data-hide-on-keyboard
    class="md:hidden fixed bottom-0 inset-x-0 z-50 flex items-stretch justify-around border-t border-sidebar-border bg-sidebar px-1 pb-[env(safe-area-inset-bottom)] h-[calc(60px+env(safe-area-inset-bottom))]
      landscape-phone:inset-x-auto landscape-phone:inset-y-0 landscape-phone:left-0 landscape-phone:h-auto landscape-phone:w-[calc(3.5rem+env(safe-area-inset-left))] landscape-phone:flex-col landscape-phone:justify-start landscape-phone:gap-1 landscape-phone:border-t-0 landscape-phone:border-r landscape-phone:px-1 landscape-phone:py-2 landscape-phone:pb-[max(0.5rem,env(safe-area-inset-bottom))] landscape-phone:pl-[calc(0.25rem+env(safe-area-inset-left))]"
    :aria-label="t('sidebar.bottomNav')"
  >
    <!-- Botones nativos: tab bar icono+label en columna; UButton no encaja bien aquí. En el riel (celular acostado)
         solo el ícono; el nombre queda en aria-label y title. -->
    <button
      v-for="item in bottomNavItems"
      :key="item.labelKey"
      type="button"
      class="relative flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-md transition-colors min-w-0 landscape-phone:h-12 landscape-phone:flex-none"
      :class="isActive(item)
        ? 'text-aeto-teal-dark landscape-phone:bg-aeto-teal-light'
        : 'text-muted-foreground'"
      :aria-label="t(item.labelKey)"
      :title="t(item.labelKey)"
      :aria-current="isActive(item) ? 'page' : undefined"
      :disabled="!item.to"
      @click="navigate(item)"
    >
      <span class="relative inline-flex">
        <UIcon :name="item.icon" class="h-5 w-5" />
        <span
          v-if="item.badge"
          class="absolute -top-1.5 -right-2 inline-flex items-center justify-center text-[9px] font-semibold px-1 rounded-full min-w-[15px] h-[15px] text-neutral-900"
          style="background-color: #f59e0b"
        >
          {{ item.badge }}
        </span>
      </span>
      <span class="text-[11px] leading-none font-medium truncate max-w-full px-0.5 landscape-phone:hidden">
        {{ t(item.labelKey) }}
      </span>
      <span
        v-if="isActive(item)"
        class="absolute top-0 left-3 right-3 h-0.5 rounded-b bg-aeto-teal landscape-phone:inset-y-2 landscape-phone:left-0 landscape-phone:right-auto landscape-phone:h-auto landscape-phone:w-0.5 landscape-phone:rounded-b-none landscape-phone:rounded-r"
        aria-hidden="true"
      />
    </button>

    <button
      type="button"
      class="relative flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-md transition-colors min-w-0 landscape-phone:mt-auto landscape-phone:h-12 landscape-phone:flex-none"
      :class="isMoreActive ? 'text-aeto-teal-dark landscape-phone:bg-aeto-teal-light' : 'text-muted-foreground'"
      :aria-label="t('sidebar.more')"
      :title="t('sidebar.more')"
      :aria-current="isMoreActive ? 'page' : undefined"
      @click="moreOpen = true"
    >
      <UIcon name="i-lucide-menu" class="h-5 w-5" />
      <span class="text-[10px] leading-none font-medium truncate max-w-full px-0.5 landscape-phone:hidden">
        {{ t('sidebar.more') }}
      </span>
      <span
        v-if="isMoreActive"
        class="absolute top-0 left-3 right-3 h-0.5 rounded-b bg-aeto-teal landscape-phone:inset-y-2 landscape-phone:left-0 landscape-phone:right-auto landscape-phone:h-auto landscape-phone:w-0.5 landscape-phone:rounded-b-none landscape-phone:rounded-r"
        aria-hidden="true"
      />
    </button>
  </nav>

  <USlideover
    v-model:open="moreOpen"
    :side="isLandscapePhone ? 'left' : 'bottom'"
    :title="t('sidebar.more')"
    :ui="{
      content: isLandscapePhone ? 'w-[min(20rem,85vw)] pl-[env(safe-area-inset-left)]' : 'max-h-[80dvh] rounded-t-xl',
      body: 'scrollbar-none',
    }"
  >
    <template #body>
      <AppNavList @navigate="closeMore" />
    </template>
  </USlideover>
</template>
