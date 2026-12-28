/* global describe, it, before, after, assert, Zotero, Services, wvT */
// Runs under the bookmarks layout "tabs" (bm-layouts.ts, 2026-12-05; bm-layout-tabs.ts adapts left-tabs.ts).

// The collections column's tabs (left-tabs.ts; MJT 2026-11-29, plan work/bookmarks-tabs-plan-2026-11-29.md,
// approved: "Tabs, as in the reader", "fewer buttons", "Keep the toggle button"): the view switch
// [Collections][Bookmarks]([Feeds]) drawn as the reader sidebar's view buttons (icon only, the active one pressed,
// the view's name as tooltip). TWO ROWS since 1.3.0-lefttabs.3, laid out since 1.3.0-lefttabs.5 (MJT 2026-12-05:
// "Put the tabs switch to the top right, and the search and filter on the next line, as they belong to the tab"):
//   row 1: Zotero's (Weavero's) pane toggle at its start; the switch; the Researchers button at its END (MJT
//          2026-12-07 ~17:5x, "Row 1 end, trial ends (Recommended)"; the 4-place trial `peopleButtonPlace` gone);
//   row 2: the active tab's tools, its search and filter at the end --
//          Collections: Zotero's New Collection ... [magnifier][collections funnel]
//          Bookmarks:   ["+"][New Folder][Sort] ... [magnifier][funnel]
//          Feeds:       New Feed ... [magnifier], no funnel;
//   the open search field under row 2.
// Zotero's own elements keep their ids, commands and places in the DOM: the rows are drawn by CSS `order` only.
// The Researchers button is never in the switch (MJT 2026-12-05: "the Researchers button does not belong here").
// The active tab is kept per library view (`by.tabs.tab` for the window's own, bookmarks-pane.ts _wvLtWinTab; the
// session's entry for its other library tabs). The keyboard: the arrows, Home / End, Enter and Space in the switch,
// the next arrow on to the active tab's first tool on row 2, Tab into its search.
// Row 2's geometry at every width, for every tab: left-tabs-rows.spec.js. The Bookmarks tab's list itself:
// bookmarks-pane.spec.js. The Feeds tab's trees: feeds-tab.spec.js.
//
// The runner's own bookmarks store is left as found: the tests use only what it holds (an empty store draws the
// empty line; the tools are drawn either way). The layout, the Feeds tab and the Researchers place are set in
// `before` (or per test, with wvT.withPref) and put back as found.
//
// Rewritten UNRUN for 1.3.0-bml.2 (the build agent may not start Zotero): run it with
// `WV_TEST_ENTRIES=test/left-tabs.spec.js npm test -- --exit-on-finish` before relying on it.

