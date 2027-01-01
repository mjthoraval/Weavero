// The filter's view of Zotero's rows (src/lib/filter-view.ts).
import { expect } from "chai";
import { wvAsked, wvChoiceKept, wvChose, wvHandSeen, wvHeldAbove, wvHeldBack, wvHeldOver, wvHold, wvKeptOf, wvLastChoice, wvNotifyWork, wvOpens, wvPageShort, wvRefreshTold, wvRestoreShown, wvRowDrawn, wvRowWork, wvSelectedIn, wvSelectionAnew, wvViewStale, wvWasShown, wvWheelSeen } from "../../src/lib/filter-view";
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
    it("rows made anew: the numbers are right while Zotero waits before it sorts them, and nothing of ours is left on the list", () => {
        const h = host([1, 2, 3, 4, 5], [0, 2, 4]), t = tree(h, [1]), list = h.itemTree as unknown as { _ensureSortContextReady(): unknown }, ready = () => Promise.resolve();
        list._ensureSortContextReady = ready;
        const put = wvSelectionAnew(h);
        h._rows = [{ id: 9 }, { id: 1 }, { id: 3 }];
        void list._ensureSortContextReady();
        expect([...t.selection.selected]).to.deep.equal([2]);
        put();
        expect([[...t.selection.selected], list._ensureSortContextReady === ready]).to.deep.equal([[2], true]);
        const other = wvSelectionAnew(host([1, 2], [0]));
        other();
        const h2 = host([1, 2, 3], [0, 2]);
        tree(h2, [1]);
        const list2 = h2.itemTree as unknown as { _ensureSortContextReady(): unknown };
        list2._ensureSortContextReady = ready;
        wvSelectionAnew(h2)();
        expect(list2._ensureSortContextReady === ready, "never asked: taken off at the end").to.equal(true);
    });
    it("rows made anew: what is left under another plugin's wrapper moves nothing at a later refresh", () => {
        const h = host([1, 2, 3, 4, 5], [0, 2, 4]), t = tree(h, [1]), list = h.itemTree as unknown as { _ensureSortContextReady: () => unknown };
        list._ensureSortContextReady = () => Promise.resolve();
        const put = wvSelectionAnew(h), ours = list._ensureSortContextReady;
        list._ensureSortContextReady = () => ours();
        h._rows = [{ id: 9 }, { id: 1 }, { id: 3 }];
        put();
        expect([...t.selection.selected]).to.deep.equal([2]);
        h._wvFilterView = { keep: [1, 2], keepRowsLen: 3, rows: h._rows };
        t.selection.selected = new Set([1]);   // the paper 3, by the rows shown
        const later = wvSelectionAnew(h);
        h._rows = [{ id: 3 }, { id: 1 }];
        void list._ensureSortContextReady();   // both are asked, the later one first
        expect([...t.selection.selected]).to.deep.equal([0]);
        void list._ensureSortContextReady();
        later();
        put();
        expect([...t.selection.selected], "once only").to.deep.equal([0]);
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
    /** A list whose rows an edit under a search has made anew: Zotero's promise comes first, then the filter's own work, then the list is told. */
    const edited = (how: "told" | "fails" | "says nothing") => {
        const h = host([1, 2, 3, 4], [0, 2, 3]), t = tree(h, [1]) as { _refreshPromise: Promise<unknown> }, seen: string[] = [];
        const said = () => {};
        Object.assign(h, { runListeners: said, collectionTreeRows: [{ isSearchMode: () => true }] });
        const refresh = wvRefreshTold(async function (this: WvViewHost) {
            let ready = () => {};
            t._refreshPromise = new Promise<void>((go) => { ready = go; });
            await Promise.resolve();
            this._rows = this._rows.slice();
            ready();
            for (let i = 0; i < 5; i++) await Promise.resolve();
            if (how === "fails") throw new Error("made up");
            this._wvFilterView = { keep: [0, 2, 3].filter((i) => i < this._rows.length), keepRowsLen: this._rows.length, rows: this._rows };   // the filter's pass
            seen.push("the filter's pass");
        });
        const edit = async () => {
            await refresh.call(h);
            for (let i = 0; i < 3; i++) await Promise.resolve();
            if (how === "told") { seen.push("the list is told"); (h as unknown as { runListeners(): void }).runListeners(); }
        };
        const erase = () => wvNotifyWork(h, "delete", "item", async () => {
            await t._refreshPromise;
            for (let i = 0; i < 3; i++) await Promise.resolve();
            seen.push("by number: " + (h._wvFilterSelfCall || false));
            h._rows.splice(0, 1);
            (h as unknown as { runListeners(): void }).runListeners();
        });
        return { h, seen, said, edit, erase };
    };
    it("rows made anew for one change, and another one that works by number: it waits for the filter's own pass and until the list is told", async () => {
        const { h, seen, said, edit, erase } = edited("told");
        await Promise.all([edit(), erase()]);
        expect([seen, shown(h), h._wvFilterSelfCall, wvViewStale(h), h._wvRowsHeld, h._wvTelling]).to.deep.equal([["the filter's pass", "the list is told", "by number: true"], [3, 4], false, false, null, null]);
        expect((h as unknown as { runListeners: unknown }).runListeners).to.equal(said);
    });
    it("rows made anew that fail, that nobody tells of, or that others replace: the change after them never waits for ever", async () => {
        const bad = edited("fails");
        const failed = await Promise.all([bad.edit().catch((e: Error) => e.message), bad.erase()]);
        expect([failed[0], bad.seen, bad.h._wvTelling]).to.deep.equal(["made up", ["by number: false"], null]);   // no filter's numbers over those rows: nothing to put aside
        const mute = edited("says nothing"), from = Date.now();
        await Promise.all([mute.edit(), mute.erase()]);
        expect([mute.seen, mute.h._wvTelling, (mute.h as unknown as { runListeners: unknown }).runListeners === mute.said]).to.deep.equal([["the filter's pass", "by number: true"], null, true]);
        expect(Date.now() - from).to.be.within(900, 1900);
        const two = edited("told");
        await Promise.all([two.edit(), two.edit(), two.erase()]);
        expect([two.seen[two.seen.length - 1], two.h._wvTelling, (two.h as unknown as { runListeners: unknown }).runListeners === two.said]).to.deep.equal(["by number: true", null, true]);
    });
    it("Weavero turned off while rows are made anew: the change that waits goes on, and nothing is put on the list afterwards", async () => {
        const { h, seen, said, edit, erase } = edited("says nothing");
        const both = Promise.all([edit(), erase()]);
        await Promise.resolve();
        h._wvTelling!.off(); delete h._wvTelling;
        await both;
        for (let i = 0; i < 10; i++) await Promise.resolve();
        expect([seen.filter((x) => x.startsWith("by number")).length, h._wvTelling, (h as unknown as { runListeners: unknown }).runListeners === said]).to.deep.equal([1, undefined, true]);
    });
    it("two changes at once, the first one sorts before it tells the list: that does not end the second one's work half-way", async () => {
        const h = host([1, 2, 3, 4], [0, 2, 3]), t = tree(h, [1]), seen: string[] = [], tell = () => { (h as unknown as { runListeners(): void }).runListeners(); };
        Object.assign(h, { runListeners() {}, collectionTreeRows: [{ isSearchMode: () => false }] });
        const one = wvNotifyWork(h, "modify", "item", async () => {
            await t._refreshPromise;
            await t._ensureSortContextReady();
            for (let i = 0; i < 4; i++) await Promise.resolve();
            seen.push("one tells"); tell();
        });
        const two = wvNotifyWork(h, "delete", "item", async () => {
            await t._refreshPromise;
            for (let i = 0; i < 6; i++) await Promise.resolve();
            seen.push("two, by number: " + h._wvFilterSelfCall); tell();
        });
        await Promise.all([one, two]);
        expect([seen, h._wvFilterSelfCall, h._wvRowsHeld, h._wvTelling]).to.deep.equal([["one tells", "two, by number: true"], false, null, null]);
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
    it("what is selected in a list behind another: its own note, never the answer of the list in front; nobody can say when the note is of other rows", () => {
        const front = { selection: { count: 1 } }, behind = { selection: { count: 2 } }, win = { ZoteroPane: { itemsView: front } } as unknown as Window;
        const notes = new Map<object, { ids: number[]; selCount: number }>([[front, { ids: [7], selCount: 1 }], [behind, { ids: [3, 4], selCount: 2 }]]);
        const P = { _wvWithFilterWin: <T>(_w: unknown, work: () => T) => work(), _captureSelectedItemIDs: () => [99], _wvSafeSelMap: () => notes };
        expect([wvSelectedIn(P, win, front), wvSelectedIn(P, win, behind)]).to.deep.equal([[99], [3, 4]]);
        behind.selection.count = 1;
        expect(wvSelectedIn(P, win, behind)).to.equal(null);
        notes.delete(behind);
        expect([wvSelectedIn(P, win, behind), wvSelectedIn(P, win, null)]).to.deep.equal([null, [99]]);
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
    it("two changes close together: the end of the first leaves what the second holds, and the search asked again knows it", () => {
        const did: unknown[] = [], two = { treeViewID: 2 }, h = listOf([1, 2]), sel = { selected: new Set([0]), focused: 0, pivot: 0 };
        const t = { rowProvider: h, selection: { clearSelection: () => { did.push("cleared"); } }, _restoreSelection: (was: { treeViewID: number | string }[]) => { did.push(was.map((o) => o.treeViewID)); } };
        h.itemTree = { selection: sel }; h._wvFiltered = true;
        expect(wvHold(h, () => null)).to.deep.equal([note]);
        h._rows = h._rows.slice();   // the first one's rows are there; the second change begins, a row clicked meanwhile
        expect(wvHold(h, () => [two])).to.deep.equal([two]);
        wvHeldOver(h, 1);
        expect(h._wvHeld, "the end of the first").to.deep.equal([two]);
        const back = wvHeldBack(t);
        wvHeldOver(h, 0);
        expect(h._wvHeld, "one that held nothing").to.deep.equal([two]);
        wvHeldOver(h, 2);
        expect(h._wvHeld, "the end of the second").to.equal(null);
        sel.selected = new Set([2]);   // Zotero has put it back, by its number in the whole list
        back(true);
        expect(did, "it stays").to.deep.equal([]);
        // Whoever held fails half-way: its own end still ends it.
        expect(() => wvHold(h, () => { throw new Error("made up"); })).to.throw("made up");
        h._wvHeld = [two]; wvHeldOver(h, 3);
        expect(h._wvHeld).to.equal(null);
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
    it("the number clicked is selected, the focus still elsewhere: the item the row shows all the same", () => {
        const h = listOf([1, 2]), row = drawn(h)[1] as object, sel = { selected: new Set([1]), focused: 0, pivot: 0 };
        h.itemTree = { selection: sel }; h._wvFiltered = true; h._wvWaits = 1; delete h._wvFilterView;
        wvHandSeen(h, hand("mousedown", row));
        wvChose(h);
        expect([[...sel.selected], sel.focused, h._wvChoice?.items.map((o) => o.treeViewID)]).to.deep.equal([[2], 2, [2]]);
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
        // Several rows go in whole, none empties it, and an item asked for, by us or by Zotero, does the same; Zotero never fills an empty one.
        const l = listOf([1, 2]), last = drawn(l)[1] as object, all = l.itemTree = { selection: { selected: new Set([0]), focused: 0, pivot: 0 }, _cachedSelection: [] as { treeViewID: number | string }[] };
        const after = (what: number[] | { treeViewID: number }[], own = false, had: { treeViewID: number }[] = [paper]) => {
            all._cachedSelection = had; l._wvWaits = 1; l._wvChoice = null;
            if (typeof what[0] === "object") wvChose(l, what as { treeViewID: number }[], own);
            else { wvHandSeen(l, hand("mousedown", last)); all.selection.selected = new Set(what as number[]); all.selection.focused = 1; wvChose(l); }
            return all._cachedSelection.map((o) => o.treeViewID);
        };
        l._wvFiltered = true;
        expect([after([0, 1]), after([]), after([{ treeViewID: 12 }]), after([{ treeViewID: 13 }], true), after([{ treeViewID: 13 }], true, [])]).to.deep.equal([[11, 2], [], [12], [13], []]);
    });
    it("a double click: the second press is the first one's, though the row was drawn again for another item, or is another row; a click of its own, what the row shows now", () => {
        const h = listOf([1, 2]), rows = drawn(h), sel = { selected: new Set([0]), focused: 0, pivot: 0 };
        h.itemTree = { selection: sel }; h._wvFiltered = true; delete h._wvFilterView;
        const press = (n: number, detail: number) => { for (const type of ["mousedown", "mouseup"]) { wvHandSeen(h, { ...hand(type, rows[n] as object), detail }); sel.selected = new Set([n]); sel.focused = n; wvChose(h); } return [...sel.selected]; };
        expect(press(1, 1)).to.deep.equal([2]);
        wvRowDrawn({ _rows: [], getRow: () => ({ ref: paper }) }, rows[1] as object, 1);
        expect([press(1, 2), press(1, 3)]).to.deep.equal([[2], [2]]);
        expect([press(0, 2), press(1, 1)]).to.deep.equal([[2], [0]]);
    });
    const turn = { deltaY: 90, ctrlKey: false };
    it("the wheel turned between two quick presses: the second one is a click of its own, on what the row shows now", () => {
        const h = listOf([1, 2]), rows = drawn(h), sel = { selected: new Set([0]), focused: 0, pivot: 0 };
        h.itemTree = { selection: sel }; h._wvFiltered = true; delete h._wvFilterView;
        const press = (n: number, detail: number) => { for (const type of ["mousedown", "mouseup"]) { wvHandSeen(h, { ...hand(type, rows[n] as object), detail }); sel.selected = new Set([n]); sel.focused = n; wvChose(h); } return [...sel.selected]; };
        expect(press(1, 1)).to.deep.equal([2]);
        wvWheelSeen(h, turn); wvWheelSeen(null, turn);
        wvRowDrawn({ _rows: [], getRow: () => ({ ref: paper }) }, rows[1] as object, 1);
        expect([press(1, 2), press(1, 3)]).to.deep.equal([[0], [0]]);
    });
    it("the wheel turned while the button is down: the press stays the one it began as, and a wheel that moves no row ends no double click", () => {
        const after = (wheel: { deltaY: number; ctrlKey: boolean } | null, type: string, detail: number, number = 1) => {
            const h = listOf([1, 2]), row = drawn(h)[1] as { id: string }, sel = { selected: new Set([1]), focused: 1, pivot: 1 };
            h.itemTree = { selection: sel }; h._wvFiltered = true; delete h._wvFilterView;
            wvHandSeen(h, { ...hand("mousedown", row), detail: 1 });
            if (wheel) wvWheelSeen(h, wheel);
            wvRowDrawn({ _rows: [], getRow: () => ({ ref: paper }) }, row, number);
            row.id = "item-tree-main-default-row-" + number;
            wvHandSeen(h, { ...hand(type, row), detail }); sel.selected = new Set([number]); sel.focused = number; wvChose(h);
            return [...sel.selected];
        };
        expect([after(turn, "mouseup", 1), after(null, "mouseup", 1)], "the button up again").to.deep.equal([[2], [2]]);
        expect(after(turn, "mouseup", 1, 0), "up on the same row, of another number after the wheel").to.deep.equal([0]);
        expect([after(turn, "mousedown", 2), after(null, "mousedown", 2)], "a second press").to.deep.equal([[0], [2]]);
        expect([after({ deltaY: 0, ctrlKey: false }, "mousedown", 2), after({ deltaY: 3, ctrlKey: true }, "mousedown", 2)], "sideways, with Ctrl").to.deep.equal([[2], [2]]);
    });
    it("a double click on the same row, which has another number by then: the first one's item", () => {
        const h = listOf([1, 2]), row = drawn(h)[1] as { id: string }, sel = { selected: new Set([0]), focused: 0, pivot: 0 };
        h.itemTree = { selection: sel }; h._wvFiltered = true; delete h._wvFilterView;
        const press = (n: number, detail: number) => { wvHandSeen(h, { ...hand("mousedown", row), detail }); sel.selected = new Set([n]); sel.focused = n; wvChose(h); return [...sel.selected]; };
        expect(press(1, 1)).to.deep.equal([2]);
        row.id = "item-tree-main-default-row-0";
        expect(press(0, 2)).to.deep.equal([2]);
    });
    it("a key with the filter's numbers off: Zotero has them back for the event and for the frame it steps in, goes by the rows on the screen, and they are off again", () => {
        type List = ReturnType<typeof listOf>;
        type Go = { on?: boolean; deaf?: boolean; with?: object; before?: (h: List) => void; between?: (h: List) => void; within?: (h: List) => void };
        const go = (key: string, from: number, how: Go = {}) => {
            const h = listOf([0, 2]), sel = { selected: new Set([from]), focused: from, pivot: from };
            const frames: (() => void)[] = [], tasks: (() => void)[] = [], heard: (() => void)[] = [];
            let times = 0;
            // What filter.ts does: the selection goes back to the whole list's numbers as the filter's are taken off.
            const by = { back: "ArrowLeft", on: () => { times++; h._wvOrigGetRow = true; }, off: () => {
                const v = h._wvFilterView, all = (i: number) => (v as { keep: number[] }).keep[i] as number;
                if (v && !wvViewStale(h)) { sel.selected = new Set(Array.from(sel.selected, all)); sel.focused = all(sel.focused); sel.pivot = all(sel.pivot); }
                delete h._wvFilterView; delete h._wvOrigGetRow;
            } };
            h.itemTree = { selection: sel }; h._wvFiltered = true;
            wvHeldBack({ rowProvider: h, selection: { clearSelection: () => {} }, _restoreSelection: () => {} });   // somebody waits for a choice
            if (!how.on) { wvWasShown(h); by.off(); }
            sel.selected = new Set([from]); sel.focused = sel.pivot = from;
            how.before?.(h);
            const win = { requestAnimationFrame: (f: () => void) => frames.push(f), setTimeout: (f: () => void) => tasks.push(f), addEventListener: (_type: string, f: () => void) => { heard.push(f); }, removeEventListener: (_type: string, f: () => void) => { heard.splice(heard.indexOf(f), 1); } };
            const e = { type: "keydown", key, eventPhase: 1, shiftKey: false, target: { ownerDocument: { defaultView: win } } as unknown as EventTarget, ...how.with };
            wvHandSeen(h, e, by);
            // Zotero's own: where the key leads, at once, by the rows it counts; the step itself, in the next frame.
            const last = (h._wvFilterView && !wvViewStale(h) ? h._wvFilterView.keep.length : h._rows.length) - 1;
            const to = key === "ArrowDown" || key === "b" ? Math.max(Math.min(sel.focused + 1, last), 0) : key === "ArrowUp" ? Math.max(sel.focused - 1, 0) : key === "End" ? Math.max(last, 0) : key === "Home" ? 0 : null;
            if (key === "a") { sel.selected = new Set(Array.from({ length: last + 1 }, (_x, k) => k)); wvChose(h); }
            if (to !== null) frames.push(() => {
                sel.selected = new Set(e.shiftKey ? Array.from({ length: to - sel.pivot + 1 }, (_x, k) => sel.pivot + k) : [to]); sel.focused = to;
                if (!e.shiftKey) sel.pivot = to;
                wvChose(h); wvChose(h);
                how.within?.(h);
            });
            if (!how.deaf) for (const f of heard.slice()) f();
            e.eventPhase = 0;
            for (const f of tasks.splice(0)) f();
            const off = [!h._wvFilterView];
            how.between?.(h);
            for (const f of frames.splice(0)) f();
            off.push(!h._wvFilterView);
            for (const f of tasks.splice(0)) f();
            expect(heard, key + ": nobody listens any more").to.deep.equal([]);
            return [h._wvChoice ? h._wvChoice.items.map((o) => o.treeViewID) : null, [...sel.selected], times, off];
        };
        // The rows are a paper (1), its note (11), which the filter hides, and another paper (2).
        const other = [[2], [2], 2, [true, true]], first = [[1], [0], 2, [true, true]], both = [[1, 2], [0, 2], 2, [true, true]], none = (times: number, from = 0) => [null, [from], times, [true, true]];
        expect([go("ArrowDown", 0), go("End", 0), go("b", 0), go("ArrowDown", 2), go("ArrowDown", 0, { deaf: true })]).to.deep.equal([other, other, other, other, other]);
        expect(go("ArrowUp", 2)).to.deep.equal(first);
        // An empty list: Zotero goes to number 0 all the same, which would be the whole list's first row.
        const empty = (h: List) => { h._rows[0] = h._rows[2] = { id: 9, ref: { treeViewID: 9 } }; if (h._wvWas) h._wvWas = null; h._wvOrigGetRow = true; h._wvFilterView = { keep: [], keepRowsLen: 3, rows: h._rows }; };
        expect([go("Home", 0, { on: true, before: empty }), go("End", 0, { on: true, before: empty }), go("ArrowDown", 0, { on: true, before: empty })]).to.deep.equal([[[], [], 0, [false, false]], [[], [], 0, [false, false]], [[], [], 0, [false, false]]]);
        expect([go("a", 0, { with: { ctrlKey: true } }), go("ArrowDown", 0, { with: { shiftKey: true } })], "several").to.deep.equal([both, both]);
        expect(go("z", 1), "a letter that finds nothing: what was selected stays, be it hidden").to.deep.equal(none(2, 1));
        // A paper is opened or closed by the numbers of now; elsewhere the arrow goes to its paper, or to what is under it.
        const open = (h: List) => { (h._rows[0] as { isOpen?: boolean }).isOpen = true; };
        expect([go("ArrowRight", 0, { before: open }), go("ArrowLeft", 0), go("ArrowLeft", 0, { before: open }), go("ArrowRight", 0)]).to.deep.equal([none(2), none(2), none(0), none(0)]);
        expect([go("Delete", 0), go("+", 0), go("-", 0), go("c", 0, { with: { ctrlKey: true } })], "no step").to.deep.equal([none(0), none(0), none(0), none(0)]);
        // With the numbers on, or no filter, Zotero's own; the step is a choice all the same.
        expect(go("ArrowDown", 0, { on: true })).to.deep.equal([[2], [1], 0, [false, false]]);
        expect(go("ArrowDown", 0, { before: (h) => { h._wvFiltered = false; } })).to.deep.equal([[11], [1], 0, [true, true]]);
        // Between the key and its frame, or in the frame, the list changes: the item the screen showed as the key was pressed, or nothing.
        const anew = (h: List) => { h._rows = [2, 0, 1].map((k) => h._rows[k] as (typeof h._rows)[number]); };
        expect([go("ArrowDown", 0, { between: anew }), go("ArrowDown", 0, { within: anew })], "other rows").to.deep.equal([[[2], [0], 2, [true, true]], [[2], [0], 2, [true, true]]]);
        expect(go("ArrowDown", 0, { between: (h) => { h._wvOrigGetRow = true; h._wvFilterView = { keep: [2, 0], keepRowsLen: 3, rows: h._rows }; } }), "the filter has judged").to.deep.equal([[2], [0], 1, [true, false]]);
        expect(go("ArrowDown", 0, { between: (h) => { h._rows = h._rows.slice(0, 2); } }), "gone").to.deep.equal([[], [], 2, [true, true]]);
    });
    it("Page Down in a list shorter than the window: its last row, asked once; with the numbers off or out of date, and in a long list, Zotero's own", () => {
        const ask = (h: WvViewHost, fits: number, own = false) => {
            const proto = { getLastVisibleRow: () => fits }, list = Object.create(proto) as { getLastVisibleRow(): number };
            if (own) list.getLastVisibleRow = () => fits + 1;
            wvPageShort(h, list);
            return [list.getLastVisibleRow(), list.getLastVisibleRow(), Object.prototype.hasOwnProperty.call(list, "getLastVisibleRow")];
        };
        expect(ask(listOf([0, 2]), 16)).to.deep.equal([1, 16, false]);
        expect(ask(listOf([0, 2]), 16, true), "somebody's own on the list is given back").to.deep.equal([1, 17, true]);
        expect(ask(listOf([0, 1, 2]), 1), "a long list").to.deep.equal([1, 1, false]);
        expect(ask(listOf([]), 16), "an empty one").to.deep.equal([0, 16, false]);
        const off = listOf([0, 2]), old = listOf([0, 2]);
        delete off._wvFilterView; old._rows = old._rows.slice();
        expect([ask(off, 16), ask(old, 16)]).to.deep.equal([[16, 16, false], [16, 16, false]]);
        wvPageShort(listOf([0, 2]), null); wvPageShort(listOf([0, 2]), {});
    });
    it("what the screen shows is kept as the filter's numbers are taken off, unless they are out of date", () => {
        const h = listOf([0, 2]);
        wvWasShown(h);
        expect((h._wvWas?.items as { treeViewID: number }[]).map((o) => o.treeViewID)).to.deep.equal([1, 2]);
        h._rows.pop();
        wvWasShown(h);
        expect(h._wvWas).to.equal(null);
    });
    it("a double click opens the item its row showed as it was pressed; Zotero's own when it is the same, with no filter, by a key, or when nobody knows", () => {
        const h = listOf([1, 2]), row = drawn(h)[1] as object, two = h._rows[2]?.ref;
        h._wvFiltered = true;
        wvHandSeen(h, hand("mousedown", row));
        expect(wvOpens(h, "dblclick", 1), "the numbers hold").to.equal(undefined);
        delete h._wvFilterView;   // number 1 is the note in the whole list
        expect(wvOpens(h, "dblclick", 1)).to.equal(two);
        expect(wvOpens(h, "keydown", 1)).to.equal(undefined);
        h._wvFiltered = false;
        expect(wvOpens(h, "dblclick", 1)).to.equal(undefined);
        h._wvFiltered = true;
        wvHandSeen(h, hand("mousedown", { id: "item-tree-main-default-row-1" }));
        expect(wvOpens(h, "dblclick", 1), "never seen drawn").to.equal(undefined);
        wvRowDrawn({ _rows: [], getRow: () => ({ id: "header" }) }, row, 1);
        wvHandSeen(h, hand("mousedown", row));
        expect(wvOpens(h, "dblclick", 1), "a row of no item").to.equal(null);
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
    it("what Zotero chose by itself while a search is looked up: given back only if all of it is shown; what was selected before, or is asked for, as ever", () => {
        const kept = (...ids: number[]) => ids.map((treeViewID) => ({ treeViewID }));
        // [chosen by Zotero itself?, what, the rows shown in the end (none: the numbers are still off), what is done]; paper 1 was selected before
        for (const [own, ids, keep, want] of [[true, [2, 3], [1, 2], [[2, 3]]], [true, [2, 3], [0, 1], ["cleared"]], [true, [2, 3], null, ["cleared"]], [false, [2, 3], [0, 1], [[2, 3]]], [true, [3], [0, 1], [[3]]],
            [true, [3], null, ["cleared"]], [false, [3], null, [[3]]], [true, [1], null, [[1]]]] as [boolean, number[], number[] | null, unknown[]][]) {
            const did: unknown[] = [], rows = [1, 2, 3].map((id) => ({ id, ref: { treeViewID: id } })), sel = { selected: new Set([0]), focused: 0, pivot: 0 };
            const h = { _rows: rows, _wvFiltered: true, _wvFilterView: null, _wvOver: kept(1), itemTree: { selection: sel } } as unknown as NonNullable<Parameters<typeof wvChose>[0]>;
            const back = wvHeldBack({ rowProvider: h, selection: { clearSelection: () => { did.push("cleared"); } },
                _restoreSelection: (was) => { did.push(was.map((o) => o.treeViewID)); sel.selected = new Set(was.map((o) => rows.findIndex((r) => r.id === o.treeViewID))); } });
            sel.selected = new Set();
            wvChose(h, kept(...ids), own);
            if (keep) h._wvFilterView = { keep, keepRowsLen: 3, rows } as typeof h._wvFilterView;
            back(true);
            expect(did, JSON.stringify([own, ids, keep])).to.deep.equal(want);
        }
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
