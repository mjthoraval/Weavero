// The order of a short list of papers in the Connections section (connections.ts), said in its line and changed there
// (secsort149; MJT 2026-12-26, "I need to have some way to tell me what is the sort order used here"): the control and the
// orders of the whole lists (list-filter.ts), whose list this is, some of its rows left out. The choice is one for the few
// rows and for "Show All": `weavero.listSort.connReferences`, the paper's order until another is chosen, and `.connCiting`, "mine".
//
// The lines are made anew at each drawing: what the order is worked out with stays at an element of the section's body, one
// a kind, that nobody sees.

import { wvHtmlEl } from "../lib/dom";
import { wvConnPick } from "../lib/conn-section";
import type { WvLfOrderSpec } from "../lib/list-filter";
import type { WvLfList, WvLfView } from "./list-filter";
import type { WvLfCount } from "./list-count";
import type { WvRowKeep } from "../lib/row-keep";
import type { WvRefsChipState } from "./refs";
import type { WvConnKind, WvConnRow } from "./connections-api";

const ANCHOR = "wv-conn-sorter";
export const WV_CONN_SORT_CSS = `
.${ANCHOR} { position: absolute; width: 1px; height: 1px; visibility: hidden; pointer-events: none; }
.wv-conn .wv-conn-line > .wv-lf-sortbox + .wv-refs-chips { margin-inline-start: 4px; }
.wv-conn-rows[data-wait] > .wv-refs-sec-row { visibility: hidden; }
/* What gives way (lib/section-head.ts wvShSortFit). */
.wv-lf-sortbox[data-wv-short] > .wv-lf-sortdrop > :is(.wv-lf-sortlab, .wv-lf-sortcaret), .wv-lf-sortbox[data-wv-short="arrow"] > .wv-lf-sortdir { display: none; }
.wv-lf-sortbox[data-wv-short] > .wv-lf-sortdrop { padding-inline: 3px; }
.wv-lf-sortbox[data-wv-short="arrow"] > .wv-lf-sortdrop.wv-lf-sortdrop.wv-lf-sortdrop { border-radius: 10px; }
.wv-lf-sortbox[data-wv-short] > .wv-lf-sortdrop > .wv-lf-sortic { display: inline-flex; }
.wv-lf-sortic > svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: round; }
`;

/** `list` as the Connections section shows it, a few rows or whole: an order of its own, one for both, and until one is
 *  chosen the paper's for its references (MJT 2026-12-31, "I would expect the order in the paper to be the default"), numbered
 *  or not, and the user's papers first for those that cite it. */
export function wvLfInConn(body: Element, list: WvLfList): WvLfList {
    if (!body.closest(".wv-conn, .wv-conn-sorter")) return list;
    const refs = list.kind === "references";
    return { ...list, kind: refs ? "connReferences" : "connCiting", words: list.kind, first: refs ? "paper" : "mine", sorts: ["mine", ...list.sorts] };
}

/** The parts of the live instance read here. */
interface SortHost {
    _wvRefsDocRows(reader: unknown): object | null;
    _wvRefsLfList(body: Element, reader: unknown, data: unknown, todo: unknown[], st: WvRefsChipState): WvLfList;
    _wvCbWorksOf(item: Zotero.Item): unknown;
    _wvCbLfList(item: Zotero.Item, works: unknown, chips: null, src: null, keep: WvRowKeep): WvLfList;
    _wvLfSortOf(list: WvLfList): WvLfOrderSpec;
    _wvLfView(body: Element, doc: Document, list: WvLfList): WvLfView;
    _wvLfBareSig(anchor: Element): string;
    _wvLfBarePut(anchor: Element, at: Element): void;
    _wvLfSectionDestroy(body: Element): void;
}

/** The few rows a line shows; `sig`: what its control says; `put`: it is drawn in the head over `under`; `wait`: their order is
 *  being worked out and none was shown yet, so these only hold the place, unseen. */
export interface WvConnFew { rows: WvConnRow[]; sig: string; put: ((under: Element) => void) | null; wait?: boolean; busy?: boolean; count?: ((row: unknown) => WvLfCount) | null }

