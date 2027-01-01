// The filter's view of Zotero's rows (src/lib/filter-view.ts).
import { expect } from "chai";
import { wvAsked, wvChoiceKept, wvChose, wvHandSeen, wvHeldAbove, wvHeldBack, wvHold, wvKeptOf, wvLastChoice, wvNotifyWork, wvRestoreShown, wvRowDrawn, wvRowWork, wvSelectionAnew, wvViewStale } from "../../src/lib/filter-view";
import type { WvViewHost } from "../../src/lib/filter-view";

const host = (ids: number[], keep: number[]): WvViewHost => { const rows = ids.map((id) => ({ id })); return { _rows: rows, _wvFilterView: { keep, keepRowsLen: rows.length, rows }, _wvKeepRowsLen: rows.length }; };
const shown = (h: WvViewHost) => (h._wvFilterView ? h._wvFilterView.keep.map((i) => h._rows[i]?.id) : null);

describe("filter-view: numbers into the very rows they were taken from", () => {
    it("as many rows in another array: the numbers are out of date", () => {
        const h = host([1, 2, 3], [0, 2]);
        expect(wvViewStale(h)).to.equal(false);
        h._rows = [...h._rows];
        expect(wvViewStale(h)).to.equal(true);
        expect(wvViewStale({ _rows: [] })).to.equal(true);
    });
    it("a sort in place: the same rows are shown, at their new places", () => {
        const h = host([1, 2, 3, 4], [0, 2]);
        wvRowWork(h, () => { expect(h._wvFilterSelfCall).to.equal(true); h._rows.sort((a, b) => Number(b.id) - Number(a.id)); });
        expect([shown(h), h._wvFilterSelfCall, wvViewStale(h)]).to.deep.equal([[3, 1], false, false]);
    });
    it("a row gone and one come: the others stay shown, the new one waits for its judging", () => {
        const h = host([1, 2, 3, 4], [0, 2]);
        wvRowWork(h, () => { h._rows.splice(0, 1); h._rows.push({ id: 9 }); });
        expect(shown(h)).to.deep.equal([3]);
    });
    it("another array put in place meanwhile, or an error: nothing is translated by old numbers", () => {
        const h = host([1, 2], [1]);
        wvRowWork(h, () => { h._rows = [{ id: 2 }, { id: 1 }]; });
        expect(wvViewStale(h)).to.equal(true);
        const g = host([1, 2], [1]);
        expect(() => wvRowWork(g, () => { throw new Error("made up"); })).to.throw("made up");
        expect(g._wvFilterSelfCall).to.equal(false);
    });

    /** A list with its papers selected (numbers of the rows shown), as Zotero's tree holds them. */
    const tree = (h: WvViewHost, selected: number[]) => {
        const t = { selection: { selected: new Set(selected), focused: selected[0] ?? 0, pivot: selected[0] ?? 0, clearSelection() { this.selected = new Set(); } },
            _refreshPromise: Promise.resolve(), _cachedSelection: [] as { treeViewID: number; parentItemID?: number }[], _ensureSortContextReady: async () => {} };
        h.itemTree = t;
        return t;
    };
    const picked = (h: WvViewHost) => [...h.itemTree!.selection!.selected].map((i) => shown(h)![i]);

    it("row work: the papers selected before are the ones selected after", () => {
        const h = host([1, 2, 3, 4, 5], [0, 2, 4]); tree(h, [1, 2]);
        wvRowWork(h, () => { h._rows.reverse(); h._rows.splice(0, 1); });
        expect([shown(h), picked(h)]).to.deep.equal([[3, 1], [3]]);
    });
    it("rows made anew: the papers selected are named by their places in the whole list, what is shown is left alone", () => {
        const h = host([1, 2, 3, 4, 5], [0, 2, 4]), t = tree(h, [1, 2]), put = wvSelectionAnew(h), v = h._wvFilterView, was = JSON.stringify(v);
        h._rows = [{ id: 5 }, { id: 9 }, { id: 3 }, { id: 2 }];
        put();
        expect([[...t.selection.selected].sort(), t.selection.focused, t.selection.pivot, wvViewStale(h), h._wvKeepRowsLen, h._wvFilterView === v, JSON.stringify(v) === was]).to.deep.equal([[0, 2], 2, 2, true, 5, true, true]);
    });
    it("rows made anew: a selected paper that went is selected no more", () => {
        const h = host([1, 2, 3], [0, 2]), t = tree(h, [0, 1]), put = wvSelectionAnew(h);
        h._rows = [{ id: 2 }, { id: 3 }];
        put();
        expect([...t.selection.selected]).to.deep.equal([1]);
    });
    it("rows made anew over numbers already out of date, or with the filter off or applied meanwhile, or the same rows: nothing is touched", () => {
        for (const how of ["before", "off", "applied", "same"]) {
            const h = host([1, 2, 3], [0, 2]), t = tree(h, [1]);
            if (how === "before") h._rows = [...h._rows];
            const put = wvSelectionAnew(h);
            if (how !== "same") h._rows = [{ id: 3 }, { id: 1 }];
            if (how === "off") h._wvFilterView = null;
            if (how === "applied") h._wvFilterView = { keep: [1, 0], keepRowsLen: 2, rows: h._rows };
            put();
            expect([...t.selection.selected], how).to.deep.equal([1]);
        }
    });
    it("rows made anew: the numbers are right before Zotero's first work on the new rows, and moved once only", () => {
        const h = host([1, 2, 3, 4, 5], [0, 2, 4]), t = tree(h, [1]), put = wvSelectionAnew(h);
        wvRowWork(h, () => {});
        expect([...t.selection.selected], "the old rows are still there").to.deep.equal([1]);
        h._rows = [{ id: 9 }, { id: 1 }, { id: 3 }];
        wvRowWork(h, () => { expect([...t.selection.selected]).to.deep.equal([2]); h._rows.splice(0, 1); t.selection.selected = new Set([1]); });
        put();
        expect([...t.selection.selected]).to.deep.equal([1]);
    });
    it("Zotero's notify works on its own numbers until it tells the list, and the list hears of the rows shown", async () => {
        const said: unknown[] = [];
        for (const [action, busy, raw] of [["modify", false, true], ["trash", false, true], ["modify", true, false], ["add", false, false], ["refresh", false, false]] as [string, boolean, boolean][]) {
            const h = host([1, 2, 3, 4], [0, 2, 3]), t = tree(h, [1]) as Record<string, unknown>;
            const listeners = () => { said.push([h._wvFilterSelfCall || false, shown(h), picked(h)]); };
            Object.assign(h, { runListeners: listeners, collectionTreeRows: [{ isSearchMode: () => busy }] });
            const ready = t._ensureSortContextReady;
            await wvNotifyWork(h, action, "item", async () => {
                await h.itemTree!._refreshPromise;
                expect(h._wvFilterSelfCall || false, action).to.equal(raw);
                if (raw) h._rows.splice(0, 1);
                (h as unknown as { runListeners(): void }).runListeners();
            });
            expect(said.pop(), action).to.deep.equal([false, raw ? [3, 4] : [1, 3, 4], [3]]);
            expect([(h as unknown as { runListeners: unknown }).runListeners === listeners, t._ensureSortContextReady === ready, h._wvFilterSelfCall || false]).to.deep.equal([true, true, false]);
        }
    });
    it("a selected paper that goes: the others selected with it are no longer, Zotero selects the next one alone; one not selected goes: they stay", async () => {
        for (const [action, gone, left] of [["trash", 0, []], ["remove", 0, []], ["delete", 0, []], ["modify", 0, [3]], ["trash", 1, [1, 3]]] as [string, number, number[]][]) {
            const h = host([1, 2, 3, 4], [0, 2, 3]), told: unknown[] = [];
            tree(h, [0, 1]);   // papers 1 and 3
            Object.assign(h, { runListeners() { told.push(picked(h)); }, collectionTreeRows: [{ isSearchMode: () => false }] });
            await wvNotifyWork(h, action, "item", async () => { h._rows.splice(gone, 1); (h as unknown as { runListeners(): void }).runListeners(); });
            expect(told, action + " " + gone).to.deep.equal([left]);
        }
    });
    it("two changes at once, and a refresh begun while one waits: each has its own hold, none lasts through the refresh", async () => {
        const h = host([1, 2, 3, 4], [0, 2, 3]), t = tree(h, [1]) as { _refreshPromise: Promise<unknown> }, seen: string[] = [];
        Object.assign(h, { runListeners() {}, collectionTreeRows: [{ isSearchMode: () => false }] });
        let first = () => {}, second = () => {};
        t._refreshPromise = new Promise<void>((go) => { first = go; });
        const change = (name: string) => wvNotifyWork(h, "modify", "item", async () => {
            await t._refreshPromise;
            seen.push(name + ": " + h._wvFilterSelfCall);
            (h as unknown as { runListeners(): void }).runListeners();
        });
        // First in line at the end of this refresh: another one begins before the two go on.
        void t._refreshPromise.then(() => { t._refreshPromise = new Promise<void>((go) => { second = go; }); });
        const both = Promise.all([change("one"), change("two")]);
        first();
        for (let i = 0; i < 20; i++) await Promise.resolve();
        expect([seen, h._wvFilterSelfCall || false]).to.deep.equal([[], false]);
        second();
        await both;
        expect([seen, h._wvFilterSelfCall, h._wvRowsHeld]).to.deep.equal([["one: true", "two: true"], false, null]);
    });
    it("a hold that ends badly frees the change after it", async () => {
        const h = host([1, 2], [1]), t = tree(h, [0]);
        Object.assign(h, { runListeners() {}, collectionTreeRows: [{ isSearchMode: () => false }] });
        const good = h._rows, seen: string[] = [];
        const bad = wvNotifyWork(h, "modify", "item", async () => {
            await t._refreshPromise;
            h._rows.forEach = () => { throw new Error("made up"); };
            (h as unknown as { runListeners(): void }).runListeners();
        }).catch((e: Error) => { seen.push(e.message); delete (good as { forEach?: unknown }).forEach; });
        const after = wvNotifyWork(h, "modify", "item", async () => { seen.push("the next one"); });
        await Promise.all([bad, after]);
        expect(seen.sort()).to.deep.equal(["made up", "the next one"]);
        expect([h._wvFilterSelfCall, h._wvRowsHeld]).to.deep.equal([false, null]);
    });
    it("what is taken out of the trash may be a collection or a search", async () => {
        for (const [action, type, raw] of [["delete", "collection", true], ["trash", "search", true], ["remove", "collection-item", true], ["modify", "collection", false]] as [string, string, boolean][]) {
            const h = host([1, 2], [1]);
            tree(h, []);
            await wvNotifyWork(h, action, type, async () => { expect(h._wvFilterSelfCall || false, action + " " + type).to.equal(raw); });
        }
    });
    it("a notify that sorts, one that says nothing and one that fails: nothing stays held", async () => {
        const h = host([1, 2, 3], [0, 2]), t = tree(h, [0]);
        await wvNotifyWork(h, "modify", "item", async () => { await t._ensureSortContextReady(); expect(h._wvFilterSelfCall).to.equal(false); });
        await wvNotifyWork(h, "modify", "item", async () => {});
        expect(h._wvFilterSelfCall).to.equal(false);
        let failed = "";
        try { await wvNotifyWork(h, "trash", "item", async () => { throw new Error("made up"); }); } catch (e) { failed = (e as Error).message; }
        expect([failed, h._wvFilterSelfCall, wvViewStale(h)]).to.deep.equal(["made up", false, false]);
    });
    it("the selection put back: by the numbers of the rows shown; a paper no longer shown is not selected", () => {
        const h = host([1, 2, 3, 4], [0, 2]), t = tree(h, [0]), asked: unknown[] = [];
        const native = (sel: unknown) => { asked.push([(sel as { treeViewID: number }[]).map((o) => (t as unknown as { _rowMap: Record<string, number> })._rowMap[o.treeViewID])]); };
        t._cachedSelection = [{ treeViewID: 3 }, { treeViewID: 2 }];
        wvRestoreShown(h, t, null, native);
        expect([asked, t._cachedSelection, "_rowMap" in t]).to.deep.equal([[[[1]]], [], false]);
        wvRestoreShown(h, t, [{ treeViewID: 4 }], native);
        expect([asked.length, t.selection.selected.size]).to.deep.equal([1, 0]);
    });
    // ---- a file, a note or a highlight selected
    const note = { treeViewID: 11, parentItemID: 1 }, paper = { treeViewID: 1 };
    const listOf = (keep: number[]): WvViewHost & { _wvOrigGetRow?: unknown } => {
        const rows = [{ id: 1, ref: paper }, { id: 11, ref: note }, { id: 2, ref: { treeViewID: 2 } }];
        return { _rows: rows, _wvOrigGetRow: true, _wvFilterView: { keep, keepRowsLen: 3, rows }, itemTree: { selection: { selected: new Set([0]), focused: 0, pivot: 0 } } };
    };
    it("the selection put back: a row whose paper was closed is shown again and selected; hidden or gone, nothing is selected, never its paper; a paper being closed takes it", () => {
        const did: unknown[] = [], t = { _cachedSelection: [], selection: { clearSelection: () => { did.push("cleared"); } } };
        const native = (s: { treeViewID: number | string }[] | null | undefined, open?: boolean) => { did.push([(s || []).map((o) => o.treeViewID), open]); };
        const put = (h: WvViewHost, there: boolean, shows: boolean) => {
            did.length = 0;
            wvRestoreShown(h, t, [note], native, { there: () => there, reopen: () => { did.push("opened"); if (shows && h._wvFilterView) h._wvFilterView.keep = [0, 1, 2]; } });
            return did.slice();
        };
        expect(put(listOf([0, 2]), true, true)).to.deep.equal(["opened", [[11], false]]);
        expect(put(listOf([0, 2]), true, false)).to.deep.equal(["opened", "cleared"]);
        expect(put(listOf([0, 2]), false, true)).to.deep.equal(["cleared"]);
        const late = listOf([0, 2]); late._rows = late._rows.slice();
        expect(put(late, false, true)).to.deep.equal(["cleared"]);
        did.length = 0;
        wvRestoreShown(listOf([0, 2]), t, [note], native);
        expect(did).to.deep.equal([[[11], false]]);
    });
    it("rows made anew: the items selected are held; over numbers out of date the ones named by item, else none, and nothing stays selected; with no filter nothing is", () => {
        const h = listOf([1, 2]), sel = { selected: new Set([0]), focused: 0, pivot: 0, clearSelection: () => { sel.selected = new Set(); } };
        h.itemTree = { selection: sel };
        expect(wvHold(h, () => null)).to.deep.equal([note]);
        h._rows = h._rows.slice();
        expect([wvHold(h, () => [paper]), sel.selected.size]).to.deep.equal([[paper], 1]);
        expect([wvHold(h, () => null), h._wvHeld, sel.selected.size]).to.deep.equal([[], [], 0]);
        delete h._wvOrigGetRow;
        expect([wvHold(h, () => [paper]), h._wvHeld]).to.deep.equal([null, null]);
    });
    /** Two rows on the screen: item 11, then item 2. */
    const drawn = (h: WvViewHost) => [0, 1].map((n) => { const row = { id: "item-tree-main-default-row-" + n }; wvRowDrawn({ _rows: h._rows, getRow: (i) => h._rows[i + 1] }, row, n); return row; });
    const hand = (type: string, row: object | null = null) => ({ type, eventPhase: 2, target: { closest: () => row } as unknown as EventTarget });
    it("a filter on, a row clicked: the item it shows is selected, whatever its number says; nothing when it is not in the list, or several are", () => {
        // [what, the numbers Zotero selects, those selected then, the items]
        const kinds: [string, number[], number[], number[]][] = [
            ["on", [1], [1], [2]], ["off", [1], [2], [2]], ["out of date", [1], [2], [2]], ["off, other rows", [1], [0], [2]], ["off, gone", [1], [], []],
            ["on, moved", [1], [0], [2]], ["on, hidden", [1], [], []], ["off, several", [0, 1], [], []], ["on, moved, several", [0, 1], [], []],
            ["on, never seen drawn", [1], [1], [2]], ["off, never seen drawn", [1], [], []], ["off, a key", [2], [2], [2]], ["off, no filter", [1], [1], [11]],
            // The numbers hold, and the row pressed is not the only one selected, or is none: Ctrl, Shift, Duplicate Items, Zotero's own.
            ["on, several", [0, 1], [0, 1], [11, 2]], ["on, taken out", [0], [0], [11]], ["on, beside the rows", [0], [0], [11]], ["off, not the row clicked", [0], [0], [1]],
        ];
        for (const [how, selected, want, items] of kinds) {
            const h = listOf([1, 2]), row = drawn(h)[1] as { id: string }, off = how.startsWith("off"), to = how.includes("never") ? { id: row.id } : how.includes("key") || how.includes("beside") ? null : row;
            let redrawn = 0;
            const sel = { selected: new Set([0]), focused: 0, pivot: 0 };
            h.itemTree = { selection: sel, tree: { invalidate: () => { redrawn++; } } };
            h._wvFiltered = !how.includes("no filter"); h._wvWaits = 1;
            if (off) delete h._wvFilterView;
            if (how === "out of date") h._rows = h._rows.slice();
            if (how.includes("other rows")) h._rows = [2, 0].map((i) => h._rows[i] as (typeof h._rows)[number]);
            if (how.includes("gone")) h._rows = h._rows.slice(0, 2);
            if (how.includes("moved")) (h._wvFilterView as { keep: number[] }).keep = [2, 1];
            if (how.includes("hidden")) (h._wvFilterView as { keep: number[] }).keep = [0, 1];
            // Zotero 10 selects at both, 11 at the second; the row may be drawn again between them.
            for (const type of ["mousedown", "mouseup"]) {
                wvHandSeen(h, hand(type, to));
                sel.selected = new Set(selected); sel.focused = how.includes("not the row") ? 0 : 1;
                wvChose(h);
                expect([[...sel.selected], (h._wvChoice?.items || []).map((o) => o.treeViewID)], how + ", " + type).to.deep.equal([want, items]);
                wvRowDrawn({ _rows: [], getRow: () => ({ ref: paper }) }, row, 1);
            }
            expect(redrawn, how).to.equal(how.includes("moved") || how.includes("hidden") ? 2 : 0);
        }
    });
    it("a row without an item, or drawn again for another one: what it shows now counts; nobody waits: set right, and no choice noted", () => {
        const h = listOf([1, 2]), row = drawn(h)[1] as object, sel = { selected: new Set([0]), focused: 0, pivot: 0 };
        const tree = h.itemTree = { selection: sel, _cachedSelection: [note] as { treeViewID: number }[] }; h._wvFiltered = true; delete h._wvFilterView;
        const click = () => { wvHandSeen(h, hand("mousedown", row)); sel.selected = new Set([1]); sel.focused = 1; expect(wvChose(h)).to.equal(0); return [...sel.selected]; };
        expect(click()).to.deep.equal([2]);
        wvRowDrawn({ _rows: [], getRow: () => ({ ref: paper }) }, row, 1);
        expect(click()).to.deep.equal([0]);
        wvRowDrawn({ _rows: [], getRow: () => ({ id: "header" }) }, row, 1);
        expect(click()).to.deep.equal([]);
        expect(h._wvChoice).to.equal(undefined);
        // Zotero's own note of what was selected: the choice takes its place; not without a filter, nor when it holds nothing and nobody waits.
        const says = (filtered: boolean, noted: { treeViewID: number }[], waits: number) => { wvRowDrawn({ _rows: [], getRow: () => ({ ref: paper }) }, row, 1); tree._cachedSelection = noted; h._wvFiltered = filtered; h._wvWaits = waits; wvHandSeen(h, hand("mousedown", row)); sel.selected = new Set([1]); sel.focused = 1; wvChose(h); return tree._cachedSelection.map((o) => o.treeViewID); };
        expect([says(true, [note], 0), says(true, [], 1), says(true, [], 0), says(false, [note], 1)]).to.deep.equal([[1], [1], [], [11]]);
    });
    it("a double click: the second press is the first one's, though the row was drawn again for another item; on another row, or a click of its own, what the row shows now", () => {
        const h = listOf([1, 2]), rows = drawn(h), sel = { selected: new Set([0]), focused: 0, pivot: 0 };
        h.itemTree = { selection: sel }; h._wvFiltered = true; delete h._wvFilterView;
        const press = (n: number, detail: number) => { for (const type of ["mousedown", "mouseup"]) { wvHandSeen(h, { ...hand(type, rows[n] as object), detail }); sel.selected = new Set([n]); sel.focused = n; wvChose(h); } return [...sel.selected]; };
        expect(press(1, 1)).to.deep.equal([2]);
        wvRowDrawn({ _rows: [], getRow: () => ({ ref: paper }) }, rows[1] as object, 1);
        expect([press(1, 2), press(1, 3)]).to.deep.equal([[2], [2]]);
        expect([press(0, 2), press(1, 1)]).to.deep.equal([[1], [0]]);
    });
    it("a second search asked while the first is looked up: the row clicked meanwhile is selected at its end; with no filter nobody waits", () => {
        const did: unknown[] = [], h = listOf([1, 2]), row = drawn(h)[1] as object, view = h._wvFilterView, sel = { selected: new Set([0]), focused: 0, pivot: 0 };
        const t = { rowProvider: h, selection: { clearSelection: () => { did.push("cleared"); } }, _restoreSelection: (was: { treeViewID: number | string }[]) => { did.push(was.map((o) => o.treeViewID)); } };
        h.itemTree = { selection: sel };
        delete h._wvFilterView;
        for (const on of [true, false]) {
            h._wvFiltered = on; h._wvFilterView = null; did.length = 0;
            const back = wvHeldBack(t);
            expect(h._wvWaits || 0).to.equal(on ? 1 : 0);
            wvHandSeen(h, hand("mousedown", row)); sel.selected = new Set([1]); sel.focused = 1; wvChose(h);
            h._wvFilterView = view; sel.selected = new Set([0]);
            back(false); back(false);
            expect([did, h._wvWaits || 0]).to.deep.equal([on ? [[2], [2]] : [], 0]);
        }
        h._wvFiltered = true; h._wvFilterView = null; h._wvOver = null;
        wvHeldBack(t)(true);
        expect(did, "nothing chosen, nothing known by item: nothing is selected").to.deep.equal(["cleared"]);
        sel.selected = new Set(); did.length = 0;
        wvHeldBack(t)(true);
        expect(did, "nothing was").to.deep.equal([]);
    });
    it("two searches, one asked while the first is looked up, and a number kept over the second one's rows: the last choice is selected at the end, or nothing", () => {
        const two = { treeViewID: 2 }, three = { treeViewID: 3 }, high = { treeViewID: 12, parentItemID: 1 };
        // [when the second row is clicked, what it shows, the second search's rows, what is selected at the end]
        const kinds: [string, { treeViewID: number }, unknown[], number[]][] = [
            ["before the second search", two, [two, paper, note], [2]], ["before the second search", two, [paper, note, three], []],
            ["after it", two, [two, paper, note], [2]], ["after it", two, [paper, note, three], []],
            ["never", two, [two, paper, note], [11]], ["never", two, [three, two, paper], []], ["never", two, [three, note, paper], [11]],
            ["before the second search", high, [paper, three, note], []], ["after it", high, [paper, three, note], []],   // its paper is there, and is not selected
        ];
        for (const [when, item, rows, want] of kinds) {
            const h = listOf([1, 2]), sel = { selected: new Set([0]), focused: 0, pivot: 0 };
            (h._rows[2] as { ref: unknown }).ref = item;
            const row = drawn(h)[1] as object, id = (o: unknown) => (o as { treeViewID: number }).treeViewID;
            const put = (o: { treeViewID: number | string; parentItemID?: number | false }) => { const i = h._rows.findIndex((x) => id(x.ref) === o.treeViewID); return i >= 0 ? i : h._rows.findIndex((x) => id(x.ref) === o.parentItemID); };
            const t = { rowProvider: h, selection: { clearSelection: () => { sel.selected = new Set(); } }, _restoreSelection: (was: { treeViewID: number | string; parentItemID?: number | false }[]) => { sel.selected = new Set(was.map(put).filter((i) => i >= 0)); } };
            const click = () => { wvHandSeen(h, hand("mousedown", row)); sel.selected = new Set([1]); sel.focused = 1; wvChose(h); };
            const tree = h.itemTree = { selection: sel, _cachedSelection: [note] as { treeViewID: number | string; parentItemID?: number | false }[] }; h._wvFiltered = true;
            const first = wvHeldBack(t);
            h._wvFilterView = null; sel.selected = new Set([1]);   // the same item, its number in the whole list
            if (when.startsWith("before")) click();
            const second = wvHeldBack(t);
            if (when.startsWith("after")) click();
            t._restoreSelection(tree._cachedSelection);   // Zotero's, once the first search's rows are made
            h._wvHeld = [...sel.selected].map((i) => h._rows[i]?.ref as { treeViewID: number });   // the second one's are asked for
            first(false);
            const more = wvHeldBack(t);   // and the filter asks for them once more
            h._rows = rows.map((ref) => ({ ref }));
            h._wvHeld = null;
            second(false);
            more(true);
            expect([...sel.selected].map((i) => id(h._rows[i]?.ref)), when + ", " + JSON.stringify(rows)).to.deep.equal(want);
            expect([h._wvWaits, (h._wvOver || []).length], when).to.deep.equal([0, 1]);
        }
    });
    it("rows made anew: a choice since then takes the place of what was held, also for the next change; one of before does not", () => {
        const h = listOf([1, 2]);
        wvChose(h, [paper]);
        const held = wvHold(h, () => null), last = wvLastChoice(h);
        expect([held, h._wvHeld]).to.deep.equal([[note], [note]]);
        expect(wvLastChoice(h)()).to.equal(null);
        wvChose(h, [{ treeViewID: 2 }]);
        expect(h._wvHeld).to.deep.equal([{ treeViewID: 2 }]);
        const later = wvLastChoice(h);   // a second change comes: what is held says it
        expect([later(), last()]).to.deep.equal([null, [{ treeViewID: 2 }]]);
        expect([wvChose(null), wvChose(h), h._wvChoice?.n]).to.deep.equal([0, 0, 2]);
    });
    it("an item asked to be selected that the filter hides: the row of before does not stay", () => {
        const did: unknown[] = [], h = listOf([1, 2]), t = { rowProvider: h, selection: { clearSelection: () => { did.push("cleared"); } }, _restoreSelection: (was: { treeViewID: number | string }[]) => { did.push(was.map((o) => o.treeViewID)); } };
        const end = (items: { treeViewID: number }[], later = false) => { did.length = 0; const n = wvChose(h, items); if (later) wvChose(h, []); wvChoiceKept(t, n); return did.slice(); };
        expect([end([{ treeViewID: 12 }]), end([]), end([note]), end([note, { treeViewID: 12 }]), end([{ treeViewID: 12 }], true)]).to.deep.equal([[[12]], ["cleared"], [], [], []]);
        // Zotero's own call at the end of a change: a click since the change began stands, one of before does not.
        const own = (clicked: boolean, begins: boolean) => {
            h._wvHand = { eventPhase: 2, type: "mouseup", target: null }; h._wvWaits = 1;
            if (clicked) wvChose(h);
            h._wvHand = null;
            if (begins) void wvNotifyWork(h, "add", "item", async () => {});
            did.length = 0; wvChoiceKept(t, wvChose(h, [{ treeViewID: 12 }], true));
            return [did.slice(), h._wvChoice?.items.map((o) => o.treeViewID)];
        };
        expect([own(true, false), own(false, true), own(true, true)]).to.deep.equal([[[], [11]], [[[12]], [12]], [[[12]], [12]]]);
        h._wvHeld = [note];
        expect(own(true, true)).to.deep.equal([[], [11]]);   // another change came before the end of the first
        h._wvHeld = null;
        delete h._wvFilterView;
        expect(end([{ treeViewID: 12 }])).to.deep.equal([]);
        expect(wvKeptOf([1, 2, 3], (id) => { if (id === 3) throw new Error("not loaded"); return id === 1 && paper; })).to.deep.equal([paper, { treeViewID: 2 }, { treeViewID: 3 }]);
        expect(wvKeptOf(null, () => false)).to.deep.equal([]);
    });
    it("selectItems: an empty list is no choice; a row clicked before it is done stays; else the item asked is selected, or nothing", () => {
        const did: unknown[] = [], h = listOf([1, 2]);
        const t = { rowProvider: h, selection: { clearSelection: () => { did.push("cleared"); } }, _restoreSelection: (was: { treeViewID: number | string }[]) => { did.push(was.map((o) => o.treeViewID)); } };
        const ask = (ids: number[] | null, click = false) => {
            did.length = 0; h._wvHeld = [note]; h._wvChoice = null;
            const done = wvAsked(t, ids, (id) => ({ treeViewID: id }), false);
            if (click) { wvHandSeen(h, { eventPhase: 2, type: "mouseup", target: null }); wvChose(h); }
            done();
            return [did.slice(), h._wvHeld.map((o) => o.treeViewID), h._wvWaits || 0];
        };
        expect([ask([]), ask(null), ask([12]), ask([12], true)]).to.deep.equal([[[], [11], 0], [[], [11], 0], [[[12]], [12], 0], [[], [11], 0]]);
        wvAsked({ ...t, rowProvider: null }, [12], () => false, false)();
        expect(did).to.deep.equal([]);
    });
    it("what is above a highlight: its file and its paper", () => {
        const above = wvHeldAbove([{ treeViewID: 111, parentItemID: 11 }, paper], (id) => (id === 11 ? note : paper));
        expect([...above].sort()).to.deep.equal([1, 11]);
    });
    it("the search given once more: the same items are selected again, when others are; none when none was; another question: nothing is touched; what was chosen meanwhile stays", () => {
        const did: unknown[] = [], h = listOf([1, 2]), t = { rowProvider: h, selection: { clearSelection: () => { did.push("cleared"); } }, _restoreSelection: (was: { treeViewID: number | string }[]) => { did.push(was.map((o) => o.treeViewID)); } };
        const asked = (same = true, does = () => {}) => { (h._wvFilterView as { keep: number[] }).keep = [1, 2]; const back = wvHeldBack(t); (h._wvFilterView as { keep: number[] }).keep = [0, 1, 2]; does(); did.length = 0; back(same); return [did.slice(), h._wvWaits]; };
        const back = wvHeldBack(t);
        back(true);
        expect(did).to.deep.equal([]);
        expect(asked()).to.deep.equal([[[11]], 0]);
        expect(asked(false)).to.deep.equal([[], 0]);
        for (const type of ["mousedown", "mouseup", "contextmenu", "keydown"]) {
            expect(asked(true, () => { wvHandSeen(h, { type, target: null, eventPhase: 2 }); wvChose(h); }), type).to.deep.equal([[], 0]);   // the row of now is the one chosen
            expect(asked(true, () => { wvHandSeen(h, { type, target: null, eventPhase: 0 }); wvChose(h); }), type).to.deep.equal([[[11]], 0]);   // handled before: Zotero's own
            expect(asked(true, () => { wvHandSeen(h, { type, target: null, eventPhase: 2 }); }), type).to.deep.equal([[[11]], 0]);   // a click beside the rows chooses nothing
        }
        for (const same of [true, false]) expect(asked(same, () => { wvChose(h, [{ treeViewID: 2 }]); })).to.deep.equal([[[2]], 0]);
        expect(asked(true, () => { wvChose(h, [paper]); wvChose(h, [{ treeViewID: 12, parentItemID: 1 }]); })).to.deep.equal([[[12]], 0]);   // a new note, shown or not
        expect(asked(true, () => { wvChose(h, [{ treeViewID: 99 }]); })).to.deep.equal([[[99]], 0]);   // gone, or not in this list: Zotero's restore finds nothing
        expect(asked(true, () => { wvChose(h, []); })).to.deep.equal([["cleared"], 0]);
        h._wvHeld = [];
        expect(asked()).to.deep.equal([["cleared"], 0]);
    });
    // ---- one paper edited, hundreds open
    const openList = () => {
        const row = (id: number, level: number, isOpen = false) => ({ id, level, isOpen, ref: { id, treeViewID: id } });
        const rows = [row(3, 0, true), row(31, 1, true), row(311, 2), row(1, 0), row(2, 0, true), row(21, 1), row(4, 0, true), row(41, 1)];
        const h = { _rows: rows, _wvFilterView: { keep: [0, 1, 2, 4, 5], keepRowsLen: 8, rows }, maps: 0, refreshRowMap() { h.maps++; },
            itemTree: { selection: { selected: new Set([2, 4]), focused: 2, pivot: 2 } } } as WvViewHost & { maps: number };
        return { h, rows, said: () => rows.map((r) => r.id + (r.isOpen ? "+" : "")).join(" ") };
    };
    it("one paper sorted: the others come to the sort closed and get their own rows back, the edited one is left as it is; what is shown and selected follows", () => {
        const { h, rows, said } = openList(), files = [rows[1], rows[2], rows[5]];
        let seen = "";
        wvRowWork(h, () => { seen = said(); rows.sort((a, b) => Number(String(a.id)[0]) - Number(String(b.id)[0])); }, [4]);
        expect(seen).to.equal("3 1 2 4+ 41");
        expect(said()).to.equal("1 2+ 21 3+ 31+ 311 4+ 41");
        expect([rows[4], rows[5], rows[2]]).to.deep.equal(files);
        const v = h._wvFilterView as { keep: number[]; rows: unknown };
        expect([v.keep, v.rows === h._rows, h.maps]).to.deep.equal([[1, 2, 3, 4, 5], true, 2]);
        expect([...(h.itemTree?.selection?.selected || [])].sort()).to.deep.equal([1, 4]);   // the highlight 311, the file 21
    });
    it("left to Zotero: several items, none named, a file, a list of several collections; and a sort that fails loses no row", () => {
        const seen = (ids: unknown, all = false) => { const { h, said } = openList(); if (all) h.collectionTreeRows = [{ isSearchMode: () => false }, { isSearchMode: () => false }]; let s = ""; wvRowWork(h, () => { s = said(); }, ids); return s; };
        const as = openList().said();
        expect([seen([3, 4]), seen(undefined), seen([41]), seen([4], true)]).to.deep.equal([as, as, as, as]);
        const { h, said } = openList();
        expect(() => wvRowWork(h, () => { throw new Error("invented"); }, [4])).to.throw("invented");
        expect(said()).to.equal(as);
    });
});
