// The work a figure or a table is taken from, as its caption says it: "Adapted from Takahashi
// (1975)", "a) Hallan Çemi (redrawn from Rosenberg 2011a)" (lib/doc-objects.ts `source`; MJT
// 2026-12-27, "recognize when a figure is taken from another paper"). Pure
// (test/unit/doc-source.unit.ts).
//
// IN DOUBT, NONE. A source is
// - a verb of taking (adapted, reproduced, redrawn, ...) with "from", "after" or "with permission",
//   said of the figure: at the start of its sentence, bracket or panel, or after "Figure", "Image",
//   "Panel (b) is". Not of a part of it: "the dashed line is reproduced from", "data taken from";
// - and a work: a citation, a name with its year, a web address. "Reproduced with permission of the
//   museum" names none, nor does "© name" alone.
// Its links are Zotero's own (the runs linked to the reference list); where Zotero linked none, the
// one entry the words name.
import { boxesOf, inRefList, isObj, kids, nodesAt, one, textOf } from "./doc-nodes";
import type { SdtNode, WvDoPlace } from "./doc-nodes";
import { endAfter, STOPS } from "./ref-cites";
import { wvRefsLinkNames } from "./ref-dest";
import { wvRefListLabel } from "./ref-list";
import { wvStepsNow } from "./steps";
import type { WvSteps } from "./steps";

/** An entry of the paper's reference list: its path in the structure, its text, its first box. */
export interface WvDoSourceEntry { path: number[]; text: string; place: WvDoPlace | null }
/** A work the words name: its span in them, the entries it leads to (none known: []). */
export interface WvDoSourceCite { at: [number, number]; entries: WvDoSourceEntry[]; url?: string }
export interface WvDoSource {
    /** The panels it is said of ("a", "a,b"); "" for the whole figure. */
    panel: string;
    /** The caption's own words, without the bracket or the stop around them. */
    text: string;
    cites: WvDoSourceCite[];
}

const VERB = "(?:adapted|reproduced|reprinted|redrawn|re-drawn|redrafted|modified|republished|adopted|taken|extracted|reused)";
const PERMISSION = "with\\s+(?:the\\s+)?(?:kind\\s+)?permissions?";
const TAKEN = new RegExp(VERB + "|" + PERMISSION, "iu");
/** The verb up to the word its source follows. */
const SAYS = new RegExp("(?<!\\p{L})" + VERB + "(?:\\s+(?:and|or)\\s+" + VERB + "|\\s+\\(" + VERB + "\\)|\\s+(?:here|in\\s+part|slightly|directly))?"
    + "(?:,?\\s*" + PERMISSION + ",?)?\\s+(?:from|after|of)(?!\\p{L})", "giu");
/** "Hauptmann 1999, reproduced with permission of ...", "Grosman et al. 2017, with kind permission of ...". */
const ALLOWED = new RegExp("^\\)?\\s*,\\s*(?:" + VERB + "\\s+)?" + PERMISSION + "(?!\\p{L})", "iu");
/** Where the camera stood, after "taken from" or "extracted from": "the side", "above", "a distance of". */
const VIEW = /^\s+(?:(?:the|a|an|one|each|both|different)\s+)?(?:\p{L}+\s+)?(?:sides?|above|below|beneath|underneath|behind|top|bottom|front|back|left|right|distances?|angles?|viewpoints?|perspectives?|cameras?)(?!\p{L})/iu;
/** What follows is compared with, not taken from: "taken in the lab, as in Smith (1975)". */
const COMPARED = /(?<!\p{L})(?:as\s+(?:in|by|described|shown|done|reported)|see|cf\.?|compare|similar(?:ly)?\s+to|like|following)(?!\p{L})/iu;

/** What the verb may be said of. */
const SUBJECT = new RegExp("^\\s*(?:(?:the|this|these|both|all|original)\\s+)*(?:(?:figures?|figs?\\.?|images?|photos?|photographs?|pictures?|panels?|tables?|schematics?|diagrams?|maps?|drawings?|illustrations?|sketch(?:es)?|micrographs?)\\s*)?"
    + "(?:\\(?[a-z]\\)?(?:\\s*(?:,|–|-|and|&)\\s*\\(?[a-z]\\)?)*\\s*)?(?:(?:is|are|was|were|has\\s+been|have\\s+been)\\s+)?$", "iu");
