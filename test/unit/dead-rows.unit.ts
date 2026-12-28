// Node-tier unit tests for src/lib/dead-rows.ts (T6 gfrace, 2026-12-20): the rows of an erased
// group or feed, as Zotero's own notify drops them (collectionTree.jsx notify, `delete`).
import { expect } from "chai";
import { wvDeadLibraryRows, type WvDeadRowsRow } from "../../src/lib/dead-rows";

const row = (type: string, level: number, libraryID: number | null = null): WvDeadRowsRow => ({ type, level, libraryID });

// My Library (1) with a collection, the Group Libraries heading, groups 7 and 9 (7 with a
// collection and a sub-collection), the Feeds row with feeds 11 and 12.
const tree = (): WvDeadRowsRow[] => [
    row("library", 0, null), row("collection", 1), row("separator", 0),
    row("header", 0), row("group", 1, 7), row("collection", 2), row("collection", 3), row("group", 1, 9), row("trash", 2),
    row("separator", 0), row("feeds", 0), row("feed", 1, 11), row("feed", 1, 12),
];

describe("lib/dead-rows -- wvDeadLibraryRows()", () => {
    it("every library alive: nothing, and `alive` asked only for group and feed rows", () => {
        const asked: number[] = [];
        expect(wvDeadLibraryRows(tree(), (id) => { asked.push(id); return true; }, true)).to.deep.equal([]);
        expect(asked).to.deep.equal([7, 9, 11, 12]);
    });

    it("an erased group: its row and every deeper row after it, the next group kept", () => {
        expect(wvDeadLibraryRows(tree(), (id) => id !== 7, true)).to.deep.equal([4, 5, 6]);
    });

    it("the last group of the list: its rows up to the separator", () => {
        expect(wvDeadLibraryRows(tree(), (id) => id !== 9, true)).to.deep.equal([7, 8]);
    });

    it("an erased feed with other feeds left: its row only", () => {
        expect(wvDeadLibraryRows(tree(), (id) => id !== 11, true)).to.deep.equal([11]);
    });

    it("the last feeds erased (no feeds left): their rows, the Feeds row and the separator before it", () => {
        expect(wvDeadLibraryRows(tree(), (id) => id !== 11 && id !== 12, false)).to.deep.equal([9, 10, 11, 12]);
    });

    it("the Feeds row first, with no separator before it (the Feeds tab): the row alone", () => {
        const rows = [row("feeds", 0), row("feed", 1, 11)];
        expect(wvDeadLibraryRows(rows, () => false, false)).to.deep.equal([0, 1]);
    });

    it("a group and a feed erased together", () => {
        expect(wvDeadLibraryRows(tree(), (id) => id !== 9 && id !== 12, true)).to.deep.equal([7, 8, 12]);
    });

    it("rows with no library (headings, separators, a null library) are never dropped", () => {
        const rows = [row("header", 0), row("group", 1, null), row("separator", 0)];
        expect(wvDeadLibraryRows(rows, () => false, true)).to.deep.equal([]);
    });
    it("an erased group never takes the Feeds row; no Feeds row: nothing more to drop", () => {
        expect(wvDeadLibraryRows(tree().slice(0, 11), (id) => id !== 7, false)).to.deep.equal([4, 5, 6]);
        expect(wvDeadLibraryRows([row("library", 0), row("feed", 1, 11)], () => false, false)).to.deep.equal([1]);
    });
});
