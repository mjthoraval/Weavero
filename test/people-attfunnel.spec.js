/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT, PathUtils, IOUtils */

// The Publications funnel's filters on what is below a paper (attfunnel140; MJT 2026-12-22 17:26, 19:20): attachments, notes
// and annotations, with the items list funnel's own tiles, words and chips; several filters on annotations hold on the same
// annotation; a paper kept opens on its matching rows. Read only, and read only when asked. Made-up names.

describe("Weavero — Researchers: the Publications funnel on attachments, notes and annotations", function () {
    this.timeout(180000);
    let wv, win, doc, rec, unroom;
    const made = [], A = {}, F = {};
    const DARK = "ui.systemUsesDarkTheme", HIDE = "hideContextAnnotationRows";
    const N = 40;
    const W = (i) => "W8816000" + String(i).padStart(3, "0");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const lines = () => (wv._wvPeopleWtProbe(win) || { lines: [] }).lines;
    const works = () => (wv._wvPeopleWtProbe(win) || { ids: [] }).ids.slice().sort();
    const rowOf = (key) => doc.getElementById("wv-pp-wtbl-row-" + lines().indexOf(key));
    const until = (fn, what) => wvT.waitFor(() => (fn() ? true : null), 8000, 30).then((v) => assert.isOk(v, what));
    const popup = () => doc.getElementById("wv-pp-wfilter-popup");
    const tile = (k, v) => popup().querySelector("[data-wv-pp-wfkey='" + k + "'][data-wv-pp-wfval='" + v + "']");
    const tiles = (k) => Array.from(popup().querySelectorAll("[data-wv-pp-wfkey='" + k + "']")).map((b) => b.getAttribute("data-wv-pp-wfval"));
    const tip = (b) => (b.getAttribute("aria-label") || b.title).replace(/[⁨⁩]/g, "");
    const press = (b, alt) => b.dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: !!alt }));
    const twist = (k) => { const t = rowOf(k).querySelector(".wv-pp-wtw"); for (const m of ["mousedown", "mouseup"]) t.dispatchEvent(new win.MouseEvent(m, { bubbles: true, cancelable: true, button: 0, view: win })); };
    const search = (s) => { const e = q("[data-wv-pp-wsearch]"); e.value = s; e.dispatchEvent(new win.Event("input", { bubbles: true })); };
    const chip = (k) => { const c = q("[data-wv-pp-wfactive] [data-wv-pp-wfkey='" + k + "']"); return c ? Array.from(c.querySelectorAll(".wv-chip-seg:not(.wv-chip-remove)")).map((x) => x.textContent) : null; };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "attfunnel") : ""; } catch (e) { return ""; } };
    const openFunnel = async () => {
        await until(() => q("[data-wv-pp-wfunnel]"), "the funnel");
        if (!popup()) q("[data-wv-pp-wfunnel]").click();
        await until(() => popup() && popup().querySelector("[data-wv-pp-fsec='annotations']"), "the annotations' section");
    };
    const clear = async () => {
        if (popup()) wv._wvPeopleWorksFunnelClose(win);
        const c = q("[data-wv-pp-wfclear-all]");
        if (c) c.click();
        if (q("[data-wv-pp-wsearch]").value) search("");
        await until(() => works().length === N && lines().length === N, "every paper, closed");
    };

    async function png(name) {
        const dir = outDir();
        if (!dir) return;
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(0, 0, win.innerWidth, win.innerHeight), 1, "white");
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }
    async function file(parent, title, epub) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-af-" + parent.id + "-" + title.length);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const path = PathUtils.join(dir, title + (epub ? ".epub" : ".pdf"));
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = epub ? "application/epub+zip" : "application/pdf";
        att.setField("title", title);
        await att.saveTx();
        return att;
    }
    function annotNew(att, type, text, comment, sort, color, tags) {
        const a = new Zotero.Item("annotation");
        a.libraryID = att.libraryID; a.parentID = att.id;
        a.annotationType = type;
        if (text) a.annotationText = text;
        if (comment) a.annotationComment = comment;
        a.annotationColor = color; a.annotationPageLabel = "1";
        const epub = att.attachmentContentType === "application/epub+zip";   // its own sort index and position
        a.annotationSortIndex = String(sort).padStart(5, "0") + (epub ? "|00000001" : "|000001|00000");
        a.annotationPosition = JSON.stringify(epub ? { type: "FragmentSelector", conformsTo: "http://www.idpf.org/epub/linking/cfi/epub-cfi.html", value: "epubcfi(/6/4!/4/2)" } : { pageIndex: 0, rects: [[10, 10, 60, 20]] });
        for (const t of tags || []) a.addTag(t);
        return a;
    }
    const annot = async (...o) => { const a = annotNew(...o); await a.saveTx(); return a; };
    const paper = async (i) => {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", "WV-TEST af work " + i); it.setField("DOI", "10.5555/wv-af-" + i); it.setField("date", String(2030 - i));
        it.setCreators([{ creatorType: "author", lastName: "Sifter", firstName: "Sana" }]);
        await it.saveTx();
        made.push(it);
        return it;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPkRead", "_wvPkApply", "_wvPeopleWorksFunnelClose", "_wvPeopleWtProbe"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        unroom = await wvT.room(win, 1500, 1100);
        Services.prefs.clearUserPref("extensions.zotero.weavero.people.workColumns");
        const [p1, p2, p3, p4] = [await paper(1), await paper(2), await paper(3), await paper(4)];
        F.main = await file(p1, "Main text"); F.extra = await file(p1, "Extra", true); F.only = await file(p2, "Only file"); F.last = await file(p4, "Last file");
        // Paper 1 has a yellow one and, apart from it, one with a comment; paper 4 a yellow one with a comment.
        A.yellow = await annot(F.main, "highlight", "the lamella rises", "", 1, "#ffd400", ["wv-af-alpha"]);
        A.blue = await annot(F.main, "underline", "the film thins", "compare", 2, "#2ea8e5", ["wv-af-alpha", "wv-af-beta"]);
        A.green = await annot(F.extra, "note", "", "remember this", 1, "#5fb236");
        A.red = await annot(F.only, "highlight", "a second paper", "zebra", 1, "#ff6666");
        A.both = await annot(F.last, "highlight", "a last paper", "zebra too", 1, "#ffd400");
        const note = new Zotero.Item("note");
        note.libraryID = p1.libraryID; note.parentID = p1.id; note.setNote("<p>WV-TEST af note</p>");
        await note.saveTx();
        F.note = note;
        F.link = await Zotero.Attachments.linkFromURL({ url: "https://example.org/af", parentItemID: p3.id, title: "A page", contentType: "text/html" });
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Sifter", "Sana");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const ws = [];
        for (let i = 1; i <= N; i++) ws.push({ id: W(i), doi: "10.5555/wv-af-" + i, title: "WV-TEST af work " + i, year: 2030 - i, venue: "Journal of Examples " + (i % 3), authors: ["Sana Sifter"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, works: ws, worksCount: N });
        await wv._wvPeopleLibIndexBuild();
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); Zotero.Prefs.clear(HIDE); } catch (e) {}
        try { delete wv._wvPkRead; } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });
    afterEach(async function () { try { Zotero.Prefs.clear(HIDE); if (q("[data-wv-pp-wsearch]")) await clear(); } catch (e) {} });

    it("a page looked at reads nothing below its papers; the funnel opened reads them once, all together", async function () {
        const real = wv._wvPkRead;
        let n = 0;
        const by = [];
        wv._wvPkRead = function (rows) { n++; by.push(String(new Error().stack).split("\n").slice(1, 5).join(" < ")); assert.lengthOf(rows, N); return real.call(this, rows); };
        try {
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            await until(() => lines().length === N && rowOf(W(1)) && rowOf(W(1)).querySelector(".wv-pp-wtw"), "their page");
            // The libraries read again after the papers were made draw the page anew, its list too: over before the reads are counted.
            await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending && !wv._wvPaT && q("[data-wv-pp-wfunnel]") && lines().length === N && rowOf(W(1)), "at rest");
            assert.strictEqual(n, 0, "nothing read");
            await openFunnel();
            assert.strictEqual(n, 1, by.join(" | "));
            press(tile("acolor", "#ffd400"));
            await until(() => works().length === 2, "filtered");
            assert.strictEqual(n, 1, "not again for a filter: " + by.join(" | "));
        }
        finally { delete wv._wvPkRead; }
    });

    it("the annotations' section comes right after the first line, with the items list's colors, types and Has Comment in its order; a value no paper has is left out; the counts are papers", async function () {
        await openFunnel();
        const secs = Array.from(popup().children).map((e) => e.getAttribute("data-wv-pp-fsec") || e.className);
        assert.strictEqual(secs[1], "wv-pp-fline");
        assert.strictEqual(secs[2], "annotations");
        const known = (defs, has) => defs.map((d) => d.value).filter((v) => has.includes(v));
        assert.deepEqual(tiles("acolor"), known(wv._ANNOTATION_COLORS, ["#ffd400", "#2ea8e5", "#5fb236", "#ff6666"]));
        assert.deepEqual(tiles("atype"), known(wv._ANNOTATION_TYPES, ["highlight", "underline", "note"]));
        assert.deepEqual(tiles("acomment"), ["yes"]);
        assert.deepEqual(tiles("atag").sort(), ["wv-af-alpha", "wv-af-beta"]);
        assert.deepEqual(tiles("aauthor"), [], "one author at most: no choice");
        const label = (defs, v) => defs.find((d) => d.value === v).label;
        assert.strictEqual(tip(tile("acolor", "#ffd400")), label(wv._ANNOTATION_COLORS, "#ffd400") + " (2)");
        assert.strictEqual(tip(tile("atype", "highlight")), label(wv._ANNOTATION_TYPES, "highlight") + " (3)");
        assert.strictEqual(tip(tile("acomment", "yes")), "Has Comment (3)");
        // The two papers' kinds of files; the note and the files beside Has Annotations.
        assert.deepEqual(tiles("kfile"), known(wv._ATTACHMENT_FILE_TYPES, ["attachmentPDF", "attachmentEPUB", "attachmentWebLink"]));
        assert.strictEqual(tip(tile("kfile", "attachmentPDF")), "PDF (3)");
        assert.strictEqual(tip(tile("khasfile", "yes")), "Has Attachment File (3)");
        assert.strictEqual(tip(tile("knote", "yes")), "Item Note (1)");
        const top = tile("ann", "yes").getBoundingClientRect().top;
        for (const k of ["khasfile", "knote"]) assert.closeTo(tile(k, "yes").getBoundingClientRect().top, top, 0.5, k + " on the first line");
        // The panel's own drawings, 16 px.
        for (const b of [tile("acolor", "#ffd400"), tile("atype", "note"), tile("acomment", "yes"), tile("kfile", "attachmentPDF"), tile("knote", "yes")]) {
            const r = b.firstElementChild.getBoundingClientRect();
            assert.closeTo(r.width, 16, 0.5); assert.closeTo(r.height, 16, 0.5);
        }
        assert.isOk(tile("acolor", "#ffd400").querySelector("svg.wv-swatch-native"));
        // Nothing sticks out of the popup.
        const pr = popup().getBoundingClientRect();
        for (const b of popup().querySelectorAll(".wv-filter-opt")) assert.isAtMost(b.getBoundingClientRect().right, pr.right - 4, b.getAttribute("data-wv-pp-wfval"));
    });

    it("yellow and with a comment is one annotation that is both; the paper opens on it, and closes when the filter goes", async function () {
        await openFunnel();
        press(tile("acolor", "#ffd400"));
        await until(() => rowOf(A.yellow.id) && rowOf(A.both.id), "both papers, open on the yellow ones");
        assert.deepEqual(works(), [W(1), W(4)]);
        assert.notInclude(lines(), A.blue.id, "the others stay hidden");
        assert.strictEqual(rowOf(W(1)).querySelector("[data-wv-pp-wannots]").textContent, "3", "the column keeps the full count");
        press(tile("acomment", "yes"));
        await until(() => works().length === 1, "one left");
        assert.deepEqual(lines(), [W(4), F.last.id, A.both.id]);
        assert.deepEqual(chip("acolor"), ["Annotation Color", "is", wv._ANNOTATION_COLORS[0].label], "the items list's chip");
        assert.isOk(q("[data-wv-pp-wfactive] [data-wv-pp-wfkey='acolor'] svg.wv-swatch-native"));
        assert.deepEqual(chip("acomment"), ["Has Comment", "is"]);
        press(tile("acomment", "yes")); press(tile("acolor", "#ffd400"));
        await until(() => lines().length === N, "all back, closed");
    });

    it("a paper opened by hand shows its matches alone, a file without one has no arrow; with Show Non-Matching Annotations, all of them", async function () {
        twist(W(1));
        await until(() => rowOf(A.blue.id), "open");
        await openFunnel();
        press(tile("acolor", "#ffd400"));
        await until(() => works().length === 2 && !lines().includes(A.blue.id), "its yellow one alone");
        assert.include(lines(), A.yellow.id);
        assert.include(lines(), F.extra.id, "its other file stays");
        assert.isNull(rowOf(F.extra.id).querySelector(".wv-pp-wtw > span"), "with nothing to open");
        assert.isTrue(rowOf(F.note.id).classList.contains("wv-pp-wdim"), "greyed, as when searched");
        Zotero.Prefs.set(HIDE, false);
        press(tile("acolor", "#ffd400")); press(tile("acolor", "#ffd400"));
        await until(() => lines().includes(A.yellow.id) && lines().includes(A.blue.id), "the others too");
        Zotero.Prefs.clear(HIDE);
        await clear().catch(() => {});
        if (lines().includes(F.main.id)) twist(W(1));
        await until(() => lines().length === N, "closed");
    });

    it("Alt+click hides: such an annotation does not count, and a paper left with none goes", async function () {
        await openFunnel();
        press(tile("acolor", "#ffd400"), true);
        await until(() => works().length === 2, "paper 1 by its others, paper 2");
        assert.deepEqual(works(), [W(1), W(2)]);
        assert.deepEqual(chip("acolor"), ["Annotation Color", "is not", wv._ANNOTATION_COLORS[0].label]);
        press(tile("acolor", "#ffd400"), true);
        press(tile("knote", "yes"), true);
        await until(() => works().length === N - 1, "those without a note");
        assert.notInclude(works(), W(1));
        press(tile("knote", "yes"), true);
        press(tile("khasfile", "yes"), true);
        await until(() => works().length === N - 3, "those without a file");
    });

    it("tags are all of those chosen; a file type opens the paper on its files; a note on the note", async function () {
        await openFunnel();
        press(tile("atag", "wv-af-alpha"));
        await until(() => rowOf(A.yellow.id) && rowOf(A.blue.id), "both");
        press(tile("atag", "wv-af-beta"));
        await until(() => rowOf(A.blue.id) && !lines().includes(A.yellow.id), "the one with both tags");
        await clear(); await openFunnel();
        press(tile("kfile", "attachmentEPUB"));
        await until(() => lines().includes(F.extra.id), "the EPUB's paper, open");
        assert.deepEqual(works(), [W(1)]);
        assert.isFalse(rowOf(F.extra.id).classList.contains("wv-pp-wdim"));
        assert.isTrue(rowOf(F.main.id).classList.contains("wv-pp-wdim"));
        await clear(); await openFunnel();
        press(tile("knote", "yes"));
        await until(() => lines().includes(F.note.id), "the note's paper");
        assert.isFalse(rowOf(F.note.id).classList.contains("wv-pp-wdim"));
    });

    it("with the search: the word and the color are one annotation's", async function () {
        await openFunnel();
        press(tile("acolor", "#ffd400"));
        await until(() => works().length === 2, "yellow");
        search("zebra");
        await until(() => works().length === 1 && rowOf(A.both.id), "the yellow one that says it");
        assert.deepEqual(lines(), [W(4), F.last.id, A.both.id]);
        search("thins");
        await until(() => works().length === 0, "the blue one says that, not the yellow one");
    });

    it("an annotation changed while a filter is on: the list and the tiles follow", async function () {
        await openFunnel();
        press(tile("acolor", "#ff6666"));
        await until(() => works().length === 1 && rowOf(A.red.id), "the red one");
        A.blue.annotationColor = "#ff6666"; await A.blue.saveTx();
        try {
            await until(() => works().length === 2 && rowOf(A.blue.id), "the one just made red");
            assert.match(tip(tile("acolor", "#ff6666")), /\(2\)$/);
            assert.isNull(tile("acolor", "#2ea8e5"), "no blue one is left");
        }
        finally { A.blue.annotationColor = "#2ea8e5"; await A.blue.saveTx(); }
        await until(() => works().length === 1, "and back");
    });

    it("the page drawn again keeps the filter and what it opened; the Publications window has the same funnel", async function () {
        await openFunnel();
        press(tile("acolor", "#ff6666"));
        await until(() => rowOf(A.red.id), "open on it");
        wv._wvPeopleTabRender(win);
        await until(() => works().length === 1 && rowOf(A.red.id) && !doc.querySelector("[data-wv-pp-held]"), "still");
        await clear();
        const w = wv._wvPpPopOpen(win);
        try {
            const pl = () => (wv._wvPeopleWtProbe(w) || { lines: [] }).lines;
            await until(() => pl().length === N && w.document.querySelector("[data-wv-pp-wfunnel]"), "its table");
            w.document.querySelector("[data-wv-pp-wfunnel]").click();
            const t = () => w.document.querySelector("#wv-pp-wfilter-popup [data-wv-pp-wfkey='acolor'][data-wv-pp-wfval='#5fb236']");
            await until(t, "its tiles");
            const g = w.document.querySelector("#wv-pp-wfilter-popup .wv-filter-or-inline");
            assert.strictEqual(w.getComputedStyle(g).display, "flex", "laid out there too");
            t().dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
            await until(() => pl().includes(A.green.id), "filtered there");
            t().dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
            await until(() => pl().length === N, "and back");
            const pop = w.document.getElementById("wv-pp-wfilter-popup"), f = w.document.querySelector("[data-wv-pp-wfunnel]");
            wv._wvPpPopDraw(win);
            await until(() => { const b = w.document.querySelector("[data-wv-pp-wfunnel]"); return b && b !== f && b.getAttribute("aria-expanded") === "true"; }, "drawn again there, still open");
            assert.strictEqual(w.document.getElementById("wv-pp-wfilter-popup"), pop);
            await until(() => pl().length === N, "every paper there");
        }
        finally { w.close(); }
        await until(() => !wv._wvPpPopOf(win) && lines().length === N, "back on the page");
    });

    it("the page drawn again leaves the funnel open, where it was, with its scroll and focus; it is the new list's; another researcher's page and the tab closed close it", async function () {
        const button = () => q("[data-wv-pp-wfunnel]");
        const at = () => { const r = popup().getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round); };
        const o = await wv._wvPeopleCreate("Otherone", "Olga");
        o.check = false;
        await wv._wvPeopleSave([o]);
        win.resizeTo(1500, 700);
        try {
            await wvT.sleep(300);   // fixed-wait: the window's change.
            await openFunnel();
            const was = popup(), f = button(), t = tile("atag", "wv-af-beta");
            t.focus({ preventScroll: true });
            was.scrollTop = 30;
            assert.strictEqual(was.scrollTop, 30, "it scrolls");
            const place = at();
            wv._wvPeopleTabRender(win);
            assert.strictEqual(popup(), was, "left there at once");
            await until(() => button() && button() !== f && button().getAttribute("aria-expanded") === "true", "the new list's");
            await wvT.sleep(300);   // fixed-wait: what is read below the new list, and the split's frame.
            assert.strictEqual(popup(), was);
            assert.strictEqual(was.scrollTop, 30, "its scroll");
            assert.deepEqual(at(), place, "its place");
            assert.strictEqual(doc.activeElement, tile("atag", "wv-af-beta"), "its focus");
            press(tile("acolor", "#ff6666"));
            await until(() => works().length === 1 && rowOf(A.red.id), "a tile filters the new list");
            // With a filter on too, and twice in a row.
            wv._wvPeopleTabRender(win); wv._wvPeopleTabRender(win);
            await until(() => button() && button().getAttribute("aria-expanded") === "true" && works().length === 1, "again");
            assert.strictEqual(tile("acolor", "#ff6666").dataset.selected, "true");
            button().click();
            assert.isNull(popup(), "the funnel's button closes it");
            await openFunnel();
            wv._wvPeopleTabOpen(win, { personID: o.id });
            await until(() => !popup(), "another researcher's page");
            await wvT.sleep(300);   // fixed-wait: nothing brings it back.
            assert.isNull(popup());
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            await until(() => button() && lines().length > 0, "their page again");
            await clear();
            await openFunnel();
            wv._wvPeopleTabClose(win);
            assert.isNull(popup(), "the tab closed");
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            await until(() => button() && lines().length === N, "open for the next");
        }
        finally {
            win.resizeTo(1500, 1100);
            await wv._wvPeopleRemove(o.id);
        }
    });

    it("many tags stay in a box half as tall as the other lists' and scroll there", async function () {
        const a = annotNew(F.only, "highlight", "many tags", "", 9, "#ff6666", Array.from({ length: 16 }, (_x, i) => "wv-af-a rather long tag, number " + i));
        await a.saveTx();
        try {
            await openFunnel();
            await until(() => tiles("atag").length === 18, "every tag");
            const box = tile("atag", "wv-af-alpha").closest(".wv-filter-options");
            const max = (e) => parseFloat(win.getComputedStyle(e).maxHeight);
            assert.strictEqual(max(box), max(tile("acolor", "#ffd400").closest(".wv-filter-options")) / 2);
            assert.isAtMost(box.getBoundingClientRect().height, max(box) + 1);
            assert.isAbove(box.scrollHeight, box.clientHeight + 20, "the others by scrolling");
        }
        finally { wv._wvPeopleWorksFunnelClose(win); await wvT.erase(a); }
        await until(() => works().length === N, "at rest");
    });

    if (outDir()) it("pictures and the time of 400 papers and 5,000 annotations", async function () {
        this.timeout(400000);
        const COLORS = wv._ANNOTATION_COLORS.map((d) => d.value), TYPES = ["highlight", "underline", "note", "text", "image", "ink"];
        // Many colors and tags on the papers of the page.
        const more = [];
        for (let i = 0; i < 27; i++) {
            const t = TYPES[i % 6], a = annotNew(F.only, t, /line|light/.test(t) ? "words " + i : "", i % 2 ? "said " + i : "", 10 + i, COLORS[i % COLORS.length], ["wv-af-tag " + "abcdefghijklmnopqrstuvwxyz0"[i], "wv-af-long tag name, number " + (i % 7)]);
            if (t === "ink") a.annotationPosition = JSON.stringify({ pageIndex: 0, width: 1, paths: [[10, 10, 20, 20]] });
            if (t === "text") a.annotationPosition = JSON.stringify({ pageIndex: 0, fontSize: 12, rotation: 0, rects: [[10, 10, 60, 20]] });
            await a.saveTx();
            more.push(a);
        }
        try {
            for (const [theme, dark] of [["light", 0], ["dark", 1]]) {
                Services.prefs.setIntPref(DARK, Number(dark));
                for (const [w, h] of [[1500, 1100], [820, 700]]) {
                    win.resizeTo(w, h);
                    await wvT.sleep(600);   // fixed-wait: the theme's and the window's change.
                    await openFunnel();
                    await until(() => tiles("acolor").length === COLORS.length, "every color");
                    await png("many-" + w + "-" + theme);
                    press(tile("acolor", "#ffd400")); press(tile("acomment", "yes")); press(tile("atype", "note"), true);
                    await until(() => q("[data-wv-pp-wfkey='atype']"), "the chips");
                    await wvT.sleep(400);   // fixed-wait: the rows read, the twisties' turn.
                    await png("on-" + w + "-" + theme);
                    const f = q("[data-wv-pp-wfunnel]");
                    wv._wvPeopleTabRender(win);
                    await until(() => { const b = q("[data-wv-pp-wfunnel]"); return b && b !== f && popup() && b.getAttribute("aria-expanded") === "true"; }, "kept");
                    await wvT.sleep(400);   // fixed-wait: the rows read.
                    await png("kept-" + w + "-" + theme);
                    wv._wvPeopleWorksFunnelClose(win);
                    await png("list-" + w + "-" + theme);
                    await clear();
                }
            }
        }
        finally { Services.prefs.clearUserPref(DARK); await wvT.erase(...more); }
        const ids = [];
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 400; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = Zotero.Libraries.userLibraryID; it.setField("title", "WV-TEST af many " + i);
                await it.save({ skipNotifier: true }); made.push(it);
                const f = new Zotero.Item("attachment");
                f.libraryID = it.libraryID; f.parentID = it.id; f.attachmentLinkMode = Zotero.Attachments.LINK_MODE_LINKED_FILE; f.attachmentContentType = "application/pdf"; f.attachmentPath = "/tmp/wv-af-none-" + i + ".pdf";
                await f.save({ skipNotifier: true });
                for (let k = 0; k < (i % 2 ? 12 : 13); k++) await annotNew(f, "highlight", "words " + k, k % 3 ? "" : "said", k, COLORS[k % 8], ["wv-af-many " + (k % 5)]).save({ skipNotifier: true });
                ids.push(it.id);
            }
        });
        /** @type {any[]} */
        const rows = ids.map((id) => ({ w: { id: "W" + id }, ids: [id], kidN: 1 }));
        const ms = [], cs = [];
        for (let i = 0; i < 5; i++) {
            for (const r of rows) delete r.pk;
            let t = win.performance.now(); await wv._wvPkRead(rows); ms.push(Math.round(win.performance.now() - t));
            t = win.performance.now(); await wv._wvPeopleWorksChildren(ids); cs.push(Math.round(win.performance.now() - t));
        }
        assert.strictEqual(rows.reduce((n, r) => n + r.pk.filter((x) => x.kind === "annotation").length, 0), 5000);
        const v = { q: "", inc: { acolor: ["#ffd400"], acomment: ["yes"] }, exc: {} };
        let t = win.performance.now();
        wv._wvPkApply(v, rows, () => {});
        const apply = Math.round(win.performance.now() - t);
        t = win.performance.now();
        await wv._wvPaRead(rows);
        const open = Math.round(win.performance.now() - t);
        this.test.title += " [read " + ms.join("/") + " ms; the page's own count, before and after, " + cs.join("/") + " ms; filter " + apply + " ms; the rows of all 400 " + open + " ms]";
        assert.isBelow(Math.min(...ms), 1000);
    });
});
