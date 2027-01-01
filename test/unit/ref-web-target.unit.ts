// Open in Browser on a reference that prints no address (refs.ts _wvRefsWebTarget): Crossref's answer is compared as Add
// compares it. Another paper of the same author and year was opened (the review of beta 5, 2026-12-31). All texts are invented.
import { expect } from "chai";
import { refsMethods } from "../../src/modules/refs";

describe("Open in Browser: the page of the paper cited", function () {
    const G = globalThis as unknown as { Zotero?: unknown }, had = Object.getOwnPropertyDescriptor(G, "Zotero");
    before(() => { G.Zotero = { debug() {}, logError() {} }; });
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });

    const work = (DOI: string, title: string, volume: string, page: string, score = 70) => ({ DOI, score, title: [title], volume, page,
        author: [{ family: "Vexel", given: "Ada", sequence: "first" }], issued: { "date-parts": [[2016]] }, "container-title": ["Journal of Test Mechanics"] });
    const RIGHT = work("10.5555/right", "Slow drops on warm plates of glass", "812", "101-120", 60), OTHER = work("10.5555/other", "Fast films in tall cold jars", "790", "33-47");
    let n = 0;
    const target = async (items: object[], self: string[] = []) => {
        // Another text each time: an answer is kept for the session.
        const text = "Vexel, A. 2016 Slow drops on warm plates of glass. J. Test Mech. 812, 101-120." + (n++ ? " [" + n + "]" : "");
        const P = { _wvRefsSelfDOIs: () => self, _wvRefsNearTexts: () => [], _wvRefsWebFetch: async () => ({ message: { items } }) };
        const t = await (refsMethods._wvRefsWebTarget.value as (r: object, e: object) => Promise<{ how: string; doi?: string }>).call(P, {}, { text });
        return t.how + (t.doi ? " " + t.doi : "");
    };

    it("the paper cited: its page", async () => { expect(await target([RIGHT])).to.equal("crossref 10.5555/right"); });
    it("another of that author and year first, the paper cited second: the paper cited", async () => { expect(await target([OTHER, RIGHT])).to.equal("crossref 10.5555/right"); });
    it("another of that author and year alone: a search, not that paper", async () => { expect(await target([OTHER])).to.equal("scholar"); });
    it("its title cut short, no journal, volume or pages: a search", async () => {
        expect(await target([{ DOI: "10.5555/right", score: 88, title: ["Slow drops on warm plates"], author: RIGHT.author, issued: RIGHT.issued }])).to.equal("scholar");
    });
    it("the citing paper itself: never", async () => { expect(await target([RIGHT], ["10.5555/right"])).to.equal("scholar"); });
});
