// lib/conn-places.ts: strength by all the ways, groups, places of the round map, a group's words -- on INVENTED graphs.
import { expect } from "chai";
import { wvCbRun } from "../../src/lib/ref-citedby";
import { wvCpAddSteps, wvCpByRank, wvCpCloser, wvCpGroupsSteps, wvCpGroupWordsSteps, wvCpGroupWhySteps, wvCpFit, wvCpLanesSteps, wvCpPlaceSteps, wvCpRowName, wvCpRowNames, wvCpStrengthSteps, wvCpTitleWords, wvCpWritten, wvCpTouching, wvCpYearX } from "../../src/lib/conn-places";
import type { WvCpGraph, WvCpPlaces } from "../../src/lib/conn-places";

function graph(n: number, pairs: Array<[number, number]>): WvCpGraph {
    const l = Array.from({ length: n }, () => new Set<number>());
    for (const [a, b] of pairs) if (a !== b) { l[a].add(b); l[b].add(a); }
    const off = new Int32Array(n + 1);
    l.forEach((s, i) => { off[i + 1] = off[i] + s.size; });
    return { n, off, to: Int32Array.from(l.flatMap((s) => Array.from(s).sort((a, b) => a - b))) };
}
const chance = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** `n` papers in `k` subjects, each linked to `m` others, nine in ten of its own subject; paper 0 is in the middle, linked to 30. */
function library(n: number, k: number, m: number, seed = 5): WvCpGraph {
    const r = chance(seed), pairs: Array<[number, number]> = [];
    for (let i = 1; i < n; i++) for (let j = 0; j < m; j++) { const o = r() < 0.9 ? Math.floor(r() * n / k) * k + i % k : Math.floor(r() * n); if (o && o < n) pairs.push([i, o]); }
    for (let j = 0; j < 30; j++) pairs.push([0, 1 + Math.floor(r() * (n - 1))]);
    return graph(n, pairs);
}
const strength = (g: WvCpGraph, mid = 0, far = false) => wvCbRun(wvCpStrengthSteps(g, mid, far));
const nearest = (s: Float64Array, most: number) => Array.from(s.keys()).filter((i) => i && s[i] > 0).sort((a, b) => s[b] - s[a]).slice(0, most);
const X = 322, Y = 216;

/** The rule, walked way by way. */
function walked(g: WvCpGraph, mid: number): number[] {
    const out = Array.from({ length: g.n }, () => 0), deg = (a: number) => g.off[a + 1] - g.off[a];
    const go = (path: number[], w: number): void => {
        const i = path[path.length - 1];
        if (path.length > 1) out[i] += w;
        if (path.length === 4) return;
        for (const j of g.to.slice(g.off[i], g.off[i + 1])) if (!path.includes(j)) go([...path, j], path.length > 1 ? w / Math.sqrt(deg(i)) : w);
    };
    go([mid], 1);
    return out;
}

describe("lib/conn-places -- how strongly a paper is connected", () => {
    it("every way of one, two and three links, each paper passed dividing it by the root of its links", () => {
        for (const seed of [1, 2, 3]) {
            const r = chance(seed), g = graph(12, Array.from({ length: 26 }, () => [Math.floor(r() * 12), Math.floor(r() * 12)])), s = strength(g), w = walked(g, 0);
            for (let i = 1; i < 12; i++) expect(s[i], `paper ${i}`).to.be.closeTo(w[i], 1e-9);
            expect(s[0], "the middle itself").to.equal(0);
        }
    });
    it("nine ways of two links are stronger than a direct citation with no other", () => {
        const g = graph(12, [[0, 1], ...Array.from({ length: 9 }, (_, i) => [[0, 2 + i], [2 + i, 11]] as Array<[number, number]>).flat()]), s = strength(g);
        expect(s[11]).to.be.above(s[1]);
        expect(s[1]).to.equal(1);
    });
    it("a way through a paper linked to everything counts less", () => {
        const s = strength(graph(45, [[0, 1], [1, 2], [0, 3], [3, 4], ...Array.from({ length: 40 }, (_, i) => [1, 5 + i] as [number, number])]));
        expect(s[2]).to.be.below(s[4]);
    });
    it("further than three links: nothing, or an order far below", () => {
        const g = graph(8, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]), s = strength(g), far = strength(g, 0, true);
        expect([s[4], s[5]]).to.deep.equal([0, 0]);
        expect(far[4]).to.be.above(far[5]);
        expect(far[5]).to.be.above(0);
        expect(far[4]).to.be.below(1e-5);
        expect([far[6], far[7]], "no way at all").to.deep.equal([0, 0]);
    });
    it("distance: the rank, equal ones at one distance, the last inside the map", () => {
        const d = wvCpByRank([3, 1, 2, 0], [1, 5, 1, 9]);
        expect(Array.from(d)).to.deep.equal([0, 1, 0, 0].map((_, i) => Math.sqrt([0.5, 1.5, 3, 3][[0, 1, 2, 3][i]] / 4)));
    });
});

