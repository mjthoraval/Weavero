/* global describe, it, before, after, assert, Zotero, wvT */
// A menu command that Zotero sends again after closing the menu must still run (2026-12-23).
// Zotero catches every menu's command, hides the menu and sends the command again from a window
// timeout (customElements.js, "dispatches a copy of that event after a delay"); its MenuManager takes
// an entry's command listener off in an idle callback after `popuphidden` (menuManager.js
// _updateMenuEvents). With the idle callback first, the command found no listener: "Lock Tab" did
// nothing, 30 of 80 tests on a loaded Zotero 10.0.11. lib/menu.ts wvMMSyncLabels keeps a listener of
// its own. Nothing but the machine decides which comes first: on an idle one the small menu below lost its
// command 8 times of 12 on 11.0, 5 of 12 on 10.0.11. So each order is forced here, by the window's timeouts:
// late, or at once.
describe("Weavero — a menu command Zotero sends again after closing the menu", function () {
    this.timeout(30000);
    let win, doc, key, popup, ran;

    before(function () {
        if (!wvT.plugin()) wvT.absent("plugin");
        win = Zotero.getMainWindow(); doc = win.document; ran = [];
        const entry = (name) => ({ menuType: "menuitem", l10nID: "weavero-menu-lock-tab", l10nArgs: '{"action":"lock"}',
            onShowing: (_ev, ctx) => { ctx.menuElem.setAttribute("data-wv-test-cmd", name); },
            onCommand: (ev, ctx) => { ran.push([name, ctx.tabID, ctx.menuElem === ev.target]); } });
        key = wvT.lib().wvMMRegister(Zotero.MenuManager, { menuID: "wv-test-cmd", pluginID: "weavero@mjthoraval", target: "main/tab",
            menus: [entry("plain"), { menuType: "submenu", l10nID: "weavero-menu-lock-tab", l10nArgs: '{"action":"lock"}', menus: [entry("sub")] }] });
        assert.ok(key, "fixture: registered");
    });
    after(function () {
        try { if (popup) popup.remove(); } catch (e) {}
        try { Zotero.MenuManager.unregisterMenu(key); } catch (e) {}
    });

    async function open(tabID) {
        if (popup) popup.remove();
        popup = doc.createXULElement("menupopup");
        doc.querySelector("popupset").appendChild(popup);
        return show(tabID);
    }
    async function show(tabID) {
        Zotero.MenuManager.updateMenuPopup(popup, "main/tab", { getContext: () => ({ items: [], tabType: "reader", tabID }) });
        popup.openPopupAtScreen(win.mozInnerScreenX + 50, win.mozInnerScreenY + 50, true);
        assert.ok(await wvT.waitFor(() => popup.state === "open" || null, 5000, 20), "the menu open");
        return popup.querySelector(':scope > [data-wv-test-cmd="plain"]');
    }
    /** `fn` with every timeout of the window held, then set as it was asked for: MenuManager's idle callback comes first. Held, not
     *  `ms` late: two clocks keep no order on a slow machine, where wvT.sleep waits longer (red once, 31 Dec 2026). */
    async function late(fn) {
        const own = Object.getOwnPropertyDescriptor(win, "setTimeout"), orig = win.setTimeout;
        const held = /** @type {any[][]} */ ([]);
        win.setTimeout = (...x) => { held.push(x); return 0; };
        try { return await fn(); }
        finally { back(own, orig); for (const x of held) orig.apply(win, x); }
    }
    /** The entry's command, sent again at once: before MenuManager's idle callback. */
    function inTime(mi) {
        const own = Object.getOwnPropertyDescriptor(win, "setTimeout"), orig = win.setTimeout;
        win.setTimeout = (f, d, ...a) => (d ? orig.call(win, f, d, ...a) : (Promise.resolve().then(() => f(...a)), 0));
        try { mi.doCommand(); }
        finally { back(own, orig); }
    }
    function back(own, orig) {
        if (own) Object.defineProperty(win, "setTimeout", own); else delete win.setTimeout;
        assert.strictEqual(win.setTimeout, orig, "fixture: the window's own setTimeout is back");
    }

    it("the command sent again late, MenuManager's listener gone: it runs, once, with the menu's context", async function () {
        const mi = await open("tab-late");
        ran.length = 0;
        await late(async () => { mi.doCommand(); await wvT.sleep(300); });   // fixed-wait: MenuManager's idle callback goes first
        assert.deepEqual(ran, [], "fixture: not sent again yet");
        await wvT.waitFor(() => ran.length || null, 3000, 20);
        await wvT.sleep(200);   // fixed-wait: a second run would come in that time
        assert.deepEqual(ran, [["plain", "tab-late", true]]);
    });

    it("sent again in time, MenuManager's listener still there: once, not twice", async function () {
        const mi = await open("tab-usual");
        ran.length = 0;
        inTime(mi);
        await wvT.waitFor(() => ran.length || null, 3000, 20);
        await wvT.sleep(300);   // fixed-wait: a second run would come in that time
        assert.deepEqual(ran, [["plain", "tab-usual", true]]);
    });

    it("an entry of a submenu, late: it runs, once", async function () {
        await open("tab-sub");
        // This file's own: Weavero's tab menu has submenus too.
        const sub = popup.querySelector(':scope > menu[class*="wv-test-cmd"] > menupopup');
        assert.isOk(sub, "fixture: the submenu");
        sub.parentNode.open = true;
        assert.ok(await wvT.waitFor(() => sub.state === "open" || null, 5000, 20), "the submenu open");
        const mi = sub.querySelector('[data-wv-test-cmd="sub"]');
        ran.length = 0;
        await late(async () => { mi.doCommand(); await wvT.sleep(300); });   // fixed-wait: MenuManager's idle callback goes first
        await wvT.waitFor(() => ran.length || null, 3000, 20);
        await wvT.sleep(200);   // fixed-wait: a second run would come in that time
        assert.deepEqual(ran, [["sub", "tab-sub", true]]);
    });

    it("the same menu shown three times: one run, this showing's context; closed for good, nothing listens", async function () {
        let mi = await open("tab-1");
        for (const id of ["tab-2", "tab-3"]) {
            popup.hidePopup();
            assert.ok(await wvT.waitFor(() => popup.state === "closed" || null, 3000, 20), "closed");
            mi = await show(id);
        }
        ran.length = 0;
        inTime(mi);
        await wvT.waitFor(() => ran.length || null, 3000, 20);
        await wvT.sleep(1500);   // fixed-wait: past the listener's own end, a second after the close
        assert.deepEqual(ran, [["plain", "tab-3", true]]);
        mi.dispatchEvent(new win.Event("command"));
        await wvT.sleep(300);    // fixed-wait: nothing is to happen
        assert.lengthOf(ran, 1, "the closed menu's entry does nothing");
    });
});
