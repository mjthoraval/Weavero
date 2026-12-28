// The dots and names of the Connections window's map (src/lib/conn-map.ts).
import { expect } from "chai";
import { wvCmAlong, wvCmAt, wvCmBeside, wvCmCircle, wvCmClear, wvCmFirst, wvCmFree, wvCmLeast, wvCmMark, wvCmNames, wvCmPlaces, WV_CM_MID_H, WV_CM_COVERS, wvCmKeep } from "../../src/lib/conn-map";

describe("the dots and names of a paper's map (lib/conn-map.ts)", () => {
    it("names kept while others are not known yet: first and in their order, without those that are gone; the rest after them, or no other", () => {
        const l = ["a", "b", "c", "d"].map((key) => ({ key }));
        expect(wvCmKeep(l, ["c", "gone", "a"], true).map((s) => s.key)).to.deep.equal(["c", "a"]);
        expect(wvCmKeep(l, ["c", "gone", "a"], false).map((s) => s.key)).to.deep.equal(["c", "a", "b", "d"]);
        expect(wvCmKeep(l, [], false)).to.deep.equal(l);
    });
    it("no name on a ring that many cite", () => {
        const spots = [{ key: "a", own: true, x: 100, y: 100, r: 5 }, ...[[100, 113], [100, 87], [125, 100], [75, 100]].map(([x, y], i) => ({ key: "b" + i, own: false, big: true, x, y, r: 6 }))];
        expect(wvCmNames(spots, [{ key: "a", text: "a", w: 90 }], { w: 400, h: 300 }, 5)).to.deep.equal([]);
    });

    it("where a name is written is one of the places said, at the sides of the map too", () => {
        for (const x of [3, 20, 200, 385, 399]) for (let side = 0; side < 8; side++) {
            const s = { key: "a", x, y: 150, r: 5, own: false, big: false }, n = wvCmNames([s], [{ key: "a", text: "a", w: 100, was: { side, hit: 0 } }], { w: 400, h: 300 }, 5)[0], at = wvCmPlaces(s, 100, 400)[n.at!.side];
            expect([n.x, n.y], `${x}, ${side}`).to.deep.equal(at);
            expect(n.x >= 2 && n.x + 100 <= 398).to.equal(true);
        }
        expect(wvCmNames([{ key: "a", x: 9, y: 9, r: 5, own: false, big: false }], [{ key: "a", text: "a", w: 9, was: { side: 0, hit: 0 } }], { w: 400, h: 300 }, -1)).to.deep.equal([]);
    });
    it("a name there was keeps its place while nothing more is in the way, before any other is written", () => {
        const dot = (key: string, x: number, y: number) => ({ key, x, y, r: 5, own: false, big: false }), box = { w: 400, h: 300 }, a = dot("a", 200, 150), ring = dot("r", 175, 163);
        const at = (spots: Array<ReturnType<typeof dot>>, was?: { side: number; hit: number }) => wvCmNames(spots, [{ key: "a", text: "a", w: 60, was }], box, 5)[0].at;
        expect(at([a, ring]), "fixture: under it is over a ring, so over it").to.deep.equal({ side: 1, hit: 0 });
        expect(at([a, ring], { side: 0, hit: 1 }), "over one as before: it stays").to.deep.equal({ side: 0, hit: 1 });
        expect(at([a, ring], { side: 0, hit: 0 }), "the ring came there: it goes").to.deep.equal({ side: 1, hit: 0 });
        expect(at([a], { side: 3, hit: 0 }), "no better place is looked for").to.deep.equal({ side: 3, hit: 0 });
        // "a" matters more, but its first place is where the name of "b" stands.
        const b = dot("b", 200, 180), two = wvCmNames([a, b], [{ key: "a", text: "a", w: 60 }, { key: "b", text: "b", w: 60, was: { side: 1, hit: 0 } }], box, 5);
        expect(two.map((n) => [n.key, n.at!.side])).to.deep.equal([["b", 1], ["a", 1]]);
        expect(wvCmNames([a, b], [{ key: "a", text: "a", w: 60 }, { key: "b", text: "b", w: 60, was: { side: 1, hit: 0 } }], box, 1).map((n) => n.key), "room for one: that which matters more").to.deep.equal(["a"]);
    });
    it("the dot under the pointer is the nearest one", () => {
        const spots = [{ key: "a", own: true, x: 10, y: 10, r: 3 }, { key: "b", own: false, x: 20, y: 10, r: 3 }];
        expect(wvCmAt(spots, 14, 10)!.key).to.equal("a");
        expect(wvCmAt(spots, 17, 10)!.key).to.equal("b");
        expect(wvCmAt(spots, 60, 10)).to.equal(null);
    });

    it("a dot is round whatever its radius: its two arcs end a whole diameter apart", () => {
        for (let r = 1.5; r <= 22; r += 0.05) {
            const [x, , rx, ry, , , , across] = (wvCmCircle(100.33, 50.17, r).match(/-?[\d.]+/g) || []).map(Number);
            expect(ry).to.equal(rx);
            expect(across, "radius " + r.toFixed(2)).to.be.closeTo(2 * rx, 1e-9);
            expect(rx, "radius " + r.toFixed(2)).to.be.closeTo(r, 0.051);
            expect(x + rx, "its middle").to.be.closeTo(100.33, 0.11);
        }
    });
    it("the other marks: a dot is drawn as before, a triangle points up or down, a pill is wider than high; none reaches farther than said", () => {
        expect(wvCmMark("", 50, 40, 6)).to.equal(wvCmCircle(50, 40, 6));
        expect(wvCmMark("up", 50, 40, 8)).to.equal("M50,32L58,46L42,46Z");
        expect(wvCmMark("down", 50, 40, 8)).to.equal("M50,48L58,34L42,34Z");
        expect(wvCmMark("pill", 50, 40, 15)).to.equal("M44,31h12a9,9 0 0,1 0,18h-12a9,9 0 0,1 0,-18Z");
    });
    it("a line's boxes lie on it, between its two marks, and no name passes through it", () => {
        const a = { x: 100, y: 100, r: 18 }, b = { x: 220, y: 260, r: 8 }, got = wvCmAlong(a, b);
        expect(got.length).to.equal(Math.floor((200 - 18 - 8) / 4) + 1);
        for (const q of got) expect(Math.abs((q.x + 2 - 100) * 160 - (q.y + 2 - 100) * 120), "on the line").to.be.below(1e-6);
        expect(got.every((q) => Math.hypot(q.x + 2 - a.x, q.y + 2 - a.y) >= 17.99 && Math.hypot(q.x + 2 - b.x, q.y + 2 - b.y) >= 7.99)).to.equal(true);
        // A name of a dot right beside the line goes to the other side of it.
        const s = { x: 150, y: 180, r: 4 }, p = wvCmFree(s, 50, { w: 400, h: 400 }, got)!;
        expect(got.some((q) => p.x < q.x + q.w && q.x < p.x + 50 && p.y < q.y + q.h && q.y < p.y + 14)).to.equal(false);
        expect(wvCmAlong(a, a)).to.deep.equal([]);
    });
    it("whose name comes first: of whom the size says the most, not the largest dot; not known is last, not none", () => {
        const s = (key: string, n: number, r: number, way = 0) => ({ key, n, r, way }), keys = (l: Array<{ key: string }>) => l.map((x) => x.key).join("");
        // Two of them have the largest dot there is; the one that cites the middle is the smallest.
        expect(keys(wvCmFirst([s("a", 90, 9.5), s("b", 0, 2.4), s("c", 4000, 9.5), s("d", -1, 2.4), s("e", 3, 3, 2)]))).to.equal("caebd");
        // The size says the same of all: those that cite the middle, four of them at most.
        expect(keys(wvCmFirst([s("a", 0, 4, 1), s("b", 0, 4, 2), s("c", 0, 4, 3), s("d", 0, 4), ...["e", "f", "g"].map((k) => s(k, 0, 4, 2))]))).to.equal("bcefadg");
        expect(wvCmFirst([])).to.deep.equal([]);
    });
    it("a name beside its dot: on no other word, as near as it goes", () => {
        const s = { x: 200, y: 150, r: 5 }, box = { w: 400, h: 300 }, hub = { x: 150, y: 120, w: 100, h: 60 };
        expect(wvCmBeside(s, 60, box, [])).to.deep.equal({ x: 170, y: 156 });
        const free = wvCmBeside(s, 60, box, [hub]);
        expect(free.x >= 253 || free.x + 60 <= 147 || free.y >= 180 || free.y + 14 <= 120).to.equal(true);
        expect(wvCmBeside({ x: 398, y: 298, r: 3 }, 60, box, [])).to.satisfy((p: { x: number; y: number }) => p.x === 338 && p.y + 14 <= 295);
        expect(wvCmBeside(s, 60, box, [{ x: 0, y: 0, w: 400, h: 300 }])).to.deep.equal({ x: 170, y: 159 });
        // Told when there is none, and not farther than asked.
        expect(wvCmFree(s, 60, box, [{ x: 0, y: 0, w: 400, h: 300 }])).to.equal(null);
        expect(wvCmFree(s, 60, box, [{ x: 100, y: 100, w: 200, h: 100 }], 21)).to.equal(null);
        expect(wvCmFree(s, 60, box, [{ x: 100, y: 100, w: 200, h: 100 }])).to.not.equal(null);
    });

    it("where nothing is free, a name lies on the fewest rings, never on what is taken", () => {
        const s = { x: 100, y: 100, r: 5 }, box = { w: 200, h: 200 }, ring = (x: number, y: number) => ({ x: x - 4, y: y - 4, w: 8, h: 8 });
        const rings = [ring(80, 113), ring(100, 113), ring(120, 113), ring(80, 87), ring(100, 87), ring(125, 100), ring(135, 100), ring(75, 100), ring(60, 100)];
        expect(wvCmLeast(s, 40, box, [], [], 6), "nothing there: under it").to.deep.equal({ x: 80, y: 106, on: 0 });
        const got = wvCmLeast(s, 40, box, [], rings, 6)!, on = (g: { x: number; y: number }): number => rings.filter((b) => g.x < b.x + b.w && b.x < g.x + 40 && g.y < b.y + b.h && b.y < g.y + 14).length;
        expect(on(got)).to.equal(got.on);
        expect(got.on).to.be.lessThan(3);
        expect(wvCmLeast(s, 40, box, [{ x: 0, y: 0, w: 200, h: 200 }], rings, 6)).to.equal(null);
    });
    it("the middle's name: under it, else on its free side, else as near as no dot is in the way", () => {
        const mid = { x: 200, y: 150, r: 19 }, box = { w: 400, h: 300 }, dot = (x: number, y: number, r = 5) => ({ x, y, r });
        expect(wvCmClear(mid, 100, [], box)).to.deep.equal({ x: 150, y: 172, hit: 0 });
        expect(wvCmClear(mid, 100, [dot(180, 180)], box)).to.deep.equal({ x: 150, y: 112, hit: 0 });
        expect(wvCmClear(mid, 100, [dot(180, 180), dot(220, 120)], box)).to.deep.equal({ x: 223, y: 142, hit: 0 });
        expect(wvCmClear(mid, 100, [dot(180, 180), dot(220, 120), dot(260, 150)], box)).to.deep.equal({ x: 77, y: 142, hit: 0 });
        const round = Array.from({ length: 24 }, (_, i) => dot(200 + 45 * Math.cos(i * Math.PI / 12), 150 + 45 * Math.sin(i * Math.PI / 12))), far = wvCmClear(mid, 100, round, box);
        expect(far.hit).to.equal(0);
        expect(round.some((d) => d.x + d.r > far.x && d.x - d.r < far.x + 100 && d.y + d.r > far.y && d.y - d.r < far.y + WV_CM_MID_H && Math.hypot(d.x - Math.max(far.x, Math.min(far.x + 100, d.x)), d.y - Math.max(far.y, Math.min(far.y + WV_CM_MID_H, d.y))) < d.r)).to.equal(false);
        expect(wvCmClear({ ...mid, x: 60 }, 100, [], box, 90).x).to.equal(92);
        const full = Array.from({ length: 40 * 30 }, (_, i) => dot(i % 40 * 10 + 5, Math.floor(i / 40) * 10 + 5));
        expect(wvCmClear(mid, 100, full, box).hit).to.be.above(0);
    });

    it("the middle's name in a crowd: each place looked at beside the papers near it, not beside all of them", () => {
        // 600 papers all around, no place free near the middle.
        let read = 0;
        const dots = Array.from({ length: 600 }, (_, i) => { const a = i * 2.4, d = 14 * Math.sqrt(i + 1); return { x: 500 + d * Math.cos(a), y: 350 + d * Math.sin(a), get r() { read++; return 7; } }; });
        const at = wvCmClear({ x: 500, y: 350, r: 11 }, 140, dots, { w: 1000, h: 700 });
        expect(at.hit).to.equal(0);
        // A paper is near some 200 places (235 looks at each, measured); beside all of them it was 9,625.
        expect(read / dots.length).to.be.below(400);
    });

    /** `n` dots around a point as the seeds of a sunflower, `own` of them the user's. */
    const seeds = (n: number, own: number) => Array.from({ length: n }, (_, i) => ({ key: "k" + i, own: i % Math.ceil(n / own) === 0, x: 200 + 110 * Math.sqrt((i + 0.5) / n) * Math.cos(i * 2.4), y: 300 + 160 * Math.sqrt((i + 0.5) / n) * Math.sin(i * 2.4), r: 3 }));
    for (const n of [80, 150, 300, 1000]) {
        it("names among " + n + " papers: none on another, none on a paper of the user's, next to none on a ring", () => {
            const spots = seeds(n, 26), names = wvCmNames(spots, spots.filter((s) => s.own).map((s) => ({ key: s.key, text: s.key, w: 90 })), { w: 640, h: 590 }, 12);
            if (n === 80) expect(names.length).to.be.above(2);
            for (const a of names) {
                for (const b of names) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + 14 && b.y < a.y + 14).to.equal(false);
                const under = spots.filter((s) => s.key !== a.key && s.x + s.r > a.x && s.x - s.r < a.x + a.w && s.y + s.r > a.y && s.y - s.r < a.y + 14);
                expect(under.some((s) => s.own)).to.equal(false);
                expect(under.length, "rings under " + a.key).to.be.at.most(WV_CM_COVERS);
            }
        });
    }
});
