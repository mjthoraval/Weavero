/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Tags on researchers (MJT 2026-11-26: "I should also be able to tag authors, same as for the Zotero
// items"; his choices: a Zotero-style tag selector at the bottom of the left pane; coloured tags with
// their position 1-9 -- first in the selector, dots on the rows, the number keys toggling them on the
// selected researchers; the researchers' own tag list, typing suggesting the items' tags too, one
// spelling across both). Zotero's own rules (xpcom/data/tags.js, containers/tagSelectorContainer.jsx):
// the selected tags combine with AND; the coloured ones come first by position; a number key toggles --
// every selected one has the tag: off for all, else on for all. Stored in people.json, never a library.
// Written before the code: every test fails on 1.3.0-peoplenet.16.

describe("Weavero — Researchers: tags", function () {
    this.timeout(90000);
    let wv, lib, win, doc;
    const R = {};
    const made = [];
    const PREFS = ["people.sort", "people.show", "people.filters", "people.columns", "people.pane"];
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
    const ids = () => wv._wvPeopleTableIds(win);
    const rowOf = (id) => q(".wv-pp-table .row[data-wv-pp-person='" + id + "']");
    const tagEl = (name) => q(".wv-pp-tagsel .wv-pp-tag[data-wv-pp-tag='" + name + "']");
    const tagNames = () => qa(".wv-pp-tagsel .wv-pp-tag").map((t) => t.getAttribute("data-wv-pp-tag"));
    const tagsOf = (id) => (wv._wvPeopleGetRec(id).tags || []).slice().sort();
    const key = (k) => q("#wv-pp-tbl").dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const press = (el) => { for (const t of ["mousedown", "mouseup", "click"]) el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleViewOf", "_wvPeopleCreate", "_wvPeopleTableOf", "_wvPeopleTagColorSet", "_wvPeopleTagSel", "_wvPeopleItemTags", "_wvPeopleBulkTagAdd"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        for (const [last, first, tags] of [["Ahlbrun", "Gunvar", ["convection", "Göttingen"]], ["Bourouval", "Lysia", ["convection"]], ["Clarnet", "Cristan", null]]) {
            const r = await wv._wvPeopleCreate(last, first);
            r.check = false;
            if (tags) r.tags = tags;
            R[last] = r;
        }
        await wv._wvPeopleSave(Object.values(R));
        // An item tag of the runner's own library (never a real one): typing offers it too.
        const it = await wvT.createItem("journalArticle", { title: "WV-TEST people tags" });
        it.addTag("Turbulence-ItemTag");
        await it.saveTx();
        made.push(it);
        // The items' tags are kept 60 s (ITEM_TAGS_TTL, people-tags.ts): a list an earlier spec had read lacks this one.
        await wv._wvPpItemTagsLoading;
        wv._wvPpItemTags = null;
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Ahlbrun.id) && rowOf(R.Clarnet.id) ? true : null), 8000, 40), "the table");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the rules, as functions: Zotero's order, AND, toggling, colours, one spelling, suggestions", function () {
        const recs = [{ id: "a", tags: ["x", "y"] }, { id: "b", tags: ["x"] }, { id: "c" }];
        assert.deepEqual(lib.wvPpTagFilter(recs, ["x", "y"]).map((r) => r.id), ["a"], "AND");
        assert.deepEqual(lib.wvPpTagList(recs, [{ name: "y", color: "#ff6666" }], ["x"]).map((t) => [t.name, t.position, t.selected, t.disabled]),
            [["y", 0, false, false], ["x", null, true, false]], "the coloured first, by position");
        assert.isTrue(lib.wvPpTagList([recs[2]], [{ name: "y", color: "#ff6666" }], []).find((t) => t.name === "y").disabled, "a coloured tag nobody in view has: listed, disabled");
        const two = [{ id: "a", tags: ["x"] }, { id: "b", tags: ["x"] }];
        assert.isFalse(lib.wvPpTagToggle(two, "x").on, "all have it: off for all");
        assert.deepEqual(two.map((r) => r.tags || []), [[], []]);
        const mixed = [{ id: "a", tags: ["x"] }, { id: "b" }];
        assert.isTrue(lib.wvPpTagToggle(mixed, "x").on, "some have it: on for all");
        assert.deepEqual(mixed.map((r) => r.tags), [["x"], ["x"]]);
        let colors = lib.wvPpTagColorSet([], "x", "#FF6666");
        colors = lib.wvPpTagColorSet(colors, "y", "#2ea8e5", 0);
        assert.deepEqual(colors, [{ name: "y", color: "#2ea8e5" }, { name: "x", color: "#ff6666" }]);
        assert.deepEqual(lib.wvPpTagColorSet(colors, "y", null), [{ name: "x", color: "#ff6666" }]);
        assert.strictEqual(lib.wvPpTagSpelling("GÖTTINGEN", ["Göttingen"], []), "Göttingen");
        assert.strictEqual(lib.wvPpTagSpelling("turbulence-itemtag", [], ["Turbulence-ItemTag"]), "Turbulence-ItemTag");
        assert.deepEqual(lib.wvPpTagSuggest("tur", ["Turbines"], ["Turbulence-ItemTag", "turbines"]).map((s) => [s.name, s.from]),
            [["Turbines", "people"], ["Turbulence-ItemTag", "items"]], "the researchers' first; one spelling");
    });

    it("the tag selector at the bottom of the left pane: a click filters (AND), Deselect all, its own search", async function () {
        const sel = q(".wv-pp-side > .wv-pp-tagsel");
        assert.isOk(sel, "under the left pane");
        assert.strictEqual(sel, q(".wv-pp-side").lastElementChild, "at its bottom");
        assert.deepEqual(tagNames(), ["convection", "Göttingen"]);
        press(tagEl("convection"));
        assert.isOk(await wvT.waitFor(() => (sameSet(ids(), [R.Ahlbrun.id, R.Bourouval.id]) ? true : null), 4000, 30), "convection: " + ids());
        assert.strictEqual(tagEl("convection").getAttribute("aria-checked"), "true");
        press(tagEl("Göttingen"));
        assert.isOk(await wvT.waitFor(() => (sameSet(ids(), [R.Ahlbrun.id]) ? true : null), 4000, 30), "both: AND");
        q(".wv-pp-tagsel [data-wv-pp-act='tagsel-actions']").click();
        const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-tagsel-menu"), 4000, 30);
        pop.querySelector("[data-wv-pp-tagsel='deselect']").doCommand();
        try { pop.hidePopup(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => (ids().length === 3 ? true : null), 4000, 30), "Deselect all");
        const s = q(".wv-pp-tagsel .wv-pp-tagsel-search");
        assert.strictEqual(s.localName, "search-textbox");
        s.value = "gott";
        s.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(tagNames()) === JSON.stringify(["Göttingen"]) ? true : null), 4000, 30), "case- and accent-insensitive: " + tagNames());
        const s2 = q(".wv-pp-tagsel .wv-pp-tagsel-search");
        s2.value = "";
        s2.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isOk(await wvT.waitFor(() => (tagNames().length === 2 ? true : null), 4000, 30));
        // The table's search finds tags too.
        const v = wv._wvPeopleViewOf(win);
        v.q = "gottingen";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (sameSet(ids(), [R.Ahlbrun.id]) ? true : null), 4000, 30), "searched by a tag");
        v.q = "";
        wv._wvPeopleTabRender(win);
    });

    it("coloured tags: first in the selector with their colour, dots on the rows; a number key toggles that tag on the selected researchers", async function () {
        await wv._wvPeopleTagColorSet(win, "Göttingen", "#2ea8e5");
        await wv._wvPeopleTagColorSet(win, "convection", "#ff6666", 0);
        assert.isOk(await wvT.waitFor(() => (JSON.stringify(tagNames()) === JSON.stringify(["convection", "Göttingen"]) && tagEl("convection").classList.contains("colored") ? true : null), 4000, 30), "the coloured first, by position: " + tagNames());
        assert.strictEqual(tagEl("convection").getAttribute("data-color"), "#ff6666");
        assert.deepEqual(Array.from(rowOf(R.Ahlbrun.id).querySelectorAll(".wv-pp-tdot")).map((d) => d.getAttribute("data-color")), ["#ff6666", "#2ea8e5"], "position order");
        assert.lengthOf(rowOf(R.Clarnet.id).querySelectorAll(".wv-pp-tdot"), 0);
        // One row selected (the right pane's), key 1: Bourouval has convection -> off.
        const tree = wv._wvPeopleTableOf(win);
        tree.selection.select(ids().indexOf(R.Bourouval.id));
        key("1");
        assert.isOk(await wvT.waitFor(() => (tagsOf(R.Bourouval.id).length === 0 ? true : null), 4000, 30), "off: " + tagsOf(R.Bourouval.id));
        key("1");
        assert.isOk(await wvT.waitFor(() => (tagsOf(R.Bourouval.id).includes("convection") ? true : null), 4000, 30), "on again");
        // Two checked (Ahlbrun has Göttingen, Clarnet not), key 2: on for both.
        wv._wvPeopleViewOf(win).checked = new Set([R.Ahlbrun.id, R.Clarnet.id]);
        wv._wvPeopleTabRender(win);
        key("2");
        assert.isOk(await wvT.waitFor(() => (tagsOf(R.Clarnet.id).includes("Göttingen") && tagsOf(R.Ahlbrun.id).includes("Göttingen") ? true : null), 4000, 30), "on for both");
        key("2");
        assert.isOk(await wvT.waitFor(() => (!tagsOf(R.Clarnet.id).includes("Göttingen") && !tagsOf(R.Ahlbrun.id).includes("Göttingen") ? true : null), 4000, 30), "every one had it: off for both");
        key("9");
        await new Promise((res) => win.setTimeout(res, 200));
        assert.deepEqual(tagsOf(R.Clarnet.id), [], "no ninth colour: nothing");
        wv._wvPeopleViewOf(win).checked = new Set();
        wv._wvPeopleTabRender(win);
    });

    it("bulk: the checked researchers tagged and untagged from the bar", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.checked = new Set([R.Bourouval.id, R.Clarnet.id]);
        wv._wvPeopleTabRender(win);
        const btn = await wvT.waitFor(() => q(".wv-pp-selbar [data-wv-pp-bulk='tag']"), 4000, 30);
        assert.isOk(btn, "Tag in the bar");
        btn.click();
        const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-bulktag-menu"), 4000, 30);
        const item = pop.querySelector("[data-wv-pp-bulktag='convection']");
        assert.isOk(item, "the tags listed");
        assert.notStrictEqual(item.getAttribute("checked"), "true", "not every one has it");
        item.doCommand();
        try { pop.hidePopup(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => (tagsOf(R.Clarnet.id).includes("convection") ? true : null), 4000, 30), "on for both");
        await wv._wvPeopleBulkTagAdd(win, "DROPS");
        assert.deepEqual([tagsOf(R.Bourouval.id).includes("DROPS"), tagsOf(R.Clarnet.id).includes("DROPS")], [true, true], "a new tag on both");
        await wv._wvPeopleBulkTagAdd(win, "drops");
        assert.deepEqual(tagsOf(R.Clarnet.id).filter((t) => t.toLowerCase() === "drops"), ["DROPS"], "one spelling");
        v.checked = new Set();
        wv._wvPeopleTabRender(win);
    });

    it("the page: the tags as chips; in the edit mode, added with suggestions -- the items' tags too, their spelling -- and removed", async function () {
        win.focus(); // a real key needs the active window (tabs-menu-funnel-focus.spec.js)
        wv._wvPeopleTableOpen(win, R.Clarnet.id, true);
        const inp = await wvT.waitFor(() => q("[data-wv-pp-sec='tags'] [data-wv-pp-focus='tagadd']"), 4000, 30);
        assert.isOk(inp, "the edit mode's tag field");
        await wv._wvPeopleItemTags();
        inp.focus();
        inp.value = "turb";
        inp.dispatchEvent(new win.Event("input", { bubbles: true }));
        const opt = await wvT.waitFor(() => q("[data-wv-pp-sec='tags'] [data-wv-pp-tagsugg='Turbulence-ItemTag']"), 4000, 30);
        assert.isOk(opt, "an item tag suggested");
        assert.strictEqual(opt.getAttribute("data-from"), "items");
        // A screen reader reads the option the arrows are on (study r3-keyboard, finding 12).
        assert.isFalse(inp.hasAttribute("aria-activedescendant"), "none yet");
        wvT.realKey(win, "ArrowDown");
        assert.strictEqual(inp.getAttribute("aria-activedescendant"), q("[data-wv-pp-tagsugg][aria-selected='true']").id);
        assert.isOk(doc.getElementById(inp.getAttribute("aria-controls")).contains(doc.getElementById(inp.getAttribute("aria-activedescendant"))), "in the list it controls");
        inp.value = "TURBULENCE-itemtag";
        inp.dispatchEvent(new win.Event("input", { bubbles: true }));
        inp.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (tagsOf(R.Clarnet.id).includes("Turbulence-ItemTag") ? true : null), 4000, 30), "the item tag's spelling: " + tagsOf(R.Clarnet.id));
        const x = await wvT.waitFor(() => q("[data-wv-pp-sec='tags'] .wv-pp-tagchip[data-wv-pp-tag='DROPS'] [data-wv-pp-tagdel]"), 4000, 30);
        x.click();
        assert.isOk(await wvT.waitFor(() => (!tagsOf(R.Clarnet.id).includes("DROPS") ? true : null), 4000, 30), "removed");
        wv._wvPeoplePageEdit(win, false);
        assert.isOk(await wvT.waitFor(() => (q("[data-wv-pp-sec='tags'] .wv-pp-tagchip[data-wv-pp-tag='Turbulence-ItemTag']") && !q("[data-wv-pp-sec='tags'] [data-wv-pp-focus='tagadd']") ? true : null), 4000, 30), "the view mode: chips, no field");
        q("[data-wv-pp-act='back']").click();
        assert.isOk(await wvT.waitFor(() => (rowOf(R.Clarnet.id) ? true : null), 4000, 30));
    });

    it("the Tags column: hidden by default, in the column menu, the tags when shown", async function () {
        const head = () => qa(".wv-pp-table .virtualized-table-header .cell").map((c) => c.classList.contains("tags"));
        assert.isFalse(head().includes(true), "hidden by default");
        const pop = wv._wvPeopleColMenu(win, null, 10, 10);
        const mi = await wvT.waitFor(() => doc.querySelector("#wv-pp-colmenu [data-wv-pp-colmenu='tags'], [data-wv-pp-colmenu='tags']"), 4000, 30);
        assert.isOk(mi, "in the column menu");
        mi.doCommand();
        try { (pop && pop.hidePopup) ? pop.hidePopup() : mi.parentNode.hidePopup(); } catch (e) {}
        assert.isOk(await wvT.waitFor(() => (head().includes(true) ? true : null), 4000, 30), "shown");
        assert.include(rowOf(R.Ahlbrun.id).querySelector("[data-wv-pp-col='tags']").textContent, "convection");
        wv._wvPeopleColToggle(win, "tags");
    });

    it("kept in people.json: the tags and the colours read back", async function () {
        const raw = JSON.parse(await IOUtils.readUTF8(storePath()));
        assert.deepEqual(raw.tagColors.map((c) => c.name), ["convection", "Göttingen"]);
        assert.include(raw.people.find((p) => p.id === R.Ahlbrun.id).tags, "convection");
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        assert.include(wv._wvPeopleGetRec(R.Clarnet.id).tags, "Turbulence-ItemTag");
        assert.deepEqual(wv._wvPeopleTagColors().map((c) => [c.name, c.color]), [["convection", "#ff6666"], ["Göttingen", "#2ea8e5"]]);
    });

    // MJT 2026-12-02: "The tags on the researchers should appear in the researcher pane (right pane)". A
    // tagged researcher's tags were drawn there already (no test said so: this one does); with no tag the
    // pane had no Tags section at all. Now the section always, as Zotero's item pane shows Tags with its "+"
    // on every item (elements/tagsBox.js): "+" opens the page's own field, each row has its remove button,
    // and the table's dots and the left pane's selector follow at once.
    // Then (MJT 2026-12-02 ~15:15, on that section's line with only a "+": "For tags, use the same kind of
    // section as for the item pane of PDF files"): Zotero's own Tags section. Zotero's collapsible-section
    // (elements/collapsibleSection.js) draws the header -- "N Tags" (zotero.ftl section-tags), the Tags
    // icon, Zotero's "+" and its twisty --; the body takes tags-box's rows (scss/elements/_tagsBox.scss):
    // Zotero's 12-px tag icon, filled and in its colour for a coloured tag (the name bold), the remove
    // button shown on hover; no tag: Zotero's empty section. Its open state is the window's own, never
    // Zotero's panes.tags.open (the item pane's Tags section keeps its own).
    // Written before the code: fails on 9725f77c (chips under a plain title, a Weavero "+").
    it("the right pane: Zotero's Tags section always, a tagged researcher's tags in it; \"+\" adds and the row's button removes, the dots and the selector following", async function () {
        wvT.method("_wvPeoplePaneTagAdd");
        const pane = () => q(".wv-pp-pane");
        const sec = () => pane() && pane().querySelector("[data-wv-pp-sec='tags']");
        const cs = () => sec() && sec().querySelector(":scope > collapsible-section");
        const head = () => cs() && cs().querySelector(":scope > .head");
        const rows = () => Array.from(sec().querySelectorAll(".wv-pp-tagrow:not(.wv-pp-tagnew)"));
        const chipNames = () => rows().map((c) => c.getAttribute("data-wv-pp-tag"));
        const field = () => sec() && sec().querySelector("[data-wv-pp-focus='tagadd']");
        const plus = () => head() && head().querySelector("toolbarbutton.add");
        const rowOfTag = (t) => sec().querySelector(".wv-pp-tagrow[data-wv-pp-tag='" + t + "']");
        const css = (el, pseudo) => win.getComputedStyle(el, pseudo || null);
        // Zotero's own words for the header, read through its Fluent (never its English: tests.md).
        const zLabel = (n) => {
            const [m] = /** @type {any} */ (Zotero).ftl.formatMessagesSync([{ id: "section-tags", args: { count: n } }]);
            const a = m && (m.attributes || []).find((x) => x.name === "label");
            return a ? a.value : null;
        };
        const show = async (id) => {
            const v = wv._wvPeopleViewOf(win);
            v.checked = new Set();
            v.paneSel = id;
            wv._wvPeoplePaneFill(win);
            assert.isOk(await wvT.waitFor(() => (pane() && pane().getAttribute("data-wv-pp-person") === id ? true : null), 4000, 30), "in the pane: " + id);
        };
        const type = (text) => {
            const inp = field();
            inp.value = text;
            inp.dispatchEvent(new win.Event("input", { bubbles: true }));
            inp.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        };
        const T = await wv._wvPeopleCreate("Testtag", "Tom");
        T.check = false;
        await wv._wvPeopleSave([T]);
        const v0 = wv._wvPeopleViewOf(win);
        v0.sel = null; v0.view = "table"; v0.filter = "all"; v0.fix = null; v0.q = ""; v0.tagSel = []; v0.tagQ = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (rowOf(T.id) && rowOf(R.Ahlbrun.id) ? true : null), 8000, 40), "the table");
        // A tagged researcher: Zotero's section, its header "N Tags" in Zotero's words, one row per tag.
        await show(R.Ahlbrun.id);
        assert.isOk(sec(), "the Tags section");
        assert.isOk(cs(), "Zotero's own collapsible-section, not a lookalike");
        assert.strictEqual(cs().getAttribute("data-pane"), "tags", "the Tags section's pane id: Zotero's icon and words for it");
        const nA = tagsOf(R.Ahlbrun.id).length;
        assert.isAbove(nA, 0);
        assert.isOk(await wvT.waitFor(() => (head() && head().querySelector(".title").textContent === zLabel(nA) ? true : null), 4000, 30),
            "the header reads Zotero's section-tags for " + nA + ": " + (head() && head().querySelector(".title").textContent));
        assert.isFalse(cs().hasAttribute("empty"));
        assert.isTrue(cs().open, "open by default");
        assert.include(css(head().querySelector(".title"), "::before").backgroundImage, "itempane/16/tags.svg", "Zotero's Tags icon before the title");
        assert.sameMembers(chipNames(), tagsOf(R.Ahlbrun.id), "a tagged researcher's tags show in the pane, a row each");
        // Asked before a row is held: the pane can be drawn again meanwhile, and a row of before measures 0 x 0 (2026-12-31).
        for (const f of ["tag.svg", "tag-fill.svg"]) assert.isTrue((await win.fetch("chrome://zotero/skin/" + f)).ok, "chrome://zotero/skin/" + f + " exists");
        // The rows: tags-box's grid (12-px icon, the name, a 20-px button; 4-px gaps), 16 px in.
        const conv = rowOfTag("convection");
        assert.isTrue(conv.classList.contains("colored"), "the coloured one marked");
        assert.strictEqual(css(conv).display, "grid");
        assert.match(css(conv).gridTemplateColumns, /^12px \S+ 20px$/, "tags-box's columns: " + css(conv).gridTemplateColumns);
        assert.strictEqual(css(conv).columnGap, "4px");
        assert.strictEqual(css(sec().querySelector(".wv-pp-tagsbody")).paddingInlineStart, "16px", "the body 16 px in, as tags-box's");
        // Zotero's 12-px drawings at the skin root (the files exist: a path is a claim), the filled one for a
        // coloured tag, in its colour; its name bold.
        const icon = conv.querySelector(".wv-pp-tagicon");
        const ir = icon.getBoundingClientRect();
        assert.deepEqual([Math.round(ir.width), Math.round(ir.height)], [12, 12], "the icon at its drawing's size");
        assert.include(css(icon).backgroundImage, "chrome://zotero/skin/tag-fill.svg", "a coloured tag: the filled icon");
        assert.strictEqual(css(conv.querySelector(".wv-pp-taglabel")).fontWeight, "600", "its name bold");
        // The names in the window's own text colour, as the item pane's rows inherit it (design review 2026-12-02:
        // the tab's 90 % --fill-primary drew them greyer than Zotero's); the icon with Zotero's words, as
        // tags-box's updateRow sets them.
        assert.strictEqual(css(conv.querySelector(".wv-pp-taglabel")).color, css(win.document.documentElement).color, "the name in the window's text colour");
        assert.strictEqual(icon.getAttribute("title"), /** @type {any} */ (Zotero).getString("pane.item.tags.icon.user"), "the icon's tooltip: Zotero's own");
        const tint = win.document.createElement("span");
        tint.style.fill = "var(--accent-blue)";
        sec().appendChild(tint);
        const blue = css(tint).fill;
        const paint = conv.style.getPropertyValue("--tag-color");
        assert.include(paint, "#ff6666", "the row carries the tag's colour, as tags-box's --tag-color");
        tint.style.fill = paint;
        const red = css(tint).fill;
        tint.remove();
        assert.notStrictEqual(red, blue);
        assert.strictEqual(css(icon).fill, red, "in the tag's colour");
        // Each row's remove button: Zotero's minus (zotero-clicky-minus), its icon shown only on hover or focus.
        const del = conv.querySelector("toolbarbutton[data-wv-pp-tagdel]");
        assert.isOk(del, "each row with its remove button");
        assert.isTrue(del.classList.contains("zotero-clicky-minus"), "Zotero's own minus button");
        assert.include(css(del).listStyleImage, "minus-circle.svg");
        const delImg = del.querySelector(".toolbarbutton-icon");
        assert.isOk(delImg);
        assert.strictEqual(css(delImg).visibility, "hidden", "shown only on hover");
        // Zotero's own "+" and twisty in the header, its boxes.
        assert.isOk(plus(), "Zotero's add button in the header");
        assert.strictEqual(plus().getAttribute("data-wv-pp-act"), "tag-add");
        assert.include(css(plus()).listStyleImage, "16/universal/plus.svg");
        const pr = plus().getBoundingClientRect();
        assert.deepEqual([Math.round(pr.width), Math.round(pr.height)], [20, 20], "the box of Zotero's section add button");
        const tw = head().querySelector("toolbarbutton.twisty");
        assert.isOk(tw && !tw.hidden, "the twisty: the section collapses");
        // Contained (src-ts-ui.md): no line of it sets the pane's width; at the pane's floor its buttons stay in view.
        assert.include(css(sec()).contain, "inline-size");
        {
            const p = pane();
            const was = p.style.flex;
            p.style.flex = "0 0 200px";
            const box = p.getBoundingClientRect();
            const tr = tw.getBoundingClientRect(), ar = plus().getBoundingClientRect();
            p.style.flex = was;
            assert.isAtMost(Math.round(tr.right), Math.round(box.right), "the twisty in the pane at 200 px");
            assert.isAtLeast(Math.round(ar.left), Math.round(box.left), "the + in the pane at 200 px");
        }
        // A plain tag: the outline icon in Zotero's blue (a user tag, tags-box tagType 0).
        const plain = rows().find((r) => !r.classList.contains("colored"));
        if (plain) {
            assert.include(css(plain.querySelector(".wv-pp-tagicon")).backgroundImage, "chrome://zotero/skin/tag.svg");
            assert.notInclude(css(plain.querySelector(".wv-pp-tagicon")).backgroundImage, "tag-fill.svg");
            assert.strictEqual(css(plain.querySelector(".wv-pp-tagicon")).fill, blue);
        }
        // No section menu of the item pane's (Pin Section, Collapse Other Sections...: they act on the item pane).
        head().dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 10, screenY: 10 }));
        await wvT.sleep(300); // fixed-wait: a menu that opened would be showing by now
        assert.isFalse(Array.from(cs().querySelectorAll("menupopup")).some((m) => m.state === "open" || m.state === "showing"), "no section menu");
        // Collapsed and opened from its header, as Zotero's; kept in the window for every researcher; Zotero's
        // own panes.tags.open (the item pane's Tags section) untouched.
        const ZP = /** @type {any} */ (Zotero.Prefs);
        const zOpen = () => [ZP.get("panes.tags.open"), typeof ZP.getForWindow === "function" ? ZP.getForWindow(win, "panes.tags.open") : null];
        const z0 = JSON.stringify(zOpen());
        head().click();
        assert.isOk(await wvT.waitFor(() => (cs() && !cs().hasAttribute("open") ? true : null), 4000, 30), "collapsed");
        assert.isOk(await wvT.waitFor(() => (css(sec().querySelector(".wv-pp-tagsbody")).visibility === "hidden" ? true : null), 4000, 30), "its rows hidden (Zotero's rule, after its 0.2-s fold)");
        wv._wvPeoplePaneFill(win);
        assert.isFalse(cs().hasAttribute("open"), "still collapsed after the pane is drawn again");
        await show(R.Bourouval.id);
        assert.isFalse(cs().hasAttribute("open"), "collapsed for the next researcher too");
        head().click();
        assert.isOk(await wvT.waitFor(() => (cs() && cs().open ? true : null), 4000, 30), "open again");
        assert.strictEqual(JSON.stringify(zOpen()), z0, "Zotero's panes.tags.open untouched");
        // No tag: Zotero's empty section -- "0 Tags", the twisty greyed, nothing to open; its "+" there.
        await show(T.id);
        assert.isOk(sec(), "the Tags section with no tag");
        assert.isTrue(cs().hasAttribute("empty"), "Zotero's empty state");
        assert.isFalse(cs().open);
        assert.isOk(await wvT.waitFor(() => (head().querySelector(".title").textContent === zLabel(0) ? true : null), 4000, 30), "the header: " + head().querySelector(".title").textContent);
        assert.deepEqual(chipNames(), []);
        assert.isNull(field(), "no field before \"+\"");
        // "+" (Zotero's add event): a new row with the tag icon and the field, the section open; a tag typed in
        // another case takes the one spelling.
        plus().doCommand();
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30), "the field");
        assert.isFalse(cs().hasAttribute("empty"), "no longer empty");
        assert.isTrue(cs().open, "open");
        assert.isOk(field().closest(".wv-pp-tagrow.wv-pp-tagnew") && field().closest(".wv-pp-tagrow").querySelector(".wv-pp-tagicon"), "in a new row, after the tag icon");
        assert.strictEqual(win.document.activeElement, field(), "the focus in the field");
        // The new row as tagsBox.js newTag draws it: the field in the name's column, Zotero's minus after it
        // (design review 2026-12-02: the field ran over the button's column and the row had no minus).
        {
            const nr = field().closest(".wv-pp-tagrow");
            const cancel = nr.querySelector("toolbarbutton[data-wv-pp-tagcancel]");
            assert.isOk(cancel, "the new row's minus");
            assert.isTrue(cancel.classList.contains("zotero-clicky-minus"), "Zotero's own minus");
            assert.strictEqual(css(field().closest(".wv-pp-tagadd")).gridColumnStart, "2", "the field in the name's column");
            assert.isAtMost(Math.round(field().getBoundingClientRect().right), Math.round(cancel.getBoundingClientRect().left), "the field ends before the minus");
        }
        type("CONVECTION");
        assert.isOk(await wvT.waitFor(() => (tagsOf(T.id).includes("convection") ? true : null), 4000, 30), "added: " + tagsOf(T.id));
        assert.isOk(await wvT.waitFor(() => (sec() && chipNames().includes("convection") ? true : null), 4000, 30), "its row in the pane");
        assert.isOk(await wvT.waitFor(() => (head() && head().querySelector(".title").textContent === zLabel(1) ? true : null), 4000, 30), "the count follows");
        assert.isOk(await wvT.waitFor(() => (rowOf(T.id) && rowOf(T.id).querySelector(".wv-pp-tdot[data-color='#ff6666']") ? true : null), 4000, 30), "the row's dot at once");
        assert.isOk(field(), "the field stays for the next tag");
        // A tag nobody had: in the left pane's selector at once.
        type("Pane-NewTag");
        assert.isOk(await wvT.waitFor(() => (tagNames().includes("Pane-NewTag") ? true : null), 4000, 30), "in the selector: " + tagNames());
        assert.isOk(await wvT.waitFor(() => (sec() && chipNames().includes("Pane-NewTag") ? true : null), 4000, 30));
        // The row's button removes it; the selector follows.
        rowOfTag("Pane-NewTag").querySelector("[data-wv-pp-tagdel]").doCommand();
        assert.isOk(await wvT.waitFor(() => (!tagsOf(T.id).includes("Pane-NewTag") && !tagNames().includes("Pane-NewTag") ? true : null), 4000, 30), "removed: " + tagsOf(T.id));
        // Escape in the empty field puts it away; another researcher starts without it.
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        // Typed and not added yet: a redraw of the tab under the field (a build's step, a refresh's save,
        // the library index) keeps the text, the caret and the focus. Before the view kept the draft the
        // field came back empty at each redraw.
        {
            const inp = field();
            inp.focus();
            inp.value = "conv";
            inp.setSelectionRange(2, 2);
            inp.dispatchEvent(new win.Event("input", { bubbles: true }));
            wv._wvPeopleTabRender(win);
            const again = field();
            assert.isOk(again && again !== inp, "the field was drawn again");
            assert.strictEqual(again.value, "conv", "the text typed is kept across the redraw");
            assert.strictEqual(win.document.activeElement, again, "the focus is back on the field");
            assert.deepEqual([again.selectionStart, again.selectionEnd], [2, 2], "the caret where it was");
            assert.notInclude(tagsOf(T.id), "conv", "nothing added by the redraw");
            // Emptied by hand: nothing comes back.
            again.value = "";
            again.dispatchEvent(new win.Event("input", { bubbles: true }));
            wv._wvPeopleTabRender(win);
            assert.strictEqual(field().value, "", "an emptied field stays empty");
        }
        field().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (sec() && !field() && plus() ? true : null), 4000, 30), "the field put away");
        assert.strictEqual(win.document.activeElement, q("#wv-pp-tbl"), "the focus on the researchers' list, as Zotero's Escape sends it to the items'");
        plus().focus();
        // A redraw of the tab under "+" (the people.json save's, a build step's, the library index) keeps the
        // focus on it, as on the field above. Before "+" had a focus key a redraw dropped it: a tag added on blur
        // redraws through its save, and one red at the blur step below (gate m119f123, Z11, 2026-12-05).
        {
            const was = plus();
            wv._wvPeopleTabRender(win);
            assert.isOk(plus() && plus() !== was, "\"+\" was drawn again");
            assert.strictEqual(win.document.activeElement, plus(), "a redraw keeps the focus on \"+\"");
        }
        // From the keyboard: Enter on "+" (the section leaves Space and Enter on its buttons to its owner).
        plus().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        // The new row's minus drops it, as Zotero's does on a row with no tag; the focus back on "+".
        sec().querySelector("toolbarbutton[data-wv-pp-tagcancel]").doCommand();
        assert.isOk(await wvT.waitFor(() => (sec() && !field() && plus() ? true : null), 4000, 30), "the new row dropped by its minus");
        assert.strictEqual(win.document.activeElement, plus(), "the focus back on \"+\" after the minus");
        // The focus leaving the field ends the row as Zotero's saveTag does on blur: empty, it goes; a tag typed is
        // added and the row goes (design review 2026-12-02: it stayed typed and unsaved). The window losing the
        // focus (the field still the document's active element) keeps it. The runner's window is never raised,
        // so the blur is dispatched by hand after the focus moved (tests.md).
        const blurField = async (moveTo) => {
            const f = field();
            if (moveTo) moveTo.focus();
            f.dispatchEvent(new win.FocusEvent("blur"));
            await wvT.sleep(200); // fixed-wait: the check runs on the next task, a redraw after it
        };
        const typeOnly = (text) => {
            field().value = text;
            field().dispatchEvent(new win.Event("input", { bubbles: true }));
        };
        const key = (k) => field().dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        plus().doCommand();
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        field().focus();
        await blurField(null);
        assert.isOk(field(), "the window losing the focus keeps the field");
        // Escape with text: Zotero's editable-text goes back to its first value (empty for a new row,
        // editableText.js) and the empty row goes; nothing added.
        typeOnly("dropped");
        key("Escape");
        assert.isOk(await wvT.waitFor(() => (sec() && !field() && plus() ? true : null), 4000, 30), "Escape with text puts the field away");
        assert.strictEqual(win.document.activeElement, q("#wv-pp-tbl"), "the focus on the researchers' list after Escape");
        assert.notInclude(tagsOf(T.id), "dropped", "nothing added by Escape");
        // Enter in the empty field: the empty row goes (tagsBox.js handleKeyDown -> saveTag).
        plus().doCommand();
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        key("Enter");
        assert.isOk(await wvT.waitFor(() => (sec() && !field() ? true : null), 4000, 30), "Enter in the empty field puts it away");
        assert.strictEqual(win.document.activeElement, q("#wv-pp-tbl"), "the focus on the researchers' list after Enter");
        // A tag typed, then the focus elsewhere: added, the row put away, the focus back on "+" (it went to the
        // section's own button).
        plus().doCommand();
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        field().focus();
        typeOnly("blurtag");
        await blurField(plus());
        assert.isOk(await wvT.waitFor(() => (tagsOf(T.id).includes("blurtag") && sec() && !field() ? true : null), 4000, 30), "the tag typed added on blur, the row put away: " + tagsOf(T.id));
        assert.isOk(await wvT.waitFor(() => (win.document.activeElement === plus() ? true : null), 4000, 30), "the focus back on \"+\": " + (win.document.activeElement && (win.document.activeElement.localName + "#" + win.document.activeElement.id + "." + win.document.activeElement.className)));
        assert.isOk(rowOfTag("blurtag"), "its row in the pane");
        // An empty field the focus leaves goes away.
        plus().doCommand();
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        field().focus();
        await blurField(plus());
        assert.isOk(await wvT.waitFor(() => (sec() && !field() ? true : null), 4000, 30), "an empty field the focus leaves goes away");
        // A row's minus: the row goes and the focus with it to the researchers' list, as Zotero's minus sends it
        // to the items list (tagsBox.js updateRow).
        {
            const d = rowOfTag("blurtag").querySelector("[data-wv-pp-tagdel]");
            d.focus();
            d.doCommand();
            assert.isOk(await wvT.waitFor(() => (!tagsOf(T.id).includes("blurtag") && sec() && !rowOfTag("blurtag") ? true : null), 4000, 30), "removed by its minus");
            assert.isOk(await wvT.waitFor(() => (win.document.activeElement && win.document.activeElement.id === "wv-pp-tbl" ? true : null), 4000, 30),
                "the focus on the researchers' list: " + (win.document.activeElement && win.document.activeElement.localName + "#" + win.document.activeElement.id));
        }
        // Another researcher shown with a tag typed and not added: added to the one it was typed for, as Zotero
        // saves an open tag field before the item changes (tagsBox.js item setter -> blurOpenField).
        plus().doCommand();
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        typeOnly("switchtag");
        await show(R.Clarnet.id);
        assert.isNull(field(), "not open for another researcher");
        assert.isOk(await wvT.waitFor(() => (tagsOf(T.id).includes("switchtag") ? true : null), 4000, 30), "the tag typed added to the researcher it was typed for: " + tagsOf(T.id));
        assert.notInclude(tagsOf(R.Clarnet.id), "switchtag", "not to the one shown now");
        // A tag added on blur ends with its people.json write, late on a loaded disk (dev81g, Zotero 10, 2026-12-22:
        // "the focus on the researchers' list: toolbarbutton#" -- the end of the "blurtag" add above took the focus
        // back to "+"; a write held 1.5 s did it every time). Its end leaves what the user did meanwhile alone: a
        // field opened again keeps its text and the focus.
        await show(T.id);
        const ownSave = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleSave");
        const realSave = wv._wvPeopleSave;
        let ended = 0;
        // fixed-wait: the people.json write held 1.5 s on purpose, the late end under test
        wv._wvPeopleSave = async function (...args) { const r = await realSave.apply(this, args); await wvT.sleep(1500); ended++; return r; };
        try {
            plus().doCommand();
            assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
            field().focus();
            typeOnly("latetag");
            await blurField(plus());
            assert.isOk(await wvT.waitFor(() => (tagsOf(T.id).includes("latetag") && sec() && !field() ? true : null), 4000, 30), "fixture: added on blur, its write still under way");
            plus().doCommand();
            assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30), "the field opened again");
            field().focus();
            typeOnly("next");
            await wvT.sleep(2000); // fixed-wait: the held write (1.5 s) has ended, and its end has run
            assert.isOk(field(), "the field opened since is still open");
            assert.strictEqual(field().value, "next", "its text kept");
            assert.strictEqual(win.document.activeElement, field(), "the focus still in it");
            // The same end, once the focus has gone to a row's minus: it stays there; pressed, it goes to the list
            // (sfm-near, Zotero 10, 2026-12-24: "toolbarbutton#" again, the minus pressed within the write).
            const add = async (t) => {
                if (field()) key("Escape");
                assert.isOk(await wvT.waitFor(() => (sec() && !field() ? true : null), 4000, 30), "no field");
                plus().doCommand();
                assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
                field().focus();
                typeOnly(t);
                await blurField(plus());
                assert.isOk(rowOfTag(t) && !field(), "fixture: " + t + " added, its write still under way");
                const d = rowOfTag("latetag").querySelector("[data-wv-pp-tagdel]");
                d.focus();
                return d;
            };
            const at = () => { const ae = win.document.activeElement, r = ae && ae.closest("[data-wv-pp-tag]"); return ae ? ae.id || (r ? r.getAttribute("data-wv-pp-tag") + "'s minus" : ae.localName + "." + ae.className) : ""; };
            const went = {};
            await add("restag");
            await wvT.sleep(2000); // fixed-wait: the held write (1.5 s) has ended, and its end has run
            went.rests = at();
            const minus = await add("presstag"), n = ended;
            minus.doCommand();
            // Both held writes over (the tag's, the minus'), however long the disk took; then where the focus has come to.
            assert.isOk(await wvT.waitFor(() => (ended >= n + 2 ? true : null), 15000, 30), "the two writes ended: " + (ended - n));
            await wvT.waitFor(() => (at() === "wv-pp-tbl" ? true : null), 4000, 30);
            went.pressed = at();
            assert.deepEqual(went, { rests: "latetag's minus", pressed: "wv-pp-tbl" });
            plus().doCommand();
            assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        }
        finally {
            if (ownSave) wv._wvPeopleSave = realSave; else delete wv._wvPeopleSave;
        }
        key("Escape");
        assert.isOk(await wvT.waitFor(() => (sec() && !field() ? true : null), 4000, 30), "put away");
        assert.notInclude(tagsOf(T.id), "next", "nothing added by Escape");
    });

    // Until 1.4.0 the redraw won: the field stayed open, and a tag typed in it was not saved (seen as "an empty field
    // the focus leaves goes away" above, red on a loaded machine, 31 Dec 2026).
    it("the right pane's tag field left by the focus, the pane redrawn in the same step: an empty field goes, a typed tag is saved", async function () {
        const sec = () => q(".wv-pp-pane [data-wv-pp-sec='tags']");
        const field = () => sec() && sec().querySelector("[data-wv-pp-focus='tagadd']");
        const plus = () => sec() && sec().querySelector("toolbarbutton.add");
        const table = () => q("#wv-pp-tbl");
        const T = await wv._wvPeopleCreate("Redrawtag", "Rita");
        T.check = false;
        await wv._wvPeopleSave([T]);
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id;
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (plus() && q(".wv-pp-pane").getAttribute("data-wv-pp-person") === T.id ? true : null), 8000, 40), "fixture: in the pane");
        const at = () => { const ae = doc.activeElement; return ae === plus() ? "+" : ae === table() ? "list" : ae === field() ? "field" : ae ? ae.localName : ""; };
        // The field opened with `text`; the focus to `to` (null: only the window loses it), then `redraw`, in one step.
        const leave = async (text, to, redraw) => {
            if (field()) wv._wvPeoplePaneTagAdd(win, T.id, false);
            plus().doCommand();
            assert.isOk(await wvT.waitFor(() => field(), 4000, 30), "fixture: the field open");
            const f = field();
            f.focus();
            f.value = text;
            f.dispatchEvent(new win.Event("input", { bubbles: true }));
            if (to) to().focus();
            f.dispatchEvent(new win.FocusEvent("blur"));
            wv[redraw](win);
            assert.isFalse(f.isConnected, "fixture: the redraw took the field");
            await wvT.waitFor(() => (!field() && (!text || tagsOf(T.id).includes(text)) ? true : null), to ? 3000 : 300, 30);
            await wvT.sleep(300); // fixed-wait: the end of the tag's write, which may move the focus, has run
            return { open: !!field(), saved: !!text && tagsOf(T.id).includes(text), at: at() };
        };
        const got = {}, want = {};
        for (const [redraw, k] of [["_wvPeoplePaneFill", "pane"], ["_wvPeopleTabRender", "page"]]) {
            got[k + ", empty"] = await leave("", plus, redraw);
            want[k + ", empty"] = { open: false, saved: false, at: "+" };
            got[k + ", typed"] = await leave("wv" + k + "tag", plus, redraw);
            want[k + ", typed"] = { open: false, saved: true, at: "+" };
            got[k + ", typed, to the list"] = await leave("wv" + k + "list", table, redraw);
            want[k + ", typed, to the list"] = { open: false, saved: true, at: "list" };
        }
        assert.deepEqual(got, want);
        // Only the window lost the focus: the field stays, with what was typed.
        for (const redraw of ["_wvPeoplePaneFill", "_wvPeopleTabRender"]) {
            const r = await leave("wvhalf", null, redraw);
            assert.isTrue(r.open, "still open: " + redraw);
            assert.strictEqual(field().value, "wvhalf", "its text kept: " + redraw);
            assert.isFalse(r.saved, "nothing saved: " + redraw);
        }
        wv._wvPeoplePaneTagAdd(win, T.id, false);
        assert.isNull(field(), "put away");
    });

    // A press on "+" leaves the focus in the field: Zotero's section header stops it (collapsibleSection.js _handleMouseDown). Its
    // own "+" saves the open field, then opens a new one (tagsBox.js _handleAddButtonClick); until 1.4.0 ours dropped what was typed.
    // Real presses: a scripted click says nothing of the focus.
    it("a tag typed in the right pane, then \"+\" pressed with the mouse: the tag is saved and an empty field opens", async function () {
        const sec = () => q(".wv-pp-pane [data-wv-pp-sec='tags']");
        const field = () => sec() && sec().querySelector("[data-wv-pp-focus='tagadd']");
        const plus = () => sec() && sec().querySelector("toolbarbutton.add");
        const T = await wv._wvPeopleCreate("Presstag", "Paula");
        T.check = false;
        T.tags = ["wvhad"];
        await wv._wvPeopleSave([T]);
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id;
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (plus() && q(".wv-pp-pane").getAttribute("data-wv-pp-person") === T.id ? true : null), 8000, 40), "fixture: in the pane");
        const send = (t, x, y) => {
            const u = win.windowUtils;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(t, x, y, 0, 1, 0);
            else win.synthesizeMouseEvent(t, x, y, { button: 0, clickCount: 1 });
        };
        const got = {}, want = {}, seen = {};
        try {
            for (const held of [0, 120]) for (const redraw of ["", "_wvPeoplePaneFill", "_wvPeopleTabRender"]) for (const typed of ["", "new", "had"]) {
                const name = [held ? "held" : "at once", redraw || "no redraw", typed || "empty"].join(", ");
                const text = typed === "had" ? "wvhad" : typed ? "wvpress" + Object.keys(got).length : "", before = tagsOf(T.id);
                if (field()) wv._wvPeoplePaneTagAdd(win, T.id, false);
                plus().doCommand();
                assert.isOk(await wvT.waitFor(() => field(), 4000, 30), "fixture: the field open");
                const f = field();
                f.focus();
                assert.strictEqual(doc.activeElement, f, "fixture: the focus in it");
                f.value = text;
                f.dispatchEvent(new win.Event("input", { bubbles: true }));
                plus().scrollIntoView({ block: "nearest" });
                await wvT.sleep(50); // fixed-wait: the layout after the scroll
                const b = plus().getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
                assert.isTrue(plus().contains(doc.elementFromPoint(x, y)), "fixture: \"+\" under the pointer");
                send("mousedown", x, y);
                const took = doc.activeElement !== f;
                if (redraw && held) wv[redraw](win);
                if (held) await wvT.sleep(held); // fixed-wait: a finger holds the button this long
                send("mouseup", x, y);
                if (redraw && !held) wv[redraw](win);
                if (typed === "new" && !(redraw && held)) await wvT.waitFor(() => (tagsOf(T.id).includes(text) ? true : null), 2000, 30);
                await wvT.sleep(300); // fixed-wait: the end of the tag's write, which may move the focus, has run
                const now = tagsOf(T.id);
                got[name] = { added: now.filter((t) => !before.includes(t)), had: now.filter((t) => t === "wvhad").length, open: !!field(), left: field() ? field().value : "" };
                // The button redrawn while it is held: no press of the new one, the field is as it was, its text in it.
                const cut = !!redraw && !!held;
                want[name] = { added: typed === "new" && !cut ? [text] : [], had: 1, open: true, left: cut ? text : "" };
                if (!redraw) { got[name].focus = doc.activeElement === field(); want[name].focus = true; }
                seen[name] = (took ? "the press took the focus" : "the focus stayed") + (field() ? ", a field open" : ", no field");
            }
        }
        finally {
            wvT.pointerAway(win);
            if (field()) wv._wvPeoplePaneTagAdd(win, T.id, false);
        }
        assert.deepEqual(got, want, JSON.stringify(seen));
        // Saved first, then a new field, as Zotero's; the field does not wait for the write, and what is typed in it meanwhile is
        // kept by the save's redraw. And a second press at once: one tag, one empty field.
        const typeIn = (text) => { const f = field(); f.focus(); f.value = text; f.dispatchEvent(new win.Event("input", { bubbles: true })); };
        const pressPlus = () => {
            const b = plus().getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
            for (const t of ["mousedown", "mouseup"]) send(t, x, y);
        };
        const ownSave = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleSave"), realSave = wv._wvPeopleSave;
        let go = () => {}, asked = 0, ended = 0;
        const held = new Promise((r) => { go = () => r(null); });
        wv._wvPeopleSave = async function (...args) { asked++; await held; const r = await realSave.apply(this, args); ended++; return r; };
        try {
            plus().doCommand();
            assert.isOk(await wvT.waitFor(() => field(), 4000, 30), "fixture: the field open");
            plus().scrollIntoView({ block: "nearest" });
            await wvT.sleep(50); // fixed-wait: the layout after the scroll
            typeIn("wvfirst");
            pressPlus();
            pressPlus();
            assert.isOk(await wvT.waitFor(() => (asked ? true : null), 4000, 30), "fixture: the write asked for, and held");
            const fresh = field();
            assert.strictEqual(fresh.value, "", "an empty field after the two presses");
            assert.strictEqual(sec().querySelectorAll("[data-wv-pp-focus='tagadd']").length, 1, "one field");
            typeIn("abc");
            go();
            assert.isOk(await wvT.waitFor(() => (ended && !fresh.isConnected ? true : null), 8000, 30), "fixture: the write ended and redrew the pane");
            await wvT.sleep(300); // fixed-wait: anything the end of the write still does
            assert.strictEqual(asked, 1, "saved once");
            assert.strictEqual(tagsOf(T.id).filter((t) => t === "wvfirst").length, 1, "the first tag saved");
            assert.notInclude(tagsOf(T.id), "abc", "the second not yet");
            assert.strictEqual(field() && field().value, "abc", "what was typed meanwhile is still in the field");
            assert.strictEqual(doc.activeElement, field(), "the focus still in it");
        }
        finally {
            go();
            if (ownSave) wv._wvPeopleSave = realSave; else delete wv._wvPeopleSave;
            wvT.pointerAway(win);
            if (field()) wv._wvPeoplePaneTagAdd(win, T.id, false);
        }
    });

    // MJT, 31 Dec 2026: "For the researchers tags, why not do the same as item tags?" Tried beside Zotero's own section with the
    // same presses, on Zotero 11.0.1 and 10.0.12.
    it("the right pane's tag field and the keys, as in Zotero's Tags: Tab saves and stays, Shift+Enter keeps an empty field, Enter and Escape go to the list", async function () {
        const sec = () => q(".wv-pp-pane [data-wv-pp-sec='tags']");
        const field = () => sec() && sec().querySelector("[data-wv-pp-focus='tagadd']");
        const plus = () => sec() && sec().querySelector("toolbarbutton.add");
        const T = await wv._wvPeopleCreate("Keystag", "Kim");
        T.check = false;
        await wv._wvPeopleSave([T]);
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id;
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (plus() && q(".wv-pp-pane").getAttribute("data-wv-pp-person") === T.id ? true : null), 8000, 40), "fixture: in the pane");
        const at = () => { const ae = doc.activeElement; return ae === field() ? "field" : ae === q("#wv-pp-tbl") ? "list" : ae === plus() ? "+" : ae ? ae.localName : ""; };
        const got = {}, want = {}, stays = "field", list = "list";
        for (const [name, text, k, shift, added, where] of [
            ["Enter, typed", "wvka", "Enter", false, true, stays], ["Shift+Enter, typed", "wvkb", "Enter", true, true, stays],
            ["Tab, typed", "wvkc", "Tab", false, true, stays], ["Shift+Tab, typed", "wvkd", "Tab", true, true, stays],
            ["Shift+Enter, empty", "", "Enter", true, false, stays], ["Enter, empty", "", "Enter", false, false, list],
            ["Escape, typed", "wvke", "Escape", false, false, list], ["Escape, empty", "", "Escape", false, false, list]]) {
            wv._wvPeoplePaneTagAdd(win, T.id, true);
            const f = field();
            assert.strictEqual(doc.activeElement, f, "fixture: the focus in the field");
            f.value = text;
            f.dispatchEvent(new win.Event("input", { bubbles: true }));
            wvT.realKey(win, k, shift ? { shift: true } : null);
            await wvT.sleep(500); // fixed-wait: the save, its redraw and what its end does to the focus
            got[name] = { added: !!text && tagsOf(T.id).includes(text), open: !!field(), left: field() ? field().value : "", at: at() };
            want[name] = { added, open: where === stays, left: "", at: where };
        }
        assert.deepEqual(got, want);
        // A key held down: its repeats never send the focus to the list, where Enter opens the researcher's page.
        wv._wvPeoplePaneTagAdd(win, T.id, true);
        for (const k of ["Enter", "Escape"]) {
            field().dispatchEvent(new win.KeyboardEvent("keydown", { key: k, repeat: true, bubbles: true, cancelable: true }));
            assert.strictEqual(at(), "field", k + " held: the field stays");
        }
        wv._wvPeoplePaneTagAdd(win, T.id, false);
        // Tab in an empty field is not held: it leaves, and the field goes.
        wv._wvPeoplePaneTagAdd(win, T.id, true);
        wvT.realKey(win, "Tab");
        assert.isOk(await wvT.waitFor(() => (!field() ? true : null), 4000, 30), "an empty field lets Tab go");
    });

    it("a tag of the right pane pressed: its name is changed where it stands, as in Zotero's Tags, for this researcher only", async function () {
        const row = (t) => q(".wv-pp-pane .wv-pp-tagrow[data-wv-pp-tag='" + t + "']");
        const input = (t) => row(t) && row(t).querySelector("editable-text input");
        const T = await wv._wvPeopleCreate("Edittag", "Eva"), O = await wv._wvPeopleCreate("Othertag", "Oto");
        T.check = O.check = false;
        const v = wv._wvPeopleViewOf(win);
        const start = async (tags) => {
            wv._wvPeopleGetRec(T.id).tags = tags; wv._wvPeopleGetRec(O.id).tags = ["wvea"];
            await wv._wvPeopleSave([T, O]);
            v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id; v.paneTagAdd = null; v.tagEdit = null;
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => input(tags[0]), 8000, 40), "fixture: the row");
            row(tags[0]).scrollIntoView({ block: "nearest" });
            wvT.realClick(win, input(tags[0]));
            assert.strictEqual(doc.activeElement, input(tags[0]), "a press opens the name");
        };
        const tap = (el) => { el.scrollIntoView({ block: "nearest" }); wvT.realClick(win, el); };
        const type = (text) => { const i = doc.activeElement; i.value = text; i.dispatchEvent(new win.Event("input", { bubbles: true })); };
        const at = () => { const ae = doc.activeElement; return ae === q("#wv-pp-tbl") ? "list" : ae && ae.closest(".wv-pp-tagnew") ? "new" : ae && ae.closest(".wv-pp-tagrow") ? "in " + ae.closest(".wv-pp-tagrow").getAttribute("data-wv-pp-tag") : ae ? ae.localName : ""; };
        const got = {}, want = {};
        for (const [name, typed, end, tags, where] of /** @type {Array<[string, string, () => any, string[], string]>} */ ([
            ["Enter", "wvenew", () => wvT.realKey(win, "Enter"), ["wveb", "wvenew"], "list"],
            ["the list pressed", "wvenew", () => q("#wv-pp-tbl").focus(), ["wveb", "wvenew"], "list"],
            ["Escape", "wvenew", () => wvT.realKey(win, "Escape"), ["wvea", "wveb"], "list"],
            ["Shift+Enter", "wvenew", () => wvT.realKey(win, "Enter", { shift: true }), ["wveb", "wvenew"], "new"],
            ["one it has", "wveb", () => wvT.realKey(win, "Enter"), ["wveb"], "list"],
            ["emptied", "", () => wvT.realKey(win, "Enter"), ["wveb"], "list"],
            ["emptied, then the list", "", () => q("#wv-pp-tbl").focus(), ["wveb"], "list"],
            ["another case of one others have", "WVEA", () => wvT.realKey(win, "Enter"), ["wvea", "wveb"], "list"],
            ["drawn again, then Enter", "wvenew", () => { wv._wvPeopleTabRender(win); wvT.realKey(win, "Enter"); }, ["wveb", "wvenew"], "list"],
            ["drawn again, then Escape", "wvenew", () => { wv._wvPeopleTabRender(win); wvT.realKey(win, "Escape"); }, ["wvea", "wveb"], "list"],
            ["another name pressed", "wvenew", () => tap(input("wveb")), ["wveb", "wvenew"], "in wveb"],
            ["+ pressed", "wvenew", () => { tap(q(".wv-pp-pane [data-wv-pp-sec='tags'] toolbarbutton.add")); }, ["wveb", "wvenew"], "new"],
            ["its own minus pressed", "wvenew", () => tap(row("wvea").querySelector("[data-wv-pp-tagdel]")), ["wveb"], "list"],
            ["another researcher shown", "wvenew", () => { v.paneSel = O.id; wv._wvPeoplePaneFill(win); q("#wv-pp-tbl").focus(); }, ["wveb", "wvenew"], "list"]])) {
            await start(["wvea", "wveb"]);
            type(typed);
            end();
            await wvT.sleep(400); // fixed-wait: the save, its redraw and what its end does to the focus
            got[name] = { tags: tagsOf(T.id), other: tagsOf(O.id), at: at(), typed: !!v.tagEdit };
            want[name] = { tags, other: ["wvea"], at: where, typed: false };
        }
        assert.deepEqual(got, want);
        for (const r of [T, O]) await wv._wvPeopleRemove(r.id);
    });

    it("a tag's name being changed while another window changes the same researcher: both changes hold", async function () {
        const T = await wv._wvPeopleCreate("Twowintag", "Tia");
        T.check = false; T.tags = ["wvone", "wvtwo"];
        await wv._wvPeopleSave([T]);
        const before = Zotero.getMainWindows(), B = await wvT.openMainWindow();
        assert.isOk(B, "fixture: a second main window");
        const show = async (w) => {
            if (w !== win) wv._wvPeopleTabOpen(w, {});
            const v = await wvT.waitFor(() => wv._wvPeopleViewOf(w), 8000, 40);
            v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id; v.paneTagAdd = null; v.tagEdit = null;
            wv._wvPeopleTabRender(w);
        };
        const input = (w, t) => { const r = wv._wvPeopleRootOf(w); return r && r.querySelector(".wv-pp-pane .wv-pp-tagrow[data-wv-pp-tag='" + t + "'] editable-text input"); };
        const type = (i, text) => { i.focus(); i.value = text; i.dispatchEvent(new (i.ownerDocument.defaultView).Event("input", { bubbles: true })); };
        try {
            await show(win); await show(B);
            assert.isOk(await wvT.waitFor(() => (input(win, "wvone") && input(B, "wvone") ? true : null), 8000, 40), "fixture: in both windows");
            // Another tag added there: the name here stays open with its text, then is saved beside it.
            type(input(win, "wvone"), "wvnew");
            await wv._wvPeopleTagApply(B, [T.id], "wvadded", true);
            assert.strictEqual(input(win, "wvone").value, "wvnew", "what is typed is kept");
            input(win, "wvone").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => (tagsOf(T.id).includes("wvnew") ? true : null), 4000, 30), "saved: " + tagsOf(T.id));
            assert.deepEqual(tagsOf(T.id), ["wvadded", "wvnew", "wvtwo"]);
            // The very tag changed there first: that change holds, and nothing is added or lost.
            type(input(win, "wvtwo"), "wvmine");
            await wv._wvPeopleTagEdit(B, T.id, "wvtwo", "wvtheirs");
            await wvT.sleep(400); // fixed-wait: the end of the name's field here, its row gone
            assert.deepEqual(tagsOf(T.id), ["wvadded", "wvnew", "wvtheirs"]);
            assert.isOk(input(win, "wvtheirs") && input(B, "wvtheirs"), "the new name in both windows");
        }
        finally {
            try { wv._wvPeopleTabClose(B); } catch (e) {}
            await wvT.closeMainWindowsBut(before);
            await wvT.closedMainWindowsGone();
            await wv._wvPeopleRemove(T.id);
        }
    });

    it("several lines pasted in the right pane's tag field, or in a tag's name: one tag each, saved once", async function () {
        const sec = () => q(".wv-pp-pane [data-wv-pp-sec='tags']");
        const field = () => sec() && sec().querySelector("[data-wv-pp-focus='tagadd']");
        const at = () => { const ae = doc.activeElement; return ae === field() ? "field" : ae === q("#wv-pp-tbl") ? "list" : ae ? ae.localName : ""; };
        const paste = async (text) => { Zotero.Utilities.Internal.copyTextToClipboard(text); win.goDoCommand("cmd_paste"); await wvT.sleep(150); /* fixed-wait: a name's field turns to several lines on the next task */ };
        const type = (text) => { const i = doc.activeElement; i.value = text; i.dispatchEvent(new win.Event("input", { bubbles: true })); i.setSelectionRange(text.length, text.length); };
        const T = await wv._wvPeopleCreate("Pastetag", "Pam");
        T.check = false;
        const v = wv._wvPeopleViewOf(win);
        const ownSave = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleSave"), realSave = wv._wvPeopleSave;
        const got = {}, want = {};
        let saves = 0;
        const start = async () => {
            wv._wvPeopleGetRec(T.id).tags = ["wvhas"];
            await wv._wvPeopleSave([T]);
            v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id; v.paneTagAdd = null; v.tagDraft = null; v.tagEdit = null;
            wv._wvPeopleTabRender(win);
            assert.isOk(await wvT.waitFor(() => sec(), 8000, 40), "fixture: in the pane");
            wv._wvPeoplePaneTagAdd(win, T.id, true);
        };
        wv._wvPeopleSave = function (...a) { saves++; return realSave.apply(this, a); };
        try {
            for (const [name, end, open, where] of /** @type {Array<[string, () => any, boolean, string]>} */ ([
                ["Shift+Enter", () => wvT.realKey(win, "Enter", { shift: true }), true, "field"],
                ["Tab", () => wvT.realKey(win, "Tab"), true, "field"],
                ["+", () => wvT.realClick(win, sec().querySelector("toolbarbutton.add")), true, "field"],
                ["the list", () => q("#wv-pp-tbl").focus(), false, "list"],
                ["drawn again, then Shift+Enter", () => { wv._wvPeopleTabRender(win); wvT.realKey(win, "Enter", { shift: true }); }, true, "field"]])) {
                await start();
                type("wvp0 ");
                await paste("wvp1\r\nwvp2\n\nwvhas");
                const shown = field().localName + ": " + field().value;
                saves = 0;
                end();
                await wvT.sleep(400); // fixed-wait: the save, its redraw and what its end does to the focus
                got[name] = { shown, tags: tagsOf(T.id), saves, open: !!field(), now: field() ? field().localName + ": " + field().value : "", at: at() };
                want[name] = { shown: "textarea: wvp0 wvp1\nwvp2\n\nwvhas", tags: ["wvhas", "wvp0 wvp1", "wvp2"], saves: 1, open, now: open ? "input: " : "", at: where };
            }
            // Enter is a new line there; Escape drops them all.
            await start();
            await paste("wvp1\nwvp2");
            wvT.realKey(win, "Enter");
            assert.strictEqual(field().value, "wvp1\nwvp2\n", "Enter: a new line");
            wvT.realKey(win, "Escape");
            await wvT.sleep(300); // fixed-wait: nothing is saved
            assert.deepEqual([tagsOf(T.id), !!field(), at()], [["wvhas"], false, "list"], "Escape");
            // In a tag's name.
            await start();
            wv._wvPeoplePaneTagAdd(win, T.id, false);
            const name = () => q(".wv-pp-pane .wv-pp-tagrow[data-wv-pp-tag='wvhas'] editable-text");
            wvT.realClick(win, name().querySelector("input"));
            doc.activeElement.select();
            await paste("wvn1\nwvn2");
            assert.strictEqual(name().querySelector("textarea") && name().querySelector("textarea").value, "wvn1\nwvn2", "a name on several lines");
            // Escape: the name back, on one line again, where Enter saves.
            wvT.realKey(win, "Escape");
            await wvT.sleep(300); // fixed-wait: nothing is saved
            assert.deepEqual([tagsOf(T.id), !!name().querySelector("textarea"), name().querySelector("input").value, at()], [["wvhas"], false, "wvhas", "list"], "Escape: one line again");
            wvT.realClick(win, name().querySelector("input"));
            doc.activeElement.select();
            await paste("wvn1\nWVN1\nwvn2");
            assert.strictEqual(name().querySelector("textarea").value, "wvn1\nWVN1\nwvn2", "several lines again");
            // Enter in the middle: a new line, nothing saved, the focus where it was.
            const area = name().querySelector("textarea");
            area.setSelectionRange(2, 2);
            saves = 0;
            wvT.realKey(win, "Enter");
            await wvT.sleep(400); // fixed-wait: a save would have run
            assert.deepEqual([area.value, saves, tagsOf(T.id), doc.activeElement === area, area.isConnected], ["wv\nn1\nWVN1\nwvn2", 0, ["wvhas"], true, true], "Enter: a new line");
            // One spelling between the lines too.
            area.value = "wvn1\nWVN1\nwvn2";
            area.dispatchEvent(new win.Event("input", { bubbles: true }));
            wvT.realKey(win, "Enter", { shift: true });
            await wvT.waitFor(() => (!name() ? true : null), 4000, 30);
            await wvT.sleep(300); // fixed-wait: a second save would have run
            assert.deepEqual([tagsOf(T.id), saves, at()], [["wvn1", "wvn2"], 1, "list"], "in the place of the name, one tag each");
        }
        finally { if (ownSave) wv._wvPeopleSave = realSave; else delete wv._wvPeopleSave; }
        assert.deepEqual(got, want);
        await wv._wvPeopleRemove(T.id);
    });

    it("\"a, b\" or \"a; b\" pasted in the right pane's tag field, or in a tag's name: Zotero's own window splits it", async function () {
        const sec = () => q(".wv-pp-pane [data-wv-pp-sec='tags']");
        const field = () => sec() && sec().querySelector("[data-wv-pp-focus='tagadd']");
        const paste = async (text) => { Zotero.Utilities.Internal.copyTextToClipboard(text); win.goDoCommand("cmd_paste"); await wvT.sleep(400); /* fixed-wait: the save and its redraw */ };
        const T = await wv._wvPeopleCreate("Splittag", "Sam");
        T.check = false;
        const v = wv._wvPeopleViewOf(win), asked = [];
        let answer = null;
        const own = Object.getOwnPropertyDescriptor(win, "openDialog"), real = win.openDialog;
        // Zotero's window itself is modal: it stands in for the person's answer, what it is asked is looked at.
        win.openDialog = function (url, ...a) {
            if (!/longTagFixer/.test(String(url))) return real.call(win, url, ...a);
            asked.push([a[2].oldTag, a[2].delimiter, a[2].isTagsBox]);
            a[3].result = answer;
            return null;
        };
        const got = {}, want = {};
        try {
            for (const inName of [false, true]) for (const [name, typed, text, result, ask, added, left] of /** @type {Array<[string, string, string, any, any, string[], string]>} */ ([
                ["split", "", "wvs1, wvs2", { op: "split", tags: ["wvs1", "wvs2"] }, ["wvs1, wvs2", ",", true], ["wvs1", "wvs2"], ""],
                ["with a semicolon", "", "wvs1; wvs2", { op: "split", tags: ["wvs1", "wvs2"] }, ["wvs1; wvs2", ";", true], ["wvs1", "wvs2"], ""],
                ["one of the two kept", "", "wvs1, wvs2", { op: "split", tags: ["wvs2"] }, ["wvs1, wvs2", ",", true], ["wvs2"], ""],
                ["not split", "", "wvs1, wvs2", { op: "keep" }, ["wvs1, wvs2", ",", true], ["wvs1, wvs2"], ""],
                ["closed", "wvs", "1, wvs2", false, ["wvs1, wvs2", ",", true], [], "wvs"],
                ["no two words", "", "wvs1,", null, null, [], "wvs1,"]])) {
                const key = (inName ? "a name: " : "the field: ") + name;
                wv._wvPeopleGetRec(T.id).tags = ["wvhas"];
                await wv._wvPeopleSave([T]);
                v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id; v.paneTagAdd = null; v.tagDraft = null; v.tagEdit = null;
                wv._wvPeopleTabRender(win);
                assert.isOk(await wvT.waitFor(() => sec(), 8000, 40), "fixture: in the pane");
                if (inName) wvT.realClick(win, sec().querySelector("editable-text input")); else wv._wvPeoplePaneTagAdd(win, T.id, true);
                const i = doc.activeElement;
                i.value = typed;
                i.dispatchEvent(new win.Event("input", { bubbles: true }));
                i.setSelectionRange(typed.length, typed.length);
                answer = result;
                asked.length = 0;
                await paste(text);
                const f = inName ? sec().querySelector("editable-text input") : field();
                got[key] = { asked: asked.slice(), tags: tagsOf(T.id), left: inName && added.length ? "" : f ? f.value : "no field" };
                want[key] = { asked: ask ? [ask] : [], tags: (inName && added.length ? [] : ["wvhas"]).concat(added).sort(), left };
                v.tagEdit = null;
                wvT.realKey(win, "Escape");
            }
        }
        finally { if (own) Object.defineProperty(win, "openDialog", own); else delete win.openDialog; }
        assert.deepEqual(got, want);
        await wv._wvPeopleRemove(T.id);
    });

    it("tags in the order of Zotero's own lists, in the right pane and in the selector: the emoji first, 9 before 10", async function () {
        const names = ["zebra", "Zed", "éclair", "Émile", "eclat", "wv 10", "wv 9", "\u{1F600} smile", "_low", "Apple", "apple pie"];
        const T = await wv._wvPeopleCreate("Ordertag", "Olga");
        T.check = false; T.tags = names.slice();
        await wv._wvPeopleSave([T]);
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = ""; v.tagSel = []; v.tagQ = ""; v.checked = new Set(); v.paneSel = T.id;
        wv._wvPeopleTabRender(win);
        const rows = () => qa(".wv-pp-pane [data-wv-pp-sec='tags'] .wv-pp-tagrow").map((r) => r.getAttribute("data-wv-pp-tag"));
        assert.isOk(await wvT.waitFor(() => (rows().length === names.length ? true : null), 8000, 40), "fixture: in the pane");
        const zotero = names.slice().sort((a, b) => /** @type {any} */ (Zotero.Tags).compareTagsOrder(Zotero.Libraries.userLibraryID, a, b));
        assert.deepEqual(rows(), zotero, "the right pane");
        assert.deepEqual(tagNames().filter((n) => names.includes(n)), zotero, "the selector");
        assert.strictEqual(zotero[0], "\u{1F600} smile", "the emoji first");
        assert.isBelow(rows().indexOf("wv 9"), rows().indexOf("wv 10"), "9 before 10");
        // Two names Zotero's collation holds equal: one order, whichever came first.
        const pair = ["pêche", "péché"], seen = [];
        for (const tags of [pair, pair.slice().reverse()]) {
            wv._wvPeopleGetRec(T.id).tags = tags.slice();
            wv._wvPeopleTabRender(win);
            seen.push(rows().join(), tagNames().filter((n) => pair.includes(n)).join());
        }
        assert.strictEqual(new Set(seen).size, 1, "one order for both, in both lists: " + seen.join(" | "));
        wv._wvPeopleGetRec(T.id).tags = names.slice();
        // A coloured one before them all.
        const colors = wv._wvPeopleTagColors().slice();
        try {
            await wv._wvPeopleTagColorSet(win, "wv 10", "#ff6666", 0);
            wv._wvPeopleTabRender(win);
            assert.strictEqual(rows()[0], "wv 10", "the coloured one first");
        }
        finally {
            if (!colors.some((c) => c.name === "wv 10")) await wv._wvPeopleTagColorSet(win, "wv 10", null);
            await wv._wvPeopleRemove(T.id);
        }
    });

    // Review of 26 Dec 2026, G17.
    it("a tag renamed or deleted in one window: the other window's list, filtered by it, follows", async function () {
        const before = Zotero.getMainWindows();
        const B = await wvT.openMainWindow();
        assert.isOk(B, "fixture: a second main window");
        try {
            // The record as it is now: a case above has people.json read again.
            const rec = wv._wvPeopleGetRec(R.Bourouval.id);
            rec.tags = ["wvtwo", "wvkeep"];
            await wv._wvPeopleSave([rec]);
            wv._wvPeopleTabOpen(B, {});
            const v = await wvT.waitFor(() => wv._wvPeopleViewOf(B), 8000, 40);
            assert.isOk(v, "fixture: the Researchers in it");
            v.sel = null; v.view = "table"; v.filter = "all"; v.fix = null; v.q = "";
            v.tagSel = ["wvtwo"];
            wv._wvPeopleTabRender(B);
            const listed = () => { const t = wv._wvPeopleTableIds(B); return t && t.length === 1 && t[0] === R.Bourouval.id ? true : null; };
            assert.isOk(await wvT.waitFor(listed, 8000, 40), "fixture: filtered by the tag");
            await wv._wvPeopleTagRename(win, "wvtwo", "wvthree");
            assert.deepEqual(wv._wvPeopleViewOf(B).tagSel, ["wvthree"], "renamed in the other window's selection");
            assert.isOk(await wvT.waitFor(listed, 4000, 40), "its list as it was: " + wv._wvPeopleTableIds(B));
            await wv._wvPeopleTagDelete(win, "wvthree", false);
            assert.deepEqual(wv._wvPeopleViewOf(B).tagSel, [], "deleted: no longer selected");
            assert.isOk(await wvT.waitFor(() => (wv._wvPeopleTableIds(B).length > 1 ? true : null), 4000, 40), "everybody listed again: " + wv._wvPeopleTableIds(B));
        }
        finally {
            try { wv._wvPeopleTabClose(B); } catch (e) {}
            await wvT.closeMainWindowsBut(before);
            await wvT.closedMainWindowsGone();
        }
    });
});
