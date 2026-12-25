// A paper's reference list, from Zotero's structured document text (refs.ts
// reads it: `wvSdtReader(attachmentID)` (lib/sdt.ts) -> `materialize()`). Pure:
// no Zotero, no DOM, so the suite drives it with a fixture
// (test/refs-match.spec.js).
//
// 1. The blocks Zotero flags `reference: true` (document-worker
//    structure.js, markReferenceNode), a continuation (`previousPart`) joined
//    to the block it continues (`nextPart`).
// 2. None flagged: a NUMBERED list Weavero reads itself. Zotero keeps a list
//    only when most of its entries look like sources to it (document-worker
//    reference/support.js, `getReferenceSourceEvidence`), and an APS entry,
//    "D. Bartolo, ..., Phys. Rev. Lett. 96, 124501 (2006).", does not: the
//    year sits inside parentheses at the end, with nothing after it. Paper 02
//    of the 2026-11-18 test library (Physical Review Fluids) came out with
//    no reference list at all, its 66 entries three `list` blocks of `[n]`
//    items after the body -- and no "References" heading (APS prints none).
//    A run of entries numbered 1, 2, 3, ... counts as the reference list:
//      - right after a references heading ("References", "Bibliography", ...
//        a short line of its own), with any numbering: [1], 1., (1), 1);
//      - without one, only bracketed numbers, at least MIN_BARE entries, most
//        of them with a year.
//    The run goes on across page furniture, figures and page breaks; an
//    item without a number of its own inside a run (a line the layout split
//    off) joins the entry before it.
// 3. Some flagged, not all (1.2.1-refs.7). Zotero's flags can miss part of a
//    list, and can take a paper's front matter for references:
//    - Physics of Fluids (AIP; Zhu et al. 2020, MJT's library): Zotero
//      flagged "Cite as: Phys. Fluids 32, 041705 (2020); doi: ..." and
//      "Submitted: ... Accepted: ..." on page 1, and entries 6 to 55, not 1
//      to 5 (a list of their own under the REFERENCES heading). Wei &
//      Thoranel 2021: the two front-matter lines alone, none of its 85
//      entries. AIP prints each number as a superscript glued to the first
//      initial, "6V. Bertola", a label of its own kind here ("glued").
//    - Current Opinion in Colloid & Interface Science (Blanken et al. 2021):
//      annotated entries ("* . Zhang JM, ...: Fine radial jetting ...",
//      then a paragraph about the paper) are left unflagged between flagged
//      ones.
//    So: front-matter lines are never entries; a numbered list read here
//    that runs through the flagged entries adds the ones Zotero missed; and
//    between two flagged entries, an unflagged item that reads as a
//    reference (a year, and a DOI, a volume and page, or "et al.") is one.
// Every entry whose list is numbered keeps its label apart, written once
// with a space after it ("1.Quéré, D." -> "1. Quéré, D."; "6V. Bertola" ->
// "6 V. Bertola"): `label`, and the text starting with it.

import { ocrYearsRead, wvRefVolPages } from "./ref-match";
import { wvRefCites } from "./ref-cites";
import type { WvRefCite } from "./ref-cites";
import { wvEndnoteFind, wvEndnoteFindDated, wvEndnoteFindPrinted, wvEndnoteLabel, wvEndnoteParts, WvEndnoteShelf, wvEndnotesIsTitle, wvEndnoteWorkOfEntry, wvEndnoteWorkOfPart } from "./ref-endnotes";
import { wvOaBeforeNote, wvOaFind, wvOaIsHan, wvOaIsNote } from "./ref-other-article";
import type { WvOaLabel, WvOaNote } from "./ref-other-article";
import { wvLateNumbers } from "./ref-late-numbers";
import { wvRefPuaRead, wvRefUnspace } from "./ref-spacing";
import { wvTextAbsent, wvTextUnreadable } from "./text-unreadable";
import { WHITE_CHARS, wvTrimTrailing } from "./text";
import { wvSdtRunText } from "./sdt-run-text";
import type { WvSdtRun } from "./sdt-run-text";

/** One entry: its text and its boxes, [page, x1, y1, x2, y2]; `label` the
 *  number as the paper prints it ("[12]", "12.", "(12)", "12") when its list
 *  is numbered -- the text then starts with it and one space. */
export interface WvRefEntry {
    text: string;
    rects: number[][];
    label?: string;
    /** The entry's own link in the PDF (1.2.1-refs.9, Open in Browser): an
     *  external target Zotero's structure data put on its text -- a link
     *  annotation over it, or a DOI / URL Zotero read in it (document-worker
     *  structure/link.js + apply-refs.js: a run's `target.url`); a doi.org
     *  one first. Absent when it has none. */
    url?: string;
    /** Where the paper cites it (lib/ref-cites.ts, from Zotero's `backRefs` on its blocks),
     *  in document order; only with `opts.cites`, absent when there is none. */
    cites?: WvRefCite[];
    /** The endnotes that cite this work, in document order (endnotesIn); absent when none does. */
    notes?: WvRefNote[];
    /** Read from an endnote (`notes[0]`): the bibliography does not have it. */
    endnote?: true;
}

/** One citation of a work in an endnote: the note's number, the words of the note that cite it, their
 *  boxes, and where the text calls the note (with `opts.cites`; absent when no place is known). Kept
 *  apart from the entry's own `cites`: the number printed there is the note's, not the entry's. */
export interface WvRefNote {
    label: string;
    text: string;
    rects: number[][];
    cites?: WvRefCite[];
}

/** An entry as read, with where it sits in the document (the first and last
 *  block of it, in reading order). */
interface Ent extends WvRefEntry {
    at: number;
    end: number;
    /** The numbered run it was read in (wvRefListDetect). */
    run?: number;
    /** Its number in that run. */
    num?: number;
    /** An author-year entry that starts only once its OCR-spaced year is read (ayYearFix): Zotero reads
     *  no such year, so its not being flagged says nothing (completed). */
    spaced?: boolean;
    /** Its blocks, in the order its text was read from them (a split needs
     *  their text maps: boxesFrom). */
    blocks?: any[];
}

/** Where a paper's entries came from. */
export type WvRefListHow = "flagged" | "detected" | "none";

/** A numbered entry's label: its number, how it is written, and the label
 *  itself as printed with the text after it. */
export interface WvRefLabel {
    n: number;
    kind: "bracket" | "dot" | "paren" | "bare" | "glued";
    label: string;
    rest: string;
}

/** A list without a references heading needs this many entries. */
const MIN_BARE = 5;
/** ... and this share of them with a year. */
const BARE_YEARS = 0.6;
/** A list under a references heading needs this share of its entries with
 *  a year (1.2.1-refsacc.1). */
const TITLED_YEARS = 0.3;
/** The share of a run's steps that must be +1 (a label the layout lost may skip one). */
const SEQ_SHARE = 0.8;
/** The largest forward jump that still continues a run. */
const MAX_JUMP = 3;
/** Lines without a number joined to one entry, at most. */
const MAX_CONT = 3;
/** Entries kept, at most. */
const MAX_ENTRIES = 2000;

/** Reference-list titles (document-worker reference/titles.js, the Latin-
 *  script languages and CJK), compared lower case without accents. */
const TITLES = new Set([
    "references", "bibliography", "references and notes", "notes and references", "works cited", "literature cited",
    "cited references", "list of references", "selected references", "reference list", "sources", "citations", "literature",
    "bibliographie", "references bibliographiques", "literaturverzeichnis", "quellenverzeichnis", "referenzen", "literatur",
    "literaturangaben", "referencias", "bibliografia", "referencias bibliograficas",
    "riferimenti", "riferimenti bibliografici", "referenties", "literatuurlijst", "bibliografie", "bronnen", "referenser",
    "referenslista", "referanser", "litteraturliste", "referencer", "lahteet", "viitteet", "literatura", "pismiennictwo",
    "kaynaklar", "kaynakca", "irodalomjegyzek", "参考文献", "参考资料", "文献", "참고문헌",
    // 1.2.1-citd.1 (the r5 set's Russian, Japanese, Chinese, Italian, German, Spanish, French papers):
    "список литературы", "литература", "библиография", "библиографический список", "литературные источники",
    "список использованной литературы", "использованная литература", "источники", "引用文献", "參考文獻", "参考書目",
    "opere citate", "schriftenverzeichnis", "quellen", "quellen und literatur", "quellen und literaturverzeichnis",
    "obras citadas", "literatura citada", "bibliografia consultada", "ouvrages cites", "references citees", "irodalom",
    "litteratur", "kallor", "pouzita literatura", "literatura cytowana",
].map((t) => fold(t)));
/** The same titles without their spaces: a heading set letter-spaced ("参 考 文 献", "引 用 文 献",
 *  "R E F E R E N C E S" in an old scan) or a Korean one written either way ("참고 문헌"). */
const TITLES_TIGHT = new Set([...TITLES].map((t) => t.replace(/[\s-]+/g, "")));
/** The titles with ONE letter lost wherever it occurs, a space in its place: a font whose glyph for
 *  that letter maps to no text ("Referen es" for References, every "c" of the document gone -- arXiv's
 *  2007-2008 RevTeX reviews, Castro Neto et al. and Bloch et al., Rev. Mod. Phys.; xloop 2026-12-13).
 *  Only titles of 8 letters or more, a letter inside the word (a space must remain), and at least
 *  80 % of the title's letters left ("referen es" 9 of 10; never "r f r nc s"). */
const TITLES_LOST_LETTER = new Set<string>();
for (const t of TITLES) {
    const letters = t.replace(/ /g, "").length;
    if (!/^[a-z ]+$/.test(t) || letters < 8) continue;
    for (const ch of new Set(t.replace(/ /g, ""))) {
        const v = t.split(ch).join(" ").replace(/\s+/g, " ").trim();
        if (v !== t && v.includes(" ") && v.replace(/ /g, "").length >= 0.8 * letters) TITLES_LOST_LETTER.add(v);
    }
}

function fold(s: string): string {
    return String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Keep at most `max` of the reference lists in `m` (attachment id -> list,
 *  oldest first): the oldest go first, but never the list of a PDF open in a
 *  reader (`open`), tab or window -- that one may be held past the limit. By
 *  insertion order alone, a PDF left open in a reader window lost its list
 *  after 30 other papers were browsed in the library, and a grey-ring click
 *  there found no rows and did nothing (review 2026-12-02, refs-ui-9). */
export function wvRefListsTrim<V>(m: Map<number, V>, max: number, open: ReadonlySet<number>): void {
    if (m.size <= max) return;
    for (const k of Array.from(m.keys())) {
        if (m.size <= max) break;
        if (!open.has(k)) m.delete(k);
    }
}

/** Is `text` a reference-list title: "References", "7 References",
 *  "VII. REFERENCES", "References:"? */
export function wvRefListIsTitle(text: any): boolean {
    const t = fold(text)
        // A symbol before it: ACS's "■ REFERENCES".
        .replace(/^[^\p{L}\p{N}]+/u, "")
        .replace(/^(?:\d+(?:\.\d+)*|[ivxlc]+)[.)]?\s+/, "")
        .replace(/[\s.:;-]+$/, "");
    if (!(t.length > 0 && t.length <= 40)) return false;
    if (TITLES.has(t) || TITLES_LOST_LETTER.has(t)) return true;
    // Since 1.2.1-citd.1: letter-spaced ("参 考 文 献"); in two languages, the second in brackets
    // or after a slash ("参考文献(References)", "Литература / References").
    const tight = (x: string) => TITLES_TIGHT.has(x.replace(/[\s-]+/g, ""));
    if (tight(t)) return true;
    const two = t.match(/^(.+?)\s*(?:\(([^()]+)\)|[（]([^（）]+)[）]|\s\/\s(.+))$/);
    return !!two && (TITLES.has(two[1].trim()) || tight(two[1])) && [two[2], two[3], two[4]].some((x) => x !== undefined && (TITLES.has(x.trim()) || tight(x)));
}

/** The number an entry starts with: "[12]", "12.", "12.Smith" (the space
 *  lost), "(12)", "12)", "12 Smith", and AIP's superscript glued to the first
 *  initial or word, "12S. Smith" / "12Fundamentals of ...". */
export function wvRefListLabel(text: any): WvRefLabel | null {
    const t = String(text || "");
    const lab = (m: RegExpMatchArray, kind: WvRefLabel["kind"], label: string): WvRefLabel =>
        ({ n: Number(m[1]), kind, label, rest: t.slice(m[0].length).replace(/^\s+/, "") });
    let m = t.match(/^\s*\[\s*(\d{1,4})\s*\]/);
    if (m) return lab(m, "bracket", "[" + m[1] + "]");
    m = t.match(/^\s*\(\s*(\d{1,4})\s*\)(?=\s*\S)/);
    if (m) return lab(m, "paren", "(" + m[1] + ")");
    // Not "1.5 mm": a space or a letter after the dot.
    m = t.match(/^\s*(\d{1,4})\.(?=\s+\S|\p{L})/u);
    if (m) return lab(m, "dot", m[1] + ".");
    m = t.match(/^\s*(\d{1,4})\)(?=\s*\S)/);
    if (m) return lab(m, "paren", m[1] + ")");
    m = t.match(/^\s*(\d{1,3})(?=\s+\p{Lu})/u);
    if (m) return lab(m, "bare", m[1]);
    m = t.match(/^\s*(\d{1,3})(?=\p{Lu})/u);
    if (m) return lab(m, "glued", m[1]);
    return null;
}

/** A paper's front matter, never a reference: "Cite as: Phys. Fluids 32,
 *  041705 (2020); doi: ...", "Submitted: 24 February 2020 • Accepted: ...",
 *  "Received ...", "Published Online: ...", "Citation: ...", "© 2020 ...";
 *  since 1.2.1-refs.8 also APS's "(Received 2 February 2018; published 17
 *  October 2018)" and "This paper is associated with a video winner of ..."
 *  (Durey et al. 2018, Phys. Rev. Fluids: Zotero flagged these two lines
 *  alone, the paper's seven "[n]" entries not at all). */
