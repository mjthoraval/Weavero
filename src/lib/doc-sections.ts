// Where a paper's text names its own sections, appendices and chapters: "Section 3", "§5.2", "Appendices A and B", "Sec. II A",
// "Kapitel 4". As its figures' (lib/doc-mentions.ts, whose walk, sentences and letters' boxes these are). Pure
// (test/unit/doc-sections.unit.ts).
//
// A WRONG LINK IS WORSE THAN A MISSING ONE (MJT 2026-12-27, for the figures):
// - the targets are the headings PRINTED in the paper, by their number, from its outline or its pages (wvDsBest), never the titles a user typed in an edited outline; a
//   number two headings have names none, nor does one that stands alone among headings without numbers ("10 years later");
// - another work's: "Section 2 of Smith (2010)", "[3, section 2]", "their Appendix B", "SI Appendix, section 1", "Section 3 of the
//   Act". After "of" only this very paper is read, not a list of what others are called;
// - a small "section" with a number is one only after a word that leads to it ("in", "see", a bracket): "cross-section 3",
//   "the test section 2";
// - never in a heading, a contents list, a running head, nor the reference list.
import { UNIT_AFTER, wvCfItemsAt } from "./cite-find";
import { boxesOf, hull, isObj, kids, linesOf, nodesAt, one, textOf } from "./doc-nodes";
import type { SdtNode, WvDoPlace, WvDoRect } from "./doc-nodes";
import { JOINED, LISTED, wvDmIsOther, wvDmMentionsSteps, wvDmParasSteps, wvDmRuns, wvDmWhole } from "./doc-mentions";
import type { WvDmPara, WvDoMention } from "./doc-mentions";
import type { WvDoMarked } from "./doc-objects";
import { NUM_WORDS, romanValue, toRoman } from "./outline-numbers";
import { wvObjSeriesBefore } from "./ref-dest";

/** A heading of the paper's outline, in its order; `at`: where it is printed. */
export interface WvDsHead { title: string; at: WvDoPlace | null }
type Word = "section" | "appendix" | "chapter";
/** A heading the text can name. `head`: its index in the outline given; `num`: "3.2", "A", "II.A". */
export interface WvDocSection { word: Word; num: string; title: string; head: number; at: WvDoPlace; refs: WvDoMention[] }

// ---------------------------------------------------------------- the headings' numbers

const APP = "append(?:ix|ices|ixes|ice|ici)|annexe?s?|anhang|anhänge|ap[êé]ndices?";
const CHAP = "chapters?|chapitres?|kapiteln?|cap[íi]tulos?|capitol[oi]";
const SECT = "sections?|abschnitte?n?|sección|secciones|seção|seções|sezion[ei]";
const LETTER = "[A-Z](?:[.-]?\\d{1,2}(?:\\.\\d{1,2})*)?";
const ROMAN = "[IVX]{1,6}";
const H_WORD = new RegExp("^\\s*(?:(" + APP + ")|(" + CHAP + ")|(?:" + SECT + "|§))\\s*(?:(" + ROMAN + "|" + LETTER + "|\\d{1,3}(?:\\.\\d{1,2})*)(?![\\p{L}\\p{N}])|(" + NUM_WORDS.join("|") + ")(?!\\p{L}))", "iu");
const CHAPTER_END = /^[\s.:–—-]*(?:review|exercises?|problems|questions|answers|solutions?|summary|references|bibliograph|notes)/iu;
const H_NUM = /^\s*(S?\d{1,2}(?:\.\d{1,2})*)(?:\.(?=\s|\p{Lu})|(?=\s))\s*(?=[^\s\d])/u;
const H_LETTER = /^\s*([A-Z])((?:\.?\d{1,2})(?:\.\d{1,2})*)?(\.|:|\))?\s+(?=\S)/u;
const H_ROMAN = /^\s*([IVX]{1,6})(\.|:|\))?\s+(?=\S)/u;

interface Num { word: Word; num: string; sure: boolean; head: number }
/** "A1" and "A.1", "A-1" are one number. */
const norm = (n: string): string => n.replace(/^([A-Z])[.-]?(?=\d)/, "$1.").replace(/\s/g, "");

