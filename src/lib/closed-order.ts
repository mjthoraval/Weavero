// The order of Ctrl+Shift+T over two lists: Weavero's closed groups and reader windows (tabs.ts _wvClosedPush) and
// Zotero's closed tabs, on Zotero 11 its closed windows too. The last closed comes back first, whichever list it is on,
// as in Firefox and Chrome; until 1.4.0-dev.351 Weavero's list went first. Guard: test/closed-order.spec.js.
//
// Each entry of ours has a place (`seq`); each of theirs gets a mark: the place of our last entry when it was closed.
//  - Zotero 11 (one list, private): marked as it is added, recently-closed.ts' wraps of addClosedTabs / addClosedWindow.
//  - Zotero 10 (a list a window, `Zotero_Tabs._history`; a reader window's own `_wvWTClosed`): what is on them is marked
//    when one of ours is recorded, so an entry without a mark was closed since.

import { wvNativeWindows } from "./windows";

interface WvOrderHost { _wvClosedSeq?: number; _wvClosedStack?: unknown[] }
interface WvOrderWin { Zotero_Tabs?: { _history?: unknown }; _wvWTClosed?: unknown }
interface WvOrderSession { getLastClosed?(): unknown }

const marks = new WeakMap<object, number>();
const isObj = (x: unknown): x is object => !!x && typeof x === "object";
const listOf = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const session = (): WvOrderSession | undefined => (Zotero as unknown as { Session?: WvOrderSession }).Session;

/** Mark the entries closed since our last one; a mark stays as it was first given. */
export function wvClosedMark(plugin: unknown, theirs: unknown[]): void {
    for (const e of theirs) if (isObj(e) && !marks.has(e)) marks.set(e, (plugin as WvOrderHost)._wvClosedSeq || 0);
}

/** Zotero 11: the entry just added to Zotero's list. */
export function wvClosedMarkAdded(plugin: unknown): void {
    wvClosedMark(plugin, [session()?.getLastClosed?.()]);
}

/** Zotero 10: the closed tabs of every window. */
function wvClosedWindowLists(): unknown[] {
    const out: unknown[] = [];
    for (const type of ["navigator:browser", "zotero:reader"]) {
        const en = Services.wm.getEnumerator(type);
        while (en.hasMoreElements()) {
            const w = en.getNext() as unknown as WvOrderWin;
            out.push(...listOf(w.Zotero_Tabs?._history), ...listOf(w._wvWTClosed));
        }
    }
    return out;
}

/** Give an entry of ours its place: the last closed. */
export function wvClosedStamp(plugin: unknown, entry: { seq?: number }): void {
    const p = plugin as WvOrderHost;
    if (!wvNativeWindows()) wvClosedMark(p, wvClosedWindowLists());
    entry.seq = p._wvClosedSeq = (p._wvClosedSeq || 0) + 1;
}

/** A group's tabs are closed after it is recorded, and some go on Zotero's list (a library tab, a second copy): one
 *  gesture, whose group comes back first. */
export function wvClosedGroupLast(plugin: unknown, groupID: string): void {
    const top = listOf((plugin as WvOrderHost)._wvClosedStack).slice(-1)[0] as { kind?: string; groupID?: string; seq?: number } | undefined;
    if (top && top.kind === "group" && top.groupID === groupID) wvClosedStamp(plugin, top);
}

/** Was `ours` closed after `theirs`? `added`: theirs are marked as they are added (Zotero 11), so one without a mark
 *  is older than all of ours. */
export function wvClosedIsLast(ours: { seq?: number }, theirs: unknown, added: boolean): boolean {
    if (!isObj(theirs) || ours.seq === undefined) return true;
    return (marks.get(theirs) ?? (added ? 0 : Infinity)) < ours.seq;
}

/** Does Ctrl+Shift+T in `win` bring back `ours`, the top of our list, or what that window has on the other one? A reader
 *  window has a `Zotero_Tabs` too (reader.ts), without a history. */
export function wvClosedOursFirst(ours: { seq?: number } | null, win: unknown): boolean {
    if (!ours) return false;
    const w = win as WvOrderWin, added = wvNativeWindows();
    const theirs = added ? (w.Zotero_Tabs ? session()?.getLastClosed?.() : null)
        : listOf(w.Zotero_Tabs?._history || w._wvWTClosed).slice(-1)[0];
    return wvClosedIsLast(ours, theirs, added);
}

/** The last closed tab of a reader window's list whose document is still `there`, taken off with the ones after it: for one
 *  deleted since, Ctrl+Shift+T did nothing and said nothing (2026-12-27). */
export function wvClosedPop<T extends { itemID?: number | null }>(list: T[], there: (itemID: number) => boolean): T | null {
    while (list.length) {
        const last = list.pop();
        if (last && last.itemID != null && there(last.itemID)) return last;
    }
    return null;
}
