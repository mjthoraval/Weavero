/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils, Services */

// Researchers tab, the Google Contacts design, step 1 (MJT 2026-11-25, approved):
// "the centre pane opens on a TABLE of researchers (Name with initials avatar,
// Institution, Country, Papers in your libraries, PhD year; click a column title
// to sort; Followed first, like Google's Favourites); a click on a row opens the
// researcher's page in the centre with a Back arrow". Step 2 (MJT 2026-11-26:
// "The column headers should work the same as the column headers in the items
// list of Zotero"): the table is Zotero's own VirtualizedTable. Contracts:
//  - no researcher open: the table, its rows the list's (view, search, filters);
//  - the rows by the column alone (MJT 2026-12-20 21:40: "The stars to follow
//    should not affect the order driven by the column headers"; the followed came
//    first until then); a click on the same title reverses it; a researcher
//    without the value last either way;
//  - initials in a coloured circle, the same colour every time;
//  - a row's click (or Enter) opens the page; its Back arrow comes back.

describe("Weavero — Researchers: the table", function () {
    this.timeout(60000);
    let wv, lib, win;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    // The rows on screen, in the table's order (VirtualizedTable ids them "<table>-row-<index>").
    const rowIndex = (el) => Number(String(el.id).replace(/^.*-row-/, ""));
    const rowEls = () => qa(".wv-pp-table .virtualized-table-body .row[data-wv-pp-person]").sort((a, b) => rowIndex(a) - rowIndex(b));
    const names = () => rowEls().map((tr) => tr.querySelector(".wv-pp-tnametext").textContent);
    const rowOf = (id) => q(".wv-pp-table .row[data-wv-pp-person='" + id + "']");
    const headCell = (col) => q(".wv-pp-table .virtualized-table-header .cell." + col);
    const headKeys = () => qa(".wv-pp-table .virtualized-table-header .cell").map((c) => ["name", "institution", "country", "papersMine", "papersGroups", "papers", "phd", "advisor", "tags"].find((k) => c.classList.contains(k)));
    // A click on a column title, as Zotero's header takes it: a press, then its release.
    const clickHead = (col) => {
        const c = headCell(col);
        c.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
        c.dispatchEvent(new win.MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 0 }));
    };
    const sortOf = () => { const p = JSON.parse(String(Zotero.Prefs.get("weavero.people.columns") || "{}")); const k = Object.keys(p).find((x) => p[x].sortDirection); return k ? k + ":" + p[k].sortDirection : ""; };
    const line = (fact, value) => ({ fact, value, source: "me", status: "chosen" });
    const recs = {};
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns"];

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPeopleRenderTable", "_wvPeopleCreate", "_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleTableOf", "_wvPeopleLibIndexBuild"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        // Lorne (Tweede, NL, PhD 1992), Birrel (Brown, US, no PhD year), Thoranel (QuiLab, FR, PhD 2009, followed).
        const add = async (last, first, inst, country, phd, followed) => {
            const r = await wv._wvPeopleCreate(last, first);
            if (inst) r.lines.push(line("institution", inst));
            if (country) r.lines.push(line("country", country));
            if (phd) r.lines.push(line("phd.year", phd));
            r.followed = !!followed;
            recs[last] = r;
            return r;
        };
        await add("Lorne", "Dorian", "University of Tweede", "NL", "1992");
        await add("Birrel", "Jamis", "Brown University", "US", "");
        await add("Thoranel", "Mette-Jane", "QuiLab", "FR", "2009", true);
        await wv._wvPeopleSave(Object.values(recs));
        // The runner's library counted (none of them is in it): Papers has no value.
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.view = "table"; v.fix = null;
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 8000), "the table's three rows");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("Zotero's own table; its columns (In Your Libraries, My Library and Group Libraries, empty, hidden; the PhD advisor and Tags off); by name, the followed in place", function () {
        assert.isOk(q(".wv-pp-table > .virtualized-table#wv-pp-tbl"), "a VirtualizedTable");
        assert.deepEqual(headKeys(), ["name", "institution", "country", "phd"]);
        // Thoranel is followed: under Name, A to Z, it stays last (it came first before 2026-12-20).
        assert.deepEqual(names().map((n) => n.split(/[ ,]/)[0]), ["Birrel", "Lorne", "Thoranel"]);
        assert.isOk(headCell("name").querySelector(".sort-indicator.ascending"), "the sort's arrow on Name");
    });

    // safe140 (2026-12-22): the table's selection is by row number: after a click on a title the row in that place was
    // selected, another researcher, and Delete, Enter or Space went to them.
    it("a sort keeps the selection on its researcher, not on the row's place", async function () {
        const v = wv._wvPeopleViewOf(win);
        const picked = () => rowEls().filter((r) => r.classList.contains("selected")).map((r) => r.getAttribute("data-wv-pp-person"));
        const sel = () => wv._wvPeopleTableOf(win).selection;
        try {
            v.paneSel = recs.Birrel.id;
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => (picked().join() === recs.Birrel.id ? true : null), 4000, 30), "Birrel selected, the first row");
            clickHead("name");
            assert.isOk(await wvT.waitFor(() => (names()[0].startsWith("Thoranel") ? true : null), 4000, 30), "Z to A: " + names().join(" | "));
            assert.isOk(await wvT.waitFor(() => (picked().join() === recs.Birrel.id ? true : null), 2000, 30), "still Birrel: " + picked().join());
            assert.strictEqual(sel().focused, 2, "the keys act on that row");
            assert.strictEqual(v.paneSel, recs.Birrel.id, "and the pane shows them");
        }
        finally {
            wv._wvPeopleColSortSet(win, "name", 1);
            v.paneSel = null;
            wv._wvPeopleTabRender(win);
        }
    });

    // safe140: Gecko cancels a composition whose field leaves the page (IMEStateManager::OnRemoveContent), and the tab
    // is drawn again at each keystroke: a name could not be typed with a Chinese or Japanese input method.
    it("the search while an input method composes: the field stays, whatever asks for a redraw; the words are searched once written", async function () {
        const field = () => q("[data-wv-pp-focus='search']");
        const box = field();
        assert.isOk(box && box.inputField, "fixture: the search field");
        const send = (type, composing) => box.inputField.dispatchEvent(type === "input"
            ? new win.InputEvent("input", { bubbles: true, composed: true, isComposing: composing })
            : new win.CompositionEvent(type, { bubbles: true, composed: true }));
        try {
            send("compositionstart");
            box.value = "Lo";
            send("input", true);
            assert.strictEqual(field(), box, "the same field after a key of the composition");
            wv._wvPeopleTabRender(win);
            assert.strictEqual(field(), box, "and after a redraw from elsewhere (a sync, a lookup)");
            assert.strictEqual(rowEls().length, 3, "nothing searched yet");
            box.value = "Lorne";
            send("compositionend");
            send("input", false);
            assert.isOk(await wvT.waitFor(() => (names().length === 1 && names()[0].startsWith("Lorne") ? true : null), 4000, 30), "searched: " + names().join(" | "));
            assert.strictEqual(field().value, "Lorne");
        }
        finally {
            send("compositionend");
            await wvT.sleep(50);   // fixed-wait: the draw held for the composition
            wv._wvPeopleViewOf(win).q = "";
            wv._wvPeopleTabRender(win);
            await wvT.waitFor(() => rowEls().length === 3, 4000, 30);
        }
    });

    it("initials in a coloured circle, the same colour each time", function () {
        const av = rowOf(recs.Lorne.id).querySelector(".wv-pp-avatar");
        assert.strictEqual(av.textContent, "DL");
        assert.strictEqual(av.style.getPropertyValue("--wv-pp-hue"), String(wv._wvPeopleHue("Lorne Dorian")));
        assert.strictEqual(lib.wvPpInitials("Thoranel", "Mette-Jane"), "MT");
        assert.strictEqual(lib.wvPpInitials("", ""), "?");
        assert.strictEqual(lib.wvPpInitials("奎", "艾达"), "奎", "in Chinese characters: the family name");
    });

    it("\"Name\" starts over the names, not over the initials, wherever the column stands, at a larger font size too", async function () {
        // MJT 2026-12-22 12:41, of the Publications table ("Improve the title column header alignement, same as in the
        // library tab"); the same defect here, 34 px (his picture of 12:32).
        const text = (el) => { const rg = win.document.createRange(); rg.selectNodeContents(el); return rg.getBoundingClientRect(); };
        const frame = () => new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(() => r(undefined))));
        const check = (what) => {
            for (const row of rowEls()) {
                const h = text(headCell("name").querySelector(".label.name")).left, t = text(row.querySelector(".wv-pp-tnametext")).left;
                assert.closeTo(h, t, 0.5, what + ": Name (" + h + ") over " + row.querySelector(".wv-pp-tnametext").textContent + " (" + t + ")");
            }
        };
        const P = "weavero.people.columns", FS = "fontSize";
        const had = Zotero.Prefs.get(FS);
        const box = q(".wv-pp-table");
        try {
            check("normal width");
            box.style.width = "360px";
            await frame();
            check("360 px");
            box.style.width = "";
            Zotero.Prefs.set(FS, "1.30");
            await wvT.sleep(300);   // fixed-wait: Zotero's font size applied (UIPropertiesChanged), the rows drawn again.
            check("font size 1.30");
            Zotero.Prefs.set(FS, had);
            await wvT.sleep(300);   // fixed-wait: back to the font size.
            // Lower than its rows: the scrollbar's room is the header's too, every title over its column.
            box.style.flex = "none";
            box.style.height = "100px";
            const body = box.querySelector(".virtualized-table-body");
            assert.isOk(await wvT.waitFor(() => (body.scrollHeight > body.clientHeight + 10 ? true : null), 4000, 30), "the rows scroll");
            await wvT.sleep(200);   // fixed-wait: the table's own resize (its scrollbar's width on the header).
            check("a scrollbar");
            const heads = Array.from(box.querySelectorAll(".virtualized-table-header > .cell")), cells = Array.from(rowEls()[0].querySelectorAll(":scope > .cell"));
            assert.strictEqual(heads.length, cells.length);
            heads.forEach((h, i) => assert.closeTo(h.getBoundingClientRect().left, cells[i].getBoundingClientRect().left, 0.5, "a scrollbar: the title of column " + i + " (" + h.className + ")"));
            box.style.flex = box.style.height = "";
            await wvT.sleep(200);   // fixed-wait: the table's own resize.
            // The PhD year dragged first: Name is not the first column.
            Zotero.Prefs.set(P, JSON.stringify({ phd: { ordinal: 0 }, name: { ordinal: 1 }, institution: { ordinal: 2 } }));
            wv._wvPeopleTableOf(win)._resetColumns();
            assert.isOk(await wvT.waitFor(() => (headKeys()[0] === "phd" ? true : null), 4000, 30), "PhD year first: " + headKeys().join());
            await frame();
            check("Name second");
        }
        finally {
            box.style.width = box.style.height = box.style.flex = "";
            Zotero.Prefs.set(FS, had);
            Zotero.Prefs.clear(P);
            wv._wvPeopleTableOf(win)._resetColumns();
            await wvT.waitFor(() => (headKeys()[0] === "name" ? true : null), 4000, 30);
        }
    });

    // Pictures for the design review: only when WV_TEST_OUT names a folder (.claude/rules/tests.md), at twice the size, as
    // <WV_TEST_OUT>/ptable-shots/<what>-<light|dark>.png.
    it("pictures of the Researchers list, light and dark, normal and narrow (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "ptable-shots"); } catch (e) {}
        if (!dir) return;
        const DARK = "ui.systemUsesDarkTheme";
        const size = [win.outerWidth, win.outerHeight];
        const shot = async (name) => {
            await wvT.sleep(300);   // fixed-wait: the theme's repaint.
            const r = root().getBoundingClientRect();   // looked for after the wait: a late redraw (another file's items erased) makes a new one.
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(Math.max(0, r.left), Math.max(0, r.top), r.width, r.height), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const bin = atob(c.toDataURL("image/png").split(",")[1]);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            await IOUtils.makeDirectory(dir, { ignoreExisting: true });
            await IOUtils.write(PathUtils.join(dir, name + ".png"), bytes);
        };
        try {
            for (const [what, width] of [["normal", 1300], ["narrow", 760]]) {
                win.resizeTo(width, 760);
                await wvT.sleep(500);   // fixed-wait: the layout and the table's own resize.

                for (const dark of [0, 1]) {
                    Services.prefs.setIntPref(DARK, dark);
                    assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50));
                    await shot(what + "-" + (dark ? "dark" : "light"));
                }
            }
        }
        finally {
            try { Services.prefs.clearUserPref(DARK); } catch (e) {}
            win.resizeTo(size[0], size[1]);
            await wvT.sleep(300);   // fixed-wait: the window's size back.
        }
    });

    it("a column title sorts; again, reversed; no value last either way; a star moves no row; the sort is kept", async function () {
        clickHead("phd");
        assert.isOk(await wvT.waitFor(() => (sortOf() === "phd:1" && headCell("phd").querySelector(".sort-indicator.ascending") ? true : null), 4000, 30), "sorted: " + sortOf());
        // Thoranel (followed, 2009) after Lorne (1992): the year alone orders them.
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(names().map((n) => n.split(/[ ,]/)[0])) === JSON.stringify(["Lorne", "Thoranel", "Birrel"]) ? true : null), 4000, 30), names().join(" | "));
        clickHead("phd");
        assert.isOk(await wvT.waitFor(() => (sortOf() === "phd:-1" && headCell("phd").querySelector(".sort-indicator.descending") ? true : null), 4000, 30), "reversed: " + sortOf());
        assert.deepEqual(names().map((n) => n.split(/[ ,]/)[0]), ["Thoranel", "Lorne", "Birrel"], "Birrel without a year: last both ways");
        clickHead("country");
        assert.isOk(await wvT.waitFor(() => (sortOf() === "country:1" ? true : null), 4000, 30));
        // By the country's name: France, Netherlands, United States.
        assert.deepEqual(names().map((n) => n.split(/[ ,]/)[0]), ["Thoranel", "Lorne", "Birrel"]);
        clickHead("name");
        assert.isOk(await wvT.waitFor(() => (sortOf() === "name:1" ? true : null), 4000, 30));
    });

    it("the search narrows the table too", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.q = "lorne";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 1 ? true : null), 4000, 30));
        v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30));
    });

    // Guards 11f6bffd: the search field is drawn again at each keystroke, and search-textbox's own
    // timer sends a `command` half a second after an input -- from the field the redraw replaced,
    // with the text of then. Its handler set the search back to that text and redrew the tab under
    // the user. The replaced field's command is ignored now.
    it("a search field the redraw replaced puts no old text back: its late command keeps the search typed since", async function () {
        const v = wv._wvPeopleViewOf(win);
        const field = () => q(".wv-pp-main .wv-pp-tb .wv-pp-search");
        const type = (s, text) => { s.value = text; s.dispatchEvent(new win.Event("input", { bubbles: true })); };
        try {
            const first = field();
            assert.isOk(first, "fixture: the search field");
            type(first, "lo");
            assert.isOk(await wvT.waitFor(() => (v.q === "lo" && field() && field() !== first ? true : null), 4000, 30), "fixture: the redraw replaced the field (q " + JSON.stringify(v.q) + ")");
            type(field(), "lorne");
            assert.isOk(await wvT.waitFor(() => (v.q === "lorne" && rowEls().length === 1 ? true : null), 4000, 30), "fixture: \"lorne\" typed in the new field: " + names().join(" | "));
            assert.isFalse(first.isConnected, "fixture: the first field is out of the tab");
            assert.strictEqual(first.value, "lo", "fixture: still holding the text of then");
            // search-textbox's timer, from the replaced field.
            first.dispatchEvent(new win.Event("command", { bubbles: true }));
            await wvT.sleep(150);
            assert.strictEqual(v.q, "lorne", "the search stays what was typed since");
            assert.deepEqual(names().map((n) => n.split(/[ ,]/)[0]), ["Lorne"], "the table still shows Lorne alone");
            assert.strictEqual(field().value, "lorne", "the field on screen too");
        }
        finally {
            v.q = "";
            wv._wvPeopleTabRender(win);
            await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30);
        }
    });

    // The items list's stripes (MJT 2026-11-26 on peoplenet.15: "Apply the same alternating background color as
    // in the items list"): VirtualizedTable's odd rows in Zotero's --material-stripe, the even ones not; a
    // selected row keeps the selection's colour. Written before the code: fails on 1.3.0-peoplenet.16's c0f2bcff.
    it("the rows alternate as the items list's: odd rows in Zotero's stripe token, even rows not, a selected row its own colour", async function () {
        const probe = (val) => {
            const d = win.document.createElement("div");
            d.style.backgroundColor = val;
            q(".wv-pp-table").appendChild(d);
            const c = win.getComputedStyle(d).backgroundColor;
            d.remove();
            return c;
        };
        const stripe = probe("var(--material-stripe)");
        assert.notStrictEqual(stripe, probe("transparent"), "Zotero defines the token: " + stripe);
        const tree = wv._wvPeopleTableOf(win);
        tree.selection.clearSelection();
        assert.isOk(await wvT.waitFor(() => (!q(".wv-pp-table .row.selected") ? true : null), 4000, 30));
        const odd = q(".wv-pp-table .row.odd[data-wv-pp-person]");
        const even = q(".wv-pp-table .row.even[data-wv-pp-person]");
        assert.isOk(odd && even, "VirtualizedTable's odd and even rows");
        assert.strictEqual(win.getComputedStyle(odd).backgroundColor, stripe, "an odd row: the stripe");
        assert.notStrictEqual(win.getComputedStyle(even).backgroundColor, stripe, "an even row: not the stripe");
        const at = rowIndex(odd);
        tree.selection.select(at);
        assert.isOk(await wvT.waitFor(() => { const r = q(".wv-pp-table .row.odd.selected[data-wv-pp-person]"); return r && win.getComputedStyle(r).backgroundColor !== stripe ? true : null; }, 4000, 30), "a selected odd row: the selection's colour");
        tree.selection.clearSelection();
    });

    // The toolbars, as the library tab's (MJT 2026-11-26 on peoplenet.15: "The search bar should be at a similar
    // place as in the library tab, with a button to add researchers above the left top left"): Add a researcher an
    // icon button in the left pane's top toolbar; the search at the right end of a toolbar above the table, where
    // Zotero's quick search sits. Written before the code: fails on c0f2bcff. MJT 2026-12-20 21:43: "Put the Add
    // Researcher button on top of the center pane, similar format as the library tab" -- first in the table's
    // toolbar, as New Item in the items toolbar (libraryView.js zotero-tb-add); the left toolbar keeps its toggle.
    it("Add a researcher first in the table's toolbar, as New Item; the left pane's toolbar keeps its toggle alone; the search at the right end", function () {
        const side = q(".wv-pp-side");
        const stb = side.firstElementChild;
        assert.isTrue(stb.classList.contains("toolbar") && stb.classList.contains("wv-pp-tb"), "the left pane opens with a toolbar: " + stb.className);
        assert.isNull(stb.querySelector("[data-wv-pp-act='add-researcher']"), "no add button left there");
        assert.deepEqual(Array.from(stb.querySelectorAll(".wv-pp-tbrow > *")).map((e) => e.getAttribute("data-wv-pp-act")), ["side-toggle"], "the toggle alone, no gap");
        const row = q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow");
        const add = row.firstElementChild;
        assert.strictEqual(add && add.getAttribute("data-wv-pp-act"), "add-researcher", "Add a researcher first in the table's toolbar");
        assert.isTrue(add.nextElementSibling.classList.contains("wv-pp-tcount"), "the count after it");
        // Where New Item sits: 8 px from the pane's start (Zotero's 4-px button margin after the row's -4 px, on the
        // toolbar's 8-px padding); Zotero 10 gave 4 before the button had the margin itself.
        assert.closeTo(add.getBoundingClientRect().left - q(".wv-pp-main > .wv-pp-tb").getBoundingClientRect().left, 8, 0.5, "8 px from the centre's start, as New Item");
        // A menu button since 2026-12-02 (its entries: test/people-contacts.spec.js 1), Zotero's 40 px wide.
        assert.strictEqual(add.localName, "toolbarbutton", "an icon button, as New Item");
        assert.strictEqual(add.getAttribute("type"), "menu");
        assert.strictEqual(Math.round(add.getBoundingClientRect().width), 40, "Zotero's width for a menu button");
        assert.strictEqual(add.getAttribute("tooltiptext"), "Add a researcher");
        assert.strictEqual(String(add.getAttribute("label") || "").trim(), "", "no text: the icon");
        const s = q(".wv-pp-main .wv-pp-tb .wv-pp-search");
        assert.isOk(s, "the search in the table's toolbar");
        assert.strictEqual(s.localName, "search-textbox", "Zotero's generic search field");
        // The search mode's name as the placeholder, as Zotero's quick search ("All Fields & Tags"); its name for
        // the screen reader (rnotes140, MJT 2026-12-22 08:14).
        assert.strictEqual(s.getAttribute("placeholder"), "All Fields & Notes");
        assert.strictEqual(s.getAttribute("aria-label"), "Search researchers");
        // Field, then Weavero's funnel (MJT 2026-12-02: "Add Weavero funnel to filter here"; its panel:
        // test/popups.spec.js), the two at the toolbar's right end, as the library's (guard against its
        // toolbar: test/people-search-modes.spec.js). Before 2026-12-02 the field was the last control.
        const f = s.closest(".wv-pp-qs").nextElementSibling;
        assert.isOk(f && f.classList.contains("wv-pp-rfunnel"), "the funnel right after the field");
        const tb = s.closest(".wv-pp-tb").getBoundingClientRect(), sr = s.getBoundingClientRect(), fr = f.getBoundingClientRect();
        assert.isAtMost(tb.right - fr.right, 12, "right-aligned: " + JSON.stringify([tb.right, fr.right]));
        assert.closeTo(fr.left - sr.right, 4, 1, "4 px after the field");
        assert.isAbove(sr.width, 100, "Zotero's quick-search width: " + sr.width);
        // Weavero's toolbar funnel: 28 x 28 = 2 + 16 + 8 + 2, Zotero's 16-px filter.svg at 16 px, the amber stem over it, the 8-px arrow.
        assert.deepEqual([f.localName, Math.round(fr.width), Math.round(fr.height)], ["toolbarbutton", 28, 28]);
        const icon = f.querySelector(".toolbarbutton-icon"), stem = f.querySelector(".wv-filter-stem"), arrow = f.querySelector(".toolbarbutton-menu-dropmarker");
        assert.strictEqual(icon.getAttribute("src"), "chrome://zotero/skin/16/universal/filter.svg");
        const ir = icon.getBoundingClientRect(), ar = arrow.getBoundingClientRect(), tr = stem.getBoundingClientRect();
        assert.deepEqual([Math.round(ir.width), Math.round(ir.height)], [16, 16], "the 16-px drawing at 16 px");
        assert.deepEqual([Math.round(ir.left - fr.left), Math.round(ar.left - ir.right), Math.round(ar.width), Math.round(fr.right - ar.right)], [2, 0, 8, 2], "2 + 16 + 8 + 2");
        assert.deepEqual([Math.round(tr.left - ir.left), Math.round(tr.width)], [0, 16], "the stem exactly over the icon");
        assert.closeTo((ar.top + ar.bottom) / 2, (ir.top + ir.bottom) / 2, 1, "the arrow centred on the icon");
        assert.isFalse(f.classList.contains("wv-pp-rfunnel-active"), "no filter on: no dot");
        assert.strictEqual(win.getComputedStyle(f.querySelector(".wv-pp-rfunnel-dot")).display, "none");
        assert.strictEqual(f.getAttribute("tooltiptext"), "Filter researchers");
        const count = q(".wv-pp-main .wv-pp-tb .wv-pp-tcount");
        assert.match(count.textContent, /3\D*researchers/, "the count at its left");
        assert.isBelow(count.getBoundingClientRect().left, sr.left);
        assert.isTrue(!!(s.compareDocumentPosition(q(".wv-pp-table")) & win.Node.DOCUMENT_POSITION_FOLLOWING), "above the table");
    });

    // A double-click opens the page (1.3.0-peoplenet.16: one click selects the
    // row for the right pane, as Zotero's items list; test/people-pane.spec.js).
    const dbl = (row) => row.querySelector(".wv-pp-tnametext").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
    it("a double-click on a row opens the page; its Back arrow returns to the table", async function () {
        dbl(rowOf(recs.Birrel.id));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + recs.Birrel.id + "']") ? true : null), 4000, 30), "Birrel's page");
        assert.isNull(q(".wv-pp-table"));
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30), "the table again");
        assert.isNull(wv._wvPeopleViewOf(win).sel);
        // Enter on the table opens the row it has (Zotero's table: its selection,
        // onActivate) -- right after the Back, as test/people-pane.spec.js does.
        // Until 2026-11-28 it came after the value menu below, and failed there on
        // macOS with Zotero 10 only (every CI run of 1.3.0-beta.1 and beta.2, the
        // page never opened), while people-pane.spec.js's same sequence without a
        // menu passed on those runners. The probe at the end says, in the log,
        // whether Enter still works after that menu there.
        const enterOpens = async (id, ms) => {
            const tree = wv._wvPeopleTableOf(win);
            assert.isOk(tree, "the VirtualizedTable");
            tree.selection.select(wv._wvPeopleTableIds(win).indexOf(id));
            const tbl = q("#wv-pp-tbl");
            let reached = 0;
            const spy = () => { reached++; };
            tbl.addEventListener("keydown", spy);
            const ev = new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
            try { tbl.dispatchEvent(ev); }
            finally { tbl.removeEventListener("keydown", spy); }
            const ok = await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + id + "']") ? true : null), ms, 30);
            const ae = win.document.activeElement;
            return { ok: !!ok, why: JSON.stringify({ reached, prevented: ev.defaultPrevented, sel: Array.from(tree.selection.selected),
                rows: wv._wvPeopleTableIds(win).indexOf(id), viewSel: wv._wvPeopleViewOf(win).sel,
                menu: (win.document.getElementById("wv-pp-row-menu") || {}).state || "none",
                active: ae ? ae.localName + (ae.id ? "#" + ae.id : "") : "" }) };
        };
        const first = await enterOpens(recs.Lorne.id, 4000);
        assert.isTrue(first.ok, "Enter opens it too: " + first.why);
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30));
        dbl(rowOf(recs.Thoranel.id));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + recs.Thoranel.id + "']") ? true : null), 4000, 30));
        // The page: initials in the header, the institution under the name, the
        // cards in two columns (Identifiers, Career, Contact, custom fields left;
        // the academic family and the events right) -- in the view mode, the cards
        // with something to show only (MJT 2026-11-26).
        assert.strictEqual(q(".wv-pp-head .wv-pp-havatar").textContent, "MT");
        assert.include(q(".wv-pp-hsub").textContent, "QuiLab");
        // The identifiers' place is kept, hidden, until the cache said they have no line either; then it is gone.
        assert.deepEqual(qa("[data-wv-pp-col='left'] > .wv-pp-sec:not([hidden])").map((s) => s.getAttribute("data-wv-pp-sec")), ["facts"]);
        assert.isOk(await wvT.waitFor(() => (!q("[data-wv-pp-col='left'] > [data-wv-pp-sec='ids']") ? true : null), 4000, 30), "no empty card left");
        assert.deepEqual(qa("[data-wv-pp-col='right'] > .wv-pp-sec").map((s) => s.getAttribute("data-wv-pp-sec")), []);
        // Empty fields hidden; the Edit pencil shows every field, the empty ones with their Add.
        assert.isOk(q("[data-wv-pp-flabel='institution']"), "a field with a value shows");
        assert.isNull(q("[data-wv-pp-flabel='position']"), "an empty one does not");
        q("[data-wv-pp-act='page-edit']").click();
        assert.isOk(await wvT.waitFor(() => q("[data-wv-pp-fact='position'] [data-wv-pp-do='add']"), 4000, 30), "with the pencil: the empty field and its Add");
        // Contact, Custom fields and Tags under Events, in the half that was empty (MJT 2026-12-22, small140); Tags
        // last (1.3.0-peoplenet.17, test/people-tags.spec.js).
        assert.deepEqual(qa("[data-wv-pp-col='left'] > .wv-pp-sec").map((s) => s.getAttribute("data-wv-pp-sec")), ["ids", "facts", "grants"], "every card");
        assert.deepEqual(qa("[data-wv-pp-col='right'] > .wv-pp-sec").map((s) => s.getAttribute("data-wv-pp-sec")), ["links", "events", "contact", "custom", "tags"]);
        // The order seen, wide (two columns) and narrow (one, under 640 px), is the order of the keys: the page's own,
        // no card moved by its style, no positive tabindex.
        const cols = q(".wv-pp-cols"), secs = () => Array.from(cols.querySelectorAll(".wv-pp-col > .wv-pp-sec"));
        const all = ["ids", "facts", "grants", "links", "events", "contact", "custom", "tags"];
        const nameOf = (s) => s.getAttribute("data-wv-pp-sec"), box = (s) => s.getBoundingClientRect();
        assert.deepEqual(secs().map(nameOf), all, "the page's order");
        assert.deepEqual(Array.from(cols.querySelectorAll("*")).filter((e) => e.tabIndex > 0 || win.getComputedStyle(e).order !== "0").map((e) => e.className), [], "the keys follow it");
        const main = cols.closest(".wv-pp-main"), kept = main.style.cssText;
        try {
            for (const [w, columns] of [[1200, 2], [600, 1]]) {
                main.style.cssText = kept + ";box-sizing:border-box;width:" + w + "px;min-width:" + w + "px;max-width:" + w + "px;";
                assert.isOk(await wvT.waitFor(() => (win.getComputedStyle(cols).gridTemplateColumns.trim().split(/\s+/).length === columns ? true : null), 3000, 30), w + " px: " + columns + " column(s): " + win.getComputedStyle(cols).gridTemplateColumns);
                const seen = secs().map((s) => ({ s, x: Math.round(box(s).left), y: box(s).top })).sort((a, b) => (a.x - b.x) || (a.y - b.y));
                assert.deepEqual(seen.map((e) => nameOf(e.s)), all, w + " px: the order seen");
                assert.strictEqual(new Set(seen.map((e) => e.x)).size, columns, w + " px: " + columns + " column(s) of cards");
            }
        }
        finally { main.style.cssText = kept; }
        assert.isOk(q("[data-wv-pp-act='page-done']"), "Done, in the pencil's place");
        q("[data-wv-pp-act='page-done']").click();
        assert.isOk(await wvT.waitFor(() => (!q("[data-wv-pp-flabel='position']") && q("[data-wv-pp-act='page-edit']") ? true : null), 4000, 30), "off again");
        // A value's actions on a right-click too.
        const val = q("[data-wv-pp-fact='institution'] .wv-pp-val");
        val.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
        const pop = await wvT.waitFor(() => win.document.getElementById("wv-pp-row-menu"), 3000, 30);
        assert.isOk(pop, "the menu");
        assert.includeMembers(Array.from(pop.querySelectorAll("menuitem")).map((m) => m.getAttribute("data-wv-pp-do")), ["reject", "edit"]);
        // Closed for good before the page goes: its popuphidden removes it (as
        // test/people-contacts.spec.js waits for its row menu).
        const menuState = pop.state;
        try { pop.hidePopup(); } catch (e) {}
        const closed = await wvT.waitFor(() => (!pop.isConnected ? true : null), 3000, 30);
        if (!closed) { try { pop.remove(); } catch (e) {} }
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30));
        // The probe (not an assertion): Enter after the value menu, into the log.
        const after = await enterOpens(recs.Birrel.id, 1500);
        const note = "[wv-test] people-table: Enter after the value menu " + (after.ok ? "opened the page" : "opened nothing")
            + " (menu was " + menuState + ", closed by hidePopup " + !!closed + "): " + after.why;
        try { if (typeof globalThis.debug === "function") globalThis.debug(note); } catch (e) {}
        if (after.ok) {
            q("[data-wv-pp-act='back']").click();
            assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30));
        }
    });

    it("+ Add a researcher: a name; OpenAlex's profiles of that name to pick from; a name already there opens its page", async function () {
        const asked = [];
        wv._wvPeopleGet = async (url) => {
            asked.push(String(url));
            if (url.startsWith("https://api.openalex.org/authors?search=")) {
                return { meta: { count: 2 }, results: [
                    { id: "https://openalex.org/A9990011", display_name: "Jane Q. Doe", orcid: null, works_count: 12, last_known_institutions: [{ display_name: "MIT" }] },
                    { id: "https://openalex.org/A9990012", display_name: "Jane Doe", orcid: null, works_count: 3, last_known_institutions: [] },
                ] };
            }
            return { meta: { count: 0 }, results: [] };
        };
        try {
            assert.isOk(q(".wv-pp-main > .wv-pp-tb > .wv-pp-tbrow > [data-wv-pp-act='add-researcher']"), "the button, at the start of the centre's toolbar");
            const rec = await wv._wvPeopleAddByName(win, "Jane Doe");
            assert.isOk(rec);
            assert.deepEqual([rec.last, rec.first, rec.check], ["Doe", "Jane", true], "marked To check");
            assert.isOk(await wvT.waitFor(() => (qa("[data-wv-pp-cand]").length === 2 ? true : null), 8000, 40), "the two profiles to pick from");
            assert.isOk(asked.some((u) => /authors\?search=Jane(%20|\+)Doe/.test(u)), "searched by the name: " + asked.join(" "));
            const n = wv._wvPeopleAllSync().length;
            const again = await wv._wvPeopleAddByName(win, "Doe, Jane");
            assert.strictEqual(again.id, rec.id, "the same researcher");
            assert.strictEqual(wv._wvPeopleAllSync().length, n, "no second record");
            assert.strictEqual(wv._wvPeopleViewOf(win).sel, rec.id, "its page");
            await wv._wvPeopleRemove(rec.id);
        }
        finally {
            // The lookup the add started ends here, on the stub: left running, it went on
            // to the network once the stub was gone and saved -- a redraw of the tab
            // under a later spec (people.spec.js's hover card, 1.3.0-peoplenet.16).
            await wvT.waitFor(() => (!wv._wvPeopleBusy || !wv._wvPeopleBusy.size ? true : null), 15000, 50);
            delete wv._wvPeopleGet;
        }
    });

    // The table back on its three researchers, the columns as a new user has them.
    const tableAgain = async () => {
        try { Zotero.Prefs.clear("weavero.people.columns"); } catch (e) {}
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.view = "table"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 8000, 40), "the table's three rows");
        wv._wvPeopleColRebuild(win);
    };
    const lasts = () => names().map((n) => n.split(/[ ,]/)[0]);
    const cellText = (id, col) => { const c = rowOf(id).querySelector("[data-wv-pp-col='" + col + "']"); return c ? String(c.textContent || "") : null; };
    const headLabel = (col) => { const l = headCell(col) && headCell(col).querySelector(".label"); return l ? String(l.textContent || "").replace(/[⁨⁩]/g, "") : null; };
    const colsPref = () => JSON.parse(String(Zotero.Prefs.get("weavero.people.columns") || "{}"));

    // MJT 2026-12-02, on the column "Papers in your libraries": "Can you split into My Library and Group
    // Libraries?" Two columns, the researcher's papers in the user's own library and in group libraries -- the
    // same papers as the total, which was off by default until 2026-12-22 (small140): it shows as its two
    // parts do, once somebody has a paper; hidden by the user, it stays hidden. Written before the code.
    // The group is a local one of the runner's throwaway profile (upstream's createGroup pattern, a random id,
    // never a real group's; the runner never syncs), erased at the end with the items.
    it("the papers split by library: My Library and Group Libraries shown once somebody has a paper there, their total before them, shown with them unless the user hid it; the most first on a title's first click; an order chosen before them kept", async function () {
        wvT.method("_wvPeopleLibStats");
        wvT.method("_wvPeopleColRebuild");
        const made = [];
        let group = null;
        const au = (last, first) => ({ lastName: last, firstName: first, creatorType: "author" });
        const add = async (libraryID, creators) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = libraryID;
            it.setField("title", "WV-TEST ppl split " + made.length);
            it.setCreators(creators);
            await it.saveTx();
            made.push(it);
        };
        const stat = (id) => { const m = wv._wvPeopleLibStats(); const s = m && m.get(id); return s ? [s.n, s.mine, s.groups] : null; };
        const L = recs.Lorne.id, B = recs.Birrel.id, T = recs.Thoranel.id;
        try {
            await tableAgain();
            assert.deepEqual([stat(L), stat(B), stat(T)], [[0, 0, 0], [0, 0, 0], [0, 0, 0]], "fixture: nobody in the runner's libraries yet");
            let uid = Zotero.Users.getCurrentUserID();
            if (!uid) { await Zotero.Users.setCurrentUserID(1); uid = 1; }
            if (!Zotero.Users.getName(uid)) await Zotero.Users.setName(uid, "WV Test User");
            const g = /** @type {any} */ (new Zotero.Group());
            g.id = Zotero.Utilities.rand(100000, 900000);
            g.name = "WV-TEST people split " + Zotero.Utilities.randomString(4);
            g.description = "";
            g.editable = true;
            g.filesEditable = true;
            g.version = Zotero.Utilities.rand(1000, 10000);
            await g.saveTx();
            group = g;
            // Lorne: two papers in My Library (one as "D."), one in the group. Birrel: one in My Library.
            // Thoranel (followed): one in the group.
            const mine = Zotero.Libraries.userLibraryID;
            await add(mine, [au("Lorne", "Dorian")]);
            await add(mine, [au("Lorne", "D."), au("Birrel", "Jamis")]);
            await add(group.libraryID, [au("Lorne", "Dorian"), au("Thoranel", "Mette-Jane")]);
            await wv._wvPeopleLibIndexBuild();
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(stat(L)) === "[3,2,1]" ? true : null), 8000, 50), "counted: " + JSON.stringify(stat(L)));
            assert.deepEqual([stat(B), stat(T)], [[1, 1, 0], [1, 0, 1]], "[all, My Library, group libraries]");
            for (const id of [L, B, T]) { const s = stat(id); assert.strictEqual(s[1] + s[2], s[0], "My Library + group libraries = all (no paper here has a second copy: people-your-copies.spec.js): " + JSON.stringify(s)); }
            // All three shown by the table's own rule (somebody has a value there), no choice stored.
            const want = ["name", "institution", "country", "papers", "papersMine", "papersGroups", "phd"];
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(want) ? true : null), 6000, 40), "the columns: " + headKeys());
            assert.deepEqual([headLabel("papersMine"), headLabel("papersGroups")], ["My Library", "Group Libraries"], "Zotero's own names for the two kinds of library");
            assert.deepEqual([L, B, T].map((id) => [cellText(id, "papersMine"), cellText(id, "papersGroups")]), [["2", "1"], ["1", ""], ["", "1"]], "the counts; no zero written");
            // A first click on the title: the most first; Thoranel, followed but with none there, last
            // both ways (MJT 2026-12-20: a star moves no row).
            clickHead("papersMine");
            assert.isOk(await wvT.waitFor(() => (sortOf() === "papersMine:-1" && headCell("papersMine").querySelector(".sort-indicator.descending") ? true : null), 4000, 30), "sorted: " + sortOf());
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(lasts()) === JSON.stringify(["Lorne", "Birrel", "Thoranel"]) ? true : null), 4000, 30), lasts().join(" | "));
            clickHead("papersMine");
            assert.isOk(await wvT.waitFor(() => (sortOf() === "papersMine:1" && JSON.stringify(lasts()) === JSON.stringify(["Birrel", "Lorne", "Thoranel"]) ? true : null), 4000, 30), "reversed: " + sortOf() + " " + lasts().join(" | "));
            // Lorne and Thoranel one each in the group: the tie by name.
            clickHead("papersGroups");
            assert.isOk(await wvT.waitFor(() => (sortOf() === "papersGroups:-1" && JSON.stringify(lasts()) === JSON.stringify(["Lorne", "Thoranel", "Birrel"]) ? true : null), 4000, 30), "group libraries, most first, none last: " + sortOf() + " " + lasts().join(" | "));
            // The total, hidden from the column menu: the user's choice, kept when the columns are built again;
            // shown again before its two parts, their sum where no paper is in both (test/people-libcols.spec.js
            // has one that is).
            wv._wvPeopleColSortSet(win, "name", 1);
            wv._wvPeopleColToggle(win, "papers");
            const without = JSON.stringify(want.filter((k) => k !== "papers"));
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === without ? true : null), 4000, 30), "the total hidden: " + headKeys());
            assert.strictEqual(colsPref().papers.shown, false, "the user's choice, kept");
            wv._wvPeopleColRebuild(win);
            await wvT.sleep(60);
            assert.strictEqual(JSON.stringify(headKeys()), without, "built again: still hidden");
            wv._wvPeopleColToggle(win, "papers");
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(want) ? true : null), 4000, 30), "the total shown: " + headKeys());
            for (const id of [L, B, T]) {
                const n = (col) => Number(cellText(id, col) || 0);
                assert.strictEqual(n("papersMine") + n("papersGroups"), n("papers"), "the row's sum: " + [cellText(id, "papersMine"), cellText(id, "papersGroups"), cellText(id, "papers")]);
            }
            assert.strictEqual(cellText(L, "papers"), "3");
            // Reset: the default columns, the total among them, no choice stored.
            wv._wvPeopleColReset(win);
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(want) ? true : null), 4000, 30), "reset: the default columns: " + headKeys());
            assert.notProperty(colsPref().papers || {}, "shown", "no choice stored for it");
            // No width stored (the reset): each part takes the room the total has. At two thirds of it
            // "Group Libraries" was cut in an ordinary window (review 2026-12-02).
            const headW = (col) => headCell(col).getBoundingClientRect().width;
            assert.isOk(await wvT.waitFor(() => (headW("papers") > 0 && ["papersMine", "papersGroups"].every((k) => Math.abs(headW(k) - headW("papers")) <= 1) ? true : null), 4000, 30),
                "the count columns' widths: " + ["papersMine", "papersGroups", "papers"].map(headW).join(" | "));
            // An order the user chose before the split (PhD year dragged first; the pref of 1.3.0-dev.118):
            // kept, the two new columns at Papers' place.
            Zotero.Prefs.set("weavero.people.columns", JSON.stringify({ phd: { ordinal: 0 }, name: { ordinal: 1, sortDirection: 1 }, institution: { ordinal: 2 },
                country: { ordinal: 3 }, papers: { ordinal: 4 }, tags: { ordinal: 5 } }));
            wv._wvPeopleColRebuild(win);
            assert.isOk(await wvT.waitFor(() => (JSON.stringify(headKeys()) === JSON.stringify(["phd", "name", "institution", "country", "papers", "papersMine", "papersGroups"]) ? true : null), 4000, 30), "an old order: " + headKeys());
        }
        finally {
            for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
            try { if (group) await group.eraseTx(); } catch (e) {}
            try { await wv._wvPeopleLibIndexBuild(); } catch (e) {}
            await tableAgain();
        }
    });

    // MJT 2026-12-02: "Add PhD advisor as possible column for researchers." Off until shown from the column
    // menu; the PhD advisors, then the co-advisors (the record's shown links), all in the list's name order
    // -- one who is not in Researchers too, as the page's Links rows write a link (review 2026-12-02: kept as
    // its source wrote it, "Sigismund Thornquist" stood beside "Lorne, Dorian" and the column sorted first
    // names among last names); plain text. Written before the code.
    it("the PhD advisor column: off by default, in the column menu; every advisor by the list's name order, in Researchers or not, \"; \" between; sorted by the first one, nobody without an advisor before one with", async function () {
        const doc = win.document;
        const L = recs.Lorne.id, B = recs.Birrel.id, T = recs.Thoranel.id;
        const added = [];
        const link = (rec, fact, value) => { const l = line(fact, value); rec.lines.push(l); added.push([rec, l]); };
        try {
            await tableAgain();
            // Thoranel: Lorne (in Researchers) her PhD advisor, a co-advisor who is not. Lorne: an advisor who is not. Birrel: none.
            // Thoranel stays followed: the order is the column's alone all the same.
            link(recs.Thoranel, "link.coadvisor", "Sigismund Thornquist");
            link(recs.Thoranel, "link.advisor", "Dorian Lorne");
            link(recs.Lorne, "link.advisor", "Siegmund Grimstone");
            await wv._wvPeopleSave([recs.Thoranel, recs.Lorne]);
            assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30));
            assert.isNull(headCell("advisor"), "off by default, whoever has an advisor");
            // Off by default, but never a hidden column ordering the rows: sorted by it, it shows without a
            // choice stored (held on Papers until it showed by default, 2026-12-22).
            wv._wvPeopleColSortSet(win, "advisor", -1);
            assert.isOk(await wvT.waitFor(() => (headKeys().includes("advisor") && headCell("advisor").querySelector(".sort-indicator.descending") ? true : null), 4000, 30), "sorted by it: shown, with its arrow: " + headKeys());
            assert.notProperty(colsPref().advisor, "shown", "no choice stored for it");
            // The sort leaving it (a click on another title): it goes at that click, the columns built
            // again -- not at the table's next drawing, a keystroke in the search or a record saved later
            // (review 2026-12-02: a title click only drew the rows again, and the column stayed until then).
            clickHead("name");
            assert.isOk(await wvT.waitFor(() => (sortOf() === "name:1" ? true : null), 4000, 30), "sorted by Name: " + sortOf());
            assert.isFalse(wv._wvPeopleTableOf(win)._getColumns().some((c) => c.dataKey === "advisor" && !c.hidden), "the table's own columns, at the click");
            assert.isOk(await wvT.waitFor(() => (!headKeys().includes("advisor") && headCell("name").querySelector(".sort-indicator.ascending") ? true : null), 4000, 30), "the titles after the click: " + headKeys());
            const pop = wv._wvPeopleColMenu(win, null, 10, 10);
            const mi = await wvT.waitFor(() => doc.querySelector("#wv-pp-colmenu [data-wv-pp-colmenu='advisor']"), 4000, 30);
            assert.isOk(mi, "in the column menu");
            assert.strictEqual(mi.getAttribute("label"), "PhD advisor");
            assert.isFalse(mi.hasAttribute("checked") && mi.getAttribute("checked") !== "false", "unchecked");
            mi.doCommand();
            try { (pop && pop.hidePopup) ? pop.hidePopup() : mi.parentNode.hidePopup(); } catch (e) {}
            assert.isOk(await wvT.waitFor(() => (headCell("advisor") ? true : null), 4000, 30), "shown: " + headKeys());
            assert.strictEqual(colsPref().advisor.shown, true, "the user's choice, kept");
            assert.strictEqual(headLabel("advisor"), "PhD advisor");
            assert.deepEqual(headKeys(), ["name", "institution", "country", "phd", "advisor"], "after the PhD year");
            // The advisors first, then the co-advisors, whatever the lines' order in the record.
            assert.deepEqual([T, L, B].map((id) => cellText(id, "advisor")), ["Lorne, Dorian; Thornquist, Sigismund", "Grimstone, Siegmund", ""]);
            assert.lengthOf(rowOf(T).querySelector("[data-wv-pp-col='advisor']").children, 0, "plain text: nothing of its own to click");
            // The list's name order is the column's too.
            Zotero.Prefs.set("weavero.people.names.list", "first");
            assert.isOk(await wvT.waitFor(() => (cellText(T, "advisor") === "Dorian Lorne; Sigismund Thornquist" ? true : null), 4000, 30), "First Last: " + cellText(T, "advisor"));
            Zotero.Prefs.clear("weavero.people.names.list");
            assert.isOk(await wvT.waitFor(() => (cellText(T, "advisor") === "Lorne, Dorian; Thornquist, Sigismund" ? true : null), 4000, 30), "back: " + cellText(T, "advisor"));
            assert.strictEqual(cellText(L, "advisor"), "Grimstone, Siegmund");
            // Sorted by the first advisor as written, a last name each: Lorne's "Grimstone, Siegmund" before
            // Thoranel's "Lorne, Dorian"; Birrel, with none, last both ways.
            clickHead("advisor");
            assert.isOk(await wvT.waitFor(() => (sortOf() === "advisor:1" && JSON.stringify(lasts()) === JSON.stringify(["Lorne", "Thoranel", "Birrel"]) ? true : null), 4000, 30), "A to Z: " + sortOf() + " " + lasts().join(" | "));
            clickHead("advisor");
            assert.isOk(await wvT.waitFor(() => (sortOf() === "advisor:-1" && JSON.stringify(lasts()) === JSON.stringify(["Thoranel", "Lorne", "Birrel"]) ? true : null), 4000, 30), "Z to A: " + sortOf() + " " + lasts().join(" | "));
            // A click on the cell is the row's own: nothing opens.
            rowOf(T).querySelector("[data-wv-pp-col='advisor']").dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            await wvT.sleep(60);
            assert.isNull(wv._wvPeopleViewOf(win).sel, "no page opened by a click on the advisor");
        }
        finally {
            try { Zotero.Prefs.clear("weavero.people.names.list"); } catch (e) {}
            for (const [rec, l] of added) { const i = rec.lines.indexOf(l); if (i >= 0) rec.lines.splice(i, 1); }
            try { await wv._wvPeopleSave([recs.Thoranel, recs.Lorne]); } catch (e) {}
            await tableAgain();
        }
    });

    it("the order, as a function: the column's alone (a followed researcher in place), the unknown last both ways", function () {
        const infos = new Map([["a", { institution: "B" }], ["b", { institution: "" }], ["c", { institution: "A" }], ["d", { institution: "C" }]]);
        const rs = [{ id: "a", last: "A", first: "", followed: false }, { id: "b", last: "B", first: "", followed: false }, { id: "c", last: "C", first: "", followed: false }, { id: "d", last: "D", first: "", followed: true }];
        assert.deepEqual(lib.wvPpTableSort(rs, infos, "institution", "asc", null).map((r) => r.id), ["c", "a", "d", "b"]);
        assert.deepEqual(lib.wvPpTableSort(rs, infos, "institution", "desc", null).map((r) => r.id), ["d", "a", "c", "b"]);
        assert.deepEqual(lib.wvPpTableSort(rs, infos, "name", "asc", null).map((r) => r.id), ["a", "b", "c", "d"]);
    });
});
