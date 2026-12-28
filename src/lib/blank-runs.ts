// The long blank runs of a full text (a scan's empty lines and pages), shortened before its reference list is looked for and cut
// (lib/ref-citedby.ts, modules/cited-by.ts). A pattern that starts on spaces reads such a run again from each of its characters:
// 23 s in one piece for 200,000 empty lines (2026-12-27).

/** So many blank characters in a row are left as they are. */
const RUN = 40;
const LONG = new RegExp("\\s{" + (RUN + 1) + ",}", "g");

/** A run with more pages' ends than this is of no document. */
const PAGES = 2000;

/** `t` with each longer run cut to RUN characters: the last a line's end when it had one, or all the pages' ends the cut piece had
 *  (lib/ref-citedby.ts counts the pages, the blank ones too). */
export function wvTightBlanks(t: string): string {
    return t.replace(LONG, (b) => {
        const cut = b.slice(RUN - 1), pages = cut.split("\f").length - 1;
        return b.slice(0, RUN - 1) + (pages ? "\f".repeat(Math.min(pages, PAGES)) : b.includes("\n") ? "\n" : " ");
    });
}
