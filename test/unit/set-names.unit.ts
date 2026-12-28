// lib/set-names.ts: the works in no library, packed: found under the same keys, saying the same. Invented works.
import { expect } from "chai";
import { WvSlPacked, WvSlPacker, WvSnKeys } from "../../src/lib/set-names";
import { wvCbRun } from "../../src/lib/ref-citedby";
import type { WvSlCited } from "../../src/lib/set-lists";

const work = (i: number, by: number[]): WvSlCited => ({ key: "d:10.5555/wv-" + i, ids: [], by, inSet: false, att: 1730000000 + i, entry: i % 57, doi: i % 3 ? "10.5555/wv-" + i : "", first: "nórwood" + i, year: i % 4 ? 1950 + i % 75 : 0, head: "drops" + i });
function made(n: number): { names: Map<string, WvSlCited>; map: Set<WvSlCited>; all: WvSlCited[] } {
    const names: Map<string, WvSlCited> = new Map(), map: Set<WvSlCited> = new Set(), all: WvSlCited[] = [];
    for (let i = 0; i < n; i++) {
        const w = work(i, i % 5 ? [i, i + 7].slice(0, 1 + i % 2) : [i, i + 1, i + 2]);
        if (w.by.length > 2) map.add(w);
        all.push(w);
        for (const k of [w.key, "t:" + w.first + "|" + w.year + "|" + w.head, "p:" + i]) names.set(k, w);
    }
    return { names, map, all };
}
/** `names` packed, the works of `map` whole. */
function packed(names: Map<string, WvSlCited>, map: Set<WvSlCited>): WvSlPacked {
    const p = new WvSlPacker(names.size), at: Map<WvSlCited, number> = new Map();
    for (const w of names.values()) if (!at.has(w)) at.set(w, map.has(w) ? p.full(w) : p.part(w));
    for (const [k, w] of names) p.name(k, at.get(w)!);
    return wvCbRun(p.done());
}
const says = (w: WvSlCited | undefined): unknown => w && { ...w, key: "" };

describe("set-names: the works in no library, packed", () => {
    it("each work under each of its keys, as before; those of the map the same objects; none under another key", () => {
        const { names, map } = made(5000), p = packed(names, map);
        for (const [k, w] of names) {
            expect(says(p.get(k)), k).to.deep.equal(says(w));
            if (map.has(w)) expect(p.get(k)).to.equal(w);
        }
        for (let i = 0; i < 20000; i++) expect(p.get("d:10.5555/other-" + i)).to.equal(undefined);
    });
    it("a packed work is the same object each time, whatever the key", () => {
        const { names, map, all } = made(50), p = packed(names, map), w = all.find((x) => !map.has(x))!;
        expect(p.get(w.key)).to.equal(p.get("t:" + w.first + "|" + w.year + "|" + w.head)).and.not.equal(undefined);
    });
    it("no work at all; a text with a line's end in it", () => {
        expect(packed(new Map(), new Set()).get("d:x")).to.equal(undefined);
        const w = { ...work(1, [1]), first: "a\nb", head: "c\td" }, z = work(2, [2]), p: WvSlPacked = packed(new Map([["k", w], ["l", z]]), new Set());
        expect([p.get("k")!.first, p.get("k")!.head, p.get("l")!.first]).to.deep.equal(["a b", "c d", z.first]);
    });
});

describe("set-names: the keys numbered", () => {
    for (const size of [0, 9000]) it("as a Map of their texts numbers them, " + (size ? "its size said" : "grown on the way"), () => {
        const map: Map<string, number> = new Map(), keys = new WvSnKeys(size);
        const text = (i: number): string => ["d:10.5555/wv-" + i, "t:nórwood" + i % 700 + "|" + (1950 + i % 75) + "|drops" + i, "v:cole|" + i + "|" + i % 9][i % 3];
        // 9,000 keys, each three times: 1,023 fit before it grows, then 2,047, 4,095, 8,191.
        for (let i = 0; i < 27000; i++) {
            const k = text((i * 7919) % 9000);
            if (!map.has(k)) map.set(k, map.size + 1);
            expect(keys.num(k), k).to.equal(map.get(k));
        }
        expect(keys.size).to.equal(9000);
        for (const [k, n] of map) expect(keys.num(k)).to.equal(n);
        // The packed table takes them by their two numbers, and finds them by their text.
        const by = new WvSlPacker(9000), all = new WvSlPacker(9000);
        for (const p of [by, all]) for (let n = 1; n <= 9000; n++) p.part(work(n, [n]));
        for (const [k, n] of map) { by.nameAt(keys.a(n), keys.b(n), -n); all.name(k, -n); }
        const got = wvCbRun(by.done()).parts(), want = wvCbRun(all.done()).parts();
        expect([got.slots, got.marks]).to.deep.equal([want.slots, want.marks]);
    });
});
