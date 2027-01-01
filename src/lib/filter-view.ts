// What the items filter shows of Zotero's rows, as numbers into them (filter.ts `_wvFilterPatchInstall`).

import { wvClearTimeout, wvTimeout } from "./timers";

interface Row { id?: number | string; ref?: unknown; isOpen?: boolean }
/** `keep[i]` = the place in `rows` of the i-th row shown. */
export interface WvFilterView { keep: number[]; keepRowsLen: number; rows: ArrayLike<unknown> }
type Hand = Pick<Event, "eventPhase" | "type" | "target"> & { detail?: number; key?: string; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shown?: unknown[] };
/** The row pressed: its number, and what it showed as the button went down (undefined = drawn before anyone took note). */
interface Press { row: object; n: number; item: WvKept | null | undefined; /** The wheel has turned since. */ turned?: boolean }
/** The filter's translation, put on the list and taken off it (filter.ts, `_wvFilterPatchInstall`); `back`: the arrow that closes a paper. */
export interface WvLender { on(): void; off(): void; back: string }
/** Zotero's row provider, with what the filter puts on it. */
export interface WvViewHost {
    _rows: Row[];
    _wvFilterView?: WvFilterView | null;
    _wvKeepRowsLen?: number;
    _wvFilterSelfCall?: boolean;
    /** While one change's row work is under way (`wvNotifyWork`). */
    _wvRowsHeld?: Promise<void> | null;
    /** From the start of rows made anew, or of a sort, until the list is told (`wvTelling`). */
    _wvTelling?: (Promise<void> & { off: () => void }) | null;
    /** While Zotero makes its rows anew (`wvSelectionAnew`). */
    _wvSelectionAnew?: (() => void) | null;
    /** While Zotero makes its rows anew: what was selected, the items themselves. */
    _wvHeld?: WvKept[] | null;
    /** How many times that was done: the number of the newest (`wvHeldOver`). */
    _wvHolds?: number;
    /** The last choice made in this list (`wvChose`), and how many there were. */
    _wvChoice?: { n: number; items: WvKept[]; hand: boolean } | null;
    /** How many choices there were when the change under way began (`wvNotifyWork`). */
    _wvFrom?: number;
    /** The click or the key seen last, and the row it was on (`wvHandSeen`). */
    _wvHand?: Hand | null;
    _wvPress?: Press | null;
    /** While the filter's numbers are off: those of before, and the items they named, which the screen still shows (`wvWasShown`). */
    _wvWas?: { view: WvFilterView; items: unknown[] } | null;
    /** The numbers given back for one key (`lend`). */
    _wvLent?: WvFilterView | null;
    /** There while the filter's translation is on the list. */
    _wvOrigGetRow?: unknown;
    /** How many wait for a choice (`wvLastChoice`). */
    _wvWaits?: number;
    /** What Zotero chose last by itself (`own` of `wvChose`), the very list `_wvChoice` has. */
    _wvOwn?: WvKept[];
    /** While the filter's numbers are off or out of date: the items selected, as last known by item (`wvHeldBack`). */
    _wvOver?: WvKept[] | null;
    /** A filter narrows this list, its numbers on or off for the moment. */
    _wvFiltered?: boolean;
    getRow?(i: number): unknown;
    /** The filter under which something last changed in the library: until it changes, a dimmed row selected stays selected. */
    _wvHeldScope?: string;
    /** The filter, the search and its results at the last look at what is selected: asked again, it takes no selection off. */
    _wvJudged?: string;
    viewMode?: string;
    collectionTreeRows?: { isSearchMode(): boolean }[];
    _groupedByLibrary?: boolean;
    itemTree?: { _cachedSelection?: WvKept[]; tree?: { invalidate?(): void } | null; selection?: { selected: Set<number>; focused: number; pivot: number; clearSelection?(): void } | null; _refreshPromise?: Promise<unknown> } | null;
}

/** Do the numbers no longer name the rows they were taken from? After an edit under a search Zotero puts another array in
 *  place with as many rows as before: told by their number alone, the old numbers were trusted, and Zotero closed and
 *  opened other papers than it meant. Their rows were lost (2026-12-31). */
export function wvViewStale(rp: { _rows?: ArrayLike<unknown>; _wvFilterView?: WvFilterView | null }): boolean {
    const v = rp._wvFilterView, rows = rp._rows;
    return !v || !rows || rows !== v.rows || rows.length !== v.keepRowsLen;
}

/** The items selected, read through numbers that hold; null when they do not. */
function selectedNow(rp: WvViewHost): WvKept[] | null {
    const v = rp._wvFilterView, sel = rp.itemTree && rp.itemTree.selection;
    if (!v || wvViewStale(rp) || !sel || !sel.selected) return null;
    return Array.from(sel.selected, (i) => rp._rows[v.keep[i] as number]?.ref as WvKept | undefined).filter((o): o is WvKept => !!o);
}

const numbers = (rp: WvViewHost) => (rp._wvFilterView && !wvViewStale(rp) ? rp._wvFilterView : null);

/** The item under a number, as the list is read now: among the rows shown, or, with the filter's numbers off or out of date,
 *  in the whole list. */
