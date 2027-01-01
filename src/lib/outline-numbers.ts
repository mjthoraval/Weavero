// Numbers in an outline's titles, and what a Contents page's lines say about them: the pure helpers of
// lib/outline-build.ts (rules 2 and 18). A number at a line's end is the page, the title's own ("The flood of 1953 80")
// or the label of the next entry; the lines after it decide.
//
// Part of the outline's code: named in zotero-plugin.config.ts (__WV_DL_OL_SRC__) and in wvOutlineBuildFp.

import type { WvOlBlock, WvOlToc, WvOlTocEntry } from "./outline-build";

/** The lines of the Contents' blocks, in reading order. */
export interface WvTocLines {
    /** Each block's lines, and its page. */
    of: string[][];
    page: number[];
    /** Whether a line is a heading that ends the Contents ("List of Figures"). */
    ends(line: string): boolean;
    /** Whether a line begins with a label ("Chapter 2", "3.1"). */
    label(line: string): boolean;
}

/** An outline node, as far as the functions below read it. */
interface Node { title: string; position?: { pageIndex: number } | null; }

/** A Roman numeral's value, upper case and written the standard way only; 0 otherwise. */
export function romanValue(s: string): number {
    const v: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let n = 0;
    for (let i = 0; i < s.length; i++) {
        const a = v[s[i]], b = v[s[i + 1]] || 0;
        if (!a) return 0;
        n += a < b ? -a : a;
    }
    return n > 0 && toRoman(n) === s ? n : 0;
}
export function toRoman(n: number): string {
    const t: Array<[number, string]> = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    let o = "";
    for (const [v, r] of t) while (n >= v) { o += r; n -= v; }
    return o;
}

/** Chapter numbers written as words (rule 11). */
export const NUM_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
    "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

/** Rule 18: a Contents entry's label: its kind and its numbering's parts. */
export function wvTocKind(t: string): { kind: WvOlTocEntry["kind"]; parts: string[] } {
    let m = /^\s*(part|partie|teil)\b(?:([-\u2010\u2011])|\s+)?(\p{L}{2,})?/iu.exec(t.normalize("NFC"));
    // Not "Part-load behaviour of weirs", "Part of the flow": a word joined to it, or in small letters after it, that is no number.
    if (m && !(m[3] && (m[2] || /^\p{Ll}/u.test(m[3])) && !/^(?:[ivxlc]+|une|deux|trois|quatre|cinq|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|premi(?:er|[eè]re)|seconde?|\p{L}+i[eè]me|(?:eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwanzig)(?:s?te[rs]?)?|(?:ers|drit|sieb)te[rs]?|the|first|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)$/iu.test(m[3]) && !NUM_WORDS.includes(m[3].toLowerCase()))) return { kind: "part", parts: [] };
    m = /^\s*(?:chapter|chapitre|kapitel|lecture|chap\.?)(?!\p{L})\s*(\d+|[a-z]+)?/iu.exec(t);
    if (m) return { kind: "chapter", parts: [m[1] ? (romanValue(m[1].toUpperCase()) ? String(romanValue(m[1].toUpperCase())) : String(NUM_WORDS.indexOf(m[1].toLowerCase()) + 1 || m[1])) : ""] };
    if (/^\s*(?:appendix|appendices|annexes?|anhang)\b/i.test(t)) return { kind: "appendix", parts: [] };
    if (/^\s*§/.test(t)) return { kind: "sect", parts: [] };
    m = /^\s*(\d+(?:\.\d+)*|[A-Z](?:\.\d+)+)\.?(?=\s|\p{Lu}|$)/u.exec(t);
    if (m) return { kind: "num", parts: m[1].split(".") };
    m = /^\s*([IVXLC]+)((?:\.\d+)*)[.)]?(?=\s)/.exec(t);
    if (m && romanValue(m[1])) return { kind: "roman", parts: [String(romanValue(m[1]))].concat(m[2] ? m[2].slice(1).split(".") : []) };
    if (/^\s*[A-Za-z][.)]\s/.test(t)) return { kind: "letter", parts: [] };
    return { kind: "none", parts: [] };
}

