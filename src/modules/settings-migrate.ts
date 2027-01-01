// Module: the G5 Settings migration (MJT 2026-12-09, Q4 "Ok for a"). Once per
// profile, at init: each 1.3.x section switch the user had OFF turns off the
// feature switches it gated (the lists: lib/settings-g5.ts), so every feature
// answers as it did before the section switches went away.
//
//   1. every user-set pref of the branch is saved first, as a Reset / Restore copy
//      (<data dir>/weavero/backups/prefs-before-g5-settings-<stamp>.json, written
//      and READ BACK); a copy that is not there stops the migration: nothing is
//      written and the next start tries again;
//   2. each switch in the plan is written false; values (modes, sizes, lists) are
//      never written, and the old section prefs stay in place, unread; the few
//      settings a section made inert and no switch covers (the annotations pane's type
//      boxes and saved default filter, under Extras) lose their user value, so they
//      act as under 1.3.x (pre-merge review of g5cf-m, 2026-12-11);
//   3. `settingsG5Migrated` is set, also when no section was off.
//
// AGAIN AFTER A RESTORE (master 2026-12-09 18:38): Restore Settings from a Saved Copy
// and a backup's import put back settings that may come from before the G5 Settings.
// Such settings carry no mark (lib/settings-g5.ts wvG5SavedIsPreG5): the flag is set
// FALSE (never cleared: a pref with no default, loaded from prefs.js and cleared,
// cannot be created again in the same session) and the migration runs on them --
// after the restore (prefs-reset.ts), or at init after a backup's import applied at
// startup (backups.ts _wvBkBoot). Settings in the G5 shape are never migrated twice.
// A Reset needs none: the section switches go back to their defaults, all on.
//
// A RESTORE THAT FAILS (review 2026-12-18): the migration's copy waits for the startup
// gate, and behind that gate a backup's restore may fail and put the settings back. So
// the settings are read again after the copy -- changed meanwhile: a new copy, a new plan --
// and the restore gives the flag back with them (_wvSettingsG5PutBack). Before, the plan
// made on the restored settings was written over the user's own: features switched off by
// a restore that had failed.

import { WV_PR_BRANCH, wvPrErrText, wvPrSamePrefs } from "../lib/prefs-reset";
import { wvBkPrefExcluded } from "../lib/backup";
import { WV_G5_MIGRATED_PREF, WV_G5_MARK_PREF, WV_G5_SECTIONS_PREF, WV_G5_OWN_PREF, WV_LIT_TWO_PREF, wvG5MigrationPlan, wvG5OwnPlan, wvG5SavedIsPreG5, wvLitTwoPlan } from "../lib/settings-g5";
import { wvPrUserPrefs } from "./prefs-reset";

type WvPrValue = boolean | number | string;

/** The plugin members this module calls (prefs-reset.ts, index.ts). */
interface WvG5Host {
    _wvDestroyed?: boolean;
    _wvPrFreePath(kind: "g5-settings", at: Date): Promise<string>;
    _wvPrSave(path: string, prefs: Record<string, WvPrValue>, kind: "before-g5-settings", reset: string[]): Promise<boolean>;
}

export interface WvG5MigrateReport {
    /** "done": switches written; "none": no section was off; "already": the flag was
     *  set; "write": the saved copy failed, nothing written; "busy": destroyed meanwhile. */
    result: "done" | "none" | "already" | "write" | "busy";
    sections: string[];
    off: string[];
    /** The prefs whose user value was cleared (lib/settings-g5.ts WV_G5_SECTION_RESET). */
    reset: string[];
    failed: string[];
    path?: string;
}

/** The flag and the mark set: this profile's settings are in the G5 shape. `sections`: those
 *  the plan found off, recorded; left out where no plan was made. */
function g5MarkDone(sections?: string[]): void {
    const b = Services.prefs.getBranch(WV_PR_BRANCH);
    if (sections) try { b.setStringPref(WV_G5_SECTIONS_PREF, sections.join(",")); } catch (e) {}
    try { b.setBoolPref(WV_G5_MIGRATED_PREF, true); } catch (e) {}
    try { b.setBoolPref(WV_G5_MARK_PREF, true); } catch (e) {}
    try { b.setBoolPref(WV_G5_OWN_PREF, true); } catch (e) {}
}

/** Settings already in the G5 shape, from a build that read a few switches under another one: those that were off for
 *  that reason written off, once (lib/settings-g5.ts wvG5OwnPlan). They had no effect there: no copy is made. */
function g5OwnStep(): void {
    if (g5Read(WV_G5_OWN_PREF) === true) return;
    const b = Services.prefs.getBranch(WV_PR_BRANCH), off = wvG5OwnPlan(g5Read);
    try {
        for (const k of off) b.setBoolPref(k, false);
        b.setBoolPref(WV_G5_OWN_PREF, true);
    }
    catch (e) { Zotero.debug("[Weavero] G5 settings: switches of their own not written: " + wvPrErrText(e)); return; }
    if (off.length) Zotero.debug("[Weavero] G5 settings: written off with the switch they followed: " + off.join(", "));
}