describe("lib/conn-places -- the places", () => {
    const g = library(1500, 6, 5), s = strength(g), sub = nearest(s, 450), rad = sub.map((v) => Math.min(9.5, 2.4 + (g.off[v + 1] - g.off[v]) / 6)), room = { X, Y };
    const P: WvCpPlaces = wvCbRun(wvCpPlaceSteps(g, 0, sub, wvCpByRank(sub, s), rad, room));
    const at = (p: { x: Float64Array; y: Float64Array }, i: number) => Math.hypot(p.x[i] / X, p.y[i] / Y);

    it("the same paper gives the same map", () => {
        expect(wvCbRun(wvCpPlaceSteps(g, 0, sub, wvCpByRank(sub, s), rad, room))).to.deep.equal(P);
    });
    it("in the map, off the middle, no dot on another where 300 are shown", () => {
        for (let i = 0; i < sub.length; i++) { expect(at(P, i)).to.be.at.most(1.0001); expect(at(P, i)).to.be.at.least(0.0999); }
        for (const n of [40, 120, 300]) { const z = wvCpCloser(P.x, P.y, n, X, Y); expect(wvCpTouching(P.x.map((v) => v * z), P.y.map((v) => v * z), rad, n), n + " shown").to.be.at.most(3); }
    });
    it("600 large dots on a small map: none on another, a distance gives way a little more where there is no room", () => {
        // 3.9, 3.7 and 4.2 px deep before (2026-12-27).
        for (const [w, h, seed] of [[420, 560, 8], [500, 430, 7], [640, 500, 12]]) {
            const m = library(900, 6, 3, seed), t = strength(m), l = nearest(t, 600), f = wvCpFit(l.length, w, h), r = l.map((v) => f * Math.min(12, 6 + (m.off[v + 1] - m.off[v]) / 3)), R = { X: w / 2 - 12, Y: h / 2 - 20 }, d = wvCpByRank(l, t);
            const p = wvCbRun(wvCpPlaceSteps(m, 0, l, d, r, R));
            let deep = 0;
            for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) deep = Math.max(deep, r[i] + r[j] - Math.hypot(p.x[i] - p.x[j], p.y[i] - p.y[j]));
            expect(deep, `${w} x ${h}`).to.be.below(0.1);
            for (let i = 0; i < l.length; i++) expect(Math.abs(Math.hypot(p.x[i] / R.X, p.y[i] / R.Y) - (0.1 + 0.9 * d[i]))).to.be.at.most(0.0801);
        }
    });
    it("a stronger paper is nearer: by no more than the little a dot gives way", () => {
        const d = wvCpByRank(sub, s);
        for (let i = 0; i < sub.length; i++) expect(Math.abs(at(P, i) - (0.1 + 0.9 * d[i]))).to.be.at.most(0.0201);
    });
    it("showing fewer keeps every angle, and the order of the distances", () => {
        const z = wvCpCloser(P.x, P.y, 40, X, Y);
        expect(z).to.be.above(1);
        for (let i = 0; i < 40; i++) expect(Math.atan2(P.y[i] * z, P.x[i] * z)).to.be.closeTo(Math.atan2(P.y[i], P.x[i]), 1e-12);
        expect(Math.max(...Array.from({ length: 40 }, (_, i) => at(P, i) * z))).to.be.closeTo(1, 1e-9);
    });
    it("linked papers are one group, near each other", () => {
        const of = wvCbRun(wvCpGroupsSteps(g, sub, 0));
        expect(of).to.deep.equal(P.g);
        // The groups found are the six subjects: most papers of a group are of one.
        let right = 0;
        for (const x of new Set(of)) { const n: Record<number, number> = {}; of.forEach((y, i) => { if (y === x) n[sub[i] % 6] = (n[sub[i] % 6] || 0) + 1; }); right += Math.max(...Object.values(n)); }
        expect(right / sub.length).to.be.above(0.75);
        const d = { in: [0, 0], out: [0, 0] };
        for (let i = 0; i < 200; i++) for (let j = 0; j < i; j++) { const t = of[i] === of[j] ? d.in : d.out; t[0] += Math.hypot(P.x[i] - P.x[j], P.y[i] - P.y[j]); t[1]++; }
        expect(d.in[0] / d.in[1]).to.be.below(0.8 * d.out[0] / d.out[1]);
    });
    it("one paper, two, none; papers linked to nothing but the middle", () => {
        for (const n of [0, 1, 2, 5]) {
            const h = graph(7, Array.from({ length: n }, (_, i) => [0, 1 + i])), t = strength(h), l = nearest(t, 100), p = wvCbRun(wvCpPlaceSteps(h, 0, l, wvCpByRank(l, t), l.map(() => 3), room));
            expect(p.x).to.have.length(n);
            expect(Array.from(p.x).concat(Array.from(p.y)).every((v) => Number.isFinite(v))).to.equal(true);
            expect(wvCpTouching(p.x, p.y, l.map(() => 3))).to.equal(0);
        }
    });

    it("a filter's further papers stand outside, touch nobody, and move nobody", () => {
        const all = nearest(s, 1400), shown = sub.slice(0, 300), pass = (v: number) => v % 3 === 0;
        const stay = shown.map((_, i) => i).filter((i) => pass(shown[i])), extra = all.slice(300).filter(pass).slice(0, 300 - stay.length), radX = extra.map(() => 3.5), was = JSON.stringify([Array.from(P.x), Array.from(P.y)]);
        const p300 = wvCbRun(wvCpPlaceSteps(g, 0, shown, wvCpByRank(shown, s), rad, room)), A = wvCbRun(wvCpAddSteps(g, shown, p300, rad, stay, extra, radX, room));
        expect(JSON.stringify([Array.from(P.x), Array.from(P.y)])).to.equal(was);
        for (let j = 0; j < extra.length; j++) expect(at(A, j), "outside").to.be.above(0.95);
        const x = [...stay.map((i) => p300.x[i]), ...A.x], y = [...stay.map((i) => p300.y[i]), ...A.y], r = [...stay.map((i) => rad[i]), ...radX], z = wvCpCloser(x, y, x.length, X, Y);
        expect(z, "the map moves back").to.be.below(1);
        expect(wvCpTouching(x.map((v) => v * z), y.map((v) => v * z), r)).to.be.at.most(4);
        expect(wvCbRun(wvCpAddSteps(g, shown, p300, rad, stay, [], [], room)).x).to.have.length(0);
    });

    it("papers added outside: none on another either, where there is little room", () => {
        // 1 px deep before (2026-12-27).
        const m = library(500, 6, 3, 4), t = strength(m), all = nearest(t, 500), l = all.slice(0, 300), late = all.slice(300), R = { X: 667 / 2 - 12, Y: 330 / 2 - 20 }, size = (v: number) => Math.min(9.5, 3 + (m.off[v + 1] - m.off[v]) / 3), r = l.map(size), rX = late.map(size);
        const p = wvCbRun(wvCpPlaceSteps(m, 0, l, wvCpByRank(l, t), r, R)), A = wvCbRun(wvCpAddSteps(m, l, p, r, l.map((_, i) => i), late, rX, R));
        // The map moves back to show them all, and the dots shrink with it (wvCvZoom).
        const x = [...p.x, ...A.x], y = [...p.y, ...A.y], rad = [...r, ...rX], z = Math.min(1, wvCpCloser(x, y, x.length, R.X, R.Y));
        let deep = 0;
        for (let i = l.length; i < x.length; i++) for (let j = 0; j < i; j++) deep = Math.max(deep, z * (rad[i] + rad[j] - Math.hypot(x[i] - x[j], y[i] - y[j])));
        expect(deep).to.be.below(0.1);
    });
    it("by the years, crowded ones too: no dot on another, none far from its year", () => {
        // 290 papers in six groups on 667 x 300 to 430 px: up to 6.2 px deep before (2026-12-27): those of one year stood at one x, and nothing pushed them aside.
        let worst = 0, moved = 0, at = "", least = 1;
        for (const seed of [1, 2, 3, 4, 5, 6]) for (const h of [300, 360, 430]) {
            const r = chance(seed), n = 290, own = Array.from({ length: n }, () => Math.floor(r() * 6)), year = own.map((k) => 1978 + Math.min(46, Math.floor(8 * k * r() + 14 * r() + (r() < 0.4 ? 26 : 0)))), rad = own.map(() => 3 + 6.5 * r() ** 2);
            const room = { w: 667, h, from: 1984, to: 2024 }, L = wvCbRun(wvCpLanesSteps(year, own, [0, 1, 2, 3, 4, 5], rad, room));
            least = Math.min(least, L.scale);
            for (let i = 0; i < n; i++) {
                moved = Math.max(moved, year[i] <= 1984 ? 0 : Math.abs(L.x[i] - wvCpYearX(year[i], room)));
                for (let j = 0; j < i; j++) { const d = L.rad[i] + L.rad[j] - Math.hypot(L.x[i] - L.x[j], L.y[i] - L.y[j]); if (d > worst) { worst = d; at = `seed ${seed}, ${h} px high, ${year[i]} and ${year[j]}, scale ${L.scale.toFixed(1)}`; } }
            }
        }
        expect(worst, at).to.be.below(0.35);
        expect(moved, "off its year, px").to.be.at.most(12.01);
        expect(least, "how much smaller the dots are drawn").to.be.above(0.45);
    });
    it("how many a map holds: between 100 and 600", () => {
        // Their dots have room: smaller ones on a smaller map, as large as ever where there is enough.
        expect([wvCpFit(600, 1483, 870), wvCpFit(600, 600, 175), wvCpFit(150, 600, 175), wvCpFit(0, 100, 100)]).to.deep.equal([1, 0.5, 1, 1]);
    });

    it("all of it in short steps on 12,000 papers", () => {
        const big = library(12000, 20, 6);
        let worst = 0;
        const run = <T>(st: Generator<unknown, T, unknown>): T => { for (;;) { const t = Date.now(), r = st.next(); worst = Math.max(worst, Date.now() - t); if (r.done) return r.value; } };
        const t = run(wvCpStrengthSteps(big, 0, true) as Generator<unknown, Float64Array, unknown>), l = nearest(t, 600);
        run(wvCpPlaceSteps(big, 0, l, wvCpByRank(l, t), l.map(() => 4), room) as Generator<unknown, WvCpPlaces, unknown>);
        expect(worst, "longest step").to.be.below(50);
    });
});

