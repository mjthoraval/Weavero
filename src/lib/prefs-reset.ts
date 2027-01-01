// Reset All Settings to Default, and Restore Settings from a Saved Copy: the pure
// part (which prefs a reset clears and which it keeps, the saved copy's name and
// content, what a restore changes). The plugin side is modules/prefs-reset.ts.
// MJT 2026-12-03: "I also want a way to reset all the Weavero settings to default
// manually" -- settings only, his data untouched; a button in Settings, with a
// confirmation; the current values saved to a file first, so the reset can be undone.
//
// WHAT A RESET CLEARS: every user-set pref under extensions.zotero.weavero., the
// ones the prefs table does not declare included (the menus' and toolbars'
// remembered choices: sorts, gear toggles, outline keys), EXCEPT
//   state   -- what Weavero keeps about the user's windows, tabs and panes, and
//              its own bookkeeping, which is data rather than a choice (MJT: "window
//              / tab states" stay): WV_PR_KEEP_STATE below, each named with why;
//   record  -- this installation's records, never a choice: a migration's
//              done-marker, the window-id counter, the Settings pane's folds
//              (lib/backup.ts wvBkPrefExcluded, the keys a backup leaves out too).
// Weavero's data lives in files under <data dir>/weavero/, which a reset never
// touches. Zotero's own prefs (its per-window settings, setForWindow: Weavero
// writes only Zotero's keys that way) are not Weavero's and stay.
//
// THE SAVED COPY: <data dir>/weavero/backups/prefs-before-reset-<YYYYMMDD-HHMMSS>.json
// (prefs-before-restore-... before a restore), in the shape of a backup's
// settings.json (lib/backup.ts WV_BK_SETTINGS_FORMAT) with each pref's type and
// the keys the reset was about to clear:
//   { format: "weavero-settings", schema: 1, kind: "before-reset" | "before-restore",
//     branch: "extensions.zotero.weavero.", savedAt: "<ISO>", weaveroVersion,
//     prefs: { <key>: <value> }, types: { <key>: "bool" | "int" | "string" },
//     reset: [<key>, ...] }
// Every user-set pref of the branch is in `prefs` (kept ones too: a full record), but
// the user's own service keys (lib/backup.ts WV_BK_KEY_PREFS), which no file holds;
// a restore applies only the keys a reset clears. A backup's own settings.json is
// accepted by a restore as well (no `types`: the value's JSON type decides).

import { WV_BK_KEY_PREFS, WV_BK_SETTINGS_FORMAT, WV_BK_SCHEMA, wvBkPrefExcluded, wvBkStable } from "./backup";
import { wvPgGroup } from "./prefs-guard";

export const WV_PR_BRANCH = "extensions.zotero.weavero.";

/** The state a reset keeps, by key (names under the branch), with why. The
 *  UNTABLED table of scripts/check-features.mjs and the comments of
 *  prefs-table.ts name what each one holds. */
export const WV_PR_KEEP_STATE: Record<string, string> = {
    "tabGroups": "the saved tab groups",
    "tabSplits": "the open split views",
    "pinnedTabs": "the pinned tabs",
    "pinnedTabNames": "the pinned tabs that show their name",
    "windowTitles": "the custom window names (legacy store)",
    "windowState": "each window's state on a Zotero with its own windows",
    "advSearchWindowSize": "the Advanced Search window's size",
    "advSearchWindowOuter": "the Advanced Search window's outer size",
    "readerItemPaneWidth": "the reader window item pane's width",
    "readerBmTabs": "the Bookmarks tab's scope per tab",
    "itemTypeFilterMRU": "the item types picked last in the filter popup",
    "filterItemHasOpen": "the Item Has line of the filter popup, open or closed",
    "groupLibrariesCollapsed": "the group libraries' fold in the collections tree",
    "paneLock.heights": "the locked item-pane sections' heights",
    "people.pane": "the Researchers tab's pane widths and folds",
    "people.sideW": "the Researchers tab's left pane width",
    "people.columns": "the Researchers table's columns (widths, order, sort)",
    "people.pubsWindow": "the Publications window's size and place",
    "people.mapWindow": "the window's size and place of a researcher's Connections",
    "people.noteWindow": "a researcher's note window's size and place",
    "appLinkHandlersSkipped": "the app-link handlers Weavero changed, so only those are given back",
    "appLinkPromptsSkipped": "the app-link prompts Weavero turned off, so only those are given back",
    "defaultChildLegacyChoice": "the answer to the PikaPei import question",
    // lib/settings-g5.ts WV_G5_MARK_PREF: never changed by a reset or a restore; a restore
    // reads it in the copy to know whether the migration runs on the copy's settings.
    "settingsG5": "the mark of settings in the G5 shape (the migration ran on them)",
    "settingsG5Own": "the mark that the notes and Added By switches answer for themselves (lib/settings-g5.ts)",
    "settingsG5SectionsOff": "the sections that migration found off (a record)",
};

