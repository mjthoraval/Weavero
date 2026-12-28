// The item found for a reference (ref-match.ts, by anything but an identifier) against the rest of what the reference prints:
// is it another work all the same? A wrong "you have this paper" opens the wrong paper, counts a citation for it and hides
// that the right one is missing. Pure. Every rule is one that stopped no right answer on 25,413 references of 608 papers
// against 28,143 records, nor on the gold sets (2026-12-27).
import { wvRefWebTitle } from "./ref-title";
import { wvTitleAfter, wvTitleBefore, wvTitleDiffers, wvTitleWordDiffers } from "./title-differs";

/** The DOIs of preprint servers. Cold Spring Harbor's prefix is its journals' too ("10.1101/gad.…"): digits alone there. */
export const WV_PREPRINT_DOI = /^10\.(?:48550\/arxiv\.|(?:1101|64898)\/(?:\d{4}\.\d\d\.\d\d\.)?\d{5,}|26434\/chemrxiv|21203\/rs\.|2139\/ssrn\.|20944\/preprints|31219\/osf|31234\/|31223\/|31224\/|36227\/techrxiv|22541\/)/;
/** A DOI that a work has beside its journal's: a preprint's, JSTOR's. */
const second = (d: string): boolean => WV_PREPRINT_DOI.test(d) || d.startsWith("10.2307/");

/** Words a journal's name is abbreviated without. */
const JOURNAL_SMALL = new Set(["the", "of", "and", "for", "in", "on", "der", "die", "das", "des", "für", "fur", "und", "de", "la", "le", "les", "et", "du", "di", "e", "amp"]);

export function wvJournalWords(s: string): string[] {
    return (s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/\p{L}+/gu) || []).filter((w) => !JOURNAL_SMALL.has(w));
}

/** Whether `ws`, a note's words, abbreviate the journal `js`: each the start of one of its words, in their order, from
 *  the first. A one-word note has all of it as written; of two words, both ends; from three on, a word of four
 *  letters or more may be left out ("Zeit. Anorg. Chem."), never a section's letter ("... Chemistry B"). */
export function wvJournalAbbreviates(ws: string[], js: string[]): boolean {
    if (!ws.length || !js.length || ws.length > js.length || !js[0].startsWith(ws[0])) return false;
    if (js.length === 1) return ws[0] === js[0];
    if (ws.length < 3 && ws.length !== js.length) return false;
    let k = 0;
    for (const j of js) {
        if (k < ws.length && j.startsWith(ws[k])) k++;
        else if (j.length < 4) return false;
    }
    return k === ws.length;
}

