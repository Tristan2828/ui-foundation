// The only file allowed to call fetch directly — see AGENTS.md ("NEVER
// import from api/transport/ outside api/gateway/") and the matching
// no-restricted-imports / no-restricted-syntax rules in eslint.config.js.
// Owns the base URL and the raw HTTP call; knows nothing about widgets,
// pagination, or error shapes — that translation is the gateway's job.

export type ApiResponse = {
  status: number;
  body: unknown;
  /** The response's headers (a 429's Retry-After, for one). */
  headers: Headers;
  /**
   * Set when the answer can't be the app's own API speaking JSON, the way
   * an identity-aware proxy in front of the app answers once its sign-in
   * has lapsed: `html` (a page where JSON was expected), `not-json` (a
   * body that doesn't parse as JSON), `cross-origin-redirect` (followed to
   * another origin) or `opaque-redirect` (a redirect not followed). The
   * gateway decides what it means (`safeFetch`). Absent on every ordinary
   * response.
   */
  foreign?: "html" | "not-json" | "cross-origin-redirect" | "opaque-redirect";
};

import { reserveKeepalive } from "@/lib/page-leaving";

const BASE_URL = "/api";

// Sent unless the caller set them: they tell a proxy in front of the app
// that this is a script asking for JSON, not a page, so a proxy that can
// answers a lapsed sign-in with a 401 rather than a redirect to its login
// page (Cloudflare Access reads X-Requested-With; others read Accept).
const DEFAULT_HEADERS: readonly (readonly [string, string])[] = [
  ["accept", "application/json"],
  ["x-requested-with", "XMLHttpRequest"],
];

/**
 * How long a request may take, body included, before it's given up: a
 * server that accepts the connection and never answers would otherwise
 * leave a spinner up for the browser's own limit (minutes). It rejects
 * with a `TimeoutError`, which the gateway reports as the `network` kind.
 */
export const REQUEST_TIMEOUT_MS = 30_000;

// The timeout, and the caller's own signal (a query cancelled) when it
// passed one: whichever fires first ends the request.
function withTimeout(signal: AbortSignal | null | undefined): AbortSignal {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  if (!signal) return timeout;
  return typeof AbortSignal.any === "function" ? AbortSignal.any([signal, timeout]) : signal;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<ApiResponse> {
  const headers = new Headers(init?.headers);
  for (const [name, value] of DEFAULT_HEADERS) if (!headers.has(name)) headers.set(name, value);
  // A redirect is never part of the app's contract. A proxy's redirect to
  // its login page on another origin, if followed, fails as a network
  // error that can't be told from being offline; not followed, it comes
  // back as an opaque redirect the gateway can name. A caller can still
  // pass `redirect: "follow"`.
  // Started as the page goes (an autosave on closing the tab): the browser
  // finishes it after the page is gone, when the body fits the budget
  // still free across the page's keepalive requests (lib/page-leaving.ts),
  // its bytes counted until it's answered.
  const reserved = init?.keepalive === undefined ? reserveKeepalive(init?.body) : null;
  const keepalive = init?.keepalive ?? (reserved ? true : undefined);
  try {
    return await send(path, init, headers, keepalive);
  } finally {
    reserved?.();
  }
}

async function send(path: string, init: RequestInit | undefined, headers: Headers, keepalive: boolean | undefined): Promise<ApiResponse> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers,
    redirect: init?.redirect ?? "manual",
    signal: withTimeout(init?.signal),
    ...(keepalive ? { keepalive } : {}),
  });
  if (response.type === "opaqueredirect") {
    return { status: response.status, body: undefined, headers: response.headers, foreign: "opaque-redirect" };
  }
  if (response.redirected && isOtherOrigin(response.url)) {
    return { status: response.status, body: undefined, headers: response.headers, foreign: "cross-origin-redirect" };
  }
  if (response.status === 204) {
    return { status: response.status, body: undefined, headers: response.headers };
  }
  const html = (response.headers.get("content-type") ?? "").toLowerCase().includes("text/html");
  // Read whole before parsing, so the two failures stay apart: a
  // connection cut partway through the body rejects here, like a fetch
  // that never got an answer, and only a body that arrived and isn't JSON
  // is `not-json`.
  const text = await response.text();
  let parsed = true;
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    parsed = false;
  }
  const foreign = html ? "html" : parsed ? undefined : "not-json";
  return foreign
    ? { status: response.status, body, headers: response.headers, foreign }
    : { status: response.status, body, headers: response.headers };
}

function isOtherOrigin(url: string): boolean {
  const here = (globalThis as { location?: { origin?: string } }).location?.origin;
  if (!here || !url) return false;
  try {
    return new URL(url).origin !== here;
  } catch {
    return false;
  }
}

/**
 * A GET of bytes, not JSON (a voice clip): its status and, on a 200, the
 * body as an ArrayBuffer. Same base URL and headers as apiFetch, with
 * `accept` the caller's.
 */
export async function apiFetchBytes(
  path: string,
  accept: string,
): Promise<{ status: number; bytes?: ArrayBuffer; headers: Headers }> {
  const headers = new Headers({ accept });
  for (const [name, value] of DEFAULT_HEADERS) if (!headers.has(name)) headers.set(name, value);
  const response = await fetch(`${BASE_URL}${path}`, { headers, redirect: "manual", signal: withTimeout(undefined) });
  if (response.status !== 200) return { status: response.status, headers: response.headers };
  return { status: response.status, bytes: await response.arrayBuffer(), headers: response.headers };
}

/**
 * A picture on this site, by its full address (any path, not only under
 * the API): its bytes as a Blob, from the browser's cache when it has
 * them (pictures are sent `immutable`). `null` for an address on another
 * site, an answer that isn't 200, or one that isn't an image.
 */
export async function fetchOwnPicture(url: string): Promise<Blob | null> {
  if (isOtherOrigin(url)) return null;
  const response = await fetch(url, { cache: "force-cache", credentials: "same-origin", redirect: "manual", signal: withTimeout(undefined) });
  if (response.status !== 200) return null;
  const blob = await response.blob();
  return blob.type.toLowerCase().startsWith("image/") ? blob : null;
}
