import { expect } from "chai";
import { wvRectInReach, type WvRect } from "../../src/lib/screens";

const LEFT: WvRect = [0, 0, 1920, 1040], RIGHT: WvRect = [1920, 0, 2560, 1400];

describe("lib/screens wvRectInReach", () => {
    it("a window whose title bar can be reached stays as it is", () => {
        for (const r of [[100, 100, 800, 600], [-8, -8, 1936, 1056], [1500, 200, 900, 700], [1700, 1000, 800, 600]] as WvRect[]) expect(wvRectInReach(r, [LEFT, RIGHT]), String(r)).to.equal(r);
        const narrow: WvRect = [1840, 10, 80, 300];
        expect(wvRectInReach(narrow, [LEFT]), "narrower than what must be seen").to.equal(narrow);
    });
    it("its monitor gone: whole, on the nearest one left", () => {
        expect(wvRectInReach([2100, 150, 900, 700], [LEFT])).to.deep.equal([1020, 150, 900, 700]);
        expect(wvRectInReach([-1500, 150, 900, 700], [LEFT, RIGHT])).to.deep.equal([0, 150, 900, 700]);
        expect(wvRectInReach([5000, 100, 900, 700], [LEFT, RIGHT])).to.deep.equal([3580, 100, 900, 700]);
    });
    it("no larger than the monitor it goes to", () => {
        expect(wvRectInReach([1920, 0, 2560, 1400], [LEFT])).to.deep.equal([0, 0, 1920, 1040]);
    });
    it("a title bar above the monitor, or a sliver at its edge, cannot be taken", () => {
        expect(wvRectInReach([100, -400, 800, 600], [LEFT])).to.deep.equal([100, 0, 800, 600]);
        expect(wvRectInReach([1900, 100, 800, 600], [LEFT])).to.deep.equal([1120, 100, 800, 600]);
    });
    it("no monitor to read: as it is", () => {
        const r: WvRect = [9000, 9000, 800, 600];
        expect(wvRectInReach(r, [])).to.equal(r);
    });
});
