/* global describe, it, before, after, afterEach, assert, wvT, Zotero, IOUtils, PathUtils, Services, ChromeUtils, Components */

// The opt-in beta channel (modules/updates.ts, lib/update-channel.ts; MJT 2026-12-09, plan
// work/beta-optin-plan-2026-12-09.md, decisions Q1-Q6). Contracts:
//   - Zotero's own version order agrees with Weavero's: a beta sorts below its release, a test build below
//     the release it leads to (the unit test checks the rule in Node, this one against Gecko);
//   - nothing runs in the runner by default (weavero.updates.auto false in the test prefs);
//   - betas on: the newest beta above the installed version is installed when Zotero updates Weavero by itself,
//     offered (a notice with Install) when the user turned that off for Weavero (Q5);
//   - a test build is never replaced; the newer release is offered (Q6);
//   - a manifest that cannot be read: "failed", nothing installed;
//   - ticking "Get beta versions" asks first; Cancel leaves the pref off; unticking asks nothing (Q2);
//   - an update just installed is announced once (Q1);
//   - the Report link opens the Beta report form with the versions filled in (Q3);
//   - Zotero's automatic-updates setting for Weavero (the Plugins window) is what decides (Q5);
//   - Settings -> Weavero -> Updates shows the box (not natively bound), Check Now, the status line.
//   - only an entry on the repository's own release page, with its hash, is used, and only a file that is
//     Weavero at that version is installed; a release or a beta reads the published manifests only.
// The manifests are local files (_wvUpdManifestUrl is stubbed: withPrefs); the install itself is stubbed here
// (it replaces the running plugin) and proven live in a throwaway profile (the plan's "Done when").
// FAILS before betaopt (no module, no section).