/** The numbers of the headings, each as the text may say it: a letter under a Roman number with it ("II.A"). */
function numbersOf(titles: readonly string[]): Num[] {
    const out: Num[] = [], romans = titles.filter((t) => { const m = H_ROMAN.exec(t); return !!m && m[1].length > 1 && !!m[2]; }).length > 1;
    let roman = "", letter = "", digit = "", numbers = false, late = false, lastNumber = -1;
    const early = new Set<Num>();
    titles.forEach((t, head) => {
        const w = H_WORD.exec(t);
        if (w) {
            const word: Word = w[1] ? "appendix" : w[2] ? "chapter" : "section", n = w[3] || String(NUM_WORDS.indexOf(w[4].toLowerCase()) + 1);
            // "Appendix a new view": the letter is a capital.
            if (w[3] && /^[a-z]/.test(n)) return;
            if (word === "appendix") late = true;
            // "Chapter 16 Review Questions": the end of a chapter, not its start.
            if (word === "chapter" && CHAPTER_END.test(t.slice(w[0].length))) return;
            roman = letter = "";
            out.push({ word, num: word === "chapter" && /^[IVX]+$/.test(n) ? String(romanValue(n)) : norm(n), sure: true, head });
            return;
        }
        if (/^\s*(?:appendi|annex|anhang|references?\b|bibliograph|acknowledg)/iu.test(t)) { late = true; roman = letter = ""; return; }
        const r = romans ? H_ROMAN.exec(t) : null;
        if (r && (r[2] || r[1].length > 1) && !(r[1] === "I" && roman && letter === "H")) { roman = r[1]; letter = digit = ""; out.push({ word: "section", num: roman, sure: false, head }); return; }
        const d = H_NUM.exec(t);
        if (d) {
            if (roman) { if (letter && /^\d{1,2}$/.test(d[1])) { digit = d[1]; out.push({ word: "section", num: roman + "." + letter + "." + digit, sure: true, head }); } return; }
            digit = "";
            numbers = true;
            lastNumber = head;
            out.push({ word: "section", num: d[1], sure: d[1].includes("."), head });
            return;
        }
        const small = roman && letter && digit ? /^\s*([a-z])[.)]\s+\S/.exec(t) : null;
        if (small) { out.push({ word: "section", num: [roman, letter, digit, small[1]].join("."), sure: true, head }); return; }
        const l = H_LETTER.exec(t);
        if (!l) return;
        if (roman && !l[2] && l[3]) { letter = l[1]; digit = ""; out.push({ word: "section", num: roman + "." + letter, sure: true, head }); return; }
        // An appendix's letter: after the paper's own numbers, or its "Appendix"; "A simple model" is told by its neighbours below.
        if (!roman && (numbers || late)) { const x: Num = { word: "appendix", num: norm(l[1] + (l[2] || "")), sure: !!l[2], head }; out.push(x); if (!late) early.add(x); }
    });
    // "2 Methods", "A. Cells", "3 Results": a part of 2, "Section A", no appendix.
    const real = out.map((x): Num => (early.has(x) && x.head < lastNumber ? { ...x, word: "section" } : x));
    // A number that stands alone is none: "10 years later", "A simple model".
    const has = new Set(real.map((x) => x.word + x.num));
    return real.filter((x) => {
        if (x.sure) return true;
        const near = (n: string) => has.has(x.word + n);
        if (/^\d+$/.test(x.num)) return near(String(Number(x.num) - 1)) || near(String(Number(x.num) + 1)) || near(x.num + ".1");
        if (/^[A-Z]$/.test(x.num) && !/^[IVX]$/.test(x.word === "section" ? x.num : "")) return near(String.fromCharCode(x.num.charCodeAt(0) - 1)) || near(String.fromCharCode(x.num.charCodeAt(0) + 1)) || near(x.num + ".1");
        return true;
    });
}

/** The headings by what names them; null for a number two of them have. */
class Heads {
    private by = new Map<string, number | null>();
    readonly chapters: boolean;
    /** "II", then "A.": its "Sec. A" is a part of the section one reads, never Appendix A. */
    readonly lettered: boolean;
    constructor(nums: readonly Num[]) {
        this.chapters = nums.some((x) => x.word === "chapter");
        this.lettered = nums.some((x) => x.word === "section" && /^[IVX]+\.[A-Z]$/.test(x.num));
        for (const x of nums) { const k = x.word + x.num; this.by.set(k, this.by.has(k) ? null : x.head); }
        // "Chapter 3" printed after all of 3.1, 3.2: that of the solutions at the end. (A book may number each chapter's sections from 1.)
        for (const x of nums) {
            const own = x.word === "chapter" ? nums.filter((y) => y.word === "section" && y.num.startsWith(x.num + ".")) : [];
            if (own.length && own.every((y) => y.head < x.head)) this.by.set(x.word + x.num, null);
        }
    }
    get(word: Word, n: string): number | null {
        const of = (w: Word, k: string) => this.by.get(w + k);
        const or = (a: number | null | undefined, b: () => number | null | undefined) => (a === undefined ? b() : a);
        let h: number | null | undefined;
        // Never "3 Films" for "chapter 3": a thesis has many a small "3. Results" of the papers in it.
        if (word === "chapter") h = of("chapter", n);
        // "Section 3" of a book is one of its chapter's, nobody knows which.
        // "A" of a part and of an appendix: nobody knows which.
        else if (word === "section") h = (this.chapters && /^\d+$/.test(n)) || (/^[A-Z]$/.test(n) && this.by.has("section" + n) && this.by.has("appendix" + n)) ? null : or(of("section", n), () => (!this.lettered && /^[A-Z](?:\.|$)/.test(n) ? of("appendix", n) : null));
        else h = or(of("appendix", n), () => (/^[A-Z]\.\d/.test(n) ? of("section", n) : null));
        return h === undefined ? null : h;
    }
}

// ---------------------------------------------------------------- the words

