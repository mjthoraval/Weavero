/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The Researchers tab's right pane (MJT 2026-11-26, on peoplenet.14's Lohse page:
// "Try making a right pane, similar to the right pane of the library, but in a
// compact way, to get a bit more details on researcher than what can be seen from
// the items list"), Zotero's library model:
//   - left pane | the table | a right pane of details, resizable by its splitter,
//     collapsible as Zotero's item pane, its width and state kept (a pref);
//   - one click (or the arrow keys) selects a row and shows it in the pane, the
//     table stays; a double-click, Enter or the pane's Open opens the full page;
//   - several rows checked: "N researchers selected" and the bulk actions;
//     nothing selected: a short hint, as Zotero's "No item selected";
//   - the pane is the page's view mode, narrow: no source chip, no Add...
// Written before the code: every test failed on 1.3.0-peoplenet.15.
//   - ALL the facts of the page's Facts section, in the record's order, each
//     only with a value (MJT 2026-11-27, 21:52, "like the full page's view
//     mode"). Written before the code: failed on 1.3.0-starn1.2 (position and
//     institution only).

describe("Weavero — Researchers: the right pane", function () {
    this.timeout(90000);
    let wv, win, doc;
    const R = {};
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source: source || "me", status: status || "chosen" }, more || {});
    const rowOf = (id) => q(".wv-pp-table .row[data-wv-pp-person='" + id + "']");
    const pane = () => q(".wv-pp-pane");
    // The table of every researcher again, nothing checked.
    const v0 = () => {
        const v = wv._wvPeopleViewOf(win);
        if (!v) return;
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.checked = new Set();
        wv._wvPeopleTabRender(win);
    };
    const press = (el, opts) => {
        for (const type of ["mousedown", "mouseup", "click"]) el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0 }, opts || {})));
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleCreate", "_wvPeopleTableOf", "_wvPeoplePaneToggle", "_wvPeopleLibIndexBuild"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        R.Lohse = await wv._wvPeopleCreate("Lohse", "Detlef");
        R.Lohse.check = false;
        R.Lohse.lines.push(L("orcid", "0000-0003-4138-2255"), L("openalex", "A5066010665", "openalex", "confirmed"),
            L("institution", "University of Twente", "orcid", "confirmed"), L("institution", "Twente", "openalex", "suggested"),
            L("position", "Professor"),
            L("link.student", "Ann One"), L("link.student", "Bob Two"), L("link.student", "Cy Three"), L("link.student", "Dee Four"),
            L("link.advisor", "Siegfried Grossmann", "me", "chosen", { years: "1992" }));
        R.Lohse.from = { key: "ABCD1234", title: "Rayleigh-Bénard convection" };
        R.Bird = await wv._wvPeopleCreate("Bird", "James");
        R.Bird.lines.push(L("institution", "Brown University"));
        await wv._wvPeopleSave(Object.values(R));
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) && rowOf(R.Bird.id) ? true : null), 8000, 40), "the table");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the layout: the left pane, the table, the splitter, the right pane; nothing selected: a hint", function () {
        const r = root();
        const kids = Array.from(r.children).map((c) => c.classList[0]);
        assert.deepEqual(kids.filter((k) => /^wv-pp-(side|main|splitter|pane)$/.test(k)), ["wv-pp-side", "wv-pp-main", "wv-pp-splitter", "wv-pp-pane"]);
        assert.strictEqual(pane().getAttribute("data-wv-pp-pane"), "none");
        assert.strictEqual(txt(pane().querySelector(".wv-pp-pane-hint")), "No researcher selected");
    });

    it("a click selects the row and shows it in the pane; the table stays; the arrow keys move it", async function () {
        press(rowOf(R.Lohse.id).querySelector(".wv-pp-tnametext"));
        assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Lohse.id ? true : null), 4000, 30), "Lohse in the pane");
        assert.isNull(wv._wvPeopleViewOf(win).sel, "no page opened");
        assert.isOk(q(".wv-pp-table"), "the table stays");
        // The pane: the header, the identifiers on one line, the position and institution shown, the links, the library.
        assert.strictEqual(txt(pane().querySelector(".wv-pp-avatar")), "DL");
        assert.include(txt(pane().querySelector(".wv-pp-name")), "Lohse");
        assert.include(txt(pane().querySelector(".wv-pp-hsub")), "University of Twente");
        assert.deepEqual(Array.from(pane().querySelectorAll("[data-wv-pp-ids] [data-wv-url]")).map((a) => a.getAttribute("data-wv-pp-id")), ["orcid", "openalex"]);
        assert.deepEqual(Array.from(pane().querySelectorAll("[data-wv-pp-fact='institution'] .wv-pp-val")).map((e) => e.getAttribute("data-value")), ["University of Twente"], "the institution shown only");
        const students = pane().querySelector("[data-wv-pp-fact='link.student']");
        // Every name (until 2026-12-02: three, then "1 more"; MJT: "Still plenty of space: why not use it?").
        assert.lengthOf(students.querySelectorAll(".wv-pp-val"), 4, "the four names");
        assert.isNull(students.querySelector(".wv-pp-more"), "no \"more\" under the cap");
        assert.include(txt(pane().querySelector("[data-wv-pp-from]")), "Rayleigh-Bénard convection");
        assert.isOk(pane().querySelector("[data-wv-pp-libitems]"), "the library's line");
        // No source chip, no Add..., no family tree.
        for (const sel of [".wv-pp-src", "[data-wv-pp-do='add']", ".wv-pp-vbtns", "[data-wv-pp-sec='tree']", ".wv-pp-linkadd"]) assert.isNull(pane().querySelector(sel), "none in the pane: " + sel);
        assert.deepEqual(Array.from(pane().querySelectorAll(".wv-pp-actions [data-wv-pp-act]")).map((b) => b.getAttribute("data-wv-pp-act")), ["follow", "page-edit", "more", "pane-open"]);
        // The arrow keys move the selection; the pane follows.
        const tree = wv._wvPeopleTableOf(win);
        const ids = wv._wvPeopleTableIds(win);
        q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: ids.indexOf(R.Bird.id) < ids.indexOf(R.Lohse.id) ? "ArrowUp" : "ArrowDown", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (pane().getAttribute("data-wv-pp-person") === R.Bird.id ? true : null), 4000, 30), "Bird in the pane");
        assert.strictEqual(ids[tree.selection.focused], R.Bird.id);
    });

    it("a double-click, Enter or Open opens the full page", async function () {
        const back = async () => {
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) ? true : null), 4000, 30));
        };
        rowOf(R.Lohse.id).querySelector(".wv-pp-tnametext").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Lohse.id + "']") ? true : null), 4000, 30), "double-click: the page");
        assert.isNull(pane(), "no pane beside the page");
        await back();
        const tree = wv._wvPeopleTableOf(win);
        tree.selection.select(wv._wvPeopleTableIds(win).indexOf(R.Bird.id));
        q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Bird.id + "']") ? true : null), 4000, 30), "Enter: the page");
        await back();
        press(rowOf(R.Lohse.id).querySelector(".wv-pp-tnametext"));
        const open = await wvT.waitFor(() => pane().querySelector("[data-wv-pp-act='pane-open']"), 4000, 30);
        open.click();
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Lohse.id + "']") ? true : null), 4000, 30), "Open: the page");
        await back();
    });

    it("several rows checked: the count and the bulk actions in the pane", async function () {
        const cb = (id) => rowOf(id).querySelector("input.wv-pp-rowcheck");
        press(cb(R.Lohse.id));
        press(cb(R.Bird.id));
        assert.isOk(await wvT.waitFor(() => (pane().getAttribute("data-wv-pp-pane") === "many" ? true : null), 4000, 30), "the count");
        assert.strictEqual(txt(pane().querySelector(".wv-pp-pane-count")), "2 researchers selected");
        assert.includeMembers(Array.from(pane().querySelectorAll("[data-wv-pp-bulk]")).map((b) => b.getAttribute("data-wv-pp-bulk")), ["follow", "unfollow", "merge"]);
        q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (pane().getAttribute("data-wv-pp-pane") !== "many" ? true : null), 4000, 30), "back to one");
    });

    it("the pane collapses and opens again; its state and width survive the tab's reopening", async function () {
        const w0 = pane().getBoundingClientRect().width;
        assert.isAbove(w0, 150, "a pane with a width");
        wv._wvPeoplePaneToggle(win, true);
        assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-pane-collapsed") === "true" ? true : null), 4000, 30), "collapsed");
        assert.strictEqual(win.getComputedStyle(pane()).display, "none", "out of the way");
        assert.isTrue(JSON.parse(String(Zotero.Prefs.get("weavero.people.pane") || "{}")).c, "kept");
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => (root() && root().getAttribute("data-wv-pp-pane-collapsed") === "true" ? true : null), 8000, 40), "still collapsed after a reopening");
        // Collapsed: its toggle is the last control of the centre's toolbar (the tab's top corner then); it opens the pane again.
        const tg = q("[data-wv-pp-act='pane-toggle']");
        assert.isOk(tg, "the toggle stays reachable");
        assert.strictEqual(tg.parentNode, q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow"), "in the centre's toolbar");
        assert.isNull(tg.nextElementSibling, "at its end");
        assert.strictEqual(tg.getAttribute("aria-expanded"), "false");
        tg.doCommand();
        assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-pane-collapsed") !== "true" && pane() && win.getComputedStyle(pane()).display !== "none" ? true : null), 4000, 30), "open again");
        assert.isFalse(!!JSON.parse(String(Zotero.Prefs.get("weavero.people.pane") || "{}")).c);
        assert.isOk(pane().querySelector("[data-wv-pp-act='pane-toggle']"), "the toggle back in the pane");
        assert.lengthOf(qa("[data-wv-pp-act='pane-toggle']"), 1, "one toggle");
        // A width set by the splitter is kept too.
        Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 333 }));
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (Math.round(pane().getBoundingClientRect().width) === 333 ? true : null), 4000, 30), "333 px: " + pane().getBoundingClientRect().width);
    });

    // MJT 2026-12-02: "Can you keep the same toggle buttons as in the other tabs?" The library tab's two: at the
    // left Weavero's Toggle Collections Pane (toolbarbutton.zotero-tb-button, 28 x 28, Zotero's 20-px sidebar.svg,
    // first in the collections toolbar, at the start of the items toolbar while the pane is collapsed), at the right
    // Zotero's Toggle Item Pane (28 x 28, the same drawing mirrored). Before the change: an 18 x 22 "›" on the
    // splitter, and no way to collapse the left pane.
    it("the two pane toggles, as the library tab's: the same artwork and box, each in its corner; the left pane collapses, its toggle moves to the centre's toolbar", async function () {
        wvT.method("_wvPeopleSideToggle");
        const SIDEBAR = "chrome://zotero/skin/20/universal/sidebar.svg";
        const side = () => q(".wv-pp-side");
        const stg = () => q("[data-wv-pp-act='side-toggle']");
        const ptg = () => q("[data-wv-pp-act='pane-toggle']");
        const stored = () => JSON.parse(String(Zotero.Prefs.get("weavero.people.pane") || "{}"));
        try {
            assert.isNull(q(".wv-pp-splitter button, .wv-pp-splitter toolbarbutton"), "no button on the splitter any more");
            for (const [name, b] of [["left", stg()], ["right", ptg()]]) {
                assert.isOk(b, name + ": the toggle");
                assert.strictEqual(b.localName, "toolbarbutton", name);
                assert.isTrue(b.classList.contains("zotero-tb-button"), name + ": Zotero's toolbar button");
                const r = b.getBoundingClientRect();
                assert.deepEqual([Math.round(r.width), Math.round(r.height)], [28, 28], name + ": Zotero's 28-px box");
                assert.include(win.getComputedStyle(b).listStyleImage, SIDEBAR, name + ": Zotero's sidebar.svg");
                const icon = b.querySelector(".toolbarbutton-icon");
                assert.isOk(icon, name + ": its icon");
                assert.deepEqual([Math.round(icon.getBoundingClientRect().width), Math.round(icon.getBoundingClientRect().height)], [20, 20], name + ": the 20-px drawing at 20 px");
                assert.strictEqual(b.getAttribute("aria-expanded"), "true", name);
            }
            assert.isOk((await win.fetch(SIDEBAR)).ok, "the file is there");
            // The left one: Weavero's own words, the library toggle's place and margin.
            assert.strictEqual(stg().getAttribute("tooltiptext"), "Toggle Navigation Pane");
            assert.strictEqual(stg().parentNode, side().querySelector(".wv-pp-tb > .wv-pp-tbrow"), "in the left pane's toolbar");
            assert.isNull(stg().previousElementSibling, "first in it");
            assert.strictEqual(stg().nextElementSibling.getAttribute("data-wv-pp-act"), "add-researcher", "the add button after it");
            // The right one: Zotero's own words, in Zotero's language; mirrored as Zotero's (LTR), at the pane's top corner.
            const zotero = /** @type {any} */ (Zotero).ftl.formatMessagesSync([{ id: "toggle-item-pane" }])[0].attributes.find((a) => a.name === "tooltiptext").value;
            assert.strictEqual(ptg().getAttribute("tooltiptext"), zotero, "Zotero's Toggle Item Pane");
            assert.strictEqual(ptg().closest(".wv-pp-pane"), pane(), "in the open pane");
            if (win.getComputedStyle(root()).direction === "ltr") {
                assert.match(win.getComputedStyle(ptg().querySelector(".toolbarbutton-icon")).transform, /^matrix\(-1, 0, 0, 1,/, "mirrored, as Zotero's");
                assert.strictEqual(win.getComputedStyle(stg().querySelector(".toolbarbutton-icon")).transform, "none", "the left one as drawn");
            }
            const pr = pane().getBoundingClientRect(), tr = ptg().getBoundingClientRect();
            assert.closeTo(tr.top - pr.top, 6, 1.5, "6 px under the top, as in Zotero's side navigation");
            assert.isAtMost(pr.right - tr.right, 24, "at the pane's end: " + (pr.right - tr.right));
            // Where each toggle sits from its edge of the tab: the same in every state, as the library's toggle
            // (review 2026-12-02: the left one moved 4 px at each click, 14 px more into a page's header; the
            // right one 11 px). LTR runner: the left edge is the start.
            const ltr = win.getComputedStyle(root()).direction === "ltr";
            const fromStart = () => stg().getBoundingClientRect().left - root().getBoundingClientRect().left;
            const fromEnd = () => root().getBoundingClientRect().right - ptg().getBoundingClientRect().right;
            const start0 = fromStart(), end0 = fromEnd();
            if (ltr) {
                assert.closeTo(start0, 8, 1, "the left toggle 8 px from the tab's start");
                assert.closeTo(end0, 7, 1, "the right toggle 7 px from the tab's end");
            }
            // Both in the Tab order, as Zotero's side-navigation toggle (tabindex 0): the "›" they replaced was.
            for (const b of [stg(), ptg()]) assert.strictEqual(b.getAttribute("tabindex"), "0", "reachable with Tab: " + b.getAttribute("data-wv-pp-act"));
            // The header is beside it, not under it.
            v0();
            // The redraw mounts the table again through ReactDOM.createRoot (people-table.ts
            // _wvPeopleTableMount), whose rows come a frame or more later: wait for the row, as after
            // every other redraw here (trial1202 gate 2026-12-02, Zotero 10: "rowOf(...) is null").
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) ? true : null), 4000, 30), "the table again");
            press(rowOf(R.Lohse.id).querySelector(".wv-pp-tnametext"));
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Lohse.id ? true : null), 4000, 30), "Lohse in the pane");
            const nr = pane().querySelector(".wv-pp-name").getBoundingClientRect(), t2 = ptg().getBoundingClientRect();
            assert.isTrue(nr.right <= t2.left + 0.5 || nr.top >= t2.bottom - 0.5, "the name clear of the toggle: " + JSON.stringify([nr.right, t2.left, nr.top, t2.bottom]));
            // The left pane collapses: out of the way, kept; its toggle first in the centre's toolbar.
            const mainW = q(".wv-pp-main").getBoundingClientRect().width;
            stg().doCommand();
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") === "true" ? true : null), 4000, 30), "collapsed");
            assert.strictEqual(win.getComputedStyle(side()).display, "none", "the left pane out of the way");
            assert.isAbove(q(".wv-pp-main").getBoundingClientRect().width, mainW + 100, "the centre takes its room");
            assert.isTrue(stored().s, "kept");
            assert.lengthOf(qa("[data-wv-pp-act='side-toggle']"), 1, "one toggle");
            assert.strictEqual(stg().parentNode, q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow"), "in the centre's toolbar");
            assert.isNull(stg().previousElementSibling, "first in it");
            assert.strictEqual(stg().getAttribute("aria-expanded"), "false");
            assert.isAbove(stg().getBoundingClientRect().width, 0, "on screen");
            if (ltr) assert.closeTo(fromStart(), start0, 1, "not moved by the collapse");
            // Per window (review 2026-12-02; the plan's row J): the pref is only the next tab's or window's
            // default. Another window writing it -- here by hand, as its toggle would -- changes nothing drawn
            // here, and this window's toggle acts on what it shows. Before: every redraw read the pref, and a
            // first click in the second window only wrote the state it already showed.
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ c: false, s: false }));
            wv._wvPeopleTabRender(win);
            assert.strictEqual(root().getAttribute("data-wv-pp-side-collapsed"), "true", "still collapsed here after another window's write");
            // A page open: the toggle at the start of its header.
            wv._wvPeopleTableOpen(win, R.Bird.id, false);
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Bird.id + "']") ? true : null), 4000, 30), "the page");
            assert.strictEqual(stg().parentNode, q(".wv-pp-main > .wv-pp-head"), "in the page's header");
            assert.isNull(stg().previousElementSibling, "before the Back arrow");
            if (ltr) assert.closeTo(fromStart(), start0, 1, "not moved in the page's header");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) ? true : null), 4000, 30));
            // Enter on the focused toggle: the pane comes back, the focus on the toggle drawn in its place; once
            // more and it goes again.
            stg().focus();
            stg().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") !== "true" ? true : null), 4000, 30), "Enter: open");
            assert.strictEqual(doc.activeElement, stg(), "the focus on the new toggle");
            stg().dispatchEvent(new win.KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") === "true" ? true : null), 4000, 30), "Space: collapsed again");
            // Kept across the tab's reopening, with the details pane's own state untouched.
            wv._wvPeoplePaneToggle(win, true);
            assert.deepEqual([stored().s, stored().c], [true, true], "both kept in the one pref");
            wv._wvPeopleTabClose(win);
            wv._wvPeopleTabOpen(win, {});
            assert.isOk(await wvT.waitFor(() => (root() && root().getAttribute("data-wv-pp-side-collapsed") === "true" && root().getAttribute("data-wv-pp-pane-collapsed") === "true" ? true : null), 8000, 40), "both still collapsed");
            // Both collapsed: the two toggles at the two ends of the centre's toolbar.
            const row = q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow");
            assert.strictEqual(row.firstElementChild, stg(), "the left toggle first");
            assert.strictEqual(row.lastElementChild, ptg(), "the right toggle last");
            if (ltr) {
                assert.closeTo(fromStart(), start0, 1, "the left toggle where it was");
                assert.closeTo(fromEnd(), end0, 1, "the right toggle where it was in the open pane");
                assert.isAtMost(q(".wv-pp-main").scrollWidth, q(".wv-pp-main").clientWidth, "no sideways scroll for it");
            }
            stg().doCommand();
            assert.isOk(await wvT.waitFor(() => (root().getAttribute("data-wv-pp-side-collapsed") !== "true" && win.getComputedStyle(side()).display !== "none" ? true : null), 4000, 30), "open again");
            assert.isFalse(!!stored().s);
            assert.isTrue(stored().c, "the details pane's state as it was");
        }
        finally {
            try { Zotero.Prefs.clear("weavero.people.pane"); } catch (e) {}
            // The window's own states too (per window since review 2026-12-02): both panes open again.
            { const vv = wv._wvPeopleViewOf(win); if (vv) vv.paneSt = null; }
            v0();
        }
    });

    it("the pane shows every fact of the page's Facts section, in the record's order, each with its value; none that has no value", async function () {
        const FACTS = ["position", "institution", "country", "phd.institution", "phd.country", "phd.year", "phd.thesis", "birth.year", "web"];
        R.Gross = await wv._wvPeopleCreate("Grossmann", "Siegfried");
        R.Gross.check = false;
        R.Gross.lines.push(L("position", "Professor emeritus"), L("institution", "Philipps-Universität Marburg"), L("country", "DE"),
            L("phd.institution", "Universität Marburg"), L("phd.country", "DE"), L("phd.year", "1965"),
            L("phd.thesis", "Zur Theorie der Transportprozesse"), L("birth.year", "1930"), L("web", "https://example.org/grossmann"));
        await wv._wvPeopleSave([R.Gross]);
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Gross.id) ? true : null), 4000, 30), "Grossmann in the table");
        const show = async (id) => {
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = id;
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === id ? true : null), 4000, 30), "in the pane: " + id);
        };
        const factsShown = () => Array.from(pane().querySelectorAll("[data-wv-pp-sec='facts'] [data-wv-pp-fact]")).map((e) => e.getAttribute("data-wv-pp-fact"));
        const valueOf = (f) => txt(pane().querySelector("[data-wv-pp-sec='facts'] [data-wv-pp-fact='" + f + "'] .wv-pp-vtext"));
        await show(R.Gross.id);
        assert.deepEqual(factsShown(), FACTS, "every fact, in the record's order");
        assert.deepEqual(Array.from(pane().querySelectorAll("[data-wv-pp-sec='facts'] [data-wv-pp-flabel]")).map((e) => e.getAttribute("data-wv-pp-flabel")), FACTS, "each with its label");
        for (const e of pane().querySelectorAll("[data-wv-pp-sec='facts'] [data-wv-pp-flabel]")) assert.isAbove(txt(e).length, 0, "a label's text: " + e.getAttribute("data-wv-pp-flabel"));
        assert.strictEqual(valueOf("position"), "Professor emeritus");
        assert.strictEqual(valueOf("country"), "Germany", "a country by its name");
        assert.strictEqual(valueOf("phd.country"), "Germany");
        assert.strictEqual(valueOf("phd.institution"), "Universität Marburg");
        assert.strictEqual(valueOf("phd.year"), "1965");
        assert.strictEqual(valueOf("phd.thesis"), "Zur Theorie der Transportprozesse");
        assert.strictEqual(valueOf("birth.year"), "1930");
        assert.strictEqual(pane().querySelector("[data-wv-pp-sec='facts'] [data-wv-pp-fact='web'] .wv-pp-vtext").getAttribute("data-wv-url"), "https://example.org/grossmann", "the web page a link");
        // The view mode: no source, no button.
        for (const sel of [".wv-pp-src", ".wv-pp-vbtns", "[data-wv-pp-do='add']"]) assert.isNull(pane().querySelector("[data-wv-pp-sec='facts'] " + sel), "none in the pane: " + sel);
        // The pane's narrow layout: the labels' column at most 40 % of it.
        const fg = pane().querySelector("[data-wv-pp-sec='facts'] .wv-pp-facts");
        const lw = Math.max(...Array.from(fg.querySelectorAll(".wv-pp-flabel")).map((e) => e.getBoundingClientRect().width));
        assert.isAtMost(lw, fg.getBoundingClientRect().width * 0.4 + 0.5, "the labels' column");
        // A researcher with the institution alone: that fact alone, no empty field.
        await show(R.Bird.id);
        assert.deepEqual(factsShown(), ["institution"], "no field without a value");
        // And the page's view mode shows the same facts as the pane.
        wv._wvPeopleTableOpen(win, R.Gross.id, false);
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Gross.id + "']") ? true : null), 4000, 30), "the page");
        assert.deepEqual(Array.from(q(".wv-pp-main [data-wv-pp-sec='facts']").querySelectorAll("[data-wv-pp-fact]")).map((e) => e.getAttribute("data-wv-pp-fact")), FACTS, "the page's own Facts");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) ? true : null), 4000, 30));
    });

    // MJT 2026-12-02, on the pane of a researcher with seven students and 96 items ("4 more", three
    // titles, the rest of the pane empty): "Still plenty of space: why not use it?". Every link; "N
    // more" only past a cap (12 names of a kind; the rule itself: test/unit/people-list.unit.ts
    // wvPpCapped), a button that draws the rest in place. (The items: the next test.)
    // Before the change (ui1202-a): three names, a "more" that was no button.
    it("the pane uses its room: every link; a long list ends on \"N more\", a button that opens it in place", async function () {
        wvT.method("_wvPeoplePaneMore");
        const show = async (id) => {
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = id;
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === id ? true : null), 4000, 30), "in the pane: " + id);
        };
        const vals = (fact) => Array.from(pane().querySelectorAll("[data-wv-pp-fact='" + fact + "'] > .wv-pp-val"));
        const moreOf = (what) => pane().querySelector("[data-wv-pp-more='" + what + "']");
        {
            R.Seven = await wv._wvPeopleCreate("Testseven", "Sam");
            R.Seven.check = false;
            for (let i = 1; i <= 7; i++) R.Seven.lines.push(L("link.student", "Student Seven" + i));
            R.Many = await wv._wvPeopleCreate("Testmany", "Mia");
            R.Many.check = false;
            for (let i = 1; i <= 15; i++) R.Many.lines.push(L("link.student", "Student Many" + String(i).padStart(2, "0")));
            R.Many.lines.push(L("link.advisor", "Advisor Many"));
            await wv._wvPeopleSave([R.Seven, R.Many]);
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Seven.id) && rowOf(R.Many.id) ? true : null), 4000, 30), "the two in the table");
            await show(R.Seven.id);
            assert.lengthOf(vals("link.student"), 7, "seven students: seven names");
            assert.isNull(pane().querySelector(".wv-pp-more"), "no \"more\"");
            // A web link keeps its address (MJT 2026-11-25, "must show the link in the tooltip").
            await show(R.Lohse.id);
            const orcid = pane().querySelector("[data-wv-pp-ids] [data-wv-pp-id='orcid']");
            assert.strictEqual(orcid.getAttribute("title"), orcid.getAttribute("data-wv-url"), "an identifier: its web address");
            assert.match(orcid.getAttribute("title"), /^https:\/\/orcid\.org\//);
            // Fifteen students: twelve, then "3 more", a button; the advisors' line has none.
            await show(R.Many.id);
            assert.lengthOf(vals("link.student"), 12, "the cap");
            const mb = moreOf("link.student");
            assert.isOk(mb, "\"N more\"");
            assert.strictEqual(mb.localName, "button", "focusable, Enter and Space press it");
            assert.match(txt(mb), /^3 more$/);
            assert.isNull(moreOf("link.advisor"), "none on a short kind");
            assert.strictEqual(win.getComputedStyle(pane()).overflowY, "auto", "the pane scrolls");
            mb.click();
            assert.isOk(await wvT.waitFor(() => (vals("link.student").length === 15 ? true : null), 4000, 30), "all fifteen, in place: " + vals("link.student").length);
            assert.isNull(moreOf("link.student"), "the button gone");
            assert.strictEqual(pane().getAttribute("data-wv-pp-person"), R.Many.id, "the same pane, no page opened");
            assert.isNull(wv._wvPeopleViewOf(win).sel);
            assert.strictEqual(vals("link.student")[12].querySelector(".wv-pp-vtext").getAttribute("tabindex"), "-1", "the first new name takes the focus");
            // Kept across a redraw of the tab; another researcher starts capped again.
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && vals("link.student").length === 15 ? true : null), 4000, 30), "still open after a redraw");
            await show(R.Seven.id);
            await show(R.Many.id);
            assert.lengthOf(vals("link.student"), 12, "capped again");
            // The page's own Links card caps nothing.
            wv._wvPeopleTableOpen(win, R.Many.id, false);
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Many.id + "']") ? true : null), 4000, 30), "the page");
            assert.lengthOf(qa(".wv-pp-main [data-wv-pp-fact='link.student'] > .wv-pp-val"), 15, "the page: every name");
            assert.isNull(q(".wv-pp-main .wv-pp-more"));
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) ? true : null), 4000, 30));
        }
    });

    // MJT 2026-12-02, on the pane of a researcher with 293 items -- since the item above, a plain list of up to 100
    // titles, some two or three times (copies in My Library and in group libraries): "This is completely useless.
    // Please find better data to display in a better graphical design." The works, a work's copies once (the fold
    // itself: test/unit/people-works.unit.ts); their span and where they are; a bar per year; the co-authors who
    // appear most often, a researcher of the tab opening their page; the venues and collections; the latest five,
    // "×2" for a work with two copies; Show All in the Items List. Written with the code (no Zotero run on the
    // maintainer's PC that day); the fold's unit tests were the ones watched failing first.
    it("what your libraries hold of them: the works, their years as bars, co-authors, venues, collections, the latest five, Show All", async function () {
        for (const m of ["_wvPeoplePaneWorks", "_wvPeoplePaneShowAll", "_wvPeoplePaneCollection"]) wvT.method(m);
        const made = [], colls = [];
        const sec = () => pane().querySelector("[data-wv-pp-libitems]");
        const show = async (id) => {
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = id;
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === id ? true : null), 4000, 30), "in the pane: " + id);
        };
        const sb = () => { const lv = win.ZoteroPane.libraryView; return /** @type {any} */ (lv && lv.getElement ? lv.getElement("zotero-tb-search") : doc.getElementById("zotero-tb-search")); };
        const backToTab = async () => {
            try { const box = sb(); if (box && box.value) { box.value = ""; await win.ZoteroPane.search(); } } catch (e) {}
            wv._wvPeopleTabOpen(win, {});
            assert.isOk(await wvT.waitFor(() => (root() && rowOf(R.Lohse.id) ? true : null), 8000, 40), "the tab again");
        };
        try {
            R.Works = await wv._wvPeopleCreate("Testworks", "Wanda");
            await wv._wvPeopleSave([R.Works]);
            const X = new Zotero.Collection({ name: "WV-TEST works coll X" });
            await X.saveTx();
            const Y = new Zotero.Collection({ name: "WV-TEST works coll Y" });
            await Y.saveTx();
            colls.push(X, Y);
            const me = { lastName: "Testworks", firstName: "Wanda", creatorType: "author" };
            const carl = { lastName: "Coauthor", firstName: "Carl", creatorType: "author" };
            const bird = { lastName: "Bird", firstName: "James", creatorType: "author" };
            const mk = async (title, date, o) => {
                const it = new Zotero.Item("journalArticle");
                it.setField("title", title);
                it.setField("date", date);
                if (o.doi) it.setField("DOI", o.doi);
                if (o.venue) it.setField("publicationTitle", o.venue);
                it.setCreators([me, ...(o.co || [])]);
                for (const c of o.colls || []) it.addToCollection(c.id);
                await it.saveTx();
                made.push(it);
            };
            // Nine items, seven works: A twice under one DOI, G twice under one title and year. Years 2001 to 2008,
            // none in 2002 and 2007.
            await mk("WV-TEST work A", "2001", { doi: "10.5555/wv-a", co: [carl], venue: "Journal of Testing", colls: [X] });
            await mk("WV-TEST work A (copy)", "2001", { doi: "https://doi.org/10.5555/WV-A", co: [carl], colls: [X] });
            await mk("WV-TEST work B", "2003", { co: [carl, bird], venue: "Journal of Testing" });
            await mk("WV-TEST work C", "2004", { co: [carl], venue: "Testing Letters", colls: [X] });
            await mk("WV-TEST work D", "2005", { co: [bird], venue: "Journal of Testing", colls: [Y] });
            await mk("WV-TEST work E", "2006", { venue: "Testing Letters" });
            await mk("WV-TEST work F", "2008", { co: [carl] });
            await mk("WV-TEST work G", "2008-05-01", {});
            await mk("WV-TEST work G", "2008-05-01", {});
            // The saves armed the index's own rebuild (people.ts _wvPeopleLibWire, LIB_REBUILD_MS = 2 s after the last
            // one), which draws the tab again and so every row of the pane: let it come and go before the pane is read.
            // Landing between the read of the latest works and their second hover, it took that row out of the pane and
            // the card never came (r138g7, r138rc7f Z11 4of6, 2026-12-18).
            await wvT.waitFor(() => (wv._wvPpLibT ? true : null), 3000, 20);
            assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending ? true : null), 8000, 30),
                "the index's own rebuild after the saves is done");
            await wv._wvPeopleLibIndexBuild();
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Works.id) ? true : null), 4000, 30), "in the table");
            await show(R.Works.id);
            assert.isOk(await wvT.waitFor(() => { if (!sec().querySelector("[data-wv-pp-wkhead]")) wv._wvPeoplePaneFill(win); return sec().querySelector("[data-wv-pp-wkhead]") ? true : null; }, 8000, 60), "the works' header");
            // The old list is gone.
            assert.isNull(sec().querySelector(".wv-pp-pane-item"), "no plain list of titles");
            assert.isNull(sec().querySelector("[data-wv-pp-more='items']"), "no \"N more\" titles");
            // 1. The header: the section's title counts the items; the works, their span, where they are.
            assert.strictEqual(txt(sec().querySelector(".wv-pp-sectitle")), "9 items in your libraries");
            assert.deepEqual(Array.from(sec().querySelectorAll("[data-wv-pp-wkhead] > span")).map(txt), ["7 works", "2001–2008", "7 in My Library · 0 in group libraries"]);
            // 2. The chart: a bar per year with works (6), a slot per year of the span (8); a 0-work year a gap; the
            // tooltips; whole pixels; Zotero's accent; the first and last years under it.
            const svg = sec().querySelector("[data-wv-pp-chart] svg");
            assert.isOk(svg, "the chart");
            assert.lengthOf(svg.querySelectorAll(".wv-pp-wbar"), 6, "a bar per year with works");
            const slots = Array.from(svg.querySelectorAll(".wv-pp-wkslot"));
            assert.deepEqual(slots.map((s) => s.getAttribute("data-wv-pp-year")), ["2001", "2002", "2003", "2004", "2005", "2006", "2007", "2008"]);
            assert.deepEqual(slots.map((s) => s.getAttribute("data-wv-pp-n")), ["1", "0", "1", "1", "1", "1", "0", "2"]);
            assert.isNull(slots[1].querySelector(".wv-pp-wbar"), "2002: a gap");
            assert.strictEqual(txt(slots[7].querySelector("title")), "2008: 2 works");
            assert.strictEqual(txt(slots[0].querySelector("title")), "2001: 1 work");
            assert.strictEqual(svg.getAttribute("viewBox"), "0 0 " + svg.getAttribute("width") + " " + svg.getAttribute("height"), "the viewBox is its size");
            assert.isTrue(Number.isInteger(Number(svg.getAttribute("width"))), "whole pixels");
            const bar = svg.querySelector(".wv-pp-wbar");
            // Zotero's accent, as the pane resolves it (light or dark: the variable follows the theme).
            const probe = sec().appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "span"));
            probe.style.color = "var(--color-accent, AccentColor)";
            assert.strictEqual(win.getComputedStyle(bar).fill, win.getComputedStyle(probe).color, "Zotero's accent");
            probe.remove();
            assert.strictEqual(win.getComputedStyle(svg).stroke, "none", "no inherited stroke");
            assert.deepEqual(Array.from(sec().querySelectorAll(".wv-pp-wkaxis > span")).map(txt), ["2001", "2008"]);
            const ch = sec().querySelector("[data-wv-pp-chart]").getBoundingClientRect().height;
            assert.isAtMost(ch, 70, "a compact chart: " + ch);
            // 3. Co-authors: by works shared, the researcher never; Bird is a researcher of the tab: avatar, opens his page.
            const chips = Array.from(sec().querySelectorAll(".wv-pp-cochip"));
            assert.deepEqual(chips.map((c) => [txt(c.querySelector(".wv-pp-coname")), txt(c.querySelector(".wv-pp-cocount"))]), [["Coauthor", "4"], ["Bird", "2"]]);
            assert.isNull(chips[0].querySelector(".wv-pp-avatar"), "not a researcher: no avatar");
            assert.isNull(chips[0].getAttribute("role"), "not a researcher: no click of its own");
            assert.include(chips[0].getAttribute("title"), "Carl Coauthor: 4 works together");
            assert.strictEqual(txt(chips[1].querySelector(".wv-pp-avatar")), "JB", "Bird's initials");
            assert.strictEqual(chips[1].getAttribute("data-wv-pp-person"), R.Bird.id);
            // 4. Venues and collections.
            const rows = (kind) => Array.from(sec().querySelectorAll("[data-wv-pp-wk='" + kind + "'] .wv-pp-wkrow")).map((r) => [txt(r.querySelector(".wv-pp-wkname")), txt(r.querySelector(".wv-pp-wkcount"))]);
            assert.deepEqual(rows("venues"), [["Journal of Testing", "3"], ["Testing Letters", "2"]]);
            assert.deepEqual(rows("collections"), [["WV-TEST works coll X", "2"], ["WV-TEST works coll Y", "1"]]);
            // 5. The latest five, newest first, one line each, G's two copies one row with "×2".
            const latest = Array.from(sec().querySelectorAll(".wv-pp-wklatest"));
            assert.deepEqual(latest.map((r) => txt(r.querySelector(".wv-pp-wkyear")) + " " + txt(r.querySelector(".wv-pp-wktitle"))),
                ["2008 WV-TEST work G", "2008 WV-TEST work F", "2006 WV-TEST work E", "2005 WV-TEST work D", "2004 WV-TEST work C"]);
            assert.strictEqual(txt(latest[0].querySelector(".wv-pp-wkdup")), "×2");
            assert.isNull(latest[1].querySelector(".wv-pp-wkdup"), "one copy: no badge");
            const cs = win.getComputedStyle(latest[0].querySelector(".wv-pp-wktitle"));
            assert.deepEqual([cs.whiteSpace, cs.textOverflow], ["nowrap", "ellipsis"]);
            // MJT 2026-12-02, on an item link's tooltip "zotero://select/library/items/…": "Use the Weavero tooltip".
            // The item's card after the pointer's rest (every copy of the work), no address tooltip.
            const link = latest[0];
            assert.match(link.getAttribute("data-wv-url"), /^zotero:\/\/select\/library\/items\/[A-Z0-9]{8}$/, "the link itself");
            assert.isNull(link.getAttribute("title"), "no address for a tooltip");
            link.dispatchEvent(new win.MouseEvent("mouseenter", { bubbles: false }));
            link.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true }));   // A pointer that enters also moves (the card arms on the first move: lib/hover.ts).
            const card = await wvT.waitFor(() => doc.querySelector("[data-wv-pp-whcard]"), 4000, 30);
            assert.isOk(card, "the item's card");
            assert.isOk(card.querySelector(".wv-refs-card"), "the References card");
            assert.include(txt(card), "WV-TEST work G");
            link.dispatchEvent(new win.MouseEvent("mouseleave", { bubbles: false }));
            assert.isOk(await wvT.waitFor(() => (doc.querySelector("[data-wv-pp-whcard]") ? null : true), 4000, 30), "gone after the pointer leaves");
            // The pane drawn again under an open card (its link is removed, and sends no mouseleave): the card goes with it.
            // The row the pane shows now, read again: a card comes only on a row still in the pane.
            const again = sec().querySelector(".wv-pp-wklatest");
            assert.isOk(again && again.isConnected, "the latest work's row");
            again.dispatchEvent(new win.MouseEvent("mouseenter", { bubbles: false }));
            again.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true }));   // A pointer that enters also moves (the card arms on the first move: lib/hover.ts).
            assert.isOk(await wvT.waitFor(() => doc.querySelector("[data-wv-pp-whcard]"), 4000, 30), "the card again (row in the pane " + again.isConnected + ")");
            wv._wvPeoplePaneFill(win);
            assert.isNull(doc.querySelector("[data-wv-pp-whcard]"), "no card left over a redrawn pane");
            // 6. The button.
            const btn = sec().querySelector("[data-wv-pp-act='show-all']");
            assert.isOk(btn, "Show All in the Items List");
            assert.strictEqual(btn.localName, "button");
            assert.strictEqual(txt(btn), "Show All in the Items List");
            // At the pane's floor (200 px): nothing wider than the pane, the chart within its box.
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 200 }));
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && Math.round(pane().getBoundingClientRect().width) === 200 && pane().getAttribute("data-wv-pp-person") === R.Works.id ? true : null), 4000, 30), "a 200-px pane");
            assert.isOk(await wvT.waitFor(() => (sec() && sec().querySelector("[data-wv-pp-chart] svg") ? true : null), 4000, 30), "the chart at 200 px");
            assert.isAtMost(pane().scrollWidth, pane().clientWidth, "no sideways scroll at 200 px");
            const host = sec().querySelector("[data-wv-pp-chart]");
            assert.isAtMost(Number(host.querySelector("svg").getAttribute("width")), host.clientWidth, "the chart within its box");
            for (const el of sec().querySelectorAll(".wv-pp-wklatest, .wv-pp-wkrow, .wv-pp-cochips, [data-wv-pp-wkhead]")) {
                assert.isAtMost(Math.round(el.getBoundingClientRect().right), Math.round(sec().getBoundingClientRect().right) + 0.5, "within the section: " + el.className);
            }
            // A wider pane: the chart is drawn again at the new width.
            const w200 = Number(host.querySelector("svg").getAttribute("width"));
            Zotero.Prefs.set("weavero.people.pane", JSON.stringify({ w: 420 }));
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => { const s = sec() && sec().querySelector("[data-wv-pp-chart] svg"); return s && Number(s.getAttribute("width")) > w200 ? true : null; }, 4000, 30), "wider at 420 px");
            Zotero.Prefs.clear("weavero.people.pane");
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === R.Works.id && sec() && sec().querySelector("[data-wv-pp-act='show-all']") ? true : null), 4000, 30), "the pane again");
            // Bird's chip opens his page.
            sec().querySelector(".wv-pp-cochip[data-wv-pp-person]").click();
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Bird.id + "']") ? true : null), 4000, 30), "Bird's page");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) ? true : null), 4000, 30));
            await show(R.Works.id);
            // A collection's row: that collection selected in the library tab (Show in Library's path).
            sec().querySelector("[data-wv-pp-wk='collections'] .wv-pp-wkrow").click();
            assert.isOk(await wvT.waitFor(() => {
                try { const ZP = win.ZoteroPane; const r = typeof ZP.getCollectionTreeRows === "function" ? ZP.getCollectionTreeRows()[0] : ZP.getCollectionTreeRow(); return String(win.Zotero_Tabs.selectedType).startsWith("library") && r && r.ref && r.ref.id === X.id ? true : null; } catch (e) { return null; }
            }, 8000, 40), "collection X selected in the library tab");
            await backToTab();
            await show(R.Works.id);
            // Show All: the library tab, My Library (it holds the items), Zotero's quick search on the name; the
            // researchers strip then names them above the list, with Only Theirs.
            // The selected libraries through the plural API: Zotero 11's singular getSelectedLibraryID() THROWS on a
            // beta, dev or source build ("was removed", collectionTree.jsx _requireSingleSelection) -- run pwn3's red.
            const libsSel = () => { const ZP = win.ZoteroPane; return typeof ZP.getSelectedLibraryIDs === "function" ? ZP.getSelectedLibraryIDs() : [ZP.getSelectedLibraryID()]; };
            const state = () => { try { return JSON.stringify({ tab: win.Zotero_Tabs.selectedType, libs: libsSel(), q: sb() && sb().value }); } catch (e) { return String(e); } };
            sec().querySelector("[data-wv-pp-act='show-all']").click();
            assert.isOk(await wvT.waitFor(() => {
                try { const l = libsSel(); return String(win.Zotero_Tabs.selectedType).startsWith("library") && l.length === 1 && l[0] === Zotero.Libraries.userLibraryID && sb() && sb().value === "Testworks" ? true : null; } catch (e) { return null; }
            }, 8000, 40), "the library tab, searched for the name: " + state());
            assert.isOk(await wvT.waitFor(() => (doc.querySelector("#wv-pp-strip .wv-ps-row[data-wv-ps-key='r:" + R.Works.id + "']") ? true : null), 10000, 50), "the strip names the researcher");
            assert.isOk(doc.querySelector("#wv-pp-strip .wv-ps-row[data-wv-ps-key='r:" + R.Works.id + "'] .wv-ps-only"), "with Only Theirs");
            await backToTab();
        }
        finally {
            try { Zotero.Prefs.clear("weavero.people.pane"); } catch (e) {}
            try { const box = sb(); if (box && box.value) { box.value = ""; await win.ZoteroPane.search(); } } catch (e) {}
            for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
            for (const c of colls) { try { await c.eraseTx(); } catch (e) {} }
            try { if (R.Works) await wv._wvPeopleRemove(R.Works.id); delete R.Works; } catch (e) {}
        }
    });

    // Review of 2026-12-02, three of its findings checked in Zotero: (1) the venues are read through Zotero's base
    // fields -- a conference paper's proceedings title, never its publisher; a preprint's repository; a thesis's
    // university; (2) a conference paper with an article's title and year, without its DOI, is another work; (3) a
    // library whose items Zotero has not loaded yet (a group library after a start): no partial summary, but
    // "Loading…", and the pane filled once they are, by itself. The load is stubbed at Weavero's seam
    // (_wvPpLibItemsLoaded / _wvPpLibItemsLoad): the runner has no group library, and Zotero's own library object is
    // never stubbed -- its views wait on it too.
    it("the venues through Zotero's base fields; a conference paper is not the article; a library not loaded yet: Loading…, then the works", async function () {
        for (const m of ["_wvPeoplePaneWorks", "_wvPeoplePaneWorksPending", "_wvPpLibItemsLoaded", "_wvPpLibItemsLoad"]) wvT.method(m);
        const made = [];
        const sec = () => (pane() ? pane().querySelector("[data-wv-pp-libitems]") : null);
        let release = null, open = null;
        try {
            R.Venues = await wv._wvPeopleCreate("Testvenue", "Vera");
            await wv._wvPeopleSave([R.Venues]);
            const me = { lastName: "Testvenue", firstName: "Vera", creatorType: "author" };
            const mk = async (type, title, date, fields) => {
                const it = new Zotero.Item(type);
                it.setField("title", title);
                it.setField("date", date);
                for (const [k, val] of Object.entries(fields || {})) it.setField(k, val);
                it.setCreators(/** @type {any} */ ([me]));
                await it.saveTx();
                made.push(it);
            };
            await mk("conferencePaper", "WV-TEST conf one", "2010", { proceedingsTitle: "Proceedings of Testing", publisher: "Testpub" });
            await mk("conferencePaper", "WV-TEST conf two", "2011", { proceedingsTitle: "Proceedings of Testing" });
            await mk("preprint", "WV-TEST preprint", "2012", { repository: "TestArxiv" });
            await mk("thesis", "WV-TEST thesis", "2013", { university: "Test University" });
            await mk("journalArticle", "WV-TEST same title", "2014", { DOI: "10.5555/wv-same" });
            await mk("conferencePaper", "WV-TEST same title", "2014", {});
            await wv._wvPeopleLibIndexBuild();
            // (3) My Library's items "not loaded": the load waits for the test.
            const userLib = Zotero.Libraries.userLibraryID;
            let loaded = false, asked = 0;
            const gate = new Promise((r) => { open = r; });
            wv._wvPpLibItemsLoaded = (l) => (l === userLib ? loaded : true);
            wv._wvPpLibItemsLoad = () => { asked++; return gate; };
            release = () => { delete wv._wvPpLibItemsLoaded; delete wv._wvPpLibItemsLoad; };
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = R.Venues.id;
            wv._wvPeopleTabRender(win);
            const waiting = await wvT.waitFor(() => {
                const s = sec();
                const el = s && pane().getAttribute("data-wv-pp-person") === R.Venues.id ? s.querySelector("[data-wv-pp-wk='loading']") : null;
                if (!el) wv._wvPeoplePaneFill(win);
                return el;
            }, 8000, 60);
            assert.isOk(waiting, "Loading…");
            assert.strictEqual(txt(waiting), "Loading…");
            assert.strictEqual(txt(sec().querySelector(".wv-pp-sectitle")), "6 items in your libraries", "the index's count stays");
            assert.isNull(sec().querySelector("[data-wv-pp-wkhead]"), "no partial summary");
            assert.isNull(wv._wvPeoplePaneWorks(R.Venues), "nothing read while the library loads");
            wv._wvPeoplePaneFill(win);
            assert.strictEqual(asked, 1, "one load, however often the pane is filled");
            loaded = true;
            open();
            assert.isOk(await wvT.waitFor(() => (sec() && sec().querySelector("[data-wv-pp-wkhead]") ? true : null), 4000, 30), "the works once the items are loaded, the pane filled by itself");
            release();
            release = null;
            // (1) and (2).
            assert.deepEqual(Array.from(sec().querySelectorAll("[data-wv-pp-wkhead] > span")).map(txt), ["6 works", "2010–2014", "6 in My Library · 0 in group libraries"]);
            const rows = Array.from(sec().querySelectorAll("[data-wv-pp-wk='venues'] .wv-pp-wkrow")).map((r) => [txt(r.querySelector(".wv-pp-wkname")), txt(r.querySelector(".wv-pp-wkcount"))]);
            assert.deepEqual(rows, [["Proceedings of Testing", "2"], ["Test University", "1"], ["TestArxiv", "1"]], "proceedings, university, repository; never the publisher");
            const latest = Array.from(sec().querySelectorAll(".wv-pp-wklatest")).map((r) => txt(r.querySelector(".wv-pp-wkyear")) + " " + txt(r.querySelector(".wv-pp-wktitle")));
            assert.deepEqual(latest, ["2014 WV-TEST same title", "2014 WV-TEST same title", "2013 WV-TEST thesis", "2012 WV-TEST preprint", "2011 WV-TEST conf two"]);
            assert.lengthOf(sec().querySelectorAll(".wv-pp-wkdup"), 0, "the article and the conference paper: two works, no ×2");
        }
        finally {
            // The stubbed load let go in every case: a load left pending would hold the next ones.
            if (release) release();
            if (open) open();
            for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
            try { if (R.Venues) await wv._wvPeopleRemove(R.Venues.id); delete R.Venues; } catch (e) {}
        }
    });

    // MJT 2026-12-02: "Is the font size in the researchers tab consistent with the rest of the UI, and
    // adjustable in a similar way?" The same 13 px, but View > Font Size and the density reach registered
    // Zotero.UIProperties roots only, and the tab was none. Its content box is one now (as Zotero registers a
    // library tab's content, elements/libraryView.js), its sizes are shares of Zotero's font size, its rows
    // take the density as Zotero's (virtualized-table.jsx _getRowHeight: 6 px more when comfortable).
    // Last in the file: it closes the tab.
    it("the tab follows Zotero's font size and density: its box a registered UI root while it is open, released when it closes", async function () {
        wvT.method("_wvPeopleUIRoot");
        wvT.method("_wvPeopleTableFontSize");
        const UIP = /** @type {any} */ (Zotero.UIProperties);
        const roots = () => Array.from(UIP._roots).map((r) => { try { return r.deref(); } catch (e) { return null; } }).filter(Boolean);
        const box = () => { const t = wv._wvPeopleTabOf(win); return t ? doc.getElementById(t.id) : null; };
        const px = (el) => parseFloat(win.getComputedStyle(el).fontSize);
        const rowH = () => { const r = q(".wv-pp-table .row"); return r ? Math.round(r.getBoundingClientRect().height) : 0; };
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.checked = new Set();
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Lohse.id) ? true : null), 8000, 40), "the table");
        const b = box();
        assert.isOk(b && b.contains(root()), "the tab's box");
        assert.lengthOf(roots().filter((r) => r === b), 1, "registered, once whatever the redraws");
        // Zotero's size at the start: the document's rem x Zotero's Font Size.
        const rem = parseFloat(win.getComputedStyle(doc.documentElement).fontSize);
        const k0 = Number(Zotero.Prefs.get("fontSize")) || 1;
        assert.closeTo(px(root()), rem * k0, 0.02, "the tab's text is Zotero's size");
        const h0 = rowH();
        assert.isAbove(h0, 0, "a row");
        const textH = Number(wv._wvPeopleTableOf(win)._renderedTextHeight) || 16;
        await wvT.withPref("fontSize", "1.3", async () => {
            await wvT.withPref("uiDensity", "comfortable", async () => {
                // Zotero's own pref observers call UIProperties.setAll() (xpcom/prefs.js): nothing is called here.
                assert.isOk(await wvT.waitFor(() => (root() && Math.abs(px(root()) - rem * 1.3) < 0.02 ? true : null), 4000, 30), "the text follows Font Size: " + (root() && px(root())));
                assert.strictEqual(box().getAttribute("zoteroUIDensity"), "comfortable", "the density on the box");
                // A smaller text keeps its share (the navigation's group title, 0.85 em), an avatar grows with it.
                const head = q(".wv-pp-navhead");
                if (head) assert.closeTo(px(head), rem * 1.3 * 0.85, 0.05, "a small text follows");
                // (A row under the pointer shows its checkbox in the avatar's place: any avatar drawn.)
                const av = qa(".wv-pp-table .row .wv-pp-avatar").find((a) => a.getBoundingClientRect().width > 0);
                assert.isOk(av, "an avatar");
                assert.closeTo(av.getBoundingClientRect().width, 2 * rem * 1.3, 0.6, "the avatar, 2 x the font size");
                // The rows: lib/people-list.ts wvPpRowHeight (its own cases: test/unit/people-list.unit.ts).
                const want = Math.max(Math.round(26 * 1.3) + 4, Math.round(textH * 1.3) + 14) + 6;
                assert.isOk(await wvT.waitFor(() => (rowH() === want ? true : null), 4000, 30), "the rows at 1.3, comfortable: " + rowH() + ", wanted " + want);
                assert.isAbove(want, h0);
                assert.strictEqual(parseFloat(win.getComputedStyle(q(".wv-pp-navitem")).paddingTop), 7, "the navigation rows, comfortable");
            });
        });
        assert.isOk(await wvT.waitFor(() => (root() && Math.abs(px(root()) - rem * k0) < 0.02 && rowH() === h0 ? true : null), 4000, 30), "back with the settings: " + (root() && px(root())) + ", " + rowH());
        assert.lengthOf(roots().filter((r) => r === b), 1, "still once");
        // Released with the tab; a new tab's box is registered in its turn.
        wv._wvPeopleTabClose(win);
        assert.isOk(await wvT.waitFor(() => (roots().includes(b) ? null : true), 4000, 30), "released when the tab closes");
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => (box() && roots().includes(box()) ? true : null), 8000, 40), "a new tab's box registered");
        assert.notStrictEqual(box(), b);
    });
});
