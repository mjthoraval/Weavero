// Weavero's own tab types and Zotero's session (MJT, 2026-12-03: 29 tabs lost at a
// start on Zotero 11.0-beta.7).
//
// Zotero restores a window's saved tabs one by one through a hook per tab type
// (tabs.js `tabHooks.restoreState`, for library / reader / note) and destructures each
// hook's answer: `let { itemID, id } = await restoreStateHook(tab, i, context)`
// (tabs.js restoreState). The hook of a type it does not know is `async () => {}`
// (tabs.js _getHook), whose `undefined` throws there, and the throw ends the loop:
// one record of a Weavero tab type in the session file loses every tab after it.
// Weavero keeps such records out of the session (tabs.ts _wvPatchTabsGetState), and
// for a file that already holds one it gives Zotero a hook for the type that restores
// nothing (Weavero brings the tab back itself: people.ts people-tabs.json).

import { wvPageMoving } from "./page-tabs";

/** The tab types Weavero adds to Zotero's tab list: the Researchers tab (people.ts), the Suggested tab (suggested.ts), the Library Overview tab
 *  (libover.ts). */
export const WV_ONLY_TAB_TYPES: readonly string[] = ["wvpeople", "wvsuggested", "wvlibover"];

/** The tab types Zotero itself restores (tabs.js tabHooks.restoreState). */
export const WV_ZOTERO_TAB_TYPES: readonly string[] = ["library", "reader", "note"];

/** A tab's content type, as Zotero's parseTabType reads it: the type up to its
 *  first "-" ("reader-unloaded" -> "reader"). */
export function wvTabContentType(type: unknown): string {
    return typeof type === "string" ? type.split("-")[0] : "";
}

/** Is `type` one of Weavero's own tab types, loaded or not? */
export function wvOnlyTabType(type: unknown): boolean { return WV_ONLY_TAB_TYPES.includes(wvTabContentType(type)); }

/** The key the restore hooks are kept under on their function. */
const HOOK_MARK = "_wvTabSessionHook";

/** What a restoreState hook answers (tabs.js restoreState reads `itemID` and `id`). */
interface WvRestoreAnswer { itemID: number | null; id?: string }
type WvRestoreHook = ((tab: unknown, index: number, context: unknown) => Promise<WvRestoreAnswer>) & { [HOOK_MARK]?: string };
/** An undoClose hook (tabs.js undoClose: `undoCloseHook({ data, title }, index)`, true when a
 *  tab was opened; Zotero then selects the last one opened). */
type WvUndoCloseHook = ((tab: unknown, index: number) => Promise<boolean>) & { [HOOK_MARK]?: string };
interface WvTabsWithHooks {
    tabHooks?: {
        restoreState?: Record<string, WvRestoreHook | undefined>;
        undoClose?: Record<string, WvUndoCloseHook | undefined>;
        transfer?: WvMoveHooks;
        moveToNewWindow?: WvMoveHooks;
    };
}
type WvMoveHooks = Record<string, (((...args: unknown[]) => unknown) & { [HOOK_MARK]?: string }) | undefined>;
/** How one of Weavero's tabs leaves its window (modules/page-tabs.ts), behind Zotero's own hooks (tabs.js, Zotero 11): the entry
 *  it goes to another window as (moveToWindow: a tab dropped on another strip), that entry made a tab at `index` (its id, or null:
 *  the tab then stays where it was), and the move to a new window, at `geometry` for a tab dropped outside. */
export interface WvTabMove {
    entry(tab: unknown): { type: string; title: string; data: Record<string, string> };
    take(tab: unknown, index: number): string | null;
    newWindow(tab: unknown, geometry: unknown): Promise<void>;
}
const movers: WeakMap<object, WvTabMove> = new WeakMap();
const MOVES = ["transfer", "moveToNewWindow"] as const;
function moveHooksOf(win: unknown, action: typeof MOVES[number]): WvMoveHooks | null {
    const hooks = (win as { Zotero_Tabs?: WvTabsWithHooks } | null)?.Zotero_Tabs?.tabHooks?.[action];
    return hooks && typeof hooks === "object" ? hooks : null;
}
/** What opens one of Weavero's tabs, of `type`, again in `win` at `index`: true when it did. */
export type WvTabReopen = (win: unknown, index: number, type: string) => Promise<boolean>;

/** The windows whose restore reached one of Weavero's records through a hook of ours,
 *  so went past it (the startup repair has nothing to do there). Not on the window: it
 *  is no wiring, and it goes with the window. */
