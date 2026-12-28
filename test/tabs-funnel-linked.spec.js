/* global describe, it, before, after, assert, Zotero, wvT */

// The Linked File tile of the tabs funnel (rolling review 12270905-2 I3, 2026-12-27). It compared the tile's own word with
// Zotero's kind of the item, which never says "linked": pressed, every document left the list and the bar, linked ones too;
// Alt+click hid nothing. The rule is the items filter's: linked files, with a type beside it linked files of that type.
describe("Weavero — tabs funnel: Linked File", function () {
    this.timeout(60000);
    const TAG = "wvlinkedtile", LINKED = "attachmentLinkedFile", PDF = "attachmentPDF";
    let wv, win, doc, ZT, panel, saved;
    const items = [], ids = new Map();   // name -> tab id
    // [name, link mode, content type, path]. Linked paths of Windows and of the others: Zotero's attachmentFilename throws on
    // another system's, and the tab then had no tag and was not found (2026-12-27).
    const FILES = [
        ["linked pdf", "LINKED_FILE", "application/pdf", "C:\\wv-test-none\\a.pdf"],
        ["stored pdf", "IMPORTED_FILE", "application/pdf", "storage:b.pdf"],
        ["linked png", "LINKED_FILE", "image/png", "/wv-test-none/c.png"],
        ["stored png", "IMPORTED_FILE", "image/png", "storage:d.png"],
        ["linked docx", "LINKED_FILE", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "C:\\wv-test-none\\e.docx"],
    ];
    const NAMES = [...FILES.map((f) => f[0]), "note"];
    const names = (l) => NAMES.filter((n) => l.includes(ids.get(n)));
    const choose = (include, exclude) => { wv._tabsMenuFileTypeFilter = { include: new Set(include), exclude: new Set(exclude) }; wv._wvTabsMenuFunnelChanged(panel); };
    const inBar = () => { const s = doc.getElementById("wv-tab-bar-filter-style"); return NAMES.filter((n) => !(s && s.textContent.includes("\"" + win.CSS.escape(ids.get(n)) + "\""))); };
    const inList = () => names(Array.from(panel.querySelectorAll(".row[data-tab-id]:not(.wv-tabs-menu-row-hidden)"), (r) => r.dataset.tabId));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = wvT.win(); doc = win.document; ZT = win.Zotero_Tabs;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter, on: wv._tabsMenuFilterTabBar, sort: wv._tabsMenuGroupByLibrary };
        for (const [name, mode, type, path] of FILES) {
            const a = /** @type {any} */ (new Zotero.Item("attachment"));
            a.libraryID = Zotero.Libraries.userLibraryID;
            a.attachmentLinkMode = Zotero.Attachments["LINK_MODE_" + mode];
            a.attachmentContentType = type;
            a.attachmentPath = path;
            a.setField("title", "WV-TEST tile " + name);
            a.addTag(TAG + " " + name);
            await a.saveTx();
            items.push(a);
            ids.set(name, ZT.add({ type: "reader-unloaded", title: "Tile " + name, data: { itemID: a.id }, select: false }).id);
        }
        const note = new Zotero.Item("note");
        note.setNote("<p>WV-TEST tile note</p>");
        note.addTag(TAG + " note");
        await note.saveTx();
        items.push(note);
        ids.set("note", ZT.add({ type: "note-unloaded", title: "Tile note", data: { itemID: note.id }, select: false }).id);
        wv._tabsMenuFilterTabBar = true;
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
    });
    after(async function () {
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        for (const [k, v] of [["_tabsMenuTagFilter", saved.tf], ["_tabsMenuFilterTabBar", saved.on]]) { if (v === undefined) delete wv[k]; else wv[k] = v; }
        wv._tabsMenuGroupByLibrary = saved.sort;
        try { if (panel.state === "open") { panel.refreshList(); panel.hidePopup(); } } catch (e) {}
        try { const s = doc.getElementById("wv-tab-bar-filter-style"); if (s) s.remove(); } catch (e) {}
        try { ZT.close([...ids.values()]); } catch (e) {}
        await wvT.erase(...items);
    });

    const CASES = [
        ["Linked File: the linked files", [LINKED], [], ["linked pdf", "linked png", "linked docx"]],
        ["with PDF beside it: the linked PDFs", [LINKED, PDF], [], ["linked pdf"]],
        ["with Image beside it: the linked images", [LINKED, "attachmentImage"], [], ["linked png"]],
        ["with Other File beside it: the linked files of no other type", [LINKED, "attachmentFile"], [], ["linked docx"]],
        ["with Note beside it: the linked files and the notes", [LINKED, "note"], [], ["linked pdf", "linked png", "linked docx", "note"]],
        ["Alt+click: no linked file", [], [LINKED], ["stored pdf", "stored png", "note"]],
        ["PDF, and Alt+click on Linked File: the stored PDFs", [PDF], [LINKED], ["stored pdf"]],
        ["Image alone: stored and linked", ["attachmentImage"], [], ["linked png", "stored png"]],
        ["Alt+click on Note and on Linked File: neither", [], ["note", LINKED], ["stored pdf", "stored png"]],
    ];
    for (const byLibrary of [true, false]) {
        describe(byLibrary ? "the list by library" : "the plain list", () => {
            before(() => { wv._tabsMenuGroupByLibrary = byLibrary; });
            for (const [what, include, exclude, want] of /** @type {[string, string[], string[], string[]][]} */ (CASES)) {
                it(what, () => {
                    choose(include, exclude);
                    assert.deepEqual(inBar(), want, "the tab bar");
                    assert.deepEqual(inList(), want, "the list");
                });
            }
        });
    }
    it("the tags of the tabs left out are faded, those of the linked files not", () => {
        wv._tabsMenuFileTypeFilter = { include: new Set([LINKED]), exclude: new Set() };
        const pop = doc.createElement("div");
        wv._wvTabsTagBlock(doc, pop, panel, () => {});
        const faded = (n) => {
            const c = Array.from(pop.querySelectorAll(".wv-tabs-tag-chip")).find((x) => x.dataset.tag === TAG + " " + n);
            assert.isOk(c, "a chip for " + n);
            return c.classList.contains("wv-tabs-tag-faded");
        };
        assert.deepEqual(NAMES.filter(faded), ["stored pdf", "stored png", "note"]);
    });
});
