// References in the library pane (modules/refs.ts), run in Node with Zotero stubbed:
// - the answers kept per reference text are one index's: another index object, even with the same seq, is asked again
//   (0aaab8a2f; its commit named ref-choices.spec.js and refs.spec.js, which stay green without it);
// - a window closed while its References look-up runs is not put back among the plugin's records, and a window's close
//   drops the records of the other windows closed before it (fe030db34; its commit named reader-leak.spec.js, whose
//   windows close with no look-up under way). Kept there, a closed window's whole document stays in memory.
import { expect } from "chai";
import type { WvRefIndex } from "../../src/lib/ref-match";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];
const saved: Record<string, any> = {};
let refsMethods: any, wvRefIndexNew: any, wvRefIndexPut: any;

const mk = (): any => { class P {} Object.defineProperties(P.prototype, refsMethods); return new (P as any)(); };

describe("modules/refs -- the library pane's records", function () {
    this.timeout(20000);

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/") }; G.IOUtils = {}; G.Components = {}; G.Services = {};
        G.Zotero = { debug: () => {}, Prefs: { get: () => undefined }, Libraries: { userLibraryID: 1 } };
        ({ refsMethods } = await import("../../src/modules/refs"));
        ({ wvRefIndexNew, wvRefIndexPut } = await import("../../src/lib/ref-match") as any);
    });

    after(() => { for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    it("a rebuilt index whose count is the old one's is asked again: never the old answer", () => {
        const p = mk();
        p._wvRcOf = () => null;
        p._wvRefsOrder = (_ix: any, ids: number[]) => ids;
        const text = "Plover, A. Tidal wading of imaginary birds. J. Invented Shores 12, 345 (2011). https://doi.org/10.5555/wv-guards-hit";
        const index = (id: number): WvRefIndex => {
            const ix = wvRefIndexNew();
            wvRefIndexPut(ix, { id, lib: 1, title: "Tidal wading of imaginary birds", DOI: "10.5555/wv-guards-hit", first: "Plover", date: "2011" });
            return ix;
        };
        const a = index(7), b = index(9);
        b.seq = a.seq;
        const self = { ids: [1] };
        const first = p._wvRefsMatchText(a, text, self, 1);
        expect(first && first.ids, "fixture: the reference is found").to.deep.equal([7]);
        expect(p._wvRefsMatchText(a, text, self, 1), "the same index: its answer kept").to.equal(first);
        const second = p._wvRefsMatchText(b, text, self, 1);
        expect(second && second.ids, "the new index's own answer").to.deep.equal([9]);
    });

    it("a look-up that ends after its window closed leaves no record of the window; a close drops the other closed ones", () => {
        const p = mk();
        p._wvRefsOnlineDoi = () => "";
        p._wvRefsLibProbes = new Map([[5, { att: 50, at: Date.now(), doi: "", busy: false }]]);
        const open = { closed: false }, closed = { closed: true };
        expect(p._wvRefsLibCtx({ id: 5 }, open), "fixture: an open window gets its record").to.include({ itemID: 50, _window: open });
        p._wvRefsLibCtxs.clear();
        expect(p._wvRefsLibCtx({ id: 5 }, closed), "a closed one gets none").to.equal(null);
        expect(p._wvRefsLibCtxs.size, "and is not kept").to.equal(0);

        const going = { closed: false };
        p._wvRefsLibCtxs = new Map<number, any>([[1, { _window: open }], [2, { _window: going }], [3, { _window: closed }], [4, { _window: null }]]);
        p._wvRefsReleaseWindow(going);
        expect([...p._wvRefsLibCtxs.keys()], "the open window's record alone").to.deep.equal([1]);
    });
});
