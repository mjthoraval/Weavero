// The row of a reference in the list of now, by the reference itself: a mark in the PDF's margin was drawn from the list as it was,
// and in a list read again its place can be another reference's (refs.ts; 31 Dec 2026).

/** The row of `own` among `rows`: the same entry, else one printed with the same words, else null (it is in the list no more). */
export function wvRefRowOf<T extends { entry: { text: string } }>(rows: T[] | null | undefined, own: { text: string } | null | undefined): T | null {
    if (!rows || !own) return null;
    return rows.find((r) => r.entry === own) || rows.find((r) => r.entry.text === own.text) || null;
}
