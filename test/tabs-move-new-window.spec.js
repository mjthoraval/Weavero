/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, wvT */
// Several tabs selected, Move Tabs > Move to New Window (scan of 31 Dec 2026, finding C2). On Zotero 11 the entry was left as
// Zotero builds it, for the one tab that was right-clicked: the others stayed behind. Real tabs, a real new window.
describe("Weavero — Move to New Window takes all the selected tabs (Zotero 11)", function () {
    this.timeout(120000);
    const NAME = "WV move several", NAMES = "ABCD";
    const pdfs = [];
    let wv, win, doc, ZT, first, was;
    const nameOf = (t) => { const i = pdfs.findIndex((p) => t.data && t.data.itemID === p.id); return i < 0 ? "?" : NAMES[i]; };
    const names = (w) => w.Zotero_Tabs._tabs.map(nameOf).join("");
    const ours = (w) => names(w).replace(/\?/g, "");
    const tab = (w, n) => w.Zotero_Tabs._tabs.find((t) => nameOf(t) === n);
    const groupOf = (t) => (t && wv._wvTabGroupStamp(t)) || null;

    before(async function () {
        if (!wvT.nativeWindows()) this.skip();
        wv = wvT.plugin(); win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs; first = ZT.selectedID;
        for (const m of ["_wvMakeMoveTabMenuMulti", "_wvTabGroupStamp", "_wvTabGroupAddTab", "_wvTabGroupMoveNative", "_wvTabGroupMoveToNewWindowNative"]) wvT.method(m);
        for (const n of NAMES) pdfs.push(await wvT.createTestPDFItem("wv-move-several-" + n));
    });
    beforeEach(async () => {
        was = new Set(Zotero.getMainWindows());
        // A is loaded and on screen, the others are not loaded.
        assert.isOk(await wvT.openReaderTab(pdfs[0].id), "fixture: A");
        // (Zotero.Reader.open in the background loads its tab on Zotero 11: these are added as a restart leaves them.)
        for (const p of pdfs.slice(1)) ZT.add({ type: "reader-unloaded", title: "WV move several", data: { itemID: p.id }, select: false });
        assert.isOk(await wvT.waitFor(() => ours(win).length === 4, 15000), "fixture: the four tabs, " + names(win));
    });
    afterEach(async () => {
        if (!was) return;
        await wvT.closeMainWindowsBut([...was]);
        const ids = ZT._tabs.filter((t) => nameOf(t) !== "?").map((t) => t.id);
        if (ids.length) ZT.close(ids);
        for (const g of wv._tabGroupsGet().filter((x) => x.name === NAME)) wv._tabGroupDelete(g.id);
        await wvT.waitFor(() => !ours(win), 8000);
    });
    after(async () => {
        if (!pdfs.length) return;
        try { ZT.select(first); } catch (e) {}
        await wvT.erase(...pdfs);
    });

    /** The Move Tab menu as Zotero builds it, made Weavero's for the tabs `ids` of `w`; `asked` counts Zotero's own command. */
    function menu(w, ids) {
        const popup = doc.createXULElement("menupopup"), m = doc.createXULElement("menu"), sub = doc.createXULElement("menupopup"), mi = doc.createXULElement("menuitem");
        const out = { popup, asked: 0, item: () => sub.querySelector("menuitem") };
        m.setAttribute("label", Zotero.getString("tabs.move"));
        mi.setAttribute("label", Zotero.getString("tabs.moveToWindow"));
        mi.addEventListener("command", () => { out.asked++; });
        // Not in the document: Zotero holds back the command of a menu there and sends it again a moment later (customElements.js).
        sub.appendChild(mi); m.appendChild(sub); popup.appendChild(m);
        // Twice, as when the menu opens: two of Weavero's entries ask for it.
        wv._wvMakeMoveTabMenuMulti(w, popup, ids);
        wv._wvMakeMoveTabMenuMulti(w, popup, ids);
        return out;
    }
    /** The tabs named `which`, in the bar's order, moved by the entry: the new window, once it holds them alone. */
    async function move(which) {
        const go = ZT._tabs.filter((t) => which.includes(nameOf(t))), want = go.map(nameOf).join(""), m = menu(win, go.map((t) => t.id));
        try {
            m.item().dispatchEvent(new win.Event("command"));
            assert.strictEqual(m.asked, 0, "the entry is no longer Zotero's, for one tab");
            const fresh = () => Zotero.getMainWindows().filter((x) => !was.has(x));
            const w = await wvT.waitFor(() => fresh().find((x) => x.Zotero_Tabs && names(x) === want), 40000);
            assert.isOk(w, "one window with " + want + " in their order and nothing else, not: " + fresh().map((x) => (x.Zotero_Tabs ? names(x) : "-")).join(" | "));
            assert.strictEqual(fresh().length, 1, "one new window");
            return w;
        }
        finally { m.popup.remove(); }
    }

    it("two of four, the others stay; the loaded document is the same reader; the one on screen stays on screen", async () => {
        const r = Zotero.Reader._readers.find((x) => x.itemID === pdfs[0].id);
        const w = await move("AC");
        assert.strictEqual([...ours(win)].sort().join(""), "BD", "the others are where they were");
        assert.deepEqual(Zotero.Reader._readers.filter((x) => x.itemID === pdfs[0].id).map((x) => x === r), [true], "A was moved, not opened again");
        assert.strictEqual(r._window, w);
        assert.strictEqual(nameOf(w.Zotero_Tabs._tabs.find((t) => t.id === w.Zotero_Tabs.selectedID)), "A", "A, shown before, is shown");
    });

    it("a group that goes whole stays a group; one that goes in part stays where it is, and its tab leaves it", async () => {
        const whole = wv._tabGroupCreate(NAME, wv._wvTabGroupNextColor()), part = wv._tabGroupCreate(NAME, wv._wvTabGroupNextColor());
        for (const [n, g] of [["C", whole], ["D", whole], ["A", part], ["B", part]]) wv._wvTabGroupAddTab(win, tab(win, n).id, g.id);
        wv._wvTabGroupApplyEverywhere();
        assert.deepEqual([..."ABCD"].map((n) => groupOf(tab(win, n))), [part.id, part.id, whole.id, whole.id], "fixture: the two groups");
        const w = await move("ACD");
        await wvT.sleep(600);   // fixed-wait: the groups are drawn again 220 ms after a move, there is no event to wait for
        assert.deepEqual([..."ACD"].map((n) => groupOf(tab(w, n))), [null, whole.id, whole.id], "in the new window: A loose, C and D in their group");
        assert.strictEqual(groupOf(tab(win, "B")), part.id, "B is still in the other");
        const chips = (x, g) => x.document.querySelectorAll("#wv-tgchip-" + g.id).length;
        assert.isOk(await wvT.waitFor(() => chips(w, whole) === 1 && chips(win, part) === 1, 5000), "each group is drawn where it is");
        assert.deepEqual([chips(win, whole), chips(w, part)], [0, 0], "and nowhere else");
    });

    /** A on screen by a click; after it a document not loaded, which Zotero selects as A goes; after that one a document that is
     *  loaded, which Zotero selects as the second goes: only a library tab lifts the cover as it is selected (contextPane.js
     *  _handleTabSelect), so with one there the fault would not show. The fourth is closed. Gives the second one's name. */
    async function neighbour() {
        const at = ZT._tabs.indexOf(tab(win, "A")), next = ZT._tabs[at + 1], stay = ZT._tabs[at + 2];
        assert.isTrue(!!next && next.type === "reader-unloaded" && nameOf(next) !== "?", "fixture: a document not loaded after A, " + names(win));
        assert.isTrue(!!stay && nameOf(stay) !== "?", "fixture: another document after it, " + names(win));
        const cover = win.document.getElementById("zotero-tab-cover");
        if (stay.type !== "reader") ZT.select(stay.id);
        assert.isOk(await wvT.waitFor(() => stay.type === "reader" && cover.classList.contains("hidden"), 20000), "fixture: that one is loaded, " + stay.type);
        ZT.select(tab(win, "A").id);
        const rest = ZT._tabs.filter((t) => nameOf(t) !== "?" && nameOf(t) !== "A" && t !== next && t !== stay).map((t) => t.id);
        if (rest.length) ZT.close(rest, { skipHistory: true });
        assert.isFalse(ZT._tabs.some((t) => t !== next && /-(unloaded|loading)$/.test(t.type)), "fixture: every tab that stays is loaded");
        assert.strictEqual(next.type, "reader-unloaded", "fixture: the second is still not loaded");
        return nameOf(next);
    }
    /** The old window shows a tab, not "Loading…" for one that has left. */
    async function notLoading() {
        const cover = win.document.getElementById("zotero-tab-cover");
        assert.isOk(cover, "fixture: Zotero's cover");
        assert.isOk(await wvT.waitFor(() => cover.classList.contains("hidden"), 8000), "the old window is not left under Loading…");
        const t = ZT._tabs.find((x) => x.id === ZT.selectedID);
        assert.isTrue(!!t && !/-(unloaded|loading)$/.test(t.type), "a loaded tab is on screen, " + (t && t.type));
    }

    it("the tab on screen and the next one, not loaded, both leave: the old window shows another", async () => {
        await move("A" + await neighbour());
        await notLoading();
    });

    for (const how of ["to a window that is open", "to a new window"]) it("a whole group moved " + how + ", the tab on screen in it and the next one not loaded: the same", async () => {
        const g = wv._tabGroupCreate(NAME, wv._wvTabGroupNextColor()), which = "A" + await neighbour();
        for (const n of which) wv._wvTabGroupAddTab(win, tab(win, n).id, g.id);
        wv._wvTabGroupApplyEverywhere();
        assert.strictEqual(await neighbour(), which[1], "fixture: still the next one");
        const to = how.includes("open") ? await wvT.openMainWindow() : null;
        if (to) await wv._wvTabGroupMoveNative(win, to, g.id, null);
        else await wv._wvTabGroupMoveToNewWindowNative(win, g.id);
        const w = await wvT.waitFor(() => Zotero.getMainWindows().find((x) => !was.has(x) && x.Zotero_Tabs && [...which].every((n) => tab(x, n))), 20000);
        assert.isOk(w, "the group is there");
        assert.deepEqual([...which].map((n) => groupOf(tab(w, n))), [g.id, g.id], "a group still");
        await notLoading();
    });

    it("all the tabs of a window: greyed, as Zotero greys it for the only one; with a pinned one left, not", () => {
        const fake = (tabs) => ({ Zotero_Tabs: { _tabs: tabs, selectedID: "a" } }), grey = (tabs) => {
            const m = menu(fake(tabs), tabs.map((t) => t.id));
            try { return m.item().hasAttribute("disabled"); } finally { m.popup.remove(); }
        };
        assert.isTrue(grey([{ id: "a" }, { id: "b" }]));
        assert.isFalse(grey([{ id: "p", pinned: true }, { id: "a" }, { id: "b" }]));
    });
});
