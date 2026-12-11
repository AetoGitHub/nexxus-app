<script setup lang="ts">
/**
 * Suspender (con motivo opcional y el aviso de que se cierran sus sesiones) o reactivar (confirmación simple) a un
 * usuario. `mode` lo decide la tabla según `is_active`.
 */
import { useReactivateUser, useSuspendUser } from '~/features/users/composables/useUserSuspension'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  mode: 'suspend' | 'reactivate'
  profileId: number | null
  name: string
}>()

const { t } = useI18n()
const suspend = useSuspendUser()
const reactivate = useReactivateUser()

const reason = ref('')
watch(open, (isOpen) => {
  if (isOpen) {
    reason.value = ''
  }
})

const isSuspend = computed(() => props.mode === 'suspend')
const isPending = computed(() => suspend.isPending.value || reactivate.isPending.value)

function close() {
  open.value = false
}

async function confirm() {
  if (props.profileId == null) {
    return
  }
  try {
    if (isSuspend.value) {
      await suspend.mutateAsync({ id: props.profileId, reason: reason.value })
    }
    else {
      await reactivate.mutateAsync({ id: props.profileId })
    }
    open.value = false
  }
  catch {
    // El composable ya muestra el error.
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="isSuspend
      ? t('configuration.user.suspension.suspendTitle', { name })
      : t('configuration.user.suspension.reactivateTitle', { name })"
    :ui="{ content: 'sm:max-w-md' }"
  >
    <template #body>
      <div class="flex flex-col gap-4">
        <div
          class="flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm"
          :class="isSuspend ? 'bg-error/10 text-error' : 'bg-aeto-teal-light text-aeto-teal-dark'"
        >
          <UIcon
            :name="isSuspend ? 'i-lucide-triangle-alert' : 'i-lucide-user-check'"
            class="mt-0.5 size-4 shrink-0"
          />
          <p>
            {{ isSuspend
              ? t('configuration.user.suspension.suspendWarning')
              : t('configuration.user.suspension.reactivateDescription') }}
          </p>
        </div>

        <UFormField
          v-if="isSuspend"
          :label="t('configuration.user.suspension.reason')"
          :hint="t('configuration.user.suspension.optional')"
        >
          <UTextarea
            v-model="reason"
            :placeholder="t('configuration.user.suspension.reasonPlaceholder')"
            :rows="3"
            autoresize
            :maxrows="6"
            class="w-full"
          />
        </UFormField>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="outline"
          :label="t('configuration.user.suspension.cancel')"
          :disabled="isPending"
          @click="close"
        />
        <UButton
          :color="isSuspend ? 'error' : 'primary'"
          :icon="isSuspend ? 'i-lucide-user-x' : 'i-lucide-user-check'"
          :label="isSuspend ? t('configuration.user.suspension.suspend') : t('configuration.user.suspension.reactivate')"
          :loading="isPending"
          @click="confirm"
        />
      </div>
    </template>
  </UModal>
</template>
