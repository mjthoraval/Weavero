/* global describe, it, before, after, assert, Zotero, wvT */

// A main window is `closed` as soon as close() is called, but leaves Zotero's list a turn of the event loop later:
// until then Zotero.getMainWindow() answers it. menu-latest-showing.spec.js took its window after a spec that had
// closed one, and failed to its end with "ZP.collectionsView is null", most likely for this (macOS, 11.0, 2026-12-26).
// The harness waits before each suite and each test (000-helpers.spec.js, wvT.closedMainWindowsGone). Here the closed
// window stays in the list for HELD_MS, as on a slow machine.
describe("Weavero — test harness: no suite starts on a main window that was just closed", function () {
    this.timeout(60000);
    const HELD_MS = 700;
    /** @type {any} */ const Z = Zotero;
    /** @type {any} */ let own, dead;
    /** @type {(() => void)|null} */ let letGo = null;

    /** Zotero's two answers name `w`, already closed, for HELD_MS. */
    function hold(w) {
        const one = Object.getOwnPropertyDescriptor(Z, "getMainWindow"), all = Object.getOwnPropertyDescriptor(Z, "getMainWindows");
        const real = Z.getMainWindows;
        Z.getMainWindow = () => w;
        Z.getMainWindows = () => [w, ...real.call(Z).filter((x) => x !== w)];
        const put = (k, d) => { if (d) Object.defineProperty(Z, k, d); else delete Z[k]; };
        letGo = () => { letGo = null; put("getMainWindow", one); put("getMainWindows", all); };
        setTimeout(() => { if (letGo) letGo(); }, HELD_MS);
    }
    after(function () { if (letGo) letGo(); own = dead = null; });

    describe("a suite whose last act closes its window", function () {
        it("closes it", async function () {
            own = Zotero.getMainWindow();
            dead = await wvT.openMainWindow();
            assert.ok(dead, "fixture: a main window of its own");
        });
        after(function () {
            if (!dead) return;
            dead._wvSavedParkClose = true;
            dead.close();
            hold(dead);
        });
    });

    describe("the next suite", function () {
        /** @type {any} */ let win;
        before(function () { win = Zotero.getMainWindow(); });
        after(function () { win = null; });
        it("its before had the run's own window", function () {
            assert.isTrue(dead.closed, "fixture: the other one is closed");
            assert.isTrue(win === own, "the window its before was given is the run's own");
        });
        it("a test that starts just after a close has it too: first the close", function () { hold(dead); });
        it("then the test", function () {
            assert.isTrue(Zotero.getMainWindow() === own, "the run's own window");
        });
    });
});
