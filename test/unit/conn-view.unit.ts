// lib/conn-view.ts: the meanings of the round map, its views, and the layout they lead to -- on INVENTED graphs.
import { expect } from "chai";
import { wvCbRun } from "../../src/lib/ref-citedby";
import { wvCdWay, wvCdWithSteps } from "../../src/lib/conn-depth";
import type { WvCdGraph } from "../../src/lib/conn-depth";
import { wvCvArrow, wvCvBaseSteps, wvCvCloserThan, wvCvDirsKey, wvCvLayoutSteps, wvCvLines, wvCvLineShade, wvCvMoreSteps, wvCvNoneNamed, wvCvRead, wvCvSameGroup, wvCvSet, wvCvSlide, wvCvSlideAt, wvCvSpan, wvCvSquares, wvCvTwo, wvCvView, wvCvWays, wvCvWords, wvCvWrite, wvCvZoom, WV_CV_VIEWS, wvCvFirst, wvCvWordsHere } from "../../src/lib/conn-view";
import { wvCvRadius } from "../../src/lib/conn-scale";
import type { WvCvAsk } from "../../src/lib/conn-view";

/** Node i is item i; `cites`: [from, to]. */
function graph(n: number, cites: Array<[number, number]>): WvCdGraph {
    const l = Array.from({ length: n }, () => new Map<number, number>());
    for (const [a, b] of cites) if (a !== b) { l[a].set(b, (l[a].get(b) || 0) | 1); l[b].set(a, (l[b].get(a) || 0) | 2); }
    const off = new Int32Array(n + 1), to: number[] = [], way: number[] = [];
    l.forEach((m, i) => { for (const [j, w] of Array.from(m).sort((a, b) => a[0] - b[0])) { to.push(j); way.push(w); } off[i + 1] = to.length; });
    return { n, ids: Array.from({ length: n }, (_, i) => [i + 1]), at: new Map(Array.from({ length: n }, (_, i) => [i + 1, i])), outAt: new Map(), off, to: Int32Array.from(to), way: Uint8Array.from(way) };
}
function library(n: number): WvCdGraph {
    let seed = 3;
    const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, l: Array<[number, number]> = [];
    for (let i = 1; i < n; i++) for (let k = 0; k < 4; k++) l.push([i, r() < 0.9 ? Math.floor(r() * n / 5) * 5 + i % 5 : Math.floor(r() * n)]);
    for (let k = 0; k < 25; k++) l.push([0, 1 + Math.floor(r() * (n - 1))]);
    return graph(n, l.filter(([, b]) => b < n));
}
const ask = (g: WvCdGraph, most: number, more: Partial<WvCvAsk> = {}): WvCvAsk => {
    const b = wvCbRun(wvCvBaseSteps(g, 0, most)), sub = b.order.slice(0, most);
    return { g, mid: 0, s: b.s, sub, rad: sub.map((p) => wvCvRadius(b.cited[p], { size: "cited", top: 50 })), years: sub.map((p) => 1960 + p % 60), colls: null, dist: "ways", pos: "linked", year: 2000, w: 668, h: 472, ...more };
};

