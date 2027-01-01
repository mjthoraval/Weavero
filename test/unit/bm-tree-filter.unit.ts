import { assert } from "chai";
import { wvBmTreeFilter } from "../../src/lib/bm-tree-filter";

describe("a search in the bookmark tree (lib/bm-tree-filter.ts)", () => {
    const tree = [
        { id: "F", type: "folder", name: "Methods", children: [{ id: "a", label: "p. 3" }, { id: "G", type: "folder", name: "Setup", children: [{ id: "b", label: "p. 4" }] }] },
        { id: "E", type: "folder", name: "Empty", children: [] },
        { id: "c", label: "Methods of others" },
    ];
    const got = (q: string, chip: ((n: { id: string }) => boolean) | null = null) => { const r = wvBmTreeFilter(tree, q, chip); return [[...r.visible].sort().join(""), [...r.dimmed].sort().join("")]; };
    it("a folder found by its name, with all it holds", () => assert.deepEqual(got("methods"), ["FGabc", ""]));
    it("a bookmark: its folders, dimmed", () => assert.deepEqual(got("p. 4"), ["FGb", "FG"]));
    it("a folder in a folder: the outer one dimmed", () => assert.deepEqual(got("setup"), ["FGb", "F"]));
    it("an empty folder by its name", () => assert.deepEqual(got("empty"), ["E", ""]));
    it("a label stored as a number", () => assert.deepEqual([...wvBmTreeFilter([{ id: "n", label: 2024 }], "20", null).visible], ["n"]));
    it("found by the name shown, not by the stored one it had before", () => {
        const now = (n: { id: string }) => (n.id === "c" ? "Drops" : null), by = (q: string) => [...wvBmTreeFilter(tree, q, null, now).visible].join("");
        assert.deepEqual([by("drops"), by("of others"), by("p. 3")], ["c", "", "aF"]);
    });
    it("nothing found", () => assert.deepEqual(got("zz"), ["", ""]));
    it("chips choose among what the folder found holds, and folders are dimmed", () => {
        assert.deepEqual(got("methods", (n) => n.id === "a"), ["Fa", "F"]);
        assert.deepEqual(got("empty", () => true), ["", ""]);
        assert.deepEqual(got("", (n) => n.id === "b"), ["FGb", "FG"]);
    });
});
