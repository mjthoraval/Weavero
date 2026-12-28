// Node-tier unit tests for src/lib/row-select.ts (the items list's selection model, refmulti140) and
// src/lib/add-icon.ts (the Add icon). The in-Zotero guard is test/refs-multi.spec.js.
import { expect } from "chai";
import { wvRsClick, wvRsEmpty, wvRsKey, WvRsState } from "../../src/lib/row-select";
import { wvAddIconSvg, wvAddIconUrl, WV_NEW_COLLECTION_URL } from "../../src/lib/add-icon";

const sel = (st: WvRsState | null) => (st ? Array.from(st.sel).sort((a, b) => a - b) : null);

describe("lib/row-select — clicks as Zotero's items list (virtualized-table.jsx)", () => {
    it("a plain click selects one row, the pivot and focus on it", () => {
        const st = wvRsClick(wvRsEmpty(), 2, 5, false, false);
        expect(sel(st)).to.deep.equal([2]);
        expect([st.anchor, st.focus]).to.deep.equal([2, 2]);
    });
    it("Ctrl+click toggles and moves the pivot (TreeSelection.toggleSelect)", () => {
        let st = wvRsClick(wvRsEmpty(), 0, 5, false, false);
        st = wvRsClick(st, 3, 5, false, true);
        expect(sel(st)).to.deep.equal([0, 3]);
        expect(st.anchor).to.equal(3);
        st = wvRsClick(st, 0, 5, false, true);
        expect(sel(st)).to.deep.equal([3]);
    });
    it("Shift+click: pivot..row replaces the selection, the pivot kept; Ctrl+Shift adds", () => {
        let st = wvRsClick(wvRsEmpty(), 1, 6, false, false);
        st = wvRsClick(st, 4, 6, true, false);
        expect(sel(st)).to.deep.equal([1, 2, 3, 4]);
        expect([st.anchor, st.focus]).to.deep.equal([1, 4]);
        st = wvRsClick(st, 0, 6, true, false);
        expect(sel(st)).to.deep.equal([0, 1]);
        st = wvRsClick(st, 5, 6, false, true);
        st = wvRsClick(st, 3, 6, true, true);
        expect(sel(st)).to.deep.equal([0, 1, 3, 4, 5]);
    });
    it("a Shift+click with no pivot yet selects the row alone", () => {
        expect(sel(wvRsClick(wvRsEmpty(), 2, 4, true, false))).to.deep.equal([2]);
    });
    it("out of range: unchanged", () => {
        const st = wvRsEmpty();
        expect(wvRsClick(st, 9, 3, false, false)).to.equal(st);
    });
});

describe("lib/row-select — keys", () => {
    const at = (i: number) => wvRsClick(wvRsEmpty(), i, 5, false, false);
    it("Down / Up select the next row alone; Up from the first is not the list's", () => {
        expect(sel(wvRsKey(at(1), "down", 5, false, false))).to.deep.equal([2]);
        expect(sel(wvRsKey(at(1), "up", 5, false, false))).to.deep.equal([0]);
        expect(wvRsKey(at(0), "up", 5, false, false)).to.equal(null);
    });
    it("Down on the last row: unchanged", () => {
        const st = at(4);
        expect(wvRsKey(st, "down", 5, false, false)).to.equal(st);
    });
    it("Shift+Down extends from the pivot, Shift+Up shrinks", () => {
        let st = wvRsKey(at(1), "down", 5, true, false)!;
        st = wvRsKey(st, "down", 5, true, false)!;
        expect(sel(st)).to.deep.equal([1, 2, 3]);
        st = wvRsKey(st, "up", 5, true, false)!;
        expect(sel(st)).to.deep.equal([1, 2]);
    });
    it("Ctrl+Down moves the focus only; Space toggles the focused row", () => {
        let st = wvRsKey(at(1), "down", 5, false, true)!;
        expect(sel(st)).to.deep.equal([1]);
        expect(st.focus).to.equal(2);
        st = wvRsKey(st, "space", 5, false, false)!;
        expect(sel(st)).to.deep.equal([1, 2]);
    });
    it("Ctrl+A selects every row", () => {
        expect(sel(wvRsKey(at(1), "all", 5, false, true))).to.deep.equal([0, 1, 2, 3, 4]);
    });
    it("a list that got shorter: the old pivot and focus are out of it", () => {
        const old = wvRsClick(wvRsEmpty(), 7, 8, false, false);
        expect(sel(wvRsClick(old, 1, 4, true, false))).to.deep.equal([1]);
        expect(sel(wvRsKey(old, "down", 4, false, false))).to.deep.equal([0]);
        expect(wvRsKey(old, "space", 4, false, false)).to.equal(null);
    });
    it("Ctrl+Down on the last row: unchanged", () => {
        const st = at(4);
        expect(wvRsKey(st, "down", 5, false, true)).to.equal(st);
    });
});

describe("lib/add-icon — the Add icon (Zotero's new-collection pattern)", () => {
    it("a collection target: Zotero's own new-collection.svg", () => {
        expect(wvAddIconUrl("collection")).to.equal(WV_NEW_COLLECTION_URL);
    });
    it("a library target: library.svg cut by the disk r 4.5 at (11.5, 11.5), the ring and plus, context-fill", () => {
        const svg = wvAddIconSvg("library");
        expect(svg).to.match(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="16" height="16" viewBox="0 0 16 16">/);
        expect(svg).to.include("M11.5 7A4.5 4.5 0 1 0 11.5 16");
        expect(svg).to.include("M12 11H14V12H12V14H11V12H9V11H11V9H12V11Z");
        expect(svg).to.include('clip-path="url(#c)"');
        expect(svg).to.not.match(/href=/);
        expect((svg.match(/fill="context-fill"/g) || []).length).to.equal(3);
        expect(wvAddIconUrl("library")).to.equal("data:image/svg+xml," + encodeURIComponent(svg));
    });
});
