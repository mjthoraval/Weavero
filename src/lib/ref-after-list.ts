// What stands after a reference list and is none of it: the appendices (a thesis, MJT 2026-12-27: the numbered lines of a program
// and its author's own publications, read as references). For both readings of a list, from Zotero's structure (lib/ref-list.ts) and
// from the full text (lib/ref-citedby.ts). A reference lost is worse than a line too many: a line that may be a reference's
// ("... poems of the" | "Appendix Vergiliana" | "and their readers.") ends nothing.
import type { WvSteps } from "./steps";

/** The word, in the six languages, a letter's case aside. */
const WORD = "appendi(?:x|ces|ce|ci)|annex(?:e|es)?|anhang|anhänge|ap[éeê]ndices?|anexos?|allegat[oi]";
/** A heading that starts with it: "Appendices", "Appendix A Numerical Simulations", "A Appendix", "7 Anhang: ...", "Annexe 1 : ...";
 *  no longer word ("Annexation"), no name ("Appendix, B."). */
const HEAD = new RegExp("^\\s*(?:(?:\\d{1,2}|[A-Z])(?:\\.\\d{1,2})*[.)]?\\s+)?(?:(?:" + WORD + ")(?![a-zà-ÿ])|附\\s?[录錄])(?!\\s*[,;(])", "iu");
/** A line of a page's text: the word alone, or with its letter or number and maybe a title; or a title after a colon or a dash. */
const LINE = new RegExp("^(?:(?:\\d{1,2}|[A-Z])[.)]?\\s+(?=\\S+$))?(?:(?:" + WORD + ")(?![a-zà-ÿ])|附\\s?[录錄])(?:\\s*(?:[A-Z]|[IVX]{1,4}|\\d{1,2})(?![a-zà-ÿ\\d]))?(?:\\s*[.:–—-])?(?:\\s*$|\\s+(?=\\S))", "iu");
const MARKED = /(?:\s|[录錄])(?:[A-Z]|[IVX]{1,4}|\d{1,2})\s*[.:–—-]?\s*$|[:–—-]\s*$/u;
/** Such a heading has at most this many characters: a sentence that starts so is longer. */
const HEAD_MAX = 90;

/** Is `text`, a heading, one that opens the appendices? */
export function wvRefAppendixHead(text: string): boolean {
    return text.length <= HEAD_MAX && HEAD.test(text.normalize("NFC"));
}

/** `line` without the page's number on either side, and with its accents on their letters. */
const noPage = (line: string): string => line.slice(0, 300).normalize("NFC").trim().replace(/^\d{1,4}\s+(?=\S{3})/, "").replace(/(\s\S.*\D)\s(?!(?:1[6-9]|20)\d\d$)\d{1,4}$/u, "$1").trim();
/** Is `line` of a page's text such a heading, or a page's running head that names one ("158 Appendix B. Publications")? */
export function wvRefAppendixLine(line: string): boolean {
    if (line.length > HEAD_MAX) return false;
    const t = noPage(line), m = LINE.exec(t);
    if (!m || !/^(?:\p{Lu}|\p{Lo}|\d)/u.test(t)) return false;
    const title = t.slice(m[0].length);
    if (!title) return true;
    // A title: after a letter, a number, a colon; one piece, with no year.
    return (MARKED.test(m[0]) || t.startsWith("附")) && /^[\p{Lu}\p{Lo}]/u.test(title) && !/[.,;!?]/.test(title) && !/\b(?:1[6-9]|20)\d\d\b/.test(title);
}
/** Which appendix it names: "appendix b" ("appendix" for one with no letter). */
export function wvRefAppendixName(line: string): string {
    const m = LINE.exec(noPage(line));
    return m ? m[0].replace(/[\s.:–—-]+/g, " ").trim().toLowerCase() : "";
}

