// src/modules/connections-papers.ts in Node: the papers around those in the center, when the table is older than the library. Invented works only.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

describe("modules/connections-papers -- the papers around the center", function () {
    this.timeout(60000);
    let Papers: any;
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        for (const k of STUBS) Object.defineProperty(G, k, { value: any, configurable: true, writable: true });
        Papers = await import("../../src/modules/connections-papers");
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    it("a paper erased since the table was made is none of those around the center, in no order", () => {
        const g = { n: 4, ids: [[7], [8], [9], []], at: new Map([[7, 0], [8, 1], [9, 2]]), outAt: new Map(), off: new Int32Array(5), to: new Int32Array(0), way: new Uint8Array(0) }, base = { s: new Float64Array(4), reach: new Int16Array(4), cited: new Int32Array(4), order: [1, 2, 3] };
        const round = (left: number[]): any => new Papers.WvConnRound({ _wvRefsIx: { items: new Map(left.map((id) => [id, { id }])) } }, [7], [7], "s", { of: new Map([[8, 1], [9, 2]]), none: new Set(), more: new Map() }, g, [0], [[]], [[]], base, new Map());
        expect(round([7, 8, 9]).base.order).to.deep.equal([1, 2, 3]);
        const R = round([7, 9]);
        expect(R.order).to.not.include(1);
        expect(R.base.order).to.deep.equal([2, 3]);
        expect(base.order, "what other rounds are made from stays").to.deep.equal([1, 2, 3]);
    });
});
