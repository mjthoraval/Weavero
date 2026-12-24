/* global describe, it, before, assert, Zotero, Services, IOUtils, ChromeUtils, wvT */

// What the main window shows across a plugin reload (loadfx, 2026-12-07; MJT: "I am actually bothered by the fact
// that the button appear one by one, or some other display before reaching the final UI"; his pick for part D,
// 2026-12-07: "Pins with bars, then shorten"). Each reload is sampled at every animation frame of the main window
// (a frame the main thread could paint) and at every batch of DOM changes: which of Weavero's elements are drawn
// (an `[id^='wv-']` element with a box), and which children of Zotero's bars are drawn (items toolbar, collections
// toolbar, tab bar, title bar). The timeline goes to WV_STAGING_OUT as JSON, `{ runs: [...] }`, one entry per
// reload: { frames: [[t, src, [visible ids]]], events: [[t, src, "+id" | "-id"]], gaps: [[t, ms]], tNewMs (the new
// instance seen), initTimes (its _wvInitTimes) } with t in ms from the reload's start.
// `WV_STAGING_OUT=D:/tmp/x.json runq.py <wt> <tag> z11 test/zz-reload-staging-probe.spec.js`; analysis:
// D:/tmp/loadfx-stage-analyse.py on the maintainer's machine.
//
// ASSERTED (the guard of the pins fix): the row-1 pins come in the same batch as the left bar, never after it.
// Until loadfx they came ~140-150 ms later, one by one: _wvTbPinSync returned while the new instance had not read
// the bookmark store yet (a race with init's fire-and-forget read). Three reloads, because the old code lost
// that race only on some of them (Z10 1/1, Z11 1/2, 2026-12-07).
// NOT JUDGED: a reload whose start waited out its 1.5 s for the store (index.ts bmReady; initTimes says so). The bar
// then comes without its pins on purpose. 2026-12-23, 168 reloads on a busy machine: late in 7, each of them such a
// one, as often before and after that day's change of the start-up order. Another reload is made in its place.

