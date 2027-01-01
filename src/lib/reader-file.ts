// A file on its way into one of Zotero's readers: what to do when the reader does not show its kind, or when it is not
// on this computer. Zotero.Reader.open looks at neither (its callers do: zoteroPane.js viewAttachment); a reader
// window's own tabs (modules/reader.ts) and Open In (modules/pane.ts) open readers themselves. And the way back of a
// reader window's tab whose document did not open. Guard: test/reader-window-open-kinds.spec.js.

import { wvLivePlugin } from "./live";
import { wvWithMainWindow } from "./windows";

type Reader = { uninit(): void };
/** A reader window's tab, the fields used here. */
type StripTab = { reader: Reader | null; browser: Element | null; _popupset?: Element | null; lazy?: boolean };

/** Zotero's own opening of a file, not waited for (its messages are modal). */
function viewAsZotero(id: number): void {
    const view = (w: Window) => {
        const zp = (w as unknown as { ZoteroPane: { viewAttachment(i: number): Promise<unknown> } }).ZoteroPane;
        zp.viewAttachment(id).catch((e: Error) => Zotero.logError(e));
    };
    const main = Zotero.getMainWindow();
    if (main) view(main); else wvWithMainWindow(view);
}

/** Whether Zotero's reader shows `att`; a file it does not (Word, a picture) is given to Zotero's own opening, as a
 *  double click does. */
export function wvReaderShows(att: { id: number }): boolean {
    if ((att as { attachmentReaderType?: string | null }).attachmentReaderType) return true;
    viewAsZotero(att.id);
    return false;
}

/** `att`'s file on the disk: there, or fetched (refs.ts _wvRefsEnsureFile). When it cannot be had Zotero says so: its
 *  alert of the failed fetch, else the message of its own opening. */
export async function wvReaderFileReady(att: { id: number }): Promise<boolean> {
    const said = { alert: false };
    const lp = wvLivePlugin() as { _wvRefsEnsureFile(a: unknown, s: { alert: boolean }): Promise<boolean> } | null;
    if (!lp || await lp._wvRefsEnsureFile(att, said)) return true;
    if (!said.alert) viewAsZotero(att.id);
    return false;
}

/** `tab` of the reader window `win`, whose reader `inst` could not open its document, is a lazy tab again: the next
 *  switch to it tries again. False when it was closed, or moved, meanwhile. */
export function wvStripTabUnload(win: { _wvWT?: { tabs: unknown[] } }, tab: StripTab, inst: Reader): boolean {
    const st = win._wvWT;
    if (!st || !st.tabs.includes(tab) || tab.reader !== inst) return false;
    const rs = (Zotero.Reader as unknown as { _readers: unknown[] })._readers, i = rs.indexOf(inst);
    if (i >= 0) rs.splice(i, 1);
    try { inst.uninit(); } catch (e) { Zotero.logError(e as Error); }
    for (const el of [tab.browser, tab._popupset]) if (el) el.remove();
    tab.reader = tab.browser = tab._popupset = null;
    tab.lazy = true;
    return true;
}
