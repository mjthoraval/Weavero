/* global wvT */
// Issue #78, A (plan work/issue-78-impl-plan.md commit 8, §15 "Speed of the
// search", MJT 20:07): call counts only, no time assertion (tests.md, a loaded
// machine). A keystroke after the first reads no item field again (the index
// lives one opening); no library load starts in a keystroke's call stack; the
// stored sessions are drawn after the live rows, at idle, and a newer keystroke
// leaves no stale body behind; no cap (Q23 option 2): every matching record is
// drawn; a funnel choice alone runs the same two passes. Sessions are stubbed on
// the instance: nothing is written to the session store.

describe("Weavero -- List all Tabs search: speed by counts (plan §15)", function () {
    this.timeout(60000);
    let wv, win, doc, panel, item, savedLf;
    const TAG = "wvspeedquux";
    const MANY = 120;
    const S = { id: "wv-test-speed-s1", name: "WV-TEST speed one", created: 1, windows: [] };

    /** @param {string} text */
    const type = (text) => {
        const input = panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
        input.value = text;
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
    };
    const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
    const box = () => Array.from(list().querySelectorAll(".wv-sessmenu-scope"))
        .find((b) => (b.querySelector(".wv-sessmenu-name") || {}).textContent === S.name) || null;
    const settled = async () => { assert.isOk(await wvT.waitFor(() => list().querySelectorAll(".wv-sessmenu-scope[data-wv-records]").length === 0,
        5000), "the records pass drew every session"); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTmRecordsPass", "_wvTmLoadPending", "_wvTmPanelDrop"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        item = await wvT.createItem("journalArticle", { title: "WV-TEST speed droplet" });
        item.addTag(TAG);
        await item.saveTx();
        const rec = { libraryID: item.libraryID, itemKey: item.key, title: item.getDisplayTitle(), type: "reader" };
        S.windows = [{ kind: "main", tabs: Array.from({ length: MANY }, () => Object.assign({}, rec)) }];
        wv._wvTabSessionNamedList = () => [S];
        wv._wvTabSessionList = () => [S];
        savedLf = wv._tabsMenuLibraryFilter;
        wv._tabsMenuLibraryFilter = new Map();
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), "the panel opened");
        if (!wv._wvGetEnableTabSessions()) assert.fail("sessions are off in the test profile: the spec cannot see them");
    });

    after(async function () {
        try { if (panel.state === "open") panel.hidePopup(); } catch (e) {}
        delete wv._wvTabSessionNamedList;
        delete wv._wvTabSessionList;
        wv._tabsMenuLibraryFilter = savedLf;
        await wvT.erase(item);
    });

    it("the records come after the live rows: pending in the keystroke, drawn at idle", async function () {
        type(TAG);
        const b = box();
        assert.isOk(b, "the session is listed");
        assert.strictEqual(b.getAttribute("data-wv-records"), "pending", "not drawn in the keystroke");
        assert.isNull(b.querySelector(".wv-sess-body"), "no body yet");
        await settled();
        assert.isOk(box().querySelector(".wv-sess-body"), "drawn at idle");
    });

    it("no cap: every matching record is drawn (Q23 option 2)", async function () {
        type(TAG);
        await settled();
        const rows = Array.from(box().querySelectorAll(".row[data-wv-itemid]"))
            .filter((r) => !r.classList.contains("wv-tabs-menu-row-hidden"));
        assert.lengthOf(rows, MANY, "all " + MANY + " records shown");
        assert.notMatch(box().textContent, /more/i, "no 'Show N More' line");
    });

    it("a later keystroke reads no item field again (the index lives one opening)", async function () {
        type(TAG);
        await settled();
        const proto = Zotero.Item.prototype;
        const real = { getCreators: proto.getCreators, getTags: proto.getTags };
        const calls = { getCreators: 0, getTags: 0 };
        for (const k of Object.keys(real)) proto[k] = function () { calls[k]++; return real[k].apply(this, arguments); };
        try {
            type(TAG + " speed");
            await settled();
            type(TAG + " speed droplet");
            await settled();
        }
        finally {
            for (const k of Object.keys(real)) proto[k] = real[k];
        }
        assert.deepEqual(calls, { getCreators: 0, getTags: 0 }, "keystrokes 2 and 3 read nothing");
        assert.isOk(box().querySelector(".wv-sess-body .row[data-wv-itemid]:not(.wv-tabs-menu-row-hidden)"), "still matching");
    });

    it("no library load in a keystroke's call stack", async function () {
        wv._wvTmPanelDrop(panel);
        const real = Object.getPrototypeOf(wv)._wvTmReadFields;
        wv._wvTmReadFields = function (id, auto) { return id === item.id ? null : real.call(this, id, auto); };
        const lib = /** @type {any} */ (Zotero.Libraries.get(item.libraryID));
        const ownWait = Object.prototype.hasOwnProperty.call(lib, "waitForDataLoad");
        const realWait = lib.waitForDataLoad;
        let inKeystroke = false;
        let duringKeystroke = 0;
        let calls = 0;
        lib.waitForDataLoad = function () {
            calls++;
            if (inKeystroke) duringKeystroke++;
            return realWait.apply(this, arguments);
        };
        try {
            inKeystroke = true;
            type("zzqqxx-speed");
            inKeystroke = false;
            assert.isOk(await wvT.waitFor(() => calls > 0, 5000), "the load asked for, at idle");
        }
        finally {
            inKeystroke = false;
            if (ownWait) lib.waitForDataLoad = realWait; else delete lib.waitForDataLoad;
            delete wv._wvTmReadFields;
            wv._wvTmPanelDrop(panel);
        }
        assert.strictEqual(duringKeystroke, 0, "never inside the keystroke");
    });

    it("a newer keystroke stops the stale pass: one body per session", async function () {
        type("w");
        type("wv");
        type(TAG);
        await settled();
        assert.lengthOf(list().querySelectorAll(".wv-sessmenu-scope"), 1, "one box");
        assert.lengthOf(box().querySelectorAll(":scope > .wv-sess-body"), 1, "one body");
    });

    it("a funnel choice alone runs the same two passes", async function () {
        type("");
        wv._tabsMenuLibraryFilter = new Map([[item.libraryID, "include"]]);
        try {
            panel.refreshList();
            assert.strictEqual(box().getAttribute("data-wv-records"), "pending", "pending after the funnel's rebuild");
            await settled();
            assert.isOk(box().querySelector(".wv-sess-body"), "drawn at idle");
        }
        finally {
            wv._tabsMenuLibraryFilter = new Map();
            panel.refreshList();
        }
    });
});
