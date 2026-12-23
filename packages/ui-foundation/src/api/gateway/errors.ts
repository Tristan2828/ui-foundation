// Shared wire-error -> AppError translation for the gateway, plus a thin
// wrapper that turns a rejected apiFetch (network-level failure) into
// AppError{kind:'network'} instead of letting a raw fetch error escape. This
// is the anti-corruption layer's error seam (docs/ARCHITECTURE.md).
import { apiFetch, type ApiResponse } from "../transport";
import { reportAnswered, reportUnreachable } from "../../lib/connection";
import { SIGN_IN_ENDED_MESSAGE, signInHold } from "../../lib/sign-in-hold";
import type { AppError } from "../contracts";
import type { components } from "../schema";

type ValidationErrorBody = components["schemas"]["ValidationErrorBody"];

// Each request also tells the connection store (lib/connection.ts) whether
// it got an answer, for OfflineNotice. A request cancelled on purpose (an
// AbortSignal: a query superseded or unmounted) says nothing either way.
//
// In a page that was signed in, a 401 doesn't reach the caller: the request
// waits for the person to sign in again and is sent again as it was
// (lib/sign-in-hold.ts). /auth/* is what signs them in, so it never waits.
export async function safeFetch(path: string, init?: RequestInit): Promise<ApiResponse> {
  if (path.startsWith("/auth/")) return answer(path, init);
  return holdSignedIn(() => answer(path, init), init);
}

/**
 * `send`, waiting for a sign-in that ended as `safeFetch` does. For a
 * request that reads its answer another way (a clip's bytes).
 */
export async function holdSignedIn<T extends { status: number }>(send: () => Promise<T>, init?: RequestInit): Promise<T> {
  const writes = init?.method !== undefined && init.method.toUpperCase() !== "GET";
  try {
    return await signInHold.run(send, { signal: init?.signal, writes });
  } catch (error) {
    // Cancelled while it waited, as a request cancelled in flight is.
    if (error instanceof DOMException) throw networkError();
    throw error;
  }
}

async function answer(path: string, init?: RequestInit): Promise<ApiResponse> {
  let response: ApiResponse;
  try {
    response = await apiFetch(path, init);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "AbortError")) reportUnreachable();
    throw networkError();
  }
  reportAnswered();
  if (isProxySignIn(response)) throw proxyAuthError(response.status);
  // A success the app can't read: never data. A caller reading `body`
  // would take `undefined` for the record (a sign-in for done); as a
  // network error it's tried again.
  if (response.foreign === "not-json" && isSuccess(response.status)) throw networkError();
  return response;
}

const isSuccess = (status: number) => status >= 200 && status < 300;

// What a proxy in front of the app (an identity-aware proxy such as
// Cloudflare Access) sends once its own sign-in has lapsed, in place of
// the app's JSON: any redirect (never in an app's contract), or a page or
// unparseable body on a success, a 401 or a 403. The app's own 401 and
// 403 are always JSON (the foundation's error envelopes), so they still
// reach toAppError as before. Anything else not JSON (a load balancer's
// 502 page, say) is left to the caller's toAppError, as before.
function isProxySignIn(response: ApiResponse): boolean {
  const { foreign, status } = response;
  if (foreign === "opaque-redirect" || foreign === "cross-origin-redirect") return true;
  if (foreign === "html" && status >= 200 && status < 300) return true;
  return (foreign === "html" || foreign === "not-json") && (status === 401 || status === 403);
}

/**
 * The AppError for a lapsed sign-in at a proxy in front of the app (kind
 * `proxy_auth`): only a full page load can sign in again, which
 * `ErrorState` offers ("Sign In Again"). `safeFetch` throws it itself, so
 * an app's gateway modules need no change to get it.
 */
export function proxyAuthError(status?: number): AppError {
  const error: AppError = {
    kind: "proxy_auth",
    message: "Your sign-in has expired. Reload the page to sign in again.",
  };
  if (status) STATUS.set(error, status);
  return error;
}

/**
 * Pass the response's `headers` so a 429 carries its Retry-After
 * (`retryAfterSeconds`); without them it's still `rate_limited`.
 */