/** The lines with letters after line `j` of block `k`: `most` at most, to the next page, not past a heading that ends the
 *  Contents. */
export function wvTocAfter(l: WvTocLines, k: number, j: number, most: number): string[] {
    const out: string[] = [];
    for (let a = k, q = j + 1; a < l.of.length && l.page[a] <= l.page[k] + 1; a++, q = 0) {
        for (; q < l.of[a].length; q++) {
            const t = String(l.of[a][q] || "").trim();
            if (!/\p{L}/u.test(t)) continue;
            if (l.ends(t)) return out;
            out.push(t);
            if (out.length >= most) return out;
        }
    }
    return out;
}

/** A line's last number, after a space or its leaders. */
export const PAGE_AT_END = /(?:^|[\s.\u2026\u00b7\u2022\u2219\u22c5_])(\d{1,4})$/;

/** The number `v` at a line's end is the title's, which goes on in small letters on the next line, with a lower page ("2 The
 *  flood of 1953" / "and what came after .... 30"). */
export function wvTocWrapped(v: number, max: number, l: WvTocLines, k: number, j: number): boolean {
    const nx = wvTocAfter(l, k, j, 1)[0] || "", p = /^\p{Ll}/u.test(nx) ? Number((PAGE_AT_END.exec(nx) || [])[1] || 0) : 0;
    return p > 0 && p >= max && p < v;
}

/** The number `v` read as a page is the title's own ("The great flood of 1953 .... 80", "Flow at Re = 500 80", "Apollo 11
 *  on the Moon 80"; review 2026-12-27): leaders and a number follow it; or numbers alone to the line's end, or words that
 *  are no entry with a label ("5 Chapter 3 Weirs 33", its numeral tied by \u0002), and the line's last number is a page in its place, after the pages before (`max`) and not after
 *  the next line's; a page of two columns read across may be under the ones before, from `low` on. "end": the line's last number is this entry's page; "on": the title goes on; "": a page.
 *  `after`: the rest of the line, its leaders as `mark`. */
export function wvTocOwnNumber(title: string, v: number, after: string, mark: string, low: number, max: number, l: WvTocLines, k: number, j: number): "" | "end" | "on" {
    const at = after.indexOf(" " + mark + " ");
    if (at >= 0 && /^(?:\s+\d{1,4})*$/.test(after.slice(0, at)) && /^\d{1,4}(?=$|\s)/.test(after.slice(at + mark.length + 2))) return "on";
    if (/^\s+(?:\p{L}+\.?\p{Cc}|[IVXLC]+\.\s|§)/u.test(after)) return "";
    const run = /^(?:\s+\d{1,4})+$/.test(after);
    if (!run && !/^\s+\p{Lu}.*\s\d{1,4}$/u.test(after)) return "";
    const last = Number((/(\d{1,4})$/.exec(after) as RegExpExecArray)[1]);
    // The next line that ends in a number: this entry's page is not after it. But one LOWER than the pages read (`max`) is
    // not the Contents' next page: a list that starts again (figures, boxes, "1 A small mill 3"), the other column's row or
    // a misread number. It says nothing about this entry, so there is no limit then.
    const nx = wvTocAfter(l, k, j, 4).find((t) => PAGE_AT_END.test(t));
    // Lines that end in the next entry's number ("1 Canals 5 2" / "Locks 20 3"): the page is the number before it.
    const two = run && nx && !l.label(nx) ? /\s(\d{1,4})\s+(\d{1,3})$/.exec(nx) : null;
    if (two && Number(two[2]) === last + 1 && v >= low && v <= Number(two[1])) return "";
    const np = nx ? Number((PAGE_AT_END.exec(nx) as RegExpExecArray)[1]) : Infinity, next = np < max ? Infinity : np;
    const fits = (x: number) => x >= max && x <= next;
    if (!fits(last)) return "";
    if (!run) return v >= low && v <= Math.min(next, last) ? "" : "on";
    // Both in their place: the last, unless it can be the label of a next line without one ("1 Canals 5 2" / "Locks 20").
    const label = Number((/^\s*(\d{1,3})\.?\s/.exec(title) || [])[1] || -1);
    return fits(v) && next < Infinity && !(nx && l.label(nx)) && (last <= v || last === label + 1) ? "" : "end";
}