describe("lib/conn-places -- older left, newer right", () => {
    const n = 200, r = chance(9), year = Array.from({ length: n }, (_, i) => (i % 40 === 0 ? 0 : 1960 + Math.floor(r() * 66))), g = year.map((_, i) => (i % 50 === 0 ? 100 + i : i % 4)), ring = [2, 0, 1, 3, 100, 150], room = { w: 668, h: 472, from: 1970, to: 2026 };
    const L = wvCbRun(wvCpLanesSteps(year, g, ring, year.map(() => 4), room));
    it("each at its year, a little beside it at most; without a year in a column of its own", () => {
        for (let i = 0; i < n; i++) expect(Math.abs(L.x[i] - wvCpYearX(year[i], room))).to.be.at.most(year[i] > 1970 ? 4 : 14);
        expect(wvCpYearX(0, room), "no year: before the oldest").to.be.below(wvCpYearX(1901, room) - 14);
        expect(wvCpYearX(1970, room), "to 1970").to.equal(wvCpYearX(1901, room));
        expect(wvCpYearX(2026, room)).to.equal(668 - 14);
    });
    it("each group in its lane, the small groups in one together, few dots on another", () => {
        expect(Array.from(L.lanes.keys())).to.deep.equal([2, 0, 1, 3, -1]);
        for (let i = 0; i < n; i++) { const [a, b] = L.lanes.get(L.lanes.has(g[i]) ? g[i] : -1)!; expect(L.y[i]).to.be.within(a, b); }
        expect(L.scale).to.be.within(0.39, 1);
        if (L.scale > 0.5) expect(wvCpTouching(L.x, L.y, L.rad)).to.be.at.most(n / 50);
    });
});

