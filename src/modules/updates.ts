// Module: the opt-in beta channel (MJT 2026-12-09: "an opt-in beta model, so that users can choose to be in the
// beta manually from the settings, and always get the latest version immediately"; plan
// work/beta-optin-plan-2026-12-09.md, decisions Q1-Q6; mockup work/mockups/beta-optin-2026-12-09).
//
// HOW AN UPDATE REACHES A USER
//   - Every release and beta XPI points Zotero's own updater at update.json (scripts/update-url.mjs): releases
//     only, once a day, under the user's automatic-updates setting for Weavero (Plugins window).
//   - "Get beta versions" on (weavero.updates.beta): Weavero reads update-beta.json itself, at start (+90 s),
//     every hour and on Check Now, and installs the newest entry above the installed version -- through the
//     AddonManager, the way Zotero's updater installs, with the entry's hash -- when Zotero updates Weavero by
//     itself (AddonManager.shouldAutoUpdate: the per-add-on setting, else the global one; Q5). With automatic
//     updates off it offers it (a notice with Install, and the Settings line).
//   - A test build (-dev.N, a branch's -name.N) points at update-dev.json, never published: it is never
//     replaced, and a newer release is offered (Q6).
//   The choice itself is pure (lib/update-channel.ts wvUpdChoose, unit-tested); this file fetches, installs,
//   tells the user, and keeps the hourly timer.
//
// NOTICES (MJT Q1, "Weavero's own toast"), once per version:
//   - started on a newer beta than last time: "Weavero updated to X" + What's New / Report a Beta Problem;
//   - started on a release after a beta: "Weavero updated to X", the beta is now the release;
//   - an offer (auto-updates off, or a test build): once per version per session ("Remind Me Later" = next start).
//
// WHAT IS INSTALLED: an entry whose link is this repository's own release page and which carries a hash
// (lib/update-channel.ts wvUpdEntryOk), and only an XPI that is Weavero, of the version announced
// (_wvUpdInstallListener).
//
// The runner sets weavero.updates.auto false (zotero-plugin.config.ts): no fetch, no notice. On a test build the
// manifest URLs can point elsewhere (weavero.updates.betaUrl / releaseUrl); a release or a beta reads the
// published ones only. The specs replace _wvUpdManifestUrl.

import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvNetRequest } from "../lib/net-gate";
import { WvUpdChoice, WvUpdEntry, wvUpdChoose, wvUpdCompare, wvUpdEntries, wvUpdEntryOk, wvUpdIssueUrl, wvUpdKind } from "../lib/update-channel";

type WvPrefValue = boolean | number | string;

/** What this module reads of the globals. */
declare const Zotero: {
    debug(s: string): void;
    version: string;
    isWin: boolean; isMac: boolean; isLinux: boolean;
    uiReadyPromise: Promise<unknown>;
    Prefs: { get(k: string): WvPrefValue | undefined; set(k: string, v: WvPrefValue): void };
    HTTP: { request(method: string, url: string, o: Record<string, unknown>): Promise<{ response: unknown }> };
    launchURL(url: string): void;
};
/** The part of Services.prompt the sign-up question uses (`_wvPromptOverride` in the spec). */
interface WvUpdPrompt {
    BUTTON_POS_0: number; BUTTON_POS_1: number; BUTTON_TITLE_IS_STRING: number; BUTTON_TITLE_CANCEL: number;
    confirmEx(win: unknown, title: string, body: string, flags: number, b0: string | null, b1: string | null,
        b2: string | null, check: string | null, state: object): number;
}
declare const Services: {
    io: { newURI(url: string): { QueryInterface(i: unknown): { file: { path: string } } } };
    prompt: WvUpdPrompt;
};
declare const IOUtils: { readUTF8(path: string): Promise<string> };
declare const ChromeUtils: { importESModule(url: string): { AddonManager: WvAddonManager } };
declare const Components: { interfaces: { nsIFileURL: unknown } };

