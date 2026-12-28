// "Ask OpenAlex for citing papers automatically" turned off, in Node over an invented OpenAlex (online357, 2026-12-27): what no longer goes
// without a press -- the published versions of Suggested's preprints, and the numbers of citations chosen before a restart. Invented works only.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services", "ChromeUtils", "Ci", "Cc", "Cu"], saved: Record<string, any> = {};

describe("OpenAlex not asked by itself: the switch off", function () {
    this.timeout(60000);
    let auto = false, asked: string[] = [], P: any;
    const rest = async (busy: () => boolean): Promise<void> => { for (let i = 0; i < 40 && (busy() || i < 10); i++) await new Promise((r) => setTimeout(r, 5)); };
    before(() => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
        for (const k of STUBS) set(k, any);
        set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop() });
        set("IOUtils", { exists: async () => false, getChildren: async () => [], read: async () => { throw Object.assign(new Error("none"), { name: "NotFoundError" }); } });
        P = { _wvCbOaAuto: () => auto, _wvOaHoldNow: () => null, _wvCbDiskOk: () => false, _wvCbOnlineDoi: (it: { id: number }) => "10.5555/wv-auto-" + it.id, _wvCbOaRecord: () => null, _wvCbOaReady: async () => {},
            _wvRefsPubChanged() {}, _wvCbIx: null, _wvCbOaGet: async (url: string) => { asked.push(decodeURIComponent(url)); return { results: [] }; } };
        set("Zotero", { locale: "en-US", Weavero: { plugin: P }, Prefs: { get: () => undefined }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" }, Items: { get: (id: number) => ({ id }) } });
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => { asked = []; });

    it("Suggested: after a press, its preprints are looked for only with the switch on, in one request", async () => {
        const { WvSgTabView } = await import("../../src/modules/suggested-view");
        const calc = { rows: [{ t: "Aldermoor 2023 Rims at rest. arXiv:2301.00001" }, { t: "Brissac 2019 Foam edges. J. Test Mech. 3, 11" }], texts: new Map() };
        const view = { calc, gone: false, win: {}, left: (l: unknown[]) => l, printed: (_c: unknown, r: { t: string }) => r.t, moved() {} };
        const after = async (on: boolean): Promise<number> => { auto = on; asked = []; await (WvSgTabView.prototype as any).askPublished.call(view, calc); await rest(() => false); return asked.length; };
        expect([await after(false), await after(true)]).to.deep.equal([0, 1]);
        expect(asked[0]).to.match(/2301\.00001/).and.not.match(/Aldermoor|Rims|Brissac/);
    });

    it("Cited in all, chosen before: after a restart nothing is asked by itself; a press asks, for this paper alone", async () => {
        const T: any = await import("../../src/modules/work-totals");
        const round = (item: number): any => ({ whole: true, item, items: [item], ids: (i: number) => [item * 10 + i], node: () => ({ rows: [] }), cited: () => null, away: () => false });
        auto = false;
        // Nothing of the session before is left but the choice: the window asks for its numbers as it is drawn.
        T.wvWtDrop();
        const t = new T.WvConnTotals(P, () => {}), want = async (item: number): Promise<number> => { const was = asked.length; t.want("size", round(item), [0, 1]); await rest(() => t.busy); return asked.length - was; };
        expect([await want(1), await want(2)], "by itself").to.deep.equal([0, 0]);
        expect(t.said("size", true).press, "a button instead").to.equal(true);
        t.press("size", round(2), [0, 1], () => {});
        await rest(() => t.busy);
        expect(asked, "pressed").to.have.length(1);
        expect(await want(3), "the next paper").to.equal(0);
        auto = true;
        expect(await want(4), "the switch on").to.equal(1);
    });
});