function itemAt(rp: WvViewHost): (i: number) => WvKept | undefined {
    const v = numbers(rp);
    return (i) => rp._rows[v ? v.keep[i] as number : i]?.ref as WvKept | undefined;
}

/** A row under a paper has no number while its paper is closed, and Zotero closes it when it makes its rows anew after a
 *  change under a search: the file selected was then nothing, or its whole paper, which Move to Trash took (2026-12-31).
 *  So the items selected are held meanwhile, and whoever notes the selection takes them. `named` = what was selected, by
 *  item, when the numbers do not hold; null = nobody can say, and nothing is selected then, never another row.
 *  Gives back what is held; null with no filter on. Each is counted in `_wvHolds`, first of all: whoever asked ends it by its number. */
export function wvHold(rp: WvViewHost & { _wvOrigGetRow?: unknown }, named: () => WvKept[] | null): WvKept[] | null {
    rp._wvHolds = (rp._wvHolds || 0) + 1;
    const held = rp._wvHeld = rp._wvOrigGetRow ? selectedNow(rp) || named() || [] : null, sel = rp.itemTree && rp.itemTree.selection;
    if (held && !held.length && sel && sel.selected.size && sel.clearSelection) sel.clearSelection();   // the old numbers would name other rows
    return held;
}

/** The rows are made: hold number `n` is over, unless a newer one has begun. Two changes close together: Zotero begins the
 *  second one's rows before our work after the first one's, whose end wiped what the second held. Nobody knew the paper
 *  clicked any more, and nothing was selected (2026-12-31; guard test/filter-edit-rows.spec.js). */
export function wvHeldOver(rp: WvViewHost, n: number): void {
    if (rp._wvHolds === n) rp._wvHeld = null;
}

interface WvNotes {
    _wvWithFilterWin<T>(win: Window | null | undefined, work: () => T): T;
    _captureSelectedItemIDs(): number[] | null;
    _wvSafeSelMap(): { get(tree: object): { ids: number[]; selCount: number } | undefined };
}
/** What is selected in `tree`, for its own hold: `named` of `wvHold`. The plugin's own answer is that of the list in front, and with two library tabs in
 *  a window another list may be there: its paper was then selected here (2027-01-01; guard test/filter-tab-behind.spec.js). For a list behind, the note
 *  taken of it alone, while it tells of as many rows; else nobody can say. */
export function wvSelectedIn(P: WvNotes, win: Window | null | undefined, tree: { selection?: unknown } | null | undefined): number[] | null {
    const front = win ? (win as unknown as { ZoteroPane?: { itemsView?: unknown } }).ZoteroPane?.itemsView : null;
    if (!tree || front === tree) return P._wvWithFilterWin(win, () => P._captureSelectedItemIDs());
    const was = P._wvSafeSelMap().get(tree), sel = tree.selection as { count?: number } | null | undefined;
    return was && sel && was.selCount === sel.count ? was.ids.slice() : null;
}

/** The papers and files above those rows: open, since the rows were on screen. */
export function wvHeldAbove(held: WvKept[] | null, item: (id: number) => WvKept | false | undefined): Set<number> {
    const above = new Set<number>();
    for (const h of held || []) for (let o: WvKept | false | undefined = h; o && o.parentItemID; o = item(o.parentItemID)) above.add(o.parentItemID);
    return above;
}

const choices = (rp: WvViewHost) => (rp._wvChoice ? rp._wvChoice.n : 0);

/** What each row on the screen shows, noted each time Zotero draws it, by the very numbers it is drawn with. A click names a
 *  row by its number alone; while a search is looked up, and for a moment after it, that number may stand for another paper than
 *  the one on the screen, and Delete took it. The moments were too many to list one by one (2026-12-31). */
const SHOWS: WeakMap<object, WvKept | null> = new WeakMap();

/** Zotero has just drawn `row` as row number `i`. The same element is used again for another item. */
export function wvRowDrawn(rp: WvViewHost, row: object, i: number): void {
    const r = rp.getRow ? rp.getRow(i) as Row | undefined : undefined;
    SHOWS.set(row, (r && r.ref as WvKept | undefined) || null);
}

/** A click or a key in the list, before Zotero hears of it. A press is one gesture, read once, as it begins: Zotero 10 selects
 *  when the button goes down, and draws the row again before it tells so; it selects once more when it is up. The second press of a double click (`detail`)
 *  means the item of the first: with the window held between them, the list was made anew, and another row stood under the pointer
 *  (675 ms and more; 2026-12-31). Its number is the one of now. */
export function wvHandSeen(rp: WvViewHost, e: Hand, by?: WvLender): void {
    const at = e.target as { closest?(what: string): { id: string } | null } | null, row = e.type !== "keydown" && at && at.closest ? at.closest(".row") : null;
    const was = rp._wvPress;
    rp._wvHand = e;
    if (e.type === "keydown") keySeen(rp, e, by);
    if (!row) { rp._wvPress = null; return; }
    const n = Number(row.id.replace(/^.*-row-/, ""));
    if (was && !was.turned && (e.detail || 0) > 1) rp._wvPress = { row, n, item: was.item };
    else if (e.type === "mousedown" || !was || was.row !== row || (was.turned && was.n !== n)) rp._wvPress = { row, n, item: SHOWS.get(row) };
}

