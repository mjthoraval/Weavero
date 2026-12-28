// lib/conn-way.ts: why a paper is on the Connections map, the papers between it and the center -- on INVENTED graphs.
import { expect } from "chai";
import { wvCbRun } from "../../src/lib/ref-citedby";
import type { WvCdGraph } from "../../src/lib/conn-depth";
import { wvCsBaseSteps } from "../../src/lib/conn-seeds";
import { WV_CW_MOST, WV_CW_R, wvCwChainLines, wvCwGuests, wvCwMore, wvCwNameOf, wvCwPlaces, wvCwWay, wvCwWho } from "../../src/lib/conn-way";
import type { WvCwAsk, WvCwRoom, WvCwSpot } from "../../src/lib/conn-way";

/** `pairs`: who cites whom. */
function graph(n: number, pairs: Array<[number, number]>): WvCdGraph {
    const l = Array.from({ length: n }, () => new Map<number, number>()), put = (a: number, b: number, w: number) => { l[a].set(b, (l[a].get(b) || 0) | w); };
    for (const [a, b] of pairs) if (a !== b) { put(a, b, 1); put(b, a, 2); }
    const off = new Int32Array(n + 1), all = l.map((m) => Array.from(m).sort((a, b) => a[0] - b[0]));
    all.forEach((s, i) => { off[i + 1] = off[i] + s.length; });
    return { n, ids: l.map((_, i) => [i + 1000]), at: new Map(l.map((_, i) => [i + 1000, i])), outAt: new Map(), off, to: Int32Array.from(all.flatMap((s) => s.map((x) => x[0]))), way: Uint8Array.from(all.flatMap((s) => s.map((x) => x[1]))) };
}
const chance = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const base = (g: WvCdGraph, mids: number[]) => wvCbRun(wvCsBaseSteps(g, mids, 0));
const way = (g: WvCdGraph, mids: number[], i: number) => { const b = base(g, mids); return wvCwWay(g, mids, b.s, b.reach, i); };

describe("conn-way: which papers are between", () => {
    it("a paper linked to the center directly has none: its line is the reason", () => {
        const g = graph(4, [[0, 1], [0, 2], [2, 1]]);
        expect(way(g, [0], 1)).to.equal(null);
        expect(way(g, [0], 0), "the center itself").to.equal(null);
        expect(way(g, [0], 3), "linked to nothing").to.equal(null);
    });
    it("with two links: all that are linked to both, the strongest first", () => {
        // 1, 2 and 3 are between 0 and 4; 5 is linked to 0 alone, 6 to 4 alone.
        const g = graph(9, [[0, 1], [2, 0], [0, 3], [1, 4], [2, 4], [4, 3], [0, 5], [6, 4], [1, 7], [1, 8]]), b = base(g, [0]), w = wvCwWay(g, [0], b.s, b.reach, 4)!;
        expect(w.chain).to.equal(false);
        expect(w.seed).to.equal(0);
        expect(w.between.slice().sort()).to.eql([1, 2, 3]);
        for (let k = 1; k < 3; k++) expect(b.s[w.between[k - 1]]).to.be.at.least(b.s[w.between[k]]);
    });
    it("with more links: one shortest way, from the paper to the center, each time by the strongest", () => {
        const g = graph(8, [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5], [5, 6]]), b = base(g, [0]), w = wvCwWay(g, [0], b.s, b.reach, 6)!;
        expect(w.chain).to.equal(true);
        expect(w.between.length).to.equal(b.reach[6] - 1);
        expect(w.between[0]).to.equal(5);
        expect(w.between[1]).to.equal(b.s[3] >= b.s[4] ? 3 : 4);
        expect(w.between.map((k) => b.reach[k])).to.eql([3, 2, 1]);
    });
    it("with several papers in the center: to the one it is linked to the most, no other of them between", () => {
        // 0 and 1 are the center; 5 is linked to 1 through 2 and 3, to 0 through 4 and through 1.
        const g = graph(6, [[1, 2], [1, 3], [0, 4], [2, 5], [3, 5], [4, 5], [0, 1]]), w = way(g, [0, 1], 5)!;
        expect(w.seed).to.equal(1);
        expect(w.between.slice().sort()).to.eql([2, 3]);
    });
    it("six at most, those on the map included; of a chain, all", () => {
        const w = { between: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], seed: 0, chain: false };
        expect(WV_CW_MOST).to.equal(6);
        expect(wvCwGuests(w, () => false)).to.eql({ guests: [1, 2, 3, 4, 5, 6], hidden: 10 });
        expect(wvCwGuests(w, (k) => k === 2 || k === 9)).to.eql({ guests: [1, 3, 4, 5], hidden: 8 });
        expect(wvCwGuests(w, (k) => k > 3), "seven are there").to.eql({ guests: [], hidden: 3 });
        expect(wvCwGuests(w, () => true)).to.eql({ guests: [], hidden: 0 });
        expect(wvCwGuests({ ...w, chain: true }, (k) => k === 1).guests.length).to.equal(9);
    });
    it("the lines of a chain: at the paper its own, further on as seen from the center", () => {
        // 0 cites 1, 1 cites 2, 2 cites 3: from 3, cited; the others are references of the nearer one.
        const cited = graph(4, [[0, 1], [1, 2], [2, 3]]), citing = graph(4, [[1, 0], [2, 1], [3, 2]]), w = { between: [2, 1], seed: 0, chain: true };
        expect(wvCwChainLines(cited, w, 3)).to.eql([
            { from: 2, to: 3, kind: "citing", of: "own", both: false },
            { from: 1, to: 2, kind: "references", of: "center", both: false },
            { from: 0, to: 1, kind: "references", of: "center", both: false }]);
        expect(wvCwChainLines(citing, w, 3)).to.eql([
            { from: 3, to: 2, kind: "references", of: "own", both: false },
            { from: 2, to: 1, kind: "citing", of: "center", both: false },
            { from: 1, to: 0, kind: "citing", of: "center", both: false }]);
    });
});

