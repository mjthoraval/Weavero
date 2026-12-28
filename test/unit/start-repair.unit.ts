// The tabs the start's last repair still has to put back, and a change of session (src/lib/start-repair.ts).
import { expect } from "chai";
import { WV_START_REPAIR_MS, wvStartRepairBegin, wvStartRepairOn, wvStartRepairOver, wvWithOwedTabs } from "../../src/lib/start-repair";

const lib = { type: "library", data: {} }, doc = (itemID: number, type = "reader") => ({ type, data: { itemID } });
const ids = (l: Array<{ data?: { itemID?: number } | null } | null>) => l.map((t) => (t && t.data && t.data.itemID) || 0);
const begin = (saved: object[], live: object[], acted: Map<number, number> | null = null, max?: number) => {
    const win = {};
    return { win, live, r: wvStartRepairBegin([{ win, saved, live, acted }], max) };
};

describe("start-repair: the tabs still owed to a window", () => {
    it("each missing reader or note tab, at its saved place; other types are not", () => {
        const { win, live, r } = begin([lib, doc(1), doc(2, "note-unloaded"), doc(3), doc(4, "wv-people")], [lib, doc(3)]);
        expect(ids(wvWithOwedTabs(r, win, live))).to.deep.equal([0, 1, 2, 3]);
        expect(ids(live), "the window's own list is untouched").to.deep.equal([0, 3]);
        expect(ids(wvWithOwedTabs(r, {}, live)), "another window").to.deep.equal([0, 3]);
        expect(ids(wvWithOwedTabs(null, win, live)), "no repair").to.deep.equal([0, 3]);
    });

    it("copy by copy: a document open twice is owed only the copy that is missing", () => {
        const { win, live, r } = begin([lib, doc(1), doc(2), doc(1)], [lib, doc(1), doc(2)]);
        expect(ids(wvWithOwedTabs(r, win, live))).to.deep.equal([0, 1, 2, 1]);
        expect(ids(wvWithOwedTabs(r, win, [lib, doc(1), doc(1)]))).to.deep.equal([0, 1, 1]);
    });

    it("one the person closed is not owed, one that had not come back when they acted is", () => {
        const { win, live, r } = begin([lib, doc(1), doc(2)], [lib], new Map([[1, 1]]));
        expect(ids(wvWithOwedTabs(r, win, live))).to.deep.equal([0, 2]);
    });

    it("one the person opened meanwhile is owed no more, also once they close it", () => {
        const { win, live, r } = begin([lib, doc(1)], [lib]);
        expect(ids(wvWithOwedTabs(r, win, [lib, doc(1)]))).to.deep.equal([0, 1]);
        expect(ids(wvWithOwedTabs(r, win, live))).to.deep.equal([0]);
    });

    it("waited for while it runs, for its own time only, and not once its session is left", () => {
        expect(wvStartRepairOn(null)).to.equal(false);
        const { win, live, r } = begin([lib, doc(1)], [lib]);
        expect(r.until - Date.now()).to.be.within(WV_START_REPAIR_MS - 1000, WV_START_REPAIR_MS);
        expect(wvStartRepairOn(r)).to.equal(true);
        r.running = false;
        expect(wvStartRepairOn(r)).to.equal(false);
        expect(ids(wvWithOwedTabs(r, win, live)), "ended without it: still owed").to.deep.equal([0, 1]);
        expect(wvStartRepairOn(begin([lib], [lib], null, -1).r), "past its time").to.equal(false);
        r.running = true;
        wvStartRepairOver(r);
        wvStartRepairOver(undefined);
        expect(wvStartRepairOn(r)).to.equal(false);
        expect(ids(wvWithOwedTabs(r, win, live))).to.deep.equal([0]);
    });
});
