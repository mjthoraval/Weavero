// A drag handle between two side-by-side parts of a page (ppcols140, MJT 2026-12-20 15:26 on the researcher
// page: "The two parts should occupy around half of the width, with an option to resize"; 15:30 on its
// Publications: "The item pane of the researcher card should also get the option to resize its width").
// One gesture and one look for every such handle, the Researchers tab's own splitter's (people-pane.ts
// _wvPeoplePaneWire, Zotero's item-pane model): a pointer drag moves the split (the pointer captured, the
// value clamped while it moves), the release keeps it, a double-click puts the default back -- or, for a handle with a
// `fold` (colfold140), folds its part and brings it back, as Zotero's item-pane splitter. The handle
// costs no room of its own (design skill 1.3): it IS the gap between the two parts, a grid column of the
// gap's width, transparent at rest as Zotero's own splitters (scss/components/_splitter.scss: `background:
// transparent`, the line being the panes' borders), the Researchers splitter's --fill-quinary band under the
// pointer and while dragged.
//
// Its listeners are plain ones on the handle itself: the handle is the page's own node, rebuilt with every
// draw of the page and gone with it (as the Researchers splitter's), never a long-lived target (src-ts-core.md,
// wvListen). The callbacks resolve the live plugin themselves.

import { wvHtmlEl } from "./dom";
import { wvStr } from "./l10n";

/** What a handle moves. `at` turns a pointer's clientX (a row handle: its clientY, the second argument) into the
 *  value (unclamped); `clamp` keeps it where
 *  neither part collapses; `show` draws a value during the drag; `keep` stores the released one; `reset`
 *  (double-click) puts the default back. `fold` (colfold140, MJT 2026-12-22 13:20: "a quick way to collapse this
 *  pane"): the part folds away whole -- `on` whether it is folded, `past` whether a pointer's value (unclamped) is
 *  under the threshold, `set` folds or unfolds it; the double-click is then the fold's, not `reset`'s. `slop`: the
 *  handle is clicked too (pillarrow140) -- a press that travels less than that many px moves nothing and is a click,
 *  the handle's own business, and it has no double-click. */
export interface WvSplitDriver {
    at(clientX: number, clientY: number): number;
    clamp(v: number): number;
    show(v: number): void;
    keep(v: number): void;
    reset?(): void;
    fold?: { on(): boolean; past(v: number): boolean; set(on: boolean): void };
    slop?: number;
}

/** Which lines move (MJT 2026-12-20 22:53: "It should be more clear which lines can be moved to resize the panes"),
 *  for every splitter of the Researchers tab, one rule: this file's `.wv-split` (the page's row split, its two
 *  column splits), the left pane's `.wv-pp-sidesplit` (people-table.ts) and the details pane's `.wv-pp-splitter`
 *  (people-pane.ts). At rest Zotero's 1-px line stays, and a grip sits at its middle: two 1-px bars 16 px long, one
 *  each side of the line, --fill-tertiary (`::after`, never under the pointer's events). Under the pointer and while
 *  dragged, the line is 2 px of Zotero's accent (--color-accent; `::before`). A departure from Zotero, whose
 *  splitters have no grip, on MJT's word above. A column `.wv-split` (a gap between two parts, no border) draws its
 *  1-px line itself, the same colour as the others' (--fill-quarternary). The collapsed details pane's splitter
 *  (a line at the tab's end) has neither. */
