// What our filter takes out of Zotero's reader leaves the reader's selection too.
//
// Zotero's `unsetAnnotations` is made for what was deleted, and keeps it selected. A press in the filter moves the focus, and Zotero then
// deselects everything; where none does (an annotation dropped on a crossed-out color, the filter run again after a change made elsewhere),
// Delete then erased the annotation nobody saw, for good on Zotero 10 (2027-01-01).
//
// Guard: test/hidden-unselect.spec.js, test/unit/hidden-unselect.unit.ts.

import { wvCloneFor } from "./xray";

interface Reader {
    _iframeWindow?: unknown;
    _internalReader?: { _state?: { selectedAnnotationIDs?: string[] }; _updateState?(state: unknown): void };
}

/** Right after the annotations `keys` were taken out: those still in sight stay selected. Never throws: the hiding itself is done. */
export function wvHiddenUnselect(reader: unknown, keys: string[]): void {
    try {
        const r = reader as Reader | null | undefined, ir = r?._internalReader, ids = Array.from(ir?._state?.selectedAnnotationIDs || []);
        const kept = ids.filter((id) => !keys.includes(id));
        if (kept.length !== ids.length) ir!._updateState!(wvCloneFor({ selectedAnnotationIDs: kept }, r?._iframeWindow));
    }
    catch (e) { Zotero.logError(e as Error); }
}