describe("lib/conn-view -- the choices", () => {
    it("a view sets the three; a menu changed by hand is one's own choice, or the view that says all of it; kept as one line of text", () => {
        expect(wvCvView("time")).to.deep.equal({ view: "time", size: "cited", dist: "none", pos: "time" });
        const own = wvCvSet(wvCvView("matters"), "size", "same");
        expect(own).to.deep.equal({ view: "", size: "same", dist: "ways", pos: "linked" });
        for (const c of [own, ...WV_CV_VIEWS.map(wvCvView), wvCvSet(own, "dist", "years")]) expect(wvCvRead(wvCvWrite(c))).to.deep.equal(c);
        // The master's question of 2026-12-26: Position = Time showed none of the four views as chosen.
        const m = wvCvView("matters"), t = wvCvSet(m, "pos", "time");
        expect(t).to.deep.equal(wvCvView("time"));
        expect([wvCvSet(t, "pos", "linked"), wvCvSet(own, "size", "cited"), wvCvSet(wvCvView("worked"), "size", "cited")]).to.deep.equal([m, m, m]);
        // What a view does beside the three menus is not chosen by them.
        expect([wvCvSet(m, "size", "notes").view, wvCvSet(t, "size", "notes").view, wvCvSet(wvCvView("missing"), "size", "same").view]).to.deep.equal(["", "", ""]);
        // Kept by a version that did not know it.
        expect(wvCvRead(" cited none time")).to.deep.equal(wvCvView("time"));
        for (const bad of ["", "x", " cited ways", " a b c"]) expect(wvCvRead(bad), bad).to.deep.equal(wvCvView("matters"));
    });
    it("by the years the distance has no meaning; leaving them, it has one again", () => {
        const t = wvCvSet(wvCvView("matters"), "pos", "time");
        expect(t.dist).to.equal("none");
        expect(wvCvSet(t, "pos", "linked").dist).to.equal("ways");
    });
    it("the cursor: its ends, and there and back", () => {
        expect([wvCvSlide(0, 10, 450), wvCvSlide(1, 10, 450), wvCvSlideAt(5, 10, 10)]).to.deep.equal([10, 450, 1]);
        for (const n of [10, 37, 300, 450]) expect(wvCvSlide(wvCvSlideAt(n, 10, 450), 10, 450)).to.equal(n);
    });
});

describe("lib/conn-view -- the papers around one", () => {
    // 0 cites 1; 2 cites 0; 3 is linked through 1 and 2; 4 through 3; 5 to nothing.
    const g = graph(6, [[0, 1], [2, 0], [3, 1], [3, 2], [4, 3]]), b = wvCbRun(wvCvBaseSteps(g, 0, 300));
    it("every paper some way leads to, strongest first; how each is linked", () => {
        expect(b.order.slice().sort()).to.deep.equal([1, 2, 3, 4]);
        expect(b.order[3], "the furthest last").to.equal(4);
        expect([wvCvWays(g, 0, 1), wvCvWays(g, 0, 2), wvCvWays(g, 0, 3), wvCvWays(g, 0, 4)]).to.deep.equal([{ way: 1, through: [] }, { way: 2, through: [] }, { way: 0, through: [1, 2] }, { way: 0, through: [] }]);
        expect(Array.from(b.cited)).to.deep.equal([1, 2, 1, 1, 0, 0]);
    });
    it("nine ways of two links before a direct citation with no other way: said so", () => {
        const h = graph(12, [...Array.from({ length: 9 }, (_, i) => [0, 1 + i] as [number, number]), ...Array.from({ length: 9 }, (_, i) => [10, 1 + i] as [number, number]), [0, 11]]);
        const s = wvCbRun(wvCvBaseSteps(h, 0, 5));
        expect(s.order.indexOf(10)).to.be.below(s.order.indexOf(11));
        expect(wvCvCloserThan(h, 0, s.s, 10)).to.deep.equal({ n: 10, of: 10, place: "all" });
    });
    it("closer than the others: the first of the papers linked counts itself among them", () => {
        // 1, 2 and 3 are cited by the middle, 1 cites the two others: more ways lead to it.
        const h = graph(4, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3]]), s = wvCbRun(wvCvBaseSteps(h, 0, 5));
        expect(wvCvCloserThan(h, 0, s.s, 1)).to.deep.equal({ n: 2, of: 3, place: "first" });
        expect(wvCvCloserThan(h, 0, s.s, 2)).to.deep.equal({ n: 0, of: 3, place: "some" });
    });
    it("what a paper cites and what cites it", () => { expect(wvCvTwo(g, b.s, 3)).to.deep.equal({ cites: [1, 2], citing: [4] }); });
});

