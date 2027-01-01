// Weavero's extracted outline (outline2 P2, first cut 2026-11-24): Zotero's
// stored outline (`catalog.outline` of the structure data) corrected with the
// pack's heading blocks and the parent item's metadata. Pure: the caller reads
// the pack (lib/outline-sdt.ts) and passes plain data.
//
// Rules (MJT 2026-11-24, on a scanned paper of 1973:
// "It uses author names as headers", "missing Part I", "Conclusions should be a
// top level outline item"; plan work/outline-extraction-plan-notes-2026-11-23.md):
//  1. a heading that is the item's creators (last names, initials and caps
//     allowed) is a byline, never a section -- from the metadata;
//  2. headings that are the item's title are left out, and nothing is nested
//     under them (their children move up);
//  3. heading blocks Zotero's generator dropped come back when they start with
//     Part / Chapter / Section + a numeral (any case) or are a section word;
//  4. one-character headings are left out (OCR drop caps);
//  5. "part" / "Fart" before a Roman numeral reads "Part" -- nothing broader;
//  6. unnumbered standard section words are top-level entries whatever their
//     type size; numbering gives the level otherwise ("4.3 Conclusions" stays
//     under 4); a level is never skipped;
//  7. the unnumbered headings Zotero nested under an unnumbered parent go up to
//     the parent's level when every one of them has a box not smaller than
//     the parent's (height >= 0.95 x) and the parent's letter case (both
//     capitals, or both mixed) -- all of them or none, so a sibling never
//     becomes a child: Zotero's generator nests a heading whose style is new
//     on its stack under the previous one (document-worker outline.js
//     buildOutline, `depth = stack.length`), and a scan's taller OCR box
//     makes a new style (MJT 2026-11-24, a scanned review article:
//     "ACOUSTICS OF IMPACT" under "THEORETICAL ASPECTS"); a real sub-heading
//     is smaller or styled otherwise. Any label ("4.1.Results", "(a)", "§2",
//     "1B.4", a bullet) on either side keeps Zotero's nesting;
//  8. entries that only open a web page (the PDF's own URL bookmarks that
//     Zotero appends to the outline it generates: "Annual Reviews Online"...)
//     have no place in the document: left out, a parent of nothing else too;
//     they stay in Zotero's source (MJT 2026-11-24);
//  9. numbering sequences (outline2.7, MJT 2026-11-24: one paper of
//     1992, a scan; one of 2011, born-digital): Roman sections
//     (I., II., ...) with lettered subsections (A., B., ... starting again
//     under each Roman) -- Roman at the top, letters one level down, Arabic
//     numbers and lower-case letters further down, unnumbered headings at the
//     top. A label read wrong by OCR ("v." "Vl." "Il." "lV.", "C.Average...")
//     is repaired when, and only when, the sequence expects it there; the text
//     after it is never touched;
// 10. a numbered entry out of its sequence ("4. Silvervessel" between 2 and 3:
//     a figure legend, in a scan) whose letter case is not the sequence's is
//     left out; one signal alone keeps it (a note says so). A number missing
//     from the sequence ("1. In tro duction" in a paragraph, issue #41's
//     Sari & Piran arXiv) comes back from the blocks between its neighbours;
// 11. "Chapter" / "Part" + a number word (ONE, TWO...) is a chapter too (issue
//     #41, Doherty 2011); a section word inside a chapter goes under it unless
//     it has the chapters' letter case (the dissertation's own CONCLUSION);
// 12. a body sentence taken for a heading is left out (before a colon only
//     with a verb in it, outline2.9: a noun phrase there is a heading): it ends as a sentence
//     (. : ; ,) and its words ran together ("Mid-sizedropsradiate..."), or it
//     starts with a decimal glued to a word ("8.7and12.1m/s..."), or it reads as
//     a sentence ("Two possibilities exist:"); a section word never is;
// 13. a reference-list entry taken for a heading (initials, a year, volume and
//     page: "ORBEL L., Invent. Pract. 1962 16 45.", in a scan), or any
//     unnumbered entry with a year after the references heading, is left out;
//     a references title Zotero did not list as a heading (a paragraph line)
//     comes back;
// 14. run-in headings (outline2.8, MJT 2026-11-24: an
//     ASME scan, a born-digital letter): a paragraph that starts
//     with a bold lead-in of 2-15 words ending in "." ":" or a dash ("Annular
//     Plates in a Tilting Mode."), or with a short capitalized phrase and an
//     em dash ("Phenomenology—We first examine..."), followed by 40+
//     characters of text, is a sub-heading one level under the section
//     heading before it (the top level without one). Italic lead-ins count
//     only where a document has no bold ones; bold-italic never. Never a
//     running header, never in the reference list; only for PDFs without
//     usable bookmarks of their own (theirs win). Placed on the paragraph's
//     first line;
// 15. cleaned bookmarks (MJT 2026-11-24): a PDF whose heading blocks give no
//     section but whose own bookmarks are usable (not all labelled alike, as
//     that paper of 2011's) gets them as Extracted -- a single wrapper entry that is
//     the paper's title removed (its children come up), web links out. The
//     Embedded source keeps them exactly as the file has them;
// 16. a reference list with no references heading before it (APS prints
//     none; a scan lost it) gets a top-level "References" entry
//     (`meta.labels.references`, the UI's language) at its first entry: a run
//     of 4+ entries in the second half of the document -- bracketed or
//     numbered with a year, or a citation's shape -- most of them with a year
//     (outline2.10, MJT 2026-11-24); else the start of the list as
//     lib/ref-list.ts reads it, in its column (2026-12-26);
// 17. the spaces a text layer lost come back in Extracted titles, from the
//     glyph gaps of the heading's text map ("RAINFALL|RATES|AND",
//     "DISCUSSION|OF"): in a line whose other in-word gaps are (almost all)
//     exactly zero -- an OCR layer placing each word; a kerned or letter-
//     spaced line has gaps all along --, a gap of at least 15 % (positive,
//     and then beside another one unless it reaches 25 %) or 25 % (negative)
//     of the line's own word spaces (a line without a space of its own is
//     left alone), never across a kerning pair, never inside a web address,
//     never leaving a piece under two characters; and only in a document
//     where some heading shows a gap of half a word space or more. The text
//     is otherwise the heading's (outline2.10, MJT 2026-11-24);
// 18. a book's printed Contents page (outline2.12, MJT 2026-11-24: "Ok to
//     rebuild the Contents-page chapters with the rule above", after
//     a book opened at its Contents page): in a document of
//     more than 60 pages, a "Contents" title in its first 15 % of pages and
//     the "title .... page" entries after it (full section numbers kept;
//     "CHAPTER 2" joined with its title line; a line without a page number
//     joined with the next line of its page unless that one starts with a
//     label); printed pages mapped to page indexes by the PDF's page labels,
//     else by the best constant offset; an entry is kept only when its page
//     shows its title (a block of that page starts with it -- the label
//     aside --, or, for 3+ words, has them anywhere), and the Contents only
//     when >= 60 % of its entries are kept. Levels from the numbering: Part >
//     Chapter / N > N.M > N.M.K; "§ N", and sections numbered again in each
//     chapter, one under "Chapter"; a letter one under the entry before; an
//     unnumbered entry repeated in the Contents ("Problems") or followed by
//     its chapter's next section goes under the chapter, any other at the
//     top; front matter numbered in Roman kept at the top only when it lands
//     (page labels); too few letters, no entry. It replaces Extracted when
//     it finds more of the book's chapters than Extracted does, and at least
//     60 % of them: of the Contents' chapter-level entries with an Arabic
//     page number (the numbered ones when there are two or more), the ones it
//     keeps, against the ones Extracted has at its top level (or under a
//     Part or a bare "Chapter N") within a page of the same place with the same title (the label
//     aside, cut short by 20 % at most), plus Extracted's other "Chapter N
//     <title>" entries. A chapter line without a page
//     number takes its first section's; sections numbered from 1 again in
//     each chapter are sections, never chapters. Never
//     where the PDF has GOOD bookmarks of its own (rule 19: theirs win). Each entry
//     sits on the block showing its title (the block's box when the block is
//     about the title's length or a heading, else its first line), else on
//     the page top; a title in pieces or misread: wvTocLate;
// 19. GOOD bookmarks are Extracted's skeleton (outline2.13, MJT 2026-11-24 on
//     a book: "the Extracted outline is worse than the Embedded
//     one. Is it possible to prevent this from happening?", and
//     another book): bookmarks are good when not all one label, fewer than
//     20 % of them anchor names ("s1", "d3"), not page or block marks (a
//     scan's "Page 2", "Page 3" ... or one on every paragraph: no outline at
//     all, rules 14-15 neither; refkeys K3 2026-12-15), at least two with a page, in
//     page order (90 % of neighbouring pairs), the first in the document's
//     first fifth and spanning half of its pages or more. Each sits at the
//     publisher's destination (its heading's box when Zotero found it); a
//     file-name label ("07.0_pp_28_63_Dimensions_...") takes the heading at
//     its destination that says the same (with a bare number line before
//     it), else its words; a label without its section's number takes the
//     number of the heading on its page that has it. Weavero's headings fill
//     in each bookmark's pages, under it, levels relative to the shallowest;
//     none before the first bookmark, none in front matter (Title page,
//     Copyright, Contents, Preface...), only appendices and back matter after
//     References or in an Index, none that is the bookmark's own heading or
//     an unlabeled piece of it ("of Caffeine in Sport"; a scan's lost spaces:
//     wvOlTitleAlike). Embedded stays the
//     file's; the 2.8 cleaned bookmarks (rule 15) are the case with no
//     heading to fill in; rule 18 applies only without good bookmarks;
// 20. a heading line that goes on with the one above it is joined to it
//     (outline2.13, a book's "Finding Caffeine" / "in Our Diets"): the next
//     heading block on the same page, just below, the same line height (15 %),
//     unlabeled, starting in lower case or with a connector ("of", "in",
//     "and"...), or the line above ending with one, an article or a comma;
//     both lines are lit. Also (outline2.13): a lone connector ("or", "and")
//     is no entry, nor two lower-case letters (OCR's "kk"), nor a heading
//     whose very text stands in the top or bottom 10 % of a page within two
//     pages of the same text there, not taller (a chapter's running header,
//     a book's "0. Introduction");
//  plus page furniture: a heading text repeated in the top or bottom 18% of a
//  page on >= 30% of pages (at least 3), or on >= 50% of pages anywhere, is a
//  running header (the repetition rule of zotero-TOC, MIT licence,
//  https://github.com/liotou/zotero-toc src/detect.js; re-implemented here,
//  not copied).
// A PDF whose catalog outline is the PDF's own (every entry `source:
// 'native'`) or empty has no generated outline to start from: its heading
// blocks are the base then, under the same rules.
// Positions are Zotero's: a heading block's box (lib/outline-sdt.ts notes).

import { wvRefListIsTitle } from "./ref-list";
import { wvOutlineURL } from "./links";
import { romanValue, toRoman, wvOlAlike, OWN_NUMBER, wvOlNumberOf, wvOlTitleAlike, wvTocLate, wvTocAfter, wvTocOwnNumber, wvTocResumes, wvTocAround, wvTocMissed, ENTRY_START, wvTocKind, wvTocBeside, wvTocWrapped, PAGE_AT_END, wvOlOwnSection, NUM_WORDS } from "./outline-numbers";
import type { WvTocLines } from "./outline-numbers";

/** One outline node, as the Outline panel renders it. */
export interface WvOlNode {
    title: string;
    url: string | null;
    position: { pageIndex: number; rects: number[][] } | null;
    href: string | null;
    items: WvOlNode[];
}

/** A top-level block of the pack, as the builder needs it. */
export interface WvOlBlock {
    i: number; type: string; text: string; pageRects: any[] | null;
    /** Rule 14: the block's leading emphasized run(s), their style ("b", "i", "bi"), its first line [page, x1, y1, x2, y2]. */
    lead?: string; leadStyle?: string; line?: number[] | null;
    /** Rule 14: the boxes of the lead-in's own characters, and of the characters
     *  before an em dash, per text-map line: [page, x1, y1, x2, y2] (outline2.11). */
    leadBox?: number[][] | null; dashBox?: number[][] | null;
    /** Rule 17: the non-space character indexes before which the text layer lost a space (headings). */
    lost?: number[] | null;
    /** Rule 18: the block's lines as a Contents page shows them (a list's items, a table's cells, else its
     *  whole text), for the first pages of a book only (wvOlItems). */
    items?: string[] | null;
    /** Rule 21: per space of the (whitespace-collapsed) text, the glyph gap before the character after it; null
     *  where that character starts a new text-map line (headings; wvOlSpaceGaps). */
    spaceGaps?: Array<number | null> | null;
    /** Rule 7: each letter's median advance (headings; wvOlGlyphWidths). */
    glyphs?: Record<string, number> | null;
}

/** Rule 14: lead-ins that are never headings -- environment and float labels,
 *  front matter (English, French, German). */
const RUNIN_STOP = /^\s*(?:proof|preuve|d\u00e9monstration|theorem|th\u00e9or\u00e8me|lemma|lemme|proposition|corollary|corollaire|definition|d\u00e9finition|remark|remarque|example|exemple|examples|note|notes|question|notation|claim|conjecture|assumption|hypothesis|hypoth\u00e8se|problem|probl\u00e8me|exercise|exercice|solution|hint|answer|step|case|cas|recommandation|recommendation|figure|fig|table|tableau|scheme|sch\u00e9ma|chart|graph|equation|eq|abstract|r\u00e9sum\u00e9|summary|keywords?|key words|index terms|mots[- ]cl\u00e9s|title|titre|schl\u00fcsselw\u00f6rter|zusammenfassung|movie|video|supplementary|cite this|ocis|pacs|msc)\b/iu;

/** Rule 4b: a maths label alone is no outline entry, even set as a heading
 *  (MJT 2026-12-14: "Case 1.", "Proof.", "Lemma 2." are not outline entries).
 *  Bare, only the words that never title a section (a bare "Definition" or
 *  "Problems" does, in the keys); numbered, the theorem-like words, with an
 *  optional name in brackets; "Case 1." and its kind only with their period
 *  ("Case 1", "Problem 2" title real sections). Section-numbered titles
 *  ("2.3 Examples"), plurals ("Proofs") and phrases ("Proof of Theorem 1")
 *  never match (mathlabels, 2026-12-16). */
const MATH_LABEL = new RegExp("^(?:(?:proof|preuve|démonstration|solution|answer|réponse|hint)\\s*[.:]?"
    + "|(?:theorem|théorème|lemma|lemme|proposition|corollary|corollaire|definition|définition|remark|remarque|example|exemple"
    + "|claim|conjecture|assumption|hypothesis|hypothèse|notation|step|étape)\\s+(?:\\d+(?:\\.\\d+)*[a-z]?|[IVX]+|[A-Z])\\.?(?:\\s*\\([^()]{1,60}\\))?\\s*[.:]?"
    + "|(?:case|cas|problem|problème|exercise|exercice|question)\\s+(?:\\d+(?:\\.\\d+)*[a-z]?|[IVX]+|[A-Z])\\s*\\.)$", "iu");

/** Rule 2.15: a section label at a title's start -- "1.", "2.1", "2.1.", "A.",
 *  "A.1." -- with its parts and the text after it; null without one. A letter
 *  label needs its dot or a digit part, so the article in "A study of..." is
 *  none (critique B9); a one-part number needs its dot too, except in a
 *  heading block (`heading`: "2 Methods"). Roman numerals are not labels here:
 *  Roman documents keep their own rules (rule 9). */
export function wvOlSectionLabel(t: string, heading?: boolean): { num: string[]; rest: string } | null {
    const m = /^\s*(\d{1,2}(?:\.\d{1,2}){0,2}|[A-Z](?:\.\d{1,2}){0,2})(\.?)(?:\s+|$)/.exec(String(t || ""));
    if (!m) return null;
    const num = m[1].split(".");
    if (num.length < 2 && !m[2] && !(heading && /^\d/.test(num[0]))) return null;
    return { num, rest: String(t).slice(m[0].length) };
}

/** Rule 2.15 (c): after a section label, RUNIN_STOP's words stop a lead only
 *  in their environment form -- the word, then a number, a bracket or the end
 *  ("2. Proof.", "3. Theorem 2.1 (Main).") -- never in a phrase ("4. Solution
 *  of the outer problem.", "5. Problem formulation."). */
function runInStopEnv(rest: string): boolean {
    const m = RUNIN_STOP.exec(rest);
    return !!m && /^\s*(?:\d|\(|[.:]?\s*$)/.test(rest.slice(m[0].length));
}

/** The CRediT contributor roles (NISO Z39.104-2022), set as bold run-ins in an
 *  "Author Contributions" statement (PLOS: "Data curation: A. B., C. D."). Never
 *  headings when two or more lead paragraphs of one document (xloop
 *  2026-12-13, the new set's PLOS and Europe PMC articles); a lone "Formal
 *  analysis." stays. */
const CREDIT_ROLE = /^\s*(?:conceptuali[sz]ation|data curation|formal analysis|funding acquisition|investigation|methodology|project administration|resources|software|supervision|validation|visuali[sz]ation|writing\s*[–—-]\s*(?:original draft(?: preparation)?|review\s*(?:&|and)\s*editing))\s*[.:]?\s*$/i;

/** A publisher's badge on the first page, read as a heading ("OPEN ACCESS",
 *  PLOS); in capitals only, so a section on open access stays. */
const PUBLISHER_BADGE = /^\s*OPEN\s+ACCESS\s*$/;

/** Rule 2.15 (e): an appendix set as a run-in is a top-level entry, even after a numbered section. */
const APPENDIX_RUNIN = /^\s*(?:appendix|appendices|annexes?|anhang)\b/i;

/** Rule 2.15 (d): the numbered run-ins (`cands`, block index and label parts)
 *  that lie on the document's numbering chain, with the numbered headings and
 *  lettered entries already there (`known`); the block indexes kept.
 *  - a list: top-level numbers n, n+1 in adjacent blocks ("1. Mass
 *    conservation." / "2. Momentum.") are no sections; `adjacent` says which
 *    blocks are (default: the next block; the outline also lets equations and
 *    figures sit between two items, review 2026-12-04);
 *  - no number twice: a run-in repeating a number already there, or an
 *    earlier run-in's, goes;
 *  - the top level: the longest run of consecutive numbers in document order,
 *    headings and run-ins together, at least 3 members (else no numbered
 *    run-in at all);
 *  - N.M only right under N (N the last top-level member before it), N.M.K
 *    under N.M; a lettered A.1 under a lettered A. */
export function wvOlRunInChain(cands: Array<{ i: number; num: string[] }>, known: Array<{ i: number; num: string[] }>, adjacent?: (a: number, b: number) => boolean): Set<number> {
    const keep = new Set<number>();
    const next = adjacent || ((a: number, b: number) => b - a === 1);
    const digitTop = (x: { num: string[] }) => x.num.length === 1 && /^\d+$/.test(x.num[0]);
    const order = (a: { i: number }, b: { i: number }) => a.i - b.i;
    let rest = [...cands].sort(order);
    // Lists.
    const tops = rest.filter(digitTop);
    const list = new Set<number>();
    for (let k = 1; k < tops.length; k++) {
        if (next(tops[k - 1].i, tops[k].i) && Number(tops[k].num[0]) === Number(tops[k - 1].num[0]) + 1) { list.add(tops[k].i); list.add(tops[k - 1].i); }
    }
    rest = rest.filter((x) => !list.has(x.i));
    // No number twice.
    const key = (x: { num: string[] }) => x.num.map((p) => (/^\d+$/.test(p) ? String(Number(p)) : p)).join(".");
    const seen = new Set<string>(known.map(key));
    rest = rest.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; });
    // The top level's longest chain of consecutive numbers, headings included.
    const all = [...known.map((x) => ({ ...x, known: true })), ...rest.map((x) => ({ ...x, known: false }))].sort(order);
    const T = all.filter(digitTop);
    const best: number[] = [], prev: number[] = [];
    let end = -1;
    for (let j = 0; j < T.length; j++) {
        best[j] = 1; prev[j] = -1;
        for (let k = 0; k < j; k++) {
            if (Number(T[k].num[0]) === Number(T[j].num[0]) - 1 && best[k] + 1 > best[j]) { best[j] = best[k] + 1; prev[j] = k; }
        }
        if (end < 0 || best[j] > best[end]) end = j;
    }
    const chain = new Set<number>();
    if (end >= 0 && best[end] >= 3) for (let j = end; j >= 0; j = prev[j]) chain.add(T[j].i);
    // Walk in order: each depth's last member, a sub-number only under its own.
    const cur: string[] = [];
    for (const x of all) {
        const top = digitTop(x);
        if (!x.known) {
            if (top ? !chain.has(x.i) : (/^\d/.test(x.num[0]) && !chain.size)) continue;
            if (!top && cur[x.num.length - 1] !== key({ num: x.num.slice(0, -1) })) continue;
        }
        else if (top && chain.size && !chain.has(x.i)) continue;
        if (!x.known) keep.add(x.i);
        cur.length = x.num.length;
        cur[x.num.length] = key(x);
    }
    return keep;
}

/** Back matter set as run-ins (MDPI, PRL...): top-level entries, not part of the last section. */
const BACK_MATTER = new Set(["author contributions", "authors contributions", "funding", "conflicts of interest", "conflict of interest",
    "data availability", "data availability statement", "publisher s note", "institutional review board statement",
    "informed consent statement", "abbreviations", "supplementary materials", "supplementary material",
    "declaration of competing interest", "credit authorship contribution statement", "competing interests", "author information",
    "code availability", "ethics statement", "acknowledgments", "acknowledgements", "acknowledgment", "acknowledgement"]);