describe("lib/conn-places -- a group's words", () => {
    const words = (titles: string[], g: number[]) => wvCbRun(wvCpGroupWordsSteps(titles, g));
    it("a title's words and pairs, small words left out, films as film", () => {
        expect(Array.from(wvCpTitleWords("The <i>Thin</i> films of a gas"))).to.deep.equal([["thin", "thin"], ["film", "films"], ["thin film", "thin films"], ["gas", "gas"]]);
        expect(Array.from(wvCpTitleWords("Étude des écoulements").keys())).to.deep.equal(["étude", "écoulement"]);
    });
    it("the pair that the group's titles hold and the others do not, with its count", () => {
        const titles = [...Array.from({ length: 6 }, (_, i) => "Thin films " + "abcdef"[i].repeat(4)), ...Array.from({ length: 6 }, (_, i) => "Bouncing jets " + "ghijkl"[i].repeat(4))], g = titles.map((_, i) => (i < 6 ? 1 : 2));
        titles[5] = "Something else";
        expect(Array.from(words(titles, g))).to.deep.equal([[1, { word: "Thin films", n: 5, of: 6 }], [2, { word: "Bouncing jets", n: 6, of: 6 }]]);
    });
    it("the capitals are those of the titles: CRISPR, RNA, mRNA, a name; not those of a title in capitals", () => {
        // Real titles, as Crossref has them.
        const crispr = ["Multiplex Genome Engineering Using CRISPR/Cas Systems", "RNA-Guided Human Genome Engineering via Cas9", "Development and Applications of CRISPR-Cas9 for Genome Engineering",
            "Genome-Scale CRISPR-Cas9 Knockout Screening in Human Cells", "CRISPR Provides Acquired Resistance Against Viruses in Prokaryotes", "Genetic Screens in Human Cells Using the CRISPR-Cas9 System"];
        expect(wvCpWritten("crispr", crispr)).to.equal("CRISPR");
        expect(wvCpWritten("tio2", ["Films of TiO<sub>2</sub> on glass", "Growth of TiO<sub>2</sub> films"]), "a subscript is part of the word").to.equal("TiO2");
        expect(wvCpWritten("crispr-cas9", crispr)).to.equal("CRISPR-Cas9");
        expect(wvCpWritten("genome engineering", crispr), "title case says nothing").to.equal("Genome engineering");
        const rna = ["Potent and specific genetic interference by double-stranded RNA in Caenorhabditis elegans", "Integrative analysis of 111 reference human epigenomes", "mRNA vaccines \u2014 a new era in vaccinology", "RNA velocity of single cells"];
        expect(wvCpWritten("rna", rna)).to.equal("RNA");
        expect(wvCpWritten("mrna vaccines", rna), "a small first letter stays").to.equal("mRNA vaccines");
        expect(wvCpWritten("bubble", ["THE BUBBLE", "THE BUBBLE", "Bubble bursting", "On the Bubble"])).to.equal("Bubble");
        expect(wvCpWritten("drops leidenfrost", ["Leidenfrost drops", "On the Leidenfrost effect of small drops", "Self-propelled Leidenfrost droplets"])).to.equal("Drops Leidenfrost");
        // At a group, end to end.
        const t = [...Array.from({ length: 5 }, (_, i) => "RNA folding " + "abcde"[i].repeat(4)), ...Array.from({ length: 6 }, (_, i) => "Bouncing jets " + "uvwxyz"[i].repeat(4))];
        expect(Array.from(words(t, t.map((_, i) => (i < 5 ? 1 : 2))).values()).map((x) => x.word)).to.have.members(["RNA folding", "Bouncing jets"]);
    });
    it("no word: everywhere the same, in fewer than three titles, or a group of four", () => {
        const all = Array.from({ length: 12 }, () => "Thin films");
        expect(words(all, all.map((_, i) => i % 2)).size, "the same in both").to.equal(0);
        expect(words(["Films", "Films", "Jets", "Drops", "Foams", "", ""], [1, 1, 1, 1, 1, 2, 2]).size, "two titles").to.equal(0);
        expect(words(["Films", "Films", "Films", "Films", "Jets", "Jets"], [1, 1, 1, 1, 2, 2]).size, "a group of four").to.equal(0);
    });
});

