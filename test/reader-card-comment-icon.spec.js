/* global describe, it, before, afterEach, assert, Zotero, wvT */

// The icon of a comment in the reader's sidebar with links behind an icon (Settings: links in the text off), after the
// comment is edited there (review 12272053-1, M1): a change of the setting puts the icons in the cards itself, an edit has
// Zotero ask for them again. One icon, and it opens the comment as it is now.
describe("Weavero — an edited comment has one icon on its card, which opens the present text", function () {
    this.timeout(90000);
    const PREF = "weavero.inlineLinks", OLD = "see https://a.example/old", NEW = "see https://b.example/new";
    /** @type {any} */
    let wv, pdf, reader, was, had;
    /** @type {string[]} */
    let opened = [];

    before(() => {
        wv = wvT.plugin();
        for (const m of ["openCommentPopup", "_reinjectSidebarButtons", "_sidebarHandlerImpl"]) wvT.method(m);
        was = Zotero.Prefs.get(PREF);
        had = Object.getOwnPropertyDescriptor(wv, "openCommentPopup");
    });
    afterEach(async () => {
        if (had) Object.defineProperty(wv, "openCommentPopup", had); else delete wv.openCommentPopup;
        if (was === undefined) Zotero.Prefs.clear(PREF); else Zotero.Prefs.set(PREF, was);
        if (reader) await wvT.closeReaderTab(reader);
        reader = null;
        await wvT.erase(pdf);
    });

    for (const [name, atOpen] of /** @type {Array<[string, boolean]>} */ ([["the setting changed with the PDF open", true], ["the setting so since before", false]])) {
        it(name, async () => {
            Zotero.Prefs.set(PREF, atOpen);
            pdf = await wvT.createTestPDFItem("wv-card-icon");
            const a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = pdf.libraryID; a.parentID = pdf.id;
            a.annotationType = "highlight"; a.annotationText = "WV-TEST"; a.annotationComment = OLD; a.annotationColor = "#ffd400";
            a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|000100|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[20, 100, 120, 112]] });
            await a.saveTx();
            reader = await wvT.openReaderTab(pdf.id);
            assert.isOk(reader, "fixture: the reader");
            reader._internalReader.toggleSidebar(true);
            const d = reader._iframeWindow.document, card = () => d.querySelector('[data-sidebar-annotation-id="' + a.key + '"]');
            const icons = () => { const c = card(); return c ? [...c.querySelectorAll(".wv-btn-sidebar:not(.wv-btn-relations):not(.wv-btn-ref):not(.wv-btn-links):not(.wv-btn-backlinks)")] : []; };
            assert.isOk(await wvT.waitFor(card, 20000, 50), "fixture: the card");
            Zotero.Prefs.set(PREF, false);
            assert.isOk(await wvT.waitFor(() => icons().length === 1, 10000, 50), "fixture: its icon, there are " + icons().length);
            opened = [];
            wv.openCommentPopup = (text) => { opened.push(String(text)); };
            icons()[0].click();
            a.annotationComment = NEW;
            await a.saveTx();
            await wvT.waitFor(() => String(card().textContent).includes("b.example"), 10000, 50);
            await wvT.sleep(1500);   // fixed-wait: Weavero's own pass after a save comes later than the card's drawing
            const n = icons().length;
            icons()[0].click();
            assert.deepEqual([n, opened], [1, [OLD, NEW]], "[icons, what a click opened before and after]");
        });
    }
});
