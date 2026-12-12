// `@tristan2828/ui-foundation/gateway` — what an app's own gateway modules
// (src/api/gateway/<entity>.ts) build on: the single fetch path, the
// wire-error -> AppError translation, and the gateway for an entity of the
// standard shape. Lint allows importing this only from src/api/gateway/,
// which is what keeps every other layer off the network.
export { networkError, proxyAuthError, safeFetch, toAppError } from '@/api/gateway/errors'
export { entityGateway, listQueryParams } from '@/api/gateway/entity'
export type { EntityGateway, EntityGatewayOptions } from '@/api/gateway/entity'
export type { ApiResponse } from '@/api/transport'