const WV_SPLIT_GRIP_CSS = `
.wv-split::before, .wv-split::after, .wv-pp-sidesplit::before, .wv-pp-sidesplit::after, .wv-pp-splitter::before, .wv-pp-splitter::after {
  content: ""; position: absolute; pointer-events: none; box-sizing: border-box; }
.wv-split:not([data-wv-split-dir="row"])::before { top: 0; bottom: 0; inset-inline-start: calc(50% - 1px); width: 1px; background: var(--fill-quarternary, rgba(127,127,127,.3)); }
.wv-pp-sidesplit::before { top: 0; bottom: 0; inset-inline-start: -1px; width: 2px; }
.wv-pp-splitter::before { top: 0; bottom: 0; inset-inline-end: -1px; width: 2px; }
.wv-split[data-wv-split-dir="row"]::before { inset-inline: 0; top: -1px; height: 2px; }
.wv-split:not([data-wv-split-dir="row"])::after, .wv-pp-sidesplit::after, .wv-pp-splitter::after {
  top: calc(50% - 8px); height: 16px; width: 3px; border-inline: 1px solid var(--fill-tertiary, rgba(127,127,127,.55)); }
.wv-split:not([data-wv-split-dir="row"])::after { inset-inline-start: calc(50% - 2px); }
.wv-pp-sidesplit::after { inset-inline-start: -2px; }
.wv-pp-splitter::after { inset-inline-end: -2px; }
.wv-split[data-wv-split-dir="row"]::after { inset-inline-start: calc(50% - 8px); width: 16px; top: -2px; height: 3px; border-block: 1px solid var(--fill-tertiary, rgba(127,127,127,.55)); }
.wv-split:not([data-wv-split-dir="row"]):is(:hover, [data-wv-split-drag])::before { width: 2px; }
:is(.wv-split, .wv-pp-sidesplit, .wv-pp-splitter):is(:hover, [data-wv-split-drag], [data-wv-pp-drag])::before { background: var(--color-accent, AccentColor); }
.wv-pp-root[data-wv-pp-pane-collapsed="true"] > .wv-pp-splitter::before, .wv-pp-root[data-wv-pp-pane-collapsed="true"] > .wv-pp-splitter::after { content: none; }
`;

/** A splitter's tooltip, one line (DEC-41): what a drag does, and a double-click's when it has one (`dbl`: "reset" puts
 *  the default back, "collapse" collapses the pane, "expand" brings it back, "none"). */
export function wvSplitTip(el: Element, dbl: "reset" | "collapse" | "expand" | "none"): void {
    el.setAttribute("title", wvStr("weavero-split-tip", { dbl }, null));
}

/** The handle's look, for a scope (one copy of the rules; the handle is `.wv-split`). A ROW handle
 *  (`data-wv-split-dir="row"`, between a part above and a part below; psplit140, MJT 2026-12-20 21:48) is Zotero's
 *  own horizontal splitter (MJT 2026-12-20 22:17, "should look and behave as Zotero's own splitters"; the item pane's
 *  and the context pane's, scss/components/_splitter.scss), as the Researchers' left pane's (people-table.ts
 *  .wv-pp-sidesplit): a transparent band of --draggable-size (5 px compact, 8 comfortable) whose 1-px top border,
 *  `--material-border-quarternary` (scss/abstracts/_mixins.scss: 1px solid --fill-quarternary), is the line between
 *  the parts; the band hangs below the line over the part below (its bottom margin gives the room back), so it takes
 *  the line's 1 px (the grid's track); ns-resize, Gecko's splitter cursor; no band drawn under the pointer. */
export const WV_SPLIT_CSS = `
.wv-split { position: relative; align-self: stretch; min-width: 0; cursor: ew-resize; touch-action: none; user-select: none; }
.wv-split[data-wv-split-dir="row"] { --wv-split-drag: 5px; align-self: start; height: var(--wv-split-drag); min-height: 0; box-sizing: border-box;
  margin-block: 0 calc(1px - var(--wv-split-drag)); z-index: 1; cursor: ns-resize; background: transparent;
  border-top: var(--material-border-quarternary, 1px solid rgba(127,127,127,.3)); }
[zoteroUIDensity="comfortable"] .wv-split[data-wv-split-dir="row"] { --wv-split-drag: 8px; }
${WV_SPLIT_GRIP_CSS}
`;

/** A handle (`.wv-split`, role separator) appended to `parent`, its `key` in `data-wv-split`; `row`: between a part
 *  above and a part below (a horizontal separator, dragged up and down). */
export function wvSplitHandle(doc: Document, parent: Element, key: string, label: string, row?: boolean): HTMLElement {
    const h: HTMLElement = wvHtmlEl(doc, "div", "wv-split", undefined, parent);
    h.setAttribute("data-wv-split", key);
    h.setAttribute("role", "separator");
    h.setAttribute("aria-orientation", row ? "horizontal" : "vertical");
    if (row) h.setAttribute("data-wv-split-dir", "row");
    h.setAttribute("aria-label", label);
    wvSplitTip(h, "reset");
    return h;
}

