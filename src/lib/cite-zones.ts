// One area per in-text citation in a PDF (WV-TEMP-CITEZONES; MJT 2026-11-25,
// three reports; upstream register #76). Zotero 11 makes a citation's hover and
// click areas from the structure data, one per TEXT NODE (reader
// semantic-overlays.mjs projectPDFSDTPage -> addPageOverlay), so
//   - a font change splits one citation: "Thoranel et al. 2012" with an italic
//     "et al." was three areas to the same reference (Constante-Amores et al.
//     2023, JFM, p. 2);
//   - the node can stop short of the citation: "Clerc (2004" without its ")",
//     "Richard, Clanet & Quere 200" without its last digit, and "Clerc (2004)"
//     for "Van Dam & Le Clerc (2004)" (Li & Thoroddsen 2015, JFM 780, p. 2).
// This is the plan only, on plain numbers: which areas merge, how far each
// stretches, and which PDF links a stretched area now covers. The reader side
// (modules/cite-zones.ts) reads the page and applies it.
//
// Rules, each bounded so it cannot run into the text around a citation:
//  - MERGE: two citation areas next in the page's order, to the same
//    references, on the same line, only a space apart (no character between);
//  - RIGHT: to the end of the word the area stops inside (letters and digits
//    touching it), then a ")" or "]" the area opened and did not close;
//  - LEFT: back over the author names before it on the same line -- each word
//    capitalised or a name particle ("van", "de", "Le"), found in the author
//    part of the reference's own text (before its year), "&" / "and" / "et"
//    only between names; a "(" before the first name stays outside, and no word
//    of another area is taken. "et al." right before the area is one unit,
//    taken only with the FIRST author's name before it (the reference's text up
//    to its first "," or ";", each word once, then the given names and
//    particles after it: firstAuthorWords), on the same line or ending the line
//    above in the same column, then a rect of its own (item T, MJT 2026-12-02:
//    "Hand et al. [7]" never took its name; Chellabi & Moutaouakkil 2026,
//    Fluids 11, 298). An area that already holds "et al." takes the same words;
//    one that starts with "et al." or with a co-author's name ("Cavaliere,
//    Ragucci" | "et al.") takes any author's;
//  - a PDF link (not from the structure data) lying inside a merged or
//    stretched area, or inside a citation Weavero added (`added`, citefind:
//    lib/cite-find.ts), is dropped, so the area is one target throughout.
// Retire when Zotero's citation areas cover the whole citation by themselves.
//
// HIDDEN COPY (WV-TEMP-CITEHIDDEN; MJT 2026-12-02, "What is the status for this
// double highlighted region?"). A PDF can carry a second copy of a page's text
// that is never painted: Liu et al. 2021 (Sensors 21, 2687) draws each figure
// by embedding a whole page of the peer-review draft as a form XObject clipped
// to the figure, and the draft's text (Palatino; the final text is URW
// Palladio) is clipped away but still extracted -- by pdf.js (the reader's
// page.chars) and by Zotero's structure data, which holds page 2's paragraphs
// twice (blocks 28-29 and 31-32, the second copy under a "x FOR PEER REVIEW"
// header). Each citation of the hidden copy becomes a citation area of its
// own, to the same reference, a few points off the printed one: "[13]" boxed
// on the printed "[13]" and again on "-II" of "type-II", "[17]" on "e-II" of
// "type-III". The reader cannot tell painted text from clipped text (its
// page.chars come from pdf.js's text extraction, form XObjects included,
// filtered to the page's view only: document-worker module.js getPageData).
// What it can see: the two copies are in different FONTS (each character's
// fontName), the hidden copy's characters lie ON the printed ones, and the
// publisher's link annotations lie on the printed citations only (a form
// XObject carries none). So, per page:
//  - a CANDIDATE: an area, another area to the same references in ANOTHER
//    font family (`family`: sizes, weights and numbered cuts are one family),
//    covered by the PDF's links (`LINKED` of its box or more; only links lying
//    on no area of another reference) and clearly more than the first
//    (`MARGIN`), and the first area's own characters lie on characters of that
//    other family (`layeredOn`);
//  - the PRINTED family is the one the candidates' linked twins vote for, by
//    a strict majority (Liu p. 2: every vote for URW Palladio), with two votes
//    or more -- one vote only where the voters' family is a layer on the
//    printed text (10 of its characters or more lie on printed ones: Liu
//    p. 6); the HIDDEN families are those of the candidates that voted for it
//    (Palatino);
//  - DROP an area in a hidden family when a twin in the printed family is
//    clearly better linked -- or lies at the same place (`samePlace`, the two
//    copies 1-2 points apart: whichever the links cover more, the printed one
//    stays) -- and the area itself lies on text of another family, or a copy
//    of it (same family and references, within two lines) does and goes
//    (p. 4: a third copy's "[17]" 10 pt over the printed one, on blank page).
// Never dropped (review 2026-12-02, each a unit test): a piece of a citation
// split by Zotero ("Clerc (" | "2004)", the link on the year: same font, it
// merges); a second citation of the same reference on the next line, less
// linked (same font); a printed citation the hidden copy lies on (printed
// family); a printed citation whose hidden twin lies on another citation's
// link (that link is no evidence); a printed caption or table in the hidden
// copy's font, lying on nothing; a citation overprinted by chance on a page
// with one vote; pieces of citations under a big watermark in the body's
// family (only characters of about one size lie "on" each other). Without font
// names, links, a printed
// majority or a printed twin, nothing is dropped (nothing tells the copies
// apart: the draft's "[10]" of p. 4 stays). The "same line" is no protection:
// MJT's "[13]" lies on the same line as its printed twin and touches it
// (215.25 - 213.19 = 2.06 pt), the draft "[38]" of p. 4 too, 34 pt right.
// And an area that ends with its closing "]" or ")", none of its brackets left
// open, is not stretched further RIGHT: on such a page the next character can be the hidden copy's, touching
// it ("[38]" of p. 4 grew 13 points over the draft's text).
// Retire when Zotero leaves text clipped by a form XObject's bounding box out
// of the structure data (Liu et al. page 2 then has one copy of each paragraph).

