import { assert } from "chai";
import { wvClosedBack, wvClosedForget, wvMainPartFrom, wvStoreEntryItems, type WvClosedNote } from "../../src/lib/closed-windows";
import type { WvWindowStoreEntry } from "../../src/lib/windows";

const lib = { data: {} }, doc = (itemID: number) => ({ data: { itemID } });
const main = (kind: string, ...ids: number[]): WvWindowStoreEntry => ({ kind, tabs: [lib, ...ids.map(doc)] });
const reader = (...ids: number[]): WvWindowStoreEntry => ({ kind: "reader", nativeItemID: ids[0], extras: ids.slice(1).map((itemID) => ({ itemID })) });
const note = (entry: WvWindowStoreEntry, t: number): WvClosedNote => ({ t, entry });
const docs = (l: WvClosedNote[]) => l.map((n) => wvStoreEntryItems(n.entry).join());

describe("closed windows, what a quit takes back (lib/closed-windows.ts)", () => {
    it("a main window closed comes back only when none is open at the quit", () => {
        const notes = [note(main("main-dev", 1, 2), 95000)];
        assert.deepEqual(docs(wvClosedBack(notes, 100000, [main("main-anchor", 3)], true)), []);
        assert.deepEqual(docs(wvClosedBack(notes, 100000, [], false)), ["1,2"]);
    });
    it("one that shares a document with another is not lost", () => {
        const notes = [note(main("main-dev", 1, 2), 95000), note(main("main-dev", 2), 97000)];
        assert.deepEqual(docs(wvClosedBack(notes, 100000, [reader(2)], false)), ["1,2", "2"]);
    });
    it("a reader window comes back within 20 s, unless an open window has one of its documents", () => {
        const notes = [note(reader(1), 79999), note(reader(2), 80000), note(reader(3, 4), 99000)];
        assert.deepEqual(docs(wvClosedBack(notes, 100000, [main("main-anchor", 4)], true)), ["2"]);
    });
    it("one whose document was in the main window too as it closed comes back, not one opened there since", () => {
        const n = (had: number[], ...ids: number[]) => ({ ...note(reader(...ids), 99000), had });
        const last = [main("main-anchor", 3)];
        assert.deepEqual(docs(wvClosedBack([n([3], 3, 4, 5), n([3], 3), n([], 3, 6)], 100000, last, false)), ["3,4,5", "3"]);
        assert.deepEqual(docs(wvClosedBack([n([3], 3, 4)], 100000, last, true)), [], "a main window open at the quit: as before");
    });
    it("the main window's part: the note's, tabs or none, over the document's", () => {
        const d = { windows: [reader(9)], anchorTitle: "x", anchorSpan: 1, focused: null };
        wvMainPartFrom(d, { windows: [main("main-anchor", 1), main("main-dev", 2)], anchorTitle: "y", anchorHidden: { a: 1 }, focused: { kind: "reader" } });
        assert.deepEqual(d, { windows: [main("main-anchor", 1), reader(9)], anchorTitle: "y", anchorHidden: { a: 1 }, focused: null } as unknown as typeof d);
        const e = { windows: [] as WvWindowStoreEntry[] };
        wvMainPartFrom(e, { windows: [] });
        assert.deepEqual(e.windows, []);
    });
    it("a window opened again: its last note goes, the others stay", () => {
        const notes = [note(main("main-dev", 2, 1), 1), note(main("main-dev", 1, 2), 2), note(main("main-dev", 1), 3)];
        assert.deepEqual(wvClosedForget(notes, [1, 2]).map((n) => n.t), [1, 3]);
        assert.deepEqual(wvClosedForget(notes, [7]).length, 3);
    });
});
