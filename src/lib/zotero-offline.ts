// Zotero set offline (File, Work Offline): it sends nothing, and neither a paper nor a service is at fault.

/** Zotero's own words for it (http.js BrowserOfflineException, standalone.js), in the user's language; "" when it is not offline. */
export function wvOfflineWords(): string {
    return Services.io.offline ? String(Zotero.getString("general.browserIsOffline", Zotero.appName)) : "";
}
