/* global Zotero, Services, IOUtils, PathUtils, ChromeUtils, Components */
// The update-path test's driver (test/upgrade/run.mjs; bootstrap.js loads this
// file). One Zotero start = one SESSION of the plan:
//
//   "prime"    the PREVIOUS release starts once and quits, so the profile is a
//              used one (the session files Weavero writes at shutdown);
//   "seed"     the PREVIOUS Weavero release runs: seed.upgrade.js creates data
//              in every store through Weavero's own methods; the driver waits
//              for the writes, copies <data dir>/weavero/ and the user-set
//              extensions.zotero.weavero.* prefs to <work>/before/, then
//              UPDATES Weavero in place with the new XPI through AddonManager
//              (what Zotero's add-on updater does: the old version shuts down
//              with ADDON_UPGRADE, the new one starts in the same session) and
//              runs check.upgrade.js ("live");
//   "restart"  Zotero starts again with the new version installed:
//              check.upgrade.js runs again ("restart").
//
// Each session writes <work>/results-<session>.json and quits Zotero. Errors
// are taken from the console (a listener from the driver's start, plus the
// console's own cache) and from Zotero's debug output (debug.store is on from
// the start, test/upgrade/run.mjs), split at a marker line at the update.

/** Weavero's flags on the Zotero global (index.ts onStartup, lib/store.ts). */
const wvuZ = /** @type {{ _weaveroReady?: boolean, _weaveroInitError?: string | null, _wvStoreChains?: Record<string, Promise<void>> }} */ (/** @type {unknown} */ (Zotero));

