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

    // What the fit leaves (_wvTabsMenuFitListHeight, tabs.ts): it counts at least ROOM px for the list, and never makes the
    // session's box lower than BOX. With less than BOX beside the rest of the list, the list itself scrolls by what lacks.
    const ROOM = 200, BOX = 120;

    /** `last` = what stands at the end of a row, `n` = how many rows have it at least. Returns by how much the list scrolls. */
    const check = (w, list, last, n, when) => {
        const body = list.querySelector(".wv-cursess-scope > .wv-sess-body");
        assert.isOk(body, "fixture: the session's box");
        assert.isAbove(body.scrollHeight, body.clientHeight + 100, "fixture: a long session, the box scrolls");
        // One bar: the list around the box is as tall as what it holds, less what the window has no room for, and nothing else.
        const past = list.scrollHeight - list.clientHeight, box = body.clientHeight, rest = list.scrollHeight - box;
        const avail = Math.max(ROOM, Math.floor(w.innerHeight - list.getBoundingClientRect().top - 18)), lacks = Math.max(0, BOX + rest - avail);
        // From the end of a row's last part to where the box ends, or its bar begins where the bar takes room of its own.
        const ends = Array.from(body.querySelectorAll(".row")).map((r) => r.querySelector(last)).filter((x) => x && !x.hidden);
        assert.isAtLeast(ends.length, n, "fixture: rows with " + last);
        const end = body.getBoundingClientRect().left + body.clientLeft + body.clientWidth, free = new Set();
        for (const x of ends) {
            const had = x.style.display;
            x.style.display = "flex";   // Zotero shows it on the row under the mouse only
            free.add(Math.round(end - x.getBoundingClientRect().right));
            x.style.display = had;
        }
        const cs = w.getComputedStyle(body), bar = cs.scrollbarWidth;
        list.style.direction = "rtl";
        const rtl = [cs.paddingLeft, cs.paddingRight];
        list.style.removeProperty("direction");
        // In the log of a green run too: GitHub's Windows scrolled by 30 px (2026-12-28), and its message had no height.
        const what = "session bar, " + w.document.documentElement.getAttribute("windowtype") + ", " + when + ": the list scrolls by " + past + ", for lack of room " + lacks
            + " | window " + w.outerWidth + "x" + w.outerHeight + ", inner height " + w.innerHeight + ", screen " + w.screen.availWidth + "x" + w.screen.availHeight + ", state " + w.windowState
            + " | room " + avail + ", box " + box + " (" + body.style.maxHeight + "), the rest " + rest + ": "
            + Array.from(list.children).map((c) => c.className + " " + Math.round(c.getBoundingClientRect().height)).join(", ")
            + " | " + ends.length + " rows, free at their end " + [...free].join(", ") + ", bar " + bar + ", right to left " + rtl.join(" ");
        if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] " + what);
        assert.closeTo(past, lacks, 1, "the list scrolls for lack of room only; " + what);
        if (past > 0) assert.closeTo(box, BOX, 1, "the list scrolls with the box at its lowest only; " + what);
        assert.deepEqual({ near: [...free].filter((r) => r < 12), bar, rtl }, { near: [], bar: "thin", rtl: ["10px", "7px"] }, what);
        return past;
    };

    const main = async (when) => {
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        try {
            assert.isOk(await wvT.waitFor(() => (panel.state === "open" ? true : null), 5000, 50), "fixture: the tabs menu open");
            await settle(win);
            return check(win, panel.querySelector("#zotero-tabs-menu-list"), ".zotero-tabs-menu-entry.close", 60, when);
        }
        finally {
            panel.hidePopup();
            await wvT.waitFor(() => (panel.state === "closed" ? true : null), 5000, 50);
        }
    };

    it("the main window", async function () {
        // As the files before left the window and the sessions; then with room, and no named session listed.
        await main("as it is");
        const size = [win.outerWidth, win.outerHeight], own = Object.getOwnPropertyDescriptor(wv, "_wvTabSessionNamedList");
        if (win.outerHeight < 600) win.resizeTo(win.outerWidth, 600);
        wv._wvTabSessionNamedList = () => [];
        try {
            if (win.outerHeight !== size[1] || size[1] < 600) await wvT.sleep(500);   // fixed-wait: the window's new size
            const past = await main("with room");
            // A screen that cannot give the height: the line above says so, and what was asked of the window as it is stands.
            if (win.innerHeight >= 500) assert.strictEqual(past, 0, "with room, the list does not scroll");
        }
        finally {
            if (own) Object.defineProperty(wv, "_wvTabSessionNamedList", own); else delete wv._wvTabSessionNamedList;
            if (win.outerHeight !== size[1]) win.resizeTo(size[0], size[1]);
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
            check(rw, p.querySelector("#wv-wtl-list"), ".zotero-tabs-menu-entry.title", 60, "as it is");
        }
        finally {
            try { rw.close(); } catch (e) {}
            wvT.purgeDeadReaders();
            await wvT.erase(pdf, parent);
        }
    });
});