/** Toolkit's AddonManager, as this module uses it (AddonManager.sys.mjs, esr153). */
interface WvAddon { id: string; version: string }
interface WvAddonInstall {
    version?: string;
    state: number;
    addon?: { id: string; version?: string } | null;
    addListener(l: { onInstallStarted(i: WvAddonInstall): boolean }): void;
    install(): Promise<unknown>;
    addListener(l: Record<string, () => void>): void;
}
interface WvAddonManager {
    getAddonByID(id: string): Promise<WvAddon | null>;
    shouldAutoUpdate(addon: WvAddon): boolean;
    getAllInstalls(): Promise<WvAddonInstall[]>;
    getInstallForURL(url: string, o: Record<string, unknown>): Promise<WvAddonInstall>;
    STATE_AVAILABLE: number; STATE_CANCELLED: number;
    STATE_DOWNLOAD_FAILED: number;
    STATE_INSTALL_FAILED: number;
}

interface WvToastAction { label: string; onClick: () => void }

const ADDON_ID = "weavero@mjthoraval";
const REPO = "mjthoraval/Weavero";
const BASE = "https://github.com/" + REPO + "/releases/download/release/";
/** The first check after the UI is up: Zotero's own start first. */
const FIRST_MS = 90 * 1000;
const EVERY_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 30 * 1000;

function pref<T extends WvPrefValue>(k: string, def: T): WvPrefValue {
    try { const v = Zotero.Prefs.get("weavero." + k); return v === undefined ? def : v; } catch (e) { return def; }
}
function setPref(k: string, v: WvPrefValue) {
    try { Zotero.Prefs.set("weavero." + k, v); } catch (e) {}
}
/** An error as text for the debug output. */
function errText(e: unknown): string {
    if (e instanceof Error) return e.message;
    if (typeof e === "string") return e;
    try { return JSON.stringify(e) ?? "?"; } catch (e2) { return "?"; }
}

/** This instance is the live one (a reload or a disable ends it). */
function isLive(p: { _wvDestroyed: boolean }): boolean {
    return (wvLivePlugin() as unknown) === p && !p._wvDestroyed;
}
function addonManager(): WvAddonManager {
    return ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs").AddonManager;
}

export interface WvUpdStatus {
    installed: string;
    kind: "release" | "beta" | "test";
    beta: boolean;
    checking: boolean;
    /** ms, 0 = never */
    lastCheck: number;
    lastResult: "" | "ok" | "failed";
    /** the last check's choice; null before the first check of this session */
    choice: WvUpdChoice | null;
    /** the version whose install failed last, "" when none did */
    installFailed: string;
}

class _UpdatesMixin {
    // The plugin's members this module reads (index.ts; no emit).
    declare _version: string;
    declare _wvDestroyed: boolean;
    declare _wvToast: (title: string, lines: string[], opts: Record<string, unknown>) => unknown;
    // This module's state on the instance.
    declare _wvUpdT: unknown;
    declare _wvUpdRunning: Promise<WvUpdStatus> | null;
    declare _wvUpdChoice: WvUpdChoice | null;
    declare _wvUpdOffered: Set<string> | undefined;
    /** The version whose install failed last (Settings says it), and the end of the install under way:
     *  true = installed, false = failed. */
    declare _wvUpdInstallFailed: string | null | undefined;
    declare _wvUpdInstallEnd: Promise<boolean> | undefined;
    /** The specs' stand-in for Services.prompt: a property set on Services.prompt from the runner's scope is
     *  not seen from the plugin's (each scope has its own reflection of the service), so the real modal opened
     *  and held both runners (linux-b, betaoptp1, 2026-12-09). */
    declare _wvPromptOverride: WvUpdPrompt | undefined;

    _wvUpdInstalled(): string { return String(this._version || ""); }

