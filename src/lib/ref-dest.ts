// Pure helpers of R2 (modules/refs-cards.ts: a reference card for a PDF link Zotero did
// not read as a citation), moved here on the citefind branch (2026-12-04) so that the
// in-text citation finder (lib/cite-find.ts) uses the same rules -- one copy:
// refs-cards.ts imports them back and re-exports its public names. Pure: no Zotero, no
// DOM (test/unit/cite-find.unit.ts; the R2 rule itself: test/refs-cards.spec.js).

import { wvAccentsHome } from "./accent-apart";
import { PARTICLES } from "./cite-zones";
import { wvRcHash } from "./ref-choices";
import type { WvRefEntry } from "./ref-list";

/** How far above an entry's first line a destination point may sit and
 *  still be that entry's (PDF points): LaTeX's hyperref anchors a
 *  \bibitem one \baselineskip above its baseline -- about half a line above
 *  the line's top -- and other producers at the line's top. */
const MAX_ABOVE = 30;
/** How far left of an entry's box the point may sit (the label's column). */
const MAX_LEFT = 20;

const num = (v: unknown) => Number(v);

/** A rect as [x1, y1, x2, y2] with x1 <= x2, y1 <= y2; null when not one. */
export function wvRect4(r: ArrayLike<unknown> | null | undefined): number[] | null {
    try {
        if (!r || r.length < 4) return null;
        const a = [num(r[0]), num(r[1]), num(r[2]), num(r[3])];
        if (!a.every(Number.isFinite)) return null;
        return [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.max(a[0], a[2]), Math.max(a[1], a[3])];
    }
    catch (e) { return null; }
}

/** A position's rects (`pos.rects`), each as wvRect4 makes it; the bad ones left out. */
export function wvPosRects(pos: { rects?: ArrayLike<ArrayLike<unknown>> } | null | undefined): number[][] {
    const out: number[][] = [];
    try {
        const rs = pos && pos.rects;
        const n = rs ? rs.length : 0;
        for (let i = 0; i < n; i++) { const r = wvRect4(rs![i]); if (r) out.push(r); }
    }
    catch (e) {}
    return out;
}

/** The numbers a link's text names, in order: "12", "[12]", "12,13", and a
 *  range "12–15" spelled out (at most 30 wide). */
export function wvRefsCardNumbers(text: string): number[] {
    const t = String(text || "").replace(/\s+/g, "");
    const out: number[] = [];
    const re = /(\d{1,4})(?:[–—−-](\d{1,4}))?/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
        const a = Number(m[1]);
        const b = m[2] ? Number(m[2]) : a;
        if (b >= a && b - a <= 30) { for (let k = a; k <= b; k++) out.push(k); }
        else out.push(a);
    }
    return out;
}

/** An entry's number ("[12]", "12.", "(12)", "12" -> 12), or null. */
export function wvRefLabelNum(label: string | number | null | undefined): number | null {
    const m = /\d+/.exec(String(label || ""));
    return m ? Number(m[0]) : null;
}

/** Is the list numbered: most entries carry a label. */
export function wvRefsNumbered(entries: ReadonlyArray<WvRefEntry>): boolean {
    // The works only an endnote cites come after the list and have no number of it (endnotes140).
    const es = (entries || []).filter((e) => !(e && e.endnote));
    return es.filter((e) => wvRefLabelNum(e.label) !== null).length * 2 > es.length;
}

/** The list the entry at `at` stands in, as [from, to): a book prints one after each chapter, numbered from the start
 *  again. A new one begins where the numbers fall back and go on from there; a number misread in the middle of a list
 *  ("12", "1", "14"), or printed twice, begins none. */
function listAround(es: ReadonlyArray<WvRefEntry>, at: number): [number, number] {
    const ns: Array<[number, number]> = [];
    es.forEach((e, i) => { const n = e.endnote || e.part ? null : wvRefLabelNum(e.label); if (n !== null) ns.push([i, n]); });
    const follows = (k: number) => k < ns.length && ns[k][1] > ns[k - 1][1] && ns[k][1] - ns[k - 1][1] <= 2;
    let from = 0;
    for (let k = 1; k < ns.length; k++) {
        const [i, n] = ns[k];
        if (n >= ns[k - 1][1] || !follows(k + 1) || (n > 3 && !follows(k + 2))) continue;
        if (i > at) return [from, i];
        from = i;
    }
    return [from, es.length];
}

