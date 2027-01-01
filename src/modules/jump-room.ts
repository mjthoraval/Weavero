// Module: jump-room -- room below the collection tree while a jump needs it (MJT 2026-12-22 15:24:
// "When I click on the Feeds button, I would expect it to move it to the top of the collections pane.
// Would that work? I see the limitation that any scrolling would probably make it jump to a lower
// place? How could that be made nicer?").
//
// A row goes to the top of the tree (bookmarks.ts _bmPlaceRowTop: row 1's jumps, a library bookmark's
// click) only while enough rows follow it: the scroll box ends with the list, and Zotero's own
// scrollTo clamps there (windowed-list.js scrollTo). When the list ends too early:
// - exactly the missing room is added under the last row, as the bottom margin of Zotero's list
//   element: no row, no change of the row count, and the pointer over it is over the tree's empty
//   end, as below a short list (a click, a drop);
// - scrolling up cuts it, at each scroll event, to what the present position still needs. The end
//   of the scroll range stays where the view is, so nothing moves, and scrolling down stops there.
//   It never grows by scrolling;
// - rows added, removed or folded, a sync, a resize, a view hidden and shown again: the row jumped to
//   keeps its place in the view, the room recomputed in the same frame (Zotero's `update`, a
//   ResizeObserver: both before the paint);
// - the row jumped to folded, or gone from the tree: the room goes at once;
// - no room left: Zotero's two methods are given back, the listener and the observer go. The tree is
//   exactly Zotero's until the next jump.
//
// One state per windowed list, so per tree: each library tab of each window its own.
//
// The jump itself is ONE step (MJT 2026-12-25 19:28: "When I click on the Feeds button, it first focuses the
// center pane, then moves the left pane. Can you make it all move at once to the final position?"): the row is
// selected and its section put at the top in the same task (_wvJrGo), never after the select's promise, which
// Zotero keeps until the items list has loaded (collectionTree.jsx selectWait, libraryTree.js _onSelectionChange).
// What is folded above the row is opened first (_wvJrReach): Zotero draws an opening at its end, and what follows
// it here runs before the next paint. Of two jumps on one tree the last asked wins (_wvJrSay).
//
// The items list needs longer than a frame, and the two panes never say two places at once (MJT 2026-12-29 09:39: "There
// is a time delay between the time the focus moves in the collections pane ... to the time the center pane is updated.
// Make this faster and less confusing"): a still copy of both stays over them from the click (lib/list-hold.ts) while the
// row is selected and its items load (made shorter in lib/row-items.ts), and is taken away when they are drawn. A row that
// takes longer than JR_STILL_MS is shown in both, the list with Zotero's "Loading items…"; after two quick clicks not
// before Zotero is at the last one's (wvJrApart, WvJrTwo): it loads and draws the first one's list on the way. Never the items
// first and the select after: what the user does meanwhile (a row pressed, a quick search, an Advanced Search open) is
// then done to the place they are leaving. Rows opened on the way are held too (_wvJrStill); a press on the tree's copy
// is a press on the row seen there (_wvJrPress).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/jump-room.spec.js, test/jump-one-step.spec.js, test/jump-same-place.spec.js, test/unit/jump-room.unit.ts.

import { wvJrNeed, wvJrMelt, wvJrAgain, WvJrTwo } from "../lib/jump-room";
import { WvLastWord } from "../lib/last-word";
import { wvHoldEnd, wvHoldViews, wvListHeld, wvListSays } from "../lib/list-hold";
import { wvTabSessionErrText } from "../lib/tab-session";
import { ftItemsSettled, ftViewOwnerOf } from "./feeds-tab";

declare const Zotero: { debug(s: string): void };

/** Zotero's windowed list (components/windowed-list.js), as the room uses it. */
export interface WvJrList {
    targetElement?: HTMLElement | null;
    innerElem?: HTMLElement | null;
    scrollOffset?: number;
    scrollTo?: (px: number) => void;
    update?: (options?: object) => unknown;
    render?: () => void;
}

