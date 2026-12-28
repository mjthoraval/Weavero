// Module: Reset All Settings to Default, and Restore Settings from a Saved Copy
// (Settings -> Backups; MJT 2026-12-03). What a reset clears and keeps, the saved
// copy's file and its shape: lib/prefs-reset.ts.
//
// RESET (_wvPrResetAsk, the button): Zotero's own confirm dialog (Cancel the
// default) says what goes back to its default, what stays and where the copy goes;
// then _wvPrResetRun
//   1. snapshots every user-set pref of the branch (values read again after the
//      dialog: the user may have changed one meanwhile);
//   2. writes the copy to <data dir>/weavero/backups/prefs-before-reset-<stamp>.json
//      through the store writer (wvStoreWrite: atomic, retried) and READS IT BACK:
//      the writer never rejects, so only the read-back proves the copy is there. A
//      copy that is not there, or not the same, stops the reset: nothing is cleared;
//   3. clears each setting (clearUserPref), counting what it could not clear.
// Weavero's pref observer (prefs-observers.ts) hears each clear and applies the
// default where it can; some settings are read only at startup, so the closing
// dialog offers a restart. A key with no default (one the prefs table does not
// declare) that was in prefs.js at startup cannot be written again until a
// restart once cleared (memory reference_gecko_cleared_pref_uncreatable; backups.ts
// wvBkPrefsApply): its feature's next write is refused until then -- the same
// restart settles it, and the copy, read at the next start, restores it.
//
// RESTORE (_wvPrRestoreAsk): a file picker on the backups folder, the copy read and
// checked (lib wvPrParse), Zotero's confirm dialog, then _wvPrRestoreRun: the
// current settings saved first (prefs-before-restore-<stamp>.json, same read-back
// rule), then each setting the copy differs on set, each setting it does not hold
// cleared. Kept state (lib wvPrKeep) is never touched either way. Live: no restart,
// except for a key the session cannot write again (above), counted and named.
// What a file never brings (lib/prefs-guard.ts) comes back from a copy this
// installation saved, unchanged since: its hash is kept in OWN_PREF, a pref no file
// sets. From any other file it stays out, and the question names it.

import { wvStoreDir, wvStoreWrite, wvStoreRead } from "../lib/store";
import { wvStr } from "../lib/l10n";
import {
    WV_PR_BRANCH, WvPrType, wvPrPlan, wvPrFileName, wvPrDoc, wvPrSamePrefs, wvPrParse, wvPrRestorePlan, wvPrErrText,
} from "../lib/prefs-reset";
import { WvPgGroup, wvPgSplit, wvPgRefused } from "../lib/prefs-guard";
import { wvBkSha256 } from "../lib/backup";

type WvPrValue = boolean | number | string;

/** The plugin members this module calls (backups.ts, index.ts). */
interface WvPrHost {
    _version?: string;
    _wvDestroyed?: boolean;
    _wvPrBusy?: boolean;
    _wvBkDateText(ms: number): string;
    _wvBkRestartNow(): void;
    _wvBkRefusedText(groups: WvPgGroup[]): string;
    _wvSettingsG5Pending?(): boolean;
    _wvSettingsG5Migrate?(): Promise<unknown>;
    _wvSettingsG5Rearm?(saved: Record<string, unknown>): boolean;
}

export interface WvPrResetReport {
    ok: boolean;
    /** The saved copy (also on a failed write: where it was meant to go). */
    path: string;
    reset: number;
    kept: number;
    failed: string[];
    /** Cleared keys with no default: their features write them again only after a restart. */
    noDefault: number;
    problem?: "write" | "busy" | "nothing";
}

export interface WvPrRestoreReport {
    ok: boolean;
    /** The copy restored from. */
    file: string;
    /** The copy of the settings it replaced. */
    path: string;
    set: number;
    cleared: number;
    failed: string[];
    /** The groups of settings the copy holds and a file never brings (lib/prefs-guard.ts). */
    refused?: WvPgGroup[];
    problem?: "write" | "busy" | "unreadable" | "not-settings" | "newer" | "damaged" | "nothing";
}

