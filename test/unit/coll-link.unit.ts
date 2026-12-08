// Node-tier unit tests for src/lib/coll-link.ts -- plain Node, no Zotero.
// A zotero://select link to a COLLECTION gets a hover card of its own (MJT
// 2026-12-04, "Card for collections (Recommended)"): hovering "Collection
// RainDrone" in a note showed nothing, the backlinks index keying only links
// that name an item. These are the pure parts: which addresses are a
// collection's (Zotero's own select routes, ZoteroProtocolHandler.mjs
// SelectExtension), the collection's chain up to its library, its path text.
import { expect } from "chai";
import { wvParseCollectionLink, wvCollChain, wvCollPathText, wvCollTrashed } from "../../src/lib/coll-link";

describe("lib/coll-link -- wvParseCollectionLink()", () => {
    it("My Library's collection link: zotero://select/library/collections/<key>", () => {
        expect(wvParseCollectionLink("zotero://select/library/collections/ABCD2345")).to.deep.equal({ group: null, key: "ABCD2345" });
    });
    it("a group's: zotero://select/groups/<id>/collections/<key>", () => {
        expect(wvParseCollectionLink("zotero://select/groups/123456/collections/WXYZ7890")).to.deep.equal({ group: 123456, key: "WXYZ7890" });
    });
    it("a trailing slash, a query or a fragment, spaces around: still the collection", () => {
        expect(wvParseCollectionLink(" zotero://select/library/collections/ABCD2345/ ")).to.deep.equal({ group: null, key: "ABCD2345" });
        expect(wvParseCollectionLink("zotero://select/library/collections/ABCD2345?x=1")).to.deep.equal({ group: null, key: "ABCD2345" });
        expect(wvParseCollectionLink("zotero://select/groups/7/collections/ABCD2345#top")).to.deep.equal({ group: 7, key: "ABCD2345" });
        expect(wvParseCollectionLink("ZOTERO://select/library/collections/ABCD2345")).to.deep.equal({ group: null, key: "ABCD2345" });
    });
    it("an item inside a collection is an item's link, not the collection's", () => {
        expect(wvParseCollectionLink("zotero://select/library/collections/ABCD2345/items/QRST6789")).to.equal(null);
        expect(wvParseCollectionLink("zotero://select/groups/7/collections/ABCD2345/items/QRST6789")).to.equal(null);
    });
    it("a saved search, a library root, an item, another verb or form: no collection", () => {
        for (const s of [
            "zotero://select/library/searches/ABCD2345",
            "zotero://select/groups/7/searches/ABCD2345",
            "zotero://select/library",
            "zotero://select/library/items",
            "zotero://select/library/items/ABCD2345",
            "zotero://select/library/collections/",
            "zotero://select/library/collections",
            "zotero://open/library/collections/ABCD2345",
            "zotero://select/g/7/collections/ABCD2345",
            "zotero://select/groups/x/collections/ABCD2345",
            "zotero://select/groups//collections/ABCD2345",
            "zotero://select/library/collections/AB-CD",
            "https://example.org/library/collections/ABCD2345",
            "",
        ]) expect(wvParseCollectionLink(s), s).to.equal(null);
        expect(wvParseCollectionLink(null as unknown as string)).to.equal(null);
    });
});

describe("lib/coll-link -- wvCollChain()", () => {
    interface C { id: number; parent: number | null }
    const byId = new Map<number, C>([[1, { id: 1, parent: null }], [2, { id: 2, parent: 1 }], [3, { id: 3, parent: 2 }]]);
    const parentOf = (c: C) => (c.parent == null ? null : byId.get(c.parent) || null);
    it("from the top collection down to this one", () => {
        expect(wvCollChain(byId.get(3)!, parentOf).map((c) => c.id)).to.deep.equal([1, 2, 3]);
        expect(wvCollChain(byId.get(1)!, parentOf).map((c) => c.id)).to.deep.equal([1]);
    });
    it("a parent that loops back ends the climb (corrupt data never hangs)", () => {
        const a: C = { id: 10, parent: 11 }, b: C = { id: 11, parent: 10 };
        const m = new Map<number, C>([[10, a], [11, b]]);
        const chain = wvCollChain(a, (c) => (c.parent == null ? null : m.get(c.parent) || null));
        expect(chain.map((c) => c.id)).to.deep.equal([11, 10]);
    });
    it("a parent lookup that throws ends the climb there", () => {
        const chain = wvCollChain(byId.get(3)!, (c) => { if (c.id === 2) throw new Error("gone"); return parentOf(c); });
        expect(chain.map((c) => c.id)).to.deep.equal([2, 3]);
    });
});

// A collection in the trash is no live collection: Zotero's Delete Collection
// moves it there (collection.js trash(), its descendants with it), and the
// collection tree never draws a deleted one (collectionTree.jsx, `if
// (collections[i].deleted) continue`), so a click selects nothing. Its link
// keeps the address tooltip, as a gone one does (review of 2026-12-04).
describe("lib/coll-link -- wvCollTrashed()", () => {
    interface C { id: number; parent: number | null; deleted?: boolean }
    const mk = (cs: C[]) => {
        const m = new Map<number, C>(cs.map((c) => [c.id, c]));
        return { get: (id: number) => m.get(id)!, parentOf: (c: C) => (c.parent == null ? null : m.get(c.parent) || null) };
    };
    const isDel = (c: C) => !!c.deleted;
    it("a live collection under live parents: not trashed", () => {
        const t = mk([{ id: 1, parent: null }, { id: 2, parent: 1 }]);
        expect(wvCollTrashed(t.get(2), t.parentOf, isDel)).to.equal(false);
    });
    it("the collection itself in the trash", () => {
        const t = mk([{ id: 1, parent: null }, { id: 2, parent: 1, deleted: true }]);
        expect(wvCollTrashed(t.get(2), t.parentOf, isDel)).to.equal(true);
    });
    it("a parent (any level up) in the trash", () => {
        const t = mk([{ id: 1, parent: null, deleted: true }, { id: 2, parent: 1 }, { id: 3, parent: 2 }]);
        expect(wvCollTrashed(t.get(3), t.parentOf, isDel)).to.equal(true);
    });
    it("a state that cannot be read counts as trashed (no card; the tooltip stays)", () => {
        const t = mk([{ id: 1, parent: null }]);
        expect(wvCollTrashed(t.get(1), t.parentOf, () => { throw new Error("unloaded"); })).to.equal(true);
    });
});

describe("lib/coll-link -- wvCollPathText()", () => {
    it("the library, then each collection, top first", () => {
        expect(wvCollPathText("My Library", ["Projects", "RainDrone"])).to.equal("My Library › Projects › RainDrone");
    });
    it("empty names are left out", () => {
        expect(wvCollPathText("", ["RainDrone"])).to.equal("RainDrone");
        expect(wvCollPathText("Group", ["", "X"])).to.equal("Group › X");
    });
});
