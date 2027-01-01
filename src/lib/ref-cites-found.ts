// R4 (MJT 2026-12-17 13:27, "Do R4 now"; DEC-17): the places a paper cites each entry at, Zotero's
// AND the ones Weavero's own matcher finds (lib/cite-find.ts), in ONE list -- the References
// reference menu's "Cited on" (its card's column, the right-click menu's list) and the grey ring's card all
// read `entry.cites` (the References section's "Cited N times" line is gone: MJT 2026-12-20 16:11).
//
// The matcher runs over EVERY page at once, on characters rebuilt here from the structure data's
// text maps (no pdf.js): never from the reader's per-page memo of the pages loaded so far
// (cite-zones.ts _wvCzFix), whose count would change while the user scrolls. The rebuild is the
// offline scorer's (its buildPages, 2026-12-04), on which the matcher's
// accuracy was measured (work/backrefs-feasibility-2026-12-02.md and the citefind plan): it guesses
// ligatures where wvSdtRunAligned (lib/sdt-run-text.ts) gives up on a run, so it is kept as measured.
//
// Rules: one place per citation; where Zotero and Weavero both have one (same page, boxes
// overlapping) Zotero's is kept -- the matcher is also handed Zotero's citations as overlays, so it
// adds none over them; places in page order, then reading order; the same page label, boxes and
// sentence as Zotero's (ref-cites.ts wvRefCiteSentence). Zotero's own places leave a list only
// where the matcher hides Zotero's citation in the reader AND reads its own there (cite-find.ts:
// a false numbered one, an author-year one Weavero reads fuller and replaces, or a year alone sent to another author's work), or hides a bare
// word (a name with no year, "Reynolds") -- never a hidden number with nothing in its place, nor the "et al." of a
// citation whose year stays and which fits one work alone (citefp cut 3, MJT
// 2026-12-20 23:05: "the card must show what the reader shows"; this narrows DEC-18, which kept
// every author-year citation of Zotero's), never by the accuracy rules below; the matcher's
// strict rules (DEC-16) are its own, unchanged. An entry with no place keeps no `cites` (its menu then shows no
// "Cited on", never "0" nor "not cited": refs.ts _wvRefsMenuCites). Pure: no Zotero, no DOM
// (test/unit/ref-cites-found.unit.ts).

import { AFTER_WORD, wvCfDocFor, wvCfMatchPage, wvCfPrepare, wvCfProvenOf, wvCfSetProven, wvCfStyle, wvCfZoteroForms } from "./cite-find";
import type { WvCfChar, WvCfOverlay, WvCfProven, WvCfStyle } from "./cite-find";
import type { WvRefEntry } from "./ref-list";
import { wvRefLabelNum } from "./ref-dest";
import { wvRefCiteSentence, WV_REF_CITES_MAX } from "./ref-cites";
import type { WvRefCite } from "./ref-cites";
import { wvCopiesOne } from "./cite-copies";

/** A node of the structure data, as far as the rebuild reads it. */
interface Node {
    type?: string;
    text?: unknown;
    content?: unknown;
    refs?: unknown;
    reference?: unknown;
    flowClass?: string;
    /** The path of the part of the same paragraph before this one (the column or page before). */
    previousPart?: unknown;
    style?: { sup?: unknown; sub?: unknown } | null;
    anchor?: { textMap?: unknown; pageRects?: unknown } | null;
}

interface Doc {
    content?: unknown;
    catalog?: { pages?: Array<{ label?: unknown }> } | null;
}

interface Ch extends WvCfChar {
    rect: number[];
    /** The last character of a block (a heading, a paragraph in all its parts): a quote never runs across it. */
    blockEnd?: boolean;
}

/** A place Weavero found: plain fields (a cache of entries JSON-copies them as they are). */
export interface WvRefCiteFound extends WvRefCite {
    /** Found by Weavero's matcher, not in Zotero's structure data. */
    readonly found: true;
}

/** Every page's characters in reading order, and Zotero's citations on it as overlays. */
export interface WvSdtPages {
    pages: Ch[][];
    overlays: WvCfOverlay[][];
}

const num = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const kidsOf = (n: Node | null | undefined): Node[] => (n && Array.isArray(n.content) ? (n.content as unknown[]).filter((k): k is Node => !!k && typeof k === "object") : []);

function textOfNode(n: Node | null): string {
    if (!n) return "";
    if (typeof n.text === "string") return n.text;
    const kids = kidsOf(n);
    const inline = kids.some((k) => typeof k.text === "string");
    return kids.map(textOfNode).join(inline ? "" : " ");
}

function nodeAt(s: Doc, path: unknown): Node | null {
    if (!Array.isArray(path) || !path.length) return null;
    let kids: unknown = s.content, n: Node | null = null;
    for (const i of path) {
        n = Array.isArray(kids) ? (kids[i] as Node) : null;
        if (!n || typeof n !== "object") return null;
        kids = n.content;
    }
    return n;
}

/** The reference block a run's link names (the node itself or an ancestor flagged `reference`). */
function refBlock(s: Doc, path: unknown): Node | null {
    if (!Array.isArray(path)) return null;
    const n = nodeAt(s, path);
    if (n && n.reference) return n;
    for (let L = path.length - 1; L > 0; L--) {
        const a = nodeAt(s, path.slice(0, L));
        if (a && a.reference) return a;
    }
    return null;
}

/** Every page's characters, from the runs' text maps ([flag, page, x1, y1, x2, y2, c, c, ...], c
 *  a width or [gap, width], one per non-space glyph; lib/sdt-run-text.ts), with spaces and line
 *  ends, and Zotero's citations (runs linked to reference blocks) and matched internal links as the
 *  reader would hand them to the matcher. */
export function wvSdtPages(sIn: unknown): WvSdtPages {
    const out: WvSdtPages = { pages: [], overlays: [] };
    const g = sdtPagesSteps(sIn, out);
    while (!g.next().done) { /* every step at once */ }
    return out;
}

