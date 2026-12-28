// Node-tier unit tests for src/lib/recently-closed.ts -- plain Node, no Zotero.
// Recently Closed (MJT 2026-12-13 11:49, "C + B", following Zotero PR #5188):
// the list kept on disk, capped at 25 as the PR, newest first, labels cut at 50
// characters as the PR, the windows closed in the run before this one.
import { expect } from "chai";
import {
    WV_RC_CAP, WvRcEntry, wvRcNormalize, wvRcStartRun, wvRcAdd, wvRcRemove, wvRcNewestFirst,
    wvRcClosedBeforeQuit, wvRcCut, wvRcEntryLabel, wvRcWhen, wvRcTabsOfPaneTabs, wvRcTabsOfZState,
    wvRcZStateHasTabs, wvRcIsWindow, wvRcNewer, wvRcNewId,
} from "../../src/lib/recently-closed";

function entry(id: string, closedAt: number, over?: Partial<WvRcEntry>): WvRcEntry {
    return Object.assign({ id, kind: "main", closedAt, run: 1, name: "", tabs: [], zState: { tabs: [] } } as WvRcEntry, over || {});
}

describe("lib/recently-closed -- the store's document", () => {
    it("a missing or damaged store reads as an empty list, run 0", () => {
        expect(wvRcNormalize(null)).to.deep.equal({ version: 1, run: 0, entries: [] });
        expect(wvRcNormalize("x")).to.deep.equal({ version: 1, run: 0, entries: [] });
        expect(wvRcNormalize({ run: "a", entries: "b" })).to.deep.equal({ version: 1, run: 0, entries: [] });
    });
    it("a newer Weavero's file is told from this one's and from a damaged one", () => {
        expect([{ version: 2, entries: [] }, { version: 1, entries: [] }, { entries: [] }, { version: "2" }, null, "x"].map(wvRcNewer))
            .to.deep.equal([true, false, false, false, false, false]);
    });
    it("damaged entries are dropped one by one, the others kept", () => {
        const doc = wvRcNormalize({ run: 3, entries: [
            entry("a", 10),
            { id: "b", kind: "tab", closedAt: 11, zState: {} },        // unknown kind
            { id: "", kind: "main", closedAt: 12, zState: {} },         // no id
            { id: "c", kind: "reader", closedAt: 13 },                   // nothing to reopen it with
            entry("d", 14, { kind: "group", stack: { kind: "group" }, zState: undefined }),
            entry("a", 15),                                              // a duplicate id
        ] });
        expect(doc.run).to.equal(3);
        expect(doc.entries.map((e) => e.id)).to.deep.equal(["a", "d"]);
    });
    it("a tab without a usable item id is dropped from the entry", () => {
        const doc = wvRcNormalize({ entries: [entry("a", 1, { tabs: [{ itemID: 5, title: "T", isNote: false }, { itemID: "x" }, { itemID: -1 }] as never })] });
        expect(doc.entries[0].tabs).to.deep.equal([{ itemID: 5, title: "T", isNote: false }]);
    });
    it("read back oldest first and capped at 25 (Zotero PR #5188)", () => {
        const raw = { entries: [] as WvRcEntry[] };
        for (let i = 30; i > 0; i--) raw.entries.push(entry("e" + i, i));
        const doc = wvRcNormalize(raw);
        expect(doc.entries.length).to.equal(WV_RC_CAP);
        expect(doc.entries[0].id).to.equal("e6");
        expect(doc.entries[WV_RC_CAP - 1].id).to.equal("e30");
    });
    it("a window's splits are read back with it", () => {
        const splits = [{ l: "a", r: "b" }];
        const doc = wvRcNormalize({ entries: [entry("a", 1, { splits }), entry("b", 2, { splits: [] }), entry("c", 3, { splits: "x" as never })] });
        expect(doc.entries.map((e) => e.splits)).to.deep.equal([splits, undefined, undefined]);
    });
    it("each start is a new run", () => {
        const doc = wvRcNormalize({ run: 4, entries: [] });
        expect(wvRcStartRun(doc)).to.equal(5);
        expect(wvRcStartRun(wvRcNormalize(null))).to.equal(1);
    });
    it("a null entry or tab is dropped like any damaged one; a note stays a note", () => {
        const doc = wvRcNormalize({ entries: [null, entry("a", 1, { tabs: [null, { itemID: 5, title: "N", isNote: true }] as never })] });
        expect(doc.entries.map((e) => e.id)).to.deep.equal(["a"]);
        expect(doc.entries[0].tabs).to.deep.equal([{ itemID: 5, title: "N", isNote: true }]);
        expect(wvRcTabsOfPaneTabs([null, { type: "reader", title: "P", data: { itemID: 6 } }])).to.deep.equal([{ itemID: 6, title: "P", isNote: false }]);
    });
});

