// Whose selection is it: Zotero's own, while it updates its list, or one that is asked for? (src/modules/filter-own-select.ts;
// in Zotero: test/filter-removed-selected.spec.js)
import { assert } from "chai";
import { wvOwnSelect, wvOwnSelectUnwatch, wvOwnSelectWatch } from "../../src/modules/filter-own-select";

type Call = { ids: unknown; own: boolean };
/** A list as Zotero's: its update selects what it is given, after a wait or at once. `during` runs in the update, before that. */
function list(during?: (v: { selectItems(ids: unknown): void }) => void, wait = false) {
    const calls: Call[] = [];
    const view = {
        selectItems(ids: unknown) { calls.push({ ids, own: wvOwnSelect(view, ids) }); },
        async handleRowModelUpdate(_rows: unknown, o: { selection?: unknown; selectInActiveWindow?: boolean; restoreSelection?: boolean } = {}) {
            if (during) during(view);
            if (wait) await Promise.resolve();
            if (Array.isArray(o.selection)) view.selectItems(o.selection);
            else if (o.selection) view.selectItems([o.selection]);
            return true;
        },
    };
    wvOwnSelectWatch(view, "unit");
    return { view, calls };
}
const WENT = { selection: 7, selectInActiveWindow: false, restoreSelection: false };

describe("filter-own-select — Zotero's own selection of a list update", () => {
    for (const wait of [false, true]) it("a paper went, the one below is selected" + (wait ? ", after a wait" : ""), async () => {
        const { view, calls } = list(undefined, wait);
        assert.isTrue(await view.handleRowModelUpdate(true, WENT), "the update's answer goes through");
        assert.deepEqual(calls, [{ ids: [7], own: true }]);
    });

    it("the selected paper changed (Zotero gives a list of one), and a set of duplicates", async () => {
        const { view, calls } = list();
        await view.handleRowModelUpdate(true, Object.assign({}, WENT, { selection: [7], selectInActiveWindow: true, restoreSelection: true }));
        await view.handleRowModelUpdate(true, Object.assign({}, WENT, { selection: [7, 8] }));
        assert.deepEqual(calls.map((c) => c.own), [true, true]);
    });

    it("a paper just added is the user's", async () => {
        const { view, calls } = list();
        await view.handleRowModelUpdate(true, { selection: 7, selectInActiveWindow: true, restoreSelection: false });
        assert.deepEqual(calls, [{ ids: [7], own: false }]);
    });

    it("another paper asked for in the middle of an update is asked for", async () => {
        const { view, calls } = list((v) => v.selectItems([9]), true);
        await view.handleRowModelUpdate(true, WENT);
        assert.deepEqual(calls, [{ ids: [9], own: false }, { ids: [7], own: true }]);
    });

    it("the same paper asked for after Zotero's own selection, in the update or later, is asked for", async () => {
        const { view, calls } = list();
        const update = view.handleRowModelUpdate(true, WENT);
        view.selectItems([7]);
        await update;
        view.selectItems([7]);
        assert.deepEqual(calls.map((c) => c.own), [true, false, false]);
    });

    it("an update that selects nothing in the end, or fails, leaves no mark", async () => {
        const seen: boolean[] = [];
        const view = { handleRowModelUpdate: async (_r: unknown, _o: unknown) => false };
        wvOwnSelectWatch(view, "unit");
        await view.handleRowModelUpdate(true, WENT); await Promise.resolve();
        seen.push(wvOwnSelect(view, [7]));
        const bad = { handleRowModelUpdate: (_r: unknown, _o: unknown): Promise<boolean> => { throw new Error("no"); } };
        wvOwnSelectWatch(bad, "unit");
        assert.throws(() => bad.handleRowModelUpdate(true, WENT), "no");
        seen.push(wvOwnSelect(bad, [7]));
        assert.deepEqual(seen, [false, false]);
    });

    // A search is looked up: the filter's numbers are off, or of the rows of before.
    describe("with the filter's numbers off", () => {
        const filtered = (on: boolean, rp: object = {}) => {
            const { view, calls } = list(), rows = [{ id: 7 }, { id: 8 }], cleared: string[] = [];
            const host = Object.assign({ _rows: rows, _wvFiltered: true, _wvFilterView: on ? { keep: [0], keepRowsLen: 2, rows } : null }, rp);
            Object.assign(view, { rowProvider: host, selection: { clearSelection() { cleared.push("cleared"); } } });
            return { view, calls, cleared, chosen: () => (host as { _wvChoice?: { items: unknown[] } })._wvChoice?.items };
        };
        for (const selection of [7, [7, 8]]) it("the next one" + (Array.isArray(selection) ? "s of a merge are" : " is") + " not selected, nor the old number kept", async () => {
            const { view, calls, cleared, chosen } = filtered(false), o = Object.assign({}, WENT, { selection });
            assert.isTrue(await view.handleRowModelUpdate(true, o), "the update's answer goes through");
            assert.deepEqual([calls, cleared], [[], ["cleared"]]);
            assert.deepEqual(chosen(), [], "nothing is the choice");
            assert.deepEqual(o.selection, selection, "what Zotero gave is not touched");
        });
        it("a row clicked since the change began stays the choice", async () => {
            const clicked = { treeViewID: 9 }, { view, calls, chosen } = filtered(false, { _wvFrom: 1, _wvChoice: { n: 2, items: [clicked], hand: true } });
            await view.handleRowModelUpdate(true, WENT);
            assert.deepEqual([calls, chosen()], [[], [clicked]]);
        });
        it("rows made anew since: the same", async () => {
            const { view, calls, cleared } = filtered(true, { _rows: [{ id: 7 }, { id: 8 }] });
            await view.handleRowModelUpdate(true, WENT);
            assert.deepEqual([calls, cleared], [[], ["cleared"]]);
        });
        it("numbers that hold, or no filter: selected as before", async () => {
            for (const { view, calls, cleared } of [filtered(true), filtered(false, { _wvFiltered: false })]) {
                await view.handleRowModelUpdate(true, WENT);
                assert.deepEqual([calls, cleared], [[{ ids: [7], own: true }], []]);
            }
        });
        it("the selected paper changed, or one was added: as before", async () => {
            const { view, calls, cleared } = filtered(false);
            await view.handleRowModelUpdate(true, { selection: [7], selectInActiveWindow: true, restoreSelection: true });
            await view.handleRowModelUpdate(true, { selection: 8, selectInActiveWindow: true, restoreSelection: false });
            assert.deepEqual([calls, cleared], [[{ ids: [7], own: true }, { ids: [8], own: false }], []]);
        });
    });

    it("given back: Zotero's function is the list's again", async () => {
        const { view, calls } = list();
        wvOwnSelectUnwatch(view);
        await view.handleRowModelUpdate(true, WENT);
        assert.deepEqual(calls, [{ ids: [7], own: false }]);
    });
});
