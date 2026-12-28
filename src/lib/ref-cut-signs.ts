// How a reference's text looks where Zotero cut it in two, or where two whole ones stand (causes 35 and 45, 2026-12-27): the
// patterns cutRest and startsNone of lib/ref-list.ts ask. Pure.

/** An entry that stops inside the names of the book's editors, on an initial ("... In M. Elm & J.P." | "Oak (Eds.), Invented ..."),
 *  and the piece with their mark. */
export const EDITOR_OPEN = /(?:^|[\s.,])[Ii]n:?\s(?:(?:\p{Lu}\.[\s-]?){1,3}\p{Lu}[\p{L}'’-]+(?:,\s|,?\s(?:&|and|und|u\.)\s)){0,5}(?:\p{Lu}\.[\s-]?){1,3}$/u;
export const EDITOR_REST = /^\p{Lu}[^()]{1,120}\((?:[Ee]ds?|[Hh]rsg|[Hh]g|[Oo]rgs?|[Cc]oords?|[Dd]irs?)\.?\)/u;
/** Or inside the authors: on an initial after a comma, the surname and "and" next; or a first name, "et al." after the surname. */
export const NAME_OPEN = /,\s(?:\p{Lu}\.\s?){1,3}$/u, NAME_REST = /^\p{Lu}[\p{L}'’-]+,?\s(?:and|&|und)\s\p{Lu}/u;
export const ET_AL_REST = /^\p{Lu}[\p{L}'’-]+,?\set\sal\b\.?/u;

/** A name, maybe the editors' mark, and the year, with nothing after them: "Invented Ministry for Weather (Hrsg.) (2003).". */
export const YEAR_ENDS = /^\p{Lu}[^().:\d]{4,150}(?:\((?:[Hh]rsg|[Hh]g|[Ee]ds?|[Oo]rgs?)\.?\)\s?)?\((?:1[6-9]|20)\d\d[a-z]?\)\s?[.:]$/u;
/** The year first, read as the entry's number: "2009. Wind between houses. ...", after a numbered entry's authors. */
export const YEAR_LABEL = /^(?:1[6-9]|20)\d\d[a-z]?\.\s\p{Lu}/u;
/** Pages, first thing in the piece. */
export const PAGES_FIRST = /^[A-Z]?\d{1,6}\s?[-–]\s?[A-Z]?\d{1,6}(?:[.,;)]\s*|$)/;
/** Names with no digit, then the year between two stops, or "et al.": "Fred Fir and Olaf Oak. 2006. Dew ...", "Fir et al. 2006". */
export const NAMED_YEAR = /^\p{Lu}[^\d():]{2,150}\.\s\(?(?:1[6-9]|20)\d\d[a-z]?\)?[.:]\s\p{L}|^\p{Lu}[\p{L}'’-]+(?:,?\s(?:and|&|und|et|y|e)\s\p{Lu}[\p{L}'’-]+|,?\set\sal\.?),?\s\(?(?:1[6-9]|20)\d\d/u;
/** What a whole entry ends on without a stop: not printed yet, or online. */
export const SAID_LAST = /(?:\bpress|\bappear|\bforthcoming|\b(?:manus|type)cript|\bpreparation|\bprep|\breview|\bprint|\bpublication|\bsubmitted|\baccepted|\bunpublished|\bpublished|\bonline|\bpreprint|\bdruck|\berscheinen|\bvorbereitung|\bprelo|\bprensa|\bpresse|\bparaître|\bstampa|\bpreparación|\bpreparação|\bpublicación|\bpublicação)$/iu;
