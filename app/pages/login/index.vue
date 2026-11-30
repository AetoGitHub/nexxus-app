<script setup lang="ts">
import { useMutation } from '@tanstack/vue-query'
import type { FormSubmitEvent } from '@nuxt/ui'

const { t } = useI18n({ useScope: 'local' })
const { login, isLoggedIn } = useAuth()
const route = useRoute()

if (isLoggedIn.value) {
  await navigateTo('/')
}

const schema = computed(() =>
  z.object({
    username: z.string({ error: t('validation_username') }).min(1, t('validation_username')),
    password: z.string({ error: t('validation_password') }).min(1, t('validation_password')),
  }),
)

const { mutateAsync, isError, isPending, error } = useMutation<
  unknown,
  unknown,
  {
    username: string
    password: string
  }
>({
  mutationFn: variables => login(variables.username, variables.password),
})

const loginErrorMessage = computed(() =>
  error.value != null ? parseFetchError(error.value) : '',
)

/** Al volver de «Recuperar contraseña» llega el usuario para prellenarlo (la contraseña siempre vacía). */
const prefilledUsername = typeof route.query.username === 'string' ? route.query.username : undefined

const state = reactive({
  username: prefilledUsername ?? '',
  password: '',
})
const showPassword = ref(false)

const sessionExpired = computed(() => route.query.reason === 'expired')

/** Lo que ya se escribió en «Usuario» pasa prellenado al paso 1 de «Recuperar contraseña». */
const forgotPasswordLink = computed(() => {
  const username = state.username.trim()
  return { path: '/recuperar-contrasena', query: username ? { username } : undefined }
})

const colorMode = useColorMode()
const isDark = computed(() => colorMode.value === 'dark')
function toggleTheme() {
  colorMode.preference = isDark.value ? 'light' : 'dark'
}

const onSubmit = async (
  event: FormSubmitEvent<{ username: string, password: string }>,
) => {
  try {
    await mutateAsync(event.data)
  }
  catch {
    // El error ya se muestra en la alerta de la tarjeta (loginErrorMessage).
    return
  }
  const redirect = (route.query.redirect as string) || '/'
  await navigateTo(redirect)
}

definePageMeta({
  layout: false,
})

useSeoMeta({
  title: computed(() => t('title')),
})
</script>

<template>
  <!-- Iniciar sesión (maqueta UX-12/16): tarjeta centrada, tema arriba a la derecha. -->
  <div class="relative flex min-h-dvh items-center justify-center bg-background px-4 py-16 text-[13px] leading-[18px] text-foreground sm:p-6">
    <ClientOnly>
      <button
        type="button"
        class="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))] grid size-9 place-items-center rounded-[10px] border border-border-strong bg-card text-muted-foreground transition-colors hover:text-foreground sm:right-5 sm:top-5"
        :aria-label="t('toggle_theme')"
        :title="t('toggle_theme')"
        @click="toggleTheme"
      >
        <UIcon :name="isDark ? 'i-lucide-sun' : 'i-lucide-moon'" class="size-[18px]" />
      </button>
    </ClientOnly>

    <UForm
      :schema="schema"
      :state="state"
      class="flex w-full max-w-[400px] flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-7"
      @submit="onSubmit"
    >
      <NexxusLogo class="-ml-1 h-12 w-auto self-start" />

      <div>
        <h1 class="text-xl font-semibold leading-[26px]">
          {{ t('title') }}
        </h1>
        <p class="mt-1 text-muted-foreground">
          {{ t('tagline') }}
        </p>
      </div>

      <UAlert
        v-if="sessionExpired && !isError"
        color="warning"
        variant="subtle"
        icon="i-lucide-log-out"
        :title="t('session_expired_title')"
        :description="t('session_expired_description')"
      />
      <UAlert
        v-if="isError && loginErrorMessage"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :title="t('error_title')"
        :description="loginErrorMessage"
      />

      <UFormField
        name="username"
        :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
      >
        <template #label>
          {{ t('field_username') }} <span class="text-aeto-teal">*</span>
        </template>
        <input
          v-model="state.username"
          type="text"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          :placeholder="t('username_placeholder')"
          class="h-10 w-full rounded-[10px] border border-border-strong bg-input px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 sm:h-9"
        >
      </UFormField>

      <UFormField
        name="password"
        :ui="{ label: 'text-xs font-medium text-muted-foreground' }"
      >
        <template #label>
          <span>{{ t('field_password') }} <span class="text-aeto-teal">*</span></span>
        </template>
        <template #hint>
          <ULink
            :to="forgotPasswordLink"
            class="text-xs font-medium text-aeto-teal-dark hover:underline"
          >
            {{ t('forgot_password') }}
          </ULink>
        </template>
        <div class="flex h-10 items-center rounded-[10px] border border-border-strong bg-input pr-1 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30 sm:h-9">
          <input
            v-model="state.password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            class="h-full min-w-0 flex-1 bg-transparent px-3 text-[13px] text-foreground outline-none"
          >
          <button
            type="button"
            class="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground sm:size-7"
            :aria-label="showPassword ? t('hide_password') : t('show_password')"
            :title="showPassword ? t('hide_password') : t('show_password')"
            @click="showPassword = !showPassword"
          >
            <UIcon :name="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'" class="size-[18px]" />
          </button>
        </div>
      </UFormField>

      <button
        type="submit"
        :disabled="isPending"
        class="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-primary text-[13px] font-semibold text-on-teal shadow-[0_4px_20px_rgba(40,205,168,0.35)] transition-[filter] hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60 sm:h-9"
      >
        <UIcon v-if="isPending" name="i-lucide-loader-circle" class="size-4 animate-spin" />
        {{ t('submit') }}
      </button>

      <p class="text-center text-xs leading-4 text-muted-foreground">
        {{ t('no_access') }}
      </p>
    </UForm>
  </div>
</template>

<i18n lang="yaml">
en:
  title: Login
  tagline: Access your tasks in the Nexxus Technologies ecosystem.
  username_placeholder: first.last
  submit: Sign in
  no_access: No access? Ask your company administrator.
  show_password: Show password
  hide_password: Hide password
  toggle_theme: Toggle theme
  field_username: Username
  field_password: Password
  validation_username: Username is required
  validation_password: Password is required
  error_title: Sign-in error
  session_expired_title: Your session ended
  session_expired_description: It was closed on another device or is no longer valid. Sign in again to continue.
  forgot_password: Forgot your password?
es:
  title: Iniciar sesión
  tagline: Entra a tus tareas del ecosistema Nexxus Technologies.
  username_placeholder: nombre.apellido
  submit: Iniciar sesión
  no_access: ¿No tienes acceso? Pídeselo al administrador de tu empresa.
  show_password: Mostrar contraseña
  hide_password: Ocultar contraseña
  toggle_theme: Cambiar tema
  field_username: Usuario
  field_password: Contraseña
  validation_username: Usuario requerido
  validation_password: Contraseña requerida
  error_title: Error al acceder
  session_expired_title: Tu sesión terminó
  session_expired_description: Se cerró en otro dispositivo o ya no es válida. Inicia sesión de nuevo para continuar.
  forgot_password: ¿Olvidaste tu contraseña?
</i18n>