const restoredWins = new WeakSet<object>();

/** Whether `win`'s restore went past a record of one of Weavero's tab types. */
export function wvTabSessionRestored(win: unknown): boolean {
    try { return !!win && typeof win === "object" && restoredWins.has(win); }
    catch (e) { return false; }
}

/** The saved tab lists Weavero's own loop went through (tabs.ts, the "trace" layer on
 *  Zotero_Tabs.restoreState): it takes each tab on its own, so it stops at none, whoever
 *  owns the types. By the list itself: Zotero hands a window's restore the very array of
 *  its saved state (zoteroPane.js, session.js). */
const ranLists = new WeakSet<object>();

/** Weavero's loop went through the saved list `tabs`. */
export function wvTabSessionListRan(tabs: unknown): void {
    try { if (tabs && typeof tabs === "object") ranLists.add(tabs); } catch (e) {}
}

/** Whether Weavero's loop went through the tabs of saved window state `state`. */
export function wvTabSessionListWent(state: unknown): boolean {
    try {
        const tabs = state && typeof state === "object" ? (state as { tabs?: unknown }).tabs : null;
        return !!tabs && typeof tabs === "object" && ranLists.has(tabs);
    }
    catch (e) { return false; }
}

function restoreHooksOf(win: unknown): Record<string, WvRestoreHook | undefined> | null {
    try {
        const Z = (win as { Zotero_Tabs?: WvTabsWithHooks } | null)?.Zotero_Tabs;
        const hooks = Z && Z.tabHooks && Z.tabHooks.restoreState;
        return hooks && typeof hooks === "object" ? hooks : null;
    }
    catch (e) {
        return null;
    }
}

function undoCloseHooksOf(win: unknown): Record<string, WvUndoCloseHook | undefined> | null {
    try {
        const Z = (win as { Zotero_Tabs?: WvTabsWithHooks } | null)?.Zotero_Tabs;
        const hooks = Z && Z.tabHooks && Z.tabHooks.undoClose;
        return hooks && typeof hooks === "object" ? hooks : null;
    }
    catch (e) {
        return null;
    }
}

/** Give main window `win`'s Zotero_Tabs a restoreState hook for each of Weavero's tab
 *  types: it restores nothing (`{ itemID: null }`), so Zotero's loop goes on to the
 *  next tab. Stamped with `tag`; another instance's hook is replaced. A type Zotero
 *  has a hook of its own for is left alone. Returns the types hooked.
 *
 *  With `reopen`, an undoClose hook too: Zotero keeps every tab closed without
 *  `skipHistory` (Ctrl+W, the tab's ×) for Ctrl+Shift+T, and reopens it through the hook
 *  of its type (tabs.js undoClose, Zotero 10 and 11); without one, `_getHook` answers
 *  `async () => {}`, the press is used up and nothing opens. Ctrl+Shift+T after closing
 *  the Researchers tab reopened nothing (GUI exploration A3, MJT's linux-a station, 2026-12-13).
 *  Guard: test/people-tab-undo-close.spec.js.
 *
 *  With `move`, the hooks that take a tab to another window: Zotero's menu offers "Move to New
 *  Window", and its tab bar lets go of a tab dragged out, only for a type that has them
 *  (MJT 2026-12-26). Zotero 10 has no `transfer`: its drag between windows is Weavero's (tabs.ts).
 *  Guard: test/page-tabs.spec.js. */
