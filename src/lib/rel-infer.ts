// Typed relations, phase 0: the INFERENCE of "Part of" between a chapter and its
// book (layer 0; plan: the private work/typed-relations-plan-phase01-2026-12-08.md
// §5.2; MJT's Q3, 2026-12-08: an inferred Part of is shown at once with a faint
// mark, Confirm / Reject in the row's menu, a rejection stored). Pure: plain
// descriptions of items in, a verdict out; no Zotero (test/unit/rel-infer.unit.ts).
//
// The rule: a PART (bookSection, conferencePaper, encyclopediaArticle,
// dictionaryEntry) that Zotero's Related joins to a WHOLE (book) is "Part of" it
// when its container title (the base field publicationTitle: bookTitle,
// proceedingsTitle, encyclopediaTitle, dictionaryTitle) matches the book's title,
// or their ISBNs match. Guards against a wrong guess (plan §5.2 G1-G8):
//   G1 a Related link is required (titles such as "Proceedings of ..." repeat);
//   G2 types fixed, direction from the types, never both ways;
//   G3 the title compared after normalising only (no fuzzy match);
//   G4 both have ISBNs and none in common -> none (another edition);
//   G5 both have a volume and they differ -> none;
//   G6 both have an edition and they differ -> none;
//   G7 a part matching two or more books -> "ambiguous" (shown as plain Related);
//   G8 a rejected pair -> none; a trashed end -> none.

import { wvTrRoman, wvTrVolumeNumber } from "./rel-graph";

export const WV_TR_PART_TYPES: readonly string[] = ["bookSection", "conferencePaper", "encyclopediaArticle", "dictionaryEntry"];
export const WV_TR_WHOLE_TYPES: readonly string[] = ["book"];

/** An item as the inference reads it: Zotero's fields as strings. */
export interface WvTrInferItem {
    /** Zotero's item type name ("bookSection"). */
    type: string;
    title?: string;
    shortTitle?: string;
    /** The container title, read through the base field `publicationTitle`. */
    container?: string;
    /** Zotero's ISBN field (one or several ISBNs, with or without hyphens). */
    isbn?: string;
    volume?: string;
    edition?: string;
    /** In the trash. */
    deleted?: boolean;
}

/** A book the part may belong to, and what joins them. */
export interface WvTrInferCandidate {
    item: WvTrInferItem;
    /** Zotero's Related link joins the two items (either direction). */
    related: boolean;
    /** The store holds a rejection of "part of" for this pair. */
    rejected?: boolean;
}

export type WvTrInferResult = "partOf" | "none" | "ambiguous";

/** A title for comparison (G3): Unicode NFKC, lower case, white space collapsed,
 *  trailing punctuation removed. Nothing fuzzier. */
export function wvTrNormTitle(s: string | undefined): string {
    return String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim()
        .replace(/[\s.,;:!?…·\-‐‑‒–—]+$/u, "").trim();
}

/** The main title: the normalised text before the first colon ("Title: Subtitle"
 *  -> "title"), or "" when there is no subtitle. */
function mainTitle(s: string | undefined): string {
    const n = wvTrNormTitle(s);
    const i = n.indexOf(":");
    return i > 0 ? wvTrNormTitle(n.slice(0, i)) : "";
}

/** Whether a container title names the book (G3): equal to the book's title or
 *  short title; or one of the two is the other with a subtitle ("Title" in the
 *  chapter, "Title: Subtitle" on the book, or the reverse). Two different
 *  subtitles on one main title never match ("Proceedings of X: 2019" is not
 *  "Proceedings of X: 2020"). */
export function wvTrTitleMatch(container: string | undefined, book: WvTrInferItem): boolean {
    const c = wvTrNormTitle(container);
    if (!c) return false;
    const b = wvTrNormTitle(book.title), bs = wvTrNormTitle(book.shortTitle);
    const cm = mainTitle(container), bm = mainTitle(book.title);
    return (!!b && c === b) || (!!bs && c === bs) || (!!cm && cm === b) || (!!bm && c === bm);
}

function isbn10ok(s: string): boolean {
    let sum = 0;
    for (let i = 0; i < 10; i++) {
        const ch = s[i];
        const d = ch === "X" ? (i === 9 ? 10 : NaN) : Number(ch);
        if (isNaN(d)) return false;
        sum += (10 - i) * d;
    }
    return sum % 11 === 0;
}

function isbn13check(first12: string): number {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 ? 3 : 1);
    return (10 - (sum % 10)) % 10;
}

/** Every valid ISBN in a field, as ISBN-13 (an ISBN-10 converted), in order,
 *  each once; a value whose check digit is wrong is no ISBN. Hyphens join the
 *  parts of one ISBN; white space and punctuation separate ISBNs
 *  ("978-0-306-40615-7 978-1-4028-9462-6" is two). A field where that finds
 *  none is read once more with its spaces removed ("978 0 306 40615 7"). */