export interface WvCzChar {
    /** The character. */
    c: string;
    /** [x1, y1, x2, y2], PDF points. */
    r: number[];
    /** Font size, points. */
    fs: number;
    /** The font's name as the PDF gives it (pdf.js `fontName`), when known. */
    fn?: string;
}

export interface WvCzOverlay {
    type: string;
    source: string;
    /** Same references => same signature ("" for none). */
    sig: string;
    rects: number[][];
    /** The references' own text, joined. */
    refText: string;
    /** One of Weavero's own citations (lib/cite-find.ts, citefind): its area counts as
     *  touched for the PDF-link drop even where the plan leaves it as it is (plan A4, the
     *  year link of "Thoranel & Thoroddsen 2013" inside it would win the hover and the click). */
    added?: boolean;
}

/** Per input overlay: undefined = untouched, null = dropped, else its new rects. */
export type WvCzPlan = Array<number[][] | null | undefined>;

export const PARTICLES = new Set(["van", "von", "de", "der", "den", "du", "le", "la", "di", "da", "del", "della", "dos", "das", "ten", "ter", "el", "al", "bin", "ibn"]);
const CONNECTORS = new Set(["&", "and", "et", "und", "y", "e"]);

function norm(s: string): string {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function height(r: number[]): number { return Math.max(0, r[3] - r[1]); }

/** Vertical overlap as a share of the smaller height. */
function sameLine(a: number[], b: number[]): boolean {
    const o = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    const h = Math.min(height(a), height(b));
    return h > 0 && o / h >= 0.5;
}

function union(a: number[], b: number[]): number[] {
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

const cx = (r: number[]) => (r[0] + r[2]) / 2;
const cy = (r: number[]) => (r[1] + r[3]) / 2;

function inside(r: number[], box: number[], tol = 0.5): boolean {
    return cx(r) >= box[0] - tol && cx(r) <= box[2] + tol && cy(r) >= box[1] - tol && cy(r) <= box[3] + tol;
}

const WORD = /[\p{L}\p{N}]/u;

/** The author part of a reference's text: up to its first year, else its start. */
function authorPart(refText: string): string {
    const t = norm(refText);
    const m = /\b(1[5-9]\d\d|20\d\d)[a-z]?\b/.exec(t);
    return m && m.index > 0 ? t.slice(0, m.index) : t.slice(0, 160);
}

/** The first author of a reference: its author part up to the first "," or ";"
 *  ("Hand, B.; Kelly, G." -> "hand", "THORANEL, M.-J. et al." -> "thoranel"). */
function firstAuthor(refText: string): string {
    const t = authorPart(refText);
    const m = /[,;]|\s(?:&|and)\s/.exec(t);
    return m && m.index > 0 ? t.slice(0, m.index) : t.slice(0, 60);
}

/** The first author's words: the surname's side (`name`, firstAuthor) and, where
 *  the reference puts them after it, the given names and particles up to the
 *  next "," or ";" (`given`): "Xu, L., Zhang, W." is printed "L. Xu et al.",
 *  "Dam, D. B. van; ..." "van Dam et al." (review 2026-12-02, real papers).
 *  `given` is empty where what follows is the second author: the first part
 *  holds an initial ("J. Smith, A. de Vega", "Hand B, Kelly G"), or several
 *  words ("Jane Smith, Ana de Vega") and no mere initials and particles follow. */
function firstAuthorWords(refText: string): { name: string; given: string } {
    const words = (s: string) => s.split(/[^\p{L}]+/u).filter(Boolean);
    const first = firstAuthor(refText);
    const name = words(first);
    const rest = authorPart(refText).slice(first.length);
    const after = rest[0] === "," ? rest.slice(1).split(/[,;]|\s(?:&|and)\s|\bet al\b/)[0] : "";
    const given = words(after);
    const initial = /(^|[^\p{L}'’])\p{L}($|[^\p{L}'’])/u.test(first);
    const short = given.every((g) => g.length === 1 || PARTICLES.has(g));
    const bare = name.filter((n) => !PARTICLES.has(n)).length <= 1;
    return { name: plainMarks(first), given: !initial && (short || bare) && given.length <= 4 ? plainMarks(after) : "" };
}

/** One kind of apostrophe and of hyphen. */
function plainMarks(s: string): string { return s.replace(/[’′]/g, "'").replace(/[‐‑]/g, "-"); }

function hasWord(hay: string, w: string): boolean {
    if (!w) return false;
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(^|[^\\p{L}])" + esc + "($|[^\\p{L}])", "u").test(hay);
}

/** A particle joined to a capitalised name: "al-Khwarizmi", "d'Alembert". */
function particleJoined(w: string): boolean {
    const m = /^(\p{Ll}+)[-’']\p{Lu}/u.exec(w);
    return !!m && (PARTICLES.has(m[1]) || m[1] === "d" || m[1] === "l");
}

/** A word that can be part of a name: capitalised, a particle ("van", "de"), or
 *  a particle joined to a name. */
function nameLike(w: string, nw: string): boolean {
    return /^\p{Lu}/u.test(w) || PARTICLES.has(nw) || particleJoined(w);
}

/** A name word in a reference's names: `nw` (its ".", "'" and "-" taken out),
 *  or a particle-joined name as written ("al-khwarizmi"). Only those keep their
 *  "-": the author part runs to the year, so it may hold the title, and
 *  "H-rotor, and Mohamed [13]" would read "H-rotor" as a name. For the same
 *  reason a particle-joined word counts only as the FIRST author's name, the
 *  whole of it or its start (`first`, firstAuthor): "à l'Académie [3]" took the
 *  title word "l'Académie" (review 2026-12-02, probe T3). */
function hasName(hay: string, w: string, nw: string, first: string): boolean {
    if (hasWord(hay, nw)) return true;
    const ap = (s: string) => s.replace(/’/g, "'");
    const pw = ap(norm(w)).replace(/\.$/, "");
    // "Alder-Brand", "O'Kelner": only where the reference has it as a surname, its initials after it.
    if (/^\p{Lu}[\p{L}\p{M}]*[-'’]\p{Lu}/u.test(w) && new RegExp("(?:^|[;,&]\\s*|\\sand\\s+)" + pw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ",\\s*\\p{L}\\.", "u").test(ap(hay))) return true;
    return particleJoined(w) && hasWord(ap(hay), pw) && new RegExp("^" + pw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}])", "u").test(ap(first).trim());
}

/** A link the PDF itself carries (an annotation), not one made from the structure data. */
function pdfLink(o: WvCzOverlay): boolean {
    return (o.type === "internal-link" || o.type === "external-link") && o.source !== "sdt" && o.source !== "matched";
}

function area(r: number[]): number { return Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]); }

function overlapArea(a: number[], b: number[]): number {
    return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
}

/** Share of an area's rects that the PDF's links cover, 0-1. */
function linkCover(rects: number[][], links: number[][]): number {
    const all = rects.reduce((s, r) => s + area(r), 0);
    if (!(all > 0)) return 0;
    let got = 0;
    for (const r of rects) got += Math.min(area(r), links.reduce((s, l) => s + overlapArea(r, l), 0));
    return Math.min(1, got / all);
}

/** Whether two areas share a place: their overlap is half the smaller one's or more. */
function samePlace(a: number[][], b: number[][]): boolean {
    let o = 0;
    for (const x of a) for (const y of b) o += overlapArea(x, y);
    const s = Math.min(a.reduce((t, r) => t + area(r), 0), b.reduce((t, r) => t + area(r), 0));
    return s > 0 && o >= 0.5 * s;
}

/** A font's family: the PDF's name without its subset tag ("ABCDEF+"), its
 *  style ("-Roma", "-Italic", ",Bold") and a trailing "PS" / "MT" / "PSMT"
 *  ("TimesNewRomanPSMT" and "TimesNewRomanPS-ItalicMT" are one family), then a
 *  style written into the name ("ArialBoldMT") and a trailing number: a TeX
 *  size ("CMR8", "CMR10") or an Adobe-style numbered cut ("AdvP6975",
 *  "AdvP6960") is one family (review 2026-12-02: a table in CMR8 overprinted
 *  by CMR10 text voted the page's "hidden" family). Two names merged here only
 *  make fewer drops. "" when unknown. */
function family(fn: string | undefined): string {
    if (!fn) return "";
    const s = String(fn).replace(/^[A-Z]{6}\+/, "").split(/[-,]/)[0].toLowerCase();
    const f = s.replace(/(psmt|mt|ps)$/, "")
        .replace(/(bold|italic|oblique|medium|semibold|demi|light|regular|roman|black|heavy|condensed)+$/, "")
        .replace(/\d+$/, "");
    return f || s;
}

/** Each font name is read once: a page holds thousands of characters, and the
 *  hidden-copy check reads a character's family for each candidate area. */
const famMemo = new Map<string, string>();
const fam = (ch: WvCzChar) => {
    const fn = ch.fn || "";
    let f = famMemo.get(fn);
    if (f === undefined) {
        // Subset tags make every document's names its own: never grows for a session.
        if (famMemo.size > 500) famMemo.clear();
        famMemo.set(fn, f = family(fn));
    }
    return f;
};

/** How badly a character fits an area's box: what of it sticks out, in points. */
function misfit(r: number[], box: number[]): number {
    return Math.abs(r[1] - box[1]) + Math.abs(r[3] - box[3]) + Math.max(0, box[0] - r[0]) + Math.max(0, r[2] - box[2]);
}

/** The characters of a page whose height span meets [y1, y2], in the page's order:
 *  a superset of those any test below asks for (a middle inside a box, two
 *  characters overlapping), each test still made on them. Every area asked over
 *  every character of the page was areas x characters per check (refs-ui-7). */
type WvCzNear = (box: number[]) => WvCzChar[];
/** A cell of the grid (points): about a word wide, half a line high. */
const CZ_CELL_W = 32, CZ_CELL_H = 6;
/** More cells than this: a box is kept apart and handed to every query. */
const CZ_CELLS_MAX = 4096;
/** A place in cells farther than this: no count one by one there (at 1e17 a number and the next are the same, and the loop never ends). */
const CZ_FAR = 1e9;
/** Items of a page by the cells of a grid their boxes ([x1, y1, x2, y2]) meet:
 *  near(box) gives the indices of those whose box meets `box`, ascending -- a
 *  superset of any two boxes that overlap, or of a middle inside a box (every
 *  test below is still made on them). A box of no number is left out: no test
 *  made on it passes (NaN). */
function gridIndex(boxes: number[][]): (box: number[]) => number[] {
    const cells = new Map<string, number[]>();
    const wide: number[] = [], all: number[] = [];
    const range = (b: number[]) => {
        const x1 = Math.floor(Math.min(b[0], b[2]) / CZ_CELL_W), x2 = Math.floor(Math.max(b[0], b[2]) / CZ_CELL_W);
        const y1 = Math.floor(Math.min(b[1], b[3]) / CZ_CELL_H), y2 = Math.floor(Math.max(b[1], b[3]) / CZ_CELL_H);
        const n = (x2 - x1 + 1) * (y2 - y1 + 1);
        return { x1, x2, y1, y2, ok: n > 0, big: !(n <= CZ_CELLS_MAX) || Math.max(-x1, x2, -y1, y2) > CZ_FAR };
    };
    for (let n = 0; n < boxes.length; n++) {
        const g = range(boxes[n]);
        if (!g.ok) continue;
        all.push(n);
        if (g.big) { wide.push(n); continue; }
        for (let x = g.x1; x <= g.x2; x++) for (let y = g.y1; y <= g.y2; y++) {
            const k = x + ":" + y;
            const a = cells.get(k);
            if (a) a.push(n); else cells.set(k, [n]);
        }
    }
    return (box: number[]) => {
        const g = range(box);
        if (!g.ok) return [];
        if (g.big) return all;
        const got = new Set<number>(wide);
        for (let x = g.x1; x <= g.x2; x++) for (let y = g.y1; y <= g.y2; y++) for (const n of cells.get(x + ":" + y) || []) got.add(n);
        return [...got].sort((a, b) => a - b);
    };
}

/** The box around rects. */
function boxOf(rects: number[][]): number[] {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const r of rects) {
        x1 = Math.min(x1, r[0], r[2]); x2 = Math.max(x2, r[0], r[2]);
        y1 = Math.min(y1, r[1], r[3]); y2 = Math.max(y2, r[1], r[3]);
    }
    return [x1, y1, x2, y2];
}

