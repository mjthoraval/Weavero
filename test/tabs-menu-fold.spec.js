/* global describe, it, before, assert, Zotero, wvT */

// Tab searches fold accents as Zotero's own tabs menu does (branch tabfold,
// 2026-12-12). Forum 135166 (MJT, 11 Dec): "List all tabs" search did not ignore
// accents; zotero/zotero f56e4691 (#6116, after 11.0-beta.10) folds both the
// filter (`_filterText` = normalizeForSearch(input)) and each title. Weavero
// draws rows of its own in that list -- the tabs Zotero's pass cannot read
// (_wvTabsMenuItemlessRows) -- and matches the reader window's copy of the list
// itself (the shared post-pass _wvApplyTabsMenuRowFilters, issue #78 H6). Both
// fold with lib/fold.ts wvFoldForSearch, the one copy, which must stay Zotero's
// normalizeForSearch (plus the bidi controls removed). Cases mirror upstream's
// tabsTest.js "Tabs menu" (SEANCE / Séance precomposed / Cafe + U+0301), plus a
// letter NFKD leaves alone (Søren). Fail-first: the itemless rows without the
// List all Tabs search (its fallback) lower-cased only before tabfold ("seance"
// and "soren" found nothing), and Zotero's "No matching tabs" row, or the
// filter's aria-activedescendant pointing at it, stayed above a matching row
// of ours (master review 2026-12-12 06:48).
describe("Weavero — tab searches fold accents as Zotero's tabs menu does", function () {
    this.timeout(60000);
    let wv, lib;
    const TITLES = ["Séance notes", "Other", "Café society", "Søren's tab"];
    // [query, the titles it keeps]
    /** @type {Array<[string, string[]]>} */
    const CASES = [
        ["SEANCE", ["Séance notes"]],
        ["séance", ["Séance notes"]],
        ["seance", ["Séance notes"]],
        ["cafe", ["Café society"]],
        ["CAFÉ", ["Café society"]],
        ["soren", ["Søren's tab"]],
        ["notes", ["Séance notes"]],
        ["zzz", []],
    ];

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        if (!lib || typeof lib.wvFoldForSearch !== "function") wvT.absent("lib.wvFoldForSearch");
        for (const m of ["_wvTabsMenuItemlessRows", "_wvApplyTabsMenuRowFilters", "_wvTmPanelDrop"]) wvT.method(m);
    });

    it("wvFoldForSearch is Zotero's normalizeForSearch, the bidi controls removed on top", function () {
        const ZU = /** @type {any} */ (Zotero.Utilities);
        const native = ZU && ZU.Internal && ZU.Internal.normalizeForSearch;
        const corpus = TITLES.concat(["SEANCE", "Weiß Łódź Œuvre Æsir Đuro Ðor Þór ı", "½ x² ﬁle", "children’s “best” 1–2",
            "<i>Drosophila</i> <span class=\"nocase\">pH</span>", "a < b", "が 한", "Ångström", "ΣΊΣΥΦΟΣ", "Дмитрий"]);
        // Zotero 10.0.0 and later have it (zotero 3bd8d641); Zotero 9 does not.
        if (typeof native === "function") {
            for (const s of corpus) assert.strictEqual(lib.wvFoldForSearch(s), native.call(ZU.Internal, s), "the fold of " + JSON.stringify(s) + " is Zotero's");
        }
        for (const s of corpus) assert.strictEqual(lib.wvFoldForSearch(lib.wvFoldForSearch(s)), lib.wvFoldForSearch(s), "folding twice changes nothing");
        assert.strictEqual(lib.wvFoldForSearch("⁨Smith⁩ and ⁨Jones⁩"), "smith and jones", "the bidi isolates go");
    });

    it("List all Tabs: Weavero's own rows (tabs without an item) keep what Zotero's filter keeps, its text folded or only lower-cased", async function () {
        const win = /** @type {any} */ (Zotero.getMainWindow());
        const ZT = win.Zotero_Tabs;
        /** @type {any} */
        const panel = win.document.getElementById("zotero-tabs-menu-panel");
        if (!panel || typeof panel.refreshList !== "function") wvT.absent("the tabs menu panel");
        const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
        // Tabs with no item: Zotero's pass leaves them to Weavero (wvTabsMenuItemless).
        const tabs = TITLES.map((title) => {
            const id = ZT.add({ type: "wv-foldtest", title, data: {}, select: false }).id;
            return ZT._tabs.find((/** @type {any} */ t) => t.id === id);
        });
        const ids = tabs.map(t => t.id);
        const byId = new Map(ids.map((id, i) => [id, TITLES[i]]));
        const shown = () => Array.from(list().querySelectorAll(".row[data-tab-id][data-wv-itemless]"))
            .map(r => byId.get(r.dataset.tabId)).filter(Boolean);
        const input = () => panel._filterInput || panel.querySelector("#zotero-tabs-menu-filter");
        const hadFilter = panel._filterText;
        // Zotero builds the list only while the panel shows: say it does, for the check.
        Object.defineProperty(panel, "visible", { value: true, configurable: true });
        /** @param {string} what @param {string[]} keep */
        const checkEmptyRow = (what, keep) => {
            // Zotero's pass found none of its own tabs (none of the runner's
            // titles has these words) and drew "No matching tabs": it goes when
            // a row of ours matches, with the filter's pointer at it, and stays
            // when nothing does (master review 2026-12-12 06:48).
            const empty = list().querySelector("#zotero-tabs-menu-row-empty");
            if (keep.length) {
                assert.notOk(empty, what + ": no \"No matching tabs\" row above our match");
                const box = input();
                assert.notEqual(box && box.getAttribute("aria-activedescendant"), "zotero-tabs-menu-row-empty", what + ": the filter points at no removed row");
            }
            else assert.ok(empty, what + ": nothing matches, Zotero's \"No matching tabs\" row stays");
        };
        try {
            panel._filterText = "";
            panel.refreshList();
            assert.sameMembers(shown(), TITLES, "no filter: every such tab has its row");
            for (const [q, keep] of CASES) {
                // 11.0-beta.10 and Zotero 10 lower-case the box's text; f56e4691 folds it.
                for (const [how, text] of [["lower-cased", q.toLowerCase()], ["folded", lib.wvFoldForSearch(q)]]) {
                    panel._filterText = text;
                    const what = JSON.stringify(q) + ", " + how + " (" + JSON.stringify(text) + ")";
                    // Through the List all Tabs search (the refreshList wrapper).
                    panel.refreshList();
                    assert.sameMembers(shown(), keep, what + ", the search");
                    checkEmptyRow(what + ", the search", keep);
                    // Without it (its fallback: `search` null), Zotero's filter text
                    // alone, after Zotero's pass drew its empty row and pointer;
                    // then the row filters' post-pass, as refreshList's wrapper
                    // runs it (the empty row goes there, tabfold.6).
                    list().replaceChildren();
                    const empty = win.document.createElement("div");
                    empty.id = "zotero-tabs-menu-row-empty";
                    empty.className = "row";
                    list().appendChild(empty);
                    const box = input();
                    if (box) box.setAttribute("aria-activedescendant", "zotero-tabs-menu-row-empty");
                    wv._wvTabsMenuItemlessRows(panel, tabs, null);
                    wv._wvApplyTabsMenuRowFilters(panel);
                    assert.sameMembers(shown(), keep, what + ", the filter text alone");
                    checkEmptyRow(what + ", the filter text alone", keep);
                    if (box) box.removeAttribute("aria-activedescendant");
                }
            }
            // A Zotero with f56e4691 bolds the folded match on whole characters
            // (its createLabel(title) -> _getMatchRanges): Weavero's rows use it.
            if (typeof panel._getMatchRanges === "function") {
                for (const [q, title, bold] of [["SEANCE", TITLES[0], "Séance"], ["cafe", TITLES[2], "Café"], ["caf", TITLES[2], "Caf"]]) {
                    panel._filterText = lib.wvFoldForSearch(q);
                    panel.refreshList();
                    const row = list().querySelector('.row[data-wv-itemless][data-tab-id="' + ids[TITLES.indexOf(title)] + '"]');
                    assert.ok(row, q + ": the row");
                    assert.strictEqual(row.querySelector("b") && row.querySelector("b").textContent, bold, q + ": the bold part");
                }
            }
        }
        finally {
            panel._filterText = hadFilter || "";
            delete panel.visible;
            try { list().replaceChildren(); } catch (e) {}
            try { wv._wvTmPanelDrop(panel); } catch (e) {}
            ZT.close(ids);
        }
    });

    it("List all Tabs: Zotero's \"No matching tabs\" row stays when the funnel hides every row of ours", function () {
        // mergeb's review of tabfold (2026-12-12 07:43, tabs.ts:294): the empty
        // row was removed as soon as a row of ours was DRAWN, before the row
        // filters' post-pass; a tag chip then hid that row (a tab without an
        // item carries no tag, Q17), and the list was left with no row and no
        // "No matching tabs". The removal now waits for the post-pass.
        const win = /** @type {any} */ (Zotero.getMainWindow());
        const ZT = win.Zotero_Tabs;
        /** @type {any} */
        const panel = win.document.getElementById("zotero-tabs-menu-panel");
        if (!panel || typeof panel.refreshList !== "function") wvT.absent("the tabs menu panel");
        const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
        const id = ZT.add({ type: "wv-foldtest", title: TITLES[0], data: {}, select: false }).id;
        const ours = () => /** @type {HTMLElement|null} */ (list().querySelector('.row[data-wv-itemless][data-tab-id="' + id + '"]'));
        const isShown = (/** @type {HTMLElement|null} */ r) => !!r && !r.classList.contains("wv-tabs-menu-row-hidden") && !r.hidden;
        const hadFilter = panel._filterText;
        const hadTags = wv._tabsMenuTagFilter;
        Object.defineProperty(panel, "visible", { value: true, configurable: true });
        try {
            // A tag included that no tab has: every row Zotero would draw goes
            // (its pass draws "No matching tabs"), and the post-pass hides ours.
            wv._tabsMenuTagFilter = { include: new Set(["wv-foldtest-no-such-tag"]), exclude: new Set() };
            panel._filterText = "seance";
            panel.refreshList();
            assert.isFalse(isShown(ours()), "the tag chip hides our row (no item, no tag)");
            const shownRows = Array.from(list().querySelectorAll(".row")).filter(r => r.id !== "zotero-tabs-menu-row-empty" && isShown(/** @type {HTMLElement} */ (r)));
            assert.ok(list().querySelector("#zotero-tabs-menu-row-empty"),
                "Zotero's \"No matching tabs\" row stays while no row of ours is shown (rows shown: " + shownRows.length + ")");
            // The same text without the chip: our row shows, the empty row goes.
            wv._tabsMenuTagFilter = hadTags;
            panel.refreshList();
            assert.isTrue(isShown(ours()), "without the chip our row shows");
            assert.notOk(list().querySelector("#zotero-tabs-menu-row-empty"), "and \"No matching tabs\" goes");
        }
        finally {
            wv._tabsMenuTagFilter = hadTags;
            panel._filterText = hadFilter || "";
            delete panel.visible;
            try { list().replaceChildren(); } catch (e) {}
            try { wv._wvTmPanelDrop(panel); } catch (e) {}
            ZT.close([id]);
        }
    });

    /** zotero/zotero f56e4691 (#6116, Abe Jellinek, 2026-12-12 05:18Z),
     *  chrome/content/zotero/elements/tabsMenuPanel.js: `createLabel` and
     *  `_getMatchRanges` verbatim (only the JSDoc casts the typecheck needs, and
     *  `document`, the panel's). The beta under test (11.0-beta.10) and Zotero 10
     *  lack them: installed on the panel for one test, deleted after.
     *  @param {Document} document */
    const upstreamF56e4691 = (document) => ({
        /** @this {any} @param {string} title */
        createLabel(title) {
            let desc = document.createElement('label');
            let lastIndex = 0;
            for (let [start, end] of this._getMatchRanges(title)) {
                if (start > lastIndex) {
                    // Add preceding text
                    desc.appendChild(document.createTextNode(title.substring(lastIndex, start)));
                }
                // Add matched text wrapped in <b>
                let b = document.createElement('b');
                b.textContent = title.substring(start, end);
                desc.appendChild(b);
                lastIndex = end;
            }
            if (lastIndex < title.length) {
                // Add remaining text
                desc.appendChild(document.createTextNode(title.substring(lastIndex)));
            }
            return desc;
        },
        /** @this {any} @param {string} title @returns {Array<[number, number]>} */
        _getMatchRanges(title) {
            let filter = this._filterText;
            if (!filter || !title) {
                return [];
            }
            let normalize = /** @type {any} */ (Zotero.Utilities).Internal.normalizeForSearch;
            let normalized = '';
            // Original-title offset of the code point that produced each normalized UTF-16 unit
            /** @type {number[]} */
            let offsets = [];
            let index = 0;
            for (let char of title) {
                let normalizedChar = normalize(char);
                normalized += normalizedChar;
                for (let i = 0; i < normalizedChar.length; i++) {
                    offsets.push(index);
                }
                index += char.length;
            }
            offsets.push(title.length);

            /** @type {Array<[number, number]>} */
            let ranges = [];
            let matchIndex = normalized.indexOf(filter);
            while (matchIndex != -1) {
                let matchEnd = matchIndex + filter.length;
                let start = offsets[matchIndex];
                // Extend to the start of the next character that produced output, so trailing
                // combining marks stripped by normalization are included
                let end = offsets[matchEnd];
                // If the match ends partway through a character's expansion, include that character
                if (matchEnd < normalized.length && offsets[matchEnd - 1] == end) {
                    end = offsets.find((offset, i) => i > matchEnd && offset > end) ?? title.length;
                }
                let last = ranges[ranges.length - 1];
                if (last && start < last[1]) {
                    // Merge matches that fall within the same original character
                    last[1] = Math.max(last[1], end);
                }
                else {
                    ranges.push([start, end]);
                }
                matchIndex = normalized.indexOf(filter, matchEnd);
            }
            return ranges;
        },
    });

    it("on a Zotero with f56e4691 (its createLabel and _getMatchRanges, _filterText normalized): our rows keep and bold what Zotero's rule does, once", async function () {
        const win = /** @type {any} */ (Zotero.getMainWindow());
        const ZT = win.Zotero_Tabs;
        /** @type {any} */
        const panel = win.document.getElementById("zotero-tabs-menu-panel");
        if (!panel || typeof panel.refreshList !== "function") wvT.absent("the tabs menu panel");
        const ZU = /** @type {any} */ (Zotero.Utilities);
        const normalize = ZU && ZU.Internal && ZU.Internal.normalizeForSearch;
        // Zotero 10.0.0 and later have it (zotero 3bd8d641): its absence is a failure here.
        if (typeof normalize !== "function") wvT.absent("Zotero.Utilities.Internal.normalizeForSearch");
        const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
        // A title with a formatting tag (common in a scientific library) and a
        // Greek one ending in a capital sigma: _getMatchRanges folds per code
        // point, so "</i>" stays and the last Σ is σ (mergeb's review, 07:43).
        const MINE = ["Pages 1–2", "Café society", "Séance notes", "Other", "<i>Drosophila</i> wings", "ΟΔΥΣΣΕΥΣ notes"];
        const ids = MINE.map(title => ZT.add({ type: "wv-foldtest", title, data: {}, select: false }).id);
        const byId = new Map(ids.map((id, i) => [id, MINE[i]]));
        /** The itemless rows shown: title -> the texts of its <b>. */
        const shown = () => new Map(Array.from(list().querySelectorAll(".row[data-tab-id][data-wv-itemless]"))
            .filter(r => byId.has(r.dataset.tabId))
            .map(r => [byId.get(r.dataset.tabId), Array.from(r.querySelectorAll("b")).map(b => b.textContent)]));
        const hadFilter = panel._filterText;
        Object.defineProperty(panel, "visible", { value: true, configurable: true });
        Object.assign(panel, upstreamF56e4691(win.document));
        try {
            /** @type {Array<[string, Record<string, string[]>]>} [what is typed, kept title -> its bold] */
            const F_CASES = [
                ["–", { "Pages 1–2": ["–"] }],
                ["café soc", { "Café society": ["Café soc"] }],
                ["SEANCE", { "Séance notes": ["Séance"] }],
                ["cafe", { "Café society": ["Café"] }],
                ["caf", { "Café society": ["Caf"] }],
                ["notes", { "Séance notes": ["notes"], "ΟΔΥΣΣΕΥΣ notes": ["notes"] }],
                // Punctuation only: Zotero finds "/" in the kept "</i>" and bolds it;
                // a whole-title fold drops the tags and hid the row.
                ["/", { "<i>Drosophila</i> wings": ["/"] }],
                ["drosophila", { "<i>Drosophila</i> wings": ["Drosophila"] }],
                // Typed with σ: Zotero's per-character text has σ, one range;
                // a whole-title fold reads ς and the words were bolded apart.
                ["οδυσσευσ n", { "ΟΔΥΣΣΕΥΣ notes": ["ΟΔΥΣΣΕΥΣ n"] }],
                // Typed in capitals: `_filterText` ends in ς, Zotero's text has σ,
                // so Zotero's rule misses it; Weavero's words (ς read as σ) keep
                // the row and bold the word.
                ["ΟΔΥΣΣΕΥΣ", { "ΟΔΥΣΣΕΥΣ notes": ["ΟΔΥΣΣΕΥΣ"] }],
            ];
            for (const [typed, want] of F_CASES) {
                // f56e4691's _handleFilterInput: `_filterText` = normalizeForSearch(value).
                panel._filterText = normalize(typed);
                panel.refreshList();
                const got = shown();
                assert.sameMembers([...got.keys()], Object.keys(want), JSON.stringify(typed) + ": the rows kept, as Zotero's rule keeps them");
                for (const [title, bold] of Object.entries(want)) {
                    assert.deepEqual(got.get(title), bold, JSON.stringify(typed) + " in " + JSON.stringify(title) + ": the bold, one range, as Zotero draws it");
                }
            }
        }
        finally {
            delete panel.createLabel;
            delete panel._getMatchRanges;
            panel._filterText = hadFilter || "";
            delete panel.visible;
            try { list().replaceChildren(); } catch (e) {}
            try { wv._wvTmPanelDrop(panel); } catch (e) {}
            ZT.close(ids);
        }
    });

    it("the reader window's tab list: its Search Tabs box folds the same way (the shared post-pass)", function () {
        const doc = Zotero.getMainWindow().document;
        const savedLf = wv._tabsMenuLibraryFilter;
        wv._tabsMenuLibraryFilter = new Map();
        /** The reader window's panel and list, rows built as the shared code builds them. */
        const mk = () => {
            const panel = doc.createElement("div");
            panel.id = "wv-window-tablist-panel";
            const list = doc.createElement("div");
            list.id = "wv-wtl-list";
            panel.appendChild(list);
            TITLES.forEach((text, i) => {
                const row = doc.createElement("div");
                row.className = "row";
                row.setAttribute("data-tab-id", "wvfold" + i);
                const name = doc.createElement("div");
                name.className = "zotero-tabs-menu-entry title";
                const lab = doc.createElement("label");
                lab.textContent = text;
                name.appendChild(lab);
                row.appendChild(name);
                list.appendChild(row);
            });
            return { panel, list };
        };
        try {
            for (const [q, keep] of CASES) {
                const { panel, list } = mk();
                wv._wvWTPanelState = () => ({ search: "  " + q + " " });
                try {
                    wv._wvApplyTabsMenuRowFilters(panel);
                    const kept = [...list.children].filter(r => !r.classList.contains("wv-tabs-menu-row-hidden")).map(r => r.textContent);
                    assert.sameMembers(kept, keep, JSON.stringify(q));
                }
                finally {
                    delete wv._wvWTPanelState;
                    wv._wvTmPanelDrop(panel);
                }
            }
        }
        finally { wv._tabsMenuLibraryFilter = savedLf; }
    });
});
