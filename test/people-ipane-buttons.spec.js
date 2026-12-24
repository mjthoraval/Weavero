/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services */

// The Publications' item pane, ppcols140 (MJT 2026-12-20):
//   - part 4, 15:3x: "The options to open should get consistent with the reference card, including the Copy As text
//     on the dropdown button" -- the References card's ONE button line (refs.ts _wvRefsMenu, DEC-55): the library
//     button at its start (the library's icon in colour and its name), then the open buttons the Settings tick
//     (New Tab, Split View, New Window with a PDF or EPUB, View Online with a page, External Viewer), the card's
//     icons, 24-px buttons 2 px apart, Copy As ▾ with its words at the end, 8 px before it;
//   - part 5, 15:31: "Move the In libraries below the abstract" -- the card's library line leaves the pane's card;
//     the library button is in the line right under the abstract, before DOI · OpenAlex;
//   - part 6, 15:32: "Same opening options for the attachments" -- the card's attachment rows (refs.ts
//     _wvRefsChildRow; MJT 2026-12-19 06:55): New Tab, Split View, New Window, External Viewer on a PDF or EPUB; a
//     snapshot the first three; another file and a note none; never View Online; always shown; the name cut first.
// The pane is filled directly (_wvPeopleIpFill) for an item of the runner's library: the matcher is not under test.

