// lib/list-hold -- the items list keeps its look while Zotero loads another one behind it (MJT 2026-12-25 19:28:
// "Can you make it all move at once to the final position?").
//
// Between two collections Zotero empties the items list and writes "Loading items…" (itemTree.jsx
// handleRowModelUpdate, `loading`), then draws the new one: the center changes twice. For a jump, a still copy of
// what the list shows lies over it until the new list is drawn, so the user sees one change. Nothing of Zotero's is
// changed: its load runs underneath as always.
//
// - A load longer than the cap shows Zotero's message after all: never an old list with no sign of work. Not while the
//   list under the copy is of another place than the tree's row: after two quick clicks Zotero loads and draws the first
//   place, then the second (`apart`; LIST_HOLD_MAX_MS at most).
// - A press on the list's copy does nothing, as on the message it covers. On the tree's it is a press on the row seen
//   there (WvHeldPress; jump-room.ts _wvJrPress): the last click wins. Screen readers are told nothing of the copies.
// - The collections tree is held with it (MJT 2026-12-29 09:39: "the time the focus moves in the collections pane ... to
//   the time the center pane is updated"): the row selected and its list are seen in the same frame.
// - One copy per list: a second jump meanwhile keeps the first one's (the list the user still sees), and only the
//   last jump takes it away.
//
// Guard: test/jump-one-step.spec.js, test/unit/list-hold.unit.ts.

import { wvTabSessionErrText } from "./tab-session";
import { wvClearTimeout, wvTimeout } from "./timers";

declare const Zotero: { debug(s: string): void };

export const LIST_HOLD_CLS = "wv-list-held";
/** How long an old list may stand in for a new one. About a second is where a wait starts to need a sign. */
export const LIST_HOLD_MS = 1000;
/** The longest it may, the two panes under it still of two places: Zotero hangs, or asks something in a dialog. */
export const LIST_HOLD_MAX_MS = 5000;

/** The copies stay, `ms` after they were laid: before the cap, and past it while the panes under them are `apart`, which is
 *  asked at each look, before the cap too: it remembers what it saw (lib/jump-room.ts WvJrTwo). */
export function wvHoldStays(ms: number, apart: () => boolean): boolean {
    const two = apart();
    return ms < LIST_HOLD_MS || (ms < LIST_HOLD_MAX_MS && two);
}

/** Who holds what: the last to take it is the only one that can let it go. Pure. */
export class WvHolds<T extends object> {
    private by = new WeakMap<object, { what: T; n: number }>();
    private n = 0;

    /** `make`: what to hold, asked only when nothing is held on `key` yet (null: nothing to hold). */
    take(key: object, make: () => T | null): { what: T; n: number } | null {
        const had = this.by.get(key);
        const what = had ? had.what : make();
        if (!what) return null;
        const h = { what, n: ++this.n };
        this.by.set(key, h);
        return h;
    }

    has(key: object): boolean { return this.by.has(key); }

    /** What `key` has on it let go, whoever holds it. */
    end(key: object): T | null {
        const now = this.by.get(key);
        this.by.delete(key);
        return now ? now.what : null;
    }

    /** `h` let go: what it held, or null when a newer one holds it (or it is gone already). */
    drop(key: object, h: { n: number }): T | null {
        const now = this.by.get(key);
        if (!now || now.n !== h.n) return null;
        this.by.delete(key);
        return now.what;
    }
}

const HOLDS = new WvHolds<HTMLElement>();

/** A mouse press on the still copy of a table with rows: `idOf`, the id of the row of index `i` when the copy is made;
 *  `press`, the press on the row `id`, seen `y` px under the top of the table's body. */
export interface WvHeldPress {
    idOf(i: number): string | null;
    press(ev: MouseEvent, id: string, y: number): void;
}

/** The colour behind `box`: its own, or that of the first box around it that has one (the collections tree has none). */
function backOf(box: Element, win: Window): string {
    for (let el: Element | null = box; el; el = el.parentElement) {
        const c = win.getComputedStyle(el).backgroundColor;
        if (c && c !== "transparent" && !/^rgba\(.*, 0\)$/.test(c)) return c;
    }
    return "transparent";
}

function layer(box: Element, on: boolean): void {
    const st = (box as HTMLElement).style;   // both views' boxes are html:div
    if (on) st.setProperty("isolation", "isolate");
    else st.removeProperty("isolation");
}

/** What the focus changes on a row and in it (_virtualized-table.scss, _svgicon.scss): its colours, the pictures and the fill of its
 *  arrow and icons, the line around it and the margins that make room for that line. */
const FOCUS_LOOK = ["background-color", "background-image", "border-color", "border-style", "border-width", "color", "fill",
    "margin-inline-end", "margin-inline-start", "outline-color", "outline-offset", "outline-style", "outline-width"];

/** `to`, the copy of `from`, looks as `from` does now, whatever has the focus. */
function keepLook(from: Element, to: HTMLElement, win: Window): void {
    const cs = win.getComputedStyle(from);
    for (const p of FOCUS_LOOK) to.style.setProperty(p, cs.getPropertyValue(p));
}

