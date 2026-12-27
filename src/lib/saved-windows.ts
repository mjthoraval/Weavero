// The saved windows (Save and Close Window, weavero/saved-windows.json), the parts that need no Zotero.
// Guards: test/unit/saved-windows.unit.ts, test/saved-window-sessions.spec.js.

/** The session whose box in List All Tabs shows a saved window: the one it was saved in (`own`) while
 *  that one is in the list, else the current one's (`current`, null when there is none). By the exact id
 *  alone, a window whose session was deleted, or never was one, was shown nowhere, with no way to open it
 *  (independent review, 2026-12-26). Drawing only: the record keeps its session. `listed`: the sessions the
 *  list has a box for, none when sessions are turned off. */
export function wvSavedWindowShownIn(own: string | null | undefined, current: string | null | undefined, listed: readonly string[]): string | null {
    return own && own !== current && listed.includes(own) ? own : current || null;
}
