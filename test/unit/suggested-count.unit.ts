// src/modules/suggested-base.ts, suggested-count.ts and set-lists.ts run for real in Node, on invented papers, over a file store in memory: a
// count of a set of papers that is stopped, at any moment, or a library that is not loaded yet (review of 2026-12-27, I1 and I2).
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {}, realNow = Date.now;
const files = new Map<string, string>(), run = (g: any): any => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };

describe("modules/suggested-count — a set of papers, counted", () => {
    let B: any, C: any;
    before(async function () {
        this.timeout(60000);   // the modules are compiled at the first import
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        const set = (k: string, value: unknown): void => { Object.defineProperty(G, k, { value, configurable: true, writable: true }); };
        set("PathUtils", { join: (...a: string[]) => a.join("/"), filename: (p: string) => p.split("/").pop() });
        const under = (d: string): string[] => Array.from(files.keys()).filter((p) => p.startsWith(d + "/"));
        set("IOUtils", { exists: async (p: string) => files.has(p) || under(p).length > 0, readUTF8: async (p: string) => files.get(p), getChildren: async (d: string) => under(d), stat: async () => ({ lastModified: 7 }) });
        set("Zotero", { locale: "en-US", Prefs: { get: () => undefined }, debug() {}, logError(e: unknown) { throw e; }, DataDirectory: { dir: "D" } });
        set("Services", any); set("Components", any);
        B = await import("../../src/modules/suggested-base");
        C = await import("../../src/modules/suggested-count");
    });
    after(() => { Date.now = realNow; for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => files.clear());

    describe("the papers of a collection whose library is not loaded yet", () => {
        // Collection 1 holds paper 11, its subcollection 2 paper 12, collection 3 paper 13. As Zotero's (collection.js getChildItems): it throws for items not loaded.
        let loaded: boolean, waits: number;
        const items = new Map([11, 12, 13].map((id) => [id, { lib: 2 }]));
        beforeEach(() => {
            loaded = false; waits = 0;
            const coll = (id: number, held: number[], subs: number[]): any => ({ id, key: "C" + id, name: "Invented " + id, libraryID: 2, getDescendents: () => subs.map((x) => ({ id: x })),
                getChildItems: () => { if (held.length && !loaded) throw new Error("Item " + held[0] + " not yet loaded"); return held; } });
            const all = [coll(1, [11], [2]), coll(2, [12], []), coll(3, [13], [])];
            G.Zotero.Collections = { get: (id: number) => all.find((c) => c.id === id), getByLibraryAndKey: (_l: number, k: string) => all.find((c) => c.key === k) || false };
            G.Zotero.Libraries = { userLibraryID: 1, get: (id: number) => id === 2 && { libraryID: 2, waitForDataLoad: async (type: string) => { expect(type).to.equal("item"); waits++; await Promise.resolve(); loaded = true; } } };
        });
        for (const [what, base, want] of [
            ["one", { kind: "collection", key: "C1" }, [11]], ["one, with its subcollections", { kind: "collection", key: "C1", sub: true }, [11, 12]],
            ["several", { kind: "collections", keys: ["C1", "C3"] }, [11, 13]], ["several, with their subcollections", { kind: "collections", keys: ["C1", "C3"], sub: true }, [11, 12, 13]],
        ] as Array<[string, any, number[]]>) it(what + ": waited for, then read", async () => {
            expect(await B.wvSgBaseItems({ lib: 2, ...base }, items)).to.deep.equal(want);
            expect(waits).to.equal(1);
        });
    });

    describe("stopped at any moment, then counted again", () => {
        // Papers 1 to 3, each with a DOI, a reference list and an answer of OpenAlex's on the disk; the similar works of two of them.
        const DOI = ["10.5555/wv-cnt-1", "10.5555/wv-cnt-2", "10.5555/wv-cnt-3"], base = { kind: "items", lib: 1, keys: ["K1", "K2", "K3"] };
        const work = (n: number): any => ({ id: "W" + n, doi: "10.5555/wv-w" + n, title: "Invented citing work number " + n, year: "2021", authors: ["Ada Quill"], pub: "" });
        const kept: Record<number, any[]> = { 1: [1, 2, 3].map(work), 2: [2, 3, 4].map(work), 3: [4, 5].map(work) };
        let P: any, X: any, me: { stop: boolean }, ticks: number, stopAt: number, clock: number, at: (n: number) => void;
        /** Where a count can be stopped: at each of its waits, and between two of its steps. */
        const tick = (): void => { ticks++; at(ticks); if (ticks === stopAt) me.stop = true; };
        const lib = (rix: any): any => ({ itemOf: (id: number) => rix.items.get(id), copiesOf: () => [], byDoi: (d: string) => Array.from(rix.byDOI.get(d) || []), userLib: 1, prefLib: 1 });
        const of = (c: any): string => JSON.stringify([c.rows, c.day, c.near, c.left]);
        const count = async (stop: number, was: any = null, b: any = base): Promise<any> => { me = { stop: false }; ticks = 0; stopAt = stop; return (await C.wvSgCalc(b, {}, me, was, {})).calc; };

        before(async function () {
            this.timeout(60000);
            const K = await import("../../src/lib/cited-keep"), S = await import("../../src/lib/suggest"), M = await import("../../src/modules/set-lists-made"), W = await import("../../src/modules/cited-by");
            X = { kept: () => { for (const d of DOI) files.set(W.wvCbKeptDir() + "/" + K.wvCkFile(d), "there"); },
                similar: () => files.set("D/weavero/suggested/similar.jsonlz4", JSON.stringify(S.wvSgKeptDoc({ papers: new Map([[DOI[0], { at: realNow(), ids: ["W2", "W8"] }], [DOI[1], { at: realNow(), ids: ["W8", "W9"] }]]), works: new Map([2, 8, 9].map((n) => ["W" + n, work(n)])), gone: new Set() } as any, realNow()))), M };
        });
        beforeEach(() => {
            C.wvSgForget();
            // Every look at the clock is late: a pause wherever one can be.
            clock = realNow(); Date.now = () => (clock += 20);
            at = () => {};
            const items = new Map(DOI.map((d, i) => [i + 1, { id: i + 1, lib: 1, dois: [d], first: "norwood", year: "2014", ct: "inventedpaper" + i, title: "Invented paper " + i, ord: i + 1, axs: [] }]));
            const rix = { seq: 1, items, byDOI: new Map(DOI.map((d, i) => [d, new Set([i + 1])])) }, ix = { seq: 1, recs: new Map([1, 2, 3].map((i) => [10 + i, { s: "ft:1:" + i, src: "ft", p: i, l: 1, g: 0, c: [] }])), rev: new Map() };
            P = { _wvCbOn: () => true, _wvCbLoad: async () => {}, _wvRefsIndexEnsure: async () => rix, _wvCbIx: ix, _wvRefsIx: rix, _wvSlLib: () => lib(rix), _wvRefsMatchText: () => null,
                _wvRefsItemLoad: async (id: number) => { tick(); return { id }; }, _wvCbKeptOf: async (it: { id: number }) => { tick(); return { works: kept[it.id], date: "2026-12-0" + it.id, part: false, unknown: false, at: realNow(), count: kept[it.id].length }; },
                _wvSlSteps: async (g: any, m: any) => { for (;;) { const r = g.next(); if (r.done) return r.value; tick(); if (m.stop) { g.return(undefined); return null; } } }, _wvSlIdle: async () => { tick(); },
                _wvSlState: (c: any, i: any, m: any, w: any, whole = true) => X.M.wvSlStateNow(P, c, i, m, w, whole), _wvSlHolds: (c: any, i: any, m: any, w: any) => X.M.wvSlHoldsNow(P, c, i, m, w),
                _wvSlEntries: async () => new Map([1, 2, 3].map((i) => [10 + i, { x: ["Lark 2001"], k: [["10.5555/wv-cited", "lark", "2001", "aninventedcitedwork", ""]] }])) };
            G.Zotero.Weavero = { plugin: P };
            G.Zotero.Items = { getIDFromLibraryAndKey: (_l: number, k: string) => Number(k.slice(1)), get: (id: number) => ({ id }) };
            G.Zotero.Libraries = { userLibraryID: 1, get: () => ({ libraryType: "user" }) };
        });
        afterEach(() => { Date.now = realNow; });

        it("the answers of OpenAlex kept on the disk are in the list the next time", async () => {
            X.kept(); X.similar();
            const whole = of(await count(0)), all = ticks;
            expect(JSON.parse(whole)[0].filter((r: any) => r.citing.length || r.near.length).map((r: any) => r.work.id).sort()).to.deep.equal(["W1", "W2", "W3", "W4", "W5", "W8", "W9"]);
            const wrong: number[] = [];
            for (let n = 1; n <= all; n++) { C.wvSgForget(); await count(n); if (of(await count(0)) !== whole) wrong.push(n); }
            expect(all).to.be.above(20);
            expect(wrong, "stopped at these of " + all + " moments").to.deep.equal([]);
        });
        it("answers that came after the first count, and an item that changed, too", async () => {
            const later = async (stop: number): Promise<{ c: any; n: number }> => {
                C.wvSgForget(); files.clear();
                P._wvRefsIx.seq = 1;
                const c = await count(0);
                X.kept(); X.similar();
                P._wvRefsIx.seq = 2;
                await count(stop, c);
                const n = ticks;
                return { c: stop ? await count(0, c) : c, n };
            };
            const { c, n: all } = await later(0), whole = of(c), wrong: number[] = [];
            expect(c.rows.filter((r: any) => r.citing.length)).to.have.length(5);
            for (let n = 1; n <= all; n++) if (of((await later(n)).c) !== whole) wrong.push(n);
            expect(wrong, "stopped at these of " + all + " moments").to.deep.equal([]);
        });
        it("an answer put in while another set is shown, or while the others are being merged", async () => {
            X.kept();
            const whole = of(await count(0));
            C.wvSgForget(); files.clear();
            const c = await count(0), a = (i: number): any => ({ works: kept[i + 1], date: "2026-12-0" + (i + 1), part: false, unknown: false, at: realNow(), count: kept[i + 1].length });
            C.wvSgAnswerIn(c, 0, a(0)); C.wvSgAnswerIn(c, 1, a(1));
            let put = false;
            ticks = 0;
            at = (n) => { if (!put && n === 5) { put = true; C.wvSgAnswerIn(c, 2, a(2)); } };
            await C.wvSgMerge(c, { stop: false }, {});
            expect(put).to.equal(true);
            expect(of(await count(0, c))).to.equal(whole);
        });
        it("nothing new: no second merge", async () => {
            X.kept(); X.similar();
            const c = await count(0), rows = c.rows;
            expect(await count(0, c)).to.equal(c);
            expect(c.rows).to.equal(rows);
        });

        it("the lists of a collection: the papers that cite them, the same", async function () {
            this.timeout(60000);
            const { setListsMethods } = await import("../../src/modules/set-lists"), L = await import("../../src/lib/set-lists");
            const own = Object.defineProperties({}, setListsMethods as PropertyDescriptorMap) as any;
            Object.assign(own, P, { _wvCbOnlineDoi: () => "10.5555/there" });
            const rix = P._wvRefsIx, set = run(L.wvSlSetSteps(P._wvCbIx, [1, 2, 3], lib(rix)));
            const fresh = (): any => ({ sig: "s", at: "", state: "", citing: true, set, lib: lib(rix), rix, refs: null, texts: new Map(), local: run(L.wvSlCitersSteps(P._wvCbIx, set, lib(rix))), online: new Map(), co: new Map(), citers: null, dois: [], came: 0, merged: 0 });
            const go = async (c: any, stop: number): Promise<boolean> => { me = { stop: false }; ticks = 0; stopAt = stop; return own._wvSlKept(c, me, null); };
            // Counted first with no answer on the disk, as a collection whose papers' Citing Papers are opened later.
            const later = async (stop: number): Promise<string> => {
                const c = fresh(), there = own._wvCbKeptOf;
                own._wvCbKeptOf = async () => null;
                await go(c, 0);
                own._wvCbKeptOf = there;
                if (stop) await go(c, stop);
                const said = await go(c, 0);
                expect(said).to.equal(true);
                return JSON.stringify(c.citers);
            };
            const whole = await later(0), all = ticks, wrong: number[] = [];
            expect(JSON.parse(whole)).to.have.length(5);
            for (let n = 1; n <= all; n++) if (await later(n) !== whole) wrong.push(n);
            expect(all).to.be.above(5);
            expect(wrong, "stopped at these of " + all + " moments").to.deep.equal([]);
        });
    });
});