describe("lib/conn-view -- the layout", () => {
    const g = library(900);
    it("each meaning gives every paper one place inside the map; the same again", () => {
        const colls = (l: number[]) => l.map((p) => (p % 4 ? p % 4 : -1));
        for (const more of [{}, { dist: "years" }, { dist: "none" }, { pos: "together" }, { pos: "time", dist: "none" }, { pos: "collection" }] as Array<Partial<WvCvAsk>>) {
            const a = ask(g, 200, more);
            if (a.pos === "collection") a.colls = colls(a.sub);
            const L = wvCbRun(wvCvLayoutSteps(a)), again = wvCbRun(wvCvLayoutSteps(a)), what = JSON.stringify(more);
            expect(L.at.size, what).to.equal(200);
            const inside = L.lanes ? (i: number) => L.x[i] > 0 && L.x[i] < 668 && L.y[i] > 0 && L.y[i] < 472 : (i: number) => Math.hypot(L.x[i] / L.X, L.y[i] / L.Y) < 1.001;
            expect(L.sub.every((_, i) => inside(i)), what).to.equal(true);
            expect(Array.from(again.x), what).to.deep.equal(Array.from(L.x));
        }
    });
    it("older left, newer right; a paper of no collection, or not cited with another, is of the group that is none", () => {
        const a = ask(g, 200, { pos: "time", dist: "none" }), L = wvCbRun(wvCvLayoutSteps(a));
        const old = a.years.indexOf(Math.min(...a.years.filter((y) => y > 1975))), young = a.years.indexOf(Math.max(...a.years));
        expect(L.x[old]).to.be.below(L.x[young]);
        const c = ask(g, 200, { pos: "collection" });
        c.colls = c.sub.map((_, i) => (i ? 7 : -1));
        const M = wvCbRun(wvCvLayoutSteps(c));
        expect([M.grp[0] === M.none, M.grp[1] === M.none]).to.deep.equal([true, false]);
        const few = ask(graph(4, [[0, 1], [0, 2], [3, 1], [3, 2]]), 100, { pos: "together" }), T = wvCbRun(wvCvLayoutSteps(few));
        expect(T.grp[T.at.get(1)!]).to.equal(T.grp[T.at.get(2)!]);
        expect(T.grp[T.at.get(3)!], "cited by none").to.equal(T.none);
    });
    it("those in no group have a name only where the groups are the user's own, five of them or more among the places, whatever is drawn", () => {
        const L = (none: number, own: number) => ({ none, grp: [...Array.from({ length: own }, () => none), 0, 1, 1] });
        for (const pos of ["linked", "together", "time"] as const) for (const none of [-1, 7]) expect(wvCvNoneNamed(pos, L(none, 40)), pos).to.equal(false);
        expect([4, 5, 40].map((own) => wvCvNoneNamed("collection", L(7, own)))).to.deep.equal([false, true, true]);
        expect(wvCvNoneNamed("collection", L(-1, 40)), "every paper is in one").to.equal(false);
    });
    it("a filter's further papers have places; the map moves back for them, and the dots shrink with it", () => {
        const a = ask(g, 200), L = wvCbRun(wvCvLayoutSteps(a)), all = wvCbRun(wvCvBaseSteps(g, 0, 200)).order, stay = [0, 3, 6], extra = all.slice(200, 300);
        const more = wvCbRun(wvCvMoreSteps(g, L, stay, extra, extra.map(() => 3)));
        expect(more.size).to.equal(100);
        const z = wvCvZoom([...stay.map((i) => L.x[i]), ...extra.map((p) => more.get(p)![0])], [...stay.map((i) => L.y[i]), ...extra.map((p) => more.get(p)![1])], L.X, L.Y);
        expect(z.zoom).to.be.within(0.7, 1);
        expect(z.dots).to.equal(z.zoom);
        expect(wvCvZoom([10], [0], 300, 200), "never without end").to.deep.equal({ zoom: 8, dots: 1 });
    });
    it("one paper, and none", () => {
        for (const n of [2, 1]) {
            const h = graph(n, n > 1 ? [[0, 1]] : []), a = ask(h, 100), L = wvCbRun(wvCvLayoutSteps(a));
            expect(L.sub.length).to.equal(n - 1);
            expect(Array.from(L.x).every(Number.isFinite)).to.equal(true);
        }
    });
    it("a paper in no graph yet, with the citing papers of its own list alone", () => {
        const w = wvCbRun(wvCdWithSteps(graph(0, []), 5, [{ way: 2, ids: [6], named: [] }, { way: 1, ids: [], named: [] }]));
        expect(wvCbRun(wvCvBaseSteps(w.g, w.mid, 300)).order).to.have.length(2);
    });
    it("the years: one in twenty is older than the left end", () => {
        expect(wvCvSpan([1920, ...Array.from({ length: 60 }, (_, i) => 1971 + i % 40), 0, 0], 2014)).to.deep.equal({ from: 1970, to: 2014 });
        expect(wvCvSpan([], 0)).to.deep.equal({ from: 2000, to: 2010 });
    });
});

