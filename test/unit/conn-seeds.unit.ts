// lib/conn-seeds.ts: several papers in the center of the Connections map -- on INVENTED graphs.
import { expect } from "chai";
import { wvCbRun } from "../../src/lib/ref-citedby";
import type { WvCdGraph } from "../../src/lib/conn-depth";
import { wvCpStrengthSteps, wvCpTouching } from "../../src/lib/conn-places";
import { WV_CV_DISTS, WV_CV_POSITIONS, wvCvBaseSteps, wvCvHalf, wvCvLayoutSteps } from "../../src/lib/conn-view";
import type { WvCvAsk } from "../../src/lib/conn-view";
import type { WvCsAsked } from "../../src/lib/conn-seeds";
import { WV_CS_MOST, WV_CS_NAME_W, wvCsAdd, wvCsAsk, wvCsBaseSteps, wvCsCloserThan, wvCsDirect, wvCsDrop, wvCsHeights, wvCsHistGone, wvCsIds, wvCsKey, wvCsLayoutSteps, wvCsLinks, wvCsMiddle, wvCsOnce, wvCsStrengthSteps } from "../../src/lib/conn-seeds";
import type { WvCsBox } from "../../src/lib/conn-seeds";

/** `pairs`: who cites whom. */
function graph(n: number, pairs: Array<[number, number]>): WvCdGraph {
    const l = Array.from({ length: n }, () => new Map<number, number>()), put = (a: number, b: number, w: number) => { l[a].set(b, (l[a].get(b) || 0) | w); };
    for (const [a, b] of pairs) if (a !== b) { put(a, b, 1); put(b, a, 2); }
    const off = new Int32Array(n + 1), all = l.map((m) => Array.from(m).sort((a, b) => a[0] - b[0]));
    all.forEach((s, i) => { off[i + 1] = off[i] + s.length; });
    return { n, ids: l.map((_, i) => [i + 1000]), at: new Map(l.map((_, i) => [i + 1000, i])), outAt: new Map(), off, to: Int32Array.from(all.flatMap((s) => s.map((x) => x[0]))), way: Uint8Array.from(all.flatMap((s) => s.map((x) => x[1]))) };
}
const chance = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** `n` papers in `k` subjects, each citing `m` others, nine in ten of its own subject. */
function library(n: number, k: number, m: number, seed = 5): WvCdGraph {
    const r = chance(seed), pairs: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = r() < 0.9 ? Math.floor(r() * n / k) * k + i % k : Math.floor(r() * n); if (o < n) pairs.push([i, o]); }
    return graph(n, pairs);
}
const strength = (g: WvCdGraph, seeds: number[], far = false) => wvCbRun(wvCsStrengthSteps(g, seeds, far));
const deg = (g: WvCdGraph, a: number) => g.off[a + 1] - g.off[a], links = (g: WvCdGraph, a: number) => Array.from(g.to.slice(g.off[a], g.off[a + 1]));
/** The rule, walked way by way: from one seed, through none of the others. */
function walked(g: WvCdGraph, seeds: number[], from: number): number[] {
    const out = Array.from({ length: g.n }, () => 0);
    const go = (path: number[], w: number): void => {
        const i = path[path.length - 1];
        if (path.length > 1) out[i] += w;
        if (path.length === 4) return;
        for (const j of links(g, i)) if (!path.includes(j) && !seeds.includes(j)) go([...path, j], path.length > 1 ? w / Math.sqrt(deg(g, i)) : w);
    };
    go([from], 1);
    return out;
}
const ask = (g: WvCdGraph, seeds: number[], most = 300, more: Partial<WvCvAsk> = {}): WvCvAsk => {
    const b = wvCbRun(wvCsBaseSteps(g, seeds, most)), sub = b.order.slice(0, most);
    return { g, mid: seeds[0], s: b.s, sub, rad: sub.map((i) => Math.min(9.5, 2.4 + deg(g, i) / 6)), years: sub.map((i) => (i % 17 ? 1980 + i % 45 : 0)), colls: sub.map((i) => i % 5 - 1), dist: "ways", pos: "linked", year: 2009, w: 668, h: 472, ...more };
};

