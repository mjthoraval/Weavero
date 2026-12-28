// The one wait after the reference index could not be built: longer after each failure, over at once when something can help.
import { expect } from "chai";
import { WV_INDEX_WAITS, WvIndexWait } from "../../src/lib/index-wait";

describe("lib/index-wait", () => {
    const failed = (n: number, now = 1000) => { const w = new WvIndexWait(); for (let i = 0; i < n; i++) w.failed(now); return w; };

    it("nothing failed: no wait; the first failure: asked again at once; then longer each time, a minute at most", () => {
        expect([0, 1, 2, 3, 4, 5, 50].map((n) => failed(n).left(1000))).to.deep.equal([0, 0, 20000, 40000, 60000, 60000, 60000]);
        expect(Math.max(...WV_INDEX_WAITS)).to.equal(60000);
    });
    it("it runs out", () => {
        const w = failed(2);
        expect([1000, 4000, 20999, 21000, 90000].map((t) => w.left(t))).to.deep.equal([20000, 17000, 1, 0, 0]);
    });
    it("ended: over at once; failed again, longer than before", () => {
        const w = failed(2);
        w.end(2000);
        expect([w.left(2000), w.ended, w.failing]).to.deep.equal([0, 2000, true]);
        w.failed(2100);
        expect(w.left(2100)).to.equal(40000);
    });
    it("built: forgotten; ended with nothing failed: nothing", () => {
        const w = failed(5);
        w.built();
        w.end(3000);
        expect([w.left(1000), w.failing, w.ended]).to.deep.equal([0, false, 0]);
        w.failed(4000);
        expect(w.left(4000)).to.equal(0);
    });
    it("a clock put back does not make it endless", () => {
        expect(failed(6, 9e12).left(1000)).to.equal(0);
    });
});
