// A success the app can't read is no success: a connection cut partway
// through the body, or a 2xx whose body isn't JSON, rejects as kind
// "network" (try again), never resolves with `undefined` as the data. A
// gateway call that read `undefined as User` took a sign-in for done.
import { afterEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser, login } from "../../src/api/gateway/auth";
import { safeFetch, toAppError } from "../../src/api/gateway/errors";
import type { AppError } from "../../src/api/contracts";
import { isOffline, reportAnswered } from "../../src/lib/connection";

// A JSON response whose connection drops after the first bytes.
function cutResponse(status: number): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"id": 1, "na'));
      controller.error(new TypeError("network error"));
    },
  });
  return new Response(stream, { status, headers: { "content-type": "application/json" } });
}

function stubFetch(response: Response) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error("expected a rejection");
}

afterEach(() => {
  vi.unstubAllGlobals();
  reportAnswered();
});

describe("an unreadable 2xx is a network error", () => {
  it("a 200 cut off partway through its body", async () => {
    stubFetch(cutResponse(200));
    expect((await rejection(getCurrentUser())).kind).toBe("network");
    // No answer arrived whole: OfflineNotice may say so.
    expect(isOffline()).toBe(true);
  });

  it("a sign-in whose answer is cut off is not a sign-in", async () => {
    stubFetch(cutResponse(200));
    expect((await rejection(login({ email: "a@example.com", password: "secret-password" }))).kind).toBe("network");
  });

  it.each([
    ["plain text", new Response("OK", { status: 200, headers: { "content-type": "text/plain" } })],
    ["broken JSON", new Response('{"id": 1,', { status: 200, headers: { "content-type": "application/json" } })],
    ["an empty body", new Response("", { status: 201, headers: { "content-type": "application/json" } })],
  ])("a 2xx with %s", async (_, response) => {
    stubFetch(response);
    const error = await rejection(safeFetch("/widgets"));
    expect(error.kind).toBe("network");
  });
});

describe("what stays as it was", () => {
  it("a 204 resolves with no body", async () => {
    stubFetch(new Response(null, { status: 204 }));
    expect((await safeFetch("/widgets/1", { method: "DELETE" })).body).toBeUndefined();
  });

  it("an error status that isn't JSON is still the caller's toAppError", async () => {
    stubFetch(new Response("Bad Gateway", { status: 502, headers: { "content-type": "text/plain" } }));
    const res = await safeFetch("/widgets");
    expect(toAppError(res.status, res.body, res.headers)).toEqual({
      kind: "server",
      message: "Request failed with status 502",
    });
  });

  it("an error status cut off partway is a network error", async () => {
    stubFetch(cutResponse(500));
    expect((await rejection(safeFetch("/widgets"))).kind).toBe("network");
  });
});
