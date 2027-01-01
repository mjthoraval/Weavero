/* global describe, it, before, after, assert, Zotero, Services, wvT */

// Two main windows, and the theme changed while the first draws next to nothing, covered whole or minimized: a media query tells its
// change at a frame. Until 2026-12-30 Weavero heard the theme from ONE window (index.ts _wvUiThemeWatch). How long do Weavero's
// own colors (the root's `wv-ui-dark`) in the window that IS seen stay behind Zotero's? Each change is logged, "[wv-two]".
describe("Weavero — the theme changed with two main windows, the one that hears it hidden", function () {
    this.timeout(180000);
    const DARK = "ui.systemUsesDarkTheme";
    let A, B, had = null;
    const weavero = (w) => w.document.documentElement.classList.contains("wv-ui-dark");
    const media = (w) => w.matchMedia("(prefers-color-scheme: dark)").matches;
    /** Zotero's own color in window `w`, on a thing put there for it (the root itself has none). */
    let probe = null;
    const back = (w) => {
        if (!probe) { probe = w.document.createElementNS("http://www.w3.org/1999/xhtml", "div"); probe.style.cssText = "position: fixed; width: 1px; height: 1px; background: var(--material-background);"; w.document.documentElement.appendChild(probe); }
        return w.getComputedStyle(probe).backgroundColor;
    };
    const say = (s) => { try { /** @type {any} */ (globalThis).debug("[wv-two] " + s); } catch (e) { /* ignored: a runner without a log */ } };

    /** The theme set to `dark`, and window B read at each of its frames until both are right: { zotero, weavero } in ms from the
     *  change, `wrong` the frames with Zotero's new colors and Weavero's old ones. */
    function change(dark) {
        return new Promise((done) => {
            const t0 = B.performance.now(), first = back(B), r = { zotero: -1, weavero: -1, wrong: 0, frames: 0, from: first, to: "" };
            const look = () => {
                const t = Math.round(B.performance.now() - t0);
                r.frames++;
                if (r.zotero < 0 && media(B) === dark) { r.zotero = t; r.to = back(B); }
                if (r.weavero < 0 && weavero(B) === dark) r.weavero = t;
                if (r.zotero >= 0 && r.weavero < 0) r.wrong++;
                if ((r.zotero >= 0 && r.weavero >= 0) || t > 20000) done(r);
                else B.requestAnimationFrame(look);
            };
            Services.prefs.setIntPref(DARK, dark ? 1 : 0);
            B.requestAnimationFrame(look);
        });
    }
    /** Both windows light, in Zotero's colors and in Weavero's. */
    async function light() {
        Services.prefs.setIntPref(DARK, 0);
        await wvT.waitFor(() => (!media(A) && !media(B)) || null, 10000, 50);
        wvT.plugin()._applyUIThemeClass();
        assert.deepEqual([media(B), weavero(B)], [false, false], "fixture: the window that is seen is light");
    }
    /** Dark, then light again, with window A as `how` says. */
    async function both(how) {
        assert.isFalse(B.document.hidden, "fixture: the second window is seen");
        const out = [];
        for (const dark of [true, false]) {
            await wvT.sleep(3000);   // fixed-wait: a hidden window's frames get rarer with time
            const r = await change(dark);
            out.push(r);
            say(how + ", to " + (dark ? "dark" : "light") + ": Zotero " + r.zotero + " ms, Weavero " + r.weavero + " ms, " + r.wrong + " of " + r.frames
                + " frames with Zotero's new colors and Weavero's old ones; " + r.from + " -> " + r.to + "; most recent window "
                + (Zotero.getMainWindow() === B ? "the seen one" : "the other") + ", first window hidden: " + A.document.hidden);
        }
        assert.isTrue(out.every((r) => r.from !== r.to), "fixture: Zotero's own color changed: " + JSON.stringify(out));
        assert.isTrue(out.every((r) => r.weavero >= 0 && r.wrong <= 1), "Weavero's colors change with Zotero's (" + how + "): " + JSON.stringify(out));
    }
    /** Window A hidden by `act`; by hand where nothing on this display hides it. The words for the log. */
    async function hide(what, act) {
        act();
        if (await wvT.waitFor(() => A.document.hidden || null, 4000, 50)) return what;
        A.browsingContext.isActive = false;
        assert.isTrue(!!(await wvT.waitFor(() => A.document.hidden || null, 4000, 50)), "fixture: the first window is hidden");
        return what + " (the display did not hide it: made inactive by hand)";
    }

    /** Window `w` draws a frame. */
    const draws = (w, ms) => { let got = null; w.requestAnimationFrame(() => { got = true; }); return wvT.waitFor(() => got, ms, 20); };

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        A = wvT.win();
        if (Services.prefs.prefHasUserValue(DARK)) had = Services.prefs.getIntPref(DARK);
        B = await wvT.openMainWindow();
        assert.isOk(B, "fixture: a second main window");
        B.focus();
    });
    after(async function () {
        try { A.browsingContext.isActive = true; if (A.windowState === A.STATE_MINIMIZED) A.restore(); }
        finally {
            if (had === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, had);
            await wvT.closeMainWindowsBut([A]);
            A.focus();
            await wvT.waitFor(() => !A.document.hidden || null, 5000, 50);
            wvT.plugin()._applyUIThemeClass();
            // Where nothing manages the windows (Xvfb), a window minimized above calls itself normal, seen and active, and draws no frame
            // any more: Shift+arrow in zzz-disable-selection.spec.js, run after this, waited for one. Of restore, resize, move and
            // isActive, only minimized and restored once more it draws again (measured 2026-12-31, Zotero 10 and 11).
            if (!(await draws(A, 3000))) {
                A.minimize();
                await wvT.sleep(500);   // fixed-wait: nothing there tells that a window was minimized
                A.restore();
                assert.isOk(await draws(A, 10000), "the first window draws again, for the files after this one");
            }
        }
    });

    it("both windows seen", async function () {
        B.moveTo(A.screenX + 120, A.screenY + 120);
        A.browsingContext.isActive = true;
        await wvT.waitFor(() => !A.document.hidden || null, 4000, 50);
        await light();
        await both("both seen");
    });

    it("the first window covered whole by the second", async function () {
        await light();
        const how = await hide("covered", () => { B.moveTo(A.screenX, A.screenY); B.resizeTo(A.outerWidth, A.outerHeight); B.focus(); });
        await both(how);
        B.moveTo(A.screenX + 120, A.screenY + 120); A.browsingContext.isActive = true;
    });

    it("the first window minimized", async function () {
        await light();
        const how = await hide("minimized", () => A.minimize());
        B.focus();
        await both(how);
    });
});
