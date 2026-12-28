/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The grants a researcher's papers name and that are probably theirs (nsfc140; the master 2026-12-22 22:57: 'one group, "Probably
// theirs" ... every other row stays under "Named in their papers" ... Each row there gets the same Keep, shown on hover or keyboard
// focus ... Reject keeps the row out of "Probably theirs" for good, across updates'). The rule and the requests:
// test/unit/people-holder.unit.ts. Recorded shapes, invented people and grants; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/holder/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: the grants that are probably theirs", function () {
    this.timeout(120000);
    let wv, win, rec, calls = [], launched = [], down = false, winSize = null;
    const undo = [];
    const DARK = "ui.systemUsesDarkTheme", FOLDED = "weavero.people.cards.folded", OA = "A5000000001";
    const plain = (s) => String(s || "").replace(/[⁨⁩]/g, "").replace(/\s+/g, " ").trim();
    const main = () => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(".wv-pp-main[data-wv-pp-record='" + rec.id + "']") : null; };
    const card = () => (main() ? main().querySelector(".wv-pp-bpane > .wv-pp-grantpane") : null);
    // The table's lines: a group with its number, or a grant.
    const lines = () => { const p = wv._wvPpGtProbe(win); return p ? p.lines : []; };
    const rows = (key) => (card() ? Array.from(card().querySelectorAll(".row[data-wv-pp-grant='" + key + "']")) : []);
    const cell = (e, col) => plain((e.querySelector("[data-wv-pp-col='" + col + "']") || {}).textContent);
    // A grant without a title goes by its number.
    const nameOf = (e) => { const t = cell(e, "title"); return t === "No title" ? cell(e, "no") : t; };
    const dbl = (e) => e.querySelector(".cell.title .cell-text").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, view: win, detail: 2 }));
    const titles = (key) => rows(key).map(nameOf);
    const tip = (e) => { const c = e.querySelector(".cell.title"); c.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true, view: win })); return plain(c.getAttribute("title")); };
    const right = (key) => rows(key).map((e) => cell(e, "conn"));
    const button = (key, title, act) => rows(key).find((e) => nameOf(e) === title).querySelector("[data-wv-pp-do='" + act + "']");
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, typeof what === "function" ? what() : what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const seen = (e) => win.getComputedStyle(e).visibility === "visible";

    // G1: they sign its 6 papers. G2: OpenAlex names them as its holder. G3: they sign 5 of its 6 papers, and so does another.
    // G4: somebody else's. G5: too many papers to say.
    const NAMED = [{ id: 1, no: "WRC-2019-0417", name: "", n: 6 }, { id: 2, no: "GRAVEL-88", name: "Dunes on small moons", n: 2 }, { id: 3, no: "SILT-7", name: "", n: 5 }, { id: 4, no: "RIVER-2020-11", name: "", n: 2 }, { id: 5, no: "BIG-1", name: "National laboratory of invented liquids", n: 1 }];
    const award = ({ id, no, name }) => ({ id: "https://openalex.org/G" + id, display_name: name || null, funder_award_id: no, funder_id: "https://openalex.org/F1", funder_display_name: id === 1 ? "Wold Research Council" : "Foundation for Gravel" });
    const au = (id, name, pos) => ({ author: { id: "https://openalex.org/" + id, display_name: name, orcid: null }, raw_author_name: name, author_position: pos, is_corresponding: false });
    const work = (n, awards, authorships) => ({ id: "https://openalex.org/W" + n, doi: "https://doi.org/10.5555/gh." + n, display_name: "WV-TEST holder work " + n, publication_year: 2010 + n, type: "article", authorships, primary_location: null, biblio: {}, cited_by_count: 0, abstract_inverted_index: null, awards });
    const ME = () => au(OA, "Ute Ondarra", "last");
    const own = () => [1, 2, 3, 4, 5, 6].map((n) => work(n, NAMED.filter((g) => n <= g.n).map(award), [ME()]));
    const theirs = () => [1, 2, 3, 4, 5, 6].map((n) => work(n, [award(NAMED[0])], [au("A60" + n, "Student Number" + "abcdef"[n - 1], "first"), ME()]))
        .concat([11, 12, 13, 14, 15, 16].map((n) => work(n, [award(NAMED[2])], n < 16 ? [au("A777", "Otto Quarrel", "first"), ME()] : [au("A777", "Otto Quarrel", "last")])));
    const fact = (id, size, last, first) => ({ id: "https://openalex.org/G" + id, funded_outputs_count: size, start_year: 2016, end_year: 2019, lead_investigator: last ? { family_name: last, given_name: first, orcid: null } : null });
    const answer = async (url) => {
        calls.push(url);
        if (url.startsWith("https://api.openalex.org/awards?filter=id:")) return down ? null : { results: [{ ...fact(1, 6), landing_page_url: "https://grants.example.org/0417" }, fact(2, 40, "Ondarra", "Ute"), fact(3, 6), fact(4, 9, "Quarrel", "Otto"), fact(5, 900)] };
        if (url.startsWith("https://api.openalex.org/awards?")) return { results: [] };
        if (url.startsWith("https://api.openalex.org/works?filter=awards.id:")) return { meta: { count: 12 }, results: theirs() };
        if (url.startsWith("https://api.openalex.org/works?")) return { meta: { count: 6 }, results: own() };
        if (url.startsWith("https://api.openalex.org/")) return { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra" };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: [] } };
        // Nothing there, as each of the two says it: an answer of another form is a failure (lib/people-answers.ts).
        if (url.startsWith("https://pub.orcid.org/")) return { person: {}, "activities-summary": {} };
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    /** The page's Grants tab shown, its last group (the papers' ones) opened. */
    const toTab = async () => {
        wv._wvPeoplePtabSet(win, "grants");
        await until(() => card() && card().hasAttribute("data-wv-pp-gtdrawn"), "the Grants tab");
        wv._wvPpGtView(win, rec.id).open.papers = true;
        wv._wvPpGtAgain(win);
    };
    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "holder");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            const r = main().getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        launched.length = undo.length = 0; calls = []; NAMED[2].no = "SILT-7";   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleGrantSay", "_wvPeoplePtabSet", "_wvPpGtProbe", "_wvPeopleGrantsSaid", "_wvPeopleRefresh", "_wvPeopleGet", "_wvPeopleTabOpen", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        Zotero.Prefs.clear(FOLDED);
        winSize = { w: win.outerWidth, h: win.outerHeight };
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_launchURL", (url) => { launched.push(url); });
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.check = false;
        rec.lines = [{ fact: "openalex", value: OA, source: "me", status: "chosen", date: "2026-12-01" }];
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(main, "their page");
        await toTab();
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); Zotero.Prefs.clear(FOLDED); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { if (winSize) win.resizeTo(winSize.w, winSize.h); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("building the list asks nothing about them: all are the papers'", async function () {
        await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
        await until(() => card() && rows("papers").length === 5, "the papers' grants");
        assert.deepEqual(rows("probable"), []);
        assert.deepEqual(calls.filter((u) => /filter=(id|awards\.id):/.test(u)), []);
    });

    it("a look-up: two requests; the ones probably theirs apart, each with its reason, the one OpenAlex names them the holder of among theirs; nothing is a fact of the record", async function () {
        calls = [];
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        assert.lengthOf(calls.filter((u) => /filter=(id|awards\.id):/.test(u)), 2);
        await until(() => card() && rows("probable").length, "the group");
        assert.deepEqual([titles("sure"), right("sure")], [["Dunes on small moons"], ["named as its holder"]]);
        assert.deepEqual([titles("probable"), right("probable")], [["WRC-2019-0417"], ["signs 6 of its 6 papers"]]);
        assert.deepEqual(titles("papers"), ["SILT-7", "RIVER-2020-11", "National laboratory of invented liquids"]);
        assert.deepEqual(right("papers"), ["signs 5 of its 6 papers", "in 2 papers", "in 1 paper"]);
        assert.deepEqual(rec.lines.filter((l) => l.fact === "grant"), [], "never counted before a click");
        const said = tip(rows("probable")[0]);
        for (const x of ["Wold Research Council", "2016–2019", "signs 6 of its 6 papers", "the next author signs 1", "OpenAlex"]) assert.include(said, x);
        for (const e of [rows("probable")[0], rows("sure")[0]]) dbl(e);
        assert.deepEqual(launched, ["https://grants.example.org/0417", "https://openalex.org/G2"], "the grant's own page, else OpenAlex's");
        await shot("wide");
    });

    it("Keep and Reject stand on the probable rows; the papers' rows show Keep once selected, and nothing moves", async function () {
        for (const act of ["keep", "reject"]) assert.isTrue(seen(rows("probable")[0].querySelector("[data-wv-pp-do='" + act + "']")), act);
        const row = () => rows("papers")[0], keep = () => row().querySelector("[data-wv-pp-do='keep']"), at = () => { const b = row().querySelector("[data-wv-pp-col='conn']").getBoundingClientRect(); return [b.left, b.width, row().getBoundingClientRect().height]; };
        assert.isNull(row().querySelector("[data-wv-pp-do='reject']"));
        assert.isFalse(seen(keep()));
        const was = at();
        for (const type of ["mousedown", "mouseup"]) row().querySelector("[data-wv-pp-col='by']").dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, view: win }));
        await until(() => row().classList.contains("selected") && seen(keep()), "Keep shown");
        assert.deepEqual(at(), was);
        await shot("keep-shown");
    });

    it("Keep: theirs, with its years; Reject: back among the papers', and an update never brings it back", async function () {
        button("probable", "WRC-2019-0417", "keep").click();
        await until(() => rows("sure").length === 2, "kept");
        const e = rows("sure")[titles("sure").indexOf("WRC-2019-0417")];
        assert.deepEqual([cell(e, "conn"), cell(e, "years")], ["kept by you", "2016–2019"]);
        button("sure", "Dunes on small moons", "reject").click();
        await until(() => rows("sure").length === 1 && titles("papers").includes("Dunes on small moons"), "rejected");
        await shot("decided");
        await wv._wvPeopleRefresh(rec.id);
        await until(() => rows("sure").length === 1, "drawn again");
        assert.deepEqual(rows("probable"), []);
        assert.deepEqual(rec.lines.filter((l) => l.fact === "grant").map((l) => [l.value, l.status]), [["WRC-2019-0417", "chosen"], ["Dunes on small moons", "rejected"]]);
    });

    it("Keep on a row of the papers', and on the one rejected: theirs; no answer later: what was told stays", async function () {
        button("papers", "Dunes on small moons", "keep").click();
        await until(() => rows("sure").length === 2, "taken back");
        button("papers", "RIVER-2020-11", "keep").click();
        await until(() => rows("sure").length === 3, "kept");
        assert.deepEqual(titles("papers"), ["SILT-7", "National laboratory of invented liquids"]);
        down = true;
        await wv._wvPeopleRefresh(rec.id);
        await until(() => card() && rows("papers").length === 2, "drawn again");
        assert.strictEqual(right("papers")[0], "signs 5 of its 6 papers");
    });

    it("the acknowledgements of their papers in the library: said to be theirs, it is among the probable ones; a co-author's never", async function () {
        // The text Zotero keeps of a PDF; no file is indexed for it.
        const it0 = new Zotero.Item("journalArticle");
        it0.libraryID = Zotero.Libraries.userLibraryID;
        it0.setField("title", "WV-TEST holder paper");
        it0.setCreators([{ firstName: "Ute", lastName: "Ondarra", creatorType: "author" }, { firstName: "Otto", lastName: "Quarrel", creatorType: "author" }]);
        await it0.saveTx();
        try {
            const att = new Zotero.Item("attachment");
            att.libraryID = it0.libraryID;
            att.parentID = it0.id;
            att.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
            att.attachmentContentType = "application/pdf";
            att.attachmentPath = "storage:holder.pdf";
            await att.saveTx();
            const dir = await Zotero.Attachments.createDirectoryForItem(att);
            await IOUtils.writeUTF8(PathUtils.join(dir, ".zotero-ft-cache"), "Drops\n\nAcknowledgements. U.O. acknowledges the Foundation for Gravel (Grant No. SILT-7001). O.Q. was supported by WRC-2019-0417.");
            await wv._wvPeopleLibIndexBuild();
            down = false;
            NAMED[2].no = "SILT-7001";
            rec.lines = rec.lines.filter((l) => l.fact !== "grant");
            await wv._wvPeopleRefresh(rec.id);
            await until(() => card() && titles("probable").includes("SILT-7001"), "said by the paper");
            assert.deepEqual([titles("sure"), titles("probable")], [["Dunes on small moons"], ["SILT-7001"]], "WRC-2019-0417, which they sign, is a co-author's");
            assert.strictEqual(right("probable")[titles("probable").indexOf("SILT-7001")], "acknowledged as theirs");
            const row = rows("papers")[titles("papers").indexOf("WRC-2019-0417")];
            assert.include(tip(row), "a co-author’s, according to a paper’s acknowledgements");
            await shot("acknowledged");
        }
        finally { await it0.eraseTx(); }
    });

    it("OpenAlex's own word on the holder wins over a paper's, and stays when a later look-up gets no answer about the grants (grantrev141)", async function () {
        const it0 = new Zotero.Item("journalArticle");
        it0.libraryID = Zotero.Libraries.userLibraryID;
        it0.setField("title", "WV-TEST holder paper 3");
        it0.setCreators([{ firstName: "Ute", lastName: "Ondarra", creatorType: "author" }, { firstName: "Otto", lastName: "Quarrel", creatorType: "author" }]);
        await it0.saveTx();
        const no = NAMED[1].no;
        try {
            const att = new Zotero.Item("attachment");
            att.libraryID = it0.libraryID;
            att.parentID = it0.id;
            att.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
            att.attachmentContentType = "application/pdf";
            att.attachmentPath = "storage:holder.pdf";
            await att.saveTx();
            await IOUtils.writeUTF8(PathUtils.join(await Zotero.Attachments.createDirectoryForItem(att), ".zotero-ft-cache"), "Drops\n\nAcknowledgements. O.Q. was supported by GRAVEL-88001.");
            await wv._wvPeopleLibIndexBuild();
            NAMED[1].no = "GRAVEL-88001";
            rec.lines = rec.lines.filter((l) => l.fact !== "grant");
            for (const d of [false, true]) {
                down = d;
                await wv._wvPeopleRefresh(rec.id);
                const g = (await wv._wvPeopleCacheRead(rec.id)).grants.find((x) => x.no === "GRAVEL-88001");
                assert.deepEqual([g.theirs, g.said], ["holder", "other"], d ? "no answer about the grants" : "answered");
            }
            await until(() => titles("sure").includes("Dunes on small moons"), "still among theirs");
            assert.strictEqual(right("sure")[titles("sure").indexOf("Dunes on small moons")], "named as its holder");
        }
        finally { down = false; NAMED[1].no = no; await it0.eraseTx(); }
    });

    it("a grant that carries their ORCID iD and no OpenAlex profile: asked for by the iD, suggested; one of another name says so (grantrev141)", async function () {
        const get = wv._wvPeopleGet, was = rec.lines.slice(), iD = "0000-0002-1825-0097", asked = [];
        const lead = (last, first) => ({ family_name: last, given_name: first, orcid: "https://orcid.org/" + iD });
        const own = (id, name, no, li) => ({ id: "https://openalex.org/G" + id, display_name: name, funder: { display_name: "Silt Council" }, funder_award_id: no, start_year: 2021, end_year: 2024, funding_type: "grant", lead_investigator: li });
        wv._wvPeopleGet = (url) => {
            const u = String(url);
            if (!u.startsWith("https://api.openalex.org/awards?filter=lead_investigator.orcid:")) return answer(u);
            asked.push(u);
            return Promise.resolve({ results: [own(81, "Silt on small moons", "SC-1", lead("Ondarra", "U.")), own(82, "Rivers of nowhere", "SC-2", lead("Quarrel", "Otto")), own(83, "Dunes", "SC-3", { orcid: lead().orcid })] });
        };
        try {
            rec.lines = rec.lines.filter((l) => l.fact !== "grant").concat([{ fact: "orcid", value: iD, source: "me", status: "chosen" }]);
            await wv._wvPeopleRefresh(rec.id);
            assert.lengthOf(asked, 1);
            assert.include(asked[0], "filter=lead_investigator.orcid:" + iD + "&");
            assert.deepEqual(rec.lines.filter((l) => l.fact === "grant").map((l) => [l.value, l.source, l.status, l.years, l.grant.no, l.grant.under || ""]),
                [["Silt on small moons", "openalex", "suggested", "2021–2024", "SC-1", ""], ["Rivers of nowhere", "openalex", "suggested", "2021–2024", "SC-2", "Otto Quarrel"], ["Dunes", "openalex", "suggested", "2021–2024", "SC-3", ""]]);
            await until(() => titles("probable").includes("Rivers of nowhere"), () => lines().join(" / "));
            for (const t of ["Silt on small moons", "Dunes"]) assert.strictEqual(right("sure")[titles("sure").indexOf(t)], "leads it", t);
            assert.strictEqual(right("probable")[titles("probable").indexOf("Rivers of nowhere")], "in the name of Otto Quarrel");
            await shot("orcid");
            asked.length = 0;
            await wv._wvPeopleRefresh(rec.id, { stop: { stop: false } });
            assert.deepEqual(asked, [], "never in a Build");
        }
        finally { wv._wvPeopleGet = get; rec.lines = was; }
    });

    it("the profile of their ORCID iD, rejected: the grants by the iD come, not the profile's, nor what it says of them (grantrev141b)", async function () {
        const get = wv._wvPeopleGet, was = rec.lines.slice(), iD = "0000-0002-1825-0097", NOT = "A5000000099", asked = [];
        const aw = (id, name) => ({ id: "https://openalex.org/G" + id, display_name: name, funder: { display_name: "Silt Council" }, funder_award_id: "SC-" + id, start_year: 2021, end_year: 2024, funding_type: "grant", lead_investigator: { family_name: "Ondarra", given_name: "Ute", orcid: "https://orcid.org/" + iD } });
        wv._wvPeopleGet = (url) => {
            const u = String(url);
            if (u.startsWith("https://api.openalex.org/authors/orcid:")) return Promise.resolve({ id: "https://openalex.org/" + NOT, orcid: "https://orcid.org/" + iD, display_name: "Uwe Ondarra-Quarrel", last_known_institutions: [{ id: "https://openalex.org/I9", display_name: "University of Elsewhere", country_code: "NZ" }], affiliations: [] });
            if (!u.startsWith("https://api.openalex.org/")) return answer(u);
            asked.push(u);
            if (u.includes("/awards?filter=lead_investigator.orcid:")) return Promise.resolve({ results: [aw(91, "Silt on small moons")] });
            return Promise.resolve(u.includes("/awards?filter=investigators") ? { results: [aw(92, "Somebody else's rivers")] } : { results: [], meta: { count: 0 } });
        };
        try {
            rec.lines = [{ fact: "orcid", value: iD, source: "me", status: "chosen" }, { fact: "openalex", value: NOT, source: "openalex", status: "rejected" }];
            await wv._wvPeopleRefresh(rec.id);
            const of = (f) => rec.lines.filter((l) => l.fact === f && l.source === "openalex").map((l) => [l.value, l.status]);
            assert.deepEqual(asked.filter((u) => u.includes(NOT)), [], "nothing is asked by the rejected profile");
            assert.deepEqual(of("grant"), [["Silt on small moons", "suggested"]]);
            assert.deepEqual(of("openalex"), [[NOT, "rejected"]], "still rejected, once");
            assert.deepEqual([of("institution"), of("country"), of("name.other")], [[], [], []], "what the rejected profile says is not theirs");
        }
        finally { wv._wvPeopleGet = get; rec.lines = was; }
    });

    it("a paper whose text cannot be read is passed over: the next one still says the grant is a co-author's", async function () {
        const papers = [];
        try {
            // The newest is read first: the second one here, whose text is no UTF-8.
            for (const bytes of [new TextEncoder().encode("Drops\n\nAcknowledgements. O.Q. was supported by WRC-2019-0417."), new Uint8Array([0x44, 0xff, 0xfe, 0xc3, 0x28])]) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = Zotero.Libraries.userLibraryID;
                it.setField("title", "WV-TEST holder paper " + papers.length);
                it.setCreators([{ firstName: "Ute", lastName: "Ondarra", creatorType: "author" }, { firstName: "Otto", lastName: "Quarrel", creatorType: "author" }]);
                await it.saveTx();
                papers.push(it);
                const att = new Zotero.Item("attachment");
                att.libraryID = it.libraryID;
                att.parentID = it.id;
                att.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
                att.attachmentContentType = "application/pdf";
                att.attachmentPath = "storage:holder.pdf";
                await att.saveTx();
                await IOUtils.write(PathUtils.join(await Zotero.Attachments.createDirectoryForItem(att), ".zotero-ft-cache"), bytes);
            }
            await wv._wvPeopleLibIndexBuild();
            const read = async () => { const [g] = await wv._wvPeopleGrantsSaid(rec, [{ id: "G9", name: "", no: "WRC-2019-0417", by: "", n: 6, theirs: "signs" }]); return [g.theirs, g.said]; };
            assert.deepEqual(await read(), ["", "other"]);
            // A group library not opened yet: Zotero has its items without their creators nor their files (grantrev141).
            for (const it of papers) for (const k of ["creators", "childItems"]) it._loaded[k] = false;
            assert.throws(() => papers[0].getCreators(), undefined, undefined, "fixture: not loaded");
            assert.deepEqual(await read(), ["", "other"], "loaded first");
        }
        finally { for (const it of papers) await it.eraseTx(); }
    });

    it("one of their two OpenAlex profiles rejected: the grant only its papers name goes at once; restored, it is back (pplrev141)", async function () {
        const B = "A5000000002", get = wv._wvPeopleGet, was = rec.lines.slice();
        const aw = (id, name) => award({ id, no: "TWO-" + id, name });
        const by = (id) => au(id, "Ute Ondarra", "last");
        wv._wvPeopleGet = (url) => {
            const u = String(url);
            if (u.startsWith("https://api.openalex.org/works?filter=author.id:")) return Promise.resolve({ meta: { count: 3 }, results: [work(21, [aw(21, "Rivers of one")], [by(OA)]), work(22, [aw(22, "Slate of the other")], [by(B)]), work(23, [aw(21, "Rivers of one")], [by(B)])] });
            if (u.startsWith("https://api.openalex.org/works?") || u.startsWith("https://api.openalex.org/awards?")) return Promise.resolve({ meta: { count: 0 }, results: [] });
            if (u.startsWith("https://api.openalex.org/authors/")) return Promise.resolve({ id: "https://openalex.org/" + (u.includes(B) ? B : OA), display_name: "Ute Ondarra" });
            return answer(u);
        };
        try {
            rec.lines = [OA, B].map((value) => ({ fact: "openalex", value, source: "openalex", status: "suggested" }));
            await wv._wvPeopleRefresh(rec.id);
            wv._wvPeopleTabRender(win);
            const has = () => (card() ? titles("papers").filter((t) => /Rivers of one|Slate of the other/.test(t)) : []);
            await until(() => has().length === 2, "both named");
            // Every line of that profile: a look-up may add one of its own beside the first.
            const say = (status) => { for (const x of rec.lines) if (x.fact === "openalex" && x.value === B) x.status = status; };
            say("rejected");
            wv._wvPeopleTabRender(win);
            await until(() => has().length === 1, "the other's is gone");
            assert.deepEqual(has(), ["Rivers of one"]);
            say("suggested");
            wv._wvPeopleTabRender(win);
            await until(() => has().length === 2, "back, with no request");
        }
        finally { wv._wvPeopleGet = get; rec.lines = was; }
    });
});
