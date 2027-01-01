// Which item of the user's libraries a reference names -- offline, from what
// the libraries hold (refs.ts, "references in your library"; plan
// work/refs-feature-plan-2026-11-18.md). Pure: no Zotero, no DOM, so the
// suite drives it with a fixture (test/refs-match.spec.js).
//
// The method is Reference Checker's (zotero-reference-checker 1.3.3 by
// najibprog, MIT -- content/refcheck.js `_buildIndex`, `compact`, `cleanDOI`,
// `matchText`; notice in THIRD-PARTY-NOTICES.md): an exact DOI (the item's
// DOI field, an Extra `DOI:` line, its URL), then the longest library title
// contained in the reference's compacted text, a short title (under 25
// characters) only with the first author's surname there too. Weavero's own
// additions:
//   - the containment scan goes through an index of title heads instead of
//     every item (one map lookup per position of the reference);
//   - a volume + first-page key with the first author's surname in the
//     entry's first characters, for entries that carry no title (APS style);
//   - a place alone, no title: journal, volume, first page and year all the item's (wvPlaceAlone);
//   - an approximate title (at most 10% of its characters wrong, Sellers'
//     edit distance) only when the first author and the year agree (the idea and the 10% from zotero#5191, Martynas Bagdonas);
//   - a self-match guard: never the citing paper, nor any item that shares
//     its DOI or its exact title, in any library (Reference Checker marked
//     "See Supplemental Material [own DOI]" as the paper itself);
//   - since 1.3.0-refkeys.1 (2026-11-24) an arXiv identifier right after the
//     exact DOI (wvRefArxivIds, the item's from its DOI, Archive ID, URL or
//     Extra), and an `ambiguous` answer: several DIFFERENT works the winning
//     step finds with the same evidence (idea from Changed Reference Linker,
//     gesongping, MIT -- reference-linker.js: two candidates within 0.06 of
//     the best score are ambiguous; re-implemented on this matcher's own
//     steps and evidence, see AMBIG_MAX).
// A match names every COPY of the work (the same DOI, or the same title by
// the same first author; since refkeys.1 the same arXiv identifier on two
// preprint records) the caller may choose from.

import { wvJournalAbbreviates, wvJournalNamed, wvJournalWords, wvPlaceAlone, wvRefOtherWork, wvSecondDoi, wvYearNoVolume } from "./ref-other-work";
import { wvSwOther, wvSwPart, wvSwTwoScripts } from "./same-work";
import { wvTitleNotice } from "./title-differs";

/** One regular item, as the index takes it. */
export interface WvRefItem {
    id: number;
    lib: number;
    title: string;
    DOI?: string;
    url?: string;
    extra?: string;
    /** The first creator's last name (or single name), as written. */
    first?: string;
    date?: string;
    /** The Original Date field, where the item's type has one (a book; 1.3.0-refyear.2). */
    originalDate?: string;
    volume?: string;
    pages?: string;
    /** A PDF (or EPUB) under it the reader opens. */
    pdf?: boolean;
    /** Zotero's item type name ("preprint", "journalArticle"), when known. */
    itemType?: string;
    /** The Archive ID field (Zotero's `archiveID`, a preprint's: "arXiv:2101.12345"). */
    archiveID?: string;
    /** The Publication field and its base-mapped kin (`publicationTitle`: a journal, a
     *  proceedings' or a book's title), and the Journal Abbr field (1.4.0-tworefs). */
    publicationTitle?: string;
    journalAbbreviation?: string;
    /** The Issue field (1.4.0-tworefs). */
    issue?: string;
    /** Its PubMed numbers (lib/pmid.ts, read by refs.ts _wvRefsRead). */
    pmids?: string[];
}

interface WvRefRec {
    id: number;
    lib: number;
    title: string;
    ct: string;
    dois: string[];
    cdois: string[];
    first: string;
    /** Other compact forms of the first author's surname an entry may
     *  print (1.2.1-refsacc.1): without a leading particle ("de Gans" ->
     *  gans), without a trailing initial the library keeps in the name
     *  ("Dussan V." -> dussan). */
    forms: string[];
    year: string;
    /** The original date's year, when it differs from `year` (1.3.0-refyear.2): a reprint
     *  or a translation an entry cites by the year of the original. */
    oyear: string;
    /** `year` and `oyear` as numbers, those the item has: the years an entry may cite it by. */
    years: number[];
    /** Volume + first-page keys: the fields', and one the DOI spells out
     *  (Physical Review "...physrevlett.105.168101", IOP / EPL
     *  ".../71/3/036601") when the fields lack it (1.2.1-refsacc.1). */
    vps: string[];
    pdf: boolean;
    /** Other forms of the title an entry may print (1.2.1-refs.8), compact:
     *  without a leading roman numeral ("VI. On the capillary phenomena of
     *  jets"), without the subtitle ("An Introduction to Interfaces and
     *  Colloids: The Bridge to Nanoscience"). */
    alts: string[];
    /** When the item entered the index (its place in `byYear`'s order). */
    ord: number;
    /** The title's length for the short-title rule (1.2.1-citd.1): a CJK, kana or
     *  Hangul character counts two (titleWeight). */
    cw: number;
    /** Its arXiv identifiers (arxivIdsOf), canonical: "2101.12345", "hep-th/9901001". */
    axs: string[];
    /** How it stands for an arXiv identifier it carries (1.3.0-refkeys.1): 0 a
     *  preprint (its item type), 1 no DOI other than an arXiv one, 2 another DOI
     *  -- a journal version, which Zotero's arXiv translator gives the preprint's
     *  link and an Extra "arXiv:" line. */
    pre: number;
    /** Zotero's item type name, "" when not known. */
    type: string;
    /** The volume and the first page, compact ("" when the item has none), the issue as
     *  the numbers it spans (issueSpan; null when it has none or not a number), and the
     *  journal's names, compact, of JOURNAL_MIN characters or more (its Publication and its
     *  Journal Abbr): what tells apart two works a step found with the same evidence
     *  (tieBreak, 1.4.0-tworefs). */
    vol: string;
    page: string;
    /** The last page, a number after the first ("363-382", "363-82"); 0 when there is none. */
    last: number;
    iss: [number, number] | null;
    jns: string[];
    /** The same two names as written, for a note that abbreviates one (journalAlone). */
    jraw: string[];
    /** The title without its last bracket, compact ("Higher Rain Theory (WET-170)"); "" for none, a part's or an edition's. */
    cb: string;
    /** The web address, compact and without its scheme; "" for none, a home page, a DOI's. */
    ua: string;
    /** Its PubMed numbers. */
    pms: string[];
}

/** A journal name shorter than this (compact) is never looked for in an entry: "Small",
 *  "Cell" and "Nature" are words a title holds. */
const JOURNAL_MIN = 7;

/** The numbers an issue field spans: "14-17" [14, 17], "5/6" [5, 6], "05" [5, 5]; null for
 *  none or a name ("Suppl.", "S1"): no evidence. An entry prints the first number of a range
 *  (tieBreak), so a range compared whole ("1417") counted against the right item (review of
 *  tworefs, 2026-12-17, finding 2b). */
function issueSpan(v: unknown): [number, number] | null {
    const m = (typeof v === "string" || typeof v === "number" ? String(v) : "").trim().match(/^(?:no\.?\s*)?(\d{1,4})(?:\s*[-–/]\s*(\d{1,4}))?$/i);
    if (!m) return null;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    return b >= a ? [a, b] : [a, a];
}

/** Are two DOIs the same one cut short? An entry's DOI broken at a line end ("10.1017/jfm.2016."
 *  then "123" on the next line) is cleaned to a prefix of the item's: no evidence either way
 *  (review of tworefs, 2026-12-17, finding 2c). */
function doiCut(a: string, b: string): boolean {
    return a !== b && (a.startsWith(b) || b.startsWith(a));
}

/** Does `j` (a journal name, compact) stand in the entry's words `ws` as whole words, outside
 *  the words `skip` marks (the title the step found)? A name of ONE word ("Science", "Polymer")
 *  only where a journal stands, followed by a number (its volume): alone it is a word of a
 *  title or a publisher's name ("Elsevier Science"). Never inside a link or a DOI: the caller
 *  hands the words without them (review of tworefs, 2026-12-17, finding 2a: "science" in a
 *  sciencedirect.com link gave a point to the item in Science). */
function journalIn(ws: ReadonlyArray<string>, skip: ReadonlyArray<boolean>, j: string): boolean {
    for (let i = 0; i < ws.length; i++) {
        if (skip[i] || !j.startsWith(ws[i])) continue;
        let s = "", k = i;
        while (k < ws.length && !skip[k] && s.length < j.length) s += ws[k++];
        if (s !== j) continue;
        if (k - i > 1 || /^\d/.test(ws[k] || "")) return true;
    }
    return false;
}

/** A character of a script written without spaces between words, or by syllable
 *  blocks: Han, kana, Hangul. */
const CJK_RX = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** A compact title's length, a CJK / kana / Hangul character counted two (1.2.1-citd.1):
 *  such a character holds what two letters or more do, and a 16-character Japanese
 *  title ("健康と場所近隣環境と健康格差研究") is no short title. */
function titleWeight(ct: string): number {
    let n = 0;
    for (const ch of ct) n += CJK_RX.test(ch) ? 2 : 1;
    return n;
}

/** The script a name is written in, as far as telling names apart goes. */
function scriptOf(s: string): string {
    if (CJK_RX.test(s)) return "cjk";
    if (/\p{Script=Cyrillic}/u.test(s)) return "cyrillic";
    if (/\p{Script=Greek}/u.test(s)) return "greek";
    if (/\p{Script=Latin}/u.test(s)) return "latin";
    return "";
}

export interface WvRefIndex {
    items: Map<number, WvRefRec>;
    byDOI: Map<string, Set<number>>;
    byTitle: Map<string, Set<number>>;
    /** The first HEAD characters of a compact title or DOI -> ids. */
    byHead: Map<string, Set<number>>;
    byVolPage: Map<string, Set<number>>;
    byYear: Map<string, Set<number>>;
    /** The first HEAD characters of an item's other title forms -> ids. */
    byAltHead: Map<string, Set<number>>;
    /** A year -> the items of that year with a title of 5 to 9 letters and
     *  digits ("Fast R-CNN"). */
    byShortYear: Map<string, Set<number>>;
    /** "year|surname form" -> the items of that year whose first author has that
     *  form (nameForms), when the approximate-title step can ask for them (a first
     *  author, a title of MIN_APPROX, no series part): that step's candidates. */
    byYearForm: Map<string, Set<number>>;
    /** A year -> those items whose first author has a form in another script
     *  (looked for inside the entry's words, not as one of them). */
    byYearOther: Map<string, Set<number>>;
    /** An arXiv identifier (canonical) -> the items that carry it (1.3.0-refkeys.1). */
    byArxiv: Map<string, Set<number>>;
    /** A PubMed number -> the items that say it. For a researcher's publications alone (people.ts _wvPeopleWorksInLib): no
     *  reference is matched by it. */
    byPmid: Map<string, Set<number>>;
    /** Bumped on every change: a cache of results keys on it. */
    seq: number;
}

/** What never counts as a match: the citing paper itself. */
export interface WvRefSelf {
    ids?: number[];
    dois?: string[];
    /** Compact titles. */
    cts?: string[];
    /** Its arXiv identifiers (1.3.0-refkeys.1). */
    axs?: string[];
    /** Its year, when known (1.4.0-xloop, R39: wvRefMatch's future-year guard). */
    year?: number;
}

export type WvRefHow = "doi" | "arxiv" | "title" | "volpage" | "approx";

export interface WvRefMatch {
    /** Every copy of the work, the matched item first. */
    ids: number[];
    how: WvRefHow;
    /** Since 1.3.0-refkeys.1: when the winning step found several DIFFERENT works
     *  with the same evidence, one item of each (the matched one first, at most
     *  AMBIG_MAX); absent otherwise. `ids` stays the first work's copies. */
    ambiguous?: number[];
    /** The entry cites a chapter: `ids` are the BOOK it is in, the chapter being in no library
     *  (1.4.0-refslearn147). The reference's mark says so; a list of works counts the chapter by
     *  its own text, never as the book. */
    book?: true;
}

/** The most works an ambiguous answer names (1.3.0-refkeys.1): the tooltip
 *  that lists them stays a few lines. */
const AMBIG_MAX = 5;
/** Two candidates of the approximate-title step (4) tie when their shares of
 *  wrong characters differ by this much at most (1.3.0-refkeys.1, 2026-11-24):
 *  a fifth of the step's own tolerance (APPROX_ERR 0.1), one character in fifty
 *  -- a line break's hyphen or one OCR slip on a title of ordinary length, which
 *  the entry's text cannot hold against either. Changed Reference Linker's 0.06
 *  is on a 0-1 similarity whose accepted band is wider; here it would be 60 %
 *  of the band. The other steps' evidence is in whole points (wvRefMatch
 *  yearEv / firstEv): equal is a tie. */
const APPROX_TIE = 0.02;

const HEAD = 8;
/** Titles shorter than this (compact) are never looked for. */
const MIN_TITLE = 10;
/** A chapter's title this long (compact: "Preface") is read when it stands before its book's. */
const MIN_PART_TITLE = 7;
/** A shorter title needs the first author too (Reference Checker's 25). */
const SHORT_TITLE = 25;
/** A title an entry stops inside of is taken from this many compact
 *  characters on (1.2.1-refsacc.1; step 2c). */
const CUT_TITLE = 24;
/** An approximate title is tried from this length (compact) on. */
const MIN_APPROX = 15;
/** The share of a title's characters that may be wrong in an approximate match. */
const APPROX_ERR = 0.1;
/** The first author's surname is looked for in this many characters of the entry. */
const LEAD = 100;

/** A DOI: since 1.2.1-refsacc.1 with a SICI's "<...>" part kept ("10.1175/
 *  1520-0493(1999)127<1374:CODAUA>2.0.CO;2"): cut at "<", every article of a
 *  journal's volume had one DOI, and the r4 books' "van Leeuwen 1999,
 *  Monthly Weather Review 127, 1374" took Anderson's article of that volume. */
const DOI_BODY = "10\\.\\d{4,9}\\/(?:[^\\s\"<>]|<[^\\s\"<>]{1,40}>)+";
/** The same, for ref-web.ts's Open in Browser (refs-read-4: its own copy cut at "<"). */
export const WV_REF_DOI_BODY = DOI_BODY;
const DOI_RX = new RegExp("\\b" + DOI_BODY, "gi");
/** The first DOI of a string (wvRefCleanDOI): one object, not one per call -- the index
 *  build cleans three fields of every item. Not global: `match` keeps no state on it. */
const DOI_ONE_RX = new RegExp(DOI_BODY, "i");
/** What goes on past a DOI's end in an entry (wvRefMatch step 2, refs-read-1): a letter
 *  or digit, or DOI punctuation and one ("stw123" in "stw1234", "_2" in "_28", ".8"). */
const DOI_GOES_ON = /^(?:[\p{L}\p{N}]|[-._/:;(<+][\p{L}\p{N}])/u;
/** A publisher link's page after the DOI ("doi/10.1002/x.1/full"): the DOI ends there. */
const DOI_LINK_PAGE = /^\/(?:full|abs|abstract|pdf|epdf|pdfdirect|fulltext|meta|summary|html|epub)(?![\p{L}\p{N}])/iu;
/** A volume (or issue) and a page glued after the DOI ("...AtomizSpr.2015013352(26):983-1007",
 *  refs1 P3, 2026-12-19): the DOI ends there. Not a SICI's "(199601)39:7<...>" or
 *  "(1999)127<1374...": those hold more digits, or no ":" right after the ")". */
const DOI_THEN_VOL_PAGE = /^\(\d{1,4}\)\s*:\s*\d/;

/** Letters and digits only, lower case, accents dropped, ligatures split
 *  (Reference Checker's `compact`); since 1.2.1-refs.8 the dotless ı as i:
 *  AIP's PDFs set an accented i as ı and a loose accent ("Rodrıǵuez",
 *  "Martıńez"), and NFKD keeps ı a letter of its own. */
export function wvRefCompact(s: any): string {
    const t = String(s || "");
    // Plain letters, digits and signs only: nothing below but the case and the signs applies. Asked for every word of
    // every entry, it was the longest part of matching a list (refslearn147, 2026-12-26).
    if (!/[^ -~]/.test(t)) return t.toLowerCase().replace(/[^a-z0-9]+/g, "");
    return t
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/\u0131/g, "i")
        .toLowerCase()
        // Since 1.2.1-citd.1 the letters NFKD keeps whole, as lists in other languages write
        // them: "Strasse" for Stra\u00dfe, "Sorensen" for S\u00f8rensen, "Lukasz" for \u0141ukasz.
        .replace(/[\u00df\u00e6\u0153\u00f8\u0142\u0111\u00fe\u00f0]/g, (c) => COMPACT_LETTERS[c])
        .replace(/[^\p{L}\p{N}]+/gu, "");
}

const COMPACT_LETTERS: { [k: string]: string } = { "\u00df": "ss", "\u00e6": "ae", "\u0153": "oe", "\u00f8": "o", "\u0142": "l", "\u0111": "d", "\u00fe": "th", "\u00f0": "d" };

/** Cyrillic letters in Latin ones, three ways lists write a Russian name (1.2.1-citd.1):
 *  BGN-like ("\u0417\u0430\u0445\u0430\u0440\u043e\u0432" -> zakharov, "\u0424\u0440\u0435\u0439\u043a\u0430" -> freyka), scholarly (zaharov, freika) and
 *  with j (frejka); \u044c and \u044a dropped. */
const TRANSLIT: Array<{ [k: string]: string }> = [
    { \u0439: "y", \u0445: "kh", \u0446: "ts", \u044e: "yu", \u044f: "ya", \u0449: "shch" },
    { \u0439: "i", \u0445: "h", \u0446: "c", \u044e: "iu", \u044f: "ia", \u0449: "sch" },
    { \u0439: "j", \u0445: "kh", \u0446: "c", \u044e: "ju", \u044f: "ja", \u0449: "shch" },
];
const TRANSLIT_BASE: { [k: string]: string } = { \u0430: "a", \u0431: "b", \u0432: "v", \u0433: "g", \u0434: "d", \u0435: "e", \u0451: "e", \u0436: "zh", \u0437: "z", \u0438: "i", \u043a: "k", \u043b: "l", \u043c: "m",
    \u043d: "n", \u043e: "o", \u043f: "p", \u0440: "r", \u0441: "s", \u0442: "t", \u0443: "u", \u0444: "f", \u0447: "ch", \u0448: "sh", \u044a: "", \u044b: "y", \u044c: "", \u044d: "e", \u0456: "i", \u0457: "yi", \u0454: "ye", \u0491: "g" };

/** A compact Cyrillic name's Latin forms (TRANSLIT), without repeats. */
function translit(c: string): string[] {
    const out: string[] = [];
    for (const v of TRANSLIT) {
        let s = "";
        for (const ch of c) s += v[ch] !== undefined ? v[ch] : TRANSLIT_BASE[ch] !== undefined ? TRANSLIT_BASE[ch] : ch;
        if (/^[a-z]+$/.test(s) && out.indexOf(s) < 0) out.push(s);
    }
    return out;
}

/** A title that is one numbered part of a series: "Statistical theory of
 *  turbulence-II", "Transient cavities near boundaries. Part 1. Rigid
 *  boundary". Its siblings differ from it by a numeral alone, so it is never
 *  taken approximately (1.2.1-refs.8: r3's NACA scan cites Taylor's part
 *  "lII" -- III, OCR'd -- which the approximate rule took for part II). */
function isSeriesPart(title: string): boolean {
    return /\bpart\s*(?:\d+|[ivx]+)\b/i.test(title) || /[\s.,:;–—-](?:[IVX]{1,5}|\d{1,2})\s*\.?\s*$/.test(title);
}

/** After a title found inside an entry: another part's numeral ("... of
 *  Turbulence lII- Distribution ...", "... Part 3. ..."), OCR's l for I
 *  included. */
const SERIES_AFTER = /^\s*[-–—,.:]?\s*(?:[Pp]art\s*(?:\d+|[IVXivx]+)\b|[IVXl]{1,5}(?=[\s.,:;–—-]|$)|\d{1,2}(?=[\s.,:;–—-]|$))/;

/** What comes before a container's title in an entry (wvRefMatch step 2): "In" and its
 *  forms opening a part of the entry (after a stop, a comma, a bracket), then the editors
 *  and their mark ("(eds.)", "editors", "(Hrsg.)", "(dir.)", "(Org.)", "a cura di"), or the
 *  title right away; a quote before the title allowed. The mark written out in Portuguese, Spanish, French or
 *  German ("editores", "organizadores"), or none after names in capitals, as Brazil's lists print them: "In: COHEN,
 *  C. I.; TIMIMI, S. Liberatory ..." (cause 67, refslearn147, 2026-12-26) -- only names between, never a journal. */
const CONTAINER_BEFORE = /(?:^|[.,;:)\]»”"]\s*)(?:In|in|IN|Dans|dans|En|en|Im|im|В|в)\s*:?\s+(?:.{0,140}?(?:\((?:[Ee]ds?|[Ee]ditors?|[Hh]rsg|[Dd]ir|[Cc]oord|[Oo]rgs?|[Rr]ed|ред)\.?\)|\b[Ee]ds?\.|\b[Ee]ditors?\b|(?<!\p{L})(?:[Ee]ditor(?:as?|es)|[Oo]rganizador(?:as?|es)?|[Cc]oord[ei]nador(?:as?|es)?|[Cc]ompilador(?:as?|es)?|[ÉéEe]diteurs?|[Hh]erausgeber(?:in|innen)?)(?!\p{L})|\b[Ee]dited by\b|\ba cura di\b|\b[Hh]rsg\.\s*v\.)[^\p{L}\d]{0,4}|(?<=:\s+)(?:\p{Lu}[\p{Lu}'’-]+(?:\s\p{Lu}[\p{Lu}'’-]+){0,3},\s(?:(?:\p{Lu}\.|\p{Lu}\p{Ll}+|d[aeo]s?)[\s-]?){0,5}(?:\p{Lu}\.|(?:\p{Lu}\p{Ll}+|d[aeo]s?)[.;])[;,]?\s*){1,6}(?:et al\.\s*)?)?[«"“„‘']?\s*$/u;

