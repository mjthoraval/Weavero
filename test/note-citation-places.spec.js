/* global describe, it, before, after, expect, Zotero, wvT */

// "Add Citations After All Links" in every kind of block a note has (2026-12-27).
//  - A monospaced block and a formula, in the text or on its own line, take text
//    only: a citation cut them in two, and the note was saved so. Their addresses
//    are not counted, and not one character of them changes in the saved note.
//  - A list item, a table cell, a heading and a quote take a citation: they get it.

describe("Weavero — citations after all links: every kind of block of a note", function () {
    this.timeout(120000);
    let wv, win, doc, P1, note, ed;
    const NEEDLE = "WV-CITEPLACES-SPEC", SAVE_MS = 45000; // the budget: note-link-citation.spec.js
    /** What must stay as it is, as the note is saved. */
    const keeps = {};
    const takes = { "a list item": "li", "a table cell": "td", "a heading": "h2", "a quote": "blockquote" };
    const html = () => String(/** @type {any} */ (Zotero.Items.get(note.id)).getNote());
    const saved = () => new win.DOMParser().parseFromString(html(), "text/html");

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvNnOnMenuShowing", "_wvNnOnContext", "_wvNcLinks"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        P1 = await wvT.createItem("book", { title: "WVCP Norwood book", date: "2014" });
        P1.setCreators([{ firstName: "Ida", lastName: "Norwood", creatorType: "author" }]);
        await P1.saveTx();
        const to = "zotero://select/library/items/" + P1.key, link = (t) => '<a href="' + to + '">' + t + "</a>";
        keeps["a monospaced block"] = "<pre>run " + to + " now\nline two</pre>";
        keeps["a formula in the text"] = '<span class="math">$a = ' + to + " + b$</span>";
        keeps["a formula on its own line"] = '<pre class="math">$$c = ' + to + " + d$$</pre>";
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote('<div data-schema-version="9"><h1>' + NEEDLE + "</h1>"
            + "<h2>Head " + link("in a heading") + " end</h2>"
            + keeps["a monospaced block"]
            + "<p>Text " + keeps["a formula in the text"] + " after</p>"
            + keeps["a formula on its own line"]
            + "<ul><li>One " + link("in a list") + " end</li></ul>"
            + "<table><tbody><tr><td><p>Cell " + link("in a cell") + " end</p></td><td><p>Other</p></td></tr></tbody></table>"
            + "<blockquote><p>Said " + link("in a quote") + " end</p></blockquote></div>");
        await note.saveTx();
        await win.ZoteroPane.selectItem(note.id);
        ed = await wvT.waitFor(() => {
            try { wv._processNoteEditors(); } catch (e) {}
            for (const ne of doc.querySelectorAll("note-editor")) {
                const f = ne.querySelector("iframe#editor-view"), d = f && f.contentDocument, wj = f && f.contentWindow && f.contentWindow.wrappedJSObject;
                if (d && ne.item && ne.item.id === note.id && d.querySelector(".ProseMirror") && (d.body.textContent || "").includes(NEEDLE)
                    && wj && typeof wj.__wvZoteroLinks === "function") return { ne, f, d };
            }
            return null;
        }, 45000, 400);
    });

    after(async function () { await wvT.erase(note, P1); });

    it("the blocks that take text only stay as they were, to the character; the four others get their citation", async function () {
        expect(ed, "note editor with the page code").to.be.ok;
        for (const [what, was] of Object.entries(keeps)) expect(html(), what + ", before").to.include(was);
        const a = ed.d.querySelector(".ProseMirror li a"), menu = ed.ne.querySelector("#editor-menu"), r = a.getBoundingClientRect();
        wv._wvNnOnContext({ target: a, clientX: r.left + 2, clientY: r.top + r.height / 2 }, ed.ne, ed.f);
        menu.dispatchEvent(new win.Event("popupshowing"));
        let label = "";
        try {
            const all = menu.querySelector("#wv-note-cite-all");
            expect(all, "Add Citations After All Links").to.be.ok;
            label = all.getAttribute("label");
            all.dispatchEvent(new win.Event("command"));
        }
        finally { menu.dispatchEvent(new win.Event("popuphidden")); }
        await wvT.waitFor(() => (saved().querySelectorAll("span.citation").length >= 4 ? true : null), SAVE_MS);
        const now = html(), d = saved();
        for (const [what, was] of Object.entries(keeps)) expect(now, what + ", after").to.include(was);
        expect(Object.entries(takes).filter(([, s]) => d.querySelectorAll(s + " span.citation").length !== 1).map(([what]) => what), "one citation in each; without it").to.deep.equal([]);
        expect(d.querySelectorAll("span.citation").length, "and nowhere else").to.equal(4);
        expect(d.querySelectorAll("pre").length, "no block cut").to.equal(2);
        expect(label, "counted").to.equal("Add Citations After All Links (4)");
    });
});
