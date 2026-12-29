<script setup lang="ts">
import type { AppNotification } from '~/features/notifications/types/notification.types'
import {
  notificationIcon,
  notificationIconClass,
  notificationKeyLabelPath,
  notificationTarget,
} from '~/features/notifications/utils/notification-key.util'
import { formatDateTime } from '~/shared/utils/date'

const props = defineProps<{
  notification: AppNotification
  expanded?: boolean
  marking?: boolean
}>()

const emit = defineEmits<{
  select: []
  openTask: [taskId: number]
  openReport: [reportId: number]
}>()

const { t, locale } = useI18n()

const icon = computed(() => notificationIcon(props.notification.key))
const iconClass = computed(() => notificationIconClass(props.notification.key))
const keyLabel = computed(() => t(notificationKeyLabelPath(props.notification.key)))
const createdAt = computed(() => formatDateTime(props.notification.created_at, locale.value))
/** Su tarea o, si no tiene (reporte semanal), su reporte. */
const target = computed(() => notificationTarget(props.notification))

function goToTarget() {
  if (!target.value) {
    return
  }
  if (target.value.kind === 'report') {
    emit('openReport', target.value.id)
    return
  }
  emit('openTask', target.value.id)
}
</script>

<template>
  <div
    class="border border-border rounded-lg relative bg-card overflow-hidden border-l-[3px]"
    :class="notification.read ? 'border-l-border' : 'border-l-primary bg-muted/30'"
  >
    <UButton
      color="neutral"
      variant="ghost"
      class="w-full justify-start rounded-none px-3.5 py-3 h-auto"
      :loading="marking"
      :aria-expanded="expanded"
      :aria-label="t('taskSettings.notificationsPanel.select')"
      @click="emit('select')"
    >
      <span class="flex items-start gap-3 min-w-0 w-full text-left">
        <span
          class="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted"
        >
          <UIcon
            :name="icon"
            class="h-4 w-4 text-foreground"
            :class="iconClass"
          />
          <span
            v-if="!notification.read"
            class="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary"
            :aria-label="t('taskSettings.notificationsPanel.unread')"
          />
        </span>

        <span class="min-w-0 flex-1">
          <span class="flex items-start justify-between gap-2">
            <span class="text-[13px] font-medium text-foreground leading-snug">
              {{ notification.message }}
            </span>
            <span class="flex shrink-0 flex-wrap items-center justify-end gap-1">
              <!-- Tipo apagado en «Preferencias de notificaciones»: no saltó como aviso, pero queda aquí. -->
              <UTooltip
                v-if="notification.show === false"
                :text="t('taskSettings.notificationsPanel.mutedHint')"
              >
                <UBadge
                  color="neutral"
                  variant="outline"
                  size="sm"
                  icon="i-lucide-bell-off"
                  :label="t('taskSettings.notificationsPanel.muted')"
                />
              </UTooltip>
              <UBadge
                color="neutral"
                variant="subtle"
                size="sm"
                :label="keyLabel"
              />
            </span>
          </span>
          <span class="mt-1 block text-[12px] text-muted-foreground">
            {{ createdAt }}
          </span>
        </span>
      </span>
    </UButton>

    <div
      v-if="expanded"
      class="px-3.5 pb-3 pt-1 border-t border-border"
    >
      <UButton
        v-if="target"
        icon="i-lucide-arrow-up-right"
        size="sm"
        :label="target.kind === 'report'
          ? t('taskSettings.notificationsPanel.openReport')
          : t('taskSettings.notificationsPanel.openTask')"
        class="bg-aeto-teal hover:opacity-90 text-white"
        @click="goToTarget"
      />
      <p
        v-else
        class="text-[12px] text-muted-foreground py-1"
      >
        {{ t('taskSettings.notificationsPanel.noTask') }}
      </p>
    </div>
  </div>
</template>
