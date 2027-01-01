// The items-tree filter's rule for what was just added: an item made in the
// last 10 s is shown whether it matches or not (Zotero selects it at once and
// its item pane has to find the row), and it leaves by itself when that time is
// over -- the filter is applied once more. Until 1.4 nothing applied it again:
// papers added just before a filter was set stayed in the list until the filter
// changed (Zotero 11.0 and 10.0, 2026-12-27; guard test/filter-fresh.spec.js).
//
// - A row that is there by this rule only stays while it is selected, and leaves
//   once another one is.
// - Nothing leaves while a field of the item pane is being edited.
// - Another filter, search or collection starts afresh: only the 10 s count.
// - Adding never takes the filter off (2026-12-27). Zotero selects what it adds, and
//   selecting a hidden paper clears the filter (filter.ts, `selectItems`): so the notice of an add
//   is heard here before Zotero's lists hear it. A link to a paper added earlier still clears.
// - No change of the list shows papers the filter hides (2026-12-27; guard test/filter-add-flash.spec.js). The view
//   is void while Zotero adds, moves or takes out rows; right after, the papers shown before and the new ones are
//   the view. Nothing is judged for that: the filter's one pass comes once a burst is over (filter.ts, the
//   data-change ladder).
//
// Functions over the plugin, not methods: filter.ts calls them.

import { wvViewStale } from "../lib/filter-view";
import type { WvFilterView } from "../lib/filter-view";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvMainWins } from "../lib/windows";

/** How long a new item is shown whatever the filter says. */
export const WV_FRESH_MS = 10000;
/** After the last one's time: its own millisecond is over. */
const AFTER_MS = 100;
/** A selection change is looked at once Zotero is done with it. */
const SELECT_MS = 300;
/** While a field is edited, or the selection cannot be told: again in a second. */
const AGAIN_MS = 1000;

interface FreshRow { level?: number; ref?: { id: number; isFeedItem?: boolean } }
interface PassOpts { cascade?: boolean; deliberate?: boolean }
export interface WvFreshHost {
    _wvDestroyed?: boolean;
    _wvRecentlyAddedItemIDs?: Map<number, number> | null;
    _wvRevealScopeKey?: unknown;
    _wvLastApplySig: unknown;
    _filterApplying?: boolean;
    _suppressTreeObserverUntil?: number;
    _filterState: unknown;
    _captureSelectedItemIDs(): number[] | null;
    _wvNoteSafeSelection(ids: number[], count: number, view: unknown): void;
    _isFilterActive(state: unknown): boolean;
    _wvWithFilterWin<T>(win: Window, fn: () => T): T;
    _applyItemsListFilter(opts?: PassOpts): void;
    _wvViaSetFilter?: boolean;
    _wvApplyRpOf(win: Window): FreshRows | null | undefined;
    _wvNotifyCanMoveView(win: Window, note: { ev: string; type: string; ids: unknown[]; extra?: unknown }): boolean;
    _wvLastKeepHash: unknown;
}
interface FreshSelection { selected: Set<number>; focused: number; pivot: number }
interface FreshRows {
    _rows?: (FreshRow | undefined)[];
    _wvOrigGetRow?: unknown;
    _wvFilterView?: WvFilterView | null;
    _wvKeepRowsLen?: number;
    _wvOver?: unknown;
    _wvHeldScope?: unknown;
    _wvRowsHeld?: Promise<void> | null;
}
/** What a window shows by this rule only: the item and the end of its time (0 = over). */
interface FreshOf { scope: unknown; until: Map<number, number>; timer: unknown }
const FRESH: WeakMap<Window, FreshOf> = new WeakMap();
/** The window whose filter is being applied again by this file, during that apply only. */
let again: Window | null = null;

/** Zotero's items lists listen at 50 (itemTree.jsx), and select the new item from there. */
const BEFORE_LISTS = 40, AFTER_LISTS = 60;

/** What can add, move or take out a row. */
const MOVES = ["add", "modify", "trash", "delete", "remove"];
/** The list's own redraws after a change, which are no reason to apply the filter (its ladder does, later). */
const QUIET_MS = 300, QUIET_MAX_MS = 2000;

/** Notes what is added, before anything selects it; puts the filter's view back once the lists have changed.
 *  Returns the observers' ids. */