/** The entries a citation group names, `entry` (the one its link landed on) among
 *  them, in the group's order: [entry] when the group names no other. Only in a
 *  numbered list, each number its own entry's, of the list `entry` stands in: "[1, 29]" of the second chapter showed
 *  the first chapter's 29 (2 links in 2 of 2,562 papers, 2026-12-31). A number that list does not have names none. */
export function wvRefsCardGroupEntries(entries: WvRefEntry[], entry: WvRefEntry, groupText: string): WvRefEntry[] {
    const own = wvRefLabelNum(entry && entry.label);
    if (own === null || !wvRefsNumbered(entries) || !wvRefsCardNumberLike(groupText)) return [entry];
    const ns = wvRefsCardNumbers(groupText);
    if (ns.length < 2 || ns.indexOf(own) < 0) return [entry];
    const at = entries.indexOf(entry), mine = at < 0 ? entries : entries.slice(...listAround(entries, at));
    const out: WvRefEntry[] = [];
    const seen = new Set<number>();
    for (const n of ns) {
        if (seen.has(n)) continue;
        seen.add(n);
        const e = n === own ? entry : mine.find((x) => wvRefLabelNum(x.label) === n);
        if (e && e.text) out.push(e);
    }
    return out.length ? out : [entry];
}

/** Does a link's text read as a numbered citation: numbers, brackets,
 *  commas, dashes, a "Ref." before them -- not "Fig. 4", "Eq. (4)", "1(d)"
 *  (Backhaus et al. 2011 links "1(d)" to a figure panel). */
export function wvRefsCardNumberLike(text: string): boolean {
    const t = String(text || "").trim().replace(/^(?:refs?\.?|references?)\s*/i, "");
    return /\d/.test(t) && /^[\s[\](),;.\d–—−-]+$/.test(t);
}

/** A destination as the reader gives it: a page and rects (a point [x, y, x, y] for Zotero's own). */
export interface WvRefDest {
    pageIndex?: unknown;
    rects?: ArrayLike<ArrayLike<unknown>>;
}

/** The entry of `entries` a link lands on -- its destination `dest`
 *  ({ pageIndex, rects }, PDF space; Zotero's own destinations are a point
 *  [x, y, x, y]) and its `text` -- or null. The point is a point's own, a
 *  box's top-left corner. Candidates: the entries with a box on that page
 *  whose column holds the point (from MAX_LEFT left of the box to its right
 *  edge; any column when the point sits on the page's left edge,
 *  `opts.leftEdge`: an /XYZ destination with no left, which Zotero puts
 *  there, pdf-view.js _getPositionFromDestination) and whose first line
 *  there is at most MAX_ABOVE below the point -- or whose box holds it.
 *  Then:
 *    - a numbered list (most entries carry a label): the candidate whose
 *      number is the first the link's text names, when that text reads as a
 *      numbered citation (wvRefsCardNumberLike), else none -- a footnote
 *      mark, "Fig. 4" or a number no entry near the destination carries is
 *      no citation of this list;
 *    - an unnumbered list: the candidate whose first line is the nearest at
 *      or below the point. Not the entry the point is inside: hyperref's
 *      anchor sits on the baseline of the line ABOVE the entry's first,
 *      inside the previous entry's last line. A point on the page's left
 *      edge near entries of two columns (a height only) says no column: the
 *      one entry the link's text names (wvRefsLinkNames), else none;
 *    - else the one entry holding the point.
 *  A destination far from its entry (André et al. 2026: every /XYZ 74 pt
 *  above its entry, on a page cropped after the anchors were set) lands on
 *  none: the picture stays. */
export function wvRefsCardEntryFor(entries: WvRefEntry[], dest: WvRefDest | null | undefined, linkText: string | (() => string), opts?: WvRefsCardOpts): WvRefEntry | null {
    const r = wvRefsCardResolve(entries, dest, linkText, opts);
    return r ? r.entry : null;
}

/** What wvRefsCardResolve may read besides the destination and the link's text. */
export interface WvRefsCardOpts {
    /** The destination page's left edge (see wvRefsCardEntryFor). */
    leftEdge?: number;
    /** Does the link read as a citation by its look (_wvRefsCardCiteLook: a superscript, a
     *  bracketed group, "Ref." before it; not after "Fig." or "Eq.")? Asked only for the
     *  resolution by label; without it there is none. */
    cites?: () => boolean;
}

