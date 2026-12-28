// Node-tier unit tests for src/lib/open-many.ts: what "Open N in Browser" counts and the order the pages open in (the
// in-Zotero guard is test/refs-multi-web.spec.js).
import { expect } from "chai";
import { wvOmPlan, wvOmRun, type WvOmHow } from "../../src/lib/open-many";

const A = "https://doi.org/10.5555/a", B = "https://doi.org/10.5555/b", C = "https://openalex.org/W1";

describe("lib/open-many — wvOmPlan()", () => {
    it("counts the pages known; a reference to look up apart; a row with neither not at all", () => {
        const p = wvOmPlan([{ url: A }, { lookup: "Hale 2016" }, null, { url: null, lookup: null }, { url: C }]);
        expect([p.sure, p.lookups]).to.deep.equal([2, 1]);
        expect(p.pages).to.deep.equal([{ row: 0, url: A }, { row: 1, lookup: "Hale 2016" }, { row: 4, url: C }]);
    });
    it("the same page or the same reference twice: once", () => {
        const p = wvOmPlan([{ url: A }, { url: A }, { lookup: "x" }, { lookup: "x" }]);
        expect([p.sure, p.lookups, p.pages.length]).to.deep.equal([1, 1, 2]);
    });
    it("an address goes before a lookup", () => {
        expect(wvOmPlan([{ url: A, lookup: "x" }]).pages).to.deep.equal([{ row: 0, url: A }]);
    });
    it("no row, no page", () => { expect(wvOmPlan([])).to.deep.equal({ pages: [], sure: 0, lookups: 0 }); });
});

describe("lib/open-many — wvOmRun()", () => {
    const run = async (rows: Parameters<typeof wvOmPlan>[0], answers: Record<string, string | null>, over: Partial<WvOmHow> = {}) => {
        const log: string[] = [];
        const done = await wvOmRun(wvOmPlan(rows), {
            find: async (p) => { log.push("find " + p.lookup); return answers[p.lookup || ""]; },
            open: (u) => { log.push("open " + u); },
            pause: async () => { log.push("pause"); },
            off: () => false, ...over,
        });
        return { log, done };
    };
    it("in the list's order, a lookup in its turn, a pause between two pages", async () => {
        const { log, done } = await run([{ url: A }, { lookup: "x" }, { url: C }], { x: B });
        expect(log).to.deep.equal(["open " + A, "find x", "pause", "open " + B, "pause", "open " + C]);
        expect(done).to.deep.equal({ opened: 3, none: 0, down: 0 });
    });
    it("no sure answer: nothing opened for it, counted; no answer at all: counted apart", async () => {
        const { log, done } = await run([{ url: A }, { lookup: "x" }, { lookup: "y" }], { x: "", y: null });
        expect(log).to.deep.equal(["open " + A, "find x", "find y"]);
        expect(done).to.deep.equal({ opened: 1, none: 1, down: 1 });
    });
    it("a reference found to be a page already open: not opened again, not missing", async () => {
        expect((await run([{ url: A }, { lookup: "x" }], { x: A })).done).to.deep.equal({ opened: 1, none: 0, down: 0 });
    });
    it("Weavero turned off meanwhile: the rest is left", async () => {
        let n = 0;
        const { log } = await run([{ url: A }, { url: B }, { url: C }], {}, { off: () => ++n > 3 });
        expect(log.filter((s) => s.startsWith("open"))).to.deep.equal(["open " + A]);
    });
});