describe("lib/conn-places -- why papers are one group", () => {
    /** Links `a` cites `b`, with their way as lib/conn-depth.ts has it. */
    const cited = (n: number, pairs: Array<[number, number]>) => {
        const g = graph(n, pairs), way = new Uint8Array(g.to.length);
        for (let i = 0; i < n; i++) for (let k = g.off[i]; k < g.off[i + 1]; k++) for (const [a, b] of pairs) { if (a === i && b === g.to[k]) way[k] |= 1; if (b === i && a === g.to[k]) way[k] |= 2; }
        return { ...g, way };
    };
    const why = (n: number, pairs: Array<[number, number]>, sub: number[], g: number[]) => wvCbRun(wvCpGroupWhySteps(cited(n, pairs), sub, g));
    it("the papers its own papers cite most, whoever else cites them", () => {
        // 1 to 6 are one group: 3 to 6 cite 1, three of them 2; 7 to 11 are another, all of which cite 6.
        const w = why(12, [[3, 1], [4, 1], [5, 1], [6, 1], [3, 2], [4, 2], [5, 2], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6]], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1]);
        expect(w.get(0)).to.deep.equal({ of: 6, cited: [[1, 4], [2, 3]], hub: null });
    });
    it("none is cited by three of them: the paper linked to the most of them, when it is to three or more", () => {
        // 1 cites 2 to 6, which are in no library: nobody knows what they cite.
        const w = why(12, [[1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [7, 8], [9, 10]], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1]);
        expect(w.get(0)).to.deep.equal({ of: 6, cited: [], hub: [1, 5] });
        expect(w.get(1), "nothing is made up").to.deep.equal({ of: 5, cited: [], hub: null });
    });
    it("a group of four has none; papers cited as often stand in the map's order, the nearest first", () => {
        const w = why(10, [[3, 2], [4, 2], [5, 2], [3, 1], [4, 1], [5, 1], [6, 7], [8, 7]], [2, 1, 3, 4, 5, 6, 7, 8, 9], [0, 0, 0, 0, 0, 1, 1, 1, 1]);
        expect(Array.from(w.keys())).to.deep.equal([0]);
        expect(w.get(0)!.cited).to.deep.equal([[2, 3], [1, 3]]);
    });
});