/** AIP's all-caps "AUTHOR DECLARATIONS" (normalized, wvOlNorm): its mixed-case headings are its sub-headings (outline1 P2). */
const AUTHOR_DECL = /^author declarations?$/;

/** Page furniture: the texts (lower case, digits out) repeated in the top or
 *  bottom 18 % of a page on >= 30 % of pages (at least 3), or anywhere on
 *  >= 50 % of them. */
export function wvOlRunningHeaders(blocks: WvOlBlock[], pages: any[]): Set<string> {
    const running = new Set<string>();
    const pageCount = Array.isArray(pages) ? pages.length : 0;
    if (pageCount < 3) return running;
    const band = new Map<string, Set<number>>(), any = new Map<string, Set<number>>();
    for (const b of blocks || []) {
        const pr = b && Array.isArray(b.pageRects) && b.pageRects[0];
        if (!pr || !Number.isInteger(pr[0])) continue;
        const key = wvOlNorm(b.text).replace(/\d+/g, "").trim();
        if (!key) continue;
        (any.get(key) || any.set(key, new Set()).get(key) as Set<number>).add(pr[0]);
        const vr = pages[pr[0]] && pages[pr[0]].viewRect;
        if (finiteRect(vr) && finiteRect(pr.slice(1))) {
            const h = vr[3] - vr[1];
            const top = pr[4], bottom = pr[2];
            if (h > 0 && (top >= vr[3] - h * 0.18 || bottom <= vr[1] + h * 0.18)) {
                (band.get(key) || band.set(key, new Set()).get(key) as Set<number>).add(pr[0]);
            }
        }
    }
    const minBand = Math.max(3, Math.ceil(pageCount * 0.3)), minAny = Math.max(3, Math.ceil(pageCount * 0.5));
    for (const [k, s] of band) if (s.size >= minBand) running.add(k);
    for (const [k, s] of any) if (s.size >= minAny) running.add(k);
    return running;
}

/** A block's lead-in (rule 14): its leading bold and/or italic text runs, their
 *  style ("b" bold, "i" italic, "bi" both; "" without), and its first line's
 *  box across the block's width, [page, x1, y1, x2, y2] (the first run's
 *  text map gives the line's height). */
export function wvOlLead(b: any): { lead: string; style: string; line: number[] | null } {
    const runs: any[] = [];
    const walk = (n: any) => { if (!n) return; if (typeof n.text === "string") { runs.push(n); return; } if (Array.isArray(n.content)) for (const c of n.content) walk(c); };
    walk(b);
    const kind = (r: any) => { const st = r && r.style; return st ? (st.bold ? "b" : "") + (st.italic ? "i" : "") : ""; };
    let lead = "", style = "", k = 0;
    while (k < runs.length && !/\S/.test(runs[k].text)) k++;
    if (k < runs.length && kind(runs[k])) {
        style = kind(runs[k]);
        for (; k < runs.length; k++) {
            if (!/\S/.test(runs[k].text)) { lead += runs[k].text; continue; }
            // Rule 2.15 (a): a bold lead goes on over bold-italic runs -- the
            // maths inside a section title, SIAM's "3. Asymptotic solution for
            // *t* 1: Structure and matching."). A lead that starts
            // bold-italic still stops at the change (the 2.8 case, "P =").
            if (kind(runs[k]) !== style && !(style === "b" && kind(runs[k]) === "bi")) break;
            lead += runs[k].text;
        }
    }
    let line: number[] | null = null;
    try {
        const first = runs.find((r) => r && r.anchor && r.anchor.textMap);
        let tm = first && first.anchor.textMap;
        if (typeof tm === "string") tm = JSON.parse(tm);
        const l0 = Array.isArray(tm) && tm[0];
        const prs = b && b.anchor && b.anchor.pageRects;
        const pr = Array.isArray(prs) && (prs[l0 && Number.isInteger(l0[0]) ? l0[0] : 0] || prs[0]);
        if (Array.isArray(l0) && finiteRect(l0.slice(2, 6)) && Array.isArray(pr) && finiteRect(pr.slice(1))) {
            line = [pr[0], Math.min(pr[1], l0[2]), l0[3], Math.max(pr[3], l0[4]), l0[5]];
        }
    } catch (_) {}
    return { lead: lead.replace(/\s+/g, " ").trim(), style, line };
}

/** Rule 14 (outline2.11): the boxes of a block's first `count` non-space
 *  characters, one per text-map line they cover, [page, x1, y1, x2, y2] --
 *  each run's text map, per line: [rect, ?, x1, y1, x2, y2, then one item per
 *  non-space character: its advance, or [gap before it, advance]]. Null
 *  without text maps or when they run short. */
export function wvOlCharBoxes(b: any, count: number): number[][] | null {
    const runs: any[] = [];
    const walk = (n: any) => { if (!n) return; if (typeof n.text === "string") { runs.push(n); return; } if (Array.isArray(n.content)) for (const c of n.content) walk(c); };
    walk(b);
    const prs = b && b.anchor && Array.isArray(b.anchor.pageRects) ? b.anchor.pageRects : [];
    const out: number[][] = [];
    let left = count;
    for (const r of runs) {
        if (left <= 0) break;
        if (!/\S/.test(r.text)) continue;
        let tm = r.anchor && r.anchor.textMap;
        if (typeof tm === "string") { try { tm = JSON.parse(tm); } catch (_) { return null; } }
        if (!Array.isArray(tm)) return null;
        for (const ln of tm) {
            if (left <= 0) break;
            if (!Array.isArray(ln) || !finiteRect(ln.slice(2, 6))) return null;
            const pr = prs[ln[0]] || prs[0];
            if (!Array.isArray(pr) || !Number.isInteger(pr[0])) return null;
            let x = Number(ln[2]), x1 = Infinity, x2 = -Infinity;
            for (const it of ln.slice(6)) {
                if (left <= 0) break;
                const gap = Array.isArray(it) ? Number(it[0]) || 0 : 0, w = Array.isArray(it) ? Number(it[1]) || 0 : Number(it) || 0;
                x += gap;
                x1 = Math.min(x1, x); x2 = Math.max(x2, x + w);
                x += w; left--;
            }
            if (x2 > x1) out.push([pr[0], x1, Number(ln[3]), x2, Number(ln[5])]);
        }
    }
    return left <= 0 && out.length ? out : null;
}

/** Rule 7 (xloop 2026-12-13): the median advance of each letter of a heading
 *  ("e" -> 4.9), from its runs' text maps (one item per non-space character,
 *  as wvOlCharBoxes reads them); null without text maps or when they do not
 *  cover the text. The same letters set in two headings tell their font sizes
 *  apart where their line boxes are alike. */
interface WvOlRunNode { text?: unknown; content?: unknown; anchor?: { textMap?: unknown } | null }
export function wvOlGlyphWidths(b: unknown): Record<string, number> | null {
    const runs: Array<WvOlRunNode & { text: string }> = [];
    const walk = (x: unknown) => {
        const n = x as WvOlRunNode | null;
        if (!n || typeof n !== "object") return;
        if (typeof n.text === "string") { runs.push(n as WvOlRunNode & { text: string }); return; }
        if (Array.isArray(n.content)) for (const c of n.content) walk(c);
    };
    walk(b);
    const seen: Record<string, number[]> = {};
    for (const r of runs) {
        const chars = Array.from(r.text.replace(/\s+/g, ""));
        if (!chars.length) continue;
        let tm: unknown = r.anchor && r.anchor.textMap;
        if (typeof tm === "string") { try { tm = JSON.parse(tm); } catch (_) { return null; } }
        if (!Array.isArray(tm)) return null;
        let k = 0;
        for (const ln of tm) {
            if (!Array.isArray(ln)) return null;
            for (const it of ln.slice(6)) {
                const w = Array.isArray(it) ? Number(it[1]) : Number(it);
                const ch = chars[k++];
                if (ch && /\p{L}/u.test(ch) && w > 0) (seen[ch] = seen[ch] || []).push(w);
            }
        }
        if (k !== chars.length) return null;
    }
    const out: Record<string, number> = {};
    for (const ch of Object.keys(seen)) { const v = seen[ch].sort((x, y) => x - y); out[ch] = v[v.length >> 1]; }
    return Object.keys(out).length ? out : null;
}

/** Rule 14: the run-in headings among `blocks` (paragraphs only), before
 *  block `before` (the reference list), none in `running` (page furniture). */
export function wvOlRunIns(blocks: WvOlBlock[], running?: Set<string>, before?: number, pages?: any[]): Array<{ i: number; title: string; line: number[] | null; page: number | null; boxes: number[][] | null; num: string[] | null }> {
    // Papers only: in books and novels a bold first sentence is not a heading.
    if (Array.isArray(pages) && pages.length > 60) return [];
    // A side column's glossary term (Annual Reviews' margin definitions): a
    // block narrower than 30 % of its page.
    const narrow = (b: WvOlBlock): boolean => {
        const pr = Array.isArray(b.pageRects) && b.pageRects[0];
        const vr = pr && Array.isArray(pages) && pages[pr[0]] && pages[pr[0]].viewRect;
        return !!(pr && finiteRect(vr) && finiteRect(pr.slice(1)) && (pr[3] - pr[1]) < 0.3 * (vr[2] - vr[0]));
    };
    const end = before == null ? Infinity : before;
    // Never an environment or float label, nor front matter.
    const notHeading = (t: string) => RUNIN_STOP.test(t);
    const lettersOk = (t: string) => {
        const chars = t.replace(/\s+/g, "");
        return chars.length > 0 && (t.match(/\p{L}/gu) || []).length / chars.length >= 0.7 && /^\p{Lu}/u.test(t);
    };
    const furniture = (b: WvOlBlock) => !!running && running.has(wvOlNorm(b.text).replace(/\d+/g, "").trim());
    type Found = { b: WvOlBlock; t: string; dash?: boolean; num?: string[] };
    const styled: Record<string, Found[]> = { b: [], i: [] };
    const dashed: Found[] = [];
    for (const b of blocks || []) {
        if (!b || b.type !== "paragraph" || b.i >= end || furniture(b) || narrow(b)) continue;
        const lead = String(b.lead || "");
        if (lead && (b.leadStyle === "b" || b.leadStyle === "i") && /[.:\u2014\u2013]$/.test(lead)) {
            const words = lead.split(/\s+/).filter(Boolean).length;
            // Rule 2.15 (b, c): after a numbered label ("1.", "3.1.", "A.1."),
            // the tests run on the text after it, one word or more; the stop
            // words only in their environment form. A letter label alone
            // ("A.") keeps the unlabelled tests, which it passes as before,
            // and is handed on as a label (an A.1's parent).
            const lab = wvOlSectionLabel(lead);
            if (lab && (/^\d/.test(lab.num[0]) || lab.num.length > 1)) {
                const after = lab.rest.split(/\s+/).filter(Boolean).length;
                if (after >= 1 && words <= 15 && lettersOk(lab.rest) && !runInStopEnv(lab.rest) && b.text.length - lead.length >= 40) styled[b.leadStyle as string].push({ b, t: lead, num: lab.num });
                continue;
            }
            if (words >= 2 && words <= 15 && lettersOk(lead) && !notHeading(lead) && b.text.length - lead.length >= 40) styled[b.leadStyle as string].push({ b, t: lead, num: lab ? lab.num : undefined });
            continue;
        }
        const m = /^(\p{Lu}[^\u2014]{0,118}?)\s?\u2014\s?(?=\p{Lu})/u.exec(b.text);
        if (m) {
            const t = m[1].trim(), words = t.split(/\s+/).filter(Boolean).length;
            if (words >= 1 && words <= 15 && lettersOk(t) && !notHeading(t) && b.text.length - m[0].length >= 40) dashed.push({ b, t, dash: true });
        }
    }
    const pick = styled.b.length ? styled.b : (styled.i.length >= 2 ? styled.i : []);
    let all = pick.concat(dashed.length >= 2 ? dashed : []).sort((x, y) => x.b.i - y.b.i);
    // A lead-in repeated three times or more in one document labels boxes
    // ("Key contributions" x4), not sections; twice can be a real pair.
    const seen = new Map<string, number>();
    for (const x of all) { const k = wvOlNorm(x.t); seen.set(k, (seen.get(k) || 0) + 1); }
    all = all.filter((x) => (seen.get(wvOlNorm(x.t)) || 0) < 3);
    return all.map(({ b, t, dash, num }) => ({
        i: b.i, title: t.replace(/[\s.:\u2014\u2013]+$/, "").trim(), line: b.line || null,
        page: b.line ? b.line[0] : (Array.isArray(b.pageRects) && b.pageRects[0] && Number.isInteger(b.pageRects[0][0]) ? b.pageRects[0][0] : null),
        // Its own characters' boxes (outline2.11), not the whole line.
        boxes: (dash ? b.dashBox : b.leadBox) || null,
        // Rule 2.15: its section label's parts ("3.1." -> ["3", "1"]), null without one.
        num: num || null,
    }));
}

/** The parent item's metadata the rules read. */
export interface WvOlMeta {
    title?: string;
    creators?: Array<{ lastName?: string; firstName?: string; name?: string }>;
    /** Entry titles Weavero writes itself, in the UI's language (rule 16). */
    labels?: { references?: string };
}

/** Kerning pairs (rule 17): a negative gap between them is the font's, not a lost space. */
const KERN_PAIRS = /^(?:A[TVWYOCGQU]|[TVWYF][AO.,]|L[TVWY]|P[A.,]|R[TVWY]|K[O]|O[AVWXY]|D[AVWY]|[VW][e-o]|T[a-z]|Y[a-z]|F[a-z]|r[.,aeogc]|f[.,]|[aeo][vwy]|[vwy][aeo.,]|[gj][aeo])$/;

/** Rule 17: a block's non-space characters with their glyph gaps, from its
 *  runs' text maps (per line: [rect, ?, x1, y1, x2, y2, then one item per
 *  non-space character: its advance, or [gap before it, advance]), in
 *  wvOlBlockText's order; `sp` when the text has a space before it. Null
 *  without text maps or when they do not match the text. */
function glyphGaps(b: any): Array<{ ch: string; gap: number; line: string; sp: boolean }> | null {
    const runs: any[] = [];
    const walk = (n: any) => { if (!n) return; if (typeof n.text === "string") { runs.push(n); return; } if (Array.isArray(n.content)) for (const c of n.content) walk(c); };
    walk(b);
    const chars: Array<{ ch: string; gap: number; line: string; sp: boolean }> = [];
    let sp = false;
    for (const r of runs) {
        if (!/\S/.test(r.text)) { if (r.text.length) sp = true; continue; }
        let tm = r.anchor && r.anchor.textMap;
        if (typeof tm === "string") { try { tm = JSON.parse(tm); } catch (_) { return null; } }
        if (!Array.isArray(tm)) return null;
        const items: Array<{ it: any; line: string }> = [];
        const base = chars.length;
        tm.forEach((ln: any, li: number) => { if (Array.isArray(ln)) for (const it of ln.slice(6)) items.push({ it, line: base + ":" + li }); });
        let k = 0;
        for (const ch of r.text) {
            if (/\s/.test(ch)) { sp = true; continue; }
            const x = items[k++];
            if (!x) return null;
            chars.push({ ch, gap: Array.isArray(x.it) ? Number(x.it[0]) || 0 : 0, line: x.line, sp });
            sp = false;
        }
        if (k !== items.length) return null;
    }
    return chars;
}

/** Rule 21: the glyph gap after each space of a block's text (wvOlBlockText's,
 *  whitespace collapsed): the gap before the character that follows the space,
 *  null when that character starts a new line of the text map (or the run has
 *  none). Null when the text maps do not match the text. */
export function wvOlSpaceGaps(b: any): Array<number | null> | null {
    const runs: any[] = [];
    const w = (x: any) => { if (!x) return; if (typeof x.text === "string") { runs.push(x); return; } for (const c of x.content || []) w(c); };
    w(b);
    const out: Array<number | null> = [];
    let pendingSpace = false, any = false;
    for (const r of runs) {
        let tm = r.anchor && r.anchor.textMap;
        if (typeof tm === "string") { try { tm = JSON.parse(tm); } catch (_) { tm = null; } }
        const items: Array<{ it: any; nl: boolean }> = [];
        if (Array.isArray(tm)) for (const line of tm) { if (!Array.isArray(line)) continue; let first = true; for (const it of line.slice(6)) { items.push({ it, nl: first }); first = false; } }
        let k = 0;
        for (const ch of String(r.text)) {
            if (/\s/.test(ch)) { if (any) pendingSpace = true; continue; }
            const x = Array.isArray(tm) ? items[k++] : null;
            if (Array.isArray(tm) && !x) return null;
            if (pendingSpace) out.push(!x || x.nl ? null : Array.isArray(x.it) ? Number(x.it[0]) : 0);
            pendingSpace = false; any = true;
        }
        if (Array.isArray(tm) && k !== items.length) return null;
    }
    return out;
}

/** Rule 17: the non-space character indexes of a block's text (wvOlBlockText's
 *  order) before which the text layer lost a space, and whether one of them
 *  is strong (half a word space or more). Null without text maps. */
export function wvOlLostSpaces(b: any): { lost: number[]; strong: boolean } | null {
    const chars = glyphGaps(b);
    if (!chars) return null;
    const med = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
    const lost: number[] = [];
    let strong = false;
    const lines = new Map<string, number[]>();
    chars.forEach((c, k) => { (lines.get(c.line) || lines.set(c.line, []).get(c.line) as number[]).push(k); });
    for (const ks of lines.values()) {
        // The line's word space: the gaps after its own spaces. A line without
        // a space, or whose spaces carry no gap (the space glyph has the
        // width), says nothing: skipped.
        const spaced = ks.filter((k) => k > 0 && chars[k].sp);
        if (!spaced.length) continue;
        const space = med(spaced.map((k) => chars[k].gap));
        if (!(space > 0.5)) continue;
        // In-word positions: an OCR layer placing each word leaves them at
        // exactly zero but at the lost spaces; a kerned or letter-spaced line
        // has gaps all along.
        const inner = ks.filter((k) => k > 0 && !chars[k].sp);
        if (!inner.length) continue;
        const letter = (ch: string) => /[\p{Lu}\p{Ll}\p{Lt}\p{Lo}]/u.test(ch);
        // Never inside a web address.
        const word = (k: number) => { let i = k, j = k; while (i > 0 && !chars[i].sp) i--; while (j + 1 < chars.length && !chars[j + 1].sp) j++; return chars.slice(i, j + 1).map((c) => c.ch).join(""); };
        const cand: number[] = [];
        for (const k of inner) {
            const a = chars[k - 1].ch, c = chars[k].ch, g = chars[k].gap;
            const before = letter(a) || (/[.,;:)]/.test(a) && k >= 2 && letter(chars[k - 2].ch) && !chars[k - 1].sp);
            if (!letter(c) || !before || KERN_PAIRS.test(a + c)) continue;
            if (g > 0 ? g >= 0.15 * space : -g >= 0.25 * space) {
                if (/www\.|:\/\/|@|\.(?:com|org|net|fr)\b/i.test(word(k))) continue;
                cand.push(k);
            }
        }
        // A small positive gap is a lost space only beside another candidate.
        const firm = cand.filter((k) => chars[k].gap < 0 || chars[k].gap >= 0.25 * space);
        const kept = firm.length || cand.length >= 2 ? cand : [];
        // The other in-word gaps (noise against the word space) must be rare.
        const noise = inner.filter((k) => !cand.includes(k) && Math.abs(chars[k].gap) >= 0.08 * space).length;
        if (!kept.length || noise > Math.max(1, Math.floor(0.08 * inner.length))) continue;
        // Small positive gaps alone: only in a line whose other in-word gaps
        // are all zero (a kerned line has small gaps elsewhere too).
        if (!firm.length && inner.some((k) => !cand.includes(k) && Math.abs(chars[k].gap) >= 0.05 * space)) continue;
        for (const k of kept) { lost.push(k); if (Math.abs(chars[k].gap) >= 0.5 * space) strong = true; }
    }
    // Never a piece under two characters: the pieces between word starts
    // (the text's spaces, the lost ones) on both sides of each lost space.
    lost.sort((x, y) => x - y);
    const starts = new Set<number>([0, ...lost]);
    chars.forEach((c, k) => { if (c.sp) starts.add(k); });
    const bounds = [...starts].sort((x, y) => x - y).concat([chars.length]);
    return {
        lost: lost.filter((k) => {
            const at = bounds.indexOf(k);
            return at > 0 && k - bounds[at - 1] >= 2 && bounds[at + 1] - k >= 2;
        }),
        strong,
    };
}

/** Rule 16: the block a reference list starts in, and its first entry's box [page, x1, y1, x2, y2]. */
export interface WvOlRefStart { i: number; box: number[] }

