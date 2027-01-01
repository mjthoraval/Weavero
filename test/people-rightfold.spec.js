/* global describe, it, before, beforeEach, after, assert, Zotero, Services, wvT */

// The Overview's lists fold, and the window button sits in the tab it opens (rhead142; MJT 2026-12-25 19:21: "Also make the
// sections on the right side collapsible, for symmetry?"; "The position of the button is confusing, as it seems that all 3 tabs
// would go to a separate window, but not the right pane."). Co-authors, Published in, In your collections: the head, the click,
// the keyboard, the memory and the letters of the cards beside them; folded, the head and its count stay and what is below
// comes up; the head stays under the pointer; the chart does not fold nor grow. The button: only on the selected tab that has a
// window, its place always kept, a button of its own beside the tab. An invented researcher.

describe("Weavero — Researchers: the Overview's lists fold; the window button in its tab", function () {
    this.timeout(120000);
    const FOLDED = "weavero.people.cards.folded";
    let wv, win, doc, rec, unroom, cols = [], items = [];
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = root(); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const block = (k) => q(".wv-pp-overview .wv-pp-wkblock[data-wv-pp-wk='" + k + "']");
    const head = (k) => block(k).querySelector(":scope > .wv-pp-wksub");
    const R = (e) => e.getBoundingClientRect();
    const seen = (e) => !!e && e.getClientRects().length > 0 && win.getComputedStyle(e).visibility === "visible";
    const parts = (k) => Array.from(block(k).children).filter((e) => e !== head(k) && seen(e));
    const until = (f, what) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, 10000, 30).then((r) => { assert.isOk(r, what); return r; });
    const key = (e, k) => e.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const KINDS = ["coauthors", "venues", "collections"];

    before(async function () {
        cols.length = items.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleCardsFolded", "_wvPeopleCardsFoldSet", "_wvPeoplePtabSet", "_wvPeopleUtabSet", "_wvPeopleLibIndexBuild"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of ["split", "split.state", "psplit", "psplit.state"]) Services.prefs.clearUserPref("extensions.zotero.weavero.people." + k);
        Zotero.Prefs.clear(FOLDED);
        unroom = await wvT.room(win, 1500, 1000);
        rec = await wv._wvPeopleCreate("Windlestraw", "Una");
        rec.check = false;
        rec.lines.push({ fact: "position", value: "Professor", source: "orcid", status: "confirmed", date: "2026-12-20" });
        const works = Array.from({ length: 24 }, (_x, i) => ({ id: "W8818" + (1000 + i), doi: "10.5555/wv-rfold." + i, title: "WV-TEST rfold work " + i, year: 2001 + i, venue: "Journal of Imaginary Flows " + (i % 6), authors: ["Una Windlestraw", ["Iris Bellamy", "Ngozi Okafor", "Tore Lindqvist"][i % 3]], nAuthors: 2, type: "journalArticle", volume: "", issue: "", pages: "", cited: i }));
        for (const n of ["WV-TEST rfold A", "WV-TEST rfold B"]) { const c = new Zotero.Collection(/** @type {any} */ ({ name: n, libraryID: Zotero.Libraries.userLibraryID })); await c.saveTx(); cols.push(c); }
        for (let i = 0; i < 4; i++) {
            const it2 = /** @type {any} */ (new Zotero.Item("journalArticle"));
            it2.libraryID = Zotero.Libraries.userLibraryID;
            it2.setField("title", works[i].title); it2.setField("DOI", works[i].doi); it2.setField("date", String(works[i].year));
            it2.setCreators([{ firstName: "Una", lastName: "Windlestraw", creatorType: "author" }]);
            it2.setCollections(i % 2 ? [cols[0].id, cols[1].id] : [cols[0].id]);
            await it2.saveTx();
            items.push(it2);
        }
        await wv._wvPeopleSave([rec]);
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: works.length, works });
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => KINDS.every((k) => block(k)) && q(".wv-pp-wkchart .wv-pp-wkbars"), "the chart and the three lists");
    });
    beforeEach(async function () {
        wv._wvPeopleCardsFoldSet(win, new Set());
        wv._wvPeopleUtabSet(win, "overview"); wv._wvPeoplePtabSet(win, "works");
        await until(() => KINDS.every((k) => parts(k).length), "all open");
    });
    after(async function () {
        try { wv._wvPeopleCardsFoldSet(win, new Set()); wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        for (const x of [...items, ...cols]) try { await x.eraseTx(); } catch (e) {}
        try { Zotero.Prefs.clear(FOLDED); } catch (e) {}
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a click on a head folds its list: the head and its count stay where they are, what is below comes up, the chart is the same; a click opens it again", async function () {
        const card = q("[data-wv-pp-sec='facts'] > .wv-pp-sectitle"), cs = (e) => win.getComputedStyle(e);
        for (const k of KINDS) {
            const h = head(k);
            assert.deepEqual([cs(h).fontSize, cs(h).fontWeight], [cs(card).fontSize, cs(card).fontWeight], k + ": the cards' letters");
            assert.isOk(h.querySelector(".wv-pp-ptwisty"), k + ": the cards' chevron");
            const n = h.querySelector(".wv-pp-wkcount"), y = R(h).top, chart = [R(q(".wv-pp-wkchart")).height, R(q(".wv-pp-wkchart")).top], next = block(KINDS[KINDS.indexOf(k) + 1] || ""), below = next && R(next).top;
            assert.isAbove(Number(n.textContent), 0, k + ": its count");
            h.querySelector("span:not([class])").click();
            await until(() => block(k).hasAttribute("data-wv-pp-folded"), k + ": folded");
            assert.lengthOf(parts(k), 0, k + ": the head alone");
            assert.isTrue(seen(head(k)) && seen(head(k).querySelector(".wv-pp-wkcount")), k + ": with its count");
            assert.closeTo(R(head(k)).top, y, 0.5, k + ": under the pointer");
            assert.deepEqual([R(q(".wv-pp-wkchart")).height, R(q(".wv-pp-wkchart")).top], chart, k + ": the chart as it was");
            const now = R(head(k)), up = next && R(block(KINDS[KINDS.indexOf(k) + 1])).top;
            if (next) { assert.closeTo(up, now.bottom + parseFloat(cs(head(k)).marginBottom), 0.5, k + ": what is below is right under the head"); assert.isBelow(up, below - 10, k + ": it came up"); }
            head(k).querySelector("span:not([class])").click();
            await until(() => parts(k).length, k + ": open again");
            assert.closeTo(R(head(k)).top, y, 0.5);
        }
        assert.isNull(q(".wv-pp-wkchart").closest("[data-wv-pp-folded]"));
        assert.isNull(q(".wv-pp-wkchart [data-wv-pp-cardhead]"), "the chart has no fold");
    });

    it("the page scrolled: the head still stays under the pointer", async function () {
        const col = q(".wv-pp-overview");
        // Longer than its place, whatever the lists take.
        const long = col.appendChild(doc.createElementNS("http://www.w3.org/1999/xhtml", "div"));
        long.style.height = "600px";
        col.scrollTop = 40;
        assert.strictEqual(col.scrollTop, 40, "fixture: scrolled");
        await wvT.sleep(100);   // fixed-wait: the scroll laid out.
        const y = R(head("venues")).top;
        head("venues").click();
        await until(() => block("venues").hasAttribute("data-wv-pp-folded"), "folded");
        assert.closeTo(R(head("venues")).top, y, 0.5);
        head("venues").click();
        await until(() => parts("venues").length, "open");
        assert.closeTo(R(head("venues")).top, y, 0.5);
        long.remove();
    });

    it("the keyboard, and the memory: Enter, Space and the arrows on the head; a redraw, another opening and the pref keep it", async function () {
        const h = () => head("coauthors");
        assert.strictEqual(h().getAttribute("aria-expanded"), "true");
        assert.strictEqual(h().getAttribute("tabindex"), "0");
        for (const [k, shut] of /** @type {[string, boolean][]} */ ([["Enter", true], [" ", false], ["ArrowLeft", true], ["ArrowLeft", true], ["ArrowRight", false], ["Enter", true]])) {
            h().focus();
            key(h(), k);
            assert.strictEqual(h().getAttribute("aria-expanded"), shut ? "false" : "true", JSON.stringify(k));
            assert.strictEqual(doc.activeElement, h(), "the focus stays");
        }
        assert.include(String(Zotero.Prefs.get(FOLDED)).split(","), "wk-coauthors");
        wv._wvPeopleTabRender(win);
        await until(() => block("coauthors") && block("coauthors").hasAttribute("data-wv-pp-folded"), "a redraw keeps it");
        assert.isFalse(block("venues").hasAttribute("data-wv-pp-folded"), "the others as they were");
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => block("coauthors") && block("coauthors").hasAttribute("data-wv-pp-folded"), "so does the page opened again");
    });

    it("the window button: in the selected tab's shape, on Publications, the Family Tree and Connections, not on Grants; nothing moves; a button of its own", async function () {
        const btns = () => qa(".wv-pp-bpane .wv-pp-popbtn"), of = (t) => btns().find((b) => b.getAttribute("data-wv-pp-popof") === t);
        const row = () => [...qa(".wv-pp-bpane .wv-pp-ptab"), ...btns()].map((e) => { const b = R(e); return [b.left, b.top, b.width, b.height].map((n) => Math.round(n * 10) / 10); });
        const at = row();
        // On a Mac's half pixels the three buttons may stand 1 px higher or lower (GitHub, 2026-12-28); the tabs never move.
        const still = (what) => assert.deepEqual(row().map((b, i) => (Zotero.isMac && i >= at.length - 3 && Math.abs(b[1] - at[i][1]) <= 1.01 ? [b[0], at[i][1], b[2], b[3]] : b)), at, what);
        assert.deepEqual(btns().map((b) => b.getAttribute("data-wv-pp-popof")), ["works", "tree", "map"]);
        for (const t of ["works", "tree", "map", "grants", "works"]) {
            wv._wvPeoplePtabSet(win, t);
            await until(() => q(".wv-pp-bpane").getAttribute("data-wv-pp-ptab") === t, t);
            assert.deepEqual(btns().filter(seen).map((b) => b.getAttribute("data-wv-pp-popof")), t === "grants" ? [] : [t], t + ": its own button alone");
            still(t + ": the row stands still");
            if (t === "grants") continue;
            const b = R(of(t)), tab = q(".wv-pp-bpane .wv-pp-ptab[data-wv-pp-ptabof='" + t + "']"), s = R(tab), name = R(tab.querySelector(".wv-pp-ptablab"));
            assert.isTrue(b.left >= name.right && b.right <= s.right && b.top >= s.top && b.bottom <= s.bottom, t + ": after the name, inside the tab: " + JSON.stringify([b, s, name]));
            assert.isTrue(of(t).contains(doc.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)), t + ": it takes the click");
            assert.strictEqual(of(t).localName, "button");
            assert.isNull(of(t).closest("[role='tab']"), t + ": not inside the tab for a screen reader");
            assert.strictEqual(tab.nextElementSibling, of(t), t + ": the next stop of the keyboard after its tab");
            const cs = win.getComputedStyle(of(t));
            assert.strictEqual(cs.cursor, "pointer", t + ": a hand of its own");
            for (const type of ["mousedown", "mouseup"]) of(t).dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }));
            assert.strictEqual(q(".wv-pp-bpane").getAttribute("data-wv-pp-ptab"), t, t + ": pressed, no tab chosen");
            still(t + ": pressed, nothing moves");
            of(t).focus();
            assert.strictEqual(doc.activeElement, of(t), t + ": it takes the focus");
        }
        assert.strictEqual(of("works").title, "Move to New Window, with the item pane");
        for (const t of ["tree", "map"]) assert.strictEqual(of(t).title, "Move to New Window", t);
        // The row's end is the tools' of the tab shown (people-ptools.spec.js), no window button's.
        assert.isNull(q(".wv-pp-bpane > .wv-pp-sectitle > .wv-pp-popbtn"), "no button at the row's end");
    });

    it("the same for the Notes, over the page's right column", async function () {
        const b = () => q(".wv-pp-uhead .wv-pp-popbtn"), tab = (t) => q(".wv-pp-uhead .wv-pp-ptab[data-wv-pp-ptabof='" + t + "']");
        const place = R(b());
        assert.isFalse(seen(b()), "not on the Overview");
        wv._wvPeopleUtabSet(win, "notes");
        await until(() => seen(b()), "on the Notes");
        assert.deepEqual([R(b()).left, R(b()).top], [place.left, place.top], "at the place kept for it");
        assert.isTrue(R(b()).left > R(tab("notes")).left && R(b()).right <= R(tab("notes")).right, "inside its tab");
        assert.isNull(b().closest("[role='tab']"));
    });
});