describe("Weavero — the opt-in beta channel", function () {
    this.timeout(90000);
    /** @type {any} */ let wv;
    /** @type {any} */ let lib;
    let dir = "";
    const stubs = new Map();
    const stub = (name, fn) => {
        if (!stubs.has(name)) stubs.set(name, Object.prototype.hasOwnProperty.call(wv, name) ? { own: true, v: wv[name] } : { own: false });
        wv[name] = fn;
    };
    const unstubAll = () => {
        for (const [name, s] of stubs) { if (s.own) wv[name] = s.v; else delete wv[name]; }
        stubs.clear();
    };
    const ID = "weavero@mjthoraval";
    const entry = (version, max) => ({
        version, update_link: "https://github.com/mjthoraval/Weavero/releases/download/v" + version + "/weavero.xpi", update_hash: "sha512:" + "0".repeat(128),
        applications: { zotero: { strict_min_version: "6.999", strict_max_version: max || "99.*" } },
    });
    const manifest = (...entries) => ({ addons: { [ID]: { updates: entries } } });
    const writeJson = async (name, data) => {
        const p = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(p, JSON.stringify(data));
        return Services.io.newFileURI(Zotero.File.pathToFile(p)).spec;
    };
    /** Run `fn` with several weavero prefs set, each put back as wvT.withPref does. The two manifest URLs stand
     *  for the published ones whatever build is "installed" (the pref alone counts on a test build only). */
    const withPrefs = async (o, fn) => {
        const urls = { beta: o["updates.betaUrl"], release: o["updates.releaseUrl"] };
        if (urls.beta || urls.release) stub("_wvUpdManifestUrl", (which) => urls[which] || "file:///wv-no-such-manifest.json");
        const keys = Object.keys(o);
        const step = async (i) => (i >= keys.length ? fn() : wvT.withPref("weavero." + keys[i], o[keys[i]], () => step(i + 1)));
        return step(0);
    };
    const toast = () => {
        const w = Zotero.getMainWindow();
        return w && w.document.getElementById("wv-upd-toast");
    };
    const clearToast = () => { const t = toast(); if (t) t.remove(); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvUpdCheck", "_wvUpdStatus", "_wvUpdSetBeta", "_wvUpdNoticeAfterUpdate", "_wvUpdIssueUrl", "_wvUpdAutoUpdate"]) wvT.method(m);
        lib = Zotero.Weavero.lib;
        if (!lib || typeof lib.wvUpdCompare !== "function") wvT.absent("lib.wvUpdCompare");
        dir = PathUtils.join(PathUtils.tempDir, "wv-test-upd-" + Date.now());
        await IOUtils.makeDirectory(dir, { ignoreExisting: true, createAncestors: true });
    });

    afterEach(function () {
        unstubAll();
        clearToast();
        wv._wvUpdChoice = null;
        wv._wvUpdOffered = undefined;
    });

    after(async function () {
        try { await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true }); } catch (e) {}
        for (const k of ["updates.lastCheck", "updates.lastResult"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
    });

    it("Zotero's own version order agrees with Weavero's: a beta below its release, a test build below the next release", function () {
        const pairs = [
            ["1.4.0-beta.2", "1.4.0"], ["1.3.0", "1.4.0-beta.1"], ["1.4.0-beta.9", "1.4.0-beta.10"],
            ["1.3.1-dev.5", "1.3.1"], ["1.3.1-betaopt.2", "1.3.1"], ["1.3.1-dev.5", "1.4.0-beta.1"],
            ["1.3.0", "1.3.0.1"], ["1.3", "1.3.1"], ["11.0.0-beta.4", "11.0.0"], ["11.0.0", "11.*"],
            ["0.21.2-issue48.dev.1", "0.21.2"], ["1.4.0-beta.2", "1.4.0-beta.2"],
        ];
        for (const [a, b] of pairs) {
            const z = Math.sign(Services.vc.compare(a, b)), w = Math.sign(lib.wvUpdCompare(a, b));
            assert.equal(w, z, a + " vs " + b + ": Weavero " + w + ", Gecko " + z);
            assert.equal(Math.sign(lib.wvUpdCompare(b, a)), Math.sign(Services.vc.compare(b, a)), b + " vs " + a);
        }
    });

    it("nothing runs in the runner by default: no timer, no check", function () {
        assert.isFalse(!!Zotero.Prefs.get("weavero.updates.auto"), "the runner sets weavero.updates.auto false");
        assert.notOk(wv._wvUpdT, "no check scheduled");
    });

    it("betas on, Zotero updates Weavero by itself: the newest beta above the installed version is installed", async function () {
        const betaUrl = await writeJson("beta-a.json", manifest(entry("1.4.0-beta.2"), entry("1.4.0-beta.1"), entry("1.3.0"), entry("9.0.0-beta.1", "6.*")));
        const installed = [];
        stub("_wvUpdInstalled", () => "1.3.0");
        stub("_wvUpdAutoUpdate", () => true);
        stub("_wvUpdInstall", async (e) => { installed.push(e.version); return true; });
        await withPrefs({ "updates.beta": true, "updates.betaUrl": betaUrl }, async () => {
            const st = await wv._wvUpdCheck({ manual: false });
            assert.deepEqual(installed, ["1.4.0-beta.2"], "the newest fitting beta, once (9.0.0-beta.1 does not fit this Zotero)");
            assert.equal(st.choice.action, "install");
            assert.equal(st.lastResult, "ok");
            assert.isAbove(st.lastCheck, Date.now() - 60000, "the check's time is kept");
        });
    });

    it("betas on, automatic updates off for Weavero: the beta is offered once, never installed", async function () {
        const betaUrl = await writeJson("beta-b.json", manifest(entry("1.4.0-beta.2"), entry("1.3.0")));
        const installed = [];
        stub("_wvUpdInstalled", () => "1.3.0");
        stub("_wvUpdAutoUpdate", () => false);
        stub("_wvUpdInstall", async (e) => { installed.push(e.version); return true; });
        await withPrefs({ "updates.beta": true, "updates.betaUrl": betaUrl }, async () => {
            const st = await wv._wvUpdCheck({ manual: false });
            assert.deepEqual(installed, [], "nothing installed");
            assert.equal(st.choice.action, "offer");
            const t = toast();
            assert.ok(t, "the offer notice");
            assert.include(t.textContent, "1.4.0-beta.2");
            const buttons = [...t.querySelectorAll("button")];
            assert.equal(buttons.length, 2, "Install and Remind Me Later");
            buttons[0].click();
            assert.ok(await wvT.waitFor(() => installed.length === 1, 5000, 50), "Install installs it");
            assert.deepEqual(installed, ["1.4.0-beta.2"]);
            clearToast();
            await wv._wvUpdCheck({ manual: false });
            assert.notOk(toast(), "once per version per session");
        });
    });

    it("a test build is never replaced, even with betas on; the newer release is offered (amber)", async function () {
        const betaUrl = await writeJson("beta-c.json", manifest(entry("1.4.0-beta.2"), entry("1.3.1")));
        const releaseUrl = await writeJson("release-c.json", manifest(entry("1.3.1")));
        const installed = [];
        stub("_wvUpdInstalled", () => "1.3.1-dev.5");
        stub("_wvUpdAutoUpdate", () => true);
        stub("_wvUpdInstall", async (e) => { installed.push(e.version); return true; });
        await withPrefs({ "updates.beta": true, "updates.betaUrl": betaUrl, "updates.releaseUrl": releaseUrl }, async () => {
            const st = await wv._wvUpdCheck({ manual: false });
            assert.deepEqual(installed, [], "never replaced");
            assert.equal(st.kind, "test");
            assert.equal(st.choice.reason, "test-build");
            assert.equal(st.choice.entry.version, "1.3.1");
            const t = toast();
            assert.ok(t, "the notice");
            assert.include(t.textContent, "1.3.1");
            assert.include(t.textContent, "1.3.1-dev.5");
        });
    });

    it("a manifest that cannot be read: the check says failed and installs nothing", async function () {
        const installed = [];
        stub("_wvUpdInstalled", () => "1.3.0");
        stub("_wvUpdAutoUpdate", () => true);
        stub("_wvUpdInstall", async (e) => { installed.push(e.version); return true; });
        const missing = Services.io.newFileURI(Zotero.File.pathToFile(PathUtils.join(dir, "no-such.json"))).spec;
        await withPrefs({ "updates.beta": true, "updates.betaUrl": missing }, async () => {
            const st = await wv._wvUpdCheck({ manual: false });
            assert.equal(st.lastResult, "failed");
            assert.deepEqual(installed, []);
        });
    });

    it("an entry with another address or without a whole hash is left out; a manifest with no other entry is a failed check", async function () {
        const away = Object.assign(entry("1.4.0-beta.9"), { update_link: "https://example.org/v1.4.0-beta.9/weavero.xpi" });
        const bare = Object.assign(entry("1.4.0-beta.8"), { update_hash: undefined });
        const installed = [];
        stub("_wvUpdInstalled", () => "1.3.0");
        stub("_wvUpdAutoUpdate", () => true);
        stub("_wvUpdInstall", async (e) => { installed.push(e.version); return true; });
        const some = await writeJson("beta-e.json", manifest(away, bare, entry("1.4.0-beta.2")));
        await withPrefs({ "updates.beta": true, "updates.betaUrl": some }, async () => {
            const st = await wv._wvUpdCheck({ manual: false });
            assert.deepEqual(installed, ["1.4.0-beta.2"], "the newest entry that can be used");
            assert.equal(st.lastResult, "ok");
        });
        installed.length = 0;
        const none = await writeJson("beta-f.json", manifest(away, bare));
        await withPrefs({ "updates.beta": true, "updates.betaUrl": none }, async () => {
            const st = await wv._wvUpdCheck({ manual: false });
            assert.deepEqual(installed, []);
            assert.equal(st.lastResult, "failed");
        });
    });

    it("a release and a beta read the published manifests whatever the prefs say; a test build reads the prefs'", async function () {
        const read = [];
        stub("_wvUpdAutoUpdate", () => false);
        stub("_wvUpdFetchJson", async (url) => { read.push(url); return manifest(); });
        const mine = "https://example.org/release.json", mineB = "https://example.org/beta.json";
        const pub = "https://github.com/mjthoraval/Weavero/releases/download/release/";
        const set = async (fn) => wvT.withPref("weavero.updates.beta", true, () => wvT.withPref("weavero.updates.betaUrl", mineB,
            () => wvT.withPref("weavero.updates.releaseUrl", mine, fn)));
        await set(async () => {
            for (const v of ["1.3.0", "1.4.0-beta.1"]) {
                read.length = 0;
                stub("_wvUpdInstalled", () => v);
                await wv._wvUpdCheck({ manual: true });
                assert.isAbove(read.length, 0, v);
                for (const u of read) assert.include([pub + "update.json", pub + "update-beta.json"], u, v);
            }
            read.length = 0;
            stub("_wvUpdInstalled", () => "1.4.0-dev.5");
            await wv._wvUpdCheck({ manual: true });
            assert.deepEqual(read, [mine], "a test build");
        });
    });

    // Until 2026-12-26 it was taken for one under way, waited for, and never started: "Installing..." for good.
    it("an update Zotero's own check found and did not install: the button installs", async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const found = await AddonManager.getInstallForURL("http://127.0.0.1:9/v9.9.8/weavero.xpi", { name: "Weavero", version: "9.9.8", telemetryInfo: { source: "test" } });
        let started = 0;
        stub("_wvUpdGetInstall", async () => ({ addListener() {}, install: async () => { started++; } }));
        try {
            assert.strictEqual(found.state, AddonManager.STATE_AVAILABLE, "fixture: found, not started");
            assert.include(await AddonManager.getAllInstalls(), found, "fixture: Zotero lists it");
            assert.isTrue(await wv._wvUpdInstall(entry("9.9.8")));
            assert.strictEqual(started, 1, "an install is started");
            assert.isTrue(await wv._wvUpdInstallEnd, "and its end is known");
        }
        finally { found.cancel(); }
    });

    it("the install takes no entry with another address, and no file but Weavero at that version", async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const asked = [];
        const seen = { onNewInstall(i) { asked.push(String(i.sourceURI && i.sourceURI.spec)); } };
        AddonManager.addInstallListener(seen);
        try {
            const away = Object.assign(entry("9.9.9"), { update_link: "http://127.0.0.1:9/v9.9.9/weavero.xpi" });
            assert.isFalse(await wv._wvUpdInstall(away), "refused");
            assert.deepEqual(asked, [], "no download started");
        }
        finally { AddonManager.removeInstallListener(seen); }

        const OTHER = "wv-spec-other@example.org";
        const xpi = PathUtils.join(dir, "other.xpi");
        const zw = Components.classes["@mozilla.org/zipwriter;1"].createInstance(Components.interfaces.nsIZipWriter);
        zw.open(Zotero.File.pathToFile(xpi), 0x02 | 0x08 | 0x20);
        const add = (name, text) => {
            const s = Components.classes["@mozilla.org/io/string-input-stream;1"].createInstance(Components.interfaces.nsIStringInputStream);
            s.setByteStringData(text);
            zw.addEntryStream(name, Date.now() * 1000, 0, s, false);
        };
        add("manifest.json", JSON.stringify({
            manifest_version: 2, name: "Weavero spec: another plugin", version: "9.9.9",
            applications: { zotero: { id: OTHER, update_url: "https://example.org/update.json", strict_min_version: "6.999", strict_max_version: "99.*" } },
        }));
        add("bootstrap.js", "function install() {} function startup() {} function shutdown() {} function uninstall() {}");
        zw.close();
        const url = Services.io.newFileURI(Zotero.File.pathToFile(xpi)).spec;
        try {
            const held = await AddonManager.getInstallForURL(url, { name: "Weavero", version: "9.9.9" });
            held.addListener(wv._wvUpdInstallListener({ version: "9.9.9" }));
            let end = "installed";
            try { await held.install(); } catch (e) { end = "stopped"; }
            assert.equal(end, "stopped", "the install ends without installing");
            assert.isNull(await AddonManager.getAddonByID(OTHER), "another plugin at the link is not installed");
            // The fixture is a plugin Zotero installs: without the listener it is.
            const free = await AddonManager.getInstallForURL(url, { name: "Weavero", version: "9.9.9" });
            await free.install();
            assert.ok(await AddonManager.getAddonByID(OTHER), "fixture: the file installs by itself");
        }
        finally {
            const a = await AddonManager.getAddonByID(OTHER);
            if (a) await a.uninstall();
        }
        const l = wv._wvUpdInstallListener({ version: "1.4.0" });
        assert.isTrue(l.onInstallStarted({ addon: { id: ID, version: "1.4.0" } }), "Weavero at the version announced");
        assert.isFalse(l.onInstallStarted({ addon: { id: ID, version: "1.3.0" } }), "another version");
        assert.isFalse(l.onInstallStarted({ addon: null }), "no plugin");
    });

    it("Check Now with betas off: the release check, as the Plugins window's Check for Updates", async function () {
        const releaseUrl = await writeJson("release-d.json", manifest(entry("1.3.1"), entry("1.3.0")));
        const installed = [];
        stub("_wvUpdInstalled", () => "1.3.0");
        stub("_wvUpdAutoUpdate", () => true);
        stub("_wvUpdInstall", async (e) => { installed.push(e.version); return true; });
        await withPrefs({ "updates.beta": false, "updates.releaseUrl": releaseUrl }, async () => {
            let st = await wv._wvUpdCheck({ manual: false });
            assert.deepEqual(installed, [], "the hourly check leaves releases to Zotero's own updater");
            st = await wv._wvUpdCheck({ manual: true });
            assert.deepEqual(installed, ["1.3.1"]);
            assert.equal(st.choice.reason, "release");
        });
    });

    it("ticking asks first: Cancel leaves betas off; Get Betas turns them on and checks at once; unticking asks nothing", async function () {
        const asked = [];
        let checks = 0;
        stub("_wvUpdCheck", async () => { checks++; return wv._wvUpdStatus(); });
        await withPrefs({ "updates.beta": false }, async () => {
            stub("_wvUpdAsk", () => { asked.push(1); return false; });
            assert.isFalse(await wv._wvUpdSetBeta(true, null));
            assert.isFalse(!!Zotero.Prefs.get("weavero.updates.beta"), "Cancel: still off");
            assert.equal(checks, 0);
            stub("_wvUpdAsk", () => { asked.push(2); return true; });
            assert.isTrue(await wv._wvUpdSetBeta(true, null));
            assert.isTrue(!!Zotero.Prefs.get("weavero.updates.beta"), "Get Betas: on");
            assert.equal(checks, 1, "a check at once");
            stub("_wvUpdAsk", () => { asked.push(3); return true; });
            assert.isTrue(await wv._wvUpdSetBeta(false, null));
            assert.isFalse(!!Zotero.Prefs.get("weavero.updates.beta"), "off");
            assert.deepEqual(asked, [1, 2], "unticking asks nothing");
        });
    });

    it("the sign-up question says betas can change and that feedback is very useful, in a GitHub issue", function () {
        let seen = null;
        const P = Services.prompt;
        // A stand-in for the modal dialog: the real one would block the runner. Through the plugin's override:
        // a property set on Services.prompt here is not seen from the plugin's scope (2026-12-09, both legs of
        // betaoptp1 held 55 min by the real dialog).
        wv._wvPromptOverride = {
            BUTTON_POS_0: P.BUTTON_POS_0, BUTTON_POS_1: P.BUTTON_POS_1, BUTTON_TITLE_IS_STRING: P.BUTTON_TITLE_IS_STRING,
            BUTTON_TITLE_CANCEL: P.BUTTON_TITLE_CANCEL,
            confirmEx(_w, title, body, _flags, b0) { seen = { title, body, b0 }; return 1; },
        };
        try { assert.isFalse(wv._wvUpdAsk(null), "Cancel = no"); }
        finally { delete wv._wvPromptOverride; }
        assert.ok(seen, "asked");
        assert.match(seen.title, /beta/i);
        assert.match(seen.body, /change/i);
        assert.match(seen.body, /feedback/i);
        assert.match(seen.body, /GitHub/);
        // Back to an older version: the box first, or that version installs the beta again (upgrev141c).
        assert.match(seen.body, /older version, uncheck it first, turn off automatic updates .*, then install/);
        assert.equal(seen.b0, "Get Betas");
    });

    it("an update just installed is announced once: a newer beta, then the release after a beta", async function () {
        const shown = [];
        stub("_wvUpdToastLater", (title, lines, actions) => { shown.push({ title, lines, n: actions.length }); });
        await withPrefs({ "updates.auto": true, "updates.lastRun": "1.4.0-beta.1" }, async () => {
            stub("_wvUpdInstalled", () => "1.4.0-beta.2");
            wv._wvUpdNoticeAfterUpdate();
            wv._wvUpdNoticeAfterUpdate();
            assert.equal(shown.length, 1, "once");
            assert.include(shown[0].title, "1.4.0-beta.2");
            assert.equal(shown[0].n, 3, "What's New, Report a Beta Problem, Done");
            assert.equal(Zotero.Prefs.get("weavero.updates.lastRun"), "1.4.0-beta.2");
            stub("_wvUpdInstalled", () => "1.4.0");
            wv._wvUpdNoticeAfterUpdate();
            assert.equal(shown.length, 2);
            assert.include(shown[1].title, "1.4.0");
            assert.equal(shown[1].n, 2, "What's New, Done");
            stub("_wvUpdInstalled", () => "1.4.1");
            wv._wvUpdNoticeAfterUpdate();
            assert.equal(shown.length, 2, "a release after a release: Zotero's own update, no notice");
        });
    });

    it("the Report link opens the Beta report form, the versions filled in, no label parameter", function () {
        stub("_wvUpdInstalled", () => "1.4.0-beta.3");
        const u = new URL(wv._wvUpdIssueUrl());
        assert.equal(u.origin + u.pathname, "https://github.com/mjthoraval/Weavero/issues/new");
        assert.equal(u.searchParams.get("template"), "beta.yml");
        assert.equal(u.searchParams.get("weavero"), "1.4.0-beta.3");
        assert.equal(u.searchParams.get("zotero"), Zotero.version);
        assert.match(u.searchParams.get("title"), /^\[Beta 1\.4\.0-beta\.3\] /);
        assert.isNull(u.searchParams.get("labels"), "labels= needs label permission and gives testers a 404");
    });

    it("Zotero's automatic-updates setting for Weavero decides (the Plugins window's per-plugin choice)", async function () {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const addon = await AddonManager.getAddonByID(ID);
        assert.ok(addon, "Weavero's add-on");
        const before = addon.applyBackgroundUpdates;
        try {
            addon.applyBackgroundUpdates = AddonManager.AUTOUPDATE_DISABLE;
            assert.isFalse(wv._wvUpdAutoUpdate(addon), "off for Weavero: offer");
            addon.applyBackgroundUpdates = AddonManager.AUTOUPDATE_ENABLE;
            assert.strictEqual(wv._wvUpdAutoUpdate(addon), AddonManager.shouldAutoUpdate(addon),
                "on for Weavero: Zotero's own answer for this install");
        }
        finally { addon.applyBackgroundUpdates = before; }
        // The runner's Weavero is a LINKED install (the scaffold's proxy file): Firefox gives such an add-on no
        // PERM_CAN_UPGRADE (XPIDatabase.sys.mjs, "installed by a file link cannot be upgraded"), and
        // AddonManager.shouldAutoUpdate answers false whatever the setting -- Zotero never upgrades it either.
        // An installed XPI has the permission: stand-ins carry it, read the same way shouldAutoUpdate reads them
        // (the real XPI path was proved live, probe A of 2026-12-09).
        const CAN = AddonManager.PERM_CAN_UPGRADE;
        const xpi = (abu, permissions = CAN) => ({ id: ID, applyBackgroundUpdates: abu, permissions });
        assert.isTrue(wv._wvUpdAutoUpdate(xpi(AddonManager.AUTOUPDATE_ENABLE)), "on for Weavero: install");
        assert.isFalse(wv._wvUpdAutoUpdate(xpi(AddonManager.AUTOUPDATE_DISABLE)), "off for Weavero: offer");
        assert.strictEqual(wv._wvUpdAutoUpdate(xpi(AddonManager.AUTOUPDATE_DEFAULT)), AddonManager.autoUpdateDefault,
            "default for Weavero: Zotero's global setting");
        assert.isFalse(wv._wvUpdAutoUpdate(xpi(AddonManager.AUTOUPDATE_ENABLE, 0)),
            "a linked install never installs by itself, as Zotero");
        assert.isFalse(wv._wvUpdAutoUpdate(null), "no add-on: offer");
    });

    // rev-settings finding 2 (2026-12-23): the line stayed "Installing Weavero X..." for good, the button gone, no
    // word of the failure. The installs are the AddonManager's own, on files that are not there.
    it("Settings: an install that fails says so and gives the Install button back (a missing file, no connection, an automatic one, an entry that is not taken)", async function () {
        const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
        const plain = (t) => String(t || "").replace(/[\u2068\u2069]/g, "");
        const said = (version) => plain(lib.wvStr("weavero-pref-updates-install-failed", { version }, null));
        const noFile = Services.io.newFileURI(Zotero.File.pathToFile(PathUtils.join(dir, "not-there.xpi"))).spec;
        // The entry is one the install takes; the file asked for is the case's own.
        const from = {}, getInstall = wv._wvUpdGetInstall;
        stub("_wvUpdGetInstall", (e) => getInstall.call(wv, { ...e, update_link: from[e.version] }));
        const offer = (version, url) => { from[version] = url; wv._wvUpdChoice = { action: "offer", reason: "release", entry: entry(version) }; };
        stub("_wvUpdInstalled", () => "1.3.0");
        stub("_wvUpdCheck", async () => wv._wvUpdStatus());
        offer("1.4.0", noFile);
        await withPrefs({ "updates.beta": false }, async () => {
            const pw = Zotero.Utilities.Internal.openPreferences("general");
            try {
                const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
                assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
                await pw.Zotero_Preferences.navigateToPane(paneID());
                const doc = pw.document;
                assert.ok(await wvT.waitFor(() => { const b = doc.getElementById("wv-upd-block"); return b && b.getAttribute("data-wv-bound") === "true"; }, 15000, 50), "bound");
                const status = doc.getElementById("wv-upd-status"), install = doc.getElementById("wv-upd-install"), check = doc.getElementById("wv-upd-check");
                const hidden = () => install.classList.contains("wv-upd-hide");
                const failed = async (version, what) => {
                    assert.ok(await wvT.waitFor(() => plain(status.textContent) === said(version), 20000, 50), what + ": the line says it (" + status.textContent + ")");
                    assert.isFalse(hidden(), what + ": the button is back");
                };
                assert.isFalse(hidden(), "fixture: Install offered");
                install.click();
                const atOnce = [hidden(), plain(status.textContent)];
                await failed("1.4.0", "a missing file");
                assert.deepEqual(atOnce, [true, plain(lib.wvStr("weavero-pref-updates-installing", { version: "1.4.0" }, null))], "said from the click on, no button meanwhile");
                // Again, now from the network: the download fails after it started.
                offer("1.4.1", "http://127.0.0.1:9/weavero.xpi");
                check.click();
                assert.ok(await wvT.waitFor(() => plain(status.textContent).includes("1.4.1"), 5000, 50), "the next version offered");
                assert.notStrictEqual(plain(status.textContent), said("1.4.1"), "another version: the failure of the last one is not its own");
                install.click();
                await failed("1.4.1", "no connection");
                // An automatic one (Check Now that installs by itself): the same.
                offer("1.4.2", noFile);
                wv._wvUpdChoice.action = "install";
                stub("_wvUpdCheck", async () => { await wv._wvUpdInstall(wv._wvUpdChoice.entry); return wv._wvUpdStatus(); });
                check.click();
                await failed("1.4.2", "an automatic install");
                // An entry the install does not take (another address): said too, not "Installing..." for good.
                offer("1.4.3", noFile);
                wv._wvUpdChoice.entry.update_link = noFile;
                stub("_wvUpdCheck", async () => wv._wvUpdStatus());
                check.click();
                assert.ok(await wvT.waitFor(() => plain(status.textContent).includes("1.4.3"), 5000, 50), "the last version offered");
                install.click();
                await failed("1.4.3", "an entry that is not taken");
            }
            finally {
                pw.close();
                await wvT.waitFor(() => !prefsOpen(), 8000, 50);
                wv._wvUpdInstallFailed = null;
            }
        });
    });

    it("Settings -> Weavero -> Updates: the box (asks, not natively bound), Check Now, the status line, the feedback link", async function () {
        const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
        assert.ok(await wvT.waitFor(() => !prefsOpen(), 8000, 50), "no Settings window left from an earlier spec");
        const asked = [];
        let checks = 0;
        stub("_wvUpdInstalled", () => "1.3.0");
        stub("_wvUpdAsk", () => { asked.push(1); return true; });
        stub("_wvUpdCheck", async () => { checks++; return wv._wvUpdStatus(); });
        await withPrefs({ "updates.beta": false }, async () => {
            const pw = Zotero.Utilities.Internal.openPreferences("general");
            try {
                const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
                assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
                await pw.Zotero_Preferences.navigateToPane(paneID());
                const doc = pw.document;
                const block = await wvT.waitFor(() => doc.getElementById("wv-upd-block"), 15000, 50);
                assert.ok(block, "the Updates block");
                assert.ok(await wvT.waitFor(() => block.getAttribute("data-wv-bound") === "true", 15000, 50), "bound");
                assert.ok(doc.getElementById("wv-sec-updates"), "its section");
                // The G5 Settings (2026-12-09): no section bar; Updates opens the Weavero part, after the five groups.
                assert.isNull(doc.querySelector(".wv-nav"), "no section bar");
                assert.ok(doc.getElementById("wv-g5-tabswin").compareDocumentPosition(doc.getElementById("wv-sec-updates")) & 4, "after the groups");
                const box = /** @type {HTMLElement & { checked?: boolean }} */ (doc.getElementById("wv-upd-beta"));
                assert.notOk(box.hasAttribute("preference"), "not natively bound: ticking asks first");
                assert.isFalse(!!box.checked);
                const status = doc.getElementById("wv-upd-status");
                assert.include(status.textContent, "1.3.0", "the status line names the version");
                assert.isTrue(doc.getElementById("wv-upd-fb").classList.contains("wv-upd-hide"), "no feedback link on a release with betas off");
                // Tick: the question, then the pref, then a check.
                box.checked = true;
                box.dispatchEvent(new pw.Event("command", { bubbles: true }));
                assert.ok(await wvT.waitFor(() => !!Zotero.Prefs.get("weavero.updates.beta"), 5000, 50), "on after Get Betas");
                assert.deepEqual(asked, [1]);
                assert.ok(await wvT.waitFor(() => box.checked === true, 5000, 50), "the box follows the pref");
                assert.ok(await wvT.waitFor(() => !doc.getElementById("wv-upd-fb").classList.contains("wv-upd-hide"), 5000, 50), "the feedback link with betas on");
                assert.include(doc.getElementById("wv-upd-report").getAttribute("href"), "template=beta.yml");
                const n = checks;
                doc.getElementById("wv-upd-check").click();
                assert.ok(await wvT.waitFor(() => checks > n, 5000, 50), "Check Now checks");
                // Zotero's Settings search (_search, what its field's command runs) hides every top-level block
                // whose own text does not match: "update" left the section's heading and hid the block with the
                // box and Check Now (probe E, 2026-12-09). The block is the section's own scope (data-wv-with):
                // Weavero's pane rule shows it whenever the heading matches (the class stays, the display reverts).
                const shown = () => pw.getComputedStyle(block).display !== "none" && block.getBoundingClientRect().height > 0;
                for (const term of ["update", "beta"]) {
                    await pw.Zotero_Preferences._search(term);
                    assert.isTrue(shown(), "Settings search '" + term + "' shows the Updates block");
                }
                await pw.Zotero_Preferences._search("");
                assert.isTrue(shown(), "an empty search shows it again");
            }
            finally { try { pw.close(); } catch (e) {} }
        });
    });
});