function charsNear(chars: WvCzChar[]): WvCzNear {
    const at = gridIndex(chars.map((ch) => ch.r));
    return (box: number[]) => at(box).map((n) => chars[n]);
}

/** An area's own font family: of the characters it holds (their middle inside),
 *  the family that fits its box best -- the box was made from its own text, the
 *  other layer's characters are shifted. "" when unknown or a tie. */
function areaFamily(rects: number[][], near: WvCzNear): string {
    const sum = new Map<string, { s: number; n: number }>();
    for (const ch of near(boxOf(rects))) {
        if (!/\S/.test(ch.c)) continue;
        const box = rects.find((b) => inside(ch.r, b, 0));
        if (!box) continue;
        const f = fam(ch);
        const e = sum.get(f) || { s: 0, n: 0 };
        e.s += misfit(ch.r, box);
        e.n++;
        sum.set(f, e);
    }
    let best = "", bestFit = Infinity, tie = false;
    for (const [f, e] of sum) {
        const m = e.s / e.n;
        if (m < bestFit - 0.01) { best = f; bestFit = m; tie = false; }
        else if (Math.abs(m - bestFit) <= 0.01) tie = true;
    }
    return tie ? "" : best;
}

/** Whether an area's own characters (its family) lie on characters of family
 *  `other`: half of them or more overlap one, by half the narrower one's width
 *  and a quarter of the lower one's height. Neighbours on a line, a superscript
 *  beside its word, an italic piece beside its roman one never do. */
