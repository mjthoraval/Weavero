// The tab sessions' menus and moves, the parts that need no Zotero (plan
// work/move-tab-to-session-plan-2026-12-06.md, MJT 2026-12-06):
//  - the session list every session menu shows (Move Tab > Move to Session,
//    Move Window to, and the session-bookmark plan's picker): the List All Tabs
//    sort, the current session and the auto slot left out or placed by option,
//    so every list reads in the same order (MJT Q3 "All lists follow your sort");
//  - which tabs of a selection may leave for another session;
//  - the records a moved tab leaves in its target session, and the undo of that
//    append when the write is refused.
// Guard: test/unit/session-move.unit.ts; the menus and the move itself:
// test/move-tab-to-session.spec.js.

/** The reserved id of the "Last workspace (auto)" slot (sessions.ts). */
export const WV_SESSION_AUTO_ID = "__wv_autosave__";

export interface WvSessionEntry { id: string; name?: unknown }

/** Where the current session and the auto slot go in a session list: left out
 *  (the Move menus: a tab or window is already in the current session; the
 *  automatic one was written over by the next switch until 2026-12-26), or the
 *  current one first and the auto slot last, both outside the sort (List All
 *  Tabs, the session-bookmark picker). */
export interface WvSessionTargetOptions {
    current?: "omit" | "first";
    auto?: "omit" | "last";
}

/** The sessions a session menu lists, in the order `sortFn` gives (it gets a
 *  copy of the list without the current session and the auto slot). Malformed
 *  entries are dropped; the input is never changed. */
export function wvSessionTargets<T extends WvSessionEntry>(sessions: readonly T[] | null | undefined, activeId: string | null | undefined,
    sortFn: (list: T[]) => T[], opts?: WvSessionTargetOptions): T[] {
    const list = (Array.isArray(sessions) ? sessions : []).filter((s: T) => !!s && typeof s === "object" && typeof s.id === "string");
    const active = (typeof activeId === "string" && activeId) ? activeId : null;
    const rest = list.filter((s: T) => s.id !== WV_SESSION_AUTO_ID && s.id !== active);
    const sorted = sortFn(rest.slice());
    const out = (Array.isArray(sorted) ? sorted : rest).slice();
    if (opts && opts.auto === "last") {
        const auto = list.find((s: T) => s.id === WV_SESSION_AUTO_ID);
        if (auto && auto.id !== active) out.push(auto);
    }
    if (opts && opts.current === "first" && active) {
        const cur = list.find((s: T) => s.id === active);
        if (cur) out.unshift(cur);
    }
    return out;
}

/** The sessions a Move menu offers: the other named sessions, in the List All
 *  Tabs sort (`sortFn`), without the current one and the auto slot. */
export function wvSessionMoveTargets<T extends WvSessionEntry>(sessions: readonly T[] | null | undefined, activeId: string | null | undefined,
    sortFn: (list: T[]) => T[]): T[] {
    return wvSessionTargets(sessions, activeId, sortFn, { current: "omit", auto: "omit" });
}

/** What the movable filter reads of a tab; `pinned` is RESOLVED by the caller
 *  (on Zotero 9/10 Weavero's pins are a global list, `_wvTabIsPinned`). */
export interface WvMoveTabInfo { id: string; type?: unknown; pinned?: boolean; movable?: boolean }

/** A session records documents only: reader and note tabs (unloaded ones too). */
const WV_SESSION_DOC_TYPES = ["reader", "note"];

/** The ids of `tabs` that may leave for another session, in tab-bar order,
 *  restricted to `ids` when given: reader and note tabs that are neither pinned
 *  (a pinned tab never leaves its window, zotero b08cc35a50, as every Weavero
 *  move target) nor unmovable. Library tabs and the People tab stay: a session
 *  holds neither as a tab record. */
export function wvSessionMovableIds(tabs: readonly WvMoveTabInfo[] | null | undefined, ids?: readonly string[] | null): string[] {
    const want = ids ? new Set(ids.map((x) => String(x))) : null;
    const out: string[] = [];
    for (const t of (Array.isArray(tabs) ? tabs : [])) {
        if (!t || typeof t.id !== "string") continue;
        if (want && !want.has(t.id)) continue;
        const ct = typeof t.type === "string" ? t.type.split("-")[0] : "";
        if (!WV_SESSION_DOC_TYPES.includes(ct)) continue;
        if (t.pinned === true || t.movable === false) continue;
        out.push(t.id);
    }
    return out;
}

