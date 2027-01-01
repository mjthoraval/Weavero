// The band at the border of the Connections window's map (src/lib/conn-apart.ts): directions, free places, the years' lane.
import { assert } from "chai";
import { WV_CA_FROM, WV_CA_MOST, WV_CA_R, WV_CA_TO, WV_CA_WIDE, wvCaComes, wvCaLane, wvCaNear, wvCaOn, wvCaRound, wvCaShown, wvCaTurns } from "../../src/lib/conn-apart";
import { wvCuCome, wvCuFirst } from "../../src/lib/conn-cursor";

/** Links both ways, as the map's graph holds them. */
function graph(n: number, pairs: Array<[number, number]>): { n: number; off: Int32Array; to: Int32Array } {
    const l: number[][] = Array.from({ length: n }, () => []);
    for (const [a, b] of pairs) { l[a].push(b); l[b].push(a); }
    const off = new Int32Array(n + 1);
    l.forEach((x, i) => { off[i + 1] = off[i] + x.length; });
    return { n, off, to: Int32Array.from(l.flat()) };
}
const apart = (a: number, b: number): number => Math.abs(((a - b + 1.5) % 1) - 0.5);

/** Is the whole dot, its outline too, between the band's two edges around X, Y? */
const inside = ([x, y]: [number, number], X: number, Y: number): boolean => Array.from({ length: 48 }, (_x, k) => [x + (WV_CA_R + 0.65) * Math.cos(k * Math.PI / 24), y + (WV_CA_R + 0.65) * Math.sin(k * Math.PI / 24)])
    .every(([a, b]) => Math.hypot(a / (X + WV_CA_TO), b / (Y + WV_CA_TO)) < 1 && Math.hypot(a / (X + WV_CA_FROM), b / (Y + WV_CA_FROM)) > 1);