/** Runs walked between two steps of the rebuild (sdtPagesSteps): a book's 200 000 runs are
 *  a few thousand steps, each well under a millisecond. */
const RUNS_PER_STEP = 32;

/** wvSdtPages in steps: `out` filled as the walk goes, a `yield` every RUNS_PER_STEP runs,
 *  so that a caller can stop between two steps and go on later (wvRefCitesFoundJob). */
function* sdtPagesSteps(sIn: unknown, out: WvSdtPages): Generator<void, void, void> {
    const s = (sIn && typeof sIn === "object" ? sIn : {}) as Doc;
    const nPages = (s.catalog && Array.isArray(s.catalog.pages) ? s.catalog.pages : []).length;
    const pages: Ch[][] = Array.from({ length: nPages }, () => []);
    const overlays: WvCfOverlay[][] = Array.from({ length: nPages }, () => []);
    out.pages = pages;
    out.overlays = overlays;
    let runs = 0;
    let last: { ch: Ch; page: number; x2: number; y: number } | null = null;
    const endLine = () => { if (last) { last.ch.lineBreakAfter = true; last.ch.spaceAfter = false; } };
    const endBlock = () => { endLine(); if (last) last.ch.blockEnd = true; };
    const walkRun = (r: Node, flow: string): { ch: Ch; page: number }[] | null => {
        let lines: unknown[] = [];
        try {
            const tm = r.anchor && r.anchor.textMap;
            const v: unknown = typeof tm === "string" ? JSON.parse(tm) : tm;
            lines = Array.isArray(v) ? v : [];
        }
        catch (e) { lines = []; }
        let ls = lines.filter((L): L is unknown[] => Array.isArray(L) && L.length >= 6);
        // A line with no widths is ONE glyph filling the line's box.
        ls = ls.map((L) => (L.length === 6 ? L.concat([num(L[4]) - num(L[2])]) : L));
        const text = typeof r.text === "string" ? r.text : "";
        if (!ls.length) { if (/\s$/.test(text) && last) last.ch.spaceAfter = true; return null; }
        const st = r.style || {};
        let li = 0, ci = 0, x = num(ls[0][2]);
        const made: { ch: Ch; page: number }[] = [];
        const chars = Array.from(text);
        // One map entry per GLYPH: a ligature ("fi", "ffl") is one entry for two or three letters.
        // When the text has more letters than the map has entries, the first such pairs share one.
        const nonSpace = chars.filter((c) => !/\s/.test(c)).length;
        const entries = ls.reduce((a, L) => a + L.length - 6, 0);
        let deficit = nonSpace - entries;
        const shareNext = new Set<number>();
        if (deficit > 0) {
            for (let k = 0; k + 1 < chars.length && deficit > 0; k++) {
                const tri = chars.slice(k, k + 3).join("");
                if (/^ff[il]$/.test(tri) && deficit >= 2) { shareNext.add(k); shareNext.add(k + 1); deficit -= 2; k += 2; continue; }
                if (/^f[fil]$/.test(tri.slice(0, 2))) { shareNext.add(k); deficit -= 1; k += 1; }
            }
        }
        let pend: { w: number; n: number; i: number } | null = null;
        for (let k = 0; k < chars.length; k++) {
            const c = chars[k];
            if (/\s/.test(c)) { if (last) last.ch.spaceAfter = true; continue; }
            let L: unknown[], w: number, gap = 0;
            if (pend && pend.i < pend.n) {
                L = ls[Math.min(li, ls.length - 1)]; w = pend.w / pend.n; pend.i++;
                if (pend.i >= pend.n) pend = null;
            }
            else {
                while (li < ls.length && 6 + ci >= ls[li].length) { li++; ci = 0; if (li < ls.length) x = num(ls[li][2]); }
                L = ls[Math.min(li, ls.length - 1)];
                if (li >= ls.length) w = 0.5;
                else {
                    const e = L[6 + ci];
                    gap = Array.isArray(e) ? num(e[0]) : 0; w = Array.isArray(e) ? num(e[1]) : num(e); ci++;
                }
                if (shareNext.has(k)) {
                    let n = 1;
                    while (shareNext.has(k + n - 1) && n < 3) n++;
                    pend = { w, n, i: 1 }; w = w / n;
                }
            }
            if (!Number.isFinite(w)) w = 0.5;
            if (!Number.isFinite(gap)) gap = 0;
            x += gap;
            const page = num(L[1]), y1 = num(L[3]), y2 = num(L[5]);
            const rect = [x, y1, x + w, y2];
            x += w;
            if (!(page >= 0 && page < nPages)) continue;
            // A new line: another page, or the pen went back left / another height without overlap.
            if (last && (last.page !== page || rect[0] < last.x2 - 1.5 || Math.abs(((y1 + y2) / 2) - last.y) > Math.max(y2 - y1, 4) * 1.2)) {
                if (!last.ch.lineBreakAfter) {
                    // A line-end hyphen pdf.js joined (structure.js marks it ignorable).
                    if (last.ch.c === "-" && /\p{Ll}/u.test(c)) last.ch.ignorable = true;
                    endLine();
                }
            }
            const ch: Ch = { c, rect, sup: !!st.sup, sub: !!st.sub, fontName: "", fontSize: y2 - y1, spaceAfter: false, lineBreakAfter: false };
            if (flow) ch.flowClass = flow;
            pages[page].push(ch);
            last = { ch, page, x2: rect[2], y: (y1 + y2) / 2 };
            made.push({ ch, page });
            // A line flagged 1 ends with a hyphen the text dropped, the word going on after it:
            // put it back, ignorable, as pdf.js keeps it.
            if (li < ls.length && L === ls[li] && 6 + ci >= L.length && num(L[0]) === 1 && !(pend && pend.i < pend.n) && /\p{Ll}/u.test(chars[k + 1] || "")) {
                const hy: Ch = { c: "-", rect: [x, y1, x + 3, y2], sup: false, sub: false, fontName: "", fontSize: y2 - y1, spaceAfter: false, lineBreakAfter: true, ignorable: true };
                if (flow) hy.flowClass = flow;
                pages[page].push(hy);
                last = { ch: hy, page, x2: x + 3, y: (y1 + y2) / 2 };
            }
        }
        return made;
    };
    const runBoxesByPage = (made: { ch: Ch; page: number }[]) => {
        const byPage = new Map<number, number[][]>();
        let cur: number[] | null = null, curPage = -1;
        for (const m of made) {
            const r = m.ch.rect;
            if (cur && m.page === curPage && r[0] >= cur[2] - 1.5 && Math.abs((r[1] + r[3]) / 2 - (cur[1] + cur[3]) / 2) < (cur[3] - cur[1])) {
                cur[0] = Math.min(cur[0], r[0]); cur[1] = Math.min(cur[1], r[1]); cur[2] = Math.max(cur[2], r[2]); cur[3] = Math.max(cur[3], r[3]);
            }
            else {
                cur = r.slice(); curPage = m.page;
                if (!byPage.has(curPage)) byPage.set(curPage, []);
                byPage.get(curPage)!.push(cur);
            }
        }
        return byPage;
    };
    const visit = function* (n: Node, flow: string): Generator<void, void, void> {
        const f = n.flowClass || flow;
        if (typeof n.text === "string") {
            if (++runs % RUNS_PER_STEP === 0) yield;
            const made = walkRun(n, f);
            const refs = Array.isArray(n.refs) ? (n.refs as unknown[]) : [];
            if (made && made.length && refs.length) {
                const blocks = refs.map((p) => refBlock(s, p)).filter((b): b is Node => !!b);
                const boxes = runBoxesByPage(made);
                if (blocks.length === refs.length) {
                    for (const [pg, rects] of boxes) overlays[pg].push({ type: "citation", source: "sdt", rects, refTexts: blocks.map(textOfNode) });
                }
                else if (!blocks.length) {
                    let dest: WvCfOverlay["dest"] = null;
                    for (const p of refs) {
                        const t = nodeAt(s, p);
                        const pr = t && t.anchor && t.anchor.pageRects;
                        if (Array.isArray(pr) && pr.length && Array.isArray(pr[0])) {
                            const pg = num(pr[0][0]);
                            dest = { pageIndex: pg, rects: pr.filter((q: unknown) => Array.isArray(q) && num(q[0]) === pg).map((q: unknown[]) => q.slice(1, 5).map(num)) };
                            break;
                        }
                    }
                    if (dest) for (const [pg, rects] of boxes) overlays[pg].push({ type: "internal-link", source: "matched", rects, dest });
                }
            }
            return;
        }
        const kids = kidsOf(n);
        const inline = kids.some((k) => typeof k.text === "string");
        for (const k of kids) {
            if (!inline) endBlock();
            yield* visit(k, f);
        }
        if (!inline || n.type) endBlock();
    };
    const goOn = () => { if (last) last.ch.blockEnd = false; };
    let before: Node | null = null;
    for (const b of kidsOf(s as Node)) {
        endBlock();
        if (before && nodeAt(s, b.previousPart) === before) goOn();
        yield* visit(b, "");
        before = b;
    }
    endBlock();
}

