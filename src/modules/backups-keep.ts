/** Backups that stay (backups.ts): a file `keep` in a backup's folder, which is then removed neither as damaged nor as old. The undo copy
 *  of a restore has it from before the restore's first write until the restore is done or undone; in it, the `stagedAt` of that restore. */

import { wvStoreRetry } from "../lib/store";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { WV_PR_BRANCH } from "../lib/prefs-reset";
import { WV_G5_OWN_PREF } from "../lib/settings-g5";

const keepOf = (dir: string): string => PathUtils.join(dir, "keep");

export const wvBkKept = (dir: string): Promise<boolean> => IOUtils.exists(keepOf(dir));

/** Throws when it cannot be written; what a refused write left of the mark is taken away. */
export async function wvBkKeep(dir: string, stagedAt: number): Promise<void> {
    const p = keepOf(dir);
    try { await wvStoreRetry("backups: keep", p, () => IOUtils.writeUTF8(p, String(stagedAt), { flush: true })); }
    catch (e) { await wvBkUnkeep(dir); throw e; }
}

export async function wvBkUnkeep(dir: string | null): Promise<void> {
    if (!dir) return;
    const p = keepOf(dir);
    try { await wvStoreRetry("backups: keep no more", p, () => IOUtils.remove(p, { ignoreAbsent: true })); }
    catch (e) { Zotero.logError(e as Error); }
}

/** The restore staged is over and its file gone: neither the settings of before it (`before`, their file; null: it stays) nor the marks
 *  are needed. */
export async function wvBkFree(before: string | null, dirs: Array<string | null> | undefined): Promise<void> {
    try { if (before) await wvBkTakeOut([before]); } catch (e) { Zotero.logError(e as Error); }
    for (const d of dirs || []) await wvBkUnkeep(d);
}

/** The settings of before a restore; `g5Done`: the G5 Settings flag, the profile's, not among them. */
export interface WvBkBefore { prefs: Record<string, unknown>; g5Done: boolean }
interface WvBkOf { name?: string; stagedAt?: number; held?: boolean }

/** The settings of before the restore `of`, from their file's `text`; null: another restore's, or cut short (nothing was changed yet). */
export function wvBkBeforeOf(text: string, of: WvBkOf): WvBkBefore | null {
    try {
        const d = JSON.parse(text) as { v?: number; name?: string; stagedAt?: number; prefs?: Record<string, unknown>; g5Done?: boolean } | null;
        if (d && d.v === 1 && d.name === of.name && d.stagedAt === of.stagedAt && d.prefs && typeof d.prefs === "object") return { prefs: d.prefs, g5Done: !!d.g5Done };
    } catch (e) {}   // ignored: cut short
    return null;
}

/** The settings the staged restore `of` replaces, for its undo copy (backups.ts _wvBkApplyPending): `now`, on the disk (`path`)
 *  before the first one changes. Zotero killed between that and the copy, the next start took the restored settings for the user's
 *  own, and the undo gave those back (review j7-upgrade 4, 2026-12-24): what an earlier start of this restore wrote comes first. A few
 *  KB, written once per restore; the file goes after the staged restore. `now` null: only what an earlier start wrote. The file
 *  refused: not written over, and `of.held`, for wvBkBeforeLate. */
export function wvBkBefore(path: string, of: WvBkOf, now: WvBkBefore | null, read: (path: string) => string): WvBkBefore | null {
    try {
        const f = Zotero.File.pathToFile(path);
        if (f.exists()) {
            of.held = true;
            const was = wvBkBeforeOf(read(path), of);
            of.held = false;
            if (was) return was;
        }
        if (now) Zotero.File.putContents(f, JSON.stringify({ v: 1, name: of.name, stagedAt: of.stagedAt, prefs: now.prefs, g5Done: now.g5Done }));
    }
    catch (e) { Zotero.debug("[Weavero] backups: the settings of before the restore neither read nor written: " + (e instanceof Error ? e.message : "?")); }
    return now;
}