/** A collection tree (collectionTree.jsx), as the room uses it. */
export interface WvJrTree {
    getRowIndexByID?(id: string): number | false | null;
    isContainerOpen?(i: number): boolean;
    getRow?(i: number): { id?: string } | null | undefined;
    rowCount?: number;
    domEl?: Element | null;
    tree?: { _jsWindow?: WvJrList | null } | null;
    _rows?: unknown;
    selectWait?(i: number): Promise<unknown>;
    expandToCollection?(id: number): Promise<unknown>;
    expandLibrary?(libraryID: number): Promise<unknown>;
    /** The items view this tree fills (set by its changeCollectionTreeRows). */
    itemTreeView?: { domEl?: HTMLElement | null; collectionTreeRows?: { id?: string }[]; _loadingDeferredResolved?: boolean; _itemTreeLoadingDeferred?: object } | null;
    selection?: { focused?: number } | null;
}

interface WvJrWin { closed?: boolean; setTimeout?(f: () => void, ms: number): unknown; requestAnimationFrame?(f: () => void): unknown }

/** What the other modules call here. */
export interface WvJrCalls {
    _wvJrPlace?(cv: WvJrTree, rowID: string, i: number, target: number): boolean;
    _wvJrRelease(jw: WvJrList | null | undefined): void;
    _wvJrSay(cv: object, what?: "jump" | "folds"): () => boolean;
    _wvJrReach(cv: WvJrTree, rowID: string, libraryID: number | null): Promise<boolean>;
    _wvJrStill(cv: WvJrTree, headID?: string): () => void;
    _wvJrGo(cv: WvJrTree, rowID: string, topID: string, win: WvJrWin | null | undefined, newest: () => boolean): Promise<boolean>;
}

interface WvJrState {
    cv: WvJrTree;
    /** The row jumped to, and how far under the top of the view it stands. */
    id: string;
    off: number;
    /** The row was open at the jump (Group Libraries' line: its groups shown). */
    open: boolean;
    room: number;
    /** The last position and sizes seen: a scroll event with other sizes is the browser's own clamp. */
    top: number;
    view: number;
    list: number;
    busy: boolean;
    undo(): void;
}

/** The plugin, as this module calls it. */
interface WvJrHost {
    _wvDestroyed?: boolean;
    _wvRowPos(jw: unknown, i: number): number;
    _wvGfHeaderIndex?(cv: unknown): number;
    _wvGfBlockEnd?(cv: unknown, h: number): number;
    _wvGfRevealFor?(cv: unknown, kind: string, arg: unknown): Promise<void>;
    _wvGfOpenFeedsFor?(cv: unknown, libraryID: unknown): Promise<void>;
    _bmPlaceRowTop(cv: WvJrTree, rowID: string, win: WvJrWin | null | undefined): void;
    _bmPlaceEnd(cv: WvJrTree): void;
    _wvJrSay(cv: object): () => boolean;
    _wvJrStill(cv: WvJrTree, headID?: string): () => void;
    _wvJrPress(cv: WvJrTree, ev: MouseEvent, id: string, y: number): void;
    _wvJrPlace(cv: WvJrTree, rowID: string, i: number, target: number): boolean;
    _wvJrOpen(cv: WvJrTree, id: string, i: number): boolean;
    _wvJrSettle(jw: WvJrList, render: boolean): void;
    _wvJrScrolled(jw: WvJrList): void;
    _wvJrAttach(jw: WvJrList, cv: WvJrTree, id: string): WvJrState;
    _wvJrRelease(jw: WvJrList | null | undefined): void;
}

/** How long, from the click, the two panes may stay as they were while the new place loads. */
const JR_STILL_MS = 400;

const JR: WeakMap<object, WvJrState> = new WeakMap();
/** The jumps asked on each tree. */
const JR_SAID: WeakMap<object, WvLastWord> = new WeakMap();

/** The height of the list's own content in its scroll box, without the room. */
function wvJrBase(el: HTMLElement, inner: HTMLElement): number {
    const cs = (el.ownerDocument.defaultView as Window).getComputedStyle(el);
    return inner.offsetHeight + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
}

/** The row `id` of the tree now, -1 when it has none. Not the row map alone: folding a section, Zotero draws the
 *  selection again between the removal of its rows and the new map (collectionTree.jsx _closeContainer). */
function wvJrRow(cv: WvJrTree, id: string): number {
    const is = (i: unknown) => { try { return typeof i === "number" && i >= 0 && !!cv.getRow && (cv.getRow(i) || {}).id === id; } catch (e) { return false; } };
    const at = cv.getRowIndexByID ? cv.getRowIndexByID(id) : null;
    if (is(at)) return at as number;
    for (let i = 0; i < (cv.rowCount || 0); i++) if (is(i)) return i;
    return -1;
}

