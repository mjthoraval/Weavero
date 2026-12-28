// Zotero 10, windows.json: what the file gets of windows that are closed already. A quit by the last window's X says
// nothing before that window has gone, and a window closed at a quit looks like one its user closed. Pure functions;
// the notes themselves: modules/window-closing.ts. Guards: test/unit/closed-windows.unit.ts, test/quit/run.mjs.

import type { WvWindowStoreEntry } from "./windows";

/** A window's entry, noted as it closed. `had`: the items in the main windows then. */
export interface WvClosedNote { t: number; entry: WvWindowStoreEntry; parkedGroupIds?: string[]; had?: unknown[] }
interface StoreParts { windows: WvWindowStoreEntry[]; [part: string]: unknown }

/** Closed this long before the quit at most: a part of it. */
export const WV_CLOSED_SERIES_MS = 20000;

/** The items of a windows.json entry: a window is recognised by them. */
export function wvStoreEntryItems(en: WvWindowStoreEntry): number[] {
    const has = (x: number | undefined): x is number => x != null;
    if (en.kind === "main-dev" || en.kind === "main-anchor") return (en.tabs || []).map((t) => t.data && t.data.itemID).filter(has);
    if (en.kind === "reader") return [en.nativeItemID, ...(en.extras || []).map((x) => x.itemID)].filter(has);
    return (en.tabs || []).map((x) => x.itemID).filter(has);
}

/** The notes a quit at `now` takes back into the open windows `live`. A main window's only when none is open any more
 *  (`mainOpen`): one closed 5 s before File > Quit was closed for good. A reader window's while no open window has one
 *  of its documents; with no main window left, only one opened there since counts: that is where it went. */
export function wvClosedBack(notes: WvClosedNote[], now: number, live: WvWindowStoreEntry[], mainOpen: boolean): WvClosedNote[] {
    const open = new Set(live.flatMap(wvStoreEntryItems));
    return notes.filter((n) => now - n.t <= WV_CLOSED_SERIES_MS
        && (n.entry.kind === "main-dev" ? !mainOpen : !wvStoreEntryItems(n.entry).some((i) => open.has(i) && (mainOpen || !(n.had || []).includes(i)))));
}

/** `doc`, written while no main window is open, with the main window's part of `from`: the note of the last one that
 *  closed, or the document before. A note without tabs says that it had none. */
export function wvMainPartFrom(doc: StoreParts, from: StoreParts): void {
    for (const k of Object.keys(doc)) if (k.startsWith("anchor")) delete doc[k];   // another window's, one put away
    for (const k of Object.keys(from)) if (k.startsWith("anchor")) doc[k] = from[k];
    if (!doc.windows.some((g) => g.kind === "main-anchor")) doc.windows.unshift(...(from.windows || []).filter((g) => g && g.kind === "main-anchor"));
}

/** The notes without that of a window opened again, known by its documents. */
export function wvClosedForget(notes: WvClosedNote[], docs: number[]): WvClosedNote[] {
    const key = (l: number[]) => l.map(Number).sort((a, b) => a - b).join();
    const gone = key(docs), at = notes.map((n) => key(wvStoreEntryItems(n.entry))).lastIndexOf(gone);
    return notes.filter((_n, i) => i !== at);
}
