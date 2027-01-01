// Where a paper's text names its figures, tables and equations (lib/doc-objects.ts `refs`): the
// sentence, the mention in it, and the line it stands on. Zotero's structure data links some of the
// mentions (`backRefs`: "figure 1", never the "3" between "Figs. 2-4", seldom a bare "(2.3)"); this
// reads the text itself and joins both. Pure (test/unit/doc-mentions.unit.ts).
//
// A WRONG MENTION IS WORSE THAN A MISSING ONE (MJT 2026-12-27, figout.10):
// - only numbers that one entry has; a number two entries have (a book's chapters) only where Zotero
//   linked it;
// - "Fig. 3 of Smith et al. (2010)", "[12, Fig. 3]", "their figure 3" are another paper's, whoever
//   linked them; so are "Fig. 1" in "Fig. 1 and Fig. 2 in SM", and a mention whose citation the page
//   cuts: "Johnson and Hallett (1968," | "Fig. 2) also ...";
// - a bare "(2.3)" is an equation when one has that number; a bare whole number, "(3)", only where the
//   words say so ("condition (3)", "into (3),"), never a list's item, never in a paper that cites
//   by "(n)";
// - never the reference list, a table, the page's header, nor the entry's own caption.
//
// The items of a list are walked by cite-find.ts wvCfItemsAt, the sentences cut by ref-cites.ts
// endAfter: the reader's links and the "Cited on" places read alike.
import { HAN_EQ, HAN_ITEM, HAN_SEP, HAN_WORD, UNIT_AFTER, wvCfItemsAt } from "./cite-find";
import { boxesOf, inRefListSteps, isObj, kids, lettersAt, linesAt, linesOf, nodesAt, textOf } from "./doc-nodes";
import type { SdtNode, WvDoPlace } from "./doc-nodes";
import { endAfter, STOPS } from "./ref-cites";
import { wvObjSeriesBefore } from "./ref-dest";

type Kind = "figure" | "table" | "equation";

/** A sentence that names an entry: `text` (spaces collapsed, "…" where a long one is cut), the
 *  mention's span in it, the line the mention stands on, and the boxes of the mention's own letters,
 *  one per line and run ([page, x1, y1, x2, y2], as a citation's: ref-cites.ts). */
export interface WvDoMention extends WvDoPlace {
    text: string; at: [number, number]; boxes: number[][];
    /** The boxes of each further place where the same sentence names it; absent for none. */
    more?: number[][][];
    /** The same letters in the structure, for Reading Mode, which has no page: those of `boxes`, and of each of `more`. */
    spans: WvDoSpan[]; moreSpans?: WvDoSpan[][];
}
/** The letters [from, to) of a run of text: its block's path ("12", "14.2": Reading Mode's data-ref-path) and its index there
 *  (data-text-index). */
export interface WvDoSpan { path: string; run: number; from: number; to: number }
/** The boxes of every place of a mention's sentence that names the entry. */
export const wvDoSaid = (m: Pick<WvDoMention, "boxes" | "more">): number[][][] => [m.boxes, ...(m.more || [])];
/** Of the entries of `list` (the document's order) whose words have one point, the one that is meant there. The words of each run from the
 *  start of its list to its own number, so it is the one with the fewest (`size`); of equal ones the last, for those between the ends of a
 *  range have the words of its end: "(2.3)" in "(2.1)-(2.3)" led to (2.2) (2026-12-29). */
export const wvDoMeant = <T>(list: readonly T[], size: (x: T) => number): T | null =>
    list.reduce<T | null>((a, x) => (a !== null && size(a) < size(x) ? a : x), null);
/** How long the words `boxes` are. */
export const wvDoWide = (boxes: readonly number[][]): number => boxes.reduce((n, b) => n + b[3] - b[1], 0);
/** The same places, by their letters. */
export const wvDoSaidIn = (m: Pick<WvDoMention, "spans" | "moreSpans">): WvDoSpan[][] => [m.spans, ...(m.moreSpans || [])];
/** An entry as the text names it. */
export interface WvDoNamed { kind: Kind; num: string; refs: WvDoMention[] }
/** A block that is an entry's own (its caption, its equation), or a caption's of no entry; `len`:
 *  its label's length. */
export interface WvDoOwn { node: SdtNode; o: WvDoNamed | null; len: number }

/** A sentence's side, at most. */
const SIDE = 300;

// ---------------------------------------------------------------- the words