/** A user value of the branch, or undefined when the pref has none. */
function g5Read(key: string): unknown {
    const b = Services.prefs.getBranch(WV_PR_BRANCH);
    try {
        if (!b.prefHasUserValue(key)) return undefined;
        const t = b.getPrefType(key);
        if (t === b.PREF_BOOL) return b.getBoolPref(key);
        if (t === b.PREF_INT) return b.getIntPref(key);
        if (t === b.PREF_STRING) return b.getStringPref(key);
    }
    catch (e) {}
    return undefined;
}

/** The own-switches mark before the last restore, for one that fails (_wvSettingsG5PutBack). */
let OWN_BEFORE = true;
/** Migrations under way (the startup's waits for the stores' gate). */
let RUNNING = 0;
/** Copies taken again while the settings change under the migration. */
const MAX_ROUNDS = 3;

class _SettingsMigrateMixin {
    /** Whether this profile's settings were migrated (the flag). */
    _wvSettingsG5Done(): boolean {
        return g5Read(WV_G5_MIGRATED_PREF) === true;
    }

    /** Whether the migration has switches to write. A profile with the flag unset
     *  and no section off gets the flag here, synchronously, and answers false. */
    _wvSettingsG5Pending(): boolean {
        if (this._wvSettingsG5Done()) {
            g5OwnStep();
            // A profile migrated by 1.4.0-setg5.1 has the flag without the mark.
            if (g5Read(WV_G5_MARK_PREF) !== true) g5MarkDone();
            return false;
        }
        if (wvG5MigrationPlan(g5Read).off.length) return true;
        g5MarkDone([]);
        return false;
    }

    /** After restored settings `saved` were put in place (a Settings copy, a backup):
     *  when they come from before the G5 Settings, the flag goes false so the migration
     *  runs on them (the caller runs it: _wvSettingsG5Pending, then _wvSettingsG5Migrate).
     *  Whether they did. */
    _wvSettingsG5Rearm(saved: Record<string, unknown> | null | undefined): boolean {
        OWN_BEFORE = g5Read(WV_G5_OWN_PREF) === true;
        if (!wvG5SavedIsPreG5(saved)) {
            // In the G5 shape, from a build before those switches answered for themselves: _wvSettingsG5Pending settles them.
            if (!saved || saved[WV_G5_OWN_PREF] !== true) try { Services.prefs.getBranch(WV_PR_BRANCH).setBoolPref(WV_G5_OWN_PREF, false); } catch (e) {}
            return false;
        }
        try { Services.prefs.getBranch(WV_PR_BRANCH).setBoolPref(WV_G5_MIGRATED_PREF, false); }
        catch (e) { Zotero.debug("[Weavero] G5 settings: the flag not reset after a restore: " + wvPrErrText(e)); return false; }
        return true;
    }

    /** A restore failed and its settings were replaced by the user's own (backups.ts): the flag
     *  goes back to what it was (`was`: migrated), set false rather than cleared as above.
     *  Settings not migrated yet are migrated now, not awaited: the caller holds the gate the
     *  copy waits for. A migration already under way reads the settings again by itself. */
    _wvSettingsG5PutBack(was: boolean, own = OWN_BEFORE): void {
        try { Services.prefs.getBranch(WV_PR_BRANCH).setBoolPref(WV_G5_MIGRATED_PREF, was); }
        catch (e) { Zotero.debug("[Weavero] G5 settings: the flag not put back after a failed restore: " + wvPrErrText(e)); return; }
        try { Services.prefs.getBranch(WV_PR_BRANCH).setBoolPref(WV_G5_OWN_PREF, own); } catch (e) {}
        if (was) g5OwnStep();
        if (was || RUNNING || !this._wvSettingsG5Pending()) return;
        this._wvSettingsG5Migrate().catch((e: unknown) => { Zotero.debug("[Weavero] G5 settings migration err: " + wvPrErrText(e)); });
    }

    /** The migration; `force` runs it even with the flag set (the specs). */
    async _wvSettingsG5Migrate(force?: boolean): Promise<WvG5MigrateReport> {
        RUNNING++;
        try { return await this._wvSettingsG5MigrateRun(!!force); }
        finally { RUNNING--; }
    }