function layeredOn(rects: number[][], own: string, other: string, near: WvCzNear): boolean {
    const mine = near(boxOf(rects)).filter((ch) => /\S/.test(ch.c) && fam(ch) === own && rects.some((b) => inside(ch.r, b, 0)));
    if (!mine.length) return false;
    let n = 0;
    for (const a of mine) {
        if (near(a.r).some((b) => /\S/.test(b.c) && fam(b) === other && overprints(a.r, b.r))) n++;
    }
    return n * 2 >= mine.length;
}

/** Whether two characters lie on each other (see layeredOn), at about the same
 *  size: a copy of the text is set at its text's size, while a big watermark or
 *  stamp in the body's family ("DRAFT" in CMR17 over CMR10 text, 100 pt on 10)
 *  lies across lines of printed text, and voted their italic "et al." pieces the
 *  hidden copy (review 2026-12-02, probe N1a). */
function overprints(a: number[], b: number[]): boolean {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    const ha = height(a), hb = height(b);
    return w >= 0.5 * Math.min(a[2] - a[0], b[2] - b[0]) && h >= 0.25 * Math.min(ha, hb) && w > 0 && h > 0
        && Math.max(ha, hb) <= 1.5 * Math.min(ha, hb);
}

/** A link coverage from which an area counts as the PDF's own link target. */
export const WV_CZ_LINKED = 0.5;
/** How much more covered the kept area must be than a dropped one. */
export const WV_CZ_MARGIN = 0.15;

/** HIDDEN COPY (see the header): per overlay, whether it is a citation area of
 *  a copy of the text that is never painted. */
