/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT, PathUtils, IOUtils */

// The attachments and notes under each work of a researcher's Publications (attrows140, MJT 2026-12-22 16:34: "I should
// get the full functionalities to show the attachments for the items in my library"): an arrow on every work with a child
// in a library, its children as Zotero's items list shows them, Zotero's own pane for the one selected, opened as from
// the items list. Read only. Made-up names; the items go with the file.

describe("Weavero — Researchers: a publication's attachments and notes under it", function () {
    this.timeout(120000);
    let wv, win, doc, rec, unroom, group, orig, pdf, plain, snap, link, note, ann, gone, theirs;
    const made = [], viewed = [];
    const DARK = "ui.systemUsesDarkTheme", MODE = "search.quicksearch-mode", NAMES = "showAttachmentFilenames";
    const N = 5;
    const W = (i) => "W8816000" + String(i).padStart(3, "0");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    // As a user goes to the search: by its magnifier when the line of the tabs has no room for the field.
    const toSearch = () => { const m = q(".wv-pp-ptool[data-wv-pp-toolsof='works'] [data-wv-pp-tfind]"); if (m && m.getClientRects().length) m.click(); else q("[data-wv-pp-wsearch]").focus(); };
    const lines = () => (wv._wvPeopleWtProbe(win) || { lines: [] }).lines;
    const table = () => q(".wv-pp-wtable");
    const rowOf = (key) => doc.getElementById("wv-pp-wtbl-row-" + lines().indexOf(key));
    const ip = () => q(".wv-pp-ip");
    const zot = () => ip().querySelector(".wv-pp-ip-zot");
    /** The note's text as its editor in `pane` shows it. */
    const edText = (pane) => { const f = pane() && pane().querySelector("note-editor iframe"); return String((f && f.contentDocument && f.contentDocument.body || {}).textContent || ""); };
    const edState = (pane, ed) => () => { const e = pane() && pane().querySelector("note-editor"), f = e && e.querySelector("iframe#editor-view"), d = f && f.contentDocument;
        return JSON.stringify({ same: e === ed, had: ed.isConnected, init: e && e._initialized, gone: e && e._destroyed, inst: !!(e && e._editorInstance), url: d && d.URL, ready: d && d.readyState, html: d && d.body && d.body.innerHTML.slice(0, 300) }); };
    const until = (fn, what) => wvT.waitFor(() => (fn() ? true : null), 8000, 30).then((v) => assert.isOk(v, typeof what === "function" ? what() : what));
    const mouse = (el, type, o = {}) => el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o)));
    const select = (key, o) => { const e = rowOf(key); mouse(e, "mousedown", o); mouse(e, "mouseup", o); };
    const key = (k, o = {}) => table().querySelector(".virtualized-table").dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
    const twisty = (k) => rowOf(k).querySelector(".wv-pp-wtw");
    /** The list drawn again may not have its rows yet: wait for the row (not a fixed time). */
    const drawn = (k) => until(() => rowOf(k), "the row of " + k);
    const press = async (k) => { if (!rowOf(k)) await drawn(k); const t = twisty(k); mouse(t, "mousedown"); mouse(t, "mouseup"); };
    const search = (s) => { const e = q("[data-wv-pp-wsearch]"); e.value = s; e.dispatchEvent(new win.Event("input", { bubbles: true })); };
    const kids = () => [note.id, pdf.id, ann.id, snap.id, plain.id, link.id];
    const closed = async (k) => { if (lines().includes(k)) await drawn(k); if (lines().includes(k) && rowOf(k).getAttribute("aria-expanded") === "true") await press(k); await until(() => rowOf(k).getAttribute("aria-expanded") !== "true", "closed"); };
    /** Whether the timers of the window of Zotero's preview `e` run: a question opened while that window is made leaves them dead
     *  for good, and the preview with them (Zotero's own fault, 2026-12-24). Null: it has no window. */
    const lives = async (e) => { const b = e && e.querySelector("#preview"), w = b && b.contentWindow; if (!w) return null; let ran = false; w.setTimeout(() => { ran = true; }, 0); return !!(await wvT.waitFor(() => ran || null, 2000, 30)); };
    /** Zotero's preview `pv()` is done with `it`: drawn for it, or given up for one without a file. Its status alone is not
     *  enough: just after a selection it is still the item's before. A drawing took up to 9.5 s beside other runs (2026-12-25:
     *  Zotero's opening of the file alone 7.6 s, 0.4 s as a rule), so past 8 s it is waited for as long as its window lives. */
    const previewed = async (pv, it) => {
        const status = () => pv() && pv().getAttribute("data-preview-status");
        const done = () => { const e = pv(), s = status(); return e && s && s !== "loading" && (it.isFileAttachment() ? e._item === it && e._lastRenderID === it.id : !e._item && s === "fail") ? true : null; };
        if (await wvT.waitFor(done, 8000, 30)) return;
        const alive = await lives(pv());
        if (alive && await wvT.waitFor(done, 25000, 30)) return;
        const e = pv() || {};
        assert.fail("the preview of " + it.getDisplayTitle() + ": status " + status() + ", item " + (e._item && e._item.id) + " of " + it.id + ", drawn " + e._lastRenderID + ", " + (alive === null ? "no window yet" : "its window's timers " + (alive ? "run" : "are dead (a question was open while it was made)")));
    };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "attrows") : ""; } catch (e) { return ""; } };

    async function png(name, w = win, el = q(".wv-pp-bpane")) {
        const dir = outDir();
        if (!dir) return;
        const r = el.getBoundingClientRect();
        const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(r.left, r.top, r.width, Math.min(r.height, 620)), 1, "white");
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }

    async function paper(lib, i) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = lib;
        it.setField("title", "WV-TEST at work " + i); it.setField("DOI", "10.5555/wv-at-" + i); it.setField("date", String(2030 - i));
        it.setCreators([{ creatorType: "author", lastName: "Kidder", firstName: "Kay" }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function file(parent, name, title) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-at-" + parent.id + "-" + title.length);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const path = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = "application/pdf";
        att.setField("title", title);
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
        made.length = viewed.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPaToggle", "_wvPeopleWtRelines", "_wvPeopleWtProbe"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        unroom = await wvT.room(win, 1500, 1100);
        Services.prefs.clearUserPref("extensions.zotero.weavero.people.workColumns");
        const user = Zotero.Libraries.userLibraryID;
        const one = await paper(user, 1);
        pdf = await file(one, "Kidder - 2029.pdf", "Full text");
        plain = await file(one, "supp.pdf", "Supplement");
        link = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wv-at", parentItemID: one.id, title: "Web page" });
        const page = PathUtils.join(PathUtils.tempDir, "wv-at-page.html");
        await IOUtils.writeUTF8(page, "<html><body>saved</body></html>");
        snap = await /** @type {any} */ (Zotero.Attachments).importSnapshotFromFile({ file: Zotero.File.pathToFile(page), url: "https://example.org/s", title: "Snapshot", contentType: "text/html", charset: "utf-8", parentItemID: one.id });
        note = await noteOn(one, "<p>Reading note</p><p>the <i>periwinkle</i> argument</p>");
        ann = new Zotero.Item("annotation");
        ann.libraryID = user; ann.parentID = pdf.id;
        ann.annotationType = "highlight"; ann.annotationText = "a marigold sentence"; ann.annotationColor = "#ffd400"; ann.annotationPageLabel = "4";
        ann.annotationSortIndex = "00001|000001|00000"; ann.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await ann.saveTx();
        await noteOn(await paper(user, 2), "<p>A note alone</p>");
        await paper(user, 3);
        // Its only file in the trash: nothing under it.
        gone = await file(await paper(user, 4), "old.pdf", "Old file");
        gone.deleted = true; await gone.saveTx();
        const gid = 990140002;
        assert.isNotOk(Zotero.Groups.getLibraryIDFromGroupID(gid), "no group " + gid + " in the throwaway profile");
        group = new Zotero.Group();
        Object.assign(group, { id: gid, name: "wv-attrows-group", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await group.saveTx();
        await file(await paper(user, 5), "mine.pdf", "My copy");
        theirs = await file(await paper(group.libraryID, 5), "theirs.pdf", "Their copy");
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Kidder", "Kay");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [];
        for (let i = 1; i <= N; i++) works.push({ id: W(i), doi: "10.5555/wv-at-" + i, title: "WV-TEST at work " + i, year: 2030 - i, venue: "Journal of Examples", authors: ["Kay Kidder"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, works, worksCount: N });
        await wv._wvPeopleLibIndexBuild();
        orig = win.ZoteroPane.viewItems;
        win.ZoteroPane.viewItems = async (items, e) => { viewed.push([items.map((x) => x.id), !!(e && e.shiftKey)]); };
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => lines().length === N && rowOf(W(1)) && twisty(W(1)), "their page, every publication");
    });

    after(async function () {
        if (orig) win.ZoteroPane.viewItems = orig;
        for (const p of [DARK, "extensions.zotero." + MODE, "extensions.zotero." + NAMES]) { try { Services.prefs.clearUserPref(p); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { if (group) await group.eraseTx(); } catch (e) {}
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    afterEach(async function () {   // A test that stopped half way leaves nothing open for the next.
        if (this.currentTest.state !== "failed" || !rowOf(W(1))) return;
        select(W(1));
        await closed(W(1));
    });

    it("a work with a file or a note has the arrow; one with none, or with its only file in the trash, has not", async function () {
        assert.isOk(await wvT.peopleRest(wv), "the page at rest");
        for (const i of [1, 2, 5]) assert.isOk(twisty(W(i)).firstChild, "work " + i);
        for (const i of [3, 4]) assert.isNull(twisty(W(i)).firstChild, "work " + i);
        const n = await wv._wvPeopleWorksChildren(made.map((x) => x.id));
        assert.deepEqual(n.get(made[0].id), { kids: 5, anns: 1 });
        assert.isUndefined(n.get(made[3].id), "the trash is not counted");
    });

    it("opened: Zotero's children in Zotero's order, its icons and titles; the file's annotations come open", async function () {
        await press(W(1));
        await until(() => lines().length === N + 6 && rowOf(link.id), "five children and an annotation");
        // The items list's own rows of the same item (itemTreeRow.js getChildItems): the notes, then the attachments.
        const it = made[0];
        assert.deepEqual(lines().slice(1, 7).filter((x) => x !== ann.id), [...it.getNotes(), ...it.getAttachments()]);
        assert.sameMembers(lines().slice(1, 7), kids());
        assert.strictEqual(lines()[lines().indexOf(ann.id) - 1], pdf.id, "under its file");
        for (const c of [note, pdf, plain, snap, link]) {
            const r = rowOf(c.id);
            assert.strictEqual(r.querySelector(".wv-pp-wkidtitle").textContent, c.getDisplayTitle());
            assert.strictEqual(r.querySelector(".wv-pp-wicon").getAttribute("data-item-type"), c.getItemTypeIconName());
            assert.notStrictEqual(win.getComputedStyle(r.querySelector(".wv-pp-wicon")).backgroundImage, "none", "its icon is drawn");
            assert.strictEqual(r.getAttribute("aria-level"), "2");
        }
        assert.isOk(twisty(pdf.id).firstChild, "an arrow on the annotated file");
        assert.isNull(twisty(plain.id).firstChild, "none on the other");
        const x = (k) => rowOf(k).querySelector(".wv-pp-wicon").getBoundingClientRect().left;
        assert.isAbove(x(pdf.id), x(W(1)), "one step in");
        assert.strictEqual(x(pdf.id), x(plain.id), "aligned with or without an arrow");
        await press(pdf.id);
        await until(() => lines().length === N + 5 && !lines().includes(ann.id), "the file closed");
        await press(W(1));
        await until(() => lines().length === N, "the work closed");
        await press(W(1));
        await until(() => lines().includes(ann.id), "opened again, its files open");
        await press(W(1));
        await until(() => lines().length === N, "closed");
    });

    it("Show Attachment Filenames is followed", async function () {
        Zotero.Prefs.set(NAMES, true);
        try {
            await press(W(5));
            await until(() => rowOf(theirs.id), "open");
            assert.include(rowOf(theirs.id).textContent, "theirs.pdf");
        }
        finally { Zotero.Prefs.clear(NAMES); }
        await closed(W(5));
    });

    it("a work in two libraries: each copy's files with its library's name; in one library, no name", async function () {
        await press(W(5));
        await until(() => rowOf(theirs.id), "open");
        assert.lengthOf(lines(), N + 2);
        assert.include(rowOf(theirs.id).querySelector(".wv-pp-wannend").textContent, "wv-attrows-group");
        await closed(W(5));
        await press(W(1));
        await until(() => rowOf(pdf.id), "open");
        assert.isNull(rowOf(pdf.id).querySelector(".wv-pp-wannend"));
        await closed(W(1));
    });

    it("the arrows: Right goes in, Left closes the file, then goes to the work; + and - do all", async function () {
        assert.isOk(await wvT.peopleRest(wv), "the page at rest");
        select(W(1));
        key("ArrowRight");
        await until(() => rowOf(note.id), "open");
        select(ann.id);
        key("ArrowLeft");
        await until(() => rowOf(pdf.id).classList.contains("selected"), "Left: the annotation's file");
        key("ArrowLeft");
        await until(() => !lines().includes(ann.id), "Left closes the file");
        key("ArrowRight");
        await until(() => lines().includes(ann.id), "Right opens it");
        select(ann.id);
        await until(() => rowOf(ann.id).classList.contains("selected"), "the annotation");
        await press(pdf.id);
        await until(() => !lines().includes(ann.id) && rowOf(pdf.id).classList.contains("selected"), "its file closed: the file is selected");
        await press(W(1));
        await until(() => lines().length === N && rowOf(W(1)).classList.contains("selected"), "its work closed: the work is");
        key("+");
        await until(() => lines().length === N + 6 + 1 + 2, "+ opens every work");
        key("-");
        await until(() => lines().length === N, "- closes them");
    });

    it("a file selected shows Zotero's own attachment pane, a note its editor; a redraw leaves them alone", async function () {
        await press(W(1));
        await until(() => rowOf(plain.id), "open");
        // The libraries read again after the papers were made draw the page, and the pane, anew: over before the elements are compared.
        await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending && rowOf(plain.id), "at rest");
        select(plain.id);
        await until(() => zot() && zot().querySelector("attachment-box") && zot().querySelector("attachment-box").item === plain, "the attachment box");
        await until(() => /supp\.pdf/.test(String((zot().querySelector("#fileName") || {}).value)), "its file name");
        const box = zot().querySelector("attachment-box");
        assert.isAbove(box.getBoundingClientRect().height, 40, "drawn");
        await until(() => zot().querySelector("item-pane-header").textContent.includes("Supplement") || /Supplement/.test(String((zot().querySelector("item-pane-header editable-text") || {}).value)), "its head");
        select(snap.id);
        await until(() => zot().querySelector("attachment-box").item === snap, "the next one");
        assert.strictEqual(zot().querySelector("attachment-box"), box, "in the same elements");
        select(note.id);
        await until(() => zot() && zot().querySelector("note-editor") && zot().querySelector("note-editor").item === note, "the note's editor");
        const ed = zot().querySelector("note-editor");
        assert.isAbove(ed.getBoundingClientRect().height, 100, "it has room");
        await until(() => /periwinkle/.test(edText(zot)), edState(zot, ed));
        assert.strictEqual(zot().querySelector("note-editor"), ed, "one editor, not drawn again");
        const row = (await Zotero.DB.queryAsync("SELECT dateModified FROM items WHERE itemID=" + note.id))[0].dateModified;
        wv._wvPeopleWtRelines(win);
        assert.strictEqual(zot().querySelector("note-editor"), ed, "a redraw of the list keeps the editor");
        select(W(1));
        await until(() => ip().getAttribute("data-wv-pp-ip-work") === W(1) && !zot(), "the work's pane again");
        assert.strictEqual((await Zotero.DB.queryAsync("SELECT dateModified FROM items WHERE itemID=" + note.id))[0].dateModified, row, "looking changes nothing");
        await closed(W(1));
    });

    it("a note changed does not read the library index again, nor redraw its editor", async function () {
        await press(W(1));
        await until(() => rowOf(note.id), "open");
        select(note.id);
        await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending, "at rest");
        await until(() => zot() && zot().querySelector("note-editor"), "its editor");
        const ed = zot().querySelector("note-editor");
        wv._wvPpLibStale = false;
        note.setNote("<p>Reading note, longer</p><p>the <i>periwinkle</i> argument</p>");
        await note.saveTx();
        await until(() => /longer/.test(rowOf(note.id).textContent), "its row follows");
        assert.isFalse(!!wv._wvPpLibStale, "the index stays");
        assert.strictEqual(zot().querySelector("note-editor"), ed, "the editor stays");
        select(W(1));
        await closed(W(1));
    });

    /** Words typed at the end of the note open in `pane`, as the keys put them there. */
    const typeIn = (pane, words) => { const d = pane().querySelector("note-editor iframe").contentDocument; d.execCommand("insertText", false, words); };
    async function typing(pane, w, redraw, leave) {
        const ed = pane().querySelector("note-editor");
        await until(() => /periwinkle/.test(edText(pane)), edState(pane, ed));
        await ed.focus();
        await until(() => w.document.activeElement && w.document.activeElement.closest("note-editor") === ed, "the keyboard in the note");
        const d = ed.querySelector("iframe#editor-view").contentDocument;
        d.getSelection().selectAllChildren(d.querySelector(".ProseMirror").lastElementChild);
        d.getSelection().collapseToEnd();
        typeIn(pane, " heron");
        await until(() => /heron/.test(edText(pane)), "typed");
        redraw();
        await wvT.sleep(100);   // fixed-wait: a redraw comes at once when nothing holds it.
        assert.strictEqual(pane() && pane().querySelector("note-editor"), ed, "the editor stays under the hand");
        typeIn(pane, " egret");
        assert.match(edText(pane), /heron egret/, "and its cursor");
        await wvT.sleep(1000);   // fixed-wait: longer than the hold's own look.
        assert.strictEqual(pane().querySelector("note-editor"), ed, "for as long as it is in the note");
        leave();
        await until(() => !ed.isConnected && pane() && pane().querySelector("note-editor"), () => "drawn once it has left: " + edState(pane, ed)() + " " + ((w.document.activeElement || {}).outerHTML || "").slice(0, 120) + " " + String((w.document.querySelector(".wv-pp-ip") || {}).outerHTML || "no pane").slice(0, 200));
        await until(() => /heron egret/.test(note.getNote()), "nothing typed is lost");
        await until(() => /heron egret/.test(edText(pane)), "the new editor shows it");
    }

    it("the page drawn again by itself waits while someone types in the note; a press on the page does not", async function () {
        await press(W(1));
        await until(() => rowOf(note.id), "open");
        select(note.id);
        await until(() => zot() && zot().querySelector("note-editor"), "its editor");
        await typing(zot, win, () => wv._wvPeopleRenderAll(), () => toSearch());
        // A press outside the note: what it asks for comes at once.
        const ed = zot().querySelector("note-editor");
        await ed.focus();
        mouse(q(".wv-pp-idfig") || table(), "mousedown");
        wv._wvPeopleTabRender(win);
        assert.isFalse(ed.isConnected, "drawn at once");
        await until(() => rowOf(W(1)), "the list again");
        select(W(1));
        await closed(W(1));
    });

    // The redraw held while someone types comes once the keyboard has left. Zotero's editor posts its text a second after
    // the last key and then counts it as saved: taken out before that message is read, it leaves the words nowhere
    // (editorInstance.js uninit). So the hold saves them first, and looks once more before it draws (people-wannots.ts
    // _wvPaHold; e3eeb18f9 and 2490a31ed). Since ec802379a the note's editor also saves as the keyboard leaves it, and its
    // whole text as it goes (people-notetwice.ts tool): two locks on one door, and it is this later one that holds the
    // loss today. Red when both are gone. On a computer at rest the message takes a few ms; here it is read 400 ms late,
    // as on a busy one: the first look after the keyboard has left falls before it, the second after it.
    it("the last words typed in the note before the page draws itself again: none is lost, however soon the note is left", async function () {
        if (rowOf(W(1)).getAttribute("aria-expanded") !== "true") await press(W(1));
        await until(() => rowOf(note.id), "open");
        select(note.id);
        const lost = [];
        for (let ms = 550; ms <= 1000; ms += 50) {
            const word = "plover" + ms;
            await until(() => zot() && zot().querySelector("note-editor") && zot().querySelector("note-editor").item === note && /periwinkle/.test(edText(zot)), ms + ": the note's editor");
            const ed = zot().querySelector("note-editor"), f = ed.querySelector("iframe#editor-view"), d = f.contentDocument;
            await ed.focus();
            await until(() => doc.activeElement && doc.activeElement.closest("note-editor") === ed, ms + ": the keyboard in the note");
            wvT.pageEval(f.contentWindow, "(function () { const post = window.postMessage; window.postMessage = function (m, ...o) { if (m && m.message && m.message.action === 'update') setTimeout(() => post.call(window, m, ...o), 400); else post.call(window, m, ...o); }; })()");
            d.getSelection().selectAllChildren(d.querySelector(".ProseMirror").lastElementChild);
            d.getSelection().collapseToEnd();
            typeIn(zot, " " + word);
            const at = Date.now();
            wv._wvPeopleRenderAll();
            assert.isTrue(ed.isConnected, ms + ": fixture, the redraw is held");
            await wvT.sleep(at + ms - Date.now());   // fixed-wait: how soon the note is left is what this case varies.
            toSearch();
            await until(() => !ed.isConnected, ms + ": drawn again");
            // In the database: the editor drawn anew reads the note, it does not save it.
            const kept = async () => String((await Zotero.DB.queryAsync("SELECT note FROM itemNotes WHERE itemID=" + note.id))[0].note).includes(word);
            let ok = await kept();
            for (const b = wvT.budget(2000); !ok && !b.over(); ok = await kept()) await wvT.sleep(30);
            if (!ok) lost.push(ms + " ms");
        }
        await until(() => rowOf(W(1)), "the list again");
        select(W(1));
        await closed(W(1));
        assert.deepEqual(lost, [], "every last word is in the note; lost when the note was left after " + lost.join(", "));
    });

    it("words typed in the note, then at once another row, a press that draws the page, or the tab closed: nothing is lost", async function () {
        // Zotero's own editor saves as it leaves the page (elements/noteEditor.js destroy, uninit, saveSync): Weavero adds
        // nothing to it. Seen on 10.0.11 and 11.0, 2026-12-23: words are lost only when the editor goes in the same instant
        // as it posts its own save; and that save puts its text over a newer one of the note, whoever wrote it.
        const lost = [];
        const shownNote = async (what) => {
            await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending && rowOf(W(1)), () => what + ": at rest: " + JSON.stringify({ t: !!wv._wvPpLibT, b: !!wv._wvPpLibBuilding, r: !!wv._wvPpRenderPending, lines: lines().length, tabs: win.Zotero_Tabs._tabs.map((x) => x.type + (x.id === win.Zotero_Tabs.selectedID ? "*" : "")), root: String((wv._wvPeopleRootOf(win) || {}).outerHTML || "none").slice(0, 400) }));
            if (!rowOf(note.id)) { await press(W(1)); await until(() => rowOf(note.id), what + ": open"); }
            select(note.id);
            await until(() => zot() && zot().querySelector("note-editor") && zot().querySelector("note-editor").item === note && /periwinkle/.test(edText(zot)), what + ": the note's editor");
            const ed = zot().querySelector("note-editor");
            await ed.focus();
            const d = ed.querySelector("iframe#editor-view").contentDocument;
            d.getSelection().selectAllChildren(d.querySelector(".ProseMirror").lastElementChild);
            d.getSelection().collapseToEnd();
            return ed;
        };
        /** @type {Array<[string, () => void, number?]>} */
        const ways = [
            ["the work", () => select(W(1))],
            ["the work, half a second later", () => select(W(1)), 500],
            ["an attachment", () => select(plain.id)],
            ["an annotation", () => select(ann.id)],
            ["another row too", () => select(plain.id, { ctrlKey: true })],
            ["a press that draws the page", () => { mouse(q(".wv-pp-idfig") || table(), "mousedown"); wv._wvPeopleTabRender(win); }],
            ["the tab closed", () => wv._wvPeopleTabClose(win)],
        ];
        for (let i = 0; i < ways.length; i++) {
            const [what, leave, ms] = ways[i], word = "wren" + String.fromCharCode(97 + i);
            const ed = await shownNote(what);
            if (what === "an annotation" && !rowOf(ann.id)) { await press(pdf.id); await until(() => rowOf(ann.id), "the file's annotation"); }
            typeIn(zot, " " + word);
            // Its editor reads its page just after a key, long before a hand can be elsewhere.
            await until(() => String(wvT.pageEval(ed.querySelector("iframe#editor-view").contentWindow, "window._currentEditorInstance._editorCore.view.state.doc.textContent")).includes(word), what + ": typed");
            if (ms) await wvT.sleep(ms);   // fixed-wait: part of the second Zotero's editor waits before it saves.
            leave();
            assert.isFalse(ed.isConnected && what !== "the tab closed", what + ": fixture, the editor is gone");
            // In the database, not only in memory: Zotero tells the note's editors after that, and one opened before gets the
            // saved text put over the words typed in it meanwhile (applyIncrementalUpdate) -- faster than any hand.
            const kept = async () => String((await Zotero.DB.queryAsync("SELECT note FROM itemNotes WHERE itemID=" + note.id))[0].note).includes(word);
            let ok = await kept();
            for (const b = wvT.budget(3000); !ok && !b.over(); ok = await kept()) await wvT.sleep(30);
            await wvT.sleep(100);   // fixed-wait: its notice comes just after the write.
            if (!ok) lost.push(what);
            if (what === "the tab closed") {
                wv._wvPeopleTabOpen(win, { personID: rec.id });
                await until(() => lines().length >= N && rowOf(W(1)) && twisty(W(1)), "their page again");
            }
        }
        select(W(1));
        await closed(W(1));
        assert.deepEqual(lost, [], "every word typed is in the note: " + lost.join("; "));
    });

    it("a note only looked at is not written, whatever row comes next", async function () {
        await press(W(1));
        await until(() => rowOf(note.id), "open");
        const row = async () => JSON.stringify((await Zotero.DB.queryAsync("SELECT dateModified, clientDateModified, synced, version FROM items WHERE itemID=" + note.id)).map((r) => [r.dateModified, r.clientDateModified, r.synced, r.version]));
        note.setNote("<p>Reading   note</p>\n<p>the <b><i>periwinkle</i></b> argument</p>");   // Zotero's editor would write it otherwise
        await note.saveTx();
        const was = await row(), html = note.getNote();
        for (const next of [W(1), plain.id]) {
            select(note.id);
            await until(() => zot() && zot().querySelector("note-editor") && /periwinkle/.test(edText(zot)), "its editor");
            select(next);
            // An attachment's pane has an editor too, for the attachment's own note.
            await until(() => !(zot() && Array.from(zot().querySelectorAll("note-editor")).some((e) => e.item === note)), "gone");
        }
        await wvT.sleep(300);   // fixed-wait: a write, if there were one.
        assert.strictEqual(note.getNote(), html);
        assert.strictEqual(await row(), was);
        select(W(1));
        await closed(W(1));
    });

    it("a double-click and Enter open as Zotero's items list does (ZoteroPane.viewItems), Shift passed on, several at once", async function () {
        await press(W(1));
        await until(() => rowOf(link.id), "open");
        viewed.length = 0;
        select(plain.id);
        mouse(rowOf(plain.id), "dblclick");
        await until(() => viewed.length === 1, "a double-click");
        assert.deepEqual(viewed[0], [[plain.id], false]);
        key("Enter");
        await until(() => viewed.length === 2, "Enter");
        key("Enter", { shiftKey: true });
        await until(() => viewed.length === 3, "Shift+Enter");
        assert.deepEqual(viewed[2], [[plain.id], true]);
        select(link.id, Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
        await until(() => rowOf(link.id).classList.contains("selected") && rowOf(plain.id).classList.contains("selected"), "two selected");
        key("Enter");
        await until(() => viewed.length === 4, "both");
        assert.sameMembers(viewed[3][0], [plain.id, link.id]);
        select(W(1));
        await closed(W(1));
    });

    it("a file is dragged out as from the items list", async function () {
        await press(W(1));
        await until(() => rowOf(pdf.id), "open");
        assert.strictEqual(rowOf(pdf.id).getAttribute("draggable"), "true");
        assert.isFalse(rowOf(W(1)).hasAttribute("draggable"));
        const internal = /** @type {any} */ (Zotero.Utilities.Internal), was = internal.onDragItems;
        let got = null;
        internal.onDragItems = (_e, ids) => { got = ids; };
        try { rowOf(pdf.id).dispatchEvent(new win.DragEvent("dragstart", { bubbles: true, cancelable: true })); }
        finally { internal.onDragItems = was; }
        assert.deepEqual(got, [pdf.id]);
        await closed(W(1));
    });

    it("the search looks in the titles and the notes as Zotero's setting has it; the others are greyed", async function () {
        Zotero.Prefs.set(MODE, "fields");
        search("supplement");
        await until(() => lines().length === 1 + 5 && lines()[0] === W(1), "the work found by its file, its children open");
        assert.isFalse(rowOf(plain.id).classList.contains("wv-pp-wdim"), "the one found");
        assert.isTrue(rowOf(snap.id).classList.contains("wv-pp-wdim"), "another");
        assert.isFalse(lines().includes(ann.id), "a file without a match stays closed");
        search("periwinkle");
        await until(() => lines()[0] === W(1) && rowOf(note.id) && !rowOf(note.id).classList.contains("wv-pp-wdim"), "a note's words");
        search("");
        await until(() => lines().length === N, "closed again");
        Zotero.Prefs.set(MODE, "titleCreatorYear");
        try {
            search("periwinkle");
            await until(() => lines().length === 0, "Title, Creator, Year: not the children");
            search("marigold");
            await until(() => lines().includes(ann.id), "the annotations always");
        }
        finally { Zotero.Prefs.clear(MODE); search(""); }
        await until(() => lines().length === N, "everything back");
    });

    // Alignment study 2026-12-23, finding 3: Zotero 11 keeps the quick search's mode per window.
    it("the search follows the mode of its own main window, on the page and in the Publications window", async function () {
        const P = /** @type {any} */ (Zotero).Prefs;
        if (typeof P.setForWindow !== "function") return;   // Zotero 10: one mode for every window, the test above
        const B = await wvT.openMainWindow();
        assert.isOk(B, "a second main window");
        let w = null;
        try {
            // Zotero writes a window's mode to the pref too: it holds the last one written, the other window's here.
            P.setForWindow(win, MODE, "titleCreatorYear");
            P.setForWindow(B, MODE, "fields");
            assert.deepEqual([P.getForWindow(win, MODE), P.getForWindow(B, MODE), P.get(MODE)], ["titleCreatorYear", "fields", "fields"], "fixture: this window alone");
            search("marigold");
            await until(() => lines().includes(ann.id), "the children read");
            search("periwinkle");
            await until(() => lines().length === 0, () => "Title, Creator, Year here: not the notes: " + lines().join());
            search("");
            await until(() => lines().length === N, "everything back");
            w = wv._wvPpPopOpen(win);
            const pl = () => { const p = wv._wvPeopleWtProbe(w); return p ? p.lines : []; };
            const field = () => w.document.querySelector("[data-wv-pp-wsearch]");
            const type = (s) => { field().value = s; field().dispatchEvent(new w.Event("input", { bubbles: true })); };
            await until(() => pl().length === N && field(), "its table");
            type("marigold");
            await until(() => pl().includes(ann.id), "the children read, in the window");
            type("periwinkle");
            await until(() => pl().length === 0, () => "the window goes by its main window: " + pl().join());
            P.setForWindow(win, MODE, "fields");
            P.setForWindow(B, MODE, "titleCreatorYear");
            type("");
            await until(() => pl().length === N, "everything back in the window");
            type("periwinkle");
            await until(() => pl()[0] === W(1), "all fields here, whatever the other window has");
            type("");
            await until(() => pl().length === N, "everything back again");
        }
        finally {
            if (w) w.close();
            B._wvSavedParkClose = true; B.close();
            await wvT.waitFor(() => Zotero.getMainWindows().length === 1, 8000);
            P.setForWindow(win, MODE, "fields");
            Zotero.Prefs.clear(MODE);
        }
        await until(() => !wv._wvPpPopOf(win) && q("[data-wv-pp-wsearch]") && lines().length >= N, "back on the page");
        search("");
        await until(() => lines().length === N, "everything back on the page");
    });

    it("the word searched for edited out of the note: its editor stays while someone types in it", async function () {
        Zotero.Prefs.set(MODE, "fields");
        const was = note.getNote();
        try {
            search("periwinkle");
            await until(() => rowOf(note.id), "found by its words");
            select(note.id);
            await until(() => zot() && zot().querySelector("note-editor") && /periwinkle/.test(edText(zot)), "its editor");
            const ed = zot().querySelector("note-editor");
            await ed.focus();
            wvT.pageEval(ed.querySelector("iframe#editor-view").contentWindow, "(function () { const v = window._currentEditorInstance._editorCore.view; let at = -1; v.state.doc.descendants((n, p) => { if (n.isText && n.text.includes('periwinkle')) at = p + n.text.indexOf('periwinkle'); }); v.dispatch(v.state.tr.insertText('sparrow', at, at + 10)); })()");
            await until(() => /sparrow/.test(note.getNote()), "saved by Zotero");
            await until(() => !lines().includes(note.id), "no longer found");
            await wvT.sleep(200);   // fixed-wait: the redraw that took the row also fills the pane.
            assert.isTrue(ed.isConnected, "the editor being typed in stays");
            assert.strictEqual(zot().querySelector("note-editor"), ed);
            toSearch();
            search("");
            await until(() => lines().length === N && !ed.isConnected, "gone once the keyboard has left and the list is drawn");
        }
        finally {
            Zotero.Prefs.clear(MODE); search("");
            note.setNote(was); await note.saveTx();
        }
        await until(() => lines().length === N, "everything back");
    });

    it("a work opened, or words typed, while the list is being read again: not lost when that read ends", async function () {
        Zotero.Prefs.set(MODE, "fields");
        const real = wv._wvPaRead;
        let open, held = 0;
        const hold = () => { held = 0; const gate = new Promise((r) => { open = r; }); wv._wvPaRead = async function (...a) { const first = !held++; const got = await real.apply(this, a); if (first) await gate; return got; }; };
        const free = () => { if (wv._wvPaRead !== real) { delete wv._wvPaRead; if (wv._wvPaRead !== real) wv._wvPaRead = real; } };
        try {
            await press(W(5)); await until(() => rowOf(theirs.id), "one open, for the read");
            hold();
            wv._wvPaChanged("modify", []);
            await until(() => held === 1, "the list being read again");
            await press(W(1)); await until(() => rowOf(note.id), "another opened meanwhile");
            open();
            await wvT.sleep(400);   // fixed-wait: the held read ends, and what follows it.
            assert.isOk(rowOf(note.id), "it stays open");
            free();
            await closed(W(1));
            hold();
            wv._wvPaChanged("modify", []);
            await until(() => held === 1, "again");
            search("periwinkle");
            await until(() => rowOf(note.id), "found meanwhile");
            open();
            await wvT.sleep(400);   // fixed-wait: as above.
            assert.isOk(rowOf(note.id), "still found");
        }
        finally { if (open) open(); free(); Zotero.Prefs.clear(MODE); search(""); }
        await closed(W(5));
        await until(() => lines().length === N, "everything back");
    });

    it("an annotation shown stays as it is when the list is drawn again; changed, it is drawn anew", async function () {
        // A case before may have left the file open: a press would close it.
        await press(W(1)); await until(() => rowOf(pdf.id), "open");
        if (!rowOf(ann.id)) await press(pdf.id);
        await until(() => rowOf(ann.id), "its annotation");
        select(ann.id);
        const head = () => ip().querySelector(".wv-pp-ip-annhead");
        await until(() => head() && ip().querySelector("[data-wv-pp-ip-annfact='date']"), "shown whole");
        const h = head(), other = made.find((x) => x.getField("DOI") === "10.5555/wv-at-3");
        const n = await noteOn(other, "<p>WVN unrelated</p>");
        try {
            await until(() => rowOf(W(3)) && twisty(W(3)).firstChild, "the list drawn again");
            assert.strictEqual(head(), h, "the same one");
            ann.annotationComment = "WVN changed"; await ann.saveTx();
            await until(() => /WVN changed/.test(ip().textContent), "a change is shown");
            assert.notStrictEqual(head(), h);
        }
        finally { ann.annotationComment = ""; await ann.saveTx(); await n.eraseTx(); }
        select(W(1));
        await press(pdf.id);
        await closed(W(1));
        await until(() => rowOf(W(3)) && !twisty(W(3)).firstChild, "everything back");
    });

    it("a file added, renamed or binned shows by itself, in an open work too", async function () {
        const third = made.find((x) => x.getField("DOI") === "10.5555/wv-at-3");
        const att = await file(third, "new.pdf", "New file");
        await until(() => rowOf(W(3)) && twisty(W(3)) && twisty(W(3)).firstChild, "an arrow comes");
        await press(W(3));
        await until(() => rowOf(att.id), "open");
        att.setField("title", "Renamed file"); await att.saveTx();
        await until(() => rowOf(att.id) && /Renamed file/.test(rowOf(att.id).textContent), "renamed");
        att.deleted = true; await att.saveTx();
        await until(() => !lines().includes(att.id) && rowOf(W(3)) && twisty(W(3)) && !twisty(W(3)).firstChild, "binned: gone, and the arrow");
    });

    it("opening and closing writes nothing to the database", async function () {
        // Notifications of our own wait their turn first.
        await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPaT, "at rest");
        const state = async () => JSON.stringify([
            await Zotero.DB.valueQueryAsync("SELECT GROUP_CONCAT(itemID || clientDateModified || synced) FROM items"),
            await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM itemAttachments"),
            await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM syncedSettings"),
        ]);
        const before0 = await state();
        key("+");
        await until(() => lines().length > N, "all open");
        select(pdf.id);
        await until(() => zot() && zot().querySelector("attachment-box"), "a file's pane");
        select(W(1));
        key("-");
        await until(() => lines().length === N, "all closed");
        assert.strictEqual(await state(), before0);
    });

    it("a page drawn again while the list's children are read keeps its list", async function () {
        const real = wv._wvPaRead;
        let open = () => {}, held = 0, done = 0;
        const gate = new Promise((r) => { open = () => r(undefined); });
        await press(W(1));
        await until(() => rowOf(note.id), "open");
        wv._wvPaRead = async function (...a) { const first = !held++; const got = await real.apply(this, a); if (first) await gate; done++; return got; };
        try {
            wv._wvPaChanged("modify", []);
            await until(() => held === 1, "being read");
            const page = q(".wv-pp-main");
            wv._wvPeopleTabRender(win);
            await until(() => q(".wv-pp-main") !== page && table() && rowOf(W(1)) && held > 1 && done === held - 1, "the new page with its list");
            open();
            await until(() => done === held, "the old page's read has ended");
            await wvT.sleep(300);   // fixed-wait: nothing to wait for, the old page must draw nothing.
            assert.isOk(table(), "the list is still in the page");
            assert.isOk(rowOf(note.id), "with the open work's rows");
        }
        finally { open(); delete wv._wvPaRead; if (wv._wvPaRead !== real) wv._wvPaRead = real; }
        await closed(W(1));
    });

    it("the Publications window: the same rows, Zotero's panes, opened in the main window", async function () {
        const w = wv._wvPpPopOpen(win);
        const pl = () => { const p = wv._wvPeopleWtProbe(w); return p ? p.lines : []; };
        const row = (k) => w.document.getElementById("wv-pp-wtbl-row-" + pl().indexOf(k));
        const hit = (k, sel) => { const r = row(k), el = r && (sel ? r.querySelector(sel) : r); assert.isOk(el, "the row " + k + " in " + pl().join() + "; drawn " + Array.from(w.document.querySelectorAll("[id^='wv-pp-wtbl-row-']")).map((e) => e.id.slice(16)).join()); for (const type of ["mousedown", "mouseup"]) el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, view: w })); };
        const pane = () => w.document.querySelector(".wv-pp-ip-zot");
        try {
            await until(() => pl().length === N && row(W(1)) && row(W(1)).querySelector(".wv-pp-wtw"), "its table");
            // Folded to its magnifier in a narrow window (taboneline150): opened by it.
            const find = () => { const m = w.document.querySelector("[data-wv-pp-tfind]"), f = w.document.querySelector("[data-wv-pp-wsearch]"); if (m && m.getClientRects().length) m.click(); else f.focus(); return f; };
            assert.isOk(find().getBoundingClientRect().width > 50, "its search field");
            hit(W(1), ".wv-pp-wtw");
            await until(() => pl().length === N + 6 && row(plain.id), "open");
            hit(plain.id);
            await until(() => pane() && pane().querySelector("attachment-box") && pane().querySelector("attachment-box").item === plain, "a file's pane");
            await until(() => /supp\.pdf/.test(String((pane().querySelector("#fileName") || {}).value)), "its file name");
            const label = pane().querySelector("#fileName-label") || pane().querySelector("#pages-label");
            await until(() => label && label.textContent.trim(), "Zotero's own words");
            const pv = () => pane().querySelector("attachment-preview");
            await previewed(pv, plain);
            assert.strictEqual(pv().getAttribute("data-preview-status"), "success", "the file's preview");
            await wvT.sleep(300);   // fixed-wait: the preview draws for the picture.
            await png("window-file", w, w.document.getElementById("wv-pp-pop-root"));
            hit(note.id);
            await until(() => pane() && pane().querySelector("note-editor"), "a note's editor");
            await typing(pane, w, () => wv._wvPpPopDraw(win), find);
            await until(() => row(plain.id), "the list again");
            viewed.length = 0;
            hit(plain.id);
            row(plain.id).dispatchEvent(new w.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0, view: w }));
            await until(() => viewed.length === 1, "opened in the main window");
            assert.deepEqual(viewed[0][0], [plain.id]);
        }
        finally { w.close(); }
        await until(() => !wv._wvPpPopOf(win) && lines().length >= N && rowOf(W(1)), "back on the page");
        select(W(1));
        await closed(W(1));
    });

    it("a file whose preview cannot be drawn keeps no room for it, as in Zotero's item pane", async function () {
        await press(W(1));
        await until(() => rowOf(link.id), "open");
        const at = async (it) => {
            select(it.id);
            const pv = () => zot() && zot().querySelector("attachment-box") && zot().querySelector("attachment-box").item === it && zot().querySelector("attachment-preview");
            await previewed(pv, it);
            await wvT.sleep(300);   // fixed-wait: the element's height glides for 0.2 s.
            return { state: pv().getAttribute("data-preview-status"), h: pv().getBoundingClientRect().height };
        };
        const real = await at(plain), none = await at(link);
        assert.strictEqual(real.state, "success");
        assert.isAbove(real.h, 100);
        assert.strictEqual(none.state, "fail");
        assert.isBelow(none.h, 80, "Zotero's icon alone");
        select(W(1));
        await closed(W(1));
    });

    if (outDir()) it("pictures, beside Zotero's own item pane at the same width", async function () {
        win.resizeTo(1500, 1100);
        const tab = win.Zotero_Tabs.selectedID;
        await press(W(1));
        await until(() => rowOf(plain.id), "open");
        const settled = async (p, it) => { await previewed(p, it); await wvT.sleep(400); };   // fixed-wait: it draws.
        const widths = {};
        for (const [name, it] of [["file", plain], ["web", link]]) {
            select(it.id);
            await until(() => zot().querySelector("attachment-box").item === it, name);
            await settled(() => zot().querySelector("attachment-preview"), it);
            widths[name] = ip().getBoundingClientRect().width;
            await png("pane-ours-" + name, win, ip());
        }
        const zp = doc.getElementById("zotero-item-pane"), was = zp.style.width, attr = zp.getAttribute("width");
        try {
            win.Zotero_Tabs.select("zotero-pane");
            for (const [name, it] of [["file", plain], ["web", link]]) {
                await win.ZoteroPane.selectItem(it.id);
                const box = () => zp.querySelector("item-details attachment-box");
                await until(() => box() && box().item === it, "Zotero's pane: " + name);
                const side = zp.querySelector("item-details").getBoundingClientRect().width;
                zp.style.width = (zp.getBoundingClientRect().width + widths[name] - side) + "px";
                await wvT.sleep(300);   // fixed-wait: the pane's new width.
                await settled(() => box().querySelector("attachment-preview"), it);
                await png("pane-zotero-" + name, win, zp);
            }
        }
        finally { zp.style.width = was; if (attr) zp.setAttribute("width", attr); win.Zotero_Tabs.select(tab); }
        await until(() => rowOf(W(1)), "the page again");
        select(W(1));
        await closed(W(1));
    });

    if (outDir()) it("pictures", async function () {
        for (const [theme, dark] of [["light", 0], ["dark", 1]]) {
            Services.prefs.setIntPref(DARK, Number(dark));
            for (const w of [1500, 1000]) {
                win.resizeTo(w, 1100);
                await wvT.sleep(500);   // fixed-wait: the theme's and the window's change.
                await press(W(1));
                await until(() => rowOf(link.id), "open");
                for (const [name, k] of [["work", W(1)], ["pdf", pdf.id], ["note", note.id]]) {
                    select(k);
                    await wvT.sleep(1200);   // fixed-wait: Zotero's preview and editor draw.
                    await png(name + "-" + w + "-" + theme);
                }
                select(W(1));
                await closed(W(1));
            }
        }
    });
});
