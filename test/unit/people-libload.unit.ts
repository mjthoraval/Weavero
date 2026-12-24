// The Researchers pane waits for a library's items to load (modules/people-pane.ts _wvPpLibsReady), then is filled again.
// A load that fails is never waited for twice: it would stay on "Loading…" for good (9725f77cd; its commit wrote the
// failure off as not to be had in Zotero, so Zotero.Libraries is stubbed here).
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];
const saved: Record<string, any> = {};
let methods: any;

describe("modules/people-pane -- a library whose items do not load", function () {
    this.timeout(20000);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/") }; G.IOUtils = {}; G.Components = {}; G.Services = {};
        G.Zotero = { debug: () => {}, Prefs: { get: () => undefined } };
        ({ peoplePaneMethods: methods } = await import("../../src/modules/people-pane") as any);
    });

    after(() => { for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    for (const [how, load] of [
        ["Zotero throws at the ask", () => { throw new Error("no such library"); }],
        ["the load is refused", () => Promise.reject(new Error("load refused"))],
        ["the load ends with nothing loaded", () => Promise.resolve()],
    ] as [string, () => Promise<void>][]) {
        it(how + ": the wait ends, and the pane's next fill waits for nothing", async () => {
            class P {}
            Object.defineProperties(P.prototype, methods);
            const p: any = new (P as any)();
            G.Zotero.Items = { getLibraryAndKeyFromID: () => ({ libraryID: 4, key: "WVITEM01" }) };
            G.Zotero.Libraries = { get: () => { if (how === "Zotero throws at the ask") load(); return { waitForDataLoad: load }; } };
            p._wvPpLibItemsLoaded = () => false;
            expect(p._wvPpIdsPending([11]), "fixture: a library to wait for").to.deep.equal([4]);
            await p._wvPpLibsReady([4]);
            expect(p._wvPpIdsPending([11]), "nothing to wait for any more: the pane shows what it can").to.deep.equal([]);
        });
    }
});
