// A field of Weavero's in the reader's page, being typed in while the document opens.
//
// Zotero gives the focus to a document's page once its view is ready (reader.js _createView, `view.initializedPromise.then(...
// view.focus())`, Zotero 10 and 11), whatever has it by then: a bookmark's name being typed closed, what was typed so far
// saved as the name, and the next keys went to the page (2026-12-27). A field left before the view is ready is therefore
// told so one task later: if the view has become ready meanwhile, it was Zotero, and the field has the focus back, its caret
// where it was; if not, it was the user, and the field hears its blur then.

interface OpeningView { initializedPromise?: unknown }
interface OpeningReader { _initPromise?: Promise<void>; _internalReader?: { _primaryView?: OpeningView | null } | null }

/** Per view: whether it was ready the last time its own promise was heard. */
const ready = new WeakMap<object, boolean>();
/** The fields being told of their blur: not held a second time. */
const told = new WeakSet<HTMLElement>();

/** The view Zotero gives the focus to: the reader's first one. */
function firstView(reader: OpeningReader): OpeningView | null {
    try {
        const cu = (Components as unknown as { utils: { waiveXrays<T>(x: T): T } }).utils;
        return cu.waiveXrays(reader._internalReader!)._primaryView || null;
    }
    catch (e) { return null; }   // not made yet, or its tab closed
}

function isReady(v: OpeningView): boolean {
    const known = ready.get(v);
    if (known !== undefined) return known;
    ready.set(v, false);
    const set = () => { ready.set(v, true); };
    Promise.resolve(v.initializedPromise).then(set, set);
    return false;
}

/** The two listeners for the document of `reader`'s page, in the capture phase: `focus` and `blur`. */
export function wvFieldKeep(reader: OpeningReader): { focus: () => void; blur: (e: FocusEvent) => void } {
    const watch = () => { const v = firstView(reader); if (v) isReady(v); };
    // From when the view is made (reader.js _open), so that a page long ready is known to be.
    Promise.resolve(reader._initPromise).then(watch, () => {});   // ignored: closed before its end
    return {
        focus: watch,
        blur: (e) => {
            const field = e.target as HTMLElement | null;
            if (!field || typeof field.matches !== "function" || told.has(field) || !field.matches("input[class*='wv-'], textarea[class*='wv-']")) return;
            const v = firstView(reader);
            if (!v || isReady(v)) return;
            const win = field.ownerDocument.defaultView;
            if (!win) return;
            e.stopImmediatePropagation();
            win.setTimeout(() => {
                if (!field.isConnected) return;
                const at = field.ownerDocument.activeElement;   // Zotero's goes to the page's frame
                if (ready.get(v) && (!at || at.localName === "iframe" || at.localName === "body")) { field.focus({ preventScroll: true }); return; }
                told.add(field);
                try { field.dispatchEvent(new win.FocusEvent("blur")); }
                finally { told.delete(field); }
            }, 0);
        },
    };
}

/** Whether another text field than `left` is being typed in: one that Escape was pressed in gives the focus to its pane a
 *  moment later, and by then the user may have begun the next name. Zotero's own search box, which takes the focus back as
 *  it closes, does not count. */
export function wvTypesElsewhere(doc: Document, left?: Element): boolean {
    const a = doc.activeElement;
    return !!a && a !== left && a.matches("input, textarea, [contenteditable]:not([contenteditable='false'])") && !a.closest(".search-box");
}
