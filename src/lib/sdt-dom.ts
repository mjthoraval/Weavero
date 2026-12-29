// Reading Mode's page (zotero/reader src/dom/sdt/lib/renderer.ts) read by the paths of the structure data: the element of
// a block, the letters of a run of text. Every block has `data-ref-path` ("12", "14.2"), every run in it a span with
// `data-text-index`, its index in the block. A paragraph cut by a page's end is one element, its later parts being spans with
// a path of their own, so a run belongs to the NEAREST path over it. Pure DOM (test/unit/sdt-dom.unit.ts).
import type { WvDoSpan } from "./doc-mentions";

/** The blocks of `doc` by path, in one pass: a book has thousands. */
export function wvSdBlocks(doc: Document): Map<string, Element> {
    const out = new Map<string, Element>();
    for (const el of doc.querySelectorAll("[data-ref-path]")) {
        const path = el.getAttribute("data-ref-path");
        if (path && !out.has(path)) out.set(path, el);
    }
    return out;
}

/** The span of the run `span` names, null without one (a block that is not shown). */
export function wvSdRun(blocks: ReadonlyMap<string, Element>, span: WvDoSpan): Element | null {
    const block = blocks.get(span.path);
    if (!block) return null;
    for (const el of block.querySelectorAll('[data-text-index="' + span.run + '"]')) if (el.closest("[data-ref-path]") === block) return el;
    return null;
}

/** The letters of `span` in its run `el`; null when they are not there. The run may have lost its last hyphen (renderer.ts
 *  dropTrailingHyphen), never more: a range is cut to what there is. */
export function wvSdRange(el: Element, span: WvDoSpan): Range | null {
    const doc = el.ownerDocument, walk = doc.createTreeWalker(el, 4 /* SHOW_TEXT */);
    let at = 0, start: [Node, number] | null = null, end: [Node, number] | null = null;
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const len = (n.nodeValue || "").length;
        if (!start && span.from < at + len) start = [n, span.from - at];
        if (start) end = [n, Math.min(len, span.to - at)];
        at += len;
        if (at >= span.to) break;
    }
    if (!start || !end) return null;
    const r = doc.createRange();
    r.setStart(start[0], start[1]);
    r.setEnd(end[0], end[1]);
    return r.collapsed ? null : r;
}

/** The place of `spans` as the reader's own position in Reading Mode (reader types.ts SDTPosition), from the first letter to
 *  the last. */
export function wvSdPosition(spans: readonly WvDoSpan[]): { start: number[]; end: number[] } | null {
    const a = spans[0], z = spans[spans.length - 1], path = (s: WvDoSpan) => s.path.split(".").map(Number);
    return a ? { start: [...path(a), a.run, a.from], end: [...path(z), z.run, z.to] } : null;
}

/** Which of the areas `rects` has the point, a little around them. */
export function wvSdOver(rects: ArrayLike<{ left: number; top: number; right: number; bottom: number }>, x: number, y: number): boolean {
    return Array.from(rects).some((r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1);
}
