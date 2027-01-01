// A numbered list's item that opens with 1 while a list is going on: the start of another list, or a line cut off the entry before
// it -- an issue ("... J. Snow 12" / "(1), 45-67 (1988)."), an edition ("1. Auflage, Springer, 1988.")? Taken for a start, it lost
// that list one entry or all that followed (rolling review I1, 2026-12-27). The numbers after it say: the going list's next one, or
// one it has passed. Where none follows, pages or a year right after the 1. Pure: no Zotero here. Used by lib/ref-list.ts detectIn.

/** What is read of a label: its number, its form, the text after it. */
interface Label { n: number; kind: string; rest: string }

/** How many items after it are asked for their number: an entry's lines are few. */
const AHEAD = 8;

const YEAR = "(?:1[5-9]|20)\\d\\d[a-z]?";
/** What stands after an issue: ", 45", ": 45", "45-67.", "45 (1988)", "(1988) 45", "L12 (1988)", "1988.",
 *  ", e8694 (2010)", ", eaaw1234". Not "3D ...", "100 years",
 *  "10-20 GHz", "1950-1990, a history", "1984: ...", which open a title. */
const PAGES = new RegExp("^(?:[,;:]\\s*\\(?(?:pp?\\.\\s*)?(?:[A-Z]?|[A-Za-z]{1,4}(?=\\d{3}))\\d|(?:pp?\\.\\s*)?[A-Z]?\\d+(?:\\s?[-–—]\\s?[A-Z]?\\d+)?\\s*(?:\\(" + YEAR + "\\)|,\\s*" + YEAR + "\\b|\\.?$)"
    + "|\\(" + YEAR + "\\)\\s*(?:,\\s*)?(?:pp?\\.\\s*)?[A-Z]?\\d|\\d+\\s?[-–—]\\s?\\d+\\s*[.,;]\\s*(?:$|[(\\d]|doi\\b|https?:))");

/** Does the text after a number read as an issue's: pages, a year? */
export const wvRefPagesNext = (rest: string): boolean => PAGES.test(rest);

/** Is the item labelled `one` (its number is 1) a line of the entry before it? `run`: the list going on, its form and last number;
 *  `next`: the labels of the items after it, in order, null for one that has none; it ends where the list must. */
export function wvRefWrappedOne(one: Label, run: { kind: string; last: number }, next: Iterable<Label | null>): boolean {
    let seen = 0;
    for (const l of next) {
        if (++seen > AHEAD) break;
        // Another issue, of the next entry.
        if (!l || wvRefPagesNext(l.rest)) continue;
        // Either's: the going list's next number, and as many items from the 1 as a new list has there, or more, some of them
        // lines ("1 2", "1", one whose number was not read, "3"; after a list of one, a 2).
        const goes = l.kind === run.kind && l.n === run.last + 1;
        if (goes && l.kind === one.kind && seen >= run.last) break;
        if (goes) return true;
        // A number the going list has passed: a new list's, its 2 perhaps not read.
        if (l.kind === one.kind && l.n > 1 && l.n <= Math.max(2, run.last)) return false;
    }
    return wvRefPagesNext(one.rest);
}

interface Block { type?: string; content?: unknown }
const block = (b: unknown): Block | null => (b && typeof b === "object" ? b as Block : null);

/** The labels of the items after the one at `here` (its block, its place in a list) in a document's `content`, up to a heading.
 *  `passed`: the blocks a list goes on over (page furniture). */
export function* wvRefLabelsAfter(content: readonly unknown[], here: { block: number; item: number }, passed: (b: Block) => boolean, label: (b: Block) => Label | null): Generator<Label | null> {
    for (let i = here.block, from = here.item + 1; i < content.length; i++, from = 0) {
        const b = block(content[i]);
        if (!b || (i > here.block && passed(b))) continue;
        if (b.type === "heading") return;
        const items = b.type === "list" && Array.isArray(b.content) ? b.content as unknown[] : [b];
        for (let k = from; k < items.length; k++) { const it = block(items[k]); if (it) yield label(it); }
    }
}
