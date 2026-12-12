// entityGateway and listQueryParams, with fetch stubbed: each method's URL,
// method, body and the one status it accepts; any other status becoming
// the AppError toAppError gives; the list's query string; a custom toPage.

import { afterEach, describe, expect, it, vi } from "vitest";
import { entityGateway, listQueryParams } from "../../src/gateway";
import { toAppError } from "../../src/api/gateway/errors";
import type { AppError, Page, QuerySpec } from "../../src/api/contracts";

type Thing = { id: number; name: string };
type ThingCreate = { name: string };
type ThingUpdate = { name?: string };

const thing: Thing = { id: 7, name: "Seven" };

function jsonResponse(body: unknown, status: number): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function call(fetchMock: ReturnType<typeof vi.fn>) {
  const [urlArg, init] = fetchMock.mock.calls[0] as [unknown, RequestInit | undefined];
  const url = new URL(String(urlArg), "http://localhost");
  return { url, method: init?.method ?? "GET", body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) };
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error("expected the call to reject");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const things = entityGateway<Thing, ThingCreate, ThingUpdate, true>({ path: "/things", softDelete: true });
const query: QuerySpec = { page: 3, pageSize: 25 };

describe("entityGateway: each request", () => {
  it("list: GET the collection with the query string, and the { items, total } body as a Page", async () => {
    const fetchMock = stubFetch(jsonResponse({ items: [thing], total: 51 }, 200));
    const page = await things.list({ ...query, sort: { field: "name", dir: "desc" } });
    const { url, method } = call(fetchMock);
    expect(method).toBe("GET");
    expect(url.pathname).toBe("/api/things");
    expect(url.searchParams.get("offset")).toBe("50");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("sort")).toBe("name:desc");
    expect(page).toEqual<Page<Thing>>({ items: [thing], total: 51, page: 3, pageSize: 25 });
  });

  it("get: GET the record and resolve with its body on 200", async () => {
    const fetchMock = stubFetch(jsonResponse(thing, 200));
    await expect(things.get(7)).resolves.toEqual(thing);
    expect(call(fetchMock)).toMatchObject({ method: "GET", url: { pathname: "/api/things/7" } });
  });

  it("get: a string id is encoded into the path", async () => {
    const fetchMock = stubFetch(jsonResponse(thing, 200));
    const byKey = entityGateway<{ id: string }, never, never>({ path: "/keys" });
    await byKey.get("a/b c");
    expect(call(fetchMock).url.pathname).toBe("/api/keys/a%2Fb%20c");
  });

  it("create: POST the input as JSON and resolve with the record on 201", async () => {
    const fetchMock = stubFetch(jsonResponse(thing, 201));
    await expect(things.create({ name: "Seven" })).resolves.toEqual(thing);
    const sent = call(fetchMock);
    expect(sent).toMatchObject({ method: "POST", url: { pathname: "/api/things" }, body: { name: "Seven" } });
    const [, init] = fetchMock.mock.calls[0] as [unknown, RequestInit];
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
  });

  it("update: PATCH the record with the input as JSON and resolve with it on 200", async () => {
    const fetchMock = stubFetch(jsonResponse(thing, 200));
    await expect(things.update(7, { name: "Seven" })).resolves.toEqual(thing);
    expect(call(fetchMock)).toMatchObject({ method: "PATCH", url: { pathname: "/api/things/7" }, body: { name: "Seven" } });
  });

  it("remove: DELETE the record and resolve on 204", async () => {
    const fetchMock = stubFetch(jsonResponse(null, 204));
    await expect(things.remove(7)).resolves.toBeUndefined();
    expect(call(fetchMock)).toMatchObject({ method: "DELETE", url: { pathname: "/api/things/7" } });
  });

  it("restore: POST to the record's /restore and resolve with it on 200", async () => {
    const fetchMock = stubFetch(jsonResponse(thing, 200));
    await expect(things.restore(7)).resolves.toEqual(thing);
    expect(call(fetchMock)).toMatchObject({ method: "POST", url: { pathname: "/api/things/7/restore" } });
  });

  it("has no restore without softDelete", () => {
    const plain = entityGateway<Thing, ThingCreate, ThingUpdate>({ path: "/things" });
    expect("restore" in plain).toBe(false);
  });
});