/** How a link's destination is resolved against the paper's list:
 *  - null: the link is no citation of the list Weavero answers for (as wvRefsCardEntryFor's
 *    rule above; Zotero's picture stays, its tint as it was);
 *  - `how: "dest"`: the entry at the destination (wvRefsCardEntryFor's rule);
 *  - `how: "label"` (refsfix, 2026-11-24): a citation of a NUMBERED list whose destination is not
 *    its entry. AIP's Physics of Fluids PDFs (Skrbek & Sreenivasan 2012, MJT's library) put every
 *    destination far above its entry: "2"-"6" land in the text above the list on its first page
 *    (the PDF's /FitR at y 430-367, the entries at y 36-162; Zotero's structure ties those links to
 *    the paragraph at the page's top), "7" and "9" on entry 5. A link whose text names a number,
 *    that reads as a citation by its look (`opts.cites`), and whose destination lands at the list
 *    -- near an entry, or on a page of the list above all of its entries there -- is the entry
 *    the list prints with that number (`entry`), when exactly one does; `entry` null when none
 *    does (a citation of the list all the same: no entry of it to show or tint).
 *  A destination on the entry the link's number names is "dest", as before. */
export function wvRefsCardResolve(entries: WvRefEntry[], dest: WvRefDest | null | undefined, linkText: string | (() => string), opts?: WvRefsCardOpts): { entry: WvRefEntry | null; how: "dest" | "label" } | null {
    const page = num(dest && dest.pageIndex);
    const r = wvPosRects(dest)[0];
    if (!r || !Number.isInteger(page)) return null;
    const px = r[0], py = r[3];
    const anyColumn = px <= num((opts && opts.leftEdge) || 0) + 0.5;
    const cands: Array<{ e: WvRefEntry; d: number; inside: boolean }> = [];
    // The highest line of the list on that page (any column): a point above it is above the list.
    let listTop = -Infinity;
    for (const e of entries || []) {
        let top = -Infinity, bottom = Infinity, any = false;
        for (const b of e.rects || []) {
            if (num(b[0]) !== page) continue;
            listTop = Math.max(listTop, num(b[2]), num(b[4]));
            const x1 = Math.min(num(b[1]), num(b[3])), x2 = Math.max(num(b[1]), num(b[3]));
            if (!anyColumn && (px < x1 - MAX_LEFT || px > x2 + 2)) continue;
            any = true;
            top = Math.max(top, num(b[2]), num(b[4]));
            bottom = Math.min(bottom, num(b[2]), num(b[4]));
        }
        if (!any) continue;
        const d = py - top;
        const inside = py >= bottom - 2 && py <= top + 2;
        if (inside || (d >= -2 && d <= MAX_ABOVE)) cands.push({ e, d, inside });
    }
    // A numbered list answers a link by its number only. Without one the link
    // is no citation of it: Baggaley et al. 2012's "*" (the author's footnote,
    // printed just above [1] in APS's list) went to [1] by position alone.
    if (wvRefsNumbered(entries)) {
        const above = !cands.length && py > listTop + 2 && listTop > -Infinity;
        // A link landing near no entry, and not above the list on one of its pages, reads no
        // character.
        if (!cands.length && !above) return null;
        // Read only now: the page's characters are the costly part (a pass
        // over every one of them through the reader's wrappers).
        const text = typeof linkText === "function" ? linkText() : String(linkText || "");
        if (!wvRefsCardNumberLike(text)) return null;
        const n = wvRefsCardNumbers(text)[0];
        const hit = cands.find((c) => wvRefLabelNum(c.e.label) === n);
        if (hit) return { entry: hit.e, how: "dest" };
        // refsfix: by its number, only for a link that looks like a citation (a figure's "4", an
        // equation's "(4)" or a footnote mark of the same page never does).
        if (!(opts && typeof opts.cites === "function" && opts.cites())) return null;
        // An entry of several works is one entry (`part`: its later rows).
        const named = (entries || []).filter((e) => wvRefLabelNum(e.label) === n && e.text && !e.part);
        return { entry: named.length === 1 ? named[0] : null, how: "label" };
    }
    if (!cands.length) return null;
    const below = cands.filter((c) => c.d >= -2).sort((a, b) => a.d - b.d);
    if (below.length) {
        const text = anyColumn && below.length > 1 && columns(below.map((c) => c.e), page) ? (typeof linkText === "function" ? linkText() : String(linkText || "")) : "";
        if (!text) return { entry: below[0].e, how: "dest" };
        const named = below.filter((c) => wvRefsLinkNames(c.e, text));
        return named.length === 1 ? { entry: named[0].e, how: "dest" } : null;
    }
    const ins = cands.filter((c) => c.inside);
    return ins.length === 1 ? { entry: ins[0].e, how: "dest" } : null;
}

