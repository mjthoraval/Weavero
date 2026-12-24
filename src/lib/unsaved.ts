// A change the user made that did not reach its file: one way to know it and one
// wording, for every store of Weavero's data (review r3 of 2026-12-23, finding 3: a mark
// said "Marked" with nothing on disk). wvStoreWrite never rejects and logs a failure
// only, so a caller that tells the user "done" writes through wvStoreSave and shows
// wvUnsavedText when it answers something.
//
// Used by modules/nondup.ts, modules/search-folders.ts and modules/people.ts (a merge, a
// removal). Guards: test/nondup.spec.js, test/store-edits-not-lost.spec.js,
// test/people-recdata.spec.js. wvUnsavedNotice: a store whose edits are many and
// small says it once a session instead (modules/plain-addrs.ts, bookmarks.ts for the
// bookmarks, the outlines and the annotations' order; guards
// test/note-plain-address-guard.spec.js, test/store-edits-not-lost.spec.js), and
// modules/sessions.ts before it closes tabs. A failed WRITE is said that way too, until one
// succeeds, which saves every change before it: wvUnsavedAfter for the bookmarks, the
// outlines, the saved windows, the annotations' order, the tab sessions and the addresses
// kept as plain text (guards test/session-switch-overlap.spec.js too), wvUnsavedOver for modules/ref-choices.ts (guard
// test/ref-choices.spec.js). wvUnsavedRefused: modules/tabs.ts, a window that stays open
// because its record was not written (guard test/window-save-close-kept.spec.js).

import { wvStoreWrite, WvStoreWriteOutcome } from "./store";
import { wvStr } from "./l10n";
import { wvNoticeClose } from "./notice";
import { wvMainWins } from "./windows";

/** Why a change is not on disk: "" it is; "read", the file could not be read at start,
 *  so it is kept as it is and never written over this session; "write", the write failed
 *  and the change stays in memory; "undone", the write failed and the caller put it back. */
export type WvUnsaved = "" | "read" | "write" | "undone";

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
    return wvStr(why === "read" ? "weavero-unsaved-read" : why === "undone" ? "weavero-unsaved-undone" : "weavero-unsaved-write", null, null);
}

interface UnsavedHost {
    _wvDestroyed?: boolean;
    _wvUnsavedTold?: Set<string> | null;
    _wvToast?(title: string, messages: string[], opts: { id: string; win?: unknown }): unknown;
}

/** Say, once a session for `store` (a short name, also the toast's id), what the string
 *  `l10nID` says; the toast stays until clicked. True when it is shown now.
 *  `titleID`: its title, for a sentence that does not name the store. */
export function wvUnsavedNotice(plugin: unknown, store: string, l10nID: string, titleID = ""): boolean {
    const p = plugin as UnsavedHost;
    const told = p._wvUnsavedTold || (p._wvUnsavedTold = new Set());
    if (told.has(store) || p._wvDestroyed || typeof p._wvToast !== "function") return false;
    if (!p._wvToast(titleID ? wvStr(titleID) : "", [wvStr(l10nID)], { id: "wv-" + store + "-unsaved-toast" })) return false;
    told.add(store);
    return true;
}

/** A command given up because its record is not on disk (`why`): said each time, for a command
 *  that does nothing must answer, and in `win`, the window it was asked in. */
export function wvUnsavedRefused(plugin: unknown, store: string, titleID: string, why: WvUnsaved, win: unknown): void {
    const p = plugin as UnsavedHost;
    if (!why || p._wvDestroyed || typeof p._wvToast !== "function") return;
    p._wvToast(wvStr(titleID), [wvUnsavedText(why)], { id: "wv-" + store + "-unsaved-toast", win });
}

/** `store` is on disk again, with every change before: its notice is closed, and a later
 *  failure is said anew. */
export function wvUnsavedOver(plugin: unknown, store: string): void {
    const told = (plugin as UnsavedHost)._wvUnsavedTold;
    if (!told || !told.delete(store)) return;
    for (const win of wvMainWins()) {
        const box = win.document.getElementById("wv-" + store + "-unsaved-toast");
        if (box) wvNoticeClose(box);
    }
}

/** What became of `write`, a write of `store`: a failure is said once, until a write succeeds.
 *  `silent`: not the user's own change, nothing to say. Resolves after it; never rejects. */
export async function wvUnsavedAfter(plugin: unknown, store: string, titleID: string, silent: boolean, write: Promise<WvStoreWriteOutcome>): Promise<void> {
    if ((await write).ok) wvUnsavedOver(plugin, store);
    else if (!silent) wvUnsavedNotice(plugin, store, "weavero-unsaved-write", titleID);
}
