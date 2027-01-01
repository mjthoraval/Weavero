// The app links' "do not ask": the schemes whose network.protocol-handler.warn-external.<scheme>
// Weavero itself set to false (modules/url.ts _applyAppLinkConfirmPref), kept in a list so that a
// user's own false is never taken for one of them.

/** The user's profile says "do not ask" (whoever wrote it). */
export function wvAppLinkPromptOff(prefName: string): boolean {
    return Services.prefs.prefHasUserValue(prefName) && Services.prefs.getBoolPref(prefName, true) === false;
}

/** `weavero.appLinkPromptsSkipped`: the schemes whose warn-external pref Weavero set to
 *  false (comma-separated), so that only those are ever cleared. Null: never kept yet.
 *  Emptied to "", never cleared: that tells an empty list from none, and Gecko refuses to
 *  write again, in the same session, a pref read from prefs.js and cleared (backups.ts
 *  wvBkPrefsApply). */
const WV_APPLINK_PROMPTS_PREF = "weavero.appLinkPromptsSkipped";
export function wvAppLinkPromptsGet(): string[] | null {
    const v = Zotero.Prefs.get(WV_APPLINK_PROMPTS_PREF);
    return typeof v === "string" ? v.split(",").filter(Boolean) : null;
}
export function wvAppLinkPromptsSet(names: string[]) {
    try { Zotero.Prefs.set(WV_APPLINK_PROMPTS_PREF, names.join(",")); }
    catch (e) { Zotero.logError(e as Error); }
}

/** One scheme's prompt pref, brought to what Settings ask for; `prompts`, the list above, is changed with it.
 *  `first`: no list yet (the first start with one). Then a false the skip still asks for is taken as an earlier
 *  version's, which cleared its own at every normal stop; any other false is the user's, except on a scheme that
 *  always asks (`alwaysAsks`): cleared that once, asking too often is the safer mistake. */
export function wvAppLinkPromptSync(prompts: string[], first: boolean, name: string, shouldSkip: boolean, alwaysAsks: boolean) {
    const prefName = "network.protocol-handler.warn-external." + name;
    const at = prompts.indexOf(name);
    if (shouldSkip) {
        // False already, and not by Weavero: the user's own choice.
        if (at !== -1 || first || !wvAppLinkPromptOff(prefName)) {
            Services.prefs.setBoolPref(prefName, false);
            if (at === -1) prompts.push(name);
        }
    } else if (at !== -1 || (first && alwaysAsks)) {
        // Only a FALSE: an explicit TRUE is the user's.
        if (wvAppLinkPromptOff(prefName)) Services.prefs.clearUserPref(prefName);
        if (at !== -1) prompts.splice(at, 1);
    }
}

/** Clear the prompt pref of every scheme Weavero set it for, and forget them.
 *  destroy() runs it at every stop; the next start sets them again. */
export function wvAppLinkPromptsRestore() {
    const names = wvAppLinkPromptsGet();
    if (!names || !names.length) return;
    for (const name of names) {
        const prefName = "network.protocol-handler.warn-external." + name;
        if (wvAppLinkPromptOff(prefName)) Services.prefs.clearUserPref(prefName);
    }
    wvAppLinkPromptsSet([]);
}
