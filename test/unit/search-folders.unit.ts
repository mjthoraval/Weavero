// Node-tier unit tests for src/lib/search-folders.ts (folders for saved
// searches, the pure part) -- plain Node via `npm run test:unit`, no Zotero.
// The in-Zotero search-folders.spec.js keeps the collection-tree drawing.
import { expect } from "chai";
import { wvSfParsePath, wvSfBuildTree, wvSfFlatFolders, wvSfChainOf, wvSfIsUnder } from "../../src/lib/search-folders";
import type { WvSfLibStore, WvSfNode, WvSfSearchIn } from "../../src/lib/search-folders";

const cmp = (a: string, b: string) => a.localeCompare(b, "en");
let nextId = 1;
const S = (name: string, key = "K" + name.replace(/\W/g, "")): WvSfSearchIn => ({ id: nextId++, key, name });
/** A tree as nested [name, [children], [search labels]] -- easy to compare. */
type Shape = [string, Shape[], string[]];
const shape = (n: WvSfNode): Shape => [n.name, n.folders.map(shape), n.searches.map((e) => e.label)];

describe("lib/search-folders -- wvSfParsePath()", () => {
    const rows: Array<[string, ReturnType<typeof wvSfParsePath>]> = [
        ["People/Students/Marie Curie", { path: ["People", "Students"], orders: [Infinity, Infinity], leaf: "Marie Curie", leafOrder: Infinity }],
        ["2_People / 1_Students/3_Marie", { path: ["People", "Students"], orders: [2, 1], leaf: "Marie", leafOrder: 3 }],
        // An order prefix with nothing after it is the segment's name.
        ["1_/x", { path: ["1_"], orders: [Infinity], leaf: "x", leafOrder: Infinity }],
        ["Plain name", null],
        ["/leading", null],
        ["trailing/", null],
        ["a//b", null],
        ["", null],
    ];
    for (const [s, want] of rows) it(JSON.stringify(s), () => expect(wvSfParsePath(s)).to.deep.equal(want));
    it("takes another separator", () => expect(wvSfParsePath("A > B", ">")).to.deep.equal({ path: ["A"], orders: [Infinity], leaf: "B", leafOrder: Infinity }));
});