/** The wheel has turned: another row is under the pointer, and a second press, however quick, is a click of its own. The paper of the first press,
 *  out of sight by then, was opened (2027-01-01; guard test/filter-wheel-click.spec.js). A press still down stays the one it began as. Sideways, or with
 *  Ctrl, the wheel moves no row. */
export function wvWheelSeen(rp: WvViewHost | null | undefined, e: { deltaY: number; ctrlKey: boolean }): void {
    if (rp && rp._wvPress && e.deltaY && !e.ctrlKey) rp._wvPress.turned = true;
}

/** The filter's numbers are about to be taken off: what they show is kept, for the screen goes on showing it. */
export function wvWasShown(rp: WvViewHost): void {
    const v = rp._wvFilterView;
    rp._wvWas = v && v.rows.length === v.keepRowsLen ? { view: v, items: v.keep.map((i) => (v.rows[i] as Row | undefined)?.ref) } : null;
}

/** With the filter's numbers off Zotero reads the whole list: a key stepped to a row the filter hides, a letter found one, and the
 *  list, which had more rows than the screen, was drawn whole (2027-01-01). So the numbers of the screen are given back, by
 *  item when Zotero has made other rows since, and the selection with them. The function given back takes them off again; where
 *  nothing was chosen meanwhile, the selection is what it was. Null: they are on, or nobody knows what the screen shows. */
function lend(rp: WvViewHost, by: WvLender): (() => void) | null {
    const was = rp._wvWas, sel = rp.itemTree && rp.itemTree.selection, rows = rp._rows;
    if (!was || !sel || !sel.selected || !rp._wvFiltered || rp._wvOrigGetRow || rp._wvFilterSelfCall) return null;
    let keep = was.view.keep;
    if (was.view.rows !== rows || was.view.keepRowsLen !== rows.length) {
        const at = new Map<unknown, number>(rows.map((r, i) => [r.ref, i]));
        keep = was.items.map((o) => (o === undefined ? undefined : at.get(o))).filter((i): i is number => i !== undefined);
    }
    if (!keep.length) return null;
    const v = { keep, keepRowsLen: rows.length, rows }, place = new Map<number, number>(keep.map((r, i) => [r, i]));
    const old = { selected: sel.selected, focused: sel.focused, pivot: sel.pivot };
    by.on();
    rp._wvFilterView = rp._wvLent = v;
    rp._wvKeepRowsLen = rows.length;
    const mine = sel.selected = new Set(Array.from(old.selected, (i) => place.get(i)).filter((i): i is number => i !== undefined));
    const size = mine.size, focused = sel.focused = place.get(old.focused) ?? 0, pivot = sel.pivot = place.get(old.pivot) ?? focused;
    return () => {
        if (rp._wvLent !== v) return;
        rp._wvLent = null;
        if (rp._wvFilterView !== v) return;   // the filter has judged meanwhile: its own numbers, and they stay
        const same = sel.selected === mine && mine.size === size && sel.focused === focused && sel.pivot === pivot;
        const chosen = !same && wvViewStale(rp) ? new Set(Array.from(sel.selected, (i) => (rows[keep[i] as number] as Row | undefined)?.ref)) : null;
        by.off();
        if (same) Object.assign(sel, old);
        else if (chosen) {   // Zotero has just put other rows in place
            sel.selected = new Set(rp._rows.flatMap((r, i) => (r.ref !== undefined && chosen.has(r.ref) ? [i] : [])));
            sel.focused = sel.pivot = Array.from(sel.selected)[0] ?? 0;
        }
    };
}

/** Does this key step, or choose rows? One that opens or closes a paper goes by the numbers of now: the filter judges again at once. */
function steps(rp: WvViewHost, e: Hand, by: WvLender): boolean {
    const key = e.key || "", sel = rp.itemTree && rp.itemTree.selection, v = numbers(rp);
    if (!sel || !sel.selected) return false;
    if (key === "ArrowLeft" || key === "ArrowRight") {
        const row = rp._rows[v ? v.keep[sel.focused] as number : sel.focused];
        return sel.selected.size < 2 && !!row && !!row.isOpen === (key !== by.back);
    }
    return e.ctrlKey || e.metaKey ? key.length > 1 || key.toLowerCase() === "a" : key !== "+" && key !== "-";
}

/** Zotero reckons at once where a key leads, and goes there in the next frame of the screen, when the key's own event is over: it was
 *  not counted as a choice, and the row of before came back (2026-12-31). A key that moves is handled during that frame too. Ours is
 *  asked for before Zotero's, so it comes first. Both times Zotero has the numbers of the screen (`lend`), and no longer: up to the
 *  window's own turn with the key, then up to what is asked for there, the frame's last. */
