// Node-tier unit tests for src/lib/pop-geom.ts: the Publications window's remembered size and place (popwin140; MJT
// 2026-12-22 07:52, "especially with 2 monitors"): it goes back to the screen it was put on; a place on no screen
// today (a monitor unplugged) falls back to over the main window. The in-Zotero guard is test/people-popwin.spec.js.
import { expect } from "chai";
import { wvGeomParse, wvGeomPlace } from "../../src/lib/pop-geom";

describe("lib/pop-geom — a window's remembered size and place", () => {
    const left = { left: 0, top: 0, width: 1920, height: 1040 };
    const right = { left: 1920, top: 0, width: 2560, height: 1400 };
    const fb = { x: 100, y: 80, w: 1100, h: 760 };

    it("parses what was stored; refuses junk, a tiny window, a place far off", () => {
        expect(wvGeomParse(JSON.stringify({ x: 2000, y: 40, w: 1200, h: 900 }))).to.deep.equal({ x: 2000, y: 40, w: 1200, h: 900 });
        expect(wvGeomParse(JSON.stringify({ x: 10.4, y: 20.6, w: 800, h: 600 }))).to.deep.equal({ x: 10, y: 21, w: 800, h: 600 });
        expect(wvGeomParse("")).to.equal(null);
        expect(wvGeomParse(undefined)).to.equal(null);
        expect(wvGeomParse("{not json")).to.equal(null);
        expect(wvGeomParse(JSON.stringify({ x: 0, y: 0, w: 399, h: 600 }))).to.equal(null);
        expect(wvGeomParse(JSON.stringify({ x: 0, y: 0, w: 800, h: 299 }))).to.equal(null);
        expect(wvGeomParse(JSON.stringify({ x: -40000, y: 0, w: 800, h: 600 }))).to.equal(null);
        expect(wvGeomParse(JSON.stringify({ x: 0, y: 0, w: "a", h: 600 }))).to.equal(null);
    });

    it("the second monitor: the window goes back where it was", () => {
        const saved = { x: 2100, y: 50, w: 1400, h: 1200 };
        expect(wvGeomPlace(saved, [left, right], fb)).to.deep.equal(saved);
    });

    it("no screen holds its middle today (the monitor unplugged): over the main window", () => {
        const saved = { x: 2100, y: 50, w: 1400, h: 1200 };
        expect(wvGeomPlace(saved, [left], fb)).to.deep.equal(fb);
        expect(wvGeomPlace(null, [left, right], fb)).to.deep.equal(fb);
    });

    it("kept on its screen and never larger than it", () => {
        // Its middle on the left screen, its right edge past it: moved back in.
        expect(wvGeomPlace({ x: 1000, y: 100, w: 1200, h: 800 }, [left, right], fb)).to.deep.equal({ x: 720, y: 100, w: 1200, h: 800 });
        // Taller than the screen now (a smaller monitor): the screen's height, at its top.
        expect(wvGeomPlace({ x: 100, y: 0, w: 1000, h: 1300 }, [left], fb)).to.deep.equal({ x: 100, y: 0, w: 1000, h: 1040 });
    });
    it("the monitor below unplugged: over the main window; a place far above is refused", () => {
        expect(wvGeomPlace({ x: 100, y: 1000, w: 1000, h: 700 }, [left], fb)).to.deep.equal(fb);
        expect(wvGeomParse(JSON.stringify({ x: 0, y: -40000, w: 800, h: 600 }))).to.equal(null);
    });
});
