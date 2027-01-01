// A click in a list a filter narrows selects the item its row shows (src/lib/filter-shown.ts; in Zotero:
// test/filter-click-shown.spec.js)
import { expect } from "chai";
import { wvShownChosen, wvShownUnwatch, wvShownWatch } from "../../src/lib/filter-shown";

type Item = { name: string; treeViewID: string; parentItemID?: number };
type Heard = { type: string; eventPhase: number; target: unknown; detail?: number };
const [a, b, c, d, e] = ["a", "b", "c", "d", "e"].map((name) => ({ name, treeViewID: name })) as [Item, Item, Item, Item, Item];

/** A list as Zotero's, four items of which the filter shows b and d, both drawn. */
function list() {
    const heard: Record<string, (e: Heard) => void> = {}, count = { redrawn: 0, updated: 0 };
    const rp = {
        _rows: [a, b, c, d].map((ref) => ({ ref })) as { ref?: Item }[],
        _wvFilterView: { keep: [1, 3], keepRowsLen: 4 } as { keep: number[]; keepRowsLen: number } | null,
        _wvFiltered: true,
        _wvFilterSelfCall: false,
        getRow(i: number): { ref?: Item } | undefined { const v = rp._wvFilterView; return rp._rows[v && v.keepRowsLen === rp._rows.length ? v.keep[i] as number : i]; },
        getRowCount(): number { const v = rp._wvFilterView; return v && v.keepRowsLen === rp._rows.length ? v.keep.length : rp._rows.length; },
    };
    const render = (i: number, _selection?: unknown, old?: { id: string } | null) => { const row = old || { id: "" }; row.id = "item-tree-main-default-row-" + i; return row; };
    const view = {
        rowProvider: rp, _renderItem: render, _cachedSelection: [] as object[],
        /** Zotero's, by the whole list's numbers (itemTree.jsx). */
        get _rowMap(): Record<string, number> { return Object.fromEntries(rp._rows.map((r, i) => [r.ref?.treeViewID, i])); },
        _restoreSelection(was: Item[] | null = null): void {
            if (!was) { was = view._cachedSelection as Item[]; view._cachedSelection = []; }
            if (was.length) view.selection.selected = new Set(was.map((o) => view._rowMap[o.treeViewID]).filter((n): n is number => n !== undefined));
        },
        selection: { selected: new Set([0]), focused: 0, pivot: 0, clearSelection(): void { view.selection.selected = new Set(); } },
        domEl: { addEventListener: (type: string, f: (e: Heard) => void) => { heard[type] = f; }, removeEventListener: (type: string) => { delete heard[type]; } },
        tree: { invalidate: () => { count.redrawn++; } }, forceUpdate: () => { count.updated++; },
    };
    wvShownWatch(view, "unit");
    const rows = [0, 1].map((i) => view._renderItem(i)) as [{ id: string }, { id: string }];
    /** One event on `row`; Zotero answers it with these numbers. */
    const hand = (type: string, row: unknown, selected: number[], focused = 1, detail = 1, eventPhase = 1) => {
        heard[type]?.({ type, eventPhase, target: { closest: () => row }, detail });
        view.selection.selected = new Set(selected); view.selection.focused = focused;
        return wvShownChosen(view);
    };
    return { rp, view, rows, hand, heard, count, render, names: () => Array.from(view.selection.selected, (i) => (rp.getRow(i)?.ref || { name: "?" }).name).join() };
}

