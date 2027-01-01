/* global describe, it, before, after, assert, Zotero */

// The tag chips of the tabs funnel (issue #78 C, plan §3, §6): one chip per
// tag NAME the open tabs of every window carry, in Zotero's order (coloured by
// position, then emoji, then the collation) with a break after the coloured
// ones, a muted count of open tabs, click includes and Alt+click excludes as
// the file-type tiles do, a picked tag kept at 0, a chip faded when the other
// choices hide all its tabs; a library's colours side by side when libraries
// colour a name differently (Q18). The rows: a tab passes when its item (own
// tags and its parent's) carries every included tag and no excluded one; a
// row without an item carries no tag (Q17); an item not loaded yet is kept.
// The popups are driven on scratch hosts with the surfaces' refresh hooks and
// the open-tabs reader stubbed; the plugin-global state is saved and restored.

describe("Weavero — tabs funnel: tag chips", function () {
    this.timeout(30000);
    let wv, lib, win, doc, a, b, saved;
    const X = "http://www.w3.org/1999/xhtml";
    const TA = "wvttchipalpha", TS = "wvttchipshared";

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        if (!wv || !lib) wvT.absent("plugin");
        for (const m of ["_wvTabsTagBlock", "_wvTabsTagTabs", "_rowPassesTagFilter", "_wvTabsLibVisible", "_toggleTabsMenuFileTypePopup",
            "_wvWTToggleFileTypePopup", "_wvApplyTabsMenuRowFilters", "_wvTabsFilterAnyActive", "_wvTmPanelIndex", "_wvTmPanelDrop"]) wvT.method(m);
        win = wvT.win();
        doc = win.document;
        a = await wvT.createItem("book", { title: "WV-TEST tag chips alpha" });
        a.addTag(TA);
        a.addTag(TS);
        await a.saveTx();
        b = await wvT.createItem("journalArticle", { title: "WV-TEST tag chips beta" });
        b.addTag(TS);
        await b.saveTx();
        saved = { ft: wv._tabsMenuFileTypeFilter, lf: wv._tabsMenuLibraryFilter, tf: wv._tabsMenuTagFilter };
    });

    after(async function () {
        wv._tabsMenuFileTypeFilter = saved.ft;
        wv._tabsMenuLibraryFilter = saved.lf;
        if (saved.tf === undefined) delete wv._tabsMenuTagFilter;
        else wv._tabsMenuTagFilter = saved.tf;
        await wvT.erase(a, b);
    });

    const fresh = () => {
        wv._tabsMenuFileTypeFilter = { include: new Set(), exclude: new Set() };
        wv._tabsMenuLibraryFilter = new Map();
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
    };

    /** Replace members of `host` for the call, restoring own and inherited ones after. */
    function withStubs(host, stubs, fn) {
        const kept = Object.keys(stubs).map((name) => {
            const own = Object.prototype.hasOwnProperty.call(host, name);
            const orig = host[name];
            host[name] = stubs[name];
            return { name, own, orig };
        });
        try { return fn(); }
        finally { for (const s of kept) { if (s.own) host[s.name] = s.orig; else delete host[s.name]; } }
    }
    const el = (tag, id) => { const e = /** @type {any} */ (doc.createElementNS(X, tag)); if (id) e.id = id; return e; };
    const click = (node, alt) => node.dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: !!alt }));
    const chips = (pop) => [...pop.querySelectorAll(".wv-tabs-tag-chip")];
    const chip = (pop, name) => chips(pop).find((c) => c.dataset.tag === name);
    const U = () => Zotero.Libraries.userLibraryID;

    /** Open the main funnel's popup on a scratch host over the given open tabs
     *  and tag colours; `fn(pop, host, anchor, calls)` runs while it is open. */
    function withMainPopup(tabs, colors, fn) {
        const host = el("div"), anchor = el("button");
        host.appendChild(anchor);
        doc.documentElement.appendChild(host);
        const calls = [];
        try {
            withStubs(Zotero.Tags, { getColor: (libID, name) => (colors[name] && colors[name][libID]) || false }, () => {
                withStubs(wv, {
                    _wvTabsTagTabs: () => tabs,
                    _refreshFileTypeFilterButtonState: () => calls.push("btn"),
                    _wvRegroupTabsMenu: () => calls.push("regroup"),
                }, () => {
                    wv._toggleTabsMenuFileTypePopup(win, host, anchor);
                    const pop = host.querySelector("#wv-tabs-menu-filetype-popup");
                    assert.isOk(pop, "the main popup");
                    try { fn(pop, host, anchor, calls); }
                    finally { if (host.querySelector("#wv-tabs-menu-filetype-popup")) wv._toggleTabsMenuFileTypePopup(win, host, anchor); }
                });
            });
        }
        finally {
            lib.wvDismissOff(wv, "_wvFileTypeOutsideClose");
            wv._wvTmPanelDrop(host);
            host.remove();
        }
    }

    it("the open tabs are read from every main window's Zotero_Tabs through the index: library and itemless tabs give nothing", () => {
        const scratch = el("div");
        const fakeWin = { Zotero_Tabs: { _tabs: [
            { id: "zotero-pane", type: "library" },
            { id: "wvtt-a", type: "reader", data: { itemID: a.id } },
            { id: "wvtt-b", type: "reader-unloaded", data: { itemID: b.id } },
            { id: "wvtt-people", type: "wv-people", data: {} },
        ] } };
        try {
            const got = withStubs(Zotero, { getMainWindows: () => [fakeWin] }, () => wv._wvTabsTagTabs(wv._wvTmPanelIndex(scratch)));
            assert.deepEqual(got.map((t) => t.libraryID), [a.libraryID, b.libraryID], "one entry per item tab");
            assert.sameMembers(got[0].names, [TA, TS], "the item's tags");
            assert.sameMembers(got[1].names, [TS]);
            assert.strictEqual(got[0].item, a, "the item the file-type tiles read");
        }
        finally { wv._wvTmPanelDrop(scratch); }
    });

    it("one chip per tag name with its count of open tabs, in Zotero's order, a break after the coloured ones, the tooltip", () => {
        fresh();
        const tabs = [
            { libraryID: U(), names: ["zeta", "Alpha", "red"], kind: "book" },
            { libraryID: U(), names: ["Alpha", "🔥 hot"], kind: "book" },
        ];
        withMainPopup(tabs, { red: { [U()]: { color: "#ff6666", position: 0 } } }, (pop) => {
            assert.deepEqual(chips(pop).map((c) => c.dataset.tag), ["red", "🔥 hot", "Alpha", "zeta"], "coloured, then emoji, then by name");
            const sep = pop.querySelector(".wv-tabs-menu-tag-row > .wv-tabs-tag-sep");
            assert.isOk(sep, "a break");
            assert.strictEqual(sep.previousElementSibling.dataset.tag, "red", "after the coloured chips");
            assert.strictEqual(chip(pop, "Alpha").querySelector(".wv-tabs-tag-count").textContent, "2", "Alpha: two tabs");
            assert.strictEqual(chip(pop, "zeta").querySelector(".wv-tabs-tag-count").textContent, "1");
            assert.isTrue(chip(pop, "red").classList.contains("wv-filter-tag-colored"), "a coloured tag is coloured");
            assert.include(chip(pop, "red").style.getPropertyValue("--wv-tag-color"), "#ff6666", "with Zotero's colour");
            assert.isTrue(chip(pop, "🔥 hot").classList.contains("wv-filter-tag-emoji"), "an emoji tag");
            assert.include(chip(pop, "Alpha").title, "Alpha (2)", "the tooltip names the tag and its count");
            assert.strictEqual(chip(pop, "Alpha").getAttribute("aria-pressed"), "false");
            assert.strictEqual(pop.querySelector(".wv-filter-clear-btn").style.visibility, "hidden", "nothing chosen: the clear bar is hidden");
        });
    });

    it("libraries that colour a name differently: one circle per colour with a slash, the tooltip names the libraries (Q18)", () => {
        fresh();
        const other = 999999;
        const tabs = [
            { libraryID: U(), names: ["multi"], kind: "book" },
            { libraryID: other, names: ["multi"], kind: "book" },
        ];
        withMainPopup(tabs, { multi: { [U()]: { color: "#ff6666", position: 0 }, [other]: { color: "#5fb236", position: 1 } } }, (pop) => {
            const c = chip(pop, "multi");
            assert.isTrue(c.classList.contains("wv-tabs-tag-multi"));
            assert.lengthOf(c.querySelectorAll(".wv-tabs-tag-dot"), 2, "two colours");
            assert.lengthOf(c.querySelectorAll(".wv-tabs-tag-slash"), 1, "one slash between");
            assert.include(c.querySelectorAll(".wv-tabs-tag-dot")[0].style.getPropertyValue("--wv-dot-color"), "#ff6666", "My Library's colour first");
            assert.strictEqual(c.querySelector(".wv-tabs-tag-count").textContent, "2", "one chip for the name");
            assert.include(c.title, "\n", "a second tooltip line for the colours");
        });
    });

    it("click includes, Alt+click excludes, the surface refreshes, the funnel is on; Clear clears the tags too", () => {
        fresh();
        const tabs = [{ libraryID: U(), names: ["Alpha", "zeta"], kind: "book" }];
        withMainPopup(tabs, {}, (pop, _host, _anchor, calls) => {
            click(chip(pop, "Alpha"));
            assert.isTrue(wv._tabsMenuTagFilter.include.has("Alpha"), "click includes");
            assert.deepEqual(calls, ["btn", "regroup"], "the main surface refreshed");
            assert.strictEqual(chip(pop, "Alpha").dataset.selected, "true", "re-rendered selected");
            assert.strictEqual(chip(pop, "Alpha").getAttribute("aria-pressed"), "true");
            assert.isTrue(wv._wvTabsFilterAnyActive(), "a tag choice is a filter");
            assert.notStrictEqual(pop.querySelector(".wv-filter-clear-btn").style.visibility, "hidden", "the clear bar shows");
            click(chip(pop, "zeta"), true);
            assert.isTrue(wv._tabsMenuTagFilter.exclude.has("zeta"), "Alt+click excludes");
            assert.strictEqual(chip(pop, "zeta").getAttribute("aria-pressed"), "mixed");
            click(chip(pop, "Alpha"), true);
            assert.isFalse(wv._tabsMenuTagFilter.include.has("Alpha"), "Alt+click on an included tag");
            assert.isTrue(wv._tabsMenuTagFilter.exclude.has("Alpha"), "excludes it instead");
            click(chip(pop, "Alpha"), true);
            assert.isFalse(wv._tabsMenuTagFilter.exclude.has("Alpha"), "Alt+click again lets it go");
            click(chip(pop, "Alpha"), true);
            click(chip(pop, "Alpha"));
            assert.deepEqual([[...wv._tabsMenuTagFilter.include], [...wv._tabsMenuTagFilter.exclude]], [[], ["zeta"]], "a plain click on an excluded tag: back, the other stays excluded");
            click(pop.querySelector(".wv-filter-clear-icon"));
            assert.strictEqual(wv._tabsMenuTagFilter.include.size + wv._tabsMenuTagFilter.exclude.size, 0, "Clear and Close clears the tags");
            assert.isFalse(wv._wvTabsFilterAnyActive());
        });
    });

    it("a picked tag no open tab carries keeps its chip at 0; a chip whose tabs the file-type or library choice hides is faded", () => {
        fresh();
        wv._tabsMenuTagFilter.include.add("gone");
        wv._tabsMenuFileTypeFilter.include.add("attachmentPDF");
        const tabs = [
            { libraryID: U(), names: ["pdfonly"], item: { getItemTypeIconName: () => "attachmentPDF" } },
            { libraryID: U(), names: ["bookonly"], item: { getItemTypeIconName: () => "book" } },
        ];
        withMainPopup(tabs, {}, (pop) => {
            assert.isOk(chip(pop, "gone"), "the picked tag keeps its chip");
            assert.strictEqual(chip(pop, "gone").querySelector(".wv-tabs-tag-count").textContent, "0");
            assert.isFalse(chip(pop, "pdfonly").classList.contains("wv-tabs-tag-faded"), "its tab passes the file type");
            assert.isTrue(chip(pop, "bookonly").classList.contains("wv-tabs-tag-faded"), "its tab is hidden by the file type");
        });
        fresh();
        wv._tabsMenuLibraryFilter.set(U(), "exclude");
        withMainPopup(tabs, {}, (pop) => {
            assert.isTrue(chips(pop).every((c) => c.classList.contains("wv-tabs-tag-faded")), "the library is excluded: all faded");
        });
    });

    it("no tag on any open tab: no tag block", () => {
        fresh();
        withMainPopup([{ libraryID: U(), names: [], kind: "book" }], {}, (pop) => {
            assert.isNull(pop.querySelector(".wv-tabs-menu-tag-row"));
        });
    });

    it("the reader window's funnel builds the same chips on the same state", () => {
        fresh();
        wv._tabsMenuTagFilter.include.add("Alpha");
        const wrapper = el("div"), anchor = el("button"), list = el("div", "wv-wtl-list");
        for (const n of [wrapper, list]) doc.documentElement.appendChild(n);
        const calls = [];
        try {
            withStubs(wv, {
                _wvTabsTagTabs: () => [{ libraryID: U(), names: ["Alpha", "zeta"], kind: "book" }],
                _wvWTPanelState: () => ({}),
                _wvWTRefreshFunnelState: () => calls.push("funnel"),
                _wvWTRenderTabListPanel: () => calls.push("render"),
            }, () => {
                wv._wvWTToggleFileTypePopup(win, wrapper, anchor);
                const pop = wrapper.querySelector("#wv-wtl-filetype-popup");
                assert.isOk(pop, "the reader popup");
                assert.deepEqual(chips(pop).map((c) => c.dataset.tag), ["Alpha", "zeta"]);
                assert.strictEqual(chip(pop, "Alpha").dataset.selected, "true", "the main popup's choice shows: one plugin-global state");
                click(chip(pop, "zeta"), true);
                assert.isTrue(wv._tabsMenuTagFilter.exclude.has("zeta"));
                assert.deepEqual(calls, ["funnel", "render"], "the reader surface refreshed");
                wv._wvWTToggleFileTypePopup(win, wrapper, anchor);
            });
        }
        finally {
            lib.wvDismissOff(win, "_wvWTFileTypeOutsideClose");
            wv._wvTmPanelDrop(wrapper);
            for (const n of [wrapper, list]) n.remove();
        }
    });

    it("the row predicate: every included tag and no excluded one; a row without an item carries no tag (Q17); an item not loaded is kept", () => {
        const fields = { 1: { tags: [{ name: "Alpha" }, { name: "Beta" }] }, 3: { tags: [] } };
        const index = { get: (id) => (id === 2 ? null : fields[id] || null) };
        const row = (attrs) => { const r = el("div"); for (const [k, v] of Object.entries(attrs)) r.setAttribute(k, v); return r; };
        const r1 = row({ "data-wv-itemid": "1" }), r2 = row({ "data-wv-itemid": "2" }), r3 = row({ "data-wv-itemid": "3" });
        const home = row({ "data-wv-home": "true", "data-wv-library": "1" }), bare = row({ "data-tab-id": "zotero-pane" });
        const pass = () => [r1, r2, r3, home, bare].map((r) => wv._rowPassesTagFilter(r, index));
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set() };
        assert.deepEqual(pass(), [true, true, true, true, true], "nothing chosen: every row");
        wv._tabsMenuTagFilter = { include: new Set(["Alpha"]), exclude: new Set() };
        assert.deepEqual(pass(), [true, true, false, false, false], "include: the tagged row, the unloaded one kept, itemless rows out");
        wv._tabsMenuTagFilter = { include: new Set(["Alpha", "Gamma"]), exclude: new Set() };
        assert.deepEqual(pass(), [false, true, false, false, false], "every included tag");
        wv._tabsMenuTagFilter = { include: new Set(), exclude: new Set(["Beta"]) };
        assert.deepEqual(pass(), [false, true, true, true, true], "exclude only: itemless rows stay");
    });

    it("the List all Tabs post-pass hides the rows whose items lack the tag", () => {
        fresh();
        wv._tabsMenuTagFilter.include.add(TA);
        const panel = el("div", "wv-window-tablist-panel");
        const list = el("div", "wv-wtl-list");
        panel.appendChild(list);
        const mk = (item, title) => {
            const r = el("div");
            r.className = "row";
            r.setAttribute("data-wv-library", String(item.libraryID));
            r.setAttribute("data-wv-itemid", String(item.id));
            const name = el("div");
            name.className = "zotero-tabs-menu-entry title";
            const lab = el("label");
            lab.textContent = title;
            name.appendChild(lab);
            r.appendChild(name);
            list.appendChild(r);
            return r;
        };
        const ra = mk(a, "A"), rb = mk(b, "B");
        try {
            withStubs(wv, { _wvWTPanelState: () => ({ search: "" }) }, () => wv._wvApplyTabsMenuRowFilters(panel));
            assert.isFalse(ra.classList.contains("wv-tabs-menu-row-hidden"), "the item with the tag stays");
            assert.isTrue(rb.classList.contains("wv-tabs-menu-row-hidden"), "the item without it is hidden");
            wv._tabsMenuTagFilter.include.clear();
            wv._tabsMenuTagFilter.exclude.add(TA);
            withStubs(wv, { _wvWTPanelState: () => ({ search: "" }) }, () => wv._wvApplyTabsMenuRowFilters(panel));
            assert.isTrue(ra.classList.contains("wv-tabs-menu-row-hidden"), "excluded: the tagged row goes");
            assert.isFalse(rb.classList.contains("wv-tabs-menu-row-hidden"), "and the other comes back");
        }
        finally { wv._wvTmPanelDrop(panel); }
    });
    // 11c: the field from 11 tags (Q11) and the keyboard / focus contract
    // (plan §3, K1): keys typed in the popup never reach the list's panel
    // (Zotero's keydown takes the arrows and Enter: Enter would switch tab and
    // close the panel), and Zotero's own field does not take the focus back.
    const tagTabs = (n) => [{ libraryID: U(), names: Array.from({ length: n }, (_, i) => "wvtt" + String(i).padStart(2, "0")), kind: "book" }];
    const key = (node, k, alt) => node.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, altKey: !!alt }));

    it("a field from 11 tags, none up to 10; typing filters the chips in place, the first 10 then \"+N more\"", () => {
        fresh();
        withMainPopup(tagTabs(10), {}, (pop) => {
            assert.isNull(pop.querySelector(".wv-tabs-tag-field"), "10 tags: no field");
        });
        withMainPopup(tagTabs(14), {}, (pop) => {
            const input = pop.querySelector(".wv-tabs-tag-field input");
            assert.isOk(input, "11 tags or more: a field");
            assert.strictEqual(input.placeholder, "Filter Tags", "Zotero's words for the tag selector's field");
            assert.lengthOf(chips(pop), 14, "nothing typed: every chip");
            input.value = "WVTT";
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            assert.lengthOf(chips(pop), 10, "typed: the first 10 (case folded)");
            assert.include(pop.querySelector(".wv-tabs-tag-more").textContent, "4", "14 - 10 = 4 more");
            input.value = "wvtt07";
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            assert.deepEqual(chips(pop).map((c) => c.dataset.tag), ["wvtt07"]);
            assert.strictEqual(pop.querySelector(".wv-tabs-tag-field input"), input, "the field is not redrawn while typing");
        });
    });

    it("Enter in the field picks the first ranked tag and the field keeps the keyboard; Escape clears the text, then closes the popup", () => {
        fresh();
        withMainPopup(tagTabs(12), {}, (pop, host) => {
            let input = pop.querySelector(".wv-tabs-tag-field input");
            input.value = "wvtt03";
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            key(input, "Enter");
            assert.isTrue(wv._tabsMenuTagFilter.include.has("wvtt03"), "Enter includes the first ranked tag");
            input = pop.querySelector(".wv-tabs-tag-field input");
            assert.strictEqual(input.value, "", "the text is cleared for the next tag");
            assert.strictEqual(doc.activeElement, input, "the redrawn field has the focus");
            // Nothing typed any more: every chip in Zotero's order, the picked one
            // pressed in its place (ranking applies to typed text only; a chip
            // moving on each pick would jump under the pointer).
            assert.lengthOf(chips(pop), 12, "every chip again");
            assert.strictEqual(chips(pop)[3].dataset.tag, "wvtt03", "the picked tag keeps its place");
            assert.strictEqual(chips(pop)[3].getAttribute("aria-pressed"), "true", "and shows picked");
            input.value = "wvtt05";
            input.dispatchEvent(new win.Event("input", { bubbles: true }));
            key(input, "Escape");
            assert.strictEqual(input.value, "", "the first Escape clears the text");
            assert.isOk(host.querySelector("#wv-tabs-menu-filetype-popup"), "and leaves the popup open");
            key(input, "Escape");
            assert.isNull(host.querySelector("#wv-tabs-menu-filetype-popup"), "the second closes it");
            assert.isUndefined(wv._wvFileTypeOutsideClose, "its dismisser goes with it");
        });
    });

    it("no key typed in the popup reaches the list's panel; the arrows move between the chips, up from the first to the field", () => {
        fresh();
        withMainPopup(tagTabs(12), {}, (pop, host) => {
            const seen = [];
            const onHost = (e) => seen.push(e.key);
            host.addEventListener("keydown", onHost);
            try {
                const input = pop.querySelector(".wv-tabs-tag-field input");
                key(input, "ArrowDown");
                const all = chips(pop);
                assert.strictEqual(doc.activeElement, all[0], "down from the field: the first chip");
                key(all[0], "ArrowRight");
                assert.strictEqual(doc.activeElement, all[1], "right: the next chip");
                key(all[1], "ArrowUp");
                key(all[0], "ArrowUp");
                assert.strictEqual(doc.activeElement, input, "up from the first chip: the field");
                key(input, "Home");
                key(all[2], "Enter");
                assert.deepEqual(seen, [], "the panel's keydown saw none of them");
            }
            finally { host.removeEventListener("keydown", onHost); }
        });
    });

    it("a chip picked from the keyboard keeps the focus after the redraw", () => {
        fresh();
        withMainPopup(tagTabs(3), {}, (pop) => {
            chips(pop)[1].focus();
            chips(pop)[1].dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail: 0 }));
            assert.isTrue(wv._tabsMenuTagFilter.include.has("wvtt01"));
            assert.strictEqual(doc.activeElement && doc.activeElement.dataset.tag, "wvtt01", "the same chip, redrawn, has the focus");
        });
    });

    it("Zotero's field does not take the focus back from the tag field (its blur handler is not reached for that one move)", () => {
        const panel = el("div", "zotero-tabs-menu-panel");
        const zf = el("input");
        const inner = el("div");
        const wrap = el("div");
        wrap.className = "wv-tabs-tag-field";
        const tf = el("input");
        wrap.appendChild(tf);
        inner.appendChild(wrap);
        panel.appendChild(zf);
        panel.appendChild(inner);
        panel._filterInput = zf;
        doc.documentElement.appendChild(panel);
        const heard = [];
        zf.addEventListener("blur", () => heard.push("blur"));
        try {
            wv._wvTabsTagFieldGuard(inner);
            zf.dispatchEvent(new win.FocusEvent("blur", { relatedTarget: tf }));
            assert.deepEqual(heard, [], "focus going to the tag field: Zotero's handler is not called");
            zf.dispatchEvent(new win.FocusEvent("blur", { relatedTarget: inner }));
            assert.deepEqual(heard, ["blur"], "anywhere else: Zotero's own behaviour");
            const outside = el("div");
            doc.documentElement.appendChild(outside);
            try { wv._wvTabsTagFieldGuard(outside); }
            finally { outside.remove(); }
        }
        finally {
            if (lib.wvUnlisten) lib.wvUnlisten(panel, "lazy:tabsMenu:tagFieldBlur");
            panel.remove();
        }
    });
});
