// The generator of test/unit/gen.ts itself: the same inputs at every run, a fault found, made small and found again.
import { expect } from "chai";
import { type Draw, find } from "./gen";

const list = (d: Draw) => d.list(() => d.int(0, 100), 20);
const none = (l: number[]) => { expect(l.some((x) => x >= 40)).to.equal(false); };

describe("generated inputs: the generator", () => {
    it("the same name and seed give the same inputs, another seed gives others", async () => {
        const seen = async (seed: number) => { const out: number[][] = []; await find("x", list, (l) => { out.push(l); }, { seed, runs: 30 }); return out; };
        const a = await seen(1);
        expect(await seen(1)).to.deep.equal(a);
        const b = await seen(2);
        expect(b.filter((l) => l.length > 3 && a.some((m) => String(m) === String(l))), "an input of the seed before").to.deep.equal([]);
        expect(new Set(a.map(String)).size, "not one input again and again").to.be.above(20);
        expect(a.some((l) => l.length > 6) && a.some((l) => l.length === 0), "long ones and empty ones").to.equal(true);
    });
    it("a fault is found and made as small as it can be, and its number alone finds it again", async () => {
        const r = await find("x", list, none, { seed: 7 });
        expect(r.value).to.deep.equal([40]);
        const again = await find("x", list, none, { seed: 7, only: r.at });
        expect([again.tried, again.value]).to.deep.equal([1, [40]]);
        // Two things that must both stay: the smallest pair.
        const pair = await find("y", (d) => ({ a: d.list(() => d.of(["p", "q", "r"]), 10), b: d.text("abc", 10) }), ({ a, b }) => !(a.includes("q") && b.includes("c")));
        expect(pair.value).to.deep.equal({ a: ["q"], b: "c" });
    });
    it("a check that is async, or answers false, counts; a property that holds is tried as often as asked", async () => {
        expect((await find("x", list, async (l) => { await null; none(l); }, { seed: 7 })).value).to.deep.equal([40]);
        expect((await find("x", (d) => d.int(3, 9), (n) => n < 5)).value).to.equal(5);
        const r = await find("x", list, () => true, { runs: 25 });
        expect([r.tried, r.error]).to.deep.equal([25, null]);
    });
    it("what a draw may give: its limits are given too, none beyond", async () => {
        const got = new Set<number>(), texts = new Set<number>();
        await find("x", (d) => [d.int(-2, 2), d.text("ab", 3, 1).length, d.shuffled([1, 2, 3]).join("").length] as const, ([n, t, s]) => { got.add(n); texts.add(t); return s === 3; }, { runs: 200 });
        expect([...got].sort((a, b) => a - b)).to.deep.equal([-2, -1, 0, 1, 2]);
        expect([...texts].sort()).to.deep.equal([1, 2, 3]);
    });
});
