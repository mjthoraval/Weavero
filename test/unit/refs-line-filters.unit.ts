// While a paper's references are awaited, a line stands where the list of the paper before was (refs-reading.ts). That one's
// filters stayed in the section's head: one pressed drew its references again, under the paper now selected.
import { expect } from "chai";
import { refsMethods } from "../../src/modules/refs";
import { wvRefsLibrary, wvRefsReadingOn } from "../../src/modules/refs-reading";

describe("the line of a list that is awaited", function () {
    const G = globalThis as unknown as { Zotero?: unknown }, had = Object.getOwnPropertyDescriptor(G, "Zotero");
    before(() => { G.Zotero = { debug() {}, logError() {}, Prefs: { get: () => undefined } }; });
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });

    const drawn = (id: number): string[] => {
        const said: string[] = [], host = { replaceChildren: () => said.push("list gone"), removeAttribute() {}, appendChild: () => said.push("line") };
        const body = { querySelector: (s: string) => (s === ":scope > .wv-refs-sec" ? host : null) }, doc = { createElementNS: () => ({}) };
        const P = { _wvRefsSecReader: () => ({ itemID: id, wvLib: true }), _wvRefsDocRows: () => null, _wvRefsChipsClear: () => said.push("filters gone"), _wvRefsSecHeader: () => said.push("head") };
        (refsMethods._wvRefsSecRender.value as (o: object) => void).call(P, { body, item: { id: 1 }, doc, setL10nArgs() {} });
        return said;
    };

    it("the filters of the paper before go with its list", async () => {
        await wvRefsLibrary(701, null, false, async () => null, () => {}, () => true);
        expect(wvRefsReadingOn(701, true), "fixture: the line is to be shown").to.equal(true);
        expect(drawn(701)).to.deep.equal(["list gone", "line", "filters gone", "head"]);
    });
    it("no line to show: nothing is touched", () => { expect(drawn(702)).to.deep.equal([]); });
});
