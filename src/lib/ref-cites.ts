// Where a paper cites each entry of its own reference list (branch backrefs, MJT
// 2026-12-02 "Build it now"; study work/backrefs-feasibility-2026-12-02.md). Pure: no
// Zotero, no DOM (test/unit/ref-cites.unit.ts).
//
// WV-TEMP-BACKREFS: Retire when Zotero shows backRefs itself (a reader UI reading
// `backRefs` outside Reading Mode, or zotero#5191's smart popup landing with it).
//
// The data is Zotero's: its structure data puts on each block a citation links to the
// paths of the TEXT nodes that cite it, `backRefs` (document-worker structure/apply-refs.js
// Phase 2: each forward link's source resolved "from final state", after the text nodes
// were split; `addRef` drops a duplicate path; list-utils.js keeps them in step when lists
// are restructured). Reading Mode copies them into `data-back-refs` (reader renderer.ts)
// and nothing in Zotero shows them. A path is [i, j, ...] from the top, as the forward
// `refs`; a source Zotero could not split may be its block's path (getTextNodeRefForOffset's
// fallback): its first run stands for it.
//
// Each place: the page (index and the PDF's own label, catalog.pages[i].label), the
// citation's own boxes -- from its run's text map, whose line box is the WHOLE line (the
// study, Chellabi 2026: x 166-559 for "[1]") and whose character widths give the citation's
// part of it, as lib/ref-list.ts boxesFrom reads them -- and its sentence, the citation
// apart (pre, cite, post).
//
// As complete as Zotero's forward links and no more (the study's gold set: 70-87 % of a
// paper's citations; footnote scans none): a missing place must never read as "not
// cited", so an entry without places has none (never 0). Guards from the study's cases:
//   - one place per text node, and two nodes of ONE citation on one line ("Klaseboer et
//     al." + "2014") one place, their boxes joined;
//   - the citing text is the WHOLE citation: Zotero's path names its first run, and a number
//     or a year's letter in another style cuts it into several, each with the forward `refs`
//     ("(" + italic "10" + "–" + "12" + ")", Wadsworth 2020; "Phillips (2001" + "b" + ", 2002)"):
//     it is read on over the next runs linked to one of the same entries (skeptic's review of
//     2026-12-02: without it, no place at all in Science's papers);
//   - a place whose citing text is an equation, figure, table or section number
//     ("Equations (7), (15) and (16)" linked "(7)" to reference 7, Chellabi 2026; "Eq.
//     (3)", "Fig. 2") is none -- the number only: "Berenson's equation [13]" and "a heated
//     plate [12]" are citations (review of 2026-12-02);
//   - a place inside a `math` block is none, unless it is "[N]" with the entry's number or
//     names its author and its year (prose Zotero typed as math: "described by Grove [45]",
//     Knezevic 2002);
//   - a number from 1 to 9 alone is a place only where a citation can stand (canStand): after a
//     word, or the bracket, quote or stop that follows one -- never after a symbol, a unit, an
//     operator or a number, where exponents, indices and values stand ("ρV2", "un+1", "m s 1").
//     Positive evidence: three rounds of listing the exponents' shapes left 20 % of these
//     places wrong (third skeptic's review of 2026-12-02). A word may be a two-letter name ("Wu",
//     not "We") or a formula ("H2O"), never a function ("sech", "(1 − cos θ)"); a citation also
//     stands after a value and a comma, after a bracket and a stop, and glued to the next short word
//     ("studies" + "3" + "which"). When in doubt, the citation is kept: a dropped citation is worse
//     than a kept exponent (fourth review of 2026-12-02);
//   - and it is drawn as this paper's certain citations are (bracketed, raised or plain; with or
//     without a space before): no raised number in a paper that cites "[N]", no plain one in a
//     paper of raised numbers, but after "Ref.". A bare "(N)" is an equation's tag in a paper
//     that cites otherwise (Baumeister 1973);
//   - a power of ten is none ("10−12"), nor an interval ("∈ [3, 4]"); but "[10–12]", its "10"
//     linked too, is a range;
//   - a numbered entry's place holds its number ("nly" linked to reference 36, Liu 2021), itself
//     or in the rest of its group ("9−15", whose path names the "9" only), or names its author
//     ("Kalantari and Tropea (2006d)" for "45. Kalantari D, Tropea C (2006d)"); an author-year entry's place names its year when it names one ("Thoroddsen2002"
//     under a 2016 entry, Josserand 2016);
//   - Zotero's near-copies of a paragraph: one place (Liu 2021, 21 of 78). The paragraphs are
//     compared, never the sentences alone: "Reprinted from [91], with permission." under two
//     figures is two places (Sadhal 1997), and the captions of two figures are never copies;
//   - an entry whose places look like a prose block Zotero flagged as a reference: more
//     than WV_REF_CITES_MAX, or more than CITES_SOFT with most of them one tiny text that
//     is not the entry's own number -- no place at all. A safety only: Barenblatt 1996's
//     block on p. 282 (241 backRefs, 240 of them the exponent "2") never reaches here,
//     lib/ref-list.ts makes no entry of it (review of 2026-12-02). When that tiny text IS its
//     own number, and fewer than half of its places stand where a citation can, it keeps
//     those only ("cm23" for cm−3 under entry 23, O'Dowd 2002);
//   - a path several entries name -- a block two entries share (lib/ref-list.ts cuts a
//     merged number "[2] ... [3] ..." or two footnotes in one block), or one citation
//     linked to several blocks ("[3,4]", Chellabi 2026): it goes to each entry whose number
//     it holds ("[4–6]" holds 4, 5 and 6), else to the first numbered one, and to all of
//     them in a list without numbers.

import { type WvSteps, wvStepsNow } from "./steps";

/** A node of Zotero's structure data, as far as this reads it. */
interface SdtNode {
    text?: string;
    type?: string;
    content?: SdtNode[];
    anchor?: { textMap?: string; pageRects?: number[][] };
    /** On a run: how it is drawn. */
    style?: { sup?: boolean; sub?: boolean; italic?: boolean };
    /** On a run: the blocks it links to (Zotero's forward links), here the entries it cites. */
    refs?: number[][];
    nextPart?: number[];
    previousPart?: number[];
}
/** The structure's root: its blocks and its pages' labels. */
interface SdtDoc {
    content?: SdtNode[];
    catalog?: { pages?: Array<{ label?: string | number }> };
}

/** One place an entry is cited at. */
export interface WvRefCite {
    /** Page index, and its label as the PDF prints it ("775"; the page number without one). */
    page: number;
    label: string;
    /** The citation's own boxes, [page, x1, y1, x2, y2], one per line it covers. */
    rects: number[][];
    /** Its sentence: the text before the citation, the citation, the text after it
     *  (spaces collapsed; cut around the citation with "…" when long). `pre` and `post`
     *  are read from the paragraph when first asked for. */
    readonly pre: string;
    readonly cite: string;
    readonly post: string;
    /** How its number is drawn: in square brackets, round ones, raised, plain; "" for a name
     *  or a year (lib/cite-find.ts wvCfZoteroForms tells a superscript paper from them). */
    readonly form?: "" | "square" | "round" | "raised" | "plain";
    /** Does "Ref." or its entry's author stand right before it? */
    readonly named?: boolean;
}

/** More places than this for one entry: a misflagged block, not a reference. */
export const WV_REF_CITES_MAX = 100;
/** More than this, and most of them (CITES_TINY_SHARE) one text of 2 characters or fewer:
 *  the same. A superscript-numbered paper cites a reference as "3" each time, but seldom
 *  this often. */
const CITES_SOFT = 25;
const CITES_TINY_SHARE = 0.8;
/** The text between two nodes of one citation on one line, at most (", ", " ", "–"). */
const SAME_CITE_GAP = 4;
/** A sentence's part before / after the citation, at most (characters). */
const SIDE_MAX = 140;
/** How far a sentence's start and end are looked for: twice what a side shows (spaces
 *  collapsed, a side of SIDE_MAX may span more of the text). */
