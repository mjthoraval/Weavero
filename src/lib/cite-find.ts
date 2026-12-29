// The in-text citations, and the figure / table / equation / section references, that
// Zotero 11 misses on a PDF page (branch citefind; MJT 2026-12-04, "Weavero detects the
// citations itself"; plan work/citefind-plan-2026-12-04.md, sections 2-4; his 8 cases,
// work/citefind-cases-2026-12-04.md). The MATCHER only: pure, no Zotero, no DOM
// (test/unit/cite-find.unit.ts). The reader side (modules/cite-zones.ts: the citeZones
// layer of _composePage) builds the overlays from what this returns.
//
// API
//   wvCfStyle(entries, zotero?)      the document's way of citing, decided ONCE (2.2):
//                                    numbered ([n] / (n) / superscript) or author-year.
//                                    Superscripts only with Zotero's own raised citations
//                                    over the WHOLE document (`zotero.raised` >= 3 and more
//                                    than its square / round ones; D3 strict), never from the
//                                    pages loaded so far.
//   wvCfZoteroForms(entries)         wvCfStyle's `zotero`: Zotero's places over the whole
//                                    document (`entry.cites`) counted by how they are drawn.
//   wvCfPrepare(entries, style?)     the list read once (labels, authors, years, positions):
//                                    a WvCfDoc, reused for every page.
//   wvCfMatchPage(page, doc, overlays, targets?)
//                                    one page: { add, hide, refs, pending, relink }.
//                                    `overlays` is the page's overlay list as Zotero composed
//                                    it, plainly (WvCfOverlay): its citations, its `matched`
//                                    links and the PDF's own links (with `dest`); `hide` holds
//                                    indexes into it, `refs[].linkIndex` too. `pending`: the
//                                    unlinked references, resolved by wvCfResolve(pending,
//                                    targets) -- the match itself never depends on the targets.
//                                    `relink`: the figure / table references whose number
//                                    carries Zotero's 'matched' link, for wvCfPickLinks.
//   wvCfPickLinks(relink, targets)   which of those matched links miss their caption (MJT
//                                    2026-12-05, Backhaus et al. 2011): hidden, the PDF's own
//                                    link stretched instead, or a link to the caption.
//   wvCfFindTargets(pages, opts?)    the unlinked targets of section 4: captions, equation
//                                    numbers at a line's end, outline sections by number;
//                                    made of wvCfPageTargets (one page's text), wvCfDocTargets
//                                    (the structure data's caption and math blocks, the whole
//                                    document) and wvCfTargetsJoin. WvCfTargetCache keeps them
//                                    for a reader view as its pages load and go.
//
// Rules (each a unit test row):
//   - characters: page furniture (`flowClass` excluded / auxiliary, pdf.js structure and
//     document-worker page-furniture.js) and characters inside the reference list's own
//     boxes are skipped; a line-end hyphen pdf.js marks `ignorable` (structure.js) joins its
//     word: "Castrejón-" / "Pita" reads whole, and compares with or without the hyphen;
//   - numbered papers: "[n]", "[n–m]", "[n, m; k]", locators "[3, Thm. 2.1]", "[5, p. 12]",
//     "[2, section 3]" (B4); every number a label of exactly one entry, a range 30 wide at
//     most. Refused (B6): after "Fig." / "Eq." / "Table" (OBJ_BEFORE_PAREN of ref-cites), after
//     "∈", "=" and other relations, after "interval" / "range", an interval's "[a, b]" after
//     "in" / "on" / "over" / "within" (one number there is a citation: "as in [3]", "based on
//     [2]"), glued to a letter or a symbol before ("A[2]"), a "/" inside ("[3/2]"), a math
//     italic or symbol glyph (CMMI, CMSY, ...) within 3 characters on its line -- a guess on
//     Type3 and dvips fonts, whose names say nothing;
//   - "(n)" only in a paper whose labels are parenthesised, never at a line's right edge with
//     nothing after it (an equation's number), never after "Eq." nor glued to a letter
//     ("f(2)"); one number alone (ref-cites' ROUND_BARE, an equation's tag) only after "Ref."
//     or a name of its own entry's authors ("Brown (3)");
//   - "n)" after a word or its stop, raised or not, in a paper whose labels are "n)" (closeCites;
//     Japanese journals, an OCR text layer: Akao et al. 1980), never inside a bracket left
//     open, at a decimal's end, in an enumeration, nor where canStand refuses;
//   - superscripts (D3): a raised run of digits, "," and dashes where ref-cites' canStand
//     says a citation stands, never after POWER_BEFORE nor a one-letter symbol ("t" + "1",
//     "m" + "3"), never an author's affiliation mark in a byline (any page) nor a label
//     raised at its line's start;
//   - author-year papers: each year (with its letters, "1995a,b") not after vol., pp., ©,
//     Received, a month or a day; its names read leftwards with a SUFFIX search (B5): "In
//     Lawrie (1990)", "Following Keller & Miksis (1983)"; narrative "Names (Year[, Year][,
//     p. 5])", possessive "Lawrie's (1990)", parenthetical "(Names Year; Names Year)", a run
//     of years after one group. An entry agrees when its first author is the same (folded
//     with wvCbNorm, accents and particles aside: "van der Veen" is "Veen"), its author count
//     is the one written (1, "A & B", "A, B & C"; "A et al." 3 or more) and its year and
//     letter are the citation's. EXACTLY ONE ENTRY, OR NOTHING (D6: two "Smith 2004" without
//     letters give nothing). The text alone is enough (case 8); a PDF link on the year whose
//     destination lands on an entry (R2's rule, lib/ref-dest.ts wvRefsCardResolve) settles a
//     tie among the entries the names agree with, never more (cases 5, 6);
//   - an entry without a position is never cited (B12): its card could not go anywhere;
//   - hiding (section 3), numbered papers only: a Zotero citation with digits under it is
//     left out when (a) the paper cites "[N]", no "[" is under it and its digits are raised,
//     lowered or in a math font; (b) its digits stand where no citation can (canStand,
//     POWER_BEFORE) -- a raised one only when the word before it is plainly a symbol, a unit
//     or a number (symbolBefore); (c) none of its digits names a label of its own references
//     (a block holding two entries counts both labels). A piece with the name only ("Hand et
//     al.") is never hidden (B7);
//   - nothing is added where it crosses one of Zotero's remaining citations or `matched`
//     links (B7: computed after the hiding), nor over another addition;
//   - figure / table / equation / section references (section 4): "Figure 4(a)", "figure 4,",
//     "figures 2 and 4b" (each number its own area, the word with the first), "Eq. (2)",
//     "equation (2)", "§5.2", "section 5.2", "Table 1". A PDF link on part of it: the area
//     takes the whole reference, `linkIndex` its link; a link already covering all of it:
//     nothing. No link: the target wvCfFindTargets found, one or nothing. A caption itself
//     ("Figure 3." starting a line) is no reference. A figure / table whose number carries
//     Zotero's 'matched' link is listed in `relink` too; wvCfPickLinks hides that link when its
//     destination misses the caption known for the number (never without one). "Supplementary
//     Fig. 1" / "Extended Data Fig. 2" are their own series (`series`, target key "S:1" /
//     "ED:2", their captions likewise), never the main Figure 1 / 2.
// The page is read once per call; the caller memoises per (basic chars, entries) (A1, B1).

import { canStand, IN_SQUARE, NAME_BEFORE, NAMES_AFTER, NAMES_BEFORE, namesOnly, numbersIn, OBJ_BEFORE_BARE, OBJ_BEFORE_PAREN, POWER_BEFORE, REF_BEFORE, ROUND_BARE } from "./ref-cites";
import { PARTICLES } from "./cite-zones";
import { wvAccentsHome, wvNameWhole } from "./accent-apart";
import { wvCbNorm } from "./cite-box";
import { INITIAL, NAME_SUFFIX, nameish, soleAuthor } from "./sole-author";
import { wvYearOfAnother } from "./cite-year";
import type { WvYearNames } from "./cite-year";
import { WHITE_CHARS, wvTrimTrailing } from "./text";
import { wvRefListLabel } from "./ref-list";
import type { WvRefEntry, WvRefLabel } from "./ref-list";
import { wvObjSeriesBefore, wvObjSeriesStart, wvRect4, wvRefEntryPosition, wvRefLabelNum, wvRefsCardResolve, wvRefsNumbered } from "./ref-dest";
import type { WvObjSeries, WvRefPos } from "./ref-dest";

// ---------------------------------------------------------------- types

/** A character of the page, as pdf.js's structure.js gives it (Zotero 11's `page.chars`;
 *  `flowClass` on the composed page's). `rect`: [x1, y1, x2, y2], PDF points, y up. */
export interface WvCfChar {
    c: string;
    rect: ArrayLike<number>;
    sup?: boolean;
    sub?: boolean;
    fontName?: string;
    fontSize?: number;
    spaceAfter?: boolean;
    lineBreakAfter?: boolean;
    ignorable?: boolean;
    flowClass?: string;
}

/** An entry of the paper's list (lib/ref-list.ts), with its label's kind when the parse kept
 *  it (else read from `label`: "[12]" bracket, "(12)" / "12)" paren, "12." dot, "12" bare). */
export interface WvCfEntry extends WvRefEntry {
    labelKind?: WvRefLabel["kind"];
}

/** Zotero's own citations over the whole document, by how they are drawn (ref-cites' forms). */
export interface WvCfZoteroForms {
    raised?: number;
    square?: number;
    round?: number;
    plain?: number;
}

export interface WvCfStyle {
    kind: "bracket" | "paren" | "superscript" | "numbered" | "author-year" | "none";
    numbered: boolean;
    /** "[n]" is read (every numbered paper but a superscript one). */
    brackets: boolean;
    /** "(n)" is read (labels "(n)"). */
    parens: boolean;
    /** One number alone in round brackets, "(12)", is a citation: only in a style proven over the
     *  whole document (lib/ref-cites-found.ts), else it is an equation's. */
    single?: boolean;
    /** "n)" after a word is read, raised or not (labels "n)", most of them; closeCites). */
    closeParen: boolean;
    superscript: boolean;
    authorYear: boolean;
    /** The list's labels, the kind most of them have; "" for none. */
    labelKind: WvRefLabel["kind"] | "";
}

/** A reference's position, as Zotero's citation overlays carry it (`references[k].position`). */
export type WvCfPos = WvRefPos;

/** An entry as the matcher reads it. */
export interface WvCfParsed {
    /** Its label's number, null without one. */
    n: number | null;
    /** Its authors' surnames, folded (nameKey), particles before the name left out. */
    authors: string[];
    /** Its author list ends with "et al." (a list truncated by the paper). */
    etAl: boolean;
    /** Its authors are read to the end of their list, no other word among them. */
    sure: boolean;
    /** Its year ("1995") and letter ("a", or ""), "" when it has none. */
    year: string;
    letter: string;
    /** Zotero's reference position for it (lib/ref-dest.ts), null without boxes. */
    pos: WvCfPos | null;
}

export interface WvCfDoc {
    readonly style: WvCfStyle;
    readonly entries: ReadonlyArray<WvCfEntry>;
    readonly parsed: ReadonlyArray<WvCfParsed>;
    /** Label number -> the entries printed with it. */
    readonly byLabel: ReadonlyMap<number, number[]>;
    /** Page -> the boxes of the citations proven over the whole document (wvCfSetProven): the
     *  only ones added. */
    readonly proven?: ReadonlyMap<number, number[][]>;
}

/** One of the page's overlays, plainly: `type` and `source` as Zotero's ("citation" /
 *  "internal-link"; "sdt", "matched", or the PDF's own), its rects ([x1, y1, x2, y2]), for a
 *  citation its references' texts, for a link its destination. `added`: one of Weavero's
 *  (never hidden, never in the way of itself). */
export interface WvCfOverlay {
    type: string;
    source?: string;
    rects: ArrayLike<ArrayLike<number>>;
    refTexts?: string[];
    dest?: { pageIndex: number; rects: ArrayLike<ArrayLike<number>> } | null;
    added?: boolean;
}

/** A citation to add: one rect per line, its entries (indexes into the doc's entries, in
 *  the citation's order), its text, the index in the page's `chars` of its first character
 *  (reading order: insert it before the first overlay that starts after it), and what
 *  settled its entry: the text, or the PDF's link on its year. */
export interface WvCfAdd {
    kind: "citation";
    rects: number[][];
    entryIndexes: number[];
    text: string;
    charIndex: number;
    anchor: "text" | "link";
}

/** A figure / table / equation / section reference: its area (one rect per line), the
 *  number it names ("4" for "Figure 4(a)", "5.2" for "§5.2"), and its target -- the link it
 *  stretches (`linkIndex` into the overlays, its `dest` as `target`) or the one Weavero found. */
export interface WvCfRef {
    kind: "figure" | "table" | "equation" | "section";
    rects: number[][];
    number: string;
    text: string;
    charIndex: number;
    linkIndex?: number;
    target?: WvCfPos;
    /** A figure's or a table's series other than the main one ("Supplementary Fig. 1": "S",
     *  "Extended Data Fig. 2": "ED"; lib/ref-dest.ts wvObjSeriesBefore): its target is that
     *  series' caption (key "S:1"), never the main figure's. */
    series?: WvObjSeries;
    /** In `relink` only: Zotero's text-matcher link on the number ('matched') and the PDF's own
     *  link there (any other source), as indexes into the overlays with their destinations. */
    matched?: { index: number; dest: WvCfPos | null };
    own?: { index: number; dest: WvCfPos | null };
}

/** What wvCfPickLinks makes of `relink` with the targets: Zotero's matched links to leave out
 *  (`hide`, indexes into the overlays), the PDF's own links to stretch over their whole reference
 *  instead (`stretch`: `linkIndex` the PDF's link, `target` its destination), and the references
 *  given a link to their caption (`link`: `target` the caption). `onCaption`: Zotero's matched
 *  links whose destination lies on the caption known for their number (rule (a) of
 *  wvCfPickLinks), indexes into the overlays: cite-zones marks them (`_wvCzOnCaption`) and the
 *  reader's preview net trusts them instead of reading their destination again (review of
 *  cites1205, 2026-12-05: a caption line its regex did not know made a right link "missed"). */
export interface WvCfPick {
    hide: number[];
    stretch: WvCfRef[];
    link: WvCfRef[];
    onCaption: number[];
}

export interface WvCfResult {
    add: WvCfAdd[];
    /** The numbers of a citation Zotero's own matched links stand on, each landing on the very
     *  entry its number names: places for the entries' "Cited on" lists (ref-cites-found.ts).
     *  The reader has the link there already: nothing is added in it. */
    placed: WvCfAdd[];
    /** Indexes of Zotero's citations to leave out of the composed list. */
    hide: number[];
    /** The references with a target: the ones a PDF link stretches, and the unlinked ones
     *  the `targets` handed in resolve. */
    refs: WvCfRef[];
    /** The unlinked references, no target yet (wvCfResolve gives them one): a match does not
     *  depend on the targets, which change as pages load (the reader resolves these again
     *  without matching the page again; review 2026-12-04). */
    pending: WvCfRef[];
    /** The figure and table references whose number carries a 'matched' link of Zotero's text
     *  matcher (whole or stretched), with that link and the PDF's own one on the number:
     *  wvCfPickLinks checks the matched destination against the caption once the targets are
     *  known (Backhaus et al. 2011: every panel reference "1(d)" sent to a body paragraph). */
    relink: WvCfRef[];
}

/** A target of section 4 found on a page or in the structure data: a caption's number, an
 *  equation's. */
export interface WvCfFound {
    kind: "figure" | "table" | "equation";
    key: string;
    pos: WvCfPos;
    /** Its caption is the Chinese one. */
    han?: true;
}

/** An outline section, as wvCfFindTargets reads it. */
export interface WvCfSection {
    title: string;
    pageIndex: number;
    rects?: number[][];
}

/** Targets by number; null where two or more were found (one target, or nothing). */
export interface WvCfTargets {
    figure: Map<string, WvCfPos | null>;
    table: Map<string, WvCfPos | null>;
    equation: Map<string, WvCfPos | null>;
    section: Map<string, WvCfPos | null>;
}

// ---------------------------------------------------------------- constants

/** Zotero's raised citations that make a paper a superscript one (ref-cites' STYLE_MIN). */
const STYLE_MIN = 3;
/** A range's span, at most (wvRefsCardNumbers' 30). */
const SPAN_MAX = 30;
/** Characters read back from a year for its names. */
const NAME_BACK = 200;
/** Names of one citation, at most; words of one name, at most. */
const SEGS_MAX = 8;
const WORDS_MAX = 5;
/** A math glyph this many characters from a bracket on its line refuses it (B6). */
const MATH_NEAR = 3;
/** Fonts of math italic letters and math symbols (TeX's, AMS, Latin Modern, txfonts,
 *  newtx, STIX, Cambria Math). A guess on Type3 and dvips fonts ("T3Font_n"). */