/** A list of its own inside the Contents, not after it (the boxes of a chapter under its sections, then "3 The solid 61",
 *  in one book): one of the next lines is the chapter after the last one read (`titles`), on a page after the pages read. */
export function wvTocResumes(titles: string[], max: number, l: WvTocLines, k: number, j: number): boolean {
    const CHAPTER = /^\s*(?:(?:chapter|chapitre|kapitel)\s+)?(\d{1,3})[.:]?\s+\p{L}/iu;
    const num = (t: string) => Number((CHAPTER.exec(t) || [])[1] || 0);
    const last = titles.map(num).filter(Boolean).pop() || 0;
    const t = last ? wvTocAfter(l, k, j, 24).find((x) => num(x) === last + 1) : undefined;
    return !!t && Number((/(\d{1,4})$/.exec(t) || [])[1] || 0) >= max;
}

/** The page index of printed page `v` when no page has it as its label: a chapter's first page often shows no number, so the
 *  page without a label beside the one of the number before or after, where the entry is `found`. */
export function wvTocBeside(v: number, labels: Map<string, number>, pages: Array<{ label?: string } | null | undefined>, found: (k: number) => boolean): number | null {
    const a = labels.get(String(v - 1)), b = labels.get(String(v + 1));
    for (const k of [a == null ? -1 : a + 1, b == null ? -1 : b - 1]) {
        if (k >= 0 && k < pages.length && !/[\p{L}\d]/u.test(String((pages[k] && pages[k].label) || "")) && found(k)) return k;
    }
    return null;
}

/** Rule 2: a numbered section with the title's words ("2. Drop impact on thin films", review 2026-12-27) is no line of the
 *  title: its number is not in the title before the same words ("12 years of drops" is; "3 D printing" for "3D printing" and
 *  "II." for "Part 2." too), and a capital follows it ("C. elegans", "100 years of drops"). The whole title after a number,
 *  on the first pages before any section (`first`), stays the title (a paper numbered in its issue); so do its first words
 *  (three or more, its first line) after a number that is not a first section's. */
export function wvOlOwnSection(heading: string, title: string, first: boolean, norm: (t: string) => string): boolean {
    const m = /^\s*(?:(?:\d+(?:\.\d+)*|[IVXLC]+|[A-Z])[.)]\s*|\d+(?:\.\d+)*\s+|[IVXLC]{2,}\s+)(?=\p{L})(?!\p{Ll})/u.exec(heading);
    if (!m) return false;
    const solid = (t: string) => norm(t).replace(/ /g, "");
    const arabic = (t: string) => norm(t).split(" ").map((w) => (/^[ivx]+$/.test(w) && romanValue(w.toUpperCase())) || w).join("");
    const rest = heading.slice(m[0].length), whole = solid(title), start = m[0] + rest.split(/\s+/).slice(0, 2).join(" ");
    if (whole.includes(solid(start)) || arabic(title).includes(arabic(start))) return false;
    const line = rest.trim().split(/\s+/).length > 2 && whole.startsWith(solid(rest)) && !/^\s*[1IA]\b(?!\.\d)/.test(m[0]);
    return !(first && (solid(rest) === whole || line));
}

/** What stands before an entry in the Contents' own lines (wvTocMissed). */
export const ENTRY_START = new RegExp("(?:\\| |\\d )(?:(?:chapter|chapitre|kapitel|chap|part|partie|teil|lecture|section) )?(?:(?:[ivxlc]+|[a-z]|\\d+|" + NUM_WORDS.join("|") + ") )?$");