/** The items list is of another place than the tree's selected row, and does not say that it waits: Zotero is still at a
 *  place selected before. A message over a list already loaded is the wait for the new place's own data (libraryView.js
 *  onCollectionSelected: a group's items, read at its first visit). */
function wvJrApart(cv: WvJrTree): boolean {
    const iv = cv.itemTreeView, rows = iv && iv.collectionTreeRows, at = cv.selection && cv.selection.focused;
    const id = cv.getRow && typeof at === "number" ? (cv.getRow(at) || {}).id : undefined;
    if (!iv || !rows || rows.length !== 1 || !id || rows[0].id === id) return false;
    return !(iv._loadingDeferredResolved && wvListSays(iv.domEl));
}

function wvJrPut(jw: WvJrList, st: WvJrState, room: number, top?: number) {
    const el = jw.targetElement as HTMLElement, inner = jw.innerElem as HTMLElement;
    if (room !== st.room) {
        st.room = room;
        if (room > 0) inner.style.marginBottom = room + "px";
        else inner.style.removeProperty("margin-bottom");
    }
    if (top !== undefined && Math.abs(el.scrollTop - top) > 0.01) el.scrollTop = top;
    jw.scrollOffset = el.scrollTop;
    st.top = el.scrollTop;
    st.view = el.clientHeight;
    st.list = inner.offsetHeight;
}

class _JumpRoomMixin {
    /** A jump asked on tree `cv` now, or (`folds`) which of its sections are open: the function says whether it is
     *  still the last one asked. Two words: Show All Sections neither selects nor scrolls, so it ends no jump. */
    _wvJrSay(cv: object, what: "jump" | "folds" = "jump"): () => boolean {
        let w = JR_SAID.get(cv);
        if (!w) { w = new WvLastWord(); JR_SAID.set(cv, w); }
        const words = w, said = words.say([what]);
        return () => !words.after(said, [what]);
    }

    /** `rowID`'s row in the tree, what is folded above it opened (`libraryID`: its library). False when this tree
     *  does not have it even so -- hidden, left out, on another tab, gone: the caller asks Zotero's own select. */
    async _wvJrReach(this: WvJrHost, cv: WvJrTree, rowID: string, libraryID: number | null): Promise<boolean> {
        if (wvJrRow(cv, rowID) >= 0) return true;
        if (libraryID === null) return false;
        const release = this._wvJrStill(cv);
        try {
            if (this._wvGfRevealFor) await this._wvGfRevealFor(cv, "library", libraryID);
            if (this._wvGfOpenFeedsFor) await this._wvGfOpenFeedsFor(cv, libraryID);
            // Its library is not in this tree: Zotero's expand would toggle a row that is not there.
            if (wvJrRow(cv, "L" + libraryID) >= 0) {
                if (rowID[0] === "C") { if (cv.expandToCollection) await cv.expandToCollection(parseInt(rowID.slice(1), 10)); }
                else if (rowID[0] !== "L" && cv.expandLibrary) await cv.expandLibrary(libraryID);
            }
        } catch (e) { Zotero.debug("[Weavero] jump room: reach err: " + wvTabSessionErrText(e)); }
        const there = wvJrRow(cv, rowID) >= 0;
        if (!there) release();
        return there;
    }

    /** Both panes held as they look now, before a jump changes them (`headID`: a section to open, nothing held when it is
     *  open already): the tree seen open and not yet selected would move twice. The jump takes the hold over and ends it
     *  (_wvJrGo); the cap does when no jump follows. */
    _wvJrStill(this: WvJrHost, cv: WvJrTree, headID?: string): () => void {
        if (headID !== undefined) {
            const i = wvJrRow(cv, headID);
            if (i < 0 || this._wvJrOpen(cv, headID, i)) return () => {};
        }
        const two = new WvJrTwo();
        return wvHoldViews([cv.itemTreeView && cv.itemTreeView.domEl, cv.domEl], {
            idOf: (i) => (cv.getRow && (cv.getRow(i) || {}).id) || null,
            press: (ev, id, y) => this._wvJrPress(cv, ev, id, y),
        }, () => {
            try {
                const iv = cv.itemTreeView;
                return two.stay({ apart: wvJrApart(cv), load: iv && iv._itemTreeLoadingDeferred, loading: !!iv && iv._loadingDeferredResolved === false, says: wvListSays(iv && iv.domEl) });
            } catch (e) { return false; }
        });
    }

