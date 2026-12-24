/* global describe, it, before, afterEach, assert, Zotero, wvT */

// List All Tabs, the "x" that clears its Search Tabs field: shown only with text in the field. Zotero empties the field when
// its menu closes (tabsMenuPanel.js _handleHiding), without an `input` event, and the x followed that event only: after
// typing and closing, it stood on the empty field at the next opening (seen in the pictures of 2026-12-23). A reader
// window's list keeps its text over a closing, so its x stays with it.

describe("Weavero — List all Tabs: the clear button of Search Tabs follows the field", function () {
    this.timeout(60000);
    let win, doc, panel;

    const shown = (w, x) => !!x && w.getComputedStyle(x).display !== "none";
    const type = (w, field, text) => {
        field.value = text;
        field.dispatchEvent(new w.Event("input", { bubbles: true }));
    };
    const closed = async (p) => {
        try { p.hidePopup(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => (p.state === "closed" ? true : null), 5000, 50), "fixture: the list closed");
    };
    const opened = (p) => wvT.waitFor(() => (p.state === "open" ? true : null), 5000, 50);

    before(function () {
        wvT.method("_setupTabsMenuFileTypeFilter");
        win = wvT.win();
        doc = win.document;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
    });

    afterEach(async function () {
        if (panel && panel.state !== "closed") await closed(panel);
    });

    it("the main window: no x on the empty field at the next opening; with text it is back, and it clears", async function () {
        const field = panel.querySelector("#zotero-tabs-menu-filter");
        const x = await wvT.waitFor(() => panel.querySelector("#wv-tabs-menu-clear-btn"), 5000, 50);
        assert.isOk(x, "fixture: the clear button");
        const open = async () => {
            panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
            assert.isOk(await opened(panel), "fixture: the menu open");
        };
        await open();
        assert.deepEqual([field.value, shown(win, x)], ["", false], "opened");
        const pad = win.getComputedStyle(field).paddingInlineEnd;
        type(win, field, "wvclearx");
        assert.isTrue(shown(win, x), "with text");
        await closed(panel);

        await open();
        assert.equal(field.value, "", "Zotero emptied the field as the menu closed");
        assert.isFalse(shown(win, x), "no x on the empty field");
        assert.equal(win.getComputedStyle(field).paddingInlineEnd, pad, "nor the room for it");

        type(win, field, "wvclearx");
        assert.isTrue(shown(win, x), "with text again");
        x.click();
        assert.deepEqual([field.value, shown(win, x)], ["", false], "cleared");
    });

    it("a reader window's list: the text and its x stay together over a closing, and go together", async function () {
        const parent = await wvT.createItem("journalArticle", { title: "WV-TEST clear x parent" });
        const pdf = await wvT.createTestPDFItem("wv-clear-x", { parentItemID: parent.id });
        const prefs0 = {};
        for (const k of ["weavero.enableTabsAndWindows", "weavero.compactTitleBar", "weavero.compactTitleBarReader"]) {
            prefs0[k] = Zotero.Prefs.get(k);
            Zotero.Prefs.set(k, true);
        }
        let rw = null;
        try {
            const reader = /** @type {any} */ (await Zotero.Reader.open(pdf.id, null, { openInWindow: true }));
            rw = reader && reader._window;
            assert.isOk(rw, "fixture: a reader window");
            await reader._initPromise;
            const b = await wvT.waitFor(() => rw.document.querySelector(".wv-window-tablist-btn"), 15000, 100);
            assert.isOk(b, "fixture: its List all Tabs button");
            const open = async () => {
                await wvT.sleep(250);   // fixed-wait: the button takes no press for 200 ms after its list closed.
                b.click();
                const p = rw.document.getElementById("wv-window-tablist-panel");
                assert.isOk(p && await opened(p), "fixture: its list open");
                return p;
            };
            const p = await open();
            const field = p.querySelector("#wv-wtl-filter"), x = p.querySelector("#wv-wtl-clear-btn");
            assert.deepEqual([field.value, shown(rw, x)], ["", false], "opened");
            type(rw, field, "wvclearx");
            assert.isTrue(shown(rw, x), "with text");
            await closed(p);
            await open();
            assert.deepEqual([field.value, shown(rw, x)], ["wvclearx", true], "opened again: the text and its x");
            x.click();
            assert.deepEqual([field.value, shown(rw, x)], ["", false], "cleared");
            await closed(p);
            await open();
            assert.deepEqual([field.value, shown(rw, x)], ["", false], "opened a third time");
        }
        finally {
            for (const k of Object.keys(prefs0)) { if (prefs0[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, prefs0[k]); }
            try { if (rw) rw.close(); } catch (e) {}
            wvT.purgeDeadReaders();
            await wvT.erase(pdf, parent);
        }
    });
});
