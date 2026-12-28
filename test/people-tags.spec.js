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
        // The rows: tags-box's grid (12-px icon, the name, a 20-px button; 4-px gaps), 16 px in.
        const conv = rowOfTag("convection");
        assert.isTrue(conv.classList.contains("colored"), "the coloured one marked");
        assert.strictEqual(css(conv).display, "grid");
        assert.match(css(conv).gridTemplateColumns, /^12px \S+ 20px$/, "tags-box's columns: " + css(conv).gridTemplateColumns);
        assert.strictEqual(css(conv).columnGap, "4px");
        assert.strictEqual(css(sec().querySelector(".wv-pp-tagsbody")).paddingInlineStart, "16px", "the body 16 px in, as tags-box's");
        // Zotero's 12-px drawings at the skin root (the files exist: a path is a claim), the filled one for a
        // coloured tag, in its colour; its name bold.
        for (const f of ["tag.svg", "tag-fill.svg"]) assert.isTrue((await win.fetch("chrome://zotero/skin/" + f)).ok, "chrome://zotero/skin/" + f + " exists");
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
        assert.strictEqual(win.document.activeElement, plus(), "the focus back on \"+\"");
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
        assert.strictEqual(win.document.activeElement, plus(), "the focus back on \"+\" after Escape");
        assert.notInclude(tagsOf(T.id), "dropped", "nothing added by Escape");
        // Enter in the empty field: the empty row goes (tagsBox.js handleKeyDown -> saveTag).
        plus().doCommand();
        assert.isOk(await wvT.waitFor(() => (field() ? true : null), 4000, 30));
        key("Enter");
        assert.isOk(await wvT.waitFor(() => (sec() && !field() ? true : null), 4000, 30), "Enter in the empty field puts it away");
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