/** Rule 16: the first entry of an untitled reference list, or null. */
export function wvOlRefListStart(blocks: WvOlBlock[]): WvOlBlock | null {
    const list = (blocks || []).filter(Boolean);
    if (!list.length) return null;
    const year = /(?:^|[^\d])(?:1[6-9]\d\d|20\d\d)[a-z]?(?!\d)/;
    const entriesIn = (b: WvOlBlock): { n: number; years: number } => {
        if (!b || !["list", "paragraph", "heading"].includes(b.type)) return { n: 0, years: 0 };
        const t = b.text || "";
        if (b.type === "list") {
            // The items' text runs together ("...1965.[4] SAVIC P."): labels anywhere.
            const n = (t.match(/\[\d{1,3}\]|(?:^|[^\w])\(\d{1,3}\)\s|(?:^|[\s.;])\d{1,3}\.\s+\p{Lu}/gu) || []).length;
            return { n, years: Math.min(n, (t.match(new RegExp(year.source, "g")) || []).length) };
        }
        const lab = /^\s*(?:\[\d{1,3}\]|\(\d{1,3}\)|\d{1,3}\.)\s*\p{Lu}/u.test(t);
        return (lab && year.test(t)) || isCitation(t) ? { n: 1, years: year.test(t) ? 1 : 0 } : { n: 0, years: 0 };
    };
    const half = list[Math.floor(list.length / 2)].i;
    for (let k = 0; k < list.length; k++) {
        if (list[k].i < half) continue;
        const first = entriesIn(list[k]);
        if (!first.n) continue;
        // A list starts at its first entry: unnumbered (author-year) or number 1.
        const num = /^\s*(?:\[(\d{1,3})\]|\((\d{1,3})\)|(\d{1,3})\.)/.exec(list[k].text || "");
        if (num && Number(num[1] || num[2] || num[3]) !== 1) continue;
        let n = 0, years = 0, misses = 0;
        for (let j = k; j < list.length && misses <= 2; j++) {
            const r = entriesIn(list[j]);
            if (r.n) { n += r.n; years += r.years; misses = 0; } else misses++;
        }
        if (n >= 4 && years >= 0.6 * n) return list[k];
    }
    return null;
}

/** Rule 16, second reading: where the paper's own reference list (lib/ref-list.ts) starts, for a list whose entries
 *  wvOlRefListStart does not know by their look (a raised label glued to the name, author-year entries: MJT 2026-12-25,
 *  three papers). Its first entry's own box, so its column; null for a list that starts in the first half of the
 *  document (footnotes), at another number than 1, with under 4 entries, or whose entries have no year. */
export function wvOlRefListStartOf(entries: Array<{ text: string; label?: string; rects: number[][] }>, blocks: WvOlBlock[]): WvOlRefStart | null {
    const list = (blocks || []).filter(Boolean), es = entries || [];
    if (!list.length || es.length < 4) return null;
    if (es.filter((e) => /(?:^|[^\d])(?:1[6-9]\d\d|20\d\d)[a-z]?(?!\d)/.test(e.text)).length < 0.6 * es.length) return null;
    const num = /^\s*[[(]?\s*(\d{1,3})(?!\d)/.exec(es[0].label || es[0].text), r = es[0].rects[0];
    if ((num && Number(num[1]) !== 1) || !Array.isArray(r) || !Number.isInteger(r[0]) || !finiteRect(r.slice(1))) return null;
    const x = (r[1] + r[3]) / 2, y = (r[2] + r[4]) / 2;
    const at = list.find((b) => (b.pageRects || []).some((q) => q[0] === r[0] && x >= q[1] - 1 && x <= q[3] + 1 && y >= q[2] - 1 && y <= q[4] + 1));
    if (!at || at.i < list[Math.floor(list.length / 2)].i) return null;
    return { i: at.i, box: r.slice(0, 5) };
}

/** Rule 18: Contents titles and the headings that end a Contents (normalized, wvOlNorm). */
const TOC_TITLES = /^(?:contents|table of contents|brief contents|detailed contents|contents in brief|table des matieres|sommaire|inhalt|inhaltsverzeichnis|indice|indice general|contenido|contenidos|содержание|оглавление|目录|目次)$/;
const TOC_END = /^(?:list of (?:figures|tables|symbols|illustrations|abbreviations|publications|plates)|liste des (?:figures|tableaux|symboles)|table des figures|abbildungsverzeichnis|tabellenverzeichnis|preface|foreword|avant propos|vorwort|acknowledgments?|acknowledgements?|remerciements|abstract|nomenclature)$/;
/** Rule 18: a Contents label at a title's start (Part / Chapter / Appendix + numeral, section sign, number, Roman, letter). */
const TOC_LABEL = /^\s*(?:(?:part|partie|teil|chapter|chap\.?|chapitre|kapitel|lecture|appendix|appendices|annexes?|anhang)\s*(?:[ivxlcdm]+|\d+|[a-z]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)?(?![\p{L}\d])\.?:?|§\s*\d+\.?|\d+(?:\.\d+)*\.?(?=\s|\p{Lu}|$)|[IVXLC]+(?:\.\d+)*[.)](?=\s)|[A-Za-z][.)](?=\s))\s*/iu;

/** Rule 18: a book's back matter in its Contents (normalized): never part of the last Part. */
const BOOK_BACK = /^(?:(?:general |selected )?bibliography|references|works cited|glossary|(?:(?:author|name|subject|general) )?index|(?:author|name|subject) and (?:author|name|subject) index|bibliographie|index general|literaturverzeichnis|sachverzeichnis|register|glossaire)$/;

/** Rule 18: a block's lines as a Contents page shows them -- a list's items, a
 *  table's cells or rows, else the block's whole text. */
export function wvOlItems(b: any): string[] {
    const kids: any[] = b && Array.isArray(b.content) ? b.content : [];
    if (b && (b.type === "list" || b.type === "table") && kids.length) {
        return kids.map((c: any) => c && Array.isArray(c.content) && c.type !== "listitem" && b.type === "table"
            ? c.content.map((x: any) => wvOlBlockText(x)).join(" ").replace(/\s+/g, " ").trim()
            : wvOlBlockText(c)).filter(Boolean);
    }
    const t = wvOlBlockText(b);
    return t ? [t] : [];
}

/** Rule 18: one entry of a Contents page. */
export interface WvOlTocEntry {
    title: string;
    /** The page number as printed ("17", "xi"). */
    printed: string;
    roman: boolean;
    kind: "part" | "chapter" | "appendix" | "sect" | "num" | "roman" | "letter" | "none";
    /** The numbering's parts ("2.3" -> ["2", "3"]; "Chapter IX" -> ["9"]). */
    parts: string[];
    level: number;
    /** A chapter-level entry (the top level, or under a Part). */
    chapter: boolean;
    /** The page index the printed page maps to (null: none). */
    pageIndex: number | null;
    landed: boolean;
    /** Landed on a title in pieces or misread (wvTocLate): shown, but not counted for the choice of the source. */
    late?: boolean;
    position: { pageIndex: number; rects: number[][] } | null;
}

/** Rule 18: a book's Contents page read, mapped and checked; null without one. */
export interface WvOlToc {
    contentsPage: number; parsed: number; landed: number; mapping: string; pass: boolean; entries: WvOlTocEntry[];
    /** Every line from the Contents' title to its first entry's page, read as an entry or not (normalized). */
    said?: string;
}

/** Rule 18: the words a page must show for a title -- its leading words, the
 *  label aside, up to its 4th word of 3+ letters; and how many such words. */
function tocNeedle(title: string): { nd: string; sig: number } {
    const ws = wvOlNorm(String(title || "").replace(TOC_LABEL, "")).split(" ").filter(Boolean);
    let sig = 0, k = 0;
    for (; k < ws.length && sig < 4; k++) if (ws[k].length > 2) sig++;
    return { nd: sig ? ws.slice(0, k).join(" ") : "", sig };
}

/** Rule 18: the drift landing runs only when the best constant offset alone
 *  lands this many entries and this share of the numbered ones (wvOlContents). */
const DRIFT_MIN_HIT = 3;
const DRIFT_MIN_SHARE = 0.4;

/** Rule 18: the book's Contents page(s), read from `blocks` (with `items` on
 *  the first pages: lib/outline-sdt.ts) and checked against the pages. */
export function wvOlContents(blocks: WvOlBlock[], pages: any[]): WvOlToc | null {
    const pageCount = Array.isArray(pages) ? pages.length : 0;
    if (pageCount <= 60 || !Array.isArray(blocks)) return null;
    const pageOfB = (b: WvOlBlock): number => { const pr = b && Array.isArray(b.pageRects) && b.pageRects[0]; return pr && Number.isInteger(pr[0]) ? pr[0] : -1; };
    const list = blocks.filter((b) => b && pageOfB(b) >= 0).slice().sort((a, b) => a.i - b.i);
    const limit = Math.max(8, Math.ceil(pageCount * 0.15));
    // (A caption block too: Doherty's "TABLE OF CONTENTS", issue #41.)
    const ti = list.findIndex((b) => pageOfB(b) < limit && (b.type === "heading" || b.type === "paragraph" || b.type === "caption") && b.text.length <= 40 && TOC_TITLES.test(wvOlNorm(b.text)));
    if (ti < 0) return null;
    const titlePage = pageOfB(list[ti]);

    // The entries: each line ending in a page number (after dot leaders or a
    // space), followed by the end of the line or the next entry's start.
    const LEADERS = /(?:\s*[.…·•∙⋅_]){2,}\s*/g;
    const ENTRY = /(\S.*?)\s+(?:\u0001\s+)?(\d{1,4}|[ivxlcdm]{1,7})(?=$|\s+(?:\u0001\s+)?[\d\p{Lu}§])/gu;
    const startsLabel = (t: string) => /^\s*(?:(?:part|partie|teil|chapter|chap\.?|chapitre|kapitel|lecture|appendix|annexes?|anhang)\b|§|\d+(?:\.\d+)*\.?\s|[IVXLC]+\.\s)/i.test(t);
    const raw: Array<{ title: string; printed: string }> = [];
    let page = titlePage, misses = 0, lastPage = titlePage, maxArabic = 0, lows = 0, stop = false, cols = 0;
    let pending = "", pendLines = 0, head = "";
    // A page's entries count only when most of its lines are entries: a body
    // page after the Contents has a few lines ending in a number, not most.
    let buf: Array<{ title: string; printed: string }> = [], lines = 0, hits = 0;
    const flush = (): "kept" | "empty" | "body" => {
        const r = !buf.length ? "empty" : hits >= 0.5 * lines ? "kept" : "body";
        if (r === "kept") { for (const e of buf) raw.push(e); lastPage = page; }
        buf = []; lines = 0; hits = 0;
        return r;
    };
    const itemsOf = (b: WvOlBlock): string[] => (b.items && b.items.length ? b.items : [b.text]);
    const all: WvTocLines = { of: list.map(itemsOf), page: list.map(pageOfB), ends: (t) => TOC_END.test(wvOlNorm(t)), label: startsLabel };
    for (let k = ti + 1; k < list.length && !stop; k++) {
        const b = list[k];
        const p = pageOfB(b);
        if (p > page) {
            // Body text ends the Contents once a page of it was read; before
            // that (page numbers set apart from their titles) it counts as a
            // page without entries.
            const r = flush();
            if ((r === "body" && raw.length) || (r !== "kept" && ++misses >= 2) || p > titlePage + 20) break;
            if (r === "kept") misses = 0;
            page = p; pending = ""; pendLines = 0; head = ""; cols = 0;
        }
        const t = String(b.text || "").trim();
        // A heading that ends the Contents (List of figures, Preface...); the
        // Contents title again is its running header on the next page.
        if ((b.type === "heading" || b.type === "paragraph") && t.length <= 40 && !/\d\s*$/.test(t)) {
            if (TOC_END.test(wvOlNorm(t))) { if (raw.length || buf.length) break; continue; }
            if (TOC_TITLES.test(wvOlNorm(t))) continue;
        }
        const its = all.of[k];
        for (let j = 0; j < its.length; j++) {
            const it = its[j];
            // Soft hyphens and "Circula¬ tion" joined; "CHAPTER 4FORMATION"
            // spaced; then (after a line without a page number is joined
            // with this one) a label's numeral tied to its word, never a page.
            // OCR's "Chapter I V." / "VII I." read as one numeral when it is one;
            // its "1. 5 The Second Variation" as 1.5.
            let s = String(it || "").replace(/(\p{L})[¬­]\s*(\p{L})/gu, "$1$2")
                .replace(/^(\s*\d{1,2})\.\s(\d{1,2})(?=\s+\p{Lu})/u, "$1.$2")
                .replace(/\b(chapter|chapitre|part|partie)\s+([IVX]{1,3})\s([IVX]{1,3})(?=\s?[.:])/gi, (m0, w, a, b) => romanValue(a + b) ? w + " " + a + b : m0)
                .replace(/^(\s*(?:[Cc]hapter|CHAPTER|[Cc]hapitre|CHAPITRE|[Pp]art(?:ie)?|PART(?:IE)?|[Kk]apitel|KAPITEL|[Tt]eil|TEIL)(?:\s*\d+|\s+[IVXLC]+(?![IVXLC])))(?=\p{Lu})/u, "$1 ")
                .replace(LEADERS, " \u0001 ").replace(/\s+/g, " ").trim();
            if (!s) continue;
            if (s.replace(/[^\p{L}]/gu, "").length >= 3) lines++;
            // No Contents line is that long (its leaders not counted), and reading one for entries takes seconds (review 2026-12-27).
            if (s.length > 8000) { pending = ""; pendLines = 0; head = ""; cols = 0; continue; }
            let joined = 0;
            if (pending && !startsLabel(s)) { s = pending + " " + s; joined = pendLines; }
            // A labeled line without a page number before the next labeled one
            // ("Chapter 3 Kinematics" / "1. Introduction 50"; "5 Single
            // drop impingement..." / "5.1 ... 107"): the next one's page
            // (the landing check decides).
            else if (pending && startsLabel(pending + " ") && /\p{L}{3}/u.test(pending)) head = pending;
            pending = ""; pendLines = 0;
            s = s.replace(/(^|\s)(part|partie|teil|chapter|chapitre|kapitel|chap\.?|lecture|appendix|annexe?|anhang|§)\s+(\d+|[ivxlcdm]+|[a-z])(?![\p{L}\d])/giu, "$1$2\u0002$3");
            let m: RegExpExecArray | null, end = 0, found = 0, kept = "", firstPage = 0;
            ENTRY.lastIndex = 0;
            while ((m = ENTRY.exec(s))) {
                let title = (kept + m[1]).replace(/[\u0001\u0002]/g, " ").replace(/\s+/g, " ").trim();
                let printed = m[2];
                const roman = !/^\d+$/.test(printed);
                // A word made of Roman letters is no page ("with respect to x .... 57", "Numero di Reynolds 23",
                // "civil Engineering"): it stays in the title. Roman pages come before the first Arabic one.
                // (After a bare number it is the scan's "20. I" for 20.1: cut off as before.)
                if (roman && (!romanValue(printed.toUpperCase()) || /\p{L}/u.test(m[1]) && (maxArabic > 0 || /^[^\p{L}\d]+\d{1,4}$/u.test(s.slice(ENTRY.lastIndex))))) {
                    kept += m[0] + " ";
                    continue;
                }
                const after = s.slice(ENTRY.lastIndex);
                if (!roman && !after && wvTocWrapped(Number(printed), maxArabic, all, k, j)) { kept += m[0] + " "; continue; }
                const low = cols || maxArabic;
                // (Not in a paragraph of entries: there the line's last number is not this entry's.)
                const own = !roman && after && found < 2 && after.length < 600 && /\p{L}{2}/u.test(title.replace(/^[IVXLC\d.\s]+$/, "")) ? wvTocOwnNumber(title, Number(printed), after, "\u0001", low, maxArabic, all, k, j) : "";
                if (own === "on") { kept += m[0] + " "; continue; }
                if (own === "end") {
                    const e = /^(.*)\s(\d{1,4})$/.exec(after) as RegExpExecArray;
                    title = (title + " " + printed + e[1]).trim();
                    printed = e[2];
                    ENTRY.lastIndex = s.length;
                }
                kept = "";
                end = ENTRY.lastIndex;
                found++;
                if (TOC_TITLES.test(wvOlNorm(title.replace(TOC_LABEL, "")))) continue;
                if (!roman) {
                    const v = Number(printed);
                    if (!firstPage) firstPage = v;
                    // A list of figures or an index after the Contents starts again low.
                    if (raw.length + buf.length >= 5 && v < maxArabic - 10) {
                        if (++lows >= 2 && !wvTocResumes(raw.concat(buf).map((e) => e.title), maxArabic, all, k, j)) { buf.pop(); stop = true; break; }
                    }
                    else lows = 0;
                    maxArabic = Math.max(maxArabic, v);
                }
                if (head) { if (!roman) buf.push({ title: head, printed }); head = ""; }
                buf.push({ title, printed });
                if (raw.length + buf.length >= 600) { stop = true; break; }
            }
            // Two entries on the line: maybe two columns read across, and the next lines' first page is under this one's last.
            if (found > 1 || (cols && found)) cols = firstPage;
            if (found) hits += 1 + joined;
            else head = "";
            if (stop) break;
            const rest = s.slice(end).replace(/[\u0001\u0002]/g, " ").replace(/\s+/g, " ").trim();
            // A line without a page number goes on with the next one -- a bare
            // section number too ("3.7" / "Integrable versus Separable 43").
            if (rest && (/\p{L}/u.test(rest) || /^\d+(?:\.\d+)+\.?$/.test(rest)) && rest.length <= 160) { pending = rest; pendLines = found ? 0 : joined + 1; }
        }
    }
    if (buf.length) flush();
    // Too few letters ("Line ...••••36" keeps "Line": the landing decides).
    // The Contents' running header ("8 CONTENTS") is no entry.
    const parsedAll = raw.filter((e) => e.title.replace(/[^\p{L}]/gu, "").length >= 3 && !TOC_TITLES.test(wvOlNorm(e.title.replace(TOC_LABEL, ""))));
    if (parsedAll.length < 3) return { contentsPage: titlePage, parsed: parsedAll.length, landed: 0, mapping: "", pass: false, entries: [] };

    // Labels and levels.
    const ks = parsedAll.map((e) => wvTocKind(e.title));
    // "B Comparison of..." before "B.1 ...": an appendix.
    for (let j = 0; j < ks.length; j++) {
        const m = /^\s*([A-Z])\s+\p{Lu}/u.exec(parsedAll[j].title);
        const nx = ks.slice(j + 1).find((k) => k.kind !== "none");
        if ((ks[j].kind === "none" || ks[j].kind === "roman") && m && nx && nx.kind === "num" && nx.parts[0] === m[1]) ks[j] = { kind: "appendix", parts: [m[1]] };
    }
    // "C." after "B." is a letter, not Roman 100 (A. B. C. under II.).
    let lastLetter = "";
    for (let j = 0; j < ks.length; j++) {
        const lab = (/^\s*([A-Za-z])[.)]\s/.exec(parsedAll[j].title) || [])[1] || "";
        if (ks[j].kind === "roman" && lab && lastLetter && lab.charCodeAt(0) === lastLetter.charCodeAt(0) + 1) ks[j] = { kind: "letter", parts: [] };
        if (ks[j].kind === "letter") lastLetter = lab;
        else if (ks[j].kind !== "none") lastLetter = "";
    }
    const chapterWords = ks.filter((k) => k.kind === "chapter").length >= 2;
    const firstChapter = ks.findIndex((k) => k.kind === "chapter");
    // Sections numbered again in each chapter: under "Chapter N" entries, or,
    // when the Contents lacks those, still sections (1., 2. ... 1. again, at
    // least twice) -- never chapters.
    let restarts = 0, lastSingle = 0;
    for (const k of ks) if (k.kind === "num" && k.parts.length === 1) { const v = Number(k.parts[0]); if (v <= lastSingle) restarts++; lastSingle = v; }
    const numUnder = (chapterWords && ks.some((k, j) => j > firstChapter && k.kind === "num" && k.parts.length === 1)) || restarts >= 2;
    const romanUnder = chapterWords && ks.some((k, j) => j > firstChapter && k.kind === "roman" && k.parts.length === 1);
    // Roman chapters without "Chapter" (rule 9's order): Roman > letters > Arabic (VIII. > A. > 1.).
    const romanDoc = !chapterWords && ks.filter((k) => k.kind === "roman" && k.parts.length === 1).length >= 2;
    const repeated = new Map<string, number>();
    for (let j = 0; j < parsedAll.length; j++) if (ks[j].kind === "none") { const n = wvOlNorm(parsedAll[j].title); repeated.set(n, (repeated.get(n) || 0) + 1); }
    const entries: WvOlTocEntry[] = [];
    let inPart = false, chapNum = "", chapSeen = false, prevLabeled = 0, letterSince = false;
    for (let j = 0; j < parsedAll.length; j++) {
        const { kind, parts } = ks[j];
        const roman = !/^\d+$/.test(parsedAll[j].printed);
        const base = inPart ? 1 : 0;
        let level = base, chapter = false;
        if (kind === "part") { level = 0; inPart = true; }
        else if (kind === "chapter" || kind === "appendix") { level = base; chapter = true; chapNum = parts[0] || ""; chapSeen = true; }
        else if (kind === "num" && romanDoc && chapSeen) level = base + (letterSince ? 2 : 1) + parts.length - 1;
        else if (kind === "num") {
            level = base + parts.length - 1 + (numUnder ? 1 : 0);
            if (level === base) { chapter = true; chapNum = parts[0]; chapSeen = true; }
        }
        else if (kind === "roman") {
            level = base + parts.length - 1 + (romanUnder ? 1 : 0);
            if (level === base) { chapter = true; chapNum = parts[0]; chapSeen = true; letterSince = false; }
        }
        else if (kind === "sect") level = base + (chapterWords || ks.some((k) => k.kind === "roman") ? 1 : 0);
        else if (kind === "letter") { level = romanDoc && chapSeen ? base + 1 : prevLabeled + 1; letterSince = true; }
        else {
            // Unnumbered: under the chapter when repeated in the Contents
            // ("Problems", "References") or followed by its chapter's next
            // section; else at the top.
            let inside = (repeated.get(wvOlNorm(parsedAll[j].title)) || 0) >= 2;
            if (!inside && chapSeen) {
                const nx = ks.slice(j + 1).find((k) => k.kind !== "none");
                inside = !!nx && (nx.kind === "letter" || nx.kind === "sect" || ((nx.kind === "num" || nx.kind === "roman") && nx.parts.length > 1 && nx.parts[0] === chapNum)
                    || (numUnder && nx.kind === "num" && nx.parts.length === 1));
            }
            // The book's own back matter, after its last labelled line: at the top, not in the last Part.
            const back = !inside && BOOK_BACK.test(wvOlNorm(parsedAll[j].title)) && !ks.slice(j + 1).some((k) => k.kind !== "none" && k.kind !== "appendix");
            level = inside ? base + 1 : back ? 0 : base;
            chapter = !inside;
        }
        if (roman) { level = 0; chapter = false; }
        if (kind !== "letter" && kind !== "none") prevLabeled = level;
        entries.push({ title: parsedAll[j].title, printed: parsedAll[j].printed, roman, kind, parts, level, chapter: chapter && !roman, pageIndex: null, landed: false, position: null });
    }

    // Landing: the page labels, else the best constant offset.
    const byPage = new Map<number, WvOlBlock[]>();
    for (const b of list) { const p = pageOfB(b); if (p < titlePage || p > lastPage) { const a = byPage.get(p); if (a) a.push(b); else byPage.set(p, [b]); } }
    // Each block's and title's normalised text, once per call: the offset search
    // below asks for every entry at 121 offsets, and normalising the same page
    // texts each time was 70 % of a 394-page book's build (outline5, 2026-12-19).
    const normOf = new Map<WvOlBlock, string>(), fullOf = new Map<WvOlBlock, string>(), needleOf = new Map<string, { nd: string; sig: number }>();
    const needle = (t: string) => { let n = needleOf.get(t); if (!n) { n = tocNeedle(t); needleOf.set(t, n); } return n; };
    const normB = (b: WvOlBlock) => { let s = normOf.get(b); if (s === undefined) { s = wvOlNorm(String(b.text || "").replace(TOC_LABEL, "")); normOf.set(b, s); } return s; };
    const fullB = (b: WvOlBlock) => { let s = fullOf.get(b); if (s === undefined) { s = " " + wvOlNorm(b.text) + " "; fullOf.set(b, s); } return s; };
    const found = (e: WvOlTocEntry, idx: number | null): WvOlBlock | null => {
        if (idx == null || idx < 0 || idx >= pageCount) return null;
        const n = needle(e.title);
        if (!n.nd) return null;
        const on = byPage.get(idx) || [];
        let hit: WvOlBlock | null = null;
        for (const b of on) {
            const s = normB(b);
            if (s === n.nd || s.startsWith(n.nd + " ")) { if (b.type === "heading") return b; if (!hit) hit = b; }
        }
        if (hit || n.sig < 3) return hit;
        for (const b of on) if (fullB(b).includes(" " + n.nd + " ")) return b;
        return null;
    };
    const labelIdx = new Map<string, number>();
    pages.forEach((pg: any, k: number) => { const l = String((pg && pg.label) || "").trim().toLowerCase(); if (l && !labelIdx.has(l)) labelIdx.set(l, k); });
    const viaLabel = (e: WvOlTocEntry): number | null => { const k = labelIdx.get(e.printed.toLowerCase()); return k == null ? null : k; };
    const beside = (e: WvOlTocEntry) => wvTocBeside(Number(e.printed), labelIdx, pages, (k) => !!found(e, k));
    let hitL = 0, hitB = 0;
    for (const e of entries) {
        if (e.roman) continue;
        if (found(e, viaLabel(e))) hitL++;
        else if (beside(e) != null) hitB++;
    }
    let best = { off: 0, hit: -1 };
    for (let off = -40; off <= 80; off++) {
        let h = 0;
        for (const e of entries) if (!e.roman && found(e, Number(e.printed) - 1 + off)) h++;
        if (h > best.hit) best = { off, hit: h };
    }
    // (The pages beside a label count only where they give clearly more: else the offset, which its drift completes.)
    const useLabels = (hitL > 0 && hitL >= best.hit) || hitL + hitB > best.hit + 0.1 * entries.length;
    let landed = 0;
    for (const e of entries) {
        let idx = e.roman ? viaLabel(e) : useLabels ? viaLabel(e) : Number(e.printed) - 1 + best.off;
        if (useLabels && !e.roman && !found(e, idx)) idx = beside(e) ?? idx;
        e.pageIndex = idx != null && idx >= 0 && idx < pageCount ? idx : null;
        const b = found(e, e.pageIndex);
        if (!b || e.pageIndex == null) continue;
        e.landed = true; landed++;
        // On the block that shows the title: its box when it is a heading or
        // about the title's length, else its first line, else the page top.
        const bp = wvOlPosFromPageRects(b.pageRects, pageCount);
        const vr = pages[e.pageIndex] && pages[e.pageIndex].viewRect;
        if (bp && bp.pageIndex === e.pageIndex && (b.type === "heading" || String(b.text || "").length <= e.title.length * 1.5 + 10)) e.position = bp;
        else if (b.line && b.line[0] === e.pageIndex && finiteRect(b.line.slice(1))) e.position = { pageIndex: e.pageIndex, rects: [b.line.slice(1, 5)] };
        else if (finiteRect(vr)) e.position = { pageIndex: e.pageIndex, rects: [[vr[0], vr[3], vr[0], vr[3]]] };
        else { e.landed = false; landed--; }
    }
    // A book whose offset drifts (plates or blank pages left out of the printed
    // numbering: r4books-33, 6 in chapter 1, 9 from chapter 4) lands an entry the
    // best offset missed on a HEADING within 10 pages of where the offset puts
    // it, the nearest first, never on a running head or a paragraph: its whole
    // title, or its first four words when they are that many, and the same
    // section number when both have one (refkeys K3, 2026-12-15).
    // Only when the best offset stands for something on its own (DRIFT_MIN_HIT
    // entries and DRIFT_MIN_SHARE of the numbered ones): a Contents whose page
    // numbers are all wrong has a "best" offset landing one entry by chance, and
    // landing the rest near it passed the 60 % gate (a book's guard, dv21a,
    // 2026-12-16). Measured on the outline keys, the ztb and OA packs: the
    // books that drift land 56 % or more on their best offset alone (r4books-33
    // 28 / 50 the lowest).
    const numbered = entries.filter((e) => !e.roman).length;
    if (!useLabels && best.hit >= DRIFT_MIN_HIT && best.hit >= DRIFT_MIN_SHARE * numbered) {
        for (const e of entries) {
            if (e.landed || e.roman) continue;
            const at = Number(e.printed) - 1 + best.off;
            const n = needle(e.title);
            const whole = wvOlNorm(e.title.replace(TOC_LABEL, ""));
            const num = (/^\s*(\d+(?:\.\d+)*)/.exec(e.title) || [])[1] || "";
            if (!n.nd || !whole) continue;
            for (let d = 1; d <= 10 && !e.landed; d++) {
                for (const idx of [at - d, at + d]) {
                    if (e.landed || idx <= titlePage || idx >= pageCount) continue;
                    for (const bl of byPage.get(idx) || []) {
                        if (bl.type !== "heading") continue;
                        const t = String(bl.text || "");
                        const s = normB(bl);
                        if (!(s === whole || (n.sig >= 4 && (s === n.nd || s.startsWith(n.nd + " "))))) continue;
                        const bn = (/^\s*(\d+(?:\.\d+)*)/.exec(t) || [])[1] || "";
                        if (num && bn && bn !== num) continue;
                        const bp = wvOlPosFromPageRects(bl.pageRects, pageCount);
                        if (!bp || bp.pageIndex !== idx) continue;
                        e.pageIndex = idx; e.position = bp; e.landed = true; landed++;
                        break;
                    }
                }
            }
        }
    }
    wvTocLate(entries, byPage, normB, (e) => wvOlNorm(e.title.replace(TOC_LABEL, "")), (rects) => wvOlPosFromPageRects(rects, pageCount));
    const till = Math.min(titlePage + 21, ...entries.map((e) => (e.landed && !e.late && e.pageIndex != null && e.pageIndex > titlePage ? e.pageIndex : Infinity)));
    const said = all.of.filter((_l, k) => k >= ti && all.page[k] < till).flat().map((x) => wvOlNorm(x.replace(/[^\p{L}\p{N}]+/gu, " "))).join(" | ");
    return { contentsPage: titlePage, parsed: entries.length, landed, mapping: useLabels ? "page labels" : "offset " + best.off,
        pass: entries.length >= 3 && landed >= 0.6 * entries.length, entries, said };
}

