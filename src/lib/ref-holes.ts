// The numbers a numbered reference list misses, 32 then 34: where the lost one's reference starts (refhole142,
// 2026-12-24). Of 805 numbered lists read, 60 missed numbers, and in 22 the next reference stood inside the row
// above, its number one the parser does not read. The proof is always the caller's (ref-list.ts, unglued): the
// numbers on both sides of the hole. Pure: text in, places out.
//
//  - The number itself, stuck to the author ("33M. V. Gale", "48.Hill, M."), starred ("*[49] Ebram IO") or
//    after a stray mark (".[34] B.T Nagel"): `exact`. Inside a text only after the end of a sentence and before
//    an author; at the start of a block of its own a capital or a web address is enough.
//  - What a scan's OCR left of it, at the start of a block only ("f14] W. C. Mack", "(j) OSTLER", "II. A.
//    Miller", "71. Corwin" for 21, "s Lumber, J. L"): not exact, the caller counts.

/** Initials, then a surname: "M. V. Gale", "H.-C. Chong", "B.T Nagel", "W . S. Smith", "J. de Vries". */
const INITIALS_FIRST = "\\p{Lu}\\s?\\.(?:\\s?-?\\s?\\p{Lu}(?:\\s?\\.|(?=\\s)))*\\s?(?:(?:van|von|de|der|den|del|di|du|la|le)\\s){0,2}(?:O['’]|Mc|Mac)?\\p{Lu}[\\p{L}'’-]+";
/** A surname, then initials: "Hill, M.", "Ebram IO,", "De Vries, J.", "NIEMAND L ". */
const SURNAME_FIRST = "(?:(?:van|von|de|der|den|del|di|du|la|le)\\s){0,2}\\p{Lu}[\\p{L}'’-]+(?:[ -]\\p{Lu}[\\p{Ll}'’-]+)?,?\\s?(?:\\p{Lu}\\s?\\.|\\p{Lu}{1,3}(?=[\\s,.:]))";
/** A surname, a given name written out and an initial: "Carver, John C.". */
const GIVEN_NAME = "\\p{Lu}[\\p{Ll}'’-]+,\\s\\p{Lu}\\p{Ll}+\\s\\p{Lu}\\.";
/** A surname and its year, a short form: "Bertram [1806]". */
const SURNAME_YEAR = "\\p{Lu}[\\p{Ll}'’-]{2,}\\s[\\[(](?:1[6-9]|20)\\d\\d";
const AUTHOR = "(?:" + INITIALS_FIRST + "|" + SURNAME_FIRST + "|" + GIVEN_NAME + "|" + SURNAME_YEAR + ")";
const AUTHOR_START = new RegExp("^" + AUTHOR, "u");
/** An author in capitals, as a scan's OCR leaves one: "OSTLERL,. and SANDERS". */
const CAPITALS_START = /^\p{Lu}{4,}[.,]/u;

const YEAR = /(?<!\d)(1[6-9]\d\d|20\d\d)(?!\d)/;

/** Where a lost reference starts: `at` in the text (its number's first character, a star before it left with the
 *  text before), `rest` where its own words start; `exact`: the number itself is printed there. */
export interface WvHoleMark { at: number; rest: number; exact: boolean }

/** What a number after it counts, no reference: "p. 5", "Vol. 5", "see Ref. 5". */
const COUNTED = /(?<!\p{L})(?:pp?|vols?|nos?|nr|n|refs?|figs?|eqs?|chap|ch|secs?|pt|ser|bd|bk|art)\.\s*[[(]?$/iu;

/** `m` as a list prints it, and what may follow it: never another digit, nor "3D", "2nd". */
const printed = (m: number) => "(?:\\[\\s?" + m + "\\s?\\]|\\(\\s?" + m + "\\s?\\)|" + m + "(?:[.)](?!\\d)|(?!\\d|[.,:;)\\]-]|(?:st|nd|rd|th|D)\\b)))\\s*";

/** Does the block `text` start the reference numbered `m`? */
export function wvHoleAtStart(text: string, m: number): WvHoleMark | null {
    const t = text.match(new RegExp("^[\\s*.,'’`•]{0,4}" + printed(m), "u"));
    if (t) {
        const body = text.slice(t[0].length);
        const spaced = /[\s.\])]$/.test(t[0]);
        if (/^https?:\/\//i.test(body) || (YEAR.test(body) && (AUTHOR_START.test(body) || (spaced && /^["“'‘]?\p{Lu}[\p{L}'’-]+[\s,]/u.test(body))))) return { at: 0, rest: t[0].length, exact: true };
        return null;
    }
    // OCR's reading of it: three letters and digits at most, a digit, a bracket, a small letter or I and l among them.
    const o = text.match(/^[\s.,'’`]{0,3}(?:[[({\]]\s?(?:[\p{L}\d|]\s?\.?\s?){1,4}[\])}]|(?:[\p{Ll}\d|]\s?){1,3}[\])}.]?(?:\s?\.)?|[Il|1](?:\s?[Il|1]){0,2}\s?[.)]|\])\s*/u);
    if (!o || !o[0].trim()) return null;
    const body = text.slice(o[0].length);
    if (!(AUTHOR_START.test(body) || CAPITALS_START.test(body)) || !YEAR.test(body)) return null;
    return { at: 0, rest: o[0].length, exact: false };
}

/** The reference numbered `m` inside `text`, which starts with the reference before it: after that one's end (a year
 *  in it, a full stop or a bracket last), before an author; a year after it, or square brackets around it. */
export function wvHoleInside(text: string, m: number): WvHoleMark | null {
    const rx = new RegExp("(?<=[.)\\]](?:\\s?[\"'’”]){0,2}\\s)\\*{0,2}\\s?(" + printed(m) + ")(?=" + AUTHOR + ")", "gu");
    for (const h of text.matchAll(rx)) {
        const at = h.index! + h[0].indexOf(h[1]);
        if (at < 20 || !YEAR.test(text.slice(0, at)) || COUNTED.test(text.slice(0, at))) continue;
        const rest = h.index! + h[0].length;
        if (!h[1].startsWith("[") && !YEAR.test(text.slice(rest))) continue;
        return { at, rest, exact: true };
    }
    return null;
}

/** Does `text` start with an author, as a reference does? */
export function wvHoleIsAuthor(text: string): boolean {
    return AUTHOR_START.test(text);
}

/** How many characters the number `m` takes at the start of a row, its marks with it ("14 * . Blank", "17.) Chapel",
 *  "[34) Darrow", "[16J Bart", "5 [G. H. Lowes]"); 0 when the row does not print it. */
export function wvHoleRowPrints(text: string, m: number): number {
    const t = text.match(new RegExp("^[\\s[({]{0,2}" + m + "(?![\\p{L}\\d]|[.,:-]\\d)[\\s\\])}.*•]*|^[[(]" + m + "J\\s+", "u"));
    return t && t[0].length < text.length ? t[0].length : 0;
}

/** The same for a row the caller knows is the one numbered `m`: also what OCR left of the number, or 0 when the row
 *  starts with its author and has a year; null when the row starts as no reference does. */
export function wvHoleRowRest(text: string, m: number): number | null {
    const n = wvHoleRowPrints(text, m);
    if (n) return n;
    const o = wvHoleAtStart(text, m);
    if (o) return o.rest;
    return AUTHOR_START.test(text) && YEAR.test(text) ? 0 : null;
}