/** Do these entries' boxes on `page` stand side by side: two of them share no width? */
function columns(es: WvRefEntry[], page: number): boolean {
    const xs = es.map((e) => (e.rects || []).filter((b) => num(b[0]) === page).map((b) => [Math.min(num(b[1]), num(b[3])), Math.max(num(b[1]), num(b[3]))]))
        .map((bs) => [Math.min(...bs.map((b) => b[0])), Math.max(...bs.map((b) => b[1]))]);
    return xs.some((a) => xs.some((b) => a[1] <= b[0]));
}

const foldText = (s: string) => wvAccentsHome(String(s || "")).v.normalize("NFKD").replace(/\p{M}+/gu, "");
const LINK_YEAR = /(?<!\p{N})((?:1[5-9]|20)\d\d)([a-z](?!\p{L}))?(?!\p{N})/u;
/** Words of a citation that are no name. */
const LINK_SMALL = new Set(["et", "al", "and", "und", "see", "in", "eg", "cf"]);

/** Does a link's text name the entry `e` of an author-year list: its year with its letter, a name of
 *  its authors (a part of one: a link cut at the line's end), both when it has both -- or the letter
 *  alone of "2013a, b". */
export function wvRefsLinkNames(e: WvRefEntry, linkText: string): boolean {
    const text = foldText(linkText), entry = foldText(e.text);
    const y = LINK_YEAR.exec(text);
    const all = (text.toLowerCase().match(/\p{L}{2,}/gu) || []).filter((w) => !LINK_SMALL.has(w));
    // A particle names somebody only when the link holds nothing else ("van" + "Brand" on the next line).
    const main = all.filter((w) => !PARTICLES.has(w)), words = main.length ? main : all;
    const first = LINK_YEAR.exec(entry);
    const head = entry.slice(0, Math.min(first ? first.index : 120, 400)).toLowerCase();
    const names = head.match(/\p{L}{2,}/gu) || [];
    if (y) {
        const years = Array.from(entry.matchAll(new RegExp(LINK_YEAR.source, "gu")));
        if (!years.some((m) => m[1] === y[1] && (!m[2] || !y[2] || m[2] === y[2]))) return false;
        return !words.length || words.some((w) => names.some((n) => n.startsWith(w) || n.endsWith(w)));
    }
    if (words.length) return names.some((n) => n.startsWith(words[0]));
    const letter = /^[\s(,;]*([a-z])[\s),;.]*$/u.exec(text);
    return !!letter && !!first && first[2] === letter[1];
}

/** Is the entry a link resolved to (`res`, wvRefsCardResolve) surely the one it cites, enough to
 *  take its click? In a numbered list its number was read; in an author-year one the place alone
 *  resolves it -- a figure or a section's heading just above an entry lands on it too -- so its
 *  text must name the entry (linkentry144, MJT 2026-12-26). */
export function wvRefsLinkSure(entries: WvRefEntry[], res: { entry: WvRefEntry | null; how: "dest" | "label" } | null, linkText: string | (() => string)): boolean {
    if (!res || !res.entry) return false;
    return wvRefsNumbered(entries) || wvRefsLinkNames(res.entry, typeof linkText === "function" ? linkText() : linkText);
}

/** Words before a number that make it no citation: a figure, an equation, a table, a section, a
 *  page, a volume ("Fig. 4", "Eqs. (45) and", "Sec. 3", "p. 12"). */