export function wvCiteZonesHidden(ovs: WvCzOverlay[], chars: WvCzChar[]): boolean[] {
    const out = ovs.map(() => false);
    const links = ovs.filter(pdfLink).flatMap((o) => o.rects || []);
    if (!links.length) return out;
    const cits = ovs.map((_o, i) => i).filter((i) => ovs[i].type === "citation" && ovs[i].sig && (ovs[i].rects || []).length);
    // The links, the areas and the characters on a grid of the page, once (refs-ui-7,
    // review 2026-12-02; guard test/unit/cite-zones.unit.ts "a dense page"): each area
    // asks only the links and characters near it, each link only the areas near it --
    // the filter per area over every link and every other area was areas^2 x links,
    // and every area read every character, each time a page is composed (1.2-1.7 s
    // for 400 areas and 400 links). A link away from an area covers none of it: the
    // sums are the same, in the same order.
    const linkAt = gridIndex(links);
    const citAt = gridIndex(cits.map((i) => boxOf(ovs[i].rects)));
    const linksOn = (rects: number[][]): number[] => linkAt(boxOf(rects));
    const cover = new Map<number, number>(cits.map((i) => [i, linkCover(ovs[i].rects, linksOn(ovs[i].rects).map((n) => links[n]))]));
    // A twin's links as evidence: only those lying on no area of ANOTHER reference.
    // A hidden "[20]" lying on the printed "[21]" sits under [21]'s link; counted,
    // that one pair voted the printed text hidden (review 2026-12-02, probe Q2).
    const linkSigs: Array<Set<string>> = links.map((l) => {
        const s = new Set<string>();
        for (const c of citAt(l)) {
            const k = cits[c];
            if (ovs[k].rects.some((r) => overlapArea(l, r) >= 0.5 * Math.min(area(l), area(r)))) s.add(ovs[k].sig);
        }
        return s;
    });
    const own = new Map<number, number>(cits.map((i) => [i, linkCover(ovs[i].rects, linksOn(ovs[i].rects)
        .filter((n) => { for (const s of linkSigs[n]) if (s !== ovs[i].sig) return false; return true; }).map((n) => links[n]))]));
    const near = charsNear(chars);
    const famOf = new Map<number, string>(cits.map((i) => [i, areaFamily(ovs[i].rects, near)]));
    const families = [...new Set(chars.filter((ch) => /\S/.test(ch.c)).map(fam))].filter(Boolean);
    const on = new Map<string, boolean>();
    const layered = (i: number, other: string) => {
        const k = i + "\n" + other;
        if (!on.has(k)) on.set(k, layeredOn(ovs[i].rects, famOf.get(i) as string, other, near));
        return on.get(k) as boolean;
    };
    // Twins in another font family, i first (the areas of each reference, in page order).
    const bySig = new Map<string, number[]>();
    for (const i of cits) { const a = bySig.get(ovs[i].sig); if (a) a.push(i); else bySig.set(ovs[i].sig, [i]); }
    const twins = (i: number) => (bySig.get(ovs[i].sig) || []).filter((j) => j !== i && famOf.get(j) && famOf.get(i) && famOf.get(j) !== famOf.get(i));
    const clear = (i: number, j: number) => (own.get(j) as number) >= WV_CZ_LINKED && (own.get(j) as number) >= (cover.get(i) as number) + WV_CZ_MARGIN;
    // The votes: each area that a clearly better linked twin in another family lies under.
    const votes = new Map<string, number>();
    const voters: Array<[string, string]> = [];
    for (const i of cits) {
        const j = twins(i).find((t) => clear(i, t) && !samePlace(ovs[i].rects, ovs[t].rects) && layered(i, famOf.get(t) as string));
        if (j === undefined) continue;
        const f = famOf.get(j) as string;
        votes.set(f, (votes.get(f) || 0) + 1);
        voters.push([famOf.get(i) as string, f]);
    }
    let printed = "", top = 0, second = 0;
    for (const [f, n] of votes) {
        if (n > top) { second = top; top = n; printed = f; }
        else if (n > second) second = n;
    }
    if (!printed || top === second) return out;
    // The hidden layer's families: those whose areas lie on the printed text.
    const hidden = new Set(voters.filter((v) => v[1] === printed).map((v) => v[0]));
    // One vote alone is a coincidence (one printed citation overprinted by other
    // text, review 2026-12-02) unless the hidden family is a layer on the printed
    // text: 10 of its characters or more lie on printed ones, a line's worth,
    // where an overprint by chance touches a few (Liu p. 6, one citation in the
    // draft: 14 characters of the fixture's 15 near it). Not a share of the
    // family's characters: a printed caption or table in the same font
    // (review 2026-12-02, probe Q5) would lower it.
    if (top < 2) {
        // A page holds thousands of characters: family() once per character, and
        // the count stops at 10.
        const famAll = chars.map((ch) => (/\S/.test(ch.c) ? fam(ch) : ""));
        for (const f of hidden) {
            let n = 0;
            for (let a = 0; a < chars.length && n < 10; a++) {
                if (famAll[a] === f && near(chars[a].r).some((b) => /\S/.test(b.c) && fam(b) === printed && overprints(chars[a].r, b.r))) n++;
            }
            if (n < 10) hidden.delete(f);
        }
    }
    // DROP an area of a hidden family, its twin in the printed family clearly
    // better linked or at the same place, only where its own characters lie on
    // text of another family (it is overprinted: review 2026-12-02, a printed
    // caption or table set in the draft's font lies on nothing and stays), or
    // where a copy of it -- same family, same references, within two lines --
    // is dropped for that (Liu p. 4: a third copy's "[17]" 13 pt from the draft's
    // one, 10 pt over the printed one, on blank page).
    const twinOk = (i: number) => twins(i).some((j) => famOf.get(j) === printed && (clear(i, j)
        || (samePlace(ovs[i].rects, ovs[j].rects) && Math.max(cover.get(i) as number, cover.get(j) as number) >= WV_CZ_LINKED)));
    const cand = cits.filter((i) => famOf.get(i) !== printed && hidden.has(famOf.get(i) as string) && twinOk(i));
    const over = cand.filter((i) => families.some((o) => o !== famOf.get(i) && layered(i, o)));
    for (const i of over) out[i] = true;
    for (const i of cand) {
        if (out[i]) continue;
        const r = ovs[i].rects[0];
        out[i] = over.some((k) => ovs[k].sig === ovs[i].sig && famOf.get(k) === famOf.get(i)
            && Math.abs(cy(ovs[k].rects[0]) - cy(r)) <= 2 * height(r) && Math.abs(cx(ovs[k].rects[0]) - cx(r)) <= r[2] - r[0]);
    }
    return out;
}

/** Whether a character lies on one of the areas' lines: they overlap vertically. */
function onLine(areas: number[][], r: number[]): boolean {
    return areas.some((b) => Math.min(b[3], r[3]) - Math.max(b[1], r[1]) > 0);
}

/** How far (PDF points) two citations may cross for one of Weavero's to be cut back, and the share of its width or
 *  height a box may lose in all. */
export const WV_CZ_HAIR = 2;
export const WV_CZ_CUT_MAX = 0.25;

/** The citations of a page set apart where they cross by a hair: per area, its rects once cut, or null when it stays as
 *  it is. Only an area of Weavero's (`ours`: added or reshaped) is cut, at its neighbour's edge; never by more than
 *  WV_CZ_CUT_MAX, else that crossing stays. The popup zotero/reader#265 prepares gives no hover and no click to a
 *  citation that crosses another by any area: on 587 papers 209 of ours were in such a pair, nearly all by 1.5 pt or
 *  less (refpopup359, 2026-12-27). */
