// The rule of what a change of session keeps (src/lib/session-keep.ts): with no session current, what
// is open becomes a session of its own, unless a session already has the same; none is written over.
import { expect } from "chai";
import { wvKeepGroupsKnown, wvKeepId, wvKeepNothing, wvKeepSame, type WvKeepGroup } from "../../src/lib/session-keep";
import { WV_SESSION_AUTO_ID, type WvSessionWindowRecord } from "../../src/lib/session-move";

const tab = (itemKey: string, more?: object) => ({ type: "reader", libraryID: 1, itemKey, ...more });
const win = (keys: string[], more?: object): WvSessionWindowRecord => ({ kind: "main", tabs: keys.map((k) => tab(k)), ...more });
const group = (id: string, keys: string[], more?: object): WvKeepGroup => ({ id, name: id, color: "blue", saved: true, members: keys.map((itemKey) => ({ libraryID: 1, itemKey })), ...more });

describe("session-keep: what a change of session keeps", () => {
    describe("tab groups in a session's record", () => {
        const s = [{ id: "a", tabGroups: [group("g1", ["A", "B"])] }, { id: "b", windows: [] }];
        it("known with the documents it has, or fewer", () => {
            expect(wvKeepGroupsKnown([group("g1", ["A", "B"])], s)).to.equal(true);
            expect(wvKeepGroupsKnown([group("g1", ["B"])], s)).to.equal(true);
            expect(wvKeepGroupsKnown([], s)).to.equal(true);
        });
        it("not known: another group, or a document more", () => {
            expect(wvKeepGroupsKnown([group("g2", ["A"])], s)).to.equal(false);
            expect(wvKeepGroupsKnown([group("g1", ["A", "B", "C"])], s)).to.equal(false);
            expect(wvKeepGroupsKnown([group("g1", ["A"])], [])).to.equal(false);
        });
        it("the same key in another library is another document", () => {
            expect(wvKeepGroupsKnown([{ id: "g1", members: [{ libraryID: 2, itemKey: "A" }] }], s)).to.equal(false);
        });
        it("malformed records are no record, and do not throw", () => {
            expect(wvKeepGroupsKnown([group("g1", ["A"])], [{ id: "x", tabGroups: [null as unknown as WvKeepGroup] }])).to.equal(false);
            expect(wvKeepGroupsKnown([{ id: "g1" }], s)).to.equal(true);
        });
    });

    describe("nothing to keep", () => {
        it("an empty window and no group", () => expect(wvKeepNothing([win([], { collection: "L1", bmPane: {} })], [])).to.equal(true));
        it("a document, a group, or something set on the window is something", () => {
            expect(wvKeepNothing([win(["A"])], [])).to.equal(false);
            expect(wvKeepNothing([win([])], [group("g", ["A"])])).to.equal(false);
            for (const k of ["hiddenColl", "collFunnel", "title"]) expect(wvKeepNothing([win([], { [k]: "x" })], []), k).to.equal(false);
        });
    });

    describe("a session that already has the same", () => {
        const wins = [win(["A", "B"], { title: "Mine" }), win(["C"])], groups = [group("g", ["D"])];
        const same = { id: "s", windows: [win(["C"]), win(["A", "B"], { title: "Mine", geom: { x: 1 } })], tabGroups: [group("g", ["D"], { collapsed: true })] };
        it("found, whatever the order of the windows, their place, and the tab selected", () => {
            expect(wvKeepSame(wins, groups, [{ id: "o" }, same])).to.equal(same);
            expect(wvKeepSame([win([]), ...wins], groups, [same]), "a window with nothing on it").to.equal(same);
        });
        it("another order of tabs, a pin, a group, a name, a document less: not the same", () => {
            const other = (w: WvSessionWindowRecord[], g = groups) => wvKeepSame(w, g, [same]);
            expect(other([win(["B", "A"], { title: "Mine" }), win(["C"])])).to.equal(null);
            expect(other([win(["A", "B"]), win(["C"])])).to.equal(null);
            expect(other([win(["A"], { title: "Mine" }), win(["C"])])).to.equal(null);
            expect(other([{ kind: "main", title: "Mine", tabs: [tab("A", { pinned: true }), tab("B")] }, win(["C"])])).to.equal(null);
            expect(other([{ kind: "main", title: "Mine", tabs: [tab("A", { groupId: "g" }), tab("B")] }, win(["C"])])).to.equal(null);
            expect(other(wins, [])).to.equal(null);
        });
        it("the flat records of the first versions count", () => {
            const old = { id: "old", tabs: [tab("A")] };
            expect(wvKeepSame([win(["A"])], [], [old])).to.equal(old);
        });
    });

    it("the automatic session's id while there is none, then a new one", () => {
        expect(wvKeepId([{ id: "a" }], () => "new")).to.equal(WV_SESSION_AUTO_ID);
        expect(wvKeepId([{ id: "a" }, { id: WV_SESSION_AUTO_ID }], () => "new")).to.equal("new");
    });
});