export const WV_NOT_CITE_BEFORE = /(?:\bfig(?:ure)?s?|\beq(?:uation)?s?|\btab(?:le)?s?|\bsec(?:tion)?s?|§|\bchap(?:ter)?s?|\bappendi(?:x|ces)|\bpanels?|\bpp?|\bpages?|\bvols?|\bnos?|\bsteps?|\bcases?)\.?\s*(?:\(?\d{1,4}\)?\s*(?:[,–—−-]|and|&)\s*)*\(?$/i;

/** A figure's or a table's number as a link's spot reads, the word and the list before it
 *  ("Fig. 1(d)", "Figures 1(b)–1(d)", "Figs. 2(a) and 3", "Table 2"): the LAST number. */
const OBJ_REF_END = /(?:^|[^\p{L}])(figures?|figs?\.?|tables?|tabs?\.)\s*(?:\d{1,3}(?:[a-z]|\s?\([a-z](?:[,–-][a-z])?\))?\s*(?:,|and|&|[–—-])\s*)*(\d{1,3})(?:[a-z]|\s?\([a-z](?:[,–-][a-z])?\))?[\])}.,;:]*$/iu;

/** A figure's or a table's series other than the paper's main one: "S" for "Supplementary
 *  Fig. 1", "Supplemental Figure 2", "Suppl. Table 1", "Supporting Information Fig. 3"; "ED" for
 *  Nature's "Extended Data Fig. 2". Its number is no main figure's: "Supplementary Fig. 1" is not
 *  Figure 1 (review of cites1205, 2026-12-05: such references lost Zotero's link to their own
 *  caption and were sent to the main figure's). */
export type WvObjSeries = "S" | "ED";

const SERIES_WORDS = "supplementa(?:ry|l)|suppl\\.|supporting\\s?information|extended\\s?data";
const SERIES_END = new RegExp("(?:^|[^\\p{L}])(" + SERIES_WORDS + ")\\s*$", "iu");
const SERIES_START = new RegExp("^\\s*(" + SERIES_WORDS + ")\\s*", "iu");
const seriesOf = (word: string): WvObjSeries => /^ext/i.test(word) ? "ED" : "S";

/** The series the words at the end of `text` name -- the words right before a figure's or a
 *  table's word ("as shown in Supplementary ") -- and where those words start in `text`; null for
 *  the main series. */
export function wvObjSeriesBefore(text: string): { series: WvObjSeries; at: number } | null {
    const t = String(text || "");
    const m = SERIES_END.exec(t);
    if (!m) return null;
    return { series: seriesOf(m[1]), at: m.index + m[0].indexOf(m[1]) };
}

/** The series words a caption's line starts with ("Supplementary Figure 1.", "Extended Data
 *  Fig. 1 |"), and their length with the spaces after them; null for none. */
export function wvObjSeriesStart(text: string): { series: WvObjSeries; len: number } | null {
    const m = SERIES_START.exec(String(text || ""));
    return m ? { series: seriesOf(m[1]), len: m[0].length } : null;
}

/** The figure or table a link names, from the text on its spot (`inside`) and the text just
 *  before it on the page (`before`: the word when the link covers the number only), or null
 *  (a citation, an equation, a section, a number in prose). `series` when it is a
 *  supplementary or Extended Data one (wvObjSeriesBefore); absent for the main series. */
export function wvObjRefAt(before: string, inside: string): { kind: "figure" | "table"; n: string; series?: WvObjSeries } | null {
    const ins = String(inside || "");
    if (!/\d/.test(ins)) return null;
    const s = (String(before || "") + ins).replace(/\s+/g, " ").trimEnd();
    const m = OBJ_REF_END.exec(s);
    if (!m) return null;
    const out: { kind: "figure" | "table"; n: string; series?: WvObjSeries } = { kind: /^fig/i.test(m[1]) ? "figure" : "table", n: m[2] };
    const sr = wvObjSeriesBefore(s.slice(0, m.index + Math.max(0, m[0].search(/\p{L}/u))));
    if (sr) out.series = sr.series;
    return out;
}

/** A word whose letters may be set apart ("T a b l e 7 . C o m p a r i s o n", a spaced
 *  typeface's text layer), as a pattern. */
const spaced = (w: string) => Array.from(w).join("\\s?");

