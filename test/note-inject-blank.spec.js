/* global describe, it, before, after, assert, Zotero */
// A <note-editor>'s iframe holds an empty page (about:blank) until Zotero's note page is
// there: on Zotero 11, until the first note is shown. Weavero's sweep ran its page bundle
// (370 KB) in that empty page, for nothing, while the note page was loading, which made the
// page come some 25 ms later (2026-12-22). The bundle waits for a page that shows a note.
describe("Weavero — the note page's bundle does not run in the empty page before it", function () {
    this.timeout(60000);
    let wv, doc, note, box, load;
    const ran = [];

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvInstallNoteLinkify", "_wvNoteInjectLoad", "_processNoteEditors"]) wvT.method(m);
        doc = Zotero.getMainWindow().document;
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote('<div data-schema-version="9"><p>WV-TEST blank https://example.com/blank</p></div>');
        await note.saveTx({ skipSelect: true });
        load = wv._wvNoteInjectLoad;
        /** @this {any} */
        wv._wvNoteInjectLoad = function (iwin) {
            ran.push(String(iwin.document.documentURI));
            return load.call(this, iwin);
        };
    });

    after(async function () {
        delete wv._wvNoteInjectLoad;
        if (box) box.remove();
        await wvT.sleep(1500); // fixed-wait: a closed editor's last save has no signal, and must land before the erase
        await wvT.erase(note);
    });

    /** A note editor of its own in the main window with the note in it, its page not there yet. */
    const open = () => {
        box = doc.createElement("div");
        box.style.cssText = "position:fixed;left:40px;top:80px;width:500px;height:400px;z-index:9999;display:flex;background:white;";
        doc.documentElement.append(box);
        const ne = /** @type {any} */ (doc).createXULElement("note-editor");
        ne.setAttribute("flex", "1");
        box.append(ne);
        ne.mode = "edit";
        ne.viewMode = "library";
        ne.item = note;
        return ne.querySelector("iframe#editor-view");
    };
    const drawn = (frame) => wvT.waitFor(() => {
        const d = frame.contentDocument;
        return d && d.querySelector(".ProseMirror") && d.querySelectorAll(".wv-note-linkified").length;
    }, 30000, 50);

    it("it runs in the note page only, and its links are drawn there", async function () {
        // The bundle's text is fetched once per start, with the first note; that fetch alone
        // can outlast the empty page. The second editor has it at once.
        let frame = open();
        wv._processNoteEditors(doc);
        assert.isOk(await drawn(frame), "the first editor's link drawn");
        assert.isOk(wv._wvNoteInjectCode, "the bundle's text is there");
        box.remove();
        ran.length = 0;

        frame = open();
        assert.strictEqual(String(frame.contentDocument.documentURI), "about:blank", "the iframe's page at this moment");
        // Weavero's sweep, as it runs when a note is shown.
        wv._processNoteEditors(doc);
        await wv._wvInstallNoteLinkify(frame);
        assert.isOk(await drawn(frame), "the bare address drawn as a link, with no other sweep's help");
        assert.isNotEmpty(ran, "the bundle ran");
        assert.deepEqual(ran.filter((u) => !/note-editor\/editor\.html/.test(u)), [], "pages other than the note page it ran in");
    });

    it("the note page has Weavero's stylesheet from the start, with no later sweep", async function () {
        // Without it the page's fold arrows were drawn at the note's width (G-20261220-6).
        box.remove();
        const frame = open();
        assert.strictEqual(String(frame.contentDocument.documentURI), "about:blank", "the iframe's page at this moment");
        wv._processNoteEditors(doc);
        wv._processNoteEditors = () => {};   // no other sweep from here
        try {
            assert.isOk(await drawn(frame), "the bundle's work is in the page");
            assert.isOk(frame.contentDocument.getElementById("weavero-note-editor-styles"), "the stylesheet is in the page");
        } finally { delete wv._processNoteEditors; }
    });
});
