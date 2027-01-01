// After an Add or a move: the Researchers page's "in your libraries" answers redone once the References index holds the paper (its notifier
// flushes 400 ms after the save). Guard: test/people-addmany.spec.js.

import { wvLivePlugin } from "../lib/live";
import { wvSleep } from "../lib/timers";
import { wvMainWins } from "../lib/windows";

interface WvMkHost {
    _wvDestroyed?: boolean;
    _wvRefsIndexEnsure?(): Promise<{ items: Map<number, unknown> } | null>;
    _wvPeopleViewOf?(win: Window): { works: Map<string, unknown> } | null;
    _wvPeopleRenderAll?(): void;
}

/** The papers waited for, each with the looks left. */
const wait = new Map<number, number>();

/** Paper `itemID` (0: none in particular) is waited for; one deleted meanwhile is not. One wait for all of them, and one drawing for those
 *  that came into the index together: a wait for each drew the page thirty times in a row while fifty were added, 1.4 s in one piece
 *  (2026-12-31). */
export function wvAmMarksSoon(itemID: number): void {
    const waiting = wait.size > 0;
    wait.set(itemID || 0, 30);
    if (!waiting) marksRun().catch((e: unknown) => Zotero.logError(e as Error));
}

async function marksRun(): Promise<void> {
    try {
        while (wait.size) {
            await wvSleep(200);
            const lp = wvLivePlugin() as WvMkHost | null;
            if (!lp || lp._wvDestroyed) return;
            const ix = typeof lp._wvRefsIndexEnsure === "function" ? await lp._wvRefsIndexEnsure() : null;
            let draw = false;
            for (const [id, left] of Array.from(wait)) {
                const there = !ix || !id || !!(ix.items && ix.items.has(id));
                const gone = !there && Zotero.Items.exists?.(id) === false;
                if (!there && !gone && left > 1) { wait.set(id, left - 1); continue; }
                wait.delete(id);
                if (!gone) draw = true;
            }
            if (!draw) continue;
            for (const w of wvMainWins() as Window[]) {
                const v = typeof lp._wvPeopleViewOf === "function" ? lp._wvPeopleViewOf(w) : null;
                if (v && v.works) v.works.clear();
            }
            if (typeof lp._wvPeopleRenderAll === "function") lp._wvPeopleRenderAll();
        }
    }
    finally { wait.clear(); }
}
