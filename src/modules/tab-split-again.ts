// Module: split view -- the splits a window kept while Weavero was reloaded, updated or off.

/** What this file reads of a split (tab-split.ts WvTabSplit). */
type Kept = { picker?: unknown; dock?: unknown };

/** The methods of tab-split.ts it calls. */
export interface WvTabSplitsHost {
    _wvTabSplits(win: Window): Kept[];
    _wvTabSplitTakePins(win: Window, s: Kept): void;
    _wvTabSplitAdjoin(win: Window, s: Kept): void;
}

/** Splits this window kept across a reload or a re-enable: their pinned sides, given
 *  back by the previous instance's destroy, leave the pins again, and go back beside
 *  their partner: left at the front, My Library drew the other side there, away from its
 *  place in the strip, at every update (2026-12-26, test/zz-reload-note-window.spec.js).
 *  Not a lock's: it moves no tab. */
export function wvTabSplitsAgain(P: WvTabSplitsHost, win: Window): void {
    for (const s of P._wvTabSplits(win)) {
        P._wvTabSplitTakePins(win, s);
        if (!s.picker && !s.dock) P._wvTabSplitAdjoin(win, s);
    }
}
