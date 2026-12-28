// The Tags column's order and the automatic tags: each main window shows their count or not (modules/pane.ts
// _wvTagsAutoFor), and the column sorts by what it shows.

import { wvTimeout } from "./timers";
import { wvMainWins } from "./windows";

let sortsNow: boolean | undefined;

/** `win`'s items list drawn again after its automatic-tag count came or went; sorted on the Tags column, put in the
 *  order of what it shows now. */
export function wvTagsAutoRedraw(win: _ZoteroTypes.MainWindow): void {
    try {
        sortsNow = undefined;
        const iv = win.ZoteroPane && win.ZoteroPane.itemsView;
        if (!iv || !iv.tree) return;
        if (iv.tree.invalidate) iv.tree.invalidate();
        if (/(^|[-_])weaveroTags$/.test(String(iv.getSortField()))) {
            Promise.resolve(iv.sort()).catch((e: unknown) => Zotero.logError(e as Error));
        }
    } catch (e) { Zotero.logError(e as Error); }
}

/** Whether the column's order counts the automatic tags: while a main window shows them (`shown`). Zotero asks a
 *  column's value without saying for which window, at each comparison of a sort: read once a task. So a window that hides
 *  them, beside one that shows them, sorts by the total too. */
export function wvTagsAutoSorts(shown: (win: unknown) => boolean): boolean {
    if (sortsNow === undefined) {
        sortsNow = wvMainWins().some((w) => shown(w));
        wvTimeout(() => { sortsNow = undefined; }, 0);
    }
    return !!sortsNow;
}