    /** A mouse press on the tree's still copy, on `id`'s row seen `y` px under the top of the list: the user's last word.
     *  Both panes are shown as they are now, that row brought under the pointer, and the press given to it: the release,
     *  a menu, an arrow are then Zotero's own. A row folded away meanwhile: nothing to press. */
    _wvJrPress(this: WvJrHost, cv: WvJrTree, ev: MouseEvent, id: string, y: number) {
        ev.preventDefault();   // the focus is the row's to take
        ev.stopPropagation();
        this._wvJrSay(cv);
        this._bmPlaceEnd(cv);
        wvHoldEnd([cv.itemTreeView && cv.itemTreeView.domEl, cv.domEl]);
        const i = wvJrRow(cv, id), jw = cv.tree ? cv.tree._jsWindow : null, tree = cv.domEl, win = tree ? tree.ownerDocument.defaultView : null;
        if (i < 0 || !jw || !win || !tree) return;
        const to = Math.max(0, this._wvRowPos(jw, i) - y);
        if (!this._wvJrPlace(cv, id, i, to) && jw.scrollTo) jw.scrollTo(to);
        // The pinned parents (pane.ts) are drawn again a frame later: the row itself, under one of them now.
        const el = tree.ownerDocument.elementsFromPoint(ev.clientX, ev.clientY).find((x) => tree.contains(x) && !x.closest(".wv-coll-sticky"));
        if (el) el.dispatchEvent(new win.MouseEvent("mousedown", ev as MouseEventInit));
    }

    /** `rowID`'s row (in the tree already) selected and `topID`'s at the top, both at once and under a still copy of the
     *  two panes; then the items list waited for: the two change in the same frame. False when there is no such row. The
     *  tree rebuilt meanwhile: the top row put back. */
    async _wvJrGo(this: WvJrHost, cv: WvJrTree, rowID: string, topID: string, win: WvJrWin | null | undefined, newest: () => boolean): Promise<boolean> {
        if (this._wvDestroyed) return true;
        const i = wvJrRow(cv, rowID);
        if (i < 0 || typeof cv.selectWait !== "function") return false;
        const t0 = Date.now(), iv = cv.itemTreeView, list = iv && iv.domEl;
        const shows = () => { const r = iv && iv.collectionTreeRows; return !iv || !r || (r.length === 1 && r[0].id === rowID); };
        // Held already: a jump before this one is still loading, its list comes and goes under the copy.
        const release = shows() && !wvListHeld(list) ? () => {} : this._wvJrStill(cv);
        const loaded = cv.selectWait(i);   // selects now, answers when the items are there
        this._bmPlaceRowTop(cv, topID, win);
        let over = false;
        // Too long to stand still: the new row and Zotero's message, together. The message of its own load: after two quick
        // clicks the first one's comes before, and that one's list after it; the same when a link or a key selects another row.
        const look = () => {
            if (over || !win || win.closed || !win.requestAnimationFrame || !wvListHeld(list)) return;   // no copy left: nothing to end
            if (Date.now() - t0 >= JR_STILL_MS && shows() && !wvJrApart(cv) && wvListSays(list)) release();
            else win.requestAnimationFrame(look);
        };
        look();
        const box = () => { const jw = cv.tree ? cv.tree._jsWindow : null; return jw ? jw.targetElement : null; };
        const top = () => { const el = box(); return el ? el.scrollTop : 0; };
        const rows = cv._rows, at = wvJrRow(cv, topID), y = top();
        try {
            await loaded;
            // Zotero shows one collection after the other, and that wait ends at the first select event: after two
            // quick clicks it is the first one's, and during a rebuild there is none. So behind the one in flight.
            const own = newest() && win ? ftViewOwnerOf(win, cv) : null;
            if (own) await ftItemsSettled(own);
            if (newest() && wvJrAgain({ rebuilt: cv._rows !== rows, from: at, to: wvJrRow(cv, topID), scrolled: Math.abs(top() - y) > 1 })) this._bmPlaceRowTop(cv, topID, win);
        }
        finally { over = true; release(); }
        return true;
    }

