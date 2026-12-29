/* global describe, it, before, beforeEach, after, assert, Zotero, Services, wvT */

// The filter button beside the quick search, with the keyboard (src/modules/filter-keys.ts). Zotero's own key maps name each
// button of the items toolbar, so Weavero's was passed over: the filter opened with the mouse alone (2026-12-28).

describe("Weavero — the filter button is reached and opened with the keyboard", function () {
    this.timeout(30000);
    let win, doc, btn, panel, adv, stacked, item;
    const at = () => doc.activeElement;
    const name = () => { const a = at(); return a ? a.id || a.localName + "." + a.className : "nothing"; };
    const key = (el, k, shift) => { const e = new win.KeyboardEvent("keydown", { key: k, shiftKey: !!shift, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; };
    const inTree = () => !!(at() && at().closest && at().closest("#zotero-items-tree"));
    const shut = async () => { if (panel.state !== "closed") panel.hidePopup(); await wvT.waitFor(() => panel.state === "closed", 5000); };

    before(async function () {
        win = wvT.win();
        doc = win.document;
        btn = doc.getElementById("wv-filter-tb-button");
        if (!btn) wvT.absent("the filter button");
        panel = doc.getElementById("wv-filter-popup");
        adv = doc.getElementById("zotero-tb-search-advanced-button");
        stacked = doc.getElementById("zotero-tb-toggle-item-pane-stacked");
        assert.isOk(adv && stacked, "fixture: Zotero's stops before and after it");
        // An empty library shows Zotero's welcome in the list's place, which takes no focus.
        item = await wvT.createItem("journalArticle", { title: "WV-TEST filter keys" });
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        assert.isOk(await wvT.waitFor(() => { const t = doc.querySelector("#zotero-items-tree .virtualized-table"); return !!t && t.getClientRects().length > 0; }, 10000), "fixture: the items list shown");
    });
    // Focus needs the main window active (test/collections-pane-toggle.spec.js).
    beforeEach(async () => { for (let i = 0; i < 30 && Services.focus.activeWindow !== win; i++) { win.focus(); await wvT.sleep(100); /* fixed-wait: the window takes the activation later */ } });
    after(async () => { await shut(); await wvT.erase(item); });

    it("Tab from Advanced Search, Shift+Tab back to it", () => {
        adv.focus();
        assert.isTrue(at() === adv, "fixture: the focus on Advanced Search");
        assert.isTrue(key(adv, "Tab").defaultPrevented);
        assert.isTrue(at() === btn, "on the filter, not " + name());
        assert.isTrue(key(btn, "Tab", true).defaultPrevented);
        assert.isTrue(at() === adv, "back, not " + name());
    });

    it("on to the items list and back, with the item pane's own button shown and not", () => {
        const was = stacked.style.display;
        try {
            stacked.style.display = "none";
            btn.focus();
            key(btn, "Tab");
            assert.isTrue(inTree(), "not shown: on to the items list, not " + name());
            key(at(), "Tab", true);
            assert.isTrue(at() === btn, "Shift+Tab from the list: on the filter, not " + name());
            stacked.style.setProperty("display", "flex", "important");
            assert.isAbove(stacked.getClientRects().length, 0, "fixture: shown");
            key(btn, "Tab");
            assert.isTrue(at() === stacked, "shown: the next stop, not " + name());
            key(stacked, "Tab", true);
            assert.isTrue(at() === btn, "and back, not " + name());
        }
        finally { stacked.style.display = was; }
    });

    it("Enter, Space and the down arrow open the panel; Tab goes into it; closed, the button has the focus again", async () => {
        for (const k of ["Enter", " ", "ArrowDown"]) {
            btn.focus();
            assert.isTrue(key(btn, k).defaultPrevented);
            assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), JSON.stringify(k) + ": open");
            assert.isOk(await wvT.waitFor(() => !!panel.querySelector("input.wv-filter-search-input"), 5000), "fixture: its field");
            btn.focus();
            key(btn, "Tab");
            assert.isTrue(panel.contains(at()) && at().localName === "input", JSON.stringify(k) + ": into the panel, not " + name());
            await shut();
            assert.isOk(await wvT.waitFor(() => at() === btn, 3000), JSON.stringify(k) + ": back on the button, not " + name());
        }
    });

    it("Enter or Space held down opens the panel, once", async () => {
        for (const k of ["Enter", " "]) {
            btn.focus();
            key(btn, k);
            assert.isOk(await wvT.waitFor(() => panel.state === "open", 5000), JSON.stringify(k) + ": open");
            btn.focus();
            const held = new win.KeyboardEvent("keydown", { key: k, repeat: true, bubbles: true, cancelable: true });
            btn.dispatchEvent(held);
            assert.isTrue(held.defaultPrevented, JSON.stringify(k) + ": taken");
            await wvT.sleep(300);   // fixed-wait: a panel that closes does so a moment later
            assert.equal(panel.state, "open", JSON.stringify(k) + ": still open");
            await shut();
        }
    });

    it("with Advanced Search open or folded: after its close button, both ways", () =>
        // On, Weavero gives the quick search back when Advanced Search is folded, where it can: folded is then never seen.
        wvT.withPref("weavero.collapseAdvancedToQuickSearch", false, async () => {
        const F = Services.focus, move = (/** @type {number} */ how) => F.moveFocus(win, null, how, 0), ZP = /** @type {any} */ (win.ZoteroPane);
        const search = doc.getElementById("zotero-tb-search"), deck = /** @type {any} */ (doc.getElementById("zotero-advanced-search-pane-deck"));
        try {
            for (const state of ["open", "collapsed"]) {
                await ZP.toggleAdvancedSearchState(state);
                assert.isOk(await wvT.waitFor(() => deck.state === state && search.hasAttribute("advanced-search-open"), 5000), "fixture: " + state + ", not " + deck.state + (search.hasAttribute("advanced-search-open") ? "" : ", the quick search shown"));
                const close = search.querySelector(".advanced-close-button");
                close.focus();
                assert.isTrue(at() === close, state + ", fixture: the focus on its close button");
                move(F.MOVEFOCUS_FORWARD);
                assert.isTrue(at() === btn, state + ", Tab: on the filter, not " + name());
                assert.isFalse(key(btn, "Tab", true).defaultPrevented, state + ": Shift+Tab is left to the focus's own move");
                move(F.MOVEFOCUS_BACKWARD);
                assert.isTrue(at() === close, state + ", Shift+Tab: back, not " + name());
            }
            const list = /** @type {HTMLElement} */ (doc.querySelector("#zotero-items-tree .virtualized-table"));
            list.focus();
            key(list, "Tab", true);
            assert.isTrue(at() === btn, "folded, Shift+Tab from the items list: on the filter, not " + name());
        }
        finally {
            if (deck.state !== "closed") await ZP.toggleAdvancedSearchState("closed");   // asked for twice, it opens
            await wvT.waitFor(() => !search.hasAttribute("advanced-search-open"), 5000);
        }
    }));

    it("with Ctrl, Alt or Cmd the key is not taken", () => {
        adv.focus();
        for (const m of ["ctrlKey", "altKey", "metaKey"]) {
            adv.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Tab", [m]: true, bubbles: true, cancelable: true }));
            assert.notStrictEqual(at(), btn, m);
        }
    });
});