describe("lib/conn-apart", function () {
    it("the direction of the papers that cite it; through one more paper when none of them is placed; else one of its own, the same each time", function () {
        // 0, 1 to the right (0 and 0.1 of a turn), 2 to the left; 3 is cited by 0 and 1, 4 by 5 alone, which 2 is linked to; 6 by none.
        const g = graph(7, [[0, 3], [1, 3], [5, 4], [5, 2]]), at = (i: number): number | null => (i === 0 ? 0 : i === 1 ? 0.1 : i === 2 ? 0.5 : null);
        const [three, four, six] = wvCaTurns(g, [3, 4, 6], at);
        assert.closeTo(three, 0.05, 1e-9);
        assert.closeTo(four, 0.5, 1e-9);
        assert.isTrue(six >= 0 && six < 1);
        assert.deepEqual(wvCaTurns(g, [3, 4, 6], at), [three, four, six]);
    });
    it("as many as are ever drawn, all wanting one place: none on another, all outside the others and inside the map; one alone is where it belongs", function () {
        for (const [w, h] of [[400, 380], [900, 640], [1300, 460], [380, 700]]) {
            const X = w / 2 - 12 - WV_CA_WIDE, Y = h / 2 - 20 - WV_CA_WIDE, got = wvCaRound(Array.from({ length: WV_CA_MOST }, () => 0.2), X, Y);
            got.forEach(([x, y], i) => {
                assert.isAbove(Math.hypot(x / X, y / Y), 1.02);
                assert.isAtMost(Math.abs(x) + WV_CA_R, w / 2);
                assert.isAtMost(Math.abs(y) + WV_CA_R, h / 2);
                assert.isTrue(inside([x, y], X, Y), `${w}: ${i} wholly inside the band`);
                for (let k = 0; k < i; k++) assert.isAbove(Math.hypot(x - got[k][0], y - got[k][1]), 2 * WV_CA_R - 0.6, `${w}: ${k} and ${i}`);
            });
            const [[x, y]] = wvCaRound([0.2], X, Y);
            const mid = (WV_CA_FROM + WV_CA_TO) / 2;
            assert.isBelow(apart(Math.atan2(y / (Y + mid), x / (X + mid)) / (2 * Math.PI), 0.2), 0.01);
        }
    });
    it("in the band only what a paper of the map cites, from when that one is there; the search finds the others", function () {
        // 0, 1, 2: the nearest, in the order 2, 0, 1; 3 cited by 1 and 0, 4 by 1, 5 by 6, which is not among them; 7 cites 0: that is no reason.
        const rows: Array<[number, number, number]> = [[3, 1, 2], [3, 0, 2], [4, 1, 2], [5, 6, 2], [7, 0, 1]], off = new Int32Array(9);
        for (const [i] of rows) for (let k = i + 1; k < 9; k++) off[k]++;
        const g = { off, to: Int32Array.from(rows.map((r) => r[1])), way: Uint8Array.from(rows.map((r) => r[2])) }, comes = wvCaComes(g, [5, 4, 3, 7], [2, 0, 1]);
        assert.deepEqual(Array.from(comes), [[3, 2], [4, 3]]);
        assert.deepEqual([1, 2, 3, 600].map((n) => wvCaShown(comes, [5, 4, 3, 7], n)), [[], [3], [4, 3], [4, 3]], "as the list has them");
        assert.deepEqual([1, 2, 3, Infinity].map((n) => [5, 4, 3, 7].filter((i) => wvCaNear(comes, i, n))), [[], [3], [4, 3], [4, 3]], "one that none cites is in it at no number");
        assert.deepEqual(wvCaShown(comes, [4], 600), [4], "a filter");
        assert.deepEqual(wvCaShown(comes, [4, 3], 1, [4]), [4], "what one looks at stays");
    });
    it("those linked directly come before their turn, and what they cite with them: at each number, the band is what the papers drawn cite", function () {
        // 0 to 79 the strongest first, some of them linked directly to the center; 80 to 109 apart, each cited by two of them.
        const N = 80, order = Array.from({ length: N }, (_x, i) => i), direct = new Set([3, 40, 55, 61, 70, 71, 72, 78]), pass = Array.from({ length: 30 }, (_x, i) => N + i), by = pass.map((_x, i) => [(i * 37 + 11) % N, (i * 53 + 70) % N]);
        const rows: Array<[number, number, number]> = pass.flatMap((i, k) => by[k].map((b): [number, number, number] => [i, b, 2])), off = new Int32Array(N + 31);
        for (const [i] of rows) off[i + 1]++;
        for (let i = 0; i < N + 30; i++) off[i + 1] += off[i];
        const comes = wvCaComes({ off, to: Int32Array.from(rows.map((r) => r[1])), way: Uint8Array.from(rows.map((r) => r[2])) }, pass, wvCuCome(order, N, direct));
        let early = 0;
        for (let n = 1; n <= N; n++) {
            const drawn = new Set(wvCuFirst(order, n, direct)), want = pass.filter((_x, k) => by[k].some((b) => drawn.has(b)));
            assert.deepEqual(wvCaShown(comes, pass, n), want, String(n));
            if (want.join() !== pass.filter((_x, k) => by[k].some((b) => b < n)).join()) early++;
        }
        assert.isAbove(early, 10, "fixture: not the band of the strongest alone");
    });
    it("as many as are drawn, the first to come; those a filter lets in after them move none", function () {
        const comes = new Map(Array.from({ length: 300 }, (_x, i): [number, number] => [i, i + 1])), pass = Array.from({ length: 300 }, (_x, i) => 299 - i);
        assert.sameMembers(wvCaShown(comes, pass, 600), Array.from({ length: WV_CA_MOST }, (_x, i) => i));
        const one = wvCaShown(comes, pass, 600, [250]);
        assert.lengthOf(one, WV_CA_MOST);
        assert.include(one, 250, "what one looks at stays, however late it comes");
        const turns = Array.from({ length: 200 }, (_x, i) => (i * 0.37) % 0.4), few = wvCaRound(turns.slice(0, WV_CA_MOST), 600, 300);
        assert.deepEqual(wvCaRound(turns, 600, 300, WV_CA_MOST).slice(0, WV_CA_MOST), few);
    });
    it("more than there is room for: each still has a place", function () {
        const got = wvCaRound(Array.from({ length: 400 }, (_x, i) => i / 400), 100, 90);
        assert.lengthOf(got, 400);
        assert.isTrue(got.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
    });
    it("by the years: at its year where that is free, else a little later; none on another", function () {
        const got = wvCaLane([200, 100, 200, 200, 200], WV_CA_WIDE);
        assert.strictEqual(got[1][0], 100);
        assert.deepEqual(got.filter((p) => p[0] === 200).length, 2, "two rows");
        for (const [, y] of got) assert.isTrue(y - WV_CA_R - 0.65 > 0 && y + WV_CA_R + 0.65 < WV_CA_WIDE, "wholly inside");
        assert.closeTo((Math.min(...got.map((p) => p[1])) + Math.max(...got.map((p) => p[1]))) / 2, WV_CA_WIDE / 2, 1e-9, "on both sides of its middle");
    });
    it("a few: one row in the middle, around the others and by the years", function () {
        const [X, Y] = [500, 200];
        for (const [x, y] of wvCaRound([0, 0.1, 0.1, 0.35, 0.6, 0.9], X, Y)) assert.closeTo(Math.hypot(x / (X + (WV_CA_FROM + WV_CA_TO) / 2), y / (Y + (WV_CA_FROM + WV_CA_TO) / 2)), 1, 1e-9);
        assert.deepEqual(wvCaLane([10, 200, 205], 30).map((p) => p[1]), [15, 15, 15]);
    });
    it("by the years, many of the last ones: wholly inside the map, none on another, in the order of their years", function () {
        const W = 600, last = 586, inside = (got: Array<[number, number]>, w: number) => { for (const [x] of got) assert.isTrue(x - WV_CA_R - 0.65 > 0 && x + WV_CA_R + 0.65 < w, `${x} in ${w}`); };
        const clear = (got: Array<[number, number]>) => { for (let i = 0; i < got.length; i++) for (let k = 0; k < i; k++) assert.isAbove(Math.hypot(got[i][0] - got[k][0], got[i][1] - got[k][1]), 2 * WV_CA_R); };
        const three = wvCaLane([last, last, last], 30, W);
        inside(three, W); clear(three);
        const crowd = Array.from({ length: 40 }, (_x, i) => 540 + (i % 5) * 11.5), many = wvCaLane([100, ...crowd], 30, W);
        inside(many, W); clear(many);
        assert.strictEqual(many[0][0], 100, "far from them: at its year");
        for (const y of [...new Set(many.map((p) => p[1]))]) {
            const row = many.map((p, i) => ({ x: p[0], of: [100, ...crowd][i], y: p[1] })).filter((p) => p.y === y).sort((a, b) => a.x - b.x);
            for (let i = 1; i < row.length; i++) assert.isAtLeast(row[i].of, row[i - 1].of);
        }
        assert.deepEqual(wvCaLane([10, 200, 205], 30, W), wvCaLane([10, 200, 205], 30), "with room, nothing moves");
        // As many as are drawn, on a narrow map: closer to each other, still all of them on it.
        inside(wvCaLane(Array.from({ length: WV_CA_MOST }, () => 386), 30, 400), 400);
    });
    it("words touch the band when any part of them does: not inside it, not outside it; at any size", function () {
        const S = { x: 400, y: 300, X: 300, Y: 200 }, box = (x: number, y: number) => ({ x, y, w: 80, h: 18 });
        assert.isFalse(wvCaOn(box(360, 120), S), "above the middle, inside");
        assert.isFalse(wvCaOn(box(4, 4), S), "in the corner");
        assert.isTrue(wvCaOn(box(360, 74), S), "over the top");
        assert.isTrue(wvCaOn(box(640, 290), S), "its end over the right");
        // Longer than the band is wide, across it: no corner is in it.
        assert.isTrue(wvCaOn({ x: 60, y: 295, w: 80, h: 18 }, S), "across the left");
        assert.isTrue(wvCaOn({ x: 0, y: 0, w: 800, h: 600 }, S), "all over");
        assert.isFalse(wvCaOn(box(360, 75), S, 0.1), "drawn smaller, it is above the band");
        assert.isTrue(wvCaOn(box(360, 40), S, 2), "drawn larger, the band is farther out");
    });
    it("by the years, one on another: none", function () {
        const got = wvCaLane([200, 100, 200, 200, 200], WV_CA_WIDE);
        for (let i = 0; i < 5; i++) for (let k = 0; k < i; k++) assert.isAbove(Math.hypot(got[i][0] - got[k][0], got[i][1] - got[k][1]), 2 * WV_CA_R);
    });
});
