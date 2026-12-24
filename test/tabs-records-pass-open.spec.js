/* global wvT */
// Issue #78 (plan §15 measure 4), review 2026-12-12: the records pass draws the
// stored sessions' bodies at idle while the panel is open. The reader list is
// rendered BEFORE its panel opens (reader.ts: _wvWTRenderTabListPanel, then
// openPopup), so a pass started then stopped at its first slice and every
// stored session stayed hidden as pending under a filter. A pass asked for a
// closed panel now starts at that panel's popupshown. A scratch panel in the
// main window, the session renderer and the end pass stubbed on the instance.

describe("Weavero -- List all Tabs: the records pass on a list drawn before its panel opens", function () {
    this.timeout(30000);
    let wv, win, doc, panel, box, ends;

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTmRecordsPass", "_wvTmLoadPendingNow", "_wvWTRenderTabListPanel"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
    });

    beforeEach(function () {
        ends = 0;
        panel = doc.createXULElement("panel");
        panel.id = "wv-test-records-panel";
        const list = doc.createElement("div");
        box = doc.createElement("div");
        box.className = "wv-sessmenu-scope";
        box.setAttribute("data-wv-records", "pending");
        list.appendChild(box);
        panel.appendChild(list);
        (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(panel);
        wv._wvTabSessionRenderTabRows = (d, body) => {
            const row = d.createElement("div");
            row.className = "row wv-test-record";
            body.appendChild(row);
        };
        wv._wvApplyTabsMenuRowFilters = () => { ends++; };
    });

    afterEach(function () {
        try { if (panel.state === "open") panel.hidePopup(); } catch (e) {}
        panel.remove();
        delete wv._wvTabSessionRenderTabRows;
        delete wv._wvApplyTabsMenuRowFilters;
    });

    it("asked while the panel is closed: drawn once the panel opens, then the filter pass runs", async function () {
        assert.strictEqual(panel.state, "closed", "fixture: the panel is closed");
        wv._wvTmRecordsPass(panel, [{ box, sess: { id: "wv-test-rec" } }]);
        panel.openPopupAtScreen(0, 0, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
        assert.isOk(await wvT.waitFor(() => !box.hasAttribute("data-wv-records"), 5000), "the pending session drawn after the open");
        assert.isOk(box.querySelector(".wv-sess-body .wv-test-record"), "its records");
        assert.isOk(await wvT.waitFor(() => ends > 0, 5000), "the filter pass ran at the end");
    });

    it("the list rebuilt before the panel opens: the old pass does not run", async function () {
        wv._wvTmRecordsPass(panel, [{ box, sess: { id: "wv-test-rec" } }]);
        panel._wvTmGen = (panel._wvTmGen || 0) + 1;
        panel.openPopupAtScreen(0, 0, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
        await wvT.sleep(400); // fixed-wait: an idle slice of the stale pass would land within it
        assert.strictEqual(box.getAttribute("data-wv-records"), "pending", "left to the new list's own pass");
        assert.strictEqual(ends, 0);
    });

    // 249dfa3a8, 098c4e49d (reader.ts's list has no refreshList: it is drawn again when a library's items end loading).
    // One paper shows in several rows, its live tabs and its records in stored sessions.
    it("a library's items loaded while the list is open: the row the arrow keys had highlighted stays the one highlighted", async function () {
        const rows = [["data-tab-id", "t1"], ["data-wv-itemid", "501"], ["data-wv-itemid", "502"], ["data-wv-itemid", "501"], ["data-wv-itemid", "501"]];
        const list = panel.firstElementChild;
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvWTRenderTabListPanel"), was = wv._wvWTRenderTabListPanel;
        const draw = () => {
            list.replaceChildren(...rows.map(([a, v]) => { const r = doc.createElement("div"); r.className = "row"; r.setAttribute(a, v); return r; }));
            list.firstElementChild.setAttribute("data-selected", "true");   // As a list drawn anew: its first row.
        };
        const realGet = Zotero.Libraries.get, realKey = Zotero.Items.getLibraryAndKeyFromID;
        let drawn = 0;
        wv._wvWTRenderTabListPanel = () => { drawn++; draw(); };
        panel.openPopupAtScreen(0, 0, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
        try {
            for (let k = 0; k < rows.length; k++) {
                draw();
                for (const r of list.children) r.removeAttribute("data-selected");
                list.children[k].setAttribute("data-selected", "true");
                let loaded;
                const load = new Promise((r) => { loaded = r; });
                Zotero.Items.getLibraryAndKeyFromID = () => ({ libraryID: 987654, key: "WVPEND01" });
                Zotero.Libraries.get = /** @type {any} */ ((id) => (id === 987654 ? { waitForDataLoad: () => load } : realGet.call(Zotero.Libraries, id)));
                const index = { pending: () => [501], dropWhere() {} };
                panel._wvTmIndex = index; panel._wvTmLoading = null;
                try { wv._wvTmLoadPendingNow(panel, index); }
                finally { Zotero.Items.getLibraryAndKeyFromID = realKey; Zotero.Libraries.get = realGet; }
                const before = drawn;
                loaded();
                assert.isOk(await wvT.waitFor(() => drawn > before, 5000, 20), "drawn again");
                await Promise.resolve();
                assert.deepEqual([...list.children].map((r, i) => (r.getAttribute("data-selected") === "true" ? i : -1)).filter((i) => i >= 0), [k], "row " + k + " highlighted, alone");
            }
        }
        finally {
            delete panel._wvTmIndex; delete panel._wvTmLoading;
            if (own) wv._wvWTRenderTabListPanel = was; else delete wv._wvWTRenderTabListPanel;
        }
    });
});
