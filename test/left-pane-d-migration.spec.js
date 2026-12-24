/* global describe, it, before, beforeEach, after, assert, Zotero, Services, wvT */

// Layout D's one-time migration (src/modules/left-jumps.ts _wvLjMigrateOnce; MJT 2026-12-07, Q3 (a)
// "Switch once"): it drops the Feeds hiding that lay dormant under the Feeds tab -- the funnel's Feeds
// chip and the hidden Feeds section -- at once and again 15 s later, after the windows' restore. Until
// 2026-12-08 the late pass also took back a Feeds chip or section the USER set within those 15 s of
// the first 1.3.0 start (found by coll-funnel.spec.js :599 / :623 on Windows, which set the chip ~8 s
// after the runner's start; the cfset caller probe named the writer). The late pass now takes back only
// what a restore put there. The migration is run again here (its pref cleared), with the window's own
// funnel and hidden set as the spec found them put back at the end. Local fixtures only (one feed).

describe("Weavero — layout D's migration takes back a restored Feeds hiding, never the user's", function () {
    this.timeout(120000);
    const MIGRATED = "weavero.leftPaneD.migrated";
    const FEEDS_TAB = "weavero.leftTabFeeds";
    const DEF = "weavero.collFunnelDefault";
    const B = Services.prefs.getBranch("extensions.zotero.");
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any} */ let cv;
    /** @type {any} */ let F = null;
    /** @type {Record<string, any>} */ const prefsWas = {};
    let cfWas, hidWas;
    /** @type {Set<any>} */ let cfEmptyWas = new Set();
    const chip = () => wv._wvCfState(win).kinds.exc.includes("feeds");
    const section = () => wv._wvHidSectionHidden(win, "feeds");
    /** The migration again, as at the first start of a build with it. */
    const migrate = () => { Zotero.Prefs.clear(MIGRATED); wv._wvLjMigrateOnce(); };
    // The late pass runs 15 s after the migration; the checks come 3 s after it.
    const LATE = 18000;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLjMigrateOnce", "_wvCfState", "_wvCfSetState", "_wvCfRestore", "_wvCfCapture", "_wvCfChip",
            "_wvHidHide", "_wvHidRestore", "_wvHidCapture", "_wvHidSectionHidden"]) wvT.method(m);
        // The migration writes the funnel's default through _wvCfSetDefault: its JSON and every
        // collFunnelShow* box (review 2026-12-08); all of them put back in `after`.
        const keys = [MIGRATED, FEEDS_TAB, DEF].concat(B.getChildList("weavero.collFunnelShow"));
        for (const k of keys) prefsWas[k] = B.prefHasUserValue(k) ? Zotero.Prefs.get(k) : undefined;
        win = Zotero.getMainWindow();
        cv = win.ZoteroPane.collectionsView;
        cfWas = wv._wvCfCapture(win);
        hidWas = wv._wvHidCapture(win);
        cfEmptyWas = new Set(win.document.querySelectorAll(".wv-cf-empty"));
        // The Feeds tab off: on, the Feeds section cannot be hidden whole (pane.ts _wvHidCanHideSection).
        Zotero.Prefs.set(FEEDS_TAB, false);
        assert.ok(await wvT.waitFor(() => !win.document.querySelector(".wv-lt-tab-feeds:not([hidden])") || null, 8000, 50), "fixture: the Feeds tab off");
        await wv._wvCfSetState(win, null);
        await wv._wvHidRestore(win, null);
        F = /** @type {any} */ (new Zotero.Feed());
        F.name = "WVLJ feed"; F.description = ""; F.url = "http://wv-lj-test.invalid/feed.rss";
        F.refreshInterval = 12; F.cleanupReadAfter = 2; F.cleanupUnreadAfter = 30;
        await F.saveTx();
        assert.ok(await wvT.waitFor(() => { const i = cv.getRowIndexByID("F1"); return typeof i === "number" && i >= 0 ? true : null; }, 10000, 100), "fixture: the Feeds row in the tree");
    });

    after(async function () {
        try { await wv._wvCfRestore(win, cfWas || null); } catch (e) {}
        try { await wv._wvHidRestore(win, hidWas || null); } catch (e) {}
        // The window store keeps what the user had, not this spec's writes.
        try { wv._wvWindowStoreSaveDebounced(); } catch (e) {}
        try { if (F) await F.eraseTx(); } catch (e) {}
        // The chips here leave the funnel's "nothing matches" message built and, once the funnel is
        // restored, hidden: _wvCfDecorate builds it when needed and then only hides it. A later
        // window-unwire.spec.js round trip drops it (the unwire removes it, the wire builds it only
        // when it must show) and read the missing #wv-cf-empty id as wiring lost (merge tier
        // dl132m, part 8, 2026-12-11; the same as coll-funnel.spec.js after dl130s). The window as
        // this spec found it: a hidden message it made goes.
        try {
            await wv._wvCfRefreshWin(win);
            for (const m of [...win.document.querySelectorAll(".wv-cf-empty[hidden]")]) if (!cfEmptyWas.has(m)) m.remove();
        } catch (e) {}
        for (const k of Object.keys(prefsWas)) {
            try { if (prefsWas[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, prefsWas[k]); } catch (e) {}
        }
    });

    /** The user's (or a spec's) Feeds section hide, then Feeds chip, keeping what the funnel already
     *  holds. The section first: the chip takes the Feeds row out of the tree. */
    const userHides = async () => {
        const i = cv.getRowIndexByID("F1");
        assert.isNumber(i, "fixture: the Feeds row in the tree");
        await wv._wvHidHide([cv.getRow(i)], win);
        const st = wv._wvCfState(win);
        await wv._wvCfSetState(win, Object.assign({}, st, { kinds: { inc: [], exc: st.kinds.exc.concat(["feeds"]) } }));
        assert.isTrue(section(), "fixture: the user's Feeds section is hidden");
        assert.isTrue(chip(), "fixture: the user's Feeds chip is set");
    };
    const clearAll = async () => {
        await wv._wvCfSetState(win, null);
        await wv._wvHidRestore(win, null);
    };
    // Each test starts clean: a failed one skips its own clearAll (test rules, "set it FIRST").
    beforeEach(async function () { await clearAll(); });

    it("a Feeds section and a Feeds chip the user sets 1 s after the migration survive its late pass", async function () {
        migrate();
        // fixed-wait: the hiding comes 1 s after the migration, inside the late pass's 15 s.
        await wvT.sleep(1000);
        await userHides();
        // fixed-wait: past the migration's late pass (a wvTimeout of 15 s, no clock to advance).
        await wvT.sleep(LATE);
        assert.isTrue(section(), "the user's Feeds section, hidden after the migration, is still hidden after its late pass");
        assert.isTrue(chip(), "the user's Feeds chip, set after the migration, is still set after its late pass");
        await clearAll();
    });

    it("a Feeds section and a Feeds chip a restore puts back 1 s after the migration are taken back by its late pass", async function () {
        migrate();
        // fixed-wait: the restore comes 1 s after the migration, inside the late pass's 15 s.
        await wvT.sleep(1000);
        await wv._wvHidRestore(win, { groups: [], libs: [], feeds: [], hidden: {}, sections: ["feeds"] });
        await wv._wvCfRestore(win, { kinds: { exc: ["feeds"] } });
        assert.isTrue(section(), "fixture: the restored Feeds section is hidden");
        assert.isTrue(chip(), "fixture: the restored Feeds chip is set");
        // fixed-wait: past the migration's late pass (a wvTimeout of 15 s, no clock to advance).
        await wvT.sleep(LATE);
        assert.isFalse(section(), "the restored Feeds section (dormant under the old Feeds tab) is shown again by the late pass");
        assert.isFalse(chip(), "the restored Feeds chip (dormant under the old Feeds tab) is cleared by the late pass");
        await clearAll();
    });

    it("a window restored after the first pass, then a Feeds section and a Feeds chip set by the user: both survive the late pass", async function () {
        migrate();
        // fixed-wait: the restore comes 1 s after the migration, inside the late pass's 15 s.
        await wvT.sleep(1000);
        // The window's saved state, without Feeds: the Group Libraries section and the special rows hidden.
        await wv._wvHidRestore(win, { groups: [], libs: [], feeds: [], hidden: {}, sections: ["groups"] });
        await wv._wvCfRestore(win, { kinds: { exc: ["special"] } });
        assert.isFalse(section(), "fixture: the restored set hides no Feeds section");
        assert.isFalse(chip(), "fixture: the restored funnel has no Feeds chip");
        // fixed-wait: the user's hiding comes 0.5 s after the restore.
        await wvT.sleep(500);
        await userHides();
        // fixed-wait: past the migration's late pass (a wvTimeout of 15 s, no clock to advance).
        await wvT.sleep(LATE);
        assert.isTrue(section(), "the user's Feeds section, hidden after the restore, is still hidden after the late pass");
        assert.isTrue(chip(), "the user's Feeds chip, set after the restore, is still set after the late pass");
        assert.isTrue(wv._wvHidSectionHidden(win, "groups"), "the restored Group Libraries hiding is left alone");
        assert.include(wv._wvCfState(win).kinds.exc, "special", "the restored special-rows chip is left alone");
        await clearAll();
    });
    it("a user's hiding before a restore, and another chip or hide after it, never keep the Feeds hiding the restore put back", async function () {
        const dRow = () => { const i = cv.getRowIndexByID("D" + Zotero.Libraries.userLibraryID); return typeof i === "number" && i >= 0 ? cv.getRow(i) : null; };
        assert.ok(dRow(), "fixture: My Library's Duplicate Items row in the tree");
        migrate();
        // fixed-wait: the user's own Feeds hiding comes 0.5 s after the migration, before the restore.
        await wvT.sleep(500);
        await userHides();
        // fixed-wait: the restore comes 1 s after the migration, inside the late pass's 15 s.
        await wvT.sleep(500);
        await wv._wvHidRestore(win, { groups: [], libs: [], feeds: [], hidden: {}, sections: ["feeds"] });
        await wv._wvCfRestore(win, { kinds: { exc: ["feeds"] } });
        // fixed-wait: the user's other hiding comes 0.5 s after the restore.
        await wvT.sleep(500);
        // Another chip (Alt+click hides: the state, the restored Feeds chip included, is copied) and
        // another row hidden: neither puts the Feeds hiding on.
        await wv._wvCfChip(win, "kinds", "searches", true);
        const d = dRow();
        if (d) await wv._wvHidHide([d], win);
        assert.isTrue(section(), "fixture: the restored Feeds section is hidden");
        assert.isTrue(chip(), "fixture: the restored Feeds chip is set");
        // fixed-wait: past the migration's late pass (a wvTimeout of 15 s, no clock to advance).
        await wvT.sleep(LATE);
        assert.isFalse(section(), "the restored Feeds section is shown again: the user's hiding before the restore and the hide after it do not keep it");
        assert.isFalse(chip(), "the restored Feeds chip is cleared: the user's chip before the restore and the other chip after it do not keep it");
        assert.include(wv._wvCfState(win).kinds.exc, "searches", "the user's other chip is left alone");
        await clearAll();
    });
});
