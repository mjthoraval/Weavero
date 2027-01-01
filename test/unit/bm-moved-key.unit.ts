import { assert } from "chai";
import { wvBmFollow, wvKeyMoved, wvKeyNow, type WvKeyMoves } from "../../src/lib/bm-moved-key";

describe("lib/bm-moved-key: a bookmark follows a converted annotation", () => {
    const all = () => true;
    const chain = (): WvKeyMoves => { const m: WvKeyMoves = new Map(); wvKeyMoved(m, 1, "A", "B"); wvKeyMoved(m, 1, "B", "C"); return m; };

    it("to the last key, of the same library only", () => {
        assert.equal(wvKeyNow(chain(), 1, "A", all), "C");
        assert.equal(wvKeyNow(chain(), 2, "A", all), "A");
        assert.equal(wvKeyNow(chain(), 1, "Z", all), "Z");
    });
    it("over a step never saved, and not to one that is not there yet", () => {
        assert.equal(wvKeyNow(chain(), 1, "A", (k) => k === "C"), "C");
        assert.equal(wvKeyNow(chain(), 1, "A", (k) => k === "B"), "B");
        assert.equal(wvKeyNow(chain(), 1, "A", () => false), "A");
    });
    it("a loop ends", () => {
        const m = chain();
        wvKeyMoved(m, 1, "C", "A");
        assert.equal(wvKeyNow(m, 1, "A", all), "C");
    });
    it("in folders too; other kinds and other bookmarks are left alone", () => {
        const tree = [
            { id: "1", type: "item", libraryID: 1, itemKey: "A" },
            { id: "f", type: "folder", children: [{ id: "2", type: "item", libraryID: 1, itemKey: "B" }, { id: "3", type: "item", libraryID: 1, itemKey: "Z" }] },
            { id: "4", type: "position", srcItemKey: "A" },
        ];
        assert.deepEqual(wvBmFollow(chain(), tree, all), [["1", { itemKey: "C" }], ["2", { itemKey: "C" }]]);
        assert.deepEqual(wvBmFollow(chain(), tree, all), [], "nothing left to do");
        assert.deepEqual(tree[2], { id: "4", type: "position", srcItemKey: "A" });
    });
});
