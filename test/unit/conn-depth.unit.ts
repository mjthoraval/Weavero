// lib/conn-depth.ts: the graph around one paper, who cites whom, and what its own lists add -- on INVENTED graphs.
import { expect } from "chai";
import { wvCbRun } from "../../src/lib/ref-citedby";
import type { WvSlCited, WvSlSet } from "../../src/lib/set-lists";
import { wvCdBetween, wvCdCitedSteps, wvCdGraphSteps, wvCdLinked, wvCdReachSteps, wvCdTogetherSteps, wvCdWay, wvCdWithSteps } from "../../src/lib/conn-depth";
import type { WvCdGraph } from "../../src/lib/conn-depth";

const row = (key: string, ids: number[], by: number[]): WvSlCited => ({ key, ids, by, inSet: false, att: 0, entry: 0, doi: "", first: "", year: 0, head: "" });
/** Paper i of the set is item 100 + i. `cites`: [from, to]; `to` from `n` on is a paper whose list was not read. `out`: works in no
 *  library, each by the papers that cite it. */
function graph(n: number, cites: Array<[number, number]>, out: WvSlCited[] = []): WvCdGraph {
    const set: WvSlSet = { papers: Array.from({ length: n }, (_, i) => ({ items: [100 + i], ids: [100 + i], atts: [i + 1], tried: false })), of: new Map(Array.from({ length: n }, (_, i) => [100 + i, i])), unread: 0, recs: 0 , out: [] };
    const by = new Map<number, number[]>();
    for (const [a, b] of cites) { if (!by.has(b)) by.set(b, []); by.get(b)!.push(a); }
    return wvCbRun(wvCdGraphSteps(set, [...Array.from(by, ([b, a]) => row("i" + b, [100 + b], a)), ...out]));
}
const links = (g: WvCdGraph, i: number) => Array.from(g.to.slice(g.off[i], g.off[i + 1]));
/** Each node's links with their way. */
const all = (g: WvCdGraph) => Array.from({ length: g.n }, (_, i) => links(g, i).map((j, k) => [j, g.way[g.off[i] + k]]));

describe("lib/conn-depth -- the graph", () => {
    it("a link per pair of works, with who cites whom; a paper whose list was not read is there", () => {
        const g = graph(3, [[0, 1], [1, 0], [2, 0], [2, 3], [1, 3]]);
        expect(g.n).to.equal(4);
        expect(all(g)).to.deep.equal([[[1, 3], [2, 2]], [[0, 3], [3, 1]], [[0, 1], [3, 1]], [[1, 2], [2, 2]]]);
        expect([g.at.get(103), g.ids[3]]).to.deep.equal([3, [103]]);
    });
    it("a work in no library is there when three papers cite it, not when two do", () => {
        const two = row("t:two", [], [0, 1]), three = row("t:three", [], [0, 1, 2]), g = graph(3, [], [two, three]);
        expect([g.n, g.outAt.get(three), g.outAt.has(two), g.ids[3]]).to.deep.equal([4, 3, false, []]);
        expect(links(g, 3)).to.deep.equal([0, 1, 2]);
    });
});

