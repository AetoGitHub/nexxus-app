import { FetchError } from 'ofetch'

/** 403/404 del reporte personal: sin permiso para generar, o reporte ajeno que no le toca ver. */
export function isPersonalReportForbidden(error: unknown): boolean {
  return error instanceof FetchError && (error.status === 403 || error.status === 404)
}

/**
 * Mensaje de un error del reporte personal: 403/404 = sin acceso (texto propio); el resto, el de `parseFetchError`
 * (un 400 de este backend trae el mensaje en `status`).
 */
export function personalReportErrorMessage(error: unknown, noAccessText: string): string {
  if (isPersonalReportForbidden(error)) {
    return noAccessText
  }
  return parseFetchError(error)
}
