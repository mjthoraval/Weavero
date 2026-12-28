// Module: the one wait after a failed build of the reference index (lib/index-wait.ts), kept by refs.ts _wvRefsIndexEnsure,
// which answers null meanwhile. Ended by a file added (refs.ts _wvRefsOnItems), by the user's own Look Up, Refresh or Ask Again
// (wvRefsIndexPressed) and by a PDF opened in a tab (refs-reading.ts wvRefsLibrary).

import { WvIndexWait } from "../lib/index-wait";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout } from "../lib/timers";

export const wvRefsIndexWait = new WvIndexWait();

/** The user asks: whatever failed before, the index is built at the next ask. */
export function wvRefsIndexPressed(): void { wvRefsIndexWait.end(Date.now()); }

/** What Cited By's pass leaves after the wait, in ms: the user who selects the paper again asks first. */
const PASS_AFTER_MS = 5000;

/** In how many ms Cited By's pass, which found no index, asks again. */
export function wvRefsIndexPassIn(): number {
    const left = wvRefsIndexWait.left(Date.now());
    return left ? left + PASS_AFTER_MS : 2000;
}

/** The index is built. After a failure, whoever asked for it: what waited is drawn, in a task of its own -- a References section
 *  that says the library could not be read (Zotero draws it no more, even when its paper is selected again), the readers' marks,
 *  Cited By -- and the library's changes are taken. */
export function wvRefsIndexBuilt(): void {
    const late = wvRefsIndexWait.failing;
    wvRefsIndexWait.built();
    if (!late) return;
    wvTimeout(() => {
        const lp = wvLivePlugin() as unknown as { _wvRefsRefreshAll(): Promise<void>; _wvCbSecRefreshAll(): void; _wvCbScheduleTargeted(ms: number): void } | null;
        if (!lp) return;
        lp._wvRefsRefreshAll().catch((e) => Zotero.logError(e as Error));
        lp._wvCbSecRefreshAll();
        lp._wvCbScheduleTargeted(1000);
    }, 0);
}

/** Items were added: a file among them ends the wait. */
export function wvRefsIndexFiles(event: string, ids: readonly unknown[]): void {
    if (event !== "add" || !wvRefsIndexWait.failing) return;
    if (ids.some((id) => { const it = Zotero.Items.get(Number(id)); return !!it && it.isFileAttachment(); })) wvRefsIndexPressed();
}