describe("lib/conn-view -- around the dots", () => {
    it("the more lines the fainter each, never gone", () => {
        const l = [0, 24, 80, 294, 600, 5000].map(wvCvLineShade);
        expect(l.slice(0, 2)).to.deep.equal([0.62, 0.62]);
        expect(l.every((v, i) => !i || v <= l[i - 1])).to.equal(true);
        expect(l[3]).to.be.below(0.2);
        expect(l[5]).to.equal(0.13);
    });
    const mid = { x: 300, y: 200 };
    it("the squares stand 60 px from the middle, where the dots are not", () => {
        const dots = Array.from({ length: 20 }, (_, i) => ({ x: mid.x + 60 * Math.cos(-1.5 + i * 0.12), y: mid.y + 60 * Math.sin(-1.5 + i * 0.12), r: 4 })), l = wvCvSquares(4, mid, dots);
        expect(l.every((p) => Math.abs(Math.hypot(p.x - mid.x, p.y - mid.y) - 60) < 1e-6)).to.equal(true);
        expect(l.some((p) => dots.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < 13))).to.equal(false);
        expect(Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y)).to.be.closeTo(22, 0.01);
    });
    it("a group's words are in its direction, inside the map, over no other", () => {
        const own = (a: number) => [{ x: mid.x + 200 * Math.cos(a), y: mid.y + 120 * Math.sin(a), r: 4 }];
        const got = wvCvWords([{ key: 1, w: 60, own: own(0) }, { key: 2, w: 80, own: own(0.05) }, { key: 3, w: 70, own: own(Math.PI) }], [], mid, 288, 180, { w: 600, h: 400 });
        expect(got.get(1)!.x).to.be.above(mid.x);
        expect(got.get(3)!.x).to.be.below(mid.x);
        const [a, b] = [got.get(1)!, got.get(2)!];
        expect(a.y + a.h <= b.y || b.y + b.h <= a.y || a.x + a.w <= b.x || b.x + b.w <= a.x).to.equal(true);
        for (const x of got.values()) expect(x.x >= 0 && x.x + x.w <= 600 && x.y >= 0 && x.y + x.h <= 400).to.equal(true);
    });
    it("a group's words stand on no dot where there is room near them, whatever the number of dots, and never out of the map", () => {
        const size = { w: 668, h: 472 }, X = 322, Y = 216, dots: Array<{ x: number; y: number; r: number }> = [], at = { x: 334, y: 236 };
        for (let i = 0; i < 600; i++) { const a = i * 2.399963, r = Math.sqrt((i + 0.5) / 600); dots.push({ x: at.x + X * r * Math.cos(a), y: at.y + Y * r * Math.sin(a), r: 3 }); }
        const own = (a: number) => dots.filter((d) => { const t = Math.atan2((d.y - at.y) / Y, (d.x - at.x) / X); return Math.cos(t - a) > 0.95 && Math.hypot((d.x - at.x) / X, (d.y - at.y) / Y) > 0.5; });
        const words = [0, 1, 2, 3, 4, 5, 6].map((k) => ({ key: k, w: 60 + 10 * k, own: own(k * 0.9) })), t0 = Date.now(), got = wvCvWords(words, dots, at, X, Y, size);
        expect(Date.now() - t0).to.be.below(400);
        expect(got.size).to.equal(7);
        const under = (b: { x: number; y: number; w: number; h: number }) => dots.filter((d) => d.x + d.r > b.x && d.x - d.r < b.x + b.w && d.y + d.r > b.y && d.y - d.r < b.y + b.h).length;
        for (const b of got.values()) { expect(b.x >= 4 && b.x + b.w <= 664 && b.y >= 2 && b.y + b.h <= 470).to.equal(true); expect(under(b)).to.be.at.most(2); }
        // Dots in its direction, a free band beside them: there.
        const crowd = Array.from({ length: 200 }, (_x, i) => ({ x: 560 + i % 20 * 5, y: 200 + Math.floor(i / 20) * 6, r: 3 }));
        const b = wvCvWords([{ key: 1, w: 80, own: crowd }], crowd, at, X, Y, size).get(1)!;
        expect(crowd.some((d) => d.x + d.r > b.x && d.x - d.r < b.x + b.w && d.y + d.r > b.y && d.y - d.r < b.y + b.h)).to.equal(false);
        expect(Math.hypot(b.x + b.w / 2 - 610, b.y + b.h / 2 - 227)).to.be.below(150);
    });
    // A zoomed map dragged in small steps: placed anew each time, the groups' words jumped about under the hand (2026-12-27, as MJT found them at 07:13).
    it("a map that is only moved: the groups' words go with it; they are placed anew where they no longer fit", () => {
        const size = { w: 1000, h: 650 }, rnd = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, shares: string[] = [];
        for (const n of [60, 200, 600]) {
            const r = rnd(n), heart = Array.from({ length: 6 }, (_x, g) => ({ x: 500 + 330 * Math.cos(g), y: 325 + 210 * Math.sin(g) })), dots = Array.from({ length: n }, (_x, i) => { const a = r() * 6.283, f = 130 * Math.sqrt(r()); return { x: heart[i % 6].x + f * Math.cos(a), y: heart[i % 6].y + f * 0.7 * Math.sin(a), r: 4 }; });
            const share = (keeps: boolean): { jumps: number; words: number } => {
                let jumps = 0, words = 0;
                for (const zoom of [2, 3, 5]) for (let way = 0; way < 6; way++) {
                    let x = 500 - heart[way].x * zoom, y = 325 - heart[way].y * zoom, was: ReturnType<typeof wvCvWordsHere> | null = null;
                    const dx = 9 * Math.cos(way * 1.1), dy = 9 * Math.sin(way * 1.1);
                    for (let i = 0; i < 40; i++) {
                        x += dx; y += dy;
                        const at = dots.map((d) => ({ x: d.x * zoom + x, y: d.y * zoom + y, r: 6 })), seen = (d: { x: number; y: number }) => d.x > 0 && d.x < 1000 && d.y > 0 && d.y < 650;
                        const gone: typeof was = was && new Map(Array.from(was, ([k, b]) => [k, { ...b, x: b.x + dx, y: b.y + dy }]));
                        const got = wvCvWordsHere(heart.map((_h, g) => ({ key: g, w: 90 + 10 * g, own: at.filter((d, j) => j % 6 === g && seen(d)) })), at.filter(seen), size, [], null, keeps ? gone : null), l = Array.from(got.values());
                        l.forEach((a, j) => { expect(a.x >= 3.98 && a.x + a.w <= 996.02 && a.y >= 1.98 && a.y + a.h <= 648.02, "in the window").to.equal(true); for (const b of l.slice(j + 1)) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, "one on another").to.equal(false); });
                        if (gone) for (const [k, b] of got) { const p = gone.get(k); if (!p) continue; words++; if (Math.hypot(b.x - p.x, b.y - p.y) <= 20) continue; jumps++;
                            // Where it stood is over the window's side, or under words that stayed.
                            if (keeps) expect(p.x < 4 || p.x + p.w > 996 || p.y < 2 || p.y + p.h > 648 || l.some((o) => o !== b && p.x < o.x + o.w + 3 && o.x < p.x + p.w + 3 && p.y < o.y + o.h && o.y < p.y + p.h), "moved without need: " + JSON.stringify([p, b])).to.equal(true); }
                        was = got;
                    }
                }
                return { jumps, words };
            };
            const before = share(false), after = share(true);
            shares.push(`${n} papers: ${before.jumps} of ${before.words} before, ${after.jumps} of ${after.words} now`);
            expect(before.jumps / before.words, "fixture, " + shares[shares.length - 1]).to.be.above(0.02);
            expect(after.jumps * 4, shares[shares.length - 1]).to.be.below(before.jumps);
        }
    }).timeout(20000);
    it("a crowded map, dragged: the groups' words lie over no more dots than when they were placed anew each time", () => {
        const rnd = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, size = { w: 1000, h: 650 };
        for (const [n, rad] of [[60, 9], [200, 9], [600, 9], [600, 12], [900, 12]]) {
            const r = rnd(n + rad), dots = Array.from({ length: n }, () => { const x = 1000 * r(), y = 650 * r(); return { x, y, g: Math.floor(3 * x / 1000) + 3 * Math.floor(2 * y / 650) }; });
            const count = (keeps: boolean): number => {
                let hits = 0;
                for (const zoom of [1.5, 2]) for (let way = 0; way < 4; way++) {
                    let x = 500 - 500 * zoom, y = 325 - 325 * zoom, was: ReturnType<typeof wvCvWordsHere> | null = null;
                    const dx = 8 * Math.cos(way * 1.6), dy = 8 * Math.sin(way * 1.6);
                    for (let i = 0; i < 30; i++) {
                        x += dx; y += dy;
                        const at = dots.map((d) => ({ x: d.x * zoom + x, y: d.y * zoom + y, r: rad, g: d.g })), seen = at.filter((d) => d.x + rad > 0 && d.x - rad < 1000 && d.y + rad > 0 && d.y - rad < 650);
                        const gone: typeof was = was && new Map(Array.from(was, ([k, b]) => [k, { ...b, x: b.x + dx, y: b.y + dy }]));
                        was = wvCvWordsHere([0, 1, 2, 3, 4, 5].map((g) => ({ key: g, w: 90 + 12 * g, own: seen.filter((d) => d.g === g) })), seen, size, [], null, keeps ? gone : null);
                        for (const b of was.values()) hits += at.filter((d) => d.x + rad > b.x && d.x - rad < b.x + b.w && d.y + rad > b.y && d.y - rad < b.y + b.h).length;
                    }
                }
                return hits;
            };
            const before = count(false), now = count(true);
            expect(now, `${n} papers of ${rad} px: ${before} before, ${now} now`).to.be.at.most(before);
        }
    }).timeout(30000);
    it("words that stood under something else, or out of the window, get another place; a group of two in sight has none", () => {
        const size = { w: 600, h: 400 }, own = [{ x: 300, y: 200, r: 4 }, { x: 320, y: 210, r: 4 }, { x: 310, y: 190, r: 4 }], g = [{ key: 7, w: 80, own }], at = { x: 200, y: 100, w: 80, h: 18 };
        const here = (b: typeof at, taken: Array<typeof at> = [], never: ((b: { x: number; y: number }) => boolean) | null = null) => wvCvWordsHere(g, own, size, taken, never, new Map([[7, b]])).get(7)!;
        expect(here(at)).to.deep.equal(at);
        for (const b of [here(at, [{ x: 250, y: 90, w: 100, h: 30 }]), here({ ...at, x: 530 }), here({ ...at, y: -3 }), here(at, [], (o) => o.y < 120)]) { expect(b).to.not.equal(undefined); expect(b).to.not.deep.equal(at); expect(b.x >= 4 && b.x <= 516 && b.y >= 2).to.equal(true); }
        expect(wvCvWordsHere([{ key: 7, w: 80, own: own.slice(0, 2) }], own, size, [], null, new Map([[7, at]])).size).to.equal(0);
        // One that stays has its place before one that is placed anew.
        const two = wvCvWordsHere([{ key: 1, w: 80, own }, { key: 7, w: 80, own }], own, size, [], null, new Map([[7, { x: 270, y: 220, w: 80, h: 18 }]]));
        expect(two.get(7)).to.deep.equal({ x: 270, y: 220, w: 80, h: 18 });
        expect(two.has(1)).to.equal(true);
    });
    it("an arrow's head is at the edge of the one it goes to; none between two that touch", () => {
        const a = wvCvArrow({ x: 0, y: 0, r: 5 }, { x: 100, y: 0, r: 10 }, 6)!;
        expect(a.d).to.equal("M7,0L84.3,0");
        expect(a.head.startsWith("M88.5,0L82.5,")).to.equal(true);
        expect(wvCvArrow({ x: 0, y: 0, r: 5 }, { x: 14, y: 0, r: 5 }, 6)).to.equal(null);
    });
    it("there and back: each to its own right, side by side", () => {
        const P = { x: 0, y: 0, r: 5 }, Q = { x: 100, y: 0, r: 5 };
        expect(wvCvArrow(P, Q, 6, 0, false, 2)!.d).to.equal("M7,2L89.3,2");
        expect(wvCvArrow(Q, P, 6, 0, false, 2)!.d).to.equal("M93,-2L10.7,-2");
    });
    // MJT 2026-12-26: "a link between the center paper and the hovered paper would be both a reference and cited by link".
    it("the line between the center (0) and the paper one is on (1) speaks from the center, in each of the four cases; its other lines from the paper", () => {
        const show = (cites: Array<[number, number]>): string[] => { const g = graph(5, cites), s = new Float64Array(5); return wvCvLines(wvCvTwo(g, s, 1), 0, 1, (k) => wvCdWay(g, 0, k), (k) => k !== 4).map((l) => `${l.from}>${l.to} ${l.kind} ${l.of}${l.both ? " both" : ""}`); };
        expect(show([[0, 1]]), "the center cites it").to.deep.equal(["0>1 references main"]);
        expect(show([[1, 0]]), "it cites the center").to.deep.equal(["1>0 citing main"]);
        expect(show([[0, 1], [1, 0]]), "each other").to.deep.equal(["0>1 references main both", "1>0 citing main both"]);
        expect(show([]), "neither").to.deep.equal([]);
        // 2, which the center cites too: its own line is the center's; 3, each other with 1; 4 is not on the map.
        expect(show([[0, 1], [0, 2], [1, 2], [1, 3], [3, 1], [1, 4]])).to.deep.equal(["0>1 references main", "0>2 references center", "1>2 references own", "1>3 references own both", "3>1 citing own both"]);
        // The arrow is always from the one that cites.
        for (const c of [[0, 1], [1, 0], [1, 2], [2, 1]] as Array<[number, number]>) expect(show([c]).map((l) => l.slice(0, 3))).to.deep.equal([c.join(">")]);
    });
});