describe("Weavero — a reload draws the left bar's pins with the bar (staging probe)", function () {
    this.timeout(300000);
    const RUNS = 3, MOST = 9, STORE_WAIT = 1500;
    let addon = null;

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
    });

    /** How long the start waited for the bookmark store: from its read (before phase 6) to the end of the wait. */
    const waited = (r) => (r.initTimes || []).filter((x) => /^phase (6 main windows|8 pref pane|5b bookmark store)/.test(x[0])).reduce((n, x) => n + x[1], 0);
    const judged = (r) => waited(r) < STORE_WAIT - 100;

    /** One reload, recorded. */
    async function measure() {
        const win = Zotero.getMainWindow();
        const doc = win.document;
        const BARS = ["zotero-items-toolbar", "zotero-collections-toolbar", "tab-bar-container", "zotero-title-bar", "zotero-tabs-toolbar"];
        const drawn = (el) => {
            try {
                const r = el.getBoundingClientRect();
                if (!(r.width > 0 && r.height > 0)) return false;
                const cs = win.getComputedStyle(el);
                return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
            } catch (e) { return false; }
        };
        const nameOf = (el) => el.id ? "#" + el.id : (el.localName + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
        const snap = () => {
            const ids = [];
            // Weavero's own elements in the main window's chrome (not inside reader frames).
            for (const el of doc.querySelectorAll("[id^='wv-']")) {
                if (el.closest("menupopup, panel, tooltip, popupset, template")) continue;
                if (drawn(el)) ids.push("#" + el.id);
            }
            // The children of Zotero's bars (native buttons Weavero hides or adds to).
            for (const bid of BARS) {
                const bar = doc.getElementById(bid);
                if (!bar) continue;
                for (const ch of bar.children) if (drawn(ch)) ids.push(bid + ">" + nameOf(ch));
            }
            return ids.sort();
        };
        const frames = [], events = [], gaps = [], muts = [];
        let prev = new Set(), t0 = 0, last = 0, running = true;
        // When the new instance shows up on Zotero.Weavero (its init starts right after), against the reload's t0.
        const p0 = wvT.plugin();
        let tNew = null;
        const seeNew = () => { try { if (tNew === null) { const pl = /** @type {any} */ (Zotero).Weavero && /** @type {any} */ (Zotero).Weavero.plugin; if (pl && pl !== p0) tNew = Date.now() - t0; } } catch (e) {} };
        const record = (src) => {
            const t = Date.now() - t0;
            const cur = snap();
            const curS = new Set(cur);
            const diff = [];
            for (const x of cur) if (!prev.has(x)) diff.push("+" + x);
            for (const x of prev) if (!curS.has(x)) diff.push("-" + x);
            if (diff.length) { for (const d of diff) events.push([t, src, d]); frames.push([t, src, cur]); }
            prev = curS;
        };
        const tick = () => {
            if (!running) return;
            const t = Date.now() - t0;
            if (last && t - last > 100) gaps.push([last, t - last]);
            last = t;
            seeNew();
            record("frame");
            win.requestAnimationFrame(tick);
        };
        const mo = new win.MutationObserver(() => { if (running) { const n = muts.length; if (n < 5000) muts.push(Date.now() - t0); seeNew(); record("mut"); } });
        t0 = Date.now();
        prev = new Set(snap());
        frames.push([0, "start", [...prev]]);
        mo.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "collapsed", "class", "style"] });
        win.requestAnimationFrame(tick);
        let tReady = null;
        try {
            /** @type {any} */ (Zotero)._weaveroReady = false;
            await addon.reload();
            for (let k = 0; k < 1200 && /** @type {any} */ (Zotero)._weaveroReady !== true; k++) await wvT.sleep(50);   // fixed-wait: polls readiness, bounded at 60 s
            tReady = Date.now() - t0;
            await wvT.sleep(5000);   // fixed-wait: the late passes and timers after readiness
        }
        finally {
            running = false;
            mo.disconnect();
        }
        const end = [...prev];
        // The new instance's init phases (index.ts init: [label, ms] in the order they ran, wiring entries of
        // 1 ms or more among them): with tNewMs they place each gap of the timeline in a phase.
        let initTimes = null;
        try { const pl = wvT.plugin(); initTimes = pl && pl !== p0 ? /** @type {any} */ (pl)._wvInitTimes || null : null; } catch (e) {}
        Zotero.debug("[wv-test] staging probe: ready " + tReady + " ms, " + events.length + " visibility events, " + gaps.length + " gaps > 100 ms");
        return { zotero: Zotero.version, readyMs: tReady, tNewMs: tNew, startCount: frames[0][2].length, endCount: end.length, end, frames, events, gaps, mutBatches: muts.length, initTimes };
    }

    it("three reloads: the row-1 pins appear in the left bar's batch, none added or hidden after it", async function () {
        let out = null;
        try { out = Services.env.get("WV_STAGING_OUT"); } catch (e) {}
        if (out && Services.appinfo.OS === "WINNT") out = out.replace(/\//g, "\\");   // IOUtils refuses a forward-slash Windows path
        const runs = [];
        try {
            for (let k = 0; k < MOST && runs.filter(judged).length < RUNS; k++) {
                runs.push(await measure());
                assert.strictEqual(/** @type {any} */ (Zotero)._weaveroReady, true, "reload " + (k + 1) + ": the plugin is back");
            }
        }
        finally {
            if (out) { try { await IOUtils.writeUTF8(out, JSON.stringify({ runs }, null, 1)); } catch (e) {} }
        }
        const isPin = (d) => /^[+-]#wv-lt-pin-/.test(d);
        for (const r of runs) assert.isTrue((r.initTimes || []).some((x) => x[0].startsWith("phase 5b bookmark store")), "the start says how long it waited for the store");
        assert.isAbove(runs.filter(judged).length, 0, "a reload whose store was read in time (waits: " + runs.map(waited).join(", ") + " ms)");
        const verdicts = runs.filter(judged).map((r, k) => {
            const bar = r.events.find(e => e[2] === "+#wv-lt-bar");
            const late = bar ? r.events.filter(e => isPin(e[2]) && e[0] > bar[0]).map(e => e[0] + " " + e[2]) : null;
            return { k: k + 1, tBar: bar ? bar[0] : null, pinsAtEnd: r.end.filter(x => x.startsWith("#wv-lt-pin-")).length, late };
        });
        for (const v of verdicts) {
            assert.isNotNull(v.tBar, "fixture, reload " + v.k + ": the left bar comes back (" + JSON.stringify(verdicts) + ")");
            assert.isAbove(v.pinsAtEnd, 0, "fixture, reload " + v.k + ": row 1 shows pins (" + JSON.stringify(verdicts) + ")");
        }
        assert.deepEqual(verdicts.map(v => v.late), verdicts.map(() => []), "no pin added or hidden after the bar's batch: " + JSON.stringify(verdicts));
    });
});
