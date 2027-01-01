// A cited work that stands in several reference lists of one document -- a book with a list at each chapter's end, a thesis with
// its articles bound in -- tied with itself, and its citation had no link (reftie373, 2026-12-31). Which copy it goes to. Pure.
import { wvRefWebBare, wvRefWebTitle } from "./ref-title";

/** Letters in common, in runs of so many, of the shorter of the two entries. The pairs seen have 0.77 to 1; two parts of one
 *  title 0.68. */
const RUN = 5, SHARE = 0.75;
/** An entry, or a title, with fewer letters tells nothing. */
const LETTERS_MIN = 20;
/** Two pages of entries further apart than this are of two lists. */
const LIST_GAP = 2;

const lettersOf = (s: string): string => s.normalize("NFKD").replace(/\P{L}+/gu, "").toLowerCase();
function alike(a: string, b: string): boolean {
    const runs = (s: string) => new Set(Array.from({ length: Math.max(0, s.length - RUN + 1) }, (_x, k) => s.slice(k, k + RUN)));
    const x = runs(lettersOf(a)), y = runs(lettersOf(b)), few = x.size < y.size ? x : y, many = few === x ? y : x;
    return few.size > 0 && [...few].filter((r) => many.has(r)).length >= SHARE * few.size;
}
const PART: Record<string, string> = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6", one: "1", two: "2", three: "3", four: "4", first: "1", second: "2", third: "3", erster: "1", zweiter: "2", dritter: "3" };
/** The parts of a work an entry names: "Part II", "Part one", "The jarred case. I,", "Wet jars II. Theory", "Wet jars (I)", "Volume IX",
 *  "Zweiter Halbband", "下巻". A volume's figure is apart (VOLUME): a journal's has the word in one style only. */