describe("lib/conn-view — the first of an order", () => {
    it("in the order given, those that are asked for only, no more than asked", () => {
        expect(wvCvFirst([5, 2, 8, 1, 4], 2, (i) => i % 2 === 0)).to.deep.equal([2, 8]);
        expect(wvCvFirst([5, 2], 9, () => true)).to.deep.equal([5, 2]);
        expect(wvCvFirst([5, 2], 0, () => true)).to.deep.equal([]);
    });
    it("the directions kept: other papers or other collections have other keys", () => {
        const of = (sub: number[], colls: number[] | null): string => wvCvDirsKey("r", "collection", sub, colls);
        expect(of([5, 6, 7], [-1, -1, 1])).to.equal(of([5, 6, 7], [-1, -1, 1]));
        // Collection 1, the first one of a database, is not "in none"; 1 and 12 are not 11 and 2.
        expect(of([5, 6, 7], [-1, -1, 1])).to.not.equal(of([5, 6, 7], [-1, -1, -1]));
        expect(of([1, 12], [3, 3])).to.not.equal(of([11, 2], [3, 3]));
        expect(of([1, 2], [3, 34])).to.not.equal(of([1, 2], [33, 4]));
        expect(wvCvDirsKey("r", "time", [1, 2], null)).to.equal(wvCvDirsKey("r", "linked", [1, 2], null));
    });
});

describe("lib/conn-view — a group found again after the papers were placed anew", () => {
    const same = (mine: string, grp: number[], none = -1): number => wvCvSameGroup(Array.from(mine, (c) => c === "x"), grp, none);
    it("the one with most of its papers, whatever its number", () => {
        expect(same("xxx..", [1, 1, 0, 0, 0])).to.equal(1);
        expect(same("xxx..", [0, 0, 1, 1, 1])).to.equal(0);
    });
    it("as many in two: the one they are more of, then the first", () => {
        expect(same("x.x..", [0, 0, 1, 0, 0])).to.equal(1);
        expect(same("x.x.", [3, 3, 2, 2])).to.equal(2);
    });
    it("none: those in no group are not one", () => {
        expect(same("xx.", [-1, -1, 0])).to.equal(-1);
        expect(same("xxx.", [3, 3, 0, 0], 3)).to.equal(0);
        expect(same("...", [0, 0, 1])).to.equal(-1);
        expect(same("", [])).to.equal(-1);
    });
});
