// Node-tier unit tests for src/lib/target-icons.ts: which colored icon an entry of a target menu gets.
import { expect } from "chai";
import { wvTargetIconUrl, wvTargetKind } from "../../src/lib/target-icons";

describe("lib/target-icons — the left pane's icons in a target menu", () => {
    const type = (n: number): string => ({ 1: "user", 5: "group", 9: "feed" } as Record<number, string>)[n] || "";
    it("My Library, a group, a collection; nothing for what is none of them", () => {
        expect(["L1", "L5", "C1", "C77"].map((id) => wvTargetKind(id, type))).to.deep.equal(["library", "library-group", "collection", "collection"]);
        expect(["L9", "L4", "", "S3", "L", "last-0", "C1x"].map((id) => wvTargetKind(id, type))).to.deep.equal(["", "", "", "", "", "", ""]);
    });
    it("each theme has its own drawing", () => {
        expect(wvTargetIconUrl("library-group", false)).to.equal("chrome://zotero/skin/collection-tree/16/light/library-group.svg");
        expect(wvTargetIconUrl("collection", true)).to.equal("chrome://zotero/skin/collection-tree/16/dark/collection.svg");
    });
});
