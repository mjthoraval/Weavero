// The figures, tables and numbered equations of a PDF, from Zotero's structure data (Zotero.SDT,
// lib/sdt.ts): the Outline tab's Figures, Tables and Equations views (modules/outline-objects.ts;
// branch figout, 2026-12-26). Pure: a structure in, plain lists out, no Zotero.
//
// The structure types `caption`, `image`, `table` and `math` blocks and says nothing of which
// picture a caption names (schema 1.2.0; no field for it), nor of a figure's number. So:
//
// - ONE ENTRY PER CAPTION that starts with a label ("Figure 3.", "TABLE II"). Never one per image:
//   Zotero misses some vector figures (zotero/document-worker#40) and types journal logos as
//   images. A panel's "(a)", a note, a table's "(Continued)" are no entries.
// - ITS PICTURE by place, in points with y up: the image (table) blocks nearest above, below or
//   beside the caption with no text between; which side a paper puts its captions on is read from
//   the captions that leave no choice. Then the page before or after.
// - No image block, or one that is only a piece of the figure: the FREE PLACE above the caption,
//   up to the text over it. Marked `guess`: whoever draws it cuts it to its ink (wvDoInk) and
//   shows nothing when it is blank. A block of a few words spread over a large box is the
//   figure's own lettering read as a paragraph, not text in the way.
// - EQUATIONS: math blocks that end in a number, or have one beside them as a block of its own.
import { wvHanCaption } from "./cite-find";
import { wvObjSeriesStart } from "./ref-dest";
import { boxesOf, hull, isObj, kids, linesAt, linesOf, one, textOf } from "./doc-nodes";
import type { SdtNode as Node, WvDoPlace, WvDoRect } from "./doc-nodes";
import { wvDmWhole, wvDocMentionsSteps } from "./doc-mentions";
import type { WvDoMention, WvDoOwn } from "./doc-mentions";
import { wvDoSourcesSteps } from "./doc-source";
import type { WvDoSource } from "./doc-source";

export type WvDoKind = "figure" | "table" | "equation";
export type { WvDoMention, WvDoPlace, WvDoRect, WvDoSource };
/** `guess`: a free place, to be cut to what is drawn in it. `room`: how far the picture of an image
 *  (table) block may reach, up to the text around it (wvDoFit): Zotero's block is often smaller than
 *  the figure -- its panel letters, an axis' name, a table's header row outside. `skip`: the page's
 *  number or header beside it, no part of it. */
export interface WvDoPic extends WvDoPlace { guess?: true; room?: WvDoRect; skip?: WvDoRect[] }
export interface WvDocObject {
    kind: WvDoKind;
    /** "3", "II", "A1", "S:1" (Supplementary), "ED:1" (Extended Data), "2.3a". */
    num: string;
    /** As printed ("FIG. 3", "(2.3)"). */
    label: string;
    /** The caption's first sentence; "" for an equation. */
    title: string;
    /** The whole caption, label included; an equation's text. */
    caption: string;
    page: number;
    /** The caption's box on `page`; an equation's own. */
    rect: WvDoRect;
    pic: WvDoPic | null;
    /** The paths of its blocks in the structure (Reading Mode's data-ref-path): its caption's, or its number's; and those of its
     *  picture, its table, its equation, none where Zotero has none. */
    path: string; body: string[];
    /** Where the text names it (lib/doc-mentions.ts): one per sentence, in the document's order. */
    refs: WvDoMention[];
    /** The works its caption says it is taken from (lib/doc-source.ts); absent for none. */
    source?: WvDoSource[];
}
/** What the text names and the page marks: these, and the document's sections (lib/doc-sections.ts wvDocSectionObjs). */
export type WvDoMarked = Omit<WvDocObject, "kind"> & { kind: WvDoKind | "section" };
/** `sections`: those the text names; absent until the document's outline is read (modules/outline-sections.ts). */
export interface WvDocObjects { figures: WvDocObject[]; tables: WvDocObject[]; equations: WvDocObject[]; sections?: WvDoMarked[] }
export const wvDoAll = (objs: WvDocObjects): WvDoMarked[] => [...objs.figures, ...objs.tables, ...objs.equations, ...(objs.sections || [])];

/** A block's box on one page. */
interface Box { page: number; r: WvDoRect; type: string; n: number; excluded: boolean; node: Node; at: number; path: string }

// ---------------------------------------------------------------- labels

