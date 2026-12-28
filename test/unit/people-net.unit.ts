// The map of all the researchers, or of several of them (lib/people-net.ts): where each stands, which lines are drawn. Invented people only.
import { expect } from "chai";
import { wvCbRun } from "../../src/lib/ref-citedby";
import { WvPnAsk, WvPnPlaces, wvPnKeep, wvPnLines, wvPnPlacesSteps } from "../../src/lib/people-net";

const W = 1100, H = 760;
type Tie = [number, number, number];
const chance = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647;
function pairsOf(n: number, ties: Tie[]): Array<Map<number, number>> {
    const out = Array.from({ length: n }, () => new Map<number, number>());
    for (const [a, b, k] of ties) if (a !== b) { out[a].set(b, k); out[b].set(a, k); }
    return out;
}
/** `n` people in teams of seven, one in six alone, a few who sign with another team. */
function crowd(n: number, seed = 11): { ties: Tie[]; alone: number[] } {
    const rnd = chance(seed), ties: Tie[] = [], alone: number[] = [];
    for (let i = 0; i < n; i++) {
        if (i % 6 === 5) { alone.push(i); continue; }
        const team = Math.floor(i / 7);
        for (let j = team * 7; j < i; j++) if (j % 6 !== 5 && rnd() < 0.5) ties.push([i, j, 1 + Math.floor(rnd() * 12)]);
        if (i && rnd() < 0.1) { const j = Math.floor(rnd() * i); if (j % 6 !== 5 && Math.floor(j / 7) !== team) ties.push([i, j, 1]); }
    }
    const linked = new Set(ties.flatMap(([a, b]) => [a, b]));
    for (let i = 0; i < n; i++) if (!linked.has(i) && !alone.includes(i)) alone.push(i);
    return { ties, alone };
}
const ask = (n: number, ties: Tie[], o: Partial<WvPnAsk> = {}): WvPnAsk => ({ keys: Array.from({ length: n }, (_, i) => "p" + i), rad: Array.from({ length: n }, (_, i) => 4 + i % 9), pairs: pairsOf(n, ties), w: W, h: H, ...o });
const place = (a: WvPnAsk): WvPnPlaces => wvCbRun(wvPnPlacesSteps(a));
const far = (P: WvPnPlaces, i: number, j: number, Q = P): number => Math.hypot(P.x[i] - Q.x[j], P.y[i] - Q.y[j]);
const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
const onAnother = (a: WvPnAsk, P: WvPnPlaces): string[] => { const out: string[] = []; for (let i = 0; i < a.keys.length; i++) for (let j = 0; j < i; j++) if (far(P, i, j) < a.rad[i] + a.rad[j]) out.push(j + "/" + i); return out; };
const outside = (a: WvPnAsk, P: WvPnPlaces): number[] => a.keys.flatMap((_k, i) => (P.x[i] - a.rad[i] < 0 || P.y[i] - a.rad[i] < 0 || P.x[i] + a.rad[i] > a.w || P.y[i] + a.rad[i] > a.h ? [i] : []));

