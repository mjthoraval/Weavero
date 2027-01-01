// A web page left in a split view, opened again: after a restart, or its tab loaded again.
//
// Zotero gives the reader the split together with the page, and the reader makes both halves at once. The second asks the first for
// its page (reader.js _createView, snapshot-view.ts getData: `this._iframeDocument.head`), which is there only once the first is
// drawn: the reader's start ended on that error, half made, and its tab stayed at "Loading..." for good (Zotero 10.0.11 and 11.0).
// A PDF and an EPUB hand over what they were given, and open well. So a web page is opened whole, and split once it is there, as
// from the View menu. Guard: test/split-restore-pane.spec.js.

import { wvReaderGone } from "./tab-load";
import { wvNativeWindows } from "./windows";

interface Split { splitType?: string | null; splitSize?: string }
interface OpenOptions { secondViewState?: Split | null; openInWindow?: boolean }
interface TabsWin { Zotero_Tabs?: { _tabs?: { id: string }[]; setTabData?(id: string, data: object): void } }
interface SplitReader {
    tabID?: string | null;
    _initPromise?: Promise<void>;
    _internalReader?: {
        splitType?: string | null; _primaryView?: { initializedPromise?: Promise<void> };
        setSplitViewSize(size: string): void; toggleVerticalSplit(on: boolean): void; toggleHorizontalSplit(on: boolean): void;
    };
}
type Open = (this: unknown, itemID: number, location?: unknown, opts?: OpenOptions, ...rest: unknown[]) => Promise<unknown>;

/** Every HTML file is one to the reader, one added from the disk too. Asked before Zotero's open has waited for the library's items:
 *  Items.get throws until then. */
async function isWebPage(itemID: number): Promise<boolean> {
    const at = Zotero.Items.getLibraryAndKeyFromID(itemID) as { libraryID: number } | false;
    if (!at) return false;
    await (Zotero.Libraries.get(at.libraryID) as unknown as { waitForDataLoad(type: string): Promise<void> }).waitForDataLoad("item");
    const item = Zotero.Items.get(itemID);
    return !!item && item.attachmentReaderType === "snapshot";
}

async function splitNow(r: SplitReader, split: Split): Promise<void> {
    await r._initPromise;
    if (wvReaderGone(r)) return;   // a second one, taken out of a tab whose reader stays
    // A reader without a split has just said so to its tab, and the second half says otherwise only once it moves: kept for the next start.
    for (const w of Zotero.getMainWindows() as unknown as TabsWin[]) {
        if (r.tabID && w.Zotero_Tabs?._tabs?.some((t) => t.id === r.tabID)) w.Zotero_Tabs.setTabData?.(r.tabID, { secondViewState: split });
    }
    await r._internalReader?._primaryView?.initializedPromise;
    const ir = wvReaderGone(r) ? null : r._internalReader;
    if (!ir || ir.splitType) return;
    if (split.splitSize) ir.setSplitViewSize(split.splitSize);
    if (split.splitType === "horizontal") ir.toggleHorizontalSplit(true);
    else ir.toggleVerticalSplit(true);
}

/** Zotero.Reader.open, a web page's split given after its page. Zotero 11 opens a window of its own with the split in its tab's
 *  data: that tab's load comes here. */
export function wvOpenSplitAfter(open: Open): Open {
    return async function (this: unknown, itemID, location, opts, ...rest) {
        const split = opts?.secondViewState;
        if (!split?.splitType || (opts?.openInWindow && wvNativeWindows()) || !(await isWebPage(itemID))) return open.call(this, itemID, location, opts, ...rest);
        const had = new Set((Zotero.Reader as unknown as { _readers?: unknown[] })._readers || []);
        const r = await open.call(this, itemID, location, { ...opts, secondViewState: undefined }, ...rest);
        // One already open keeps the halves it has, as in Zotero.
        if (r && !had.has(r)) splitNow(r as SplitReader, split).catch((e: unknown) => Zotero.debug("[Weavero] a web page's split not given back: " + (e instanceof Error ? e.message : "?")));
        return r;
    };
}