/** The same file once more, tried again as a store is; null: none, or not this restore's; "held": still refused. */
export async function wvBkBeforeLate(path: string, of: WvBkOf): Promise<WvBkBefore | null | "held"> {
    let text = "";
    try {
        if (!of.stagedAt || !(await IOUtils.exists(path))) return null;
        await wvStoreRetry("backups: settings of before read", path, async () => { text = await IOUtils.readUTF8(path); });
    }
    catch (e) { Zotero.logError(e as Error); return "held"; }
    return wvBkBeforeOf(text, of);
}

/** The settings of `before` put back, at a start that began with `here`. A text without a default that was here already is emptied, not
 *  cleared: Gecko could not create it again in this session (wvBkPrefsApply, `apply`). `flag`: the G5 Settings flags go with them. */
export function wvBkSettingsBack(before: WvBkBefore, here: Record<string, unknown>, apply: (to: Record<string, unknown>, here: Record<string, unknown>) => { kept: string[] }, flag: (was: boolean, own: boolean) => void): void {
    try {
        const b = Services.prefs.getBranch(WV_PR_BRANCH);
        for (const k of apply(before.prefs, here).kept) if (b.getPrefType(k) === b.PREF_STRING) b.setStringPref(k, "");
    }
    catch (e) { Zotero.logError(e as Error); }
    try { flag(before.g5Done, before.prefs[WV_G5_OWN_PREF] === true); } catch (e) { Zotero.logError(e as Error); }
}

/** Among the backups `list` (the newest first), the undo copy of the restore staged at `stagedAt`, when Zotero ended while an earlier
 *  start was writing it: a copy made now would be of data half restored already (2026-12-29). The first one made, whole or not. */
export async function wvBkLeftCopy(list: Array<{ name: string; dir: string }>, stagedAt: number | null | undefined): Promise<{ ok: true; dir: string; name: string } | null> {
    if (!stagedAt) return null;
    for (const { name, dir } of [...list].reverse()) {
        let of = "";
        try { if (await wvBkKept(dir)) await wvStoreRetry("backups: keep read", keepOf(dir), async () => { of = await IOUtils.readUTF8(keepOf(dir)); }); }
        catch (e) { Zotero.logError(e as Error); }
        if (of === String(stagedAt)) return { ok: true, dir, name };
    }
    return null;
}

/** Remove a damaged backup, but one to keep; "held": the removal was refused. */
export async function wvBkDropDamaged(dir: string): Promise<"gone" | "kept" | "held"> {
    try {
        if (await wvBkKept(dir)) return "kept";
        await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
        return "gone";
    } catch (e) { return "held"; }
}

/** Why a backup cannot be used (`v`: what _wvBkValidate said of it); a damaged one is `drop`ped. Not read, or its removal refused: it is
 *  there still, so never "damaged and was removed". */
export async function wvBkWhyNot(v: { newer?: boolean; damaged?: boolean }, drop: () => Promise<"gone" | "kept" | "held">): Promise<string> {
    if (v.newer) return "newer";
    const how = v.damaged ? await drop() : "held";
    return how === "gone" ? "damaged" : how === "kept" ? "damaged-kept" : "unreadable";
}

/** The restore a start is doing (backups.ts _wvBkBoot), until it is over; `res`: what came of it. `pending` null: one it could
 *  not read, which it calls off. */
export interface WvBkStarting { work: Promise<void>; pending: { name: string; res?: { ok: boolean } } | null }

/** Its end waited for, as Settings does, `limit` ms at most; false when it has not come. */
export async function wvBkStartOver(start: WvBkStarting | null | undefined, limit = 60000): Promise<boolean> {
    if (!start) return true;
    let t: number | null = null;
    const over = await Promise.race([start.work.then(() => true), new Promise<boolean>((r) => { t = wvTimeout(() => r(false), limit); })]);
    wvClearTimeout(t);
    return over;
}

/** Remove files a restore has written where there were none. */
export async function wvBkTakeOut(paths: string[]): Promise<void> {
    for (const p of paths) await wvStoreRetry("backups: store remove", p, () => IOUtils.remove(p, { ignoreAbsent: true }));
}

/** The file of a backup that `problem` (_wvBkValidate's) is about: missing, not readable, or not as it was written. Null: another problem. */
export const wvBkBadFile = (problem: string | null | undefined): string | null => (/^(?:settings: )?(?:hash|missing|size|read) (.+)$/.exec(problem || "") || [])[1] || null;
