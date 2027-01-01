// Node-tier unit tests for src/lib/bm-transfer.ts: bookmark trees between a
// document's list and the library's. In Zotero: test/bookmark-transfer.spec.js.
import { expect } from "chai";
import { wvBmForDocument, wvBmForLibrary, wvBmMoveOnce, wvBmSplitFolder, type WvBmNode, type WvBmSection } from "../../src/lib/bm-transfer";

interface Rec extends WvBmNode { id?: string; name?: string; label?: string; children?: Rec[] }
const DOC = { libraryID: 5, itemKey: "DOCUMENT" };
const L = (label: string): Rec => ({ type: "page", label });
const G = (label: string): Rec => ({ type: "url", label });
const F = (name: string, ...children: Rec[]): Rec => ({ type: "folder", id: "id-" + name, name, children });
const sectionOf = (n: WvBmNode): WvBmSection => (n.type === "url" ? "global" : "local");
const copy = (f: Rec): Rec => ({ ...f, id: f.id + "-2" });
const shape = (n: Rec | null): unknown => (n && (n.type === "folder" ? { [n.name as string]: (n.children || []).map(shape) } : n.label));
const split = (f: Rec) => { const r = wvBmSplitFolder(f, sectionOf, copy); return [shape(r.local), shape(r.global)]; };

describe("bm-transfer: one move of a bookmark at a time", () => {
    it("the second while the first is under way does nothing; another bookmark, a copy, and a move after it (failed too) go on", async () => {
        const done: string[] = [];
        let free = () => {};
        const held = new Promise<void>((r) => { free = r; }), move = (what: string, wait?: Promise<void>) => async () => { await wait; done.push(what); };
        const first = wvBmMoveOnce("a", move("first", held));
        await wvBmMoveOnce("a", move("second"));
        await wvBmMoveOnce("b", move("another"));
        await wvBmMoveOnce("", move("a copy"));
        expect(done).to.deep.equal(["another", "a copy"]);
        free(); await first;
        const failed = await wvBmMoveOnce("a", () => Promise.reject(new Error("WV-TEST"))).then(() => "", (e: Error) => e.message);
        await wvBmMoveOnce("a", move("after"));
        expect([failed, ...done]).to.deep.equal(["WV-TEST", "another", "a copy", "first", "after"]);
    });
});

describe("bm-transfer: a folder divided over the two sections", () => {
    it("one kind only: the folder itself, whole, in its section", () => {
        expect(split(F("A", G("1"), F("B", G("2")), G("3")))).to.deep.equal([null, { A: ["1", { B: ["2"] }, "3"] }]);
        expect(split(F("A", L("1"), F("B", L("2"))))).to.deep.equal([{ A: ["1", { B: ["2"] }] }, null]);
    });
    it("both kinds: two folders of one name, the order kept in each, at every level", () => {
        expect(split(F("A", L("1"), G("2"), F("B", G("3"), L("4"), G("5")), L("6"), F("C", G("7")), G("8")))).to.deep.equal([
            { A: ["1", { B: ["4"] }, "6"] },
            { A: ["2", { B: ["3", "5"] }, { C: ["7"] }, "8"] },
        ]);
    });
    it("no two folders share an id, and each carries its section", () => {
        const r = wvBmSplitFolder(F("A", L("1"), F("B", G("3"), L("4"))), sectionOf, copy);
        const ids: string[] = [];
        const walk = (n: Rec, s: string) => {
            if (n.type !== "folder") return;
            expect(n._section).to.equal(s); ids.push(n.id as string);
            (n.children || []).forEach(c => walk(c, s));
        };
        walk(r.local as Rec, "local"); walk(r.global as Rec, "global");
        expect(new Set(ids).size).to.equal(4);
    });
    it("an empty folder is local; an empty subfolder stays once, beside what there is", () => {
        expect(split(F("A"))).to.deep.equal([{ A: [] }, null]);
        expect(split(F("A", F("E"), G("1")))).to.deep.equal([null, { A: [{ E: [] }, "1"] }]);
        expect(split(F("A", F("E", F("E2")), G("1"), L("2")))).to.deep.equal([{ A: [{ E: [{ E2: [] }] }, "2"] }, { A: ["1"] }]);
    });
    it("a subfolder with empty folders only goes with what there is, marked at every level", () => {
        const r = wvBmSplitFolder(F("A", F("E", F("E2")), G("1")), sectionOf, copy);
        expect([shape(r.local), shape(r.global)]).to.deep.equal([null, { A: [{ E: [{ E2: [] }] }, "1"] }]);
        const e = ((r.global as Rec).children as Rec[])[0];
        expect([e._section, (e.children as Rec[])[0]._section]).to.deep.equal(["global", "global"]);
    });
});

describe("bm-transfer: the source of a place", () => {
    it("to the library: every place names its document, a source already there is kept, other records have none", () => {
        const f = F("A", L("1"), F("B", { type: "text" }, { type: "position" }), { type: "page", srcLibraryID: 1, srcItemKey: "ANOTHER1" },
            { type: "url", srcLibraryID: 5, srcItemKey: "DOCUMENT" });
        f._section = "local"; (f.children as Rec[])[1]._section = "local";
        wvBmForLibrary(f, DOC);
        const [a, b, c, d] = f.children as Rec[];
        for (const n of [a, ...(b.children as Rec[])]) expect([n.srcLibraryID, n.srcItemKey]).to.deep.equal([5, "DOCUMENT"]);
        expect(c.srcItemKey).to.equal("ANOTHER1");
        expect(d).to.deep.equal({ type: "url" });
        expect(f).to.not.have.property("_section");
        expect(b).to.not.have.property("_section");
    });
    // joinrev141 (2026-12-23): the group's ID stayed (lib/bm-groupkey.ts stamps it at every write), and brought the library back at the next start.
    it("a source goes whole, its group with it", () => {
        const src = { srcLibraryID: 5, srcItemKey: "DOCUMENT", srcGroupID: 77, wvSrcLibHint: 3 };
        const back: Rec = { type: "page", ...src }, out: Rec = { type: "url", ...src }, other: Rec = { type: "page", ...src, srcItemKey: "ANOTHER1" };
        wvBmForDocument(back, DOC); wvBmForLibrary(out, DOC); wvBmForDocument(other, DOC);
        expect([back, out]).to.deep.equal([{ type: "page" }, { type: "url" }]);
        expect(other.srcGroupID).to.equal(77);
    });
    it("back to the document: only the source that names this document goes", () => {
        const f = F("A", { type: "page", srcLibraryID: 5, srcItemKey: "DOCUMENT" }, F("B", { type: "text", srcLibraryID: 5, srcItemKey: "DOCUMENT" }),
            { type: "page", srcLibraryID: 6, srcItemKey: "DOCUMENT" });
        wvBmForDocument(f, DOC);
        const [a, b, c] = f.children as Rec[];
        expect(a).to.deep.equal({ type: "page" });
        expect(b.children).to.deep.equal([{ type: "text" }]);
        expect(c.srcLibraryID).to.equal(6);
    });
});
