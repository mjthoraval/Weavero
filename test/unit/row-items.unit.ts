// What a row of the collections pane holds, known before Zotero's search (bmfast, MJT 2026-12-29 09:39).
import { expect } from "chai";
import { wvCollIDs, wvInOrder, wvRowFill, wvRowOrderKeep, wvRowPlain } from "../../src/lib/row-items";

type It = Parameters<typeof wvCollIDs>[1] extends (id: number) => infer R ? Exclude<R, false | undefined> : never;
const item = (id: number, kind: "paper" | "note" | "file" | "link", kids: { files?: number[]; notes?: number[]; anns?: number[] } = {}, parentItemID: number | false = false): It => ({
    id, parentItemID,
    isAttachment: () => kind === "file" || kind === "link", isFileAttachment: () => kind === "file", isNote: () => kind === "note",
    getAttachments: () => { if (kind === "file" || kind === "link") throw new Error("not on an attachment"); return kids.files || []; },
    getNotes: () => { if (kind === "note") throw new Error("not on a note"); return kids.notes || []; },
    getAnnotations: () => { if (kind !== "file") throw new Error("only on a file"); return kids.anns || []; },
});
const coll = (items: It[]) => ({ getChildItems: () => items, getChildCollections: () => [] });

describe("lib/row-items", () => {
    const world = [item(1, "paper", { files: [10, 11], notes: [12] }), item(2, "note", { files: [20] }), item(3, "file", { anns: [30, 31] }), item(4, "link"),
        item(10, "file", { anns: [100] }, 1), item(11, "link", {}, 1), item(20, "file", {}, 2)];
    const of = (id: number) => world.find((x) => x.id === id);

    it("a collection's items, their attachments and notes, their files' annotations, in the order of the ids", () => {
        expect(wvCollIDs([coll([world[2], world[0], world[1], world[3]])], of)).to.deep.equal([1, 2, 3, 4, 10, 11, 12, 20, 30, 31, 100]);
        expect(wvCollIDs([coll([])], of)).to.deep.equal([]);
    });
    it("a paper in two of the collections once; a child filed by itself is not an item of the list", () => {
        expect(wvCollIDs([coll([world[3]]), coll([world[3], world[4]])], of)).to.deep.equal([4]);
    });
    it("an attachment Zotero has not loaded: no answer, never a short one", () => {
        expect(() => wvCollIDs([coll([item(5, "paper", { files: [99] })])], of)).to.throw();
    });
    it("in the last order shown: the same ids, the new ones at the end, the gone ones out", () => {
        expect(wvInOrder([1, 2, 3, 4, 5], [4, 9, 2, 1])).to.deep.equal([4, 2, 1, 3, 5]);
        expect(wvInOrder([1, 2], [])).to.deep.equal([1, 2]);
        expect(wvInOrder([], [1])).to.deep.equal([]);
    });
    it("a filter on the row: not plain", () => {
        expect(wvRowPlain({})).to.equal(true);
        expect(wvRowPlain({ searchText: "", tags: new Set() })).to.equal(true);
        expect(wvRowPlain({ searchText: "x" })).to.equal(false);
        expect(wvRowPlain({ tags: new Set(["x"]) })).to.equal(false);
        expect(wvRowPlain({ advancedSearch: {} })).to.equal(false);
    });

    describe("handed to Zotero", () => {
        let asked: number, had: unknown;
        const G = globalThis as unknown as { Zotero?: unknown };
        const row = (id: string) => ({ id, type: "library", searchText: "", _cachedResults: null as number[] | null, getSearchResults: async () => { asked++; await null; return [1, 2, 7000]; } });
        const all = Array.from({ length: 1000 }, (_x, i) => ({ level: 0, ref: { id: 1000 - i } }));
        beforeEach(() => {
            asked = 0; had = G.Zotero;
            G.Zotero = { debug: () => {}, Prefs: { get: () => false }, Items: { get: () => false }, Libraries: { get: () => false } };
        });
        afterEach(() => { G.Zotero = had; });

        it("a big list seen before: the search's answer in the order it had, on the new row Zotero makes at a rebuild too", async () => {
            const r = row("L1"), again = row("L1"), other = row("L2");
            wvRowOrderKeep(r, [...all, { level: 1, ref: { id: 7000 } }]);
            for (const x of [r, again, other]) await wvRowFill(x);
            expect([r._cachedResults, again._cachedResults, other._cachedResults, asked]).to.deep.equal([[2, 1, 7000], [2, 1, 7000], null, 2]);
        });
        it("a small or a filtered list is not kept: Zotero's own call searches", async () => {
            const small = row("L3"), filtered = { ...row("L4"), searchText: "x" };
            wvRowOrderKeep(small, all.slice(1)); wvRowOrderKeep(filtered, all);
            filtered.searchText = "";
            await wvRowFill(small); await wvRowFill(filtered);
            expect([small._cachedResults, filtered._cachedResults, asked]).to.deep.equal([null, null, 0]);
        });
        it("a quick search made while it searches: that answer is not handed on", async () => {
            const r = row("L5");
            wvRowOrderKeep(r, all);
            const p = wvRowFill(r);
            r.searchText = "x";
            await p;
            expect(r._cachedResults).to.equal(null);
        });
        it("a search that fails is left to Zotero's own call", async () => {
            const r = { ...row("L6"), getSearchResults: async () => { throw new Error("too many SQL variables"); } };
            wvRowOrderKeep(r, all);
            await wvRowFill(r);
            expect(r._cachedResults).to.equal(null);
        });
    });
});
