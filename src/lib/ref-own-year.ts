// A number that looks like a year and is none, in an entry cut at its semicolons into the works it holds (lib/ref-list.ts moreWorks):
// it passed for the next work's own year, and one work was two rows (refsemi373, 2026-12-31: seven entries of four papers).

/** A page range after its volume ("; 11; 1991-2004", "28(7), 985–2004"); a standard with its year ("ISO 1234-5:2001");
 *  a report's number ("AAAA 2005-1042", "AAAA Paper 2005-1042"); an ISBN or an ISSN. */
const NO_YEAR = [
    /(?<=[\d)]\s?[;,:]\s?(?:pp?\.\s?)?)\d{1,5}\s?[-‐-–]\s?\d{1,5}(?!\d)/g,
    /(?<!\p{L})\p{Lu}{2,}[\p{Lu}/ -]{0,20}\s\d{2,6}(?:-\d{1,3}){0,3}:(?:1[6-9]|20)\d\d(?!\d)/gu,
    /(?<!\p{L})\p{Lu}{2,}(?:\s(?:Paper|Report|No\.?|TM|TP|CR))?[\s-](?:1[6-9]|20)\d\d-\d{2,6}(?!\d)/gu,
    /(?<!\p{L})ISBN(?:-1[03])?:?\s?\d(?:[\s‐-–-]?\d){8,11}(?:[\s‐-–-]?[\dXx])?(?!\d)|(?<!\p{L})ISSN:?\s?\d{4}[‐-–-]\d{3}[\dXx]/gu,
];

/** `t` with the digits of these as zeros: every place in it stays where it was. */
export function wvRefOwnYears(t: string): string {
    if (!/(?:1[6-9]|20)\d\d/.test(t)) return t;
    let u = t;
    for (const rx of NO_YEAR) u = u.replace(rx, (m) => m.replace(/\d/g, "0"));
    return u;
}
