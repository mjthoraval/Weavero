// The notes that only point to another note: "Ibid., p. 12.", "loc. cit.", "Ebenda", "Alder (1931), a. a. O., S. 40." They cite
// no work of their own; "a. a. O." names one, and stays when no other note does (lib/ref-list.ts, a paper's footnotes).

import type { WvSteps } from "./steps";

/** The words, in Latin and German. */
const BACK_POINTER = /\b(?:loc\.\s*cit|op\.\s*cit|ibid|idem|ebenda|ebd)\b/i;
/** "l. c." with a letter right after it ("l.c.p. 123", "l.c.S. 40"), with a small letter of its own; in capitals only before a number or a page: "L.C.Woods" is an
 *  author, whose reference went (rolling review 2026-12-28). */
const LC_GLUED = /\b(?:(?:[lL]\.\s*c|l\.\s*C)\.\b|L\.\s*C\.(?=\d|pp?\.\s*\d))/;
/** "l. c." before a space or a mark, which the `\b` after LC_GLUED's full stop never matched
 *  ("* Stokes, l.c. ante p. 123.", Lamb), and OCR's "L c." (Ann. IHP 1930, "(9) Voir L c. 7) b)
 *  p. 56-66.") -- since 2026-11-27, case-sensitive: never the initials "L. C." of an author ("L.
 *  C. Woods, Proc. Roy. Soc. A 229, 152 (1955)."). */
const LC_POINTER = /(?<![\p{L}.])(?:l\.\s?c|L\sc)\.(?!\p{L}|\s*\p{Lu}\.)/u;
/** German's "a. a. O.", in its own small letters: "Alder (1931), a. a. O., S. 40." The name and the year before it are
 *  the only trace of a work that no other note gives (SAID_NAME). */
const AAO_POINTER = /(?<![\p{L}.])a\.\s?a\.\s?O\./u;
/** The surname (1) and the year with its letter (2) that such a pointer starts with. */
const SAID_NAME = /(\p{Lu}[\p{L}'’-]+)[^\p{L}\d]{1,3}(?:(?:u\.\s?a\.|et al\.?)[^\p{L}\d]{0,3})?((?:1[6-9]|20)\d\d[a-z]?)(?![\p{L}\d])/u;
const POINTERS = [BACK_POINTER, LC_GLUED, LC_POINTER, AAO_POINTER];
/** Does a note point to another one, whatever else it says? */
export const wvRefPoints = (t: string): boolean => POINTERS.some((p) => p.test(t));
/** Is a note no more than a pointer to another one? */
export const wvRefPointsOnly = (t: string): boolean => POINTERS.some((p) => p.test(t) && t.replace(p, "").replace(/[^\p{L}]/gu, "").length < 25);
/** The name and the year of a note that is no more than "Alder (1931), a. a. O., S. 40.", or null. */
export function wvRefSaidBefore(t: string): { name: string; year: string } | null {
    const at = wvRefPointsOnly(t) ? t.search(AAO_POINTER) : -1, m = at > 0 ? SAID_NAME.exec(t.slice(0, at)) : null;
    return m ? { name: m[1].toLowerCase(), year: m[2] } : null;
}
/** Notes read between two steps. */
const NOTES_STEP = 200;
/** `notes` without those that only point to a work another one gives: "Alder (1931), a. a. O., S. 40." stays while no
 *  other note has that name and that year, and once. Each note is read once, some at a time: a book has 500 such ones
 *  among 2,000. */
export function* wvRefWithoutPointers<T extends { text: string }>(notes: T[]): WvSteps<T[]> {
    const saids: Array<ReturnType<typeof wvRefSaidBefore>> = [], wanted = new Map<string, Set<string>>(), given = new Set<string>();
    for (const e of notes) {
        saids.push(wvRefSaidBefore(e.text));
        if (saids.length % NOTES_STEP === 0) yield;
    }
    for (const b of saids) if (b) wanted.set(b.year, (wanted.get(b.year) || new Set()).add(b.name));
    if (!wanted.size) return notes;
    for (const [i, e] of notes.entries()) {
        if (i % NOTES_STEP === NOTES_STEP - 1) yield;
        if (saids[i]) continue;
        const t = e.text.toLowerCase(), years = (t.match(/(?<!\d)\d{4}[a-z]?(?![\p{L}\d])/gu) || []).filter((y) => wanted.has(y));
        if (years.length) for (const w of t.match(/\p{L}[\p{L}'’-]*/gu) || []) for (const y of years) if (wanted.get(y)!.has(w)) given.add(w + " " + y);
    }
    return notes.filter((_e, i) => {
        const b = saids[i], key = b ? b.name + " " + b.year : "";
        if (!b) return true;
        if (given.has(key)) return false;
        given.add(key);
        return true;
    });
}