/** Does a line start the caption of figure (table) `n` of the series `series` (none: the main
 *  one): "FIG. 1. (a) ...", "Figure 1: ...", "FIG. 3 (color online).", "TABLE 2 Fluid ...", and
 *  as the corpus writes them (review of cites1205, 2026-12-05: 325 papers, relink-corpus2)
 *  "Table 1—Descriptive ...", "Fig. 1 a, Phase diagram" (Nature), "Fig. 1 a Experimental set-up"
 *  (Springer), "Fig. 5a-d. The splash", "Fig. 2 a — Phase", "FIG. 3·", "T a b l e 7 . ...",
 *  "Supplementary Figure 1.", "Extended Data Fig. 1 |" -- not a body line that opens on the same
 *  words ("Figure 1(b)–1(d) show", "Figure 1 shows", "Figure 1 a and b show", "Figure 1–3",
 *  "Fig. 1 a, b show", "Figure 1 a-c shows", "Figure 2 (a) shows", "Fig. 1b, Extended Data
 *  Fig. 3"), not "FIG. 10",
 *  not another series' caption. */
export function wvIsCaptionStart(text: string, kind: "figure" | "table", n: string, series?: WvObjSeries | ""): boolean {
    const num = String(n || "").replace(/[^\dA-Za-z.]/g, "");
    if (!num) return false;
    let t = String(text || "");
    const ss = wvObjSeriesStart(t);
    if ((ss ? ss.series : "") !== (series || "")) return false;
    if (ss) t = t.slice(ss.len);
    const word = kind === "figure"
        ? "(?:" + [spaced("Figure"), spaced("FIGURE"), "Fig\\.?", "FIG\\.?"].join("|") + ")"
        : "(?:" + [spaced("Table"), spaced("TABLE"), "Tab\\.", "TAB\\."].join("|") + ")";
    // Then the caption's stop: the line's end, ".", ":", "|", "·", or a capital ("Fig.1 Sketch").
    const stop = "(?:\\s*$|\\s*[.:|·•]|\\s+\\p{Lu})";
    // A capital that opens another reference: a body line's list goes on to it ("Fig. 1b,
    // Extended Data Fig. 3 and", "Fig. 2a, Supplementary Movie 1", "Fig. 1 a, Fig. 2 b", "Fig. 2a,
    // SI Appendix", "Fig. 2a, Supp. Fig. 1", "Fig. 2a, ED Fig. 3", "Fig. 1d, Methods)", "Fig. 1b,
    // Equation 3"; review of cites1205 at 0c90c114, 2026-12-05). "Methods", "Appendix",
    // "Equation" and "Chapter" only as a reference ("Methods)", "Appendix B", "Equation (4)"), not
    // as a Nature panel's title ("a, Equation of state of water", "a — Chapter overview"; review
    // at 2d867ef1).
    const otherWord = "(?:" + ["Figs?", "Figures?", "FIGS?", "FIGURES?", "Tables?", "Tab", "TABLES?", "Extended", "Supplementary",
        "SUPPLEMENTARY", "Suppl", "Supp", "SI", "ED", "Methods(?=\\s*[).,;]|\\s*$)", "Append(?:ix|ices)(?=\\s+(?:\\p{Lu}|\\p{N}))",
        "(?:Equations?|Chapters?)(?=\\s*\\(?\\p{N})", "Movies?", "Videos?", "Sections?", "Secs?", "Eqs?", "Refs?"].join("|") + ")(?![\\p{L}])";
    const other = "(?!" + otherWord + ")";
    // Right after the number only: a dash before no number (a range "1–3" is a body line's;
    // "Table 1—Descriptive", "Fig. 2—a,") and no other reference ("Fig. 2—Supplementary Fig. 4"),
    // or short asides in parentheses -- one, or several side by side or joined by a dash
    // ("(Color online) (a)", RSC's "(a)–(c)") -- that end as a caption's number does ("(color
    // online).", "(a) Phase", the line's end) -- not a body line's "(a) shows", "(b) and (c)
    // show", "(top) shows", "(a) (b) show", "(a) Supplementary Movie 1" (reviews of cites1205 at
    // 2b429c92, 0c90c114 and 2d867ef1, 2026-12-05) -- or a longer one that ends the line (Annual
    // Reviews' "Figure 22 (Figure appears on preceding page)", a caption over the page's figure).
    // Between two asides each space has ONE place to go, before the dash or after it: with the
    // dash optional between two `\s*`, a line of k asides ending in no stop was tried 2^k to 3^k
    // ways, seconds on Zotero's main thread for 18 (review at 2d867ef1).
    // After that dash, another reference has a reference's shape -- its word, at most two more
    // capitalised words, then a number ("—Supplementary Fig. 4", "– Fig. 3", "— Extended Data
    // Fig. 3", "—Movie S1") -- for a title may open on the same word: "Figure 5 - Figures de
    // Chladni" (corpus), "Table 2 — Supplementary data".
    // The same shape after an aside: "(a) Sections of the jet", "(Color online) Figures of merit"
    // are captions (review of cites1205 at a70294ac). Each capitalised word ends where its letters
    // do, so a long word is split one way only.
    const otherRef = otherWord + "\\.?(?:\\s*\\p{Lu}[\\p{L}.]*(?![\\p{L}.])){0,2}\\s*\\(?\\p{N}";
    const numStop = "(?:\\s*[—–-](?!\\s*(?:\\p{N}|" + otherRef + "))|\\s+\\((?:[^)]{1,20}\\)(?:\\s*(?:[—–-]\\s*)?\\([^)]{1,20}\\))*\\s*(?:[.:|·•]|(?!" + otherRef + ")\\p{Lu}|$)|[^)]{1,40}\\)\\s*$))";
    // Panel letters after the number: "1 a", "5a-d", "2 a, b" -- a letter alone, not a word's first.
    // After them the stop above, or a comma or an em / en dash before a capital that opens no other
    // reference (Nature's "a, Phase diagram", "2 a — Phase diagram"; not "2a—Supplementary Fig. 4",
    // "1 a–Fig. 1 c"): a comma before a small letter is a body line's list ("Fig. 1 a, b show",
    // "Fig. 2a, the drop"), and a hyphen or a "(" there its range or its aside ("Figure 1 a-c
    // shows", "a, c (top)"; reviews of cites1205 at f6697dd4 and 0c90c114, 2026-12-05).
    const panels = "\\s?[a-z](?:\\s?[-–—,]\\s?[a-z])*(?![\\p{L}])(?:" + stop + "|\\s*,\\s*" + other + "\\p{Lu}|\\s*[—–]\\s*" + other + "\\p{Lu})";
    const re = new RegExp("^\\s*" + word + "\\s?" + num.replace(/\./g, "\\.") + "(?![\\p{N}])(?:" + numStop + "|" + stop + "|" + panels + ")", "u");
    return re.test(t);
}

