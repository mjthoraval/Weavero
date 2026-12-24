// The patterns of the sync main-thread I/O ratchet (scripts/check-sync-io.mjs, `npm run check:sync-io`).
// Why (z11rel140, 2026-12-22): under Firefox 153 a synchronous read of a local URL (chrome:, resource:,
// jar:, file:) through a sync XHR is many times slower; Zotero moved getContentsFromURL() off it
// (zotero/zotero ae95feae01, 11.0-beta.15) after the reader's Fluent lookups cost ~200 ms per PDF open.
// Each pattern is a call that blocks the main thread on I/O; the count per file may go down, never up.
// Counted on the code only: comments, strings, template text and regex literals are blanked first
// (stripNonCode, shared with the any ratchet). Unit test: test/unit/check-sync-io.unit.ts.
import { stripNonCode } from "./check-any-lib.mjs";

/** rule name -> pattern (global). The async twins (getContentsAsync, getContentsFromURLAsync,
 *  getResourceAsync, IOUtils.*) never match: each name must be followed by "(" directly. */
export const SYNC_IO_RULES = {
    // Zotero.File.getContents(file): reads a file synchronously (nsIFileInputStream).
    "File.getContents": /\bgetContents\s*\(/g,
    // Zotero.File.getContentsFromURL(url): sync XHR before 11.0-beta.15, a sync channel since.
    "getContentsFromURL": /\bgetContentsFromURL\s*\(/g,
    // Zotero.File.getResource(url): a sync read of a resource URL.
    "File.getResource": /\bgetResource\s*\(/g,
    // xhr.open(method, url, false): a synchronous XMLHttpRequest.
    "sync XHR": /\.open\s*\([^;()]*,\s*false\s*\)/g,
    // L10nFileSource.fetchFileSync, Localization(..., true) reads stay out: Fluent is Zotero's.
    // Services.scriptloader.loadSubScript*(url, ...): loads and runs a script synchronously.
    "loadSubScript": /\bloadSubScript(?:WithOptions)?\s*\(/g,
};

/** { rule: count } for one file's text (rules with 0 left out). */
export function countSyncIO(text) {
    const code = stripNonCode(text);
    const out = {};
    for (const [rule, re] of Object.entries(SYNC_IO_RULES)) {
        const n = (code.match(new RegExp(re.source, re.flags)) || []).length;
        if (n) out[rule] = n;
    }
    return out;
}