const WORDS: Array<[RegExp, "figure" | "table"]> = [
    [/^\s*(Figure|Fig|Figura|Abbildung|Abb)(?!\p{L})\s*(\.?)\s*/iu, "figure"],
    [/^\s*(Table|Tableau|Tabelle|Tabla|Tabela|Tabella|Tab)(?!\p{L})\s*(\.?)\s*/iu, "table"],
];
const NUM = /^(?:([A-Z]{1,2}[.-]?\s?)?(\d{1,3}(?:[.-]\d{1,3})*)([a-z])?|([IVXL]{1,6}))(?![\p{L}\d])/u;
/** A number a scan broke: "1 2", "I I", "[3" before the label's stop. */
const BROKEN = /^[[(]?\s?([\dIl](?:\s?[\dIl]){0,2})\s?[.:•·]/u;
const MORE = "(?:continued|cont[’']?d|cont|suite|fortsetzung|continuación|continuação|continua|continuazione|续|續)";
const IS_MORE = new RegExp("^[\\s.:|,–—-]*(?:\\(\\s?" + MORE + "\\s?\\.?\\s?\\)|" + MORE + "\\s?\\.?\\s*$)", "iu");

/** How far a scan's letters are from `word` (one edit each), its usual confusions aside. */
function distance(letters: string, word: string): number {
    const s = letters.replace(/[1l|]/g, "I").replace(/0/g, "O").toUpperCase().replace(/C/g, "G");
    let row = Array.from({ length: word.length + 1 }, (_, i) => i);
    for (let i = 1; i <= s.length; i++) {
        const next = [i];
        for (let j = 1; j <= word.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (s[i - 1] === word[j - 1] ? 0 : 1)));
        row = next;
    }
    return row[word.length];
}

export interface WvDoLabel { kind: "figure" | "table"; num: string; label: string; len: number; more: boolean; doubt?: true }

/** The label a caption starts with, null for none (a panel's "(a)", a note). `len`: its length
 *  with its stop. `doubt`: the number was read out of a broken one. */
export function wvDoLabel(text: string): WvDoLabel | null {
    const full = String(text || "");
    const ss = wvObjSeriesStart(full);
    const from = ss ? ss.len : 0;
    const t = full.slice(from);
    const done = (kind: "figure" | "table", num: string, label: string, len: number, doubt?: boolean): WvDoLabel => {
        const stop = /^\s?[a-z]?\s*(?:[.:|,–—•·-]\s*)*/u.exec(t.slice(len));
        // A lone letter after the number is the caption's ("Fig. 1 a, Phase diagram"), not the stop's.
        const s = stop && !/^\s?[a-z]/u.test(stop[0]) ? stop[0].length : 0;
        const out: WvDoLabel = { kind, num: ss ? ss.series + ":" + num : num, label: one(full.slice(0, from) + " " + label), len: from + len + s, more: IS_MORE.test(t.slice(len)) };
        if (doubt) out.doubt = true;
        return out;
    };
    for (const [re, kind] of WORDS) {
        const w = re.exec(t);
        if (!w) continue;
        const word = w[1] + (w[2] ? "." : "");
        const rest = t.slice(w[0].length);
        const b = BROKEN.exec(rest);
        const n = NUM.exec(rest);
        // "1 2.": one digit, a space, one digit, the stop. "I I": two strokes.
        if (b && (!n || /^[\dIl]\s[\dIl]/.test(b[0])) && (/\s|^[[(]/.test(b[0]) || /l/.test(b[1]))) {
            return done(kind, b[1].replace(/\s/g, "").replace(/[Il]/g, "1"), word + " " + b[1].replace(/\s/g, "").replace(/[Il]/g, "1"), w[0].length + b[0].length - 1, true);
        }
        if (!n) break;   // "FIG U HE 5.": the scan's letters, below
        const num = one(n[0]);
        return done(kind, num, word + " " + num, w[0].length + n[0].length);
    }
    const h = wvHanCaption(t);
    if (h) return done(/[图圖図]/u.test(h.word) ? "figure" : "table", h.num, h.word + h.num, h.len);
    // A scan's letters: "FI GURE 6.", "F1GCl~E 9.", "FIG U HE 5.".
    const m = /^\s*([FT][^.:|]{2,16}?)\s?(\d{1,3})\s?[.:|]/u.exec(t);
    if (m) {
        const letters = m[1].replace(/[^A-Za-z0-9]/g, "");
        const kind = distance(letters, "FIGURE") <= 3 && letters.length > 3 && letters.length < 9 ? "figure" : distance(letters, "TABLE") <= 1 ? "table" : null;
        if (kind) return done(kind, m[2], (kind === "figure" ? "FIGURE " : "TABLE ") + m[2], m[0].length - 1);
    }
    return null;
}

/** Words whose stop ends no sentence. */
const ABBR = /(?:^|[\s(])(?:Figs?|Eqs?|Eqns?|Refs?|Tab|Sec|al|vs|cf|ca|c|e\.g|i\.e|resp|approx|No|Nos|Vol|Dr|St|Prof|sp|spp|[A-Z])\.$/u;

/** A caption's first sentence (`rest`: the caption after its label). */
export function wvDoTitle(rest: string): string {
    const t = one(rest).replace(/^[\s.:|,–—•·-]+/u, "");
    const re = /[.!?](?=\s+[\p{Lu}(“"[\d]|\s*$)/gu;
    for (let m = re.exec(t); m; m = re.exec(t)) {
        const s = t.slice(0, m.index + 1);
        if (!ABBR.test(s)) return s;
    }
    return t;
}

// ---------------------------------------------------------------- equation numbers

/** "(2.3)", "(B 4)", "(2.14a−c)", "ð15Þ" (brackets a typeface's text layer reads as letters),
 *  "(̄ 10)" (an accent of the line before it), "(1 7)" (a scan's digits apart). */
const EQ = /[(（ð]\p{M}*\s?((?:[A-Z]{1,2}[.\s]?\s?)?[1-9](?:\s?\d){0,2}(?:\.\d{1,3})*)\s?([a-z](?:\s?[,–−-]\s?[a-z])*)?\s?[)）Þ]/gu;
const eqNum = (m: RegExpExecArray): string => one(m[1]).replace(/(\d)\s(?=\d)/g, "$1") + (m[2] ? m[2].replace(/\s/g, "") : "");
/** Nothing but numbers: "(5)", "(9) (10)". */
const BARE = /^\s*(?:[(（ð]\s?(?:[A-Z]{1,2}[.\s]?\s?)?[1-9](?:\s?\d){0,2}(?:\.\d{1,3})*\s?[a-z]?\s?[)）Þ][\s.,;]*){1,6}$/u;
const prevOf = (n: string): string => {
    const m = /^(.*?)(\d+|[a-z])$/u.exec(n);
    if (!m) return "";
    return /\d/.test(m[2]) ? m[1] + (Number(m[2]) - 1) : m[2] > "a" ? m[1] + String.fromCharCode(m[2].charCodeAt(0) - 1) : "";
};

/** The numbers a math block ends with, in order: its own, and those of the equations before it in
 *  the same block when they count up to it. None: []. */
export function wvDoEqLabel(text: string): string[] {
    const t = String(text || "");
    const all: Array<{ n: string; at: number; end: number }> = [];
    EQ.lastIndex = 0;
    for (let m = EQ.exec(t); m; m = EQ.exec(t)) all.push({ n: eqNum(m), at: m.index, end: m.index + m[0].length });
    const last = all[all.length - 1];
    // Nothing after it but a stop, or the page's running foot ("073606-7").
    if (!last || !/^[\s.,;]*(?:\s\d{4,8}[-–]\d{1,3})?\s*$/u.test(t.slice(last.end))) return [];
    // A bare whole number right after a letter is an argument: f(1).
    if (/^\d+$/.test(last.n) && last.at && !/[\s.,;:\p{M}]$/u.test(t.slice(0, last.at)) && !/\p{M}/u.test(t.slice(last.at, last.end))) return [];
    const out = [last.n];
    for (let i = all.length - 2; i >= 0; i--) if (all[i].n === prevOf(out[0])) out.unshift(all[i].n);
    return out;
}

/** The numbers of a block of text that holds nothing else, the equation being a block of its own or
 *  none at all. Else: []. */
export function wvDoBareNumbers(text: string): string[] {
    if (!BARE.test(text)) return [];
    const out: string[] = [];
    EQ.lastIndex = 0;
    for (let m = EQ.exec(text); m; m = EQ.exec(text)) out.push(eqNum(m));
    return out;
}

// ---------------------------------------------------------------- places

/** A line's box is a hair lower than its tallest letters. */
const TALL = 2.5;

const w = (r: WvDoRect) => r[2] - r[0];
const h = (r: WvDoRect) => r[3] - r[1];
const xo = (a: WvDoRect, b: WvDoRect) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
const yo = (a: WvDoRect, b: WvDoRect) => Math.min(a[3], b[3]) - Math.max(a[1], b[1]);

/** An equation's box: its block's, or that of its lines where the block took in much more (the
 *  figure beside it, the page's foot). A hair of air: a scan's boxes cut the tall signs. */
function mathBox(b: Box, view: WvDoRect): WvDoRect {
    const all = linesOf(b.node).filter((l) => l.page === b.page).map((l) => l.r);
    const foot = view[1] + 0.065 * h(view);
    const own = all.filter((r) => r[3] > foot);
    let r = b.r, air = 1;
    if (own.length) {
        const u = own.reduce(hull);
        if (w(u) * h(u) < 0.4 * w(r) * h(r) && h(r) > 100) { r = u; air = 5; }
        else if (own.length < all.length) r = [r[0], Math.max(r[1], u[1] - 3), r[2], r[3]];
    }
    return [r[0] - 2, r[1] - air, r[2] + 2, r[3] + air];
}

interface Eq { b: Box; nums: string[]; rect: WvDoRect; guess?: true; maths?: Box[] }

/** The equations whose number is a block of its own (`bare`): the math beside it at its height, with
 *  the lines of the same equation above and below; else, on a scan that lost the equation, the free
 *  strip of the column the number closes, `guess`. `on`: the page's blocks. */
function* bareEqs(bare: Array<{ b: Box; nums: string[] }>, on: (page: number) => Box[], numbered: Eq[], pageOf: (page: number) => WvDoRect): Generator<void, Eq[]> {
    const out: Eq[] = [], own = new Set(numbered.map((e) => e.b)), marks = new Set(bare.map((x) => x.b));
    for (const { b, nums } of bare) {
        yield;
        const B = b.r, view = pageOf(b.page), all = on(b.page).filter((x) => x !== b && !x.excluded);
        if (numbered.some((e) => e.b.page === b.page && e.nums.some((n) => nums.includes(n)))) continue;
        // The number closes its line: nothing of the column to its right.
        if (all.some((x) => !marks.has(x) && yo(x.r, B) > 2 && x.r[0] >= B[2] - 2 && x.r[0] - B[2] < 10)) continue;
        // Its column: the text just above or below that ends where the number does.
        const text = all.filter((x) => x.type !== "math" && !marks.has(x) && x.n > 20 && Math.abs(x.r[2] - B[2]) < 20 && x.r[0] < B[0] - 60 && yo(x.r, B) <= 2);
        const above = text.filter((x) => x.r[1] >= B[3] - 2).sort((x, y) => x.r[1] - y.r[1])[0], below = text.filter((x) => x.r[3] <= B[1] + 2).sort((x, y) => y.r[3] - x.r[3])[0];
        const near = [above, below].filter(Boolean);
        const left = near.length ? Math.min(...near.map((x) => x.r[0])) : view[0];
        const free = all.filter((x) => x.type === "math" && !own.has(x));
        const maths = free.filter((x) => yo(x.r, B) > 0 && x.r[2] <= B[0] + 5 && x.r[0] >= left - 5 && B[0] - x.r[2] < 0.4 * w(view));
        for (let i = 0; i < maths.length; i++) for (const x of free) {
            if (!maths.includes(x) && xo(x.r, maths[i].r) > 0 && yo(x.r, maths[i].r) > -8 && !bare.some((y) => y.b !== b && y.b.page === b.page && yo(y.b.r, x.r) > 0)) maths.push(x);
        }
        const u = maths.length ? maths.map((x) => x.r).reduce(hull) : null;
        if (u && u[1] < B[1] + 8 && u[3] > B[3] - 8) {
            const r = hull(u, B);
            out.push({ b, nums, rect: [r[0] - 2, r[1] - 3, r[2] + 2, r[3] + 3], maths });
            continue;
        }
        if (!near.length || B[0] < left + 0.5 * (B[2] - left)) continue;
        const part = (x: Box) => maths.includes(x) || (yo(x.r, B) > 2 && x.r[2] <= B[0] + 5);
        let top = B[3] + 30, low = B[1] - 30;
        for (const x of all) {
            if (part(x) || xo(x.r, [left, 0, B[2], 0]) < 4) continue;
            if (x.r[1] >= B[3] - 3) top = Math.min(top, x.r[1]);
            else if (x.r[3] <= B[1] + 3) low = Math.max(low, x.r[3]);
        }
        out.push({ b, nums, rect: [left - 1, Math.min(low + 1, B[1]), B[2] + 2, Math.max(top - 1, B[3])], guess: true });
    }
    return out;
}

/** Text spread thin over a large box: a figure's own words, read as one block. */
function thin(b: Box): boolean {
    const area = w(b.r) * h(b.r) / Math.max(1, b.n);
    return h(b.r) > 50 && area > (b.type === "math" ? 400 : 180);
}

/** The letters of a figure's panels in one block: "(a) (b) (c)". */
const PANELS = /^\s*(?:\([a-z]\)\s*)+$/;

/** One page's blocks as the pairing reads them. */
interface Page { view: WvDoRect; images: Box[]; tables: Box[]; caps: Cap[]; text: WvDoRect[]; heads: WvDoRect[]; edge: WvDoRect[] }
interface Cap { b: Box; o: WvDocObject; got: Box[]; side: "above" | "below" | "beside" | "" }

type Side = "above" | "below" | "beside";

/** Where `p` stands from the caption `c`, and how far; null: elsewhere, or text between. */
function sideOf(c: WvDoRect, p: WvDoRect, walls: WvDoRect[]): { side: Side; d: number } | null {
    let side: Side, d: number, gap: WvDoRect;
    const x = xo(c, p), y = yo(c, p);
    if (x > 0 && y > 0.6 * h(c)) return { side: "above", d: 0 };   // the image holds its caption
    if (x >= 0.3 * Math.min(w(c), w(p))) {
        const up = p[1] + p[3] > c[1] + c[3];
        side = up ? "above" : "below";
        d = Math.max(0, up ? p[1] - c[3] : c[1] - p[3]);
        gap = [Math.max(c[0], p[0]), up ? c[3] : p[3], Math.min(c[2], p[2]), up ? p[1] : c[1]];
    }
    else if (y >= 0.3 * Math.min(h(c), h(p))) {
        side = "beside";
        const right = p[0] > c[0];
        d = Math.max(0, right ? p[0] - c[2] : c[0] - p[2]);
        gap = [right ? c[2] : p[2], Math.max(c[1], p[1]), right ? p[0] : c[0], Math.min(c[3], p[3])];
    }
    else return null;
    if (walls.some((t) => xo(t, gap) > 0.25 * Math.max(8, w(gap)) && yo(t, gap) > 0.5 * Math.min(h(t), 8))) return null;
    return { side, d };
}

/** Gives each caption of `caps` its pictures out of `pool`, one page. */
function pair(pg: Page, caps: Cap[], pool: Box[], first: Side, near = Infinity): void {
    const wallsFor = (c: Cap) => pg.text.concat(pg.caps.filter((x) => x !== c).map((x) => x.b.r));
    const all: Array<{ c: Cap; p: Box; side: Side; d: number }> = [];
    for (const c of caps) for (const p of pool) {
        const s = sideOf(c.b.r, p.r, wallsFor(c));
        if (s && s.d <= near) all.push({ c, p, side: s.side, d: s.d });
    }
    // The side of the captions that leave no choice.
    let up = first === "above" ? 1 : 0, down = 0;
    for (const c of caps) {
        const mine = all.filter((x) => x.c === c && x.d < 60);
        const a = mine.some((x) => x.side === "above"), b = mine.some((x) => x.side === "below");
        if (a && !b) up += 2;
        if (b && !a) down += 2;
    }
    const cost = (x: { side: Side; d: number }) => x.d + (x.side === "beside" ? 20 : (x.side === "above" ? down > up : up > down) ? 60 : 0);
    all.sort((a, b) => cost(a) - cost(b));
    const used = new Set<Box>();
    for (const x of all) {
        if (x.c.side || used.has(x.p)) continue;
        x.c.side = x.side; x.c.got.push(x.p); used.add(x.p);
    }
    // The other pieces on the same side: each joins the caption it is nearest to.
    for (const p of pool) {
        if (used.has(p)) continue;
        const x = all.find((y) => y.p === p);
        if (x && x.c.side === x.side && x.side !== "beside") { x.c.got.push(p); used.add(p); }
    }
    for (const p of used) pool.splice(pool.indexOf(p), 1);
}

/** The free place above the caption `c`: up to the text over it, as wide as the page leaves it
 *  at that height. Null: no room for a figure. */
function freeAbove(pg: Page, c: Cap): WvDoRect | null {
    const r = c.b.r;
    const need = Math.min(60, 0.25 * w(r));
    const others = pg.caps.filter((x) => x !== c);
    let top = pg.view[3] - 6;
    for (const t of pg.text.concat(others.map((x) => x.b.r))) if (t[1] >= r[3] - 3 && xo(t, r) >= need) top = Math.min(top, t[1]);
    // The page's header counts over the caption only: a page number at the side is passed by.
    for (const t of pg.heads) if (t[1] >= r[3] - 3 && xo(t, r) > 0) top = Math.min(top, t[1] - 1);
    if (top - r[3] < 40) return null;
    let left = pg.view[0] + 6, right = pg.view[2] - 6;
    const beside = (t: WvDoRect) => {
        if (t[2] <= r[0] + 5) left = Math.max(left, t[2] + 3);
        else if (t[0] >= r[2] - 5) right = Math.min(right, t[0] - 3);
    };
    const band: WvDoRect = [pg.view[0], r[3], pg.view[2], top];
    for (const t of pg.text.concat(pg.edge)) if (yo(t, band) > 8) beside(t);
    // Another caption's figure stands in the same band.
    for (const x of others) {
        // Two figures side by side: the room between their captions is halved.
        const t = x.b.r, near = yo(t, [0, r[1], 0, top]) > 0;
        if (t[1] < top) beside(near && t[2] < r[0] ? [t[0], t[1], (t[2] + r[0]) / 2 - 3, t[3]] : near && t[0] > r[2] ? [(t[0] + r[2]) / 2 + 3, t[1], t[2], t[3]] : t);
        for (const p of x.got) if (p.page === c.b.page && yo(p.r, band) > 8) beside(p.r);
    }
    const z: WvDoRect = [Math.min(left, r[0]), r[3] + TALL, Math.max(right, r[2]), top];
    return w(z) < 60 ? null : z;
}

/** How far the picture `u` of the caption `c` may reach on its page: up to the text, the captions
 *  and the other figures around it. What stands over it or under it stops it first. */
function roomOf(pg: Page, c: Cap, u: WvDoRect, page: number): WvDoRect {
    const v = pg.view, r: WvDoRect = [Math.min(v[0] + 6, u[0]), Math.min(v[1] + 6, u[1]), Math.max(v[2] - 6, u[2]), Math.max(v[3] - 6, u[3])];
    const mine = new Set(c.got), walls = pg.text.concat(pg.heads.filter((t) => xo(t, u) > 2), pg.edge, pg.caps.map((x) => x.b.r));
    for (const x of pg.caps) for (const p of x.got) if (p.page === page && !mine.has(p)) walls.push(p.r);
    for (const p of pg.images.concat(pg.tables)) if (!mine.has(p)) walls.push(p.r);
    // One that runs into the picture itself says nothing of what is around it.
    const out = walls.filter((t) => xo(t, u) <= 2 || yo(t, u) <= 2);
    for (const t of out) {
        if (xo(t, u) <= 2) continue;
        if (t[1] + t[3] > u[1] + u[3]) r[3] = Math.max(u[3], Math.min(r[3], t[1] - 1));
        else r[1] = Math.min(u[1], Math.max(r[1], t[3] + TALL));
    }
    for (const t of out) {
        if (xo(t, u) > 2 || yo(t, r) <= 1) continue;
        if (t[0] + t[2] > u[0] + u[2]) r[2] = Math.max(u[2], Math.min(r[2], t[0] - 3));
        else r[0] = Math.min(u[0], Math.max(r[0], t[2] + 3));
    }
    return r;
}

/** The place drawn for the caption `c`. */
function picOf(pg: Page, c: Cap, at: (page: number) => Page): WvDoPic | null {
    const pic = placeOf(pg, c, at);
    const on = pic && (pic.room || (pic.guess ? pic.rect : null));
    const skip = pic && on ? at(pic.page).heads.filter((t) => xo(t, on) > 0 && yo(t, on) > 0 && (yo(t, pic.rect) <= 2 || pic.guess)) : [];
    if (pic && skip.length) pic.skip = skip;
    return pic;
}

function placeOf(pg: Page, c: Cap, at: (page: number) => Page): WvDoPic | null {
    const page = c.got.length ? c.got[0].page : c.b.page;
    if (!c.got.length) {
        const z = c.o.kind === "figure" ? freeAbove(pg, c) : null;
        return z ? { page, rect: z, guess: true } : null;
    }
    let u = c.got.map((p) => p.r).reduce(hull);
    if (page === c.b.page && xo(u, c.b.r) > 0) {
        // An image box that runs over its caption: the part on the picture's side. Never most of the
        // box, nor along a caption that stands on its end (a table printed sideways).
        const lies = w(c.b.r) > h(c.b.r), keep = 0.5 * h(u);
        if (lies && u[1] < c.b.r[3] && u[3] > c.b.r[3] + keep) u = [u[0], c.b.r[3] + TALL, u[2], u[3]];
        else if (lies && u[3] > c.b.r[1] && u[1] < c.b.r[1] - keep) u = [u[0], u[1], u[2], c.b.r[1]];
    }
    if (c.o.kind === "figure" && c.side === "above" && page === c.b.page) {
        // One piece of the figure: far from its caption, or a part of the free width.
        const z = freeAbove(pg, c);
        if (z && xo(z, u) > 0.8 * w(u) && yo(z, u) > 0.8 * h(u)) {
            const cw = Math.min(w(z), Math.max(w(c.b.r), w(u)));
            if (u[1] - z[1] > 60 || (w(u) < 0.75 * cw && h(z) < 1.6 * h(u))) return { page, rect: hull(z, u), guess: true };
        }
    }
    return { page, rect: u, room: roomOf(at(page), c, u, page) };
}

// ---------------------------------------------------------------- the document

/** Every figure, table and numbered equation of the structure `s` (lib/sdt.ts
 *  wvSdtMaterializeSteps), in the document's order. */
export function wvDocObjects(s: unknown): WvDocObjects { return wvDmWhole(wvDocObjectsSteps(s)); }
/** The same, a block, a page, a caption or a place at a time: whoever reads a document that is open gives the thread back between
 *  (modules/preview-figure.ts _wvDocKnown). */
export function* wvDocObjectsSteps(s: unknown): Generator<void, WvDocObjects> {
    const out: WvDocObjects = { figures: [], tables: [], equations: [] };
    const root = isObj(s) && Array.isArray(s.content) ? (s.content as unknown[]) : null;
    if (!root) return out;
    const cat = (s as { catalog?: { pages?: unknown } }).catalog;
    const views = cat && Array.isArray(cat.pages) ? (cat.pages as Array<{ viewRect?: unknown } | null>) : [];
    const pages = new Map<number, Page>();
    const pageAt = (i: number): Page => {
        let p = pages.get(i);
        if (!p) {
            const v = views[i] && Array.isArray(views[i].viewRect) ? (views[i].viewRect as unknown[]).map(Number) : [];
            const view: WvDoRect = v.length >= 4 && v.every(Number.isFinite) ? [v[0], v[1], v[2], v[3]] : [0, 0, 612, 792];
            p = { view, images: [], tables: [], caps: [], text: [], heads: [], edge: [] };
            pages.set(i, p);
        }
        return p;
    };
    const caps: Array<Cap & { l: WvDoLabel }> = [];
    const maths: Eq[] = [];
    const bare: Array<{ b: Box; nums: string[] }> = [];
    const blocks: Box[] = [];
    // Captions the worker read as plain text ("TABLE I. ...").
    const loose: typeof caps = [];
    const walk = (n: unknown, at: number, path: string) => {
        if (!isObj(n) || typeof n.type !== "string") return;
        const type = n.type;
        // A list holds its items' boxes; every other block is read whole.
        if (type === "list") { kids(n).forEach((k, i) => walk(k, at, path + "." + i)); return; }
        const text = textOf(n);
        const len = text.replace(/\s/g, "").length;
        const from = blocks.length;
        for (const { page, r } of boxesOf(n)) blocks.push({ page, r, type, n: len, excluded: n.flowClass === "excluded", node: n, at, path });
        const b = blocks[from];
        if (!b || b.excluded) return;
        if (type === "caption" || (type === "paragraph" && /^\s*[FT]\p{L}{2,5}\.?\s?[\dIVX]+\s?[.:|]/iu.test(text))) {
            const l = wvDoLabel(text);
            if (l) (type === "caption" ? caps : loose).push({ b, l, got: [], side: "", o: { kind: l.kind, num: l.num, label: l.label, title: wvDoTitle(text.slice(l.len)), caption: one(text), page: b.page, rect: b.r, pic: null, path, body: [], refs: [] } });
        }
        else if (type === "math") {
            const nums = wvDoEqLabel(text);
            if (nums.length) maths.push({ b, nums, rect: mathBox(b, pageAt(b.page).view) });
        }
        else if (type === "paragraph" && len < 40) {
            const nums = wvDoBareNumbers(text);
            if (nums.length) bare.push({ b, nums });
        }
    };
    for (let i = 0; i < root.length; i++) { walk(root[i], i, String(i)); yield; }
    for (const c of loose) {
        yield;
        if (caps.some((x) => x.l.kind === c.l.kind && x.l.num === c.l.num)) continue;
        caps.push(c);
        for (const b of blocks) if (b.node === c.b.node) b.type = "caption";
    }
    if (loose.length) caps.sort((a, b) => a.b.at - b.b.at);

    /** Which entry each block belongs to, and how long its label is. */
    const own: WvDoOwn[] = [];
    const capNodes = new Map<Node, Cap>();
    const kept: typeof caps = [];
    for (const c of caps) {
        yield;
        // One caption read twice over the same place, or printed in two languages (Chinese, then English).
        const twin = kept.find((k) => k.l.kind === c.l.kind && k.l.num === c.l.num && k.b.page === c.b.page
            && (yo(k.b.r, c.b.r) > 0 || (/\p{Script=Han}/u.test(k.o.label) !== /\p{Script=Han}/u.test(c.o.label) && Math.abs(k.b.r[1] - c.b.r[3]) < 40)) && xo(k.b.r, c.b.r) > 0);
        capNodes.set(c.b.node, c);
        pageAt(c.b.page).caps.push(c);
        const first = twin || (c.l.more ? kept.find((k) => k.l.kind === c.l.kind && k.l.num === c.l.num) : c);
        own.push({ node: c.b.node, o: first ? first.o : null, len: c.l.len });
        if (!twin && !c.l.more) kept.push(c);
    }
    // Numbers a scan broke: the one the captions around it leave free.
    for (const kind of ["figure", "table"]) {
        const of = kept.filter((c) => c.l.kind === kind);
        of.forEach((c, i) => {
            const a = i ? Number(of[i - 1].o.num) : 0, z = i + 1 < of.length ? Number(of[i + 1].o.num) : a + 2;
            if (!c.l.doubt || !(a >= 0)) return;
            const n = a + 1 === z - 1 || Number.isNaN(z) || of[i + 1]?.l.doubt ? String(a + 1) : c.o.num;
            c.o.label = c.o.label.slice(0, -c.o.num.length) + n;
            c.o.num = n;
        });
    }

    const lines: Array<{ pg: Page; r: WvDoRect; sure?: false }> = [];
    // A line on the top of an image block, no text of the paper's flow: the figure's first row, left
    // out, with what else stands in that row.
    const first: Box[] = [];
    for (const b of blocks) {
        yield;
        if (b.type === "paragraph" && b.node.flowClass === "auxiliary" && b.n < 80 && h(b.r) < 14
            && blocks.some((x) => x.type === "image" && x.page === b.page && b.r[1] >= x.r[3] - 2 && b.r[1] - x.r[3] < 20 && b.r[0] >= x.r[0] - 5 && b.r[2] <= x.r[2] + 5)) first.push(b);
    }
    const onTop = (b: Box) => first.some((x) => x === b || (x.page === b.page && b.type === "paragraph" && b.n < 20 && yo(x.r, b.r) > 0.5 * h(x.r)));
    for (const b of blocks) {
        yield;
        const pg = pageAt(b.page);
        if (b.type === "image" || b.type === "table") {
            // The first page's logo, a rule, an icon: no figure.
            if (w(b.r) * h(b.r) < 900) { if (b.type === "table") pg.tables.push(b); }
            else (b.type === "image" ? pg.images : pg.tables).push(b);
        }
        else if (b.type === "caption" && !capNodes.has(b.node) && b.r[3] > pg.view[3] - 0.12 * h(pg.view)) lines.push({ pg, r: b.r, sure: false });
        else if (b.type === "caption" || onTop(b) || (b.type === "paragraph" && PANELS.test(textOf(b.node)))) continue;
        else if (thin(b)) {
            // The page's header or number in the same block stays a wall (below).
            const H = h(pg.view);
            for (const l of linesOf(b.node)) if (l.page === b.page && l.r[3] > pg.view[3] - 0.09 * H) lines.push({ pg, r: l.r });
        }
        else if (b.excluded && b.r[3] > pg.view[3] - 0.12 * h(pg.view)) pg.heads.push(b.r);
        else if (b.excluded && h(b.r) > 4 * w(b.r)) pg.edge.push(b.r);
        // A figure's lettering: an axis' name turned on its side, two or three words on one line.
        else if (w(b.r) >= 45 && !(b.type === "paragraph" && !b.excluded && b.n < 24 && h(b.r) < 14 && w(b.r) < 0.25 * w(pg.view))) pg.text.push(b.r);
    }

    // A line high on the page inside a figure's lettering, or read as a caption, is the page's header
    // where the other pages have theirs; else the figure's own.
    const high = [...pages.values()].filter((p) => p.heads.length).map((p) => p.heads.reduce(hull)).sort((a, b) => a[1] - b[1]);
    const usual = high.length > 2 ? high[Math.floor(high.length / 2)] : null;
    for (const l of lines) if (usual ? yo(l.r, usual) > 0.5 * h(l.r) : l.sure !== false) l.pg.heads.push(l.r);

    // A table whose caption is inside its own block ("TABLE 1 | Early phase ..."): that block.
    const known = new Set(kept.map((c) => c.l.kind + c.o.num));
    const inside: Array<{ o: WvDocObject; at: number }> = [], inner: WvDoOwn[] = [];
    const cuts: Array<{ b: Box; r: WvDoRect }> = [];
    for (const pg of pages.values()) for (const b of pg.tables) {
        yield;
        const text = one(textOf(b.node));
        const m = /(?:^|\s)((?:Table|TABLE)\s\d{1,3}\s?[:|].*)$/u.exec(text) || /^((?:Table|TABLE)\s\d{1,3}\.\s\p{Lu}.*)$/u.exec(text);
        const l = m ? wvDoLabel(m[1]) : null;
        if (!m || !l || l.more || known.has(l.kind + l.num)) continue;
        known.add(l.kind + l.num);
        const title = wvDoTitle(m[1].slice(l.len)).slice(0, 200);
        const letters = (x: string) => x.replace(/\s/g, "").length;
        const start = letters(text.slice(0, text.length - m[1].length));
        const ls = linesAt(b.node, start, start + letters(m[1].slice(0, l.len) + title)).map((x) => x.r);
        const own = ls.length ? ls.reduce(hull) : null;
        // The table over its caption, another one under it. Never by a caption that stands on its end.
        const above = !!own && w(own) > h(own) && b.r[3] - own[3] > 25;
        if (own && above && own[1] - b.r[1] > 25) cuts.push({ b, r: own });
        const o: WvDocObject = { kind: "table", num: l.num, label: l.label, title, caption: l.label + ". " + title, page: b.page, rect: own || b.r,
            pic: { page: b.page, rect: own && above ? [b.r[0], own[3] + TALL, b.r[2], b.r[3]] : b.r }, path: b.path, body: [b.path], refs: [] };
        inside.push({ at: b.at, o });
        inner.push({ node: b.node, o, len: 0 });
    }

    for (const [i, pg] of pages) {
        yield;
        const figs = pg.caps.filter((c) => c.o.kind === "figure"), tabs = pg.caps.filter((c) => c.o.kind === "table");
        const images = i === 0 ? pg.images.filter((b) => h(b.r) >= 90 || figs.length > 0) : pg.images.slice();
        const tables = pg.tables.slice();
        pair(pg, figs, images, "above");
        pair(pg, tabs, tables, "below");
        // A figure drawn as a table, a table printed as a picture.
        pair(pg, figs.filter((c) => !c.side), tables, "above", 40);
        pair(pg, tabs.filter((c) => !c.side), images, "below", 40);
        pg.images = images;
        pg.tables = tables;
    }
    // Nothing on its own page: a picture nobody named on the page before (the caption then starts
    // its page), or after (the caption then ends it).
    for (const c of kept) {
        yield;
        if (c.side) continue;
        const pg = pageAt(c.b.page);
        const wall = (up: boolean) => pg.text.concat(pg.caps.filter((x) => x !== c).map((x) => x.b.r)).some((t) => (up ? t[1] >= c.b.r[3] - 3 : t[3] <= c.b.r[1] + 3) && xo(t, c.b.r) > 0);
        if (c.o.kind === "figure" && !wall(true) && pg.view[3] - c.b.r[3] > 0.2 * h(pg.view)) continue;   // room above: the free place
        for (const [d, up] of [[-1, true], [1, false]] as const) {
            const q = pages.get(c.b.page + d);
            const pool = q && (c.o.kind === "figure" ? q.images : q.tables);
            if (!q || !pool || wall(up) || (c.b.page + d === 0 && !q.caps.length)) continue;
            const best = pool.filter((b) => w(b.r) > 100 && h(b.r) > 60).sort((a, b) => (up ? a.r[1] - b.r[1] : b.r[3] - a.r[3]))[0];
            if (!best) continue;
            c.got = [best]; c.side = up ? "above" : "below";
            pool.splice(pool.indexOf(best), 1);
            break;
        }
    }
    for (const c of kept) { yield; c.o.pic = picOf(pageAt(c.b.page), c, pageAt); c.o.body = [...new Set(c.got.map((p) => p.path))]; }
    for (const c of kept) for (const x of cuts) {
        if (c.got.length !== 1 || c.got[0] !== x.b) continue;
        const b = x.b.r, under = c.b.r[3] < x.r[1];
        c.o.pic = { page: x.b.page, rect: under ? [b[0], b[1], b[2], x.r[1]] : [b[0], x.r[3] + TALL, b[2], b[3]] };
    }
    // An image block that took the page's header in: cut under it, where the other pages have theirs.
    const tops = [...pages.values()].filter((p) => p.heads.length).map((p) => p.heads.reduce(hull)).sort((a, b) => a[3] - b[3]);
    const head = tops.length > 3 ? tops[Math.floor(tops.length / 2)] : null;
    for (const c of kept) {
        const p = c.o.pic;
        if (head && p && !p.guess && !pageAt(p.page).heads.length && Math.abs(p.rect[3] - head[3]) < 6) c.o.pic = { page: p.page, rect: [p.rect[0], p.rect[1], p.rect[2], head[1] - 1], guess: true };
    }

    const order = (list: Array<{ o: WvDocObject; at: number }>) => list.sort((a, b) => a.o.page - b.o.page || a.at - b.at).map((x) => x.o);
    const named = kept.map((c) => ({ o: c.o, at: c.b.at }));
    out.figures = order(named.filter((x) => x.o.kind === "figure"));
    out.tables = order(named.filter((x) => x.o.kind === "table").concat(inside));
    // One "(1)" alone may be anything; a paper that numbers its equations has more.
    if (maths.length + bare.length > 2) maths.push(...yield* bareEqs(bare, (page) => blocks.filter((b) => b.page === page), maths, (page) => pageAt(page).view));
    // Numbers of the other kind among them: "(1)" in a paper whose equations read "(2.3)". Counted with those just added: a paper whose
    // numbers are mostly blocks of their own lost all its equations (2026-12-29).
    const plain = maths.filter((m) => /^\d+[a-z]?$/.test(m.nums[m.nums.length - 1])).length;
    const eqs: typeof inside = [];
    for (const { b, nums, rect, guess, maths: own } of maths) {
        yield;
        if (plain * 4 <= maths.length && /^\d+[a-z]?$/.test(nums[nums.length - 1])) continue;
        const o: WvDocObject = {
            kind: "equation", num: nums.join(" "), label: "(" + nums[0] + ")" + (nums.length > 1 ? "–(" + nums[nums.length - 1] + ")" : ""), title: "", caption: one(textOf(b.node)),
            page: b.page, rect, pic: guess ? { page: b.page, rect, guess } : { page: b.page, rect }, path: b.path, body: own ? own.map((x) => x.path) : guess ? [] : [b.path], refs: [],
        };
        eqs.push({ at: b.at, o });
        inner.push({ node: b.node, o, len: 0 });
    }
    out.equations = order(eqs);
    const listed = yield* wvDocMentionsSteps(root, own.concat(inner), [...out.figures, ...out.tables, ...out.equations]);
    for (const c of listed ? kept : []) {
        yield;
        const from = yield* wvDoSourcesSteps(root, c.b.node, c.l.len, listed as NonNullable<typeof listed>);
        if (from.length) c.o.source = from;
    }
    return out;
}

// ---------------------------------------------------------------- sections, search, ink

/** What the sections are read with, beside the outline. */
export interface WvDoLayout {
    /** Where a page's two columns part (x); null for a page of one. */
    middle: (page: number) => number | null;
    /** The words each block of a page starts with (letters and digits), and where. */
    starts: Map<number, Array<{ t: string; at: WvDoRect }>>;
    /** Where each block stands, by its path. */
    blocks: Map<string, WvDoPlace>;
    /** The left edge of a page. */
    left: (page: number) => number;
    /** The top edge of a page. */
    top: (page: number) => number;
}

const bareText = (s: string) => s.replace(/&[a-z]+;/gi, "").normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

export function wvDoLayout(s: unknown): WvDoLayout { return wvDmWhole(wvDoLayoutSteps(s)); }
/** The same, a block at a time. */
export function* wvDoLayoutSteps(s: unknown): Generator<void, WvDoLayout> {
    const root = isObj(s) && Array.isArray(s.content) ? (s.content as unknown[]) : [];
    const cat = isObj(s) ? (s as { catalog?: { pages?: unknown } }).catalog : undefined;
    const views = cat && Array.isArray(cat.pages) ? (cat.pages as Array<{ viewRect?: unknown } | null>) : [];
    const viewOf = (page: number): number[] => { const v = views[page]?.viewRect; return Array.isArray(v) && v.length >= 4 ? v.map(Number) : [0, 0, 612, 792]; };
    const starts: WvDoLayout["starts"] = new Map(), blocks: WvDoLayout["blocks"] = new Map();
    /** Points of text in the left half, the right one, and across the middle, by page. */
    const tall = new Map<number, [number, number, number]>();
    const walk = (n: unknown, path: string): void => {
        if (!isObj(n) || n.flowClass === "excluded") return;
        if (n.type === "list") { kids(n).forEach((k, i) => walk(k, path + "." + i)); return; }
        const bs = n.type === "paragraph" || n.type === "heading" || n.type === "listitem" ? boxesOf(n) : [];
        for (const { page, r } of bs) {
            const v = viewOf(page), W = v[2] - v[0], mid = (v[0] + v[2]) / 2;
            if (w(r) < 0.25 * W) continue;
            const t = tall.get(page) || [0, 0, 0];
            t[r[2] <= mid + 0.03 * W ? 0 : r[0] >= mid - 0.03 * W ? 1 : 2] += h(r);
            tall.set(page, t);
        }
        if (!bs.length) return;
        blocks.set(path, { page: bs[0].page, rect: bs[0].r });
        const list = starts.get(bs[0].page) || [], r = bs[0].r;
        list.push({ t: bareText(textOf(n).slice(0, 200)).slice(0, 60), at: [r[0], r[3] - 1, r[0], r[3]] });
        starts.set(bs[0].page, list);
    };
    for (let i = 0; i < root.length; i++) { walk(root[i], String(i)); yield; }
    const says = (t: [number, number, number]) => (t[0] > 40 && t[1] > 40 && t[0] + t[1] > 0.5 * t[2] ? 1 : t[2] > t[0] + t[1] ? -1 : 0);
    // A page that does not say (a figure's) is as most of the others.
    let vote = 0;
    for (const t of tall.values()) vote += says(t);
    return {
        starts, blocks,
        left: (page) => viewOf(page)[0],
        top: (page) => viewOf(page)[3],
        middle: (page) => { const v = viewOf(page), t = tall.get(page); return ((t && says(t)) || vote) > 0 ? (v[0] + v[2]) / 2 : null; },
    };
}

/** The places of the outline's entries as headings: without the bookmarks of a scan that name each
 *  page ("jresv54n5p 283", "p. 284"), and found by their words where an entry says its page only. */
export function wvDoHeads(entries: ReadonlyArray<{ title: string; at: { page: number; rect: number[] } | null }>, lay: WvDoLayout): Array<{ page: number; rect: number[] } | null> {
    // One stem, a number that goes up with the page, three times or more.
    const runs = new Map<string, Set<number>>();
    const keyOf = (e: { title: string; at: { page: number } | null }): string => {
        const m = e.at && /^(.*?)(\d+)\s*$/u.exec(e.title);
        return m && e.at ? m[1].trim() + "|" + (Number(m[2]) - e.at.page) : "";
    };
    for (const e of entries) { const k = keyOf(e); if (k && e.at) runs.set(k, (runs.get(k) || new Set()).add(e.at.page)); }
    return entries.map((e) => {
        const a = e.at;
        if (!a) return null;
        const run = runs.get(keyOf(e));
        if (run && run.size > 2) return null;
        // A point in the page's corner.
        if (a.rect[2] - a.rect[0] > 1 || a.rect[0] - lay.left(a.page) > 5) return a;
        const t = bareText(e.title).slice(0, 40);
        const got = t.length > 3 ? (lay.starts.get(a.page) || []).find((x) => x.t.startsWith(t)) : null;
        return got ? { page: a.page, rect: got.at } : a;
    });
}

/** Where an entry stands for its section: its picture on its own page, else its caption; a free
 *  place's height with the caption's width, which says the column. */
export function wvDoStands(o: WvDocObject): WvDoPlace {
    const p = o.pic && o.pic.page === o.page ? o.pic : null;
    return !p ? { page: o.page, rect: o.rect } : { page: o.page, rect: p.guess ? [o.rect[0], p.rect[1], o.rect[2], p.rect[3]] : p.rect };
}

/** For each of `items`, which of `heads` (the outline's entries in order, null without a place) it
 *  stands under: of those before it in reading order the last on the pages, whatever the outline's
 *  order; -1 before the first. `middle`: where a page's two columns part, null for one column. */
export function wvDoSections(items: ReadonlyArray<{ page: number; rect: number[] }>, heads: ReadonlyArray<{ page: number; rect: number[] } | null>, middle: (page: number) => number | null): number[] {
    type At = { page: number; rect: number[] };
    /** The column a box stands in; 0 across both. */
    const col = (r: number[], mid: number): number => (r[0] < mid - 0.08 * mid && r[2] > mid + 0.08 * mid ? 0 : (r[0] + r[2]) / 2 < mid ? 1 : 2);
    const before = (a: At, b: At, y: number): boolean => {
        if (a.page !== b.page) return a.page < b.page;
        // Text that runs beside a figure: a heading there comes after it.
        if (a.rect[0] >= b.rect[2] - 5 && a.rect[1] < b.rect[3] && a.rect[3] > y) return false;
        const mid = middle(a.page), i = mid === null ? 0 : col(a.rect, mid), j = mid === null ? 0 : col(b.rect, mid);
        return i && j && i !== j ? i < j : a.rect[3] >= y;
    };
    return items.map((it) => {
        let got = -1;
        heads.forEach((x, i) => {
            if (!x || !before(x, it, it.rect[1])) return;
            const last = got < 0 ? null : heads[got];
            if (!last || before(last, x, x.rect[3])) got = i;
        });
        return got;
    });
}

const plainText = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const ASK = /^(fig(?:ure|ura|s)?|abb(?:ildung)?|tab(?:le|leau|elle|la|ela|ella)?|eq(?:uation|n|s)?|gl)?\.?\s*\(?\s?([a-z]{0,2}\s?\d{1,3}(?:\.\d{1,3})*[a-z]?|[ivxl]+)\s?\)?$/;

/** Whether the search `q` finds `o`: a number as anyone writes it ("fig 2", "Fig. 2", "2",
 *  "eq 2.3"; with a word, of that kind alone), else every word anywhere in its label and caption ("CO2", "3D" too). */
export function wvDoMatch(q: string, o: { kind?: WvDoKind; num: string; label: string; caption: string }): boolean {
    const t = plainText(q).replace(/\s+/g, " ").trim();
    if (!t) return true;
    const m = ASK.exec(t);
    if (m && (m[1] || /\d/.test(m[2]))) {
        const kind = !m[1] ? null : /^(fig|abb)/.test(m[1]) ? "figure" : m[1].startsWith("tab") ? "table" : "equation";
        if (kind && o.kind && kind !== o.kind) return false;
        const want = m[2].replace(/\s/g, "");
        const named = o.num.split(/ (?=[A-Z\d])/).concat(o.num).some((n) => {
            const s = plainText(n).replace(/[\s:]/g, "");
            return s === want || (s.startsWith(want) && /^\D/.test(s.slice(want.length)) && /\d$/.test(want));
        });
        if (named || m[1] || !/[a-z]/.test(want)) return named;
    }
    const hay = plainText(o.label + " " + o.caption);
    return t.split(" ").every((x) => hay.includes(x));
}

/** A box of the page as seen (pdf.js's viewport at scale 1, `t` its transform) in the page's points. */
export function wvDoToPage(b: ArrayLike<number>, t: ArrayLike<number>): WvDoRect {
    const det = t[0] * t[3] - t[1] * t[2];
    const at = (x: number, y: number) => [(t[3] * (x - t[4]) - t[2] * (y - t[5])) / det, (t[0] * (y - t[5]) - t[1] * (x - t[4])) / det];
    const p = at(b[0], b[1]), q = at(b[2], b[3]);
    return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
}

/** Whether a pixel of an RGBA picture is drawn on, against the page's own colour: the commonest
 *  outside `box`, where a figure's own ground (a black photograph) does not count, or along the edge
 *  when nearly nothing is outside. What lies in `skip` is not. */
function drawnIn(px: ArrayLike<number>, W: number, H: number, box: WvDoRect | null, skip: ReadonlyArray<ArrayLike<number>>): (x: number, y: number) => boolean {
    const count = new Map<number, number>();
    const all = box && W * H - w(box) * h(box) > 0.05 * W * H ? box : [2, 2, W - 2, H - 2];
    const step = Math.max(1, Math.floor(Math.sqrt((W * H) / 40000)));
    for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += y < 2 || y >= H - 2 ? step : 1) {
        if (x >= all[0] && x < all[2] && y >= all[1] && y < all[3]) { x = Math.max(x, Math.ceil(all[2]) - 1); continue; }
        const i = (y * W + x) * 4, k = (px[i] >> 4) * 256 + (px[i + 1] >> 4) * 16 + (px[i + 2] >> 4);
        count.set(k, (count.get(k) || 0) + 1);
    }
    let bg = 0, most = -1;
    for (const [k, n] of count) if (n > most) { most = n; bg = k; }
    const B = [(bg >> 8) * 16 + 8, ((bg >> 4) & 15) * 16 + 8, (bg & 15) * 16 + 8];
    return (x, y) => {
        const k = (y * W + x) * 4;
        return Math.max(Math.abs(px[k] - B[0]), Math.abs(px[k + 1] - B[1]), Math.abs(px[k + 2] - B[2])) > 40
            && !skip.some((r) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3]);
    };
}

/** A figure's picture without what its neighbours left at its edges -- the feet of the line of text
 *  above, the border of the picture beside: marks at most 4 points deep that run over the edge, with
 *  nothing behind them for a point and a half. `scale` is the pixels per point; `box` the figure's
 *  part of the picture, all of it by default; [x1, y1, x2, y2]. */
export function wvDoTrim(px: ArrayLike<number>, W: number, H: number, scale: number, box: WvDoRect = [0, 0, W, H]): WvDoRect {
    return trimOf(drawnIn(px, W, H, null, []), W, H, scale, box);
}

function trimOf(drawn: (x: number, y: number) => boolean, W: number, H: number, scale: number, box: WvDoRect): WvDoRect {
    const [x1, y1, x2, y2] = box;
    const deep = Math.round(4 * scale), free = Math.max(2, Math.round(1.5 * scale));
    /** How much goes at an edge; `line(i)`: something is drawn i pixels in from it, `n` pixels to the
     *  other; `whole`: the picture ends there too, so that what runs over it is not seen. */
    const cut = (line: (i: number) => boolean, n: number, whole: boolean): number => {
        if (n < 3 * (deep + free) || !(line(0) || (whole && line(1))) || !(whole || line(-1))) return 0;
        let end = line(0) ? 0 : 1;
        while (end <= deep && line(end)) end++;
        if (end > deep) return 0;
        for (let i = end; i < end + free; i++) if (line(i)) return 0;
        return end;
    };
    const row = (y: number) => { for (let x = x1; x < x2; x++) if (drawn(x, y)) return true; return false; };
    const top = y1 + cut((i) => row(y1 + i), y2 - y1, y1 <= 0), end = y2 - cut((i) => row(y2 - 1 - i), y2 - y1, y2 >= H);
    const col = (x: number) => { for (let y = top; y < end; y++) if (drawn(x, y)) return true; return false; };
    return [x1 + cut((i) => col(x1 + i), x2 - x1, x1 <= 0), top, x2 - cut((i) => col(x2 - 1 - i), x2 - x1, x2 >= W), end];
}

/** Points of nothing that end a figure. */
const GAP = 6;

/** The figure in a picture of the room it has (WvDoPic): from its image block's part `box`, what a
 *  neighbour left at an edge cut off, then every other edge moved out to the first `GAP` points of
 *  nothing. Without `box`, all that is drawn there; null when that is blank. In pixels, `skip` too;
 *  a hair of the page is left around it. */
export function wvDoFit(px: ArrayLike<number>, W: number, H: number, scale: number, box: WvDoRect | null = null, skip: ReadonlyArray<ArrayLike<number>> = []): WvDoRect | null {
    const drawn = drawnIn(px, W, H, box, skip);
    /** Two pixels more, never back over what was cut. */
    const air = (a: WvDoRect, [x1, y1, x2, y2]: WvDoRect): WvDoRect => [Math.max(x1, a[0] - 2), Math.max(y1, a[1] - 2), Math.min(x2, a[2] + 2), Math.min(y2, a[3] + 2)];
    if (!box) {
        const part = trimOf(drawn, W, H, scale, [0, 0, W, H]), ink = inkOf(drawn, part);
        return ink && air(ink, part);
    }
    const r: WvDoRect = [Math.max(0, Math.floor(box[0])), Math.max(0, Math.floor(box[1])), Math.min(W, Math.ceil(box[2])), Math.min(H, Math.ceil(box[3]))];
    const own = trimOf(drawn, W, H, scale, r), gap = Math.max(2, Math.round(GAP * scale));
    const held = own.map((v, i) => v !== r[i]), out = own.slice() as WvDoRect;
    const line = (side: number, v: number) => {
        if (side % 2) { for (let x = out[0]; x < out[2]; x++) if (drawn(x, v)) return true; }
        else for (let y = out[1]; y < out[3]; y++) if (drawn(v, y)) return true;
        return false;
    };
    // An edge moved out makes the sides beside it longer: once more, until nothing moves.
    for (let again = true, n = 0; again && n < 8; n++) {
        again = false;
        for (const side of [1, 3, 0, 2]) {
            if (held[side]) continue;
            const by = side < 2 ? -1 : 1, last = side < 2 ? 0 : (side === 2 ? W : H) - 1;
            for (let v = side < 2 ? out[side] - 1 : out[side], blank = 0; (last - v) * by >= 0 && blank < gap; v += by) {
                if (!line(side, v)) { blank++; continue; }
                blank = 0; again = true;
                out[side] = side < 2 ? v : v + 1;
            }
        }
    }
    return air(out, [held[0] ? out[0] : 0, held[1] ? out[1] : 0, held[2] ? out[2] : W, held[3] ? out[3] : H]);
}

/** The box of what is drawn in a part of a picture. Null: blank, or only the rule under a page's
 *  header. */
function inkOf(drawn: (x: number, y: number) => boolean, [X1, Y1, X2, Y2]: WvDoRect): WvDoRect | null {
    const rows: Array<[number, number] | null> = [];
    for (let y = Y1; y < Y2; y++) {
        let a = -1, z = -1;
        for (let x = X1; x < X2; x++) if (drawn(x, y)) { if (a < 0) a = x; z = x; }
        rows.push(a < 0 ? null : [a, z + 1]);
    }
    const H = rows.length;
    let top = rows.findIndex((r) => r);
    if (top < 0) return null;
    // A long thin line alone at the top is the page's rule.
    let end = top;
    while (end < H && rows[end]) end++;
    const first = rows[top];
    if (first && end - top <= 3 && first[1] - first[0] > 0.6 * (X2 - X1) && !rows.slice(end, end + 3).some((r) => r)) {
        top = rows.findIndex((r, y) => y >= end && !!r);
        if (top < 0) return null;
    }
    let bottom = H;
    while (bottom > top && !rows[bottom - 1]) bottom--;
    let x1 = X2, x2 = X1;
    for (let y = top; y < bottom; y++) { const r = rows[y]; if (r) { x1 = Math.min(x1, r[0]); x2 = Math.max(x2, r[1]); } }
    return x2 - x1 < 8 || bottom - top < 8 ? null : [x1, Y1 + top, x2, Y1 + bottom];
}