export function wvFreshObserve(P: WvFreshHost): string[] {
    type Notify = (event: string, type: string, ids: (number | string)[], extra?: unknown) => void;
    const N = Zotero.Notifier as unknown as { registerObserver(o: { notify: Notify }, types: string[], id: string, priority: number): string };
    const on = (what: Notify, priority: number) => N.registerObserver({ notify: (event, type, ids, extra) => {
        if (ids && MOVES.includes(event) && !P._wvDestroyed) what(event, type, ids, extra);
    } }, ["item", "collection-item"], "weavero-just-added", priority);
    return [on((ev, type, ids, extra) => {
        if (ev === "add" && type === "item") {
            const recent = P._wvRecentlyAddedItemIDs || (P._wvRecentlyAddedItemIDs = new Map<number, number>()), now = Date.now();
            for (const id of ids) recent.set(id as number, now);
        }
        for (const win of wvMainWins()) if (P._wvNotifyCanMoveView(win, { ev, type, ids, extra })) noteShown(P, win);
    }, BEFORE_LISTS), on(() => { for (const win of wvMainWins()) carryView(P, win); }, AFTER_LISTS)];
}

/** What a list showed when the change came, and when. */
const SHOWN: WeakMap<FreshRows, { view: unknown; ids: Set<number>; at: number }> = new WeakMap();
/** Zotero waits for each observer without a limit (notifier.js, `trigger`): when one between ours never ends, the notice
 *  after the lists never comes. What was noted is then nobody's any more. */
const SHOWN_MS = 10000;
const QUIET: WeakMap<Window, number> = new WeakMap();
/** Is the list of `win` changing now, or has it just been put right here? */
export function wvFreshQuiet(win: Window): boolean { return (QUIET.get(win) || 0) > Date.now(); }

/** The pass put off in a list, as the strongest of those asked meanwhile. */
const LATER: WeakMap<FreshRows, { opts: PassOpts; via: boolean }> = new WeakMap();
/** A pass of the filter is asked. While Zotero takes rows out and puts them in by number (filter-view.ts, `wvNotifyWork`) it is put off
 *  (true): it would select by numbers of the whole list, read among the rows shown afterwards. One pass is done as soon as that is over. */
export function wvFreshPutOff(P: WvFreshHost, win: Window | null | undefined, opts?: PassOpts): boolean {
    const rp = win ? P._wvApplyRpOf(win) : null, held = rp ? rp._wvRowsHeld : null;
    if (!win || !rp || held == null) return false;
    const was = LATER.get(rp);
    LATER.set(rp, { opts: { cascade: !!(opts && opts.cascade) || !!(was && was.opts.cascade), deliberate: !!(opts && opts.deliberate) || !!(was && was.opts.deliberate) },
        via: !!P._wvViaSetFilter || !!(was && was.via) });
    if (was) return true;
    held.then(() => {
        const it = LATER.get(rp);
        LATER.delete(rp);
        if (!it || P._wvDestroyed || win.closed) return;
        P._wvWithFilterWin(win, () => {
            const via = P._wvViaSetFilter;
            P._wvViaSetFilter = it.via;
            try { P._applyItemsListFilter(it.opts); }
            finally { P._wvViaSetFilter = via; }
        });
    }).catch((e: unknown) => Zotero.logError(e as Error));
    return true;
}

/** The papers selected in the list of `win`: unbound, the capture reads the window in front (2026-12-27). */
const selectedIn = (P: WvFreshHost, win: Window) => P._wvWithFilterWin(win, () => P._captureSelectedItemIDs());

const holds = (rp: FreshRows) => !wvViewStale(rp);

function noteShown(P: WvFreshHost, win: Window): void {
    const rp = P._wvApplyRpOf(win), view = rp && rp._wvFilterView;
    if (!rp) return;
    SHOWN.delete(rp);
    // From here on every pass follows an edit, until the filter or the search changes (filter.ts, `_reconcileSelectionAfterFilter`). The edit's
    // own passes alone knew it: on a slow computer the list drawn again had its pass first, and a dimmed row lost the selection (2027-01-01).
    P._wvWithFilterWin(win, () => { if (P._isFilterActive(P._filterState)) rp._wvHeldScope = P._wvRevealScopeKey; });
    if (!view || !holds(rp)) return;
    const ids = new Set<number>();
    for (const i of view.keep) { const row = rp._rows![i]; if (row && row.ref) ids.add(row.ref.id); }
    SHOWN.set(rp, { view, ids, at: Date.now() });
    QUIET.set(win, Date.now() + QUIET_MAX_MS);
}

/** Zotero is about to select in the list of `win`. Rows that only changed places (a title edited) keep their count, so
 *  the view still looks right while its row numbers are the old order's: the paper selected would look hidden, and
 *  the filter would be taken off for it (Zotero 11.0 and 10.0, 2026-12-27). */