function keySeen(rp: WvViewHost, e: Hand, by?: WvLender): void {
    const at = e.target as { ownerDocument?: { defaultView: Pick<Window, "requestAnimationFrame" | "setTimeout" | "addEventListener" | "removeEventListener"> | null } } | null;
    const win = at && at.ownerDocument && at.ownerDocument.defaultView;
    if (!win || !/^(Arrow.*|Home|End|Page.*|.)$/.test(e.key || "")) return;
    const lender = by && rp._wvFiltered && steps(rp, e, by) ? by : null;
    let late: (() => void) | null = null, shown: unknown[] | undefined;
    if (lender) {
        const over = lend(rp, lender), v = numbers(rp);
        let done = false;
        const end = () => {
            if (done) return;
            done = true;
            win.removeEventListener("keydown", end);
            if (over) over();
            win.requestAnimationFrame(() => { if (late) late(); });
        };
        if (v) shown = v.keep.map((i) => rp._rows[i]?.ref);
        win.addEventListener("keydown", end);
        win.setTimeout(end, 0);   // should the key not come as far as the window
    }
    win.requestAnimationFrame(() => {
        const now = { type: "keydown", target: null, eventPhase: 1, shown };
        rp._wvHand = now;
        late = lender && lend(rp, lender);
        win.setTimeout(() => { now.eventPhase = 0; if (late) late(); }, 0);
    });
}

/** Page Down goes to the last row that FITS in the window (windowed-list.js, `getLastVisibleRow`): in a list shorter than that, past its
 *  end. In a list a filter narrows that number is a row of the whole list: another paper, a hidden one too, was selected, no row
 *  was lit, and Delete took it (1.3.16 and 1.4 beta 5, Zotero 10 and 11, 2027-01-01). For this one question the list ends with the
 *  rows shown; Zotero goes on by itself. Guard: test/filter-page-down.spec.js. */
export function wvPageShort(rp: WvViewHost, list: { getLastVisibleRow?: () => number } | null | undefined): void {
    if (!list || typeof list.getLastVisibleRow !== "function" || !numbers(rp)) return;
    const last = list.getLastVisibleRow, own = Object.getOwnPropertyDescriptor(list, "getLastVisibleRow");   // title-lines.ts may have its own on it
    list.getLastVisibleRow = () => {
        if (own) Object.defineProperty(list, "getLastVisibleRow", own);
        else delete list.getLastVisibleRow;
        const n = last.call(list), now = numbers(rp);
        return now ? Math.max(0, Math.min(n, now.keep.length - 1)) : n;
    };
}

/** What a click or a key has just selected. Under a filter the number clicked is compared with the row pressed: the same item, and
 *  the selection is Zotero's own, one row or several; another, and the item shown is selected in its place, or nothing when it is
 *  not in the list or several rows are selected. With the filter's numbers off or out of date, Zotero reads its own.
 *  A key names a row the same way, by its number on the screen as it was pressed (`keySeen`); a number past
 *  the end names nothing: in an empty list a key selected the first row of the whole one. */
function selectedByHand(rp: WvViewHost): WvKept[] {
    const tree = rp.itemTree, sel = tree && tree.selection, v = numbers(rp), hand = rp._wvHand, shown = hand && hand.shown;
    if (!tree || !sel || !sel.selected) return [];
    const press = shown ? { n: sel.focused, item: sel.focused < shown.length ? shown[sel.focused] as WvKept | undefined : null } : rp._wvPress;
    if (hand && shown) hand.shown = undefined;   // told once more, it is the row reached
    const at = itemAt(rp), all = () => Array.from(sel.selected, at).filter((o): o is WvKept => !!o);
    // Zotero moves the focus to the row clicked, also when Ctrl takes it out of the selection. Neither there nor selected: not this click's work.
    if (!rp._wvFiltered || rp._wvFilterSelfCall || !press || (sel.focused !== press.n && !sel.selected.has(press.n)) || !sel.selected.size) return all();
    const item = press.item, alone = sel.selected.size === 1 && sel.selected.has(press.n);
    if (item === undefined ? !!v : at(press.n) === item && (v || alone)) return all();
    if (!v) rp._wvSelectionAnew = null;   // the numbers of now, from here on
    const list: (Row | undefined)[] = v ? v.keep.map((i) => rp._rows[i]) : rp._rows, to = item && alone ? list.findIndex((o) => !!o && o.ref === item) : -1;
    sel.selected = new Set(to < 0 ? [] : [to]);
    if (to >= 0) sel.focused = sel.pivot = to;
    if (v && tree.tree && tree.tree.invalidate) tree.tree.invalidate();   // the screen was behind
    return item && to >= 0 ? [item] : [];
}

/** A double click on row number `i`: Zotero opens the item of that number now. Under a filter that may be another one than the row
 *  showed as it was pressed: the item it showed, to be opened in its place, or null, and nothing is opened. undefined: Zotero's own. */
export function wvOpens(rp: WvViewHost, type: string, i: number): WvKept | null | undefined {
    const press = rp._wvPress;
    if (type !== "dblclick" || !rp._wvFiltered || !press || press.item === undefined) return undefined;
    return itemAt(rp)(i) === press.item ? undefined : press.item;
}

/** Something is chosen in the list. `items` = by item (Show in Library, a note just added); without them, what the click or
 *  the key being handled has just selected, and nothing if none is: Zotero, or the filter, put a selection back. While rows
 *  are held the choice takes the place of what was held: the row of before came back over it, as in Zotero alone. Gives the
 *  number of the choice (`wvChoiceKept`). `own` = asked by Zotero itself at the end of a change: the note just added, but also
 *  the paper edited, over the one clicked meanwhile; so a click or a key since the change began stands. */