export function wvRefListIsFrontMatter(text: any): boolean {
    const t = String(text || "").trim();
    return /^\(?\s*(?:cite\s+(?:as|this(?:\s+article)?)\b|to\s+cite\b|citation\s*:|(?:submitted|received|accepted|revised|published(?:\s+online)?|available\s+online|article\s+history)\b|copyright\s*(?:©|\(c\)|\d{4})|©)/i.test(t)
        || /^this\s+(?:paper|article)\s+is\s+(?:associated\s+with|part\s+of)\b/i.test(t);
}

/** Words of an argument -- pronouns, auxiliaries, connectives -- that a
 *  reference's title seldom holds three of ("when the higher temperature is on
 *  the under side" holds none). */
const PROSE_WORDS = new Set(["we", "it", "that", "which", "there", "can", "could", "was", "were", "has", "have", "been", "be", "our",
    "these", "this", "however", "thus", "therefore", "moreover", "shown", "found", "seen"]);

/** A paragraph of the paper's text, not a reference (1.2.1-refs.8, the
 *  2026-11-20 survey's F9): no number of its own, 200 characters or more, two
 *  citations in the text's own form -- "Grove et al. (1964)", "Nishioka & Sat0
 *  (1974)" (an OCR'd zero), "(Taylor 1934" -- and three words of an argument.
 *  Zotero flagged two such paragraphs of an old JFM scan (Coutanceau & Bouard
 *  1977) as its reference list. A reference with two dated names ("Rayleigh,
 *  Lord (1916a). On convection currents ... Also Scientific papers (1920)")
 *  holds no such word; an author's initials, "Hinch EJ (1977)", are never a
 *  name here (the second letter is lower case). */
function isProse(text: string): boolean {
    const t = clean(text);
    if (t.length < 200 || wvRefListLabel(t)) return false;
    const inText = (t.match(/\b\p{Lu}\p{Ll}[\p{L}\d'’-]*(?:\s+et\s+al\.?)?\s*\(\s*\d{4,5}[a-z]?\s*[),;]/gu) || []).length
        + (t.match(/\(\s*(?:see\s+)?\p{Lu}[\p{Ll}'’-]+(?:\s+et\s+al\.?|\s+(?:and|&)\s+\p{Lu}[\p{Ll}'’-]+)?,?\s+(?:1[6-9]|20)\d\d[a-z]?/gu) || []).length;
    if (inText < 2) return false;
    const seen = new Set<string>();
    for (const w of t.toLowerCase().split(/[^\p{L}]+/u)) if (PROSE_WORDS.has(w)) seen.add(w);
    return seen.size >= 3;
}

function num(v: any): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
}

function textOf(n: any): string {
    if (!n || typeof n !== "object") return "";
    // A run's text with the accents and line-end hyphens the PDF's text layer lost
    // (lib/sdt-run-text.ts, 2026-12-11).
    if (typeof n.text === "string") return wvSdtRunText(n);
    const got = blockTexts && blockTexts.get(n);
    if (typeof got === "string") return got;
    const kids = Array.isArray(n.content) ? n.content : [];
    const inline = kids.some((c: any) => c && typeof c.text === "string");
    const t = kids.map(textOf).join(inline ? "" : " ");
    if (blockTexts) blockTexts.set(n, t);
    return t;
}

/** The blocks' texts while ONE wvRefList call runs, null outside it: its passes (the headings, the completion, the
 *  author-year list, the endnotes) each read the whole document's text, and nothing changes the structure between
 *  them (endnotes140, 2026-12-19). Never kept longer: a caller may change its structure between two calls. */
let blockTexts: Map<unknown, string> | null = null;

function rectsOf(n: any): number[][] {
    const pr = n && n.anchor && n.anchor.pageRects;
    const res: number[][] = [];
    if (!Array.isArray(pr)) return res;
    for (const r of pr) if (Array.isArray(r) && r.length >= 5) res.push([num(r[0]), num(r[1]), num(r[2]), num(r[3]), num(r[4])]);
    return res;
}

/** Text as read: Adobe's private-use small capitals and old-style figures
 *  (U+F761-F77A a-z, U+F730-F739 0-9) as the letters and digits they draw --
 *  an old JFM PDF sets its authors' names so ("S" + U+F761 U+F766 ... is
 *  "Saffman"), and nothing else reads them (1.2.1-refs.8) -- and spaces
 *  collapsed. */
function clean(s: string): string {
    return wvRefPuaRead(s).replace(/\s+/g, " ").trim();
}

/** Every block of `s` (not its inline runs) -> its place in reading order. */
function orderOf(s: any): Map<any, number> {
    const m = new Map<any, number>();
    if (!s || !Array.isArray(s.content)) return m;
    const stack: any[] = s.content.slice().reverse();
    let k = 0;
    while (stack.length) {
        const n = stack.pop();
        if (!n || typeof n !== "object" || typeof n.text === "string" || m.has(n)) continue;
        m.set(n, k++);
        if (Array.isArray(n.content)) for (let i = n.content.length - 1; i >= 0; i--) stack.push(n.content[i]);
    }
    return m;
}

/** `es` as handed out; with `s` (opts.cites), each with its places (lib/ref-cites.ts) from
 *  the `backRefs` of its blocks -- the blocks themselves are not kept. */
function strip(es: Ent[], s?: unknown): WvRefEntry[] {
    // Letter-spaced text closed up (lib/ref-spacing.ts; lspace, MJT 2026-12-11): the card, the
    // Crossref and Scholar queries and the matching all read the closed text.
    const texts = es.map((e) => wvRefUnspace(e.text, e.blocks));
    const cites = s ? wvRefCites(s, es.map((e) => (e.blocks || []).flatMap((b) => Array.isArray(b && b.backRefs) ? b.backRefs : [])), es.map((e) => e.label), texts) : null;
    return es.map((e, i) => {
        const o: WvRefEntry = { text: texts[i], rects: e.rects };
        if (e.label) o.label = e.label;
        const u = e.blocks ? linkOf(e.blocks, e.text) : "";
        if (u) o.url = u;
        if (cites && cites[i].length) o.cites = cites[i];
        if (e.notes) o.notes = e.notes;
        if (e.endnote) o.endnote = true;
        return o;
    });
}

/** The external link on the text of `blocks` that belongs to `text` (a run
 *  whose words are in it: an entry cut in two keeps its blocks, and the
 *  other part's link is not its own), http(s) only, a doi.org one first;
 *  "" when none. Internal links (`refs`: back to where the paper cites the
 *  entry, PLOS's numbers) never lead online and are not read. */
function linkOf(blocks: any[], text: string): string {
    let first = "";
    const flat = clean(text).replace(/\s+/g, "");
    for (const b of blocks) {
        for (const r of runsOf(b)) {
            const u = r && r.target && typeof r.target.url === "string" ? r.target.url : "";
            if (!u || !/^https?:\/\//i.test(u)) continue;
            const w = clean(wvSdtRunText(r)).replace(/\s+/g, "");
            if (!w || flat.indexOf(w) < 0) continue;
            if (/^https?:\/\/(?:dx\.)?doi\.org\//i.test(u)) return u;
            if (!first) first = u;
        }
    }
    return first;
}

/** The node a structure path ([i, j, ...] from the top) names. */
function nodeAt(s: any, ref: any): any {
    let n: any = s;
    for (const i of ref) n = n && n.content && n.content[i];
    return n;
}

/** What OCR left of a numbered entry's label at the start of a block: digits, or one or two of
 *  the lower-case letters OCR reads for digits ("26" read "og"; "o9", "2s"), then a space. Never
 *  a word: "in Smith, J. A., and Brown, B., eds., ..." goes on a book chapter (the refs1202
 *  review, round 2: any two characters that were no capital took "in", "by", "ed"). */
const CONT_LEAD = /^\s*(?:\d{1,3}|[\dogqszlb]{1,2})\s/u;
/** Editors or a translator after the part's authors, before any title: "Smith, J. A., and Brown,
 *  B., eds., ...", "Irvine, T. F., and Hartnett, J. P., editors, ...", "Drew, T. B., translator". */
const CONT_EDITORS = /,\s*\(?(?:eds?\.|editors?|edited|translators?|transl?\.|translated)\)?[,\s]/;
/** An entry that already lists several works under its number, the next after a semicolon:
 *  "39. Liu, K. S., ... (1974); Saville, G. J. chem. Soc. ..." (Rowlinson & Widom 1982, p.198). */
const MULTI_WORK = /;\s*(?:O['’]|Mc)?\p{Lu}\p{Ll}[\p{L}'’-]+,\s?\p{Lu}\./u;
/** An author as a numbered list's entry starts: a surname, its comma, initials, then a comma or
 *  "and" -- "Stock, B. J., ...", "Goodling, J. S., and Irey, R. K., ...". */
const CONT_AUTHOR = /^(?:O['’]|Mc)?\p{Lu}\p{Ll}[\p{L}'’-]+,\s?\p{Lu}\.(?:\s?-?\p{Lu}\.){0,3}(?=,|\s(?:and|&)\s)/u;

/** Does `part`, a block Zotero linked as the continuation (`nextPart`) of the entry read so far
 *  (`head`), start an entry of its own? (2026-12-02, MJT "Still some missing", Baumeister & Simon
 *  1973, J. Heat Transfer, a scan: Zotero's layout linked "og Stock, B. J., ..." -- entry 26,
 *  its label OCR'd "og", at the top of the next page -- to entry 25, and "Goodling, J. S., and
 *  Irey, R. K., ..." -- entry 30, its "30" put inside 29's line -- to entry 29: both lost.) Only
 *  in a numbered list, after an entry that is complete -- a year, then a full stop at its end --
 *  and when the part starts with a surname, its comma and initials (after OCR's label, CONT_LEAD):
 *  a real continuation -- an author list broken across a page ("25 Kautzky, D. E., and" |
 *  "Westwater, J. W., ...") -- follows an entry that has not ended. And only where the part's
 *  label shows (the refs1202 review, round 3: a book's editors or a translator named after the
 *  break, "25 Jones, ..., Vol. 4, 1967." | "Irvine, T. F., and Hartnett, J. P., editors, ...",
 *  split one entry in two): OCR's label before it (CONT_LEAD), the next number printed inside
 *  the entry before (ownLabel), or an entry before that lists several works already (MULTI_WORK:
 *  the part is one more of them). The refs1202 review, round 4 (a discussion's authors after the
 *  break, "25 Jones, ..., \"Boiling of Water at 26 Atmospheres,\" ... 1958." | "Rohsenow, W. M., and
 *  Westwater, J. W., discussion, pp. 1-5.", came out as a second 26 beside the real one): the part,
 *  with the parts after it (`rest`), holds a year of its own, as an entry does; and a part that would
 *  be written with the next number never is when the entries that follow carry it already
 *  (`nextTaken`). */
function ownStart(head: string, part: string, rest: string, nextTaken: (n: number) => boolean): boolean {
    const l = wvRefListLabel(head);
    if (!l || !YEAR_RX.test(head) || !/\.\s*$/.test(head)) return false;
    const lead = part.match(CONT_LEAD);
    if (!lead && !nextInside(l) && !MULTI_WORK.test(head)) return false;
    // Digits before the part's authors are its label only when they are the next number (fix round
    // 1: "... 1958, pp." | "12 Smith, A. B., and Brown, C., discussion 1959, p. 14.").
    if (lead && /^\s*\d+\s$/.test(lead[0]) && Number(lead[0]) !== l.n + 1) return false;
    if (!YEAR_RX.test(rest)) return false;
    if ((lead ? !/^\s*\d+\s$/.test(lead[0]) : nextInside(l)) && nextTaken(l.n + 1)) return false;
    const t = part.replace(CONT_LEAD, "");
    if (!CONT_AUTHOR.test(t)) return false;
    const authors = t.slice(0, Math.min(120, ...[t.search(/["“]/)].filter((k) => k >= 0)));
    return !CONT_EDITORS.test(authors);
}

/** Is the label after `l`'s printed inside its entry, before a capital ("... plenum: 30 New York,
 *  ...", Baumeister & Simon's 30) -- never inside a quoted title ("Boiling of Water at 26
 *  Atmospheres", the refs1202 review, round 4)? */
function nextInside(l: WvRefLabel): boolean {
    const bare = l.rest.replace(/["“][^"“”]*["”]/g, " ");
    return new RegExp("\\s" + (l.n + 1) + "\\s(?=\\p{Lu})", "u").test(bare);
}

/** The label a part ownStart split off is written with, before its text (the refs1202 review,
 *  round 2: the second work under one number lost its number, as compounds() writes it on each
 *  part): the next number when the part's own label is there as OCR read it (CONT_LEAD's letters,
 *  "og" for 26) or printed inside the entry before ("... plenum: 30 New York, ...", Baumeister &
 *  Simon's 30) -- else the entry before's number, one more work under it (MULTI_WORK: "39. Liu,
 *  ...; Lane, ..." | "Streett, W. B. and ..."). "" when the part's digits are its label already. */
function ownLabel(head: string, part: string): string {
    const l = wvRefListLabel(head);
    if (!l) return "";
    const lead = part.match(CONT_LEAD);
    if (lead && /^\s*\d+\s$/.test(lead[0])) return "";
    if (lead || nextInside(l)) return l.label.replace(String(l.n), String(l.n + 1));
    return l.label;
}

/** The blocks Zotero flagged `reference: true`, in document order, its
 *  front-matter lines and paragraphs of prose left out. */
function flaggedIn(s: any, order: Map<any, number>): Ent[] {
    const out: Ent[] = [];
    if (!s || !Array.isArray(s.content)) return out;
    // Every entry's first block Zotero flagged, in document order.
    const heads: unknown[] = [];
    const walk: unknown[] = s.content.slice().reverse();
    while (walk.length) {
        const n = walk.pop() as { text?: unknown; reference?: unknown; previousPart?: unknown; content?: unknown[] } | null;
        if (!n || typeof n !== "object" || typeof n.text === "string") continue;
        if (n.reference) {
            if (!Array.isArray(n.previousPart)) heads.push(n);
            continue;
        }
        if (Array.isArray(n.content)) for (let i = n.content.length - 1; i >= 0; i--) walk.push(n.content[i]);
    }
    const stack: any[] = s.content.slice().reverse();
    while (stack.length) {
        const n = stack.pop();
        if (!n || typeof n !== "object" || typeof n.text === "string") continue;
        if (n.reference) {
            if (!Array.isArray(n.previousPart)) {
                const chain = [n];
                let next = n.nextPart;
                for (let g = 0; Array.isArray(next) && g < 5; g++) {
                    const p = nodeAt(s, next);
                    if (!p) break;
                    chain.push(p);
                    next = p.nextPart;
                }
                // A part that starts an entry of its own begins a new one (ownStart), written with
                // its label (ownLabel): OCR's letters for it left out, digits kept.
                let parts: typeof chain = [];
                let label = "";
                const textOfParts = () => {
                    const texts = parts.map((b) => textOf(b));
                    if (parts[0] !== n) texts[0] = texts[0].replace(CONT_LEAD, (l: string) => (/^\s*\d/.test(l) ? l : ""));
                    return clean((label ? label + " " : "") + texts.join(" "));
                };
                const flush = () => {
                    if (!parts.length) return;
                    const text = textOfParts();
                    const blocks = parts;
                    parts = [];
                    label = "";
                    const rects = blocks.flatMap((b) => rectsOf(b));
                    const ks = blocks.map((b) => order.get(b)).filter((k): k is number => k !== undefined);
                    const k0 = order.get(blocks[0]);
                    const at = k0 === undefined ? -1 : k0;
                    const end = ks.length ? Math.max(at, ...ks) : at;
                    if (!wvRefListIsFrontMatter(text) && !isProse(text)) out.push({ text, rects, at, end, blocks });
                };
                // The numbers the next few entries Zotero flagged carry (ownStart's nextTaken).
                const nextTaken = (num: number) => {
                    const k = heads.indexOf(n);
                    return heads.slice(k + 1, k + 4).some((h) => { const hl = wvRefListLabel(clean(textOf(h))); return !!hl && hl.n === num; });
                };
                for (let i = 0; i < chain.length; i++) {
                    const p = chain[i];
                    const head = parts.length ? textOfParts() : "";
                    if (head && ownStart(head, clean(textOf(p)), clean(chain.slice(i).map((b) => textOf(b)).join(" ")), nextTaken)) {
                        const next = ownLabel(head, clean(textOf(p)));
                        flush();
                        label = next;
                    }
                    parts.push(p);
                }
                flush();
            }
            continue;
        }
        if (Array.isArray(n.content)) for (let i = n.content.length - 1; i >= 0; i--) stack.push(n.content[i]);
    }
    return out;
}

/** The blocks Zotero flagged `reference: true`, in document order (front
 *  matter left out). */
export function wvRefListFlagged(s: any): WvRefEntry[] {
    return strip(flaggedIn(s, orderOf(s)));
}

/** A block the reading goes past: page furniture (running heads, page
 *  numbers), figures, captions, equations set apart. */
function transparent(b: any): boolean {
    const f = b && b.flowClass;
    return f === "excluded" || f === "auxiliary" || ["image", "caption", "figure", "math"].includes(b && b.type);
}

interface Run {
    kind: WvRefLabel["kind"];
    titled: boolean;
    /** `empty`: a label printed alone, its text still to come (take()). */
    entries: Array<Ent & { n: number; cont: number; empty?: boolean }>;
    last: number;
    steps: number;
    seq: number;
}

/** A numbered reference list Zotero did not flag (see the head of this
 *  file), in document order; [] when there is none. */
export function wvRefListDetect(s: any): WvRefEntry[] {
    const order = orderOf(s);
    return strip(labelled(detectIn(s, order), order));
}

/** A label OCR misread, under a references heading (1.2.1-refsacc.1): a
 *  bracket or parenthesis whose closing mark came out as "1", "l", "I", "J"
 *  or "}" ("[11 G. T. Taylor" for [1], "[71 H. Schlichting" for [7] -- J.
 *  Res. NBS 1947), digits read as letters ("(I)", "(IO)", "(I I )" -- Rep.
 *  Prog. Phys. 1937). The reading `want` accepts (the run's next number),
 *  written as the label it is, or null. */
function ocrLabel(text: string, want: (n: number) => boolean): WvRefLabel | null {
    // A closing parenthesis alone after digits OCR read as letters or spaced apart (refsfix,
    // 2026-11-24; Akao et al. 1980, Trans. ISIJ, MJT's scan): "I)" for 1), "II )" for 11) -- a
    // letter among them or a space before the mark (plain "11)" is wvRefListLabel's).
    const e = text.match(/^\s*([0-9Il|](?:\s?[0-9Il|]){0,2})(\s?)\)(?=\s*\S)/);
    if (e && (/[Il|]/.test(e[1]) || /\s/.test(e[1] + e[2]))) {
        const n = Number(e[1].replace(/[Il|]/g, "1").replace(/\s+/g, ""));
        if (!(Number.isFinite(n) && n > 0 && want(n))) return null;
        return { n, kind: "paren", label: n + ")", rest: text.slice(e[0].length).replace(/^\s+/, "") };
    }
    // Since 1.2.1-citd.1 also S for 5 ("[S] SAVICP., The cooling of a hot surface ...", MJT's
    // 1966 Chem. Eng. Sci. scan, between [4] and [6]).
    const m = text.match(/^\s*([[(])\s*([0-9IlOS|](?:\s?[0-9IlOS|]){0,3})\s*([\])}1lIJ|])(?=\s*\S)/);
    if (!m) return null;
    const norm = (x: string) => Number(x.replace(/[Il|]/g, "1").replace(/O/g, "0").replace(/S/g, "5").replace(/\s+/g, ""));
    const cands = [norm(m[2])];
    if (/[1lI]/.test(m[3])) cands.push(norm(m[2] + m[3]));
    const n = cands.find((x) => Number.isFinite(x) && x > 0 && want(x));
    if (n === undefined) return null;
    const bracket = m[1] === "[";
    return { n, kind: bracket ? "bracket" : "paren", label: bracket ? "[" + n + "]" : "(" + n + ")", rest: text.slice(m[0].length).replace(/^\s+/, "") };
}

/** A paragraph that heads another part than the references: "Figure
 *  Captions:", "Tables", "Appendix A" (1.2.1-refsacc.1: an arXiv preprint of
 *  1994 prints its figure captions, numbered "1." and "2.", right after its
 *  author-year list). */
function otherPart(text: string): boolean {
    const t = String(text || "").trim();
    return t.length <= 40 && /^(?:figures?|fig\.|tables?|captions?|appendi(?:x|ces)|acknowledge?ments?)\b[^.]{0,30}$/i.test(t);
}

function detectIn(s: any, order: Map<any, number>): Ent[] {
    if (!s || !Array.isArray(s.content)) return [];
    const done: Ent[] = [];
    let cur: Run | null = null;
    let titled = false;
    /** Under the last references heading: a run has started; the items no run took before it. */
    let begun = false;
    let orphans: unknown[] = [];
    const heading = (t: boolean) => { titled = t; begun = false; orphans = []; };
    const ord = (n: any) => { const k = order.get(n); return k === undefined ? -1 : k; };
    let runs = 0;
    const close = () => {
        const r = cur;
        cur = null;
        if (!r) return;
        // A label alone whose text never came is no entry.
        r.entries = r.entries.filter((e) => !e.empty);
        if (!r.entries.length) return;
        // Under a references heading, a year an old scan's OCR damaged counts too (refkeys K3,
        // 2026-12-14: a 1950 technical note's scan read "l943", "19)47", "1 9 47'", "19 )48" -- 4 of its
        // 15 entries kept a whole year, the list was refused at TITLED_YEARS).
        const years = r.entries.filter((e) => YEAR_RX.test(e.text) || (r.titled && (hasYear(e.text) || OCR_BROKEN_YEAR.test(e.text)))).length;
        // Under a references heading one entry is a list when it has a year
        // (1.2.1-refsacc.1: APS Physics's one-reference viewpoints).
        if (r.entries.length < 2 && !(r.titled && years)) return;
        if (r.steps && r.seq / r.steps < SEQ_SHARE) return;
        // Under a heading too, some years (1.2.1-refsacc.1): not figure
        // captions numbered "1.", "2." after the list.
        if (r.titled && years / r.entries.length < TITLED_YEARS) return;
        if (!r.titled) {
            // No heading: at least MIN_BARE entries, most with a year -- any
            // numbering since 1.2.1-refs.7 ("(1)", "1.", AIP's glued
            // superscripts before 2019: no heading at all), a bare or glued
            // number only as a run 1, 2, 3, ... with (since 1.2.1-refsacc.1)
            // one step in ten skipped at most: a number the layout merged into
            // the entry before it (Phys. Fluids 2012, "8 S. V. Alekseenko ..."
            // holding 9).
            if (r.entries.length < MIN_BARE) return;
            if ((r.kind === "bare" || r.kind === "glued") && r.steps - r.seq > Math.floor(r.steps / 10)) return;
            if (years / r.entries.length < BARE_YEARS) return;
        }
        runs++;
        for (const e of r.entries) {
            if (done.length >= MAX_ENTRIES) break;
            done.push({ text: clean(e.text), rects: e.rects, at: e.at, end: e.end, run: runs, num: e.n, blocks: e.blocks });
        }
    };
    /** The label `text` starts with; in a run of glued numbers also the next
     *  number glued to a lower-case word ("28online database ...": AIP, 2016),
     *  which would otherwise end the run's strict 1, 2, 3, ... */
    const labelOf = (text: string): WvRefLabel | null => {
        const lab = wvRefListLabel(text);
        // A bare number an old scan's OCR misread, on a bare run under a references heading
        // (ocrBare): the run's next number only, before any other reading ("1S A. S..." for 18
        // would else read as a glued 1 and start a new run).
        if (cur && cur.titled && cur.kind === "bare" && !(lab && lab.kind === "bare" && lab.n > cur.last && lab.n <= cur.last + MAX_JUMP)) {
            const c = cur;
            const o = ocrBare(text, (n) => n > c.last && n <= c.last + MAX_JUMP);
            if (o) return o;
        }
        if (lab) return lab;
        if (cur && cur.kind === "glued") {
            const g = text.match(/^\s*(\d{1,3})(?=\p{Ll})/u);
            return g && Number(g[1]) === cur.last + 1 ? { n: Number(g[1]), kind: "glued", label: g[1], rest: text.slice(g[0].length) } : null;
        }
        // Under a references heading, a label OCR misread (ocrLabel): the
        // number that goes on the run, or one that may start it.
        if (cur ? cur.titled : titled) {
            const c = cur;
            return ocrLabel(text, (n) => (c ? (c.kind === "bracket" || c.kind === "paren") && n > c.last && n <= c.last + MAX_JUMP : n === 1));
        }
        // Without one (1.2.1-citd.1), only the very next number of a bracketed
        // run already going ("[4] ... [S] ... [6]").
        if (cur && (cur.kind === "bracket" || cur.kind === "paren")) {
            const c = cur;
            return ocrLabel(text, (n) => n === c.last + 1);
        }
        return null;
    };
    /** Labels printed alone in an item ("2)", "3)", "2) 3)", "[4]"; refsfix, 2026-11-24): each
     *  the run's next number and of its kind (brackets and parentheses only), nothing else in the
     *  item. Each goes on the run as an entry whose text is still to come (take() gives it the
     *  next items' text; close() drops one that got none). True when the item was that. */
    const aloneLabels = (it: any, text: string, c: Run): boolean => {
        if (c.kind !== "bracket" && c.kind !== "paren") return false;
        let t = clean(String(text || ""));
        if (!t || t.length > 24) return false;
        const got: WvRefLabel[] = [];
        let at = c.last;
        while (t) {
            const want = (n: number) => n > at && n <= at + MAX_JUMP;
            const probe = t + " X";
            const l = wvRefListLabel(probe) || ocrLabel(probe, want);
            if (!l || l.kind !== c.kind || !want(l.n)) return false;
            got.push(l);
            at = l.n;
            t = l.rest.replace(/\s*X$/, "").trim();
        }
        for (const l of got) {
            c.steps++;
            if (l.n === c.last + 1) c.seq++;
            c.entries.push({ text: l.label, rects: rectsOf(it), at: ord(it), end: ord(it), n: l.n, cont: 0, blocks: [it], empty: true });
            c.last = l.n;
        }
        return got.length > 0;
    };
    /** One item (a list item or a paragraph); false when it ends the run. */
    const take = (it: any, inList: boolean): boolean => {
        const text = textOf(it);
        const last = cur && cur.entries.length ? cur.entries[cur.entries.length - 1] : null;
        // Labels printed alone, their texts in the items after them, in order (refsfix,
        // 2026-11-24; Akao et al. 1980, Trans. ISIJ, MJT's scan: "2)", "3)", then "A. Moriyama:
        // ... 290.", "A. Moriyama and K . Araki: 533.", "Tetsu-to-Hagani, 64 ( 1978),"): the first
        // text item after them is the first label's, the next one the next label's, the rest
        // lines of the last -- never two entries' texts under one label.
        const waiting = cur ? cur.entries.find((e) => e.empty) : undefined;
        const give = (e: Ent & { cont: number; empty?: boolean }) => {
            e.text += " " + text;
            e.empty = false;
            e.rects.push(...rectsOf(it));
            e.blocks!.push(it);
            e.end = Math.max(e.end, ord(it));
        };
        if (Array.isArray(it.previousPart) && last) {
            give(waiting || last);
            return true;
        }
        if (cur && aloneLabels(it, text, cur)) return true;
        const lab = labelOf(text);
        // A label read through OCR's errors is written as the label it is.
        const own = lab && !wvRefListLabel(text) && (lab.kind === "bracket" || lab.kind === "paren") ? lab.label + " " + lab.rest : text;
        // A bare number, or one glued to the first initial (AIP): under a
        // references heading, or without one when it starts or goes on a run
        // of its own kind (close() then wants the evidence).
        const loose = lab && (lab.kind === "bare" || lab.kind === "glued");
        const allowed = lab && (!loose || titled || (cur && cur.titled) || !cur || cur.kind === lab.kind);
        if (lab && allowed) {
            if (cur && lab.kind === cur.kind && lab.n > cur.last && lab.n <= cur.last + MAX_JUMP) {
                cur.steps++;
                if (lab.n === cur.last + 1) cur.seq++;
                cur.entries.push({ text: own, rects: rectsOf(it), at: ord(it), end: ord(it), n: lab.n, cont: 0, blocks: [it] });
                cur.last = lab.n;
                return true;
            }
            if (lab.n === 1) {
                close();
                cur = { kind: lab.kind, titled, entries: [{ text: own, rects: rectsOf(it), at: ord(it), end: ord(it), n: lab.n, cont: 0, blocks: [it] }], last: lab.n, steps: 0, seq: 0 };
                begun = true;
                return true;
            }
            // The first number under a references heading is 2, and one item with a year came
            // between the heading and it: entry 1, whose number the OCR lost (an old scan read
            // "1 I. Newton" as "I I . N...").
            if (lab.n === 2 && !cur && titled && !begun && orphans.length === 1 && hasYear(textOf(orphans[0]))) {
                const o = orphans[0];
                cur = { kind: lab.kind, titled, entries: [{ text: textOf(o), rects: rectsOf(o), at: ord(o), end: ord(o), n: 1, cont: 0, blocks: [o] }, { text: own, rects: rectsOf(it), at: ord(it), end: ord(it), n: 2, cont: 0, blocks: [it] }], last: 2, steps: 1, seq: 1 };
                begun = true;
                orphans = [];
                return true;
            }
        }
        // No number of its own (or one out of order): the text of a label printed
        // alone before it, or a line split off the entry before it, inside a list or
        // under a references heading.
        if (waiting && (inList || cur!.titled)) {
            give(waiting);
            return true;
        }
        if (last && (inList || cur!.titled) && last.cont < MAX_CONT) {
            last.cont++;
            last.text += " " + text;
            last.rects.push(...rectsOf(it));
            last.blocks!.push(it);
            last.end = Math.max(last.end, ord(it));
            return true;
        }
        if (!cur && titled && !begun) orphans.push(it);
        return false;
    };
    // A list or paragraph Zotero classed as a side note (`auxiliary`) is read
    // when its number goes on the run or starts one (1.2.1-refs.8, the
    // survey's F2): Phys. Fluids 2011 has its references 1-5 in such a list,
    // Phys. Rev. E 2023 its [1] in such a paragraph at a page foot; passed by
    // otherwise, as page furniture is.
    const fits = (b: any): boolean => {
        if (b.flowClass !== "auxiliary" || (b.type !== "list" && b.type !== "paragraph")) return false;
        const first = b.type === "list" ? (Array.isArray(b.content) ? b.content.find((x: any) => x && typeof x === "object") : null) : b;
        const lab = first ? labelOf(textOf(first)) : null;
        if (!lab) return false;
        return cur ? lab.kind === cur.kind && lab.n > cur.last && lab.n <= cur.last + MAX_JUMP : lab.n === 1;
    };
    for (const b of s.content) {
        if (!b || typeof b !== "object" || (transparent(b) && !fits(b))) continue;
        const text = b.type === "list" ? "" : textOf(b);
        if (b.type === "heading") {
            close();
            heading(wvRefListIsTitle(text));
            continue;
        }
        if (b.type === "paragraph" && wvRefListIsTitle(text)) {
            close();
            heading(true);
            continue;
        }
        if (b.type === "paragraph" && otherPart(text)) {
            close();
            heading(false);
            continue;
        }
        if (b.type === "list" && Array.isArray(b.content)) {
            for (const it of b.content) {
                if (!it || typeof it !== "object") continue;
                if (!take(it, true)) close();
            }
            continue;
        }
        // A block Zotero set as preformatted text reads as a paragraph (refkeys K3, 2026-12-14: the same
        // scan's entries 15 and 16, set in one such block between two lists, closed its list at 14).
        if (b.type === "paragraph" || b.type === "preformatted") {
            if (!take(b, false)) close();
            continue;
        }
        close();
    }
    close();
    return done;
}

/** A year an old scan's OCR broke apart with a space or a stray bracket ("19)47", "19 )48", "1 9 47",
 *  "19 45"): counted only as a numbered list's evidence under a references heading (detectIn). */
const OCR_BROKEN_YEAR = /(?<![\d.])1\s?[6-9]\s?[)\]]?\s?\d\s?\d(?![\d])/;

/** A bare label an old scan's OCR misread (refkeys K3, 2026-12-14, a 1967 review's scan: "1S" for
 *  18, "SO" for 50, "2U" for 20, "'26" and ". 39" after a stray mark, "13-E." with a dash): O and U
 *  read 0, I, l and i read 1, S reads 5 or 8; the reading `want` accepts (the run's next number,
 *  detectIn), or null. A token of letters alone needs two of them and an author after it (an initial,
 *  misread too -- "SO I3 . V . DERYAGUIN" --, or a name and its comma): "Il Nuovo Cimento 12, 345
 *  (1958)." goes on the entry before (review of the K3 rounds, 2026-12-16). */
function ocrBare(text: string, want: (n: number) => boolean): WvRefLabel | null {
    const m = String(text || "").match(/^\s*(?:['’‘`:.,]\s?)?([0-9OUIliS]{1,3})(?=\s+\p{Lu}|-\p{Lu})/u);
    if (!m || (!/\d/.test(m[1]) && m[1].length < 2)) return null;
    // Letters alone that start with a zero ("US Patent, 1950", 05 or 08) are a word (review of 1.4.0, 2026-12-18).
    if (/^[OU]\D*$/.test(m[1])) return null;
    if (!/\d/.test(m[1]) && !/^[\s-]+\p{Lu}(?:[\p{Lu}\d]?\s?\.|[\p{L}'’-]*,)/u.test(text.slice(m[0].length))) return null;
    let reads = [""];
    for (const ch of m[1]) {
        const alt = /\d/.test(ch) ? [ch] : /[OU]/.test(ch) ? ["0"] : /[Ili]/.test(ch) ? ["1"] : ["5", "8"];
        reads = reads.flatMap((r) => alt.map((a) => r + a));
    }
    const n = reads.map(Number).find((x) => x > 0 && want(x));
    if (n === undefined) return null;
    return { n, kind: "bare", label: String(n), rest: text.slice(m[0].length).replace(/^[\s-]+/, "") };
}

/** An author-year entry's year, right after the authors' initials, that an old scan's OCR spaced
 *  apart, then its full stop (2026-12-02, MJT "Still many references missed here", Prosperetti &
 *  Oguz 1993, Annu. Rev. Fluid Mech., a scan: "Batchelor, G. K. 1 967. An Introduction ...",
 *  "Guo, Y. P., Ffowcs Williams, J. E. 1 99 1 . A theoretical ...", "Mallock, A. 1 9 1 9.
 *  Sounds ...", "Harlow, F . H . , Shannon, J . P . 1 967a. Dis tortion ..."; read as no year,
 *  such an entry started none: it was joined to the entry before, or lost before the first). */
const AY_SPACED_YEAR = /(?<=\p{Lu}\s?\.\s?)((?:1\s?[6-9]|2\s?0)\s?\d\s?\d)(?=[a-z]?\s?\.(?:\s|$))/u;

/** `t` with AY_SPACED_YEAR's year, in its first 200 characters, written as printed ("1967"). */
function ayYearFix(t: string): string {
    const m = t.slice(0, 200).match(AY_SPACED_YEAR);
    if (!m || !/\s/.test(m[1])) return t;
    return t.slice(0, m.index!) + m[1].replace(/\s+/g, "") + t.slice(m.index! + m[1].length);
}

/** A surname with one capital inside ("McLeish", "MacKay", "O'Brien", "DeBoer"), a comma, initials. */
const INNER_CAPITAL = /^\p{Lu}[\p{Ll}'’]{1,4}\p{Lu}\p{Ll}[\p{Ll}'’-]*,\s*\p{Lu}\./u;

/** Does `text` start an author-year entry: a surname and initials, then a
 *  year within its first 200 characters? "Acrivos, A., and T. S. Lo, 1978,
 *  J. Fluid Mech. ..." (Rev. Mod. Phys.), "de Bruijn, R. A., 1993", "Eggers J,
 *  Villermaux E (2008) ...", an old JFM scan's small capitals as OCR'd:
 *  "CRAPPER,G. D. 1957 ...", "LONGUET-HIQGINMS., S. 1983 ...". Not a
 *  number first (a numbered list is read otherwise), not "In SI units ..."
 *  (two capitals need a comma after them). `plainYear`: a year printed as one number only, as Zotero
 *  reads one (not ayYearFix's). */
function ayStart(text: string, plainYear = false): boolean {
    // Composed (1.2.1-refsacc.1): "C" + a combining cedilla is "Ç" ("ÇELIK, B. 2011").
    const t0 = String(text || "").normalize("NFC").replace(/^[\s*•·]+/u, "");
    const t = plainYear ? t0 : ayYearFix(t0);
    const y = t.slice(0, 200).search(YEAR_RX);
    if (y < 0 || /^\d/.test(t)) return false;
    // A CJK name first (1.2.1-citd.1): "龙花楼, 屠爽爽. 2017. 论乡村重构[J]", "中谷 友樹（2011）．
    // 健康と場所", "김윤미, 이지현 (2014)" -- a name of one to six characters (a space within
    // allowed), a separator, the year in the first 60 characters.
    if (CJK_START.test(t)) return y <= 60;
    // A given name written out, the year in brackets after the names (1.2.1-citd.1): French,
    // Italian, Spanish humanities lists, "Ayres-Bennett, Wendy (1987), Vaugelas and ...",
    // "Bauer, Laurie et Peter Trudgill (dir.) (1998), Language Myths".
    if (/^\p{Lu}[\p{Ll}'’-]+(?:[\s-]\p{Lu}[\p{Ll}'’-]+){0,2},\s+\p{Lu}[\p{Ll}'’-]+(?:[\s-]\p{Lu}[\p{Ll}'’.-]*){0,3}(?:\s+(?:et|and|und|e|y|&)\s+\p{Lu}[\p{Ll}'’-]+(?:\s+\p{Lu}[\p{Ll}'’-]+){0,2})?\s*(?:\((?:dir|éd|ed|eds|coord|Hrsg|a cura di)\.?\)\s*)?\(\s*(?:1[6-9]|20)\d\d[a-z]?\s*\)/u.test(t)) return true;
    if (/^\p{Lu}[\p{Lu}'’-]{2,}(?=[\s,.;&\d])/u.test(t)) return true;
    // A surname with a capital inside (refs1202 fix round 1, 2026-12-02; Leibovich 1983, Annu. Rev. Fluid
    // Mech.: "McLeish, W. 1968. On the mechanisms ...", "O'Brien, J. J. 1971. ..."), its initials, and a
    // title after the year -- never a publisher that ends a wrapped line ("McGraw-Hill, N. Y. 1965.").
    if (INNER_CAPITAL.test(t) && (t.slice(y + 4).match(/\p{L}/gu) || []).length >= 8) return true;
    // The three lost-letter starts below go on, after their first initial, the way an author list does:
    // another initial (hyphenated too, "J.-N."), a comma, ";", "&", a bracket, "and" / "et", a year, or the
    // end. A title cut at a page and set before its journal reads the same up to there ("Arctic sea ice,
    // J. Geophys. Res., 106, ..., doi:10.1029/2001JC...", the year in its DOI): without the test the piece
    // Zotero linked to its head started an entry of its own (xloop merge review, 2026-12-13).
    // A surname cut by a lost letter (xloop 2026-12-13, a font whose "c" maps to no text: "Ash roft, N. W.,
    // and N. D. Mermin, 1976", "Astrakhar hik, G. E., ..."): a capital word, one lower-case piece, a comma,
    // an initial.
    // A double-barrelled one cut the same way, once or twice, on either side of its hyphen ("Muñoz-Ro jas,
    // F.", xloop round 9; "Gea-Bana lo he, J.", "San hez-Palen ia, L.", round 10), or with a capital inside
    // ("DeMar o, B.").
    if (/^\p{Lu}[\p{Ll}'’]+(?:\p{Lu}[\p{Ll}'’]*)?(?:-\p{Lu}?[\p{Ll}'’]*)*(?: \p{Ll}[\p{Ll}'’]*(?:-\p{Lu}?[\p{Ll}'’]*)*){1,2},\s+\p{Lu}\s?\.(?=\s*(?:\p{Lu}\s?\.|-\s?\p{Lu}|[,;&(]|and\b|et\b|\d|$))/u.test(t) && y <= 200) return true;
    // ... or split after its capital, the same font's kerning ("F asolino, A., J. H. Los, and M. I.
    // Katsnelson, 2007", "V ozmediano, M. A. H."), a "Mc" whose "c" was lost ("M Cann, E., 2006"), once more
    // by a lost letter ("S hro eder, P . R."): read as no start, one such line set as a paragraph closed the
    // list (Castro Neto et al. 2009 RMP arXiv: its list stopped at "Esquinazi", page 49 of 55; xloop
    // rounds 8-9).
    if (/^\p{Lu} \p{Lu}?\p{Ll}[\p{Ll}'’-]*(?: \p{Ll}[\p{Ll}'’-]*)?,\s+\p{Lu}\s?\.(?=\s*(?:\p{Lu}\s?\.|-\s?\p{Lu}|[,;&(]|and\b|et\b|\d|$))/u.test(t) && y <= 200) return true;
    // ... or kerned apart from its comma ("Brey , L., and H. F ertig, 2006a", "Ostrovsky , P . M.").
    if (/^\p{Lu}[\p{Ll}'’-]+ ,\s+\p{Lu}\s?\.(?=\s*(?:\p{Lu}\s?\.|-\s?\p{Lu}|[,;&(]|and\b|et\b|\d|$))/u.test(t) && y <= 200) return true;
    // OCR's "1." for a first initial I. before another initial (2026-12-02, Prosperetti & Oguz 1993:
    // "Heindsmann, 1. E., Smith, R. H., Arneson, A. D. 1 955. Effect of rain ...").
    // A particle inside the surname ("Sá de Melo, C. A. R.", "Vázquez de Parga, A. L."; xloop round 12).
    return /^(?:(?:van|von|de|der|den|del|della|di|du|da|le|la|ter|dos|das|el|al)\s+){0,3}\p{Lu}[\p{Ll}'’-]+(?:[\s-]\p{Lu}[\p{Ll}'’-]+|\s(?:de|da|do|dos|das|del|della|di|van|von|der|den|ter)\s\p{Lu}[\p{Ll}'’-]+(?=,\s+\p{Lu}\.)){0,2}(?:,?\s+\p{Lu}\.|,\s*\p{Lu}{1,3}(?=[\s,.;:])|\s+\p{Lu}{1,3},|,\s+1\.\s?\p{Lu}\.)/u.test(t);
}

/** A line that only ends an entry: a volume and pages, an article number, "(pages 4)", "URL" --
 *  60 characters at most, a digit followed by a comma or a full stop, at most 8 letters, and no
 *  entry of its own. A page's folio ("48") has no comma or stop after its digits. The digit may close
 *  an issue's bracket first ("93 (16), 160401 (pages 4), URL": the list of Bloch et al. 2008 RMP
 *  arXiv stopped there, at its 32nd entry of 543; xloop round 10). */
function ayTail(text: string): boolean {
    const t = String(text || "").trim();
    return t.length > 0 && t.length <= 60 && /\d\)?\s*[,.]/.test(t) && (t.match(/\p{L}/gu) || []).length <= 8 && !ayStart(t);
}

/** A heading that opens the part after the list, by its words ("Further reading", "Appendix 1.",
 *  "Table 1.") or its number ("6. Notes"): never the end of the last entry, though it is as short as
 *  one ("143 , 77.") -- "... London: Routledge" read "... Routledge Further reading" (review of 1.4.0,
 *  2026-12-18). */
const PART_HEAD = new RegExp("^(?:\\d{1,2}(?:\\.\\d{1,2})*[.)]?\\s+)?(?:further reading|acknowledge?ments?|author(?:s['’]?)? (?:contributions?|information|note)"
    + "|about the authors?|data availability|funding|competing interests?|conflicts? of interests?|supplementary (?:materials?|information|data)|supporting information"
    + "|additional information|notes?|footnotes|endnotes|glossary|index|abbreviations|discussion|conclusions?|introduction|figure captions|tables|figures"
    + "|remerciements|danksagung|agradecimientos|anhang)\\s*[.:]?$|^(?:appendi(?:x|ces)|annex(?:e|es)?|tables?|figures?|fig\\.|box|chapter|section)\\b", "i");
const NUMBERED_HEAD = /^\d{1,2}(?:\.\d{1,2})*[.)]?\s+\p{Lu}[\p{L}\s&'’-]*$/u;
function partHead(text: string): boolean {
    const t = String(text || "").trim();
    return PART_HEAD.test(t) || NUMBERED_HEAD.test(t);
}

/** An author-year reference list Zotero did not flag (1.2.1-refs.8, the
 *  2026-11-20 survey's F7), in document order; [] when there is none.
 *  Only under a references heading, until the next heading: five entries or
 *  more (ayStart), most with a year. A line that does not start an entry
 *  joins the one before it in its list (MAX_CONT at most), a paragraph only
 *  a paragraph's. Old JFM scans OCR a list column by column -- first all the
 *  entries' first lines, then all their second lines (Longuet-Higgins 1990)
 *  -- so a list with three first lines or more followed by three lines or
 *  more that start none keeps its first lines alone; a list that starts no
 *  entry at all is not joined to anything. */
function authorYearIn(s: any, order: Map<any, number>, cut: number): Ent[] {
    if (!s || !Array.isArray(s.content)) return [];
    const done: Ent[] = [];
    const ord = (n: any) => { const k = order.get(n); return k === undefined ? -1 : k; };
    let titled = false;
    let cur: Array<Ent & { cont: number; para: boolean }> | null = null;
    let runs = 0;
    const close = () => {
        const r = cur;
        cur = null;
        if (!r || r.length < MIN_BARE) return;
        if (r.filter((e) => YEAR_RX.test(e.text)).length / r.length < BARE_YEARS) return;
        runs++;
        for (const e of r) {
            if (done.length >= MAX_ENTRIES) break;
            done.push({ text: clean(e.text), rects: e.rects, at: e.at, end: e.end, run: 100000 + runs, blocks: e.blocks, spaced: e.spaced });
        }
    };
    // An OCR-spaced year written as printed (ayYearFix), so that the list's share of years and
    // the matcher read it.
    const begin = (it: any, para: boolean, text?: string) => {
        const t = text || textOf(it);
        cur!.push({ text: ayYearFix(t), rects: rectsOf(it), at: ord(it), end: ord(it), blocks: [it], cont: 0, para, spaced: ayYearFix(t) !== t && !ayStart(t, true) });
    };
    // "The same authors, another year" (1.2.1-refsacc.1): ". 1991b, ApJ, 371,
    // L73" or "———, 1991" after "Iglesias, C. A., & Rogers, F. J. 1991a, ApJ,
    // 371, 408" -- an entry of its own, the authors before written in.
    const ditto = (t: string): string | null => {
        const last = cur && cur.length ? cur[cur.length - 1] : null;
        const m = String(t || "").match(/^\s*(?:[—–_.-]{1,6}\s*,?\s*)(?=\(?(?:1[6-9]|20)\d\d[a-z]?\b)/);
        if (!m || !last) return null;
        const y = last.text.search(YEAR_RX);
        const who = y > 0 ? wvTrimTrailing(last.text.slice(0, y), WHITE_CHARS + ",(") : "";
        return who ? who + " " + t.slice(m[0].length) : null;
    };
    const join = (it: any, force: boolean) => {
        const last = cur && cur.length ? cur[cur.length - 1] : null;
        if (!last || (!force && last.cont >= MAX_CONT)) return;
        if (!force) last.cont++;
        last.text += " " + textOf(it);
        last.rects.push(...rectsOf(it));
        last.blocks!.push(it);
        last.end = Math.max(last.end, ord(it));
    };
    // The end of the entry before, then the next entry, in one block ("269 , 198. Anderson, P. W., 1958a,
    // Phys. Rev."): joined to that entry, which ayParts() cuts at the new authors.
    const tailLead = (t: string): boolean => {
        const m = String(t || "").match(/^\s*\d{1,4}\s*(?:\([^()]{1,12}\))?\s*,\s*[A-Za-z]?\d{1,7}\s*\.\s+(?=\p{Lu})/u);
        return !!m && ayStart(t.slice(m[0].length));
    };
    for (const b of s.content) {
        if (!b || typeof b !== "object" || transparent(b)) continue;
        if (ord(b) <= cut) continue;
        const text = b.type === "list" ? "" : textOf(b);
        // The end of the entry before, alone on its line ("143 , 77.", "(20), 200404 (pages 4), URL"),
        // even when Zotero typed it a heading: it joins that entry and the list goes on (xloop
        // 2026-12-13, Bloch et al. 2008 RMP arXiv: the list closed at its fifth entry).
        const part = b.type === "heading" && partHead(text);
        if (titled && cur && cur.length && !part && ayTail(text) && (b.type === "heading" || b.type === "paragraph")) {
            join(b, true);
            continue;
        }
        // The rest of a journal's name typed a heading ("Tanatar, B., ..., 2002, Physi s" | "Letters" |
        // "302 , 131."): joins an entry that stops on a word, its year read; a list's next heading comes after
        // an entry that ended (Bloch et al. 2008 RMP arXiv, page 82; xloop round 10). Never a heading in
        // capitals or with a colon, nor after an entry ending on its web address: "TO CITE THIS ARTICLE:"
        // after ".../index.html" read the paper's own citation as an entry (Brysbaert 2026, J. Cognition).
        if (titled && cur && cur.length && b.type === "heading" && !part && text.length <= 40 && !/[\d:]/.test(text) && /\p{Ll}/u.test(text) && text.split(/\s+/).length <= 4 && !wvRefListIsTitle(text)) {
            const lt = cur[cur.length - 1].text.trim();
            if (/\p{L}$/u.test(lt) && YEAR_RX.test(lt) && !/(?:https?:|www\.|\/)\S*$/i.test(lt)) {
                join(b, true);
                continue;
            }
        }
        if (b.type === "heading" || (b.type === "paragraph" && wvRefListIsTitle(text))) {
            close();
            titled = wvRefListIsTitle(text);
            if (titled) cur = [];
            continue;
        }
        if (!titled || !cur) continue;
        if (b.type === "list" && Array.isArray(b.content)) {
            const items = b.content.filter((x: any) => x && typeof x === "object");
            // A continuation Zotero linked, unless it starts an entry itself
            // (1.2.1-refsacc.1: "ÇELIK, B. 2011 ..." tied to the "– 2000."
            // line before it, Antiquity 2023).
            const own = (it: any) => Array.isArray(it.previousPart) && !ayStart(textOf(it));
            const st = items.map((it: any) => !own(it) && ayStart(textOf(it)));
            const starts = st.filter(Boolean).length;
            const lastStart = st.lastIndexOf(true);
            const others = items.filter((it: any, i: number) => !st[i] && !own(it)).length;
            const trailing = items.slice(lastStart + 1).filter((it: any) => !own(it)).length;
            const scrambled = starts >= 3 && trailing >= 3 && trailing >= 0.7 * others;
            items.forEach((it: any, i: number) => {
                const dt = !own(it) && !st[i] ? ditto(textOf(it)) : null;
                if (own(it)) join(it, true);
                else if (st[i]) begin(it, false);
                else if (dt) begin(it, false, dt);
                else if (starts && !scrambled) join(it, false);
                // A list that starts no entry, made of the entry before's end ("269 , 198. Anderson, P. W.,
                // 1958a, Phys. Rev." | "109 (5), 1492."): joins it -- dropped, both works lost their volume
                // and page (Bloch et al. 2008 RMP arXiv, page 74; xloop round 13).
                else if (!starts && cur!.length && (ayTail(textOf(it)) || tailLead(textOf(it)))) join(it, true);
            });
            continue;
        }
        if (b.type === "paragraph") {
            const last = cur.length ? cur[cur.length - 1] : null;
            const dt = ditto(text);
            if (Array.isArray(b.previousPart) && last && !ayStart(text)) join(b, true);
            else if (ayStart(text)) begin(b, true);
            else if (dt) begin(b, true, dt);
            // An entry after the stop that ends the one before (". Simula, T. P., and P. B. Blakie, 2006": the
            // web address before it ends the line; Bloch et al. 2008 RMP arXiv, page 81; xloop round 10).
            else if (last && /^[.,;]\s+\p{Lu}/u.test(text) && ayStart(text.replace(/^[.,;]\s+/, ""))) begin(b, true, text.replace(/^[.,;]\s+/, ""));
            else if (last && tailLead(text)) join(b, true);
            else if (last && last.para && text.length < 300 && !isProse(text)) join(b, false);
            // A bare piece of the entry before, set alone ("76" then ", 041403(R)." after "Mallet, ...,
            // Phys. Rev. B": a volume with no comma is no ayTail), joins it and the list goes on (Castro
            // Neto et al. 2009 RMP arXiv, page 51; xloop round 8).
            else if (last && text.length <= 24 && /\d/.test(text) && (text.match(/\p{L}/gu) || []).length <= 3) join(b, true);
            // ... and so does the entry's web address set alone ("http://link.aps.org/abstra t/PRL/v98/e200404",
            // Bloch et al. 2008 RMP arXiv, page 75; xloop round 10).
            else if (last && text.length <= 200 && /^(?:https?:\/\/|www\.)\S/i.test(text)) join(b, true);
            else if (last) { close(); titled = false; }
            continue;
        }
        close();
        titled = false;
    }
    close();
    return done;
}

/** Does an unflagged block between two flagged entries read as a reference:
 *  a year, and a DOI, a volume and page ("885:A33", "32, 041705") or "et
 *  al."? (An annotation -- "The authors study the impact of ..." -- has
 *  neither.) Its text without the stray marks before the authors ("* .
 *  Zhang JM"), or null. */
function gapEntry(text: string): string | null {
    const t = clean(text).replace(/^[\s*.•·,;:]+/, "");
    if (t.length < 30 || t.length > 1500) return null;
    // A CJK name may start it too (1.2.1-citd.1).
    if (!/^[\p{Lu}\d[(]/u.test(t) && !CJK_START.test(t)) return null;
    if (!/(?<!\d)(1[6-9]\d\d|20\d\d)(?!\d)/.test(t)) return null;
    const doi = /\b10\.\d{4,9}\/\S+/.test(t);
    const vp = /(?<![\d.])\d{1,4}\s*(?:\([^()]{1,12}\))?\s*[,:]\s*(?:pp?\.\s*)?[A-Za-z]?\d{1,7}(?!\d)/.test(t);
    return doi || vp || ET_AL.test(t) ? t : null;
}

/** "et al." and its equivalents (1.2.1-citd.1): German "u. a.", Russian "и др.", French "et
 *  coll.", Spanish / Italian / Portuguese "y col.", "e col.", "y otros", "e altri", "e outros",
 *  Polish "i in.", Czech "a kol.", Chinese 等, Japanese ほか, Korean 외. */
const ET_AL = /\bet\s+al\b|\bu\.\s?a\.|(?<!\p{L})и\s+др\.|\bet\s+coll?\.|\b[ey]\s+cols?\.|\by\s+otros\b|\be\s+altri\b|\be\s+outros\b|\bi\s+in\.|\ba\s+kol\.|[,，、]\s*等|ほか|\s외[\s.,]/iu;

/** A CJK name at the start of an entry: one to six characters, a space within allowed, then a
 *  separator (comma, ideographic comma, middle dot, stop, an opening bracket, a space). */
const CJK_START = /^[\p{Script=Han}\p{Script=Hangul}\p{Script=Katakana}\p{Script=Hiragana}]{1,6}(?:\s[\p{Script=Han}\p{Script=Hangul}]{1,4})?\s*[,，、・.．(（\s]/u;

/** The blocks with text of their own (paragraphs, list items), in reading
 *  order, with their place. */
function leaves(_s: any, order: Map<any, number>): Array<{ n: any; at: number }> {
    const out: Array<{ n: any; at: number }> = [];
    for (const [n, at] of order) {
        if (n.type !== "paragraph" && n.type !== "listitem") continue;
        const kids = Array.isArray(n.content) ? n.content : [];
        if (!kids.some((c: any) => c && typeof c.text === "string")) continue;
        out.push({ n, at });
    }
    return out.sort((a, b) => a.at - b.at);
}

/** The largest gap (in blocks) between two flagged entries that is looked into. */
const MAX_GAP = 12;

/** Whether the numbered run `es` is the paper's own list although Zotero flagged few of its entries (reflist327,
 *  2026-12-24). Zotero flags a list block by block, a block a page: of a letter's 56 references on four pages only
 *  one page's, 15 (27 %), and the supplement's 24 -- 39 entries read, not 80, and nothing said so. What the entries
 *  are tells it from another article's list, not how many are flagged:
 *  - one numbering from 1 on, one step in ten skipped at most (detectIn's own rule for bare numbers);
 *  - the flagged entries are a stretch of it, each next to the one before: a block of this list; or the next
 *    flagged entry after the run has the run's next number, in square brackets both: the list goes on in Zotero's
 *    block (a figure's words between two pages of a list ended the run at [27], [28] to [75] flagged). Brackets
 *    only: "1." to "5." at a page's foot, "6." on the next page, are footnotes;
 *  - it is not where a journal prints another article's list: on the first page before the paper's title (`cut`;
 *    anywhere on that page when the title was not found), or on the last page after a list of the paper's. */
function oneList(es: Ent[], flagged: Ent[], all: Ent[], order: Map<unknown, number>, cut: number): boolean {
    if (es.length < 2 || es[0].num !== 1 || !es[0].rects.length) return false;
    let skipped = 0;
    for (let k = 1; k < es.length; k++) if (es[k].num !== es[k - 1].num! + 1) skipped++;
    if (skipped > Math.max(1, Math.floor((es.length - 1) / 10))) return false;
    const heads = new Set(flagged.map((e) => e.at));
    const own = es.map((e, k) => (heads.has(e.at) ? k : -1)).filter((k) => k >= 0);
    const end = es[es.length - 1];
    const next = own.length ? undefined : flagged.find((e) => e.at > end.end);
    const a = wvRefListLabel(end.text), b = next && wvRefListLabel(next.text);
    const goesOn = !!a && !!b && a.kind === "bracket" && b.kind === "bracket" && b.n === end.num! + 1;
    if (!goesOn && (own.length < 2 || own[own.length - 1] - own[0] !== own.length - 1)) return false;
    const page = es[0].rects[0][0];
    if (cut >= 0 ? es[0].at <= cut : page < 1) return false;
    let last = 0;
    for (const n of order.keys()) for (const r of rectsOf(n)) if (r[0] > last) last = r[0];
    return page < last || !all.concat(flagged).some((e) => e.at < es[0].at);
}

/** Zotero's flagged entries completed: a numbered list read here that runs
 *  through them adds the entries it holds that Zotero did not flag (the run
 *  must cover at least half of the flagged ones: then it is the same list),
 *  and an unflagged block between two flagged entries of the same or the
 *  next page that reads as a reference is one (see the head of this file). */
function completed(s: any, order: Map<any, number>, flagged: Ent[], cut: number): Ent[] {
    const covered = new Set<number>();
    const mark = (e: Ent) => { for (let k = e.at; k <= e.end; k++) covered.add(k); };
    for (const e of flagged) mark(e);
    let out = flagged.slice();
    // Numbered runs, and since 1.2.1-refs.8 author-year ones (Rev. Mod. Phys.
    // 1997: the first page of its list under REFERENCES not flagged, the rest
    // flagged).
    const all = detectIn(s, order).concat(authorYearIn(s, order, cut));
    // Run by run: one that holds flagged entries (at least 2, and 30 % of
    // its own) is this list; another one (a previous article's list on page 1
    // of an old Science or Nature PDF: the 2026-11-20 survey) is not added.
    // An unflagged entry with an OCR-spaced year counts for nothing in that share: Zotero reads no
    // such year, so it could not have flagged it (refs1202 fix round 1, 2026-12-02: Stone 1994, Annu. Rev. Fluid
    // Mech., 11 flagged of 22 became 15 of 64, and the run with its entries was dropped).
    const take = new Set<number>();
    const per = new Map<number, { n: number; inside: number }>();
    for (const e of all) {
        const p = per.get(e.run!) || { n: 0, inside: 0 };
        const inside = covered.has(e.at);
        if (inside || !e.spaced) p.n++;
        if (inside) p.inside++;
        per.set(e.run!, p);
    }
    // Fewer than 30 %: a numbered run may still show by itself that it is this list (oneList).
    // An author-year run (under a references heading) that starts on page 3 or later holds no other
    // article's list: 2 flagged entries in it are enough (xloop 2026-12-13, Castro Neto et al. 2009 RMP
    // arXiv: 9 flagged of its ~420, the rest unflagged).
    const firstPage = new Map<number, number>();
    for (const e of all) if (!firstPage.has(e.run!)) firstPage.set(e.run!, e.rects.length ? e.rects[0][0] : 0);
    for (const [id, p] of per) if ((p.inside >= 2 && (p.inside >= 0.3 * p.n || (id >= 100000 && (firstPage.get(id) || 0) >= 2))) || oneList(all.filter((e) => e.run === id), flagged, all, order, cut)) take.add(id);
    const run = all.filter((e) => take.has(e.run!));
    if (run.length) {
        for (const e of run) {
            // Not one Zotero has, nor one that took a flagged block as a
            // continuation (its text would hold that entry's too).
            let clash = false;
            for (let k = e.at; k <= e.end && !clash; k++) clash = covered.has(k);
            if (clash) continue;
            out.push(e);
            for (let k = e.at; k <= e.end; k++) covered.add(k);
        }
        out.sort((a, b) => a.at - b.at);
    }
    // Between two entries: unflagged blocks that read as references.
    const ls = leaves(s, order);
    const added: Ent[] = [];
    for (let k = 0; k + 1 < out.length; k++) {
        const a = out[k], b = out[k + 1];
        const pa = a.rects.length ? a.rects[0][0] : NaN, pb = b.rects.length ? b.rects[0][0] : NaN;
        if (!(Math.abs(pb - pa) <= 1)) continue;
        const gap = ls.filter((x) => x.at > a.end && x.at < b.at && !covered.has(x.at));
        if (!gap.length || gap.length > MAX_GAP) continue;
        for (const x of gap) {
            if (x.n.reference || transparent(x.n)) continue;
            const t = gapEntry(textOf(x.n));
            if (t) added.push({ text: t, rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] });
        }
    }
    if (added.length) out = out.concat(added).sort((a, b) => a.at - b.at);
    return out;
}

/** The inline text runs of a block, in reading order. */
function runsOf(n: any, out: any[] = []): any[] {
    if (!n || typeof n !== "object") return out;
    if (typeof n.text === "string") { out.push(n); return out; }
    if (Array.isArray(n.content)) for (const c of n.content) runsOf(c, out);
    return out;
}

function nonSpace(s: string): number {
    return String(s || "").replace(/\s+/gu, "").length;
}

/** An inline run, how many non-space characters it has (-1: not counted yet) and the lines of its text map
 *  (null: not read yet). Whoever asks for the boxes of several places in the same blocks keeps the list, and each
 *  map is read once (an endnote's parts: boxesBetween). */
interface RunMap { run: WvSdtRun; n: number; lines: any[][] | null }
function runMapsOf(blocks: readonly unknown[]): RunMap[] {
    return blocks.flatMap((b) => runsOf(b)).map((run) => ({ run, n: -1, lines: null }));
}
function linesIn(m: RunMap): any[][] {
    if (m.lines) return m.lines;
    let lines: unknown = [];
    try { const tm = m.run.anchor && m.run.anchor.textMap; lines = typeof tm === "string" ? JSON.parse(tm) : []; } catch (e) { lines = []; }
    m.lines = Array.isArray(lines) ? lines.filter((L) => Array.isArray(L) && L.length >= 6) : [];
    return m.lines;
}

/** The boxes, [page, x1, y1, x2, y2], of the text of `blocks` from its
 *  non-space character `k` on: the line that character sits on, from it,
 *  then every line after it. Read from each inline run's text map
 *  (`anchor.textMap`, Zotero's structured-document-text: a JSON list of lines
 *  [header, page, x1, y1, x2, y2, c, c, ...], each c a character's width or
 *  [gap before it, width], one per non-space character of the run's text, as
 *  far as the map is exact -- ligatures and marks make it approximate: the
 *  first box's x then errs by a character or two). Null without a map. */
function boxesFrom(blocks: any[], k: number, maps: RunMap[] = runMapsOf(blocks)): number[][] | null {
    const out: number[][] = [];
    const seen = new Set<string>();
    const put = (L: any[], x: number) => {
        const key = num(L[1]) + ":" + Math.round(num(L[3])) + ":" + Math.round(num(L[5]));
        if (seen.has(key)) return;
        seen.add(key);
        out.push([num(L[1]), x, num(L[3]), num(L[4]), num(L[5])]);
    };
    let acc = 0;
    let started = false;
    for (const m of maps) {
        if (started) { for (const L of linesIn(m)) put(L, num(L[2])); continue; }
        if (m.n < 0) m.n = nonSpace(wvSdtRunText(m.run));
        if (k >= acc + m.n) { acc += m.n; continue; }
        const lines = linesIn(m);
        if (!lines.length) return null;
        let local = k - acc;
        let li = 0;
        for (; li < lines.length - 1; li++) {
            const c = lines[li].length - 6;
            if (local < c) break;
            local -= c;
        }
        const L = lines[li];
        let x = num(L[2]);
        for (let j = 0; j < local && 6 + j < L.length; j++) { const c = L[6 + j]; x += Array.isArray(c) ? num(c[0]) + num(c[1]) : num(c); }
        const c0 = L[6 + local];
        if (Array.isArray(c0)) x += num(c0[0]);
        if (!Number.isFinite(x) || x < num(L[2]) || x > num(L[4])) x = num(L[2]);
        put(L, x);
        for (let j = li + 1; j < lines.length; j++) put(lines[j], num(lines[j][2]));
        started = true;
    }
    return out.length ? out : null;
}

/** `e` cut at character `p` of its text: the first part keeps the entry's
 *  boxes (its mark stays where it was), the second gets its own from the
 *  text maps (its mark goes beside it), or the entry's when there is none. */
function cutAt(e: Ent, p: number, from: number): [Ent, Ent] {
    const head = e.text.slice(0, p).trim(), tail = e.text.slice(p).trim();
    const boxes = e.blocks ? boxesFrom(e.blocks, from + nonSpace(e.text.slice(0, p))) : null;
    return [Object.assign({}, e, { text: head }), { text: tail, rects: boxes || e.rects, at: e.at, end: e.end }];
}

const YEAR_RX = /(?<!\d)(1[6-9]\d\d|20\d\d)(?!\d)/;

/** The numbers a numbered list misses, looked for (1.2.1-refs.8, the
 *  2026-11-20 survey's F2). `es` in reading order; its numbering the kind
 *  most of its entries (60 %) start with.
 *  - A number merged into the entry before it ("[2] ... 445-76 [3] Ronald
 *    Young F 2004 Sonoluminescence", New J. Phys. 2024; "(39) ... (40) ...
 *    (41) ...", ACS) is an entry of its own: the entry is cut there, when
 *    that number is missing from the list and what follows has a year.
 *    Brackets and parentheses only: "12." inside a text is too often a page.
 *  - A missing number found in a block no entry holds is one: between the
 *    entries numbered below and above it, or after the last one (an ACS
 *    letter prints its notes at the foot of the pages: (17) on page 3,
 *    (18) and (19) on page 4), never past a list that starts again at 1.
 *    Within MAX_GAP blocks of its neighbour a year is enough; farther, it
 *    must read as a reference (gapEntry: a year, and a DOI, a volume and
 *    page or "et al."). Page furniture (`excluded`) only between its two
 *    neighbours (Phys. Fluids 2013: Zotero took entry 54 for a running
 *    head). Before the first entry only near it: a "1." far above is more
 *    likely another list's. */
function filled(s: any, order: Map<any, number>, es: Ent[], cut: number): Ent[] {
    // Since 1.2.1-citd.1 the cut of merged numbers (step 1) for a list of any length: the r5 set's
    // 1962 J-STAGE scan, whose entries "1)" to "9)" Zotero read as ONE list item, so that the
    // reader's run held one entry; the search for missing numbers (step 2) wants three entries.
    if (!es.length) return es;
    const labs = es.map((e) => wvRefListLabel(e.text));
    const count = new Map<string, number>();
    for (const l of labs) if (l) count.set(l.kind, (count.get(l.kind) || 0) + 1);
    let kind = "", most = 0;
    for (const [k, c] of count) if (c > most) { kind = k; most = c; }
    if (!kind || most / es.length < 0.6) return es;
    const have = new Set<number>();
    labs.forEach((l) => { if (l && l.kind === kind) have.add(l.n); });
    // 1. Numbers merged into the entry before them (again below, for the entries step 2 adds).
    const unmerge = (list: Ent[]): Ent[] => {
        const res: Ent[] = [];
        for (const e of list) {
            const l = wvRefListLabel(e.text);
            if (!l || l.kind !== kind || (kind !== "bracket" && kind !== "paren")) { res.push(e); continue; }
            let cur = e, n = l.n, from = 0;
            // Since 1.2.1-citd.1 also "m)" after an entry labelled so, a CJK name after the number
            // ("... (1962)参照 2) 片井: 農化, 19, 837 (1943) 3) 伊藤, ..."), up to 30 numbers.
            const endOnly = /^\d/.test(l.label);
            const after = "(?=\\s*[\\p{Lu}\\p{Script=Han}\\p{Script=Hangul}\\p{Script=Katakana}\\p{Script=Hiragana}])";
            for (let g = 0; g < 30 && !have.has(n + 1); g++) {
                const m = n + 1;
                const rx = kind === "bracket" ? new RegExp("\\s\\[\\s*" + m + "\\s*\\]" + after, "u")
                    : endOnly ? new RegExp("\\s" + m + "\\)" + after, "u") : new RegExp("\\s\\(\\s*" + m + "\\s*\\)" + after, "u");
                const hit = rx.exec(cur.text);
                if (!hit || hit.index < 20 || !YEAR_RX.test(cur.text.slice(hit.index))) break;
                const [a, b] = cutAt(cur, hit.index + 1, from);
                from += nonSpace(cur.text.slice(0, hit.index + 1));
                res.push(a);
                cur = Object.assign(b, { blocks: e.blocks });
                have.add(m);
                n = m;
            }
            res.push(cur);
        }
        return res;
    };
    let out = unmerge(es);
    // 2. Missing numbers in blocks no entry holds.
    if (out.length < 3) return out;
    const covered = new Set<number>();
    for (const e of out) for (let k = e.at; k <= e.end; k++) covered.add(k);
    const ls = leaves(s, order).filter((x) => x.at > cut && !covered.has(x.at));
    const labOf = (t: string) => {
        const l = wvRefListLabel(t);
        if (l || kind !== "glued") return l;
        const g = t.match(/^\s*(\d{1,3})(?=\p{Ll})/u);
        return g ? { n: Number(g[1]), kind: "glued" as const, label: g[1], rest: t.slice(g[0].length) } : null;
    };
    const numbered = () => out.map((e) => ({ e, l: wvRefListLabel(e.text) })).filter((x) => x.l && x.l.kind === kind) as Array<{ e: Ent; l: WvRefLabel }>;
    const top = Math.max(...[...have]);
    // Not a sequence with a few holes (years read as numbers, a list per chapter): nothing to fill.
    if (top - have.size > Math.max(10, have.size)) return out;
    // What is found here, with the number it was found by: that number is not read again from its text
    // (labOf reads a glued one before a lower-case letter, "17p.W. Vaughan", wvRefListLabel does not:
    // three AIP scans and a Soviet Physics one threw here, 2026-12-02).
    const added: Array<{ e: Ent; n: number }> = [];
    const taken = new Set<number>();
    // Past the last number: on while they are found, up to MAX_JUMP misses in a row.
    for (let m = 1, misses = 0; m <= top + MAX_ENTRIES && out.length + added.length < MAX_ENTRIES; m++) {
        if (m > top && misses > MAX_JUMP) break;
        if (have.has(m)) continue;
        const nb = numbered().map((x) => ({ e: x.e, n: x.l.n })).concat(added);
        const below = nb.filter((x) => x.n < m), above = nb.filter((x) => x.n > m);
        const lo = below.length ? Math.max(...below.map((x) => x.e.end)) : -1;
        const hi = above.length ? Math.min(...above.map((x) => x.e.at)) : Infinity;
        if (lo < 0 && hi === Infinity) break;
        // A list starting again at 1 after the last entry ends the search.
        const restart = hi === Infinity ? ls.find((x) => x.at > lo && (() => { const l = labOf(textOf(x.n)); return l && l.kind === kind && l.n === 1; })()) : null;
        const end = hi === Infinity ? (restart ? restart.at : Infinity) : hi;
        let found: Ent | null = null;
        for (let j = 0; j < ls.length && !found; j++) {
            const x = ls[j];
            if (x.at <= lo || x.at >= end || taken.has(x.at)) continue;
            const t0 = textOf(x.n);
            const l = labOf(t0);
            if (!l || l.kind !== kind || l.n !== m) continue;
            if (x.n.flowClass === "excluded" && (lo < 0 || hi === Infinity)) continue;
            // Lines of a list item split off it: the next items without a number.
            let text = t0;
            const blocks = [x.n];
            let last = x.at;
            if (x.n.type === "listitem") {
                for (let q = j + 1; q < ls.length && blocks.length <= MAX_CONT; q++) {
                    const y = ls[q];
                    if (y.n.type !== "listitem" || y.at >= end || transparent(y.n) || labOf(textOf(y.n))) break;
                    text += " " + textOf(y.n);
                    blocks.push(y.n);
                    last = y.at;
                }
            }
            // A Chinese entry begun at a page's foot, its journal and its English half list items of the next page
            // (chpdf140.3): only between the numbers before and after it, and only when it has no year of its own.
            else if (kind === "bracket" && /\p{Script=Han}/u.test(t0) && !YEAR_RX.test(t0) && below.some((b) => b.n === m - 1) && above.some((b) => b.n === m + 1)) {
                for (let q = j + 1; q < ls.length && ls[q].at < end && blocks.length <= MAX_CONT; q++) {
                    const y = ls[q];
                    if (y.n.type !== "listitem" || transparent(y.n)) continue;
                    if (labOf(textOf(y.n))) break;
                    text += " " + textOf(y.n);
                    blocks.push(y.n);
                    last = y.at;
                }
            }
            const between = (a: number, b: number) => ls.filter((y) => y.at > a && y.at < b && !transparent(y.n)).length;
            const near = (lo >= 0 && between(lo, x.at) <= MAX_GAP) || (hi < Infinity && between(last, hi) <= MAX_GAP);
            if (lo < 0 && !near) continue;
            if (!(near ? YEAR_RX.test(text) : gapEntry(text))) continue;
            found = { text: clean(text), rects: blocks.flatMap((b) => rectsOf(b)), at: x.at, end: last, blocks };
        }
        if (found) {
            added.push({ e: found, n: m });
            for (const b of found.blocks!) { const k = order.get(b); if (k !== undefined) taken.add(k); }
            misses = 0;
        }
        else if (m > top) misses++;
    }
    if (added.length) out = out.concat(unmerge(added.map((x) => x.e))).sort((a, b) => a.at - b.at);
    return out;
}

/** A volume and page: "66, 2838", "885:A33", "18(4):467". */
const VP_RX = /(?<![\d.])\d{1,4}\s*(?:\([^()]{1,12}\))?\s*[,:]\s*(?:pp?\.\s*)?[A-Za-z]?\d{1,7}(?!\d)/;

/** Where a work's authors start after "; ": initials then a surname ("A. C.
 *  Robinson", "J.-M. Fromental"; not "J. Phys. Conf. Ser.", a journal: no
 *  period after a surname) -- not a surname then initials: ACS writes
 *  "Flannigan, D. J.; Suslick, K. S." for the authors of one work. ACS's own
 *  form, "(3) (a) ... (b) ...", is cut at its letters. */
const NEXT_WORK = /;\s+(?=\p{Lu}\.(?:\s*-?\s*\p{Lu}\.)*\s*\p{Lu}[\p{Ll}'’-]+(?![\p{Ll}.]))|\s(?=\([b-h]\)\s+\p{Lu})/gu;

/** Where the next work starts inside an author-year entry: after its page (a digit, a bracket, a stop),
 *  a surname and its initials ("... Rev. Mod. Phys. 67 , 279. Chandrasekhar, B. S., 1962, ...", "...
 *  2004, Rev. Mod. Phys. 76 , 643. Dum, R., and M. Olshanii, 1996", "Sá de Melo, C. A. R."), or a
 *  surname and its initials without stops, Annual Reviews' style (refs1 P4, 2026-12-19: "... J. Fluid Mech.
 *  482:291–318 Soto D, De Larivière AB, ... 2014. The force of impacting rain ..." -- Smith et al. 2003 and
 *  Soto et al. 2014 in one block, one of the two never named). */
const AY_NEXT_WORK = /(?<=\d\)?\s?[.,]?)\s+(?=(?:(?:van|von|de|der|den|del|della|di|du|da|le|la|ter|dos|das)\s+){0,3}\p{Lu}[\p{Ll}'’-]+(?:[ -]\p{Lu}?[\p{Ll}'’-]+){0,2}(?:,\s+\p{Lu}\s?\.|\s\p{Lu}{1,3},\s))/gu;

/** An author-year entry that holds several works, set by Zotero in one block (xloop round 12, Bloch et al.
 *  2008 and Castro Neto et al. 2009, RMP arXiv: "Ceperley, D. M., 1995, Rev. Mod. Phys. 67 , 279.
 *  Chandrasekhar, B. S., 1962, Appl. Phys. Lett. 1 , 7.", "Ando, T., 1974a, ... 1521. Ando, T., 1974b, ..."):
 *  cut where AY_NEXT_WORK finds the next authors, when the entry and every part start as an author-year
 *  entry (ayStart) and each part has a year and a volume and page. Not a place of publication after a
 *  page ("..., 263-373, Stuttgart-Weimar, J. B. Metzler, 2001": no volume and page after it). */
function ayParts(e: Ent): Ent[] {
    if (e.label || e.text.length < 60 || !ayStart(e.text)) return [e];
    const t = e.text;
    const parts: string[] = [];
    let from = 0;
    AY_NEXT_WORK.lastIndex = 0;
    for (const m of t.matchAll(AY_NEXT_WORK)) {
        const c = m.index! + m[0].length;
        const p = t.slice(from, c);
        if (YEAR_RX.test(p) && VP_RX.test(p) && ayStart(t.slice(c))) { parts.push(p); from = c; }
    }
    const last = t.slice(from);
    if (!parts.length || !(YEAR_RX.test(last) && VP_RX.test(last))) return [e];
    parts.push(last);
    const out: Ent[] = [];
    let off = 0;
    parts.forEach((p, i) => {
        const text = p.trimEnd();
        if (i === 0) out.push(Object.assign({}, e, { text }));
        else {
            const boxes = e.blocks ? boxesFrom(e.blocks, nonSpace(t.slice(0, off))) : null;
            out.push(Object.assign({}, e, { text, rects: boxes || e.rects }));
        }
        off += p.length;
    });
    return out;
}

/** Entries that list several works under one number (1.2.1-refs.8, the
 *  2026-11-20 survey's F8; Phys. Rev. styles above all): "[9] J. W. Swegle
 *  ..., J. Appl. Phys. 66, 2838 (1989); A. C. Robinson ..., ibid. 66, 2859
 *  (1989)" is two entries, each with the number, so that each work can be
 *  marked -- cut at "; " before a work's authors when both sides have a year
 *  and a volume and page. The second part's box starts where it does on the
 *  page (boxesFrom), so its mark goes beside it. Not "Phys. Fluids 22, 224;
 *  23, 421" (no authors after the semicolon: one author's two papers stay one
 *  entry). */
function compounds(es: Ent[]): Ent[] {
    const out: Ent[] = [];
    for (const e of es) {
        if (!e.label) { out.push(...ayParts(e)); continue; }
        if (e.text.indexOf(";") < 0 && e.text.indexOf("(b)") < 0) { out.push(e); continue; }
        const body = e.text.slice(e.label.length + 1);
        const cuts: number[] = [];
        NEXT_WORK.lastIndex = 0;
        const lettered = /^\s*\(a\)\s/.test(body);
        for (const m of body.matchAll(NEXT_WORK)) if (m[0].startsWith(";") || lettered) cuts.push(m.index! + m[0].length);
        if (!cuts.length) { out.push(e); continue; }
        const parts: string[] = [];
        let from = 0;
        for (const c of cuts) {
            const p = body.slice(from, c);
            if (YEAR_RX.test(p) && VP_RX.test(p)) { parts.push(p); from = c; }
        }
        const last = body.slice(from);
        if (!parts.length || !(YEAR_RX.test(last) && VP_RX.test(last))) { out.push(e); continue; }
        parts.push(last);
        let off = e.label.length + 1;
        parts.forEach((p, i) => {
            const text = e.label + " " + wvTrimTrailing(p, WHITE_CHARS + ";");
            if (i === 0) out.push(Object.assign({}, e, { text }));
            else {
                const boxes = e.blocks ? boxesFrom(e.blocks, nonSpace(e.text.slice(0, off))) : null;
                // The entry's blocks on every part: strip() reads each part's own link from them
                // (linkOf keeps a link whose words are in the part's text). Without them the second
                // work lost its link, and its ring asked Crossref / Scholar (refs-read-8, code review
                // 2026-12-02). Its places too (wvRefCites): "[9]" in the text cites both works.
                out.push({ text, rects: boxes || e.rects, at: e.at, end: e.end, label: e.label, blocks: e.blocks });
            }
            off += p.length;
        });
    }
    return out;
}

/** Labels kept apart and written once with a space after them, when the
 *  list is numbered: most of its entries (60 %) start with a number of one
 *  kind, rising. A bare or glued number must follow the one before it.
 *  With `order`, a list per chapter (an edited book): the numbers start again
 *  at 1 after a heading or a long gap (restartsAt). */
function labelled(es: Ent[], order?: Map<{ type?: string; flowClass?: string }, number>): Ent[] {
    if (!es.length) return es;
    const labs = es.map((e) => wvRefListLabel(e.text));
    const count = new Map<string, number>();
    for (const l of labs) if (l) count.set(l.kind, (count.get(l.kind) || 0) + 1);
    let kind = "", most = 0;
    for (const [k, c] of count) if (c > most) { kind = k; most = c; }
    if (!kind || most / es.length < 0.6) return es;
    const strict = kind === "bare" || kind === "glued";
    let last = 0;
    let author = "";
    let heads: number[] | null = null;
    const restartsAt = (i: number, l: WvRefLabel): boolean => {
        if (!order || i < 1 || l.n !== 1 || last < RESTART_AFTER || !l.rest) return false;
        // The next number of this kind is 2, within the next few entries: a [1] alone is no list.
        let next: WvRefLabel | null = null;
        for (let j = i + 1; j < es.length && j <= i + MAX_JUMP && !next; j++) if (labs[j] && labs[j]!.kind === kind) next = labs[j];
        if (!next || next.n !== 2) return false;
        const from = es[i - 1].end, to = es[i].at;
        if (to - from > RESTART_GAP) return true;
        if (!heads) {
            heads = [];
            for (const [n, k] of order) {
                if (n && n.flowClass !== "excluded" && (n.type === "heading" || (n.type === "paragraph" && wvRefListIsTitle(textOf(n))))) heads.push(k);
            }
        }
        return heads.some((k) => k > from && k < to);
    };
    return es.map((e, i) => {
        let l = labs[i];
        // The next glued number before a lower-case word ("28online ...").
        const g = !l && kind === "glued" ? e.text.match(/^\s*(\d{1,3})(?=\p{Ll})/u) : null;
        if (g && Number(g[1]) === last + 1) l = { n: last + 1, kind: "glued", label: g[1], rest: e.text.slice(g[0].length) };
        // A list per chapter: [1] again after a heading or a long gap (refs-read-9, code review
        // 2026-12-02: the numbers of chapter 2 on were all dropped, and its grouped works not split).
        if (l && l.kind === kind && l.n <= last && restartsAt(i, l)) { last = 0; author = ""; }
        if (!l || l.kind !== kind || l.n <= last || (strict && l.n > last + MAX_JUMP) || !l.rest) return e;
        last = l.n;
        // The same authors as the entry before, a rule ("27. ———, Theory of
        // function spaces") or nothing at all where the text lost the rule
        // ("2. , Differentiation in lacunary directions ...", an AMS preprint
        // of 1995): the entry before's first author written in (1.2.1-
        // refsacc.1), so that the matcher sees who wrote it.
        let rest = l.rest;
        const d = rest.match(DITTO_RX);
        if (d && author) rest = author + ", " + rest.slice(d[0].length);
        else { const a = rest.match(/^([^,]{2,60}?),\s/); author = a ? a[1] : ""; }
        return Object.assign({}, e, { label: l.label, text: l.label + " " + rest });
    });
}

/** The longest piece joined() puts back on the entry before it. */
const JOIN_MAX = 600;
/** A name particle a surname may start with in lower case ("van der Waals, J."). */
const PARTICLE = /^(?:(?:van|von|de|da|di|du|del|della|der|den|des|la|le|ten|ter|dos|das|al|el|op|zu)\s+){1,3}\p{Lu}/u;

/** The pieces of numbered entries Zotero flagged as entries of their own: an entry broken by a page
 *  or a column whose second piece Zotero did not link to the first (no `nextPart`), so that neither
 *  half names its work (xloop 2026-12-13, an arXiv review of gravitational-wave searches: "[93] Q. Chu
 *  et al., SPIIR online coherent pipeline to search for gravitational waves from compact bi-" | "nary
 *  coalescences,Phys. Rev. D 105, 024023 (2022), ..." on the next page; 87 such pieces at a page
 *  break, 50 at a column break, in 41 papers of the set). In a list most of whose entries carry a
 *  number, a piece with none goes back on the numbered entry before it when that entry has not
 *  ended -- no full stop after a year -- and the piece reads as its rest: it starts with a
 *  lower-case word (not a name's particle), a digit or a punctuation mark, the entry before ends
 *  with a hyphen, or that entry has no year yet. A piece starting with a capital after an entry
 *  with its year is an entry whose number was lost, and stays one. */
function joined(es: Ent[]): Ent[] {
    if (es.length < MIN_BARE) return es;
    const labs = es.map((e) => wvRefListLabel(e.text));
    const nLab = labs.filter(Boolean).length;
    if (nLab <= 0.1 * es.length) return joinedAtPage(es);
    if (nLab < 0.7 * es.length) return es;
    const out: Ent[] = [];
    let open = false;
    for (let i = 0; i < es.length; i++) {
        const e = es[i];
        const prev = out.length ? out[out.length - 1] : null;
        if (prev && open && !labs[i] && e.text.length <= JOIN_MAX && restOf(prev.text, e.text)) {
            out[out.length - 1] = joinTwo(prev, e);
            continue;
        }
        out.push(e);
        open = !!labs[i];
    }
    return out;
}

function joinTwo(prev: Ent, e: Ent): Ent {
    const hyph = /\p{L}-$/u.test(prev.text);
    return Object.assign({}, prev, {
        text: prev.text + (hyph ? "" : " ") + e.text,
        rects: prev.rects.concat(e.rects),
        end: Math.max(prev.end, e.end),
        blocks: (prev.blocks || []).concat(e.blocks || []),
    });
}

/** The same in a list with no numbers (author-year), held to a page break, where nothing else tells a
 *  piece from an entry: the piece is on the page after the entry's end, starts with a lower-case word
 *  (not a name's particle, not a web address), and the entry stops on a letter, a comma or a hyphen
 *  (xloop 2026-12-13, round 16: "Wilkin, N. K., ..., 1998, Do attractive" | "bosons condense?, Phys.
 *  Rev. Lett. 80(11), 2265." -- Nayak et al. 2008 RMP; 44 pieces of the new set start in lower case on
 *  the page after an unlabelled entry that has not ended, Zotero flagging each half as a reference of
 *  its own). */
function joinedAtPage(es: Ent[]): Ent[] {
    const out: Ent[] = [];
    for (const e of es) {
        const prev = out.length ? out[out.length - 1] : null;
        if (prev && pageRest(prev, e)) {
            out[out.length - 1] = joinTwo(prev, e);
            continue;
        }
        out.push(e);
    }
    return out;
}

function pageRest(prev: Ent, e: Ent): boolean {
    const pr = prev.rects.length ? prev.rects[prev.rects.length - 1] : null;
    const er = e.rects.length ? e.rects[0] : null;
    if (!pr || !er || er[0] !== pr[0] + 1) return false;
    const h = prev.text.trimEnd(), p = e.text.trimStart();
    if (p.length > JOIN_MAX || !/^\p{Ll}/u.test(p) || PARTICLE.test(p) || /^(?:https?:|www\.|doi\b)/i.test(p)) return false;
    if (/(?:https?:\/\/|www\.|doi\.org)\S*$/i.test(h)) return false;
    return /(?:\p{L}|,|\p{L}-)$/u.test(h);
}

/** Is `part` the rest of `head`, an entry that has not ended (joined)? */
function restOf(head: string, part: string): boolean {
    const h = head.trimEnd(), p = part.trimStart();
    if (YEAR_RX.test(h) && /[.?!]["”’)\]]?$/.test(h)) return false;
    if (/\p{L}-$/u.test(h)) return true;
    // A number and a space: a note's or an entry's own number its label rule did not read ("47 S.
    // Mamajanov, ..., pp. 33-34." | "48 'Spisok lits ...'", a book's notes; "32a) e. g. R. Banzi").
    if (/^\d{1,4}[a-z]?[.)]?\s/.test(p)) return false;
    if (/^\p{Ll}/u.test(p)) return !PARTICLE.test(p);
    if (/^[\d,.;:)\]]/.test(p)) return true;
    return !YEAR_RX.test(h);
}

/** A list starts again at 1 only after this number at least ... */
const RESTART_AFTER = 3;
/** ... and after a heading, or more than this many blocks after the entry before it (a
 *  chapter's text: every block counts, a list and its items too). */
const RESTART_GAP = 100;

/** The rule a list prints for "the same authors" (a dash or several, or
 *  nothing left of it but its comma), then a comma. */
const DITTO_RX = /^(?:[—–_-]{1,6}\.?\s*)?,\s*/;

/** What wvRefList may know of the citing paper. */
export interface WvRefListOpts {
    /** Its title: a list printed before it, on the PDF's first pages, is
     *  another article's (1.2.1-refs.8). */
    title?: string;
    /** Each entry's places in the paper (WvRefEntry.cites): the reader's paper only, not
     *  Cited by's reads of every PDF. */
    cites?: boolean;
    /** A list that may be another article's is left out, not only one that surely is (Cited by: every entry
     *  kept says "this paper cites"; lib/ref-other-article.ts). */
    strict?: boolean;
}

/** `es` without the body's Chinese sentences that Zotero took for references ("2022年出现下降趋势 ... (见表2和图1)。",
 *  a line that starts with a year): no number, a sentence's full stop, no "[J]", and on a page before the
 *  list's [1]. In the list, they also kept the links off that text. */
function withoutBody(es: Ent[]): Ent[] {
    const ns = es.map((e) => { const l = wvRefListLabel(e.text); return l && l.n < 1000 ? l : null; });
    const one = ns.findIndex((l) => !!l && l.n === 1);
    if (one < 1 || !es[one].rects.length || ns.filter(Boolean).length < 3) return es;
    const page = es[one].rects[0][0];
    return es.filter((e, i) => i >= one || !!ns[i] || !e.rects.length || e.rects[e.rects.length - 1][0] >= page
        || !wvOaIsHan(e.text) || !/[。，][^。]*。/u.test(e.text.replace(/,/g, "，")) || /[[［]\s*[A-Z]{1,2}(?:\/[A-Z]{2})?\s*[\]］]/u.test(e.text));
}

/** `es` without the entries of another article's list printed on the paper's last page, and without the notes
 *  "(下转第47页)" / "(上接第43页)" (lib/ref-other-article.ts). */
function ownEntries(order: Map<unknown, number>, all: Ent[], strict: boolean): Ent[] {
    const es = withoutBody(all);
    const labels: Array<WvOaLabel & { i: number }> = [];
    const notes: WvOaNote[] = [];
    es.forEach((e, i) => {
        const l = wvRefListLabel(e.text);
        if (l) labels.push({ n: l.n, page: e.rects.length ? e.rects[0][0] : -1, at: i, i });
        if (wvOaIsNote(e.text)) notes.push({ kind: /上/.test(e.text) ? "from" : "to", at: i, end: i });
        else if (wvOaBeforeNote(e.text) !== e.text) notes.push({ kind: "to", at: i + 0.5, end: i + 0.5 });
    });
    const tidy = (list: Ent[]) => (notes.length
        ? list.filter((e) => !wvOaIsNote(e.text)).map((e) => { const t = wvOaBeforeNote(e.text); return t === e.text ? e : { ...e, text: t }; })
        : list);
    if (labels.filter((l) => l.n === 1).length < 2) return tidy(es);
    let lastPage = 0, head = "";
    const between: Array<{ at: number; n: unknown }> = [];
    for (const [n, at] of order) {
        for (const r of rectsOf(n)) if (r[0] > lastPage) lastPage = r[0];
        const type = (n as { type?: unknown }).type;
        if (type === "heading" || type === "paragraph") {
            if (head.length < 20000) head += textOf(n) + " ";
            between.push({ at, n });
        }
    }
    const got = wvOaFind(labels, notes, {
        lastPage, han: wvOaIsHan(head),
        between: (a, b) => between.filter((x) => x.at > es[a].end && x.at < es[b].at).map((x) => textOf(x.n)).join(" "),
        entry: (k) => es[labels[k].i].text,
    });
    if (!got || !(got.sure || strict)) return tidy(es);
    const from = labels[got.from].i, to = got.to < labels.length ? labels[got.to].i : es.length;
    // Numbered again: the paper's [7] after the other's [8] had passed for a number going back.
    return labelled(tidy(es.filter((_e, i) => i < from || i >= to)));
}

/** Is the document's text unreadable, or has it none though its pages were read (lib/text-unreadable.ts)? For a
 *  paper whose list came out empty: the section then says so. */
export function wvRefListTextUnreadable(s: { content?: unknown; catalog?: { pages?: unknown } | null } | null | undefined): boolean {
    if (!s || !Array.isArray(s.content)) return false;
    const text = s.content.map(textOf).join("\n");
    const pages = s.catalog && s.catalog.pages;
    return wvTextUnreadable(text) || (Array.isArray(pages) && pages.length > 0 && wvTextAbsent("\n" + text));
}

/** A block as lateIn reads it. */
interface LnBlock { type?: string; content?: Array<{ text?: unknown } | null> }

/** The list whose numbers the text gives after the entry they stand beside (lib/ref-late-numbers.ts), under the
 *  last references heading that has one; null when the paper prints no such list. */
function lateIn(order: Map<LnBlock, number>, cut: number): Ent[] | null {
    let items: Array<{ n: LnBlock; at: number }> = [];
    let under = false;
    let found: Ent[] | null = null;
    const read = () => {
        const own = items;
        const its = own.map((x) => ({ text: textOf(x.n), rects: rectsOf(x.n) }));
        const got = under ? wvLateNumbers(its) : null;
        items = [];
        if (!got) return;
        found = got.map((e) => {
            // The number's block first: Zotero keeps the places that cite the entry on it.
            const ks = (e.num >= 0 ? [e.num] : []).concat(e.items);
            const ats = ks.map((k) => own[k].at);
            return { text: e.n + " " + clean(e.text), label: String(e.n), rects: ks.flatMap((k) => its[k].rects), at: Math.min(...ats), end: Math.max(...ats), blocks: ks.map((k) => own[k].n) };
        });
    };
    for (const [n, at] of [...order].sort((a, b) => a[1] - b[1])) {
        if (at <= cut) continue;
        const title = (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n));
        if (title || n.type === "heading") {
            read();
            under = title;
            continue;
        }
        if (!under || (n.type !== "paragraph" && n.type !== "listitem")) continue;
        if (!(Array.isArray(n.content) && n.content.some((c) => !!c && typeof c.text === "string"))) continue;
        // Page furniture and side notes are gone past, a number alone among them is not.
        if (transparent(n) && !/^\s*\d{1,3}\s*$/.test(textOf(n))) continue;
        items.push({ n, at });
    }
    read();
    return found;
}

/** A volume with its issue, as both languages of an entry print them: "37(4)". */
const VOL_ISSUE = /(?<![\d.])\d{1,4}\s*\(\s*\d{1,3}[^()]{0,8}\)/g;

/** A hyphen at a line's end, as some Chinese journals' fonts give it: "infor鄄 mation" (chpdf140.3). */
const BROKEN_HYPHEN = /(?<=\p{Script=Latin})鄄/gu;

/** The two languages of one reference, read as two entries: Chinese journals print an entry in Chinese, then the
 *  same in English under the same number, and at a page break the English half can come out as an entry of its
 *  own (chpdf140.2). It goes back when it follows a numbered Chinese entry, has no number and no Chinese, and names the
 *  same year and the same volume and issue. */
function twoLanguages(es: Ent[]): Ent[] {
    const out: Ent[] = [];
    for (const e of es) {
        const prev = out[out.length - 1];
        if (prev && prev.label && !e.label && !wvRefListLabel(e.text) && /\p{Script=Han}/u.test(prev.text) && !/\p{Script=Han}/u.test(e.text.replace(BROKEN_HYPHEN, "")) && /^\p{Lu}/u.test(e.text)) {
            const vols = (t: string) => (t.match(VOL_ISSUE) || []).map((v) => v.replace(/\s+/g, ""));
            const y = YEAR_RX.exec(e.text), v = vols(e.text), pv = vols(prev.text);
            if (y && prev.text.includes(y[0]) && pv.length === 1 && v.includes(pv[0])) {
                out[out.length - 1] = joinTwo(prev, e);
                continue;
            }
        }
        out.push(e);
    }
    return out;
}

function compactOf(s: any): string {
    return fold(s).replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Where the citing paper's own title is printed: the first heading or
 *  paragraph of the first two pages that holds its first 24 letters and
 *  digits and little else (a rule of dots before it, as old Nature letters
 *  print one); -1 when none does (a title too short to look for, or written
 *  otherwise in the PDF). */
function titleAt(order: Map<any, number>, title: any): number {
    const ct = compactOf(title);
    if (ct.length < 12) return -1;
    const key = ct.slice(0, 24);
    let page = 0;
    for (const [n, at] of [...order].sort((a, b) => a[1] - b[1])) {
        const r = rectsOf(n);
        if (r.length && Number.isFinite(r[0][0])) page = r[0][0];
        if (page > 1) break;
        if ((n.type !== "heading" && n.type !== "paragraph") || n.flowClass === "excluded") continue;
        const c = compactOf(textOf(n));
        if (c.length <= ct.length + 120 && c.indexOf(key) >= 0) return at;
    }
    return -1;
}

/** A paper's reference list: Zotero's flagged entries (completed, front
 *  matter out), else a numbered list read here, else none.
 *
 *  Since 1.2.1-refs.8 (the 2026-11-20 survey's F5), with `opts.title`: an
 *  old Nature letter's PDF starts with the end of the letter printed before
 *  it, its reference list included, and Zotero flags that list as the
 *  paper's own (Aussillous & Quéré 2001: 32 entries, none of its 14; a 2014
 *  Science report, 37 of 71). Entries that come before the paper's title on
 *  its first two pages are not its references -- flagged or read here. The
 *  paper's own list may start on page 1 too (an ACS letter prints its notes
 *  at the foot of each page, under the title): only what precedes the title
 *  goes. Not "the longest list wins": in a Science PDF the run Weavero reads
 *  can be longer than Zotero's precisely because it holds the other article's
 *  list. */
export function wvRefList(s: unknown, opts?: WvRefListOpts): { entries: WvRefEntry[]; how: WvRefListHow } {
    const outer = blockTexts;
    blockTexts = new Map();
    try { return listIn(s, opts); }
    finally { blockTexts = outer; }
}

function listIn(s: any, opts?: WvRefListOpts): { entries: WvRefEntry[]; how: WvRefListHow } {
    const order = orderOf(s);
    const cut = opts && opts.title ? titleAt(order, opts.title) : -1;
    let flagged = flaggedIn(s, order);
    if (cut > 0) flagged = flagged.filter((e) => e.at > cut);
    // Flagged blocks before the first references heading are not in a list
    // (front matter, body paragraphs full of "(Name YEAR)"). The first one: a
    // book or a thesis has a list per chapter, each under its own heading.
    if (flagged.length) {
        const mid = flagged[Math.floor(flagged.length / 2)].at;
        let head = -1;
        for (const [n, at] of order) {
            if (at > cut && at < mid && (head < 0 || at < head) && (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n))) head = at;
        }
        if (head >= 0) head = runningHeadStart(order, head, flagged);
        if (head >= 0) flagged = flagged.filter((e) => e.at > head);
    }
    // A few flagged blocks, all before an author-year list Zotero flagged none of: body paragraphs
    // full of "(Name YEAR)", not the list (xloop 2026-12-13, Bloch et al. 2008 RMP arXiv: one flagged
    // paragraph on p. 35, its ~590 entries from p. 75 unflagged).
    if (flagged.length && flagged.length <= 3) {
        const ay = authorYearIn(s, order, cut);
        if (ay.length >= 10 && ay.length >= 5 * flagged.length && flagged.every((e) => e.end < ay[0].at)) flagged = [];
    }
    // Numbers read after their entries: Zotero gives each entry the number of the one before (chpdf140.2).
    const late = lateIn(order, cut);
    if (late && late.length >= 0.6 * flagged.length) {
        const all = withFootnotes(s, order, ownEntries(order, late, !!(opts && opts.strict)), cut, String((opts && opts.title) || ""));
        return { entries: withEndnotes(s, order, all, cut, strip(all, opts && opts.cites ? s : undefined), !!(opts && opts.cites)), how: flagged.length ? "flagged" : "detected" };
    }
    if (flagged.length) {
        const es = ownEntries(order, twoLanguages(compounds(labelled(joined(filled(s, order, completed(s, order, flagged, cut), cut)), order))), !!(opts && opts.strict));
        const all = withFootnotes(s, order, es, cut, String((opts && opts.title) || ""));
        return { entries: withEndnotes(s, order, all, cut, strip(all, opts && opts.cites ? s : undefined), !!(opts && opts.cites)), how: "flagged" };
    }
    let read = detectIn(s, order).filter((e) => e.at > cut);
    // No numbered list: an author-year one under a references heading (old JFM scans);
    // nor one of one or two entries in front of a longer author-year list (1.2.1-refsacc.1).
    if (read.length < 3) {
        const ay = authorYearIn(s, order, cut);
        if (ay.length > read.length) read = ay;
    }
    let found = withFootnotes(s, order, ownEntries(order, compounds(labelled(filled(s, order, read, cut), order)), !!(opts && opts.strict)), cut, String((opts && opts.title) || ""));
    // Nothing at all: an old scan's short list at the document's end (1.2.1-citd.1, tailIn).
    if (!found.length) found = labelled(tailIn(s, order, cut), order);
    return { entries: withEndnotes(s, order, found, cut, strip(found, opts && opts.cites ? s : undefined), !!(opts && opts.cites)), how: found.length ? "detected" : "none" };
}

/** A document with fewer entries than this has no bibliography its endnotes could repeat. */
const ENDNOTES_BIB_MIN = 3;
/** A notes section has this many numbered notes at least. */
const ENDNOTES_MIN = 2;
/** Under a chapter's heading inside the notes, this many notes are looked at. */
const CHAPTER_LOOK = 5;
/** A note's number may skip this many (a note whose number the layout lost). */
const ENDNOTES_SKIP = 2;

/** One endnote: its number, its text with the number off, its blocks, and the number's own characters
 *  (non-space) before that text. */
interface EndnoteBlocks { label: string; text: string; blocks: SdtBlock[]; skip: number }
/** A block of the structure data, as far as the endnotes read it. */
interface SdtBlock { type?: string; text?: unknown; content?: SdtBlock[]; previousPart?: unknown; backRefs?: number[][] }

/** The notes sections of a document, each with its notes in order (endnotes140, 2026-12-19): a heading that
 *  reads "Notes", then notes numbered from 1, up to the next heading. A book prints one at the end of each
 *  chapter, each counting from 1 again. A heading followed by a note 1 goes on with the section: a book's
 *  notes at its end, one heading per chapter. A block without the number due is a part of the note before it
 *  -- a page break's, a lost link's -- while another numbered note follows or Zotero linked it
 *  (`previousPart`); after the last note it is the document's text again. `from` / `to`: the section's place
 *  among the document's own blocks (a note is called between the section before and its own). */
function endnotesIn(s: { content?: SdtBlock[] }, order: Map<SdtBlock, number>, cut: number): Array<{ from: number; to: number; notes: EndnoteBlocks[] }> {
    const out: Array<{ from: number; to: number; notes: EndnoteBlocks[] }> = [];
    const top = Array.isArray(s && s.content) ? s.content! : [];
    const items = (b: SdtBlock): SdtBlock[] => {
        if (b.type !== "list") return [b];
        return (b.content || []).filter((c) => c && typeof c === "object" && typeof c.text !== "string");
    };
    for (let i = 0; i < top.length; i++) {
        const h = top[i];
        if (!h || h.type !== "heading" || transparent(h) || (order.get(h) ?? -1) <= cut || !wvEndnotesIsTitle(clean(textOf(h)))) continue;
        const notes: EndnoteBlocks[] = [];
        let last = 0, to = i, loose: SdtBlock[] = [], over = false;
        const join = (bs: SdtBlock[]) => {
            const n = notes[notes.length - 1];
            for (const b of bs) { n.text = clean(n.text + " " + textOf(b)); n.blocks.push(b); }
        };
        let j = i + 1;
        for (; j < top.length; j++) {
            const b = top[j];
            if (!b || transparent(b)) continue;
            if (b.type === "heading") {
                let k = j + 1;
                while (k < top.length && transparent(top[k])) k++;
                const under = k < top.length && top[k].type !== "heading" ? items(top[k]).slice(0, CHAPTER_LOOK).map((n) => clean(textOf(n))) : [];
                const l = under.length && !wvRefListIsTitle(textOf(b)) && !wvEndnotesIsTitle(clean(textOf(b))) ? wvEndnoteLabel(under[0]) : null;
                // A chapter's heading inside the notes at a book's end: a note 1 right under it, and one of the first
                // notes there cites a work in full, as no numbered list of a chapter's text does.
                if (!(l && l.n === 1 && under.some((t) => wvEndnoteParts(t.slice((wvEndnoteLabel(t) || { from: 0 }).from)).some((p) => p.kind === "full")))) break;
                last = 0;
                loose = [];
                continue;
            }
            if (b.type !== "list" && b.type !== "paragraph" && b.type !== "listitem") continue;
            for (const n of items(b)) {
                const t = clean(textOf(n));
                if (!t) continue;
                const l = wvEndnoteLabel(t);
                if (l && l.n > last && l.n <= last + 1 + (last ? ENDNOTES_SKIP : 0)) {
                    if (loose.length) { join(loose); loose = []; }
                    notes.push({ label: l.label, text: t.slice(l.from), blocks: [n], skip: nonSpace(t.slice(0, l.from)) });
                    last = l.n;
                    to = j;
                }
                else if (notes.length && last) {
                    const own = notes[notes.length - 1].blocks;
                    const linked = Array.isArray(n.previousPart) && nodeAt(s, n.previousPart) === own[own.length - 1];
                    if (linked || (n.type === "listitem" && !loose.length)) { join([n]); to = j; }
                    // More than a break leaves: the document's own text, its next numbered block no note of these.
                    else if (loose.length < MAX_CONT) loose.push(n);
                    else { over = true; break; }
                }
            }
            if (!notes.length || over) break;
        }
        if (notes.length >= ENDNOTES_MIN) out.push({ from: i, to, notes });
        i = Math.max(i, j - 1);
    }
    return out;
}

/** The boxes of the characters `from` to `to` (non-space, counted in the blocks' text), or null without a map:
 *  boxesFrom's lines from the first on, less those from the last on. */
function boxesBetween(blocks: SdtBlock[], from: number, to: number, maps: RunMap[]): number[][] | null {
    const a = boxesFrom(blocks, from, maps);
    if (!a) return null;
    const after = boxesFrom(blocks, to, maps) || [];
    const out: number[][] = [];
    for (const r of a) {
        const same = after.find((x) => x[0] === r[0] && Math.abs(x[2] - r[2]) < 1 && Math.abs(x[4] - r[4]) < 1);
        if (!same) out.push(r);
        else if (same[1] > r[1] + 1) out.push([r[0], r[1], r[2], same[1], r[4]]);
    }
    return out.length ? out : null;
}

/** The works the endnotes of a document with a bibliography cite (endnotes140; MJT 2026-12-14, "Yes, read
 *  endnotes too": read, and merged with the bibliography). A work the bibliography has, or an earlier note
 *  cites, gets the note in its `notes`; a work printed in full that neither has is an entry of its own,
 *  `endnote`, after all the others -- no entry read before changes its place. A short form ("Author,
 *  Title, 3.") that names no work read is left out, and so is a note that cites nothing. `es` the entries
 *  as read, `entries` the same handed out, in the same order. A document without a references heading keeps
 *  its list as it is: its notes are its references (withFootnotes), or nothing to merge with. */
function withEndnotes(s: { content?: SdtBlock[] }, order: Map<SdtBlock, number>, es: Ent[], cut: number, entries: WvRefEntry[], withCites: boolean): WvRefEntry[] {
    if (es.length < ENDNOTES_BIB_MIN) return entries;
    // The notes first: few documents have any, and every other one is spared the rest.
    const sections = endnotesIn(s, order, cut);
    if (!sections.length) return entries;
    // From the end, where a book's bibliography is.
    if (![...order.keys()].reverse().some((n) => (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n)))) return entries;
    const covered = new Set<SdtBlock>(es.flatMap((e) => (e.blocks || []) as SdtBlock[]));
    const shelf = new WvEndnoteShelf();
    for (const e of entries) shelf.add(wvEndnoteWorkOfEntry(e.text, shelf.works[shelf.works.length - 1]));
    const out = entries.slice();
    const refs: number[][][] = [], labels: string[] = [], at: WvRefNote[][] = [];
    let before = -1;
    for (const sec of sections) {
        for (const n of sec.notes) {
            // A note read as an entry already (a document whose notes follow its references heading).
            if (n.blocks.some((b) => covered.has(b))) continue;
            const mine: WvRefNote[] = [], maps = runMapsOf(n.blocks);
            let by: string[] = [];
            for (const p of wvEndnoteParts(n.text)) {
                const hits = p.kind === "dated" ? wvEndnoteFindDated(p, shelf) : [wvEndnoteFind(p, shelf, p.surname ? [] : by)].filter((k) => k >= 0);
                const printed = hits.length ? null : wvEndnoteFindPrinted(p, shelf);
                if (printed) hits.push(printed.work);
                const own = !hits.length && p.kind === "full" && out.length < MAX_ENTRIES;
                if (hits.length || own) {
                    const boxes = boxesBetween(n.blocks, n.skip + nonSpace(n.text.slice(0, p.start)), n.skip + nonSpace(n.text.slice(0, p.end)), maps);
                    const note: WvRefNote = { label: n.label, text: wvRefUnspace(p.text, n.blocks), rects: boxes || n.blocks.flatMap((b) => rectsOf(b)) };
                    mine.push(note);
                    if (own) {
                        const e: WvRefEntry = { text: note.text, rects: note.rects, notes: [note], endnote: true };
                        const u = linkOf(n.blocks, p.text);
                        if (u) e.url = u;
                        out.push(e);
                        shelf.add(wvEndnoteWorkOfPart(p, by));
                    }
                    // The name as the notes print it, given name first: a later short form may use either ("Ann, Title").
                    if (hits.length === 1 && p.kind === "full") for (const x of p.names) shelf.call(hits[0], x, !!printed && !printed.named);
                    for (const k of hits) out[k] = { ...out[k], notes: (out[k].notes || []).concat(note) };
                }
                if (p.names.length) by = p.names;
            }
            if (!mine.length || !withCites) continue;
            // Every chapter counts from 1: Zotero links a number to the notes of other chapters too. The note's
            // own calls stand between the notes section before it and its own.
            refs.push(n.blocks.flatMap((b) => Array.isArray(b.backRefs) ? b.backRefs : []).filter((r) => Array.isArray(r) && r[0] > before && r[0] < sec.from));
            labels.push(n.label);
            at.push(mine);
        }
        before = sec.to;
    }
    if (refs.length) wvRefCites(s, refs, labels).forEach((c, i) => { if (c.length) for (const note of at[i]) note.cites = c; });
    return out;
}

/** A page's running head or foot that reads as the references title -- "Bibliography" in the margin, Zotero's
 *  "194 Bibliography" heading -- is no heading: a book's list may begin above it on its first page, under a
 *  heading of its own ("Primary Sources"; refkeys K3, 2026-12-14, a book's bibliography lost its first page).
 *  `head`'s place, or that heading's when only flagged entries, page furniture and lists lie between them. */
function runningHeadStart(order: ReturnType<typeof orderOf>, head: number, flagged: Ent[]): number {
    const byAt = [...order].sort((a, b) => a[1] - b[1]);
    const k = byAt.findIndex((x) => x[1] === head);
    if (k < 0) return head;
    const hn = byAt[k][0];
    const bare = (n: unknown) => clean(textOf(n)).replace(/\d+/g, "").trim().toLowerCase();
    const hb = bare(hn);
    // Running: page furniture, or a title printed on several pages (a numbered section's "7 References" is once).
    if (!transparent(hn) && byAt.filter((x) => (x[0].type === "heading" || x[0].type === "paragraph") && bare(x[0]) === hb).length < RUNNING_MIN) return head;
    const isFlagged = new Set(flagged.flatMap((e) => e.blocks || []));
    let seen = false;
    for (let i = k - 1; i >= 0; i--) {
        const n = byAt[i][0];
        if (isFlagged.has(n)) { seen = true; continue; }
        if (transparent(n) || n.type === "list") continue;
        return seen && n.type === "heading" ? byAt[i][1] : head;
    }
    return head;
}

/** A running head is printed on this many pages at least (its page number aside). */
const RUNNING_MIN = 3;

/** A short list at the end, read from this many entries on ... */
const TAIL_MIN = 4;
/** ... its first number at most this (the ones before it lost) ... */
const TAIL_FIRST = 3;
/** ... and at most this much text after it (a summary in another language), in characters and as
 *  a share of the document's text ... */
const TAIL_AFTER = 4000;
const TAIL_AFTER_SHARE = 0.25;
/** ... and a document before it: this much text at least. */
const TAIL_BEFORE = 1500;

/** A year, as an old scan's OCR may spell it too ("I879": ref-match.ts ocrYearsRead). */
function hasYear(text: string): boolean {
    return YEAR_RX.test(text) || YEAR_RX.test(ocrYearsRead(text));
}

/** An old scan's short numbered list at the document's end, when nothing else is read
 *  (1.2.1-citd.1). MJT's 1966 Chemical Engineering Science scan, as Zotero 11's structure has it:
 *  nothing flagged, no "REFERENCES" heading and no entry [1] in the publisher's OCR text layer,
 *  "[2] MARQUENIEL., Znstrum. Pratt. 1962 16 45." typed as a heading, [3]-[6] a list of four (under
 *  MIN_BARE), the French and German summaries after it. Read backwards from the document's last
 *  bracketed or parenthesised label: the numbers before it one by one (an OCR'd label read as the
 *  number due: "[S]" for 5), whatever the block's type -- a heading too; a list item without a
 *  number between two entries is a line of the one before. Kept only with TAIL_MIN entries, the
 *  first at most TAIL_FIRST and printed (an OCR'd label only between two printed ones), every one
 *  with a year (one without allowed when it names a report, a thesis or a publisher), a document
 *  before the first (TAIL_BEFORE) and little text after the last (TAIL_AFTER). A paper's body with
 *  a few bracketed items in it has its text going on after them. The real scan (refsfix,
 *  2026-11-24) also lost [2]'s label: a heading right before the first printed number that reads as
 *  a reference joins as the number before it (lostEntry). */
function tailIn(_s: any, order: Map<any, number>, cut: number): Ent[] {
    const bs: Array<{ n: any; at: number; t: string }> = [];
    for (const [n, at] of order) {
        if (at <= cut || transparent(n) || (n.type !== "heading" && n.type !== "paragraph" && n.type !== "listitem")) continue;
        const kids = Array.isArray(n.content) ? n.content : [];
        if (!kids.some((c: any) => c && typeof c.text === "string")) continue;
        bs.push({ n, at, t: clean(textOf(n)) });
    }
    bs.sort((a, b) => a.at - b.at);
    const numbered = (t: string) => { const l = wvRefListLabel(t); return l && (l.kind === "bracket" || l.kind === "paren") ? l : null; };
    let j = bs.length - 1;
    while (j >= 0 && !numbered(bs[j].t)) j--;
    if (j < 0) return [];
    const last = numbered(bs[j].t)!;
    // The last entry's own lines (list items without a number), then the text after the list.
    let end = j;
    while (end + 1 < bs.length && end - j < MAX_CONT && bs[end + 1].n.type === "listitem" && !wvRefListLabel(bs[end + 1].t)) end++;
    let total = 0, after = 0;
    for (let k = 0; k < bs.length; k++) { total += bs[k].t.length; if (k > end) after += bs[k].t.length; }
    if (after > TAIL_AFTER || after > TAIL_AFTER_SHARE * total) return [];
    // Backwards: the numbers before it, one by one.
    const heads: Array<{ k: number; l: WvRefLabel; ocr?: boolean }> = [{ k: j, l: last }];
    let k = j - 1, cont = 0;
    while (k >= 0 && heads[0].l.n > 1) {
        const want = heads[0].l.n - 1;
        const own = numbered(bs[k].t);
        const l = own ? (own.n === want && own.kind === last.kind ? own : null) : ocrLabel(bs[k].t, (x) => x === want);
        if (l && l.kind === last.kind) { heads.unshift({ k, l, ocr: !own }); cont = 0; k--; continue; }
        if (!own && bs[k].n.type === "listitem" && cont < MAX_CONT) { cont++; k--; continue; }
        break;
    }
    // An OCR'd label only between two printed ones: the run starts at a printed number.
    while (heads.length && heads[0].ocr) heads.shift();
    if (heads.length < TAIL_MIN || heads[0].l.n > TAIL_FIRST) return [];
    // The entry before the first printed number, its label lost, typed as a heading (refsfix,
    // 2026-11-24): MJT's real 1966 scan reads "MARQUENIEL., Znstrum. Pratt. 1962 16 45." for "[2] DE
    // JONG J., MARQUENIE L., ...", a heading right before "[3] ...". It joins the list as the number
    // before, when it reads as a reference (lostEntry); never a paragraph, never further up.
    const h0 = heads[0].k - 1;
    if (h0 >= 0 && heads[0].l.n > 1 && bs[h0].n.type === "heading" && lostEntry(bs[h0].t)) {
        const n = heads[0].l.n - 1;
        const bracket = last.kind === "bracket";
        heads.unshift({ k: h0, l: { n, kind: last.kind, label: bracket ? "[" + n + "]" : "(" + n + ")", rest: bs[h0].t } });
    }
    let before = 0;
    for (let q = 0; q < heads[0].k; q++) before += bs[q].t.length;
    if (before < TAIL_BEFORE) return [];
    const out: Ent[] = [];
    for (let h = 0; h < heads.length; h++) {
        const from = heads[h].k, to = h + 1 < heads.length ? heads[h + 1].k - 1 : end;
        const l = heads[h].l;
        let text = l.label + " " + l.rest;
        const blocks = [bs[from].n];
        for (let q = from + 1; q <= to; q++) { text += " " + bs[q].t; blocks.push(bs[q].n); }
        out.push({ text: clean(text), rects: blocks.flatMap((b) => rectsOf(b)), at: bs[from].at, end: bs[to].at, blocks });
    }
    // Every entry dated -- but one may go without when it reads as a reference all the same (refsfix,
    // 2026-11-24): the real 1966 scan's "[4] SA~IC P. and G. J. BOULT,The fluid flow associated with
    // ..., Nat. Res. Lab. Canada, rep. MT-26." prints no year. A paper's body is not let through so:
    // the other entries are dated, and the undated one names a report, a thesis or a publisher.
    const undated = out.filter((e) => !hasYear(e.text));
    return undated.length === 0 || (undated.length === 1 && UNDATED_REF.test(undated[0].text)) ? out : [];
}

/** What an entry printed without a year names (tailIn): a report and its number ("rep. MT-26",
 *  "Report No. 1234", "Tech. Note 12"), a thesis, a publisher ("Univ. Press", "Verlag"). */
const UNDATED_REF = /\brep(?:ort)?s?\.?\s*(?:no\.?\s*)?[A-Z]{0,6}[-\s]?\d{1,6}\b|\btech(?:nical)?\.?\s+(?:rep(?:ort)?|note|memo(?:randum)?)\b|\b(?:thesis|dissertation|proefschrift|doctoral)\b|\bph\.?\s?d\b|\b(?:press|verlag|publishers?|publishing)\b/i;

/** A heading that is a reference whose label OCR lost (tailIn): short, a capitalised name first, an
 *  abbreviated word ("Znstrum.", "Pratt."), a year and a volume and page ("1962 16 45") -- not a
 *  references title, no label of its own. "MARQUENIEL., Znstrum. Pratt. 1962 16 45." */
function lostEntry(t: string): boolean {
    if (t.length < 15 || t.length > 300 || wvRefListIsTitle(t) || wvRefListLabel(t)) return false;
    if (!/^\p{Lu}[\p{L}'’-]+/u.test(t) || !/\s\p{Lu}\p{Ll}{1,10}\.(?=[\s,])/u.test(t)) return false;
    return hasYear(t) && wvRefVolPages(ocrYearsRead(t)).length > 0;
}

/** A paper with fewer entries than this, and no references heading, is
 *  looked through for references in its footnotes. */
const FOOTNOTE_LIST_MAX = 10;
/** ... when it has at least this many. */
const FOOTNOTE_MIN = 3;

/** References printed as footnotes (1.2.1-refsacc.1; the r4 old papers:
 *  8 of 16 documents, government reports and theses of 1919-1935, cite in
 *  footnotes alone, and Zotero flags none or a few of them). Looked for only
 *  in a document with no references heading and fewer than
 *  FOOTNOTE_LIST_MAX entries read otherwise, so a paper with a list never
 *  gets its footnotes. A footnote is a paragraph or list item at the foot of
 *  its page (only footnotes, page furniture, figures after it on that page)
 *  that starts with its mark -- "4 Maxwell, ...", "12. Sutherland, ...",
 *  "3) ...", "* L. Ubbelohde, ...", "» I. M. Rapp, ..." -- and reads as a
 *  reference: a year, or a volume and page ("Vol. 8, p 738", "68, p. 12"),
 *  and a name; not front matter, not prose, not a bare "loc. cit." /
 *  "op. cit." / "ibid." pointer. FOOTNOTE_MIN of them at least. Added to the
 *  entries in reading order, each block once. */
function withFootnotes(s: any, order: Map<any, number>, es: Ent[], cut: number, title: string): Ent[] {
    // Entries read elsewhere that are footnotes themselves -- a few on each of several pages, as Zotero flags some
    // of an old report's notes (refkeys K3, 2026-12-14) -- do not stand for a list: the other notes are looked for.
    const per = new Map<number, number>();
    for (const e of es) { const p = e.rects && e.rects[0] ? e.rects[0][0] : NaN; per.set(p, (per.get(p) || 0) + 1); }
    const asNotes = per.size >= 4 && !per.has(NaN) && Math.max(...per.values()) <= FOOTNOTES_PER_PAGE;
    if (es.length >= FOOTNOTE_LIST_MAX && !asNotes) return es;
    for (const [n] of order) if ((n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n))) return es;
    const notes = footnotesIn(s, order, cut, title);
    if (notes.length < FOOTNOTE_MIN) return es;
    const covered = new Set<number>();
    for (const e of es) for (let k = e.at; k <= e.end; k++) covered.add(k);
    const add = notes.filter((e) => !covered.has(e.at));
    return add.length ? es.concat(add).sort((a, b) => a.at - b.at) : es;
}

/** A footnote's mark, then a capital (or OCR's 0 for O: "2. 0. E. Meyer"). Since refkeys K3
 *  (2026-12-14, a 1901 dissertation's scan: 6 of its 76 notes read) also a superscript "1)" or
 *  "2)" an old scan's OCR read as one or two symbols before the bracket: "!)", "')", ">)", "#)",
 *  "'!)". */
/** A note's mark an old scan's OCR read as a quote, a caret or two symbols (" Author, ...", "^ Author, ...",
 *  "'* Author, ..."; refkeys K3, 2026-12-14), a name after it: weaker than FOOTNOTE_MARK -- a quoted line starts so
 *  too -- so such a note only adds (footnotesIn). */
const WEAK_MARK = /^\s*[*†‡§¶»^"”'’]{1,2}\s*(?=\p{Lu}\p{Ll})/u;

const FOOTNOTE_MARK = /^\s*(?:\d{1,3}(?:\s*[.)])?|\(\d{1,2}\)|[*†‡§¶»]|[^\s\p{L}\p{N}()[\]{}.,;:-]{1,2}\))\s*(?=["“'‘(]?(?:\p{Lu}|0\.))/u;
const BACK_POINTER = /\b(?:loc\.\s*cit|op\.\s*cit|ibid|idem|l\.\s*c\.)\b/i;
/** "l. c." before a space or a mark, which BACK_POINTER's `\b` after the full stop never matched
 *  ("* Stokes, l.c. ante p. 123.", Lamb), and OCR's "L c." (Ann. IHP 1930, "(9) Voir L c. 7) b)
 *  p. 56-66.") -- since 2026-11-27, case-sensitive: never the initials "L. C." of an author ("L.
 *  C. Woods, Proc. Roy. Soc. A 229, 152 (1955)."). */
const LC_POINTER = /(?<![\p{L}.])(?:l\.\s?c|L\sc)\.(?!\p{L}|\s*\p{Lu}\.)/u;

/** A superscript note number an old scan's OCR read as one or two other characters (2026-11-27,
 *  Franz 1959, J. Acoust. Soc. Am. 31, 1080, MJT's scan): "t A.M. Worthington", "• E.G.
 *  Richardson", "aA. May", "sA. Mallock", ",oM. Minnaert", "n j. H. McMillen", "•4E.G. Richardson",
 *  "aaH. H. Skilling". A symbol or two, a symbol and a lower-case letter, one lower-case letter or
 *  one doubled -- never two different letters, so never a word ("of A. B. Smith", "cf. A. Smith"). */
const OCR_JUNK = "(?:[^\\s\\p{L}]{1,2}|[^\\s\\p{L}]\\p{Ll}|\\p{Ll}[^\\s\\p{L}]?|(?<jj>\\p{Ll})\\k<jj>)";
/** An author's initials and surname, as such a note starts: "A.M. Worthington", "E. N. Harvey",
 *  OCR's "j. H. McMillen" for J. H. */
const INITIALS_NAME = "(?:\\p{Lu}|j)\\.\\s?(?:-?\\s?\\p{Lu}\\.\\s?){0,3}\\p{Lu}\\p{Ll}[\\p{L}'’-]+";
/** A surname as a names-list prints it: a capital and two lower-case letters at least ("Folsom",
 *  "Milne-Thomson"), "O'" or "Mc" before it ("O'Brien", "McMillen"); never a word that opens a
 *  sentence ("Then", "Thus", "See"). Exactly two lower-case letters, then the rest: with "two or
 *  more" each surname could be read in several ways, multiplied over the names of NAMES_LIST, and a
 *  bulleted row of 12 capitalized words froze Zotero for seconds (review of 1.4.0, 2026-12-18). */
const LIST_SURNAME = "(?!(?:The|Then|Thus|This|These|There|Here|However|Hence|See|Also|When|With|From|After|Before|Both|For)\\b)(?:O['’]|Mc)?\\p{Lu}\\p{Ll}{2}[\\p{L}'’-]*";
/** An author list without initials at a note's start (2026-11-29, MJT's "names-list rule", Franz
 *  1959: "x•Helndsmann, Smith, and Ameson, ...", "• Folsom,Howe, and O'Brien, ..."): two surnames
 *  at least, joined by commas and a final "and" / "&", a comma after the last one. */
const NAMES_LIST = LIST_SURNAME + "(?:,\\s?" + LIST_SURNAME + ")*,?\\s?(?:\\sand\\s|&\\s?)" + LIST_SURNAME + ",";
/** OCR's mark at a note's start, the initials and surname after it -- or a names list
 *  (2026-11-29): the body after it must still read as a reference (isNote). */
const OCR_MARK = new RegExp("^\\s*" + OCR_JUNK + "\\s?(?=" + INITIALS_NAME + "|" + NAMES_LIST + ")", "u");
/** A note's OCR'd mark inside a block's text, glued to the note's initials and surname -- a
 *  lower-case letter doubled, after a space (2026-12-02, Franz 1959 p.1094, note 33: Zotero's layout made
 *  the left column's last body line and the note below it one paragraph, "Two wide-band pressure
 *  levels in db relative to aaj. O. Laws and D. A. Parsons, Hydrology reports and papers, ..., April
 *  23 and 24, 1943."). Doubled only (refs1202 fix round 1): no word and no article is a doubled letter glued to
 *  initials, where one letter is ("a J. Fluid Mech. paper", its space lost); and an author after it, as
 *  what follows the surname shows ("," "and" "&" "et al."). */
const MID_NOTE = new RegExp("\\s(?<mm>\\p{Ll})\\k<mm>(?=" + INITIALS_NAME + "(?:,|\\s?(?:and|&)\\s|\\s?et\\s?al\\b))", "u");
/** A year whose "(1" OCR read as one "0" -- "Am. 378 0955)" for "(1955)" in an old scan (2026-11-29,
 *  Franz 1959): a 0 at a word's start, then 9, two digits and the bracket. */
const OCR_YEAR = /(?<!\S)0(9\d\d)\)/g;
/** `s` with OCR_YEAR's years written as printed. */
function ocrYearFix(s: string): string {
    return s.replace(OCR_YEAR, "(1$1)");
}
/** An item of a list that holds a note, its mark or its author garbled by OCR (2026-12-02, MJT "Still 2
 *  references missing for Franz 1959", p.1083's foot: "25 M. Schiffman and D. Spencer, ..." read
 *  "M. Schiffmanand D. Spencer, ..." with no mark, "26 H. Föttinger, ..." read "•6I-I. Y6ttinger, ...").
 *  An author as a reference names one: initials ("M.", OCR's "I-I." for H.) and a real surname followed
 *  by what follows an author ("," "and" "&" "et al." ":") -- never "M. Strasberg points out ...", "J.
 *  Acoust. Soc. Am." or "W. = 1.2 x 10^7" (the refs1202 review) -- or a names list. The surname as
 *  printed, in capitals ("P. A. SAMUELSON :"), or with ONE digit OCR read for a letter ("Y6ttinger").
 *  - With OCR's mark before it (GARBLED_MARK), the item is a note as OCR_MARK's are.
 *  - With no mark at all (MARKLESS_NOTE), only where the notes' numbers have a gap it fills (in
 *    footnotesIn). Until fix round 1 (2026-12-02) the words of its text decided (a title, then a journal's or
 *    publisher's word): four review rounds each found remarks and affiliations that passed. */
const GARBLED_INITIALS = "(?:I-I|\\p{Lu})\\.\\s?(?:-?\\s?(?:I-I|\\p{Lu})\\.\\s?){0,3}";
const GARBLED_SURNAME = "(?:(?:O['’]|Mc)?\\p{Lu}\\p{Ll}[\\p{L}'’-]*?|\\p{Lu}[\\p{L}'’-]*?\\d\\p{Ll}[\\p{L}'’-]*?|\\p{Lu}{2}[\\p{Lu}'’-]*?)";
const GARBLED_AUTHOR = GARBLED_INITIALS + GARBLED_SURNAME + "(?=,|\\s?(?:and|&)\\s|\\s?et\\s?al\\b|\\s?:)";
const GARBLED_MARK = new RegExp("^\\s*" + OCR_JUNK + "\\s?(?=" + GARBLED_AUTHOR + ")", "u");
const MARKLESS_NOTE = new RegExp("^(?:" + GARBLED_AUTHOR + "|" + NAMES_LIST + ")", "u");
/** A block that starts like an OCR'd note, a symbol among its characters, then a capital ("•
 *  Folsom, Howe, and O'Brien, ..."): below a note in its column, it does not end the foot. */
const OCR_NOTE_START = /^\s*(?:[^\s\p{L}]{1,2}|[^\s\p{L}]\p{Ll}|\p{Ll}[^\s\p{L}])\s?(?=["“'‘(]?\p{Lu})/u;
/** A download stamp at a page's foot -- "18 Feb 2011 to 109.171.129.59. Redistribution subject to
 *  ASA license or copyright; see http://..." -- a date and a year, never a note; nor an ACS first
 *  page's "10.1021/la701878n CCC: $37.00 © 2007 American Chemical Society" (FOOTNOTE_MARK reads
 *  its "1" and "0."). */
const STAMP = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.]*\d)|\bredistribution subject to\b|\bcontent downloaded from\b|^\s*(?:doi:?\s*)?10\.\d{4,9}\/|©|\bCCC:/i;
/** A second note in the same block, after the first one's last full stop: its mark (a number or
 *  OCR's characters, group 1), the initials and surname after it -- "... (1948). aA. May et al.,
 *  J. Appl. Phys. 19, 1109 (1948)." */
const NEXT_NOTE = new RegExp("[.)]\\s+(\\d{1,3}|" + OCR_JUNK + ")\\s?(?=" + INITIALS_NAME + ")", "gu");
/** A second note whose authors have no initials (2026-11-30, MJT after refsnames; r5 document 153:
 *  "... p. 1658; 1910. 25 Fery, J. de Phys. (5), 1, p. 551; 1911."): after the first note's full
 *  stop only, a number or OCR's characters (never a bracket or a quote: "(Fery, private
 *  communication)" is a remark), then a names list or one surname and its comma. Weaker than
 *  NEXT_NOTE's initials, so notesOf still asks each part to read as a reference on its own. */
const NEXT_NOTE_NAME = new RegExp("\\.\\s+(?![(\\[{\"“'‘])(\\d{1,3}|" + OCR_JUNK + ")\\s?(?=" + NAMES_LIST + "|" + LIST_SURNAME + ",)", "gu");
/** A dateline -- "(ReceivedMarch 4, 1959)" -- that, under another article's title, starts the
 *  next paper of the issue on this one's last page. */
const RECEIVED = /\(\s*Received\s*(?:\p{L}+\.?\s*)?\d/iu;
/** A section's heading, not an article's title: numbered ("IV. SUMMARY", "2. Flow", "(a)
 *  Apparatus") or a part's name ("Acknowledgements", "Appendix", "References"). */
const SECTION_HEAD = /^\s*(?:\(?(?:\d{1,2}|[ivxlc]{1,5}|[a-h])[.)]\s|(?:acknowledge?ments?|appendi(?:x|ces)|summary|conclusions?|discussion|introduction|notes?)\b)/iu;

/** Does a footnote's text, its mark off, read as a reference: a year or a volume and page? `ocr`:
 *  after the paper's title (an old scan's notes), OCR's "0955)" counts as the year it was (OCR_YEAR). */
function citesWork(body: string, ocr = false): boolean {
    const b = ocr ? ocrYearFix(body) : body;
    return YEAR_RX.test(b) || VP_RX.test(b) || /\b(?:vol\.?\s*[\dIVXLC]|pp?\.?\s*\d)/i.test(b);
}

/** The x extent of a block's boxes on page `p`. */
function xSpan(n: any, p: number): [number, number] {
    let a = Infinity, b = -Infinity;
    for (const r of rectsOf(n)) if (r[0] === p) { a = Math.min(a, r[1]); b = Math.max(b, r[3]); }
    return [a, b];
}

/** Footnotes, each in its block (see withFootnotes). After the paper's own title (`cut`, from
 *  wvRefList's opts.title) an old two-column scan's notes are read as well (2026-11-27, Franz 1959:
 *  0 of its references read; 16 notes on its first page, OCR made most marks letters or bullets,
 *  Zotero's structure data has them as list items at the foot of each column; Guard:
 *  test/refs-match.spec.js "Franz 1959"):
 *  - a mark OCR misread (OCR_MARK), when the author's initials and surname follow it, or since
 *    2026-11-29 an author list without initials ("x•Helndsmann, Smith, and Ameson, ...",
 *    NAMES_LIST) -- the mark left out of the entry's text, so that the matcher sees the author
 *    first; OCR's "0955)" read and written as "(1955)" (OCR_YEAR);
 *  - at the foot of its COLUMN: a block after it in reading order that sits beside it (no
 *    horizontal overlap: the next column) does not end it, nor another note of its list;
 *  - since 2026-12-02, another item of a list that holds such a note, its mark garbled or lost by OCR, in
 *    an unbroken run of such items beside the note, when it starts with an author (GARBLED_MARK;
 *    MARKLESS_NOTE: initials and a real surname, or a names list) and reads as a note with a year --
 *    with no mark at all, only where the notes' numbers have a gap it fills: Franz's p.1083, notes 25
 *    and 26 beside note 27. These only add entries: they never count in the cap per page, nor in the
 *    pages or the minimum;
 *  - since 2026-12-02 (refs1202), a note the layout merged into its column's last body line, from
 *    its OCR'd mark -- a doubled letter glued to the author's initials -- on (MID_NOTE): Franz's p.1094,
 *    note 33. It only adds too: never in the cap, the pages or the minimum;
 *  - two notes the layout merged into one block are two entries (NEXT_NOTE, both read as
 *    references), the second with its own box when the text map has it;
 *  - the paper's first page (the last of the PDF's first two that prints the title: a cover
 *    sheet may print it first) may hold more than FOOTNOTES_PER_PAGE (16 there): a list printed
 *    before the title is another article's and is not looked at;
 *  - not past the next article's front matter on a later page (a "(Received ...)" line under a
 *    heading that is neither this paper's title nor a section's): the PDF's last page starts
 *    the next paper of the issue, whose own notes are not this one's.
 *  Without the title nothing of this applies: the notes as before. Review fixes (franz.2, the
 *  2026-11-27 review): the cover sheet, the paper's own dateline, "L. C." initials (LC_POINTER),
 *  the cap in blocks that never loses what the first rule reads, stamps as furniture. */
function footnotesIn(s: any, order: Map<any, number>, cut: number, title: string): Ent[] {
    const own = cut >= 0;
    const pageOf = (n: any) => { const r = rectsOf(n); return r.length ? r[0][0] : NaN; };
    let titlePage = NaN, stop = Infinity;
    const parent = new Map<any, any>();
    if (own) {
        // The paper's first page: the last of the first two that prints its title -- after a
        // cover sheet (ResearchGate, JSTOR, Taylor & Francis) that prints it too (franz.2).
        const ct = compactOf(title), key = ct.slice(0, 24);
        const isTitle = (n: any) => { const c = compactOf(textOf(n)); return ct.length >= 12 && c.length <= ct.length + 120 && c.indexOf(key) >= 0; };
        const blocks = [...order].sort((a, b) => a[1] - b[1]);
        for (const [n, at] of blocks) {
            if (at === cut) titlePage = pageOf(n);
            if (at > cut && pageOf(n) <= 1 && pageOf(n) > titlePage && (n.type === "heading" || n.type === "paragraph") && n.flowClass !== "excluded" && isTitle(n)) titlePage = pageOf(n);
            if (Array.isArray(n.content)) for (const c of n.content) if (c && typeof c === "object" && typeof c.text !== "string") parent.set(c, n);
        }
        // Another article's dateline: under a heading of its own -- not this paper's title nor a
        // section's -- among the few blocks above it (franz.2: a paper's own "(Received ...)" under
        // its title, or at its end, stops nothing).
        for (let i = 0; i < blocks.length && stop === Infinity; i++) {
            const [n, at] = blocks[i];
            if (at <= cut || (n.type !== "paragraph" && n.type !== "heading") || !(pageOf(n) > titlePage)) continue;
            const t = clean(textOf(n));
            if (t.length > 300 || !RECEIVED.test(t)) continue;
            for (let j = i; j >= 0 && j >= i - 4; j--) {
                const h = blocks[j][0];
                if (h.type !== "heading") continue;
                const ht = clean(textOf(h));
                if (!isTitle(h) && !SECTION_HEAD.test(ht) && !wvRefListIsTitle(ht) && !otherPart(ht)) { stop = at; break; }
            }
        }
    }
    const ls = leaves(s, order).filter((x) => x.at > cut && x.at < stop);
    /** Does a note that only adds (a garbled or markless one, a merged one) name the paper's own title: its
     *  running head ("G. J. FRANZ: Splashes as Sources of Sound in Liquids, J. Acoust. Soc. Am. 31,
     *  1080 (1959)"; the refs1202 review, round 2), never one of its references? */
    const ownKey = own ? compactOf(title).slice(0, 24) : "";
    const ownTitle = (t: string) => ownKey.length >= 12 && compactOf(t).indexOf(ownKey) >= 0;
    /** The note's text (the mark kept, OCR's left out), or null. */
    const isNote = (n: any): string | null => {
        const t = clean(textOf(n));
        if (t.length < 15 || t.length > 500) return null;
        const m = t.match(FOOTNOTE_MARK);
        // A weak mark (WEAK_MARK) is left out of the text, as OCR's is.
        const o = !m ? t.match(WEAK_MARK) || (own ? t.match(OCR_MARK) : null) : null;
        if (!m && !o) return null;
        const body = t.slice((m || o)![0].length);
        if (wvRefListIsFrontMatter(body) || isProse(t) || (own && STAMP.test(t))) return null;
        for (const bp of [BACK_POINTER, LC_POINTER]) if (bp.test(body) && body.replace(bp, "").replace(/[^\p{L}]/gu, "").length < 25) return null;
        if (!citesWork(body, own)) return null;
        if (!/\p{Lu}[\p{Ll}\p{Lu}'’-]{2,}/u.test(body)) return null;
        return o ? body : t;
    };
    /** Does a note's text, its mark off, read as a note that only adds: isNote's checks and a year, never
     *  the paper's own running head (ownTitle)? */
    const addsNote = (body: string): boolean => {
        if (wvRefListIsFrontMatter(body) || isProse(body) || STAMP.test(body) || ownTitle(body)) return false;
        for (const bp of [BACK_POINTER, LC_POINTER]) if (bp.test(body) && body.replace(bp, "").replace(/[^\p{L}]/gu, "").length < 25) return false;
        return citesWork(body, true) && YEAR_RX.test(ocrYearFix(body)) && /\p{Lu}[\p{Ll}\p{Lu}'’-]{2,}/u.test(body);
    };
    /** The text of a list item that starts with an author, OCR's mark before it left out (GARBLED_MARK) or
     *  with no mark at all (MARKLESS_NOTE: `bare`), when it reads as a note (addsNote), or null. */
    const marklessText = (n: Parameters<typeof isNote>[0]): { text: string; bare: boolean } | null => {
        const t = clean(textOf(n));
        if (t.length < 15 || t.length > 500) return null;
        const m = t.match(GARBLED_MARK);
        if (!m && !MARKLESS_NOTE.test(t)) return null;
        const body = m ? t.slice(m[0].length) : t;
        return addsNote(body) ? { text: body, bare: !m } : null;
    };
    /** A note Zotero's layout merged into the last body line of its column (MID_NOTE): the note's
     *  text and the block's non-space characters before it, when it reads as a note -- isNote's
     *  checks on its own text, a year in it, a full stop or bracket at its end -- or null. Only a
     *  paragraph, after the title; the foot test below applies to the block as to any note. */
    const midNote = (n: Parameters<typeof isNote>[0]): { text: string; skip: number } | null => {
        if (!own || n.type !== "paragraph") return null;
        const t = clean(textOf(n));
        if (t.length > 1500) return null;
        const m = t.match(MID_NOTE);
        if (!m || m.index === undefined) return null;
        const from = m.index + m[0].length;
        const body = t.slice(from);
        if (body.length < 15 || body.length > 300 || !/[.)]\s*$/.test(body)) return null;
        for (const bp of [BACK_POINTER, LC_POINTER]) if (bp.test(body)) return null;
        if (!addsNote(body)) return null;
        return { text: body, skip: nonSpace(t.slice(0, from)) };
    };
    // After the title, the other items of a list that holds a note read by its mark (isNote) may be
    // notes whose mark OCR lost or garbled (2026-12-02, Franz 1959 p.1083): only those in an unbroken
    // run of such items beside that note, in the list's order (the refs1202 review: an item anywhere
    // in the list was taken).
    type Blk = Parameters<typeof isNote>[0];
    const markless = new Map<Blk, { text: string; bare: boolean }>();
    if (own) {
        const lists = new Set<Blk>();
        for (const x of ls) { const par = parent.get(x.n); if (par && par.type === "list" && Array.isArray(par.content)) lists.add(par); }
        const inRange = new Set<Blk>(ls.map((x) => x.n));
        for (const par of lists) {
            const items: Blk[] = (par.content as Blk[]).filter((c) => c && c.type === "listitem" && inRange.has(c));
            const marked = items.map((c) => !!isNote(c));
            if (!marked.some(Boolean)) continue;
            const text = items.map((c, k) => (marked[k] ? null : marklessText(c)));
            for (let k = 0; k < items.length; k++) {
                if (!marked[k]) continue;
                for (let j = k - 1; j >= 0 && !marked[j] && text[j]; j--) markless.set(items[j], text[j]!);
                for (let j = k + 1; j < items.length && !marked[j] && text[j]; j++) markless.set(items[j], text[j]!);
            }
        }
    }
    const out: Array<Ent & { page: number; strict: boolean; markless: boolean; bare: boolean; mid: boolean; weak: boolean }> = [];
    for (let i = 0; i < ls.length; i++) {
        const x = ls[i];
        const mk = markless.get(x.n);
        const mid = mk ? null : isNote(x.n) ? null : midNote(x.n);
        const t = mk ? mk.text : mid ? mid.text : isNote(x.n);
        if (!t) continue;
        // At the foot of its page: what follows on the page is a footnote
        // too, page furniture or a figure -- after the title, or a block of
        // the next column, an OCR'd note, a download stamp, another item of
        // the note's list. `strict`: by the first rule alone, with a mark
        // that is no OCR's (franz.2: what the cap below falls back to).
        const p = pageOf(x.n);
        const weak = !mk && !mid && !FOOTNOTE_MARK.test(clean(textOf(x.n))) && WEAK_MARK.test(clean(textOf(x.n)));
        let foot = Number.isFinite(p), strict = foot && !mk && FOOTNOTE_MARK.test(clean(textOf(x.n)));
        const [xa, xb] = xSpan(x.n, p);
        for (let j = i + 1; j < ls.length && (foot || strict); j++) {
            const y = ls[j];
            if (pageOf(y.n) !== p) break;
            const u = clean(textOf(y.n));
            if (transparent(y.n) || FOOTNOTE_MARK.test(u)) continue;
            strict = false;
            if (isNote(y.n)) continue;
            if (own) {
                const [ya, yb] = xSpan(y.n, p);
                if (Math.min(xb, yb) <= Math.max(xa, ya) || OCR_NOTE_START.test(u) || OCR_MARK.test(u) || STAMP.test(u) || (parent.get(y.n) && parent.get(y.n) === parent.get(x.n))) continue;
            }
            foot = false;
        }
        if (!foot) continue;
        const e: Ent = { text: t, rects: (mid && boxesFrom([x.n], mid.skip)) || rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] };
        // (OCR's mark left out of the text: its characters still count in the text maps. OCR's
        // "0955)" written "(1955)" once the boxes are cut, the text maps count what OCR read.)
        for (const n of own ? notesOf(e, nonSpace(clean(textOf(x.n))) - nonSpace(t)) : [e]) out.push(Object.assign(n, own ? { text: ocrYearFix(n.text) } : {}, { page: p, strict, markless: !!mk, bare: !!mk && mk.bare, mid: !!mid, weak }));
    }
    // The same text at the foot of REPEAT_PAGES pages or more is page furniture -- a download stamp's date and time
    // on every page of a scan (refkeys K3, 2026-12-14: six such "notes" read, and nothing else) -- never a note.
    const onPages = new Map<string, Set<number>>();
    for (const e of out) { const k = compactOf(e.text); if (!onPages.has(k)) onPages.set(k, new Set()); onPages.get(k)!.add(e.page); }
    // But a note that names an author and a year ("* See Rawls, A Theory of Justice (1971)." under three pages) cites
    // a work: its first copy stays (review of 1.4.0, 2026-12-18).
    const first = new Map<string, number>();
    out.forEach((e, i) => { const k = compactOf(e.text); if (!first.has(k)) first.set(k, i); });
    for (let i = out.length - 1; i >= 0; i--) {
        const k = compactOf(out[i].text);
        if (onPages.get(k)!.size >= REPEAT_PAGES && !(first.get(k) === i && repeatedCites(out[i].text))) out.splice(i, 1);
    }
    // A note with no mark at all is kept only where the numbers of the notes around it have a gap it
    // fills (refs1202 fix round 1, 2026-12-02; Franz 1959: ... "•9" (19), four notes whose numbers OCR lost, [25],
    // "•6" (26)): beside it a note whose number is read, the numbers before and after it known -- the
    // last digit alone where OCR left one -- and between them room for the notes read there and for
    // it, with one more at most unread. Never after the last number: nothing shows a gap there.
    const bare = new Set<number>();
    if (out.some((e) => e.bare)) {
        /** A note's number: whole, or its last digit (`ocr`); null when OCR left none. */
        const numberOf = (e: typeof out[number], k: number): { n: number; ocr: boolean } | null => {
            if (e.bare || e.mid) return null;
            const t = k > 0 && out[k - 1].at === e.at ? e.text : clean(textOf(e.blocks![0]));
            const f = t.match(/^\s*\(?(\d{1,3})/);
            if (f && FOOTNOTE_MARK.test(t)) return { n: Number(f[1]), ocr: false };
            const o = t.match(OCR_MARK) || t.match(GARBLED_MARK);
            const d = o ? o[0].match(/(\d)\s*$/) : null;
            return d ? { n: Number(d[1]), ocr: true } : null;
        };
        const nums = out.map(numberOf);
        /** The blocks between two places that start as a note and read as none (remarks): each took a number. */
        const notes = new Set(out.map((e) => e.at));
        const remarks = (from: number, to: number) => ls.filter((x) => x.at > from && x.at < to && !notes.has(x.at) && !transparent(x.n)
            && (FOOTNOTE_MARK.test(clean(textOf(x.n))) || OCR_NOTE_START.test(clean(textOf(x.n))))).length;
        for (let i = 0; i < out.length; i++) {
            if (!out[i].bare) continue;
            let j = i;
            while (j + 1 < out.length && out[j + 1].bare) j++;
            let lo = i - 1, hi = j + 1;
            while (lo >= 0 && !nums[lo]) lo--;
            while (hi < out.length && !nums[hi]) hi++;
            const a = lo >= 0 ? nums[lo]! : { n: 0, ocr: false }, b = hi < out.length ? nums[hi]! : null;
            if (b && ((lo === i - 1 && lo >= 0) || hi === j + 1) && (a.ocr || b.ocr || b.n > a.n)) {
                const slots = a.ocr || b.ocr ? ((b.n - a.n - 1) % 10 + 10) % 10 : b.n - a.n - 1;
                // Every note between the two numbers, the bare ones among them.
                const free = slots - (hi - lo - 1) - remarks(lo >= 0 ? out[lo].at : -1, out[hi].at);
                if (free === 0 || free === 1) for (let k = i; k <= j; k++) bare.add(k);
            }
            i = j;
        }
    }
    const kept = out.filter((e, k) => !e.bare || bare.has(k));
    // Footnotes are a few per page, on several pages: a page with more is a
    // list (another article's, or one the reader refused), not footnotes --
    // but the paper's own first page, after its title. Counted in blocks (a
    // block of merged notes is one); a page over the cap keeps the notes the
    // first rule reads, as it did before the column rule (franz.2).
    // Markless notes count for nothing here -- not in the cap, nor in the pages or the minimum:
    // each is kept only beside a note of its page that is kept (the refs1202 review: one more item
    // pushed a page of 4 OCR'd notes over the cap and lost all 4), so they only ever add entries.
    // A note by a weak mark (WEAK_MARK) counts on its page for itself only: kept where the page with it holds no more
    // than the cap, it never pushes the page's other notes over it.
    const per = new Map<number, Set<number>>(), perStrict = new Map<number, Set<number>>(), perAll = new Map<number, Set<number>>();
    const add = (m: Map<number, Set<number>>, e: { page: number; at: number }) => { if (!m.has(e.page)) m.set(e.page, new Set()); m.get(e.page)!.add(e.at); };
    // A merged note (midNote) is the same (the refs1202 review, round 2: one pushed a page of 4
    // OCR-marked notes over the cap), kept on any page that is not over the cap -- its own page may
    // hold no other note (Franz's p.1094, note 33).
    for (const e of out) { if (e.markless || e.mid) continue; add(perAll, e); if (e.weak) continue; add(per, e); if (e.strict) add(perStrict, e); }
    const marked = out.filter((e) => !e.markless && !e.mid && (e.weak ? perAll.get(e.page)!.size <= FOOTNOTES_PER_PAGE || (own && e.page === titlePage)
        : per.get(e.page)!.size <= FOOTNOTES_PER_PAGE || (own && e.page === titlePage)
        || (e.strict && perStrict.get(e.page)!.size <= FOOTNOTES_PER_PAGE)));
    // The minimum is asked of the sure marks alone: a weak one only adds (review of 1.4.0, 2026-12-18: three quoted
    // lines at page feet made a list).
    const sure = marked.filter((e) => !e.weak);
    if (new Set(sure.map((e) => e.page)).size < 2 || sure.length < FOOTNOTE_MIN) return [];
    const keptPages = new Set(marked.map((e) => e.page));
    // A page over the cap keeps its strict notes only: its markless and merged notes go with the rest.
    const capped = (pg: number) => (per.get(pg) || new Set()).size > FOOTNOTES_PER_PAGE && !(own && pg === titlePage);
    return kept.filter((e) => (e.markless ? keptPages.has(e.page) && !capped(e.page) : e.mid ? !capped(e.page) : marked.includes(e)))
        .map(({ page, strict, markless: _m, bare: _b, mid: _d, weak: _w, ...e }) => e);
}

/** A note block cut where a second note starts (NEXT_NOTE, NEXT_NOTE_NAME), each part reading as a reference; the
 *  later part's box from the text maps (boxesFrom), else the block's. A number as the second
 *  mark stays in its text, OCR's characters do not. `skip`: the block's non-space characters
 *  before `e.text` starts. */
function notesOf(e: Ent, skip: number): Ent[] {
    const out: Ent[] = [];
    let cur = e, from = skip;
    for (let g = 0; g < 8; g++) {
        let at = -1, head = "";
        NEXT_NOTE.lastIndex = 0;
        NEXT_NOTE_NAME.lastIndex = 0;
        // Both kinds of start in text order; a start by surname alone (NEXT_NOTE_NAME, 2026-11-30)
        // also needs its own note -- up to the next start -- to read as a reference.
        const starts = [...cur.text.matchAll(NEXT_NOTE)].map((m) => ({ m, name: false }))
            .concat([...cur.text.matchAll(NEXT_NOTE_NAME)].map((m) => ({ m, name: true })))
            .sort((a, b) => a.m.index! - b.m.index!);
        for (const { m, name } of starts) {
            const p = /^\d/.test(m[1]) ? m.index! + m[0].indexOf(m[1]) : m.index! + m[0].length;
            const h = cur.text.slice(0, m.index! + 1).trim(), tail = cur.text.slice(p).trim();
            if (h.length < 15 || tail.length < 15 || !citesWork(h, true) || !citesWork(tail, true)) continue;
            if (name) {
                const ends = [tail.search(NEXT_NOTE), tail.search(NEXT_NOTE_NAME)].filter((k) => k > 0);
                if (!citesWork(ends.length ? tail.slice(0, Math.min(...ends) + 1) : tail, true)) continue;
            }
            at = p; head = h; break;
        }
        if (at < 0) break;
        const boxes = e.blocks ? boxesFrom(e.blocks, from + nonSpace(cur.text.slice(0, at))) : null;
        out.push(Object.assign({}, cur, { text: head }));
        from += nonSpace(cur.text.slice(0, at));
        cur = { text: cur.text.slice(at).trim(), rects: boxes || e.rects, at: e.at, end: e.end, blocks: e.blocks };
    }
    out.push(cur);
    return out;
}

/** A note's text found on this many pages is page furniture (footnotesIn). */
const REPEAT_PAGES = 3;
/** An author as a note names one: initials and a surname, or a surname and its comma. */
const REPEAT_AUTHOR = new RegExp("(?<![\\p{L}.])(?:" + INITIALS_NAME + "|" + LIST_SURNAME + ",)", "u");
/** What a stamp says: a time of day, a weekday or a month, a download or a licence. */
const REPEAT_STAMP = /\d:\d\d|\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|may|june|july|august|september|october|november|december|download(?:ed)?|printed|licen[cs]ed?|copyright)\b/i;
/** Does a note repeated on many pages cite a work: an author and a year, and nothing a stamp says? */
const repeatedCites = (t: string): boolean => YEAR_RX.test(t) && REPEAT_AUTHOR.test(t) && !REPEAT_STAMP.test(t) && !STAMP.test(t);

/** A page with more footnotes that read as references than this holds a list. */
const FOOTNOTES_PER_PAGE = 4;
