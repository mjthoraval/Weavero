// Rows of the collections tree that another plugin makes (modules/pane.ts, bookmarks.ts), on rows made up here.
// Saved Search Folders shows an AND / OR combination as a search row "S<id>:combo<n>" whose `ref` is its FIRST search:
// Hide, Copy Saved Search Link and Bookmark acted on that one search (682e1e0a3). A pinned parent copies its row's
// classes, never the table's striping (46fb6636e). zz-ssf-coexist.spec.js (A) checks both with that plugin installed;
// without its file it is pending, so the gate runs these.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];
const saved: Record<string, any> = {};
let p: any;

const ref = { id: 1, key: "WVSRCH01", name: "First search" };
const search = (id: string) => ({ id, ref, isSearch: () => true, isCollection: () => false });

describe("modules/pane -- another plugin's row built on a saved search", function () {
    this.timeout(20000);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/") }; G.IOUtils = {}; G.Components = {}; G.Services = {};
        G.Zotero = { debug: () => {}, Prefs: { get: () => undefined } };
        const { paneMethods } = await import("../../src/modules/pane");
        const { bookmarksMethods } = await import("../../src/modules/bookmarks");
        class P {}
        Object.defineProperties(P.prototype, paneMethods as any);
        Object.defineProperties(P.prototype, bookmarksMethods as any);
        p = new (P as any)();
    });

    after(() => { for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    it("a combination row does not stand for its first search: no link of it to copy, no bookmark; Zotero's own row does", () => {
        const win = (row: any) => ({ ZoteroPane: { getCollectionTreeRows: () => [row], getSelectedSavedSearches: () => [ref] } });
        expect(p._wvSelectedSavedSearch(win(search("S1"))), "Zotero's row: its search").to.equal(ref);
        expect(p._bmTreeRowIsSpecial(search("S1")), "bookmarkable").to.equal(true);
        expect(p._wvSelectedSavedSearch(win(search("S1:combo2"))), "the combination: not the first search").to.equal(null);
        expect(p._bmTreeRowIsSpecial(search("S1:combo2")), "not bookmarkable").to.equal(false);
        // Hide in the collections menu asks this of each selected row.
        expect([search("S1"), search("S1:combo2"), { id: "C3", isSearch: () => false }].map((r) => p._wvCollRowStandsForRef(r))).to.deep.equal([true, false, true]);
    });

    it("a pinned parent takes the other plugin's class off its drawn row, none of the table's own: no striping, no selection", () => {
        const cv = (cls: string[]) => ({ tree: { _jsWindow: { getElementByIndex: () => ({ classList: cls }) } } });
        for (const stripe of ["odd", "even"]) {
            expect(p._wvCollRowClasses(cv(["row", stripe, "selected", "focused", "other-plugin-folder", "wv-pinned"]), 0), stripe).to.deep.equal(["other-plugin-folder"]);
        }
    });
});