export function wvChose(rp: WvViewHost | null | undefined, items?: WvKept[], own = false): number {
    if (!rp) return 0;
    const c = rp._wvChoice, hand = !items;
    if (own && c && c.hand && c.n > (rp._wvFrom || 0)) return c.n;
    if (!items) {
        if (!rp._wvHand || !rp._wvHand.eventPhase) return 0;   // 0 = its handling is over
        items = selectedByHand(rp);
    }
    if (wvViewStale(rp) || rp._wvLent) rp._wvOver = items;
    // Zotero notes what is selected as a search or a change begins, and puts it back once its rows are made: over the row clicked
    // meanwhile, which the next search then took for the one selected (2026-12-31).
    const tree = rp.itemTree, noted = tree && tree._cachedSelection;
    if (tree && noted && rp._wvFiltered && (noted.length || (rp._wvWaits && !own))) tree._cachedSelection = items.slice();
    if (hand && !rp._wvWaits) return 0;   // set right, and nobody asks
    rp._wvChoice = { n: choices(rp) + 1, items, hand };
    if (own) rp._wvOwn = items;
    if (rp._wvHeld) rp._wvHeld = items.slice();
    return rp._wvChoice.n;
}

/** From now on somebody waits for a choice. The function given back ends it and says the last one; null = none. */
export function wvLastChoice(rp: WvViewHost): () => WvKept[] | null {
    const from = choices(rp);
    let open = true;
    rp._wvWaits = (rp._wvWaits || 0) + 1;
    return () => {
        if (open) rp._wvWaits = (rp._wvWaits || 1) - 1;
        open = false;
        const c = rp._wvChoice;
        return c && c.n > from ? c.items : null;
    };
}

/** A search is about to be given to Zotero, by the user or once more by a pass of the filter, which takes its numbers off meanwhile.
 *  The function given back, called when the filter has judged, selects the very same items again if it is the `same` question,
 *  or what was chosen meanwhile, whatever the question; what is not shown any more is not selected, and nothing is in its
 *  place. A search asked while another is looked up, or just after it, finds the numbers off: Zotero noted what was selected for
 *  the first one only, and at the second a number was kept over rows made anew, another highlight (2026-12-31). What is known
 *  by item stands then, and nothing else stays. What Zotero chose by itself, as a paper went, is selected only if all of it is seen to be
 *  shown: the pass after a search is often put off by 300 ms, the numbers are off till then, and the next paper, which the filter may hide,
 *  was given back, for a second Delete to take; of a set of duplicates the part shown was, with "Merge Items" (2027-01-01; guard
 *  test/filter-delete-search.spec.js). A paper that was selected before, and was changed, comes back as ever. */
export function wvHeldBack(tree: WvHeldTree | null | undefined): (same: boolean) => void {
    const rp = tree && tree.rowProvider, known = rp ? rp._wvHeld || selectedNow(rp) : null;
    if (!tree || !rp || (!known && !rp._wvFiltered)) return () => {};
    const held = known || rp._wvOver || null, last = wvLastChoice(rp), sel = () => rp.itemTree && rp.itemTree.selection;
    const now = () => { const s = sel(); return s && s.selected ? Array.from(s.selected, itemAt(rp)) : []; };
    const only = (l: WvKept[]) => { const ids = new Set(l.map((o) => String(o.treeViewID))); return now().every((o) => !!o && ids.has(String(o.treeViewID))); };
    if (held) rp._wvOver = held;
    return (same) => {
        const chosen = last(), want = chosen || held, again = !!chosen || (same && !!known);
        if (again && want ? !only(want) || now().length !== want.length : !known && !only(want || [])) {
            const own = want && want === rp._wvOwn ? want : [], at = wvViewStale(rp) ? null : wvShownAt(rp);
            const not = own.some((o) => (at ? own.length > 1 && at[o.treeViewID] === undefined : !(held || []).some((h) => h.treeViewID === o.treeViewID)));
            if (want && want.length && !not) tree._restoreSelection(want.slice(), true, false);
            else tree.selection.clearSelection();
            // Zotero's own takes the paper of a file or a highlight that is not there.
            if (want && want.length && wvViewStale(rp) && !only(want)) tree.selection.clearSelection();
        }
        if (!wvViewStale(rp)) rp._wvWas = null;
        rp._wvOver = !wvViewStale(rp) ? null : again || !known ? want : now().filter((o): o is WvKept => !!o);
    };
}

/** Zotero is about to make its rows anew, in another array (`_refresh`). As soon as they are there, before its first work on
 *  them (`wvRowWork`: it sorts, then closes and opens papers, and moves the numbers selected along), the papers selected are
 *  named by their places in the whole list, as the list is read until the filter has judged. They were still named by their
 *  places among the rows shown before, and Zotero noted other papers as selected (2026-12-31; a filter on files or colours
 *  over a search asks for the list once more at once). Zotero waits between the new rows and that work (`_ensureSortContextReady`),
 *  and as long as it did the old numbers named another paper (2027-01-01): so before that wait. What is shown is not touched.
 *  The function given back does it at the latest once the rows are made. */
