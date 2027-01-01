// Node-tier test of the look at changed library items (src/modules/feeds.ts _wvFdLibCheck): an index made after a paper was added holds
// it already, and the feed items scored before that do not know it. In Zotero: test/feeds.spec.js.
import { expect } from "chai";
import { wvFdDocPrint } from "../../src/lib/feed-score";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;

describe("feeds: library items changed", function () {
    this.timeout(60000);   // the module is read here, slow on a busy machine
    const had = { Zotero: G.Zotero, Services: G.Services }, now = Date.now;
    let methods: any, clock = 1000;
    before(async () => {
        G.Zotero = { debug() {}, logError(e: unknown) { throw e; }, locale: "en-US", Prefs: { get: () => undefined } };
        G.Services = { ...(had.Services || {}) };
        methods = (await import("../../src/modules/feeds")).feedsMethods;
        Date.now = () => clock;
    });
    after(() => { Date.now = now; for (const k of ["Zotero", "Services"] as const) if (had[k] === undefined) delete G[k]; else G[k] = had[k]; });

    /** The plugin with a library, whose index is what the library held when it was made. */
    const plugin = () => {
        const lib = new Map<number, any>(), did: string[] = [];
        const me: any = Object.defineProperties({}, methods);
        const own = (o: object) => { for (const [k, v] of Object.entries(o)) Object.defineProperty(me, k, { value: v, writable: true, configurable: true }); };
        own({
            _wvFdOn: () => true, _wvCbRelText: () => Promise.resolve(), _wvFdLibBase: "base",
            _wvFdRead: (_w: string, ids: number[]) => Promise.resolve(new Map(ids.filter((id) => lib.has(id)).map((id) => [id, lib.get(id)]))),
            _wvFdBuild: (sig: string) => Promise.resolve({ sig, fp: new Map([...lib].map(([id, d]) => [id, wvFdDocPrint(d)])) }),
            _wvFdRefresh: (why: string) => { did.push(why); return Promise.resolve(); },
        });
        const change = (id: number, title: string) => {
            lib.set(id, { id, lib: 1, key: "K" + id, date: "2026", title, abs: "", doi: "", pub: "", cr: [] });
            me._wvFdLibChanged([id]);
            clearTimeout(me._wvFdLibT);
        };
        return { me, did, change, index: () => me._wvFdIndexOf("base#0", false), check: () => me._wvFdLibCheck() };
    };

    it("a paper added before the first index of the session is made: a change, once", async () => {
        const p = plugin();
        p.change(1, "Drops on a wall");
        clock += 20000;
        await p.index();
        clock += 40000;
        expect([await p.check(), p.did.length]).to.deep.equal([true, 1]);
        expect([await p.check(), p.did.length], "nothing new").to.deep.equal([false, 1]);
    });
    it("after the index: a new title is a change, the same data saved again is none", async () => {
        const p = plugin();
        p.change(1, "Drops on a wall");
        await p.check();
        p.did.length = 0;
        clock += 1000;
        await p.index();
        clock += 1000;
        p.change(1, "Drops on a wall");
        expect([await p.check(), p.did.length]).to.deep.equal([false, 0]);
        p.change(1, "Drops on a hot wall");
        expect([await p.check(), p.did.length]).to.deep.equal([true, 1]);
    });
});
