// The gateway for an entity of the standard shape: a collection with list,
// get, create, update and delete, and a restore when it soft-deletes
// (docs/foundation/add-an-entity.md step 5). Each method is the request an
// app's gateway module used to write by hand: safeFetch, the one status
// the contract gives for success, and toAppError for anything else. The
// types come from the app's generated schema, passed in by the caller;
// this module has no API type of its own.
import type { Page, QuerySpec } from "../contracts";
import { safeFetch, toAppError } from "./errors";

type RecordId = string | number;

/**
 * The five requests every standard entity has. `TSummary` is a list's row,
 * the record itself unless the contract's list answers a summary of it.
 */
export type EntityGateway<TRecord extends { id: RecordId }, TCreate, TUpdate, TSummary extends { id: RecordId } = TRecord> = {
  /** GET `path` with `listQueryParams(query)`. 200, the body through `toPage`. */
  list(query: QuerySpec): Promise<Page<TSummary>>;
  /** GET `path/{id}`. 200. */
  get(id: TRecord["id"]): Promise<TRecord>;
  /** POST `path` with the input as JSON. 201. */
  create(input: TCreate): Promise<TRecord>;
  /** PATCH `path/{id}` with the input as JSON. 200. */
  update(id: TRecord["id"], input: TUpdate): Promise<TRecord>;
  /** DELETE `path/{id}`. 204, no body. */
  remove(id: TRecord["id"]): Promise<void>;
};

type Restore<TRecord extends { id: RecordId }> = {
  /** POST `path/{id}/restore`. 200, the restored record. */
  restore(id: TRecord["id"]): Promise<TRecord>;
};

/** The options `entityGateway` takes. */
export type EntityGatewayOptions<
  TRecord extends { id: RecordId },
  TSoft extends boolean,
  TSummary extends { id: RecordId } = TRecord,
> = {
  /** The collection's path, as the contract writes it: '/widgets'. */
  path: string;
  /**
   * The list's wire body to a Page. Leave it out for the standard
   * `{ items, total }` body (offset and limit on the wire).
   */
  toPage?: (body: unknown, query: QuerySpec) => Page<TSummary>;
} & (TSoft extends true
  ? {
      /** The entity soft-deletes and has POST `path/{id}/restore`: the gateway gains `restore`. */
      softDelete: true;
    }
  : { softDelete?: false });

/**
 * The query string of a standard list request, from the UI's `QuerySpec`:
 * `offset` and `limit` from the page, `sort` as `field:dir`, and each
 * filter as its own parameter. A multi-value filter repeats the parameter
 * (`tags=a&tags=b`: style form, explode true), an empty array or an
 * undefined or null value sends nothing, and `false` is sent as `false`.
 * Exported for a request the factory doesn't make (a search, a by-ids
 * lookup) that takes the same parameters.
 */
export function listQueryParams(query: QuerySpec): URLSearchParams {
  const params = new URLSearchParams();
  params.set("offset", String((query.page - 1) * query.pageSize));
  params.set("limit", String(query.pageSize));
  if (query.sort) params.set("sort", `${query.sort.field}:${query.sort.dir}`);
  for (const [key, value] of Object.entries(query.filters ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, String(item));
    } else if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  return params;
}

function standardPage<TRow>(body: unknown, query: QuerySpec): Page<TRow> {
  const { items, total } = body as { items: TRow[]; total: number };
  return { items, total, page: query.page, pageSize: query.pageSize };
}

function jsonInit(method: "POST" | "PATCH", input: unknown): RequestInit {
  return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(input) };
}

/**
 * The gateway for one entity of the standard shape, from its path and its
 * generated types. An app's gateway module calls it and exports each
 * method under the name its hooks already import:
 *
 * ```ts
 * type Widget = components["schemas"]["Widget"];
 * const widgets = entityGateway<Widget, WidgetCreate, WidgetUpdate, true>({ path: "/widgets", softDelete: true });
 * export const listWidgets = widgets.list;
 * export const restoreWidget = widgets.restore;
 * ```
 *
 * The type parameters are the record, the create body and the update body
 * from `components["schemas"]`, and `true` when the entity soft-deletes
 * (then `softDelete: true` is required and `restore` exists). A fifth is a
 * list's row, for a contract whose list answers a summary of the record
 * (`entityGateway<Note, NoteCreate, NoteUpdate, true, NoteSummary>`): only
 * `list` changes type. The wire is
 * not checked against them, as a hand-written gateway's casts don't check
 * it: the gateway tests derived from the contract do. A request that
 * isn't one of these five is written beside it with `safeFetch`, and an
 * entity that doesn't fit (a list that isn't a page, records not keyed by
 * `id`) keeps a hand-written gateway.
 */
export function entityGateway<
  TRecord extends { id: RecordId },
  TCreate,
  TUpdate,
  TSoft extends boolean = false,
  TSummary extends { id: RecordId } = TRecord,
>(
  options: EntityGatewayOptions<TRecord, TSoft, TSummary>,
): TSoft extends true
  ? EntityGateway<TRecord, TCreate, TUpdate, TSummary> & Restore<TRecord>
  : EntityGateway<TRecord, TCreate, TUpdate, TSummary> {
  const { path, toPage = standardPage<TSummary> } = options;
  const recordPath = (id: RecordId) => `${path}/${encodeURIComponent(String(id))}`;

  const gateway: EntityGateway<TRecord, TCreate, TUpdate, TSummary> & Partial<Restore<TRecord>> = {
    async list(query) {
      const res = await safeFetch(`${path}?${listQueryParams(query).toString()}`);
      if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
      return toPage(res.body, query);
    },
    async get(id) {
      const res = await safeFetch(recordPath(id));
      if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
      return res.body as TRecord;
    },
    async create(input) {
      const res = await safeFetch(path, jsonInit("POST", input));
      if (res.status !== 201) throw toAppError(res.status, res.body, res.headers);
      return res.body as TRecord;
    },
    async update(id, input) {
      const res = await safeFetch(recordPath(id), jsonInit("PATCH", input));
      if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
      return res.body as TRecord;
    },
    async remove(id) {
      const res = await safeFetch(recordPath(id), { method: "DELETE" });
      if (res.status !== 204) throw toAppError(res.status, res.body, res.headers);
    },
  };
  if (options.softDelete) {
    gateway.restore = async (id) => {
      const res = await safeFetch(`${recordPath(id)}/restore`, { method: "POST" });
      if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
      return res.body as TRecord;
    };
  }
  // The conditional return type can't be narrowed from `options.softDelete`
  // inside the body; `restore` is present exactly when TSoft is true.
  return gateway as never;
}
