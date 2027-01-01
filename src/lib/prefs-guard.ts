// Settings a file never brings: the ones a user sets by hand, in Settings. One rule for the
// two ways a settings file comes in -- Backups' Import (modules/backups.ts) and Restore
// Settings from a Saved Copy (modules/prefs-reset.ts): such a key is neither set nor cleared
// by the file, the value here stays, and the dialog names what was left out.
// A backup Weavero made itself (the Restore… list) is this profile's own state and comes
// back whole; one that came in through an Import is held to this rule for good. So does a copy
// of the settings this installation saved itself, known by its hash (modules/prefs-reset.ts
// prOwnCopy): the undo of a reset.
//
// By family, so that a key added later is held before anybody lists it: everything under
// `updates.`, every `enable<Name>Scheme`. test/unit/prefs-guard.unit.ts reads the prefs table
// and fails on a key that looks like one of these and is not held.

export type WvPgGroup = "updates" | "app-links" | "skip-confirm" | "file-links";

/** The groups in the order a dialog names them. */
export const WV_PG_GROUPS: WvPgGroup[] = ["updates", "app-links", "skip-confirm", "file-links"];

const KEYS: Record<string, WvPgGroup> = {
    "enableAppLinks": "app-links",
    "appLinkHandlersSkipped": "app-links",
    "appLinkPromptsSkipped": "app-links",
    "enableAppLinksSkipConfirm": "skip-confirm",
    "appLinksOpened": "skip-confirm",
    "remoteFileLinks": "file-links",
    "remoteFileLinksOpened": "file-links",
    "localFileLinksOpened": "file-links",
};

/** This installation's records among them: held as the others, never named. */
const RECORDS = new Set(["updates.lastCheck", "updates.lastResult", "updates.lastRun", "appLinkHandlersSkipped", "appLinkPromptsSkipped", "appLinksOpened"]);

/** The group of a key (a name under extensions.zotero.weavero.) a file never brings; null for any other. */
export function wvPgGroup(key: string): WvPgGroup | null {
    const k = String(key || "");
    if (Object.prototype.hasOwnProperty.call(KEYS, k)) return KEYS[k];
    if (/^updates(\.|$)/.test(k)) return "updates";
    if (/^enable[A-Za-z0-9]+Scheme$/.test(k)) return "app-links";
    return null;
}

/** A file's prefs in two: what it brings, and what it does not. */
export function wvPgSplit<T>(prefs: Record<string, T> | null | undefined): { take: Record<string, T>; held: Record<string, T> } {
    const take: Record<string, T> = {}, held: Record<string, T> = {};
    for (const [k, v] of Object.entries(prefs || {})) (wvPgGroup(k) ? held : take)[k] = v;
    return { take, held };
}

/** Unset, off and empty are one answer: a file that says "off" where nothing is set asks for nothing. */
const same = (a: unknown, b: unknown) => (a || false) === (b || false);

/** The groups to name: those with a value in `held` that is not the one here (`current`, by key). */
export function wvPgRefused(held: Record<string, unknown> | null | undefined, current: (key: string) => unknown): WvPgGroup[] {
    const hit = new Set<WvPgGroup>();
    for (const [k, v] of Object.entries(held || {})) {
        const g = wvPgGroup(k);
        if (g && !RECORDS.has(k) && !same(v, current(k))) hit.add(g);
    }
    return WV_PG_GROUPS.filter((g) => hit.has(g));
}
