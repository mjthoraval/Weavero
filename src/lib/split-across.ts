// The place ACROSS of a zoomed PDF in a side of a split, kept while another tab is shown.
//
// A split left, Zotero lays its two tabs out again behind the tab shown, at the full width of the window: a page wider than its side can
// fit there whole, and its place across went to 0 for good. Noted as the split is left, put back as its side is drawn again.
//
// Guard: test/split-across.spec.js, test/unit/split-across.unit.ts.

interface View { container: Element; scroll: { lastX: number; lastY: number } }
type Page = { _iframeWindow?: { PDFViewerApplication?: { pdfViewer?: View } } } | null;
type Reader = { _internalReader?: { _primaryView?: Page; _secondaryView?: Page } } | null | undefined;
/** The PDF views of a reader: Zotero can split one PDF in two. */
const views = (r: unknown) => [(r as Reader)?._internalReader?._primaryView, (r as Reader)?._internalReader?._secondaryView].map((p) => p?._iframeWindow?.PDFViewerApplication?.pdfViewer);

/** Per tab's page: the places of its views, as pdf.js last saw them (`scroll`: read without a layout). None: not moved across. */
const left = new WeakMap<object, Array<[number, number] | null>>();

export function wvAcrossLeft(panel: object, reader: unknown): void {
    const at = views(reader).map((v): [number, number] | null => (v?.scroll?.lastX ? [v.scroll.lastX, v.scroll.lastY] : null));
    if (at.some(Boolean)) left.set(panel, at); else left.delete(panel);
}

/** `reader` null: the tab is shown alone, its note is void. A view moved up or down meanwhile (a jump) keeps its new place. */
export function wvAcrossBack(panel: object | null, reader: unknown): void {
    const at = panel && left.get(panel);
    if (!at) return;
    left.delete(panel);
    if (reader) views(reader).forEach((v, i) => {
        const p = at[i];
        if (!v || !p || Math.abs(v.container.scrollTop - p[1]) > 1) return;
        v.container.scrollLeft = p[0];
        v.scroll.lastX = v.container.scrollLeft;   // left again before pdf.js has seen it
    });
}
