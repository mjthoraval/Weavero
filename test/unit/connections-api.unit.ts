// src/modules/connections-api.ts in Node: the few references a line shows are chosen without the words of all the others. Invented works only.
import { expect } from "chai";
import { wvConnPick } from "../../src/lib/conn-section";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis, STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], saved: Record<string, any> = {};

describe("modules/connections-api -- the rows of the references", function () {
    this.timeout(60000);
    let M: any, read = 0;
    const errors: unknown[] = [];
    before(async () => {
        for (const k of STUBS) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        for (const k of STUBS) Object.defineProperty(G, k, { value: any, configurable: true, writable: true });
        // Zotero says who wrote a reference each time its words are made: counted there.
        G.Zotero = {
            logError: (e: unknown) => { errors.push(e); }, debug: () => {}, ItemTypes: { getID: () => 1 }, CreatorTypes: { getID: () => { read++; return 1; } },
            Items: { getFirstCreatorFromData: (_t: number, l: Array<{ lastName: string }>) => l.map((c) => c.lastName).join(" and ") },
        };
        M = (await import("../../src/modules/connections-api")).connectionsApiMethods;
    });
    after(() => { for (const k of STUBS) { if (saved[k]) Object.defineProperty(G, k, saved[k]); else delete G[k]; } });
    beforeEach(() => { read = 0; errors.length = 0; });

    const rowsOf = (texts: unknown[], reader: object = { itemID: 5 }): any[] => M._wvConnReferences.value.call({
        _wvRefsSectionOn: () => true, _wvRefsLibCtx: () => reader,
        _wvRefsDocRows: () => ({ total: texts.length, rows: texts.map((text, i) => ({ i, entry: { get text() { if (text === null) throw new Error("no text"); return text; } }, hit: null, shown: true })) }),
    }, { id: 5 }, { win: {} }).rows;
    const LIST = Array.from({ length: 200 }, (_x, i) => "[" + (i + 1) + "] O. Quill, Z. Bee, Drops on a soft film. J. Fluid Mech. 12, 45-67 (" + (1801 + i) + ").");

    it("the newest three of 200 are chosen with no words made; their words are there when they are drawn", () => {
        const few = wvConnPick(rowsOf(LIST), 3);
        expect(few.map((r) => r.key)).to.deep.equal(["r199", "r198", "r197"]);
        expect(read, "words made for the choice").to.equal(0);
        expect(few.map((r) => r.cite)).to.deep.equal(["Quill and Bee 2000", "Quill and Bee 1999", "Quill and Bee 1998"]);
        expect(read, "words made for what is drawn").to.equal(3);
        expect(errors).to.deep.equal([]);
    });

    it("a row's year is the one its words say, before and after they are made", () => {
        const T = [LIST[0], "Quill, O. & Bee, Z. (2008b). Drops on a soft film. Invented University Press.", "See the report of the Invented Group, parts 2 and 3.", "Langmuir, 12, 45 (1990)."];
        const before = rowsOf(T).map((r) => r.year), rows = rowsOf(T), said = rows.map((r) => { const c = r.cite; return [c, r.year]; });
        expect(before).to.deep.equal(rows.map((r) => r.w.now.year));
        expect(said.map((x) => x[1])).to.deep.equal(before);
        expect(before).to.deep.equal([1801, 2008, 0, 0]);
    });

    it("the tab they came from is closed: a row drawn for the first time after that has its words, and its year", () => {
        let closed = false;
        const reader = new Proxy({ itemID: 5 }, { get: (t: any, k) => { if (closed) throw new TypeError("can't access dead object"); return t[k]; } }), rows = rowsOf(LIST.slice(0, 5), reader);
        expect(rows[0].cite).to.equal("Quill and Bee 1801");
        closed = true;
        expect(rows.map((r) => r.year)).to.deep.equal([1801, 1802, 1803, 1804, 1805]);
        expect(rows.map((r) => r.cite)).to.deep.equal([1801, 1802, 1803, 1804, 1805].map((y) => "Quill and Bee " + y));
        expect(errors).to.deep.equal([]);
    });

    it("a text that cannot be read has no year, and says so once", () => {
        const [r] = rowsOf([null]);
        expect([r.year, r.year]).to.deep.equal([0, 0]);
        expect(errors.length).to.equal(1);
    });
});