const room = (dots: WvCwRoom["dots"] = [], boxes: WvCwRoom["boxes"] = []): WvCwRoom => ({ dots, boxes, w: 900, h: 700, nameH: 14 });
const ME = { x: 700, y: 200, r: 5 }, HUB = { x: 450, y: 350, r: 18 }, ask = (n: number, more: Partial<WvCwAsk> = {}): WvCwAsk[] => Array.from({ length: n }, () => ({ w: 74, from: ME, to: HUB, t: 0.5, ...more }));
const cloud = (n: number, seed: number, lit = false): WvCwRoom["dots"] => { const r = chance(seed); return Array.from({ length: n }, () => ({ x: r() * 900, y: r() * 700, r: 2.5 + r() * 5, lit: lit && r() < 0.1 })).filter((d) => [ME, HUB].every((p) => Math.hypot(d.x - p.x, d.y - p.y) > d.r + p.r)); };
const inside = (s: WvCwSpot) => s.name.x >= 0 && s.name.y >= 0 && s.name.x + s.name.w <= 900 && s.name.y + s.name.h <= 700;
const gap = (b: WvCwSpot["name"], d: { x: number; y: number }) => Math.hypot(d.x - Math.max(b.x, Math.min(b.x + b.w, d.x)), d.y - Math.max(b.y, Math.min(b.y + b.h, d.y)));
const apart = (a: WvCwSpot["name"], b: WvCwSpot["name"]) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe("conn-way: where the guests stand", () => {
    it("one alone in an empty map: in the middle of the way", () => {
        const [s] = wvCwPlaces(ask(1), room());
        expect(Math.hypot(s!.x - 575, s!.y - 275)).to.be.below(1);
    });
    for (const [n, seed] of [[120, 1], [300, 2], [600, 3]] as const) it(`six among ${n} dots: none covers a dot, a name or a lit dot, all are inside`, () => {
        const o = room(cloud(n, seed, true), [{ x: 400, y: 371, w: 100, h: 16 }]), all = wvCwPlaces(ask(6), o), got = all.filter((s): s is WvCwSpot => !!s);
        expect(got.length).to.be.at.least(n > 400 ? 3 : 6);
        for (const s of got) {
            expect(inside(s)).to.equal(true);
            for (const d of o.dots) { expect(Math.hypot(d.x - s.x, d.y - s.y)).to.be.at.least(d.r + WV_CW_R); if (d.lit) expect(gap(s.name, d)).to.be.at.least(d.r); }
            expect(apart(s.name, o.boxes[0])).to.equal(true);
            for (const t of got) if (t !== s) { expect(apart(s.name, t.name)).to.equal(true); expect(Math.hypot(t.x - s.x, t.y - s.y)).to.be.above(2 * WV_CW_R); expect(gap(s.name, t)).to.be.at.least(WV_CW_R); }
        }
    });
    it("no room for its name: it is not placed at all", () => {
        expect(wvCwPlaces(ask(1), room([], [{ x: 0, y: 0, w: 900, h: 700 }]))).to.eql([null]);
        expect(wvCwPlaces(ask(1, { w: 2000 }), room())).to.eql([null]);
    });
    it("by the years: at its own year, on a free height", () => {
        const o = room([{ x: 300, y: 275, r: 6 }]), [s] = wvCwPlaces(ask(1, { x: 300 }), o);
        expect(s!.x).to.equal(300);
        expect(Math.abs(s!.y - 275)).to.be.within(11, 40);
    });
    it("zoomed, the center out of sight: on the part of the way that is seen", () => {
        const far = { x: -3000, y: 2500, r: 18 }, got = wvCwPlaces(ask(3, { to: far }), room());
        for (const s of got) { expect(s).to.not.equal(null); expect(inside(s!)).to.equal(true); }
    });
    it("very near the center: still on no dot", () => {
        const near = { x: 480, y: 350, r: 5 }, got = wvCwPlaces(ask(4, { from: near }), room());
        for (const s of got) for (const e of [near, HUB]) expect(Math.hypot(s!.x - e.x, s!.y - e.y)).to.be.above(e.r + WV_CW_R);
    });
    it("the same answer for the same papers, and the dots given are not changed", () => {
        const o = room(cloud(200, 7)), was = JSON.stringify(o), a = wvCwPlaces(ask(6), o);
        expect(wvCwPlaces(ask(6), o)).to.eql(a);
        expect(JSON.stringify(o)).to.equal(was);
    });
    it("the number of the others: on no dot, no name, no line", () => {
        const o = room(cloud(150, 4)), spots = wvCwPlaces(ask(6), o).filter((s): s is WvCwSpot => !!s), b = wvCwMore(ME, HUB, 22, spots, o)!;
        expect(b).to.not.equal(null);
        for (const d of [...o.dots, ...spots.map((s) => ({ ...s, r: WV_CW_R }))]) expect(gap(b, d)).to.be.at.least(d.r);
        for (const s of spots) expect(apart(b, s.name)).to.equal(true);
        expect(wvCwMore(ME, HUB, 22, [], room([], [{ x: 0, y: 0, w: 900, h: 700 }]))).to.equal(null);
    });
    it("fast: one paper of 19,000, six guests among 600 dots", function () {
        this.timeout(60000);
        const r = chance(11), n = 19000, pairs: Array<[number, number]> = [];
        for (let i = 1; i < n; i++) for (let j = 0; j < 12; j++) pairs.push([i, Math.floor(r() ** 2 * n)]);
        const g = graph(n, pairs), b = base(g, [40]), two = b.order.filter((i) => b.reach[i] === 2), o = room(cloud(600, 5)), ms: number[] = [];
        for (let k = 0; k < 40; k++) {
            const t = performance.now(), w = wvCwWay(g, [40], b.s, b.reach, two[k * 50 % two.length])!, got = wvCwGuests(w, () => false);
            const spots = wvCwPlaces(ask(got.guests.length), o).filter((s): s is WvCwSpot => !!s);
            wvCwMore(ME, HUB, 22, spots, o);
            ms.push(performance.now() - t);
        }
        ms.sort((x, y) => x - y);
        console.log(`        middle ${ms[20].toFixed(1)} ms, slowest ${ms[39].toFixed(1)} ms`);
        expect(ms[20]).to.be.below(16);
    });
});

