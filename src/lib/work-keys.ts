// The works in no library, told apart by what the reference lists print of them (set-lists.ts, citegraph-build.ts). Pure.
//
// Not in same-work.ts: that one is in the fingerprints of the kept matches and outlines (zotero-plugin.config.ts), all made again when it
// changes, and none of them asks anything of this.

import { wvSwOneDoi } from "./same-work";
import { WvSnKeys } from "./set-names";

/** Entries joined into works by the keys they print together (citegraph-build.ts wvCgEntryKeys, its DOI, "d:", first). A title or a
 *  place that goes with two DOIs of two works says of neither: it joins nothing ("Part 1" and "Part 2" of one year start alike).
 *  Every entry is `add`ed, then `join`ed, then asked `of`. Each key is a number (`num`, from 1; `text` is the key): a library
 *  prints a million of them, several times each. `size`: so many are awaited. */
export function wvSwKeys(size = 0) {
    const nums = new WvSnKeys(size), texts: string[] = [""], up: number[] = [0], blind: boolean[] = [false], dois: Array<string[] | null> = [null], goes: Array<string[] | null> = [null];
    const apart = (a: string[] | null, b: string[] | null): boolean => !!a && !!b && a.some((x) => b.some((y) => x !== y && !wvSwOneDoi(x, y)));
    const find = (k: number): number => {
        let r = k;
        while (up[r]) r = up[r];
        for (let y = k; y !== r;) { const x = up[y]; up[y] = r; y = x; }
        return r;
    };
    return {
        num: (k: string): number => {
            const n = nums.num(k);
            if (n === texts.length) { texts.push(k); up.push(0); blind.push(false); dois.push(null); goes.push(null); }
            return n;
        },
        text: (n: number): string => texts[n],
        /** The two numbers it is found by. */
        a: (n: number): number => nums.a(n),
        b: (n: number): number => nums.b(n),
        /** How many keys there are: 1 to this. */
        get size(): number { return texts.length - 1; },
        find,
        add(ks: number[]): void {
            if (!ks.length || !texts[ks[0]].startsWith("d:")) return;
            let l = dois[ks[0]];
            if (!l) dois[ks[0]] = l = [texts[ks[0]].slice(2)];
            for (let i = 1; i < ks.length; i++) {
                const k = ks[i], had = goes[k];
                if (blind[k]) continue;
                if (!had) goes[k] = l;
                else if (had === l) continue;
                else if (apart(had, l)) blind[k] = true;
                // Not the list a DOI has of its own.
                else if (!had.includes(l[0])) goes[k] = [...had, l[0]];
            }
        },
        join(ks: number[]): void {
            let a = 0;
            for (const k of ks) {
                if (blind[k]) continue;
                if (!a) { a = k; continue; }
                const x = find(a), y = find(k);
                if (x === y) continue;
                const dx = dois[x], dy = dois[y];
                // An entry without a DOI whose title is one work's and its place another's.
                if (apart(dx, dy)) continue;
                const [lo, hi] = texts[x] < texts[y] ? [x, y] : [y, x];
                up[hi] = lo;
                if (dx || dy) dois[lo] = dx && dy ? Array.from(new Set([...dx, ...dy])) : dx || dy;
            }
        },
        of(ks: number[]): number { for (const k of ks) if (!blind[k]) return find(k); return find(ks[0]); },
    };
}
