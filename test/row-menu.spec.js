/* global describe, it, before, after, afterEach, assert, Zotero, wvT, Services, PathUtils, IOUtils, atob */
// The right-click menu of ONE row of papers (row-menu.ts, rowmenu149; MJT 2026-12-26: "Why is the right click menu
// opening the popup window? I would expect a classical menu with action options"): plain entries, Zotero's words and
// order, no card; built whole before it opens, with no request. The dot keeps the card (refs-multi.spec.js "the dot
// opens the reference's menu"). The surfaces' own right-clicks are in their specs (cited-by, feeds, people-ipane-buttons,
// connections-window, set-lists).
// Items are made in the runner's My Library and in a group of its own, erased at the end; nothing is opened, no network.
describe("Weavero — the right-click menu of one row: actions, no card", function () {
    this.timeout(90000);
    const ID = "wv-row-menu", FTL = /** @type {any} */ (Zotero).ftl;
    let wv, win, doc, MY, paper, citing, bare, pdf, extra, note, group, away, acted, kids, listHost;
    const made = [], hadOwn = {};
    const ctx = (o) => Object.assign({ wvLib: true, itemID: citing.id, _window: win, tabID: null, type: "pdf" }, o || {});
    const cites = () => [{ page: 1, label: "2", pre: "Drops rebound ", cite: "[1]", post: " on plates.", rects: [[1, 72, 700, 90, 712]], block: 0 }, { page: 3, label: "4", pre: "as shown by ", cite: "[1]", post: " for water.", rects: [[3, 72, 500, 90, 512]], block: 4 }];
    const entry = (o) => Object.assign({ text: "[1] Hale, R. 2016 Rebound of drops on warm plates. J. Test Mech. 48, 365-391.", label: "[1]", rects: [[0, 72, 700, 90, 712]], cites: cites() }, o || {});
    const lacking = () => entry({ text: "[3] Foster, K. 2021 Thin films on soft substrates. J. Test Mech. 90, 1-9. https://doi.org/10.5555/wv-row-1", label: "[3]" });
    const stubOwn = (name, fn) => {
        if (!(name in hadOwn)) hadOwn[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined;
        wv[name] = fn;
    };
    const unstub = () => { for (const n of Object.keys(hadOwn)) { if (hadOwn[n] === undefined) delete wv[n]; else wv[n] = hadOwn[n]; delete hadOwn[n]; } };
    const at = () => [Math.round(win.mozInnerScreenX + 200), Math.round(win.mozInnerScreenY + 200)];
    const bareText = (s) => String(s || "").replace(/[\u2066-\u2069]/g, "");
    const actOf = (c) => c.localName === "menuseparator" ? "|" : c.getAttribute("data-wv-am") || c.getAttribute("data-wv-search-in") || c.getAttribute("data-wv-refs-act");
    const acts = (m) => Array.from(m.children).map(actOf);
    const item = (m, act) => m.querySelector(':scope > [data-wv-refs-act="' + act + '"]');
    async function up(open) {
        const m = await wvT.menuOpen(win, () => doc.getElementById(ID), open);
        assert.ok(m, "the menu on screen: " + wvT.menuSaid);
        return m;
    }
    async function close() {
        const m = doc.getElementById(ID);
        if (m) { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => (!m.isConnected || m.state === "closed" || null), 3000, 20); }
    }
    /** An entry of the submenu `act`, opened for real, run. */
    async function runIn(m, act, pick) {
        const menu = item(m, act), sub = menu.querySelector(":scope > menupopup");
        menu.open = true;
        assert.ok(await wvT.waitFor(() => (sub.state === "open" || null), 5000, 20), act + " opens (" + sub.state + ")");
        const mi = pick(sub);
        assert.ok(mi, act + ": the entry");
        mi.doCommand();
        await wvT.waitFor(() => (!m.isConnected || m.state === "closed" || null), 3000, 20);
    }
    async function article(title, o = {}) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = o.lib || MY;
        it.setField("title", title);
        if (o.doi) it.setField("DOI", o.doi);
        await it.saveTx({ skipSelect: true });
        made.unshift(it);
        return it;
    }
    async function fileOf(parent, name, type, bytes) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-rowmenu-" + Date.now() + "-" + Math.floor(Math.random() * 1e6));
        await IOUtils.makeDirectory(dir);
        const path = PathUtils.join(dir, name);
        await IOUtils.writeUTF8(path, bytes || "WV-TEST " + name);
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = type;
        await att.saveTx({ skipSelect: true });
        made.unshift(att);
        await IOUtils.remove(dir, { recursive: true });
        return att;
    }
    function rowOf(c, e, it) {
        listHost = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(listHost);
        wv._wvRefsSecRow(listHost, doc, c, { i: 1, entry: e, hit: it ? { ids: [it.id], how: "doi", pdf: true, away: null, others: 0 } : null }, [], new Set(), []);
        return listHost.querySelector(".wv-refs-sec-row");
    }
    const rightClick = (el) => el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: at()[0], screenY: at()[1], view: win }));
    const spy = () => {
        acted = []; kids = [];
        stubOwn("_wvRefsAct", async (_c, act, ids) => { acted.push([act, ids.slice()]); return true; });
        stubOwn("_wvRefsOpenChild", async (_c, id) => { kids.push(id); return true; });
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRowMenu", "_wvRowWebMenu", "_wvRowAddTo", "_wvRefsAct", "_wvRefsOpenChild", "_wvRefsSecRow", "_wvRmMenu"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        MY = Zotero.Libraries.userLibraryID;
        paper = await article("Rebound of drops on warm plates", { doi: "10.5555/wv-row-have" });
        citing = await article("Splashing of drops on thin films");
        bare = await article("A paper without a file");
        pdf = await fileOf(paper, "Main text.pdf", "application/pdf", wvT.minimalPDFBytes());
        extra = await fileOf(paper, "Supplementary data.txt", "text/plain");
        note = new Zotero.Item("note");
        note.parentID = paper.id;
        note.setNote("<p>WV-TEST the note of the paper</p>");
        await note.saveTx({ skipSelect: true });
        made.unshift(note);
        group = new Zotero.Group();
        let id = Zotero.Utilities.rand(10000, 1000000);
        while (Zotero.Groups.get(id)) id = Zotero.Utilities.rand(10000, 1000000);
        Object.assign(group, { id, name: "WV-TEST row group", description: "", editable: true, filesEditable: true, version: 1234, archived: false });
        await group.saveTx();
        away = await article("Rebound of drops on warm plates", { lib: group.libraryID });
    });
    afterEach(async function () { await close(); unstub(); if (listHost) listHost.remove(); listHost = null; });
    after(async function () {
        await wvT.erase(...made);
        if (group && group.id) await group.eraseTx();
    });

    it("a right-click on a reference you have: actions in Zotero's words and order, no card, no abstract, no button row", async function () {
        spy();
        const m = await up(() => rightClick(rowOf(ctx(), entry(), paper)));
        assert.isNull(m.querySelector(".wv-refs-card, menugroup:not(.wv-cites-places), menucaption"), "plain entries only");
        const conn = wv._wvPref("connectionsWindow") === true ? ["connections"] : [], split = wv._wvRefsCanSplit(ctx()) ? ["split"] : [];
        const open = Zotero.Prefs.get("openReaderInNewWindow") ? ["window", "tab", ...split] : ["tab", ...split, "window"];
        assert.deepEqual(acts(m), [...open, "online", "viewer", "attachments", "child", "|", "goto", "cites", "|", "library", ...conn, "|", "copy-as", "|", "report"]);
        const [msg] = FTL.formatMessagesSync([{ id: "item-menu-viewAttachment", args: { attachmentType: "pdf", numAttachments: 1, openIn: "tab" } }]);
        assert.equal(item(m, "tab").getAttribute("label"), msg.attributes.find((a) => a.name === "label").value, "Zotero's own words");
        assert.equal(item(m, "library").getAttribute("label"), FTL.formatValueSync("general-show-in-library"));
        for (const c of m.querySelectorAll("menuitem, menu")) assert.isOk(c.getAttribute("label"), "every entry has its words: " + actOf(c));
        // The words of an entry without an icon start where the others' do.
        // On a Mac the system draws the menu: its words have no box here (GitHub's, 2026-12-28).
        const starts = Zotero.isMac ? [["", 0]] : Array.from(m.querySelectorAll(":scope > menuitem, :scope > menu")).map((c) => [actOf(c), Math.round(Array.from(c.querySelectorAll(":scope > .menu-text, :scope > .menu-iconic-text")).find((t) => t.getBoundingClientRect().width > 0).getBoundingClientRect().left)]);
        assert.lengthOf(new Set(starts.map((x) => x[1])), 1, JSON.stringify(starts));
        // Not by the iconic class, with which Zotero 11 draws an empty square there.
        for (const a of ["goto", "report"]) assert.isFalse(item(m, a).classList.contains("menuitem-iconic"), a + ": no frame for an icon it has not");
        // Several attachments: a submenu of all; the one note: itself.
        assert.sameMembers(Array.from(item(m, "attachments").querySelectorAll("menuitem")).map((x) => Number(x.getAttribute("data-wv-refs-child"))), [pdf.id, extra.id]);
        assert.equal(item(m, "child").getAttribute("data-wv-refs-child"), String(note.id));
        assert.equal(bareText(item(m, "cites").getAttribute("label")), "Cited on · 2");
        assert.lengthOf(item(m, "cites").querySelectorAll("menuitem"), 2, "every place");
        assert.include(item(m, "goto").getAttribute("label"), "Splashing of drops on thin films");
    });

    it("each action does what the card's does", async function () {
        const open = (o) => up(() => wv._wvRowMenu(ctx(), [paper.id], doc.documentElement, Object.assign({ at: at(), entry: entry(), report: "references" }, o || {})));
        spy();
        for (const [act, ids] of /** @type {Array<[string, number[]]>} */ ([["tab", [pdf.id]], ["split", [pdf.id]], ["window", [pdf.id]], ["viewer", [pdf.id]], ["online", [paper.id]]])) {
            const m = await open();
            if (act === "split" && !item(m, "split")) { await close(); continue; }
            acted = [];
            item(m, act).doCommand();
            assert.ok(await wvT.waitFor(() => (acted.length || null), 3000, 20), act + " ran");
            assert.deepEqual(acted, [[act, ids]], act);
            await close();
        }
        await runIn(await open(), "attachments", (s) => s.querySelector('[data-wv-refs-child="' + extra.id + '"]'));
        assert.ok(await wvT.waitFor(() => (kids.length || null), 3000, 20));
        item(await open(), "child").doCommand();
        assert.ok(await wvT.waitFor(() => (kids.length === 2 || null), 3000, 20));
        assert.deepEqual(kids, [extra.id, note.id], "an attachment from the submenu, the note from its entry");
        await close();
        const shown = [], libs = [], reports = [], conn = [];
        stubOwn("_wvRefsShowEntry", (_c, e) => { shown.push(e.cite ? "place" : "entry"); return true; });
        stubOwn("_wvRefsShowInLibrary", async (it) => { libs.push(it.id); return true; });
        stubOwn("_wvRefsReportOpen", (spec) => { reports.push([spec.surface, spec.linked && spec.linked.id]); });
        stubOwn("_wvConnOpen", (_w, it) => { conn.push(it.id); });
        await runIn(await open(), "cites", (s) => s.querySelectorAll("menuitem")[1]);
        assert.ok(await wvT.waitFor(() => (shown.length || null), 3000, 20));
        for (const act of ["goto", "library", "report"]) { item(await open(), act).doCommand(); await wvT.waitFor(() => ((act === "goto" ? shown.length > 1 : act === "library" ? libs.length : reports.length) || null), 3000, 20); await close(); }
        assert.deepEqual([shown, libs, reports], [["place", "entry"], [paper.id], [["references", paper.id]]]);
        await wvT.withPref("weavero.connectionsWindow", true, async () => { item(await open(), "connections").doCommand(); await wvT.waitFor(() => (conn.length || null), 3000, 20); await close(); });
        assert.deepEqual(conn, [paper.id], "Show Connections");
        await wvT.withPref("weavero.connectionsWindow", false, async () => { assert.isNull(item(await open(), "connections"), "its window off: no entry"); await close(); });
        const copy = await open();
        item(copy, "copy-as").open = true;
        assert.ok(await wvT.waitFor(() => (item(copy, "copy-as").querySelectorAll("menuitem").length > 1 || null), 3000, 20), "Copy As: its entries");
    });

    it("a paper without a file: no Open entry; copies in several libraries: Show in Library is their submenu", async function () {
        let m = await up(() => wv._wvRowMenu(ctx(), [bare.id], doc.documentElement, { at: at() }));
        for (const a of ["tab", "split", "window", "viewer", "attachments", "child", "goto", "cites", "report"]) assert.isNull(item(m, a), a);
        assert.notEqual(m.firstElementChild.localName, "menuseparator");
        assert.notEqual(m.lastElementChild.localName, "menuseparator");
        await close();
        const libs = [];
        stubOwn("_wvRefsShowInLibrary", async (it) => { libs.push(it.id); return true; });
        m = await up(() => wv._wvRowMenu(ctx(), [paper.id, away.id], doc.documentElement, { at: at() }));
        assert.equal(item(m, "libraries").getAttribute("label"), FTL.formatValueSync("general-show-in-library"));
        await runIn(m, "libraries", (s) => s.querySelector('[data-wv-refs-copy="' + away.id + '"]'));
        assert.ok(await wvT.waitFor(() => (libs.length || null), 3000, 20));
        assert.deepEqual(libs, [away.id], "the group's copy");
    });

    it("Zotero's settings: windows first, or PDFs in another application (one entry, no place)", async function () {
        spy();
        const open = () => up(() => wv._wvRowMenu(ctx(), [paper.id], doc.documentElement, { at: at() }));
        await wvT.withPref("openReaderInNewWindow", true, async () => { assert.equal(acts(await open())[0], "window"); await close(); });
        await wvT.withPref("openReaderInNewWindow", false, async () => { assert.equal(acts(await open())[0], "tab"); await close(); });
        const had = Zotero.Prefs.get("fileHandler.pdf");
        Zotero.Prefs.set("fileHandler.pdf", "/usr/bin/wv-test-viewer");
        try {
            const m = await open();
            for (const a of ["tab", "split", "window", "viewer"]) assert.isNull(item(m, a), a);
            item(m, "external").doCommand();
            assert.ok(await wvT.waitFor(() => (acted.length || null), 3000, 20));
            assert.deepEqual(acted, [["tab", [pdf.id]]], "opened there, as the New Tab button does");
        }
        finally { if (had) Zotero.Prefs.set("fileHandler.pdf", had); else Zotero.Prefs.clear("fileHandler.pdf"); }
    });

    it("open already: the tooltip says where the click goes; New Window only for another window", async function () {
        const place = { itemID: pdf.id, winKey: "m0", tabID: "t", title: "Main text", winName: "Window 1", loaded: true, selected: false, beside: false, here: true, lastActivated: 0, order: 1 };
        stubOwn("_wvOpenPlaces", () => [place]);
        const m = await up(() => wv._wvRowMenu(ctx(), [paper.id], doc.documentElement, { at: at() }));
        assert.equal(item(m, "tab").getAttribute("tooltiptext"), wv._wvOpenTipText([place], "tab", null));
        assert.isNull(item(m, "window").getAttribute("tooltiptext"), "a new window all the same");
    });

    it("a reference you do not have: Add, Add To, its page, its places, the report; Add To's entry adds it there", async function () {
        const adds = [];
        stubOwn("_wvAmAdd", async (_w, ids, _hint, to) => { adds.push([ids.doi, to || null]); return null; });
        const row = rowOf(ctx(), lacking(), null);
        const m = await up(() => rightClick(row));
        assert.isNull(m.querySelector(".wv-refs-card, menugroup:not(.wv-cites-places)"), "plain entries only");
        assert.deepEqual(acts(m), ["web", "|", "goto", "cites", "|", "add", "add-to", "|", "report"]);
        assert.equal(item(m, "add-to").getAttribute("label"), "Add To");
        assert.equal(bareText(item(m, "web").getAttribute("acceltext")), "doi.org/10.5555/wv-row-1");
        const find = (s) => Array.from(s.querySelectorAll("menuitem, menu")).find((x) => x.getAttribute("label") === group.name);
        const menu = item(m, "add-to");
        menu.open = true;
        assert.ok(await wvT.waitFor(() => (find(menu) || null), 5000, 20), "every library that takes it");
        await close();
        let chosen = null;
        stubOwn("_wvAmTargetFill", (_menu, _target, choose) => { chosen = choose; });
        const m2 = await up(() => wv._wvRowWebMenu(ctx(), lacking(), doc.documentElement, { at: at() }));
        item(m2, "add-to").open = true;
        assert.ok(await wvT.waitFor(() => (chosen || null), 5000, 20));
        chosen({ libraryID: group.libraryID, collectionID: null });
        assert.ok(await wvT.waitFor(() => (adds.length || null), 3000, 20));
        assert.deepEqual(adds, [["10.5555/wv-row-1", { libraryID: group.libraryID, collectionID: null }]]);
        assert.ok(await wvT.waitFor(() => (!doc.getElementById(ID) || null), 3000, 20), "the menu closed");
    });

    it("what the caller adds is after the Open entries, its last entries before the report", async function () {
        const ran = [];
        const m = await up(() => wv._wvRowMenu(ctx(), [paper.id], doc.documentElement, { at: at(), entry: entry(), report: "cited-by", extra: [{ act: "center", label: "WV one", tip: "WV tip", onCommand: () => ran.push(1) }],
            tail: (p) => { const mi = doc.createXULElement("menuitem"); mi.setAttribute("label", "WV tail"); mi.setAttribute("data-wv-refs-act", "tail"); p.appendChild(mi); } }));
        const a = acts(m);
        assert.isBelow(a.indexOf("viewer"), a.indexOf("center"));
        assert.isBelow(a.indexOf("center"), a.indexOf("goto"));
        assert.deepEqual(a.slice(-5), ["copy-as", "|", "tail", "|", "report"]);
        assert.equal(item(m, "center").getAttribute("tooltiptext"), "WV tip");
        item(m, "center").doCommand();
        assert.ok(await wvT.waitFor(() => (ran.length || null), 3000, 20));
    });

    it("the menu key opens it under the row; a library not loaded yet: loaded, then the menu, once", async function () {
        const row = rowOf(ctx(), entry(), paper);
        row.setAttribute("tabindex", "-1");
        row.focus();
        await up(() => row.dispatchEvent(new win.KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true })));
        await close();
        const now = wv._wvRefsItemNow;
        let loaded = 0;
        stubOwn("_wvRefsItemNow", (id) => (loaded ? now.call(wv, id) : null));
        stubOwn("_wvRefsItemLoad", async () => { loaded++; return paper; });
        const m = await up(() => { loaded = 0; wv._wvRowMenu(ctx(), [paper.id], row, { at: null }); });
        assert.isOk(item(m, "tab"));
        assert.equal(loaded, 1);
    });

    // Built whole, then opened: the time from the click to the menu on the screen, and no request on the way.
    it("opens at once and asks nothing of the network", async function () {
        const real = Zotero.HTTP.request, asked = [];
        Zotero.HTTP.request = async (_m, url) => { asked.push(url); throw new Error("WV-TEST no network"); };
        const times = { owned: [], lacking: [] };
        try {
            for (const [kind, e, it] of [["owned", entry(), paper], ["lacking", lacking(), null]]) {
                const row = rowOf(ctx(), e, it);
                for (let i = 0; i < 6; i++) {
                    let t0 = 0, built = 0, shown = 0;
                    const on = (ev) => { if (ev.target.id === ID) shown = win.performance.now(); };
                    win.addEventListener("popupshown", on, true);
                    try { await up(() => { t0 = win.performance.now(); rightClick(row); built = win.performance.now(); }); }
                    finally { win.removeEventListener("popupshown", on, true); }
                    times[kind].push([Math.round((built - t0) * 10) / 10, Math.round((shown - t0) * 10) / 10]);
                    const box = doc.getElementById(ID).getBoundingClientRect();
                    await wvT.sleep(150);   // fixed-wait: a late change would resize it by now
                    const then = doc.getElementById(ID).getBoundingClientRect();
                    assert.deepEqual([then.width, then.height], [box.width, box.height], "no resizing on screen");
                    await close();
                    await wvT.sleep(20);   // fixed-wait: the next opening is its own
                }
                listHost.remove();
            }
        }
        finally { Zotero.HTTP.request = real; }
        Services.console.logStringMessage("[wv-test] row menu [built, shown] ms: " + JSON.stringify(times));
        dump("[wv-test] row menu [built, shown] ms: " + JSON.stringify(times) + "\n");
        if (outDir()) { await IOUtils.makeDirectory(outDir(), { ignoreExisting: true }); await IOUtils.writeUTF8(PathUtils.join(outDir(), "times-z" + major() + ".json"), JSON.stringify(times)); }
        assert.deepEqual(asked, [], "no request");
        for (const k of Object.keys(times)) assert.isBelow(times[k].map((t) => t[0]).sort((a, b) => a - b)[3], 100, k + ", built in ms: " + JSON.stringify(times[k]));
    });

    // Pictures, light and dark: only when WV_TEST_OUT names a folder. A menu is a window of its own, which drawSnapshot
    // does not hold: its entries are copied onto a menu-coloured block (as search-in.spec.js).
    function outDir() { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "rowmenu-shots") : ""; } catch (e) { return ""; } }
    const major = () => String(Services.appinfo.version).split(".")[0];
    async function shot(name, pops) {
        const H = "http://www.w3.org/1999/xhtml", host = doc.createElementNS(H, "div");
        host.setAttribute("style", "position: fixed; top: 40px; left: 30px; z-index: 2147483647; display: flex; align-items: flex-start; gap: 4px; padding: 12px; background: Field;");
        for (const p of pops) {
            const box = doc.createXULElement("vbox");
            box.setAttribute("style", "appearance: none; background: Menu; color: MenuText; border: 1px solid ThreeDShadow; border-radius: 6px; padding: 4px 0; min-width: 220px;");
            for (const k of Array.from(p.children)) box.appendChild(k.cloneNode(k.localName !== "menu"));
            box.toggleAttribute("data-gutter", p.hasAttribute("needsgutter"));
            host.appendChild(box);
        }
        await close();
        doc.documentElement.appendChild(host);
        for (const i of Array.from(host.querySelectorAll(".menu-icon"))) i.setAttribute("style", "-moz-context-properties: fill, fill-opacity; fill: var(--fill-secondary);" + (i.closest("[data-gutter]") ? " display: revert;" : ""));
        try {
            await wvT.sleep(300);   // fixed-wait: the copy's layout and the theme's repaint
            const r = host.getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = doc.createElementNS(H, "canvas");
            c.width = bmp.width;
            c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]);
            await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
            await IOUtils.write(PathUtils.join(outDir(), name + "-z" + major() + ".png"), Uint8Array.from(bin, (x) => x.charCodeAt(0)));
        }
        finally { host.remove(); }
    }
    it("pictures of the four menus, light and dark (only with WV_TEST_OUT)", async function () {
        if (!outDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark || null), 3000, 50), tone);
                await wvT.withPref("weavero.connectionsWindow", true, async () => {
                    let m = await up(() => rightClick(rowOf(ctx(), entry(), paper)));
                    await shot("owned-" + tone, [m, item(m, "attachments").querySelector("menupopup"), item(m, "cites").querySelector("menupopup")]);
                    listHost.remove();
                    m = await up(() => rightClick(rowOf(ctx(), lacking(), null)));
                    await shot("not-owned-" + tone, [m]);
                    m = await up(() => wv._wvRowMenu(ctx({ itemID: citing.id }), [paper.id], doc.documentElement, { at: at(), report: "cited-by", goAtt: pdf.id }));
                    await shot("citing-" + tone, [m]);
                    m = await up(() => wv._wvRowMenu(ctx({ wvLib: false }), [paper.id, away.id], doc.documentElement, { at: at(), entry: entry(), report: "references", extra: [{ act: "center", label: "Put in the Center", onCommand: () => {} }] }));
                    await shot("libraries-center-" + tone, [m, item(m, "libraries").querySelector("menupopup")]);
                });
                listHost.remove();
                listHost = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                doc.documentElement.appendChild(listHost);
                const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
                listHost.appendChild(list);
                wv._wvRmListInit(list, "r1");
                for (const [i, it] of [[1, paper], [2, bare], [3, null]]) wv._wvRefsSecRow(list, doc, ctx(), { i, entry: it ? entry({ label: "[" + i + "]" }) : lacking(), hit: it ? { ids: [it.id], how: "doi", pdf: true, away: null, others: 0 } : null }, [], new Set(), []);
                const rows = list.querySelectorAll(".wv-refs-sec-row");
                wv._wvRmMenu(list, Array.from(rows), at());
                const several = await wvT.waitFor(() => { const p = doc.getElementById("wv-rm-menu"); return p && p.state === "open" ? p : null; }, 5000, 20);
                assert.ok(several, "the menu for several");
                const copy = doc.createXULElement("menupopup");
                copy.toggleAttribute("needsgutter", several.hasAttribute("needsgutter"));
                for (const k of Array.from(several.children)) copy.appendChild(k.cloneNode(k.localName !== "menu"));
                several.hidePopup();
                await shot("several-" + tone, [copy]);
                listHost.remove();
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} }
    });
});