const WORD = /(?:(fig(?:ure|ura)?s?|abb(?:ildung(?:en)?)?)|(table(?:s|aux?)?|tab(?:elle|ella|ela|la)[sn]?|tabs?(?=\.))|((?:eq(?:n|uation)?|équation)s?|gln?(?=\.)|gleichung(?:en)?))(?![\p{L}\p{M}])\.?\s{0,2}/iuy;
/** A word whose space the text layer lost: "organized inTable 3"; not "SubFigure", nor another series'. */
const GLUED = /^(?:Tables?|Figures?|Figs?)(?!\p{L})/u;
const NOT_GLUED = /(?:sub|data|suppl\p{L}*|supporting|information|extended|appendix)$/iu;
/** Where such a word may start: found far faster than the word itself. */
const WORD_MAY = /fig|abb|tab|eq|éq|gl/gi;
const PLURAL = /(?:s|en|x|gln)\.?\s*$/i;
const PANEL = "(?:\\s?\\(\\s?[A-Za-z](?:\\s?[,–-]\\s?[A-Za-z])*\\s?\\)(?!\\p{L})|[a-z](?:[,–-][a-z])*(?!\\p{L})|[A-H](?:[,–-]\\s?[A-H])*(?!\\p{L}))?";
/** "3", "2.1", "A.1", "S2", "II", with its panels. */
const ITEM = new RegExp("^([IVXL]{1,6})(?![\\p{L}\\p{N}])|^((?:[A-Z]{1,2}[.-]?\\s?)?\\d{1,3}(?:\\.\\d{1,3})*)(?!\\d)" + PANEL, "u");
/** Its last space only before a letter: alone it is the separator's of EQ_BRACKET, and "(0 , 1 , 0 , ..." was read in 2^n ways. */
const EQ_NUM = "(?:[A-Z]{1,2}[.\\s]?)?\\d{1,3}(?:\\.\\d{1,3})*(?:\\s?[a-z])?";
/** "(2.3)", "(B 4)", "(2.4a–c)", "(2.1–2.3)". */
const EQ_BRACKET = "[(（ð]\\s?(" + EQ_NUM + ")(?:\\s?[,–−-]\\s?(?:" + EQ_NUM + "|[a-z]))*\\s?[)）Þ]";
const PANELS = new RegExp("^" + PANEL, "u");
/** The letters written apart: "3a and b", "3(a)–(c)". */
const PANEL_MORE = /^(?:\s?(?:,\s?)?(?:and|or|&|to|und|bis|et|à)\s?|\s?[,–—−-]\s?)\(?\s?([a-z])\s?\)?(?![\p{L}\p{N}])/iu;
const ITEM_BARE = new RegExp("^" + EQ_BRACKET, "u");
const ITEM_EQ = new RegExp("^" + EQ_BRACKET + "|^(\\d{1,3}(?:\\.\\d{1,3})*[a-z]?)(?![\\p{L}\\p{N}])", "u");
const BARE = new RegExp(EQ_BRACKET, "gu");
const SEP = /^\s*(?:,?\s*(?:and|or|&|to|und|bis|et|à)(?=[\s(\d])|,|[–—−-])\s*/u;
const RANGE = /[–—−-]|to|bis|à/u;
/** A unit after a space: "table 1 m wide", never the panel of "Fig. 4h". */
const UNIT = new RegExp(UNIT_AFTER.source.replace("^\\s?", "^\\s"), "u");

/** What may follow the last number of "figure 3 and 4": not "4 drops". */
const LIST_ENDS = /^\s*(?:[.,;:)\]–—]|$|(?:show|are|were|is|was|in|for|of|and|or|give|illustrate|present|respectively|we|the|that|which|as|with|to|by|at)(?!\p{L}))/u;

/** A part of another paper, before that paper's name: "in the appendix of ...", "in section 2.1 of ...". */
const PART = "(?:(?:of|in|from)\\s+(?:the\\s+)?(?:[Aa]ppendi(?:x|ces)|[Ss]ections?|[Ss]ect?\\.|[Cc]hapters?|[Ss]upplement\\p{Ll}*(?:\\s+(?:[Mm]aterials?|[Ii]nformation))?|§+)(?:\\s*(?:[A-Z]?\\d[\\d.]*|[A-Z]|[IVX]+)(?!\\p{L}))?\\s+)?";
/** Another paper's: after the number ... */
const OTHER_AFTER = new RegExp("^\\s*,?\\s*" + PART + "(?:of|in|from|by)\\s+(?:the\\s+)?(?:"
    + "(?:online\\s+|electronic\\s+)?(?:suppl|supporting|(?:s\\.?i|esi|s\\.?m)\\.?(?!\\p{L})|extended\\s)|refs?(?:\\.|erences?)?\\s*\\[?\\d|\\["
    + "|(?:(?:that|their|his|her|its|same|companion|original|previous|earlier|our\\s+(?:previous|earlier|companion))\\s+)+(?:paper|article|study|work|review|letter|thesis|book))", "iu");
/** ... with a name: "of Lee & Kim (2008)", "in Smith et al."; "of Smith" too. */
const NAMED_AFTER = new RegExp("^\\s*,?\\s*" + PART + "(?:(?:of|in|from|by)\\s+(?=\\p{Lu})[^.;()[\\]]{1,60}?(?:\\bet\\s?al|[\\s,(]\\(?(?:1[89]|20)\\d\\d(?!\\d))"
    + "|of\\s+(?!Appendi|Sect|Chapter|Part|Supp)\\p{Lu}\\p{Ll}+(?:['’]s)?(?=[\\s.,;)]|$))", "u");