/** A session's tab record (sessions.ts `_wvTabSessionMakeRecord`). */
export interface WvSessionTabRecord {
    type: string;
    libraryID: number | string;
    itemKey: string;
    title?: string;
    location?: unknown;
    selected?: boolean;
    pinned?: boolean;
    groupId?: string;
    [k: string]: unknown;
}

export interface WvSessionWindowRecord { kind?: string; tabs?: WvSessionTabRecord[]; [k: string]: unknown }

export interface WvSessionRecord { windows?: WvSessionWindowRecord[]; [k: string]: unknown }

export interface WvSessionAppendResult {
    /** The records now in the target (copies), in order. */
    added: WvSessionTabRecord[];
    /** The input records left out: a document the session already holds. */
    skipped: WvSessionTabRecord[];
    /** The window that took them. */
    window: WvSessionWindowRecord | null;
    /** That window was made for them (the session had no first window). */
    createdWindow: boolean;
    /** What sat at `windows[0]` before a window was made in its place. */
    replaced?: unknown;
}

function wvSessionRecKey(r: WvSessionTabRecord | null | undefined): string | null {
    return (r && r.itemKey != null) ? String(r.libraryID) + ":" + String(r.itemKey) : null;
}

/** Append copies of `recs` to the session's FIRST window as its last tabs:
 *  unselected (the target keeps its own selection), out of any tab group (a
 *  group id names a group of the session the tab leaves, never one of the
 *  target's: the Firefox model of every cross-window move), unpinned (pinned tabs
 *  do not move). A session with no first window gets a main window. `dedupe`
 *  (default on, MJT Q1 "No second copy"): a document the session already holds,
 *  in any window, or twice in `recs`, is not added again. */
export function wvSessionAppendRecords(sess: WvSessionRecord, recs: readonly WvSessionTabRecord[] | null | undefined,
    opts?: { dedupe?: boolean }): WvSessionAppendResult {
    const dedupe = !opts || opts.dedupe !== false;
    const res: WvSessionAppendResult = { added: [], skipped: [], window: null, createdWindow: false };
    if (!Array.isArray(sess.windows)) sess.windows = [];
    let win = sess.windows[0];
    if (!win || typeof win !== "object") {
        if (sess.windows.length) res.replaced = sess.windows[0];
        win = { kind: "main", tabs: [] };
        sess.windows.splice(0, sess.windows.length ? 1 : 0, win);
        res.createdWindow = true;
    }
    if (!Array.isArray(win.tabs)) win.tabs = [];
    res.window = win;
    const have = new Set<string>();
    if (dedupe) {
        for (const w of sess.windows) {
            for (const t of ((w && Array.isArray(w.tabs)) ? w.tabs : [])) {
                const k = wvSessionRecKey(t);
                if (k) have.add(k);
            }
        }
    }
    for (const r of (Array.isArray(recs) ? recs : [])) {
        if (!r || typeof r !== "object") continue;
        const k = wvSessionRecKey(r);
        if (dedupe && k && have.has(k)) { res.skipped.push(r); continue; }
        const c = JSON.parse(JSON.stringify(r)) as WvSessionTabRecord;
        delete c.groupId;
        delete c.pinned;
        c.selected = false;
        win.tabs.push(c);
        res.added.push(c);
        if (k) have.add(k);
    }
    return res;
}

/** Take back what `wvSessionAppendRecords` added (by identity: a record of the
 *  same document written there meanwhile stays), and the window it made. Used
 *  when the store refuses the write: left in memory, the records would reach
 *  the file with the next tracking flush while the tabs are still open here --
 *  the document in two sessions. */
export function wvSessionUndoAppend(sess: WvSessionRecord, res: WvSessionAppendResult): void {
    const w = res && res.window;
    if (!w) return;
    if (Array.isArray(w.tabs)) {
        const gone = new Set<WvSessionTabRecord>(res.added);
        for (let i = w.tabs.length - 1; i >= 0; i--) {
            if (gone.has(w.tabs[i])) w.tabs.splice(i, 1);
        }
    }
    if (res.createdWindow && Array.isArray(sess.windows) && !(w.tabs && w.tabs.length)) {
        const i = sess.windows.indexOf(w);
        if (i >= 0) {
            if (res.replaced !== undefined) sess.windows[i] = res.replaced as WvSessionWindowRecord;
            else sess.windows.splice(i, 1);
        }
    }
}
