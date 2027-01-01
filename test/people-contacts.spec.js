/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Researchers tab as Google Contacts, step 2 (design approved by MJT 2026-11-25,
// his answers 2026-11-26). Written before the code: every test failed on
// 1.3.0-peoplenet.14 (56bbe3ce).
//   1. the LEFT PANE is "Views + Manage + Browse": the add button, a menu (New
//      Researcher, Build from Followed Authors, Import from a File: the actions,
//      out of the views list since 2026-12-02); the views Researchers / Followed
//      / To check with their counts, the one shown highlighted; "Fix and
//      manage": Suggested links, Duplicates, Sources disagree, Without ORCID
//      (no Export: Weavero has none yet); "Browse by" (people-browse.spec.js).
//      No list of researchers, no sort control, no funnel there any more.
//   2. ONE SEARCH field across the top of the centre, above the table.
//   3. HOVER ACTIONS at a row's right end: the star (follow / unfollow, filled
//      when followed), the pencil (the page in edit mode), ⋮ (the row's menu,
//      also on a right-click).
//   4. CHECKBOXES on the avatars: a checked row stays checked, Shift+click a
//      range; a bar with the count, select all, Follow, Unfollow, Merge (exactly
//      two, the duplicates' merge); Escape clears.
//   5. COLUMNS as Zotero's items list (Zotero's VirtualizedTable): an empty
//      column hidden by default (Country here), a right-click on the titles opens
//      the column menu with a checkmark per column; the choice, the order and the
//      widths kept in weavero.people.columns.
//   6. No "to check" dot after the names.
//   7. The number columns aligned left, as their titles and the other columns.
//   8. The row's actions keep their room at the end of the header and of every
//      row (MJT 2026-11-27, "Reserve ~88 px"): a followed researcher's ★ hid
//      the PhD year whenever the last column was about 66-118 px wide ("20★3").
//      Written before the code: at 70 and 110 px the ★ sat over the year.
//   9. The PhD year never narrower than a four-digit year (MJT 2026-11-27,
//      21:50: in a 1900-px window every year read "1..." in a 33-px column --
//      his widths stored by a resize: Name 369, Institution 560, Papers 244,
//      PhD year 40). Written before the code: failed on 1.3.0-starn1.2.

describe("Weavero — Researchers as Google Contacts: left pane, search, row actions, checkboxes, columns", function () {
    this.timeout(90000);
    let wv, lib, win, doc;
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const rowIndex = (el) => Number(String(el.id).replace(/^.*-row-/, ""));
    const rowEls = () => qa(".wv-pp-table .virtualized-table-body .row[data-wv-pp-person]").sort((a, b) => rowIndex(a) - rowIndex(b));
    const rowIds = () => rowEls().map((r) => r.getAttribute("data-wv-pp-person"));
    const rowOf = (id) => q(".wv-pp-table .row[data-wv-pp-person='" + id + "']");
    const nav = (k) => q(".wv-pp-side [data-wv-pp-nav='" + k + "']");
    const navN = (k) => { const n = nav(k) && nav(k).querySelector(".wv-pp-navn"); return n ? Number(txt(n)) : null; };
    const headKeys = () => qa(".wv-pp-table .virtualized-table-header .cell").map((c) => ["name", "institution", "country", "papersMine", "papersGroups", "papers", "phd", "advisor", "tags"].find((k) => c.classList.contains(k)));
    const cols = () => JSON.parse(String(Zotero.Prefs.get("weavero.people.columns") || "{}"));
    const click = (el, opts) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, opts || {})));
    const sameIds = (want) => JSON.stringify(wv._wvPeopleTableIds(win)) === JSON.stringify(want) && JSON.stringify(rowIds()) === JSON.stringify(want);
    const R = {};
    const L = (fact, value, source, status) => ({ fact, value, source: source || "me", status: status || "chosen" });

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleCreate", "_wvPeopleTableIds", "_wvPeopleTableOf", "_wvPeopleRowMenu",
            "_wvPeopleColMenu", "_wvPeopleColToggle", "_wvPeopleColReset", "_wvPeopleCheck", "_wvPeopleLibIndexBuild"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        // Birrel: Brown, Professor, no PhD year, no ORCID, to check.
        // Lostrel: Twente, Professor, PhD 1992, ORCID.
        // Saubrel: two institutions from two sources (they disagree), no ORCID, to check.
        // Thoranel: QuiLab, Assistant professor, PhD 2009, ORCID, followed.
        // Nobody has a country.
        R.Birrel = await wv._wvPeopleCreate("Birrel", "Jamis");
        R.Birrel.lines.push(L("institution", "Brown University"), L("position", "Professor"));
        R.Birrel.check = true;
        R.Lostrel = await wv._wvPeopleCreate("Lostrel", "Dorvin");
        R.Lostrel.lines.push(L("institution", "University of Twente"), L("position", "Professor"), L("phd.year", "1992"), L("orcid", "0000-0002-0000-0071"));
        R.Saubrel = await wv._wvPeopleCreate("Saubrel", "Aldwin");
        R.Saubrel.lines.push(L("institution", "UC Santa Barbara", "orcid", "confirmed"), L("institution", "University of Maryland", "scholar", "suggested"));
        R.Saubrel.check = true;
        R.Thoranel = await wv._wvPeopleCreate("Thoranel", "Mette-Jane");
        R.Thoranel.lines.push(L("institution", "QuiLab"), L("position", "Assistant professor"), L("phd.year", "2009"), L("orcid", "0000-0002-0000-0072"));
        R.Thoranel.followed = true;
        // A new record is To check (wvPpNewRecord): Lostrel and Thoranel are not.
        R.Lostrel.check = false;
        R.Thoranel.check = false;
        await wv._wvPeopleSave(Object.values(R));
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.view = "table"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 ? true : null), 8000, 40), "the table's four rows");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        for (const id of ["wv-pp-rowmenu", "wv-pp-colmenu", "wv-pp-mergemenu"]) { const p = doc.getElementById(id); if (p) { try { p.hidePopup(); } catch (e) {} } }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("1. the left pane: the views with their counts (Followed with the table's star), Fix and manage, Browse by; no list, no sort, no funnel; the add button in the centre's toolbar", async function () {
        const side = q(".wv-pp-side");
        // MJT 2026-12-20 21:43: "Put the Add Researcher button on top of the center pane, similar format as the
        // library tab": first in the table's toolbar, as New Item in the items toolbar; none in the left pane.
        assert.isNull(side.querySelector("[data-wv-pp-act='add-researcher']"), "no add button in the left pane any more");
        const row = q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow");
        assert.strictEqual(row.firstElementChild.getAttribute("data-wv-pp-act"), "add-researcher", "+ Add a researcher, first in the centre's toolbar");
        assert.isTrue(row.firstElementChild.nextElementSibling.classList.contains("wv-pp-tcount"), "the count after it");
        // MJT 2026-12-20 21:43: "Followed should show the star at the end to illustrate clearly that researchers can
        // be followed from the star in the center pane": the row star's glyph and colour, at the end, after the count.
        const fst = nav("followed").querySelector(".wv-pp-navstar");
        assert.isOk(fst, "Followed: a star");
        assert.strictEqual(fst.querySelector("svg.wv-star > path").getAttribute("fill"), "currentColor", "filled");
        assert.strictEqual(fst.previousElementSibling, nav("followed").querySelector(".wv-pp-navn"), "after the count");
        assert.isNull(fst.nextElementSibling, "at the end");
        assert.closeTo(fst.getBoundingClientRect().top + fst.getBoundingClientRect().height / 2,
            nav("followed").querySelector(".wv-pp-navlab").getBoundingClientRect().top + nav("followed").querySelector(".wv-pp-navlab").getBoundingClientRect().height / 2, 1, "on the name's line, centred");
        const rowStar = q(".wv-pp-table .row .wv-pp-star[aria-pressed='true']");
        assert.isOk(rowStar, "fixture: a followed row's star");
        assert.strictEqual(win.getComputedStyle(fst).color, win.getComputedStyle(rowStar).color, "the colour of a followed row's star");
        assert.strictEqual(fst.querySelector("svg").outerHTML, rowStar.querySelector("svg").outerHTML, "its drawing and size (test/people-star.spec.js)");
        assert.deepEqual(["all", "check", "queue", "dupes", "conflict", "noOrcid"].filter((k) => nav(k).querySelector(".wv-pp-navstar")), [], "on Followed only");
        // Views only (MJT 2026-12-02: "Import a file is put at the same level and same design as the other
        // lines, which is not intuitive and easily induce wrong clicks"): the two builds are entries of the
        // add button's menu. Before the change the list ended on "build" and "import".
        assert.deepEqual(qa(".wv-pp-side [data-wv-pp-nav]").map((b) => b.getAttribute("data-wv-pp-nav")),
            ["all", "followed", "check", "queue", "dupes", "conflict", "noOrcid", "notes"], "the views, in order; no action among them (With notes since rnotes140: test/people-search-modes.spec.js)");
        assert.deepEqual(["all", "followed", "check", "queue", "dupes", "conflict", "noOrcid"].map(navN), [4, 1, 2, 0, 0, 1, 2], "their counts");
        assert.deepEqual(["all", "followed", "check", "conflict", "noOrcid"].map((k) => txt(nav(k).querySelector(".wv-pp-navlab"))),
            ["Researchers", "Followed", "To check", "Sources disagree", "Without ORCID"]);
        assert.isNull(q(".wv-pp-side .wv-pp-nav [data-wv-pp-act='build'], .wv-pp-side .wv-pp-nav [data-wv-pp-act='build-file']"), "no build among the views");
        // The add button: a menu button with its arrow, as Zotero's New Item; its entries in Title Case, each with its id.
        const add = row.querySelector("[data-wv-pp-act='add-researcher']");
        assert.deepEqual([add.localName, add.getAttribute("type"), add.getAttribute("wantdropmarker")], ["toolbarbutton", "menu", "true"], "a menu button");
        assert.isOk(add.querySelector(".toolbarbutton-menu-dropmarker"), "its arrow");
        assert.isOk(add.querySelector(".toolbarbutton-icon"), "its icon");
        // The menu is NOT the button's child (review 2026-12-02): its toolbar is made again at every
        // redraw of the tab -- every save, each step of a build -- and a child menu was destroyed under the
        // pointer. It lives in the window's popup host, built at each opening.
        assert.isNull(add.querySelector("menupopup"), "no menu inside the button");
        wvT.method("_wvPeopleAddMenuOpen");
        const addMenu = () => doc.getElementById("wv-pp-addmenu");
        const openAdd = async () => {
            wv._wvPeopleAddMenuOpen(win);
            return wvT.waitFor(() => { const p = addMenu(); return p && p.state === "open" ? p : null; }, 3000, 30);
        };
        const closeAdd = async () => {
            const p = addMenu();
            if (p) { try { p.hidePopup(); } catch (e) {} }
            assert.isOk(await wvT.waitFor(() => (!addMenu() ? true : null), 3000, 30), "the menu gone once closed");
        };
        const was = wv._wvPpBuild;
        try {
            wv._wvPpBuild = null;
            let menu = await openAdd();
            assert.isOk(menu, "the menu opens");
            assert.isFalse(add.contains(menu), "in the popup host");
            assert.strictEqual(q("[data-wv-pp-act='add-researcher']").getAttribute("open"), "true", "the button pressed while it is open");
            let entries = Array.from(menu.querySelectorAll(":scope > menuitem"));
            assert.deepEqual(entries.map((m) => m.id), ["wv-pp-add-new", "wv-pp-add-build", "wv-pp-add-file"], "the entries, in order");
            assert.deepEqual(entries.map((m) => m.getAttribute("label")), ["New Researcher…", "Build from Followed Authors", "Import from a File…"]);
            for (const m of entries) assert.isAbove(String(m.getAttribute("tooltiptext") || "").length, 10, "what the entry does: " + m.id);
            assert.deepEqual(entries.map((m) => lib.wvBoolAttrOn(m, "disabled")), [false, false, false], "none running: all on");
            // A redraw of the tab while the menu is open (a build's step, a save): the menu stays open, on the new button.
            wv._wvPeopleTabRender(win);
            await wvT.sleep(60);
            assert.strictEqual(addMenu(), menu, "the same menu after a redraw");
            assert.strictEqual(menu.state, "open", "still open after a redraw");
            const add2 = q("[data-wv-pp-act='add-researcher']");
            assert.notStrictEqual(add2, add, "the button was made again");
            assert.strictEqual(add2.getAttribute("open"), "true", "the new button pressed");
            await closeAdd();
            assert.notStrictEqual(q("[data-wv-pp-act='add-researcher']").getAttribute("open"), "true", "the button released at the close");
            // The builds are off while one runs, read at the menu's opening.
            wv._wvPpBuild = { running: true, done: 0, total: 1 };
            menu = await openAdd();
            entries = Array.from(menu.querySelectorAll(":scope > menuitem"));
            assert.deepEqual(entries.map((m) => lib.wvBoolAttrOn(m, "disabled")), [false, true, true], "a build running: the two builds off");
            await closeAdd();
        }
        finally {
            wv._wvPpBuild = was;
            const p = addMenu();
            if (p) { try { p.hidePopup(); } catch (e) {} }
        }
        assert.deepEqual(qa(".wv-pp-side .wv-pp-navhead").map(txt), ["Fix and manage", "Browse by"]);
        assert.deepEqual(qa(".wv-pp-side [data-wv-pp-browse]").map((b) => b.getAttribute("data-wv-pp-browse")), ["institution", "country", "position"]);
        assert.strictEqual(nav("all").getAttribute("aria-current"), "true", "the view shown, highlighted");
        // Gone from the left pane: the list of researchers, the sort, the funnel, the search.
        assert.lengthOf(qa(".wv-pp-side [data-wv-pp-person]"), 0, "no list of researchers");
        assert.isNull(q("[data-wv-pp-sort]"), "no sort control");
        // (The tab's one funnel is at the end of the centre's search since 2026-12-02: test/popups.spec.js.)
        assert.isNull(q(".wv-pp-side [data-wv-pp-funnel], .wv-pp-side .wv-pp-rfunnel"), "no funnel there");
        assert.isNull(q(".wv-pp-side .wv-pp-search"), "no search there");
        // Each view: the table follows, the entry highlighted.
        const view = async (k, want) => {
            nav(k).click();
            assert.isOk(await wvT.waitFor(() => (sameIds(want) && nav(k).getAttribute("aria-current") === "true" ? true : null), 4000, 30), k + ": " + rowIds());
            assert.lengthOf(qa(".wv-pp-side [aria-current='true']"), 1, "one entry highlighted");
        };
        await view("followed", [R.Thoranel.id]);
        await view("check", [R.Birrel.id, R.Saubrel.id]);
        await view("conflict", [R.Saubrel.id]);
        await view("noOrcid", [R.Birrel.id, R.Saubrel.id]);
        // By name, Thoranel (followed) in its place (MJT 2026-12-20: a star moves no row).
        await view("all", [R.Birrel.id, R.Lostrel.id, R.Saubrel.id, R.Thoranel.id]);
        // The screens of their own: the suggested links, the duplicates.
        nav("queue").click();
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-queue]") && nav("queue").getAttribute("aria-current") === "true" ? true : null), 4000, 30), "Suggested links");
        nav("dupes").click();
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-dupesview] .wv-pp-hint") ? true : null), 4000, 30), "Duplicates: none here");
        nav("all").click();
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 ? true : null), 4000, 30));
    });

    // MJT 2026-12-02, on the view "Sources disagree" (the plain table): "I do not see immediately where are the
    // disagreements". In that view the table shows a column Disagreement by itself, right after the name: each fact
    // whose sources disagree, its values and their sources (the text's rule: test/unit/people-conflicts.unit.ts);
    // the row's double-click or Enter opens the page with those values open in place (srcdis140; its edit mode until then;
    // a single click selects the row, as everywhere in the table); the details pane marks the fact on its own row.
    it("1b. Sources disagree: a Disagreement column by itself, each fact with its values and their sources; a double-click opens the page there, a single click never; the pane marks the fact on its row", async function () {
        wvT.method("_wvPeopleDisagreeTexts");
        wvT.method("_wvPeopleDisagreeOpen");
        const head = (k) => q(".wv-pp-table .virtualized-table-header .cell." + k);
        const TEXT = "Institution: UC Santa Barbara ORCID · University of Maryland Google Scholar";
        try {
            assert.isNull(head("disagree"), "not shown in the other views");
            assert.isTrue(wv._wvPeopleColPrefs(win).disagree.hidden, "off by default there");
            nav("conflict").click();
            assert.isOk(await wvT.waitFor(() => (sameIds([R.Saubrel.id]) && head("disagree") ? true : null), 4000, 30), "the column, in its view");
            assert.isTrue(head("name").nextElementSibling.classList.contains("disagree"), "right after the name");
            assert.include(txt(head("disagree")), "Disagreement", "its title");
            const cell = () => rowOf(R.Saubrel.id).querySelector(".cell.disagree");
            assert.strictEqual(txt(cell()), TEXT, "the fact, each value with its source, the shown one first");
            assert.strictEqual(txt({ textContent: cell().getAttribute("title") }), TEXT, "the whole text in its tooltip");
            assert.strictEqual(wv._wvPeopleDisagreeTexts().size, 1, "only the researchers whose sources disagree have a text");
            // The details pane: the facts in conflict first, every value at stake (the fact said on the values' group).
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set(); v.paneSel = R.Saubrel.id;
            wv._wvPeoplePaneFill(win);
            const pane = q(".wv-pp-pane");
            assert.strictEqual(pane.getAttribute("data-wv-pp-person"), R.Saubrel.id, "Saubrel in the pane");
            assert.strictEqual(pane.querySelector("[data-wv-pp-sec]").getAttribute("data-wv-pp-sec"), "facts", "no card of its own over the facts (MJT 2026-12-22 15:02)");
            const field = pane.querySelector("[data-wv-pp-fact='institution']"), mark = field.querySelector(".wv-pp-vmark");
            assert.lengthOf(Array.from(pane.querySelectorAll(".wv-pp-vmark")), 1, "one fact marked");
            assert.strictEqual(txt(mark), "2 values");
            assert.deepEqual(txt({ textContent: mark.getAttribute("title") }).split("\n"), ["2 values: the sources disagree", "UC Santa Barbara (ORCID)", "University of Maryland (Google Scholar)"], "its tooltip: each value with its source");
            assert.strictEqual(mark.getAttribute("aria-expanded"), "false");
            assert.isNull(field.querySelector(".wv-pp-vbox"), "closed");
            mark.click();
            // The value, then its sources apart: a muted, smaller label of its own (MJT 2026-12-20 22:51, "The source
            // should not read in the same format as the data itself").
            const drows = Array.from(field.querySelectorAll(".wv-pp-vbox > .wv-pp-vopt"));
            assert.deepEqual(drows.map((r) => txt(r.querySelector(".wv-pp-vtext"))), ["UC Santa Barbara", "University of Maryland"], "the values alone");
            assert.deepEqual(drows.map((r) => txt(r.querySelector(".wv-pp-vsrc"))), ["ORCID", "Google Scholar"], "each source its own element");
            assert.deepEqual(drows.map((r) => txt(r.querySelector("[data-wv-pp-do='use'] > span:not([aria-hidden])"))), ["Use This", "Use This"], "the choice on each");
            const vt = drows[0].querySelector(".wv-pp-vtext"), vs = drows[0].querySelector(".wv-pp-vsrc");
            assert.isBelow(parseFloat(win.getComputedStyle(vs).fontSize), parseFloat(win.getComputedStyle(vt).fontSize), "smaller");
            assert.notStrictEqual(win.getComputedStyle(vs).color, win.getComputedStyle(vt).color, "muted");
            // Escape closes them, the focus back on the mark.
            drows[1].querySelector("button").focus();
            drows[1].querySelector("button").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
            assert.isNull(field.querySelector(".wv-pp-vbox"), "closed by Escape");
            assert.strictEqual(doc.activeElement, mark, "the focus on the mark");
            // The Facts section under it is the view mode's, as before: the value shown alone.
            assert.deepEqual(Array.from(pane.querySelectorAll("[data-wv-pp-fact='institution'] .wv-pp-val")).map((e) => e.getAttribute("data-value")), ["UC Santa Barbara"]);
            // A researcher without a conflict: no such section.
            v.paneSel = R.Lostrel.id;
            wv._wvPeoplePaneFill(win);
            assert.isNull(q(".wv-pp-pane .wv-pp-vmark"), "none without a conflict");
            // A double-click on the cell, as on any row: the page opens at the double-click, never at its first
            // click. (Review 2026-12-02: a single click opened the page in its edit mode at once, and the second
            // click of a double-click then fell on the page's control under the pointer -- Keep and Reject
            // write at a click.) Every click heard on the page during the sequence is recorded.
            wvT.method("_wvPeopleRowActivate");
            const onPage = [];
            const hear = (e) => { if (e.target && e.target.closest && e.target.closest(".wv-pp-main[data-wv-pp-record]")) onPage.push(e.target.localName); };
            doc.addEventListener("click", hear, true);
            try {
                const cr = cell().getBoundingClientRect();
                const at = { clientX: cr.left + Math.min(20, cr.width / 2), clientY: cr.top + cr.height / 2 };
                // The cell of now at each event: a row is drawn again when its selection changes.
                const press = (type, detail) => cell().dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, detail }, at)));
                for (const type of ["mousedown", "mouseup", "click"]) press(type, 1);
                await wvT.sleep(60);
                assert.isNull(q(".wv-pp-main[data-wv-pp-record]"), "the first click opens no page");
                assert.isOk(rowOf(R.Saubrel.id) && cell(), "the row is still there for the second click");
                // What a second click at that point would hit: the cell itself (when the runner's window is laid out).
                const under = doc.elementFromPoint(at.clientX, at.clientY);
                if (under && cr.width > 0) assert.isTrue(cell() === under || cell().contains(under), "the row is still under the pointer: " + under.localName + "." + under.className);
                for (const type of ["mousedown", "mouseup", "click"]) press(type, 2);
                press("dblclick", 2);
                assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Saubrel.id + "'][data-wv-pp-mode='view']") ? true : null), 4000, 30), "the page at the double-click");
                assert.deepEqual(onPage, [], "no click of the sequence fell on a control of the page");
            }
            finally { doc.removeEventListener("click", hear, true); }
            assert.strictEqual(wv._wvPeopleUtabOf(win), "disagree", "on the tab of the facts to decide");
            assert.lengthOf(qa(".wv-pp-main .wv-pp-decide [data-wv-pp-decide='institution'] .wv-pp-vsrc"), 2, "the fact they are listed for, its sources");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (sameIds([R.Saubrel.id]) ? true : null), 4000, 30), "back in the view");
            // Enter on the row (no cell under a pointer): the same page in this view; in another view the plain page.
            wv._wvPeopleRowActivate(win, R.Saubrel.id, null);
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Saubrel.id + "'][data-wv-pp-mode='view'] [data-wv-pp-decide='institution']") && wv._wvPeopleUtabOf(win) === "disagree" ? true : null), 4000, 30), "Enter in Sources disagree: the same");
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (sameIds([R.Saubrel.id]) ? true : null), 4000, 30), "back again");
            {
                const vv = wv._wvPeopleViewOf(win);
                vv.fix = null; vv.pageEdit = false; vv.pageEditFor = null;
                wv._wvPeopleRowActivate(win, R.Saubrel.id, null);
                assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Saubrel.id + "']") ? true : null), 4000, 30), "the page from another view");
                assert.notStrictEqual(q(".wv-pp-main[data-wv-pp-record]").getAttribute("data-wv-pp-mode"), "edit", "in its view mode there");
                vv.sel = null; vv.fix = "conflict";
                wv._wvPeopleTabRender(win);
                assert.isOk(await wvT.waitFor(() => (sameIds([R.Saubrel.id]) && head("disagree") ? true : null), 4000, 30), "the view again");
            }
            // The user's own choice wins, as for every column: hidden here stays hidden, Restore brings the rule back.
            wv._wvPeopleColToggle(win, "disagree");
            assert.isOk(await wvT.waitFor(() => (!head("disagree") ? true : null), 4000, 30), "hidden by the user");
            wv._wvPeopleColReset(win);
            assert.isOk(await wvT.waitFor(() => (head("disagree") ? true : null), 4000, 30), "the rule again");
            // Another view: the column goes.
            nav("all").click();
            assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 && !head("disagree") ? true : null), 4000, 30), "gone with the view");
        }
        finally {
            try { Zotero.Prefs.clear("weavero.people.columns"); } catch (e) {}
            const v = wv._wvPeopleViewOf(win);
            if (v) { v.sel = null; v.view = "table"; v.fix = null; v.filter = "all"; v.pageEdit = false; v.checked = new Set(); v.paneSel = null; wv._wvPeopleTabRender(win); }
            await wvT.waitFor(() => (rowEls().length === 4 ? true : null), 4000, 30);
        }
    });

    // Merge review 2026-12-04 (trial1202): the details pane's list of the values at stake joined the sources of one
    // value with an ASCII ", ", while the Disagreement column takes the language's own separator
    // (weavero-people-disagree-sep.sources: "、" in Chinese). The words are stubbed with separators of their own,
    // so the check holds in any runner language; a second source of the same value makes the separator show.
    it("1c. the values opened in the pane: each joins its sources with the language's separator, as the column", async function () {
        wvT.method("_wvPeopleDisagreeWords");
        wvT.method("_wvPeoplePaneFill");
        const W = /** @type {any} */ (wv);
        const extra = L("institution", "UC Santa Barbara", "wikidata", "suggested");
        R.Saubrel.lines.push(extra);
        await wv._wvPeopleSave([R.Saubrel]);
        const orig = W._wvPeopleDisagreeWords;
        W._wvPeopleDisagreeWords = function () { const w = orig.call(this); w.sep = { sources: " + ", values: " | ", facts: " ;; " }; return w; };
        const v = wv._wvPeopleViewOf(win);
        try {
            v.checked = new Set(); v.paneSel = R.Saubrel.id;
            wv._wvPeoplePaneFill(win);
            // Open already when the case before left it so: a redraw keeps it.
            const mark = q(".wv-pp-pane [data-wv-pp-fact='institution'] .wv-pp-vmark");
            if (mark.getAttribute("aria-expanded") !== "true") mark.click();
            const vals = qa(".wv-pp-pane [data-wv-pp-fact='institution'] .wv-pp-vopt").map(txt);
            const both = vals.find((t) => t.startsWith("UC Santa Barbara"));
            assert.isOk(both, "UC Santa Barbara's row: " + JSON.stringify(vals));
            assert.include(both, " + ", "its two sources joined by the language's separator: " + both);
            assert.notInclude(both, ", ", "never an ASCII \", \" of its own: " + both);
        }
        finally {
            delete W._wvPeopleDisagreeWords;
            R.Saubrel.lines.splice(R.Saubrel.lines.indexOf(extra), 1);
            await wv._wvPeopleSave([R.Saubrel]);
            v.paneSel = null;
            try { wv._wvPeopleTabRender(win); } catch (e) {}
        }
    });

    // A tab not shown is hidden by an inherited `visibility: hidden` (test/hover-buttons-hidden-pane.spec.js).
    it("1b. another tab: a followed row's star and the buttons of the row under the pointer go with the Researchers tab", function () {
        const ZT = win.Zotero_Tabs, here = ZT.selectedID, IU = /** @type {any} */ (globalThis).InspectorUtils || win.InspectorUtils;
        const star = q(".wv-pp-table .row .wv-pp-star[aria-pressed='true']"), row = star.closest(".row");
        const seen = () => Array.from(row.querySelectorAll(".wv-pp-ract")).filter((b) => win.getComputedStyle(b).visibility === "visible" && b.getBoundingClientRect().width > 0).length;
        assert.strictEqual(seen(), 1, "at rest: the star alone");
        ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id);
        const rest = seen();
        IU.addPseudoClassLock(row, ":hover");
        let over = 0;
        try { over = seen(); ZT.select(here); assert.strictEqual(seen(), row.querySelectorAll(".wv-pp-ract").length, "back, under the pointer: all of them"); }
        finally { IU.removePseudoClassLock(row, ":hover"); ZT.select(here); }
        assert.deepEqual({ rest, over }, { rest: 0, over: 0 }, "drawn over the library");
    });

    it("2. one search field across the top of the centre, above the table, filters it", async function () {
        const s = q(".wv-pp-main .wv-pp-search");
        assert.isOk(s, "the search in the centre");
        // Its name; the placeholder is the search mode's since rnotes140 (test/people-search-modes.spec.js).
        assert.strictEqual(s.getAttribute("aria-label"), "Search researchers");
        assert.isTrue(!!(s.compareDocumentPosition(q(".wv-pp-table")) & win.Node.DOCUMENT_POSITION_FOLLOWING), "above the table");
        s.focus();
        const focusable = doc.activeElement === s;
        s.value = "lostrel";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => (sameIds([R.Lostrel.id]) ? true : null), 4000, 30), "one row: " + rowIds());
        const s2 = q(".wv-pp-main .wv-pp-search");
        // (The runner's window is never raised; where it takes the focus at all.)
        if (focusable) assert.strictEqual(doc.activeElement, s2, "the field keeps the focus while typing");
        s2.value = "";
        s2.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 ? true : null), 4000, 30));
    });

    it("3. the row's actions: the star follows and unfollows (filled when followed), the pencil opens the page in edit mode, ⋮ and a right-click open the row's menu", async function () {
        const star = () => rowOf(R.Lostrel.id).querySelector("[data-wv-pp-ract='follow']");
        assert.deepEqual(Array.from(rowOf(R.Lostrel.id).querySelectorAll(".wv-pp-racts [data-wv-pp-ract]")).map((b) => b.getAttribute("data-wv-pp-ract")), ["follow", "edit", "more"]);
        assert.strictEqual(star().getAttribute("aria-pressed"), "false");
        assert.strictEqual(star().querySelector("svg.wv-star > path").getAttribute("fill"), "none", "the outline");
        assert.strictEqual(star().getAttribute("title"), "Follow");
        const before = rowIds();
        click(star());
        assert.isOk(await wvT.waitFor(() => (R.Lostrel.followed && star() && star().getAttribute("aria-pressed") === "true" ? true : null), 4000, 30), "followed");
        assert.strictEqual(star().querySelector("svg.wv-star > path").getAttribute("fill"), "currentColor", "filled");
        assert.strictEqual(star().getAttribute("title"), "Unfollow");
        assert.isNull(wv._wvPeopleViewOf(win).sel, "the star opens nothing");
        // MJT 2026-12-20 21:40: "The stars to follow should not affect the order driven by the column headers".
        // The table is drawn again by then: the pressed star above is the new row's.
        assert.deepEqual(rowIds(), before, "a star moves no row");
        click(star());
        assert.isOk(await wvT.waitFor(() => (!R.Lostrel.followed && star() && star().getAttribute("aria-pressed") === "false" ? true : null), 4000, 30), "unfollowed");
        // The pencil: the page, its Edit pencil on.
        click(rowOf(R.Birrel.id).querySelector("[data-wv-pp-ract='edit']"));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + R.Birrel.id + "']") ? true : null), 4000, 30), "Birrel's page");
        assert.isOk(q(".wv-pp-main[data-wv-pp-mode='edit'] [data-wv-pp-act='page-done']"), "in edit mode");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 ? true : null), 4000, 30));
        // ⋮: the row's menu.
        click(rowOf(R.Birrel.id).querySelector("[data-wv-pp-ract='more']"));
        let pop = await wvT.waitFor(() => doc.getElementById("wv-pp-rowmenu"), 3000, 30);
        assert.isOk(pop, "the menu");
        assert.deepEqual(Array.from(pop.querySelectorAll("menuitem")).map((m) => m.getAttribute("data-wv-pp-rmenu")), ["open", "edit", "follow", "checked", "refresh", "self", "remove"]);
        try { pop.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !doc.getElementById("wv-pp-rowmenu"), 3000, 30);
        // A right-click on the row: the same menu.
        rowOf(R.Lostrel.id).querySelector(".wv-pp-tnametext").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 200, screenY: 200 }));
        pop = await wvT.waitFor(() => doc.getElementById("wv-pp-rowmenu"), 3000, 30);
        assert.isOk(pop, "on a right-click");
        assert.deepEqual(Array.from(pop.querySelectorAll("menuitem")).map((m) => m.getAttribute("data-wv-pp-rmenu")), ["open", "edit", "follow", "check", "refresh", "self", "remove"]);
        try { pop.hidePopup(); } catch (e) {}
    });

    it("4. checkboxes: check, Shift+click a range, the bar (count, select all, Follow, Unfollow, Merge with two only); Escape clears", async function () {
        const v = wv._wvPeopleViewOf(win);
        const cb = (id) => rowOf(id).querySelector("input.wv-pp-rowcheck");
        const bar = () => q(".wv-pp-selbar");
        const merge = () => bar() && bar().querySelector("[data-wv-pp-bulk='merge']");
        const ids = wv._wvPeopleTableIds(win);
        // By name; Thoranel, followed, in its place (MJT 2026-12-20). Checked below: Birrel and Saubrel.
        assert.deepEqual(ids, [R.Birrel.id, R.Lostrel.id, R.Saubrel.id, R.Thoranel.id]);
        assert.isNull(bar(), "no bar while nothing is checked");
        click(cb(ids[0]));
        assert.isOk(await wvT.waitFor(() => (bar() && rowOf(ids[0]).getAttribute("data-wv-pp-checked") === "true" ? true : null), 4000, 30), "checked, the bar");
        assert.strictEqual(txt(bar().querySelector(".wv-pp-selcount")), "1 selected");
        assert.isTrue(merge().disabled, "Merge needs two");
        assert.isNull(v.sel, "a checkbox opens nothing");
        assert.isOk(q(".wv-pp-table.wv-pp-checking"), "every row shows its checkbox now");
        click(cb(ids[2]), { shiftKey: true });
        assert.isOk(await wvT.waitFor(() => (v.checked.size === 3 ? true : null), 4000, 30), "Shift+click: the range");
        assert.deepEqual(ids.filter((id) => rowOf(id).getAttribute("data-wv-pp-checked") === "true"), ids.slice(0, 3));
        assert.isTrue(merge().disabled, "three: no Merge");
        click(cb(ids[1]));
        assert.isOk(await wvT.waitFor(() => (v.checked.size === 2 ? true : null), 4000, 30), "one unchecked");
        assert.isFalse(merge().disabled, "two: Merge");
        // Follow, Unfollow: both at once.
        click(bar().querySelector("[data-wv-pp-bulk='follow']"));
        assert.isOk(await wvT.waitFor(() => (R.Birrel.followed && R.Saubrel.followed ? true : null), 4000, 30), "followed");
        assert.deepEqual(wv._wvPeopleTableIds(win), ids, "following moves no row");
        click(bar().querySelector("[data-wv-pp-bulk='unfollow']"));
        assert.isOk(await wvT.waitFor(() => (!R.Birrel.followed && !R.Saubrel.followed ? true : null), 4000, 30), "unfollowed");
        assert.isTrue(!!R.Thoranel.followed, "Thoranel, not checked, still followed");
        // Merge: which one to keep, then the duplicates' own merge (its question).
        const asked = [];
        const orig = wv._wvPeopleMergeAsk;
        wv._wvPeopleMergeAsk = (_w, keep, drop) => { asked.push([keep, drop]); };
        try {
            assert.isOk(await wvT.waitFor(() => (merge() && !merge().disabled ? true : null), 4000, 30));
            click(merge());
            const pop = await wvT.waitFor(() => { const p = doc.getElementById("wv-pp-mergemenu"); return p && p.state === "open" ? p : null; }, 3000, 30);
            assert.isOk(pop, "Merge into which one");
            const items = Array.from(pop.querySelectorAll("menuitem"));
            assert.sameMembers(items.map((m) => m.getAttribute("data-wv-pp-keep")), [R.Birrel.id, R.Saubrel.id]);
            items[0].doCommand();
            assert.isOk(await wvT.waitFor(() => (asked.length === 1 ? true : null), 3000, 30), "the merge asked");
            assert.sameMembers(asked[0], [R.Birrel.id, R.Saubrel.id]);
            try { pop.hidePopup(); } catch (e) {}
        }
        finally { wv._wvPeopleMergeAsk = orig; }
        // Select all, then none.
        click(bar().querySelector("input.wv-pp-selall"));
        assert.isOk(await wvT.waitFor(() => (v.checked.size === 4 ? true : null), 4000, 30), "all");
        click(bar().querySelector("input.wv-pp-selall"));
        assert.isOk(await wvT.waitFor(() => (v.checked.size === 0 && !bar() ? true : null), 4000, 30), "none");
        // Ctrl+click a row: checked, not opened.
        click(rowOf(ids[3]).querySelector(".wv-pp-tnametext"), Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
        assert.isOk(await wvT.waitFor(() => (v.checked.size === 1 && v.checked.has(ids[3]) ? true : null), 4000, 30), "Ctrl+click checks");
        assert.isNull(v.sel);
        // Escape on the table clears.
        q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (v.checked.size === 0 && !bar() ? true : null), 4000, 30), "Escape clears");
    });

    it("4b. Remove, somebody come in above while the row's menu is open: the one of the menu goes", async function () {
        const was = rowIds(), prompt = Services.prompt, asked = [], mine = [];
        const add = async (last) => { const r = await wv._wvPeopleCreate(last, "Test"); mine.push(r.id); wv._wvPeopleTabRender(win); return r; };
        const settled = (n) => wvT.waitFor(() => (rowEls().length === n && rowIds().length === n ? true : null), 8000, 40);
        try {
            const doomed = await add("Mobrel");
            assert.isOk(await settled(5), "fixture: a row more");
            const i = rowIds().indexOf(doomed.id);
            rowOf(doomed.id).querySelector(".wv-pp-tnametext").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 200, screenY: 200 }));
            const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-rowmenu"), 3000, 30);
            assert.isOk(pop, "the row's menu");
            await add("Aabrel");
            assert.isOk(await settled(6), "fixture: another row above");
            assert.strictEqual(rowIds().indexOf(doomed.id), i + 1, "fixture: its row one further down");
            // Yes for the one of the menu alone: a fault here removes nobody the next cases need.
            Services.prompt = /** @type {any} */ ({ confirm: (_w, _t, text) => { asked.push(txt({ textContent: text })); return asked[0].includes("Mobrel"); } });
            // The command comes a moment later: the question waited for, or the real one opens and holds the window.
            pop.querySelector("[data-wv-pp-rmenu='remove']").doCommand();
            assert.isOk(await wvT.waitFor(() => (asked.length ? true : null), 5000, 30), "the question is asked");
            assert.isTrue(asked.length === 1 && asked[0].includes("Mobrel"), "asked by the name of the one of the menu: " + asked);
            assert.isOk(await wvT.waitFor(() => (!wv._wvPeopleGetRec(doomed.id) ? true : null), 5000, 30), "it is removed");
            assert.isOk(was.every((id) => wv._wvPeopleGetRec(id)) && wv._wvPeopleGetRec(mine[1]), "and no other");
        }
        finally {
            Services.prompt = prompt;
            const p = doc.getElementById("wv-pp-rowmenu"); if (p) { try { p.hidePopup(); } catch (e) {} }
            for (const id of mine) { try { if (wv._wvPeopleGetRec(id)) await wv._wvPeopleRemove(id); } catch (e) {} }
            wv._wvPeopleTabRender(win);
            await settled(4);
        }
    });

    it("4c. Merge, other rows checked while its menu is open: the two of the menu", async function () {
        const v = wv._wvPeopleViewOf(win), asked = [], orig = wv._wvPeopleMergeAsk, own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleMergeAsk");
        const tick = (id) => click(rowOf(id).querySelector("input.wv-pp-rowcheck"));
        const are = async (ids, why) => assert.isOk(await wvT.waitFor(() => (v.checked.size === ids.length && ids.every((id) => v.checked.has(id)) ? true : null), 4000, 30), "fixture: " + why);
        wv._wvPeopleMergeAsk = (_w, keep, drop) => { asked.push([keep, drop]); };
        try {
            tick(R.Birrel.id); tick(R.Lostrel.id);
            await are([R.Birrel.id, R.Lostrel.id], "two checked");
            const pop = wv._wvPeopleBulkMerge(win, q("#wv-pp-tbl"));
            assert.isOk(pop, "Merge's menu");
            tick(R.Lostrel.id); tick(R.Thoranel.id);
            await are([R.Birrel.id, R.Thoranel.id], "another two");
            pop.querySelector("[data-wv-pp-keep='" + R.Birrel.id + "']").doCommand();
            assert.isOk(await wvT.waitFor(() => (asked.length ? true : null), 5000, 30), "the merge is asked");
            assert.deepEqual(asked, [[R.Birrel.id, R.Lostrel.id]]);
        }
        finally {
            if (own) wv._wvPeopleMergeAsk = orig; else delete wv._wvPeopleMergeAsk;
            const p = doc.getElementById("wv-pp-mergemenu"); if (p) { try { p.hidePopup(); } catch (e) {} }
            for (const id of Array.from(v.checked)) tick(id);
            await are([], "none left");
        }
    });

    it("5. columns: an empty one hidden (Country; In Your Libraries, My Library and Group Libraries, nobody being in the runner's library); the titles' right-click menu lists every column with a checkmark; shown and hidden by the user, kept; order and widths kept", async function () {
        assert.deepEqual(headKeys(), ["name", "institution", "phd"]);
        q(".wv-pp-table .virtualized-table-header").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 220, screenY: 220 }));
        const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-colmenu"), 3000, 30);
        assert.isOk(pop, "the column menu");
        const items = Array.from(pop.querySelectorAll("menuitem[data-wv-pp-colmenu]"));
        const checked = (m) => m.hasAttribute("checked") && m.getAttribute("checked") !== "false";
        assert.deepEqual(items.map((m) => m.getAttribute("data-wv-pp-colmenu") + ":" + checked(m)),
            // Tags (1.3.0-peoplenet.17, test/people-tags.spec.js): hidden until shown. The PhD advisor too (MJT
            // 2026-12-02; test/people-table.spec.js). In Your Libraries, My Library and Group Libraries show once
            // somebody has a paper there (the total since 2026-12-22). Disagreement (MJT 2026-12-02; test 1b):
            // the Sources disagree view's own column, off in the others until the user shows it.
            ["name:true", "disagree:false", "institution:true", "country:false", "papers:false", "papersMine:false", "papersGroups:false", "phd:true", "advisor:false", "tags:false", "reset:false"]);
        assert.deepEqual(["papersMine", "papersGroups", "papers", "advisor"].map((k) => items.find((m) => m.getAttribute("data-wv-pp-colmenu") === k).getAttribute("label")),
            // The columns' own names (libcols140).
            ["My Library", "Group Libraries", "In Your Libraries", "PhD advisor"], "the menu's words");
        assert.strictEqual(items[0].getAttribute("label"), "Name");
        assert.isTrue(items[0].hasAttribute("disabled"), "Name always shows");
        try { pop.hidePopup(); } catch (e) {}
        // Shown by the user: kept as their choice.
        wv._wvPeopleColToggle(win, "country");
        assert.isOk(await wvT.waitFor(() => (headKeys().includes("country") ? true : null), 4000, 30), "Country shown: " + headKeys());
        assert.strictEqual(cols().country.shown, true, "kept in weavero.people.columns");
        wv._wvPeopleColToggle(win, "phd");
        assert.isOk(await wvT.waitFor(() => (!headKeys().includes("phd") ? true : null), 4000, 30), "PhD year hidden: " + headKeys());
        assert.strictEqual(cols().phd.shown, false);
        // The order and a width, as Zotero's table stores them (a title dragged, a border dragged).
        const tree = wv._wvPeopleTableOf(win);
        const at = (k) => tree._getColumns().findIndex((c) => c.dataKey === k);
        tree._columns.setOrder(at("country"), at("institution"));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(["name", "country", "institution"]) ? true : null), 4000, 30), "moved: " + headKeys());
        assert.isBelow(cols().country.ordinal, cols().institution.ordinal, "the order kept");
        tree._columns.onResize({ institution: 260, country: 140 }, true);
        const w = cols().institution.width;
        assert.isAbove(w, 100, "the width kept: " + JSON.stringify(cols()));
        // Drawn again from nothing (the tab closed and opened): all of it back.
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, {});
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(["name", "country", "institution"]) ? true : null), 8000, 40), "after a new start: " + headKeys());
        const t2 = wv._wvPeopleTableOf(win);
        assert.strictEqual(Math.round(t2._getColumns().find((c) => c.dataKey === "institution").width), Math.round(w), "the width");
        // Restore default columns: the automatic rule again.
        wv._wvPeopleColReset(win);
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(["name", "institution", "phd"]) ? true : null), 4000, 30), "reset: " + headKeys());
        assert.notProperty(cols().country || {}, "shown");
    });

    it("6. no dot after the names; 7. the number columns aligned left, as the others", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null;
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 ? true : null), 4000, 30));
        assert.lengthOf(qa(".wv-pp-mark"), 0, "no mark after a name");
        for (const r of rowEls()) assert.notInclude(txt(r.querySelector(".cell.name")), "●", "no dot: " + txt(r));
        assert.isTrue(R.Birrel.check, "Birrel is To check, without a dot");
        // Papers shown for the check, with a value.
        wv._wvPeopleColToggle(win, "papers");
        assert.isOk(await wvT.waitFor(() => (headKeys().includes("papers") ? true : null), 4000, 30));
        const row = rowOf(R.Lostrel.id);
        const align = (el) => win.getComputedStyle(el).textAlign;
        for (const k of ["phd", "papers"]) {
            const cell = row.querySelector(".cell." + k);
            assert.isOk(cell, k);
            assert.include(["start", "left"], align(cell), k + " cells: aligned left");
            assert.strictEqual(align(cell), align(row.querySelector(".cell.institution")), k + ": as the other columns");
        }
        assert.strictEqual(txt(row.querySelector(".cell.phd")), "1992");
        // The year's text starts where its title's does (Zotero's padding, no right alignment).
        const head = q(".wv-pp-table .virtualized-table-header .cell.phd .label");
        const yr = row.querySelector(".cell.phd");
        const rng = doc.createRange();
        rng.selectNodeContents(yr);
        const tx = rng.getBoundingClientRect().left, hx = head.getBoundingClientRect().left;
        assert.isBelow(Math.abs(tx - hx), 12, "the year under its title's start: " + tx + " vs " + hx);
        wv._wvPeopleColReset(win);
    });

    it("8. with the last column narrow (70 px, 110 px), the ★ covers no PhD year: no cell reaches under the row's actions, and the header's and the rows' cells still line up", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 ? true : null), 4000, 30));
        const keys = headKeys();
        assert.strictEqual(keys[keys.length - 1], "phd", "the PhD year is the last column: " + keys);
        const tree = wv._wvPeopleTableOf(win);
        const head = (k) => q(".wv-pp-table .virtualized-table-header .cell." + k);
        const rect = (el) => el.getBoundingClientRect();
        const textRect = (el) => { const rg = doc.createRange(); rg.selectNodeContents(el); return rg.getBoundingClientRect(); };
        const px = (n) => Math.round(n * 10) / 10;
        const frame = () => new Promise((r) => win.requestAnimationFrame(() => r(undefined)));
        try {
            for (const last of [70, 110]) {
                // The columns' room as drawn now (the header's cells fill it), shared so that
                // the last column gets `last` px and the widths add up to the room (nothing
                // to grow or shrink): the middle columns 40 % of the rest, Name what is left.
                // Set as Zotero's own resize sets them (VirtualizedTable's onResize takes the
                // cells' border-box widths).
                const room = keys.reduce((s, k) => s + rect(head(k)).width, 0);
                const mids = keys.slice(1, -1);
                const widths = {};
                for (const k of mids) widths[k] = Math.round((room - last) * 0.4 / mids.length);
                widths[keys[0]] = room - last - mids.reduce((s, k) => s + widths[k], 0);
                widths.phd = last;
                tree._columns.onResize(widths);
                await frame();
                const hp = rect(head("phd"));
                assert.closeTo(hp.width, last, 2, "the PhD year's column at " + last + " px");
                for (const id of [R.Thoranel.id, R.Lostrel.id]) {
                    const row = rowOf(id);
                    const at = id === R.Thoranel.id ? "Thoranel (followed, PhD 2009)" : "Lostrel (PhD 1992)";
                    const yr = row.querySelector(".cell.phd");
                    assert.match(txt(yr), /^\d{4}$/, at + ": a year in the cell");
                    const t = textRect(yr), s = rect(row.querySelector("[data-wv-pp-ract='follow']"));
                    assert.isTrue(t.right <= s.left + 0.5 || t.left >= s.right - 0.5,
                        at + ", last column " + last + " px: the ★ (" + px(s.left) + "-" + px(s.right) + ") over the year (" + px(t.left) + "-" + px(t.right) + ")");
                    // Nothing under the actions box at all (its start padding paints the row's colour too).
                    const acts = rect(row.querySelector(".wv-pp-racts"));
                    for (const k of keys) {
                        const c = rect(row.querySelector(".cell." + k)), h = rect(head(k));
                        assert.isAtMost(c.right, acts.left + 0.5, at + ", " + last + " px: the " + k + " cell ends before the actions (" + px(c.right) + " vs " + px(acts.left) + ")");
                        assert.closeTo(c.left, h.left, 1.5, at + ", " + last + " px: the " + k + " cell starts under its title");
                        assert.closeTo(c.right, h.right, 1.5, at + ", " + last + " px: the " + k + " cell ends under its title");
                    }
                }
            }
        }
        finally {
            wv._wvPeopleColReset(win);
        }
    });

    it("9. the PhD year is never narrower than a four-digit year: with widths like MJT's, every year reads whole, the ★ stays clear of it, the columns stay under their titles; a wider width the user gave stays theirs", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleColReset(win);
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 4 && JSON.stringify(headKeys()) === JSON.stringify(["name", "institution", "phd"]) ? true : null), 4000, 30));
        const tree = wv._wvPeopleTableOf(win);
        const head = (k) => q(".wv-pp-table .virtualized-table-header .cell." + k);
        const rect = (el) => el.getBoundingClientRect();
        const textRect = (el) => { const rg = doc.createRange(); rg.selectNodeContents(el); return rg.getBoundingClientRect(); };
        const px = (n) => Math.round(n * 10) / 10;
        const frame = () => new Promise((r) => win.requestAnimationFrame(() => r(undefined)));
        const check = (what) => {
            for (const id of [R.Thoranel.id, R.Lostrel.id]) {
                const row = rowOf(id);
                const yr = row.querySelector(".cell.phd");
                assert.match(txt(yr), /^\d{4}$/, what + ": a year in the cell");
                assert.isAtMost(yr.scrollWidth, yr.clientWidth, what + ": the year " + txt(yr) + " whole, not cut (" + px(rect(yr).width) + " px wide)");
                const t = textRect(yr), s = rect(row.querySelector("[data-wv-pp-ract='follow']"));
                assert.isTrue(t.right <= s.left + 0.5 || t.left >= s.right - 0.5, what + ": the ★ (" + px(s.left) + "-" + px(s.right) + ") over the year (" + px(t.left) + "-" + px(t.right) + ")");
                for (const k of headKeys()) {
                    const c = rect(row.querySelector(".cell." + k)), h = rect(head(k));
                    assert.closeTo(c.left, h.left, 1.5, what + ": the " + k + " cell starts under its title");
                    assert.closeTo(c.right, h.right, 1.5, what + ": the " + k + " cell ends under its title");
                }
            }
        };
        try {
            // The columns' room as drawn now, and the row's whole width before the
            // actions' room was taken from it.
            const room = headKeys().reduce((s, k) => s + rect(head(k)).width, 0);
            const whole = room + 88;
            // (a) The year column at 40 px (MJT's stored width), the others filling
            // the whole row: the actions' room comes out of every column.
            const name = Math.round((whole - 40) * 0.4);
            tree._columns.onResize({ name, institution: whole - 40 - name, phd: 40 });
            await frame();
            check("the year column at 40 px of a whole row");
            // (b) MJT's own stored widths, Papers shown.
            wv._wvPeopleColToggle(win, "papers");
            assert.isOk(await wvT.waitFor(() => (headKeys().includes("papers") ? true : null), 4000, 30));
            wv._wvPeopleTableOf(win)._columns.onResize({ name: 369, institution: 560, papers: 244, phd: 40 });
            await frame();
            check("MJT's widths (369, 560, 244, 40)");
            wv._wvPeopleColReset(win);
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(["name", "institution", "phd"]) ? true : null), 4000, 30));
            // (c) A year column made wider (121 px of a whole row): its share of the
            // room taken, the rest of it the user's -- wider than the floor.
            const name2 = Math.round((whole - 121) * 0.4);
            wv._wvPeopleTableOf(win)._columns.onResize({ name: name2, institution: whole - 121 - name2, phd: 121 });
            await frame();
            check("the year column at 121 px of a whole row");
            const floor = parseFloat(win.getComputedStyle(head("phd")).minWidth);
            // The measured floor, into the scaffold's log (as the pending tally).
            const note = "[wv-test] PhD year floor: " + floor + " px (a year: " + px(textRect(rowOf(R.Lostrel.id).querySelector(".cell.phd")).width) + " px)";
            try { if (typeof globalThis.debug === "function") globalThis.debug(note); } catch (e) {}
            assert.isAbove(rect(head("phd")).width, floor + 20, "121 px of a whole row: wider than the floor (" + floor + " px)");
            for (const id of [R.Thoranel.id, R.Lostrel.id]) assert.strictEqual(win.getComputedStyle(rowOf(id).querySelector(".cell.phd")).minWidth, floor + "px", "the rows' floor is the header's");
        }
        finally {
            wv._wvPeopleColReset(win);
        }
    });
});
