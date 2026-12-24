// Add to My Library brings the PDF (brief addpdf140; MJT 2026-12-21 ~20:05: "For the Rivera paper, it is
// not able to add the PDF file when I do the Add to My library, but find full text from the item in the
// library can find the pdf file. For the Moita paper, both failed. But going to the page and accepting the
// Cloudflare check was successfull"; 20:12 "Full Text + browser + fold (Recommended)").
//
// The pure part of the three steps add-missing.ts takes after an Add: no Zotero, no DOM.
//   1. the PDF state of one Add's item (looking, attached, none);
//   2. the page the browser opens when Zotero found no PDF: the DOI's, else the item's URL;
//   3. the fold's watch list: after an Add that ended without a PDF, for WV_AP_WATCH_MS, a NEW regular item
//      in the same library with the same DOI (the copy the Zotero Connector saved from the browser) is
//      merged into the first one. Only items Weavero added in this session are watched (in memory).

import { wvPwDoi } from "./people-works";

/** How long an Add that ended without a PDF waits for the browser's copy (brief: "~10 min"). */
export const WV_AP_WATCH_MS = 10 * 60 * 1000;

/** A copy saved this long before the watch began still counts (the Connector may have saved it while
 *  Zotero was still looking): one minute. Older items are the user's own: never touched. */
export const WV_AP_SINCE_SLACK_MS = 60 * 1000;

/** The PDF step's state on one Add's line: "" none shown (no step: a duplicate, a failure, Zotero's
 *  downloadAssociatedFiles off, nothing to look by), "looking", "attached", "none" (Zotero found none). */
export type WvApPdf = "" | "looking" | "attached" | "none";

/** One watched Add: the item Weavero added, its library and DOI, when the watch began and ends. */
export interface WvApWatch {
    itemID: number;
    libraryID: number;
    doi: string;
    since: number;
    until: number;
}

/** A candidate the notifier saw: a regular item, its library, DOI, when it was added (ms; 0 unknown). */
export interface WvApCandidate {
    id: number;
    libraryID: number;
    doi: string;
    addedMs: number;
}

/** A watch entry for `itemID` added now (`now`, ms). Null without a DOI: nothing to match by. */
export function wvApWatchEntry(itemID: number, libraryID: number, doi: string, now: number): WvApWatch | null {
    const d = wvPwDoi(String(doi || ""));
    if (!d || !(itemID > 0) || !(libraryID > 0)) return null;
    return { itemID, libraryID, doi: d, since: now, until: now + WV_AP_WATCH_MS };
}

/** `list` without the entries whose time is over at `now`, nor those for `itemID` when given. */
export function wvApPrune(list: readonly WvApWatch[], now: number, itemID?: number): WvApWatch[] {
    return (list || []).filter((w) => w && now < w.until && (itemID == null || w.itemID !== itemID));
}

/** The watch entry `c` folds into, or null: the same library, the same DOI (normalised), another item,
 *  within the watch's time, and added no earlier than the watch began (less the slack) -- the user's
 *  older items are never merged. The most recent watch wins when two Adds of one DOI are watched. */
export function wvApMatch(list: readonly WvApWatch[], c: WvApCandidate, now: number): WvApWatch | null {
    if (!c || !(c.id > 0)) return null;
    const doi = wvPwDoi(String(c.doi || ""));
    if (!doi) return null;
    let best: WvApWatch | null = null;
    for (const w of list || []) {
        if (!w || w.itemID === c.id || w.libraryID !== c.libraryID || w.doi !== doi) continue;
        if (!(now < w.until)) continue;
        if (c.addedMs > 0 && c.addedMs < w.since - WV_AP_SINCE_SLACK_MS) continue;
        if (!best || w.since > best.since) best = w;
    }
    return best;
}

/** The page "Get the PDF in your browser" opens: https://doi.org/<DOI> (Zotero's own DOI resolver, as
 *  attachments.js getFileResolvers), else the item's URL when it is http(s), else "" (no button). */
export function wvApBrowserUrl(doi: string, url: string): string {
    const d = wvPwDoi(String(doi || ""));
    if (d) return "https://doi.org/" + d.split("/").map((p, i) => (i === 0 ? p : encodeURIComponent(p))).join("/");
    const u = String(url || "").trim();
    return /^https?:\/\/\S+$/i.test(u) ? u : "";
}

/** Zotero's SQL date ("YYYY-MM-DD HH:MM:SS", UTC) in ms; 0 when unreadable. */
export function wvApSqlUtcMs(s: string): number {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(String(s || ""));
    if (!m) return 0;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}
