// The state of the References index (lib/ref-match.ts WvRefIndex) as a key: what was matched against it is matched again
// when it moved (people.ts _wvPeopleWorksMatched, citing.ts _wvCitingCited).

const refsIxNos = new WeakMap<object, number>();
let refsIxLast = 0;

/** The index's state in one word: the index object (a rebuild may start its `seq` again) and its changes; "" for none. */
export function refsIxKey(ix: { seq: number; items: { size: number } } | null): string {
    if (!ix) return "";
    let n = refsIxNos.get(ix);
    if (n === undefined) { n = ++refsIxLast; refsIxNos.set(ix, n); }
    return n + "." + ix.seq + "." + ix.items.size;
}