export function wvFreshBeforeSelect(P: WvFreshHost, win: Window): void {
    const rp = P._wvApplyRpOf(win);
    if (rp && SHOWN.has(rp) && holds(rp)) carryView(P, win, true);
}

/** The papers shown before and the new ones, as the view of the rows of now. `selecting`: before Zotero's own selection,
 *  which then counts in the new rows; the change is not over. */
function carryView(P: WvFreshHost, win: Window, selecting = false): void {
    const rp = P._wvApplyRpOf(win), was = rp && SHOWN.get(rp);
    if (!rp || !was) return;
    if (Date.now() - was.at > SHOWN_MS) { SHOWN.delete(rp); return; }
    if (!selecting) {
        SHOWN.delete(rp);
        QUIET.delete(win);
    }
    const rows = rp._rows, view = rp._wvFilterView, held = holds(rp);
    // Taken off, or applied meanwhile: not ours any more.
    if (!rows || !rp._wvOrigGetRow || (held && view !== was.view)) return;
    if (!selecting) QUIET.set(win, Date.now() + QUIET_MS);
    const recent = P._wvRecentlyAddedItemIDs, from = Date.now() - WV_FRESH_MS;
    const keep: number[] = [], at = new Map<number, number>(), byID = new Map<number, number>(), up: number[] = [];
    const put = (i: number) => { if (!at.has(i)) { at.set(i, keep.length); keep.push(i); } };
    rows.forEach((row, i) => {
        if (!row || !row.ref) return;
        const level = row.level || 0, id = row.ref.id;
        up[level] = i;
        if (!was.ids.has(id)) {
            if (((recent && recent.get(id)) || 0) < from) return;
            for (let l = 0; l < level; l++) put(up[l]!);
        }
        put(i);
        byID.set(id, at.get(i)!);
    });
    if (held && view && keep.length === view.keep.length && keep.every((r, i) => r === view.keep[i])) return;
    // Rows that only changed places: the count is the same, and the row numbers were still the old view's.
    const picked = held && !selecting ? selectedIn(P, win) : null;
    rp._wvFilterView = { keep, keepRowsLen: rows.length, rows };
    rp._wvKeepRowsLen = rows.length;
    rp._wvOver = null;   // the numbers hold: what was known by item meanwhile is of before
    P._wvWithFilterWin(win, () => { P._wvLastKeepHash = null; });
    const list = (win as unknown as { ZoteroPane?: { itemsView?: { selection?: FreshSelection; tree?: { invalidate(): void } } } }).ZoteroPane?.itemsView;
    if (selecting) SHOWN.set(rp, { view: rp._wvFilterView, ids: new Set(keep.map((i) => rows[i]!.ref!.id)), at: was.at });
    const sel = !selecting && list && list.selection;
    // Else Zotero selected in the whole list's row numbers. The items are the same: nothing to announce.
    if (sel && sel.selected) {
        const now = (picked ? picked.map((id) => byID.get(id)) : [...sel.selected].map((i) => at.get(i))).filter((i) => i !== undefined);
        const one = (i: number) => (picked ? now[0] : at.get(i)) ?? i;
        sel.focused = one(sel.focused);
        sel.pivot = one(sel.pivot);
        sel.selected = new Set(now);
    }
    if (list && list.tree) list.tree.invalidate();
}

/** Were these all added in the last 10 s (their own add notices, not their dates)? */
export function wvFreshAdded(P: WvFreshHost, ids: number[]): boolean {
    const recent = P._wvRecentlyAddedItemIDs, from = Date.now() - WV_FRESH_MS;
    return !!recent && ids.length > 0 && ids.every((id) => (recent.get(id) || 0) >= from);
}

interface FreshView { rowProvider?: { _rowMap?: Record<string, number> } | null; _rowMap?: Record<string, number>; selection?: { count: number } }
/** Zotero has just selected `ids`. When they were just added, the list is between two passes and its row numbers
 *  say nothing to the next one: it would drop the selection. Which papers they are is noted instead. */
export function wvFreshNoteSelection(P: WvFreshHost | null | undefined, view: FreshView, ids: number[] | null | undefined): void {
    if (!P || !ids || !wvFreshAdded(P, ids)) return;
    const map = (view.rowProvider || view)._rowMap, count = view.selection ? view.selection.count : 0;
    if (map && count === ids.length && ids.every((id) => map[id] !== undefined)) P._wvNoteSafeSelection(ids, count, view);
}