describe("the map of all researchers: places", () => {
    for (const n of [1, 2, 50, 200, 500]) it(n + " people: all in the room, nobody on another", () => {
        const a = ask(n, crowd(n).ties), P = place(a);
        expect(Array.from(P.x).concat(Array.from(P.y)).every(Number.isFinite)).to.equal(true);
        expect(outside(a, P), "outside").to.deep.equal([]);
        expect(onAnother(a, P), "on another").to.deep.equal([]);
    });

    it("the same people give the same places, whatever the order they are read in", () => {
        const n = 60, { ties } = crowd(n), a = ask(n, ties), P = place(a), Q = place(a);
        expect(Array.from(Q.x)).to.deep.equal(Array.from(P.x));
        const to = (i: number): number => (i * 7 + 3) % n, back = Array.from({ length: n }, (_, i) => i).sort((p, q) => to(p) - to(q));
        const b: WvPnAsk = { ...a, keys: back.map((i) => a.keys[i]), rad: back.map((i) => a.rad[i]), pairs: pairsOf(n, ties.map(([p, q, k]): Tie => [to(p), to(q), k]).reverse()) }, R = place(b);
        for (let i = 0; i < n; i++) expect(Math.hypot(P.x[i] - R.x[to(i)], P.y[i] - R.y[to(i)]), "person " + i).to.be.below(1e-6);
    });

    it("near those they sign with: far nearer than two people taken at random", () => {
        const n = 120, { ties } = crowd(n), P = place(ask(n, ties)), all: number[] = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) all.push(far(P, i, j));
        expect(mean(ties.map(([i, j]) => far(P, i, j))) / mean(all)).to.be.below(0.4);
    });

    it("the more papers, the nearer", () => {
        const P = place(ask(3, [[0, 1, 30], [1, 2, 1]]));
        expect(far(P, 0, 1)).to.be.below(far(P, 1, 2));
    });

    it("a mentor stands clearly above each of their students, in small and in large families", () => {
        for (const n of [40, 300]) {
            const { ties } = crowd(n), lines: Array<[number, number]> = [[0, 1], [0, 2], [1, 3], [1, 4], [4, 6], [7, 8], [8, 9], [14, 15], [21, 22], [21, 24], [28, 14]], a = ask(n, ties, { lines }), P = place(a);
            for (const [m, s] of lines) expect(P.y[s] - P.y[m], n + " people, " + m + " to " + s).to.be.above(30);
            expect(onAnother(a, P)).to.deep.equal([]);
        }
    });

    it("at the right of each of a family their name has its room", () => {
        const n = 200, { ties } = crowd(n), lines: Array<[number, number]> = [[0, 1], [0, 2], [1, 3], [1, 4], [7, 8], [8, 9], [14, 15], [21, 22], [21, 24]], a = ask(n, ties, { lines, names: Array.from({ length: n }, () => 56) }), P = place(a), kin = new Set(lines.flat());
        for (const i of kin) for (let j = 0; j < n; j++) if (j !== i) expect(P.x[j] + a.rad[j] > P.x[i] + a.rad[i] && P.x[j] - a.rad[j] < P.x[i] + a.rad[i] + 56 && Math.abs(P.y[j] - P.y[i]) < 6 + a.rad[j], j + " on the name of " + i).to.equal(false);
        expect(onAnother(a, P)).to.deep.equal([]);
    });

    it("a student who is new stands below their mentor, who does not move", () => {
        const n = 90, { ties } = crowd(n), a = ask(n, ties), P = place(a), b = ask(n + 1, ties.concat([[n, 0, 3]]), { was: wvPnKeep(a, P), lines: [[0, n]] }), Q = place(b);
        expect(far(P, 0, 0, Q)).to.be.below(25);
        expect(Q.y[n] - Q.y[0]).to.be.above(20);
    });

    it("who signs with nobody stands apart: nobody of a team is their nearest at the distance of a team mate", () => {
        const n = 80, { ties, alone } = crowd(n), P = place(ask(n, ties)), near = (i: number): number => Math.min(...Array.from({ length: n }, (_, j) => (j === i ? Infinity : far(P, i, j))));
        const team = mean(Array.from({ length: n }, (_, i) => i).filter((i) => !alone.includes(i)).map(near));
        expect(mean(alone.map(near))).to.be.above(team);
    });
});

describe("the map of all researchers: places kept", () => {
    const n = 90, { ties } = crowd(n), a = ask(n, ties), P = place(a), was = wvPnKeep(a, P);

    it("opened again, nobody moves; in another size of window each stands at the same part of it", () => {
        const Q = place({ ...a, was });
        for (let i = 0; i < n; i++) expect(far(P, i, i, Q), "person " + i).to.be.below(1);
        const b = { ...a, was, w: 1500, h: 900 }, R = place(b);
        for (let i = 0; i < n; i++) expect(Math.hypot(P.x[i] / W - R.x[i] / 1500, P.y[i] / H - R.y[i] / 900), "person " + i).to.be.below(0.03);
        expect(onAnother(b, R)).to.deep.equal([]);
    });

    it("a smaller window: still nobody on another, nobody outside", () => {
        const b = { ...a, was, w: 620, h: 420 }, R = place(b);
        expect(onAnother(b, R)).to.deep.equal([]);
        expect(outside(b, R)).to.deep.equal([]);
    });

    it("one more person stands near those they sign with; the others hardly move", () => {
        const b = ask(n + 1, ties.concat([[n, 0, 5], [n, 1, 4]]), { was }), Q = place(b);
        const moved = Array.from({ length: n }, (_, i) => far(P, i, i, Q)).sort((p, q) => q - p);
        expect(moved[0], "the most").to.be.below(40);
        expect(mean(moved), "all").to.be.below(3);
        expect(Math.min(far(Q, n, 0), far(Q, n, 1))).to.be.below(110);
        expect(onAnother(b, Q)).to.deep.equal([]);
    });

    it("one more who signs with nobody goes where there is room", () => {
        const b = ask(n + 1, ties, { was }), Q = place(b);
        expect(Math.max(...Array.from({ length: n }, (_, i) => far(P, i, i, Q)))).to.be.below(1);
        expect(Math.min(...Array.from({ length: n }, (_, i) => far(Q, n, i)))).to.be.above(25);
    });

    it("one less: nobody else moves", () => {
        const b = ask(n - 1, ties.filter(([i, j]) => i < n - 1 && j < n - 1), { was }), Q = place(b);
        for (let i = 0; i < n - 1; i++) expect(far(P, i, i, Q)).to.be.below(1);
    });
});

