// Node-tier unit tests for src/lib/windows.ts wvLastMainWindow, wvWindowDocs: a window that waits to be closed (a dialog
// is open on it) is no other main window (review j7-rest 2, 2026-12-24). In Zotero: test/window-save-close-kept.spec.js.
import { expect } from "chai";
import { wvLastMainWindow, wvWindowDocs } from "../../src/lib/windows";

describe("lib/windows -- the last main window", () => {
    const g = globalThis as { Zotero?: unknown };
    const was = g.Zotero;
    after(() => { g.Zotero = was; });
    const of = (...wins: object[]) => { g.Zotero = { getMainWindows: () => wins }; return wins; };

    it("one alone is the last; with another it is not", () => {
        const [a] = of({});
        expect(wvLastMainWindow(a)).to.equal(true);
        of(a, {});
        expect(wvLastMainWindow(a)).to.equal(false);
    });
    it("the other one is on its way out, saved, put away or closed: this one is the last", () => {
        for (const o of [{ _wvSavedParkClose: true }, { _wvNoClosedPush: true }, { closed: true }]) {
            const [a] = of({}, o);
            expect(wvLastMainWindow(a), JSON.stringify(o)).to.equal(true);
        }
    });
    it("a window's documents: a main window's tabs without the library's, a reader window's", () => {
        expect([...wvWindowDocs({ Zotero_Tabs: { _tabs: [{ id: "zotero-pane", type: "library" }, { id: "t1", type: "reader", data: { itemID: 5 } }, { id: "t2", type: "x" }] } })]).to.deep.equal([5, "t2"]);
        expect([...wvWindowDocs({ _wvWT: { tabs: [{ id: "w1", itemID: 7 }] } })]).to.deep.equal([7]);
        expect(wvWindowDocs(null).size).to.equal(0);
    });
});