/** The keep pass's step: pushes the rows of the new items, and of the selected ones that were new. */
export function wvFreshKeep(P: WvFreshHost, win: Window, total: number, rowAt: (i: number) => FreshRow | null | undefined,
    kept: Set<unknown>, push: (i: number) => void): void {
    const recent = P._wvRecentlyAddedItemIDs, now = Date.now();
    // The expired ones go, so that a long session does not pile them up.
    if (recent) for (const [id, at] of recent) if (at < now - WV_FRESH_MS) recent.delete(id);
    const scope = P._wvRevealScopeKey;
    const old = FRESH.get(win);
    const before = old && old.scope === scope ? old.until : null;
    if (old && old.timer != null) wvClearTimeout(old.timer);
    FRESH.delete(win);
    if (!(recent && recent.size) && !(before && before.size)) return;
    // null: the selection cannot be told now, so nothing of before leaves yet.
    const ids = before && before.size ? selectedIn(P, win) : [];
    const selected = ids && new Set(ids);
    const until = new Map<number, number>();
    const note = (i: number, id: number | undefined, end: number) => {
        if (id == null) return;
        if (!kept.has(i) || until.has(id)) until.set(id, Math.max(end, until.get(id) || 0));
        push(i);
    };
    const read = (i: number) => { try { return rowAt(i); } catch (e) { return null; } };
    for (let j = 0; j < total; j++) {
        const row = read(j), ref = row && row.ref;
        if (!row || !ref) continue;
        const at = recent && recent.get(ref.id);
        const held = !!before && before.has(ref.id) && !ref.isFeedItem && (!selected || selected.has(ref.id));
        if (at === undefined && !held) continue;
        const end = at == null ? 0 : at + WV_FRESH_MS;
        note(j, ref.id, end);
        // Its ancestors too, so that the tree path stays valid.
        let lvl = row.level || 0;
        for (let k = j - 1; k >= 0 && lvl > 0; k--) {
            const up = read(k);
            if (!up || (up.level || 0) >= lvl) continue;
            lvl = up.level || 0;
            note(k, up.ref && up.ref.id, end);
        }
    }
    if (!until.size) return;
    FRESH.set(win, { scope, until, timer: null });
    const last = Math.max(...until.values());
    if (last) look(P, win, last - now + AFTER_MS);
    else if (!selected) look(P, win, AGAIN_MS);
}

/** May a row that does not match itself stay selected? One that is there by this rule, and, when it is this file
 *  that applies the filter again, every row still shown: nobody touched the filter, so no selection may be lost. */
export function wvFreshHolds(win: Window, id: number): boolean {
    if (again === win) return true;
    const st = FRESH.get(win);
    return !!st && st.until.has(id);
}

/** The selection of `win`'s list changed: what stayed because it was selected may leave. */
export function wvFreshSelected(P: WvFreshHost, win: Window | null | undefined): void {
    if (win && FRESH.has(win)) look(P, win, SELECT_MS);
}

function look(P: WvFreshHost, win: Window, ms: number): void {
    const st = FRESH.get(win);
    if (!st) return;
    if (st.timer != null) wvClearTimeout(st.timer);
    st.timer = wvTimeout(() => {
        st.timer = null;
        if (P._wvDestroyed || win.closed || FRESH.get(win) !== st) { if (FRESH.get(win) === st) FRESH.delete(win); return; }
        P._wvWithFilterWin(win, () => {
            if (!P._isFilterActive(P._filterState)) { FRESH.delete(win); return; }
            const now = Date.now(), ids = selectedIn(P, win);
            // An apply under way would turn this one away.
            const busy = !!P._filterApplying || (P._suppressTreeObserverUntil || 0) > now;
            if (!ids || busy || wvFieldEdited(win)) { look(P, win, AGAIN_MS); return; }
            const selected = new Set(ids), ends = [...st.until.values()];
            if (![...st.until].some(([id, end]) => end < now && !selected.has(id))) {
                const last = Math.max(...ends);
                if (last >= now) look(P, win, last - now + AFTER_MS);
                return;
            }
            // Same filter, same rows: only a forgotten memo lets the apply run.
            P._wvLastApplySig = null;
            again = win;
            try { P._applyItemsListFilter(); }
            finally { again = null; }
        });
    }, ms);
}

/** Is a field of the item pane (the library's or a tab's) being edited? */
export function wvFieldEdited(win: Window): boolean {
    let el: Element | null = win.document.activeElement;
    if (!el || !el.closest("item-pane, context-pane, item-details, #zotero-item-pane, #zotero-context-pane")) return false;
    while (el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    if (el.closest("note-editor")) return true;
    const f = el as HTMLInputElement;
    return (f.localName === "input" || f.localName === "textarea") ? !f.readOnly && !f.disabled : !!f.isContentEditable;
}
