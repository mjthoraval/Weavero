// What a change of session keeps, the parts that need no Zotero (independent review, 2026-12-26):
// with no session current, what is open becomes a session of its own, unless a session already has
// those same windows and tab groups; an existing session is never written over.
// Ways to "none current": first use, a backup put back, a switch that failed or was cut short, the
// current session deleted. Until then what was open went over the automatic session, which can hold
// the user's main work, and saved tab groups with no document open went nowhere: they were erased.
// Guards: test/unit/session-keep.unit.ts, test/session-none-current.spec.js.
import { WV_SESSION_AUTO_ID, type WvSessionTabRecord, type WvSessionWindowRecord } from "./session-move";

export interface WvKeepGroup { id?: unknown; members?: ReadonlyArray<{ libraryID: number | string; itemKey: string } | null>; [k: string]: unknown }
/** A session as the store holds it (`tabs`: the flat shape of the first versions). */
export interface WvKeepSession { id?: unknown; windows?: WvSessionWindowRecord[]; tabs?: WvSessionTabRecord[]; tabGroups?: WvKeepGroup[] }

const windowsOf = (s: WvKeepSession): WvSessionWindowRecord[] => (Array.isArray(s.windows) ? s.windows : [{ kind: "main", tabs: s.tabs || [] }]).filter(Boolean);
const membersOf = (g: WvKeepGroup): string[] => (g.members || []).flatMap((m) => (m ? [String(m.libraryID) + "/" + m.itemKey] : []));

/** Whether every one of the tab groups `live` is in a session, with at least the documents it has. */
export function wvKeepGroupsKnown(live: readonly WvKeepGroup[], sessions: readonly WvKeepSession[]): boolean {
    const stored = sessions.flatMap((s) => (s && Array.isArray(s.tabGroups) ? s.tabGroups : [])).filter(Boolean);
    return live.every((g) => !g || stored.some((x) => {
        if (x.id !== g.id) return false;
        const has = new Set(membersOf(x));
        return membersOf(g).every((k) => has.has(k));
    }));
}

/** What a user sets on a window and the next session takes off it: hidden collections, the
 *  collections filter, the window's name. Which folders are open, or a pane's height, is not work to keep. */
const SET_ON_WINDOW = ["hiddenColl", "collFunnel", "title"];

type Rec = { [k: string]: unknown };
const listOf = (v: unknown): Rec[] => (Array.isArray(v) ? v : []);
/** One text for the same fields, whatever their order in the record. */
const textOf = (o: Rec): string => JSON.stringify(Object.keys(o).sort().filter((k) => o[k] != null).map((k) => [k, o[k]]));

/** A library tab as a user made it (Zotero 11): the collections it shows, its pin, its own Show Tab Name
 *  choice, whatever else is on it. Not its title, icon, place, or the row with the focus: they change by
 *  themselves, and each change would make one session more. */
function libraryTabText(t: Rec | null): string {
    const { icon: _icon, state, ...data } = ((t && t.data) || {}) as Rec & { state?: Rec | null };
    return textOf({ ...data, "": (state && state.collections) || null, pinned: !!(t && t.pinned) });
}
/** A split view, or the locked tab (`dock`): which tabs, on which side. Not a width, nor a pane's state. */
const splitText = (r: Rec | null): string => { const { dock, l, r: right, side, k, lk, rk, pin, follow } = r || {}; return textOf({ dock, l, r: right, side, k, lk, rk, pin, follow }); };

/** How a window's tabs are set out beside its documents: its library tabs, listed only when there are
 *  several or one has something of its own, and its split views. With no session current, neither was
 *  looked at: several library tabs and no document were closed with no record, and a session with the
 *  same documents side by side otherwise passed for the same (rolling review, 2026-12-27). */
const setOut = (w: WvSessionWindowRecord): string[] => [
    ...listOf(w.libraryTabs).map((t) => "library " + libraryTabText(t)),
    ...listOf(w.splits).map((r) => "split " + splitText(r)).sort()];

/** Nothing a change of session would lose: no document, no tab group, nothing set on a window, one
 *  plain library tab, no split view, no further window. */
export function wvKeepNothing(windows: readonly WvSessionWindowRecord[], groups: readonly WvKeepGroup[]): boolean {
    return !groups.length && windows.length < 2 && !windows.some((w) => (w.tabs || []).length || SET_ON_WINDOW.some((k) => w[k]) || setOut(w).length);
}

/** What makes two workspaces the same: each window's documents in their order, with their pins and
 *  groups, its library tabs and split views, what is set on it, and the tab groups. Not the tab selected, a place or a size. */
function wvKeepShape(windows: readonly WvSessionWindowRecord[], groups: readonly WvKeepGroup[]): string {
    const wins = windows.map((w) => [w.kind || "main", ...SET_ON_WINDOW.map((k) => w[k] || null),
        ...(w.tabs || []).map((t) => [String(t.libraryID), t.itemKey, !!t.pinned, t.groupId || ""]), ...setOut(w)]);
    // One window with nothing on it is no part of it: before Zotero 11's further windows, only the first
    // main one was recorded so, and only when it was the first.
    const full = wins.filter((w) => w.slice(1).some(Boolean)).map((w) => JSON.stringify(w)).sort();
    return JSON.stringify([full, Math.max(0, wins.length - full.length - 1), groups.map((g) => JSON.stringify([g.id, g.name, g.color, !!g.saved, membersOf(g)])).sort()]);
}

/** What is open as 1.3 recorded it: no place among the copies of a document (a locked library tab always had its), and a document once in an open group,
 *  whose copies are tabs of a window. The members of a closed one are all that says how many it has: they stay. */
const asBefore = (windows: readonly WvSessionWindowRecord[], groups: readonly WvKeepGroup[]): string => wvKeepShape(
    windows.map((w) => ({ ...w, splits: listOf(w.splits).map(({ lk: _lk, rk: _rk, k, ...r }) => (r.l === "lib" ? { ...r, k } : r)) })),
    groups.map((g) => (g.saved ? g : { ...g, members: (g.members || []).filter((m, i, all) => m && all.findIndex((x) => x && x.libraryID === m.libraryID && x.itemKey === m.itemKey) === i) })));

/** The session that already has these windows and groups. */
export function wvKeepSame<T extends WvKeepSession>(windows: readonly WvSessionWindowRecord[], groups: readonly WvKeepGroup[], sessions: readonly T[]): T | null {
    const want = [wvKeepShape(windows, groups), asBefore(windows, groups)];
    return sessions.find((s) => !!s && want.includes(wvKeepShape(windowsOf(s), Array.isArray(s.tabGroups) ? s.tabGroups : []))) || null;
}

/** The id for what is open: the automatic session's while there is none, else a new one. */
export function wvKeepId(sessions: ReadonlyArray<{ id?: unknown }>, fresh: () => string): string {
    return sessions.some((s) => !!s && s.id === WV_SESSION_AUTO_ID) ? fresh() : WV_SESSION_AUTO_ID;
}