    /** `rowID`'s row (index `i`) `off` px under the top of its tree, with the room that takes. False when the
     *  list is not one this can hold (not laid out, another shape): the caller scrolls as Zotero does. */
    _wvJrPlace(this: WvJrHost, cv: WvJrTree, rowID: string, i: number, target: number): boolean {
        const jw = cv.tree ? cv.tree._jsWindow : null;
        const el = jw ? jw.targetElement : null, inner = jw ? jw.innerElem : null;
        if (!jw || !el || !inner || !el.isConnected || !el.clientHeight
            || typeof jw.update !== "function" || typeof jw.scrollTo !== "function" || typeof jw.render !== "function") return false;
        const need = wvJrNeed(target, el.clientHeight, wvJrBase(el, inner));
        const st = need > 0 ? this._wvJrAttach(jw, cv, rowID) : JR.get(jw);
        if (!st) {
            // Room enough: Zotero's own scroll, but not its clamp, which stops 8 px (the box's bottom
            // padding) before the end of the scroll range.
            el.scrollTop = target;
            jw.scrollOffset = el.scrollTop;
            jw.render();
            return true;
        }
        st.id = rowID;
        st.off = this._wvRowPos(jw, i) - target;
        st.open = this._wvJrOpen(cv, rowID, i);
        // Grown first and cut after: cut first, the browser would pull the view up on its way.
        wvJrPut(jw, st, Math.max(need, st.room), target);
        wvJrPut(jw, st, need);
        jw.render();
        if (need <= 0) this._wvJrRelease(jw);
        return true;
    }

    /** Row `i` shows rows under it. */
    _wvJrOpen(this: WvJrHost, cv: WvJrTree, id: string, i: number): boolean {
        try {
            // Group Libraries' line is Zotero's 'header' row: Weavero folds it (group-fold.ts).
            if (id === "HG" && this._wvGfBlockEnd) return this._wvGfBlockEnd(cv, i) > i + 1;
            return !!cv.isContainerOpen && !!cv.isContainerOpen(i);
        } catch (e) { return false; }
    }

    /** The state of `jw`'s room, made when it has none: its scroll listener, its size observer and
     *  the two wraps on the list itself (as pane.ts _wvCollHookReveal wraps scrollToRow). */
    _wvJrAttach(this: WvJrHost, jw: WvJrList, cv: WvJrTree, id: string): WvJrState {
        const had = JR.get(jw);
        if (had) return had;
        const el = jw.targetElement as HTMLElement;
        const win = el.ownerDocument.defaultView as (Window & { ResizeObserver?: typeof ResizeObserver }) | null;
        const onScroll = () => { try { this._wvJrScrolled(jw); } catch (e) { Zotero.debug("[Weavero] jump room: scroll err: " + wvTabSessionErrText(e)); } };
        el.addEventListener("scroll", onScroll, { passive: true });
        const ro = win && win.ResizeObserver ? new win.ResizeObserver(() => {
            try { this._wvJrSettle(jw, true); } catch (e) { Zotero.debug("[Weavero] jump room: resize err: " + wvTabSessionErrText(e)); }
        }) : null;
        if (ro) ro.observe(el);
        const own = (k: "scrollTo" | "update") => Object.prototype.hasOwnProperty.call(jw, k);
        const hadTo = own("scrollTo"), hadUp = own("update");
        const origTo = jw.scrollTo as NonNullable<WvJrList["scrollTo"]>, origUp = jw.update as NonNullable<WvJrList["update"]>;
        const self = this;
        // Zotero's scrollTo clamps by its own list height: with the room, by the box's real end.
        const scrollTo = function (this: WvJrList, px: number) {
            const s = JR.get(jw);
            if (!s || s.busy || !(s.room > 0) || !el.clientHeight) return origTo.call(this, px);
            wvJrPut(jw, s, s.room, Math.max(0, Math.min(px, el.scrollHeight - el.clientHeight)));
            const i = wvJrRow(cv, s.id);
            if (i >= 0) s.off = self._wvRowPos(jw, i) - s.top;
            const room = wvJrMelt(s.room, wvJrNeed(s.top, s.view, wvJrBase(el, jw.innerElem as HTMLElement)));
            wvJrPut(jw, s, room);
            if (jw.render) jw.render();
            if (room <= 0) self._wvJrRelease(jw);
        };
        // The list's height is written here, when rows came or went.
        const update = function (this: WvJrList, options?: object) {
            const r = origUp.call(this, options);
            try { self._wvJrSettle(jw, false); } catch (e) { Zotero.debug("[Weavero] jump room: update err: " + wvTabSessionErrText(e)); }
            return r;
        };
        jw.scrollTo = scrollTo;
        jw.update = update;
        const st: WvJrState = {
            cv, id, off: 0, open: false, room: 0, top: el.scrollTop, view: el.clientHeight,
            list: (jw.innerElem as HTMLElement).offsetHeight, busy: false,
            undo: () => {
                el.removeEventListener("scroll", onScroll);
                if (ro) ro.disconnect();
                // Wrapped again since by someone else: ours stays under it and only passes on.
                if (jw.scrollTo === scrollTo) { if (hadTo) jw.scrollTo = origTo; else delete jw.scrollTo; }
                if (jw.update === update) { if (hadUp) jw.update = origUp; else delete jw.update; }
            },
        };
        JR.set(jw, st);
        return st;
    }

