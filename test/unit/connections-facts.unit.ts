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

    it("a collection out of the trash again: its papers have it again; each move is counted", async () => {
        const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); }), coll: any = { id: 5, name: "Alpha", libraryID: 1, deleted: false, getChildItems: () => [10] };
        const it10: any = { id: 10, itemTypeID: 1, getTags: () => [], getCollections: () => (coll.deleted ? [] : [5]), isRegularItem: () => true, getNotes: () => [], getAttachments: () => [], getField: () => "", getCreators: () => [] };
        let tell: any = null;
        const P: any = { _wvSlIdle: async () => {}, _wvLfItemFacet: () => ({ hay: "", year: 0, type: "" }), _wvRefsLfFacet: () => ({ hay: "" }) };
        put("Zotero", { Weavero: { plugin: P }, debug() {}, logError(e: any) { throw e; }, Items: { get: (id: number) => id === 10 && it10 }, Collections: { get: (id: number) => id === 5 && coll }, Libraries: { get: () => ({ name: "Lib" }) }, ItemTypes: { getName: () => "journalArticle" }, Notifier: { registerObserver: (o: any) => { tell = o; return "x"; }, unregisterObserver() {} } });
        const R: any = { base: { order: [0], cited: [3] }, node: () => ({ key: "i10", dot: "green", ids: [10], kind: "citing", unsure: false, raw: {}, tip: "" }), year: () => 2001, load: async () => true };
        const f = new Facts(P, G, () => true, () => ({ of: "", facts: () => [] }), () => {});
        const now = async (): Promise<any> => { f.want(R, false, true); for (let i = 0; i < 100 && f.busy; i++) await wait(10); return f.get(R, 0, false).of.collection; };
        try {
            expect(await now()).to.deep.equal(["5"]);
            coll.deleted = true; tell.notify("trash", "collection", [5]);
            expect(await now()).to.deep.equal([]);
            coll.deleted = false; tell.notify("modify", "collection", [5]);
            expect(await now()).to.deep.equal(["5"]);
            tell.notify("modify", "collection", [5]);
            expect(f.stale.size, "a new name: nothing is read again").to.equal(0);
            tell.notify("add", "collection-item", ["5-10"]);
            expect(f.colls).to.equal(4);
        }
        finally { f.stop(); put("Zotero", any); }
    });

    it("Uncertain is said of the citation of the paper in the center: another one there, it is asked anew", async () => {
        const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
        const it10: any = { id: 10, itemTypeID: 1, getTags: () => [{ tag: "films" }], getCollections: () => [], isRegularItem: () => true, getNotes: () => [], getAttachments: () => [], getField: () => "", getCreators: () => [] };
        const P: any = { _wvSlIdle: async () => {}, _wvLfItemFacet: () => ({ hay: "", year: 0, type: "" }), _wvRefsLfFacet: () => ({ hay: "" }) };
        put("Zotero", { Weavero: { plugin: P }, debug() {}, logError(e: any) { throw e; }, Items: { get: (id: number) => id === 10 && it10 }, Collections: { get: () => false }, Libraries: { get: () => ({ name: "Lib" }) }, ItemTypes: { getName: () => "journalArticle" }, Notifier: { registerObserver: () => "x", unregisterObserver() {} } });
        const round = (unsure: boolean, cited: number): any => ({ base: { order: [0], cited: [cited] }, node: () => ({ key: "i10", dot: "green", ids: [10], kind: "citing", unsure, raw: {}, tip: "" }), year: () => 2001, load: async () => true });
        const f = new Facts(P, G, () => true, () => ({ of: "", facts: () => [] }), () => {});
        const says = (x: any): any => x && [x.of.unsure || [], x.cites, x.of.tag];
        // At once, as the filter line asks; then once all are read, as the funnel's numbers are counted.
        const known = async (R: any): Promise<any> => { const first = says(f.get(R, 0, false)); f.want(R, false, true); for (let i = 0; i < 100 && (f.busy || !f.get(R, 0, false)); i++) await wait(10); return [first ?? "not yet", says(f.get(R, 0, false)), f.numbers(R).of?.unsure?.size]; };
        try {
            expect((await known(round(true, 3)))[1]).to.deep.equal([["yes"], 3, ["films"]]);
            const sure = await known(round(false, 5));
            expect(sure[0], "nothing of the center before").to.not.deep.equal([["yes"], 5, ["films"]]);
            expect(sure[1], "certain here").to.deep.equal([[], 5, ["films"]]);
            expect((await known(round(true, 4)))[1], "and uncertain there again").to.deep.equal([["yes"], 4, ["films"]]);
        }
        finally { f.stop(); put("Zotero", any); }
    });
});

describe("modules/connections-seeds -- which of several in the center speaks under the list", function () {
    this.timeout(20000);
    let of: any;
    before(async () => { for (const k of STUBS) { saved[k] = Object.getOwnPropertyDescriptor(G, k); put(k, any); } of = (await import("../../src/modules/connections-seeds")).wvConnSeedToSay; });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    const seed = (id: number, references: any, citing: any): any => ({ id, data: { references: references && { kind: "references", state: "ready", ...references }, citing: citing && { kind: "citing", state: "ready", ...citing } } });
    it("of the list shown alone, the one that has something to say of it: not one with something to say of the other list", () => {
        // The first has no PDF: its references can be asked for, all its citing papers are read. The second has more citing papers to come.
        const seeds = [seed(1, { offer: true }, {}), seed(2, {}, { part: true })];
        expect(of(seeds, "citing").id, "Citing Papers alone").to.equal(2);
        expect(of(seeds, "references").id, "References alone").to.equal(1);
        expect(of(seeds, null).id, "all lists: the first with anything").to.equal(1);
        expect(of([seeds[1], seeds[0]], "references").id).to.equal(1);
        expect(of([seed(1, {}, { state: "none" }), seed(2, { state: "none" }, {})], "citing").id, "nothing to say: the first").to.equal(1);
        expect(of([seed(1, null, null), seed(2, null, { state: "reading" })], "citing").id).to.equal(2);
    });
});

describe("modules/connections-seeds -- the similar papers of several in the center", function () {
    this.timeout(20000);
    let of: any;
    before(async () => { for (const k of STUBS) { saved[k] = Object.getOwnPropertyDescriptor(G, k); put(k, any); } of = (await import("../../src/modules/connections-seeds")).wvConnSimilarTo; });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    const sim = (state: string, ids: string[] = []): any => ({ state, known: true, works: ids.map((id) => ({ id })), hits: new Map() });
    it("one whose own were not got: which, and why, beside the list of the others'", () => {
        const a = sim("ready", ["W1"]), one = of([a, sim("none"), sim("offer"), sim("failed")], null);
        expect([one.state, one.works.length, one.lack]).to.deep.equal(["ready", 1, { seat: 3, state: "failed" }]);
        expect(of([null, a, sim("offer")], null).lack).to.deep.equal({ seat: 2, state: "offer" });
        expect(of([a, sim("none"), sim("nodoi")], null).lack, "there are none to get").to.equal(undefined);
        expect(of([sim("offer"), sim("failed")], null).lack, "no list: the state says it").to.equal(undefined);
        const all = [a, sim("failed")], was = of(all, null);
        expect(of(all, was), "the same object while theirs are").to.equal(was);
        expect(of([a, sim("ready", ["W1"])], was).lack, "got since").to.equal(undefined);
    });
});