export function wvSelectionAnew(rp: WvViewHost): () => void {
    const v = rp._wvFilterView, old = rp._rows;
    rp._wvSelectionAnew = null;
    if (!v || wvViewStale(rp)) return () => {};
    const put = () => {
        if (rp._rows === old || rp._wvSelectionAnew !== put) return;   // not there yet, or done
        rp._wvSelectionAnew = null;
        const sel = rp.itemTree && rp.itemTree.selection;
        if (rp._wvFilterView !== v || v.rows !== old || !sel || !sel.selected) return;
        const idAt = (i: number) => old[v.keep[i] as number]?.id, at = new Map<number | string | undefined, number>();
        const ids = new Set([...sel.selected, sel.focused, sel.pivot].map(idAt));
        rp._rows.forEach((r, i) => { if (r.id !== undefined && ids.has(r.id)) at.set(r.id, i); });
        const place = (i: number) => at.get(idAt(i));
        sel.selected = new Set(Array.from(sel.selected, place).filter((i): i is number => i !== undefined));
        sel.focused = place(sel.focused) ?? sel.focused;
        sel.pivot = place(sel.pivot) ?? sel.pivot;
    };
    rp._wvSelectionAnew = put;
    const off = rp.itemTree ? beforeNext(rp.itemTree, "_ensureSortContextReady", put) : () => {};
    return () => { off(); put(); };
}

/** Row work of Zotero's by its own numbers begins: the filter's translation stands aside until the function given back is
 *  called (a second call does nothing). The papers shown and the papers selected are then the same as before, wherever
 *  their rows went; the pass that follows an edit judges the new ones. `next`: a selected paper that went takes the whole
 *  selection with it, for Zotero then selects the paper below, alone, or none when the filter hides that one. Null: no
 *  translation to set aside. */
export function wvRowsRaw(rp: WvViewHost): ((next?: boolean) => void) | null {
    if (rp._wvFilterSelfCall || wvViewStale(rp)) return null;
    const v = rp._wvFilterView as WvFilterView, sel = rp.itemTree && rp.itemTree.selection;
    const ids = new Set(v.keep.map((i) => rp._rows[i]?.id)), idAt = (i: number) => rp._rows[v.keep[i] as number]?.id;
    const was = sel && sel.selected ? { selected: Array.from(sel.selected, idAt), focused: idAt(sel.focused), pivot: idAt(sel.pivot) } : null;
    let over = false;
    rp._wvFilterSelfCall = true;
    return (next = false) => {
        if (over) return;
        over = true;
        rp._wvFilterSelfCall = false;
        if (rp._wvFilterView !== v || rp._rows !== v.rows) return;
        // The same object: filter-fresh.ts and the passes after an edit know the view by it.
        v.keep = [];
        rp._rows.forEach((r, i) => { if (ids.has(r.id)) v.keep.push(i); });
        rp._wvKeepRowsLen = v.keepRowsLen = rp._rows.length;
        if (!was || !sel) return;
        const at = wvShownAt(rp), place = (id: number | string | undefined) => (id === undefined ? undefined : at[id]);
        const left = was.selected.map(place).filter((i): i is number => i !== undefined);
        sel.selected = new Set(next && left.length < was.selected.length ? [] : left);
        sel.focused = place(was.focused) ?? sel.focused;
        sel.pivot = place(was.pivot) ?? sel.pivot;
    };
}

/** `work`, a piece of row work that does not wait. `sorted` = the items Zotero sorts by it, when it says which. */
export function wvRowWork<T>(rp: WvViewHost, work: () => T, sorted?: unknown): T {
    if (rp._wvSelectionAnew) rp._wvSelectionAnew();
    const end = wvRowsRaw(rp);
    try { return end && Array.isArray(sorted) && sorted.length === 1 ? sortOpen(rp, sorted[0], work) : work(); }
    finally { if (end) end(); }
}

/** One paper edited: Zotero closes every open paper, sorts, and opens them all again, each asked for its files (itemTree.jsx,
 *  `_sort`). A filter on what is under a paper has hundreds open: 0.4 s an edit (572 papers, 2026-12-31). The other papers
 *  are given to the sort closed, and get back the very rows they had; the edited one is left to Zotero, as is a list of
 *  several collections or libraries, or the edit of a file or a note. */
function sortOpen<T>(rp: WvViewHost, id: unknown, work: () => T): T {
    type Open = Row & { level?: number; isOpen?: boolean; ref?: { id?: number } };
    const rows = rp._rows as Open[], under = new Map<Open, Open[]>(), left: Open[] = [], host = rp as { refreshRowMap?(): void };
    if ((rp.collectionTreeRows || []).length > 1 || typeof host.refreshRowMap !== "function") return work();   // headers between the rows: another array
    let kids: Open[] | null = null, there = false;
    for (const r of rows) {
        if (r.level) { (kids || left).push(r); continue; }
        kids = null;
        left.push(r);
        if (r.ref && r.ref.id === id) there = true;
        else if (r.isOpen) under.set(r, kids = []);
    }
    if (!there || !under.size) return work();
    // The same array: the filter's numbers know their rows by it.
    const put = (l: Open[]) => { l.forEach((r, i) => { rows[i] = r; }); rows.length = l.length; host.refreshRowMap?.(); };
    for (const r of under.keys()) r.isOpen = false;
    put(left);
    try { return work(); }
    finally {
        const all: Open[] = [];
        for (const r of rows) {
            const own = under.get(r);
            all.push(r);
            if (own) { r.isOpen = true; for (const k of own) all.push(k); }
        }
        put(all);
    }
}