/** A still copy of what `box` (the items view's element) shows, over it. Null when it shows nothing. */
function holdCopy(box: Element, to?: WvHeldPress): HTMLElement | null {
    const doc = box.ownerDocument, win = doc.defaultView;
    if (!win || !box.clientHeight) return null;
    const cover = doc.createElementNS("http://www.w3.org/1999/xhtml", "div") as HTMLElement;
    cover.className = LIST_HOLD_CLS;
    // An id too: the shutdown sweep (_wvStripWindowChrome) takes it away whole, Zotero's class names in it or not.
    cover.id = LIST_HOLD_CLS + "-" + box.id;
    cover.setAttribute("aria-hidden", "true");
    cover.style.cssText = "position: absolute; inset: 0; z-index: 100000; display: flex; overflow: hidden; background: "
        + backOf(box, win) + ";";
    const scrolls: [Element, number, number][] = [], rows: [Element, string][] = [];
    for (const el of Array.from(box.children) as HTMLElement[]) {
        // The message or the table, whichever is on show; not Zotero's drag image, parked outside the view.
        if (!el.matches(".virtualized-table, .items-tree-message") || !el.getClientRects().length) continue;
        const copy = el.cloneNode(true) as HTMLElement;
        // Named as a further library tab's table is: the rules keyed on the table's id draw it too (lib/style.ts
        // wvViewIdsCss), and nothing takes it for the table itself.
        if (el.id) copy.id = el.id.replace(/-(tab-.*|zotero-pane)$/, "") + "-tab-wv-held";
        copy.removeAttribute("tabindex");
        copy.inert = true;   // a press reaches the cover alone
        if (to) for (const r of Array.from(copy.querySelectorAll(".row"))) {
            const n = /-row-(\d+)$/.exec(r.id), id = n ? to.idOf(parseInt(n[1], 10)) : r.getAttribute("data-wv-row-id");
            if (id) rows.unshift([r, id]);   // the pinned parents, drawn last, are over the others
        }
        for (const x of Array.from(copy.querySelectorAll("[id]"))) x.removeAttribute("id");
        for (const x of Array.from(copy.querySelectorAll("[tabindex]"))) x.removeAttribute("tabindex");
        // The copy never has the focus: the rows it changes keep the look they have now -- the selected ones their colours, their
        // arrow and icons (white in a table with the focus: another picture or another fill), the focused one its dotted line.
        const marked = ".row.selected, .row.focused", was = el.querySelectorAll(marked), focus = el.matches(":focus-within");
        copy.querySelectorAll<HTMLElement>(marked).forEach((r, i) => {
            keepLook(was[i], r, win);
            if (!focus) return;
            const wasIn = was[i].querySelectorAll("*");
            r.querySelectorAll<HTMLElement>("*").forEach((x, k) => { keepLook(wasIn[k], x, win); });
        });
        cover.appendChild(copy);
        const body = el.querySelector(".virtualized-table-body"), twin = copy.querySelector(".virtualized-table-body");
        if (body && twin) scrolls.push([twin, body.scrollTop, body.scrollLeft]);
    }
    if (!cover.firstChild) return null;
    box.appendChild(cover);
    // Over the focused row and the column titles (z-index 10000 and 99999, _virtualized-table.scss), yet under the
    // splitter, whose line is drawn on the pane's last pixel: the box is a layer of its own while it is held.
    layer(box, true);
    for (const [el, top, left] of scrolls) { el.scrollTop = top; el.scrollLeft = left; }
    if (to && scrolls.length) cover.addEventListener("mousedown", (ev) => {
        try {
            const at = rows.find(([r]) => { const q = r.getBoundingClientRect(); return ev.clientY >= q.top && ev.clientY < q.bottom && ev.clientX >= q.left && ev.clientX < q.right; });
            if (at) to.press(ev, at[1], at[0].getBoundingClientRect().top - scrolls[0][0].getBoundingClientRect().top);
        } catch (e) { Zotero.debug("[Weavero] list hold: press err: " + wvTabSessionErrText(e)); }
    });
    return cover;
}

/** An old list stands on `box` now. */
export function wvListHeld(box: Element | null | undefined): boolean {
    return !!box && HOLDS.has(box);
}

function drop(box: Element, el: HTMLElement | null): void {
    if (el) { el.remove(); layer(box, false); }
}

/** What each of `boxes` (the items view's element, the collections tree's) shows, held over it until the function given
 *  back is called, or the cap: all let go together, so the user sees one change. `to`: presses on the copy of the last;
 *  `apart`: the panes underneath are of two places now. */
export function wvHoldViews(boxes: (Element | null | undefined)[], to?: WvHeldPress, apart: () => boolean = () => false): () => void {
    const drops: (() => void)[] = [];
    boxes.forEach((box, i) => {
        if (!box) return;
        try {
            const h = HOLDS.take(box, () => holdCopy(box, i === boxes.length - 1 ? to : undefined));
            if (h) drops.push(() => drop(box, HOLDS.drop(box, h)));
        } catch (e) { Zotero.debug("[Weavero] list hold: " + wvTabSessionErrText(e)); }
    });
    const all = () => { for (const f of drops) f(); };
    const t0 = Date.now();
    const cap = () => { if (wvHoldStays(Date.now() - t0, apart)) t = wvTimeout(cap, 30); else all(); };
    let t = wvTimeout(cap, 30);
    return () => { wvClearTimeout(t); all(); };
}

/** The copies over `boxes` taken away now, whoever holds them. */
export function wvHoldEnd(boxes: (Element | null | undefined)[]): void {
    for (const box of boxes) if (box) drop(box, HOLDS.end(box));
}

/** The items view's element `box` has Zotero's own message on show ("Loading items…"), under a copy or not. */
export function wvListSays(box: Element | null | undefined): boolean {
    const m = box ? box.querySelector(":scope > .items-tree-message") : null;
    return !!m && m.getClientRects().length > 0;
}
