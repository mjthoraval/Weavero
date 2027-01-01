// The current place in the reader's Outline, a PDF, a book or a web page split in two (reader-panels.ts _wvOutlineSpy*): what is kept on the
// reader for each half, let go of when the second one closes, and the look at a book in pages.

import { wvLivePlugin } from "./live";

/** What the choice of a half reads of a reader (_wvHalf). */
export interface WvHalfReader {
    _type?: string; _iframeWindow?: Window; _wvSpyRangeCache?: Map<string, WvSpyPlace>; _wvSpyRangeCache2?: { view: unknown; map: Map<string, WvSpyPlace> } | null;
    _wvOlSpySecsMO?: MutationObserver; _wvOlSpyBodyMO?: MutationObserver; _wvOlSpyBodyEl?: Element; _wvOlSpySecsEl?: Element | null; _wvOlSpyKick?: () => void; _wvOlSpyPagedPoll?: number;
    /** A one-shot mode is waiting: told of a split that closed (_wvArmBegin). */ _wvArmClosed?: (() => void) | null;
    _internalReader?: { _primaryView?: unknown; _secondaryView?: unknown; _lastView?: unknown;
        _state?: { primary?: boolean; readingModeLoading?: boolean; primaryReadingModeEnabled?: boolean; secondaryReadingModeEnabled?: boolean } };
}

/** An entry's place measured in a page, or when it was last not found there. */
export type WvSpyPlace = Range & { _wvMissAt?: number };

/** The second half is closed: the reader keeps nothing of its page (its places, the stamps of its windows, the page of a book
 *  that is watched), which stayed in memory until the tab was closed (2026-12-31). Its listeners went with its windows. */
export function wvSpyLetGo(reader: WvHalfReader): void {
    delete reader._wvSpyRangeCache2;
    for (const k of ["win2", "rm2"]) for (const p of ["Handler", "Plugin", "Target"]) delete (reader as Record<string, unknown>)["_wvOlSpy" + p + "_" + k];
    // Compared, never asked: the page of the closed half can be gone, and any question to it throws ("can't access dead object").
    const one = reader._internalReader?._primaryView as { _iframeWindow?: Window } | null | undefined, body = reader._wvOlSpyBodyEl;
    if (!body || body === one?._iframeWindow?.document?.body) return;   // the first half's: still watched
    for (const mo of [reader._wvOlSpyBodyMO, reader._wvOlSpySecsMO]) try { mo?.disconnect(); } catch (_) {}   // ignored: gone with its page
    for (const k of ["_wvOlSpyBodyMO", "_wvOlSpySecsMO", "_wvOlSpyBodyEl", "_wvOlSpySecsEl", "_wvOlSpyKick"] as const) delete reader[k];
}

/** Some jumps in a book in pages change neither the offset style nor the watched tree (a direct chapter switch at offset 0:
 *  0 -> 33 and 33 -> 6 measured, 2026-09-24), and native TOC clicks / Back use that path. A cheap probe of (chapter, offset)
 *  every 500 ms, paginated only, catches them all. The timer lives on the sidebar window and dies with the reader. Apart from
 *  the wiring: a function made there keeps the page it was made for, a closed half's too. */
export function wvSpyPagedPoll(reader: WvHalfReader, idoc: Document): void {
    const sw = idoc.defaultView;
    if (!sw || reader._wvOlSpyPagedPoll) return;
    let last = "";
    reader._wvOlSpyPagedPoll = sw.setInterval(() => {
        try {
            const lp = wvLivePlugin(), pv = lp && reader._internalReader && lp._wvHalf(reader).view;
            if (!pv) return;
            if (!lp._wvEpubPaginated(pv)) { last = ""; return; }
            const fl = (pv.wrappedJSObject || pv).flow;
            const sc = pv._iframeWindow.document.querySelector("body > .sections");
            const sig = (fl && fl.currentSectionIndex) + "|" + (sc ? sc.getAttribute("style") : "");
            if (sig !== last) { last = sig; reader._wvOlSpyKick?.(); }
        } catch (_) {}   // ignored: a page on its way out; asked again in 500 ms
    }, 500);
}
