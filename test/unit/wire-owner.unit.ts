// Node-tier unit tests for src/lib/wire-owner.ts: what a window's close forgets of the
// ownership records (ADR-0001). An entry left on at the close (window-wiring.ts
// keepAtClose, the session filter) keeps its records: its undo at a disable is made of
// them alone. The in-Zotero guard is test/people-tab-session.spec.js.
import { expect } from "chai";
import { wvWireOwned, wvWireOwnedForget, wvWireOwnerNoteWrap, wvWireOwnerRun } from "../../src/lib/wire-owner";

describe("lib/wire-owner — wvWireOwnedForget()", () => {
    /** A window with one layer recorded for each of two entries. */
    const wired = () => {
        const win = {};
        for (const id of ["kept", "gone"]) wvWireOwnerRun(win, id, () => wvWireOwnerNoteWrap({}, "getState", "layer-" + id, "t1"));
        expect([wvWireOwned(win, "kept").length, wvWireOwned(win, "gone").length], "fixture").to.deep.equal([1, 1]);
        return win;
    };
    const left = (win: object) => [wvWireOwned(win, "kept").length, wvWireOwned(win, "gone").length];

    it("every record, with nothing to keep", () => {
        let win = wired();
        wvWireOwnedForget(win);
        expect(left(win)).to.deep.equal([0, 0]);
        win = wired();
        wvWireOwnedForget(win, new Set());
        expect(left(win)).to.deep.equal([0, 0]);
    });
    it("not those of an entry left on the window", () => {
        const win = wired();
        wvWireOwnedForget(win, new Set(["kept"]));
        expect(left(win)).to.deep.equal([1, 0]);
        expect(wvWireOwned(win, "kept")[0].layer).to.equal("layer-kept");
    });
    it("a window never wired is no error", () => {
        wvWireOwnedForget({}, new Set(["kept"]));
        wvWireOwnedForget(null);
    });
});
