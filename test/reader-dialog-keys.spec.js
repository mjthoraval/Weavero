/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// The keyboard in the two dialogs Weavero draws over a document, and a link pasted in the first. Zotero's reader takes every
// Tab of its page first (reader, focus-manager.js: its groups are the elements with `data-tabstop`), so the first Tab of a
// dialog without one went to the toolbar behind. A second reading of 1.4.0, 2026-12-31: 02-10A n. 6 and 8. Invented items only.
describe("Weavero — the dialogs drawn over a document keep the keyboard", function () {
    this.timeout(90000);
    /** @type {any} */
    let wv, paper, pdf, reader, idoc;
    const dialog = () => idoc.querySelector(".wv-bm-url-dialog");
    const at = () => idoc.activeElement;
    /** Where the keyboard is: a field by its label, a button by its text; "" outside the dialog. */
    const where = () => {
        const e = at(), d = dialog();
        if (!d || !e || !d.contains(e)) return "";
        return e.localName === "button" ? e.textContent : e.type === "radio" ? "radio" : e.closest(".wv-bm-url-dialog-row").querySelector("label").textContent;
    };
    const press = (key, more = {}) => {
        const e = new idoc.defaultView.KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true, composed: true, ...more });
        at().dispatchEvent(e);
        return e;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvShowUrlBookmarkDialog", "_wvOutlineEditPositionDialog", "_wvLinkToBookmarkRec"]) wvT.method(m);
        paper = await wvT.createItem("journalArticle", { title: "WV-TEST dialog keys" });
        pdf = await wvT.createTestPDFItem("wv-dialogkeys", { parentItemID: paper.id });
        reader = await wvT.openReaderTab(pdf.id);
        idoc = await wvT.waitFor(() => { const d = reader && reader._iframeWindow && reader._iframeWindow.document; return d && d.querySelector("[data-tabstop]") ? d : null; }, 30000);
        assert.isOk(idoc, "fixture: the reader's page, with places for Tab");
    });
    afterEach(() => { for (const b of idoc ? idoc.querySelectorAll(".wv-bm-url-dialog-backdrop") : []) b.remove(); });
    after(async () => {
        try { if (reader) Zotero.getMainWindow().Zotero_Tabs.close(reader.tabID); } catch (e) {}
        await wvT.sleep(500);   // fixed-wait: the reader's own teardown
        await wvT.erase(...[pdf, paper].filter(Boolean));
    });

    it("Add Link: Tab and Shift+Tab go round its fields and buttons; Escape closes it from a button too", async () => {
        const answer = wv._wvShowUrlBookmarkDialog(idoc, { text: "", url: "https://example.org/a" });
        const [cancel, apply] = [...dialog().querySelectorAll("button")].map((b) => b.textContent), text = dialog().querySelector("label").textContent;
        assert.strictEqual(where(), "URL", "fixture: it opens on the link");
        const went = [];
        for (let i = 0; i < 4; i++) { press("Tab"); went.push(where()); }
        assert.deepEqual(went, [cancel, apply, text, "URL"]);
        const back = [];
        for (let i = 0; i < 2; i++) { press("Tab", { shiftKey: true }); back.push(where()); }
        assert.deepEqual(back, [text, apply], "backwards");
        press("Escape");
        assert.isNull(dialog(), "closed");
        assert.isNull(await answer, "nothing added");
    });

    it("Add Link: Enter on Cancel is Cancel's own press, not Apply", async () => {
        void wv._wvShowUrlBookmarkDialog(idoc, { text: "", url: "https://example.org/a" });
        dialog().querySelector("button").focus();
        assert.isFalse(press("Enter").defaultPrevented, "left to the button");
        assert.isOk(dialog(), "not applied");
    });

    it("Edit Position: the same", async () => {
        const answer = wv._wvOutlineEditPositionDialog(idoc, 1, false, 3);
        const first = where(), went = [];
        assert.notStrictEqual(first, "", "fixture: it opens on its page");
        for (let i = 0; i < 4; i++) { press("Tab"); went.push(where()); }
        const buttons = [...dialog().querySelectorAll("button")].map((b) => b.textContent);
        assert.deepEqual(went, ["radio", ...buttons, first], "the position chosen, the buttons, the page again");
        press("Tab", { shiftKey: true });
        press("Escape");
        assert.isNull(dialog(), "closed");
        assert.isNull(await answer, "nothing changed");
    });

    it("once closed, Tab is the reader's again", async () => {
        void wv._wvShowUrlBookmarkDialog(idoc, { text: "", url: "" });
        press("Escape");
        assert.isNull(dialog(), "fixture: closed");
        const stop = idoc.querySelector("[data-tabstop]");
        const e = new idoc.defaultView.KeyboardEvent("keydown", { key: "Tab", code: "Tab", bubbles: true, cancelable: true });
        let seen = false;
        const on = () => { seen = true; };
        idoc.defaultView.addEventListener("keydown", on, true);
        try { stop.dispatchEvent(e); } finally { idoc.defaultView.removeEventListener("keydown", on, true); }
        assert.isTrue(seen, "no listener of the dialog's takes it");
    });

    it("a zotero://open link to a page keeps its page; one to the document, or to an annotation, is that item", () => {
        const base = "zotero://open/library/items/" + pdf.key, rec = (q) => { const r = wv._wvLinkToBookmarkRec(base + q, "WV"); return [r.type, r.url || r.itemKey]; };
        assert.deepEqual([rec("?page=37"), rec("?cfi=epubcfi(/6/4)"), rec("?sel=p"), rec(""), rec("?annotation=ABCD2345"), rec("?page=3&annotation=ABCD2345")],
            [["url", base + "?page=37"], ["url", base + "?cfi=epubcfi(/6/4)"], ["url", base + "?sel=p"], ["item", pdf.key], ["item", "ABCD2345"], ["item", "ABCD2345"]]);
        // The older form, as many notes still have it, was never taken for the document.
        const older = "zotero://open-pdf/library/items/" + pdf.key + "?page=37", r = wv._wvLinkToBookmarkRec(older, "WV");
        assert.deepEqual([r.type, r.url], ["url", older]);
    });

    it("and a click on such a bookmark goes to that page", async () => {
        const url = "zotero://open/library/items/" + pdf.key + "?page=2", rec = wv._wvLinkToBookmarkRec(url, "WV"), asked = [], own = Object.getOwnPropertyDescriptor(wv, "_wvOpenTarget");
        wv._wvOpenTarget = async (_i, t) => { asked.push(t && t.url); return true; };
        try { wv._wvNavigateReaderBookmark(reader, { id: "wv-dialogkeys", ...rec }, {}); await wvT.waitFor(() => asked.length, 3000); }
        finally { if (own) Object.defineProperty(wv, "_wvOpenTarget", own); else delete wv._wvOpenTarget; }
        assert.deepEqual(asked, [url]);
    });
});