    /** Started from init: the once-per-version notice of an update just installed, then the checks. */
    _wvUpdInit() {
        const P = this;
        try { this._wvUpdNoticeAfterUpdate(); } catch (e) { Zotero.debug("[Weavero] updates: notice err: " + errText(e)); }
        if (!pref("updates.auto", true)) return;
        try {
            void Zotero.uiReadyPromise.then(() => {
                if (isLive(P)) this._wvUpdSchedule(FIRST_MS);
            });
        } catch (e) {}
    }

    _wvUpdSchedule(ms: number) {
        const P = this;
        wvClearTimeout(P._wvUpdT);
        P._wvUpdT = wvTimeout(() => {
            P._wvUpdT = null;
            if (!isLive(P)) return;
            void P._wvUpdCheck({ manual: false }).catch(() => {}).then(() => {
                if (isLive(P)) P._wvUpdSchedule(EVERY_MS);
            });
        }, ms);
    }

    /** One check. `manual`: Check Now in Settings (betas off: the release check too). Never rejects. */
    async _wvUpdCheck(o: { manual?: boolean } = {}): Promise<WvUpdStatus> {
        const P = this;
        if (P._wvUpdRunning != null) return P._wvUpdRunning;
        const run = (async () => {
            const installed = this._wvUpdInstalled();
            const kind = wvUpdKind(installed);
            const beta = !!pref("updates.beta", false);
            // Hourly with betas off and a release or a beta installed: Zotero's own updater's job.
            if (!o.manual && !beta && kind !== "test") return this._wvUpdStatus();
            let ok = true;
            const read = async (which: "beta" | "release"): Promise<WvUpdEntry[]> => {
                const url = this._wvUpdManifestUrl(which);
                try {
                    const all = wvUpdEntries(await this._wvUpdFetchJson(url), ADDON_ID);
                    const good = all.filter((e) => wvUpdEntryOk(e, REPO));
                    if (good.length < all.length) Zotero.debug("[Weavero] updates: " + (all.length - good.length) + " of " + all.length + " entries left out");
                    // A manifest with nothing usable in it is a failed check, not "up to date".
                    if (all.length && !good.length) throw new Error("no usable entry");
                    return good;
                }
                catch (e) { ok = false; Zotero.debug("[Weavero] updates: " + url + ": " + errText(e)); return []; }
            };
            const betaEntries = beta && kind !== "test" ? await read("beta") : [];
            const releaseEntries = kind === "test" || !beta ? await read("release") : [];
            if (P._wvDestroyed) return this._wvUpdStatus();
            const addon = await this._wvUpdAddon();
            const autoUpdate = this._wvUpdAutoUpdate(addon);
            const choice = ok
                ? wvUpdChoose({ installed, beta, manual: !!o.manual, app: String(Zotero.version), betaEntries, releaseEntries, autoUpdate })
                : { action: "none" as const, entry: null, reason: "latest" as const };
            P._wvUpdChoice = ok ? choice : null;
            setPref("updates.lastCheck", String(Date.now()));
            setPref("updates.lastResult", ok ? "ok" : "failed");
            if (ok && choice.entry && !P._wvDestroyed) {
                if (choice.action === "install") await this._wvUpdInstall(choice.entry);
                else if (choice.action === "offer" && !o.manual) this._wvUpdOfferNotice(choice);
            }
            return this._wvUpdStatus();
        })();
        P._wvUpdRunning = run;
        try { return await run; }
        catch (e) { Zotero.debug("[Weavero] updates: check err: " + errText(e)); return this._wvUpdStatus(); }
        finally { P._wvUpdRunning = null; }
    }

    _wvUpdStatus(): WvUpdStatus {
        const P = this;
        const installed = this._wvUpdInstalled();
        const last = parseInt(String(pref("updates.lastCheck", "") || "0"), 10);
        const res = String(pref("updates.lastResult", "") || "");
        return {
            installed, kind: wvUpdKind(installed), beta: !!pref("updates.beta", false), checking: P._wvUpdRunning != null,
            lastCheck: isFinite(last) ? last : 0, lastResult: res === "ok" || res === "failed" ? res : "",
            choice: P._wvUpdChoice || null, installFailed: P._wvUpdInstallFailed || "",
        };
    }