/** Where each row shown stands in the list the filter narrows: its `_rowMap`. */
export function wvShownAt(rp: { _rows: Row[]; _wvFilterView?: WvFilterView | null }): Record<string, number> {
    const at: Record<string, number> = {};
    (rp._wvFilterView ? rp._wvFilterView.keep : []).forEach((r, i) => { const row = rp._rows[r]; if (row) at[row.id !== undefined ? row.id : (row.ref as { id: number }).id] = i; });
    return at;
}

/** `work` of Zotero's that does not wait, with `_rowMap` answering `at`. */
export function wvWithRowMap<T>(tree: object, at: Record<string, number>, work: () => T): T {
    const own = Object.getOwnPropertyDescriptor(tree, "_rowMap");
    Object.defineProperty(tree, "_rowMap", { configurable: true, enumerable: true, writable: true, value: at });
    try { return work(); }
    finally {
        if (own) Object.defineProperty(tree, "_rowMap", own);
        else delete (tree as { _rowMap?: unknown })._rowMap;
    }
}

export interface WvKept { treeViewID: number | string; parentItemID?: number | false }
interface WvHeldTree { rowProvider?: WvViewHost | null; selection: { clearSelection(): void }; _restoreSelection(was: WvKept[], open: boolean, visible: boolean): unknown }
/** Zotero puts the selection back by `_rowMap`, the whole list's numbers: in a list the filter narrows another paper stands
 *  there, and it was selected (2026-12-31). A paper no longer shown is not selected. `native` = Zotero's own, on this selection.
 *  A file, a note or a highlight never gives its place to its paper, which Move to Trash would take: `under.reopen` opens
 *  the paper again, as Zotero does, and a row that is gone or still hidden is not selected. Without `under`: the paper is
 *  being closed, and takes the selection, Zotero's rule. */
export function wvRestoreShown(rp: WvViewHost, tree: { _cachedSelection?: WvKept[]; selection: { clearSelection(): void } }, selection: WvKept[] | null | undefined,
    native: (selection: WvKept[] | null | undefined, open?: boolean) => unknown, under?: { there(o: WvKept): boolean; reopen(rows: WvKept[]): void }): unknown {
    if (rp._wvFilterSelfCall) return native(selection);
    if (!selection) { selection = tree._cachedSelection || []; tree._cachedSelection = []; }
    if (!selection.length) return undefined;
    if (under) selection = selection.filter((o) => !o.parentItemID || under.there(o));
    if (!selection.length) { tree.selection.clearSelection(); return undefined; }
    if (wvViewStale(rp)) return native(selection);
    let at = wvShownAt(rp);
    const hidden = under ? selection.filter((o) => at[o.treeViewID] === undefined && !!o.parentItemID) : [];
    if (under && hidden.length) {
        under.reopen(hidden);
        if (wvViewStale(rp)) { tree.selection.clearSelection(); return undefined; }
        at = wvShownAt(rp);
    }
    const there = selection.filter((o) => at[o.treeViewID] !== undefined || (!under && !!o.parentItemID && at[o.parentItemID] !== undefined));
    if (!there.length) { tree.selection.clearSelection(); return undefined; }
    return wvWithRowMap(tree, at, () => native(there, false));
}

/** Does Zotero go through its rows by number for this change (collectionViewItemTree.jsx, `notify`)? With a search on it
 *  makes the list anew instead, and so it does for what leaves a list of several libraries. */
function byNumber(rp: WvViewHost, action: string, type: string): boolean {
    if (action === "refresh") return type === "item" && rp.viewMode === "trash";
    const of = rp.collectionTreeRows || [];
    if (action === "modify") return type === "item" && of.length < 2 && !of.some((r) => r.isSearchMode());
    // Of any type: the trash lists collections and searches too.
    return ["trash", "delete", "remove", "removeDuplicatesMaster"].includes(action) && !rp._groupedByLibrary;
}

/** `work` is done before the next call of `name`; the function given back takes it off. */
function beforeNext(host: object, name: string, work: () => void): () => void {
    const h = host as Record<string, ((...args: unknown[]) => unknown) | undefined>, was = h[name], own = Object.prototype.hasOwnProperty.call(h, name);
    if (typeof was !== "function") return () => {};
    const back = () => { if (h[name] !== mine) return; if (own) h[name] = was; else delete h[name]; };
    const mine = (...args: unknown[]) => { work(); back(); return was.call(host, ...args); };
    h[name] = mine;
    return back;
}

/** How long a change waits at most for a list that is never told. */
const TOLD_MS = 1000;
/** Zotero makes its rows anew, or sorts them, and then tells the list. Another change, which works by number, waits for that. Begun before,
 *  it went on by number with the filter's numbers put back on by our pass, or the telling ended its work half-way (2027-01-01; guard
 *  test/filter-two-changes.spec.js). `soon`: the list is told next; `off`: it was, or that work failed. Never for ever: `TOLD_MS` after `soon`. */
