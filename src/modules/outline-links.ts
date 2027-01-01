// Module: a link on every place where the text names a figure, a table, an equation or a section (branch figout, MJT 2026-12-27 15:29, "Equation
// numbers behave like 'Fig. 4': hover shows the equation, a click goes there").
//
// Those words have the colour of their kind (outline-marks.ts), so they look like links. Most are: the PDF's own, Zotero's, or the ones
// cite-zones.ts adds after a word such as "Eq.". A bare "(2.3)" had none. Here each of them that no link, citation or other area of the
// page covers gets one, Zotero's own shape (cite-zones.ts _wvCzAddedLink), so that its look, its preview (preview-figure.ts: the
// equation itself) and its click are the reader's.
//
// The places are those of the mentions (lib/doc-mentions.ts), which leave out what may be something else. They go into the page as it is
// composed, after cite-zones.ts's layer, which says why there and how: a page composed again must give the same objects back, or a click
// between two is lost. Zotero 10 composes no page: nothing there.
import { wvDoMeant, wvDoSaid, wvDoWide } from "../lib/doc-mentions";
import { wvDoAll } from "../lib/doc-objects";
import type { WvDocObjects, WvDoMarked } from "../lib/doc-objects";
import { wvLivePlugin } from "../lib/live";
import { wvUnwrap, wvWrap, wvWrapLayers } from "../lib/wrap";
import { wvCloneFor } from "../lib/xray";
import type { OlvReader } from "./outline-objects";

const LAYER = "olvLinks";
interface Overlay { position?: { pageIndex?: unknown; rects?: ArrayLike<ArrayLike<number>>; nextPageRects?: ArrayLike<ArrayLike<number>> } | null }
interface RdPage { overlays?: ArrayLike<Overlay>; [k: string]: unknown }
interface DocData { _composePage?: unknown }
interface View { _documentData?: DocData }
/** What a document's pages get, and the links made so far, by place. */
const links: WeakMap<object, { objs: WvDocObjects; made: Map<string, unknown> }> = new WeakMap();

/** What is left of the words `boxes` after the number before theirs in the list: the longest of `places` that starts where they do and ends
 *  before. None: nothing. */
export function wvOlvAfter(boxes: number[][], places: readonly number[][][]): number[][] {
    let left: number[][] = [];
    for (const p of places) {
        const k = p.length - 1, a = p[k], b = boxes[k];
        // The same boxes, but the last, which may go on.
        if (!b || a[0] !== b[0] || a[1] !== b[1] || Math.min(a[4], b[4]) <= Math.max(a[2], b[2]) || p.slice(0, k).some((x, i) => x.join() !== boxes[i].join())) continue;
        if (a[3] >= b[3] - 1 && boxes.length === p.length) continue;
        const rest = [...(b[3] - a[3] > 3 ? [[b[0], a[3] + 2, b[2], b[3], b[4]]] : []), ...boxes.slice(k + 1)];
        if (!left.length || wvDoWide(rest) < wvDoWide(left)) left = rest;
    }
    return left;
}

/** The places on page `page` that name one of `objs` and that none of the areas `taken` ([x1, y1, x2, y2]) touches: one for the same
 *  words (a range's), the reader having no way to choose between two links there. Of a list where another number has its link ("(2.1)
 *  and (3.2)", the first linked by the PDF), the part after the number before it. */
export function wvOlvUnlinked(objs: WvDocObjects, page: number, taken: readonly number[][]): Array<{ o: WvDoMarked; rects: number[][] }> {
    const out: Array<{ o: WvDoMarked; rects: number[][] }> = [];
    const over = (a: readonly number[], b: readonly number[]) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.5;
    const same = new Map<string, WvDoMarked[]>();
    for (const o of wvDoAll(objs)) {
        for (const boxes of o.refs.flatMap(wvDoSaid)) if (boxes.some((b) => b[0] === page)) same.set(boxes.join("|"), [...(same.get(boxes.join("|")) || []), o]);
    }
    const places = [...same.keys()].map((k) => k.split("|").map((b) => b.split(",").map(Number)));
    let at = 0;
    for (const os of same.values()) {
        const o = wvDoMeant(os, () => 0), boxes = places[at++];
        const on = (list: number[][]) => list.filter((b) => b[0] === page).map((b) => b.slice(1, 5)), free = (rects: number[][]) => rects.length > 0 && !rects.some((r) => taken.some((t) => over(r, t)));
        const rects = [on(boxes), on(wvOlvAfter(boxes, places))].find(free);
        if (o && rects) out.push({ o, rects });
    }
    return out;
}

