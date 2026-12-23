// safeFetch in a page whose sign-in ended (openapi/foundation.yaml: a 401
// is "no session"): the request is made again, as it was, once the same
// person is back. /auth/* is answered whatever it says.
import { afterEach, expect, it, vi } from "vitest";
import { safeFetch, toAppError } from "../../src/api/gateway/errors";
import { signInHold } from "../../src/lib/sign-in-hold";

const json = (status: number, body: unknown) => () =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
const EXPIRED = json(401, { detail: "Session expired or invalid" });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const stop = signInHold.ask();
afterEach(() => {
  signInHold.signedOut();
  vi.unstubAllGlobals();
});

it("makes a refused save again as it was, and answers with that", async () => {
  signInHold.signedIn(1);
  const fetch = vi.fn().mockImplementationOnce(EXPIRED).mockImplementationOnce(json(200, { id: 7 }));
  vi.stubGlobal("fetch", fetch);
  const init = { method: "PATCH", headers: { "content-type": "application/json" }, body: '{"body":"Milk"}' };
  const saving = safeFetch("/notes/7", init);
  await flush();
  expect(signInHold.holdsWrites()).toBe(true);
  signInHold.signedIn(1);
  expect(await saving).toMatchObject({ status: 200, body: { id: 7 } });
  expect(fetch).toHaveBeenCalledTimes(2);
  const [first, second] = fetch.mock.calls as [string, RequestInit][];
  expect(second![0]).toBe(first![0]);
  expect(second![1]).toMatchObject({ method: "PATCH", body: '{"body":"Milk"}' });
});

it("a read that waits isn't something unsaved", async () => {
  signInHold.signedIn(1);
  vi.stubGlobal("fetch", vi.fn(EXPIRED));
  const reading = expect(safeFetch("/notes")).rejects.toMatchObject({ kind: "auth" });
  await flush();
  expect(signInHold.hasEnded()).toBe(true);
  expect(signInHold.holdsWrites()).toBe(false);
  signInHold.signedOut();
  await reading;
});

it("/auth/* never waits: it is what signs in", async () => {
  signInHold.signedIn(1);
  vi.stubGlobal("fetch", vi.fn(json(401, { detail: "Invalid email or password" })));
  const res = await safeFetch("/auth/login", { method: "POST" });
  expect(toAppError(res.status, res.body)).toEqual({ kind: "auth", message: "Invalid email or password" });
  expect(signInHold.hasEnded()).toBe(false);
});

it("cancelled while it waits is a network error, as one cancelled in flight is", async () => {
  signInHold.signedIn(1);
  vi.stubGlobal("fetch", vi.fn(EXPIRED));
  const cancel = new AbortController();
  const request = expect(safeFetch("/notes", { signal: cancel.signal })).rejects.toMatchObject({ kind: "network" });
  await flush();
  cancel.abort();
  await request;
});

it("stops asking", () => {
  stop();
  expect(signInHold.asks).toBe(false);
});
