/* global describe, it, before, beforeEach, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The item pane of the Library Overview's page (src/modules/libover-ipane.ts): the Researchers' own pane (people-ipane.ts, people-ipform.ts) with
// this page as its host (people-iphost.ts). What it says with no paper, one, several, and the landmark that is not shown; where it is, its fold and
// its lines, kept; the paper followed when it changes; nothing left behind. The pane itself: test/people-ipane-*.spec.js; the sizes of the frame:
// test/unit/page-frame.unit.ts.
//
// The fixture, invented: a collection of 4 papers; one has an abstract, a tag, a PDF and a note.
describe("Weavero — the item pane of the Library Overview", function () {
    this.timeout(120000);
    let wv, win, coll, pdf, items = [];
    const PAPERS = [["Wv the first ridge", "1911", "Okuwa"], ["Wv slow ridges", "2001", "Okuwa"], ["Wv fast ridges", "2010", "Vexholm"], ["Wv wet ridges", "2020", "Vexholm"]];
    const user = () => Zotero.Libraries.userLibraryID, view = () => /** @type {any} */ (wv._wvLoViewOf(win)), box = () => view().box, $ = (s) => box().querySelector(s), $$ = (s) => Array.from(box().querySelectorAll(s));
    const bare = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").trim(), click = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const ip = () => $(".wv-lo-ip"), q = (s) => ip().querySelector(s), kind = () => ip().getAttribute("data-wv-pp-ip"), said = () => bare((q(".wv-pp-ip-empty") || {}).textContent), title = () => bare((q(".wv-pp-ip-title, .wv-pp-ip-bib") || {}).textContent);
    const secs = () => Array.from(ip().querySelectorAll("collapsible-section")).map((s) => s.getAttribute("data-wv-ip-sec")), icons = () => Array.from(ip().querySelectorAll("[data-wv-ip-nav]")).map((b) => b.getAttribute("data-wv-ip-nav")), toggle = () => q("[data-wv-pp-ip-act='toggle-pane']");
    const R = (s) => (typeof s === "string" ? $(s) : s).getBoundingClientRect(), seen = (el) => !!el && el.getClientRects().length > 0, rows = () => $$(".wv-lo-pvt .row[data-wv-lo-paper]"), row = (i) => rows().find((r) => r.dataset.wvLoPaper === String(items[i].id)), group = (l, n) => $$('.wv-lo-list[data-wv-lo-group="' + l + '"] .wv-lo-row').find((r) => r.querySelector(".wv-lo-name").textContent === n);
    const until = async (f, what, ms = 15000) => assert.isOk(await wvT.waitFor(() => !!f(), ms, 30), what + ": " + JSON.stringify([kind(), said(), title(), secs()]));
    const roomy = async (w, h) => {
        Object.assign(box().style, { minWidth: w + "px", maxWidth: w + "px", minHeight: h - 67 + "px", maxHeight: h - 67 + "px" });
        await until(() => box().clientWidth === w && view().drawn.box === w && Math.abs(view().drawn.body - (h - 108)) < 8, "a page of " + w + " x " + h);
    };
    const pick = async (i, o = {}) => {
        await until(() => row(i), "the row " + i);
        for (const t of ["mousedown", "mouseup"]) row(i).dispatchEvent(new win.MouseEvent(t, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o)));
    };
    const one = async (i) => { await pick(i); await until(() => q(".wv-pp-ip-acts") && ip().getAttribute("data-wv-pp-ip-work") === "item-" + items[i].id, "the paper " + i); };
    const clean = () => ({ layout: "above", dense: false, size: {}, kind: "type", facts: { open: {}, cards: {}, wide: 0 }, pane: { shut: {}, wide: 0, high: 0 } });
    const drag = (h, dx, dy, end = true) => {
        const r = h.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, ev = (t, k, b) => h.dispatchEvent(new win.PointerEvent(t, { bubbles: true, cancelable: true, button: b ? 0 : -1, buttons: 1, pointerId: 1, isPrimary: true, clientX: x + dx * k, clientY: y + dy * k }));
        ev("pointerdown", 0, true);
        for (const k of [0.4, 0.7, 1]) ev("pointermove", k, false);
        if (end) ev("pointerup", 1, true);
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLoOpen", "_wvPeopleIpFill", "_wvPpIfDrop"]) wvT.method(m);
        win = Zotero.getMainWindow();
        coll = new Zotero.Collection({ name: "Wv Overview Pane", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
        for (const [t, date, who] of PAPERS) {
            const it = new Zotero.Item("journalArticle");
            it.setField("title", t);
            it.setField("date", date);
            it.setField("publicationTitle", "Wv Ridge Letters");
            it.setCreators([{ creatorType: "author", lastName: who, firstName: "A." }]);
            it.setCollections([coll.key]);
            if (date === "2010") { it.setField("abstractNote", "An invented abstract. ".repeat(40)); it.addTag("wv ridge"); it.setField("DOI", "10.5555/wv-ridge"); }
            await it.saveTx({ skipSelect: true });
            items.push(it);
        }
        pdf = await wvT.createTestPDFItem("wv-lo-ipane", { parentItemID: items[2].id });
        const note = new Zotero.Item("note");
        note.libraryID = user();
        note.parentItemID = items[2].id;
        note.setNote("<p>Wv a note</p>");
        await note.saveTx();
    });
    beforeEach(async function () {
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
        assert.isOk(await wvT.waitFor(() => !!(view() && box().getAttribute("data-wv-lo-state") === "ready" && $('[data-wv-lo-group="au"]')), 20000, 50), "the page is drawn");
        view().relook(clean());
        await roomy(1909, 965);
        await until(() => rows().length === 4, "the papers");
    });
    after(async function () {
        if (win) wv._wvLoClose(win);
        for (const it of items) if (Zotero.Items.get(it.id)) await it.eraseTx();
        if (coll) await coll.eraseTx();
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json"), { ignoreAbsent: true });
    });

    it("nothing selected: how many papers are in view, the icons greyed; beside the papers, under the facts and the filters", function () {
        assert.deepEqual([kind(), said(), ip().getAttribute("aria-label")], ["none", "4 papers in this view", "Selected paper"]);
        assert.deepEqual(icons(), ["info", "abstract", "files", "colls"]);
        assert.isTrue(ip().querySelectorAll("[data-wv-ip-nav]:not([disabled])").length === 0);
        const p = R(ip()), l = R(".wv-lo-papers"), b = R(".wv-lo-body");
        assert.approximately(p.width, 340, 1);
        assert.approximately(p.right, b.right, 1);
        assert.approximately(p.bottom, b.bottom, 1);
        assert.approximately(p.left - l.right, 14, 1);
        assert.approximately(p.top, l.top, 1);
        click(group("au", "A. Okuwa"));
        assert.strictEqual(said(), "2 papers in this view", "it follows what is chosen");
        view().act({ ...view().saved().st, q: "nothing is called so" });
        assert.strictEqual(said(), "No papers in this view");
        const m = R(q(".wv-pp-ip-empty")), a = R(q(".wv-pp-ip-main"));
        assert.approximately((m.left + m.right) / 2, (a.left + a.right) / 2, 1, "in the middle");
    });

    it("one paper: its head, Open PDF and Show in My Library, its sections and their icons; as Zotero's own pane no Why relevant", async function () {
        await one(2);
        assert.strictEqual(kind(), "lib");
        assert.include(title(), "Wv fast ridges");
        assert.deepEqual(secs(), ["info", "abstract", "files", "colls"]);
        assert.deepEqual(icons(), secs());
        assert.strictEqual(bare(q("[data-wv-pp-ip-act='open']").textContent), Zotero.getString("locate.pdf.label"));
        assert.match(bare(q("[data-wv-pp-ip-act='library']").title), /^Show in .*My Library/);
        assert.lengthOf(ip().querySelectorAll(".wv-pp-ip-child"), 2, "the file and the note");
        assert.deepEqual(Array.from(ip().querySelectorAll(".wv-pp-ip-chip"), (c) => c.textContent), ["Wv Overview Pane", "wv ridge"]);
        assert.isNull(q(".wv-lo-away"));
        // What its buttons do, and for which tab.
        const acts = [], proto = Object.getPrototypeOf(wv);
        wv._wvRefsAct = async (ctx, act, ids) => { acts.push([act, ids[0], ctx.tabID, ctx._window === win]); return true; };
        wv._wvRefsShowInLibrary = async (it) => { acts.push(["library", it.id]); return true; };
        try {
            click(q("[data-wv-pp-ip-act='open']"));
            click(q("[data-wv-pp-ip-act='library']"));
        }
        finally { delete wv._wvRefsAct; delete wv._wvRefsShowInLibrary; }
        assert.isFunction(proto._wvRefsAct);
        assert.deepEqual(acts, [["tab", pdf.id, wv._wvLoTabID(win), true], ["library", items[2].id]]);
        assert.isTrue(wv._wvRefsCanSplit({ wvLib: false, itemID: 0, _window: win, tabID: wv._wvLoTabID(win), type: "pdf" }) || !wv._wvTabSplitOn(), "Split View beside this tab");
        // One without a file.
        await one(0);
        assert.deepEqual([secs(), q("[data-wv-pp-ip-act='open']")], [["info", "colls"], null]);
        // The same one again is not drawn again.
        const head = q(".wv-pp-ip-head");
        click(group("jo", "Wv Ridge Letters"));
        assert.isTrue(q(".wv-pp-ip-head") === head, "the same is not drawn again");
        // Left out by what is chosen; there again, selected.
        click($(".wv-lo-line .wv-chosen-clear"));
        click(group("au", "A. Vexholm"));
        assert.strictEqual(said(), "2 papers in this view");
        click($(".wv-lo-line .wv-chosen-clear"));
        await until(() => title().includes("Wv the first ridge"), "selected again");
    });

    it("several papers: how many; Escape: none", async function () {
        await one(1);
        await pick(3, { ctrlKey: true, metaKey: Zotero.isMac });
        await until(() => kind() === "multi", "two");
        assert.strictEqual(said(), "2 papers selected");
        const t = win.document.getElementById("wv-lo-ptbl");
        t.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        await until(() => said() === "4 papers in this view", "none");
    });

    it("a landmark that is not among the papers shown: the pane shows it and says so, what is chosen stays; closed; another paper takes its place", async function () {
        await until(() => $('[data-wv-lo-at="fact oldest"]'), "the facts");
        await one(2);
        click(group("au", "A. Vexholm"));
        const st = JSON.stringify(view().saved().st), go = () => click($('[data-wv-lo-at="fact oldest"]'));
        go();
        assert.include(title(), "Wv the first ridge");
        assert.strictEqual(bare(q(".wv-lo-away > span").textContent), "Not among the 2 papers shown");
        assert.lengthOf($$(".wv-lo-pvt .row.selected"), 0, "nothing is selected in the list");
        assert.strictEqual(JSON.stringify(view().saved().st), st);
        assert.isAtMost(R(q(".wv-lo-away")).bottom, R(q(".wv-pp-ip-words")).top, "over it");
        click(q(".wv-lo-away > button"));
        assert.strictEqual(said(), "2 papers in this view");
        go();
        await one(3);
        assert.isNull(q(".wv-lo-away"));
        // Into a folded pane it would go unseen.
        click(toggle());
        assert.isFalse(seen(q(".wv-pp-ip-main")));
        go();
        assert.isTrue(seen(q(".wv-lo-away")));
        click($(".wv-lo-line .wv-chosen-clear"));
        await until(() => !q(".wv-lo-away") && title().includes("Wv the first ridge") && $$(".wv-lo-pvt .row.selected").length === 1, "there again: selected");
    });

    it("a landmark asked for, shown again by what is typed: selected, the keys stay in the search field; a click on it gives them to the list", async function () {
        await until(() => $('[data-wv-lo-at="fact oldest"]'), "the facts");
        const field = $("[data-wv-lo='search']"), at = () => win.document.activeElement, picked = () => $$(".wv-lo-pvt .row.selected").map((r) => Number(r.dataset.wvLoPaper));
        const type = async (v, n) => { field.focus(); field.value = v; field.dispatchEvent(new win.InputEvent("input", { bubbles: true })); await until(() => rows().length === n, "typed: " + v); };
        await type("fast", 1);
        click($('[data-wv-lo-at="fact oldest"]'));
        assert.isOk(q(".wv-lo-away"), "fixture: it is not in the list");
        await type("ridge", 4);
        await until(() => picked().join() === String(items[0].id), "selected");
        assert.isTrue(at() === field, "the keys are still in the field, not on " + (at() || {}).outerHTML);
        click($('[data-wv-lo-at="fact oldest"]'));
        await until(() => at() && at().id === "wv-lo-ptbl", "asked for by a click: the list has them");
    });

    it("a choice with Shift begins at the landmark, or at the paper taken along, not where the last one began", async function () {
        const T = () => view().papers.tree, chosen = () => Array.from(T().selection.selected).sort((a, b) => a - b), at = (i) => Number(row(i).id.split("-row-")[1]);
        await until(() => $('[data-wv-lo-at="fact oldest"]'), "the facts");
        T().selection.select(0);
        click($('[data-wv-lo-at="fact oldest"]'));
        assert.deepEqual(chosen(), [at(0)], "fixture: the landmark");
        assert.isAbove(at(0), 1, "fixture: it is not beside the first row");
        T().selection.shiftSelect(at(0) - 1);
        assert.deepEqual(chosen(), [at(0) - 1, at(0)]);
        T().selection.select(0);
        view().papers.pick([items[0].id]);
        T().selection.shiftSelect(at(0) - 1);
        assert.deepEqual(chosen(), [at(0) - 1, at(0)], "taken along");
    });

    it("folded to its icons, for each place of the papers; an icon opens it there; the Researchers' own fold is another", async function () {
        const PREF = "weavero.people.ipaneShut", was = Zotero.Prefs.get(PREF), main = () => q(".wv-pp-ip-main"), list = () => R(".wv-lo-papers").width, wide = list();
        await one(2);
        assert.strictEqual(toggle().getAttribute("aria-expanded"), "true");
        toggle().focus();
        click(toggle());
        assert.deepEqual([seen(main()), toggle().getAttribute("aria-expanded"), win.document.activeElement === toggle()], [false, "false", true]);
        assert.approximately(R(ip()).width, 37, 1);
        assert.approximately(list(), wide + 340 + 14 - 37, 1.5, "the list has the room");
        assert.isFalse(seen($('[data-wv-split="ipane"]')));
        assert.deepEqual(icons(), ["info", "abstract", "files", "colls"], "those of the paper");
        view().relook({ layout: "right" });
        assert.isTrue(seen(main()), "at the right it was not folded");
        click(toggle());
        const p = R(ip());
        assert.approximately(p.height, 37, 1.5, "under the list: a row");
        assert.approximately(p.bottom, R(".wv-lo-body").bottom, 1);
        const at = icons().map((k) => R(q("[data-wv-ip-nav='" + k + "']")));
        for (let i = 1; i < at.length; i++) { assert.isAbove(at[i].left, at[i - 1].right - 1); assert.approximately(at[i].top, at[0].top, 0.5); }
        assert.isAbove(R(toggle()).left, at[3].right, "the button at its end");
        assert.isAtMost(R(toggle()).right, p.right);
        const st = JSON.parse(JSON.stringify(view().saved()));
        assert.deepEqual(st.look.pane, { shut: { above: true, right: true }, wide: 0, high: 0 });
        assert.deepEqual(wvT.lib().wvLo.saved(st).look.pane, st.look.pane, "read back");
        assert.deepEqual(wvT.lib().wvLo.saved({ ...st, look: { ...st.look, pane: { shut: { right: "no", other: true }, wide: -3, high: "x" } } }).look.pane, { shut: {}, wide: 0, high: 0 }, "what is no choice is none");
        click(q("[data-wv-ip-nav='files']"));
        assert.isTrue(seen(main()), "opened by an icon");
        assert.approximately(R(q("[data-wv-ip-sec='files']")).top, R(q(".wv-pp-ip-body")).top, 1.5, "at its section");
        assert.strictEqual(Zotero.Prefs.get(PREF), was);
        view().relook({ layout: "above" });
        assert.isFalse(seen(main()), "below as it was left");
    });

    it("the line before it: beside the papers its width, under them its height; kept for every page; back at a double click", async function () {
        const col = $('[data-wv-split="ipane"]'), line = $('[data-wv-split="ipane-row"]'), W = () => R(ip()).width, H = () => R(ip()).height;
        assert.deepEqual([seen(col), seen(line)], [true, false]);
        drag(col, -120, 0, false);
        assert.approximately(W(), 460, 2, "while it is dragged");
        assert.isOk(await wvT.waitFor(() => Math.abs(R(".wv-lo-ptable").width - R(".wv-lo-papers").width) < 1, 3000, 20));
        col.dispatchEvent(new win.PointerEvent("pointerup", { bubbles: true, button: 0, pointerId: 1 }));
        await until(() => view().saved().look.pane.wide > 0 && Math.abs(W() - 460) < 2, "kept: " + W());
        drag(col, 600, 0);
        await until(() => Math.abs(W() - 260) < 1.5, "never narrower: " + W());
        col.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
        await until(() => Math.abs(W() - 340) < 1.5 && !view().saved().look.pane.wide, "back: " + W());
        view().relook({ layout: "right" });
        assert.deepEqual([seen(col), seen(line)], [false, true]);
        assert.approximately(H(), 220, 1);
        assert.approximately(W(), R(".wv-lo-papers").width, 1, "as wide as the list");
        const list = R(".wv-lo-over").width;
        drag(line, 0, -80);
        await until(() => Math.abs(H() - 300) < 2 && view().saved().look.pane.high > 0, "higher: " + H());
        assert.approximately(R(".wv-lo-over").width, list, 1, "the filters stay as they are");
        line.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
        await until(() => Math.abs(H() - 220) < 1.5, "back: " + H());
        // The line beside the filters is another.
        assert.deepEqual(view().saved().look.size, {});
    });

    it("what scrolls has the scrollbar of Zotero's items list: the facts, the filters, the papers, the item pane", async function () {
        await one(2);
        const theirs = win.document.querySelector(":is(#zotero-items-tree, .zotero-items-tree) .virtualized-table-body"), color = (el) => win.getComputedStyle(el).scrollbarColor;
        assert.isOk(theirs, "fixture: Zotero's items list");
        assert.notStrictEqual(color(theirs), "auto", "fixture: it has a color");
        for (const s of [".wv-lo-facts", ".wv-lo-over", ".wv-lo-ptable .virtualized-table-body", ".wv-pp-ip-body"]) assert.strictEqual(color($(s)), color(theirs), s);
    });

    it("low under the list: the head beside the sections, every icon in sight; under a narrow page it does not fold", async function () {
        view().relook({ layout: "right" });
        await one(2);
        await until(() => q(".wv-pp-ip-main").hasAttribute("data-wv-low"), "low");
        assert.isAtLeast(R(q(".wv-pp-ip-body")).left, R(q(".wv-pp-ip-head")).right - 1);
        await roomy(1280, 720);
        for (const b of ip().querySelectorAll(".wv-pp-ip-navb")) assert.isAtMost(R(b).bottom, R(ip()).bottom, b.title);
        assert.approximately(R(ip()).height, 192, 1);
        view().relook({ layout: "above", pane: { shut: { above: true }, wide: 0, high: 0 } });
        await roomy(740, 900);
        assert.isTrue(seen(q(".wv-pp-ip-main")), "whole, although it is folded in a wider page");
        assert.isFalse(seen(toggle()));
        assert.isTrue(seen(q("[data-wv-ip-nav='info']")));
        assert.isAtLeast(R(ip()).top, R(".wv-lo-papers").bottom - 1);
        assert.isAtLeast(R(".wv-lo-papers").height, 60, "papers are in sight");
        // A table made anew, as when a window made narrower passes the width of two lines a paper, shows the same papers.
        await roomy(740, 620);
        const P = view().papers, was = P.tree;
        P.tree._jsWindow.scrollToRow(1, true);
        assert.strictEqual(P.tree._jsWindow.getFirstVisibleRow(), 1, "fixture: the list scrolls");
        P.mount();
        await until(() => P.tree && P.tree !== was && P.tree._jsWindow.getFirstVisibleRow() === 1, "where it was");
        view().relook({ pane: { shut: {}, wide: 0, high: 0 } });
        await roomy(1000, 800);
        assert.isAbove(R(ip()).left, R(".wv-lo-papers").right, "beside them again");
        for (const s of [".wv-lo-body", ".wv-lo-rest", ".wv-lo-ip"]) assert.isAtMost($(s).scrollWidth, $(s).clientWidth, s);
    });

    it("a change of the paper shown is followed, where the user is in the pane kept; another paper's is not", async function () {
        const it2 = items[2];
        await one(2);
        // Zotero's table takes the keys a moment after the press.
        await until(() => win.document.activeElement && win.document.activeElement.id === "wv-lo-ptbl", "the list has the keys");
        q("[data-wv-ip-nav='colls']").focus();
        const head = q(".wv-pp-ip-head");
        items[0].setField("volume", "7");
        await items[0].saveTx();
        await wvT.sleep(300);   // fixed-wait: nothing comes.
        assert.isTrue(q(".wv-pp-ip-head") === head, "another paper's");
        it2.setField("title", "Wv fast ridges, corrected");
        await it2.saveTx();
        await until(() => title().includes("corrected"), "its title");
        assert.isTrue(win.document.activeElement === q("[data-wv-ip-nav='colls']"), "the keys where they were, not on " + (win.document.activeElement || {}).outerHTML);
        it2.addTag("wv added");
        await it2.saveTx();
        await until(() => /wv added/.test(q("[data-wv-ip-sec='colls']").textContent), "a tag");
        const note = new Zotero.Item("note");
        note.libraryID = user();
        note.parentItemID = it2.id;
        note.setNote("<p>Wv a second note</p>");
        await note.saveTx();
        await until(() => ip().querySelectorAll(".wv-pp-ip-child").length === 3, "a note more");
        await note.eraseTx();
        await until(() => ip().querySelectorAll(".wv-pp-ip-child").length === 2, "and less");
        it2.removeTag("wv added");
        it2.setField("title", "Wv fast ridges");
        await it2.saveTx();
        await until(() => !title().includes("corrected"), "back");
    });

    it("the paper is deleted while it is shown: how many there are, at once; then the list without it", async function () {
        const it = new Zotero.Item("journalArticle");
        it.setField("title", "Wv a ridge that goes");
        it.setField("date", "2021");
        it.setCollections([coll.key]);
        await it.saveTx({ skipSelect: true });
        const P = wvT.lib().WV_LO_PACE, was = { ...P };
        Object.assign(P, { quiet: 100, least: 0, times: 0 });
        try {
            items.push(it);
            await until(() => row(4), "it is read", 30000);
            await one(4);
            it.deleted = true;
            await it.saveTx();
            await until(() => kind() === "none", "binned");
            await until(() => rows().length === 4 && said() === "4 papers in this view", "the list read again", 30000);
        }
        finally { Object.assign(P, was); items.pop(); await it.eraseTx(); }
    });

    /** The libraries read again at once after a change. */
    const soon = async (f) => {
        const P = wvT.lib().WV_LO_PACE, was = { ...P };
        Object.assign(P, { quiet: 100, least: 0, times: 0 });
        try { await f(); }
        finally { Object.assign(P, was); }
    };

    it("two copies of a paper: the one with a PDF opens it; the first copy in the trash, the paper stays selected", async function () {
        const two = [];
        await soon(async () => {
            try {
                for (const n of [0, 1]) {
                    const it = new Zotero.Item("journalArticle");
                    it.setField("title", "Wv twin ridges");
                    it.setField("date", "2022");
                    it.setField("DOI", "10.5555/wv-twin");
                    it.setCollections([coll.key]);
                    await it.saveTx({ skipSelect: true });
                    two.push(it);
                    if (n) await wvT.createTestPDFItem("wv-lo-twin", { parentItemID: it.id });
                }
                const at = (it) => rows().find((r) => r.dataset.wvLoPaper === String(it.id));
                await until(() => at(two[0]) && view().ix.ids.some((l) => l.length === 2) && !(view().ix.flag[view().ix.ids.findIndex((l) => l.length === 2)] & 1), "one paper, with a PDF", 30000);
                for (const t of ["mousedown", "mouseup"]) at(two[0]).dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, view: win }));
                await until(() => title().includes("Wv twin ridges") && q("[data-wv-pp-ip-act='open']"), "Open PDF, of the copy that has one");
                assert.sameMembers(view().papers.copies(), two.map((it) => it.id), "all its copies are kept for another library");
                assert.include(secs(), "files");
                two[0].deleted = true;
                await two[0].saveTx();
                await until(() => at(two[1]) && !at(two[0]), "read again: the other copy", 30000);
                await until(() => at(two[1]).classList.contains("selected") && title().includes("Wv twin ridges"), "still selected, still shown");
            }
            finally { for (const it of two) await it.eraseTx(); }
        });
    });

    it("a copy in a library that is loaded late: once it is, the one with a PDF is shown", async function () {
        await one(0);
        // As the pane asks its host once a group is loaded: the copies in the index's order, the first without a file.
        const P = view().pane, C = view().ctx(), k = C.ix.ids.findIndex((l) => l[0] === items[0].id), I = /** @type {any} */ (Zotero.Items), get = I.get;
        let away = true;
        C.ix = { ...C.ix, ids: C.ix.ids.map((l, i) => (i === k ? [items[0].id, items[2].id] : l)) };
        /** @type {any} */
        let go = null;
        Object.assign(wv, { _wvPpIdsPending: () => [1], _wvPpLibsReady: () => new Promise((ok) => { go = ok; }) });
        I.get = function (id) { if (away && id === items[2].id) throw new Error("not loaded"); return get.apply(this, arguments); };
        try {
            P.draw(C, [k], -1);
            assert.isNull(q("[data-wv-pp-ip-act='open']"), "fixture: the copy without a file");
            away = false;
            go();
            await until(() => q("[data-wv-pp-ip-act='open']") && secs().includes("files"), "Open PDF");
            const head = q(".wv-pp-ip-head");
            P.draw(C, [k], -1);
            assert.isTrue(q(".wv-pp-ip-head") === head, "known now: not drawn once more");
        }
        finally { I.get = get; delete wv._wvPpIdsPending; delete wv._wvPpLibsReady; }
    });

    it("kept while its libraries are read again from nothing; drawn from the index the list is of, never from another", async function () {
        await one(2);
        /** @type {any} */
        const v = view(), ix = v.ix;
        // Between two readings, the new index is there and the list is not drawn from it yet.
        v.ix = { ...ix, ids: ix.ids.slice().reverse() };
        v.pane.old = true;
        try { v.drawPart("pane"); assert.include(title(), "Wv fast ridges"); }
        finally { v.ix = ix; }
        v.ix = v.base = v.got = null;
        v.draw();
        assert.strictEqual(ip().childElementCount, 0, "fixture: emptied");
        v.old = true;
        v.read();
        await until(() => title().includes("Wv fast ridges") && $$(".wv-lo-pvt .row.selected").length === 1, "selected again");
    });

    it("in sight beside the tab in front (Split View), a change is followed there too", async function () {
        await one(1);
        view().front = false;
        try {
            items[1].setField("title", "Wv slow ridges, seen");
            await items[1].saveTx();
            await until(() => title().includes("seen"), "its title");
        }
        finally {
            view().front = true;
            items[1].setField("title", "Wv slow ridges");
            await items[1].saveTx();
        }
    });

    it("the mark of an author with a page: there once they have one, gone with it; a click opens Researchers at them", async function () {
        const mark = () => q(".wv-pp-ip-val .wv-pp-cmark"), Z = win.Zotero_Tabs, back = async () => { Z.select("zotero-pane"); await wvT.sleep(200); wv._wvLoOpen(win, {}); };   // fixed-wait: the other tab is in front.
        await one(2);
        assert.isNull(mark());
        const rec = await wv._wvPeopleCreate("Vexholm", "A."), asked = [];
        try {
            await wv._wvPeopleSave([rec]);
            await back();
            await until(mark, "their mark", 20000);
            wv._wvPeopleTabOpen = (w, o) => { asked.push([w === win, o.personID]); };
            try { click(mark()); }
            finally { delete wv._wvPeopleTabOpen; }
            assert.deepEqual(asked, [[true, rec.id]]);
        }
        finally { await wv._wvPeopleRemove(rec.id); }
        await back();
        await until(() => title().includes("Wv fast ridges") && !mark(), "gone with them", 20000);
    });

    it("the keys: after the × in the list; along a folded row left and right, its toggle last; a pin in every pane", async function () {
        const on = () => win.document.activeElement, key = (k) => on().dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        await until(() => $('[data-wv-lo-at="fact oldest"]'), "the facts");
        click(group("au", "A. Vexholm"));
        click($('[data-wv-lo-at="fact oldest"]'));
        const x = q(".wv-lo-away > button");
        x.focus();
        click(x);
        await until(() => on() && on().id === "wv-lo-ptbl", "in the list");
        await one(2);
        view().relook({ layout: "right", pane: { shut: { right: true }, wide: 0, high: 0 } });
        q("[data-wv-ip-nav='info']").focus();
        const seq = [];
        for (const k of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"]) { key(k); seq.push(on().getAttribute("data-wv-ip-nav") || on().getAttribute("data-wv-pp-ip-act")); }
        assert.deepEqual(seq, ["abstract", "files", "colls", "toggle-pane", "colls"]);
        const PIN = "weavero.people.ipanePin", other = win.document.createElement("div");
        other.className = "wv-pp-ip-nav";
        other.appendChild(win.document.createElement("button")).setAttribute("data-wv-ip-nav", "files");
        const idle = /** @type {any} */ (other.cloneNode(true));
        idle.setAttribute("data-wv-idle", "true");
        box().append(other, idle);
        try {
            q("[data-wv-ip-nav='files']").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 2 }));
            assert.strictEqual(Zotero.Prefs.get(PIN), "files", "fixture: pinned");
            assert.deepEqual([other.firstChild, q("[data-wv-ip-nav='files']"), q("[data-wv-ip-nav='info']")].map((b) => b.hasAttribute("data-wv-pinned")), [true, true, false]);
            assert.isFalse(idle.firstChild.hasAttribute("data-wv-pinned"), "no pin on a greyed icon");
        }
        finally { Zotero.Prefs.clear(PIN); other.remove(); idle.remove(); }
    });

    it("without a title: the words of the list, no number of ours; a graphical abstract asked for by the item's DOI", async function () {
        items[2].setField("title", "");
        const asked = [];
        await soon(async () => {
            try {
                await items[2].saveTx();
                await until(() => view().ix.title[view().ix.ids.findIndex((l) => l[0] === items[2].id)] === "", "read again", 30000);
                Object.assign(wv, { _wvFdOn: () => true, _wvFdByDoi: async (d) => { asked.push(d); return 0; } });
                await one(2);
                assert.strictEqual(title(), bare(row(2).querySelector(".wv-lo-pnone").textContent));
                await until(() => asked.length, "asked");
                assert.strictEqual(asked[0], "10.5555/wv-ridge");
            }
            finally {
                delete wv._wvFdOn;
                delete wv._wvFdByDoi;
                items[2].setField("title", "Wv fast ridges");
                await items[2].saveTx();
            }
        });
    });

    it("a low narrow page: the list keeps half of what they share", async function () {
        await roomy(740, 620);
        await one(2);
        const l = R(".wv-lo-papers").height, p = R(ip()).height;
        assert.isAtMost(p, l + 2, "the pane " + p + ", the list " + l);
        assert.isAtLeast(l, 80, "a paper in sight");
        // Zotero holds every button to 25 px on a Mac (scss/components/_button.scss): whole is as high as that lets it be.
        for (const b of ip().querySelectorAll("[data-wv-ip-nav]")) assert.approximately(R(b).height, Math.min(28, parseFloat(win.getComputedStyle(b).maxHeight) || 28), 0.5, b.title + ": not squashed");
    });

    it("taken along to another window: the papers selected, the landmark that is not shown", async function () {
        await one(2);
        let c = view().carried();
        assert.deepEqual([c.now.sel, c.now.away], [[items[2].id], 0]);
        await pick(0);
        await until(() => title().includes("Wv the first ridge"), "another");
        view().take(c);
        await until(() => title().includes("Wv fast ridges"), "the paper taken along");
        assert.deepEqual(view().now.sel, [], "used once: a table made later begins with none");
        click(group("au", "A. Vexholm"));
        await until(() => $('[data-wv-lo-at="fact oldest"]'), "the facts");
        click($('[data-wv-lo-at="fact oldest"]'));
        c = view().carried();
        view().act({ ...view().saved().st, of: { ...view().saved().st.of, au: { inc: [], exc: [] } } });
        // A new page, as in the other window: it has read nothing yet.
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { carried: c });
        await wvT.waitFor(() => view() && box().getAttribute("data-wv-lo-state") === "ready", 20000, 50);
        await until(() => q(".wv-lo-away") && title().includes("Wv the first ridge"), "the landmark, and what is said of it");
    });

    it("the tab closed: nothing observes, nothing of the pane is left; its rules touch no other pane", async function () {
        await one(2);
        const pane = ip(), P = view().pane, off = [], N = Zotero.Notifier, un = N.unregisterObserver, id = P.watch;
        assert.isOk(id, "it hears of changes");
        assert.isOk(wv._wvPpIfRow(pane), "fixture: the form is there");
        const rules = Array.from(win.document.getElementById("wv-lo-style").sheet.cssRules).map((r) => r.cssText).filter((t) => t.includes("wv-pp-ip"));
        assert.isNotEmpty(rules);
        assert.notInclude(win.document.getElementById("wv-lo-style").textContent, "undefined");
        for (const t of rules) assert.isTrue(t.startsWith("[data-wv-libover]"), t.slice(0, 120));
        N.unregisterObserver = function (x) { off.push(x); return un.call(this, x); };
        try { wv._wvLoClose(win); }
        finally { N.unregisterObserver = un; }
        assert.include(off, id);
        assert.isNull(P.watch);
        assert.isNull(wv._wvPpIfRow(pane));
        assert.strictEqual(pane.childElementCount, 0);
    });
});
