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

    // Zotero 11: a window can hold several library tabs; only then, or when one is pinned or has its
    // own Show Tab Name choice, does the window's record list them (sessions.ts _wvTabSessionLibraryFields).
    const lib = (coll: string, more?: object, state?: object) => ({ type: "library", title: coll, data: { icon: "library", state: { collections: [coll], focusedCollection: coll, ...state } }, index: 0, ...more });
    const pair = (l: string, r: string, more?: object) => ({ l, r, ratio: 0.5, w: [l, r], ...more });

    describe("nothing to keep", () => {
        it("several library tabs, or a split view, are something", () => {
            expect(wvKeepNothing([win([], { libraryTabs: [lib("L1"), lib("C2")] })], [])).to.equal(false);
            expect(wvKeepNothing([win([], { libraryTabs: [lib("L1", { pinned: true })] })], [])).to.equal(false);
            expect(wvKeepNothing([win([], { splits: [pair("lib", "people")] })], [])).to.equal(false);
            expect(wvKeepNothing([win([], { libraryTabs: [], splits: [] })], []), "empty lists").to.equal(true);
        });
        it("a further window is something, with only its library tab too (Zotero 11)", () => {
            expect(wvKeepNothing([win([]), win([])], [])).to.equal(false);
        });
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
        it("the library tabs: how many, what each shows, their order and their pins", () => {
            const s = { id: "s", windows: [win(["A"], { libraryTabs: [lib("L1"), lib("C2")] })] };
            const found = (libraryTabs?: object[]) => wvKeepSame([win(["A"], libraryTabs ? { libraryTabs } : {})], [], [s]);
            expect(found([lib("L1"), lib("C2")])).to.equal(s);
            expect(found(), "one library tab").to.equal(null);
            expect(found([lib("L1"), lib("C2"), lib("C3")]), "one more").to.equal(null);
            expect(found([lib("L1"), lib("C3")]), "another collection").to.equal(null);
            expect(found([lib("C2"), lib("L1")]), "another order").to.equal(null);
            expect(found([lib("L1"), lib("C2", { pinned: true })]), "a pin").to.equal(null);
            const named = lib("C2");
            expect(found([lib("L1"), { ...named, data: { ...named.data, wvPinName: false } }]), "its own Show Tab Name").to.equal(null);
        });
        it("what changes by itself on a library tab makes no other session", () => {
            const s = { id: "s", windows: [win(["A"], { libraryTabs: [lib("L1"), lib("C2")] })] };
            const now = [lib("L1", { selected: true, title: "Renamed", index: 3, pinned: undefined }, { focusedCollection: null }),
                { index: 4, data: { state: { focusedCollection: "C2", collections: ["C2"] }, icon: "collection" }, title: "", type: "library" }];
            expect(wvKeepSame([win(["A"], { libraryTabs: now })], [], [s])).to.equal(s);
        });
        it("the split views: which tabs are side by side, not how wide", () => {
            const s = { id: "s", windows: [win(["A", "B", "C"], { splits: [pair("reader:1/A", "reader:1/B")] })] };
            const found = (splits?: object[]) => wvKeepSame([win(["A", "B", "C"], splits ? { splits } : {})], [], [s]);
            expect(found([pair("reader:1/A", "reader:1/B", { ratio: 0.3, w: ["other"], p: { left: { ctx: true } } })])).to.equal(s);
            expect(found(), "none").to.equal(null);
            expect(found([pair("reader:1/A", "reader:1/C")]), "another pair").to.equal(null);
            expect(found([pair("reader:1/B", "reader:1/A")]), "the sides changed over").to.equal(null);
            expect(found([pair("reader:1/A", "reader:1/B"), { dock: 1, l: "lib", r: "", side: "left", k: 0, ratio: 0.3 }]), "a locked tab").to.equal(null);
        });
        it("a session of 1.3 names no place among the copies of a document, and has it once in an open group: still the same", () => {
            const now = (split: object, keys: string[]) => wvKeepSame([win(["A", "A", "B"], { splits: [split] })], [group("g1", keys, { saved: false })], [old, fresh]);
            const old = { id: "old", windows: [win(["A", "A", "B"], { splits: [pair("reader:1/A", "reader:1/B")] })], tabGroups: [group("g1", ["A"], { saved: false })] };
            const fresh = { id: "fresh", windows: [win(["A", "A", "B"], { splits: [pair("reader:1/A", "reader:1/B", { lk: 0 })] })], tabGroups: [group("g1", ["A", "A"], { saved: false })] };
            expect(now(pair("reader:1/A", "reader:1/B", { lk: 1 }), ["A", "A"]), "old").to.equal(old);
            expect(now(pair("reader:1/A", "reader:1/B", { lk: 0 }), ["A", "A"]) !== null, "either").to.equal(true);
            expect(wvKeepSame([win(["A", "A", "B"], { splits: [pair("reader:1/A", "reader:1/B", { lk: 1 })] })], [group("g1", ["A", "A"], { saved: false })], [fresh]), "a place that differs").to.equal(null);
            const lock = (l: string, k?: number) => [win(["A", "A"], { splits: [{ dock: 1, l, r: "", side: "left", ...(k === undefined ? {} : { k }) }] })];
            const locked = { id: "l", windows: lock("reader:1/A") };
            expect(wvKeepSame(lock("reader:1/A", 1), [], [locked]), "a locked document").to.equal(locked);
            expect(wvKeepSame(lock("lib", 1), [], [{ id: "l", windows: lock("lib", 0) }]), "another library tab locked: its place was always there").to.equal(null);
        });
        it("a closed group with one more copy of a document is not the same: its members are all that says so", () => {
            const s = { id: "s", windows: [win(["B"])], tabGroups: [group("g1", ["A"])] };
            expect(wvKeepSame([win(["B"])], [group("g1", ["A", "A"])], [s])).to.equal(null);
            expect(wvKeepSame([win(["B"])], [group("g1", ["A"])], [s])).to.equal(s);
        });
        it("a session of before, with none of the two, is still the same as a window with none", () => {
            const s = { id: "s", windows: [win(["A"])] };
            expect(wvKeepSame([win(["A"], { splits: [], libraryTabs: [] })], [], [s])).to.equal(s);
        });
        it("further windows with only a library tab: how many", () => {
            const s = { id: "s", windows: [win(["A"]), win([]), win([])] };
            const found = (...w: WvSessionWindowRecord[]) => wvKeepSame(w, [], [s]);
            expect(found(win([]), win(["A"]), win([])), "whatever their order").to.equal(s);
            expect(found(win(["A"]), win([]), win([]), win([])), "one more").to.equal(null);
        });
        it("malformed lists do not throw", () => {
            const s = { id: "s", windows: [win(["A"], { libraryTabs: [null, {}], splits: "x" })] };
            expect(wvKeepSame([win(["A"])], [], [s])).to.equal(null);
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