/** Whether the entry names the journal `j`, whole or abbreviated, between two commas or stops: "..., Physical Review, 2,". */
export function wvJournalNamed(raw: string, j: string): boolean {
    const js = wvJournalWords(j);
    const ws = raw.split(/[\d,;:()"“”]+/).map(wvJournalWords);
    return ws.some((w) => wvJournalAbbreviates(w, js));
}

/** The same where the title and the journal stand in one run of words, a stop between them: "... medical education. Rev. Bras. Educ.
 *  Med. 2013;": the end of the run is the journal's. */
function namedAtEnd(raw: string, j: string): boolean {
    const js = wvJournalWords(j);
    return raw.slice(0, 3000).split(/[\d,;:()"“”]+/).map(wvJournalWords).some((w) => w.slice(-js.length).some((_, i, end) => wvJournalAbbreviates(end.slice(i), js)));
}

/** The item found, beside the reference. */
export interface WvFoundItem {
    /** The step that found it: "title", "volpage", "approx". */
    how: string;
    /** It is the book of the chapter cited. */
    book: boolean;
    title: string;
    /** Its DOIs (its copies' too) and the reference's, as wvRefCleanDOI writes them. */
    dois: readonly string[];
    printed: readonly string[];
    /** Its volume and first page are printed. */
    placed: boolean;
    /** Its journal's names, as written. */
    journals: readonly string[];
    /** Its title found letter for letter (a last bracket of its own may lack): the reference before it, as it is printed
     *  there, and after it; null when it is not there. */
    around: { before: string; printed: string; after: string } | null;
}

/** Does the title stand alone in the reference: after a mark, a year or initials, and before a mark? */
function alone(a: { before: string; after: string }): boolean {
    return (!a.before.trim() || /[^\p{L}\d\s–—-]\s*$|(?<!\p{L})\p{Lu}{1,3}\s*$|(?<!\d)(?:1[6-9]|20)\d\d[a-z]?\s*$/u.test(a.before))
        && /^["”’'»]?\s*(?:[.,;\]"”?!]|$)/.test(a.after);
}

/** Two whole DOIs that name two works: none in common, none the start of another (cut at a line's end, or a chapter's
 *  beside its book's). */
function otherDoi(f: WvFoundItem): boolean {
    const a = f.dois.filter((d) => !second(d)), b = f.printed.filter((d) => !second(d));
    return a.length > 0 && b.length > 0 && !a.some((x) => b.some((y) => x.startsWith(y) || y.startsWith(x)));
}

const LATIN = /\p{Script=Latin}/u;
const longWords = (s: string): string[] => s.replace(/<[^<>]*>/g, "").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];

/** A title is printed, in the item's letters, and has less than three in ten of the item's long words. */
function otherTitle(raw: string, title: string): boolean {
    const shown = wvRefWebTitle(raw), want = longWords(title);
    if (!shown || want.length < 2 || LATIN.test(shown) !== LATIN.test(title)) return false;
    const have = new Set(longWords(raw));
    return want.filter((w) => have.has(w)).length < 0.3 * want.length;
}

/** The words of `t`, a word cut at a line's end and a prefix after its hyphen put together; `cut`: a stop or a comma before it. */
function wordsCut(t: string): Array<{ w: string; cut: boolean }> {
    const out: Array<{ w: string; cut: boolean }> = [], s = t.normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().replace(/(?<=\d)[.,\s](?=\d{3}(?!\d))/g, "").replace(/(?<![\p{L}\d])n[o0](?=\d)/gu, "no ").replace(/(?<!\p{L})covid[- ]?\d\d(?!\d)/gu, "covid")
        .replace(/(?<!\p{L})(non|un|in|anti|a|dis|sub|super)[-‐-―]\s?(?=\p{L}{3})|(\p{L}{2})- (?=\p{L})/gu, "$1$2").replace(/(?<!\p{L})non (?=\p{L}{3})/gu, "non");
    let end = 0;
    for (const m of s.matchAll(/\d+(?:[.,]\d+)*\p{L}*|\p{L}[\p{L}\d]*/gu)) { out.push({ w: m[0], cut: /[.,;:]/.test(s.slice(end, m.index)) }); end = m.index + m[0].length; }
    return out;
}

/** A word of the item's title stands in the reference as another that makes it another work's ("wet" for "dry", 8 for 7):
 *  the title laid along the reference where the fewest words change. */
function otherWord(raw: string, title: string): boolean {
    const t = wordsCut(title), e = wordsCut(raw.slice(0, 3000)), n = t.length, d: number[][] = [Array.from({ length: e.length + 1 }, () => 0)];
    if (n > 120) return false;
    const cost = (i: number, j: number) => (t[i - 1].w === e[j - 1].w ? 0 : 1);
    for (let i = 1; i <= n; i++) {
        d.push([i]);
        for (let j = 1; j <= e.length; j++) d[i][j] = Math.min(d[i - 1][j - 1] + cost(i, j), d[i - 1][j] + 1, d[i][j - 1] + 1);
    }
    let j = 0;
    // The last word changed or left out cost the same: changed, but for a word after a stop, which is the journal's.
    for (let k = 1; k <= e.length; k++) if (d[n][k] < d[n][j] || (d[n][k] === d[n][j] && k === j + 1 && !e[k - 1].cut)) j = k;
    for (let i = n; i > 0;) {
        if (j > 0 && d[i][j] === d[i - 1][j - 1] + cost(i, j)) { i--; j--; if (wvTitleWordDiffers(t[i].w, e[j].w)) return true; }
        else if (d[i][j] === d[i - 1][j] + 1) i--;
        else j--;
    }
    return false;
}

/** What is printed is another title than the item's: an erratum to it, its second part, the same words but one opposite,
 *  another number or sign. */
function titleSays(raw: string, f: WvFoundItem): boolean {
    const a = f.around;
    // The item may be the thesis the reference says it is ("kind"), and a decimal point is lost as often in a record as in print: neither counts.
    if (a) return !!wvTitleBefore(a.before, a.printed) || /^(?:notice|part)$/.test(wvTitleAfter(a.after, f.title)) || wvTitleDiffers(a.printed, f.title) === "sign";
    return f.how === "approx" && otherWord(raw, f.title);
}

/** Why the reference `raw` is another work than the item `f`; "" when nothing says so.
 *  "doi": it prints another DOI. Not with the item's own title standing alone (one paper printed in two journals), nor with
 *  the title and the place both there (a DOI printed wrong).
 *  "title": another title is printed; not where the item's volume and first page are.
 *  "place": found by its volume, first page and name, where another title is printed, in another journal. */
export function wvRefOtherWork(raw: string, f: WvFoundItem): "" | "doi" | "title" | "place" {
    if (!f.book && otherDoi(f) && !(f.around && (f.placed || alone(f.around)))) return "doi";
    if (!f.placed && titleSays(raw, f)) return "title";
    if (f.how === "volpage" && f.journals.length && !f.around && !f.journals.some((j) => wvJournalNamed(raw, j) || namedAtEnd(raw, j)) && otherTitle(raw, f.title)) return "place";
    return "";
}
