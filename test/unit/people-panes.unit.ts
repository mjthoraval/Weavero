// Node-tier unit tests for the Researchers tab's panes as `weavero.people.pane`
// keeps them (src/lib/people-list.ts wvPpPaneParse / wvPpPaneStore): the details
// pane's width and collapsed state, and -- since the tab has the library tab's two
// pane toggles (MJT 2026-12-02) -- the left pane's collapsed state.
import { expect } from "chai";
import { wvPpPaneParse, wvPpPaneStore } from "../../src/lib/people-list";

describe("lib/people-list -- wvPpPaneParse(), wvPpPaneStore()", () => {
    it("nothing stored: the default width, both panes open", () => {
        expect(wvPpPaneParse("{}")).to.deep.equal({ w: null, c: false, s: false });
        expect(wvPpPaneParse("")).to.deep.equal({ w: null, c: false, s: false });
        expect(wvPpPaneParse(undefined)).to.deep.equal({ w: null, c: false, s: false });
    });

    it("the details pane's width and state, as before the left pane had one", () => {
        expect(wvPpPaneParse('{"w":333}')).to.deep.equal({ w: 333, c: false, s: false });
        expect(wvPpPaneParse('{"w":333.4,"c":true}')).to.deep.equal({ w: 333, c: true, s: false });
    });

    it("the left pane's state beside it", () => {
        expect(wvPpPaneParse('{"s":true}')).to.deep.equal({ w: null, c: false, s: true });
        expect(wvPpPaneParse('{"w":280,"c":true,"s":true}')).to.deep.equal({ w: 280, c: true, s: true });
    });

    it("what is not valid is dropped: a width under the pane's floor, a state that is no true, a pref that is no object", () => {
        expect(wvPpPaneParse('{"w":50,"c":"yes","s":1}')).to.deep.equal({ w: null, c: false, s: false });
        expect(wvPpPaneParse("not json")).to.deep.equal({ w: null, c: false, s: false });
        expect(wvPpPaneParse("[1,2]")).to.deep.equal({ w: null, c: false, s: false });
        expect(wvPpPaneParse("null")).to.deep.equal({ w: null, c: false, s: false });
    });

    it("stored: only what departs from the defaults, and read back the same", () => {
        expect(wvPpPaneStore({ w: null, c: false, s: false })).to.deep.equal({});
        expect(wvPpPaneStore({ w: 333.6, c: false, s: true })).to.deep.equal({ w: 334, s: true });
        expect(wvPpPaneStore({ w: 280, c: true })).to.deep.equal({ w: 280, c: true });
        for (const p of [{ w: null, c: false, s: false }, { w: 240, c: true, s: false }, { w: 400, c: false, s: true }, { w: null, c: true, s: true }]) {
            expect(wvPpPaneParse(JSON.stringify(wvPpPaneStore(p)))).to.deep.equal(p);
        }
    });
});