describe("lib/conn-seeds -- one seed is today's map", () => {
    const graphs: Array<[string, WvCdGraph, number]> = [["a library", library(900, 6, 5), 7], ["another", library(300, 3, 3, 9), 40], ["few papers", graph(9, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6]]), 0], ["linked to nothing", graph(4, [[1, 2]]), 0]];
    it("the same numbers, near and far", () => {
        for (const [name, g, c] of graphs) for (const most of [5, 300, 600]) expect(wvCbRun(wvCsBaseSteps(g, [c], most)), name).to.deep.equal(wvCbRun(wvCvBaseSteps(g, c, most)));
    });
    it("the same places, whatever the distance and the position mean", () => {
        for (const [name, g, c] of graphs) for (const dist of WV_CV_DISTS) for (const pos of WV_CV_POSITIONS) {
            const a = ask(g, [c], 200, { dist, pos });
            expect(wvCbRun(wvCsLayoutSteps(a, [c], [2009], 0.4)), [name, dist, pos].join()).to.deep.equal(wvCbRun(wvCvLayoutSteps(a)));
        }
    });
    it("the way for several gives one seed those numbers too", () => {
        const g = graphs[0][1], a = strength(g, [7]), b = wvCbRun(wvCpStrengthSteps(g, 7, false));
        for (let i = 0; i < g.n; i++) expect(a[i]).to.be.closeTo(b[i], 1e-9 * (1 + b[i]));
    });
    it("in the middle, with the hole of today", () => { expect(wvCsMiddle([300], 130, 322, 216)).to.deep.equal({ spots: [{ x: 0, y: 0, r: 15, name: null }], label: null, hole: 0.1 }); });
});

