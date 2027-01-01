/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The list that a press on "References Not Known" in the legend opens in the Connections window (src/modules/connections-refs.ts, lib/band-refs.ts; MJT
// 2026-12-27): all the papers of the band by why each is there, the button that gets their lists with its cost, Stop and its result, and a DOI
// looked for by title, written to the item only by a press.
//
// All invented. HUB is cited by twelve papers with a list, which also cite the band's: ASKED (OpenAlex alone has its list), OTHER (Crossref
// has it), WAITS (a PDF not read), TITLED (no DOI; Crossref has one by its title), BOOK (no DOI anywhere); and EMPTY, whose PDF was read and gave no
// reference: it keeps its place on the map. The lists are in the index alone, the items are real. No request leaves.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/bandrefs/<state>-<light|dark>-z<major>.png.

describe("Weavero — the Connections window, the list of the papers whose references are not known", function () {
    this.timeout(240000);
    const DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), ATT = 1740000000, was = {}, written = [], calls = [], titles = [], got = [];
    const W = (type, who, year, title, doi) => ({ type, who, year, title, doi: doi ? "10.5555/wv.2027." + doi : "" });
    const WORK = {
        hub: W("journalArticle", "Norwood", 2010, "Drops that rest on a moving wall", "hub1"),
        asked: W("journalArticle", "Aldermoor", 1970, "Falling drops on a curved wall", "asked1"), other: W("journalArticle", "Quennell", 1968, "Thin rims without any gravity", "other1"),
        waits: W("journalArticle", "Tamsin", 2007, "Rough plates under an electric field", "waits1"), titled: W("journalArticle", "Iverley", 1994, "Drops in pairs above a plate", ""),
        book: W("book", "Hollis", 1981, "Rough plates at low pressure", ""), empty: W("journalArticle", "Brissac", 1959, "Late droplets that never merge", "empty1"),
    };
    for (let k = 0; k < 12; k++) WORK["r" + k] = W("journalArticle", "Reader" + "abcdefghijkl"[k], 2011 + k, "Reading case " + "abcdefghijkl"[k] + " of drops and plates", "read" + (k + 1));
    const NAMES = Object.keys(WORK), READERS = NAMES.filter((n) => /^r\d/.test(n)), BAND = ["asked", "other", "waits", "titled", "book"], items = {}, made = [];
    let wv, L, win, lib, rix, ix, ids = 0, hold = null, inJournal = "Journal of Invented Drops";

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 20).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel)), plain = (t) => t.replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
    const still = (what = "at rest") => until(() => { const n = now(); return n && n.map && n.round && n.round.whole && !n.busy && n.map.state.scene; }, what, 60000);
    const press = (el) => { assert.isOk(el, "there to be pressed"); el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, detail: 1 })); };
    const at = (n) => now().round.g.at.get(items[n].id), key = (n) => "i" + items[n].id;
    const groups = () => $$(".wv-conn-why").map((g) => g.dataset.group), head = (g) => plain($(`.wv-conn-why[data-group="${g}"] > div`).firstChild.textContent);
    /** The papers under the head `g`. */
    const under = (g) => { const out = []; for (let el = $(`.wv-conn-why[data-group="${g}"]`).nextElementSibling; el && !el.matches(".wv-conn-why"); el = el.nextElementSibling) if (el.matches(".wv-conn-row")) out.push(NAMES.find((n) => key(n) === el.dataset.key)); return out.sort(); };
    const go = () => $('.wv-conn-refs [data-act="go"]'), say = () => plain($(".wv-conn-refs-say").textContent), end = () => plain($(".wv-conn-refs-end").textContent);
    /** The band's button in the legend: its list, or the whole one again. */
    const edge = () => $('.wv-conn-legend [data-menu="edge"]'), openBand = async () => { if (now().topic !== "grp:apart") press(edge()); await until(() => groups().length, "the band's list"); await still(); };
    const leave = async () => { press(edge()); await until(() => !now().topic, "let go"); await still(); };
    const listLine = (n) => { const w = WORK[n]; return `[1] J. ${w.who}, ${w.title}. J. Test Mech. 12, 34 (${w.year}).` + (w.doi ? " doi:" + w.doi : ""); };

    async function put(n, entries) {
        const att = ATT + NAMES.indexOf(n), rec = { s: "ft:1:" + (++ids), src: "ft", p: items[n].id, l: lib, g: 1, c: entries.map((m, k) => [k, items[m] && items[m].id]).filter((x) => x[1]) };
        L.wvCbPut(ix, att, rec);
        written.push(att);
        await wv._wvCbEntWrite(att, rec, entries.map(listLine), async () => {});
    }
    async function shot(name) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const w = now().win, dir = PathUtils.join(out, "bandrefs");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(0, 0, w.innerWidth, w.innerHeight), 2, "white"), cv = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            cv.width = bmp.width; cv.height = bmp.height;
            cv.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, `${name}-${dark ? "dark" : "light"}-z${String(Services.appinfo.version).split(".")[0]}.png`), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }
    const forget = async () => { wv._wvCbEpoch = (wv._wvCbEpoch || 0) + 1; await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "lists.jsonlz4"), { ignoreAbsent: true }); await wv._wvRefsOnlineForget(); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnForget", "_wvCbEntWrite", "_wvCbFlush", "_wvRefsFlush", "_wvPeopleGet", "_wvRefsOnlineFetch", "_wvRefsWebFetch", "_wvRefsOnlineForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        Zotero.Prefs.set(AUTO, false);
        lib = Zotero.Libraries.userLibraryID;
        await Zotero.DB.executeTransaction(async () => {
            for (const n of NAMES) {
                const w = WORK[n], it = items[n] = new Zotero.Item(w.type);
                it.libraryID = lib;
                it.setField("title", w.title);
                it.setField("date", String(w.year));
                if (w.doi) it.setField("DOI", w.doi);
                it.setCreators([{ creatorType: "author", lastName: w.who, firstName: "J." }]);
                if (n === "titled") for (const [f, v] of Object.entries({ publicationTitle: "Journal of Invented Drops", volume: "12", issue: "3", pages: "345-351" })) it.setField(f, v);
                await it.save({ skipSelect: true });
            }
        });
        made.push(...Object.values(items));
        const path = PathUtils.join(PathUtils.tempDir, "wv-bandrefs.pdf");
        await IOUtils.writeUTF8(path, "%PDF-1.4\n%%EOF\n");
        made.push(await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: items.waits.id }));
        await IOUtils.remove(path);
        await wv._wvRefsIndexEnsure();
        await wv._wvCbFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await forget();
        // The papers a spec before this one erased leave the libraries' index 0.4 s later: they would leave the one put in its
        // place here, and stay in the real one -- a second Norwood 2014, for connections-window (2026-12-27).
        await wv._wvRefsFlush();
        Object.assign(was, { ix: wv._wvCbIx, rix: wv._wvRefsIx });
        for (const m of ["_wvCbFlush", "_wvPeopleGet", "_wvRefsOnlineFetch", "_wvRefsWebFetch"]) was[m] = Object.getOwnPropertyDescriptor(wv, m);
        wv._wvCbFlush = async () => {};
        // OpenAlex: ASKED and EMPTY have a list of two works.
        wv._wvPeopleGet = async (url) => {
            const u = decodeURIComponent(url), id = (k) => "https://openalex.org/W99000" + k;
            calls.push(u);
            if (hold) await hold;
            if (/referenced_works/.test(u)) return { meta: {}, results: ["asked", "empty"].filter((n) => u.includes(WORK[n].doi)).map((n, k) => ({ id: id(k + 5), doi: "https://doi.org/" + WORK[n].doi, referenced_works: [id(1), id(2)] })) };
            if (/ids\.openalex:/.test(u)) return { meta: {}, results: [1, 2].map((k) => ({ id: id(k), doi: "https://doi.org/10.5555/wv.2027.old" + k, display_name: "An invented older work number " + k, publication_year: 1950 + k, authorships: [{ author: { display_name: "A. Yarrow" } }] })) };
            return { meta: { count: 0, next_cursor: null }, results: [] };
        };
        // Crossref: the list of OTHER; the title of TITLED.
        wv._wvRefsOnlineFetch = async (url) => {
            const u = decodeURIComponent(url), items = u.includes(WORK.other.doi) ? [{ DOI: WORK.other.doi, reference: [{ key: "1", unstructured: listLine("r0") }] }] : [];
            got.push(u);
            if (hold) await hold;
            return { message: { "total-results": items.length, items } };
        };
        wv._wvRefsWebFetch = async (url) => { const u = decodeURIComponent(url); titles.push(u); return { message: { items: u.includes("Drops in pairs") ? [{ DOI: "10.5555/wv.2027.titled1", score: 70, type: "journal-article", title: [WORK.titled.title], author: [{ family: "Iverley", given: "J." }], "container-title": [inJournal], volume: "12", issue: "3", page: "345-351", issued: { "date-parts": [[1994]] } }] : [] } }; };
        rix = L.wvRefIndexNew();
        ix = L.wvCbIndexNew();
        for (const n of NAMES) { const w = WORK[n]; L.wvRefIndexPut(rix, { id: items[n].id, lib, title: w.title, date: String(w.year), first: w.who, DOI: w.doi, itemType: w.type, pdf: READERS.includes(n) || n === "empty" || n === "waits" }); }
        for (const [k, n] of READERS.entries()) await put(n, ["hub", ...BAND, "empty", READERS[(k + 1) % 12], READERS[(k + 5) % 12]]);
        await put("empty", []);
        wv._wvCbIx = ix;
        wv._wvRefsIx = rix;
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        wv._wvConnOpen(win, items.hub);
        await until(() => now() && now().round && now().round.whole, "the map", 60000);
        now().win.resizeTo(1300, 860);
        await wvT.sleep(500);   // fixed-wait: the window's new size.
        await still();
    });
    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (now()) now().win.close(); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        for (const m of ["_wvCbFlush", "_wvPeopleGet", "_wvRefsOnlineFetch", "_wvRefsWebFetch"]) { if (was[m]) Object.defineProperty(wv, m, was[m]); else delete wv[m]; }
        if (Object.hasOwn(was, "ix")) { wv._wvCbIx = was.ix; wv._wvRefsIx = was.rix; }
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        for (const a of written) wv._wvCbEntRemove(a);
        await forget();
        for (const it of made.reverse()) await wvT.erase(it);
    });

    it("the band's name opens the list: each paper under why it is there, the one whose PDF gave nothing too, and what a press costs; nothing is asked yet", async function () {
        const apart = Array.from(now().round.apart).map((i) => NAMES.find((n) => at(n) === i)).sort();
        assert.deepEqual(apart, BAND.slice().sort(), "fixture: the band");
        await openBand();
        assert.deepEqual(groups(), ["ask", "empty", "unread", "nodoi"]);
        assert.deepEqual([under("ask"), under("empty"), under("unread"), under("nodoi")], [["asked", "other"], ["empty"], ["waits"], ["book", "titled"]]);
        assert.strictEqual(head("ask"), "Not Asked Yet · 2");
        assert.strictEqual(plain($(".wv-conn-n").textContent), "References not known: 5 papers");
        assert.strictEqual(plain(go().textContent), "Get Their References");
        // Crossref: one for the lists of two papers, one for 2 x 24 works. OpenAlex, for the one whose PDF gave none: one, and one for 35 works.
        assert.strictEqual(say(), "For 3 papers, about 4 requests");
        assert.lengthOf([...calls, ...got, ...titles], 0);
        const side = $(".wv-conn-side");
        assert.isAtMost(side.scrollWidth, side.clientWidth, "nothing over the side's edge");
        await shot("list");
    });
    it("a paper whose PDF gave no reference keeps its place on the map and says so; it does not cite nothing", async function () {
        assert.isFalse(now().round.apart.has(at("empty")));
        const s = now().map.state.scene.spots.find((x) => x.key === key("empty"));
        assert.isOk(s, "on the map");
        now().map.show(s.key);
        const said = plain($(".wv-conn-tip").textContent);
        now().map.show("");
        assert.include(said, "No references were found in its PDF.");
        press($(`.wv-conn-side > .wv-conn-papers > .wv-conn-row[data-key="${key("empty")}"]`));
        await until(() => $(".wv-conn-part[data-kind='references']"), "its card");
        const part = plain($(".wv-conn-part[data-kind='references']").textContent);
        assert.include(part, "No references were found in its PDF.");
        assert.notInclude(part, "cites no paper");
        press($(".wv-conn-card-back"));
        await still();
        await openBand();
    });
    it("a press that costs much is asked about first; Cancel sends nothing; the second click of a double one does not send it", async function () {
        const lists = now().lists, cost = lists.cost;
        lists.cost = () => ({ papers: 212, requests: 140 });
        try {
            const again = async () => { await leave(); await openBand(); };
            await again();
            press(go());
            assert.strictEqual(plain(go().textContent), "Send Them");
            assert.include(say(), "This sends about 140 requests.");
            assert.isFalse($('.wv-conn-refs [data-act="no"]').hidden);
            await shot("much");
            go().dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0, detail: 2 }));
            assert.strictEqual(plain(go().textContent), "Send Them");
            press($('.wv-conn-refs [data-act="no"]'));
            assert.strictEqual(plain(go().textContent), "Get Their References");
            assert.isTrue($('.wv-conn-refs [data-act="no"]').hidden);
        }
        finally { delete lists.cost; }
        assert.strictEqual(lists.cost, cost);
        assert.lengthOf(calls, 0);
        await leave();
        await openBand();
    });
    it("those farther away than what the map shows stand last, with a button and a cost of their own; neither press asks for the others", async function () {
        const lists = now().lists, R = now().round, was = R.comes, asked = [], idx = (l) => Array.from(l).map((i) => NAMES.find((n) => at(n) === i)).sort();
        lists.cost = (_R, l) => ({ papers: l.length, requests: l.includes(at("other")) ? 140 : 2 });
        lists.press = (_R, l) => { asked.push(idx(l)); return false; };
        try {
            R.comes = new Map([[at("asked"), 1]]);
            wv._wvConnDraw();
            await still();
            await until(() => groups().includes("far"), "farther away");
            assert.deepEqual(groups(), ["ask", "empty", "far"]);
            assert.deepEqual([under("ask"), under("empty"), under("far")], [["asked"], ["empty"], ["book", "other", "titled", "waits"]]);
            assert.strictEqual(head("far"), "Farther Away · 4");
            assert.strictEqual(say(), "For 2 papers, about 2 requests", "the first button: the band's alone");
            const box = $('.wv-conn-why[data-group="far"]'), b = box.querySelector("button");
            assert.include(plain(box.textContent), "They are farther from the center than what the map shows now.");
            assert.include(plain(box.textContent), "For 4 papers, about 140 requests");
            assert.strictEqual(plain(b.textContent), "Get Their References");
            await shot("far");
            press(b);
            assert.lengthOf(asked, 0, "from 50 requests on it is asked about first");
            assert.strictEqual(plain(go().textContent), "Send Them");
            assert.include(say(), "This sends about 140 requests.");
            press($('.wv-conn-refs [data-act="no"]'));
            assert.lengthOf(asked, 0);
            press(b);
            press(go());
            assert.deepEqual(asked, [["book", "other", "titled", "waits"]]);
            assert.strictEqual(plain(go().textContent), "Get Their References");
            press(go());
            assert.deepEqual(asked[1], ["asked", "empty"], "a small press goes at once");
        }
        finally { delete lists.cost; delete lists.press; R.comes = was; wv._wvConnDraw(); }
        await still();
        await until(() => !groups().includes("far"), "all in the band again");
        assert.lengthOf([...calls, ...got], 0);
    });
    it("Get Their References: Crossref, then OpenAlex for the one it has no list of and the one with a PDF; Stop is there meanwhile; the papers take their place", async function () {
        let free;
        hold = new Promise((r) => { free = r; });
        press(go());
        await until(() => got.length === 1, "asked");
        assert.strictEqual(plain(go().textContent), "Stop");
        assert.match(say(), /^Asking Crossref… 1 of about \d+ requests$/);
        await shot("asking");
        hold = null;
        free();
        await until(() => !now().lists.busy, "ended");
        await still();
        await until(() => !now().round.apart.has(at("asked")) && !now().round.apart.has(at("other")), "in their place", 60000);
        await still();
        assert.lengthOf(calls, 2, "the lists, then the works");
        assert.isTrue(["asked", "empty"].every((n) => calls[0].includes(WORK[n].doi)) && calls[0].indexOf(WORK.empty.doi) > calls[0].indexOf(WORK.asked.doi), "the one with a PDF last");
        assert.notInclude(calls[0], WORK.other.doi, "Crossref gave its list");
        assert.lengthOf(got, 1, "Crossref: the two in one request, no name to ask for");
        assert.isTrue(got[0].includes(WORK.other.doi) && got[0].includes(WORK.asked.doi) && !got[0].includes(WORK.empty.doi), "not the one with a PDF");
        assert.strictEqual(end(), "3 papers got their references (OpenAlex 2, Crossref 1).");
        assert.deepEqual(groups(), ["unread", "nodoi"]);
        assert.isTrue(go().hidden, "nothing more to get");
        assert.deepEqual([now().round.from(at("asked")), now().round.from(at("other")), now().round.from(at("empty")), now().round.empty(at("empty"))], ["openalex", "crossref", "openalex", false]);
        await shot("ended");
    });
    it("Look for Their DOIs: one request a paper by its title; what is found is shown, and the item changes only by the press that says so", async function () {
        const b = $('.wv-conn-why[data-group="nodoi"] .wv-conn-press');
        assert.strictEqual(plain(b.textContent), "Look for Their DOIs");
        press(b);
        await until(() => groups().includes("found"), "found");
        await still();
        assert.lengthOf(titles, 2);
        assert.isTrue(titles.some((u) => u.includes("Iverley, J. (1994). “Drops in pairs above a plate”.")), titles.join("\n"));
        assert.strictEqual(end(), "Crossref found a DOI for 1 of 2 papers.");
        assert.deepEqual([under("found"), under("nofound")], [["titled"], ["book"]]);
        const said = plain($(".wv-conn-doi").textContent);
        assert.include(said, "Crossref: J. Iverley 1994, Drops in pairs above a plate, Journal of Invented Drops 12");
        assert.notInclude(said, "another paper");
        assert.include(said, "10.5555/wv.2027.titled1");
        assert.strictEqual(items.titled.getField("DOI"), "", "not changed");
        await shot("dois");
        const both = () => Array.from($(".wv-conn-doi").querySelectorAll("button"));
        assert.deepEqual(both().map((x) => plain(x.textContent)), ["Add DOI to Item", "Not This Paper"]);
        // Another DOI typed in the item meanwhile: it stays, and the panel says so.
        const [late] = both(), found = Array.from(now().lists.found);
        items.titled.setField("DOI", "10.5555/wv.2027.typed1");
        press(late);
        await until(() => end() === "The item has a DOI by now: nothing was changed.", "said");
        await still();
        assert.strictEqual(items.titled.getField("DOI"), "10.5555/wv.2027.typed1");
        assert.isNotOk($(".wv-conn-doi"), "no longer offered");
        await shot("late");
        // Without it again. Crossref has it in another journal: it may be another paper, and "Not This Paper" stands first.
        items.titled.setField("DOI", "");
        await items.titled.saveTx({ skipSelect: true });
        inJournal = "Annals of Other Plates";
        now().lists.found.clear();
        await leave();
        await openBand();
        press($('.wv-conn-why[data-group="nodoi"] .wv-conn-press'));
        await until(() => $(".wv-conn-doi-maybe"), "said to be doubtful");
        await still();
        assert.strictEqual(plain($(".wv-conn-doi-maybe").textContent), "This may be another paper: compare it with your item first.");
        assert.deepEqual(both().map((x) => plain(x.textContent)), ["Not This Paper", "Add DOI to Item"]);
        assert.strictEqual(items.titled.getField("DOI"), "", "not written");
        await shot("doubt");
        press(both()[0]);
        await until(() => !$(".wv-conn-doi"), "refused");
        await still();
        assert.strictEqual(items.titled.getField("DOI"), "", "nor after Not This Paper");
        // As after the first look-up.
        for (const [id, x] of found) now().lists.found.set(id, x);
        await leave();
        await openBand();
        await until(() => $(".wv-conn-doi"), "offered again");
        // A save Zotero refuses: said, nothing changed, and it can be pressed again.
        const own = items.titled.save;
        items.titled.save = async function () { await this.reload(null, true); throw new Error("WV-TEST a save refused"); };
        try {
            press(both()[0]);
            await until(() => end() === "Zotero did not accept this change, so it is not saved. Restart Zotero, then make it again.", "said");
        }
        finally { if (Object.prototype.hasOwnProperty.call(items.titled, "save")) delete items.titled.save; }
        assert.strictEqual(items.titled.save, own);
        assert.strictEqual(items.titled.getField("DOI"), "", "not changed");
        const [add] = both();
        press(add);
        await until(() => items.titled.getField("DOI") === "10.5555/wv.2027.titled1", "written");
        // Edit > Undo takes it back, and Redo puts it there again.
        const U = /** @type {any} */ (Zotero).UndoHistory;
        // The item has the DOI before its save is over, and Undo has the step only then (GitHub's macOS, Zotero 11, 2026-12-28).
        await until(() => U.getUndoAction()?.action === "undo-action-edit-field", "a step of Undo");
        await U.undo();
        assert.strictEqual(items.titled.getField("DOI"), "", "undone");
        await U.redo();
        assert.strictEqual(items.titled.getField("DOI"), "10.5555/wv.2027.titled1", "done again");
        await until(() => groups().includes("ask"), "it can be asked about now");
        assert.deepEqual(under("ask"), ["titled"]);
        await still();
    });
    it("a type without a DOI field: written in Extra, what stood there kept", async function () {
        const it2 = new Zotero.Item("manuscript"), field = Zotero.ItemFields.getID("DOI"), own = Zotero.ItemFields.isValidForType(field, it2.itemTypeID), box = now().win.document.createElement("div");
        it2.libraryID = lib;
        it2.setField("title", "Rims that open slowly");
        it2.setField("extra", "A note of the user's own");
        await it2.saveTx({ skipSelect: true });
        made.push(it2);
        now().lists.offer(box, it2, { text: "", doi: "10.5555/wv.2027.extra1", said: "Hollis 1981, Rims that open slowly" });
        press(box.querySelector("button"));
        await until(() => (own ? it2.getField("DOI") : it2.getField("extra")).includes("10.5555/wv.2027.extra1"), "written");
        assert.include(it2.getField("extra"), "A note of the user's own");
        if (!own) assert.match(it2.getField("extra"), /^DOI: 10\.5555\/wv\.2027\.extra1$/m);
        await still();
    });
    it("the narrow side: nothing over its edge", async function () {
        now().win.resizeTo(860, 760);
        await wvT.sleep(700);   // fixed-wait: the window's new size.
        await still();
        const side = $(".wv-conn-side");
        assert.isAtMost(side.clientWidth, 301);
        for (const el of [side, ...$$(".wv-conn-refs, .wv-conn-refs > div, .wv-conn-why, .wv-conn-doi")]) assert.isAtMost(el.scrollWidth, el.clientWidth + 1, el.className);
        await shot("narrow");
    });
});
