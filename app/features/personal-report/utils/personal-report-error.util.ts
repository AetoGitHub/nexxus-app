import { FetchError } from 'ofetch'

/**
 * Mensaje de un error del reporte personal: 403/404 = sin acceso (texto propio); el resto, el de `parseFetchError`
 * (un 400 de este backend trae el mensaje en `status`).
 */
export function personalReportErrorMessage(error: unknown, noAccessText: string): string {
  if (error instanceof FetchError && (error.status === 403 || error.status === 404)) {
    return noAccessText
  }
  return parseFetchError(error)
}
