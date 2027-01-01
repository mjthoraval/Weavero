// Node-tier unit tests for src/lib/bm-undo-label.ts: what a bookmark undo step did. In Zotero: test/bookmark-undo.spec.js.
import { expect } from "chai";
import { wvBmDid, wvBmMoved, type WvBmChange, type WvBmMoves } from "../../src/lib/bm-undo-label";

type Rec = NonNullable<WvBmChange["before"]>;
const B = (label: string, more = {}) => ({ type: "page", label, ...more }), F = (name: string) => ({ type: "folder", name });
const come = (id: string, rec: Rec, parentId: string | null = null): WvBmChange => ({ id, before: null, after: rec, bpos: null, apos: { parentId } });
const gone = (id: string, rec: Rec, parentId: string | null = null): WvBmChange => ({ id, before: rec, after: null, bpos: { parentId }, apos: null });
const now = (id: string, before: Rec, after: Rec, moved = false): WvBmChange => ({ id, before, after, bpos: {}, apos: {}, moved });
const moves = (...of: Array<[string, string[]]>): WvBmMoves => { const m: WvBmMoves = new Map(); for (const [id, copies] of of) wvBmMoved(m, id, copies); return m; };
const said = (changes: WvBmChange[], m?: WvBmMoves | null) => { const d = wvBmDid(changes, m); return d && d.verb + " " + d.count + (d.folders ? " folders" : " bookmarks"); };

describe("bm-undo-label: what a step did", () => {
    it("one list: added, deleted, renamed, moved, edited; a mix has no name", () => {
        expect(said([come("a", B("1"))])).to.equal("add 1 bookmarks");
        expect(said([gone("a", B("1")), gone("b", B("2"))])).to.equal("delete 2 bookmarks");
        expect(said([now("a", B("1"), B("2", { renamed: true }))])).to.equal("rename 1 bookmarks");
        expect(said([now("a", F("1"), F("2"))])).to.equal("rename 1 folders");
        expect(said([now("a", B("1"), B("1"), true)])).to.equal("move 1 bookmarks");
        expect(said([now("a", B("1"), B("1", { page: 2 }))])).to.equal("edit 1 bookmarks");
        expect(said([now("a", B("1"), B("2"), true)])).to.equal("edit 1 bookmarks");
        expect(said([come("a", B("1")), gone("b", B("2"))])).to.equal(null);
        expect(said([])).to.equal(null);
    });

    it("a folder with what is in it is one folder, deleted or added, at any depth", () => {
        const tree = (one: typeof come) => [one("f", F("F")), one("a", B("1"), "f"), one("g", F("G"), "f"), one("b", B("2"), "g")];
        expect(said(tree(gone))).to.equal("delete 1 folders");
        expect(said(tree(come))).to.equal("add 1 folders");
        expect(said([...tree(come), come("c", B("3"))])).to.equal("add 2 bookmarks");
        expect(said([come("a", B("1"), "f")])).to.equal("add 1 bookmarks");   // into a folder that was there
    });

    it("moved to the other list: both halves say move, with the same number", () => {
        const m = moves(["a", ["a2"]], ["b", ["b2"]]);
        expect([said([gone("a", B("1")), gone("b", B("2"))], m), said([come("a2", B("1")), come("b2", B("2"))], m)]).to.deep.equal(["move 2 bookmarks", "move 2 bookmarks"]);
        const f = moves(["f", ["f2"]]);
        expect([said([gone("f", F("F")), gone("a", B("1"), "f")], f), said([come("f2", F("F")), come("a2", B("1"), "f2")], f)]).to.deep.equal(["move 1 folders", "move 1 folders"]);
    });

    it("a folder divided over two sections is one folder moved", () => {
        const m = moves(["f", ["f1", "f2"]]);
        expect(said([come("f1", F("F")), come("a", B("1"), "f1"), come("f2", F("F")), come("b", B("2"), "f2")], m)).to.equal("move 1 folders");
    });

    it("what is not among the moved ones keeps its own name", () => {
        const m = moves(["a", ["a2"]]);
        expect(said([come("c", B("3"))], m)).to.equal("add 1 bookmarks");
        expect(said([gone("a2", B("1"))], null)).to.equal("delete 1 bookmarks");
        expect(said([come("a2", B("1")), come("c", B("3"))], m)).to.equal(null);
    });
});
