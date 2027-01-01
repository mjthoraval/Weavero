// The close of a tab group's tabs (tab-groups.ts: Close, Save and Close). A closed group is remembered once: Weavero
// records it, and the list of closed tabs (Zotero's; a Zotero 10 reader window's own) keeps what it does not bring back. Until
// 1.4.0-dev.350 both kept the tabs: Ctrl+Shift+T brought the group back, then opened each of its tabs a second time.
// Guard: test/group-close-history.spec.js, test/closed-order.spec.js.

import { wvTabItemRef, WvItemKey } from "./load-items";
import { wvIsLibraryTabID } from "./windows";

/** Zotero_Tabs as used here; `_history` (Zotero 10): one array a close, of its tabs. */
interface WvClosingTabs {
    _tabs: Array<{ id: string; data?: unknown }>;
    _selectedID?: string;
    _history?: Array<Array<{ data?: unknown }>>;
    close(id: string, options?: { skipHistory: boolean }): void;
}

const errText = (e: unknown): string => (e instanceof Error ? e.message : "?");

interface WvDeckWin { _wvWT?: { tabs: Array<{ id: string; itemID?: unknown }>; missing?: unknown[] }; _wvWindowTitle?: unknown }

/** Every tab of a reader window is on its strip: none still to come, none that could not come back into it (reader.ts). */
function deckWhole(plugin: unknown, w: WvDeckWin): boolean {
    return !!w._wvWT && !(w._wvWT.missing || []).length && !(plugin as { _wvWTComingOf(win: unknown): unknown })._wvWTComingOf(w);
}

/** Record a group about to close, for Ctrl+Shift+T and Recently Closed (tabs.ts _wvClosedPush). Returns the documents
 *  its reopening brings back ("libraryID/key") and how many tabs of each; none when the record was not made. A reader window whose
 *  every tab is in the group closes with it: `ownWindow`, the group comes back in a window of its own. */
export function wvRecordClosedGroup(plugin: unknown, g: { id: string; name: string; color: string; members?: WvItemKey[] }, homeWin: unknown): Map<string, number> {
    const p = plugin as { _wvClosedPush(entry: unknown): void; _wvClosedStack?: unknown; _wvTabGroupStamp(tab: unknown): string | null };
    const members = (g.members || []).map((m) => ({ libraryID: m.libraryID, itemKey: m.itemKey }));
    const w = (homeWin || {}) as WvDeckWin;
    const own = deckWhole(p, w) && w._wvWT!.tabs.every((t) => p._wvTabGroupStamp(t) === g.id);
    const entry = { kind: "group", groupID: g.id, name: g.name, color: g.color, members,
        ...(own ? { ownWindow: { name: typeof w._wvWindowTitle === "string" ? w._wvWindowTitle : "" } } : {}) };
    try { p._wvClosedPush(entry); }
    catch (e) { Zotero.debug("[Weavero] closed group not recorded: " + errText(e)); }
    if (!Array.isArray(p._wvClosedStack) || !p._wvClosedStack.includes(entry)) return new Map();
    const kept = new Map<string, number>();
    for (const m of members) { const k = `${m.libraryID}/${m.itemKey}`; kept.set(k, (kept.get(k) || 0) + 1); }
    return kept;
}

/** One tab of the document `key` that the record brings back, taken off `kept`; false: there is none left. */
function takeKept(kept: Map<string, number>, key: string): boolean {
    const n = kept.get(key) || 0;
    if (n > 0) kept.set(key, n - 1);
    return n > 0;
}

/** Close the tabs `ids` of a group. A tab its record brings back (`kept`, taken off as it is used)
 *  stays off Zotero's list; every other one -- a library tab, a second copy the record does not hold, all of them when nothing was recorded --
 *  goes on it as ever. The selected tab closes last: closed before the others, it gave its place to the next tab of the
 *  group, whose item pane Zotero made once that one was closed too, and it stayed (contextPane.js _handleTabSelect).
 *  Guard: test/group-close-panes.spec.js. */
export function wvCloseGroupTabs(Z: WvClosingTabs, ids: string[], kept: Map<string, number>): void {
    const shown = Z._selectedID;
    for (const id of [...ids.filter((x) => x !== shown), ...ids.filter((x) => x === shown)]) {
        try {
            const tab = Z._tabs.find((t) => t && t.id === id);
            const ref = tab && !wvIsLibraryTabID(id) ? wvTabItemRef((tab.data as { itemID?: unknown } | undefined)?.itemID) : null;
            if (!tab || !ref || !takeKept(kept, `${ref.libraryID}/${ref.key}`)) { Z.close(id); continue; }
            // Zotero 10 has no `skipHistory`: the entry this very close adds is taken out again.
            const hist = Array.isArray(Z._history) ? Z._history : [], had = hist.length, data = tab.data;
            Z.close(id, { skipHistory: true });
            for (let i = hist.length - 1; i >= had; i--) {
                const e = hist[i];
                if (Array.isArray(e) && e.length === 1 && e[0].data === data) hist.splice(i, 1);
            }
        }
        catch (e) { Zotero.debug("[Weavero] closing a tab of a group: " + errText(e)); }
    }
}

/** The same in a reader window (Zotero 10): `_wvWTClosed` is its list. Its last tab closes the window, which goes on the
 *  closed windows' list as ever, unless the group's record brings that tab back: until 1.4.0-dev.351 both had it. */
export function wvCloseGroupDeckTabs(plugin: unknown, win: unknown, ids: string[], kept: Map<string, number>): void {
    const p = plugin as { _wvWTCloseTab(win: unknown, id: string, options?: { noHistory: boolean }): void };
    const w = win as WvDeckWin, tabs = () => w._wvWT?.tabs || [];
    for (const id of ids) {
        const ref = wvTabItemRef(tabs().find((t) => t.id === id)?.itemID);
        const noHistory = !!ref && (tabs().length > 1 || deckWhole(p, w)) && takeKept(kept, `${ref.libraryID}/${ref.key}`);
        try { p._wvWTCloseTab(win, id, noHistory ? { noHistory } : undefined); }
        catch (e) { Zotero.debug("[Weavero] closing a tab of a group: " + errText(e)); }
    }
}
