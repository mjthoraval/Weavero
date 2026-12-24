/* global describe, it, before, after, assert, Zotero, wvT, Services */

// The Researchers tab's left pane, resizable (MJT 2026-12-20 22:02, "I need to be able to resize the left pane"), as
// Zotero's collections pane -- measured on Zotero 10 and 11 the same evening (zoteroPane.xhtml
// #zotero-collections-splitter, scss/components/_splitter.scss, zoteroPane.js updateLayoutConstraints):
//   - the same splitter: a transparent band of Zotero's --draggable-size whose 1-px start border is the line between
//     the panes, Gecko's splitter cursor, 1 px of room;
//   - a drag moves the pane's end between its minimum (Zotero's 200 px until ipcolor140 cut 2; since then what its
//     entries need, at most 200 px) and what leaves the centre Zotero's 370-px items
//     minimum beside the details pane; under the minimum it stops there with Weavero's "Resizing a side pane stops
//     at its minimum width" on (the default, as the library's splitter), or snaps the pane shut with it off, as
//     Zotero's collapse="before" -- the toggle then opens it at its width;
//   - one pane, one width: the table and a researcher's page; each window keeps its own while its tab is open;
//     weavero.people.sideW is the next tab's or window's.
// The drags are synthetic pointer events on the splitter (its own listeners; a synthetic pointer cannot be captured,
// the splitter catches that): they prove the arithmetic and the keeping, not the pointer itself.
// Written before the code: every test failed on 1.4.0-sort140.4 (no splitter, the pane 250 px fixed).

