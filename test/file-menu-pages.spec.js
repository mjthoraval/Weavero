/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// The pages of Weavero that Zotero's File menu opens (src/modules/file-pages.ts, pane.ts): Researchers, Suggested Papers,
// Library Overview. No Citing My Work since 1.4.0: it opened Researchers on the user's own record (MJT 2026-12-31, "it is part of the
// researcher profile"). MJT 2026-12-30 22:23, "Should I indicate what is from Weavero?": each has its icon with the lower half
// amber, they stand between two lines, and every label of the menu starts in one column (23:13).
// Not in menubar-window-entries.spec.js: most of that file's tests are for Zotero 10 alone.
//
// Gecko gives a menu no room for an icon by itself, on Windows nor on Linux (menupopup.js), so Weavero asks for it with
// `needsgutter` on Zotero's own menu, and takes it back. On macOS the menu bar is the system's: the lines alone.
describe("Weavero — its pages in Zotero's File menu: icons, lines, one column", function () {
    this.timeout(120000);
    const PAGES = ["people", "suggested", "libover"];
    const PREFS = { people: "enablePeople", suggested: "suggestedTab", libover: "libraryOverview" };
    let wv, win;

    const file = (w = win) => w.document.getElementById("menu_FilePopup");
    const lib = () => Zotero.Weavero.lib;
    const at = (menu, key) => menu.querySelector(':scope > [data-wv-menubar="' + key + '"]');
    const gutter = (menu) => menu.getAttribute("needsgutter");
    /** What the menu shows, in order: "sep", a page's key, or the entry's id. */
    const shown = (menu) => Array.from(menu.children).filter((el) => !lib().wvBoolAttrOn(el, "hidden") && !lib().wvBoolAttrOn(el, "collapsed"))
        .map((el) => (el.localName === "menuseparator" ? "sep" : el.dataset.wvMenubar || el.id || el.getAttribute("label") || el.localName));
    /** A separator first, last, or after another. */
    const faults = (list) => list.map((x, i) => (x === "sep" && (i === 0 || i === list.length - 1 || list[i - 1] === "sep") ? "sep at " + i : "")).filter(Boolean);
    /** The pages shown, with what stands before the first and after the last ("top" where nothing does). */
    const group = (list) => {
        const on = PAGES.filter((k) => list.includes(k));
        const a = list.indexOf(on[0]), b = list.indexOf(on[on.length - 1]);
        return { on: list.slice(a, b + 1), above: a ? list[a - 1] : "top", below: list[b + 1] || "end" };
    };
    const tell = (menu, type) => menu.dispatchEvent(new menu.ownerDocument.defaultView.Event(type, { bubbles: true, cancelable: true }));

    /** `menu` about to open, told as Zotero is (macOS opens no menu of its menu bar for a script); `f` reads it. */
    async function told(menu, f) {
        tell(menu, "popupshowing");
        try { return await f(menu); }
        finally { tell(menu, "popuphidden"); }
    }
    /** `menu` really open, laid out; `f` reads it. */
    async function opened(menu, f) {
        const w = menu.ownerDocument.defaultView;
        menu.openPopupAtScreen(w.screenX + 200, w.screenY + 150, true);
        try {
            assert.isOk(await wvT.waitFor(() => menu.state === "open" && menu.getBoundingClientRect().height > 0, 6000, 30), "fixture: File is open");
            await wvT.sleep(300);   // fixed-wait: Zotero's and Weavero's passes at the opening have no end event
            return await f(menu);
        }
        finally {
            menu.hidePopup();
            await wvT.waitFor(() => menu.state === "closed", 4000, 30);
        }
    }
    async function withPages(on, f) {
        const keys = Object.keys(PREFS), go = (i) => (i === keys.length ? f() : wvT.withPref("weavero." + PREFS[keys[i]], on.includes(keys[i]), () => go(i + 1)));
        return go(0);
    }

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPeopleOn", "_wvSgOn", "_wvLoOn", "_wvRegisterMenubarWindowEntries", "_wvTeardownMenubarWindowEntries"]) wvT.method(m);
        win = wvT.win();
        const Z = win.Zotero_Tabs;
        Z.select(Z._tabs.find((t) => String(t.type).startsWith("library")).id);
        for (const p of Object.values(PREFS)) assert.isTrue(Zotero.Prefs.get("weavero." + p), "fixture: on by default: " + p);
    });
    afterEach(() => { const m = file(); if (m && m.state && m.state !== "closed") m.hidePopup(); });

    it("the three stand together between two lines, and no line is doubled or at an end", async () => {
        await told(file(), (menu) => {
            const list = shown(menu), g = group(list);
            assert.deepEqual(g, { on: PAGES, above: "sep", below: "sep" }, JSON.stringify(list));
            assert.deepEqual(faults(list), [], JSON.stringify(list));
        });
    });

    it("each has its own icon, the lower half in the theme's amber; Zotero's entries have none (macOS: none at all)", async () => {
        const DRAWN = { people: 'M2 15C2 11.2', suggested: 'cx="11" cy="11" r="3"', libover: "M3,8H5V13H3Z" };
        await told(file(), (menu) => {
            const fails = [];
            for (const k of PAGES) {
                const el = at(menu, k), vars = ["light", "dark"].map((t) => el.style.getPropertyValue("--custom-menu-icon-" + t));
                if (Zotero.isMac) {
                    if (el.classList.contains("menuitem-iconic") || vars.some((v) => v.includes("data:"))) fails.push(k + ": an icon on macOS");
                    continue;
                }
                if (!el.classList.contains("menuitem-iconic")) fails.push(k + ": not iconic");
                vars.forEach((v, i) => {
                    const svg = decodeURIComponent(v.replace(/^url\(["']?data:image\/svg\+xml,/, "").replace(/["']?\)$/, ""));
                    const amber = ["#b07400", "#fbbf24"][i];
                    if (!svg.includes(DRAWN[k])) fails.push(k + " " + i + ": not its drawing: " + svg.slice(0, 200));
                    // Drawn twice, cut at y 8: the menu's ink, then the amber.
                    if (!/<rect x="0" y="8" width="16" height="8"\/>/.test(svg) || !svg.includes("context-fill") || !svg.includes(amber)) fails.push(k + " " + i + ": not half " + amber + ": " + svg.slice(0, 300));
                });
                // What the menu draws: the property of the version (10: list-style-image; 11: --menuitem-icon too).
                if (!/data:image\/svg/.test(menu.ownerDocument.defaultView.getComputedStyle(el).listStyleImage)) fails.push(k + ": nothing to draw");
            }
            for (const el of menu.querySelectorAll(":scope > :is(#menu_newTab, #menu_newWindow, #menu_newItem, #menu_import)")) if (el.matches(".menuitem-iconic, .menu-iconic")) fails.push(el.id + ": an icon");
            assert.deepEqual(fails, []);
        });
    });

    it("every label starts in one column while the three show", async function () {
        if (Zotero.isMac) this.skip();   // macOS draws its menu bar itself: no column of Gecko's
        await opened(file(), (menu) => {
            assert.strictEqual(gutter(menu), "always", "asked for");
            const xs = [];
            for (const el of menu.children) {
                const t = el.querySelector(":scope > :is(.menu-text, .menu-iconic-text)");
                const r = t && t.getBoundingClientRect();
                if (r && r.width > 0) xs.push([el.dataset.wvMenubar || el.id || el.getAttribute("label"), Math.round(r.left * 2) / 2]);
            }
            assert.isAbove(xs.length, 6, "fixture: labels laid out: " + JSON.stringify(xs));
            assert.deepEqual([...new Set(xs.map((x) => x[1]))].length, 1, "one column: " + JSON.stringify(xs));
            assert.deepEqual(faults(shown(menu)), [], JSON.stringify(shown(menu)));
        });
    });

    it("an entry switched off is absent and leaves no line; all off, the menu is Zotero's again, its column too", async () => {
        const menu = file(), fails = [];
        for (const [on, want] of [[["suggested", "libover"], ["suggested", "libover"]], [["people"], ["people"]], [["libover"], ["libover"]], [["people", "libover"], ["people", "libover"]]]) {
            await withPages(on, () => told(menu, () => {
                const list = shown(menu), g = group(list);
                if (JSON.stringify(g) !== JSON.stringify({ on: want, above: "sep", below: "sep" }) || faults(list).length) fails.push(on + ": " + JSON.stringify(list));
                if (!Zotero.isMac && gutter(menu) !== "always") fails.push(on + ": no column");
            }));
        }
        assert.deepEqual(fails, []);
        await withPages([], () => told(menu, () => {
            const list = shown(menu);
            assert.deepEqual(list.filter((x) => PAGES.includes(x)), []);
            assert.deepEqual(faults(list), [], JSON.stringify(list));
            assert.isTrue(at(menu, "pagesep").hidden, "nor the line above them");
            assert.notStrictEqual(gutter(menu), "always", "Zotero's labels are back where they were");
        }));
        await told(menu, () => assert.deepEqual(group(shown(menu)).on, PAGES, "and back with their settings"));
    });

    it("in a reader's tab and in a page of Weavero's too, where Zotero hides the library's entries", async () => {
        const Z = win.Zotero_Tabs, home = Z.selectedID;
        const att = await wvT.createTestPDFItem("wv-file-menu-pages");
        let reader = null;
        try {
            const look = async (what, typed) => {
                assert.isOk(await wvT.waitFor(() => Array.from(file().querySelectorAll(":scope > .menu-type-library")).every((e) => e.hidden), 8000, 50), "fixture: File is switched to " + what);
                await told(file(), (menu) => {
                    const list = shown(menu), g = group(list);
                    // A Mac has Quit in its own menu, so here nothing may come after ours: then no line either (`faults`).
                    assert.deepEqual(g, { on: PAGES, above: g.above === "top" ? "top" : "sep", below: Zotero.isMac && g.below === "end" ? "end" : "sep" }, what + ": " + JSON.stringify(list));
                    assert.deepEqual(faults(list), [], what + ": " + JSON.stringify(list));
                    if (typed) assert.include(list, typed, "fixture: " + what);
                });
            };
            reader = await wvT.openReaderTab(att.id);
            await look("a reader's tab", "menu_print");
            const t = wv._wvPeopleTabOpen(win);
            assert.isOk(await wvT.waitFor(() => Z.selectedID === t.id, 6000, 50), "fixture: Researchers is in front");
            await look("Researchers", null);
        }
        finally {
            try { wv._wvPeopleTabClose(win); } catch (e) {}
            if (reader) await wvT.closeReaderTab(reader);
            Z.select(home);
            await att.eraseTx();
        }
    });

    it("every window has it, and taking the entries away gives each menu back", async () => {
        const w = await wvT.openMainWindow();
        assert.ok(w, "a second window");
        try {
            for (const x of [win, w]) await told(file(x), (menu) => {
                assert.deepEqual(group(shown(menu)), { on: PAGES, above: "sep", below: "sep" }, JSON.stringify(shown(menu)));
                if (!Zotero.isMac) assert.strictEqual(gutter(menu), "always");
            });
            wv._wvTeardownMenubarWindowEntries();
            try {
                for (const x of [win, w]) {
                    assert.isFalse(file(x).hasAttribute("needsgutter"), "at the teardown itself, not at a next opening");
                    assert.lengthOf(file(x).querySelectorAll(":scope > [data-wv-menubar]"), 0);
                    await told(file(x), (menu) => assert.notStrictEqual(gutter(menu), "always"));
                }
            }
            finally { wv._wvRegisterMenubarWindowEntries(); }
            await told(file(w), (menu) => assert.deepEqual(group(shown(menu)).on, PAGES, "back"));
        }
        finally {
            w.close();
            await wvT.waitFor(() => w.closed, 8000);
            await wvT.closedMainWindowsGone();
        }
    });
});