    /** Where a manifest is read: the published one; on a test build, the pref's when it is set. */
    _wvUpdManifestUrl(which: "beta" | "release"): string {
        const own = wvUpdKind(this._wvUpdInstalled()) === "test"
            ? String(pref(which === "beta" ? "updates.betaUrl" : "updates.releaseUrl", "") || "") : "";
        return own || BASE + (which === "beta" ? "update-beta.json" : "update.json");
    }

    /** A manifest: file:// (the specs' override) through IOUtils, else Zotero.HTTP, never from the cache. */
    async _wvUpdFetchJson(url: string): Promise<unknown> {
        if (/^file:/i.test(url)) {
            const path = Services.io.newURI(url).QueryInterface(Components.interfaces.nsIFileURL).file.path;
            return JSON.parse(await IOUtils.readUTF8(path));
        }
        const xhr = await wvNetRequest("GET", url, { responseType: "json", noCache: true, timeout: FETCH_TIMEOUT_MS }, "update");
        if (!xhr.response || typeof xhr.response !== "object") throw new Error("not JSON");
        return xhr.response;
    }

    async _wvUpdAddon(): Promise<WvAddon | null> {
        try { return await addonManager().getAddonByID(ADDON_ID); } catch (e) { return null; }
    }

    /** Zotero's setting for Weavero: the Plugins window's per-plugin choice, else the global default (Q5). */
    _wvUpdAutoUpdate(addon: WvAddon | null): boolean {
        try { return !!(addon && addonManager().shouldAutoUpdate(addon)); } catch (e) { return false; }
    }

    /** Install an entry over the running Weavero, as Zotero's updater does: the XPI from its update_link, checked
     *  against its hash. Restartless: the AddonManager shuts this instance down (ADDON_UPGRADE) and starts the new
     *  one, which shows the "updated" notice. An install of the same version already under way is reused.
     *  true = started; how it ended is `_wvUpdInstallEnd`, and a failure stays in `_wvUpdInstallFailed`: until
     *  2026-12-23 it was only logged, and Settings said "Installing..." for good. Guard:
     *  test/updates-beta.spec.js "an install that fails says so". */
    async _wvUpdInstall(entry: WvUpdEntry): Promise<boolean> {
        const AM = addonManager();
        const ends = (end: Promise<boolean>) => {
            this._wvUpdInstallEnd = end.then((ok) => { if (!ok) this._wvUpdInstallFailed = entry.version; return ok; });
        };
        this._wvUpdInstallFailed = null;
        if (!wvUpdEntryOk(entry, REPO)) {
            Zotero.debug("[Weavero] updates: entry " + entry.version + " not installed: its link or its hash");
            ends(Promise.resolve(false));   // a failure like another: Settings says it and gives the button back
            return false;
        }
        try {
            const installs = await AM.getAllInstalls();
            const busy = installs.find((i) => i && i.version === entry.version
                && (i.addon ? i.addon.id === ADDON_ID : true)
                // Found by Zotero's own check and not started (automatic updates off): nothing would end it, and
                // Settings said "Installing..." for good (2026-12-26). This one is made anew, its link and hash checked.
                && i.state !== AM.STATE_AVAILABLE && i.state !== AM.STATE_CANCELLED && i.state !== AM.STATE_DOWNLOAD_FAILED && i.state !== AM.STATE_INSTALL_FAILED);
            if (busy) {
                ends(new Promise((resolve) => {
                    const no = () => resolve(false);
                    busy.addListener({ onInstallEnded: () => resolve(true), onDownloadFailed: no, onDownloadCancelled: no, onInstallFailed: no, onInstallCancelled: no });
                }));
                return true;
            }
            const install = await this._wvUpdGetInstall(entry);
            install.addListener(this._wvUpdInstallListener(entry));
            Zotero.debug("[Weavero] updates: installing " + entry.version + " over " + this._wvUpdInstalled());
            // Not awaited past the start: the install ends by shutting this instance down.
            ends(install.install().then(() => true, (e: unknown) => {
                Zotero.debug("[Weavero] updates: install of " + entry.version + " failed: " + errText(e));
                return false;
            }));
            return true;
        }
        catch (e) {
            Zotero.debug("[Weavero] updates: install err: " + errText(e));
            ends(Promise.resolve(false));
            return false;
        }
    }