export type WvPrKeep = "state" | "record";
export type WvPrType = "bool" | "int" | "string";

/** Why a reset keeps `key`: "state", "record", or null (a setting: it is reset). */
export function wvPrKeep(key: string): WvPrKeep | null {
    const k = String(key || "");
    // First: the two app-link lists are state here, though a backup leaves them out as it does the records.
    if (Object.prototype.hasOwnProperty.call(WV_PR_KEEP_STATE, k)) return "state";
    return wvBkPrefExcluded(k) ? "record" : null;
}

/** What a reset does with the user-set keys `userKeys`: sorted, each in one list. */
export function wvPrPlan(userKeys: string[]): { reset: string[]; state: string[]; record: string[] } {
    const out = { reset: [] as string[], state: [] as string[], record: [] as string[] };
    for (const k of [...new Set((userKeys || []).map(String))].sort()) {
        const why = wvPrKeep(k);
        if (why === "state") out.state.push(k);
        else if (why === "record") out.record.push(k);
        else out.reset.push(k);
    }
    return out;
}

/** A pref value's type, as Gecko stores it; null for anything else. */
export function wvPrTypeOf(v: unknown): WvPrType | null {
    if (typeof v === "boolean") return "bool";
    if (typeof v === "number" && Number.isInteger(v) && v >= -2147483648 && v <= 2147483647) return "int";
    if (typeof v === "string") return "string";
    return null;
}

