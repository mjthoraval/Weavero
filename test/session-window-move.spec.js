/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, Services, wvT */

// The right-click menu of a window in a session that is not open (List All Tabs, the session
// unfolded). Moved from there to the current session, which opens it, the window opened on Zotero 10
// with none of its documents, and the session it left no longer had them (2026-12-26).

describe("Weavero — a window of a session that is not open, moved to the current one", function () {
    this.timeout(90000);
    let wv, win, items = [], doc0, pins0, holder;
    const native = () => !!wvT.nativeWindows();
    const rec = (i, more) => Object.assign({ type: "reader", title: "t" + i, libraryID: items[i].libraryID, itemKey: items[i].key, location: null, selected: true }, more || {});
    const S = (id, windows) => ({ id, name: "WV-TEST " + id, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows });
    const W = (i, more) => Object.assign({ kind: "main", tabs: [rec(i)] }, more || {});
    const sess = id => wv._wvTabSessionList().find(s => s.id === id);
    const mainWith = i => Zotero.getMainWindows().find(w => w.Zotero_Tabs && w.Zotero_Tabs._tabs.some(t => t.data && t.data.itemID === items[i].id));
    const readerWins = () => { const out = [], en = Services.wm.getEnumerator("zotero:reader"); while (en.hasMoreElements()) out.push(en.getNext()); return out; };
    const anyWith = i => mainWith(i) || readerWins().find(w => { const r = (Zotero.Reader._readers || []).find(x => x._window === w); return r && r.itemID === items[i].id; });
    const pending = () => !!(wv._wvPendingDevWindow || (wv._wvDevSpawnQueue && wv._wvDevSpawnQueue.length));

    async function store(sessions, active) {
        wv._wvTabSessionTrackingCancel();
        wv._wvTabSessionDoc = { version: 1, activeSessionId: active, zpin: 1, sessions };
        await wv._wvTabSessionPersist();
    }
    /** The rows of session `id`, as List All Tabs draws them. */
    function draw(id) {
        const doc = win.document;
        holder.replaceChildren();
        const panel = { ownerDocument: doc, _tabsList: holder, querySelector: () => null, state: "open", refreshList() {} };
        wv._wvTabSessionRenderTabRows(doc, holder, sess(id), panel);
        return [...holder.querySelectorAll(".wv-sessmenu-winhdr")];
    }
    /** The menu of window `n` of session `id`. */
    function menu(id, n) {
        draw(id)[n].dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
        const pop = win.document.getElementById("wv-sesswin-context");
        assert.isOk(pop, "fixture: the menu");
        return pop;
    }
    before(async function () {
        wv = wvT.plugin();
        if (!wv || !wv._wvTabSessionRenderTabRows) wvT.absent("_wvTabSessionRenderTabRows");
        win = Zotero.getMainWindows()[0];
        await wv._wvTabSessionInit();
        await wv._wvSavedWindowsInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        pins0 = JSON.stringify(wv._pinnedTabsGet());
        for (const n of ["a", "b", "c"]) items.push(await wvT.createTestPDFItem("wv-sesswin-" + n));
    });

    // Its own holder: a switch can keep another window than the first.
    beforeEach(() => {
        win = Zotero.getMainWindows()[0];
        holder = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        holder.style.cssText = "position: fixed; left: -3000px;";
        win.document.documentElement.appendChild(holder);
    });

    afterEach(async function () {
        this.timeout(60000);
        holder.remove();
        for (const p of win.document.querySelectorAll("#wv-sesswin-context")) p.remove();
        await wvT.waitFor(() => !pending() && !wv._wvTabSessionDoc.switchingTo, 15000);
        for (const w of [...Zotero.getMainWindows().slice(1), ...readerWins()]) { try { w.close(); } catch (e) {} }
        await wvT.waitFor(() => Zotero.getMainWindows().length === 1 && !readerWins().length, 10000);
        win = Zotero.getMainWindows()[0];
        for (const it of items) for (const t of win.Zotero_Tabs._tabs.filter(x => x.data && x.data.itemID === it.id)) { try { win.Zotero_Tabs.close(t.id); } catch (e) {} }
        wv._wvWindowSetCustomTitle(win, null);
        wv._pinnedTabsSet(JSON.parse(pins0));
        const d = JSON.parse(doc0);
        await store(d.sessions, d.activeSessionId);
        await wvT.sleep(300);   // fixed-wait: the closes above finish their tab-notifier work before the next test opens tabs
    });

    after(async () => { for (const it of items) await wvT.erase(it); });

    /** Moves the first window of session c to the current one; the window that opened. */
    async function move() {
        const pop = menu("c", 0), to = [...pop.querySelectorAll("menu menuitem")];
        assert.lengthOf(to, 1, "fixture: one session to move to");
        to[0].doCommand();
        const opened = await wvT.waitFor(() => mainWith(0) && mainWith(1), 20000);
        pop.hidePopup();
        const there = Zotero.getMainWindows().map(w => w.Zotero_Tabs._tabs.filter(t => t.data && t.data.itemID).map(t => t.title));
        assert.isOk(opened, "its documents are open; the windows have " + JSON.stringify(there) + ", session c " + JSON.stringify(sess("c").windows.map(w => w.tabs.length)));
        return mainWith(0);
    }

    it("moved to the current session, it opens with its documents, and is in one place only", async () => {
        await store([S("here", []), S("c", [W(0, { tabs: [rec(0), rec(1, { selected: false })] }), W(2)])], "here");
        const w = await move();
        assert.strictEqual(w, mainWith(1), "one window has both");
        assert.isOk(await wvT.waitFor(() => sess("c").windows.length === 1, 15000), "no longer in the session it left");
        assert.equal(sess("c").windows[0].tabs[0].itemKey, items[2].key, "whose other window stays");
        assert.isFalse(wv._wvSavedWindowsList().some(e => (e.tabs || []).some(t => t.data && t.data.itemID === items[0].id)), "nor left as a saved window");
    });
});
