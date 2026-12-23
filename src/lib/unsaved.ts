// A change the user made that did not reach its file: one way to know it and one
// wording, for every store of Weavero's data (review r3 of 2026-12-23, finding 3: a mark
// said "Marked" with nothing on disk). wvStoreWrite never rejects and logs a failure
// only, so a caller that tells the user "done" writes through wvStoreSave and shows
// wvUnsavedText when it answers something.
//
// Used by modules/nondup.ts. Guard: test/nondup.spec.js.

import { wvStoreWrite } from "./store";
import { wvStr } from "./l10n";

/** Why a change is not on disk: "" it is; "read", the file could not be read at start,
 *  so it is kept as it is and never written over this session; "write", the write failed. */
export type WvUnsaved = "" | "read" | "write";

/** Write `doc` to `path`, unless the store is read-only this session; what became of it. */
export async function wvStoreSave(path: string, doc: unknown, readOnly: boolean): Promise<WvUnsaved> {
    if (readOnly) {
        Zotero.debug("[Weavero] store not written, its file could not be read at start: " + path);
        return "read";
    }
    return (await wvStoreWrite(path, doc, { report: true })).ok ? "" : "write";
}

/** What to tell the user, "" for a change that is saved. The store is named by the
 *  notice's title or by the place that shows it, not here. */
export function wvUnsavedText(why: WvUnsaved): string {
    if (!why) return "";
    return wvStr(why === "read" ? "weavero-unsaved-read" : "weavero-unsaved-write", null, null);
}
