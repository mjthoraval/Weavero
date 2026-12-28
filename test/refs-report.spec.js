/* global describe, it, before, after, afterEach, assert, Zotero, wvT */
// "Report a Problem with This Reference…" (DEC-43): the entry at the end of the
// right-click menus of a References row and a Cited by row and of the reader's menu
// on a citation -- never in the reference card a click opens (Q2 revised, MJT
// 2026-12-20 12:14) -- and the GitHub form address it opens.
//
// Nothing is opened on the test machine: Zotero.launchURL records, as in
// file-links.spec.js. No issue is ever created: the entry only opens a form in
// the browser, and here not even that.

describe("References: report a problem with a reference", function () {
    this.timeout(60000);

    let wv, win, origLaunchURL, launched = [];
    const made = [];
    const LABEL = "Report a Problem with This Reference…";
    const ALLOWED = ["linked", "os", "paper", "reference", "template", "title", "weavero", "where", "zotero"];
    // Library data that must never reach the form.
    const SECRET = { note: "wv-secret-note-7c1", tag: "wv-secret-tag-7c1", coll: "wv-secret-coll-7c1", file: "wv-secret-file-7c1" };

    const ref = "[3] Adams, J. 2016 Drop impact on a heated plate. J. Test Mech. 812, 101-120.";
    const entry = () => ({ text: ref, rects: [[1, 10, 10, 50, 20]], label: "[3]" });
    const record = () => { launched = []; Zotero.launchURL = (u) => { launched.push(String(u)); }; };
    const params = (u) => {
        const q = new URL(u).searchParams;
        const o = {};
        for (const [k, v] of q) o[k] = v;
        return o;
    };
    const noLibraryData = (u) => {
        const all = decodeURIComponent(u);
        for (const k of Object.keys(SECRET)) assert.notInclude(all, SECRET[k], "no " + k + " in the address");
        assert.notInclude(all, ".pdf", "no file name in the address");
    };

    let withDoi, noDoi, citingAtt, cited;

    async function openMenu(fn) {
        const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        win.document.documentElement.appendChild(anchor);
        fn(anchor, [win.mozInnerScreenX + 60, win.mozInnerScreenY + 160]);
        anchor.remove();
        const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
        assert.ok(menu, "the menu opened");
        return menu;
    }
    async function closeMenu() {
        const m = win.document.getElementById("wv-refs-menu");
        if (m) { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => !m.isConnected || m.state === "closed", 5000, 30); }
    }
    /** The menu's own entries (not a submenu's), the report entry as the last one. */
    function reportEntry(menu) {
        const kids = Array.from(menu.children).filter(k => k.localName === "menuitem" || k.localName === "menu");
        const mi = menu.querySelector(":scope > menuitem[data-wv-refs-act='report']");
        return { mi, last: kids[kids.length - 1] };
    }
    // The References section's stand-in for a reader (refs.ts: the section's lib ctx).
    const libCtx = () => ({ wvLib: true, itemID: citingAtt.id, _window: win, tabID: null, type: "pdf", libItemID: noDoi.id });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsMenu", "_wvRefsMenuFill", "_wvRefsWebMenu", "_wvRefsReportItem", "_wvRefsReportOpen", "_wvRefsReportUrl", "_wvRefsReportViewMenu", "_wvCbAct", "_wvRefsAct", "_wvRefsSecRow", "_wvCbSecRow", "_wvRefsMarksDrawIn"]) wvT.method(m);
        win = Zotero.getMainWindow();
        origLaunchURL = Zotero.launchURL;
        // The citing paper without a DOI, with everything a library adds to it.
        noDoi = await wvT.createItem("journalArticle", {
            title: "Splashing of drops on thin films", publicationTitle: "Journal of Test Fluids",
            volume: "41", issue: "2", pages: "201-219", date: "2019-03-04", url: "https://example.org/splash",
        });
        noDoi.setCreators([{ creatorType: "author", firstName: "Ana", lastName: "Lopez" }, { creatorType: "author", firstName: "Bo", lastName: "Chen" }]);
        noDoi.addTag(SECRET.tag);
        noDoi.setField("extra", "Read for " + SECRET.note);
        await noDoi.saveTx();
        made.push(noDoi);
        const note = new Zotero.Item("note");
        note.libraryID = noDoi.libraryID;
        note.parentID = noDoi.id;
        note.setNote("<p>" + SECRET.note + "</p>");
        await note.saveTx();
        made.push(note);
        const coll = new Zotero.Collection({ name: SECRET.coll, libraryID: noDoi.libraryID });
        await coll.saveTx();
        made.push(coll);
        noDoi.addToCollection(coll.id);
        await noDoi.saveTx();
        citingAtt = await wvT.createTestPDFItem(SECRET.file, { parentItemID: noDoi.id });
        made.push(citingAtt);
        // The cited work, with a DOI.
        withDoi = await wvT.createItem("journalArticle", { title: "Drop impact on a heated plate", DOI: "https://doi.org/10.1234/TEST.5678", date: "2016" });
        withDoi.addTag(SECRET.tag);
        await withDoi.saveTx();
        made.push(withDoi);
        cited = withDoi;
    });

    afterEach(async function () {
        await closeMenu();
        Zotero.launchURL = origLaunchURL;
    });

    after(async function () {
        Zotero.launchURL = origLaunchURL;
        for (const o of made.reverse()) { try { await o.eraseTx(); } catch (e) {} }
    });

    it("the References menu ends with the entry; it opens nothing until chosen", async function () {
        record();
        const menu = await openMenu((a, at) => wv._wvRefsMenu(libCtx(), [cited.id], "none", a, { at, entry: entry(), report: "references" }));
        const { mi, last } = reportEntry(menu);
        assert.ok(mi, "the entry");
        assert.strictEqual(last, mi, "the last entry");
        assert.strictEqual(mi.getAttribute("label"), LABEL);
        assert.ok(mi.getAttribute("tooltiptext"), "a tooltip");
        assert.ok(mi.previousElementSibling, "something before it");
        assert.strictEqual(mi.previousElementSibling.localName, "menuseparator", "after a separator");
        assert.deepEqual(launched, [], "nothing opened by the menu itself");
        mi.doCommand();
        await wvT.waitFor(() => launched.length > 0, 5000, 30);
        assert.lengthOf(launched, 1, "one address opened");
        const u = launched[0];
        assert.ok(u.startsWith("https://github.com/mjthoraval/Weavero/issues/new?"), "GitHub's new-issue form: " + u.slice(0, 80));
        const p = params(u);
        assert.strictEqual(p.template, "references.yml");
        assert.deepEqual(Object.keys(p).filter(k => !ALLOWED.includes(k)), [], "only the form's fields");
        assert.notProperty(p, "labels", "no labels= (it needs write access)");
        assert.strictEqual(p.reference, ref, "the reference's text");
        assert.strictEqual(p.linked, "doi:10.1234/TEST.5678", "the cited item: its DOI alone");
        assert.include(p.where, "menu=references");
        assert.include(p.where, "entry=[3]");
        assert.include(p.where, "page=2");
        assert.strictEqual(p.zotero, String(Zotero.version));
        assert.ok(p.weavero, "Weavero's version");
        assert.ok(p.os, "the OS");
        noLibraryData(u);
    });

    it("without a DOI, the citing paper is named by its whole metadata, and nothing else of the library", async function () {
        record();
        const u = wv._wvRefsReportOpen({ surface: "references", entry: entry(), citing: wv._wvRefsReportCitingOf(libCtx()), linked: cited });
        assert.lengthOf(launched, 1);
        assert.strictEqual(launched[0], u);
        const p = params(u);
        assert.strictEqual(p.paper,
            "Splashing of drops on thin films. Lopez, Ana; Chen, Bo (2019). Journal of Test Fluids 41(2), 201-219. https://example.org/splash",
            "title, authors, year, publication, volume(issue), pages, URL");
        noLibraryData(u);
    });

    it("an arXiv paper without a DOI gives its arXiv id", async function () {
        const ax = await wvT.createItem("preprint", { title: "A preprint", url: "https://arxiv.org/abs/2401.01234v2", date: "2024" });
        made.push(ax);
        const p = params(wv._wvRefsReportUrl({ surface: "references", entry: entry(), citing: ax }));
        assert.include(p.paper, "arXiv:2401.01234");
    });

    // The master's review of 2026-12-16: a file path or a credential in the item's URL never reaches the form.
    it("an item's URL: only http or https, without user name or password", async function () {
        const cred = await wvT.createItem("journalArticle", { title: "Credentials in the link", url: "https://wvuser:wvpass7c1@example.org/x", date: "2020" });
        made.push(cred);
        const file = await wvT.createItem("journalArticle", { title: "A file link", url: "file:///C:/Users/someone/" + SECRET.file + ".pdf", date: "2020" });
        made.push(file);
        const pc = params(wv._wvRefsReportUrl({ surface: "references", entry: entry(), citing: cred }));
        assert.include(pc.paper, "https://example.org/x", "the link without its credentials");
        assert.notInclude(decodeURIComponent(wv._wvRefsReportUrl({ surface: "references", entry: entry(), citing: cred })), "wvpass7c1", "no password");
        assert.notInclude(pc.paper, "wvuser", "no user name");
        const uf = wv._wvRefsReportUrl({ surface: "references", entry: entry(), citing: file });
        assert.include(params(uf).paper, "A file link", "the work named all the same");
        assert.notInclude(decodeURIComponent(uf), "file:", "no file URL");
        noLibraryData(uf);
    });

    it("a reference with no item: its row's right-click menu (Open in Browser's) ends with the entry", async function () {
        record();
        const menu = await openMenu((a, at) => wv._wvRefsWebMenu(libCtx(), entry(), a, at, true));
        const { mi, last } = reportEntry(menu);
        assert.ok(mi, "the entry");
        assert.strictEqual(last, mi, "the last entry");
        assert.strictEqual(mi.getAttribute("label"), LABEL);
        assert.deepEqual(launched, [], "nothing opened by the menu itself");
        mi.doCommand();
        await wvT.waitFor(() => launched.length > 0, 5000, 30);
        const p = params(launched[0]);
        assert.include(p.where, "menu=references-unlinked");
        assert.notProperty(p, "linked", "no linked item");
        assert.strictEqual(p.reference, ref);
        assert.include(p.paper, "Splashing of drops on thin films");
        noLibraryData(launched[0]);
    });

    it("the Cited by menu ends with the entry: the citing paper, the item it cites", async function () {
        record();
        const ctx = { wvLib: true, itemID: cited.id, _window: win, tabID: null, type: "pdf" };
        const menu = await openMenu((a, at) => wv._wvRefsMenu(ctx, [noDoi.id], "none", a, { at, report: "cited-by" }));
        const { mi, last } = reportEntry(menu);
        assert.ok(mi, "the entry");
        assert.strictEqual(last, mi, "the last entry");
        mi.doCommand();
        await wvT.waitFor(() => launched.length > 0, 5000, 30);
        const p = params(launched[0]);
        assert.include(p.where, "menu=cited-by");
        assert.include(p.paper, "Splashing of drops on thin films", "the citing paper");
        assert.strictEqual(p.linked, "doi:10.1234/TEST.5678", "the cited item");
        assert.notProperty(p, "reference", "no reference text");
        noLibraryData(launched[0]);
    });

    it("a menu opened without the report option (the feeds' menus) has no entry", async function () {
        const menu = await openMenu((a, at) => wv._wvRefsMenu(libCtx(), [cited.id], "none", a, { at, entry: entry() }));
        assert.notOk(reportEntry(menu).mi);
    });

    // DEC-43 Q2 revised (MJT 2026-12-20 12:14, "Right-click menus only"): the reference CARD -- the menu a
    // click opens (a margin mark, the grey ring, a row's ⋯, the citation popup's ⋯, a Cited by row's ⋯) --
    // has no entry; the right-click menus keep it as their last entry (the cases above, and below).

    /** A menu `fn` opens, maybe after an await, its anchor kept in the window until it is up. */
    async function openCard(fn) {
        const anchor = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        anchor.style.cssText = "position: fixed; left: 60px; top: 160px; width: 10px; height: 10px;";
        win.document.documentElement.appendChild(anchor);
        try {
            await fn(anchor);
            const menu = await wvT.waitFor(() => { const m = win.document.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 50);
            assert.ok(menu, "the card opened");
            return menu;
        }
        finally { anchor.remove(); }
    }

    it("the card a References row's ⋯ or the citation popup's ⋯ opens has no entry", async function () {
        const menu = await openCard((a) => wv._wvRefsAct(libCtx(), "more", [cited.id], "none", a));
        assert.ok(menu.querySelector(".wv-refs-card"), "the card");
        assert.notOk(reportEntry(menu).mi, "no Report a Problem in the card");
    });

    it("the card a Cited by row's ⋯ opens has no entry", async function () {
        const ctx = { wvLib: true, itemID: cited.id, _window: win, tabID: null, type: "pdf" };
        const menu = await openCard((a) => wv._wvCbAct(ctx, "more", noDoi.id, 0, a, [noDoi.id]));
        assert.ok(menu.querySelector(".wv-refs-card"), "the card");
        assert.notOk(reportEntry(menu).mi, "no Report a Problem in the card");
    });

    it("the grey ring's card (a reference with no item, opened by a click) has no entry", async function () {
        const menu = await openCard((a) => wv._wvRefsWebMenu(libCtx(), entry(), a));
        assert.ok(menu.querySelector(":scope > menuitem[data-wv-refs-act='web']"), "its Open in Browser");
        assert.notOk(reportEntry(menu).mi, "no Report a Problem in the card");
    });

    it("who asks for the entry: the right-click menus of a References row and a Cited by row; never a click's card, nor the feeds", function () {
        // The right-clicks (the rows' contextmenu listeners).
        const secRow = String(wvT.method("_wvRefsSecRow"));
        assert.match(secRow, /report:\s*"references"/, "a References row's right-click, a reference you have");
        assert.match(secRow, /_wvRowWebMenu\([^)]*report:\s*(true|!0)/, "a References row's right-click, a reference you do not have");
        assert.match(String(wvT.method("_wvCbSecRow")), /report:\s*"cited-by"/, "a Cited by row's right-click");
        // The clicks: a margin mark or the grey ring, a row's or the popup's ⋯, a Cited by row's ⋯.
        assert.notMatch(String(wvT.method("_wvRefsMarksDrawIn")), /report\s*:/, "a margin mark's card");
        assert.notMatch(String(wvT.method("_wvRefsAct")), /report\s*:/, "the ⋯ card");
        assert.notMatch(String(wvT.method("_wvCbAct")), /report/, "the Cited by ⋯ card");
        // Where the entry is built (the menu's fill since option R, refs.ts _wvRefsMenuFill).
        assert.include(String(wvT.method("_wvRefsMenuFill")), "_wvRefsReportItem", "_wvRefsMenu's fill adds the entry when asked");
        assert.include(String(wvT.method("_wvRefsWebMenu")), "_wvRefsReportItem", "_wvRefsWebMenu adds the entry when asked");
        assert.include(String(wvT.method("_wvRowReport")), "_wvRefsReportItem", "the right-click menu of a paper you have (row-menu.ts)");
        assert.include(String(wvT.method("_wvRowWebMenu")), "_wvRefsReportItem", "and of one you do not have");
    });

    describe("the reader's menu on a citation", function () {
        const reader = () => ({ type: "pdf", itemID: citingAtt.id, _window: win });
        const event = (overlay, rd) => {
            const items = [];
            return { items, ev: { reader: rd || reader(), params: { overlay }, append: (...a) => items.push(...a) } };
        };

        it("is wired into Zotero's view menu handler", function () {
            assert.include(wvT.src("_viewContextHandlerImpl"), "_wvRefsReportViewMenu");
        });

        it("on a citation: one entry, enabled, opening the form with the references' text", async function () {
            await wvT.withPref("weavero.enableReferences", true, async () => {
                record();
                const { items, ev } = event({ type: "citation", references: [{ text: ref }, { text: "[4] Brown, K. 2018 Rebound. J. Test Mech. 830, 5-9." }] });
                wv._wvRefsReportViewMenu(ev);
                assert.lengthOf(items, 1, "one entry");
                assert.strictEqual(items[0].label, LABEL);
                assert.strictEqual(items[0].disabled, false, "an explicit enabled (Zotero 11 greys a missing key)");
                assert.deepEqual(launched, [], "nothing opened by the menu itself");
                items[0].onCommand();
                assert.lengthOf(launched, 1);
                const p = params(launched[0]);
                assert.strictEqual(p.reference, ref + "\n[4] Brown, K. 2018 Rebound. J. Test Mech. 830, 5-9.");
                assert.include(p.where, "menu=citation");
                assert.include(p.paper, "Splashing of drops on thin films", "the paper read");
                noLibraryData(launched[0]);
            });
        });

        // Red before the fix (G-20261220-12): the entry had no tooltip, its twin in the reference's own menu has.
        it("its tooltip says what will be sent, once the menu opens", async function () {
            await wvT.withPref("weavero.enableReferences", true, async () => {
                const doc = win.document;
                const ps = doc.createXULElement("popupset");
                const pop = doc.createXULElement("menupopup");
                doc.documentElement.appendChild(ps);
                try {
                    const rd = Object.assign(reader(), { _popupset: ps });
                    const { items, ev } = event({ type: "citation", references: [{ text: ref }] }, rd);
                    wv._wvRefsReportViewMenu(ev);
                    // As Zotero makes the menu (reader.js _openContextMenu): a menuitem per item, its label only.
                    ps.appendChild(pop);
                    for (const l of ["Another entry", items[0].label]) {
                        const mi = doc.createXULElement("menuitem");
                        mi.setAttribute("label", l);
                        pop.appendChild(mi);
                    }
                    const show = doc.createEvent("Event");
                    show.initEvent("popupshowing", true, true);
                    pop.dispatchEvent(show);
                    assert.strictEqual(pop.lastElementChild.getAttribute("tooltiptext"), wvT.lib().wvStr("weavero-refs-report-tip", null, "title"));
                    assert.isFalse(pop.firstElementChild.hasAttribute("tooltiptext"), "no other entry");
                }
                finally { ps.remove(); }
            });
        });

        it("no entry off a citation, in an EPUB, or with References off", async function () {
            await wvT.withPref("weavero.enableReferences", true, async () => {
                let e = event(null);
                wv._wvRefsReportViewMenu(e.ev);
                assert.lengthOf(e.items, 0, "no overlay");
                e = event({ type: "external-link", url: "https://example.org" });
                wv._wvRefsReportViewMenu(e.ev);
                assert.lengthOf(e.items, 0, "an external link");
                e = event({ type: "citation", references: [{ text: ref }] }, { type: "epub", itemID: citingAtt.id, _window: win });
                wv._wvRefsReportViewMenu(e.ev);
                assert.lengthOf(e.items, 0, "an EPUB");
            });
            await wvT.withPref("weavero.enableReferences", false, async () => {
                const e = event({ type: "citation", references: [{ text: ref }] });
                wv._wvRefsReportViewMenu(e.ev);
                assert.lengthOf(e.items, 0, "References off");
            });
        });
    });
});
