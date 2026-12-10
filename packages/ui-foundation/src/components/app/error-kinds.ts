// Each AppError kind's title in an error state and whether a retry is
// offered for it, shared by ErrorState, RefreshErrorNotice, ModuleCard and
// FillInQueue so the words and the rule are the same everywhere.
import type { AppError } from '@/api/contracts'

/** What each kind's error state says as its title. */
export const ERROR_TITLE_BY_KIND: Record<AppError['kind'], string> = {
  network: 'Connection problem',
  server: 'Something went wrong',
  notfound: 'Not found',
  auth: 'Not authorized',
  rate_limited: 'Too many attempts',
  conflict: 'Changed elsewhere',
  validation: 'Check the form',
  proxy_auth: 'Sign-in expired',
}

const RETRY_HELPS: Record<AppError['kind'], boolean> = {
  network: true,
  server: true,
  rate_limited: true,
  conflict: true,
  notfound: false,
  auth: false,
  validation: false,
  proxy_auth: false,
}

/** Whether trying the same request again can help with this kind of error. */
export function retryHelps(kind: AppError['kind']): boolean {
  return RETRY_HELPS[kind]
}

/** A retry: a query's `refetch` (a promise, shown as pending) or any function. */
export type RetryHandler = () => void | Promise<unknown>