describe("lib/conn-way: what a paper between is called", () => {
    const named = (cite: string, title: string) => wvCwNameOf({ cite, title, tip: "" });
    it("its author and year; without them its title, cut when long; never nothing while there is one of the two", () => {
        expect(named("Brissac 1986", "Foam edges at small speed")).to.equal("Brissac 1986");
        expect(named("", " Foam edges ")).to.equal("Foam edges");
        const long = named("", "Foam edges at small speed over a heated surface");
        expect(long).to.equal("Foam edges at small speed o\u2026");
        expect(Array.from(long)).to.have.length(28);
        expect(named("", "")).to.equal("");
    });
    it("beside its dot: who and when; not sure who, the start of its title or of its printed text, without its number", () => {
        const tip = "[56] See the report of the Invented Group, Test Lett. 18, 75 (1981).";
        expect(wvCwNameOf({ cite: "Brissac 1986", title: "Foam edges", tip })).to.equal("Brissac 1986");
        expect(wvCwNameOf({ cite: "", title: "Foam edges", tip })).to.equal("Foam edges");
        expect(wvCwNameOf({ cite: "", title: "", tip })).to.equal("See the report of the Inven\u2026");
        expect(wvCwNameOf({ cite: "", title: "", tip: "" })).to.equal("");
    });
    // A second reader's trial, 2026-12-27.
    it("a text's own number stays, the number of a list goes", () => {
        const of = (tip: string) => wvCwNameOf({ cite: "", title: "", tip });
        expect(of("3D printing of foams")).to.equal("3D printing of foams");
        expect(of("3D Printing of foams")).to.equal("3D Printing of foams");
        expect(of("2D: a flat world")).to.equal("2D: a flat world");
        expect(of("12Norwood foams")).to.equal("Norwood foams");
        for (const who of ["O\u2019Brien, Drops", "D'Angelo, Drops", "E\u0301tienne, Drops"]) expect(of("12" + who)).to.equal(who);
        expect(of("[12] Foam edges")).to.equal("Foam edges");
        expect(of("[12]"), "nothing else").to.equal("[12]");
    });
    it("a year with nobody is no name: the title, else the text, else that year", () => {
        expect(wvCwNameOf({ cite: "2014", title: "Foam edges", tip: "2014. Foam edges" })).to.equal("Foam edges");
        expect(wvCwNameOf({ cite: "2014", title: "", tip: "" })).to.equal("2014");
        expect(wvCwWho("2014")).to.equal(false);
        expect(wvCwWho("")).to.equal(false);
        expect(wvCwWho("Brissac")).to.equal(true);
        expect(wvCwWho("\u674E 2014")).to.equal(true);
    });
    it("nothing to read is not a name: the next one is taken", () => {
        expect(wvCwNameOf({ cite: " \u200B", title: "\u00A0 \u2014", tip: "[3] Foam edges" })).to.equal("Foam edges");
        expect(wvCwNameOf({ cite: "", title: "\u2060", tip: "" })).to.equal("");
    });
    it("one line, without marks of a title or signs that are not seen", () => {
        expect(wvCwNameOf({ cite: "", title: "Foam\n  of <i>E. inventa</i> in H<sub>2</sub>O", tip: "" })).to.equal("Foam of E. inventa in H2O");
        expect(wvCwNameOf({ cite: "", title: "a < b and c > d", tip: "" })).to.equal("a < b and c > d");
        expect(wvCwNameOf({ cite: "", title: "\u202EFoam\u202C ed\u00ADges", tip: "" })).to.equal("Foam edges");
        expect(wvCwNameOf({ cite: "", title: "\u061CFoam\uD800 ed\uDC00ges \u{1F4A7}", tip: "" }), "half a sign").to.equal("Foam edges \u{1F4A7}");
    });
    it("cut between two signs as they are seen, not in one", () => {
        const e = "e\u0301", family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
        expect(wvCwNameOf({ cite: "", title: e.repeat(40), tip: "" })).to.equal(e.repeat(27) + "\u2026");
        expect(wvCwNameOf({ cite: "", title: family.repeat(30), tip: "" })).to.equal(family.repeat(27) + "\u2026");
        expect(wvCwNameOf({ cite: "", title: e.repeat(28), tip: "" }), "it has room").to.equal(e.repeat(28));
    });
});