/** Do the Contents' own lines (`said`) name the title `t` with a page? With `right`: is that page right? (null: its line has none, as where a scan's
 *  pages stand in a column of their own, read apart.) */
function tocNames(said: string, t: string, right?: (page: number | null) => boolean): boolean {
    for (let k = said.indexOf(t + " "); t && k >= 0; k = said.indexOf(t + " ", k + 1)) {
        // A whole entry: after a line's start or a page, and its label; "water" is no entry in "weirs and fresh water 33".
        const after = said.slice(k + t.length + 1, k + t.length + 12), m = /^(\| )?(\d+)/.exec(after), next = after.startsWith("| ");
        // (A number that begins the next line is its label, "| 1 crests 61", unless it stands there alone.)
        // (A page's digits read apart, "40" as "4 0": one number where nothing else follows on its line.)
        const split = right && /^(?:\| )?(\d+(?: \d+)+)(?= \||$)/.exec(said.slice(k + t.length + 1));
        const ok = right ? (split && right(Number(split[1].replace(/ /g, "")))) || (m && !(m[1] && !/^\| \d+(?: \||$)/.test(after)) ? right(Number(m[2])) : next && right(null)) : !!m;
        if (ok && ENTRY_START.test("| " + said.slice(0, k).slice(-40))) return true;
    }
    return false;
}

/** The chapters among the headings (`heads`) after the Contents' last page that the Contents names with a page (`said`: its
 *  own lines, " | " between them) and its reading does not have: a list read to its middle only is not better than headings that go on (review
 *  2026-12-27). A heading it does not name is a section of its last chapter; one it has as a section (among its `entries`) too, and
 *  one with a label of its sections ("§ 6", "6." under "Chapter IX"): they made a Contents read to its middle lose its chapters
 *  to a list of sections (2026-12-30). */
export function wvTocMissed(heads: Node[], lastPage: number, said: string, bare: (t: string) => string, entries: WvOlTocEntry[]): number {
    const sections = entries.filter((c) => !c.chapter).map((c) => bare(c.title));
    // A label's kind: a number ("6.", "§ 6"), a Roman number, a number in parts ("6.1"); "" without one.
    const kind = (l: { kind: string; parts: string[] }) => (l.parts.length > 1 ? "parts" : l.kind === "sect" || l.kind === "num" ? "num" : l.kind === "roman" ? "roman" : "");
    const below = (t: string) => {
        const k = kind(wvTocKind(t)), of = entries.filter((c) => !c.roman && kind(c) === k);
        return !!k && of.length > 0 && !of.some((c) => c.chapter);
    };
    return heads.filter((h) => h.position && h.position.pageIndex > lastPage && !/^\s*(?:chapter|chapitre|kapitel)\b/i.test(h.title)
        && !below(h.title) && !sections.includes(bare(h.title)) && tocNames(said, bare(h.title))).length;
}

/** The Contents' `tree` with what the headings (`root`) have and it does not give: the pages before it (Abstract,
 *  Acknowledgements; `word`: a section's usual name), and a line of it that landed nowhere, its "Appendix" (no numbered section, no box),
 *  whose heading is between the entries that landed around it. */
export function wvTocAround<N extends Node>(tree: N[], root: N[], toc: WvOlToc, plain: (n: N) => N, word: (t: string) => boolean, norm: (t: string) => string): N[] {
    const pageOf = (n: Node) => (n.position ? n.position.pageIndex : -1), out = tree.slice(), es = toc.entries;
    const landed = (e: WvOlTocEntry) => e.landed && !e.roman && e.pageIndex != null;
    const first = Math.min(tree.length && tree[0].position ? tree[0].position.pageIndex : 0, toc.contentsPage);
    /** Before the Contents: put in below, once and in the order of the pages. */
    const front = (n: N) => pageOf(n) >= 0 && pageOf(n) < first && word(n.title);
    es.forEach((c, k) => {
        if (c.landed || c.roman || c.kind === "num" || (c.kind === "none" && !word(c.title))) return;
        const next = es.slice(k + 1).find(landed);
        if (next && !c.chapter) return;
        const from = Math.max(-1, ...es.slice(0, k).filter(landed).map((e) => e.pageIndex as number)), to = next ? next.pageIndex as number : Infinity;
        const n = root.find((x) => pageOf(x) > from && pageOf(x) <= to && norm(x.title) === norm(c.title));
        if (!n || front(n)) return;
        const at = out.findIndex((x) => pageOf(x) >= pageOf(n));
        out.splice(at < 0 ? out.length : at, 0, plain(n));
    });
    tocTail(out, root, toc, plain, norm);
    return [...root.filter(front).map(plain), ...out];
}

