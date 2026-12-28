/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// Reset All Settings to Default, and Restore Settings from a Saved Copy (MJT 2026-12-03:
// "I also want a way to reset all the Weavero settings to default manually"; scope: the
// settings only, his data untouched; a button in Settings with a confirmation, the current
// values saved to a file first so the reset can be undone). modules/prefs-reset.ts:
//   1. every user-set pref under extensions.zotero.weavero. goes back to its default -- the
//      table's, the families', and a key the table does not declare -- EXCEPT the window, tab
//      and pane state and the installation's records (lib/prefs-reset.ts wvPrKeep);
//   2. before that, the copy: <data dir>/weavero/backups/prefs-before-reset-<stamp>.json, every
//      user-set pref with its type; a copy that cannot be written stops the reset;
//   3. Weavero's data files are never touched;
//   4. a restore sets the copy's settings back (kept state untouched either way), the settings
//      it replaces saved first;
//   5. Settings: the block at the end of Backups, its two buttons through the plugin's dialogs.
//
// Runs in the runner's throwaway profile; every pref it changes is put back in `after`.
// WRITTEN, NOT YET RUN (2026-12-03, branch resetprefs): run it with
// `WV_TEST_ENTRIES=test/prefs-reset.spec.js npm test -- --exit-on-finish` before trusting it.