/** The drag and the double-click on `handle`. With a `fold`: a drag let go under its threshold folds the part (until
 *  then it stops at its floor), a drag from the folded state brings it back once past the threshold. Returns whether the
 *  last press was a drag, for the click that ends it (asked once). */
export function wvSplitWire(handle: HTMLElement, d: WvSplitDriver): () => boolean {
    let drag: { id: number; v: number | null; shut?: boolean; x: number; y: number; moved: boolean } | null = null;
    let dragged = false;
    handle.addEventListener("pointerdown", (e: PointerEvent) => {
        if (e.button !== 0) return;
        try { handle.setPointerCapture(e.pointerId); } catch (er) {}
        drag = { id: e.pointerId, v: null, x: e.clientX, y: e.clientY, moved: !d.slop };
        dragged = false;
        if (drag.moved) handle.setAttribute("data-wv-split-drag", "true");
        e.preventDefault();
    });
    handle.addEventListener("pointermove", (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!drag.moved) {
            if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (d.slop || 0)) return;
            drag.moved = true;
            handle.setAttribute("data-wv-split-drag", "true");
        }
        dragged = true;
        try {
            const raw = d.at(e.clientX, e.clientY);
            if (d.fold) {
                drag.shut = d.fold.past(raw);
                if (drag.shut) {
                    drag.v = null;
                    if (!d.fold.on()) d.show(d.clamp(raw));
                    return;
                }
                if (d.fold.on()) d.fold.set(false);
            }
            const v = d.clamp(raw);
            drag.v = v;
            d.show(v);
        } catch (er) {}
    });
    const end = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return;
        const v = drag.v, shut = !!drag.shut;
        drag = null;
        handle.removeAttribute("data-wv-split-drag");
        try { handle.releasePointerCapture(e.pointerId); } catch (er) {}
        if (v != null) { try { d.keep(v); } catch (er) {} }
        else if (shut && d.fold) { try { d.fold.set(true); } catch (er) {} }
    };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    if (!d.slop) handle.addEventListener("dblclick", () => {
        try {
            if (d.fold) d.fold.set(!d.fold.on());
            else if (d.reset) d.reset();
        } catch (er) {}
    });
    return () => { const was = dragged; dragged = false; return was; };
}

/** What marks a handle, or the family tree's view, while it is dragged: this file's, the Researchers' two pane splitters'
 *  (people-pane.ts, people-table.ts), the tree's panning (people-lineage.ts). */
const DRAGGED = "[data-wv-split-drag], [data-wv-pp-drag], [data-wv-lt-drag]";
const held = new WeakMap<Element, Map<string, () => void>>();

/** Whether a redraw of `scope` must wait: something in it is being dragged. The drag lives in the dragged node; drawn
 *  again under the pointer, the node is out of the page, its next move is measured on a part of width 0, and the width
 *  under the pointer is lost (full193, 2026-12-23: 281 px kept for 492). `draw` then runs once, at the drag's end, after
 *  the handle has kept its value; asked again meanwhile under the same `key`, the last one runs.
 *  Guard: test/people-drag-redraw.spec.js. */
export function wvSplitHold(scope: Element | null, key: string, draw: () => void): boolean {
    const h = scope && scope.querySelector(DRAGGED);
    if (!h) return false;
    const was = held.get(h);
    if (was) { was.set(key, draw); return true; }
    const waits = new Map([[key, draw]]);
    held.set(h, waits);
    // Added after the handle's own listeners, so run after them. The capture lost without a release ends a drag too.
    const ENDS = ["pointerup", "pointercancel", "lostpointercapture"];
    const end = () => {
        for (const t of ENDS) h.removeEventListener(t, end);
        held.delete(h);
        for (const f of waits.values()) { try { f(); } catch (e) { Zotero.debug("[Weavero] held redraw err: " + (e instanceof Error ? e.message : "")); } }
    };
    for (const t of ENDS) h.addEventListener(t, end);
    return true;
}

/** Whether `el` lays out right to left (the start side is then on the right). */
export function wvSplitRtl(el: Element): boolean {
    try {
        const w = el.ownerDocument && el.ownerDocument.defaultView;
        return !!w && w.getComputedStyle(el).direction === "rtl";
    } catch (e) { return false; }
}