    /** The box scrolled: the room cut to what the position still needs. */
    _wvJrScrolled(this: WvJrHost, jw: WvJrList) {
        const st = JR.get(jw);
        const el = jw.targetElement, inner = jw.innerElem;
        if (!st || !el || !inner || !el.clientHeight) return;
        // Other sizes than at the last look: the browser's clamp to a changed list or view, not the user.
        if (el.clientHeight !== st.view || inner.offsetHeight !== st.list) { this._wvJrSettle(jw, true); return; }
        if (Math.abs(el.scrollTop - st.top) <= 0.01) return;
        st.off += st.top - el.scrollTop;
        const room = wvJrMelt(st.room, wvJrNeed(el.scrollTop, st.view, wvJrBase(el, inner)));
        wvJrPut(jw, st, room);
        if (room <= 0) this._wvJrRelease(jw);
    }

    /** The list or the view changed: the row jumped to stays where it is in the view, with the room that
     *  takes now. */
    _wvJrSettle(this: WvJrHost, jw: WvJrList, render: boolean) {
        const st = JR.get(jw);
        const el = jw.targetElement, inner = jw.innerElem;
        // Hidden (a tab switch): its size comes back with it.
        if (!st || st.busy || !el || !inner || !el.isConnected || !el.clientHeight) return;
        const i = wvJrRow(st.cv, st.id);
        // Folded, or gone: no empty pane under one row.
        if (i < 0 || (st.open && !this._wvJrOpen(st.cv, st.id, i))) { this._wvJrRelease(jw); return; }
        st.busy = true;
        try {
            const target = Math.max(0, this._wvRowPos(jw, i) - st.off);
            const need = wvJrNeed(target, el.clientHeight, wvJrBase(el, inner));
            const moved = Math.abs(target - st.top) > 0.01;
            wvJrPut(jw, st, Math.max(need, st.room), target);
            wvJrPut(jw, st, need);
            if ((render || moved) && jw.render) jw.render();
        }
        finally { st.busy = false; }
        if (st.room <= 0) this._wvJrRelease(jw);
    }

    /** `jw`'s room taken away, Zotero's methods given back. The browser clamps the view to the list. */
    _wvJrRelease(jw: WvJrList | null | undefined) {
        const st = jw ? JR.get(jw) : undefined;
        if (!jw || !st) return;
        JR.delete(jw);
        try { st.undo(); } catch (e) {}
        const el = jw.targetElement, inner = jw.innerElem;
        if (inner) inner.style.removeProperty("margin-bottom");
        if (st.room > 0 && el && el.isConnected && el.clientHeight) {
            jw.scrollOffset = el.scrollTop;
            if (jw.render) jw.render();
        }
    }

    /** The room under `cv`'s list now, in px (0: the tree is Zotero's). */
    _wvJrRoomOf(cv: WvJrTree | null | undefined): number {
        const jw = cv && cv.tree ? cv.tree._jsWindow : null;
        const st = jw ? JR.get(jw) : undefined;
        return st ? st.room : 0;
    }
}

const _jrDescriptors = Object.getOwnPropertyDescriptors(_JumpRoomMixin.prototype);
delete (_jrDescriptors as { constructor?: unknown }).constructor;
export const jumpRoomMethods = _jrDescriptors;