describe("entityGateway: any other status is the AppError toAppError gives", () => {
  const cases: Array<[string, () => Promise<unknown>, number]> = [
    // A success that isn't the contract's: create answering 200, not 201.
    ["create on 200", () => things.create({ name: "x" }), 200],
    ["list on 500", () => things.list(query), 500],
    ["get on 404", () => things.get(7), 404],
    ["update on 409", () => things.update(7, {}), 409],
    ["remove on 200", () => things.remove(7), 200],
    ["restore on 404", () => things.restore(7), 404],
  ];
  for (const [name, run, status] of cases) {
    it(name, async () => {
      const body = { detail: `refused with ${status}` };
      stubFetch(jsonResponse(body, status));
      expect(await rejection(run())).toEqual(toAppError(status, body));
    });
  }

  it("a 422 carries its field errors", async () => {
    const body = { detail: [{ loc: ["body", "name"], msg: "Required", type: "missing" }] };
    stubFetch(jsonResponse(body, 422));
    expect(await rejection(things.create({ name: "" }))).toEqual({
      kind: "validation",
      message: "Validation failed",
      fieldErrors: { name: ["Required"] },
    });
  });

  it("a 429 carries the Retry-After the response gave", async () => {
    stubFetch(new Response(JSON.stringify({ detail: "Slow down" }), { status: 429, headers: { "content-type": "application/json", "retry-after": "30" } }));
    expect(await rejection(things.list(query))).toMatchObject({ kind: "rate_limited", retryAfterSeconds: 30 });
  });

  it("a network failure is AppError{kind:'network'}", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    expect(await rejection(things.get(7))).toMatchObject({ kind: "network" });
  });
});

describe("entityGateway: toPage", () => {
  it("turns a list body that isn't { items, total } into a Page", async () => {
    stubFetch(jsonResponse({ results: [thing], count: 1 }, 200));
    const toPage = vi.fn((body: unknown, q: QuerySpec): Page<Thing> => {
      const { results, count } = body as { results: Thing[]; count: number };
      return { items: results, total: count, page: q.page, pageSize: q.pageSize };
    });
    const custom = entityGateway<Thing, ThingCreate, ThingUpdate>({ path: "/things", toPage });
    await expect(custom.list(query)).resolves.toEqual({ items: [thing], total: 1, page: 3, pageSize: 25 });
    expect(toPage).toHaveBeenCalledWith({ results: [thing], count: 1 }, query);
  });
});

describe("listQueryParams", () => {
  it("offset 0 on page 1, the limit, and no sort when none is given", () => {
    expect(listQueryParams({ page: 1, pageSize: 20 }).toString()).toBe("offset=0&limit=20");
  });

  it("sends sort as field:dir", () => {
    expect(listQueryParams({ page: 2, pageSize: 10, sort: { field: "price", dir: "asc" } }).toString()).toBe(
      "offset=10&limit=10&sort=price%3Aasc",
    );
  });

  it("repeats a multi-value filter, one parameter per value, never comma-joined", () => {
    const params = listQueryParams({ page: 1, pageSize: 20, filters: { tags: ["a", "b"], ids: [1, 2] } });
    expect(params.getAll("tags")).toEqual(["a", "b"]);
    expect(params.getAll("ids")).toEqual(["1", "2"]);
  });

  it("sends nothing for an empty array, undefined or null", () => {
    const params = listQueryParams({ page: 1, pageSize: 20, filters: { tags: [], status: undefined, owner: null } });
    expect(params.toString()).toBe("offset=0&limit=20");
  });

  it("sends false as false, and a single value once", () => {
    const params = listQueryParams({ page: 1, pageSize: 20, filters: { inStock: false, search: "blue" } });
    expect(params.get("inStock")).toBe("false");
    expect(params.getAll("search")).toEqual(["blue"]);
  });
});
