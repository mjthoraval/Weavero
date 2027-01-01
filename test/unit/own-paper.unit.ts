// What the items filter judges again after a change (lib/own-paper.ts). In Zotero: test/filter-own-paper.spec.js.
import { expect } from "chai";
import { wvMoreChanged, wvNoticeItems, wvPaperRows, wvVerdictsAfter, WV_OWN_MAX } from "../../src/lib/own-paper";
import type { WvPaperRow } from "../../src/lib/own-paper";
import { wvFilterOwnPaper } from "../../src/modules/filter-facets";

type Kind = "paper" | "file" | "link" | "note" | "ann";
const row = (id: number, kind: Kind, parentItemID: number | false = false, kids: { files?: number[]; notes?: number[]; anns?: number[] } = {}): WvPaperRow => ({
    id, parentItemID,
    isRegularItem: () => kind === "paper", isFileAttachment: () => kind === "file",
    getAttachments: (all) => { if (kind !== "paper") throw new Error("not a paper"); return (kids.files || []).filter((x) => all || x !== 13); },   // 13 is in the trash
    getNotes: () => { if (kind !== "paper") throw new Error("not a paper"); return kids.notes || []; },
    getAnnotations: () => { if (kind !== "file") throw new Error("only on a file"); return (kids.anns || []).map((n) => ({ id: n })); },
});
const world = [row(1, "paper", false, { files: [10, 11, 13], notes: [12] }), row(10, "file", 1, { anns: [100, 101] }), row(11, "link", 1), row(12, "note", 1), row(13, "file", 1, { anns: [102] }),
    row(100, "ann", 10), row(101, "ann", 10), row(102, "ann", 13), row(2, "paper"), row(3, "file", false, { anns: [103] }), row(103, "ann", 3), row(4, "note"), row(5, "file", 4), row(6, "paper", false, { files: [66] })];
const get = (id: number) => world.find((x) => x.id === id);
const rows = (...ids: number[]) => { const s = wvPaperRows(ids, get); return s && Array.from(s).sort((a, b) => a - b); };

describe("lib/own-paper", () => {
    it("a change of any row of a paper: the whole paper, its trashed file too", () => {
        for (const id of [1, 10, 12, 13, 101, 102]) expect(rows(id), String(id)).to.deep.equal([1, 10, 11, 12, 13, 100, 101, 102]);
    });
    it("two papers; a file or a note of its own; an image in a note", () => {
        expect(rows(2, 100)).to.deep.equal([1, 2, 10, 11, 12, 13, 100, 101, 102]);
        expect(rows(103)).to.deep.equal([3, 103]);
        expect(rows(4)).to.deep.equal([4]);
        expect(rows(5)).to.deep.equal([4, 5]);
    });
    it("an item, or a file of the paper, Zotero does not know: cannot be told", () => {
        expect(rows(99)).to.equal(null);
        expect(rows(6)).to.equal(null);
    });
    it("the items a notice names; one that can move another item's answer names none", () => {
        const table: [string, string, (number | string)[] | null, number[] | null][] = [
            ["modify", "item", [1, 2], [1, 2]], ["add", "item", ["3"], [3]], ["redraw", "item", [1], [1]], ["modify", "item-tag", ["7-12", "8-12"], [7, 8]], ["remove", "item-tag", ["7-12"], [7]],
            ["trash", "item", [1], null], ["delete", "item", [1], null], ["delete", "tag", [1], null], ["modify", "collection", [1], null], ["add", "collection-item", ["1-2"], null], ["modify", "search", [1], null],
            ["modify", "item", [], null], ["modify", "item", null, null], ["modify", "item", ["x"], null], ["modify", "item", Array.from({ length: WV_OWN_MAX + 1 }, (_, i) => i + 1), null],
        ];
        for (const [ev, type, ids, want] of table) expect(wvNoticeItems(ev, type, ids), ev + " " + type).to.deep.equal(want);
    });
    it("the items changed since: one set, added to in place; anything, once one cannot be told or they are too many", () => {
        const a = wvMoreChanged(undefined, [1, 2]);
        expect(wvMoreChanged(a, [2, 3])).to.equal(a);
        expect(Array.from(a || [])).to.deep.equal([1, 2, 3]);
        expect(wvMoreChanged(a, null)).to.equal(null);
        expect(wvMoreChanged(null, [4])).to.equal(null);
        let s: Set<number> | null | undefined;
        for (let i = 1; i <= WV_OWN_MAX; i++) s = wvMoreChanged(s, [i]);
        expect(s && s.size).to.equal(WV_OWN_MAX);
        expect(wvMoreChanged(s, [WV_OWN_MAX + 1])).to.equal(null);
    });
    it("a filter on a user's name looks beyond the paper: a sync renames the user and says nothing", () => {
        const on = (g: Record<string, unknown>) => wvFilterOwnPaper({ groups: [g] });
        expect(on({ itemType: ["book"] })).to.equal(true);
        for (const k of ["addedBy", "annotationAuthor"]) for (const f of [k, k + "Exclude"]) {
            expect(on({ [f]: ["Wv Bakelo"] }), f).to.equal(false);
            expect(on({ itemType: ["book"], [f]: ["Wv Bakelo"] }), f + " with another").to.equal(false);
        }
    });
    it("the answers after a change: the paper's go from all three, the others stay; all go when the filter looks further, or data is missing", () => {
        const v = (own: boolean) => { const m = () => new Map<number, unknown>([[1, true], [2, false], [100, true], [103, true]]); return { sig: "s", own, map: m(), match: m(), desc: m() }; };
        const a = v(true);
        expect(wvVerdictsAfter(a, [10], get)).to.equal(a);
        for (const m of [a.map, a.match, a.desc]) expect(Array.from(m.keys())).to.deep.equal([2, 103]);
        expect(wvVerdictsAfter(v(false), [10], get)).to.equal(null);
        expect(wvVerdictsAfter(v(true), null, get)).to.equal(null);
        expect(wvVerdictsAfter(v(true), [99], get)).to.equal(null);
        expect(wvVerdictsAfter(v(true), [1], () => { throw new Error("not loaded"); })).to.equal(null);
        expect(wvVerdictsAfter(null, [1], get)).to.equal(null);
    });
});