const BK_DIR = "backups";
/** The SHA-256 of the copies saved here, newest last. "_": in no backup, export or copy, and never
 *  put back from one (lib/backup.ts wvBkPrefExcluded). */
const OWN_PREF = "weavero._settingsCopies", OWN_MAX = 50;
function prOwnCopies(): string[] {
    try {
        const a: unknown = JSON.parse(String(Zotero.Prefs.get(OWN_PREF) || "[]"));
        return Array.isArray(a) ? a.map(String) : [];
    }
    catch (e) { Zotero.logError(e as Error); return []; }
}
const prHash = async (path: string) => wvBkSha256(await IOUtils.read(path));
/** Whether `file` is a copy saved by this installation, as it was written. */
async function prOwnCopy(file: string): Promise<boolean> {
    try { return prOwnCopies().includes(await prHash(file)); }
    catch (e) { Zotero.logError(e as Error); return false; }
}
async function prOwnCopyAdd(file: string): Promise<void> {
    try { Zotero.Prefs.set(OWN_PREF, JSON.stringify([...prOwnCopies(), await prHash(file)].slice(-OWN_MAX))); }
    catch (e) { Zotero.logError(e as Error); }
}
const prDir = () => PathUtils.join(wvStoreDir(), BK_DIR);

/** Every user-set pref of the branch, by key, kept ones included. The user's service keys are in
 *  it too: what goes to a file is wvPrDoc's (lib/prefs-reset.ts), which leaves them out. */
export function wvPrUserPrefs(): Record<string, WvPrValue> {
    const b = Services.prefs.getBranch(WV_PR_BRANCH);
    const out: Record<string, WvPrValue> = {};
    for (const k of b.getChildList("").sort()) {
        try {
            if (!b.prefHasUserValue(k)) continue;
            const t = b.getPrefType(k);
            if (t === b.PREF_BOOL) out[k] = b.getBoolPref(k);
            else if (t === b.PREF_INT) out[k] = b.getIntPref(k);
            else if (t === b.PREF_STRING) out[k] = b.getStringPref(k);
        }
        catch (e) {}
    }
    return out;
}

/** Whether `key` has a value on the default branch (getPrefType answers a
 *  user-only pref's type there too: only reading the default tells). */
function prHasDefault(key: string): boolean {
    const b = Services.prefs.getBranch(WV_PR_BRANCH);
    const d = Services.prefs.getDefaultBranch(WV_PR_BRANCH);
    try {
        const t = b.getPrefType(key);
        if (t === b.PREF_BOOL) d.getBoolPref(key);
        else if (t === b.PREF_INT) d.getIntPref(key);
        else d.getStringPref(key);
        return true;
    }
    catch (e) { return false; }
}

function prSet(key: string, v: WvPrValue): boolean {
    const b = Services.prefs.getBranch(WV_PR_BRANCH);
    const t: WvPrType = typeof v === "boolean" ? "bool" : typeof v === "number" ? "int" : "string";
    try {
        if (t === "bool") b.setBoolPref(key, v as boolean);
        else if (t === "int") b.setIntPref(key, v as number);
        else b.setStringPref(key, v as string);
        return true;
    }
    catch (e) {
        Zotero.debug("[Weavero] settings restore: " + key + " not set: " + wvPrErrText(e));
        return false;
    }
}

function prClear(key: string): boolean {
    const b = Services.prefs.getBranch(WV_PR_BRANCH);
    try {
        if (b.prefHasUserValue(key)) b.clearUserPref(key);
        return !b.prefHasUserValue(key);
    }
    catch (e) {
        Zotero.debug("[Weavero] settings reset: " + key + " not cleared: " + wvPrErrText(e));
        return false;
    }
}

