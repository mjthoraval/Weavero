// What the person does in a main window while Zotero 10's start still puts its windows back.
//
// The last repair of the start comes 3 to 35 s after the windows (tabs.ts _wvReconcileManagedWindows). It selected the
// saved tab over the one chosen meanwhile, and opened again a tab just closed (review of 2026-12-27). Each window has its
// own mark: from the first press or key in it, its selection is the person's. The documents open just before each press
// are counted: one that was there then and is gone was closed since, one that was not there has still to come back.
// Guard: test/unit/user-acted.unit.ts, test/start-user-acted.spec.js.

import { wvListen, wvUnlisten } from "./listen";

type Tab = { data?: { itemID?: number } } | null;
/** How many copies of each document were open. */
export type WvActed = Map<number, number>;
type ActedWin = { closed?: boolean; Zotero_Tabs?: { _tabs?: Tab[] }; _wvUserActed?: WvActed; _wvManagedWindow?: boolean; _wvDevInitDone?: boolean };

const TYPES = ["mousedown", "keydown", "wheel"];
/** The last repair comes 35 s after the start's other steps at the latest, or never: a step that fails, or
 *  one that is still waited for. Past this the window is not watched any more; its mark stays. */
const WATCH_MS = 300000;

/** The documents of `tabs` counted into `seen`, the most copies there were at once. */
export function wvActedCount(seen: WvActed, tabs: Tab[]): WvActed {
    const now: WvActed = new Map();
    for (const t of tabs) {
        const id = t && t.data && t.data.itemID;
        if (id != null) now.set(id, (now.get(id) || 0) + 1);
    }
    for (const [id, n] of now) seen.set(id, Math.max(n, seen.get(id) || 0));
    return seen;
}

function unwatch(win: unknown): void {
    for (const type of TYPES) wvUnlisten(win, "userActed:" + type);
}

/** From now on what the person does in `win` is noted; `first` runs at the first press, key or wheel. */
export function wvActedWatch(win: unknown, tag: string, first?: () => void): void {
    const w = win as ActedWin, since = Date.now();
    const note = (e: Event) => {
        if (Date.now() - since > WATCH_MS) unwatch(w);
        const had = w._wvUserActed;
        if (had && e.type === "wheel") return;   // closes nothing
        w._wvUserActed = wvActedCount(had || new Map(), (w.Zotero_Tabs && w.Zotero_Tabs._tabs) || []);
        if (!had && first) first();
    };
    for (const type of TYPES) wvListen(w, "userActed:" + type, type, note, true, tag);
}

/** What was open in `win` when the person last acted in it; null when they have not. */
export function wvActedIn(win: unknown): WvActed | null {
    const w = win as ActedWin | null;
    return (w && w._wvUserActed) || null;
}

/** The start is over, or the plugin stops: nothing is put back in `win` any more. */
export function wvActedEnd(win: unknown): void {
    unwatch(win);
    delete (win as ActedWin)._wvUserActed;
}

/** A window Weavero opened whose own tabs are not in it yet. One that has only its library tab is there
 *  once its start is done: waiting for a second tab held the start's guard for 35 s, every time. */
export function wvStillFilling(win: unknown): boolean {
    const w = win as ActedWin | null;
    return !!(w && w._wvManagedWindow && !w._wvDevInitDone && w.Zotero_Tabs && (w.Zotero_Tabs._tabs || []).length <= 1);
}
