// Node-tier unit tests for src/lib/keys.ts (accelerators, where an open lands)
// -- plain Node via `npm run test:unit`. `Zotero.isMac` is the one global the
// file reads: a stub on globalThis stands in for it, and is removed after.
import { expect } from "chai";
import { wvAccel, wvAccelAny, wvOpenWhere } from "../../src/lib/keys";
import type { WvOpenWhere } from "../../src/lib/keys";

interface Ev { button?: number; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }
const g = globalThis as unknown as { Zotero?: { isMac: boolean } };

describe("lib/keys -- wvOpenWhere()", () => {
    // [event, on Windows/Linux, on macOS]
    const rows: Array<[string, Ev | null, WvOpenWhere | null, WvOpenWhere | null]> = [
        ["no event", null, "here", "here"],
        ["plain click", { button: 0 }, "here", "here"],
        ["middle click", { button: 1 }, "background", "background"],
        ["right click", { button: 2 }, null, null],
        ["Ctrl-click", { button: 0, ctrlKey: true }, "beside", null],
        ["Cmd-click", { button: 0, metaKey: true }, "here", "beside"],
        ["Shift-click", { button: 0, shiftKey: true }, "window", "window"],
        ["Ctrl+Shift-click", { button: 0, ctrlKey: true, shiftKey: true }, "here", null],
        ["Alt-click", { button: 0, altKey: true }, "here", "here"],
        // Alt keeps its own meanings; on macOS a Control-click is the context click first.
        ["Alt+Ctrl-click", { button: 0, altKey: true, ctrlKey: true }, "here", null],
        ["Ctrl+Enter (a key: no button)", { ctrlKey: true }, "beside", "here"],
        ["Cmd+Enter", { metaKey: true }, "here", "beside"],
        ["Shift+Enter", { shiftKey: true }, "window", "window"],
        // Shift with the other platform's key held: two modifiers, no gesture.
        ["Shift+Cmd on Windows / Shift+Ctrl key on macOS", { shiftKey: true, metaKey: true, ctrlKey: true }, "here", "here"],
    ];
    for (const [name, e, win, mac] of rows) {
        it(name + ": " + win + " / " + mac, () => {
            expect(wvOpenWhere(e, false)).to.equal(win);
            expect(wvOpenWhere(e, true)).to.equal(mac);
        });
    }
});

describe("lib/keys -- the platform's accelerator", () => {
    afterEach(() => { delete g.Zotero; });

    it("wvAccel: Cmd on macOS, Ctrl elsewhere; Ctrl when Zotero is not there", () => {
        g.Zotero = { isMac: true };
        expect([wvAccel({ metaKey: true }), wvAccel({ ctrlKey: true })]).to.deep.equal([true, false]);
        g.Zotero = { isMac: false };
        expect([wvAccel({ metaKey: true }), wvAccel({ ctrlKey: true })]).to.deep.equal([false, true]);
        delete g.Zotero;
        expect([wvAccel({ metaKey: true }), wvAccel({ ctrlKey: true }), wvAccel(null)]).to.deep.equal([false, true, false]);
    });

    it("wvOpenWhere reads Zotero.isMac when the platform is not given", () => {
        g.Zotero = { isMac: true };
        expect(wvOpenWhere({ button: 0, metaKey: true })).to.equal("beside");
        g.Zotero = { isMac: false };
        expect(wvOpenWhere({ button: 0, metaKey: true })).to.equal("here");
    });

    it("wvAccelAny: either key, any platform", () => {
        expect([wvAccelAny({ ctrlKey: true }), wvAccelAny({ metaKey: true }), wvAccelAny({ shiftKey: true }), wvAccelAny(null)]).to.deep.equal([true, true, false, false]);
    });
});
