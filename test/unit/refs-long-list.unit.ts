// A long reference list is matched once per paper (refs.ts _wvRefsDocRowsBuild). Asked for by the PDF's tab, its end drew that
// tab's section alone: the library's, which waited for the same matching, stayed hidden or kept another paper's rows.
import { expect } from "chai";
import { refsMethods } from "../../src/modules/refs";

type Reader = { name: string; itemID: number; wvLib?: boolean };

describe("a long list matched once, for the PDF's tab and for the library", function () {
    const G = globalThis as unknown as { Zotero?: unknown }, had = Object.getOwnPropertyDescriptor(G, "Zotero");
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });

    const tab: Reader = { name: "tab", itemID: 5 }, library: Reader = { name: "library", itemID: 5, wvLib: true }, other: Reader = { name: "another paper", itemID: 6, wvLib: true };
    /** The sections drawn at the end of the matching that `first` asked for, then `second`. */
    const drawn = async (first: Reader, second: Reader | null, stands: Reader[]) => {
        const said: string[] = [], build = refsMethods._wvRefsDocRowsBuild.value as (r: Reader) => Promise<void>;
        const P = {
            _wvRefsIx: { seq: 1 }, _wvRefsEntriesNow: new Map([[5, [{ text: "" }]]]), _wvRefsLibCtxs: new Map(stands.map((r) => [r.itemID, r])),
            _wvRefsSelf: () => ({}), _wvRefsRowsSet() {}, _wvRefsMarksDraw() {}, _wvRefsBesideApply() {},
            _wvRefsSecRefreshFor: (r: Reader) => said.push(r.name),
        };
        G.Zotero = { debug() {}, logError() {}, Items: { get: () => null }, Reader: { _readers: [] }, Weavero: { plugin: P } };
        const one = build.call(P, first), two = second && build.call(P, second);
        if (two) expect(two, "one matching").to.equal(one);
        await one;
        return said;
    };

    it("asked for by the tab: the library's section is drawn too", async () => { expect(await drawn(tab, library, [library, other])).to.deep.equal(["tab", "library"]); });
    it("asked for by the library: drawn once", async () => { expect(await drawn(library, null, [library, other])).to.deep.equal(["library"]); });
    it("not shown in the library: the tab's alone", async () => { expect(await drawn(tab, null, [other])).to.deep.equal(["tab"]); });
});
