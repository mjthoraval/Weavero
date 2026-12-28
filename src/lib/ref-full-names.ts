// The surnames of the authors of a printed reference that writes their first names out ("Alan M Turing. 1950. ...", "Ronan Collobert and
// Jason Weston. 2008. ...": the ACM's and the linguists' style), where wvRefWebFirstAuthor, made for initials, takes the first name for
// the surname ("Alan 1950"). For what is shown only (lib/ref-shown.ts), no look-up goes by it. Only when the whole of what stands before
// the year reads as names; an organization, or anything not sure, gives none, and the reference is named as before. Pure.

import { wvRefWebBare } from "./ref-web";

/** What stands before "2019a." or "(2019).", after a full stop. */
const HEAD = /^(.{5,1500}?)\.?\s+\(?(?:1[6-9]|20)\d\d[a-z]?\)?\.\s*\S/u;
const WORD = "\\p{Lu}[\\p{L}\\p{M}'’-]+";
const INITIALS = "\\p{Lu}\\.?(?:[\\s-]?\\p{Lu}\\.?){0,3}";
const PARTICLE = "(?:[Vv]an|[Vv]on|[Dd]e|[Dd]er|[Dd]en|[Dd]el|[Dd]ella|[Dd]i|[Dd]u|[Dd]a|[Ll]a|[Ll]e|[Tt]er|[Tt]en|[Dd]os|[Dd]as|[Ee]l|[Aa]l|Ben)";
/** One surname alone, "Della Bee": not a first name and a surname. "Ben Bee" is, and "Di Bee, Olga Quill, and ..." too. */
const SURNAME = new RegExp("^(?!Ben\\s)" + PARTICLE + "\\s+" + WORD + "$", "u");
/** One author: a first name, or initials, three more words at most, and the surname. */
const NAME = new RegExp("^(?:" + WORD + "|" + INITIALS + ")(?:\\s+(?:" + WORD + "|" + INITIALS + ")){0,2}?\\s+((?:" + PARTICLE + "\\s+){0,3}" + WORD + ")(?:\\s+(?:I{2,3}|IV))?$", "u");
/** Words of an organization's name, never of a person's. */
const ORGANIZATION = /(?:^(?:the|united|american|european|national|international|federal|world)\s|(?<![\p{L}\p{M}])(?:acts?|agency|alliance|assembly|associat\p{L}+|authority|bank|board|bureau|cent(?:er|re)|collaboration|commission|committee|company|consortium|corporation|council|court|department|foundation|group|initiative|institut\p{L}*|laborator\p{L}+|manual|ministry|nations|democrats|network|office|organi[sz]ation|parliament|party|portal|press|program(?:me)?|project|reports?|research|reviews?|school|services?|society|standards?|survey|systems?|team|union|universit\p{L}+)(?![\p{L}\p{M}]))/iu;

/** Each author as printed and the surname in it, and whether "et al." follows. */
function people(text: string): { names: [string, string][]; others: boolean } {
    const none = { names: [], others: false };
    const m = HEAD.exec(wvRefWebBare(text).slice(0, 1600));
    // A first name written out: two letters at least, one of them small.
    if (!m || SURNAME.test(m[1]) || !/^\p{Lu}[\p{L}\p{M}'’-]*\p{Ll}[\p{L}\p{M}'’-]*\s/u.test(m[1]) || ORGANIZATION.test(m[1])) return none;
    const head = m[1].replace(/,?\s+(?:Jr|Sr)\b\.?/gu, ""), others = /,?\s+et\s+al\.?$/u.exec(head), s = others ? head.slice(0, others.index) : head;
    const parts = s.split(/\s*,\s*(?:(?:and|&)\s+)?|\s+(?:and|&)\s+/u).filter(Boolean), names: [string, string][] = [];
    // "Surname, First Names" reads as two of them: "and" says that they are.
    if (parts.length > 1 && !others && !/(?:^|[\s,])(?:and|&)\s/u.test(s)) return none;
    for (const p of parts) {
        const n = NAME.exec(p);
        // "Thoranel MJ": initials last.
        if (!n || !/\p{Ll}/u.test(n[1])) return none;
        names.push([p, n[1]]);
    }
    return { names, others: !!others };
}

/** The surnames, as printed; the first three times for "et al.". [] when it is not such a reference. */
export function wvRefFullNames(text: string): string[] {
    const { names, others } = people(text), all = names.map((n) => n[1]);
    return others ? [all[0], all[0], all[0]] : all;
}

/** Surnames that are often printed before the first name. */
const SURNAME_FIRST = /^(?:Wang|Li|Zhang|Liu|Chen|Yang|Huang|Zhao|Wu|Zhou|Xu|Sun|Zhu|Hu|Guo|He|Lin|Luo|Zheng|Kim|Park|Choi|Nguyen|Tran)\s/u;

/** Two authors, and which word is the surname of the second is not sure. */
export function wvRefFullSecondUnsure(text: string): boolean {
    const { names, others } = people(text);
    if (names.length !== 2 || others) return false;
    const [printed, surname] = names[1];
    return SURNAME_FIRST.test(printed) || printed.slice(0, printed.lastIndexOf(surname)).split(/\s+/u).filter((w) => /\p{Ll}/u.test(w)).length > 1;
}

/** The first author to show: the surname; the whole name as printed where the surname is not sure: one name alone, which may be an
 *  organization ("Goldman Sachs"), a word in full between the two ("Gabriel García Márquez"), a surname printed first ("Wang Xiaoming"). */
export function wvRefFullFirst(text: string): string {
    const { names, others } = people(text);
    if (!names.length) return "";
    const [printed, surname] = names[0], first = printed.slice(0, printed.lastIndexOf(surname)).trim().split(/\s+/u);
    const alone = names.length === 1 && !others && first.length === 1 && !/^\p{Lu}\.?$/u.test(first[0]);
    return alone || first.filter((w) => /\p{Ll}/u.test(w)).length > 1 || SURNAME_FIRST.test(printed) ? printed : surname;
}