/** A page's text, each char's offset in it (line ends as one space, a joined hyphen dropped),
 *  and where each block starts in it (`blocks`, ascending). */
function pageText(chars: ReadonlyArray<Ch>): { t: string; at: number[]; blocks: number[] } {
    let t = "";
    const at: number[] = [];
    const blocks: number[] = [0];
    for (const ch of chars) {
        at.push(t.length);
        if (!(ch.ignorable && ch.lineBreakAfter)) t += ch.c;
        if ((ch.lineBreakAfter && !ch.ignorable) || (!ch.lineBreakAfter && ch.spaceAfter)) t += " ";
        if (ch.blockEnd) blocks.push(t.length);
    }
    return { t, at, blocks };
}

/** A found place's quote (wvRefCiteSentence), kept inside the citation's own block: a heading
 *  with no full stop ("Introduction") is never the start of the next paragraph's sentence. */
function sentenceIn(t: string, blocks: ReadonlyArray<number>, a: number, b: number): { pre: string; post: string } {
    const s = wvRefCiteSentence(t, a, b);
    let bs = 0, be = t.length;
    for (const k of blocks) {
        if (k <= a) bs = k;
        else if (k >= b) { be = k; break; }
    }
    const pre = t.slice(bs, a).replace(/\s+/g, " ").replace(/^ /, "");
    const post = t.slice(b, be).replace(/\s+/g, " ").replace(/ $/, "");
    return {
        pre: pre.length < s.pre.replace(/^…/, "").length ? pre : s.pre,
        post: post.length < s.post.replace(/…$/, "").length ? post : s.post,
    };
}

function overlaps(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
    return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
}

/** Two boxes share more than a touch: over a point across and half the lower one's height
 *  (neighbours on a line meet by a fraction of a point; cite-find.ts crosses). */
function crossing(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    return w > 1 && h > 0.5 * Math.min(a[3] - a[1], b[3] - b[1]);
}

/** The index in `chars` of the first character whose centre is in one of `rects` ([x1, y1, x2,
 *  y2]); -1 when none. */
function firstUnder(chars: ReadonlyArray<Ch>, rects: ReadonlyArray<ArrayLike<number>>): number {
    for (let i = 0; i < chars.length; i++) {
        const r = chars[i].rect, cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
        if (rects.some((q) => cx >= q[0] - 0.5 && cx <= q[2] + 0.5 && cy >= q[1] - 0.5 && cy <= q[3] + 0.5)) return i;
    }
    return -1;
}