/** Rule 21: words of one or two letters that stand alone (never joined to a neighbour). */
const SHORT_WORDS = new Set(["a", "i", "o", "e", "y", "à", "an", "am", "as", "at", "be", "by", "do", "he", "if", "in", "is", "it", "me", "my", "no",
    "of", "on", "or", "so", "to", "up", "us", "we", "la", "le", "de", "du", "en", "et", "un", "au", "ce", "il", "ne", "se", "sa", "es", "el", "al",
    "im", "zu", "um", "da", "ab", "ou", "où", "ni", "ma", "mi", "tu", "va", "vs"]);

/** Rule 21 (outline2.14, MJT 2026-11-24, a scan's "III. R esult s and
 *  Discussion"): a space inside a word closed. Up to three pieces, one of
 *  them one or two letters long and not a word of its own (SHORT_WORDS), are
 *  one word when the document's own paragraphs write that word (`vocab`,
 *  word counts) more often than any of its longer pieces alone (a fragment:
 *  "roplet"; a word: "the" before "m") -- on such a scan the glyph gaps
 *  alone cannot tell ("the R" 2.6, "R esidence" 3) --, and each space is no
 *  wider than 1.5 times the line's median space; Latin letters only on both
 *  sides ("2R mnx'", "J. R.", CJK never), the next piece in lower case unless
 *  all are capitals with a one-letter piece ("M OTION"). */
export function wvOlCloseSpaces(title: string, gaps: Array<number | null> | null, vocab: Map<string, number>): string {
    const toks = String(title || "").split(" ");
    if (toks.length < 2 || !vocab.size) return title;
    const real = (gaps || []).filter((g): g is number => g != null && g > 0).sort((x, y) => x - y);
    const med = real.length ? real[Math.floor(real.length / 2)] : 0;
    const gapAt = (i: number): number | null => gaps && gaps.length === toks.length - 1 ? gaps[i] : null;   // the space after toks[i]
    const piece = (t: string) => t.replace(/[,.;:]$/, "").split("-")[0];
    const LATIN = /^[A-Za-zÀ-ɏ]+$/;
    const joinable = (a: string, b: string, gap: number | null): boolean => {
        const bw = piece(b);
        return LATIN.test(a) && LATIN.test(bw)
            && (/^[a-zß-ÿ]/.test(bw) || (a === a.toUpperCase() && bw === bw.toUpperCase() && (a.length === 1 || bw.length === 1)))
            && !(gap != null && med > 0 && gap > 1.5 * med);
    };
    const out: string[] = [];
    for (let i = 0; i < toks.length;) {
        // The longest run of up to three pieces that the document writes as
        // one word ("R esult s" -> Results): one piece one or two letters long
        // and not a word of its own, the pieces of three letters or more none
        // of the document's words either (fragments: "the m" stays, "case m"
        // too), one such piece at least ("F u n d" stays).
        let best = 0;
        for (let j = Math.min(toks.length - 1, i + 2); j > i; j--) {
            let ok = true;
            for (let k = i; k < j && ok; k++) ok = joinable(k === i ? toks[k] : piece(toks[k]), toks[k + 1], gapAt(k)) && !/[,.;:]$/.test(toks[k]);
            if (!ok) continue;
            const ps = toks.slice(i, j + 1).map(piece);
            const shorts = ps.filter((p) => p.length <= 2), longs = ps.filter((p) => p.length >= 3);
            const n = vocab.get(ps.join("").toLowerCase()) || 0;
            // (A long piece the text uses as often as the joined word is a word:
            // "the" against "them"; one it uses less is the OCR's own fragment:
            // "roplet" against "droplet".)
            if (!n || !shorts.length || !longs.length || shorts.some((p) => SHORT_WORDS.has(p.toLowerCase())) || longs.some((p) => (vocab.get(p.toLowerCase()) || 0) >= n)) continue;
            best = j;
            break;
        }
        if (best) { out.push(toks.slice(i, best + 1).join("")); i = best + 1; }
        else { out.push(toks[i]); i++; }
    }
    return out.join(" ");
}

/** Rule 21b: an OCR's letter swaps in a heading set in capitals ("DISTRICT OP
 *  COLUMBIA", "ANALYSES FOB PUBLIC SURVEYS", "CAMAS CHEEK", "MTJD LAKE",
 *  "JEFFEKSON" in a 1925 USGS scan) read back against the words of the
 *  document's own paragraphs (`vocab`, lower case, 3 letters or more): a
 *  capital word of 4 letters or more that the paragraphs never use becomes
 *  the one word they use 3 times or more that is one letter away ("TJ", "IJ"
 *  for U and "RN" for M count as one letter), the two letters alike in a
 *  scan (OCR_LOOK: "CONTIGUOUS" never becomes "CONTINUOUS", nor "JOINT"
 *  "POINT"); two such words, none. The paragraphs' words are read without
 *  their accents (capitals drop them: "ETUDE" is "étude"). The short function
 *  words go by a fixed list, in a title in capitals only, never one the
 *  paragraphs use ("THF", "EOR") nor one before a number or a period
 *  ("OP. 109"). Mixed-case words stay as they are. `seen` gets each word
 *  read back by a look-alike (the caller's sign of a scan: wvOutlineBuild
 *  needs two). (refkeys K3, 2026-12-15; reviewed the same day.) */