/** A colon after a title that leads into the series or office that issued it, not into a
 *  subtitle (1.4.0-xloop, R37): "The motions of underground waters: U. S. Geol. Survey
 *  Water-Supply Paper 67, 1902" (the r4 old papers), "...: U.S. Geol. Survey Bull. 936-1"
 *  (the r5 set's USGS list) -- the abbreviations before it as old scans' OCR spells them
 *  ("TT. S.", "U. 8."), then a survey, a department, a bulletin, a report, a memoir, a
 *  circular, a professional or water-supply paper, a technical note. Asked only for an item
 *  with no creator (wvRefMatch judge): such records are what a library holds of these
 *  series, and nothing else tells the title found inside the entry from a longer one. */
const VENUE_AFTER_COLON = /^[”"’'»]?\s*:\s*(?:[\p{Lu}\d][\p{L}\d]{0,3}[.,;]?\s*){0,4}(?:Geol(?:ogical)?\b|Surv(?:ey)?\b|Dep(?:artmen)?t\b|Bull(?:etin)?\b|Rep(?:or)?t\b|Rep\.|Mem(?:oir)?\b|Circ(?:ular)?\b|Prof(?:essional|\.)\s+Paper\b|Water-?\s?[Ss]upply\b|Tech(?:nical|\.)\s*(?:Note|Rep|Memo))/u;

/** The pages of the citing work an entry ends with (back-references: biblatex's "(p. 115,
 *  184)", "(cit. on pp. 3, 5)", amsalpha's "↑249, 255"). */
const BACKREF_RX = /(?:\(\s*(?:cit(?:ed|\.)?\s+on\s+)?pp?\.?\s*\d{1,5}(?:\s*[,–-]\s*\d{1,5})*\s*\)|↑\s*\d{1,5}(?:\s*,\s*\d{1,5})*)\s*\.?\s*$/u;

/** An entry that names an earlier version of a paper -- submitted, a preprint, in press
 *  (1.3.0-refyear.1): its year may be the version's, years before the journal's. */
const EARLIER_VERSION_RX = /\b(?:submitted|preprint|arxiv|in press|to appear|accepted for publication|under review|forthcoming)\b/i;

/** The DOI that `s` keeps as an address writes it, its "/" as "%2F" ("10.1017%2Fjfm.2014.1"), its escapes undone; "" when
 *  none. One that has its "/" is not read here: its "%" may be its own. */
export function wvDoiEscaped(s: string): string {
    const m = /\b10\.\d{4,9}%2f[^\s"<>&?#]+/i.exec(s);
    return m ? m[0].replace(/(?:%[0-7][0-9a-f])+/gi, (x) => decodeURIComponent(x)) : "";
}

/** `s` with each DOI that is written so ("https://doi.org/10.1017%2Fjfm.2014.1") as the DOI it is. */
export const wvDoiSlashed = (s: string): string => (/%2f/i.test(s) ? s.replace(/\b10\.\d{4,9}%2f[^\s"<>&?#]+/gi, wvDoiEscaped) : s);

/** The first DOI in `s`, lower case, trailing punctuation off; "" when none
 *  (Reference Checker's `cleanDOI`). A closing ")" or ">" goes only when the DOI
 *  holds more of them than of their openers (refs-read-4, code review 2026-12-02):
 *  ASCE's "10.1061/(ASCE)0733-9429(2001)127:2(105)" ends with its own ")", and
 *  doi.org knows no "...127:2(105". */
export function wvRefCleanDOI(s: any): string {
    if (!s) return "";
    const m = String(s).match(DOI_ONE_RX) || wvDoiEscaped(String(s)).match(DOI_ONE_RX);
    if (!m) return "";
    const d = m[0];
    // The closers more than their openers, counted once: 50,000 ")" took over 20 s counted again at each.
    let round = 0, angle = 0, end = d.length;
    for (const ch of d) { if (ch === ")") round++; else if (ch === "(") round--; else if (ch === ">") angle++; else if (ch === "<") angle--; }
    for (; end > 0; end--) {
        const last = d[end - 1];
        if (last === ")") { if (round-- <= 0) break; }
        else if (last === ">") { if (angle-- <= 0) break; }
        else if (!".,;:]}".includes(last)) break;
    }
    return d.slice(0, end).toLowerCase();
}

/** Every DOI written in `s`, cleaned, without repeats. */
export function wvRefDOIs(s: any): string[] {
    const out: string[] = [];
    for (const m of String(s || "").matchAll(DOI_RX)) {
        const d = wvRefCleanDOI(m[0]);
        if (d && out.indexOf(d) < 0) out.push(d);
    }
    return out;
}

// ---- arXiv identifiers (1.3.0-refkeys.1, 2026-11-24) ---------------------------------
// The scheme as arXiv documents it (info.arxiv.org/help/arxiv_identifier.html and
// arxiv_identifier_for_services.html, read 2026-11-24): from 0704 "YYMM.NNNN", 4
// digits up to 1412 and 5 from 1501; before it "archive/YYMMNNN" (9107 to 0703), an
// old one's ".SC" subject class optional and not part of it ("math.CA/0611800v2" is
// "arXiv:math/0611800v2"); "vN" names a version, the identifier without it the work.
// Kept canonical: lower case, the version and the subject class off.

/** The old scheme's archives, a longer name before one it starts with. arXiv's pages
 *  name astro-ph, cond-mat, gr-qc, hep-ex/lat/ph/th, math-ph, quant-ph, physics,
 *  nlin, math, q-bio, cs, chao-dyn, alg-geom; the others are archives it folded into
 *  those (from memory: a name missing here loses an identifier, never makes one). */
const AX_ARCHIVES = "astro-ph|cond-mat|gr-qc|hep-ex|hep-lat|hep-ph|hep-th|math-ph|nucl-ex|nucl-th|quant-ph|physics|nlin|math|q-bio|cs"
    + "|acc-phys|adap-org|alg-geom|ao-sci|atom-ph|bayes-an|chao-dyn|chem-ph|cmp-lg|comp-gas|dg-ga|funct-an|mtrl-th|patt-sol|plasm-ph|q-alg|solv-int|supr-con";
const AX_OLD = "(?:" + AX_ARCHIVES + ")(?:\\.[a-z]{2})?\\/\\d{7}";
/** After "arXiv", one space allowed after the period: a line break in a PDF's text ("arXiv:2101. 12345"). */
const AX_NEW_SP = "\\d{4}\\.\\s?\\d{4,5}";
const AX_NEW = "\\d{4}\\.\\d{4,5}";
/** Where an entry writes one: after "arXiv" (":", a space, the DOI's "10.48550/arXiv.",
 *  "arXiv preprint arXiv:", "arXiv ID:"), in an arxiv.org link (abs, pdf, ps, src,
 *  format), and an old-scheme one alone -- its archive's name says what it is, unless
 *  it is a piece of a path or a word. A new-scheme number alone ("2101.12345") is no
 *  identifier: a page, an article number, a decimal. */
const AX_RX = new RegExp("\\barxiv(?:\\s*(?:preprint|e-?prints?|id))?\\s*[:.]?\\s*(?:arxiv\\s*[:.]?\\s*)?(" + AX_NEW_SP + "|" + AX_OLD + ")(?:v\\d+)?(?!\\d)"
    + "|\\barxiv\\.org\\/(?:abs|pdf|ps|src|format)\\/(" + AX_NEW + "|" + AX_OLD + ")(?:v\\d+)?(?!\\d)"
    + "|(?<![\\w.\\/-])(" + AX_OLD + ")(?:v\\d+)?(?!\\d)", "gi");
/** What every form has: "arxiv" or an old identifier's "/" and seven digits. */
const AX_HINT = /arxiv|\/\d{7}/i;
/** The DOI arXiv gives a paper (DataCite), cleaned as wvRefCleanDOI cleans one. */
const AX_DOI = "10.48550/arxiv.";

/** An identifier as written (the version off), canonical, or "" when it is none: a month
 *  1-12, a new one from 0704 with its digits (4 to 1412, 5 from 1501), an old one of
 *  9107 to 0703. */
function axNorm(id: string): string {
    const s = String(id || "").toLowerCase().replace(/\s+/g, "");
    let m = /^(\d{2})(\d{2})\.(\d{4,5})$/.exec(s);
    if (m) {
        const mm = Number(m[2]), yymm = Number(m[1]) * 100 + mm;
        if (mm < 1 || mm > 12 || yymm < 704) return "";
        return m[3].length === (yymm <= 1412 ? 4 : 5) ? s : "";
    }
    m = /^([a-z-]+)(?:\.[a-z]{2})?\/((\d{2})(\d{2})\d{3})$/.exec(s);
    if (m) {
        const yy = Number(m[3]), mm = Number(m[4]);
        const ym = (yy >= 91 ? 1900 + yy : 2000 + yy) * 100 + mm;
        if (mm < 1 || mm > 12 || ym < 199107 || ym > 200703) return "";
        return m[1] + "/" + m[2];
    }
    return "";
}

/** The arXiv identifiers written in `s` (AX_RX), canonical, without repeats. */
export function wvRefArxivIds(s: any): string[] {
    const t = String(s || "");
    if (!AX_HINT.test(t)) return [];
    const out: string[] = [];
    for (const m of t.matchAll(AX_RX)) {
        const id = axNorm(m[1] || m[2] || m[3] || "");
        if (id && out.indexOf(id) < 0) out.push(id);
    }
    return out;
}

/** An item's arXiv identifiers: its DOIs' (10.48550/arXiv.<id>), its Archive ID's
 *  ("arXiv:<id>", Zotero's arXiv translator on a preprint), its URL's (arxiv.org/abs|pdf/
 *  <id>), and those of its Extra lines that start with "arXiv" ("arXiv:<id> [cat]" of the
 *  translator, "arXiv: <id>" of the Mendeley import, chrome/content/zotero/import/
 *  mendeley/mendeleyImport.mjs _addExtraField). */
function arxivIdsOf(it: WvRefItem, dois: string[]): string[] {
    const out: string[] = [];
    const put = (a: string) => { if (a && out.indexOf(a) < 0) out.push(a); };
    for (const d of dois) if (d.startsWith(AX_DOI)) put(axNorm(d.slice(AX_DOI.length).replace(/v\d+$/, "")));
    if (it.archiveID) for (const a of wvRefArxivIds(it.archiveID)) put(a);
    if (it.url && /arxiv\.org/i.test(it.url)) for (const a of wvRefArxivIds(it.url)) put(a);
    const ex = String(it.extra || "");
    if (/arxiv/i.test(ex)) for (const l of ex.split(/\r?\n/)) if (/^\s*arxiv\b/i.test(l)) for (const a of wvRefArxivIds(l)) put(a);
    return out;
}

/** The years written in `s` (1600-2099), a letter after one allowed ("2018a");
 *  since 1.2.1-citd.1 also a year as an old scan's OCR spells it (ocrYearsRead).
 *  Since 1.4.0-xloop (R37) never the digits of an arXiv identifier, as the DOI step
 *  already reads none (wvRefMatch plainOf): "1811" of "arxiv.org/abs/1811.02692" or
 *  "arXiv:1811.02692" is its month, not a year -- the r5 set's Buneci entry read
 *  ["1811"] against the item's 2018 and the title step refused it. */
export function wvRefYears(s: any): string[] {
    const t = String(s || "");
    // The matcher asks it several times per entry: the last answers kept.
    if (t === yearsMemo[0]) return yearsMemo[1].slice();
    const out: string[] = [];
    // Its blanks in a row are made one first: on long runs of them ACCESSED_RX took seconds.
    let u = ACCESS_WORD.test(t) ? t.replace(/\s{2,}/g, (b) => (b.includes("\n") ? "\n" : " ")).replace(ACCESSED_RX, " ") : t;
    if (AX_HINT.test(u)) u = u.replace(AX_RX, " ");
    for (const m of ocrYearsRead(u).matchAll(/(?<!\d)(1[6-9]\d\d|20\d\d)(?!\d)/g)) if (out.indexOf(m[1]) < 0) out.push(m[1]);
    yearsMemo[0] = t; yearsMemo[1] = out;
    return out.slice();
}

const yearsMemo: [string | null, string[]] = [null, []];
/** A word ACCESSED_RX starts with: only then is it run. */
const ACCESS_WORD = /access|retriev|viewed|cited|consult|zugegr|abgeruf|aufgeruf|acess|accedid|visitad|обращ|閲覧|参照|검색/i;

/** When a web page was read, which is no year of the work (1.2.1-citd.1; the r5 set's
 *  "（accessed 2018-02-15）" after a 2014 statement): "accessed", "retrieved", "cited", and
 *  the other languages' words for it, then a date. */
const ACCESSED_RX = /[([（]?\s*(?<!\p{L})(?:last\s+)?(?:accessed|retrieved|viewed|cited|consulted|consulté(?:\s+le)?|zugegriffen|abgerufen|aufgerufen|acesso\s+em|acessado\s+em|accedido|consultado|visitado|дата\s+обращения|обращения|閲覧|参照|검색일)(?:\s+(?:on|am|el|en|le))?\s*:?\s*[^()[\]（）\n]{0,32}?(?:1[6-9]|20)\d\d[^()[\]（）\n]{0,16}[)\]）]?/giu;

/** `s` with the years an old scan's OCR misspelt written in digits (1.2.1-citd.1): a word of
 *  four characters, digits and the letters OCR reads for 1 and 0 (I, l, |, O), at least two of
 *  them digits, that reads as a year 1600-2099 -- "I879" (MJT's 1966 Chem. Eng. Sci. scan:
 *  "Lord RAYLEIGH,Proc.R. Sot. I879 29 71."), "l905", "19l4". Letters alone ("IlOl") or another
 *  number ("1O4") stay as they are. */
export function ocrYearsRead(s: string): string {
    // Such a year has a digit beside one of those letters.
    if (!/\d[IlO|]|[IlO|]\d/.test(s)) return s;
    return s.replace(/(?<![\p{L}\p{N}])[0-9IlO|]{4}(?![\p{L}\p{N}])/gu, (w) => {
        if (/^\d{4}$/.test(w) || (w.match(/\d/g) || []).length < 2) return w;
        const y = w.replace(/[Il|]/g, "1").replace(/O/g, "0");
        return /^(?:1[6-9]\d\d|20\d\d)$/.test(y) ? y : w;
    });
}

/** Volume / first-page pairs written in `s`: "96 (12), 124501", "6(7), 993",
 *  "958, A24", "18(4):467-479", "32, 4179"; since 1.2.1-refs.7 also the
 *  styles the 2026-11-20 survey of MJT's library found unread (RSC 13.3 % and
 *  IOP 29.0 % of the in-library references found): "YEAR, VOL, PAGE" (RSC,
 *  ACS, MDPI: "1966, 9, 1153" -- the pairs overlap, so "9|1153" is read
 *  besides "1966|9"), "VOL (YEAR) PAGE" (EPL, Elsevier: "554 (2006) 85") and
 *  "VOL PAGE" after a journal's abbreviation (IOP: "Mech. 554 85-97"). Keys
 *  "volume|page", compact. */
export function wvRefVolPages(s: any): string[] {
    const t = String(s || "");
    if (t !== vpLast.t) vpLast = { t, vp: volPagesOf(t) };
    return vpLast.vp.slice();
}
/** The last text asked for: one entry's steps ask for its volumes and pages up to three times. */
let vpLast: { t: string; vp: string[] } = { t: "", vp: [] };

function volPagesOf(s: string): string[] {
    const out: string[] = [];
    // The American Mathematical Society's "92 (1988), no. 3, 509-526": the issue out, else it was read as the volume
    // (refslearn147).
    const t = String(s || "").replace(/(?<![\d.])(\d{1,4}\s*\(\s*(?:1[6-9]|20)\d\d\s*\))\s*,?\s*[Nn](?:os?|r)\.?\s*\d{1,4}(?:\s*[-–/]\s*\d{1,4})?\s*,\s*(?=(?:pp?\.\s*)?[A-Za-z]?\d)/g, "$1 ");
    const put = (v: string, p: string) => {
        const k = wvRefCompact(v) + "|" + wvRefCompact(p);
        if (out.indexOf(k) < 0) out.push(k);
    };
    // Up to ten digits: PNAS's article numbers, "118, e2103215118" (1.2.1-refs.8). A volume may
    // carry its section's capital ("Phys. Lett. 92A, 271", "Phys. Lett. 64A, 1"), read without it:
    // the record's volume is "92" (xloop 2026-12-13).
    // The volume may follow the journal's abbreviation with no space ("Rep. Prog. Phys.63, 727",
    // "Phys. Rev. Lett.127, 115703": a period after a letter); a period after a digit is a
    // decimal ("8.0, 104") and starts no volume (xloop round 18).
    // A page may be PTEP's article number, a capital inside it ("2019 (8), 083A04"; the Review of
    // Particle Physics, "2022 (2022) 083C01"; xloop round 21).
    // AIP's PDFs of 1995-2005 set the brackets in a font whose text reads "(" as "„" and ")" as
    // "...", so "69(3), 865 (1997)" comes out "69„3..., 865 ~1997!" (refs1 P1, 2026-12-19: Eggers,
    // Rev. Mod. Phys., lost its title match to the refyear rule for want of this pair).
    const rx = /(?<!\d)(?<!(?<!\p{L})\.)(\d{1,4})(?:[A-E](?![\p{L}\d]))?\s*(?:\([^()]{1,12}\)|„[^()„,]{1,8}?(?:\.\.\.|…))?\s*[,:]\s*(?:pp?\.\s*)?(\d{3}[A-Z]\d{2}(?![\d\p{L}])|[A-Za-z]?\d{1,10})(?![\d])/gu;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(t))) {
        put(m[1], m[2]);
        // The next pair may start at this one's page ("1966, 9, 1153").
        rx.lastIndex = m.index + m[0].length - m[2].length;
    }
    for (const y of t.matchAll(/(?<![\d.])(\d{1,4})\s*\(\s*(?:1[6-9]\d\d|20\d\d)\s*\)\s*(?:pp?\.\s*)?(\d{3}[A-Z]\d{2}(?![\d\p{L}])|[A-Za-z]?\d{1,7})(?![\d])/gu)) put(y[1], y[2]);
    // The issue named between them (xloop round 15): "Rev. Math. Phys. 2 no. 3, 251-353", "12, No. 4: 77".
    for (const y of t.matchAll(/(?<![\d.])(\d{1,4})\s*,?\s*(?:no|No|NO|n|N|nr|Nr)\.?\s*\d{1,4}\s*[,:]\s*(?:pp?\.\s*)?([A-Za-z]?\d{1,7})(?![\d])/g)) put(y[1], y[2]);
    // A law report or law review between the volume and the page (1.2.1-citd.1, the r5 set's
    // law papers): "403 U.S. 388", "5 U.S. (1 Cranch) 137", "78 N.Y.U. L. REV. 1309", "28 Yale
    // L.J. 1", "[1911] 1 KB 410", "2018 SCC 30", "102 DLR (4th) 456" -- abbreviations (a capital
    // and a period, or capitals alone), a word before them at most.
    for (const y of t.matchAll(/(?<![\d.\]\p{L}])(\d{1,4})\s+(?:\p{Lu}\p{Ll}{1,8}\s)?(?:(?:\p{Lu}[\p{L}]{0,6}\.|\p{Lu}{2,6})\s?){1,5}(?:\d[a-z]{1,2}\s)?(?:\((?:\d{1,3}\s+\p{Lu}\p{L}+\.?|\d{1,2}(?:st|nd|rd|th))\)\s*)?(\d{1,6})(?![\d])/gu)) put(y[1], y[2]);
    // "YEAR VOL PAGE", the three numbers set apart by spaces alone (1.2.1-citd.1): Chemical
    // Engineering Science and other journals of the 1960s, "Lord RAYLEIGH, Proc. R. Soc. 1879 29
    // 71." (MJT's 1966 scan) -- the year read as OCR may have spelt it ("I879", wvRefYears).
    for (const y of ocrYearsRead(t).matchAll(/(?<![\d.])(?:1[6-9]\d\d|20\d\d)\s+(\d{1,4})\s+([A-Za-z]?\d{1,7})(?![\d.,:]\d)(?=\s*(?:[-–—]|[.,;)]|$))/g)) put(y[1], y[2]);
    for (const y of t.matchAll(/(?<=[\p{L}.]\s)(\d{1,4})\s+([A-Za-z]?\d{1,7})(?![\d.,]\d)(?=\s*(?:[-–—]|[.,;)]|$))/gu)) put(y[1], y[2]);
    // An article number set with a thin space every three digits (1.2.1-
    // refsacc.1; the survey's "Europhys. Lett. 93, 28 008 (2011)", "Soft
    // Matter 7, 11 325 (2011)").
    for (const y of t.matchAll(/(?<![\d.])(\d{1,4})\s*,\s*(\d{1,3})\s(\d{3})(?![\d])/g)) put(y[1], y[2] + y[3]);
    // A volume and a page each named (1.2.1-refsacc.1): "Phys. Rev., Series
    // 2, Vol. 8, p 738, 1916", "vol. 115, no. 2, 2004, pp. 488-496" (NASA,
    // AIAA), "Proceedings of the Royal Society, Vol. XV, p 14" (a roman
    // volume, read as its number too).
    for (const y of t.matchAll(/\bvol(?:ume)?\.?\s*(\d{1,4}|[IVXLC]{1,7})\b[^;]{0,30}?\bpp?\.?\s*([A-Za-z]?\d{1,7})(?![\d])/gi)) {
        put(y[1], y[2]);
        const r = romanValue(y[1]);
        if (r) put(String(r), y[2]);
    }
    // Linguistics' "Linguistic Inquiry 46(2). 187-242", "Journal of French Language Studies 32. 273-300": a word before
    // the volume, which is no year nor a chapter's number, and a range of pages after it (refslearn147).
    // Each of these four is asked only of a text that holds its plainest piece: few do, and a list has 1,300 entries.
    if (/\.\s\d{1,5}\s?[-–—]/.test(t)) for (const y of t.matchAll(/(?<=\p{L}\s)(?<!(?:part|chap(?:ter)?|sect(?:ion)?|book|table|fig(?:ure)?|page|pages|in|of|and|to)\s)(?!(?:1[6-9]|20)\d\d\s?\.)(\d{1,4})\s?(?:\([^()]{1,12}\))?\.\s(\d{1,5})\s?[-–—]\s?\d{1,5}(?![\d.]\d|\d)/giu)) put(y[1], y[2]);
    // German: "Band I, Nr. 4, 1921, S. 252", "Bd. 13, 1933, S. 174" (refslearn147).
    if (/B(?:an)?d/.test(t)) for (const y of t.matchAll(/\b(?:Band|Bd)\.?\s*(\d{1,4}|[IVXLC]{1,7})\b[^;]{0,30}?\b(?:[Ss]\.|Seiten?)\s*(\d{1,7})(?!\d)/g)) put(String(romanValue(y[1]) || y[1]), y[2]);
    // French: "t. VIII (1920), p. 171-181", "tome 12, 1931, p. 44" (refslearn147).
    if (/[Tt](?:ome)?\.?\s*[\dIVXLC]/.test(t) && /p\.\s*\d/.test(t)) for (const y of t.matchAll(/(?<![\p{L}\p{N}])[Tt](?:ome)?\.?\s*(\d{1,4}|[IVXLC]{1,7})(?![\p{L}\p{N}])[^;\p{L}]{0,14}\bpp?\.\s*(\d{1,5})(?!\d)/gu)) put(String(romanValue(y[1]) || y[1]), y[2]);
    // A roman volume, "Vol." left out, before a page that is named: "Pogg. Annalen, CXXVII, p 253", "Phil. Mag.,
    // XXXIV., p. 13" (refslearn147). Two letters at least, a number as one writes it; not a part's or a chapter's.
    if (/[IVXLC]{2}\.?,?\s*[Pp]{1,2}\.?\s*\d/.test(t)) for (const y of t.matchAll(/(?<![\p{L}\p{N}])(?<!(?:part|chap(?:ter|\.)?|sect(?:ion|\.)?|book|appendix|table|fig(?:ure|\.)?)\s+)([IVXLC]{2,8})\.?,?\s*pp?\.?\s*(\d{1,5})(?!\d)/giu)) {
        if (/^C{0,3}(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/.test(y[1])) put(String(romanValue(y[1])), y[2]);
    }
    return out;
}

/** A roman numeral's value ("XV" -> 15, "CXXVII" -> 127), or 0. */
function romanValue(s: string): number {
    if (!/^[IVXLC]+$/i.test(s)) return 0;
    const v: { [k: string]: number } = { i: 1, v: 5, x: 10, l: 50, c: 100 };
    const t = s.toLowerCase();
    let n = 0;
    for (let i = 0; i < t.length; i++) {
        const a = v[t[i]], b = i + 1 < t.length ? v[t[i + 1]] : 0;
        n += a < b ? -a : a;
    }
    return n;
}

/** The first page of a pages field, compact. Physical Review's "(R)" after an
 *  article number ("051901(R)", a Rapid Communication), or any short letter
 *  suffix in parentheses, is not part of the number the entries print
 *  ("Phys. Rev. Fluids 1, 051901(R) (2016)" gives 051901): 1.2.1-refs.6
 *  missed three of MJT's references for it. */
function firstPage(pages: any): string {
    const p = String(pages || "").trim().split(/[-‐-―,;\s]/)[0].replace(/\([A-Za-z]{1,3}\)$/, "");
    return wvRefCompact(p);
}

/** The words of `s`, each compact ("Gañán-Calvo" -> "ganan", "calvo"). */
function wordsOf(s: string): string[] {
    // Combining accents stay in their word ("Castrejón" written o + U+0301).
    return String(s || "").split(/[^\p{L}\p{M}\p{N}]+/u).map(wvRefCompact).filter((w) => w);
}

/** Is a compact surname `first` one of the words `ws`, or several of them
 *  written together ("van der Meer" -> vandermeer, "O'Brien" -> obrien)? Not
 *  inside a longer word: "landau" is not in "Queensland, Australia" (the
 *  1.2.1-refs.6 false mark on MJT's paper 05). A surname in a script written
 *  without spaces (CJK) is looked for inside the words. */
/** One person's other names (compact), as libraries and papers write them:
 *  John William Strutt is Lord Rayleigh ("Rayleigh L. On the capillary
 *  phenomena of jets" for Strutt 1879, r3's paper 23). */
const NAME_FORMS: { [k: string]: string[] } = { strutt: ["rayleigh", "lordrayleigh"], rayleigh: ["strutt"], lordrayleigh: ["strutt", "rayleigh"] };

function nameForms(first: string, more?: string[]): string[] {
    return [first].concat(NAME_FORMS[first] || [], more || []);
}

/** Is `f` written in a script other than Latin, Greek, Cyrillic (hasSurname1's own
 *  test), remembered per name: asked for every candidate item of step 4. */
const OTHER_SCRIPT = new Map<string, boolean>();
function otherScript(f: string): boolean {
    let v = OTHER_SCRIPT.get(f);
    if (v === undefined) {
        v = /[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}]/u.test(f);
        if (OTHER_SCRIPT.size > 50000) OTHER_SCRIPT.clear();
        OTHER_SCRIPT.set(f, v);
    }
    return v;
}

