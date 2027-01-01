// The authors a printed reference names, as names the relevance looks for among yours (relsort141; lib/feed-score.ts
// wvFdNameParse reads "Last, F. M."). Pure. It reads them one after the other from the start and stops at the first
// thing that is no name: a name left out only makes the reference a little less relevant, a wrong one would say that you
// know its author. Its reader is ref-authors.ts's (authorcard361), which reads first names in full too. And what the
// reference is about, where its style hides its title from ref-web.ts.

import { wvRefAuthors } from "./ref-authors";
import { wvRefWebBare } from "./ref-web";

/** Names read of one reference. */
const MAX = 50;
const WORD = "\\p{Lu}[\\p{L}\\p{M}'’-]+";
const SUR = "(?:(?:van|von|de|der|den|del|della|di|du|da|le|la|ter|ten|dos|das|el|al)\\s+){0,3}" + WORD;
const INI = "(?:\\p{Lu}\\p{M}*\\.[\\s-]*){1,4}";
/** What may follow a name: a separator, the year, the title's quote, "and", a sentence's end. */
const END = "(?=\\s*(?:$|[,;.:&(“\"\\d])|\\s+(?:and|und|et|y|e)\\s)";
const INI_FIRST = new RegExp("^(" + INI + ")\\s*(" + SUR + "(?:[ -]" + WORD + ")?)" + END, "u");
const SUR_FIRST = new RegExp("^(" + SUR + "(?:[ -]" + WORD + ")?),\\s*(" + INI + ")", "u");
const VANCOUVER = new RegExp("^(" + SUR + ")\\s(\\p{Lu}{1,3})(?=\\s*(?:$|[,.;:(]))", "u");
const HAN = /^(\p{Script=Han}{2,4})(?=\s*(?:$|[,，、;；.。．]|等))/u;
const SEP = /^[\s,，、;；&]*(?:(?:and|und|et(?!\s+al)|y|e)\s+)?/u;

/** The authors `text` (one entry of a reference list) names, each "Last, F. M.", "Last, First" or a Chinese name; none when it
 *  starts with anything else. A last name alone is left out: nothing says whose it is. */
export function wvRefPeople(text: string): string[] {
    return wvRefAuthors(text).names.filter((n) => n.first || /^\p{Script=Han}/u.test(n.last))
        .map((n) => (n.first ? n.last + ", " + (/^[\p{Lu}\p{M}\s-]+$/u.test(n.first) ? n.first.match(/\p{Lu}\p{M}*/gu)!.join(". ") + "." : n.first) : n.last));
}

/** "Smith J A", "Smith JA" and the year: the Institute of Physics' style. */
const SPACED = new RegExp("^(" + SUR + ")\\s\\p{Lu}(?:\\s?\\p{Lu}){0,3}(?=\\s*(?:$|[,;:(]|(?:and|et)\\s|(?:1[6-9]|20)\\d\\d(?!\\d)))", "u");
/** "Smith J.A.", "Smith J. A.": a sign, "and", the year or the first word of the title after it. */
const DOTTED = new RegExp("^(" + SUR + ")\\s(?:\\p{Lu}\\p{M}*\\.[\\s-]?){1,4}(?=\\s*(?:$|[,;:(&]|(?:and|et)\\s|(?:1[6-9]|20)\\d\\d(?!\\d)|\\p{Lu}\\p{Ll}+\\s))", "u");
/** What follows makes a name with initials first a journal's: "J. Fluid Mech. 12", "J. Drops 12, 3"; a year may follow an author. */
const JOURNAL = /^(?:\.|[\s,]*(?:vol\.?\s*)?(?!(?:1[6-9]|20)\d\d(?!\d))\d)/iu;