export function wvTabSessionHooksOn(win: unknown, tag: string, reopen?: WvTabReopen, move?: WvTabMove): string[] {
    if (move) {
        movers.set(win as object, move);
        for (const action of MOVES) {
            const hooks = moveHooksOf(win, action);
            for (const type of hooks ? WV_ONLY_TAB_TYPES : []) {
                const cur = hooks![type];
                if (cur && (!(HOOK_MARK in cur) || cur[HOOK_MARK] === tag)) continue;
                const fn: NonNullable<WvMoveHooks[string]> = action === "transfer" ? (tab) => move.entry(tab)
                    : (tab, _index, o) => move.newWindow(tab, (o as { geometry?: unknown } | undefined)?.geometry || null);
                fn[HOOK_MARK] = tag;
                hooks![type] = fn;
            }
        }
    }
    const undo = reopen ? undoCloseHooksOf(win) : null;
    if (undo && reopen) {
        for (const type of WV_ONLY_TAB_TYPES) {
            const cur = undo[type];
            if (cur && !(HOOK_MARK in cur)) continue;   // not Weavero's
            if (cur && cur[HOOK_MARK] === tag) continue;
            const fn: WvUndoCloseHook = async (_tab: unknown, index: number) => {
                try { return !!(await reopen(win, index, type)); }
                catch (e) { return false; }
            };
            fn[HOOK_MARK] = tag;
            undo[type] = fn;
        }
    }
    const hooks = restoreHooksOf(win);
    if (!hooks) return [];
    const out: string[] = [];
    for (const type of WV_ONLY_TAB_TYPES) {
        const cur = hooks[type];
        if (cur && !(HOOK_MARK in cur)) continue;   // not Weavero's
        if (cur && cur[HOOK_MARK] === tag) { out.push(type); continue; }
        const fn: WvRestoreHook = async (tab: unknown, index: number) => {
            // From another window, not from the session file.
            if (wvPageMoving(tab)) return { itemID: null, id: movers.get(win as object)?.take(tab, index) || undefined };
            try { restoredWins.add(win as object); } catch (e) {}
            return { itemID: null };
        };
        fn[HOOK_MARK] = tag;
        hooks[type] = fn;
        out.push(type);
    }
    return out;
}

/** Take Weavero's restoreState hooks off main window `win` (a disable, a reload, the
 *  window's close): only hooks Weavero put there, whichever instance did. */
export function wvTabSessionHooksOff(win: unknown): void {
    movers.delete(win as object);
    for (const action of MOVES) {
        const hooks = moveHooksOf(win, action);
        for (const type of hooks ? WV_ONLY_TAB_TYPES : []) { const cur = hooks![type]; if (cur && HOOK_MARK in cur) delete hooks![type]; }
    }
    const undo = undoCloseHooksOf(win);
    if (undo) {
        for (const type of WV_ONLY_TAB_TYPES) {
            const cur = undo[type];
            if (cur && HOOK_MARK in cur) delete undo[type];
        }
    }
    const hooks = restoreHooksOf(win);
    if (!hooks) return;
    for (const type of WV_ONLY_TAB_TYPES) {
        const cur = hooks[type];
        if (cur && HOOK_MARK in cur) delete hooks[type];
    }
}

/** Whether another plugin restores tabs of `type` in `win`: the type has a restoreState
 *  hook there, not Zotero's and not Weavero's. Zotero's loop goes past such a record --
 *  if the hook was there by then, which nothing tells afterwards. */
export function wvOtherPluginRestores(win: unknown, type: unknown): boolean {
    const ct = wvTabContentType(type), hooks = restoreHooksOf(win);
    if (!hooks || !ct || WV_ZOTERO_TAB_TYPES.includes(ct)) return false;
    const cur = hooks[ct];
    return typeof cur === "function" && !(HOOK_MARK in cur);
}

/** One tab record of a saved window (Zotero_Tabs.getState / session.json). */
export interface WvSavedTab {
    type?: unknown;
    title?: unknown;
    data?: { itemID?: unknown; [k: string]: unknown } | null;
    pinned?: unknown;
    selected?: unknown;
}

/** A saved main-window state as the start found it: the object itself (Zotero hands
 *  it to the window that restores it) and a copy of its tabs. */
export interface WvBootPaneState { ref: unknown; tabs: WvSavedTab[] }

/** The main-window states of `windows` (Zotero.Session.state.windows), each with a
 *  copy of its tabs: Zotero's next save replaces the list with what the windows hold
 *  then, the truncated restore included (session.js save). */
export function wvBootPaneStates(windows: unknown): WvBootPaneState[] {
    const out: WvBootPaneState[] = [];
    if (!Array.isArray(windows)) return out;
    for (const w of windows as Array<{ type?: unknown; tabs?: unknown } | null>) {
        if (!w || w.type !== "pane" || !Array.isArray(w.tabs)) continue;
        try { out.push({ ref: w, tabs: JSON.parse(JSON.stringify(w.tabs)) as WvSavedTab[] }); }
        catch (e) {}
    }
    return out;
}

/** A saved or live tab's key: "library", "item:<id>" for a reader or a note, else null. */
function tabKey(t: WvSavedTab | null | undefined): string | null {
    const ct = wvTabContentType(t && t.type);
    if (ct === "library") return "library";
    if (ct === "reader" || ct === "note") {
        const id = t && t.data && t.data.itemID;
        return typeof id === "number" || typeof id === "string" ? "item:" + String(id) : null;
    }
    return null;
}

