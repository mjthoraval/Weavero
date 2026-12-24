/**
 * One notification for a batch of Zotero plugin-API registrations.
 *
 * Zotero's plugin API (xpcom/pluginAPI/pluginAPIBase.mjs, Zotero 7-11) sends a notification for EACH call:
 * `register()` and `unregister()` both end in `this._refresh()`, which triggers `refresh` on the manager's type.
 * For the items-tree columns (`ItemTreeManager._columnManager`, type `itemtree`) every one of them makes EVERY
 * items tree reset its columns and refresh its rows (itemTree.jsx notify: `_resetColumns()` +
 * `refreshAndMaintainSelection()`); for the item-pane sections (`ItemPaneManager._sectionManager`, type
 * `itempane`) every item pane re-renders. Weavero registers eight columns and several sections: a plugin reload
 * on MJT's Zotero (42,538 items, two library views) ran 16 `itemtree` refreshes x 2 views = 32 full refreshes of
 * the library, 0.6-3 s of frozen main thread each, ~60 s in all (2026-12-07; guard
 * test/zz-reload-refresh-storm.spec.js).
 *
 * `wvPluginApiBatch(fn)` runs `fn` SYNCHRONOUSLY with each manager's argument-less `_refresh` held, then sends
 * one `_refresh` per manager that was asked for one. A `_refresh` with ids or data (the info rows' per-row
 * refresh) goes through at once. Zotero's own observers see one notification where they saw one per call; the
 * manager's update id moves once. The hold is an own property on the manager instance, given back in the
 * `finally` before `fn`'s caller sees the result -- nothing of Weavero stays on Zotero's objects. A Zotero
 * without these managers (or a future one that renames them) runs `fn` plainly: the per-call notifications
 * come back, nothing breaks.
 *
 * `keep: false` (Weavero's end, index.ts destroy): the picks of the user during that refresh are not followed
 * (select-keep.ts): a plugin that is off listens to nothing and moves no selection.
 *
 * Only for synchronous work: a registration after an `await` inside `fn` happens after the give-back and sends
 * its own notification.
 */

import { wvKeepUserSelection } from "./select-keep";

interface WvApiManager {
    _refresh?: (ids?: unknown[], extraData?: Record<string, unknown>) => unknown;
}

/** The plugin-API managers whose notifications refresh a whole tree or pane. */
function wvApiManagers(): WvApiManager[] {
    const out: WvApiManager[] = [];
    try {
        const Z = Zotero as unknown as {
            ItemTreeManager?: { _columnManager?: WvApiManager };
            ItemPaneManager?: { _sectionManager?: WvApiManager };
        };
        const cols = Z.ItemTreeManager && Z.ItemTreeManager._columnManager;
        const secs = Z.ItemPaneManager && Z.ItemPaneManager._sectionManager;
        for (const m of [cols, secs]) {
            if (m && typeof m._refresh === "function") out.push(m);
        }
    }
    catch (e) {}
    return out;
}

function wvColumnManager(): WvApiManager | null {
    try { return (Zotero as unknown as { ItemTreeManager?: { _columnManager?: WvApiManager } }).ItemTreeManager?._columnManager || null; }
    catch (e) { return null; }
}

let wvBatchDepth = 0;

export function wvPluginApiBatch<T>(fn: () => T, opts?: { keep?: boolean }): T {
    // Nested: the outer batch holds the managers already and sends their notification at its end.
    if (wvBatchDepth > 0) return fn();
    const held: { m: WvApiManager; own: boolean; was: WvApiManager["_refresh"]; asked: boolean; columns: boolean }[] = [];
    for (const m of wvApiManagers()) {
        const rec = { m, own: Object.prototype.hasOwnProperty.call(m, "_refresh"), was: m._refresh, asked: false, columns: m === wvColumnManager() };
        held.push(rec);
        try {
            m._refresh = function (this: WvApiManager, ids?: unknown[], extraData?: Record<string, unknown>) {
                if ((ids && ids.length) || (extraData && Object.keys(extraData).length)) {
                    return (rec.was as NonNullable<WvApiManager["_refresh"]>).call(m, ids, extraData);
                }
                rec.asked = true;
                return Promise.resolve();
            };
        }
        catch (e) {}
    }
    wvBatchDepth++;
    try {
        return fn();
    }
    finally {
        wvBatchDepth--;
        for (const rec of held) {
            // Give the native back: delete when it was the prototype's (Zotero's case), else restore the own one.
            try {
                if (rec.own) rec.m._refresh = rec.was;
                else delete rec.m._refresh;
            }
            catch (e) {}
            if (rec.asked) {
                try {
                    const done = Promise.resolve(rec.m._refresh && rec.m._refresh());
                    done.catch(() => {});
                    // The columns' notification refreshes the items lists: a row picked meanwhile stays picked.
                    if (rec.columns && !(opts && opts.keep === false)) wvKeepUserSelection(done).catch(() => {});
                }
                catch (e) {}
            }
        }
    }
}

/** The managers a batch would hold (for the suite: a Zotero where this list is empty runs batches plainly). */
export function wvPluginApiBatchManagers(): number {
    return wvApiManagers().length;
}