function hasSurname(ws: string[], first: string, more?: string[]): boolean {
    for (const f of nameForms(first, more)) if (hasSurname1(ws, f)) return true;
    return false;
}

/** Is a compact two-letter surname written in `raw` as its two letters with spaces between them
 *  and no letter or digit around them ("W u , M. M." for Wu, an old scan's small capitals)? Not
 *  initials: "L. I." has its periods. */
function spacedPair(raw: string, pair: string): boolean {
    const esc = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(?<![\\p{L}\\p{N}])" + esc(pair[0]) + "\\s+" + esc(pair[1]) + "(?![\\p{L}\\p{N}])", "iu").test(raw);
}

function hasSurname1(ws: string[], first: string): boolean {
    if (!first) return false;
    if (/[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}]/u.test(first)) return ws.some((w) => w.indexOf(first) >= 0);
    for (let i = 0; i < ws.length; i++) {
        let s = "";
        // As many words as the name has: an organisation's can have ten ("Ministry of Rain of the Invented Isles";
        // refslearn147, four words at most until then). The loop ends at the first letter that differs.
        for (let j = i; j < ws.length; j++) {
            s += ws[j];
            if (s === first) return true;
            if (s.length >= first.length || first.indexOf(s) !== 0) break;
        }
    }
    return false;
}

/** The entry's first author, as candidates: the first word of two letters or
 *  more (initials skipped) -- "I. R. Peters, Y. Tagawa" -> peters; "PETERS,
 *  I.R. & TAGAWA, Y." -> peters -- and, when a second such word follows it
 *  after a space alone (a given name written out, "Rowan Zellers"), that one
 *  too; with up to three words joined (a surname of several words). */
function firstAuthorIs(raw: string, first: string, more?: string[]): boolean {
    for (const f of nameForms(first, more)) if (firstAuthorIs1(raw, f)) return true;
    return false;
}

/** Levenshtein distance of `a` and `b`, or `max + 1` once it is more. */
function editDistance(a: string, b: string, max: number): number {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = new Array(b.length + 1);
    let cur = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
        cur[0] = i;
        let low = cur[0];
        const ac = a.charCodeAt(i - 1);
        for (let j = 1; j <= b.length; j++) {
            const sub = prev[j - 1] + (ac === b.charCodeAt(j - 1) ? 0 : 1);
            const v = Math.min(sub, prev[j] + 1, cur[j - 1] + 1);
            cur[j] = v;
            if (v < low) low = v;
        }
        if (low > max) return max + 1;
        const sw = prev; prev = cur; cur = sw;
    }
    return prev[b.length] <= max ? prev[b.length] : max + 1;
}

/** Is the entry's first author `first` give or take what OCR and typing do
 *  to a name (1.2.1-refsacc.1)? The entry's lead name (leadAuthor's
 *  candidates: its first word of two letters or more, alone or joined with
 *  the next ones) within one edit of a surname of 4-7 letters, two of a
 *  longer one: "Barlett" for Bartlett, "Scardiovelli" for Scardovelli,
 *  "]~URRILL" for Burrill, "PIERREHUMBRE.HTT." for Pierrehumbert. A whole
 *  name to a whole name -- never a name found inside other words. */
function firstAuthorNear(raw: string, first: string, more?: string[]): boolean {
    if (firstAuthorIs(raw, first, more)) return true;
    if (!first || first.length < 4) return false;
    const max = first.length >= 8 ? 2 : 1;
    for (const c of leadAuthor(raw).cands) if (c.length >= 3 && editDistance(c, first, max) <= max) return true;
    return lostLetters(raw, first);
}

/** Is the entry's lead surname `first` with one or two letters lost at each space? A font whose
 *  "c" and "ff" map to no text cuts a name into pieces ("Gi ord, S. A." for Gifford, "Iu i, A." for
 *  Iucci, "S hre k, F." for Schreck, "San hez-Palen ia, L." for Sanchez-Palencia; Bloch et al. 2008
 *  and Castro Neto et al. 2009, RMP arXiv; xloop round 14). The pieces, in order, are the whole name
 *  with 1-2 letters between them; the first starts with a capital, the next ones lower-case, up to the
 *  comma. Only where firstAuthorNear is asked: the year and the volume and page agree. */
function lostLetters(raw: string, first: string): boolean {
    const t = String(raw || "").replace(LEAD_OFF, "");
    const m = t.match(/^(\p{Lu}[\p{Ll}'’-]*(?:-\p{Lu}[\p{Ll}'’-]*)?(?: \p{Ll}[\p{Ll}'’-]*(?:-\p{Lu}[\p{Ll}'’-]*)?){1,3})\s?,\s+\p{Lu}/u);
    if (!m) return false;
    const pieces = m[1].split(" ").map((p) => wvRefCompact(p)).filter(Boolean);
    if (pieces.length < 2 || pieces.join("").length < 3) return false;
    // A ligature of three letters is one lost sign: "Pro tt" for Proffitt (refslearn147).
    return new RegExp("^" + pieces.join("(?:.{1,2}|ff[il])") + "$", "u").test(first);
}

/** An entry's label ("[7]", "(7)", "7.", old APS "@7#"), and since 1.2.1-citd.1 the signal a
 *  footnote opens with before its author ("See", "See also", "See, e.g.,", "Cf.", "Compare",
 *  "Vgl.", "Siehe", "Voir", "Véase", "Ver", "Cfr.", "Vide"): the r5 set's law, history and
 *  religion papers cite so ("15. Cf. Ariella Azoulay, The Civil Contract of Photography ..."). */