describe("lib/conn-seeds -- how close a paper is to several", () => {
    it("the ways from each seed, through no other, each seed with the same say", () => {
        for (const seed of [1, 2, 3, 4]) {
            const r = chance(seed), g = graph(13, Array.from({ length: 28 }, () => [Math.floor(r() * 13), Math.floor(r() * 13)])), seeds = [0, 1, 2], w = seeds.map((c) => walked(g, seeds, c)), T = w.map((l) => l.reduce((a, b) => a + b, 0)), s = strength(g, seeds), all = T.reduce((a, b) => a + b, 0) / 3;
            for (let i = 0; i < 13; i++) expect(s[i], `graph ${seed}, paper ${i}`).to.be.closeTo(i < 3 ? 0 : all * w.reduce((a, l, k) => a + (T[k] ? Math.sqrt(l[i] / T[k]) : 0), 0) ** 2, 1e-9);
        }
    });
    it("linked to two seeds: nearer than linked as strongly to one", () => {
        // 0 and 1 are the seeds, with three papers each; 8 has one way to each, 9 two to 0, 10 two to 1.
        const g = graph(11, [[0, 2], [0, 3], [0, 4], [1, 5], [1, 6], [1, 7], [2, 8], [5, 8], [3, 9], [4, 9], [6, 10], [7, 10]]), s = strength(g, [0, 1]), one = [0, 1].map((c) => walked(g, [0, 1], c));
        expect(one[0][8] + one[1][8]).to.be.at.most(one[0][9] + 1e-9);
        expect(s[8]).to.be.above(s[9]);
        expect(s[9]).to.be.closeTo(s[10], 1e-9);
        expect(s[9], "still on the map").to.be.above(0);
        const direct = strength(graph(7, [[0, 2], [1, 2], [0, 3], [1, 4]]), [0, 1]);
        expect(direct[2], "cited by both").to.be.above(direct[3]);
    });
    it("a seed with few links is seen beside one with many", () => {
        const r = chance(4), pairs: Array<[number, number]> = Array.from({ length: 200 }, (_, i) => [0, 2 + i]);
        for (let i = 0; i < 600; i++) pairs.push([2 + Math.floor(r() * 200), 2 + Math.floor(r() * 200)]);
        for (let i = 0; i < 8; i++) { pairs.push([1, 210 + i]); for (let j = 0; j < 4; j++) pairs.push([210 + i, 220 + Math.floor(r() * 30)]); }
        const g = graph(260, pairs), s = strength(g, [0, 1]), first = Array.from(s.keys()).sort((a, b) => s[b] - s[a]).slice(0, 50);
        expect(first.filter((i) => i >= 210 && i < 218)).to.have.length(8);
        expect(first.filter((i) => i < 210).length).to.be.above(10);
    });
    it("the order they were added in changes nothing", () => {
        const g = library(400, 4, 4), a = strength(g, [3, 50, 121]), b = strength(g, [121, 3, 50]);
        for (let i = 0; i < g.n; i++) expect(a[i]).to.be.closeTo(b[i], 1e-9 * (1 + a[i]));
    });
    it("a seed linked to nothing, or to another seed alone, says nothing", () => {
        const g = graph(8, [[0, 1], [0, 2], [2, 3], [0, 4]]), order = (s: Float64Array) => [1, 2, 3].sort((a, b) => s[b] - s[a] || a - b);
        expect(order(strength(g, [0, 7]))).to.deep.equal(order(strength(g, [0])));
        const s = strength(g, [0, 4]);
        expect([s[0], s[4]]).to.deep.equal([0, 0]);
        expect(s[1]).to.be.above(0);
        expect(Array.from(strength(g, [6, 7])).every((v) => v === 0)).to.equal(true);
    });
    it("too few within three links: the further ones after them; the links of the shortest way to any seed", () => {
        const g = graph(14, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [10, 11]]), b = wvCbRun(wvCsBaseSteps(g, [0, 10], 100));
        expect(Array.from(b.reach)).to.deep.equal([0, 1, 2, 3, 4, 5, 6, 7, -1, -1, 0, 1, -1, -1]);
        expect(b.order.slice(-4)).to.deep.equal([4, 5, 6, 7]);
        expect(b.order).to.have.length(8);
        expect(b.s[4]).to.be.within(1e-12, 1e-5);
        expect(b.s[4]).to.be.below(b.s[3]);
        expect(wvCbRun(wvCsBaseSteps(g, [0, 10], 3)).s[4], "enough within three").to.equal(0);
        expect(wvCbRun(wvCsBaseSteps(g, [0, 10], 10)).s[4], "four within three links, ten asked for").to.be.above(0);
        expect(Array.from(b.cited.slice(0, 3))).to.deep.equal([0, 1, 1]);
        // Half of the walk starts on 12, linked to nothing, and starts again: (0.2 + 0.8 r) / 2 = r on each seed, 1/6 against 0.2 for one.
        expect(strength(g, [0, 12], true)[4] / strength(g, [0], true)[4]).to.be.closeTo(5 / 6, 0.01);
    });
});

