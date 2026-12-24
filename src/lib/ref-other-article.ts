// Another article's reference list inside a paper's PDF (chpdf140, 2026-12-22). Chinese journals fill a page:
// a paper's list stops at the foot of its last page but one, "(下转第47页)" (goes on on p. 47), and the page it
// goes on on also holds the end of another article, with that article's own list. Both readers -- the panel's
// (lib/ref-list.ts) and the full text's (lib/ref-citedby.ts) -- took the second list for the paper's: Cited by
// would say the paper cites works it does not.
//
// The paper's own list is known by its place and its numbers: it comes first, the other starts again at [1]
// after it, on the document's last page. Pure: labels in, places out.

/** A numbered entry as this file sees it: its number, the page it starts on, its place in the caller's order. */
export interface WvOaLabel { n: number; page: number; at: number }
/** A note that a text goes on on another page (`to`) or comes from one (`from`), at its place. */
export interface WvOaNote { kind: "to" | "from"; at: number; end: number }
/** The other article's entries: the labels [from, to) of the ones given; the paper's own list goes on at `to`
 *  when there are labels left. `sure`: a note or the numbers say so; else only the place does. */
export interface WvOaFound { from: number; to: number; sure: boolean }

/** A list this short is not told from a stray label. */
const LIST_MIN = 3;
/** The notes, simplified and traditional: "(下转第47页)", "(上接第 43 頁)", spaced letters too. */
const NOTE = /[（(]\s*(下\s*[转轉]|上\s*接)\s*第?\s*[A-Z]?\d{1,5}\s*[页頁]\s*[)）]/gu;
/** Words between two lists that make the second one the paper's own supplement. */
const SUPPLEMENT = /supplement|supporting\s+information|appendi(?:x|ces)|附\s*[录錄]|[补補]\s*充/iu;

/** The notes of `text`, in order. */
export function wvOaNotes(text: string): WvOaNote[] {
    return Array.from(text.matchAll(NOTE), (m): WvOaNote => ({ kind: m[1][0] === "下" ? "to" : "from", at: m.index!, end: m.index! + m[0].length }));
}

/** Is `text` such a note and nothing else? */
export function wvOaIsNote(text: string): boolean {
    const t = String(text || "").trim();
    const ns = t ? wvOaNotes(t) : [];
    return ns.length > 0 && !t.replace(NOTE, "").trim();
}

/** `text` up to its first "goes on on p. N" note (what follows is the page's furniture and the next text). */
export function wvOaBeforeNote(text: string): string {
    const n = wvOaNotes(text).find((x) => x.kind === "to");
    return n ? text.slice(0, n.at).trimEnd() : text;
}

/** Is `text` mostly Chinese (Han letters against all letters)? */
export function wvOaIsHan(text: string): boolean {
    const letters = (text.match(/\p{L}/gu) || []).length;
    return letters > 0 && (text.match(/\p{Script=Han}/gu) || []).length > 0.3 * letters;
}

/** The years an entry prints, and its volume with its issue and its pages ("37(4)", "117-127"). */
const YEAR = /(?<!\d)(?:18|19|20)\d\d(?!\d)/g;
const PLACE = /(?<![\d.])\d{1,4}\s*[(（]\s*\d{1,3}\s*[)）]|(?<![\d.])\d{1,6}\s*[-–—−~～]\s*\d{1,6}(?!\d)/g;

/** Is the list `b` the list `a` printed once more, in another language (the references in Chinese, then "References" in
 *  English)? By its numbers alone: the same entry number, a year and a volume or pages in common, for 4 of 5 of the
 *  entries that print both, and 3 at least. Another article's list shares a year at one number now and then, never the
 *  pages too (hanrev141, 2026-12-23). */
export function wvOaRepeats(a: ReadonlyArray<{ n: number; text: string }>, b: ReadonlyArray<{ n: number; text: string }>): boolean {
    const of = (t: string) => ({
        years: Array.from(t.match(YEAR) || []) as string[],
        places: (t.match(PLACE) || []).map((x) => x.replace(/\s/g, "").replace(/[–—−~～]/g, "-").replace("（", "(").replace("）", ")")),
    });
    const first = new Map(a.map((e) => [e.n, of(e.text)]));
    let both = 0, same = 0;
    for (const e of b) {
        const x = first.get(e.n), y = of(e.text);
        if (!x || !x.years.length || !x.places.length || !y.years.length || !y.places.length) continue;
        both++;
        if (x.years.some((v) => y.years.includes(v)) && x.places.some((v) => y.places.includes(v))) same++;
    }
    return same >= LIST_MIN && same >= 0.8 * both;
}

/** The other article's list among `labels` (in reading order), or null.
 *  - Sure: after the paper's list 1 ... k a second list starts again at 1, and then the numbers go on at k + 1
 *    -- or a "goes on" note stands between the two lists, or a "comes from" note after the second.
 *  - Not sure: two lists and nothing more, the second starting on the document's last page (`lastPage`), at
 *    most a page after the first, in a paper that is mostly Chinese (`han`), no supplement named between
 *    (`between`). A Latin paper with two lists and no such sign keeps both: its second one is its own
 *    (methods, supplement). Nor a list that repeats the first one (wvOaRepeats, by `entry`'s text of a label). */
export function wvOaFind(labels: ReadonlyArray<WvOaLabel>, notes: ReadonlyArray<WvOaNote>, ctx: { lastPage: number; han: boolean; between(a: number, b: number): string; entry?(k: number): string }): WvOaFound | null {
    const first = labels.findIndex((l) => l.n === 1);
    if (first < 0) return null;
    // The paper's list: up to the label that starts again at 1.
    let last = labels[first].n, end = first;
    let b = -1;
    for (let i = first + 1; i < labels.length; i++) {
        const n = labels[i].n;
        if (n === 1) { b = i; break; }
        if (n > last) { last = n; end = i; }
    }
    if (b < 0 || last < LIST_MIN) return null;
    // The other list: 1, 2, 3 ... to where the numbers fall back, or a "comes from" note.
    let c = labels.length, top = 1, count = 1;
    const back = notes.find((x) => x.kind === "from" && x.at > labels[b].at);
    for (let i = b + 1; i < labels.length; i++) {
        const n = labels[i].n;
        if (n === 1) return null;
        // Back in the paper's list: after the note, at a smaller number, or at the paper's next one out of turn
        // (1 ... 6, then the other's 1 ... 5, then 7).
        if ((back && labels[i].at >= back.at) || n <= top || (n === last + 1 && n !== top + 1)) { c = i; break; }
        top = n; count++;
    }
    if (count < LIST_MIN) return null;
    const goesOn = c < labels.length && labels[c].n === last + 1;
    const noted = !!back || notes.some((x) => x.kind === "to" && x.at > labels[end].at && x.at < labels[b].at);
    if (goesOn || (noted && (c === labels.length || labels[c].n > last))) return { from: b, to: c, sure: true };
    if (c < labels.length || !ctx.han) return null;
    if (labels[first].page <= 0 || labels[b].page !== ctx.lastPage || labels[b].page - labels[end].page > 1) return null;
    if (SUPPLEMENT.test(ctx.between(labels[end].at, labels[b].at))) return null;
    const texts = (from: number, to: number) => labels.slice(from, to).map((l, i) => ({ n: l.n, text: ctx.entry ? ctx.entry(from + i) : "" }));
    if (wvOaRepeats(texts(first, end + 1), texts(b, c))) return null;
    return { from: b, to: c, sure: false };
}
