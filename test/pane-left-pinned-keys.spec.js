/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// As pane-left-open-keys.spec.js, with a section of the item pane pinned first and left pinned, as a user leaves it.
// A PDF open, the pane beside it opened and left open: the keys still do what they do, in the Outline tab, in the page and, back in
// the main window, on the Researchers page. abstract-lines.spec.js left that pane open for the files after it, where the menu key,
// the arrows and Enter on a link then did nothing (2026-12-31): a user leaves it open too. The steps are a user's, nothing is stubbed
// but what would go online; the PDF and the person are made up.

describe("Weavero — a section pinned and left pinned, the pane beside a PDF left open: the keys in the outline, in the page and on the Researchers page", function () {
    this.timeout(120000);
    const Cu = Components.utils, VIEW = "extensions.zotero.weavero.outlineView", NAMES = ["1. Introduction", "2. Methods", "3. Results"];
    const saved = {}, made = [];
    let wv, win, Z, reader, ir, idoc, paneWas, viewWas, who, pinWas = "";

    /** Three pages, a heading on each, and the three headings as the PDF's own outline. */
    function pdf() {
        const text = (font, y, size, t) => "BT /" + font + " " + size + " Tf 72 " + y + " Td (" + t + ") Tj ET\n";
        const o = [];
        o[1] = "<< /Type /Catalog /Pages 2 0 R /Outlines 11 0 R >>";
        o[2] = "<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>";
        NAMES.forEach((name, i) => {
            const c = text("F2", 720, 14, name) + text("F1", 698, 10, "Drops falling on soft solids spread, splash or bounce depending on the impact speed.");
            o[3 + i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R /F2 7 0 R >> >> /Contents " + (8 + i) + " 0 R >>";
            o[8 + i] = "<< /Length " + c.length + " >>\nstream\n" + c + "endstream";
            o[12 + i] = "<< /Title (" + name + ") /Parent 11 0 R" + (i ? " /Prev " + (11 + i) + " 0 R" : "") + (i < 2 ? " /Next " + (13 + i) + " 0 R" : "") + " /Dest [" + (3 + i) + " 0 R /XYZ 72 735 0] >>";
        });
        o[6] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        o[7] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        o[11] = "<< /Type /Outlines /First 12 0 R /Last 14 0 R /Count 3 >>";
        let body = "%PDF-1.4\n", x = "xref\n0 " + o.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < o.length; i++) { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += i + " 0 obj\n" + o[i] + "\nendobj\n"; }
        return body + x + "trailer\n<< /Size " + o.length + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    const tree = () => idoc.querySelector(".wv-outline-reader-view .wv-outline-list");
    const row = (title) => /** @type {any} */ (tree() && Array.from(tree().querySelectorAll(".wv-outline-row")).find((r) => r.querySelector(".wv-outline-label").textContent === title));
    const menu = () => idoc.getElementById("wv-bm-reader-ctxmenu");
    const press = (el, key) => { const w = el.ownerDocument.defaultView; el.dispatchEvent(new w.KeyboardEvent("keydown", w === win ? { key, bubbles: true, cancelable: true } : Cu.cloneInto({ key, bubbles: true, cancelable: true }, w))); };

    /** The user opens a paper's PDF, its pane beside it, and the Outline tab. */
    const openPDF = async () => {
        const item = await wvT.createItem("journalArticle", { title: "WV-TEST pane left open" });
        const path = PathUtils.join(PathUtils.tempDir, "wv-pane-left-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        made.push(item, att);
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "the PDF is open");
        win.ZoteroContextPane.collapsed = false;
        ir = Cu.waiveXrays(reader._internalReader);
        idoc = reader._iframeWindow.document;
        assert.isOk(await wvT.waitFor(() => { try { return ir._primaryView._iframeWindow.PDFViewerApplication.pdfViewer.pagesCount === 3 || null; } catch (e) { return null; } }, 30000), "its pages");
        ir.toggleSidebar(true);
        ir.setSidebarView("outline");
        assert.isOk(await wvT.waitFor(() => (NAMES.every((n) => row(n)) ? true : null), 30000), "its outline");
        assert.isAbove(win.document.getElementById("zotero-context-pane").getBoundingClientRect().width, 100, "fixture: the pane beside it is open");
    };
    const keysInPDF = async () => {
        row(NAMES[0]).click();
        row(NAMES[0]).focus();
        press(idoc.activeElement, "ArrowDown");
        assert.strictEqual(idoc.activeElement, row(NAMES[1]), "Down: the next line of the outline");
        press(idoc.activeElement, "ArrowUp");
        assert.strictEqual(idoc.activeElement, row(NAMES[0]), "Up: the one before");
        press(row(NAMES[0]), "ContextMenu");
        assert.isOk(await wvT.waitFor(() => menu(), 5000), "the menu key: the line's menu");
        // Escape with the focus in the page: Weavero listens there too.
        const page = ir._primaryView._iframeWindow.document;
        press(page.documentElement, "Escape");
        assert.isOk(await wvT.waitFor(() => !menu() || null, 5000), "Escape in the page closes it");
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTableOpen", "_wvPeopleCreate", "_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet"]) wvT.method(m);
        win = Zotero.getMainWindow(); Z = win.Zotero_Tabs;
        paneWas = !!win.ZoteroContextPane.collapsed;
        viewWas = Zotero.Prefs.get(VIEW, true);
        Zotero.Prefs.set(VIEW, "section", true);
        for (const m of ["_wvPeopleGet", "_wvPeopleGetText", "_wvOaGet"]) { saved[m] = Object.getOwnPropertyDescriptor(wv, m) || null; wv[m] = async () => { throw new Error("refused by the test"); }; }
        await wv._wvPeopleLoad();
        who = await wv._wvPeopleCreate("Marlow", "Ines");
        who.check = false;
        // A source has its line, and its link, once it gave something: ORCID gave the position.
        who.lines.push({ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" }, { fact: "position", value: "Professor", source: "orcid", status: "confirmed" });
        await wv._wvPeopleSave([who]);
        const det = () => /** @type {any} */ (win.document.querySelector("#zotero-item-pane item-details")), one = await wvT.createItem("journalArticle", { title: "WV-TEST pinned", abstractNote: "Drops spread. ".repeat(60).trim() });
        made.push(one);
        Z.select("zotero-pane");
        await win.ZoteroPane.selectItem(one.id);
        assert.isOk(await wvT.waitFor(() => (det() && det().item && det().item.id === one.id ? true : null), 8000), "the paper in the item pane");
        pinWas = det().pinnedPane || "";
        det().pinnedPane = "abstract";
        assert.strictEqual(det().pinnedPane, "abstract", "fixture: pinned");
        await openPDF();
        assert.strictEqual(det().pinnedPane, "abstract", "fixture: still pinned");
    });
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        try { win.ZoteroContextPane.collapsed = paneWas; } catch (e) {}
        try { /** @type {any} */ (win.document.querySelector("#zotero-item-pane item-details")).pinnedPane = pinWas; } catch (e) {}
        try { Z.select("zotero-pane"); } catch (e) {}
        try { if (who) await wv._wvPeopleRemove(who.id); } catch (e) {}
        for (const m of Object.keys(saved)) { if (saved[m]) Object.defineProperty(wv, m, saved[m]); else delete wv[m]; }
        if (viewWas === undefined) Zotero.Prefs.clear(VIEW, true); else Zotero.Prefs.set(VIEW, viewWas, true);
        await wvT.erase(...made.slice().reverse());
    });

    it("beside the open pane: the arrows and the menu key in the outline, Escape in the page", async function () { await keysInPDF(); });

    it("then Researchers, the PDF still open: Enter on a link opens it, the arrows go through the sources", async function () {
        wv._wvPeopleTabOpen(win, {});
        const root = () => wv._wvPeopleRootOf(win), q = (sel) => (root() ? root().querySelector(sel) : null);
        wv._wvPeopleTableOpen(win, who.id, false);
        const info = await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + who.id + "'] .wv-pp-actions [data-wv-pp-act='sources']"), 8000, 30);
        assert.isOk(info, "the researcher's page");
        info.click();
        const page = await wvT.waitFor(() => { const d = q(".wv-pp-main[data-wv-pp-ds='" + who.id + "']"); return d && d.querySelector("[data-wv-pp-ds-ready]") ? d : null; }, 8000, 30);
        assert.isOk(page, "its Data Sources");
        const link = page.querySelector("[data-wv-pp-ds-src='orcid'] [role='link']"), own = Object.getOwnPropertyDescriptor(wv, "_launchURL"), opened = [];
        assert.isOk(link, "fixture: the ORCID's link");
        wv._launchURL = (u) => opened.push(u);
        try { link.focus(); press(link, "Enter"); }
        finally { if (own) Object.defineProperty(wv, "_launchURL", own); else delete wv._launchURL; }
        assert.deepEqual(opened, ["https://orcid.org/0000-0002-1825-0097"], "Enter on the link");
        const tabs = /** @type {any[]} */ (Array.from(page.querySelectorAll("[data-wv-pp-ds-pick]")));
        assert.isAbove(tabs.length, 1, "fixture: the list of sources");
        tabs[0].click();
        tabs[0].focus();
        press(win.document.activeElement, "ArrowDown");
        assert.strictEqual(win.document.activeElement, tabs[1], "Down: the next source");
    });

    it("the PDF closed, another opened, the pane still open: the same keys", async function () {
        wvT.closeReaderTab(reader); reader = null;
        await openPDF();
        await keysInPDF();
    });
});
