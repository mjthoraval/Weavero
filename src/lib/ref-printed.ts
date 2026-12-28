// Where a reference that shows no title was published, read from its printed text ("M. B. Lesser, Proc. R. Soc. A 377, 289
// (1981)."; MJT 2026-12-27, on a row that said its author and year alone: "Why no more metadata?"). Only when the whole of what follows the
// authors reads as a journal, a volume and a page: anything left over, and nothing is known ("Only show the data that you are sure
// of"); the row then shows the entry as printed (modules/ref-line.ts wvRefShort). Pure.

import { wvRefPeopleNames } from "./ref-people";
import { WvRefWhere, wvRefWhere } from "./ref-line";
import { WHITE_CHARS, wvTrimTrailing } from "./text";

const YEAR = "(?:1[6-9]|20)\\d\\d[a-z]?";
const PAGE = "[A-Za-z]{0,2}\\d[\\dA-Za-z]{0,11}";
const PAGES = "(?:pp?\\.\\s*)?(" + PAGE + "(?:\\s*[-\\u2010-\\u2014]+\\s*" + PAGE + ")?)";
const VOLUME = "(?:[Vv]ol\\.\\s*)?(\\d{1,4})";
const ISSUE = "(?:\\s*\\((\\d{1,4}(?:\\s*[-\\u2010-\\u2014/]\\s*\\d{1,4})?)\\))?";
/** "Lett. Films 12 (3), 45-67", "Lett. Films 12:45", "Lett. Films, vol. 12, pp. 45-67", "Lett. Films 12 45-67"; the year in brackets
 *  between the volume and the page. */
const PLACE = new RegExp("^(.{2,90}?)[,\\s]\\s*" + VOLUME + "(?:\\s*\\(" + YEAR + "\\)\\s*,?\\s*|" + ISSUE + "\\s*[,:]\\s*|\\s+)" + PAGES + "$", "u");
const ARXIV = /^arXiv:\s*((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?)(?:\s*\[[^\]]*\])?$/iu;
/** The small words of a journal's name; any other word of it has a capital, or this is a title. */
const SMALL = /^(?:of|the|and|in|on|for|to|de|des|du|la|le|les|et|der|die|das|und|für|del|della|di|e|y|&)$/;
/** A patent or a report: numbers of its own, no volume. Not "Phys. Rep.", "Scientific Reports", "Expert Opin. Ther. Pat.". */
const NUMBERED = /\bpatents?\b|^(?:\S+\s+){0,2}Pat\.(?:\s+(?:Appl|No|Pub)\b|$)|\breport\b|\btech(?:n|nical)?\b\.?\s+(?:rep|rept|note|memo)|\b(?:NASA|NACA)\b|\bNo\.?$/iu;
/** What follows the authors is no title and its journal when it is longer: a page of text, whose signs take the patterns 100 ms (measured
 *  2026-12-27). A title has 400 characters at most, a journal 110 (lib/ref-form.ts). */
export const WV_REF_LONG = 700;
const NOWHERE: WvRefWhere = { pub: "", journal: false, nums: "" };

function isJournal(s: string): boolean {
    if (/["“”;:!?()[\]\d]/.test(s) || !/^\p{Lu}/u.test(s) || /^(?:ibid|idem|see|in|phd|ph\.\s*d|thesis)\b/iu.test(s) || NUMBERED.test(s)) return false;
    // A comma only before a series ("Proc. R. Soc. London, Ser. A").
    if (/,(?!\s*(?:Ser|Sect|Sec|Part|Pt)\b|\s*\p{Lu}$)/u.test(s)) return false;
    return s.split(/[\s,]+/).every((w) => !w || SMALL.test(w) || /^\p{Lu}/u.test(w));
}

/** A year stands there ("Nature 2005, 435", "Invented Drops, 1959, p. 39"): the number after it is a volume, or a page, and nothing says which. */
function isYear(volume: string): boolean { const n = Number(volume); return n >= 1600 && n <= new Date().getFullYear(); }

export function wvRefPrintedWhere(text: string): WvRefWhere {
    const after = wvRefPeopleNames(text).rest;
    if (!after || after.length > WV_REF_LONG) return NOWHERE;
    // Its address, its year at the start or the end, and the signs about them.
    const end = WHITE_CHARS + ",.;", s = wvTrimTrailing(wvTrimTrailing(after.replace(/\s*(?:https?:\/\/\S+|\bdoi:\s*\S+|\b10\.\d{4,9}\/\S+)\s*$/iu, "").replace(/^[\s,.;]*et\s+al\b\.?/u, "")
        .replace(new RegExp("^[\\s,.;:]*(?:\\(" + YEAR + "\\)|" + YEAR + "(?=[\\s,.:]))"), "").replace(/^[\s,.;:]+/u, ""), end)
        .replace(new RegExp("(?<![\\s,])[\\s,]*(?:\\(" + YEAR + "\\)|,\\s*" + YEAR + ")$"), ""), end);
    const x = ARXIV.exec(s);
    if (x) return wvRefWhere({ publisher: "arXiv", number: "arXiv:" + x[1] });
    const m = PLACE.exec(s), journal = m ? m[1].replace(/[\s,]+$/u, "") : "";
    return m && !isYear(m[2]) && isJournal(journal) ? wvRefWhere({ journal, volume: m[2], issue: m[3], pages: m[4] }) : NOWHERE;
}
