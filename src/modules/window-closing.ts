// Zotero 10: a main window's tabs, place and view, noted as it closes (28 Dec 2026).
//
// Ended by its last window's X, Zotero lists no main window any more when it says that it quits: what was written then
// was the last document, which closing or opening tabs does not save, and closed tabs came back at the next start. So
// each main window is noted as it closes, once: at its own unload, or in Weavero's teardown when that comes first (Zotero
// 10 calls it at the close, after an await: plugins.js onCloseWindow; it takes the listener off). The last one's note is the main window's part (`_wvWindowStoreGone`, read
// by tabs.ts _wvWindowStoreWrite), another's goes to those a quit within 20 s takes back (lib/closed-windows.ts).
// Zotero 11 keeps its windows itself. Guards: test/quit/run.mjs (real quits), test/window-store-start.spec.js.

import { wvStoreEntryItems } from "../lib/closed-windows";
import { wvListen } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvRestoreRunning } from "../lib/tab-session";
import { wvMainWins, wvTabsToCome, wvWindowDocs, wvWindowLeaving, type WvWindowStoreDoc, type WvWindowStoreEntry, type WvWindowStoreHold } from "../lib/windows";
import { wvRcOnManagedMainUnload, wvRcPlain } from "./recently-closed";

type ClosingWin = Window & { _wvClosingNoted?: boolean; _wvSavedParkClose?: boolean; _wvNoClosedPush?: boolean; _wvSpawned?: boolean; _wvDevComing?: WvWindowStoreEntry; _wvDevInitDone?: boolean; _wvWindowId?: WvWindowStoreEntry["wvWinId"] };
interface Host extends WvWindowStoreHold {
    _wvWireTag(): string;
    _wvWindowStoreFrozen?: boolean;
    _wvClosedInSeries?: unknown[];
    _wvWindowStoreTaken(): boolean;
    _wvWindowStoreMainEntry(w: Window, kind: string): WvWindowStoreEntry | null;
    _wvWindowStoreBuildDoc(windows: WvWindowStoreEntry[], w?: Window): WvWindowStoreDoc;
    _wvWindowStoreNoteClosingWindow(entry: WvWindowStoreEntry): void;
}
const host = (o: unknown): Host => o as Host;

class _WindowClosingMixin {
    /** Capture: before Zotero's own unload listener, which closes the tabs (standalone.js onUnload, ZoteroPane.destroy).
     *  Its own document's unload only: that of each frame in it comes here too, a reader's first page among them
     *  (about:blank), and a listener for one event was used up by it. */
    _wvWindowClosingWire(win: Window): void {
        wvListen(win, "wv-window-closing", "unload", (e: Event) => {
            try {
                if (e.target !== win.document) return;
                const lp: unknown = wvLivePlugin();
                if (lp) (lp as _WindowClosingMixin)._wvWindowClosing(win);
            }
            catch (err) { Zotero.logError(err as Error); }
        }, true, host(this)._wvWireTag());
    }

    _wvWindowClosing(win: Window): void {
        const p = host(this), w = win as ClosingWin;
        if (w._wvClosingNoted) return;
        w._wvClosingNoted = true;
        // Saved and closed: a quit must not open it beside its own record (2026-07-27).
        if (w._wvSavedParkClose) return;
        // Not filled yet, the main window: what the file has of it is right. One that Weavero opened, or that a session is
        // put into: what comes into it (`_wvDevComing`).
        const filling = wvRestoreRunning(win) || wvTabsToCome(win) || !!(w._wvSpawned && !w._wvDevInitDone);
        // Recently Closed (it skips quits, moves and parks): closed while others stay open, the first window too, once its
        // tabs are there.
        if (w._wvSpawned || !filling) wvRcOnManagedMainUnload(win);
        // Its documents went to another window or session.
        if (w._wvNoClosedPush || p._wvWindowStoreFrozen) return;
        if (!p._wvWindowStoreTaken() || (filling && !w._wvSpawned && !w._wvDevComing)) return;
        // The last to go: one closed whose unload has not come yet is still listed, and will be noted itself.
        const last = !wvMainWins().some((x) => x !== win && !wvWindowLeaving(x)), kind = last ? "main-anchor" : "main-dev";
        const coming = filling ? w._wvDevComing : null;
        const got = coming ? { ...coming, kind, wvWinId: w._wvWindowId != null ? w._wvWindowId : coming.wvWinId } : p._wvWindowStoreMainEntry(win, kind);
        const entry = got && (got.tabs || []).length > 1 ? wvRcPlain(got) : null;   // a copy: the window's own lists keep it alive
        if (last) p._wvWindowStoreGone = wvRcPlain(p._wvWindowStoreBuildDoc(entry ? [entry] : [], win));
        else if (entry) p._wvWindowStoreNoteClosingWindow(entry);
    }

    /** The items in the main windows as a window closes, the last one's too when it closed just before. */
    _wvWindowClosingHad(): unknown[] {
        const gone = host(this)._wvWindowStoreGone;
        return [...wvMainWins().flatMap((w) => [...wvWindowDocs(w)]), ...((gone && gone.windows) || []).flatMap(wvStoreEntryItems)];
    }

    /** Another session is opened: what closed before belongs to the one left. */
    _wvWindowClosingForget(): void {
        const p = host(this);
        p._wvClosedInSeries = [];
        p._wvWindowStoreGone = null;
    }
}

const _windowClosingDescriptors = Object.getOwnPropertyDescriptors(_WindowClosingMixin.prototype);
delete (_windowClosingDescriptors as { constructor?: unknown }).constructor;
export const windowClosingMethods = _windowClosingDescriptors;
