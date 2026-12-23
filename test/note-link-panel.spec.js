/* global describe, it, before, after, expect, Zotero, Components, wvT */

// The note editor's link panel (Ctrl+K, the toolbar's link button, Edit Link)
// never loses a part of the note (review of notes and links, 2026-12-23): it
// wrote its Text field's plain text over the passage, so a citation, an
// image, a quote, a second paragraph or a code block's line ends were gone
// from the note, and every formatting with them. Contracts:
//  - a passage with more than plain text of one paragraph: the Text field is
//    shown, cannot be typed in, says why; Apply adds the link only;
//  - plain text of one paragraph: typed over, the formatting of the words
//    that stay is kept, one undo step;
//  - the same for the text of a link that is there already, whole, however
//    its words are formatted; a link right beside it stays as it is;
//  - the panel leaves the page when Weavero is turned off.
// The pure part: test/unit/note-link-edit.unit.ts.

describe("Weavero — the note editor's link panel keeps the note", function () {
    this.timeout(120000);
    let wv, win, doc, P1, note, ed, imgKey;
    const NEEDLE = "WV-LINKPANEL-SPEC";
    const SAVE_MS = 45000;   // why so long: note-link-citation.spec.js
    const clone = (o, w) => Components.utils.cloneInto(o, w);
    const url = (n) => "https://example.org/wvlp-" + n;

    async function openInPane() {
        await win.ZoteroPane.selectItem(note.id);
        return wvT.waitFor(() => {
            try { wv._processNoteEditors(); } catch (e) {}
            for (const ne of doc.querySelectorAll("note-editor")) {
                const f = ne.querySelector("iframe");
                const d = f && f.contentDocument;
                const wj = f && f.contentWindow && f.contentWindow.wrappedJSObject;
                if (d && ne.item && ne.item.id === note.id && d.querySelector(".ProseMirror")
                    && (d.body.textContent || "").includes(NEEDLE) && wj && wj._currentEditorInstance
                    && wv._noteEditorObservers && wv._noteEditorObservers.has(ne)) {
                    return { ne, f, d, wj };
                }
            }
            return null;
        }, 45000, 400);
    }
    const view = () => ed.wj._currentEditorInstance._editorCore.view;
    /** The position of `needle` in the note (no callback: the editor's realm may not call ours). */
    function at(needle) {
        const walk = (node, start) => {
            for (let i = 0, pos = start; i < node.childCount; i++) {
                const c = node.child(i);
                if (c.isText) {
                    const k = c.text.indexOf(needle);
                    if (k >= 0) return pos + k;
                }
                else if (c.childCount) {
                    const r = walk(c, pos + 1);
                    if (r >= 0) return r;
                }
                pos += c.nodeSize;
            }
            return -1;
        };
        const r = walk(view().state.doc, 0);
        if (r < 0) throw new Error("not in the note: " + needle);
        return r;
    }
    function select(from, to) {
        const v = view();
        v.focus();
        const d = v.state.doc;
        const caret = v.state.selection.constructor.near(d.resolve(from));
        v.dispatch(v.state.tr.setSelection(caret.constructor.create(d, from, to)));
    }
    const overlay = () => ed.d.querySelector(".wv-link-edit-overlay");
    /** The panel as the toolbar's button and Ctrl+K open it, on a selection. */
    async function panelOnSelection(from, to) {
        select(from, to);
        // The popup of the link the caret came from leaves first, as for a person.
        await wvT.waitFor(() => !ed.d.querySelector(".popup.link-popup"), 5000, 60);
        await Zotero.Promise.delay(60);
        ed.wj._currentEditorInstance._editorCore.pluginState.link.toggle();
        return fields(await wvT.waitFor(overlay, 10000, 50));
    }
    /** The caret into the link "beside", from outside every link (the editor shows its popup on a move only), until the
     *  editor's own popup, hidden, is on that link. The link's position. */
    async function caretBeside() {
        select(at("Some "), at("Some "));
        expect(await wvT.waitFor(() => !ed.d.querySelector(".popup.link-popup"), 5000, 60), "no popup outside a link").to.equal(true);
        const from = view().posAtDOM(ed.wj.document.querySelector('.ProseMirror a[href="' + url("beside") + '"]'), 0);
        select(from + 2, from + 2);
        expect(await wvT.waitFor(() => { const a = ed.d.querySelector(".popup.link-popup a"); return !!a && a.getAttribute("href") === url("beside"); }, 5000, 60),
            "the editor's own popup, hidden, on this link").to.equal(true);
        return from;
    }
    /** The panel as the link's menu opens it (Edit Link). */
    function panelOnLink(a) {
        wv._editNoteLink(a, ed.d);
        return fields(overlay());
    }
    function fields(o) {
        expect(o, "the panel").to.be.ok;
        const [text, address] = o.querySelectorAll("input");
        return { o, text, address, shown: text.value, locked: text.readOnly, why: text.title,
            apply: (t, u) => {
                if (t !== null) text.value = t;
                address.value = u;
                o.querySelector("button.apply").click();
            } };
    }
    /** The saved note's block that holds `word`, once the note holds `href`. */
    async function saved(href, word) {
        const get = () => new win.DOMParser().parseFromString(/** @type {any} */ (Zotero.Items.get(note.id)).getNote(), "text/html");
        const ok = await wvT.waitFor(() => !!get().querySelector('a[href="' + href + '"]'), SAVE_MS);
        const s = get();
        const block = [...s.querySelectorAll("p, pre")].find((b) => b.textContent.includes(word));
        return { ok, s, block, links: block ? [...block.querySelectorAll('a[href="' + href + '"]')].map((a) => a.textContent) : [] };
    }
    const editorLink = (text) => [...ed.d.querySelectorAll(".ProseMirror a")].find((a) => a.textContent === text);

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_editNoteLink", "_takeOverEditorLinkPopup", "_showLinkEditPanel", "_stripNotes"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        P1 = await wvT.createItem("journalArticle", { title: "WVLP Sample paper", date: "2020" });
        P1.setCreators([{ firstName: "Ann", lastName: "Sample", creatorType: "author" }]);
        await P1.saveTx();
        const uri = Zotero.URI.getItemURI(P1);
        const enc = (o) => encodeURIComponent(JSON.stringify(o));
        const itemData = Zotero.Utilities.Item.itemToCSLJSON(P1);
        const cit = '<span class="citation" data-citation="' + enc({ citationItems: [{ uris: [uri] }], properties: {} })
            + '">(<span class="citation-item">Sample, 2020</span>)</span>';
        const quote = '<span class="highlight" data-annotation="' + enc({ attachmentURI: uri + "X", annotationKey: "WVLPAAAA", color: "#ffd400",
            pageLabel: "3", position: { pageIndex: 2, rects: [[1, 1, 2, 2]] }, citationItem: { uris: [uri], locator: "3" } })
            + '">“quoted words”</span>';
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote("<p>" + NEEDLE + "</p>");
        await note.saveTx();
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = 24; c.height = 16;
        c.getContext("2d").fillRect(0, 0, 24, 16);
        const blob = await new Promise((r) => c.toBlob(r, "image/png"));
        const img = await Zotero.Attachments.importEmbeddedImage({ blob, parentItemID: note.id });
        imgKey = img.key;
        note.setNote('<div data-citation-items="' + enc([{ uris: [uri], itemData }]) + '" data-schema-version="9">'
            + "<h1>" + NEEDLE + "</h1>"
            + "<p>Cited here " + cit + " and after.</p>"
            + '<p>Pictured <img alt="" data-attachment-key="' + imgKey + '" width="24" height="16"> beside.</p>'
            + "<p>Told " + quote + " by them.</p>"
            + "<p>First passage.</p><p>Second passage.</p>"
            + "<pre>code one\ncode two</pre>"
            + "<p>Some <strong>heavy words</strong> then <em>slanted ones</em> done.</p>"
            + '<p>Linked <a href="' + url("old") + '">see ' + cit + " there</a> tail.</p>"
            + '<p>Mixed <a href="' + url("mix") + '">one <strong>two</strong> three</a><a href="' + url("beside") + '">beside</a> tail.</p>'
            + "</div>");
        await note.saveTx();
        ed = await openInPane();
        expect(ed, "the note's editor").to.be.ok;
    });

    after(async function () {
        try { overlay().remove(); } catch (e) {}
        try { wv._processNoteEditors(); } catch (e) {}
        await wvT.erase(note, P1);
    });

    it("a selection with a citation: the citation stays, the link is added", async function () {
        const p = await panelOnSelection(at("Cited here"), at(" and after") + " and after".length);
        p.apply("Cited there", url("cit"));
        const r = await saved(url("cit"), "Cited");
        expect(r.ok, "the link is in the saved note").to.equal(true);
        expect(!!r.block.querySelector(".citation"), "the citation is still in the note").to.equal(true);
        expect(r.block.textContent, "every word too").to.match(/^Cited here .*and after\.$/);
        expect(r.links.join(""), "the link covers the words").to.include("Cited here");
        expect(p.locked, "the text cannot be typed in").to.equal(true);
        expect(p.shown, "the text is shown").to.include("Cited here");
        expect(p.why, "the reason in its tooltip").to.match(/citation/);
    });

    it("a selection with an image: the image stays", async function () {
        const p = await panelOnSelection(at("Pictured"), at(" beside") + " beside".length);
        p.apply("Pictures", url("img"));
        const r = await saved(url("img"), "Pictured");
        expect(r.ok, "the link is in the saved note").to.equal(true);
        expect(!!r.block.querySelector('img[data-attachment-key="' + imgKey + '"]'), "the image is still in the note").to.equal(true);
        expect(p.locked).to.equal(true);
    });

    it("a selection with a quote: the quote and its source stay", async function () {
        const p = await panelOnSelection(at("Told"), at(" by them") + " by them".length);
        p.apply("Telling", url("quote"));
        const r = await saved(url("quote"), "Told");
        expect(r.ok, "the link is in the saved note").to.equal(true);
        const q = r.block && r.block.querySelector(".highlight");
        expect(q && q.textContent, "the quote").to.include("quoted words");
        expect(q.getAttribute("data-annotation"), "its source").to.include("WVLPAAAA");
        expect(p.locked).to.equal(true);
    });

    it("two paragraphs: both stay, each word linked", async function () {
        const p = await panelOnSelection(at("First passage"), at("Second passage.") + "Second passage.".length);
        p.apply("One passage", url("two"));
        const r = await saved(url("two"), "First passage");
        expect(r.ok, "the link is in the saved note").to.equal(true);
        const both = [...r.s.querySelectorAll("p")].map((x) => x.textContent).filter((x) => /passage/.test(x));
        expect(both).to.deep.equal(["First passage.", "Second passage."]);
        expect(p.locked).to.equal(true);
    });

    it("a code block's lines stay lines, with no word typed in the panel", async function () {
        const p = await panelOnSelection(at("code one"), at("code one") + "code one\ncode two".length);
        p.apply(null, url("code"));
        const r = await saved(url("code"), "code one");
        expect(r.ok, "the link is in the saved note").to.equal(true);
        expect(r.block.textContent).to.equal("code one\ncode two");
        expect(p.locked).to.equal(true);
    });

    it("formatted text of one paragraph: a changed word is written, the formatting stays; one undo", async function () {
        const p = await panelOnSelection(at("Some "), at(" done.") + " done.".length);
        expect(p.locked, "plain text can be typed over").to.equal(false);
        expect(p.why, "no reason to give").to.equal("");
        expect(p.shown).to.equal("Some heavy words then slanted ones done.");
        p.apply("Some heavy verbs then slanted ones done.", url("fmt"));
        const inEditor = () => [...ed.d.querySelectorAll(".ProseMirror p")].find((x) => /^Some heavy/.test(x.textContent));
        const r = await saved(url("fmt"), "Some heavy");
        expect(r.ok, "the link is in the saved note").to.equal(true);
        expect(r.block.textContent).to.equal("Some heavy verbs then slanted ones done.");
        expect([...r.block.querySelectorAll("strong")].map((x) => x.textContent), "bold").to.deep.equal(["heavy verbs"]);
        expect([...r.block.querySelectorAll("em")].map((x) => x.textContent), "italic").to.deep.equal(["slanted ones"]);
        expect(r.links.join(""), "the link covers it all").to.equal("Some heavy verbs then slanted ones done.");
        view().dom.dispatchEvent(new ed.d.defaultView.KeyboardEvent("keydown", clone({ key: "z", code: "KeyZ", keyCode: 90,
            ctrlKey: !Zotero.isMac, metaKey: !!Zotero.isMac, bubbles: true, cancelable: true }, ed.d.defaultView)));
        expect(await wvT.waitFor(() => inEditor().textContent === "Some heavy words then slanted ones done." && !inEditor().querySelector("a"), 5000, 50),
            "one Ctrl+Z takes the word and the link back").to.equal(true);
    });

    it("a link whose text holds a citation: its address changes, its text cannot", async function () {
        const a = [...ed.d.querySelectorAll(".ProseMirror a")].find((x) => x.getAttribute("href") === url("old"));
        const p = panelOnLink(a);
        expect(p.address.value).to.equal(url("old"));
        p.apply("see there", url("new"));
        const r = await saved(url("new"), "Linked");
        expect(r.ok, "the new address is in the saved note").to.equal(true);
        expect(!!r.block.querySelector(".citation"), "the citation is still in the note").to.equal(true);
        expect(r.block.textContent).to.match(/^Linked see .* there tail\.$/);
        expect(!!r.block.querySelector('a[href="' + url("old") + '"]'), "no piece keeps the old address").to.equal(false);
        expect(p.locked).to.equal(true);
        expect(p.why).to.match(/citation/);
    });

    it("a link with a bold word: the panel holds the whole link, the word stays bold, the link beside it stays", async function () {
        const p = panelOnLink(editorLink("two") || editorLink("one "));
        expect(p.shown, "the whole link's text").to.equal("one two three");
        expect(p.locked).to.equal(false);
        p.apply("one two four", url("mix2"));
        const r = await saved(url("mix2"), "Mixed");
        expect(r.ok, "the new address is in the saved note").to.equal(true);
        expect(r.block.textContent).to.equal("Mixed one two fourbeside tail.");
        expect([...r.block.querySelectorAll("strong")].map((x) => x.textContent)).to.deep.equal(["two"]);
        expect(r.links.join("")).to.equal("one two four");
        expect([...r.block.querySelectorAll('a[href="' + url("beside") + '"]')].map((x) => x.textContent)).to.deep.equal(["beside"]);
    });

    it("a new address alone: the link beside it keeps its own", async function () {
        const p = panelOnLink([...ed.d.querySelectorAll(".ProseMirror a")].find((x) => x.getAttribute("href") !== url("beside")
            && x.nextElementSibling && x.nextElementSibling.getAttribute("href") === url("beside")));
        p.apply(null, url("mix3"));
        const r = await saved(url("mix3"), "Mixed");
        expect(r.ok, "the new address is in the saved note").to.equal(true);
        expect([...r.block.querySelectorAll('a[href="' + url("beside") + '"]')].map((x) => x.textContent)).to.deep.equal(["beside"]);
    });

    it("the caret in a link, Ctrl+K: the panel opens on that link", async function () {
        await caretBeside();
        await Zotero.Promise.delay(60);
        ed.wj._currentEditorInstance._editorCore.pluginState.link.toggle();
        const p = fields(await wvT.waitFor(overlay, 5000, 50));
        expect([p.shown, p.address.value]).to.deep.equal(["beside", url("beside")]);
        p.o.remove();
    });

    it("Ctrl+K again on a link whose popup went back to viewing at the first one: the panel opens", async function () {
        const link = () => ed.wj._currentEditorInstance._editorCore.pluginState.link;
        const input = () => !!ed.d.querySelector(".popup.link-popup input");
        const from = await caretBeside();
        // The first press comes to nothing: the caret moves before the panel is made.
        const own = Object.prototype.hasOwnProperty.call(wv, "_takeOverEditorLinkPopup"), was = wv._takeOverEditorLinkPopup;
        let asked = 0;
        wv._takeOverEditorLinkPopup = () => { asked++; };
        try {
            link().toggle();
            expect(await wvT.waitFor(() => asked > 0, 5000, 50), "the first press is seen").to.equal(true);
        }
        finally { if (own) wv._takeOverEditorLinkPopup = was; else delete wv._takeOverEditorLinkPopup; }
        select(from + 3, from + 3);
        expect(await wvT.waitFor(() => !input() && !!ed.d.querySelector(".popup.link-popup"), 5000, 50), "the popup, viewing again").to.equal(true);
        link().toggle();
        const p = fields(await wvT.waitFor(overlay, 5000, 50));
        expect([p.shown, p.address.value]).to.deep.equal(["beside", url("beside")]);
        p.o.remove();
    });

    // Last: it takes Weavero off the open editors (put back in after()).
    it("Weavero turned off: the panel and its style leave the page", async function () {
        await panelOnSelection(at("Some "), at("Some ") + 4);
        wv._stripNotes();
        expect(!!overlay(), "the panel").to.equal(false);
        expect(!!ed.d.getElementById("wv-link-edit-style"), "its style").to.equal(false);
    });
});