/** Where the word may be, for a look at its line alone. */
const NEAR = /appendi|annex|anhang|anhänge|anhänge|ap(?:[éeê]|é|ê)ndice|anexo|allegat|附/giu;
/** The characters looked at between two steps. */
const STEP_CHARS = 60000;
/** A running head is met again within so many characters; a list's number too. */
const PAGE_CHARS = 6000, LABEL_CHARS = 12000;
/** A number at a line's start: "[12]", "(12) ", "12. ", "12 A. Name", "12A. Name". */
const LABEL = /(?:^|[\n\f])[ \t]{0,8}(?:\[\s?(\d{1,4})\s?\]|\((\d{1,4})\)\s|(\d{1,4})[.)]\s|(\d{1,3})\s?(?=\p{Lu}))/gu;
/** A reference's first words: its first author's name ("Alder, A.", "Alder A, ", "de Gand, G.", "ALDER, Anna", "A. Alder", "———."),
 *  or a few names with the year right after ("Dorn Survey Office (2001). ..."); a Chinese or Japanese name and a stop. */
const NAME = "(?:\\p{Ll}[\\p{Ll}'’]{0,3}\\s){0,2}\\p{Lu}[\\p{L}\\p{M}'’-]+";
const NAMED = new RegExp("^(?:[—–_-]{2,}|" + NAME + "(?:\\s" + NAME + "){0,2}(?:,\\s?\\p{Lu}|\\s\\p{Lu}{1,3}(?![\\p{L}\\d]))|(?:\\p{Lu}\\p{M}*[.-]{1,2}\\s?){1,4}" + NAME + "|\\p{Script=Han}{2,4}\\s?[.,，、:：])", "u");
const DATED = /^(?=\p{Lu})(?:(?:\p{Lu}[\p{L}\p{M}'’.-]*|&|\p{Ll}{1,4})[,;]?\s){1,16}\(?(?:1[6-9]|20)\d\d[a-z]?\)?[.,:]?\s+["“«]?\p{Lu}/u;
const NO_NAME = /^(?:tab(?:le|elle|la)?|fig(?:ure|ura)?|eqs?|equations?|section|chapter|step|algorithm|note)\b|^(?:abb(?:ildung)?|cuadro|tableau)\.?\s?\p{Lu}?\.?\d/iu;
const YEAR = /(?:^|\D)(?:1[6-9]|20)\d\d(?!\d)/;
/** The first characters of `t`, a number before it aside. */
const startOf = (t: string): string => t.slice(0, 320).normalize("NFC").replace(/\s+/g, " ").replace(/^\s?(?:[[〔【]\s?\d{1,4}\s?[\]〕】]|\(\d{1,4}\)|\d{1,4}(?:[.)]|(?=\s?\p{Lu}|\s\p{Ll}{1,4}\s)))\s?/u, "").trim();
/** Does `t` start as a reference does, a year near? A label before it aside. */
export function wvRefLooksCited(t: string): boolean {
    const u = startOf(t);
    return YEAR.test(u) && !NO_NAME.test(u) && (NAMED.test(u) || DATED.test(u));
}
/** A piece of a list or of what follows it: its text from its start, and its end (a page's line may be one, the other or both). */
export interface WvStylePiece { t: string; end: string }
const TOKEN = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*|\d+|[^\s\p{L}\p{M}\d]/gu;
/** A word's kind: a name, capitals, an initial, letters with no case, a short small word as it is, another small word. */
const kindOf = (w: string): string => /^\d/.test(w) ? "9" : !/^\p{L}/u.test(w) ? w : /^\p{Lu}\p{M}*$/u.test(w) ? "I" : /^\p{Lu}+$/u.test(w) ? "C" : /^\p{Lu}/u.test(w) ? "W" : !/^\p{Ll}/u.test(w) ? "L" : /^\p{Ll}{1,3}$/u.test(w) ? w : "w";
/** The ways a piece is written, its words aside: its first three signs and kinds of words (several names in a row are one), a key
 *  in brackets, a title first (in quotes, or a small word after its first), a year in brackets and a stop, a year at its end. Words alone tell nothing. */
function stylesOf(p: WvStylePiece): string[] {
    const out: string[] = [], u = startOf(p.t), kinds: string[] = [];
    if (/[,;:]\s?(?:\d{1,2}\s)?(?:\p{L}{3,12}\.?\s)?\(?(?:1[6-9]|20)\d\d[a-z]?\)?\.?$/u.test(p.end.slice(-30)) && !NO_NAME.test(startOf(p.end))) out.push("year last");
    if (!u || NO_NAME.test(u)) return out;
    for (const m of u.matchAll(TOKEN)) {
        const k = kindOf(m[0]);
        if (k === "W" && kinds[kinds.length - 1] === "W") continue;
        if (kinds.push(k) === 3) break;
    }
    const first = kinds.join(" "), dated = YEAR.test(u);
    if (dated && /^\[\s?\p{L}[^\]]{0,14}\]/u.test(u)) out.push("key");
    if (dated && /^["“”„«‘]/.test(u)) out.push("quote");
    if (dated && kinds[0] === "W" && /^(?!(?:and|und|et|y|e|og|och|en|i)$)\p{Ll}+$/u.test(kinds[1] || "")) out.push("title");
    if (kinds.length === 3 && (/^[WC] , I$/.test(first) || (dated && (kinds.some((k) => !/^\p{L}/u.test(k)) || /^W (?:et al|\p{Ll}{1,3} W)$/u.test(first))))) out.push(first);
    if (kinds[0] !== "w" && /^[^\n]{2,200}?\((?:1[6-9]|20)\d\d[a-z]?\)[.:]/.test(u)) out.push("year in brackets");
    return out;
}
/** Is one of `next` written as two or more of the list's own pieces `before` are? For the styles wvRefLooksCited does not know. */
export function wvRefSameStyle(before: WvStylePiece[], next: WvStylePiece[]): boolean {
    const seen = new Map<string, number>();
    for (const p of before) for (const s of stylesOf(p)) seen.set(s, (seen.get(s) || 0) + 1);
    return next.some((p) => stylesOf(p).some((s) => seen.get(s)! > 1));
}
/** So many lines before an appendix's name are looked at. */
const LINES_MAX = 60;
/** The lines of `x`, a page's text (its `last` ones): a piece starts at one that follows an end. */
function piecesOf(x: string, last = false): WvStylePiece[] {
    const lines = x.split(/[\n\f]/).map((l) => l.trim()).filter(Boolean);
    if (last && lines.length > LINES_MAX) lines.splice(0, lines.length - LINES_MAX);
    return lines.map((l, k) => ({ t: !k || /[.\d)\]]$/.test(lines[k - 1]) ? lines.slice(k, k + 6).join(" ") : "", end: l }));
}
/** The characters of a list looked at for its style. */
const STYLE_CHARS = 8000;
/** Is one of the first lines after `end` a reference's start? The first may be the rest of an entry the appendix's name stands in. */
function citedNext(t: string, end: number, b: number): boolean {
    const next = t.slice(end, Math.min(b, end + 1500));
    return [...next.matchAll(/(?:^|[\n\f])[ \t]*(?=\S)/gu)].slice(0, NEXT_LINES).some((m) => wvRefLooksCited(next.slice(m.index! + m[0].length)));
}
const NEXT_LINES = 12;
/** A heading over a list of the author's own publications. */
const OWN_WORKS_HEAD = /^\s*(?:(?:\d{1,2}|[A-Z])[.)]?\s+)?(?:(?:list\s+of\s+|my\s+|own\s+|author[’']s\s+)?publications(?:\s+(?:and|&)\s+(?:conferences?|presentations?|communications?|talks))?(?:\s+(?:by|of)\s+the\s+author)?|liste?\s+des?\s+publications|publications\s+de\s+l[’']auteure?|(?:eigene\s+)?(?:veröffentlichungen|publikationen)|(?:eigene\s+)?(?:veröffentlichungs|publikations)(?:liste|verzeichnis)|(?:lista\s+de\s+)?publicaciones|(?:elenco\s+delle\s+)?pubblicazioni|(?:个人|作者)?(?:发表|發表)(?:的)?(?:论文|論文)(?:列表|目录)?)\s*[.:]?\s*$/iu;
/** Does the appendix `line` opens hold the author's own works: its title says so, or one of the first lines under it? */
function ownWorks(t: string, line: string, end: number, b: number): boolean {
    const u = noPage(line), m = LINE.exec(u);
    return (!!m && OWN_WORKS_HEAD.test(u.slice(m[0].length))) || t.slice(end, Math.min(b, end + 300)).split(/[\n\f]/).filter((l) => l.trim()).slice(0, 3).some((l) => OWN_WORKS_HEAD.test(l.normalize("NFC")));
}
/** Does the list before `at` go on after `end`: its numbers, a few lost at most? */
function goesOn(t: string, a: number, at: number, end: number, b: number): boolean {
    const old = t.slice(Math.max(a, at - LABEL_CHARS), at), next = t.slice(end, Math.min(b, end + LABEL_CHARS));
    const read = (x: string) => [...x.matchAll(LABEL)].map((m) => { const form = [1, 2, 3, 4].find((k) => m[k])!; return { form, n: Number(m[form]), at: m.index! }; });
    const before = read(old), after = read(next);
    for (const form of [1, 2, 3, 4]) {
        const same = before.filter((l) => l.form === form), last = same[same.length - 1], prev = same[same.length - 2];
        if (!last) continue;
        if (form === 1 && new RegExp("\\[\\s?" + (last.n + 1) + "\\s?\\]").test(next)) return true;
        // A bare number is an entry's when the one before it is near: the pages have numbers too.
        if (after.some((l) => l.form === form && l.n > last.n && l.n <= last.n + LOST_MAX) && (form < 4 || (prev && prev.n === last.n - 1 && last.at - prev.at < 1500))) return true;
    }
    return false;
}
/** So many numbers of a list may be lost at a page's end. */
const LOST_MAX = 5;
/** So many lines are looked at in one text: a text with more names its appendices in every line. */
const TRIED_MAX = 200;
const YEARS = /\b(?:1[6-9]|20)\d\d\b[^]*?\b(?:1[6-9]|20)\d\d\b/;
/** The nearest line with a word on it, from `at` back or on: at most a page's empty lines are passed. */
function lineBeside(t: string, at: number, on: boolean): string {
    const s = on ? t.slice(at, at + 1000).trimStart() : t.slice(Math.max(0, at - 1000), at).trimEnd();
    return (on ? s.slice(0, 200).split(/[\n\f]/)[0] : s.slice(-200).split(/[\n\f]/).pop() || "").trim();
}
/** Where the appendices start in t[a, b), a page's text, after an entry or two of its list; -1 for none. The line before must end
 *  an entry, the one after not go on in lower case; not the head of the appendix the list itself stands in. */
export function* wvRefAppendixAt(t: string, a: number, b: number, count = { tried: 0 }): WvSteps<number> {
    let looked = -1;
    for (let from = a; from < b; from += STEP_CHARS) {
        for (const m of t.slice(from, Math.min(b, from + STEP_CHARS)).matchAll(NEAR)) {
            const k = from + m.index!, near = t.slice(Math.max(0, k - 14), k), start = k - near.length + Math.max(near.lastIndexOf("\n"), near.lastIndexOf("\f")) + 1;
            if (start < a || start === looked || k - start > 12) continue;
            looked = start;
            const rest = /[\n\f]/.exec(t.slice(k, k + 200)), end = Math.min(b, rest ? k + rest.index : k + 200), line = t.slice(start, end);
            if (!wvRefAppendixLine(line)) continue;
            if (++count.tried > TRIED_MAX) return -1;
            if (count.tried % 5 === 0) yield;
            const before = lineBeside(t, start, false), after = lineBeside(t, end, true);
            if (!/(?:[.\d)\]»”"’]|(?:https?:|www\.|doi)\S*)$/u.test(before) || /^\p{Ll}/u.test(after)) continue;
            if (!YEARS.test(t.slice(a, Math.min(start, a + 8000))) || goesOn(t, a, start, end, b) || (!ownWorks(t, line, end, b)
                && (citedNext(t, end, b) || wvRefSameStyle(piecesOf(t.slice(Math.max(a, start - STYLE_CHARS), start), true), piecesOf(t.slice(end, Math.min(b, end + 1500))).slice(0, NEXT_LINES))))) continue;
            const name = wvRefAppendixName(line);
            if (t.slice(Math.max(0, a - PAGE_CHARS), a).split(/[\n\f]/).some((l) => l.length <= HEAD_MAX && wvRefAppendixLine(l) && wvRefAppendixName(l) === name)) continue;
            return start;
        }
        yield;
    }
    return -1;
}
/** `regions` of a page's text, each ended where the appendices start inside it. A later references heading starts a region of
 *  its own. */
export function* wvRefCutAtAppendix(t: string, regions: Array<[number, number]>): WvSteps<Array<[number, number]>> {
    const out: Array<[number, number]> = [], count = { tried: 0 };
    for (const [a, b] of regions) {
        const at = yield* wvRefAppendixAt(t, a, b, count);
        out.push([a, at < 0 ? b : at]);
        yield;
    }
    return out;
}

/** What any reference has one of: a year (glued to a name too), an address, pages, an author with initials. */
const SIGN = /(?:1[6-9]|20)\d\d|https?:|www\.|\bdoi\b|\d\s?[-–‒]\s?\d|\p{Lu}[\p{L}'’-]+,?\s(?:\p{Lu}\.|\p{Lu}{1,3}(?![\p{L}]))|(?<!\p{L})\p{Lu}\.\s?\p{Lu}[\p{L}'’-]+/u;
const PROSE_MIN = 200;
/** Of running text's words, at most this share has a capital: names, titles and places have more. */
const PROSE_CAPITALS = 0.15;
/** Is `t`, a piece of a list by author and year, running text: long, none of these signs, three sentences of many words in small
 *  letters? What cannot be told (a text with no capitals, German's nouns) is kept. */
export function wvRefIsProse(t: string): boolean {
    if (t.length < PROSE_MIN || t.length > 2000 || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(t) || SIGN.test(t)) return false;
    const words = t.match(/\p{L}[\p{L}'’-]*/gu) || [], capitals = words.filter((w) => /^\p{Lu}/u.test(w)).length;
    if (words.length < 30 || !words.some((w) => /^\p{Ll}/u.test(w)) || capitals > PROSE_CAPITALS * words.length) return false;
    return t.split(/(?<=\p{Ll}[.!?])\s+(?=\p{Lu})/u).filter((x) => x.split(/\s+/).length >= 8).length >= 3;
}

/** A block of a document in reading order: its text, whether it is a heading, whether Zotero left it out of the text (a page's
 *  running head), whether it is a references heading. `lists`: a running head by Zotero that proved to be a list's heading. */
export interface WvAfterLine { t: string; at: number; head: boolean; side: boolean; title: boolean; lists?: boolean }

/** The head of the appendix a list stands in is met again within so many blocks. */
const HEAD_AGAIN = 60;
/** A heading over a list of works, one no reader of headings knows: "Supplementary References", "Works consulted". */
const LIST_WORD = /referen|r[ée]f[ée]ren|riferiment|bibliogra|literatur|\b(?:works?|sources?|fontes|fuentes|quellen|cited|citées?|consulted|consultées?|further\s+reading|читат|литератур)\b|参考|參考|文献|文獻/iu;
/** Does heading `t` say so, an appendix's name before it aside? */
const ownHead = (t: string): boolean => { const u = noPage(t), m = LINE.exec(u); return OWN_WORKS_HEAD.test(u) || (!!m && OWN_WORKS_HEAD.test(u.slice(m[0].length))); };
/** Is `t` the title of a page of the references, the page's number beside it: "792 Liste des ouvrages de référence", "REFERENCES 36"? */
export const wvRefPageTitle = (t: string): boolean => t.length <= 80 && noPage(t) !== t.normalize("NFC").trim() && LIST_WORD.test(noPage(t)) && /^(?:bibliogra|referen|r[ée]f[ée]ren|riferiment|literatur(?:verzeichnis)?$|list[ea]?\s|works\s+cited)/iu.test(noPage(t)) && !/[\d.,;:]/.test(noPage(t));
/** The words of a running head that may be a references list's heading: such a word in the plural or a bibliography, never only
 *  "works" or "source" ("Published works", "Source code", "Reference values"). */
const SIDE_WORD = /\br[eé]f[eé]ren(?:ces|zen|cias|ze)\b|\brefer[eê]ncias\b|riferimenti|bibliogra|literatur(?!e)|\b(?:cited|citées?|citad[ao]s|citat[ei]|zitierte)\b|литератур|参考|參考|文献|文獻/iu;
/** ... nor the author's own: "Bibliographie personnelle", "Own references". */
const SIDE_OWN = /\b(?:own|my|authors?|personal|personnelles?|auteure?|eigene|persönliche|personale?|propi[ao]s?|autore?s?)\b/iu;
/** A list starts so many blocks after its heading at most (the list, its first item, a page's number), and has so many entries. */
const RIGHT_UNDER = 3, LIST_MIN = 10;
const lettersOf = (t: string): string => t.replace(/[^\p{L}]+/gu, " ").trim().toLowerCase();
/** May running head `l` be a list's heading: no page's number ("REFERENCES 36" is the title of the page, wherever the list
 *  starts), no appendix's name, no sentence? */
function sideHead(l: WvAfterLine): boolean {
    const t = l.t.replace(/^\s*\d{1,2}\.\s+/, "");
    return t.length <= 60 && SIDE_WORD.test(t.normalize("NFC")) && !SIDE_OWN.test(t.normalize("NFC")) && /^[\p{Lu}\p{Lo}]/u.test(t) && !/[\d,;:]/.test(t) && !wvRefAppendixLine(l.t);
}
/** Do the entries `ts` start a list again: 1, 2, 3, or by the alphabet from one author to others? */
function startsAgain(ts: string[]): boolean {
    const n = ts.slice(0, 3).map((t) => { const m = /^\s*(?:\[\s?(\d{1,4})\s?\]|\((\d{1,4})\)|(\d{1,4})[.)](?=\s))/.exec(t); return m ? Number(m[1] || m[2] || m[3]) : 0; });
    if (n[0]) return n.every((x, k) => x === k + 1);
    const first = ts.map((t) => (/\p{L}/u.exec(t.normalize("NFD")) || [""])[0].toLowerCase()).filter(Boolean);
    return first.length >= LIST_MIN && new Set(first).size > 3 && first.filter((c, k) => !k || c >= first[k - 1]).length >= 0.9 * first.length;
}
/** The texts of the list items between two places that Zotero did not flag as references, from `order`, the blocks and their places. */
export const wvRefUnflagged = <N extends { type?: unknown; reference?: unknown }>(order: Iterable<[N, number]>, text: (n: N) => string) => (from: number, to: number): string[] =>
    [...order].filter(([n, at]) => n.type === "listitem" && !n.reference && at > from && at < to).map(([n]) => text(n));
/** Is `lines[k]`, a page's running head by Zotero, the heading of the references, after a part that starts at `from` (a thesis
 *  whose 86 references were lost after its author's publications, 2026-12-31)? A running head stands on every page, among the
 *  author's own works too: only one printed once since the last list's heading (`list`), with a list right under it, longer than
 *  the part's own, dated, that starts again and is not written as the part's works are. A document is read in several passes:
 *  what one has proved stays, for the part's entries are gone in the next. `places`: where each line's words stand; `items`: the
 *  part's list items that Zotero did not flag, works too. */
function headsList<E extends { at: number; text: string }>(lines: WvAfterLine[], k: number, places: Map<string, number[]>, es: E[], list: number, from: number, own: boolean, goesOn: (before: E[], after: E[], own: boolean) => boolean, items: (from: number, to: number) => string[]): boolean {
    const l = lines[k];
    if (l.lists) return true;
    if (!sideHead(l) || places.get(lettersOf(l.t))!.some((at) => at !== l.at && at >= list)) return false;
    const next = es.findIndex((e) => e.at > l.at);
    if (next < 1 || es[next].at - l.at > RIGHT_UNDER) return false;
    let b = k + 1;
    while (b < lines.length && lines[b].side) b++;
    const end = b < lines.length ? lines[b].at : Infinity, under: E[] = [];
    for (let i = next; i < es.length && es[i].at < end; i++) under.push(es[i]);
    let start = next;
    while (start > 0 && es[start - 1].at > from) start--;
    if (under.length < LIST_MIN || under.length <= next - start || under.filter((e) => YEAR.test(e.text)).length < 0.6 * under.length || !startsAgain(under.map((e) => e.text))) return false;
    // A part that goes on from the list before it is kept as it is.
    if (start < 1 || goesOn(es.slice(Math.max(0, start - 40), start), es.slice(start, start + 3), own)) return false;
    const piece = (t: string): WvStylePiece => ({ t, end: t.trimEnd() }), part = es.slice(start, next).map((e) => e.text).concat(items(from, l.at)).map(piece);
    // One work of the part written so is enough.
    return !wvRefSameStyle(part.concat(part), under.slice(0, 3).map((e) => piece(e.text)));
}
/** `es` without what stands in the appendices after the list, or in a list of the author's own publications (a thesis: 145
 *  numbered lines of a program and the publications of its author, which Zotero flagged; a report: 62 of its institute's own):
 *  from such a heading, or a running head that says so, to the next references heading (one that Zotero took for a running head
 *  too: headsList; what stands under it is read up to the next appendix or own publications). Only after a references heading and
 *  three entries under it, and not at the head of the appendix the list stands in. A list that goes on after it (`goesOn`, its entries before and after) is one list. */
export function wvRefBeforeAppendix<E extends { at: number; text: string }>(lines: WvAfterLine[], es: E[], goesOn: (before: E[], after: E[], own: boolean) => boolean, items: (from: number, to: number) => string[] = () => []): E[] {
    const gone: Array<{ from: number; to: number; own: boolean }> = [];
    let list = -1, from = -1, own = false, under = 0, held = false, last: { at: number; name: string } | null = null, within: { at: number; name: string } | null = null;
    // Made when a running head may be such a heading: few documents have one.
    let places: Map<string, number[]> | null = null;
    const placesOf = (): Map<string, number[]> => {
        if (places) return places;
        places = new Map();
        for (const l of lines) { const n = lettersOf(l.t), at = places.get(n); if (at) at.push(l.at); else places.set(n, [l.at]); }
        return places;
    };
    for (const [k, l] of lines.entries()) {
        if (!l.side && l.title) {
            if (from >= 0) gone.push({ from, to: l.at, own });
            list = l.at; from = -1; under = 0; within = last; held = false;
        } else if (l.side && from >= 0 && (l.lists || SIDE_WORD.test(l.t.normalize("NFC"))) && headsList(lines, k, placesOf(), es, list, from, own, goesOn, items)) {
            gone.push({ from, to: l.at, own });
            l.lists = held = true;
            from = -1;
        } else if (l.head && (from >= 0 || held) && LIST_WORD.test(l.t)) {
            if (from >= 0) gone.push({ from, to: l.at, own });
            from = -1; held = false;
        } else if (held && ((l.head ? wvRefAppendixHead(l.t) : wvRefAppendixLine(l.t) && !(last && wvRefAppendixName(l.t) === last.name)) || (l.head && ownHead(l.t)))) {
            // The part goes on there; not at its appendix's running head, printed again over the list.
            from = l.at; own = ownHead(l.t); held = false;
        } else if (from < 0 && list >= 0 && ((l.head ? wvRefAppendixHead(l.t) : wvRefAppendixLine(l.t)) && !(within && list - within.at < HEAD_AGAIN && wvRefAppendixName(l.t) === within.name)
            || (l.head && !under && OWN_WORKS_HEAD.test(l.t)))) {
            const start = list;
            if (es.filter((e) => e.at > start && e.at < l.at).length > 2) { from = l.at; own = ownHead(l.t); }
        } else if (from >= 0 && l.at - from <= 3 && ownHead(l.t)) {
            own = true;
        }
        // Under a heading of its own already, the list is in parts, or another chapter has begun.
        if (l.head && !l.title && from < 0) under++;
        if (l.head ? wvRefAppendixHead(l.t) : wvRefAppendixLine(l.t)) last = { at: l.at, name: wvRefAppendixName(l.t) };
    }
    if (from >= 0) gone.push({ from, to: Infinity, own });
    const drop = new Set<E>();
    for (const g of gone) {
        const k = es.findIndex((e) => e.at > g.from && e.at < g.to);
        if (k < 1 || goesOn(es.slice(Math.max(0, k - 40), k), es.slice(k, k + 3), g.own)) continue;
        for (const e of es) if (e.at > g.from && e.at < g.to) drop.add(e);
    }
    return drop.size ? es.filter((e) => !drop.has(e)) : es;
}
