/* global describe, it, before, after, assert, Zotero, wvT */

// The link button of a text annotation (reader.ts _processTextAnnotations). Zotero keeps the same text box while the
// annotation is moved and typed in, and so does Weavero its button: what it opens is the text of now. A second reading of
// 1.4.0, 2026-12-31: 02-13A n. 7. A page of our own stands in for the PDF's.
describe("Weavero — the link button of a text annotation opens the text of now", function () {
    this.timeout(30000);
    /** @type {any} */
    let wv, frame, doc, ta;
    /** @type {string[]} */
    const opened = [];
    const press = () => { opened.length = 0; doc.querySelectorAll(".wv-text-annotation-btn").forEach((b) => b.click()); return opened.slice(); };
    const move = async (px) => {
        ta.style.top = "calc(" + px + "px * var(--scale-factor, 1))";
        const b = doc.querySelector(".wv-text-annotation-btn");
        assert.isOk(await wvT.waitFor(() => b.dataset.wvTopPdf === String(px), 3000, 10), "fixture: the button went with it");
    };
    const type = (text) => { ta.value = text; wv._processTextAnnotations(doc); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_processTextAnnotations", "openCommentPopup"]) wvT.method(m);
        const main = Zotero.getMainWindow();
        frame = main.document.createElementNS("http://www.w3.org/1999/xhtml", "iframe");
        frame.style.cssText = "position:fixed;width:400px;height:400px;visibility:hidden;";
        main.document.documentElement.append(frame);
        doc = await wvT.waitFor(() => frame.contentDocument && frame.contentDocument.body && frame.contentDocument, 5000);
        // One by one: Zotero 11 takes a text box out of an innerHTML here.
        ta = ["pdfViewer", "page", "customAnnotationLayer", "textAnnotation"].reduce((at, c) => {
            const el = doc.createElementNS("http://www.w3.org/1999/xhtml", c === "textAnnotation" ? "textarea" : "div");
            el.className = c;
            if (c === "page") el.dataset.pageNumber = "1";
            return at.appendChild(el);
        }, doc.body);
        ta.style.cssText = "position:absolute;top:calc(100px * var(--scale-factor, 1));left:calc(50px * var(--scale-factor, 1))";
        wv.openCommentPopup = (text) => { opened.push(text); };
    });
    after(() => { if (wv) delete wv.openCommentPopup; if (frame) frame.remove(); });

    it("moved, then typed in; and typed in, then moved", async () => {
        type("https://example.org/a");
        assert.deepEqual(press(), ["https://example.org/a"], "fixture: as made");
        await move(200);
        assert.deepEqual(press(), ["https://example.org/a"], "moved only");
        type("https://example.org/b");
        assert.deepEqual(press(), ["https://example.org/b"], "moved and changed");
        type("https://example.org/c");
        await move(300);
        assert.deepEqual(press(), ["https://example.org/c"], "changed again and moved again");
    });
});
