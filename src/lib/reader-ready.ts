// Told when a reader's document can be asked its page.
//
// A tab's item pane is drawn while its PDF is still being opened: no view yet, or one without its pages. What was drawn then has to hear of
// it, for no scroll comes until the user makes one.
//
// Guard: test/unit/reader-ready.unit.ts; test/connections-section.spec.js "beside a PDF".

interface Opening { _initPromise?: Promise<unknown>; _internalReader?: { _primaryView?: { initializedPromise?: Promise<unknown> } | null } | null }

const asked = new WeakSet<object>();

/** `go`, once for `reader`, when its first view is ready; never for one closed before that. */
export function wvWhenReaderReady(reader: object, go: () => void): void {
    if (asked.has(reader)) return;
    asked.add(reader);
    const r = reader as Opening;
    Promise.resolve(r._initPromise).then(() => r._internalReader?._primaryView?.initializedPromise)   // the view is made in the same step (reader.js _open)
        .then(go, () => {})   // ignored: closed before its end
        .catch((e: Error) => Zotero.logError(e));
}
