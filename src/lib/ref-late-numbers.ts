// Numbers of a reference list that the text gives AFTER the entry they stand beside (chpdf140.2, 2026-12-22).
// A list that prints its numbers alone in the margin ("6", then the entry, indented; Chinese journals of mechanics
// do) can come out of Zotero's reading with each number behind its entry: "Huang TH. Stabilized ...", "6",
// "Li ML, ...", "7". Zotero then links each number to the entry AFTER it, and every entry shows the number of the
// one before: entry 7 as "6", a row with "18" alone, another with "30" alone.
// Where a number stands says whose it is: its line is its entry's first line.
// Pure: the list's items in reading order in, the entries out.

/** An item under the references heading, in reading order. */
export interface WvLnItem {
    text: string;
    /** Its boxes, [page, x1, y1, x2, y2]. */
    rects: number[][];
}

/** One entry: its number, the items of its text, and the item its number was printed in alone (-1: in its text). */
export interface WvLnEntry {
    n: number;
    num: number;
    items: number[];
    text: string;
}

/** A list this short is left as it was read. */
const MIN_ENTRIES = 5;
/** The largest difference, in points, between a number's top and its entry's first line's. */
const SAME_LINE = 2.5;
/** The largest space between a number and its entry. */
const MARGIN = 30;
/** Items without a number that go on one entry, at most. */
const MAX_MORE = 3;

const ALONE = /^\s*(\d{1,3})\s*$/;

/** Does the number `a` stand in the margin of `b`'s first line? */
function beside(a: WvLnItem | undefined, b: WvLnItem | undefined): boolean {
    if (!a || !b || !a.rects.length || !b.rects.length || ALONE.test(b.text)) return false;
    const n = a.rects[0], t = b.rects[0];
    return n[0] === t[0] && Math.abs(n[4] - t[4]) <= SAME_LINE && t[1] >= n[3] - 1 && t[1] - n[3] <= MARGIN;
}

/** The entries of `items`, each with the number it stands beside; null when the numbers are not read after their
 *  entries, or do not run 1, 2, 3, ... without a gap: the list is then read as before. */
export function wvLateNumbers(items: readonly WvLnItem[]): WvLnEntry[] | null {
    const own = new Map<number, { n: number; num: number }>();
    let after = 0, before = 0;
    items.forEach((it, i) => {
        const m = ALONE.exec(it.text);
        if (!m) return;
        if (beside(it, items[i - 1])) { after++; own.set(i - 1, { n: Number(m[1]), num: i }); }
        else if (beside(it, items[i + 1])) { before++; own.set(i + 1, { n: Number(m[1]), num: i }); }
    });
    if (after < MIN_ENTRIES || before > after / 4) return null;
    const out: WvLnEntry[] = [];
    let more: number[] = [];
    for (let i = 0; i < items.length; i++) {
        const t = items[i].text.replace(/\s+/g, " ").trim();
        if (!t || ALONE.test(t)) continue;
        const next = out.length + 1;
        let text = "", num = -1;
        const got = own.get(i);
        if (got) {
            if (got.n !== next) return null;
            text = t; num = got.num;
        }
        // Its number read into its text, at the end ("... 202: 106498 1") or, as printed, at the start.
        else if (new RegExp("\\s" + next + "$").test(t)) text = t.replace(/\s\d+$/, "");
        else if (new RegExp("^" + next + "\\s*\\p{L}", "u").test(t)) text = t.replace(/^\d+\s*/, "");
        else {
            more.push(i);
            continue;
        }
        if (more.length && !goOn(out, more, items)) return null;
        more = [];
        out.push({ n: next, num, items: [i], text });
    }
    // After the last entry: its rest when it has not ended, else what follows the list.
    if (more.length && out.length && /[\p{L},-]$/u.test(out[out.length - 1].text)) goOn(out, more.slice(0, 1), items);
    return out.length >= MIN_ENTRIES ? out : null;
}

/** The items `more` put on the last entry; false when they are no rest of it. */
function goOn(out: WvLnEntry[], more: number[], items: readonly WvLnItem[]): boolean {
    const last = out[out.length - 1];
    if (!last || more.length > MAX_MORE) return false;
    for (const i of more) {
        last.items.push(i);
        last.text += (/\p{L}-$/u.test(last.text) ? "" : " ") + items[i].text.replace(/\s+/g, " ").trim();
    }
    return true;
}