/** ... and what it is not, in the words a comma or a bracket joins it to. */
const PART = /(?<!\p{L})(?:data|datasets?|values?|points?|curves?|lines?|laws?|scalings?|symbols?|markers?|parameters?|coefficients?|results?|measurements?|predictions?|fits?|equations?|theory|model)\s*[,(]\s*$/iu;

const YEAR = "(?:1[5-9]|20)\\d\\d[a-z]?(?!\\d)";
const NAME = "(?:(?:van|von|de|der|den|du|la|le|di|da|del)\\s+)*\\p{Lu}[\\p{L}\\p{M}'’ˇ-]+";
/** "Smith (2010)", "Lee & Kim, 2008", "Shibkov et al. (2003)". */
const NAMED = new RegExp(NAME + "(?:(?:,\\s*|\\s*,?\\s*(?:&|and)\\s+)" + NAME + "){0,4}(?:\\s+et\\s?al\\.?)?,?\\s*[(\\[]?" + YEAR + "\\)?", "gu");
const NUMBERED = /\[\d{1,4}(?:\s?[,–-]\s?\d{1,4})*\]/gu;
/** The names right before a year Zotero linked alone. */
const NAMES_END = new RegExp(NAME + "(?:(?:,\\s*|\\s*,?\\s*(?:&|and)\\s+)" + NAME + "){0,4}(?:\\s+et\\s?al\\.?)?,?\\s*[(\\[]?$", "u");

type Listed = (i: number) => boolean;
interface Link { a: number; b: number; entries: WvDoSourceEntry[]; url?: string }

/** A caption's text and Zotero's links in it, one per citation. */
function read(root: unknown[], listed: Listed, cap: SdtNode): { t: string; links: Link[] } {
    let t = "";
    const links: Link[] = [];
    const walk = (n: unknown): void => {
        if (!isObj(n)) return;
        if (typeof n.text !== "string") { kids(n).forEach(walk); return; }
        const a = t.length, last = links[links.length - 1];
        t += n.text;
        if (!n.text.trim()) return;
        const entries = (Array.isArray(n.refs) ? n.refs : []).map((p) => entryAt(root, listed, p)).filter((e): e is WvDoSourceEntry => !!e);
        const url = n.target && typeof n.target.url === "string" ? n.target.url : "";
        const same = (l: Link) => !t.slice(l.b, a).trim() && (url ? l.url === url : !l.url && l.entries.length === entries.length && l.entries.every((e, i) => e.path.join() === entries[i].path.join()));
        if (!entries.length && !url) return;
        if (last && same(last)) last.b = t.length;
        else links.push(url ? { a, b: t.length, entries, url } : { a, b: t.length, entries });
    };
    walk(cap);
    return { t, links };
}

/** The entry of the reference list a path leads to; null for anything else. */
function entryAt(root: unknown[], listed: Listed, path: unknown): WvDoSourceEntry | null {
    const chain = nodesAt(root, path);
    if (!chain.length || !listed(Number((path as unknown[])[0]))) return null;
    const i = chain[0].type === "list" ? 1 : 0;
    if (!chain[i]) return null;
    const b = boxesOf(chain[i])[0];
    return { path: (path as unknown[]).slice(0, i + 1).map(Number), text: one(textOf(chain[i])), place: b ? { page: b.page, rect: b.r } : null };
}

/** The list of one reading of a paper (one `listed`), read once for all its captions. */
const lists = new WeakMap<Listed, WvDoSourceEntry[]>();

/** Every entry of the reference list, one at a time. */
function* entriesOf(root: unknown[], listed: Listed): WvSteps<WvDoSourceEntry[]> {
    const had = lists.get(listed);
    if (had) return had;
    const out: WvDoSourceEntry[] = [];
    for (let i = 0; i < root.length; i++) {
        yield;
        const b = root[i];
        if (!isObj(b) || !listed(i)) continue;
        for (const p of b.type === "list" ? kids(b).map((_k, j) => [i, j]) : [[i]]) { yield; const e = entryAt(root, listed, p); if (e) out.push(e); }
    }
    lists.set(listed, out);   // whole: one left in the middle is none
    return out;
}

/** The works named in [a, b) of the caption. */
function* citesIn(root: unknown[], listed: Listed, t: string, links: Link[], a: number, b: number): WvSteps<Link[]> {
    const out: Link[] = [];
    for (const l of links) {
        if (l.b <= a || l.a >= b) continue;
        let x = l.a, z = l.b;
        const before = /^[\s([]*(?:1[5-9]|20)\d\d/.test(t.slice(x, z)) ? NAMES_END.exec(t.slice(a, x)) : null;
        if (before) x = a + before.index;
        while (/[\s,;.]/.test(t[x])) x++;
        while (z > x && /[\s,;.]/.test(t[z - 1])) z--;
        // "Takahashi (1975" + ")".
        if (t[z] === ")" && t.slice(x, z).lastIndexOf("(") > t.slice(x, z).lastIndexOf(")")) z++;
        out.push({ ...l, a: x, b: z });
    }
    let all: WvDoSourceEntry[] | null = null;
    for (const re of [NAMED, NUMBERED]) for (const m of t.slice(a, b).matchAll(re)) {
        let x = a + m.index, z = x + m[0].length;
        if (out.some((l) => x < l.b && z > l.a)) continue;
        if (m[0].endsWith(")") && !m[0].includes("(")) z--;
        const w = t.slice(x, z), list: WvDoSourceEntry[] = all || (all = yield* entriesOf(root, listed));
        const nums = re === NUMBERED ? (w.match(/\d+/g) || []).map(Number) : [];
        const year = (/\d{4}/.exec(w) || [""])[0];
        const hit: WvDoSourceEntry[] = [];
        // A book's list has thousands.
        for (const e of list) {
            yield;
            const l = nums.length ? wvRefListLabel(e.text) : null;
            if (nums.length ? !!l && nums.includes(l.n) : e.text.includes(year) && wvRefsLinkNames({ text: e.text, rects: [] }, w)) hit.push(e);
        }
        out.push({ a: x, b: z, entries: hit.length === (nums.length || 1) ? hit : [] });
    }
    return out.sort((p, q) => p.a - q.a);
}

/** "[2, 7]", "[14–17]": a link for each number written, to its own entry -- of a range, its two ends. As
 *  it was where one of them is not among the entries. */
function eachNumber(t: string, l: Link): Link[] {
    const w = t.slice(l.a, l.b);
    if (l.entries.length < 2 || !/^[[(]?\s?\d{1,4}(?:\s?[,–-]\s?\d{1,4})+\s?[\])]?$/u.test(w)) return [l];
    const out = [...w.matchAll(/\d+/g)].map((m) => ({ a: l.a + m.index, b: l.a + m.index + m[0].length, entries: l.entries.filter((e) => { const x = wvRefListLabel(e.text); return !!x && x.n === Number(m[0]); }) }));
    return out.every((x) => x.entries.length === 1) ? out : [l];
}

const letterList = (s: string) => s.replace(/\s?(?:and|&)\s?/g, ",").replace(/[\s()]/g, "");

/** The panels' labels of a caption, in order: "(a)", "b)", "(c,d)", "(E)". */
function panelsOf(t: string): Array<{ p: string; a: number; b: number }> {
    const out: Array<{ p: string; a: number; b: number }> = [];
    let next = 0;
    for (const m of t.matchAll(/(?<![\p{L}\p{N}.)])\(?([A-Za-z](?:\s?(?:,|–|-|and)\s?[A-Za-z])*)\)(?=[\s,.:;]|$)/gu)) {
        const p = letterList(m[1]), i = p.toLowerCase().charCodeAt(0) - 97;
        // In the alphabet's order: "(R)" is no panel.
        if (i < 0 || i > next + 1 || (!out.length && i > 0)) continue;
        out.push({ p, a: m.index, b: m.index + m[0].length });
        next = Math.max(next, p.toLowerCase().charCodeAt(p.length - 1) - 96);
    }
    return out;
}

/** The sources the caption `cap` states, after its label of `len` characters, in its order. */
export function wvDoSources(root: unknown[], cap: SdtNode, len: number, listed: Listed = inRefList(root)): WvDoSource[] { return wvStepsNow(wvDoSourcesSteps(root, cap, len, listed)); }
/** The same, an entry of the list at a time. */
export function* wvDoSourcesSteps(root: unknown[], cap: SdtNode, len: number, listed: Listed): WvSteps<WvDoSource[]> {
    // Few captions say one: the rest is not read.
    if (!TAKEN.test(textOf(cap))) return [];
    const { t, links } = read(root, listed, cap);
    const said: Array<{ from: number; verb: number; of: string }> = [];
    for (const m of t.matchAll(SAYS)) {
        if (m.index < len || (/(?:taken|extracted)/i.test(m[0]) && VIEW.test(t.slice(m.index + m[0].length)))) continue;
        // The words it is said in: from the last stop, bracket or panel before it.
        const back = t.slice(len, m.index);
        let k = Math.max(back.lastIndexOf("("), back.lastIndexOf(";"), back.lastIndexOf(":"), back.lastIndexOf(","), -1) + 1;
        // "Panel (b) is", "(a,b) Reprinted": the bracket is a label's.
        const m1 = /(?:panels?\s*)?\(?([a-z](?:\)?\s?(?:,|–|-|and|&)\s?\(?[a-z])*)\)\s*(?:(?:is|are|was|were)\s+)?$/iu.exec(back), label = m1 && !/\p{L}$/u.test(back.slice(0, m1.index)) ? m1 : null;
        if (label) k = Math.min(k, label.index);
        for (const s of back.matchAll(STOPS)) { const e = endAfter(t, len + s.index); if (e >= 0 && e - len <= m.index - len) k = Math.max(k, e - len); }
        if (!SUBJECT.test(back.slice(k)) || PART.test(back.slice(0, k) + (/[,(]$/.test(back.slice(0, k)) ? "" : " "))) continue;
        said.push({ from: m.index, verb: m.index + m[0].length, of: label ? letterList(label[1]) : "" });
    }
    // The work first, then the permission.
    for (const l of links.length ? yield* citesIn(root, listed, t, links, len, t.length) : []) {
        const m = l.entries.length ? ALLOWED.exec(t.slice(l.b)) : null;
        // "(Grosman et al. 2017), with ...": the bracket is closed before the permission.
        const from = t[l.b] === ")" && t[l.a - 1] === "(" ? l.a - 1 : l.a;
        if (m && !said.some((s) => s.verb <= l.a && !t.slice(s.verb, l.a).trim())) said.push({ from, verb: l.a, of: "" });
    }
    if (!said.length) return [];
    said.sort((x, y) => x.from - y.from);
    const panels = panelsOf(t.slice(len)).map((p) => ({ ...p, a: p.a + len, b: p.b + len }));
    const out: Array<WvDoSource & { b: number; of: string }> = [];
    for (const { from, verb, of } of said) {
        if (out.length && from < out[out.length - 1].b) continue;
        // To the end of its sentence, or of the bracket it stands in, or to the next panel.
        let end = t.length, depth = 0;
        for (const s of t.slice(verb).matchAll(STOPS)) { const e = endAfter(t, verb + s.index); if (e >= 0) { end = e; break; } }
        for (let i = from; i < end; i++) {
            if (t[i] === "(") depth++;
            else if (t[i] === ")" && depth-- === 0) { end = i; break; }
            else if (t[i] === ";" && depth <= 0) { end = i; break; }
        }
        const nextPanel = panels.find((p) => p.a > verb && p.a < end);
        if (nextPanel) end = nextPanel.a;
        const other = COMPARED.exec(t.slice(verb, end));
        if (other) end = verb + other.index;
        const cites = (yield* citesIn(root, listed, t, links, verb, end)).filter((c) => c.b <= end + 1);
        if (!cites.length) continue;
        end = Math.max(end, cites[cites.length - 1].b);
        while (end > from && /[\s.,;]/.test(t[end - 1]) && !/\bal\.$/.test(t.slice(from, end))) end--;
        // Collapsed as shown, the spans with it.
        const at = (i: number) => t.slice(from, i).replace(/\s+/g, " ").length;
        out.push({
            b: end, of, panel: panels.filter((p) => p.b <= from || (p.a < from && p.b > from)).pop()?.p || "", text: t.slice(from, end).replace(/\s+/g, " "),
            cites: cites.flatMap((c) => eachNumber(t, c)).map((c) => ({ at: [at(c.a), at(c.b)] as [number, number], entries: c.entries, ...(c.url ? { url: c.url } : {}) })),
        });
    }
    // Said once, at the caption's end: of the whole figure -- unless its panels each have a credit, or
    // the words name the panel.
    const credits = out.length + (t.match(/©/g) || []).length;
    return out.map(({ panel, text, cites, b, of }) => ({ panel: of || (credits < 2 && !panels.some((x) => x.a > b) ? "" : panel), text, cites }));
}
