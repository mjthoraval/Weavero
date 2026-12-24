/* global describe, it, before, after, assert, Zotero, wvT */

// List all Tabs: another main window's Researchers tab (a tab with no item) was missing from that window's rows, while
// the window's own list shows it (G-20261220-9, GUI campaign S03). Red before the fix: every case.
describe("Weavero — List all Tabs shows another window's Researchers tab (G-20261220-9)", function () {
    this.timeout(90000);
    let wv, win, w2 = null, tab = null, box = null;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabsMenuOtherWindowSections", "_wvTabsMenuRenderSections", "_wvPeopleTabOpen", "_wvPeopleTabClose"]) wvT.method(m);
        win = /** @type {any} */ (Zotero.getMainWindow());
        w2 = await wvT.openMainWindow();
        assert.isOk(w2, "a second main window");
        tab = wv._wvPeopleTabOpen(w2, { select: false });
        assert.isOk(tab, "fixture: Researchers open in the second window");
    });

    after(async function () {
        try { if (box) box.remove(); } catch (e) {}
        try { if (w2) wv._wvPeopleTabClose(w2); } catch (e) {}
        try { if (w2 && !w2.closed) w2.close(); } catch (e) {}
        if (w2) await wvT.waitFor(() => w2.closed, 10000);
        try { win.focus(); } catch (e) {}
    });

    const section = () => wv._wvTabsMenuOtherWindowSections(win).find((s) => s.win === w2);

    it("the other window's section has the tab, by its title; its click selects it there", async function () {
        const sec = section();
        assert.isOk(sec, "the window is listed though it has no document tab");
        const r = sec.tabs.find((x) => x.title === tab.title);
        assert.isOk(r, "the Researchers row: " + JSON.stringify(sec.tabs.map((x) => x.title)));
        r.onClick();
        await wvT.waitFor(() => w2.Zotero_Tabs.selectedID === tab.id, 5000, 50);
        assert.strictEqual(w2.Zotero_Tabs.selectedID, tab.id, "selected in its window");
    });

    it("its row: the person icon, right under the window's Library row, in no library group", function () {
        const doc = win.document;
        box = doc.createElement("div");
        doc.documentElement.appendChild(box);
        const had = wv._tabsMenuGroupByLibrary;
        try {
            wv._tabsMenuGroupByLibrary = true;
            wv._wvTabsMenuRenderSections(doc, box, box, [section()], { header: "h", row: "wv-otherwin-row", lib: "l", scope: "s" });
        }
        finally { wv._tabsMenuGroupByLibrary = had; }
        const rows = Array.from(box.querySelectorAll(".wv-otherwin-row"));
        const row = rows.find((x) => x.getAttribute("title") === tab.title);
        assert.isOk(row, "drawn: " + rows.map((x) => x.textContent).join(" | "));
        assert.strictEqual(row.previousElementSibling && row.previousElementSibling.getAttribute("data-wv-home"), "true", "after the Library row");
        assert.lengthOf(box.querySelectorAll(".wv-tabsmenu-sublib"), 0, "no library header for it");
        assert.notStrictEqual(row.getAttribute("draggable"), "true", "it stays in its window");
        const icon = row.querySelector(".tab-icon");
        assert.include(win.getComputedStyle(icon).backgroundImage, "url(", "its icon is drawn in a window that never opened Researchers");
        assert.strictEqual(icon.getAttribute("data-item-type"), "wvpeople");
    });

    // safe140 (review140 4.3, 2026-12-22): the row had no mark the filters look for: shown whatever was typed or tagged.
    it("the search and the tags: its row is matched by its title, and carries no tag", async function () {
        const panel = win.document.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
        const row = () => Array.from(list().querySelectorAll(".row")).find((r) => r.getAttribute("title") === tab.title && !r.hasAttribute("data-tab-id")) || null;
        const shown = () => { const r = row(); return !!r && !r.classList.contains("wv-tabs-menu-row-hidden") && !r.closest(".wv-tabs-menu-scope-hidden"); };
        const type = async (text) => {
            const input = panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
            input.value = text;
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            assert.isOk(await wvT.waitFor(() => panel._filterText === text.toLowerCase() || null, 3000, 20), "the panel took the text");
            await wvT.sleep(100);   // fixed-wait: the list's own pass after the text.
        };
        const tags = wv._tabsMenuTagFilter;
        panel.openPopup(win.document.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        try {
            assert.isOk(await wvT.waitFor(() => (panel.state === "open" && shown()) || null, 8000, 50), "fixture: listed");
            await type("wvnosuchtabquux");
            assert.isFalse(shown(), "a text that matches nothing hides it");
            await type(tab.title.slice(0, 6));
            assert.isTrue(shown(), "its title finds it");
            await type("");
            wv._tabsMenuTagFilter = { include: new Set(["WV-TEST no such tag"]), exclude: new Set() };
            wv._wvApplyTabsMenuRowFilters(panel);
            assert.isFalse(shown(), "a tag asked for: it carries none");
        }
        finally {
            if (tags === undefined) delete wv._tabsMenuTagFilter;
            else wv._tabsMenuTagFilter = tags;
            try { await type(""); } catch (e) {}
            panel.hidePopup();
        }
    });
});
