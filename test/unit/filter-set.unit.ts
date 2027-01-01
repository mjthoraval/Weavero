// Duplicate Items with a filter on: what a click and an arrow key select (src/lib/filter-set.ts; in Zotero: test/filter-duplicates.spec.js)
import { expect } from "chai";
import { wvSetChosen, wvSetKey, wvSetOwn, wvSetUnwatch, wvSetWatch } from "../../src/lib/filter-set";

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
    for (const old of [false, true]) it("a set merged, the next one selected by Zotero: what the filter did not show is not selected" + (old ? " (Zotero 9)" : ""), () => {
        let mark: unknown;
        const after = (selected: number[], left: number[], over = {}, click = false) => {   // the rows `left` of the whole list; the filter showed 3 4 5 6 8 9 of nine
            const t = list(selected, selected[0] as number, { old, click }), rows: object = "rowProvider" in t ? t.rowProvider : t;
            Object.assign(rows, { _rows: left, _wvFilterView: { ids: [3, 4, 5, 6, 8, 9], keepRowsLen: 9 }, getRow: (i: number) => (i in left ? { ref: { id: left[i] } } : undefined), getRowCount: () => left.length }, over);
            wvSetChosen(t);
            mark = t.duplicateMouseSelection;
            return [...t.selection.selected].sort();
        };
        expect(after([3, 4, 5], [1, 2, 3, 5, 6, 7, 8, 9]), "3 and 4 merged; 7 is hidden").to.deep.equal([3, 4]);
        expect(after([0, 1], [1, 2, 5, 6, 7, 8, 9]), "the next set is hidden whole").to.deep.equal([]);
        expect(after([6, 7], [1, 2, 3, 5, 6, 7, 8, 9]), "shown whole").to.deep.equal([6, 7]);
        expect(after([3], [1, 2, 3, 5, 6, 7, 8, 9], {}, true), "the next set clicked at once").to.deep.equal([3, 4]);
        expect(after([3, 4, 5], [1, 2, 3, 5, 6, 7, 8, 9], {}, true), "a right click before the merge: the mark is still on").to.deep.equal([3, 4]);
        expect([after([4, 5], [1, 2, 3, 5, 6, 7, 8, 9], {}, true), mark], "one of two is left, and Zotero must not take it for a click").to.deep.equal([[4], false]);
        const all = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        expect(after([4, 5, 6], all), "the numbers hold: left as it is").to.deep.equal([4, 5, 6]);
        expect(after([3, 4, 5], [1, 2, 3, 5, 6, 7, 8, 9], { _wvFilterView: null }), "no filter").to.deep.equal([3, 4, 5]);
    });
    it("Zotero 9's own call for the next set is known by the row that has just left the list", () => {
        const own = (how: NonNullable<Parameters<typeof list>[2]>, length: number) => {
            const t = list([0], 0, how);
            Object.assign("rowProvider" in t ? t.rowProvider : t, { _rows: { length }, _wvFilterView: how.filter === false ? null : { ids: [3, 4], keepRowsLen: 9 } });
            return wvSetOwn(t);
        };
        expect([own({ old: true }, 8), own({ old: true }, 9), own({ old: true, filter: false }, 8), own({ old: true, duplicates: false }, 8), own({}, 8)]).to.deep.equal([true, false, false, false, false]);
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

describe("A paper deleted with a filter on, in any list", () => {
    type Gone = ReturnType<typeof list> & { notify: (...args: unknown[]) => Promise<unknown> };
    /** The rows `left` of nine, of which the filter showed 3 4 5 6 8 9; Zotero selects the row `next` as it is told. */
    const told = async (action: string, left: number[], next: number[], over: object = {}, how: Parameters<typeof list>[2] = {}, given = false, then: object = {}) => {
        const t = list([0], 0, { duplicates: false, ...how }) as Gone, rows: object = "rowProvider" in t ? t.rowProvider : t;
        const all = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        let now = all;
        Object.assign(rows, { _rows: all, _wvFilterView: { ids: [3, 4, 5, 6, 8, 9], keepRowsLen: 9 }, _wvShownLast: { ids: [3, 4, 5, 6, 8, 9], keepRowsLen: 9 }, getRow: (i: number) => (i in now ? { ref: { id: now[i] } } : undefined), getRowCount: () => now.length }, over);
        t.notify = async () => { await Promise.resolve(); now = left; Object.assign(rows, { _rows: left }, then); t.selection.selected = new Set(next); wvSetChosen(t); await Promise.resolve(); return "done"; };
        const native = t.notify;
        wvSetWatch(t, "unit");
        if (given) { wvSetUnwatch(t); expect(t.notify === native, "given back").to.equal(true); }
        const run = t.notify(action, "item", [4], {}), during = "_wvGone" in rows;
        expect(await run, "Zotero's own answer").to.equal("done");
        expect("_wvGone" in rows, "nothing is left of it").to.equal(false);
        return [[...t.selection.selected], during];
    };
    for (const old of [false, true]) it("the next row of the whole list is not selected when the filter hides it" + (old ? " (Zotero 9)" : ""), async () => {
        for (const action of ["trash", "delete", "remove", "removeDuplicatesMaster"]) expect(await told(action, [1, 2, 3, 4, 5, 7, 8, 9], [5], {}, { old }), action + ": 6 went, 7 is hidden").to.deep.equal([[], true]);
        expect(await told("trash", [1, 2, 3, 5, 6, 7, 8, 9], [3], {}, { old }), "4 went, 5 is shown").to.deep.equal([[3], true]);
        expect(await told("trash", [1, 2, 3, 4, 5, 7, 8, 9], [5], { _wvFilterView: { ids: [3, 4, 5, 6, 8, 9], keepRowsLen: -1 } }, { old }), "the numbers off for the deletion").to.deep.equal([[], true]);
    });
    it("what is made or asked for while Zotero tells of the removal is selected", async () => {
        const left = [1, 2, 3, 4, 5, 7, 8, 9], G = globalThis as unknown as { Zotero?: unknown }, had = "Zotero" in G, was = G.Zotero;
        try {
            G.Zotero = { Weavero: { plugin: { _wvRecentlyAddedItemIDs: new Set([7]) } } };
            expect(await told("trash", left, [5]), "7 was just made: shown whatever the filter").to.deep.equal([[5], true]);
            G.Zotero = { Weavero: { plugin: { _wvRecentlyAddedItemIDs: new Set([8]) } } };
            expect(await told("trash", left, [5]), "another one was").to.deep.equal([[], true]);
        }
        finally { if (had) G.Zotero = was; else delete G.Zotero; }
        expect(await told("trash", left, [5], {}, {}, false, { _wvFilterView: null, _wvShownLast: null }), "a link leads to 7: the filter was taken off for it").to.deep.equal([[5], true]);
    });
    it("no filter, no removal, the numbers right again, or given back: as Zotero has it", async () => {
        const left = [1, 2, 3, 4, 5, 7, 8, 9];
        expect(await told("trash", left, [5], { _wvFilterView: null, _wvShownLast: null })).to.deep.equal([[5], false]);
        expect(await told("add", left, [5])).to.deep.equal([[5], false]);
        expect(await told("trash", left, [5], { _wvFilterView: null }), "a search is looked up, the filter's numbers off").to.deep.equal([[], true]);
        expect(await told("trash", left, [5], { _wvFilterView: { ids: [3], keepRowsLen: 8 } })).to.deep.equal([[5], true]);
        expect(await told("trash", left, [5], {}, {}, true)).to.deep.equal([[5], false]);
    });
});
