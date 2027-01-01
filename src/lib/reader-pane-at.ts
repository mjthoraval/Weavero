/**
 * The pane of a split reader under a point. The reader's context menu gives a click in the reader's own coordinates,
 * the ones its panes' iframes are placed in; whoever turns that point into a place in the document has to measure it in
 * the pane that was clicked, or it names another place (G-20261222-3: "Copy Link to This Position" from the second pane).
 */
export interface WvRdPane { _iframe?: Element | null }

/** A view, as far as hiding its annotations goes; `_wvOrigSetAnnotations` is Weavero's, while they are hidden. */
export interface WvRdView extends WvRdPane { _iframeWindow?: Window | null; setAnnotations?: (list?: unknown) => void; _wvOrigSetAnnotations?: ((list?: unknown) => void) | null }

/** Every view the reader has made, each once: both panes', and Reading Mode's text laid over either, which stays in its
 *  pane while the other one is used (the reader's own `_views`). */
export function wvReaderViews(ir: { _primaryView?: WvRdView | null; _secondaryView?: WvRdView | null; _primarySDTView?: WvRdView | null; _secondarySDTView?: WvRdView | null; _lastView?: WvRdView | null } | null | undefined): WvRdView[] {
    if (!ir) return [];
    return [...new Set([ir._primaryView, ir._secondaryView, ir._primarySDTView, ir._secondarySDTView, ir._lastView])].filter((v): v is WvRdView => !!v);
}

/** Whether the point (reader coordinates) is over the pane `v`; false for a pane that is not there or has no frame. */
export function wvInPane(v: WvRdPane | null | undefined, x: number, y: number): boolean {
    try {
        const b = v && v._iframe && v._iframe.getBoundingClientRect();
        return !!b && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    }
    catch (e) { return false; }
}

/** Whether the pane under the point (the first one without a point) shows Reading Mode's text. That text is a view of
 *  its own; the PDF stays behind it, hidden, its pages still measurable: a point measured on them is another place than
 *  the one clicked, so none is taken there (G-20261227-68). */
export function wvReadingAt(ir: { _primarySDTView?: unknown; _secondarySDTView?: WvRdPane | null; _secondaryView?: WvRdPane | null } | null | undefined, x?: number, y?: number): boolean {
    if (!ir) return false;
    const second = typeof x === "number" && typeof y === "number" && wvInPane(ir._secondarySDTView || ir._secondaryView, x, y);
    return !!(second ? ir._secondarySDTView : ir._primarySDTView);
}
