// Zotero 10: the right-clicked row, silently selected for a menu command, is given back when the user leaves Zotero.
//
// Only a click or a key in the main window gave it back (modules/pane.ts settle). Someone who ended the command and went
// to the browser saved the page into the right-clicked collection, while Zotero showed another one as selected: Zotero's
// connector reads the tree's focused row (server_connector.js getSaveTarget). Guard: test/collection-left.spec.js,
// test/unit/coll-left.unit.ts.

import { wvClearTimeout, wvTimeout } from "./timers";

/** Between two looks, in ms. Two in a row must be clear: a dialog that closes is gone a moment before its command goes on. */
export const WV_LEFT_TICK_MS = 300;
/** A command is given this long, in ms, to read its row. */
export const WV_LEFT_READ_MS = 1000;

/** The commands that read the selection again later, with a dialog of theirs in between or before: Delete after its
 *  question (another collection would go), the bibliography before its own. Theirs is waited for, however late it opens. */
const ASKS = new Set(["deleteCollection", "deleteCollectionAndItems", "createBibCollection"]);

/** A command under way on a row that is not the one shown as selected. */
export interface WvLeftCommand { acted?: boolean; actedAt?: number; asks?: boolean; asked?: boolean }

interface WvLeftHost {
    /** The command whose row is still selected, or null. */
    now(): WvLeftCommand | null;
    /** No window of Zotero's is in front. */
    away(): boolean;
    /** The main window of this tree is in front: leaving it is heard. */
    home(): boolean;
    /** A dialog of Zotero's is open. */
    dialog(): boolean;
    /** Give the selection back; may refuse (a name is being typed). */
    give(): void;
}

/** The menu item `id` was chosen for `c`. */
export function wvLeftActed(c: WvLeftCommand, id: string): void {
    c.acted = true;
    c.actedAt = Date.now();
    c.asks = ASKS.has(id);
    c.asked = false;
}

/** `look()` at the command and whenever the window stops being the one in front; `stop()` at the teardown. */
export function wvCollLeft(h: WvLeftHost) {
    let timer: unknown = null, clear = 0;
    const stop = () => { wvClearTimeout(timer); timer = null; clear = 0; };
    const again = () => { timer = wvTimeout(tick, WV_LEFT_TICK_MS); };
    const tick = () => {
        timer = null;
        const c = h.now();
        if (!c || !c.acted) return stop();
        if (h.dialog()) { c.asked = true; clear = 0; return again(); }
        if (!h.away()) {
            if (h.home()) return stop();   // its next "deactivate" looks again
            clear = 0; return again();   // another window of Zotero's, a reader's: leaving that one is not heard here
        }
        if ((c.asks && !c.asked) || Date.now() - (c.actedAt || 0) < WV_LEFT_READ_MS) { clear = 0; return again(); }
        if (++clear < 2) return again();
        clear = 0;
        h.give();
        if (h.now()) again();
    };
    return { look: () => { if (timer === null) again(); }, stop };
}

/** Zotero has no window in front. */
export function wvNobodyInFront(): boolean {
    return !Services.focus.activeWindow;
}

/** A dialog of Zotero's is open: one a window waits for, or a question asked for no window (Delete's). */
export function wvDialogOpen(): boolean {
    for (const w of Services.wm.getEnumerator(null) as Iterable<Window>) {
        if (w.closed) continue;
        if (w.location.href === "chrome://global/content/commonDialog.xhtml" || w.windowUtils.isInModalState()) return true;
    }
    return false;
}
