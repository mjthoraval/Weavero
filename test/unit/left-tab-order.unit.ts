// The left-pane tabs' order (src/lib/left-tab-order.ts; plan left-tabs-lock 2026-12-06, step 2).
import { expect } from "chai";
import {
    WV_LT_ORDER_DEFAULT, wvLtOrderParse, wvLtOrderApply, wvLtOrderMove, wvLtOrderPlace,
    wvLtOrderIsDefault, wvLtOrderString,
} from "../../src/lib/left-tab-order";

describe("left-tab-order", () => {
    it("the default order: Collections, Bookmarks, Feeds", () => {
        expect(WV_LT_ORDER_DEFAULT).to.deep.equal(["collections", "bookmarks", "feeds"]);
    });

    it("parse: empty or junk gives the default", () => {
        expect(wvLtOrderParse("")).to.deep.equal(WV_LT_ORDER_DEFAULT);
        expect(wvLtOrderParse(undefined)).to.deep.equal(WV_LT_ORDER_DEFAULT);
        expect(wvLtOrderParse(42)).to.deep.equal(WV_LT_ORDER_DEFAULT);
        expect(wvLtOrderParse("x,y")).to.deep.equal(WV_LT_ORDER_DEFAULT);
    });

    it("parse: unknown and repeated names dropped, the missing ones appended in default order", () => {
        expect(wvLtOrderParse("feeds,collections,bookmarks")).to.deep.equal(["feeds", "collections", "bookmarks"]);
        expect(wvLtOrderParse(" feeds , x, feeds,bookmarks")).to.deep.equal(["feeds", "bookmarks", "collections"]);
        expect(wvLtOrderParse("bookmarks")).to.deep.equal(["bookmarks", "collections", "feeds"]);
    });

    it("apply: the views that are on, in the stored order", () => {
        expect(wvLtOrderApply(["feeds", "collections", "bookmarks"], ["collections", "feeds"])).to.deep.equal(["feeds", "collections"]);
        expect(wvLtOrderApply(WV_LT_ORDER_DEFAULT, ["feeds", "collections"])).to.deep.equal(["collections", "feeds"]);
        expect(wvLtOrderApply(["bookmarks", "feeds", "collections"], ["collections", "bookmarks", "feeds"])).to.deep.equal(["bookmarks", "feeds", "collections"]);
    });

    it("move: one step among the views that are on; a hidden view keeps its slot", () => {
        // Bookmarks hidden: Feeds one step left swaps with Collections, Bookmarks stays in slot 1.
        expect(wvLtOrderMove(WV_LT_ORDER_DEFAULT, ["collections", "feeds"], "feeds", -1))
            .to.deep.equal(["feeds", "bookmarks", "collections"]);
        expect(wvLtOrderMove(WV_LT_ORDER_DEFAULT, ["collections", "bookmarks", "feeds"], "collections", 1))
            .to.deep.equal(["bookmarks", "collections", "feeds"]);
    });

    it("move: past an end, or a view that is off, changes nothing (null)", () => {
        expect(wvLtOrderMove(WV_LT_ORDER_DEFAULT, ["collections", "feeds"], "collections", -1)).to.equal(null);
        expect(wvLtOrderMove(WV_LT_ORDER_DEFAULT, ["collections", "feeds"], "feeds", 1)).to.equal(null);
        expect(wvLtOrderMove(WV_LT_ORDER_DEFAULT, ["collections", "feeds"], "bookmarks", 1)).to.equal(null);
    });

    it("place: a drop before the n-th view that is on (n = count: at the end)", () => {
        const on = ["collections", "bookmarks", "feeds"];
        expect(wvLtOrderPlace(WV_LT_ORDER_DEFAULT, on, "feeds", 0)).to.deep.equal(["feeds", "collections", "bookmarks"]);
        expect(wvLtOrderPlace(WV_LT_ORDER_DEFAULT, on, "collections", 3)).to.deep.equal(["bookmarks", "feeds", "collections"]);
        expect(wvLtOrderPlace(WV_LT_ORDER_DEFAULT, on, "collections", 2)).to.deep.equal(["bookmarks", "collections", "feeds"]);
    });

    it("place: a drop on its own place changes nothing (null)", () => {
        const on = ["collections", "bookmarks", "feeds"];
        expect(wvLtOrderPlace(WV_LT_ORDER_DEFAULT, on, "bookmarks", 1)).to.equal(null);
        expect(wvLtOrderPlace(WV_LT_ORDER_DEFAULT, on, "bookmarks", 2)).to.equal(null);
        expect(wvLtOrderPlace(WV_LT_ORDER_DEFAULT, on, "x", 0)).to.equal(null);
    });

    it("string: the default writes empty, anything else the names", () => {
        expect(wvLtOrderIsDefault(WV_LT_ORDER_DEFAULT)).to.equal(true);
        expect(wvLtOrderIsDefault(["feeds", "collections", "bookmarks"])).to.equal(false);
        expect(wvLtOrderString(WV_LT_ORDER_DEFAULT)).to.equal("");
        expect(wvLtOrderString(["feeds", "collections", "bookmarks"])).to.equal("feeds,collections,bookmarks");
    });
});
