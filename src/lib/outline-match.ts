// Which entry of an outline is the one a panel row stands for. The row may be
// older than the outline (a re-read, structure data that came in while its menu
// was open): its index alone then names another entry. Pure; tests:
// test/unit/outline-match.unit.ts.

/** What a row and a flattened outline entry have in common. */
export interface WvOlRowEntry { title?: string | null; indentLevel?: number; url?: unknown; href?: unknown; position?: unknown }

const text = (v: string | null | undefined) => (v == null ? "" : v);
const place = (e: WvOlRowEntry) => JSON.stringify([e.position || null, e.href || null, e.url || null]);
const page = (e: WvOlRowEntry) => {
    const p = e.position as { pageIndex?: unknown } | null | undefined;
    return p && Number.isInteger(p.pageIndex) ? p.pageIndex : null;
};

/** The index in `flat` of the entry `entry` stands for, -1 when it is not there
 *  or cannot be told from another. `index`: where the row had it, tried first,
 *  so entries alike in everything stay apart. Then the one entry with the same
 *  title and place; then the one with the same title on the same page (another
 *  source of the same outline gives other rectangles); then, for a row that has
 *  no page, the one with the same title. */
export function wvOlFindEntry(flat: WvOlRowEntry[], entry: WvOlRowEntry | null | undefined, index: number): number {
    if (!entry) return -1;
    const title = text(entry.title);
    const same = (e: WvOlRowEntry) => text(e.title) === title && place(e) === place(entry);
    const at = Number.isInteger(index) ? flat[index] : undefined;
    if (at && same(at)) return index;
    const matches = (test: (e: WvOlRowEntry) => boolean) => {
        const hits: number[] = [];
        flat.forEach((e, i) => { if (test(e)) hits.push(i); });
        return hits;
    };
    let hits = matches(same);
    if (!hits.length) {
        const pg = page(entry);
        const noPlace = pg === null && !entry.href && !entry.url;
        hits = matches((e) => text(e.title) === title && (noPlace || (pg !== null && page(e) === pg)));
        if (hits.length > 1 && hits.includes(index)) return index;
    }
    return hits.length === 1 ? hits[0] : -1;
}