const OCR_SHORT: Record<string, string> = { OP: "OF", FOB: "FOR", EOR: "FOR", TBE: "THE", THF: "THE", ANB: "AND" };
const OCR_LOOK = ["brpk", "efp", "hmnr", "cgoqd", "iltj", "uv"];
const OCR_FOLDED = new WeakMap<Map<string, number>, Map<string, number>>();
/** wvOlOcrWords' title: four letters or more, all capitals. */
function wvOlCapsTitle(t: string): boolean {
    const letters = String(t || "").replace(/[^\p{L}]/gu, "");
    return letters.length >= 4 && letters === letters.toUpperCase();
}
export function wvOlOcrWords(title: string, vocab: Map<string, number>, seen?: Set<string>): string {
    const t = String(title || "");
    if (!wvOlCapsTitle(t) || !vocab || !vocab.size) return t;
    let folded = OCR_FOLDED.get(vocab);
    if (!folded) {
        folded = new Map<string, number>();
        for (const [w, n] of vocab) { const f = w.normalize("NFD").replace(/\p{M}/gu, ""); folded.set(f, (folded.get(f) || 0) + n); }
        OCR_FOLDED.set(vocab, folded);
    }
    const fv = folded;
    const fix = (w: string, z: string, next: string): string => {
        if (OCR_SHORT[w]) return z || /^\d/.test(next) || fv.get(w.toLowerCase()) ? w : OCR_SHORT[w];
        if (w.length < 4 || !/^[A-Z]+$/.test(w)) return w;
        const low = w.toLowerCase();
        if (fv.get(low)) return w;
        const cands = new Set<string>();
        for (let i = 0; i < low.length; i++) {
            for (const g of OCR_LOOK) {
                if (!g.includes(low[i])) continue;
                for (const c of g) if (c !== low[i]) cands.add(low.slice(0, i) + c + low.slice(i + 1));
            }
            const two = low.slice(i, i + 2);
            if (two === "tj" || two === "ij") cands.add(low.slice(0, i) + "u" + low.slice(i + 2));
            if (two === "rn") cands.add(low.slice(0, i) + "m" + low.slice(i + 2));
        }
        const hits = [...cands].filter((c) => (fv.get(c) || 0) >= 3);
        if (hits.length !== 1) return w;
        if (seen) seen.add(w);
        return hits[0].toUpperCase();
    };
    // Whole tokens of capitals only, punctuation around them allowed: a token
    // with a digit in it ("PL0WING") is no word to read back ("WING").
    const toks = t.split(" ");
    return toks.map((tok, k) => tok.replace(/^([("'‘“]*)([A-Z]+)([)"'’”,.;:!?]*)$/, (_m, a, w, z) => a + fix(w, z, toks[k + 1] || "") + z)).join(" ");
}

/** Rule 21: OCR's garbled formula at a title's end ("... over the Residence
 *  Time rrJ'cR 2dt and rrJ'cR2dt , 0 0•", "..., 'c") is cut off when what
 *  follows its first garbled token is not words (fewer than half plain words,
 *  one token at least with a quote or a bullet in it) and what precedes is
 *  three words or more, not ending on a connector ("... in H2O" stays); kept
 *  whole otherwise. */
export function wvOlCutGarble(title: string): string {
    // A footnote marker glued to a word ("Heating15 • 16") is the word's; a
    // quote inside a word is an elision or a possessive ("d'Euler", "SHIP'S").
    const toks = String(title || "").split(" ").map((t) => t.replace(/^(\p{L}{3,})\d{1,2}$/u, "$1"));
    const word = (t: string) => /^(?:\p{Lu}?\p{Ll}[\p{Ll}'’\-]*|\p{Lu}[\p{Lu}'’\-]*)[,.;:]?$/u.test(t);
    // Garbled for sure: a bullet ("0•", "1•2"), a quote before one or two
    // letters ("'c"), a quote among mixed case ("rrJ'cR").
    // (A long OCR'd word with a quote in it, "C’imulalionIlistribution", is no formula.)
    const strong = (t: string) => /[•∙]/.test(t) || /^['`´’]\p{L}{1,2}[,.;:]?$/u.test(t) || (/['’]/.test(t) && /\p{Ll}\p{Lu}/u.test(t) && t.length <= 8);
    const weak = (t: string) => !word(t) && (/\d\p{L}|\p{L}\d/u.test(t) || /\p{Ll}\p{Lu}/u.test(t));
    const g = toks.findIndex((t) => strong(t) || weak(t));
    if (g < 3) return title;
    const rest = toks.slice(g);
    if (!rest.some(strong) || rest.filter(word).length >= 0.5 * rest.length) return title;
    const head = toks.slice(0, g).join(" ").replace(/[\s,;:]+$/, "");
    const last = head.split(" ").pop() || "";
    // Not after an open parenthesis ("Meaning of (ω • ∇)u"), nor on a connector ("... in H2O").
    if (head.split(" ").length < 3 || (head.match(/\(/g) || []).length > (head.match(/\)/g) || []).length
        || !/^\p{L}{2,}[.)]?$/u.test(last) || JOIN_START.has(last.toLowerCase()) || JOIN_END.has(last.toLowerCase())) return title;
    return head;
}

/** Rule 19: a bookmark label that is a file name ("07.0_pp_28_63_Dimensions_
 *  dimensional_analysis_and_similarity", "_Cover"): no space, an underscore. */
export function wvOlFileLabel(t: string): boolean {
    const s = String(t || "").trim();
    return !!s && !/\s/.test(s) && s.includes("_");
}

/** Rule 19: a bookmark label that is an internal anchor, not a title ("s1",
 *  "s3B1", "f2", "datalink4", "flink7", "temp:book:Section1"): one token with a
 *  digit, or of three characters at most, or colon-separated; file names aside.
 *  In small letters: with a capital first it is a title ("COVID-19", "CO2",
 *  "CYP1A2"), unless a publisher's own ("Sec1", "Fig2", "S0022112089000017"). */
export function wvOlIdLabel(t: string): boolean {
    const s = String(t || "").trim();
    if (!s || wvOlFileLabel(s)) return false;
    if (/^\w+:\w+:/.test(s) || /^(?:Sec(?:tion)?|Fig|Tab|Equ?|Bib|Par|CR|Fn)\d+$|^S\d{10,}/.test(s)) return true;
    return /^[a-z][\w.:-]*\d[\w.:-]*$/.test(s) || /^[a-z][a-z0-9]{0,2}$/.test(s);
}

/** Rule 19: a file-name label as words -- its "NN.N_pp_a_b_" prefix and
 *  leading underscores off, underscores to spaces ("Dimensions dimensional
 *  analysis and similarity", "Cover"). */
export function wvOlCleanLabel(t: string): string {
    return String(t || "").trim().replace(/^_+/, "").replace(/^\d{1,3}(?:\.\d+)?_(?:pp_[ivxlcdm\d]+_[ivxlcdm\d]+_)?/i, "").replace(/_+/g, " ").replace(/\s+/g, " ").trim();
}

/** Rule 19: front and back matter a publisher's bookmark may name: Weavero's
 *  headings are never filled into their pages (a book's "Human Kinetics"
 *  under Title page). */
const NO_FILL = /^(?:cover|front ?matter|half ?title( page)?|title( page)?|copyright( page)?|imprint|dedication|epigraph|frontispiece|series( page| list)?|praise( for)?.*|contents|table of contents|brief contents|detailed contents|preface|foreword|prologue|list of (?:figures|tables|abbreviations|symbols|illustrations|contributors)|about the authors?|about this book|back ?matter|end ?matter)$/;
/** Rule 19: a reference list or an index: only appendices and back matter are filled in after it. */
const REFS_RANGE = /^(?:references.*|bibliography|bibliographie|literatur|further reading|reading list|index|subject index|author index|name index)$/;

/** Rules 15, 19: bookmarks that mark PAGES or TEXT BLOCKS, not sections, are
 *  no outline (refkeys K3, 2026-12-15): a scan's one bookmark a page named
 *  after it -- "Page 2", "Page 3", ... (NACA notes) or "jresv38n2p_251",
 *  "jresv38n2p_252", ... (NBS journal scans) -- found as 80 % of them ending
 *  in a number that is their page's index plus one same offset, on half of
 *  the pages or more; or a bookmark on nearly every text block (r4old-41,
 *  a 1920s Survey paper: 1647 on 60 pages), more than 10 a page on average
 *  in a file of 10 pages or more. The words before the number are the same
 *  page word or file name, or nothing: "Figure S1" ... one a page (a
 *  supplement), "Problem 1" ... (a problem set), "Waves, 45" (a Contents'
 *  page numbers copied into the bookmarks) are sections, and a poster's 7
 *  bookmarks on its one page too (review of the K3 rounds, 2026-12-15).
 *  `pageOf(it)`: a bookmark's page index, or null. */
const PAGE_WORDS = /^(?:page|pages|p|pp|pg|pag|pagina|página|seite|folio|fol|blatt)$/;
/** A bookmark as wvOlPageMarkBookmarks reads it: its title, and where it points (the caller's `pageOf`). */
export interface WvOlMarkItem { title?: string | null; target?: { position?: { pageIndex?: unknown } | null } | null; ref?: unknown; }
export function wvOlPageMarkBookmarks(flat: WvOlMarkItem[], pageCount: number, pageOf: (it: WvOlMarkItem) => number | null): boolean {
    if (!Array.isArray(flat) || pageCount <= 0 || flat.length < 3) return false;
    if (pageCount >= 10 && flat.length > 10 * pageCount) return true;
    if (flat.length < 0.5 * pageCount) return false;
    const offs = new Map<string, number>();
    for (const it of flat) {
        const t = String((it && it.title) || "").trim();
        const m = /(\d{1,5})\D{0,3}$/.exec(t);
        const p = pageOf(it);
        if (!m || p == null) continue;
        const stem = t.slice(0, m.index).replace(/[\s_.:,-]+$/, "").trim().toLowerCase();
        if (stem && !PAGE_WORDS.test(stem) && !(/^\S+$/.test(stem) && /\d/.test(stem))) continue;
        const o = stem + "|" + (Number(m[1]) - p);
        offs.set(o, (offs.get(o) || 0) + 1);
    }
    let best = 0;
    for (const n of offs.values()) best = Math.max(best, n);
    return best >= 0.8 * flat.length;
}

/** Rule 19: the PDF's own bookmarks are GOOD -- usable (not all one label,
 *  web links aside, at least two with a page; no page or block marks), in
 *  page order (90 % of neighbouring pairs), and covering the document: from
 *  its first fifth to half of its pages or more (MJT 2026-11-24, outline2.13). */
export function wvOlGoodBookmarks(items: any[], pageCount: number, pageOfRef?: (i: number) => number | null): boolean {
    if (!Array.isArray(items) || !items.length || !items.every((it: any) => it && it.source === "native") || pageCount <= 0) return false;
    const flat: any[] = [];
    const w = (l: any[]) => { for (const it of l || []) { if (it && typeof it.title === "string") { flat.push(it); w(it.children); } } };
    w(items);
    if (flat.length > 1 && flat.every((it) => wvOlNorm(it.title) === wvOlNorm(flat[0].title))) return false;
    // Labels that are the PDF's internal anchors ("s1", "d3", "s3B1", "f2":
    // in three papers) are no outline: not good with 20 % of them.
    // A publisher's in capitals too ("SEC1", "T1", "S3B1", "Table1"): only its own words, since a paper on genes has
    // a fifth of its sections named "CYP1A2", "ABCG2" (2026-12-27).
    const anchor = (t: string) => wvOlIdLabel(t) || /^(?:(?:SEC(?:T|TION)?|FIG(?:URE)?|TAB(?:LE)?|TBL|EQU?|BIB|REF|CR|PAR|FN|(?:DATA|F)?LINK)\d[\w.:-]*|(?:[SFTBCDR]\d+)+[A-Z]?)$/i.test(t.trim());
    if (flat.filter((it) => anchor(it.title)).length >= 0.2 * flat.length) return false;
    // A destination's page, else (Zotero 10.0.8 stores none, only the heading
    // block it found) that block's page.
    const pageOf = (it: any): any => {
        const p = it.target && it.target.position && it.target.position.pageIndex;
        if (Number.isInteger(p)) return p;
        return pageOfRef && Array.isArray(it.ref) && Number.isInteger(it.ref[0]) ? pageOfRef(it.ref[0]) : null;
    };
    if (wvOlPageMarkBookmarks(flat, pageCount, pageOf)) return false;
    const pages = flat.map(pageOf).filter((p) => Number.isInteger(p) && p >= 0 && p < pageCount) as number[];
    if (pages.length < 2) return false;
    let ordered = 0;
    for (let k = 1; k < pages.length; k++) if (pages[k] >= pages[k - 1]) ordered++;
    const lo = Math.min(...pages), hi = Math.max(...pages);
    return ordered >= 0.9 * (pages.length - 1) && lo <= 0.2 * pageCount && hi - lo + 1 >= 0.5 * pageCount;
}

/** A bookmark with those under it. */
interface Mark extends WvOlMarkItem { children?: Mark[] }

/** The bookmark whose place `it` has: its own, else the first one's under it. A bookmark that only groups others ("Part Two", no
 *  destination) was left out, and its chapters went under the last one before it (2026-12-31). Null: none has a place, or it
 *  groups the names of the pages only ("Article Contents" over "p. 23", a supplier's), which says nothing. */
function placedMark(it: Mark, page: (it: Mark) => number | null): Mark | null {
    if (page(it) != null) return it;
    const kids: Mark[] = (it && it.children) || [], names = kids.map((c) => String((c && c.title) || "").replace(/[[\]]/g, "").trim().toLowerCase());
    if (names.every((t) => { const m = /^(\p{L}+)\.?\s*(?:\d+|[ivxlc]+)$/u.exec(t); return t === "unnumbered" || (!!m && PAGE_WORDS.test(m[1])); })) return null;
    // Numbers alone: the pages' where they go up by one, each on the page of the one before or on the next; else chapters'.
    const at = kids.map(page), by1 = (k: number) => Number(names[k]) - Number(names[k - 1]) === 1 && at[k] != null && at[k - 1] != null && [0, 1].includes((at[k] as number) - (at[k - 1] as number));
    if (kids.length > 2 && names.every((t, k) => /^\d+$/.test(t) && (!k || by1(k)))) return null;
    for (const c of kids) { const p = placedMark(c, page); if (p) return p; }
    return null;
}

/** Rule 18: the Contents' kept entries as an outline -- a section whose chapter
 *  was not kept, or is missing from the Contents (its sections numbered from 1
 *  again), goes up one level; a level is never skipped. */
function tocTree(toc: WvOlToc): WvOlNode[] {
    const root: WvOlNode[] = [];
    const parents: WvOlNode[][] = [root];
    let prev = -1, cur: { num: string | null; kept: boolean } | null = null, lastSec = 0, partUp = 0;
    for (const e of toc.entries) {
        const kept = e.landed && !!e.position;
        // Under a Part that was not kept, everything goes up one level.
        if (e.kind === "part") { partUp = kept ? 0 : 1; cur = null; }
        // An unkept chapter-level line repeating the kept chapter's number
        // (OCR's "3. I Constants of Motion" for 3.1) is not a new chapter.
        if (e.chapter && !(!kept && cur && cur.kept && cur.num && e.parts[0] === cur.num)) { cur = { num: e.parts[0] || null, kept }; lastSec = 0; }
        else if (e.kind === "letter") lastSec = 0;
        else if ((e.kind === "num" || e.kind === "roman") && e.parts.length === 1 && e.level > 0) {
            const v = Number(e.parts[0]);
            if (v <= lastSec) cur = { num: null, kept: false };
            lastSec = v;
        }
        if (!kept) continue;
        let level = e.kind === "part" ? e.level : Math.max(0, e.level - partUp);
        if (!e.chapter && level > 0 && e.kind !== "part") {
            // (An unnumbered chapter -- an edited volume's "INTEGRATION OF ...
            // Rolf Isermann" -- takes the sections after it.)
            const orphan = !cur || ((e.kind === "num" || e.kind === "roman") && e.parts.length > 1 ? !(cur.kept && (cur.num === e.parts[0] || cur.num === null)) : !cur.kept);
            if (orphan) level--;
        }
        level = Math.max(0, Math.min(level, prev + 1));
        prev = level;
        const node: WvOlNode = { title: e.title, url: null, position: e.position, href: null, items: [] };
        parents.length = level + 1;
        (parents[level] || root).push(node);
        parents[level + 1] = node.items;
    }
    return root;
}

function finiteRect(r: any): boolean {
    return Array.isArray(r) && r.length >= 4 && r.slice(0, 4).every((v: any) => typeof v === "number" && Number.isFinite(v));
}

/** A block's `anchor.pageRects` as a panel position: the rects on its first
 *  page (a heading running onto the next page is landed and lit on the first). */
export function wvOlPosFromPageRects(pageRects: any, pageCount: number): { pageIndex: number; rects: number[][] } | null {
    if (!Array.isArray(pageRects)) return null;
    let page = -1;
    const rects: number[][] = [];
    for (const pr of pageRects) {
        if (!Array.isArray(pr) || !Number.isInteger(pr[0]) || pr[0] < 0 || pr[0] >= pageCount) continue;
        const r = pr.slice(1, 5);
        if (!finiteRect(r)) continue;
        if (page < 0) page = pr[0];
        if (pr[0] === page) rects.push(r);
    }
    return page < 0 ? null : { pageIndex: page, rects };
}

/** The plain text of a block (its text nodes, in order). */
export function wvOlBlockText(b: any): string {
    const parts: string[] = [];
    const walk = (n: any) => {
        if (!n) return;
        if (typeof n.text === "string") { parts.push(n.text); return; }
        if (Array.isArray(n.content)) for (const c of n.content) walk(c);
    };
    walk(b);
    return parts.join("").replace(/\s+/g, " ").trim();
}

/** Lower case, accents off, letters and digits only, single spaces. */
export function wvOlNorm(s: string): string {
    let t = String(s == null ? "" : s);
    // Plain ASCII, the same result by construction: NFKD changes no ASCII
    // character and leaves no mark, and its letters and digits are a-z0-9 once
    // lower-cased, so the full path's final collapse has nothing left to do.
    if (!/[\u0080-￿]/.test(t)) return t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    try { t = t.normalize("NFKD").replace(/\p{M}+/gu, ""); } catch (_) {}
    t = t.toLowerCase();
    try { t = t.replace(/[^\p{L}\p{N}]+/gu, " "); } catch (_) { t = t.replace(/[^a-z0-9]+/g, " "); }
    return t.replace(/\s+/g, " ").trim();
}

// Unnumbered standard section words, normalized (wvOlNorm): English and the
// languages of the test base (fr, de, es, it, ru, zh, ja, ko).
const SECTION_WORDS = new Set([
    "introduction", "conclusion", "conclusions", "summary", "discussion", "references", "bibliography",
    "acknowledgment", "acknowledgments", "acknowledgement", "acknowledgements", "appendix", "appendices",
    "nomenclature", "abstract", "methods", "materials and methods", "results", "results and discussion",
    "background", "concluding remarks", "summary and conclusions", "conclusions and outlook", "conclusion and outlook",
    "resume", "references bibliographiques", "bibliographie", "remerciements", "annexe", "annexes", "resultats", "methodes",
    "einleitung", "zusammenfassung", "schluss", "schlussfolgerung", "schlussfolgerungen", "fazit", "literatur",
    "literaturverzeichnis", "danksagung", "anhang", "diskussion", "ergebnisse", "methoden",
    "introduccion", "conclusion", "conclusiones", "resumen", "referencias", "bibliografia", "agradecimientos",
    "apendice", "discusion", "resultados", "metodos",
    "introduzione", "conclusione", "conclusioni", "riassunto", "sommario", "ringraziamenti", "appendice",
    "discussione", "risultati", "metodi",
    "введение", "заключение", "литература", "список литературы", "выводы", "аннотация",
    "引言", "前言", "结论", "参考文献", "摘要", "致谢", "讨论", "结果",
    "はじめに", "序論", "結論", "謝辞", "要旨",
    "서론", "결론", "참고문헌", "초록",
]);

const CONNECTORS = new Set(["and", "et", "und", "y", "e", "with", "mit", "avec", "con"]);
/** Rule 20: words that start a heading's second line, or end its first (and articles end it). */
const JOIN_START = new Set(["of", "in", "and", "for", "to", "on", "with", "from", "by", "at", "as", "or", "&", "into", "under", "over", "between", "within", "versus", "vs",
    "de", "du", "des", "et", "en", "au", "aux", "und", "von", "im", "zur", "zum"]);
const JOIN_END = new Set(["a", "an", "the", "la", "le", "les", "der", "die", "das", "ein", "eine"]);
/** Entries that are only a connector ("or" @18, "and" @38 in one book: OCR fragments). */
const CONNECTOR_ONLY = /^(?:or|and|of|the|in|on|for|to|a|an|with|by|at|as|et|ou|und|oder|de|la|le|les|du|des)$/;
const ROMAN = /^[ivxlcdm]+$/i;

/** Rule 5: "part" / "Fart" before a Roman numeral reads "Part". And a
 *  section number the text layer glued to its title ("1.2.2.1Tunica intima",
 *  "2.1Fluid-structure ...", a thesis' Word export) gets its space back; an
 *  OCR's doubled period after one ("1.2.. Vérification", an old French scan)
 *  is one period. Only a number with a dot and a capitalised word of three
 *  letters or more: "3D", "2.5Ga", "1.2kV" stay as they are (refkeys K3,
 *  2026-12-15: 25 headings of one thesis, 7 of an old paper). */
export function wvOlFixOcr(title: string): string {
    return String(title)
        .replace(/^(\s*)[pf]art(\s+)([ivxlcdm]+)(?=$|[^a-z])/i, (_m, a, sp, r) => a + "Part" + sp + String(r).toUpperCase())
        .replace(/^(\s*\d+(?:\.\d+)+\.?)(?=\p{Lu}\p{Ll}{2,})/u, "$1 ")
        .replace(/^(\s*\d+(?:\.\d+)*)\.\.(?=\s)/, "$1.");
}

/** The outline number a title starts with ("2.1", "IV", "A"), as its parts; [] without one. */
export function wvOlNumbering(title: string): string[] {
    const m = /^\s*((?:\d+|[A-Za-z]+)(?:[.-](?:\d+|[A-Za-z]+))*)(?=\s|[.)\-:]|$)/.exec(String(title || ""));
    if (!m) return [];
    // The article: "A small drop falls", "a heated plate" ("A. small drops" and "A Thin films" keep their label).
    if (/^\s*[aA]\s+\p{Ll}/u.test(title)) return [];
    const parts = m[1].split(/[.-]/);
    for (const p of parts) {
        if (/^\d+$/.test(p)) continue;
        if (/^[A-Za-z]$/.test(p)) continue;
        if (ROMAN.test(p) && p.length <= 4) continue;
        return [];
    }
    return parts;
}

/** Whether two outlines are the same as the panel shows them: titles (spaces
 *  collapsed), nesting, places (page and boxes) and links. Weavero's extracted
 *  outline equal to Zotero's is shown as Zotero's (MJT 2026-11-24: "amber =
 *  Weavero changed something, grey = Zotero's as is"). */
export function wvOlSameTree(a: WvOlNode[], b: WvOlNode[]): boolean {
    const key = (t: WvOlNode[]): any[] => (t || []).map((n) => [String(n.title == null ? "" : n.title).replace(/\s+/g, " ").trim(),
        n.url || null, n.position ? [n.position.pageIndex, n.position.rects] : null, key(n.items)]);
    try { return JSON.stringify(key(a)) === JSON.stringify(key(b)); } catch (_) { return false; }
}

/** Part / Chapter (top level) or Section (by its number) + a numeral. */
function partChapter(title: string): { kind: "part" | "section"; depth: number } | null {
    const m = new RegExp("^\\s*(part|chapter|chap\\.|section)\\s+([ivxlcdm]+|\\d+(?:\\.\\d+)*|" + NUM_WORDS.join("|") + ")(?=$|[^a-z0-9])", "i").exec(String(title || ""));
    if (!m) return null;
    if (!/^[ivxlcdm\d]/i.test(m[2]) && /^section$/i.test(m[1])) return null;
    if (/^section$/i.test(m[1])) return { kind: "section", depth: m[2].split(".").length - 1 };
    return { kind: "part", depth: 0 };
}

/** Whether a title, numbering aside, is a standard section word. */
export function wvOlIsSectionWord(title: string): boolean {
    // The numbering stripped is a stricter form of wvOlNumbering's: digits, one letter, or a Roman
    // numeral of up to four letters (2026-11-29: only digits and ONE letter went, so "IV. Conclusions"
    // was no section word while wvOlNumbering read "IV"). A numeral of two letters or more counts only
    // when written the standard way and below XL ("MIX", "DIV" are words, never a section's number),
    // and only in upper case unless the whole title is lower case: "ii. Results", "Iv. Methods" are
    // sub-labels, which rule 11 would otherwise force to level 0 (review of olroman, 2026-11-29).
    const s = String(title || "");
    const m = /^\s*((?:\d+|[IVXLCDMivxlcdm]{2,4}|[A-Za-z])(?:[.-](?:\d+|[IVXLCDMivxlcdm]{2,4}|[A-Za-z]))*)[.)\s:-]+/.exec(s);
    const label = !!m && m[1].split(/[.-]/).every((p) => {
        if (p.length < 2 || /^\d+$/.test(p)) return true;
        if (p !== p.toUpperCase() && s !== s.toLowerCase()) return false;
        const v = romanValue(p.toUpperCase());
        return v > 0 && v < 40;
    });
    return SECTION_WORDS.has(wvOlNorm(m && label ? s.slice(m[0].length) : s));
}

/** The fingerprint of the extraction code (as cited-by.ts fingerprints its
 *  matcher): this module's functions and word list. An edited outline keeps it
 *  with its base (bookmarks.ts _wvOutlineEnsureCurated), so a later extraction
 *  by other code can be told apart from the one the user started from. */
/** One part of the fingerprint: a function's or a pattern's source, a word
 *  list's words, a table's contents, a number. */
function fpPart(x: unknown): string {
    if (x instanceof Set) return [...x].join(",");
    if (x instanceof Map) return JSON.stringify([...x]);
    if (Array.isArray(x)) return x.join(",");
    if (typeof x === "function" || x instanceof RegExp) return x.toString();
    if (typeof x === "string" || typeof x === "number" || typeof x === "boolean") return String(x);
    return JSON.stringify(x) || "";
}
// Every function and constant wvOutlineBuild uses, directly or through another
// helper: test/unit/outline-fp.unit.ts reads this module's source and fails
// when one is missing (MATH_LABEL, finiteRect, ROMAN, wvOlCapsTitle and the two
// DRIFT_MIN_* were, until 2026-12-20). Caches are no rule (OCR_FOLDED).
let buildFp = "";
export function wvOutlineBuildFp(): string {
    if (buildFp) return buildFp;
    const src = [wvOutlineBuild, wvOlFixOcr, wvOlNumbering, wvOlIsSectionWord, wvOlNorm, wvOlBlockText, wvOlPosFromPageRects, partChapter,
        romanValue, toRoman, wvOlAlike, OWN_NUMBER, wvOlNumberOf, wvOlTitleAlike, wvTocLate, wvTocAfter, wvTocOwnNumber, wvTocResumes, wvTocAround, wvTocMissed, ENTRY_START, wvTocKind, wvTocBeside, wvTocWrapped, PAGE_AT_END, wvOlOwnSection, caseOfText, labelTok, isSentence, isCitation, VERBS_EN, VERBS_FR, VERBS_DE, wvRefListIsTitle, wvOlLead, wvOlRunIns, wvOlRunningHeaders, wvOlCharBoxes, wvOlLostSpaces, glyphGaps, wvOlRefListStart, wvOlRefListStartOf, KERN_PAIRS,
        wvOlItems, wvOlContents, tocNeedle, placedMark, tocTree, TOC_TITLES, TOC_END, TOC_LABEL, BOOK_BACK,
        wvOlGoodBookmarks, wvOlPageMarkBookmarks, PAGE_WORDS, wvOlFileLabel, wvOlCleanLabel, wvOlIdLabel, NO_FILL, REFS_RANGE, CONNECTOR_ONLY, JOIN_START, JOIN_END,
        wvOlSpaceGaps, wvOlCloseSpaces, wvOlOcrWords, OCR_SHORT, OCR_LOOK, wvOlCutGarble, SHORT_WORDS,
        wvOlSectionLabel, runInStopEnv, wvOlRunInChain, APPENDIX_RUNIN, CREDIT_ROLE, PUBLISHER_BADGE, wvOlGlyphWidths,
        SECTION_WORDS, CONNECTORS, NUM_WORDS, RUNIN_STOP, BACK_MATTER, AUTHOR_DECL,
        MATH_LABEL, finiteRect, ROMAN, wvOlCapsTitle, DRIFT_MIN_HIT, DRIFT_MIN_SHARE, wvOutlineURL]
        .map(fpPart).join("|");
    let h = 2166136261;
    for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return (buildFp = "ob:" + h.toString(36) + ":" + src.length.toString(36));
}

/** "caps" when >= 90 % of a text's letters are capitals, "mixed" otherwise, "" without letters. */
function caseOfText(t: string): string {
    const letters = String(t || "").replace(/[^\p{L}]/gu, "");
    if (!letters) return "";
    let up = 0;
    for (const ch of letters) if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) up++;
    return up / letters.length >= 0.9 ? "caps" : "mixed";
}

/** A Roman or letter label at a title's start ("IV. ", "A) ", OCR's "Vl. "), or
 *  a capital glued to its first word ("C.Average..."); the text after it. */
function labelTok(t: string): { raw: string; rest: string; glued: boolean } | null {
    let m = /^\s*([A-Za-z|]{1,7})\s*[.)]\s+(?=\S)/.exec(t);
    if (m) return { raw: m[1], rest: t.slice(m[0].length), glued: false };
    m = /^\s*([A-Z])\.(?=\p{Lu}\p{Ll})/u.exec(t);
    if (m) return { raw: m[1], rest: t.slice(m[0].length), glued: true };
    return null;
}

