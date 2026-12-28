// What a list drawn inside another part leaves out besides its own filters: the Connections section's "Show All" (modules/
// connections.ts) opens References or Citing Papers under a line, and the years, journals and authors chosen in its Overview
// hold there too. Kept by the list's body; those lists (refs.ts, cited-by.ts) ask here when they draw.

/** `sig`: the same while the same rows pass; `pass`: is the row of this key (connections-api.ts WvConnRow.key) shown;
 *  `clear`: lets go what leaves rows out; `counts`: of the rows that pass, by the tiles of its head. */
export interface WvRowKeep { sig: string; pass: (key: string) => boolean; clear: () => void; counts: { pdf: number; nopdf: number; web: number; away: number } }

const keeps: WeakMap<Element, () => WvRowKeep | null> = new WeakMap();

export function wvRowKeepSet(body: Element, get: () => WvRowKeep | null): void { keeps.set(body, get); }
/** Null: all its rows. */
export function wvRowKeep(body: Element): WvRowKeep | null { const get = keeps.get(body); return get ? get() : null; }
