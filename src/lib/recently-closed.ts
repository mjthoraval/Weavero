// Recently Closed: the pure parts of the list (no Zotero). The plan:
// work/browsing-history-plan-2026-12-12.md §3; MJT 2026-12-13 11:49, "C + B",
// his why: follow what Zotero builds now, PR zotero/zotero#5188 (issue #4597).
//
// What PR #5188 fixes, followed here: a list of the last 25 (its
// `Zotero.WindowHistory`, "Keep track of the last 25"); a label cut at 50
// characters + "…" (`onRecentlyClosedPopupShowing`); an entry reopened leaves the
// list. Where Weavero departs: the list is KEPT ON DISK (Zotero's `_closed` and the
// PR's history are in memory: the forum case 135094 loses every window closed
// before a quit), it holds MAIN windows too (Zotero's `addClosedWindow`, which the
// PR predates) and Weavero's groups, and it reads newest first (Firefox's
// Recently Closed menus; the PR's code lists in push order).

/** Zotero's PR #5188: "Keep track of the last 25". Weavero's closed stack too
 *  (tabs.ts _wvClosedPush). */
export const WV_RC_CAP = 25;

/** Zotero's PR #5188 cuts a menu label at 50 characters, then "…". */
export const WV_RC_LABEL_MAX = 50;

export type WvRcKind = "main" | "reader" | "group";

/** One document of a closed window or group, for its rows in List All Tabs. */
export interface WvRcTab {
    itemID: number;
    title: string;
    isNote: boolean;
}

export interface WvRcEntry {
    id: string;
    kind: WvRcKind;
    /** Date.now() at the close. */
    closedAt: number;
    /** The run of Zotero it was closed in (WvRcDoc.run at the time). */
    run: number;
    /** The window's or group's name when known, else "" (the first document's
     *  title stands in: wvRcEntryLabel). */
    name: string;
    tabs: WvRcTab[];
    /** What reopens it: Zotero 11's pane state (`ZoteroPane.getState()`, what
     *  Zotero itself keeps in `_closed`), a Zotero 10 managed window in the saved
     *  windows' shape, or Weavero's closed-stack entry (reader window, group). */
    zState?: unknown;
    saved?: unknown;
    stack?: unknown;
    /** The main window's split views and locked tab (tab-split.ts _wvTabSplitRecords):
     *  no Zotero's state holds them. */
    splits?: unknown[];
}

export interface WvRcDoc {
    version: 1;
    /** This run's number: one more at every start. */
    run: number;
    /** Oldest first, as Zotero's `_closed` and the PR's history. */
    entries: WvRcEntry[];
}

function isObj(x: unknown): x is Record<string, unknown> {
    return !!x && typeof x === "object" && !Array.isArray(x);
}

function normTab(x: unknown): WvRcTab | null {
    if (!isObj(x)) return null;
    const id = Number(x.itemID);
    if (!Number.isFinite(id) || id <= 0) return null;
    return { itemID: id, title: typeof x.title === "string" ? x.title : "", isNote: x.isNote === true };
}

function normEntry(x: unknown): WvRcEntry | null {
    if (!isObj(x)) return null;
    const kind = x.kind;
    if (kind !== "main" && kind !== "reader" && kind !== "group") return null;
    if (typeof x.id !== "string" || !x.id) return null;
    const closedAt = Number(x.closedAt);
    const run = Number(x.run);
    const tabs = Array.isArray(x.tabs) ? x.tabs.map(normTab).filter((t): t is WvRcTab => !!t) : [];
    const e: WvRcEntry = {
        id: x.id,
        kind,
        closedAt: Number.isFinite(closedAt) ? closedAt : 0,
        run: Number.isFinite(run) ? run : 0,
        name: typeof x.name === "string" ? x.name : "",
        tabs,
    };
    if (x.zState !== undefined) e.zState = x.zState;
    if (x.saved !== undefined) e.saved = x.saved;
    if (x.stack !== undefined) e.stack = x.stack;
    if (Array.isArray(x.splits) && x.splits.length) e.splits = x.splits;
    // Nothing to reopen it with: dropped.
    if (e.zState === undefined && e.saved === undefined && e.stack === undefined) return null;
    return e;
}

/** A newer Weavero's document: this one drops what it does not know in it, so it is never written over (as
 *  relations.json, rel-store.ts). */
export function wvRcNewer(doc: unknown): boolean {
    return isObj(doc) && typeof doc.version === "number" && doc.version > 1;
}

/** The store's document, whatever was read (missing, an older shape, damaged
 *  entries dropped one by one), capped. */
export function wvRcNormalize(doc: unknown): WvRcDoc {
    const out: WvRcDoc = { version: 1, run: 0, entries: [] };
    if (!isObj(doc)) return out;
    const run = Number(doc.run);
    out.run = Number.isFinite(run) && run > 0 ? Math.floor(run) : 0;
    const raw = Array.isArray(doc.entries) ? doc.entries : [];
    const seen = new Set<string>();
    for (const r of raw) {
        const e = normEntry(r);
        if (!e || seen.has(e.id)) continue;
        seen.add(e.id);
        out.entries.push(e);
    }
    out.entries.sort((a, b) => a.closedAt - b.closedAt);
    if (out.entries.length > WV_RC_CAP) out.entries = out.entries.slice(-WV_RC_CAP);
    return out;
}

