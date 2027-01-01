// An annotation that Undo or Redo brings back in the reader has a new key, and the reader tells its own history which
// (annotation-manager.js remapHistory, a Map old -> new): its bookmarks follow (bookmarks.ts _bmAnnMoved). Zotero's own call
// runs first, and nothing of ours reaches it. Put on and taken off with the wrap of _onDelete (reader-panels.ts
// _wvReaderWrapAnnDelete). Guard: test/bookmark-delete-undo.spec.js.

import { wvLivePlugin } from "../lib/live";

/** The reader's annotation manager, as needed here. */
export interface WvRemapper { remapHistory?: (mapping: Iterable<[string, string]>) => unknown }
export interface WvRemapReader { _item?: { libraryID: number } }

export function wvBmRemap(reader: WvRemapReader, am: WvRemapper, on: boolean): void {
    // Zotero's function is its class's: ours, the object's own, goes.
    if (!on) { delete am.remapHistory; return; }
    const orig = am.remapHistory;
    if (typeof orig !== "function") return;
    am.remapHistory = function (this: WvRemapper, mapping: Iterable<[string, string]>) {
        const out = orig.call(this, mapping);
        try {
            const P = wvLivePlugin(), lib = reader._item && reader._item.libraryID;
            // The reader's Map, read past its wrapper.
            if (P && lib) for (const [from, to] of Components.utils.waiveXrays(mapping)) void P._bmAnnMoved(lib, String(from), String(to)).catch((e: unknown) => Zotero.logError(e as Error));
        } catch (e) { Zotero.logError(e as Error); }
        return out;
    };
}
