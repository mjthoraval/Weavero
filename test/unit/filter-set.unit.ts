// Duplicate Items with a filter on: what a click and an arrow key select (src/lib/filter-set.ts; in Zotero: test/filter-duplicates.spec.js)
import { expect } from "chai";
import { wvSetChosen, wvSetKey } from "../../src/lib/filter-set";

const SETS = [[1, 2], [3, 4], [5, 6, 7], [8, 9]];

/** Nine papers in four sets; the filter hides the first set and the last of the third: the rows shown are 3 4 5 6 8 9. `old`: Zotero 9's list. */
function list(selected: number[], focused: number, { old = false, filter = true, stale = false, duplicates = true, click = true } = {}) {
    const all = [1, 2, 3, 4, 5, 6, 7, 8, 9], ids = filter && !stale ? [3, 4, 5, 6, 8, 9] : all, did: unknown[] = [];
    const rows = { _wvFilterView: filter ? {} : null, getRow: (i: number) => (i in ids ? { ref: { id: ids[i] as number } } : undefined), getRowCount: () => ids.length };
    const source = { isDuplicates: () => duplicates, ref: { getSetItemsByItemID: (id: number) => SETS.find((s) => s.includes(id)) || [] } };
    const t = {
        ...(old ? { ...rows, collectionTreeRow: source } : { rowProvider: rows, collectionTreeRows: [source] }),
        duplicateMouseSelection: click, did,
        selection: { selected: new Set(selected), focused, select: (i: number) => { did.push(["row", i]); } },
        tree: { invalidateRow: (i: number) => { did.push(["drawn", i]); }, rowIsVisible: () => true },
        ensureRowIsVisible: () => {},
        selectItems: (...args: unknown[]) => { did.push(args); return Promise.resolve(); },
    };
    return t;
}
const clicked = (...args: Parameters<typeof list>) => { const t = list(...args); wvSetChosen(t); return [[...t.selection.selected].sort(), t.duplicateMouseSelection]; };
const key = (name: string, t: ReturnType<typeof list>, mod = {}) => [wvSetKey(t, { key: name, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...mod }), t.did];

describe("Duplicate Items with a filter on", () => {
    for (const old of [false, true]) it("a click selects the set of its row by the rows shown, without one that is hidden" + (old ? " (Zotero 9)" : ""), () => {
        expect(clicked([0], 0, { old })).to.deep.equal([[0, 1], false]);
        expect(clicked([3], 3, { old })).to.deep.equal([[2, 3], false]);
        expect(clicked([4], 4, { old, stale: true }), "the filter's numbers out of date: the rows are the whole list's").to.deep.equal([[4, 5, 6], false]);
    });
    it("no filter, another view, several rows, or no click: left to Zotero", () => {
        expect(clicked([2], 2, { filter: false })).to.deep.equal([[2], true]);
        expect(clicked([2], 2, { duplicates: false })).to.deep.equal([[2], true]);
        expect(clicked([2, 4], 2), "the mark goes off, as in Zotero").to.deep.equal([[2, 4], false]);
        expect(clicked([2], 2, { click: false })).to.deep.equal([[2], false]);
    });
    it("an arrow key leaves the set for the row next to it", () => {
        expect(key("ArrowDown", list([2, 3], 2))).to.deep.equal([false, [["row", 4]]]);
        expect(key("ArrowUp", list([2, 3], 3))).to.deep.equal([false, [["row", 1]]]);
        expect(key("ArrowDown", list([2, 3], 3)), "the next row is of no selected set: one row on, by the list itself").to.deep.equal([true, []]);
        expect(key("ArrowDown", list([2], 2))).to.deep.equal([true, []]);
        expect(key("ArrowDown", list([4, 5], 4)), "no row there").to.deep.equal([true, []]);
        expect(key("ArrowUp", list([0, 1], 1)), "no row there").to.deep.equal([true, []]);
    });
    it("Zotero 9: an arrow key goes to the whole set next to it", () => {
        const t = list([2, 3], 2, { old: true });
        expect(key("ArrowDown", t)).to.deep.equal([false, [[[8, 9], false, true]]]);
        expect(t.selection.focused).to.equal(4);
        expect(key("ArrowDown", list([0, 1], 0, { old: true })), "the third set, without the one that is hidden").to.deep.equal([false, [[[5, 6], false, true]]]);
        expect(key("ArrowDown", list([4, 5], 4, { old: true })), "no row there").to.deep.equal([false, []]);
        expect(key("ArrowDown", list([2, 3], 2, { old: true }), { altKey: true })).to.deep.equal([null, []]);
    });
    it("any other key, one with Ctrl, Cmd or Shift, and no filter: Zotero's own", () => {
        expect(key("ArrowLeft", list([2, 3], 2))).to.deep.equal([null, []]);
        for (const mod of ["ctrlKey", "metaKey", "shiftKey"]) expect(key("ArrowDown", list([2, 3], 2), { [mod]: true })).to.deep.equal([null, []]);
        expect(key("ArrowDown", list([2, 3], 2, { filter: false }))).to.deep.equal([null, []]);
        expect(key("ArrowDown", list([2, 3], 2, { duplicates: false }))).to.deep.equal([null, []]);
    });
});
