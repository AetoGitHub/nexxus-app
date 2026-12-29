<script setup lang="ts">
import { pushTaskDetail } from '~/features/tasks/utils/task-detail-nav.util'
import { useMarkAllNotificationsRead } from '~/features/notifications/composables/useMarkAllNotificationsRead'
import { useMarkNotificationRead } from '~/features/notifications/composables/useMarkNotificationRead'
import { useNotifications } from '~/features/notifications/composables/useNotifications'
import { useNotificationState } from '~/features/notifications/composables/useNotificationState'
import type {
  NotificationListFilters,
  NotificationReadTab,
} from '~/features/notifications/types/notification.types'
import { NOTIFICATION_FILTER_KEYS, notificationKeyLabelPath } from '~/features/notifications/utils/notification-key.util'
import PushNotificationsCard from '~/features/push/components/PushNotificationsCard.vue'
import TaskSettingsNotificationCard from '~/features/task-settings/components/notifications/TaskSettingsNotificationCard.vue'
import TaskSettingsNotificationPreferences from '~/features/task-settings/components/notifications/TaskSettingsNotificationPreferences.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const markRead = useMarkNotificationRead()
const markAllRead = useMarkAllNotificationsRead()
const { unreadCount } = useNotificationState()

const readTab = ref<NotificationReadTab>('all')
const selectedKey = ref<string>('all')
const expandedId = ref<number | null>(null)

const filters = computed<NotificationListFilters>(() => ({
  read: readTab.value === 'all' ? undefined : readTab.value === 'read',
  key: selectedKey.value === 'all' ? undefined : selectedKey.value,
}))

// Aquí sí van las de tipos apagados: no saltan como aviso, pero quedan en el historial (marcadas como silenciadas).
const { notifications, notificationsQuery } = useNotifications(filters, true, { includeHidden: true })

const tabs: { id: NotificationReadTab, labelKey: string }[] = [
  { id: 'all', labelKey: 'taskSettings.notificationsPanel.tabs.all' },
  { id: 'unread', labelKey: 'taskSettings.notificationsPanel.tabs.unread' },
  { id: 'read', labelKey: 'taskSettings.notificationsPanel.tabs.read' },
]

const keyItems = computed(() => [
  { label: t('taskSettings.notificationsPanel.filterKeyAll'), value: 'all' },
  ...NOTIFICATION_FILTER_KEYS.map(key => ({
    label: t(notificationKeyLabelPath(key)),
    value: key,
  })),
])

const isLoading = computed(
  () => notificationsQuery.isFetching.value && notificationsQuery.data.value == null,
)

async function onSelect(notificationId: number, alreadyRead: boolean) {
  expandedId.value = notificationId

  if (alreadyRead) {
    return
  }

  try {
    await markRead.mutateAsync(notificationId)
  }
  catch {
    // Toast de error lo maneja useMarkNotificationRead
  }
}

function onMarkAllRead() {
  markAllRead.mutate()
}

function openTask(taskId: number) {
  void pushTaskDetail(router, route, taskId)
}

/** `personal_report_ready` (sin tarea): abre el reporte semanal. */
function openReport(reportId: number) {
  void navigateTo(`/reportes-semanales/${reportId}`)
}

watch([readTab, selectedKey], () => {
  expandedId.value = null
})
</script>

<template>
  <div class="space-y-6">
    <div class="min-w-0">
      <h2 class="text-xl font-bold text-foreground">
        {{ t('taskSettings.notificationsPanel.title') }}
      </h2>
      <p class="text-sm text-muted-foreground mt-1">
        {{ t('taskSettings.notificationsPanel.subtitle') }}
      </p>
    </div>

    <PushNotificationsCard />

    <TaskSettingsNotificationPreferences />

    <div class="flex items-start gap-2.5 rounded-lg bg-muted/60 border border-border px-3.5 py-3">
      <UIcon
        name="i-lucide-info"
        class="h-4 w-4 shrink-0 text-muted-foreground mt-0.5"
      />
      <p class="text-[13px] text-muted-foreground leading-relaxed">
        {{ t('taskSettings.notificationsPanel.infoBanner') }}
      </p>
    </div>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="border-b border-border flex-1">
        <div class="flex gap-5">
          <UButton
            v-for="tab in tabs"
            :key="tab.id"
            color="neutral"
            variant="link"
            class="relative px-0 pb-2.5 rounded-none"
            :class="readTab === tab.id
              ? 'text-foreground font-medium'
              : 'text-muted-foreground'"
            :label="t(tab.labelKey)"
            :ui="{
              base: readTab === tab.id
                ? 'after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary'
                : '',
            }"
            @click="readTab = tab.id"
          />
        </div>
      </div>

      <div class="flex items-end gap-3">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-check-check"
          :label="t('taskSettings.notificationsPanel.markAllRead')"
          :loading="markAllRead.isPending.value"
          :disabled="unreadCount === 0"
          @click="onMarkAllRead"
        />

        <UFormField
          :label="t('taskSettings.notificationsPanel.filterKey')"
          class="sm:w-52"
        >
          <USelect
            v-model="selectedKey"
            :items="keyItems"
            class="w-full"
          />
        </UFormField>
      </div>
    </div>

    <div v-if="isLoading" class="space-y-2">
      <USkeleton
        v-for="n in 4"
        :key="n"
        class="h-16 w-full rounded-lg"
      />
    </div>

    <p
      v-else-if="notificationsQuery.isError.value"
      class="text-sm text-error py-4"
    >
      {{ t('taskSettings.notificationsPanel.loadError') }}
    </p>

    <p
      v-else-if="!notifications.length"
      class="text-sm text-muted-foreground py-4"
    >
      {{ t('taskSettings.notificationsPanel.empty') }}
    </p>

    <div
      v-else
      class="space-y-2"
    >
      <TaskSettingsNotificationCard
        v-for="notification in notifications"
        :key="notification.id"
        :notification="notification"
        :expanded="expandedId === notification.id"
        :marking="markRead.isPending.value && expandedId === notification.id && !notification.read"
        @select="onSelect(notification.id, notification.read)"
        @open-task="openTask"
        @open-report="openReport"
      />
    </div>
  </div>
</template>
