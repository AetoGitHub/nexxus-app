import type { UserCompanyMembership } from '~/features/company-memberships/types/company-membership.types'

export interface UserProfile {
  id: number
  username: string
  first_name: string
  last_name: string
  email: string
  corporate_email: string
  whatsapp: string
  organization: number
  organization_name: string
  selected_company: number | null
  selected_company_name: string | null
  /** Fondo del círculo: vacío o `null` si el perfil no tiene configuración. */
  background_color?: string | null
  background_image?: string | null
  company_memberships: UserCompanyMembership[]
  /** `false` = suspendido (no puede entrar a la app ni al MCP). */
  is_active?: boolean
  /** Desde cuándo está suspendido; `null` si está activo. */
  suspended_since?: string | null
}

/** Filtro de la lista por estado (`?is_active=`). */
export type UserStatusFilter = 'all' | 'active' | 'suspended'

/** Un periodo de suspensión (`ended_at: null` = sigue vigente). */
export interface UserSuspension {
  id: number
  started_at: string
  ended_at: string | null
  reason: string
  suspended_by: number | null
  suspended_by_name: string
  reactivated_by: number | null
  reactivated_by_name: string
}

/** Respuesta de suspender / reactivar. */
export interface UserSuspensionResponse {
  profile: number
  is_active: boolean
  suspension: UserSuspension
}

export interface UserProfileDetail {
  id: number
  username: string
  first_name: string
  last_name: string
  email: string
  corporate_email: string
  whatsapp: string
  organization?: number | null
  background_color?: string | null
  background_image?: string | null
}

export interface CreateUserPayload {
  username: string
  password: string
  organization: number
  company: number
  first_name: string
  last_name: string
  email: string
  corporate_email: string
  whatsapp: string
  /** `#rrggbb` o `''` (sin color). */
  background_color?: string
  /** URL de la foto o `''` (sin foto). */
  background_image?: string
}

export interface UpdateUserPayload {
  username: string
  first_name: string
  last_name: string
  email: string
  corporate_email: string
  whatsapp: string
  /** `#rrggbb` o `''` (sin color). */
  background_color?: string
  /** URL de la foto o `''` (sin foto). */
  background_image?: string
}

export interface UpdateUserVariables {
  id: number
  payload: UpdateUserPayload
}

export interface ChangePasswordPayload {
  old_password: string
  password1: string
  password2: string
}

export interface ChangePasswordVariables {
  id: number
  payload: ChangePasswordPayload
}

export interface BulkCreateUserItem {
  username: string
  first_name: string
  last_name: string
  email: string
  whatsapp: string
}

export interface BulkCreateUsersPayload {
  organization: number
  company: number
  users: BulkCreateUserItem[]
}

export interface BulkCreatedUserCredential {
  username: string
  password: string
}