/** A new run starts (the store was loaded at startup). */
export function wvRcStartRun(doc: WvRcDoc): number {
    doc.run = (doc.run > 0 ? doc.run : 0) + 1;
    return doc.run;
}

/** Add `e` as the newest; the oldest go past the cap. Returns the entries
 *  that went. */
export function wvRcAdd(doc: WvRcDoc, e: WvRcEntry): WvRcEntry[] {
    doc.entries = doc.entries.filter((x) => x.id !== e.id);
    doc.entries.push(e);
    const out: WvRcEntry[] = [];
    while (doc.entries.length > WV_RC_CAP) {
        const gone = doc.entries.shift();
        if (gone) out.push(gone);
    }
    return out;
}

/** Take entry `id` out; null when it is not there. */
export function wvRcRemove(doc: WvRcDoc, id: string): WvRcEntry | null {
    const i = doc.entries.findIndex((x) => x.id === id);
    if (i < 0) return null;
    return doc.entries.splice(i, 1)[0] || null;
}

/** Newest first, as Firefox's Recently Closed menus. */
export function wvRcNewestFirst(entries: WvRcEntry[]): WvRcEntry[] {
    return entries.slice().sort((a, b) => b.closedAt - a.closedAt);
}

/** View > Recently Closed Windows lists windows only (Zotero's and Firefox's
 *  word); List All Tabs' section lists groups too. */
export function wvRcIsWindow(e: WvRcEntry): boolean {
    return e.kind === "main" || e.kind === "reader";
}

/** The windows closed in the run before this one (the forum case: closed one by
 *  one before a quit, Zotero restores the last one only), newest first. */
export function wvRcClosedBeforeQuit(doc: WvRcDoc): WvRcEntry[] {
    if (!(doc.run > 1)) return [];
    return wvRcNewestFirst(doc.entries.filter((e) => wvRcIsWindow(e) && e.run === doc.run - 1));
}

/** PR #5188's cut: 50 characters, then "…". Counted in code points, so a
 *  character outside the BMP is never split. */
export function wvRcCut(text: string): string {
    const s = String(text || "").replace(/\s+/g, " ").trim();
    const cps = Array.from(s);
    return cps.length > WV_RC_LABEL_MAX ? cps.slice(0, WV_RC_LABEL_MAX).join("") + "…" : s;
}

/** The entry's label: its name, else its first document's title, else
 *  `fallback` (a library-only window: the caller passes the library's name). */
export function wvRcEntryLabel(e: WvRcEntry, fallback: string): string {
    const first = e.tabs.find((t) => t.title);
    return wvRcCut(e.name || (first ? first.title : "") || fallback);
}

/** When it was closed, in the user's locale: the time for today, the date
 *  otherwise (with the year when it is not this year's). */
export function wvRcWhen(closedAt: number, now: number, locale?: string): string {
    if (!(closedAt > 0)) return "";
    const d = new Date(closedAt), n = new Date(now);
    const sameDay = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    try {
        if (sameDay) return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
        if (d.getFullYear() === n.getFullYear()) return d.toLocaleDateString(locale, { month: "short", day: "numeric" });
        return d.toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
    }
    catch (e) {
        return d.toISOString().slice(0, 16).replace("T", " ");
    }
}

/** A new entry id. */
export function wvRcNewId(now: number, rnd: number): string {
    return "rc-" + now.toString(36) + "-" + Math.floor(Math.abs(rnd) * 1e6).toString(36);
}

/** The documents of a main window's tab list, in the shape Zotero_Tabs.getState()
 *  gives (Zotero 10 and 11: `{ type, title, data: { itemID } }`); the library tabs
 *  are not documents. */
export function wvRcTabsOfPaneTabs(tabs: unknown): WvRcTab[] {
    const out: WvRcTab[] = [];
    if (!Array.isArray(tabs)) return out;
    for (const t of tabs) {
        if (!isObj(t)) continue;
        const type = typeof t.type === "string" ? t.type : "";
        if (type === "library" || type.startsWith("library")) continue;
        const data = isObj(t.data) ? t.data : null;
        const id = data ? Number(data.itemID) : NaN;
        if (!Number.isFinite(id) || id <= 0) continue;
        out.push({ itemID: id, title: typeof t.title === "string" ? t.title : "", isNote: type.startsWith("note") });
    }
    return out;
}

/** A Zotero 11 pane state's tab list (`ZoteroPane.getState()`: `{ tabs: [...] }`). */
export function wvRcTabsOfZState(state: unknown): WvRcTab[] {
    return isObj(state) ? wvRcTabsOfPaneTabs(state.tabs) : [];
}

/** Whether a Zotero 11 pane state has any tab at all (Zotero's own test before
 *  `addClosedWindow`, zoteroPane.js: `state?.tabs.length`). */
export function wvRcZStateHasTabs(state: unknown): boolean {
    return isObj(state) && Array.isArray(state.tabs) && state.tabs.length > 0;
}
