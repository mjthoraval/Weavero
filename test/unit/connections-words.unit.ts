// src/modules/connections-words.ts in Node: when the map's words, the box beside a dot and the card say why what a paper cites is not known.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

describe("modules/connections-words -- why the references of a paper are not known", function () {
    this.timeout(60000);
    let M: any;
    const K = (size: string): any => ({ choice: { size }, lists: { why: () => "WHY" } });
    const R = (o: { from?: string; read?: boolean; empty?: boolean; ids?: number[] }): any => ({ from: () => o.from || "", read: () => !!o.read, empty: () => !!o.empty, node: () => ({ ids: o.ids || [] }) });
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        for (const k of STUBS) Object.defineProperty(G, k, { value: any, configurable: true, writable: true });
        M = await import("../../src/modules/connections-words");
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });

    it("a paper read with references: nothing", () => {
        expect(M.wvConnLack(K("mine"), R({ read: true, ids: [7] }), 0)).to.equal("");
    });
    it("a paper read whose PDF gave no reference: why, as for one that was not read", () => {
        expect(M.wvConnLack(K("mine"), R({ read: true, empty: true, ids: [7] }), 0)).to.equal("WHY");
        expect(M.wvConnLack(K("mine"), R({ ids: [7] }), 0)).to.equal("WHY");
    });
    it("a list that came from online: nothing, whatever the PDF gave", () => {
        expect(M.wvConnLack(K("shown"), R({ from: "openalex", read: true, empty: true, ids: [7] }), 0)).to.equal("");
    });
    it("a paper that is not in the library: why, whatever the sizes say", () => {
        expect(M.wvConnLack(K("mine"), R({}), 0)).to.equal("WHY");
        expect(M.wvConnLack(K("shown"), R({}), 0)).to.equal("WHY");
    });
});