export function wvTrIsbns(raw: string | undefined): string[] {
    const s = String(raw || "").toUpperCase().replace(/([\dX])[‐‑‒–—-]+(?=[\dX])/g, "$1");
    const out = isbnTokens(s);
    return out.length ? out : isbnTokens(s.replace(/(\d)\s+(?=[\dX])/g, "$1"));
}

function isbnTokens(s: string): string[] {
    const out: string[] = [];
    for (const tok of s.split(/[^0-9X]+/)) {
        let v = "";
        if (/^\d{13}$/.test(tok) && /^97[89]/.test(tok) && isbn13check(tok.slice(0, 12)) === Number(tok[12])) v = tok;
        else if (/^\d{9}[\dX]$/.test(tok) && isbn10ok(tok)) {
            const f = "978" + tok.slice(0, 9);
            v = f + isbn13check(f);
        }
        if (v && !out.includes(v)) out.push(v);
    }
    return out;
}

const ORDINALS: Record<string, number> = {
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
    eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18,
    nineteenth: 19, twentieth: 20,
};

/** An edition as a comparable key: its number ("2nd ed." / "2e éd." / "Second
 *  edition" / "II" -> 2), else its normalised text; "" when empty. */
export function wvTrEditionKey(e: string | undefined): string {
    const s = wvTrNormTitle(e);
    if (!s) return "";
    const m = /\d+/.exec(s);
    if (m) return "n" + Number(m[0]);
    const w = s.split(/[\s.]+/)[0];
    if (ORDINALS[w]) return "n" + ORDINALS[w];
    const r = wvTrRoman(w);
    if (!isNaN(r)) return "n" + r;
    return "s" + s;
}

/** Whether two edition keys name two editions: two numbers, or two years, that differ. A number says nothing about a year
 *  ("1st ed. 2012", "2012 edition"), nor a text ("Revised edition") about either (rolling review of 2026-12-27). */
function otherEdition(a: string, b: string): boolean {
    const num = (k: string) => (k[0] === "n" ? Number(k.slice(1)) : NaN);
    const x = num(a), y = num(b);
    return !isNaN(x) && !isNaN(y) && x !== y && (x < 1000) === (y < 1000);
}

function volumeKey(v: string | undefined): string {
    const s = wvTrNormTitle(v);
    if (!s) return "";
    const n = wvTrVolumeNumber(s);
    return isNaN(n) ? "s" + s : "n" + n;
}

/** Whether `part` is part of `whole` by their fields alone (G2-G6): "isbn" or
 *  "title" for the evidence that joined them, null when they do not match. The
 *  Related link, the rejection and the trash are the caller's (G1, G7, G8:
 *  wvTrInferPart). */
export function wvTrInferMatch(part: WvTrInferItem, whole: WvTrInferItem): "isbn" | "title" | null {
    if (!WV_TR_PART_TYPES.includes(part.type) || !WV_TR_WHOLE_TYPES.includes(whole.type)) return null;
    const pv = volumeKey(part.volume), wv = volumeKey(whole.volume);
    if (pv && wv && pv !== wv) return null;
    if (otherEdition(wvTrEditionKey(part.edition), wvTrEditionKey(whole.edition))) return null;
    const pi = wvTrIsbns(part.isbn), wi = wvTrIsbns(whole.isbn);
    if (pi.length && wi.length) {
        if (pi.some((x) => wi.includes(x))) return "isbn";
        return null;
    }
    return wvTrTitleMatch(part.container, whole) ? "title" : null;
}

/** The verdict for a part among the items Related to it (plan §5.2): "partOf"
 *  with the index of its one whole, "ambiguous" when two or more books match
 *  (G7: never pick one silently), "none" otherwise. A candidate without a
 *  Related link (G1), rejected for this pair, or in the trash counts for
 *  nothing (G8); a part in the trash gets "none". `matches`: the indices of
 *  the candidates that matched. */
export function wvTrInferPart(part: WvTrInferItem, candidates: readonly WvTrInferCandidate[]): { result: WvTrInferResult; whole?: number; matches: number[]; by?: "isbn" | "title" } {
    if (part.deleted) return { result: "none", matches: [] };
    const matches: number[] = [];
    let by: "isbn" | "title" | undefined;
    candidates.forEach((c, i) => {
        if (!c.related || c.rejected || c.item.deleted) return;
        const m = wvTrInferMatch(part, c.item);
        if (m) { matches.push(i); by = m; }
    });
    if (matches.length === 1) return { result: "partOf", whole: matches[0], matches, by };
    if (matches.length > 1) return { result: "ambiguous", matches };
    return { result: "none", matches };
}
