// lib/conn-cursor.ts: how many dots the cursor over a map leaves -- invented numbers.
import { expect } from "chai";
import { WV_CU_LEAST, WV_CU_START, wvCuAsked, wvCuAt, wvCuCome, wvCuDrawn, wvCuFirst, wvCuHeld, wvCuKey, wvCuPlace, wvCuShown } from "../../src/lib/conn-cursor";

describe("lib/conn-cursor", () => {
    it("300 at first, never under 10 nor over what there is; fewer than 10 are all shown", () => {
        expect([WV_CU_START, WV_CU_LEAST]).to.deep.equal([300, 10]);
        expect([wvCuHeld(300, 600), wvCuHeld(300, 120), wvCuHeld(3, 600), wvCuHeld(300, 7), wvCuHeld(3, 7), wvCuHeld(5, 600, 12)]).to.deep.equal([300, 120, 10, 7, 7, 12]);
    });
    it("the thumb: its two ends exact, there and back, always further for more", () => {
        for (const most of [11, 120, 600, 1000]) {
            expect([wvCuAt(0, most), wvCuAt(1, most), wvCuPlace(10, most), wvCuPlace(most, most)], String(most)).to.deep.equal([10, most, 0, 1]);
            for (let n = 10; n <= most; n++) expect(wvCuAt(wvCuPlace(n, most), most)).to.equal(n);
            for (let k = 1, was = 0; k <= 1000; k++) { const n = wvCuAt(k / 1000, most); expect(n).to.be.at.least(was); was = n; }
        }
        expect(wvCuPlace(300, 7), "nothing to choose").to.equal(1);
    });
    it("the keys: by tens, by fifties, to the ends; other keys are not its own", () => {
        const go = (n: number, ...keys: string[]) => keys.map((k) => (n = wvCuKey(n, k, 577)!));
        expect(go(47, "ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown")).to.deep.equal([50, 60, 50, 40]);
        expect(go(47, "ArrowLeft", "ArrowLeft")).to.deep.equal([40, 30]);
        expect(go(300, "PageUp", "PageDown", "End", "ArrowRight", "ArrowLeft", "Home", "ArrowLeft", "ArrowRight")).to.deep.equal([350, 300, 577, 577, 570, 10, 10, 20]);
        expect(["Enter", "Tab", "a", "constructor"].map((k) => wvCuKey(100, k, 577))).to.deep.equal([null, null, null, null]);
    });
    it("the keys from right to left: the arrow that points to the end of the line takes more", () => {
        expect(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "Home"].map((k) => wvCuKey(100, k, 577, 10, true))).to.deep.equal([110, 90, 110, 90, 150, 10]);
    });
    it("moved to its end: all it can show, also when there are more once a filter is gone; anywhere else, that number", () => {
        expect([wvCuAsked(40, 40), wvCuAsked(30, 40)].map((n) => [wvCuHeld(n, 40), wvCuHeld(n, 600)])).to.deep.equal([[40, 600], [30, 30]]);
    });
    it("the first ones, each step a part of the next; what one looks at stays, in its order, once", () => {
        const order = [5, 3, 9, 1, 7, 2];
        expect([wvCuShown(order, 2), wvCuShown(order, 99), wvCuShown([], 5)]).to.deep.equal([[5, 3], order, []]);
        expect(wvCuShown(order, 2, [2, 1, 1, 3, -1, 44])).to.deep.equal([5, 3, 1, 2]);
        expect(order).to.deep.equal([5, 3, 9, 1, 7, 2]);
    });
    it("its end is all it can show, the band too, with a filter or without; then all, when there are more", () => {
        const order = Array.from({ length: 3000 }, (_, i) => i), none = new Set<number>(), apart = Array.from({ length: 25 }, (_, i) => 5000 + i);
        // Each comes with a paper further on: the band by its rank without a filter.
        const band = new Map(apart.map((i, k) => [i, 20 + k * 20])), few = order.filter((i) => i % 75 === 0), on = { held: 600, direct: none, kept: [], band, apart };
        const says = (l: number[], n: number) => { const d = wvCuDrawn({ ...on, order: l, n }); return [d.near.length, d.apart.length, d.n, d.of, d.most, d.at]; };
        expect(few.length).to.equal(40);
        expect(says(few, WV_CU_START), "a filter, untouched").to.deep.equal([40, 25, 40, 40, 40, 40]);
        expect(says(few, wvCuAsked(40, 40)), "moved to its end").to.deep.equal([40, 25, 40, 40, 40, 40]);
        expect(says(few, wvCuAsked(30, 40)), "less").to.deep.equal([30, 1, 30, 40, 40, 30]);
        expect(says(order, wvCuAsked(40, 40)), "the filter gone: its end still").to.deep.equal([600, 25, 600, 3000, 600, 600]);
        expect(says(order, wvCuAsked(300, 600))).to.deep.equal([300, 15, 300, 3000, 600, 300]);
        expect(says([1, 2, 3], 10), "nothing to choose").to.deep.equal([3, 25, 3, 3, 3, 3]);
        expect(says([], 10), "none but the band").to.deep.equal([0, 25, 0, 0, 0, 0]);
        expect(wvCuDrawn({ ...on, order, n: 300, band: null }).apart).to.deep.equal([]);
    });
    it("those linked directly that are not drawn are counted; none where all are linked directly", () => {
        const order = Array.from({ length: 100 }, (_, i) => i), on = { order, n: 10, held: 600, kept: [], band: null, apart: [] };
        expect(wvCuDrawn({ ...on, direct: new Set([0, 1, 50, 60, 70, 80]) }).left).to.equal(2);
        expect(wvCuDrawn({ ...on, direct: new Set(order) }).left).to.equal(0);
        expect(wvCuDrawn({ ...on, direct: new Set([50]), kept: [70] }).near).to.deep.equal([0, 1, 2, 3, 4, 5, 6, 7, 8, 50, 70]);
    });
    // Papers 0, 1, 2...: the strongest first.
    const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
    it("those linked directly first, up to 1 in 4 of the dots before their turn, then the strongest; in the order of strength", () => {
        const order = upTo(1000), direct = new Set([2, 500, 700, 900]);
        expect(wvCuFirst(order, 20, direct)).to.deep.equal([...upTo(17), 500, 700, 900]);
        expect(wvCuFirst(order, 8, direct), "two of eight: the strongest two").to.deep.equal([0, 1, 2, 3, 4, 5, 500, 700]);
        expect(wvCuFirst(order, 3, direct), "no whole place yet").to.deep.equal([0, 1, 2]);
        expect(wvCuFirst(order, 20, new Set<number>()), "none is linked directly").to.deep.equal(upTo(20));
        expect(order).to.deep.equal(upTo(1000));
    });
    it("one that is strong enough by itself takes none of those places", () => {
        // 40 strong ones linked directly, 20 weak ones: of 80 dots, 20 places before their turn.
        const direct = new Set([...upTo(40), ...upTo(20).map((i) => 800 + i)]);
        expect(wvCuFirst(upTo(1000), 80, direct)).to.deep.equal([...upTo(60), ...upTo(20).map((i) => 800 + i)]);
    });
    it("a review with hundreds of references: the strongest of them, never more than 1 in 4 before their turn", () => {
        const direct = new Set(upTo(400).map((i) => 300 + i));
        for (const n of [10, 100, 220, 300]) {
            const got = wvCuFirst(upTo(5000), n, direct), early = got.filter((i) => i >= 300), k = Math.floor(n / 4);
            expect(got.length, String(n)).to.equal(n);
            expect(early, String(n)).to.deep.equal(upTo(k).map((i) => 300 + i));
        }
    });
    it("as many as asked, each once, and each step a part of the next: the cursor takes no dot away when it is moved up", () => {
        let sd = 7;
        const r = (): number => (sd = sd * 16807 % 2147483647) / 2147483647;
        for (let t = 0; t < 40; t++) {
            const order = upTo(5 + Math.floor(r() * 300)), direct = new Set(order.filter(() => r() < 0.05 + t / 60));
            const come = wvCuCome(order, order.length, direct);
            for (let n = 0, was: number[] = []; n <= order.length + 2; n++) {
                const got = wvCuFirst(order, n, direct), had = new Set(got);
                expect(got.length).to.equal(Math.min(n, order.length));
                expect(got).to.deep.equal([...had].sort((a, b) => a - b));
                expect(got, "as they come in").to.deep.equal(come.slice(0, n).sort((a, b) => a - b));
                expect(was.every((i) => had.has(i)), n + " of " + order.length).to.equal(true);
                was = got;
            }
        }
    });
    it("what one looks at stays too, in its order, once", () => {
        expect(wvCuFirst(upTo(100), 4, new Set([50]), [70, 70, 1, -1, 444])).to.deep.equal([0, 1, 2, 50, 70]);
        expect([wvCuFirst(upTo(3), 9, new Set([1]), [2]), wvCuFirst([] as number[], 5, new Set([1]))]).to.deep.equal([[0, 1, 2], []]);
    });
});
