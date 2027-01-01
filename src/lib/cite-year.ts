// "Orbel et al. 2015" where Zotero links the year alone, and to another work of that year: is its
// reference plainly not the one the names say (citename358, 2026-12-27: 75 such links in 587
// papers, to another author's work or to the first author's work alone)? cite-find.ts then puts its own
// reading in the link's place -- only where it has one: the names and the year of exactly one entry.
// A doubt keeps Zotero's link: the entry's text holds the name although its authors are not read
// so (a scan) or in another spelling ("Müller", "Mueller"), its authors are not read for sure or stand for
// more people ("& JAR Collaboration", "..."), or are in another script. Pure: no Zotero, no DOM
// (test/unit/cite-year.unit.ts).
// Known limits (the second reading, 2026-12-27; none in the 587 papers): a right link is still replaced, where
// a second entry of the year fits the names as printed, when the entry's list begins with a group ("NASA,
// Orbel, A., Marlo, B. & Tann, C. 2015") or its year stands after the first author only ("Orbel, A. (2015),
// with Marlo, B. and Tann, C.").
import { wvCbNorm } from "./cite-box";

/** The names written before a year. */
export interface WvYearNames {
    /** The surnames, folded (cite-find.ts coreKey), the first author's first. */
    keys: string[];
    /** "et al." follows them. */
    etAl: boolean;
    /** The text right before them. */
    before: string;
}

/** The entry a link goes to. */
export interface WvYearEntry {
    text: string;
    /** Its authors' surnames, folded; `sure`: all of them, nothing else. */
    authors: string[];
    sure: boolean;
    /** Its own list ends with "et al.". */
    etAl: boolean;
}

/** Letters only, without accents, case or spaces: a name a scan broke apart is found whole. */
function letters(s: string): string {
    return wvCbNorm(s).normalize("NFD").replace(/[^\p{L}]/gu, "").toLowerCase();
}

const APART: Record<string, string> = { "ø": "o", "ł": "l", "đ": "d", "ð": "d", "ß": "ss", "æ": "ae", "œ": "oe", "ı": "i", "þ": "th", "0": "o", "1": "l", "5": "s" };

/** The same, with the spellings of one name made one: "Müller" / "Mueller", "Sørben" / "Sorben",
 *  "Orb´ın" / "Orbín", a scan's "Mar1o" / "Marlo". The vowels are joined before the spaces go: "A. Ekström"
 *  is no "Aekström". Only to say that a name MAY be there. */
function loose(s: string): string {
    return wvCbNorm(s).normalize("NFD").toLowerCase().replace(/[øłđðßæœıþ]|[015](?=\p{L})|(?<=\p{L})[015]/gu, (c) => APART[c])
        .replace(/\p{M}/gu, "").replace(/([aou])e/g, "$1").replace(/aa/g, "a").replace(/[^\p{L}]/gu, "").replace(/i/g, "l");
}

/** An "author" that stands for more people ("Orbel, A., and Coauthors, 2015" is a journal style). */
const MANY = /(?:collaboration|collaborators|collaborative|consortium|team|group|network|committee|initiative|project|investigators|contributors|members|associates|others|coworkers|coauthors|colleagues)$|^al$/;
const LATIN = /\p{Script=Latin}/u;

/** Is `entry` plainly not the work these names are of? */
export function wvYearOfAnother(entry: WvYearEntry, names: WvYearNames): boolean {
    const keys = names.keys.filter(Boolean);
    const { authors } = entry;
    if (!keys.length || !authors.length) return false;
    if (LATIN.test(keys[0]) && !LATIN.test(authors[0])) return false;
    const text = letters(entry.text), wide = loose(entry.text);
    const has = (k: string) => text.includes(k) || wide.includes(loose(k));
    // Its own "et al." may hold the other names written.
    if (entry.etAl && has(keys[0])) return false;
    if (!keys.every(has)) return true;
    if (!entry.sure || entry.etAl) return false;
    // "Marlo et Orbel (2012)", "Marlo/Orbel (2012)": read as Orbel alone, the entry's first author stands before.
    // A year ends another citation: "Marlo et al. 2012; Orbel & Tann 2012", "Marlo (2010, 2012), Orbel (2012)"; a semicolon
    // alone parts the co-authors of one: "(MARLO; ORBEL, 2012)".
    const near = names.before.replace(/^[^]*\d[a-z]?\s?[)\];]/u, "");
    if (authors.indexOf(keys[0]) > 0) return !letters(near).includes(authors[0]) && !loose(near).includes(loose(authors[0]));
    if (!names.etAl || authors.length > 2 || /\.\s?\.\s?\.|…/.test(entry.text) || authors.some((a) => MANY.test(a))) return false;
    // "et al." is no work of one author, nor of two -- also where the name is a given name of one of the two:
    // "Orbel et al." and "Rowan Fenwick and Orbel Tamsin" (27 links of one survey, 2026-12-30).
    return authors[0] === keys[0] || (authors.length === 2 && !authors.some((a) => loose(a).includes(loose(keys[0]))));
}