/** The rows last shown, by the element that keeps the order: they stay while a long list's order is worked out in slices, so
 *  that no row moves under the pointer before the order is there, and then once. */
const shown: WeakMap<Element, { item: number; keys: string[] }> = new WeakMap();

/** The first `o.max` of `rows`, `item`'s of `kind`, in the order chosen. `o.of`: what left them of the whole list, as text;
 *  `o.reader`: whose references they are. */
export function wvConnFew(P0: object, body: HTMLElement, item: Zotero.Item, kind: WvConnKind, rows: WvConnRow[], o: { max: number; of: string; reader: unknown }): WvConnFew {
    const plain = (): WvConnRow[] => wvConnPick(rows, o.max);
    if ((kind !== "references" && kind !== "citing") || rows.length < 2) return { rows: plain(), sig: "", put: null };
    const P = P0 as SortHost, doc = body.ownerDocument;
    const at = body.querySelector(`:scope > .${ANCHOR}[data-kind="${kind}"]`) || wvHtmlEl(doc, "span", ANCHOR) as Element;
    // Before what is seen: the body's last element is the one that keeps the room of a locked section (lib/pane-hold.ts roomIn).
    if (!at.parentNode) body.prepend(at);
    at.setAttribute("data-kind", kind);
    at.setAttribute("aria-hidden", "true");
    const list = sectionList(P, at, item, kind, o);
    if (!list) return { rows: plain(), sig: "", put: null };
    Object.assign(list, { rows: rows.map((r) => r.raw), total: rows.length, bare: true, redraw: "_wvConnSecSorted", variant: list.variant + "|" + o.of + "|" + rows.length });
    const view = P._wvLfView(at, doc, list);
    let few: WvConnRow[], wait = false;
    // "mine" too while OpenAlex is asked: the order that was there stays (list-filter.ts).
    if (P._wvLfSortOf(list).field === "mine" || view.by === "mine") few = plain();
    else if (view.busy) {
        const was = shown.get(at), by = new Map(rows.map((r) => [r.key, r]));
        few = (was && was.item === item.id ? was.keys : []).map((k) => by.get(k)).filter((r): r is WvConnRow => !!r);
        if (!few.length) { few = plain(); wait = true; }
    }
    else {
        const of = new Map(rows.map((r) => [r.raw as unknown, r]));
        few = view.rows.slice(0, o.max).map((r) => of.get(r)).filter((r): r is WvConnRow => !!r);
    }
    if (!view.busy) shown.set(at, { item: item.id, keys: few.map((r) => r.key) });
    const count = view.count || null;
    return { rows: few, count, sig: P._wvLfBareSig(at) + (wait ? "|wait" : "") + (count ? "|" + few.map((r) => count(r.raw).text).join() : ""), put: (under) => P._wvLfBarePut(at, under), wait, busy: view.busy };
}

/** The whole list as its section hands it to the sort. */
function sectionList(P: SortHost, at: Element, item: Zotero.Item, kind: "references" | "citing", o: { of: string; reader: unknown }): WvLfList | null {
    if (kind === "references") {
        const data = o.reader ? P._wvRefsDocRows(o.reader) : null;
        return data && wvLfInConn(at, P._wvRefsLfList(at, o.reader, data, [], { inc: [], exc: [] }));
    }
    const works = P._wvCbWorksOf(item);
    // Kept by a filter, a row's facet has its place in the whole list (cited-by.ts _wvCbLfList).
    return works ? wvLfInConn(at, P._wvCbLfList(item, works, null, null, { sig: o.of, pass: () => true, clear: () => {}, counts: { pdf: 0, nopdf: 0, web: 0, away: 0 } })) : null;
}

/** `body` goes, or the plugin. */
export function wvConnSortDrop(P: object, body: Element): void {
    for (const at of Array.from(body.querySelectorAll(":scope > ." + ANCHOR))) { (P as SortHost)._wvLfSectionDestroy(at); at.remove(); }
}