export function wvCiteZonesApart(areas: Array<{ rects: number[][]; ours: boolean }>): Array<number[][] | null> {
    const now = areas.map((a) => a.ours ? a.rects.map((r) => r.slice()) : a.rects);
    const cut = areas.map(() => false);
    areas.forEach((a, i) => {
        if (!a.ours) return;
        now[i].forEach((r, n) => {
            const was = a.rects[n];
            for (let k = 0; k < now.length; k++) for (const t of k === i ? [] : now[k]) {
                const w = Math.min(r[2], t[2]) - Math.max(r[0], t[0]), h = Math.min(r[3], t[3]) - Math.max(r[1], t[1]);
                if (!(w > 0 && h > 0) || Math.min(w, h) > WV_CZ_HAIR) continue;
                const to = r.slice(), d = w <= h ? 0 : 1;
                if (r[d] < t[d]) to[d + 2] = t[d]; else to[d] = t[d + 2];
                if (to[d + 2] - to[d] < (1 - WV_CZ_CUT_MAX) * (was[d + 2] - was[d])) continue;
                r[d] = to[d]; r[d + 2] = to[d + 2];
                cut[i] = true;
            }
        });
    });
    return now.map((rects, i) => cut[i] ? rects : null);
}

/** Whether the plan may need a character: it lies on an area's line, or within
 *  two heights above it (the name that ends the line above "et al. [n]": lines
 *  are ~1.25 em apart and a box is 1 em at most, so they never overlap). The
 *  reader side hands over these only, a page has thousands. */
export function wvCiteZonesNear(areas: number[][], r: number[]): boolean {
    return areas.some((b) => Math.min(b[3] + 2 * height(b), r[3]) - Math.max(b[1], r[1]) > 0);
}

/** The page's characters by the height they lie at: those whose height span meets [y1, y2], in the page's order -- one on
 *  the edge of two rows is in both --, a superset of what each test of the plan asks for, every test still made on them.
 *  Each citation went through all the characters four times (czread370, 2026-12-30). An answer is kept: citations of one line ask the same. */
function charsByHeight(chars: WvCzChar[]): (y1: number, y2: number) => WvCzChar[] {
    const rows = new Map<number, number[]>(), tall: number[] = [], kept = new Map<string, WvCzChar[]>();
    const row = (y: number) => Math.floor(y / CZ_CELL_H);
    chars.forEach((ch, n) => {
        const a = row(Math.min(ch.r[1], ch.r[3])), b = row(Math.max(ch.r[1], ch.r[3]));
        if (!(b >= a)) return;   // no number: no test passes
        if (b - a >= 100 || Math.max(-a, b) > CZ_FAR) { tall.push(n); return; }
        for (let y = a; y <= b; y++) { const l = rows.get(y); if (l) l.push(n); else rows.set(y, [n]); }
    });
    return (y1, y2) => {
        const a = row(Math.min(y1, y2)), b = row(Math.max(y1, y2));
        if (!(b >= a)) return [];
        if (b - a >= 1000 || Math.max(-a, b) > CZ_FAR) return chars;
        const k = a + ":" + b, had = kept.get(k);
        if (had) return had;
        const got = new Set<number>(tall);
        for (let y = a; y <= b; y++) for (const n of rows.get(y) || []) got.add(n);
        const out = [...got].sort((p, q) => p - q).map((n) => chars[n]);
        kept.set(k, out);
        return out;
    };
}

