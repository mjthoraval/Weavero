/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, Services */
// "Open N in Browser" of the menu for several selected rows (refs-multi-web.ts; MJT 2026-12-26, four Citing Papers selected
// that are not in the library: "I should also be able to open all 4 at once from the right-click menu").
// The launcher (Zotero.launchURL), Crossref's answers (_wvRefsWebFetch) and the question (_wvPromptOverride) are INVENTED: no
// page is opened, nothing goes on the network. Items are made in the runner's My Library and erased at the end. The counting
// and the order: test/unit/open-many.unit.ts.
describe("Weavero — several rows selected: Open N in Browser", function () {
    this.timeout(60000);
    const ID = "wv-rm-menu", DOI = (n) => "https://doi.org/10.5555/wv-many-" + n;
    let wv, win, doc, MY, mine, bare, launch, opened, asked, answers, said, busyAt, built;
    const hadOwn = {};
    const stubOwn = (name, fn) => {
        if (!(name in hadOwn)) hadOwn[name] = Object.prototype.hasOwnProperty.call(wv, name) ? wv[name] : undefined;
        wv[name] = fn;
    };
    const ctx = () => ({ wvLib: true, itemID: bare.id, _window: win, tabID: null, type: "pdf" });
    async function article(title, doi) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = MY;
        it.setField("title", title);
        if (doi) it.setField("DOI", doi);
        await it.saveTx({ skipSelect: true });
        return it;
    }
    function section() {
        const h = doc.createElementNS("http://www.w3.org/1999/xhtml", "div"), list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        doc.documentElement.appendChild(h);
        built.push(h);
        list.className = "wv-refs-sec-list";
        h.appendChild(list);
        wv._wvLfListKeys(list, list);
        wv._wvRmListInit(list, "r1");
        return list;
    }
    const last = (list) => Array.from(list.querySelectorAll("[data-wv-lf-row]")).pop();
    function refRow(list, i, text, it) {
        wv._wvRefsSecRow(list, doc, ctx(), { i, entry: { text: "[" + i + "] " + text, label: "[" + i + "]", rects: [], cites: [] }, hit: it ? { ids: [it.id], how: "doi", pdf: false, away: null, others: 0 } : null }, [], new Set(), []);
        return last(list);
    }
    const withDoi = (list, i, n) => refRow(list, i, "X. Doe, Jets, J. Test Mech. 900 (2020) A" + i + ". " + DOI(n), null);
    const noDoi = (list, i, who) => refRow(list, i, who + ", Drops on warm plates, J. Test Mech. 12 (2016) 365-391", null);
    const click = (el, mods) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0, detail: 1, view: win }, mods || {})));
    const rightClick = (el) => el.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: Math.round(win.mozInnerScreenX + 200), screenY: Math.round(win.mozInnerScreenY + 200), view: win }));
    const bareText = (s) => String(s || "").replace(/[\u2066-\u2069]/g, "");
    const web = (m) => m.querySelector(':scope > [data-wv-rm-act="web"]');
    const acts = (m) => Array.from(m.children).map((x) => x.localName === "menuseparator" ? "|" : x.getAttribute("data-wv-rm-act"));
    async function close() {
        const m = doc.getElementById(ID);
        if (m) { try { m.hidePopup(); } catch (e) {} await wvT.waitFor(() => (!m.isConnected || m.state === "closed" || null), 3000, 20); }
    }
    /** The whole list selected, and its menu. */
    async function menuOf(rows, open) {
        click(rows[0]);
        click(rows[rows.length - 1], { shiftKey: true });
        const m = await wvT.menuOpen(win, () => doc.getElementById(ID), open || (() => rightClick(rows[1])));
        assert.ok(m, "the menu for several: " + wvT.menuSaid);
        return m;
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRmMenu", "_wvRmWebRows", "_wvRefsSecRow", "_wvCbOnlineRow", "_wvRefsWebTarget", "_wvRefsWebFetch"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        MY = Zotero.Libraries.userLibraryID;
        mine = await article("WV-TEST many, with a page", "10.5555/wv-many-mine");
        bare = await article("WV-TEST many, without one");
    });
    after(async function () { await wvT.erase(mine, bare); });
    beforeEach(function () {
        opened = []; asked = []; answers = {}; said = []; busyAt = []; built = [];
        launch = Zotero.launchURL;
        Zotero.launchURL = (u) => { opened.push(String(u)); };
        stubOwn("_wvRefsWebFetch", async (url) => {
            busyAt.push(doc.querySelectorAll("[data-wv-refs-busy]").length);
            for (const who of Object.keys(answers)) if (decodeURIComponent(String(url)).replace(/\+/g, " ").includes(who)) {
                if (answers[who] === "down") throw new Error("WV-TEST no answer");
                return answers[who];
            }
            return { message: { items: [] } };
        });
        stubOwn("_wvToast", (_t, text, o) => { said.push([bareText(text), o && o.id]); return null; });
        stubOwn("_wvPromptOverride", { confirm: (_w, title, text) => { asked.push([title, bareText(text)]); return false; } });
    });
    afterEach(async function () {
        await close();
        Zotero.launchURL = launch;
        for (const n of Object.keys(hadOwn)) { if (hadOwn[n] === undefined) delete wv[n]; else wv[n] = hadOwn[n]; delete hadOwn[n]; }
        for (const h of built) h.remove();
    });

    it("four papers not in the library: Open 4 in Browser, the globe's icon, above Add; one page each, in the list's order", async function () {
        const list = section(), rows = [1, 2, 3, 4].map((i) => withDoi(list, i, i));
        const m = await menuOf(rows), mi = web(m);
        assert.equal(bareText(mi.getAttribute("label")), "Open 4 in Browser");
        assert.isTrue(mi.classList.contains("zotero-menuitem-view-online"), "the globe, as one row's entry");
        assert.deepEqual(acts(m), ["web", "|", "add"]);
        assert.isNull(mi.getAttribute("acceltext"), "nothing to look up");
        mi.doCommand();
        assert.ok(await wvT.waitFor(() => (opened.length === 4 || null), 5000, 20), opened.join(" "));
        assert.deepEqual(opened, [1, 2, 3, 4].map(DOI));
        await wvT.sleep(100);   // fixed-wait: a notice would come now
        assert.deepEqual([said, asked], [[], []], "nothing to say, nothing to ask");
    });

    // The rows MJT had: Citing Papers that only OpenAlex knows (cited-by.ts _wvCbOnlineRow).
    it("Citing Papers in none of your libraries: their DOIs' pages, OpenAlex's own for one without a DOI", async function () {
        const list = section();
        const W = (n, doi) => ({ id: "W900" + n, doi, title: "Invented citing paper " + n, year: "2024", authors: ["Zoe Quibble"], pub: "J. Test Mech." });
        const rows = [W(1, "10.5555/wv-many-1"), W(2, ""), W(3, "10.5555/wv-many-3"), W(4, "10.5555/wv-many-4")].map((w) => wv._wvCbOnlineRow(list, w, { doc, ctx: ctx(), words: [] }, null));
        const m = await menuOf(rows);
        assert.equal(bareText(web(m).getAttribute("label")), "Open 4 in Browser");
        assert.equal(acts(m)[0], "web", acts(m).join(" "));
        web(m).doCommand();
        assert.ok(await wvT.waitFor(() => (opened.length === 4 || null), 5000, 20), opened.join(" "));
        assert.deepEqual(opened, [DOI(1), "https://openalex.org/W9002", DOI(3), DOI(4)]);
    });

    it("papers you have and papers you do not have together: each one's page; one without a page is not counted; Show in Library stays", async function () {
        const list = section(), rows = [withDoi(list, 1, 1), refRow(list, 2, "Mine", mine), refRow(list, 3, "Bare", bare), withDoi(list, 4, 4)];
        const m = await menuOf(rows);
        assert.equal(bareText(web(m).getAttribute("label")), "Open 3 in Browser");
        assert.deepEqual(acts(m), ["web", "|", "library", "|", "copy-as", "|", "add"]);
        web(m).doCommand();
        assert.ok(await wvT.waitFor(() => (opened.length === 3 || null), 5000, 20), opened.join(" "));
        assert.deepEqual([opened[0], opened[2]], [DOI(1), DOI(4)]);
        assert.include(opened[1], "wv-many-mine", "yours: its View Online page");
    });

    it("references without a link: looked up on Crossref in their turn, the globe turning; no sure answer opens nothing, never Google Scholar, and is said", async function () {
        answers = { Roe: "down" };
        const list = section(), rows = [withDoi(list, 1, 1), noDoi(list, 2, "Z. Nobody"), withDoi(list, 3, 3), noDoi(list, 4, "Y. Roe")];
        const m = await menuOf(rows), mi = web(m);
        assert.equal(bareText(mi.getAttribute("label")), "Open 2 in Browser", "the ones sure to open");
        assert.equal(bareText(mi.getAttribute("acceltext")), "2 to look up on Crossref");
        assert.deepEqual(busyAt, [], "nothing asked before the entry is chosen");
        mi.doCommand();
        assert.ok(await wvT.waitFor(() => (said.length || null), 8000, 20), "said at the end");
        assert.deepEqual(opened, [DOI(1), DOI(3)], "no search page");
        assert.deepEqual(busyAt, [1, 1], "one at a time, its row's globe turning");
        assert.deepEqual(said, [["2 opened, 1 without a page, 1 not looked up: Crossref did not answer", "wv-refs-web-many"]]);
        assert.lengthOf(doc.querySelectorAll("[data-wv-refs-busy]"), 0, "the globes at rest");
    });

    it("a confident Crossref answer opens that paper, in its place in the order", async function () {
        stubOwn("_wvRefsWebTarget", async (_r, e) => (/Nobody/.test(e.text) ? { url: DOI("found"), how: "crossref" } : { url: "https://scholar.google.com/x", how: "scholar" }));
        const list = section(), rows = [withDoi(list, 1, 1), noDoi(list, 2, "Z. Nobody"), withDoi(list, 3, 3)];
        web(await menuOf(rows)).doCommand();
        assert.ok(await wvT.waitFor(() => (opened.length === 3 || null), 5000, 20), opened.join(" "));
        assert.deepEqual(opened, [DOI(1), DOI("found"), DOI(3)]);
    });

    it("more than 15: asked first; No opens nothing, Yes opens all", async function () {
        const list = section(), rows = Array.from({ length: 16 }, (_x, i) => withDoi(list, i + 1, i + 1));
        web(await menuOf(rows)).doCommand();
        assert.ok(await wvT.waitFor(() => (asked.length || null), 3000, 20));
        assert.deepEqual(asked, [["Open in Browser", "Open 16 pages in your browser?"]]);
        await wvT.sleep(300);   // fixed-wait: a page would open now
        assert.deepEqual(opened, [], "No: nothing opened");
        await close();
        wv._wvPromptOverride.confirm = () => true;
        web(await menuOf(rows)).doCommand();
        assert.ok(await wvT.waitFor(() => (opened.length === 16 || null), 15000, 50), String(opened.length));
        assert.deepEqual(opened, rows.map((_r, i) => DOI(i + 1)));
    });

    it("Shift+F10 on the selection opens the same menu; the entry is greyed while the pages open", async function () {
        let let_go = () => {};
        stubOwn("_wvRefsWebTarget", () => new Promise((ok) => { let_go = () => ok({ url: DOI("late"), how: "crossref" }); }));
        const list = section(), rows = [noDoi(list, 1, "Z. Nobody"), withDoi(list, 2, 2), withDoi(list, 3, 3)];
        rows[1].setAttribute("tabindex", "-1");
        const keyed = () => { rows[1].focus(); rows[1].dispatchEvent(new win.KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true })); };
        const m = await menuOf(rows, keyed);
        web(m).doCommand();
        await close();
        await wvT.sleep(650);   // fixed-wait: past the key's guard against its own contextmenu
        const again = await menuOf(rows);
        assert.equal(web(again).getAttribute("disabled"), "true", "under way");
        await close();
        let_go();
        assert.ok(await wvT.waitFor(() => (opened.length === 3 || null), 5000, 20), opened.join(" "));
        assert.deepEqual(opened, [DOI("late"), DOI(2), DOI(3)]);
        // Once the last page is open: free again.
        await wvT.sleep(50);   // fixed-wait: the end of the run
        assert.isNull(web(await menuOf(rows)).getAttribute("disabled"));
    });
});
