/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// Zotero builds the item pane's sections anew while one is in use (sectkeep145, 2026-12-26): the same section element, emptied
// and filled again (base.js disconnectedCallback, connectedCallback), when the order of the sections changes -- a section
// moved, or one that has a saved place registered: Weavero's own at "Rank by Relevance", another plugin's. What the user was
// doing in the section goes on. Invented papers; OpenAlex and the reference list are stubs.

describe("Weavero — a section Zotero builds anew while it is used", function () {
    this.timeout(120000);
    const ORDER = "sidenav.order", ONE = "weavero.itemPaneConnections", DOI = "10.5555/wv-rebuild", N = 120;
    let wv, win, user, C, P1, P2, onWas, orderWas, other = /** @type {any} */ ("");
    const made = [];

    async function article(title, year, first, doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = user;
        it.setField("title", title);
        it.setField("date", String(year));
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: first, firstName: "X." }]);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        return it;
    }
    const until = async (f, what, ms = 15000) => { const r = await wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20); assert.ok(r, typeof what === "function" ? what() : what); return r; };
    const det = () => Array.from(win.document.querySelectorAll("#zotero-item-pane item-details")).find((d) => d.getBoundingClientRect().width > 0);
    const sec = (id) => Array.from(det().querySelectorAll("item-pane-custom-section")).find((s) => String(s.dataset.pane).endsWith("-" + id));
    /** The body the list is in: the section's, or, in Connections, the one of its line's whole list. */
    const KINDS = {
        references: { sec: "weavero-references", body: () => sec("weavero-references").querySelector('collapsible-section > [data-type="body"]'), word: "writerd" },
        citedBy: { sec: "weavero-citedby", body: () => sec("weavero-citedby").querySelector('collapsible-section > [data-type="body"]'), word: "quimble" },
        connections: { sec: "weavero-connections", body: () => sec("weavero-connections").querySelector('.wv-conn-kind[data-kind="citing"][data-whole] [data-type="body"]'), word: "quimble" },
    };
    const bodyOf = (k) => KINDS[k].body();
    const rows = (k) => Array.from(bodyOf(k).querySelectorAll("[data-wv-lf-row]"));
    const field = (k) => bodyOf(k).querySelector(".wv-lf-input");
    const keyOf = (r) => String(r.getAttribute("data-wv-refs-entry") || r.getAttribute("data-wv-cb-work") || r.getAttribute("data-wv-cb-item"));
    const press = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...o }));
    const plain = (t) => String(t || "").replace(/[\u2066-\u2069]/g, "");
    const pane = () => det()._paneParent;
    /** What the user sees and holds in list `k`. */
    const snap = (k) => {
        const b = bodyOf(k), f = field(k), ae = win.document.activeElement, head = b.closest("collapsible-section").querySelector(":scope > .head"), rs = rows(k);
        const sort = head.querySelector(".wv-lf-sortlab"), lit = Array.from(head.querySelectorAll(".wv-refs-chips [data-kind]")).filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.getAttribute("data-kind"));
        const on = f && ae === f ? "field@" + f.selectionStart : ae && b.contains(ae) ? "row " + keyOf(ae) : "";
        return { field: f ? f.value : null, count: f ? plain(b.querySelector(".wv-lf-count").textContent) : "", rows: rs.length, first: rs.slice(0, 3).map(keyOf).join(" "), sort: sort ? sort.textContent : "", tiles: lit.join(" "), focus: on, selected: rs.filter((r) => r.hasAttribute("data-wv-refs-sel")).map(keyOf).join(" ") };
    };
    const setOn = (on) => { Zotero.Prefs.set("weavero.enableFeeds", on); };
    const standing = async () => { let quiet = 0; await until(() => (quiet = wv._wvSecDeferT ? 0 : quiet + 1) > 15, "no section waits to be registered"); };

    // ---- what makes Zotero build the sections anew
    const fullID = (id) => String(sec(id).dataset.pane);
    const nav = () => det().sidenav;
    const register = () => { other = Zotero.ItemPaneManager.registerSection({ paneID: "wv-test-other", pluginID: "wv-test@invalid", header: { l10nID: "weavero-bl-header", icon: "chrome://zotero/skin/16/universal/book.svg" }, sidenav: { l10nID: "weavero-bl-header", icon: "chrome://zotero/skin/20/universal/note.svg" }, onRender: () => {} }); };
    /** What Zotero builds anew: not for a section it has no place for (put last), nor for a pin. */
    const ANEW = { "another plugin's section, not known": false, "the section pinned": false };
    const WAYS = {
        "Rank by Relevance off and on": async () => {
            // Each section has its place saved, as it has once shown.
            Zotero.Prefs.set(ORDER, det().getPanes().map((p) => p.dataset.pane).join(","));
            await wvT.sleep(400);   // fixed-wait: that order is the one there is, nothing moves
            setOn(false); await until(() => !wv._wvFdOn(), "off");
            await wvT.sleep(150);   // fixed-wait: the setting is applied 50 ms after
            setOn(true);
            await wvT.sleep(150);   // fixed-wait: the same
            await standing();
        },
        "another plugin's section, its place saved": async () => {
            const ids = det().getPanes().map((p) => p.dataset.pane);
            Zotero.Prefs.set(ORDER, ["info", win.CSS.escape("wv-test@invalid") + "-wv-test-other", ...ids.filter((x) => x !== "info")].join(","));
            await wvT.sleep(400);   // fixed-wait: that order is the one there is, nothing moves
            register();
        },
        "another plugin's section, not known": async () => { register(); },
        "the section moved": async (k) => { const id = fullID(KINDS[k].sec), w = det().getPanes().map((p) => p.dataset.pane); await nav().changePaneOrder(id, w.indexOf(id) > 2 ? 2 : 5); },
        "the section pinned": async (k) => { det().pinnedPane = fullID(KINDS[k].sec); },
    };
    /** The ways that go through Zotero's initPaneOrder: it builds every section anew. With src/lib/section-order.ts only the one out of
     *  its place moves, so the list in use is left alone; `own`: Zotero's own way, as in a window without that. */
    const BY_ORDER = ["Rank by Relevance off and on", "another plugin's section, its place saved"];
    /** Does `way` while list `k` is used; was its body made anew? */
    async function rebuild(way, k, own = false) {
        const b0 = bodyOf(k), s0 = sec(KINDS[k].sec);
        if (own) assert.isTrue(wv._wvUnwireMainEntry(win, "section-order"), "Zotero's own way");
        try { await WAYS[way](k); await drawnSince(k, b0); }
        finally { if (own) assert.isTrue(wv._wvWireMainEntry(win, "section-order"), "wired again"); }
        return { anew: bodyOf(k) !== b0, same: sec(KINDS[k].sec) === s0 };
    }
    async function drawnSince(k, b0) {
        await wvT.waitFor(() => { try { return bodyOf(k) !== b0 && rows(k).length > 0; } catch (e) { return false; } }, 2500, 20);
        await wvT.sleep(500);   // fixed-wait: nothing draws it again
    }

    async function show(k) {
        Zotero.Prefs.set(ONE, k === "connections" ? "one" : "four");
        await wvT.sleep(100);   // fixed-wait: the setting is heard
        await standing();
        await win.ZoteroPane.selectItem(P2.id);
        await win.ZoteroPane.selectItem(C.id);
        if (k === "references") wv._wvRefsSecRefreshFor(null); else wv._wvCbSecRefreshAll();
        if (k === "connections") {
            await until(() => sec("weavero-connections") && !sec("weavero-connections").hidden, "Connections");
            sec("weavero-connections").querySelector("collapsible-section").open = true;
            wv._wvConnSecRefresh();
            const all = await until(() => sec("weavero-connections").querySelector('.wv-conn-kind[data-kind="citing"]:not([data-whole]) .wv-conn-all') || (bodyOf(k) && "whole"), "its citing papers");
            if (all !== "whole") press(all);
        }
        // A search stays while the papers shown since have no such list: put away.
        await until(() => rows(k).length > 0, k + ": a list");
        if (field(k)) wv._wvLfToggle(bodyOf(k), "q", false);
        await until(() => rows(k).length >= 50, () => k + ": the list, " + (bodyOf(k) ? rows(k).length : "no body"));
        await det().scrollToPane(fullID(KINDS[k].sec), "instant");
        await wvT.sleep(300);   // fixed-wait: what the scroll draws
    }
    /** The search opened, `text` typed in it. */
    async function search(k, text, wait = true) {
        if (!field(k)) wv._wvLfToggle(bodyOf(k), "q", true);
        const f = await until(() => field(k), "the field");
        f.focus();
        f.value = text;
        f.setSelectionRange(3, 3);
        f.dispatchEvent(new win.Event("input", { bubbles: true }));
        if (wait) await until(() => rows(k).length === N / 10, () => text + ": " + rows(k).length);
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        const L = wvT.lib();
        win = Zotero.getMainWindow();
        user = Zotero.Libraries.userLibraryID;
        for (const m of ["_wvPeopleGet", "_wvCbOnlineLoad", "_wvLfToggle", "_wvRefsSecReader", "_wvRefsDocRows", "_wvConnSecRefresh", "_wvCbSecShowMore"]) wvT.method(m);
        onWas = wv._wvFdOn();
        orderWas = Services.prefs.prefHasUserValue("extensions.zotero." + ORDER) ? Zotero.Prefs.get(ORDER) : null;
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        C = await article("Weather of small ponds", 1990, "Famousby", DOI);
        P1 = await article("Rain heard from a cellar", 2020, "Harkwell");
        P2 = await article("Rivers that hardly flow", 2022, "Vantreight");
        setOn(true);
        const data = { have: N / 2, total: N, rows: Array.from({ length: N }, (_, i) => ({ i, shown: true, hit: i % 2 ? null : { ids: [P1.id], how: "title", pdf: false, away: null, others: 0 },
            entry: { text: "[" + (i + 1) + "] Writer" + "abcdefghij"[i % 10] + ", K. " + (1900 + i) + " Slow gravel in basin number " + i + ". J. Test " + i + ", 2-3.", label: "[" + (i + 1) + "]", rects: [[0, 1, 1, 2, 2]] } })) };
        const proto = Object.getPrototypeOf(wv), fakes = [C, P2].map((x) => ({ wvLib: true, itemID: x.id, _window: win, tabID: null, type: "pdf" }));
        wv._wvRefsSecReader = function (b, item, d) { return (item && fakes.find((f) => f.itemID === item.id)) || proto._wvRefsSecReader.call(this, b, item, d); };
        wv._wvRefsDocRows = function (r) { return fakes.includes(r) ? data : proto._wvRefsDocRows.call(this, r); };
        wv._wvPeopleGet = async (url) => {
            await wvT.sleep(10);   // fixed-wait: a network answer's delay
            if (url.includes("/works/doi:")) return { id: "https://openalex.org/W8200001", doi: "https://doi.org/" + DOI, cited_by_count: N };
            return { meta: { count: N, next_cursor: null }, results: Array.from({ length: N }, (_, i) => ({ id: "https://openalex.org/W92" + (1000 + i), doi: null, display_name: (i % 10 === 3 ? "The quimble case " : "Tides of a lagoon ") + i, publication_year: 2020 - (i % 40), primary_location: null, authorships: [{ author: { display_name: "Ada Morrowind" } }] })) };
        };
        await wv._wvCbOnlineLoad(C);
    });

    afterEach(async function () {
        if (other) { Zotero.ItemPaneManager.unregisterSection(other); other = ""; }
        try { det().pinnedPane = ""; } catch (e) {}
        if (orderWas === null) Zotero.Prefs.clear(ORDER); else Zotero.Prefs.set(ORDER, orderWas);
        for (const k of ["references", "citedBy"]) Zotero.Prefs.clear("weavero.listSort." + k);
        await wvT.sleep(400);   // fixed-wait: the order is put back
    });

    after(async function () {
        for (const m of ["_wvPeopleGet", "_wvRefsSecReader", "_wvRefsDocRows"]) delete wv[m];
        setOn(onWas);
        Zotero.Prefs.clear(ONE);
        // The four are registered again some 400 ms later: not into the next spec.
        await wvT.waitFor(() => !wv._wvSecDeferT && !sec("weavero-connections") && ["references", "citedby", "links", "backlinks"].every((k) => sec("weavero-" + k)), 15000, 50);
        await wv._wvCbKeptForget();
        await wvT.erase(...made.slice().reverse());
    });

    for (const k of Object.keys(KINDS)) for (const way of Object.keys(WAYS)) for (const own of BY_ORDER.includes(way) ? [true, false] : [false]) {
        it(k + ", " + way + (own ? " (Zotero's own way)" : "") + ": the search typed, its rows, the sort and the field's focus stay", async function () {
            await show(k);
            wv._wvLfSetSort(k === "references" ? "references" : "citedBy", "title:desc");
            await search(k, KINDS[k].word);
            const was = snap(k), how = await rebuild(way, k, own);
            assert.deepEqual(how, { anew: own || (ANEW[way] !== false && !BY_ORDER.includes(way)), same: true }, "the body anew or not, in the same section");
            assert.deepEqual(snap(k), was);
        });
    }

    for (const k of Object.keys(KINDS)) for (const own of [true, false]) {
        it(k + (own ? " (Zotero's own way)" : "") + ": the rows that \"Show N more\" added, the one selected and the place in the pane stay", async function () {
            await show(k);
            // The case before leaves a list that nothing built anew with its page more.
            if (k !== "references" && rows(k).length < N) { press(bodyOf(k).querySelector(".wv-cb-more")); await until(() => rows(k).length === N, "a page more"); }
            const row = rows(k)[80];
            pane().scrollTop += row.getBoundingClientRect().top - pane().getBoundingClientRect().top - 200;
            await wvT.sleep(300);   // fixed-wait: the scroll is drawn
            press(row);
            await wvT.sleep(50);   // fixed-wait: the click is handled
            const was = { ...snap(k), at: Math.round(pane().scrollTop) }, how = await rebuild("another plugin's section, its place saved", k, own);
            // Rows are drawn a few at a time: on a loaded machine the last ones came later than rebuild()'s wait (107, then 117 of 120, 2026-12-27).
            await wvT.waitFor(() => rows(k).length >= was.rows, 15000, 50);
            const now = { ...snap(k), at: Math.round(pane().scrollTop) };
            assert.strictEqual(how.anew, own, "the body anew, or left alone");
            assert.strictEqual(now.rows, was.rows, "the rows");
            assert.strictEqual(now.selected, was.selected, "the one selected");
            assert.strictEqual(now.at, was.at, "the place in the pane");
        });
    }

    it("references: words typed a moment before are applied", async function () {
        await show("references");
        await search("references", "writerd", false);
        await rebuild("the section moved", "references");
        const now = snap("references");
        assert.deepEqual([now.field, now.rows], ["writerd", N / 10]);
    });

    it("references: a field the user left does not take the keyboard again", async function () {
        await show("references");
        await search("references", "writerd");
        const f = field("references");
        f.blur();
        f.dispatchEvent(new win.FocusEvent("blur"));   // a window that is not the active one sends none
        await rebuild("the section moved", "references");
        const now = snap("references");
        assert.deepEqual([now.field, now.rows, now.focus], ["writerd", N / 10, ""]);
    });

    it("references: the tiles stay, with the search", async function () {
        await show("references");
        press(bodyOf("references").closest("collapsible-section").querySelector(".wv-refs-chips [data-kind='web'][aria-pressed]"));
        await until(() => rows("references").length === N / 2, "the tile");
        await search("references", "writerd");
        try {
            const was = snap("references"), how = await rebuild("the section moved", "references"), now = snap("references");
            assert.isTrue(how.anew, "the body anew");
            assert.deepEqual(now, was);
        }
        finally { press(bodyOf("references").closest("collapsible-section").querySelector(".wv-refs-chips [data-kind='web'][aria-pressed]")); }
    });

    it("another paper, then back, the section built anew in between: no search, as without it", async function () {
        for (const anew of [false, true]) {
            await show("references");
            await search("references", "writerd");
            if (anew) await rebuild("the section moved", "references");
            await win.ZoteroPane.selectItem(P2.id);
            await until(() => rows("references").length === N, "the other paper's whole list");
            await win.ZoteroPane.selectItem(C.id);
            await until(() => rows("references").length >= 50, "back");
            assert.isNull(field("references"), "anew " + anew);
        }
    });

    it("Connections, a whole list put away and opened again: no search, as before", async function () {
        await show("connections");
        await search("connections", "quimble");
        press(Array.from(sec("weavero-connections").querySelectorAll(".wv-conn-less")).pop());
        const all = await until(() => sec("weavero-connections").querySelector('.wv-conn-kind[data-kind="citing"]:not([data-whole]) .wv-conn-all'), "the short list");
        press(all);
        await until(() => rows("connections").length >= 50, () => "the whole list: " + rows("connections").length);
        assert.isNull(field("connections"));
    });
});