    /** The AddonManager's install of an entry's file, not started (its own method: the specs give another file). */
    async _wvUpdGetInstall(entry: WvUpdEntry): Promise<WvAddonInstall> {
        return addonManager().getInstallForURL(entry.update_link, {
            hash: entry.update_hash, name: "Weavero", version: entry.version,
            telemetryInfo: { source: "plugin" },
        });
    }

    /** The XPI is known once downloaded: anything but Weavero at the entry's version is not installed
     *  (`false` from onInstallStarted cancels: XPIInstall.sys.mjs startInstall, the same in Zotero 10 and 11).
     *  Zotero's updater has the same check through the add-on it updates (ERROR_INCORRECT_ID); an install
     *  from a URL has no such add-on. */
    _wvUpdInstallListener(entry: WvUpdEntry): { onInstallStarted(i: WvAddonInstall): boolean } {
        return {
            onInstallStarted(i) {
                const a = i && i.addon;
                if (a && a.id === ADDON_ID && a.version === entry.version) return true;
                Zotero.debug("[Weavero] updates: the file at " + entry.version + "'s link is " + (a ? a.id + " " + a.version : "no add-on") + ": not installed");
                return false;
            },
        };
    }

    /** Settings' Install button, and a notice's. */
    async _wvUpdInstallOffered(): Promise<boolean> {
        const c = this._wvUpdChoice;
        return c && c.entry ? this._wvUpdInstall(c.entry) : false;
    }

    // ---- Settings -------------------------------------------------------------------

    /** The sign-up question (MJT Q2, "A dialog to answer"): what a beta is, that things can change, that
     *  feedback is very useful and where it goes. true = Get Betas. */
    _wvUpdAsk(win: unknown): boolean {
        const ps = this._wvPromptOverride || Services.prompt;
        const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL;
        const backups = pref("backup.auto", true) ? "on" : "off";
        return ps.confirmEx(win || null, wvStr("weavero-updates-ask-title", null, null),
            wvStr("weavero-updates-ask-body", { backups }, null), flags,
            wvStr("weavero-updates-ask-ok", null, null), null, null, null, {}) === 0;
    }

    /** "Get beta versions": on asks first (false = the user said no); off asks nothing (MJT's default). On
     *  starts a check at once: "always get the latest version immediately". */
    async _wvUpdSetBeta(on: boolean, win?: unknown): Promise<boolean> {
        if (on && !this._wvUpdAsk(win)) return false;
        setPref("updates.beta", !!on);
        this._wvUpdChoice = null;
        if (on) await this._wvUpdCheck({ manual: false });
        return true;
    }

    // ---- notices --------------------------------------------------------------------