/** The guide section with the longer wording of the reset and restore questions. */
const WV_PR_GUIDE = "https://mjthoraval.github.io/Weavero/features/settings-and-backups";

class _PrefsResetMixin {
    // ---- the dialogs (methods, so the spec can answer them) ------------------------

    /** Zotero's confirm dialog, Cancel the default (sdt-build.ts _wvSbPrompt). With a
     *  `guide`, a third button opens the longer explanation in the online guide and
     *  answers Cancel. */
    _wvPrConfirm(win, title: string, body: string, ok: string, guide?: string): boolean {
        const ps = Services.prompt as WvPromptService;
        let flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL + ps.BUTTON_POS_1_DEFAULT;
        if (guide) flags += ps.BUTTON_POS_2 * ps.BUTTON_TITLE_IS_STRING;
        const i = ps.confirmEx(win || null, title, body, flags, ok, null, guide ? wvStr("weavero-dialog-learn-more", null, null) : null, null, { value: false });
        if (i === 2 && guide) {
            try { Zotero.launchURL(guide); } catch (e) {}
            return false;
        }
        return i === 0;
    }

    /** What was done, with Restart Zotero Now / Later (Later the default): true for a restart. */
    _wvPrAskRestart(win, title: string, body: string): boolean {
        const ps = Services.prompt as WvPromptService;
        const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_IS_STRING + ps.BUTTON_POS_1_DEFAULT;
        return ps.confirmEx(win || null, title, body, flags,
            wvStr("weavero-backups-ask-restart", null, null), wvStr("weavero-prefs-reset-later", null, null), null, null, { value: false }) === 0;
    }

    _wvPrAlert(win, title: string, body: string): void {
        try { Services.prompt.alert(win || null, title, body); } catch (e) {}
    }

    /** The folder of the saved copies (the backups folder). */
    _wvPrDir(): string { return prDir(); }

    /** A free path for a new copy, `kind` "reset" or "restore". */
    async _wvPrFreePath(kind: "reset" | "restore" | "g5-settings", at: Date): Promise<string> {
        for (let n = 1; n < 100; n++) {
            const p = PathUtils.join(prDir(), wvPrFileName(kind, at, n));
            let there = false;
            try { there = await IOUtils.exists(p); } catch (e) {}
            if (!there) return p;
        }
        return PathUtils.join(prDir(), wvPrFileName(kind, at, Date.now() % 100000));
    }

    /** Write the copy of `prefs` to `path` and read it back: true only when the
     *  file holds exactly those prefs (the user's service keys left out, wvPrDoc). */
    async _wvPrSave(path: string, prefs: Record<string, WvPrValue>, kind: "before-reset" | "before-restore" | "before-g5-settings", reset: string[]): Promise<boolean> {
        const host = this as unknown as WvPrHost;
        const doc = wvPrDoc(prefs, { kind, at: new Date(), version: String(host._version || ""), reset });
        try {
            await IOUtils.makeDirectory(prDir(), { ignoreExisting: true, createAncestors: true });
            await wvStoreWrite(path, doc, { pretty: 1 });
            const back = await wvStoreRead(path, { onParseError: "keep" });
            if (back.status !== "ok") return false;
            const parsed = wvPrParse(back.doc);
            if (!parsed.ok || !wvPrSamePrefs(parsed.prefs, doc.prefs)) return false;
            await prOwnCopyAdd(path);
            return true;
        }
        catch (e) {
            Zotero.debug("[Weavero] settings copy failed (" + path + "): " + wvPrErrText(e));
            return false;
        }
    }