/** A pref name Weavero writes: the branch's own characters, bounded. */
export function wvPrValidKey(key: unknown): boolean {
    return typeof key === "string" && key.length > 0 && key.length <= 200 && /^[A-Za-z0-9_.-]+$/.test(key);
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** A caught error's text, for a log line or a status line. */
export function wvPrErrText(e: unknown): string {
    const m = e && typeof e === "object" ? (e as { message?: unknown }).message : e;
    if (typeof m === "string") return m;
    if (typeof m === "number" || typeof m === "boolean") return String(m);
    return JSON.stringify(m) || "";
}

/** The saved copy's file name, local time: `prefs-before-reset-20261203-101500.json`;
 *  `n` > 1 for a second copy within the same second. */
export function wvPrFileName(kind: "reset" | "restore" | "g5-settings", d: Date, n?: number): string {
    const stamp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
    return "prefs-before-" + kind + "-" + stamp + (n && n > 1 ? "-" + n : "") + ".json";
}

export interface WvPrDoc {
    format: string;
    schema: number;
    kind: string;
    branch: string;
    savedAt: string;
    weaveroVersion: string;
    prefs: Record<string, boolean | number | string>;
    types: Record<string, WvPrType>;
    reset: string[];
}

/** The saved copy of `prefs` (the user-set values, by key), without the user's keys for online services. */
export function wvPrDoc(prefs: Record<string, unknown>, meta: { kind: "before-reset" | "before-restore" | "before-g5-settings"; at: Date; version: string; reset?: string[] }): WvPrDoc {
    const out: WvPrDoc = {
        format: WV_BK_SETTINGS_FORMAT,
        schema: WV_BK_SCHEMA,
        kind: meta.kind,
        branch: WV_PR_BRANCH,
        savedAt: meta.at.toISOString(),
        weaveroVersion: String(meta.version || ""),
        prefs: {},
        types: {},
        reset: (meta.reset || []).slice().sort(),
    };
    for (const k of Object.keys(prefs || {}).sort()) {
        const v = prefs[k];
        const t = wvPrTypeOf(v);
        if (!t || !wvPrValidKey(k) || WV_BK_KEY_PREFS.includes(k)) continue;
        out.prefs[k] = v as boolean | number | string;
        out.types[k] = t;
    }
    return out;
}

/** Whether `a` and `b` hold the same prefs (the read-back check of a saved copy). */
export function wvPrSamePrefs(a: unknown, b: unknown): boolean {
    return wvBkStable(a || {}) === wvBkStable(b || {});
}

export type WvPrParsed =
    | { ok: true; prefs: Record<string, boolean | number | string>; savedAt: number | null; kind: string }
    | { ok: false; problem: "not-settings" | "newer" | "damaged" };

/** A saved copy read back (a parsed JSON document): its prefs, checked -- a key
 *  of another shape, or a value whose type is not the one recorded, makes the
 *  file damaged (nothing of it is applied). A backup's settings.json passes too. */
export function wvPrParse(doc: unknown): WvPrParsed {
    const d = doc as Partial<WvPrDoc> | null;
    if (!d || typeof d !== "object" || Array.isArray(d) || d.format !== WV_BK_SETTINGS_FORMAT) return { ok: false, problem: "not-settings" };
    if (typeof d.schema === "number" && d.schema > WV_BK_SCHEMA) return { ok: false, problem: "newer" };
    if (d.branch != null && d.branch !== WV_PR_BRANCH) return { ok: false, problem: "not-settings" };
    const p = d.prefs;
    if (!p || typeof p !== "object" || Array.isArray(p)) return { ok: false, problem: "damaged" };
    const types = d.types && typeof d.types === "object" && !Array.isArray(d.types) ? d.types : null;
    const prefs: Record<string, boolean | number | string> = {};
    for (const k of Object.keys(p)) {
        const v = (p as Record<string, unknown>)[k];
        const t = wvPrTypeOf(v);
        if (!wvPrValidKey(k) || !t) return { ok: false, problem: "damaged" };
        if (types && types[k] != null && types[k] !== t) return { ok: false, problem: "damaged" };
        prefs[k] = v as boolean | number | string;
    }
    const at = typeof d.savedAt === "string" ? Date.parse(d.savedAt) : NaN;
    return { ok: true, prefs, savedAt: Number.isFinite(at) ? at : null, kind: String(d.kind || "") };
}

/** What restoring `saved` changes, given the user-set prefs `current`: the
 *  settings to set (absent now, or another value) and the user-set settings to
 *  clear (the copy has them at their default). Kept keys (wvPrKeep) and the
 *  ones a file never brings (lib/prefs-guard.ts) are never touched, in either
 *  direction -- but for `own`, a copy this installation saved itself: it brings
 *  those too, or a reset could not be undone. */
export function wvPrRestorePlan(saved: Record<string, unknown>, current: Record<string, unknown>, own?: boolean): { set: Record<string, boolean | number | string>; clear: string[] } {
    const set: Record<string, boolean | number | string> = {};
    const clear: string[] = [];
    const has = (o: Record<string, unknown>, k: string) => Object.prototype.hasOwnProperty.call(o, k);
    const s = saved || {}, c = current || {};
    const held = (k: string) => !own && !!wvPgGroup(k);
    for (const k of Object.keys(s).sort()) {
        if (wvPrKeep(k) || held(k) || !wvPrValidKey(k) || !wvPrTypeOf(s[k])) continue;
        if (has(c, k) && c[k] === s[k]) continue;
        set[k] = s[k] as boolean | number | string;
    }
    for (const k of Object.keys(c).sort()) {
        if (wvPrKeep(k) || held(k) || has(s, k)) continue;
        clear.push(k);
    }
    return { set, clear };
}
