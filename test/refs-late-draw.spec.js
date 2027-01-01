/* global describe, it, before, after, afterEach, assert, Zotero, wvT */
// The References section and a list that comes late (2026-12-31). Zotero keeps one element per section and stops no render: a
// paper's list that was still being read when another paper was selected was then drawn under that one, and a paper without
// references hid the other's section, until something drew it again. refs.ts _wvRefsSecAsyncRender.
// The lists are made up here, and the read ends when the test says so; the section and its renders are Zotero's.
describe("Weavero — References: a list that comes after another paper was selected", function () {
    this.timeout(60000);
    const made = [], own = {}, lists = new Map();
    let wv, win, A, B, fourBack = null, held = null;

    const list = (who, n) => ({ have: 0, total: n, rows: Array.from({ length: n }, (_, k) => ({ i: k + 1, shown: true, hit: null,
        entry: { text: who + " A. 20" + (10 + k) + ". WV-TEST late work " + k + ". J. Test " + (k + 1), label: "", rects: [] } })) });
    const stub = (name, fn) => {
        own[name] = Object.getOwnPropertyDescriptor(wv, name) || null;
        const orig = wv[name];
        wv[name] = /** @this {any} */ function (...a) { return fn.call(this, orig, ...a); };
    };
    const el = () => {
        const det = Array.from(win.document.querySelectorAll("item-details")).find((d) => (/** @type {any} */ (d).tabType === "library" || !!d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
        return /** @type {any} */ (det && det.querySelector('item-pane-custom-section[data-pane$="weavero-references"]'));
    };
    const show = (item) => win.ZoteroPane.selectItem(item.id);
    const texts = (el) => Array.from(el.querySelectorAll(".wv-refs-sec-list .wv-refs-sec-text")).map((e) => e.textContent.trim().split(" ")[0]);
    /** What the section shows: "hidden", or whose rows. */
    const says = (el) => (el.hidden ? "hidden" : texts(el).join(" ") || "no row") + (!el.hidden && el.querySelector("collapsible-section").empty ? ", marked empty" : "");
    const shows = async (el, item, want, what) => {
        await wvT.waitFor(() => (el.item && el.item.id === item.id && says(el) === want) || null, 8000, 30);
        assert.deepEqual([el.item && el.item.id, says(el)], [item.id, want], what);
    };
    /** The same, looked at once: any later redraw would put it right again. */
    const still = (el, item, want) => assert.deepEqual([el.item && el.item.id, says(el)], [item.id, want], "after A's read ended");

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsSecReader", "_wvRefsDocRows", "_wvRefsPrepare", "_wvRefsFoundSoon", "_wvRefsSecAsyncRender", "_wvRefsSecRefreshFor"]) wvT.method(m);
        win = Zotero.getMainWindow();
        fourBack = await wvT.fourSections();
        for (const t of ["A", "B"]) {
            const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it.setField("title", "WV-TEST late list " + t);
            await it.saveTx();
            made.push(it);
        }
        [A, B] = made;
        const standIns = new Map();
        const mine = (id) => id === A.id || id === B.id;
        stub("_wvRefsSecReader", /** @this {any} */ function (orig, body, item, doc) {
            if (!item || !mine(item.id)) return orig.call(this, body, item, doc);
            if (!standIns.has(item.id)) standIns.set(item.id, { wvLib: true, libItemID: item.id, itemID: item.id, _window: win, tabID: null, type: "pdf" });
            return standIns.get(item.id);
        });
        const idOf = (r) => r && r.itemID;
        stub("_wvRefsDocRows", /** @this {any} */ function (orig, r) { return mine(idOf(r)) ? lists.get(idOf(r)) || null : orig.call(this, r); });
        stub("_wvRefsPrepare", /** @this {any} */ function (orig, r) {
            if (!mine(idOf(r))) return orig.call(this, r);
            if (!held || idOf(r) !== A.id) return Promise.resolve(true);
            held.asked++;
            held.reader = r;
            return held.wait;
        });
        stub("_wvRefsFoundSoon", /** @this {any} */ function (orig, r, ...a) { return mine(idOf(r)) ? undefined : orig.call(this, r, ...a); });
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
    });

    afterEach(function () { if (held) held.end(); held = null; });

    after(async function () {
        for (const name of Object.keys(own)) { if (own[name]) Object.defineProperty(wv, name, own[name]); else delete wv[name]; }
        await wvT.erase(...made.slice().reverse());
        if (fourBack) await fourBack();
    });

    /** Paper A drawn with one reference, its list gone (its file changed) and being read again: held from here on. */
    const lateA = async () => {
        lists.set(A.id, list("Aldous", 1));
        await show(A);
        await wvT.waitFor(() => (el().item && el().item.id === A.id && !el().hidden) || null, 8000, 20);
        await el()._forceRenderAll();   // Zotero does not draw again a paper it drew last, a hidden one's turn between
        await shows(el(), A, "Aldous", "fixture: paper A's one reference");
        lists.delete(A.id);
        let end = () => {};
        const wait = new Promise((ok) => { end = () => ok(true); });
        held = { asked: 0, wait, end, reader: null };
        const drawn = el()._forceRenderAll();   // the section's refresh, as Zotero makes it
        assert.isAbove(held.asked, 0, "fixture: A's list is being read");
        /** The read ends: A has `n` references. */
        return async (n) => {
            lists.set(A.id, list("Aldous", n));
            wv._wvRefsSecRefreshFor(held.reader);   // a read's own end (refs.ts _wvRefsPrepareRun): Zotero then knows for whom the section is drawn
            held.end();
            await drawn;
            await wvT.sleep(50);   // fixed-wait: what another render that waited would still draw
        };
    };

    /** Paper B selected and drawn to the end: a render of its own still to come would draw it again after A's, and hide the fault. */
    const showB = async (want, what) => {
        await show(B);
        await shows(el(), B, want, what);
        if (!el().hidden) await el()._forceRenderAll();   // Zotero's own, if it still comes, then finds it drawn
        await shows(el(), B, want, what);
    };

    it("paper A has no reference: B's section stays, with its rows", async function () {
        lists.set(B.id, list("Brandt", 3));
        const ends = await lateA();
        await showB("Brandt Brandt Brandt", "fixture: paper B's three");
        await ends(0);
        still(el(), B, "Brandt Brandt Brandt");
    });
    it("paper A has one: B's rows, not A's", async function () {
        lists.set(B.id, list("Brandt", 3));
        const ends = await lateA();
        await showB("Brandt Brandt Brandt", "fixture: paper B's three");
        await ends(1);
        still(el(), B, "Brandt Brandt Brandt");
    });
    it("paper B has no reference: its section stays hidden", async function () {
        lists.set(B.id, list("Brandt", 0));
        const ends = await lateA();
        await showB("hidden", "fixture: paper B has none");
        await ends(2);
        still(el(), B, "hidden");
    });
    it("paper A selected again while its list is read: it gets it, and B its own after", async function () {
        lists.set(B.id, list("Brandt", 3));
        const ends = await lateA();
        await showB("Brandt Brandt Brandt", "fixture: paper B's three");
        const back = show(A);
        await wvT.waitFor(() => (el().item && el().item.id === A.id) || null, 5000, 20);
        await ends(2);
        await back;
        await shows(el(), A, "Aldous Aldous", "A's two");
        await show(B);
        await shows(el(), B, "Brandt Brandt Brandt", "B selected again: its own");
    });

    // The chips are drawn again when a count changes only: with the same counts the paper before's stayed, and a press on one
    // drew that paper's list, on whose rows Add and Open then acted.
    it("two papers with as many references: a filter pressed on the second filters its own list", async function () {
        lists.set(A.id, list("Aldous", 2));
        lists.set(B.id, list("Brandt", 2));
        const chip = () => el().querySelector(".head .wv-refs-chips [data-kind='web'][tabindex]");
        const press = () => chip().dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, view: win }));
        await win.ZoteroPane.selectItem(A.id);
        await shows(el(), A, "Aldous Aldous", "fixture: paper A's");
        await win.ZoteroPane.selectItem(B.id);
        await shows(el(), B, "Brandt Brandt", "fixture: paper B's");
        assert.isOk(chip(), "fixture: the filter of the references you do not have");
        press();
        try { assert.strictEqual(says(el()), "Brandt Brandt", "B's, filtered"); }
        finally { press(); }
        assert.strictEqual(says(el()), "Brandt Brandt", "B's, the filter off");
    });
});