    /** The reset itself, no dialog (the button's and the specs' path). `path`:
     *  where the copy goes (a new name when omitted). */
    async _wvPrResetRun(path?: string): Promise<WvPrResetReport> {
        const host = this as unknown as WvPrHost;
        const at = new Date();
        const target = path || await this._wvPrFreePath("reset", at);
        const rep: WvPrResetReport = { ok: false, path: target, reset: 0, kept: 0, failed: [], noDefault: 0 };
        if (host._wvPrBusy) { rep.problem = "busy"; return rep; }
        host._wvPrBusy = true;
        try {
            const user = wvPrUserPrefs();
            const plan = wvPrPlan(Object.keys(user));
            rep.kept = plan.state.length + plan.record.length;
            if (!plan.reset.length) { rep.ok = true; rep.problem = "nothing"; return rep; }
            if (!(await this._wvPrSave(target, user, "before-reset", plan.reset))) { rep.problem = "write"; return rep; }
            if (host._wvDestroyed) { rep.problem = "busy"; return rep; }
            for (const k of plan.reset) {
                const noDef = !prHasDefault(k);
                if (prClear(k)) { rep.reset++; if (noDef) rep.noDefault++; }
                else rep.failed.push(k);
            }
            rep.ok = !rep.failed.length;
            Zotero.debug("[Weavero] settings reset: " + rep.reset + " cleared, " + rep.kept + " kept, " + rep.failed.length + " failed; copy " + target);
            return rep;
        }
        finally { host._wvPrBusy = false; }
    }

    /** The restore itself, no dialog: `saved` (a parsed copy's prefs) becomes the
     *  settings; the current ones are saved first to `path` (a new name when omitted).
     *  `own`: a copy saved here (_wvPrReadCopy), which brings every setting back. */
    async _wvPrRestoreRun(saved: Record<string, WvPrValue>, file: string, path?: string, own?: boolean): Promise<WvPrRestoreReport> {
        const host = this as unknown as WvPrHost;
        const target = path || await this._wvPrFreePath("restore", new Date());
        const rep: WvPrRestoreReport = { ok: false, file, path: target, set: 0, cleared: 0, failed: [] };
        if (host._wvPrBusy) { rep.problem = "busy"; return rep; }
        host._wvPrBusy = true;
        try {
            const user = wvPrUserPrefs();
            const plan = wvPrRestorePlan(saved, user, own);
            const keys = Object.keys(plan.set);
            if (!keys.length && !plan.clear.length) { rep.ok = true; rep.problem = "nothing"; return rep; }
            if (!(await this._wvPrSave(target, user, "before-restore", []))) { rep.problem = "write"; return rep; }
            if (host._wvDestroyed) { rep.problem = "busy"; return rep; }
            for (const k of plan.clear) {
                if (prClear(k)) rep.cleared++;
                else rep.failed.push(k);
            }
            for (const k of keys) {
                if (prSet(k, plan.set[k])) rep.set++;
                else rep.failed.push(k);
            }
            rep.ok = !rep.failed.length;
            // A copy from before the G5 Settings (1.3.x, or the migration's own
            // "before-g5-settings" copy) carries no G5 mark: the migration runs again on
            // what it put back, so its sections that were off turn their features off,
            // as at the first start (settings-migrate.ts; master 2026-12-09 18:38).
            try {
                if (host._wvSettingsG5Rearm) host._wvSettingsG5Rearm(saved);
                if (host._wvSettingsG5Pending && host._wvSettingsG5Pending() && host._wvSettingsG5Migrate) await host._wvSettingsG5Migrate();
            }
            catch (e) { Zotero.debug("[Weavero] settings restore: G5 migration err: " + wvPrErrText(e)); }
            Zotero.debug("[Weavero] settings restored from " + file + ": " + rep.set + " set, " + rep.cleared + " cleared, " + rep.failed.length + " failed");
            return rep;
        }
        finally { host._wvPrBusy = false; }
    }

