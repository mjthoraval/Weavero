// A click in a list a filter narrows selects the item its row shows (src/lib/filter-shown.ts; in Zotero:
// test/filter-click-shown.spec.js)
import { expect } from "chai";
import { wvShownChosen, wvShownMoved, wvShownUnwatch, wvShownWatch } from "../../src/lib/filter-shown";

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

    it("given back: nothing listens, and Zotero draws its rows itself; with no row provider (Zotero 9) nothing listens", () => {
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

/** Zotero 9's list, which holds its rows itself: papers 1 to 4, of which the filter shows 2 and 4, and what itemTree.jsx 9.0.6 does with them. */
type Nine = { id: number; treeViewID: number; parentItemID?: number };
function nine(ids: number[] = [1, 2, 3, 4]) {
    const row = (id: number): { ref: Nine } => ({ ref: { id, treeViewID: id } });
    const t = {
        rowProvider: null, did: [] as string[], open: [] as number[], fails: false, during: null as (() => Promise<void>) | null, _wvDeleting: undefined as number | undefined, _refreshPromise: null as Promise<void> | null,
        _rows: ids.map(row),
        _wvFilterView: { keep: [1, 3], keepRowsLen: 4, ids: [2, 4] } as { keep: number[]; keepRowsLen: number; ids: number[] } | null,
        _wvFiltered: true, _wvFilterSelfCall: false, _wvKeepRowsLen: 4,
        shown(): number[] | null { const v = t._wvFilterView; return !t._wvFilterSelfCall && v && v.keepRowsLen === t._rows.length ? v.keep : null; },
        getRow(i: number): { ref: Nine } | undefined { const k = t.shown(); return t._rows[k ? k[i] as number : i]; },
        getRowCount(): number { return (t.shown() || t._rows).length; },
        isContainerOpen(i: number): boolean { return t.open.includes(t.getRow(i)?.ref.id as number); },
        get _rowMap(): Record<string, number> { return Object.fromEntries(t._rows.map((r, i) => [r.ref.id, i])); },
        selection: { selected: new Set<number>(), focused: 0, pivot: 0, clearSelection(): void { t.selection.selected = new Set(); } },
        getSelectedObjects(): (Nine | undefined)[] { return Array.from(t.selection.selected, (i) => t.getRow(i)?.ref); },
        /** The paper of what is in no row: selected in its place, or opened. */
        _restoreSelection(was: Nine[], opens = true): void {
            t.selection.clearSelection();
            for (const o of was) {
                const i = t._rowMap[o.treeViewID] ?? (o.parentItemID && !opens ? t._rowMap[o.parentItemID] : undefined);
                if (i !== undefined) t.selection.selected.add(i); else if (opens && o.parentItemID) t.did.push("opens " + o.parentItemID);
            }
        },
        deleteSelection(): Promise<void> {
            t.did.push("deletes " + t.getSelectedObjects().map((o) => o?.id).join() + " by " + [...t.selection.selected].join());
            return t.during ? t.during() : t.fails ? Promise.reject(new Error("refused")) : Promise.resolve();
        },
    };
    return t;
}

describe("filter-shown — Zotero 9", () => {
    const P = (id: number, parentItemID?: number): Nine => ({ id, treeViewID: id, parentItemID });
    const over = (t: ReturnType<typeof nine>, how: string) => {
        if (how === "off") t._wvFilterView = null;
        if (how === "out of date") t._rows = t._rows.concat({ ref: P(5) });
        if (how === "our own call") t._wvFilterSelfCall = true;
    };
    /** [the filter's numbers, the order of the list, what Zotero noted, `false` after it (a paper opened or closed), the numbers selected then] */
    const BACK: [string, number[], Nine[], boolean, number[]][] = [
        ["on", [1, 2, 3, 4], [P(4)], false, [1]], ["on", [1, 2, 3, 4], [P(2), P(4)], false, [0, 1]], ["on", [1, 2, 3, 4], [P(3)], false, []], ["on", [1, 2, 3, 4], [P(3), P(4)], true, [1]],
        ["off", [1, 2, 3, 4], [P(4)], false, [3]], ["out of date", [1, 2, 3, 4], [P(4)], false, [3]], ["our own call", [1, 2, 3, 4], [P(4)], false, [3]],
        ["on, sorted again", [4, 1, 2, 3], [P(4)], false, [0]], ["on, sorted again", [4, 1, 2, 3], [P(2)], false, [1]], ["on, sorted again", [2, 3, 4, 1], [P(1)], false, []],
        ["on", [1, 2, 3, 4], [P(9, 4)], true, [1]], ["on", [1, 2, 3, 4], [P(9, 4)], false, []], ["on", [1, 2, 3, 4], [P(9, 3)], true, []], ["on", [1, 2, 3, 4], [P(4), P(9, 4)], true, [1]],
    ];
    for (const [how, order, noted, closed, want] of BACK) it("the selection put back, the filter's numbers " + how + ", the list " + order.join("") + ", noted " + noted.map((o) => o.id).join("+") + (closed ? ", a paper closed" : ""), () => {
        const t = nine(order);
        over(t, how);
        wvShownWatch(t, "unit");
        if (closed) t._restoreSelection(noted, false); else t._restoreSelection(noted);
        expect([...t.selection.selected]).to.deep.equal(want);
        expect(t.did, "no paper is opened for it").to.deep.equal([]);
        wvShownUnwatch(t);
        t._wvFilterView = null; t._wvFilterSelfCall = false;
        t._restoreSelection([P(3)]);
        expect([...t.selection.selected], "given back").to.deep.equal([order.indexOf(3)]);
    });

    it("what is selected is read by the rows shown, in our own call too; the numbers out of date: as they are", () => {
        for (const [how, want] of [["on", 4], ["our own call", 4], ["out of date", 2], ["off", 2]] as [string, number][]) {
            const t = nine();
            over(t, how); wvShownWatch(t, "unit"); t.selection.selected = new Set([1]);
            expect(t.getSelectedObjects().map((o) => o?.id), how).to.deep.equal([want]);
            expect(t._wvFilterSelfCall, how + ": the call goes on").to.equal(how === "our own call");
        }
    });

    it("rows that only changed places: the same papers, where they are now", () => {
        const view = (ids: number[]) => { const t = nine(ids), was = t._wvFilterView; wvShownMoved(t); return [t._wvFilterView, t._wvFilterView === was]; };
        expect(view([1, 2, 3, 4])).to.deep.equal([{ keep: [1, 3], keepRowsLen: 4, ids: [2, 4] }, true]);
        expect(view([4, 1, 2, 3])).to.deep.equal([{ keep: [0, 2], keepRowsLen: 4, ids: [4, 2] }, false]);
        expect(view([4, 1, 2])[1], "out of date: left").to.equal(true);
    });

    describe("Move to Trash", () => {
        const G = globalThis as unknown as { Zotero?: unknown }, had = "Zotero" in G, zotero = G.Zotero, asked: string[] = [];
        let held = 0;
        beforeEach(() => {
            asked.length = held = 0;
            G.Zotero = { Weavero: { plugin: {
                _wvWinOfRowProvider: () => ({}), _wvWithFilterWin: (_win: unknown, f: () => void) => f(), _wvScheduleReapplyAfterDataChange: () => { asked.push("the filter again, held " + held); },
                set _suppressTreeObserverUntil(until: number) { held = until; },
                _wvSelectionOffFilter: (rp: ReturnType<typeof nine>) => { rp.selection.selected = new Set([...rp.selection.selected].map((i) => (rp.shown() || [0, 1, 2, 3])[i] as number)); },
            } } };
        });
        after(() => { if (had) G.Zotero = zotero; else delete G.Zotero; });
        const ready = () => { const t = nine(); wvShownWatch(t, "unit"); t.selection.selected = new Set([1]); return t; };

        it("by the whole list's numbers, the filter's put on again only after", async () => {
            const t = ready(), run = t.deleteSelection();
            expect([t.did, t._wvKeepRowsLen, t._wvFilterView, asked]).to.deep.equal([["deletes 4 by 3"], -1, { keep: [1, 3], keepRowsLen: -1, ids: [2, 4] }, []]);
            expect(held, "the tree's observer waits").to.be.greaterThan(Date.now());
            await run;
            expect(asked).to.deep.equal(["the filter again, held 0"]);
        });
        it("Zotero throws: said as it is, and the filter comes back", async () => {
            const t = ready();
            t.fails = true;
            let said = "";
            try { await t.deleteSelection(); } catch (x) { said = (x as Error).message; }
            expect([said, asked]).to.deep.equal(["refused", ["the filter again, held 0"]]);
        });
        it("an open paper: the refresh under way is waited for, and the one that began as it ended", async () => {
            const t = ready(), over_: (() => void)[] = [];
            t.open = [4];
            t._refreshPromise = new Promise<void>((r) => { over_.push(r); }).then(() => { t.did.push("one"); t._refreshPromise = new Promise<void>((r) => { over_.push(r); }).then(() => { t.did.push("two"); }); });
            const run = t.deleteSelection();
            for (let i = 0; i < 2; i++) { await new Promise((r) => { setTimeout(r, 0); }); (over_[i] as () => void)(); }
            await run;
            expect(t.did).to.deep.equal(["one", "two", "deletes 4 by 3"]);
        });
        it("a second one before the first is over: the filter comes back once, after both", async () => {
            const t = ready(), over_: (() => void)[] = [];
            t.during = () => new Promise<void>((r) => { over_.push(r); });
            const one = t.deleteSelection(), two = t.deleteSelection();
            (over_[0] as () => void)(); await one;
            expect([asked, t._wvDeleting, held > Date.now()], "the first is over").to.deep.equal([[], 1, true]);
            (over_[1] as () => void)(); await two;
            expect([asked, "_wvDeleting" in t && t._wvDeleting, t.did]).to.deep.equal([["the filter again, held 0"], false, ["deletes 4 by 3", "deletes 4 by 3"]]);
        });
        it("no filter, nothing selected, no plugin any more, or given back: Zotero's own", async () => {
            for (const how of ["no filter", "nothing", "no plugin", "given back"]) {
                const t = ready();
                if (how === "no filter") { t._wvFiltered = false; t._wvFilterView = null; }
                if (how === "nothing") t.selection.selected = new Set();
                if (how === "no plugin") G.Zotero = {};
                if (how === "given back") wvShownUnwatch(t);
                await t.deleteSelection();
                expect([t._wvKeepRowsLen, asked, t.did.length], how).to.deep.equal([4, [], 1]);
            }
        });
    });
});
