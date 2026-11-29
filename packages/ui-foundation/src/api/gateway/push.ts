// Anti-corruption layer for /push/* (openapi/foundation.yaml, x-optional):
// the app's VAPID public key, saving or dropping this device's push
// subscription, and the account's devices (listed, renamed, sent a test).
// Only usePushPermission and usePushDevices call these.
import type { components } from "../schema";
import { safeFetch, toAppError } from "./errors";

type PushPublicKey = components["schemas"]["PushPublicKey"];
type PushSubscriptionCreated = components["schemas"]["PushSubscriptionCreated"];
export type PushSubscriptionRequest = components["schemas"]["PushSubscriptionRequest"];
/** One device on the account that gets notifications. Never its endpoint or keys. */
export type PushDevice = components["schemas"]["PushDevice"];

/** The key to subscribe with. A 404 is a backend with push turned off. */
export async function getPushPublicKey(): Promise<string> {
  const res = await safeFetch("/push/public-key");
  if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
  return (res.body as PushPublicKey).publicKey;
}

/** Saves the subscription; the same device again answers the same id. */
export async function savePushSubscription(subscription: PushSubscriptionRequest): Promise<number> {
  const res = await safeFetch("/push/subscriptions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(subscription),
  });
  if (res.status !== 201) throw toAppError(res.status, res.body, res.headers);
  return (res.body as PushSubscriptionCreated).id;
}

/** Already gone (404) counts as done. */
export async function deletePushSubscription(id: number): Promise<void> {
  const res = await safeFetch(`/push/subscriptions/${id}`, { method: "DELETE" });
  if (res.status !== 204 && res.status !== 404) throw toAppError(res.status, res.body, res.headers);
}

/** The signed-in user's devices, newest first. A 404 is a backend with push turned off. */
export async function listPushDevices(): Promise<PushDevice[]> {
  const res = await safeFetch("/push/subscriptions");
  if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
  return res.body as PushDevice[];
}

/** Renames one; 1 to 60 characters once trimmed (a 422 otherwise). */
export async function renamePushDevice(id: number, name: string): Promise<PushDevice> {
  const res = await safeFetch(`/push/subscriptions/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
  return res.body as PushDevice;
}

/**
 * One notification to that device, opening `url` (the app's own path).
 * A 404 is a device that can't be reached any more (the backend deleted
 * it); a 429 is `rate_limited` with `retryAfterSeconds`.
 */
export async function sendTestPush(id: number, url: string): Promise<void> {
  const res = await safeFetch(`/push/subscriptions/${id}/test`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (res.status !== 204) throw toAppError(res.status, res.body, res.headers);
}
