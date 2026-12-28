// Node-tier unit tests for src/lib/wire-owner.ts: what a window's close forgets of the
// ownership records (ADR-0001). An entry left on at the close (window-wiring.ts
// keepAtClose, the session filter) keeps its records: its undo at a disable is made of
// them alone. The in-Zotero guard is test/people-tab-session.spec.js.
import { expect } from "chai";
import { wvWireOwned, wvWireOwnedForget, wvWireOwnerNoteWrap, wvWireOwnerRun, wvWireOwnedTake, wvWireOwnerNoteListen } from "../../src/lib/wire-owner";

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

describe("lib/wire-owner — what is recorded", () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const fn = () => {};
    const wired = () => {
        const win: any = {}, other: any = {};
        const node = { id: "near", ownerDocument: { defaultView: win } }, far = { id: "far", ownerDocument: { defaultView: other } };
        wvWireOwnerRun(win, "e", () => {
            wvWireOwnerNoteListen(node, "k1", "click", fn, true, "t1");
            wvWireOwnerNoteListen(far, "k2", "click", fn, false, "t1");
        });
        return { win, node };
    };
    it("a target of the window is kept; another window's is a name only", () => {
        const { win, node } = wired();
        const [a, b] = wvWireOwned(win, "e");
        expect([a.target === node, a.fn === fn, a.type, a.capture]).to.deep.equal([true, true, "click", true]);
        expect([b.target, b.foreign, b.fn]).to.deep.equal([null, "far", undefined]);
    });
    it("wired again: its record is replaced, the others stay", () => {
        const { win, node } = wired();
        wvWireOwnerRun(win, "e", () => wvWireOwnerNoteListen(node, "k1", "click", fn, true, "t2"));
        expect(wvWireOwned(win, "e").map((r) => [r.key, r.tag])).to.deep.equal([["k2", "t1"], ["k1", "t2"]]);
    });
    it("nothing is recorded once the wire is over, also one that threw", () => {
        const { win, node } = wired();
        expect(() => wvWireOwnerRun(win, "e", () => { throw new Error("x"); })).to.throw("x");
        wvWireOwnerNoteListen(node, "k9", "click", fn, true, "t1");
        expect(wvWireOwned(win, "e").map((r) => r.key)).to.deep.equal(["k1", "k2"]);
    });
    it("taken: given once", () => {
        const { win } = wired();
        expect(wvWireOwnedTake(win, "e").map((r) => r.key)).to.deep.equal(["k1", "k2"]);
        expect(wvWireOwnedTake(win, "e")).to.deep.equal([]);
    });
});
