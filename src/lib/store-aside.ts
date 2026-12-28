// The unreadable files lib/store.ts set aside, `<file>.corrupt-<time>`: those of the caches Weavero builds again
// go once they serve nobody. Until 2026-12-26 nothing ever removed one: a data folder held 95 of them under
// cited-by/, 23.6 MB of zero bytes, left by a computer that stopped in the middle of its writes.
//
// A copy goes when ALL of this holds:
//  - its store is in lib/backup.ts's WV_BK_REBUILT (the one list; every other store's copies stay for good);
//  - it was set aside more than WV_ASIDE_KEEP_MS ago;
//  - the file itself is there again and reads whole (set aside, it was moved: one that is there was written since).
// One at a time, a pause between two, and only while `quiet` says so. When: modules/aside-sweep.ts.
// Guards: test/unit/store-aside.unit.ts, test/store-aside.spec.js.

import { WV_BK_REBUILT, wvBkRebuilt } from "./backup";
import { wvStoreDir, wvStoreRead, wvStoreRetry } from "./store";

/** A copy is kept this long, for whoever wants to look at it. */
export const WV_ASIDE_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

/** What a set-aside copy's name says: the file it was, and when it was set aside. Null for any other name. */
export function wvAsideOf(name: string): { name: string; at: number } | null {
    const m = /^(.+)\.corrupt-(\d{13})$/.exec(name);
    return m ? { name: m[1], at: Number(m[2]) } : null;
}

export interface WvAsideSweepOptions {
    now: number;
    /** Asked before the first look and before each removal: false ends the pass there. */
    quiet: () => boolean;
    /** Between two removals. */
    pause: () => Promise<void>;
}

/** What a pass did. `ended`: every copy was looked at; else it stopped, no longer quiet. */
export interface WvAsideReport { removed: number; failed: number; ended: boolean }

/** The copies of the listed stores, as paths under weavero/ ("/"-separated). */
async function asideList(): Promise<string[]> {
    const out: string[] = [];
    const children = async (rel: string): Promise<string[]> => {
        // No such folder: no copy either.
        try { return (await IOUtils.getChildren(PathUtils.join(wvStoreDir(), ...rel.split("/").filter(Boolean)))).map((p) => PathUtils.filename(p)); }
        catch (e) { return []; }   // ignored: a cache not built yet, or removed meanwhile
    };
    for (const n of await children("")) {
        const a = wvAsideOf(n);
        if (a && wvBkRebuilt(a.name)) out.push(n);
    }
    const todo = WV_BK_REBUILT.filter((s) => !s.includes("."));
    for (let dir = todo.shift(); dir !== undefined; dir = todo.shift()) {
        for (const n of await children(dir)) {
            // Every file of these stores has a dot in its name, no folder has.
            if (!n.includes(".")) todo.push(dir + "/" + n);
            else if (wvAsideOf(n) && wvBkRebuilt(dir + "/" + n)) out.push(dir + "/" + n);
        }
    }
    return out;
}

/** Whether the file at `path` is there and reads whole; it is left as it is either way. */
async function readsWell(path: string): Promise<boolean> {
    let head: Uint8Array;
    try { head = await IOUtils.read(path, { maxBytes: 8 }); }
    catch (e) { return false; }   // ignored: not there, or held: the copy stays, asked again at the next pass
    const decompress = String.fromCharCode(...head) === "mozLz40\0";
    return (await wvStoreRead(path, { retries: 0, onParseError: "keep", decompress })).status === "ok";
}

/** One pass over the copies. Never throws. */
export async function wvAsideSweep(o: WvAsideSweepOptions): Promise<WvAsideReport> {
    const rep: WvAsideReport = { removed: 0, failed: 0, ended: false };
    if (!o.quiet()) return rep;
    const good = new Map<string, boolean>();
    for (const rel of await asideList()) {
        const segs = rel.split("/"), copy = segs.pop() as string, a = wvAsideOf(copy);
        if (!a || !(o.now - a.at > WV_ASIDE_KEEP_MS)) continue;
        if (!o.quiet()) return rep;
        const file = PathUtils.join(wvStoreDir(), ...segs, a.name);
        let ok = good.get(file);
        if (ok === undefined) { ok = await readsWell(file); good.set(file, ok); }
        if (!ok) continue;
        const path = PathUtils.join(wvStoreDir(), ...segs, copy);
        try { await wvStoreRetry("set-aside copy remove", path, () => IOUtils.remove(path, { ignoreAbsent: true })); rep.removed++; }
        catch (e) { rep.failed++; Zotero.logError(e as Error); }
        await o.pause();
    }
    rep.ended = true;
    return rep;
}
