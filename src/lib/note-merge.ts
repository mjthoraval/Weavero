// A note changed in two places from one text: the words typed in the researcher's pane and not saved yet, and a change that
// comes from elsewhere meanwhile (a sync, another plugin). Used by modules/people-notetwice.ts; the parts of a text are its
// top-level blocks (a paragraph, a heading, a list), each as its HTML. Guard: test/unit/note-merge.unit.ts.

/** Where `to` differs from `from`: the parts `[start, end)` of `from` have become `parts`. */
function changed(from: readonly string[], to: readonly string[]): { start: number; end: number; parts: string[] } {
    let a = 0, z = 0;
    while (a < from.length && a < to.length && from[a] === to[a]) a++;
    while (z < from.length - a && z < to.length - a && from[from.length - 1 - z] === to[to.length - 1 - z]) z++;
    return { start: a, end: from.length - z, parts: to.slice(a, to.length - z) };
}

/** Both changes in one text: `mine`, made from `base`, and `now`, made from `was` (`base` and `was`: the same text, as the
 *  editor and as the database write it). Nothing of either is lost: where both changed the same part, the other's comes
 *  first and mine right after it. */
export function wvNoteMerge(base: readonly string[], mine: readonly string[], was: readonly string[], now: readonly string[]): string[] {
    const m = changed(base, mine), o = changed(was, now);
    const grown = o.parts.length - (o.end - o.start);
    // The two texts do not have the same parts: there is no telling where mine goes.
    if (base.length !== was.length) return [...now, ...m.parts];
    if (m.end < o.start || (m.end === o.start && m.start < m.end)) return [...now.slice(0, m.start), ...m.parts, ...now.slice(m.end)];
    if (m.start >= o.end && (m.start > o.start || o.start < o.end)) return [...now.slice(0, m.start + grown), ...m.parts, ...now.slice(m.end + grown)];
    const at = o.end + grown, add = m.parts.filter((p) => !o.parts.includes(p) && !base.slice(m.start, m.end).includes(p));
    return [...now.slice(0, at), ...add, ...now.slice(at)];
}

/** Whether the words of `mine` that `base` does not have are in `now`: another text already made from them. */
export function wvNoteHolds(base: readonly string[], mine: readonly string[], now: readonly string[]): boolean {
    const words = (html: string) => html.replace(/<[^>]*>/g, "").trim();
    const mines = changed(base, mine).parts.map(words).filter(Boolean);
    return mines.length > 0 && mines.every((w) => now.some((n) => words(n).includes(w)));
}