const MATH_FONT = /(?:^|\+)(?:CMMI|CMBXMI|CMSY|CMBSY|MSAM|MSBM|LMMathItalic|LMMathSymbols|MathItalic|Math-?Italic|MTMI|MTSY|rtxmi|txmi|txsy|pxmi|pxsy|zxmi|NewTXMI|ntxmi|ntxsy|STIXMath|STIXTwoMath|CambriaMath|Cambria-Math|EURM|EUSM)/i;
const ITALIC_FONT = /italic|oblique|CMTI|CMMI|CMSL|-It\b|Ital/i;
/** Relations and operators right before a bracket: an interval, a set, a matrix. */
const MATH_BEFORE = /[=∈∉×+<>≤≥∼~≈−∪∩⊂⊆⊃⊇→↦]\s*$/u;
/** An opening round bracket before numbers only ("(1, " before the "3" of "(1, 3)"). */
const IN_ROUND_HEAD = /\([\d\s,;‐-―−-]*$/u;
const INTERVAL_WORDS = new Set(["interval", "intervals", "range", "ranges"]);
const INTERVAL_AFTER = new Set(["in", "on", "over", "within"]);
const INTERVAL = /^\s*[−-]?\d+(?:\.\d+)?\s*,\s*[−-]?\d+(?:\.\d+)?\s*$/u;
/** A locator after a citation's number ("[3, Thm. 2.1]", "[5, p. 12]", "[2, section 3]"). "and" is a word of its own here:
 *  read inside one too ("thousand"), each such word took twice as long (test/unit/regex-times.unit.ts). */
const LOCATOR = /^(?:pp?|pgs?|pages?|sec(?:t|tion)?s?|§§?|ch(?:ap(?:ter)?)?s?|thms?|theorems?|lem(?:ma)?s?|props?|propositions?|cors?|corollar(?:y|ies)|defs?|definitions?|eqs?|eqns?|equations?|figs?|figures?|tabs?|tables?|rems?|remarks?|exs?|examples?|app(?:endix)?|parts?|vols?|arts?|items?|lines?|cols?|nos?)\.?\s*[\p{L}\d][\p{L}\d.()'’–—-]*(?:(?:\s*(?:&|[–—-])|\s+and|(?<=\d)and(?=\s))\s*[\p{L}\d][\p{L}\d.()]*)*$/iu;
/** A year, its letters after it ("1995a", "1995a,b", "1995a, b"). A letter right before it is
 *  checked by the caller (GLUED_NAME): a name and its year may touch ("Yarin2006"). */
const YEAR_RX = /(?<![\p{N}])(1[5-9]\d\d|20\d\d)((?:[a-z](?![\p{L}\p{N}]))(?:\s?,\s?[a-z](?![\p{L}\p{N}]))*)?(?![\p{N}])/gu;
/** A capitalised word a year is glued to, "deMello" and "et al" too: a name with its year, the space lost ("(Yarin2006;
 *  Thoroddsen, Etoh & Takehara2008)", scorer 2026-12-04, 19 of the cases' 42 citations). */
const GLUED_NAME = /(?:^|[^\p{L}])(?:\p{Lu}[\p{L}\p{M}'’-]*|\p{Ll}{1,4}\p{Lu}\p{L}[\p{L}\p{M}'’-]+|et\s?al)$/u;
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december";
const MONTH_ABBR = "jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec";
/** What before a year makes it no citation's: a volume, pages, a copyright, a date. A month
 *  name alone is no date: "(March 2005)" cites March, A. 2005 (review 2026-12-04); with a day on
 *  either side ("15 March 2005", "March 15, 2005"), or abbreviated ("Mar. 2005"), it is one. */
const YEAR_REFUSE = [
    /(?:^|[^\p{L}])(?:vols?|pp?|nos?|issue|art)\.?\s*$/iu,
    /(?:©|\(c\))\s*$/iu,
    // A paper's own dates: only a date's words between ("Received 3 June 1990", "published online in 1990"). A sentence
    // is none: "has received much attention (Lawrie 1990)", "first published by Lawrie (1990)" (B1, 2026-12-26).
    new RegExp("(?:^|[^\\p{L}])(?:received|accepted|revised|published|submitted|available\\s+online)(?:[\\s,:(–-]|\\d{1,2}(?:st|nd|rd|th)?(?!\\d)|(?:online|in|on|the|of|and|for|first|final|form|version|publication|" + MONTHS + "|" + MONTH_ABBR + ")(?!\\p{L})\\.?){0,14}$", "iu"),
    /(?:^|[^\p{L}])copyright\b[^.;)]{0,30}$/iu,
    new RegExp("\\d{1,2}(?:st|nd|rd|th)?\\s+(?:" + MONTHS + "|" + MONTH_ABBR + ")\\.?,?\\s*$", "iu"),
    new RegExp("(?:^|[^\\p{L}])(?:" + MONTHS + "|" + MONTH_ABBR + ")\\.?\\s*\\d{1,2}(?:st|nd|rd|th)?\\s*,?\\s*$", "iu"),
    new RegExp("(?:^|[^\\p{L}])(?:" + MONTH_ABBR + ")\\.?\\s*$", "iu"),
    /\d\s*$/u,
];
/** The tokens of a citation's names, read leftwards from its year. */
const NAME_TOK = /(?<![\p{L}])(et\s?al(?![\p{L}])\.?)|((?<![\p{L}])(?:and|und)(?![\p{L}])|&)|([\p{L}­][\p{L}\p{M}­'’.-]*)|(,)|(\S)/gu;
/** A reference to a figure, a table, an equation or a section, by its word. */
const OBJ_WORD = /(?<![\p{L}])(Figures?|FIGURES?|figures?|Figs?\.|FIGS?\.|figs?\.|Tables?|TABLES?|tables?|Tabs?\.|tabs?\.|Equations?|EQUATIONS?|equations?|Eqns?\.|eqns?\.|Eqs?\.|EQS?\.|eqs?\.|Sections?|SECTIONS?|sections?|Sects?\.|sects?\.|Secs?\.|secs?\.|§§?)/gu;
/** The same in Chinese (chpdf140, 2026-12-22), simplified and traditional, and Japanese's 図: "如图1所示", "見圖 2(a)",
 *  "表 3", "由式(4)", "公式（4）", "方程(4)". No space stands before the word, so the character before it tells:
 *  never the end of another word -- 代表 3 (stands for 3), 发表 2 (published 2), 地图 (a map), 方式(1) (a way).
 *  An equation only by its number in brackets. */
export const HAN_WORD = /(?<![地视視意构構框截附草蓝藍企试試版力])([图圖図])(?=\s?\d)|(?<![代发發列量图圖外年报報仪儀手钟鐘地附])(表)(?=\s?\d)|((?:公|(?<![方形模样樣格正型款程样公版新旧舊老各西中洋]))式|(?:方程式?))(?=\s?[(（]\s?\d)/gu;
/** What after a number makes it a count: "图 2 种", "表 3 个". */
const HAN_COUNT = /^\s?[种種个個篇次年月人名倍]/u;
/** A Chinese item: "1", "1.2", "2-1" (a thesis: chapter 2's first), with a part "(a)", "a". */
export const HAN_ITEM = /^(\d{1,3}(?:[.-]\d{1,3})*)(?![\d%‰])(?:\s?[(（][a-z](?:[,–、-][a-z])?[)）]|[a-z](?![a-z]))?/u;
export const HAN_EQ = /^[(（]\s?(\d{1,3}(?:[.-]\d{1,3})*[a-z]?)\s?[)）]/u;
export const HAN_SEP = /^\s?(?:[、和与與及至~～–—]|,(?!\s?\d{4}))\s?/u;
/** A caption's word and number: the number whole ("图1.2", never its "1"). */
const HAN_HEAD = /^\s*([图圖図表])\s?(\d{1,3}(?:[.-]\d{1,3})*)(?![\d%‰]|[.-]\d)/u;
/** Words a title starts with whose first character also goes on with a sentence: "图1 中国各省分布" (China) beside
 *  "图1 中的曲线" (in Fig. 1), "图3 可压缩流动" beside "图3 可见", "表2 年平均降水量" beside "表2 年后". Only words that
 *  cannot be that sentence: not "中文字" (the text in), "中压力" (the pressure in). A word missing here is a caption
 *  not seen, as every one of these was before hanrev141 (2026-12-23). */
const HAN_TITLE = {
    "中": "国|國|华|華|药|藥|医|醫|央|枢|樞|型|试|原|微子|纬|緯|世[纪紀]|新世|生代|年人|老年|尺度|位[数數线線]|文(?![字本献獻中])|子(?![图圖样樣模系区區域])|心(?![率电電肌脏臟])|[间間](?![隙距隔])|部(?![分件位])|期(?!望)|等(?![温溫势勢值压壓效高距号號式离離价價轴厚于比])|性(?![能质質状狀])|小(?:型|企[业業]|[学學]|尺度|城市|河流|流域|板)|介(?:效[应應]|[变變]量|作用|模型|机制|[检檢][验驗])|空(?:[纤纖][维維]|玻璃|[结結][构構]|管|板|球|[轴軸]|柱)|[东東](?:地[区區]|[国國]家)|[亚亞](?:地[区區]|五[国國]|[国國]家)|[欧歐](?:班列|地[区區])|[值][滤濾]波|值粒[径徑]|碳[钢鋼]|[锰錳][钢鋼]|厚板",
    "可": "[压壓][缩縮]|再生|[视視]化|靠|行[性域]|[溶燃逆控塑食耕动動]|持[续續]|[调調变變][^整为為]|移[动動]|穿戴|降解|[达達]性|用性|用水|重[复複復]性|[编編]程|循[环環]|充[电電]|信[度性任]|吸入|交[换換]|拆|折[叠疊]|展[开開]|[见見][光度]|[读讀]性|利用(?:水|[资資]|土地|量)|接受[性度]|[开開]采|采(?![用取])|降水|凝|比性|能(?:的|性|最大)|[迁遷]移|伸[缩縮]|膨[胀脹]|回收|沉淀|切削|[焊锻铸]|[观觀][测測]性",
    "年": "平均|均|[际際]|降|度|[龄齡]|份|代|[变變]化|[总總]|最|[产產]|[径徑]流|蒸[发發]|日照|[辐輻]射|[负負]荷|[发發][电電]|用|生[长長]|[轮輪]|[轻輕]|[报報]|有效|累|[气氣]?[温溫]|[销銷]|增|死亡|[发發]病",
    "月": "平均|均|[变變]|降|球|份|度|[际際]|尺度|[气氣]|[径徑]|最|[总總]|蒸|[经經]|食|壤|面|海",
    "人": "口|[体體]|工|[类類]|[员員]|均|[为為]|[机機]|[脸臉]|群|物|民|力|才|[参參]|[际際]|行|源|血|[脑腦]|眼|手|耳|肝|肺|[肾腎]|心|骨|字|身|居|造|流",
    "名": "[义義]|[称稱]|[词詞]|字|[录錄]",
    "倍": "[频頻]|率|增",
    "次": "[声聲]|生|[级級]|要|[数數]|氯|序|表面|[临臨]界|同步|季",
    "种種": "群|子|植|[间間]|[质質]|族|皮",
    "个個": "[体體]|人|性|[别別]|案",
    "篇": "章|幅",
    "即": "[时時](?![间間刻])|食|[热熱]式",
    "和": "田|[谐諧]|平(?!均)|林格",
    "及": "格|[时時](?![间間刻])",
    "为為": "期",
};
/** What makes the line a sentence of the text that starts with its figure's name: "图 1 所示", "表 2 中", "表 2 报告了". */
const HAN_SAYS = new RegExp("^\\s?(?:所示|所列|[与與至、是则則的，,。;；)）]|给出|給出|表明|列出|展示|反映|[显顯]示(?![器屏]|技[术術]|面板|系[统統]|界面|模[块塊])|[说說]明(?![变變]量|[书書性文])|描述(?!性|[统統][计計]|符)|\\p{Script=Han}{1,3}了(?!解)|"
    + Object.entries(HAN_TITLE).map(([c, words]) => "[" + c + "](?!" + words + ")").join("|") + ")", "u");
/** A caption at the start of `text`: its word, its number, its length without a stop after it; null for none. */
export function wvHanCaption(text: string): { word: string; num: string; len: number } | null {
    const h = HAN_HEAD.exec(text);
    if (!h) return null;
    const rest = text.slice(h[0].length);
    return !HAN_SAYS.test(rest) && /^(?:\s?[.:|．：]|\s|[《「『]|\p{Script=Han}|$)/u.test(rest) ? { word: h[1], num: h[2], len: h[0].length } : null;
}
const ITEM_OBJ = /^([A-Z]?\d{1,3}(?:\.\d{1,3})*)((?:\s?\([a-z](?:[,–-][a-z])?\))|[a-z](?![\p{L}]))?/u;
/** A table's number, a Roman one too ("Table II"), whose caption TAB_CAPTION and DOC_TAB read (B9, 2026-12-26). */
const ITEM_TAB = new RegExp("^([IVXL]{1,6})(?![\\p{L}\\p{N}])|" + ITEM_OBJ.source, "u");
/** A section's number, an appendix's too ("Section A.1"), its letter a capital as in the outline (J21, 2026-12-26). */
const ITEM_SECTION = new RegExp("^([A-Z](?:\\.\\d{1,2})+)(?![\\p{L}\\p{N}])|" + ITEM_OBJ.source, "u");
const ITEM_EQ = /^(?:\((\d{1,3}(?:\.\d{1,3})*[a-z]?)\)|(\d{1,3}(?:\.\d{1,3})*[a-z]?)(?![\p{L}\p{N}]))/u;
const ITEM_SEP = /^\s*(?:,|and|&|or|to|–|—|-)\s*/u;
const FIG_CAPTION = /^(?:Figure|FIGURE|Fig\.|FIG\.)\s?(\d{1,3})\s?[.:|]/u;
const TAB_CAPTION = /^(?:Table|TABLE)\s?(\d{1,3}|[IVXL]{1,6})(?:\s?[.:|]|\s*$)/u;
/** A caption block's start in the structure data (its type says it is one: no stop needed,
 *  "FIG. 3 —"), and an equation's number at the end of a math block (document-worker
 *  object-refs.js getTargets reads the same two). */
const DOC_FIG = /^\s*(?:Figure|FIGURE|Fig\.?|FIG\.?)\s?(\d{1,3})(?![\p{N}])/u;
const DOC_TAB = /^\s*(?:Table|TABLE)\s?(\d{1,3}|[IVXL]{1,6})(?![\p{L}\p{N}])/u;
const DOC_EQ = /\s\((\d{1,3}(?:\.\d{1,3})*[a-z]?)\)\s*$/u;
/** A value's unit right after a number: "section 2 mm below", "the test section 2 m long" --
 *  a measurement, no reference (review 2026-12-04). */
export const UNIT_AFTER = /^\s?(?:[nµμmck]?m|[mµμn]?s|min|hr?|[mk]?g|[mkMG]?Pa|bar|atm|[mk]?J|[mkM]?W|[mµμ]?N|mol|[mµμ]?[lL]|K|°C?|%|[kMG]?Hz|rad|deg|rpm)(?![\p{L}\p{N}])/u;
/** "section" inside a word of its own: a cross-section, a test section. */
const NOT_SECTION = /(?:cross[-‐\s]?|test\s|working\s|measuring\s)$/iu;

// ---------------------------------------------------------------- the page as text

interface Ch {
    c: string;
    r: number[];
    fn: string;
    fs: number;
    line: number;
    /** Its index in the page's `chars`. */
    i: number;
}

interface Stream {
    text: string;
    /** Per text character: "u" raised, "d" lowered, "i" italic, "p" plain (ref-cites' marks). */
    marks: string;
    /** Per text character: its Ch, -1 for a space the flags make. */
    pos: number[];
    chs: Ch[];
    /** Text positions that start a line, as a set and in order. */
    lineStart: Set<number>;
    starts: number[];
}

function centre(r: number[]): number[] {
    return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
}

function inBox(p: number[], q: number[], pad: number): boolean {
    return p[0] >= q[0] - pad && p[0] <= q[2] + pad && p[1] >= q[1] - pad && p[1] <= q[3] + pad;
}

/** A name's last accent set after the year's first digit, the space with it: "Dore2\u0301 006" (TeX-made journals;
 *  3 places in 2 of 587 papers, 2026-12-26). The accent's box, back over its letter, often reads as a line's
 *  end: spaces anywhere between. */
const YEAR_ACCENT = /(?<=\p{L}) ?([12]) ?[\u0300-\u036f] ?(\d) ?\d ?\d(?!\d)/gu;

/** Is `ch` a combining accent whose box stands on the letter at `r`? */
function accentOn(ch: WvCfChar | undefined, r: number[]): boolean {
    if (!ch || !/^[\u0300-\u036f]$/.test(String(ch.c || ""))) return false;
    const q = wvRect4(ch.rect);
    return !!q && inBox(centre(q), r, 0);
}

/** The page's characters as one text (spaces from `spaceAfter` / `lineBreakAfter`). */
function stream(chars: ArrayLike<WvCfChar>, skip?: (r: number[]) => boolean, all = false): Stream {
    let text = "", marks = "";
    const pos: number[] = [], chs: Ch[] = [];
    const lineStart = new Set<number>();
    const starts: number[] = [];
    let line = 0, fresh = true;
    const space = () => {
        if (text && !text.endsWith(" ")) { text += " "; marks += "p"; pos.push(-1); }
    };
    const n = Number(chars && chars.length) || 0;
    for (let i = 0; i < n; i++) {
        const ch = chars[i];
        if (!ch) continue;
        const r = wvRect4(ch.rect);
        // An accent drawn after its letter, its box back on it: no line ends between the two.
        const own = !!r && accentOn(chars[i + 1], r);
        const lb = !!ch.lineBreakAfter && !own;
        const fc = String(ch.flowClass || "");
        const c = String(ch.c || "");
        if (!r || !c || (!all && (fc === "excluded" || fc === "auxiliary")) || (skip && skip(r))) {
            if (ch.spaceAfter || lb) space();
            if (lb) { line++; fresh = true; }
            continue;
        }
        if (fresh) { lineStart.add(text.length); starts.push(text.length); fresh = false; }
        const fn = String(ch.fontName || "");
        const k = chs.push({ c, r, fn, fs: Number(ch.fontSize) || r[3] - r[1], line, i }) - 1;
        // A line-end hyphen pdf.js marks ignorable joins its word: a soft hyphen in the text.
        const hyph = !!ch.ignorable && lb;
        const cc = hyph ? "­" : c;
        const mark = ch.sup ? "u" : ch.sub ? "d" : ITALIC_FONT.test(fn) ? "i" : "p";
        text += cc;
        marks += mark.repeat(cc.length);
        for (let u = 0; u < cc.length; u++) pos.push(k);
        if (hyph) { line++; fresh = true; continue; }
        if ((ch.spaceAfter && !own) || lb) { text += " "; marks += "p"; pos.push(-1); }
        if (lb) { line++; fresh = true; }
    }
    // The accent, the spaces, the year: nothing else moves, and each goes with its character.
    for (const m of text.matchAll(YEAR_ACCENT)) {
        if (m[1] === "1" ? m[2] < "5" : m[2] !== "0") continue;
        const a = m.index!, b = a + m[0].length;
        const rank = (c: string) => (c === " " ? 1 : /\d/.test(c) ? 2 : 0);
        const order = Array.from(m[0], (_c, k) => k).sort((x, y) => rank(m[0][x]) - rank(m[0][y]) || x - y);
        const turn = (s: string) => s.slice(0, a) + order.map((k) => s[a + k]).join("") + s.slice(b);
        text = turn(text);
        marks = turn(marks);
        pos.splice(a, b - a, ...order.map((k) => pos[a + k]));
        // The accent stands on its letter's line, the year may start the next one.
        const accent = chs[pos[a]], letter = chs[pos[a - 1]];
        if (accent && letter) accent.line = letter.line;
    }
    return { text, marks, pos, chs, lineStart, starts };
}

/** The line holding text position `t`: [its start, the next line's start). */
function lineOf(st: Stream, t: number): [number, number] {
    let lo = 0, hi = st.starts.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (st.starts[m] <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    if (k < 0) return [0, st.starts.length ? st.starts[0] : st.text.length];
    return [st.starts[k], k + 1 < st.starts.length ? st.starts[k + 1] : st.text.length];
}

/** Does the line starting at `s` go on from the line above it: a body line wrapped before
 *  "Figure 3. The drop then..." (its line above ends inside a sentence -- a small letter, a
 *  comma -- and is as wide, close above it, over the same column)? Not a caption then, but a
 *  reference at a line's start (review 2026-12-04: a fake caption made the real one's number
 *  ambiguous, or the only target). `han`: a line starting with a Chinese word. */
function wrapped(st: Stream, s: number, han = false): boolean {
    const k = st.starts.indexOf(s);
    if (k <= 0) return false;
    const p = st.starts[k - 1];
    const above = st.text.slice(p, s).trimEnd();
    if (!(han ? /[\p{Script=Han},，、;；(（]$/u : /[\p{Ll},;]$/u).test(above)) return false;
    const e = k + 1 < st.starts.length ? st.starts[k + 1] : st.text.length;
    const ra = rectsOf(st, p, s), rb = rectsOf(st, s, e);
    if (ra.length !== 1 || !rb.length) return false;
    const a = ra[0], b = rb[0];
    const wa = a[2] - a[0], wb = b[2] - b[0];
    const fs = Math.max(1, b[3] - b[1]);
    const overlap = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    return a[1] - b[3] < 1.2 * fs && a[1] > b[1] && overlap > 0.5 * Math.min(wa, wb) && wa >= 0.6 * wb;
}

/** [a, b) without its spaces at either end. */
function trim(st: Stream, a: number, b: number): number[] {
    while (a < b && /\s/.test(st.text[a])) a++;
    while (b > a && /\s/.test(st.text[b - 1])) b--;
    return [a, b];
}

/** The area of [a, b): one rect per line, in reading order. */
function rectsOf(st: Stream, a: number, b: number): number[][] {
    const lines = new Map<number, number[]>();
    for (let t = a; t < b; t++) {
        const k = st.pos[t];
        if (k < 0) continue;
        const ch = st.chs[k];
        if (!/\S/.test(ch.c)) continue;
        const u = lines.get(ch.line);
        lines.set(ch.line, u ? [Math.min(u[0], ch.r[0]), Math.min(u[1], ch.r[1]), Math.max(u[2], ch.r[2]), Math.max(u[3], ch.r[3])] : ch.r.slice());
    }
    return Array.from(lines.values());
}

function textOf(st: Stream, a: number, b: number): string {
    return st.text.slice(a, b).replace(/­/g, "-");
}

function charIndexOf(st: Stream, a: number, b: number): number {
    for (let t = a; t < b; t++) if (st.pos[t] >= 0) return st.chs[st.pos[t]].i;
    return -1;
}

/** Text positions whose character's middle lies in one of `rects`. */
function under(st: Stream, rects: number[][]): number[] {
    const out: number[] = [];
    if (!rects.length) return out;
    const lo = Math.min(...rects.map((q) => q[1])) - 0.5, hi = Math.max(...rects.map((q) => q[3])) + 0.5;
    for (let t = 0; t < st.text.length; t++) {
        const k = st.pos[t];
        if (k < 0) continue;
        const p = centre(st.chs[k].r);
        if (p[1] < lo || p[1] > hi) continue;
        if (rects.some((q) => inBox(p, q, 0.5))) out.push(t);
    }
    return out;
}

/** Two areas cross: more than a point across, half the lower one's height. Neighbours on a
 *  line touch by a fraction of a point (kerning); they do not cross. */
function crosses(a: number[], b: number[]): boolean {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
    const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    return w > 1 && h > 0.5 * Math.min(a[3] - a[1], b[3] - b[1]);
}

function rects4(rs: ArrayLike<ArrayLike<number>> | null | undefined): number[][] {
    const out: number[][] = [];
    const n = rs ? Number(rs.length) || 0 : 0;
    for (let i = 0; i < n; i++) { const r = wvRect4(rs![i]); if (r) out.push(r); }
    return out;
}

// ---------------------------------------------------------------- the list

/** A name folded for comparison: small caps of the PUA (wvCbNorm), accents, case, and every
 *  mark that is no letter (hyphens, apostrophes, the soft hyphen of a joined line) gone. */
function nameKey(s: string): string {
    return wvCbNorm(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}]/gu, "");
}

/** A name's core: its words without the particles before it ("van der Veen" -> "veen"),
 *  unless it is particles only ("Le"). */
function coreKey(words: string[]): string {
    const ws = words.slice();
    while (ws.length > 1 && PARTICLES.has(ws[0].toLowerCase())) ws.shift();
    return nameKey(ws.join(""));
}

/** An entry's surnames, from its text before its year: "Billingham, J. & King, A. C.",
 *  "J. B. Keller and M. J. Miksis", "Keller JB, Miksis MJ". A segment of initials only is a
 *  given name; a segment with any other word (a title's) ends the list (`cut`). Without `titles`, a title in
 *  capitalised words is not looked for (titleStop): the year is chosen by the list read so. `whole`: cut there,
 *  and yet every author is read (the title stands in the last one's piece). */
function authorsOf(head: string, titles = true): { authors: string[]; etAl: boolean; cut: boolean; whole?: true } {
    let h = wvNameWhole(wvAccentsHome(head)).v.replace(/[--]/g, (c) => wvCbNorm(c));
    // An OCR text layer's list (Medwin et al. 1992, MJT 2026-12-05): an initial's stop moved
    // behind the comma, its letter glued to the name ("NystuenJ, .A.", "Longuet-HigginMs,. S."
    // -> "Nystuen, J.A.", "Longuet-Higgins, M. S."), and "and" glued to the next name
    // ("andProsperetti").
    // A name's last accent set on the initial after it ("NovicI\u0301 .", "DoreD\u0301 ,"): the initial goes.
    h = h.replace(/(?<=\p{Ll}\p{M}*)\p{Lu}\p{M}*(?=\s?(?:[.,]|$))/gu, (c) => (c.normalize("NFD").length > 1 ? " " : c));
    h = h.replace(/(\p{Ll})(\p{Lu})(\p{Ll}?),\s?\./gu, "$1$3, $2.").replace(/(?<![\p{L}])(and|und)(?=\p{Lu})/gu, "$1 ");
    const etAl = /(?<![\p{L}])et\s*al(?![\p{L}])/iu.test(h);
    h = h.replace(/(?<![\p{L}])et\s*al(?![\p{L}])\.?/giu, " ").replace(/\((?:eds?|ed\.)\)|(?<![\p{L}])eds?\.(?=\s|$)/giu, " ");
    const authors: string[] = [];
    let cut = false;
    const piece = h.split(/;|,|&|(?<![\p{L}])(?:and|und)(?![\p{L}])/u)[0], sole = soleAuthor(piece, false);
    if (sole) return { authors: [coreKey(sole)], etAl, cut: true, whole: true };
    // A name that only its title's stop ends (titleStop), here and below, is not called whole: what
    // is taken for a title may be more authors, and a list too short hides a right link (cite-year.ts).
    const titled = titles && !etAl ? soleAuthor(piece, true) : null;
    if (titled) return { authors: [coreKey(titled)], etAl, cut: true };
    let vancouver = false;
    for (const seg of h.split(/;|,|&|(?<![\p{L}])(?:and|und)(?![\p{L}])/u)) {
        // In a name set in capitals, an accented capital alone without its stop is the name's last
        // letter cut off by a spacing accent ("BAGU É", "BERBEROVI Ć", "QU ÉR É"), not an initial.
        const caps = !/\p{Ll}/u.test(seg);
        const initial = (w: string) => INITIAL.test(w) && !(caps && /^\p{Lu}\p{M}+$/u.test(w));
        let ws = seg.trim().split(/\s+/).filter((w) => /\p{L}/u.test(w) && !initial(w) && !NAME_SUFFIX.test(w));
        // Vancouver's initials without stops ("Keller JB"), beside a written name -- also the last
        // author's, before the stop that ends the list ("Driscoll MM, Nagel SR. 2011.", Annual
        // Reviews; read "nagelsr", every "Driscoll & Nagel 2011" was missed, MJT 2026-12-20).
        if (ws.some((w) => /\p{Ll}/u.test(w))) ws = ws.filter((w) => !/^\p{Lu}{1,3}\.?$/u.test(w));
        ws = ws.map((w) => w.replace(/^[([{"“]+|[)\]}"”:.]+$/gu, "")).filter(Boolean);
        if (!ws.length) continue;
        if (!ws.every(nameish)) { cut = true; break; }
        // The last author's title, in capitalised words, behind the name in the same piece.
        // Only after an author written so too, "Keller JB, Miksis M. Quiet Icing": not "Joe B. Keller, Mike AB. Miksis".
        const last = titles && vancouver && !etAl ? soleAuthor(seg, true) : null;
        if (last) return { authors: [...authors, coreKey(last)].slice(0, 40), etAl, cut: true };
        vancouver = /\p{Ll}\S*\s+\p{Lu}(?:[-‐]?\p{Lu}){0,2}\.?\s*$/u.test(seg.slice(-60));
        // Forty are kept; the rest are still read, so that a title after them is seen (`cut`; B15, 2026-12-26).
        if (authors.length < 40) authors.push(coreKey(ws));
    }
    return { authors, etAl, cut };
}

const ENTRY_YEAR = /(?<![\p{N}])(1[5-9]\d\d|20\d\d)([a-z](?![\p{L}]))?(?![\p{N}])/u;

const ENTRY_YEARS = new RegExp(ENTRY_YEAR.source, "gu");
/** Before a date that is not the work's: the day a page was looked at, a reprint, a first edition. */
const OTHER_DATE = /(?:accessed|retrieved|visited|viewed|consulted|republished|reprint(?:ed)?|first published|[ée]dition)[^()]{0,30}$/iu;

/** Is the four-digit number at `m` part of a page range or an identifier: "1920–1931",
 *  "pp. 1838", "arXiv:2006.12345", "1511: 09395", "doi:10.1016/j.jar.2014.05.001", "…/2014/…".
 *  Not after an initial: "P. 1971", "K.2011". */
function idNumber(t: string, m: RegExpExecArray): boolean {
    const before = t.slice(0, m.index), after = t.slice(m.index + m[0].length);
    if (/^\s?[-–—−‐±]\s?\d|^[./_]\w|^\s?:\s?\d{5}/u.test(after)) return true;
    if (/(?<![\p{L}])pp?\.?\s?$|\d\s?[–—−‐±-]\s?$|\d:\s?$/u.test(before)) return true;
    const word = (/\S*$/u.exec(before) || [""])[0];
    if (/^(?:\p{Lu}\.-?)+$/u.test(word)) return false;
    return /[\p{L}\d][./_-]$|\/|doi|arxiv/iu.test(word) || /(?:arxiv|doi)\s*:\s*$/iu.test(before);
}

/** The entry's year. Right after a complete list of authors it is the year, whatever comes
 *  later. Else the year in brackets, not the first number that looks like one: a page or a
 *  volume ("228, 1838 (2009)"), an arXiv number, a year in the title (over 400 entries
 *  of 587 papers read so, 2026-12-25). Without a bracket, the first that is no identifier. */
function entryYear(t: string): RegExpExecArray | null {
    const all = Array.from(t.matchAll(ENTRY_YEARS)) as RegExpExecArray[];
    if (all.length < 2) return all[0] || null;
    const first = all[0];
    // An author-date year: no digit before it, and after it a stop, a bracket or a title's
    // capital -- not the title's own words ("The 1918 storm") nor another number ("E 1955, 12").
    const before = entryHead(t, first), after = t.slice(first.index + first[0].length);
    if (!/\d/.test(before) && !idNumber(t, first) && /^(?![)\].,:;\s]*\d)(?:[)\].,:;]|\s*$|\s+[^\p{Ll}\s])/u.test(after)) {
        const head = authorsOf(before, false);
        if (head.authors.length && !head.cut) return first;
    }
    // "(2009)", but not an issue: "2011;369(1944):2219".
    const alone = (m: RegExpExecArray) => {
        const b = t.slice(0, m.index), a = t.slice(m.index + m[0].length);
        return b.endsWith("(") && a[0] === ")" && !(/\d\($/.test(b) && /^\)\s?[:,]\s?\d/.test(a));
    };
    // "(Springer, Berlin, 2003)", "(May 2003)": the year that closes a bracket; not a reprint's.
    const closes = (m: RegExpExecArray) => {
        const b = /\([^()]*$/u.exec(t.slice(0, m.index));
        return !!b && b[0] !== "(" && t[m.index + m[0].length] === ")" && !idNumber(t, m) && !OTHER_DATE.test(b[0]);
    };
    const plain = (m: RegExpExecArray) => !idNumber(t, m) && !OTHER_DATE.test(t.slice(Math.max(0, m.index - 40), m.index));
    return all.find(alone) || all.find(closes) || all.find(plain) || first;
}

/** The text before a year, without the bracket the year opens: "Smith, A.(1990)" would read "A.(" as a name. */
function entryHead(t: string, ym: RegExpExecArray): string {
    return wvTrimTrailing(t.slice(0, ym.index), WHITE_CHARS + "([");
}

function parseEntry(e: WvCfEntry): WvCfParsed {
    let t = String((e && e.text) || "");
    const lab = e && e.label ? String(e.label) : "";
    if (lab && t.startsWith(lab)) t = t.slice(lab.length);
    const ym = entryYear(t);
    // The authors stand before the first number that looks like a year, whichever the year is.
    const head = ENTRY_YEAR.exec(t);
    const { authors, etAl, cut, whole } = authorsOf(head ? entryHead(t, head) : t.slice(0, 160));
    return { n: lab ? wvRefLabelNum(lab) : null, authors, etAl, sure: !cut || !!whole, year: ym ? ym[1] : "", letter: ym && ym[2] ? ym[2] : "", pos: wvRefEntryPosition(e) };
}

function labelKindOf(e: WvCfEntry): WvRefLabel["kind"] | "" {
    if (e.labelKind) return e.labelKind;
    const l = String(e.label || "").trim();
    if (!l) return "";
    if (l[0] === "[") return "bracket";
    if (l[0] === "(" || l.endsWith(")")) return "paren";
    if (l.endsWith(".")) return "dot";
    return "bare";
}

/** The document's way of citing (plan 2.2), decided once. */
export function wvCfStyle(entries: ReadonlyArray<WvCfEntry>, zotero?: WvCfZoteroForms): WvCfStyle {
    const es = Array.isArray(entries) ? entries : [];
    if (es.length && wvRefsNumbered(es)) {
        const count = new Map<string, number>();
        for (const e of es) { const k = labelKindOf(e); if (k) count.set(k, (count.get(k) || 0) + 1); }
        let main: WvRefLabel["kind"] | "" = "", most = 0;
        for (const [k, c] of count) if (c > most) { main = k as WvRefLabel["kind"]; most = c; }
        const z = zotero || {};
        const raised = Number(z.raised) || 0, square = Number(z.square) || 0, round = Number(z.round) || 0;
        const superscript = main !== "bracket" && raised >= STYLE_MIN && raised > square && raised > round;
        // A list labelled "(1)" is cited by raised numbers in many chemistry journals: Zotero's own citations tell (B6, 2026-12-26).
        const parens = main === "paren" && !superscript;
        // A list labelled "1)" -- most of its paren labels without the opening bracket -- cites
        // "n)" after the word (closeCites), not "(n)"; also beside raised citations of Zotero's: a text layer raises some only.
        let close = 0;
        for (const e of es) if (labelKindOf(e) === "paren" && !/^\s*\(/.test(String(e.label || ""))) close++;
        const closeParen = main === "paren" && close * 2 > (count.get("paren") || 0);
        return { kind: superscript ? "superscript" : main === "bracket" ? "bracket" : parens ? "paren" : "numbered",
            numbered: true, brackets: !superscript, parens, closeParen, superscript, authorYear: false, labelKind: main };
    }
    const dated = es.filter((e) => ENTRY_YEAR.test(String((e && e.text) || ""))).length;
    const ay = es.length > 0 && dated * 2 > es.length;
    return { kind: ay ? "author-year" : "none", numbered: false, brackets: false, parens: false, closeParen: false, superscript: false, authorYear: ay, labelKind: "" };
}

/** Zotero's own citations over the WHOLE document by how their numbers are drawn: the places
 *  ref-cites read from the structure data's backRefs (`entry.cites`, lib/ref-list.ts with
 *  `opts.cites`; each place's `form`). wvCfStyle's input; never the pages loaded so far. */
export function wvCfZoteroForms(entries: ReadonlyArray<WvRefEntry>): WvCfZoteroForms {
    const out = { raised: 0, square: 0, round: 0, plain: 0 };
    for (const e of Array.isArray(entries) ? entries : []) {
        for (const c of (e && e.cites) || []) {
            // Zotero's only: the places Weavero's matcher found (lib/ref-cites-found.ts, R4) never
            // decide the style the matcher itself runs under.
            if (!c || (c as { found?: boolean }).found) continue;
            const f = c.form;
            if (f) out[f]++;
        }
    }
    return out;
}

/** A way of citing that Zotero has no citation of, read over the whole document
 *  (lib/ref-cites-found.ts wvRefProveStyle) and its citations' boxes, by page. */
export interface WvCfProven { style: WvCfStyle; boxes: ReadonlyMap<number, number[][]> }

/** Per list (the entries array the callers keep): its proven way of citing; null = looked for, none. */
const provenOf = new WeakMap<object, WvCfProven | null>();
export function wvCfSetProven(entries: ReadonlyArray<WvRefEntry>, v: WvCfProven | null): void { provenOf.set(entries, v); }
export function wvCfProvenOf(entries: ReadonlyArray<WvRefEntry>): WvCfProven | null | undefined { return provenOf.get(entries); }

/** The list prepared for the matcher under the document's own style: the reader's pages
 *  (modules/cite-zones.ts) and the "Cited on" places (lib/ref-cites-found.ts) read alike. */
export function wvCfDocFor(entries: ReadonlyArray<WvRefEntry>): WvCfDoc {
    const v = provenOf.get(entries);
    return v ? { ...wvCfPrepare(entries, v.style), proven: v.boxes } : wvCfPrepare(entries, wvCfStyle(entries, wvCfZoteroForms(entries)));
}

/** The list read once for every page of the document. */
export function wvCfPrepare(entries: ReadonlyArray<WvCfEntry>, style?: WvCfStyle): WvCfDoc {
    const es = Array.isArray(entries) ? entries : [];
    const parsed = es.map(parseEntry);
    const byLabel = new Map<number, number[]>();
    parsed.forEach((p, i) => {
        if (p.n === null) return;
        const a = byLabel.get(p.n);
        if (a) a.push(i); else byLabel.set(p.n, [i]);
    });
    return { style: style || wvCfStyle(es), entries: es, parsed, byLabel };
}

// ---------------------------------------------------------------- a page

type Push = (a: number, b: number, ix: number[], anchor: "text" | "link", names?: WvYearNames) => boolean;

/** One page: the citations to add, Zotero's false ones to hide, the object references. */
export function wvCfMatchPage(page: { pageIndex: number; chars: ArrayLike<WvCfChar> }, doc: WvCfDoc, overlays: ReadonlyArray<WvCfOverlay>, targets?: WvCfTargets): WvCfResult {
    const out: WvCfResult = { add: [], placed: [], hide: [], refs: [], pending: [], relink: [] };
    if (!page || !doc) return out;
    const pageIndex = Number(page.pageIndex);
    const ovs = Array.isArray(overlays) ? overlays : [];
    const ovRects = ovs.map((o) => rects4(o && o.rects));
    // The list's own boxes on this page: never a citation.
    const listBoxes: number[][] = [];
    for (const e of doc.entries) {
        for (const b of (e && e.rects) || []) {
            if (Number(b[0]) !== pageIndex) continue;
            const r = wvRect4([b[1], b[2], b[3], b[4]]);
            if (r) listBoxes.push(r);
        }
    }
    const st = stream(page.chars, listBoxes.length ? (r) => listBoxes.some((q) => inBox(centre(r), q, 0.5)) : undefined);
    if (!st.text) return out;

    let stAll: Stream | null = null;
    const all = () => stAll || (stAll = stream(page.chars, listBoxes.length ? (r) => listBoxes.some((q) => inBox(centre(r), q, 0.5)) : undefined, true));
    if (doc.style.numbered) out.hide = hideFalse(st, doc, ovs, ovRects, all);
    else if (doc.style.authorYear) out.hide = hideBareNames(st, doc, ovs, ovRects);
    // A proven citation of this list that Zotero sends to another list on the same pages (the next
    // article's "[3]" of a journal that sets several on a page): Weavero's instead.
    const proven = doc.proven && doc.proven.get(pageIndex);
    if (proven) {
        ovs.forEach((o, i) => {
            if (o && !o.added && o.type === "citation" && out.hide.indexOf(i) < 0 && (o.refTexts || []).length && !zoteroEntries(doc, o.refTexts).size
                && ovRects[i].some((r) => proven.some((q) => crosses(r, q)))) out.hide.push(i);
        });
    }
    // Author-year: Weavero's readings first, so a fuller one hides Zotero's under it (fullerReadings).
    let ay: AyCand[] | null = null;
    if (!doc.style.numbered && doc.style.authorYear) {
        const cands: AyCand[] = [];
        authorYear(st, doc, ovs, ovRects, (a, b, ix, anchor, names) => { cands.push({ a, b, ix, anchor, names }); return true; });
        // The characters under each overlay, read once for both: the page's text is gone through each time.
        const read: Array<number[] | undefined> = [];
        const on = (k: number): number[] => read[k] || (read[k] = under(st, ovRects[k]));
        out.hide.push(...yearsOfOthers(st, doc, ovs, on, cands, out.hide));
        out.hide.push(...fullerReadings(st, doc, ovs, on, cands, out.hide));
        ay = cands;
    }
    const hidden = new Set(out.hide);
    const blocked: number[][] = [];
    ovs.forEach((o, i) => {
        if (!o || o.added || hidden.has(i)) return;
        if (o.type === "citation" || (o.type === "internal-link" && o.source === "matched")) blocked.push(...ovRects[i]);
    });
    const taken: number[][] = [];
    const push: Push = (a0, b0, ix, anchor) => {
        const [a, b] = trim(st, a0, b0);
        const rects = rectsOf(st, a, b);
        if (!rects.length || !ix.length) return false;
        if (doc.proven && !rects.some((r) => (doc.proven!.get(pageIndex) || []).some((q) => crosses(r, q)))) return false;
        if (rects.some((r) => taken.some((q) => crosses(r, q)))) return false;
        if (rects.some((r) => blocked.some((q) => crosses(r, q)))) {
            // Zotero links a part of this citation: its other numbers are added (piecesLeft).
            if (!doc.style.numbered) return false;
            const over = ovs.map((o, i) => ({ o, rs: ovRects[i], i }))
                .filter(({ o, rs, i }) => o && !o.added && !hidden.has(i) && (o.type === "citation" || (o.type === "internal-link" && o.source === "matched")) && rects.some((r) => rs.some((q) => crosses(r, q))));
            let some = false;
            const left = piecesLeft(st, doc, a, b, ix, over);
            for (const p of left.linked) out.placed.push({ kind: "citation", rects: rectsOf(st, p.a, p.b), entryIndexes: p.ix, text: textOf(st, p.a, p.b), charIndex: charIndexOf(st, p.a, p.b), anchor: "link" });
            for (const p of left.free) {
                const own = rectsOf(st, p.a, p.b);
                if (!own.length || own.some((r) => blocked.some((q) => crosses(r, q)) || taken.some((q) => crosses(r, q)))) continue;
                taken.push(...own);
                out.add.push({ kind: "citation", rects: own, entryIndexes: p.ix, text: textOf(st, p.a, p.b), charIndex: charIndexOf(st, p.a, p.b), anchor });
                some = true;
            }
            return some;
        }
        taken.push(...rects);
        out.add.push({ kind: "citation", rects, entryIndexes: ix, text: textOf(st, a, b), charIndex: charIndexOf(st, a, b), anchor });
        return true;
    };
    if (doc.style.numbered) numbered(st, doc, push);
    else if (ay) for (const c of ay) push(c.a, c.b, c.ix, c.anchor);
    out.add.sort((p, q) => p.charIndex - q.charIndex);

    const citesAt: number[][] = [];
    ovs.forEach((o, i) => { if (o && !o.added && !hidden.has(i) && o.type === "citation") citesAt.push(...ovRects[i]); });
    const obj = objectRefs(st, ovs, ovRects, citesAt.concat(taken));
    out.pending = obj.pending;
    out.relink = obj.relink;
    out.refs = obj.linked.concat(wvCfResolve(obj.pending, targets)).sort((p, q) => p.charIndex - q.charIndex);
    return out;
}

/** A reference's key in the targets: an equation's number as it is; a figure's, a table's or a
 *  section's without a panel letter ("4" for "4b"), a figure's or a table's after its series
 *  ("S:1" for "Supplementary Fig. 1", "ED:2" for "Extended Data Fig. 2"; seriesKey). */
function refKey(r: { kind: WvCfRef["kind"]; number: string; series?: WvObjSeries }): string {
    if (r.kind === "equation") return r.number;
    return seriesKey(r.series, r.number.replace(/[a-z]$/, ""));
}

/** A number's key in its series: "S:1", "ED:2", or the number alone (the main series). */
function seriesKey(series: WvObjSeries | null | undefined, n: string): string {
    return series ? series + ":" + n : n;
}

/** Does a destination's FIRST box share a line with a caption's place (same page, the two boxes
 *  crossing)? The first box is what the preview shows (Zotero's, and the reader's net reads it):
 *  a block that starts on a body line above the caption is not on it (review of cites1205 at
 *  f6697dd4, 2026-12-05). */
function onCaption(d: WvCfPos, cap: WvCfPos): boolean {
    if (Number(d.pageIndex) !== Number(cap.pageIndex)) return false;
    const r = d.rects[0];
    return !!r && cap.rects.some((q) => crosses(r, q));
}

/** The references of `relink` (wvCfMatchPage) whose Zotero matched link is NOT on their figure's
 *  or table's caption, once the targets are known. Zotero 11's text matcher links "Fig. 1(d)" to
 *  another place the same text "1(d)" occurs (a body paragraph), never to Figure 1, and its box is
 *  smaller than the PDF's own link on the digits, so the hover, the click and the keys take it
 *  (pdf-view.js _getSelectableOverlay; upstream register #65). Per reference:
 *    (a) its caption known (one, `targets`) and the matched destination on it: kept (Zotero's link
 *        is right, its preview the caption);
 *    (b) else, with the caption known, the PDF's own link on the number: the matched link hidden,
 *        the PDF's link stretched over the whole reference (its point names the figure);
 *    (c) else, with the caption known: the matched link hidden, a link to the caption instead;
 *    (d) no caption known, or two of one number: kept -- no hide without proof.
 *  The links of (a) are listed in `onCaption`: the proof the reader's preview net trusts. */
export function wvCfPickLinks(relink: ReadonlyArray<WvCfRef> | null | undefined, targets: WvCfTargets | null | undefined): WvCfPick {
    const out: WvCfPick = { hide: [], stretch: [], link: [], onCaption: [] };
    if (!targets) return out;
    // One matched link over several numbers ("figs. 113, 114" in one box) goes only when every
    // one of them misses its caption: a number it serves right keeps it.
    const keep = new Set<number>();
    const off: Array<{ r: WvCfRef; cap: WvCfPos }> = [];
    for (const r of relink || []) {
        if (!r.matched || (r.kind !== "figure" && r.kind !== "table")) continue;
        const cap = targets[r.kind].get(refKey(r));
        const d = r.matched.dest;
        if (!cap) keep.add(r.matched.index);
        else if (d && onCaption(d, cap)) {
            keep.add(r.matched.index);
            if (out.onCaption.indexOf(r.matched.index) < 0) out.onCaption.push(r.matched.index);
        }
        else off.push({ r, cap });
    }
    for (const { r, cap } of off) {
        if (!r.matched || keep.has(r.matched.index)) continue;
        if (out.hide.indexOf(r.matched.index) < 0) out.hide.push(r.matched.index);
        if (r.own) {
            const s: WvCfRef = { kind: r.kind, rects: r.rects, number: r.number, text: r.text, charIndex: r.charIndex, linkIndex: r.own.index };
            if (r.own.dest) s.target = r.own.dest;
            out.stretch.push(s);
        }
        else out.link.push({ kind: r.kind, rects: r.rects, number: r.number, text: r.text, charIndex: r.charIndex, target: cap });
    }
    return out;
}

/** The unlinked references (`pending` of wvCfMatchPage) that `targets` resolve: copies with
 *  their target, one target or nothing. */
export function wvCfResolve(pending: ReadonlyArray<WvCfRef>, targets: WvCfTargets | null | undefined): WvCfRef[] {
    const out: WvCfRef[] = [];
    if (!targets) return out;
    for (const r of pending || []) {
        const m = targets[r.kind];
        const tgt = m ? m.get(refKey(r)) : null;
        if (tgt) out.push({ ...r, target: tgt });
    }
    return out;
}

// ---------------------------------------------------------------- numbered papers

/** The entries a citation's numbers name, each exactly one entry with a position; null if any
 *  does not. An entry of several works is one entry, a row per work (`part`): its number names
 *  them all (refslearn147, 2026-12-26: "[2]" without a link of Zotero's was no citation). */
function entriesFor(doc: WvCfDoc, nums: number[]): number[] | null {
    if (!nums.length) return null;
    const out: number[] = [];
    for (const n of nums) {
        const ix = doc.byLabel.get(n);
        if (!ix || !doc.parsed[ix[0]].pos || ix.some((i, k) => k > 0 && (i !== ix[k - 1] + 1 || !doc.entries[i].part))) return null;
        for (const i of ix) if (doc.parsed[i].pos && out.indexOf(i) < 0) out.push(i);
    }
    return out;
}

/** "a" or "a–b" (at most SPAN_MAX wide), written out; null when not one. */
function numberOrRange(p: string): number[] | null {
    // "2±7": a font whose dash reads as another sign (a journal of 2000, 2026-12-26); "2 ± 7" is a value and its error.
    const m = /^(\d{1,4})(?:(?:\s*[–—−‐-]\s*|±)(\d{1,4}))?$/u.exec(p.trim());
    if (!m) return null;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    if (b < a || b - a > SPAN_MAX) return null;
    const out: number[] = [];
    for (let k = a; k <= b; k++) out.push(k);
    return out;
}

/** A part of a citation, [a, b) in the page's text, and its entries. */
interface Piece { a: number; b: number; ix: number[] }

/** The numbers of the citation at [a, b) (its entries `ix`) that Zotero's citations over it
 *  (`over`) leave without a link: Zotero 11 often links one end of a list or a range only ("8" of
 *  "[3–8]", "34" of "[21, 34]"), and the whole citation was then given up, its other entries with
 *  no place at all (2026-12-25: 773 numbers in 77 of 587 papers; most behind a matched link). The citation has passed every
 *  check of a numbered one by then; nothing is read here that those checks have not. A piece is a
 *  run of free characters (`free`): its own numbers' entries, and a range's middle entries with
 *  its dash, where Zotero puts them too. Zotero's matched links (the PDF's own, on the numbers) count
 *  the same way when each lands on the entry its number names; those numbers are `linked`.
 *  Nothing at all when Zotero reads the place otherwise: a citation there that names none of
 *  these entries, a link that lands elsewhere. */
function piecesLeft(st: Stream, doc: WvCfDoc, a: number, b: number, ix: number[], over: ReadonlyArray<{ o: WvCfOverlay; rs: number[][] }>): { free: Piece[]; linked: Piece[] } {
    const none = { free: [], linked: [] };
    const done = new Set<number>(), covered = new Set<number>(), byLink = new Set<number>();
    for (const { o, rs } of over) {
        const ts = under(st, rs);
        if (o.type === "citation") {
            const z = zoteroEntries(doc, o.refTexts);
            if (!ix.some((i) => z.has(i))) return none;
            for (const i of z) done.add(i);
        }
        else {
            const n = /^\D*(\d{1,4})\D*$/u.exec(ts.map((t) => st.text[t]).join(""));
            const res = n && o.dest ? wvRefsCardResolve(doc.entries as WvRefEntry[], { pageIndex: o.dest.pageIndex, rects: o.dest.rects }, n[1]) : null;
            const i = res && res.how === "dest" && res.entry ? doc.entries.indexOf(res.entry) : -1;
            if (i < 0 || ix.indexOf(i) < 0) return none;
            done.add(i);
            byLink.add(i);
        }
        for (const t of ts) covered.add(t);
    }
    const items: Piece[] = [];
    const seen = new Set<number>();
    const put = (s: number, e: number, nums: number[]): boolean => {
        const es = nums.length ? entriesFor(doc, nums) : [];
        if (!es) return false;
        for (const i of es) seen.add(i);
        if (es.length) items.push({ a: s, b: e, ix: es });
        return true;
    };
    for (const m of st.text.slice(a, b).matchAll(/(\d{1,4})(?:(\]?\s*[–—−‐±-]\s*\[?)(\d{1,4}))?/gu)) {
        const s = a + m.index!, n = Number(m[1]);
        if (!put(s, s + m[1].length, [n])) return none;
        if (!m[3]) continue;
        const d = s + m[1].length, e = d + m[2].length, last = Number(m[3]);
        if (last < n || last - n > SPAN_MAX) return none;
        const inner: number[] = [];
        for (let k = n + 1; k < last; k++) inner.push(k);
        if (!put(d, e, inner) || (last > n && !put(e, e + m[3].length, [last]))) return none;
    }
    // The text holds more than the citation's numbers ("[3, p. 12]"): not read a second way.
    if (seen.size !== ix.length || !ix.every((i) => seen.has(i))) return none;
    const free = (s: number, e: number) => { for (let t = s; t < e; t++) if (covered.has(t)) return false; return true; };
    const out: Piece[] = [], linked: Piece[] = [];
    let end = -1;
    for (const it of items) {
        if (!free(it.a, it.b)) {
            // A number, not a range's middle on its dash; it may name several works of one entry (2026-12-26).
            if (/\d/.test(st.text[it.a]) && it.ix.some((i) => byLink.has(i))) linked.push(it);
            continue;
        }
        const es = it.ix.filter((i) => !done.has(i));
        if (!es.length) continue;
        const cur = out[out.length - 1];
        if (cur && free(end, it.a)) { cur.b = it.b; cur.ix.push(...es.filter((i) => cur.ix.indexOf(i) < 0)); }
        else out.push({ a: it.a, b: it.b, ix: es });
        end = it.b;
    }
    return { free: out.map((p) => { const [s, e] = trim(st, p.a, p.b); return { a: s, b: e, ix: p.ix }; }), linked };
}

/** "Ref. 48", "Refs. 3 and 4", "Refs. 12-14" on the line, in a paper whose citations are raised:
 *  the numbers, added (the word stays plain). Zotero 11 sent Wu et al. 2026's "Ref. 48" to a cut
 *  of its list holding entries 1 and 2 (volume 48; MJT 2026-12-20 22:30): hidden, then added here. */
const REF_WORD = /(?<![\p{L}])Refs?\.\s?(\d{1,4}(?:\s?(?:[,–—−‐-]|,?\s?and)\s?\d{1,4}){0,8})(?![\d.,]\d)/gu;
function refWord(st: Stream, doc: WvCfDoc, push: Push): void {
    const { text, marks } = st;
    for (const m of text.matchAll(REF_WORD)) {
        const b = m.index! + m[0].length, a = b - m[1].length;
        if (marks[a] === "u" || marks[a] === "d") continue;
        const nums: number[] = [];
        let ok = true;
        for (const p of m[1].split(/,?\s?and\s?|,/u)) { const ns = numberOrRange(p); if (!ns) { ok = false; break; } nums.push(...ns); }
        const ix = ok ? entriesFor(doc, nums) : null;
        if (ix) push(a, b, ix, "text");
    }
}

/** The numbers of a bracket's inside, "3, Thm. 2.1" -> [3]; null when it is no citation. */
function bracketNumbers(inner: string): number[] | null {
    const s = inner.trim().replace(/^(?:see(?:\s+also)?|e\.\s?g\.|cf\.)\s*,?\s*/iu, "");
    if (!s || /[/⁄]/u.test(s)) return null;
    const out: number[] = [];
    for (const group of s.split(";")) {
        const parts = group.split(",").map((p) => p.trim());
        if (!parts[0]) return null;
        let loc = false;
        for (let k = 0; k < parts.length; k++) {
            const p = parts[k];
            if (loc && /^[\d\s.–—−-]+$/u.test(p)) continue;
            const ns = loc ? null : numberOrRange(p);
            if (ns) { out.push(...ns); continue; }
            if (k > 0 && LOCATOR.test(p)) { loc = true; continue; }
            return null;
        }
    }
    return out.length ? out : null;
}

/** A math glyph within MATH_NEAR characters of [a, b) on its line. */
function mathNear(st: Stream, a: number, b: number, hiding = false): boolean {
    const k0 = st.pos[a];
    if (k0 < 0) return false;
    const line = st.chs[k0].line;
    const look = (from: number, step: number) => {
        let n = 0;
        for (let t = from; t >= 0 && t < st.text.length && n < MATH_NEAR; t += step) {
            const k = st.pos[t];
            if (k < 0) continue;
            if (st.chs[k].line !== line) return false;
            n++;
            if (MATH_FONT.test(st.chs[k].fn)) return true;
        }
        return false;
    };
    // To hide Zotero's own, a letter of the next clause is no sign ("as in [1, 2], u is the speed"; B3, 2026-12-26).
    return look(a - 1, -1) || (!(hiding && /^\s?[,.;:]?\s/.test(st.text.slice(b, b + 3))) && look(b, 1));
}

/** What stands right before the bracket at `a` glues it to a letter, a digit or a symbol ("A[2]", "f(2)"): no citation.
 *  Not a Chinese or Japanese character, which takes no space after it, nor a word, the bracket raised or after the
 *  word's stop ("walls^{[3]}", "walls.[3]"; B2, 2026-12-26). */
function glued(st: Stream, a: number): boolean {
    const prev = a > 0 ? st.text[a - 1] : "";
    if (!prev || /[\s(,;:"“'‘—–\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}。，、；：）」』]/u.test(prev)) return false;
    const word = AFTER_WORD.exec(st.text.slice(Math.max(0, a - 40), a));
    return !(word && st.text[a] === "[" && (st.marks[a] === "u" || /[.]$/.test(word[0])));
}

/** B6 and the object words: is the bracket or round bracket at [a, b) no citation? */
function refusedNumbered(st: Stream, a: number, b: number, inner: string): boolean {
    const text = st.text;
    if (glued(st, a)) return true;
    const before = text.slice(Math.max(0, a - 60), a);
    if (OBJ_BEFORE_PAREN.test(before) || MATH_BEFORE.test(before)) return true;
    const w = /(\p{L}+)\s*$/u.exec(before);
    const word = w ? w[1].toLowerCase() : "";
    if (INTERVAL_WORDS.has(word)) return true;
    if (INTERVAL_AFTER.has(word) && INTERVAL.test(inner)) return true;
    return mathNear(st, a, b);
}

/** A bracket in a list of brackets ("([-1,1], [0,1], [1,1])"): grid points, coordinates, when
 *  one of the brackets before it in the list holds no citation's numbers, or a 0 (no entry is
 *  numbered 0). Scorer 2026-12-04, Y5XSBBTJ p. 7: "[1,1]" was added as [1]. */
function inCoordinates(text: string, a: number): boolean {
    let end = a;
    for (let k = 0; k < 6; k++) {
        const m = /\[([^[\]]{0,80})\]\s*,\s*$/u.exec(text.slice(Math.max(0, end - 100), end));
        if (!m) return false;
        const ns = bracketNumbers(m[1]);
        if (!ns || ns.indexOf(0) >= 0) return true;
        end -= m[0].length;
    }
    return false;
}

/** A letter that is a word of its own after these ("vitamin D", "hepatitis C"), no symbol: joined to its word, one
 *  character for one, so that a raised number after it is read as after a word (B13, 2026-12-26). */
const wordLetter = (before: string): string => before.replace(/((?<!\p{L})(?:vitamins?|hepatitis|influenza))\s\p{L}(?=\s*$)/iu, "$1xx");

/** The text before a citation ends in a word of three letters or more, a stop or a bracket after it or not. */
export const AFTER_WORD = /\p{L}{3}[\p{L}’'"”)-]*[.,;:]?\s*$/u;

/** The character at `a` is the first of its line, or a gap of two characters or more is before it (an equation's
 *  number, as wvCfPageTargets knows one). */
function setApart(st: Stream, a: number): boolean {
    let p = a - 1;
    while (p >= 0 && st.pos[p] < 0) p--;
    const k = st.chs[st.pos[a]], prev = p >= 0 ? st.chs[st.pos[p]] : null;
    return !prev || prev.line !== k.line || k.r[0] - prev.r[2] >= 2 * k.fs;
}

function numbered(st: Stream, doc: WvCfDoc, push: Push): void {
    const { text, marks } = st;
    const style = doc.style;
    if (style.brackets) {
        // A range with a bracket on each number: "[3]–[5]" is 3, 4 and 5 (B10, 2026-12-26).
        const ranges: number[][] = [];
        for (const m of text.matchAll(/\[(\d{1,4})\]\s?[–—−‐-]\s?\[(\d{1,4})\]/gu)) {
            const a = m.index!, b = a + m[0].length, nums = numberOrRange(m[1] + "–" + m[2]);
            if (!nums || nums.length < 3 || refusedNumbered(st, a, b, m[1])) continue;
            const ix = entriesFor(doc, nums);
            if (ix && push(a, b, ix, "text")) ranges.push([a, b]);
        }
        for (const m of text.matchAll(/\[([^[\]]{1,80})\]/gu)) {
            const a = m.index!, b = a + m[0].length;
            if (ranges.some((q) => a >= q[0] && b <= q[1])) continue;
            const nums = bracketNumbers(m[1]);
            if (!nums || refusedNumbered(st, a, b, m[1])) continue;
            // A number twice ("[1,1]") or a 0 is no citation; nor a point of a list of points.
            if (new Set(nums).size !== nums.length || nums.indexOf(0) >= 0 || inCoordinates(text, a)) continue;
            const ix = entriesFor(doc, nums);
            if (ix) push(a, b, ix, "text");
        }
    }
    if (style.parens) {
        for (const m of text.matchAll(/\((\d{1,4}(?:\s*[,;–—−‐-]\s*\d{1,4})*)\)/gu)) {
            const a = m.index!, b = a + m[0].length;
            if (refusedNumbered(st, a, b, m[1])) continue;
            // An equation's number: at its line's right edge, nothing after it.
            const kEnd = st.pos[b - 1];
            // (In a proven style, not after a word: "the fission (1)" at a line's end. Nor a list or a range there: "on the
            // flow (1, 3)", while "a = b, c = d    (1, 2)" numbers two equations.)
            if (kEnd >= 0 && (b >= text.length || st.pos[b] < 0) && st.chs[kEnd].line !== lineAfter(st, b)
                && !((style.single || !ROUND_BARE.test(m[0])) && AFTER_WORD.test(text.slice(Math.max(0, a - 40), a)) && (style.single || !setApart(st, a)))) continue;
            const nums: number[] = [];
            let ok = true;
            for (const p of m[1].split(/[,;]/)) { const ns = numberOrRange(p); if (!ns) { ok = false; break; } nums.push(...ns); }
            const ix = ok ? entriesFor(doc, nums) : null;
            if (!ix) continue;
            // One number alone is an equation's tag (ROUND_BARE) unless "Ref." or its own
            // entry's author stands right before it ("Brown (3)"; ref-cites' REF_BEFORE and
            // NAME_BEFORE). Lists and ranges ("(1, 3)", "(2–4)") are no tags.
            if (ROUND_BARE.test(m[0]) && !style.single) {
                const before = text.slice(Math.max(0, a - 60), a);
                const nm = NAME_BEFORE.exec(before);
                const name = nm ? nameKey(nm[0].replace(/\s+et\s+al\.?\s*$/u, "")) : "";
                if (!REF_BEFORE.test(before) && !(name && doc.parsed[ix[0]].authors.indexOf(name) >= 0)) continue;
            }
            push(a, b, ix, "text");
        }
    }
    if (style.superscript) refWord(st, doc, push);
    if (style.closeParen) closeCites(st, doc, push);
    if (style.superscript) {
        const isUp = (t: number) => marks[t] === "u";
        for (let t = 0; t < text.length; t++) {
            if (!isUp(t) || !/\d/.test(text[t]) || (t > 0 && isUp(t - 1) && /[\d,;–—−‐±-]/u.test(text[t - 1]))) continue;
            let e = t;
            while (e < text.length && ((isUp(e) && /[\d,;–—−‐±-]/u.test(text[e])) || (text[e] === " " && isUp(e - 1) && isUp(e + 1) && /[\d,;–—−‐±-]/u.test(text[e + 1] || "")))) e++;
            let b = e;
            while (b > t && /[\s,;–—−‐±-]/u.test(text[b - 1])) b--;
            const a = t;
            t = e;
            const cite = text.slice(a, b);
            const nums: number[] = [];
            let ok = true;
            for (const p of cite.split(/[,;]/)) { const ns = numberOrRange(p); if (!ns) { ok = false; break; } nums.push(...ns); }
            if (!ok) continue;
            const w0 = Math.max(0, a - 80);
            const before = wordLetter(text.slice(w0, a));
            if (POWER_BEFORE.test(before) || OBJ_BEFORE_BARE.test(before)) continue;
            // A one-letter symbol before it: an exponent or an index ("t" + "1", "m" + "3").
            if (/(?:^|[^\p{L}])\p{L}\s*$/u.test(before)) continue;
            // One number with a capital glued after it: an isotope or a nuclide ("^{13}C",
            // "^{1}H NMR"), an address's mark ("^{1}College of Energy").
            if (nums.length === 1 && /^\p{Lu}/u.test(text[b] || "")) continue;
            // Garbled maths: a glyph drawn for a bracket ("hð1Þ", "pð1=3Þ"), a fraction's bar,
            // a charge ("3+"). Scorer 2026-12-04, E49NVBQD and UFSWSA99.
            if (/[ðÞ]/u.test(text[a - 1] || "") || /^[Þ=+−]/u.test(text[b] || "")) continue;
            // An author's affiliation marks (D3 strict; ref-cites' rule), on ANY page: a cover
            // page or a proceedings' front matter puts the byline on page 2 or 3 (scorer
            // 2026-12-04 re-score: E49NVBQD p. 2, FCUYMXLC p. 3, 11 marks added).
            if (byline(st, a, b, before)) continue;
            // A footnote's or an affiliation's own label, raised at the start of its line ("^{4}
            // Bollen K. A. (1989)", "^{1} State Key Laboratory", "^{1)} State Key Laboratory"): no place that cites it.
            if (st.lineStart.has(a) && /^\)?\s\p{Lu}/u.test(text.slice(b, b + 3))) continue;
            if (!canStand(before, marks.slice(w0, a), text.slice(b, b + 16), nums.length > 1, cite, true)) continue;
            const ix = entriesFor(doc, nums);
            if (ix) push(a, b, ix, "text");
        }
    }
}

/** A run of numbers closed by ")" at one place (closeCites): digits, OCR's "l" / "I" / "|" for
 *  1, commas, semicolons and dashes, a space around each. What stands between two characters
 *  can be read in ONE way only: while one space fitted two places, a table's row of numbers with
 *  no ")" after it took twice the time at each space (26 numbers 2 s, 40 never; review
 *  2026-12-18). 200 characters at most: no citation is longer. */
const CLOSE_RUN = /[\dIl|](?:(?:\s?[,;–—−‐-]\s?|\s{1,2})?[\dIl|]){0,200}\s?\)/uy;
/** An enumeration's next item ("as follows: 1) the size, 2) the speed") comes this close. */
const CLOSE_ENUM_SPAN = 300;
/** How far back an opening bracket left open refuses a "n)" (its close: "(x + 2)", "(see 3)"). */
const CLOSE_OPEN_BACK = 120;

/** Is a "(" left open in the CLOSE_OPEN_BACK characters before `a`, within its sentence? */
function openBefore(text: string, a: number): boolean {
    let depth = 0;
    for (let k = a - 1; k >= 0 && k >= a - CLOSE_OPEN_BACK; k--) {
        const c = text[k];
        if (c === ")") depth++;
        else if (c === "(") { if (!depth) return true; depth--; }
        else if (c === "." && /^\.\s+\p{Lu}/u.test(text.slice(k, k + 3))) return false;
    }
    return false;
}

/** "n)" papers (wvCfStyle closeParen): the list's "1) A. Moriyama ...", and in the text the same
 *  "n)" after the word or its stop, raised in print -- Japanese journals (Trans. ISIJ, Tetsu-to-
 *  Hagane). Read from the TEXT, raised or not: an OCR text layer draws most of them at the line's
 *  size and on its baseline, so neither Zotero (no raised citation) nor the marks see them
 *  (MJT 2026-12-11, Akao et al. 1980: "concerned.l - 4 )", "recognized, 5,6)", "Boult,7)",
 *  "Toda,9)", "Araki.3 )" -- one digit of the six marked raised). Never: inside a bracket left
 *  open before it ("(x + 2)", "(see Fig. 3)"), "(n)" (the parens rule's), a decimal's end
 *  ("0.5)"), an enumeration ("as follows: 1) ..., 2) ...", an item at a line's start), after an
 *  object word, a relation, a power or a one-letter symbol, nor where canStand says no citation
 *  stands. "S)" for 8 stays unread (5 or 8: no telling). */
function closeCites(st: Stream, doc: WvCfDoc, push: Push): void {
    const { text, marks } = st;
    let item = { n: 0, end: -1 };
    for (let t = 0; t < text.length; t++) {
        const c = text[t];
        if (!/[\dIl|]/.test(c)) continue;
        const prev = t > 0 ? text[t - 1] : "";
        // Inside a number, or a letter of a word ("total)", "Westerl-ing").
        if (/\p{N}/u.test(prev) || (!/\d/.test(c) && /[\p{L}\p{M}]/u.test(prev))) continue;
        CLOSE_RUN.lastIndex = t;
        const m = CLOSE_RUN.exec(text);
        if (!m) continue;
        const inner = m[0].slice(0, -1).trimEnd();
        // OCR's "l" for 1 only beside a real digit of the same run ("l - 4" for 1-4).
        if (!/\d/.test(inner)) continue;
        const nums: number[] = [];
        let ok = true;
        for (const p of inner.replace(/[Il|]/g, "1").split(/[,;]/)) { const ns = numberOrRange(p); if (!ns) { ok = false; break; } nums.push(...ns); }
        if (!ok) continue;
        const a = t, b = t + m[0].length;
        t = b - 1;
        const head = text.slice(0, a).trimEnd();
        const last = head.slice(-1);
        if (last === "(" || /\d[.,]$/.test(text.slice(Math.max(0, a - 2), a))) continue;
        // An enumeration: its first item after a colon, at a line's start or a sentence's, and
        // each next number close after it.
        const one = nums.length === 1;
        if (last === ":" || st.lineStart.has(a) || (one && nums[0] === 1 && /\.\s$/.test(text.slice(Math.max(0, a - 2), a)))) {
            if (one && nums[0] === 1) item = { n: 1, end: b };
            continue;
        }
        if (one && item.n && nums[0] === item.n + 1 && a - item.end < CLOSE_ENUM_SPAN) { item = { n: nums[0], end: b }; continue; }
        if (openBefore(text, a)) continue;
        const w0 = Math.max(0, a - 80);
        const before = text.slice(w0, a);
        if (OBJ_BEFORE_BARE.test(before) || OBJ_BEFORE_PAREN.test(before) || MATH_BEFORE.test(before) || POWER_BEFORE.test(before)) continue;
        if (/(?:^|[^\p{L}])\p{L}\s*$/u.test(before) || mathNear(st, a, b)) continue;
        let up = true;
        for (let k = a; k < b; k++) if (/\d/.test(text[k]) && marks[k] !== "u") up = false;
        // A number on the line, a word and a space before it, is a list in running text ("The
        // effects of 1) gas flow, 2) temperature and 3) pressure"): its first item never came
        // after a colon or a line start, so the enumeration above never caught the rest. An "n)"
        // citation follows its word's stop or comma ("Boult,7)", "recognized, 5,6)", "here. 8)"),
        // or is raised. A "1)" so refused starts the enumeration, as one after a colon does ("flow,
        // 2)" next is its item, not a citation). Merge review of citeparen, 2026-12-11.
        if (!up && /[\p{L}\p{M}]\s+$/u.test(before)) {
            if (one && nums[0] === 1) item = { n: 1, end: b };
            continue;
        }
        if (!canStand(before, marks.slice(w0, a), text.slice(b, b + 16), nums.length > 1, inner, up)) continue;
        const ix = entriesFor(doc, nums);
        if (ix) push(a, b, ix, "text");
    }
}

/** Is the raised group at [a, b) an author's affiliation mark in the byline ("Ningli Chen,^{1,2,a)}
 *  H. Chen,^{2,a)} and A. Amirfazli^{2,b)}", "Jane Doe^{1,2}, John Smith^{2}")? A name before it and
 *  another after it (its raised marks and separators passed over), or a line of names only up
 *  to it. ref-cites reads Zotero's places so (NAMES_BEFORE, NAMES_AFTER, namesOnly); the
 *  document-worker never marks the byline as furniture (scorer 2026-12-04: 49 additions in 13
 *  superscript papers). */
function byline(st: Stream, a: number, b: number, before0: string): boolean {
    const { text, marks } = st;
    // A name's own spelling in another script, in brackets after it ("Mette-Jane Thoranel
    // (奎艾达)^{1,a)}", "Zheyan Jin (金哲岩),^{1,2,a)}"), is passed over; so is a name's particle
    // ("Bruno G. G. da Costa ^{8},"). Scorer re-score 2026-12-04: 7 marks in 4 papers.
    const before = before0.replace(OTHER_SCRIPT, "");
    if (AFTER_DEGREE.test(before)) return true;
    if (!NAMES_BEFORE.test(before) && !NAMES_BEFORE_PARTICLE.test(before)) return false;
    // The footnote letters of a byline ("a)", "b)"), raised or not.
    const NOTE = /^[a-z]\)/u;
    let t = b;
    while (t < text.length && t < b + 20 && (marks[t] === "u" || /[\s,;*†‡§✉]/u.test(text[t]) || NOTE.test(text.slice(t, t + 2)))) t += NOTE.test(text.slice(t, t + 2)) ? 2 : 1;
    if (NAMES_AFTER.test(text.slice(t, t + 40))) return true;
    const [ls, le] = lineOf(st, a);
    let names = "", rest = "";
    for (let u = ls; u < le; u++) {
        if (marks[u] === "u") continue;
        if (u < a) names += text[u];
        else rest += text[u];
    }
    const bare = (s: string) => s.replace(OTHER_SCRIPT_ALL, " ").replace(/(?<![\p{L}])[a-z]\)/gu, " ");
    return namesOnly(bare(names)) && (!bare(rest).trim() || namesOnly(bare(names + " " + rest)));
}
/** A name's degree and titles before its mark ("Jane Doe, Ph.D., F.A.A.S.M.^{1,2}; John Smith"): Z2DCWZ8X
 *  p. 1, "1" added beside Zotero's false "2" (2026-12-25). The comma before it tells a title from
 *  "in his Ph.D.^{12}". */
const AFTER_DEGREE = /\p{L},\s*(?:Ph\.?\s?D|M\.?\s?D|M\.?\s?Sc|B\.?\s?Sc|M\.?P\.?H|Dr\.?\s?P\.?H)\.?(?:,\s*(?:\p{Lu}\.){2,})*[,;]?\s?$/u;
/** A bracket of another script's letters (a name written in Chinese), at the end of a text or anywhere. */
const OTHER_SCRIPT = /\s*\([^()\p{Script=Latin}\d]{1,16}\)\s*,?\s?$/u;
const OTHER_SCRIPT_ALL = /\([^()\p{Script=Latin}\d]{1,16}\)/gu;
/** NAMES_BEFORE with a name's particles between its parts ("Bruno G. G. da Costa "). */
const NAMES_BEFORE_PARTICLE = /\p{Lu}[\p{L}.’'-]*\s+(?:(?:\p{Lu}\.?|van|von|der|den|de|da|di|du|la|le|del|dos|das)\s+)+\p{Lu}[\p{L}’'-]+,?\s?$/u;

/** The line of the next character at or after text position `t` (-1 at the end). */
function lineAfter(st: Stream, t: number): number {
    for (let u = t; u < st.text.length; u++) if (st.pos[u] >= 0) return st.chs[st.pos[u]].line;
    return -1;
}

/** The labels a citation's references carry: each text's own label, else its entry's. */
function labelsOf(doc: WvCfDoc, refTexts: string[] | undefined): number[] {
    const out: number[] = [];
    for (const t of refTexts || []) {
        const l = wvRefListLabel(t);
        if (l) {
            out.push(l.n);
            // Two entries the structure data made one block: the second's label inside it
            // ("... (2022). 9Y. P. Chen et al., ..."; 23IE7YQX p. 1, Zotero's "9" on that block).
            for (const m of String(t).matchAll(INNER_LABEL)) out.push(Number(m[1]));
            continue;
        }
        const s = String(t || "").trim();
        const i = s ? doc.entries.findIndex((e) => String(e.text || "").trim() === s) : -1;
        const n = i >= 0 ? doc.parsed[i].n : null;
        if (n !== null) { out.push(n); continue; }
        // No entry's own text: the entries Zotero's cut of the list is made of (entriesInBlock).
        for (const j of entriesInBlock(doc, s)) { const m = doc.parsed[j].n; if (m !== null) out.push(m); }
    }
    return out;
}

/** Letters and digits of `s`, folded: what two cuts of one reference text share. */
function blockKey(s: string): string {
    return wvCbNorm(String(s || "")).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
/** An entry's head as a cut of Zotero's must hold it, and a cut's head as an entry must. */
const BLOCK_ENTRY_HEAD = 24, BLOCK_HEAD = 16;
const entryKeysOf = new WeakMap<WvCfDoc, string[]>();
/** The entries a reference text of Zotero's is cut from when it is no entry's own text: Zotero
 *  can cut a list in the wrong places, each of its "references" the tail of one entry and the
 *  head of the next (Wu et al. 2026, Phys. Fluids, labels glued to the names: "... Vol. 55.51M.-J.
 *  Ni, R. Munipalli, ..."; MJT 2026-12-20 22:30, its "Reynolds", "University" and "^14" linked to
 *  such cuts). An entry is in the cut when the cut holds the entry's head, or starts inside it. */
function entriesInBlock(doc: WvCfDoc, t: string): number[] {
    const k = blockKey(t);
    if (k.length < BLOCK_HEAD) return [];
    let keys = entryKeysOf.get(doc);
    if (!keys) {
        keys = doc.entries.map((e) => {
            let x = String((e && e.text) || "");
            const lab = e && e.label ? String(e.label) : "";
            if (lab && x.startsWith(lab)) x = x.slice(lab.length);
            return blockKey(x);
        });
        entryKeysOf.set(doc, keys);
    }
    const head = k.slice(0, BLOCK_HEAD);
    const out: number[] = [];
    keys.forEach((ek, i) => {
        if (ek.length >= BLOCK_ENTRY_HEAD && k.includes(ek.slice(0, BLOCK_ENTRY_HEAD))) out.push(i);
        else if (ek.length >= BLOCK_HEAD && ek.includes(head)) out.push(i);
    });
    return out;
}

/** Is one of `refTexts` no entry's own text but a cut holding several entries? Zotero's popup
 *  then shows the cut and its click lands at the cut's start, another entry's tail, even when
 *  the number is one of the entries in it (Wu et al. 2026, "^14" sent to a cut starting in
 *  entry 9; MJT 2026-12-20 22:30): hidden, and the number added by Weavero to its one entry. */
function cutOfSeveral(doc: WvCfDoc, refTexts: string[] | undefined): boolean {
    for (const t of refTexts || []) {
        const s = String(t || "").trim();
        if (!s || doc.entries.some((e) => String(e.text || "").trim() === s)) continue;
        // The works of one entry (`part`) are one: Zotero's reference is that entry whole.
        if (entriesInBlock(doc, s).filter((i, k, all) => !(doc.entries[i].part && k > 0 && all[k - 1] === i - 1)).length > 1) return true;
    }
    return false;
}

/** What may stand between a name and its citation's number or year: spaces, commas, "et al.",
 *  "and" / "&", a possessive, another name ("Keller &" / "Miksis (1983)"), "Ref." in a bracket. */
const NAME_GAP = /(?:\s+|,|et\s?al\.?|(?:and|und)(?![\p{L}])|&|['’]s(?![\p{L}])|\p{Lu}[\p{L}\p{M}'’-]*)/uy;
const NAME_GAP_MAX = 60;

/** Where the name ending at `b` stops being followed by name words: the next character's place. */
function afterNames(text: string, b: number): number {
    let p = b, names = 0;
    while (p < text.length && p - b <= NAME_GAP_MAX) {
        NAME_GAP.lastIndex = p;
        const m = NAME_GAP.exec(text);
        if (!m || !m[0].length) break;
        if (/^\p{Lu}/u.test(m[0]) && ++names > 3) break;
        p += m[0].length;
    }
    return p;
}

/** The numbers of the citation right after a name -- "Hand et al. [7]", "Chen et al.^35",
 *  "Smith (Ref. 4)" -- a raised run or a bracket opened there; null when none follows. */
function numbersAfterName(st: Stream, b: number): number[] | null {
    const { text, marks } = st;
    const p = afterNames(text, b);
    if (p >= text.length || p - b > NAME_GAP_MAX) return null;
    if (marks[p] === "u" && /\d/.test(text[p])) {
        let q = p;
        while (q < text.length && marks[q] === "u" && /[\d,;–—−‐-]/u.test(text[q])) q++;
        return Array.from(numbersIn(text.slice(p, q)));
    }
    const open = text[p];
    if (open !== "[" && open !== "(") return null;
    const q = text.indexOf(open === "[" ? "]" : ")", p);
    if (q < 0 || q - p > 40) return null;
    const inner = text.slice(p + 1, q).replace(/^\s*Refs?\.\s*/u, "");
    return /^\s*\d/.test(inner) ? Array.from(numbersIn(inner)) : null;
}

/** A year right after a name, as an author-year citation writes it: "Keller &" / "Miksis
 *  (1983)", "Lawrie's (1990)", "(Reynolds 1883", "Name et al. [2004]". */
function yearAfterName(st: Stream, b: number): boolean {
    const p = afterNames(st.text, b);
    return /^[([]?\s?(?:1[5-9]\d\d|20\d\d)(?![\p{N}])/u.test(st.text.slice(p, p + 8));
}

/** A label after an entry's closing stop, glued to its first author or followed by a stop. */
const INNER_LABEL = /[.)]\s+(\d{1,4})(?:\.\s*)?(?=\p{Lu})/gu;

/** A word canStand does not know as one, right before a raised group that would stand after
 *  a word: a symbol, a unit or a number there is an exponent's place, so Zotero's raised
 *  citation is plainly false; any other word is not ("Covid-19", "Shroom3", "3D", an acronym
 *  after prose: "posterior NP", "Burnaby, BC"). Hiding takes the plainly false only (plan 3;
 *  re-score 2026-12-04: 4 of 40 sampled hides were real citations, V4KUVSF4, B249UV7Z). */
function symbolBefore(before: string, marks: string, after: string, several: boolean, cite: string): boolean {
    // Re-score of this rule's first form: 15 of 40 sampled un-hidden pieces were exponents again
    // ("than " + "1" + " 4 lbf", "1.0cm" + "2", "AeV" + "2"): the cases below.
    const s0 = before.trimEnd();
    const tail = /[.,;:]{0,2}["”’»]*$/u.exec(s0)![0];
    const s = s0.slice(0, s0.length - tail.length).trimEnd();
    const m = /\S+$/u.exec(s);
    if (!m) return true;
    // The place refuses a citation whatever the word (a bar, a value after it): plainly false.
    // Only the word is replaced: the space after it tells "factor " + "1" + " 2" (a fraction).
    const end = m.index + m[0].length;
    if (!canStand(before.slice(0, m.index) + "word" + before.slice(end), marks.slice(0, m.index) + "pppp" + marks.slice(end), after, several, cite, true)) return true;
    // The word without the bracket or quote that opens it ("(ReF." + "191", LUA59RJ4).
    const tok = m[0].replace(/^[([“‘«"]+/u, "");
    if (!tok) return true;
    if (/[\p{Script=Greek}=+−×/^∼~≈<>{}|·()[\]∞∇∂$_*]/u.test(tok) || /^[\p{N}.,]+$/u.test(tok) || /^\p{L}[\p{N}′']*$/u.test(tok)) return true;
    if (SYMBOL_WORD.test(tok)) return true;
    // A relation or a bar after it: "fx" + "2" + " = 8 X 10", "cm" + "2" + "/Vs", "L2H " + "2" + "/[r2".
    if (/^\s?[=≈<>≤≥∼/]/u.test(after)) return true;
    // A number and a unit or a symbol ("1.0cm", "1-cm", "4.5V", "0.0554T", "27R", "2mV", "4pR";
    // not "3D", "2D", "10th"), a symbol with digits inside or after ("n3D", "Pn5s", "ft0", "lz5";
    // not "H2O", "Shroom3").
    const num = /^\p{N}([\p{N}.,]*)[-‐]?(\p{L}.*)$/u.exec(tok);
    if (num && (/[.,]/.test(num[1]) || SYMBOL_WORD.test(num[2]) || (/^\p{L}$/u.test(num[2]) && !/^[1-4][DK]$/u.test(tok))
        || (/^\p{Ll}/u.test(num[2]) && !/^(?:st|nd|rd|th)$/u.test(num[2])))) return true;
    if (/^(?=.*\p{Ll})\p{L}+\p{N}+\p{L}+$|^\p{Ll}{1,3}\p{N}+$/u.test(tok)) return true;
    // Two letters canStand refused ("Ma", a dimensionless number; a name passes it), or a
    // symbol written lower-upper ("nD").
    if (/^\p{Lu}\p{Ll}$|^\p{Ll}\p{Lu}$/u.test(tok)) return true;
    const prev = (/(\S+)\s*$/u.exec(s.slice(0, m.index)) || ["", ""])[1].replace(/[,;:]$/u, "");
    // After a symbol, a symbol ("F = ρe AeV" + "2").
    if (/[\p{Script=Greek}=+−×^∼≈∞∇∂]/u.test(prev)) return true;
    // Two characters: an acronym after prose ("posterior NP", "in 3D"), else a symbol ("K AA").
    if (Array.from(tok).length <= 2) return !/^\p{Ll}{2,}$|^\p{Lu}\p{Ll}{2,}$/u.test(prev);
    return false;
}
/** Units and functions, and a symbol with its subscript word ("Rmax", "Ueq"). */
const SYMBOL_WORD = /^(?:[cdkmnµμ]?m|[mµμn]?s|min|hr?|[mk]?g|[mkMG]?Pa|[mk]?J|[mµμ]?N|[mkM]?W|mol|m?[Ll]|[mk]?V|[mµμ]?A|[kMG]?Hz|rad|deg|rpm|ft|lbf?|dyn|bar|atm|K|°C?|sin|cos|tan|log|ln|exp|max|min|\p{L}(?:max|min|rms|eq|crit|tot|eff|ref))$/u;

/** Section 3: Zotero's false numbered citations. */
function hideFalse(st0: Stream, doc: WvCfDoc, ovs: ReadonlyArray<WvCfOverlay>, ovRects: number[][][], all?: () => Stream): number[] {
    const out: number[] = [];
    // The numbers' own overlays, by the text place they lie on, and the pieces between two numbers.
    const onDigit = new Map<Stream, Map<number, number[]>>();
    const between: { i: number; st: Stream; a: number; b: number }[] = [];
    ovs.forEach((o, i) => {
        if (!o || o.added || o.type !== "citation") return;
        // A citation of Zotero's on text the finder skips -- a caption, the page's furniture --
        // is judged on that text too (Wu et al. 2026: "Phys" and "Ref. 48" in a figure's
        // credit line, sent to wrong pieces of the list; MJT 2026-12-20 22:30). Nothing is added there.
        let st = st0;
        let ts = under(st, ovRects[i]);
        if (!ts.length && all) { st = all(); ts = under(st, ovRects[i]); }
        if (!ts.length) return;
        const { text, marks } = st;
        const digits = ts.filter((t) => /\d/.test(text[t]));
        if (digits.length) {
            let at = onDigit.get(st);
            if (!at) onDigit.set(st, at = new Map());
            for (const t of digits) { const l = at.get(t); if (l) l.push(i); else at.set(t, [i]); }
        }
        // The dash alone of "[3–5]", the comma alone of "3,5": judged with the numbers beside it, below.
        else if (ts.every((t) => LIST_MARK.test(text[t]))) { between.push({ i, st, a: ts[0], b: ts[ts.length - 1] + 1 }); return; }
        // A piece with the name only ("Hand et al.", B7) stays when its citation's number
        // follows it and names one of its references; a bare word is no citation in a numbered
        // paper (Wu et al. 2026: Zotero's "Reynolds" in "a wide range of Reynolds numbers",
        // "University" in the affiliations, "Phys" of "Cite as: Phys. Fluids", "Chen" of "Chen
        // et al.^35" sent to another entry; MJT 2026-12-20 22:30).
        if (!digits.length) {
            const nums = numbersAfterName(st, ts[ts.length - 1] + 1);
            if (!nums || !nums.length) { out.push(i); return; }
            const labels = labelsOf(doc, o.refTexts);
            if (labels.length && (cutOfSeveral(doc, o.refTexts) || !nums.some((n) => labels.indexOf(n) >= 0))) out.push(i);
            return;
        }
        const a = ts[0], b = ts[ts.length - 1] + 1;
        const d0 = digits[0], p1 = digits[digits.length - 1] + 1;
        // A later member of a list or a range that Zotero gave an overlay of its own ("2" of
        // "[1, 2]", "5" of "[3–5]", "22]" of "[19–22]", "31" of "[25e27,31]", its "e" a garbled
        // dash): inside the bracket opened before its group -- unless that bracket is no
        // citation's (an interval, "x ∈ [3, 4]"). Review 2026-12-04: such a piece failed
        // canStand ("...[1, " ends in a digit) and was hidden, its entry lost there.
        const head = text.slice(Math.max(0, d0 - 80), d0);
        let square = text.slice(a, b).includes("[") || /\[\s*$/.test(text.slice(Math.max(0, a - 2), a));
        let member = false;
        if (!square) {
            const sq = IN_SQUARE.test(head), rd = !sq && IN_ROUND_HEAD.test(head);
            if (sq || rd) {
                const o = d0 - head.length + head.lastIndexOf(sq ? "[" : "(");
                const close = text.indexOf(sq ? "]" : ")", p1);
                const c = close >= 0 && close - p1 < 80 ? close + 1 : p1;
                // Plainly no citation's bracket: glued to a symbol or a letter ("A[1, 2]",
                // "f(1, 2)"), after a relation ("x ∈ [3, 4]"), maths beside it. (Not B6's
                // interval words: "as in [1, 2]" holds Zotero's two citations.)
                const ok = !(glued(st, o) || MATH_BEFORE.test(text.slice(Math.max(0, o - 60), o)) || mathNear(st, o, c, true));
                if (sq) square = ok;
                else member = ok;
            }
        }
        const bracketed = square || member || /[[(]\s*$/.test(head);
        // (a) no "[" in a "[N]" paper, its digits raised, lowered or in a math font.
        if (doc.style.brackets && doc.style.labelKind === "bracket" && !square
            && digits.some((t) => marks[t] === "u" || marks[t] === "d" || MATH_FONT.test(st.chs[st.pos[t]].fn))) { out.push(i); return; }
        // (b) where no citation stands. A raised piece is read from the start of its raised
        // run: "alcohol" + "103,119–121" with an overlay on "119" stands after "alcohol".
        let p0 = d0;
        if (marks[d0] === "u") while (p0 > 0 && marks[p0 - 1] === "u" && /[\d,;–—−‐-]/u.test(text[p0 - 1])) p0--;
        const w0 = Math.max(0, p0 - 80);
        const before = wordLetter(text.slice(w0, p0));
        if (!bracketed) {
            const group = text.slice(p0, p1);
            const bm = marks.slice(w0, p0), after = text.slice(p1, p1 + 16), several = /\d\D+\d/.test(group), raised = marks[p0] === "u";
            // A raised piece where canStand finds no word before it stays unless that word is
            // plainly a symbol, a unit or a number (symbolBefore).
            // "2 MPa" + "2": a number and a unit canStand takes for a word, its vowel; an exponent (2026-12-26).
            const unit = raised && /^[23]$/.test(group.trim()) && /\d\s?(?:[kMG]?Pa|bar|atm|mol|rad|min)\s*$/u.test(before);
            if (unit || POWER_BEFORE.test(before) || (!canStand(before, bm, after, several, group, raised) && (!raised || symbolBefore(before, bm, after, several, group)))) { out.push(i); return; }
        }
        // (c) none of its digits names a label of its references, or its reference is a cut of
        // several entries (cutOfSeveral): Weavero's own citation of the number replaces it.
        const labels = labelsOf(doc, o.refTexts);
        if (labels.length && (cutOfSeveral(doc, o.refTexts) || !Array.from(numbersIn(text.slice(d0, p1))).some((n) => labels.indexOf(n) >= 0))) out.push(i);
    });
    // Zotero puts a range's middle entries on its dash ("3", "–" -> entry 4, "5"): their only
    // place. It stays while a number beside it is Zotero's citation and none beside it is hidden;
    // taking the dash away took the whole range off every entry's card (281 links in 7 of 587
    // papers, 2026-12-25). Where the numbers go or were never
    // linked, it goes too: Weavero's own citation of the range must not find it in its way.
    for (const { i, st, a, b } of between) {
        const { text } = st;
        let p = a - 1, q = b;
        while (p >= 0 && LIST_MARK_OR_SPACE.test(text[p])) p--;
        while (q < text.length && LIST_MARK_OR_SPACE.test(text[q])) q++;
        const at = onDigit.get(st);
        const beside = p >= 0 && q < text.length && /\d/.test(text[p]) && /\d/.test(text[q]) && at ? [...(at.get(p) || []), ...(at.get(q) || [])] : [];
        if (!beside.length || beside.some((j) => out.includes(j))) out.push(i);
    }
    return out;
}
/** What stands between the numbers of one citation. */
const LIST_MARK = /[,;–—−‐-]/u;
const LIST_MARK_OR_SPACE = /[\s,;–—−‐-]/u;

/** Author-year papers: Zotero's citations with no digit under them that are no author's name
 *  before a year -- a word of a title the text happens to share ("Reynolds number", MJT
 *  2026-12-20 22:30). Kept: a name a year or "et al." follows ("Keller &" / "Miksis (1983)",
 *  "Kolinski et al. showed": Weavero has nothing to put there, refrev141) that is an author of
 *  the entries its reference is (when they are known), never a title word. */
function hideBareNames(st: Stream, doc: WvCfDoc, ovs: ReadonlyArray<WvCfOverlay>, ovRects: number[][][]): number[] {
    const out: number[] = [];
    const { text } = st;
    ovs.forEach((o, i) => {
        if (!o || o.added || o.type !== "citation") return;
        const ts = under(st, ovRects[i]);
        if (!ts.length || ts.some((t) => /\d/.test(text[t]))) return;
        const e = ts[ts.length - 1] + 1;
        const dated = yearAfterName(st, e);
        if (!dated && !etAlAfter(text, ts[0], e)) { out.push(i); return; }
        const name = /\p{Lu}[\p{L}\p{M}'’-]*/u.exec(text.slice(ts[0], ts[ts.length - 1] + 1));
        if (!name) { out.push(i); return; }
        // A name of several words, its first a particle ("Van Dyke et al."): each of its beginnings.
        const words = (/^\p{Lu}[\p{L}\p{M}'’-]*(?:\s[\p{L}\p{M}'’-]+){0,3}/u.exec(text.slice(ts[0] + name.index, ts[0] + name.index + 60)) || [name[0]])[0].split(/\s/);
        const keys = PARTICLES.has(words[0].toLowerCase()) ? words.map((_w, k) => coreKey(words.slice(0, k + 1))) : [coreKey([name[0]])];
        const ents = zoteroEntries(doc, o.refTexts);
        // With no year, "et al." names the first author.
        if (ents.size && !Array.from(ents).some((j) => dated ? doc.parsed[j].authors.some((x) => keys.includes(x)) : keys.includes(doc.parsed[j].authors[0]))) out.push(i);
    });
    return out;
}

/** What follows "et al.," where the work cited is in no list: its title ("J. Smith et al.,
 *  Slow drops in a jar, manuscript in preparation") or its state. Not a sentence's comma
 *  ("Smith et al., the film"), nor the next name ("Smith et al., Liu et al. and"). */
const UNLISTED_AFTER = /^\.?\s?[,(]\s?(?:\p{Lu}\p{L}*\s(?!et\s|and\s)\p{Ll}|(?:unpublished|submitted|manuscript|personal|private|in\sprep))/u;

/** Is the name at [a, b) followed by "et al." (or ends in it), and is it no unlisted work? */
function etAlAfter(text: string, a: number, b: number): boolean {
    const m = /^\s?et\s?al(?!\p{L})/u.exec(text.slice(b, b + 8));
    if (!m && !/et\s?al\.?$/u.test(text.slice(a, b))) return false;
    const p = b + (m ? m[0].length : 0);
    return !UNLISTED_AFTER.test(text.slice(p, p + 40));
}

/** The entries a Zotero citation's references stand for: an entry's own text, else the entries
 *  a cut of the list holds (entriesInBlock). */
function zoteroEntries(doc: WvCfDoc, refTexts: string[] | undefined): Set<number> {
    const ents = new Set<number>();
    for (const t of refTexts || []) {
        const s = String(t || "").trim();
        const j = s ? doc.entries.findIndex((e) => String(e.text || "").trim() === s) : -1;
        if (j >= 0) ents.add(j); else for (const k of entriesInBlock(doc, s)) ents.add(k);
    }
    return ents;
}

interface AyCand { a: number; b: number; ix: number[]; anchor: "text" | "link"; names?: WvYearNames }

/** Author-year papers: Zotero's link on a citation's year that goes to a work the names before it
 *  are plainly not (lib/cite-year.ts), and its links on those names, hidden so that Weavero's
 *  reading takes their place. Never where another link stays in that place: the reading could not
 *  be added, and nothing would be left. A link on a name AND its year stays Zotero's, wherever it
 *  goes (fullerReadings; citename358, 2026-12-27). */
function yearsOfOthers(st: Stream, doc: WvCfDoc, ovs: ReadonlyArray<WvCfOverlay>, on: (k: number) => number[], cands: AyCand[], hide: number[]): number[] {
    const out: number[] = [];
    const all = ovs.map((_o, i) => i).filter((i) => ovs[i] && !ovs[i].added && !hide.includes(i));
    const cites = all.filter((i) => ovs[i].type === "citation" && on(i).length);
    const onText = (i: number) => on(i).map((t) => st.text[t]).join("");
    const digit = new Set(cites.filter((i) => /\d/.test(onText(i))));
    const years = cites.filter((i) => digit.has(i) && !/\p{Lu}|\p{L}{2}/u.test(onText(i)));
    for (const c of years.length ? cands : []) {
        const names = c.names, [a, b] = trim(st, c.a, c.b);
        const inside = (i: number) => on(i).every((t) => t >= a && t < b);
        const mine = years.filter(inside);
        if (!names || !mine.length) continue;
        const other = (i: number) => {
            const z = Array.from(zoteroEntries(doc, ovs[i].refTexts));
            return z.length > 0 && z.every((j) => !c.ix.includes(j) && wvYearOfAnother({ ...doc.parsed[j], text: String(doc.entries[j].text || "") }, names));
        };
        if (!mine.every(other)) continue;
        const here = all.filter((i) => (ovs[i].type === "citation" || (ovs[i].type === "internal-link" && ovs[i].source === "matched")) && on(i).some((t) => t >= a && t < b));
        if (here.every((i) => ovs[i].type === "citation" && inside(i) && (!digit.has(i) || mine.includes(i)))) out.push(...here.filter((i) => !out.includes(i)));
    }
    return out;
}

/** Author-year papers: Zotero's citations Weavero reads as a fuller citation over the same
 *  place, hidden so that Weavero's replaces them. Fuller: its span holds all of Zotero's and is
 *  longer ("Nagel 2011" in "Driscoll & Nagel 2011"), or it names fewer of Zotero's entries (the
 *  name "Kolinski" sent to Kolinski 2012, 2014a and 2014b in "Kolinski et al. (2012)": the year
 *  names one; MJT 2026-12-20, Josserand & Thoroddsen 2016). Only when Weavero's entries are
 *  Zotero's own: a reading that disagrees with Zotero's never replaces it (but for a year linked
 *  alone: yearsOfOthers), and a name with no year ("Kolinski et al. showed") keeps Zotero's list. */
function fullerReadings(st: Stream, doc: WvCfDoc, ovs: ReadonlyArray<WvCfOverlay>, on: (k: number) => number[], cands: AyCand[], hide: number[]): number[] {
    const out: number[] = [], fuller: number[][] = [];
    const done = new Set(hide);
    /** Does Zotero's citation `k`, with a digit under it, inside [a, b), name none of the reading's entries? */
    const stays = (k: number, c: AyCand, a: number, b: number): boolean => {
        const ts = on(k);
        if (!ts.length || ts[0] < a || ts[ts.length - 1] >= b || !ts.some((t) => /\d/.test(st.text[t]))) return false;
        const z = zoteroEntries(doc, ovs[k].refTexts);
        return !c.ix.every((j) => z.has(j));
    };
    ovs.forEach((o, i) => {
        if (!o || o.added || o.type !== "citation" || done.has(i)) return;
        const ts = on(i);
        if (!ts.length) return;
        const z = zoteroEntries(doc, o.refTexts);
        if (!z.size) return;
        const t0 = ts[0], t1 = ts[ts.length - 1];
        for (const c of cands) {
            const [a, b] = trim(st, c.a, c.b);
            if (a > t0 || b <= t1 || !c.ix.every((j) => z.has(j))) continue;
            if (a >= t0 && b <= t1 + 1 && c.ix.length >= z.size) continue;
            // Another of Zotero's in the same place that stays (its year sent elsewhere, "Novic" right and "2003" wrong)
            // keeps Weavero's reading out: hiding this one would leave the wrong one alone (B11, 2026-12-26).
            if (ovs.some((q, k) => k !== i && q && !q.added && q.type === "citation" && !done.has(k) && stays(k, c, a, b))) continue;
            out.push(i);
            fuller.push([a, b]);
            return;
        }
    });
    // The name of that same citation, sent by Zotero to another work of the author's ("Smith" to 2011, "2003" to
    // 2003 in "Smith 2003"): the year tells, and Weavero's reading takes the place of both.
    ovs.forEach((o, i) => {
        if (!o || o.added || o.type !== "citation" || done.has(i) || out.includes(i)) return;
        const ts = on(i);
        if (ts.length && !ts.some((t) => /\d/.test(st.text[t])) && fuller.some(([a, b]) => ts[0] >= a && ts[ts.length - 1] < b)) out.push(i);
    });
    return out;
}

// ---------------------------------------------------------------- author-year papers

interface Word { w: string; a: number; b: number }
/** One author's name as written, and what stands left of it: a comma, "&" / "and", or the
 *  start of the names. */
interface Seg { words: Word[]; left: "," | "&" | "stop" }
interface Group { segs: Seg[]; etAl: boolean }

/** A capitalised surname's own prefix before a capital ("McDonald", "MacIntyre", "DiMaggio"):
 *  never a word of its own. */
const NAME_PREFIX = /^(?:Mc|Mac|Fitz|Di|De|Du|Da|Le|La|Van|Von)$/u;

/** `s` with the spaces an OCR text layer lost put back (Medwin et al. 1992, MJT 2026-12-05):
 *  between a small and a capital letter ("seeNystuen", "BeforeSnyder"), before an "et al" glued
 *  to a name ("Pumphreyet al.", "Lemonetal."), around an "and" glued between two names
 *  ("PruppacherandPitter", "Pumphreyand Elmore" -- only before a capital, so "Bertrand (1990)"
 *  stays whole), after a stop before a word ("1.1mm.BeforeSnyder"). `map[i]`: the position in
 *  `s` of the copy's character i (an added space takes the next character's). */
function looseText(s: string): { v: string; map: number[] } {
    const at = new Set<number>();
    for (const m of s.matchAll(/\p{Ll}(?=\p{Lu})/gu)) {
        const p = m.index! + 1;
        let q = p - 1;
        while (q > 0 && /\p{Ll}/u.test(s[q - 1])) q--;
        if (q > 0 && /\p{Lu}/u.test(s[q - 1]) && NAME_PREFIX.test(s.slice(q - 1, p))) continue;
        at.add(p);
    }
    const add = (re: RegExp) => { for (const m of s.matchAll(re)) at.add(m.index! + m[0].length); };
    add(/\p{Ll}(?=et\s?al(?![\p{L}]))/gu);
    add(/\p{Ll}(?=and(?:\p{Lu}|\s+\p{Lu}))/gu);
    add(/(?<![\p{L}])and(?=\p{Lu})/gu);
    add(/\p{Ll}and(?=\p{Lu})/gu);
    add(/\p{L}\.(?=\p{Lu}\p{Ll})/gu);
    let v = "";
    const map: number[] = [];
    for (let i = 0; i < s.length; i++) {
        if (at.has(i)) { v += " "; map.push(i); }
        v += s[i];
        map.push(i);
    }
    map.push(s.length);
    return { v, map };
}

/** The names before `end` (exclusive), nearest first (segs[0] is the last author written).
 *  `loose`: read with the spaces an OCR layer lost put back (looseText); positions stay the
 *  text's own. */
function readNames(text: string, end: number, loose = false): Group {
    const lo = Math.max(0, end - NAME_BACK);
    const toks: Array<{ kind: "etal" | "conn" | "word" | "comma" | "stop"; a: number; b: number; w: string }> = [];
    const raw = text.slice(lo, end);
    // An accent the PDF set before its letter, back on it (lib/accent-apart.ts, linkentry144).
    const H = wvNameWhole(wvAccentsHome(raw));
    const L = loose ? looseText(H.v) : null;
    const from = (k: number) => H.map[L ? L.map[k] : k];
    for (const m of (L ? L.v : H.v).matchAll(NAME_TOK)) {
        const kind = m[1] ? "etal" : m[2] ? "conn" : m[3] ? "word" : m[4] ? "comma" : "stop";
        const i = m.index!, j = i + m[0].length;
        // A token never ends on an added space: its last character maps to the text's own.
        toks.push({ kind, a: lo + from(i), b: lo + from(j - 1) + 1, w: m[0] });
    }
    let i = toks.length - 1;
    let etAl = false;
    if (i >= 0 && toks[i].kind === "etal") { etAl = true; i--; }
    const segs: Seg[] = [];
    let cur: Word[] = [];
    let lastSep: "," | "&" | "" = "";
    for (; i >= 0; i--) {
        const t = toks[i];
        // Initials before a surname: "J. B. Lawrie & A. C. King (1991)" read as King alone (B4, 2026-12-26).
        if (cur.length && lastSep === "" && ((t.kind === "word" && INITIAL.test(t.w)) || (t.kind === "stop" && t.w === "." && i > 0 && /^\p{Lu}\p{M}*$/u.test(toks[i - 1].w)))) continue;
        if (t.kind === "word" && nameish(t.w)) {
            if (cur.length >= WORDS_MAX) break;
            cur.unshift({ w: t.w, a: t.a, b: t.b });
            lastSep = "";
            continue;
        }
        if (t.kind === "comma" || t.kind === "conn") {
            const sep = t.kind === "conn" ? "&" : ",";
            if (!cur.length) {
                // ", and" / ", &": the comma before the connector belongs to it.
                if (sep === "," && lastSep === "&") continue;
                break;
            }
            segs.push({ words: cur, left: sep });
            cur = [];
            lastSep = sep;
            if (segs.length >= SEGS_MAX) break;
            continue;
        }
        break;
    }
    if (cur.length) segs.push({ words: cur, left: "stop" });
    // A comma or "and" with no name before it belongs to the sentence.
    else if (segs.length) segs[segs.length - 1].left = "stop";
    return { segs, etAl };
}

/** Do the first `k` names of `g` (from the year) agree with entry `p`: the position in the
 *  first author's words where the name starts (a suffix of them: "In Lawrie"), or -1. */
function agrees(p: WvCfParsed, g: Group, k: number): number {
    const segs = g.segs;
    if (g.etAl) {
        if (k !== 1 || !(p.authors.length >= 3 || (p.etAl && p.authors.length >= 1))) return -1;
    }
    else if (p.authors.length !== k && !(p.etAl && p.authors.length < k && p.authors.length > 0)) return -1;
    for (let m = 1; m < k; m++) {
        if (m >= p.authors.length) break;
        if (coreKey(segs[k - 1 - m].words.map((x) => x.w)) !== p.authors[m]) return -1;
    }
    const ws = segs[k - 1].words.map((x) => x.w);
    for (let j = ws.length - 1; j >= 0; j--) {
        if (coreKey(ws.slice(j)) !== p.authors[0]) continue;
        while (j > 0 && PARTICLES.has(ws[j - 1].toLowerCase())) j--;
        return j;
    }
    return -1;
}

/** The entries a group of names and a year (with its letters) cite: exactly one per letter,
 *  or null. The largest group that agrees with some entry decides (B5); a tie there is
 *  settled by the year's link (`linkIx`) or gives nothing. `seen.agreed` is set when some entry
 *  agreed, whatever the answer (a tie is no reason to read the names another way). */
function matchGroup(doc: WvCfDoc, g: Group, year: string, letters: string[], linkIx: number, seen?: { agreed: boolean }): { ix: number[]; start: number; anchor: "text" | "link"; k: number } | null {
    const segs = g.segs;
    if (!segs.length) return null;
    const want = letters.length ? letters : [""];
    for (let k = g.etAl ? 1 : segs.length; k >= 1; k--) {
        // A citation never starts after "&" / "and".
        if (segs[k - 1].left === "&") continue;
        const ix: number[] = [];
        let start = -1, any = false, anchor: "text" | "link" = "text";
        for (const l of want) {
            const hits: Array<{ i: number; j: number }> = [];
            doc.parsed.forEach((p, i) => {
                if (!p.pos || p.year !== year || (l && p.letter !== l)) return;
                const j = agrees(p, g, k);
                if (j >= 0) hits.push({ i, j });
            });
            if (!hits.length) { ix.length = 0; break; }
            any = true;
            if (seen) seen.agreed = true;
            let hit = hits.length === 1 ? hits[0] : null;
            if (!hit) {
                hit = hits.find((h) => h.i === linkIx) || null;
                if (!hit) return null;
            }
            if (hit.i === linkIx) anchor = "link";
            if (ix.indexOf(hit.i) < 0) ix.push(hit.i);
            if (start < 0) start = segs[k - 1].words[hit.j].a;
        }
        if (ix.length === want.length) return { ix, start, anchor, k };
        if (any) return null;
    }
    return null;
}

/** A loose reading's start moved past a small word the lost space glued to the name: the French
 *  "de" of "deMacIntyre(1972)" is no particle of it (corpus, a thesis) -- unless the entry's own
 *  text starts with that word ("deLeeuwetal., 2000" for "de Leeuw, G., ..."). */
function gluedStart(g: Group, start: number, entryText: string): number {
    const head = entryText.trim().toLowerCase();
    for (const s of g.segs) {
        let j = s.words.findIndex((w) => w.a === start);
        if (j < 0) continue;
        while (j + 1 < s.words.length && /^\p{Ll}/u.test(s.words[j].w) && s.words[j + 1].a === s.words[j].b && !head.startsWith(s.words[j].w.toLowerCase())) j++;
        return s.words[j].a;
    }
    return start;
}

function refusedYear(text: string, ya: number, ye: number): boolean {
    if (/^\s*[–—−‐-]\s*\d/u.test(text.slice(ye, ye + 4))) return true;
    const before = text.slice(Math.max(0, ya - 40), ya);
    return YEAR_REFUSE.some((re) => re.test(before));
}

function authorYear(st: Stream, doc: WvCfDoc, ovs: ReadonlyArray<WvCfOverlay>, ovRects: number[][][], push: Push): void {
    const text = st.text;
    // The PDF's links with a destination (the year's link, cases 5 and 6).
    const links = ovs.map((_o, i) => i).filter((i) => ovs[i] && !ovs[i].added && ovs[i].type === "internal-link" && ovs[i].dest && ovRects[i].length);
    const linkEntry = (t: number): number => {
        const k = st.pos[t];
        if (k < 0 || !links.length) return -1;
        const p = centre(st.chs[k].r);
        for (const i of links) {
            if (!ovRects[i].some((q) => inBox(p, q, 0.5))) continue;
            const d = ovs[i].dest!;
            const res = wvRefsCardResolve(doc.entries as WvRefEntry[], { pageIndex: d.pageIndex, rects: d.rects }, "");
            const e = res && res.entry;
            return e ? doc.entries.indexOf(e) : -1;
        }
        return -1;
    };
    let prev: { end: number; group: Group | null; narrative: boolean } | null = null;
    for (const m of text.matchAll(YEAR_RX)) {
        const ya = m.index!, ye = ya + m[0].length;
        // Glued to a letter: only to a capitalised word, a name whose space was lost ("Yarin2006").
        if (ya > 0 && /\p{L}/u.test(text[ya - 1]) && !GLUED_NAME.test(text.slice(Math.max(0, ya - 40), ya))) { prev = null; continue; }
        if (refusedYear(text, ya, ye) && !(prev && /^\s*,\s*$/.test(text.slice(prev.end, ya)))) { prev = null; continue; }
        const year = m[1];
        const letters = (m[2] || "").replace(/[\s,]/g, "").split("").filter(Boolean);
        const linkIx = linkEntry(ya);
        let group: Group | null, narrative: boolean, member = false, nameEnd = -1;
        if (prev && prev.group && /^\s*,\s*$/.test(text.slice(prev.end, ya))) {
            // A run of years after one group: "(2000, 2002)", "(Smith 2001, 2003; ...)".
            group = prev.group;
            narrative = prev.narrative;
            member = true;
        }
        else {
            let k = ya;
            while (k > 0 && text[k - 1] === " ") k--;
            narrative = text[k - 1] === "(" || text[k - 1] === "["; // "Name et al. [2004]" (refrev141)
            nameEnd = narrative || text[k - 1] === "," ? k - 1 : k;
            while (nameEnd > 0 && text[nameEnd - 1] === " ") nameEnd--;
            // A possessive: "Lawrie's (1990)".
            if (narrative && /['’]s$/u.test(text.slice(Math.max(0, nameEnd - 2), nameEnd))) nameEnd -= 2;
            group = readNames(text, nameEnd);
        }
        prev = { end: ye, group, narrative };
        if (!group) continue;
        const seen = { agreed: false };
        let got = matchGroup(doc, group, year, letters, linkIx, seen);
        let start = got ? got.start : -1;
        // No entry agrees with the names as written: read them again with the spaces an OCR
        // layer lost put back ("Pumphreyet al., 1989", "byMedwinandBeaky(1989)"). Exactly one
        // entry or nothing still decides; a run's later years follow the reading that matched.
        if (!got && !member && !seen.agreed && nameEnd >= 0) {
            const g2 = readNames(text, nameEnd, true);
            got = matchGroup(doc, g2, year, letters, linkIx);
            if (got) {
                prev.group = g2;
                start = gluedStart(g2, got.start, String((doc.entries[got.ix[0]] && doc.entries[got.ix[0]].text) || ""));
            }
        }
        if (!got) continue;
        let end = ye;
        if (narrative) { const c = /^\s*[)\]]/.exec(text.slice(ye, ye + 3)); if (c) end += c[0].length; }
        const g = prev.group || group, first = got.start;
        const names = { keys: g.segs.slice(0, got.k).reverse().map((s) => coreKey(s.words.filter((w) => w.a >= first).map((w) => w.w))), etAl: g.etAl, before: text.slice(Math.max(0, first - 40), first) };
        push(member ? ya : start, end, got.ix, got.anchor, names);
    }
}

// ---------------------------------------------------------------- figures, tables, equations, sections

function objKind(word: string): WvCfRef["kind"] {
    if (/^\p{Script=Han}/u.test(word)) return /[图圖図]/u.test(word) ? "figure" : word === "表" ? "table" : "equation";
    const w = word.toLowerCase();
    return w.startsWith("fig") ? "figure" : w.startsWith("tab") ? "table" : w.startsWith("eq") ? "equation" : "section";
}

/** An overlay's destination as a position, or null. */
function destOf(o: WvCfOverlay): WvCfPos | null {
    const d = o.dest;
    return d ? { pageIndex: Number(d.pageIndex), rects: rects4(d.rects) } : null;
}

/** The numbers of a reference's list from `t` on ("2 and 4b", "(1)–(3)"), `sep` what stands before
 *  each (lib/doc-mentions.ts reads the structure's text with it too). */
export function wvCfItemsAt(text: string, t: number, item: RegExp, sep: RegExp, han: boolean, unit = UNIT_AFTER): Array<{ a: number; b: number; num: string; sep: string }> {
    const items: Array<{ a: number; b: number; num: string; sep: string }> = [];
    for (let s = ""; ;) {
        const im = item.exec(text.slice(t, t + 24));
        if (!im) return items;
        const num = im[1] || im[2] || "";
        // A value with its unit ("section 2 mm below", "table 1 m wide"): no reference.
        if (!/^[(（]/u.test(im[0]) && unit.test(text.slice(t + num.length, t + num.length + 8))) return items;
        if (han && HAN_COUNT.test(text.slice(t + im[0].length, t + im[0].length + 3))) return items;
        items.push({ a: t, b: t + im[0].length, num, sep: s });
        t += im[0].length;
        const m = sep.exec(text.slice(t, t + 8));
        if (!m || !item.test(text.slice(t + m[0].length, t + m[0].length + 24))) return items;
        t += m[0].length;
        s = m[0];
    }
}

/** The page's figure / table / equation / section references: `linked` (a PDF link on part
 *  of it, stretched; its target the link's), `pending` (no link: a target to find) and
 *  `relink` (a figure or table whose number carries Zotero's 'matched' link: wvCfPickLinks). */
function objectRefs(st: Stream, ovs: ReadonlyArray<WvCfOverlay>, ovRects: number[][][], blocked: number[][]): { linked: WvCfRef[]; pending: WvCfRef[]; relink: WvCfRef[] } {
    const out: WvCfRef[] = [], pending: WvCfRef[] = [], relink: WvCfRef[] = [];
    const text = st.text;
    const links = ovs.map((_o, i) => i).filter((i) => ovs[i] && !ovs[i].added && ovs[i].type === "internal-link" && ovRects[i].length);
    const words = Array.from(text.matchAll(OBJ_WORD), (m) => ({ m, han: false }));
    if (/\p{Script=Han}/u.test(text)) for (const m of text.matchAll(HAN_WORD)) words.push({ m, han: true });
    for (const { m, han } of words) {
        const wa = m.index!;
        const kind = objKind(m[0]);
        // A cross-section, a test section: no section of the paper.
        if (kind === "section" && NOT_SECTION.test(text.slice(Math.max(0, wa - 10), wa))) continue;
        // "Supplementary Fig. 1", "Extended Data Fig. 2": another series than the main figures,
        // its words where the reference starts (review of cites1205, 2026-12-05).
        const back = Math.max(0, wa - 40);
        const sb = kind === "figure" || kind === "table" ? wvObjSeriesBefore(text.slice(back, wa)) : null;
        // "Supplementary Eq. (2)": no target is known in that series, and the paper's own Eq. (2) is another (B8, 2026-12-26).
        if ((kind === "equation" || kind === "section") && wvObjSeriesBefore(text.slice(back, wa))) continue;
        const start = sb ? back + sb.at : wa;
        const ITEM = han ? (kind === "equation" ? HAN_EQ : HAN_ITEM) : kind === "equation" ? ITEM_EQ : kind === "table" ? ITEM_TAB : kind === "section" ? ITEM_SECTION : ITEM_OBJ;
        const SEP = han ? HAN_SEP : ITEM_SEP;
        let t = wa + m[0].length;
        if (text[t] === " ") t++;
        const items = wvCfItemsAt(text, t, ITEM, SEP, han);
        if (!items.length) continue;
        // A caption itself: "Figure 3." / "Supplementary Figure 1." starting its line -- not a body
        // line wrapped there.
        if (st.lineStart.has(start) && /^\s?[.:|]/.test(text.slice(items[0].b, items[0].b + 2)) && !wrapped(st, start)) continue;
        if (han && st.lineStart.has(wa) && !!wvHanCaption(text.slice(wa, wa + 40)) && !wrapped(st, wa, true)) continue;
        items.forEach((it, n) => {
            const [a, b] = trim(st, n === 0 ? wa : it.a, it.b);
            const rects = rectsOf(st, a, b);
            if (!rects.length || rects.some((r) => blocked.some((q) => crosses(r, q)))) return;
            const ref: WvCfRef = { kind, rects, number: kind === "section" || /^[IVXL]+$/.test(it.num) ? it.num : it.num.toLowerCase(), text: textOf(st, a, b), charIndex: charIndexOf(st, a, b) };
            if (sb) ref.series = sb.series;
            // The number's characters under a link: that link's target, the area the whole reference.
            const digits: number[][] = [], figure = /^[IVXL]+$/.test(it.num) ? /[IVXL]/ : /[\d.]/;
            for (let u = it.a; u < it.b; u++) if (st.pos[u] >= 0 && figure.test(text[u])) digits.push(centre(st.chs[st.pos[u]].r));
            const onDigits = (i: number) => digits.some((p) => ovRects[i].some((q) => inBox(p, q, 0.5)));
            const li = links.find(onDigits);
            if (li !== undefined) {
                // Zotero's text-matcher link and the PDF's own on the number, for wvCfPickLinks
                // (whatever the stretch below does: a matched link over the whole item too).
                if (kind === "figure" || kind === "table") {
                    const mi = links.find((i) => ovs[i].source === "matched" && onDigits(i));
                    if (mi !== undefined) {
                        const oi = links.find((i) => ovs[i].source !== "matched" && onDigits(i));
                        const rl: WvCfRef = { ...ref, matched: { index: mi, dest: destOf(ovs[mi]) } };
                        if (oi !== undefined) rl.own = { index: oi, dest: destOf(ovs[oi]) };
                        relink.push(rl);
                    }
                }
                const all: number[][] = [];
                for (let u = a; u < b; u++) if (st.pos[u] >= 0 && /\S/.test(st.chs[st.pos[u]].c)) all.push(centre(st.chs[st.pos[u]].r));
                // A link over all of it is fine as it is ("figure 7", case 7).
                if (all.every((p) => ovRects[li].some((q) => inBox(p, q, 0.5)))) return;
                ref.linkIndex = li;
                const d = ovs[li].dest;
                if (d) ref.target = { pageIndex: Number(d.pageIndex), rects: rects4(d.rects) };
                out.push(ref);
                return;
            }
            pending.push(ref);
        });
    }
    return { linked: out.sort((p, q) => p.charIndex - q.charIndex), pending, relink: relink.sort((p, q) => p.charIndex - q.charIndex) };
}

// ---------------------------------------------------------------- section 4's targets

const put = (m: Map<string, WvCfPos | null>, key: string, pos: WvCfPos) => { m.set(key, m.has(key) ? null : pos); };
/** A page with Chinese on it. */
const HAN_LINE = /\p{Script=Han}/u;

function emptyTargets(): WvCfTargets {
    return { figure: new Map(), table: new Map(), equation: new Map(), section: new Map() };
}

/** One page's own targets, from its text: a line that starts "Figure N." / "FIGURE N." /
 *  "Fig. N." / "Table N" (not a body line wrapped there: `wrapped`), and an equation's number
 *  "(N)" at a line's end after a gap of two characters or more. */
export function wvCfPageTargets(pg: { pageIndex: number; chars: ArrayLike<WvCfChar> }): WvCfFound[] {
    const out: WvCfFound[] = [];
    if (!pg) return out;
    const st = stream(pg.chars);
    const pageIndex = Number(pg.pageIndex);
    st.starts.forEach((s, n) => {
        const e = n + 1 < st.starts.length ? st.starts[n + 1] : st.text.length;
        const lt = st.text.slice(s, e).trimEnd();
        // "Supplementary Figure 1.", "Extended Data Fig. 1 |": that series' caption, never the main one's.
        const ss = wvObjSeriesStart(lt);
        const ct = ss ? lt.slice(ss.len) : lt;
        const h = wvHanCaption(lt);
        if (h && !wrapped(st, s, true)) {
            const [a, b] = trim(st, s, s + h.len);
            out.push({ kind: objKind(h.word) as "figure" | "table", key: h.num, pos: { pageIndex, rects: rectsOf(st, a, b) }, han: true });
        }
        const f = FIG_CAPTION.exec(ct), tb = TAB_CAPTION.exec(ct);
        const hit = f || tb;
        if (hit && !wrapped(st, s)) {
            const [a, b] = trim(st, s, s + (ss ? ss.len : 0) + hit[0].replace(/[.:|]$/, "").length);
            out.push({ kind: f ? "figure" : "table", key: seriesKey(ss ? ss.series : null, hit[1]), pos: { pageIndex, rects: rectsOf(st, a, b) } });
        }
        const em = /[(（](\d{1,3}(?:\.\d{1,3})*[a-z]?)[)）]$/u.exec(lt) || (HAN_LINE.test(st.text) ? /[(（](\d{1,3}-\d{1,3}[a-z]?)[)）]$/u.exec(lt) : null);
        if (!em) return;
        const pa = s + em.index;
        const kOpen = st.pos[pa];
        let kPrev = -1;
        for (let u = pa - 1; u >= s; u--) if (st.pos[u] >= 0) { kPrev = st.pos[u]; break; }
        if (kOpen < 0 || kPrev < 0) return;
        const gap = st.chs[kOpen].r[0] - st.chs[kPrev].r[2];
        if (gap >= 2 * st.chs[kOpen].fs) out.push({ kind: "equation", key: em[1].toLowerCase(), pos: { pageIndex, rects: rectsOf(st, pa, s + lt.length) } });
    });
    return out;
}

/** A caption block's figure or table and its key (DOC_FIG / DOC_TAB), after the series words it
 *  may start with ("Supplementary Figure 1." -> "S:1", "Extended Data Fig. 1 |" -> "ED:1"); null
 *  for none. */
function docCaption(text: string): { kind: "figure" | "table"; key: string; han?: true } | null {
    const h = wvHanCaption(text);
    if (h) return { kind: objKind(h.word) as "figure" | "table", key: h.num, han: true };
    const ss = wvObjSeriesStart(text);
    const t = ss ? text.slice(ss.len) : text;
    const f = DOC_FIG.exec(t), tb = !f ? DOC_TAB.exec(t) : null;
    if (f) return { kind: "figure", key: seriesKey(ss ? ss.series : null, f[1]) };
    if (tb) return { kind: "table", key: seriesKey(ss ? ss.series : null, tb[1]) };
    return null;
}

/** A structure node's text (lib/ref-list.ts textOf). */
function nodeText(n: unknown): string {
    if (!n || typeof n !== "object") return "";
    const o = n as { text?: unknown; content?: unknown };
    if (typeof o.text === "string") return o.text;
    const kids = Array.isArray(o.content) ? o.content : [];
    const inline = kids.some((c: unknown) => !!c && typeof (c as { text?: unknown }).text === "string");
    return kids.map(nodeText).join(inline ? "" : " ");
}

/** The whole document's captions and equation numbers, from the materialized structure data
 *  (Zotero's `caption` and `math` blocks, as document-worker object-refs.js getTargets reads
 *  them; page furniture left out): every page's, loaded or not, and none taken away when pdf.js
 *  releases a page (review 2026-12-04). A caption's place is its first line, an equation's its
 *  last (where its number is). */
export function wvCfDocTargets(s: unknown): WvCfFound[] {
    const out: WvCfFound[] = [];
    const root = s && typeof s === "object" ? (s as { content?: unknown }).content : null;
    if (!Array.isArray(root)) return out;
    const stack: unknown[] = root.slice().reverse();
    const seen = new Set<unknown>();
    while (stack.length) {
        const n = stack.pop() as { type?: unknown; flowClass?: unknown; text?: unknown; content?: unknown; anchor?: { pageRects?: unknown } } | null;
        if (!n || typeof n !== "object" || typeof n.text === "string" || seen.has(n)) continue;
        seen.add(n);
        const kids = Array.isArray(n.content) ? n.content : [];
        if ((n.type === "caption" || n.type === "math") && n.flowClass !== "excluded") {
            const pr = n.anchor && Array.isArray(n.anchor.pageRects) ? (n.anchor.pageRects as unknown[]) : [];
            const boxes = pr.filter((r): r is number[] => Array.isArray(r) && r.length >= 5 && r.slice(0, 5).every((x) => Number.isFinite(Number(x))));
            if (boxes.length) {
                const t = nodeText(n);
                const at = (r: number[]): WvCfPos => ({ pageIndex: Number(r[0]), rects: [wvRect4([r[1], r[2], r[3], r[4]]) || [0, 0, 0, 0]] });
                if (n.type === "caption") {
                    const c = docCaption(t);
                    if (c) out.push({ ...c, pos: at(boxes[0]) });
                }
                else {
                    const e = DOC_EQ.exec(t);
                    if (e) out.push({ kind: "equation", key: e[1].toLowerCase(), pos: at(boxes[boxes.length - 1]) });
                }
                continue;
            }
        }
        for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
    }
    return out;
}

/** Targets joined: the structure data's (`doc`) first -- a number it holds is never taken from a
 *  page's text, which may be a body line -- then each page's own, then the outline's sections
 *  by their number ("5.2 Jets", "A.1. Proof"). Two of one number: null. */
export function wvCfTargetsJoin(pages: Iterable<ReadonlyArray<WvCfFound>>, doc?: ReadonlyArray<WvCfFound> | null, sections?: ReadonlyArray<WvCfSection> | null): WvCfTargets {
    const T = emptyTargets();
    // A Chinese paper prints each caption twice, "图1 ..." and "Fig.1 ..." under it: one target, the first.
    const seen = new Map<string, boolean>();
    const once = (f: WvCfFound): boolean => {
        const id = f.kind + f.key + "@" + f.pos.pageIndex;
        const was = seen.get(id);
        if (was === undefined) seen.set(id, !!f.han);
        return was === undefined || was === !!f.han;
    };
    const fromDoc = { figure: new Set<string>(), table: new Set<string>(), equation: new Set<string>() };
    for (const f of doc || []) { if (!once(f)) continue; put(T[f.kind], f.key, f.pos); fromDoc[f.kind].add(f.key); }
    for (const list of pages) for (const f of list) if (!fromDoc[f.kind].has(f.key) && once(f)) put(T[f.kind], f.key, f.pos);
    for (const sec of sections || []) {
        const m = /^\s*((?:\d{1,2}|[A-Z])(?:\.\d{1,2})*)\.?(?:\s|$)/u.exec(String(sec.title || ""));
        if (m) put(T.section, m[1], { pageIndex: Number(sec.pageIndex), rects: rects4(sec.rects) });
    }
    return T;
}

/** Section 4's targets of the references no link covers: figure and table captions (the
 *  structure data's caption blocks, `opts.captions`, first; else a line that starts "Figure
 *  N." / "Table N"), equation numbers (`opts.equations`, else "(N)" at a line's end after a
 *  gap), and the outline's sections by their number (`opts.sections`). Two of one number: null
 *  (one target, or nothing). */
export function wvCfFindTargets(pages: ReadonlyArray<{ pageIndex: number; chars: ArrayLike<WvCfChar> }>,
    opts?: { sections?: ReadonlyArray<WvCfSection>; captions?: ReadonlyArray<{ text: string; pageIndex: number; rects: number[][] }>; equations?: ReadonlyArray<WvCfFound> }): WvCfTargets {
    const doc: WvCfFound[] = [];
    for (const c of (opts && opts.captions) || []) {
        const k = docCaption(String(c.text || "").trim());
        if (k) doc.push({ ...k, pos: { pageIndex: Number(c.pageIndex), rects: rects4(c.rects) } });
    }
    doc.push(...((opts && opts.equations) || []));
    return wvCfTargetsJoin((pages || []).map(wvCfPageTargets), doc, opts && opts.sections);
}

function foundSig(fs: ReadonlyArray<WvCfFound>): string {
    return fs.map((f) => f.kind + f.key + "@" + f.pos.pageIndex + ":" + f.pos.rects.map((r) => r.map((x) => Math.round(x * 100) / 100).join(",")).join(";")).join("|");
}

/** The document's targets as the reader's pages come and go (modules/cite-zones.ts, one per
 *  view). Each page is read once per chars array it holds (`scans` counts them); a page pdf.js
 *  releases keeps what it gave (the set only grows), so a target never vanishes with its page,
 *  and a target on a page released before the reference's page loads is still there. `ver`
 *  moves only when the joined targets change (review 2026-12-04: they were recomputed over the
 *  loaded pages at every load or release, and every change matched every page again). */
export class WvCfTargetCache {
    scans = 0;
    ver = 0;
    targets: WvCfTargets = emptyTargets();
    private pages = new Map<number, { chars: unknown; found: WvCfFound[]; sig: string }>();
    private secKey: unknown = undefined;
    private secs: ReadonlyArray<WvCfSection> = [];
    private doc: ReadonlyArray<WvCfFound> | null = null;
    private content = "";

    /** The pages loaded now (`loaded`), the outline (its identity, and how to read it), the
     *  structure data's targets: true when the targets changed (`ver` moved). */
    update(loaded: ReadonlyArray<{ pageIndex: number; chars: ArrayLike<WvCfChar> }>, sectionsKey: unknown, sections: () => ReadonlyArray<WvCfSection>, doc: ReadonlyArray<WvCfFound> | null): boolean {
        let dirty = !this.ver;
        const now = new Set<number>();
        for (const p of loaded) {
            const pi = Number(p.pageIndex);
            now.add(pi);
            const rec = this.pages.get(pi);
            if (rec && rec.chars === p.chars) continue;
            this.scans++;
            const found = wvCfPageTargets(p);
            const sig = foundSig(found);
            this.pages.set(pi, { chars: p.chars, found, sig });
            if (!rec || rec.sig !== sig) dirty = true;
        }
        // A released page keeps its targets, not its characters.
        for (const [pi, rec] of this.pages) if (!now.has(pi)) rec.chars = null;
        if (sectionsKey !== this.secKey) { this.secKey = sectionsKey; this.secs = sections() || []; dirty = true; }
        if (doc !== this.doc) { this.doc = doc; dirty = true; }
        if (!dirty) return false;
        const T = wvCfTargetsJoin(Array.from(this.pages.values(), (r) => r.found), this.doc, this.secs);
        let content = "";
        for (const kind of ["figure", "table", "equation", "section"] as const) {
            for (const [n, pos] of T[kind]) content += kind + n + "@" + (pos ? pos.pageIndex + ":" + pos.rects.map((r) => r.map((x) => Math.round(x * 100) / 100).join(",")).join(";") : "x") + ";";
        }
        if (this.ver && content === this.content) return false;
        this.content = content;
        this.targets = T;
        this.ver++;
        return true;
    }
}
