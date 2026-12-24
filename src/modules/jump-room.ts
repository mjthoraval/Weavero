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
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.
// Guard: test/jump-room.spec.js, test/unit/jump-room.unit.ts.

import { wvJrNeed, wvJrMelt } from "../lib/jump-room";
import { wvTabSessionErrText } from "../lib/tab-session";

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
    tree?: { _jsWindow?: WvJrList | null } | null;
}

/** What the other modules call here. */
export interface WvJrCalls {
    _wvJrPlace?(cv: WvJrTree, rowID: string, i: number, target: number): boolean;
    _wvJrRelease(jw: WvJrList | null | undefined): void;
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
    _wvRowPos(jw: unknown, i: number): number;
    _wvGfHeaderIndex?(cv: unknown): number;
    _wvGfBlockEnd?(cv: unknown, h: number): number;
    _wvJrOpen(cv: WvJrTree, id: string, i: number): boolean;
    _wvJrSettle(jw: WvJrList, render: boolean): void;
    _wvJrScrolled(jw: WvJrList): void;
    _wvJrAttach(jw: WvJrList, cv: WvJrTree, id: string): WvJrState;
    _wvJrRelease(jw: WvJrList | null | undefined): void;
}

const JR: WeakMap<object, WvJrState> = new WeakMap();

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