const SCAN_MAX = 2 * SIDE_MAX;
/** What may end a sentence (endAfter decides). */
export const STOPS = /[.!?。！？．]/g;
/** Chinese stops, which need no space after them, and what closes with them ("……。”"). */
const HAN_STOP = /[。！？]/u;
const CLOSERS = /[。！？”’"」』）)】]/u;
const HAN = /\p{Script=Han}/u;

/** Words after which a full stop ends no sentence (lower case, without the stop). */
const ABBR = new Set(["al", "fig", "figs", "eq", "eqs", "ref", "refs", "cf", "vs", "no", "nos", "vol", "vols", "pp", "p", "sec",
    "sect", "secs", "ch", "chap", "approx", "ca", "resp", "dr", "prof", "mr", "mrs", "ms", "st", "jr", "sr", "inc", "ltd", "co", "viz",
    "tab", "app", "eqn", "eqns", "nr", "esp", "incl", "ed", "eds"]);
/** What names an equation, a figure, a table or a section: written out, and abbreviated (a
 *  full stop may follow these alone). Not "plate" nor "panel": "a heated plate [12]" and "a
 *  solar panel" are prose far more often than "Plate 3" (review of 2026-12-02). */
const OBJ_FULL = "(?:equations?|figures?|tables?|sections?|chapters?|appendix|appendices)";
const OBJ_ABBR = "(?:eqs?|eqns?|figs?|tabs?|sects?|secs?|chaps?|ch|§)";
/** An object's number as Zotero links it: "(7)", "2", "3.1", "A2", "(2a)"; or several
 *  joined ("(2)–(5)", "(3) and (4)"). Never a "[N]": that is a citation even after
 *  "Berenson's equation" (Baumeister 1973). */
const OBJ_NUM = "(?:\\(\\s[A-Z]?\\d+(?:\\.\\d+)*[a-z]?\\s\\)|\\(?[A-Z]?\\d+(?:\\.\\d+)*[a-z]?\\)?)";
const OBJ_SEP = "\\s*(?:,|;|and|&|or|to|[-–—])\\s*";
/** The same as one of a list's ("(7)", "(5-22)", "3"), its brackets closed as they were opened:
 *  in "(Figure 1c),29" the bracket closes one opened before the list, and 29 is a citation (Hu
 *  2022). */
const OBJ_PLAIN = "[A-Z]?\\d+(?:\\.\\d+)*[a-z]?";
const OBJ_ITEM = "(?:\\(\\s?" + OBJ_PLAIN + "(?:" + OBJ_SEP + OBJ_PLAIN + ")*\\s?\\)|\\(?" + OBJ_PLAIN + ")";
const OBJ_CITE = new RegExp("^" + OBJ_NUM + "(?:" + OBJ_SEP + OBJ_NUM + ")*[.,;:]?$", "i");
/** Such a word right before the citation, maybe with other numbers of its list between
 *  ("Equations (7), (15) and " before "(16)"): `bare` when the citation has no bracket, which
 *  then needs a space after a written-out word ("Table 1", never the superscript of
 *  "plate12"). A full stop only after an abbreviation: "a key figure.4 Then" is a superscript
 *  citation that ends its sentence. */
const objBefore = (bare: boolean) => new RegExp("(?:^|[^\\p{L}])(?:" + OBJ_FULL + (bare ? "\\s+" : "\\s*") + "|" + OBJ_ABBR + "\\.?\\s*)"
    + "(?:" + OBJ_ITEM + OBJ_SEP + ")*$", "iu");
export const OBJ_BEFORE_BARE = objBefore(true);
export const OBJ_BEFORE_PAREN = objBefore(false);
/** ... or at the start of the citing text itself ("Eq. (3)", "Fig. 2"). */
const OBJ_START = new RegExp("^\\s*(?:" + OBJ_FULL + "|" + OBJ_ABBR + ")(?![\\p{L}])", "iu");
/** An equation's tag as a citing text: "(12)" alone. In a paper that cites "[N]", Zotero's
 *  link from it to reference N is wrong (Baumeister 1973: 17 of 47 places; Liu 2021's
 *  "5 (3) kHz"). */
export const ROUND_BARE = /^\(\s?\d{1,4}[a-z]?\s?\)$/;
/** ... but after "Ref." it is a citation ("as in Ref. (2)") whatever the paper's way, and so
 *  it is after its author's name ("Peric, Kessler, & Scheurer (81)", Sadhal 1997). */
export const REF_BEFORE = /(?:^|[^\p{L}])refs?\.?\s*$/iu;
export const NAME_BEFORE = /\p{Lu}[\p{L}'’-]{2,}(?:\s+et\s+al\.?)?\s*$/u;
/** One letter glued before a bare "(N)": a function or an order of magnitude ("O(1)"). */
const CALL_BEFORE = /(?:^|[^\p{L}])\p{L}$/u;
/** After "∈", "[3, 4]" is an interval -- and in a math block after any relation or operator.
 *  Not elsewhere: a caption's legend says "+ [12]; × [13]; circles = [14]". */
const IN_BEFORE = /∈\s*$/u;
const MATH_BEFORE = /[=∈×+<>≤≥∼~≈−]\s*$/u;
/** Numbers alone in square brackets. */
const SQUARE = /^\[[\d\s,;–—-]+\]$/;
/** A year in a citing text or an entry ("Thoroddsen2002", "2011,2013", "(2014a)"). */
const YEARS = /(?<!\d)(1[5-9]\d\d|20\d\d)(?!\d)/g;
/** What makes the bare number after it an exponent: a power of ten ("10−9", "× 10 6"), a minus
 *  glued to a symbol ("s−1", "R−3"), another dash glued to a unit ("kg m-3"). */
export const POWER_BEFORE = /(?:(?<![\d.,])10\s?[−–-]|10−|[×·∼~≈<>=≤≥]\s*10|\d\s10|[\p{L})\]]−|(?<!\p{L})(?:[cdkmnµμ]?m|m?s|[km]?g|mol|m?L|k?J|mJ|K|m?N|m?A|k?W|k?Pa|k?V)[–-])\s?$/u;
/** A number alone, as an exponent is. */
const BARE = /^\d{1,2}$/;
/** Numbers, in brackets or not; or one with what Zotero joined to it ("2 m2"). */
const NUMBERS = /^[[(]?\s?(?:\d[\d\s.,;‐-―−-]*[\])]*$|\d{1,2}(?!\d)\s*[^\d\s,;.)\]‐-―−-])/u;
/** A round bracket of numbers and more text after it ("(2, 1)1 or (2, 1)", Primkulov 2025; "(8) A(8)"):
 *  no "[N]" in it ("an expression (8) [8]" cites 8). */
const ROUNDS = /^\(\s?\d[\d\s.,;‐-―−-]*\)[^[\]]*$/u;
/** A round bracket of numbers only, from one of its numbers on. */
const ROUND_REST = /^\s*\(?[\d\s.,;‐-―−-]*\)/u;
/** A list or a range of low numbers, whole. */
const LISTED = /^\d(?:\s?[,‐-―−-]\s?\d)+$/u;
/** Between two numbers of one group. */
const GROUP_SEP = /(?:\s*[,;‐-―−-]\s*)?$/u;
/** A unit or a function: no word a citation stands after. A capital with "max" or "min" is a
 *  symbol ("Umax"). */
const NO_WORD = /^(?:[cdkmnµμ]m|[mµμn]s|min|[mk]g|[mkMG]?Pa|[mk]J|[mµμ]N|[mk]W|mol|m[Ll]|[mk]V|[mµμ]A|Hz|rad|deg|rpm|sin|cos|tan|cot|sec|csc|log|ln|exp|max|min|sinh|cosh|tanh|coth|sech|csch|arcsin|arccos|arctan|arsinh|arcosh|artanh|sgn|lim|det|div|erf|erfc|\p{Lu}(?:max|min|rms))$/u;
/** A word: two small letters or more, a capital before them or capitals only, none Greek; a
 *  capital and one small letter ("Wu", "Li": a name, unless DIMLESS); or a script without
 *  capitals. */
const WORD = /(?<![\p{L}\p{M}\p{N}])(?:\p{Lu}?(?:(?!\p{Script=Greek})\p{Ll}\p{M}*){2,}|\p{Lu}\p{Ll}{1,2}\p{Lu}\p{Ll}{3,}|\p{Lu}{3,}s?|\p{Lu}{2}s|(?!\p{Script=Greek})\p{Lu}(?!\p{Script=Greek})\p{Ll}\p{M}*)(?:[’']s)?$|\p{Lo}{2}$/u;
/** Two letters that name a dimensionless number, not an author ("We" + "1" in "We1/4"). */
const DIMLESS = new Set(["Re", "We", "Oh", "Ca", "Pe", "Bo", "Fr", "Ra", "St", "Ma", "Pr", "Nu", "Sc", "Ec", "Gr", "Kn", "Le", "Sh", "Da",
    "Ja", "Ri", "Ro", "Ek", "Ar", "Ga", "Mo", "Bi", "Fo", "Ta", "Wi", "De", "Ha", "Ka", "Ki", "El", "Gz", "Br", "Cr", "Bq", "Sk", "Ws"]);
/** Ions written with two letters: their charge lost, a raised number after them is none. */
const ION = new Set(["Na", "Mg", "Cl", "Fe", "Zn", "Cu", "Al", "Si", "Ti", "Mn", "Co", "Ni", "Ba", "Sr", "Cs", "Rb", "Pb", "Cd", "Hg", "Sn"]);
/** A chemical formula of common elements, a digit inside, ending on an element ("H2O", "D2O"), a
 *  word of its own: a raised number after it is a citation -- not "R2T2C", "We5D" (garbled
 *  formulas, corpus run of 2026-12-02). */
const ELEMENT = "(?:H|D|C|N|O|S|P|F|I|K|B|Cl|Na|Ca|Mg|Fe|Si|Al|Cu|Zn|Ag|Au|Ti|Br|Li)";
const FORMULA = new RegExp("(?<![^\\s(])(?=[\\p{L}\\d]*\\d\\p{Lu})(?:" + ELEMENT + "\\d{0,2}){1,5}" + ELEMENT + "$", "u");
/** A time unit after a value or "per": a raised "1" after it is its exponent, the minus lost
 *  ("3 per year" + "1"). */
const PER_TIME = /(?:\d|(?<!\p{L})per)\s*(?:years?|yr|days?|hours?|hr|h|weeks?|months?|minutes?|seconds?)$/iu;
/** A short word glued after a number: the citation's text goes on ("studies" + "3" + "which"),
 *  where the rest of a word would not ("equat" + "1" + "ions"). */
const GLUED_WORD = "(?:which|and|the|that|in|of|to|is|are|was|were|for|with|on|at|by|as|from|have|has|had|also|where|while|but|or|this|these|their|its|it|we|who|whose|can|may|show|shows|showed|found|reported)(?!\\p{L})";
/** ... with a vowel, unless in capitals ("PDMS", "TMCs"): not the symbols of "qlgd2", "mwl3". */
const VOWEL = /[aeiouyAEIOUY\u00c0-\uffff]|^\p{Lu}{2}/u;
/** Closing quotes and brackets, and the stop, that may stand between a word and its number. */
const TAIL = /[)\]"”’»]*[.,;:]{0,2}["”’»]*$/u;
/** What a bracket before a citation holds: a word, a short name ("(We)", "(Fig. 2)"), a year,
 *  a word of a script without capitals ("(警惕颜色革命)", citefind re-score 2026-12-04), a
 *  percentage or an amount ("(21 %)", "(6 700 €)") --
 *  not "(t − t0)", nor a function ("(1 − cos θ)": NO_WORD words do not count). */