/** The saved records walked in order, each answered by an unused live tab of the same
 *  key: one library tab per library record, one tab of the item per reader or note
 *  record (a document open twice counts twice). `missing`: the records of Zotero's own
 *  types from index `from` on that no live tab answers. `restored`: a reader record
 *  from `from` on is there as a restore makes it, "reader-unloaded" (the records before
 *  `from` take such a tab first). `present`: a reader or note record from `from` on is
 *  there at all. */
function matchSaved(saved: readonly WvSavedTab[], live: readonly WvSavedTab[], from: number) {
    const have = new Map<string, { all: number; unloaded: number }>();
    for (const t of live || []) {
        const k = tabKey(t);
        if (!k) continue;
        const h = have.get(k) || { all: 0, unloaded: 0 };
        h.all++;
        if (t.type === "reader-unloaded") h.unloaded++;
        have.set(k, h);
    }
    const missing: Array<{ index: number; tab: WvSavedTab }> = [];
    let restored = false, present = false;
    for (let i = 0; i < saved.length; i++) {
        const t = saved[i];
        if (!WV_ZOTERO_TAB_TYPES.includes(wvTabContentType(t && t.type))) continue;
        const k = tabKey(t);
        const h = k ? have.get(k) : undefined;
        if (!h || h.all < 1) {
            if (i >= from) missing.push({ index: i, tab: t });
            continue;
        }
        h.all--;
        if (i >= from && k !== "library") present = true;
        if (h.unloaded > 0) {
            h.unloaded--;
            if (i >= from) restored = true;
        }
    }
    return { missing, restored, present };
}

/** The saved records from index `from` on that the window does not hold (matchSaved):
 *  asked again before each tab the repair puts back, so a document the user opens in
 *  the meantime is not opened twice. */
export function wvMissingSavedTabs(saved: readonly WvSavedTab[], live: readonly WvSavedTab[], from: number): Array<{ index: number; tab: WvSavedTab }> {
    return matchSaved(saved, live, from).missing;
}

/** What a window lacks of its saved tabs after Zotero's restore STOPPED at a record of
 *  a type it has no hook for: `at` is that record's index, `missing` the records of
 *  Zotero's own types after it that are not there, in saved order. Null when there is
 *  nothing to put back, or when the restore did not stop there (what is missing is then
 *  the user's own doing, a tab closed since):
 *    - no record of another type, so Zotero's loop had nothing to stop at;
 *    - every record after it is there;
 *    - `reached`: the window's hook for Weavero's type was called (wvTabSessionRestored),
 *      and Zotero's loop goes on after it; or Weavero's own loop went through the list
 *      (wvTabSessionListWent);
 *    - a reader after it is there as a restore makes it, "reader-unloaded" (tabs.js
 *      tabHooks.restoreState). A document the user opens meanwhile is "reader", in the
 *      background too (reader.js ReaderTab), and is no sign: until 2026-12-03 one lost
 *      document the user had opened left the others lost. A note is no sign either
 *      (opened in the background it is "note-unloaded" too, notes.js), nor a library tab.
 *  A record whose type ANOTHER plugin restores (`otherRestores`, wvOtherPluginRestores) is
 *  no stop once any reader or note after it is there: Zotero's loop went past it, and what
 *  is missing is a tab closed since (until 2026-12-03 it was opened again). With none
 *  there, that plugin's hook came too late, as Weavero's can: a stop. */
export function wvStoppedRestoreGap(saved: readonly WvSavedTab[], live: readonly WvSavedTab[], reached = false, otherRestores?: (type: unknown) => boolean): { at: number; missing: Array<{ index: number; tab: WvSavedTab }> } | null {
    if (reached || !Array.isArray(saved) || !saved.length) return null;
    const at = saved.findIndex((t, i) => {
        if (WV_ZOTERO_TAB_TYPES.includes(wvTabContentType(t && t.type))) return false;
        return !(otherRestores && otherRestores(t && t.type) && matchSaved(saved, live, i).present);
    });
    if (at < 0) return null;
    const { missing, restored } = matchSaved(saved, live, at);
    return restored || !missing.length ? null : { at, missing };
}

/** Whether a saved reader or note tab can never come back: its item is in no library any
 *  more. Asked of the database: an item or a library not loaded yet is there, and
 *  `Zotero.Items.exists` answers false for it. False when it cannot be told. */
