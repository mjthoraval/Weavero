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
    // It counts the window only. Gecko keeps a panel on the available screen (nsMenuPopupFrame.cpp, GetConstraintRect and
    // FlipOrResize; not on Wayland): in a window that reaches down there the panel is cut, and the list with it, lower than
    // asked. How near to the screen's end the cut panel stops differs (measured 2026-12-28: 25 px without a window manager,
    // 0 to 3 px with one), so the cut itself is measured, and taken for the screen's only within NEAR px of its end. NEAR is
    // a limit chosen, not Gecko's: over the 25 px measured, with some room for a platform not measured.
    const ROOM = 200, TIGHT = 100, BOX = 120, NEAR = 40;

    /** `last` = what stands at the end of a row, `n` = how many rows have it at least. Returns by how much the list scrolls. */
    const check = (w, list, last, n, when) => {
        const body = list.querySelector(".wv-cursess-scope > .wv-sess-body");
        assert.isOk(body, "fixture: the session's box");
        assert.isAbove(body.scrollHeight, body.clientHeight + 100, "fixture: a long session, the box scrolls");
        // One bar: the list around the box is as tall as what it holds, less what the window has no room for, and nothing else.
        const past = list.scrollHeight - list.clientHeight, box = body.clientHeight, rest = list.scrollHeight - box;
        const lr = list.getBoundingClientRect(), pr = list.closest("panel").getBoundingClientRect(), end = w.screen.availTop + w.screen.availHeight;
        // Near the screen's edge Zotero gives the panel a height limit of its own, and the fit counts it (at least TIGHT px then).
        const limit = parseFloat(list.closest("panel").style.maxHeight), byWindow = Math.max(ROOM, Math.floor(w.innerHeight - lr.top - 18));
        const avail = limit > 0 ? Math.max(TIGHT, Math.min(byWindow, Math.floor(pr.top + limit - lr.top - 18))) : byWindow;
        const under = end - (w.mozInnerScreenY + pr.bottom), short = parseFloat(list.style.height) - lr.height;   // short: lower than asked
        const cut = short > 0 && under >= -1 && under <= NEAR ? Math.round(short) : 0;
        const lacks = Math.max(0, BOX + rest - avail) + cut;
        // From the end of a row's last part to where the box ends, or its bar begins where the bar takes room of its own.
        const ends = Array.from(body.querySelectorAll(".row")).map((r) => r.querySelector(last)).filter((x) => x && !x.hidden);
        assert.isAtLeast(ends.length, n, "fixture: rows with " + last);
        const edge = body.getBoundingClientRect().left + body.clientLeft + body.clientWidth, free = new Set();
        for (const x of ends) {
            const had = x.style.display;
            x.style.display = "flex";   // Zotero shows it on the row under the mouse only
            free.add(Math.round(edge - x.getBoundingClientRect().right));
            x.style.display = had;
        }
        assert.strictEqual(roomTaken(w, list), 0, "the room is the box's, none on the list around it");
        const cs = w.getComputedStyle(body), bar = cs.scrollbarWidth;
        list.style.direction = "rtl";
        const rtl = [cs.paddingLeft, cs.paddingRight];
        list.style.removeProperty("direction");
        // In the log of a green run too: GitHub's Windows scrolled by 30 px (2026-12-28), and its message had no height.
        const what = "session bar, " + w.document.documentElement.getAttribute("windowtype") + ", " + when + ": the list scrolls by " + past + ", for lack of room " + lacks + " (cut at the screen's end " + cut + ")"
            + " | window " + w.outerWidth + "x" + w.outerHeight + " at " + w.screenX + "," + w.screenY + ", inner height " + w.innerHeight + " from " + w.mozInnerScreenY + ", state " + w.windowState
            + ", screen " + w.screen.availWidth + "x" + w.screen.availHeight + " to " + end + " (whole " + w.screen.height + ")"
            + " | Zotero's limit " + (limit || "none") + " | list from " + lr.top.toFixed(1) + ", " + lr.height.toFixed(1) + " high, asked " + list.style.height + ", panel on screen " + (w.mozInnerScreenY + pr.top).toFixed(1) + " to " + (w.mozInnerScreenY + pr.bottom).toFixed(1)
            + ", " + under.toFixed(1) + " above its end | room " + avail + ", box " + box + " (" + body.style.maxHeight + "), the rest " + rest + ": "
            + Array.from(list.children).map((c) => c.className + " " + Math.round(c.getBoundingClientRect().height)).join(", ")
            + " | " + ends.length + " rows, free at their end " + [...free].join(", ") + ", bar " + bar + ", right to left " + rtl.join(" ");
        if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] " + what);
        assert.closeTo(past, lacks, 1, "the list scrolls for lack of room only; " + what);
        const given = Math.min(avail, parseFloat(list.style.height));   // less than the window's room where the screen cut the panel
        assert.closeTo(box, Math.max(BOX, given - rest), 1, "the box as high as there is room for; " + what);
        assert.deepEqual({ near: [...free].filter((r) => r < 12), bar, rtl }, { near: [], bar: "thin", rtl: ["10px", "7px"] }, what);
        return past;
    };

    /** The room the list's own padding takes from its rows. Zotero gives it 8 px beside an overlay scrollbar, and as much more
     *  width into the panel's padding (3499ea710, 11.0.1-beta.1, _tabsMenuPanel.scss): nothing taken. */
    const roomTaken = (w, list) => { const cs = w.getComputedStyle(list); return parseFloat(cs.paddingInlineEnd) + Math.min(0, parseFloat(cs.marginInlineEnd)); };

    /** A list's height is a whole number of px, what it holds may be a fraction more, by the font: it must not scroll by that.
     *  At every tenth of a px the list can begin at and `low`, a part of it, can be high. */
    const fractions = (list, low, name) => {
        const high = low.getBoundingClientRect().height, wrong = [];
        low.style.setProperty("box-sizing", "border-box", "important");
        try {
            for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) {
                list.style.setProperty("margin-top", a / 10 + "px", "important");
                low.style.setProperty("height", high + b / 10 + "px", "important");
                wv._wvTabsMenuFitListHeight(panel);
                const l = list.getBoundingClientRect();
                if (list.scrollTopMax || roomTaken(win, list)) wrong.push("from " + l.top.toFixed(2) + ", " + l.height.toFixed(2) + " high, asked " + list.style.height + ": it scrolls by " + list.scrollTopMax);
            }
        }
        finally { list.style.removeProperty("margin-top"); for (const k of ["height", "box-sizing"]) low.style.removeProperty(k); }
        const what = name + ", 100 places: the list scrolls in " + wrong.length;
        if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] " + what);
        assert.deepEqual(wrong.slice(0, 5), [], what);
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
        // As the files before left the window and the sessions; then wholly on the screen, with room, and no named session listed.
        await main("as it is");
        const size = [win.outerWidth, win.outerHeight], at = [win.screenX, win.screenY], own = Object.getOwnPropertyDescriptor(wv, "_wvTabSessionNamedList");
        const top = win.screen.availTop, high = win.screen.availHeight;
        wv._wvTabSessionNamedList = () => [];
        try {
            // Its end NEAR px above the screen's: a window as high as the screen has its panel cut (15 px on GitHub's macOS).
            win.resizeTo(size[0], Math.min(high - NEAR, Math.max(size[1], 600)));
            win.moveTo(at[0], top);
            await wvT.sleep(700);   // fixed-wait: the window's new size and place
            const past = await main("with room");
            // A screen that cannot give the height: the line above says so, and what was asked of the window as it is stands.
            if (win.innerHeight >= 500) {
                assert.isAtMost(win.mozInnerScreenY + win.innerHeight, top + high, "fixture: the window wholly on the screen");
                assert.strictEqual(past, 0, "with room, the list does not scroll");
            }
        }
        finally {
            if (own) Object.defineProperty(wv, "_wvTabSessionNamedList", own); else delete wv._wvTabSessionNamedList;
            win.resizeTo(size[0], size[1]);
            win.moveTo(at[0], at[1]);
            await wvT.sleep(300);   // fixed-wait: back as the files after expect it
        }
    });

    it("the main window reaching below the screen", async function () {
        const size = [win.outerWidth, win.outerHeight], at = [win.screenX, win.screenY], end = win.screen.availTop + win.screen.availHeight;
        win.resizeTo(size[0], 600);
        win.moveTo(at[0], end - 530);
        await wvT.sleep(700);   // fixed-wait: the window's new size and place
        try {
            assert.isAbove(win.mozInnerScreenY + win.innerHeight, end + 30, "fixture: the window reaches below the screen");
            assert.strictEqual(await main("its end below the screen"), 0, "one scrollbar, the session's own");
        }
        finally {
            win.resizeTo(size[0], size[1]);
            win.moveTo(at[0], at[1]);
            await wvT.sleep(300);   // fixed-wait: back as the files after expect it
        }
    });

    // On Windows the panel cut at the screen's end cut the list again, by 4 px, after it was fitted to the first cut. Here a
    // stand-in cuts it three times, each time by less, as the height asked of the list gets nearer to what there is.
    it("a list cut again each time it is fitted", async function () {
        const list = panel.querySelector("#zotero-tabs-menu-list"), lim = [], names = wv._wvTabSessionNamedList, own = Object.prototype.hasOwnProperty.call(wv, "_wvTabSessionNamedList");
        let first = 0;
        const cut = () => {
            const asked = parseFloat(list.style.height);
            if (!asked) return;
            if (!first) first = asked;
            const less = first - asked, to = less < 20 ? 19.6 : less < 24 ? 23.8 : less < 26 ? 25.5 : 0;
            const max = to ? first - to + "px" : "";
            if (list.style.maxHeight === max) return;
            if (max) { list.style.setProperty("max-height", max, "important"); lim.push(max); }
            else list.style.removeProperty("max-height");
        };
        const obs = new win.MutationObserver(cut);
        wv._wvTabSessionNamedList = () => [];
        try {
            panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
            assert.isOk(await wvT.waitFor(() => (panel.state === "open" ? true : null), 5000, 50), "fixture: the tabs menu open");
            await settle(win);
            assert.strictEqual(list.scrollTopMax, 0, "fixture: one scrollbar before the cut");
            obs.observe(list, { attributes: true, attributeFilter: ["style"] });
            wv._wvTabsMenuFitListHeight(panel);
            await settle(win);
            await settle(win);
            const l = list.getBoundingClientRect(), body = list.querySelector(".wv-sess-body");
            const what = "a list cut again: first asked " + first + ", cut to " + lim.join(", ") + ", in the end asked " + list.style.height + ", got " + l.height.toFixed(1) + ", it scrolls by " + list.scrollTopMax;
            if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] " + what);
            assert.isAtLeast(lim.length, 1, "fixture: the stand-in cuts; " + what);
            assert.isAbove(first, l.height + 19, "fixture: the list got less than asked; " + what);
            assert.strictEqual(list.scrollTopMax, 0, "one scrollbar, the session's own; " + what);
            assert.isAbove(body.scrollTopMax, 100, "the session's box scrolls");
        }
        finally {
            obs.disconnect();
            list.style.removeProperty("max-height");
            if (own) wv._wvTabSessionNamedList = names; else delete wv._wvTabSessionNamedList;
            panel.hidePopup();
            await wvT.waitFor(() => (panel.state === "closed" ? true : null), 5000, 50);
        }
    });

    it("the session's list at every fraction of a pixel", async function () {
        const list = panel.querySelector("#zotero-tabs-menu-list");
        panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
        try {
            assert.isOk(await wvT.waitFor(() => (panel.state === "open" ? true : null), 5000, 50), "fixture: the tabs menu open");
            await settle(win);
            assert.isOk(list.querySelector(".wv-sess-body"), "fixture: the session's box");
            const low = Array.from(list.children).filter((x) => x.getBoundingClientRect().height && !x.querySelector(".wv-sess-body")).pop();
            assert.isOk(low, "fixture: a part of the list below the session");
            fractions(list, low, "the session's list");
        }
        finally {
            panel.hidePopup();
            await wvT.waitFor(() => (panel.state === "closed" ? true : null), 5000, 50);
        }
    });

    // Without the session's box the list itself scrolls, and its bar lies over the same buttons (issue 103).
    it("the main window, sessions off", async function () {
        Zotero.Prefs.set("weavero.enableTabSessions", false);
        const list = panel.querySelector("#zotero-tabs-menu-list"), hidden = [], RC = "rc-wv-test-bar-";
        // Recently Closed full, as many files before this one leave it: a box, not a row, for each window and group.
        const own = Object.getOwnPropertyDescriptor(wv, "_wvRcShown");
        wv._wvRcShown = () => Array.from({ length: 25 }, (_, i) => ({ id: RC + i, kind: "main", closedAt: 1000 * (i + 1), run: 1, name: "WV-TEST closed window " + i, tabs: [] }));
        try {
            panel.openPopup(doc.getElementById("tab-bar-container"), "after_start", 0, 0, false, false);
            assert.isOk(await wvT.waitFor(() => (panel.state === "open" ? true : null), 5000, 50), "fixture: the tabs menu open");
            await settle(win);
            assert.isNull(list.querySelector(".wv-sess-body"), "fixture: no session's box");
            assert.lengthOf(list.querySelectorAll(".wv-rc-scope"), 25, "fixture: Recently Closed in the list");
            assert.isAbove(list.scrollHeight, list.clientHeight + 100, "fixture: a long list, it scrolls");
            const ends = Array.from(list.querySelectorAll(".row .zotero-tabs-menu-entry.close")).filter((x) => !x.hidden);
            assert.isAtLeast(ends.length, 60, "fixture: rows with a close button");
            // To where the list ends, or its bar begins where the bar takes room of its own.
            const free = (rtl) => {
                list.style.direction = rtl ? "rtl" : "ltr";
                const left = list.getBoundingClientRect().left + list.clientLeft, out = new Set();
                for (const x of ends) {
                    const had = x.style.display;
                    x.style.display = "flex";   // Zotero shows it on the row under the mouse only
                    const r = x.getBoundingClientRect();
                    out.add(Math.round(rtl ? r.left - left : left + list.clientWidth - r.right));
                    x.style.display = had;
                }
                list.style.removeProperty("direction");
                return [...out];
            };
            const ltr = free(false), rtl = free(true), bar = win.getComputedStyle(list).scrollbarWidth;
            const what = "sessions off: " + ends.length + " rows, free at their end " + ltr.join(", ") + ", right to left " + rtl.join(", ") + ", bar " + bar + ", list " + list.clientWidth + " of " + list.offsetWidth + " px wide";
            if (typeof globalThis.debug === "function") globalThis.debug("[wv-test] " + what);
            assert.deepEqual({ near: [...ltr, ...rtl].filter((r) => r < 12), bar }, { near: [], bar: "thin" }, what);
            // A list that fits keeps its whole width: three rows left and what holds them, no other row, header or section.
            const keep = Array.from(list.querySelectorAll(".row")).slice(0, 3), holds = (x) => keep.some((k) => x.contains(k));
            for (const x of Array.from(list.querySelectorAll("*")).filter((y) => holds(y.parentElement) && !holds(y) && !keep.some((k) => k.contains(y)))) { hidden.push([x, x.style.display]); x.style.setProperty("display", "none", "important"); }
            const high = Array.from(list.querySelectorAll(":scope > *, :scope > .wv-winscope > *")).map((c) => [c.className || c.localName, Math.round(c.getBoundingClientRect().height)]).filter((c) => c[1]).map((c) => c.join(" ")).join(", ");
            const rows = keep.filter((x) => x.getBoundingClientRect().height);
            assert.isAtLeast(rows.length, 1, "fixture: rows left");
            fractions(list, rows[rows.length - 1], "a short list, " + rows.length + " rows (" + high + ")");
        }
        finally {
            for (const [x, d] of hidden) x.style.display = d;
            panel.hidePopup();
            await wvT.waitFor(() => (panel.state === "closed" ? true : null), 5000, 50);
            if (own) Object.defineProperty(wv, "_wvRcShown", own); else delete wv._wvRcShown;
            for (const set of [wv._wvRcSeeded, wv._wvTabsMenuCollapsedWindows]) for (const k of [...(set || [])]) if (String(k).startsWith("rc|" + RC)) set.delete(k);
            Zotero.Prefs.set("weavero.enableTabSessions", true);
            // None of the boxes made here stays in the closed list.
            for (const el of Array.from(list.querySelectorAll(".wv-rc-holder"))) el.remove();
        }
    });

    // Its rows are of other windows and have no close button: their titles end where one would. Zotero 11 has no such
    // window (NATIVE_RETIRED, 000-helpers.spec.js): a PDF's own window there has the main window's list.
    const readerWindow = async (when, place) => {
        const parent = await wvT.createItem("journalArticle", { title: "WV-TEST session bar parent" });
        const pdf = await wvT.createTestPDFItem("wv-session-bar", { parentItemID: parent.id });
        const reader = /** @type {any} */ (await Zotero.Reader.open(pdf.id, null, { openInWindow: true }));
        const rw = reader && reader._window;
        try {
            assert.isOk(rw, "fixture: a reader window");
            await reader._initPromise;
            const b = await wvT.waitFor(() => rw.document.querySelector(".wv-window-tablist-btn"), 15000, 100);
            assert.isOk(b, "fixture: its List all Tabs button");
            if (place) await place(rw);
            b.click();
            const p = await wvT.waitFor(() => { const x = rw.document.getElementById("wv-window-tablist-panel"); return x && x.state === "open" ? x : null; }, 8000, 50);
            assert.isOk(p, "fixture: its tab list open");
            await settle(rw);
            return check(rw, p.querySelector("#wv-wtl-list"), ".zotero-tabs-menu-entry.title", 60, when);
        }
        finally {
            try { rw.close(); } catch (e) {}
            wvT.purgeDeadReaders();
            await wvT.erase(pdf, parent);
        }
    };

    it("a reader window", async function () { await readerWindow("as it is"); });

    // Its panel is Weavero's: Zotero gives it no height limit near the screen's edge, as it does the main window's.
    it("a reader window reaching below the screen", async function () {
        const past = await readerWindow("its end below the screen", async (rw) => {
            const end = rw.screen.availTop + rw.screen.availHeight;
            rw.resizeTo(rw.outerWidth, 600);
            rw.moveTo(rw.screenX, end - 530);
            await wvT.sleep(700);   // fixed-wait: the window's new size and place
            assert.isAbove(rw.mozInnerScreenY + rw.innerHeight, end + 30, "fixture: the window reaches below the screen");
        });
        assert.strictEqual(past, 0, "one scrollbar, the session's own");
    });
});