/** A Zotero reference's `position`. */
export interface WvRefPos {
    pageIndex: number;
    rects: number[][];
    nextPageRects?: number[][];
}

/** A Zotero reference's `position` for an entry's boxes, [page, x1, y1, x2, y2]:
 *  its first page's rects, and the next page's as `nextPageRects`. Null for an entry
 *  without boxes (a list read from a full-text file: never a citation's reference). */
export function wvRefEntryPosition(e: WvRefEntry): WvRefPos | null {
    const rs = (e.rects || []).filter((b) => b && b.length >= 5 && Number.isInteger(num(b[0])));
    if (!rs.length) return null;
    const p0 = num(rs[0][0]);
    const pos: WvRefPos = { pageIndex: p0, rects: rs.filter((b) => num(b[0]) === p0).map((b) => [num(b[1]), num(b[2]), num(b[3]), num(b[4])]) };
    const next = rs.filter((b) => num(b[0]) === p0 + 1).map((b) => [num(b[1]), num(b[2]), num(b[3]), num(b[4])]);
    if (next.length) pos.nextPageRects = next;
    return pos;
}

/** A reference as Zotero's reader gives one to its popup (semantic-overlays.mjs getReferenceData). */
export interface WvRefShown {
    sourceKey: string;
    position: WvRefPos;
    text: string;
    chars: Array<{ c: string }>;
}

/** The entry `e` as such a reference; null when it has no place on a page. `sourceKey`: the popup zotero/reader#265
 *  prepares keeps its rows by it, and rows without one would be a single row. Zotero's own is the reference's path in
 *  its structure data; ours says "wv", the entry's place, and its text (the works of one entry share the place). The
 *  same entry gives the same key, whoever makes the reference. Read by no Zotero released by 2026-12-27. */
export function wvRefShown(e: WvRefEntry): WvRefShown | null {
    const position = wvRefEntryPosition(e);
    if (!position) return null;
    const text = String(e.text || "");
    const at = [position.pageIndex, ...position.rects[0].map((v) => Math.round(v))].join(",");
    return { sourceKey: "wv:" + at + ":" + wvRcHash(text), position, text, chars: Array.from(text).map((c) => ({ c })) };
}
