// What the filters of the Connections window know of a paper (src/modules/connections-facts.ts), in Node. INVENTED items.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};
const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
const put = (k: string, value: any): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };

describe("modules/connections-facts -- a paper that gets another copy", function () {
    this.timeout(20000);
    let Facts: any;
    before(async () => {
        for (const k of STUBS) { saved[k] = Object.getOwnPropertyDescriptor(G, k); put(k, any); }
        Facts = (await import("../../src/modules/connections-facts")).WvConnFacts;
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    it("copied to another library while the window is open: the copy's collection and tags count", async () => {
        const colls: any = { 5: { id: 5, name: "Alpha", libraryID: 1 }, 7: { id: 7, name: "Beta", libraryID: 2 } };
        const made = (id: number, tag: string, coll: number): any => ({ id, itemTypeID: 1, getTags: () => [{ tag }], getCollections: () => [coll], isRegularItem: () => true, getNotes: () => [], getAttachments: () => [], getField: () => "", getCreators: () => [] });
        const items: any = { 10: made(10, "old", 5) }, wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
        let tell: any = null;
        const P: any = { _wvSlIdle: async () => {}, _wvLfItemFacet: () => ({ hay: "", year: 0, type: "" }), _wvRefsLfFacet: () => ({ hay: "" }) };
        put("Zotero", { Weavero: { plugin: P }, debug() {}, logError(e: any) { throw e; }, Items: { get: (id: number) => items[id] || false }, Collections: { get: (id: number) => colls[id] || false }, Libraries: { get: () => ({ name: "Lib" }) }, ItemTypes: { getName: () => "journalArticle" }, Notifier: { registerObserver: (o: any) => { tell = o; return "x"; }, unregisterObserver() {} } });
        const round = (ids: number[]): any => ({ base: { order: [0], cited: [3] }, node: () => ({ key: "i" + ids[0], dot: "green", ids, kind: "citing", unsure: false, raw: {}, tip: "" }), year: () => 2001, load: async () => true });
        const f = new Facts(P, G, () => true, () => ({ of: "", facts: () => [] }), () => {});
        const known = async (R: any): Promise<any> => { f.want(R, false, true); for (let i = 0; i < 100 && (f.busy || !f.get(R, 0, false)); i++) await wait(10); const { collection, tag } = f.get(R, 0, false).of; return { collection, tag }; };
        try {
            expect(await known(round([10]))).to.deep.equal({ collection: ["5"], tag: ["old"] });
            items[11] = made(11, "new", 7);
            tell.notify("add", "item", [11]); tell.notify("add", "collection-item", ["7-11"]); tell.notify("add", "item-tag", ["11-3"]);
            expect(await known(round([10, 11]))).to.deep.equal({ collection: ["5", "7"], tag: ["old", "new"] });
            expect(await known(round([10])), "the copy gone").to.deep.equal({ collection: ["5"], tag: ["old"] });
        }
        finally { f.stop(); put("Zotero", any); }
    });
});
