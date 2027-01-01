/* global describe, it, before, after, assert, Zotero, Components, wvT */

// MJT 2026-12-30, "Yes" to: "should a plain click on a crossed-out value bring it back, in the strip and in every Weavero
// funnel?" Every tile of the items list's funnel and of the reader's two funnels in turn: Alt+click excludes it, a plain
// click brings it back, and nothing is left on (it became "show only" before). The rule: lib/tri-state.ts,
// unit/tri-state.unit.ts. The other funnels: their own specs ("a plain click on").
describe("Weavero — a plain click on an excluded value brings it back", function () {
    this.timeout(180000);
    let wv, win, doc;
    const made = [];

    before(function () {
        wv = wvT.plugin();
        for (const m of ["_openFilterPanel", "_wvWithFilterWin", "_clearAllFilters", "_emptyFilterGroup", "_renderFilterPanelContents", "_toggleIncludeExclude"]) wvT.method(m);
        win = /** @type {any} */ (Zotero.getMainWindow()); doc = win.document;
    });
    after(async function () { await wvT.erase(...made); });

    describe("the items list's funnel", function () {
        const inWin = (fn) => wv._wvWithFilterWin(win, fn);
        const popup = () => doc.getElementById("wv-filter-popup");
        const inner = () => popup() && popup().querySelector(".wv-filter-panel-inner");
        const click = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));
        const tiles = () => [...inner().querySelectorAll("button.wv-filter-opt")];
        const state = () => JSON.stringify(inWin(() => wv._filterState), (k, v) => (k !== "groups" && Array.isArray(v) && !v.length ? undefined : v));
        const draw = () => inWin(() => { wv._clearAllFilters(); wv._renderFilterPanelContents(popup(), inner()); });
        const open = async (mode) => {
            wv._unifiedSearchMode = mode;
            wv._wvPanelValues = null;
            try { if (popup() && popup().state === "open") popup().hidePopup(); } catch (e) { /* ignored: closed already */ }
            await wvT.waitFor(() => !popup() || popup().state === "closed", 3000, 50);
            inWin(() => wv._openFilterPanel());
            assert.isOk(await wvT.waitFor(() => popup() && popup().state === "open" && tiles().length > 10, 10000, 50), "fixture: the popup");
            await wvT.sleep(400);   // fixed-wait: the tag values load (async), then render (filter-suggest-lazy.spec.js)
        };
        before(async function () {
            await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
            const item = await wvT.createItem("journalArticle", { title: "WV-TEST excluded", publicationTitle: "Wvexcl Journal" });
            item.addTag("wvexcl-one");
            await item.saveTx({ skipSelect: true });
            made.push(item);
            const coll = /** @type {any} */ (new Zotero.Collection({ name: "Wvexcl Folder", libraryID: Zotero.Libraries.userLibraryID }));
            await coll.saveTx({ skipSelect: true });
            made.push(coll);
            inWin(() => { wv._filterState = { groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 }; });
        });
        after(function () {
            try { popup().hidePopup(); } catch (e) { /* ignored: closed already */ }
            inWin(() => wv._clearAllFilters());
            wv._wvPanelValues = null;
        });

        it("each of its tiles", async function () {
            await open("tag");
            draw();
            const none = state(), n = tiles().length, wrong = [];
            let seen = 0;
            for (let i = 0; i < n; i++) {
                const t = tiles()[i], name = (t.title || t.textContent).slice(0, 60);
                click(t, true);
                await wvT.sleep(0);
                const out = inner().querySelector("button.wv-filter-opt[data-excluded='true']");
                if (out) {
                    seen++;
                    click(out);
                    await wvT.sleep(0);
                    if (state() !== none || inner().querySelector("button.wv-filter-opt:is([data-excluded='true'], [data-selected='true'])")) wrong.push(name);
                }
                if (state() !== none) draw();
            }
            assert.deepEqual(wrong, [], "of " + seen + " tiles");
            assert.isAbove(seen, 25, "fixture: the tiles that exclude");
        });

        for (const [mode, value] of [["tag", "wvexcl-one"], ["publication", "Wvexcl Journal"], ["collection", "Wvexcl Folder"]]) {
            it("the search field's list, " + mode + ": an excluded pill goes at a click; Alt+click still turns a pill to its other side", async function () {
                await open(mode);
                draw();
                const none = state(), input = () => inner().querySelector(".wv-filter-search-input");
                const row = async () => {
                    input().dispatchEvent(new win.FocusEvent("focus"));
                    input().value = value;
                    input().dispatchEvent(new win.Event("input", { bubbles: true }));
                    return wvT.waitFor(() => [...inner().querySelectorAll(".wv-filter-tag-list button")].find((b) => b.textContent.includes(value)), 5000, 50);
                };
                const pill = (not) => wvT.waitFor(() => [...inner().querySelectorAll(".wv-filter-selected-pill")].find((p) => p.textContent.includes(value) && (p.dataset.exclude === "true") === not), 3000, 50);
                click(await row(), true);
                assert.isOk(await pill(true), "excluded: a crossed pill");
                click(await pill(true), true);
                assert.isOk(await pill(false), "Alt+click on the pill: picked instead");
                click(await pill(false), true);
                assert.isOk(await pill(true), "and back");
                const gone = async (what) => {
                    assert.isOk(await wvT.waitFor(() => !inner().querySelector(".wv-filter-selected-pill"), 3000, 50), what + ": no pill, excluded or picked");
                    assert.strictEqual(state(), none, what);
                };
                click(await pill(true));
                await gone("a click on the excluded pill");
                if (mode !== "collection") return;   // the other lists leave an excluded value to its pill
                click(await row(), true);
                assert.isOk(await pill(true), "excluded again");
                click(await row());
                await gone("a click on the excluded row of the tree");
            });
        }

        it("the other excluded values stay", function () {
            const next = wv._toggleIncludeExclude("a", [], ["a", "b"], false);
            assert.deepEqual([[...next.include], [...next.exclude]], [[], ["b"]]);
        });
    });

    describe("the reader's funnels", function () {
        let reader, att;
        const idoc = () => reader._iframeWindow.document;
        const click = (el, alt) => el.dispatchEvent(new (idoc().defaultView).MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));
        before(async function () {
            for (const m of ["_wvOpenReaderFilterPopup", "_wvCloseReaderFilterPopup", "_wvAnnListTogglePopup"]) wvT.method(m);
            att = await wvT.createTestPDFItem("WV-TEST excluded reader");
            made.unshift(att);
            for (const [i, color, type] of /** @type {[number, string, string][]} */ ([[0, "#ffd400", "highlight"], [1, "#ff6666", "underline"], [2, "#5fb236", "highlight"]])) {
                const a = /** @type {any} */ (new Zotero.Item("annotation"));
                a.libraryID = att.libraryID; a.parentID = att.id; a.annotationType = type; a.annotationText = "WV-TEST excluded " + i;
                a.annotationColor = color; a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|00040" + i + "|00000";
                a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390 - 20 * i, 400, 402 - 20 * i]] });
                if (i === 1) { a.annotationComment = "a word"; a.addTag("wvexcl-red"); }
                await a.saveTx({ skipSelect: true });
            }
            reader = await wvT.openReaderTab(att.id);
            // A new reader has its sidebar as Zotero keeps it for all: closed in a fresh profile.
            const ir = () => Components.utils.waiveXrays(reader._internalReader);
            await wvT.waitFor(() => { try { return idoc().getElementById("sidebarContainer") && ir()._state; } catch (e) { return false; } }, 30000, 100);
            if (!ir()._state.sidebarOpen) ir().toggleSidebar(true);
            ir().setSidebarView("annotations");
            assert.isOk(await wvT.waitFor(() => !!idoc().querySelector(".wv-reader-filter-btn") && idoc().querySelectorAll("#annotationsView .annotation").length === 3, 30000, 100), "fixture: the funnel, three annotations");
        });
        after(function () { try { wvT.closeReaderTab(reader); } catch (e) { /* ignored: never opened */ } });

        for (const kind of ["reader", "list"]) {
            it(kind === "list" ? "each tile of the annotations pane's" : "each tile of the one above the page", async function () {
                const btn = idoc().querySelector(kind === "list" ? "#sidebarContainer .wv-al-btn" : ".wv-reader-filter-btn");
                assert.isOk(btn, "fixture: the funnel's button");
                if (kind === "list") wv._wvAnnListTogglePopup(reader, idoc(), btn); else wv._wvOpenReaderFilterPopup(reader, idoc(), btn);
                const pop = await wvT.waitFor(() => { const p = idoc().getElementById("wv-reader-filter-popup-v2"); return p && p.querySelectorAll(".wv-filter-opt").length > 5 && p; }, 5000, 50);
                assert.isOk(pop, "fixture: the popup");
                const at = (sel) => [...pop.querySelectorAll(".wv-filter-opt" + (sel || ""))];
                const n = at().length, wrong = [];
                let seen = 0;
                for (let i = 0; i < n; i++) {
                    const name = (at()[i].title || at()[i].textContent).slice(0, 60);
                    click(at()[i], true);
                    if (!await wvT.waitFor(() => at("[data-excluded='true']").length, 1500, 30)) {
                        for (const x of at("[data-selected='true']")) click(x);   // no exclusion there (a date typed)
                        continue;
                    }
                    seen++;
                    click(at("[data-excluded='true']")[0]);
                    const clean = await wvT.waitFor(() => !at(":is([data-excluded='true'], [data-selected='true'])").length, 1500, 30);
                    if (clean) continue;
                    wrong.push(name);
                    for (const x of at("[data-selected='true']")) click(x);
                    await wvT.waitFor(() => !at(":is([data-excluded='true'], [data-selected='true'])").length, 1500, 30);
                }
                assert.deepEqual(wrong, [], "of " + seen + " tiles");
                assert.isAbove(seen, 6, "fixture: the tiles that exclude");
                wv._wvCloseReaderFilterPopup(idoc());
            });
        }
    });
});
