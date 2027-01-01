// How a footnote starts: its mark as printed, or as an old scan's OCR read it, and what is no note (lib/ref-list.ts, a paper's
// footnotes). Patterns only, moved out of ref-list.ts on 2026-12-27.

/** A note's mark an old scan's OCR read as a quote, a caret or two symbols (" Author, ...", "^ Author, ...",
 *  "'* Author, ..."; refkeys K3, 2026-12-14), a name after it: weaker than FOOTNOTE_MARK -- a quoted line starts so
 *  too -- so such a note only adds (footnotesIn). */
export const WEAK_MARK = /^\s*[*†‡§¶»^"”'’]{1,2}\s*(?=\p{Lu}\p{Ll})/u;

/** A footnote's mark, then a capital (or OCR's 0 for O: "2. 0. E. Meyer"). Since refkeys K3
 *  (2026-12-14, a 1901 dissertation's scan: 6 of its 76 notes read) also a superscript "1)" or
 *  "2)" an old scan's OCR read as one or two symbols before the bracket: "!)", "')", ">)", "#)",
 *  "'!)".
 *  And "(II)", OCR's (11), or "8a)", a note put in later, "Sa)" to OCR (refslearn147). */
export const FOOTNOTE_MARK = /^\s*(?:\d{1,3}(?:\s*[.)])?|\(\d{1,2}\)|\((?:II|Il|lI|ll)\)|(?:\d{1,2}|S)\s?[a-e]\)|[*†‡§¶»]|[^\s\p{L}\p{N}()[\]{}.,;:-]{1,2}\))\s*(?=(?:["“'‘(]\s?)?(?:\p{Lu}|0\.))/u;
/** A note that is a title and, after a dash, its author: '* "The skin friction on a circular cylinder."-A. Fage.' (an
 *  old report's; no year, volume or page: refslearn147). The dash follows a full stop or a closing quote, the names end
 *  the note: never a sentence that mentions a report ("* One of these tubes was No. 3 of R. & M. 1315."). */
export const TITLE_DASH_AUTHOR = /^(.{25,250}?)(?:\.["”»]?|["”»])\s?[-–—]{1,2}\s?(?:\p{Lu}\.\s?){0,3}\p{Lu}\p{Ll}[\p{L}'’-]+(?:(?:,|\s(?:and|&))\s(?:\p{Lu}\.\s?){0,3}\p{Lu}\p{Ll}[\p{L}'’-]+){0,3}\.?$/u;
/** A note that is a thesis by its title in quotes, with no year: '* "Ueber die erfundene Reibung von Regentropfen," Inaugural
 *  Dissertation, der Univ. zu Regenstadt.' Not '"The clash of the roads" thesis is refuted': a comma or a stop, or the degree. */
export const THESIS_NOTE = /^["“„«]\s?[^"“”„«»]{15,250}(?:(?:(?<=[,.])["”“»]|["”“»][,.])\s?|["”“»]\s?(?=Inaug|Doct|Dokt|Ph|Mast))(?:Inaugural[-\s]?|Doctoral\s|Doktor-?|Ph\.\s?D\.?\s|Master['’]?s\s)?(?:Dissertation|Diss\.|Thesis|Thèse)(?!\p{L})/iu;
/** `t` without the numbers of a count ("the numbers 1, 2, 3, 4, 5, 6"), which are no volume and page. */
export const withoutCounts = (t: string): string => t.replace(/(?<![\d.])\d{1,3}(?:,\s?\d{1,3}){2,}(?!\d)/g, (m) => (m.split(",").every((n, i, all) => !i || Number(n) === Number(all[i - 1]) + 1) ? " " : m));
/** A long note that cites several works, each with its year and its volume or page (refslearn147). */
export function citesTwo(t: string): boolean {
    return new Set(t.match(/(?<!\d)(?:1[6-9]|20)\d\d(?!\d)/g) || []).size >= 2 && (t.match(/(?<!\p{L})pp?\.\s?\d|(?<![\d.])\d{1,4}\s?[,:]\s?\d{1,5}(?!\d)/gu) || []).length >= 2;
}
/** A note's number OCR read as one letter, a space, then a capital: "s Roy. Soc. Proc., 1910, A, Vol. 83, p. 265.";
 *  only right after another note of its page, whose place at the page's foot it does not end (refslearn147). */
export const LETTER_MARK = /^\s*\p{Ll}\s(?=\p{Lu}[\p{Ll}.])/u;
/** A superscript note number an old scan's OCR read as one or two other characters (2026-11-27,
 *  Franz 1959, J. Acoust. Soc. Am. 31, 1080, MJT's scan): "t A.M. Worthington", "• E.G.
 *  Richardson", "aA. May", "sA. Mallock", ",oM. Minnaert", "n j. H. McMillen", "•4E.G. Richardson",
 *  "aaH. H. Skilling". A symbol or two, a symbol and a lower-case letter, one lower-case letter or
 *  one doubled -- never two different letters, so never a word ("of A. B. Smith", "cf. A. Smith"). */
const OCR_JUNK = "(?:[^\\s\\p{L}]{1,2}|[^\\s\\p{L}]\\p{Ll}|\\p{Ll}[^\\s\\p{L}]?|(?<jj>\\p{Ll})\\k<jj>)";
/** An author's initials and surname, as such a note starts: "A.M. Worthington", "E. N. Harvey",
 *  OCR's "j. H. McMillen" for J. H. */
export const INITIALS_NAME = "(?:\\p{Lu}|j)\\.\\s?(?:-?\\s?\\p{Lu}\\.\\s?){0,3}\\p{Lu}\\p{Ll}[\\p{L}'’-]+";
/** A surname as a names-list prints it: a capital and two lower-case letters at least ("Folsom",
 *  "Milne-Thomson"), "O'" or "Mc" before it ("O'Brien", "McMillen"); never a word that opens a
 *  sentence ("Then", "Thus", "See"). Exactly two lower-case letters, then the rest: with "two or
 *  more" each surname could be read in several ways, multiplied over the names of NAMES_LIST, and a
 *  bulleted row of 12 capitalized words froze Zotero for seconds (review of 1.4.0, 2026-12-18). */
export const LIST_SURNAME = "(?!(?:The|Then|Thus|This|These|There|Here|However|Hence|See|Also|When|With|From|After|Before|Both|For)\\b)(?:O['’]|Mc)?\\p{Lu}\\p{Ll}{2}[\\p{L}'’-]*";
/** An author list without initials at a note's start (2026-11-29, MJT's "names-list rule", Franz
 *  1959: "x•Helndsmann, Smith, and Ameson, ...", "• Folsom,Howe, and O'Brien, ..."): two surnames
 *  at least, joined by commas and a final "and" / "&", a comma after the last one. */
const NAMES_LIST = LIST_SURNAME + "(?:,\\s?" + LIST_SURNAME + ")*,?\\s?(?:\\sand\\s|&\\s?)" + LIST_SURNAME + ",";
/** OCR's mark at a note's start, the initials and surname after it -- or a names list
 *  (2026-11-29): the body after it must still read as a reference (isNote). */
export const OCR_MARK = new RegExp("^\\s*" + OCR_JUNK + "\\s?(?=" + INITIALS_NAME + "|" + NAMES_LIST + ")", "u");
/** A note's OCR'd mark inside a block's text, glued to the note's initials and surname -- a
 *  lower-case letter doubled, after a space (2026-12-02, Franz 1959 p.1094, note 33: Zotero's layout made
 *  the left column's last body line and the note below it one paragraph, "Two wide-band pressure
 *  levels in db relative to aaj. O. Laws and D. A. Parsons, Hydrology reports and papers, ..., April
 *  23 and 24, 1943."). Doubled only (refs1202 fix round 1): no word and no article is a doubled letter glued to
 *  initials, where one letter is ("a J. Fluid Mech. paper", its space lost); and an author after it, as
 *  what follows the surname shows ("," "and" "&" "et al."). */
export const MID_NOTE = new RegExp("\\s(?<mm>\\p{Ll})\\k<mm>(?=" + INITIALS_NAME + "(?:,|\\s?(?:and|&)\\s|\\s?et\\s?al\\b))", "u");
/** A year whose "(1" OCR read as one "0" -- "Am. 378 0955)" for "(1955)" in an old scan (2026-11-29,
 *  Franz 1959): a 0 at a word's start, then 9, two digits and the bracket. */
const OCR_YEAR = /(?<!\S)0(9\d\d)\)/g;
/** `s` with OCR_YEAR's years written as printed. */
export function ocrYearFix(s: string): string {
    return s.replace(OCR_YEAR, "(1$1)");
}
/** An item of a list that holds a note, its mark or its author garbled by OCR (2026-12-02, MJT "Still 2
 *  references missing for Franz 1959", p.1083's foot: "25 M. Schiffman and D. Spencer, ..." read
 *  "M. Schiffmanand D. Spencer, ..." with no mark, "26 H. Föttinger, ..." read "•6I-I. Y6ttinger, ...").
 *  An author as a reference names one: initials ("M.", OCR's "I-I." for H.) and a real surname followed
 *  by what follows an author ("," "and" "&" "et al." ":") -- never "M. Strasberg points out ...", "J.
 *  Acoust. Soc. Am." or "W. = 1.2 x 10^7" (the refs1202 review) -- or a names list. The surname as
 *  printed, in capitals ("P. A. SAMUELSON :"), or with ONE digit OCR read for a letter ("Y6ttinger").
 *  - With OCR's mark before it (GARBLED_MARK), the item is a note as OCR_MARK's are.
 *  - With no mark at all (MARKLESS_NOTE), only where the notes' numbers have a gap it fills (in
 *    footnotesIn). Until fix round 1 (2026-12-02) the words of its text decided (a title, then a journal's or
 *    publisher's word): four review rounds each found remarks and affiliations that passed. */
const GARBLED_INITIALS = "(?:I-I|\\p{Lu})\\.\\s?(?:-?\\s?(?:I-I|\\p{Lu})\\.\\s?){0,3}";
const GARBLED_SURNAME = "(?:(?:O['’]|Mc)?\\p{Lu}\\p{Ll}[\\p{L}'’-]*?|\\p{Lu}[\\p{L}'’-]*?\\d\\p{Ll}[\\p{L}'’-]*?|\\p{Lu}{2}[\\p{Lu}'’-]*?)";
const GARBLED_AUTHOR = GARBLED_INITIALS + GARBLED_SURNAME + "(?=,|\\s?(?:and|&)\\s|\\s?et\\s?al\\b|\\s?:)";
export const GARBLED_MARK = new RegExp("^\\s*" + OCR_JUNK + "\\s?(?=" + GARBLED_AUTHOR + ")", "u");
export const MARKLESS_NOTE = new RegExp("^(?:" + GARBLED_AUTHOR + "|" + NAMES_LIST + ")", "u");
/** A block that starts like an OCR'd note, a symbol among its characters, then a capital ("•
 *  Folsom, Howe, and O'Brien, ..."): below a note in its column, it does not end the foot. */
export const OCR_NOTE_START = /^\s*(?:[^\s\p{L}]{1,2}|[^\s\p{L}]\p{Ll}|\p{Ll}[^\s\p{L}])\s?(?=["“'‘(]?\p{Lu})/u;
/** A download stamp at a page's foot -- "18 Feb 2011 to 109.171.129.59. Redistribution subject to
 *  ASA license or copyright; see http://..." -- a date and a year, never a note; nor an ACS first
 *  page's "10.1021/la701878n CCC: $37.00 © 2007 American Chemical Society" (FOOTNOTE_MARK reads
 *  its "1" and "0."). */
export const STAMP = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.]*\d)|\bredistribution subject to\b|\bcontent downloaded from\b|^\s*(?:doi:?\s*)?10\.\d{4,9}\/|©|\bCCC:/i;
/** A second note in the same block, after the first one's last full stop: its mark (a number or
 *  OCR's characters, group 1), the initials and surname after it -- "... (1948). aA. May et al.,
 *  J. Appl. Phys. 19, 1109 (1948)." */
export const NEXT_NOTE = new RegExp("[.)]\\s+(\\d{1,3}|" + OCR_JUNK + ")\\s?(?=" + INITIALS_NAME + ")", "gu");
/** A second note whose authors have no initials (2026-11-30, MJT after refsnames; r5 document 153:
 *  "... p. 1658; 1910. 25 Fery, J. de Phys. (5), 1, p. 551; 1911."): after the first note's full
 *  stop only, a number or OCR's characters (never a bracket or a quote: "(Fery, private
 *  communication)" is a remark), then a names list or one surname and its comma. Weaker than
 *  NEXT_NOTE's initials, so notesOf still asks each part to read as a reference on its own. */
export const NEXT_NOTE_NAME = new RegExp("\\.\\s+(?![(\\[{\"“'‘])(\\d{1,3}|" + OCR_JUNK + ")\\s?(?=" + NAMES_LIST + "|" + LIST_SURNAME + ",)", "gu");
/** A dateline -- "(ReceivedMarch 4, 1959)" -- that, under another article's title, starts the
 *  next paper of the issue on this one's last page. */
export const RECEIVED = /\(\s*Received\s*(?:\p{L}+\.?\s*)?\d/iu;
/** A section's heading, not an article's title: numbered ("IV. SUMMARY", "2. Flow", "(a)
 *  Apparatus") or a part's name ("Acknowledgements", "Appendix", "References"). */
export const SECTION_HEAD = /^\s*(?:\(?(?:\d{1,2}|[ivxlc]{1,5}|[a-h])[.)]\s|(?:acknowledge?ments?|appendi(?:x|ces)|summary|conclusions?|discussion|introduction|notes?)\b)/iu;
