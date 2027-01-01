import { assert } from "chai";
import { WvFreshHost, wvFreshBeforeSelect, wvFreshObserve } from "../../src/modules/filter-fresh";

// Two windows on one list of papers, as Zotero's notifier and the filter hand them to filter-fresh.ts.
describe("modules/filter-fresh -- the filter's view carried over a change", () => {
    type Notify = (ev: string, type: string, ids: number[]) => void;
    const G = globalThis as unknown as { Zotero: unknown }, zotero = G.Zotero, now = Date.now;
    let on: Notify[], wins: Window[], front: Window, time: number;
    const row = (id: number) => ({ level: 0, ref: { id } });
    /** A window that shows `keep` (row numbers) of `ids`, with the paper `sel` selected. */
    const make = (ids: number[], keep: number[], sel: number) => {
        const rows = ids.map(row), rp = { _rows: rows, _wvOrigGetRow: true, _wvKeepRowsLen: ids.length, _wvFilterView: { keep, keepRowsLen: ids.length, rows } };
        const at = keep.findIndex((i) => ids[i] === sel);
        const selection = { selected: new Set([at]), focused: at, pivot: at };
        const win = { sel, rp, ZoteroPane: { itemsView: { selection, tree: { invalidate() {} } } } };
        return win as unknown as Window & typeof win;
    };
    const shown = (w: { rp: { _rows: { ref: { id: number } }[]; _wvFilterView: { keep: number[] } } }) => w.rp._wvFilterView.keep.map((i) => w.rp._rows[i]!.ref.id);
    const picked = (w: ReturnType<typeof make>) => [...w.ZoteroPane.itemsView.selection.selected].map((i) => shown(w)[i]);
    let bound: Window | null;
    const P = {
        _wvRecentlyAddedItemIDs: new Map(),
        _captureSelectedItemIDs: () => [((bound || front) as unknown as { sel: number }).sel],
        _wvWithFilterWin: <T>(w: Window, fn: () => T): T => { const was = bound; bound = w; try { return fn(); } finally { bound = was; } },
        _wvApplyRpOf: (w: Window) => (w as unknown as { rp: unknown }).rp,
        _wvNotifyCanMoveView: () => true,
    } as unknown as WvFreshHost;
    beforeEach(() => {
        on = []; bound = null; time = 1000000;
        Date.now = () => time;
        G.Zotero = { getMainWindows: () => wins, Notifier: { registerObserver: (o: { notify: Notify }) => { on.push(o.notify); return "x"; } } };
        wvFreshObserve(P);
    });
    afterEach(() => { G.Zotero = zotero; Date.now = now; });

    it("rows that change places: each window keeps its own paper selected, whichever is in front", () => {
        for (const first of [0, 1]) {
            const a = make([1, 2, 3, 4, 5], [0, 1, 3], 2), b = make([1, 2, 3, 4, 5], [0, 1, 3], 4), c = make([1, 2, 3, 4, 5], [0, 3], 4);
            wins = [a, b, c]; front = wins[first]!;
            on[0]!("modify", "item", [1]);
            for (const w of [a, b, c]) w.rp._rows.splice(0, 5, ...[2, 3, 4, 5, 1].map(row));   // in place, as Zotero sorts
            on[1]!("modify", "item", [1]);
            assert.deepEqual([shown(a), shown(b), shown(c)], [[2, 4, 1], [2, 4, 1], [4, 1]]);
            assert.deepEqual([picked(a), picked(b), picked(c)], [[2], [4], [4]]);
        }
    });

    it("the numbers put right here hold: the items known meanwhile are of before, and forgotten", () => {
        const a = make([1, 2, 3], [0, 1], 2), rp = a.rp as { _wvOver?: unknown };
        wins = [a]; front = a;
        on[0]!("modify", "item", [1]);
        rp._wvOver = [{ treeViewID: 1 }];
        a.rp._rows.splice(0, 3, ...[2, 3, 1].map(row));
        on[1]!("modify", "item", [1]);
        assert.deepEqual([shown(a), rp._wvOver], [[2, 1], null]);
    });

    it("the notice after the lists never came: what was noted then is not used later", () => {
        for (const [ms, ids] of [[3000, [2, 4, 1]], [11000, [2, 3, 5]]] as [number, number[]][]) {
            const a = make([1, 2, 3, 4, 5], [0, 1, 3], 2);
            wins = [a]; front = a;
            on[0]!("modify", "item", [1]);
            a.rp._rows.splice(0, 5, ...[2, 3, 4, 5, 1].map(row));
            time += ms;
            wvFreshBeforeSelect(P, a);
            assert.deepEqual(shown(a), ids, ms + " ms");
        }
    });
});
