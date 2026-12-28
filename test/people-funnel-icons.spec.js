/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The Publications funnel's icon tiles (funicon140; MJT 2026-12-22 13:07, on the funnel of a researcher's Publications:
// "Try making the funnel options with a single icon, as in the library tab, as much as possible and usable, to make it more
// compact"). An item type and a library state are the items filter's own tile (lib/filter-tile.ts): the same size and
// states, the name and the count in the tooltip and for a screen reader, what is on in the chips under the toolbar. A type
// whose icon does not say which one it is keeps its name; a value that is only words (a journal, a decade) keeps them.

describe("Weavero — Researchers: the Publications funnel's icon tiles", function () {
    this.timeout(120000);
    let wv, win, doc, rec, mru0, ann;
    const made = [];

    const W = (i) => "W8814000" + String(i).padStart(3, "0");
    // The nine types a publication can have (lib/people-sources.ts wvPpWorkItemType).
    const TYPES = ["journalArticle", "conferencePaper", "preprint", "bookSection", "book", "report", "dataset", "thesis", "document"];
    const N = 80, JOURNALS = 24;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const ids = () => ((wv._wvPeopleWtProbe(win) || { ids: [] }).ids).slice();
    const popup = () => doc.getElementById("wv-pp-wfilter-popup");
    const tile = (key, value) => popup().querySelector("[data-wv-pp-wfkey='" + key + "'][data-wv-pp-wfval='" + value + "']");
    const typeName = (t) => String(Zotero.ItemTypes.getLocalizedString(t));
    /** Work i's type: more journal articles than anything else, every type at least once. */
    const typeOf = (i) => (i <= 40 ? TYPES[0] : TYPES[1 + (i % 8)]);

    async function fixture() {
        made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        const item = async (i, pdf) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", "WV-TEST fi work " + i);
            it.setField("DOI", "10.5555/wv-fi-" + i);
            it.setField("publicationTitle", "Journal of Examples 1");
            it.setCreators([{ creatorType: "author", lastName: "Iconer", firstName: "Ivo" }]);
            await it.saveTx();
            made.push(it);
            if (!pdf) return;
            const dir = PathUtils.join(PathUtils.tempDir, "wv-fi-" + Date.now());
            await IOUtils.makeDirectory(dir);
            const path = PathUtils.join(dir, "Main.pdf");
            await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
            const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: it.id });
            att.attachmentContentType = "application/pdf";
            await att.saveTx();
            const a = new Zotero.Item("annotation");
            a.libraryID = att.libraryID; a.parentID = att.id;
            a.annotationType = "highlight"; a.annotationText = "a made-up line"; a.annotationColor = "#ffd400"; a.annotationPageLabel = "1";
            a.annotationSortIndex = "00000|000001|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10, 60, 20]] });
            await a.saveTx();
            ann = a;
        };
        await item(1, true);
        await item(2, false);
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Iconer", "Ivo");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [];
        for (let i = 1; i <= N; i++) works.push({ id: W(i), doi: "10.5555/wv-fi-" + i, title: "WV-TEST fi work " + i, year: 2001 + (i % 23), venue: "Journal of Examples " + (1 + (i % JOURNALS)), authors: ["Ivo Iconer"], nAuthors: 1, type: typeOf(i), volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, works, worksCount: N });
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (ids().length === N && q("[data-wv-pp-wfunnel]") ? true : null), 20000, 50), "their page, every publication");
    }
    async function unfixture() {
        try { wv._wvPeopleWorksFunnelClose(win); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    }
    const openFunnel = async () => {
        if (!popup()) q("[data-wv-pp-wfunnel]").click();
        assert.isOk(await wvT.waitFor(() => (popup() && popup().querySelector("[data-wv-pp-wfkey]") ? true : null), 5000, 30), "the funnel's popup");
    };
    const inWin = (fn) => wv._wvWithFilterWin(win, fn);
    const libPopup = () => doc.getElementById("wv-filter-popup");
    const MRU = "extensions.zotero.weavero.itemTypeFilterMRU";
    /** The library tab's funnel, with the item types last used there. */
    const openLibFunnel = async (types) => {
        Zotero.Prefs.set(MRU, types.join(","), true);
        const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id);
        inWin(() => wv._openFilterPanel());
        return wvT.waitFor(() => { const p = libPopup(); const t = p && p.state === "open" && p.querySelector(".wv-itype-mru-tile"); return t && t.getBoundingClientRect().width ? p : null; }, 10000, 50);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleWorksFunnelOpen", "_wvPeopleWorksFunnelClose", "_wvPeopleWtProbe", "_openFilterPanel", "_wvWithFilterWin"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        mru0 = Zotero.Prefs.get(MRU, true);
        await fixture();
    });

    after(async function () {
        try { const p = libPopup(); if (p) p.hidePopup(); } catch (e) {}
        try { if (mru0 === undefined) Zotero.Prefs.clear(MRU, true); else Zotero.Prefs.set(MRU, mru0, true); } catch (e) {}
        await unfixture();
    });

    it("the library's states and the types are one icon each, with the name and the count in the tooltip and for a screen reader; journals keep their words", async function () {
        await openFunnel();
        const counts = { pdf: 1, nopdf: 1, web: N - 2 };
        const words = { pdf: "In your libraries, with its PDF", nopdf: "In your libraries, without a PDF", web: "Not found in your libraries" };
        for (const k of Object.keys(counts)) {
            const b = tile("kind", k);
            assert.isOk(b, k);
            assert.isTrue(b.classList.contains("wv-filter-opt-icon"), k + ": the icon tile");
            assert.strictEqual(b.textContent, "", k + ": no words");
            assert.strictEqual(b.querySelector(".wv-pp-fmark").getAttribute("data-wv-refs-kind"), k, "the table's own circle");
            assert.strictEqual(b.getAttribute("aria-label").replace(/[⁨⁩]/g, ""), words[k] + " (" + counts[k] + ")");
            assert.strictEqual(b.getAttribute("title"), b.getAttribute("aria-label"));
        }
        for (const t of TYPES) {
            const b = tile("type", t);
            assert.isOk(b, t);
            const n = Array.from({ length: N }, (_, i) => typeOf(i + 1)).filter((x) => x === t).length;
            assert.strictEqual(b.querySelector(".icon-item-type").getAttribute("data-item-type"), t);
            assert.strictEqual(b.getAttribute("aria-label").replace(/[⁨⁩]/g, ""), typeName(t) + " (" + n + ")");
            assert.strictEqual(b.getAttribute("title"), b.getAttribute("aria-label"));
            // Zotero's plain sheet says no type: its name beside it.
            assert.strictEqual(b.textContent, t === "document" ? typeName(t) : "", t);
            assert.strictEqual(b.classList.contains("wv-filter-opt-icon"), t !== "document", t);
        }
        const j = tile("venue", "Journal of Examples 3");
        assert.strictEqual(j.querySelector(".wv-pp-flab").textContent, "Journal of Examples 3");
        assert.match(j.querySelector(".wv-pp-fn").textContent, /^[34]$/, "its count");
        assert.isFalse(j.classList.contains("wv-filter-opt-icon"));
    });

    it("a click shows only, Alt+click hides, the chips under the toolbar say in words what is on, and the focus stays on the tile", async function () {
        await openFunnel();
        const press = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: !!alt }));
        const chip = (k) => q("[data-wv-pp-wfactive] [data-wv-pp-wfkey='" + k + "']");
        tile("type", "thesis").focus();
        press(tile("type", "thesis"));
        assert.strictEqual(tile("type", "thesis").dataset.selected, "true");
        assert.strictEqual(tile("type", "thesis").getAttribute("aria-pressed"), "true");
        assert.strictEqual(tile("type", "thesis").textContent, "", "still the icon alone");
        assert.strictEqual(doc.activeElement, tile("type", "thesis"), "drawn again, the focus on the same tile");
        assert.sameMembers(ids(), Array.from({ length: N }, (_, i) => i + 1).filter((i) => typeOf(i) === "thesis").map(W));
        assert.include(chip("type").textContent, typeName("thesis"), "what is on, in words, without hovering");
        press(tile("kind", "web"), true);
        assert.strictEqual(tile("kind", "web").dataset.excluded, "true");
        assert.deepEqual(ids(), [], "no thesis in the library");
        assert.include(chip("kind").textContent, "Only Online", "the words of the page's choice of papers (scope140)");
        press(tile("kind", "web"), true);
        press(tile("type", "thesis"));
        assert.lengthOf(ids(), N);
        assert.isNull(chip("type"));
        wv._wvPeopleWorksFunnelClose(win);
    });

    it("Has Annotations (MJT 2026-12-22 13:35): beside the library's states, a click shows the papers with an annotation, Alt+click those without", async function () {
        await openFunnel();
        const press = (el, alt) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: !!alt }));
        const t = () => tile("ann", "yes");
        const chip = () => q("[data-wv-pp-wfactive] [data-wv-pp-wfkey='ann']");
        const words = (e) => Array.from(e.querySelectorAll(".wv-chip-seg:not(.wv-chip-remove)")).map((x) => x.textContent);
        assert.isOk(t(), "one paper has an annotation");
        assert.strictEqual(t().getAttribute("aria-label").replace(/[⁨⁩]/g, ""), "Has Annotations (1)");
        assert.strictEqual(t().textContent, "");
        assert.closeTo(t().getBoundingClientRect().top, tile("kind", "pdf").getBoundingClientRect().top, 0.5, "on the same line");
        press(t());
        assert.strictEqual(t().dataset.selected, "true");
        assert.deepEqual(ids(), [W(1)]);
        assert.deepEqual(words(chip()), ["Has Annotations", "is"], "the items list's chip");
        press(t(), true);
        assert.strictEqual(t().dataset.excluded, "true");
        assert.lengthOf(ids(), N - 1);
        assert.notInclude(ids(), W(1));
        assert.deepEqual(words(chip()), ["Has Annotations", "is not"]);
        press(t(), true);
        assert.lengthOf(ids(), N);
        assert.isNull(chip());
        wv._wvPeopleWorksFunnelClose(win);
        // One query for the table; an annotation in the bin is none.
        const both = made.map((x) => x.id);
        assert.deepEqual([...await wv._wvPeopleWorksChildren(both)].filter(([, n]) => n.anns).map(([id, n]) => [id, n.anns]), [[both[0], 1]]);
        ann.deleted = true; await ann.saveTx();
        try { assert.deepEqual([...await wv._wvPeopleWorksChildren(both)].filter(([, n]) => n.anns), []); }
        finally { ann.deleted = false; await ann.saveTx(); }
        assert.deepEqual([...await wv._wvPeopleWorksChildren([])], []);
    });

    it("the tile is the library tab's: the same box, padding, border, icon and states", async function () {
        await openFunnel();
        const PROPS = ["display", "paddingTop", "paddingInlineStart", "minWidth", "gap", "justifyContent", "alignItems", "borderTopWidth", "borderTopStyle", "borderTopColor", "borderTopLeftRadius", "backgroundColor", "boxSizing", "cursor"];
        const STATE = ["backgroundColor", "backgroundImage", "borderTopColor", "boxShadow"];
        const look = (b, icon) => {
            const s = win.getComputedStyle(b), r = b.getBoundingClientRect(), i = b.querySelector(icon).getBoundingClientRect();
            const o = { box: [r.width, r.height], icon: [i.width, i.height, i.left - r.left, i.top - r.top].map((x) => Math.round(x * 100) / 100) };
            for (const k of PROPS) o[k] = s[k];
            for (const [st, d] of [["in", "selected"], ["out", "excluded"]]) { b.dataset[d] = "true"; const c = win.getComputedStyle(b); o[st] = STATE.map((k) => c[k]); delete b.dataset[d]; }
            return o;
        };
        const mine = look(tile("type", "journalArticle"), ".icon-item-type");
        const drawn = (i) => { const s = win.getComputedStyle(i); return [i.getAttribute("src"), s.color, s.fill, s.width, s.height]; };
        const annMine = [look(tile("ann", "yes"), "img"), drawn(tile("ann", "yes").querySelector("img"))];
        const dot = tile("kind", "pdf").getBoundingClientRect(), g = tile("kind", "pdf").querySelector("svg").getBoundingClientRect();
        assert.strictEqual(dot.width, 26);
        // The height is the line's: 25 px with macOS's font (GitHub's machines, 2026-12-24).
        assert.include(Zotero.isMac ? [25, 26] : [26], dot.height, "its height");
        assert.closeTo(g.left + g.width / 2, dot.left + dot.width / 2, 0.51, "the circle in the middle");
        assert.closeTo(g.top + g.height / 2, dot.top + dot.height / 2, 0.51);
        wv._wvPeopleWorksFunnelClose(win);
        const p = await openLibFunnel(["journalArticle", "book"]);
        assert.isOk(p, "the library's funnel");
        const theirs = look(p.querySelector(".wv-itype-mru-tile"), ".icon-item-type");
        const ha = p.querySelector("img.wv-filter-svg[src='chrome://zotero/skin/16/universal/attachment-annotations.svg']");
        assert.isOk(ha, "the library's own tile");
        const annTheirs = [look(ha.closest("button"), "img"), drawn(ha)];
        p.hidePopup();
        assert.deepEqual(mine, theirs);
        assert.deepEqual(annMine, annTheirs, "Has Annotations");
    });
});