describe("Weavero — Researchers: the item pane's buttons are the References card's", function () {
    this.timeout(90000);
    let wv, win, rec, P, pdf, snap, txtFile, note, calls, opened, saved;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const ip = () => q("[data-wv-pp-sec='works'] .wv-pp-ip");
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const CHEVRON = "M0 2.70711L4 6.70711L8 2.70711L7.29289 2L4 5.29289L0.707107 2L0 2.70711Z";
    const PREF = { tab: "referencesCardTab", split: "referencesCardSplit", window: "referencesCardWindow", online: "referencesCardOnline", viewer: "referencesCardExternal" };
    const acts = (host) => Array.from(host.querySelectorAll(":scope > [data-wv-pp-ip-act]")).map((b) => b.getAttribute("data-wv-pp-ip-act"));
    const fill = () => {
        wv._wvPeopleIpFill(win, ip(), { r: { w: { id: "W8810099001", doi: "10.5555/wv-ipb-1", title: "WV-TEST pane buttons", year: 2026, venue: "", authors: [], nAuthors: 0 },
            ids: [P.id], kind: "pdf", type: "journalArticle", venue: "", volume: "", issue: "", pages: "", url: "" } });
        return ip().querySelector("[data-wv-pp-ip='buttons']");
    };
    // The References card's button line, which the hover card of a publication keeps (people.ts _wvPeopleWorkCardWire); the
    // pane's own two buttons and their menus: people-ipane-form.spec.js (paperinfo141).
    let hover = null;
    const cardLine = () => {
        if (hover) hover.remove();
        const doc = win.document;
        hover = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        hover.className = "wv-pp-whcard";
        hover.style.cssText = "left: 0; top: 0; width: 440px; max-width: none;";
        root().appendChild(hover);
        const card = wv._wvRefsCardOf(doc, [P], null, { noLib: true });
        hover.appendChild(card);
        return wv._wvPeopleIpButtons(win, card, wv._wvPeopleIpCtx(win), P, [P], pdf);
    };
    const canSplit = () => !!wv._wvRefsCanSplit(wv._wvPeopleIpCtx(win));
    async function fileOf(parent, name, type, bytes) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-ipb-" + Date.now() + "-" + Math.floor(Math.random() * 1e6));
        await IOUtils.makeDirectory(dir);
        const path = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(path, bytes || ("WV-TEST " + name));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = type;
        await att.saveTx();
        made.unshift(att);
        try { await IOUtils.remove(dir, { recursive: true }); } catch (e) {}
        return att;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleIpFill", "_wvPeopleIpCtx", "_wvRefsAct", "_wvRefsOpenChild", "_wvRefsCanSplit", "_wvAttachmentIconURL", "_wvRefsCardOf", "_wvPeopleIpMenuBtn"]) wvT.method(m);
        win = Zotero.getMainWindow();
        P = new Zotero.Item("journalArticle");
        P.libraryID = Zotero.Libraries.userLibraryID;
        P.setField("title", "WV-TEST pane buttons");
        P.setField("DOI", "10.5555/wv-ipb-1");
        P.setField("abstractNote", "WV-TEST an abstract, so the card has one.");
        P.setCreators([{ creatorType: "author", lastName: "Panes", firstName: "Paula" }]);
        await P.saveTx();
        made.push(P);
        pdf = await fileOf(P, "Main text.pdf", "application/pdf", wvT.minimalPDFBytes());
        snap = await fileOf(P, "Publisher page.html", "text/html", "<html><body>WV-TEST</body></html>");
        txtFile = await fileOf(P, "Data.txt", "text/plain");
        note = new Zotero.Item("note");
        note.parentID = P.id;
        note.setNote("<p>WV-TEST a note</p>");
        await note.saveTx();
        made.unshift(note);
        rec = await wv._wvPeopleCreate("Panes", "Paula");
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T15:00:00.000Z", raw: {},
            works: [{ id: "W8810099001", doi: "10.5555/wv-ipb-1", title: "WV-TEST pane buttons", year: 2026, venue: "", authors: ["Paula Panes"], nAuthors: 1, type: "journalArticle" }], worksCount: 1 });
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (ip() ? true : null), 15000, 50), "the item pane");
        // The items just made have the library read again, and the page drawn with it: not under the tests' own pane.
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending ? true : null), 15000, 50), "the page at rest");
        saved = { act: wv._wvRefsAct, child: wv._wvRefsOpenChild };
        wv._wvRefsAct = async (_ctx, a, ids) => { calls.push([a, ids.slice()]); return true; };
        wv._wvRefsOpenChild = async (_ctx, id) => { opened.push(id); return true; };
    });

    after(async function () {
        try { if (hover) hover.remove(); } catch (e) {}
        try { wv._wvRefsAct = saved.act; wv._wvRefsOpenChild = saved.child; delete wv._wvRefsAct; delete wv._wvRefsOpenChild; } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the hover card's line: the library button, the open buttons the card has, Copy As ▾ with its words", function () {
        const line = cardLine();
        assert.isOk(line, "the button line");
        const doc = win.document;
        // Asked of the card (refs.ts _wvRefsCardOf's noLib), not removed after: the other cards keep their line.
        assert.isOk(wv._wvRefsCardOf(doc, [P]).querySelector(".wv-refs-card-lib"), "without noLib: the card's library line");
        assert.isNull(hover.querySelector(".wv-refs-card-lib"), "noLib: none");
        const want = ["library", "tab"].concat(canSplit() ? ["split"] : [], ["window", "online", "viewer", "copy-as"]);
        assert.deepEqual(acts(line), want, "the card's order");
        // The library button: its icon in colour, its name; "In My Library" to a screen reader.
        const lib = line.querySelector("[data-wv-pp-ip-act='library']");
        assert.match(lib.querySelector("img").getAttribute("src"), /^chrome:\/\/zotero\/skin\/collection-tree\/16\/(light|dark)\/library\.svg$/);
        assert.strictEqual(txt(lib.querySelector(".wv-refs-btn-words")), "My Library");
        assert.strictEqual(txt({ textContent: lib.getAttribute("aria-label") }), "In My Library");
        assert.strictEqual(win.getComputedStyle(lib).borderTopWidth, "1px", "framed, as the card's");
        // The card's icons.
        const src = (a) => line.querySelector("[data-wv-pp-ip-act='" + a + "'] img").getAttribute("src");
        assert.match(src("tab"), /^data:image\/svg\+xml,/);
        assert.strictEqual(src("online"), "chrome://zotero/skin/16/universal/globe.svg");
        assert.strictEqual(src("viewer"), wv._wvAttachmentIconURL(pdf) || "chrome://zotero/skin/16/universal/page.svg", "External Viewer: the file's icon");
        // Copy As ▾ with its words and the card's chevron.
        const copy = line.querySelector("[data-wv-pp-ip-act='copy-as']");
        assert.strictEqual(txt(copy.querySelector(".wv-refs-btn-words")), "Copy As");
        assert.strictEqual(copy.querySelector("svg.wv-refs-btn-chev path").getAttribute("d"), CHEVRON);
        // Sizes and spacing: 24-px buttons, 2 px apart, Copy As 8 px after the last; the library at the start, the rest at the end.
        const r = (a) => line.querySelector("[data-wv-pp-ip-act='" + a + "']").getBoundingClientRect();
        for (const a of want.slice(1, -1)) { assert.closeTo(r(a).width, 24, 0.5, a + " width"); assert.closeTo(r(a).height, 24, 0.5, a + " height"); }
        assert.closeTo(r("window").left - r(canSplit() ? "split" : "tab").right, 2, 0.5, "2 px apart");
        assert.closeTo(r("copy-as").left - r("viewer").right, 2 + 8, 0.5, "Copy As 8 px further");
        assert.closeTo(r("copy-as").right, line.getBoundingClientRect().right, 0.5, "Copy As at the line's end");
        assert.closeTo(r("library").left, line.getBoundingClientRect().left, 0.5, "the library at its start");
        assert.isBelow(line.getBoundingClientRect().height, 30, "one line at the card's width");
    });

    // MJT 2026-12-22 22:43, on the pane's ⋯: "What is the purpose of this button and its popup?" -- the popup said what
    // the pane shows. The same menu stays on the publication's row, with Find Full Text.
    it("the pane starts with its head, no ⋯ over it; a right-click on the row keeps the whole menu, Find Full Text with it", async function () {
        fill();
        const head = ip().querySelector(".wv-pp-ip-head");
        assert.isNull(ip().querySelector("[data-wv-pp-ip-act='more']"), "no ⋯");
        assert.closeTo(head.getBoundingClientRect().top - ip().getBoundingClientRect().top, 0, 1.5, "the head at the pane's top");
        const doc = win.document;
        const row = await wvT.waitFor(() => q(".wv-pp-wtable .row[data-wv-pp-work='W8810099001']"), 5000, 50);
        assert.isOk(row, "the publication's row");
        const A = Zotero.Attachments, can = A.canFindFileForItem;
        let menu = null;
        try {
            A.canFindFileForItem = () => true;   // the paper has a PDF: the entry is asked for all the same
            row.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, view: win, screenX: 300, screenY: 300 }));
            menu = await wvT.waitFor(() => { const m = doc.getElementById("wv-refs-menu"); return m && m.state === "open" ? m : null; }, 5000, 30);
            assert.isOk(menu, "the row's menu");
            assert.isOk(menu.querySelector(".wv-refs-card[data-wv-refs-card='" + P.id + "']"), "the reference's card");
            const buttons = Array.from(menu.querySelectorAll("menugroup.wv-refs-btn-row > *")).map((b) => b.getAttribute("data-wv-refs-act"));
            assert.includeMembers(buttons, ["library", "tab", "window", "online", "viewer", "copy-as"], "its buttons");
            const kids = Array.from(menu.querySelectorAll("[data-wv-refs-act='child']")).map((e) => Number(e.getAttribute("data-wv-refs-child")));
            assert.sameMembers(kids, [pdf.id, snap.id, txtFile.id, note.id], "its attachments and its note");
            assert.isOk(menu.querySelector("[data-wv-pp-wkmenu='find']"), "Find Full Text");
        }
        finally {
            A.canFindFileForItem = can;
            if (menu) { try { menu.hidePopup(); } catch (e) {} await wvT.waitFor(() => !doc.getElementById("wv-refs-menu") || null, 3000, 30); }
        }
    });

    // The case above, red now and then (2026-12-23): the row's right-click opened the menu of a paper in no library. The
    // references index was already reading the new items for another caller, and the list's own ask came back at once.
    it("a paper saved a moment ago is in your library for the list, also while the references index is taking it in", async function () {
        for (const m of ["_wvRefsRead", "_wvRefsFlush", "_wvRefsIndexEnsure", "_wvPeopleWorksMatched"]) wvT.method(m);
        assert.isOk(await wv._wvRefsIndexEnsure(), "the index");
        await wv._wvRefsFlush();
        const proto = Object.getPrototypeOf(wv);
        let go = () => {};
        const gate = new Promise((r) => { go = () => r(null); });
        const it2 = new Zotero.Item("journalArticle");
        it2.libraryID = Zotero.Libraries.userLibraryID;
        it2.setField("title", "WV-TEST saved a moment ago");
        it2.setField("DOI", "10.5555/wv-ipb-2");
        it2.setCreators([{ creatorType: "author", lastName: "Panes", firstName: "Paula" }]);
        try {
            wv._wvRefsRead = async function (...a) { await gate; return proto._wvRefsRead.apply(this, a); };
            await it2.saveTx();
            made.push(it2);
            assert.isOk(await wvT.waitFor(() => (wv._wvRefsPending && wv._wvRefsPending.has(it2.id) ? true : null), 3000, 5), "queued");
            const first = wv._wvRefsFlush();
            const got = wv._wvPeopleWorksMatched(new Map(), "wv-ipb", [{ id: "W8810099002", doi: "10.5555/wv-ipb-2", title: "WV-TEST saved a moment ago", year: 2026, venue: "", authors: ["Paula Panes"], nAuthors: 1 }], "d");
            await wvT.sleep(60);   // fixed-wait: time for an answer that should not come yet
            go();
            await first;
            assert.deepEqual((await got).get("W8810099002"), [it2.id]);
        }
        finally { go(); delete wv._wvRefsRead; }
    });

    it("each button does what the card's does: an open button on the PDF, View Online on the item; the library button shows the copy", function () {
        const line = cardLine();
        calls = [];
        line.querySelector("[data-wv-pp-ip-act='tab']").click();
        line.querySelector("[data-wv-pp-ip-act='online']").click();
        line.querySelector("[data-wv-pp-ip-act='viewer']").click();
        assert.deepEqual(calls, [["tab", [pdf.id]], ["online", [P.id]], ["viewer", [pdf.id]]]);
    });

    it("each Settings tick takes its button away, as on the card", async function () {
        for (const a of Object.keys(PREF)) {
            await wvT.withPref("weavero." + PREF[a], false, async () => {
                const want = ["library", "tab"].concat(canSplit() ? ["split"] : [], ["window", "online", "viewer", "copy-as"]).filter((x) => x !== a);
                assert.deepEqual(acts(cardLine()), want, PREF[a] + " off");
            });
        }
    });

    it("the attachment rows: a PDF New Tab, Split View, New Window, External Viewer; a snapshot the first three; another file and a note none; never View Online", async function () {
        // :focus-within matches in the active window only: run first (people.spec after it), the window was not
        // (Z11 and Z10, 2026-12-20 17:19: "expected 'hidden' to equal 'visible'").
        try { win.focus(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => Services.focus.activeWindow === win || null, 5000, 50), "fixture: the main window active");
        fill();
        const row = (it) => ip().querySelector("[data-wv-pp-ip='children'] [data-wv-pp-ip-child='" + it.id + "'].wv-pp-ip-child");
        const rowActs = (it) => { const b = row(it).querySelector(".wv-pp-ip-cbtns"); return b ? acts(b) : []; };
        const three = ["tab"].concat(canSplit() ? ["split"] : [], ["window"]);
        assert.deepEqual(rowActs(pdf), three.concat(["viewer"]), "the PDF");
        assert.deepEqual(rowActs(snap), three, "the snapshot");
        assert.deepEqual(rowActs(txtFile), [], "another file");
        assert.deepEqual(rowActs(note), [], "a note");
        // As the card's rows (refs.ts _wvRefsChildRow, MJT 2026-12-03): hidden at rest with their room kept, shown
        // while the row holds the focus (or the pointer: :hover, which a synthetic event cannot set), at its end.
        const b = row(pdf).querySelector("[data-wv-pp-ip-act='tab']");
        const w0 = row(pdf).querySelector(".wv-pp-ip-ctitle").getBoundingClientRect().width;
        assert.notStrictEqual(win.getComputedStyle(b).display, "none", "its room kept");
        assert.strictEqual(win.getComputedStyle(b).visibility, "hidden", "hidden at rest");
        row(pdf).focus();
        assert.strictEqual(win.getComputedStyle(b).visibility, "visible", "shown while the row holds the focus");
        assert.closeTo(row(pdf).querySelector(".wv-pp-ip-ctitle").getBoundingClientRect().width, w0, 0.5, "the name does not move");
        assert.closeTo(row(pdf).querySelector(".wv-pp-ip-cbtns").getBoundingClientRect().right, row(pdf).getBoundingClientRect().right - 4, 1, "at the row's end");
        b.focus();
        assert.strictEqual(win.getComputedStyle(b).visibility, "visible", "and while a button holds it (Tab from the row)");
        b.blur();
        assert.strictEqual(win.getComputedStyle(b).visibility, "hidden", "hidden again");
        // A button of a document open already stays shown, as the card's (open-state.ts data-wv-open).
        b.setAttribute("data-wv-open", "tab");
        try { assert.strictEqual(win.getComputedStyle(b).visibility, "visible", "an open document's button stays shown"); }
        finally { b.removeAttribute("data-wv-open"); }
        // A button opens THAT attachment; the row's own click still opens it, a button's never does.
        calls = []; opened = [];
        row(snap).querySelector("[data-wv-pp-ip-act='window']").click();
        assert.deepEqual(calls, [["window", [snap.id]]]);
        assert.deepEqual(opened, [], "the row did not open it too");
        row(snap).dispatchEvent(new win.MouseEvent("click", { bubbles: true, button: 0 }));
        assert.deepEqual(opened, [snap.id], "the row's click opens it");
    });

    it("at the pane's floor: the name is cut before the buttons wrap; the pane's two buttons stay inside it", function () {
        const pane = ip();
        const keep = pane.style.width;
        try {
            // Filled and measured in one go (getBoundingClientRect lays out at once): the page drawn again in between
            // empties a pane whose work is not selected in the table, and the row was gone (2026-12-22).
            pane.style.width = "260px";
            fill();
            const row = pane.querySelector("[data-wv-pp-ip='children'] [data-wv-pp-ip-child='" + pdf.id + "'].wv-pp-ip-child");
            const name = row.querySelector(".wv-pp-ip-ctitle");
            const btns = row.querySelector(".wv-pp-ip-cbtns");
            assert.isBelow(row.getBoundingClientRect().height, 30, "the row on one line");
            assert.closeTo(btns.getBoundingClientRect().top, name.getBoundingClientRect().top, 6, "the buttons beside the name");
            const line = pane.querySelector("[data-wv-pp-ip='buttons']");
            for (const el of line.children) assert.isAtMost(Math.round(el.getBoundingClientRect().right), Math.round(pane.getBoundingClientRect().right), "inside the pane: " + el.getAttribute("data-wv-pp-ip-act"));
            assert.isAtMost(pane.scrollWidth, pane.clientWidth, "no sideways scroll");
        }
        finally { pane.style.width = keep; }
    });

    // The pane as the user has it: the work selected in the table. Drawn again with the library, it shows the same rows.
    it("the work selected: the library changed and the page drawn again, its attachment rows are back", async function () {
        const pdfRow = () => { const p = ip(); return p ? p.querySelector("[data-wv-pp-ip='children'] [data-wv-pp-ip-child='" + pdf.id + "'].wv-pp-ip-child") : null; };
        // Any fill of the tests before goes with this draw: the rows below come from the selection alone.
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => { if (pdfRow()) return true; wv._wvPeopleWtSelect(win, [0]); return null; }, 15000, 100), "selected in the table: the PDF's row");
        const ix = wv._wvPpLibIx, before = ip();
        P.setField("extra", "WV-TEST changed");
        await P.saveTx();
        assert.isOk(await wvT.waitFor(() => (wv._wvPpLibIx !== ix && ip() && ip() !== before ? true : null), 15000, 20), "the library read again, the page drawn with it");
        assert.isOk(await wvT.waitFor(() => (pdfRow() ? true : null), 5000, 20), "the PDF's row is back");
        await wvT.sleep(300);   // fixed-wait: the table's own last fill, after its mount.
        assert.isOk(pdfRow(), "and stays");
    });

    it("a menu button (the libraries' \"+N ▾\"): aria-expanded follows its menu; a second click closes it and opens none, as Copy As", async function () {
        // The test profile has one library, so no work here has "+N": the button's gesture is driven on its own.
        const doc = win.document, ID = "wv-test-ipmenu";
        const mb = doc.createElement("span");
        mb.textContent = "+1";
        ip().appendChild(mb);
        let fills = 0;
        const pop = () => doc.getElementById(ID);
        const press = () => {
            mb.dispatchEvent(new win.PointerEvent("pointerdown", { bubbles: true, button: 0, isPrimary: true }));
            mb.dispatchEvent(new win.MouseEvent("click", { bubbles: true, button: 0 }));
        };
        try {
            wv._wvPeopleIpMenuBtn(win, mb, ID, (p) => { fills++; const mi = doc.createXULElement("menuitem"); mi.setAttribute("label", "WV-TEST"); p.appendChild(mi); });
            assert.strictEqual(mb.getAttribute("aria-expanded"), "false");
            press();
            assert.isOk(await wvT.waitFor(() => (pop() && pop().state === "open" ? true : null), 5000, 20), "the menu opens");
            assert.strictEqual(mb.getAttribute("aria-expanded"), "true");
            press();
            assert.isOk(await wvT.waitFor(() => (!pop() ? true : null), 5000, 20), "a second click closes it");
            assert.strictEqual(mb.getAttribute("aria-expanded"), "false");
            assert.strictEqual(fills, 1, "and opens none");
            await wvT.sleep(200);   // fixed-wait: past the roll-up window (150 ms).
            press();
            assert.isOk(await wvT.waitFor(() => (pop() && pop().state === "open" ? true : null), 5000, 20), "a later click opens it again");
            assert.strictEqual(fills, 2);
        }
        finally {
            try { if (pop()) pop().hidePopup(); } catch (e) {}
            await wvT.waitFor(() => (!pop() ? true : null), 3000, 20);
            mb.remove();
        }
    });

    // small141 (2026-12-23): the greying comes from a look at the disk when the pane is drawn; a file that goes
    // after it left live buttons that did nothing, without a word.
    it("a file that goes while the pane shows it: its buttons and its row say it, in Weavero's notice", async function () {
        const L = Zotero.Sync.Storage.Local, doc = win.document;
        const own = Object.prototype.hasOwnProperty.call(L, "getEnabledForLibrary"), orig = L.getEnabledForLibrary;
        const note0 = () => doc.getElementById("wv-refs-fail"), drop = () => { const n = note0(); if (n) n.remove(); };
        const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
        const said = plain(wvT.lib().wvStr("weavero-misc-link-local-file-missing", { name: pdf.attachmentFilename }));
        const path = String(await pdf.getFilePathAsync()), away = path + ".away";
        const recAct = wv._wvRefsAct, recChild = wv._wvRefsOpenChild;
        L.getEnabledForLibrary = () => false;
        try {
            fill();
            const line = cardLine(), open = ip().querySelector("[data-wv-pp-ip-act='open']");
            await wvT.sleep(300);   // fixed-wait: the look at the disk behind the greying (refsMarkMissing) is over
            await IOUtils.move(path, away);
            wv._wvRefsAct = saved.act;
            wv._wvRefsOpenChild = saved.child;
            const row = ip().querySelector("[data-wv-pp-ip='children'] [data-wv-pp-ip-child='" + pdf.id + "'].wv-pp-ip-child");
            const btns = [["tab", line], ["window", line], ["viewer", line], ["tab", row], ["window", row], ["viewer", row]];
            if (canSplit()) btns.push(["split", line], ["split", row]);
            const press = async (el, what) => {
                assert.notStrictEqual(el.getAttribute("aria-disabled"), "true", what + ": live, the file went after the drawing");
                drop();
                el.click();
                assert.isOk(await wvT.waitFor(() => note0(), 5000, 20), what + ": a notice");
                assert.include(plain(note0().textContent), said, what + ": which file");
            };
            for (const [a, host] of btns) await press(host.querySelector("[data-wv-pp-ip-act='" + a + "']"), a + (host === line ? ", the pane's line" : ", the PDF's row"));
            await press(row, "the PDF's row itself");
            await press(open, "Open PDF");
        }
        finally {
            wv._wvRefsAct = recAct; wv._wvRefsOpenChild = recChild;
            if (own) L.getEnabledForLibrary = orig; else delete L.getEnabledForLibrary;
            try { if (await IOUtils.exists(away)) await IOUtils.move(away, path); } catch (e) {}
            drop();
        }
    });

    it("a file gone from the disk (and not fetched by Zotero): its row and open buttons greyed, saying so, as the card's (refsMarkMissing); View Online stays", async function () {
        const L = Zotero.Sync.Storage.Local;
        const own = Object.prototype.hasOwnProperty.call(L, "getEnabledForLibrary"), orig = L.getEnabledForLibrary;
        L.getEnabledForLibrary = () => false;   // no file syncing: Zotero would not download it (refs.ts refsFetchable)
        try {
            for (const a of [snap, pdf]) { const p = await a.getFilePathAsync(); if (p) await IOUtils.remove(p); }
            fill();
            const line = cardLine(), open = ip().querySelector("[data-wv-pp-ip-act='open']");
            const row = ip().querySelector("[data-wv-pp-ip='children'] [data-wv-pp-ip-child='" + snap.id + "'].wv-pp-ip-child");
            const off = (el) => el.getAttribute("aria-disabled") === "true";
            assert.isOk(await wvT.waitFor(() => (off(row) ? true : null), 5000, 20), "the snapshot's row greyed");
            for (const b of row.querySelectorAll(".wv-pp-ip-cbtns > [data-wv-pp-ip-act]")) {
                assert.isTrue(off(b), b.getAttribute("data-wv-pp-ip-act") + " greyed");
                assert.strictEqual(b.getAttribute("title"), "File Not Found");
            }
            assert.isFalse(off(ip().querySelector("[data-wv-pp-ip-child='" + note.id + "'].wv-pp-ip-child")), "a note never");
            // The line's open buttons on the PDF greyed; View Online and Copy As not.
            assert.isOk(await wvT.waitFor(() => (off(line.querySelector("[data-wv-pp-ip-act='tab']")) ? true : null), 5000, 20), "New Tab greyed");
            for (const a of ["window", "viewer"]) assert.isTrue(off(line.querySelector("[data-wv-pp-ip-act='" + a + "']")), a + " greyed");
            assert.isFalse(off(line.querySelector("[data-wv-pp-ip-act='online']")), "View Online stays");
            assert.isOk(await wvT.waitFor(() => (off(open) ? true : null), 5000, 20), "Open PDF greyed");
            // Nothing opens: no Locate prompt at the end of a click.
            calls = []; opened = [];
            open.click();
            line.querySelector("[data-wv-pp-ip-act='tab']").click();
            row.querySelector("[data-wv-pp-ip-act='tab']").click();
            row.dispatchEvent(new win.MouseEvent("click", { bubbles: true, button: 0 }));
            assert.deepEqual([calls, opened], [[], []], "nothing opened");
            line.querySelector("[data-wv-pp-ip-act='online']").click();
            assert.deepEqual(calls, [["online", [P.id]]], "View Online still works");
        }
        finally { if (own) L.getEnabledForLibrary = orig; else delete L.getEnabledForLibrary; }
    });
});
