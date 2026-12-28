// Node-tier unit tests for src/lib/merge-order.ts: the order of the items in
// Zotero's merge pane (the in-Zotero guard is test/merge-newest.spec.js).
import { expect } from "chai";
import { wvMergeNativeOldestFirst, wvMergeNewestFirst, wvMergeWantedOrder, wvMergeSameOrder, wvMergeSameMembers } from "../../src/lib/merge-order";

const it3 = (name: string, dateAdded: string) => ({ name, dateAdded });
const names = (a: Array<{ name: string }>) => a.map((x) => x.name);

describe("lib/merge-order — wvMergeNativeOldestFirst()", () => {
    it("Zotero's order (oldest first) is recognised", () => {
        expect(wvMergeNativeOldestFirst([it3("a", "2024-01-01 10:00:00"), it3("b", "2025-06-01 10:00:00")])).to.equal(true);
    });
    it("a Zotero that already lists the newest first is left alone", () => {
        expect(wvMergeNativeOldestFirst([it3("b", "2025-06-01 10:00:00"), it3("a", "2024-01-01 10:00:00")])).to.equal(false);
    });
    it("one date for all, one item, none: nothing to turn round", () => {
        expect(wvMergeNativeOldestFirst([it3("a", "2024-01-01 10:00:00"), it3("b", "2024-01-01 10:00:00")])).to.equal(false);
        expect(wvMergeNativeOldestFirst([it3("a", "2024-01-01 10:00:00")])).to.equal(false);
        expect(wvMergeNativeOldestFirst([])).to.equal(false);
        expect(wvMergeNativeOldestFirst(null)).to.equal(false);
    });
});

describe("lib/merge-order — wvMergeNewestFirst()", () => {
    it("MJT's three items: the most recently added first", () => {
        const a = it3("2019", "2019-03-04 08:00:00"), b = it3("2023", "2023-11-20 17:45:12"), c = it3("2026", "2026-12-03 21:10:00");
        expect(names(wvMergeNewestFirst([a, b, c]))).to.deep.equal(["2026", "2023", "2019"]);
    });
    it("items added at the same second keep Zotero's order among themselves", () => {
        const a = it3("old", "2020-01-01 00:00:00"), b = it3("x", "2026-01-01 00:00:00"), c = it3("y", "2026-01-01 00:00:00");
        expect(names(wvMergeNewestFirst([a, b, c]))).to.deep.equal(["x", "y", "old"]);
    });
    it("a new array; the input is untouched", () => {
        const input = [it3("a", "2020-01-01 00:00:00"), it3("b", "2021-01-01 00:00:00")];
        const out = wvMergeNewestFirst(input);
        expect(out).to.not.equal(input);
        expect(names(input)).to.deep.equal(["a", "b"]);
    });
    it("a missing date sorts as the oldest", () => {
        expect(names(wvMergeNewestFirst([{ name: "none", dateAdded: null }, it3("b", "2021-01-01 00:00:00")]))).to.deep.equal(["b", "none"]);
    });
});

describe("lib/merge-order — wvMergeWantedOrder()", () => {
    const a = it3("a", "2020-01-01 00:00:00"), b = it3("b", "2021-01-01 00:00:00"), c = it3("c", "2022-01-01 00:00:00");
    it("on: newest first", () => {
        expect(names(wvMergeWantedOrder([a, b, c], true))).to.deep.equal(["c", "b", "a"]);
    });
    it("off: exactly Zotero's order", () => {
        expect(names(wvMergeWantedOrder([a, b, c], false))).to.deep.equal(["a", "b", "c"]);
    });
    it("on, but Zotero already newest first: Zotero's order", () => {
        expect(names(wvMergeWantedOrder([c, b, a], true))).to.deep.equal(["c", "b", "a"]);
    });
});

describe("lib/merge-order — wvMergeSameOrder() / wvMergeSameMembers()", () => {
    const a = {}, b = {}, c = {};
    it("order", () => {
        expect(wvMergeSameOrder([a, b], [a, b])).to.equal(true);
        expect(wvMergeSameOrder([a, b], [b, a])).to.equal(false);
        expect(wvMergeSameOrder([a], [a, b])).to.equal(false);
        expect(wvMergeSameOrder(null, [a])).to.equal(false);
    });
    it("members", () => {
        expect(wvMergeSameMembers([a, b], [b, a])).to.equal(true);
        expect(wvMergeSameMembers([a, b], [a, c])).to.equal(false);
        expect(wvMergeSameMembers([a, b], [a])).to.equal(false);
        expect(wvMergeSameMembers(null, [a])).to.equal(false);
        expect(wvMergeSameMembers([a], undefined)).to.equal(false);
    });
});
