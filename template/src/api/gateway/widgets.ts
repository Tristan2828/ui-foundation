// Anti-corruption layer for the Widgets resource. Translates between the
// wire shapes in openapi.yaml (offset/limit, {items,total}, FastAPI-style
// error bodies) and the foundation's UI-owned contracts (Page, QuerySpec,
// AppError). Nothing above this module may see a wire-shaped response.
// Widgets is the standard shape, so entityGateway makes the requests; the
// names below are the ones the hooks import.
import type { components } from "../schema";
import { entityGateway } from "@tristan2828/ui-foundation/gateway";

type Widget = components["schemas"]["Widget"];
type WidgetCreate = components["schemas"]["WidgetCreate"];
type WidgetUpdate = components["schemas"]["WidgetUpdate"];

const widgets = entityGateway<Widget, WidgetCreate, WidgetUpdate, true>({ path: "/widgets", softDelete: true });

export const listWidgets = widgets.list;
export const getWidget = widgets.get;
export const createWidget = widgets.create;
export const updateWidget = widgets.update;
// Soft delete: the widget is marked, not erased, until restoreWidget.
export const deleteWidget = widgets.remove;
export const restoreWidget = widgets.restore;