describe("Weavero — Researchers: the left pane's splitter, as Zotero's collections pane's", function () {
    this.timeout(120000);
    let wv, win, rec, size, noc;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const W = (el) => el.getBoundingClientRect().width;
    const f1 = (n) => Number(n).toFixed(1);
    const pref = () => { try { return Zotero.Prefs.get("weavero.people.sideW"); } catch (e) { return undefined; } };
    const side = () => q(":scope > .wv-pp-side");
    const sp = () => q(":scope > .wv-pp-sidesplit");
    const resize = async (w, h) => {
        win.resizeTo(w, h);
        await wvT.waitFor(() => (Math.abs(win.outerWidth - w) < 30 || win.outerWidth > w ? true : null), 4000, 50);
        await wvT.sleep(150);   // fixed-wait: the tab lays out after the window's resize.
    };
    const table = async () => {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-table") && side() ? true : null), 8000, 50), "the table");
    };
    /** A drag of the splitter from its band's centre by `dx` px, as synthetic pointer events on it. */
    const drag = async (dx) => {
        const h = sp();
        const r = h.getBoundingClientRect();
        const x0 = r.left + r.width / 2, y = r.top + 40;
        const ev = (type, cx, buttons) => h.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, button: 0, buttons, clientX: cx, clientY: y, isPrimary: true }));
        ev("pointerdown", x0, 1);
        ev("pointermove", x0 + dx / 2, 1);
        ev("pointermove", x0 + dx, 1);
        ev("pointerup", x0 + dx, 0);
        await wvT.sleep(50);   // fixed-wait: the tab lays out the new width.
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleTabRender", "_wvPeopleRootOf", "_wvPeopleViewOf", "_wvPeopleSideSplitPlace", "_wvPeopleSideW", "_wvPeopleSideKeep", "_wvPeopleSideToggle", "_wvPeoplePaneState", "_wvPeopleSideMin"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        try { noc = Zotero.Prefs.get("weavero.paneDragNoCollapse"); } catch (e) {}
        for (const k of ["people.sideW", "people.pane"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        Zotero.Prefs.set("weavero.paneDragNoCollapse", true);
        rec = await wv._wvPeopleCreate("Splitter", "Selma");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        await resize(1600, 1000);
        wv._wvPeopleTabOpen(win, {});
        await table();
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        for (const k of ["people.sideW", "people.pane"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { if (typeof noc === "boolean") Zotero.Prefs.set("weavero.paneDragNoCollapse", noc); else Services.prefs.clearUserPref("extensions.zotero.weavero.paneDragNoCollapse"); } catch (e) {}
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the splitter is Zotero's collections splitter: its band, line, cursor and 1 px of room; the pane 250 px by default", async function () {
        const h = sp(), s = side(), main = q(":scope > .wv-pp-main");
        assert.isOk(h && s && main, "the pane, the splitter, the centre");
        assert.strictEqual(s.nextElementSibling, h, "the splitter right after the pane");
        assert.strictEqual(h.nextElementSibling, main, "the centre right after the splitter");
        assert.strictEqual(h.getAttribute("role"), "separator");
        assert.isAtMost(Math.abs(W(s) - 250), 0.5, "250 px by default (" + f1(W(s)) + ")");
        const z = win.document.getElementById("zotero-collections-splitter");
        assert.isOk(z, "fixture: Zotero's collections splitter");
        const cs = win.getComputedStyle(h), zs = win.getComputedStyle(z);
        const band = parseFloat(zs.getPropertyValue("--draggable-size"));
        assert.isAtMost(Math.abs(W(h) - 1 - band), 0.5, "the band Zotero's --draggable-size, " + band + " px, and its 1-px line (" + f1(W(h)) + ")");
        assert.strictEqual(cs.borderInlineStartWidth, "1px", "the line");
        assert.strictEqual(cs.borderInlineStartColor, zs.borderLeftColor, "the line in the colour of Zotero's");
        assert.strictEqual(cs.backgroundColor, "rgba(0, 0, 0, 0)", "transparent, as Zotero's");
        assert.strictEqual(cs.cursor, "ew-resize", "Gecko's splitter cursor, Zotero's (" + zs.cursor + ")");
        const room = main.getBoundingClientRect().left - s.getBoundingClientRect().right;
        assert.isAtMost(Math.abs(room - 1), 0.5, "1 px between the pane and the centre (" + f1(room) + ")");
        assert.isAtMost(Math.abs(h.getBoundingClientRect().left - (s.getBoundingClientRect().right - 1)), 0.5, "the line over the pane's last pixel");
    });

    // The minimum: what the pane's entries need, at most Zotero's 200 px (ipcolor140 cut 2, MJT 2026-12-22 08:07: "The
    // min width is still too wide"; people-table.ts _wvPeopleSideMin, test/people-page-fold.spec.js measures it).
    it("a drag moves the pane's end, between its minimum (what its entries need, at most Zotero's 200 px) and the centre's 370 px; kept per window and in weavero.people.sideW", async function () {
        await drag(100);
        assert.isAtMost(Math.abs(W(side()) - 350), 0.5, "+100 px: 350 (" + f1(W(side())) + ")");
        assert.strictEqual(Number(pref()), 350, "kept: weavero.people.sideW");
        assert.strictEqual(wv._wvPeopleViewOf(win).sideW, 350, "kept: the window's");
        await drag(-400);
        const min = wv._wvPeopleSideMin(win);
        assert.isAtMost(min, 200, "the minimum at most Zotero's 200 px (" + min + ")");
        assert.isAtMost(Math.abs(W(side()) - min), 0.5, "stops at the minimum, " + min + " (" + f1(W(side())) + ")");
        assert.isNotOk(root().hasAttribute("data-wv-pp-side-collapsed"), "not collapsed: the setting stops it");
        assert.isAtMost(Math.abs(Number(pref()) - min), 1, "kept: the minimum (" + pref() + ")");
        await drag(3000);
        const main = q(":scope > .wv-pp-main");
        assert.isAtMost(Math.abs(W(main) - 370), 1, "as wide as leaves the centre 370 px (" + f1(W(main)) + ", the pane " + f1(W(side())) + ")");
        assert.isOk(q(":scope > .wv-pp-pane"), "fixture: the details pane beside the table");
        await drag(-3000);
        await drag(300 - W(side()));
        assert.isAtMost(Math.abs(W(side()) - 300), 0.5, "300 (" + f1(W(side())) + ")");
        await table();
        assert.isAtMost(Math.abs(W(side()) - 300), 0.5, "a redraw keeps it (" + f1(W(side())) + ")");
    });

    it("one pane, one width: a researcher's page has the same pane and splitter", async function () {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']") ? true : null), 8000, 50), "the page");
        assert.isOk(sp(), "the splitter on the page");
        assert.isAtMost(Math.abs(W(side()) - 300), 0.5, "the page's pane 300 (" + f1(W(side())) + ")");
        await drag(-50);
        assert.isAtMost(Math.abs(W(side()) - 250), 0.5, "dragged on the page: 250");
        await table();
        assert.isAtMost(Math.abs(W(side()) - 250), 0.5, "the table's pane follows: 250 (" + f1(W(side())) + ")");
    });

    // fb5e95d8f: at a 927-px window the pane kept its 302 px and the centre fell to 297 px, under the 370 px Zotero keeps
    // for its items list (zoteroPane.js updateLayoutConstraints).
    it("a tab made narrower takes from this pane first, down to its minimum: the centre keeps its 370 px", async function () {
        await drag(300 - W(side()));
        const main = () => W(q(":scope > .wv-pp-main")), wide = win.outerWidth;
        let back = 0;
        assert.isOk(q(":scope > .wv-pp-pane"), "fixture: the details pane beside the table");
        try {
            // Room for the centre's 370 px and 230 of the pane's 300.
            await resize(Math.round(wide - (W(side()) + main() - 600)), 1000);
            const d = q(":scope > .wv-pp-pane"), at = "window " + win.outerWidth + ", pane " + f1(W(side())) + ", centre " + f1(main());
            assert.isOk(d && W(d) > 100, "fixture: the details pane still there: " + at);
            assert.isAtMost(Math.abs(W(side()) + main() - 600), 10, "fixture: some 600 px for the two: " + at);
            assert.isAtLeast(main(), 369.5, at);
            assert.isAtLeast(W(side()), wv._wvPeopleSideMin(win) - 0.5, at);
            assert.strictEqual(Number(pref()), 300, "the width kept is still the user's");
            assert.strictEqual(wv._wvPeopleViewOf(win).sideW, 300, "and the window's");
        }
        finally { await resize(wide, 1000); back = W(side()); await drag(250 - back); }   // 250, as the next case finds it.
        assert.isAtMost(Math.abs(back - 300), 0.5, "wide again: 300 (" + f1(back) + ")");
    });

    it("each window keeps its own width while its tab is open; the pref is the next tab's: a reopen restores it", async function () {
        // Another window's drag writes the pref: this window's pane stays.
        Zotero.Prefs.set("weavero.people.sideW", 320);
        await table();
        assert.isAtMost(Math.abs(W(side()) - 250), 0.5, "this window's 250 stays (" + f1(W(side())) + ")");
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, {});
        await table();
        assert.isAtMost(Math.abs(W(side()) - 320), 0.5, "the reopened tab: the pref's 320 (" + f1(W(side())) + ")");
        await drag(-20);
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, {});
        await table();
        assert.isAtMost(Math.abs(W(side()) - 300), 0.5, "its own last drag back at the reopen: 300 (" + f1(W(side())) + ")");
    });

    it("with \"stops at minimum width\" off, a drag under the minimum snaps the pane shut, as Zotero's; the toggle opens it at its width", async function () {
        Zotero.Prefs.set("weavero.paneDragNoCollapse", false);
        await drag(-(W(side()) - wv._wvPeopleSideMin(win) + 30));
        assert.strictEqual(root().getAttribute("data-wv-pp-side-collapsed"), "true", "collapsed");
        assert.isTrue(wv._wvPeoplePaneState(win).s, "the window's state: collapsed");
        assert.isOk(!sp() || win.getComputedStyle(sp()).display === "none", "no splitter while collapsed");
        assert.strictEqual(Number(pref()), 300, "the width stays kept");
        const t = q("[data-wv-pp-act='side-toggle']");
        assert.isOk(t, "the toggle, in the centre");
        t.doCommand();
        assert.isOk(await wvT.waitFor(() => (side() && !root().hasAttribute("data-wv-pp-side-collapsed") ? true : null), 4000, 50), "opened");
        assert.isAtMost(Math.abs(W(side()) - 300), 0.5, "at its width, 300 (" + f1(W(side())) + ")");
        Zotero.Prefs.set("weavero.paneDragNoCollapse", true);
    });
});