describe("lib/conn-seeds -- the seeds in the middle", () => {
    const X = 322, Y = 216, meets = (a: WvCsBox, b: WvCsBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, circle = (s: { x: number; y: number; r: number }): WvCsBox => ({ x: s.x - s.r - 3, y: s.y - s.r - 3, w: 2 * s.r + 6, h: 2 * s.r + 6 });
    it("two to six: each with its name beside it, nothing on another, all of it in the hole", () => {
        for (let n = 2; n <= 6; n++) {
            const m = wvCsMiddle([80, 95, 60, 88, 109, 72].slice(0, n), 130, X, Y), boxes = m.spots.flatMap((s) => [circle(s), s.name!]);
            expect(m.label).to.equal(null);
            boxes.forEach((a, i) => boxes.forEach((b, j) => { if (i < j) expect(meets(a, b), `${n}: ${i} and ${j}`).to.equal(false); }));
            for (const b of boxes) for (const x of [b.x, b.x + b.w]) for (const y of [b.y, b.y + b.h]) expect(Math.hypot(x / X, y / Y)).to.be.below(m.hole);
            expect(m.hole).to.be.within(0.2, 0.42);
            expect(m.spots.reduce((a, s) => a + s.y, 0), "around the middle").to.be.closeTo(0, 1e-9);
        }
        expect(wvCsMiddle([400, 20], 130, X, Y).spots[0].name!.w, "a long name is cut").to.equal(WV_CS_NAME_W);
    });
    it("a seed keeps its place: half a line at most when another comes or goes", () => {
        for (let n = 2; n < 6; n++) {
            const a = wvCsMiddle(Array.from({ length: n }, () => 80), 130, X, Y).spots, b = wvCsMiddle(Array.from({ length: n + 1 }, () => 90), 130, X, Y).spots;
            a.forEach((s, i) => { expect(b[i].x).to.equal(s.x); expect(Math.abs(b[i].y - s.y)).to.equal(12); });
            // The first one goes: the others close up.
            a.forEach((s, i) => { expect(Math.abs(b[i + 1].y - s.y)).to.equal(12); });
        }
    });
    it("seven to twenty: rows of five, no names, how many there are under them", () => {
        for (let n = 7; n <= WV_CS_MOST; n++) {
            const m = wvCsMiddle(Array.from({ length: n }, () => 80), 130, X, Y), boxes = [...m.spots.map(circle), m.label!];
            expect(m.spots.every((s) => !s.name)).to.equal(true);
            boxes.forEach((a, i) => boxes.forEach((b, j) => { if (i < j) expect(meets(a, b), `${n}: ${i} and ${j}`).to.equal(false); }));
            for (const b of boxes) expect(Math.hypot((Math.abs(b.x + b.w / 2) + b.w / 2) / X, (Math.abs(b.y + b.h / 2) + b.h / 2) / Y)).to.be.below(m.hole);
            expect(m.hole).to.be.below(0.4);
        }
        const [a, b] = [8, 9].map((n) => wvCsMiddle(Array.from({ length: n }, () => 80), 130, X, Y).spots);
        expect(b.slice(0, 8), "one more in the same row moves nobody").to.deep.equal(a);
    });
    it("no room for names on a small map: rows, and half of the map left to the papers", () => {
        const m = wvCsMiddle([80, 80, 80, 80, 80], 130, 130, 90);
        expect([m.spots.length, m.spots[0].name, !!m.label]).to.deep.equal([5, null, true]);
        expect(m.hole).to.be.at.most(0.5);
        expect(m.spots[2].x, "a short row is in the middle").to.equal(0);
        expect(wvCsMiddle([80, 80], 130, 60, 60).hole).to.equal(0.5);
        expect(wvCsMiddle([], 130, X, Y).spots).to.have.length(0);
    });
    it("by the years: one above the other in their order, inside the map", () => {
        expect([wvCsHeights(1, 472), wvCsHeights(3, 472)]).to.deep.equal([[219], [195, 219, 243]]);
        const l = wvCsHeights(20, 300);
        expect(l[0]).to.be.at.least(20);
        expect(l[19]).to.be.at.most(300 - 34 - 20);
        l.forEach((y, i) => { if (i) expect(y).to.be.above(l[i - 1]); });
    });
});

describe("lib/conn-seeds -- the papers around several", () => {
    const g = library(1500, 6, 5), { X, Y } = wvCvHalf(668, 472);
    for (const seeds of [[3, 10], [3, 10, 200, 401, 77, 902], Array.from({ length: 20 }, (_, i) => 5 + 31 * i)]) it(seeds.length + ": nobody in the middle, the nearest closest to it, few dots on another", () => {
        const m = wvCsMiddle(seeds.map(() => 88), 130, X, Y), a = ask(g, seeds), L = wvCbRun(wvCsLayoutSteps(a, seeds, [], m.hole)), at = a.sub.map((_, i) => Math.hypot(L.x[i] / X, L.y[i] / Y));
        expect(a.sub.some((i) => seeds.includes(i))).to.equal(false);
        for (const v of at) expect(v).to.be.within(m.hole - 1e-9, 1.0001);
        const mean = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length;
        expect(mean(at.slice(0, 50))).to.be.below(mean(at.slice(125, 175)));
        expect(mean(at.slice(125, 175))).to.be.below(mean(at.slice(250)));
        expect(wvCpTouching(L.x, L.y, a.rad)).to.be.at.most(9);
        // As many papers for the same area, near the middle and far from it.
        const r = Math.sqrt((1 + m.hole ** 2) / 2);
        expect(at.filter((v) => v < r).length / at.length).to.be.within(0.42, 0.58);
        expect(L.sub.every((p, i) => L.at.get(p) === i)).to.equal(true);
    });
    it("the other meanings: groups given, the nearest seed's year, time", () => {
        const seeds = [3, 10, 200], lay = (more: Partial<WvCvAsk>, years = [1990, 2020, 0]) => { const a = ask(g, seeds, 200, more); return { a, L: wvCbRun(wvCsLayoutSteps(a, seeds, years, 0.3)) }; };
        const c = lay({ pos: "collection" });
        expect(c.L.none).to.equal(200);
        c.a.colls!.forEach((k, i) => { expect(c.L.grp[i] === 200).to.equal(k < 0); expect(c.L.grp[i]).to.equal(c.L.grp[c.a.colls!.indexOf(k)]); });
        expect(new Set(c.L.grp).size, "four collections, and none").to.equal(5);
        expect(lay({}).L.none, "no groups by collection unless asked").to.equal(-1);
        const t = lay({ pos: "together" }), one = wvCbRun(wvCvLayoutSteps(t.a));
        expect([t.L.grp, t.L.none]).to.deep.equal([one.grp, one.none]);
        const y = lay({ dist: "years" }), far = (i: number) => Math.hypot(y.L.x[i] / X, y.L.y[i] / Y), off = (i: number) => (y.a.years[i] ? Math.min(Math.abs(y.a.years[i] - 1990), Math.abs(y.a.years[i] - 2020)) : 99);
        const same = y.a.sub.map((_, i) => i).filter((i) => off(i) <= 1), other = y.a.sub.map((_, i) => i).filter((i) => off(i) >= 12);
        expect(Math.max(...same.map(far))).to.be.below(Math.min(...other.map(far)));
        const no = wvCbRun(wvCsLayoutSteps(y.a, seeds, [0, 0, 0], 0.3));
        expect(no.x.every((v) => Number.isFinite(v)), "no year known").to.equal(true);
        expect(no).to.deep.equal(wvCbRun(wvCsLayoutSteps(y.a, seeds, [], 0.3)));
        const time = lay({ pos: "time", dist: "none" });
        expect(time.L).to.deep.equal(wvCbRun(wvCvLayoutSteps({ ...time.a, year: 2020 })));
    });
    it("the distance without a meaning: as many papers for the same area, whatever their links; each group's all along the way out", () => {
        for (const seeds of [[3, 10], [3, 10, 200, 401, 77]]) for (const pos of ["linked", "collection"] as const) {
            const what = seeds.length + ", " + pos, a = ask(g, seeds, 200, { pos }), hole = 0.3, lay = (dist: WvCvAsk["dist"]) => wvCbRun(wvCsLayoutSteps({ ...a, dist }, seeds, [], hole));
            const ways = lay("ways"), none = lay("none"), far = (L: typeof none): number[] => a.sub.map((_, i) => Math.hypot(L.x[i] / X, L.y[i] / Y)), at = far(none), was = far(ways);
            const mean = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length;
            expect(mean(was.slice(0, 50)) + 0.1, what + ": by the links, the nearest first").to.be.below(mean(was.slice(150)));
            expect(Math.abs(mean(at.slice(0, 50)) - mean(at.slice(150))), what + ": without a meaning").to.be.below(0.1);
            for (const v of at) expect(v, what).to.be.within(hole - 1e-9, 1.0001);
            expect(at.filter((v) => v < Math.sqrt((1 + hole ** 2) / 2)).length / at.length, what).to.be.within(0.38, 0.62);
            expect(none.grp, what + ": the groups are the same").to.deep.equal(ways.grp);
            expect(wvCpTouching(none.x, none.y, a.rad), what).to.be.at.most(9);
        }
    });
    it("no paper, one paper", () => {
        const lone = graph(5, [[0, 1]]);
        for (const [h, n] of [[lone, 0], [graph(5, [[0, 1], [0, 3]]), 1]] as Array<[WvCdGraph, number]>) { const L = wvCbRun(wvCsLayoutSteps(ask(h, [0, 1]), [0, 1], [], 0.3)); expect(L.x).to.have.length(n); expect(Array.from(L.x).every((v) => Number.isFinite(v))).to.equal(true); }
    });
    it("in short steps on 12,000 papers with five seeds", () => {
        const big = library(12000, 20, 6), st = wvCsStrengthSteps(big, [1, 2, 3, 4, 5], true);
        let worst = 0;
        for (;;) { const t = Date.now(), r = st.next(); worst = Math.max(worst, Date.now() - t); if (r.done) break; }
        expect(worst, "longest step").to.be.below(50);
    });
});

describe("lib/conn-seeds -- one paper and the seeds", () => {
    // Seeds 0, 1, 2. 0 cites 3; 4 cites 0 and 1; 3 cites 5, 6 cites 5 and 1; 0 cites 1; 2 and 7 cite each other.
    const g = graph(10, [[0, 3], [4, 0], [4, 1], [3, 5], [6, 5], [6, 1], [0, 1], [2, 7], [7, 2], [1, 8], [8, 9]]), seeds = [0, 1, 2];
    it("which seeds, directly or through which papers, the most linked first", () => {
        expect(wvCsLinks(g, seeds, 4)).to.deep.equal([{ seed: 0, way: 2, through: [] }, { seed: 1, way: 2, through: [] }]);
        expect(wvCsLinks(g, seeds, 5)).to.deep.equal([{ seed: 0, way: 0, through: [3] }, { seed: 1, way: 0, through: [6] }]);
        expect(wvCsLinks(g, seeds, 7)).to.deep.equal([{ seed: 2, way: 3, through: [] }]);
        const more = graph(6, [[0, 2], [0, 3], [2, 4], [3, 4], [1, 5], [5, 4]]);
        expect(wvCsLinks(more, [1, 0], 4).map((l) => l.seed), "two ways before one").to.deep.equal([0, 1]);
    });
    it("a seed is no paper between; one of the seeds itself; none", () => {
        expect(wvCsLinks(g, seeds, 3), "3 - 0 - 1 passes a seed").to.deep.equal([{ seed: 0, way: 1, through: [] }]);
        expect(wvCsLinks(g, seeds, 0), "seen from the seed: it is cited").to.deep.equal([{ seed: 1, way: 2, through: [4] }]);
        expect(wvCsLinks(graph(4, [[0, 1]]), [0], 3)).to.deep.equal([]);
    });
    it("papers linked alike to a seed are as close as each other, when those farther away have a place in the order too", () => {
        // 2 to 6 cite the seed 0, 7 cites the seed 1; 3 is cited by 8, that by 9, and so on.
        const h = graph(12, [[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 1], [8, 4], [9, 8], [10, 9], [11, 10]]), s = strength(h, [0, 1], true), near = strength(h, [0, 1]);
        for (const i of [2, 3, 5, 6]) expect(s[i], String(i)).to.equal(near[i]);
        expect(s[2]).to.equal(s[3]);
        expect(near[11], "fixture: no way of three links").to.equal(0);
        expect(s[11]).to.be.above(0);
        expect(s[11]).to.be.below(Math.min(...[2, 3, 4, 5, 6, 7, 8].map((i) => s[i])));
    });
    it("the lines of the map, and those from seed to seed once", () => {
        const { papers, among } = wvCsDirect(g, seeds);
        expect(papers.get(4)).to.deep.equal([{ seed: 0, way: 2 }, { seed: 1, way: 2 }]);
        expect(Array.from(papers.keys()).sort()).to.deep.equal([3, 4, 6, 7, 8]);
        expect(among).to.deep.equal([{ from: 0, to: 1, way: 1 }]);
    });
    it("closer than how many of those linked directly", () => {
        const s = Float64Array.from([0, 0, 0, 5, 9, 6, 1, 2, 3, 0]);
        expect(wvCsCloserThan(g, seeds, s, 5)).to.deep.equal({ n: 4, of: 5, place: "some" });
        expect(wvCsCloserThan(g, seeds, s, 4), "one of the five, as the legend counts them").to.deep.equal({ n: 4, of: 5, place: "first" });
        s[5] = 10;
        expect(wvCsCloserThan(g, seeds, s, 5), "linked to none directly").to.deep.equal({ n: 5, of: 5, place: "all" });
    });
    it("the set: one more at the end, never twice, not over the most; the last one stays", () => {
        expect([wvCsAdd([1], 2), wvCsAdd([1, 2], 1), wvCsDrop([1, 2, 3], 2), wvCsDrop([1], 1), wvCsDrop([1, 2], 5)]).to.deep.equal([[1, 2], [1, 2], [1, 3], [1], [1, 2]]);
        const full = Array.from({ length: WV_CS_MOST }, (_, i) => i);
        expect([wvCsAdd(full, 99), wvCsAdd(full, 3)]).to.deep.equal([null, full]);
    });
});

describe("lib/conn-seeds -- Back and Forward go through the sets", () => {
    it("more asked for than there is room for: known at that step alone; an erased one is one less", () => {
        const many = Array.from({ length: 35 }, (_, i) => i + 1), asked: WvCsAsked = new Map(), three = wvCsAsk(asked, [1, 2, 50]), key = wvCsAsk(asked, many), h = { list: [three, key], at: 1 };
        expect([wvCsIds(key), asked.get(three), asked.get(key)!.length]).to.deep.equal([many.slice(0, 20), undefined, 35]);
        const one = wvCsHistGone(h, (id) => id !== 3, asked);
        expect([one.list, asked.size, asked.get(one.list[1])!.length], "of those shown").to.deep.equal([[three, wvCsKey(many.slice(0, 20).filter((x) => x !== 3))], 1, 34]);
        const two = wvCsHistGone(one, (id) => id !== 3 && id !== 30, asked);
        expect([two, asked.get(two.list[1])!.length], "of the others").to.deep.equal([one, 33]);
        wvCsHistGone(two, (id) => id <= 20 && id !== 3, asked);
        expect(asked.size, "all that are left are shown").to.equal(0);
    });
    it("two copies of one work are one of them, and count once; the others come up", () => {
        const work = new Map([[1, 7], [2, 7], [3, 8]]), asked: WvCsAsked = new Map();
        expect(wvCsOnce({ list: ["5", "1,2,3", "1,2"], at: 1 }, asked, work)).to.deep.equal({ list: ["5", "1,3", "1,2"], at: 1 });
        expect(wvCsOnce({ list: ["1", "1,2"], at: 1 }, asked, work), "as the step before").to.deep.equal({ list: ["1"], at: 0 });
        expect(wvCsOnce({ list: ["1,3,40,41"], at: 0 }, asked, work), "nothing twice; two it does not know").to.equal(null);
        const key = wvCsAsk(asked, [1, 2, 3, ...Array.from({ length: 20 }, (_, i) => 100 + i)]), h = wvCsOnce({ list: [key], at: 0 }, asked, work)!;
        expect([wvCsIds(h.list[0]).length, wvCsIds(h.list[0])[19], asked.size, asked.get(h.list[0])!.length]).to.deep.equal([20, 117, 1, 22]);
        expect(wvCsOnce(h, asked, work)).to.equal(null);
    });
    it("a set as one entry, in the order they were added", () => { expect(wvCsIds(wvCsKey([12, 5, 88]))).to.deep.equal([12, 5, 88]); expect(wvCsKey([12])).to.equal("12"); });
    it("one erased leaves every set; a set left as the one beside it is that one; an empty one goes", () => {
        const gone = (...x: number[]) => (id: number): boolean => !x.includes(id), h = { list: ["1", "1,2", "1,2,3", "4"], at: 2 };
        expect(wvCsHistGone(h, gone())).to.deep.equal(h);
        expect(wvCsHistGone(h, gone(3))).to.deep.equal({ list: ["1", "1,2", "4"], at: 1 });
        expect(wvCsHistGone(h, gone(4))).to.deep.equal({ list: ["1", "1,2", "1,2,3"], at: 2 });
        expect(wvCsIds(wvCsHistGone(h, gone(1, 2, 3)).list[0])).to.deep.equal([4]);
    });
});