/** `whole`: every test over every character, as before charsByHeight, for the tests that compare the two. */
export function wvCiteZonesPlan(ovs: WvCzOverlay[], chars: WvCzChar[], whole = false): WvCzPlan {
    const plan: WvCzPlan = new Array(ovs.length).fill(undefined);
    const cur: number[][][] = ovs.map((o) => (o.rects || []).map((r) => r.slice()));
    const atHeight = whole ? () => chars : charsByHeight(chars);
    const lineOf = (box: number[]) => atHeight(box[1], box[3]).filter((ch) => sameLine(ch.r, box)).sort((a, b) => cx(a.r) - cx(b.r));

    // HIDDEN COPY: its areas go before anything is merged or stretched -- MERGE
    // could join a hidden "[13]" to the printed one it touches (2.06 pt), were the
    // two next in the page's order, into one box over both. A piece of a split citation is in its citation's font: never
    // dropped here, it merges below.
    // Only the areas' own lines count: the lines above are there for LEFT, and
    // would add to the one-vote layer count.
    const bands = ovs.filter((o) => o.type === "citation").flatMap((o) => o.rects || []);
    wvCiteZonesHidden(ovs, chars.filter((ch) => onLine(bands, ch.r))).forEach((h, i) => { if (h) { plan[i] = null; cur[i] = []; } });

    // MERGE
    let last = -1;
    for (let i = 0; i < ovs.length; i++) {
        if (ovs[i].type !== "citation" || !cur[i].length) continue;
        if (last >= 0 && ovs[i].sig && ovs[last].sig === ovs[i].sig) {
            const a = cur[last][cur[last].length - 1];
            const b = cur[i][0];
            const h = Math.min(height(a), height(b));
            const gap = b[0] - a[2];
            const between = sameLine(a, b) && atHeight(a[1], a[3]).some((ch) => sameLine(ch.r, a) && cx(ch.r) > a[2] + 0.5 && cx(ch.r) < b[0] - 0.5);
            if (sameLine(a, b) && gap >= -h && gap <= 1.5 * h && !between) {
                cur[last][cur[last].length - 1] = union(a, b);
                for (const r of cur[i].slice(1)) cur[last].push(r);
                plan[last] = cur[last];
                plan[i] = null;
                continue;
            }
        }
        last = i;
    }

    // STRETCH
    const citations = ovs.map((_o, i) => i).filter((i) => ovs[i].type === "citation" && plan[i] !== null);
    const others = (i: number) => citations.filter((j) => j !== i).flatMap((j) => cur[j]);
    for (const i of citations) {
        const rects = cur[i];
        if (!rects.length) continue;
        let changed = false;
        const allIn = rects.flatMap((box) => atHeight(box[1], box[3]).filter((ch) => sameLine(ch.r, box) && inside(ch.r, box)));
        if (!allIn.length) continue;
        const fs = allIn.map((ch) => ch.fs).sort((a, b) => a - b)[allIn.length >> 1] || height(rects[0]);
        const space = 0.15 * fs;
        const text = allIn.map((ch) => ch.c).join("");
        const blocked = others(i);

        // RIGHT, on the last rect
        {
            const k = rects.length - 1;
            const line = lineOf(rects[k]);
            const idx = line.map((ch, n) => (inside(ch.r, rects[k]) ? n : -1)).filter((n) => n >= 0);
            const opens = (o: string, c: string) => text.split(o).length - text.split(c).length;
            // An area that ends with its closing bracket is whole (HIDDEN COPY, above) --
            // once no bracket it opened is still open: "(Lee et al. 2010, Fig. 3(a)"
            // ends on the inner ")" and still takes the outer one (review 2026-12-02,
            // probes R1, R2). Counted in the bracket's own font family -- the printed
            // "[37]" of Liu p. 4 holds the hidden copy's "[" too. An inner "(a)" all in
            // italic is closed in its own family: then only a bracket in the family
            // the area starts in, closing one open in it, still joins, no letter or
            // digit (probe B1; "[17]" of Liu p. 4 holds the hidden "[17" too).
            const shut = (f: string) => {
                const t = allIn.filter((ch) => fam(ch) === f).map((ch) => ch.c).join("");
                return t.split("(").length <= t.split(")").length && t.split("[").length <= t.split("]").length;
            };
            const closed = idx.some((n) => /[)\]]/.test(line[n].c) && rects[k][2] - line[n].r[2] <= 1 && shut(fam(line[n])));
            if (idx.length) {
                let hi = idx[idx.length - 1];
                const gapTo = (n: number) => line[n].r[0] - line[n - 1].r[2];
                while (!closed && hi + 1 < line.length && gapTo(hi + 1) <= space && WORD.test(line[hi + 1].c)
                        && !blocked.some((b) => inside(line[hi + 1].r, b))) hi++;
                const nx = line[hi + 1];
                if (nx && (!closed || (fam(nx) === fam(line[idx[0]]) && !shut(fam(nx)))) && gapTo(hi + 1) <= 0.4 * fs && ((nx.c === ")" && opens("(", ")") > 0) || (nx.c === "]" && opens("[", "]") > 0))) hi++;
                if (hi > idx[idx.length - 1]) {
                    for (let n = idx[idx.length - 1] + 1; n <= hi; n++) rects[k] = union(rects[k], [line[n].r[0], rects[k][1], line[n].r[2], rects[k][3]]);
                    changed = true;
                }
            }
        }

        // LEFT, on the first rect
        {
            const line = lineOf(rects[0]);
            const idx = line.map((ch, n) => (inside(ch.r, rects[0]) ? n : -1)).filter((n) => n >= 0);
            const names = authorPart(ovs[i].refText);
            const firstAu = firstAuthor(ovs[i].refText);
            if (idx.length && names) {
                const lo0 = idx[0];
                let lo = lo0;
                let pendingConn = -1;
                /** The word that ends at arr[j]: null where the walk stops (a gap, another area, a digit...). */
                const wordIn = (arr: WvCzChar[], j: number) => {
                    if (j < 0 || (j + 1 < arr.length && arr[j + 1].r[0] - arr[j].r[2] > 1.0 * fs)) return null;
                    let k = j;
                    while (k - 1 >= 0 && arr[k].r[0] - arr[k - 1].r[2] <= space) k--;
                    const word = arr.slice(k, j + 1);
                    if (word.some((ch) => blocked.some((b) => inside(ch.r, b)))) return null;
                    let w = word.map((ch) => ch.c).join("");
                    let start = k;
                    let stop = false;
                    if (/^[([]/.test(w)) { w = w.slice(1); start = k + 1; stop = true; }
                    w = w.replace(/[,]$/, "");
                    if (!w || /[\d;)\]]/.test(w)) return null;
                    return { k, start, stop, w, nw: norm(w).replace(/[.’'-]/g, "") };
                };
                const wordAt = (j: number) => wordIn(line, j);
                let j = lo0 - 1;
                // "X et al. [n]" (MJT 2026-12-02, item T): "al." reads as the
                // particle "al", which no reference listing all its authors holds,
                // and every such citation stopped at it. "et al." right before the
                // area is one unit, taken only with the first author's name before it.
                let etAl = false;
                {
                    const a = wordAt(j);
                    if (a && !a.stop && /^et ?al\.?$/.test(a.w)) { etAl = true; pendingConn = a.start; j = a.k - 1; }
                    else if (a && !a.stop && /^al\.?$/.test(a.w)) {
                        const e = wordAt(a.k - 1);
                        if (e && !e.stop && e.w === "et") { etAl = true; pendingConn = e.start; j = e.k - 1; }
                    }
                }
                // An area already holding "et al." ("Thoranel et al. 2012", or this
                // pass's own result applied again) takes only the first author too.
                let own = "";
                allIn.forEach((ch, n) => {
                    const p = allIn[n - 1];
                    if (p && (!sameLine(p.r, ch.r) || ch.r[0] - p.r[2] > space)) own += " ";
                    own += ch.c;
                });
                // firstOnly: only the first author's words, each once ("le modèle de de
                // Gennes et al. [3]": the preposition is no second particle), the
                // given names only beside the surname, a lone undotted letter ("A")
                // only where the area held its name already. An area that starts with
                // "et al." or a co-author ("Cavaliere, Ragucci" | "et al."): any author.
                const fw = firstAuthorWords(ovs[i].refText);
                let anchored = false;
                // The word as written too: "Vunjak-Novakovic", "D'Errico".
                const inName = (hay: string, w: string) => {
                    const t = plainMarks(norm(w)).replace(/^[([]/, "").replace(/[.,]+$/, "");
                    return [t.replace(/[.'-]/g, ""), t].find((x) => hasWord(hay, x)) || "";
                };
                const strike = (hay: string, t: string) => {
                    const at = new RegExp("(?<=^|[^\\p{L}])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[^\\p{L}])", "u");
                    return hay.replace(at, " ");
                };
                const once = (w: string, given: boolean) => {
                    let t = inName(fw.name, w);
                    if (t) { fw.name = strike(fw.name, t); anchored = true; return true; }
                    t = given ? inName(fw.given, w) : "";
                    if (t) fw.given = strike(fw.given, t);
                    return !!t;
                };
                const ownAt = /(^|\s)et ?al(\.|\s|$)/.exec(own);
                let firstOnly = etAl;
                if (ownAt && !etAl) {
                    const had = own.slice(0, ownAt.index).split(/\s+/).filter((w) => WORD.test(w));
                    firstOnly = had.length > 0 && !!inName(fw.name + " " + fw.given, had[0]);
                    for (const w of had) once(w, true);
                }
                const isName = (w: string, nw: string) => {
                    if (!nameLike(w, nw)) return false;
                    if (!firstOnly) return hasName(names, w, nw, firstAu);
                    return once(w, anchored && (!etAl || nw.length > 1 || /\./.test(w)));
                };
                // "et al." starts its line (in its column): the name may end the line above.
                const etFirst = etAl && (j < 0 || line[j + 1].r[0] - line[j].r[2] > 1.0 * fs);
                const walk = () => {
                    while (j >= 0) {
                        const x = wordAt(j);
                        if (!x) break;
                        const { k, start, stop, w, nw } = x;
                        // "E." and "Y." are initials, "e" and "y" the Italian and the Spanish "and".
                        if ((CONNECTORS.has(nw) && !/^\p{Lu}\.?$/u.test(w)) || w === "&") {
                            if (pendingConn >= 0 || etAl) break;
                            pendingConn = start;
                            j = k - 1;
                            if (stop) break;
                            continue;
                        }
                        if (!isName(w, nw)) break;
                        lo = start;
                        pendingConn = -1;
                        j = k - 1;
                        if (stop) break;
                    }
                };
                walk();
                // "... Islam" / "et al. [5]" (the same paper, p. 2): the first author
                // ends the line above, in the same column. It becomes the area's
                // first rect, and "et al." joins the marker.
                let above: number[] | null = null;
                if (etFirst && lo === lo0) {
                    const x0 = line[pendingConn].r[0], y0 = cy(rects[0]);
                    const near = atHeight(y0 + 0.6 * fs, y0 + 1.8 * fs).filter((ch) => /\S/.test(ch.c) && cy(ch.r) - y0 > 0.6 * fs && cy(ch.r) - y0 < 1.8 * fs && ch.r[2] > x0 - 0.5 * fs);
                    // The nearest line above that starts in this column, a paragraph's
                    // indent allowed (p. 2, "[12]", 2.4 em): a table's other cells
                    // may sit between two lines of one cell (p. 3, "[10]").
                    const starts = (ch: WvCzChar) => ch.r[0] >= x0 - fs && ch.r[0] <= x0 + 4 * fs;
                    const first = near.filter(starts).reduce<WvCzChar | null>((m, ch) => (!m || cy(ch.r) < cy(m.r) ? ch : m), null);
                    const prev = first ? near.filter((ch) => sameLine(ch.r, first.r)).sort((a, b) => cx(a.r) - cx(b.r)) : [];
                    // The line's run in this column: from its start near x0 up to a gap (the gutter).
                    let s = prev.findIndex(starts);
                    if (s >= 0) {
                        let e = s;
                        while (e + 1 < prev.length && prev[e + 1].r[0] - prev[e].r[2] <= 1.0 * fs) e++;
                        const run = prev.slice(s, e + 1);
                        let n0 = -1, jj = run.length - 1;
                        while (jj >= 0) {
                            const x = wordIn(run, jj);
                            if (!x || run[jj].c === "," || !isName(x.w, x.nw)) break;
                            n0 = x.start;
                            jj = x.k - 1;
                            if (x.stop) break;
                        }
                        // A line of prose holds words before the name; a line that is the
                        // name alone is a table's cell, a heading or a label (review
                        // 2026-12-02, probe T7: a cell "Islam" over a cell "et al. [5]").
                        // A table cell with words before the name still passes: geometry
                        // alone cannot tell it from prose.
                        if (n0 >= 0 && run.slice(0, n0).some((ch) => WORD.test(ch.c))) {
                            above = run.slice(n0).map((ch) => ch.r).reduce(union);
                            lo = pendingConn;
                        }
                    }
                }
                // No first author before "et al.": the plain walk, as for any area
                // ("Labourasse and Lacanette et al. [30]", a reference that has "et al."
                // itself: its "al" is found as a particle, then any author).
                if (etAl && lo === lo0) {
                    etAl = firstOnly = false;
                    pendingConn = -1;
                    j = lo0 - 1;
                    walk();
                }
                if (lo < lo0) {
                    for (let n = lo; n < lo0; n++) rects[0] = union(rects[0], [line[n].r[0], rects[0][1], line[n].r[2], rects[0][3]]);
                    changed = true;
                }
                if (above) rects.unshift(above);
            }
        }
        if (changed) plan[i] = rects;
    }

    // PDF links inside a merged or stretched area, or inside one of Weavero's own (`added`)
    const touched = citations.filter((i) => plan[i] || ovs[i].added).flatMap((i) => (plan[i] as number[][] | undefined) || cur[i]);
    if (touched.length) {
        for (let j = 0; j < ovs.length; j++) {
            const o = ovs[j];
            if (o.type !== "internal-link" || o.source === "sdt" || plan[j] !== undefined || !cur[j].length) continue;
            if (cur[j].every((r) => touched.some((t) => inside(r, t, 1)))) plan[j] = null;
        }
    }
    return plan;
}
