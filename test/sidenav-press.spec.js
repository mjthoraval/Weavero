/* global describe, it, before, after, afterEach, assert, Zotero, wvT, Services */
// WV-TEMP-SIDEPRESS (src/modules/upstream-fixes.ts; MJT 2026-12-23, "Wrong display when the click is pressed. Correct
// only after releasing the click"). A press on an icon of the item pane's side navigation gives it the focus; Zotero
// gives the focus back to what had it (itemPaneSidenav.js handleFocusIn) with a plain focus(), which scrolls that
// element into view while the button is still held. Each case presses and releases apart, with trusted presses
// (an event made by a script does not set the focus manager's last method, so it never shows the bug).
describe("Weavero — a press on the side navigation moves nothing in the item pane", function () {
    this.timeout(120000);
    let wv, win, doc, A = null;
    const made = [];
    const det = () => {
        let d = null;
        try { const lv = /** @type {any} */ (win.ZoteroPane).libraryView; if (lv) d = lv.querySelector("item-details"); } catch (e) {}
        return /** @type {any} */ (d || doc.querySelector("#zotero-item-pane item-details"));
    };
    const view = () => { const d = det(); return d && (d._paneParent || d.querySelector(".zotero-view-item")); };
    const nav = () => { const p = det().closest("item-pane"); return /** @type {any} */ ((p && p._sidenav) || doc.querySelector("#zotero-view-item-sidenav")); };
    const icon = (id) => nav().querySelector(`.btn[data-pane="${id}"]`);
    const field = (f) => det().querySelector(`info-box editable-text[fieldname="${f}"]`);
    const links = () => det().querySelector("[data-pane$='weavero-links']");
    /** A window that is not the active one gets no focus events at all (this spec run alone). */
    const activate = async () => assert.isOk(await wvT.waitFor(() => { if (Services.focus.activeWindow === win) return true; win.focus(); return null; }, 6000, 100), "fixture: the main window active");
    /** One half of a trusted press in the middle of `el` (as wvT.realClick, which does both). */
    function half(type, el) {
        const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, u = win.windowUtils;
        if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, 0, 1, 0);
        else win.synthesizeMouseEvent(type, x, y, { button: 0, clickCount: 1 });
    }
    /** `el` holds the focus, out of sight (`top`: where the pane stands). The icon `id` pressed and held, then released. */
    async function press(el, top, id) {
        const v = view();
        await activate();
        el.focus({ preventScroll: true });
        const had = doc.activeElement;
        assert.isTrue(had === el || el.contains(had), "fixture: the focus on the element");
        v.scrollTop = top;
        // fixed-wait: sections drawn as they come into view may still change the pane's height
        await wvT.sleep(400);
        const r = had.getBoundingClientRect(), p = v.getBoundingClientRect();
        assert.isTrue(r.bottom <= p.top || r.top >= p.bottom, "fixture: it is out of sight");
        const before = v.scrollTop;
        let seen = 0;
        const on = () => { seen++; };
        nav().addEventListener("focusin", on);
        let held;
        try {
            half("mousedown", icon(id));
            // fixed-wait: the button is held; a scroll, smooth or not, would show within this
            await wvT.sleep(400);
            held = v.scrollTop;
        }
        finally { nav().removeEventListener("focusin", on); half("mouseup", icon(id)); }
        assert.isAbove(seen, 0, "fixture: the press gave the focus to the side navigation");
        return { before, held, kept: doc.activeElement === had };
    }
    const atTop = (id) => wvT.waitFor(() => Math.abs(det().getPane(id).getBoundingClientRect().top - view().getBoundingClientRect().top) < 60 || null, 5000, 50);

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvWireSidenavPressFix", "_wvUnwireSidenavPressFix", "_wvTeardownSidenavPressFix"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        win.Zotero_Tabs.select(win.Zotero_Tabs._tabs.find((t) => String(t.type).startsWith("library")).id);
        A = await wvT.createItem("journalArticle", { title: "WV-TEST side press", abstractNote: "Invented words. ".repeat(400) });
        made.push(A);
        let html = "";
        for (let i = 0; i < 30; i++) {
            const t = await wvT.createItem("journalArticle", { title: "WV-TEST side press target " + i });
            made.push(t);
            html += '<p><a href="zotero://select/library/items/' + t.key + '">target ' + i + "</a></p>";
        }
        const n = new Zotero.Item("note");
        n.libraryID = A.libraryID; n.parentID = A.id; n.setNote(html);
        await n.saveTx();
        await win.ZoteroPane.collectionsView.selectLibrary(A.libraryID);
        await win.ZoteroPane.selectItem(A.id);
        assert.isOk(await wvT.waitFor(() => (det() && det().item && det().item.id === A.id && field("title") && view().scrollHeight > view().clientHeight + 600) || null, 20000, 50), "the paper in the item pane");
        nav().pinnedPane = null;
    });
    afterEach(function () { wv._wvWireSidenavPressFix(win); });
    after(function () { wvT.pointerAway(win); });   // left where the last press was
    after(async function () { await wvT.erase(...made.slice().reverse()); });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("Zotero's own field holds the focus: nothing moves while the button is held, the release goes to the section", async function () {
        const r = await press(field("title"), view().scrollHeight, "abstract");
        assert.equal(r.held, r.before, "the pane while the button is held");
        assert.isTrue(r.kept, "the focus back on the field");
        assert.isOk(await atTop("abstract"), "the release goes to Abstract");
    });

    it("a row of Weavero's Item Links holds the focus: the same", async function () {
        links().scrollIntoView();
        const row = await wvT.waitFor(() => { const a = links().querySelectorAll(".wv-bl-row"); return a.length > 20 ? a[a.length - 1] : null; }, 20000, 50);
        assert.isOk(row, "fixture: the links drawn");
        const r = await press(row, 0, "abstract");
        assert.equal(r.held, r.before, "the pane while the button is held");
        assert.isTrue(r.kept, "the focus back on the row");
        assert.isOk(await atTop("abstract"), "the release goes to Abstract");
    });

    it("the keyboard: the focus stays on the side navigation, whose marks for screen readers are still set", async function () {
        await activate();
        const sn = nav(), tab = sn.querySelector("[tabindex][role='tab'], [tabindex]");
        for (const e of sn.querySelectorAll("[tabindex]")) e.removeAttribute("aria-hidden");
        field("title").focus({ preventScroll: true });
        Services.focus.setFocus(tab, Services.focus.FLAG_BYKEY);
        assert.strictEqual(doc.activeElement, tab, "not given back");
        assert.isAbove(sn.querySelectorAll("[tabindex][aria-hidden]").length, 0, "Zotero's handler ran");
        tab.blur();
    });

    it("a side navigation made later has the repair; torn down, each has Zotero's own handler, and a second wiring adds nothing", function () {
        const src = (sn) => String(sn.handleFocusIn), plain = /relatedTarget\?\.focus\(\)/;
        const late = /** @type {any} */ (doc.createXULElement("item-pane-sidenav"));
        late.hidden = true;
        doc.documentElement.appendChild(late);
        try {
            assert.notMatch(src(late), plain, "made later");
            const ours = nav().handleFocusIn;
            wv._wvWireSidenavPressFix(win);
            assert.strictEqual(nav().handleFocusIn, ours, "wired once");
            wv._wvTeardownSidenavPressFix();
            for (const sn of [nav(), late]) assert.match(src(sn), plain, "Zotero's own again");
        }
        finally { late.remove(); }
    });

    it("torn down, the press scrolls the pane back to the field (tripwire: fails once Zotero fixes it -- retire WV-TEMP-SIDEPRESS)", async function () {
        wv._wvTeardownSidenavPressFix();
        const r = await press(field("title"), view().scrollHeight, "abstract");
        assert.isBelow(r.held, r.before - 100, "Zotero moves the pane while the button is held (if not: retire WV-TEMP-SIDEPRESS)");
    });
});
