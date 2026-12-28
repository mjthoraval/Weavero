// The Connections window's map at another size (src/lib/conn-size.ts), and that no size turns it (lib/conn-view.ts). Invented graphs.
import { expect } from "chai";
import { wvCrInside, wvCrOther } from "../../src/lib/conn-size";
import { wvCbRun } from "../../src/lib/ref-citedby";
import { wvCpFit, WV_CP_MOST } from "../../src/lib/conn-places";
import { wvCvDirsSteps, wvCvLayoutSteps, wvCvHalf } from "../../src/lib/conn-view";
import type { WvCdGraph } from "../../src/lib/conn-depth";

const N = WV_CP_MOST, SIZES = [[1483, 870], [900, 560], [600, 860], [420, 380]];
/** Paper 0 in the middle; eight groups that cite their own, and now and then another's. */
function graph(): { g: WvCdGraph; sub: number[]; s: Float64Array } {
    const l = Array.from({ length: N + 1 }, () => new Set<number>());
    let seed = 5;
    const rnd = (): number => (seed = seed * 16807 % 2147483647) / 2147483647, tie = (a: number, b: number): void => { if (a !== b) { l[a].add(b); l[b].add(a); } };
    for (let i = 1; i <= N; i++) { if (rnd() < 0.2) tie(0, i); for (let k = 0; k < 5; k++) { const grp = rnd() < 0.9 ? i % 8 : Math.floor(rnd() * 8); tie(i, 1 + (grp + 7) % 8 + 8 * Math.floor(rnd() * N / 8)); } }
    const off = new Int32Array(N + 2), to: number[] = [];
    l.forEach((s, i) => { to.push(...s); off[i + 1] = to.length; });
    return { g: { n: N + 1, off, to: Int32Array.from(to), way: new Uint8Array(to.length).fill(1) } as unknown as WvCdGraph, sub: Array.from({ length: N }, (_x, i) => i + 1), s: Float64Array.from({ length: N + 1 }, (_x, i) => (i ? 1 / i : 0)) };
}

describe("the map of the Connections window at another size (lib/conn-size.ts)", () => {
    it("round: every place keeps its direction and its share of the way out, the band its width; back at the first size it is the first map", () => {
        const was = { w: 1000, h: 600 }, S = { hub: { x: 500, y: 300 }, X: 456, Y: 248, flat: false, top: 0 }, o = wvCrOther(S, was, { w: 500, h: 900 });
        expect([o.hub.x, o.hub.y, o.X, o.Y]).to.deep.equal([250, 450, 206, 398]);
        for (const [x, y] of [[700, 310], [120, 420], [500, 60]]) {
            const p = o.at(x, y);
            expect((p.x - 250) / 206).to.be.closeTo((x - 500) / 456, 1e-9);
            expect((p.y - 450) / 398).to.be.closeTo((y - 300) / 248, 1e-9);
        }
        expect(o.at(500 + 456 + 20, 300, true).x).to.be.closeTo(250 + 206 + 20, 1e-9);
        const same = wvCrOther(S, was, was);
        expect(same.at(712.5, 101, false)).to.deep.equal({ x: 712.5, y: 101 });
        expect(same.r).to.equal(1);
        expect(wvCrOther(S, was, { w: 2000, h: 1200 }).r).to.equal(1);
        expect(wvCrOther(S, was, { w: 500, h: 300 }).r).to.equal(0.5);
    });
    it("by the years: the column of no year and the row above stay, the first year stays, the last keeps its distance to the edge, the lanes fill the height", () => {
        const o = wvCrOther({ hub: { x: 600, y: 330 }, X: 400, Y: 300, flat: true, top: 32 }, { w: 1000, h: 700 }, { w: 700, h: 500 });
        expect(o.at(84, 16)).to.deep.equal({ x: 84, y: 16 });
        expect(o.at(120, 40)).to.deep.equal({ x: 120, y: 40 });
        expect(o.at(986, 666)).to.deep.equal({ x: 686, y: 466 });
        const y = [60, 200, 201, 640].map((v) => o.at(300, v).y);
        expect(y).to.deep.equal(y.slice().sort((a, b) => a - b));
    });
    it("a word goes with its middle and stays inside the map", () => {
        expect(wvCrInside({ w: 80, h: 18 }, { x: 200, y: 100 }, { w: 400, h: 300 })).to.deep.equal({ x: 160, y: 91, w: 80, h: 18 });
        expect(wvCrInside({ w: 80, h: 18 }, { x: 395, y: -5 }, { w: 400, h: 300 })).to.deep.equal({ x: 318, y: 2, w: 80, h: 18 });
    });
    it("600 papers placed for four sizes: the same groups in the same order, no paper turned by more than what keeps dots apart", () => {
        const { g, sub, s } = graph(), dirs = wvCbRun(wvCvDirsSteps({ g, mid: 0, sub, colls: null, pos: "linked" })), ask = { g, mid: 0, s, sub, years: sub.map((i) => 1980 + i % 40), colls: null, year: 2000, dist: "ways" as const, dirs };
        const maps = SIZES.map(([w, h]) => { const fit = wvCpFit(N, w, h); return wvCbRun(wvCvLayoutSteps({ ...ask, pos: "linked", rad: sub.map((i) => fit * (i < 40 ? 10 : 4)), w, h })); });
        const turn = (L: typeof maps[0], i: number): number => Math.atan2(L.y[i] / L.Y, L.x[i] / L.X);
        for (const L of maps.slice(1)) {
            expect(L.ring).to.deep.equal(maps[0].ring);
            const off = sub.map((_p, i) => { const d = turn(L, i) - turn(maps[0], i); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI; }), far = off.filter((_d, i) => Math.hypot(L.x[i] / L.X, L.y[i] / L.Y) > 0.35).sort((a, b) => a - b);
            expect(far[Math.floor(far.length * 0.95)], "19 in 20").to.be.below(6);
            expect(far[far.length - 1], "the farthest").to.be.below(20);
        }
        const lanes = SIZES.map(([w, h]) => wvCbRun(wvCvLayoutSteps({ ...ask, pos: "time", rad: sub.map(() => 3), w, h })).lanes!);
        for (const l of lanes) expect(Array.from(l.top).sort((a, b) => a[1][0] - b[1][0]).map((x) => x[0])).to.deep.equal(Array.from(lanes[0].top).sort((a, b) => a[1][0] - b[1][0]).map((x) => x[0]));
    });
    it("a low map, with a band around it and without: every dot wholly inside, at once and while the window gets that size", () => {
        // 820 x 480 with the legend open: the map is 121 to 146 px high (2026-12-27: its dots were drawn past its border).
        for (const [w, h] of [[519, 146], [517, 121], [600, 90]]) for (const edge of [0, 32]) {
            const W = w - 2 * edge, H = h - 2 * edge, what = `${w} x ${h}, ${edge} px left free`;
            const half = wvCvHalf(W, H), o = wvCrOther({ hub: { x: 500, y: 300 }, X: 500 - edge - 12, Y: 300 - edge - 20, flat: false, top: 0 }, { w: 1000, h: 600 }, { w, h });
            for (const S of [half, o]) {
                expect(S.X, what).to.be.above(0);
                expect(S.Y, what).to.be.above(0);
                expect(S.X + edge, what).to.be.at.most(w / 2);
                expect(S.Y + edge, what).to.be.at.most(h / 2);
            }
        }
    });
});
