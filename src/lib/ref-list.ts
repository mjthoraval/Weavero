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
import { wvRefLabelsAfter, wvRefWrappedOne } from "./ref-wrapped";
import { type WvRefCite, wvRefCites, wvRefCitesSteps } from "./ref-cites";
import { type WvSteps, wvStepsNow } from "./steps";
import { wvRowLines, wvSetApart } from "./ref-set-apart";
import { wvRefOwnYears } from "./ref-own-year";
import { type WvAfterLine, wvRefBeforeAppendix, wvRefLooksCited, wvRefPageTitle, wvRefSameStyle, wvRefUnflagged } from "./ref-after-list";
import { wvEndnoteFind, wvEndnoteFindDated, wvEndnoteFindPrinted, wvEndnoteLabel, wvEndnoteParts, wvEndnotePoints, WvEndnoteShelf, wvEndnotesIsTitle, wvEndnoteWorkOfEntry, wvEndnoteWorkOfPart } from "./ref-endnotes";
import { wvOaBeforeNote, wvOaFind, wvOaIsHan, wvOaIsNote, type WvOaLabel, type WvOaNote } from "./ref-other-article";
import { wvHoleAtStart, wvHoleInside, wvHoleIsAuthor, wvHoleRowPrints, wvHoleRowRest } from "./ref-holes";
import { EDITOR_OPEN, EDITOR_REST, ET_AL_REST, NAMED_YEAR, NAME_OPEN, NAME_REST, PAGES_FIRST, SAID_LAST, YEAR_ENDS, YEAR_LABEL } from "./ref-cut-signs";
import { wvRowsAtIndent } from "./ref-indent";
import { wvLateNumbers } from "./ref-late-numbers";
import { wvWithoutLineNumbers } from "./ref-line-numbers";
import { wvLinesTogether } from "./ref-lines-apart";
import { wvLinkListNext, wvPartsByLinks, WV_LINK_WORDS } from "./ref-link-labels";
import { WEAK_MARK, FOOTNOTE_MARK, THESIS_NOTE, withoutCounts, TITLE_DASH_AUTHOR, citesTwo, LETTER_MARK, INITIALS_NAME, LIST_SURNAME, OCR_MARK, MID_NOTE, ocrYearFix, GARBLED_MARK, MARKLESS_NOTE, OCR_NOTE_START, STAMP, NEXT_NOTE, NEXT_NOTE_NAME, RECEIVED, SECTION_HEAD } from "./ref-note-marks";
import { wvRefPoints, wvRefPointsOnly, wvRefSaidBefore, wvRefWithoutPointers } from "./ref-pointers";
import { wvStrayHeadsOut, wvStrayNoWork, wvStrayPageHeads, wvStrayPages } from "./ref-strays";
import { wvRefPuaRead, wvRefUnspace } from "./ref-spacing";
import { wvTextAbsent, wvTextUnreadableSteps } from "./text-unreadable";
import { WHITE_CHARS, wvTrimTrailing } from "./text";
import { type WvSdtRun, wvSdtRunText } from "./sdt-run-text";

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
    /** A further work of the entry before it in the list: one number, one place in the paper's list. */
    part?: true;
    /** The work as the paper prints it, without its authors (moreWorks): `text` has them, when they are certain. */
    printed?: string;
    /** One of the several works of an author's entry (moreWorks): the entry whole, as it was one row before. */
    whole?: string;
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
    /** That run stands under a references heading. */
    under?: boolean;
    /** An author-year entry that starts only once its OCR-spaced year is read (ayYearFix): Zotero reads
     *  no such year, so its not being flagged says nothing (completed). */
    spaced?: boolean;
    /** Its blocks, in the order its text was read from them (a split needs
     *  their text maps: boxesFrom). */
    blocks?: any[];
    apart?: true; // cut out of a block that held another one too (setApart)
    /** A piece of a cut entry keeps all its blocks: how many of their characters, spaces apart, stand before its text
     *  (startOf). A label or authors written in front of the piece are taken off. */
    skip?: number;
    /** ... and how many stand before what is PRINTED of it, where something was written in front: its links begin from there. */
    begin?: number;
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
    // Every paragraph of a document is asked, and a title has 40 letters at most: a long one is not folded to see it.
    if (typeof text !== "string") return isTitleText(text);
    if (text.length > 200) return false;
    // A walk asks each of its passes: the answer is kept for one reading (wvRefListSteps).
    const got = titlesSeen && titlesSeen.get(text);
    if (got !== null && got !== undefined) return got;
    const is = isTitleText(text);
    if (titlesSeen) titlesSeen.set(text, is);
    return is;
}
function isTitleText(text: unknown): boolean {
    // A symbol before it: ACS's "■ REFERENCES".
    const whole = fold(text as string).replace(/^[^\p{L}\p{N}]+/u, "").replace(/[\s.:;-]+$/, "");
    // Letter-spaced, its first letter is no Roman number: "L I T E R A T U R E  C I T E D" (refslearn147).
    if (whole[1] === " " && /^\p{L} \p{L} \p{L} /u.test(whole) && TITLES_TIGHT.has(whole.replace(/[\s-]+/g, ""))) return true;
    const t = whole
        .replace(/^(?:\d+(?:\.\d+)*|[ivxlc]+)[.)]?\s+/, "")
        .replace(/[\s.:;-]+$/, "");
    // (Two titles in two languages are longer than one: "Список использованной литературы / References".)
    if (!(t.length > 0 && (t.length <= 40 || (t.length <= 90 && /[(（/]/.test(t))))) return false;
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
    // Every form below opens with one of these; most texts asked about do not.
    if (!/^\s*[[(/\d]/.test(t)) return null;
    const lab = (m: RegExpMatchArray, kind: WvRefLabel["kind"], label: string): WvRefLabel =>
        ({ n: Number(m[1]), kind, label, rest: t.slice(m[0].length).replace(/^\s+/, "") });
    let m = t.match(/^\s*\[\s*(\d{1,4})\s*\]/);
    if (m) return lab(m, "bracket", "[" + m[1] + "]");
    m = t.match(/^\s*\(\s*(\d{1,4})\s*\)(?=\s*\S)/);
    if (m) return lab(m, "paren", "(" + m[1] + ")");
    // "/8/ Name, 1986" (an OpenEdition journal, 2026-12-26): never a path or a fraction.
    m = t.match(/^\s*\/\s?(\d{1,3})\s?\/(?=\s*\p{Lu})/u);
    if (m) return lab(m, "bracket", "/" + m[1] + "/");
    // Not "1.5 mm": a space or a letter after the dot.
    m = t.match(/^\s*(\d{1,4})\.(?=\s+\S|\p{L})/u);
    if (m) return lab(m, "dot", m[1] + ".");
    // "24- Mbembe A. Necropolitics. ..." (a preprint's whole list, 2026-12-26): a space after the hyphen, never a range.
    m = t.match(/^\s*(\d{1,3})\s?[-–](?=\s+\p{Lu})/u);
    if (m) return lab(m, "dot", m[1] + "-");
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
/** What ayStart and orgStart said of a text, for one reading: the same entry is asked about several times. */
let entryStarts: Map<string, boolean> | null = null;
let orgStarts: Map<string, boolean> | null = null;
/** What clean() made of a text, for one reading: most passes ask for the same blocks. */
let cleaned: Map<string, string> | null = null;
/** Whether a text is a references heading, and a document's paragraphs and list items, kept as `cleaned` is. */
let titlesSeen: Map<string, boolean> | null = null;
let leavesSeen: Map<unknown, ReturnType<typeof leaves>> | null = null;

/** The list items respaced() saw standing apart from the one before in a list that sets its references apart, while
 *  ONE wvRefList call runs: each starts a reference, whatever its text says (an author-year entry with no year,
 *  "submitted", or its year after a long list of authors was joined to the entry before; 2026-12-26). */
let startsApart: Set<unknown> | null = null;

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
    const got = cleaned && cleaned.get(s);
    if (typeof got === "string") return got;
    const t = wvRefPuaRead(s).replace(/\s+/g, " ").trim();
    if (cleaned) cleaned.set(s, t);
    return t;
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
/** The entries' texts are closed up this many at a step. */
const STRIP_STEP = 100;
function* strip(es: Ent[], s?: unknown): WvSteps<WvRefEntry[]> {
    // Letter-spaced text closed up (lib/ref-spacing.ts; lspace, MJT 2026-12-11): the card, the
    // Crossref and Scholar queries and the matching all read the closed text.
    const texts: string[] = [];
    for (const e of es) { if (texts.length % STRIP_STEP === STRIP_STEP - 1) yield; texts.push(wvRefUnspace(e.text, e.blocks)); }
    yield;
    const cites = s ? yield* wvRefCitesSteps(s, es.map((e) => (e.blocks || []).flatMap((b) => Array.isArray(b && b.backRefs) ? b.backRefs : [])), es.map((e) => e.label), texts, es.map((e) => e.apart)) : null;
    yield;
    return es.map((e, i) => {
        const o: WvRefEntry = { text: texts[i], rects: e.rects };
        if (e.label) o.label = e.label;
        // The works of one entry, and references cut out of one block, all keep its blocks: each has the links that begin in it.
        const next = es[i + 1], from = beginOf(e), n = next && e.blocks && next.blocks && next.blocks[0] === e.blocks[0] ? beginOf(next) : 0, to = n > from ? n : undefined;
        const u = e.blocks ? linkOf(e.blocks, e.printed || e.text, from, to) : "";
        if (u) o.url = u;
        if (cites && cites[i].length) o.cites = cites[i];
        if (e.notes) o.notes = e.notes;
        if (e.endnote) o.endnote = true;
        if (e.part) o.part = true;
        if (e.printed) o.printed = wvRefUnspace(e.printed, e.blocks);
        if (e.whole) o.whole = wvRefUnspace(e.whole, e.blocks);
        return o;
    });
}

/** Where what is printed of `e` begins in its blocks, spaces apart. "[61] A. Fox, Phys. Rev. D 95, 084014 (2017); 95, 089901 (2017)":
 *  the second work is "[61] A. Fox, 95, 089901 (2017)", and `skip` stands as far before it as what was written in front is long. */
const beginOf = (e: Ent): number => e.begin ?? e.skip ?? 0;

/** The works of `e`'s entry in the paper's list, `e` among them: its number stands for all of them. */
export function wvRefWorksOf(entries: readonly WvRefEntry[], e: WvRefEntry): WvRefEntry[] {
    let i = entries.indexOf(e), k = i + 1;
    if (i < 0) return [e];
    while (i > 0 && entries[i].part) i--;
    while (k < entries.length && entries[k].part) k++;
    return entries.slice(i, k);
}

/** The external link on the text of `blocks` that belongs to `text` (a run
 *  whose words are in it: an entry cut in two keeps its blocks, and the
 *  other part's link is not its own), http(s) only, a doi.org one first;
 *  "" when none. `from`, `to`: where `text` begins and the next part does, in
 *  the blocks' characters without spaces; a link belongs to the part it begins
 *  in, its pieces on the next line too: the first piece of "Phys. Rev. | Lett.
 *  107, 154502" has only words that the entry's next work prints as well, which
 *  took that DOI for its own (2026-12-31). Internal links (`refs`: back to where the paper cites the
 *  entry, PLOS's numbers) never lead online and are not read. */
function linkOf(blocks: any[], text: string, from = 0, to = Infinity): string {
    let first = "", at = 0, begin = 0, last = "";
    const flat = clean(text).replace(/\s+/g, "");
    for (const b of blocks) {
        for (const r of runsOf(b)) {
            const u = r && r.target && typeof r.target.url === "string" ? r.target.url : "";
            const t = wvSdtRunText(r), n = nonSpace(t);
            if (n && u !== last) { begin = at; last = u; }
            at += n;
            if (!u || !/^https?:\/\//i.test(u) || begin < from || begin >= to) continue;
            const w = clean(t).replace(/\s+/g, "");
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
function* flaggedIn(s: any, order: Map<any, number>): WvSteps<Ent[]> {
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
    yield;
    let seen = 0;
    const stack: any[] = s.content.slice().reverse();
    while (stack.length) {
        const n = stack.pop();
        if (!n || typeof n !== "object" || typeof n.text === "string") continue;
        if (++seen % PASS_STEP === 0) yield;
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
    return wvStepsNow(strip(wvStepsNow(flaggedIn(s, orderOf(s)))));
}

/** A block the reading goes past: page furniture (running heads, page
 *  numbers), figures, captions, equations set apart, a heading of links. */
function transparent(b: any): boolean {
    const f = b && b.flowClass;
    return f === "excluded" || f === "auxiliary" || ["image", "caption", "figure", "math"].includes(b && b.type)
        || (!!b && b.type === "heading" && WV_LINK_WORDS.test(textOf(b)));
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
    return wvStepsNow(strip(labelled(wvStepsNow(detectIn(s, order)), order)));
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

/** The head of a table or figure that follows a list: "Table 1.", "Fig. 3: ...". */
const FLOAT_HEAD = /^(?:tables?|figures?|figs?\.|appendi(?:x|ces)|annex(?:e|es)?)\s+(?:\d{1,3}|[A-Z]|[IVX]{1,4})(?:[.:]|\s*$)/i;

/** Is the paragraph `top[i]` what comes after a numbered list, not the rest of its last entry ("... (2002)." |
 *  "Publisher's note The press remains neutral ...": refslearn147, 2026-12-26)? That entry has its year and its end, the
 *  paragraph starts a sentence with no number in it, or is prose, and the list's next number does not come after it. */
function afterNumbered(top: SdtBlock[], i: number, r: Run): boolean {
    const last = r.entries[r.entries.length - 1], b = top[i], t = clean(textOf(b));
    if (!last || last.empty || Array.isArray(b.previousPart) || !/[.)\]]$/.test(last.text.trim()) || !hasYear(last.text)) return false;
    if (!/^\p{Lu}/u.test(t) || wvRefListLabel(t) || (/\d/.test(t) && !isProse(t) && !FLOAT_HEAD.test(t))) return false;
    let seen = 0;
    for (let k = i + 1; k < top.length && seen < MAX_GAP; k++) {
        const x = top[k];
        if (!x || transparent(x)) continue;
        if (x.type === "heading") return true;
        seen++;
        for (const it of x.type === "list" && Array.isArray(x.content) ? x.content : [x]) {
            const l = wvRefListLabel(textOf(it));
            if (l && l.kind === r.kind && l.n > r.last && l.n <= r.last + MAX_JUMP) return false;
        }
    }
    return true;
}

function* detectIn(s: any, order: Map<any, number>): WvSteps<Ent[]> {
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
            done.push({ text: clean(e.text), rects: e.rects, at: e.at, end: e.end, run: runs, num: e.n, under: r.titled, blocks: e.blocks });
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
    /** The labels of the items after the one being read (`here`), up to a heading (lib/ref-wrapped.ts). */
    const here = { block: 0, item: 0 };
    const ahead = () => wvRefLabelsAfter(s.content, here, (b) => transparent(b), (b) => wvRefListLabel(textOf(b)));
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
        // A label read through OCR's errors is written as the label it is; a bare number too ("1S A. ..." for 18, whose own
        // reading is a glued 1): left as printed, no citation of 18 found it (8 references of an old scan, 2026-12-31).
        const read = lab && lab.kind !== "glued" ? wvRefListLabel(text) : null;
        const own = lab && lab.kind !== "glued" && !(read && read.kind === lab.kind && read.n === lab.n) ? lab.label + " " + lab.rest : text;
        // A bare number, or one glued to the first initial (AIP): under a
        // references heading, or without one when it starts or goes on a run
        // of its own kind (close() then wants the evidence).
        const loose = lab && (lab.kind === "bare" || lab.kind === "glued");
        let wrapped = false;
        const allowed = lab && (!loose || titled || (cur && cur.titled) || !cur || cur.kind === lab.kind);
        if (lab && allowed) {
            if (cur && lab.kind === cur.kind && lab.n > cur.last && lab.n <= cur.last + MAX_JUMP) {
                cur.steps++;
                if (lab.n === cur.last + 1) cur.seq++;
                cur.entries.push({ text: own, rects: rectsOf(it), at: ord(it), end: ord(it), n: lab.n, cont: 0, blocks: [it] });
                cur.last = lab.n;
                return true;
            }
            wrapped = !!cur && !!last && lab.n === 1 && wvRefWrappedOne(lab, cur, ahead());
            if (lab.n === 1 && !wrapped) {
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
        if (last && (inList || cur!.titled || wrapped) && last.cont < MAX_CONT) {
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
    for (const [i, b] of s.content.entries()) {
        if (i % PASS_STEP === PASS_STEP - 1) yield;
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
        if (b.type === "paragraph" && (otherPart(text) || (cur && (cur as Run).titled && afterNumbered(s.content, i, cur)))) {
            close();
            heading(false);
            continue;
        }
        if (b.type === "list" && Array.isArray(b.content)) {
            for (const [k, it] of b.content.entries()) {
                if (!it || typeof it !== "object") continue;
                here.block = i; here.item = k;
                if (!take(it, true)) close();
            }
            continue;
        }
        // A block Zotero set as preformatted text reads as a paragraph (refkeys K3, 2026-12-14: the same
        // scan's entries 15 and 16, set in one such block between two lists, closed its list at 14).
        if (b.type === "paragraph" || b.type === "preformatted") {
            here.block = i; here.item = 0;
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
const INNER_CAPITAL = /^\p{Lu}[\p{Ll}'’]{1,4}\p{Lu}\p{Ll}[\p{Ll}'’-]*(?:,\s*\p{Lu}\.|\s+(?:\p{Lu}\.\s?){1,3},)/u;
/** One author, initials without stops, the year in brackets, a title: "Nielsen C (1995) Animal evolution. ...". Not a
 *  word that a letter names ("Vitamin C (1995) in rain"). */
const LONE_AUTHOR = /^(?!(?:Part|Section|Appendix|Annex|Volume|Vol|Series|Class|Group|Type|Table|Chapter|Vitamin|Hepatitis|Protein)\b)\p{Lu}[\p{Ll}'’-]+(?:[\s-]\p{Lu}[\p{Ll}'’-]+)?\s+\p{Lu}{1,3}\s+\((?:1[6-9]|20)\d\d[a-z]?\)\.?\s+(?:\p{Lu}|["“«])\P{Lu}{3}/u;

/** The end of an entry alone: its DOI, or its press, town and year ("MIT Press, Cambridge, 1999."). In capitals first,
 *  it read as a surname (refslearn147). */
const DOI_ALONE = /^doi:?\s*(?:https?:\/\/(?:dx\.)?doi\.org\/)?10\.\d{4,9}\/\S+$/i;
const PRESS_ALONE = /^(?:\p{Lu}[\p{L}&.'’-]*\s){1,3}(?:Press|Publications?|Publishers?|Publishing|Verlag|Books),\s[^,\d]{2,30}(?:,\s[^,\d]{2,30})?,\s(?:1[6-9]|20)\d\d\.?$/u;

/** Does `text` start an author-year entry: a surname and initials, then a
 *  year within its first 200 characters? "Acrivos, A., and T. S. Lo, 1978,
 *  J. Fluid Mech. ..." (Rev. Mod. Phys.), "de Bruijn, R. A., 1993", "Eggers J,
 *  Villermaux E (2008) ...", an old JFM scan's small capitals as OCR'd:
 *  "CRAPPER,G. D. 1957 ...", "LONGUET-HIQGINMS., S. 1983 ...". Not a
 *  number first (a numbered list is read otherwise), not "In SI units ..."
 *  (two capitals need a comma after them). `plainYear`: a year printed as one number only, as Zotero
 *  reads one (not ayYearFix's). */
function ayStart(text: string, plainYear = false): boolean {
    if (plainYear || !entryStarts) return ayStartRead(text, plainYear);
    let is = entryStarts.get(text);
    if (is === undefined) entryStarts.set(text, is = ayStartRead(text, false));
    return is;
}
function ayStartRead(text: string, plainYear: boolean): boolean {
    // Composed (1.2.1-refsacc.1): "C" + a combining cedilla is "Ç" ("ÇELIK, B. 2011").
    const t0 = String(text || "").normalize("NFC").replace(/^[\s*•·]+/u, "");
    const t = plainYear ? t0 : ayYearFix(t0);
    const y = t.slice(0, 200).search(YEAR_RX);
    if (y < 0 || /^\d/.test(t) || (t.length <= 160 && (DOI_ALONE.test(t) || PRESS_ALONE.test(t)))) return false;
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
    if (LONE_AUTHOR.test(t)) return true;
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
    + "|permissions|copyright|licen[cs]e|declarations?|remerciements|danksagung|agradecimientos|anhang)\\s*[.:]?$|^(?:appendi(?:x|ces)|annex(?:e|es)?|tables?|figures?|fig\\.|box|chapter|section)\\b", "i");
const NUMBERED_HEAD = /^\d{1,2}(?:\.\d{1,2})*[.)]?\s+\p{Lu}[\p{L}\s&'’-]*$/u;
function partHead(text: string): boolean {
    const t = String(text || "").trim();
    return PART_HEAD.test(t) || NUMBERED_HEAD.test(t);
}

/** Is the heading `top[i]` only the running head of the page an author-year list goes on on (the paper's short
 *  title, which Zotero typed a heading on that page; refread145, 2026-12-26: 2 entries read of 13)? It comes first
 *  on the page after `last`'s end, and right under it stands a list whose lines start entries, the first at or
 *  after `last` in the alphabet. */
function headOverList(top: SdtBlock[], i: number, last: Ent): boolean {
    const at = rectsOf(top[i])[0], end = last.rects[last.rects.length - 1];
    if (!at || !end || at[0] !== end[0] + 1) return false;
    const next = top.slice(i + 1).find((b) => b && !transparent(b));
    if (!next || next.type !== "list" || !Array.isArray(next.content) || (rectsOf(next)[0] || [])[0] !== at[0]) return false;
    const starts = next.content.map(textOf).filter((t) => ayStart(t) && YEAR_RX.test(t));
    return starts.length >= 3 && starts.length >= 0.7 * next.content.length && starts[0].localeCompare(last.text, "en", { sensitivity: "base" }) >= 0;
}

/** Does the author-year list go on after `top[i]`: two entries or more start in the next MAX_GAP blocks, before any
 *  heading? One alone may be any dated line after the list's end. */
function listGoesOn(top: SdtBlock[], i: number): boolean {
    let seen = 0, starts = 0;
    for (let k = i + 1; k < top.length && seen < MAX_GAP; k++) {
        const b = top[k];
        if (!b || transparent(b)) continue;
        if (b.type === "heading") return false;
        seen++;
        for (const it of b.type === "list" && Array.isArray(b.content) ? b.content : [b]) if (ayStart(textOf(it)) && ++starts >= 2) return true;
    }
    return false;
}

/** An entry whose author is an organisation, in the author-date form ("Andrus Family Fund. (2000). Retrieved ...",
 *  "MS-Brasil, Ministério da Saúde do Brasil. (2020). Influência ..."): two words or more, or
 *  an acronym ("EAD. (2016)."), no full stop within, "(Hrsg.)" or not, the year in brackets, then a title. One word
 *  alone ("Substâncias. (2016). ...") may end a name begun on the line before. */
const ORG_START = /^(?!(?:In|Retrieved|Available|Paper|From)\b)(?:\p{Lu}{2,}\d*|\p{Lu}[\p{L}\d'’/&-]*,?(?:\s+[\p{L}'’/&()-]+,?){1,14})\.?\s*(?:\((?:Hrsg|Hg|eds?)\.\)\s*)?\((?:(?:1[6-9]|20)\d\d(?:[-–]\d{4})?[a-z]?(?:,\s*[^()]{1,20})?|s\/d|n\.\s?d\.)\)[.:]\s+(?=\P{L}*\p{L})/u;
function orgStart(text: string): boolean {
    if (!orgStarts) return orgStartRead(text);
    let is = orgStarts.get(text);
    if (is === undefined) orgStarts.set(text, is = orgStartRead(text));
    return is;
}
function orgStartRead(text: string): boolean {
    const t = clean(text).replace(/^[•·*]\s*/, ""), m = t.match(ORG_START);
    return !!m && m[0].length <= 160 && (t.slice(m[0].length).match(/\p{L}/gu) || []).length >= 8;
}

/** Names written out, then the year: "Yukun Zhu, Ryan Kiros, and Sanja Fidler. 2015. Aligning ..." (every ACL paper),
 *  "Anderson, Elijah, 1999: Code of ...", "Adamic, Lada und Natalie Glance, 2005, The ...", "Pappi, Franz Urban 1987, Methoden ..." (refslearn147, 2026-12-26). Each name
 *  is one to five words with a capital, or a name's small word ("van"); two words at least before the year. */
const THEN_YEAR = /^(?:1[6-9]|20)\d\d[a-z]?\s?([.,:])\s?\S/;
const NAME_WORDS = /^(?:(?:\p{Lu}[\p{L}\p{M}'’.-]*|d[aeiou]s?|del|della|van|von|den|der|ter|la|le|el|bin|al)(?:\s|$)){1,5}$/u;
function namesYear(text: string): boolean {
    // The year is the first number there: straight to it, for a long list's sake.
    const t = clean(text).replace(/^[•·*]\s*/, ""), at = t.search(/\d/);
    if (at < 6 || at > 902) return false;
    const m = t.slice(at, at + 12).match(THEN_YEAR), sep = /[.,]\s$/.test(t.slice(at - 2, at));
    if (!m || !(sep || (m[1] !== "." && /\s/.test(t[at - 1])))) return false;
    const before = t.slice(0, at - (sep ? 2 : 1));
    if (before.length < 5 || before.length > 900) return false;
    const names = before.replace(/\s?\((?:Hrsg|Hg|eds?|dir|coord)\.?\)$/, "").split(/\s?[,;/]\s?(?:(?:and|und|et|y|e)\s|&\s?)?|\s(?:and|und|et|y|e|&)\s/);
    return (names.length >= 2 || /\S\s\S/.test(names[0])) && /^\p{Lu}/u.test(names[0]) && names.every((n) => NAME_WORDS.test(n));
}

/** A line that opens with a bullet. */
const BULLET = /^\s*[•·]/;

/** A line of authors only, the list of them not ended ("Brooks, S. K., Webster, R. K., ..., Greenberg, N., &"): two
 *  names or more with their initials, no year, a comma or "&" last. It opens an entry whose year is on the next line. */
// (A space after an initial is read here only before another one, else after the comma: one way to read each name.)
const AUTHORS_ONLY = /^(?:\p{Lu}[\p{L}'’-]+(?: \p{L}[\p{L}'’-]+){0,3},\s+(?:\p{Lu}\s?\.(?:-|\s(?=\p{Lu}\s?\.))?){1,5},?\s*(?:(?:&|and)\s+)?){2,}(?:&|and)?$/u;
function authorsOnly(text: string): boolean {
    const t = clean(text);
    return /(?:,|&|\band)$/.test(t) && t.length <= 600 && AUTHORS_ONLY.test(t);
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
function* authorYearIn(s: any, order: Map<any, number>, cut: number, min = MIN_BARE): WvSteps<Ent[]> {
    if (!s || !Array.isArray(s.content)) return [];
    const done: Ent[] = [];
    const ord = (n: any) => { const k = order.get(n); return k === undefined ? -1 : k; };
    let titled = false;
    let cur: Array<Ent & { cont: number; para: boolean }> | null = null;
    let runs = 0;
    const close = () => {
        const r = cur;
        cur = null;
        if (!r || r.length < min) return;
        if (r.filter((e) => YEAR_RX.test(e.text)).length / r.length < BARE_YEARS) return;
        runs++;
        for (const e of r) {
            if (done.length >= MAX_ENTRIES) break;
            done.push({ text: clean(e.text), rects: e.rects, at: e.at, end: e.end, run: 100000 + runs, blocks: e.blocks, spaced: e.spaced });
        }
    };
    // An OCR-spaced year written as printed (ayYearFix), so that the list's share of years and
    // the matcher read it.
    /** The text of the entry printed last, in document order: one begun here, or one Zotero flagged that starts none
     *  by this reading ("Peterson, Eugene H 2005. ..."). Its authors are the dash's after it: until refslearn147 the
     *  last entry begun here gave them, and Peterson's three next books were shown under "Jones, L. Gregory". A flagged
     *  line counts when it opens with "Family, Given ... year": the end of an entry ("https://doi.org/...") gives none. */
    let printed = "";
    const flaggedLead = (t: string) => { if (/^\p{Lu}[\p{L}'’ -]*,\s*\p{Lu}[^\d:]{0,200}\(?(?:1[6-9]|20)\d\d(?!\d)/u.test(t)) printed = t; };
    const begin = (it: any, para: boolean, text?: string) => {
        const t = text || textOf(it);
        printed = t;
        cur!.push({ text: ayYearFix(t), rects: rectsOf(it), at: ord(it), end: ord(it), blocks: [it], cont: 0, para, spaced: ayYearFix(t) !== t && !ayStart(t, true) });
    };
    // "The same authors, another year" (1.2.1-refsacc.1): ". 1991b, ApJ, 371,
    // L73" or "———, 1991" after "Iglesias, C. A., & Rogers, F. J. 1991a, ApJ,
    // 371, 408" -- an entry of its own, the authors before written in.
    const ditto = (t: string): string | null => {
        const last = cur && cur.length ? cur[cur.length - 1] : null;
        const m = String(t || "").match(/^\s*(?:[—–_.-]{1,6}\s*,?\s*)(?=\(?(?:1[6-9]|20)\d\d[a-z]?\b)/);
        if (!m || !last) return null;
        const y = printed.search(YEAR_RX);
        const who = y > 0 ? wvTrimTrailing(printed.slice(0, y), WHITE_CHARS + ",(") : "";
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
    /** Does this line open an entry though it holds no person's name and year (ayStart)? An organisation's does once the
     *  one before has its year; a line of authors only when, too, the one before does not stop where a book's
     *  editors come ("... In")? */
    const opens = (t: string): boolean => {
        const last = cur && cur.length ? cur[cur.length - 1] : null;
        if (orgStart(t)) return !last || YEAR_RX.test(last.text);
        return !!last && YEAR_RX.test(last.text) && !/(?:\b(?:in|by|eds?|and)\b[.:]?|[,&:;(])$/i.test(last.text.trim()) && authorsOnly(t);
    };
    /** Is the entry begun last still at its authors (opens())? Its next line joins it, a co-author first or not,
     *  and does not count among the lines an entry may go on for (MAX_CONT). */
    const atAuthors = (): boolean => {
        const last = cur && cur.length ? cur[cur.length - 1] : null;
        return !!last && last.blocks!.length <= MAX_CONT && !YEAR_RX.test(last.text) && authorsOnly(last.text);
    };
    for (const [i, b] of s.content.entries()) {
        if (i % PASS_STEP === PASS_STEP - 1) yield;
        if (!b || typeof b !== "object" || transparent(b)) continue;
        if (ord(b) <= cut) continue;
        const text = b.type === "list" ? "" : textOf(b);
        // The end of the entry before, alone on its line ("143 , 77.", "(20), 200404 (pages 4), URL"),
        // even when Zotero typed it a heading: it joins that entry and the list goes on (xloop
        // 2026-12-13, Bloch et al. 2008 RMP arXiv: the list closed at its fifth entry).
        const part = b.type === "heading" && partHead(text);
        // A table's or figure's head set as a paragraph is no volume and page, though as short as one ("Table 1.").
        if (titled && cur && cur.length && b.type === "paragraph" && FLOAT_HEAD.test(text)) {
            if (!listGoesOn(s.content, i)) { close(); titled = false; }
            continue;
        }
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
            // More than one word: only when the entry or the list goes on after it ("... London: Routledge" | "Rights and
            // permissions" ended it).
            const next = s.content.slice(i + 1).find((x: SpacedNode | null) => x && typeof x === "object" && !transparent(x));
            const goesOn = () => listGoesOn(s.content, i) || (!!next && next.type === "paragraph" && ayTail(textOf(next)) && !FLOAT_HEAD.test(textOf(next)));
            if (/\p{L}$/u.test(lt) && YEAR_RX.test(lt) && !/(?:https?:|www\.|\/)\S*$/i.test(lt) && (!/\s/.test(text.trim()) || goesOn())) {
                join(b, true);
                continue;
            }
        }
        if (titled && cur && cur.length && b.type === "heading" && !part && !wvRefListIsTitle(text) && headOverList(s.content, i, cur[cur.length - 1])) continue;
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
                if (it.reference && !own(it) && !dt) flaggedLead(textOf(it));
                if (own(it)) join(it, true);
                else if (atAuthors()) join(it, true);
                else if (st[i] || opens(textOf(it))) begin(it, false);
                else if (dt) begin(it, false, dt);
                else if ((starts || cur!.length) && startsApart && startsApart.has(it)) begin(it, false);
                else if (starts && !scrambled) join(it, false);
                // A list that starts no entry, made of the entry before's end ("269 , 198. Anderson, P. W.,
                // 1958a, Phys. Rev." | "109 (5), 1492."): joins it -- dropped, both works lost their volume
                // and page (Bloch et al. 2008 RMP arXiv, page 74; xloop round 13).
                else if (!starts && cur!.length && (ayTail(textOf(it)) || tailLead(textOf(it)))) join(it, true);
            });
            continue;
        }
        // (A block set as preformatted text reads as a paragraph, as in detectIn: it closed the list for good.)
        if (b.type === "paragraph" || b.type === "preformatted") {
            const last = cur.length ? cur[cur.length - 1] : null;
            const dt = ditto(text);
            if (b.reference && !Array.isArray(b.previousPart) && !dt) flaggedLead(text);
            if (Array.isArray(b.previousPart) && last && !ayStart(text)) join(b, true);
            else if (atAuthors()) join(b, true);
            else if (ayStart(text) || opens(text)) begin(b, true);
            else if (dt) begin(b, true, dt);
            // An entry after the stop that ends the one before (". Simula, T. P., and P. B. Blakie, 2006": the
            // web address before it ends the line; Bloch et al. 2008 RMP arXiv, page 81; xloop round 10).
            else if (last && /^[.,;]\s+\p{Lu}/u.test(text) && ayStart(text.replace(/^[.,;]\s+/, ""))) begin(b, true, text.replace(/^[.,;]\s+/, ""));
            // After an entry with a bullet, a bullet starts the next, whatever it holds.
            else if (last && BULLET.test(text) && text.length >= 30 && BULLET.test(last.text)) begin(b, true);
            else if (last && tailLead(text)) join(b, true);
            // The rest of a list item's entry in a paragraph of its own joins it too, when the list goes on after
            // it ("Cetron, M., & Simone, P. (2004). Battling ... toolbox." | "Emerging Infectious Diseases,
            // 10(11), 2053-2054."): the list closed there, 50 entries lost (refslearn147, 2026-12-26).
            else if (last && text.length < 300 && !isProse(text) && (last.para || listGoesOn(s.content, i))) join(b, false);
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
function leaves(_s: any, order: Map<any, number>): ReadonlyArray<{ n: any; at: number }> {
    const got = leavesSeen && leavesSeen.get(order);
    if (got) return got;
    const out: Array<{ n: any; at: number }> = [];
    for (const [n, at] of order) {
        if (n.type !== "paragraph" && n.type !== "listitem") continue;
        const kids = Array.isArray(n.content) ? n.content : [];
        if (!kids.some((c: any) => c && typeof c.text === "string")) continue;
        out.push({ n, at });
    }
    out.sort((a, b) => a.at - b.at);
    if (leavesSeen) leavesSeen.set(order, out);
    return out;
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
    // Under a references heading one flagged entry is enough, or some here and there: 1 of 40 hid the 39 others
    // (found by reading, refslearn147, 2026-12-26).
    if (!goesOn && !(es[0].under && own.length) && (own.length < 2 || own[own.length - 1] - own[0] !== own.length - 1)) return false;
    const page = es[0].rects[0][0];
    if (cut >= 0 ? es[0].at <= cut : page < 1) return false;
    let last = 0;
    for (const n of order.keys()) for (const r of rectsOf(n)) if (r[0] > last) last = r[0];
    return page < last || !all.concat(flagged).some((e) => e.at < es[0].at);
}

/** A line that begins another entry, though none this reader knows: a bullet, or a date in brackets among its first
 *  words ("Mundo Vestibular. (s/d). ..."). */
const OTHER_ENTRY = /^\s*[•·*]|^[^()]{2,120}\((?:(?:1[6-9]|20)\d\d[a-z]?|s\/d|n\.?\s?d\.?|o\.?\s?J\.?|s\.?\s?f\.?)[,)]/u;

/** An entry by the authors of the one before, a dash in their place: "– 2008a: ...", "– (ed.). 2013. ...", "– (o.J.): 2010,
 *  ...", "- forthcoming, ...". The dash's own words end where the first group does not. */
const SAME_AUTHORS = /^[-–—―_]{1,6}\s?[,.:]?\s*(?=(?:\((?:eds?|hrsg|hg|dir|coord|org)s?\.?\)[.,:]?\s*)?(?:\(?(?:1[6-9]|20)\d\d[a-z]?\)?[.,:;)\s]|\((?:o\.\s?J|n\.\s?d|s\.\s?f)\.?\)|(?:forthcoming|in press|im Erscheinen|à paraître)\b))/iu;
/** ... with those authors written in, from `before`, the entry it follows; null when it is none or they cannot be told. */
function dashEntry(before: string, own: string): string | null {
    const m = SAME_AUTHORS.exec(own);
    if (!m) return null;
    const who = wvTrimTrailing(before.slice(0, Math.max(0, before.search(YEAR_RX))).replace(/\s*\((?:eds?|hrsg|hg)\.?\)[.,:]?\s*$/i, ""), WHITE_CHARS + ",(:");
    return who.length >= 3 && who.length <= 200 && /^\p{Lu}/u.test(who) && !/\d|https?:/.test(who) ? who + " " + own.slice(m[0].length) : null;
}

/** The heading over a paper's own citation: "TO CITE THIS ARTICLE:", "How to cite", "Pour citer cet article". */
const CITE_HEAD = /\b(?:cite|citation|citer|citar|citar[ei]|zitier\w*)\b/i;

/** Zotero's flagged entries completed: a numbered list read here that runs
 *  through them adds the entries it holds that Zotero did not flag (the run
 *  must cover at least half of the flagged ones: then it is the same list),
 *  and an unflagged block between two flagged entries of the same or the
 *  next page that reads as a reference is one (see the head of this file). */
function* completed(s: any, order: Map<any, number>, flagged: Ent[], cut: number): WvSteps<Ent[]> {
    const covered = new Set<number>();
    const mark = (e: Ent) => { for (let k = e.at; k <= e.end; k++) covered.add(k); };
    for (const e of flagged) mark(e);
    let out = flagged.slice();
    // Numbered runs, and since 1.2.1-refs.8 author-year ones (Rev. Mod. Phys.
    // 1997: the first page of its list under REFERENCES not flagged, the rest
    // flagged).
    const numbered = yield* detectIn(s, order);
    yield;
    const all = numbered.concat(yield* authorYearIn(s, order, cut));
    yield;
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
    yield;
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
    // In an author-year list one that starts as an entry does is enough: a book has no volume, page or DOI
    // (gapEntry). "Nielsen C (1995) Animal evolution. ... Oxford" alone between two flagged lists was lost, with 21
    // more of three papers (refslearn147, 2026-12-26).
    const starts = (t: string) => ayStart(t) || orgStart(t) || namesYear(t);
    const bullets = out.length > 3 && out.filter((e) => BULLET.test(e.text)).length >= 0.6 * out.length;
    const bare = (t: string) => clean(t).replace(/\d+/g, "").trim();
    const isNamed = out.map((e) => !wvRefListLabel(e.text) && starts(e.text));
    const mostNamed = isNamed.filter(Boolean).length >= 0.6 * out.length;
    yield;
    const ls = leaves(s, order);
    // One reference with its link in a column of its own, which Zotero took for a table (cause 16, refslearn147,
    // 2026-12-26): its text stands in the block itself, with no rows. It must start as an entry does, or go on after one.
    const flat = mostNamed ? [...order].filter(([n]) => n.type === "table" && Array.isArray(n.content) && n.content.some((c: SpacedNode | null) => c && typeof c.text === "string")).map(([n, at]) => ({ n, at })) : [];
    const isFlat = new Set(flat.map((x) => x.n));
    const inGap = flat.length ? ls.concat(flat).sort((a, b) => a.at - b.at) : ls;
    // Asked for only where a line may need it: it reads the whole list.
    let sorted: ReturnType<typeof sortedBy> | undefined;
    const flaggedOnes = out, by = () => (sorted === undefined ? (sorted = mostNamed ? sortedBy(flaggedOnes) : null) : sorted);
    const added: Ent[] = [];
    // In reading order both: a gap's own are looked up, the document is not gone through for each gap.
    const headings: Placed[] = [];
    for (const [n, at] of order) if (n.type === "heading") headings.push({ n, at });
    for (let k = 0; k + 1 < out.length; k++) {
        if (k % BLOCKS_STEP === BLOCKS_STEP - 1) yield;
        const a = out[k], b = out[k + 1];
        const pa = a.rects.length ? a.rects[0][0] : NaN, pb = b.rects.length ? b.rects[0][0] : NaN;
        // (Nothing stands between two that touch: the paper's blocks are not gone through for each entry.)
        if (!(Math.abs(pb - pa) <= 1) || b.at - a.end <= 1) continue;
        const gap = placedIn(inGap, a.end, b.at).filter((x) => !covered.has(x.at));
        if (!gap.length || gap.length > MAX_GAP) continue;
        // The list goes on there: two such entries on each side. After its end one stray flagged line may stand
        // ("TO CITE THIS ARTICLE: Brysbaert, M. (2026). ...", "DATE RECEIVED : NOVEMBER 2019").
        // Or in its place in the alphabet.
        const fits = (t: string) => { const key = isNamed[k + 1] ? by() : null; return !!key && inOrder(key(a.text), key(t)) && inOrder(key(t), key(b.text)); };
        const byName = mostNamed && isNamed.slice(0, k + 1).filter(Boolean).length >= 2 && isNamed.slice(k + 1).filter(Boolean).length >= 2;
        // Nothing before a second list's heading is of the first ("DATE RECEIVED : ..." | "REFERENCES"), nor the
        // paper's own citation under its heading beside the list.
        const heads = placedIn(headings, a.end, b.at);
        const newList = Math.max(-1, ...heads.filter((h) => wvRefListIsTitle(textOf(h.n))).map((h) => h.at));
        const cited = (at: number) => { const h = heads.filter((x) => x.at < at).pop(); return !!h && CITE_HEAD.test(textOf(h.n)); };
        // The gap may begin with the end of the entry before it ("... In Leben in Ost-" | "und Westdeutschland, edited by ...").
        const rest = gap.find((x) => !transparent(x.n));
        // The entry a dash's authors are taken from: the one right before it.
        let prev: Ent | null = a;
        let open: Ent | null = byName && a.blocks && rest && /[\p{L},-]$/u.test(a.text) && /^\p{Ll}/u.test(clean(textOf(rest.n))) ? a : null;
        for (const x of gap) {
            if (x.n.reference) { open = null; prev = null; continue; }
            const own = clean(textOf(x.n));
            const same = byName && prev && x.at > newList && own.length >= 20 && own.length <= 1500 && !transparent(x.n) && !isProse(own) ? dashEntry(prev.text, own) : null;
            const table = isFlat.has(x.n);
            const named = (byName || (table && fits(own))) && x.at > newList && !cited(x.at) && own.length >= 30 && own.length <= 1500 && (starts(own) || (bullets && BULLET.test(own))) && !isProse(own);
            // Page furniture only when it is none: a line that starts as an entry does, printed once ("Nielsen C
            // (1995) Animal evolution. ..." at the top of a page, which Zotero took for its running head). One that stops
            // in the middle is the first line of the entry on the next page (pageLines).
            if (transparent(x.n) && !(table && (named || (byName && open))) && !(named && x.n.flowClass === "excluded" && (ayStart(own) || orgStart(own) || /[.)\]>\d]$/.test(own)) && ls.every((y) => y === x || bare(textOf(y.n)) !== bare(own)))) continue;
            const t = same || (!table && gapEntry(own)) || (named ? own : null);
            if (t) {
                const e: Ent = { text: t, rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] };
                added.push(...(table ? tableWorks(e, by()) : [e]));
                prev = open = added[added.length - 1];
            }
            // The lines after such an entry are its own ("Schröder, G. (1999): Der Weg nach vorne für Europas" |
            // "Sozialdemokraten. Ein Vorschlag ..." | "URL: http://...").
            else if (byName && open && open.blocks!.length <= MAX_CONT && own.length < 300 && !isProse(own) && !OTHER_ENTRY.test(own)) {
                open.text += " " + own;
                open.rects = open.rects.concat(rectsOf(x.n));
                open.blocks!.push(x.n);
                open.end = x.at;
            }
            else { open = null; if (!transparent(x.n)) prev = null; }
        }
    }
    yield;
    if (added.length) out = out.concat(added).sort((a, b) => a.at - b.at);
    if (mostNamed) out = firstsBefore(order, ls, out, starts, by);
    if (mostNamed) out = lastsAfter(order, ls, out, starts, by);
    return goesOnAfter(order, ls, out);
}

/** Those of `xs`, in reading order, that stand after place `from` and before place `to`. */
function placedIn<T extends { at: number }>(xs: ReadonlyArray<T>, from: number, to: number): T[] {
    let lo = 0, hi = xs.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m].at > from) hi = m; else lo = m + 1; }
    for (hi = lo; hi < xs.length && xs[hi].at < to;) hi++;
    return xs.slice(lo, hi);
}

/** An author-year list's first entries, which Zotero did not flag, back before it (cause 41, refslearn147, 2026-12-26): the
 *  blocks between the references heading and the first flagged entry, on its page or the one before, that start as an entry
 *  does, or stand in its own list with a year, and come before it in the alphabet. */
function firstsBefore(order: Order, ls: ReadonlyArray<Placed>, es: Ent[], starts: (t: string) => boolean, sorted: () => ((t: string) => string) | null): Ent[] {
    const first = es[0];
    if (es.length < 5 || !first.rects.length) return es;
    let head = -1;
    for (const [n, at] of order) if (at < first.at && at > head && (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n))) head = at;
    if (head < 0) return es;
    const gap = ls.filter((x) => x.at > head && x.at < first.at && !transparent(x.n));
    if (!gap.length || gap.length > MAX_GAP) return es;
    const by = sorted();
    let own: SpacedNode | null = null;
    for (const [n] of order) if (n.type === "list" && Array.isArray(n.content) && n.content.includes((first.blocks || [])[0])) own = n;
    const add: Ent[] = [];
    for (const x of gap) {
        const t = clean(textOf(x.n)), rects = rectsOf(x.n);
        if (t.length < 30 || t.length > 1500 || !YEAR_RX.test(t) || isProse(t) || !rects.length || first.rects[0][0] - rects[0][0] > 1) continue;
        // "da Agra, Cândido, 1975: ...": a name's small word before it.
        const bare = t.replace(/^(?:d[aeiou]s?|del|della|van|von|den|der|ter)\s(?=\p{Lu})/u, "");
        if (by && !inOrder(by(t), by(first.text)) && !inOrder(by(bare), by(first.text))) continue;
        if (starts(t) || starts(bare) || (own && own.content?.includes(x.n) && /^\p{Lu}/u.test(t))) add.push({ text: t, rects, at: x.at, end: x.at, blocks: [x.n] });
    }
    return add.length ? add.concat(es) : es;
}

/** An author-year list's last entries, which Zotero did not flag (refslearn147, 2026-12-26): they follow it at once, no
 *  heading between, start as an entry does, and go on in the list's alphabet. "Yukun Zhu, ... 2015. Aligning ..." alone in
 *  a paragraph under the last flagged list. A web address between belongs to the entry before it. */
function lastsAfter(order: Order, ls: ReadonlyArray<Placed>, es: Ent[], starts: (t: string) => boolean, sorted: () => ((t: string) => string) | null): Ent[] {
    const last = es[es.length - 1], named = es.filter((e) => !LINK_ONLY.test(e.text)).pop()!;
    if (!last.rects.length) return es;
    const stop = Math.min(Infinity, ...[...order].filter(([n, at]) => n.type === "heading" && !transparent(n) && at > last.end).map(([, at]) => at));
    const add: Ent[] = [];
    let by: ((t: string) => string) | null = null;
    let page = last.rects[last.rects.length - 1][0], prev: string | null = null, open: Ent | null = null, links = 0;
    for (const x of ls) {
        if (x.at <= last.end || transparent(x.n)) continue;
        const t = clean(textOf(x.n)), r = rectsOf(x.n);
        if (x.at >= stop || !r.length || r[0][0] - page > 1) break;
        page = r[r.length - 1][0];
        if (t.length >= 30 && t.length <= 1500 && YEAR_RX.test(t) && starts(t) && !isProse(t) && (by = sorted()) && inOrder(prev ?? by(named.text), by(t))) {
            add.push(open = { text: t, rects: r, at: x.at, end: x.at, blocks: [x.n] });
            prev = by(t);
            continue;
        }
        if (!LINK_ONLY.test(t.replace(/\s/g, "")) || ++links > MAX_CONT) break;
        if (!open) continue;
        open.text += " " + t;
        open.rects = open.rects.concat(r);
        open.blocks!.push(x.n);
        open.end = x.at;
    }
    return add.length ? es.concat(add) : es;
}

/** The works of such a "table": one, or a whole piece of the list ("... 13(3), 316-324. Berger, Peter & Luckmann, Thomas
 *  (1966). The social ..."): the next starts after a full stop with a surname, a given name and the year in brackets, in
 *  its place in the alphabet. */
function tableWorks(e: Ent, by: ((t: string) => string) | null): Ent[] {
    const cuts = [0];
    if (by) for (const m of e.text.matchAll(/[.\]]\s(?=\p{Lu}[\p{L}'’-]+,\s\p{Lu}[^\d()]{0,200}\((?:1[6-9]|20)\d\d)/gu)) {
        const c = m.index! + m[0].length, at = cuts[cuts.length - 1];
        if (c - at >= 40 && inOrder(by(e.text.slice(at)), by(e.text.slice(c)))) cuts.push(c);
    }
    return cuts.length > 1 ? cutInto(e, cuts) : [e];
}

/** A line that is only a web address, the day it was read after it or not. */
const LINK_ONLY = /^<?(?:https?:\/\/?|www\.)\S+(?:\s?[([]?[\p{L}:.\s]{0,20}\d{1,2}[./]\d{1,2}[./]\d{4}[)\]]?\.?)?$/u;
/** What an entry is sorted by: its text ("Zentgraf, Kristine"), or its first author's last name ("Yukun Zhu, ..."). */
const SORTED_BY: Array<(t: string) => string> = [
    (t) => t.replace(/^[\s•·*]+/, "").slice(0, 60),
    (t) => t.replace(/^[\s•·*]+/, "").slice(0, 200).split(/,|\s(?:and|und|et|y|e|&)\s|(?<!\b\p{Lu})\.\s|\s?\(/u)[0].trim().split(/\s+/).pop() || "",
];
/** One comparer for all: localeCompare with options makes its own at every call. */
const ALPHABET = new Intl.Collator("en", { sensitivity: "base", ignorePunctuation: true });
function inOrder(a: string, b: string): boolean { return ALPHABET.compare(a, b) <= 0; }
/** The order nine in ten of the list's entries keep, or null. */
function sortedBy(es: Ent[]): ((t: string) => string) | null {
    const ts = es.map((e) => e.text).filter((t) => !LINK_ONLY.test(t));
    return ts.length < 5 ? null : SORTED_BY.find((k) => { const ks = ts.map(k); return ks.filter((x, i) => i > 0 && inOrder(ks[i - 1], x)).length >= 0.9 * (ks.length - 1); }) || null;
}

/** An entry's own tag, "[Rebelo et al. 2011]", "[MakeMusic Inc 2014]". */
const NAME_TAG = /^\[[^\]\d]{2,90}(?:1[6-9]|20)\d\d[a-z]?\]\s*\S/;
/** ... at a piece's start: no date of a visit, no key of another entry in a sentence ("[Accessed June 2010]", "[Oak 2011], pages 11-29"). */
const KEY_FIRST = /^\[(?!(?:accessed|cited|seen|viewed|retrieved|original|online|consult|abgerufen|zugriff)\b)[^\]\d]{2,90}(?:1[6-9]|20)\d\d[a-z]?\]\s*[^\s,.;]/iu;

/** A flagged list of tagged entries whose last page or column Zotero did not flag (cause 55, refslearn147, 2026-12-26): the
 *  list block that follows at once, no heading and no paragraph between, half of its items tagged too, two at least. */
function goesOnAfter(order: Order, ls: ReadonlyArray<Placed>, es: Ent[]): Ent[] {
    const last = es[es.length - 1];
    if (es.length < 5 || !last.rects.length || es.filter((e) => NAME_TAG.test(e.text)).length < 0.8 * es.length) return es;
    let page = last.rects[last.rects.length - 1][0];
    const items: Placed[] = [];
    for (const x of ls) {
        if (x.at <= last.end || transparent(x.n)) continue;
        const r = rectsOf(x.n);
        if (x.n.type !== "listitem" || x.n.reference || !r.length || r[0][0] - page > 1) break;
        page = r[r.length - 1][0];
        items.push(x);
    }
    if (!items.length) return es;
    const stop = Math.min(Infinity, ...[...order].filter(([n, at]) => n.type === "heading" && !transparent(n) && at > last.end).map(([, at]) => at));
    const mine = items.filter((x) => x.at < stop), texts = mine.map((x) => clean(textOf(x.n))), n = texts.filter((t) => NAME_TAG.test(t)).length;
    if (n < 2 || n < 0.5 * mine.length) return es;
    const out = es.slice();
    mine.forEach((x, k) => {
        const e: Ent = { text: texts[k], rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] };
        if (NAME_TAG.test(e.text)) out.push(e); else out[out.length - 1] = joinTwo(out[out.length - 1], e);
    });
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

/** Where character `p` of the text of `e` stands in its blocks, spaces apart: what boxesFrom asks for. */
const startOf = (e: Ent, p: number): number => (e.skip || 0) + nonSpace(e.text.slice(0, p));
/** The box of the text of `e` from character `p` on, or all of its boxes. */
const boxAt = (e: Ent, p: number): number[][] => (e.blocks && boxesFrom(e.blocks, startOf(e, p))) || e.rects;

/** `e` cut at character `p` of its text: the first part keeps the entry's
 *  boxes (its mark stays where it was), the second gets its own from the
 *  text maps (its mark goes beside it), or the entry's when there is none. */
function cutAt(e: Ent, p: number): [Ent, Ent] {
    const head = e.text.slice(0, p).trim(), tail = e.text.slice(p).trim();
    return [Object.assign({}, e, { text: head }), { text: tail, rects: boxAt(e, p), at: e.at, end: e.end, skip: startOf(e, p) }];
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
            let cur = e, n = l.n;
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
                const [a, b] = cutAt(cur, hit.index + 1);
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

/** `es` with the end of its list whose numbers an old scan's OCR cut to their last digit: after "14.", the entries
 *  "5." to "9.", "0." to "3." for 15 to 23, which Zotero flagged none of and every reader took for another list
 *  (refslearn147, 2026-12-26). The blocks right after the last entry, no other text between, on its page or the next:
 *  each starts with the last digit of the number due, in the list's own way, a name after it, and at least two do, most of
 *  them with a year. Never when 1 is due (11, 21): a list that starts again there reads the same. */
function lostTens(s: unknown, order: Order, es: Ent[], cut: number): Ent[] {
    const last = es[es.length - 1], l = last && es.length >= HOLE_LIST_MIN ? wvRefListLabel(last.text) : null;
    if (!l || l.n < 9 || l.n % 10 === 0 || l.n < es.length * 0.6) return es;
    const add: Ent[] = [];
    let dated = 0, page = last.rects.length ? last.rects[last.rects.length - 1][0] : NaN;
    for (const x of freeLeaves(s, order, es, cut)) {
        if (x.at <= last.end || transparent(x.n)) continue;
        const t = clean(textOf(x.n)), d = wvRefListLabel(t), n = l.n + add.length + 1, r = rectsOf(x.n);
        if (!d || d.kind !== l.kind || (d.n !== n % 10 && !(add.length && d.n === n)) || !/^["“'‘]?\p{Lu}/u.test(d.rest)) break;
        if (!r.length || !(r[0][0] - page <= 1)) break;
        page = r[r.length - 1][0];
        if (YEAR_RX.test(t)) dated++;
        const label = d.label.replace(String(d.n), String(n));
        add.push({ text: label + " " + d.rest, label, rects: r, at: x.at, end: x.at, blocks: [x.n] });
    }
    return add.length >= 2 && dated >= add.length * 0.6 ? es.concat(add) : es;
}

/** A numbered list with fewer numbers than this proves nothing about one it misses. */
const HOLE_LIST_MIN = 5;
/** The numbers missing in a row, at most, for a lost one to be looked for. */
const HOLE_MAX = 10;
/** Blocks before the list's [2] looked through for its [1]. */
const HOLE_FIRST = 3;

/** Each block's place in the document. */
type Order = ReturnType<typeof orderOf>;

/** Two rows of a list whose numbers leave a hole: `i` the last row before it (-1: the list starts at 2), `j` the first
 *  after it, `miss` the numbers between. `form` writes a number as the list prints it. */
interface Hole { i: number; j: number; miss: number[]; form: (n: number) => string }

/** The holes of a list whose rows, most of them, start with a number of one kind, always rising: none when the
 *  numbers start again or go back, for then a missing one is not known to be one (refhole142). */
function holesIn(es: Ent[]): Hole[] {
    const kindOf = (l: WvRefLabel) => (l.kind === "glued" ? "bare" : l.kind);
    const labs = es.map((e) => wvRefListLabel(e.text));
    const count = new Map<string, number>();
    for (const l of labs) if (l) count.set(kindOf(l), (count.get(kindOf(l)) || 0) + 1);
    let kind = "", most = 0;
    for (const [k, c] of count) if (c > most) { kind = k; most = c; }
    if (most < HOLE_LIST_MIN || most / es.length < 0.6) return [];
    const out: Hole[] = [];
    let i = -1, last = 0;
    for (let j = 0; j < es.length; j++) {
        const l = labs[j];
        if (!l || kindOf(l) !== kind) continue;
        if (l.n < last) return [];
        const n = l.n - last - 1;
        // Before the first number, only the list's [1], or as many rows without a number as it misses.
        if (n > 0 && n <= HOLE_MAX && (i >= 0 || n === 1 || n === j)) {
            const end = l.kind === "glued" ? "" : " ";
            out.push({ i, j, miss: Array.from({ length: n }, (_x, k) => last + 1 + k), form: (m) => l.label.replace(String(l.n), String(m)) + end });
        }
        i = j;
        last = l.n;
    }
    return out;
}

/** The blocks no row of `es` holds, from `cut` on. */
function freeLeaves(s: unknown, order: Order, es: Ent[], cut: number): ReturnType<typeof leaves> {
    const covered = new Set<number>();
    for (const e of es) for (let k = e.at; k <= e.end; k++) covered.add(k);
    return leaves(s, order).filter((x) => x.at > cut && !covered.has(x.at));
}

/** The free blocks inside a hole, or the few right before the list when it starts at 2. */
function inHole(free: ReturnType<typeof leaves>, es: Ent[], h: Hole): ReturnType<typeof leaves> {
    const b = es[h.j].at;
    if (h.i >= 0) return free.filter((x) => x.at > es[h.i].end && x.at < b);
    const before = free.filter((x) => x.at < b);
    // Running heads and page numbers count for nothing.
    const near = before.filter((x) => x.n.flowClass !== "excluded").slice(-HOLE_FIRST);
    return near.length ? before.filter((x) => x.at >= near[0].at) : [];
}

/** References whose number the parser does not read, found by the hole it leaves (lib/ref-holes.ts, refhole142): one
 *  in the row above ("32 S. Marsh, ... (1980). 33M. V. Gale, ... (2020)."), cut off it; or in a block no row
 *  holds ("]A. Carter, Leo T., ..." between 13 and 15), made a row. The number itself printed there is proof enough
 *  between its two neighbours. One a scan's OCR misread is taken only when the hole holds as many such starts, and
 *  rows without a number, as it misses numbers: each then has its own. */
function unglued(s: unknown, order: Order, es: Ent[], cut: number): Ent[] {
    const holes = holesIn(es);
    if (!holes.length) return es;
    const free = freeLeaves(s, order, es, cut);
    /** What starts at `at` (a block's place) + `off` (characters of row `row`): a row without a number, a block of a
     *  row (`k`), a place inside a row, a free block (`leaf`). */
    interface Start { at: number; off: number; row: number; k: number; leaf?: ReturnType<typeof leaves>[number]["n"]; rest: number; exact: number }
    const cuts = new Map<number, Array<Start & { n: number; form: Hole["form"] }>>();
    const rows: Array<{ before: number; e: Ent }> = [];
    for (const h of holes) {
        // Rows without a number before the first one: theirs to have (renumbered).
        if (h.i < 0 && h.j > 0) continue;
        const st: Start[] = [];
        const start = (text: string, base: Omit<Start, "rest" | "exact">) => {
            let got: Start | null = null;
            for (const m of h.miss) {
                const x = wvHoleAtStart(text, m);
                if (x && (x.exact || !got)) got = { ...base, rest: x.rest, exact: x.exact ? m : 0 };
                if (x && x.exact) break;
            }
            if (got) st.push(got);
        };
        for (let r = Math.max(h.i, 0); h.i >= 0 && r < h.j; r++) {
            const e = es[r];
            if (r > h.i) st.push({ at: e.at, off: 0, row: r, k: 0, rest: 0, exact: 0 });
            const blocks = e.blocks || [];
            let from = 0;
            for (let k = 1; k < blocks.length; k++) {
                const t = clean(textOf(blocks[k]));
                const off = t ? e.text.indexOf(t, from + 1) : -1;
                if (off < 20 || !YEAR_RX.test(e.text.slice(0, off))) continue;
                from = off;
                start(t, { at: order.get(blocks[k]) ?? e.at, off, row: r, k });
            }
            for (const m of h.miss) {
                const x = wvHoleInside(e.text, m);
                if (x && !st.some((y) => y.row === r && y.off === x.at)) st.push({ at: e.at, off: x.at, row: r, k: -1, rest: x.rest - x.at, exact: m });
            }
        }
        for (const x of inHole(free, es, h)) if (!transparent(x.n)) start(clean(textOf(x.n)), { at: x.at, off: 0, row: -1, k: 0, leaf: x.n });
        st.sort((a, b) => a.at - b.at || a.off - b.off);
        const all = st.length === h.miss.length && st.every((x, k) => !x.exact || x.exact === h.miss[k]);
        let last = 0;
        st.forEach((x, k) => {
            const n = x.exact || (all ? h.miss[k] : 0);
            if (!n || !x.rest || n <= last) return;
            last = n;
            if (x.leaf) {
                const text = h.form(n) + clean(textOf(x.leaf)).slice(x.rest);
                rows.push({ before: h.j, e: { text, label: h.form(n).trim(), rects: rectsOf(x.leaf), at: x.at, end: x.at, blocks: [x.leaf] } });
            }
            else cuts.set(x.row, (cuts.get(x.row) || []).concat({ ...x, n, form: h.form }));
        });
    }
    if (!cuts.size && !rows.length) return es;
    const out: Ent[] = [];
    es.forEach((e, r) => {
        for (const x of rows) if (x.before === r) out.push(x.e);
        const cs = (cuts.get(r) || []).sort((a, b) => a.off - b.off);
        if (!cs.length) { out.push(e); return; }
        const parts = cs.map((c, q) => {
            const text = c.form(c.n) + e.text.slice(c.off + c.rest, q + 1 < cs.length ? cs[q + 1].off : undefined).trim();
            return { text: wvTrimTrailing(text, WHITE_CHARS + "*"), label: c.form(c.n).trim(), rects: boxAt(e, c.off), at: e.at, end: e.end, blocks: e.blocks, skip: startOf(e, c.off + c.rest) - nonSpace(c.form(c.n)), begin: startOf(e, c.off) };
        });
        const head: Ent = { ...e, text: wvTrimTrailing(e.text.slice(0, cs[0].off), WHITE_CHARS + "*") };
        // Cut between two blocks, each row keeps its own: its boxes, its link, the places that cite it.
        const at = cs.map((c) => c.k);
        if (e.blocks && at.every((k) => k > 0)) {
            // `skip` is counted from the part's own first block then: less what of that block was the number, more the one written.
            const own = (p: Ent, from: number, to: number | undefined, skip: number) => {
                const bs = e.blocks!.slice(from, to), ks = bs.map((b) => order.get(b)).filter((k): k is number => k !== undefined);
                Object.assign(p, { blocks: bs, skip, begin: from ? 0 : p.begin, rects: bs.flatMap((b) => rectsOf(b)) }, ks.length ? { at: ks[0], end: Math.max(...ks) } : {});
            };
            own(head, 0, at[0], e.skip || 0);
            parts.forEach((p, q) => own(p, at[q], at[q + 1], nonSpace(clean(textOf(e.blocks![at[q]])).slice(0, cs[q].rest)) - nonSpace(cs[q].form(cs[q].n))));
        }
        out.push(head, ...parts);
    });
    return out;
}

/** Does `part` go on with `head`, a numbered reference cut at a line, a column or a page: as restOf(), and its year
 *  alone ("1954).")? */
function goesOnWith(head: string, part: string): boolean {
    return restOf(head, part) || (!YEAR_RX.test(head) && /^\(?(?:1[6-9]|20)\d\d[a-z]?[).,;]/.test(part));
}

/** References cut in two blocks at a line, a column or a page, found by the hole they leave (refhole142): the first
 *  block, with the missing number, was read by nobody, and the second stood as a row without a number ("what
 *  came next," Made-up Chem. 22, 7 (2002)." between 1 and 3) or was in no row either. The first block is the one
 *  that prints the missing number, between the rows numbered below and above it (or right before the list, for its
 *  [1]), in the list's own way; the rest is what goes on with it, until its year. */
function rejoined(s: unknown, order: Order, es: Ent[], cut: number): Ent[] {
    const holes = holesIn(es);
    if (!holes.length) return es;
    const free = freeLeaves(s, order, es, cut);
    const heads = new Map<number, Ent>(), rows: Array<{ before: number; e: Ent }> = [];
    for (const h of holes) {
        // Page furniture and side notes too: Zotero took a page's last lines for a running foot.
        const own = inHole(free, es, h);
        let from = -1;
        for (const m of h.miss) {
            const k = own.findIndex((x, q) => { if (q <= from) return false; const l = wvRefListLabel(clean(textOf(x.n))); return !!l && l.n === m && l.label === h.form(m).trim(); });
            if (k < 0) continue;
            const first = own[k];
            const l = wvRefListLabel(clean(textOf(first.n)))!;
            const label = h.form(m).trim();
            const e: Ent = { text: h.form(m) + l.rest, label, rects: rectsOf(first.n), at: first.at, end: first.at, blocks: [first.n] };
            // The row without a number right after it, when nothing else stands between: the rest.
            const row = es.findIndex((x, q) => q > h.i && q < h.j && x.at > first.at);
            const next = own.slice(k + 1).find((x) => !transparent(x.n));
            if (row >= 0 && !(next && next.at < es[row].at) && !heads.has(row) && !wvRefListLabel(es[row].text) && !YEAR_RX.test(e.text) && goesOnWith(e.text, es[row].text)) {
                heads.set(row, { ...joinTwo(e, es[row]), label });
                from = k;
                continue;
            }
            let whole = e, q = k + 1;
            for (let c = 0; q < own.length && c < MAX_CONT && !YEAR_RX.test(whole.text); q++) {
                const x = own[q], t = clean(textOf(x.n));
                if (transparent(x.n)) continue;
                if ((row >= 0 && x.at > es[row].at) || !goesOnWith(whole.text, t)) break;
                whole = { ...joinTwo(whole, { text: t, rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] }), label };
                c++;
            }
            // An author first: a numbered paragraph of the text, read on from its number, is no reference.
            if (!YEAR_RX.test(whole.text) || !wvHoleIsAuthor(l.rest)) continue;
            rows.push({ before: row >= 0 ? row : h.j, e: whole });
            from = q - 1;
        }
    }
    if (!heads.size && !rows.length) return es;
    return es.flatMap((e, k) => rows.filter((x) => x.before === k).map((x) => x.e).concat(heads.get(k) || e));
}

/** `es` with the end of a web address back at its entry: cut at a stop, it stood alone in the next block ("...
 *  https://doi.org/10.1234/drop." | "2015.3982"), held by no entry or read as one of its own (refread145,
 *  2026-12-26). One word with a stop or a slash inside, right after an entry that ends on "address.". */
function addressEnds(s: unknown, order: Order, es: Ent[], cut: number): Ent[] {
    const open = (t: string) => /(?:https?:\/\/|www\.|\b10\.\d{4,9}\/)\S*[._]$/i.test(t.trimEnd());
    // (Longer when it is a path: "org/reports/2015/rain-on-the-old-roads-of-the-north.pdf"; refslearn147.)
    const piece = (t: string) => (t.length <= 40 || (t.length <= 200 && t.indexOf("/") > 0)) && /^[\w~%()-]+(?:[./][\w~%()-]+)+\/?\.?$/.test(t);
    if (!es.some((e) => open(e.text) || AUTHORS_ET_AL.test(e.text))) return es;
    const free = freeLeaves(s, order, es, cut).filter((x) => !transparent(x.n));
    const out: Ent[] = [];
    for (let i = 0; i < es.length; i++) {
        const e = es[i], next = es[i + 1];
        out.push(e);
        const authors = AUTHORS_ET_AL.test(e.text);
        if (!authors && !open(e.text)) continue;
        const x = free.find((y) => y.at > e.end && (!next || y.at < next.at));
        // Its year and title in the next block, which Zotero did not flag.
        if (authors) {
            const t = x ? clean(textOf(x.n)) : "";
            if (x && DATE_FIRST.test(t) && t.length <= JOIN_MAX) out[out.length - 1] = joinTwo(e, { text: t, rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] });
            continue;
        }
        const rest: Ent | null = x ? { text: clean(textOf(x.n)), rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] } : next && !next.label ? next : null;
        if (!rest || !piece(rest.text)) continue;
        out[out.length - 1] = { ...joinTwo(e, rest), text: e.text.trimEnd() + rest.text };
        if (!x) i++;
    }
    return out;
}

/** The number of a row that has none the parser reads ("2 (a) J. W. Chen", "28 online database", "[34) Darrow",
 *  "I. S. H. Lane", or lost altogether), known by the hole it stands in (refhole142): with it "[34]" in the text leads
 *  to the row. The number printed there is enough; otherwise every row of the hole must start as a reference does, and
 *  there must be as many of them as numbers missing. */
function renumbered(es: Ent[]): Ent[] {
    const out = es.slice();
    for (const h of holesIn(es)) {
        const from = h.i + 1, own = es.slice(from, h.j);
        const all = own.length === h.miss.length;
        const starts = own.map((e, k) => (all ? wvHoleRowRest(e.text, h.miss[k]) : null));
        const sure = all && starts.every((x) => x !== null);
        let last = 0;
        own.forEach((e, k) => {
            const m = sure ? h.miss[k] : h.miss.find((n) => n > last && wvHoleRowPrints(e.text, n) > 0);
            if (!m) return;
            last = m;
            const label = h.form(m).trim();
            out[from + k] = { ...e, label, text: label + " " + e.text.slice(sure ? starts[k]! : wvHoleRowPrints(e.text, m)) };
        });
    }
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
            out.push(Object.assign({}, e, { text, rects: boxAt(e, off), skip: startOf(e, off), begin: undefined }));
        }
        off += p.length;
    });
    return out;
}

/** The names and the year that start an author-year entry, whole: "Alder, Amanda; Holm, Beverley & Ash, Paul (1996)", "Alder,
 *  K. / Ash, M. (Hg.) (1986)", "Alder, Östen. 2000." Group 1: the year's bracket. One initial a turn, and the space after it
 *  read in one place only: with "A. B." also read as a run, each author more took three times as long when no year follows
 *  (13 authors 0.3 s, found by the master, 2026-12-26; test/unit/regex-times.unit.ts). */
const NAMES_YEAR = new RegExp("^(?!(?:In|Zu[mr]?|Vo[nm]|Nach|Über|On|To|See|Cf|Vgl|From|Review|Reply|Comment|Response|Rezension|Antwort)\\s)"
    + "(?:(?:van|von|de|der|den|del|della|di|du|da|le|la|ter|dos|das|zu)\\s){0,3}\\p{Lu}[\\p{L}'’-]+(?:\\s\\p{Lu}[\\p{L}'’-]+)?,\\s"
    + "(?:(?:\\p{Lu}\\.(?:\\s?-)?|(?:Jr|Sr|Jnr|al)\\.|\\((?:Hg|Hrsg|Eds?|dir|éds?|orgs?|coords?|Compiler)\\.?\\)|(?:and|und|et|y|e|van|von|de|der|den|del|della|di|du|da|le|la|ter|dos|das)(?=\\s|\\.\\s(?:al\\b|\\(?(?:1[6-9]|20)\\d\\d))\\.?|\\.{3}|…|[&/]"
    + "|\\p{Lu}[\\p{L}'’-]*(?![\\p{L}'’-])(?!\\.(?!\\s(?:1[6-9]|20)\\d\\d)))[\\s,;]*){1,200}"
    + "(?:(\\()(?:1[6-9]|20)\\d\\d[a-z]?(?:[\\s/–-][^()]{0,20})?\\)|\\.?\\s?(?:1[6-9]|20)\\d\\d[a-z]?[.:]\\s)", "u");

/** An author-year item that holds several works (causes 25 and 62, refslearn147, 2026-12-26: 16 papers), books or links
 *  too, which ayParts leaves for want of a volume and page: cut after a full stop or a link, where the next names and
 *  year stand whole, written as the item's own. "In", "Review of", "Zu" before the names: the same work. */
function namedAgain(e: Ent): Ent[] {
    const t = e.text;
    if (t.length < 60 || (t.match(/(?:1[6-9]|20)\d\d[a-z]?[.:)]/g) || []).length < 2) return [e];
    const head = NAMES_YEAR.exec(t);
    if (!head) return [e];
    const cuts = [0];
    let from = head[0].length;
    for (const m of t.matchAll(/(?:[.!?][»”"’)\]]?|(?:https?:\/\/|www\.)\S+)\s+(?=\p{Lu}|(?:van|von|de|der|di|du|da|zu)\s)/gu)) {
        const c = m.index! + m[0].length;
        if (c < from || t.slice(from, c).replace(/[^\p{L}]/gu, "").length < 8 || /(?:^|\s)in[.:]?\s+$/i.test(t.slice(from, c))
            || /(?:^|\s)(?:\p{Lu}\.-?)+\s+$/u.test(t.slice(from, c))) continue; // the initials of that name ("Ada H. Birch, Jr. 2021")
        const next = NAMES_YEAR.exec(t.slice(c));
        if (!next || next[1] !== head[1] || t.slice(c + next[0].length).replace(/[^\p{L}]/gu, "").length < 8) continue;
        cuts.push(c); from = c + next[0].length;
    }
    return cuts.length > 1 ? cutInto(e, cuts) : [e];
}

/** The authors at the start of an entry that has its year at the end, by style: "ALDER, J." and "Alder ME, Birch SL, et al.:" */
const YEAR_LAST: readonly RegExp[] = [
    /^\p{Lu}{2,}[\p{Lu}'’-]*(?:\s\p{Lu}{2,}[\p{Lu}'’-]*)?,\s\p{Lu}\.(?=[\s;])/u,
    /^(?:\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?\s(?![IVX]+:)\p{Lu}{1,3}(?:,\s(?:et\sal\.?)?|(?=:))){1,40}:\s(?=[\p{Lu}\p{N}])/u,
];

/** The same for an item whose works have their year at the end (cause B of the comparison with online lists, refslearn147,
 *  2026-12-26): "GLEICK, J. Caos. ... Campus, 1989. LARSEN-FREEMAN, D.; ...": cut after a year or pages and a full stop,
 *  where names in the item's own style stand. Each half has its year. */
function yearLastAgain(e: Ent): Ent[] {
    const t = e.text;
    if (t.length < 80 || (t.match(/(?:1[6-9]|20)\d\d/g) || []).length < 2) return [e];
    const style = YEAR_LAST.find((x) => x.test(t));
    if (!style) return [e];
    const cuts = [0];
    for (const m of t.matchAll(/\d\.\s+(?=\p{Lu})/gu)) {
        const c = m.index! + m[0].length, from = cuts[cuts.length - 1], next = t.slice(c);
        if (c - from >= 40 && next.length >= 40 && style.test(next) && YEAR_RX.test(t.slice(from, c)) && YEAR_RX.test(next)) cuts.push(c);
    }
    return cuts.length > 1 ? cutInto(e, cuts) : [e];
}

/** Two references in one block, the next one's authors printed right after the year that ends the first, no space
 *  between ("... Note 86, 1978K. Laval et R. Sadourny - Exp..."; refread145, 2026-12-26). Each half has its year. */
function yearGlued(e: Ent): Ent[] {
    const m = e.label ? null : /(?<!\d)(?:1[6-9]|20)\d\d(?=(?:\p{Lu}\.\s?){1,3}\p{Lu}\p{Ll}{2,})/u.exec(e.text);
    const p = m ? m.index + m[0].length : 0;
    if (p < 40 || !YEAR_RX.test(e.text.slice(p)) || e.text.length - p < 40) return [e];
    const [a, b] = cutAt(e, p);
    return [a, { ...e, ...b }];
}

/** Entries that list several works under one number (1.2.1-refs.8, the
 *  2026-11-20 survey's F8; Phys. Rev. styles above all): "[9] J. W. Swegle
 *  ..., J. Appl. Phys. 66, 2838 (1989); A. C. Robinson ..., ibid. 66, 2859
 *  (1989)" is two entries, each with the number, so that each work can be
 *  marked -- cut at "; " before a work's authors when both sides have a year
 *  and a volume and page. The second part's box starts where it does on the
 *  page (boxesFrom), so its mark goes beside it. "Phys. Fluids 22, 224 (1979);
 *  23, 421 (1980)", no authors after the semicolon, is moreWorks' below. */
function* compounds(es: Ent[]): WvSteps<Ent[]> {
    const out: Ent[] = [];
    let seen = 0;
    for (const e of es) {
        if (++seen % BLOCKS_STEP === 0) yield;
        if (!e.label) { out.push(...yearGlued(e).flatMap(ayParts).flatMap(namedAgain).flatMap(yearLastAgain)); continue; }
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
                // The entry's blocks on every part: strip() reads each part's own link from them
                // (linkOf keeps a link whose words are in the part's text). Without them the second
                // work lost its link, and its ring asked Crossref / Scholar (refs-read-8, code review
                // 2026-12-02). Its places too (wvRefCites): "[9]" in the text cites both works.
                out.push({ text, rects: boxAt(e, off), at: e.at, end: e.end, label: e.label, blocks: e.blocks, part: true, skip: startOf(e, off) - nonSpace(e.label!), begin: startOf(e, off) });
            }
            off += p.length;
        });
    }
    return out.flatMap(moreWorks);
}

/** Where one author's next work may start: after a semicolon that follows a year, or at the same year's next letter
 *  ("... 1991a, ApJ, 371, 408. 1991b, ApJ, 371, L73"). */
const MORE_WORKS = /(?<=(?<!\d)(?:1[6-9]|20)\d\d[a-z]?[)\]]?\.?);\s*(?=\S)|(?<=[.,;])\s+(?=(?:1[6-9]|20)\d\d[b-h][,.]\s)/g;
/** What such a piece starts with when it is no further work: small letters or a bracket, a correction, a translation. */
const NO_MORE_WORK = /^(?:(?!ibid)[\p{Ll}([]|(?:Errat|Addend|Corrig|Reprint|Transl|Engl|Sov(?:iet|\.)|See\b|Also\b|Cited\b|JETP|IS[BS]N\b))/u;
/** An author at its start: initials and a surname ("R. v. Mises", not "J. Fluid Mech."), or a surname and initials. */
const OWN_AUTHOR = /^(?:(?:\p{Lu}\.[\s-]*)+(?:(?:v|van|von|de|der|den|le|la|du)\.?\s+){0,2}\p{Lu}[\p{L}'’-]+(?=\s*(?:[,:;(]|and\b|&|et\b|u\.))|\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?,\s*\p{Lu}\.|\p{Lu}[\p{Ll}'’-]+\s\p{Lu}{1,3},|\p{Lu}[\p{L}'’-]+(?:\s(?:and|&|et)\s|\s\((?:1[6-9]|20)\d\d))/u;

/** A note's works, one after the other: "5 Vgl. Karl Alder, Der Regen, München 1994; Norman M. Birch, Flammendes Dach,
 *  München 2004." (cause 3, refslearn147, 2026-12-26). The semicolon ends a work when what is before it ends as one does --
 *  a page or a year, a closing bracket or quote, "Olm: Olmverlag", "2012. Olm" -- and what follows starts with an author
 *  and has a year of its own. Editors stand between semicolons too ("In: Plum, Fritz; Ulm, Peter (Hrsg.)"): the piece
 *  before ends in a name there. */
const WORK_END = /(?:\d\p{L}?(?:\s?ff?)?|[\])»”"]|(?<!\b[Ii]n):\s\p{Lu}[^,;:]{2,40}|(?:1[6-9]|20)\d\d[).]{0,2}\s\p{Lu}[\p{L}/ ]{2,30})\.?\s*$/u;
const NEXT_IN_NOTE = /(?<=[^;]);\s+(?=\p{Lu})/gu;
/** An author first: initials and a surname, or a given name written out ("Norman M. Birch, ", "Dierk Olm/Marita Elm (Hg.), "),
 *  and after the names a title. A place of two words is no name ("New York, Olm Press 1995"). */
const NOTE_AUTHOR = /^(?!(?:New|Los|Las|San|Santa|Den|Novi|Saint|Sankt|St|Bad|Rio|North|South|East|West|United|Dar)\s)(?:(?:\p{Lu}\.[\s-]?){1,3}|\p{Lu}[\p{L}'’-]+\s(?:\p{Lu}\.\s?){0,2})(?:(?:von|van|de|der|den|di|da|du|la|le)\s){0,2}\p{Lu}[\p{L}'’-]+(?=[,:/]|\s(?:and|und|et|&|\())/u;
/** ... or a group's: "OLMA Collaboration, Search for ...". */
const COLLABORATION = /^(?:[\p{Lu}\d][\p{L}\d-]*\s){1,3}Collaborations?\b/u;
const PUBLISHER_FIRST = /^(?:[\p{L}.&]+\s){0,3}(?:Press|Verlag|Publish\p{L}*)(?:\s(?:LLC|Ltd|Inc|Co|GmbH)\.?)?\s?[:,]/u;
function nextInNote(before: string, next: string): boolean {
    if (!WORK_END.test(before)) return false;
    const y = next.search(YEAR_RX);
    // One bracket's second publisher: "H. Alder, Gardens (Dune, New York, 1945; OLIZ, Moscow, 1947)."
    if (/\([^()]*$/.test(before) && (!NOTE_AUTHOR.test(next) || PUBLISHER_FIRST.test(next)) && /^[^();\d]{2,60}(?:1[6-9]|20)\d\d\)[.,]?\s*$/.test(next)) return false;
    // Not a place and its year ("Calverton, MA, USA: 2007."), a publisher, the title's next part ("III, Inv. Rain 8 (1959)").
    if (y < 0 || NO_MORE_WORK.test(next) || next.replace(/[^\p{L}]/gu, "").length < 25 && /:\s\d{4}[a-z]?\.?$/.test(next) || PUBLISHER_FIRST.test(next) || /^(?:[IVX]+,|[IVX]{2,}\.)\s/.test(next)) return false;
    if (ayStart(next) || orgStart(next)) return true;
    const m = next.match(NOTE_AUTHOR);
    // A title, or a journal, between the names and the first number; a publisher alone is none.
    const rest = m ? next.slice(m[0].length, m[0].length + 200).split(/\d/)[0] : "";
    return rest.replace(/[^\p{L}]/gu, "").length >= (/^\p{Lu}\./u.test(next) ? 3 : 6) && !/^[,:]\s(?:\p{Lu}\p{L}+\s){0,3}(?:Press|Verlag|Publish\w*|Universit\p{L}*)\b/u.test(rest);
}

/** A volume, a page, then the year in brackets. */
const VOL_PAGE_YEAR = /^\d{1,4}\s*(?:\([^()]{1,12}\))?\s*[,:]\s*(?:pp?\.\s*)?[A-Za-z]?\d{1,7}(?:\s*[-–—]\s*\d{1,7})?\s*\((?:1[6-9]|20)\d\d\)/;

// The authors a work starts with, cut out only when every one of them reads as a name of the list's own style.
const A_INIT = "\\p{Lu}(?:\\p{Ll}|\\s)?\\.(?:[\\s-]{0,2}\\p{Lu}(?:\\p{Ll}|\\s)?\\.)*";
const A_SUR = "(?:(?:van|von|de|der|den|del|della|di|da|la|le|du|dos|ten|ter|v\\.)\\s+){0,3}\\p{Lu}[\\p{L}'’-]*\\p{L}(?:\\s\\p{Lu}[\\p{L}'’-]*\\p{Ll})?";
const A_JR = "(?:,?\\s(?:Jr|Sr)\\b\\.?)?";
/** "B. P. Barber"; "Barber, B. P." or "Barber BP". */
const A_FIRST = "(?:" + A_INIT + "\\s?" + A_SUR + "|(?:Lord|Sir)\\s" + A_SUR + ")" + A_JR;
const A_LAST = "(?:" + A_SUR + ",?\\s" + A_INIT + "|" + A_SUR + ",?\\s\\p{Lu}{1,3}(?=[\\s,;.:]))" + A_JR;
const A_AND = "(?:and|&|et|und)\\s+";
/** Names of one shape: commas, then one "and", which ends them. */
const aList = (first: string, more: string, least: string) => first + "(?:\\s*[,;]\\s*" + more + ")" + least + "(?:\\s*[,;]?\\s*" + A_AND + more + ")?";
const A_NAMES = "^(" + aList(A_LAST, A_LAST, "*") + "|" + aList(A_LAST, A_FIRST, "*") + "|" + aList(A_FIRST, A_FIRST, "*") + ")(,?\\s+et\\s+al\\b\\.?)?";
const AUTHORS_RX = new RegExp(A_NAMES + "(\\s*:\\s+|\\s*,\\s+|\\s+(?=\\(?(?:1[6-9]|20)\\d\\d)|(?<=\\.)\\s+)(?=\\S)", "u");
/** The same, a full stop after the last: "C. Alder and D. Birch. Rain on roads." */
const AUTHORS_DOT_RX = new RegExp(A_NAMES + "(\\.\\s+)(?=\\S)", "u");
/** What reads as an initial and a name and is none: "U. S. Geological Survey", "M.S. Thesis". */
const NO_AUTHOR = /(?:^|[\s,;])(?:U\.\s?[SK]\.|N\.\s?Y\.)|(?:Thesis|Dissertation|Patent|Survey|Press|Societ|Universit|Institut|Academ|Report|Journal|Zeitschrift)/u;
/** A journal's short title that starts as a name does: "Z. Phys. 41, 5", "C. R. Acad. Sci. Paris 241, 5". */
const NAME_JOURNAL = /^(?:Phys|Chem|Math|Mech|Acad|Appl|Sci|Naturforsch|Kristallogr|Metallk|Elektrochem|Angew|Astrophys|Geophys|Biol|Eng|Inst|Instrum|Opt|Acoust|Theor|Exp)$/;
const A_FIRST_RX = new RegExp("^" + A_FIRST, "u"), A_LAST_RX = new RegExp("^" + A_LAST, "u"), A_AND_RX = new RegExp("^" + A_AND, "u");

/** The authors `work` (no number before it) starts with, and what the paper prints after them; null when they do not
 *  stand out: a name of another shape among them, a journal that reads as one ("C. Alder, J. Drops, 5, 11"). */
function authorsOf(work: string): { names: string; after: string } | null {
    for (const rx of [AUTHORS_RX, AUTHORS_DOT_RX]) {
        const m = rx.exec(work.slice(0, 600));
        if (!m) continue;
        const names = m[1] + (m[2] || ""), rest = work.slice(m[0].length), first = A_FIRST_RX.test(names);
        // Another name follows, of a shape not read, or after a comma where a full stop ends the names.
        // An "and" ends the names: "J. Inv. Drops" after "C. Alder and D. Birch, " is the journal.
        const closed = /[\s,;](?:and|&|et|und)\s/.test(m[1]);
        const j = closed ? null : /^(?:\p{Lu}\.[\s-]{0,2})+(\p{Lu}\p{L}+)\.\s/u.exec(rest);
        if (NO_AUTHOR.test(names) || OWN_AUTHOR.test(rest) || A_AND_RX.test(rest) || !first && A_LAST_RX.test(rest) || j && !NAME_JOURNAL.test(j[1])) continue;
        if (/^\d/.test(rest) && !/^(?:1[6-9]|20)\d\d(?!\d)/.test(rest)) continue;
        const several = !m[2] && /[,;]/.test(names) && !/[\s,;](?:and|&|et|und)\s/.test(names);
        // The last of several without an "and": a journal's title may stand there ("J. Drops, 1950, 5, 11").
        if (first && several && (rx === AUTHORS_DOT_RX || /[,;]\s*[JZ]\.\s?\p{Lu}[^,;]*$/u.test(names) && /^(?:\(?\d|vol|no\b|in press)/i.test(rest))) continue;
        return { names, after: m[3].replace(/^\s+(?=\S)/, "") };
    }
    return null;
}

/** `work`, printed without its authors, with them: "B. P. Barber and S. J. Putterman, Phys. Rev. Lett. 69, 3839 (1992)". */
function byLine(by: { names: string; after: string }, work: string): string {
    const dated = /^\(?(?:1[6-9]|20)\d\d(?!\d)/.test(work), bare = !by.after.trim();
    const own = dated || !/^(?:\d|ibid)/i.test(work) && (!bare || by.names.endsWith("."));
    return by.names + (own ? by.after : ", ") + work;
}

/** A run of such links inside an entry. */
const LINK_RUN = /(?:(?:pubmed\s+abstract|publisher\s+full\s+text|free\s+full\s+text|reference\s+source)[\s|]*)+/gi;

/** The links under a reference end it (cause 54, refslearn147, 2026-12-26: two papers): the words after them are the next
 *  reference ("... PubMed Abstract|Publisher Full Text Brix Andersson C, Hove Thomsen P: ..."), with its own box, and an
 *  entry of links alone is the end of the one before. */
function linksEnd(es: Ent[]): Ent[] {
    const out: Ent[] = [];
    for (const e of es) {
        const last = out[out.length - 1];
        if (last && WV_LINK_WORDS.test(e.text)) { out[out.length - 1] = joinTwo(last, e); continue; }
        // So is a web address alone, when that one has none yet. Not a DOI: it names a paper by itself, and in one list the
        // DOIs stand under the wrong entries.
        if (last && !e.label && LINK_ONLY.test(e.text) && !/\b10\.\d{4,9}\//.test(e.text) && !/https?:\/\/|www\./.test(last.text)) { out[out.length - 1] = joinTwo(last, e); continue; }
        const cuts: number[] = [0];
        // A numbered list's next reference has its number.
        const linked = !e.label && /full\s+text|pubmed\s+abstract|reference\s+source/i.test(e.text);
        if (linked) for (const m of e.text.matchAll(LINK_RUN)) {
            const c = m.index! + m[0].length, rest = e.text.slice(c);
            if (m.index! - cuts[cuts.length - 1] >= 25 && /^[\p{Lu}\p{Lo}]/u.test(rest) && (rest.match(/\p{L}/gu) || []).length >= 25) cuts.push(c);
        }
        if (linked) cuts.push(...wvLinkListNext(e.text).filter((c) => !cuts.includes(c)));
        if (cuts.length < 2) { out.push(e); continue; }
        out.push(...cutInto(e, cuts.sort((a, b) => a - b)));
    }
    return out;
}

/** The entry `e` cut at these places of its text, the first 0: each piece with its own box. */
function cutInto(e: Ent, cuts: number[]): Ent[] {
    // A piece with its authors written in starts in no block at its first character: it has its box already.
    const boxes = cuts.map((c) => (!c && e.part ? e.rects : boxAt(e, c)));
    return cuts.map((c, i) => {
        // Its lines up to the one the next starts on.
        const after = new Set((boxes[i + 1] || []).slice(1).map((r) => r[0] + ":" + r[2]));
        return { ...e, text: e.text.slice(c, cuts[i + 1]).trim(), rects: boxes[i].filter((r) => !after.has(r[0] + ":" + r[2])), skip: startOf(e, c), begin: c ? undefined : e.begin };
    });
}

/** An entry's further works by the author it names once (refslearn147): "[21] Lord Rayleigh, On the stability ..., Proc.
 *  Lond. Math. Soc. 11, 57 (1880); 19, 67 (1887)." Each is an entry of its own, with the number, its own box and mark,
 *  as compounds() writes them. The authors are written in, from the work printed just before it: a dash for "the
 *  same" is false once the list is filtered or sorted (the master, 2026-12-26). Authors that cannot be cut out with
 *  certainty: the printed words alone. */
function moreWorks(e: Ent): Ent[] {
    const t = e.text;
    // No semicolon and no year with a letter from b on: one work (every entry of a list is asked, twice).
    if (t.length < 40 || (t.indexOf(";") < 0 && !/\d[b-h][,.]\s/.test(t))) return [e];
    // Each side complete by itself: "2014; 34(5):737-742" (medicine's Vancouver style), a publisher after its
    // book's year, are one work. So before a volume, or a journal, the piece before has a volume and page too, and the
    // volume its year after it; a title has a year of its own, not the one before.
    const yearOf = (p: string) => (YEAR_RX.exec(p.replace(/(\d{4})[a-z](?![a-z])/g, "$1 ")) || [""])[0];
    const isWork = (p: string, next: string) => {
        if (OWN_AUTHOR.test(next)) return next.replace(/[^\p{L}]/gu, "").length >= 10;
        if (/^\d/.test(next)) return VP_RX.test(p) && VOL_PAGE_YEAR.test(next) || /^\d{4}[b-h][,.]\s/.test(next) && VP_RX.test(p) && VP_RX.test(next.slice(5));
        if (VP_RX.test(p) && VP_RX.test(next.slice(0, (YEAR_RX.exec(next) || { index: 0 }).index + 12)) && /^(?:ibid|[^,;:]{0,40}\p{L}{2,}\.)/iu.test(next)) return true;
        const title = next.slice(0, next.search(/[,;:.]\s|$/));
        return yearOf(p) !== yearOf(next) && title.replace(/[^\p{L}]/gu, "").length >= 25 && /\s\p{Ll}{4,}/u.test(title);
    };
    // What is asked of the pieces is asked of the text without the numbers that only look like years.
    const parts: string[] = [], years = wvRefOwnYears(t);
    let from = 0;
    // In a numbered note or entry only: elsewhere a semicolon stands between the names.
    const noted = new Set<number>();
    const numbered = !!e.label || /^\s*[[(]?\d/.test(t);
    const skip = numbered ? (t.match(/^\s*\[[^\]]*\]/) || [""])[0].length : 0;
    const places = [...t.matchAll(MORE_WORKS)].map((m) => ({ m, note: false }));
    if (numbered && t.indexOf(";") >= 0) for (const m of t.matchAll(NEXT_IN_NOTE)) if (!places.some((x) => x.m.index === m.index)) places.push({ m, note: true });
    for (const { m, note } of places.sort((a, b) => a.m.index! - b.m.index!)) {
        const c = m.index! + m[0].length;
        // An author after the semicolon is another work's: the only year of either may be in its report's or its patent's number.
        const after = t.slice(c), u = OWN_AUTHOR.test(after) || NOTE_AUTHOR.test(after) || COLLABORATION.test(after) ? t : years;
        const p = u.slice(from, c), next = u.slice(c);
        const inNote = () => numbered && yearOf(from ? p : p.slice(skip)) && nextInNote(u.slice(from, m.index!), next.split(/;\s/)[0]);
        if (note) { if (inNote()) { parts.push(t.slice(from, c)); from = c; noted.add(c); } continue; }
        const own = next.slice(0, (next.search(/(?:1[6-9]|20)\d\d[a-z]?[)\]]?\.?;/) + 1 || next.length + 1) + 5);
        if (NO_MORE_WORK.test(next) || !yearOf(p) || !yearOf(own) || !isWork(p, own) && !(m[0][0] === ";" && inNote() && noted.add(c))) continue;
        // The year's next letter: the letter before it is in this part.
        const y = /^(\d{4})([b-h])/.exec(next);
        if (y && m[0][0] !== ";" && p.indexOf(y[1] + String.fromCharCode(y[2].charCodeAt(0) - 1)) < 0) continue;
        parts.push(t.slice(from, c)); from = c;
    }
    if (!parts.length) return [e];
    parts.push(t.slice(from));
    const label = e.label || (wvRefListLabel(t) || { label: "" }).label || (noted.size ? (/^\s*(\d{1,3})\s/.exec(t) || ["", ""])[1] : "");
    const tidy = (p: string) => wvTrimTrailing(p, WHITE_CHARS + ";");
    let by = authorsOf(e.label ? t.slice(e.label.length).trimStart() : t.slice(label.length).trimStart());
    let off = 0;
    return parts.map((p, i) => {
        const text = tidy(p);
        const at = off;
        off += p.length;
        if (!i) return { ...e, text, whole: t };
        const o: Ent = { text: (label ? label + " " : "") + text, rects: boxAt(e, at), at: e.at, end: e.end, label: e.label, blocks: e.blocks, part: true, whole: t };
        if (OWN_AUTHOR.test(p)) by = authorsOf(p);
        else if (noted.has(at)) by = null;
        else { o.printed = text; if (by) o.text = (label ? label + " " : "") + byLine(by, text); }
        o.begin = startOf(e, at);
        o.skip = o.begin - (nonSpace(o.text) - nonSpace(text));
        return o;
    });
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
        const text = l.label + " " + rest;
        // (An author written in stands in no block: not counted.)
        return Object.assign({}, e, { label: l.label, text, skip: (e.skip || 0) + nonSpace(e.text) - nonSpace(text), begin: beginOf(e) });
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
        // What the paper prints of it too: its link is looked for there (linkOf). Not `whole`, by which the works of one entry are known.
        ...(prev.printed ? { printed: prev.printed + (hyph ? "" : " ") + e.text } : {}),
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

/** An entry that ends on the words before a web address ("Disponível em:", "URL:", "Accessed 20 June 2020 from"). */
const BEFORE_URL = /(?:\b(?:url|em|en|at|from|unter|abrufbar|verfügbar|online|sous|adresse)\s?:|\b(?:from|unter))$/iu;
/** An address, first thing in the piece. */
const URL_FIRST = /^[<([]?(?:https?:\/|www\.|10\.\d{4,9}\/)/i;
/** An entry that stops where none ends: on a comma, a colon, "&", a word's hyphen, "and" or "for". */
const STOPS_OPEN = /(?:[,:&]|\p{L}-|\s(?:and|for))$/u;
/** The editors' mark, whose names are before it: "... FERRAZ, Marcos." | "(orgs.). O sindicalismo ...". */
const EDITORS_FIRST = /^\((?:orgs?|eds?|hrsg|hg|coords?|dirs?)\.?\)/i;
/** The end of a journal's name, its volume and pages: "Journal of Invented Sciences, 16(6), 13217-13258". */
const JOURNAL_FIRST = /^(?!(?:\p{Lu}\.[\s-]?)+)[\p{L}\s.&:-]{2,60}?,?\s\d{1,4}\s?(?:\(\d{1,3}(?:[-–]\d{1,3})?\))?\s?[,:]\s?\d{1,6}\s?[-–]\s?\d{1,6}/u;
/** Authors and nothing more, no year yet: "Zhou P, Yang XL, ... Huang CL et al." */
const AUTHORS_ET_AL = /^\p{Lu}[\p{L}'’-]+,?\s\p{Lu}[^()\d]*\bet\s+al\.?$/u;
/** The year in brackets, first thing in the piece: "(2020) A pneumonia outbreak ...". */
const DATE_FIRST = /^\((?:1[6-9]|20)\d\d[a-z]?\)\.?\s+\p{L}/u;
/** Authors and their year, no title: "Reguera J, Santiago C, ... and Casasnovas JM (2012)". A journal's name or a title has
 *  a word of four small letters. */
function datedAuthors(t: string): boolean {
    const m = t.match(/^(\p{Lu}[^()\d]{8,})\((?:1[6-9]|20)\d\d[a-z]?\)\.?$/u);
    return !!m && /[,\s]\p{Lu}{1,3}\b/u.test(m[1]) && !/(?:^|\s)\p{Ll}{4,}/u.test(m[1]) && !/\b(?:Phys|Rev|Lett|Proc|Trans|Press|Univ|Mech|Soc|J\.\s?\p{Lu}\p{Ll}{2,})(?![\p{L}])/u.test(m[1]);
}
/** A printed page number between two dots, a running head glued before the rest: "·380· ...". */
const PAGE_DOTS = /^·\s?\d{1,4}\s?·\s*/;

/** The end of an entry, its volume, page and year named: "Revista Inventada, Elm, v. 23, n. 3, p. 541-545, 2001." */
const VOLUME_PAGE_YEAR = /\bv(?:ol)?\.\s?\d{1,4}\b[^;]{0,40}\bpp?\.\s?\d{1,6}\b[^;]{0,40}\b(?:1[6-9]|20)\d\d\.?$/i;

/** A surname and an initial or a given name, a capitalised name in capitals, a bullet: the piece starts an entry. */
const NAME_FIRST = /^(?:[•■*–—-]\s|\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?,\s+\p{Lu}|\p{Lu}{2,}[\p{L}'’-]*,)/u;

/** The book a chapter is in: "In: ...", or "In" with names and the editors' mark after them. */
const BOOK_FIRST = /^In(?::\s|\s\p{Lu}[^()]{2,140}?(?:\((?:[Ee]ds?|[Hh]rsg|[Oo]rgs?|[Cc]oords?|[Dd]irs?)\.?\)|,\s(?:[Ee]ditors?|[Ee]ds?\.)[,\s]))/u;
/** What starts the end of an entry and never one: an edition, the editor's mark, a preprint's number, where and when it was
 *  read ("4th ed. Wolters ...", "arXiv preprint arXiv:...", "Available <https://...", "Retrieved April 4, 2020 from ..."). */
const REST_FIRST = /^(?:\d{1,2}(?:st|nd|rd|th|ª)\s(?:ed\b|edn|edition|edição)|eds?\.\s\p{Lu}|\[?arxiv(?:\s+preprint\b|:)|(?:available|dispon[ií]vel|disponible|verfügbar)\s*(?:at\b|from\b|online\b|em\b|en\b|unter\b|[:<])|(?:retrieved|accessed)\s(?:on\s|from\s|\d|\p{L}+,?\s\d))/iu;
/** A first author at the start, the initials with their stops or not: "Glick P, Fiske ST: ...", "Alder, R. ...". */
const AUTHOR_FIRST = /^\p{Lu}[\p{L}'’-]+,?\s(?:\p{Lu}{1,3}[,:]|\p{Lu}\.)/u;
/** The journal, the year, the volume: "Women Q. 1999; 23(3): 519-536." */
const JOURNAL_YEAR = /^(?!\p{Lu}[\p{L}'’-]+\s\p{Lu}{1,3}[.,]\s\p{L})[\p{L}\s.&-]{2,60}?,?\s(?:1[6-9]|20)\d\d\s?;\s?\d/u;
/** The place, the publisher, the year: "Norwood, N.J.: Ablex, 1980." (in a list that prints "Beck, U.: Title, 1986" it is an author). */
const PLACE_FIRST = /^\p{Lu}[\p{L}\s.'’-]{1,40}(?:,\s\p{Lu}[\p{L}.]{1,4})?:\s\p{Lu}[^.;:]{1,60},\s(?:1[6-9]|20)\d\d\b/u;
/** The journal, then its volume and page: "Text, v. 1, n. 2, p.113-161, 1981." */
const JOURNAL_VOLUME = /^\p{Lu}[^.;]{1,70},\s?v(?:ol)?\.\s?\d{1,4}\b[^;]{0,40}\bpp?\.\s?\d/u;
/** A linking word no entry ends on, whatever the next word is. */
const LINK_OPEN = /\s(?:and|of|the|for|in|an?|on|with|to|by|de|da|do|et|und|der|die|das|für|zum|zur)$/u;
/** Nothing but authors, two at least: "Compas, B. E., Thomsen, A. H., & Wadsworth, M. E." */
function namesOnly(t: string): boolean {
    if (t.length > 600 || /\d/.test(t)) return false;
    let n = 0;
    const left = t.replace(/\p{Lu}[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)?,\s(?:\p{Lu}\.[\s-]?)+/gu, () => { n++; return ""; });
    return n >= 2 && /^(?:and|und|[\s,;&.…])*$/u.test(left);
}

/** Does `t` start an entry with its author, and a year in it? */
const startsEntry = (t: string): boolean => ayStart(t) || orgStart(t) || ((NAME_FIRST.test(t) || AUTHOR_FIRST.test(t)) && YEAR_RX.test(t));

/** Is `part`, an entry with no number, the rest of `head`, cut at a line's, a column's or a page's end, in a list with
 *  or without numbers (causes 35 and 45, refslearn147, 2026-12-26: five papers of five sets)? Both sides must say so:
 *  what `head` stops on, and that `part` starts no entry (more signs, refslearn147, 2026-12-26: fourteen papers, seen
 *  first by comparing with the lists of online databases). `mostEnd`: do most of the list's entries end on a stop? */
function cutRest(head: string, part: string, mostEnd = () => false): boolean {
    const h = head.trimEnd(), p = part.trimStart();
    if (!h || !p || p.length > JOIN_MAX || KEY_FIRST.test(p)) return false;
    // What reads as a number in brackets is the year after its authors, or the issue after its volume ("2004, 36" | "(3): 386").
    if (DATE_FIRST.test(p)) return AUTHORS_ET_AL.test(h) || namesOnly(h);
    if (/^\(\d{1,3}\)\s?[:,]\s?\d/.test(p)) return /(?:1[6-9]|20)\d\d[,;]\s?\d{1,4}$/.test(h);
    const many = (t: string, c: string) => t.split(c).length - 1;
    // The day it is of ("... Conflict." | "13.06.2006. Abrufbar unter: ..."), its year and the day it was read, its pages after "pp.".
    // Not after an entry with a year of its own: press items and letters have each their day; but the day before an address is the entry's.
    if (/^\d{1,2}\.\s?\d{1,2}\.\s?(?:1[6-9]|20)\d\d[.,:;]?\s(?:abrufbar|verfügbar|online|available|retrieved|accessed|dispon[ií]vel|disponible|https?:|www\.)/i.test(p)) return true;
    if (!YEAR_RX.test(h) && (/^\d{1,2}\.\s?\d{1,2}\.\s?(?:1[6-9]|20)\d\d\b/.test(p) || /^(?:1[6-9]|20)\d\d\s?\[(?:citad[oa]|cited|cité|acesso|accessed|consultad[oa])\b/i.test(p))) return true;
    if (/\b(?:pp?|S)\.$/.test(h) && PAGES_FIRST.test(p) && !startsEntry(p.replace(PAGES_FIRST, ""))) return true;
    // A quotation open in one and closed in the other, right after a word; no year since it opened, or its closing mark is lost.
    if (many(h, "“") === many(h, "”") + 1 && /^[^“”]{0,120}[^\s\d“”]”/.test(p) && !h.includes("„") && !YEAR_RX.test(h.slice(h.lastIndexOf("“"))) && !startsEntry(p) && !SAME_AUTHORS.test(p)) return true;
    // The bracket of a translation, open in one and closed in the other.
    if (many(h, "[") === many(h, "]") + 1 && many(p, "]") === many(p, "[") + 1 && /^[^[]*\]\.?$/.test(p)) return true;
    if (wvRefListLabel(p)) return false;
    if (EDITORS_FIRST.test(p)) return true;
    const inUrl = /(?:https?:\/|www\.|\b10\.\d{4,9}\/)\S*$/i.test(h);
    // Not after a web address: two links of two works may stand side by side.
    if (!inUrl && p.length <= 160 && ((DOI_ALONE.test(p) && !/\b10\.\d{4,9}\//.test(h)) || (PRESS_ALONE.test(p) && !/\b(?:Press|Publications?|Publishers?|Publishing|Verlag|Books)\b/.test(h)))) return true;
    if (URL_FIRST.test(p)) return !inUrl && BEFORE_URL.test(h);
    // A long address cut after a slash: "http://.../programme/" | "1994_Invented_Roof.pdf (...)".
    if (inUrl) return h.endsWith("/") && /^[\w%~.-]{8,}\.(?:pdf|html?|php|aspx?|docx?)\b/i.test(p);
    if (REST_FIRST.test(p)) return !startsEntry(p.replace(/^\[[^\]]*\]\s*/, ""));
    // A piece in lower case: joined() and joinedAtPage() decide, which look at the page. Here on the same page too, when
    // the entry stops on a word and the list's do not ("... Computer-mediated" | "communication and intergroup ...").
    if (/^\p{Ll}/u.test(p)) return /[\p{L},]$|\p{L}-$/u.test(h) && /^\p{Ll}{2,}(?:[.,:;]|\s)/u.test(p) && !PARTICLE.test(p) && !/^\p{Ll}+\s?[,(]\s?(?:\d{4}|\p{Lu})/u.test(p) && !ayStart(p) && mostEnd();
    // Authors alone, the list of them going on; or cut inside a name ("... L59; A." | "H. Guth, Phys. Rev. ...").
    if (/[,;&]$/.test(h) && namesOnly(h)) return true;
    if (/(?:^(?:\[?\d{1,4}[\].]\s*)?|;\s)(?:\p{Lu}\.\s?)+$/u.test(h) && /^\p{Lu}/u.test(p)) return true;
    if ((EDITOR_OPEN.test(h.slice(-300)) && EDITOR_REST.test(p) && !NAME_FIRST.test(p)) || (NAME_OPEN.test(h) && NAME_REST.test(p)) || (ET_AL_REST.test(p) && !/[\d.;:()]|\s(?!and\s)\p{Ll}{3,}/u.test(h) && h.split(",").length > 3 && /,\s\p{Lu}[\p{L}'’-]+$/u.test(h.slice(-60)))) return true;
    // The publisher or the journal of an entry with an author and no year.
    if (!YEAR_RX.test(h) && AUTHOR_FIRST.test(h) && (JOURNAL_YEAR.test(p) || (JOURNAL_FIRST.test(p) && YEAR_RX.test(p)) || (JOURNAL_VOLUME.test(p) && YEAR_RX.test(p)) || (PLACE_FIRST.test(p) && h.endsWith(".") && !/^[^:]{2,60}\p{Lu}\.:/u.test(h)))) return true;
    if (LINK_OPEN.test(h) && !/^[•■*–—-]\s/.test(p) && !ayStart(p) && !orgStart(p)) return true;
    // The book after its "In:".
    if (/[\s,.]in:$/i.test(h)) return true;
    // Or that "In:" starts the piece, or "In" and the book's editors: the entry stops after the chapter's title, with no book
    // nor page of its own (three papers; refslearn147). "In 't Zandt HJ, ..." is an author.
    if (BOOK_FIRST.test(p) && h.endsWith(".") && !/(?<!\p{L})(?:In|Dans|Em|En)(?::|\s\p{Lu}.{2,140}?\b[Ee]d(?:s|itors?)?\b)/u.test(h) && !/\d\s?[-–:]\s?\d+\D{0,40}$/.test(h)) return true;
    // A title follows the year and its colon, one that reads as a name too ("... (2010):" | "Rain, Hail and Fog. ...").
    if (h.endsWith(":") && YEAR_ENDS.test(h) && !ayStart(p) && !orgStart(p) && !SAME_AUTHORS.test(p) && !/^[^.]{0,120}\((?:1[6-9]|20)\d\d[a-z]?\)/u.test(p)) return true;
    if (NAME_FIRST.test(p) || ayStart(p) || orgStart(p) || /^[^.]{0,120}\((?:1[6-9]|20)\d\d[a-z]?\)/u.test(p)) return false;
    if (/^\d/.test(p)) return h.endsWith(",") && /^(?:1[6-9]|20)\d\d[a-z]?\s?[,.;:]/.test(p);
    if (STOPS_OPEN.test(h) || datedAuthors(h)) return true;
    if (NAMED_YEAR.test(p)) return false;
    // A name and its year, but not when the piece has a year of its own: a law, a film, an interview, and the next one.
    if (YEAR_ENDS.test(h) && !YEAR_RX.test(p)) return true;
    // It stops on a word in lower case, which the list's entries do not ("... Inner and outer" | "Orientation: a scale ...").
    if (h.length >= 40 && /[\p{Ll},]\s\p{Ll}{3,}$/u.test(h) && !SAID_LAST.test(h) && /^\p{Lu}/u.test(p) && mostEnd()) return true;
    // Authors and a title with no year and no stop, then the volume, the page and the year with no author: "FAGUNDES, G. R.;
    // ... 4 estabelecimentos de Brasília" | "DF. Revista Brasileira de Fruticultura, ..., v. 23, n. 3, p. 541-545, 2001."
    if (h.length >= 60 && /\p{L}(?:\s[-–—])?$/u.test(h) && !YEAR_RX.test(h) && NAME_FIRST.test(h) && VOLUME_PAGE_YEAR.test(p)) return true;
    return /\p{L}$/u.test(h) && YEAR_RX.test(h) && !YEAR_RX.test(p) && JOURNAL_FIRST.test(p) && !/\d\s?[-–]\s?\d+\D{0,40}$/.test(h);
}

/** Two authors, their initials first: "D. L. Birch, A. P. Lime, and ...". They start an entry only after one that has its year
 *  and stops on no comma and no initial: co-authors are its own ("Fern, J., D. Pine, C." | "M. Moss, and Z. Zinnia, ..."). */
const INITIALS_FIRST = /^(?:\p{Lu}\.[\s-]?){1,3}\p{Lu}[\p{L}'’-]+,?\s(?:(?:and|&|et|und)\s)?(?:\p{Lu}\.[\s-]?){1,3}\p{Lu}[\p{L}'’-]+/u, EDITORS = /^.{0,120}\b(?:eds?|editors?|hrsg|hg|orgs?|coords?|dirs?|trans)\b/iu, BEFORE_NAMES = /(?:^|[\s(])(?:in|eds?\.?|edited by|trans\.?|translated by|hrsg\.?|by)$/iu;
/** Does nothing in the words of `t` say that it starts an entry, its place telling that it does not (ref-indent.ts)?
 *  A comma first, or the year in brackets after an entry with a year: the line printed for the same authors is lost before it
 *  ("(2010b). Dew and doors. ..."); so it is where both have a year and `t` starts on a stop or a title. No digit, stop, comma nor colon: a heading. */
const startsNone = (t: string, before: string): boolean => t.length <= JOIN_MAX && /[\d.,:]/.test(t) && !(YEAR_RX.test(before) && YEAR_RX.test(t) && (/^[.,(“"]/.test(t) || AUTHOR_FIRST.test(t) || orgStart(t) || ayStart(t))) && !NAMED_YEAR.test(t) && !t.startsWith(",") && !NAME_FIRST.test(t) && !(INITIALS_FIRST.test(t) && YEAR_RX.test(before) && !/(?:,|\b\p{Lu}\.)\s*$/u.test(before) && !EDITORS.test(t) && !BEFORE_NAMES.test(before.trimEnd())) && !SAME_AUTHORS.test(t) && !THEN_YEAR.test(t) && (DATE_FIRST.test(t) || !wvRefListLabel(t));

/** `es` with each piece cutRest knows back on its entry. */
function cutJoined(es: Ent[]): Ent[] {
    const out: Ent[] = [];
    let most: boolean | undefined;
    const whole = new Set<Ent>();
    const mostEnd = () => (most === undefined ? (most = es.length >= 4 && es.filter((e) => !NOT_ENDED.test(e.text.slice(-100).trimEnd())).length >= MOST_ENDED * es.length) : most);
    let hung: boolean[] | undefined;
    // Its first line where the other lines of the list's entries stand (ref-indent.ts); in a list with numbers, a lost number leaves an entry there.
    // One whose box stands at the left edge of the row before it, on the same page, is at no indent: no line to read.
    const beside = (a: number[] | undefined, b: number[] | undefined) => !!a && !!b && a[0] === b[0] && Math.abs(a[1] - b[1]) <= 1.5;
    // One that stands higher on the page than the end of the row before it, not in a column to its right, was read out of its place.
    const higher = (a: number[] | undefined, b: number[] | undefined) => !!a && !!b && a[0] === b[0] && b[2] > a[2] + 2 && b[1] - a[1] < 60;
    const hangs = (i: number) => !beside(out[out.length - 1].rects[0], es[i].rects[0]) && (hung = hung || (es.filter((e) => e.label).length > 0.1 * es.length ? [] : wvRowsAtIndent(es.map((e) => e.skip ? [] : (e.blocks || []).flatMap((b) => linesOf(b))))))[i];
    for (const [i, e] of es.entries()) {
        const prev = out[out.length - 1], away = !!prev && !e.label && higher(prev.rects.slice(-1)[0], e.rects[0]);
        if (prev && (e.label ? YEAR_LABEL.test(e.text) && !!prev.label && !YEAR_RX.test(prev.text) && !(es[i + 1] && YEAR_LABEL.test(es[i + 1].text)) : cutRest(prev.text, e.text, mostEnd) || (!away && startsNone(e.text, prev.text) && hangs(i)))) { out[out.length - 1] = joinTwo(prev, { ...e, text: e.text.replace(PAGE_DOTS, "") }); whole.add(out[out.length - 1]); }
        // The end of another entry: pages alone are no work.
        else if (!(away && wvStrayPages(e.text) && startsNone(e.text, prev.text) && hangs(i))) out.push(e);
    }
    // Two works in it may show only now, the second one's year being in the piece put back.
    return out.length < es.length ? out.flatMap((e) => (whole.has(e) && !e.label ? yearLastAgain(e) : [e])) : es;
}

/** `es` with the rows cut that hold two references, and with the list's end typed as a paragraph, where the page shows it (ref-set-apart.ts). */
const setApart = (s: unknown, order: Order, es: Ent[]): Ent[] => wvSetApart(es,
    (e) => wvRowLines(runMapsOf(e.blocks || []).map((m) => ({ n: nonSpace(wvSdtRunText(m.run)), lines: linesIn(m) })), e.skip || 0, nonSpace(e.text), e.rects),
    (e, at) => cutInto(e, [0, ...at]).map((x) => ({ ...x, apart: true })),
    (e) => leaves(s, order).filter((x) => x.at > e.end && !transparent(x.n)).slice(0, 1).filter((x) => x.n.type !== "heading").map((x): Ent => ({ text: clean(textOf(x.n)), rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] }))[0]);

/** The index of the first of `ns`, in rising order, above `n`; past the end for none. */
function firstAfter(ns: readonly number[], n: number): number {
    let a = 0, b = ns.length;
    while (a < b) { const m = (a + b) >> 1; if (ns[m] > n) b = m; else a = m + 1; }
    return a;
}

/** An entry that has not ended: on a letter, a comma, a colon or a hyphen, or right on its year ("... (2020)."). */
const NOT_ENDED = /(?:[\p{L},:&]|\p{L}-|[,&]\s[^()]{0,60}\((?:1[6-9]|20)\d\d[a-z]?\)\.)$/u;
/** A line that ends on a linking word: whatever follows is its rest ("... DO DESENVOLVIMENTO PARA CRIANÇAS E" | "ADOLESCENTES ..."). */
const LINK_LAST = /\s(?:and|of|the|for|in|e|de|da|do|y|et|und|der|für)$/i;
/** This share of a list's entries must end on a stop, a number or an address before one that does not is thought cut. */
const MOST_ENDED = 0.6;

/** `es` with a reference's line that Zotero took for page furniture back in it: the first or the last line of a page
 *  (cause 59, refslearn147, 2026-12-26: eight papers). A running head is printed on several pages, this line
 *  once; and one side has not ended: the entry before it ("... Comportamentos e crenças na" | "chegada da pandemia. Ciênc. Saúde
 *  ..."), or the line itself, whose rest stood as an entry ("Word order typology through" | "multilingual word alignment. In ..."). Never one that proved to be a list's heading (`near`). */
function* pageLines(order: Order, es: Ent[], cut: number, near: WvAfterLine[]): WvSteps<Ent[]> {
    const inUrl = (t: string) => /(?:https?:\/|www\.|\b10\.\d{4,9}\/)\S*$/i.test(t);
    // The end of the text alone, for the time it takes on a long list.
    const stops = (t: string) => NOT_ENDED.test(t.slice(-100).trimEnd()) && !inUrl(t.slice(-400));
    if (es.length < 4 || es.filter((e) => !stops(e.text)).length < MOST_ENDED * es.length) return es;
    const lines: Placed[] = [], body: number[] = [], titles = new Set(near.filter((l) => l.lists).map((l) => l.at));
    let seen = 0;
    for (const [n, at] of order) {
        if (++seen % (4 * PASS_STEP) === 0) yield;
        if (at <= es[0].at || at <= cut || (n.type !== "paragraph" && n.type !== "listitem")) continue;
        if (n.flowClass !== "excluded") body.push(at);
        else if (!titles.has(at) && Array.isArray(n.content) && n.content.some((c: SpacedNode | null) => c && typeof c.text === "string")) lines.push({ n, at });
    }
    if (!lines.length) return es;
    lines.sort((x, y) => x.at - y.at);
    body.sort((x, y) => x - y);
    yield;
    const letters = (t: string) => t.toLowerCase().replace(/[^\p{L}]+/gu, "");
    let heads: Array<Placed & { k?: string }> | null = null;
    // Printed once among the page furniture around it, 60 lines each way (a running head comes back page after page; all
    // of a book's would cost a tenth of its reading). Also before the list: beside a list of one page the head stands once.
    const once = (x: Placed): boolean => {
        const k = letters(textOf(x.n));
        if (k.length < 12) return false;
        heads = heads || [...order].filter(([n]) => n.flowClass === "excluded" && (n.type === "paragraph" || n.type === "listitem")).map(([n, at]) => ({ n, at })).sort((p, q) => p.at - q.at);
        const i = heads.findIndex((y) => y.at === x.at);
        return heads.slice(Math.max(0, i - 60), i + 61).every((y) => {
            if (y.at === x.at) return true;
            const o = y.k === undefined ? (y.k = letters(textOf(y.n))) : y.k;
            return o.length < 12 || !(o.includes(k) || k.includes(o));
        });
    };
    const ent = (x: Placed): Ent => ({ text: clean(textOf(x.n)), rects: rectsOf(x.n), at: x.at, end: x.at, blocks: [x.n] });
    const isStart = (t: string) => !!wvRefListLabel(t) || NAME_FIRST.test(t) || ayStart(t) || orgStart(t);
    const out = es.slice();
    let changed = false, from = 0;
    for (let i = 0; i + 1 < out.length; i++) {
        if (i % BLOCKS_STEP === BLOCKS_STEP - 1) yield;
        while (from < lines.length && lines[from].at <= out[i].end) from++;
        for (let k = from; k < lines.length && lines[k].at < out[i + 1].at; k++) {
            const x = lines[k];
            const l = ent(x), a = out[i], b = out[i + 1];
            const cutA = stops(a.text), dated = AUTHORS_ET_AL.test(l.text) && DATE_FIRST.test(b.text);
            if (l.text.length > 300 || (!cutA && !dated && !stops(l.text)) || wvRefListIsFrontMatter(l.text) || wvRefPageTitle(l.text)) continue;
            // It touches the entry: the same page or the next one, and only page furniture between them. Text is the
            // page's body (notes at the foot of a page), a page between is an appendix before the next list.
            const page = (r: number[] | undefined) => r ? r[0] : NaN;
            const touches = (from: Ent, to: Ent) => page(to.rects[0]) - page(from.rects[from.rects.length - 1]) <= 1
                && !(body[firstAfter(body, from.end)] < to.at);
            if (cutA && !isStart(l.text) && touches(a, l) && once(x)) { out[i] = joinTwo(a, l); changed = true; }
            else if (!cutA && !b.label && (dated || !isStart(b.text) || LINK_LAST.test(l.text)) && touches(l, b) && once(x)) { out[i + 1] = joinTwo(l, b); changed = true; break; }
        }
    }
    return changed ? out : es;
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
type TextDoc = { content?: unknown; catalog?: { pages?: unknown } | null } | null | undefined;
export function* wvRefListTextUnreadableSteps(s: TextDoc): WvSteps<boolean> {
    if (!s || !Array.isArray(s.content)) return false;
    const texts: string[] = [];
    for (const n of s.content) { texts.push(textOf(n)); if (texts.length % 50 === 0) yield; }
    const text = texts.join("\n");
    const pages = s.catalog && s.catalog.pages;
    return (yield* wvTextUnreadableSteps(text)) || (Array.isArray(pages) && pages.length > 0 && wvTextAbsent("\n" + text));
}
/** The same, in one go. */
export const wvRefListTextUnreadable = (s: TextDoc): boolean => wvStepsNow(wvRefListTextUnreadableSteps(s));

/** A block as lateIn reads it. */
interface LnBlock { type?: string; content?: Array<{ text?: unknown } | null> }

/** The list whose numbers the text gives after the entry they stand beside (lib/ref-late-numbers.ts), under the
 *  last references heading that has one; null when the paper prints no such list. */
function* lateIn(order: Map<LnBlock, number>, cut: number): WvSteps<Ent[] | null> {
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
    let seen = 0;
    for (const [n, at] of [...order].sort((a, b) => a[1] - b[1])) {
        if (++seen % PASS_STEP === 0) yield;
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
    return wvStepsNow(wvRefListSteps(s, opts));
}
/** wvRefList, a step at a time (refslices353: on the window's thread the whole of it held a long paper's window for
 *  0.3 s). Other lists may be read between two steps: what is kept for one reading is put in its place for each step
 *  and taken away after it. The structure must not change until the last. */
export function* wvRefListSteps(s: unknown, opts?: WvRefListOpts): WvSteps<{ entries: WvRefEntry[]; how: WvRefListHow }> {
    const mine = [new Map(), new Map(), new Map(), new Map(), new Set(), new Map(), new Map()] as const, steps = listIn(s, opts);
    for (;;) {
        const outer = blockTexts, names = entryStarts, orgs = orgStarts, tidy = cleaned, apart = startsApart, heads = titlesSeen, items = leavesSeen;
        [blockTexts, entryStarts, orgStarts, cleaned, startsApart, titlesSeen, leavesSeen] = mine;
        let r: IteratorResult<void, { entries: WvRefEntry[]; how: WvRefListHow }>;
        try { r = steps.next(); }
        finally { blockTexts = outer; entryStarts = names; orgStarts = orgs; cleaned = tidy; startsApart = apart; titlesSeen = heads; leavesSeen = items; }
        if (r.done) return r.value;
        yield;
    }
}

/** A node of the structure data, as far as the spacing of a list reads it. */
interface SpacedNode {
    type?: string;
    text?: unknown;
    content?: Array<SpacedNode | null>;
    anchor?: { textMap?: unknown; pageRects?: number[][] } | null;
    reference?: unknown;
    nextPart?: unknown;
    previousPart?: unknown;
    backRefs?: number[][];
}
/** A block and its place in reading order. */
interface Placed { n: SpacedNode; at: number }

/** The lines of a block on its pages, top to bottom: [page, left edge, baseline side] of each, runs of one line
 *  (a change of font, a raised figure) taken together. From Zotero's `anchor.textMap`. */
function linesOf(n: SpacedNode): number[][] {
    const got: number[][] = [];
    for (const r of runsOf(n) as SpacedNode[]) {
        let tm: unknown = r.anchor && r.anchor.textMap;
        if (typeof tm === "string") { try { tm = JSON.parse(tm); } catch (e) { tm = null; } }
        if (!Array.isArray(tm)) continue;
        for (const l of tm as unknown[]) {
            if (!Array.isArray(l) || l.length < 6) continue;
            const pg = num(l[1]), x = Math.min(num(l[2]), num(l[4])), y = Math.min(num(l[3]), num(l[5]));
            const last = got[got.length - 1];
            if (last && last[0] === pg && Math.abs(last[2] - y) <= SAME_LINE) last[1] = Math.min(last[1], x);
            else got.push([pg, x, y]);
        }
    }
    return got;
}
/** Two runs this near in height (points) are on one line. */
const SAME_LINE = 4;
/** An item this near to a line's own spacing (points) goes on the one before ... */
const REST_GAP = 1.5;
/** ... in a list whose references are set at least this much wider apart. */
const APART_GAP = 3.5;

/** The document with the references Zotero cut into several list items put together again (2026-12-26, MJT's
 *  answers on OpenEdition's PDFs: the first authors | the other authors, the year | the title's end, three items
 *  flagged as three references). The page tells: such a list sets its
 *  references apart, and a piece stands at the lines' own spacing. Only in a list where at least two items stand
 *  apart, and as many as do not (a list set solid with a space between its groups is left alone); never an item
 *  with a label of its own, one Zotero linked already, or one at another left edge. A copy: the caller's structure is
 *  not touched (an item standing apart is noted in `startsApart`), and a joined item leaves `null` in its place, so that the paths in it (`refs`, `nextPart`) hold. */
function* respaced(s: SpacedNode): WvSteps<SpacedNode> {
    if (!s || !Array.isArray(s.content)) return s;
    let changed = false;
    // The lines of every list first, in steps.
    const linesIn = new Map<SpacedNode, number[][][]>();
    let n = 0;
    for (const b of s.content) {
        if (!b || b.type !== "list" || !Array.isArray(b.content) || b.content.length < 3) continue;
        const lines: number[][][] = [];
        for (const it of b.content) { if (++n % BLOCKS_STEP === 0) yield; lines.push(it && it.type === "listitem" ? linesOf(it) : []); }
        linesIn.set(b, lines);
    }
    yield;
    const content = s.content.map((b) => {
        const lines = b && linesIn.get(b);
        if (!b || !lines) return b;
        const from = b.content!;
        const steps: number[] = [];
        for (const ls of lines) for (let k = 1; k < ls.length; k++) if (ls[k][0] === ls[k - 1][0] && ls[k - 1][2] > ls[k][2]) steps.push(ls[k - 1][2] - ls[k][2]);
        if (steps.length < 2) return b;
        // A hanging indent: the left edge tells where an entry starts, and a line at it is one.
        const many = lines.filter((ls) => ls.length > 1 && ls[1][0] === ls[0][0]);
        if (many.filter((ls) => ls[1][1] - ls[0][1] > REST_GAP).length > 0.2 * many.length) return b;
        const pitch = steps.sort((x, y) => x - y)[Math.floor(steps.length / 2)];
        const apart: number[] = [];
        const rest = lines.map((ls, i) => {
            const pv = i ? lines[i - 1] : [];
            if (!ls.length || !pv.length || pv[pv.length - 1][0] !== ls[0][0]) return false;
            const step = pv[pv.length - 1][2] - ls[0][2];
            if (step >= pitch + APART_GAP) apart.push(i);
            return Math.abs(step - pitch) <= REST_GAP && Math.abs(pv[0][1] - ls[0][1]) <= REST_GAP;
        });
        const near = rest.filter(Boolean).length;
        if (apart.length < 2 || apart.length < near) return b;
        // No piece in it: nothing to put together, but where nearly all items stand apart each is a reference, one with no
        // year too (it was glued to the one before; refslearn147).
        if (!near) {
            if (startsApart && apart.length >= 0.8 * (from.length - 1)) for (const i of apart) if (from[i]) startsApart.add(from[i]);
            return b;
        }
        const items: Array<SpacedNode | null> = [];
        let head = -1;
        from.forEach((it, i) => {
            const h = head < 0 ? null : items[head], pv = i ? from[i - 1] : null;
            if (!it || !h || !rest[i] || Array.isArray(it.previousPart) || (pv && Array.isArray(pv.nextPart)) || wvRefListLabel(textOf(it))) { head = i; items.push(it); return; }
            const hyph = /\p{L}-\s*$/u.test(textOf(h));
            const j: SpacedNode = Object.assign({}, h, {
                content: (h.content || []).concat(hyph ? [] : [{ text: " " }], it.content || []),
                anchor: Object.assign({}, h.anchor, { pageRects: ((h.anchor && h.anchor.pageRects) || []).concat((it.anchor && it.anchor.pageRects) || []) }),
            });
            if (it.reference) j.reference = it.reference;
            if (it.nextPart) j.nextPart = it.nextPart;
            if (Array.isArray(it.backRefs)) j.backRefs = (h.backRefs || []).concat(it.backRefs);
            items[head] = j;
            items.push(null);
            changed = true;
        });
        if (startsApart) for (const i of apart) if (items[i]) startsApart.add(items[i]);
        return Object.assign({}, b, { content: items });
    });
    return changed ? Object.assign({}, s, { content }) : s;
}

/** Paragraph numbers in the margin: this many at least, counting up from 1 ... */
const MARGIN_MIN = 5;
/** ... each drawn at most this part of its text's height, this far (points) left of the text. */
const MARGIN_SMALL = 0.8;
const MARGIN_GAP: readonly [number, number] = [10, 24];
/** The headings after a document's text: abstracts, keywords, the authors. */
const AFTER_TEXT = /^(?:r[ée]sum[ée]s?|abstracts?|index|mots[- ]cl[ée]s|auteurs?|authors?)$/iu;

/** The number a block has in the margin: alone on its own line of the text map, smaller than the
 *  text and left of it. Null for none. */
function marginNumber(b: SpacedNode): { n: number; x: number; map: unknown[] } | null {
    const run = b.content && b.content[0];
    const m = run && typeof run.text === "string" ? /^\s*(\d{1,3})\s+\S/.exec(run.text) : null;
    if (!run || !m) return null;
    let map: unknown = run.anchor && run.anchor.textMap;
    if (typeof map === "string") { try { map = JSON.parse(map); } catch (e) { return null; } }
    if (!Array.isArray(map) || map.length < 2) return null;
    const [a, l] = map as unknown[][];
    if (!Array.isArray(a) || !Array.isArray(l) || a.length < 6 || l.length < 6 || Math.max(1, a.length - 6) !== m[1].length || a[1] !== l[1]) return null;
    const gap = num(l[2]) - num(a[2]);
    if (gap < MARGIN_GAP[0] || gap > MARGIN_GAP[1] || num(a[5]) - num(a[3]) > MARGIN_SMALL * (num(l[5]) - num(l[3]))) return null;
    return { n: Number(m[1]), x: num(l[2]), map: map.slice(1) };
}

/** The document without the numbers its publisher prints in the margin of every paragraph
 *  (OpenEdition's PDFs, 27 of 587; 2026-12-26). They were read as labels: 72 paragraphs of 8
 *  papers became references, and "7 [1] A. Perrin ..." hid the reference's own label. The numbered
 *  paragraphs that hold a reference keep Zotero's flag, prose loses it, and so does an abstract
 *  after the text. A copy, the paths in it unchanged. Numbers that begin under the references' own heading are the
 *  list's labels, printed small (b4read, 2026-12-27): a publisher's begin with the text. */
function marginNumbersOff(s: SpacedNode): SpacedNode {
    if (!s || !Array.isArray(s.content)) return s;
    const found = new Map<SpacedNode, { n: number; x: number; map: unknown[] }>();
    let last = 0, x = 0, listed = false;
    const look = (b: SpacedNode | null): void => {
        if (!b || !Array.isArray(b.content)) return;
        if (!found.size && b.type === "heading") listed = wvRefListIsTitle(textOf(b));
        if (!b.content.some((k) => !!k && typeof k.text === "string")) { b.content.forEach(look); return; }
        const m = marginNumber(b);
        if (!m || m.n <= last || m.n > last + MAX_JUMP || (found.size && Math.abs(m.x - x) > 2)) return;
        found.set(b, m); last = m.n; x = m.x;
    };
    s.content.forEach(look);
    if (found.size < MARGIN_MIN || listed) return s;
    let after = false, before = false;
    const off = (b: SpacedNode | null): SpacedNode | null => {
        if (!b || !Array.isArray(b.content)) return b;
        if (b.type === "heading") after = after || AFTER_TEXT.test(textOf(b).normalize("NFC").trim());
        const m = found.get(b);
        if (!m) {
            if (!b.content.some((k) => !!k && typeof k.text === "string")) return Object.assign({}, b, { content: b.content.map(off) });
            return after && b.reference ? Object.assign({}, b, { reference: undefined }) : b;
        }
        const run = b.content[0]!;
        const text = (typeof run.text === "string" ? run.text : "").replace(/^\s*\d{1,3}\s+/, "");
        const out: SpacedNode = Object.assign({}, b, {
            content: [Object.assign({}, run, { text, anchor: Object.assign({}, run.anchor, { textMap: JSON.stringify(m.map) }) }), ...b.content.slice(1)],
            anchor: Object.assign({}, b.anchor, { pageRects: ((b.anchor && b.anchor.pageRects) || []).map((r) => (r[1] < m.x ? [r[0], m.x, ...r.slice(2)] : r)) }),
        });
        const whole = textOf(out);
        // A reference, or a web address right after one (a collection's own page).
        before = !!wvRefListLabel(whole) || ayStart(whole) || (before && whole.length <= 300 && /https?:\/\//.test(whole));
        if (b.reference && !before) out.reference = undefined;
        return out;
    };
    return Object.assign({}, s, { content: s.content.map(off) });
}

/** The line that announces the paper's own citation: "How to cite this article: ...", "Cite this article as: ...",
 *  "TO CITE THIS ARTICLE:", "ЦИТИРОВАТЬ:", "Citation". */
const OWN_CITE = /^(?:(?:(?:please|how\s+to|to|pour|para|como|cómo)\s+){0,2}(?:cite|citer|citar)\s+(?:this|as|cet|cette|este|esta|esse)(?![\p{L}])|(?:(?:please|how\s+to|to|for|suggested|recommended|pour|para|como|cómo|для)\s+){0,2}(?:cite|citation|citer|citar|citação|zitierweise|zitiervorschlag|цитиров\p{L}*)\s*(?:[:：/]|$)|для\s+цитирования\s|(?:引用本文|引用格式|本文引用)\s*[:：])/iu;
/** ... with nothing of the citation in it yet: the next block holds it. */
const OWN_CITE_BARE = 40;
/** That line stands at the start of its block: a longer block is asked by its first characters, so that the paper's whole
 *  text is not cleaned for it. */
const OWN_CITE_HEAD = 400;
/** ... and it opens with one of these (or one of clean()'s private-use letters): asked first, on the text as it stands,
 *  so that the other blocks -- nearly all -- are not cleaned either. */
const OWN_CITE_OPENS = /^\s*(?:pl|ho|to|p[oa]|c[oói]|fo|[sſ]u|re|zi|ци|дл|引|本|.?[\uf700-\uf7ff])/i;
/** A web address or a DOI alone in a block. */
const DOI_ONLY = /^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:?\s*)10\.\S+$/i;
/** The dates printed under it: "First published: 08 Nov 2022, 11:1268 https://doi.org/...". */
const OWN_DATES = /^(?:first|latest)\s+published\s*:/i;

/** The document without the paper's own citation, which stands under or beside the list and was read as one more
 *  reference, or as the end of the last one (causes 34 and C, refslearn147, 2026-12-26: five papers of three sets): the
 *  line that announces it, the block that holds it or its end, and the DOI right above it. A copy; an emptied block stays in its place. */
/** Blocks looked at in one step. */
const BLOCKS_STEP = 50;
/** ... and where each is only looked at, its text known: a book has 5,000 of them, and each pass sees them all. */
const PASS_STEP = 500;
function* ownCitationOff(s: SpacedNode): WvSteps<SpacedNode> {
    if (!s || !Array.isArray(s.content)) return s;
    const flat: SpacedNode[] = [];
    for (const b of s.content) if (b) { if (b.type === "list" && Array.isArray(b.content)) for (const i of b.content) { if (i) flat.push(i); } else flat.push(b); }
    const off = new Set<SpacedNode>();
    const left = (n: SpacedNode) => { const r = n.anchor && n.anchor.pageRects && n.anchor.pageRects[0]; return r ? r[0] * 1e5 + r[1] : NaN; };
    const look = (n: SpacedNode, i: number): void => {
        if (off.has(n) || !["heading", "paragraph", "listitem"].includes(n.type || "")) return;
        const raw = textOf(n);
        if (!OWN_CITE_OPENS.test(raw)) return;
        if (raw.length > OWN_CITE_HEAD && !OWN_CITE.test(clean(raw.slice(0, OWN_CITE_HEAD)))) return;
        const t = clean(raw);
        if (!OWN_CITE.test(t)) return;
        off.add(n);
        const pv = flat[i - 1];
        if (pv && !pv.reference && DOI_ONLY.test(clean(textOf(pv))) && Math.abs(left(pv) - left(n)) <= REST_GAP) off.add(pv);
        const bare = t.length <= OWN_CITE_BARE && !/\d/.test(t);
        let k = i + 1;
        const own = (x: SpacedNode | undefined, u: string) => !!x && (x.type === "paragraph" || x.type === "listitem") && u.length <= 1500 && (!wvRefListLabel(u) || DATE_FIRST.test(u));
        // Announced alone: the block under it, unless Zotero has a reference there (a list headed "Citation"). Cut: its end.
        const u = flat[k] ? clean(textOf(flat[k])) : "";
        if (own(flat[k], u) && (bare ? !flat[k].reference : !YEAR_RX.test(t) || /[\p{L},:&-]$/u.test(t))) off.add(flat[k++]);
        while (k <= i + 3 && flat[k] && OWN_DATES.test(clean(textOf(flat[k])))) off.add(flat[k++]);
    };
    // The first reading of every block's text: the longest pass of a long paper.
    for (let i = 0; i < flat.length; i++) { if (i % BLOCKS_STEP === BLOCKS_STEP - 1) yield; look(flat[i], i); }
    if (!off.size) return s;
    const out = (n: SpacedNode | null): SpacedNode | null => (n && off.has(n) ? Object.assign({}, n, { content: [], flowClass: "excluded", reference: undefined, nextPart: undefined, previousPart: undefined }) : n);
    return Object.assign({}, s, { content: s.content.map((b) => (b && b.type === "list" && Array.isArray(b.content) && b.content.some((i) => i && off.has(i)) ? Object.assign({}, b, { content: b.content.map(out) }) : out(b))) });
}

function* listIn(s: any, opts?: WvRefListOpts): WvSteps<{ entries: WvRefEntry[]; how: WvRefListHow }> {
    s = wvPartsByLinks(wvLinesTogether(marginNumbersOff(wvWithoutLineNumbers(s))), wvRefListIsTitle, (t) => !!wvRefListLabel(t));
    yield;
    s = yield* ownCitationOff(s);
    yield;
    s = yield* respaced(s);
    yield;
    const order = orderOf(s);
    const title = String((opts && opts.title) || ""), strict = !!(opts && opts.strict), cites = !!(opts && opts.cites);
    const done = function* (es: Ent[], how: WvRefListHow): WvSteps<{ entries: WvRefEntry[]; how: WvRefListHow }> {
        yield;
        const works = wvStrayPageHeads(es.filter((e) => !wvStrayNoWork(e.text))), texts = yield* wvStrayHeadsOut(works.map((e) => e.text), near.filter((l) => l.side).map((l) => l.t));
        const all = works.map((e, k) => (texts[k] === e.text ? e : { ...e, text: texts[k] }));
        const entries = yield* strip(all, cites ? s : undefined);
        yield;
        return { entries: withEndnotes(s, order, all, cut, entries, cites), how };
    };
    const cut = opts && opts.title ? titleAt(order, opts.title) : -1;
    yield;
    let flagged = yield* flaggedIn(s, order);
    yield;
    if (cut > 0) flagged = flagged.filter((e) => e.at > cut);
    const near = linesNear(order), unflaggedIn = wvRefUnflagged(order, (n) => clean(textOf(n)));
    /** `es` without what stands after the list. */
    const ended = (es: Ent[]): Ent[] => withoutAfter(wvRefBeforeAppendix(near, beforeSeries(order, withoutRemarks(s, order, es, cut)), nextInList, unflaggedIn));
    yield;
    flagged = wvRefBeforeAppendix(near, beforeSeries(order, flagged), nextInList, unflaggedIn);
    yield;
    // Flagged blocks before the first references heading are not in a list
    // (front matter, body paragraphs full of "(Name YEAR)"). The first one: a
    // book or a thesis has a list per chapter, each under its own heading.
    if (flagged.length) {
        const mid = flagged[Math.floor(flagged.length / 2)].at;
        let head = -1;
        let seen = 0;
        for (const [n, at] of order) {
            if (++seen % PASS_STEP === 0) yield;
            if (at > cut && at < mid && (head < 0 || at < head) && (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n))) head = at;
        }
        if (head >= 0) head = yield* runningHeadStart(order, head, flagged);
        if (head >= 0) flagged = numberedBefore(flagged.filter((e) => e.at <= head), flagged.filter((e) => e.at > head));
        yield;
        flagged = titledLists(s, order, flagged, cut);
        yield;
        flagged = underHeading(s, order, flagged, cut);
    }
    // A few flagged blocks, all before an author-year list Zotero flagged none of: body paragraphs
    // full of "(Name YEAR)", not the list (xloop 2026-12-13, Bloch et al. 2008 RMP arXiv: one flagged
    // paragraph on p. 35, its ~590 entries from p. 75 unflagged).
    // (Up to twelve, since refslearn147: the list must be five times as long.)
    yield;
    let instead: Ent[] = [];
    if (flagged.length && flagged.length <= 12) {
        const ay = yield* authorYearIn(s, order, cut);
        if (ay.length >= 10 && ay.length >= 5 * flagged.length && flagged.every((e) => e.end < ay[0].at)) { flagged = []; instead = ay; }
        const glued = flagged.length && flagged.length <= 3 ? gluedList(order, cut) : [];
        if (glued.length >= 10 && glued.length >= 5 * flagged.length && flagged.every((e) => e.end < glued[0].at)) flagged = [];
    }
    // Numbers read after their entries: Zotero gives each entry the number of the one before (chpdf140.2).
    yield;
    const late = yield* lateIn(order, cut);
    yield;
    if (late && late.length >= 0.6 * flagged.length) {
        return yield* done(yield* withFootnotes(s, order, ownEntries(order, late, strict), cut, title), flagged.length ? "flagged" : "detected");
    }
    if (flagged.length) {
        let es = yield* completed(s, order, flagged, cut);
        yield;
        es = filled(s, order, es, cut);
        yield;
        es = joined(lostTens(s, order, es, cut));
        yield;
        es = unglued(s, order, es, cut);
        yield;
        es = rejoined(s, order, es, cut);
        yield;
        es = chapterLists(order, renumbered(es), cut);
        yield;
        es = labelled(es, order);
        yield;
        es = twoLanguages(yield* compounds(es));
        yield;
        es = ownEntries(order, es, strict);
        yield;
        es = setApart(s, order, linksEnd(addressEnds(s, order, es, cut)));
        yield;
        es = yield* pageLines(order, es, cut, near);
        yield;
        es = cutJoined(es);
        yield;
        es = yield* withFootnotes(s, order, es, cut, title);
        yield;
        es = es.flatMap(moreWorks);
        yield;
        return yield* done(ended(es), "flagged");
    }
    let read = (yield* detectIn(s, order)).filter((e) => e.at > cut);
    // No numbered list: an author-year one under a references heading (old JFM scans);
    // nor one of one or two entries in front of a longer author-year list (1.2.1-refsacc.1).
    // Nor a short numbered run elsewhere in place of the list that sent the flagged blocks away.
    if (read.length < 3 || instead.length >= 2 * read.length) {
        const ay = instead.length ? instead : yield* authorYearIn(s, order, cut);
        if (ay.length > read.length) read = ay;
    }
    yield;
    read = lostTens(s, order, filled(s, order, read, cut), cut);
    yield;
    read = unglued(s, order, read, cut);
    yield;
    read = labelled(renumbered(rejoined(s, order, read, cut)), order);
    yield;
    read = ownEntries(order, yield* compounds(read), strict);
    yield;
    let found = (yield* withFootnotes(s, order, read, cut, title)).flatMap(moreWorks);
    yield;
    const listed = found;
    // Nothing at all: an old scan's short list at the document's end (1.2.1-citd.1, tailIn).
    if (!found.length) found = labelled(tailIn(s, order, cut), order);
    // One to four references under a references heading (2026-12-26, a paper's whole list was one paragraph):
    // each must read as one by itself, with its year and its volume and page or DOI.
    if (!found.length) {
        const few = yield* authorYearIn(s, order, cut, 1);
        if (few.every((e) => ayStart(e.text) && gapEntry(e.text))) found = few;
    }
    if (!found.length) found = shortNumbered(order, cut);
    // Beside a few printed whole elsewhere.
    if (found.length < 5) {
        const glued = gluedList(order, cut);
        if (glued.length) found = glued.concat(found.filter((e) => !glued.some((g) => g.at <= e.end && e.at <= g.end))).sort((a, b) => a.at - b.at);
    }
    yield;
    found = titledLists(s, order, found, cut);
    // Read by one of these, a list is cut into its works here.
    if (found !== listed) found = yield* compounds(found);
    yield;
    found = setApart(s, order, linksEnd(addressEnds(s, order, found, cut)));
    yield;
    found = cutJoined(yield* pageLines(order, found, cut, near));
    yield;
    found = ended(found);
    return yield* done(found, found.length ? "detected" : "none");
}

/** `kept`, the entries after the references heading, with those before it that are its first ones (refslearn147): two
 *  columns read in another order put 1 to 18 before the heading and 19 after it; filled() reaches back twelve blocks only. Every number from 1 on, in one
 *  style, up to the first one kept. */
function numberedBefore(before: Ent[], kept: Ent[]): Ent[] {
    const l0 = kept.length ? wvRefListLabel(kept[0].text) : null;
    if (!l0 || l0.n < 2 || before.length < l0.n - 1) return kept;
    const run = before.slice(1 - l0.n);
    return run.every((e, k) => { const l = wvRefListLabel(e.text); return !!l && l.kind === l0.kind && l.n === k + 1; }) ? run.concat(kept) : kept;
}

/** `have` with the list blocks printed right under a references heading that nothing else read (causes 57, 71 and 72,
 *  refslearn147, 2026-12-26: six papers of four sets): Zotero made a list of them and flagged none, and books have no
 *  volume and page, which the other readers ask for. From the heading (one more under it, "Books") to the first item
 *  an entry holds, or to the first block that is no list. Three items at least, most with a year, each starting as a
 *  reference does; not a list of short titles. Beside entries already read, only the head of their own list: another one
 *  may be the next article's (chapterLists has the books). */
function titledLists(s: { content?: unknown } | null | undefined, order: Order, have: Ent[], cut: number): Ent[] {
    const blocks = (s && Array.isArray(s.content) ? s.content : []).filter((b) => b && !transparent(b));
    const add: Ent[] = [], seen = new Set<number>();
    blocks.forEach((h, i) => {
        if (h.type !== "heading" || (order.get(h) || 0) <= cut || !wvRefListIsTitle(textOf(h))) return;
        let k = i + 1;
        if (blocks[k] && blocks[k].type === "heading" && textOf(blocks[k]).length <= 40) k++;
        const run: Ent[] = [];
        let held = false;
        for (; !held && blocks[k] && blocks[k].type === "list"; k++) {
            for (const n of blocks[k].content || []) {
                if (!n) continue;
                const at = order.get(n)!, text = clean(textOf(n));
                if (have.some((e) => e.at <= at && at <= e.end)) { held = true; break; }
                // A title inside the list ("Case law").
                if (text.length >= 40 || /\d|[,:]$/.test(text)) run.push({ text, rects: rectsOf(n), at, end: at, blocks: [n] });
            }
        }
        const share = (f: (t: string) => boolean) => run.filter((e) => f(e.text)).length / run.length;
        if (run.length < 3 || (have.length && !held) || seen.has(run[0].at) || share((t) => YEAR_RX.test(t)) < 0.6 || share((t) => t.length < 50) > 0.2 || run.some((e) => !e.rects.length || e.text.length > 1500 || isProse(e.text))
            || share((t) => /^(?:[–—_-]+\s*)?[»«"“„‘'’[(\d]*\s?[\p{Lu}\p{Lo}\d]/u.test(t) && !/^(?:In|The|We|This|These|It)\s/.test(t)) < 0.8) return;
        for (const e of run) { seen.add(e.at); add.push(e); }
    });
    return add.length ? have.concat(add).sort((a, b) => a.at - b.at) : have;
}

/** `flagged` with the entry printed between the references heading and the first of them, which Zotero did not flag
 *  (refslearn147): the first of an author-year list, right under the heading, on its page or the one before. The
 *  address alone in the next block is its end. A numbered list says itself what it misses (filled). */
function underHeading(s: unknown, order: Order, flagged: Ent[], cut: number): Ent[] {
    const e0 = flagged[0];
    if (!e0 || !e0.rects.length || wvRefListLabel(e0.text)) return flagged;
    const ls = leaves(s, order).filter((x) => x.at > cut && x.at < e0.at && !transparent(x.n)).slice(-3);
    let head = -1;
    for (const [n, at] of order) if (at > cut && at > head && at < e0.at && (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n))) head = at;
    const under = ls.filter((x) => x.at > head), x0 = under[0];
    if (head < 0 || !x0 || leaves(s, order).some((x) => x.at > head && x.at < x0.at && !transparent(x.n))) return flagged;
    const t = clean(textOf(x0.n)), r = rectsOf(x0.n);
    if (x0.n.reference || !r.length || e0.rects[0][0] - r[0][0] > 1 || t.length > 1500 || !(ayStart(t) || orgStart(t)) || isProse(t)) return flagged;
    const blocks = [x0.n], next = under[1];
    if (next && /^(?:https?:\/\/|doi:?\s*10\.)\S+$/i.test(clean(textOf(next.n)))) blocks.push(next.n);
    return [{ text: clean(blocks.map(textOf).join(" ")), rects: blocks.flatMap((b) => rectsOf(b)), at: x0.at, end: blocks.length > 1 ? next.at : x0.at, blocks }, ...flagged];
}

/** A list of one to four numbered entries under a references heading, "Reference" too (refslearn147; an expression of
 *  concern cites one paper): 1, 2, 3... right under it, each reading as a reference by itself. */
function shortNumbered(order: Order, cut: number): Ent[] {
    const nodes = [...order].filter(([n, at]) => at > cut && (n.type === "heading" || n.type === "paragraph" || n.type === "listitem") && !transparent(n)).sort((a, b) => a[1] - b[1]);
    const h = nodes.findIndex(([n]) => n.type === "heading" && (wvRefListIsTitle(textOf(n)) || /^\s*reference\s*:?\s*$/i.test(textOf(n))));
    const out: Ent[] = [];
    for (let k = h + 1; h >= 0 && k < nodes.length && out.length < 5; k++) {
        const [n, at] = nodes[k], t = clean(textOf(n)), l = wvRefListLabel(t), rects = rectsOf(n);
        if (!l || l.n !== out.length + 1 || !rects.length || !gapEntry(l.rest)) break;
        out.push({ text: t, label: l.label, rects, at, end: at, blocks: [n] });
    }
    return out.length < 5 ? out : [];
}

/** An author glued to what follows, as a PDF made from a record without its punctuation has them ("BoamahD.KoeberlC.Geology ..."). */
const GLUED_AUTHOR = /^(?:\p{L}[\p{L}'’]*\s){0,2}\p{Lu}[\p{L}\p{M}'’-]*[\p{Ll}\p{M}](?:-?\p{Lu}\.){1,4}(?=[^\s\p{Ll},;]|(?:van|von|der|den|de|di|da|du|ter)\s)(?:[JS]r\.)?/u;

/** The first year held in a run of digits after a volume of one to three ("38200311371159": 38, 2003), its place there;
 *  -1 when there is none or two places can be it. */
function gluedYear(run: string): number {
    const year = (k: number) => +run.slice(k, k + 4) >= 1850 && +run.slice(k, k + 4) <= new Date().getFullYear() + 1;
    if (run.length === 4) return year(0) ? 0 : -1;
    const at = [1, 2, 3].filter((k) => k + 4 <= run.length && year(k));
    return at.length === 1 ? at[0] : -1;
}

/** A glued reference with its spaces back: between the authors, at a small letter followed by a capital, around the year. */
function spacedOut(text: string): string {
    const l = wvRefListLabel(text), names: string[] = [];
    let rest = l ? l.rest : text;
    for (let m = rest.match(GLUED_AUTHOR); m; m = rest.match(GLUED_AUTHOR)) {
        // "KlebovichI.J. Pharm. Biomed. Anal.": the last initial before a space opens the journal.
        names.push(m[0].replace(/([\p{Ll}\p{M}])((?:-?\p{Lu}\.)+)((?:[JS]r\.)?)$/u, "$1 $2 $3").trim());
        rest = rest.slice(m[0].length);
    }
    // The editors of a book, then a small letter or a question mark before a capital ("PLoS" stays).
    rest = rest.replace(/(\p{Ll})((?:-?\p{Lu}\.){1,4})(?=\p{Lu}\p{Ll})/gu, "$1 $2 ").replace(/(?<!\b(?:Mc|Mac|Le|La|De|Di|Van))([\p{Ll}?!])(?=\p{Lu}[\p{L}.])/gu, "$1 ");
    let done = false;
    rest = rest.replace(/\d{4,}/g, (run, at: number) => {
        const k = done ? -1 : gluedYear(run);
        if (k < 0) return run;
        done = true;
        return (at && !/\s$/.test(rest.slice(0, at)) ? " " : "") + (run.slice(0, k) + " " + run.slice(k, k + 4) + " " + run.slice(k + 4)).trim()
            + (/^[\p{L}]/u.test(rest.slice(at + run.length)) ? " " : "");
    });
    return clean((l ? text.slice(0, text.length - l.rest.length).trimEnd() + " " : "") + names.join(", ") + " " + rest);
}

/** The works of a glued paragraph: cut before a glued author, once a year stands before it. (Looked for from the first
 *  year on, once: a look-behind for the year at each space read the paragraph again from its start.) */
function worksGlued(t: string): string[] {
    const y = /\d{4}/.exec(t), from = y ? y.index + 4 : t.length;
    const out: string[] = [];
    let at = 0;
    for (const m of t.slice(from).matchAll(/\s+(?=\p{Lu}[\p{L}'’-]*\p{Ll}(?:-?\p{Lu}\.){1,4}\p{Lu})/gu)) {
        if (!m.index) continue;
        out.push(t.slice(at, from + m.index));
        at = from + m.index + m[0].length;
    }
    return out.concat(t.slice(at));
}

/** A list whose references are printed with nothing between their fields (cause 49, refslearn147, 2026-12-26: author
 *  manuscripts in PubMed Central, four papers of four journals; no reader found a year in them, so no list at all). Only
 *  under a references heading, up to the next one, and when nearly all of its entries open with a glued author. */
function gluedList(order: Order, cut: number): Ent[] {
    const nodes = [...order].filter(([n, at]) => at > cut && (n.type === "heading" || n.type === "paragraph" || n.type === "listitem") && !transparent(n)).sort((a, b) => a[1] - b[1]);
    const h = nodes.findIndex(([n]) => n.type === "heading" && wvRefListIsTitle(textOf(n)));
    if (h < 0) return [];
    const out: Ent[] = [];
    let numbered = 0, label = "";
    for (let k = h + 1; k < nodes.length && nodes[k][0].type !== "heading"; k++) {
        const [n, at] = nodes[k], rects = rectsOf(n);
        let t = clean(label + " " + textOf(n));
        label = "";
        if (!rects.length || !t) continue;
        // A number at a line's end, or alone on it, is the next entry's.
        const next = t.match(/(?:^|\s)(\d{1,3}\.)$/);
        if (next && +next[1].slice(0, -1) === numbered + (wvRefListLabel(t) && t !== next[1] ? 2 : 1)) { label = next[1]; t = t.slice(0, -next[1].length).trim(); if (!t) continue; }
        const l = wvRefListLabel(t), last = out[out.length - 1];
        if (l && l.n === numbered + 1) numbered = l.n;
        // In a numbered list an item without a number goes on with the one before.
        else if (last && numbered) { out[out.length - 1] = joinTwo(last, { text: t, rects, at, end: at, blocks: [n] }); continue; }
        // A line cut in a name ("HenquetC.Di" | "FortiM.MurrayR.M.The role ...") or in a title ("... model of social" | "phobia...").
        if (last && !l && !/\d{4}/.test(last.text) && (/\.(?:van|von|der|den|de|di|da|du|ter)(?:\s\p{L}+)?$/iu.test(last.text) || (/^\p{Ll}/u.test(t) && !GLUED_AUTHOR.test(t)))) { out[out.length - 1] = joinTwo(last, { text: t, rects, at, end: at, blocks: [n] }); continue; }
        // Two works in one paragraph ("... 2003Oxford University PressNew York YungA.R.McGorryP.D.The ..."): the first has its year.
        const works = l ? [t] : worksGlued(t);
        for (const w of works) out.push({ text: w, ...(l ? { label: l.label } : {}), rects, at, end: at, blocks: [n] });
    }
    const glued = (e: Ent) => { const l = wvRefListLabel(e.text); return GLUED_AUTHOR.test(l ? l.rest : e.text); };
    if (out.length < 5 || out.filter(glued).length < 0.8 * out.length) return [];
    return out.map((e) => ({ ...e, text: spacedOut(e.text) }));
}

/** A book's chapter whose list Zotero flagged none of (refslearn147; a book of proceedings, p. 443: "References", then
 *  [1] to [5]). Only where two other references headings have their entries, so never the next article's list behind a
 *  paper's own; the entries follow the heading at once, numbered 1, 2, 3... (three at least), each with its year. */
function chapterLists(order: Order, es: Ent[], cut: number): Ent[] {
    const nodes = [...order].filter(([n, at]) => at > cut && (n.type === "heading" || n.type === "paragraph" || n.type === "listitem") && !transparent(n)).sort((a, b) => a[1] - b[1]);
    const heads = nodes.map(([n], k) => ((n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n)) ? k : -1)).filter((k) => k >= 0);
    if (heads.length < 3) return es;
    const bare = heads.filter((k, i) => {
        const to = i + 1 < heads.length ? nodes[heads[i + 1]][1] : Infinity;
        return !es.some((e) => e.at > nodes[k][1] && e.at < to);
    });
    if (heads.length - bare.length < 2) return es;
    const add: Ent[] = [];
    for (const k of bare) {
        const run: Ent[] = [];
        let kind = "", page = NaN;
        for (let j = k + 1; j < nodes.length && nodes[j][0].type !== "heading"; j++) {
            const [n, at] = nodes[j], t = clean(textOf(n));
            if (!t) continue;
            const l = wvRefListLabel(t), r = rectsOf(n);
            if (!l || l.n !== run.length + 1 || (kind && l.kind !== kind) || !YEAR_RX.test(l.rest) || !r.length || r[0][0] - page > 1) break;
            kind = l.kind;
            page = r[r.length - 1][0];
            run.push({ text: t, label: l.label, rects: r, at, end: at, blocks: [n] });
        }
        if (run.length >= 3) add.push(...run);
    }
    return add.length ? es.concat(add).sort((a, b) => a.at - b.at) : es;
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
                // The notes may be a list, or a paragraph each (refslearn147).
                const under: string[] = [];
                for (; k < top.length && under.length < CHAPTER_LOOK && top[k] && top[k].type !== "heading"; k++) {
                    if (!transparent(top[k])) under.push(...items(top[k]).slice(0, CHAPTER_LOOK - under.length).map((n) => clean(textOf(n))));
                }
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

/** The entries without the notes that point to no work: a document whose notes are its list has remarks among them,
 *  which Zotero flags as references with the others (wvEndnotePoints; 2026-12-26). */
function withoutRemarks(s: { content?: SdtBlock[] }, order: Map<SdtBlock, number>, es: Ent[], cut: number): Ent[] {
    const notes = new Set<SdtBlock>();
    for (const sec of es.length ? endnotesIn(s, order, cut) : []) for (const n of sec.notes) for (const b of n.blocks) notes.add(b);
    if (!notes.size) return es;
    return es.filter((e) => !e.label || !((e.blocks || []) as SdtBlock[]).some((b) => notes.has(b)) || wvEndnotePoints(e.text.slice((wvEndnoteLabel(e.text) || { from: 0 }).from)));
}

/** How many of a list's last entries may be what is printed after it. */
const TAIL_LOOK = 5;
/** Said by the publisher after the list: "Publisher's Note Springer Nature remains neutral with regard to ...",
 *  and in Chinese the dates received and revised, "(2025-01-10收稿, ...)". */
const SAID_AFTER = /^(?:publisher\s?['’]?s?['’]?\s+note\b.*\bneutral\b|[(（]\s*(?:19|20)\d\d[\s\d年月日./\u2010-\u2015\u2212-]*(?:收稿|收到))/iu;
/** A line about an author: "Ann B. Example is a sociologist at ...", two names or more, then what they do. */
const ABOUT_AUTHOR = /^(?:\p{Lu}[\p{L}.'’-]*\s+){2,5}is\s+(?:(?:an?|the)\s+)?(?:[\p{L}-]+,?\s+){0,4}?(?:[Pp]rofessor|lecturer|author|writer|journalist|sociologist|historian|economist|psychologist|philosopher|scientist|researcher|research\s+fellow|fellow|[Dd]irector|student|candidate)\b/u;
/** A sentence that names nobody: no digit, no capital after its first word ("Todo o conjunto de dados ... foi publicado
 *  no próprio artigo."). A reference has an author, a publisher or a journal. */
const namesNobody = (t: string) => /^\p{Lu}\p{Ll}*\s[^\p{Lu}\p{N}]+\.$/u.test(t) && t.split(/\s+/).length >= 8;

/** `es` without what is printed after the last reference and was read as one more (refslearn147, 2026-12-26: five papers
 *  of four sets). Known by what it says; no year alone is no reason ("in press", "n.d.", an old
 *  "Phil. Mag., Vol. 36, p. 507"). */
function withoutAfter(es: Ent[]): Ent[] {
    const from = Math.max(1, es.length - TAIL_LOOK), drop = new Set<number>();
    let about = -1;
    for (let i = es.length - 1; i >= from; i--) {
        const l = wvRefListLabel(es[i].text), t = (l ? l.rest : es[i].text).trim();
        if (SAID_AFTER.test(t)) drop.add(i);
        else if (l || es[i].label) continue;
        else if (ABOUT_AUTHOR.test(t)) {
            // What stands between two of them is about the first ("... author of (No Time:" | "the book's title").
            for (let k = i; k <= Math.max(i, about); k++) drop.add(k);
            about = Math.max(i, about);
        } else if (namesNobody(t) && es.slice(i + 1).every((_e, k) => drop.has(i + 1 + k))) drop.add(i);
    }
    return drop.size ? es.filter((_e, i) => !drop.has(i)) : es;
}

/** The line a publisher puts over the list of its own series, at the end of a report: "Zuletzt erschienene Working Papers",
 *  "In der Reihe „Working Papers“ sind bisher erschienen:", "Publikationen des Deutschen Instituts ...", "The following
 *  discussion papers are available ...". */
const SERIES_SAID = /^(?:(?:bisher|bereits|zuletzt)\s[^.]{0,60}?erschienen|(?:in|im\s+rahmen)\s+(?:der|dieser|unserer)\s[^.]{0,70}?erschienen(?=\s*(?:[:.]|$))|erschienen\s+in\s+der\s+\p{L}*reihe\s|publikationen\s+de[rs]\s[^.]{0,60}?(?:institut|zentrum|forschung|stiftung)|the\s+following\s+(?:discussion|working|research)\s+papers\s+are\s+available|(?:recent|previous|other|earlier|latest)\s+(?:discussion|working|research)\s+papers\s+(?:in|of|from)\s)/iu;

/** A word of a name, as may follow such a line's words: with a capital, a number, or a small word between them. */
const SERIES_WORD = /^[(„“"«]?(?:\p{Lu}[\p{L}&./’'-]*|\d+|[&/–-]|für|und|der|des|die|das|dem|den|am|an|im|in|zu|zur|von|vom|of|the|and|our|this|for|on|at|by|from|series)[)“”"»,]*$/u;
/** Whether `t` announces a series' publications: a title, alone in its block or with a colon and them after it. A sentence
 *  of the text does not, whole or cut by the page's end ("In dieser Reihe sind drei Bände erschienen.", "Recent research
 *  papers in this field have shown that the", "... in this field show two effects: rain falls ..."). */
function saysSeries(t: string): boolean {
    const m = SERIES_SAID.exec(t.slice(0, 200));
    if (!m) return false;
    // The rest of the last word first ("Institut|s", "erschienen|e").
    const rest = t.slice(m[0].length), after = (/\s$/.test(m[0]) ? rest : rest.replace(/^\p{Ll}+/u, "")).trim();
    const colon = after.indexOf(":"), said = colon < 0 ? after : after.slice(0, colon).trim();
    // "The following papers are available on our home page:" says it all by itself.
    if (colon >= 0 && /^the\s+following/i.test(m[0])) return /^[^.!?,([]{0,80}$/.test(said);
    return !/[.!?]$/.test(said) && said.length <= 120 && said.split(/\s+/).every((w) => !w || SERIES_WORD.test(w));
}

/** `es` without the publisher's own publications, listed after the references (causes 24 and 50, refslearn147,
 *  2026-12-26: ten reports of the open papers): nothing after the line that announces them. Only in the second half
 *  of the document (a report can print them on its inside cover), and not when a references heading comes later. */
function beforeSeries(order: Order, es: Ent[]): Ent[] {
    if (!es.length) return es;
    let last = 0, said = Infinity;
    for (const at of order.values()) if (at > last) last = at;
    for (const [n, at] of order) {
        if (at >= last / 2 && at < said && n.type !== "list" && n.type !== "listitem" && saysSeries(textOf(n).trim())) said = at;
    }
    if (said === Infinity) return es;
    for (const [n, at] of order) if (at > said && (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n))) return es;
    return es.filter((e) => e.at < said);
}

/** The short blocks of a document that stand in no list, for lib/ref-after-list.ts. */
function linesNear(order: Order): WvAfterLine[] {
    const out: WvAfterLine[] = [];
    for (const [n, at] of order) {
        if (n.type === "list" || n.type === "listitem" || n.reference) continue;
        const raw = textOf(n);
        if (!raw || raw.length > 200) continue;
        const t = clean(raw);
        out.push({ t, at, head: n.type === "heading", side: n.flowClass === "excluded" || n.flowClass === "auxiliary", title: (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(t) });
    }
    return out;
}
const asPiece = (e: Ent) => ({ t: e.text, end: e.text.trimEnd() });
/** Does a list go on from `a` to `b`: its numbers, a few lost, or works again that no heading calls the author's `own`? */
function nextInList(a: Ent[], b: Ent[], own: boolean): boolean {
    const x = wvRefListLabel(a[a.length - 1].text), y = wvRefListLabel(b[0].text);
    return (!!x && !!y && x.kind === y.kind && y.n >= x.n && y.n <= x.n + 5) || (!own && (b.some((e) => wvRefLooksCited(e.text)) || wvRefSameStyle(a.map(asPiece), b.map(asPiece))));
}

/** The works the endnotes of a document with a bibliography cite (endnotes140; MJT 2026-12-14, "Yes, read
 *  endnotes too": read, and merged with the bibliography). A work the bibliography has, or an earlier note
 *  cites, gets the note in its `notes`; a work printed in full that neither has is an entry of its own,
 *  `endnote`, after all the others -- no entry read before changes its place. A short form ("Author,
 *  Title, 3.") that names no work read is left out, and so is a note that cites nothing. `es` the entries
 *  as read, `entries` the same handed out, in the same order. A document without a references heading keeps
 *  its list as it is when the list is its notes (withFootnotes, withoutRemarks), or nothing to merge with. */
function withEndnotes(s: { content?: SdtBlock[] }, order: Map<SdtBlock, number>, es: Ent[], cut: number, entries: WvRefEntry[], withCites: boolean): WvRefEntry[] {
    if (es.length < ENDNOTES_BIB_MIN) return entries;
    // The notes first: few documents have any, and every other one is spared the rest.
    const sections = endnotesIn(s, order, cut);
    if (!sections.length) return entries;
    // From the end, where a book's bibliography is. A list no title announces is one too when it all stands before the notes.
    const top = Array.isArray(s.content) ? s.content : [];
    if (es.some((e) => e.end >= (order.get(top[sections[0].from]) ?? -1)) && ![...order.keys()].reverse().some((n) => (n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n)))) return entries;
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
                        const u = linkOf(n.blocks, p.text, n.skip + nonSpace(n.text.slice(0, p.start)), n.skip + nonSpace(n.text.slice(0, p.end)));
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
function* runningHeadStart(order: ReturnType<typeof orderOf>, head: number, flagged: Ent[]): WvSteps<number> {
    const byAt = [...order].sort((a, b) => a[1] - b[1]);
    const k = byAt.findIndex((x) => x[1] === head);
    if (k < 0) return head;
    const hn = byAt[k][0];
    const bare = (n: unknown) => clean(textOf(n)).replace(/\d+/g, "").trim().toLowerCase();
    const hb = bare(hn);
    // Running: page furniture, or a title printed on several pages (a numbered section's "7 References" is once).
    if (!transparent(hn)) {
        let same = 0;
        for (let i = 0; i < byAt.length && same < RUNNING_MIN; i++) {
            if (i % PASS_STEP === PASS_STEP - 1) yield;
            const n = byAt[i][0];
            if ((n.type === "heading" || n.type === "paragraph") && bare(n) === hb) same++;
        }
        if (same < RUNNING_MIN) return head;
    }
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
function* withFootnotes(s: any, order: Map<any, number>, es: Ent[], cut: number, title: string): WvSteps<Ent[]> {
    // Entries read elsewhere that are footnotes themselves -- a few on each of several pages, as Zotero flags some
    // of an old report's notes (refkeys K3, 2026-12-14) -- do not stand for a list: the other notes are looked for.
    const per = new Map<number, number>();
    for (const e of es) { const p = e.rects && e.rects[0] ? e.rects[0][0] : NaN; per.set(p, (per.get(p) || 0) + 1); }
    const asNotes = per.size >= 4 && !per.has(NaN) && Math.max(...per.values()) <= FOOTNOTES_PER_PAGE;
    if (es.length >= FOOTNOTE_LIST_MAX && !asNotes && es.filter((e) => /^\s*\d/.test(e.text)).length < NOTES_MOST * es.length) return es;
    for (const [n] of order) if ((n.type === "heading" || n.type === "paragraph") && wvRefListIsTitle(textOf(n))) return es;
    const running = runningNotes(s, order, cut);
    // Or they stand, all but a few, in notes whose numbers run on from page to page.
    const inRun = new Set([...running.values()].flatMap((g) => [...g]));
    if (es.length >= FOOTNOTE_LIST_MAX && !asNotes && es.filter((e) => (e.blocks || []).some((b) => inRun.has(b))).length < NOTES_MOST * es.length) return es;
    const notes = yield* footnotesIn(s, order, cut, title, running);
    if (notes.length < FOOTNOTE_MIN) return es;
    const covered = new Set<number>();
    for (const e of es) for (let k = e.at; k <= e.end; k++) covered.add(k);
    const add = notes.filter((e) => !covered.has(e.at));
    return add.length ? es.concat(add).sort((a, b) => a.at - b.at) : es;
}

/** Other notes a note points to: "See, e.g., notes 32, 63, 74, infra.", "supra note 4". Their numbers are no volume and
 *  page, so a note that says nothing else is no reference (refslearn147). */
const NOTES_SAID = /(?:\b(?:supra|infra|see|see also|cf\.|e\.\s?g\.,?|accompanying)\s+)notes?\s+\d+(?:(?:\s?[,–-]\s?|,?\s(?:and|&)\s)\d+)*|\bnotes?\s+\d+(?:(?:\s?[,–-]\s?|,?\s(?:and|&)\s)\d+)*,?\s(?:supra|infra)\b/gi;

/** A note's number at a page's foot. */
const NOTE_NUMBER = /^\s*(\d{1,3})(?:[.)]\s?|\s)(?=\S)/;
/** clean() of a text's first characters: enough for NOTE_NUMBER, which reads six at most. */
function startRead(s: string): string {
    const head = s.length > 60 ? clean(s.slice(0, 60)) : "";
    return head.length >= 8 ? head : clean(s);
}
/** The blocks of the notes whose numbers run on from page to page, by page (cause 51, refslearn147, 2026-12-26): "1" to
 *  "11" at the foot of one page, "12" to "29" at the foot of the next, the body's text above each. No reference list
 *  is printed so, however many of them stand on a page. RUN_PAGES of them at least; a number or two may be lost between. */
function runningNotes(s: SpacedNode, order: Order, cut: number): Map<number, Set<SpacedNode>> {
    // `t` is the text's start: cleaning every text of a long paper whole costs more than all the rest here.
    const pages = new Map<number, Array<{ n: SpacedNode; t: string; r: number[][] }>>();
    for (const x of leaves(s, order)) {
        // A note alone at a page's foot is "auxiliary" to Zotero, not the page's text.
        if (x.at <= cut || (transparent(x.n) && !(x.n.flowClass === "auxiliary" && (x.n.type === "paragraph" || x.n.type === "listitem") && NOTE_NUMBER.test(textOf(x.n))))) continue;
        const r = rectsOf(x.n);
        if (!r.length) continue;
        if (!pages.has(r[0][0])) pages.set(r[0][0], []);
        pages.get(r[0][0])!.push({ n: x.n, t: startRead(textOf(x.n)), r });
    }
    let run = new Map<number, Set<SpacedNode>>(), last = 0;
    const runs = [run];
    for (const p of [...pages.keys()].sort((a, b) => a - b)) {
        // The page's last text may stand after its notes in Zotero's order: over to the next page, or above them on this one.
        const all = pages.get(p)!, lastNote = all.map((b) => NOTE_NUMBER.test(b.t)).lastIndexOf(true);
        if (lastNote < 0) continue;
        const top = Math.max(...all[lastNote].r.map((q) => q[4]));
        if (!all.slice(lastNote + 1).every((b) => b.r[b.r.length - 1][0] > p || b.r.every((q) => q[2] >= top - 1))) continue;
        const bs = all.slice(0, lastNote + 1), group = new Set<SpacedNode>();
        let k = bs.length - 1, first = 0, end = 0;
        for (; k >= 0; k--) {
            const m = NOTE_NUMBER.exec(bs[k].t), v = m ? Number(m[1]) : 0;
            if (!v || (first && v !== first - 1)) break;
            first = v; end = end || v; group.add(bs[k].n);
        }
        if (!group.size || !all.some((b) => !group.has(b.n) && b.n.type === "paragraph" && clean(textOf(b.n)).length >= 200)) continue;
        if (first <= last || first > last + 4) runs.push(run = new Map());
        run.set(p, group); last = end;
    }
    // A page whose notes Zotero left out breaks the run in two: each part counts.
    return new Map(runs.filter((q) => q.size >= RUN_PAGES).flatMap((q) => [...q]));
}
/** ... on this many pages. */
const RUN_PAGES = 3;
/** This share of the entries read elsewhere are such notes: they are no list (a rest of a note from the page before,
 *  "575 U.S. 320, 327 (2015)); ...", stands among them). */
const NOTES_MOST = 0.8;

/** Does a footnote's text, its mark off, read as a reference: a year or a volume and page? `ocr`:
 *  after the paper's title (an old scan's notes), OCR's "0955)" counts as the year it was (OCR_YEAR). */
function citesWork(body: string, ocr = false): boolean {
    const b = withoutCounts(ocr ? ocrYearFix(body) : body);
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
 *  2026-11-27 review): the cover sheet, the paper's own dateline, "L. C." initials (ref-pointers.ts),
 *  the cap in blocks that never loses what the first rule reads, stamps as furniture. */
function* footnotesIn(s: any, order: Map<any, number>, cut: number, title: string, running: Map<number, Set<SpacedNode>>): WvSteps<Ent[]> {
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
    const inRun = new Set([...running.values()].flatMap((g) => [...g]));
    /** The note's text (the mark kept, OCR's left out), or null. */
    const isNote = (n: any): string | null => {
        const t = clean(textOf(n));
        if (t.length < 15 || (t.length > 500 && !(t.length <= 1500 && citesTwo(t)))) return null;
        // In a run of numbers a note may start in lower case ("2 vgl. Schroeder ...").
        const m = t.match(FOOTNOTE_MARK) || (inRun.has(n) ? t.match(NOTE_NUMBER) : null);
        // A weak mark (WEAK_MARK) is left out of the text, as OCR's is.
        const o = !m ? t.match(WEAK_MARK) || (own ? t.match(OCR_MARK) : null) : null;
        if (!m && !o) return null;
        const body = t.slice((m || o)![0].length);
        if (wvRefListIsFrontMatter(body) || isProse(t) || (own && STAMP.test(t))) return null;
        if (wvRefPointsOnly(body) && !wvRefSaidBefore(body)) return null;
        if (!citesWork(body.replace(NOTES_SAID, " "), own) && !TITLE_DASH_AUTHOR.test(body) && !THESIS_NOTE.test(body)) return null;
        if (!/\p{Lu}[\p{Ll}\p{Lu}'’-]{2,}/u.test(body)) return null;
        return o ? body : t;
    };
    /** Does a note's text, its mark off, read as a note that only adds: isNote's checks and a year, never
     *  the paper's own running head (ownTitle)? */
    const addsNote = (body: string): boolean => {
        if (wvRefListIsFrontMatter(body) || isProse(body) || STAMP.test(body) || ownTitle(body)) return false;
        if (wvRefPointsOnly(body) && !wvRefSaidBefore(body)) return false;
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
        if (wvRefPoints(body)) return null;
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
    // Right after a note read by its mark, on its page: a note whose mark OCR lost to a letter or a quote.
    for (let i = 1; i < ls.length; i++) {
        const n = ls[i].n, b = ls[i - 1].n, t = clean(textOf(n)), m = LETTER_MARK.exec(t) || (own ? null : OCR_MARK.exec(t));
        if (!m || t.length > 300 || markless.has(n) || isNote(n) || pageOf(b) !== pageOf(n) || !(isNote(b) || markless.has(b))) continue;
        const body = t.slice(m[0].length);
        if (addsNote(body) && /(?<!\p{L})(?:vol|pp?)\.\s?\d/iu.test(body)) markless.set(n, { text: body, bare: false });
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
            if (isNote(y.n) || markless.has(y.n) || (LETTER_MARK.test(u) && u.length <= 300)) continue;
            if (own) {
                const [ya, yb] = xSpan(y.n, p);
                if (Math.min(xb, yb) <= Math.max(xa, ya) || OCR_NOTE_START.test(u) || OCR_MARK.test(u) || STAMP.test(u) || (parent.get(y.n) && parent.get(y.n) === parent.get(x.n))) continue;
            }
            foot = false;
        }
        if (!foot && !inRun.has(x.n)) continue;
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
    const works = yield* wvRefWithoutPointers(out);
    if (works.length < out.length) out.splice(0, out.length, ...works);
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
        || !!running.get(e.page)?.has((e.blocks || [])[0])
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
    let cur: Ent = { ...e, skip };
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
        out.push(Object.assign({}, cur, { text: head }));
        cur = { text: cur.text.slice(at).trim(), rects: boxAt(cur, at), at: e.at, end: e.end, blocks: e.blocks, skip: startOf(cur, at) };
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
