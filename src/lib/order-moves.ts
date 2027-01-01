// The fewest moves that put a list in another order. Pure; tests: test/unit/order-moves.unit.ts.

/** The moves that make `now`, the children of a parent, start with `first`, in that order, the others after them as they were: each is a
 *  child and the one it goes before (null: the end), to be done in this order. What is already in its place among them is not moved. */
export function wvOrderMoves<T>(now: readonly T[], first: readonly T[]): Array<{ node: T; before: T | null }> {
    const front = new Set(first), want = [...first, ...now.filter((x) => !front.has(x))], at = new Map(now.map((x, i) => [x, i]));
    // The longest part of `want` that `now` has in the same order stays.
    const best: number[] = [], from: number[] = [];
    want.forEach((x, i) => {
        best[i] = 1; from[i] = -1;
        for (let j = 0; j < i; j++) if (at.get(want[j])! < at.get(x)! && best[j] >= best[i]) { best[i] = best[j] + 1; from[i] = j; }
    });
    const stays = new Set<T>();
    for (let i = best.indexOf(Math.max(0, ...best)); i >= 0; i = from[i]) stays.add(want[i]);
    const moves: Array<{ node: T; before: T | null }> = [];
    for (let i = want.length - 1; i >= 0; i--) if (!stays.has(want[i])) moves.push({ node: want[i], before: i + 1 < want.length ? want[i + 1] : null });
    return moves;
}
