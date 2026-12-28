// Node-tier unit tests for src/lib/session-move.ts: the session list of the
// session menus (Move Tab > Move to Session, Move Window to) and the records a
// tab leaves behind in its target session (plan work/move-tab-to-session-plan-
// 2026-12-06.md; the in-Zotero guard is test/move-tab-to-session.spec.js).
import { expect } from "chai";
import {
    WV_SESSION_AUTO_ID, wvSessionTargets, wvSessionMoveTargets, wvSessionMovableIds,
    wvSessionAppendRecords, wvSessionUndoAppend,
    type WvSessionRecord, type WvSessionTabRecord,
} from "../../src/lib/session-move";

type S = { id: string; name?: string; created?: number };
const byName = (l: S[]) => l.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
const reversed = (l: S[]) => l.slice().reverse();
const SESSIONS: S[] = [
    { id: "b", name: "Beta", created: 1 },
    { id: "act", name: "Active", created: 2 },
    { id: WV_SESSION_AUTO_ID, name: "Last workspace (auto)", created: 0 },
    { id: "a", name: "Alpha", created: 3 },
    { id: "c", created: 4 },
];

describe("lib/session-move -- wvSessionMoveTargets()", () => {
    it("leaves the current session and the auto slot out", () => {
        const ids = wvSessionMoveTargets(SESSIONS, "act", (l) => l).map((s) => s.id);
        expect(ids).to.deep.equal(["b", "a", "c"]);
    });
    it("applies the sort it is given (the List All Tabs sort)", () => {
        expect(wvSessionMoveTargets(SESSIONS, "act", byName).map((s) => s.id)).to.deep.equal(["a", "b", "c"]);
        expect(wvSessionMoveTargets(SESSIONS, "act", reversed).map((s) => s.id)).to.deep.equal(["c", "a", "b"]);
    });
    it("hands the sort the filtered list only", () => {
        let seen: string[] = [];
        wvSessionMoveTargets(SESSIONS, "act", (l) => { seen = l.map((s) => s.id); return l; });
        expect(seen).to.deep.equal(["b", "a", "c"]);
    });
    it("is empty when only the current session (and the auto slot) exist", () => {
        expect(wvSessionMoveTargets([{ id: "act" }, { id: WV_SESSION_AUTO_ID }], "act", (l) => l)).to.deep.equal([]);
        expect(wvSessionMoveTargets([], "act", (l) => l)).to.deep.equal([]);
        expect(wvSessionMoveTargets(null, null, (l) => l)).to.deep.equal([]);
    });
    it("with no active session (an unnamed workspace) every named session is offered", () => {
        expect(wvSessionMoveTargets(SESSIONS, null, (l) => l).map((s) => s.id)).to.deep.equal(["b", "act", "a", "c"]);
    });
    it("drops malformed entries and never changes its input", () => {
        const input: S[] = [{ id: "x" }, null as unknown as S, { id: 3 as unknown as string }, { id: "y" }];
        const copy = input.slice();
        expect(wvSessionMoveTargets(input, null, (l) => l.reverse()).map((s) => s.id)).to.deep.equal(["y", "x"]);
        expect(input).to.deep.equal(copy);
    });
});

describe("lib/session-move -- wvSessionTargets() options (the session-bookmark plan's picker)", () => {
    it("current first, outside the sort; the auto slot last, outside the sort", () => {
        const ids = wvSessionTargets(SESSIONS, "act", reversed, { current: "first", auto: "last" }).map((s) => s.id);
        expect(ids).to.deep.equal(["act", "c", "a", "b", WV_SESSION_AUTO_ID]);
    });
    it("the auto slot as the current session is listed once, first", () => {
        const ids = wvSessionTargets(SESSIONS, WV_SESSION_AUTO_ID, (l) => l, { current: "first", auto: "last" }).map((s) => s.id);
        expect(ids).to.deep.equal([WV_SESSION_AUTO_ID, "b", "act", "a", "c"]);
    });
    it("the defaults are the Move menus' (both omitted)", () => {
        expect(wvSessionTargets(SESSIONS, "act", (l) => l).map((s) => s.id)).to.deep.equal(["b", "a", "c"]);
    });
});

describe("lib/session-move -- wvSessionMovableIds()", () => {
    const TABS = [
        { id: "lib", type: "library", movable: true },
        { id: "r1", type: "reader" },
        { id: "pin", type: "reader", pinned: true },
        { id: "n1", type: "note-unloaded" },
        { id: "ppl", type: "wvpeople" },
        { id: "fixed", type: "reader", movable: false },
        { id: "r2", type: "reader-unloaded" },
        { id: "lib2", type: "library-tab" },
    ];
    it("keeps reader and note tabs, in tab-bar order; pinned, unmovable, People and library tabs stay", () => {
        expect(wvSessionMovableIds(TABS)).to.deep.equal(["r1", "n1", "r2"]);
    });
    it("restricted to the selection, still in tab-bar order", () => {
        expect(wvSessionMovableIds(TABS, ["r2", "pin", "r1", "ppl"])).to.deep.equal(["r1", "r2"]);
    });
    it("nothing movable, nothing", () => {
        expect(wvSessionMovableIds(TABS, ["pin", "lib", "ppl"])).to.deep.equal([]);
        expect(wvSessionMovableIds([])).to.deep.equal([]);
    });
});

