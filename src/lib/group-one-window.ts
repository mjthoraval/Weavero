// A tab group lives in one window. Zotero 11 moves a loaded document to another window with a copy of its tab's data
// (xpcom/reader.js moveToWindow), the mark of its group in it: the group then stood in both windows, and Save and Close Group
// closed the document moved away too (scan of 31 Dec 2026, C3). A note, or a document not loaded, comes without the mark.
// All of Zotero's moves go through the first window's Zotero_Tabs.moveToWindow: dropped on another window's bar, dragged out,
// Move to New Window. A group moved whole by Weavero is held meanwhile (_wvReopeningGroups), and all its tabs keep the mark.
//
// Guard: test/tab-group-one-window.spec.js.

import { wvLivePlugin } from "./live";
import { wvWrap } from "./wrap";

interface GroupTab { id: string }
interface Tabs { _tabs: GroupTab[]; moveToWindow?: unknown }
type TabsWindow = Window & { Zotero_Tabs?: Tabs };
interface GroupHost {
    _wvReopeningGroups(): Set<string>;
    _wvTabGroupStamp(tab: GroupTab): string | null;
    _wvTabGroupForEachOpenTab(fn: (tab: GroupTab, win: Window) => void): void;
    _wvTabGroupSetStamp(tab: GroupTab, group: string): void;
    _wvTabGroupStampLeave(tab: GroupTab, group: string): void;
    _wvTabGroupApplyEverywhere(): void;
}

/** The tab `id`, just moved to `to`, was of the group `was`: it leaves the group when that still has tabs in another window. */
function arrived(P: GroupHost, to: TabsWindow, id: string, was: string | null): void {
    const tab = to.Zotero_Tabs?._tabs.find((t) => t.id === id);
    if (!tab) return;
    // Its group goes whole: a note, or a document not loaded, has the mark again.
    if (was && P._wvReopeningGroups().has(was)) { if (!P._wvTabGroupStamp(tab)) P._wvTabGroupSetStamp(tab, was); return; }
    const group = P._wvTabGroupStamp(tab);
    if (!group) return;
    let stays = false, here = false;
    P._wvTabGroupForEachOpenTab((t, w) => { if (t !== tab && P._wvTabGroupStamp(t) === group) { if (w === to) here = true; else stays = true; } });
    if (!stays || here) return;   // its only tab: the group goes along; or it comes to the others
    P._wvTabGroupStampLeave(tab, group);
    P._wvTabGroupApplyEverywhere();
}

/** On the main window `win`; a Zotero without such a move (10) has nothing to wrap. */
export function wvGroupOneWindowWire(win: Window, tag: string): void {
    type Move = (id: string, to: TabsWindow, index?: number) => Promise<string | null>;
    wvWrap((win as TabsWindow).Zotero_Tabs, "moveToWindow", "groupOneWindow", tag, (orig: Move) => async function (this: unknown, ...args: Parameters<Move>) {
        let was: string | null = null;
        try {
            const P = wvLivePlugin() as GroupHost | null, tab = (this as Tabs)._tabs.find((t) => t.id === args[0]);
            if (P && tab) was = P._wvTabGroupStamp(tab);
        }
        catch (e) { Zotero.logError(e as Error); }
        const id = await orig.call(this, ...args);
        try {
            const P = wvLivePlugin() as GroupHost | null;
            if (P && id) arrived(P, args[1], id, was);
        }
        catch (e) { Zotero.logError(e as Error); }
        return id;
    });
}

/** The tabs `ids` of `from` go to `target` one after the other: the groups that go whole are held until the function returned is
 *  called, once, when the last has arrived. Nothing is held for a target that gives them a group, or within the window. */
export function wvHoldWholeGroups(P: GroupHost, from: TabsWindow, ids: ReadonlyArray<string | number>, target: unknown): () => void {
    const to = target as { win?: Window; groupId?: unknown; newGroup?: unknown } | null, held: string[] = [];
    try {
        if (to?.win && to.win !== from && !to.groupId && !to.newGroup && typeof from.Zotero_Tabs?.moveToWindow === "function") {
            const go = new Set<GroupTab>(from.Zotero_Tabs._tabs.filter((t) => ids.includes(t.id))), whole = new Set<string>(), reopening = P._wvReopeningGroups();
            for (const t of go) { const g = P._wvTabGroupStamp(t); if (g && !reopening.has(g)) whole.add(g); }
            P._wvTabGroupForEachOpenTab((t) => { if (!go.has(t)) whole.delete(P._wvTabGroupStamp(t) || ""); });
            for (const g of whole) { reopening.add(g); held.push(g); }
        }
    }
    catch (e) { Zotero.logError(e as Error); }
    return () => {
        const groups = held.splice(0);
        if (!groups.length || wvLivePlugin() !== P) return;   // gone meanwhile: the list went with it (index.ts _wvReleaseGlobalState)
        for (const g of groups) P._wvReopeningGroups().delete(g);
        P._wvTabGroupApplyEverywhere();
    };
}