describe("Weavero — the collections column's tabs (Collections, Bookmarks)", function () {
    this.timeout(120000);
    let wv, win, doc, lib, stateWas = null;
    // The prefs this spec runs under, set in `before`, put back in `after` (a user value kept, else cleared):
    // the bookmarks layout (bm-layouts.ts, the setting `bookmarksLayout`, a trial since 2026-12-05; the default
    // since 2026-12-06, set anyway), the Feeds tab off (set false: on by default since 2026-12-06; the tests that want it turn it on with wvT.withPref).
    const LAYOUT = "weavero.bookmarksLayout";
    const FEEDS = "weavero.leftTabFeeds";
    const PP_ID = "wv-pp-tb-button";
    const kept = [];
    const prefSet = (key, value) => {
        kept.push([key, Services.prefs.getBranch("extensions.zotero.").prefHasUserValue(key) ? Zotero.Prefs.get(key) : undefined]);
        if (value === undefined) { try { Zotero.Prefs.clear(key); } catch (e) {} }
        else Zotero.Prefs.set(key, value);
    };
    const prefsBack = () => {
        for (const [key, had] of kept.splice(0).reverse()) {
            try { if (had === undefined) Zotero.Prefs.clear(key); else Zotero.Prefs.set(key, had); } catch (e) {}
        }
    };
    const colPane = () => lib.wvViewEl(doc, "zotero-collections-pane");
    const bar = () => lib.wvViewEl(doc, "zotero-collections-toolbar");
    const treeBox = () => lib.wvViewEl(doc, "zotero-collections-tree-container");
    const strip = () => bar().closest("[id^='zotero-collections-pane']").querySelector(":scope > .wv-lt-bar > .wv-lt-strip");
    const tab = (t) => strip().querySelector(":scope > .wv-lt-tab-" + t);
    const bmtools = () => bar().querySelector(":scope > .wv-lt-bmtools");
    const bmsearch = () => bar().querySelector(":scope > .wv-lt-bmsearch");
    const lbar = () => colPane().querySelector(":scope > .wv-lt-bar");
    const row2 = () => colPane().querySelector(":scope > .wv-bmpane > .wv-bmp-tools");
    const toggle = () => doc.getElementById("wv-tb-toggle-collections-pane");
    /** The Researchers button of the view on screen: in Zotero's collections toolbar (no tabs: after the Bookmarks
     *  button), or at row 1's end (the tabs; MJT 2026-12-07 ~17:5x, "Row 1 end, trial ends (Recommended)"). */
    const ppIn = () => bar().querySelector(":scope > #" + PP_ID) || (lbar() && lbar().querySelector(":scope > #" + PP_ID));
    const bmBtn = () => bar().querySelector(":scope > #wv-bookmarks-toolbar-button");
    // Zotero 11 gives every library view's buttons a class; Zotero 10's one pane has the ids only.
    const newColl = () => bar().querySelector(":scope > :is(#zotero-tb-collection-add, .zotero-tb-collection-add)");
    const zMag = () => bar().querySelector(":is(#zotero-tb-collections-search, .zotero-tb-collections-search)");
    const zField = () => bar().querySelector(":is(#zotero-collections-search, .zotero-collections-search)");
    const cfFunnel = () => bar().querySelector(":scope > .wv-cf-tb-button");
    const newFeed = () => bar().querySelector(":scope > .wv-ft-newfeed");
    const bmMag = () => bmsearch().querySelector(".wv-bm-searchbtn");
    const bmFunnel = () => bmsearch().querySelector(".wv-bm-iconbtn.wv-bm-funnelbtn");
    const mode = () => colPane().getAttribute("data-wv-bmp-mode");
    const R = (el) => el.getBoundingClientRect();
    const onScreen = (el) => !!el && R(el).width > 0 && R(el).height > 0 && win.getComputedStyle(el).visibility === "visible";
    const frame = () => new Promise(res => win.requestAnimationFrame(res)).then(() => wvT.sleep(60));
    const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const key = (el, k, extra) => {
        const e = new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, extra || {}));
        el.dispatchEvent(e);
        return e;
    };
    const settle = async (pred, what, ms = 6000) => {
        const ok = await wvT.waitFor(() => { try { return pred() || null; } catch (e) { return null; } }, ms, 50);
        assert.ok(ok, what);
    };
    /** The tools as a fresh window has them: no chip, no text, the search row closed. */
    const toolsReset = () => {
        const fs = wv._wvBmpFs(win);
        fs.chips = null; fs.text = ""; fs.searchOpen = false;
        try { wv._bmCloseLibChipPopup(win, "pane"); } catch (e) {}
        wv._wvBmpRender(win, false, true);
    };
    const collectionsTab = async () => {
        wv._wvBmpRestore(win, null);
        await settle(() => mode() === "coll", "fixture: the Collections tab");
    };
    const bookmarksTab = async () => {
        wv._wvBmpRestore(win, { by: { tabs: { tab: "bookmarks" } } });
        await settle(() => mode() === "only" && onScreen(bmMag()), "fixture: the Bookmarks tab, its tools");
    };
    const center = (el) => (R(el).top + R(el).bottom) / 2;
    const dump = (els) => els.map(b => (b.id || b.getAttribute("title") || b.className) + "@" + Math.round(R(b).left * 2) / 2 + "-" + Math.round(R(b).right * 2) / 2 + "/" + Math.round(R(b).top)).join(" ");
    /** Row 1's buttons drawn, in the order decided: the pane toggle, the switch's buttons, the Researchers button
     *  at the row's end (MJT 2026-12-07 ~17:5x, "Row 1 end, trial ends (Recommended)"). */
    const row1Items = () => [toggle(), ...Array.from(strip().querySelectorAll(":scope > toolbarbutton")),
        lbar() && lbar().querySelector(":scope > #" + PP_ID)].filter(onScreen);
    /** Row 2's buttons of tab `t`, in the order decided: its tools, then its search. */
    const row2Items = (t) => (t === "bookmarks"
        ? [...Array.from(bmtools().querySelectorAll(".wv-bm-actions > .wv-bm-iconbtn")), ...Array.from(bmsearch().querySelectorAll(".wv-bm-iconbtn"))]
        : [newColl(), zMag(), cfFunnel()]).filter(onScreen);
    /** Both rows' buttons and the toolbar, for the messages. */
    const rowDump = () => "row 1 " + dump(row1Items()) + " | row 2 " + dump(row2Items(mode() === "only" ? "bookmarks" : "collections"))
        + " | bar " + R(bar()).left + "-" + R(bar()).right;
    /** Each row on one line, in its order, inside the toolbar's padding, no button over the next; row 2 under
     *  row 1 (design skill 3.2; the one-row check of lefttabs.1 / .2, per row). */
    const twoRows = (where, t) => {
        const tb = bar(), cs = win.getComputedStyle(tb);
        const start = R(tb).left + parseFloat(cs.paddingLeft), end = R(tb).right - parseFloat(cs.paddingRight);
        const r1 = row1Items(), r2 = row2Items(t);
        const at = where + ": row 1 " + dump(r1) + " | row 2 " + dump(r2) + " | bar " + R(tb).left + "-" + R(tb).right;
        assert.lengthOf(r1.filter(b => b.parentNode === strip()), wv._wvLtViews().length, "the switch's buttons drawn: " + at);
        assert.lengthOf(r2, t === "bookmarks" ? 5 : 3, "row 2's buttons drawn (Bookmarks: +, New Folder, Sort, magnifier, funnel; Collections: New Collection, magnifier, funnel): " + at);
        for (const [items, name] of [[r1, "row 1"], [r2, "row 2"]]) {
            const byLeft = /** @type {Element[]} */ (items).slice().sort((a, b) => R(a).left - R(b).left);
            assert.deepEqual(byLeft, items, name + " in its order: " + at);
            for (let k = 0; k < items.length; k++) {
                assert.isAtMost(Math.abs(R(items[k]).top - R(items[0]).top), 1, name + ": one line, nothing wrapped: " + at);
                assert.isAtLeast(R(items[k]).left, start - 0.5, name + ": inside the toolbar's start: " + at);
                assert.isAtMost(R(items[k]).right, end + 0.5, name + ": inside the toolbar's end: " + at);
                if (k) assert.isAtMost(R(items[k - 1]).right, R(items[k]).left + 0.5, name + ": no button over the next: " + at);
            }
        }
        assert.isAtLeast(R(r2[0]).top, Math.max(...r1.map(b => R(b).bottom)) - 0.5, "row 2 under row 1: " + at);
        // Row 1 since the header redesign (work/left-pane-header-design-2026-12-06.md s.2.1; MJT's Q2 08:32, "After
        // the toggle"): [toggle][Home?] | [tabs], the row's end empty. Until then (1.3.0-lefttabs.5, MJT 2026-12-05
        // "top right") the switch ended row 1, which this line checked.
        const div = strip().parentNode.querySelector(":scope > .wv-lt-div");
        assert.ok(div, "row 1's divider: " + at);
        assert.strictEqual(strip().previousElementSibling, div, "the switch right after the divider: " + at);
        assert.isAtMost(R(div).right, R(strip()).left + 0.5, "the switch drawn after the divider: " + at);
        assert.isAtMost(R(strip()).left - R(div).right, 4.5, "and right after it (the divider's 4-px margin): " + at);
        assert.isAtMost(Math.abs(R(r2[r2.length - 1]).right - end), 1, "the search ends row 2: " + at);
    };
    /** Zotero's own children of the toolbar, as Zotero made them: tag, id, command (no wv- element). */
    const zoteroOwn = () => Array.from(bar().children)
        .filter(el => !String(el.id || "").startsWith("wv-") && !Array.from(el.classList).some(c => c.startsWith("wv-")))
        .map(el => [el.localName, el.id, el.getAttribute("command"), el.getAttribute("oncommand")].join("|"));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const m of ["_wvLtEnsure", "_wvLtRemove", "_wvLtKey", "_wvLtSearch", "_wvLtFirstTool", "_wvLtViews", "_wvLtTabOf",
            "_wvLtWinTab", "_wvBmpSetTab", "_wvBmpOn", "_wvBmpRestore", "_wvBmpCapture", "_wvBmpApplyWin", "_wvBmpFs",
            "_wvBmpRender", "_bmDropAdd", "_bmChipBagOf", "_wvWinStateCapture", "_wvTabSessionCaptureMainState",
            "_wvTabSessionApplyMainState"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        prefSet(LAYOUT, "tabs");
        prefSet(FEEDS, false);
        assert.isTrue(wv._wvBmpOn(), "fixture: the tabs layout shows a list");
        assert.deepEqual(wv._wvLtViews(), ["collections", "bookmarks"], "fixture: the Feeds tab off");
        stateWas = wv._wvBmpCapture(win) || null;
        await collectionsTab();
        await wv._bmInit();
    });

    /** Row 1's last child but the Researchers button, which ends row 1 since citetab.13 (people-toolbar.ts), and the Suggested
     *  button before it (suggested-toolbar.ts). */
    const switchEnd = (lb) => {
        let last = lb.lastElementChild;
        while (last && (String(last.id).startsWith(PP_ID) || String(last.id).startsWith("wv-sg-tb-button"))) last = last.previousElementSibling;
        return last;
    };

    after(async function () {
        if (!wv || !doc) return;   // the before hook failed first: nothing to put back
        try { toolsReset(); } catch (e) {}
        try { wv._wvBmpRestore(win, stateWas); } catch (e) {}
        prefsBack();
    });

    // The header redesign (MJT 2026-12-06, work/left-pane-header-design-2026-12-06.md, Q1 "Two rows by role", Q2
    // "After the toggle"): the switch on row 1, Weavero's own bar right before Zotero's toolbar -- [toggle][Home?] |
    // [tabs] -- and Zotero's toolbar back to its one row.
    it("the switch: Collections and Bookmarks as the reader sidebar's view buttons, on row 1's own bar right after the pane toggle and the divider; Zotero's toolbar untouched; the dropdown's button hidden, kept", async () => {
        await collectionsTab();
        const s = strip();
        assert.ok(s, "a strip on row 1's bar");
        assert.equal(s.getAttribute("role"), "tablist");
        const lb = lbar();
        assert.strictEqual(s.parentNode, lb, "the switch on row 1's bar");
        assert.strictEqual(lb.nextElementSibling, bar().parentNode, "the bar right before Zotero's toolbar");
        assert.strictEqual(lb.parentNode, colPane(), "a child of the column (nothing of Zotero's moved)");
        // Only the Researchers button after it, at row 1's end (MJT 2026-12-07 ~17:5x, "Row 1 end, trial ends
        // (Recommended)"; until citetab.12 the tabs layout had none).
        assert.strictEqual(switchEnd(lb), s, "the switch ends the bar (the Researchers button aside)");
        assert.ok(s.previousElementSibling && s.previousElementSibling.classList.contains("wv-lt-div"), "right after the divider");
        const t = toggle();
        if (t) assert.strictEqual(t.parentNode, lb, "the pane toggle leads row 1");
        assert.isNull(bar().querySelector(":scope > .wv-lt-strip"), "no switch in Zotero's toolbar");
        // The views and nothing else: the Researchers button is never one of them (MJT 2026-12-05).
        assert.deepEqual(Array.from(s.children).map(c => c.localName === "toolbarbutton" ? c.getAttribute("data-wv-lt-tab") : c.className),
            ["collections", "bookmarks"], "[Collections][Bookmarks], nothing else");
        assert.isNull(s.querySelector("#" + PP_ID), "no Researchers button in the switch");
        assert.equal(s.getAttribute("data-wv-views"), "collections,bookmarks");
        assert.equal(s.getAttribute("data-wv-n"), "2");
        // Zotero's toolbar back to its own one row: no wrap, Zotero's 41 px.
        assert.notEqual(win.getComputedStyle(bar()).flexWrap, "wrap", "Zotero's toolbar not wrapped");
        assert.isAtMost(Math.abs(R(bar().parentNode).height - 41), 0.5, "Zotero's toolbar at its 41 px");
        if (t) {
            assert.isAtMost(Math.abs(center(t) - center(s)), 1, "the toggle and the switch on one line");
            assert.isAtMost(R(t).right, R(s).left, "the switch after the toggle");
        }
        assert.equal(lib.wvStr("weavero-lt-tab-collections"), "Collections", "en-US: Zotero's word for its tree");
        for (const [k, msg] of [["collections", "weavero-lt-tab-collections"], ["bookmarks", "weavero-bm-title"]]) {
            const b = tab(k), name = lib.wvStr(msg);
            assert.equal(b.localName, "toolbarbutton", k);
            assert.include(b.className, "zotero-tb-button", k + ": Zotero's toolbar button");
            assert.equal(b.getAttribute("tooltiptext"), name, k + ": the view's name as its tooltip");
            assert.equal(b.getAttribute("aria-label"), name, k + ": and its accessible name");
            assert.equal(b.getAttribute("role"), "tab", k);
            assert.isFalse(b.hasAttribute("label"), k + ": icon only");
            assert.isTrue(b.id.startsWith("wv-lt-tab-" + k), k + ": a wv- id");
        }
        // Zotero's artwork, a chrome path checked by its file (src-ts-ui.md), and the reader's Bookmarks ribbon.
        const FOLDER = "chrome://zotero/skin/20/universal/folder-open.svg";
        assert.include(win.getComputedStyle(tab("collections")).listStyleImage, FOLDER, "Collections: Zotero's 20-px open folder");
        assert.include(await (await win.fetch(FOLDER)).text(), "<svg", FOLDER + " exists");
        const bmImg = decodeURIComponent(win.getComputedStyle(tab("bookmarks")).listStyleImage);
        assert.match(bmImg, /^url\("data:image\/svg\+xml,/, "Bookmarks: the reader's ribbon, drawn");
        assert.include(bmImg, 'viewBox="0 0 20 20"', "drawn for 20 px");
        assert.include(bmImg, "context-fill", "themed as Zotero's icons");
        for (const k of ["collections", "bookmarks"]) {
            const b = tab(k), cs = win.getComputedStyle(b);
            assert.strictEqual(cs.fill, cs.color, k + ": the glyph takes the button's colour (context-fill), as Zotero's do");
            const icon = await wvT.waitFor(() => b.querySelector(".toolbarbutton-icon"), 3000, 50);
            if (icon && !doc.hidden) assert.equal(Math.round(R(icon).width) + "x" + Math.round(R(icon).height), "20x20", k + ": at 20 px, Zotero's toolbar size");
        }
        // The active one pressed, Zotero's way (_toolbarbutton.scss `[selected]`).
        assert.isTrue(tab("collections").hasAttribute("selected"), "Collections pressed (the default)");
        assert.isFalse(tab("bookmarks").hasAttribute("selected"), "Bookmarks not");
        assert.equal(tab("collections").getAttribute("aria-selected"), "true");
        assert.equal(tab("bookmarks").getAttribute("aria-selected"), "false");
        // The pressed one looks pressed: Zotero's pressed fill, or -- the main tabs' ring on, the default -- the
        // ring (the next test checks each look).
        const bg = (el) => { const cs = win.getComputedStyle(el); return cs.backgroundColor + " | " + cs.backgroundImage; };
        assert.notEqual(bg(tab("collections")), bg(tab("bookmarks")), "the pressed one is drawn pressed");
        // The dropdown's button: its list is the Bookmarks tab; kept in the DOM (its menus, its drag source).
        const bm = doc.getElementById("wv-bookmarks-toolbar-button");
        assert.ok(bm, "the dropdown's button kept");
        assert.equal(win.getComputedStyle(bm).display, "none", "not drawn while the tabs are there");
    });

    // MJT 2026-12-06, the header redesign (§2.3, P3): the selected tab is Zotero's own `[selected]` fill
    // (_toolbarbutton.scss), 5-px corners, never the main tabs' ring -- the pill and ring of 1.3.0-bml.2 (asked
    // for, then rejected: "your latest word wins"). The main tabs keep their ring under their own setting.
    it("the selected tab: Zotero's pressed fill, with the main tabs' ring on and off -- never a pill or a ring; the buttons do not move", async () => {
        await collectionsTab();
        const RING = "weavero.selectedTabRing";
        const ringWas = Zotero.Prefs.get(RING);
        const ring = (on) => { Zotero.Prefs.set(RING, on); wv._wvEnsureSelectedTabRing(doc); };
        const sel = tab("collections"), other = tab("bookmarks");
        const box = (el) => Math.round(R(el).left * 2) / 2 + "," + Math.round(R(el).top * 2) / 2 + " " + Math.round(R(el).width * 2) / 2 + "x" + Math.round(R(el).height * 2) / 2;
        try {
            const boxes = {};
            // Each icon centred in its button, as in Zotero's own 28-px buttons (4 px each side, _toolbar.scss):
            // the empty label once took the room the icon left and pushed it to the start (2026-12-06; devline's
            // check, merged into tablock.4 and run in both ring states).
            const icon = (b) => b.querySelector(":scope > .toolbarbutton-icon");
            const centred = (k) => {
                for (const b of [sel, other]) {
                    const i = icon(b), t = k + ", " + b.getAttribute("data-wv-lt-tab");
                    assert.ok(i, t + ": an icon");
                    const dl = R(i).left - R(b).left, dr = R(b).right - R(i).right;
                    assert.isAtMost(Math.abs(dl - dr), 1, t + ": the icon centred in its button (" + dl + " px before it, " + dr + " after)");
                }
            };
            for (const on of [false, true]) {
                ring(on);
                await frame();
                const cs = win.getComputedStyle(sel), k = "ring " + (on ? "on" : "off");
                assert.equal(cs.backgroundImage, "none", k + ": no ring on the switch");
                assert.notEqual(cs.backgroundColor, win.getComputedStyle(other).backgroundColor, k + ": Zotero's pressed fill ([selected])");
                assert.notEqual(cs.borderTopLeftRadius, "24px", k + ": Zotero's corners, not the pill");
                centred(k);
                boxes[k] = [sel, other].map(box).join(" | ") + " / icons " + [sel, other].map(b => icon(b) ? box(icon(b)) : "-").join(" | ");
            }
            assert.equal(boxes["ring on"], boxes["ring off"], "the buttons stay where they were");
            const sheet = doc.getElementById("wv-lt-style");
            assert.ok(sheet, "the switch's sheet");
            assert.notInclude(sheet.textContent, "--wv-ff-ring", "the switch's sheet names no ring");
        } finally {
            ring(!!ringWas);
            await collectionsTab();
        }
    });

    // Until 1.3.0-lefttabs.2 the Researchers button sat in the strip after the tabs; since then it is never there
    // (MJT 2026-12-05). With the tabs: row 1's empty END, after the switch (MJT 2026-12-06 "Empty end of row 1", a
    // trial place; since 2026-12-07 ~17:5x its one place wherever row 1 is: "Row 1 end, trial ends (Recommended)",
    // work/decisions.md DEC-21). Until then (1.3.0-lefttabs.5 to tablock.1) row 1 ended with the switch and the
    // button sat right before it; the redesign's row 1 put the tabs right after the toggle, so that place was gone.
    it("the Researchers button: never in the switch; with the tabs, at row 1's empty end after the switch, Zotero's 28-px button, yielding first at the narrowest pane; off the tabs, back right after the Bookmarks button; the tabs again, at row 1's end; its own pref off, no button and the switch stays", async () => {
        await collectionsTab();
        const all = () => Array.from(doc.querySelectorAll("#" + PP_ID));
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        try {
            await wvT.withPref("weavero.enablePeople", true, () => wvT.withPref("weavero.peopleToolbarButton", true, async () => {
                {
                    await settle(() => onScreen(ppIn()) && ppIn().parentNode === lbar(), "the tabs: the button drawn on row 1");
                    assert.lengthOf(all(), lib.wvViewEls(doc, "zotero-collections-toolbar").length, "one per library view");
                    assert.ok(toggle() && toggle().parentNode === lbar(), "fixture: the pane toggle at row 1's start");
                    let tabsWide = null;
                    for (const w of [300, minW]) {
                        cp.style.width = w + "px";
                        await frame();
                        const where = "pane at " + w + " px (" + Math.round(R(cp).width) + " drawn)";
                        const b = lbar().querySelector(":scope > #" + PP_ID), s = strip(), lb = lbar(), cs = win.getComputedStyle(lb);
                        const inEnd = R(lb).right - parseFloat(cs.paddingRight);
                        const tabsNow = Array.from(s.querySelectorAll(":scope > toolbarbutton")).map(t => Math.round(R(t).width * 2) / 2);
                        const at = where + ": switch " + R(s).left + "-" + R(s).right + " tabs " + tabsNow.join("/") + " researchers " + R(b).left + "-" + R(b).right + " row end " + inEnd;
                        assert.isNull(s.querySelector("#" + PP_ID), "never in the switch: " + at);
                        assert.strictEqual(b.parentNode, lb, "on row 1, the left pane's own bar: " + at);
                        assert.strictEqual(lb.lastElementChild, b, "row 1's last child: " + at);
                        assert.isNull(bar().querySelector(":scope > #" + PP_ID), "none on row 2 (Zotero's toolbar): " + at);
                        assert.isTrue(b.classList.contains("wv-pp-tb-apart"), "set apart from the switch: " + at);
                        assert.isAtMost(R(s).right, R(b).left + 0.5, "after the switch: " + at);
                        assert.isAtMost(R(b).right, inEnd + 0.5, "inside the row's end: " + at);
                        if (w === 300) {
                            tabsWide = tabsNow;
                            // Zotero's toolbar button box (design skill 3.1): 28 x 28, at the row's end, on the switch's line.
                            assert.isAtMost(Math.abs(R(b).width - 28), 0.5, "Zotero's 28-px button: " + at);
                            assert.isAtMost(Math.abs(R(b).height - 28), 0.5, "28 px high: " + at);
                            assert.isAtMost(Math.abs(R(b).right - inEnd), 1, "at the row's end (right-aligned): " + at);
                            assert.isAtMost(Math.abs(center(b) - center(s)), 1, "on the switch's line: " + at);
                            assert.isAbove(R(b).left - R(s).right, 0, "the row's empty stretch between the switch and it: " + at);
                        }
                        else {
                            // It yields first (design skill 3.2): no tab narrower than at 300 px while it still has room.
                            if (R(b).width > 0.5) assert.deepEqual(tabsNow, tabsWide, "the tabs keep their width while the button has room: " + at);
                        }
                        twoRows(at + ", the Collections tab", "collections");
                    }
                    cp.style.width = widthWas;
                    // Off the tabs: the v125 layout (the Feeds tab off: no strip at all). Until 2026-12-06 the
                    // layout "As in v1.3.0-beta.2", archived that day; v125 has the same Bookmarks button.
                    await wvT.withPref(LAYOUT, "v125", async () => {
                        await settle(() => !strip() && bmBtn() && ppIn() && ppIn().previousElementSibling === bmBtn(),
                            "the v125 layout: no switch, the Researchers button right after the Bookmarks button");
                        assert.notEqual(win.getComputedStyle(bmBtn()).display, "none", "the dropdown's button drawn again");
                        assert.isFalse(ppIn().classList.contains("wv-pp-tb-apart"), "not set apart without the switch");
                        assert.isNull(doc.querySelector(".wv-lt-strip"), "no switch in the document");
                        assert.isNull(doc.getElementById("wv-lt-style"), "no switch sheet");
                        assert.lengthOf(all(), lib.wvViewEls(doc, "zotero-collections-toolbar").length, "still one per library view");
                    });
                    await settle(() => strip() && ppIn() && ppIn().classList.contains("wv-pp-tb-apart") && ppIn().parentNode === lbar(), "the tabs again: the button at row 1's end");
                    await frame();
                    assert.isNull(strip().querySelector("#" + PP_ID), "not in the new switch");
                    assert.strictEqual(lbar().lastElementChild, ppIn(), "row 1's last child again");
                    assert.isAtMost(R(strip()).right, R(ppIn()).left + 0.5, "after the switch again");
                }
                // The button's own pref off: it leaves the window, the switch stays.
                await wvT.withPref("weavero.peopleToolbarButton", false, async () => {
                    await settle(() => all().length === 0, "the button's pref off: no Researchers button in the window while the switch is there: " + all().length);
                    assert.ok(strip(), "the switch there");
                    assert.deepEqual(Array.from(strip().querySelectorAll(":scope > toolbarbutton")).map(b => b.getAttribute("data-wv-lt-tab")),
                        ["collections", "bookmarks"], "the switch's buttons: the views only");
                });
            }));
        }
        finally {
            cp.style.width = widthWas;
            await collectionsTab();
        }
        assert.isNull(doc.querySelector(".wv-lt-strip #" + PP_ID), "never in the switch");
    });

    it("the tools follow the tab, on row 2: Zotero's New Collection, magnifier and the collections funnel in the Collections tab; \"+\", New Folder, Sort, then the bookmarks' magnifier and funnel in the Bookmarks tab; New Feed and Zotero's magnifier, no funnel, in the Feeds tab -- Zotero's own hidden, never moved", async () => {
        await collectionsTab();
        assert.isTrue(onScreen(newColl()) && onScreen(zMag()), "Zotero's New Collection and search toggle");
        assert.isTrue(onScreen(cfFunnel()), "the collections funnel");
        assert.isFalse(onScreen(bmtools()), "no bookmarks tools");
        assert.isFalse(onScreen(bmsearch()), "no bookmarks search");
        assert.isTrue(onScreen(treeBox()), "the tree");
        // Weavero's boxes in the DOM right after the switch, in the rows' order (the Feeds tab off: no New Feed).
        // Row 2 is Zotero's toolbar in its one row (the header redesign, 2026-12-06): the tools' box first, the
        // search box last (LT_CSS shows them in the Bookmarks tab only).
        assert.strictEqual(bar().firstElementChild, bmtools(), "the tools' box at the toolbar's start");
        assert.strictEqual(bar().lastElementChild, bmsearch(), "the search box at its end");
        tab("bookmarks").doCommand();
        await settle(() => mode() === "only" && onScreen(bmMag()), "a click on Bookmarks: the Bookmarks tab and its tools");
        assert.isTrue(tab("bookmarks").hasAttribute("selected") && !tab("collections").hasAttribute("selected"), "its tab pressed");
        assert.isFalse(onScreen(treeBox()), "the tree put away");
        assert.ok(newColl(), "fixture: Zotero's New Collection");
        assert.ok(zMag(), "fixture: Zotero's search toggle");
        const zotero = [[newColl(), "New Collection"], [zMag(), "Zotero's search toggle"], [bar().querySelector(":scope > spacer"), "Zotero's spacer"],
            [cfFunnel(), "the collections funnel"]];
        for (const [el, what] of zotero) {
            if (!el) continue;
            assert.isFalse(onScreen(el), what + " put away");
            assert.isTrue(bar().contains(el), what + " still in its toolbar (hidden, never moved)");
        }
        const tools = Array.from(bmtools().querySelectorAll(".wv-bm-actions > .wv-bm-iconbtn")).filter(onScreen);
        assert.equal(tools.length, 3, "three tools: \"+\", New Folder, Sort");
        assert.deepEqual(tools.slice(0, 2).map(b => b.getAttribute("title")),
            [lib.wvStr("weavero-bm-add-bookmarks-tip"), lib.wvStr("weavero-bm-new-folder-tip")], "\"+\" first, New Folder second");
        assert.isTrue(tools[2].classList.contains("wv-bm-lib-sortbtn"), "Sort last");
        const search = Array.from(bmsearch().querySelectorAll(".wv-bm-iconbtn")).filter(onScreen);
        assert.lengthOf(search, 2, "the search: the magnifier, the funnel");
        assert.strictEqual(search[0], bmMag(), "the magnifier first");
        assert.equal(bmMag().getAttribute("title"), lib.wvStr("weavero-bm-search-tip"));
        assert.strictEqual(search[1], bmFunnel(), "the funnel right of it (MJT 2026-12-05: Weavero's order)");
        assert.lengthOf(colPane().querySelectorAll(".wv-bm-funnelbtn"), 1, "one funnel in the column");
        assert.isFalse(bmFunnel().classList.contains("wv-bm-lib-filter-active"), "nothing filtered: the funnel shown, not lit");
        assert.isNull(row2().querySelector(".wv-bm-search-input"), "the search closed: no field");
        tab("collections").doCommand();
        await settle(() => mode() === "coll" && onScreen(newColl()) && !onScreen(bmtools()) && !onScreen(bmsearch()) && onScreen(treeBox()),
            "a click on Collections: Zotero's tools and the tree back");
        // The Feeds tab (TRIAL, feeds-tab.ts): New Feed in New Collection's place, Zotero's magnifier (it filters
        // the feed names), no funnel.
        await wvT.withPref(FEEDS, true, async () => {
            try {
                await settle(() => tab("feeds"), "fixture: the [Feeds] button");
                tab("feeds").doCommand();
                if (typeof wv._wvFtSync === "function") await wv._wvFtSync(win);
                await settle(() => mode() === "feeds" && onScreen(newFeed()), "a click on Feeds: the Feeds tab, its New Feed");
                assert.isTrue(tab("feeds").hasAttribute("selected") && !tab("collections").hasAttribute("selected"), "its tab pressed");
                assert.isTrue(onScreen(zMag()), "Zotero's magnifier");
                for (const [el, what] of [[newColl(), "New Collection"], [cfFunnel(), "the collections funnel"]]) {
                    assert.isFalse(onScreen(el), what + " put away");
                    assert.isTrue(bar().contains(el), what + " still in its toolbar (hidden, never moved)");
                }
                assert.isFalse(onScreen(bmtools()) || onScreen(bmsearch()), "no bookmarks tools");
                assert.isAtMost(R(newFeed()).right, R(zMag()).left + 0.5, "New Feed before the magnifier");
                assert.isAtLeast(R(newFeed()).top, R(strip()).bottom - 0.5, "on row 2");
            }
            finally { await collectionsTab(); }
        });
        await settle(() => !strip().querySelector(".wv-lt-tab-feeds"), "the Feeds tab off again");
    });

    it("the magnifier never moves: the bookmarks' at row 2's end where Zotero's is, closed, open, lit and cleared, the funnel right of it; Zotero's where it was back in the Collections tab; each row one line inside the toolbar; the open field under row 2 -- at 300 px and at the narrowest pane", async function () {
        // macOS only: skipped in 1.3.0, entry M9 of the maintainer's macOS list for 1.3.1 (the bookmarks' magnifier
        // 4 px off Zotero's on macOS: Weavero's 28-px tool buttons beside Zotero's 25-px ones). Every other system runs it.
        if (Zotero.isMac) this.skip();   // platform: macOS, M9 (allowlisted, test/000-helpers.spec.js)
        const cp = colPane(), widthWas = cp.style.width, minW = parseFloat(win.getComputedStyle(cp).minWidth);
        try {
            for (const w of [300, minW]) {
                toolsReset();
                await collectionsTab();
                cp.style.width = w + "px";
                await frame();
                // The width the pane took (the window may hold it narrower than asked).
                const where = "pane at " + w + " px (" + Math.round(R(cp).width) + " drawn)";
                const z = R(zMag()), tb = bar(), end = R(tb).right - parseFloat(win.getComputedStyle(tb).paddingRight);
                assert.ok(onScreen(cfFunnel()), where + ": fixture: the collections funnel on row 2");
                assert.isAtMost(Math.abs(R(cfFunnel()).right - end), 1, where + ": the collections funnel ends row 2: " + dump(row2Items("collections")));
                assert.isAtMost(Math.abs(R(cfFunnel()).left - z.right), 1, where + ": right against Zotero's magnifier: " + dump(row2Items("collections")));
                twoRows(where + ", the Collections tab", "collections");
                tab("bookmarks").doCommand();
                await settle(() => mode() === "only" && onScreen(bmMag()), where + ": the Bookmarks tab");
                await frame();
                const same = (what) => {
                    const m = R(bmMag()), f = R(bmFunnel());
                    assert.isAtMost(Math.abs(m.left - z.left), 1, where + ", " + what + ": the bookmarks' magnifier where Zotero's is (" + m.left + " / " + z.left + "): " + rowDump());
                    assert.isAtMost(Math.abs(m.top - z.top), 1, where + ", " + what + ": on the same line");
                    const at = where + ", " + what + ": magnifier " + m.left + "-" + m.right + "/" + m.top + " funnel " + f.left + "-" + f.right + "/" + f.top + " row end " + end + " | " + rowDump();
                    assert.strictEqual(bmMag().nextElementSibling, bmFunnel(), "the funnel right after the magnifier: " + at);
                    assert.isTrue(onScreen(bmFunnel()), "the funnel shown: " + at);
                    assert.isAtMost(Math.abs(f.left - m.right), 1, "right against the magnifier: " + at);
                    assert.isAtMost(Math.abs(f.right - end), 1, "the funnel ends row 2: " + at);
                    assert.isAtMost(Math.abs(f.top - m.top), 1, "on the magnifier's line: " + at);
                    assert.equal(Math.round(f.width), 28, "the funnel's 28-px box: " + at);
                };
                same("closed");
                twoRows(where + ", the Bookmarks tab, closed", "bookmarks");
                // Open: the field in the pane, under row 2 (the funnel stays on row 2, the row holds the field only).
                click(bmMag());
                await settle(() => row2().querySelector(".wv-bm-search-input"), where + ": the search row open");
                await frame();
                same("open");
                const row = row2().querySelector(".wv-bm-search"), input = row.querySelector(".wv-bm-search-input");
                assert.isNull(row.querySelector(".wv-bm-funnelbtn"), where + ": no funnel in the search row");
                assert.isTrue(bmsearch().contains(bmFunnel()), where + ": the funnel on row 2");
                const pr = R(colPane()), f = R(input), cs = win.getComputedStyle(row);
                const start = R(row).left + parseFloat(cs.paddingLeft), rend = R(row).right - parseFloat(cs.paddingRight);
                const at = where + ": field " + f.left + "-" + f.right + "/" + f.top + " row " + start + "-" + rend + " pane " + pr.left + "-" + pr.right + " row 2 bottom " + R(bmMag()).bottom;
                assert.isAtMost(Math.abs(start - pr.left - 8), 1, "8 px from the pane's start: " + at);
                assert.isAtMost(Math.abs(pr.right - rend - 8), 1, "8 px from its end: " + at);
                assert.isAtMost(Math.abs(f.left - start), 1, "the field starts the row: " + at);
                assert.isAtMost(Math.abs(f.right - rend), 1, "the field ends it: " + at);
                assert.isAtMost(Math.abs(f.width - (rend - start)), 1.5, "the field takes the whole row: " + at);
                assert.isAtLeast(f.top, R(bar()).bottom - 0.5, "under the toolbar: " + at);
                assert.isAtLeast(f.top, R(bmMag()).bottom - 0.5, "under row 2: " + at);
                twoRows(where + ", the Bookmarks tab, open", "bookmarks");
                // Lit and closed: the funnel stays right of the magnifier, lit.
                wv._bmChipBagOf(wv._wvBmpFs(win)).tags.add("wvlt-no-such-tag");
                wv._wvBmpRender(win);
                click(bmMag());
                await settle(() => !row2().querySelector(".wv-bm-search-input") && onScreen(bmFunnel()) && bmFunnel().classList.contains("wv-bm-lib-filter-active"),
                    where + ": lit and closed, the funnel on row 2");
                await frame();
                same("lit and closed");
                assert.isTrue(bmFunnel().classList.contains("wv-bm-lib-filter-active"), where + ": lit");
                assert.isTrue(bmsearch().contains(bmFunnel()), where + ": the lit funnel on row 2");
                twoRows(where + ", the Bookmarks tab, lit and closed", "bookmarks");
                toolsReset();
                await frame();
                same("cleared");
                assert.isFalse(bmFunnel().classList.contains("wv-bm-lib-filter-active"), where + ": cleared: not lit");
                // Back to the Collections tab: Zotero's magnifier where it was.
                tab("collections").doCommand();
                await settle(() => mode() === "coll" && onScreen(zMag()), where + ": the Collections tab again");
                await frame();
                assert.isAtMost(Math.abs(R(zMag()).left - z.left), 1, where + ": Zotero's magnifier where it was: " + rowDump());
                assert.isAtMost(Math.abs(R(zMag()).top - z.top), 1, where + ": and on its line");
            }
        }
        finally {
            cp.style.width = widthWas;
            toolsReset();
            wv._wvBmpRestore(win, null);
        }
    });

    it("per window: each main window its own tab, saved with the window and its session; a state from before the tabs reads its Bookmarks only as the Bookmarks tab", async function () {
        this.timeout(120000);
        await collectionsTab();
        const w2 = await wvT.openMainWindow(30000);
        assert.ok(w2, "a second window");
        await wvT.front(win);
        try {
            const cp2 = () => lib.wvViewEl(w2.document, "zotero-collections-pane");
            const strip2 = () => { const c = cp2(); return c ? c.querySelector(".wv-lt-strip") : null; };
            const ok = await wvT.waitFor(() => w2.document.readyState === "complete" && w2.ZoteroPane && w2.ZoteroPane.itemsView
                && w2.ZoteroPane.collectionsView && strip2(), 30000, 150);
            assert.ok(ok, "its strip");
            assert.equal(cp2().getAttribute("data-wv-bmp-mode"), "coll", "a new window: the Collections tab");
            strip2().querySelector(".wv-lt-tab-bookmarks").doCommand();
            await settle(() => cp2().getAttribute("data-wv-bmp-mode") === "only", "the second window: the Bookmarks tab");
            assert.isTrue(strip2().querySelector(".wv-lt-tab-bookmarks").hasAttribute("selected"), "its Bookmarks tab pressed");
            assert.equal(mode(), "coll", "the first keeps its Collections tab");
            assert.isTrue(tab("collections").hasAttribute("selected"), "and its pressed tab");
            assert.equal(wv._wvLtWinTab(win), "collections", "the first window's own tab");
            assert.equal(wv._wvLtWinTab(w2), "bookmarks", "the second's");
            assert.isUndefined(wv._wvBmpCapture(win), "the first window's state: the defaults");
            const TABS_BM = { by: { tabs: { tab: "bookmarks" } } };
            assert.deepEqual(wv._wvBmpCapture(w2), TABS_BM, "the second's");
            assert.deepEqual(wv._wvWinStateCapture(w2).bmPane, TABS_BM, "in its saved window state (what a restart restores)");
            assert.deepEqual(wv._wvTabSessionCaptureMainState(w2).bmPane, TABS_BM, "and in its session record");
            // A state saved by a build before the tabs.
            await wv._wvTabSessionApplyMainState(win, { bmPane: { only: true, folded: true, h: 140 } });
            await settle(() => mode() === "only", "an older Bookmarks only: the Bookmarks tab");
            assert.deepEqual(wv._wvBmpCapture(win), TABS_BM, "kept in the new shape (the archived layout's fold and height dropped)");
            await wv._wvTabSessionApplyMainState(win, {});
            await settle(() => mode() === "coll", "a session without one: the Collections tab");
            assert.equal(cp2().getAttribute("data-wv-bmp-mode"), "only", "the second window untouched throughout");
        }
        finally {
            try { w2.close(); } catch (e) {}
            await wvT.waitFor(() => !Zotero.getMainWindows().includes(w2) || null, 10000, 100);
            try { win.focus(); } catch (e) {}
            await wvT.settleSecondaryWindows();
            wv._wvBmpRestore(win, null);
        }
    });

    // Row 2 since 1.3.0-lefttabs.5: the active tab's first tool is its row-2 start ("+" in the Bookmarks tab); the
    // Collections tab's Tab and the Feeds tab's first tool, New Feed, are checked too.
    it("keyboard: the strip is one group -- the arrows along it and on to the active tab's first tool and back, Home / End, Enter or Space selects a tab, Tab opens the active tab's search", async () => {
        await collectionsTab();
        toolsReset();
        // Zotero's own keys for "next" and "previous" (right-to-left aware; zotero.js).
        const Z = /** @type {any} */ (Zotero);
        const NEXT = Z.arrowNextKey, PREV = Z.arrowPreviousKey;
        const btns = () => Array.from(strip().querySelectorAll(":scope > toolbarbutton"));
        const last = () => btns()[btns().length - 1];
        assert.deepEqual(btns().map(b => b.getAttribute("data-wv-lt-tab")), ["collections", "bookmarks"], "fixture: the switch's buttons, the Feeds tab off");
        tab("collections").focus();
        assert.strictEqual(doc.activeElement, tab("collections"), "fixture: the focus on the Collections tab");
        assert.isTrue(key(tab("collections"), NEXT).defaultPrevented, "the arrow taken");
        assert.strictEqual(doc.activeElement, tab("bookmarks"), "next: Bookmarks");
        key(doc.activeElement, PREV);
        assert.strictEqual(doc.activeElement, tab("collections"), "previous: Collections");
        key(doc.activeElement, "End");
        assert.strictEqual(doc.activeElement, last(), "End: the strip's last button");
        assert.strictEqual(last(), tab("bookmarks"), "which is the Bookmarks tab (no Researchers button in the switch)");
        key(doc.activeElement, "Home");
        assert.strictEqual(doc.activeElement, btns()[0], "Home: the first");
        last().focus();
        assert.isTrue(key(last(), NEXT).defaultPrevented, "the next arrow taken on the last button");
        assert.strictEqual(doc.activeElement, newColl(), "on from the last: the Collections tab's first tool, New Collection");
        assert.isTrue(key(newColl(), PREV).defaultPrevented, "the previous arrow taken there");
        assert.strictEqual(doc.activeElement, tab("collections"), "and back: the active tab");
        // Tab, as from New Collection: the Collections tab's search, Zotero's, opened as its magnifier opens it.
        try {
            assert.isTrue(key(tab("collections"), "Tab").defaultPrevented, "Tab taken");
            await settle(() => zField() && zField().classList.contains("visible"), "Tab: Zotero's collections search open");
            assert.equal(mode(), "coll", "on the Collections tab still");
            // Zotero enables and focuses the field 250 ms after the reveal (libraryView.js initCollectionTreeSearch):
            // that step done before the field is closed again.
            await wvT.waitFor(() => !zField().hasAttribute("disabled") || null, 2000, 50);
        }
        finally {
            try { if (zField() && zField().classList.contains("visible")) zMag().click(); } catch (e) {}
            await wvT.waitFor(() => !(zField() && zField().classList.contains("visible")) || null, 3000, 50);
        }
        // Enter selects; the Bookmarks tab's first tool on row 2: "+".
        tab("bookmarks").focus();
        assert.isTrue(key(tab("bookmarks"), "Enter").defaultPrevented, "Enter taken");
        await settle(() => mode() === "only" && onScreen(bmMag()), "Enter: the Bookmarks tab");
        last().focus();
        key(last(), NEXT);
        const first = bmtools().querySelector("button");
        assert.equal(first.getAttribute("title"), lib.wvStr("weavero-bm-add-bookmarks-tip"), "fixture: \"+\" first on row 2");
        assert.strictEqual(doc.activeElement, first, "on from the last: the Bookmarks tab's first tool");
        assert.isTrue(key(first, PREV).defaultPrevented, "the previous arrow taken there");
        assert.strictEqual(doc.activeElement, tab("bookmarks"), "and back: the active tab");
        // Tab, as from New Collection: the bookmarks search, its field under row 2.
        key(tab("bookmarks"), "Tab");
        await settle(() => { const f = row2().querySelector(".wv-bm-search-input"); return f && doc.activeElement === f; }, "Tab: the bookmarks search open, its field focused");
        assert.isAtLeast(R(row2().querySelector(".wv-bm-search-input")).top, R(bmMag()).bottom - 0.5, "its field under row 2");
        toolsReset();
        // Space selects too.
        tab("collections").focus();
        assert.isTrue(key(tab("collections"), " ").defaultPrevented, "Space taken");
        await settle(() => mode() === "coll", "Space: the Collections tab");
        // The Feeds tab (TRIAL): the switch's last button, its first tool New Feed.
        await wvT.withPref(FEEDS, true, async () => {
            try {
                await settle(() => tab("feeds"), "fixture: the [Feeds] button");
                assert.deepEqual(btns().map(b => b.getAttribute("data-wv-lt-tab")), ["collections", "bookmarks", "feeds"], "three tabs");
                tab("collections").focus();
                key(tab("collections"), "End");
                assert.strictEqual(doc.activeElement, tab("feeds"), "End: the Feeds tab");
                assert.isTrue(key(tab("feeds"), "Enter").defaultPrevented, "Enter taken");
                await settle(() => mode() === "feeds", "Enter: the Feeds tab");
                assert.ok(newFeed(), "fixture: New Feed");
                assert.strictEqual(wv._wvLtFirstTool(colPane()), newFeed(), "the Feeds tab's first tool: New Feed");
                tab("feeds").focus();
                assert.isTrue(key(tab("feeds"), NEXT).defaultPrevented, "the next arrow from the last button taken, on to New Feed");
            }
            finally { await collectionsTab(); }
        });
        await settle(() => !strip().querySelector(".wv-lt-tab-feeds"), "the Feeds tab off again");
    });

    it("Ctrl/Cmd+F in the Bookmarks tab opens the bookmarks search, not Zotero's collections search", async () => {
        await bookmarksTab();
        toolsReset();
        const h = doc._wvCollSearchKeyHandler;
        assert.isFunction(h, "fixture: the collections Ctrl+F handler, exposed for the guard (pane.ts)");
        const zField = lib.wvViewEl(doc, "zotero-collections-search");
        tab("bookmarks").focus();
        assert.isTrue(colPane().contains(doc.activeElement), "fixture: the focus in the collections pane");
        const ev = { key: "f", ctrlKey: !Zotero.isMac, metaKey: !!Zotero.isMac, shiftKey: false, altKey: false, prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {} };
        try {
            h(ev);
            await settle(() => { const f = row2().querySelector(".wv-bm-search-input"); return f && doc.activeElement === f; }, "the bookmarks search open, its field focused");
            assert.equal(ev.prevented, 1, "Zotero's find pre-empted");
            assert.isFalse(!!zField && zField.classList.contains("visible"), "Zotero's collections search stays closed");
            assert.isAtLeast(R(row2().querySelector(".wv-bm-search-input")).top, R(bar()).bottom - 0.5, "the field under the toolbar's rows");
        }
        finally { toolsReset(); await collectionsTab(); }
    });

    it("a drop of Zotero objects on the Bookmarks tab bookmarks them, as on the dropdown's button; other drags are refused", async () => {
        await collectionsTab();
        const own = Object.prototype.hasOwnProperty.call(wv, "_bmDropAdd");
        const orig = wv._bmDropAdd;
        const calls = [];
        wv._bmDropAdd = (...a) => { calls.push(a); };
        const drag = (type, types) => {
            const dt = new win.DataTransfer();
            for (const [t, v] of Object.entries(types)) dt.setData(t, v);
            const e = new win.DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt });
            tab("bookmarks").dispatchEvent(e);
            return e;
        };
        try {
            const over = drag("dragover", { "zotero/collection": "12345" });
            assert.isTrue(over.defaultPrevented, "a collection over the tab: taken");
            assert.isTrue(tab("bookmarks").classList.contains("wv-lt-drop"), "the tab marked");
            drag("drop", { "zotero/collection": "12345" });
            assert.isFalse(tab("bookmarks").classList.contains("wv-lt-drop"), "the mark goes");
            assert.deepEqual(calls, [["", "12345", "", ""]], "bookmarked through the dropdown's own drop");
            const text = drag("dragover", { "text/plain": "hello" });
            assert.isFalse(text.defaultPrevented, "a text: refused");
            drag("drop", { "text/plain": "hello" });
            assert.lengthOf(calls, 1, "nothing bookmarked");
            assert.equal(mode(), "coll", "a drop switches no tab");
        }
        finally {
            if (own) wv._bmDropAdd = orig; else delete wv._bmDropAdd;
        }
    });

    it("off and on: no strip, tool boxes, line break, sheet or keyboard listener left, Zotero's own elements as Zotero made them; on again all of it back; another instance's strip is built again", async () => {
        await collectionsTab();
        const tb = bar().parentNode;
        const keys = () => lib.wvListenKeys(tb).map(k => k.key);
        assert.include(keys(), "ltKbd", "fixture: the keyboard listener on the toolbar (wvListen)");
        // Zotero's own elements with the tabs: drawn on row 2 by CSS order only (LT_CSS), never moved.
        const zotWith = zoteroOwn();
        assert.include(zotWith.join(" "), "zotero-tb-collection-add", "fixture: Zotero's New Collection among them");
        assert.equal(win.getComputedStyle(newColl()).order, "4", "New Collection on row 2 by CSS order");
        // 6 since 1.3.0-tablock.3: the open field takes 5, right before it, and the funnel 7 (LT_CSS; MJT on
        // tablock.2, the open search on row 2's one line).
        assert.equal(win.getComputedStyle(zMag()).order, "6", "Zotero's magnifier on row 2 by CSS order");
        wv._wvLtRemove(win);
        try {
            assert.isNull(strip(), "no strip");
            assert.isNull(bmtools(), "no tools box");
            assert.isNull(bmsearch(), "no search box");
            assert.isNull(lbar(), "no row-1 bar");
            assert.lengthOf(doc.querySelectorAll(".wv-lt-bar, .wv-lt-strip, .wv-lt-bmtools, .wv-lt-bmsearch, .wv-ft-newfeed, [id^='wv-lt-']"), 0, "nothing of it in the document");
            assert.isNull(doc.getElementById("wv-lt-style"), "no sheet");
            assert.notInclude(keys(), "ltKbd", "no keyboard listener");
            assert.deepEqual(zoteroOwn(), zotWith, "Zotero's own elements: the same, in the same order, with and without the tabs");
            assert.equal(win.getComputedStyle(newColl()).order, "0", "New Collection's order Zotero's again: the sheet placed it, nothing else");
            assert.isNull(doc.querySelector(".wv-lt-strip #" + PP_ID), "no Researchers button left in a strip");
        }
        finally { wv._wvBmpApplyWin(win); }
        await settle(() => strip() && bmtools() && bmsearch() && lbar(), "on again: built");
        assert.include(keys(), "ltKbd", "its keyboard listener again");
        assert.ok(doc.getElementById("wv-lt-style"), "its sheet again");
        assert.deepEqual(zoteroOwn(), zotWith, "Zotero's own elements untouched by the rebuild");
        const t = toggle();
        if (t && t.parentNode === lbar()) assert.strictEqual(lbar().firstElementChild, t, "the pane toggle starts row 1 again");
        assert.strictEqual(switchEnd(lbar()), strip(), "the strip ends row 1 again (the Researchers button aside)");
        assert.isNull(strip().querySelector("#" + PP_ID), "no Researchers button in the strip");
        // Another instance's strip (its data-wv-tag): built again.
        const old = strip();
        old.setAttribute("data-wv-tag", "another-instance");
        wv._wvBmpApplyWin(win);
        assert.notStrictEqual(strip(), old, "replaced");
        assert.isFalse(old.isConnected, "the old one gone");
        assert.lengthOf(colPane().querySelectorAll(".wv-lt-strip"), 1, "one strip");
        assert.lengthOf(colPane().querySelectorAll(":scope > .wv-lt-bar"), 1, "one bar");
        assert.isNull(strip().querySelector("#" + PP_ID), "no Researchers button in the new strip");
    });

    it("every library tab's collections toolbar has its own switch, each library view on its own tab; the window's saved state is its own view's (Zotero 11's library tabs; Zotero 10's one pane)", async function () {
        const T = win.Zotero_Tabs;
        if (!wvT.nativeWindows() || typeof win.ZoteroPane.newLibraryTab !== "function") {
            assert.lengthOf(doc.querySelectorAll(".wv-lt-strip"), 1, "Zotero 10: the one collections pane's");
            return;
        }
        await collectionsTab();
        const first = T.selectedID;
        assert.equal(win.ZoteroPane.libraryView.tabID, "zotero-pane", "fixture: the window's own view is the legacy library tab");
        const cp1 = colPane(), s1 = strip();
        const had = new Set(T._tabs.map(t => t.id));
        await win.ZoteroPane.newLibraryTab();
        const t2 = await wvT.waitFor(() => T._tabs.find(t => !had.has(t.id) && String(t.type).startsWith("library")) || null, 10000);
        assert.ok(t2, "a second library tab");
        let cp2 = null;
        try {
            T.select(t2.id);
            const view = await wvT.waitFor(() => { const v = win.ZoteroPane.getLibraryView(t2.id); return v && v.loaded && v.collectionsView ? v : null; }, 15000);
            assert.ok(view, "its view");
            cp2 = view.getElement("zotero-collections-pane");
            const s2 = await wvT.waitFor(() => cp2.querySelector(".wv-lt-strip"), 10000, 100);
            assert.ok(s2, "a strip in its own toolbar");
            assert.notEqual(s2.id, "wv-lt-strip", "its own id (the view's suffix): " + s2.id);
            assert.lengthOf(doc.querySelectorAll(".wv-lt-strip"), 2, "one per library tab");
            assert.equal(cp2.getAttribute("data-wv-bmp-mode"), "coll", "a new library tab: the Collections tab");
            s2.querySelector(".wv-lt-tab-bookmarks").doCommand();
            await settle(() => cp2.getAttribute("data-wv-bmp-mode") === "only", "its Bookmarks tab");
            await frame();
            assert.equal(cp1.getAttribute("data-wv-bmp-mode"), "coll", "the first library tab's view keeps its Collections tab");
            assert.isTrue(s1.querySelector(".wv-lt-tab-collections").hasAttribute("selected"), "and its pressed tab");
            assert.isTrue(s2.querySelector(".wv-lt-tab-bookmarks").hasAttribute("selected"), "the second's Bookmarks tab pressed");
            assert.equal(wv._wvLtTabOf(win, cp2), "bookmarks", "the second view's tab");
            assert.equal(wv._wvLtTabOf(win, cp1), "collections", "the first view's");
            assert.equal(wv._wvLtWinTab(win), "collections", "the window's saved tab: its own view's");
            assert.isUndefined(wv._wvBmpCapture(win), "the window's saved state: the defaults");
            assert.deepEqual(JSON.parse(win._wvBmpViews || "{}"), { [t2.id]: "bookmarks" }, "the second view's choice, for the session");
            // The first view's own switch acts on it alone, and is the window's saved state.
            s1.querySelector(".wv-lt-tab-bookmarks").doCommand();
            await settle(() => cp1.getAttribute("data-wv-bmp-mode") === "only", "the first view's switch: its Bookmarks tab");
            assert.equal(cp2.getAttribute("data-wv-bmp-mode"), "only", "the second as it was");
            assert.deepEqual(wv._wvBmpCapture(win), { by: { tabs: { tab: "bookmarks" } } }, "the window's saved state: its own view's choice");
            s2.querySelector(".wv-lt-tab-collections").doCommand();
            await settle(() => cp2.getAttribute("data-wv-bmp-mode") === "coll", "the second view's switch: its Collections tab");
            assert.equal(cp1.getAttribute("data-wv-bmp-mode"), "only", "the first as it was");
            assert.isUndefined(win._wvBmpViews, "the second view back at the default: no entry left");
        }
        finally {
            try { if (cp2) wv._wvBmpSetTab(win, "collections", cp2); } catch (e) {}
            try { T.select(first); } catch (e) {}
            try { T.close(t2.id); } catch (e) {}
            // Zotero unregisters the closed tab's view at once and drops its deck child on a timeout
            // (tabs.js close): wait for both, so no view of this test is left for a later spec.
            await wvT.waitFor(() => !win.ZoteroPane.getLibraryView(t2.id) && !doc.getElementById(t2.id), 8000);
            wv._wvBmpRestore(win, null);
        }
        assert.isNotOk(T._tabs.some(t => t.id === t2.id), "the second library tab closed");
        assert.isNotOk(win.ZoteroPane.getLibraryView(t2.id), "its view unregistered");
        assert.isNotOk(doc.getElementById(t2.id), "its view out of the document");
    });
});
