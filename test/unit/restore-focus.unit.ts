// WV-TEMP-134825 (modules/upstream-fixes.ts _wvStartRestoreFocusFix): after a restart with several Zotero windows, one of
// them showing a PDF, the PDF window took the focus; the window Zotero restored last (the one the user was in) gets it
// back (2624348d7, "manual-only: a runner cannot restart itself"). The choice of the window needs no restart: the windows,
// the focus and the clock are stubbed here.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const STUBS = ["Zotero", "Components", "Services"];
const saved: Record<string, any> = {};
const real = { setTimeout: G.setTimeout, clearTimeout: G.clearTimeout, now: Date.now };
let methods: any, now = 0, queue: { at: number; fn: () => void }[] = [];

/** A main window: its tabs, the focus it was asked to take, its listeners. */
function mkWin(name: string, tabs: any[] = [{ id: "zotero-pane", type: "library" }]): any {
    const on: Record<string, any[]> = {};
    return {
        name, closed: false, focused: 0, ZoteroPane: {}, Zotero_Tabs: { _tabs: tabs, selectedID: tabs[tabs.length - 1].id }, on,
        focus() { this.focused++; G.Services.focus.activeWindow = this; },
        addEventListener(t: string, f: any) { (on[t] || (on[t] = [])).push(f); },
        removeEventListener(t: string, f: any) { on[t] = (on[t] || []).filter((x) => x !== f); },
    };
}

/** The clock run for `ms`, each timer due in its turn; `at` runs once `atMs` have gone. */
function run(ms: number, atMs = -1, at: () => void = () => {}) {
    const end = now + ms, mark = atMs < 0 ? Infinity : now + atMs;
    let done = false;
    for (;;) {
        queue.sort((x, y) => x.at - y.at);
        const next = queue[0];
        if (!done && mark <= Math.min(next ? next.at : Infinity, end)) { now = mark; done = true; at(); continue; }
        if (!next || next.at > end) break;
        queue.shift(); now = next.at; next.fn();
    }
    now = end;
}

describe("modules/upstream-fixes -- after a restart, the window you were in keeps the focus (WV-TEMP-134825)", function () {
    this.timeout(20000);
    let wins: any[], p: any, reader: any;

    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.Zotero = { debug: () => {} }; G.Components = {}; G.Services = {};
        ({ upstreamFixesMethods: methods } = await import("../../src/modules/upstream-fixes") as any);
    });

    beforeEach(() => {
        now = 1000000; queue = [];
        G.setTimeout = (fn: () => void, ms: number) => { queue.push({ at: now + ms, fn }); return queue.length; };
        Date.now = () => now;
        reader = { _internalReader: {} };
        const pdf = mkWin("pdf", [{ id: "zotero-pane", type: "library" }, { id: "tab-1", type: "reader" }]);
        wins = [mkWin("first"), pdf, mkWin("yours")];
        G.Services = { focus: { activeWindow: pdf } };
        G.Zotero = { debug: () => {}, Prefs: { setForWindow() {} }, getMainWindows: () => wins, Reader: { getByTabID: () => reader } };
        class P {}
        Object.defineProperties(P.prototype, methods);
        p = new (P as any)();
    });

    afterEach(() => { G.setTimeout = real.setTimeout; G.clearTimeout = real.clearTimeout; Date.now = real.now; });
    after(() => { for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });

    const asked = () => wins.map((w) => w.focused);
    const heard = () => wins.reduce((n, w) => n + Object.values(w.on as Record<string, any[]>).reduce((m, l) => m + l.length, 0), 0);

    it("the PDF window took the focus: the window restored last gets it back, once, and nothing is left listening", () => {
        p._wvStartRestoreFocusFix();
        run(60000);
        expect(asked()).to.deep.equal([0, 0, 1]);
        expect(heard(), "no listener left").to.equal(0);
        expect(queue.length, "no timer left").to.equal(0);
    });

    it("the focus is where it should be, or outside Zotero: nothing", () => {
        G.Services.focus.activeWindow = wins[2];
        p._wvStartRestoreFocusFix();
        run(60000);
        expect(asked()).to.deep.equal([0, 0, 0]);
        G.Services.focus.activeWindow = null;
        p._wvRestoreFocusWatch = null;
        p._wvStartRestoreFocusFix();
        run(60000);
        expect(asked()).to.deep.equal([0, 0, 0]);
    });

    it("a key pressed meanwhile: the user has chosen their window", () => {
        p._wvStartRestoreFocusFix();
        run(60000, 2000, () => { for (const f of wins[1].on.keydown.slice()) f({ isTrusted: true }); });
        expect(asked()).to.deep.equal([0, 0, 0]);
        expect(heard()).to.equal(0);
    });

    it("the PDF still loading: waited for, since it takes the focus at its end", () => {
        reader = null;
        p._wvStartRestoreFocusFix();
        run(20000);
        expect(asked(), "not yet").to.deep.equal([0, 0, 0]);
        reader = { _internalReader: {} };
        run(2000);
        expect(asked()).to.deep.equal([0, 0, 1]);
    });

    it("one window alone, or a Zotero without windows of its own: nothing", () => {
        wins = [wins[1]];
        p._wvStartRestoreFocusFix();
        run(60000);
        expect(asked()).to.deep.equal([0]);
        delete G.Zotero.Prefs.setForWindow;
        p._wvRestoreFocusWatch = null;
        p._wvStartRestoreFocusFix();
        expect(queue.length, "not started").to.equal(0);
    });
});
