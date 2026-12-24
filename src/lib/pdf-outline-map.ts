// Weavero's outline -> the outline of a PDF file (issue #71, node K2 of the plan
// of 2026-12-09). Pure: no Zotero object, no pdf.js object, no file. The caller
// passes the outline as Weavero stores it (a flat list with `indentLevel`) and
// each page's visible box and rotation; the writer gets a tree whose every entry
// has a destination it can write as is.
//
// What a PDF asks for that Weavero's list does not guarantee is put right here,
// and every change is reported in `fixes`, so that the dialog can say it:
//  - a level that skips one or more ("1" then "1.1.1") is lowered to the next one
//    down. Two entries with the same stored level under the same parent stay
//    siblings, whatever that level is;
//  - a page outside the document goes to its first or last page;
//  - a point outside the visible page (CropBox) goes to its nearest edge;
//  - a title with line breaks or control characters goes on one line; an empty
//    one gets `untitled` (never dropped: it may have children);
//  - an entry with no usable place keeps its title and its children, with no link.
//
// Positions. Weavero's rects are in the page's own coordinates (PDF points, origin
// at the bottom left, before rotation), which is also what a destination uses. A
// reader puts the point of `/XYZ left top` at the top left of its window AS THE
// PAGE IS SHOWN, so on a rotated page the point is another corner of the rect:
// see wvPdfShownTopLeft (pdf.js does the same: web/pdf_viewer.js
// scrollPageIntoView converts the point through the rotated viewport).

/** One page: `view` = the visible box [x1, y1, x2, y2] (CropBox within MediaBox,
 *  pdf.js `page.view`), `rotate` = the page's own /Rotate, clockwise. */
export interface WvPdfPage { view: readonly number[]; rotate: number }

export interface WvOutlinePos {
    pageIndex?: number;
    rects?: number[][];
    /** "point" = a pin; "top" / "bottom" = the page itself (its rect is a placeholder). */
    anchor?: string;
}

/** The part of a stored outline entry that this file reads. */
export interface WvOutlineEntry {
    title?: string | null;
    indentLevel?: number | null;
    /** The place the user or a click settled on; wins over `position`. */
    resolvedPosition?: WvOutlinePos | null;
    position?: WvOutlinePos | null;
    url?: string | null;
}

export interface WvPdfDest { pageIndex: number; left: number; top: number }

export interface WvPdfOutlineNode {
    title: string;
    dest: WvPdfDest | null;
    url: string | null;
    items: WvPdfOutlineNode[];
}

export type WvPdfOutlineFixKind =
    "level" | "page" | "position" | "title" | "untitled" | "no-place" | "url";

/** One change made to entry number `index` of the list passed in. */
export interface WvPdfOutlineFix {
    kind: WvPdfOutlineFixKind;
    index: number;
    from: string | number | null;
    to: string | number | null;
}

export interface WvPdfOutline {
    items: WvPdfOutlineNode[];
    count: number;
    fixes: WvPdfOutlineFix[];
}

export interface WvPdfOutlineOptions {
    /** The title of an entry that has none (the caller's localized string). */
    untitled?: string;
}

/** A pin is the middle of its text line, 5-7 pt below the line's top (measured,
 *  reader-panels.ts _wvOutlineScrollToRect): written as is, the reader's window
 *  would cut the line in half. */
const PIN_RISE = 8;
/** A page's bottom at the top of the window would show the NEXT page: the last
 *  quarter of the page is shown instead. */
const BOTTOM_SHARE = 0.25;
/** Points: a rect may stick out of the page by this much before it is reported. */
const EDGE_SLACK = 2;

/** /Rotate as one of 0, 90, 180, 270. */
export function wvPdfRotation(rotate: number): number {
    return Number.isFinite(rotate) ? ((Math.round(rotate / 90) * 90) % 360 + 360) % 360 : 0;
}

/** The corner of `box` ([x1, y1, x2, y2], any order) that is at the top left once the page is turned. */
export function wvPdfShownTopLeft(box: readonly number[], rotate: number): [number, number] {
    const x1 = Math.min(box[0], box[2]), x2 = Math.max(box[0], box[2]);
    const y1 = Math.min(box[1], box[3]), y2 = Math.max(box[1], box[3]);
    switch (wvPdfRotation(rotate)) {
        case 90: return [x1, y1];     // the page's left side is up, its bottom is on the left
        case 180: return [x2, y1];
        case 270: return [x2, y2];
        default: return [x1, y2];
    }
}

/** `point` moved `by` points towards the top of the page as shown (down when negative). */
function shownUp(point: [number, number], rotate: number, by: number): [number, number] {
    switch (wvPdfRotation(rotate)) {
        case 90: return [point[0] - by, point[1]];
        case 180: return [point[0], point[1] - by];
        case 270: return [point[0] + by, point[1]];
        default: return [point[0], point[1] + by];
    }
}