const HELD = /(?<!\p{L})(?:\p{Lu}?(?:(?!\p{Script=Greek})\p{Ll}){3,}|\p{Lu}{3,}s?|\p{Lu}{2}s)(?!\p{L})|(?<!\d)(?:1[5-9]|20)\d\d(?!\d)|\p{Lo}{2,}|\d\s?[%‰€$£¥]/gu;
/** ... or, the whole bracket, a short word ("(We)", "(Fig. 2)") or capitals ("(MC)") -- not a
 *  symbol in a formula ("(Dm/2)" + "3"). */
const HELD_SHORT = /^(?:(?!\p{Script=Greek})\p{Lu}(?:(?!\p{Script=Greek})\p{Ll}){1,2}(?:\.|$)|\p{Lu}{2,}s?$)/u;
/** A bar, the rest of a word or a value right after a number -- not a short word glued to it. */
const VALUE_AFTER = new RegExp("^(?:\\s?[/⁄]\\s?\\d|(?!" + GLUED_WORD + ")\\p{Ll}|\\p{M}|[.]\\d)", "u");
/** Another number's bottom after a number set apart ("Pe = " + "1" + " 2 e0E2"); after one glued
 *  to its word it is prose ("work" + "2" + " 5 years ago"). */
const BOTTOM_AFTER = /^\s\d(?!\d|\p{L}|\.\d)/u;
/** A charge after an element ("Fe" + "3+"). */
const CHARGE = /^[+−](?!\s?\d)/u;
/** A value, no symbol glued before it. */
const VALUE_END = /(?<![\p{L}\p{N}.,])(?!0$)\d+(?:\.\d+)?$/u;
/** A value and its unit. */
const UNIT_END = /(?<![\p{L}\p{N}.,])\d+(?:\.\d+)?\s?[\p{L}°/]{1,5}$/u;
/** Around an author's affiliation mark: two capitalised words or more on each side. */
export const NAMES_BEFORE = /\p{Lu}[\p{L}.’'-]*\s+(?:\p{Lu}\.?\s+)*\p{Lu}[\p{L}’'-]+,?\s?$/u;
export const NAMES_AFTER = /^[,;|*†‡§✉\s]*(?:(?:and|&)\s+)?\p{Lu}[\p{L}.’'-]*\s+(?:\p{Lu}\.?\s+)*\p{Lu}\p{Ll}/u;
/** A block's text before a mark is a line of authors: capitalised names only, their marks, "and"
 *  and the particles of a name ("van der"). */
const NAME_JOINS = new Set(["and", "van", "der", "den", "de", "von", "da", "di", "du", "la", "le", "del", "dos", "das", "y"]);
export function namesOnly(s: string): boolean {
    const ws = s.split(/[\s,;&*†‡§✉\d]+/u).filter(Boolean);
    return ws.length >= 2 && ws.every((w) => NAME_JOINS.has(w) || /^\p{Lu}[\p{L}.’'-]*$/u.test(w));
}
/** ... two words of three at least: a surname may be printed small ("Orvil tamsen" + "1" + ", Ada Quill"), a sentence
 *  that names two people is none ("... was first filmed by Ada Quill," + "3" + " Bo Vane"). */
function mostlyNames(s: string): boolean {
    const ws = s.split(/[\s,;&*†‡§✉\d]+/u).filter(Boolean);
    return 3 * ws.filter((w) => NAME_JOINS.has(w) || /^\p{Lu}/u.test(w)).length >= 2 * ws.length;
}
/** "Ref. 3", "Refs. 2 and 7": a citation whatever the paper's way. */
const REF_LIST = /(?:(?:^|[^\p{L}])[Rr]efs?\.?|[Rr]eferences?)\s*(?:[\d\s,;‐-―−-]|and|to|&)*$/u;
/** An opening square bracket before numbers only ("e" a dash, "[57e59]"; an accent's mark), or
 *  before words too: no formula, its number is not raised ("[see, e.g., 3"). */
export const IN_SQUARE = /\[(?:[\d\s,;.‐-―−-]|\p{M}|(?<=\d)[a-z])*$/u;
const IN_SQUARE_WORDS = /\[([^[\]]{0,60})$/u;
/** A unit's symbol, of one letter. */
const UNIT_LETTER = /^[msgKNJWVALhC]$/u;
/** Is a plain number after `pre` in a square bracket of citations: unless every word in the
 *  bracket is a unit's ("U [m s " + "1" + "]", "[kg m " + "3" + "]": a unit whose minus and raise
 *  were lost). "[e.g., ", "[19**, ", "[57e" stay citations (corpus run of 2026-12-02). */
function squareHeld(pre: string): boolean {
    const m = IN_SQUARE_WORDS.exec(pre);
    if (!m) return false;
    const ws = Array.from(m[1].matchAll(/\p{L}+/gu), (w) => w[0]);
    return !ws.length || !ws.every((w) => NO_WORD.test(w) || UNIT_LETTER.test(w));
}
/** An opening round bracket before numbers only. */
const IN_ROUND = /\([\d\s,;‐-―−-]*(?:\s?to\s)?$/u;
/** A paper's way of citing is told from this many of its certain citations ... */
const STYLE_MIN = 3;
/** ... a number from 10 on drawn otherwise counts out when it is this many times rarer;
 *  whether a space stands before them is told from SPACE_MIN, this share of them alike. */
const STYLE_FAR = 5;
const SPACE_MIN = 5;
const SPACE_SHARE = 0.9;
/** Two places of one entry are one when their paragraphs match on this many letters and digits
 *  around the citation, COPY_SIDE at most of them on each side (Zotero's near-copies of a
 *  paragraph, Liu 2021) ... */
const COPY_MIN = 100;
const COPY_SIDE = 120;
/** ... or on this many, the two citations drawn a few points apart (Liu 2021, "The energy
 *  radiated by a surface dipole [17] is given by:": 42 of them, 2 points across, 13 down). */
const COPY_NEAR_MIN = 40;
const COPY_NEAR_X = 60;
const COPY_NEAR_Y = 20;
/** ... or, drawn in the same box, on this many of each side at most. */
const COPY_BOX = 10;
/** A caption's start: what it is of, and its number. */
const CAPTION = /^\s*(fig(?:ure)?|table|scheme|plate)s?\.?\s*([A-Z]?\d+(?:[.–-]\d+)*)/i;
/** An entry names its authors in its first characters, this many. */
const NAME_HEAD = 80;
/** Capitalised words of a citing text that name nobody. */
const NO_NAME = new Set(["the", "and", "see", "ref", "refs", "reference", "references"]);

function num(v: unknown): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
}

function isPath(p: unknown): p is number[] {
    if (!Array.isArray(p) || !p.length) return false;
    for (const i of p) if (!(Number.isInteger(i) && i >= 0)) return false;
    return true;
}

/** The nodes along `path`, the root's child first; null where it leads nowhere. */
function chain(s: SdtDoc, path: number[]): SdtNode[] | null {
    const out: SdtNode[] = [];
    let kids = s.content;
    for (const i of path) {
        const n = Array.isArray(kids) ? kids[i] : undefined;
        if (!n || typeof n !== "object") return null;
        out.push(n);
        kids = n.content;
    }
    return out;
}

function nodeAt(s: SdtDoc, path: unknown): SdtNode | null {
    if (!isPath(path)) return null;
    const c = chain(s, path);
    return c ? c[c.length - 1] : null;
}

/** The first text run in `n`. */
function firstRun(n: SdtNode): SdtNode | null {
    if (typeof n.text === "string") return n;
    for (const k of n.content || []) {
        const r = k && typeof k === "object" ? firstRun(k) : null;
        if (r) return r;
    }
    return null;
}

/** A block's text, where each run of it starts, and how each character is drawn: "u" raised,
 *  "d" lowered, "i" italic, "p" plain; a capital when its run is linked. */
interface Flat { text: string; marks: string; at: Map<SdtNode, number> }

/** `n`'s text as lib/ref-list.ts textOf reads it (inline runs joined, blocks with a
 *  space). */
function flat(n: SdtNode): Flat {
    const at = new Map<SdtNode, number>();
    let text = "", marks = "";
    const visit = (x: SdtNode) => {
        if (typeof x.text === "string") {
            at.set(x, text.length);
            text += x.text;
            const st = x.style;
            const mark = st && st.sup ? "u" : st && st.sub ? "d" : st && st.italic ? "i" : "p";
            marks += (Array.isArray(x.refs) && x.refs.length ? mark.toUpperCase() : mark).repeat(x.text.length);
            return;
        }
        const kids = (x.content || []).filter((k) => k && typeof k === "object");
        const inline = kids.some((k) => typeof k.text === "string");
        kids.forEach((k, i) => { if (!inline && i > 0) { text += " "; marks += "p"; } visit(k); });
    };
    visit(n);
    return { text, marks, at };
}

/** The boxes of run `r` from its text map: per line, from its first character's left edge
 *  to its last one's right edge (the line's own box when the widths are missing). Null
 *  without a map. */
function runBoxes(r: SdtNode): number[][] | null {
    let lines: unknown = null;
    try { lines = typeof (r.anchor && r.anchor.textMap) === "string" ? JSON.parse(r.anchor!.textMap!) : null; }
    catch (e) { lines = null; }
    if (!Array.isArray(lines)) return null;
    const out: number[][] = [];
    for (const L of lines) {
        if (!Array.isArray(L) || L.length < 6) continue;
        const page = num(L[1]), x1 = num(L[2]), y1 = num(L[3]), x2 = num(L[4]), y2 = num(L[5]);
        if (![page, x1, y1, x2, y2].every(Number.isFinite)) continue;
        let x = x1, xs = NaN, xe = NaN;
        for (const c of L.slice(6)) {
            const gap = Array.isArray(c) ? num(c[0]) : 0;
            const w = Array.isArray(c) ? num(c[1]) : num(c);
            if (!Number.isFinite(gap) || !Number.isFinite(w)) { xs = NaN; break; }
            x += gap;
            if (!Number.isFinite(xs)) xs = x;
            x += w;
            xe = x;
        }
        if (!(Number.isFinite(xs) && Number.isFinite(xe) && xs >= x1 - 0.5 && xe <= x2 + 0.5 && xe > xs)) { xs = x1; xe = x2; }
        out.push([page, xs, y1, xe, y2]);
    }
    return out.length ? out : null;
}

function rectsOf(n: SdtNode | undefined): number[][] {
    const pr = n && n.anchor && n.anchor.pageRects;
    const out: number[][] = [];
    if (Array.isArray(pr)) for (const r of pr) if (Array.isArray(r) && r.length >= 5 && r.slice(0, 5).every((v) => Number.isFinite(num(v)))) out.push(r.slice(0, 5).map(num));
    return out;
}

/** The numbers a citing text holds, ranges written out: "[4–6]" -> 4, 5, 6; "2, 7" -> 2, 7. */
export function numbersIn(text: string): Set<number> {
    const out = new Set<number>();
    // NFKC: superscript and full-width digits are digits. Any dash is a range's.
    for (const m of String(text).normalize("NFKC").matchAll(/(\d{1,4})(?:\s*[-‐-—−]\s*(\d{1,4}))?/g)) {
        const a = Number(m[1]);
        let b = m[2] ? Number(m[2]) : a;
        // "[298–9]" is 298 to 299.
        if (b < a && m[2].length < m[1].length) b = Number(m[1].slice(0, -m[2].length) + m[2]);
        if (b >= a && b - a <= 50) for (let k = a; k <= b; k++) out.add(k);
        else {
            out.add(a);
            // A long one in its bracket names its last, as printed: "[10–75]".
            if (b > a && /^\s*\[/.test(text)) out.add(b);
        }
    }
    return out;
}

/** Lower case, accents and U+FFFD dropped: the body's raw "Lagr�ee" (a TeX accent the PDF names
 *  U+FFFD) and the entry's repaired "Lagrée" (sdt-run-text.ts) both read "lagree" (merge review
 *  of refaccent, 2026-12-11: the entry's text is repaired, the body's is not). */
function fold(s: string): string {
    return s.replace(/�/g, "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}]+/gu, " ");
}

/** Does `text` name an author of the entry `entry`: one of its capitalised words (3 letters or
 *  more, a U+FFFD inside counted as the accent it stands for) is a whole word of the entry's
 *  start. */
function namesAuthor(text: string, entry: string): boolean {
    let head = "";
    for (const m of text.matchAll(/(?<!\p{L})\p{Lu}[\p{L}�'’-]{2,}/gu)) {
        const w = fold(m[0].replace(/['’]s$/, "")).trim();
        if (w.length < 3 || NO_NAME.has(w)) continue;
        if (!head) head = " " + fold(entry.slice(0, NAME_HEAD)) + " ";
        if (head.includes(" " + w + " ")) return true;
    }
    return false;
}

/** The group of numbers around [a, b) of `text` ("9" in "9−15", "2," in "2,3", the "1" of "1" +
 *  "8"): its numbers drawn as the linked one is (`marks`: "u" raised), or linked too. */
function groupOf(text: string, marks: string, a: number, b: number): { a: number; b: number } {
    const up = (k: number) => marks[k] === "u" || marks[k] === "U";
    const raised = up(a);
    const same = (k: number) => up(k) === raised || /[A-Z]/.test(marks[k]);
    let i = a, j = b;
    // A bracket of its own ends it ("[40] −0.003").
    while (!/[[(]/.test(text[a])) {
        let gap = GROUP_SEP.exec(text.slice(Math.max(0, i - 6), i))![0].length;
        if (!gap && marks[i] === "U" && marks[i - 2] === "U" && text[i - 1] === " ") gap = 1;
        let k = i - gap;
        while (k > 0 && i - gap - k < 4 && /\d/.test(text[k - 1]) && same(k - 1)) k--;
        if (k === i - gap) break;
        // A raised number on a "10" is its exponent, no part of the group ("Re ≈ 10" + "4" + "," + "3").
        if (up(k) && /(?<![\d.,])10\s?$/.test(text.slice(Math.max(0, k - 5), k))) break;
        i = k;
    }
    while (!/[\])]/.test(text.slice(a, b).trimEnd().slice(-1))) {
        const m = /^(?:\s*[,;‐-―−-]\s*)?(?=\d)/u.exec(text.slice(j, j + 6));
        const gap = m ? m[0].length : marks[j - 1] === "U" && marks[j + 1] === "U" && text[j] === " " ? 1 : 0;
        if (!m && !gap) break;
        let k = j + gap;
        while (k < text.length && k - j - gap < 4 && /\d/.test(text[k]) && same(k)) k++;
        // "Ref. 3, 0.5 mm", "Ref. 3, 10000 drops": the next number is a value.
        if (k === j + gap || (!raised && /^\.?\d/.test(text.slice(k, k + 2)))) break;
        j = k;
    }
    return { a: i, b: j };
}

/** Can a citation stand between `before` and `after`: after a word, or after the bracket, the
 *  quote or the stop that follows one. An exponent, an index, a value stands after a symbol, a
 *  unit, an operator or a number instead. `marks`: how `before` is drawn; `cite`: the group's
 *  text; `raised`: is it. */
export function canStand(before: string, marks: string, after: string, several: boolean, cite: string, raised: boolean): boolean {
    if (VALUE_AFTER.test(after) || (/\s$/.test(before) && BOTTOM_AFTER.test(after))) return false;
    if (/\d[+−]$/.test(cite.trim()) || CHARGE.test(after)) return false;
    let s = before.trimEnd();
    const tail = TAIL.exec(s)![0];
    // A space before the closing quote or the stop is typography, not a gap: "d’études »" +
    // "10" (French quotes), "network" / "." + "31" (citefind re-score 2026-12-04).
    s = s.slice(0, s.length - tail.length).trimEnd();
    const last = marks[s.length - 1];
    if (last === "d" || last === "D") return false;
    if (/[)\]]/.test(tail)) {
        // A stop or a comma after the bracket: no exponent stands there ("(θ > 90°)." + "6").
        if (/[.,;:]/.test(tail.slice(tail.search(/[)\]]/)))) return true;
        const open = Math.max(s.lastIndexOf("("), s.lastIndexOf("["));
        if (open < 0) return true;
        const held = s.slice(open + 1);
        for (const w of held.matchAll(HELD)) if (!NO_WORD.test(w[0])) return true;
        if (HELD_SHORT.test(held.trim())) return true;
        // A panel's letter, the bracket set apart from what is before it ("Panels (a)–(c)" + "4"),
        // not a function's argument ("f(t)" + "2").
        return /^\p{Ll}$/u.test(held) && !/[\p{L}\p{N}]/u.test(s[open - 1] || "");
    }
    // A year or a percentage, then a stop or a comma.
    if (/(?<![\d.])(?:1[5-9]|20)\d\d[a-z]?$|\d\s?%$/.test(s)) return true;
    // A value that ends its sentence ("below 650." + "7" + " Table II"), never a decimal's "0.".
    if (tail === "." && VALUE_END.test(s) && /^\s+\p{Lu}/u.test(after)) return true;
    // A value then a comma, the number raised ("at Re = 1000," + "3").
    if (raised && /[,;]/.test(tail) && VALUE_END.test(s) && !/[×·x]\s*10$/.test(s)) return true;
    // A value and its unit, then a stop or a comma ("2.5 mm,4"); several numbers after any letters
    // and a stop ("in the 70’s.1–3"): an exponent has no stop before it.
    if (/[.,;:]/.test(tail) && (UNIT_END.test(s) || (several && /\p{L}$/u.test(s)))) return true;
    // A time unit's exponent, its minus lost ("3 per year" + "1").
    if (!tail && cite.trim() === "1" && PER_TIME.test(s)) return false;
    // A formula with a digit inside ("in pure H2O" + "6").
    if (FORMULA.test(s)) return true;
    const m = WORD.exec(s);
    if (!m || !VOWEL.test(m[0]) || (NO_WORD.test(m[0]) && !tail) || (m[0].length < 3 && /i/i.test(last) && m[0] !== "al")) return false;
    // Two letters, a capital first: a name ("Wu", "Li"), not a dimensionless number ("We" + "1"), a
    // symbol ("Ax" + "3") or an ion whose charge was lost ("Na" + "1"; "Au,6" is a citation).
    if (/^\p{Lu}\p{Ll}\p{M}*$/u.test(m[0])) return !DIMLESS.has(m[0]) && /^.[aeiouy]/u.test(m[0]) && !(!tail && ION.has(m[0]));
    return true;
}

/** Boxes `b` after boxes `a` of one citation: on one line, one box. */
function joinBoxes(a: number[][], b: number[][]): number[][] {
    const out = a.slice();
    for (const r of b) {
        const l = out[out.length - 1];
        const over = l && l[0] === r[0] ? Math.min(l[4], r[4]) - Math.max(l[2], r[2]) : -1;
        if (l && over > 0.5 * Math.min(l[4] - l[2], r[4] - r[2]) && r[1] - l[3] < 30 && l[1] - r[3] < 30) {
            out[out.length - 1] = [l[0], Math.min(l[1], r[1]), Math.min(l[2], r[2]), Math.max(l[3], r[3]), Math.max(l[4], r[4])];
        }
        else out.push(r);
    }
    return out;
}

/** Does the full stop (or ! or ?) at `i` end a sentence: a space after it (closing quotes
 *  and brackets allowed first) and a capital or an opening quote after that, or the text's
 *  end -- not after an abbreviation ("et al.", "Fig.", "e.g."), nor after an initial ("J.
 *  Smith"). */
function endsAt(text: string, i: number): boolean {
    const ch = text[i];
    if (ch !== "." && ch !== "!" && ch !== "?") return false;
    let j = i + 1;
    while (j < text.length && /["”’)\]]/.test(text[j])) j++;
    if (j < text.length && !/\s/.test(text[j])) return false;
    while (j < text.length && /\s/.test(text[j])) j++;
    if (j < text.length && !/[\p{Lu}"“‘'«]/u.test(text[j])) return false;
    if (ch !== ".") return true;
    let k = i;
    while (k > 0 && !/[\s([]/.test(text[k - 1])) k--;
    const tok = text.slice(k, i);
    if (ABBR.has(tok.toLowerCase())) return false;
    // One initial, "J.-P." or "Ch.-H."; not "the plane X-Y.".
    if (/^\p{Lu}$/u.test(tok) || /^\p{Lu}\p{Ll}*\.-\p{L}$/u.test(tok)) return false;
    if (/^(?:\p{L}\.)+\p{L}$/u.test(tok)) return false;
    return true;
}

/** Where the sentence that the stop at `i` ends is over (after the stop, and in Chinese after the quotation mark or
 *  bracket that closes with it); -1 when it ends none. Chinese prints no space after a stop, and several journals print
 *  a plain "." or "．" for "。" (hanrev141, 2026-12-23): such a point ends a sentence before a Chinese character, or
 *  after one before a capital -- not a number's ("2.1.节", "1.引言"), an abbreviation's nor dots that go on. */
export function endAfter(text: string, i: number): number {
    const ch = text[i];
    let j = i + 1;
    while (j < text.length && CLOSERS.test(text[j])) j++;
    if (HAN_STOP.test(ch)) return j;
    // "... a “crown.” Then": the closing quote is the ended sentence's.
    if (endsAt(text, i)) return i + 1 + /^["”’)\]]*/.exec(text.slice(i + 1, i + 9))![0].length;
    const next = /^\s?(.)/su.exec(text.slice(j, j + 3)), before = text.slice(Math.max(0, i - 24), i);
    if (!before || /[.．…]$/u.test(before) || /[.．…]/u.test(text[i + 1] || "")) return -1;
    if (!next) return ch === "．" ? j : -1;
    if (!HAN.test(next[1]) && !(HAN.test(before.slice(-1)) && /[\p{Lu}“‘「『《]/u.test(next[1]))) return -1;
    if (ch === "!" || ch === "?") return j;
    if (/\d$/.test(before)) return /[\p{Script=Han}=<>≈~～≤≥]\d+(?:\.\d+)*$/u.test(before) ? j : -1;
    const w = /[\p{Script=Latin}.]+$/u.exec(before);
    if (w && (ABBR.has(w[0].toLowerCase()) || /^\p{Lu}$/u.test(w[0]) || /^(?:\p{L}\.)+\p{L}$/u.test(w[0]))) return -1;
    return j;
}

/** Is the citation at [a, b) a number printed right after its sentence's stop, "……减小。[3]随后"? The stop's place, or
 *  -1. "。[3]提出了", "。[3]中" starts the next one. */
function hanAfterStop(text: string, a: number, b: number): number {
    let k = a;
    while (k > 0 && a - k < 2 && /[[［]/.test(text[k - 1])) k--;
    if (k === 0 || !/^[[［]*\d/.test(text.slice(k, b))) return -1;
    if (!HAN_STOP.test(text[k - 1]) && !(/[.．]/.test(text[k - 1]) && k > 1 && HAN.test(text[k - 2]))) return -1;
    const rest = text.slice(b, b + 5);
    if (/[[［]/.test(text.slice(k, a + 1)) && /^[\]］]?(?:[中等的和与與、，,也则則]|提出|指出|[认認][为為])/u.test(rest)) return -1;
    return /^[\]］]?\s?(?:\p{Script=Han}|$)/u.test(rest) ? k - 1 : -1;
}

/** The sentence of `text` around the citation at [a, b): the text before it and after it,
 *  spaces collapsed, each side cut to SIDE_MAX at a word with "…". A number right after a
 *  full stop, with a capital after it ("films.12 The crown ..."), is a superscript that
 *  ends its sentence. */
export function wvRefCiteSentence(text: string, a: number, b: number): { pre: string; post: string } {
    // Only a full stop, ! or ? is looked at (a regex finds them), and only as far as a side
    // is shown (SCAN_MAX): a book's 547 places took 4 ms with a test at every character over
    // 1500 (Barenblatt 1996, 2026-12-02). A side whose sentence goes on past the window is
    // cut there, "…" before or after it.
    const w0 = Math.max(0, a - SCAN_MAX);
    let start = w0;
    const own = hanAfterStop(text, a, b);
    for (const m of text.slice(w0, a).matchAll(STOPS)) {
        const e = w0 + m.index! === own ? -1 : endAfter(text, w0 + m.index!);
        if (e >= 0) start = Math.min(e, a);
    }
    const w1 = Math.min(text.length, b + SCAN_MAX);
    let end = w1;
    // "films.[12] The crown": the brackets, when only the number is the citation.
    const held = text[a - 1] === "[" && text[b] === "]", open = held ? a - 1 : a, close = held ? b + 1 : b;
    if (own >= 0) end = b + (/^[\]］]/.test(text.slice(b, b + 1)) ? 1 : 0);
    else if (open > 0 && /[.!?]/.test(text[open - 1]) && /^\s+\p{Lu}/u.test(text.slice(close, close + 4))) end = close;
    else for (const m of text.slice(b, w1).matchAll(STOPS)) {
        const e = endAfter(text, b + m.index!);
        if (e >= 0) { end = e; break; }
    }
    let pre = text.slice(start, a).replace(/\s+/g, " ").replace(/^ /, "");
    let post = text.slice(b, end).replace(/\s+/g, " ").replace(/ $/, "");
    if (start === w0 && w0 > 0 && pre.length <= SIDE_MAX) pre = "…" + pre;
    else if (pre.length > SIDE_MAX) {
        let cut = pre.slice(pre.length - SIDE_MAX);
        const sp = cut.indexOf(" ");
        if (sp >= 0 && sp < 30) cut = cut.slice(sp + 1);
        pre = "…" + cut;
    }
    if (end === w1 && w1 < text.length && post.length <= SIDE_MAX) post = post + "…";
    else if (post.length > SIDE_MAX) {
        let cut = post.slice(0, SIDE_MAX);
        const sp = cut.lastIndexOf(" ");
        if (sp > SIDE_MAX - 30) cut = cut.slice(0, sp);
        post = cut + "…";
    }
    return { pre, post };
}

/** Where the citation [a, b) of names and a year ends with the bracket it opened: Zotero's link stops at the year,
 *  "Smith (2001" + ")" (2026-12-26, MJT's note on the citations of two papers). `b` when no closing bracket follows. */
function closedAt(full: string, a: number, b: number): number {
    const t = full.slice(a, b), open = Math.max(t.lastIndexOf("("), t.lastIndexOf("["), t.lastIndexOf("（"));
    if (open < 0 || /[)\]）]/.test(t.slice(open))) return b;
    const m = (t[open] === "[" ? /^\s?\]/ : /^\s?[)）]/).exec(full.slice(b, b + 2));
    return m ? b + m[0].length : b;
}

/** A place being read: its run(s), block, offsets in the block's text, boxes. */
interface Raw {
    path: number[];
    block: SdtNode;
    start: number;
    end: number;
    rects: number[][];
    math: boolean;
    /** Right before it: a dash, and a number linked to an entry too ("[" + "10" + "–" + "12"). */
    ranged: boolean;
}

/** How a place stands in its text: what the paper's own way of citing is told from. */
interface How {
    /** A bare "(N)" with nothing before it that makes it a citation. */
    tag: boolean;
    /** Numbers in square brackets, in round ones, raised, plain; "" for a name or a year. */
    form: "" | "square" | "round" | "raised" | "plain";
    /** Numbers from 1 to 9 only, as exponents are. */
    low: boolean;
    /** Certainly a citation: several numbers, or a higher one, where a citation stands. */
    sure: boolean;
    stands: boolean;
    /** Several numbers: a list, a range. */
    several: boolean;
    /** ... its text just that, "7,8" or "2–4": no exponent is written so. */
    listed: boolean;
    /** "(N)" or "[N]" after its author's name. */
    authored: boolean;
    /** The same, or after "Ref.". */
    refd: boolean;
    /** In a round bracket, numbers only in it: "(22,11)", the "50" of "(250, 50)". */
    tuple: boolean;
    /** Is there a space before it (null: at its block's start)? */
    space: boolean | null;
}

function cmpPath(a: number[], b: number[]): number {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
    return a.length - b.length;
}

/** Each entry's places: `refs[i]` the paths its blocks' `backRefs` hold (lib/ref-list.ts
 *  gathers them), `labels[i]` its number as printed ("[12]") when its list is numbered,
 *  `entryTexts[i]` its text (the years an author-year entry's places must name), `apart[i]` whether it was cut out of a block
 *  that held another one (lib/ref-set-apart.ts). In document order; [] for an entry with none. */
export const wvRefCites = (...a: Parameters<typeof wvRefCitesSteps>): WvRefCite[][] => wvStepsNow(wvRefCitesSteps(...a));
/** wvRefCites, ten entries at a step. */
export function* wvRefCitesSteps(s: unknown, refs: Array<number[][] | undefined>, labels?: Array<string | undefined>, entryTexts?: Array<string | undefined>, apart?: Array<true | undefined>): WvSteps<WvRefCite[][]> {
    const doc = (s && typeof s === "object" ? s : {}) as SdtDoc;
    const out: Place[][] = refs.map(() => []);
    if (!Array.isArray(doc.content)) return out;
    const flats = new Map<SdtNode, Flat>();
    const flatOf = (n: SdtNode) => { let f = flats.get(n); if (!f) { f = flat(n); flats.set(n, f); } return f; };
    const raws = new Map<string, Raw | null>();
    /** A path read once, whichever entries name it. */
    const read = (path: number[]): Raw | null => {
        const key = path.join(".");
        if (raws.has(key)) return raws.get(key)!;
        let raw: Raw | null = null;
        const c = chain(doc, path);
        if (c && c.length) {
            let node: SdtNode | null = c[c.length - 1];
            let block: SdtNode | undefined = c.length > 1 ? c[c.length - 2] : undefined;
            if (typeof node.text !== "string") { block = node; node = firstRun(node); }
            if (node && block) {
                const f = flatOf(block);
                const at = f.at.get(node);
                if (at !== undefined) {
                    let rects = runBoxes(node) || rectsOf(node);
                    for (let k = c.length - 1; !rects.length && k >= 0; k--) rects = rectsOf(c[k]);
                    let end = at + node.text!.length;
                    // The rest of the citation: the next runs linked to one of the same entries.
                    const to = new Set((Array.isArray(node.refs) ? node.refs : []).map(String));
                    const kids = block.content || [];
                    const k0 = to.size ? kids.indexOf(node) : -1;
                    for (let k = k0 + 1; k0 >= 0 && k < kids.length; k++) {
                        const x = kids[k];
                        const xa = x ? f.at.get(x) : undefined;
                        if (!x || xa === undefined || !Array.isArray(x.refs) || !x.refs.some((q) => to.has(String(q)))) break;
                        if (!x.text!.trim()) continue;
                        end = xa + x.text!.length;
                        rects = joinBoxes(rects, runBoxes(x) || rectsOf(x));
                    }
                    // A power of ten's "10" is never linked (2032 of 2032 over 134 papers), a
                    // range's always is (20 of 20).
                    let k1 = kids.indexOf(node) - 1, dash = "";
                    while (k1 >= 0 && /^[\s‐-―−-]*$/.test(kids[k1]?.text ?? "x")) dash += kids[k1--].text;
                    const first = k1 >= 0 ? kids[k1] : undefined;
                    const ranged = !!first && Array.isArray(first.refs) && first.refs.length > 0
                        && /^\D?\d{1,4}\s*[‐-―−-]\s*$/.test((first.text || "") + dash);
                    if (rects.length) raw = { path, block, start: at, end, rects, math: c.some((x) => x.type === "math"), ranged };
                }
            }
        }
        raws.set(key, raw);
        return raw;
    };
    // Which entries name each path (several: resolved below).
    const owners = new Map<string, { path: number[]; who: number[] }>();
    refs.forEach((ps, i) => {
        for (const p of Array.isArray(ps) ? ps : []) {
            if (!isPath(p)) continue;
            const k = p.join(".");
            const o = owners.get(k);
            if (!o) owners.set(k, { path: p, who: [i] });
            else if (o.who[o.who.length - 1] !== i) o.who.push(i);
        }
    });
    const labelNum = (i: number): number => {
        const m = labels && labels[i] ? /\d{1,4}/.exec(String(labels[i])) : null;
        return m ? Number(m[0]) : NaN;
    };
    const mine: number[][][] = refs.map(() => []);
    const left: { path: number[]; i: number }[] = [];
    const yearsOf = (t: string) => new Set(Array.from(String(t || "").matchAll(YEARS), (m) => m[1]));
    const ofYear = (who: number[], cite: string) => {
        const ys = yearsOf(cite), hit = ys.size ? who.filter((i) => Array.from(yearsOf((entryTexts && entryTexts[i]) || "")).some((y) => ys.has(y))) : [];
        return hit.length ? hit : [who[0]];
    };
    /** Those of `who`, cut out of one block, that a citation names and dates ("Alder", or as much of it as is linked: "Ald"). A year alone does
     *  when the names are in none of them; names that only another piece begins with are that one's, whatever the year. */
    const ofName = (who: number[], cite: string) => {
        const names = cite.normalize("NFC").match(/\p{Lu}[\p{L}\p{M}]+/gu) || [], ys = yearsOf(cite), text = (i: number) => (entryTexts && entryTexts[i]) || "";
        const has = (i: number, end?: number) => text(i).slice(0, end).normalize("NFC").split(/[^\p{L}\p{M}]/u).some((w) => names.some((n) => w.startsWith(n)));
        const named = who.filter((i) => has(i, 60)), dated = who.filter((i) => Array.from(yearsOf(text(i))).some((y) => ys.has(y)));
        const both = dated.filter((i) => named.includes(i)), far = both.length ? both : dated.filter((i) => has(i));
        return far.length ? far : named.length ? [named[0]] : dated.length ? dated : [who[0]];
    };
    for (const { path, who } of owners.values()) {
        let to = who;
        // Named by several: "[3,4]" linked to [3] and to [4] is both's; "[2]" in a block cut
        // into [2] and [3] is [2]'s; numbered entries none of whose numbers it holds, the
        // first's or, by name, those of its year; entries without numbers (author-year), each's.
        if (who.length > 1) {
            const r = read(path);
            const cite = r ? flatOf(r.block).text.slice(r.start, r.end) : "";
            const ns = numbersIn(cite);
            const hit = who.filter((i) => ns.has(labelNum(i)));
            to = hit.length ? hit : who.some((i) => Number.isFinite(labelNum(i))) ? ofYear(who, cite) : apart && who.every((i) => apart[i]) ? ofName(who, cite) : who;
        }
        for (const i of to) mine[i].push(path);
        if (to !== who) for (const i of who) if (!to.includes(i)) left.push({ path, i });
    }
    /** A block's text with its other parts' around it (a paragraph cut by a page or a
     *  column: previousPart / nextPart), once per block: the sentence may begin or end
     *  there. `shift`: where the block's own text starts in it. */
    const wholes = new Map<SdtNode, { full: string; marks: string; shift: number }>();
    const wholeOf = (block: SdtNode) => {
        let w = wholes.get(block);
        if (!w) {
            const prev = nodeAt(doc, block.previousPart), next = nodeAt(doc, block.nextPart);
            const pt = prev ? flatOf(prev).text + " " : "";
            w = { full: pt + flatOf(block).text + (next ? " " + flatOf(next).text : ""), marks: (prev ? flatOf(prev).marks + "p" : "") + flatOf(block).marks, shift: pt.length };
            wholes.set(block, w);
        }
        return w;
    };
    // "9" + "−" + "15", the "9" linked to 9, 10 and 11: the group is a place of 10 and 11 too, when no other run of it is.
    for (const { path, i } of left) {
        const n = labelNum(i), p = Number.isFinite(n) && !mine[i].some((q) => q.slice(0, -1).join() === path.slice(0, -1).join()) ? read(path) : null;
        if (!p) continue;
        const { full, marks, shift } = wholeOf(p.block), g = groupOf(full, marks, p.start + shift, p.end + shift);
        if (numbersIn(full.slice(g.a, g.b)).has(n)) mine[i].push(path);
    }
    const pages = (doc.catalog && Array.isArray(doc.catalog.pages)) ? doc.catalog.pages : [];
    // Zotero labels a page without a printed number "-" (Liu 2021's first page, Barenblatt's
    // 29 such pages): "p. -" says nothing, the page's number does.
    const labelOf = (p: number) => {
        const l = pages[p] && pages[p].label;
        return l !== undefined && l !== null && /[\p{L}\p{N}]/u.test(String(l)) ? String(l) : String(p + 1);
    };
    const blockNos = new Map<SdtNode, number>();
    const blockNo = (n: SdtNode) => { let k = blockNos.get(n); if (k === undefined) { k = blockNos.size; blockNos.set(n, k); } return k; };
    const placesOf = (paths: number[][], i: number): void => {
        // Zotero names each source once per block (apply-refs.js addRef): too many paths is
        // too many places, and none of them is read. (A citation in two or three runs has a path for each.)
        if (paths.length > 3 * WV_REF_CITES_MAX) return;
        const rs = paths.map(read).filter((r): r is Raw => !!r).sort((a, b) => cmpPath(a.path, b.path));
        // Two nodes of one citation on one line: one place.
        const merged: Raw[] = [];
        for (const r of rs) {
            const last = merged[merged.length - 1];
            // A path to a later run of a citation already read on.
            if (last && last.block === r.block && r.start < last.end) {
                if (r.end > last.end) merged[merged.length - 1] = { ...last, end: r.end, rects: joinBoxes(last.rects, r.rects), math: last.math || r.math };
                continue;
            }
            if (last && last.block === r.block) {
                const gap = flatOf(r.block).text.slice(last.end, r.start).trim();
                const a = last.rects[last.rects.length - 1], b = r.rects[0];
                if (gap.length <= SAME_CITE_GAP && a[0] === b[0] && Math.abs(a[2] - b[2]) < 1.5 && Math.abs(a[4] - b[4]) < 1.5) {
                    const joined = [a[0], Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4])];
                    merged[merged.length - 1] = { ...last, end: r.end, rects: last.rects.slice(0, -1).concat([joined], r.rects.slice(1)), math: last.math || r.math };
                    continue;
                }
            }
            merged.push(r);
        }
        // A prose block Zotero took for a reference.
        const texts = merged.map((r) => flatOf(r.block).text.slice(r.start, r.end).trim());
        if (merged.length > WV_REF_CITES_MAX) return;
        const own = labelNum(i);
        const around = merged.map((r) => {
            const text = flatOf(r.block).text;
            return text.slice(Math.max(0, r.start - 80), r.start);
        });
        /** Its group of numbers, and whether a citation can stand there. */
        const placeOf = (r: Raw) => {
            const { full, marks, shift } = wholeOf(r.block);
            const g = groupOf(full, marks, r.start + shift, r.end + shift);
            const w0 = Math.max(0, g.a - 80);
            const pre = full.slice(w0, g.a);
            const cite = full.slice(g.a, g.b);
            const raised = /u/i.test(marks[g.a] || ""), sq = IN_SQUARE.exec(pre);
            // "in the range [10" + "3" + ", 10" + "5" + "]": a raised number's bracket is raised, or right before it.
            const inside = !!sq && (!raised || /^.[\s.]*$/.test(sq[0]) || /u/i.test(marks[g.a - sq[0].length]));
            return { ...g, pre, stands: inside || canStand(pre, marks.slice(w0, g.a), /\d/.test(full[g.b - 1]) ? full.slice(g.b, g.b + 16) : "",
                /\d\D+\d/.test(cite), cite, raised) };
        };
        let strict = false;
        if (merged.length > CITES_SOFT) {
            const tiny = new Map<string, number>();
            for (const t of texts) if (t.length <= 2) tiny.set(t, (tiny.get(t) || 0) + 1);
            let top = "", most = 0;
            for (const [t, n] of tiny) if (n > most) { top = t; most = n; }
            // ... unless the tiny text is the entry's own number: a superscript paper citing
            // its reference 3 as "3", 26 times or more, is citing it. Unless most of them stand
            // where no citation can: then only those that do are places.
            if (most >= CITES_TINY_SHARE * merged.length) {
                if (top !== String(own)) return;
                strict = 2 * merged.filter((r, k) => !BARE.test(texts[k]) || placeOf(r).stands).length < merged.length;
            }
        }
        const et = (entryTexts && entryTexts[i]) || "";
        const ys = yearsOf(et);
        const numbered = Number.isFinite(own);
        merged.forEach((r, k) => {
            const t = texts[k];
            const cy = yearsOf(t);
            const named = namesAuthor(t, et);
            const sameYear = Array.from(cy).some((y) => ys.has(y));
            const { full, shift, marks } = wholeOf(r.block);
            const g = /^[[(]?\s?\d/.test(t) ? placeOf(r) : { a: r.start + shift, b: r.end + shift, pre: "", stands: false };
            // Zotero's path names one run of "9−15": the entry's number may be in another.
            const inGroup = numbered && !numbersIn(t).has(own) && numbersIn(full.slice(g.a, g.b)).has(own);
            const holdsOwn = numbered && (inGroup || numbersIn(t).has(own));
            // Prose that Zotero typed as math keeps its plain citations.
            if (r.math && !(holdsOwn && SQUARE.test(t)) && !(named && sameYear)) return;
            const before = around[k];
            if (OBJ_START.test(t) || (OBJ_CITE.test(t) && (t.startsWith("(") ? OBJ_BEFORE_PAREN : OBJ_BEFORE_BARE).test(before))) return;
            if (ROUND_BARE.test(t) && CALL_BEFORE.test(before)) return;
            if (SQUARE.test(t) && (r.math ? MATH_BEFORE : IN_BEFORE).test(before)) return;
            // A power of ten's exponent, a range one too ("Re ∼ 10" + "2–3").
            if ((BARE.test(t) || LISTED.test(t)) && POWER_BEFORE.test(before) && !r.ranged) return;
            if (strict && BARE.test(t) && !g.stands) return;
            // A numbered entry's place holds its number (Zotero linked the "nly" of "only" to
            // reference 36, Liu 2021), or names its author and no other year.
            if (numbered) { if (!holdsOwn && !(named && (!cy.size || !ys.size || sameYear))) return; }
            // An author-year place naming years, none of them the entry's: Zotero's link is
            // to the wrong entry ("Thoroddsen2002" under Josserand & Thoroddsen 2016) -- and a
            // block two entries share gives each the citations of its own year.
            else if (ys.size && cy.size && !sameYear) return;
            const page = r.rects[0][0];
            const word = NAME_BEFORE.exec(before);
            const authored = /^[[(]/.test(t) && !!word && namesAuthor(word[0], et);
            const tag = ROUND_BARE.test(t) && !REF_BEFORE.test(before) && !authored;
            const a = inGroup ? Math.min(g.a, r.start + shift) : r.start + shift, b = inGroup ? Math.max(g.b, r.end + shift) : r.end + shift;
            const how: How = { tag, form: "", low: false, sure: false, stands: g.stands, several: false, listed: LISTED.test(t), authored, refd: authored || REF_LIST.test(g.pre), tuple: false, space: null };
            const nums = numbersIn(full.slice(g.a, g.b));
            if (!cy.size && (NUMBERS.test(t) || (ROUNDS.test(t) && !named)) && !Array.from(numbersIn(t)).some((n) => n >= 1500)) {
                const raised = /u/i.test(marks[r.start + shift]);
                /** Is it in a bracket: its own, raised as it is or right before it (not "[m" + "3")? */
                const opened = (re: RegExp) => {
                    const m = re.exec(g.pre);
                    return !!m && (!raised || /^.[\s.]*$/.test(m[0]) || /u/i.test(marks[g.a - m[0].length]));
                };
                // A plain number before "]" is in a square bracket of citations only when the bracket
                // holds numbers or words, not a unit ("U [m s " + "1" + "]"); its "[" out of reach, as before.
                const squared = raised ? opened(IN_SQUARE) : squareHeld(g.pre) || (full[g.b] === "]" && !IN_SQUARE_WORDS.test(g.pre));
                how.form = t[0] === "[" ? "square" : t[0] === "(" ? "round" : squared ? "square"
                    : opened(IN_ROUND) ? "round" : raised ? "raised" : "plain";
                how.tuple = how.form === "round" && ROUND_REST.test(full.slice(r.start + shift, r.start + shift + 80));
                how.low = Array.from(nums).every((n) => n < 10);
                how.several = nums.size > 1;
                how.sure = g.stands && (how.several || own > 9);
                how.space = g.a > shift ? /\s$/.test(g.pre) : null;
                // No reference is numbered 0: "(0, 1)", "[0, 1]".
                if (nums.has(0)) return;
                // An author's affiliation ("Alba Sicher,1 Tianqi Sai,1").
                // The last author's: the names line ends with it, or an affiliation's number follows it
                // ("... and Viola Bauernfeind" + "1,2"; "Mette-Jane Thoranel" + "1" + " 1 LadHyX").
                if (how.low && !page && NAMES_BEFORE.test(g.pre)) {
                    const next = full.slice(g.b, g.b + 40);
                    const ownEnd = shift + flatOf(r.block).text.length, line = full.slice(shift, g.a);
                    if (NAMES_AFTER.test(next) && mostlyNames(line)) return;
                    if (raised && !/^[[(]/.test(t) && (!full.slice(g.b, ownEnd).trim() || /^\s*\d/.test(next)) && namesOnly(line)) return;
                }
            }
            out[i].push(new Place(page, labelOf(page), r.rects, full, a, how.form ? b : closedAt(full, a, b), blockNo(r.block), how, figureOf(full, shift)));
        });
    };
    for (let i = 0; i < mine.length; i++) { if (i % 10 === 9) yield; placesOf(mine[i], i); }
    // The paper's own way of citing, told from its certain citations.
    const count = { square: 0, round: 0, raised: 0, plain: 0 };
    let tags = 0, bracketed = 0;
    const authored = { round: 0, square: 0 };
    let rounds = 0, refdRound = false;
    const spaced = { raised: [0, 0], plain: [0, 0] };
    const raisedOf = new Set<number>();
    const lists = { raised: new Set<string>(), plain: new Set<string>() };
    out.forEach((ps, i) => ps.forEach(({ how, cite, page, rects }) => {
        if (ROUND_BARE.test(cite)) tags++;
        else if (cite[0] === "[") bracketed++;
        if (how.authored && (how.form === "round" || how.form === "square")) authored[how.form]++;
        if (!how.form) return;
        if (how.form === "round" && !how.tag && !how.refd && !how.low) rounds++;
        if (how.form === "round" && how.refd) refdRound = true;
        const number = how.form === "raised" || how.form === "plain";
        if (!number || (how.stands && !how.refd)) count[how.form]++;
        if (number && how.sure && how.space !== null) spaced[how.form as "raised" | "plain"][how.space ? 1 : 0]++;
        if (number && how.several && how.stands && !how.refd && page) lists[how.form as "raised" | "plain"].add(rects[0].join());
        // (The first page's low numbers may be its authors' affiliations.)
        if (how.form === "raised" && how.stands && (page || labelNum(i) > 9)) raisedOf.add(i);
    }));
    // "(N)" after its author's name more often than "[N]": the paper cites so, its "[N]" are its
    // equations (J. Colloid Interface Sci.).
    const byRound = authored.round > 1 && authored.round > authored.square;
    // Several entries cited by a raised number: the "(N)" are its equations, however many.
    if (raisedOf.size >= STYLE_MIN && !byRound) count.round = tags = 0;
    const most = byRound ? 0 : Math.max(count.square, count.raised, count.plain);
    const dropRound = most >= STYLE_MIN && most > count.round;
    const dropTags = dropRound || (most > 0 && bracketed >= STYLE_MIN && bracketed > tags);
    // "(22,11)" in a paper of "[N]" is a mode, a point, equations (Primkulov 2025: 130 "[N]", 4 such
    // places): its round brackets are STYLE_FAR times rarer, and none follows its author's name or
    // "Ref." -- an OCR book's "[298,339]" read as "(298,339)" stays. The low ones do not
    // count: dropRound drops them already (the same paper's 41 "(2,1)" hid its "(22,11)").
    const dropTuples = dropRound && count.square === most && !refdRound && most >= STYLE_FAR * rounds;
    const forms = ["square", "round", "raised", "plain"] as const;
    const main = forms.reduce((x, y) => (count[y] > count[x] ? y : x));
    /** May a number drawn so, at such a place, be one of this paper's citations? */
    const citesSo = (how: How): boolean => {
        if (how.tag) return !dropTags;
        if (how.refd || !how.form || how.form === "square") return true;
        if (how.form === "round") return !(dropRound && how.low) && !(dropTuples && how.tuple);
        if (how.low && !how.stands && !(how.listed && how.form === main)) return false;
        // Drawn otherwise than its citations are: a low number; any number, in a paper of brackets.
        // Not where it comes in lists and ranges too, as no footnote mark does: a thesis of papers.
        if (how.form !== main && lists[how.form].size < STYLE_MIN && count[main] >= STYLE_MIN && count[main] > count[how.form]
            && (how.low || ((main === "square" || main === "round") && (!how.sure || count[main] >= STYLE_FAR * count[how.form])))) return false;
        const [near, far] = spaced[how.form];
        return !(how.low && !how.sure && how.space && near + far >= SPACE_MIN && near >= SPACE_SHARE * (near + far));
    };
    return out.map((ps) => {
        const kept: Place[] = [];
        for (const c of ps) {
            if (!citesSo(c.how)) continue;
            // Zotero's structure holds near-copies of some paragraphs (other blocks a few points
            // apart, Liu 2021: 21 of 78 places): the same paragraph on the same or the next page
            // is one place, the first. Paragraphs are read only for such a pair.
            if (kept.some((o) => o.cite === c.cite && Math.abs(o.page - c.page) <= 1 && sameParagraph(o, c))) continue;
            kept.push(c);
        }
        return kept;
    });
}

/** A place's sentence shortened for a few lines: the text before the citation cut to its
 *  last `preMax` characters, the text after it to its first `postMax`, each at a word, "…"
 *  where it was cut (a side already cut keeps its own). The section clamps a place to a few
 *  lines; cut at the end only, the clamp hid the citation itself behind its sentence's start
 *  in a narrow pane (fix round of 2026-12-02). */
export function wvRefCiteAround(c: { pre: string; post: string }, preMax: number, postMax = preMax): { pre: string; post: string } {
    let pre = c.pre, post = c.post;
    const bp = pre.replace(/^…/, ""), bq = post.replace(/…$/, "");
    if (bp.length > preMax) {
        let cut = bp.slice(bp.length - preMax);
        const sp = cut.indexOf(" ");
        if (sp >= 0 && sp < 20) cut = cut.slice(sp + 1);
        pre = "…" + cut;
    }
    if (bq.length > postMax) {
        let cut = bq.slice(0, postMax);
        const sp = cut.lastIndexOf(" ");
        if (sp > postMax - 20) cut = cut.slice(0, sp);
        post = cut + "…";
    }
    return { pre, post };
}

/** What a superscript number may be glued to: a word, a closing bracket or quote, a percentage, and the stops after it ("al.,"). */
const GLUED_TO = /[\p{L}\p{M})\]"”’»%][.,;:]{0,2}$/u;
/** The numbers of its group before it, glued to a word: "experimental" + "22," + "24". The word of three letters or
 *  "al": a unit's exponent is no group ("cm3,"), nor is a value ("Re = 1000,"). */
const GLUED_GROUP = /(?<=(?:\p{L}\p{Ll}{2}|\bal)[.,;:]{0,2})(?:\d{1,3}\s?[,;‐-―−-]\s?)+$/u;

/** A place's sentence in one line, for a menu's text only (refs.ts _wvRefsCitesPlaces; MJT 2026-12-25 16:30): cut
 *  around the citation (wvRefCiteAround), a thin space before a number the PDF raises and its text glues to the word
 *  ("Williamson24", "experimental22,24"), what the PDF does not name (U+FFFD) left out. The place keeps its text as
 *  read: it is matched and shown by that. Other citations of the sentence stay glued: only this one's
 *  place in it is known here. */
export function wvRefCitePlaceText(c: { pre: string; cite: string; post: string }, preMax: number, postMax = preMax): string {
    const clean = (s: string) => s.replace(/\uFFFD/g, "").replace(/\s+/g, " ");
    const near = wvRefCiteAround(c, preMax, postMax);
    let pre = clean(near.pre);
    const cite = clean(c.cite);
    if (/^\d/.test(cite)) {
        const g = GLUED_GROUP.exec(pre);
        if (g) pre = pre.slice(0, g.index) + "\u2009" + g[0];
        else if (GLUED_TO.test(pre)) pre += "\u2009";
    }
    return (pre + cite + clean(near.post)).replace(/ {2,}/g, " ").trim();
}

/** The figure or table a paragraph is the caption of ("fig10" for "FIG. 10. Comparison ..."). */
function figureOf(full: string, at: number): string {
    const m = CAPTION.exec(full.slice(at, at + 40));
    return m ? (m[1].slice(0, 3) + m[2]).toLowerCase() : "";
}

/** One line of the column of places in a reference's card (refs.ts _wvRefsCardCites): the place's
 *  index in the entry's `cites`, its page's label, and which place of that page it is in the
 *  paper's order (1 for the first: "p. 790"; 2 for the next one there: "p. 790 (2)"). */
export interface WvRefCitesLine {
    index: number;
    label: string;
    nth: number;
}

/** Every place, one line each, in the paper's order: the card's column, the plain menu's line and the
 *  right-click menu's list (modules/cites-list.ts). A place's `nth` counts it and the places
 *  before it on its page (by page index: two pages may print the same label). */
export function wvRefCitesLines(cites: ReadonlyArray<{ page: number; label: string }>): WvRefCitesLine[] {
    const seen = new Map<number, number>();
    return (Array.isArray(cites) ? cites : []).map((c: { page: number; label: string }, index) => {
        const nth = (seen.get(c.page) || 0) + 1;
        seen.set(c.page, nth);
        return { index, label: String(c.label), nth };
    });
}

/** The pages of places, each once, in their order, for a tooltip: "2, 3, 13", "…" past `most`; `count`: how many. */
export function wvRefCitesPages(cites: ReadonlyArray<{ page: number; label: string }>, most = 12): { count: number; pages: string } {
    const all = Array.from(new Map(cites.map((c) => [c.page, String(c.label)])).values());
    return { count: all.length, pages: all.slice(0, most).join(", ") + (all.length > most ? "…" : "") };
}

/** Are two places of one entry one, Zotero having copied their paragraph: in two blocks, the
 *  letters and digits around them the same (a copy may be cut shorter) on COPY_MIN, on
 *  COPY_NEAR_MIN when they are drawn a few points apart, on COPY_BOX in one and the same box. */
function sameParagraph(a: Place, b: Place): boolean {
    if (a.block === b.block || (a.fig && b.fig && a.fig !== b.fig)) return false;
    const ra = a.rects[0], rb = b.rects[0];
    const apart = (k: number) => Math.abs(ra[k] - rb[k]);
    const [pa, qa] = a.letters(), [pb, qb] = b.letters();
    /** Do they agree on at most `max` letters of each side? On how many (-1: they do not). */
    const agree = (max: number) => {
        const m = Math.min(max, pa.length, pb.length), n = Math.min(max, qa.length, qb.length);
        return pa.slice(pa.length - m) === pb.slice(pb.length - m) && qa.slice(0, n) === qb.slice(0, n) ? m + n : -1;
    };
    const same = agree(COPY_SIDE);
    const near = a.page === b.page && apart(1) <= COPY_NEAR_X && apart(2) <= COPY_NEAR_Y;
    if (same >= COPY_MIN || (near && same >= COPY_NEAR_MIN)) return true;
    return a.page === b.page && apart(1) < 2 && apart(2) < 2 && apart(3) < 2 && apart(4) < 2 && agree(COPY_BOX) >= 0;
}

/** A place, its sentence read when it is first asked for -- when a list of places opens:
 *  a book's 547 sentences were half the walk (Barenblatt 1996, 2026-12-02: 7 of 19 ms).
 *  Holds the text of its paragraph (shared by the paragraph's places) until then. */
class Place implements WvRefCite {
    readonly cite: string;
    private sen: { pre: string; post: string } | null = null;
    private lets: [string, string] | null = null;
    /** `block`: its block's number (never the node: the structure must not outlive its read).
     *  `fig`: the figure or table its block is the caption of. */
    constructor(readonly page: number, readonly label: string, readonly rects: number[][], private full: string, private a: number, private b: number, readonly block: number, readonly how: How, readonly fig: string) {
        this.cite = full.slice(a, b).replace(/\s+/g, " ").trim();
    }
    get form(): How["form"] {
        return this.how.form;
    }
    get named(): boolean {
        return this.how.refd;
    }
    /** The paragraph's last letters and digits before the citation and its first ones after it,
     *  COPY_SIDE at most on each side. Asked for before the sentence, which lets the text go. */
    letters(): [string, string] {
        if (!this.lets) {
            const only = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
            this.lets = [only(this.full.slice(Math.max(0, this.a - 3 * COPY_SIDE), this.a)).slice(-COPY_SIDE),
                only(this.full.slice(this.b, this.b + 3 * COPY_SIDE)).slice(0, COPY_SIDE)];
        }
        return this.lets;
    }
    private sentence(): { pre: string; post: string } {
        if (!this.sen) {
            this.sen = wvRefCiteSentence(this.full, this.a, this.b);
            this.full = "";
        }
        return this.sen;
    }
    get pre(): string { return this.sentence().pre; }
    get post(): string { return this.sentence().post; }
    /** As JSON, the place as WvRefCite reads it: the sentence's parts, not the paragraph a
     *  getter reads them from (a cache of entries would draw "undefined" otherwise). A
     *  structuredClone or a cloneInto copies own fields only: hand those a toJSON() copy. */
    toJSON(): { page: number; label: string; rects: number[][]; pre: string; cite: string; post: string } {
        return { page: this.page, label: this.label, rects: this.rects, pre: this.pre, cite: this.cite, post: this.post };
    }
}
