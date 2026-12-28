import { expect } from "chai";
import { WV_REFS_READING_MS, wvRefsLibrary, wvRefsLibraryFailed, wvRefsReadingOn } from "../../src/modules/refs-reading";

describe("modules/refs-reading -- the library's index awaited for a list", () => {
    const yes = () => true, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    it("there already, or soon: no line", async () => {
        let lines = 0;
        expect(await wvRefsLibrary(1, "t1", true, async () => "ix", () => { lines++; }, yes)).to.equal("ix");
        expect(await wvRefsLibrary(1, "t1", false, async () => { await wait(20); return "ix"; }, () => { lines++; }, yes)).to.equal("ix");
        expect([lines, wvRefsReadingOn(1)]).to.deep.equal([0, false]);
    });
    it("late: the line after a second, in the library's pane too, gone with the index", async () => {
        const on: boolean[] = [];
        await wvRefsLibrary(2, null, false, async () => { await wait(WV_REFS_READING_MS + 200); return "ix"; }, () => { on.push(wvRefsReadingOn(2), wvRefsReadingOn(2, true)); }, yes);
        expect(on).to.deep.equal([true, true]);
        expect(wvRefsReadingOn(2)).to.equal(false);
    });
    it("failed: said once, and not built again for the redrawn section; again for a PDF opened again", async () => {
        let builds = 0, lines = 0;
        const ask = (tab: string, ix: string | null) => wvRefsLibrary(3, tab, false, async () => { builds++; return ix; }, () => { lines++; }, yes);
        expect(await ask("t3", null)).to.equal(null);
        expect([builds, lines, wvRefsLibraryFailed(3), wvRefsReadingOn(3)]).to.deep.equal([2, 1, true, true]);
        for (let i = 0; i < 5; i++) await ask("t3", null);
        expect([builds, lines]).to.deep.equal([2, 1]);
        expect(await ask("t4", "ix")).to.equal("ix");
        expect([wvRefsLibraryFailed(3), wvRefsReadingOn(3)]).to.deep.equal([false, false]);
    });
    it("a second try gives it: no line", async () => {
        let n = 0, lines = 0;
        expect(await wvRefsLibrary(4, null, false, async () => (n++ ? "ix" : null), () => { lines++; }, yes)).to.equal("ix");
        expect([lines, wvRefsLibraryFailed(4)]).to.deep.equal([0, false]);
    });
    it("nobody waits for it any more: no line, nothing kept", async () => {
        let lines = 0;
        expect(await wvRefsLibrary(5, null, false, async () => null, () => { lines++; }, () => false)).to.equal(null);
        expect([lines, wvRefsReadingOn(5)]).to.deep.equal([0, false]);
    });
});
