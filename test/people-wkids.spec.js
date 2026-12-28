/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT, PathUtils, IOUtils */

// What Zotero does with an item's files, in a researcher's Publications (attrows140 cut 2, MJT 2026-12-22 16:34: "I should
// get the full functionalities to show the attachments for the items in my library"): the Attachments column as the items
// list's, the menu of an attachment and of a note, Find Full Text on a work without a file. Made-up names; the items go
// with the file. Zotero's functions that open something are replaced while it runs.

describe("Weavero — Researchers: a publication's Attachments column and the menus of its files", function () {
    this.timeout(120000);
    let wv, win, doc, rec, unroom, pdf, link, note, note2, snap, gone;
    const made = [], calls = [], undo = [];
    const DARK = "ui.systemUsesDarkTheme", COLS = "extensions.zotero.weavero.people.workColumns";
    const N = 6;
    const W = (i) => "W8817000" + String(i).padStart(3, "0");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const probe = () => wv._wvPeopleWtProbe(win) || { lines: [], ids: [] };
    const rowOf = (key) => doc.getElementById("wv-pp-wtbl-row-" + probe().lines.indexOf(key));
    const cell = (i) => rowOf(W(i)).querySelector(".cell.attach");
    const until = (fn, what) => wvT.waitFor(() => (fn() ? true : null), 8000, 30).then((v) => assert.isOk(v, what));
    /** The list at rest: a save of Zotero's draws it again a little later, and the row a case had is replaced meanwhile. */
    async function rest() {
        let calm = 0;
        const busy = () => !!((wv._wvRefsPending && wv._wvRefsPending.size) || wv._wvRefsFlushT || wv._wvPpLibT || wv._wvPpLibBuilding || wv._wvPpRenderPending) || !rowOf(note.id);
        await until(() => (calm = busy() ? 0 : calm + 1) >= 10, "the list at rest");
    }
    const mouse = (el, type, o = {}) => el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o)));
    const select = (key, o) => { const e = rowOf(key); mouse(e, "mousedown", o); mouse(e, "mouseup", o); };
    const swap = (o, k, fn) => { const had = o[k]; o[k] = fn; undo.push(() => { o[k] = had; }); };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "wkids") : ""; } catch (e) { return ""; } };
    const acts = (m) => Array.from(m.children).map((x) => (x.localName === "menuseparator" ? "-" : x.getAttribute("data-wv-pp-wkmenu")));
    const item = (m, act) => m.querySelector("[data-wv-pp-wkmenu='" + act + "']");
    const doCommand = (el) => el.dispatchEvent(new win.Event("command", { bubbles: true }));
    /** The menu of the rows selected, as a right-click opens it; hidden and handed back. */
    async function menu(id = "wv-pp-wkid-menu") {
        const old = doc.getElementById(id);
        if (old) old.remove();
        wv._wvPeopleWtContext(win, 40, 40);
        const m = await wvT.waitFor(() => { const e = doc.getElementById(id); return e && e.childElementCount ? e : null; }, 5000, 30);
        assert.isOk(m, "the menu " + id);
        try { m.hidePopup(); } catch (e) {}
        return m;
    }

    async function png(name) {
        const dir = outDir();
        if (!dir) return;
        const r = q(".wv-pp-bpane").getBoundingClientRect();
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 520)), 1, "white");
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }

    async function paper(i) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", "WV-TEST wk work " + i); it.setField("DOI", "10.5555/wv-wk-" + i); it.setField("date", String(2030 - i));
        it.setCreators([{ creatorType: "author", lastName: "Filer", firstName: "Fay" }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function file(parent, name) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-wk-" + parent.id);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const path = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = "application/pdf";
        await att.saveTx();
        return att;
    }
    async function noteOn(parent, html) {
        const n = new Zotero.Item("note");
        n.libraryID = parent.libraryID; n.parentID = parent.id;
        n.setNote(html);
        await n.saveTx();
        return n;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPpAttCell", "_wvPpKidMenu", "_wvPpFindEntry", "_wvPeopleWtContext", "_wvPeopleWtSortSet"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        unroom = await wvT.room(win, 1500, 1100);
        Services.prefs.clearUserPref(COLS);
        // 1: a PDF with an annotation, a note, a web link; 2: a snapshot; 3: nothing; 4: a PDF whose file is gone;
        // 5: notes alone; 6: not in the library.
        made.length = 0;   // a rerun alone starts here again: not the first pass's papers, which are erased
        const one = await paper(1);
        pdf = await file(one, "Filer.pdf");
        link = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wv-wk", parentItemID: one.id, title: "Web page" });
        note = await noteOn(one, "<p>First note</p>");
        const ann = new Zotero.Item("annotation");
        ann.libraryID = one.libraryID; ann.parentID = pdf.id;
        ann.annotationType = "highlight"; ann.annotationText = "a sentence"; ann.annotationColor = "#ffd400"; ann.annotationPageLabel = "1";
        ann.annotationSortIndex = "00000|000001|00000"; ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await ann.saveTx();
        const page = PathUtils.join(PathUtils.tempDir, "wv-wk-page.html");
        await IOUtils.writeUTF8(page, "<html><body>saved</body></html>");
        snap = await /** @type {any} */ (Zotero.Attachments).importSnapshotFromFile({ file: Zotero.File.pathToFile(page), url: "https://example.org/s", title: "Snapshot", contentType: "text/html", charset: "utf-8", parentItemID: (await paper(2)).id });
        await paper(3);
        const four = await paper(4);
        gone = await file(four, "gone.pdf");
        await IOUtils.remove(gone.getFilePath());
        four.clearBestAttachmentState();
        note2 = await noteOn(await paper(5), "<p>Alone</p>");
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Filer", "Fay");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [];
        for (let i = 1; i <= N; i++) works.push({ id: W(i), doi: "10.5555/wv-wk-" + i, title: "WV-TEST wk work " + i, year: 2030 - i, venue: "Journal of Examples", authors: ["Fay Filer"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T16:40:00.000Z", raw: {}, works, worksCount: N });
        await wv._wvPeopleLibIndexBuild();
        const zp = win.ZoteroPane;
        swap(zp, "viewItems", async (its, _e, o) => { calls.push(["view", its.map((x) => x.id), !!(o && o.forceAlternateWindowBehavior)]); });
        swap(zp, "viewAttachment", async (ids) => { calls.push(["link", ids]); });
        swap(zp, "showItemsInFilesystem", async (its) => { calls.push(["file", its.map((x) => x.id)]); });
        swap(zp, "selectItems", async (ids) => { calls.push(["lib", ids]); return true; });
        swap(Zotero.Attachments, "addAvailableFiles", async (its) => { calls.push(["find", its.map((x) => x.id)]); });
        swap(Zotero.FullText, "indexItems", async (ids) => { calls.push(["index", ids]); });
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => probe().lines.length === N && rowOf(W(1)) && cell(1), "their page, every publication");
        rowOf(W(1)).querySelector(".wv-pp-wtw").dispatchEvent(new win.MouseEvent("mouseup", { bubbles: true, button: 0, view: win }));
        await until(() => probe().lines.includes(pdf.id), "work 1 open");
    });

    // A case that fails may have opened a real menu: left open, the next file's cases read it (pin-name-item-tab.spec.js, dev.350).
    afterEach(function () {
        for (const p of doc.querySelectorAll("popupset > menupopup")) { if (p.state === "open" || p.state === "showing") p.hidePopup(); }
    });

    after(async function () {
        for (const fn of undo.reverse()) fn();
        for (const p of [DARK, COLS]) { try { Services.prefs.clearUserPref(p); } catch (e) {} }
        for (const id of ["wv-pp-wkid-menu", "wv-pp-wmulti-menu"]) { const m = doc.getElementById(id); if (m) m.remove(); }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the column: the best attachment's icon and Zotero's words, faded when its file is missing, nothing without a file", async function () {
        await until(() => [1, 2, 3, 4, 5].every((i) => cell(i).getAttribute("data-wv-pp-att")), "every row looked at");
        const of = (i) => { const ic = cell(i).querySelector(".attachment-type"); return [cell(i).getAttribute("data-wv-pp-att"), ic ? ic.getAttribute("data-item-type") : "", cell(i).getAttribute("title") || ""]; };
        const S = (k) => Zotero.getString("pane.item.attachments." + k);
        assert.deepEqual(of(1), ["pdf", "attachmentPDF", S("hasPDF")]);
        assert.deepEqual(of(2), ["snapshot", "attachmentSnapshot", S("hasSnapshot")]);
        assert.deepEqual(of(3), ["none", "", ""]);
        assert.deepEqual(of(4), ["pdf missing", "attachmentPDF", S("hasPDF")]);
        assert.deepEqual(of(5), ["none", "", ""]);
        assert.isNull(cell(6).firstChild, "not in the library");
        assert.isBelow(Number(win.getComputedStyle(cell(4).firstChild).opacity), 0.6, "faded");
        assert.notStrictEqual(win.getComputedStyle(cell(1).firstChild).backgroundImage, "none", "its icon is drawn");
        const mid = (e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; };
        const head = q(".wv-pp-wthattach");
        assert.approximately(mid(head), mid(cell(1).firstChild), 0.5, "the clip over the icons");
        assert.approximately(cell(1).getBoundingClientRect().width, 32, 1, "Zotero's width");
    });

    it("sorted: PDF, snapshot, a missing file, then none; again: the other way", async function () {
        wv._wvPeopleWtSortSet(win, "attach", 1);
        await until(() => probe().ids.slice(0, 3).join() === [W(1), W(2), W(4)].join(), "PDF, snapshot, missing first");
        wv._wvPeopleWtSortSet(win, "attach", -1);
        await until(() => probe().ids.slice(-3).join() === [W(4), W(2), W(1)].join(), "last");
        wv._wvPeopleWtSortSet(win, "year", -1);
        await until(() => probe().ids[0] === W(1), "back");
    });

    it("the menu of a PDF: Zotero's entries, each on this file; nothing that deletes", async function () {
        select(pdf.id);
        const m = await menu();
        assert.deepEqual(acts(m), ["open", "open-other", "file", "-", "show-lib", "-", "note", "-", "reindex"]);
        for (const e of m.querySelectorAll("menuitem")) assert.isOk(e.getAttribute("label"), e.getAttribute("data-wv-pp-wkmenu") + " has its words");
        assert.match(item(m, "open").getAttribute("label"), /PDF/);
        assert.notStrictEqual(item(m, "open").getAttribute("label"), item(m, "open-other").getAttribute("label"));
        calls.length = 0;
        for (const a of ["open", "open-other", "file", "show-lib", "reindex"]) doCommand(item(m, a));
        await until(() => calls.length === 5, "five calls");
        assert.deepEqual(calls, [["view", [pdf.id], false], ["view", [pdf.id], true], ["file", [pdf.id]], ["lib", [pdf.id]], ["index", [[pdf.id]][0]]]);
    });

    it("Add Note from Annotations: a note beside the file, shown under the work", async function () {
        select(pdf.id);
        const m = await menu();
        const had = made[0].getNotes().length;
        doCommand(item(m, "note"));
        await until(() => made[0].getNotes().length === had + 1, "one more note on the paper");
        const id = made[0].getNotes().find((x) => x !== note.id);
        // Zotero saves the note, then its text (editorInstance.js createNoteFromAnnotations). It lists the note on the paper
        // (item.js, _saveData) before it registers the note's object (dataObject.js, _finalizeSave): a lookup in between
        // makes a second object, which never gets the text. So the object is asked for anew each time, and one whose note
        // is not loaded yet is not an answer.
        const words = () => { const n = /** @type {any} */ (Zotero.Items.get(id)); return n && n._loaded.note ? n.getNote() : ""; };
        await until(() => words().includes("a sentence"), "the annotation's words in it");
        await until(() => probe().lines.includes(id), "its row");
        await rest();
    });

    it("the menus of a note, a web link, a snapshot; two files at once", async function () {
        select(note.id);
        assert.deepEqual(acts(await menu()), ["open", "open-other", "-", "show-lib"]);
        select(link.id);
        const m = await menu();
        assert.deepEqual(acts(m), ["online", "-", "show-lib"]);
        calls.length = 0;
        doCommand(item(m, "online"));
        assert.deepEqual(calls, [["link", [link.id]]]);
        select(pdf.id);
        select(note.id, { ctrlKey: true, metaKey: Zotero.isMac });
        const two = await menu();
        assert.deepEqual(acts(two), ["open", "open-other", "file", "-", "show-lib"]);
        calls.length = 0;
        doCommand(item(two, "open"));
        await until(() => calls.length === 1, "one call");
        assert.sameMembers(calls[0][1], [pdf.id, note.id]);
        void snap; void note2;
    });

    it("Find Full Text: on a work with a DOI and no file, not on one with its PDF", function () {
        const entry = (i) => { const pop = doc.createXULElement("menupopup"); wv._wvPpFindEntry(doc, pop, [made[i - 1].id]); return item(pop, "find"); };
        assert.isNull(entry(1), "it has its PDF");
        const e = entry(3);
        assert.strictEqual(e.getAttribute("label"), Zotero.getString("pane.items.menu.findAvailableFile"));
        calls.length = 0;
        doCommand(e);
        assert.deepEqual(calls, [["find", [made[2].id]]]);
    });

    it("on the work's own menu, a right-click away", async function () {
        const pops = [];
        const had = wv._wvRowMenu;
        wv._wvRowMenu = (_c, ids, _el, o) => { const p = doc.createXULElement("menupopup"); if (o.tail) o.tail(p); pops.push([ids, acts(p)]); };
        try { select(W(3)); wv._wvPeopleWtContext(win, 40, 40); }
        finally { wv._wvRowMenu = had; }
        assert.deepEqual(pops, [[[made[2].id], ["-", "find"]]]);
    });

    if (outDir()) it("pictures: light and dark, wide and 1000 px", async function () {
        for (const w of [1500, 1000]) {
            win.resizeTo(w, 1100);
            for (const dark of [false, true]) {
                Services.prefs.setIntPref(DARK, dark ? 1 : 0);
                await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
                select(pdf.id);
                await wvT.sleep(400);   // fixed-wait: the pane's elements and the icons, for a picture.
                await png("w" + w + "-" + (dark ? "dark" : "light"));
            }
        }
    });
});
