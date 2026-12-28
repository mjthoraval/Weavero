// src/modules/work-totals.ts run in Node over an invented OpenAlex: for which papers in the center it is asked again after it did not answer
// (review of 353, L2). Invented works only.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

describe("modules/work-totals -- after a failure, with several papers in the center", function () {
    this.timeout(60000);
    let T: any, P: any, asked = 0;
    const round = (items: number[]): any => ({ whole: true, item: items[0], items, ids: (i: number) => [i + 1], node: () => ({ rows: [] }), cited: () => null, away: () => false });
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
        set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop() });
        set("IOUtils", { exists: async () => false, getChildren: async () => [] });
        set("Zotero", { locale: "en-US", Prefs: { get: () => undefined }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" }, Items: { get: (id: number) => ({ id }) } });
        set("Services", any); set("Components", any);
        T = await import("../../src/modules/work-totals");
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    it("the same ones, in any order: never by itself; one more, or another one: once", async () => {
        T.wvWtDrop();
        P = { _wvCbOaAuto: () => true, _wvOaHoldNow: () => null, _wvCbDiskOk: () => false, _wvCbOnlineDoi: (it: { id: number }) => "10.5555/wv-total" + it.id, _wvCbOaRecord: () => null, _wvCbOaReady: async () => {}, _wvCbOaGet: async () => { asked++; throw new Error("invented"); } };
        const t = new T.WvConnTotals(P, () => {}), want = async (items: number[]): Promise<number> => {
            const was = asked;
            t.want("size", round(items), [0, 1]);
            for (let i = 0; i < 200 && t.busy; i++) await new Promise((r) => setTimeout(r, 5));
            return asked - was;
        };
        expect([await want([9]), await want([9]), await want([9, 8]), await want([9, 8]), await want([8, 9]), await want([7])]).to.deep.equal([1, 0, 1, 0, 0, 1]);
    });
});
