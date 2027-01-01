// src/modules/list-totals.ts run in Node over an invented OpenAlex: when the lists of the item pane ask how often their papers are
// cited in all, and what they say meanwhile (MJT 2026-12-31 06:40, option A of the citation numbers). Invented works only.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

describe("modules/list-totals -- how often the papers of a list are cited in all", function () {
    this.timeout(60000);
    let L: any, T: any, P: any, urls: string[] = [], auto = true, fails = false, off = false;
    const doi = (n: number): string => "10.5555/wv-lt" + n;
    /** A list of the papers `ns`; 0: one without a DOI. */
    const tot = (ns: number[], o: object = {}): any => ({ rows: ns, keys: (n: number) => (n ? [doi(n)] : []), ask: true, list: "references", ...o });
    const now = (item: number, t: any): any => L.wvLtNow(P, item, t);
    const press = (item: number, t: any): void => { L.wvLtPress(P, item, t); };
    /** The list of `item` is on the screen in that order: what is missing is looked for. How many requests that was. */
    const show = async (item: number, t: any): Promise<number> => { const was = urls.length; if (now(item, t).todo) await L.wvLtRun(P, item, t); return urls.length - was; };

    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
        set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop() });
        set("IOUtils", { exists: async () => false, getChildren: async () => [] });
        set("Zotero", { locale: "en-US", Prefs: { get: (k: string) => (off && /sources\.openalex$/.test(k) ? false : undefined) }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" }, Items: { get: (id: number) => ({ id }) } });
        set("Services", any); set("Components", any);
        T = await import("../../src/modules/work-totals");
        L = await import("../../src/modules/list-totals");
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => {
        T.wvWtDrop(); L.wvLtDrop();
        urls = []; auto = true; fails = false; off = false;
        // Paper n is cited n times; OpenAlex does not have those from 900 on.
        P = { _wvCbOaAuto: () => auto && !off, _wvOaHoldNow: () => null, _wvCbDiskOk: () => false, _wvCbOnlineDoi: () => "", _wvCbOaRecord: () => null, _wvCbOaReady: async () => {},
            _wvCbOaGet: async (url: string) => {
                urls.push(url);
                if (fails) throw new Error("invented");
                const ns = Array.from(decodeURIComponent(url).matchAll(/wv-lt(\d+)/g), (m) => Number(m[1])).filter((n) => n < 900);
                return { meta: { count: ns.length }, results: ns.map((n) => ({ id: "https://openalex.org/W" + n, doi: "https://doi.org/" + doi(n), cited_by_count: n })) };
            } };
    });

    it("one request for up to 100 papers, then nothing more for the same paper; the next paper asks for what is not known yet", async () => {
        const many = tot(Array.from({ length: 66 }, (_x, i) => i + 1));
        expect(now(1, many).busy).to.equal(true);
        expect(await show(1, many)).to.equal(1);
        expect(now(1, many)).to.include({ busy: false, some: true, failed: "" });
        expect(L.wvLtOf(many, 12).n).to.equal(12);
        expect(await show(1, many)).to.equal(0);
        expect(await show(2, tot([12, 80]))).to.equal(1);
        expect(urls[1]).to.match(/filter=doi:10\.5555\/wv-lt80&/);
        expect(await show(3, tot(Array.from({ length: 250 }, (_x, i) => i + 100)))).to.equal(3);
    });

    it("“ask automatically” off: nothing by itself, the paper in front on the click alone, not the next one", async () => {
        auto = false;
        const a = tot([1, 2]), b = tot([3]);
        expect(await show(1, a)).to.equal(0);
        expect(now(1, a)).to.include({ busy: false, some: false });
        expect(L.wvLtWhy(P, 1, a, 1)).to.equal("click");
        press(1, a);
        expect(await show(1, a)).to.equal(1);
        expect(L.wvLtOf(a, 2).n).to.equal(2);
        expect(await show(2, b)).to.equal(0);
        // The click was for that time: other papers in the same list later wait for another one.
        expect(await show(1, tot([1, 2, 4]))).to.equal(0);
    });

    it("Built Data removed since the last list: the first click asks all the same", async () => {
        auto = false;
        const a = tot([1, 2]);
        await show(1, a);
        P._wvCbEpoch = 1;
        press(1, a);
        expect(await show(1, a)).to.equal(1);
        expect(L.wvLtOf(a, 2).n).to.equal(2);
        P._wvCbEpoch = 0;
    });

    it("OpenAlex turned off: never asked, not on a click either", async () => {
        off = true;
        const a = tot([1]);
        press(1, a);
        expect(await show(1, a)).to.equal(0);
        expect(L.wvLtWhy(P, 1, a, 1)).to.equal("off");
    });

    it("no answer: not again by itself for that paper; the click asks again; another paper is asked for", async () => {
        fails = true;
        const a = tot([1, 2]);
        expect(await show(1, a)).to.equal(1);
        expect(now(1, a)).to.include({ busy: false, some: false });
        expect(L.wvLtWhy(P, 1, a, 1)).to.equal("failed");
        expect(await show(1, a)).to.equal(0);
        expect(await show(2, tot([5]))).to.equal(1);
        fails = false;
        press(1, a);
        expect(await show(1, a)).to.equal(1);
        expect(L.wvLtOf(a, 1).n).to.equal(1);
    });

    it("not known is not 0: no DOI, or OpenAlex does not have it; neither is asked for again", async () => {
        const a = tot([0, 950, 1]);
        await show(1, a);
        expect([L.wvLtOf(a, 0), L.wvLtOf(a, 950)]).to.deep.equal([null, null]);
        expect([L.wvLtWhy(P, 1, a, 0), L.wvLtWhy(P, 1, a, 950)]).to.deep.equal(["nodoi", "none"]);
        expect(await show(1, a)).to.equal(0);
    });

    it("the same paper in two windows: one request", async () => {
        const a = tot([1, 2]), was = urls.length;
        await Promise.all([L.wvLtRun(P, 1, a), L.wvLtRun(P, 1, tot([1, 2]))]);
        expect(urls.length - was).to.equal(1);
    });

    it("a list that brings its own numbers asks nothing, and gives them their day", async () => {
        const c = tot([7, 8], { ask: false, list: "citing", gave: (n: number) => (n === 7 ? { n: 41, day: "2026-12-30" } : null) });
        expect(await show(1, c)).to.equal(0);
        expect(L.wvLtOf(c, 7)).to.deep.equal({ n: 41, day: "2026-12-30" });
        expect(L.wvLtOf(c, 8)).to.equal(null);
        expect(L.wvLtWhy(P, 1, c, 8)).to.equal("list");
    });
});