describe("lib/conn-places -- the walk orders only the papers further than three links", () => {
    it("two papers linked to the middle are as strong as each other, `far` or not; one further away has an order all the same", () => {
        // 0-1, 0-2, 2-3, 3-4, 4-5: 4 and 5 are three and four links away.
        const g = graph(6, [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5]]), a = strength(g), b = strength(g, 0, true);
        expect(b[1]).to.equal(b[2]);
        for (const i of [1, 2, 3, 4]) expect(b[i], "paper " + i).to.equal(a[i]);
        expect(a[5]).to.equal(0);
        expect(b[5]).to.be.within(1e-12, a[4] / 1000);
        const d = wvCpByRank([1, 2, 3], b);
        expect(d[0]).to.equal(d[1]);
    });
});

describe("lib/conn-places -- a formula keeps its number", () => {
    it("\"TiO<sub>2</sub>\" is one word, \"tio2\"; another tag still parts two words", () => {
        expect(Array.from(wvCpTitleWords("TiO<sub>2</sub> surfaces, H<SUB>2</SUB>O and Cu<sup class=\"x\">2+</sup>").keys())).to.include.members(["tio2", "h2o", "cu2"]);
        expect(Array.from(wvCpTitleWords("<i>Drops</i><b>glass</b>").keys())).to.include.members(["drop", "glass"]);
    });
});

