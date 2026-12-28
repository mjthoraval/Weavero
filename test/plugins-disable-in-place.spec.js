/* global describe, it, before, after, assert, Zotero, wvT, Services */

// Disabling Weavero from the Plugins Manager (MJT 2026-10-26):
// - "When I disable the Weavero plugin, it directly jumps to the disabled
//   plugins list. For other plugins, they stay still for a while" --
//   about:addons queues a card's move while the list is under the pointer or
//   holds focus (addon-list.mjs updateAddon / handleEvent, read live), and
//   Weavero's teardown took its page changes away at once: the list shrank
//   from 664 to 348 px out from under the pointer, the page saw a mouseleave
//   and moved the card. Now the page changes go when the list is let go of.
// - "When I disable Weavero, the controls do not get back to the native
//   state" -- Weavero opens the manager with minimize / maximize, Zotero as a
//   close-only dialog; an open window keeps its buttons (Windows). Answered
//   then by setting them on the open window through native code; since
//   2026-11-27 (MJT, "same as Settings") they change only when the manager is
//   next opened: test/prefs-window-buttons.spec.js, "the Plugins Manager".
// Written before the code.

describe("Weavero — disabling Weavero from the Plugins Manager", function () {
    this.timeout(60000);
    const URI = "chrome://mozapps/content/extensions/aboutaddons.html";
    let wv, win;
    const pageDoc = (w) => {
        try {
            const br = w.document.querySelector("browser");
            const cd = br && br.contentDocument;
            return cd && String(cd.location.href).includes("aboutaddons") ? cd : null;
        } catch (e) { return null; }
    };
    const closeManagers = async () => {
        for (const w of Services.wm.getEnumerator("zotero:basicViewer")) {
            try { if (String(/** @type {any} */ (w).viewerOriginalURI || "").includes("aboutaddons")) w.close(); } catch (e) {}
        }
        await wvT.waitFor(() => ![...Services.wm.getEnumerator("zotero:basicViewer")].some((w) => String(/** @type {any} */ (w).viewerOriginalURI || "").includes("aboutaddons")), 8000);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_teardownPluginsSearch", "_registerPluginsSearch", "_wvPMWhenListLetGo"]) wvT.method(m);
        if (!wv._getEnablePluginsSearch()) wvT.absent("Plugins Manager extras switched off in this profile");
        await closeManagers();
    });

    after(async function () {
        try { wv._registerPluginsSearch(); } catch (e) {}
        await closeManagers();
    });

    it("while the list holds focus, Weavero's page changes stay until it is let go of -- then they go", async function () {
        win = /** @type {any} */ (Zotero.openInViewer(URI));
        const cd = await wvT.waitFor(() => { const d = pageDoc(win); return d && d.getElementById("wv-pm-searchbox") && d.querySelector("addon-list addon-card") ? d : null; }, 15000);
        assert.isOk(cd, "the manager, with Weavero's search box");
        const list = cd.querySelector("addon-list");
        // The pointer resting over the list holds the page changes by itself
        // (_wvPMWhenListLetGo: hover OR focus), so this focus case needs it
        // elsewhere -- Ubuntu's xvfb runner leaves it over the new manager
        // (1.0.0-beta.1 CI, 2026-11-03): a runner reason, allowlisted.
        if (list.matches(":hover")) this.skip();
        const width = Math.round(list.getBoundingClientRect().width);
        const target = list.querySelector("addon-card button, addon-card moz-toggle, addon-card [tabindex]");
        // `:focus-within` needs the manager to be the active window.
        win.focus();
        await wvT.waitFor(() => cd.hasFocus(), 3000);
        target.focus();
        assert.isTrue(list.matches(":focus-within"), "the list holds focus, as after a click on a card's toggle");
        wv._teardownPluginsSearch();
        assert.isOk(cd.getElementById("wv-pm-searchbox-leaving"), "the box stays while the list is held");
        assert.strictEqual(Math.round(list.getBoundingClientRect().width), width, "the list keeps its width under the pointer");
        assert.isNull(cd.getElementById("wv-pm-searchbox"), "under another id: a new instance would build its own");
        target.blur();
        await wvT.waitFor(() => !cd.getElementById("wv-pm-searchbox-leaving"), 3000);
        assert.isNull(cd.getElementById("wv-pm-searchbox-leaving"), "let go of: the box and Weavero's rules go");
        assert.isNull(cd.getElementById("wv-pm-search-styles-leaving"));
        wv._registerPluginsSearch();
        await wvT.waitFor(() => cd.getElementById("wv-pm-searchbox"), 5000);
        assert.isOk(cd.getElementById("wv-pm-searchbox"), "Weavero back: its box again");
    });

    // G-20261220-23 (GUI campaign 20261220-1729-linux-a-X, Zotero 11.0-beta.14, dev.27): after Weavero is switched off
    // with the pointer on its toggle, the search box that stays (above) took clicks and typing, then vanished with
    // the typed keys at the first click; and a re-enable within ~1 s gave TWO search boxes, one above the other.
    // The list is held here by `hasMenuOpen` (one of _wvPMWhenListLetGo's three holds), because a re-enable's new box
    // takes the focus: a focus hold would let go by itself, where the user's pointer kept holding.
    // Written before the fix.
    it("G-23: while held, the box that stays takes no typing; a re-enable in that time builds no second box", async function () {
        win = /** @type {any} */ (Zotero.openInViewer(URI));
        const cd = await wvT.waitFor(() => { const d = pageDoc(win); return d && d.getElementById("wv-pm-searchbox") && d.querySelector("addon-list addon-card") ? d : null; }, 15000);
        assert.isOk(cd, "the manager, with Weavero's search box");
        const list = /** @type {any} */ (cd.querySelector("addon-list"));
        const hadOwn = Object.prototype.hasOwnProperty.call(list, "hasMenuOpen");
        const before = list.hasMenuOpen;
        Object.defineProperty(list, "hasMenuOpen", { value: true, writable: true, configurable: true });
        const release = () => {
            if (hadOwn) list.hasMenuOpen = before;
            else delete list.hasMenuOpen;
        };
        try {
            wv._teardownPluginsSearch();
            const leaving = cd.getElementById("wv-pm-searchbox-leaving");
            assert.isOk(leaving, "the box stays while the list is held (the design of 2026-10-26)");
            const input = leaving.querySelector("input");
            assert.isTrue(!!(input && input.disabled), "the box that stays takes no typing: its keys would be lost");
            wv._registerPluginsSearch();
            await wvT.waitFor(() => cd.getElementById("wv-pm-searchbox"), 5000);
            const boxes = () => cd.querySelectorAll("[id^='wv-pm-searchbox']").length;
            assert.strictEqual(boxes(), 1, "re-enabled while held: one search box, not two");
            assert.isNull(cd.getElementById("wv-pm-search-styles-leaving"), "the old instance's rules went with its box");
        } finally {
            release();
        }
        // Let go of: the old instance's pending clean-up must not take the new instance's pieces with it.
        await wvT.sleep(1500);   // fixed-wait: the old clean-up has run when nothing happened, no event to wait on
        assert.isOk(cd.getElementById("wv-pm-searchbox"), "the new box stays after the old clean-up ran");
        assert.strictEqual(cd.querySelectorAll("[id^='wv-pm-searchbox']").length, 1, "still one box");
        const cards = [...cd.querySelectorAll("addon-list addon-card")];
        const metas = cards.map((c) => c.querySelectorAll(".wv-pm-meta, .wv-pm-meta-leaving").length);
        assert.isTrue(metas.every((n) => n === 1), "one meta line per card, " + JSON.stringify(metas));
    });

    // The manager's minimize / maximize on an enable or a disable:
    // test/prefs-window-buttons.spec.js, "the Plugins Manager" (2026-11-27).
});
