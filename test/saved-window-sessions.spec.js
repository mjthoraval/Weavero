/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// A window put away with Save and Close Window names the session it was saved from, and List All
// Tabs drew it in that session's box only. When there was no such session (any more), it was drawn
// nowhere, with no way to open it (independent review, 2026-12-26). The list is drawn here into a
// holder of its own, as List All Tabs draws it.

describe("Weavero — a saved window is always in List All Tabs", function () {
    this.timeout(30000);
    const AUTO = "__wv_autosave__", ID = "swin-wv-test";
    let wv, win, item, doc0, bm0, holder, sessionsPref;
    const S = (id, more) => Object.assign({ id, name: id, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [] }] }, more || {});
    const entry = () => wv._wvSavedWindowsList().find(e => e.id === ID);

    async function store(sessions, active, savedIn) {
        wv._wvTabSessionTrackingCancel();
        wv._wvTabSessionDoc = { version: 1, activeSessionId: active, zpin: 1, sessions };
        await wv._wvTabSessionPersist();
        wv._wvSavedWinDoc.windows.push({ id: ID, name: "WV-TEST put away", named: true, kind: "reader", count: 1, geom: null, glyph: null,
            tabs: [{ itemID: item.id, isNote: false, title: item.getDisplayTitle() }], sessionId: savedIn, savedAt: 1 });
    }
    /** The session whose box shows the saved window: "current", a session's name, or null. All
     *  the sessions are unfolded first. */
    function drawnIn() {
        const doc = win.document, list = holder.appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "div"));
        const panel = { ownerDocument: doc, _tabsList: list, querySelector: () => null, state: "open" };
        const was = wv._wvTabSessionExpanded;
        wv._wvTabSessionExpanded = new Set(wv._wvTabSessionList().map(s => s.id));
        try {
            wv._wvTabSessionsMenuSection(panel);
            wv._wvSavedWindowsMenuSection(panel);
            const hits = [...list.querySelectorAll(".wv-savedwin-winhdr")].filter(h => h.textContent.includes("WV-TEST put away")).map(h => {
                const box = h.closest(".wv-sessmenu-scope");
                return box ? box.querySelector(".wv-sessmenu-name").textContent : "current";
            });
            assert.isAtMost(hits.length, 1, "shown once: " + hits.join());
            return hits.length ? hits[0] : null;
        }
        finally { wv._wvTabSessionExpanded = was; list.remove(); }
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv || !wv._wvSavedWindowsMenuSection) wvT.absent("_wvSavedWindowsMenuSection");
        win = Zotero.getMainWindows()[0];
        await wv._wvTabSessionInit();
        await wv._wvSavedWindowsInit();
        await wv._bmInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        bm0 = JSON.stringify(wv._bmDoc);
        sessionsPref = wv._wvGetEnableTabSessions();
        holder = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        holder.style.cssText = "position: fixed; left: -3000px;";
        win.document.documentElement.appendChild(holder);
        item = await wvT.createItem("journalArticle", { title: "WV-TEST saved window document" });
    });

    afterEach(async () => {
        delete wv._wvGetEnableTabSessions;
        wv._wvSavedWinDoc.windows = wv._wvSavedWindowsList().filter(e => e.id !== ID);
        await wv._wvSavedWindowsPersist(true);
        wv._wvTabSessionDoc = JSON.parse(doc0);
        await wv._wvTabSessionPersist();
        wv._bmDoc = JSON.parse(bm0);
        await wv._bmPersist();
    });

    after(async () => {
        if (holder) holder.remove();
        await wvT.erase(item);
    });

    it("fixture: sessions are on, and one saved in the current session, or in another, is in its box", async () => {
        assert.isTrue(sessionsPref);
        await store([S("here"), S("other", { windows: [{ kind: "main", tabs: [{ type: "reader", libraryID: item.libraryID, itemKey: item.key, title: "t" }] }] })], "here", "here");
        assert.equal(drawnIn(), "current");
        entry().sessionId = "other";
        assert.equal(drawnIn(), "other");
    });

    it("saved with no session current, then New Session: it is with the current session's", async () => {
        await store([S("new")], "new", null);
        assert.equal(drawnIn(), "current");
    });

    it("its session deleted: it is with the current session's, and stays in the file", async () => {
        await store([S("here"), S("gone")], "here", "gone");
        await wv._wvTabSessionDelete("gone");
        assert.equal(drawnIn(), "current");
        assert.isOk(entry());
    });

    it("the current session deleted: still shown, with no session current", async () => {
        await store([S("here"), S("other")], "here", "here");
        await wv._wvTabSessionDelete("here");
        assert.equal(drawnIn(), "current");
    });

    it("saved in the automatic session, then that session bookmarked (it gets another id): it goes with it", async () => {
        await store([S("here"), S(AUTO)], "here", AUTO);
        assert.isTrue(await wv._wvSessBmAdd(AUTO));
        const now = wv._wvTabSessionList().find(s => s.id !== "here").id;
        assert.notEqual(now, AUTO, "fixture: another id");
        assert.equal(entry().sessionId, now);
        assert.equal(drawnIn(), AUTO, "in that session's box (its name)");
        const file = JSON.parse(await IOUtils.readUTF8(wv._wvSavedWindowsPath()));
        assert.equal(file.windows.find(e => e.id === ID).sessionId, now, "in the file too");
    });

    it("lost that way before: it is back by itself", async () => {
        await store([S("here"), S("bookmarked")], "here", AUTO);
        assert.equal(drawnIn(), "current");
    });

    it("a session with no tab but a saved window can be unfolded", async () => {
        await store([S("here"), S("empty")], "here", "empty");
        assert.equal(drawnIn(), "empty");
    });

    it("sessions turned off in Settings: it is with the open windows", async () => {
        await store([S("here"), S("other")], "here", "other");
        wv._wvGetEnableTabSessions = () => false;
        assert.equal(drawnIn(), "current");
    });

    it("the question before a session is deleted says how many saved windows it has", async () => {
        await store([S("here"), S("other")], "here", "other");
        wvT.method("_wvTabSessionDeleteQuestion");
        const other = wv._wvTabSessionList().find(s => s.id === "other"), here = wv._wvTabSessionList().find(s => s.id === "here");
        assert.include(wv._wvTabSessionDeleteQuestion(here), "here");
        const none = wv._wvTabSessionDeleteQuestion(here).replace("here", "other"), one = wv._wvTabSessionDeleteQuestion(other);
        assert.isTrue(one.startsWith(none) && one.length > none.length, one);
        wv._wvSavedWinDoc.windows.push(Object.assign({}, entry(), { savedAt: 2 }));
        assert.include(wv._wvTabSessionDeleteQuestion(other), "2");
    });
});
