// Remove Built Data and what was got online for the Connections window (cited-by.ts _wvCbReset, sdt-build.ts _wvSbCleanRun), the modules' own code
// run in Node over a file store in memory. The files go some time after everything is forgotten: what a map reads again in between was in memory
// for good, and the next answer wrote it back (review of 353, L1). Invented works only.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};
const files = new Map<string, string>(), DOI = "10.5555/wv-gone", TODAY = new Date().toISOString().slice(0, 10), DIR = "D/weavero/cited-by/";
const LIST = JSON.stringify({ v: 1, papers: [[DOI, TODAY, ["W1"]]], works: [["W1", "10.5555/wv-old", "1999", ["Ann Quill"], "An invented work of the removed list"]] });

describe("Remove Built Data: what was got online for the map does not come back", function () {
    this.timeout(60000);
    let O: any, T: any, A: any, W: any, P: any, rix: any;
    const R = { whole: true, item: 9, items: [9], ids: () => [1], node: () => ({ rows: [] }), cited: () => null, read: () => false, from: () => "", away: () => false };
    const lists = async (): Promise<string[]> => Array.from((await O.wvOlLists(P, rix, { has: () => false }, { stop: false }, null)).values(), (l: any) => l.from);
    const total = async (): Promise<number> => {
        const t = new T.WvConnTotals(P, () => {});
        t.want("size", R, [0]);
        for (let i = 0; i < 200 && t.busy; i++) await new Promise((r) => setTimeout(r, 5));
        return t.value(R, 0);
    };

    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); }, under = (d: string): string[] => Array.from(files.keys()).filter((p) => p.startsWith(d + "/"));
        set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop(), parent: (p: string) => p.replace(/\/[^/]*$/, "") });
        set("IOUtils", { exists: async (p: string) => files.has(p) || under(p).length > 0, readUTF8: async (p: string) => files.get(p), getChildren: async (d: string) => under(d), stat: async () => ({ lastModified: 7 }) });
        set("Zotero", { locale: "en-US", Prefs: { get: (k: string) => (k === "weavero.adsTrial" ? true : undefined) }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" }, Items: { get: (id: number) => ({ id, isRegularItem: () => true, getAttachments: () => [] }) } });
        set("Services", any); set("Components", any);
        O = await import("../../src/modules/online-lists");
        T = await import("../../src/modules/work-totals");
        A = await import("../../src/modules/ads");
        W = await import("../../src/lib/work-totals");
        const { citedByMethods } = await import("../../src/modules/cited-by"), I = await import("../../src/lib/ref-match");
        rix = I.wvRefIndexNew();
        I.wvRefIndexPut(rix, { id: 1, lib: 1, pdf: false, itemType: "journalArticle", date: "2001", DOI, title: "The invented paper of the list", first: "Quill" } as any);
        class Host {}
        Object.defineProperties(Host.prototype, citedByMethods as any);
        P = Object.assign(new (Host as any)(), { _wvCbOaAuto: () => false, _wvOaHoldNow: () => null, _wvCbOnlineDoi: () => DOI, _wvCbOaRecord: () => null, _wvCbOaReady: async () => {},
            async _wvSlSteps(g: any) { let r = g.next(); while (!r.done) r = g.next(); return r.value; } });
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => { files.clear(); O.wvOlDrop(); T.wvWtDrop(); A.wvAdDrop(); });

    for (const [what, file, doc, read, has, none] of [
        ["OpenAlex's lists", "lists.jsonlz4", () => LIST, lists, ["openalex"], []],
        ["SciX's lists", "ads/lists.jsonlz4", () => LIST, lists, ["ads"], []],
        ["the numbers of citations", "totals.jsonlz4", () => JSON.stringify(W.wvWtDoc(new Map([[DOI, { n: 7, day: TODAY }]]))), total, 7, -1],
    ] as Array<[string, string, () => string, () => Promise<unknown>, unknown, unknown]>) it(what + ", read by a map while the files are going", async () => {
        files.set(DIR + file, doc());
        expect(await read(), "fixture").to.deep.equal(has);
        const free = await P._wvCbReset();
        await read();
        files.clear();
        free();
        expect(await read()).to.deep.equal(none);
    });
    it("a load that waits for the end of the cleaning goes on in the new state: it is not one of before", async () => {
        const free = await P._wvCbReset(), at: number[] = [];
        const waits = P._wvCbHold.then(() => at.push(P._wvCbEpoch));
        free();
        await waits;
        expect(at).to.deep.equal([P._wvCbEpoch]);
        expect(P._wvCbHold).to.equal(null);
    });
});