describe("filter-shown — a click selects the item its row shows", () => {
    /** [what, the numbers Zotero selects, those selected then, their items] */
    const KINDS: [string, number[], number[], string][] = [
        ["on", [1], [1], "d"], ["off", [1], [3], "d"], ["out of date", [1], [3], "d"], ["off, other rows", [1], [0], "d"], ["off, gone", [1], [], ""],
        ["on, moved", [1], [0], "d"], ["on, hidden", [1], [], ""], ["off, several", [0, 1], [], ""], ["on, moved, several", [0, 1], [], ""],
        ["on, never seen drawn", [1], [1], "d"], ["off, never seen drawn", [1], [], ""], ["off, a key", [2], [2], "c"], ["off, no filter", [1], [1], "b"],
        // The numbers hold, and the row pressed is not the only one selected, or is none: Ctrl, Shift, Duplicate Items, Zotero's own.
        ["on, several", [0, 1], [0, 1], "b,d"], ["on, taken out", [0], [0], "b"], ["on, beside the rows", [0], [0], "b"], ["off, not the row clicked", [0], [0], "a"],
        ["off, our own call", [1], [1], "b"],
    ];
    /** [the filter's numbers, what Zotero noted, the numbers selected then] */
    const BACK: [string, Item[], number[]][] = [
        ["on", [d], [1]], ["on, two", [b, d], [0, 1]], ["on, one of them hidden", [c, d], [1]], ["on, hidden", [c], []], ["on, nothing noted", [], [0]],
        ["off", [d], [3]], ["out of date", [d], [3]], ["on, our own call", [d], [3]], ["on, a note in a closed paper", [{ ...c, parentItemID: 7 }], []], ["on, a paper and such a note", [d, { ...c, parentItemID: 7 }], [1]],
    ];
    for (const [how, noted, want] of BACK) for (const given of [false, true]) it("Zotero puts the selection back, the filter's numbers " + how + (given ? ", given" : ""), () => {
        const l = list();
        if (how === "off") l.rp._wvFilterView = null;
        if (how === "out of date") l.rp._rows = l.rp._rows.concat({ ref: e });
        if (how.includes("our own")) l.rp._wvFilterSelfCall = true;
        if (given) l.view._restoreSelection(noted); else { l.view._cachedSelection = noted; l.view._restoreSelection(); }
        expect([...l.view.selection.selected]).to.deep.equal(want);
        if (!given) expect(l.view._cachedSelection, "used up").to.deep.equal([]);
        expect(l.view._rowMap.d, "Zotero's own numbers again").to.equal(3);
        wvShownUnwatch(l.view);
        l.view._restoreSelection([d]);
        expect([...l.view.selection.selected], "given back").to.deep.equal([3]);
    });

    for (const [how, selected, want, names] of KINDS) it("the filter's numbers " + how, () => {
        const l = list(), row = how.includes("never") ? { id: l.rows[1].id } : how.includes("key") || how.includes("beside") ? null : l.rows[1];
        if (how.startsWith("off")) l.rp._wvFilterView = null;
        if (how === "out of date") l.rp._rows = l.rp._rows.concat({ ref: e });
        if (how.includes("other rows")) l.rp._rows = [{ ref: d }, { ref: a }];
        if (how.includes("gone")) l.rp._rows = [{ ref: a }, { ref: b }];
        if (how.includes("moved")) l.rp._wvFilterView = { keep: [3, 1], keepRowsLen: 4 };
        if (how.includes("hidden")) l.rp._wvFilterView = { keep: [0, 1], keepRowsLen: 4 };
        if (how.includes("no filter")) l.rp._wvFiltered = false;
        if (how.includes("our own")) l.rp._wvFilterSelfCall = true;
        const ours = !how.includes("no filter") && !how.includes("our own");
        // Zotero 10 selects at both, 11 at the second; the row may be drawn again between them.
        for (const type of how.includes("key") ? ["keydown"] : ["mousedown", "mouseup"]) {
            l.view._cachedSelection = [c];
            expect(l.hand(type, row, selected, how.includes("not the row") ? 0 : 1), type).to.equal(ours);
            expect([...l.view.selection.selected], type).to.deep.equal(want);
            expect(l.names(), type).to.equal(names);
            expect(l.view._cachedSelection.map((o) => (o as Item).name).join(), "what Zotero will put back, " + type).to.equal(ours ? names : "c");
            const v = l.rp._wvFilterView, rowsNow = l.rp._rows;
            l.rp._wvFilterView = null; l.rp._rows = [{ ref: a }, { ref: c }];
            if (row) l.view._renderItem(1, null, row);
            l.rp._wvFilterView = v; l.rp._rows = rowsNow;
        }
        expect(l.count.redrawn).to.equal(how.includes("moved") || how.includes("hidden") ? 2 : 0);
    });

    it("Zotero's note: empty and the numbers right, left alone; empty while they are off, the click goes in", () => {
        const l = list();
        l.hand("mousedown", l.rows[1], [1]);
        expect(l.view._cachedSelection).to.deep.equal([]);
        l.rp._wvFilterView = null;
        l.hand("mousedown", l.rows[1], [1]);
        expect(l.view._cachedSelection).to.deep.equal([d]);
    });

    it("a row of no item, or drawn again for another one: what it shows now counts", () => {
        const l = list();
        l.rp._wvFilterView = null;
        l.view._renderItem(2, null, l.rows[1]); l.rows[1].id = "item-tree-main-default-row-1";
        l.hand("mousedown", l.rows[1], [1]);
        expect(l.names()).to.equal("c");
        l.rp._rows[2] = {};
        l.view._renderItem(2, null, l.rows[1]); l.rows[1].id = "item-tree-main-default-row-1";
        l.hand("mousedown", l.rows[1], [1]);
        expect(l.names()).to.equal("");
    });

    it("a double click whose list changed between the presses means the item of the first one, or nothing", () => {
        for (const [keep, want] of [[[3, 2], "d"], [[1, 2], ""]] as [number[], string][]) {
            const l = list();
            l.hand("mousedown", l.rows[1], [1]); l.hand("mouseup", l.rows[1], [1]);
            expect(l.names()).to.equal("d");
            l.rp._wvFilterView = { keep, keepRowsLen: 4 };
            const other = l.view._renderItem(1);
            for (const type of ["mousedown", "mouseup"]) { l.hand(type, other, [1], 1, 2); expect(l.names(), type).to.equal(want); }
            l.hand("mousedown", other, [1]);
            expect(l.names(), "a click of its own").to.equal("c");
        }
    });

    it("a selection made after the click is over is not the click's", () => {
        const l = list();
        l.rp._wvFilterView = null;
        expect(l.hand("mouseup", l.rows[1], [1], 1, 1, 0)).to.equal(false);
        expect(l.names()).to.equal("b");
    });

    it("given back: nothing listens, and Zotero draws its rows itself; with no row provider (Zotero 9) nothing is put", () => {
        const l = list();
        expect([Object.keys(l.heard).sort(), l.count.updated]).to.deep.equal([["contextmenu", "keydown", "mousedown", "mouseup"], 1]);
        wvShownWatch(l.view, "unit");
        expect(l.count.updated, "once").to.equal(1);
        wvShownUnwatch(l.view);
        expect([Object.keys(l.heard), l.view._renderItem === l.render, l.count.updated, "_wvFiltered" in l.rp]).to.deep.equal([[], true, 2, false]);
        const old = { rowProvider: null, _renderItem: l.render, domEl: l.view.domEl };
        wvShownWatch(old, "unit");
        expect([Object.keys(l.heard), old._renderItem === l.render]).to.deep.equal([[], true]);
    });
});