/** After the last page the Contents was read to (a scan's last lines, misread: the outline ended there, 2026-12-31), the headings (`root`) that go
 *  on with it: "Chapter N" with a number above the last chapter's, and a section numbered as the Contents' own are, its number above the
 *  last one. Each only where the Contents' lines name it, and on the page they print: a running head says a title pages later. A number that starts again without a chapter's heading before it belongs to a chapter that
 *  was not found: its sections would stand under the wrong one, and stay out. */
function tocTail<N extends Node>(out: N[], root: N[], toc: WvOlToc, plain: (n: N) => N, norm: (t: string) => string): void {
    const kids = (n: N) => (n as N & { items?: N[] }).items || [], es = toc.entries.filter((e) => e.landed && !e.roman && e.pageIndex != null);
    const last = Math.max(-1, ...es.map((e) => e.pageIndex as number)), at = es.map((e) => e.chapter).lastIndexOf(true), chapter = es[at];
    let no = chapter ? Number(chapter.parts[0]) || 0 : 0, list = out;
    if (!no) return;
    while (list.length && wvTocKind(list[list.length - 1].title).kind === "part") list = kids(list[list.length - 1]);
    let into: N | null = list.length && list[list.length - 1].title === chapter.title ? list[list.length - 1] : null;
    // A section's label, "§ 6" and "6." alike: its kind and its number in parts.
    const label = (s: string) => wvTocKind(s.replace(/^\s*§\s*(?=\d)/, "")), num = (s: string[]) => Number(s[s.length - 1]) || 0;
    const own = es.map((e, i) => ({ i, k: e.chapter ? null : label(e.title) })).filter((s) => s.k && (s.k.kind === "num" || s.k.kind === "roman") && s.k.parts.length < 3);
    const as = own.length ? own[own.length - 1].k : null;
    const off = es.filter((e) => /^\d+$/.test(e.printed)).map((e) => (e.pageIndex as number) - Number(e.printed)).pop();
    let sec = Math.max(0, ...own.filter((s) => s.i > at).map((s) => num(s.k ? s.k.parts : [])));
    const walk = (ns: N[]): void => {
        for (const n of ns) {
            const k = label(n.title), v = num(k.parts), title = norm(n.title.replace(TAIL_LABEL, ""));
            const p = n.position ? n.position.pageIndex : -1;
            if (p > last && off != null && /\p{L}{3}/u.test(title) && tocNames(toc.said || "", title, (page) => (page == null ? k.kind === "chapter" : page + off === p))) {
                if (k.kind === "chapter" && v > no) { into = plain(n); list.push(into); no = v; sec = 0; }
                else if (as && k.kind === as.kind && k.parts.length === as.parts.length && (k.parts.length === 1 || Number(k.parts[0]) === no)) {
                    if (v <= sec) into = null;
                    if (into) { kids(into).push(plain(n)); sec = v; }
                }
            }
            walk(kids(n));
        }
    };
    walk(root);
}
/** The label of a heading after the Contents' last page (tocTail). */
const TAIL_LABEL = /^\s*(?:(?:chapter|chapitre|kapitel|lecture|chap\.?)\s*(?:\d+|[ivxlc]+)|§?\s*(?:\d+(?:\.\d+)*|[IVXLC]+(?=[.)])))[.:)]?\s*/iu;

