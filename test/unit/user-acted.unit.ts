// What the person did in a window while the start still puts things back (src/lib/user-acted.ts).
import { expect } from "chai";
import { wvActedCount, wvActedEnd, wvActedIn, wvActedWatch, wvStillFilling } from "../../src/lib/user-acted";

const tabs = (...ids: Array<number | null>) => ids.map((itemID) => (itemID == null ? { data: {} } : { data: { itemID } }));

describe("user-acted: a window during the start", () => {
    it("counts the copies of each document, the most there were at once", () => {
        const seen = wvActedCount(new Map(), tabs(null, 1, 2, 1));
        expect([...seen]).to.deep.equal([[1, 2], [2, 1]]);
        wvActedCount(seen, tabs(null, 1, 3));
        expect([...seen]).to.deep.equal([[1, 2], [2, 1], [3, 1]]);
        wvActedCount(seen, [null, {}]);
        expect(seen.size).to.equal(3);
    });

    it("no mark before the person acts, none after the start", () => {
        const w = {};
        expect(wvActedIn(w)).to.equal(null);
        expect(wvActedIn(null)).to.equal(null);
        Object.assign(w, { _wvUserActed: new Map([[1, 1]]) });
        expect(wvActedIn(w)).to.be.instanceOf(Map);
        wvActedEnd(w);
        expect(wvActedIn(w)).to.equal(null);
    });

    it("a start whose last repair never comes: watched for five minutes, then no more; the mark stays", () => {
        const on: string[] = [], now = Date.now;
        class Win extends EventTarget {
            Zotero_Tabs = { _tabs: tabs(null, 1) };
            addEventListener(...a: Parameters<EventTarget["addEventListener"]>) { on.push(a[0]); super.addEventListener(...a); }
            removeEventListener(...a: Parameters<EventTarget["removeEventListener"]>) { on.splice(on.indexOf(a[0]), 1); super.removeEventListener(...a); }
        }
        const w = new Win(), watched = () => on.filter((t) => t !== "unload").sort();
        let first = 0;
        try {
            wvActedWatch(w, "wv-unit-acted", () => { first++; });
            Date.now = () => now() + 299000;
            w.dispatchEvent(new Event("keydown"));
            expect(watched()).to.deep.equal(["keydown", "mousedown", "wheel"]);
            Date.now = () => now() + 301000;
            w.Zotero_Tabs._tabs = tabs(null, 1, 2);
            w.dispatchEvent(new Event("mousedown"));
            expect(watched()).to.deep.equal([]);
            expect([...wvActedIn(w)!]).to.deep.equal([[1, 1], [2, 1]]);
            expect(first).to.equal(1);
        }
        finally { Date.now = now; }
    });

    it("a restored window with its library tab only is there once its start is done", () => {
        const w = (n: number, more: object) => ({ Zotero_Tabs: { _tabs: Array.from({ length: n }, () => ({})) }, ...more });
        expect(wvStillFilling(w(1, { _wvManagedWindow: true }))).to.equal(true);
        expect(wvStillFilling(w(1, { _wvManagedWindow: true, _wvDevInitDone: true }))).to.equal(false);
        expect(wvStillFilling(w(3, { _wvManagedWindow: true }))).to.equal(false);
        expect(wvStillFilling(w(1, {})), "Zotero's own").to.equal(false);
        expect(wvStillFilling(null)).to.equal(false);
    });
});