/** What only joins a citation's names and year: "et al.", "and", a bracket, a comma (spaces are not in the page's characters). */
const JOINT = /^(?:et|al|and|und|[^\p{L}\d])*$/iu;
/** A year, in such a text: not a part of a longer number, of a decimal or of a DOI. */
const YEAR_UNDER = /(?<!\d|\d\.)(?:1[5-9]|20)\d\d(?!\d|\.\d)/;

/** The characters whose centre is in one of `rects`, in reading order. */
function textUnder(chars: ReadonlyArray<Ch>, rects: ReadonlyArray<ArrayLike<number>>): string {
    let s = "";
    for (const ch of chars) {
        const r = ch.rect, cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
        if (rects.some((q) => cx >= q[0] - 0.5 && cx <= q[2] + 0.5 && cy >= q[1] - 0.5 && cy <= q[3] + 0.5)) s += ch.c;
    }
    return s;
}

/** How a found citation's number is drawn (WvRefCite.form); "" for a name or a year. */
function formOf(text: string, raised: boolean): WvRefCite["form"] {
    if (text.startsWith("[")) return "square";
    if (/^\(\s*\d/.test(text)) return "round";
    // A range's dash alone too, its middle entries' place (cite-find.ts piecesLeft).
    if (/^[\d–—−‐-]/u.test(text)) return raised ? "raised" : "plain";
    return "";
}

// The two accuracy rules (R4 accuracy check of 2026-12-17, section 3 of its report: 25
// wrong of 2,446 found places, a wrong place being worse than a missed one). They drop places
// Weavero found, never Zotero's.
// 1. A book whose notes are numbered again in each chapter (23 wrong): every
//    superscript "181" went to the one note 181 of the list, 70 to 500 pages away. In a
//    footnote-style paper a superscript found place is kept only within 1 page of its note.
//    Never for bracketed numbers: a thesis with a list at each chapter's end would
//    lose 13 right places.
// 2. "Monahan et al., 1982, 1983b, 1986": the year 1986 went to a two-author entry. A year
//    that follows an "X et al." group goes only to an entry with 3 or more authors.

/** Footnote-style: the entries (`entryPages`, each entry's pages) sit on 5 or more pages, at
 *  least 3 of them in the first 75 % of the document's `nPages`. */
export function wvRefFootnoteStyle(entryPages: ReadonlyArray<ReadonlyArray<number>>, nPages: number): boolean {
    const pages = new Set<number>();
    for (const ps of entryPages) for (const p of ps) pages.add(p);
    let early = 0;
    for (const p of pages) if (p < nPages * 0.75) early++;
    // Spread through the text: 3 or more runs of pages, each more than 2 pages from the next. One
    // list before a long appendix or supplement (a numbered article, pp. 12-17 of 30, a figure
    // page inside it) is one run, never footnotes (review of r4cites, 2026-12-17, finding 4).
    const sorted = Array.from(pages).sort((x, y) => x - y);
    let runs = sorted.length ? 1 : 0;
    for (let k = 1; k < sorted.length; k++) if (sorted[k] - sorted[k - 1] > 2) runs++;
    return pages.size >= 5 && early >= 3 && runs >= 3;
}

/** A found place on `page` is within 1 page of its note (on `entryPages`). */
export function wvRefFoundNearEntry(page: number, entryPages: ReadonlyArray<number>): boolean {
    return entryPages.some((p) => Math.abs(p - page) <= 1);
}

/** A bare year ("1986", "1983b", "(1990)"). */
const BARE_YEAR = /^\(?\s*\d{4}[a-z]?\s*\)?$/;
/** The text before a year ends with "et al." (or "et al .", cite-find.ts NAME_TOK) then only years: the group the year follows.
 *  "etal" and a name glued to it ("Doeet al.") are an OCR text layer's. */
const AFTER_ET_AL = /et\s*al\b(?:\s?\.)?[\s,([]*(?:\d{4}[a-z]?(?:\s*,\s*[a-z]\b)*[\s,]*(?:(?:and\b|&)\s*)?)*$/u;

/** Initials: "E.", "E.C.", "Ch.", "J.-P.", "K. L." */
const INITIALS = String.raw`(?:\p{Lu}\p{Ll}?\.[\s-]*)+`;
/** A surname's particles, small ("Fernandez de la Rosa", "van der Berg") or capitalised, as a
 *  name in its own language writes them ("Le Gal", "Van Dyke", "De Gennes", "Della Valle"). Each once here: twice, a run
 *  of them is read in twice as many ways for each one more. */
const PARTICLE = String.raw`(?:d[ai]|de[ls]?|la|le|van|von|der|den|ten|ter|dos|du|D[ai]|De[ls]?|Della|La|Le|Van|Von|Der|Den|Ten|Ter|Dos|Du)`;
/** The name itself: not a particle with a name after it, else a run of them can be cut at each one (review of
 *  refslearn147, 2026-12-26). "Le, K." and "K. Du (2001)" are names. */
const NAME_WORD = String.raw`(?!${PARTICLE}\s+(?:${PARTICLE}\s|\p{Lu}))\p{Lu}[\p{L}'’-]*`;
/** A surname, with its particles ("O'Neil", "Le Gal"). */
const SURNAME = String.raw`(?:${PARTICLE}\s+)*${NAME_WORD}(?:\s+(?:${PARTICLE}\s+)+${NAME_WORD})*`;
/** One author: "Surname, I." -- the surname also two capitalised words ("López Herrera, J. M.";
 *  the comma and the initials after it mark them as a name) -- or "I. Surname". */
const AUTHOR = String.raw`(?:${SURNAME}(?:\s+\p{Lu}[\p{L}'’-]*)?\s*,\s*${INITIALS}|${INITIALS}\s*${SURNAME})`;
/** Between two authors: ",", "&", "and", glued by OCR too (",andK.L."). */
const AUTHOR_SEP = String.raw`\s*(?:,\s*and|,\s*&|,|&|and)\s*`;
const AUTHOR_LIST = new RegExp(String.raw`^\s*(${AUTHOR}(?:${AUTHOR_SEP}${AUTHOR})*)`, "u");
const AUTHOR_ONE = new RegExp(AUTHOR, "gu");
/** wvRefAuthorCount's "not sure" checks on what follows the list, made once (they run for each
 *  found place of a year after "et al."). */
const AFTER_LIST_AUTHOR = new RegExp(String.raw`^\s*[,.;]?\s*${AUTHOR}`, "u");
const AFTER_LIST_AND = /^\s*,?\s*(?:&|and\b)/u;
const AFTER_LIST_MORE = new RegExp(String.raw`,\s*${SURNAME}\s*,\s*\p{Lu}\p{Ll}?\.`, "u");

/** How many authors the head of an entry (its text before the year) names, read as a list of
 *  "Surname, I." / "I. Surname" -- or -1 when that reading is not sure: a name it cannot read
 *  (a full first name, no initials), or what follows the list still looks like a name with
 *  initials. A second count of the authors for the "et al." rule: the matcher's own reading
 *  (cite-find.ts authorsOf) takes a title word glued to the last name by an OCR text layer for
 *  one more author ("Doe, E.C., and I. Roe,Whitecaps ..." read as three: the Monahan case of
 *  the accuracy check). */
export function wvRefAuthorCount(head: string): number {
    const m = AUTHOR_LIST.exec(head);
    if (!m) return -1;
    const rest = head.slice(m[0].length);
    // What follows must start like a title or a year, never like another author ("Roe, K."),
    // nor with the word that brings the last author ("& Le Gal, P." when a name is not read:
    // review of tworefs, 2026-12-17, finding 3).
    if (AFTER_LIST_AUTHOR.test(rest) || AFTER_LIST_AND.test(rest)) return -1;
    if (AFTER_LIST_MORE.test(rest.slice(0, 120))) return -1;
    return (m[1].match(AUTHOR_ONE) || []).length;
}

/** `cite` is a bare year that follows an "X et al." group (`before`: the page's text before it). */
export function wvRefYearAfterEtAl(cite: string, before: string): boolean {
    return BARE_YEAR.test(cite.trim()) && AFTER_ET_AL.test(before.slice(-200));
}

/** `entries` (wvRefList with `cites`) with the places Weavero's matcher finds on every page of
 *  the structure `s` merged into each entry's `cites` (above), all at once (the job below, run
 *  to its end). The entries are changed in place and returned; how many places were added is
 *  `added`. */
export function wvRefCitesAddFound(s: unknown, entries: WvRefEntry[]): { entries: WvRefEntry[]; added: number } {
    const job = wvRefCitesFoundJob(s, entries);
    job.step(Infinity);
    return { entries, added: job.added };
}

/** The found places' work in slices: the References section is drawn with Zotero's places
 *  first, then this runs a slice per task until it is done (refs.ts _wvRefsFoundRun; the
 *  book of 1394 entries took 1.27 s in one block, the R4 cost measure). */
export interface WvRefCitesFoundJob extends WvRefSlicesJob {
    /** How many places were added (0 until done). */
    readonly added: number;
    /** The indexes of the entries whose `cites` changed (empty until done). */
    readonly changed: number[];
}

/** Work done a slice per task (wvRefCitesFoundJob, wvRefProveStyleJob). */
export interface WvRefSlicesJob {
    /** Work until `budgetMs` have passed (the step under way is finished first: each is a
     *  few runs of the rebuild, one page's matching or a few entries' merge); true once the
     *  job is done -- its result is there then, in the same step, all of it together. */
    step(budgetMs: number): boolean;
    readonly done: boolean;
    /** Slices run, the longest one and all of them together, in ms (the clock's): a spec
     *  compares the longest with the whole, which no machine's speed changes. */
    readonly slices: number;
    readonly longestMs: number;
    readonly busyMs: number;
}

const clockNow = (): number => (typeof performance !== "undefined" && performance && typeof performance.now === "function" ? performance.now() : Date.now());

/** The steps `g` in slices. `now`: the clock (tests). */
class Slices implements WvRefSlicesJob {
    done = false;
    slices = 0;
    longestMs = 0;
    busyMs = 0;
    /** Let go once done: a finished generator still held its frame -- the structure, every page's
     *  rebuilt characters and the prepared list (Node, a 1394-entry book: 472 MB kept by a finished
     *  job beside a 3 MB list; measured in Node). */
    private g: Generator<void, void, void> | null;
    constructor(g: Generator<void, void, void>, private readonly now: () => number) { this.g = g; }
    step(budgetMs: number): boolean {
        if (this.done || !this.g) return true;
        const gen = this.g;
        const t0 = this.now();
        this.slices++;
        try {
            for (;;) {
                if (gen.next().done) { this.done = true; this.g = null; break; }
                if (this.now() - t0 >= budgetMs) break;
            }
        }
        catch (e) { this.done = true; this.g = null; throw e; }
        finally { const dt = this.now() - t0; this.longestMs = Math.max(this.longestMs, dt); this.busyMs += dt; }
        return this.done;
    }
}

class FoundSlices extends Slices implements WvRefCitesFoundJob {
    constructor(g: Generator<void, void, void>, now: () => number, private readonly res: { added: number; changed: number[] }) { super(g, now); }
    get added() { return this.res.added; }
    get changed() { return this.res.changed; }
}

/** A job adding the places Weavero finds on the pages of `s` to `entries` (wvRefCitesAddFound
 *  in steps). Nothing in `entries` changes before the last step. `now`: the clock (tests). */
export function wvRefCitesFoundJob(s: unknown, entries: WvRefEntry[], now: () => number = clockNow): WvRefCitesFoundJob {
    const res = { added: 0, changed: [] as number[] };
    return new FoundSlices(foundSteps(s, entries, res), now, res);
}

/** Entries merged between two steps of the merge. */
const ENTRIES_PER_STEP = 16;

/** A style Zotero has no citation of is read only when its citations are at least this many ... */
const PROVEN_MIN = 3;
/** ... and name at least this part of the list. The papers known to cite by raised numbers: 0.52 of the
 *  list or more, but 2 of 110; raised footnote marks and exponents in the other numbered papers:
 *  0.17 at most (587 papers, 2026-12-26). */
const PROVEN_COVER = 0.5;

/** Lists or ranges ("(1, 2)", "(4–6)") a paper citing in round brackets has at least: an equation's
 *  number, a note's or an enumeration's stands alone. */
const ROUND_LISTS_MIN = 2;
/** Lines ending in a number in round brackets with no word before it: this many are the paper's
 *  own equations, and none of its "(n)" is read (0 or 1 in the papers that cite so). */
const TAGS_MIN = 3;

/** The styles to try for a numbered list whose labels are no brackets, Zotero's own places not
 *  telling one: raised numbers, and round brackets (those also where Zotero links some "(n)"). */
function stylesToProve(entries: ReadonlyArray<WvRefEntry>, s: unknown): WvCfStyle[] {
    const z = wvCfZoteroForms(entries), st = wvCfStyle(entries, z);
    if (st.kind !== "numbered" || Number(z.raised) >= PROVEN_MIN || z.square) return [];
    const has = numbersDrawn(s);
    const out: WvCfStyle[] = [];
    if (!z.round && has.raised >= PROVEN_MIN) out.push({ ...st, kind: "superscript", superscript: true, brackets: false });
    if (has.lists >= ROUND_LISTS_MIN) out.push({ ...st, kind: "paren", parens: true, single: true, brackets: false });
    return out;
}

/** How many raised numbers and "(1, 2)" the structure's text holds. Reads no text map: most
 *  papers stop here. */
function numbersDrawn(s: unknown): { raised: number; lists: number } {
    const out = { raised: 0, lists: 0 };
    const visit = (x: Node): void => {
        if (typeof x.text !== "string") { kidsOf(x).forEach(visit); return; }
        if (x.style && x.style.sup && /^\s*\d/.test(x.text)) out.raised++;
    };
    const blocks = (x: Node): void => {
        const kids = kidsOf(x);
        if (kids.some((k) => typeof k.text === "string")) out.lists += (textOfNode(x).match(/\(\d{1,3}\s*[,;–—−‐-]\s*\d{1,3}\b/g) || []).length;
        else kids.forEach(blocks);
    };
    const root = (s && typeof s === "object" ? s : {}) as Node;
    visit(root); blocks(root);
    return out;
}

/** The page's lines that end in "(n)" with no word right before it: displayed equations. */
function equationTags(chars: ReadonlyArray<Ch>): number {
    return pageLines(chars).filter((l) => /\(\d{1,3}\)$/.test(l) && !AFTER_WORD.test(l.replace(/\(\d{1,3}\)$/, ""))).length;
}

/** The page's lines, as text. */
function pageLines(chars: ReadonlyArray<Ch>): string[] {
    const out: string[] = [];
    let l = "";
    for (const ch of chars) {
        l += ch.c;
        if (ch.lineBreakAfter) { out.push(l.trim()); l = ""; }
        else if (ch.spaceAfter) l += " ";
    }
    return l.trim() ? out.concat(l.trim()) : out;
}

/** Two papers of 587 cite by raised numbers and two in round brackets, "(12)" for the entry "12.",
 *  and no citation of theirs is linked by Zotero, so no style was known and nothing was read
 *  (2026-12-26). Their pages are read as if, and the reading
 *  is kept only when it names half of the list. Journals start an article on the page the one
 *  before ends on: what counts begins at the first citation of the list's first number and stops
 *  at the list's end (13 of the 23 raised numbers of one of the two were its neighbours'). */
function* proveSteps(entries: WvRefEntry[], pages: ReadonlyArray<ReadonlyArray<Ch>>, style: WvCfStyle): Generator<void, WvCfProven | null, void> {
    const own = entries.filter((e) => !e.endnote);
    const doc = wvCfPrepare(entries, style);
    let first = -1, lastPage = -1;
    for (let i = 0; i < entries.length; i++) {
        const n = entries[i].endnote ? null : wvRefLabelNum(entries[i].label);
        if (n !== null && (first < 0 || n < wvRefLabelNum(entries[first].label)!)) first = i;
        if (!entries[i].endnote) for (const r of entries[i].rects || []) lastPage = Math.max(lastPage, r[0]);
    }
    const inList = own.flatMap((e) => (e.rects || []).filter((r) => r[0] === lastPage).map((r) => r.slice(1)));
    const named = new Set<number>();
    const boxes = new Map<number, number[][]>();
    let count = 0, begun = false, lists = 0, tags = 0;
    for (let p = 0; p <= lastPage && p < pages.length; p++) {
        const chars = pages[p];
        if (!chars.length) continue;
        yield;
        if (style.single && (tags += equationTags(chars)) >= TAGS_MIN) return null;
        let end = chars.length;
        if (p === lastPage) while (end > 0 && firstUnder([chars[end - 1]], inList) < 0) end--;
        for (const a of wvCfMatchPage({ pageIndex: p, chars }, doc, []).add) {
            if (a.charIndex >= end || !chars[a.charIndex] || !chars[a.charIndex].sup === style.superscript) continue;
            begun = begun || (!a.aside && a.entryIndexes.indexOf(first) >= 0);
            if (!begun) continue;
            // Beside the body (a caption, a table's exponents): read once the style is known, no proof of it.
            if (a.aside) { boxes.set(p, (boxes.get(p) || []).concat(a.rects)); continue; }
            count++;
            if (/\d\D+\d/.test(a.text)) lists++;
            for (const i of a.entryIndexes) named.add(i);
            boxes.set(p, (boxes.get(p) || []).concat(a.rects));
        }
    }
    const enough = count >= PROVEN_MIN && named.size >= own.length * PROVEN_COVER && (!style.single || lists >= ROUND_LISTS_MIN);
    return enough ? { style, boxes } : null;
}

/** Decides, once per list, a way of citing that Zotero has no citation of (proveSteps), from the
 *  structure `s` the list was read from. Cheap for every other paper. Decided in the last step:
 *  a job stopped before it leaves the list undecided, and the next one starts again. */
function* proveStyleSteps(s: unknown, entries: WvRefEntry[]): Generator<void, void, void> {
    if (wvCfProvenOf(entries) !== undefined) return;
    let found: WvCfProven | null = null;
    try {
        const styles = stylesToProve(entries, s);
        if (styles.length) {
            yield;
            const sp: WvSdtPages = { pages: [], overlays: [] };
            yield* sdtPagesSteps(s, sp);
            for (const style of styles) {
                found = yield* proveSteps(entries, sp.pages as Ch[][], style);
                if (found) break;
            }
        }
    }
    catch (e) { wvCfSetProven(entries, null); throw e; }
    wvCfSetProven(entries, found);
}

/** proveStyleSteps in slices (refs.ts _wvRefsWalkLater): on the longest of 587 papers it was one
 *  block of 129 ms (Node, 2026-12-26). */
export function wvRefProveStyleJob(s: unknown, entries: WvRefEntry[], now: () => number = clockNow): WvRefSlicesJob {
    return new Slices(proveStyleSteps(s, entries), now);
}

/** proveStyleSteps in one go. */
export function wvRefProveStyle(s: unknown, entries: WvRefEntry[]): void {
    wvRefProveStyleJob(s, entries).step(Infinity);
}

function* foundSteps(s: unknown, entries: WvRefEntry[], res: { added: number; changed: number[] }): Generator<void, void, void> {
    if (!entries.length) return;
    yield* proveStyleSteps(s, entries);
    const doc = wvCfDocFor(entries);
    if (!doc.style.authorYear && !doc.style.numbered) return;
    yield;
    const sp: WvSdtPages = { pages: [], overlays: [] };
    yield* sdtPagesSteps(s, sp);
    const { pages, overlays } = sp;
    const labels = ((s && typeof s === "object" ? (s as Doc).catalog : null) || {}).pages || [];
    const labelOf = (p: number) => {
        const v = labels[p] && labels[p].label;
        const l = typeof v === "string" || typeof v === "number" ? String(v) : "";
        return /[\p{L}\p{N}]/u.test(l) ? l : String(p + 1);
    };
    const found: Array<Array<{ c: WvRefCiteFound; at: number }>> = entries.map(() => []);
    // The accuracy rules' facts (above wvRefFootnoteStyle).
    const entryPages = entries.map((e) => (Array.isArray(e.rects) ? e.rects.map((r) => r[0]).filter((p) => Number.isFinite(p)) : []));
    // Works read from endnotes stand at every chapter's end: no sign that the list itself is footnotes (endnotes140).
    const footnotes = wvRefFootnoteStyle(entryPages.filter((_p, i) => !entries[i].endnote), pages.length);
    // Dropped only when the entry clearly names 1 or 2 authors: an entry whose count is not sure
    // keeps the place (a rule drops only what is clearly wrong; review of r4cites, finding 3).
    const notThreePlus = (i: number) => {
        const p = doc.parsed[i];
        if (p && p.etAl) return false;
        const text = String(entries[i].text || "");
        const y = p && p.year ? text.indexOf(p.year) : -1;
        const n = wvRefAuthorCount(text.slice(0, y > 0 ? y : 160));
        return n === 1 || n === 2;
    };
    // Is Zotero's place `z` plainly entry `i`'s: an "et al." no work of one or two authors, and no other work of that
    // first author and year in the list (a copy of the same one is no other)? Zotero takes one of two by chance.
    const plain = (i: number, z: WvRefCite): boolean => {
        const p = doc.parsed[i], cite = String(z.cite || ""), etAl = /\bet\s?al\b/u.test(cite);
        if (!p || !p.authors.length || !p.year || (etAl && notThreePlus(i))) return false;
        return !doc.parsed.some((q, j) => j !== i && q.year === p.year && q.authors[0] === p.authors[0] && !(p.letter && p.letter !== q.letter && cite.includes(p.year + p.letter))
            && !(etAl && notThreePlus(j)) && !wvCopiesOne(String(entries[i].text || ""), String(entries[j].text || "")));
    };
    let added = 0;
    // The boxes of Zotero's citations the matcher hides on each page (the reader hides them too:
    // cite-zones.ts): their places leave the entries' lists below, so the card shows what the
    // reader shows (citefp cut 3, MJT 2026-12-20 23:05).
    const hiddenOn = new Map<number, number[][]>();
    // Zotero cuts one citation in pieces ("Smith", "et al.", ", 2002"), and a hidden one that holds no word of its
    // own (JOINT) is no reason: the place stays while the piece with its year is still shown. Not for a number: of the "(1)"
    // whose brackets are hidden, most are an equation's (2027-01-01).
    const bareOn = new Map<number, { boxes: number[][]; shown: number[][] }>();
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
        const chars = pages[pageIndex];
        if (!chars.length) continue;
        yield;
        const m = wvCfMatchPage({ pageIndex, chars }, doc, overlays[pageIndex]);
        // Only a hidden citation the matcher REPLACES (one of its own citations crosses it), or a
        // word it holds for no citation at all (a bare name, "Reynolds": no digit under it). A
        // hidden NUMBER with nothing in its place keeps Zotero's place: the rebuilt text can differ
        // from the reader's (a line end, a raised mark), and such hides lost true places --
        // pool2022's "66" of "Refs. 48, 66, and 69" (the reader reads the whole group there), its
        // raised "83" (citefp cut 3 gold, card score, 2026-12-20 23:30).
        const addRects = m.add.flatMap((a) => a.rects);
        const boxesOf = (o: WvCfOverlay | undefined): number[][] => (!o || o.type !== "citation" || !Array.isArray(o.rects) ? []
            : o.rects.filter((r) => r && r.length >= 4).map((r) => [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])]));
        const bare: number[][] = [];
        for (const h of m.hide) {
            const rs = boxesOf(overlays[pageIndex][h]);
            if (!rs.length) continue;
            const replaced = rs.some((r) => addRects.some((q) => crossing(r, q)));
            if (!replaced && /\d/.test(textUnder(chars, rs))) continue;
            if (!replaced && JOINT.test(textUnder(chars, rs))) { bare.push(...rs); continue; }
            const hs = hiddenOn.get(pageIndex) || [];
            hs.push(...rs);
            hiddenOn.set(pageIndex, hs);
        }
        if (bare.length) {
            const gone = new Set(m.hide);
            bareOn.set(pageIndex, { boxes: bare, shown: overlays[pageIndex].flatMap((o, i) => (gone.has(i) ? [] : boxesOf(o).filter((r) => YEAR_UNDER.test(textUnder(chars, [r]))))) });
        }
        // The numbers under Zotero's matched links are places too (cite-find.ts `placed`).
        const placesHere = m.add.concat(m.placed);
        if (!placesHere.length) continue;
        const { t, at, blocks } = pageText(chars);
        for (const a of placesHere) {
            const ia = at[a.charIndex] ?? 0;
            const ib = Math.min(t.length, ia + a.text.length);
            const { pre, post } = sentenceIn(t, blocks, ia, ib);
            const rects = a.rects.map((r) => [pageIndex, r[0], r[1], r[2], r[3]]);
            const raised = !!(chars[a.charIndex] && chars[a.charIndex].sup);
            const cite = a.text.replace(/\s+/g, " ").trim();
            const form = formOf(cite, raised);
            const etAlYear = wvRefYearAfterEtAl(cite, t.slice(0, ia));
            for (const i of a.entryIndexes) {
                if (i < 0 || i >= entries.length) continue;
                if (footnotes && form === "raised" && !wvRefFoundNearEntry(pageIndex, entryPages[i])) continue;
                if (etAlYear && notThreePlus(i)) continue;
                found[i].push({ c: { page: pageIndex, label: labelOf(pageIndex), rects, pre, cite, post, form, found: true }, at: a.charIndex });
            }
        }
    }
    // Each entry's new list worked out first, in steps; all set together at the end.
    const next: Array<[number, WvRefCite[]]> = [];
    // A place of Zotero's under a citation the matcher hid: its boxes cross a hidden one's.
    const hidden = (z: WvRefCite, i: number): boolean => {
        if ((z as { found?: boolean }).found) return false;
        const at = z.rects.filter((zr) => zr.length === 4 || zr[0] === z.page).map((zr) => (zr.length === 4 ? zr : zr.slice(1)));
        const on = (boxes: number[][]): boolean => at.some((zr) => boxes.some((h) => crossing(zr, h)));
        if (on(hiddenOn.get(z.page) || [])) return true;
        const b = bareOn.get(z.page);
        return !!b && on(b.boxes) && !(on(b.shown) && plain(i, z));
    };
    for (let i = 0; i < entries.length; i++) {
        if (i % ENTRIES_PER_STEP === ENTRIES_PER_STEP - 1) yield;
        const e = entries[i];
        const own0 = Array.isArray(e.cites) ? e.cites : [];
        const own = hiddenOn.size || bareOn.size ? own0.filter((z) => !hidden(z, i)) : own0;
        const dropped = own0.length - own.length;
        if (!found[i].length && !dropped) continue;
        // Zotero's place, where the matcher found one over it too, is the one kept.
        const mine = found[i].filter(({ c }) => !own.some((z) => z.page === c.page && z.rects.some((zr) => c.rects.some((cr) => (zr[0] === cr[0] || zr.length === 4) && overlaps(zr.length === 4 ? zr : zr.slice(1), cr.slice(1))))));
        // Too many to list: Zotero's stay as they were, the hidden ones too (nothing takes their place).
        if (own.length + mine.length > WV_REF_CITES_MAX) continue;
        if (!mine.length && !dropped) continue;
        // Page order, then reading order: Zotero's places where their first box's text sits (else
        // just after the place before them, which keeps their own order).
        let prev = -1, prevPage = -1;
        const keyed = own.map((z) => {
            const chars = pages[z.page] || [];
            const r4 = z.rects.filter((r) => r.length === 4 || r[0] === z.page).map((r) => (r.length === 4 ? r : r.slice(1)));
            let at = firstUnder(chars, r4);
            if (at < 0) at = z.page === prevPage ? prev : -1;
            prev = at; prevPage = z.page;
            return { c: z, at, zotero: 1 };
        });
        const all = keyed.concat(mine.map((m) => ({ c: m.c, at: m.at, zotero: 0 })));
        all.sort((x, y) => x.c.page - y.c.page || x.at - y.at || y.zotero - x.zotero);
        next.push([i, all.map((x) => x.c)]);
        added += mine.length;
    }
    // An entry left with no place keeps no `cites` (never an empty list).
    for (const [i, cites] of next) {
        if (cites.length) entries[i].cites = cites;
        else delete entries[i].cites;
    }
    res.added = added;
    res.changed = next.map(([i]) => i);
}
