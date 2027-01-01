// A zotero://select link that names items WITH a collection (modules/url.ts; colllink366, 2026-12-30, written again in
// tests368: the first tests are on a computer that is off). Zotero looks for such a link's items only among those directly
// in the collection, so a link copied for a child, or for a paper shown from a subcollection, selected nothing on a computer
// without Weavero. The copied link names the collection only when Zotero then finds every item; a link copied before that
// names it for any item, and Weavero finds the item itself. The menu's own words: test/copy-as-entries.spec.js.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const MINE = 1, GROUP = 7, GROUP_ID = 4321;

describe("a select link that names a collection (colllink366)", function () {
    this.timeout(30000);   // the module is read here, slow on a busy machine
    const had = { Zotero: G.Zotero, Services: G.Services };
    let me: any, url: any, V: number, errors: unknown[], selected: any, asked: string[];
    const items = new Map<string, any>(), cols = new Map<string, any>();
    const item = (id: number, key: string, libraryID = MINE, more: object = {}) => { const it = { id, key, libraryID, deleted: false, ...more }; items.set(libraryID + "/" + key, it); return it; };
    const col = (key: string, of: any[], libraryID = MINE, more: object = {}) => { const c = { key, libraryID, deleted: false, hasItem: (id: number) => of.some((i) => i.id === id), ...more }; cols.set(libraryID + "/" + key, c); return c; };
    // Two papers directly in the collection, one in its subcollection, one of its own in the Trash, one in a group.
    const a = item(11, "AAAA2222"), b = item(12, "BBBB2222"), sub = item(13, "SSSS2222"), trashed = item(14, "TTTT2222", MINE, { deleted: true }), other = item(15, "GGGG2222", GROUP);
    const C = col("CCCC2222", [a, b, trashed]), gone = col("DDDD2222", [a], MINE, { deleted: true }), inGroup = col("EEEE2222", [other], GROUP);
    // Ids are one sequence for all libraries; a collection that would answer for another library's item.
    const loose = col("LLLL2222", [a, other]);
    const win = { ZoteroPane: {} };
    const link = (rest: string, lib = "library") => "zotero://select/" + lib + "/collections/" + rest;

    before(async () => {
        G.Services = { wm: { getEnumerator: () => [] } };
        G.Zotero = {
            debug() {}, logError: (e: unknown) => errors.push(e), getMainWindow: () => win,
            Libraries: { userLibraryID: MINE },
            Groups: { getLibraryIDFromGroupID: (id: number) => (id === GROUP_ID ? GROUP : false), getGroupIDFromLibraryID: () => GROUP_ID },
            Collections: { getByLibraryAndKey: (l: number, k: string) => cols.get(l + "/" + k) || false },
            Items: { getByLibraryAndKey: (l: number, k: string) => items.get(l + "/" + k) || false },
        };
        url = await import("../../src/modules/url");
        V = url.WV_LOADURI_WIRE_V;
    });
    after(() => { for (const k of ["Zotero", "Services"] as const) if (had[k] === undefined) delete G[k]; else G[k] = had[k]; });
    beforeEach(() => {
        errors = []; asked = []; selected = C;
        me = Object.defineProperties({}, Object.getOwnPropertyDescriptors(url.urlMethods));
        Object.assign(me, { _wvSelectedCollection: () => selected, _wvLinkRing() {}, _wvIsPaperOpenLink: () => false, _wvNoteExtension: () => true, handleZoteroURI: (u: string) => { asked.push(u); return Promise.resolve(); } });
        G.Zotero.Weavero = { plugin: me };
    });

    describe("copied", () => {
        const scope = (of: any[]) => { const s = me._currentCollectionScope(win, of); return s && s.scope; };
        it("every item directly in the collection: it is named, one link for one or for several", () => {
            expect(scope([a])).to.equal("library/collections/CCCC2222");
            expect(me._currentCollectionScope(win, [a, b])).to.deep.equal({ scope: "library/collections/CCCC2222", libraryID: MINE });
            expect(me._buildCombinedSelectLink([a, b], me._currentCollectionScope(win, [a, b]))).to.equal(link("CCCC2222/items?itemKey=AAAA2222,BBBB2222"));
            selected = inGroup;
            expect(scope([other])).to.equal("groups/" + GROUP_ID + "/collections/EEEE2222");
        });
        it("one item that is not, alone or among others: the collection is not named", () => {
            expect(scope([sub]), "shown from a subcollection, or a child").to.equal(null);
            expect(scope([a, sub]), "among others, last").to.equal(null);
            expect(scope([sub, a]), "among others, first").to.equal(null);
            expect(me._buildCombinedSelectLink([a, sub], me._currentCollectionScope(win, [a, sub]))).to.equal("zotero://select/library/items?itemKey=AAAA2222,SSSS2222");
        });
        it("an item in the Trash, which its collection still holds; one of another library; no item; no collection: not named", () => {
            expect(scope([trashed])).to.equal(null);
            selected = loose;
            expect([scope([a]), scope([other])]).to.deep.equal(["library/collections/LLLL2222", null]);
            selected = C;
            expect(scope([])).to.equal(null);
            selected = null;
            expect(scope([a])).to.equal(null);
        });
    });

    describe("followed: would Zotero alone not select them all?", () => {
        const stray = (u: string) => me._wvIsStrayCollectionLink(u);
        it("no: every item is directly in it (the link stays Zotero's)", () => {
            expect(stray(link("CCCC2222/items/AAAA2222"))).to.equal(false);
            expect(stray(link("CCCC2222/items?itemKey=AAAA2222,BBBB2222"))).to.equal(false);
            expect(stray(link("EEEE2222/items/GGGG2222", "groups/" + GROUP_ID))).to.equal(false);
            expect(errors).to.deep.equal([]);
        });
        it("yes: one is not, is in the Trash, or is unknown", () => {
            expect(stray(link("CCCC2222/items/SSSS2222"))).to.equal(true);
            expect(stray(link("CCCC2222/items?itemKey=AAAA2222,SSSS2222"))).to.equal(true);
            expect(stray(link("CCCC2222/items/TTTT2222"))).to.equal(true);
            expect(stray(link("CCCC2222/items/ZZZZ2222"))).to.equal(true);
        });
        it("yes: the collection is gone or in the Trash, the group is not here, no item is named", () => {
            expect(gone.deleted).to.equal(true);
            for (const u of ["DDDD2222/items/AAAA2222", "ZZZZ2222/items/AAAA2222", "CCCC2222/items", "CCCC2222/items?itemKey="]) expect(stray(link(u)), u).to.equal(true);
            expect(stray(link("EEEE2222/items/GGGG2222", "groups/99"))).to.equal(true);
        });
        it("no collection with items in it: not judged", () => {
            for (const u of ["zotero://select/library/items/SSSS2222", link("CCCC2222"), link("CCCC2222/itemsets/1"), "zotero://open/library/collections/CCCC2222/items/SSSS2222", "https://example.org/library/collections/CCCC2222/items/SSSS2222"]) expect(stray(u), u).to.equal(false);
        });
        it("one that cannot be judged: yes, the reason logged", () => {
            const was = G.Zotero.Items.getByLibraryAndKey;
            G.Zotero.Items.getByLibraryAndKey = () => { throw new Error("not loaded"); };
            try { expect(stray(link("CCCC2222/items/AAAA2222"))).to.equal(true); }
            finally { G.Zotero.Items.getByLibraryAndKey = was; }
            expect(errors).to.have.length(1);
        });
    });

    describe("a link from outside Zotero (ZoteroPane.loadURI)", () => {
        const pane = (more: object = {}) => { const native: string[] = [], zp: any = { loadURI: (u: string) => { native.push(u); }, ...more }; return { zp, native }; };
        it("such a link goes to Weavero, one that Zotero follows well stays Zotero's", () => {
            const { zp, native } = pane(), lost = link("CCCC2222/items/SSSS2222"), good = link("CCCC2222/items/AAAA2222");
            me._wvWireLoadURIHook({ ZoteroPane: zp });
            zp.loadURI(lost); zp.loadURI(good);
            expect([asked, native]).to.deep.equal([[lost], [good]]);
        });
        it("a window that an older build wired is wired again: the old hook knows no such link", () => {
            const { zp, native } = pane({ _wvLoadURIWired: 4 }), old = () => { throw new Error("the old hook"); };
            zp._wvOrigLoadURI = zp.loadURI; zp.loadURI = old;
            me._wvWireLoadURIHook({ ZoteroPane: zp });
            zp.loadURI(link("CCCC2222/items/SSSS2222")); zp.loadURI("https://example.org/");
            expect([asked.length, native, zp._wvLoadURIWired]).to.deep.equal([1, ["https://example.org/"], V]);
        });
    });
});