export class OutlineLinksMixin {
    // The plugin's methods this bundle calls (refs.ts, cite-zones.ts).
    declare _wvWireTag: () => string;
    declare _wvRefsViews: (reader: unknown) => View[];
    declare _wvCzRecompose: (dd: unknown, opts?: { quiet?: boolean }) => void;
    declare _wvCzRefreshDoc: (dd: DocData) => void;

    /** `objs`: what the document of `reader` has; null: its links go. */
    _wvOlvLinks(reader: OlvReader, objs: WvDocObjects | null): void {
        for (const v of this._wvRefsViews(reader)) {
            const dd = v._documentData;
            if (!dd || typeof dd._composePage !== "function") continue;
            if (!objs) {
                links.delete(dd);
                if (wvUnwrap(dd, "_composePage", LAYER)) this._wvCzRecompose(dd, { quiet: true });
                continue;
            }
            const had = links.get(dd), tag = this._wvWireTag();
            if (had && had.objs === objs && wvWrapLayers(dd, "_composePage").some((l) => l.layer === LAYER && l.tag === tag)) continue;
            // The same document with its sections, come later: a link made for a figure stays that one.
            links.set(dd, { objs, made: had && had.objs.figures === objs.figures ? had.made : new Map() });
            wvWrap(dd, "_composePage", LAYER, tag, (orig: (this: DocData, ...a: unknown[]) => unknown) => function (this: DocData, ...args: unknown[]) {
                const page = orig.call(this, ...args);
                try {
                    const lp = wvLivePlugin() as OutlineLinksMixin | null, more = lp && lp._wvOlvLinked(dd, page, Number(args[0]));
                    if (more) return more;
                }
                catch (e) { Zotero.logError(e as Error); }
                return page;
            });
            this._wvCzRefreshDoc(dd);
        }
    }

    /** `page` (number `n` of the document `dd`) with the links it lacks; null: none. */
    _wvOlvLinked(dd: DocData, page: unknown, n: number): unknown {
        const Cu = Components.utils, st = links.get(dd), pg = page && typeof page === "object" ? Cu.waiveXrays(page) as RdPage : null;
        if (!st || !pg || !pg.overlays) return null;
        const taken: number[][] = [], had = pg.overlays;
        const take = (rects?: ArrayLike<ArrayLike<number>>) => { for (let i = 0; rects && i < rects.length; i++) taken.push([0, 1, 2, 3].map((k) => Number(rects[i][k]))); };
        for (let i = 0; i < had.length; i++) {
            const p = had[i] && had[i].position, on = p ? Number(p.pageIndex) : -1;
            if (p && on === n) take(p.rects);
            else if (p && on + 1 === n) take(p.nextPageRects);
        }
        const add = wvOlvUnlinked(st.objs, n, taken);
        if (!add.length) return null;
        const g = Cu.getGlobalForObject(page as object), W = Cu.waiveXrays(g) as unknown as { Array: new () => unknown[]; Object: new () => RdPage };
        const list = Cu.waiveXrays(new W.Array()), out = Cu.waiveXrays(new W.Object());
        for (let i = 0; i < had.length; i++) list.push(had[i]);
        for (const { o, rects } of add) {
            const key = n + "|" + rects.join("|");
            let link = st.made.get(key);
            if (!link) {
                link = Cu.waiveXrays(wvCloneFor({ type: "internal-link", source: "matched", position: { pageIndex: n, rects }, destinationPosition: { pageIndex: o.page, rects: [o.rect.slice()] }, _wvCiteAdded: true, _wvOlvLink: true }, g));
                st.made.set(key, link);
            }
            list.push(link);
        }
        for (const k of Object.keys(pg)) out[k] = pg[k];
        out.overlays = list as Overlay[];
        return out;
    }
}

const _outlineLinksDescriptors = Object.getOwnPropertyDescriptors(OutlineLinksMixin.prototype);
delete (_outlineLinksDescriptors as { constructor?: unknown }).constructor;
export const outlineLinksMethods = _outlineLinksDescriptors;