describe("the map of several researchers: their places", () => {
    /** Three seeds 0, 1, 2; twenty people of each; 63, 64 sign with 0 and 1, 65 with 1 and 2. */
    const own = (i: number): number => Math.floor((i - 3) / 20), rnd = chance(5), ties: Tie[] = [];
    for (let i = 3; i < 63; i++) { ties.push([i, own(i), 1 + Math.floor(rnd() * 9)]); if (i > 3 && own(i - 1) === own(i) && rnd() < 0.4) ties.push([i, i - 1, 2]); }
    ties.push([63, 0, 4], [63, 1, 4], [64, 0, 2], [64, 1, 3], [65, 1, 5], [65, 2, 5]);
    const n = 66, a = ask(n, ties, { seeds: [0, 1, 2] }), P = place(a);

    it("the seeds stand apart, nobody on another", () => {
        for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) expect(far(P, i, j), i + "-" + j).to.be.above(0.3 * W);
        expect(onAnother(a, P)).to.deep.equal([]);
        expect(outside(a, P)).to.deep.equal([]);
    });
    it("each stands beside their own seed", () => {
        for (let i = 3; i < 63; i++) { const d = [0, 1, 2].map((s) => far(P, i, s)); expect(d.indexOf(Math.min(...d)), "person " + i).to.equal(own(i)); }
    });
    it("who signs with two seeds stands between them", () => {
        for (const [i, s, t] of [[63, 0, 1], [64, 0, 1], [65, 1, 2]]) {
            const L = far(P, s, t), along = ((P.x[i] - P.x[s]) * (P.x[t] - P.x[s]) + (P.y[i] - P.y[s]) * (P.y[t] - P.y[s])) / L / L;
            expect(along, "person " + i).to.be.within(0.25, 0.75);
        }
    });
    it("nobody else stands between two seeds", () => {
        const between = (i: number, s: number, t: number, Q: WvPnPlaces): boolean => { const L = far(Q, s, t), ux = (Q.x[t] - Q.x[s]) / L, uy = (Q.y[t] - Q.y[s]) / L, f = (Q.x[i] - Q.x[s]) * ux + (Q.y[i] - Q.y[s]) * uy, g = (Q.y[i] - Q.y[s]) * ux - (Q.x[i] - Q.x[s]) * uy; return f > 0.15 * L && f < 0.85 * L && Math.abs(g) < 40; };
        const lines: Array<[number, number]> = [[3, 0], [0, 4], [0, 5], [23, 1], [1, 24], [2, 43]];
        for (const o of [{}, { lines }, { lines, names: a.keys.map(() => 50) }]) {
            const Q = place({ ...a, ...o });
            for (let i = 3; i < 63; i++) for (const [s, t] of [[0, 1], [0, 2], [1, 2]]) expect(between(i, s, t, Q), i + " between " + s + " and " + t).to.equal(false);
            expect(onAnother(a, Q)).to.deep.equal([]);
        }
    });
    it("two seeds face each other, one is in the middle", () => {
        const two = place(ask(n, ties, { seeds: [0, 1] }));
        expect(far(two, 0, 1)).to.be.above(0.35 * W);
        const one = place(ask(n, ties, { seeds: [1] }));
        expect(Math.hypot(one.x[1] - W / 2, one.y[1] - H / 2)).to.be.below(2);
    });
    it("somebody of the map made a seed: the others move little, the seeds are still apart", () => {
        const b = { ...a, seeds: [0, 1, 2, 65], was: wvPnKeep(a, P) }, Q = place(b);
        expect(mean(Array.from({ length: n }, (_, i) => (i === 65 ? 0 : far(P, i, i, Q))))).to.be.below(20);
        for (const s of [0, 1, 2]) expect(far(Q, 65, s), "from " + s).to.be.above(0.13 * W);
        expect(onAnother(b, Q)).to.deep.equal([]);
    });
});

describe("the map of all researchers: lines", () => {
    it("the strongest of each person, and how many are not drawn", () => {
        const ties: Tie[] = [[0, 1, 9], [0, 2, 8], [0, 3, 7], [0, 4, 6], [1, 2, 5], [1, 3, 4], [2, 3, 1], [5, 0, 1]];
        const L = wvPnLines(pairsOf(6, ties), { each: 2 });
        expect(L.lines.map((l) => [l.a, l.b, l.n])).to.deep.equal([[0, 1, 9], [0, 2, 8], [0, 3, 7], [0, 4, 6], [1, 2, 5], [1, 3, 4], [0, 5, 1]]);
        expect(L.left).to.equal(1);
    });
    it("too many: everybody's strongest first", () => {
        const n = 300, { ties, alone } = crowd(n), L = wvPnLines(pairsOf(n, ties), { each: 3, most: 320 }), on = new Set(L.lines.flatMap((l) => [l.a, l.b]));
        expect(L.lines.length).to.be.at.most(320);
        expect(on.size, "each who signs with somebody has a line").to.equal(n - alone.length);
        expect(L.lines.length + L.left).to.equal(new Set(ties.map(([a, b]) => Math.min(a, b) + " " + Math.max(a, b))).size);
    });
});

describe("the map of all researchers: time", () => {
    it("500 people: no step over 50 ms", function () {
        this.retries(2);   // the limit stays; a loaded machine stops a run now and then
        const a = ask(500, crowd(500).ties), g = wvPnPlacesSteps(a);
        let most = 0, t = performance.now(), n = 0;
        for (;;) { const s = g.next(), now = performance.now(); most = Math.max(most, now - t); n++; t = performance.now(); if (s.done) break; }
        expect(most, n + " steps").to.be.below(50);
    });
});
