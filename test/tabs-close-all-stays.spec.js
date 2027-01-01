/* global describe, it, before, afterEach, assert, Zotero, wvT */
// Every tab of the only window selected, Close N Tabs (scan of 31 Dec 2026, finding C4). Zotero 11 closes a window with its last
// tab, and outside macOS Zotero with its last window; its own Close leaves that tab. The window and its tabs are stand-ins here:
// with the fault, the real ones would end the run.
describe("Weavero — Close N Tabs on all the tabs of the only window (Zotero 11)", () => {
    let wv, doc, real;
    before(function () {
        if (!wvT.nativeWindows()) this.skip();
        wv = wvT.plugin(); doc = Zotero.getMainWindow().document; real = Zotero.getMainWindows;
        wvT.method("_wvMakeCloseTabsMenuMulti");
    });
    afterEach(() => { if (real) Zotero.getMainWindows = real; });

    /** Close N Tabs on the tabs `ids` of a window that holds `tabs`, beside `others`: what the entry says and what is asked of Zotero. */
    function close(tabs, ids, others = [], meanwhile = () => {}) {
        const said = [], win = { closed: false, Zotero_Tabs: { _tabs: tabs.map((id) => ({ id, type: /^lib|^zotero/.test(id) ? "library" : "reader", closable: true, pinned: /pin/.test(id) })),
            selectLibraryTab() { said.push("library"); this._tabs.push({ id: "library-new", type: "library", closable: true }); },
            close(list, o = {}) { said.push("close " + list.join(" ")); this._tabs = this._tabs.filter((t) => !list.includes(t.id)); if (!this._tabs.length && !o.skipWindowClose) said.push("WINDOW CLOSED"); } } };
        const popup = doc.createXULElement("menupopup"), mi = doc.createXULElement("menuitem");
        mi.setAttribute("label", Zotero.getString("general.close"));
        // Not in the document: Zotero holds back the command of a menu there and sends it again a moment later (customElements.js).
        popup.appendChild(mi);
        Zotero.getMainWindows = () => [win, ...others];
        try {
            wv._wvMakeCloseTabsMenuMulti(win, popup, ids);
            const item = popup.querySelector("menuitem");
            meanwhile();
            item.dispatchEvent(new (doc.defaultView.Event)("command"));
            return { label: item.getAttribute("label"), said, left: win.Zotero_Tabs._tabs.map((t) => t.id) };
        }
        finally { Zotero.getMainWindows = real; }
    }

    it("no library tab: one is opened first, and the window stays", () => {
        const r = close(["a", "b"], ["a", "b"]);
        if (Zotero.isMac) return assert.deepEqual(r.said, ["close a b", "WINDOW CLOSED"], "macOS: Zotero stays open without a window");
        assert.deepEqual(r.said, ["library", "close a b"]);
        assert.deepEqual(r.left, ["library-new"]);
    });
    it("a library tab among them stays, and the entry counts the others", () => {
        const r = close(["zotero-pane", "a", "b"], ["zotero-pane", "a", "b"]);
        if (Zotero.isMac) return assert.include(r.said, "WINDOW CLOSED");
        assert.deepEqual(r.said, ["close a b"]);
        assert.deepEqual(r.left, ["zotero-pane"]);
        assert.match(r.label, /2/);
    });
    it("the other window closed while the menu is open: the library tab stays too", () => {
        const other = { closed: false }, r = close(["zotero-pane", "a"], ["zotero-pane", "a"], [other], () => { other.closed = true; });
        if (Zotero.isMac) return assert.include(r.said, "WINDOW CLOSED");
        assert.deepEqual([r.said, r.left], [["close a"], ["zotero-pane"]]);
    });
    it("as before: another window is open, or a tab is left", () => {
        assert.deepEqual(close(["a", "b"], ["a", "b"], [{ closed: false }]).said, ["close a b", "WINDOW CLOSED"], "Zotero closes the window, and stays");
        assert.deepEqual(close(["a", "b", "c"], ["a", "b"]).left, ["c"]);
        assert.deepEqual(close(["pin", "a", "b"], ["pin", "a", "b"]).said, ["close a b"], "a pinned tab stays by itself");
    });
});