describe("lib/recently-closed -- add, remove, order", () => {
    it("the 26th close pushes the oldest out, and says which", () => {
        const doc = wvRcNormalize(null);
        for (let i = 1; i <= WV_RC_CAP; i++) expect(wvRcAdd(doc, entry("e" + i, i))).to.deep.equal([]);
        const gone = wvRcAdd(doc, entry("new", 100));
        expect(gone.map((e) => e.id)).to.deep.equal(["e1"]);
        expect(doc.entries.length).to.equal(WV_RC_CAP);
        expect(doc.entries[doc.entries.length - 1].id).to.equal("new");
    });
    it("an entry added again replaces itself, as the newest", () => {
        const doc = wvRcNormalize(null);
        wvRcAdd(doc, entry("a", 1));
        wvRcAdd(doc, entry("b", 2));
        wvRcAdd(doc, entry("a", 3));
        expect(doc.entries.map((e) => e.id)).to.deep.equal(["b", "a"]);
    });
    it("a reopened entry leaves the list (Zotero PR #5188)", () => {
        const doc = wvRcNormalize(null);
        wvRcAdd(doc, entry("a", 1));
        wvRcAdd(doc, entry("b", 2));
        expect(wvRcRemove(doc, "a")!.id).to.equal("a");
        expect(wvRcRemove(doc, "a")).to.equal(null);
        expect(doc.entries.map((e) => e.id)).to.deep.equal(["b"]);
    });
    it("shown newest first, the store left as it is", () => {
        const list = [entry("a", 1), entry("c", 3), entry("b", 2)];
        expect(wvRcNewestFirst(list).map((e) => e.id)).to.deep.equal(["c", "b", "a"]);
        expect(list.map((e) => e.id)).to.deep.equal(["a", "c", "b"]);
    });
    it("a new id: the time and a random part", () => {
        expect(wvRcNewId(36, 0.5)).to.equal("rc-10-apsw");
    });
});

describe("lib/recently-closed -- closed before the quit", () => {
    it("the windows of the run before this one, newest first; groups and older runs left out", () => {
        const doc = wvRcNormalize({ run: 5, entries: [
            entry("old", 1, { run: 3 }),
            entry("w1", 2, { run: 4 }),
            entry("g", 3, { run: 4, kind: "group", stack: {}, zState: undefined }),
            entry("w2", 4, { run: 4, kind: "reader", stack: {}, zState: undefined }),
            entry("now", 5, { run: 5 }),
        ] });
        expect(wvRcClosedBeforeQuit(doc).map((e) => e.id)).to.deep.equal(["w2", "w1"]);
    });
    it("the first run has nothing before it", () => {
        const doc = wvRcNormalize({ run: 1, entries: [entry("a", 1, { run: 0 })] });
        expect(wvRcClosedBeforeQuit(doc)).to.deep.equal([]);
    });
    it("windows are main and reader entries; a group is not one", () => {
        expect(wvRcIsWindow(entry("a", 1))).to.equal(true);
        expect(wvRcIsWindow(entry("a", 1, { kind: "reader" }))).to.equal(true);
        expect(wvRcIsWindow(entry("a", 1, { kind: "group" }))).to.equal(false);
    });
});

