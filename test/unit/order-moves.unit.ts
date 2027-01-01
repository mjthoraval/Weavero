import { assert } from "chai";
import { wvOrderMoves } from "../../src/lib/order-moves";

const after = (now: string[], first: string[]): { list: string; moved: number } => {
    const l = now.slice(), moves = wvOrderMoves(now, first);
    for (const { node, before } of moves) { l.splice(l.indexOf(node), 1); l.splice(before === null ? l.length : l.indexOf(before), 0, node); }
    return { list: l.join(""), moved: moves.length };
};
/** Zotero's own way (itemDetails.js initPaneOrder): each put first, from the last on. */
const zotero = (now: string[], first: string[]): string => { let l = now.slice(); for (const x of first.slice().reverse()) l = [x, ...l.filter((y) => y !== x)]; return l.join(""); };

describe("lib/order-moves", () => {
    for (const [now, first, list, moved] of [
        ["abcdef", "abcdef", "abcdef", 0], ["abcdef", "abfcde", "abfcde", 1], ["abcdef", "bcdefa", "bcdefa", 1], ["abcdef", "fedcba", "fedcba", 5],
        ["xaby", "ab", "abxy", 1], ["abcd", "db", "dbac", 2], ["", "", "", 0],
    ] as Array<[string, string, string, number]>) it(`${now || "nothing"}, first ${first || "nothing"}: ${moved} moved`, () => {
        assert.deepEqual(after([...now], [...first]), { list, moved });
    });
    it("always the order Zotero's own way gives, and never more moves", () => {
        let seed = 7;
        const rnd = (n: number): number => (seed = (seed * 16807) % 2147483647) % n;
        const mix = (l: string[]): string[] => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
        for (let k = 0; k < 500; k++) {
            const now = mix([..."abcdefghijklmnop"].slice(0, 1 + rnd(16))), first = mix(now).slice(0, rnd(now.length + 1)), got = after(now, first);
            assert.equal(got.list, zotero(now, first), now.join("") + " first " + first.join(""));
            assert.isAtMost(got.moved, first.length);
        }
    });
});
