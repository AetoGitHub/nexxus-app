<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import type { FormSubmitEvent } from '@nuxt/ui'

definePageMeta({ middleware: 'auth', layout: false })

const { t } = useI18n({ useScope: 'local' })
const route = useRoute()
const toast = useToast()
const { setEmail, logout } = useAuth()

const schema = computed(() =>
  z.object({
    email: z
      .string({ error: t('validation_required') })
      .trim()
      .min(1, t('validation_required'))
      .email(t('validation_invalid')),
  }),
)

type Schema = z.output<typeof schema.value>

const state = reactive({ email: '' })

const { mutateAsync, isPending, isError, error, reset } = useMutation<unknown, unknown, string>({
  mutationFn: email => setEmail(email),
})

const errorMessage = computed(() => (error.value != null ? parseFetchError(error.value) : ''))

/** Solo rutas internas: un `redirect` externo o con `//` mandaría al usuario fuera de la app. */
const redirectTo = computed(() => {
  const redirect = route.query.redirect
  return typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
    && !['/set-email', '/change-password'].includes(redirect)
    ? redirect
    : '/'
})

async function onSubmit(event: FormSubmitEvent<Schema>) {
  reset()
  await mutateAsync(event.data.email)
  toast.add({
    title: t('success_title'),
    icon: 'i-lucide-circle-check',
    color: 'success',
  })
  await navigateTo(redirectTo.value, { replace: true })
}

useSeoMeta({
  title: computed(() => t('title')),
})
</script>

<template>
  <UContainer class="flex flex-col min-h-dvh lg:h-dvh relative p-0 overflow-y-auto lg:overflow-hidden">
    <div class="w-full p-4 flex flex-col flex-1">
      <header class="flex items-center justify-end">
        <UColorModeButton />
      </header>

      <div class="max-w-lg mx-auto w-full my-auto flex flex-col gap-6">
        <header class="grid gap-2">
          <NexxusLogo class="w-40" />
          <h1 class="text-left font-medium text-lg">
            {{ t('title') }}
          </h1>
          <p class="text-left text-muted">
            {{ t('tagline') }}
          </p>
        </header>

        <UAlert
          color="warning"
          variant="subtle"
          icon="i-lucide-mail"
          :title="t('forced_title')"
          :description="t('forced_description')"
        />

        <UForm
          :schema="schema"
          :state="state"
          class="grid gap-4"
          @submit="onSubmit"
        >
          <UFormField
            name="email"
            :label="t('field_email')"
            required
          >
            <UInput
              v-model="state.email"
              type="email"
              inputmode="email"
              autocomplete="email"
              :placeholder="t('placeholder')"
              class="w-full"
            />
          </UFormField>

          <UAlert
            v-if="isError && errorMessage"
            color="error"
            variant="subtle"
            icon="i-lucide-circle-alert"
            :title="t('error_title')"
            :description="errorMessage"
          />

          <div class="flex flex-col-reverse sm:flex-row sm:justify-between gap-2">
            <UButton
              type="button"
              color="neutral"
              variant="ghost"
              icon="i-lucide-log-out"
              :disabled="isPending"
              @click="logout"
            >
              {{ t('logout') }}
            </UButton>

            <UButton
              type="submit"
              :loading="isPending"
              icon="i-lucide-save"
            >
              {{ t('submit') }}
            </UButton>
          </div>
        </UForm>
      </div>
    </div>
  </UContainer>
</template>

<i18n lang="yaml">
en:
  title: Enter your email
  tagline: We need your email so you can recover your password if you forget it.
  forced_title: Your account has no email
  forced_description: You can't use the platform until you save one.
  field_email: Email
  placeholder: person{'@'}company.com
  validation_required: Email is required
  validation_invalid: Enter a valid email
  submit: Save
  logout: Sign out
  error_title: Couldn't save the email
  success_title: Email saved
es:
  title: Captura tu correo
  tagline: Necesitamos tu correo para que puedas recuperar tu contraseña si la olvidas.
  forced_title: Tu cuenta no tiene correo
  forced_description: No podrás usar la plataforma hasta que lo guardes.
  field_email: Correo electrónico
  placeholder: persona{'@'}empresa.com
  validation_required: Correo requerido
  validation_invalid: Ingresa un correo válido
  submit: Guardar
  logout: Cerrar sesión
  error_title: No se pudo guardar el correo
  success_title: Correo guardado
</i18n>
