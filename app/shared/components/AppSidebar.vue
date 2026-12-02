<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const { t, locale, setLocale } = useI18n()
const { user, logout } = useAuth()
const { collapsed } = useSidebar()
const { indicator: realtimeIndicator } = useRealtimeStatus()

// TODO: sustituir por el nombre/rol reales cuando el modelo de usuario los exponga.
const displayName = computed(() => user.value?.username ?? t('user.fallback'))
const displayRole = computed(() => t('user.roleManager'))
const initials = computed(() => getInitials(displayName.value))

const realtimeDot = computed(() => {
  switch (realtimeIndicator.value) {
    case 'online':
      return { dotClass: 'bg-success', label: t('realtime.connected') }
    case 'pending':
      return { dotClass: 'bg-warning', label: t('realtime.connecting') }
    default:
      return { dotClass: 'bg-neutral-400', label: t('realtime.offline') }
  }
})

const profileOpen = ref(false)

const userMenuItems = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: t('user.viewProfile'),
      icon: 'i-lucide-user-round',
      onSelect: () => {
        profileOpen.value = true
      },
    },
  ],
  [
    {
      label: t('settings.language.title'),
      icon: 'i-lucide-languages',
      type: 'label',
    },
    {
      label: 'ES',
      type: 'checkbox',
      checked: locale.value === 'es',
      onUpdateChecked(checked) {
        if (checked) {
          void setLocale('es')
        }
      },
    },
    {
      label: 'EN',
      type: 'checkbox',
      checked: locale.value === 'en',
      onUpdateChecked(checked) {
        if (checked) {
          void setLocale('en')
        }
      },
    },
  ],
  [
    {
      label: t('common.logout'),
      icon: 'i-lucide-log-out',
      color: 'error',
      onSelect: () => {
        logout()
      },
    },
  ],
])

function backToHub() {
  void navigateTo('/')
}
</script>

<template>
  <!-- La barra lateral es oscura en ambos temas (sistema de diseño Nexxus): la clase `dark` le aplica la paleta
       oscura solo a ella; el resto de la app sigue en el tema elegido. -->
  <aside
    class="dark hidden md:flex shrink-0 flex-col bg-sidebar text-foreground [color-scheme:dark] border-r border-sidebar-border transition-[width] duration-200"
    :class="collapsed ? 'w-16' : 'w-56'"
  >
    <div
      class="h-16 shrink-0 flex items-center"
      :class="collapsed ? 'justify-center px-0' : 'px-5'"
    >
      <UTooltip
        :text="t('sidebar.backToHub')"
        :content="{ side: 'right', sideOffset: 8 }"
      >
        <button
          type="button"
          :aria-label="t('sidebar.backToHub')"
          class="inline-flex items-center rounded-md transition-opacity hover:opacity-80"
          @click="backToHub"
        >
          <NexxusLogo :collapsed="collapsed" force-dark class="h-9" />
        </button>
      </UTooltip>
    </div>

    <!-- Cada grupo (Trabajo, Equipo, Análisis, Ajustes) trae su propio rótulo en AppNavList. -->
    <nav class="flex-1 overflow-y-auto overscroll-contain scrollbar-none px-3 pt-3 pb-3">
      <AppNavList :collapsed="collapsed" />
    </nav>

    <div class="p-2 border-t border-sidebar-border">
      <UDropdownMenu
        :items="userMenuItems"
        :content="{ side: 'top', align: 'start', sideOffset: 8 }"
        :ui="{ content: 'w-52' }"
      >
        <button
          type="button"
          class="w-full flex items-center gap-2.5 rounded-md p-1.5 hover:bg-muted transition-colors"
          :class="collapsed ? 'justify-center' : ''"
        >
          <span class="relative shrink-0">
            <UserAvatar
              :user-id="user?.id"
              :initials="initials"
              :size="32"
              :font-size="12.8"
            />
            <span
              v-if="collapsed"
              class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-sidebar transition-colors"
              :class="realtimeDot.dotClass"
              :title="realtimeDot.label"
            />
          </span>
          <template v-if="!collapsed">
            <div class="flex-1 min-w-0 text-left">
              <div class="text-[13px] font-semibold text-foreground truncate">
                {{ displayName }}
              </div>
              <div class="text-[11px] text-muted-foreground truncate">
                {{ displayRole }}
              </div>
            </div>
            <span
              class="h-2.5 w-2.5 shrink-0 rounded-full transition-colors"
              :class="realtimeDot.dotClass"
              :title="realtimeDot.label"
            />
            <span class="sr-only">{{ realtimeDot.label }}</span>
            <UIcon
              name="i-lucide-chevrons-up-down"
              class="h-4 w-4 shrink-0 text-muted-foreground"
            />
          </template>
        </button>
      </UDropdownMenu>
      <UserProfileModal v-model:open="profileOpen" />
    </div>
  </aside>
</template>
