// Who and when of a printed reference, as they are SHOWN: the bold line of the box beside a dot of the maps, the start of a short row
// ("Lee 2008"). The first author of the look-ups (lib/ref-web.ts wvRefWebFirstAuthor) takes the first word it finds: "Alan" of "Alan M
// Turing", "World" of "World Health Organization", "See" of a note. Here a name is shown only where the signs about it say that it is one,
// and a year only where a reference writes its own (lib/ref-shown-year.ts); each alone when the other is not sure, before the printed text
// (MJT 2026-12-27, "Only show the data that you are sure of"). No look-up, no "Add" and no matching goes by them. Pure.

import { wvRefFullFirst } from "./ref-full-names";
import { wvRefYears } from "./ref-match";
import { wvRefShownYear } from "./ref-shown-year";
import { wvRefWebBare, wvRefWebFirstAuthor } from "./ref-web";

/** The start of a note, or of a journal, where a name would stand. */
const NOT_A_NAME = /^(?:see|cf|id|ibid|idem|also|in|on|the|this|these|for|from|quoted|les|ber|ann|annalen|nature|science|sci|soc|proc|phys|chem|trans|bull|rev|lett|journal|pogg|annual|vol|copyright|eqs?|refs?|figs?|patent|erratum|comment|editorial|submitted|preprint|unpublished|thesis|handbook|methods|spa|ag|gmbh|inc|group|team|staff|committee|university)$/iu;
/** "Dr.", "Prof.", and an initial of two letters ("Ch.", "Yu."), not a surname before its year; "St." is part of a name. */
const TITLES = /^(?:(?:Dr|Prof|Mrs?|Ms)\.\s*|(?!S[st])\p{Lu}\p{Ll}\.[\s-]*(?![\s(]*\d))+/u;
/** Before the name: a bullet, a number the list left ("1_"), "(a)", and initials. */
const BEFORE = /^(?:\d{1,3}\s*[_.]\s*)?[\s•»*†‡"“”'‘’([\]~?!°#]*(?:[a-z]\)\s*)?(?:\p{Lu}\p{Ll}?[\s.,\-\u2010’'*†‡]*)*$/u;
/** After it: a comma, a full stop, "and", "et al.", initials that no surname follows ("WH." and "V.Yu.," are never a first name's), or the year. */
const AFTER = new RegExp("^[*†‡\\d]{0,2}(?:\\s*[,;:&(]|\\s*\\.(?:\\s|$)|\\s+(?:and|et|und|y|e)\\s+(?:al\\b|\\p{Lu}\\p{Ll}?\\.|\\p{Lu}[\\p{L}\\p{M}'’-]+\\s*[,.(:;])"
    + "|\\s+\\p{Lu}{2,3}\\.\\s|\\s+(?:\\p{Lu}\\p{Ll}?\\.){2,3},|\\s+(?:\\p{Lu}\\.?[\\s-]?){1,4}(?![\\p{L}\\p{M}.])(?!\\s*\\p{Lu}[\\p{L}\\p{M}'’-]+(?:\\s*[,.:;&]|\\s+(?:and|et|\\p{Lu})))|\\s*\\(?(?:1[6-9]|20)\\d\\d)", "u");

/** One word and a full stop, no initial before it nor after it: "Drops. J. Test 12", "St. John". Not "Lee. 2008", nor an organization in capitals ("UNHCR. So close"). */
const ONE_WORD = /^\s*\.(?!\s*\(?(?:1[6-9]|20)\d\d)/u;

/** The first author, the surname where it is known which word it is; "" when it is not sure. */
export function wvRefShownWho(text: string): string {
    const full = wvRefFullFirst(text);
    if (full) return full;
    const bare = wvRefWebBare(text).replace(TITLES, ""), who = wvRefWebFirstAuthor(bare), at = who ? bare.indexOf(who) : -1;
    if (at < 0 || !/^(?:\p{Lu}|\p{Lo})|[\s'’]\p{Lu}/u.test(who) || NOT_A_NAME.test(who)) return "";
    const before = bare.slice(0, at), after = bare.slice(at + who.length);
    if (!BEFORE.test(before) || /Ó\s$/u.test(before) || (ONE_WORD.test(after) && !/\p{L}/u.test(before) && !/^\p{Lu}{4,}$/u.test(who))) return "";
    return AFTER.test(after) ? who : "";
}

/** `cite`: "Lee 2008", "Lee" when no year is written or it is not sure which, "" when the name is not; `sure`: both are settled, so that a title
 *  may stand for the text. */
export function wvRefShown(text: string): { cite: string; year: number; sure: boolean } {
    const who = wvRefShownWho(text), year = wvRefShownYear(text);
    return { cite: who && year ? who + " " + year : who, year, sure: !!who && (!!year || !wvRefYears(text).length) };
}
/** What stands before a printed text: who and when, or the year alone, which is no name anywhere else. */
export const wvRefFront = (w: { cite: string; year?: number }): string => w.cite || (w.year ? String(w.year) : "");