    /** Settings' Reset All Settings to Default… button: the confirmation, the
     *  reset, then what it did, with a restart offered. The report; null on
     *  Cancel. */
    async _wvPrResetAsk(win): Promise<WvPrResetReport | null> {
        const host = this as unknown as WvPrHost;
        if (host._wvPrBusy) return null;
        const plan = wvPrPlan(Object.keys(wvPrUserPrefs()));
        const path = await this._wvPrFreePath("reset", new Date());
        if (!plan.reset.length) return { ok: true, path, reset: 0, kept: plan.state.length + plan.record.length, failed: [], noDefault: 0, problem: "nothing" };
        const body = [
            wvStr("weavero-prefs-reset-warn-intro", { count: plan.reset.length }, null),
            "• " + wvStr("weavero-prefs-reset-warn-data", null, null),
            "• " + wvStr("weavero-prefs-reset-warn-state", null, null),
            "• " + wvStr("weavero-prefs-reset-warn-saved", { path }, null),
            "• " + wvStr("weavero-prefs-reset-warn-restart", null, null),
        ].join("\n\n");
        if (!this._wvPrConfirm(win, wvStr("weavero-prefs-reset-warn-title", null, null), body, wvStr("weavero-prefs-reset-warn-ok", null, null), WV_PR_GUIDE + "#dialog-reset")) return null;
        if (host._wvDestroyed) return null;
        const rep = await this._wvPrResetRun(path);
        if (rep.problem === "write") {
            this._wvPrAlert(win, wvStr("weavero-prefs-reset-failed-title", null, null), wvStr("weavero-prefs-reset-failed", { path: rep.path }, null));
            return rep;
        }
        if (rep.problem) return rep;
        const lines = [wvStr("weavero-prefs-reset-done", { count: rep.reset, path: rep.path }, null)];
        if (rep.failed.length) lines.push(wvStr("weavero-prefs-reset-done-failed", { count: rep.failed.length, keys: rep.failed.join(", ") }, null));
        lines.push(wvStr("weavero-prefs-reset-done-restart", null, null));
        try {
            if (this._wvPrAskRestart(win, wvStr("weavero-prefs-reset-done-title", null, null), lines.join("\n\n")) && !host._wvDestroyed) host._wvBkRestartNow();
        }
        catch (e) {}
        return rep;
    }

