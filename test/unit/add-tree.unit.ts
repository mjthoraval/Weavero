// Node-tier unit tests for src/lib/add-tree.ts: the tree of places in Add to My Library's popup -- its rows, its filter,
// its height (the in-Zotero guard is test/add-missing.spec.js).
import { expect } from "chai";
import { WvAtrNode, wvAtrAll, wvAtrFilter, wvAtrHeight, wvAtrRoot, wvAtrRows } from "../../src/lib/add-tree";

describe("lib/add-tree — the tree of places", () => {
    let asked: string[] = [];
    const node = (id: string, name: string, kids: WvAtrNode[] = []): WvAtrNode => ({ id, name, has: kids.length > 0, kids: () => { asked.push(id); return kids; } });
    const roots = [
        node("L1", "My Library", [node("C1", "Bubbles"), node("C2", "Drops", [node("C3", "Air films", [node("C4", "Thin")]), node("C5", "Splashing")])]),
        node("L2", "Invented Lab", [node("C6", "Air guns")]),
        node("L3", "Empty Lab"),
    ];
    const ids = (rows: Array<{ node: WvAtrNode }>) => rows.map((r) => r.node.id);
    beforeEach(() => { asked = []; });

    it("only what is unfolded is listed, and only its children are asked for", () => {
        const rows = wvAtrRows(roots, (id) => id === "L1");
        expect(ids(rows)).to.deep.equal(["L1", "C1", "C2", "L2", "L3"]);
        expect(rows.map((r) => r.level)).to.deep.equal([0, 1, 1, 0, 0]);
        expect(rows.map((r) => r.parent)).to.deep.equal([-1, 0, 0, -1, -1]);
        expect(rows.map((r) => r.has)).to.deep.equal([true, false, true, true, false]);
        expect(rows.map((r) => r.open)).to.deep.equal([true, false, false, false, false]);
        expect(asked).to.deep.equal(["L1"]);
    });

    it("a filter keeps the matches and the rows above them, those dimmed; a match's own children are not kept for it", () => {
        const shown = wvAtrFilter(roots, (name) => name.toLowerCase().includes("air"));
        const rows = wvAtrRows(roots, () => true, shown);
        expect(ids(rows)).to.deep.equal(["L1", "C2", "C3", "L2", "C6"]);
        expect(rows.map((r) => r.context)).to.deep.equal([true, true, false, true, false]);
        expect(rows[2].has, "nothing left under it: no twisty").to.equal(false);
        expect(ids(wvAtrRows(roots, (id) => id !== "C2", shown)), "folded while filtering").to.deep.equal(["L1", "C2", "L2", "C6"]);
        expect(wvAtrFilter(roots, () => false).size).to.equal(0);
    });

    it("the library over a row, and all that can be unfolded in it", () => {
        const rows = wvAtrRows(roots, () => true);
        expect(ids(rows)).to.deep.equal(["L1", "C1", "C2", "C3", "C4", "C5", "L2", "C6", "L3"]);
        expect(wvAtrRoot(rows, 4)).to.equal(0);
        expect(wvAtrRoot(rows, 7)).to.equal(6);
        expect(wvAtrRoot(rows, 8)).to.equal(8);
        expect(wvAtrAll(roots[0])).to.deep.equal(["L1", "C2", "C3"]);
    });

    it("the height: all of it when there is room, what is left in a low window, never under the least", () => {
        expect(wvAtrHeight(900, 150, 84, 212)).to.equal(212);
        expect(wvAtrHeight(300, 150, 84, 212)).to.equal(150);
        expect(wvAtrHeight(180, 150, 84, 212)).to.equal(84);
    });
});