// The HTTP status each AppError came from, kept beside it rather than on
// it, so AppError's shape (and every test comparing one) doesn't change.
// Error reporting reads it (src/error-reporting/reporter.ts).
const STATUS = new WeakMap<AppError, number>();

export function httpStatusOf(error: AppError): number | undefined {
  return STATUS.get(error);
}

export function toAppError(status: number, body: unknown, headers?: Headers): AppError {
  const error = translate(status, body, headers);
  STATUS.set(error, status);
  return error;
}

// What a 401 says when there is no session, in the server's words (or in
// none): shown in a person's. Any other sentence (a wrong password) is its own.
const NO_SESSION: ReadonlySet<unknown> = new Set(["Not authenticated", "Session expired or invalid", "", undefined]);

// The body is whatever came back, not always the contract's shape (another
// server's envelope, a proxy's JSON): every read is checked, so this never
// throws and `message` is always a sentence.
function translate(status: number, body: unknown, headers?: Headers): AppError {
  const raw = isRecord(body) ? body.detail : undefined;
  if (status === 422) {
    // A rule the server enforces (a cap, a status the change needs) is
    // often refused with FastAPI's HTTPException shape: a sentence, not a
    // list of field issues. That sentence is the message to show.
    if (typeof raw === "string" && raw) return { kind: "validation", message: raw, fieldErrors: {} };
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of Array.isArray(raw) ? raw : []) {
      if (!isIssue(issue)) continue;
      const field = fieldKey(issue.loc);
      (fieldErrors[field] ??= []).push(issue.msg);
    }
    return { kind: "validation", message: "Validation failed", fieldErrors };
  }

  const message = typeof raw === "string" && raw ? raw : `Request failed with status ${status}`;
  if (status === 404) return { kind: "notfound", message };
  if (status === 401) return { kind: "auth", message: NO_SESSION.has(raw) ? SIGN_IN_ENDED_MESSAGE : message };
  // The record changed since the version the save was built on: nothing
  // was written (ConflictError in openapi/foundation.yaml).
  if (status === 409) return { kind: "conflict", message };
  if (status === 429) {
    const retryAfterSeconds = parseRetryAfter(headers?.get("retry-after") ?? null);
    return retryAfterSeconds === undefined
      ? { kind: "rate_limited", message }
      : { kind: "rate_limited", message, retryAfterSeconds };
  }
  return { kind: "server", message };
}

// Retry-After is either whole seconds or an HTTP date (RFC 9110 10.2.3).
function parseRetryAfter(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  if (/^\d+$/.test(value.trim())) return Number(value.trim());
  const at = Date.parse(value);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, Math.ceil((at - Date.now()) / 1000));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type Issue = Pick<ValidationErrorBody["detail"][number], "loc" | "msg">;

function isIssue(value: unknown): value is Issue {
  return (
    isRecord(value) &&
    typeof value.msg === "string" &&
    Array.isArray(value.loc) &&
    value.loc.length > 0 &&
    value.loc.every((segment) => typeof segment === "string" || typeof segment === "number")
  );
}

// The key a form binds a 422 to (react-hook-form's field path):
// - ["body", "price"] → "price"
// - ["body", "tags", 0] → "tags": an item of a list of values is the list's
//   error, never a position.
// - ["body", "checklist", 2, "text"] → "checklist.2.text": a field inside an
//   item of a list of objects, so it lands on that row's input.
// Anything else keeps the last string segment, as before nested paths
// existed (["body", "address", "city"] → "city").
function fieldKey(loc: readonly (string | number)[]): string {
  const path = loc.slice(1); // drop "body" / "query"
  const listIndex = path.findIndex((segment) => typeof segment === "number");
  if (listIndex > 0 && path.slice(listIndex + 1).some((segment) => typeof segment === "string")) {
    return path.join(".");
  }
  return String([...loc].reverse().find((segment) => typeof segment === "string") ?? loc[loc.length - 1]);
}

export function networkError(): AppError {
  return { kind: "network", message: "Network error — check your connection and try again." };
}