    /** The picker of Restore Settings from a Saved Copy…: a JSON file, in the backups folder. */
    async _wvPrPick(win): Promise<string | null> {
        const { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
        const fp = new FilePicker();
        fp.init(win, wvStr("weavero-prefs-restore-pick-title", null, null), fp.modeOpen);
        fp.appendFilter("JSON", "*.json");
        try { await IOUtils.makeDirectory(prDir(), { ignoreExisting: true, createAncestors: true }); } catch (e) {}
        try { fp.displayDirectory = prDir(); } catch (e) {}
        const rv = await fp.show();
        if (rv !== fp.returnOK) return null;
        return String(fp.file);
    }

    /** Read and check a saved copy. `own`: saved by this installation, and unchanged. */
    async _wvPrReadCopy(file: string): Promise<{ ok: true; prefs: Record<string, WvPrValue>; savedAt: number | null; own: boolean } | { ok: false; problem: WvPrRestoreReport["problem"] }> {
        const r = await wvStoreRead(file, { onParseError: "keep" });
        if (r.status === "parse-error") return { ok: false, problem: "not-settings" };
        if (r.status !== "ok") return { ok: false, problem: "unreadable" };
        const p = wvPrParse(r.doc);
        if (p.ok === false) return { ok: false, problem: p.problem };
        return { ok: true, prefs: p.prefs, savedAt: p.savedAt, own: await prOwnCopy(file) };
    }

    /** Settings' Restore Settings from a Saved Copy… button: pick, check, confirm,
     *  restore. The report; null on Cancel. */
    async _wvPrRestoreAsk(win): Promise<WvPrRestoreReport | null> {
        const host = this as unknown as WvPrHost;
        if (host._wvPrBusy) return null;
        const file = await this._wvPrPick(win);
        if (!file || host._wvDestroyed) return null;
        const none: WvPrRestoreReport = { ok: false, file, path: "", set: 0, cleared: 0, failed: [] };
        const copy = await this._wvPrReadCopy(file);
        if (copy.ok === false) return Object.assign(none, { problem: copy.problem });
        const plan = wvPrRestorePlan(copy.prefs, wvPrUserPrefs(), copy.own);
        const changes = Object.keys(plan.set).length + plan.clear.length;
        const refused = copy.own ? [] : wvPgRefused(wvPgSplit(copy.prefs).held, (k) => Zotero.Prefs.get("weavero." + k));
        if (!changes) return Object.assign(none, { ok: true, problem: "nothing" as const, refused });
        const not = host._wvBkRefusedText(refused);
        const path = await this._wvPrFreePath("restore", new Date());
        const date = copy.savedAt != null ? host._wvBkDateText(copy.savedAt) : PathUtils.filename(file);
        const body = [
            wvStr("weavero-prefs-restore-warn-intro", { file: PathUtils.filename(file), date, count: changes }, null),
            "• " + wvStr("weavero-prefs-restore-warn-kept", null, null),
            ...(not ? ["• " + not] : []),
            "• " + wvStr("weavero-prefs-restore-warn-saved", { path }, null),
        ].join("\n\n");
        if (!this._wvPrConfirm(win, wvStr("weavero-prefs-restore-warn-title", null, null), body, wvStr("weavero-prefs-restore-warn-ok", null, null), WV_PR_GUIDE + "#dialog-reset")) return null;
        if (host._wvDestroyed) return null;
        const rep = await this._wvPrRestoreRun(copy.prefs, file, path, copy.own);
        if (rep.problem === "write") {
            this._wvPrAlert(win, wvStr("weavero-prefs-restore-failed-title", null, null), wvStr("weavero-prefs-restore-failed", { path: rep.path }, null));
        }
        else if (rep.failed.length) {
            try {
                const body2 = wvStr("weavero-prefs-restore-partial", { count: rep.failed.length, keys: rep.failed.join(", ") }, null);
                if (this._wvPrAskRestart(win, wvStr("weavero-prefs-restore-partial-title", null, null), body2) && !host._wvDestroyed) host._wvBkRestartNow();
            }
            catch (e) {}
        }
        return rep;
    }

    /** The status line under the buttons, for a report (null: nothing to say). */
    _wvPrStatusText(rep: WvPrResetReport | WvPrRestoreReport | null): string | null {
        if (!rep) return null;
        if ("reset" in rep) {
            if (rep.problem === "nothing") return wvStr("weavero-prefs-reset-status-nothing", null, null);
            if (rep.problem === "write") return wvStr("weavero-prefs-reset-failed", { path: rep.path }, null);
            if (rep.problem === "busy") return null;
            return wvStr("weavero-prefs-reset-status", { count: rep.reset, failed: rep.failed.length, path: rep.path }, null);
        }
        const r: WvPrRestoreReport = rep;
        if (r.problem === "busy") return null;
        if (r.problem === "write") return wvStr("weavero-prefs-restore-failed", { path: r.path }, null);
        const ids: Record<string, string> = {
            "nothing": "weavero-prefs-restore-status-nothing",
            "unreadable": "weavero-prefs-restore-unreadable",
            "not-settings": "weavero-prefs-restore-not-settings",
            "newer": "weavero-prefs-restore-newer",
            "damaged": "weavero-prefs-restore-damaged",
        };
        if (r.problem === "nothing" && r.refused && r.refused.length) {
            return wvStr(ids.nothing, null, null) + " " + (this as unknown as WvPrHost)._wvBkRefusedText(r.refused);
        }
        if (r.problem) return wvStr(ids[r.problem] || "weavero-prefs-restore-damaged", null, null);
        return wvStr("weavero-prefs-restore-status", { count: r.set + r.cleared, failed: r.failed.length, file: PathUtils.filename(r.file) }, null);
    }
}

const _prefsResetDescriptors = Object.getOwnPropertyDescriptors(_PrefsResetMixin.prototype);
delete (_prefsResetDescriptors as { constructor?: unknown }).constructor;
export const prefsResetMethods = _prefsResetDescriptors;
