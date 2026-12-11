// A server that accepts the connection and never answers: the request
// gives up after the transport's timeout and the gateway reports it as the
// `network` kind (try again), not a spinner that waits for the browser's
// own limit. A caller's own cancel still ends it as before.
import { afterEach, describe, expect, it, vi } from "vitest";
import { safeFetch } from "../../src/api/gateway/errors";
import { REQUEST_TIMEOUT_MS } from "../../src/api/transport";
import type { AppError } from "../../src/api/contracts";
import { isOffline, reportAnswered } from "../../src/lib/connection";

// A fetch that never answers: it settles only when its signal aborts.
function stubHangingFetch() {
  const fetch = vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        const signal = init?.signal;
        if (!signal) return;
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

// The real timeout, shortened so the test doesn't wait 30 seconds.
function shortenTimeout() {
  const real = AbortSignal.timeout.bind(AbortSignal);
  return vi.spyOn(AbortSignal, "timeout").mockImplementation(() => real(20));
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected a rejection");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  reportAnswered();
});

describe("the transport's timeout", () => {
  it("gives every request a timeout", async () => {
    const timeout = shortenTimeout();
    stubHangingFetch();
    await rejection(safeFetch("/widgets"));
    expect(timeout).toHaveBeenCalledWith(REQUEST_TIMEOUT_MS);
  });

  it("ends a request that never gets an answer as the network kind", async () => {
    shortenTimeout();
    stubHangingFetch();
    const error = (await rejection(safeFetch("/widgets"))) as AppError;
    expect(error.kind).toBe("network");
    expect(isOffline()).toBe(true);
  });

  it("still ends on the caller's own cancel, which says nothing about the connection", async () => {
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => new AbortController().signal);
    stubHangingFetch();
    const controller = new AbortController();
    const pending = rejection(safeFetch("/widgets", { signal: controller.signal }));
    controller.abort();
    const error = (await pending) as AppError;
    expect(error.kind).toBe("network");
    expect(isOffline()).toBe(false);
  });
});
