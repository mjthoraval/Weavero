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
 * One refresh of the lists at a time. While one runs, the row selected is not the user's: the rows are built anew with
 * every parent closed, so a child's row is its parent's, until the selection is put back. A second refresh asked for in
 * between notes THAT row as the selection and keeps it. An update of Weavero asks for one at the old build's end and one
 * at the new build's start; on a slow machine they met: another item was selected afterwards, and a child note being
 * typed lost the keyboard (noteupd147, 2026-12-26; guard test/zz-reload-note-child.spec.js). So a batch waits for the
 * refresh under way (`_wvRefreshing` on Zotero's column manager, seen by the next build, gone when it settles; a list
 * that says it is busy, for an older build's), at most WAIT_MS. Weavero's end waits for nothing.
 *
 * A refresh is over when Zotero has GIVEN the notification to every list, not when `_refresh()` settles: while something
 * is written to the database, Zotero.Notifier.trigger() only queues it and returns; the lists hear of it after the write.
 * A child note saved during the update (the save comes 1 s after the last key) lost the keyboard that way, in 19 of 40
 * updates (noteupd147, 2026-12-26; same guard). See wvRefreshGiven.
 *
 * Only for synchronous work: a registration after an `await` inside `fn` happens after the give-back and sends
 * its own notification.
 */

import { wvKeepTypedNote } from "./note-pane-keep";
import { wvLivePlugin } from "./live";
import { wvKeepUserSelection, wvListsRefreshing } from "./select-keep";
import { wvClearTimeout, wvSleep, wvTimeout } from "./timers";

interface WvApiManager {
    _refresh?: (ids?: unknown[], extraData?: Record<string, unknown>) => unknown;
    /** Weavero's: the columns' refresh under way; it does not reject. */
    _wvRefreshing?: Promise<unknown>;
}

const WAIT_MS = 15000;
/** A notification never given (the write lasts, Zotero closes): as long as note-pane-keep.ts holds the item pane. */
const GIVEN_MS = 8000;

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

/** Is a refresh of the items lists under way? */
function wvListsBusy(m: WvApiManager): boolean {
    try { return m._wvRefreshing !== undefined || wvListsRefreshing(); }
    catch (e) { Zotero.logError(e as Error); return false; }
}

/** Resolves when no refresh of the items lists runs any more. */
async function wvListsSettled(m: WvApiManager): Promise<void> {
    const end = Date.now() + WAIT_MS;
    for (let quiet = 0; quiet < 2 && Date.now() < end;) {
        if (m._wvRefreshing !== undefined) { await Promise.race([m._wvRefreshing, wvSleep(end - Date.now())]); quiet = 0; }
        else quiet = wvListsRefreshing() ? 0 : quiet + 1;
        if (quiet < 2) await wvSleep(50);
    }
}

/** Sends the columns' notification; resolves when every items list has done its refresh. Zotero's observers run one after
 *  the other, by priority: one that comes last hears of it when the lists are done. */
function wvRefreshGiven(m: WvApiManager): Promise<unknown> {
    let id = "", cap = 0;
    const leave = () => { if (id) Zotero.Notifier.unregisterObserver(id); id = ""; };
    const off = () => { wvClearTimeout(cap); leave(); };
    // Gone once it has heard: `_refresh()` never ends when its window closes meanwhile (Zotero 11, 2026-12-28; guard
    // test/zzz-start-no-main-window.spec.js), so the limit is over both.
    const given = new Promise<void>((resolve) => {
        const notify = (event: string, type: string) => { if (event === "refresh" && type === "itemtree") { leave(); resolve(); } };
        try { id = Zotero.Notifier.registerObserver({ notify }, ["itemtree"], "weavero-columns", 100000); }
        catch (e) { Zotero.logError(e as Error); }
    });
    const late = new Promise((resolve) => { cap = wvTimeout(resolve, GIVEN_MS); });
    const sent = Promise.resolve(m._refresh && m._refresh());
    // Without the observer: as good as `_refresh()` says.
    return Promise.race([id ? sent.then(() => given) : sent, late]).then(off, off);
}

/** The one notification of a batch. */
function wvSendRefresh(m: WvApiManager, columns: boolean, keep: boolean): void {
    if (!columns) { Promise.resolve(m._refresh && m._refresh()).catch(() => {}); return; }
    const done = wvRefreshGiven(m);
    const off = () => { if (m._wvRefreshing === mark) delete m._wvRefreshing; };
    const mark: Promise<unknown> = m._wvRefreshing = done.then(off, off);
    // A note being typed in the item pane keeps the keyboard, at Weavero's end too.
    wvKeepTypedNote(done);
    // The columns' notification refreshes the items lists: a row picked meanwhile stays picked.
    if (keep) wvKeepUserSelection(done).catch(() => {});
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
                const keep = !(opts && opts.keep === false);
                try {
                    if (rec.columns && keep && wvListsBusy(rec.m)) {
                        const p = wvLivePlugin();
                        // A wait that fails (a promise of the build before, its scope gone: "dead object") sends it all the same.
                        wvListsSettled(rec.m).catch((e: unknown) => Zotero.logError(e as Error)).then(() => {
                            // Ended meanwhile: its end has sent one.
                            if (!p || wvLivePlugin() === p) wvSendRefresh(rec.m, true, true);
                        }).catch((e: unknown) => Zotero.logError(e as Error));
                    }
                    else wvSendRefresh(rec.m, rec.columns, keep);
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
