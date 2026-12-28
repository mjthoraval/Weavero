/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// File > New Reader Window… (Zotero 10; Zotero 11 has windows of its own, the entry is hidden there): a reader window
// opens on a document. With only notes picked, or papers without a file, nothing opened and nothing was said (2026-12-26).

describe("Weavero — New Reader Window: nothing picked that such a window can open is said", function () {
    this.timeout(30000);
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any[]} */ const made = [];
    /** @type {any} */ let note;
    /** @type {any} */ let bare;
    const ID = "wv-newreaderwin-toast";
    const toast = () => win.document.getElementById(ID);

    before(async () => {
        wv = wvT.plugin();
        win = wvT.win();
        wvT.method("_wvNewReaderWindowPicker");
        note = new Zotero.Item("note");
        note.setNote("<p>WV-TEST-NRW a note</p>");
        bare = new Zotero.Item("journalArticle");
        bare.setField("title", "WV-TEST-NRW a paper without a file");
        for (const it of [note, bare]) { await it.saveTx(); made.push(it); }
    });
    afterEach(() => { toast()?.remove(); });
    after(async () => { for (const it of made) await wvT.erase(it); });

    /** The picker answers `ids` (null: closed without a choice); the reader windows asked for. */
    const pick = async (ids) => {
        const R = /** @type {any} */ (Zotero.Reader), open = R.open, dialog = win.openDialog;
        /** @type {any[]} */ const opened = [];
        try {
            R.open = async (id) => { opened.push(id); return null; };
            win.openDialog = (_url, _name, _features, io) => { io.dataOut = ids; io.deferred.resolve(); };
            await wv._wvNewReaderWindowPicker(win);
        } finally { R.open = open; win.openDialog = dialog; }
        return opened;
    };

    it("only notes, or a paper without a file: a message says what to pick", async () => {
        for (const ids of [[note.id], [bare.id], [note.id, bare.id]]) {
            assert.deepEqual(await pick(ids), [], "nothing to open");
            assert.isOk(toast(), "said: " + ids.length);
            assert.include(toast().textContent, "Nothing to open in a reader window");
            assert.include(toast().textContent, "PDF, EPUB or snapshot");
            toast().remove();
        }
    });

    it("the picker closed without a choice: no message", async () => {
        assert.deepEqual(await pick(null), []);
        assert.deepEqual(await pick([]), []);
        assert.isNull(toast());
    });
});
