// The left-pane tabs' locks (src/lib/left-tab-lock.ts; plan left-tabs-lock 2026-12-06, step 3).
import { expect } from "chai";
import {
    wvLtLockParse, wvLtLockString, wvLtLockSet, wvLtLockHeights, wvLtLockHeightsString, wvLtLockActive,
} from "../../src/lib/left-tab-lock";

describe("left-tab-lock", () => {
    it("parse: empty, junk or not a list gives no lock", () => {
        for (const raw of [undefined, "", "[]", "x", 42, "{\"a\":1}", "[1,2]"]) {
            expect(wvLtLockParse(raw), String(raw)).to.deep.equal({});
        }
    });

    it("parse: pane-lock's entries -- \"top:<view>\" at the top, a bare view at the bottom; unknown names out, the first entry of a view wins", () => {
        expect(wvLtLockParse("[\"top:bookmarks\"]")).to.deep.equal({ bookmarks: "top" });
        expect(wvLtLockParse("[\"bookmarks\"]")).to.deep.equal({ bookmarks: "bottom" });
        expect(wvLtLockParse("[\"feeds\",\"top:collections\",\"people\",\"top:feeds\"]")).to.deep.equal({ feeds: "bottom", collections: "top" });
    });

    it("string: the locks in the strip's order, \"\" for none (the pref cleared)", () => {
        expect(wvLtLockString({}, ["collections", "bookmarks", "feeds"])).to.equal("");
        expect(wvLtLockString({ feeds: "top", bookmarks: "bottom" }, ["collections", "bookmarks", "feeds"])).to.equal("[\"bookmarks\",\"top:feeds\"]");
        expect(wvLtLockString({ feeds: "top", bookmarks: "bottom" }, ["feeds", "collections", "bookmarks"])).to.equal("[\"top:feeds\",\"bookmarks\"]");
    });

    it("set: lock at top, at bottom, unlock; round trip through the string", () => {
        const order = ["collections", "bookmarks", "feeds"];
        let m = wvLtLockSet({}, "bookmarks", "top");
        expect(m).to.deep.equal({ bookmarks: "top" });
        m = wvLtLockSet(m, "bookmarks", "bottom");
        expect(m).to.deep.equal({ bookmarks: "bottom" });
        expect(wvLtLockParse(wvLtLockString(m, order))).to.deep.equal(m);
        m = wvLtLockSet(m, "bookmarks", "");
        expect(m).to.deep.equal({});
        expect(wvLtLockSet({ a: "top" }, "zz", "top"), "an unknown view is refused").to.deep.equal({ a: "top" });
    });

    it("active: a locked view never is the active one -- the first unlocked view in the strip's order; the last unlocked one keeps its place", () => {
        const views = ["collections", "bookmarks", "feeds"];
        expect(wvLtLockActive(views, {}, "bookmarks")).to.equal("bookmarks");
        expect(wvLtLockActive(views, { bookmarks: "top" }, "bookmarks")).to.equal("collections");
        expect(wvLtLockActive(["bookmarks", "feeds", "collections"], { bookmarks: "top" }, "bookmarks")).to.equal("feeds");
        expect(wvLtLockActive(views, { bookmarks: "top" }, "feeds")).to.equal("feeds");
        expect(wvLtLockActive(views, { collections: "top", bookmarks: "top", feeds: "bottom" }, "feeds"), "everything locked: the chosen one stays").to.equal("feeds");
    });

    it("heights: positive whole px by view; junk out; \"\" for none", () => {
        expect(wvLtLockHeights(undefined)).to.deep.equal({});
        expect(wvLtLockHeights("nope")).to.deep.equal({});
        expect(wvLtLockHeights("{\"bookmarks\":150.6,\"feeds\":-3,\"collections\":\"x\",\"zz\":40}")).to.deep.equal({ bookmarks: 151 });
        expect(wvLtLockHeightsString({})).to.equal("");
        expect(wvLtLockHeightsString({ bookmarks: 120 })).to.equal("{\"bookmarks\":120}");
    });
});