export async function wvSavedTabGone(tab: WvSavedTab | null | undefined): Promise<boolean> {
    const ct = wvTabContentType(tab && tab.type), id = tab && tab.data && tab.data.itemID;
    if ((ct !== "reader" && ct !== "note") || typeof id !== "number" || !(id > 0)) return false;
    try { const n: unknown = await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM items WHERE itemID=?", [id]); return n === 0; }
    catch (e) { return false; }
}

/** What a main window opened by Zotero for something else carries in its arguments
 *  (zoteroPane.js takeWindowState; zotero.js openMainWindow adds `windowSettings`
 *  to a window opened from another one). */
const WV_WINDOW_ARG_KEYS = ["sessionState", "libraryTabState", "readerTabState", "noteTabState", "movedTab", "windowSettings"];

/** Whether a main window opened with arguments `args` (wvWindowArgs) can be the first
 *  window of a start, the one that takes the first saved state: none of the arguments
 *  Zotero opens its other windows with. The boot window's own arguments, when there
 *  are any, are the command line's, not Zotero's. */
export function wvMayBeFirstWindow(args: unknown): boolean {
    if (!args || typeof args !== "object") return true;
    for (const k of WV_WINDOW_ARG_KEYS) {
        try { if ((args as Record<string, unknown>)[k]) return false; }
        catch (e) { return false; }
    }
    return true;
}

/** An error's message, for a trace line. */
export function wvTabSessionErrText(e: unknown): string {
    if (typeof e === "string") return e;
    if (e && typeof e === "object" && "message" in e && typeof e.message === "string") return e.message;
    return "error";
}

/** The parts of a window's Zotero_Tabs the startup repair uses (tabs.js). */
export interface WvRepairTabs {
    _tabs: Array<WvSavedTab & { id?: string }>;
    selectedID?: string;
    _getHook(type: string, action: string): (tab: unknown, index: number, context: unknown) => Promise<{ itemID?: unknown; id?: string } | undefined>;
    setPinned?(id: string, pinned: boolean): void;
    select?(id: string): void;
}

/** The parts of Zotero.Session the startup repair reads (session.js; Zotero 11). */
export interface WvSessionApi { state?: { windows?: unknown }; getPendingPaneStates?: () => unknown[] }

/** Zotero.Session, or null. */
export function wvZoteroSession(): WvSessionApi | null {
    try {
        const S = (Zotero as unknown as { Session?: WvSessionApi }).Session;
        return S && typeof S === "object" ? S : null;
    }
    catch (e) {
        return null;
    }
}

/** Whether Zotero is done restoring its saved windows: it has the list of those still to
 *  restore (Zotero 11) and the list is empty -- a window's state leaves it in the `finally`
 *  of that window's restore (zoteroPane.js). Without the list, or on an error: no. */
export function wvSessionRestoreDone(S: WvSessionApi | null | undefined): boolean {
    try {
        if (!S || typeof S.getPendingPaneStates !== "function") return false;
        const pending = S.getPendingPaneStates();
        return Array.isArray(pending) && pending.length === 0;
    }
    catch (e) {
        return false;
    }
}

/** How many restoreState calls run in each window (tabs.ts, the "trace" layer): the ones
 *  Zotero's list does not name too -- a window reopened, the one-time window transfer. */
const restoring = new WeakMap<object, number>();

/** A restoreState call starts in `win`; every Begin has its End. */
export function wvRestoreBegin(win: unknown): void {
    try { if (win && typeof win === "object") restoring.set(win, (restoring.get(win) || 0) + 1); } catch (e) {}
}

/** A restoreState call of `win` ended, or threw. */
export function wvRestoreEnd(win: unknown): void {
    try {
        if (!win || typeof win !== "object") return;
        const n = (restoring.get(win) || 0) - 1;
        if (n > 0) restoring.set(win, n);
        else restoring.delete(win);
    } catch (e) {}
}

/** Whether a restoreState call runs in `win`: each saved tab goes to its saved number, so
 *  a tab put in meanwhile shifts the ones after it. */
export function wvRestoreRunning(win: unknown): boolean {
    try { return !!win && typeof win === "object" && restoring.has(win); }
    catch (e) { return false; }
}

/** Whether `win` has Weavero's restoreState hook for every one of its tab types. */
export function wvTabSessionHooksAre(win: unknown): boolean {
    const hooks = restoreHooksOf(win);
    return !!hooks && WV_ONLY_TAB_TYPES.every((t) => { const h = hooks[t]; return !!h && HOOK_MARK in h; });
}