describe("lib/recently-closed -- labels", () => {
    it("cut at 50 characters, then … (Zotero PR #5188)", () => {
        const s = "x".repeat(60);
        expect(wvRcCut(s)).to.equal("x".repeat(50) + "…");
        expect(wvRcCut("x".repeat(50))).to.equal("x".repeat(50));
        expect(wvRcCut("  a\n b  ")).to.equal("a b");
    });
    it("never splits a character outside the BMP", () => {
        const s = "😀".repeat(51);
        expect(wvRcCut(s)).to.equal("😀".repeat(50) + "…");
    });
    it("the name first, else the first titled document, else the fallback", () => {
        const tabs = [{ itemID: 1, title: "", isNote: false }, { itemID: 2, title: "Second", isNote: false }];
        expect(wvRcEntryLabel(entry("a", 1, { name: "Window 2", tabs }), "Lib")).to.equal("Window 2");
        expect(wvRcEntryLabel(entry("a", 1, { tabs }), "Lib")).to.equal("Second");
        expect(wvRcEntryLabel(entry("a", 1), "My Library")).to.equal("My Library");
    });
    it("today: a time; this year: a date without the year; else with it", () => {
        const now = new Date(2026, 11, 19, 23, 30).getTime();
        const today = wvRcWhen(new Date(2026, 11, 19, 9, 5).getTime(), now, "en-GB");
        expect(today).to.match(/09:05/);
        const thisYear = wvRcWhen(new Date(2026, 2, 4, 9, 5).getTime(), now, "en-GB");
        expect(thisYear).to.match(/4/).and.not.match(/2026/);
        const lastYear = wvRcWhen(new Date(2025, 2, 4, 9, 5).getTime(), now, "en-GB");
        expect(lastYear).to.match(/2025/);
        expect(wvRcWhen(0, now, "en-GB")).to.equal("");
    });
    it("the same day of another month, or of another year, is a date", () => {
        const now = new Date(2026, 11, 19, 23, 30).getTime();
        expect(wvRcWhen(new Date(2026, 2, 19, 9, 5).getTime(), now, "en-GB")).to.match(/Mar/).and.not.match(/09:05/);
        expect(wvRcWhen(new Date(2025, 11, 19, 9, 5).getTime(), now, "en-GB")).to.match(/2025/);
    });
});

describe("lib/recently-closed -- a main window's tabs", () => {
    const tabs = [
        { type: "library", title: "My Library", data: {} },
        { type: "reader", title: "Paper A", data: { itemID: 11 } },
        { type: "reader-unloaded", title: "Paper B", data: { itemID: 12 } },
        { type: "note", title: "A note", data: { itemID: 13 } },
        { type: "reader", title: "broken", data: {} },
    ];
    it("the documents of Zotero_Tabs.getState(), library tabs left out", () => {
        expect(wvRcTabsOfPaneTabs(tabs)).to.deep.equal([
            { itemID: 11, title: "Paper A", isNote: false },
            { itemID: 12, title: "Paper B", isNote: false },
            { itemID: 13, title: "A note", isNote: true },
        ]);
        expect(wvRcTabsOfPaneTabs(null)).to.deep.equal([]);
    });
    it("a Zotero 11 pane state: its tabs, and Zotero's own 'has tabs' test", () => {
        expect(wvRcTabsOfZState({ type: "pane", tabs }).length).to.equal(3);
        expect(wvRcZStateHasTabs({ tabs: [tabs[0]] })).to.equal(true);
        expect(wvRcZStateHasTabs({ tabs: [] })).to.equal(false);
        expect(wvRcZStateHasTabs(null)).to.equal(false);
    });
});
