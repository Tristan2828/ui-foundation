// Type test for entityGateway, checked by `tsc -b` (tsconfig.tooling.json
// includes tests/); vitest doesn't run it. Each @ts-expect-error fails the
// build if the line below it stops being an error.

import { entityGateway, type EntityGateway } from "../../src/gateway";

type Thing = { id: number; name: string };
type ThingCreate = { name: string };
type ThingUpdate = { name?: string };

const soft = entityGateway<Thing, ThingCreate, ThingUpdate, true>({ path: "/things", softDelete: true });
const restored: Promise<Thing> = soft.restore(1);

const plain = entityGateway<Thing, ThingCreate, ThingUpdate>({ path: "/things" });
const asGateway: EntityGateway<Thing, ThingCreate, ThingUpdate> = plain;
// @ts-expect-error restore exists only with softDelete: true
void plain.restore;

// @ts-expect-error a soft-deleting gateway must say softDelete: true
entityGateway<Thing, ThingCreate, ThingUpdate, true>({ path: "/things" });

// @ts-expect-error softDelete: true needs the type parameter that adds restore
entityGateway<Thing, ThingCreate, ThingUpdate>({ path: "/things", softDelete: true });

// @ts-expect-error the id is the record's id type
void plain.get("1");

// @ts-expect-error the create body is TCreate
void plain.create({ title: "x" });

// @ts-expect-error the update body is TUpdate
void plain.update(1, { name: 3 });

// @ts-expect-error a record needs an id
entityGateway<{ name: string }, ThingCreate, ThingUpdate>({ path: "/things" });

const list: Promise<{ items: Thing[]; total: number; page: number; pageSize: number }> = plain.list({ page: 1, pageSize: 20 });

export { asGateway, list, restored };