describe("lib/conn-depth -- what the lists of the paper in the middle add", () => {
    const two = row("t:two", [], [0, 2]), three = row("t:three", [], [0, 1, 2]);
    const g = graph(4, [[0, 1], [2, 1], [2, 3]], [two, three]);
    const cites = (ids: number[], named: WvSlCited[] = []) => ({ way: 1 as const, ids, named }), citer = (ids: number[]) => ({ way: 2 as const, ids, named: [] });
    it("a paper that cites it, one that is new, the other way round for one that was there; the graph it came from is not touched", () => {
        const was = all(g), w = wvCbRun(wvCdWithSteps(g, 100, [cites([103]), citer([101]), citer([900, 901]), citer([100])]));
        expect(w.nodes, "each row's node; the paper itself is no link").to.deep.equal([3, 1, 5, 0]);
        expect(all(w.g)[0]).to.deep.equal([[1, 3], [3, 1], [4, 1], [5, 2]]);
        expect(all(w.g)[5]).to.deep.equal([[0, 1]]);
        expect([w.mid, w.g.at.get(901), w.g.ids[5]]).to.deep.equal([0, 5, [900, 901]]);
        expect(all(g)).to.deep.equal(was);
        expect(g.at.has(900)).to.equal(false);
    });
    it("a work in no library that has two nodes, printed in two ways that share no key: one, with the links of both", () => {
        const doi = row("d:one", [], [1, 2, 3]), title = row("t:one", [], [4, 5, 6]), h = graph(7, [[1, 0]], [doi, title]);
        expect([h.outAt.get(doi), h.outAt.get(title)], "fixture").to.deep.equal([7, 8]);
        const w = wvCbRun(wvCdWithSteps(h, 100, [cites([], [doi, title])]));
        expect(w.nodes).to.deep.equal([7]);
        expect(all(w.g)[7].map((l) => l[0])).to.deep.equal([0, 1, 2, 3, 4, 5, 6]);
        expect(all(w.g)[8]).to.deep.equal([]);
        expect(w.g.outAt.get(title)).to.equal(7);
        // Each named by a row of its own: two.
        expect(wvCbRun(wvCdWithSteps(h, 100, [cites([], [title]), cites([], [doi, title])])).nodes).to.deep.equal([8, 7]);
    });
    it("a work in no library: the one the graph has; one that two papers cite comes in with both; one that none does, alone", () => {
        const w = wvCbRun(wvCdWithSteps(g, 100, [cites([], [three]), cites([], [two]), cites([])]));
        expect(w.nodes).to.deep.equal([4, 5, 6]);
        expect([5, 6].map((i) => links(w.g, i))).to.deep.equal([[0, 2], [0]]);
        expect(w.g.outAt.get(two)).to.equal(5);
    });
    it("a paper that was not in the graph comes in with its links; one with no list, with none", () => {
        const w = wvCbRun(wvCdWithSteps(g, 700, [cites([103])]));
        expect([w.g.n, w.mid, links(w.g, 5), links(w.g, 3)]).to.deep.equal([6, 5, [3], [2, 5]]);
        const none = wvCbRun(wvCdWithSteps(g, 800, []));
        expect([none.mid, links(none.g, 5)]).to.deep.equal([5, []]);
    });
    it("a copy the graph does not know, given with one it knows: that paper; the graph it came from is not touched", () => {
        const w = wvCbRun(wvCdWithSteps(g, [700, 103], []));
        expect([w.mid, w.g.n, w.g.at.get(700), g.at.has(700)]).to.deep.equal([g.at.get(103), g.n, g.at.get(103), false]);
        const two = wvCbRun(wvCdWithSteps(g, [700, 701], []));
        expect([two.g.at.get(700), two.g.at.get(701), two.g.n], "neither is there: one more").to.deep.equal([g.n, g.n, g.n + 1]);
    });
    it("the paper itself among the works in no library: what cites it cites the paper, and it is no other node any more", () => {
        for (const self of [three, two]) {
            const by = self.by;
            const w = wvCbRun(wvCdWithSteps(g, 700, [cites([], [self]), cites([103])], [self]));
            expect(links(w.g, w.mid), self.key).to.deep.equal([...by, 3].sort());
            for (const i of by) expect(wvCdWay(w.g, i, w.mid)).to.equal(1);
            expect(w.nodes[0], "its own list names it: itself").to.equal(w.mid);
            for (let i = 0; i < w.g.n; i++) for (const j of links(w.g, i)) expect(links(w.g, j), `${i} and ${j}`).to.include(i);
            if (self === three) expect(links(w.g, g.outAt.get(three) as number)).to.deep.equal([]);
        }
        expect(links(g, 0), "the graph it was made from is as it was").to.include(g.outAt.get(three) as number);
    });
    it("every link is there from both its ends", () => {
        const w = wvCbRun(wvCdWithSteps(g, 100, [cites([103]), citer([103]), citer([900]), cites([], [two])])).g;
        for (let i = 0; i < w.n; i++) for (const j of links(w, i)) {
            const a = wvCdWay(w, i, j), b = wvCdWay(w, j, i);
            expect([a & 1, a & 2], `${i} and ${j}`).to.deep.equal([(b & 2) >> 1, (b & 1) << 1]);
        }
    });
});

