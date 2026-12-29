/* global describe, it, before, after, afterEach, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// The Researchers tab's item pane for a selected publication, in the form of a feed item's pane (paperinfo141, MJT
// 2026-12-23 12:03: "Could you try the same design as in the feeds instead of the F option?"; 12:04: "OK for the Feeds
// design. Also include the Weavero additions to the feeds"; src/modules/people-ipform.ts):
//   - a head that never scrolls, as high as what it says (MJT 2026-12-23, "Why this empty space?"), up to a quarter of the
//     pane: the library's own, as the user's View As has it (paperinfo141f, src/modules/people-iphead.ts);
//   - Zotero's collapsible sections and an icon for each at the right edge; what is folded is this pane's own;
//   - "Why relevant" by the feeds' own score, without the person whose page it is; the picture of a feed item with the
//     paper's DOI.
// Invented people and papers only; nothing is asked of the internet.

describe("Weavero — Researchers: the item pane in a feed item's form", function () {
    this.timeout(120000);
    let wv, win, doc, rec, mate, L1, L2, NEAR, pdf, saved, feed = null;
    const made = [], calls = [], launched = [], opened = [], added = [];
    const FOLDS = "weavero.people.ipaneFolds";
    const ABS = "WV-TEST a thin sheet of gas is trapped below a drop falling on a deep pool. " + Array.from({ length: 90 }, (_, i) => "word" + i).join(" ") + " The end.";
    const NAMES = ["Zhi Qiang Wvyang", "Paula Forme", "Chidi Oduya", "Ingrid T. Sandvik", ...Array.from({ length: 12 }, (_, i) => "Ana Wvcoauthor" + String.fromCharCode(97 + i))];
    const root = () => wv._wvPeopleRootOf(win);
    const ip = () => root().querySelector("[data-wv-pp-sec='works'] .wv-pp-ip");
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").trim();
    const txt = (el) => plain(el && el.textContent);
    const q = (sel) => ip().querySelector(sel);
    const btn = (act) => q(".wv-pp-ip-acts > [data-wv-pp-ip-act='" + act + "']");
    const secs = () => Array.from(ip().querySelectorAll("collapsible-section")).map((s) => s.getAttribute("data-wv-ip-sec"));
    const sec = (k) => q("collapsible-section[data-wv-ip-sec='" + k + "']");
    const row = (k) => q("[data-wv-pp-ip-row='" + k + "'] .wv-pp-ip-val");
    const web = (w) => ({ r: { w: Object.assign({ id: "W8810066001", doi: "10.5555/wv-form-web", title: "WV-TEST gas sheets below drops", year: 2026, venue: "", authors: NAMES.slice(0, 3), more: NAMES.slice(3),
        nAuthors: NAMES.length, type: "journalArticle", abstract: ABS, cited: 7 }, w), ids: null, kind: "web", type: "journalArticle", venue: "WV-TEST Journal", volume: "12", issue: "3", pages: "45-67", url: "https://doi.org/10.5555/wv-form-web" } });
    const lib = (item, kind) => ({ r: { w: { id: "W8810066002", doi: String(item.getField("DOI") || ""), title: item.getField("title"), year: 2024, venue: "", authors: ["Paula Forme"], nAuthors: 1 },
        ids: [item.id], kind: kind || "pdf", type: "journalArticle", venue: "WV-TEST Journal", volume: "9", issue: "", pages: "R3", url: "" } });
    const fill = (data) => { wv._wvPeopleIpFill(win, ip(), data); return ip(); };
    const menuOf = (b) => {
        const r = b.querySelector("[anonid='dropmarker-box']").getBoundingClientRect();
        b.dispatchEvent(new win.MouseEvent("click", { bubbles: true, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
        return wvT.waitFor(() => { const m = doc.getElementById("wv-pp-ip-actmenu"); return m && m.state === "open" ? m : null; }, 5000, 20);
    };
    const close = async () => { for (const id of ["wv-pp-ip-actmenu", "wv-pp-ip-rowmenu"]) { const m = doc.getElementById(id); if (m) { m.hidePopup(); await wvT.waitFor(() => (!doc.getElementById(id) ? true : null), 3000, 20); } } };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleIpFill", "_wvPpIfDraw", "_wvPpIfDrop", "_wvPpIfFit", "_wvRefsAct", "_launchURL", "_wvAmAdd", "_wvFdWorkRec", "_wvPeopleTableOpen"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        const mk = async (fields, creators) => {
            const it = await wvT.createItem("journalArticle", fields);
            it.setCreators(creators.map(([firstName, lastName]) => ({ creatorType: "author", firstName, lastName })));
            await it.saveTx();
            made.push(it);
            return it;
        };
        NEAR = await mk({ title: "WV-TEST gas trapped below a drop on a pool", abstractNote: "A thin sheet of gas is trapped below a drop." }, [["Chidi", "Oduya"]]);
        L1 = await mk({ title: "WV-TEST a paper with a file", DOI: "10.5555/wv-form-1", abstractNote: ABS, publicationTitle: "WV-TEST Journal", volume: "9", pages: "R3", date: "2024-05-02", ISSN: "0000-0001", accessDate: "2026-01-01" }, [["Paula", "Forme"], ["Chidi", "Oduya"]]);
        L1.addTag("wv tag");
        await L1.saveTx();
        L2 = await mk({ title: "WV-TEST a paper without one", DOI: "10.5555/wv-form-2" }, [["Paula", "Forme"]]);
        const dir = PathUtils.join(PathUtils.tempDir, "wv-form-" + Date.now());
        await IOUtils.makeDirectory(dir);
        await IOUtils.writeUTF8(PathUtils.join(dir, "Main text.pdf"), wvT.minimalPDFBytes());
        pdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(PathUtils.join(dir, "Main text.pdf")), parentItemID: L1.id });
        pdf.attachmentContentType = "application/pdf";
        await pdf.saveTx();
        await IOUtils.remove(dir, { recursive: true });
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Forme", "Paula", { followed: true });
        mate = await wv._wvPeopleCreate("Sandvik", "Ingrid T.", { followed: true });
        const works = Array.from({ length: 24 }, (_, i) => Object.assign({}, web().r.w, { id: "W88100661" + (10 + i), doi: "10.5555/wv-form-l" + i, title: "WV-TEST listed " + i }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-21T19:00:00.000Z", raw: {}, worksCount: works.length, works });
        await wv._wvPeopleSave([rec, mate]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (root() && root().querySelector(".wv-pp-wlist .wv-pp-work") && ip() && ip().clientWidth > 0 ? true : null), 15000, 50), "the page");
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending ? true : null), 15000, 50), "at rest");
        await wvT.sleep(300);   // fixed-wait: the table's own last fill.
        // Beside the list, as at first: under it the pane is wide and low, a case of its own below.
        ip().style.cssText = "width: 480px; height: 500px !important; min-height: 0 !important; flex: none;";
        saved = { FOLDS: Zotero.Prefs.get(FOLDS), VIEW: Zotero.Prefs.get("itemPaneHeader") };
        wv._wvRefsAct = async (_c, a, ids) => { calls.push([a, ids.slice()]); return true; };
        wv._launchURL = (u) => { launched.push(u); };
        wv._wvAmAdd = async (_w, ids, hint, to) => { added.push([ids.doi, hint, to]); return null; };
        wv._wvPeopleTableOpen = (_w, id, edit) => { opened.push([id, edit]); };
    });

    afterEach(async function () {
        await close();
        Zotero.Prefs.set(FOLDS, saved.FOLDS || "");
        Zotero.Prefs.set("itemPaneHeader", saved.VIEW || "title");
        for (const a of [calls, launched, opened, added]) a.length = 0;
    });

    after(async function () {
        for (const m of ["_wvRefsAct", "_launchURL", "_wvAmAdd", "_wvPeopleTableOpen"]) delete wv[m];
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, mate]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    /** Zotero.Items.get throws for `ids`, as for a group library's items not loaded yet, until `go()` (`fail()`: its load
     *  fails). */
    const unloaded = (ids) => {
        const mine = new Set(ids), get = Zotero.Items.get, failed = wv._wvPpWorksLoadFailed;
        const st = { loads: 0, go: null, fail: null, loaded: false, undo: () => { Zotero.Items.get = get; delete wv._wvPpLibItemsLoaded; delete wv._wvPpLibItemsLoad; wv._wvPpWorksLoadFailed = failed; } };
        const load = new Promise((res, rej) => { st.go = () => { st.loaded = true; res(undefined); }; st.fail = () => rej(new Error("invented failure")); });
        load.catch(() => {});
        /** @type {any} */ (Zotero.Items).get = (id) => {
            if (!st.loaded && mine.has(Number(id))) throw new Error("Item " + id + " not yet loaded");
            return get.call(Zotero.Items, id);
        };
        wv._wvPpWorksLoadFailed = null;
        wv._wvPpLibItemsLoaded = () => st.loaded;
        wv._wvPpLibItemsLoad = () => { st.loads++; return load; };
        return st;
    };

    /** The head's words, and the View As it is drawn for. */
    const words = () => q(".wv-pp-ip-words");
    const view = (mode) => Zotero.Prefs.set("itemPaneHeader", mode);

    it("the head: the lines it needs and no more, the title whole; past a quarter of the pane it scrolls, the buttons stay", function () {
        const pane = ip(), keep = pane.style.cssText, R = (s) => q(s).getBoundingClientRect();
        const lines = () => R(".wv-pp-ip-title").height / parseFloat(win.getComputedStyle(q(".wv-pp-ip-title")).lineHeight);
        const LONG = "WV-TEST " + "a very long title ".repeat(20);
        try {
            for (const mode of ["title", "titleCreatorYear"]) for (const height of [900, 500, 250]) {
                view(mode);
                pane.style.setProperty("height", height + "px", "important");
                for (const [title, n] of /** @type {[string, number][]} */ ([["WV-TEST short", 1], ["WV-TEST a title of " + "some words ".repeat(5) + "in two lines", 2]])) {
                    fill(web({ title }));
                    const last = q(mode === "title" ? ".wv-pp-ip-title" : ".wv-pp-ip-cy");
                    assert.closeTo(lines(), n, 0.1, mode + ", " + height + ", " + title.slice(0, 30));
                    assert.closeTo(R(".wv-pp-ip-acts").top - last.getBoundingClientRect().bottom, 8, 0.6, mode + ", " + height + ": the buttons right under it");
                }
                fill(web({ title: LONG }));
                const w = words(), t = q(".wv-pp-ip-title"), at = mode + ", " + height + ", the longest title";
                assert.isAbove(lines(), 4, at + ": every line");
                assert.isAtMost(t.scrollHeight, t.clientHeight + 1, at + ": nothing cut");
                if (w.scrollHeight > w.clientHeight + 1) {
                    assert.isAtMost(R(".wv-pp-ip-head").height, Math.max(height / 4, 51 + 4 + 6 * 13) + 2, at + ": a quarter of the pane");
                    w.scrollTop = w.scrollHeight;
                    assert.isAtMost(w.lastElementChild.getBoundingClientRect().bottom, w.getBoundingClientRect().bottom + 1, at + ": read to its end");
                }
                else assert.isAtMost(R(".wv-pp-ip-head").height, height / 4 + 2, at);
                if (height < 900) assert.isAbove(w.scrollHeight, w.clientHeight + 1, at + ": it scrolls");
                assert.closeTo(R(".wv-pp-ip-acts").top - w.getBoundingClientRect().bottom, 8, 0.6, at + ": the buttons under it");
                assert.isAtMost(R(".wv-pp-ip-acts").bottom, pane.getBoundingClientRect().bottom, at + ": and in the pane");
            }
        }
        finally { pane.style.cssText = keep; }
        view("title");
        fill(web({ title: LONG }));
        assert.include(txt(row("title")), LONG.trim(), "and in Info");
    });

    it("the head is the library's, as View As has it: the title; with the creators and the year; a bibliography entry; for a paper of yours and for one you lack", async function () {
        // What Zotero's own head says of the item, for the same settings.
        const theirs = (item, mode) => {
            if (mode === "title") return item.getField("title");
            if (mode === "titleCreatorYear") return item.getField("title") + item.getField("firstCreator") + " (" + item.getField("year") + ")";
            const style = Zotero.Styles.get(Zotero.Prefs.get("itemPaneHeader.bibEntry.style"));
            const engine = style.getCiteProc(Zotero.Prefs.get("itemPaneHeader.bibEntry.locale"), "html");
            const d = new win.DOMParser().parseFromString(Zotero.Cite.makeFormattedBibliographyOrCitationList(engine, [item], "html", false), "text/html");
            return d.body.textContent;
        };
        const flat = (x) => plain(x).replace(/\s+/g, " ");
        await Zotero.Styles.init();
        for (const mode of ["title", "titleCreatorYear", "bibEntry"]) {
            view(mode);
            fill(lib(L1));
            assert.strictEqual(words().getAttribute("data-wv-view"), mode);
            assert.strictEqual(flat(words().textContent), flat(theirs(L1, mode)), mode + ": the same words");
            // The same paper, not in your libraries: nothing is saved for it.
            const had = (await Zotero.Items.getAll(Zotero.Libraries.userLibraryID, false, true, true)).length;
            fill(web({ doi: "10.5555/wv-form-1", title: "WV-TEST a paper with a file", year: 2024, authors: ["Paula Forme", "Chidi Oduya"], more: [], nAuthors: 2 }));
            const r = words();
            assert.strictEqual(r.getAttribute("data-wv-view"), mode, mode + ", a paper you lack");
            for (const w of mode === "title" ? ["a paper with a file"] : mode === "titleCreatorYear" ? ["a paper with a file", "Forme", "Oduya", "2024"] : ["a paper with a file", "Forme", "Oduya", "2024", "WV-TEST Journal", "12"]) assert.include(flat(r.textContent), w, mode + ", a paper you lack");
            assert.strictEqual((await Zotero.Items.getAll(Zotero.Libraries.userLibraryID, false, true, true)).length, had, "no item made");
        }
        assert.isNull(q(".wv-pp-ip-words .csl-left-margin"), "no number of a numeric style");
    });

    it("the bibliography entry: what a citation style writes and nothing else; its link goes where Weavero's links go, with the paper's library", async function () {
        await Zotero.Styles.init();
        view("bibEntry");
        const C = /** @type {any} */ (Zotero.Cite), make = C.makeFormattedBibliographyOrCitationList, launch = Zotero.launchURL, ours = wv._launchURL, went = [], direct = [];
        C.makeFormattedBibliographyOrCitationList = () => '<div class="csl-bib-body" style="padding-left: 2em; position: fixed"><div class="csl-entry"><i>WV-TEST entry</i> <img src="wv-test.png"> <marquee>words kept</marquee> '
            + '<span class="wv-other csl-block" id="wv-test-id">block</span> <a href="wv-test:place" target="_blank">its page</a></div></div>';
        Zotero.launchURL = (u) => { direct.push(String(u)); };
        wv._launchURL = (u, l) => { went.push([u, l]); };
        try {
            for (const [data, library] of [[lib(L1), L1.libraryID], [web(), null]]) {
                fill(data);
                const e = q(".wv-pp-ip-bib .csl-bib-body");
                assert.isOk(e, "the entry");
                assert.strictEqual(plain(e.textContent).replace(/\s+/g, " "), "WV-TEST entry words kept block its page");
                assert.deepEqual(Array.from(e.querySelectorAll("*")).map((x) => x.localName + ":" + x.getAttributeNames().join()), ["div:class", "i:", "span:class", "a:href"]);
                assert.strictEqual(e.querySelector("span").className, "csl-block");
                assert.deepEqual([e.style.paddingLeft, e.style.position], ["2em", ""]);
                e.querySelector("a").click();
                assert.deepEqual(went.splice(0), [["wv-test:place", library]]);
            }
            assert.deepEqual(direct, []);
            // A DOI's address as citeproc writes it, escaped twice (lib/csl-html.ts wvStyleHref; 2026-12-28).
            C.makeFormattedBibliographyOrCitationList = () => '<div class="csl-bib-body"><div class="csl-entry"><a href="https://doi.org/10.1002/wv%253C1::test%253E3.0.CO;2-%2523">its DOI</a></div></div>';
            fill(web());
            q(".wv-pp-ip-bib .csl-bib-body a").click();
            assert.deepEqual(went.splice(0), [["https://doi.org/10.1002/wv%3C1::test%3E3.0.CO;2-%23", null]]);
        }
        finally { C.makeFormattedBibliographyOrCitationList = make; Zotero.launchURL = launch; wv._launchURL = ours; }
    });

    it("View As changed while the pane is shown: the head follows; a style that is gone: the title, the creators and the year, as in the library", async function () {
        view("title");
        fill(lib(L1));
        assert.isOk(q(".wv-pp-ip-title"));
        assert.strictEqual(q(".wv-pp-ip-title").getAttribute("role"), "heading");
        assert.isNull(q(".wv-pp-ip-cy"));
        view("titleCreatorYear");
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-ip-cy"), 3000, 20), "the creators and the year");
        assert.strictEqual(txt(q(".wv-pp-ip-cy")), "Forme and Oduya (2024)");
        view("bibEntry");
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-ip-bib .csl-entry"), 10000, 20), "the entry");
        const style = Zotero.Prefs.get("itemPaneHeader.bibEntry.style");
        try {
            Zotero.Prefs.set("itemPaneHeader.bibEntry.style", "http://www.zotero.org/styles/wv-test-no-such-style");
            assert.isOk(await wvT.waitFor(() => q(".wv-pp-ip-cy"), 3000, 20), "no such style");
        }
        finally { Zotero.Prefs.set("itemPaneHeader.bibEntry.style", style); }
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-ip-bib .csl-entry"), 10000, 20), "and back");
    });

    it("a bibliography entry while Zotero's start-up update never ends: the title, the creators and the year, and why; the entry once it has ended", async function () {
        await Zotero.Styles.init();
        const S = /** @type {any} */ (Zotero).Schema, was = S.schemaUpdatePromise, St = /** @type {any} */ (Zotero.Styles), own = St.initialized;
        /** @type {any} */ let free = null;
        S.schemaUpdatePromise = new Promise((resolve) => { free = resolve; });
        St.initialized = () => false;
        try {
            view("bibEntry");
            fill(lib(L1));
            assert.isOk(q(".wv-pp-ip-bib[data-wv-loading]"), "loading at first");
            assert.isOk(await wvT.waitFor(() => q(".wv-pp-ip-early"), 45000, 50), "still loading after 45 s");
            assert.strictEqual(txt(q(".wv-pp-ip-early")), "Zotero has not finished starting, so this entry cannot be shown in your citation style yet.");
            assert.strictEqual(txt(q(".wv-pp-ip-title")), "WV-TEST a paper with a file");
            assert.strictEqual(txt(q(".wv-pp-ip-cy")), "Forme and Oduya (2024)");
            assert.isNull(q(".wv-pp-ip-bib"));
            fill(lib(L2));
            assert.isOk(q(".wv-pp-ip-early"), "the next paper: at once");
        }
        finally { St.initialized = own; S.schemaUpdatePromise = was; free(); }
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-ip-bib .csl-entry"), 10000, 20), "the entry, by itself");
        assert.isNull(q(".wv-pp-ip-early"));
    });

    it("the authors in Info: one per line, whole names, the paper's order, the others in place; more than Weavero keeps: how many are left is said", function () {
        fill(web());
        const lines = () => Array.from(row("author").children).map(txt);
        assert.deepEqual(lines().slice(0, 10), NAMES.slice(0, 10));
        assert.strictEqual(lines()[10], NAMES.length - 10 + " more");
        const m = row("author").querySelector("[data-wv-person='" + mate.id + "']");
        assert.deepEqual([m.className, m.getAttribute("role"), m.getAttribute("tabindex"), txt(m)], ["wv-pp-cmark", "button", "0", ""], "a researcher of yours: the library's mark");
        const line = m.parentElement, name = line.querySelector(".wv-pp-ip-au"), other = Array.from(row("author").children).find((d) => d.querySelector(".wv-pp-ip-au") && !d.querySelector(".wv-pp-cmark"));
        assert.isOk(other, "fixture: an author without a page");
        assert.strictEqual(win.getComputedStyle(name).color, win.getComputedStyle(row("title") || other).color, "the name in the text's colour");
        assert.strictEqual(name.getBoundingClientRect().left, other.querySelector(".wv-pp-ip-au").getBoundingClientRect().left, "the names under one another");
        assert.approximately(name.getBoundingClientRect().left - m.getBoundingClientRect().right, 4, 0.5, "the mark right before the name");
        assert.isAtLeast(m.getBoundingClientRect().left, row("author").parentElement.closest(".wv-pp-ip-sec").getBoundingClientRect().left, "inside the pane");
        assert.include(plain(m.getAttribute("title")), "Sandvik");
        m.click();
        assert.deepEqual(opened, [[mate.id, false]], "leads to their page");
        row("author").lastElementChild.click();
        assert.deepEqual(lines(), NAMES, "the others in place");
        fill(web({ nAuthors: 70 }));
        row("author").lastElementChild.click();
        assert.strictEqual(txt(row("author").lastElementChild), 70 - NAMES.length + " more");
    });

    it("a paper you lack: Open in Browser and Add to its target; the menu only changes the target, the button adds there", async function () {
        fill(web());
        const acts = Array.from(q(".wv-pp-ip-acts").children);
        assert.deepEqual(acts.map((b) => b.getAttribute("data-wv-pp-ip-act")), ["web", "add"]);
        assert.isAtMost(Math.abs(acts[0].getBoundingClientRect().width - acts[1].getBoundingClientRect().width), 1, "two equal buttons");
        btn("web").click();
        assert.deepEqual(launched, ["https://doi.org/10.5555/wv-form-web"]);
        const col = new Zotero.Collection({ name: "WV-TEST form target", libraryID: Zotero.Libraries.userLibraryID });
        await col.saveTx();
        try {
            assert.match(plain(txt(btn("add"))), /My Library/);
            const menu = await menuOf(btn("add"));
            assert.isOk(menu, "the arrow opens the menu");
            const mi = await wvT.waitFor(() => Array.from(menu.querySelectorAll("[label]")).find((x) => x.getAttribute("label") === "WV-TEST form target") || null, 3000, 20);
            assert.isOk(mi, "the collection in it");
            assert.deepEqual(added, [], "nothing added by the arrow");
            mi.dispatchEvent(new win.CustomEvent("command", { bubbles: true }));
            assert.isOk(await wvT.waitFor(() => (/WV-TEST form target/.test(txt(btn("add"))) ? true : null), 3000, 20), "the button names it");
            assert.deepEqual(added, [], "nor by the choice");
            btn("add").click();
            assert.deepEqual(added, [["10.5555/wv-form-web", "WV-TEST gas sheets below drops", { libraryID: Zotero.Libraries.userLibraryID, collectionID: col.id }]]);
        }
        finally { await close(); await col.eraseTx(); }
        fill(web());
        assert.notInclude(txt(btn("add")), "WV-TEST form target", "a target that is gone: the library's again");
        fill(web({ doi: "" }));
        assert.isNull(btn("add"), "no DOI: nothing to add by");
    });

    it("a paper you have: Open PDF and Show in its library; every other way to open it and Copy As in their menus", async function () {
        fill(lib(L1));
        assert.deepEqual(Array.from(q(".wv-pp-ip-acts").children).map((b) => b.getAttribute("data-wv-pp-ip-act")), ["open", "library"]);
        assert.strictEqual(txt(btn("open")), Zotero.getString("locate.pdf.label"));
        btn("open").click();
        const menu = await menuOf(btn("open"));
        const ways = Array.from(menu.querySelectorAll("menuitem")).map((x) => x.getAttribute("data-wv-pp-ip-act"));
        const split = wv._wvRefsCanSplit(wv._wvPeopleIpCtx(win)) ? ["split"] : [];
        assert.deepEqual(ways, ["tab", ...split, "window", "viewer", "online"]);
        await close();
        for (const a of ["window", "online"]) {
            (await menuOf(btn("open"))).querySelector("[data-wv-pp-ip-act='" + a + "']").dispatchEvent(new win.CustomEvent("command", { bubbles: true }));
            await close();
            // A menu's command runs once the menu is away.
            assert.isOk(await wvT.waitFor(() => (calls.some((c) => c[0] === a) ? true : null), 5000, 20), a);
        }
        assert.deepEqual(calls, [["tab", [pdf.id]], ["window", [pdf.id]], ["online", [L1.id]]]);
        await close();
        const lm = await menuOf(btn("library"));
        assert.isOk(lm.querySelector("menu[data-wv-pp-ip-act='copy-as'] menuitem, menu[data-wv-pp-ip-act='copy-as'] menu"), "Copy As");
        await close();
        fill(lib(L2, "nopdf"));
        assert.deepEqual(Array.from(q(".wv-pp-ip-acts").children).map((b) => b.getAttribute("data-wv-pp-ip-act")), ["online", "library"], "without a file: its web page");
    });

    it("each Settings tick takes its way out of the menu; Down on the button opens it", async function () {
        for (const [a, p] of [["tab", "referencesCardTab"], ["window", "referencesCardWindow"], ["online", "referencesCardOnline"], ["viewer", "referencesCardExternal"]]) {
            await wvT.withPref("weavero." + p, false, async () => {
                fill(lib(L1));
                btn("open").dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
                const menu = await wvT.waitFor(() => { const m = doc.getElementById("wv-pp-ip-actmenu"); return m && m.state === "open" ? m : null; }, 5000, 20);
                assert.isOk(menu, "opened by the key");
                assert.isNull(menu.querySelector("[data-wv-pp-ip-act='" + a + "']"), p + " off");
                assert.isAbove(menu.querySelectorAll("menuitem").length, 1);
                await close();
            });
        }
    });

    it("the sections in their order, an icon for each at the right; one with nothing to say is not there", async function () {
        fill(web());
        assert.deepEqual(secs(), ["info", "abstract", "why"]);
        fill(lib(L1));
        await wvT.sleep(100);   // fixed-wait: a picture, had there been one.
        assert.deepEqual(secs(), ["info", "abstract", "why", "files", "colls"]);
        assert.deepEqual(Array.from(ip().querySelectorAll(".wv-pp-ip-navb[data-wv-ip-nav]")).map((b) => b.getAttribute("data-wv-ip-nav")), secs());
        assert.deepEqual(Array.from(q("[data-wv-pp-ip='colltags']").children).map(txt), ["wv tag"]);
        assert.isOk(q("[data-wv-pp-ip='children'] [data-wv-pp-ip-child='" + pdf.id + "']"));
        fill(lib(L2, "nopdf"));
        assert.deepEqual(secs(), ["info", "why"], "no abstract, no file, no collection");
        const b = q("[data-wv-ip-nav='info']");
        assert.isOk(b.getAttribute("title"));
        b.click();
        assert.isTrue(sec("info").hasAttribute("open"), "the icon opens its section");
    });

    it("what is folded is remembered, for this pane alone", function () {
        const zot = ["info", "abstract", "attachments"].map((p) => Zotero.Prefs.get("panes." + p + ".open"));
        fill(web());
        assert.isTrue(sec("abstract").hasAttribute("open"), "open at first");
        sec("abstract").open = false;
        q("[data-wv-ip-nav='info']").click();
        fill(lib(L1));
        assert.isFalse(sec("abstract").hasAttribute("open"), "folded for the next paper");
        assert.isTrue(sec("info").hasAttribute("open"), "open for the next paper");
        assert.deepEqual(["info", "abstract", "attachments"].map((p) => Zotero.Prefs.get("panes." + p + ".open")), zot, "Zotero's own item pane: unchanged");
    });

    it("a section pinned from its icon, by a double-click or its menu: every paper opens at it, Zotero's own pin untouched", async function () {
        const PIN = "weavero.people.ipanePin", zot = Zotero.Prefs.get("pinnedPane");
        const nav = (k) => q("[data-wv-ip-nav='" + k + "']");
        const off = (k) => Math.round(sec(k).getBoundingClientRect().top - q(".wv-pp-ip-body").getBoundingClientRect().top);
        const pane = ip(), keep = pane.style.cssText;
        try {
            pane.style.height = "300px";
            fill(web());
            assert.isAbove(off("why"), 50, "the top at first");
            nav("why").dispatchEvent(new win.MouseEvent("click", { bubbles: true, button: 0, detail: 2 }));
            assert.isTrue(nav("why").hasAttribute("data-wv-pinned"));
            fill(web({ id: "W8810066090", title: "WV-TEST another" }));
            assert.isAtMost(Math.abs(off("why")), 1, "the next paper opens there");
            assert.isOk(await wvT.waitFor(() => (q(".wv-fd-score") ? true : null), 30000, 50), "scored");
            assert.isAtMost(Math.abs(off("why")), 1, "and stays there when the score comes");
            assert.isTrue(nav("why").hasAttribute("data-wv-pinned"));
            nav("info").click();
            assert.isAtMost(Math.abs(off("info")), 1, "the last section comes to the top too");
            fill(web());
            nav("why").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 300, screenY: 300 }));
            const menu = await wvT.waitFor(() => { const m = doc.getElementById("wv-pp-ip-rowmenu"); return m && m.state === "open" ? m : null; }, 5000, 20);
            const mi = menu.querySelector("[data-wv-pp-ip-act='unpin']");
            assert.isOk(mi && mi.getAttribute("label"), "Zotero's words");
            mi.dispatchEvent(new win.CustomEvent("command", { bubbles: true }));
            assert.isOk(await wvT.waitFor(() => (!nav("why").hasAttribute("data-wv-pinned") ? true : null), 5000, 20), "unpinned");
            fill(web());
            assert.isAbove(off("why"), 50, "the top again");
            assert.strictEqual(Zotero.Prefs.get("pinnedPane"), zot);
        }
        finally { pane.style.cssText = keep; Zotero.Prefs.clear(PIN); }
    });

    it("Info: Zotero's words and fields, OpenAlex's facts; a right-click copies a row", async function () {
        fill(web());
        const lab = (k) => txt(q("[data-wv-pp-ip-row='" + k + "'] .wv-pp-ip-lab"));
        for (const f of ["publicationTitle", "volume", "issue", "pages", "date", "DOI"]) assert.strictEqual(lab(f), Zotero.ItemFields.getLocalizedString(f), f);
        assert.deepEqual(["volume", "issue", "pages", "date"].map((k) => txt(row(k))), ["12", "3", "45-67", "2026"]);
        q("[data-wv-pp-ip-link='doi']").click();
        q("[data-wv-pp-ip-link='openalex']").click();
        assert.deepEqual(launched, ["https://doi.org/10.5555/wv-form-web", "https://openalex.org/W8810066001"]);
        assert.match(txt(q("[data-wv-pp-ip='cited']")), /7/);
        assert.isOk(q("[data-wv-pp-ip='notinlib']"));
        fill(web({ date: "2026-03-14" }));
        assert.strictEqual(txt(row("date")), "2026-03-14", "the whole date where it is kept");
        fill(lib(L1));
        assert.strictEqual(txt(row("ISSN")), "0000-0001", "every field the item has");
        for (const f of ["accessDate", "abstractNote", "libraryCatalog"]) assert.isNull(row(f), f);
        row("volume").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, screenX: 300, screenY: 300 }));
        const menu = await wvT.waitFor(() => { const m = doc.getElementById("wv-pp-ip-rowmenu"); return m && m.state === "open" ? m : null; }, 5000, 20);
        assert.isOk(menu);
        // The runner's clipboard may be another program's: what is handed to Zotero is read.
        const UI = Zotero.Utilities.Internal, copy = UI.copyTextToClipboard, copied = [];
        UI.copyTextToClipboard = (t) => { copied.push(t); };
        try {
            menu.querySelector("[data-wv-pp-ip-act='copy']").dispatchEvent(new win.CustomEvent("command", { bubbles: true }));
            await wvT.waitFor(() => (copied.length ? true : null), 5000, 20);
        }
        finally { UI.copyTextToClipboard = copy; }
        assert.deepEqual(copied, ["9"]);
    });

    it("Why relevant: the feeds' own score, without the page's person, whom its tooltip names", async function () {
        fill(web());
        const score = await wvT.waitFor(() => q(".wv-fd-score"), 30000, 50);
        assert.isOk(score, "scored: " + txt(sec("why")));
        assert.include(plain(score.getAttribute("title")), "Paula Forme");
        // The reasons; the related papers below them name their own authors.
        const why = txt(sec("why").querySelector(".wv-fd-reasons"));
        assert.include(why, "Sandvik", "the followed co-author counts");
        assert.notInclude(why, "Forme", "the page's person does not, though followed");
        assert.isOk(sec("why").querySelector("[data-wv-fd-item='" + NEAR.id + "']"), "the paper you have on the same matter");
        // Kept: the next time it is there almost at once.
        fill(lib(L1));
        fill(web());
        assert.isOk(await wvT.waitFor(() => q(".wv-fd-score"), 120, 5), "drawn before a new score would even be asked for");
    });

    it("the score waits for the selection to rest: a run through the list asks for none", async function () {
        const proto = Object.getPrototypeOf(wv), asked = [];
        let at = 0, still = 0;   // when the last paper was shown, and the longest any was before the next one, in ms
        wv._wvFdWorkRec = function (key, d) { asked.push({ key, rest: Date.now() - at }); return proto._wvFdWorkRec.call(this, key, d); };
        try {
            for (let i = 0; i < 8; i++) {
                at = Date.now();
                fill(web({ id: "W88100667" + (10 + i) }));
                await wvT.sleep(20);   // fixed-wait: keys held down.
                still = Math.max(still, Date.now() - at);
            }
            // A stalled machine leaves a paper at rest for real (0.5 s, 2026-12-24): its score may be asked for then.
            if (still < 140) assert.deepEqual(asked, [], "none while it runs");
            assert.isOk(await wvT.waitFor(() => (asked.some((a) => a.key.includes("W8810066717")) ? true : null), 5000, 20), "the last one's");
            assert.deepEqual(asked.filter((a) => a.rest < 140), [], "none before the selection rests");
            if (still < 140) assert.lengthOf(asked, 1, "the last one only");
        }
        finally { delete wv._wvFdWorkRec; }
    });

    it("the feeds off: no Why relevant, no picture; the rest stays", async function () {
        await wvT.withPref("weavero.enableFeeds", false, async () => {
            fill(web());
            assert.deepEqual(secs(), ["info", "abstract"]);
        });
    });

    it("the picture of a feed item with the paper's DOI, above the abstract; no other paper has the section", async function () {
        feed = new Zotero.Feed();
        Object.assign(feed, { name: "WV-TEST form feed", description: "", url: "https://wv-form.invalid/" + Zotero.Utilities.randomString() + ".xml", refreshInterval: 1440, cleanupReadAfter: 60, cleanupUnreadAfter: 90 });
        await feed.saveTx();
        const it1 = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        it1.libraryID = feed.libraryID;
        it1.guid = "wv-form-" + Zotero.Utilities.randomString();
        it1.setField("title", "WV-TEST gas sheets below drops");
        it1.setField("DOI", "https://doi.org/10.5555/WV-FORM-WEB");
        it1.setField("abstractNote", "<p>Text.</p><img src=\"https://wv-form.invalid/ga.png\" alt=\"Graphical abstract\">");
        await it1.saveTx();
        wvT.method("_wvGaSecBuild");
        const built = [];
        wv._wvGaSecBuild = async (_b, _d, item) => { built.push(item.id); };
        try {
            fill(web());
            assert.isOk(await wvT.waitFor(() => (built.length ? true : null), 5000, 20), "built");
            assert.deepEqual(built, [it1.id], "by the feeds' own section");
            assert.deepEqual(secs(), ["info", "ga", "abstract", "why"]);
            fill(web({ doi: "10.5555/wv-form-other" }));
            await wvT.sleep(400);   // fixed-wait: nothing comes, the selection at rest.
            assert.deepEqual(secs(), ["info", "abstract", "why"]);
            // A run through the list looks for none; then the feeds are read once, until one of their items changes.
            const proto = Object.getPrototypeOf(wv), looked = [], read = [];
            wv._wvFdByDoi = function (d) { looked.push(d); return proto._wvFdByDoi.call(this, d); };
            wv._wvFdDois = function () { read.push(1); return proto._wvFdDois.call(this); };
            try {
                for (let i = 0; i < 8; i++) { fill(web({ doi: "10.5555/wv-form-run" + i })); await wvT.sleep(20); }   // fixed-wait: keys held down.
                assert.deepEqual(looked, [], "none while it runs");
                assert.isOk(await wvT.waitFor(() => (looked.length ? true : null), 5000, 20));
                await wvT.sleep(200);   // fixed-wait: another would come.
                assert.deepEqual(looked, ["10.5555/wv-form-run7"], "the last one only");
                assert.deepEqual(read, [], "the feeds not read again");
                it1.setField("DOI", "doi:10.5555/wv-form-moved");
                await it1.saveTx();
                assert.strictEqual(await wv._wvFdByDoi("10.5555/WV-form-moved"), it1.id, "a changed one is found");
                assert.strictEqual(await wv._wvFdByDoi("10.5555/wv-form-web"), 0, "by its new DOI alone");
                assert.lengthOf(read, 1);
                await it1.eraseTx();
                assert.strictEqual(await wv._wvFdByDoi("10.5555/wv-form-moved"), 0, "one that is gone");
            }
            finally { delete wv._wvFdByDoi; delete wv._wvFdDois; }
        }
        finally { delete wv._wvGaSecBuild; }
    });

    it("no button's word is cut, from 250 px up: short words or an icon take their place, the long form in the tooltip and for a screen reader", function () {
        const pane = ip(), keep = pane.style.cssText;
        try {
            for (const w of [600, 420, 357, 296, 280, 279, 250]) {
                pane.style.width = w + "px";
                for (const [d, act, long, short] of /** @type {Array<[any, string, RegExp, string]>} */ ([[web(), "add", /Add to .*My Library/, "Add"], [lib(L1), "library", /Show in My Library/, "Show"], [lib(L2, "nopdf"), "library", /Show in My Library/, "Show"]])) {
                    fill(d);
                    for (const t of ip().querySelectorAll(".wv-pp-ip-btxt")) assert.isAtMost(t.scrollWidth, t.clientWidth, w + " px, cut: " + txt(t));
                    const b = btn(act), said = txt(b);
                    assert.isTrue(long.test(said) || said === short, w + " px: " + said);
                    assert.match(plain(b.getAttribute("title")), long);
                    assert.match(plain(b.getAttribute("aria-label")), long);
                }
                if (w === 296) {
                    fill(lib(L1));
                    assert.strictEqual(txt(btn("open")), Zotero.getString("locate.pdf.label"), "Open PDF whole at 296 px");
                }
            }
        }
        finally { pane.style.cssText = keep; }
    });

    it("the head gets higher or lower: the sections stay where they are, scrolled or gone to", async function () {
        const pane = ip(), keep = pane.style.cssText;
        try {
            for (const [k, v] of [["height", "360px"], ["min-height", "360px"], ["max-height", "none"]]) pane.style.setProperty(k, v, "important");
            for (const how of ["scrolled", "gone to"]) {
                pane.style.width = "600px";
                fill(web({ title: "WV-TEST " + "a long title ".repeat(9) }));
                await wvT.sleep(60);   // fixed-wait: the pane's observer.
                const body = q(".wv-pp-ip-body"), off = () => sec("why").getBoundingClientRect().top - body.getBoundingClientRect().top;
                if (how === "scrolled") body.scrollTop = 30; else q("[data-wv-ip-nav='why']").click();
                const high = q(".wv-pp-ip-head").getBoundingClientRect().height;
                const t = q(".wv-pp-ip-title"), text = t.textContent;
                for (const w of ["WV-TEST", text]) {
                    t.textContent = w;
                    await wvT.sleep(80);   // fixed-wait: the pane's observer.
                    if (w !== text) assert.isBelow(q(".wv-pp-ip-head").getBoundingClientRect().height, high - 10, "fixture: a lower head");
                    if (how === "scrolled") assert.closeTo(body.scrollTop, 30, 1, how);
                    else assert.closeTo(off(), 0, 1, how + ", " + w.length);
                }
            }
        }
        finally { pane.style.cssText = keep; }
    });

    it("wide and low, as under the list: the head beside the sections, whose text is read", function () {
        const pane = ip(), keep = pane.style.cssText;
        try {
            Object.assign(pane.style, { width: "700px", height: "160px", minHeight: "0", maxHeight: "none" });
            fill(web());
            const head = q(".wv-pp-ip-head").getBoundingClientRect(), body = q(".wv-pp-ip-body").getBoundingClientRect();
            assert.isAtLeast(body.left, head.right - 1);
            assert.isAbove(body.height, 100);
            assert.isAtMost(words().scrollWidth, words().clientWidth + 1);
            Object.assign(pane.style, { height: "500px" });
            fill(web());
            assert.isAtLeast(q(".wv-pp-ip-body").getBoundingClientRect().top, q(".wv-pp-ip-head").getBoundingClientRect().bottom - 1, "over them again");
        }
        finally { pane.style.cssText = keep; }
    });

    it("from 250 to 600 px, and at twice the text size: nothing sideways, the icons always there", async function () {
        const pane = ip(), keep = pane.style.cssText;
        try {
            for (const size of ["", "26px"]) for (const w of [250, 279, 296, 420, 600]) {
                pane.style.cssText = keep;
                pane.style.width = w + "px";
                pane.style.fontSize = size;
                for (const d of [web(), lib(L1)]) {
                    fill(d);
                    q("[data-wv-ip-nav='info']").click();
                    const body = q(".wv-pp-ip-body"), at = w + " px " + size;
                    const edge = body.getBoundingClientRect().left + body.clientWidth + 1;
                    const wide = body.scrollWidth > body.clientWidth ? Array.from(body.querySelectorAll("*")).filter((x) => x.getBoundingClientRect().right > edge).map((x) => x.localName + "." + x.className + " " + Math.round(x.getBoundingClientRect().width)).slice(0, 6).join(", ") : "";
                    assert.isAtMost(body.scrollWidth, body.clientWidth, "the sections, " + at + ": " + wide);
                    assert.isAtMost(pane.scrollWidth, pane.clientWidth, "the pane, " + at);
                    for (const b of q(".wv-pp-ip-acts").children) assert.isAtMost(b.getBoundingClientRect().right, q(".wv-pp-ip-head").getBoundingClientRect().right, "a button, " + at);
                    assert.closeTo(q(".wv-pp-ip-nav").getBoundingClientRect().right, pane.getBoundingClientRect().right, 1, "the icons, " + at);
                }
            }
        }
        finally { pane.style.cssText = keep; }
    });

    it("the pane emptied or drawn again: what the feeds keep of its sections goes", function () {
        const had = [];
        wvT.method("_wvFdSecDestroy");
        const proto = Object.getPrototypeOf(wv);
        wv._wvFdSecDestroy = function (h) { had.push(h.body); return proto._wvFdSecDestroy.call(this, h); };
        try {
            fill(web());
            const why = sec("why").querySelector(".wv-pp-ip-sec");
            had.length = 0;
            fill(null);
            assert.deepEqual(had, [why]);
            assert.strictEqual(ip().getAttribute("data-wv-pp-ip"), "none");
        }
        finally { delete wv._wvFdSecDestroy; }
    });

    // j5 finding 2 (2026-12-23): "Not found in your libraries" and Add, one click from a second copy.
    it("a paper whose copy is in a library Zotero has not loaded: never said missing nor offered to be added; drawn whole once it is loaded", async function () {
        const data = () => { const d = lib(L1, "lib"); d.r.url = "https://doi.org/10.5555/wv-form-1"; return d; };
        const opened = [], urls = [], view = win.ZoteroPane.viewItems;
        const dbl = (r) => wv._wvPeopleWorkOpen(win, r, new win.MouseEvent("dblclick", { bubbles: true }), null);
        const latest = (ids) => {
            const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div"), w = data().r.w;
            ip().appendChild(list);
            wv._wvPeoplePaneLatestRow(win, list, { ids, r: data().r, workId: w.id, item: null, w });
            const add = !!list.querySelector(".wv-pp-wkadd");
            list.remove();
            return add;
        };
        win.ZoteroPane.viewItems = async (items) => { opened.push(items.map((x) => x.id)); };
        wv._launchURL = (u) => { urls.push(u); };
        let st = unloaded([L1.id, pdf.id]);
        try {
            fill(data());
            assert.isNull(btn("add"));
            assert.isOk(btn("web"), "its page can be opened");
            assert.isNull(q("[data-wv-pp-ip='notinlib']"));
            assert.strictEqual(txt(q("[data-wv-pp-ip='notloaded']")), "In your libraries; Zotero has not loaded that library yet");
            assert.isFalse(latest([L1.id]), "no Add in Latest publications either");
            assert.isTrue(latest([]), "it is there for a paper you lack");
            dbl(data().r);
            assert.deepEqual(opened, []);
            st.go();
            assert.isOk(await wvT.waitFor(() => btn("open"), 5000, 20), "Open PDF, by itself");
            assert.isOk(btn("library"));
            assert.isNull(q("[data-wv-pp-ip='notloaded']"));
            assert.isOk(await wvT.waitFor(() => (opened.length ? true : null), 3000, 20), "the double-click, once it is loaded");
            assert.deepEqual([opened, urls], [[[L1.id]], []]);
        }
        finally { st.undo(); }
        st = unloaded([L1.id, pdf.id]);
        try {
            st.fail();
            fill(data());
            dbl(data().r);
            assert.isOk(await wvT.waitFor(() => (urls.length ? true : null), 3000, 20), "it cannot be loaded: its page");
            assert.deepEqual(urls, ["https://doi.org/10.5555/wv-form-1"]);
            fill(data());
            assert.isNull(btn("add"), "still never offered");
            assert.strictEqual(st.loads, 1);
        }
        finally { st.undo(); win.ZoteroPane.viewItems = view; delete wv._launchURL; }
    });

    // Review of 26 Dec 2026: one copy in a library not loaded took the other copies' card and library badge with it.
    it("a paper with a second copy in a library not loaded yet: the card of the copy that is loaded, and the mark's library badge", async function () {
        let gid;
        do { gid = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(gid));
        assert.isBelow(gid, 1000000, "a made-up id, in the throwaway range");
        const group = /** @type {any} */ (new Zotero.Group()), theirs = [], libLoad = wv._wvRefsLibLoad, ownLoad = Object.prototype.hasOwnProperty.call(wv, "_wvRefsLibLoad");
        Object.assign(group, { id: gid, name: "WV-TEST second copies", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await group.saveTx();
        let st = null;
        try {
            for (const title of ["WV-TEST a copy in a group", "WV-TEST another copy in a group"]) {
                const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
                it.libraryID = group.libraryID;
                it.setField("title", title);
                await it.saveTx();
                theirs.push(it);
            }
            const [near, far] = theirs, asked = [];
            const mark = () => {
                const list = doc.createElementNS("http://www.w3.org/1999/xhtml", "div"), d = lib(L1, "pdf");
                ip().appendChild(list);
                wv._wvPeoplePaneLatestRow(win, list, { ids: [near.id, far.id], r: d.r, workId: d.r.w.id, item: null, w: d.r.w });
                const mk = list.querySelector(".wv-pp-wmark"), out = [mk.innerHTML, plain(mk.getAttribute("title"))];
                list.remove();
                return out;
            };
            const card = () => {
                wv._wvPeopleWorkCardHide(win, true);
                wv._wvPeopleWorkCardShow(win, ip(), [L1.id, far.id]);
                const box = doc.querySelector("[data-wv-pp-whcard]"), out = box ? txt(box) : "no card";
                wv._wvPeopleWorkCardHide(win, true);
                return out;
            };
            const whole = mark();
            assert.include(whole[1], "WV-TEST second copies", "fixture: the badge's words name the group");
            assert.include(card(), "WV-TEST a paper with a file", "fixture: the card, both loaded");
            wv._wvRefsLibLoad = async (id) => { asked.push(id); };
            st = unloaded([far.id]);
            const now = mark();
            asked.length = 0;
            const drawn = card();
            assert.deepEqual([now[0] === whole[0], now[1], drawn.includes("WV-TEST a paper with a file")], [true, whole[1], true], "the same mark, its words, the card of the loaded copy");
            assert.deepEqual([...new Set(asked)], [far.id], "the card asks for the other copy's library");
        }
        finally {
            if (st) st.undo();
            if (ownLoad) wv._wvRefsLibLoad = libLoad; else delete wv._wvRefsLibLoad;
            wv._wvPeopleWorkCardHide(win, true);
            await wvT.erase(...theirs);
            await group.eraseTx();
        }
    });

    // The master, 27 Dec 2026: "The card must say something sensible, not stand empty."
    it("a paper whose only copy is in a library not loaded yet: its card comes once the library is loaded, and not when the pointer has gone", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsLibLoad"), libLoad = wv._wvRefsLibLoad;
        const box = () => doc.querySelector("[data-wv-pp-whcard]");
        const round = async (gone) => {
            let done;
            const load = new Promise((res) => { done = res; });
            wv._wvRefsLibLoad = () => load;
            const st = unloaded([L1.id]);
            try {
                wv._wvPeopleWorkCardShow(win, ip(), [L1.id]);
                assert.isFalse(!!box(), "no empty card while the library loads");
                if (gone) wv._wvPeopleWorkCardHide(win, false);
                st.go(); done(undefined);
                await wvT.waitFor(() => !!box(), gone ? 300 : 3000);
                return box() ? txt(box()) : "no card";
            }
            finally { st.undo(); wv._wvPeopleWorkCardHide(win, true); }
        };
        try {
            assert.include(await round(false), "WV-TEST a paper with a file", "the pointer still there: the card");
            assert.strictEqual(await round(true), "no card", "the pointer gone meanwhile");
        }
        finally { if (own) wv._wvRefsLibLoad = libLoad; else delete wv._wvRefsLibLoad; }
    });

    // j5 finding 3 (2026-12-23): two lists of the same length by chance.
    it("an author is a researcher of yours by their place in OpenAlex's list only when the name there fits", async function () {
        const it = await wvT.createItem("bookSection", { title: "WV-TEST a chapter with an editor" }), had = mate.lines.slice();
        it.setCreators([["author", "Paula", "Forme"], ["author", "Chidi", "Oduya"], ["editor", "Ada", "Wveditor"]].map(([creatorType, firstName, lastName]) => ({ creatorType, firstName, lastName })));
        await it.saveTx();
        made.push(it);
        mate.lines.push({ fact: "openalex", value: "A5000000777", source: "me", status: "chosen", date: "2026-12-01" });
        const of = (authors) => { const d = lib(it); Object.assign(d.r.w, { authors, nAuthors: authors.length, aids: "5000000701 5000000702 5000000777" }); return wv._wvPpIfAuthors(ip(), d.r, it).map((a) => (a.rec ? a.rec.id : "")); };
        try {
            assert.deepEqual(of(["Paula Forme", "Chidi Oduya", "Ingrid T. Sandvik"]), [rec.id, "", ""], "the editor is not the third author");
            // One person whose name the two write differently.
            it.setCreators([["Paula", "Forme"], ["Chidi", "Oduya"], ["I.", "Sandvik Wvholm"]].map(([firstName, lastName]) => ({ creatorType: "author", firstName, lastName })));
            assert.deepEqual(of(["Paula Forme", "Chidi Oduya", "Ingrid T. Sandvik"]), [rec.id, "", mate.id], "a word of the last name in common");
        }
        finally { mate.lines.splice(0, mate.lines.length, ...had); }
    });

    // MJT 2026-12-23: "The info should be above the abstract, same as in the feeds". The feeds' own pane says the order. Last:
    // it leaves the Researchers tab.
    it("its sections and their icons in the order of a feed item's own pane", async function () {
        if (!feed) { feed = new Zotero.Feed(); Object.assign(feed, { name: "WV-TEST form feed", description: "", url: "https://wv-form.invalid/order.xml", refreshInterval: 1440, cleanupReadAfter: 60, cleanupUnreadAfter: 90 }); await feed.saveTx(); }
        const it2 = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        it2.libraryID = feed.libraryID;
        it2.guid = "wv-form-" + Zotero.Utilities.randomString();
        it2.setField("title", "WV-TEST a feed item with a picture");
        it2.setField("DOI", "10.5555/wv-form-order");
        it2.setField("abstractNote", "<p>Text.</p><img src=\"https://wv-form.invalid/ga2.png\" alt=\"Graphical abstract\">");
        await it2.saveTx();
        wv._wvGaSecBuild = async () => {};
        try {
            const show = () => fill(web({ doi: "10.5555/wv-form-order" }));
            show();
            // The case before added a paper to the library: the page is drawn again some 2 s later, and with no row selected in
            // its list the pane is emptied. On a slow disk (2026-12-24) that came during this wait: shown again then.
            assert.isOk(await wvT.waitFor(() => { if (ip().getAttribute("data-wv-pp-ip") === "none") show(); return sec("ga") ? true : null; }, 5000, 20), "the picture's section");
            // Each head's icon is the feeds' own section's, in Weavero's two colours (headamber141).
            for (const [k, pane] of [["ga", "weavero-graphical-abstract"], ["why", "weavero-feeds"]]) {
                const h = /** @type {any} */ (Zotero.ItemPaneManager).customSectionData.options.find((s) => String(s.paneID).includes(pane)).header;
                for (const [prop, uri, amber] of [["--wv-ip-icon", h.icon, "#b07400"], ["--wv-ip-icon-dark", h.darkIcon, "#fbbf24"]]) {
                    assert.strictEqual(sec(k).style.getPropertyValue(prop).trim(), 'url("' + uri + '")', k + " " + prop);
                    assert.include(decodeURIComponent(uri).toLowerCase(), amber, k + " " + prop);
                }
            }
            const ours = secs(), icons = Array.from(ip().querySelectorAll(".wv-pp-ip-navb[data-wv-ip-nav]")).map((b) => b.getAttribute("data-wv-ip-nav"));
            const keyOf = (pane) => (pane === "info" || pane === "abstract" ? pane : /weavero-graphical-abstract$/.test(pane) ? "ga" : /weavero-feeds/.test(pane) ? "why" : "");
            const ZT = win.Zotero_Tabs, cv = win.ZoteroPane.collectionsView, id = "L" + feed.libraryID;
            ZT.select("zotero-pane");
            for (let k = 0; k < 150 && !(cv.selectedTreeRow && cv.selectedTreeRow.id === id); k++) { await cv.selectByID(id); await wvT.sleep(100); }   // fixed-wait: a row a refresh is still adding, bounded at 15 s
            assert.strictEqual(cv.selectedTreeRow && cv.selectedTreeRow.id, id, "the feed's row");
            await win.ZoteroPane.itemsView.waitForLoad();
            await win.ZoteroPane.itemsView.selectItem(it2.id);
            const theirs = () => {
                const d = win.document.querySelector("#zotero-item-pane item-details");
                // By their order in the pane: "Why relevant", the last, is locked at its bottom (pane-lock.ts) and overlaps the others.
                return d ? d.getPanes().filter((e) => e.getClientRects().length && e.getBoundingClientRect().height > 0).map((e) => keyOf(e.dataset.pane)).filter(Boolean) : [];
            };
            const got = await wvT.waitFor(() => { const t = theirs(); return t.length === 4 ? t : null; }, 10000, 50);
            assert.isOk(got, "the feeds' pane: " + theirs().join(", "));
            assert.deepEqual(ours, got);
            assert.deepEqual(icons, got, "the icons");
        }
        finally { delete wv._wvGaSecBuild; await it2.eraseTx(); }
    });
});
