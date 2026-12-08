// Anti-corruption layer for /voice/* (openapi/foundation.yaml, x-optional):
// a screen's spoken lines rendered to clips, and each clip's bytes. Only
// useVoiceLines calls these.
import type { components } from "../schema";
import { apiFetchBytes } from "../transport";
import { networkError, safeFetch, toAppError } from "./errors";

type VoiceLines = components["schemas"]["VoiceLines"];
/** A rendered line: its text (trimmed) and its clip's id. */
export type VoiceLine = components["schemas"]["VoiceLine"];

/**
 * Renders the lines not rendered yet (1 to 100, each 1 to 200 characters)
 * and answers one per text, in order. A 404 is a backend with the voice off.
 */
export async function renderVoiceLines(texts: readonly string[]): Promise<VoiceLine[]> {
  const res = await safeFetch("/voice/lines", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ texts }),
  });
  if (res.status !== 200) throw toAppError(res.status, res.body, res.headers);
  return (res.body as VoiceLines).lines;
}

/** A line's clip (a WAV), which the browser caches for good. */
export async function getVoiceLine(id: string): Promise<ArrayBuffer> {
  let res: Awaited<ReturnType<typeof apiFetchBytes>>;
  try {
    res = await apiFetchBytes(`/voice/lines/${encodeURIComponent(id)}`, "audio/wav");
  } catch {
    throw networkError();
  }
  if (res.status !== 200 || !res.bytes) throw toAppError(res.status, undefined, res.headers);
  return res.bytes;
}