describe("Weavero — Reset All Settings to Default, and Restore Settings from a Saved Copy", function () {
    this.timeout(120000);
    const BR = "extensions.zotero.weavero.";
    const made = [];
    let wv, L, savedPrefs, dataBefore, bkDir;

    const branch = () => Services.prefs.getBranch(BR);
    const userSet = (k) => branch().prefHasUserValue(k);
    const get = (k) => Zotero.Prefs.get("weavero." + k);
    const set = (k, v) => Zotero.Prefs.set("weavero." + k, v);
    const wvDir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero");

    /** Every file under `dir` (recursive), `skip` top-level folders left out: [{ rel, path }]. */
    async function walk(dir, rel = "", skip = []) {
        const out = [];
        let kids = [];
        try { kids = await IOUtils.getChildren(dir); } catch (e) { return out; }
        for (const k of kids) {
            const name = PathUtils.filename(k);
            const r = rel ? rel + "/" + name : name;
            let st = null;
            try { st = await IOUtils.stat(k); } catch (e) { continue; }
            if (st.type === "directory") { if (!skip.includes(r)) out.push(...await walk(k, r, skip)); }
            else out.push({ rel: r, path: k });
        }
        return out;
    }
    /** Weavero's DATA files (lib/backup.ts "data"), each with its SHA-256. */
    async function dataSnapshot() {
        const out = {};
        for (const f of await walk(wvDir(), "", ["backups", "cited-by", "people-cache", "win-icons", "doc-layer", "refs-online", "restart-test", "pre-test"])) {
            if (L.wvBkClassify(f.rel) !== "data") continue;
            out[f.rel] = await L.wvBkSha256(await IOUtils.read(f.path));
        }
        return out;
    }
    /** Make the user-set prefs of the branch exactly `target`. */
    function putPrefsBack(target) {
        const b = branch();
        for (const k of b.getChildList("")) {
            if (!Object.prototype.hasOwnProperty.call(target, k) && b.prefHasUserValue(k)) { try { b.clearUserPref(k); } catch (e) {} }
        }
        for (const k of Object.keys(target)) {
            const v = target[k];
            try {
                if (typeof v === "boolean") b.setBoolPref(k, v);
                else if (typeof v === "number") b.setIntPref(k, v);
                else b.setStringPref(k, v);
            } catch (e) { Zotero.debug("[wv-test] prefs-reset: " + k + " not put back: " + e); }
        }
    }
    const readJSON = async (p) => JSON.parse(await IOUtils.readUTF8(p));

    before(async function () {
        wv = wvT.plugin();
        L = wvT.lib();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPrResetRun", "_wvPrRestoreRun", "_wvPrReadCopy", "_wvPrResetAsk", "_wvPrRestoreAsk", "_wvPrDir"]) wvT.method(m);
        if (!L || typeof L.wvPrUserPrefs !== "function") wvT.absent("lib.wvPrUserPrefs");
        if (typeof L.wvBkClassify !== "function") wvT.absent("lib.wvBkClassify");
        bkDir = wv._wvPrDir();
        savedPrefs = L.wvPrUserPrefs();
        dataBefore = await dataSnapshot();
    });

    after(async function () {
        try { putPrefsBack(savedPrefs); }
        finally {
            for (const p of made) { try { await IOUtils.remove(p, { recursive: true, ignoreAbsent: true }); } catch (e) {} }
        }
    });

    let resetPath = null;

    it("resets every setting, keeps the window / tab state and the records, saves the copy first", async () => {
        // A table boolean, int and string; a key the table does not declare (no default);
        // a made-up key (Weavero's branch, any name, is reset); a state key; a record.
        set("enableFilters", false);
        set("titleLinesCount", 5);
        set("sessionSort", "name");
        set("tabsMenuGroupByLibrary", true);
        set("wvSpecUnknown", "x");
        set("advSearchWindowSize", "900x700");
        set("wvSpecMigrated", true);
        const rep = await wv._wvPrResetRun();
        made.push(rep.path);
        assert.isTrue(rep.ok, JSON.stringify(rep));
        assert.deepEqual(rep.failed, []);
        assert.isAtLeast(rep.reset, 5, "the five settings at least");
        assert.isAtLeast(rep.kept, 2, "the state and the record kept");
        // Back at the defaults: the table's answer, no user value.
        for (const k of ["enableFilters", "titleLinesCount", "sessionSort", "tabsMenuGroupByLibrary", "wvSpecUnknown"]) assert.isFalse(userSet(k), k + " cleared");
        assert.strictEqual(get("enableFilters"), true);
        assert.strictEqual(get("titleLinesCount"), 2);
        assert.strictEqual(get("sessionSort"), "created");
        assert.strictEqual(get("tabsMenuGroupByLibrary"), undefined);
        // Kept.
        assert.strictEqual(get("advSearchWindowSize"), "900x700", "window state kept");
        assert.strictEqual(get("wvSpecMigrated"), true, "a migration record kept");
        // No user-set setting is left but kept ones.
        for (const k of Object.keys(L.wvPrUserPrefs())) assert.ok(L.wvPrKeep(k), "left set: " + k);
        // The copy: where, its name, its content.
        assert.strictEqual(PathUtils.parent(rep.path), bkDir, "in the backups folder");
        assert.match(PathUtils.filename(rep.path), /^prefs-before-reset-\d{8}-\d{6}(-\d+)?\.json$/);
        const doc = await readJSON(rep.path);
        assert.strictEqual(doc.format, "weavero-settings");
        assert.strictEqual(doc.kind, "before-reset");
        assert.strictEqual(doc.branch, BR);
        assert.deepInclude(doc.prefs, { enableFilters: false, titleLinesCount: 5, sessionSort: "name", tabsMenuGroupByLibrary: true, wvSpecUnknown: "x", advSearchWindowSize: "900x700", wvSpecMigrated: true });
        assert.deepInclude(doc.types, { enableFilters: "bool", titleLinesCount: "int", sessionSort: "string" });
        for (const k of ["enableFilters", "titleLinesCount", "sessionSort", "tabsMenuGroupByLibrary", "wvSpecUnknown"]) assert.include(doc.reset, k);
        assert.notInclude(doc.reset, "advSearchWindowSize");
        assert.notInclude(doc.reset, "wvSpecMigrated");
        // A backups listing ignores the copy (its name is no backup's).
        assert.isNull(L.wvBkParseName(PathUtils.filename(rep.path)));
        // The data: untouched.
        assert.deepEqual(await dataSnapshot(), dataBefore, "Weavero's data files unchanged");
        resetPath = rep.path;
    });

    it("nothing to reset: says so, writes no copy", async () => {
        const before = (await IOUtils.getChildren(bkDir)).length;
        const rep = await wv._wvPrResetRun();
        assert.strictEqual(rep.problem, "nothing");
        assert.isTrue(rep.ok);
        assert.strictEqual((await IOUtils.getChildren(bkDir)).length, before, "no file");
    });

    it("restores the copy: the settings back, the state untouched, the replaced settings saved first", async () => {
        if (!resetPath) assert.fail("the reset test did not run");
        set("advSearchWindowSize", "1000x800");      // state changed since: stays
        set("wvSpecLater", "y");                      // a setting the copy does not hold: cleared
        const copy = await wv._wvPrReadCopy(resetPath);
        assert.isTrue(copy.ok, JSON.stringify(copy));
        const rep = await wv._wvPrRestoreRun(copy.prefs, resetPath);
        made.push(rep.path);
        assert.isTrue(rep.ok, JSON.stringify(rep));
        assert.deepEqual(rep.failed, []);
        assert.strictEqual(get("enableFilters"), false);
        assert.strictEqual(get("titleLinesCount"), 5);
        assert.strictEqual(get("sessionSort"), "name");
        assert.strictEqual(get("tabsMenuGroupByLibrary"), true);
        assert.strictEqual(get("wvSpecUnknown"), "x", "a key created this session is created again");
        assert.isFalse(userSet("wvSpecLater"), "a setting the copy lacks is back at its default");
        assert.strictEqual(get("advSearchWindowSize"), "1000x800", "state untouched by a restore");
        assert.match(PathUtils.filename(rep.path), /^prefs-before-restore-\d{8}-\d{6}(-\d+)?\.json$/);
        const doc = await readJSON(rep.path);
        assert.strictEqual(doc.kind, "before-restore");
        assert.strictEqual(doc.prefs.wvSpecLater, "y", "the replaced settings are in the new copy");
        assert.deepEqual(await dataSnapshot(), dataBefore, "Weavero's data files unchanged");
    });

    it("the user's keys for online services are in none of the copies, and a reset keeps them", async () => {
        // Made-up keys, under the names that hold them (as a text, and encrypted) and the first ones of the 1.4.0 test builds.
        const FAKE = "wvFAKEkey0000";
        const was = Object.fromEntries(Object.values(L.WV_KEY_SERVICES).flatMap((r) => [r.clear, r.sealed]).map((n) => [n, Zotero.Prefs.get(n)]));
        const first = ["openalexApiKey", "semanticScholarApiKey"];
        try {
            for (const n of Object.keys(was)) Zotero.Prefs.set(n, FAKE);
            for (const k of first) set(k, FAKE);
            set("enableFilters", false);
            const reset = await wv._wvPrResetRun();
            made.push(reset.path);
            assert.isTrue(reset.ok, JSON.stringify(reset));
            for (const n of Object.keys(was)) assert.strictEqual(Zotero.Prefs.get(n), FAKE, "kept by the reset: " + n);
            const copy = await wv._wvPrReadCopy(reset.path);
            const restored = await wv._wvPrRestoreRun(copy.prefs, reset.path);
            made.push(restored.path);
            assert.isTrue(restored.ok, JSON.stringify(restored));
            for (const n of Object.keys(was)) assert.strictEqual(Zotero.Prefs.get(n), FAKE, "kept by the restore: " + n);
            const g5 = await wv._wvPrFreePath("g5-settings", new Date());
            made.push(g5);
            assert.isTrue(await wv._wvPrSave(g5, L.wvPrUserPrefs(), "before-g5-settings", []), "the copy written and read back");
            const held = [];
            for (const p of [reset.path, restored.path, g5]) if ((await IOUtils.readUTF8(p)).includes(FAKE)) held.push(PathUtils.filename(p).replace(/-\d.*/, ""));
            assert.deepEqual(held, [], "copies that hold a key");
        }
        finally {
            for (const n of Object.keys(was)) Zotero.Prefs.set(n, was[n] || "");
            for (const k of first) if (userSet(k)) Services.prefs.getBranch(BR).clearUserPref(k);
        }
    });

    it("a copy does not bring update settings, app links, the skipped question or links to files: theirs stay, the question names them", async () => {
        const file = PathUtils.join(bkDir, "wv-spec-held.json");
        made.push(file);
        // Not user-set here (updates.betaUrl is never written: a key with no default could not be cleared after).
        const HELD = { "updates.beta": true, "updates.betaUrl": "https://example.org/u.json", enableAppLinks: true, enableAppLinksSkipConfirm: true, enableFileScheme: true, remoteFileLinks: true };
        const KEYS = [...Object.keys(HELD), "enableMailtoScheme"];
        const was = {};
        for (const k of KEYS) { if (userSet(k)) { was[k] = get(k); branch().clearUserPref(k); } }
        const stubs = {}, asked = [];
        const stub = (name, fn) => { stubs[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined; wv[name] = fn; };
        try {
            set("enableMailtoScheme", true);     // the user's own, which the copy lacks: stays on
            set("sessionSort", "created");
            await IOUtils.writeUTF8(file, JSON.stringify({ format: "weavero-settings", schema: 1, branch: BR, prefs: Object.assign({ sessionSort: "name" }, HELD) }));
            stub("_wvPrPick", async () => file);
            stub("_wvPrConfirm", (_w, _title, body) => { asked.push(body); return true; });
            stub("_wvPrAskRestart", () => false);
            stub("_wvPrAlert", () => {});
            const rep = await wv._wvPrRestoreAsk(wvT.win());
            made.push(rep.path);
            assert.isTrue(rep.ok, JSON.stringify(rep));
            assert.strictEqual(get("sessionSort"), "name", "an ordinary setting is restored");
            for (const k of Object.keys(HELD)) assert.isFalse(userSet(k), k + " is not taken from the copy");
            assert.strictEqual(get("enableMailtoScheme"), true, "and one the copy lacks is not cleared");
            assert.strictEqual(asked.length, 1);
            const body = asked[0].replace(/[\u2068\u2069]/g, "");
            for (const s of ["Not taken from the file: ", "update settings", "app links and their schemes", "Open without confirmation dialog", "links to files"]) assert.include(body, s);
            // The same copy again: nothing left to restore, and the status still names them.
            const again = await wv._wvPrRestoreAsk(wvT.win());
            if (again.problem === "nothing") assert.include(wv._wvPrStatusText(again), "Not taken from the file");
            else made.push(again.path);
            assert.strictEqual(again.problem, "nothing", JSON.stringify(again));
        }
        finally {
            for (const k of Object.keys(stubs)) { if (stubs[k] === undefined) delete wv[k]; else wv[k] = stubs[k]; }
            for (const k of KEYS) { try { if (k in was) set(k, was[k]); else if (userSet(k)) branch().clearUserPref(k); } catch (e) {} }
        }
    });

    // Until 2026-12-26 four groups of settings stayed at their defaults, though the reset said its copy puts everything back.
    it("the copy a reset made brings back update settings, app links, the skipped question and links to files; the same copy changed does not", async () => {
        const OWN = { "updates.beta": true, enableAppLinks: true, enableAppLinksSkipConfirm: true, enableFileScheme: true, remoteFileLinks: true };
        const was = {};
        for (const k of Object.keys(OWN)) if (userSet(k)) was[k] = get(k);
        const stubs = {}, asked = [];
        const stub = (name, fn) => { stubs[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined; wv[name] = fn; };
        try {
            for (const k of Object.keys(OWN)) set(k, OWN[k]);
            const reset = await wv._wvPrResetRun();
            made.push(reset.path);
            assert.isTrue(reset.ok, JSON.stringify(reset));
            for (const k of Object.keys(OWN)) assert.isFalse(userSet(k), k + " is reset");
            // Changed by a hand, or another program: any file.
            const other = PathUtils.join(bkDir, "wv-spec-changed.json");
            made.push(other);
            await IOUtils.writeUTF8(other, (await IOUtils.readUTF8(reset.path)) + "\n");
            let file = other;
            stub("_wvPrPick", async () => file);
            stub("_wvPrConfirm", (_w, _title, body) => { asked.push(body.replace(/[\u2068\u2069]/g, "")); return true; });
            stub("_wvPrAskRestart", () => false);
            stub("_wvPrAlert", () => {});
            const r1 = await wv._wvPrRestoreAsk(wvT.win());
            if (r1.path) made.push(r1.path);
            for (const k of Object.keys(OWN)) assert.isFalse(userSet(k), k + " is not taken from the changed file");
            asked.length = 0;
            file = reset.path;
            const r2 = await wv._wvPrRestoreAsk(wvT.win());
            made.push(r2.path);
            assert.isTrue(r2.ok, JSON.stringify(r2));
            for (const k of Object.keys(OWN)) assert.strictEqual(get(k), OWN[k], k + " is back");
            assert.lengthOf(asked, 1);
            assert.notInclude(asked[0], "Not taken from the file", "nothing is left out");
        }
        finally {
            for (const k of Object.keys(stubs)) { if (stubs[k] === undefined) delete wv[k]; else wv[k] = stubs[k]; }
            for (const k of Object.keys(OWN)) { try { if (k in was) set(k, was[k]); else if (userSet(k)) branch().clearUserPref(k); } catch (e) {} }
        }
    });

    it("a copy that cannot be written stops the reset: nothing is cleared", async () => {
        set("enableFilters", false);
        // A folder where the file should go: the write and the read-back fail for real.
        const blocked = PathUtils.join(bkDir, "wv-spec-blocked.json");
        await IOUtils.makeDirectory(blocked, { ignoreExisting: true, createAncestors: true });
        made.push(blocked);
        const rep = await wv._wvPrResetRun(blocked);
        assert.isFalse(rep.ok);
        assert.strictEqual(rep.problem, "write");
        assert.strictEqual(rep.reset, 0);
        assert.strictEqual(get("enableFilters"), false, "nothing cleared");
        assert.isTrue(userSet("sessionSort"), "nothing cleared");
    });

    it("a file that is not a copy of the settings is refused, nothing changed", async () => {
        const other = PathUtils.join(bkDir, "wv-spec-other.json");
        const junk = PathUtils.join(bkDir, "wv-spec-junk.json");
        const bad = PathUtils.join(bkDir, "wv-spec-bad.json");
        made.push(other, junk, bad);
        await IOUtils.writeUTF8(other, JSON.stringify({ format: "weavero-export", prefs: {} }));
        await IOUtils.writeUTF8(junk, "not json {");
        await IOUtils.writeUTF8(bad, JSON.stringify({ format: "weavero-settings", prefs: { enableFilters: 1.5 } }));
        assert.deepEqual(await wv._wvPrReadCopy(other), { ok: false, problem: "not-settings" });
        assert.deepEqual(await wv._wvPrReadCopy(junk), { ok: false, problem: "not-settings" });
        assert.isTrue(await IOUtils.exists(junk), "a file that does not parse is left where it is");
        assert.deepEqual(await wv._wvPrReadCopy(bad), { ok: false, problem: "damaged" });
        assert.deepEqual(await wv._wvPrReadCopy(PathUtils.join(bkDir, "wv-spec-none.json")), { ok: false, problem: "unreadable" });
    });

    it("Settings: the block ends the Backups section; Reset and Restore go through the dialogs, the pane shows the defaults", async () => {
        const stubs = {};
        const stub = (name, fn) => { stubs[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined; wv[name] = fn; };
        const asked = [], restartAsked = [];
        let restarted = 0;
        stub("_wvPrConfirm", (_w, title, body) => { asked.push({ title, body }); return true; });
        stub("_wvPrAskRestart", (_w, title, body) => { restartAsked.push({ title, body }); return false; });
        stub("_wvPrAlert", () => {});
        stub("_wvBkRestartNow", () => { restarted++; });
        const pw = Zotero.Utilities.Internal.openPreferences("general");
        try {
            const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
            assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
            await pw.Zotero_Preferences.navigateToPane(paneID());
            const doc = pw.document;
            const block = await wvT.waitFor(() => doc.getElementById("wv-pr-block"), 15000, 50);
            assert.ok(block, "the block");
            assert.ok(await wvT.waitFor(() => block.getAttribute("data-wv-bound") === "true", 15000, 50), "bound");
            assert.strictEqual(block.getAttribute("data-wv-in"), "backups", "a search block of the Backups section");
            assert.isTrue(block.classList.contains("wv-block-end"), "the section's last block");
            assert.strictEqual(block.previousElementSibling && block.previousElementSibling.id, "wv-bk-block", "right after the backups block");
            const btnReset = doc.getElementById("wv-pr-reset"), btnRestore = doc.getElementById("wv-pr-restore");
            assert.ok(await wvT.waitFor(() => /\S/.test(btnReset.textContent) && /\S/.test(btnRestore.textContent), 10000, 50), "labelled");
            assert.strictEqual(btnReset.textContent.trim(), "Reset All Settings to Default…");
            assert.strictEqual(btnRestore.textContent.trim(), "Restore Settings from a Saved Copy…");
            const status = () => String(doc.getElementById("wv-pr-status").textContent || "");
            // A hand-bound control (the title lines' count) and a native box, off their defaults.
            set("titleLinesCount", 6);
            set("enableFilters", false);
            btnReset.click();
            assert.ok(await wvT.waitFor(() => /^Reset:/.test(status()), 15000, 50), "status: " + status());
            assert.strictEqual(asked.length, 1, "asked once");
            assert.include(asked[0].body, "prefs-before-reset-", "the dialog names the copy");
            assert.include(asked[0].body, "Your data stays as it is", "the dialog says what is kept");
            assert.strictEqual(restartAsked.length, 1, "the restart offered");
            assert.strictEqual(restarted, 0, "Later: no restart");
            assert.strictEqual(get("titleLinesCount"), 2);
            const count = /** @type {any} */ (doc.getElementById("wv-title-lines-count"));
            if (count) assert.strictEqual(String(count.value), "2", "the pane's own control reads the default again");
            const box = /** @type {any} */ (doc.querySelector('checkbox[preference="extensions.zotero.weavero.enableFilters"]'));
            if (box) assert.ok(await wvT.waitFor(() => box.checked === true, 5000, 50), "the native box follows");
            // Restore, the file picked by the stub.
            const copies = (await IOUtils.getChildren(bkDir)).filter((p) => /prefs-before-reset-/.test(PathUtils.filename(p))).sort();
            const last = copies[copies.length - 1];
            made.push(...copies);
            stub("_wvPrPick", async () => last);
            asked.length = 0;
            btnRestore.click();
            assert.ok(await wvT.waitFor(() => /^Restored from/.test(status()), 15000, 50), "status: " + status());
            assert.strictEqual(asked.length, 1, "asked once");
            assert.strictEqual(get("titleLinesCount"), 6);
            assert.strictEqual(get("enableFilters"), false);
            if (count) assert.strictEqual(String(count.value), "6", "the pane's own control reads the restored value");
            for (const p of await IOUtils.getChildren(bkDir)) if (/prefs-before-restore-/.test(PathUtils.filename(p))) made.push(p);
        }
        finally {
            for (const k of Object.keys(stubs)) { if (stubs[k] === undefined) delete wv[k]; else wv[k] = stubs[k]; }
            try { pw.close(); } catch (e) {}
        }
    });
});