function goodBox(b: readonly number[] | undefined | null): b is readonly number[] {
    return !!b && b.length >= 4 && [b[0], b[1], b[2], b[3]].every((n) => Number.isFinite(n));
}

const round = (n: number) => Math.round(n * 100) / 100 || 0;   // `|| 0`: never -0

/** One line, no control characters, no half of a surrogate pair. Any script is kept as it is. */
export function wvPdfTitle(raw: string | null | undefined): string {
    return (raw || "")
        .toWellFormed()
        .replace(/[\p{Cc}\u2028\u2029]+/gu, " ")
        .replace(/ {2,}/g, " ")
        .trim();
}

/** The links a PDF outline may carry. Anything else (javascript:, file:, chrome:) is left out. */
function safeUrl(url: string): string | null {
    const u = url.toWellFormed().trim();
    return /^(?:https?|mailto|zotero):/i.test(u) ? u : null;
}

function destOf(pos: WvOutlinePos, pages: readonly WvPdfPage[], index: number, fixes: WvPdfOutlineFix[]): WvPdfDest | null {
    const asked = pos.pageIndex;
    if (typeof asked !== "number" || !Number.isFinite(asked) || !pages.length) return null;
    const pageIndex = Math.max(0, Math.min(pages.length - 1, Math.trunc(asked)));
    const { view, rotate } = pages[pageIndex];
    const box = goodBox(view) ? view : [0, 0, 612, 792];
    const top = wvPdfShownTopLeft(box, rotate);
    const at = (p: [number, number]): WvPdfDest => ({ pageIndex, left: round(p[0]), top: round(p[1]) });
    if (pageIndex !== asked) {
        fixes.push({ kind: "page", index, from: asked, to: pageIndex });
        return at(top);   // the stored point belonged to another page
    }
    if (pos.anchor === "top") return at(top);
    if (pos.anchor === "bottom") {
        const r = wvPdfRotation(rotate);
        const tall = r === 90 || r === 270 ? Math.abs(box[2] - box[0]) : Math.abs(box[3] - box[1]);
        return at(shownUp(top, rotate, -tall * (1 - BOTTOM_SHARE)));
    }
    const rect = (pos.rects || []).find(goodBox);
    if (!rect) return at(top);   // a page and nothing more: its top
    let p = wvPdfShownTopLeft(rect, rotate);
    if (pos.anchor === "point") p = shownUp(p, rotate, PIN_RISE);
    const x1 = Math.min(box[0], box[2]), x2 = Math.max(box[0], box[2]);
    const y1 = Math.min(box[1], box[3]), y2 = Math.max(box[1], box[3]);
    const inside: [number, number] = [Math.max(x1, Math.min(x2, p[0])), Math.max(y1, Math.min(y2, p[1]))];
    const slack = pos.anchor === "point" ? PIN_RISE + EDGE_SLACK : EDGE_SLACK;
    if (Math.abs(inside[0] - p[0]) > slack || Math.abs(inside[1] - p[1]) > slack) {
        fixes.push({ kind: "position", index, from: round(p[0]) + "," + round(p[1]), to: round(inside[0]) + "," + round(inside[1]) });
    }
    return at(inside);
}

export function wvPdfOutline(entries: readonly WvOutlineEntry[], pages: readonly WvPdfPage[], opts: WvPdfOutlineOptions = {}): WvPdfOutline {
    const untitled = wvPdfTitle(opts.untitled) || "Untitled";
    const fixes: WvPdfOutlineFix[] = [];
    const items: WvPdfOutlineNode[] = [];
    // The open branch: each node with the level it was STORED with, so that two
    // entries stored at the same skipped level stay siblings.
    const branch: Array<{ level: number; node: WvPdfOutlineNode }> = [];
    entries.forEach((e, index) => {
        const stored = Number(e.indentLevel);
        const level = Number.isFinite(stored) ? Math.max(0, Math.trunc(stored)) : 0;
        while (branch.length && branch[branch.length - 1].level >= level) branch.pop();
        if (branch.length !== level) fixes.push({ kind: "level", index, from: level, to: branch.length });

        const raw = e.title || "";
        let title = wvPdfTitle(raw);
        if (!title) {
            title = untitled;
            fixes.push({ kind: "untitled", index, from: raw, to: title });
        }
        else if (title !== raw.trim()) fixes.push({ kind: "title", index, from: raw, to: title });

        const pos = e.resolvedPosition || e.position;
        const dest = pos ? destOf(pos, pages, index, fixes) : null;
        const url = !dest && e.url ? safeUrl(e.url) : null;
        if (!dest && !url) fixes.push({ kind: e.url ? "url" : "no-place", index, from: e.url || null, to: null });

        const node: WvPdfOutlineNode = { title, dest, url, items: [] };
        (branch.length ? branch[branch.length - 1].node.items : items).push(node);
        branch.push({ level, node });
    });
    return { items, count: entries.length, fixes };
}
