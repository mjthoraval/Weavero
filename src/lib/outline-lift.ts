// An outline entry deleted: the entries under it stay and take its place (MJT's review, 2026-12-26). The outline is a flat
// list in reading order, each entry with its level: an entry's children are the ones after it that are deeper. Taken out
// alone, "Chapter 2" left 2.1 and 2.2 under Chapter 1. Pure; tests: test/unit/outline-lift.unit.ts.

const levelOf = (e: { indentLevel?: number | null }) => Number(e.indentLevel) || 0;

/** Takes `entries[at]` out. Its children go to its level, what is under each of them moving with it; the entries that were
 *  not under it are untouched. A level the outline skips (0, then 2) is closed on the way. */
export function wvOlRemoveLifting(entries: { indentLevel?: number | null }[], at: number): void {
    const gone = entries[at];
    if (!gone) return;
    const base = levelOf(gone);
    let child = Infinity;
    for (let i = at + 1; i < entries.length && levelOf(entries[i]) > base; i++) {
        const level = levelOf(entries[i]);
        if (level < child) child = level;
        entries[i].indentLevel = level - (child - base);
    }
    entries.splice(at, 1);
}