describe("lib/conn-places -- the name of a row, by the years", () => {
    // "Around", "Aldermoor", "and", "Eskelund", "2016".
    const words = [42, 62, 20, 50, 26], row = (high: number) => ({ top: 100, bottom: 100 + high });
    it("a high row: all its lines, in its middle; a lower one: those it has room for; too low for two: one, cut", () => {
        expect(wvCpRowName(words, row(62), [])).to.deep.equal({ x: 6, y: 105, w: 88, h: 52, lines: 4, whole: true });
        expect(wvCpRowName(words, row(34), [])).to.deep.equal({ x: 6, y: 104, w: 88, h: 26, lines: 2, whole: false });
        for (const high of [25, 16, 10]) expect(wvCpRowName(words, row(high), [])).to.include({ w: 88, h: 16, lines: 1 });
        expect(wvCpRowName([40], row(62), [])).to.include({ h: 16, lines: 1 });
    });
    it("a dot whose place is not a number: it ends, as wide as ever", () => {
        expect(wvCpRowName(words, row(62), [{ x: NaN, y: 131, r: 9 }])).to.deep.equal({ x: 6, y: 105, w: 88, h: 52, lines: 4, whole: true });
    });
    it("never on a dot beside it, and as wide as ever where the dot is above or below it", () => {
        expect(wvCpRowName(words, row(62), [{ x: 84, y: 131, r: 9 }])).to.deep.equal({ x: 6, y: 105, w: 68, h: 52, lines: 4, whole: false });
        expect(wvCpRowName(words, row(62), [{ x: 84, y: 102, r: 2 }]).w).to.equal(88);
        const r = chance(3);
        for (let k = 0; k < 500; k++) {
            const high = 10 + r() * 90, dots = Array.from({ length: 6 }, () => ({ x: 60 + r() * 60, y: 100 + r() * high, r: 2 + r() * 9 })), n = wvCpRowName(words, row(high), dots);
            for (const d of dots) expect(d.x - d.r >= n.x + n.w || d.y + d.r <= n.y || d.y - d.r >= n.y + n.h, JSON.stringify([n, d])).to.equal(true);
            if (n.lines > 1) expect(n.y >= 99.5 && n.y + n.h <= 100.5 + high, "inside its row").to.equal(true);
        }
    });
    // Six wide a letter: "Around Sandoval" is too wide for a line, "Sandoval 2019" is not.
    const said = (...rows: Array<[string, string | undefined, number]>) => wvCpRowNames(rows.map(([text, short, high]) => ({ text, short, ...row(high) })), (t) => t.length * 6, []).map((n) => [n.text, n.lines, n.whole]);
    const S = "Around Sandoval and Quennell 2019", s = "Around Sandoval 2019", O = "Around Okafor and Aldermoor 2017", o = "Around Okafor 2017";
    it("too low for the whole name: by its first author; high enough: whole, never shorter", () => {
        expect(said([S, s, 34], [O, o, 34])).to.deep.equal([[s, 2, true], [o, 2, true]]);
        expect(said([S, s, 62], [O, o, 62]).map((x) => x[0])).to.deep.equal([S, O]);
    });
    it("too low for that too: the short name, cut; a word, which has no shorter one: cut as before", () => {
        expect(said([S, s, 20])).to.deep.equal([[s, 1, false]]);
        expect(said(["Droplet splashing", undefined, 20], ["Around Bonn 2009", "Around Bonn 2009", 20])).to.deep.equal([["Droplet splashing", 1, false], ["Around Bonn 2009", 1, false]]);
    });
    it("two rows never read the same: both keep the long name, also where the other is that name whole", () => {
        const T = "Around Sandoval and Aldermoor 2019";
        expect(said([S, s, 34], [T, s, 34], [O, o, 34]).map((x) => x[0])).to.deep.equal([S, T, o]);
        expect(said([S, s, 34], [s, s, 34]).map((x) => x[0])).to.deep.equal([S, s]);
        // The other is written whole, and is no such name: the short one may stay.
        expect(said([S, s, 34], [T, s, 62]).map((x) => x[0])).to.deep.equal([s, T]);
    });
});