    async _wvSettingsG5MigrateRun(force: boolean): Promise<WvG5MigrateReport> {
        const host = this as unknown as WvG5Host;
        const rep: WvG5MigrateReport = { result: "none", sections: [], off: [], reset: [], failed: [] };
        if (!force && this._wvSettingsG5Done()) { rep.result = "already"; return rep; }
        let plan = wvG5MigrationPlan(g5Read);
        const b = Services.prefs.getBranch(WV_PR_BRANCH);
        for (let round = 1; plan.off.length; round++) {
            const path = await host._wvPrFreePath("g5-settings", new Date());
            rep.path = path;
            if (host._wvDestroyed) { rep.result = "busy"; return rep; }
            const saved = wvPrUserPrefs();
            if (!(await host._wvPrSave(path, saved, "before-g5-settings", []))) {
                rep.result = "write";
                Zotero.debug("[Weavero] G5 settings: the saved copy failed (" + path + "); nothing migrated");
                return rep;
            }
            if (host._wvDestroyed) { rep.result = "busy"; return rep; }
            // The settings as they are now (module comment, "a restore that fails"), without this installation's
            // records: the save itself writes one (prefs-reset.ts OWN_PREF).
            const choices = (p: Record<string, WvPrValue>) => Object.fromEntries(Object.entries(p).filter(([k]) => !wvBkPrefExcluded(k)));
            const same = wvPrSamePrefs(choices(saved), choices(wvPrUserPrefs()));
            const done = !force && this._wvSettingsG5Done();
            if (!done) plan = wvG5MigrationPlan(g5Read);
            if (!done && plan.off.length && (same || round >= MAX_ROUNDS)) break;
            // A copy of settings that are no longer the user's: not kept.
            try { await IOUtils.remove(path, { ignoreAbsent: true }); } catch (e) {}
            delete rep.path;
            if (done) { rep.result = "already"; return rep; }
        }
        rep.sections = plan.sections;
        rep.off = plan.off;
        rep.reset = plan.reset;
        if (plan.off.length) {
            for (const k of plan.off) {
                // A row the table reads as strings (compactTitleBar, newMainWindow) may
                // hold "false" as text: written in the type it has, as Gecko refuses
                // a user value of another type.
                try {
                    if (b.getPrefType(k) === b.PREF_STRING) b.setStringPref(k, "false");
                    else b.setBoolPref(k, false);
                }
                catch (e) {
                    rep.failed.push(k);
                    Zotero.debug("[Weavero] G5 settings: " + k + " not written: " + wvPrErrText(e));
                }
            }
            // Settings the old section made inert, back to their defaults (lib/settings-g5.ts
            // WV_G5_SECTION_RESET: the annotations pane's type boxes and saved default filter).
            for (const k of plan.reset) {
                try { b.clearUserPref(k); }
                catch (e) {
                    rep.failed.push(k);
                    Zotero.debug("[Weavero] G5 settings: " + k + " not cleared: " + wvPrErrText(e));
                }
            }
            rep.result = "done";
        }
        g5MarkDone(plan.sections);
        Zotero.debug("[Weavero] G5 settings: " + rep.result + "; sections off " + (plan.sections.join(", ") || "none")
            + "; " + (plan.off.length - rep.failed.length) + " switches off" + (rep.failed.length ? ", failed " + rep.failed.join(", ") : "")
            + (rep.path ? "; copy " + rep.path : ""));
        return rep;
    }

    /** Once: the Connections window and the Suggested tab off for who has the rest of Literature off (lib/settings-g5.ts wvLitTwoPlan).
     *  After the G5 migration, which can switch some of the older ones off itself; not done, it is looked at again at the next start. */
    _wvLitTwo(): void {
        if (g5Read(WV_LIT_TWO_PREF) === true || !this._wvSettingsG5Done()) return;
        const b = Services.prefs.getBranch(WV_PR_BRANCH), plan = wvLitTwoPlan(g5Read);
        try {
            if (plan.mem !== null) b.setStringPref("_g5AggOn", plan.mem);
            for (const k of plan.off) b.setBoolPref(k, false);
            b.setBoolPref(WV_LIT_TWO_PREF, true);
        }
        catch (e) { Zotero.debug("[Weavero] Literature's newer switches not settled: " + wvPrErrText(e)); return; }
        if (plan.off.length) Zotero.debug("[Weavero] off with the rest of Literature: " + plan.off.join(", "));
    }

    /** init()'s first phase: the migration, on the one start of a profile that has
     *  switches to write. init calls it only while _wvSettingsG5Pending answers true,
     *  so every other start has no await ahead of the early phase. */
    async _wvInitSettingsG5(): Promise<void> {
        try { await this._wvSettingsG5Migrate(); }
        catch (e) { Zotero.debug("[Weavero] G5 settings migration err: " + wvPrErrText(e)); }
    }
}

const _settingsMigrateDescriptors = Object.getOwnPropertyDescriptors(_SettingsMigrateMixin.prototype);
delete (_settingsMigrateDescriptors as { constructor?: unknown }).constructor;
export const settingsMigrateMethods = _settingsMigrateDescriptors;