describe("lib/search-folders -- wvSfBuildTree()", () => {
    it("no store, names not read: every search at the root, sorted", () => {
        const t = wvSfBuildTree([S("b"), S("A/x"), S("a")], null, false, false, cmp);
        expect(shape(t)).to.deep.equal(["", [], ["a", "A/x", "b"]]);
    });

    it("name paths make folders; N_ prefixes order them before the alphabet; folders before searches", () => {
        const t = wvSfBuildTree([S("People/Students/Marie Curie"), S("People/Staff"), S("2_Zeta/q"), S("1_Beta/q"), S("Top")], null, true, false, cmp);
        expect(shape(t)).to.deep.equal(["", [
            ["Beta", [], ["q"]],
            ["Zeta", [], ["q"]],
            ["People", [["Students", [], ["Marie Curie"]]], ["Staff"]],
        ], ["Top"]]);
    });

    it("a search Weavero filed goes where it was filed, whatever its name says", () => {
        const store: WvSfLibStore = { folders: { f1: { name: "Mine", parent: null } }, assign: { KAx: "f1" } };
        const t = wvSfBuildTree([S("A/x", "KAx"), S("B/y")], store, true, false, cmp);
        expect(shape(t)).to.deep.equal(["", [["B", [], ["y"]], ["Mine", [], ["A/x"]]], []]);
    });

    it("a name path joins a local folder of the same name at that level", () => {
        const store: WvSfLibStore = { folders: { f1: { name: "People", parent: null } }, assign: { K1: "f1" } };
        const t = wvSfBuildTree([S("Filed", "K1"), S("People/Read")], store, true, false, cmp);
        expect(shape(t)).to.deep.equal(["", [["People", [], ["Filed", "Read"]]], []]);
        expect(t.folders[0].local).to.equal(true);
    });

    it("nested local folders; a missing parent or a cycle puts a folder at the top", () => {
        const store: WvSfLibStore = {
            folders: { a: { name: "A", parent: null }, b: { name: "B", parent: "a" }, orphan: { name: "O", parent: "gone" }, x: { name: "X", parent: "y" }, y: { name: "Y", parent: "x" }, self: { name: "S", parent: "self" } },
            assign: { k1: "b", k2: "orphan", k3: "x", k4: "y", k5: "self" },
        };
        const t = wvSfBuildTree(["k1", "k2", "k3", "k4", "k5"].map((k) => S("s" + k, k)), store, false, false, cmp);
        expect(shape(t)).to.deep.equal(["", [
            ["A", [["B", [], ["sk1"]]], []],
            ["O", [], ["sk2"]],
            ["S", [], ["sk5"]],
            ["X", [], ["sk3"]],
            ["Y", [], ["sk4"]],
        ], []]);
    });

    it("empty folders go, unless they are Weavero's and keepEmpty", () => {
        const store: WvSfLibStore = { folders: { e: { name: "Empty", parent: null }, n: { name: "", parent: null } }, assign: {} };
        expect(shape(wvSfBuildTree([S("x")], store, true, false, cmp))).to.deep.equal(["", [], ["x"]]);
        expect(shape(wvSfBuildTree([S("x")], store, true, true, cmp))).to.deep.equal(["", [["Empty", [], []]], ["x"]]);
    });

    it("an assignment to a folder that does not exist leaves the search to its name", () => {
        const t = wvSfBuildTree([S("A/x", "k")], { folders: {}, assign: { k: "gone" } }, true, false, cmp);
        expect(shape(t)).to.deep.equal(["", [["A", [], ["x"]]], []]);
    });
    it("a folder's number counts whichever search gives it; a folder of Weavero's takes none", () => {
        const names = (l: string[], store: WvSfLibStore | null = null) => wvSfBuildTree(l.map((s) => S(s)), store, true, false, cmp).folders.map((f) => f.name);
        for (const l of [["2_People/a", "People/b", "Alpha/c"], ["People/b", "2_People/a", "Alpha/c"]]) expect(names(l), l[0]).to.deep.equal(["People", "Alpha"]);
        expect(names(["1_People/x", "Alpha/c"], { folders: { f1: { name: "People", parent: null } }, assign: {} })).to.deep.equal(["Alpha", "People"]);
    });
    it("a folder that is its own parent keeps the folders under it", () => {
        const store: WvSfLibStore = { folders: { s: { name: "S", parent: "s" }, c: { name: "C", parent: "s" } }, assign: { k1: "c" } };
        expect(shape(wvSfBuildTree([S("one", "k1")], store, false, false, cmp))).to.deep.equal(["", [["S", [["C", [], ["one"]]], []]], []]);
    });
});

describe("lib/search-folders -- walking the tree", () => {
    const store: WvSfLibStore = { folders: { a: { name: "A", parent: null }, b: { name: "B", parent: "a" } }, assign: { deep: "b" } };
    const t = wvSfBuildTree([S("deep", "deep"), S("N/leaf", "nl"), S("root", "root")], store, true, false, cmp);

    it("wvSfFlatFolders: depth first, with depths", () => {
        expect(wvSfFlatFolders(t).map((x) => [x.node.name, x.depth])).to.deep.equal([["A", 0], ["B", 1], ["N", 0]]);
    });
    it("wvSfChainOf: the folders holding a search, outermost first; null at the root or absent", () => {
        expect((wvSfChainOf(t, "deep") || []).map((n) => n.name)).to.deep.equal(["A", "B"]);
        expect((wvSfChainOf(t, "nl") || []).map((n) => n.name)).to.deep.equal(["N"]);
        expect(wvSfChainOf(t, "root")).to.equal(null);
        expect(wvSfChainOf(t, "nope")).to.equal(null);
    });
    it("wvSfIsUnder: itself, a descendant, not a sibling; a cycle in the store ends", () => {
        expect(wvSfIsUnder(store, "b", "a")).to.equal(true);
        expect(wvSfIsUnder(store, "a", "a")).to.equal(true);
        expect(wvSfIsUnder(store, "a", "b")).to.equal(false);
        const loop: WvSfLibStore = { folders: { x: { name: "X", parent: "y" }, y: { name: "Y", parent: "x" } }, assign: {} };
        expect(wvSfIsUnder(loop, "x", "z")).to.equal(false);
    });
});