/** The section number a title begins with ("2.1.3", also glued to its title; a scan's "2. 1.3" too, never "2. 3D"), else nothing. */
export const OWN_NUMBER = /^\s*(\d+(?:\.\d+|\.\s\d{1,2}(?![\p{L}\d]))*)/u;
export const wvOlNumberOf = (t: string): string => ((OWN_NUMBER.exec(t) || [])[1] || "").replace(/\s/g, "");

/** One less the share of letters to change between two titles, spaces aside (0 when their lengths alone say under 0.8). */
export function wvOlAlike(a: string, b: string): number {
    const x = a.replace(/ /g, ""), y = b.replace(/ /g, ""), n = Math.max(x.length, y.length);
    if (x === y) return n ? 1 : 0;
    if (Math.min(x.length, y.length) < 0.8 * n) return 0;
    let row = Array.from({ length: y.length + 1 }, (_, j) => j);
    for (let i = 1; i <= x.length; i++) {
        const next = [i];
        for (let j = 1; j <= y.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
        row = next;
    }
    return 1 - row[y.length] / n;
}

/** Rule 19: a bookmark and a heading of its page that say the same title (`an`, `bn`: normalized, the label aside), read
 *  apart: a scan's lost spaces stand at other places in the two, and so do its misread letters where both have the
 *  same section number of two parts or more ("1. 5.1 Weirs", "1.5.1 Weirs": the titles after it). Not so alike with two
 *  numbers (the caller takes the very same words for one title before, whatever their numbers). */
export function wvOlTitleAlike(a: string, b: string, an: string, bn: string, norm: (t: string) => string): boolean {
    const na = wvOlNumberOf(a), nb = wvOlNumberOf(b), after = (t: string) => norm(t.replace(OWN_NUMBER, ""));
    if (!na || na !== nb) return !(na && nb) && wvOlAlike(an, bn) === 1;
    const v = wvOlAlike(after(a), after(b));
    return v === 1 || (na.includes(".") && v >= 0.8);
}

/** Rule 18: a Contents entry that found nothing on its page lands on the heading there that says its title in two or three
 *  blocks (a long title on two lines), or with a few letters misread, never on another number: its own, or one in the
 *  title ("Experiment 2"). Not a second chapter with the number of the one before it: a section whose number the scan
 *  misread ("4. I Waves"), which would take the sections after it. */
export function wvTocLate(entries: WvOlTocEntry[], byPage: Map<number, WvOlBlock[]>, normB: (b: WvOlBlock) => string, normE: (e: WvOlTocEntry) => string,
    pos: (rects: number[][]) => { pageIndex: number; rects: number[][] } | null): void {
    const digits = (t: string) => t.replace(/\D/g, "");
    let before: WvOlTocEntry | null = null;
    for (const e of entries) {
        const again = e.chapter && !!e.parts[0] && !!before && before.parts[0] === e.parts[0];
        if (e.chapter || e.kind === "part") before = e.chapter ? e : null;
        if (again || e.landed || e.roman || e.pageIndex == null) continue;
        const want = normE(e), num = wvOlNumberOf(e.title), on = byPage.get(e.pageIndex) || [];
        if (want.replace(/ /g, "").length < 8) continue;
        for (let i = 0; i < on.length && !e.landed; i++) {
            const nb = wvOlNumberOf(on[i].text);
            if (on[i].type !== "heading" || !normB(on[i]) || (num && nb && num !== nb)) continue;
            let said = "", rects: number[][] = [];
            for (let k = i; k < Math.min(on.length, i + 3) && on[k].type === "heading"; k++) {
                said += normB(on[k]); rects = rects.concat(on[k].pageRects || []);
                if (wvOlAlike(said, want) < 0.8 || (/\d/.test(said) && /\d/.test(want) && digits(said) !== digits(want))) continue;
                const p = pos(rects);
                if (p && p.pageIndex === e.pageIndex) { e.position = p; e.landed = true; e.late = true; }
                break;
            }
        }
    }
}
