/* global describe, it, before, after, afterEach, assert, Zotero, Services, PathUtils, IOUtils, atob, wvT */
// Weavero's page tabs (Researchers, Suggested, Library Overview) from window to window (src/modules/page-tabs.ts; MJT 2026-12-26: "I am not able to
// drag a Researcher or Suggested tab to a new window. They also lack the right-click menu options"): out of the strip or by Move
// Tab > Move to New Window into a new window, onto another window's strip or by Move Tab > that window into it, the same page
// each time, one tab of each kind per window; a pinned one stays, as Zotero's do.
//
// The researchers are invented, in the runner's own store, removed at the end. No network: nothing is looked up.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/page-tabs/, and the entries of the four menus in menus-z<major>.json.
describe("Weavero — the Researchers, Suggested and Library Overview tabs go to another window as a reader tab does", function () {
    this.timeout(180000);
    const NATIVE = wvT.nativeWindows(), KINDS = ["wvpeople", "wvsuggested", "wvlibover"], N = 80;
    let wv, win, mains, first, pdf, coll, other = null;
    const recs = [];
    const tabsOf = (w, kind) => w.Zotero_Tabs._tabs.filter((t) => String(t.type).split("-")[0] === kind), tabOf = (w, kind) => tabsOf(w, kind)[0] || null;
    const until = async (f, what, ms = 15000) => { const r = await wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50); assert.isOk(r, typeof what === "function" ? what() : what); return r; };
    const box = (w, kind) => w.document.getElementById(tabOf(w, kind).id);
    const body = (w) => box(w, "wvpeople").querySelector(".wv-pp-table .virtualized-table-body");
    const user = () => Zotero.Libraries.userLibraryID;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPtMove", "_wvPtToNewWindow", "_wvPtHooks", "_wvSgOpen", "_wvLoOpen", "_wvPeopleTabOpen"]) wvT.method(m);
        await wvT.settleSecondaryWindows();
        win = Zotero.getMainWindow();
        mains = Zotero.getMainWindows();
        await wv._wvPeopleLoad();
        for (let i = 0; i < N; i++) recs.push(await wv._wvPeopleCreate("Zellwyn" + String(i).padStart(3, "0"), "Ada"));
        await wv._wvPeopleSave(recs);
        first = recs[0];
        pdf = await wvT.createTestPDFItem("wv-page-tabs");
        // The tag Suggested is based on: a base that is not there is replaced by the library.
        pdf.addTag("wv-page-tabs");
        await pdf.saveTx({ skipSelect: true });
        coll = new Zotero.Collection({ name: "wv-page-tabs", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
    });
    afterEach(async function () {
        for (const w of Zotero.getMainWindows()) { try { wv._wvPeopleTabClose(w); wv._wvSgClose(w); wv._wvLoClose(w); } catch (e) { Zotero.debug("page-tabs.spec: " + e); } }
        await wvT.closeMainWindowsBut(mains);
        await wvT.closedMainWindowsGone();
        other = null;
    });
    after(async function () {
        for (const r of recs) await wv._wvPeopleRemove(r.id);
        const t = pdf && win.Zotero_Tabs._tabs.find((x) => x.data && x.data.itemID === pdf.id);
        if (t) win.Zotero_Tabs.close(t.id);
        await wvT.erase(pdf);
        if (coll) await coll.eraseTx();
    });

    /** Researchers in `w`, searched and scrolled. */
    async function people(w, q = "zellwyn") {
        wv._wvPeopleTabOpen(w, {});
        Object.assign(wv._wvPeopleViewOf(w), { filter: "all", q, view: "table", fix: null, sel: null });
        wv._wvPeopleTabRender(w);
        const b = await until(() => { const x = body(w); return x && x.scrollHeight > x.clientHeight + 400 && x; }, "a table long enough to scroll");
        b.scrollTop = 333;
        b.dispatchEvent(new w.Event("scroll"));   // Gecko's own comes with the next frame: a drawing before it goes back to 0
        await until(() => body(w).scrollTop === 333, "scrolled");
    }
    async function peopleIs(w, what, q = "zellwyn") {
        const t = tabOf(w, "wvpeople"), v = wv._wvPeopleViewOf(w);
        assert.isOk(t, what + ": the tab");
        assert.lengthOf(tabsOf(w, "wvpeople"), 1, what + ": one per window");
        assert.strictEqual(w.Zotero_Tabs.selectedID, t.id, what + ": in front");
        assert.deepInclude({ q: v.q, filter: v.filter, view: v.view }, { q, filter: "all", view: "table" }, what);
        assert.strictEqual(box(w, "wvpeople").querySelector(".wv-pp-search").value, q, what + ": what was typed");
        await until(() => Math.abs(body(w).scrollTop - 333) <= 1, () => { const b = body(w); return what + ": the scroll: " + (b ? [b.scrollTop, b.clientHeight, b.scrollHeight].join(" / ") : "no table"); });
    }
    const sgState = { view: "classics", mode: "list" };
    async function suggested(w) {
        wv._wvSgOpen(w, { st: { base: { kind: "tag", lib: user(), tag: "wv-page-tabs" }, side: false, list: 333, ...sgState } });
        const v = wv._wvSgViewOf(w);
        v.search("splash");
        await until(() => v.settled, "drawn");
        suggestedIs(w, "the page made");
    }
    function suggestedIs(w, what) {
        const t = tabOf(w, "wvsuggested"), v = wv._wvSgViewOf(w);
        assert.isOk(t, what + ": the tab");
        assert.lengthOf(tabsOf(w, "wvsuggested"), 1, what + ": one per window");
        assert.strictEqual(w.Zotero_Tabs.selectedID, t.id, what + ": in front");
        const s = v.carried();
        assert.deepInclude({ view: s.view, mode: s.mode, side: s.side, list: s.list, tag: s.base.tag, q: s.now.q }, { ...sgState, side: false, list: 333, tag: "wv-page-tabs", q: "splash" }, what);
        assert.equal(w.document.querySelector(".wv-sg-body").style.getPropertyValue("--wv-sg-list"), "333px", what + ": the line where it was");
        assert.strictEqual(box(w, "wvsuggested").querySelector(".wv-sg-search").value, "splash", what + ": what was typed");
    }
    /** The Library Overview on a collection, words looked for, the papers at the left. */
    function libover(w) {
        wv._wvLoOpen(w, { st: { scope: { lib: user(), coll: coll.key, sub: true }, st: { q: "splash" }, look: { layout: "left" } } });
        liboverIs(w, "the page made");
    }
    function liboverIs(w, what) {
        const t = tabOf(w, "wvlibover"), v = wv._wvLoViewOf(w);
        assert.isOk(t, what + ": the tab");
        assert.lengthOf(tabsOf(w, "wvlibover"), 1, what + ": one per window");
        assert.strictEqual(w.Zotero_Tabs.selectedID, t.id, what + ": in front");
        const s = v.carried();
        assert.deepEqual([s.scope, s.st.q, s.look.layout], [{ lib: user(), coll: coll.key, sub: true }, "splash", "left"], what);
        assert.include(box(w, "wvlibover").querySelector('[data-wv-lo="scope"]').textContent, "wv-page-tabs", what + ": named");
    }
    const make = (kind, w) => (kind === "wvpeople" ? people(w) : kind === "wvlibover" ? libover(w) : suggested(w));
    const is = (kind, w, what) => (kind === "wvpeople" ? peopleIs(w, what) : kind === "wvlibover" ? liboverIs(w, what) : suggestedIs(w, what));
    const gone = (kind, w, what) => until(() => !tabOf(w, kind) && !(kind === "wvpeople" ? wv._wvPeopleViewOf(w) : kind === "wvlibover" ? wv._wvLoViewOf(w) : wv._wvSgViewOf(w)), what);
    const newWin = () => Zotero.getMainWindows().find((w) => !mains.includes(w)) || null;
    /** What a move that did not end left: no window asked for, one that is not ready yet, or one without the page. */
    const state = (kind) => JSON.stringify({ tabStays: !!tabOf(win, kind), asked: !!wv._wvPendingDevWindow, askedAgo: wv._wvDevSpawnAt ? Date.now() - wv._wvDevSpawnAt : null,
        windows: Zotero.getMainWindows().filter((w) => !mains.includes(w)).map((w) => ({ closed: w.closed, page: w.document.readyState, managed: !!w._wvManagedWindow, init: !!w._wvDevInitDone,
            tabs: w.Zotero_Tabs ? w.Zotero_Tabs._tabs.map((t) => t.type) : null, list: !!(w.ZoteroPane && w.ZoteroPane.itemsView), tree: !!(w.ZoteroPane && w.ZoteroPane.collectionsView) })) });
    const strip = (w) => w.document.getElementById("tab-bar-container");
    const tabEl = (w, id) => until(() => Array.from(w.document.querySelectorAll('#tab-bar-container .tab[data-id="' + id + '"]')).find((x) => x.getBoundingClientRect().width > 0), "the tab in the strip");

    /** The drag of `id` of `from`, by the events the strips hear on Zotero 10 (Zotero 11's bar is its own: its two ends are called). */
    async function drag(from, id, to, slot) {
        if (NATIVE) {
            if (to) to.Zotero_Tabs._onTabDropFromWindow(from.Zotero_Tabs.windowID, id, slot);
            else from.Zotero_Tabs._onTabTearOff(id, from.screenX + 40, from.screenY + 40);
            return;
        }
        const el = await tabEl(from, id), dt = new from.DataTransfer(), r = el.getBoundingClientRect();
        const fire = (w, target, type, x, y) => target.dispatchEvent(new w.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
        fire(from, el, "dragstart", r.left + 5, r.top + 5);
        if (to) {
            const at = await tabEl(to, to.Zotero_Tabs._tabs[to.Zotero_Tabs._tabs.length - 1].id), b = at.getBoundingClientRect(), x = b.right - 2, y = b.top + 5;
            fire(to, at, "dragover", x, y);
            const ghost = strip(to).querySelector(".wv-merge-ghost");
            assert.isOk(ghost, "the preview of the drop");
            assert.strictEqual(ghost.querySelector(".tab-icon").getAttribute("data-item-type"), from.Zotero_Tabs._tabs.find((t) => t.id === id).type, "with the page's icon");
            fire(to, at, "drop", x, y);
            fire(from, el, "dragend", 0, 0);
        }
        else fire(from, el, "dragend", from.innerWidth / 2, from.innerHeight / 2);
    }

    for (const kind of KINDS) {
        it(kind + ": Move to New Window, as Zotero's menu runs it: a new window with My Library and the page, the same; it leaves the old one", async function () {
            await make(kind, win);
            const Z = win.Zotero_Tabs, t = tabOf(win, kind);
            assert.isTrue(Z._hasHook(kind, "moveToNewWindow"), "offered");
            const go = Z._getHook(kind, "moveToNewWindow");
            void go(t, Z._tabs.indexOf(t));
            void go(t, Z._tabs.indexOf(t));   // pressed twice: one window
            other = await until(() => { const w = newWin(); return w && w.Zotero_Tabs && tabOf(w, kind) && w; }, "the new window with the tab", 40000);
            await is(kind, other, "the new window");
            await gone(kind, win, "gone from the old window");
            assert.deepEqual(other.Zotero_Tabs._tabs.map((x) => String(x.type).split("-")[0]), ["library", kind], "My Library, then the page");
            await wvT.sleep(1500);   // fixed-wait: a second window would come now
            assert.lengthOf(Zotero.getMainWindows(), mains.length + 1, "one window for two presses");
            assert.isTrue(wv._wvPeopleTabFiltered(other), "kept out of Zotero's session");
            assert.notInclude(JSON.stringify(other.Zotero_Tabs.getState()), kind);
        });

        it(kind + ": dragged out of the strip: a new window; dragged back onto the old one's strip: there, the same page", async function () {
            await make(kind, win);
            // What an earlier move leaves when no dragend follows it: this drag is another one.
            if (!NATIVE) { wv._wvSuppressNextTearOff = true; wv._wvTabDrag = { tabID: "a-tab-gone" }; }
            await drag(win, tabOf(win, kind).id, null);
            other = await until(() => { const w = newWin(); return w && w.Zotero_Tabs && tabOf(w, kind) && w; }, () => "torn off into a new window: " + state(kind), 40000);
            await is(kind, other, "torn off");
            await gone(kind, win, "gone from the old window");
            await drag(other, tabOf(other, kind).id, win, win.Zotero_Tabs._tabs.length);
            await until(() => tabOf(win, kind), "dropped back");
            await is(kind, win, "dropped back");
            await gone(kind, other, "gone from the second window");
            assert.isFalse(other.closed, "that window stays, with its library");
        });

        it(kind + ": into a window with a tab of its own: that one shows the page, and there is still one", async function () {
            other = await wvT.openMainWindow();
            assert.isOk(other, "a second window");
            if (kind === "wvpeople") await people(other, "zellwyn0"); else if (kind === "wvlibover") wv._wvLoOpen(other, { scope: { lib: 0 } }); else wv._wvSgOpen(other, { base: { kind: "library", lib: user() } });
            const own = tabOf(other, kind).id;
            await make(kind, win);
            await drag(win, tabOf(win, kind).id, other, 1);
            await until(() => !tabOf(win, kind), "it left");
            assert.strictEqual(tabOf(other, kind).id, own, "that window's own tab");
            await is(kind, other, "that window");
        });

        it(kind + ": a pinned one stays in its window, and is not offered the move", async function () {
            if (!NATIVE) return;   // Zotero 10 pins no tab without an item
            other = await wvT.openMainWindow();
            await make(kind, win);
            const Z = win.Zotero_Tabs, t = tabOf(win, kind);
            Z.setPinned(t.id, true);
            assert.isNull(await Z.moveToWindow(t.id, other), "Zotero's rule");
            assert.isNull(wv._wvPtMove(win, t.id, other), "Weavero's too");
            assert.isNull(await wv._wvPtToNewWindow(win, t.id));
            const m = await menu(win, t.id);
            assert.notInclude(m.move, Zotero.getString("tabs.moveToWindow"));
            assert.lengthOf(m.targets, 0, "nor a window");
            Z.setPinned(t.id, false);
        });
    }

    it("a researcher's page in its edit mode, with a tag half typed: the same page, the words with it", async function () {
        other = await wvT.openMainWindow();
        wv._wvPeopleTabOpen(win, { personID: first.id, edit: true });
        wv._wvPeopleViewOf(win).tagDraft = { id: first.id, pane: false, text: "half a ta" };
        const id = wv._wvPtMove(win, tabOf(win, "wvpeople").id, other);
        assert.strictEqual(tabOf(other, "wvpeople").id, id);
        const v = wv._wvPeopleViewOf(other);
        assert.deepEqual([v.sel, v.pageEdit, v.pageEditFor, v.tagDraft.text], [first.id, true, first.id, "half a ta"]);
        assert.include(box(other, "wvpeople").textContent, "Zellwyn000");
        await gone("wvpeople", win, "gone from the old window");
    });

    it("an email half typed goes with the page; a window whose own tab holds one keeps it, and the page stays, said", async function () {
        other = await wvT.openMainWindow();
        const typed = (value) => ({ card: "contact", rec: first.id, id: null, kind: "email", label: "work", custom: "", value, err: "" });
        const value = (w) => { const v = wv._wvPeopleCardEdit(w); return v && v.value; };
        const field = (w) => Array.from(box(w, "wvpeople").querySelectorAll("input")).some((x) => x.value === value(w));
        wv._wvPeopleTabOpen(win, { personID: first.id, edit: true });
        wv._wvPeopleCardSetEdit(win, typed("ada@example"));
        await drag(win, tabOf(win, "wvpeople").id, other, 1);
        await gone("wvpeople", win, "gone from the old window");
        assert.strictEqual(value(other), "ada@example");
        await until(() => field(other), "in its field");
        assert.isNotOk(value(win), "not left behind");
        // Another page in the first window, dragged onto that one.
        wv._wvPeopleTabOpen(win, { personID: recs[1].id });
        await drag(win, tabOf(win, "wvpeople").id, other, 1);
        const said = await until(() => win.document.getElementById("wv-pt-typed-toast"), "told in the window it stays in");
        said.remove();
        assert.isOk(tabOf(win, "wvpeople"), "the page stays");
        assert.strictEqual(wv._wvPeopleViewOf(win).sel, recs[1].id);
        assert.strictEqual(wv._wvPeopleViewOf(other).sel, first.id, "that window's page too");
        assert.isTrue(value(other) === "ada@example" && field(other), "with what is typed");
        wv._wvPeopleCardSetEdit(other, null);
    });

    // ---- the menus ---------------------------------------------------------------------------------

    /** The menu of tab `id`, read and closed: its entries shown, those of Move Tab, the windows offered there. */
    async function menu(w, id, look) {
        // At the tab; a tab that is not on screen in the strip has the same menu.
        const el = Array.from(w.document.querySelectorAll('#tab-bar-container .tab[data-id="' + id + '"]')).find((x) => x.getBoundingClientRect().width > 0), r = el ? el.getBoundingClientRect() : { left: 200, bottom: 60 }, old = new Set(w.document.querySelectorAll("popupset > menupopup"));
        const pop = await wvT.menuOpen(w, () => Array.from(w.document.querySelectorAll("popupset > menupopup")).find((p) => !old.has(p)),
            () => w.Zotero_Tabs._openMenu(Math.round(w.mozInnerScreenX + r.left + 10), Math.round(w.mozInnerScreenY + r.bottom - 5), id));
        assert.isOk(pop, "the tab's menu: " + wvT.menuSaid);
        try {
            const shown = (x) => !x.hidden && w.getComputedStyle(x).display !== "none", word = (x) => (x.localName === "menuseparator" ? "|" : x.getAttribute("label"));
            const move = Array.from(pop.children).find((x) => x.localName === "menu" && x.getAttribute("label") === Zotero.getString("tabs.move"));
            if (move) { move.open = true; await until(() => move.menupopup.state === "open", "Move Tab opens"); }
            await wvT.sleep(200);   // fixed-wait: Fluent's words
            const sub = move ? Array.from(move.menupopup.children).filter(shown) : [];
            if (look) await look(pop, move && move.menupopup);
            return { top: Array.from(pop.children).filter(shown).map(word), move: sub.map(word), targets: sub.filter((x) => x.classList.contains("wv-mv-target") && !x.hasAttribute("disabled")).map(word) };
        }
        finally { pop.hidePopup(); }
    }

    it("the menu: Move to New Window, the other window by its name, which takes the tab; no Show in Library, no group", async function () {
        other = await wvT.openMainWindow();
        for (const kind of KINDS) {
            await make(kind, win);
            const m = await menu(win, tabOf(win, kind).id);
            assert.include(m.move, Zotero.getString("tabs.moveToWindow"), kind);
            assert.lengthOf(m.targets, 1, kind + ": the other window alone: " + JSON.stringify(m));
            assert.notInclude(m.top, Zotero.getString("general.showInLibrary"), kind);
            assert.notInclude(m.top, Zotero.getString("tabs.duplicate"), kind + ": a window has one");
            await menu(win, tabOf(win, kind).id, async (_pop, sub) => { Array.from(sub.children).find((x) => x.classList.contains("wv-mv-target") && !x.hasAttribute("disabled")).doCommand(); });
            await until(() => tabOf(other, kind), kind + ": moved by the menu");
            await is(kind, other, "by the menu");
        }
    });

    it("alone in its window list: no window is offered but a new one; Show in Library stays off with Researchers switched off", async function () {
        await wvT.withPref("weavero.enablePeople", false, async () => {
            await suggested(win);
            const m = await menu(win, tabOf(win, "wvsuggested").id);
            assert.notInclude(m.top, Zotero.getString("general.showInLibrary"));
            if (Zotero.getMainWindows().length === 1) assert.lengthOf(m.targets, 0);
            assert.include(m.move, Zotero.getString("tabs.moveToWindow"));
        });
    });

    it("Zotero 10 with Multiple main windows off: Move to New Window is not offered", async function () {
        if (NATIVE) return;
        await suggested(win);
        const was = wv._wvMultiMainOn;
        wv._wvMultiMainOn = () => false;
        try { assert.notInclude((await menu(win, tabOf(win, "wvsuggested").id)).move, Zotero.getString("tabs.moveToWindow")); }
        finally { delete wv._wvMultiMainOn; assert.strictEqual(wv._wvMultiMainOn, was); }
    });

    // ---- pictures and the table of entries (only with WV_TEST_OUT) ------------------------------------

    const outDir = () => (Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "page-tabs") : "");
    const major = () => String(Services.appinfo.version).split(".")[0];
    const save = async (name, bytes) => { await IOUtils.makeDirectory(outDir(), { ignoreExisting: true }); await IOUtils.write(PathUtils.join(outDir(), name), bytes); };
    /** A menu is a window of its own, which drawSnapshot does not hold: its entries copied onto a menu-coloured block. */
    async function shot(name, pops) {
        const H = "http://www.w3.org/1999/xhtml", doc = win.document, host = doc.createElementNS(H, "div");
        host.setAttribute("style", "position: fixed; top: 40px; left: 30px; z-index: 2147483647; display: flex; align-items: flex-start; gap: 4px; padding: 12px; background: Field;");
        for (const p of pops) {
            const b = doc.createXULElement("vbox");
            b.setAttribute("style", "appearance: none; background: Menu; color: MenuText; border: 1px solid ThreeDShadow; border-radius: 6px; padding: 4px 0; min-width: 220px;");
            for (const k of Array.from(p.children)) b.appendChild(k.cloneNode(k.localName !== "menu"));
            host.appendChild(b);
        }
        doc.documentElement.appendChild(host);
        // Zotero colours the icons inside a menupopup only (scss/components/_menu.scss): .menu-icon on 11, a XUL image on 10.
        for (const i of host.querySelectorAll(".menu-icon, image")) { i.style.setProperty("-moz-context-properties", "fill, fill-opacity"); i.style.setProperty("fill", "var(--fill-secondary)"); }
        try {
            await wvT.sleep(300);   // fixed-wait: the copy's layout and the theme's repaint
            const r = host.getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white"), c = doc.createElementNS(H, "canvas");
            c.width = bmp.width;
            c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            await save(name + "-z" + major() + ".png", Uint8Array.from(atob(c.toDataURL("image/png").split(",")[1]), (x) => x.charCodeAt(0)));
        }
        finally { host.remove(); }
    }
    it("pictures of the menus, light and dark, and every entry of a reader's, a library's and the three tabs' (only with WV_TEST_OUT)", async function () {
        if (!outDir()) return;
        const DARK = "ui.systemUsesDarkTheme", all = {};
        // Before the second window: a reader opens in the window used last.
        await Zotero.Reader.open(pdf.id, undefined, { openInWindow: false });
        const reader = await until(() => win.Zotero_Tabs._tabs.find((t) => t.data && t.data.itemID === pdf.id), "a reader tab");
        other = await wvT.openMainWindow();
        await people(win);
        await suggested(win);
        libover(win);
        const lib = win.Zotero_Tabs._tabs.find((t) => String(t.type).startsWith("library"));
        const ids = { reader: reader.id, library: lib.id, researchers: tabOf(win, "wvpeople").id, suggested: tabOf(win, "wvsuggested").id, libover: tabOf(win, "wvlibover").id };
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await until(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, "the theme", 3000);
                for (const [name, id] of Object.entries(ids)) {
                    const pin = NATIVE && !dark && name !== "library";
                    all[name] = await menu(win, id, (pop, sub) => shot(name + (dark ? "-dark" : "-light"), sub ? [pop, sub] : [pop]));
                    if (!pin) continue;
                    win.Zotero_Tabs.setPinned(id, true);
                    all[name + ", pinned"] = await menu(win, id, (pop, sub) => shot(name + "-pinned-light", sub ? [pop, sub] : [pop]));
                    win.Zotero_Tabs.setPinned(id, false);
                }
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
        await save("menus-z" + major() + ".json", new TextEncoder().encode(JSON.stringify(all, null, 1)));
    });
});