describe("lib/session-move -- wvSessionAppendRecords()", () => {
    const rec = (key: string, extra: Partial<WvSessionTabRecord> = {}): WvSessionTabRecord =>
        ({ type: "reader", title: key, libraryID: 1, itemKey: key, location: { pageIndex: 2 }, selected: true, ...extra });

    it("appends to the first window, as its last tabs, unselected, ungrouped, unpinned", () => {
        const sess: WvSessionRecord = { windows: [{ kind: "main", tabs: [rec("OLD", { selected: true })] }, { kind: "reader", tabs: [] }] };
        const res = wvSessionAppendRecords(sess, [rec("A", { groupId: "g1", pinned: true }), rec("B")], { dedupe: true });
        const tabs = sess.windows![0].tabs!;
        expect(tabs.map((t) => t.itemKey)).to.deep.equal(["OLD", "A", "B"]);
        expect(tabs[0].selected).to.equal(true, "the target's own selection is kept");
        expect(tabs.slice(1).map((t) => t.selected)).to.deep.equal([false, false]);
        expect(tabs[1]).to.not.have.property("groupId");
        expect(tabs[1]).to.not.have.property("pinned");
        expect(sess.windows![1].tabs).to.deep.equal([]);
        expect(res.added.length).to.equal(2);
        expect(res.createdWindow).to.equal(false);
    });
    it("copies: the input records are not shared with the target", () => {
        const a = rec("A", { groupId: "g1" });
        const sess: WvSessionRecord = { windows: [{ kind: "main", tabs: [] }] };
        wvSessionAppendRecords(sess, [a], { dedupe: true });
        const stored = sess.windows![0].tabs![0];
        expect(stored).to.not.equal(a);
        expect(stored.location).to.not.equal(a.location);
        expect(a.groupId).to.equal("g1", "the source record is untouched");
        expect(a.selected).to.equal(true);
    });
    it("makes a main window when the session has none", () => {
        for (const sess of [{ windows: [] }, {}] as WvSessionRecord[]) {
            const res = wvSessionAppendRecords(sess, [rec("A")], { dedupe: true });
            expect(sess.windows!.length).to.equal(1);
            expect(sess.windows![0].kind).to.equal("main");
            expect(sess.windows![0].tabs!.map((t) => t.itemKey)).to.deep.equal(["A"]);
            expect(res.createdWindow).to.equal(true);
        }
    });
    it("a first window that is a reader window takes them too", () => {
        const sess: WvSessionRecord = { windows: [{ kind: "reader", tabs: [rec("R")] }] };
        wvSessionAppendRecords(sess, [rec("A")], { dedupe: true });
        expect(sess.windows![0].tabs!.map((t) => t.itemKey)).to.deep.equal(["R", "A"]);
    });
    it("no second copy: a document the session already holds anywhere is skipped (MJT Q1)", () => {
        const sess: WvSessionRecord = { windows: [{ kind: "main", tabs: [rec("A")] }, { kind: "reader", tabs: [rec("B", { libraryID: 2 })] }] };
        const res = wvSessionAppendRecords(sess, [rec("A"), rec("B", { libraryID: 2 }), rec("B"), rec("C"), rec("C")], { dedupe: true });
        expect(res.added.map((t) => t.libraryID + ":" + t.itemKey)).to.deep.equal(["1:B", "1:C"]);
        expect(res.skipped.map((t) => t.libraryID + ":" + t.itemKey)).to.deep.equal(["1:A", "2:B", "1:C"]);
        expect(sess.windows![0].tabs!.map((t) => t.itemKey)).to.deep.equal(["A", "B", "C"]);
    });
    it("without dedupe every record is added", () => {
        const sess: WvSessionRecord = { windows: [{ kind: "main", tabs: [rec("A")] }] };
        const res = wvSessionAppendRecords(sess, [rec("A")], { dedupe: false });
        expect(res.added.length).to.equal(1);
        expect(sess.windows![0].tabs!.length).to.equal(2);
    });
    it("without dedupe the same document twice in one move is added twice", () => {
        const res = wvSessionAppendRecords({ windows: [] }, [rec("A"), rec("A")], { dedupe: false });
        expect([res.added.length, res.skipped.length]).to.deep.equal([2, 0]);
    });
});

describe("lib/session-move -- wvSessionUndoAppend()", () => {
    const rec = (key: string): WvSessionTabRecord => ({ type: "reader", libraryID: 1, itemKey: key, selected: false });
    it("takes back exactly what was appended (a refused write)", () => {
        const sess: WvSessionRecord = { windows: [{ kind: "main", tabs: [rec("OLD")] }] };
        const before = JSON.stringify(sess);
        const res = wvSessionAppendRecords(sess, [rec("A"), rec("B")], { dedupe: true });
        wvSessionUndoAppend(sess, res);
        expect(JSON.stringify(sess)).to.equal(before);
    });
    it("removes the window it made", () => {
        const sess: WvSessionRecord = { windows: [] };
        const res = wvSessionAppendRecords(sess, [rec("A")], { dedupe: true });
        wvSessionUndoAppend(sess, res);
        expect(sess.windows).to.deep.equal([]);
    });
    it("leaves a record of the same document added meanwhile by someone else", () => {
        const sess: WvSessionRecord = { windows: [{ kind: "main", tabs: [] }] };
        const res = wvSessionAppendRecords(sess, [rec("A")], { dedupe: true });
        sess.windows![0].tabs!.push(rec("A"));
        wvSessionUndoAppend(sess, res);
        expect(sess.windows![0].tabs!.map((t) => t.itemKey)).to.deep.equal(["A"]);
    });
    it("the window it made is not there any more: no other window goes in its place", () => {
        const sess: WvSessionRecord = { windows: [] };
        const res = wvSessionAppendRecords(sess, [rec("A")], { dedupe: true });
        sess.windows = [{ kind: "main", tabs: [rec("OTHER")] }];
        wvSessionUndoAppend(sess, res);
        expect(sess.windows.map((w) => w.tabs!.map((t) => t.itemKey))).to.deep.equal([["OTHER"]]);
    });
});
