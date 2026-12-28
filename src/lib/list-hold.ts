// lib/list-hold -- the items list keeps its look while Zotero loads another one behind it (MJT 2026-12-25 19:28:
// "Can you make it all move at once to the final position?").
//
// Between two collections Zotero empties the items list and writes "Loading items…" (itemTree.jsx
// handleRowModelUpdate, `loading`), then draws the new one: the center changes twice. For a jump, a still copy of
// what the list shows lies over it until the new list is drawn, so the user sees one change. Nothing of Zotero's is
// changed: its load runs underneath as always.
//
// - A load longer than the cap shows Zotero's message after all: never an old list with no sign of work.
// - A press on the copy does nothing, as on the message it covers. Screen readers are told nothing of it.
// - One copy per list: a second jump meanwhile keeps the first one's (the list the user still sees), and only the
//   last jump takes it away.
//
// Guard: test/jump-one-step.spec.js, test/unit/list-hold.unit.ts.

import { wvClearTimeout, wvTimeout } from "./timers";

export const LIST_HOLD_CLS = "wv-list-held";
/** How long an old list may stand in for a new one. About a second is where a wait starts to need a sign. */
export const LIST_HOLD_MS = 1000;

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

    /** `h` let go: what it held, or null when a newer one holds it (or it is gone already). */
    drop(key: object, h: { n: number }): T | null {
        const now = this.by.get(key);
        if (!now || now.n !== h.n) return null;
        this.by.delete(key);
        return now.what;
    }
}

const HOLDS = new WvHolds<HTMLElement>();

/** A still copy of what `box` (the items view's element) shows, over it. Null when it shows nothing. */
function holdCopy(box: HTMLElement): HTMLElement | null {
    const doc = box.ownerDocument, win = doc.defaultView;
    if (!win || !box.clientHeight) return null;
    const cover = doc.createElementNS("http://www.w3.org/1999/xhtml", "div") as HTMLElement;
    cover.className = LIST_HOLD_CLS;
    cover.setAttribute("aria-hidden", "true");
    cover.style.cssText = "position: absolute; inset: 0; z-index: 10; display: flex; overflow: hidden; background: "
        + (win.getComputedStyle(box).backgroundColor || "transparent") + ";";
    const scrolls: [Element, number, number][] = [];
    for (const el of Array.from(box.children) as HTMLElement[]) {
        // The message or the table, whichever is on show; not Zotero's drag image, parked outside the view.
        if (!el.matches(".virtualized-table, .items-tree-message") || !el.getClientRects().length) continue;
        const copy = el.cloneNode(true) as HTMLElement;
        copy.removeAttribute("id");
        copy.removeAttribute("tabindex");
        for (const x of Array.from(copy.querySelectorAll("[id]"))) x.removeAttribute("id");
        for (const x of Array.from(copy.querySelectorAll("[tabindex]"))) x.removeAttribute("tabindex");
        // The copy never has the focus: the selected rows keep the colours they have now.
        const was = el.querySelectorAll(".row.selected"), is = copy.querySelectorAll<HTMLElement>(".row.selected");
        is.forEach((r, i) => {
            const cs = win.getComputedStyle(was[i]);
            r.style.backgroundColor = cs.backgroundColor;
            r.style.color = cs.color;
        });
        cover.appendChild(copy);
        const body = el.querySelector(".virtualized-table-body"), twin = copy.querySelector(".virtualized-table-body");
        if (body && twin) scrolls.push([twin, body.scrollTop, body.scrollLeft]);
    }
    if (!cover.firstChild) return null;
    box.appendChild(cover);
    for (const [el, top, left] of scrolls) { el.scrollTop = top; el.scrollLeft = left; }
    return cover;
}

/** An old list stands on `box` now. */
export function wvListHeld(box: HTMLElement | null | undefined): boolean {
    return !!box && HOLDS.has(box);
}

/** What the items view's element `box` shows, held over it until the function given back is called, or the cap. */
export function wvHoldList(box: HTMLElement | null | undefined, ms: number = LIST_HOLD_MS): () => void {
    if (!box) return () => {};
    try {
        const h = HOLDS.take(box, () => holdCopy(box));
        if (!h) return () => {};
        const drop = () => { const el = HOLDS.drop(box, h); if (el) el.remove(); };
        const t = wvTimeout(drop, ms);
        return () => { wvClearTimeout(t); drop(); };
    } catch (e) { return () => {}; }
}
