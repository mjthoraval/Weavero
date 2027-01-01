// pdf-place.ts -- a PDF view scrolled while its tab is hidden keeps its place when the tab comes up.
//
// pdf.js notes where the view is (`pdfViewer._location`) from the scroll event, one painted frame later: in a
// hidden document neither comes. The tab then comes up with another width (the context pane open beside it), the
// zoom at page width is worked out again, and pdf.js scrolls to the place it had noted: a link from the library
// selected its annotation and left the PDF where it was (issue #60's symptom again, found 2026-12-26).
// Upstream: pdf.js web/pdf_viewer.js, update() -> _updateLocation(), #setScaleUpdatePages().
// Guards: test/annotation-link-navigate.spec.js "the tab coming up narrower"; test/reader-land-hidden.spec.js for Weavero's
// own scroll (_wvOutlineScrollToRect).

export type PdfPlaceView = { _iframeWindow?: { document?: { hidden?: boolean }; PDFViewerApplication?: { pdfViewer?: { update?: () => void } } } } | null | undefined;

/** Has pdf.js note where `view`, just scrolled, is now; again once `going` (its navigate's promise: a page is gone
 *  to a step later) has ended. In a hidden document only: a shown one notes it by itself. False: nothing noted now. */
export function wvPdfNotePlace(view: PdfPlaceView, going?: unknown): boolean {
    const note = (): boolean => {
        const w = view?._iframeWindow, v = w?.PDFViewerApplication?.pdfViewer;
        if (!w?.document?.hidden || !v || typeof v.update !== "function") return false;
        try { v.update(); return true; }
        catch (e) { Zotero.debug("[Weavero] the PDF's place not noted: " + ((e as Error | null)?.message ?? "?")); return false; }
    };
    const done = note();
    if (done && going) void Promise.resolve(going).then(note, note);
    return done;
}
