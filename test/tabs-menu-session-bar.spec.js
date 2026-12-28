/* global describe, it, before, after, assert, Zotero, wvT */

// List all Tabs with sessions on: the session's box scrolls its tabs. On macOS its scrollbar lies over the rows and grows
// under the mouse, as far as the button that closes a tab; and the list around the box scrolled as well, by the box's own
// padding (_wvTabsMenuFitListHeight takes clientHeight, padding included, for a max-height that did not count it).

describe("Weavero — List all Tabs: the session's scrollbar stays off the rows' close buttons, and is the only one", function () {
    this.timeout(90000);
    let wv, win, doc, panel;
    const made = [], tabIds = [], prefs0 = {};
    const PREFS = ["weavero.enableTabsAndWindows", "weavero.enableTabSessions", "weavero.compactTitleBar", "weavero.compactTitleBarReader"];

    const settle = async (w) => { await wvT.sleep(300); await new Promise((r) => w.requestAnimationFrame(() => w.requestAnimationFrame(r))); };   // fixed-wait: the menu's fit, a task and a frame after the rows.

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabsMenuFitListHeight", "_wvTabsMenuWrapCurrentSession", "_wvEnsureTabSessionStyles"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        panel = doc.getElementById("zotero-tabs-menu-panel");
        if (!panel) wvT.absent("#zotero-tabs-menu-panel");
        for (const p of PREFS) { prefs0[p] = Zotero.Prefs.get(p); Zotero.Prefs.set(p, true); }
        assert.isTrue(!!wv._wvGetEnableTabSessions(), "fixture: sessions on");
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < 60; i++) {
                const n = /** @type {any} */ (new Zotero.Item("note"));
                n.libraryID = Zotero.Libraries.userLibraryID;
                n.setNote("<p>WV-TEST session bar note " + i + "</p>");
                await n.save();
                made.push(n);
            }
        });
        for (const n of made) tabIds.push(win.Zotero_Tabs.add({ type: "note-unloaded", title: "WV-TEST session bar, a tab with a rather long title " + n.id, data: { itemID: n.id }, select: false }).id);
    });

    after(async function () {
        try { panel.hidePopup(); } catch (e) {}
        try { win.Zotero_Tabs.close(tabIds); } catch (e) {}
        for (const p of PREFS) { if (prefs0[p] === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, prefs0[p]); }
        await wvT.erase(...made);
    });

    /** `last` = what stands at the end of a row, `n` = how many rows have it at least. */
    const check = (w, list, last, n) => {
        const body = list.querySelector(".wv-cursess-scope > .wv-sess-body");
        assert.isOk(body, "fixture: the session's box");
        assert.isAbove(body.scrollHeight, body.clientHeight + 100, "fixture: a long session, the box scrolls");
        // One bar: the list around the box is as tall as what it holds.
        const past = list.scrollHeight - list.clientHeight;
        // From the end of a row's last part to where the box ends, or its bar begins where the bar takes room of its own.
        const ends = Array.from(body.querySelectorAll(".row")).map((r) => r.querySelector(last)).filter((x) => x && !x.hidden);
        assert.isAtLeast(ends.length, n, "fixture: rows with " + last);
        const end = body.getBoundingClientRect().left + body.clientLeft + body.clientWidth, room = new Set();
        for (const x of ends) {
            const had = x.style.display;
            x.style.display = "flex";   // Zotero shows it on the row under the mouse only
            room.add(Math.round(end - x.getBoundingClientRect().right));
            x.style.display = had;
        }
        const cs = w.getComputedStyle(body), bar = cs.scrollbarWidth;
        list.style.direction = "rtl";
        const rtl = [cs.paddingLeft, cs.paddingRight];
        list.style.removeProperty("direction");
        console.log("[wv-test] session bar, " + w.document.documentElement.getAttribute("windowtype") + ": " + ends.length + " rows, the list scrolls by " + past + ", room " + [...room].join(", ") + ", bar " + bar + ", right to left " + rtl.join(" "));
        assert.deepEqual({ past, near: [...room].filter((r) => r < 12), bar, rtl }, { past: 0, near: [], bar: "thin", rtl: ["10px", "7px"] });
    };

    it("the main window", async function () {
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        try {
            assert.isOk(await wvT.waitFor(() => (panel.state === "open" ? true : null), 5000, 50), "fixture: the tabs menu open");
            await settle(win);
            check(win, panel.querySelector("#zotero-tabs-menu-list"), ".zotero-tabs-menu-entry.close", 60);
        }
        finally {
            panel.hidePopup();
            await wvT.waitFor(() => (panel.state === "closed" ? true : null), 5000, 50);
        }
    });

    // Its rows are of other windows and have no close button: their titles end where one would. Zotero 11 has no such
    // window (NATIVE_RETIRED, 000-helpers.spec.js): a PDF's own window there has the main window's list.
    it("a reader window", async function () {
        const parent = await wvT.createItem("journalArticle", { title: "WV-TEST session bar parent" });
        const pdf = await wvT.createTestPDFItem("wv-session-bar", { parentItemID: parent.id });
        const reader = /** @type {any} */ (await Zotero.Reader.open(pdf.id, null, { openInWindow: true }));
        const rw = reader && reader._window;
        try {
            assert.isOk(rw, "fixture: a reader window");
            await reader._initPromise;
            const b = await wvT.waitFor(() => rw.document.querySelector(".wv-window-tablist-btn"), 15000, 100);
            assert.isOk(b, "fixture: its List all Tabs button");
            b.click();
            const p = await wvT.waitFor(() => { const x = rw.document.getElementById("wv-window-tablist-panel"); return x && x.state === "open" ? x : null; }, 8000, 50);
            assert.isOk(p, "fixture: its tab list open");
            await settle(rw);
            check(rw, p.querySelector("#wv-wtl-list"), ".zotero-tabs-menu-entry.title", 60);
        }
        finally {
            try { rw.close(); } catch (e) {}
            wvT.purgeDeadReaders();
            await wvT.erase(pdf, parent);
        }
    });
});