/** "Jr.", "III" after a name, with or without a comma; not in "O. Quill, IV Iron ...", a title. */
const SUFFIX = /^(?:[\s,]+(?:(?:Jr|Sr)\b\.?|(?:II|III|IV)(?=\s*[,:;(]|\s+(?:(?:and|et)\s|(?:1[6-9]|20)\d\d)))|\s+(?:II|III|IV)(?=\s+\p{Lu}))/u;
/** A word of a title with its number, not a name with its initials: "Phase II: ...". */
const NUMBERED = /^(?:Phase|Part|Type|Stage|Class|Group|Vitamin|Hepatitis|Factor|Protein|Interleukin|Chapter|Volume)\s(?:\p{Lu}|[IVX]+)(?![\p{L}.])/u;
/** The surnames of the authors `text` names, as printed, and what follows them, a journal that looks like a name left in it. `last`: "and"
 *  is before the last of them, so none is missing. None named: `rest` is "". */
export function wvRefPeopleNames(text: string): { names: string[]; rest: string; last: boolean } {
    const names: string[] = [];
    let s = wvRefWebBare(text).slice(0, 2000), last = false, bare: boolean | null = null, iniFirst = false;
    while (names.length < MAX) {
        const sep = SEP.exec(s)![0], at = s.slice(sep.length), first = INI_FIRST.exec(at);
        const after = first ? at.slice(first[0].length) : "";
        // "S. K. Lele. Compact schemes ...": the only one, or the last, and then its title; not "J. Fluid. Mech. 12".
        const last1 = (!names.length || /[\p{L}&]/u.test(sep)) && /^\.\s+(?:\p{Lu}\p{Ll}+|An?)\s+\p{Ll}/u.test(after);
        // One style in an entry: after "O. Quill, " the words "Vitamin D: ..." are the title.
        const ini = first && bare !== true && (last1 || !JOURNAL.test(after)) ? first : null, full = HAN.exec(at) || ini || (bare === true || iniFirst ? null : SUR_FIRST.exec(at));
        const m = full || (bare === false ? null : SPACED.exec(at) || VANCOUVER.exec(at) || DOTTED.exec(at));
        if (!m || (!full && NUMBERED.test(at))) break;
        bare = !full;
        // "N. P. Quill, Thin Films, Z. Phys. 84": after initials first, no surname comes first.
        if (m === ini && !names.length) iniFirst = true;
        names.push(m === ini ? m[2] : m[1]);
        last = names.length > 1 && /[\p{L}&]/u.test(sep);
        s = at.slice(m[0].length).replace(SUFFIX, "");
    }
    return { names, rest: names.length ? s : "", last };
}
/** The names, and what is printed after them. */
function read(text: string): { out: string[]; rest: string } {
    const out: string[] = [];
    let s = wvRefWebBare(text).slice(0, 2000);
    while (out.length < MAX) {
        s = s.replace(SEP, "");
        let m = HAN.exec(s);
        if (m) out.push(m[1]);
        else if ((m = INI_FIRST.exec(s))) out.push(m[2] + ", " + m[1].trim());
        else if ((m = SUR_FIRST.exec(s))) out.push(m[1] + ", " + m[2].trim());
        else if ((m = VANCOUVER.exec(s))) out.push(m[1] + ", " + m[2].split("").join(". ") + ".");
        else break;
        s = s.slice(m[0].length);
    }
    return { out, rest: s };
}

/** The part of `text` that reads as a title, for a style whose title wvRefWebTitle does not read ("A. Smith, Drops on a
 *  soft solid, J. Test 1 (2001)."): the one with the most words in small letters, two of four letters at least -- a
 *  journal's name and the names have capitals --, or the first Chinese one of six characters. "" when there is none:
 *  "ibid., 44". For a score only: not sure enough to look a work up. */
export function wvRefTopic(text: string): string {
    const { rest } = read(text);
    if (/^\W*(?:ibid|idem|op\.?\s*cit|loc\.?\s*cit|see)\b/i.test(rest)) return "";
    let best = "", n = 1;
    for (const part of rest.split(/[.,;?!“”"。，；？！．]+(?:\s+|$|(?=\p{Script=Han}))|\[\p{Lu}+(?:\/\p{Lu}+)?\]/u)) {
        const s = part.trim();
        if (/\p{Script=Han}{6}/u.test(s)) return s.slice(0, 300);
        const low = (s.match(/(?<![\p{L}\p{M}])\p{Ll}[\p{Ll}\p{M}'’-]{3,}/gu) || []).length;
        if (low > n) { best = s; n = low; }
    }
    return best.slice(0, 300);
}