/** Rule 12: a body sentence (never a section word). */
function isSentence(t: string): boolean {
    const s = String(t || "").trim();
    if (!/[.:;,]$/.test(s)) return false;
    if (/^\d+[.,]\d+\p{Ll}/u.test(s)) return true;
    if ( /(?:\.\s*){3}$|\u2026$/.test(s) || wvOlIsSectionWord(s)) return false;
    if (/\p{L}{22,}/u.test(s)) return true;
    const words = s.split(/\s+/).filter((w) => /\p{L}/u.test(w));
    // A period after a short phrase is a heading's ("Le traitement primaire.").
    if (words.length < (/\.$/.test(s) ? 5 : 3) || !/^\p{Lu}/u.test(words[0])) return false;
    const after = words.slice(1);
    if (!(after.filter((w) => /^\p{Ll}/u.test(w)).length / after.length >= 0.75 && after.filter((w) => /^\p{Ll}{4,}/u.test(w)).length >= 2)) return false;
    // Before a colon: a sentence only with a verb in it; a noun phrase there
    // is a heading ("Mise en oeuvre de la methodologie :").
    if (/:$/.test(s)) return /\s:$/.test(s) ? VERBS_FR.test(s) || VERBS_DE.test(s) : VERBS_EN.test(s) || VERBS_DE.test(s);
    return true;
}

/** Rule 12: finite-verb cues of a sentence introducing what follows (English,
 *  French -- a space before the colon --, German). */