export function wvTelling(rp: WvViewHost): { soon: () => void; off: () => void } {
    let go = () => {}, back = () => {}, over = false;
    const off = () => {
        over = true;
        back();
        if (rp._wvTelling === mine) rp._wvTelling = null;
        go();
    };
    const mine = rp._wvTelling = Object.assign(new Promise<void>((done) => { go = done; }), { off });   // `off` too for Weavero turned off: its clock stops with it
    return { off, soon: () => {
        if (over) return;
        const limit = wvTimeout(off, TOLD_MS), told = beforeNext(rp, "runListeners", off);
        back = () => { wvClearTimeout(limit); told(); };
    } };
}

/** The filter's `_refresh`, known to the changes that wait for it (`wvTelling`). */
export function wvRefreshTold(work: (this: WvViewHost, ...args: unknown[]) => Promise<unknown>): (this: WvViewHost, ...args: unknown[]) => Promise<unknown> {
    return function (this: WvViewHost, ...args: unknown[]) {
        const t = wvTelling(this), done = work.apply(this, args);
        void done.then(t.soon, t.off);   // before whoever asked goes on
        return done;
    };
}

/** Zotero's `notify`, which takes rows out and puts them in by number: asked through the translation, it took a paper for
 *  a file of another one, or left the files of a paper that went. It works on its own numbers up to the moment it tells
 *  the list, sorts or ends (the sort has its own, `wvRowWork`). */
export async function wvNotifyWork(rp: WvViewHost, action: string, type: string, native: () => Promise<unknown>): Promise<unknown> {
    const tree = rp.itemTree;
    if (!rp._wvHeld) rp._wvFrom = choices(rp);   // else the change before is not over
    if (!tree || !byNumber(rp, action, type)) return native();
    // Zotero waits for a refresh first, and one may begin while this waits; the rows must not be held meanwhile. Nor may
    // two changes at once share a hold: the second would lose it half-way. Zotero's promise comes before the end of our own work on the
    // new rows, and the change that had them made tells the list after that.
    for (let p = tree._refreshPromise; ; p = tree._refreshPromise) {
        await p;
        await rp._wvTelling;
        if (p !== tree._refreshPromise || rp._wvTelling != null) continue;
        if (rp._wvRowsHeld == null) break;
        await rp._wvRowsHeld;
    }
    const end = wvRowsRaw(rp);
    if (!end) return native();
    let next = () => {};
    const mine = rp._wvRowsHeld = new Promise<void>((go) => { next = go; });
    const off: (() => void)[] = [];
    let ended = false;
    const over = () => {
        if (ended) return;
        ended = true;
        try { for (const f of off.splice(0)) f(); end(action !== "modify" && action !== "refresh"); }
        finally {
            // Whatever happens: the next change waits for this.
            if (rp._wvRowsHeld === mine) rp._wvRowsHeld = null;
            next();
        }
    };
    let sorts: ReturnType<typeof wvTelling> | null = null;
    off.push(beforeNext(rp, "runListeners", over), beforeNext(tree, "_ensureSortContextReady", () => {
        if (ended) return;
        over();
        sorts = wvTelling(rp); sorts.soon();   // it sorts, then tells the list
    }));
    try { return await native(); }
    finally { over(); (sorts as ReturnType<typeof wvTelling> | null)?.off(); }
}

/** Items by their numbers, as Zotero's selection keeps them; one that is not loaded, its number alone. */
export function wvKeptOf(ids: number[] | null | undefined, item: (id: number) => WvKept | false | undefined): WvKept[] {
    return (ids || []).map((id) => { try { return item(id) || { treeViewID: id }; } catch (e) { return { treeViewID: id }; } });
}

/** An item was asked to be selected (the choice number `n`), and that is done. Hidden by the filter it could not be, and the
 *  row of before stayed: a note added to a paper left the paper selected, and Delete took it (2026-12-31). It is selected if
 *  it is shown, else nothing is. With the filter's numbers off, `wvHeldBack` does it at their end. */
export function wvChoiceKept(tree: WvHeldTree | null | undefined, n: number): void {
    const rp = tree && tree.rowProvider, c = rp && rp._wvChoice, now = rp && selectedNow(rp);
    if (!tree || !c || !now || c.n !== n) return;
    const ids = new Set(c.items.map((o) => o.treeViewID));
    if (now.every((o) => ids.has(o.treeViewID))) return;
    if (c.items.length) tree._restoreSelection(c.items.slice(), true, false);
    else tree.selection.clearSelection();
}

/** `selectItems` is called; the function given back, when it is done. Zotero has selected long before: it still waits for the
 *  item pane, and a row clicked meanwhile is the last choice. An empty list asks for nothing, and changes nothing. */
export function wvAsked(tree: WvHeldTree, ids: number[] | null | undefined, item: (id: number) => WvKept | false | undefined, own: boolean): () => void {
    const rp = tree.rowProvider;
    if (!rp || !ids || !ids.length) return () => {};
    const over = wvLastChoice(rp), n = wvChose(rp, wvKeptOf(ids, item), own);
    return () => { over(); wvChoiceKept(tree, n); };
}