const WORD = new RegExp("(?<![\\p{L}\\p{N}-])(?:(" + APP + "|app\\.)|(" + CHAP + "|chaps?\\.|kap\\.)|(sub)?(?:" + SECT + "|sects?\\.?|secs?\\.?|abschn\\.)|(§§?))\\s{0,2}", "giu");
const PLURAL = /(?:s|ces|ici|§§|abschnitten?|kapiteln?|anhänge|secciones|seções|sezioni|capitoli)\.?\s*$/iu;
/** "3", "3.2", "S1"; "II", "II A", "II-B", "II B 2", "II B 2 a"; "3and": a lost space; an appendix's "A", "A.1", "A1". */
const ITEM_SEC = /^([IVX]{1,6}(?:\s?[.\s-]\s?[A-Z](?!\p{L})(?:\s?[.\s-]?\s?\d{1,2}(?:\s?[a-z](?![\p{L}\p{N}]))?)?)?(?![\p{L}\p{N}])|[A-Z](?:[.-]?\d{1,2}(?:\.\d{1,2})*)?(?![\p{L}\p{N}])|\d{1,3}(?:\.\d{1,2})*(?=\p{Ll}{4}|(?:and|or|is|are|we|in|of|to|for)(?!\p{L}))|\d{1,3}(?:\.\d{1,2})*(?![\p{L}\p{N}]))(?!(?:\.|:|\*)\d|[-‐]\p{L})/u;
const SEP = /^\s*(?:,?\s*(?:and|or|&|to|through|und|bis|et|ou|à|y|e|a)(?=\s)|,|[–—−-])\s*/u;
const RANGE = /[–—−-]|to|through|bis|à/u;
/** What leads to a small "section 3". */
const LEADS = /(?:^|[([,;:.–—"“])\s*$|(?<![\p{L}-])(?:in|of|see|from|to|and|or|through|by|with|at|as|also|e\.g\.|i\.e\.|cf\.?|per|under|next|following|previous|preceding|present|current|this|the|both|than|for|until|after|before|via|when|while|if|where|because|then|thus|later|only|main|dans|la|les|de|à|aux|au|voir|et|ou|cette|im|den|dem|der|siehe|und|oder|vgl\.?|en|las|ver|véase|y|nella|della|e|na|no|da|do|nas|das)\s+$/iu;
const NOT_SECTION = /(?:cross|test|working|measuring|thin|conic|golden|histological|inlet|outlet|entrance|wall|tissue|serial|tube|pipe|channel|duct|lower|upper|middle|journal|special)[-‐\s]?$/iu;
/** A law, a standard, a manual: "the Clean Air Act, Section 112". */
const LAW = "(?:acts?|code|laws?|bill|statutes?|regulations?|directive|constitution|treaty|convention|agreement|standards?|manual|handbook|guidelines?|rules|ordinance|decree|order)";
const LAW_BEFORE = new RegExp("(?<!\\p{L})(?:" + LAW + "|U\\.?S\\.?C\\.?|C\\.?F\\.?R\\.?|RFC\\s?\\d*|ISO[\\s\\d:-]*|IEC[\\s\\d:-]*|ASTM[\\s\\p{L}\\d-]*)\\s*,?\\s*(?:(?:of\\s+)?\\(?\\d{4}\\)?\\s*,?\\s*)?\\(?$", "iu");
/** "DIN 1234, Section 5"; its capitals count: not "the end of". */
const STANDARD_BEFORE = /(?<!\p{L})(?:DIN|EN|BS|VDI|NF|JIS|Eurocode)(?:[\s-][\dA-Z][\dA-Z:.-]*){1,3}\s?,?\s?\(?$/u;
/** ... or named after the number: "Section 3 EPBC Act", "§ 3 BGB", "§ 3 Abs. 2 BGB". */
const LAW_AFTER = new RegExp("^\\s(?:[\\p{Lu}][\\p{L}-]*\\s){1,5}(?:Act|Code|Law|Statute|Regulations?|Directive)(?!\\p{L})|^\\s?(?:Abs\\.|Absatz\\s)", "u"), LAW_SHORT = /^\s\p{Lu}[\p{L}]{0,6}\p{Lu}(?!\p{L})/u;
/** The parts of a law's section, "Section 3(a)(1) of the Act", and what may stand before "of": "Sections 3 and 4, respectively, of Smith (2010)". */
const PARTS = /^(?:\s?\((?:[a-z]|[ivx]{1,4}|\d{1,2})\))+|^\s?,?\s?(?:respectively|resp\.)\s?,?/u;
/** "Section 3 and Fig. 2 of Smith (2010)". */
const AND_ITS = /^\s?(?:,|,?\s?and|&)\s(?:figs?\.|figures?|tables?|eqs?\.|equations?|appendix|chapters?|ref\.)\s?\(?[\dA-Z][\d.]*[a-z]?\)?(?=\s(?:of|in)\s)/iu;
/** "See Section 3, Smith (2010)." and no more; "In Section 3, Smith (2010) is used" is the paper's own. */
const THEIRS_AFTER = /^\s?,\s\p{Lu}[\p{L}’'-]+(?:\s(?:and|&)\s\p{Lu}[\p{L}’'-]+|\set\sal\.?)?\s?(?:[([]\s?\d{4}[a-z]?\s?[)\]]|\[\d{1,3}\])\s?(?:[.;)]|$)/u;
/** Another document's, before the word: "SI Appendix, section 2", "Online Appendix B", "Smith (2010), Section 3", "[5] §2", "vol. 2, sect. 3". */
const DOC_BEFORE = /(?<!\p{L})(?:S\.?I\.?|E?SM|SOM|suppl\p{L}*|supporting(?:\s+information)?|online|electronic|web|internet|technical|data)\s*(?:appendix|materials?|information|text|methods)?\s*,?\s*\(?$|(?<!\p{L})(?:vol|ser|bd|book|part|pt)\.?\s*[\dA-Z]{1,5}\s*,\s*$/iu;
/** Not "... by Smith [5] (Section 3)", "(Smith 2010; Section 3)": in real papers that is the paper's own (14 of 14 read, 2026-12-30). */
const CITED_BEFORE = /(?:\]|(?<!\d)(?:1[89]|20)\d\d[a-z]?\s?\)?)\s*,?\s*(?:see\s+)?$|(?<!\p{L})refs?\.?\s?\[?\d{1,3}\]?(?:[’']s)?\s?[,;]?\s?\(?$|(?<!\p{L})et\sal\.?\s?,\s?(?:see\s)?$|(?<!\p{L})(?:ibid|op\.\s?cit|loc\.\s?cit)\.?\s?,?\s?$/iu;
/** "see Lamb, Hydrodynamics, §3". */
const BOOK_BEFORE = /(?<!\p{L})(?:[Ss]ee|[Cc]f\.)\s(?!Fig|Tab|Eq|Sec|App|Chap|Ref)\p{Lu}[\p{L}’'-]+,\s(?!Fig|Tab|Eq|Sec|App|Chap|Ref)\p{Lu}[^.,;()]{3,60},\s$/u;
/** In a bracket that a citation opens: "[5, p. 12, Section 3]", "(1967, pp. 3-4, Section 3)". */
const CITED_IN = /^\[\s?\d{1,3}\s?[,;]|^\([^;]*(?<!\d)(?:1[89]|20)\d\d[a-z]?\s?,[^;]*$/u;
const PAPER_BEFORE = /(?<!\p{L})(?:(?:companion|accompanying|previous|earlier|their|his|her|that|\p{L}+[’']s)\s(?:paper|article|work|(?:text)?book|monograph|thesis|report|review))\s?,?\s?(?:see\s)?[[(]?$/iu;
/** "the PhD thesis of Smith, Section 3". */
const WORK_BEFORE = /(?<!\p{L})(?:paper|article|(?:text)?book|monograph|thesis|dissertation)\s(?:of|by)\s\p{Lu}\p{Ll}[\p{L}’'-]*\s?,?\s?(?:see\s)?[[(]?$/u;
/** "Chapter 2, Section 3" where no heading says a chapter: another work's; not "Chapter 2 (Section 2.4)" of a thesis, nor "Chapter IV, § 38" of
 *  a book that numbers its sections through. */
const CHAPTER_BEFORE = new RegExp("(?<!\\p{L})(?:" + CHAP + "|chaps?\\.|ch\\.)\\s?(\\d{1,2}|[IVX]+)\\s?,?\\s?\\(?$", "iu"), OF_CHAPTER = new RegExp("^\\s?,?\\s(?:of|in|de|du|des|von)\\s(?:the\\s)?(?:" + CHAP + "|chap\\.|ch\\.)\\s?(\\d{1,2}|[IVX]+)(?!\\p{L})", "iu");
const THROUGH = 12;
function otherChapter(t: string, a: number, b: number, num: string): boolean {
    const m = CHAPTER_BEFORE.exec(t.slice(Math.max(0, a - 40), a)) || OF_CHAPTER.exec(t.slice(b, b + 40)), n = /^(\d+)(\.)?/.exec(num);
    if (!m || !n) return false;
    return n[2] ? Number(n[1]) !== (/^\d/.test(m[1]) ? Number(m[1]) : romanValue(m[1].toUpperCase())) : Number(n[1]) <= THROUGH;
}
/** A part of an apparatus: "between section 1 and section 2", "the inlet of section 2", "section 2 (diameter 3 mm)". */
const PART_BEFORE = /(?<!\p{L})between\s(?:sections?\s\d\s?and\s)?$|(?<!\p{L})(?:inlet|outlet|exit|entrance|entry|width|length|area|diameter|height|walls?)\sof\s$/iu, PART_AFTER = /^\s?\((?:(?:of|with|its|the|a)\s)*(?:inner\s|outer\s|internal\s)?(?:diameter|width|length|height|area|radius)(?!\p{L})/iu;
/** "Section 3 therein", "in the book", "in Landau and Lifshitz". */
const IN_OTHER = /^\s?,?\s?(?:therein|thereof)(?!\p{L})|^\s?\]?,?\sin\s(?:th(?:is|e\ssame)\s(?:volume|issue)|that\s(?:paper|article|work)|(?:(?:the|a|an|his|her|their|our)\s)?(?:books?|textbooks?|monographs?|companion|online|electronic|supporting|supplement\p{L}*|S\.?I\.?|E?SM)(?!\p{L}))/iu;
const IN_NAMES = /^\s?,?\sin\s\p{Lu}[\p{L}’'-]+\s(?:(?:and|&)\s\p{Lu}|et\sal|[([]\s?\d)/u;
/** After "of": this paper, and nothing else. */
const OF = /^\s*,?\s*(?:of|de|du|des|von|der|di|del|della|do|da)\s+/iu;
const OF_THIS = new RegExp("^(?:(?:the|our|this|that\\s+same)\\s+)?(?:(?:present|current|main)\\s+)?(?:paper|article|manuscript|work|study|text|thesis|dissertation|chapter|report|document|letter|monograph|book|review|notes?)(?!\\p{L})(?!\\s+(?:by|of|\\[))|^this\\s+(?!" + LAW + "(?!\\p{L}))|^(?:cet|cette|ce)\\s|^(?:dieser|dieses)\\s", "iu");
const THAT_ONE = /^the\s+(?:book|text|article|report|document|letter|monograph|thesis|dissertation|review|notes?)(?!\p{L})/iu;
const CITE_AFTER = /^\s*,?\s*(?:in\s+)?(?:\(?refs?\.?\s?\[?|\[\s?)\d/iu;
const FOLLOWS = /^\s*(?:[.:|—]|–\s)/u;

/** "Appendix G Power-law spectra 696", "Chapter 7 Films": a line of the contents, or a heading set as text. */
const TITLE_THEN = /^\s*[.:|—–]?\s*\p{Lu}(?:.*[^\s.;:!?)])?\s*$/u;

/** Is the section named at [a, b) of `t` another document's, or none? `word`: as it is written; `lead`: the text a page cut before. */
function isNone(t: string, a: number, b: number, word: string, lead: string): boolean {
    const before = (a < 90 ? lead : "") + t.slice(Math.max(0, a - 90), a), then = t.slice(b, b + 90), open = /[[(][^()[\]]*$/u.exec(before);
    if (/^\s*sub/iu.test(word) === false && NOT_SECTION.test(before)) return true;
    if (/^[\p{Ll}]/u.test(word) && !LEADS.test(before)) return true;
    // "within 3 sec. 5 drops": seconds.
    if (/^secs?\.?/iu.test(word) && /\d\s*$/.test(before)) return true;
    if (LAW_BEFORE.test(before) || DOC_BEFORE.test(before) || CITED_BEFORE.test(before) || PAPER_BEFORE.test(before) || WORK_BEFORE.test(before) || (open && CITED_IN.test(open[0])) || wvObjSeriesBefore(before)) return true;
    if (BOOK_BEFORE.test(before) || STANDARD_BEFORE.test(before) || LAW_AFTER.test(then) || THEIRS_AFTER.test(then) || (/§/.test(word) && LAW_SHORT.test(then)) || /(?<!\p{L})an?\s$/iu.test(before)) return true;
    if (word.startsWith("s") && (PART_BEFORE.test(before) || PART_AFTER.test(then))) return true;
    for (const rest of [then, then.replace(PARTS, ""), then.replace(AND_ITS, "")]) {
        const of = OF.exec(rest), whose = of && rest.slice(of[0].length);
        if (whose && (!OF_THIS.test(whose) || THAT_ONE.test(whose))) return true;
    }
    return CITE_AFTER.test(then) || IN_OTHER.test(then) || IN_NAMES.test(then) || wvDmIsOther("section", t, a, b, lead);
}

/** The numbers between two of a range, "3.1" and "3.4"; "A" and "C"; "II" and "IV". */
function between(a: string, z: string, roman: boolean): string[] {
    if (roman && /^[IVX]+$/.test(a) && /^[IVX]+$/.test(z)) return Array.from({ length: Math.max(0, romanValue(z) - romanValue(a) - 1) }, (_x, i) => toRoman(romanValue(a) + 1 + i));
    const x = /^(.*?)(\d+|[A-Z])$/u.exec(a), y = /^(.*?)(\d+|[A-Z])$/u.exec(z), out: string[] = [];
    if (!x || !y || x[1] !== y[1] || /\d/.test(x[2]) !== /\d/.test(y[2])) return out;
    if (/\d/.test(x[2])) { if (Number(y[2]) - Number(x[2]) < 20) for (let k = Number(x[2]) + 1; k < Number(y[2]); k++) out.push(x[1] + k); }
    else for (let k = x[2].charCodeAt(0) + 1; k < y[2].charCodeAt(0); k++) out.push(x[1] + String.fromCharCode(k));
    return out;
}

/** "Sections 4–5 μm thick": the list goes on to a value. */
const VALUE_ONE = /^\s?(?:[–—−-]|to\s)\s?\d+(?:\.\d+)?/u, VALUE_MORE = /^\s?(?:[–—−-]|(?:to|and|or)\s)\s?\d+(?:\.\d+)?/u;
/** What a section does, after its letter: "Sec. II A describes", "II A we show"; not "In Sec. II A drop falls". */
const DOES = /^\s(?:\p{Ll}+(?<!s|u|i)s|and|or|to|we|in|of|for|on|at|as|by|is|was|are|were|has|have|that|which|the|it|with|above|below|can|will|may|also|where|when|but|then)(?!\p{L})/u;
type Items = ReturnType<typeof wvCfItemsAt>;
/** After the letter: a stop and a capital, "A. Lostrel", "A.-B. Lostrel". A sentence's end looks the same. */
const INITIAL = /^\.\s?[-‐]?\p{Lu}/u;
/** Is the lone letter `it` an author's initial after the list `out`, "Sections 2 and 3, A. Lostrel"? It goes on with a list of its own kind:
 *  "Appendices A and B. The", "Secs. II A and B. We", "Secs. II and V. We"; not after a comma alone when the "and" has been. */
function isInitial(out: Items, it: Items[number], then: string): boolean {
    if (!out.length || !/^[A-Z]$/.test(it.num) || !INITIAL.test(then)) return false;
    const last = out[out.length - 1].num, kind = /^[IVX]+$/.test(last) ? /^[IVX]$/.test(it.num) : /[A-Z]$/.test(last);
    return !kind || (/^\s*,\s*$/.test(it.sep) && out.some((x) => /\p{L}|&/u.test(x.sep)));
}
/** The items without a sentence's own "A" or "I": "Sections 2 and 3, A drop", "Secs. II and III, I show", "Sec. III. A drop". */
function noArticle(t: string, items: Items): Items {
    const out: Items = [], letters = items.length > 0 && /^[A-HJ-UWYZ]/.test(items[0].num);
    for (const it of items) {
        const then = t.slice(it.b, it.b + 24), m = /^([IVX]+)(\s?\.\s|\s)A$/u.exec(it.num);
        if (out.length && !letters && /^[AI]$/.test(it.num) && /^\s\p{Ll}/u.test(then)) break;
        if (isInitial(out, it, then)) break;
        if (m && /^\s\p{Ll}/u.test(then) && !DOES.test(then)) { if (m[2].includes(".")) out.push({ ...it, b: it.a + m[1].length, num: m[1] }); break; }
        out.push(it);
    }
    return out;
}

/** The places `t` names a heading of `heads`: [a, b) runs from the word to the number. `own`: its number is written there, not one
 *  between two of a range. */
function namesIn(t: string, heads: Heads, lead: string): Array<{ word?: Word; num?: string; head: number; a: number; ia: number; b: number; own: boolean }> {
    const out: ReturnType<typeof namesIn> = [], lists: Array<{ a: number; b: number; from: number; to: number; other: boolean }> = [];
    const said = (word: Word, a: number, at: number, w: string) => {
        let items = wvCfItemsAt(t, at, ITEM_SEC, SEP, false, UNIT_AFTER);
        // "Section II–V": a range, no part V of II.
        const parts = items.length === 1 ? /^([IVX]+)\s?[-–]\s?([IVX]+)$/.exec(items[0].num) : null;
        if (parts && heads.get(word, parts[1] + "." + parts[2]) === null) items = [{ ...items[0], b: items[0].a + parts[1].length, num: parts[1] }, { ...items[0], num: parts[2], sep: "-" }];
        if (!items.length) return;
        const most = PLURAL.test(w), end = items[items.length - 1].b, v = (most ? VALUE_MORE : VALUE_ONE).exec(t.slice(end, end + 20));
        if (v && UNIT_AFTER.test(t.slice(end + v[0].length, end + v[0].length + 8))) return;
        // One section's word, then a value: "In Section 3, 4 drops"; "Section 3 and 4.2" goes on.
        if (!most) { const cut = items.findIndex((it, i) => i > 0 && !(it.num.includes(".") && items[0].num.includes(".")) && !/^\s*[–—−]/u.test(it.sep)); if (cut > 0) items = items.slice(0, cut); }
        // "u = sec2 θ": a secant, no "Sec. 2".
        if (/^secs?$/iu.test(w)) return;
        // "A flat disk of section A": an area. A text's own is "Section A", "Sec. A".
        if (word === "section" && w.startsWith("s") && !/\./.test(w) && items.some((it) => /^[A-Z]$/.test(it.num))) return;
        items = noArticle(t, items);
        if (!items.length) return;
        // Whose "Section 3 and 4 of [7]" is, its end says, a word for one or not.
        const b = items[items.length - 1].b, list = { a, b: Math.max(b, end), from: out.length, to: out.length, other: (!heads.chapters && word !== "chapter" && otherChapter(t, a, b, items[0].num)) || isNone(t, a, b, w, lead) || (end > b && isNone(t, a, end, w, lead)) };
        lists.push(list);
        if (list.other) return;
        let last = "";
        items.forEach((it, i) => {
            const roman = /^[IVX]{1,6}(?=[.\s-]|$)/.test(it.num) && word !== "appendix";
            const n = word === "chapter" && /^[IVX]+$/.test(it.num) ? String(romanValue(it.num)) : roman ? it.num.replace(/\s?[.\s-]\s?/g, ".").replace(/(?<=\.[A-Z])(?=\d)/, ".").replace(/(?<=[A-Z\d])(?=[a-z]$)/, ".") : /^[A-Z]$/.test(it.num) && /^[IVX]+\.[A-Z]/.test(last) ? last.replace(/\..*$/, "") + "." + it.num : norm(it.num);
            const put = (k: string, own: boolean) => { const h = heads.get(word, k); if (h !== null) out.push({ word, num: k, head: h, a, ia: it.a, b: it.b, own }); };
            if (i && RANGE.test(it.sep)) between(last, n, roman).forEach((k) => put(k, false));
            put(n, true);
            last = n;
        });
        list.to = out.length;
    };
    // Then a number or a capital at once: "Sec.IV" and "appendixA" lost their space, "sectional" is another word.
    for (const m of t.matchAll(WORD)) if (/[\dA-Z]/.test(t[m.index + m[0].length] || "")) said(m[1] ? "appendix" : m[2] ? "chapter" : "section", m.index, m.index + m[0].length, m[0]);
    // "Section 2 and Section 3 of Smith (2010)": the first is Smith's too (doc-mentions.ts does the same).
    const gone = new Set<number>();
    for (let i = lists.length - 2, joined = false; i >= 0; i--) {
        const x = lists[i], y = lists[i + 1], gap = t.slice(x.b, y.a);
        joined = y.other && (JOINED.test(gap) || (joined && LISTED.test(gap)));
        if (!joined) continue;
        x.other = true;
        for (let k = x.from; k < x.to; k++) gone.add(k);
    }
    if (gone.size) out.splice(0, out.length, ...out.filter((_x, k) => !gone.has(k)));
    // Chinese: 第3节, 第2.1節, 第三章 is left; 附录A.
    if (/[节節章录錄]/u.test(t)) {
        for (const m of t.matchAll(/第\s?(\d{1,2}(?:\.\d{1,2})*)\s?([节節章])|附[录錄]\s?([A-Z]|\d{1,2})(?![\p{L}\p{N}])/gu)) {
            const h = heads.get(m[3] ? "appendix" : m[2] === "章" ? "chapter" : "section", m[1] || m[3]);
            if (h !== null) out.push({ head: h, a: m.index, ia: m.index, b: m.index + m[0].length, own: true });
        }
    }
    return out;
}

const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** A heading's words, its number left out. */
const bare = (s: string) => letters(s.replace(H_WORD, "").replace(H_NUM, "").replace(H_LETTER, "").replace(H_ROMAN, ""));

/** The place Zotero's own link on the letters [a, b) of `p` goes to; null without one. */
function linkOf(root: unknown[], p: WvDmPara, a: number, b: number): WvDoPlace | null {
    for (const x of p.parts) for (const r of wvDmRuns(x.node)) {
        const from = x.from + r.at;
        if (from >= b || from + r.t.length <= a || !Array.isArray(r.n.refs)) continue;
        for (const path of r.n.refs) { const c = nodesAt(root, path), box = c.length ? boxesOf(c[c.length - 1])[0] : null; if (box) return { page: box.page, rect: box.r }; }
    }
    return null;
}
/** Does a link that ends at `to` go to the heading `mine` of `heads`? On its page, yes: where on the page a PDF's own link ends is
 *  often its top, or a line of the section, and the number says which heading. On another page it ends in the section `mine` begins,
 *  or right before it, never at another heading's own line. */
function goesTo(to: WvDoPlace, heads: readonly WvDsHead[], mine: number): boolean {
    const at = heads[mine].at as WvDoPlace, y = to.rect[3];
    if (at.page === to.page) return true;
    if (heads.some((h, i) => i !== mine && h.at && h.at.page === to.page && Math.abs(h.at.rect[3] - y) < 12)) return false;
    let under = -1;
    heads.forEach((h, i) => { if (h.at && (h.at.page < to.page || (h.at.page === to.page && h.at.rect[3] >= y))) under = i; });
    return under === mine || (under + 1 === mine && at.page === to.page + 1);
}

/** The headings of `heads` that the structure's blocks `root` name, each with its mentions. `seen`:
 *  told of each place that was read, with where Zotero's own link on it goes (the accuracy check). */
export function wvDocSections(root: unknown[], heads: readonly WvDsHead[], seen?: Seen): WvDocSection[] { return wvDmWhole(sectionsSteps(root, heads, seen)); }
type Seen = (x: { head: number; text: string; at: [number, number]; link: WvDoPlace | null; kept: boolean; page: number }) => void;
function* sectionsSteps(root: unknown[], heads: readonly WvDsHead[], seen?: Seen): Generator<void, WvDocSection[]> {
    const nums = numbersOf(heads.map((h) => h.title)), ix = new Heads(nums);
    if (!nums.length) return [];
    const titles = heads.map((h) => letters(h.title)), hits = new Map<number, Array<{ p: WvDmPara; a: number; b: number; lone: boolean }>>();
    const appendix = new Set(nums.filter((x) => x.word === "appendix").map((x) => x.head));
    for (const p of (yield* wvDmParasSteps(root, [])).paras) {
        yield;
        if (p.parts[0].node.type === "heading" || p.parts[0].node.type === "math") continue;
        const all = letters(p.text);
        for (const f of namesIn(p.text, ix, p.lead)) {
            const at = heads[f.head].at;
            if (!at) continue;
            // The heading itself set as text, a running head, a line of the contents.
            const own = titles[f.head], rest = bare(heads[f.head].title), then = p.text.slice(f.b);
            if (all === own || (rest.length > 5 && letters(then).startsWith(rest.slice(0, 24)))) continue;
            // Not the rest of a sentence that a page cut ("as in", "Section 3. Then").
            if (!p.text.slice(0, f.a).trim() && ((!/[\p{Ll},;(]\s*$/u.test(p.lead) && (FOLLOWS.test(then) || !then.trim())) || (p.text.length < 200 && TITLE_THEN.test(then)))) continue;
            if (/(?:\.\s?){5}/.test(then) && p.text.length < 300) continue;
            const link = f.own ? linkOf(root, p, f.ia, f.b) : null, kept = !link || goesTo(link, heads, f.head);
            if (seen) seen({ head: f.head, text: p.text, at: [f.a, f.b], link, kept, page: (boxesOf(p.parts[0].node)[0] || { page: -1 }).page });
            // Zotero's link, or the PDF's, goes elsewhere: that one stands, this is none.
            if (!kept) continue;
            const l = hits.get(f.head) || [];
            if (!l.length) hits.set(f.head, l);
            l.push({ p, a: f.a, b: f.b, lone: f.word === "section" && /^[A-Z]$/.test(f.num || "") });
        }
    }
    const out: WvDocSection[] = [];
    // A paper that says "Appendix A" means something else by "Section A": a part of an apparatus.
    for (const x of nums) {
        yield;
        const all = hits.get(x.head), l = all && appendix.has(x.head) && all.some((h) => !h.lone) ? all.filter((h) => !h.lone) : all, at = heads[x.head].at;
        if (!l || !at) continue;
        hits.delete(x.head);
        const refs = yield* wvDmMentionsSteps(l);
        if (refs.length) out.push({ word: x.word, num: x.num, title: heads[x.head].title, head: x.head, at, refs });
    }
    return out;
}

// ---------------------------------------------------------------- as the page marks them

interface OutNode { title?: unknown; position?: { pageIndex?: unknown; rects?: unknown } | null; items?: unknown }
/** The headings of a PDF's outline as it was read (lib/outline-sdt.ts), the source the Outline tab shows first; never the user's own. */
export function wvDsHeads(o: { embedded: readonly OutNode[]; extracted: readonly OutNode[]; zotero: readonly OutNode[]; embeddedFirst?: boolean }): WvDsHead[] {
    const out: WvDsHead[] = [], walk = (l: readonly OutNode[]): void => {
        for (const x of l) {
            const p = x.position, r = p && Array.isArray(p.rects) ? (p.rects[0] as unknown) : null, v = Array.isArray(r) ? r.slice(0, 4).map(Number) : [];
            const at = p && Number.isInteger(p.pageIndex) && v.length === 4 && v.every(Number.isFinite) ? { page: p.pageIndex as number, rect: [v[0], v[1], v[2], v[3]] as WvDoRect } : null;
            out.push({ title: typeof x.title === "string" ? x.title : "", at });
            if (Array.isArray(x.items)) walk(x.items as OutNode[]);
        }
    };
    walk(o.embeddedFirst || !o.extracted.length ? (o.embedded.length ? o.embedded : o.zotero) : o.extracted);
    return out;
}

/** The headings the structure `s` prints, in its order: what needs no outline. The same links as with it, or nearly (1,884 papers, 2026-12-30:
 *  751 have some, 750 with the outline). */
export function wvDsPrinted(s: unknown): WvDsHead[] {
    const out: WvDsHead[] = [];
    for (const b of isObj(s) && Array.isArray(s.content) ? (s.content as unknown[]) : []) {
        if (!isObj(b) || b.type !== "heading" || b.flowClass === "excluded") continue;
        const box = boxesOf(b)[0];
        if (box) out.push({ title: one(textOf(b)), at: { page: box.page, rect: box.r } });
    }
    return out;
}

/** Those of the outline when it is known, else, or when none of them has a number (a file's own bookmarks: "Methods" for "2 Methods"), the
 *  printed ones. */
export function wvDsBest(outline: Parameters<typeof wvDsHeads>[0] | null, s: unknown): WvDsHead[] {
    const heads = outline ? wvDsHeads(outline) : [];
    return numbersOf(heads.map((h) => h.title)).length ? heads : wvDsPrinted(s);
}

/** How much of a section's start its picture shows (points). */
const START = 170;
interface Block { page: number; r: WvDoRect; path: string; node: SdtNode }
function* blocksOf(root: readonly unknown[]): Generator<void, Block[]> {
    const out: Block[] = [], walk = (n: unknown, path: string): void => {
        if (!isObj(n) || n.flowClass === "excluded") return;
        if (n.type === "list") { kids(n).forEach((k, i) => walk(k, path + "." + i)); return; }
        for (const { page, r } of boxesOf(n)) out.push({ page, r, path, node: n });
    };
    for (let i = 0; i < root.length; i++) { walk(root[i], String(i)); yield; }
    return out;
}
/** The heading at `at` and the first lines under it, in its column, down to a whole line. */
function startOf(blocks: readonly Block[], from: number, at: WvDoPlace): WvDoPlace {
    const top = at.rect[3];
    let rect = at.rect;
    for (const b of blocks.slice(from)) {
        if (b.page !== at.page) break;
        if (Math.min(b.r[2], rect[2]) - Math.max(b.r[0], rect[0]) <= 0) { if (b.r[3] > top + 2) break; continue; }
        if (b.r[3] > top + 2) continue;
        const lines = linesOf(b.node).filter((l) => l.page === at.page).map((l) => l.r), all = lines.length ? lines : [b.r];
        const seen = all.filter((r) => r[1] >= top - START);
        for (const r of seen) rect = hull(rect, r);
        if (seen.length < all.length) break;
    }
    return { page: at.page, rect };
}

/** The sections, appendices and chapters that the text of the structure `s` names, as its figures are (doc-objects.ts). `pic`: the start of each,
 *  for a preview that Zotero does not draw (Reading Mode). */
export function wvDocSectionObjs(s: unknown, heads: readonly WvDsHead[]): WvDoMarked[] { return wvDmWhole(wvDocSectionSteps(s, heads)); }
/** The same, a paragraph or a heading at a time: a book's takes a tenth of a second (modules/outline-sections.ts gives the thread back between). */
export function* wvDocSectionSteps(s: unknown, heads: readonly WvDsHead[]): Generator<void, WvDoMarked[]> {
    const root = isObj(s) && Array.isArray(s.content) ? (s.content as unknown[]) : [], named = yield* sectionsSteps(root, heads);
    if (!named.length) return [];
    const blocks = yield* blocksOf(root), out: WvDoMarked[] = [], size = (b: Block) => (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]);
    for (const x of named) {
        yield;
        let at = x.at;
        // A bookmark's bare point: over the heading, or its page's corner. The heading is looked for by its words; not found, there is no
        // telling where it is.
        if (at.rect[3] - at.rect[1] < 1) {
            const all = letters(x.title), some = bare(x.title), y = at.rect[3];
            const b = blocks.filter((c) => c.page === at.page && c.r[3] - c.r[1] < 80).filter((c) => { const s = textOf(c.node).slice(0, 400), l = letters(s); return l === all || (some.length > 3 && bare(s) === some); })
                .sort((c, d) => Math.abs(c.r[3] - y) - Math.abs(d.r[3] - y))[0];
            if (!b) continue;
            at = { page: b.page, rect: b.r };
        }
        const { page, rect: r } = at, cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
        const own = blocks.filter((b) => b.page === page && cx >= b.r[0] - 2 && cx <= b.r[2] + 2 && cy >= b.r[1] - 2 && cy <= b.r[3] + 2).sort((a, b) => size(a) - size(b))[0];
        const title = one(x.title);
        out.push({ kind: "section", num: x.num, label: title, title, caption: title, page, rect: r, pic: own ? startOf(blocks, blocks.indexOf(own), at) : null, path: own ? own.path : "", body: [], refs: x.refs });
    }
    return out;
}

/** How far from its heading a line may stand that the user calls otherwise (points): it was made from that heading. */
const NEAR = 3;
/** Which of the outline's `entries` stands at each of `secs`: by its words on that page, with its number or without ("Results" for "3. Results",
 *  a file's own bookmarks), then by its place, for one the user renamed. None for a heading whose line is gone. By the entry's index. */
export function wvDsRows(secs: readonly WvDoMarked[], entries: ReadonlyArray<{ title: string; at: WvDoPlace | null }>): Map<number, WvDoMarked> {
    const out = new Map<number, WvDoMarked>(), done = new Set<WvDoMarked>(), words = entries.map((e) => [letters(e.title), bare(e.title)]);
    const pass = (fits: (o: WvDoMarked, i: number, far: number) => boolean) => {
        for (const o of secs) {
            if (done.has(o)) continue;
            let best = -1, near = Infinity;
            entries.forEach((e, i) => {
                const d = e.at ? Math.abs(e.at.rect[3] - o.rect[3]) : Infinity;
                if (e.at && e.at.page === o.page && !out.has(i) && d < near && fits(o, i, d)) { near = d; best = i; }
            });
            if (best >= 0) { out.set(best, o); done.add(o); }
        }
    };
    pass((o, i) => words[i][0] === letters(o.title));
    pass((o, i) => words[i][1].length > 0 && words[i][1] === bare(o.title));
    // The same height in the other column is another place; a bookmark's bare point, at the page's edge, is not.
    pass((o, i, d) => { const [x1, , x2] = (entries[i].at as WvDoPlace).rect; return d <= NEAR && !(x1 > o.rect[2] || (x2 > x1 && x2 < o.rect[0])); });
    return out;
}