function partsOf(t: string): string {
    const out = new Set<string>(), put = (s: string) => out.add(PART[s.toLowerCase()] || s.toLowerCase());
    for (const m of t.matchAll(/(?<!\p{L})(?:part|pt|partie|parte|teil)\.?\s?(\d{1,2}|[ivx]{1,4}|one|two|three|four|[a-d])(?![\p{L}\d])/giu)) put(m[1]);
    for (const m of t.matchAll(/(?<!\p{L})(?:volume|vol|band|tome)\.?\s?([ivx]{1,4}|one|two|three|four)(?!\p{L})/giu)) put(m[1]);
    for (const m of t.matchAll(/(?<!\p{L})(?:supplement|appendix)\s([a-d])(?!\p{L})/giu)) put(m[1]);
    for (const m of t.matchAll(/(?<!\p{L})(first|second|third|erster|zweiter|dritter)\s(?:part|volume|teil|band|halbband)(?!\p{L})/giu)) put(m[1]);
    for (const m of t.matchAll(/[.:]\s(I|V)(?=[,:]\s)|\s(I{2,3}|IV|VI{1,3}|IX|XI{1,2})(?=[.,:;)\s”"])|\((I{1,3}|IV|V)\)|([上中下](?=[)）巻卷册冊])|[一二三四](?=[)）]))/gu)) put(m[1] || m[2] || m[3] || m[4]);
    return [...out].sort().join();
}
const VOLUME = /(?<!\p{L})(?:volume|vol|band|bd|tome|т)\.?\s?(\d{1,3})(?!\d)/giu;
/** A note on a work is another work. */
const NOTE = /(?<!\p{L})(?:errat|corrig|addend|retract|reply|response to|comments? on|discussion of)/iu;
/** Words that differ between two styles, not between two works. */
const STYLE = /^(?:and|the|und|eds?|vol|volume|pages?|issue|nos?|chapter|press|publ\p{L}*|editors?|see)$/u;
const plain = (t: string): string => t.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const wordsOf = (t: string): string[] => plain(t).match(/\p{Script=Han}+|\p{L}{3,}/gu) || [];
/** The words of `a` that `b` does not show. A word cut short ("Phys."), an "s" and a lost space ("JohnWiley", "andNonlinear") are no
 *  difference; "compressible" and "incompressible" are, and "the" is not "thermal". */
function ownWords(a: string, b: string): string[] {
    const x = wordsOf(a), y = wordsOf(b), pa = plain(a), pb = plain(b);
    // `o` begins with `w`, of a text `t` with the words `l`.
    const begins = (o: string, w: string, t: string, l: string[]) => o.startsWith(w) && !/\p{Script=Han}/u.test(w) && (t.includes(w + ".") || o.slice(w.length) === "s" || l.includes(o.slice(w.length)));
    return x.filter((w) => !STYLE.test(w) && !y.some((o) => o === w || begins(o, w, pa, x) || begins(w, o, pb, y) || (o.endsWith(w) && x.includes(o.slice(0, -w.length)))));
}
const ownWord = (a: string, b: string): boolean => ownWords(a, b).length > 0;
/** The words of one or two letters, a figure with them or not: "H2", "Cu", "in", the "n" of "n-type". Not one cut short ("Ph."), nor
 *  an edition's ("2nd"). */
const shortWords = (t: string): string[] => (plain(t).match(/(?<![\p{L}\d.])(?:\p{L}{1,2}\d{1,2}|\d{1,2}\p{L}{1,2}|\p{L}{2}|\p{L}(?=-\p{L}{2}))(?![\p{L}\d.])/gu) || []).filter((w) => !/^(?:et|al|no|pp|ed|\d+(?:st|nd|rd|th|e))$/.test(w));
/** Letters and figures alone: "CO2" is not "CO". */
const signsOf = (t: string): string => plain(t).replace(/[^\p{L}\d]+/gu, "");
/** Has each of the two something the other has not? */
const apart = (p: string[], q: string[]): boolean => p.some((n) => !q.includes(n)) && q.some((n) => !p.includes(n));
/** The text before and after a title given by its letters; null where it does not stand. */
function around(t: string, title: string): [string, string] | null {
    const d = t.normalize("NFKD"), at = lettersOf(t).indexOf(title);
    let k = 0, n = 0;
    if (at < 0) return null;
    for (; k < d.length && n < at; k++) if (/\p{L}/u.test(d[k])) n++;
    // "Steady" in "Unsteady".
    if (k && /\p{L}/u.test(d[k - 1]) && /\p{L}/u.test(d[k])) return null;
    const head = d.slice(0, k);
    for (; k < d.length && n < at + title.length; k++) if (/\p{L}/u.test(d[k])) n++;
    return [head, d.slice(k)];
}
const DOI = /10\.\d{4,9}\/[^\s,;]+/;
const FRONT = /^\s*\[?\d{1,4}[\].]\s*/;

/** Do two entries print one volume and one run of pages, the last page too? Not a run from page 1: every article of some journals. */
function samePages(a: string, b: string): boolean {
    const RANGE = /(\d+)\s?[-‐-–−]\s?(\d+)/g, runs = (t: string) => [...t.matchAll(RANGE)].filter((m) => Number(m[1]) > 1).map((m) => m[1] + "-" + m[2]);
    const rest = (t: string) => (t.replace(RANGE, " ").match(/\d+/g) || []).filter((n) => !/^(?:1[5-9]|20)\d\d$/.test(n)), p = runs(b), q = rest(b);
    return runs(a).some((r) => p.includes(r)) && rest(a).some((n) => q.includes(n));
}

/** Are two entries, whose first author and year agree already, one work? It must show. Neither the part, the letter of the year,
 *  the DOI nor the numbers (volume, first page, article) say otherwise, and either a title follows the same names in both and
 *  ends there, or all the letters are alike and neither has a word of its own. A place of the publisher after the title is no
 *  difference; "Jars" and "Pots" in one handbook are, and so are two papers of one conference. */
export function wvCopiesOne(a: string, b: string): boolean {
    const da = (a.match(DOI) || [""])[0].toLowerCase().replace(/[.)\]]+$/, ""), db = (b.match(DOI) || [""])[0].toLowerCase().replace(/[.)\]]+$/, "");
    if (da && db && !da.startsWith(db) && !db.startsWith(da)) return false;
    const bare = (t: string) => wvRefWebBare(t).replace(FRONT, "").replace(/(?:https?:\/\/|www\.)\S+/gi, " ").replace(DOI, " ").replace(/(?<!\p{L})doi\s?:?/giu, " ");
    const x = bare(a), y = bare(b), lx = lettersOf(x), ly = lettersOf(y);
    if (Math.min(lx.length, ly.length) < LETTERS_MIN || partsOf(x) !== partsOf(y) || NOTE.test(x) !== NOTE.test(y)) return false;
    const lettered = (t: string) => (t.match(/(?<!\d)(?:1[5-9]|20)\d\d([a-z])(?!\p{L})/u) || [])[1] || "";
    if (lettered(x) && lettered(y) && lettered(x) !== lettered(y)) return false;
    const vols = (t: string) => [...t.matchAll(VOLUME)].map((m) => m[1]);
    // The numbers: the volume, the first page of a range ("572" of "190(2):572–600"), an article's. One style prints more of them.
    const nums = (t: string) => t.replace(/(\d)\s?[-‐-–−]\s?\d+/g, "$1").match(/\d+/g) || [];
    if (apart(vols(x), vols(y)) || apart(nums(x), nums(y))) return false;
    // Cut at a stop that may not be its end: "...? Evidence from ...", "in the U.S. Army".
    const titles = [wvRefWebTitle(x), wvRefWebTitle(y)], whole = titles.filter((t) => !/(?:[?!]|(?<!\p{L})(?:\p{Lu}|St|Mt|vs))$/u.test(t) && lettersOf(t).length >= LETTERS_MIN);
    for (const raw of whole) {
        const title = lettersOf(raw), g = around(x, title), h = g && around(y, title);
        if (!g || !h || ownWord(g[0], h[0]) || ownWord(h[0], g[0])) continue;
        if (![x, y].every((t) => signsOf(t).includes(signsOf(raw)))) return false;
        const own = [ownWords(g[1], h[1]), ownWords(h[1], g[1])], after = [g[1], h[1]];
        // One title goes on where the other ends: a book, and its exercises.
        if (after.some((t, k) => /^\s*(?::|[–—-]\s|\p{Ll}|\[|,\s(?:with|and|its|a|an)\s)/u.test(t) || (/^\s+\p{Lu}/u.test(t) && own[k].length > 0))) return false;
        // "... the wet jars" and "... the wet jars 2".
        if (after.filter((t) => /^\s+\d{1,2}\s*\./.test(t)).length === 1) return false;
        // Both go on, each with its own word: "... Theory. ..." and "... Experiment. ...".
        return !after.every((t, k) => own[k].length > 0 && wordsOf(t).find((w) => !STYLE.test(w)) === own[k][0]);
    }
    const [p, q] = whole.length > 1 ? whole : [x, y];
    // "an" for "on" in one volume, on the same pages, is a misprint.
    return alike(x, y) && !ownWord(x, y) && !ownWord(y, x) && (!apart(shortWords(p), shortWords(q)) || samePages(x, y));
}

/** Of the entries `hits` that a citation on page `at` names, each with its page, the one it goes to when all are one work in
 *  several lists: in the first list after the place, a chapter's own; after the last list, in the last one. That list has the work
 *  once. `pages`: the page of each entry of the document. -1 for none. */
export function wvCopyFor(hits: ReadonlyArray<{ i: number; page: number; text: string }>, at: number, pages: ReadonlyArray<number>): number {
    if (hits.length < 2) return -1;
    const by = hits.slice().sort((x, y) => x.page - y.page || x.i - y.i), to = by.find((h) => h.page >= at) || by[by.length - 1];
    // The list `to` stands in: the run of pages with entries around it.
    const all = [...new Set(pages)].sort((x, y) => x - y);
    let from = all.indexOf(to.page), end = from;
    while (from > 0 && all[from] - all[from - 1] <= LIST_GAP) from--;
    while (end + 1 < all.length && all[end + 1] - all[end] <= LIST_GAP) end++;
    if (by.some((h) => h !== to && h.page >= all[from] && h.page <= all[end])) return -1;
    return by.every((h) => h === to || wvCopiesOne(to.text, h.text)) ? to.i : -1;
}
