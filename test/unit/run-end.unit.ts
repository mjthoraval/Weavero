/* eslint-env mocha */
import { expect } from "chai";
import { wvRunEnd } from "../../src/lib/run-end";

/** What is counted for a section, as modules/connections-suggested.ts does: `now` draws, and counts again when `moved` is not what was counted. */
function section() {
    const o: { run: { done: Promise<number | null> } | null; key: number; counted: number[] } = { run: null, key: -1, counted: [] };
    const ends: Array<(n: number | null) => void> = [];
    let moved = 0;
    const now = (): void => {
        if (o.key === moved || o.run) return;
        o.key = moved;
        o.counted.push(moved);
        const r = o.run = { done: new Promise<number | null>((ok) => { ends.push(ok); }) };
        void wvRunEnd(o, r, async () => { now(); });
    };
    return { o, now, move: () => { moved++; now(); }, end: async (n: number | null) => { ends.shift()!(n); await new Promise((ok) => { setTimeout(ok, 0); }); } };
}

describe("lib/run-end -- a count in the background, drawn when it is over", () => {
    it("something moved while it was counted: counted again as it is drawn (Suggested of a set of papers)", async () => {
        const s = section();
        s.now();
        s.move();
        expect(s.o.counted, "one at a time").to.deep.equal([0]);
        await s.end(5);
        expect(s.o.counted).to.deep.equal([0, 1]);
        await s.end(6);
        expect([s.o.counted, s.o.run]).to.deep.equal([[0, 1], null]);
    });
    it("nothing moved: once", async () => {
        const s = section();
        s.now();
        await s.end(5);
        expect([s.o.counted, s.o.run]).to.deep.equal([[0], null]);
    });
    it("stopped, or failed: over, nothing drawn", async () => {
        for (const [done, why] of [[Promise.resolve(null), ""], [Promise.reject(new Error("invented")), "invented"]] as Array<[Promise<number | null>, string]>) {
            const r = { done }, o: { run: unknown } = { run: r };
            let drawn = 0, said = "";
            await wvRunEnd(o, r, async () => { drawn++; }).catch((e: Error) => { said = e.message; });
            expect([o.run, drawn, said]).to.deep.equal([null, 0, why]);
        }
    });
    it("a newer run begun meanwhile stays", async () => {
        const r = { done: Promise.resolve<number | null>(5) }, newer = {}, o: { run: unknown } = { run: newer };
        await wvRunEnd(o, r, async () => {});
        expect(o.run).to.equal(newer);
    });
});
