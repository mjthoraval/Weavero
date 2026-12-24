// Can the text of a PDF be read at all? (chpdf140, 2026-12-22.) Some PDFs draw their pages right and hold no
// readable text: the fonts name their glyphs wrongly or not at all, and Zotero's text of them reads
// "'()*+,-.*+/012()3'4546478". Two of eight Chinese journal papers are so, and some old Latin ones: of 3772
// full texts of a library measured that day, 10 had a readable share of 0.03 or less, and 99 % had 0.56 or more.
// Said instead of an empty list.
// Pure: a text in, an answer out.

/** Under this many characters (spaces apart) nothing is said: a cover page, a figure. */
const MIN_CHARS = 1000;
/** Readable characters: under this share of the text ... */
const MAX_READABLE = 0.05;
/** ... and signs (neither letters nor digits) over this one: words run together or letter-spaced ("p l y i n g")
 *  are letters still, a text one can read. */
const MIN_SIGNS = 0.25;
/** Characters looked at, at most, in the part judged. */
const LOOK = 120000;

/** Judge one stretch of text. */
function unreadable(text: string): boolean {
    let chars = 0, signs = 0, readable = 0;
    for (const tok of text.split(/\s+/u)) {
        if (!tok) continue;
        const cs = Array.from(tok);
        chars += cs.length;
        let other = 0;
        for (const c of cs) {
            if (!/[\p{L}\p{M}\p{N}]/u.test(c)) signs++;
            else if (/\p{L}/u.test(c) && !/\p{Script=Latin}/u.test(c)) other++;
        }
        readable += other;
        // A Latin word: three letters or more, a vowel among them, its capitals where a word has them.
        const w = tok.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
        if (!other && /^\p{Lu}?(?:\p{Ll}{2,}|\p{Lu}{2,})(?:[-'’]\p{L}+)*$/u.test(w) && /[aeiouy]/i.test(w.normalize("NFD"))) readable += w.length;
    }
    return chars >= MIN_CHARS && readable < MAX_READABLE * chars && signs > MIN_SIGNS * chars;
}

/** Is `text`, a whole document's, unreadable -- all of it, or its second half, where a reference list is (a
 *  readable abstract in front of a paper that is not)? */
export function wvTextUnreadable(text: string): boolean {
    const t = String(text || "");
    if (t.length < MIN_CHARS) return false;
    const half = Math.floor(t.length / 2);
    return unreadable(t.slice(0, LOOK)) || unreadable(t.slice(half, half + LOOK));
}

/** Is `text`, one that WAS read, without a letter or a digit: a scan with no text layer (spaces and page breaks
 *  alone)? "" is no answer: a file never written, or one that failed. */
export function wvTextAbsent(text: string): boolean {
    return text.length > 0 && !/[\p{L}\p{N}]/u.test(text);
}