const LEAD_OFF = /^\s*(?:\[\s*\d{1,4}\s*\]|\(\s*\d{1,4}\s*\)|@\d{1,4}#|\d{1,4}[.)]?)?\s*(?:(?:See(?:\s+also|\s+generally)?|see(?:\s+also|\s+generally)?|Cf\.|cf\.|Compare|Vgl\.|vgl\.|Siehe|Voir(?:\s+aussi)?|Véase(?:\s+también)?|Ver|Cfr\.|Vide|Vid\.)(?:,?\s+e\.\s?g\.)?,?\s+(?=\p{Lu}))?/u;

/** An entry whose author is a collaboration (authorIn): names, "and", "/" and "&" up to
 *  "Collaboration(s)", a roman part number allowed after it, then a comma, period or semicolon
 *  (not a colon: "Smith J. Collaboration: a review" is a title). */
const COLLAB_RX = /^(?:the\s+)?[\p{L}\p{N}][\p{L}\p{N}\s/&+.-]{0,60}?\bcollaborations?(?:\s+collaborations?)?(?:\s+[IVXL]{1,5})?\s*[,.;]/iu;

/** Does the entry open with a surname a font split after its capital ("M Cann, E., 2006" for McCann, its
 *  "c" lost too; "Y an, J.", "U hoa, B.", "W uns h, B.": Castro Neto et al. 2009 RMP arXiv, xloop round 11)?
 *  A lone capital, one space, a word -- never "W. Liwei" or "M, H. K.". The name read from that capital
 *  is then a candidate too, for the whole name ("Y an" is Yan) or a near one with the year and the
 *  volume and page agreeing ("M Cann"; firstAuthorNear). */
function splitCapital(t: string, toks: Array<{ w: string; start: number; end: number }>): boolean {
    return toks.length > 1 && toks[0].w.length === 1 && /^\p{Lu}$/u.test(t.slice(toks[0].start, toks[0].end)) && t.slice(toks[0].end, toks[1].start) === " " && /^\p{L}/u.test(t.slice(toks[1].start));
}

/** Is the word before `toks[k]` one letter of its surname, no initial: "'t Vorden", "Ó Vexla"? */
function nameLetter(t: string, toks: Array<{ w: string; start: number; end: number }>, k: number): boolean {
    return k > 0 && /^\s+$/.test(t.slice(toks[k - 1].end, toks[k].start)) && /^(?:['’]\p{Ll}|[ÓÒ])$/u.test(t.slice(toks[k - 1].start, toks[k - 1].end).normalize("NFC"));
}

function firstAuthorIs1(raw: string, first: string): boolean {
    if (!first) return false;
    // The label off, and a footnote's signal (LEAD_OFF).
    const t = String(raw || "").replace(LEAD_OFF, "");
    const rx = /[\p{L}\p{M}\p{N}'’]+/gu;
    const toks: Array<{ w: string; start: number; end: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = rx.exec(t)) && toks.length < 16) {
        const w = wvRefCompact(m[0]);
        if (w) toks.push({ w, start: m.index, end: m.index + m[0].length });
    }
    // Words of two letters or more start a name (initials and numbers skip);
    // a name goes on over the next words, short ones included ("Dussan V."
    // -> dussanv, OCR's "Ogũ z" -> oguz). Since 1.2.1-citd.1 a CJK character
    // alone is a name, not an initial ("王 小明").
    const starts = toks.map((x, i) => ((x.w.length >= 2 || CJK_RX.test(x.w)) && !/^\d+$/.test(x.w) ? i : -1)).filter((i) => i >= 0);
    if (!starts.length) return false;
    const joined = (from: number) => {
        let s = "";
        for (let j = from; j < toks.length && s.length < first.length; j++) { s += toks[j].w; if (s === first) return true; }
        return false;
    };
    if (joined(starts[0])) return true;
    if (splitCapital(t, toks) && joined(0)) return true;
    const k = starts[0];
    // One letter that belongs to the name: "G. 't Vorden", "C. Ó Vexla" (refslearn147).
    if (nameLetter(t, toks, k) && joined(k - 1)) return true;
    // A CJK surname the library keeps apart from the given name ("荒井" + "秀典",
    // "龙" + "花楼"): the entry's first name starts with it (1.2.1-citd.1).
    if (CJK_RX.test(first) && CJK_RX.test(toks[k].w) && toks[k].w.length > first.length && toks[k].w.startsWith(first)) return true;
    // An old scan's OCR glues the initials to the surname: "ROSHKOA, . 1976", "KONRADJ,. H.".
    if (first.length >= 4 && toks[k].w.length - first.length <= 2 && toks[k].w.startsWith(first) && /^[A-Z]+$/.test(t.slice(toks[k].start, toks[k].end))) return true;
    // "Rowan Zellers, ...": the second word right after the first, a space between.
    if (starts.length > 1 && starts[1] === k + 1 && /^\s+$/.test(t.slice(toks[k].end, toks[k + 1].start)) && joined(k + 1)) return true;
    return false;
}

/** Is `surname` (as written anywhere: "van der Meer", "PETERS") the first
 *  author of the reference `raw`? The rule of the matcher's volume + page and
 *  other-title steps (firstAuthorIs), for a name that does not come from the
 *  index -- Open in Browser's check of a Crossref answer (lib/ref-web.ts). */
export function wvRefFirstAuthorIs(raw: any, surname: any): boolean {
    const f = wvRefCompact(surname);
    return (f.length >= 2 || CJK_RX.test(f)) && firstAuthorIs(dePUA(String(raw || "")), f);
}

/** The entry's first author as authorIn (wvRefMatch) reads it: `cands`, its
 *  first word of two letters or more joined with up to two words after it
 *  (and the next word's, when a given name written out comes first);
 *  `initial`, the entry's very first letter when it stands alone ("M, H. K."
 *  -- `comma` -- or "W. Liwei"); `years`, those the entry writes. */
function leadAuthor(raw: string): { cands: string[]; initial: string; comma: boolean; years: number[] } {
    const t = String(raw || "").replace(LEAD_OFF, "");
    const rx = /[\p{L}\p{M}\p{N}'’]+/gu;
    const toks: Array<{ w: string; start: number; end: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = rx.exec(t)) && toks.length < 16) {
        const w = wvRefCompact(m[0]);
        if (w) toks.push({ w, start: m.index, end: m.index + m[0].length });
    }
    const cands: string[] = [];
    const joins = (from: number) => { let s = ""; for (let j = from; j < toks.length && j < from + 3; j++) { s += toks[j].w; cands.push(s); } };
    const starts = toks.map((x, i) => ((x.w.length >= 2 || CJK_RX.test(x.w)) && !/^\d+$/.test(x.w) ? i : -1)).filter((i) => i >= 0);
    if (starts.length) joins(starts[0]);
    // Not past a comma: "Vexler, Cole, and Orme" gives no paper of Cole's (refslearn147).
    if (starts.length > 1 && starts[1] === starts[0] + 1 && !/[,;&]/.test(t.slice(toks[starts[0]].end, toks[starts[1]].start))) joins(starts[1]);
    if (splitCapital(t, toks)) joins(0);
    if (starts.length && nameLetter(t, toks, starts[0])) joins(starts[0] - 1);
    let initial = "", comma = false;
    if (toks.length && toks[0].w.length === 1 && /^\p{L}$/u.test(toks[0].w) && !CJK_RX.test(toks[0].w)) {
        initial = toks[0].w;
        comma = /^\s*,/.test(t.slice(toks[0].end));
    }
    return { cands, initial, comma, years: wvRefYears(raw).map(Number) };
}

/** `raw` compacted as wvRefCompact does, with each compact character's place
 *  in `raw`; null when the two compactions differ (then no rule needs it). */
function compactMap(raw: string, c: string): number[] | null {
    const pos: number[] = [];
    let i = 0;
    for (const ch of raw) {
        const k = wvRefCompact(ch);
        for (let j = 0; j < k.length; j++) pos.push(i);
        i += ch.length;
    }
    return pos.length === c.length ? pos : null;
}

/** An empty index. */
export function wvRefIndexNew(): WvRefIndex {
    return { items: new Map(), byDOI: new Map(), byTitle: new Map(), byHead: new Map(), byVolPage: new Map(), byYear: new Map(), byAltHead: new Map(), byShortYear: new Map(), byYearForm: new Map(), byYearOther: new Map(), byArxiv: new Map(), byPmid: new Map(), seq: 0 };
}

function add(m: Map<string, Set<number>>, k: string, id: number) {
    if (!k) return;
    let s = m.get(k);
    if (!s) { s = new Set(); m.set(k, s); }
    s.add(id);
}
function del(m: Map<string, Set<number>>, k: string, id: number) {
    const s = k ? m.get(k) : null;
    if (!s) return;
    s.delete(id);
    if (!s.size) m.delete(k);
}

/** The Original Date an Extra field gives, or "" (1.3.0-refyear.2), read as Zotero reads
 *  Extra (Zotero.Utilities.Internal.extractExtraFields, _normalizeExtraKey): a "key: value"
 *  line whose key starts the line, the key normalized ("Original Date", "original-date",
 *  "originalDate" all one), the old "{:key: value}" form too, the first one wins. */
function extraOriginalDate(extra: any): string {
    for (const line of String(extra || "").split(/\n/)) {
        const p = line.match(/^([a-z][a-z -_]+):(.+)/i) || line.match(/^{:([a-z -_]+):(.+)}/i);
        if (!p) continue;
        const key = p[1].trim().replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase().replace(/[\s\-_]/g, "-");
        const v = p[2].trim();
        if (key === "original-date" && v) return v;
    }
    return "";
}

/** Does one of the entry's years `ys` fall within one of an item's years (its date's or its
 *  original date's; one off allowed: online or issue year)? */
function yearNear(ys: number[], r: WvRefRec): boolean {
    return r.years.some((y) => ys.some((x) => Math.abs(x - y) <= 1));
}

/** Is one of an item's years exactly one of the entry's `ys`? */
function yearIn(ys: number[], r: WvRefRec): boolean {
    return r.years.some((y) => ys.indexOf(y) >= 0);
}

/** The record an item becomes. */
/** A markup tag in a title: "<i>", "</sub>", "<mml:math xmlns:mml=...>", "<span class="nocase">";
 *  never "a < b" (a tag starts with a letter right after "<"). */
const TAG_RX = /<\/?([A-Za-z][\w:.-]*)(?:\s[^<>]*)?\/?>/g;
/** Zotero's own tags in a title; any other name is a tag only with a prefix ("mml:mi"), closed in
 *  itself ("<br/>") or by its twin in the title: "<pT>" alone is a word of it, an average (review
 *  of 1.4.0, 2026-12-18). */
const OWN_TAGS = new Set(["i", "b", "u", "em", "strong", "sub", "sup", "sc", "span", "br"]);

function untag(title: string): string {
    const open = new Set<string>(), shut = new Set<string>();
    for (const m of title.matchAll(TAG_RX)) (m[0][1] === "/" ? shut : open).add(m[1]);
    return title.replace(TAG_RX, (t: string, name: string) =>
        OWN_TAGS.has(name) || name.includes(":") || t.endsWith("/>") || (open.has(name) && shut.has(name)) ? "" : t);
}

/** A title without its subtitle: what stands before the first ":" or dash that a space follows.
 *  Runs of white space count as one space (read once, whatever their length). */
function headOf(title: string): string {
    return (/\s\s/.test(title) ? title.replace(/\s+/g, " ") : title).split(/\s?[:—–]\s|\s-\s/)[0];
}

function recOf(it: WvRefItem): WvRefRec {
    const dois: string[] = [];
    const push = (d: string) => { if (d && dois.indexOf(d) < 0) dois.push(d); };
    push(wvRefCleanDOI(it.DOI));
    for (const m of String(it.extra || "").matchAll(/^[^\S\n\r\u2028\u2029]*DOI:\s*(\S+)/gim)) push(wvRefCleanDOI(m[1]));
    push(wvRefCleanDOI(it.url));
    const ym = String(it.date || "").match(/\d{4}/);
    const vol = wvRefCompact(it.volume);
    const pg = firstPage(it.pages);
    const title = String(it.title || "");
    // The title's text without its markup (xloop 2026-12-13): Zotero keeps rich text in a title
    // -- <i>, <b>, <sub>, <sup>, <span>, <sc> (the Crossref translator's removeUnsupportedMarkup)
    // -- and a record may carry MathML: "<i>Planck</i> 2018 results", "Determining<i>H</i>
    // <sub>0</sub>with Bayesian hyper-parameters". Compacted with its tags, the title never
    // met an entry (the new set's refs-numbered-03, outline-34, outline-40).
    const plain = title.indexOf("<") >= 0 ? untag(title) : title;
    const ct = wvRefCompact(plain);
    // Other forms of the title: without a leading roman numeral (a Phil. Mag.
    // or Proc. R. Soc. article number), without the subtitle.
    const alts: string[] = [];
    const bare = plain.replace(/^\s*[IVXLC]{1,7}\.\s+/, "");
    const head = headOf(plain);
    // Most titles have no numeral and no subtitle: each form is the title itself,
    // compact already (`ct`, never an alternative) -- not normalized three times more
    // (the index build's main-thread time, work/refs-marks-speed-2026-11-21.md).
    for (const t of [bare, head, bare === plain ? plain : headOf(bare)]) {
        if (t === plain) continue;
        const a = wvRefCompact(t);
        if (a.length >= MIN_APPROX && a !== ct && alts.indexOf(a) < 0) alts.push(a);
    }
    const first = wvRefCompact(it.first);
    const vps: string[] = [];
    if (vol && pg) vps.push(vol + "|" + pg);
    // A volume the record writes with a leading zero ("02", World Scientific's Rev. Math. Phys.),
    // printed without it ("Rev. Math. Phys. 2 no. 3, 251"; xloop round 15).
    if (vol && pg && /^0+\d/.test(vol)) vps.push(vol.replace(/^0+/, "") + "|" + pg);
    // A first page with a letter before its number -- Physical Review's Rapid Communication
    // "R2493", a Letter "L7" -- is often printed without it ("Shor, P., 1995, Phys. Rev. A 52,
    // 2493", the new set's outline-12; xloop 2026-12-13).
    if (vol && /^[a-z]\d{2,}$/.test(pg)) vps.push(vol + "|" + pg.slice(1));
    // Annalen der Physik's other number for the volume (annalenVolume).
    if (vol && pg && ym && (wvRefCompact(it.publicationTitle).startsWith("annalenderphysik") || dois.some((d) => d.startsWith("10.1002/andp.")))) {
        const v = annalenVolume(Number(vol), Number(ym[0]));
        if (v) vps.push(v + "|" + pg);
    }
    for (const d of dois) {
        const k = doiVolPage(d);
        if (k && vps.indexOf(k) < 0) vps.push(k);
        for (const j of doiMonthKeys(d)) if (vps.indexOf(j) < 0) vps.push(j);
    }
    // The year in the volume's place: an entry that leaves the volume out
    // ("Proc. R. Soc. A, 2006, 973-999", "Phys. Rev. Lett., 2016, 064501")
    // reads "2006|973" (wvRefVolPages); a first page of three characters or
    // more (the first author and the year are asked as for any key).
    if (ym && pg.length >= 3 && vps.indexOf(ym[0] + "|" + pg) < 0) vps.push(ym[0] + "|" + pg);
    // The original date (1.3.0-refyear.2, MJT 2026-11-26 "Use Original Date"): the field where
    // the item's type has it, else Extra's line -- Zotero's own place for it on a journal
    // article, whose type has no such field. A reprint or a translation is cited by it:
    // Kolmogorov's 1941 Doklady paper, held as its 1991 Proc. R. Soc. A translation.
    const year = ym ? ym[0] : "";
    const om = (String(it.originalDate || "").trim() || extraOriginalDate(it.extra)).match(/\d{4}/);
    const oyear = om && om[0] !== year ? om[0] : "";
    const years = [year, oyear].filter((y) => y).map(Number);
    const type = String(it.itemType || "");
    return {
        id: it.id, lib: it.lib, title, ct,
        dois, cdois: dois.map(wvRefCompact).filter((c) => c.length >= MIN_TITLE),
        first, forms: surnameForms(it.first, first), year, oyear, years,
        vps, pdf: !!it.pdf, alts, ord: 0, cw: titleWeight(ct),
        axs: arxivIdsOf(it, dois), pre: type === "preprint" ? 0 : dois.every((d) => d.startsWith(AX_DOI)) ? 1 : 2, type,
        vol, page: pg, last: lastPage(pg, it.pages), iss: issueSpan(it.issue),
        jns: [it.publicationTitle, it.journalAbbreviation].map(wvRefCompact).filter((j, k, a) => j.length >= JOURNAL_MIN && a.indexOf(j) === k),
        jraw: [it.publicationTitle, it.journalAbbreviation].filter((j): j is string => !!j),
        cb: unbracketed(title), ua: addressOf(it.url),
        pms: it.pmids || [],
    };
}

/** `title` without its last bracket, compact: a series number, an acronym, a place. "" when it has none, when what is
 *  left is short, or when the bracket tells one part, volume or edition from another. */
function unbracketed(title: string): string {
    const m = /^(.*\S)\s*(?:\(([^()]{1,60})\)|\[([^[\]]{1,60})\])\s*\.?\s*$/.exec(title);
    if (!m || /^\s*(?:[ivxlc]+|[a-z]|\d+)\s*$|(?<!\p{L})(?:part|pt|teil|parte|partie|vol|volume|band|bd|tome|no|ed|edn|edition|aufl|auflage)(?!\p{L})/iu.test(m[2] || m[3])) return "";
    const c = wvRefCompact(m[1]);
    return c.length >= MIN_TITLE ? c : "";
}

/** A web address that names one page: compact, without its scheme and "www.". */
function addressOf(url: string | undefined): string {
    const m = /^\s*https?:\/\/(?:www\.)?([^/\s]+\/\S*[\p{L}\d]\S*)\s*$/iu.exec(String(url || ""));
    return m && !/^(?:dx\.)?doi\.org\//i.test(m[1]) ? wvRefCompact(m[1]) : "";
}

/** The last page of `pages`, whose first is `first`: "363-382" and "363-82" give 382; 0 for none or no number. */
function lastPage(first: string, pages: string | undefined): number {
    const m = /^\s*\d+\s*[-‐-―]\s*(\d+)\s*$/.exec(String(pages || ""));
    if (!m || !/^\d+$/.test(first)) return 0;
    const n = m[1].length < first.length ? Number(first.slice(0, first.length - m[1].length) + m[1]) : Number(m[1]);
    return n > Number(first) ? n : 0;
}

/** A note that names no author, only a journal before the volume: "8 Ind. and Eng. Chem., vol. 15, p. 850, 1923", or
 *  between brackets in a sentence, "(Mathematische Zeitschrift, t. VIII (1920), p. 171-181)". True when that journal
 *  is the record's, and the volume the record's own (refslearn147). */
function journalAlone(raw: string, r: WvRefRec): boolean {
    if (!r.vol || !r.jraw.length) return false;
    const js = r.jraw.map(wvJournalWords);
    for (const m of raw.matchAll(/(?:^|\()([^()\d]{0,12}\d{0,3}[^()\d]{0,120}?),?\s*(?:(?:[Vv]ol(?:ume)?|[Tt]ome|[Tt]|Bd|Band)\b\.?\s*)?(\d{1,4}|[IVXLC]{1,8})(?=[\s,.:;(])/g)) {
        const v = /^\d/.test(m[2]) ? m[2] : String(romanValue(m[2]) || "");
        if (v !== r.vol) continue;
        const ws = wvJournalWords(m[1].replace(/^[^\p{L}]*/u, ""));
        if (js.some((j) => wvJournalAbbreviates(ws, j))) return true;
    }
    return false;
}

/** Annalen der Physik counts its volumes twice: each editor's series from 1, as every paper of the time cites them
 *  ("Pogg. Ann. 127", "Wied. Ann. 18", "Ann. d. Phys. 17"), and all of them in one run, as its publisher's site,
 *  Crossref and so most library records give them (203, 254, 322). Per series: its years, its last volume, and what
 *  one run adds. Read on 2026-12-26 in Crossref's records of papers whose own volume is known: Meyer 1866, Pogg.
 *  127 = 10.1002/andp.18662030205; Wagner 1883, Wied. 18 = andp.18832540207; Einstein 1905, 17 =
 *  andp.19053221004; Bruggeman 1935, 5th series 24 = andp.19354160705; the double count itself:
 *  https://en.wikipedia.org/wiki/Annalen_der_Physik. The later series are left out (refslearn147). */
const ANNALEN: ReadonlyArray<{ from: number; to: number; last: number; add: number }> = [
    { from: 1824, to: 1877, last: 160, add: 76 },
    { from: 1877, to: 1899, last: 69, add: 236 },
    { from: 1900, to: 1928, last: 87, add: 305 },
    { from: 1929, to: 1943, last: 43, add: 392 },
];

/** The other number of Annalen der Physik's volume `v` of the year `y`, or 0. */
function annalenVolume(v: number, y: number): number {
    if (!Number.isInteger(v) || v < 1) return 0;
    for (const a of ANNALEN) {
        if (y < a.from || y > a.to) continue;
        const own = v - a.add;
        // The first series' two counts overlap (77 to 160): three volumes a year from 1824 tell them apart.
        const due = a.last === 160 ? 3 * (y - a.from) + 1 : 0;
        const fits = (n: number) => n >= 1 && n <= a.last && (!due || Math.abs(n - due) < 38);
        if (fits(own)) return own;
        if (fits(v)) return v + a.add;
    }
    return 0;
}

/** Particles a surname may start with, which an entry may leave out ("Gans,
 *  B.-J." for de Gans). */
const PARTICLES = new Set(["de", "da", "das", "dos", "du", "di", "del", "della", "der", "den", "van", "von", "le", "la", "ter", "ten", "op"]);

/** The other compact forms of a first author's surname `raw` (compact
 *  `first`), see WvRefRec.forms. */
function surnameForms(raw: any, first: string): string[] {
    const ws = String(raw || "").split(/[^\p{L}\p{M}\p{N}'’]+/u).map(wvRefCompact).filter((w) => w);
    const out: string[] = [];
    const put = (f: string) => { if (f.length >= 3 && f !== first && out.indexOf(f) < 0) out.push(f); };
    if (ws.length >= 2) {
        // "van der", "de la": one after the other, a word always left.
        for (let k = 1; k < ws.length && k < 4 && PARTICLES.has(ws[k - 1]); k++) put(ws.slice(k).join(""));
        if (ws[ws.length - 1].length === 1) put(ws.slice(0, -1).join(""));
        // A collaboration the record names with its article ("The ATLAS Collaboration"), cited
        // without it; a record whose surname holds the whole name ("Alexander Bais" for F. A. Bais,
        // a Crossref record), cited by its last word -- both asked where the volume and page agree
        // (xloop round 15, the new set's outline-21 and outline-33).
        if (ws[0] === "the") put(ws.slice(1).join(""));
        // A given name of 3 letters or more only: "J Fairchild" is an initial, and a last-word form
        // there let a one-word title ("Speleothems", 2007) take a 2006 chapter (round 15, survey).
        else if (ws.length === 2 && ws[0].length >= 3 && ws[1].length >= 3 && !PARTICLES.has(ws[0])) put(ws[1]);
    }
    // Since 1.2.1-citd.1: an umlaut written out ("Mueller" for Müller), a Cyrillic name in
    // Latin letters ("Fomin I.V." for Фомин: Russian journals print every reference so in a
    // second list, "References").
    const um = String(raw || "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
    if (/[äöü]/.test(um.normalize("NFC"))) put(wvRefCompact(um.normalize("NFC").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")));
    // From the name as written: NFKD turns й into и (its breve dropped), ё into е.
    if (/\p{Script=Cyrillic}/u.test(first)) for (const t of translit(um.normalize("NFC").replace(/[^\p{L}]+/gu, ""))) put(t);
    return out;
}

/** The volume + first-page key a DOI spells out, or "": Physical Review's
 *  "10.1103/physrevlett.105.168101" (105|168101), IOP's and EPL's
 *  "10.1088/0034-4885/71/3/036601" and "10.1209/0295-5075/93/28008"
 *  (71|036601, 93|28008). */
function doiVolPage(d: string): string {
    let m = d.match(/^10\.1103\/(?:physrev[a-z]*|revmodphys)\.(\d{1,4})\.([a-z]?\d{2,7})$/);
    if (m) return m[1] + "|" + m[2];
    m = d.match(/^10\.(?:1088|1209)\/\d{4}-\d{3}[\dx]\/(\d{1,4})\/(?:\d{1,3}\/)?([a-z]?\d{1,7})$/);
    return m ? m[1] + "|" + m[2] : "";
}

/** The keys of a journal whose volume is its year and whose pages start again every month -- JHEP
 *  and JCAP: Crossref writes volume 2017, the paper prints the month ("JHEP 09 (2017) 157", "JHEP
 *  05, 062") or the year's last two digits and the month ("JCAP 1107, 034"). The month is in the DOI
 *  only ("10.1007/jhep09(2017)157", "10.1088/1126-6708/2002/05/062", "10.1088/1475-7516/2011/07/034");
 *  the page alone names twelve papers a year (xloop round 17, the new set's refs-numbered-17 and -03). */
function doiMonthKeys(d: string): string[] {
    let mm = "", yyyy = "", pg = "";
    const a = d.match(/^10\.1007\/jhep(\d\d)\((\d{4})\)(\d{1,4})$/);
    const b = d.match(/^10\.1088\/(?:1126-6708|1475-7516)\/(\d{4})\/(\d\d)\/(\d{1,4})$/);
    if (a) { mm = a[1]; yyyy = a[2]; pg = a[3]; }
    else if (b) { yyyy = b[1]; mm = b[2]; pg = b[3]; }
    else return [];
    if (+mm < 1 || +mm > 12) return [];
    return [mm + "|" + pg, String(+mm) + "|" + pg, yyyy.slice(2) + mm + "|" + pg];
}

/** A title this long names its work without an author (refslearn147). */
const LONG_ALONE = 60;

/** A title shorter than MIN_TITLE that is still looked for (by its first
 *  author and its year, as a phrase of its own): "Fast R-CNN". */
const MIN_SHORT = 5;

function keysOf(r: WvRefRec): Array<[keyof WvRefIndex, string]> {
    const k: Array<[keyof WvRefIndex, string]> = [];
    for (const d of r.dois) k.push(["byDOI", d]);
    if (r.ct.length >= MIN_TITLE) { k.push(["byTitle", r.ct]); k.push(["byHead", r.ct.slice(0, HEAD)]); }
    for (const c of r.cdois) k.push(["byHead", c.slice(0, HEAD)]);
    for (const v of r.vps) k.push(["byVolPage", v]);
    for (const a of r.alts) k.push(["byAltHead", a.slice(0, HEAD)]);
    // Under the original date's year too (1.3.0-refyear.2): the year-keyed steps (an
    // approximate title, a short title) find a reprint by the year it is cited by.
    for (const y of [r.year, r.oyear]) {
        if (!y) continue;
        k.push(["byYear", y]);
        if (r.ct.length >= MIN_SHORT && r.ct.length < MIN_TITLE) k.push(["byShortYear", y]);
        if ((r.first.length >= 2 || CJK_RX.test(r.first)) && r.ct.length >= MIN_APPROX && !isSeriesPart(r.title)) {
            let other = false;
            for (const f of nameForms(r.first)) {
                if (otherScript(f)) other = true;
                else k.push(["byYearForm", y + "|" + f]);
            }
            if (other) k.push(["byYearOther", y]);
        }
        // No author to find it by: asked for every entry of the year (step 4's `noAuthor`).
        else if (!r.first && r.ct.length >= LONG_ALONE && !isSeriesPart(r.title)) k.push(["byYearOther", y]);
    }
    for (const a of r.axs) k.push(["byArxiv", a]);
    for (const p of r.pms) k.push(["byPmid", p]);
    return k;
}

/** Add or replace an item. */
export function wvRefIndexPut(ix: WvRefIndex, it: WvRefItem) {
    if (!it || typeof it.id !== "number") return;
    putRec(ix, recOf(it));
}

function putRec(ix: WvRefIndex, r: WvRefRec, keys = keysOf(r)) {
    wvRefIndexDrop(ix, r.id);
    ix.items.set(r.id, r);
    for (const [m, k] of keys) add(ix[m] as Map<string, Set<number>>, k, r.id);
    ix.seq++;
    r.ord = ix.seq;
}

/** Remove an item; false when it was not there. */
export function wvRefIndexDrop(ix: WvRefIndex, id: number): boolean {
    const r = ix.items.get(id);
    if (!r) return false;
    for (const [m, k] of keysOf(r)) del(ix[m] as Map<string, Set<number>>, k, id);
    ix.items.delete(id);
    ix.seq++;
    return true;
}

/** Remove every item of library `lib` (a group left or deleted: Zotero sends no
 *  item event for its items, refs-read-7); the ids removed. */
export function wvRefIndexDropLib(ix: WvRefIndex, lib: number): number[] {
    const out: number[] = [];
    for (const [id, r] of Array.from(ix.items)) if (r.lib === lib) out.push(id);
    for (const id of out) wvRefIndexDrop(ix, id);
    return out;
}

/** Two records hold the same keys and fields (`ord`, the place in the index, aside). */
function recSame(a: WvRefRec, b: WvRefRec): boolean {
    const ra = a as unknown as Record<string, unknown>, rb = b as unknown as Record<string, unknown>;
    const ka = Object.keys(ra), kb = Object.keys(rb);
    if (ka.length !== kb.length) return false;
    for (const k of kb) {
        if (k === "ord") continue;
        if (JSON.stringify(ra[k]) !== JSON.stringify(rb[k])) return false;
    }
    return true;
}

/** Item `id` as the database has it now: `it` put in, or the item dropped when `it`
 *  is null -- only when what the index holds of it changes. True when it changed
 *  (and `ix.seq` moved). An annotation, a note or a "last read" save names the
 *  regular item they hang on, and every re-read with no change moved `seq`, which
 *  every open reader's rows are cached on: they were all matched again, one after
 *  the other in one task (review 2026-12-02, refs-ui-1; guard
 *  test/unit/ref-match.unit.ts "wvRefIndexUpdate"). */
export function wvRefIndexUpdate(ix: WvRefIndex, id: number, it: WvRefItem | null): boolean {
    return wvRefIndexSwap(ix, wvRefIndexReady(ix, id, it));
}

/** Item `id`'s change worked out ahead of its swap (wvRefIndexSwap): the slow part of an
 *  update, done as a large sync's items are read, 400 at a time -- 20,000 of them changed in
 *  one task took 0.9 s (refrev141, 2026-12-23). `was`: the record it was compared with. */
export interface WvRefReady { id: number; it: WvRefItem | null; was: WvRefRec | undefined; rec: WvRefRec | null; keys: Array<[keyof WvRefIndex, string]>; same: boolean }

export function wvRefIndexReady(ix: WvRefIndex, id: number, it: WvRefItem | null): WvRefReady {
    if (!it || typeof it.id !== "number") return { id, it: null, was: undefined, rec: null, keys: [], same: false };
    const was = ix.items.get(it.id), rec = recOf(it);
    const same = !!was && recSame(was, rec);
    return { id: it.id, it, was, rec, keys: same ? [] : keysOf(rec), same };
}

/** That change put in the index: true when the index changed. Worked out again when the index
 *  took another record of the item since. */
export function wvRefIndexSwap(ix: WvRefIndex, r: WvRefReady): boolean {
    if (!r.rec) return wvRefIndexDrop(ix, r.id);
    const now = ix.items.get(r.id) === r.was ? r : wvRefIndexReady(ix, r.id, r.it);
    if (now.same) return false;
    putRec(ix, now.rec!, now.keys);
    return true;
}

/** What the index knows of an item, or null. */
export function wvRefIndexGet(ix: WvRefIndex, id: number): { id: number; lib: number; title: string; ct: string; dois: string[]; first: string; year: string; oyear: string; pdf: boolean; axs: string[]; type: string } | null {
    const r = ix.items.get(id);
    return r ? { id: r.id, lib: r.lib, title: r.title, ct: r.ct, dois: r.dois.slice(), first: r.first, year: r.year, oyear: r.oyear, pdf: r.pdf, axs: r.axs.slice(), type: r.type } : null;
}

/** The self-match guard of an item of the index: its id, DOIs, title and arXiv identifiers. */
export function wvRefSelfOf(ix: WvRefIndex, ids: number[]): WvRefSelf {
    const self: WvRefSelf = { ids: ids.slice(), dois: [], cts: [], axs: [] };
    for (const id of ids) {
        const r = ix.items.get(id);
        if (!r) continue;
        for (const d of r.dois) if (self.dois.indexOf(d) < 0) self.dois.push(d);
        if (r.ct.length >= MIN_TITLE && self.cts.indexOf(r.ct) < 0) self.cts.push(r.ct);
        for (const a of r.axs) if (self.axs.indexOf(a) < 0) self.axs.push(a);
        // The latest of its records' dates: the guard is only ever loosened by it.
        if (r.year && (!self.year || Number(r.year) > self.year)) self.year = Number(r.year);
    }
    return self;
}

/** Edit distance of `p` to its best-matching substring of `t` (Sellers), or
 *  `max + 1` when it is more than `max`. Down a column only the distances that can still come under
 *  the best found are worked out (Ukkonen's cut-off): the same number (511 ms in one recording, 2026-12-30). */
export function wvRefApproxDistance(p: string, t: string, max: number): number {
    const m = p.length, n = t.length;
    if (!m) return 0;
    if (m - max > n) return max + 1;
    // Column by column over the text: col[i] = the distance of p[0..i) to the
    // best substring of t ending at j (a substring may start anywhere: row 0 is 0).
    // `last`: the lowest row whose distance is within `keep`; the rows under it hold more than `keep`, whatever they say.
    const col = new Array<number>(m + 1);
    for (let i = 0; i <= m; i++) col[i] = i;
    let best = m, keep = Math.min(max, m - 1), last = Math.max(0, Math.min(keep, m));
    for (let j = 0; j < n; j++) {
        const tc = t.charCodeAt(j), end = last < m ? last + 1 : m;
        let diag = 0, up = 0;
        for (let i = 1; i <= end; i++) {
            const old = col[i], sub = diag + (p.charCodeAt(i - 1) === tc ? 0 : 1), least = old < up ? old + 1 : up + 1;
            col[i] = up = sub < least ? sub : least;
            diag = old;
        }
        last = end;
        if (end === m && col[m] < best) {
            best = col[m];
            if (best === 0) return 0;
            if (best <= keep) keep = best - 1;
        }
        while (last > 0 && col[last] > keep) last--;
    }
    return best <= max ? best : max + 1;
}

/** Adobe's private-use small capitals and old-style figures (U+F761-F77A
 *  a-z, U+F730-F739 0-9) as the letters and digits they draw: old JFM PDFs
 *  set authors' names so, and a popup's text comes from Zotero as it is. */
function dePUA(s: string): string {
    return s.replace(/[\uf730-\uf739\uf761-\uf77a]/g, (c) => {
        const k = c.charCodeAt(0);
        return String.fromCharCode(k >= 0xf761 ? k - 0xf761 + 97 : k - 0xf730 + 48);
    });
}
export { dePUA as wvRefDePUA };

// ---- a ditto author (1.4.0-xloop, R37) ------------------------------------------------
// A list that repeats the previous entry's authors by a mark: "—. 1983. The Art of Telling"
// (Chicago), "———," "-----." "________." (Italian ABNT-like lists), or a blank before the
// comma (amsalpha's "[BNW12b] , Pairings, duality, ...", an AER list's ", Raphael Schoenle,
// ..."). The entry's own text is what the user sees; the text MATCHED is the previous
// entry's first author put in the mark's place (wvRefDittoText), so the author checks of
// every step read the work's real first author. The 2026-11-25 benchmark against Citation
// Graph: 7 works of the r5 set refused for it.

/** An entry's label: "[BNW12b]", "(12)", "12." or "12" before a space. */
const DITTO_LABEL = "\\s*(?:\\[[^\\]\\n]{1,24}\\]|\\(\\d{1,4}\\)|\\d{1,4}[.)]?(?=\\s))?\\s*";
/** A mark for the previous authors: dashes or underscores (one em dash or bar at least, two
 *  hyphens, en dashes or underscores), then punctuation or a word. */
const DITTO_MARK_RX = new RegExp("^(" + DITTO_LABEL + ")(?:[\\u2014\\u2015\\u2E3A\\u2E3B]+|[\\u2013-]{2,}|_{2,}|\\u2013(?=\\s*[.,]))(?=\\s*[.,:;]|\\s+\\S)", "u");
/** No author at all before the comma: the text starts with it, or a bracketed label does. */
const DITTO_BLANK_RX = /^(\s*(?:\[[^\]\n]{1,24}\]\s*)?)(?=,\s*\p{L})/u;
const DITTO_LABEL_RX = new RegExp("^" + DITTO_LABEL, "u");
/** No author, the year in brackets first: SIAM's "(1989), Quantum computational networks, Proc. Roy.
 *  Soc. London Ser. A, 425, pp. 73-90." after "D. Deutsch (1985), ..." (xloop 2026-12-13, Shor 1997 SIAM
 *  J. Comput., arXiv quant-ph/9508027: 6 such entries unmatched). */
const DITTO_YEAR_RX = new RegExp("^(" + DITTO_LABEL + ")(?=\\((?:1[6-9]|20)\\d\\d[a-z]?\\)\\s*[,.:])", "u");

/** The previous entry's first author as written ("Jacek Brodzki", "Kermode", "CITTALIA",
 *  "Stephen M. Gersten"): from its start (the label off) to a comma, a semicolon, a colon, a
 *  bracket, a quote, a digit, "and" / "&", or a period after a word of two letters or more
 *  (not an initial's); "" when that is no name (no word of two letters, over 60 characters). */
function dittoAuthor(prev: string): string {
    const t = prev.replace(DITTO_LABEL_RX, "");
    if (!/^['’]?\p{L}/u.test(t)) return "";
    let end = 0;
    for (; end < t.length && end <= 60; end++) {
        const ch = t[end];
        if (/[,;:()[\]"“”«»„\d]/.test(ch)) break;
        if (ch === "." && end >= 2 && /\p{L}\p{L}$/u.test(t.slice(0, end))) break;
        if (/\s/.test(ch) && /^\s+(?:and|&|und|et|e|y)\s/i.test(t.slice(end))) break;
    }
    if (end > 60) return "";
    const a = t.slice(0, end).trim();
    return /\p{L}{2}/u.test(a) ? a : "";
}

/** The text to MATCH for entry `text` of a list, `prev` the text matched for the entry
 *  before it (so a run of dittos goes back to the last name written): a ditto mark or a
 *  blank author put back as the previous entry's first author; otherwise `text` itself. */
export function wvRefDittoText(prev: string | null | undefined, text: string | null | undefined): string {
    const t = text || "";
    if (!prev) return t;
    const m = DITTO_MARK_RX.exec(t) || DITTO_BLANK_RX.exec(t);
    const y = m ? null : DITTO_YEAR_RX.exec(t);
    if (!m && !y) return t;
    const a = dittoAuthor(dePUA(prev));
    if (!a) return t;
    return m ? m[1] + a + t.slice(m[0].length) : y![1] + a + " " + t.slice(y![0].length);
}

/** wvRefDittoText over a whole list, in its order: the texts to match. */
export function wvRefDittoTexts(texts: string[]): string[] {
    const out: string[] = [];
    let prev = "";
    for (const x of texts) {
        prev = wvRefDittoText(prev, x);
        out.push(prev);
    }
    return out;
}

/** Find the item `text` (one reference, as written) names. Null when none.
 *  Since 1.4.0-xloop (R39) never, by its text alone (a title, a volume and page, an
 *  approximate title), a periodical piece dated more than a year after the citing paper
 *  (`self.year`) that the entry's own years do not date: a paper cannot cite an article
 *  written after it, a year allowed for an online-first or issue year (Citation Graph's
 *  titleMatch guard, narrowed: see `later`). An identifier the entry writes (a DOI, an arXiv
 *  id) and an entry that names an earlier version of the work ("in press", "submitted", a
 *  preprint: EARLIER_VERSION_RX) still name it. A guard: on the refsacc sets and the r5 set
 *  it changed no mark (2026-12-13). */
export function wvRefMatch(ix: WvRefIndex, text: any, self?: WvRefSelf): WvRefMatch | null {
    // Copies of one work are never rivals (foldWorks, 1.4.0-reflib140).
    // An item the rest of the entry says is another work is left out, and the entry asked again.
    let who = self, found = refMatch(ix, String(text || ""), who);
    for (let n = 0; found && n < AMBIG_MAX && otherWorkSaid(ix, String(text || ""), found); n++) {
        who = { ...who, ids: ((who && who.ids) || []).concat(found.ids) };
        found = refMatch(ix, String(text || ""), who);
    }
    const m = foldWorks(ix, found, excludedOf(who));
    const sy: number = self && self.year ? self.year : 0;
    if (!m || !sy ||m.how === "doi" || m.how === "arxiv") return m;
    // A periodical piece (a volume and a page) the entry's own years do not date: a book's
    // later edition is cited by the year of the edition read (Batchelor 1967 for the library's
    // 2000 printing -- 29 right marks of the survey's 1959-2016 papers), and an entry that
    // writes the item's year is its own evidence (a citing record with a wrong date).
    const later = (id: number) => {
        const r = ix.items.get(id);
        if (!r || !r.years.length || !r.vps.length || Math.min(...r.years) <= sy + 1) return false;
        return !yearNear(wvRefYears(String(text || "")).map(Number), r);
    };
    if (!m.ids.some(later) || EARLIER_VERSION_RX.test(String(text || ""))) return m;
    let ids = m.ids.filter((id) => !later(id));
    // The other works it could be: the first of them when nothing is left of the one shown
    // (one title and author, dated 2022 and 2005, cited in 2010: the 2005 one; refrev141).
    const rest = (m.ambiguous || []).filter((id) => m.ids.indexOf(id) < 0 && !later(id));
    if (!ids.length) {
        const r = rest.length ? ix.items.get(rest.shift()!) : undefined;
        if (!r) return null;
        ids = copiesOf(ix, r, excludedOf(who)).filter((id) => !later(id));
    }
    if (rest.length) return { ids, how: m.how, ambiguous: [ids[0]].concat(rest) };
    return m.book ? { ids, how: m.how, book: true } : { ids, how: m.how };
}

/** Does the rest of the entry say that `m`, found by anything but an identifier, is another work (wvRefOtherWork)? */
function otherWorkSaid(ix: WvRefIndex, text: string, m: WvRefMatch): boolean {
    const r = m.how === "doi" || m.how === "arxiv" ? undefined : ix.items.get(m.ids[0]);
    if (!r) return false;
    const raw = dePUA(text), c = wvRefCompact(raw), ct = !r.cb || c.indexOf(r.ct) >= 0 || wvTitleNotice(r.title) ? r.ct : r.cb, at = ct ? c.indexOf(ct) : -1, pos = at < 0 ? null : compactMap(raw, c);
    const vps = wvRefVolPages(raw.replace(BACKREF_RX, " "));
    return !!wvRefOtherWork(raw, {
        how: m.how, book: !!m.book, title: r.title, journals: r.jraw, printed: wvRefDOIs(raw), placed: r.vps.some((k) => vps.indexOf(k) >= 0 && !wvYearNoVolume(k, vps, r.vol)), signed: m.how === "volpage" && yearIn(wvRefYears(raw).map(Number), r) && firstAuthorIs(raw, r.first, r.forms),
        dois: m.ids.flatMap((id) => { const o = ix.items.get(id); return o ? o.dois : []; }),
        around: pos && { before: raw.slice(0, pos[at]), printed: raw.slice(pos[at], pos[at + ct.length - 1] + 1), after: raw.slice(pos[at + ct.length - 1] + 1) },
    });
}

/** The citing paper's guard as a test of a record: the paper itself, or a record with its
 *  DOI, its title or its arXiv identifier. */
function excludedOf(self?: WvRefSelf): (r: WvRefRec) => boolean {
    const sIds = new Set(self && self.ids || []);
    const sDois = new Set(self && self.dois || []);
    const sCts = new Set(self && self.cts || []);
    const sAxs = new Set(self && self.axs || []);
    return (r: WvRefRec) => sIds.has(r.id) || r.dois.some((d) => sDois.has(d)) || (!!r.ct && sCts.has(r.ct)) || r.axs.some((a) => sAxs.has(a));
}

/** What follows a title without a stop and is no word of it: what kind of text it is ("phd thesis", "arXiv preprint",
 *  "working paper"), its edition ("third edition"), where it is found ("available at ..."). */
const AFTER_TITLE = /^\s+(?:(?:(?:ph\.?\s?d\.?|doctoral|master['’]?s?|bachelor['’]?s?|diploma)\s+)?(?:thesis|dissertation)|(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|new)\s+ed(?:n|ition)?|arxiv|preprint|(?:working|discussion)\s+paper|tech(?:nical|\.)?\s+rep(?:ort)?|forthcoming|unpublished|submitted\s+(?:to|for)|to\s+appear|available\s+(?:at|from|online)|accessed|retrieved|https?)(?!\p{L})/iu;

function refMatch(ix: WvRefIndex, text: string, self?: WvRefSelf): WvRefMatch | null {
    const raw = wvDoiSlashed(dePUA(text));
    const c = wvRefCompact(raw);
    if (c.length < MIN_TITLE) return null;
    const excluded = excludedOf(self);
    // The entry's words, all of them and those of its first characters: a
    // surname is looked for as a word (1.2.1-refs.7; see hasSurname).
    const ws = wordsOf(raw);
    const leadWs = wordsOf(raw.slice(0, LEAD));
    const rec = (id: number) => ix.items.get(id);
    // A DOI match names its item only when the entry also has the item's
    // first author or its year (one off allowed: online / issue year), outside
    // the DOIs and links themselves: the Antiquity paper of the test library
    // prints Friesem et al. 2019's DOI under Finlayson & Mithen 2007, and
    // 1.2.1-refs.6 marked that entry as Friesem's paper. An item with neither
    // a first author nor a year is taken on its DOI alone.
    // Since 1.3.0-refkeys.1 the arXiv identifiers out too: "arXiv:2001.01234" (January
    // 2020) would read as the year 2001.
    let plain: { ws: string[]; years: number[]; said: boolean } | null = null;
    const plainOf = (): { ws: string[]; years: number[]; said: boolean } => {
        if (!plain) {
            const t = raw.replace(/\bhttps?:\/\/\S+/gi, " ").replace(DOI_RX, " ").replace(AX_RX, " ");
            plain = { ws: wordsOf(t), years: wvRefYears(t).map(Number), said: /\p{L}{2}|\d{4}/u.test(t.replace(/\bdoi\b/gi, " ")) };
        }
        return plain;
    };
    const doiNames = (r: WvRefRec) => {
        if (!r.first || !r.years.length) return true;
        const p = plainOf();
        if (hasSurname(p.ws, r.first, r.forms)) return true;
        // Nothing but the DOI ("[3] https://doi.org/10...."): no other work is named.
        return !p.years.length && !p.said || yearNear(p.years, r);
    };
    // The evidence that tells candidates of one step apart (1.3.0-refkeys.1), in whole
    // points: the entry's first author the item's (2); the item's year in the entry (2),
    // one off (1). Steps 1 and 1b read the years outside the links and identifiers.
    // The item's years are its date's and its original date's (1.3.0-refyear.2: yearIn /
    // yearNear); named yearPts, the module's yearIn being refyear's (ys, r) test.
    const firstEv = (r: WvRefRec) => (r.first && firstAuthorIs(raw, r.first, r.forms) ? 2 : 0);
    const yearPts = (r: WvRefRec, years: number[]) => (!r.years.length ? 0 : yearIn(years, r) ? 2 : yearNear(years, r) ? 1 : 0);
    // Of DIFFERENT works a step found with the same evidence, those the entry's journal,
    // volume, pages, issue, year and DOI fit best (1.4.0-tworefs, MJT 2026-12-17 13:58: "the
    // tie is broken by journal, volume and pages"); the step's order kept. Each field the
    // entry and the item both carry is a point for the item when they agree, a point
    // against it when they differ; a field one side lacks is no evidence either way. The
    // journal only for: an entry abbreviates it in ways a record cannot list.
    // `title`: the compact title the step found, taken out of the entry before the journal
    // is looked for ("The physics of nature", in Nature).
    let tie: { vp: string[]; pages: string[]; iss: Map<string, string[]>; years: number[]; dois: string[] } | null = null;
    const tieBreak = (tied: WvRefRec[], title?: string): WvRefRec[] => {
        if (tied.length < 2) return tied;
        if (!tie) {
            const t = raw.replace(BACKREF_RX, " ");
            const vp = wvRefVolPages(t);
            const iss = new Map<string, string[]>();
            const add = (v: string, n: string) => {
                const l = iss.get(v) || [];
                if (l.indexOf(n) < 0) l.push(n);
                iss.set(v, l);
            };
            // "27(5)", "27 (5-6)", "12, No. 4", "2 no. 3": a volume and its issue; never a year
            // in brackets ("554 (2006) 85").
            for (const m of t.matchAll(/(?<![\d.])(\d{1,4})\s*\(\s*(\d{1,4})(?:\s*[-–/]\s*\d{1,4})?\s*\)/g)) {
                if (!(m[2].length === 4 && +m[2] >= 1600)) add(wvRefCompact(m[1]), wvRefCompact(m[2]));
            }
            for (const m of t.matchAll(/(?<![\d.])(\d{1,4})\s*,?\s*(?:no|No|NO|nr|Nr|issue|Issue)\.?\s*(\d{1,4})(?!\d)/g)) add(wvRefCompact(m[1]), wvRefCompact(m[2]));
            tie = { vp, pages: vp.map((k) => k.split("|")[1]), iss, years: plainOf().years, dois: wholeDOIs0() };
        }
        const e = tie;
        // The journal is looked for in the entry's words outside its links, DOIs and arXiv
        // identifiers (plainOf), the title the step found left out.
        const jw = plainOf().ws;
        const skip = jw.map(() => false);
        if (title) {
            const at = jw.join("").indexOf(title);
            if (at >= 0) {
                let o = 0;
                jw.forEach((w, k) => { if (o < at + title.length && o + w.length > at) skip[k] = true; o += w.length; });
            }
        }
        const score = (r: WvRefRec): number => {
            let s = 0;
            // Volume and first page: both printed (2), the page alone (1), other pages only (-1).
            if (r.vps.length && e.vp.length) s += r.vps.some((k) => e.vp.indexOf(k) >= 0) ? 2 : r.page && e.pages.indexOf(r.page) >= 0 ? 1 : -1;
            // The issue, where the entry prints the item's volume with one: its number inside
            // the item's span (a range, a double issue).
            const ei = r.vol ? e.iss.get(r.vol) : undefined;
            const iss = r.iss;
            if (iss && ei) s += ei.some((n) => +n >= iss[0] && +n <= iss[1]) ? 1 : -1;
            if (r.years.length && e.years.length) s += yearIn(e.years, r) ? 1 : yearNear(e.years, r) ? 0 : -1;
            // A DOI the entry writes that is none of the item's (an equal one was step 1's); one
            // cut short is no evidence.
            if (r.dois.length && e.dois.length) {
                if (r.dois.some((d) => e.dois.indexOf(d) >= 0)) s += 1;
                else if (!r.dois.some((d) => e.dois.some((x) => doiCut(d, x)))) s -= 1;
            }
            if (r.jns.some((j) => journalIn(jw, skip, j))) s += 1;
            return s;
        };
        const pts = tied.map(score);
        const top = Math.max(...pts);
        return tied.filter((_r, k) => pts[k] === top);
    };
    // The DOIs the entry writes (step 1's wholeDOIs, read before it for the tie of step 1).
    let dois0: string[] | null = null;
    const wholeDOIs0 = (): string[] => dois0 || (dois0 = wvRefDOIs(raw));
    // What an identifier names (steps 1 and 1b), `cands` its items in the index's order:
    // ONE work -- its copies (copiesOf), led for an arXiv identifier by the record it
    // names best (`pre`: the preprint before a journal version whose Extra carries it), for a DOI
    // by the copy whose title it writes (a paper filed under two titles) --
    // unless two DIFFERENT works carry it (otherWork: a book and a chapter given the
    // book's DOI). Then the evidence picks, its tie is ambiguous, and no other work's item
    // passes for a copy of the one taken.
    const idHit = (cands: WvRefRec[], how: WvRefHow): WvRefMatch => {
        const works: WvRefRec[][] = [];
        for (const r of cands) {
            const w = works.find((g) => !g.some((o) => otherWork(o, r)));
            if (w) w.push(r); else works.push([r]);
        }
        const leads = works.map((g) => (how === "arxiv" ? g.slice().sort((a, b) => a.pre - b.pre)[0] : g.find((r) => r.ct.length >= MIN_TITLE && c.indexOf(r.ct) >= 0) || g[0]));
        if (leads.length === 1) return { ids: copiesOf(ix, leads[0], excluded), how };
        const years = plainOf().years;
        // The work whose title the entry writes; a chapter before its book, which it names too --
        // its title written outside the book's ("Introduction" of "Introduction to Fluid Mechanics"),
        // a short one ("Foreword") before the book's.
        const wrote = (r: WvRefRec) => {
            const books = leads.filter((o) => wvSwPart(r, o) && o.ct.length >= MIN_TITLE && c.indexOf(o.ct) >= 0);
            if (r.ct.length < MIN_TITLE) return r.ct.length >= MIN_PART_TITLE && books.some((o) => c.slice(0, c.indexOf(o.ct)).indexOf(r.ct) >= 0);
            return books.reduce((s, o) => s.split(o.ct).join("|"), c).indexOf(r.ct) >= 0;
        };
        const titled = works.map((g) => g.some(wrote));
        const said = leads.map((r, k) => titled[k] && !leads.some((o, j) => titled[j] && wvSwPart(o, r)));
        const ev = leads.map((r, k) => firstEv(r) + yearPts(r, years) + (said[k] ? 100 : 0));
        const top = Math.max(...ev);
        const tied = tieBreak(leads.filter((_r, k) => ev[k] === top));
        const at = leads.indexOf(tied[0]);
        const others = new Set<number>();
        works.forEach((g, k) => { if (k !== at) for (const r of g) others.add(r.id); });
        const ids = copiesOf(ix, leads[at], excluded).filter((id) => !others.has(id));
        return tied.length > 1 ? { ids, how, ambiguous: tied.slice(0, AMBIG_MAX).map((r) => r.id) } : { ids, how };
    };

    // 1. A DOI written in the entry -- an arXiv one last (1.3.0-refkeys.1): an entry
    //    that writes its journal version's DOI beside its preprint's cites the journal
    //    version. Never ambiguous, unless two different works carry the DOI (idHit).
    //    wholeDOIs (in the entry's order) also serves step 2's componentOf (1.3.0-refyear.1).
    const wholeDOIs = wvRefDOIs(raw);
    const dois = wholeDOIs.slice().sort((a, b) => (a.startsWith(AX_DOI) ? 1 : 0) - (b.startsWith(AX_DOI) ? 1 : 0));
    for (const d of dois) {
        const cands: WvRefRec[] = [];
        for (const id of ix.byDOI.get(d) || []) {
            const r = rec(id);
            if (r && !excluded(r) && doiNames(r)) cands.push(r);
        }
        if (cands.length) return idHit(cands, "doi");
    }

    // 1b. An arXiv identifier written in the entry (1.3.0-refkeys.1, 2026-11-24; the
    //     matcher had none: a physics list often cites a preprint by it alone, "P.
    //     Lewin-Jones and J. Sprittles, arXiv:2101.12345"). Named as a DOI names its item
    //     -- with the item's first author or year in the entry (doiNames). When the
    //     library holds the preprint AND its journal version (the same title, often the
    //     identifier in the journal item's Extra), the entry's identifier names the
    //     PREPRINT: it is what the entry cites; an entry that also writes the journal's
    //     DOI was answered by step 1. Never ambiguous, unless two different works carry
    //     the identifier.
    for (const a of wvRefArxivIds(raw)) {
        const cands: WvRefRec[] = [];
        for (const id of ix.byArxiv.get(a) || []) {
            const r = rec(id);
            if (r && !excluded(r) && doiNames(r)) cands.push(r);
        }
        if (cands.length) return idHit(cands, "arxiv");
    }

    // 2. A DOI split by the layout ("10.1017/jfm. 2017.424"), or the longest
    //    title contained in the entry -- one head lookup per position.
    //    Not a DOI the entry writes whole that goes on past the item's ("<item
    //    DOI>." and more): that names a component of the work, not the work --
    //    AIP registers a paper's supplementary files as "10.1063/5.0129427.8"
    //    (Crossref type "dataset"), and the compact DOIs compared here made such
    //    an entry the paper itself (MJT 2026-11-26, 1.3.0-refyear.1).
    const componentOf = (r: WvRefRec) => wholeDOIs.some((d) => r.dois.some((x) => d.startsWith(x + ".")));
    // Nor a DOI the entry writes that goes on past the item's at all (refs-read-1, code
    // review 2026-12-02): the compact text has no punctuation, so "10.1093/mnras/stw1234"
    // started with the library's stw123 and named it, with the sure mark -- also Springer
    // chapters ("..._28" for "..._2", a chapter for its book), ApJ, Phys. Rev. and Zenodo
    // DOIs. The item's DOI must END where the compact match ends: the entry's next
    // character, in its own text, is no letter or digit, nor DOI punctuation followed by
    // one ("." then "8" is a component, as above). A link's page after the DOI
    // ("/full", "/abstract", "/pdf") still names the work.
    let rawEnds: number[] | null = null;
    const doiEndsAt = (k: number): boolean => {
        if (!rawEnds) {
            // The raw index right after the character each compact one comes from:
            // wvRefCompact works character by character (NFKD per character, the marks dropped).
            rawEnds = [];
            for (let j = 0; j < raw.length;) {
                const n = (raw.codePointAt(j) || 0) > 0xffff ? 2 : 1;
                const cc = wvRefCompact(raw.substr(j, n));
                for (let q = 0; q < cc.length; q++) rawEnds.push(j + n);
                j += n;
            }
        }
        // The map disagrees with the compact text (cannot tell): as before, taken.
        if (rawEnds.length !== c.length || k < 1 || k > c.length) return true;
        const after = raw.slice(rawEnds[k - 1], rawEnds[k - 1] + 24);
        if (DOI_LINK_PAGE.test(after) || DOI_THEN_VOL_PAGE.test(after)) return true;
        return !DOI_GOES_ON.test(after);
    };
    const titles: Array<{ r: WvRefRec; i: number }> = [];
    // Items a title found inside the entry was refused for: the approximate
    // rule (step 4) would find the same text again and must not take them.
    const refused = new Set<number>();
    // Is an item's first author anywhere in the entry -- a word of it, or near
    // its start one or two letters off (OCR: "LONGUET-HIQGINMS" for
    // Longuet-Higgins)? A title alone is not enough when it is not: the
    // survey's old JFM lists cite "ABRAMOWITZ, M. & STEGUN, I. A. 1972
    // Handbook of Mathematical Functions", and the library also holds a 2001
    // chapter by Boisvert with exactly that title. An item without a first
    // author (or one of a single letter) is not asked.
    let leadC: string | null = null;
    let lead: { cands: string[]; initial: string; comma: boolean; years: number[] } | null = null;
    const authorIn = (r: WvRefRec): boolean => {
        const first = r.first;
        // A CJK surname is one or two characters: asked all the same (1.2.1-citd.1).
        if (!first || (first.length < 2 && !CJK_RX.test(first))) return true;
        // Two letters (Li, Wu, Ng): a whole word of the entry, or its two letters with only spaces
        // between them (an old JFM scan's small capitals, "W u , M. M."), nothing near it -- one
        // letter off, a word's start or end, two initials ("L. I.") would find one almost anywhere.
        // They were never asked, and another author's book of the same long title named Li's with
        // the sure mark (refs-read-12, code review 2026-12-02). A name in another script than the
        // entry's is still read by its title and year (crossScript, below).
        if (first.length < 3 && !CJK_RX.test(first)) {
            if (ws.indexOf(first) >= 0 || (r.forms || []).some((f) => hasSurname(ws, f))) return true;
            if (first.length === 2 && spacedPair(raw, first)) return true;
            if (!lead) lead = leadAuthor(raw);
            return !!(r.years.length && r.cw >= SHORT_TITLE && crossScript(r) && yearNear(lead.years, r));
        }
        if (hasSurname(ws, first, r.forms)) return true;
        if (!lead) lead = leadAuthor(raw);
        // A surname the item writes in full: "de La Mora" (Fernández de la
        // Mora), "Wal" (Vander Wal), "VEEN" (van der Veen), "Rayleigh, Lord",
        // "VAND m" (OCR of VAN DYKE).
        if (lead.cands.some((w) => (w.length >= 3 && first.endsWith(w)) || (w.length >= 4 && first.startsWith(w)))) return true;
        // OCR one letter in four off: "LONQUET-HIQQINMS" for Longuet-Higgins.
        const max = first.length >= 10 ? Math.floor(first.length / 3.5) : first.length >= 7 ? 2 : first.length >= 4 ? 1 : 0;
        if (max) {
            if (leadC === null) leadC = wvRefCompact(raw.slice(0, 160));
            if (wvRefApproxDistance(first, leadC, max) <= max) return true;
        }
        // Its first letter alone, the year the item's: an old JFM scan's small
        // capitals cut to one letter ("M, H. K. 1964 Viscous and resistive
        // eddies ..." for Moffatt), and -- with the exact year and a long
        // title -- a name written given name first ("W. Liwei, W. Xiao, ..."
        // for Wang Liwei).
        if (lead.initial && lead.initial === first[0] && r.years.length) {
            if (lead.comma && yearNear(lead.years, r)) return true;
            if (!lead.comma && r.ct.length >= 40 && yearIn(lead.years, r)) return true;
        }
        // A name the library writes in another script than the entry (1.2.1-citd.1): Crossref
        // gives Japanese and Korean authors romanized ("Nakaya", "YAMANAKA", "Choi") whose
        // papers' lists print them in kanji or Hangul ("中谷 友樹", "山中英生", "최정아"), and
        // a Russian work cited in Latin letters ("Fomin I.V.") is "Фомин" in a library. The
        // name cannot be compared: a title that is no short one (titleWeight) with the
        // item's year (one off allowed) names it.
        if (r.years.length && r.cw >= SHORT_TITLE && crossScript(r) && yearNear(lead.years, r)) return true;
        // A collaboration as the entry's author (xloop 2026-12-13): "[98] ATLAS Collaboration,
        // Search for the Standard Model Higgs boson ...", "CDF and D0 Collaborations, ...", "DES
        // Collaboration, ...", whose records name their first member (Aad, Aaltonen, Abbott). A
        // title that is no short one, with the item's year (one off allowed), names it.
        if (r.years.length && r.cw >= SHORT_TITLE && collab() && yearNear(lead.years, r)) return true;
        return false;
    };
    // The entry's author is a collaboration: the word in its first name part, before any title
    // mark or year ("ATLAS Collaboration,", "BICEP2/Keck Array and Planck Collaborations,",
    // "Planck Collaboration XV,").
    let collabV: boolean | null = null;
    const collab = (): boolean => {
        if (collabV === null) collabV = COLLAB_RX.test(raw.replace(LEAD_OFF, ""));
        return collabV;
    };
    // The entry's first name and the item's first author in different scripts.
    let leadScript: string | null = null;
    const crossScript = (r: WvRefRec): boolean => {
        if (!r.first) return false;
        if (leadScript === null) { if (!lead) lead = leadAuthor(raw); leadScript = lead.cands.length ? scriptOf(lead.cands[0]) : ""; }
        const s = scriptOf(r.first);
        return !!s && !!leadScript && s !== leadScript;
    };
    const entryYears = wvRefYears(raw).map(Number);
    const exactYear = (r: WvRefRec) => yearIn(entryYears, r);
    const yearEv = (r: WvRefRec) => yearPts(r, entryYears);
    // Titles the entry stops inside of (see 2c below).
    const cut: WvRefRec[] = [];
    // A book the entry names as the one its chapter is in (step 2).
    let inBookHit: WvRefRec | null = null;
    // A title whose volume and page the entry contradicts (step 2): kept unless another fits.
    let vpOff: WvRefRec | null = null;
    // Does the entry print the item's volume and page (1), other pages only (-1), or can
    // it not tell -- no key on one side or the other (0)?
    let evp: string[] | null = null;
    const vpFit = (r: WvRefRec): number => {
        if (!r.vps.length) return 0;
        // Not where the citing work cites it: a thesis's "(p. 115, 184)", amsalpha's "↑249, 255".
        if (evp === null) evp = wvRefVolPages(raw.replace(BACKREF_RX, " "));
        const e = evp;
        if (!e.length) return 0;
        if (r.vps.some((k) => e.indexOf(k) >= 0)) return 1;
        const pages = e.map((k) => k.split("|")[1]);
        // A range whose dash went with a line break: Zotero's text of "27(5):1047- 53" is
        // "27(5):104753" (the r5 set's French paper, Wild et al. 2004). From a page of three digits on, and never longer
        // than the two pages together: page 1 is not the start of "153" (mutate146's reading, 2026-12-26).
        const fits = (p: string) => pages.some((q) => q === p || (p.length >= 3 && /^\d+$/.test(q) && q.length > p.length && q.length <= Math.min(p.length + 4, 2 * p.length) && q.startsWith(p)));
        return r.vps.some((k) => fits(k.split("|")[1])) ? 1 : -1;
    };
    // The item's volume AND first page both printed (vpFit takes the page alone).
    const vpBoth = (r: WvRefRec): boolean => {
        if (vpFit(r) !== 1) return false;
        const e: string[] = evp || [];
        return r.vps.some((k) => e.indexOf(k) >= 0);
    };
    for (let i = 0; i + MIN_TITLE <= c.length; i++) {
        const ids = ix.byHead.get(c.substr(i, HEAD));
        if (!ids) continue;
        for (const id of ids) {
            const r = rec(id);
            if (!r || excluded(r)) continue;
            if (r.cdois.some((cd) => c.startsWith(cd, i) && doiEndsAt(i + cd.length)) && doiNames(r) && !componentOf(r)) return { ids: copiesOf(ix, r, excluded), how: "doi" };
            if (r.ct.length < MIN_TITLE) continue;
            if (!c.startsWith(r.ct, i)) {
                if (c.length - i >= CUT_TITLE && r.ct.length > c.length - i && r.ct.startsWith(c.slice(i))) cut.push(r);
                continue;
            }
            // A short title needs its first author as a word; since 1.2.1-
            // refsacc.1 also as OCR spelt it, with the item's year exactly
            // ("PROSPEREAT.,TIC,RUM, L. A. ... 1989 The underwater noise of
            // rain", an old JFM scan).
            // Since 1.2.1-citd.1 a short title of three words or more of an item with no
            // creator, its exact year in the entry: a law report ("See Marbury v. Madison, 5
            // U.S. (1 Cranch) 137, 163 (1803)", "Ewert v Canada, 2018 SCC 30").
            if (r.cw < SHORT_TITLE && !hasSurname(ws, r.first, r.forms) && !(exactYear(r) && firstAuthorNear(raw, r.first, r.forms))
                && !(!r.first && exactYear(r) && wordsOf(r.title).length >= 3)) continue;
            titles.push({ r, i });
        }
    }
    if (titles.length) {
        // The longest first; a title the entry's own goes on past (a colon or
        // a dash and more words: "Highly focused supersonic microjets:
        // Numerical simulations" holds "Highly Focused Supersonic Microjets")
        // names the item only when its first author is the entry's.
        // Likewise a title inside a longer phrase -- a word right before it
        // ("Gas-assisted droplet impact on a solid surface" holds "Droplet
        // Impact on a Solid Surface"), or more words right after it
        // ("Experimental investigation of water droplet impact ..." holds
        // the title "Experimental investigation"): found on the 2026-11-20
        // survey's lists, once refs.7 read more of them.
        titles.sort((a, b) => b.r.ct.length - a.r.ct.length);
        let pos: number[] | null | undefined;
        // The checks a title found inside the entry passes -- one function since
        // 1.3.0-refkeys.1, so that the titles as long as the winner's are asked the same
        // (titleWin): "refuse" (the item never names this entry, nor may the approximate
        // step take it), "book" (the book a chapter is in), else the entry's volume-and-
        // page fit (vpFit). No side effect: the loop below keeps what each answer means.
        // A list set as a table, number and author in a column of their own (refslearn147): the entry is the title, then
        // the report and its date, "Wing-dropping characteristics of ... models. NACA RM L50C01. May, 1950." A long
        // exact title that opens the entry, the exact year, no name after it, and one work only of that title.
        // Or initials alone stand before it, a bad export of the authors' names ("X, H. C. W. Y. L. (2020). Clinical
        // features of ..."), the first letter of the record's first author among them.
        const titleAlone = (r: WvRefRec, i: number): boolean => {
            if (r.ct.length < 60 || !pos || !yearIn(entryYears, r)) return false;
            if (i !== 0) {
                const m = /^((?:\p{Lu}[.,]?\s*){2,12})(?:\(?(?:1[6-9]|20)\d\d[a-z]?\)?[.,:]?\s*)?["“”'‘«]?$/u.exec(raw.slice(0, pos[i]).replace(LEAD_OFF, ""));
                if (!m || wvRefCompact(m[1]).indexOf(r.first[0]) < 0) return false;
            }
            const after = raw.slice(pos[i + r.ct.length - 1] + 1);
            if (!/^[”"’'»]?\s*[.,;]\s/.test(after) || /^\W*(?:[Bb]y\s|(?:\p{Lu}\.[\s-]?)+\s?\p{Lu}\p{Ll}|\p{Lu}[\p{Ll}'’-]+,?\s\p{Lu}(?:\.|,|\p{Lu}?\s?[,.]))/u.test(after)) return false;
            const own = copiesOf(ix, r, excluded);
            for (const o of ix.items.values()) if (o.ct === r.ct && !excluded(o) && own.indexOf(o.id) < 0) return false;
            return true;
        };
        // The journal, series or publisher the cited work came out in, which a library can hold a record of too
        // (refslearn147): its name comes after the work's own title. "Pine, A. (2007). Rain on roofs, Journal of
        // Invented Rain 17(1)". That a title stands before it: 20 letters or more between the entry's first year and it.
        // The record names no author and has another year or none; or, with one, a year not near the entry's. In a list
        // with the year last, a volume right after the name of an authorless record says so.
        const containerOnly = (r: WvRefRec, i: number): boolean => {
            if (!pos || i < 20 || vpFit(r) > 0) return false;
            const start = pos[i], after = raw.slice(pos[i + r.ct.length - 1] + 1);
            if (!r.first && /^[”"’'»]?[\s,.;]{0,3}(?:(?:[Vv]ol|[Bb]d|[Jj]g|[Tt]ome|[Nn]o)\.?\s*)?\d{1,4}\s*(?:\(\d{1,4}(?:[-–/]\d{1,4})?\)|[/:,]\s*(?:pp?\.\s*)?\d)/.test(after)) return true;
            const y = raw.search(/(?<!\d)(?:1[6-9]|20)\d\d(?!\d)/);
            if (y < 0 || y >= start || wvRefCompact(raw.slice(y + 4, start)).length < 20) return false;
            return r.first ? r.years.length > 0 && !yearNear(entryYears, r) : !yearIn(entryYears, r);
        };
        // A record whose title is an organisation's name, found where the entry names its author or its publisher
        // (refslearn147): "Office for Rain and Roofs - ORR. Towns of Elm. Birch: Office for Rain and Roofs; 2020." Its
        // publisher: after a place that starts a sentence of its own, far enough into the entry, and before the year. Its
        // author: the entry opens with it and its short name, which is the record's author.
        const orgOnly = (r: WvRefRec, i: number): boolean => {
            if (!pos || vpFit(r) > 0) return false;
            const after = raw.slice(pos[i + r.ct.length - 1] + 1);
            const short = /^\s*(?:[-–—]\s*|\(\s*)(\p{Lu}{2,10})(?!\p{L})\)?/u.exec(after), rest = short ? after.slice(short[0].length) : after;
            const caps = r.title.replace(/[^\p{Lu}]/gu, "");
            if (i <= 4 && short && wvRefCompact(short[1]) === r.first && caps === short[1] && /^\s*[.,:;]\s*\p{L}/u.test(rest)) return true;
            if (i < 20 || !/^\s*[,;]\s*(?:1[6-9]|20)\d\d(?!\d)/.test(rest)) return false;
            return /(?<!\p{Lu})[.\])>”"]\s+\p{Lu}\p{Ll}[\p{L}'’-]+(?:,?\s(?:\p{Lu}[\p{L}.'’-]*|d[aeo]s?|del|la|le)){0,4}\s*:\s*$/u.test(raw.slice(Math.max(0, pos[i] - 60), pos[i]));
        };
        const judge = (r: WvRefRec, i: number): "refuse" | "book" | number => {
            if (pos === undefined) pos = compactMap(raw, c);
            let inside = false, startsLonger = false, joined = false;
            if (pos) {
                const start = pos[i], end = pos[i + r.ct.length - 1] + 1;
                const after = raw.slice(end, end + 30);
                // A short title that ends inside a word is not in the entry: "Rains in Elm" in "... of rains. In Elmwood,
                // 2020" (refslearn147). A long one with the next word joined on is a bad text.
                if (r.cw < SHORT_TITLE && /^\p{Ll}/u.test(after) && vpFit(r) < 1) return "refuse";
                // Without a note's "See", which is no word of a title (B5, refslearn147).
                const lead = (LEAD_OFF.exec(raw) || [""])[0].length;
                const before = raw.slice(start >= lead ? Math.max(lead, start - 30) : Math.max(0, start - 30), start);
                // An item with no creator: a colon into a series or a publisher is no subtitle (R37).
                // Nor before a page ("American Lubricants: p. 214; 1918", refslearn147).
                joined = /\p{L}[-\u2010\u2011]\s?$/u.test(before);
                const sub = /^[”"’'»]?\s*(?:[:–—]|\s-)\s*[\p{L}\d]/u.test(after) && !(!r.first && VENUE_AFTER_COLON.test(after)) && !/^[”"’'»]?\s*:\s*(?:[Pp]p?|S)\.\s*\d/.test(after);
                startsLonger = r.cw < SHORT_TITLE && /^\s+(?!(?:in|ed|eds|edn|edited|vol|volume|by|trans|translated|pp?|no|nos|part|dans|vols?|bd|hrsg|von|par|por|em|en|aufl|auflage|rev|revised|with|and|et|und|e|y)(?!\p{L}))\p{Ll}{2,}/u.test(after) && !AFTER_TITLE.test(after);
                inside = sub || /^[\p{L}\d]|^\s+\p{Ll}/u.test(after) || /\p{L}\s*$/u.test(before);
            }
            // The book or volume a chapter is in (1.2.1-citd.1): a title after "In" / "in" /
            // "dans" / "En" opening a part of the entry, its editors between ("MARCHETTI,
            // Chiara. The expanded border. ... In GEIGER, Martin; PÉCOUD, Antoine (eds.). The
            // politics of international migration management", "Gelichi, ..., History of a
            // forgotten town ..., in From one sea to another ..." -- the r5 set's Italian
            // papers). The chapter when the library holds it (any rule below), else the book
            // (Rahner's essays "in Faith in a Wintry Season", a handbook's chapter: the book
            // is what a library holds of them).
            const inBook = !!pos && pos[i] >= 20 && CONTAINER_BEFORE.test(raw.slice(Math.max(0, pos[i] - 160), pos[i]));
            const firstIs = firstAuthorIs(raw, r.first, r.forms);
            // The record without the subtitle the entry prints, its first author a group the entry leaves out ("Authors/Task
            // Force Members", then "Van de Werf"; refslearn147): a long exact title, the volume, the first page and the
            // exact year name it all the same.
            if (inside && !firstIs && !(r.ct.length >= 60 && vpBoth(r) && yearIn(entryYears, r))) return "refuse";
            if (!inBook && (containerOnly(r, i) || orgOnly(r, i))) return "refuse";
            // A short title the sentence goes on after, in small letters, is the start of another: "Office of Rain" in
            // "Office of Rain announces new roofs" (refslearn147). Not before what follows a title: "in", "ed.", "vol.".
            if (startsLonger && vpFit(r) < 1) return "refuse";
            // The end of a longer title by the same author, the entry not of the item's year (refslearn147): "Family
            // roofs and growth in the rain of invented towns" is not "The rain of invented towns". Three words or more
            // before it in the sentence, one in lower case that is no part of a name, so that a list with no mark
            // after the names ("Pine A, van der Elm B Rain on roofs") is not asked.
            if (inside && pos && !(r.years.length && yearIn(entryYears, r))) {
                const lead = (raw.slice(0, pos[i]).match(/[^.,:;“”"„»«()\d]*$/) || [""])[0].trim().split(/\s+/);
                if (lead.length >= 3 && lead.some((w) => /^\p{Ll}{2,}$/u.test(w) && !/^(?:and|und|et|y|e|van|von|vom|zu|zur|der|den|de|del|della|di|da|do|dos|du|des|la|le|ten|ter|al|el|bin|ibn)$/.test(w))) return "refuse";
            }
            // A word joined to the title's first one makes another title ("Non-simultaneous rain on roofs" is not
            // "Simultaneous rain on roofs"), unless the year, or the volume and page, are the record's (refpopup359).
            if (joined && r.years.length && entryYears.length && !yearIn(entryYears, r) && vpFit(r) < 1) return "refuse";
            // The entry names another part of the same series (1.2.1-refs.8).
            const numeral = !!pos && SERIES_AFTER.test(raw.slice(pos[i + r.ct.length - 1] + 1, pos[i + r.ct.length - 1] + 31));
            if (inside && numeral) return "refuse";
            // Since 1.2.1-refsacc.1, where both sides write a year and none of
            // the entry's is within one of the item's: not a title inside a
            // longer one (the r4 books: "ICASE/LaRC Workshop Benchmark
            // Problems in Computational Aeroacoustics (CAA)", 1995, for Hardin
            // 1993 "Computational Aeroacoustics"), not a title by a co-author
            // ("L. Evans and S. Michizono, The International Linear Collider
            // Machine Staging Report, November 2017" for Michizono 2019 "The
            // International Linear Collider": the item's first author a word
            // of the entry, not its first one -- an OCR'd first author,
            // "BATCHELOGR,. K. 1967" for the 2000 edition, is not asked), not
            // a title the entry follows with a part's numeral the item's title
            // lacks ("... on Unstructured Grids III: Extension to
            // One-Dimensional Systems ... 2004" for the 2002 part II item,
            // whose title carries no "II"). A book's other edition, its title
            // alone, stays its own.
            const coauthor = !firstIs && hasSurname(ws, r.first, r.forms);
            if ((inside || coauthor || numeral) && r.years.length && entryYears.length && !yearNear(entryYears, r)) return "refuse";
            if (numeral && !r.years.length) return "refuse";
            if (numeral && !entryYears.length) return "refuse";
            // A title another work also bears: the item's first author is not
            // in the entry at all (1.2.1-refs.8) -- unless the entry also prints
            // the item's volume, first page and year, which no other work of
            // that title shares: the citing paper dropped or reordered the
            // authors ("Faber, S, Z. Hu, ... (2013), "Controlling colloidal phase
            // transitions with critical Casimir forces," Nat. Commun. 4, 1584."
            // for Nguyen et al.; xloop round 19). A long title takes a year within one: a
            // journal's online date a year before its issue ("Hyunyoung, O.; ... Particle-Laden
            // drop impacting on solid surfaces. J. Dispersion Sci. Technol. 2004, 25, 449-456"
            // for Ok et al., dated 2005-01; refs1 P2, 2026-12-19: given name written first).
            if (!authorIn(r) && !(vpBoth(r) && entryYears.length && (yearIn(entryYears, r) || (r.cw >= SHORT_TITLE && yearNear(entryYears, r)))) && !titleAlone(r, i)) return "refuse";
            // Volume and page as evidence between titles (1.2.1-citd.1): a short title found
            // inside a longer one, the entry's pages and the item's disagreeing, is another
            // work ("Sørensen K, Brand H (2014) Health literacy lost in translations? ...
            // Health Promot Int 29:634-644" is no 2015 encyclopedia entry "Health Literacy",
            // pp. 653-656, the r5 set's German paper); and of two titles, the one whose volume
            // and page the entry prints wins over a longer one whose do not (Wild et al. 2004,
            // Diabetes Care 27(5):1047, whose authors' reply 27(10):2569 bears the full printed
            // title, the paper's Crossref record only its head).
            const vp = vpFit(r);
            // A journal article's exact title across the years (1.3.0-refyear.1): where both
            // sides write a year and none of the entry's is within one of the item's, an item
            // with a volume and a first page (a periodical piece, not a book) is another work
            // unless the entry prints that volume and page -- a talk, a preprint or a report
            // under the same title. MJT 2026-11-26: Schmid 2022 (Annu. Rev. Fluid Mech. 54)
            // cites "Schmid PJ, Sesterhenn JL. 2008. Dynamic mode decomposition of numerical and
            // experimental data. Paper presented at 61st Annual Meeting of the APS Division of
            // Fluid Dynamics", marked as Schmid's 2010 J. Fluid Mech. 656:5-28 paper of that
            // title. A book's other edition (no volume and page) stays its own, as above; so does
            // an entry that calls itself an earlier version of the paper (EARLIER_VERSION_RX: the
            // library survey's "J. Fluid Mech. (submitted)" 1990 for Jiang et al. 1992,
            // "Harvard University preprint" 1997 for Stone et al. 1999, "arXiv:2012.10433
            // (2021)" for Shah & Driscoll 2024).
            if (r.years.length && r.vps.length && vp !== 1 && entryYears.length && !yearNear(entryYears, r)
                && !EARLIER_VERSION_RX.test(raw)) return "refuse";
            if (vp < 0 && inside && r.cw < SHORT_TITLE) return "refuse";
            if (inBook) return "book";
            return vp;
        };
        // Of the titles as long as the winner's -- the step's own order is the longest
        // title the entry holds -- another WORK (not a copy: copiesOf) that passes the same
        // checks with the same evidence makes the answer ambiguous; one with more evidence
        // is the answer (1.3.0-refkeys.1, 2026-11-24: a conference paper and its journal
        // version a year apart, one title, the entry's year the journal's -- until then the
        // first in the index's order won). The evidence: yearEv, firstEv, and 1 for the
        // entry's volume and page (vpFit). A title the entry's volume and page contradict
        // (vp < 0) is no rival: the loop keeps it for when nothing else fits (vpOff).
        // Between equals, never the index's order, which is the library's loading order (refslearn147, 2026-12-26): a
        // record with no volume and page first where the entry prints none (the book, not a review of it), then the
        // older item.
        const fixedOrder = (a: WvRefRec, b: WvRefRec): number => {
            if (evp === null) evp = wvRefVolPages(raw.replace(BACKREF_RX, " "));
            return (evp.length ? 0 : (a.vps.length ? 1 : 0) - (b.vps.length ? 1 : 0)) || a.id - b.id;
        };
        // The records of one title whose volume and page the entry contradicts, against the one the step takes, which
        // it does not contradict nor confirm (`w`; vpFit 0): the entry printed them wrong ("AIAA J. 12, 1990, pp.
        // 250-2058"), and the exact year, then the journal it names, tell the article from the conference paper of the
        // year before. Until refslearn147 whichever came first in the index won.
        const contradicted = (w: WvRefRec | null, len: number): WvRefRec | null => {
            const own = w ? copiesOf(ix, w, excluded) : [];
            const off = titles.filter(({ r, i }) => { if (r.ct.length !== len || own.indexOf(r.id) >= 0) return false; const v = judge(r, i); return typeof v === "number" && v < 0; }).map((t) => t.r);
            if (!off.length) return null;
            const ev = (r: WvRefRec) => yearEv(r) + firstEv(r);
            const top = Math.max(...off.map(ev));
            const o = tieBreak(off.filter((r) => ev(r) === top), off[0].ct).sort(fixedOrder)[0];
            return !w || ev(o) > ev(w) || (ev(o) === ev(w) && tieBreak([w, o], o.ct).indexOf(o) >= 0) ? o : null;
        };
        const titleWin = (r0: WvRefRec, v0: number): WvRefMatch => {
            const evOf = (x: WvRefRec, vp: number) => yearEv(x) + firstEv(x) + (vp > 0 ? 1 : 0);
            let best = r0, top = evOf(r0, v0);
            let tied: WvRefRec[] = [r0];
            const seen = new Set<number>(copiesOf(ix, r0, excluded));
            for (const { r, i } of titles) {
                if (r.ct.length !== r0.ct.length || seen.has(r.id)) continue;
                const v = judge(r, i);
                if (typeof v !== "number" || v < 0) continue;
                for (const id of copiesOf(ix, r, excluded)) seen.add(id);
                const e = evOf(r, v);
                if (e > top) { best = r; top = e; tied = [r]; }
                else if (e === top) tied.push(r);
            }
            // `best` leads `tied` (a better one starts it again).
            const won = tieBreak(tied, best.ct).sort(fixedOrder);
            const ids = copiesOf(ix, won[0], excluded);
            return won.length > 1 ? { ids, how: "title", ambiguous: won.slice(0, AMBIG_MAX).map((x) => x.id) } : { ids, how: "title" };
        };
        // The exact title of another edition, of a year the entry does not write, beside a record of
        // the entry's own year whose title differs by a slip (refslearn147, 2026-12-26): a 2002 book
        // and the 2005 article of the same title, recorded with its footnote mark ("... Tidal
        // Waters1") -- the entry of 2005 named the book, with the sure mark. The slip: the title but
        // for a letter in ten, its numbers the same ("Part 1" is not "Part 2") once a mark glued to
        // the last word is off; the first author the entry's, the volume and page not another's.
        // Since refslearn147 also the record of the entry's year whose title only goes on with a subtitle, where the
        // record found has another year or none: "From Rain to Roofs. Berlin 1988" for "From Rain to Roofs: a history
        // of ..." of 1988, not for "From Rain to Roofs" of 1991.
        const subtitled = (r: WvRefRec, r0: WvRefRec): boolean => {
            if (r.ct.length <= r0.ct.length || !r.ct.startsWith(r0.ct)) return false;
            const m = compactMap(r.title, r.ct);
            return !!m && /^[”"’'»]?\s*(?:[:;.(–—]|\s-)/u.test(r.title.slice(m[r0.ct.length - 1] + 1));
        };
        const otherEdition = (r0: WvRefRec): WvRefMatch | null => {
            if (!entryYears.length || (r0.years.length && yearNear(entryYears, r0))) return null;
            const slip = r0.years.length > 0 && r0.cw >= SHORT_TITLE;
            const nums = (r: WvRefRec) => (r.title.replace(/(\p{L}{3})\d$/u, "$1").match(/\d+/g) || []).join(" ");
            const max = Math.floor(r0.ct.length * APPROX_ERR);
            const near: WvRefRec[] = [];
            for (const y of new Set(entryYears)) for (const f of nameForms(r0.first, r0.forms)) for (const id of ix.byYearForm.get(y + "|" + f) || []) {
                const r = rec(id);
                if (!r || excluded(r) || near.indexOf(r) >= 0 || refused.has(id) || r.ct === r0.ct) continue;
                if (!firstAuthorIs(raw, r.first, r.forms) || vpFit(r) < 0) continue;
                if (subtitled(r, r0) || (slip && nums(r) === nums(r0) && editDistance(r.ct, r0.ct, max) <= max)) near.push(r);
            }
            if (!near.length) return null;
            const won = tieBreak(near).sort(fixedOrder);
            const ids = copiesOf(ix, won[0], excluded);
            return won.length > 1 ? { ids, how: "approx", ambiguous: won.slice(0, AMBIG_MAX).map((x) => x.id) } : { ids, how: "approx" };
        };
        for (const { r, i } of titles) {
            const v = judge(r, i);
            if (v === "refuse") { refused.add(r.id); continue; }
            if (v === "book") { if (!inBookHit) inBookHit = r; refused.add(r.id); continue; }
            if (v < 0) { if (!vpOff) vpOff = r; continue; }
            // A longer title before it, only its volume and page off.
            if (vpOff && v === 0 && vpOff.ct.length !== r.ct.length) return { ids: copiesOf(ix, contradicted(null, vpOff.ct.length) || vpOff, excluded), how: "title" };
            const other = otherEdition(r);
            if (other) return other;
            const win = titleWin(r, v), w = ix.items.get(win.ids[0]);
            const o = w && vpFit(w) === 0 ? contradicted(w, r.ct.length) : null;
            return o ? { ids: copiesOf(ix, o, excluded), how: "title" } : win;
        }
        if (vpOff) return { ids: copiesOf(ix, contradicted(null, vpOff.ct.length) || vpOff, excluded), how: "title" };
    }
    const rest = matchRest();
    if (rest) return rest;
    return inBookHit ? { ids: copiesOf(ix, inBookHit, excluded), how: "title", book: true } : null;
    // Steps 2b to 5: the rules after the titles found whole (a function, so that a book a
    // chapter is in -- inBookHit -- is the answer only when none of them finds one).
    function matchRest(): WvRefMatch | null {

    // 2b. Another form of an item's title (1.2.1-refs.8; see WvRefRec.alts):
    //     r3's "Berg, J.C., 2009. An Introduction To Interfaces and Colloids."
    //     for the item with the subtitle; "Rayleigh L. On the capillary
    //     phenomena of jets ... (1879)" for "VI. On the capillary phenomena of
    //     jets". Only by the entry's first author, of the year the entry
    //     writes (Benard's 1900 and 1901 papers share a main title), the form
    //     ending where the entry's title does (not "Evaporation of pinned
    //     sessile microdroplets of water on a highly heat-conductive
    //     substrate" for "... of Water: Computer Simulations"), never a part
    //     of a series ("... by Collection: Part III" is not Part I).
    let pos: number[] | null | undefined;
    for (let i = 0; i + MIN_APPROX <= c.length; i++) {
        const ids = ix.byAltHead.get(c.substr(i, HEAD));
        if (!ids) continue;
        for (const id of ids) {
            const r = rec(id);
            if (!r || excluded(r) || refused.has(r.id) || isSeriesPart(r.title)) continue;
            const a = r.alts.find((x) => c.startsWith(x, i));
            if (!a || !firstAuthorIs(raw, r.first, r.forms) || !yearIn(entryYears, r)) continue;
            if (pos === undefined) pos = compactMap(raw, c);
            if (!pos) continue;
            const after = raw.slice(pos[i + a.length - 1] + 1, pos[i + a.length - 1] + 31);
            if (/^[\p{L}\d]|^\s+[\p{L}\d]|^[”"’'»]?\s*(?:[:–—]|\s-)\s*[\p{L}\d]/u.test(after) && !/^[”"’'»]?\s*[.,;]/u.test(after)) continue;
            if (SERIES_AFTER.test(after)) continue;
            // The book a chapter is in (step 2, inBookHit): the chapter first, if a rule below finds it.
            if (pos[i] >= 20 && CONTAINER_BEFORE.test(raw.slice(Math.max(0, pos[i] - 160), pos[i]))) { if (!inBookHit) inBookHit = r; refused.add(r.id); continue; }
            return { ids: copiesOf(ix, r, excluded), how: "title" };
        }
    }

    // 2c. A title the entry stops inside of (1.2.1-refsacc.1): an old JFM
    //     scan whose OCR reads a list column by column keeps each entry's
    //     first line alone (ref-list.ts authorYearIn), "BRAZIER-SMITPH.,R.,
    //     JENNINS.OGS. ,& LATHAMJ,. 1972 The interaction of falling water
    //     drops:" for "... drops: coalescence". At least CUT_TITLE compact
    //     characters of the title, up to the entry's very end; by the entry's
    //     first author (as OCR spelt it), of the item's year exactly; never a
    //     part of a series; and only when one work fits.
    let cutHit: WvRefRec | null = null;
    for (const r of cut) {
        if (refused.has(r.id) || isSeriesPart(r.title) || !exactYear(r) || !firstAuthorNear(raw, r.first, r.forms)) continue;
        if (cutHit && cutHit.id !== r.id && copiesOf(ix, cutHit, excluded).indexOf(r.id) < 0) { cutHit = null; break; }
        if (!cutHit) cutHit = r;
    }
    if (cutHit) return { ids: copiesOf(ix, cutHit, excluded), how: "title" };

    // 3. Volume + first page, by the entry's first author, the year agreeing
    //    (one off allowed) when the entry writes one. Since 1.2.1-refs.7 the
    //    first author, not any author near the start, and the year: more
    //    pairs are read (wvRefVolPages), and the survey's lists gave "Weiss
    //    K, Khoshgoftaar T M, Wang D D. ... 2016, 3(1): 1-40" for Wang 2016,
    //    volume 3, page 1, and "Kumar S 2006 ... 27 1-2" for Kumar 2016.
    //    Since 1.2.1-refsacc.1, with the item's year exactly in the entry,
    //    also a first author OCR or a typist misspelt (firstAuthorNear: the
    //    survey's "Barlett, P. ... (2012), Phys. Rev. E 85, 021404" for
    //    Bartlett, "Scardiovelli A and Zaleski S 1999 Annu. Rev. Fluid Mech.
    //    31 567", an old J. Colloid Interface Sci. scan's "]~URRILL, K. A."),
    //    a surname without its particle or its trailing initial (forms), and
    //    an item with no creator at all, its first page of three characters
    //    or more ("Taylor G I 1950 Proc. R. Soc. Lond. A 201 192-6": the
    //    library's record of Taylor 1950 lists no author).
    //    Since 1.3.0-refkeys.1 every key's items are asked, not the first that passes: of
    //    two works by the entry's first author with that volume and page, the one with the
    //    entry's year wins (yearEv, firstEv), and a tie is ambiguous.
    const ys = wvRefYears(raw).map(Number);
    let vpBest: WvRefRec | null = null;
    let vpTop = -1;
    let vpTied: WvRefRec[] = [];
    const vpSeen = new Set<number>();
    // A first author misspelt past any nearness ("Tovalarison" for Tavoularis), where the volume, the first page, the
    // exact year and a long title -- give or take a letter in ten -- all name the record (refslearn147; an exact
    // title does so in step 2). The volume itself, not the year in its place.
    const titleToo = (r: WvRefRec, k: string) => {
        if (r.ct.length < 40 || refused.has(r.id) || k.split("|")[0] !== r.vol) return false;
        const max = Math.floor(r.ct.length * APPROX_ERR);
        return wvRefApproxDistance(r.ct, c, max) <= max;
    };
    // The author after the title: "Regenteiler für hohe Dächer, RASPE, Archiv für Regentechnik, vol. 31, p. 732 (1937)"
    // (refslearn147). The record's own volume and page, its journal and its exact year, its first author a word of the entry.
    // Words before the name, not other names only: "Vexler, Cole, and Orme, J. Test 5, 101" is no paper of Cole's.
    const afterTitle = (r: WvRefRec): boolean => {
        const i = c.indexOf(r.first), map = i > 0 ? compactMap(raw, c) : null;
        return !!map && (raw.slice(0, map[i]).match(/(?<!\p{L})\p{Ll}{4,}/gu) || []).some((x) => !PARTICLES.has(x));
    };
    const authorLater = (r: WvRefRec, k: string) => !refused.has(r.id) && !!r.vol && k === r.vol + "|" + r.page && hasSurname(ws, r.first, r.forms) && r.jraw.some((j) => wvJournalNamed(raw, j)) && afterTitle(r);
    const vpKeys = wvRefVolPages(raw);
    // Then, only when no record has the page as printed, a Letter's or a Rapid Communication's page
    // without its letter, which many records leave out ("ApJ, 381, L333" for a record's "333"; the
    // reverse is a key of the record, recOf): by the first author, of the exact year (refslearn147).
    // No other letter: "S12" is a supplement's page, beside the volume's own page 12.
    const noLetter = vpKeys.filter((k) => /\|[lr]\d{2,}$/.test(k)).map((k) => k.replace(/\|[lr]/, "|"));
    for (const k of vpKeys.concat(noLetter)) {
        const bare = noLetter.length > 0 && vpKeys.indexOf(k) < 0;
        if (bare && vpBest) break;
        for (const id of ix.byVolPage.get(k) || []) {
            const r = rec(id);
            if (!r || excluded(r) || vpSeen.has(r.id) || wvYearNoVolume(k, vpKeys, r.vol)) continue;
            const exact = yearIn(ys, r);
            if (bare && !(exact && firstAuthorIs(raw, r.first, r.forms))) continue;
            // A CJK surname of one character is a name too (1.2.1-citd.1). Not a name in
            // another script: on the 2026-11-20 survey of MJT's library, "H. Duan, ..., Aerosol
            // Science and Technology 2016, 50, 1" took a Chinese item by 林 of that year,
            // volume and page.
            if (r.first.length >= 2 || CJK_RX.test(r.first)) {
                if (!firstAuthorIs(raw, r.first, r.forms) && !(exact && (firstAuthorNear(raw, r.first, r.forms) || titleToo(r, k) || journalAlone(raw, r) || authorLater(r, k)))) continue;
                if (r.years.length && ys.length && !yearNear(ys, r)) continue;
            }
            else if (r.first || !exact || k.split("|")[1].length < 3) continue;
            for (const x of copiesOf(ix, r, excluded)) vpSeen.add(x);
            const e = yearEv(r) + firstEv(r);
            if (e > vpTop) { vpBest = r; vpTop = e; vpTied = [r]; }
            else if (e === vpTop) vpTied.push(r);
        }
    }
    if (vpBest) {
        const won = tieBreak(vpTied);
        const ids = copiesOf(ix, won[0], excluded);
        return won.length > 1 ? { ids, how: "volpage", ambiguous: won.slice(0, AMBIG_MAX).map((x) => x.id) } : { ids, how: "volpage" };
    }

    // 3b. No title, only a place (wvPlaceAlone, refnear369b): journal, volume, first page and year all the item's, and one
    //     work alone that has them.
    const placed = [...new Set(vpKeys.flatMap((k) => [...(ix.byVolPage.get(k) || [])]))].map(rec).filter((r): r is WvRefRec => !!r && !excluded(r)
        && wvPlaceAlone(raw, { journals: r.jraw, vol: r.vol, page: r.page, last: r.last, years: r.years }, (names) => firstAuthorIs(names.replace(/^(?:\p{Ll}[\p{Ll}.]*\s+)+/u, ""), r.first, r.forms)));
    if (placed.length) {
        const ids = copiesOf(ix, placed[0], excluded);
        if (placed.every((r) => ids.indexOf(r.id) >= 0)) return { ids, how: "volpage" };
    }

    // 4. An approximate title, the first author and the year agreeing.
    //    The lead's words joined 1 to 4 at a time, once per entry: hasSurname1's
    //    candidates as a set, asked for every item of the year -- the same answer
    //    (all 100,331 entries of 981 of MJT's texts), the matching 17.5 % faster
    //    (citedby plan §13: step 4 was most of the Cited by pass).
    const leadRuns = new Set<string>();
    for (let i = 0; i < leadWs.length; i++) {
        let x = "";
        for (let j = i; j < leadWs.length && j < i + 4; j++) { x += leadWs[j]; leadRuns.add(x); }
    }
    const leadHas = (first: string) => {
        for (const f of nameForms(first)) {
            if (otherScript(f)) { if (leadWs.some((w) => w.indexOf(f) >= 0)) return true; }
            else if (leadRuns.has(f)) return true;
        }
        return false;
    };
    // Every year an approximate title writes is one the entry writes (1.4.0-xloop, with R37's
    // ditto author): the characters a year changes are few, and the r5 set's "________.
    // Rapporto annuale ... Atlante Sprar Anno 2012/2013 ... 2013" took the library's "...
    // Anno 2011/2012" report of that series. Years only: other numbers are written other ways
    // ("Volume I" for the library's "Volume 1", a series number "(PMS-30)" left out -- three
    // right marks of the survey and the r4 old papers the first version, every number, lost).
    const numbersIn = (r: WvRefRec): boolean => {
        const ys = r.title.match(/(?<!\d)(?:1[6-9]|20)\d\d(?!\d)/g);
        return !ys || ys.every((y) => entryYears.indexOf(Number(y)) >= 0);
    };
    // The entry prints an arXiv number, or a DOI, and the record has another one: another work, however near its title
    // (refpopup359). A DOI cut short, or gone on with what follows it, is no other one, nor one a work has beside its journal's.
    let printed: { ax: string[]; doi: string[] } | null = null;
    const otherId = (r: WvRefRec): boolean => {
        const own = (ds: string[]) => ds.filter((d) => !wvSecondDoi(d));
        if (!printed) printed = { ax: wvRefArxivIds(raw.replace(/(\/(?:abs|pdf)\/)\s+/gi, "$1")), doi: own(wvRefDOIs(raw)) };
        const { ax, doi } = printed, his = own(r.dois);
        if (ax.some((a) => r.axs.indexOf(a) >= 0) || doi.some((d) => his.some((x) => x.startsWith(d) || d.startsWith(x)))) return false;
        return (ax.length > 0 && r.axs.length > 0) || (doi.length > 0 && his.length > 0);
    };
    let bestA: WvRefRec | null = null;
    // A page inside the article, not its first ("I. M. Rapp, Physical Review, 2, p. 369; 1913" for pages 363-382): the
    // year's items by that first author, of that volume and journal, the page within an article of 100 pages at most
    // (refslearn147). One work only.
    const cited = vpKeys.map((k) => k.split("|")).filter((k) => /^\d+$/.test(k[1]));
    const holdsPage = (r: WvRefRec) => r.last > 0 && r.last - Number(r.page) <= 100 && !!r.vol && r.jraw.length > 0 && firstAuthorIs(raw, r.first, r.forms)
        && cited.some((k) => k[0] === r.vol && Number(k[1]) > Number(r.page) && Number(k[1]) <= r.last)
        && r.jraw.some((j) => wvJournalNamed(raw, j));
    const inside: WvRefRec[] = [];
    let at4: number[] | null | undefined;
    // A record without an author ("Drains and associated gutter deposits of ..."): a long title, the exact year, every
    // number of the title in the entry (refslearn147). With one letter in ten wrong at most, one of its pieces of eight
    // letters is in the entry as it is: that is asked first, the distance costs more.
    const noAuthor = (r: WvRefRec): boolean => {
        if (r.ct.length < LONG_ALONE || !yearIn(entryYears, r)) return false;
        let at = -1;
        for (let i = 0; i + 8 <= r.ct.length && at < 0; i += 8) { const p = c.indexOf(r.ct.substr(i, 8)); if (p >= 0) at = Math.max(0, p - i); }
        if (at < 0) return false;
        // The volume a paper is in ("... of mobile drains. in Universal acess to ...") is not the work cited.
        if (at4 === undefined) at4 = compactMap(raw, c);
        if (!at4 || /[.,;:?!”"»]\s*(?:in|dans|en)[:\s]/i.test(raw.slice(0, at4[at] + 1))) return false;
        return (r.title.match(/\d+/g) || []).every((n) => new RegExp("(?<!\\d)" + n + "(?!\\d)").test(raw));
    };
    // The record's title without its last bracket, a phrase of its own in the entry: "Higher Rain Theory" for "Higher
    // Rain Theory (WET-170)"; the record's web address, whole (refslearn147). The first author and the exact year, as
    // for all of this step, and one work only.
    const named: WvRefRec[] = [];
    const web = /https?:|www\./i.test(raw);
    const phrase = (x: string, address: boolean): boolean => {
        const i = c.indexOf(x);
        if (i < 0) return false;
        if (at4 === undefined) at4 = compactMap(raw, c);
        if (!at4) return false;
        const after = raw.slice(at4[i + x.length - 1] + 1);
        if (address) return /(?:https?:\s?\/\s?\/|www\.)\s*(?:www\.)?$/i.test(raw.slice(0, at4[i])) && !/^\/?[^\s.,;)\]>/]|^[.,;/]+[\p{L}\d]/u.test(after);
        return /(?:^|[.,:;)"“”'‘’«»])\s*$/.test(raw.slice(0, at4[i])) && /^[”"’'»]?\s*(?:[.,;([]|$)/.test(after);
    };
    let bestErr = 1;
    // Every candidate within the step's tolerance, for the tie (APPROX_TIE).
    const approx: Array<{ r: WvRefRec; err: number }> = [];
    for (const y of wvRefYears(raw)) {
        // The year's items whose first author is one of the lead's runs (byYearForm),
        // and those written in another script, asked as before -- in the year's own
        // order (`ord`), so a tie goes where it always went.
        const cand = new Set<number>();
        for (const s of leadRuns) for (const id of ix.byYearForm.get(y + "|" + s) || []) cand.add(id);
        for (const id of ix.byYearOther.get(y) || []) { const r = rec(id); if (r && (r.first ? leadHas(r.first) : noAuthor(r))) cand.add(id); }
        if (!cand.size) continue;
        const ordered = Array.from(cand).map((id) => rec(id)).filter((r): r is WvRefRec => !!r).sort((a, b) => a.ord - b.ord);
        for (const r of ordered) {
            if (excluded(r) || refused.has(r.id)) continue;
            if (cited.length && holdsPage(r)) inside.push(r);
            if (r.cb && yearIn(entryYears, r) && firstAuthorIs(raw, r.first, r.forms) && phrase(r.cb, false)) named.push(r);
            else if (web && r.ua && yearIn(entryYears, r) && firstAuthorIs(raw, r.first, r.forms) && phrase(r.ua, true)) named.push(r);
            const max = Math.floor(r.ct.length * APPROX_ERR);
            const d = wvRefApproxDistance(r.ct, c, max);
            if (d > max) continue;
            if (!numbersIn(r) || otherId(r)) continue;
            const err = d / r.ct.length;
            approx.push({ r, err });
            if (!bestA || err < bestErr || (err === bestErr && r.ct.length > bestA.ct.length)) { bestA = r; bestErr = err; }
        }
    }
    if (bestA) {
        // Other works within APPROX_TIE of the best's share of wrong characters: a tie,
        // the best first, then by their share (1.3.0-refkeys.1).
        const a0: WvRefRec = bestA;
        const seen = new Set<number>(copiesOf(ix, a0, excluded));
        const tied: WvRefRec[] = [a0];
        for (const x of approx.slice().sort((p, q) => p.err - q.err)) {
            if (seen.has(x.r.id) || x.err - bestErr > APPROX_TIE) continue;
            for (const id of copiesOf(ix, x.r, excluded)) seen.add(id);
            tied.push(x.r);
        }
        const won = tieBreak(tied);
        const ids = copiesOf(ix, won[0], excluded);
        return won.length > 1 ? { ids, how: "approx", ambiguous: won.slice(0, AMBIG_MAX).map((x) => x.id) } : { ids, how: "approx" };
    }

    if (named.length) {
        const ids = copiesOf(ix, named[0], excluded);
        if (named.every((r) => ids.indexOf(r.id) >= 0)) return { ids, how: "approx" };
    }
    if (inside.length) {
        const ids = copiesOf(ix, inside[0], excluded);
        if (inside.every((r) => ids.indexOf(r.id) >= 0)) return { ids, how: "volpage" };
    }

    // 5. A title of 5 to 9 letters and digits (1.2.1-refs.8; r3's "[23] Ross
    //    Girshick. Fast R-CNN. In ICCV, 2015."): by the entry's first author,
    //    of the year the entry writes, and as a phrase of its own -- after a
    //    period, a comma or a quote and followed by one (not "Faster R-CNN").
    let pos2: number[] | null | undefined;
    for (const y of new Set(entryYears)) {
        for (const id of ix.byShortYear.get(String(y)) || []) {
            const r = rec(id);
            if (!r || excluded(r) || !firstAuthorIs(raw, r.first, r.forms)) continue;
            if (pos2 === undefined) pos2 = compactMap(raw, c);
            if (!pos2) return null;
            for (let i = c.indexOf(r.ct); i >= 0; i = c.indexOf(r.ct, i + 1)) {
                const start = pos2[i], end = pos2[i + r.ct.length - 1] + 1;
                // Since 1.2.1-citd.1 also CJK brackets and stops ("「", "《", "．", "，") and the
                // document type GB/T 7714 writes after a title; since refslearn147 a closing bracket ("(2015) Icy jets.") and "‘" before it ("论乡村重构[J]", "[M]", "[D]").
                if (/(?:^|[.,;:”"“'‘)(「『《【〈（．，。、：])\s*$/.test(raw.slice(Math.max(0, start - 3), start)) && /^\s*(?:[.,;:”"’')」』》】〉）．，。、：]|\[[A-Z/]{1,6}\]|$)/.test(raw.slice(end, end + 8))) {
                    return { ids: copiesOf(ix, r, excluded), how: "title" };
                }
            }
        }
    }
    return null;
    }
}

/** `r` and its copies: the items of its work sharing one of its DOIs, or its exact
 *  title with the same first author and year (each where both have one). */
function copiesOf(ix: WvRefIndex, r: WvRefRec, excluded: (r: WvRefRec) => boolean): number[] {
    const out = [r.id];
    const take = (id: number) => {
        if (out.indexOf(id) >= 0) return;
        const o = ix.items.get(id);
        if (o && !excluded(o)) out.push(id);
    };
    // Never another work under the DOI, a chapter's book (otherWork): the book has the PDF and was
    // the item shown, chosen and opened for a reference to the chapter (refrev141). One paper
    // recorded in Chinese and in English cannot be told so by its words: a copy, as before.
    const cjk = (x: WvRefRec) => CJK_RX.test(x.ct + x.first);
    for (const d of r.dois) {
        for (const id of ix.byDOI.get(d) || []) {
            const o = ix.items.get(id);
            if (o && (!otherWork(r, o) || cjk(r) !== cjk(o))) take(id);
        }
    }
    if (r.ct.length >= MIN_TITLE) {
        // Followed from copy to copy (1.4.0-reflib140): "Schroll RD" and "Robert D. Schroll"
        // meet through a third copy's "Schroll" (sameFirst). No DOI and no year against any
        // copy taken, so no chain joins two works.
        const cands = Array.from(ix.byTitle.get(r.ct) || []);
        const held: WvRefRec[] = [r];
        for (let grew = true; grew;) {
            grew = false;
            for (const id of cands) {
                if (out.indexOf(id) >= 0) continue;
                const o = ix.items.get(id);
                if (!o || excluded(o) || held.some((h) => undecided(ix, h, o)) || !held.every((h) => titleCopy(h, o, true)) || !held.some((h) => titleCopy(h, o))) continue;
                take(id);
                held.push(o);
                grew = true;
            }
        }
    }
    // Since 1.3.0-refkeys.1: the same arXiv identifier on two records that carry no DOI
    // but an arXiv one (`pre` < 2: one preprint in My Library and a group, one of them
    // titled as a later version), not two works (otherWork). A journal version whose
    // Extra names the preprint is no copy of it: an entry names one or the other
    // (wvRefMatch steps 1 and 1b).
    if (r.pre < 2) {
        for (const a of r.axs) {
            for (const id of ix.byArxiv.get(a) || []) {
                const o = ix.items.get(id);
                if (o && o.pre < 2 && !otherWork(r, o)) take(id);
            }
        }
    }
    return out;
}

/** Are `a` and `b`, which one identifier names, two different works (1.3.0-refkeys.1)?
 *  Each has a first author and they are not one person (nameForms), and neither compact
 *  title holds the other: a book and a chapter that carries the book's DOI. A copy whose
 *  title is off, a version retitled, keeps its first author: one work. */
function otherWork(a: WvRefRec, b: WvRefRec): boolean {
    // Since citedworks142, under one DOI (not an arXiv one, whose versions are retitled): a book and
    // its part, or two titles that clearly differ, whoever wrote them (same-work.ts).
    if (a.dois.some((d) => !d.startsWith(AX_DOI) && b.dois.indexOf(d) >= 0)) {
        if (wvSwOther(a, b)) return true;
        // One paper filed in Chinese and in English, its author's name too: the names cannot be compared.
        if (wvSwTwoScripts(a, b)) return false;
    }
    if (!a.first || !b.first) return false;
    if (nameForms(a.first, a.forms).indexOf(b.first) >= 0 || nameForms(b.first, b.forms).indexOf(a.first) >= 0) return false;
    if (a.ct.length < MIN_TITLE || b.ct.length < MIN_TITLE) return false;
    return a.ct.indexOf(b.ct) < 0 && b.ct.indexOf(a.ct) < 0;
}

/** `a` and `b`, of one compact title, are copies of one work: no DOI against another
 *  (two records that each carry a DOI share one), the same first author and the same year,
 *  each where both have one. Since 1.4.0-reflib140 (MJT 2026-12-21, "Why 3 items are
 *  matching when I can find only 1 in my library?": one paper in My Library and twice in a
 *  group, offered as three works to choose from), the first author is one person written
 *  two ways (sameFirst) and the year either record's original date too (sameYear).
 *  `noFirst`: the title, the DOIs and the year only (copiesOf's chain). */
function titleCopy(a: WvRefRec, b: WvRefRec, noFirst?: boolean): boolean {
    if (a.ct !== b.ct || a.ct.length < MIN_TITLE) return false;
    if (a.dois.length && b.dois.length && !b.dois.some((d) => a.dois.indexOf(d) >= 0)) return false;
    return (noFirst || sameFirst(a, b)) && sameYear(a, b);
}

/** Is `r`, which has no DOI, a copy of two records whose DOIs differ (a talk and its paper, one title, author and
 *  year)? Then nothing tells which of the two works it is, and it joins neither: joined to the first one asked, it made
 *  one work of the two, or not, by the order of the items (B3, refslearn147, 2026-12-26). */
function ofTwoWorks(ix: WvRefIndex, r: WvRefRec): boolean {
    if (r.dois.length || r.ct.length < MIN_TITLE) return false;
    const by = ix.byTitle.get(r.ct);
    if (!by || by.size < 3) return false;
    let first: WvRefRec | null = null;
    for (const id of by) {
        const o = ix.items.get(id);
        if (!o || !o.dois.length || !titleCopy(r, o)) continue;
        if (first && !o.dois.some((d) => first!.dois.indexOf(d) >= 0)) return true;
        first = first || o;
    }
    return false;
}
/** Does one of the two have a DOI and the other stand between two works (ofTwoWorks)? */
function undecided(ix: WvRefIndex, a: WvRefRec, b: WvRefRec): boolean {
    return a.dois.length ? !b.dois.length && ofTwoWorks(ix, b) : b.dois.length > 0 && ofTwoWorks(ix, a);
}

/** One first author, or one record without any: the same compact surname, one of the
 *  other's forms (nameForms: a particle left out, an initial kept, Strutt for Rayleigh),
 *  or a whole name in the surname's field -- a creator typed in one field, "Schroll RD"
 *  or "Robert D. Schroll" -- that starts or ends with the other's surname (3 letters at
 *  least). Asked for records of one title only, never to find an item. */
function sameFirst(a: WvRefRec, b: WvRefRec): boolean {
    if (!a.first || !b.first || a.first === b.first) return true;
    const fa = nameForms(a.first, a.forms), fb = nameForms(b.first, b.forms);
    if (fa.some((f) => fb.indexOf(f) >= 0)) return true;
    const [s, l] = a.first.length <= b.first.length ? [a.first, b.first] : [b.first, a.first];
    return s.length >= 3 && (l.startsWith(s) || l.endsWith(s));
}

/** One year, or a record without one: the dates' years, either one's original date with
 *  them (a reprint filed by its first printing's year in one library). */
function sameYear(a: WvRefRec, b: WvRefRec): boolean {
    if (!a.years.length || !b.years.length) return true;
    return a.years.some((y) => b.years.indexOf(y) >= 0);
}

/** Are two items of the index copies of one work (copiesOf's rule, either way)? Never two
 *  works one identifier names (otherWork: a book and a chapter given the book's DOI). */
function sameWork(ix: WvRefIndex, a: WvRefRec, b: WvRefRec): boolean {
    if (a.id === b.id) return true;
    if (otherWork(a, b)) return false;
    if (a.dois.some((d) => b.dois.indexOf(d) >= 0)) return true;
    if (undecided(ix, a, b)) return false;
    if (titleCopy(a, b)) return true;
    const ca = copiesOf(ix, a, () => false);
    if (ca.indexOf(b.id) >= 0) return true;
    return copiesOf(ix, b, () => false).indexOf(a.id) >= 0;
}

/** `ids` cut into WORKS (1.4.0-reflib140): copies of one work -- one paper in several
 *  libraries, or twice in one -- are one group, in `ids`' order, each group in its first
 *  item's place. An id the index does not hold is a group of its own. */
export function wvRefWorkGroups(ix: WvRefIndex, ids: readonly number[]): number[][] {
    const groups: Array<{ ids: number[]; recs: WvRefRec[] }> = [];
    for (const id of ids) {
        if (groups.some((g) => g.ids.indexOf(id) >= 0)) continue;
        const r = ix.items.get(id);
        const g = r ? groups.find((x) => x.recs.some((o) => sameWork(ix, o, r))) : undefined;
        if (g) { g.ids.push(id); if (r) g.recs.push(r); }
        else groups.push({ ids: [id], recs: r ? [r] : [] });
    }
    return groups.map((g) => g.ids);
}

/** A match whose `ambiguous` works are cut again into works (wvRefWorkGroups): copies of
 *  the matched work join its `ids` (with their own copies, the citing paper's left out:
 *  `excluded`), each other work keeps one item, and an answer left with one work is no
 *  longer ambiguous -- the card asks the user to choose only between DIFFERENT works. */
function foldWorks(ix: WvRefIndex, m: WvRefMatch | null, excluded: (r: WvRefRec) => boolean): WvRefMatch | null {
    if (!m || !m.ambiguous || m.ambiguous.length < 2) return m;
    const groups = wvRefWorkGroups(ix, m.ids.slice(0, 1).concat(m.ambiguous.filter((id) => id !== m.ids[0])));
    const ids = m.ids.slice();
    const lead = groups[0].map((id) => ix.items.get(id)).filter((r): r is WvRefRec => !!r);
    for (const id of groups[0]) {
        const r = ix.items.get(id);
        if (!r) { if (ids.indexOf(id) < 0) ids.push(id); continue; }
        // A copy by copiesOf's DOI branch may be another work carrying the same DOI (a book's
        // chapter): it joins only as sameWork says, never undoing the matcher's split (idHit).
        for (const c of copiesOf(ix, r, excluded)) {
            const o = ix.items.get(c);
            if (ids.indexOf(c) < 0 && o && lead.some((x) => sameWork(ix, x, o))) ids.push(c);
        }
    }
    const rest = groups.slice(1).map((g) => g[0]).filter((id) => ids.indexOf(id) < 0);
    return rest.length ? { ids, how: m.how, ambiguous: [ids[0]].concat(rest) } : { ids, how: m.how };
}

/** Item `id` and its copies in the index, as a match names them (copiesOf); [] when the
 *  index does not hold it (1.4.0-twoitems: the item a user chose for a reference). */
export function wvRefCopiesOfItem(ix: WvRefIndex, id: number): number[] {
    const r = ix.items.get(id);
    return r ? copiesOf(ix, r, () => false) : [];
}