    /** Once per version: a start on a newer beta, or on the release after a beta. */
    _wvUpdNoticeAfterUpdate() {
        const now = this._wvUpdInstalled();
        const prev = String(pref("updates.lastRun", "") || "");
        if (prev === now) return;
        setPref("updates.lastRun", now);
        if (!prev || wvUpdCompare(now, prev) <= 0 || !pref("updates.auto", true)) return;
        const kind = wvUpdKind(now);
        if (kind === "beta") {
            this._wvUpdToastLater(wvStr("weavero-updates-updated-title", { version: now }, null),
                [wvStr("weavero-updates-updated-beta", null, null)],
                [{ label: wvStr("weavero-updates-whats-new", null, null), onClick: () => this._wvUpdOpenNotes(now) },
                 { label: wvStr("weavero-updates-report", null, null), onClick: () => this._wvUpdReport() },
                 { label: wvStr("weavero-updates-done", null, null), onClick: () => {} }]);
        }
        else if (kind === "release" && wvUpdKind(prev) === "beta") {
            this._wvUpdToastLater(wvStr("weavero-updates-updated-title", { version: now }, null),
                [wvStr("weavero-updates-updated-release", null, null)],
                [{ label: wvStr("weavero-updates-whats-new", null, null), onClick: () => this._wvUpdOpenNotes(now) },
                 { label: wvStr("weavero-updates-done", null, null), onClick: () => {} }]);
        }
    }

    _wvUpdToastLater(title: string, lines: string[], actions: WvToastAction[], amber = false) {
        const P = this;
        const show = () => {
            if (!isLive(P)) return;
            this._wvToast(title, lines, { id: "wv-upd-toast", accent: amber ? undefined : "info", actions });
        };
        try { void Zotero.uiReadyPromise.then(() => wvTimeout(show, 2500)); } catch (e) {}
    }

    /** An offer, once per version per session (auto-updates off, or a test build). */
    _wvUpdOfferNotice(choice: WvUpdChoice) {
        const P = this;
        const entry = choice.entry;
        if (!entry) return;
        const v = entry.version;
        P._wvUpdOffered = P._wvUpdOffered || new Set();
        if (P._wvUpdOffered.has(v)) return;
        P._wvUpdOffered.add(v);
        const later: WvToastAction = { label: wvStr("weavero-updates-later", null, null), onClick: () => {} };
        if (choice.reason === "test-build") {
            this._wvToast(wvStr("weavero-updates-release-out-title", { version: v }, null),
                [wvStr("weavero-updates-test-build", { version: this._wvUpdInstalled() }, null)],
                { id: "wv-upd-toast", actions: [{ label: wvStr("weavero-updates-install-version", { version: v }, null), onClick: () => this._wvUpdInstall(entry) }, later] });
        }
        else {
            this._wvToast(wvStr(choice.reason === "beta" ? "weavero-updates-beta-available-title" : "weavero-updates-release-out-title", { version: v }, null),
                [wvStr("weavero-updates-offer-manual", null, null)],
                { id: "wv-upd-toast", accent: "info", actions: [{ label: wvStr("weavero-updates-install", null, null), onClick: () => this._wvUpdInstall(entry) }, later] });
        }
    }

    _wvUpdOpenNotes(version: string) {
        try { Zotero.launchURL("https://github.com/" + REPO + "/releases/tag/v" + version); } catch (e) {}
    }

    _wvUpdOs(): string {
        return Zotero.isWin ? "Windows" : Zotero.isMac ? "macOS" : Zotero.isLinux ? "Linux" : "Other";
    }

    /** "Report a Beta Problem on GitHub" (MJT Q3): the Beta report form, the version filled in. */
    _wvUpdIssueUrl(): string {
        return wvUpdIssueUrl(REPO, this._wvUpdInstalled(), String(Zotero.version), this._wvUpdOs());
    }

    _wvUpdReport() {
        try { Zotero.launchURL(this._wvUpdIssueUrl()); } catch (e) { Zotero.debug("[Weavero] updates: report err: " + errText(e)); }
    }

    _wvUpdDestroy() {
        const P = this;
        wvClearTimeout(P._wvUpdT);
        P._wvUpdT = null;
    }
}

const _updatesDescriptors = Object.getOwnPropertyDescriptors(_UpdatesMixin.prototype);
delete (_updatesDescriptors as { constructor?: unknown }).constructor;
export const updatesMethods = _updatesDescriptors;
