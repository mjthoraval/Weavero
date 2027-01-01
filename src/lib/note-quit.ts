// A quit waits for a researcher's note still being saved (people-notetwice.ts).
//
// Zotero closes its database at a quit without the saves still in line, its own editor's too. Before that it calls its shutdown
// listeners and waits for them all (zotero.js shutdown): ours ends with our last save, or after WV_NOTE_QUIT_MS. lib/store.ts
// waits for Weavero's files in a later phase, the database closing by then. One listener for Zotero's run, as for the keys
// (service-keys.ts _wvKeysStart): Zotero has no way to take one off, so it is emptied when Weavero ends.
// Real quits: test/quit/run.mjs --note.

import { wvLivePlugin } from "./live";
import { wvSleep } from "./timers";

/** The longest a quit waits for these saves, as for Weavero's own files. */
export const WV_NOTE_QUIT_MS = 10000;
/** The longest it waits for Weavero's own end, no save being under way. */
const END_MS = 2000;

interface QuitZotero { _wvNotesSaved?: () => Promise<unknown>; addShutdownListener(f: () => Promise<unknown>): void; debug(s: string): void }
const zot = () => Zotero as unknown as QuitZotero;

/** The saves under way: a list of its own, for Weavero ends before the database closes. */
const unwritten = new Set<Promise<unknown>>();
/** Weavero has ended; the quit has waited, and waits no more. */
let ended = false, over = false;

async function waits(): Promise<void> {
    const t0 = Date.now(), most = () => (unwritten.size ? WV_NOTE_QUIT_MS : END_MS) - (Date.now() - t0);
    // Weavero's own end is one more of these listeners and comes in its turn: a page of ours still open asks for its last save then.
    while (unwritten.size || !ended) {
        if (most() <= 0) break;
        await Promise.race([unwritten.size ? Promise.all(Array.from(unwritten)) : wvSleep(20), wvSleep(Math.max(1, most()))]);
        // One that follows another, or that the same end asks for a moment later.
        if (!unwritten.size && ended) await wvSleep(20);
    }
    if (unwritten.size) zot().debug("[Weavero] quit: gave up waiting for a note's save");
    over = true;
}

/** A save of ours is under way, until `wvNoteQuitDone`. It never rejects. */
export function wvNoteQuitHold(save: Promise<unknown>): void { unwritten.add(save); }
export function wvNoteQuitDone(save: Promise<unknown>): void { unwritten.delete(save); }

/** Whether a save refused is to be tried again: Weavero runs, or Zotero is ending and waits for it still. */
export const wvNoteQuitGoing = (): boolean => !!wvLivePlugin() || (Services.startup.shuttingDown && !over);
/** The quit has waited: nothing of ours goes on. */
export const wvNoteQuitOver = (): boolean => over;

export function wvNoteQuitWire(): void {
    const z = zot(), first = !z._wvNotesSaved;
    ended = false;
    if (z._wvNotesSaved === waits) return;
    z._wvNotesSaved = waits;
    if (first) z.addShutdownListener(() => (z._wvNotesSaved ? z._wvNotesSaved() : Promise.resolve()));
}
/** Weavero ends: nothing of it is kept there once its last save is over. */
export function wvNoteQuitUnwire(): void {
    const z = zot(), off = () => { if (z._wvNotesSaved === waits && !Services.startup.shuttingDown) z._wvNotesSaved = () => Promise.resolve(); };
    ended = true;
    if (unwritten.size) void Promise.all(Array.from(unwritten)).then(off);   // ignored: none of them rejects, each ends in its own `then`
    else off();
}
