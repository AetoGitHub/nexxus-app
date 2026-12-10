<script setup lang="ts">
import { useNotificationsSocket } from '~/features/notifications/composables/useNotificationsSocket'
import { usePushSync } from '~/features/push/composables/usePushSync'
import { useTaskChannelSocket } from '~/features/tasks/composables/workspace/useTaskChannelSocket'
import { useKeyboardOpen } from '~/shared/composables/useKeyboardOpen'

// Canales globales de la sesión autenticada.
useTaskChannelSocket()
useNotificationsSocket()
// Con el teclado en pantalla abierto se esconden la barra inferior y los botones flotantes.
useKeyboardOpen()
// Push del sistema: sincroniza la suscripción, abre avisos que vienen de un push y actualiza el badge.
usePushSync()
</script>

<template>
  <div class="h-dvh flex overflow-hidden bg-background text-foreground">
    <AppSidebar />

    <!-- Celular acostado: el menú es un riel a la izquierda (sin barra abajo), así que aquí se deja su ancho. -->
    <div class="flex-1 flex flex-col min-w-0 min-h-0 landscape-phone:pl-[calc(3.5rem+env(safe-area-inset-left))]">
      <AppToolbar />
      <main
        class="flex-1 min-h-0 min-w-0 overflow-y-auto flex flex-col pb-[calc(60px+env(safe-area-inset-bottom))] md:pb-0 landscape-phone:pb-0"
      >
        <slot />
      </main>
    </div>

    <AppBottomNav />
  </div>
</template>