/** ... or before it: "(Smith 2010, fig. 3)", "[12, Fig. 3]", "their figure 3". */
const OTHER_BEFORE = /(?:\([^()]{0,120}(?:1[89]|20)\d\d[a-z]?\s?[:,]|\[\d[\d\s,–-]*(?:[,:]|\]:))\s*(?:see\s+)?(?:also\s+)?$|(?<!\p{L})(?:their|his|her)\s+(?:own\s+)?$/u;
/** "Smith's figure 3"; not "Laplace's equation (2.2)". */
const OWNED = /\p{Lu}\p{Ll}+['’]s?\s+$/u;

/** What stands between two mentions said of the same work, and before others already joined so. */
export const JOINED = /^\s*,?\s*(?:and|or|&)\s*$/u, LISTED = /^\s*,\s*$/u;

/** Is the mention at [a, b) of `t` another paper's? `lead`: the text before `t` where a page cut it. */
export function wvDmIsOther(kind: Kind | "section", t: string, a: number, b: number, lead: string): boolean {
    const before = (a < 140 ? lead : "") + t.slice(Math.max(0, a - 140), a), then = t.slice(b, b + 130);
    if (OTHER_BEFORE.test(before) || (kind !== "equation" && OWNED.test(before.slice(-40))) || OTHER_AFTER.test(then) || NAMED_AFTER.test(then)) return true;
    // "Fig. 2) also showed": it closes a bracket opened where nobody knows.
    return !t.slice(0, a).trim() && /^[^()]{0,12}\)/.test(then) && !/[([][^()[\]]*$/.test(lead);
}

const OPERATOR = /[=<>≤≥≈∼~×+−/]\s*$/u;
const FIRST_NUM = /(?:[A-Z]{1,2}[.\s]?)?\d+(?:\.\d+)*/u;

/** A whole number in brackets is an equation's after these ... */
const EQ_NOUN = /(?<!\p{L})(?:conditions?|expressions?|relations?|systems?|estimates?|formula[es]?|inequalit(?:y|ies)|constraints?|identit(?:y|ies)|definitions?|contributions?|ansatz|approximations?|solutions?|integrals?|balances?)\s+$/iu;
const EQ_PREP = /(?<!\p{L})(?:in|into|from|using|by|of|via|see|substituting|inserting|combining|solving)\s+$/iu;
/** ... and before these. */
const EQ_THEN = /^\s*(?:[.,;:)\]]|$|(?:and|into|in|with|to|for|we|is|are|gives?|yields?|becomes?|reduces?|can|may|has|have|that|leads?|shows?|reads?|holds?|assumes?)(?!\p{L}))/u;

const norm = (n: string): string => n.replace(/\s/g, "").replace(/^([A-Z]{1,2})[.-](?=\d)/, "$1");
/** "S:1", "S:S1" and "S1" are one number. */
const keyOf = (series: string, n: string): string => (series ? series + norm(n).replace(series === "S" ? /^S/ : /^ED/, "") : norm(n));

/** The letters of the panels at the start of `s`, what follows a number: "(a,c)", "b–d", "a and b ..."; small ones. */
function panelsAt(s: string): string[] {
    const out: string[] = [];
    const put = (c: string, ranged: boolean) => {
        const z = c.toLowerCase().charCodeAt(0);
        for (let i = ranged && out.length ? out[out.length - 1].charCodeAt(0) + 1 : z; i <= z; i++) out.push(String.fromCharCode(i));
    };
    const first = (PANELS.exec(s) as RegExpExecArray)[0];   // may be empty
    for (const m of first.matchAll(/([,–-]?)\s?([a-z])/giu)) put(m[2], /[–-]/.test(m[1]));
    for (let at = first.length; out.length;) {
        const m = PANEL_MORE.exec(s.slice(at, at + 16));
        // A letter that goes on: not the article of "3a and a drop".
        if (!m || m[1].toLowerCase() <= out[out.length - 1]) break;
        put(m[1], /[–—−-]|to|bis|à/.test(m[0].slice(0, m[0].lastIndexOf(m[1]))));
        at += m[0].length;
    }
    return out;
}

/** The entries by number. */
class Index {
    private exact = new Map<string, WvDoNamed[]>();
    private base = new Map<string, WvDoNamed[]>();
    readonly kinds = new Set<Kind>();
    constructor(objs: ReadonlyArray<WvDoNamed>) {
        const put = (m: Map<string, WvDoNamed[]>, k: string, o: WvDoNamed) => { const l = m.get(k); if (!l) m.set(k, [o]); else if (!l.includes(o)) l.push(o); };
        for (const o of objs) {
            this.kinds.add(o.kind);
            const ss = /^(S|ED):(.*)$/.exec(o.num);
            const nums = o.kind === "equation" ? o.num.match(/(?:[A-Z]{1,2}[.\s]?\s?)?\d+(?:\.\d+)*(?:[a-z](?:[,–−-][a-z])*)?/gu) || [] : [ss ? ss[2] : o.num];
            for (const n of nums) {
                const k = keyOf(ss ? ss[1] : "", n), m = /^(.*\d)([a-z])(?:(.*)([a-z]))?$/u.exec(k);
                if (!m) { put(this.exact, o.kind + k, o); continue; }
                put(this.base, o.kind + m[1], o);
                for (let c = m[2].charCodeAt(0), z = (m[4] || m[2]).charCodeAt(0); c <= z; c++) put(this.exact, o.kind + m[1] + String.fromCharCode(c), o);
            }
        }
    }
    /** The entries `key` names: one, or all the parts of "(2.4)"; none when two have that number. */
    get(kind: Kind, key: string): WvDoNamed[] {
        const own = this.exact.get(kind + key);
        if (own) return own.length === 1 ? own : [];
        const whole = key.replace(/(\d)[a-z]$/, "$1");
        return this.base.get(kind + key) || (whole === key ? [] : (this.exact.get(kind + whole) || []).slice(0, 2).filter((_o, _i, l) => l.length === 1));
    }
    /** The number of the part `letter` of `key`, "3" and "b", as its caption writes it; "" when none has it. */
    part(kind: Kind, key: string, letter: string): string { return [key + letter, key + letter.toUpperCase()].find((k) => this.exact.has(kind + k)) || ""; }
    has(kind: Kind, key: string): boolean { return this.exact.has(kind + key) || this.base.has(kind + key); }
}

/** The numbers between two of a range, "2.1" and "2.4": "2.2", "2.3". */
function between(a: string, z: string): string[] {
    const x = /^(.*?)(\d+)[a-z]?$/u.exec(a), y = /^(.*?)(\d+)[a-z]?$/u.exec(z);
    if (!x || !y || x[1] !== y[1] || Number(y[2]) - Number(x[2]) > 30) return [];
    const out: string[] = [];
    for (let k = Number(x[2]) + 1; k < Number(y[2]); k++) out.push(x[1] + k);
    return out;
}

/** One number of a mention: its place in the text ([ia, ib); `a` where its list starts), the
 *  entries it names. */
interface Found { kind: Kind; a: number; ia: number; ib: number; os: WvDoNamed[]; other: boolean }

/** Every place `t` names an entry of `ix` by its number. `bare`: "(2.3)" with no word before it is
 *  read too; `cites`: does the paper cite by "(n)", asked only for a whole number; `lead`: see wvDmIsOther. */
function namesIn(t: string, ix: Index, bare: boolean, cites: (at: number) => boolean, lead: string): Found[] {
    const out: Found[] = [];
    const said: Array<{ kind: Kind; a: number; b: number; all: Found[] }> = [];
    const put = (kind: Kind, series: string, a: number, items: ReturnType<typeof wvCfItemsAt>) => {
        if (!items.length) return;
        // "(D1) to D5": the end of the range lost its brackets.
        const end = items[items.length - 1], own = kind === "equation" && /^\(([A-Z]{1,2})[.\s]?\d+\)$/.exec(t.slice(end.a, end.b));
        const to = own && /^(\s*(?:to|[–−-])\s*)([A-Z]{1,2})[.\s]?\d{1,3}(?![\p{L}\p{N}]|\.\d)/u.exec(t.slice(end.b, end.b + 16));
        if (own && to && to[2] === own[1]) items.push({ a: end.b + to[1].length, b: end.b + to[0].length, num: to[0].slice(to[1].length), sep: to[1] });
        const b = items[items.length - 1].b, other = wvDmIsOther(kind, t, a, b, lead), all: Found[] = [];
        said.push({ kind, a, b, all });
        let last = "", tail = "";
        items.forEach((it, i) => {
            // "(2.4a–c)", "(2.1–2.3)": the bracket's own list.
            const parts = kind === "equation" ? t.slice(it.a, it.b).replace(/[()（）ðÞ]/g, "").split(/([,–−-])/).map((x) => x.trim()) : [it.num];
            const os: WvDoNamed[] = [];
            const add = (k: string) => { for (const o of ix.get(kind, k)) if (!os.includes(o)) os.push(o); };
            parts.forEach((p, j) => {
                if (j % 2) return;
                const k = /^[a-z]$/.test(p) ? last.replace(/[a-z]?$/, p) : keyOf(series, p), ranged = j ? /[–−-]/.test(parts[j - 1]) : i > 0 && RANGE.test(it.sep);
                if (ranged && /[a-z]$/.test(last) && /^[a-z]$/.test(p)) for (let c = last.charCodeAt(last.length - 1) + 1; c < p.charCodeAt(0); c++) add(last.slice(0, -1) + String.fromCharCode(c));
                // "from (2.1) to (2.5)" goes over none between.
                const over = ranged && !(/to/.test(it.sep) && /from\s+$/i.test(t.slice(Math.max(0, a - 6), a)));
                // "Fig. 3b", where 3a and 3b have captions of their own; all of them when one of the letters has none.
                const at = it.a + it.num.length, letters = kind === "equation" ? [] : panelsAt(t.slice(at, at + 60)), own = letters.map((c) => ix.part(kind, k, c));
                const fill = (n: string, from: number, to: number) => { for (let c = from; c <= to; c++) { const x = ix.part(kind, n, String.fromCharCode(c)); if (x) add(x); } };
                // "3a–3c", "3b–5a": the parts between.
                if (over && tail) fill(last, tail.charCodeAt(0) + 1, last === k ? (letters[0] || "a").charCodeAt(0) - 1 : 122);
                if (over && !(/^[a-z]$/.test(p) && /[a-z]$/.test(last))) between(last, k).forEach(add);
                if (over && letters.length && last !== k) fill(k, 97, letters[0].charCodeAt(0) - 1);
                if (own.length && own.every(Boolean)) own.forEach(add); else add(k);
                last = k;
                tail = letters[letters.length - 1] || "";
            });
            all.push({ kind, a, ia: it.a, ib: it.b, os, other });
            out.push(all[all.length - 1]);
        });
    };
    WORD_MAY.lastIndex = 0;
    for (let may = WORD_MAY.exec(t); may; may = WORD_MAY.exec(t)) {
        WORD.lastIndex = may.index;
        const m = WORD.exec(t);
        if (!m) continue;
        const glued = /\p{L}*$/u.exec(t.slice(Math.max(0, may.index - 24), may.index)) as RegExpExecArray;   // may be empty
        if (glued[0] && !(/\p{Ll}$/u.test(glued[0]) && GLUED.test(t.slice(may.index, may.index + 9)) && !NOT_GLUED.test(glued[0]))) continue;
        WORD_MAY.lastIndex = WORD.lastIndex;
        const kind: Kind = m[1] ? "figure" : m[2] ? "table" : "equation";
        const at = m.index + m[0].length;
        if (!ix.kinds.has(kind) || !/[\dIVXL(（ðA-Z]/.test(t[at] || "")) continue;
        const from = Math.max(0, m.index - 40), ss = wvObjSeriesBefore(t.slice(from, m.index));
        if (ss && kind === "equation") continue;
        let items = wvCfItemsAt(t, at, kind === "equation" ? ITEM_EQ : ITEM, SEP, false, UNIT);
        // "Figure 2-4", the fourth of chapter 2.
        const pair = items[1] && /^-$/.test(items[1].sep) ? items[0].num + "-" + items[1].num : "";
        if (pair && ix.has(kind, pair)) items = [{ ...items[0], b: items[1].b, num: pair }];
        // One figure's word, then a value: "In figure 3, 4 drops", "figure 3 and 4 drops".
        if (!PLURAL.test(m[0])) {
            const cut = items.findIndex((it, i) => i > 0 && !/^[(（]/.test(t[it.a]) && (/^\s*,\s*$/.test(it.sep) || (!/^\s*[–—−-]/.test(it.sep) && !LIST_ENDS.test(t.slice(it.b, it.b + 16)))));
            if (cut > 0) items = items.slice(0, cut);
        }
        put(kind, ss ? ss.series : "", ss ? from + ss.at : m.index, items);
        if (items.length) WORD_MAY.lastIndex = items[items.length - 1].b;
    }
    // "Fig. 1 and Fig. 2 in SM", "Fig. 1, Fig. 2 and Fig. 3 of Smith (2010)": whose the first ones are,
    // the words do not say.
    for (let i = said.length - 2, listed = false; i >= 0; i--) {
        const x = said[i], y = said[i + 1], gap = t.slice(x.b, y.a);
        listed = x.kind === y.kind && y.all[0].other && (JOINED.test(gap) || (listed && LISTED.test(gap)));
        if (listed) for (const f of x.all) f.other = true;
    }
    if (/[一-鿿]/.test(t)) {
        for (const m of t.matchAll(HAN_WORD)) {
            const kind: Kind = m[1] ? "figure" : m[2] ? "table" : "equation";
            const a = m.index, items = wvCfItemsAt(t, a + m[0].length + (t[a + m[0].length] === " " ? 1 : 0), kind === "equation" ? HAN_EQ : HAN_ITEM, HAN_SEP, true);
            put(kind, "", a, items);
        }
    }
    if (!bare || !ix.kinds.has("equation") || !/\p{L}{2}/u.test(t)) return out;
    const worded = out.slice();
    BARE.lastIndex = 0;
    for (let m = BARE.exec(t); m; m = BARE.exec(t)) {
        const a = m.index;
        if (worded.some((f) => a < f.ib && a + m![0].length > f.a)) continue;
        const items = wvCfItemsAt(t, a, ITEM_BARE, SEP, false), end = items.length ? items[items.length - 1].b : a + m[0].length;
        const before = t.slice(Math.max(0, a - 40), a), then = t.slice(end, end + 16);
        BARE.lastIndex = end;
        // An argument, an order of magnitude: "O(2.1)", "f(2.1)"; not a word whose space was lost.
        if (/[\p{L}\p{N}\p{M}\])]$/u.test(before) && !/\p{Ll}{3}$/u.test(before)) continue;
        if (OPERATOR.test(before)) continue;
        // "(0.03 s−1)" is no list from an equation to another.
        if (items.some((it) => /[,–−-]/.test(t.slice(it.a, it.b)) && !ix.has("equation", norm(it.num)))) continue;
        const prep = EQ_PREP.test(before), noun = EQ_NOUN.test(before);
        if (items.every((it) => /[.A-Z]/.test(it.num))) {
            // The number of an equation set in the paragraph itself, at its end.
            if (!then && !prep && !noun && !/[\p{L},]\s+$/u.test(before)) continue;
        }
        else {
            if (!prep && !noun) continue;
            const list = items.map((it) => Number(it.num.replace(/\D/g, "")));
            const beside = [Math.min(...list) - 1, Math.max(...list) + 1].some((n) => t.includes("(" + n + ")"));
            if (!EQ_THEN.test(then) && !(noun && !beside)) continue;
            if (items.some((it) => /[,–−-]/.test(t.slice(it.a, it.b))) || cites(a)) continue;
        }
        put("equation", "", a, items);
    }
    return out;
}

// ---------------------------------------------------------------- the text

/** A paragraph in all its parts (Zotero cuts one at a page's or a column's end), as one text. */
export interface WvDmPara {
    parts: Array<{ node: SdtNode; from: number; path: number[] }>;
    text: string;
    /** "(2.3)" is read, words only ("Fig. 2"), or Zotero's links alone. */
    read: "all" | "words";
    own: WvDoOwn | undefined;
    item: boolean;
    /** The end of the paragraph before, when no stop closes it: a page or a column cut the text there. */
    lead: string;
    ends?: number[];
    order: number;
}

/** A node's runs of text, where each starts in its text (doc-nodes.ts textOf), and its path from the node. */
export function wvDmRuns(n: SdtNode): Array<{ n: SdtNode; at: number; t: string; path: number[] }> {
    const out: ReturnType<typeof wvDmRuns> = [];
    const walk = (x: unknown, at: number, path: number[]): number => {
        if (!isObj(x)) return at;
        if (typeof x.text === "string") { out.push({ n: x, at, t: x.text, path }); return at + x.text.length; }
        const ks = kids(x), gap = ks.some((k) => isObj(k) && typeof k.text === "string") ? 0 : 1;
        ks.forEach((k, i) => { at = walk(k, at + (i ? gap : 0), [...path, i]); });
        return at;
    };
    walk(n, 0, []);
    return out;
}

const letters = (s: string) => s.replace(/\s/g, "").length;

/** The line the character at `i` of `p` stands on. */
function lineAt(p: WvDmPara, i: number): WvDoPlace | null {
    let k = p.parts.length - 1;
    while (k > 0 && p.parts[k].from > i) k--;
    const { node, from } = p.parts[k], runs = wvDmRuns(node);
    let r = runs.length - 1;
    while (r > 0 && runs[r].at > i - from) r--;
    for (let first = true; r < runs.length; r++, first = false) {
        const run = runs[r], n = first ? letters(run.t.slice(0, i - from - run.at)) : 0;
        const l = linesAt(run.n, n, n + 1)[0] || linesOf(run.n).slice(first ? -1 : 0)[0];
        if (l) return { page: l.page, rect: l.r };
    }
    const b = boxesOf(node)[0];
    return b ? { page: b.page, rect: b.r } : null;
}

/** The boxes of the letters [a, b) of `p`; its `line`'s where the structure does not place them, none without one. */
function boxesAt(p: WvDmPara, a: number, b: number, line: WvDoPlace | null): number[][] {
    const out: number[][] = [];
    p.parts.forEach(({ node, from }, k) => {
        const end = Math.min(b, k + 1 < p.parts.length ? p.parts[k + 1].from : b);
        if (from >= end) return;
        for (const r of wvDmRuns(node)) {
            const s = Math.max(0, a - from - r.at), e = Math.min(r.t.length, end - from - r.at);
            if (s >= e) continue;
            const n = letters(r.t.slice(0, s));
            for (const l of lettersAt(r.n, n, n + letters(r.t.slice(s, e)))) out.push([l.page, ...l.r]);
        }
    });
    return !line || out.some((r) => r[0] === line.page) ? out : [[line.page, ...line.rect]];
}

/** The letters [a, b) of `p` by their place in the structure, one span per run. */
function spansAt(p: WvDmPara, a: number, b: number): WvDoSpan[] {
    const out: WvDoSpan[] = [];
    p.parts.forEach(({ node, from, path }, k) => {
        const end = Math.min(b, k + 1 < p.parts.length ? p.parts[k + 1].from : b);
        if (from >= end) return;
        for (const r of wvDmRuns(node)) {
            const s = Math.max(0, a - from - r.at), e = Math.min(r.t.length, end - from - r.at);
            if (s < e && r.t.slice(s, e).trim()) out.push({ path: [...path, ...r.path.slice(0, -1)].join("."), run: r.path[r.path.length - 1], from: s, to: e });
        }
    });
    return out;
}

/** A stop that ref-cites.ts takes for an initial's, or that a bracket follows: "in Table I. Once",
 *  "in Appendix A. Moreover", "in Fig. 15. (Fig. 16) shows", "in SM. [(c) and (d)]". */
const OBJ_END = /(?<!\p{L})(?:append(?:ix|ices)|tables?|fig(?:ure)?s?\.?|sect(?:ion)?s?\.?|eq(?:uation|n)?s?\.?)\s?\(?(?:[A-Z]|[IVXL]{1,6}|[A-Z]?[.\s]?\d[\d.]*[a-z]?)\)?$/iu;
const WORD_END = /(?:\p{Ll}{4}|\p{Lu}{2}|\d|\))$/u;
const NEXT_OPENS = /^\s+[([]\s?(?:\(\p{L}\)|\p{Lu}\p{Ll})/u;
function endsObject(t: string, i: number): boolean {
    const before = t.slice(Math.max(0, i - 30), i), then = t.slice(i + 1, i + 8);
    return t[i] === "." && (NEXT_OPENS.test(then) ? WORD_END.test(before) || OBJ_END.test(before) : /^\s+\p{Lu}/u.test(then) && OBJ_END.test(before));
}

/** Where the sentences of `t` end. A raised citation after the stop is in the sentence it ends
 *  ("on films.12 The crown"). */
function sentenceEnds(t: string): number[] {
    const out: number[] = [];
    for (const m of t.matchAll(STOPS)) {
        const e = endAfter(t, m.index);
        if (e >= 0) { out.push(e); continue; }
        if (endsObject(t, m.index)) { out.push(m.index + 1); continue; }
        const up = /^\d{1,3}(?:\s?[,–-]\s?\d{1,3})*(?=\s+\p{Lu})/u.exec(t.slice(m.index + 1, m.index + 24));
        if (up && /\p{Ll}{3}$/u.test(t.slice(Math.max(0, m.index - 3), m.index))) out.push(m.index + 1 + up[0].length);
    }
    return out;
}

/** The sentence [s, e) of `t` around the mention [a, b). */
function quote(t: string, s: number, e: number, a: number, b: number): { text: string; at: [number, number] } {
    const flat = (x: string) => x.replace(/\s+/g, " ");
    let pre = flat(t.slice(s, a)).replace(/^ /, ""), post = flat(t.slice(b, e)).replace(/ $/, "");
    const what = flat(t.slice(a, b));
    if (pre.length > SIDE) pre = "…" + pre.slice(-SIDE).replace(/^\S{0,20}\s/, "");
    if (post.length > SIDE) post = post.slice(0, SIDE).replace(/\s\S{0,20}$/, "") + "…";
    return { text: pre + what + post, at: [pre.length, pre.length + what.length] };
}

/** The paragraphs of the structure's blocks `root` that the mentions are read in, those of each node, and which blocks are the
 *  reference list's. `own`: the entries' own blocks. */
export function wvDmParas(root: unknown[], own: ReadonlyArray<WvDoOwn>): WvDmParas { return wvDmWhole(wvDmParasSteps(root, own)); }
export interface WvDmParas { paras: WvDmPara[]; paraOf: Map<SdtNode, WvDmPara>; listed: (i: number) => boolean }
/** All the steps of `g` at once. */
export function wvDmWhole<T>(g: Generator<void, T>): T {
    for (;;) { const r = g.next(); if (r.done) return r.value; }
}
/** The same, a block at a time. */
export function* wvDmParasSteps(root: unknown[], own: ReadonlyArray<WvDoOwn>): Generator<void, WvDmParas> {
    const mine = new Map(own.map((x) => [x.node, x])), paras: WvDmPara[] = [], paraOf = new Map<SdtNode, WvDmPara>(), listed = yield* inRefListSteps(root);
    let last: WvDmPara | null = null;
    const walk = (n: unknown, path: number[]): void => {
        if (!isObj(n) || n.flowClass === "excluded") return;
        if (n.type === "list") { kids(n).forEach((k, i) => walk(k, [...path, i])); return; }
        if (n.type === "table" || n.type === "image") return;
        const t = textOf(n), runs = !n.flowClass && (n.type === "paragraph" || n.type === "listitem");
        const before = Array.isArray(n.previousPart) ? nodesAt(root, n.previousPart).pop() : undefined, p = before && paraOf.get(before);
        if (p) {
            const cut = /\p{L}[-‐]\s*$/u.test(p.text) && /^\s*\p{Ll}/u.test(t);
            p.text = cut ? p.text.replace(/[-‐]\s*$/u, "") : p.text + " ";
            p.parts.push({ node: n, from: p.text.length, path });
            p.text += t;
            paraOf.set(n, p);
            if (runs) last = p;
            return;
        }
        const q: WvDmPara = { parts: [{ node: n, from: 0, path }], text: t, read: n.type === "math" ? "words" : "all", own: mine.get(n), item: n.type === "listitem", order: paras.length,
            lead: runs && n.type === "paragraph" && last && !/[.!?。]["”’)\]]*\s*$/u.test(last.text) ? last.text.slice(-140) + " " : "" };
        paras.push(q);
        if (runs || n.type === "heading") last = runs ? q : null;
        paraOf.set(n, q);
    };
    for (let i = 0; i < root.length; i++) { if (!listed(i)) walk(root[i], [i]); yield; }
    return { paras, paraOf, listed };
}

/** The places `l` where one thing is named, as its mentions: one per sentence, in the document's order. */
export function wvDmMentions(l: Array<{ p: WvDmPara; a: number; b: number }>): WvDoMention[] { return wvDmWhole(wvDmMentionsSteps(l)); }
/** The same, a place at a time: a heading may be named thousands of times. */
export function* wvDmMentionsSteps(l: Array<{ p: WvDmPara; a: number; b: number }>): Generator<void, WvDoMention[]> {
    const seen = new Map<string, { m: WvDoMention | null; to: number }>(), got: Array<{ m: WvDoMention; order: number }> = [];
    l.sort((x, y) => x.p.order - y.p.order || x.a - y.a);
    for (const { p, a, b } of l) {
        yield;
        const ends = p.ends || (p.ends = sentenceEnds(p.text));
        let s = 0, e = p.text.length;
        for (const x of ends) { if (x <= a) s = x; else if (x >= b) { e = x; break; } }
        const key = p.order + ":" + s;
        const had = seen.get(key);
        if (had) {
            // Named again in the sentence ("-see figure 1- whereas ... -see figure 1-", MJT 2026-12-27 16:29, "Why different color
            // here?"): one entry of the list, each place's words coloured.
            const from = Math.max(a, had.to), boxes = had.m && from < b ? boxesAt(p, from, b, null) : [];
            if (had.m && boxes.length) { (had.m.more = had.m.more || []).push(boxes); (had.m.moreSpans = had.m.moreSpans || []).push(spansAt(p, from, b)); }
            had.to = Math.max(had.to, b);
            continue;
        }
        const at = lineAt(p, a), m: WvDoMention | null = at && { ...at, ...quote(p.text, s, e, a, b), boxes: boxesAt(p, a, b, at), spans: spansAt(p, a, b) };
        seen.set(key, { m, to: b });
        if (m) got.push({ m, order: got.length });
    }
    return got.sort((x, y) => x.m.page - y.m.page || x.order - y.order).map((x) => x.m);
}

/** Fills the `refs` of `objs` from the structure's blocks `root`: one mention per sentence, in the
 *  document's order. `own`: the entries' own blocks. */
export function wvDocMentions(root: unknown[], own: ReadonlyArray<WvDoOwn>, objs: ReadonlyArray<WvDoNamed>): void { wvDmWhole(wvDocMentionsSteps(root, own, objs)); }
/** The same, a paragraph or a place at a time. Its answer: which blocks are the reference list's; null when there is nothing to name. */
export function* wvDocMentionsSteps(root: unknown[], own: ReadonlyArray<WvDoOwn>, objs: ReadonlyArray<WvDoNamed>): Generator<void, WvDmParas["listed"] | null> {
    if (!objs.length) return null;
    const ix = new Index(objs), { paras, paraOf, listed } = yield* wvDmParasSteps(root, own);

    const hits = new Map<WvDoNamed, Array<{ p: WvDmPara; a: number; b: number }>>(objs.map((o) => [o, []]));
    const add = (o: WvDoNamed, p: WvDmPara, a: number, b: number) => { const l = hits.get(o); if (l && !(p.own && p.own.o === o)) l.push({ p, a, b }); };
    /** Is the run at `i` of `p` linked to the reference list, or does the paper cite by "(n)"? */
    let byNumber: boolean | null = null, bySquare = false, asked = false;
    const isRef = (r: SdtNode) => Array.isArray(r.refs) && r.refs.some((x) => Array.isArray(x) && listed(Number(x[0])));
    /** How the paper cites: every paragraph is looked at, once, and only where a mention asks (below). */
    const citing = function* (): Generator<void, void> {
        let round = 0, square = 0;
        for (const q of paras) {
            yield;
            if (/[([]\d/.test(q.text)) for (const x of q.parts) for (const r of wvDmRuns(x.node)) {
                const m = /^\s*([([])\d{1,3}/.exec(r.t);
                if (m && isRef(r.n)) { if (m[1] === "(") round++; else square++; }
            }
        }
        byNumber = round > 2 && round > square;
        // Zotero links some "(13)" of a paper of "[N]" to reference 13 (Phys. Rev. Lett. 134, 104003).
        bySquare = square > 2 && square > round;
    };
    const cites = (p: WvDmPara) => (i: number): boolean => {
        // Not known yet: the answer is thrown away, and the paragraph read again once it is.
        if (byNumber === null) { asked = true; return false; }
        return byNumber || !bySquare && p.parts.some((x) => wvDmRuns(x.node).some((r) => x.from + r.at <= i + 1 && x.from + r.at + r.t.length > i + 1 && isRef(r.n)));
    };
    const read = new Map<WvDmPara, Found[]>();
    const foundIn = (p: WvDmPara): Found[] => {
        let l = read.get(p);
        if (!l) {
            l = /\d|[IVXL]/.test(p.text) ? namesIn(p.text, ix, p.read === "all", cites(p), p.lead) : [];
            const len = p.own ? p.own.len : 0;
            // A caption's own label; a line of a list of figures.
            l = l.filter((f) => !(f.a < len || (!p.own && !p.text.slice(0, f.a).trim() && (p.item || /^\s*(?:[:|]|\.(?:\s|$))/.test(p.text.slice(f.ib, f.ib + 3))))));
            read.set(p, l);
        }
        return l;
    };
    for (const p of paras) {
        yield;
        let l = foundIn(p);
        if (asked && byNumber === null) { yield* citing(); read.delete(p); l = foundIn(p); }
        for (const f of l) if (!f.other) for (const o of f.os) add(o, p, f.a, f.ib);
    }

    // Zotero's links: those the reading above missed, unless it reads them otherwise.
    const linked = function* (o: WvDoNamed, node: SdtNode): Generator<void, void> {
        for (const path of Array.isArray(node.backRefs) ? node.backRefs : []) {
            yield;
            const chain = nodesAt(root, path), end = chain[chain.length - 1], block = chain.find((n) => paraOf.has(n));
            const p = block && paraOf.get(block);
            if (!p || end === node || typeof end.text !== "string") continue;
            const part = p.parts.find((x) => x.node === block), run = part && wvDmRuns(part.node).find((r) => r.n === end);
            if (!part || !run) continue;
            const raw = /^[\s,;:.]*(.*?)[\s,;:.]*$/su.exec(end.text), t = p.text;
            if (!raw || !raw[1]) continue;
            let a = part.from + run.at + end.text.indexOf(raw[1]), b = a + raw[1].length;
            const over = foundIn(p).find((f) => f.kind === o.kind && a < f.ib && b > f.ia);
            if (p.own && a < p.own.len) continue;
            if (over) { if (!over.other && !over.os.length && !p.own && numberIs(o, t.slice(over.ia, over.ib))) add(o, p, over.a, over.ib); continue; }
            if (!numberIs(o, raw[1])) continue;
            if (wvDmIsOther(o.kind, t, a, b, p.lead)) continue;
            if (o.kind === "equation") {
                if (/\(\s?$/.test(t.slice(0, a)) && !raw[1].startsWith("(")) a = t.lastIndexOf("(", a);
                const z = /^\s?\)/.exec(t.slice(b, b + 2));
                if (z && !raw[1].endsWith(")")) b += z[0].length;
                const before = t.slice(Math.max(0, a - 20), a);
                // A list's item: "...: (1) splitting, (2) shattering"; an argument: "O(1)".
                if (/^\D*\d+\D*$/.test(t.slice(a, b)) && (/(?:^|[.:;,]|(?<!\p{L})and)\s*$/u.test(before) && /^\s*\p{L}/u.test(t.slice(b, b + 3)) || /(?<!\p{Ll}\p{Ll})[\p{L}\p{N}]$/u.test(before)
                    || (/^\s+\p{L}/u.test(t.slice(b, b + 3)) && !EQ_THEN.test(t.slice(b, b + 16)) && !EQ_NOUN.test(before)))) continue;
                // A factor, "1 + (3)"; a value, "(0.03 s−1)".
                if (OPERATOR.test(before) || !ix.has("equation", norm((FIRST_NUM.exec(t.slice(a, b)) || [""])[0]))) continue;
            }
            add(o, p, a, b);
        }
    };
    for (const x of own) { yield; if (x.o) yield* linked(x.o, x.node); }

    for (const [o, l] of hits) o.refs = yield* wvDmMentionsSteps(l);
    return listed;
}

/** Does the text of a link of Zotero's hold the number of `o`? */
function numberIs(o: WvDoNamed, text: string): boolean {
    const own = norm(o.num.replace(/^(?:S|ED):/, ""));
    return Array.from(text.matchAll(/(?:[A-Z]{1,2}[.\s]?)?\d+(?:[.-]\d+)*|[IVXL]+(?!\p{L})/gu)).some((n) => {
        const k = norm(n[0]), rest = own.slice(k.length), panels = o.kind !== "equation" && /^[a-z]$/i.test(rest) ? panelsAt(text.slice(n.index + n[0].length)) : [];
        return own === k || (own.startsWith(k) && !/^[\d.]/.test(rest) && (!panels.length || panels.includes(rest.toLowerCase()))) || (o.kind === "equation" && o.num.split(/\s/).some((x) => x.replace(/[a-z].*$/, "") === k));
    });
}
