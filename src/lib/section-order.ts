// The item pane's sections put in the user's order with the fewest moves.
//
// When one section is not in its place, Zotero takes out and puts back every one (itemDetails.js initPaneOrder: each is prepended). As a tab
// opens one always is: a plugin's section is made after Zotero's own and saved between them, Weavero's Graphical Abstract and Connections
// among them. Every section then starts again, each field of Info too, and the window is laid out for it: up to 250 to 430 ms in the
// recordings of 2026-12-30, with lib/page-away.ts not yet there. Here only what is not in its place moves; the others stay as drawn, as they
// do when the user moves one (changePaneOrder).
//
// RETIRE WHEN initPaneOrder no longer prepends every section. Nothing is installed on a Zotero whose code has another shape.
// Guards: test/unit/order-moves.unit.ts, test/section-order.spec.js.

import { wvOrderMoves } from "./order-moves";
import { wvWrap } from "./wrap";

type Method = (...args: unknown[]) => unknown;
interface Details extends HTMLElement { _paneParent?: Element | null; getPanes?: () => HTMLElement[] }

export function wvSectionOrderWire(win: unknown, tag: string): void {
    const w = win as { customElements: { get(name: string): { prototype: object } | undefined } };
    const proto = w.customElements.get("item-details")?.prototype as (Record<string, unknown> & { _wvWraps?: Record<string, { native?: unknown } | undefined> }) | undefined;
    const native = proto && (proto._wvWraps?.initPaneOrder?.native || proto.initPaneOrder);
    if (!proto || typeof native !== "function" || !/_paneParent\.prepend\(panes\[idx\]\)/.test(Function.prototype.toString.call(native))) return;
    wvWrap(proto, "initPaneOrder", "sectionOrder", tag, (orig: Method) => function (this: Details, ...args: unknown[]) {
        const parent = this._paneParent, order = args[0], byID = new Map<string, HTMLElement>();
        const panes = this.getPanes?.() || [];
        for (const p of panes) { const id = p.dataset.pane || ""; if (!byID.has(id)) byID.set(id, p); }
        if (!parent || !Array.isArray(order) || byID.size !== panes.length || panes.some((p) => p.parentNode !== parent)) return orig.call(this, ...args);
        const first = Array.from(new Set(order as string[])).map((id) => byID.get(id)).filter((p): p is HTMLElement => !!p), known = new Set(first), now = panes.filter((p) => known.has(p));
        // In order among themselves: Zotero moves nothing, wherever the others are.
        if (first.every((p, i) => p === now[i])) return undefined;
        for (const { node, before } of wvOrderMoves<Node>(Array.from(parent.childNodes), first)) parent.insertBefore(node, before);
        return undefined;
    });
}
