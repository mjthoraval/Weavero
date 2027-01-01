// modules/zotero-undo.ts: when each step of Zotero's history was made, and when the reader's arrows are drawn again.
// The history is a stand-in with Zotero 11's five ways to change (xpcom/undoHistory.js); the real one: test/reader-undo-arrow.spec.js.
import { expect } from "chai";
import { wvZoteroUndoSteps, wvZoteroUndoTop, wvZoteroUndoUnwatch, wvZoteroUndoWatch } from "../../src/modules/zotero-undo";

describe("modules/zotero-undo: the time of Zotero's steps, and the arrows that follow them", () => {
    type Step = { action: string; _wvAt?: number; _wvUndoneAt?: number };
    const G = globalThis as unknown as Record<string, unknown>;
    const was = G.Zotero, realNow = Date.now;
    let drawn = 0, clock = 1000, plugin: object;
    const make = () => ({
        _undoStack: [] as Step[], _redoStack: [] as Step[], _pending: null as Step | null, _providers: new Map(),
        registerProvider() {}, unregisterProvider() {}, setProviderSteps() {},
        _onTransactionCommit() { if (this._pending) { this._undoStack.push(this._pending); this._redoStack = []; } this._pending = null; },
        async _apply(dir: "undo" | "redo") {
            const from = dir === "undo" ? this._undoStack : this._redoStack, to = dir === "undo" ? this._redoStack : this._undoStack, step = from.pop();
            await Promise.resolve();
            if (step) to.push(step);
            return !!step;
        },
        clear() { this._undoStack = []; this._redoStack = []; },
    });
    let UH: ReturnType<typeof make>;
    const change = (action: string) => { clock += 10; UH._pending = { action }; UH._onTransactionCommit(); };
    const times = (dir: "undo" | "redo") => wvZoteroUndoSteps(UH, dir).map((s) => [s.step.action, s.at]);
    beforeEach(() => {
        drawn = 0; clock = 1000; Date.now = () => clock;
        UH = make();
        plugin = { _wvUndoAfterChange() { drawn++; } };
        G.Zotero = { UndoHistory: UH, Weavero: { plugin }, Reader: { _readers: [] }, debug() {}, logError(e: unknown) { throw e; } };
    });
    afterEach(() => { wvZoteroUndoUnwatch(); G.Zotero = was; Date.now = realNow; });

    it("a history that has a step as Weavero starts, then emptied by a sync: the arrows are drawn again", () => {
        UH._undoStack.push({ action: "before" });
        wvZoteroUndoWatch("a");
        UH.clear();
        expect(drawn).to.equal(1);
        expect(wvZoteroUndoTop(UH, "undo")).to.equal(null);
    });

    it("a step from before Weavero started has no time; a new one has its own; they are drawn once", () => {
        UH._undoStack.push({ action: "before" });
        wvZoteroUndoWatch("a");
        change("new");
        expect(times("undo")).to.deep.equal([["before", 0], ["new", 1010]]);
        expect(drawn).to.equal(1);
        clock += 10;
        UH._onTransactionCommit();   // a change that is no step
        expect(drawn, "nothing new to draw").to.equal(1);
    });

    it("undone, then done again: the time of the move", async () => {
        wvZoteroUndoWatch("a");
        change("one"); change("two");
        clock = 2000;
        await UH._apply("undo");
        expect([times("undo"), times("redo")]).to.deep.equal([[["one", 1010]], [["two", 2000]]]);
        clock = 3000;
        await UH._apply("redo");
        expect([times("undo"), times("redo")]).to.deep.equal([[["one", 1010], ["two", 3000]], []]);
        await Promise.resolve();
        expect(drawn, "one, two, undone, done again").to.equal(4);
    });

    it("Zotero has its own functions back when Weavero goes; a Zotero whose reader has its own history is left alone", () => {
        const names = ["setProviderSteps", "_onTransactionCommit", "_apply", "clear", "unregisterProvider"] as const, own = names.map((n) => UH[n]);
        wvZoteroUndoWatch("a");
        expect(names.map((n, i) => UH[n] === own[i])).to.deep.equal([false, false, false, false, false]);
        wvZoteroUndoUnwatch();
        expect(names.map((n, i) => UH[n] === own[i])).to.deep.equal([true, true, true, true, true]);
        delete (UH as { registerProvider?: unknown }).registerProvider;   // Zotero 10
        wvZoteroUndoWatch("a");
        expect(names.map((n, i) => UH[n] === own[i])).to.deep.equal([true, true, true, true, true]);
    });
});