const VERBS_EN = /\b(?:is|are|was|were|be|been|has|have|had|do|does|did|can|could|may|might|must|shall|should|will|would|exists?|shows?|shown|includes?|follows?|following|gives?|given|see|cite[ds]?|there|reads?|becomes?|obtain(?:s|ed)?)\b/i;
const VERBS_FR = /(?:^|[\s'\u2019(])(?:est|sont|a|ont|\u00e9t\u00e9|\u00e9tait|\u00e9taient|sera|seront|peut|peuvent|doit|doivent|faut|permet|permettent|permis|indique|indiquent|suivants?|suivantes?|voici|comprend|comprennent|comporte|comportent|cit\u00e9e?s?|citer|comparons|notons|rappelons|consid\u00e9rons|supposons|posons|voyons|r\u00e9sumons|examinons|calculons|d\u00e9finissons)(?=$|[\s,.;:!?)])/iu;
const VERBS_DE = /\b(?:ist|sind|war|waren|hat|haben|wird|werden|kann|k\u00f6nnen|folgt|folgende[nr]?|gilt|sei)\b/iu;

/** Rule 13: a reference-list entry's shape -- initials with a comma, a year, and
 *  two more numbers (volume, page). */
function isCitation(t: string): boolean {
    const s = String(t || "");
    const year = /(?:^|[^\d])(1[5-9]\d\d|20\d\d)(?![\d])/.exec(s);
    if (!year) return false;
    const initials = /\p{Lu}\.(?:\s?\p{Lu}\.)*\s*,|,\s*\p{Lu}\.(?:\s?\p{Lu}\.)*|\bet al\b/u.test(s);
    const nums = (s.replace(year[1], " ").match(/(?:^|[^\d.])\d{1,4}(?![\d.]\d)/g) || []).length;
    return initials && nums >= 2;
}

interface Entry {
    title: string;
    ref: number | null;
    target: any;
    url: string | null;
    depth: number;
    restored: boolean;
    drop: boolean;
    page: number | null;
    level: number;
    /** The index of the entry Zotero nested this one under; null at the top. */
    parent: number | null;
    /** The same parent as an entry (indexes move when an entry is restored). */
    parentE: Entry | null;
    /** Rule 7: one level up from where Zotero put it. */
    up: boolean;
    /** Rule 14: a run-in heading; rule 2.15: a numbered one (it can parent later run-ins). */
    runIn?: boolean;
    runInNum?: boolean;
}

/** Weavero's extracted outline: `catOutline` (catalog.outline as stored),
 *  `blocks` (every top-level block summarized, index-aligned or with `i`),
 *  `pages` (catalog.pages), `meta` (the parent item's title and creators);
 *  `notes` collects what a rule kept on one signal alone (debug output). */
export function wvOutlineBuild(catOutline: any[], blocks: WvOlBlock[], pages: any[], meta: WvOlMeta, notes?: string[], listStart?: () => WvOlRefStart | null): WvOlNode[] {
    const note = (m: string) => { try { if (notes) notes.push(m); } catch (_) {} };
    const items: any[] = Array.isArray(catOutline) ? catOutline : [];
    const pageCount = Array.isArray(pages) ? pages.length : 0;
    const byIdx = new Map<number, WvOlBlock>();
    for (const b of blocks || []) if (b && Number.isInteger(b.i)) byIdx.set(b.i, b);
    const pageOfBlock = (i: number | null): number | null => {
        const b = i == null ? null : byIdx.get(i);
        const pr = b && Array.isArray(b.pageRects) && b.pageRects[0];
        return pr && Number.isInteger(pr[0]) ? pr[0] : null;
    };

    // The base: Zotero's generated outline, flattened in document order with
    // its depths; else (the PDF's own outline, or none) the heading blocks.
    const entries: Entry[] = [];
    const own = items.length > 0 && items.every((it: any) => it && it.source === "native");
    const mk = (title: string, ref: number | null, target: any, url: string | null, depth: number, restored: boolean): Entry => {
        const page = ref != null ? pageOfBlock(ref)
            : (target && target.position && Number.isInteger(target.position.pageIndex) ? target.position.pageIndex : null);
        return { title: String(title || ""), ref, target, url, depth, restored, drop: false, page, level: 0, parent: null, parentE: null, up: false };
    };
    if (items.length && !own) {
        const walk = (list: any[], depth: number, parent: Entry | null) => {
            for (const it of list || []) {
                if (!it || typeof it.title !== "string") continue;
                const ref = Array.isArray(it.ref) && Number.isInteger(it.ref[0]) ? it.ref[0] : null;
                const url = it.target ? wvOutlineURL(it.target.url) : null;
                const e = mk(it.title, ref, it.target || null, url, depth, false);
                (e as any)._p = parent;
                entries.push(e);
                walk(it.children, depth + 1, e);
            }
        };
        walk(items, 0, null);
        // Rule 3: heading blocks Zotero's generator dropped, back in document order.
        const used = new Set<number>(entries.filter((e) => e.ref != null).map((e) => e.ref as number));
        for (const b of blocks || []) {
            if (!b || b.type !== "heading" || used.has(b.i)) continue;
            const t = wvOlFixOcr(b.text);
            const pcb = partChapter(t);
            if (!pcb && !wvOlIsSectionWord(t)) continue;
            const at = entries.findIndex((e) => e.ref != null && (e.ref as number) > b.i);
            // "CHAPTER FOUR" alone, its title the next heading on the page:
            // one entry, as Zotero's own "CHAPTER ONE THE PEN CLUB ..." reads.
            let text = b.text;
            const nb = byIdx.get(b.i + 1);
            if (pcb && pcb.kind === "part" && new RegExp("^\\s*\\S+\\s+\\S+\\s*[.:]?\\s*$").test(t) && nb && nb.type === "heading"
                && !used.has(nb.i) && pageOfBlock(nb.i) === pageOfBlock(b.i) && !partChapter(nb.text)) {
                text = b.text + " " + nb.text;
                // The title is this entry's: a section word ("INTRODUCTION") came back a second time below.
                used.add(nb.i);
            }
            const e = mk(text, b.i, null, null, 0, true);
            if (at < 0) entries.push(e); else entries.splice(at, 0, e);
        }
    }
    else {
        for (const b of blocks || []) if (b && b.type === "heading") entries.push(mk(b.text, b.i, null, null, 0, false));
    }
    // The PDF's own bookmarks (rules 14, 15): usable when not all labelled
    // alike; a single top entry that is the paper's title is its wrapper.
    const ownFlat: Array<{ it: any; depth: number }> = [];
    if (own) { const w = (l: any[], d: number) => { for (const it of l || []) { if (it && typeof it.title === "string") { ownFlat.push({ it, depth: d }); w(it.children, d + 1); } } }; w(items, 0); }
    // Page or block marks are no bookmarks to use (wvOlPageMarkBookmarks, refkeys K3).
    const ownPageOf = (it: WvOlMarkItem): number | null => {
        const p = it && it.target && it.target.position && it.target.position.pageIndex;
        return typeof p === "number" && Number.isInteger(p) ? p : (it && Array.isArray(it.ref) && Number.isInteger(it.ref[0]) ? pageOfBlock(it.ref[0]) : null);
    };
    const ownUsable = ownFlat.length > 0 && !(ownFlat.length > 1 && ownFlat.every((x) => wvOlNorm(x.it.title) === wvOlNorm(ownFlat[0].it.title)))
        && !wvOlPageMarkBookmarks(ownFlat.map((x) => x.it), pageCount, ownPageOf);
    if (own && ownFlat.length && !ownUsable && wvOlPageMarkBookmarks(ownFlat.map((x) => x.it), pageCount, ownPageOf)) note("bookmarks: " + ownFlat.length + " page or block marks, not used");
    const sameTitle = (a: string, b: string) => { const x = wvOlNorm(a), y = wvOlNorm(b); return !!x && !!y && (x === y || (x.length >= 12 && y.startsWith(x)) || (y.length >= 12 && x.startsWith(y))); };
    const wrapper = own && ownUsable && items.length === 1 && Array.isArray(items[0].children) && items[0].children.length
        && ((meta && meta.title && sameTitle(items[0].title, meta.title)) || entries.some((e) => e.page === 0 && sameTitle(e.title, items[0].title)))
        ? items[0] : null;

    for (const e of entries) e.title = wvOlFixOcr(e.title.replace(/\s+/g, " ").trim());

    // Rule 21 (outline2.14): spaces inside words closed, against the words of
    // the document's own paragraphs; the gaps of the heading's own spaces when
    // its title is still its text.
    let vocab: Map<string, number> | null = null;
    const vocabOf = (): Map<string, number> => {
        if (vocab) return vocab;
        const v = new Map<string, number>();
        for (const b of blocks || []) {
            if (!b || b.type === "heading") continue;
            for (const m of String(b.text || "").toLowerCase().matchAll(/\p{L}{3,}/gu)) v.set(m[0], (v.get(m[0]) || 0) + 1);
        }
        return (vocab = v);
    };
    for (const e of entries) {
        const b = e.ref == null ? null : byIdx.get(e.ref);
        if (!b || !/(?:^|\s)\p{L}{1,2}(?:\s|$)/u.test(e.title)) continue;
        // (wvOlFixOcr's one space after a glued number has no gap of its own:
        // the others keep theirs; review of the K3 rounds.)
        const bt = String(b.text || "").replace(/\s+/g, " ").trim();
        const gaps = !b.spaceGaps || wvOlFixOcr(bt) !== e.title ? null
            : (e.title.split(" ").length === bt.split(" ").length + 1 ? [null as number | null].concat(b.spaceGaps) : b.spaceGaps);
        const t = wvOlCloseSpaces(e.title, gaps, vocabOf());
        if (t !== e.title) { note("closed spaces: " + e.title + " -> " + t); e.title = t; }
    }

    // Rule 20: a heading line that goes on with the previous one (outline2.13,
    // MJT 2026-11-24, a book's "Finding Caffeine" / "in Our Diets") is joined
    // to it: the next block on the same page, just below it, the same line
    // height, unlabeled, and starting in lower case or with a connector -- or
    // the line before ending with one ("... BY DEPOSITION OF" / "DROPLETS ON A
    // SURFACE").
    const boxOf = (e: Entry): number[] | null => {
        const b = e.ref == null ? null : byIdx.get(e.ref);
        const pr = b && b.type === "heading" && Array.isArray(b.pageRects) && b.pageRects[0];
        return pr && Number.isInteger(pr[0]) && finiteRect(pr.slice(1)) ? pr : null;
    };
    // `a` is the entry, `up` the line just above: the same, or the last line already joined to `a`.
    let head: Entry | null = null;
    for (let k = 1; k < entries.length; k++) {
        const up = entries[k - 1], c = entries[k];
        const a: Entry = up.drop && head ? head : up;
        if (!up.drop) head = null;
        if (a.drop || c.drop || up.ref == null || c.ref !== up.ref + 1) continue;
        const pa = boxOf(up), pc = boxOf(c);
        if (!pa || !pc || pa[0] !== pc[0]) continue;
        const ha = pa[4] - pa[2], hc = pc[4] - pc[2];
        if (!(ha > 0 && hc > 0 && Math.abs(ha - hc) <= 0.15 * Math.max(ha, hc) && pc[4] <= pa[2] + 0.2 * ha && pa[2] - pc[4] <= 1.2 * ha)) continue;
        if (partChapter(c.title) || wvOlNumbering(c.title).length || labelTok(c.title) || /[.:;!?]$/.test(a.title) || isSentence(a.title + " " + c.title)) continue;
        // A credit line under a heading is no part of it ("6.1 Cloques
        // mouillées" / "réalisé avec Sébastien Réau et Benoît Roman").
        if (/^(?:r[ée]alis[ée]e?s?|en collaboration|in collaboration|joint work|work done)(?![\p{L}])/iu.test(c.title)) continue;
        const first = (c.title.split(/\s+/)[0] || ""), last = (a.title.split(/\s+/).pop() || "");
        if (!(/^\p{Ll}/u.test(first) || /,$/.test(a.title) || JOIN_START.has(first.toLowerCase()) || JOIN_START.has(last.toLowerCase()) || JOIN_END.has(last.toLowerCase()))) continue;
        a.title = a.title + " " + c.title;
        (a as any).joinRefs = ((a as any).joinRefs || []).concat([c.ref]);
        c.drop = true;
        head = a;
        (c as any).joined = true;
        note("joined heading lines: " + a.title);
    }

    // Rule 21: a garbled formula at a title's end cut off (block-derived titles).
    for (const e of entries) {
        if (e.ref == null || e.drop) continue;
        const t = wvOlCutGarble(e.title);
        if (t !== e.title) { note("cut garbled math: " + e.title + " -> " + t); e.title = t; }
    }

    // Running headers: the same text near the top or bottom of many pages;
    // and (outline2.13, a book's "0. Introduction" at the top of pages 28
    // and 30) a heading whose very text stands in the top or bottom 10 % of
    // two pages or more.
    const running = wvOlRunningHeaders(blocks, pages);
    const banded = new Map<string, Map<number, number>>();
    const inBand8 = (b: WvOlBlock): boolean => {
        const pr = Array.isArray(b.pageRects) && b.pageRects[0];
        const vr = pr && pages[pr[0]] && pages[pr[0]].viewRect;
        if (!pr || !finiteRect(vr) || !finiteRect(pr.slice(1))) return false;
        const h = vr[3] - vr[1];
        return h > 0 && (pr[2] >= vr[3] - 0.1 * h || pr[4] <= vr[1] + 0.1 * h);
    };
    const bandH = (b: WvOlBlock): number => { const pr = (b.pageRects as any[])[0]; return pr[4] - pr[2]; };
    for (const b of blocks || []) {
        if (!b || !inBand8(b)) continue;
        // (Keyed as its heading's title reads too: "2.1Fluid-structure ..." is
        // spaced by wvOlFixOcr; review of the K3 rounds.)
        for (const k of new Set([wvOlNorm(b.text), wvOlNorm(wvOlFixOcr(String(b.text || "").replace(/\s+/g, " ").trim()))])) {
            if (k) (banded.get(k) || (banded.set(k, new Map()).get(k) as Map<number, number>)).set((b.pageRects as any[])[0][0], bandH(b));
        }
    }
    // Repeated within two pages (a running header runs on; a chapter's own
    // "BIBLIOGRAPHICAL NOTES" recurs chapters apart), and not taller than the
    // repeats (a chapter's title at its page top, its running header after it).
    const bandRepeat = (e: Entry): boolean => {
        const b = e.ref == null ? null : byIdx.get(e.ref);
        if (!b || !inBand8(b)) return false;
        const s = banded.get(wvOlNorm(e.title));
        const p = (b.pageRects as any[])[0][0], h = bandH(b);
        if (!s) return false;
        for (const [q, hq] of s) if (q !== p && Math.abs(q - p) <= 2 && h <= 1.2 * hq) return true;
        return false;
    };

    // Rule 1: bylines (the item's creators), first two pages only.
    const names = new Set<string>(), lasts = new Set<string>();
    for (const c of (meta && meta.creators) || []) {
        for (const t of wvOlNorm(c.lastName || c.name || "").split(" ")) if (t.length > 1) { names.add(t); lasts.add(t); }
        for (const t of wvOlNorm(c.firstName || "").split(" ")) if (t.length > 1) names.add(t);
    }
    const isByline = (e: Entry) => {
        if (!lasts.size || e.page == null || e.page > 1) return false;
        const toks = wvOlNorm(e.title).split(" ").filter((t) => t.length > 1 && !CONNECTORS.has(t));
        return toks.length > 0 && toks.some((t) => lasts.has(t)) && toks.every((t) => names.has(t));
    };
    // Rule 2: the title's lines, first two pages only.
    const titleToks = new Set<string>(wvOlNorm((meta && meta.title) || "").split(" ").filter(Boolean));
    const isTitle = new Set<Entry>();
    const ownSection = (e: Entry) => wvOlOwnSection(e.title, (meta && meta.title) || "",
        (e.page || 0) <= 1 && !entries.slice(0, entries.indexOf(e)).some((o) => /^\s*(?:\d|[IVX]+\.)/.test(o.title) || wvOlIsSectionWord(o.title)), wvOlNorm);
    if (titleToks.size) {
        for (const e of entries) {
            if (e.page == null || e.page > 1 || ownSection(e)) continue;
            const h = wvOlNorm(e.title).split(" ").filter(Boolean);
            if (h.length >= 3 && h.filter((t) => titleToks.has(t)).length / h.length >= 0.8) isTitle.add(e);
        }
        for (let k = 0; k < entries.length; k++) {
            const e = entries[k];
            if (isTitle.has(e) || e.page == null || e.page > 1 || e.ref == null || wvOlIsSectionWord(e.title) || ownSection(e)) continue;
            const h = wvOlNorm(e.title).split(" ").filter(Boolean);
            if (!h.length || !h.every((t) => titleToks.has(t))) continue;
            const near = entries.some((o) => isTitle.has(o) && o.ref != null && Math.abs((o.ref as number) - (e.ref as number)) <= 2);
            if (near) isTitle.add(e);
        }
    }
    const labeled = (t: string) => !!(partChapter(t) || wvOlNumbering(t).length || labelTok(t));
    let afterRefs = false;
    for (const e of entries) {
        const letters = e.title.replace(/[^\p{L}\p{N}]/gu, "");
        if ((e as any).joined) e.drop = true;                                 // rule 20
        else if (letters.length <= 1 || CONNECTOR_ONLY.test(wvOlNorm(e.title)) || /^\p{Ll}{2}$/u.test(letters)) e.drop = true;   // rule 4 (and a lone connector, OCR's "kk")
        else if (MATH_LABEL.test(e.title)) e.drop = true;                     // rule 4b
        else if (bandRepeat(e)) e.drop = true;                                 // a chapter's running header
        else if (isByline(e) || isTitle.has(e)) e.drop = true;                // rules 1, 2
        else if (wrapper && e.page === 0 && sameTitle(e.title, wrapper.title)) e.drop = true;
        else if (PUBLISHER_BADGE.test(e.title)) e.drop = true;
        else if (running.has(wvOlNorm(e.title).replace(/\d+/g, "").trim())) e.drop = true;
        else if (isSentence(e.title) && (!labeled(e.title) || /^\d+[.,]\d+\p{Ll}/u.test(e.title))) e.drop = true;   // rule 12
        else if (isCitation(e.title) && !wvOlIsSectionWord(e.title) && !partChapter(e.title)) e.drop = true;          // rule 13
        else if (afterRefs && !labeled(e.title) && !wvOlIsSectionWord(e.title) && /(?:^|[^\d])(1[5-9]\d\d|20\d\d)(?!\d)/.test(e.title)
            && /\p{Lu}\.|\bet al\b|\bpp?\.\s*\d|\d+\s*[-\u2013]\s*\d+|\d+\s*,\s*\d+/u.test(e.title)) e.drop = true;
        // The references region: from a references heading to the next labeled
        // heading or section word (a book's chapters each have their own).
        if (!e.drop) afterRefs = wvRefListIsTitle(e.title) || (afterRefs && !labeled(e.title) && !wvOlIsSectionWord(e.title));
    }
    for (let k = 0; k < entries.length; k++) {
        const p = (entries[k] as any)._p as Entry | null;
        entries[k].parent = p ? entries.indexOf(p) : null;
        entries[k].parentE = p || null;
        delete (entries[k] as any)._p;
    }
    // Rule 8: no place in the document (no heading, no destination): a web
    // link, or a parent of nothing but such entries.
    const hasPlace = (e: Entry) => e.ref != null || !!(e.target && e.target.position && Number.isInteger(e.target.position.pageIndex));
    for (let k = entries.length - 1; k >= 0; k--) {
        const e = entries[k];
        if (hasPlace(e) || e.drop) continue;
        const kids = entries.filter((c) => c.parent === k);
        if (!kids.length ? !!e.url || !e.ref : kids.every((c) => c.drop)) e.drop = true;
    }
    // Rule 7: size and case, against the parent Zotero gave it.
    const height = (e: Entry): number => {
        const b = e.ref == null ? null : byIdx.get(e.ref);
        const pr = b && Array.isArray(b.pageRects) && b.pageRects[0];
        return pr && finiteRect(pr.slice(1)) ? pr[4] - pr[2] : 0;
    };
    // A smaller font where the line boxes are alike: the letters both headings
    // set (three or more) are narrower in the child, by their median ratio.
    // PLOS sets "Materials and methods" and "Parasite culture" in boxes 10.2
    // high, the second's "a" 4.9 wide against 6.1 (xloop 2026-12-13).
    const smaller = (c: Entry, p: Entry): boolean => {
        const bc = c.ref == null ? null : byIdx.get(c.ref), bp = p.ref == null ? null : byIdx.get(p.ref);
        const gc = bc && bc.glyphs, gp = bp && bp.glyphs;
        if (!gc || !gp) return false;
        const r = Object.keys(gc).filter((k) => gp[k] > 0).map((k) => gc[k] / gp[k]).sort((x, y) => x - y);
        return r.length >= 3 && r[r.length >> 1] < 0.9;
    };
    const caseOf = caseOfText;
    // Unlabeled: no numbering, and no label-like start either -- a number run
    // into the first word ("4.1.Qualitative Description"), a section sign, a
    // bracketed label ("(a)", "(1.1)"), a digit, "1B.4", a bullet.
    const plain = (t: string) => !partChapter(t) && !wvOlNumbering(t).length
        && !/^\s*(?:(?:\d+(?:\.\d+)*|[A-Z]|[IVXLC]+)\.(?=\p{L})|[\u00a7\u2022\u00b7\u25aa\u25a0\-\u2013*]|\(\s*[0-9A-Za-z.]{1,6}\s*\)|\d|[A-Za-z0-9]{1,3}\.\d)/u.test(t);
    for (let k = 0; k < entries.length; k++) {
        const p = entries[k];
        if (p.drop || !plain(p.title)) continue;
        const kids = entries.filter((c) => c.parent === k && !c.drop);
        if (!kids.length) continue;
        const hp = height(p), cp = caseOf(p.title);
        const all = hp > 0 && !!cp && kids.every((c) => {
            const hc = height(c);
            return plain(c.title) && hc > 0 && hc >= hp * 0.95 && caseOf(c.title) === cp && !smaller(c, p);
        });
        if (all) for (const c of kids) c.up = true;
    }

    // Rule 9: OCR's "1." for the first Roman section, the entry just before
    // "II." (outline2.14, a scan's "1. Introduction" / "II. Experimental
    // Procedures"), read "I." when no "I." exists.
    {
        const k2 = entries.findIndex((e) => !e.drop && /^\s*II\.\s/.test(e.title));
        if (k2 > 0 && !entries.some((e) => !e.drop && /^\s*I\.\s/.test(e.title))) {
            let k = k2 - 1;
            while (k >= 0 && entries[k].drop) k--;
            if (k >= 0 && /^\s*[1l|]\.\s+\p{Lu}/u.test(entries[k].title)) {
                note("Roman I read for OCR's 1: " + entries[k].title);
                entries[k].title = entries[k].title.replace(/^(\s*)[1l|]\./, "$1I.");
            }
        }
    }
    // Rule 9: Roman sections and their lettered subsections, in sequence.
    const seq = new Map<Entry, { kind: "roman" | "upper" | "lower"; level: number }>();
    let romanLast = 0, letterLast = 0, lowerLast = 0, romans = 0;
    const repairs: Array<[Entry, string]> = [];
    for (const e of entries) {
        if (e.drop) continue;
        const tok = labelTok(e.title);
        // A numbered entry: the lower-case letters under it start again.
        if (!tok) { if (/^\s*\d+(?:\.\d+)*\.?\s/.test(e.title)) lowerLast = 0; continue; }
        const raw = tok.raw;
        // One label lost before it (III not found, then IV; A., then C.) is stepped over, for a label written
        // the standard way that is not the next letter of the lettered run ("V." after "U.").
        const letterOf = /^[A-Z]$/.test(raw) ? raw.charCodeAt(0) - 64 : 0;
        const skip = !tok.glued && romanLast > 0 && romanValue(raw) === romanLast + 2 && letterOf !== letterLast + 1;
        const want = romanLast + (skip ? 2 : 1);
        if (!tok.glued && (romanValue(raw) === want || romanValue(raw.replace(/[l|]/g, "I").toUpperCase()) === want)) {
            romanLast = want; romans++; letterLast = 0; lowerLast = 0;
            seq.set(e, { kind: "roman", level: 0 });
            if (raw !== toRoman(want)) repairs.push([e, toRoman(want) + ". " + tok.rest]);
        }
        // A lower-case run (a., b. ...) goes on first; else the next capital,
        // OCR's lower case for it repaired ("c. The onset..." between B and D).
        else if (romanLast > 0 && !tok.glued && /^[a-z]$/.test(raw) && (raw.charCodeAt(0) - 96 === lowerLast + 1 || raw === "a")) {
            lowerLast = raw.charCodeAt(0) - 96;
            seq.set(e, { kind: "lower", level: -1 });     // one under the label before it (levels below)
        }
        else if (romanLast > 0 && /^[A-Za-z]$/.test(raw) && (raw.toUpperCase().charCodeAt(0) - 64 === letterLast + 1 || (letterLast > 0 && !tok.glued && letterOf === letterLast + 2))) {
            letterLast = raw.toUpperCase().charCodeAt(0) - 64; lowerLast = 0;
            seq.set(e, { kind: "upper", level: 1 });
            if (tok.glued || raw !== raw.toUpperCase()) repairs.push([e, raw.toUpperCase() + ". " + tok.rest]);
        }
    }
    const romanScheme = romans >= 2;
    if (romanScheme) for (const [e, t] of repairs) e.title = t;
    else seq.clear();

    // Rule 10: the Arabic sequence of the other documents -- an entry out of it
    // in another letter case goes; numbers missing from it come back.
    const arabicOf = (t: string): number | null => {
        const m = /^\s*(\d{1,3})(?:\.(?!\d)|\s)\s*(?=\S)/.exec(t);
        return m ? Number(m[1]) : null;
    };
    // Papers only: a book numbers its sections again in each chapter.
    if (!romanScheme && pageCount > 0 && pageCount <= 60) {
        const arab: Array<{ e: Entry; v: number }> = [];
        for (const e of entries) { if (!e.drop) { const v = arabicOf(e.title); if (v != null) arab.push({ e, v }); } }
        // The longest increasing run of numbers, in document order.
        const len: number[] = [], prev: number[] = [];
        for (let i = 0; i < arab.length; i++) {
            len[i] = 1; prev[i] = -1;
            for (let j = 0; j < i; j++) if (arab[j].v < arab[i].v && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; }
        }
        let best = -1;
        for (let i = 0; i < arab.length; i++) if (best < 0 || len[i] > len[best]) best = i;
        const inSeq = new Set<number>();
        for (let i = best; i >= 0; i = prev[i]) inSeq.add(i);
        if (inSeq.size >= 3) {
            const rest = (t: string) => t.replace(/^\s*\d{1,3}\.?\s*/, "");
            const tally = new Map<string, number>();
            for (const i of inSeq) { const c = caseOfText(rest(arab[i].e.title)); tally.set(c, (tally.get(c) || 0) + 1); }
            const main = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
            for (let i = 0; i < arab.length; i++) {
                if (inSeq.has(i)) continue;
                if (caseOfText(rest(arab[i].e.title)) !== main) arab[i].e.drop = true;
                else note("kept out of its sequence: " + arab[i].e.title);
            }
        }
        // Missing numbers, from the blocks between their neighbours (a gap of
        // at most two, three in all).
        const conf = [...inSeq].sort((a, b) => a - b).map((i) => arab[i]);
        if (conf.length >= 2 && conf.every((c) => c.e.ref != null)) {
            const used = new Set<number>(entries.filter((e) => e.ref != null).map((e) => e.ref as number));
            const missing: Array<{ v: number; from: number; to: number; before: Entry }> = [];
            let last = 0, from = -1;
            for (const c of conf) {
                if (c.v - last - 1 > 2) { missing.length = 0; break; }
                for (let v = last + 1; v < c.v; v++) missing.push({ v, from, to: c.e.ref as number, before: c.e });
                last = c.v; from = c.e.ref as number;
            }
            if (missing.length <= 3) {
                for (const m of missing) {
                    const re = new RegExp("^\\s*" + m.v + "(?:\\.\\s*|\\s+)\\p{Lu}", "u");
                    const b = (blocks || []).find((x) => x && x.i > m.from && x.i < m.to && !used.has(x.i)
                        && (x.type === "heading" || x.type === "paragraph") && re.test(x.text) && x.text.length <= 90
                        && x.text.split(/\s+/).length <= 10 && !/[.:;,]$|\d$/.test(x.text.trim()) && !/[=<>()\[\]{}]/.test(x.text));
                    if (!b) continue;
                    used.add(b.i);
                    const e = mk(b.text.replace(/\s+/g, " ").trim(), b.i, null, null, m.before.depth, true);
                    entries.splice(entries.indexOf(m.before), 0, e);
                }
            }
        }
    }

    // Rule 13: a references title Zotero did not list as a heading.
    const addReferences = (): void => {
        if (entries.some((e) => !e.drop) && !entries.some((e) => !e.drop && wvRefListIsTitle(e.title))) {
            const used = new Set<number>(entries.filter((e) => e.ref != null).map((e) => e.ref as number));
            let b: WvOlBlock | null = null;
            // Not a running header or footer ("114 Bibliographie"): outside the
            // page's top and bottom 7 %, and no page number before it.
            const inBand = (x: WvOlBlock): boolean => {
                const pr = Array.isArray(x.pageRects) && x.pageRects[0];
                const vr = pr && pages[pr[0]] && pages[pr[0]].viewRect;
                if (!pr || !finiteRect(vr) || !finiteRect(pr.slice(1))) return false;
                const h = vr[3] - vr[1];
                return h > 0 && (pr[4] >= vr[3] - h * 0.07 || pr[2] <= vr[1] + h * 0.07);
            };
            for (const x of blocks || []) {
                if (x && !used.has(x.i) && (x.type === "paragraph" || x.type === "heading" || x.type === "caption") && x.text.length <= 40
                    && wvRefListIsTitle(x.text) && !inBand(x) && !/^\s*(?:\d{3,}|[3-9]\d)\b/.test(x.text)) b = x;
            }
            if (b) {
                const at = entries.findIndex((e) => e.ref != null && (e.ref as number) > (b as WvOlBlock).i);
                const e = mk(b.text.replace(/\s+/g, " ").trim(), b.i, null, null, 0, true);
                if (at < 0) entries.push(e); else entries.splice(at, 0, e);
            }
            // Rule 16: no title at all -- a "References" entry at the list's first entry.
            else {
                const none = pageCount <= 60 && !entries.some((e) => !e.drop && /^(?:references?|bibliograph|literature cited|works cited|r\u00e9f\u00e9rences|literatur|referencias|bibliografia|sources bibliograph)/.test(wvOlNorm(e.title).replace(/^\d+(?:\s\d+)*\s/, "")));
                const b0 = none ? wvOlRefListStart(blocks) : null;
                const s0: WvOlRefStart | null = b0 ? { i: b0.i, box: (Array.isArray(b0.pageRects) && b0.pageRects[0]) || [] } : none && listStart ? listStart() : null;
                const pr = s0 && s0.box;
                if (s0 && pr && Number.isInteger(pr[0]) && finiteRect(pr.slice(1))) {
                    const label = (meta && meta.labels && meta.labels.references) || "References";
                    const at = entries.findIndex((e) => e.ref != null && (e.ref as number) > s0.i);
                    const e = mk(label, s0.i, { position: { pageIndex: pr[0], rect: [pr[1], pr[4], pr[1], pr[4]] } }, null, 0, true);
                    (e as any).placeholder = true;
                    if (at < 0) entries.push(e); else entries.splice(at, 0, e);
                }
            }
        }
    };
    const hadEntries = entries.some((e) => !e.drop);
    addReferences();

    // Levels. An entry under dropped ones moves up by as many levels; then
    // Part / Chapter, numbering and section words decide (rule 6).
    const stack: Array<{ depth: number; drop: boolean; up: boolean }> = [];
    let inPart = false, chapterCase = "", lettered = false, labelLevel = 0;
    for (const e of entries) {
        while (stack.length && stack[stack.length - 1].depth >= e.depth) stack.pop();
        // Up by every dropped ancestor and every ancestor moved up (rule 7:
        // a heading's sub-headings go with it), and by its own move.
        const removed = stack.filter((s) => s.drop || s.up).length + (e.up ? 1 : 0);
        stack.push({ depth: e.depth, drop: e.drop, up: e.up });
        if (e.drop) continue;
        let level = Math.max(0, e.depth - removed);
        const pc = partChapter(e.title);
        // "1.0 Introduction", "2.0 Methods": the X.0 convention numbers chapters
        // (spaced by wvOlFixOcr from "1.0Introduction"; review of the K3 rounds).
        // Two parts only: a French "2.11.0. -- Le canon" is a third level (r5old-158).
        let num = wvOlNumbering(e.title);
        if (num.length === 2 && num[1] === "0") num = num.slice(0, 1);
        if (pc) { level = pc.kind === "part" ? 0 : pc.depth + (inPart ? 1 : 0); if (pc.kind === "part") { inPart = true; chapterCase = caseOfText(e.title); } }
        // Rule 11: inside a chapter, under it -- unless in the chapters' case.
        else if (wvOlIsSectionWord(e.title) && num.length < 2) level = inPart && chapterCase && caseOfText(e.title) !== chapterCase ? 1 : 0;
        else if (num.length && (num.length > 1 || /^\d+$/.test(num[0]))) level = num.length - 1 + (inPart ? 1 : 0);
        else {
            // Unlabeled: one level under its kept parent at most, never a level
            // skipped. A parent rule 6 brought to the top as a section word
            // ("Methods" under PLOS's abstract "Conclusions") left its
            // sub-headings two levels down (xloop 2026-12-13, PMC8719727).
            let pe = e.parentE;
            while (pe && pe.drop) pe = pe.parentE;
            if (pe && typeof pe.level === "number" && level > pe.level + 1) level = pe.level + 1;
        }
        // Rule 9: the Roman scheme decides in its documents.
        if (romanScheme && !pc) {
            const sq = seq.get(e);
            if (sq && sq.kind === "lower") level = labelLevel + 1;
            else if (sq) { level = labelLevel = sq.level; lettered = sq.kind === "upper"; }
            else if (num.length && num.every((p) => /^\d+$/.test(p))) level = labelLevel = (lettered ? 2 : 1) + num.length - 1;
            else {
                // Unlabeled: under the kept entry Zotero nested it under (its
                // own level when rule 7 moved it up), else at the top.
                let pe = e.parentE;
                while (pe && pe.drop) pe = pe.parentE;
                level = pe && !wvOlIsSectionWord(e.title) ? pe.level + (e.up ? 0 : 1) : 0;
                // An unlabeled top-level heading (APPENDIX F...) ends the lettered part.
                if (level === 0) { lettered = false; labelLevel = 0; }
            }
        }
        e.level = level;
    }
    // Rule 15: no section from the heading blocks, usable bookmarks: theirs.
    if (own && ownUsable && !entries.some((e) => !e.drop)) {
        const base = wrapper ? ownFlat.filter((x) => x.it !== wrapper).map((x) => ({ it: x.it, depth: x.depth - 1 })) : ownFlat;
        entries.length = 0;
        for (const { it, depth } of base) {
            const by = placedMark(it, (x) => { const pos = x && x.target && x.target.position; return !!pos && Number.isInteger(pos.pageIndex) && (pos.pageIndex as number) >= 0 && (pos.pageIndex as number) < pageCount ? pos.pageIndex as number : null; });
            if (!by) continue;        // rule 8
            const e = mk(it.title, null, by.target, null, depth, false);
            e.title = e.title.replace(/\s+/g, " ").trim();
            e.level = depth;
            entries.push(e);
        }
    }
    // Rule 14: run-in headings, where the PDF has no usable bookmarks.
    else if (!(own && ownUsable)) {
        const refsAt = entries.find((e) => !e.drop && e.ref != null && wvRefListIsTitle(e.title));
        const used = new Set<number>(entries.filter((e) => e.ref != null).map((e) => e.ref as number));
        const runIns = wvOlRunIns(blocks, running, refsAt ? (refsAt.ref as number) : undefined, pages);
        // Counted on every lead, one-word roles too ("Conceptualization:"), which
        // are never run-ins themselves.
        const credits = (blocks || []).filter((b) => b && b.type === "paragraph" && CREDIT_ROLE.test(String(b.lead || ""))).length;
        const found = runIns.filter((r) => {
            if (used.has(r.i)) return false;
            // The contributor roles of a CRediT statement ("Data curation:").
            if (credits >= 2 && CREDIT_ROLE.test(r.title)) return false;
            // The item's authors (a CRediT statement: "Simon El Ouafa:").
            const toks = wvOlNorm(r.title).split(" ").filter((t) => t.length > 1 && !CONNECTORS.has(t));
            return !(lasts.size && toks.length && toks.some((t) => lasts.has(t)) && toks.every((t) => names.has(t)));
        });
        // Rule 2.15 (d): a numbered run-in only on the document's numbering
        // chain, with the numbered headings already there. A Roman-numbered
        // document keeps its rules (rule 9): no numbered run-in there.
        const numbered = (r: { num: string[] | null }): boolean => !!r.num && (/^\d/.test(r.num[0]) || r.num.length > 1);
        let onChain = new Set<number>();
        if (!romanScheme && found.some(numbered)) {
            const known: Array<{ i: number; num: string[] }> = [];
            for (const e of entries) {
                const lab = !e.drop && e.ref != null ? wvOlSectionLabel(e.title, true) : null;
                if (lab) known.push({ i: e.ref as number, num: lab.num });
            }
            for (const r of found) if (r.num && !numbered(r)) known.push({ i: r.i, num: r.num });
            // A list's items with equations or figures between them are still
            // adjacent: only text blocks (a paragraph, a heading, a list) part them.
            const parts = (t: string) => t === "paragraph" || t === "heading" || t === "list" || t === "listitem";
            const adjacent = (a: number, b: number): boolean => {
                if (b - a < 1 || b - a > 4) return false;
                for (let j = a + 1; j < b; j++) { const x = byIdx.get(j); if (!x || parts(x.type)) return false; }
                return true;
            };
            onChain = wvOlRunInChain(found.filter(numbered).map((r) => ({ i: r.i, num: r.num as string[] })), known, adjacent);
        }
        for (const r of found) {
            if (numbered(r) && !onChain.has(r.i)) continue;
            let at = entries.findIndex((e) => e.ref != null && (e.ref as number) > r.i);
            if (at < 0) at = entries.length;
            // Rule 2.15 (e): a numbered run-in can be the parent of later run-ins.
            let parent: Entry | null = null;
            for (let k = at - 1; k >= 0; k--) if (!entries[k].drop && (!entries[k].runIn || entries[k].runInNum)) { parent = entries[k]; break; }
            // On the run-in's own characters (outline2.11, MJT: "Why is the
            // whole line highlighted instead of just the outline text?"), one
            // rect per line it covers; the first line's box without a text map.
            const own = r.boxes && r.boxes.length ? r.boxes.filter((x) => x[0] === r.boxes![0][0]) : null;
            const target = own ? { position: { pageIndex: own[0][0], rects: own.map((x) => x.slice(1, 5)) } }
                : r.line ? { position: { pageIndex: r.line[0], rect: r.line.slice(1, 5) } } : null;
            const e = mk(r.title, r.i, target, null, 0, true);
            e.runIn = true;
            if (numbered(r) && r.num) {
                // Rule 2.15 (e): the level of its numbering's depth.
                e.runInNum = true;
                e.level = r.num.length - 1;
            }
            else if (r.num && r.num.length === 1 && /^[A-Z]$/.test(r.num[0]) && !!parent && !!parent.runInNum) {
                // Rule 2.15 (e): a lettered run-in after numbered ones ("A. Derivation of the
                // inner solution.") is depth 1 of its own scheme, an appendix: top level, and the
                // parent of the run-ins after it (review 2026-12-04: it went under "8.").
                e.runInNum = true;
                e.level = 0;
            }
            else {
                // An appendix after a numbered run-in section is not part of it (SIAM's "Appendix.").
                const backMatter = BACK_MATTER.has(wvOlNorm(r.title)) || wvOlIsSectionWord(r.title) || (!!parent && !!parent.runInNum && APPENDIX_RUNIN.test(r.title));
                e.level = parent && !backMatter ? parent.level + 1 : 0;
            }
            entries.splice(at, 0, e);
        }
    }
    // A letter whose only headings are run-in ones had no entry yet above: rules 13 and 16 now (2026-12-26, four letters).
    if (!hadEntries) addReferences();
    const kept = entries.filter((e) => !e.drop);
    // AIP's declarations (outline1 P2, the narrow form; outlinefix140 B9): the
    // mixed-case, unlabeled headings right after an all-caps "AUTHOR
    // DECLARATIONS" ("Conflict of Interest", "Author Contributions") go one
    // level under it -- rule 9 put every unnumbered heading at the top. The
    // first all-caps, labeled or references heading ends them.
    for (let k = 0; k < kept.length; k++) {
        const d = kept[k];
        if (!AUTHOR_DECL.test(wvOlNorm(d.title)) || d.title !== d.title.toUpperCase()) continue;
        for (let j = k + 1; j < kept.length; j++) {
            const s = kept[j];
            if (s.level !== d.level || s.runIn || s.title === s.title.toUpperCase() || labeled(s.title) || wvRefListIsTitle(s.title)) break;
            s.level = d.level + 1;
        }
    }
    let prev = -1;
    for (const e of kept) { e.level = Math.max(0, Math.min(e.level, prev + 1)); prev = e.level; }

    // Positions: Zotero's heading boxes (the P1 rules).
    const posOf = (e: Entry): { pageIndex: number; rects: number[][] } | null => {
        const b = e.ref == null ? null : byIdx.get(e.ref);
        const bp = b ? wvOlPosFromPageRects(b.pageRects, pageCount) : null;
        if (b && b.type === "heading" && bp) {
            // Rule 20: a joined heading lights both its lines.
            for (const j of ((e as any).joinRefs || []) as number[]) {
                const jp = wvOlPosFromPageRects((byIdx.get(j) || ({} as any)).pageRects, pageCount);
                if (jp && jp.pageIndex === bp.pageIndex) bp.rects.push(...jp.rects);
            }
            return bp;
        }
        const p = e.target && e.target.position;
        if (p && Number.isInteger(p.pageIndex) && p.pageIndex >= 0 && p.pageIndex < pageCount) {
            if (Array.isArray(p.rects) && p.rects.length && p.rects.every(finiteRect)) return { pageIndex: p.pageIndex, rects: p.rects.map((x: number[]) => x.slice(0, 4)) };
            if (finiteRect(p.rect)) return { pageIndex: p.pageIndex, rects: [p.rect.slice(0, 4)] };
            const vr = pages[p.pageIndex] && pages[p.pageIndex].viewRect;
            if (finiteRect(vr)) return { pageIndex: p.pageIndex, rects: [[vr[0], vr[3], vr[0], vr[3]]] };
        }
        if (bp) { const r = bp.rects[0]; return { pageIndex: bp.pageIndex, rects: [[r[0], r[3], r[0], r[3]]] }; }
        return null;
    };
    // Rule 17: the spaces the text layer lost, when the title is still its
    // heading's characters (rule 9's repairs keep their count).
    const respace = (e: Entry): string => {
        const b = e.ref == null || (e as any).placeholder ? null : byIdx.get(e.ref);
        const lost = b && Array.isArray(b.lost) ? b.lost : null;
        if (!lost || !lost.length) return e.title;
        const t = e.title;
        if (t.replace(/\s+/g, "").length !== b!.text.replace(/\s+/g, "").length) {
            // wvOlFixOcr dropped a character ("1.2.. Vérificationdu modèle"):
            // the spaces go into the heading's text, then the same repair
            // (review of the K3 rounds).
            let sp = "", k = 0;
            for (const ch of String(b!.text)) {
                if (/\s/.test(ch)) { sp += ch; continue; }
                if (lost.includes(k) && sp && !/\s$/.test(sp)) sp += " ";
                sp += ch; k++;
            }
            const r = wvOlFixOcr(sp.replace(/\s+/g, " ").trim());
            return r.replace(/\s+/g, "") === t.replace(/\s+/g, "") ? r : t;
        }
        let out = "", j = 0;
        for (const ch of t) {
            if (/\s/.test(ch)) { out += ch; continue; }
            if (lost.includes(j) && out && !/\s$/.test(out)) out += " ";
            out += ch; j++;
        }
        return out;
    };
    for (const e of kept) e.title = respace(e);
    // Rule 21b: OCR letter swaps in headings set in capitals -- last, on the
    // titles kept (the drops read the text as printed: a running header, a
    // byline; rule 17 counts its characters), and only in a document that
    // shows two different swaps or more: one look-alike alone is no scan's
    // error ("INTEGRALS OVER CONES", "DDES" in born-digital papers; review of
    // the K3 rounds, 2026-12-15).
    const ocrSeen = new Set<string>();
    // The capitals test first: the word count reads every paragraph of the
    // document, and wvOlOcrWords returns a mixed-case title unread anyway
    // (review of the K3 rounds, 2026-12-16).
    const ocrT = kept.map((e) => (/\p{Lu}{4}/u.test(e.title) && wvOlCapsTitle(e.title) ? wvOlOcrWords(e.title, vocabOf(), ocrSeen) : e.title));
    if (ocrSeen.size >= 2) {
        kept.forEach((e, k) => { if (ocrT[k] !== e.title) { note("OCR letters: " + e.title + " -> " + ocrT[k]); e.title = ocrT[k]; } });
    }
    const root: WvOlNode[] = [];
    const parents: WvOlNode[][] = [root];
    for (const e of kept) {
        const position = posOf(e);
        const node: WvOlNode = { title: e.title, url: position ? null : e.url, position, href: null, items: [] };
        parents.length = e.level + 1;
        (parents[e.level] || root).push(node);
        parents[e.level + 1] = node.items;
    }
    // Rule 19 (outline2.13, MJT 2026-11-24 on a book: "the Extracted
    // outline is worse than the Embedded one. Is it possible to prevent this
    // from happening?"): GOOD bookmarks (wvOlGoodBookmarks) are Extracted's
    // skeleton, at the publisher's own destinations. A file-name label takes
    // the heading at its destination that says the same (its bare label line
    // before it), else its words. Weavero's headings only fill in each
    // bookmark's pages, under it, their levels relative to the shallowest
    // among them; none before the first bookmark, none in front or back matter
    // (NO_FILL), none that repeats a bookmark's title -- or a piece of it -- on
    // its page.
    const good = own && ownUsable && wvOlGoodBookmarks(items, pageCount, pageOfBlock);
    if (good) {
        const base = wrapper ? ownFlat.filter((x) => x.it !== wrapper).map((x) => ({ it: x.it, depth: x.depth - 1 })) : ownFlat;
        type Sk = { node: WvOlNode; depth: number; page: number; y: number; at: number | null; nofill: string; flat: boolean; after: WvOlNode[]; fill: Array<{ title: string; pos: { pageIndex: number; rects: number[][] }; level: number }> };
        const sk: Sk[] = [];
        const heads = (blocks || []).filter((b) => b && b.type === "heading");
        const usedHead = new Set<number>();
        const sameish = (a: string, b: string): boolean => {
            if (!a || !b) return false;
            if (a === b) return true;
            const [s, l] = a.length <= b.length ? [a, b] : [b, a];
            if (s.length >= 6 && l.startsWith(s) && s.length >= 0.6 * l.length) return true;
            const w = (t: string) => t.split(" ").filter((x) => x.length > 2).slice(0, 3).join(" ");
            return w(a).split(" ").length >= 3 && w(a) === w(b);
        };
        // A bookmark's own heading block on its page, the only one that says it: its place in the text.
        const headAt = (title: string, page: number): number | null => {
            const t = wvOlNorm(title), bare = wvOlNorm(title.replace(TOC_LABEL, ""));
            const same = heads.filter((b) => pageOfBlock(b.i) === page && !!t && (wvOlNorm(b.text) === t || wvOlNorm(String(b.text || "").replace(TOC_LABEL, "")) === bare));
            return same.length === 1 ? same[0].i : null;
        };
        // Two headings of one page in two columns, the left one first in the text too: is `s` the first? Null for
        // any other pair (one above the other, a box unknown, the text's order against the columns').
        const sideBySide = (s: Sk, e: Entry): boolean | null => {
            if (s.at == null || e.ref == null || s.at === e.ref) return null;
            const box = (i: number) => { const b = byIdx.get(i); return b && b.pageRects && b.pageRects[0] ? b.pageRects[0] : null; };
            const a = box(s.at), c = box(e.ref);
            if (!a || !c) return null;
            const vr = pages && pages[a[0]] && pages[a[0]].viewRect;
            if (!vr) return null;
            const mid = (Number(vr[0]) + Number(vr[2])) / 2;
            // A block across both columns between them in the text (the title of a boxed abstract): not one flow.
            for (let i = Math.min(s.at, e.ref) + 1; i < Math.max(s.at, e.ref); i++) {
                const m = box(i);
                if (m && m[0] === a[0] && m[1] < mid - 6 && m[3] > mid + 6) return null;
            }
            if (a[3] <= mid + 6 && c[1] >= mid - 6 && s.at < e.ref) return true;
            if (c[3] <= mid + 6 && a[1] >= mid - 6 && e.ref < s.at) return false;
            return null;
        };
        // Before `e` in the text: an earlier page; on the same page the higher of the two -- but in two columns the
        // left one ("2.1 Samples" at the top of the right column went under "1 Introduction", not under the
        // "2 Methods" low in the left one; review 2026-12-23).
        const before = (s: Sk, e: Entry, page: number, y: number): boolean => s.page < page
            || (s.page === page && (sideBySide(s, e) ?? s.y >= y - 2));
        // A heading that says a bookmark's title, the label aside; the bookmark's label alone ("Part Two"): one that starts with it.
        const says = (mark: string, head: string): boolean => {
            const sn = wvOlNorm(mark.replace(TOC_LABEL, "")), en = wvOlNorm(head.replace(TOC_LABEL, "")), mn = wvOlNorm(mark), hn = wvOlNorm(head);
            return !!mn && (mn === hn || (sn ? sn === en || wvOlTitleAlike(mark, head, sn, en, wvOlNorm) : hn.startsWith(mn + " ")));
        };
        const taken = new Set<number>();   // headings a bookmark without a place took: never filled in as well
        for (const { it, depth } of base) {
            const refOf = (x: Mark): number | null => (Array.isArray(x.ref) && Number.isInteger(x.ref[0]) ? x.ref[0] : null);
            // Its destination, else (Zotero 10.0.8) the heading block Zotero found for it.
            const pageAt = (x: Mark): number | null => { const r = refOf(x); return x.target && x.target.position && Number.isInteger(x.target.position.pageIndex) ? x.target.position.pageIndex as number : r != null ? pageOfBlock(r) : null; };
            const paged = (x: Mark): number | null => { const p = x ? pageAt(x) : null; return p != null && p >= 0 && p < pageCount ? p : null; };
            const by = placedMark(it, paged);
            if (!by) continue;              // rule 8
            // One without a place whose title is a heading between the bookmark before it and its first chapter (a page with the
            // part's title alone) has that one's: it stood there once more, under the chapter before. After that bookmark in the
            // text, and never its own heading ("Results", then a part "Results").
            const last = sk.length ? sk[sk.length - 1] : null;
            const after = (k: Entry): boolean => { const p = last && posOf(k), y = p && p.rects[0] ? p.rects[0][3] : Infinity; return !last || (last.at != null ? (k.ref as number) > last.at : before(last, k, k.page as number, y) && !(k.page === last.page && says(last.node.title, k.title))); };
            // The title can stand in two headings that follow each other. The last one that says it, never on a page that names its
            // first chapter too: the contents'. None: the place its first bookmark finds in the same way.
            const first = pageAt(by) as number, chapter = wvOlNorm(String(by.title).replace(TOC_LABEL, "")), contents = new Map<number, boolean>();
            const isContents = (p: number): boolean => {
                if (p === first || !chapter) return false;
                let c = contents.get(p);
                if (c === undefined) contents.set(p, c = (blocks || []).some((b) => !!b && pageOfBlock(b.i) === p && (" " + wvOlNorm(b.text) + " ").includes(" " + chapter + " ")));
                return c;
            };
            const headOf = (x: Mark): Entry | undefined => {
                if (x === by) return undefined;
                const t = String(x.title), can = (k: Entry | undefined): k is Entry => !!k && k.ref != null && k.page != null && k.page <= first;
                for (let i = kept.length - 1; i >= 0; i--) {
                    const k = kept[i], n = kept[i + 1];
                    if (!can(k) || !after(k)) continue;
                    const both = !says(t, k.title) && can(n) && n.page === k.page && says(t, k.title + " " + n.title);
                    if ((!both && !says(t, k.title)) || isContents(k.page as number)) continue;
                    if (x === it) { taken.add(k.ref as number); if (both) taken.add(n.ref as number); }
                    return k;
                }
                const next = (x.children || []).find((c) => placedMark(c, paged));
                return next ? headOf(next) : undefined;
            };
            const head = headOf(it);
            const ref = head ? head.ref : refOf(by), target = head ? head.target : by.target, dp = head ? head.page as number : pageAt(by) as number;
            const pos0 = { pageIndex: dp };
            if (wvOlIdLabel(it.title) && !(it.children && it.children.length)) continue;   // an anchor's name ("datalink4"); never a parent, whose entries would go under the one before
            let title = String(it.title).replace(/\s+/g, " ").trim();
            let e = mk(title, ref, target, null, depth, false);
            // A bookmark without its section's number, the heading on its page
            // with it ("Governing equations..." / "2.1. Governing equations..."):
            // the number goes before the publisher's words.
            const NUM = /^\s*((?:\d+(?:\.\d+)*\.?|[IVXLC]+\.|[A-Z]\.)(?:\s+|(?=\p{Lu})))/u;   // glued too: "1.1Motivations"
            if (!wvOlFileLabel(title) && !NUM.test(title) && !partChapter(title)) {
                const bn = wvOlNorm(title);
                const h = kept.find((k) => k.page != null && Math.abs(k.page - pos0.pageIndex) <= 1 && NUM.test(k.title) && wvOlNorm(k.title.replace(NUM, "")) === bn);
                if (h) title = (NUM.exec(h.title) as RegExpExecArray)[1].trim() + " " + title;
            }
            if (wvOlFileLabel(title)) {
                const clean = wvOlCleanLabel(title), cn = wvOlNorm(clean);
                const h = heads.find((b) => pageOfBlock(b.i) === pos0.pageIndex && !usedHead.has(b.i) && sameish(wvOlNorm(String(b.text || "").replace(TOC_LABEL, "")), cn));
                if (h) {
                    usedHead.add(h.i);
                    const pb = byIdx.get(h.i - 1);
                    const lab = pb && pb.type === "heading" && pageOfBlock(pb.i) === pageOfBlock(h.i) && /^\s*(?:(?:chapter|part|appendix)\s+)?(?:\d+|[IVXLC]+|[A-Z])\.?\s*$/i.test(pb.text) ? pb.text.trim() + " " : "";
                    title = lab + String(h.text).replace(/\s+/g, " ").trim();
                    e = mk(title, h.i, target, null, depth, false);
                }
                else title = clean || title;
            }
            e.title = title;
            const p = posOf(e);
            const node: WvOlNode = { title, url: null, position: p, href: null, items: [] };
            const own = wvOlNorm(wvOlFileLabel(it.title) ? wvOlCleanLabel(it.title) : it.title);
            // After back matter (Acknowledgements, References...) what is filled
            // in goes beside it, not under it (a paper's appendices).
            sk.push({ node, depth, page: p ? p.pageIndex : pos0.pageIndex, y: p && p.rects[0] ? p.rects[0][3] : Infinity, at: headAt(title, pos0.pageIndex),
                nofill: REFS_RANGE.test(own) ? "refs" : NO_FILL.test(own) ? "front" : "", flat: REFS_RANGE.test(own) || BACK_MATTER.has(own), after: [], fill: [] });
        }
        let filled = 0;
        for (const e of kept) {
            const p = posOf(e);
            if (!p || (e.ref != null && taken.has(e.ref))) continue;
            const y = p.rects[0] ? p.rects[0][3] : Infinity;
            let owner = -1;
            for (let k = 0; k < sk.length; k++) if (before(sk[k], e, p.pageIndex, y)) owner = k;
            if (owner < 0 || sk[owner].nofill === "front") continue;
            // After References or in an index: an appendix and back matter
            // only, never the list's own lines (a paper's annexes).
            if (sk[owner].nofill === "refs" && !(labeled(e.title) || wvOlIsSectionWord(e.title) || BACK_MATTER.has(wvOlNorm(e.title)) || /^\s*(?:annex|appendi|declaration|supplement)/i.test(e.title))) continue;
            // The bookmark's own heading (its title, label aside), or an
            // unlabeled piece of it ("of Caffeine in Sport"); a numbered
            // section is never a piece ("1.1 Dimensions" under "Dimensions, ...").
            const en = wvOlNorm(e.title.replace(TOC_LABEL, ""));
            const piece = !labeled(e.title);
            if (!en || sk.some((s) => {
                if (Math.abs(s.page - p.pageIndex) > 1) return false;
                const sn = wvOlNorm(s.node.title.replace(TOC_LABEL, ""));
                return sn === en || wvOlTitleAlike(s.node.title, e.title, sn, en, wvOlNorm) || (piece && (" " + wvOlNorm(s.node.title) + " ").includes(" " + en + " "));
            })) continue;
            sk[owner].fill.push({ title: e.title, pos: p, level: e.level });
            filled++;
        }
        for (const s of sk) {
            if (!s.fill.length) continue;
            // Relative levels; a level skipped (its parent heading missing,
            // "1.1.1" first under a chapter) shifts what follows instead of
            // nesting the siblings under the first.
            const roots: WvOlNode[] = [], par: WvOlNode[][] = [roots];
            let pv = -1, shift = Math.min(...s.fill.map((f) => f.level));
            for (const f of s.fill) {
                let lv = f.level - shift;
                if (lv < 0) { shift = f.level; lv = 0; }
                if (lv > pv + 1) { shift += lv - (pv + 1); lv = pv + 1; }
                pv = lv;
                const node: WvOlNode = { title: f.title, url: null, position: f.pos, href: null, items: [] };
                par.length = lv + 1;
                (par[lv] || roots).push(node);
                par[lv + 1] = node.items;
            }
            if (s.flat) s.after = roots; else s.node.items = roots;
        }
        const out: WvOlNode[] = [], par: WvOlNode[][] = [out];
        let pv = -1;
        for (const s of sk) {
            const lv = Math.max(0, Math.min(s.depth, pv + 1));
            pv = lv;
            par.length = lv + 1;
            (par[lv] || out).push(s.node, ...s.after);
            par[lv + 1] = s.node.items;
        }
        note("bookmarks: " + sk.length + " as the skeleton, " + filled + " headings filled in");
        return out;
    }

    // Rule 18: the book's Contents page, when it finds more of the book's
    // chapters than Extracted does, and at least 60 % of them (one
    // textbook: 2 of 5 kept, the rest of the book lost). The book's chapters: the Contents'
    // chapter-level entries with an Arabic page number -- only the numbered
    // ones (Chapter N, N, Roman; appendices aside) when there are two or
    // more. The
    // Contents finds the ones it keeps; Extracted finds the ones it has at its
    // top level (or under a Part) within a page of the same place with the
    // same title (the label aside; a title cut short by 20 % at most), plus
    // its own other "Chapter N <title>" entries. Only where the PDF has no
    // GOOD bookmarks (outline2.13: those win, rule 19).
    if (!good) {
        const toc = wvOlContents(blocks, pages);
        if (toc && toc.pass) {
            const all = toc.entries.filter((c) => c.chapter && !c.roman && c.pageIndex != null);
            // (Appendices are not what makes chapters numbered: an edited volume's
            // unnumbered chapters with Appendix A and B.)
            const numbered = all.filter((c) => c.kind === "chapter" || c.kind === "num" || c.kind === "roman");
            const chapters = numbered.length >= 2 ? numbered : all;
            const tops: WvOlNode[] = [];
            // (Under a Part, or under a bare "Chapter 3" whose title Zotero
            // nested under it.)
            for (const n of root) {
                tops.push(n);
                if (/^\s*(?:part|partie|teil)\b/i.test(n.title) || /^\s*(?:chapter|chapitre|kapitel)\s*(?:\d+|[ivxlcdm]+|[a-z]+)\s*[.:]?\s*$/i.test(n.title)) tops.push(...n.items);
            }
            const bare = (t: string) => wvOlNorm(String(t || "").replace(TOC_LABEL, ""));
            const same = (a: string, b: string) => {
                const x = bare(a), y = bare(b);
                if (!x || !y) return false;
                if (x === y) return true;
                const [s, l] = x.length <= y.length ? [x, y] : [y, x];
                return l.startsWith(s + " ") && s.length >= 0.8 * l.length;
            };
            const byToc = chapters.filter((c) => c.landed && !c.late).length;
            const matched = new Set<WvOlNode>();
            let byEx = 0;
            for (const c of chapters) {
                const n = tops.find((x) => !matched.has(x) && !!x.position && Math.abs(x.position.pageIndex - (c.pageIndex as number)) <= 1 && same(x.title, c.title));
                if (n) { matched.add(n); byEx++; }
            }
            // Extracted's own "Chapter N <title>" entries not matched above count
            // too: chapters the Contents lost or did not land (one book's
            // chapters 6, 7, 9; Sedov's VII, VIII, X).
            for (const n of tops) {
                if (matched.has(n) || !/^\s*(?:chapter|chapitre|kapitel)\s*(?:\d+|[ivxlcdm]+|[a-z]+)\b/i.test(n.title) || bare(n.title).replace(/[^\p{L}]/gu, "").length < 3) continue;
                byEx++;
            }
            // And the chapters after its last page that its own lines name and its entries do not have.
            const lastPage = Math.max(-1, ...toc.entries.map((c) => (c.landed && !c.late && c.pageIndex != null ? c.pageIndex : -1)));
            byEx += wvTocMissed(tops.filter((n) => !matched.has(n) && !wvOlIsSectionWord(n.title) && !BOOK_BACK.test(wvOlNorm(n.title))), lastPage, toc.said || "", (n) => bare(n), toc.entries);
            // Its chapters must land too (>= 60 % of them, as its entries): a
            // skeleton with most chapters missing is no chapter level.
            const use = byToc > byEx && byToc >= 0.6 * chapters.length;
            note("contents page " + toc.contentsPage + ": " + toc.landed + " of " + toc.parsed + " entries kept (" + toc.mapping + "); chapters: "
                + byToc + " of " + chapters.length + " kept, " + byEx + " in Extracted -> " + (use ? "Contents" : "Extracted"));
            if (use) {
                const plain = (n: WvOlNode): WvOlNode => ({ title: n.title, url: null, position: n.position, href: null, items: [] });
                return wvTocAround(tocTree(toc), root, toc, plain, wvOlIsSectionWord, wvOlNorm);
            }
        }
        else if (toc) note("contents page " + toc.contentsPage + ": " + toc.landed + " of " + toc.parsed + " entries kept, under 60 %");
    }
    return root;
}