var wvUpgradeDriver = {
    WV_ID: "weavero@mjthoraval",
    MARK: "[WVUPGRADE] update starts",
    consoleLog: /** @type {Array<{t: number, error: boolean, flags: number, text: string, source: string, line: number}>} */ ([]),
    listener: null,
    stopped: false,
    rootURI: "",
    crumbPath: "",
    crumbChain: Promise.resolve(),
    /** Date.now() when the update started (0: no update this session). */
    updateAt: 0,
    /** What Zotero stopped on, in plain words, when it asked something. Nobody answers here, so it fails the session. */
    question: "",

    start(rootURI, planPath) {
        const D = this;
        D.rootURI = rootURI;
        D.crumbPath = PathUtils.join(PathUtils.parent(planPath), "driver.log");
        D.crumb("start pid=" + Services.appinfo.processID);
        D.watchQuit();
        D.watchQuestions();
        // Also on from here (run.mjs sets debug.store before each start).
        try { Zotero.Debug.setStore(true); } catch (e) {}
        D.captureConsole();
        D.run(planPath).catch((e) => { try { Zotero.debug("[WVUPGRADE] driver failed: " + e); } catch (_) {} });
    },

    /** One line in <work>/driver.log (which process ran, each step, the quit):
     *  what tells a session that never wrote its results apart. */
    crumb(text) {
        const line = new Date().toISOString() + " " + text + "\n";
        this.crumbChain = this.crumbChain.then(async () => { await IOUtils.writeUTF8(this.crumbPath, line, { mode: "appendOrCreate" }); }).catch(() => {});
        return this.crumbChain;
    },

    /** The quit, as Gecko sends it: requested (and whether someone cancelled
     *  it), then granted, then "quit-application" with "restart" or "shutdown". */
    watchQuit() {
        const D = this;
        const Ci = Components.interfaces;
        const obs = {
            observe(subject, topic, data) {
                let cancelled = "";
                try { if (topic === "quit-application-requested") cancelled = " cancelled=" + subject.QueryInterface(Ci.nsISupportsPRBool).data; } catch (e) {}
                D.crumb(topic + " data=" + data + cancelled);
            },
        };
        for (const t of ["quit-application-requested", "quit-application-granted", "quit-application"]) {
            try { Services.obs.addObserver(obs, t); } catch (e) {}
        }
    },

    /** A question on the screen (commonDialog) holds the main window, whose timers stand still until it is answered: the
     *  session would wait for its timeout and say nothing. So it is written down for the launcher, which fails the session
     *  with its words, and answered with Cancel. The timer is Gecko's own, not a window's: it goes on. */
    watchQuestions() {
        const D = this;
        const timer = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
        Services.obs.addObserver((subject) => {
            const w = /** @type {Window} */ (/** @type {unknown} */ (subject));
            const said = (id) => { const e = w.document.getElementById(id); return e ? String(e.textContent || "").trim() : ""; };
            const text = "Zotero stopped on a question: " + [w.document.title, said("infoTitle"), said("infoBody")].filter(Boolean).join(" | ").replace(/\s+/g, " ");
            D.question = D.question || text;
            D.crumb(text);
            timer.setTimeout(() => {   // fixed-wait: it is on the screen by then (as test/quit/driver)
                try { /** @type {{ cancelDialog: () => void }} */ (/** @type {unknown} */ (w.document.getElementById("commonDialog"))).cancelDialog(); } catch (e) { D.crumb("the question could not be cancelled: " + e); }
            }, 300);
        }, "common-dialog-loaded");
    },

    stop() {
        this.stopped = true;
        try { if (this.listener) Services.console.unregisterListener(this.listener); } catch (e) {}
        this.listener = null;
    },

    captureConsole() {
        const D = this;
        const Ci = Components.interfaces;
        const rec = (m, t) => {
            try {
                let se = null;
                try { se = m.QueryInterface(Ci.nsIScriptError); } catch (e) {}
                if (se) {
                    // nsIScriptError flags: errorFlag 0, warningFlag 1, infoFlag 8 (Zotero.warn logs a
                    // warning, Zotero.logError an error).
                    const flags = Number(se.flags) || 0;
                    D.consoleLog.push({ t, error: !(flags & 1) && !(flags & 8), flags,
                        text: String(se.errorMessage || se.message || ""), source: String(se.sourceName || ""), line: se.lineNumber || 0 });
                }
                else D.consoleLog.push({ t, error: false, flags: -1, text: String(m.message || m), source: "", line: 0 });
            } catch (e) {}
        };
        try { for (const m of Services.console.getMessageArray() || []) rec(m, 0); } catch (e) {}
        D.listener = { observe: (m) => rec(m, Date.now()), QueryInterface: ChromeUtils.generateQI(["nsIConsoleListener"]) };
        Services.console.registerListener(D.listener);
    },

    sleep(ms) { return new Promise((r) => setTimeout(r, ms)); },

    /** The stack of a caught value. Not `instanceof Error`: an error thrown in
     *  Weavero's scope is another global's Error. */
    stackOf(e) {
        const s = e && typeof e === "object" ? /** @type {{ stack?: unknown }} */ (e).stack : null;
        return typeof s === "string" ? s : "";
    },

    async waitFor(fn, ms, what) {
        const end = Date.now() + ms;
        for (;;) {
            if (this.question) throw new Error(this.question);
            let v = null;
            try { v = await fn(); } catch (e) {}
            if (v) return v;
            if (Date.now() > end) throw new Error("timed out after " + ms + " ms waiting for " + what);
            await this.sleep(250);
        }
    },

    plugin() { return (Zotero.Weavero && Zotero.Weavero.plugin) || null; },

    /** Every pending store write of Weavero done (lib/store.ts keeps them on
     *  wvuZ._wvStoreChains), then `extra` ms for the debounced writers (note
     *  view 400 ms, People tabs, feeds), then the chains again. */
    async flush(extra) {
        const settle = async () => {
            for (let i = 0; i < 200; i++) {
                const c = wvuZ._wvStoreChains;
                const keys = c ? Object.keys(c) : [];
                if (!keys.length) return;
                await Promise.all(keys.map((k) => Promise.resolve(c[k]).catch(() => {})));
            }
        };
        await settle();
        await this.sleep(extra == null ? 1500 : extra);
        await settle();
    },

    storeDir() { return PathUtils.join(Zotero.DataDirectory.dir, "weavero"); },

    /** The user-set prefs of Weavero's branch, typed values. */
    userPrefs() {
        const P = Services.prefs;
        const B = "extensions.zotero.weavero.";
        const out = {};
        for (const k of P.getBranch(B).getChildList("")) {
            const full = B + k;
            if (!P.prefHasUserValue(full)) continue;
            const t = P.getPrefType(full);
            try {
                out[k] = t === P.PREF_BOOL ? P.getBoolPref(full) : t === P.PREF_INT ? P.getIntPref(full) : P.getStringPref(full);
            } catch (e) {}
        }
        return out;
    },

    async debugLog() {
        try { return String(await Zotero.Debug.get()); } catch (e) { return ""; }
    },

    async loadScript(name, globalName) {
        const scope = {
            Zotero, Services, IOUtils, PathUtils, ChromeUtils, Components,
            setTimeout, clearTimeout, TextEncoder, TextDecoder,
        };
        Services.scriptloader.loadSubScript(this.rootURI + "../" + name, scope);
        if (typeof scope[globalName] !== "function") throw new Error(name + " defines no " + globalName);
        return scope[globalName];
    },

    async readJSON(path, fallback) {
        try { return JSON.parse(await IOUtils.readUTF8(path)); } catch (e) { return fallback; }
    },

    async addon() {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        return AddonManager.getAddonByID(this.WV_ID);
    },

    /** Wait for a Weavero instance of `version` (any when null) to be ready. */
    async waitWeavero(version, ms) {
        const D = this;
        return D.waitFor(() => {
            const p = D.plugin();
            return wvuZ._weaveroReady === true && p && (!version || p._version === version) ? p : null;
        }, ms, "Weavero " + (version || "") + " ready");
    },

    /** The update, as Zotero's add-on updater runs it: an AddonInstall of the
     *  new XPI over the installed add-on (same id), applied at once. */
    async update(xpiPath) {
        const D = this;
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const before = await D.addon();
        const info = { fromVersion: before ? before.version : null, toVersion: null, existing: null, state: "", error: null, ms: 0 };
        const t0 = Date.now();
        const install = await AddonManager.getInstallForFile(Zotero.File.pathToFile(xpiPath), "application/x-xpinstall");
        if (!install) throw new Error("AddonManager.getInstallForFile gave no install for " + xpiPath);
        info.toVersion = install.version || null;
        info.existing = install.existingAddon ? install.existingAddon.version : null;
        const ended = new Promise((resolve) => {
            install.addListener({
                onInstallEnded: () => resolve("ended"),
                onInstallFailed: () => resolve("failed"),
                onInstallCancelled: () => resolve("cancelled"),
                onDownloadFailed: () => resolve("download-failed"),
            });
        });
        D.updateAt = Date.now();
        Zotero.debug(D.MARK);
        wvuZ._weaveroReady = false;
        try { await install.install(); } catch (e) { info.error = String(e); }
        info.state = await Promise.race([ended, D.sleep(60000).then(() => "timeout")]);
        if (install.error) info.error = (info.error ? info.error + "; " : "") + "AddonInstall error " + install.error;
        info.ms = Date.now() - t0;
        return info;
    },

    async run(planPath) {
        const D = this;
        const plan = await D.readJSON(planPath, null);
        D.crumb("plan " + (plan ? plan.session : "unreadable"));
        if (!plan) return;
        const res = {
            session: plan.session, label: plan.label, startedAt: new Date().toISOString(),
            zotero: String(Zotero.version), platform: String(Zotero.platform || ""),
            checks: [], notes: [], fatal: null, timings: {}, upgrade: null, versions: {},
        };
        const t0 = Date.now();
        const state = await D.readJSON(plan.statePath, {});
        const ctx = D.makeCtx(plan, res, state);
        try {
            await Zotero.initializationPromise;
            if (Zotero.unlockPromise) await Zotero.unlockPromise;
            if (Zotero.uiReadyPromise) await Zotero.uiReadyPromise;
            await D.waitFor(() => Zotero.getMainWindow(), 120000, "the main window");
            // Zotero unpacks its translators and styles after its window is there: a quit or a seed in the middle of it
            // would test a half-installed Zotero.
            let installed = false, notInstalled = "";
            Zotero.Schema.schemaUpdatePromise.then(() => { installed = true; }, (e) => { notInstalled = String(e); });
            await D.waitFor(() => installed || notInstalled, 180000, "Zotero's translators and styles");
            if (notInstalled) throw new Error("Zotero could not install its translators and styles: " + notInstalled);
            D.crumb("translators and styles installed");
            const a = await D.addon();
            res.versions.atStart = a ? { version: a.version, active: a.isActive, appDisabled: a.appDisabled, userDisabled: a.userDisabled } : null;
            if (!a || !a.isActive) throw new Error("Weavero is not active at the start of session " + plan.session + ": " + JSON.stringify(res.versions.atStart));
            await D.waitWeavero(null, 180000);
            res.timings.ready = Date.now() - t0;
            D.crumb("weavero ready " + D.plugin()._version);
            if (wvuZ._weaveroInitError) ctx.check("start: Weavero's init threw nothing", false, wvuZ._weaveroInitError);
            // The deferred work of a start (idle loads, the first store reads).
            await D.sleep(4000);
            if (plan.session === "prime") {
                // The previous release's first start and quit: what a used profile
                // has (Zotero 9/10: windows.json, written at shutdown).
                res.notes.push("prime: the previous release started and quits");
            }
            else if (plan.session === "seed") {
                const seed = await D.loadScript("seed.upgrade.js", "wvUpgradeSeed");
                state.fromVersion = D.plugin()._version;
                state.seeded = await seed(ctx);
                await D.flush(2500);
                res.timings.seeded = Date.now() - t0;
                // The data as the previous version left it.
                const before = PathUtils.join(plan.workDir, "before");
                await IOUtils.remove(before, { recursive: true, ignoreAbsent: true });
                await IOUtils.makeDirectory(before, { createAncestors: true });
                if (await IOUtils.exists(D.storeDir())) await IOUtils.copy(D.storeDir(), PathUtils.join(before, "weavero"), { recursive: true });
                await IOUtils.writeUTF8(PathUtils.join(before, "prefs.json"), JSON.stringify(D.userPrefs(), null, 2));
                state.oldErrors = ctx.errors("before-update");
                await IOUtils.writeUTF8(plan.statePath, JSON.stringify(state, null, 2));
                // The update.
                res.upgrade = await D.update(plan.toXpi);
                state.upgrade = res.upgrade;
                await IOUtils.writeUTF8(plan.statePath, JSON.stringify(state, null, 2));
                D.crumb("update " + res.upgrade.state + " " + res.upgrade.existing + " -> " + res.upgrade.toVersion);
                if (res.upgrade.state !== "ended") throw new Error("the update did not complete: " + JSON.stringify(res.upgrade));
                const p = await D.waitWeavero(res.upgrade.toVersion, 180000);
                if (p._wvBkBootPromise) await p._wvBkBootPromise;
                await D.sleep(4000);
                await D.flush(1500);
                res.timings.updated = Date.now() - t0;
            }
            if (plan.session !== "prime") {
                const a2 = await D.addon();
                res.versions.atCheck = a2 ? { version: a2.version, active: a2.isActive } : null;
                const check = await D.loadScript("check.upgrade.js", "wvUpgradeCheck");
                await check(ctx, plan.session === "seed" ? "live" : "restart");
                res.timings.checked = Date.now() - t0;
            }
        }
        catch (e) {
            res.fatal = String(e) + (D.stackOf(e) ? "\n" + D.stackOf(e) : "");
            D.crumb("fatal " + String(e));
        }
        D.crumb("results " + plan.session + ": " + res.checks.length + " checks, " + res.checks.filter((c) => !c.ok).length + " failed");
        try {
            await IOUtils.writeUTF8(plan.statePath, JSON.stringify(state, null, 2));
            await IOUtils.writeUTF8(PathUtils.join(plan.workDir, "results-" + plan.session + ".json"), JSON.stringify(res, null, 2));
        } catch (e) { Zotero.debug("[WVUPGRADE] results write failed: " + e); }
        await D.quit();
    },

    makeCtx(plan, res, state) {
        const D = this;
        return {
            plan, state, res,
            plugin: () => D.plugin(),
            sleep: (ms) => D.sleep(ms),
            waitFor: (fn, ms, what) => D.waitFor(fn, ms, what),
            flush: (ms) => D.flush(ms),
            storeDir: () => D.storeDir(),
            beforeDir: () => PathUtils.join(plan.workDir, "before"),
            userPrefs: () => D.userPrefs(),
            readJSON: (path, fb) => D.readJSON(path, fb),
            addon: () => D.addon(),
            debugLog: () => D.debugLog(),
            check(name, ok, detail) {
                res.checks.push({ name: String(name), ok: !!ok, detail: detail == null ? "" : (typeof detail === "string" ? detail : JSON.stringify(detail)) });
                return !!ok;
            },
            note(text) { res.notes.push(String(text)); },
            /** The console's errors: "before-update" (the previous version's
             *  session up to the update), "since-update" (after it), "all". */
            errors(which) {
                const at = D.updateAt;
                return D.consoleLog.filter((m) => m.error && (which === "all"
                    || (which === "before-update" ? (!at || m.t < at) : (!!at && m.t >= at))));
            },
            /** Zotero's debug output of this session, cut at the update's marker. */
            async debugLines(which) {
                const log = await D.debugLog();
                const i = log.indexOf(D.MARK);
                const part = which === "all" || i < 0 ? (which === "since-update" ? "" : log)
                    : which === "before-update" ? log.slice(0, i) : log.slice(i);
                return part.split(/\r?\n/);
            },
        };
    },

    async quit() {
        const D = this;
        D.stop();
        try { Services.prefs.savePrefFile(null); } catch (e) {}
        const Ci = Components.interfaces;
        await D.crumb("quit: eAttemptQuit");
        try { Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit); } catch (e) { D.crumb("quit threw " + e); }
        await D.sleep(30000);
        await D.crumb("quit: still running after 30 s, eForceQuit");
        try { Services.startup.quit(Ci.nsIAppStartup.eForceQuit); } catch (e) { D.crumb("force quit threw " + e); }
    },
};
