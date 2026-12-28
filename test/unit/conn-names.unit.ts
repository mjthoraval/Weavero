import { expect } from "chai";
import { WvCnNames, wvCnMost, wvCnSpread } from "../../src/lib/conn-names";

interface S { key: string; n: number; r: number; way: number; x: number; y: number }
const s = (key: string, n: number, x: number, y = 0, way = 0): S => ({ key, n, r: 4, way, x, y }), keys = (l: S[]): string => l.map((p) => p.key).join("");

describe("lib/conn-names -- whose names a map has", () => {
    it("papers of the same number: from one end to the other, then between; those with more come first all the same", () => {
        const row = "abcdefghi".split("").map((k, i) => s(k, 1, i * 10));
        expect(keys(wvCnSpread(row)).slice(0, 3)).to.equal("aie");
        expect(keys(wvCnSpread([s("z", 5, 40), s("y", 3, 41), ...row])).slice(0, 4)).to.equal("zyai");
        expect(keys(wvCnSpread(row, [{ x: 0, y: 0 }])).slice(0, 2), "far from a name there is").to.equal("ie");
        expect(keys(wvCnSpread(row, [], 2)), "the first two; the rest as they are").to.equal("aibcdefgh");
        expect(wvCnSpread([])).to.deep.equal([]);
        const one = ["a", "b", "c"].map((k) => s(k, 1, 7, 7));
        expect(keys(wvCnSpread(one)), "all in one place: each once").to.equal("abc");
    });
    it("as many as today for the whole, soon every one as it gets larger", () => {
        expect(wvCnMost(16, 1, false)).to.equal(16);
        expect([1.19, 1.5, 2, 4].map((z) => wvCnMost(16, z, false))).to.deep.equal([27, 54, 128, 1024]);
        expect(wvCnMost(16, 2, true)).to.equal(64);
    });
    const ask = { sight: "", flat: false, hold: false, some: false, base: 16 }, name = (key: string, side = 0) => ({ key, text: key, x: 0, y: 0, w: 9, at: { side, hit: 0 } });
    it("larger or moved, a name there was comes first, on its side; another map, or all of it again: anew", () => {
        const N = new WvCnNames(), map = {}, all = [s("a", 9, 0), s("b", 5, 10), s("c", 5, 20), s("d", 1, 30)], at = (o: object, more = {}) => N.choose({ ...ask, of: o, what: () => (o === map ? "one" : "two"), all, ...more });
        const first = at(map);
        expect(keys(first.order)).to.equal("acbd");
        first.done([name("d", 3), name("b", 1)]);
        const near = at(map, { zoom: 2 });
        expect(keys(near.order), "of those there, the one with the most first").to.equal("bdac");
        expect(["a", "b", "d"].map((k) => near.at(k)?.side)).to.deep.equal([undefined, 1, 3]);
        const there = (o: object, zoom?: number) => Array.from(N.there({ of: o, what: () => (o === map ? "one" : "two"), zoom }).keys()).join("");
        expect([there(map, 2), there(map), there({}, 2)], "what is written before the names leaves these their places").to.deep.equal(["db", "", ""]);
        expect(keys(at(map).order), "the whole again").to.equal("acbd");
        expect(keys(at({}, { zoom: 2 }).order), "another map").to.equal("acbd");
        expect(keys(N.choose({ ...ask, of: {}, what: () => "one", all, zoom: 2 }).order), "the same, drawn anew").to.equal("bdac");
        // With a paper pointed at: nothing is kept of it.
        const lit = at(map, { zoom: 2, some: true });
        lit.done([name("a")]);
        expect(keys(at(map, { zoom: 2 }).order)).to.equal("bdac");
    });
    it("while the numbers come in: the names there are, alone when nothing else is", () => {
        const N = new WvCnNames(), all = [s("a", 9, 0), s("b", 5, 10), s("c", 1, 20)], at = (sight: string, l = all) => N.choose({ ...ask, of: {}, what: () => keys(l), sight, all: l, hold: true });
        at("1").done([name("c"), name("b")]);
        expect(keys(at("1").order)).to.equal("cb");
        expect(keys(at("2").order)).to.equal("abc");
    });
    it("those that cite the middle have the first few when all numbers are the same", () => {
        const l = [s("a", 0, 0), s("b", 0, 1, 0, 2), s("c", 0, 2, 0, 2), s("d", 0, 90)];
        expect(keys(new WvCnNames().choose({ ...ask, of: 1, what: () => "", all: l }).order)).to.equal("bcda");
    });
    it("600 papers in a few ms", () => {
        const l = Array.from({ length: 600 }, (_x, i) => s("p" + i, i % 3, (i * 7919) % 1400, (i * 104729) % 701)), N = new WvCnNames(), t0 = Date.now();
        for (let i = 0; i < 20; i++) N.choose({ ...ask, of: i, what: () => "", all: l, zoom: 1.2 }).done(l.slice(0, 60).map((p) => name(p.key)));
        expect((Date.now() - t0) / 20).to.be.below(12);
    });
});