describe("lib/conn-depth -- read from the graph", () => {
    const g = graph(6, [[0, 1], [0, 2], [2, 1], [1, 2], [2, 3], [3, 4]], [row("t:out", [], [0, 2, 3])]);
    it("the links of the shortest way to each paper; -1 where there is none", () => {
        expect(Array.from(wvCbRun(wvCdReachSteps(g, 0)))).to.deep.equal([0, 1, 1, 2, 3, -1, 1]);
    });
    it("who cites whom between two papers; none for a pair without a link", () => {
        expect([wvCdWay(g, 0, 1), wvCdWay(g, 1, 0), wvCdWay(g, 1, 2), wvCdWay(g, 0, 4), wvCdWay(g, 5, 0)]).to.deep.equal([1, 2, 3, 0, 0]);
    });
    it("the papers linked to both of two; what one cites, and what cites it", () => {
        expect(wvCdBetween(g, 0, 3)).to.deep.equal([2, 6]);
        expect(wvCdBetween(g, 0, 1), "neither of the two themselves").to.deep.equal([2]);
        expect([wvCdLinked(g, 2, 1), wvCdLinked(g, 2, 2)]).to.deep.equal([[1, 3, 6], [0, 1]]);
    });
    it("how many of the user's papers cite each: a work in no library that cites is not one of them", () => {
        const w = wvCbRun(wvCdWithSteps(g, 101, [{ way: 2, ids: [], named: [] }]));
        expect(Array.from(wvCbRun(wvCdCitedSteps(w.g)))).to.deep.equal([0, 2, 2, 1, 1, 0, 3, 0]);
    });
    it("cited together: linked when two papers cite both, among those asked for", () => {
        // 0 and 1 cite 3 and 4; 2 cites 4 and 5.
        const h = graph(6, [[0, 3], [0, 4], [1, 3], [1, 4], [2, 4], [2, 5]]), t = wvCbRun(wvCdTogetherSteps(h, [5, 4, 3]));
        const of = (x: typeof t, i: number) => Array.from(x.to.slice(x.off[i], x.off[i + 1]));
        expect([0, 1, 2, 3, 4, 5].map((i) => of(t, i))).to.deep.equal([[], [], [], [4], [3], []]);
        expect(of(wvCbRun(wvCdTogetherSteps(h, [3, 5])), 3), "4 was not asked for").to.deep.equal([]);
    });
});

describe("lib/conn-depth -- on 12,000 papers", () => {
    it("every part is made in short steps", () => {
        let seed = 5;
        const rnd = (): number => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        const g = graph(12000, Array.from({ length: 60000 }, () => [Math.floor(rnd() * 12000), Math.floor(rnd() * 12000)] as [number, number]).filter(([a, b]) => a !== b));
        const took: Record<string, number> = {};
        let worst = 0;
        const run = <T>(name: string, s: Generator<unknown, T, unknown>): T => {
            const t0 = Date.now();
            for (;;) { const t = Date.now(), r = s.next(); worst = Math.max(worst, Date.now() - t); if (r.done) { took[name] = Date.now() - t0; return r.value; } }
        };
        const w = run("with", wvCdWithSteps(g, 100, Array.from({ length: 300 }, (_, i) => ({ way: 2, ids: [101 + i * 7], named: [] }))));
        run("reach", wvCdReachSteps(w.g, w.mid));
        run("cited", wvCdCitedSteps(w.g));
        run("together", wvCdTogetherSteps(w.g, Array.from({ length: 300 }, (_, i) => 1 + i * 7)));
        expect(worst, "longest step, of " + JSON.stringify(took)).to.be.below(50);
    });
});
