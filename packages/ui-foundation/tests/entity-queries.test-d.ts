// Type test for entityQueries, checked by `tsc -b` (tsconfig.tooling.json
// includes tests/); vitest doesn't run it. Each @ts-expect-error fails the
// build if the line below it stops being an error.

import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import type { AppError, Page, QuerySpec } from "../src/api/contracts";
import { entityGateway } from "../src/gateway";
import { entityQueries } from "../src/index";

type Thing = { id: number; name: string; updatedAt: string };
type ThingCreate = { name: string };
type ThingUpdate = { name?: string; baseUpdatedAt?: string };

declare const listThings: (query: QuerySpec) => Promise<Page<Thing>>;
declare const getThing: (id: number) => Promise<Thing>;
declare const createThing: (input: ThingCreate) => Promise<Thing>;
declare const updateThing: (id: number, input: ThingUpdate) => Promise<Thing>;
declare const deleteThing: (id: number) => Promise<void>;
declare const restoreThing: (id: number) => Promise<Thing>;
declare const listOthers: (query: QuerySpec) => Promise<Page<{ id: number }>>;
declare const getNoId: (id: number) => Promise<{ name: string }>;

// Every write given: every hook exists, typed from the gateway.
const full = entityQueries({
  key: "things",
  gateway: { list: listThings, get: getThing, create: createThing, update: updateThing, remove: deleteThing, restore: restoreThing },
  name: (thing) => thing.name,
  withVersion: (update, thing) => ({ ...update, baseUpdatedAt: thing.updatedAt }),
});
const listResult: UseQueryResult<Page<Thing>, AppError> = full.useList({ page: 1, pageSize: 20 });
const oneResult: UseQueryResult<Thing, AppError> = full.useOne(1, { enabled: false });
const created: UseMutationResult<Thing, AppError, ThingCreate> = full.useCreate();
const deleted: UseMutationResult<void, AppError, number> = full.useDelete();
const restored: UseMutationResult<Thing, AppError, number> = full.useRestore();
full.useSaveField(1).mutate({ name: "x" });
full.useEditField(1).mutate((thing) => ({ name: thing.name.trim() }));
const detailKey: readonly [string, "detail", number] = full.keys.detail(1);
const allKey: readonly [string] = full.keys.all;

// @ts-expect-error the id is the record's id type
full.useOne("1");
// @ts-expect-error the create body is the gateway's create input
full.useCreate().mutate({ title: "x" });
// @ts-expect-error a field save sends the gateway's update body
full.useSaveField(1).mutate({ name: 3 });
// @ts-expect-error the detail key takes the record's id type
full.keys.detail("1");

// Read-only: no mutation hook exists.
const readOnly = entityQueries({ key: "things", gateway: { list: listThings, get: getThing }, name: (thing) => thing.name });
readOnly.useList({ page: 1, pageSize: 20 });
// @ts-expect-error useCreate exists only when the gateway has create
void readOnly.useCreate;
// @ts-expect-error useDelete exists only when the gateway has remove
void readOnly.useDelete;
// @ts-expect-error useRestore exists only when the gateway has restore
void readOnly.useRestore;
// @ts-expect-error useSaveField exists only when the gateway has update
void readOnly.useSaveField;
// @ts-expect-error useEditField exists only when the gateway has update
void readOnly.useEditField;

// Each write on its own adds only its own hook.
const createOnly = entityQueries({ key: "things", gateway: { list: listThings, get: getThing, create: createThing }, name: (thing) => thing.name });
void createOnly.useCreate;
// @ts-expect-error no remove, no useDelete
void createOnly.useDelete;

// An optional function on the gateway's type isn't a given function.
declare const maybeRestore: { list: typeof listThings; get: typeof getThing; restore?: typeof restoreThing };
const optional = entityQueries({ key: "things", gateway: maybeRestore, name: (thing) => thing.name });
// @ts-expect-error restore may be missing, so useRestore isn't there
void optional.useRestore;

// entityGateway's result fits as it is; without softDelete it has no restore.
const gateway = entityGateway<Thing, ThingCreate, ThingUpdate>({ path: "/things" });
const fromFactory = entityQueries({ key: "things", gateway, name: (thing) => thing.name });
void fromFactory.useDelete;
// @ts-expect-error a gateway without restore gives no useRestore
void fromFactory.useRestore;

// @ts-expect-error a list that pages less than the record get returns says summaryRows
entityQueries({ key: "things", gateway: { list: listOthers, get: getThing }, name: (thing) => thing.name });

// @ts-expect-error a record needs an id
entityQueries({ key: "things", gateway: { list: listThings, get: getNoId }, name: () => "x" });

// @ts-expect-error withVersion returns the update body
entityQueries({ key: "things", gateway: { list: listThings, get: getThing, update: updateThing }, name: (thing) => thing.name, withVersion: () => ({ name: 1 }) });

// A list whose rows are a summary of the record: summaryRows, useList by the row, the rest by the record.
type Doc = Thing & { text: string };
type DocRow = Thing & { line: string | null };
declare const listDocs: (query: QuerySpec) => Promise<Page<DocRow>>;
declare const getDoc: (id: number) => Promise<Doc>;
declare const updateDoc: (id: number, input: ThingUpdate & { text?: string }) => Promise<Doc>;
const docs = entityQueries({
  key: "docs",
  gateway: { list: listDocs, get: getDoc, update: updateDoc },
  summaryRows: true,
  name: (doc) => doc.name,
  withVersion: (update, doc) => ({ ...update, baseUpdatedAt: doc.updatedAt }),
});
const docRows: UseQueryResult<Page<DocRow>, AppError> = docs.useList({ page: 1, pageSize: 20 });
const oneDoc: UseQueryResult<Doc, AppError> = docs.useOne(1);
docs.useEditField(1).mutate((doc) => ({ text: doc.text.trim() }));

entityQueries({
  key: "docs",
  gateway: { list: listDocs, get: getDoc },
  summaryRows: true,
  // @ts-expect-error the name may be read from a row, which has no text
  name: (doc) => doc.text,
});
declare const listOddDocs: (query: QuerySpec) => Promise<Page<{ id: number; name: { en: string } }>>;
// @ts-expect-error a field a row shares with the record is the record's type
entityQueries({ key: "docs", gateway: { list: listOddDocs, get: getDoc }, summaryRows: true, name: () => "x" });

export { docRows, oneDoc };
export { allKey, created, deleted, detailKey, listResult, oneResult, restored };
