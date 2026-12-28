/* global describe, it, before, after, assert, Zotero, IOUtils, PathUtils, ChromeUtils, wvT */
// The Researchers tab ("wvpeople", people.ts) across a plugin reload (MJT 2026-12-20 22:42: "The
// Researchers tab is taking some time to appear after a reload of the plugin. Can this be
// improved?"). Measured on linux-a before the change (ptab140), from the new instance's start: the
// tab's record read waited for the startup gate (~200 ms, 1.6 s when the update backup is
// taken, as at the install of a new version), and on Zotero 10 the START's guard held it ~4 s
// at a reload too. Now: the record is read beside the gate, a reload waits for no start guard,
// and the window's session filter brings it back as it is wired. Runs late (zz-): it reloads
// the plugin for every spec after it.
describe("Weavero — the Researchers tab across a plugin reload", function () {
    this.timeout(180000);
    // From the new instance's start to the tab back, drawn, measured on linux-a (ptab140, 2026-12-20,
    // 5 reloads each): after the change 280-420 ms on Zotero 11 and 10, plain or install -- right
    // after the windows' wiring; before it 300 ms (Zotero 11 plain), 1.7 s (Zotero 11 install, the
    // update backup), 4.3 s (Zotero 10, the start's guard). A limit of 600 ms was the check until
    // 1.4.0-dev.207: on a loaded machine the tab came back after it with nothing waited for (3 of
    // 13 red runs, 2026-12-23). Now a wide limit; the start's guard is lifted 3 s into the start at
    // the soonest (index.ts), so a tab back while it is on did not wait for it; the per-file gate is
    // held to its rule in test/unit/store-gate.unit.ts; the time is a line of the log.
    const LIMIT_MS = 20000;
    const isPp = (t) => /^wvpeople(-|$)/.test(String((t && t.type) || ""));
    let main, pdf, addon;

    before(async function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        if (!wvT.plugin()._wvPeopleOn()) wvT.absent("enablePeople on by default");
        main = Zotero.getMainWindow();
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        addon = await AddonManager.getAddonByID("weavero@mjthoraval");
        if (!addon) wvT.absent("the Weavero add-on in AddonManager");
        pdf = await wvT.createTestPDFItem("wv-people-reload");
        await Zotero.Reader.open(pdf.id);
        await wvT.waitFor(() => main.Zotero_Tabs._tabs.some((t) => t.data && t.data.itemID === pdf.id), 10000, 50);
    });

    after(async function () {
        try { const wv = wvT.plugin(); for (const w of Zotero.getMainWindows()) wv._wvPeopleTabClose(w); } catch (e) {}
        try {
            const Z = main.Zotero_Tabs;
            const ids = Z._tabs.filter((x) => x.data && x.data.itemID === pdf.id).map((x) => x.id);
            if (ids.length) Z.close(ids);
        } catch (e) {}
        try { wvT.plugin()._wvPeopleTabsPersist(true); } catch (e) {}
        await wvT.erase(pdf);
    });

    /** Every change of the window's selected tab from now on, with who made it (a short stack),
     *  for the "selected as it was" message: that check failed once on Zotero 10, in a long run
     *  under load, and passed alone and in 12 traced reloads (ptab140, 2026-12-20). Zotero_Tabs
     *  .select writes `_selectedID`; an accessor on the field sees every write without wrapping
     *  select, which Weavero wraps itself (tabs.ts, tab-split.ts). `stop()` puts the field back. */
    function traceSelection(Z, t0) {
        const log = [];
        let cur = Z._selectedID;
        Object.defineProperty(Z, "_selectedID", {
            configurable: true, enumerable: true,
            get() { return cur; },
            set(v) {
                if (v !== cur) {
                    const tab = Z._tabs.find((x) => x.id === v);
                    const stack = String(new Error().stack || "").split("\n").slice(1, 7)
                        .map((l) => l.replace(/@.*\//, "@")).filter(Boolean).join(" < ");
                    log.push({ ms: Date.now() - t0, to: (tab && tab.type) || String(v), stack });
                }
                cur = v;
            },
        });
        return { log, stop() { delete Z._selectedID; Z._selectedID = cur; } };
    }

    /** The People tab at `index`, `select`ed or not, its record written; then a reload. The
     *  tab's return timed from the new instance's appearance. */
    async function reloadWith(index, select) {
        const Z = main.Zotero_Tabs;
        const wv0 = wvT.plugin();
        wv0._wvPeopleTabClose(main);
        const t0 = wv0._wvPeopleTabOpen(main, { index, select });
        assert.ok(t0, "fixture: the tab");
        if (!select) Z.select("zotero-pane");
        // The record as it is now (the tab events' own write waits 800 ms).
        wv0._wvPeopleTabsPersist(true);
        const others = Z._tabs.filter((t) => !isPp(t)).map((t) => t.type + ":" + (t.data && t.data.itemID || ""));
        const selBefore = Z.selectedID === t0.id;
        /** @type {any} */ (Zotero)._weaveroReady = false;
        const trace = traceSelection(Z, Date.now());
        try {
            return await reloadAndCheck(Z, wv0, index, others, selBefore, trace);
        } finally {
            trace.stop();
        }
    }

    async function reloadAndCheck(Z, wv0, index, others, selBefore, trace) {
        const p = addon.reload();
        // The new instance: polled at 5 ms (its init yields at its first await).
        let lp = null;
        for (let i = 0; i < 6000 && !lp; i++) {
            const cur = wvT.plugin();
            if (cur && cur !== wv0) lp = cur;
            else await new Promise((r) => main.setTimeout(r, 5));
        }
        assert.ok(lp, "a new instance");
        const t1 = Date.now();
        /** What was still under way as the tab came back: the start's guard, the startup gate. */
        let then = null;
        const back = await wvT.waitFor(() => {
            const t = Z._tabs.find(isPp);
            if (!t || !main.document.querySelector("#wv-pp-root-" + t.id + " .wv-pp-main")) return null;
            then = { ms: Date.now() - t1, guard: !!lp._wvTabGroupRestoreGuard, gate: wvT.lib().wvStoreGate() };
            return t;
        }, LIMIT_MS, 5);
        assert.ok(back, "the tab back and drawn: " + JSON.stringify({ pending: lp._wvPpTabsPending, reason: lp._wvStartupReason, guard: lp._wvTabGroupRestoreGuard }));
        const closed = await Promise.race([then.gate.then(() => false), new Promise((r) => main.setTimeout(() => r(true), 0))]);
        const line = "[wv-test] measured: the Researchers tab back " + then.ms + " ms after the new instance; the start's guard "
            + (then.guard ? "on" : "off") + ", the startup gate " + (closed ? "closed" : "open");
        try { if (typeof /** @type {any} */ (globalThis).debug === "function") /** @type {any} */ (globalThis).debug(line); else Zotero.debug(line); } catch (e) {}
        assert.isTrue(then.guard, "back before the start's guard is lifted, not after it (" + then.ms + " ms)");
        await p;
        assert.ok(await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 50), "the plugin ready");
        const t = Z._tabs.find(isPp);
        assert.strictEqual(Z._tabs.filter(isPp).length, 1, "one tab");
        assert.strictEqual(Z._tabs.indexOf(t), index, "at its place");
        assert.strictEqual(Z.selectedID === t.id, selBefore, "selected as it was; the selections since the reload: " + JSON.stringify(trace.log));
        assert.deepEqual(Z._tabs.filter((x) => !isPp(x)).map((x) => x.type + ":" + (x.data && x.data.itemID || "")), others, "the other tabs as they were");
        assert.isFalse(Z.getState().some(isPp), "never in what Zotero saves");
        const root = main.document.getElementById("wv-pp-root-" + t.id);
        assert.ok(root && root.querySelector(".wv-pp-side") && root.querySelector(".wv-pp-main"), "its page drawn");
        return lp;
    }

    it("a reload: back at its place, selected, drawn", async function () {
        await reloadWith(1, true);
    });

    it("a reload: a background tab stays in the background", async function () {
        await reloadWith(2, false);
    });

    // The reads skip only the part of the startup gate that does not hold their file: a staged
    // restore holds every read to its end (master 2026-12-20 22:52: "a staged restore pending ...
    // must still hold the read"). A restore replaces the "data" stores only (backups.ts
    // _wvBkPutData): the tab's record (people-tabs.json, "session") is never restored; its data
    // (people.json) is, and is read with the tab.
    it("a staged restore: the tab comes back with the RESTORED researchers, read after the restore wrote them", async function () {
        const Z = main.Zotero_Tabs;
        const wv0 = wvT.plugin();
        const hasName = (p, first) => p._wvPeopleFindByName("Wvtestrestore", first).some((m) => m.match === "exact");
        const a = await wv0._wvPeopleCreate("Wvtestrestore", "Alpha");
        const b = await wv0._wvBackupNow("manual", { quiet: true });
        assert.isTrue(b.ok, "backed up: " + b.error);
        // After the backup the running instance has newer researchers, on disk too.
        await wv0._wvPeopleRemove(a.id);
        await wv0._wvPeopleCreate("Wvtestrestore", "Beta");
        wv0._wvPeopleTabClose(main);
        assert.ok(wv0._wvPeopleTabOpen(main, { index: 1, select: true }), "fixture: the tab");
        wv0._wvPeopleTabsPersist(true);
        const st = await wv0._wvBkStageRestore(b.name, { data: true, settings: false });
        assert.isTrue(st.ok, "staged: " + st.problem);
        /** @type {any} */ (Zotero)._weaveroReady = false;
        await addon.reload();
        assert.ok(await wvT.waitFor(() => /** @type {any} */ (Zotero)._weaveroReady === true, 60000, 50), "the plugin ready");
        const lp = wvT.plugin();
        const t = await wvT.waitFor(() => Z._tabs.find(isPp), 15000, 20);
        assert.ok(t, "the tab back");
        assert.strictEqual(Z._tabs.indexOf(t), 1, "at its place");
        assert.ok(await wvT.waitFor(() => !!lp._wvPeopleDB, 15000, 20), "its researchers loaded");
        assert.deepInclude((await lp._wvBkStateRead()).lastRestore, { ok: true, name: b.name }, "the restore ran");
        assert.isTrue(hasName(lp, "Alpha"), "the restored researcher");
        assert.isFalse(hasName(lp, "Beta"), "not the old instance's newer one: the read waited for the restore");
        for (const r of lp._wvPeopleAllSync().slice()) { if (r && /Wvtestrestore/.test(JSON.stringify(r))) await lp._wvPeopleRemove(r.id); }
    });

    it("an install of another version (the update backup taken): the same", async function () {
        // The update backup runs when the recorded version differs (backups.ts _wvBkClaimUpdateSync).
        const f = PathUtils.join(wvT.lib().wvStoreDir(), "backups", "state.json");
        let st = { v: 1 };
        try { st = JSON.parse(await IOUtils.readUTF8(f)); } catch (e) {}
        st.lastVersion = "0.0.0-wvtest";
        await IOUtils.writeUTF8(f, JSON.stringify(st));
        const lp = await reloadWith(1, true);
        // The backup's own claim says the update path ran (not the plain reload's).
        let after = {};
        for (const b = wvT.budget(30000); !b.over();) {
            try { after = JSON.parse(await IOUtils.readUTF8(f)); } catch (e) {}
            if (after.lastVersion && after.lastVersion !== "0.0.0-wvtest" && !after.updateClaim) break;
            await wvT.sleep(100);   // fixed-wait: polls the state file (waitFor takes no async check)
        }
        assert.notStrictEqual(after.lastVersion, "0.0.0-wvtest", "fixture: the update path ran: " + JSON.stringify(after));
        assert.isOk(after.lastVersion, "the state file read");
        assert.isNotOk(after.updateClaim, "the update backup ended: " + JSON.stringify(after));
        assert.ok(lp, "the new instance");
    });
});
