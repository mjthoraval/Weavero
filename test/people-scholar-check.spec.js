/* global describe, it, before, after, beforeEach, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// Is this their Google Scholar profile? (gscheck140, MJT 2026-12-22 15:19: "Make sure that the user should confirm if the
// profile found is not sure. Could you use the publications on the profile to validate if it is the right one?")
//   - a profile a look-up finds: its first page read once, after a click, for that one researcher; sure (the name and
//     enough publications): kept, its figures shown, the reason in the tooltip; not sure: asked about, in the page;
//   - one pasted: the same check before it is saved, the user's Yes enough; No is for good;
//   - ORCID's stays confirmed, and is asked about only when its page speaks against it;
//   - a list of researchers updated reads no page.
// Invented names and pages, no request leaves this file. The choices themselves: test/unit/people-gscheck.unit.ts.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/gscheck/<state>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: is this their Google Scholar profile", function () {
    this.timeout(90000);
    let wv, win, winSize, pages = {}, wdGives = null, orcidGives = null, clip = "", reads = [];
    const undo = [], made = [], launched = [];
    const DARK = "ui.systemUsesDarkTheme", ORCID = "0000-0002-1825-0097";
    const T = Array.from({ length: 30 }, (_x, i) => "Invented study number " + (i + 1) + " of falling pebbles");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const asked = (id) => q("[data-wv-pp-gsq='" + id + "']");
    const act = (id, a) => asked(id).querySelector("[data-wv-pp-gsa='" + a + "']");
    const line = (id) => txt(asked(id).querySelector("[data-wv-pp-gsq-line]"));
    const lines = (r) => wv._wvPeopleGetRec(r.id).lines.filter((l) => l.fact === "scholar").map((l) => l.value + " " + l.source + " " + l.status);
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, what));
    const cell = (n) => '<td class="gsc_rsb_std">' + n + "</td>";
    const page = (name, titles, h) => '<div id="gsc_prf_i"><div id="gsc_prf_in">' + name + '</div><div class="gsc_prf_il">Reader, <a class="gsc_prf_ila">Wold University</a></div><div class="gsc_prf_il" id="gsc_prf_ivh">Verified email at example.org</div></div>'
        + '<table id="gsc_rsb_st">' + cell(900) + cell(80) + cell(h) + cell(5) + cell(31) + cell(3) + "</table><table>"
        + titles.map((t) => '<tr class="gsc_a_tr"><td class="gsc_a_t"><a href="/citations?x=1&amp;y=2" class="gsc_a_at">' + t + '</a><div class="gs_gray">R Fewcombe</div></td></tr>').join("") + "</table>";
    const stub = (name, fn) => { wvT.method(name); wv[name] = fn; undo.push(() => { delete wv[name]; }); };
    const answer = (url) => {
        if (url.startsWith("https://pub.orcid.org/")) return { person: { name: { "given-names": { value: "Rae" }, "family-name": { value: "Fewcombe" } },
            "researcher-urls": { "researcher-url": orcidGives ? [{ url: { value: "https://scholar.google.com/citations?user=" + orcidGives } }] : [] } } };
        if (url.startsWith("https://query.wikidata.org/")) return { results: { bindings: wdGives ? [{ p: { type: "uri", value: "http://www.wikidata.org/entity/Q999" }, idp: { type: "uri", value: "http://www.wikidata.org/prop/direct/P1960" }, idv: { type: "literal", value: wdGives } }] : [] } };
        if (url.startsWith("https://api.archives-ouvertes.fr/")) return { response: { docs: [] } };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        return null;
    };
    /** A researcher with 20 works known, their page open. */
    const someone = async (titles = T.slice(0, 20), last = "Fewcombe") => {
        const r = await wv._wvPeopleCreate(last, "Rae T.", { ref: { orcid: ORCID }, source: "me" });
        r.check = false;
        made.push(r);
        await wv._wvPeopleSave([r]);
        const works = titles.map((title, i) => ({ id: "W88160000" + (10 + i), doi: "", title, year: 2020, venue: "Journal of Pebbles", authors: ["Rae Fewcombe"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }));
        await wv._wvPeopleCacheWrite(r.id, { v: 1, date: "2026-12-22T11:00:00.000Z", raw: {}, ...(works.length ? { works, worksCount: works.length } : {}) });
        wv._wvPeopleTabOpen(win, { personID: r.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + r.id + "']") && (!works.length || q("[data-wv-pp-act='gs-add']")), "their page");
        return r;
    };
    const lookup = async (r) => { await wv._wvPeopleRefreshFromTab(win, r.id); };
    const form = () => q("[data-wv-pp-ask]");
    const paste = async (id) => {
        // Drawn once the works are read from the cache.
        await until(() => q("[data-wv-pp-act='gs-add']"), "Add Google Scholar profile");
        q("[data-wv-pp-act='gs-add']").click();
        await until(() => form() && form().querySelector("input"), "the form");
        form().querySelector("input").value = "https://scholar.google.com/citations?user=" + id;
        form().querySelector("[data-wv-pp-do='save']").click();
    };
    /** The profile kept leaves the page: Reject, in its line's right-click menu. */
    const forget = async () => {
        q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar'] > .wv-pp-val").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
        await until(() => win.document.querySelector("#wv-pp-row-menu menuitem[data-wv-pp-do='reject']"), "Reject in its menu");
        const pop = win.document.getElementById("wv-pp-row-menu");
        pop.querySelector("menuitem[data-wv-pp-do='reject']").doCommand();
        try { pop.hidePopup(); } catch (e) {}
    };
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "gscheck");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme and the layout settle before the picture.
            const at = q("[data-wv-pp-gsq]") || form() || q(".wv-pp-gs");
            at.scrollIntoView({ block: "center" });
            await wvT.sleep(150);   // fixed-wait: the scroll painted.
            const r = q(".wv-pp-main").getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((r2) => c.toBlob(r2));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + major() + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleRefreshFromTab", "_wvPeopleRefresh", "_wvPeopleScholarArrived", "_wvPeopleScholarCheck"]) wvT.method(m);
        winSize = [win.outerWidth, win.outerHeight];
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        stub("_wvPeopleGet", async (url) => { const a = answer(String(url)); if (!a) throw Object.assign(new Error("HTTP 404"), { status: 404 }); return a; });
        // As when OpenAlex is turned off in Settings: nothing taken from it, nothing said.
        stub("_wvOaGet", async () => { throw Object.assign(new Error("OpenAlex is off in Settings"), { wvOff: "openalex" }); });
        stub("_wvPeopleGetText", async (url) => {
            reads.push(String(url));
            const p = pages[new URL(String(url)).searchParams.get("user")];
            if (!p) throw Object.assign(new Error("HTTP 403"), { status: 403 });
            if (typeof p !== "string") throw p;
            return p;
        });
        stub("_wvPeopleClipText", () => clip);
        stub("_launchURL", (url) => { launched.push(url); });
    });

    beforeEach(function () { pages = {}; wdGives = null; orcidGives = null; clip = ""; reads = []; launched.length = 0; });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleProfileAsk(win, null); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of made) { try { await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { win.resizeTo(...winSize); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("found through Wikidata, the name and 18 of 20 publications theirs: kept without a question, its figures and the reason shown; its page read once", async function () {
        const r = await someone([...T.slice(0, 18), "Another one entirely, not listed"]);
        wdGives = "wvGsSureAAAA";
        pages[wdGives] = page("Rae Fewcombe", T.slice(0, 20), 24);
        await wv._wvPeopleRefresh(r.id);
        assert.deepEqual(reads, [], "a list being updated reads no page");
        assert.deepEqual(lines(r), [wdGives + " wikidata suggested"]);
        await until(() => asked(wdGives), "asked about meanwhile");
        assert.include(line(wdGives), "have not been compared");
        await lookup(r);
        assert.deepEqual(reads, ["https://scholar.google.com/citations?user=" + wdGives + "&hl=en"], "its first page, once");
        assert.deepEqual(lines(r), [wdGives + " wikidata confirmed"]);
        await until(() => q(".wv-pp-gs"), "its figures, no second request");
        assert.isNull(asked(wdGives), "no question");
        assert.strictEqual(q(".wv-pp-gs").getAttribute("data-wv-pp-gs"), "24");
        const why = "18 of its 20 listed publications are theirs";
        assert.include(plain(q(".wv-pp-gs").title), why);
        assert.include(plain(q("[data-wv-pp-fact='scholar'] .wv-pp-vtext").title), why, "in the Identifiers too");
        await shot("a-sure");
        await lookup(r);
        assert.lengthOf(reads, 1, "never again by itself");
    });

    it("few publications in common: asked about where it is shown; No is for good", async function () {
        const r = await someone();
        wdGives = "wvGsFewAAAAA";
        pages[wdGives] = page("Rae Fewcombe", T.slice(18, 30).concat("Beds of made-up gravel", "Sand in imaginary water", "On unreal dunes"), 7);
        await lookup(r);
        await until(() => asked(wdGives), "asked");
        assert.isNull(q(".wv-pp-gs"), "someone else's figures, maybe: not shown");
        assert.deepEqual(lines(r), [wdGives + " wikidata suggested"]);
        const box = asked(wdGives);
        assert.strictEqual(box.getAttribute("aria-label"), "Is this their Google Scholar profile?");
        assert.strictEqual(txt(box.querySelector("[data-wv-pp-gsq-who]")), "Rae Fewcombe · Reader, Wold University");
        assert.strictEqual(line(wdGives), "Publications known here: 2 of the 15 listed. Given by Wikidata.");
        assert.deepEqual(Array.from(box.querySelectorAll("li")).map(txt), T.slice(18, 21));
        assert.deepEqual(Array.from(box.querySelectorAll("button")).map(txt), ["not confirmed", "Open Profile", "Yes", "No"]);
        assert.strictEqual(plain(act(wdGives, "yes").title), "Yes, It Is Theirs");
        assert.isOk(box.closest("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar']"), "on its line of the identifiers (gsqrow141), nothing over the Publications");
        assert.isNull(q("[data-wv-pp-sec='works'] [data-wv-pp-gsq]"));
        await shot("b-few");
        act(wdGives, "open").click();
        assert.deepEqual(launched, ["https://scholar.google.com/citations?user=" + wdGives]);
        await lookup(r);
        assert.lengthOf(reads, 1, "compared again without reading it again");
        await until(() => asked(wdGives), "still asked");
        act(wdGives, "no").click();
        await until(() => q("[data-wv-pp-act='gs-add']"), "none any more");
        await lookup(r);
        assert.deepEqual(lines(r), [wdGives + " wikidata rejected"]);
        assert.isNull(asked(wdGives), "never proposed again");
        assert.lengthOf(reads, 1);
    });

    it("the user's Yes keeps it, with the figures its page gave", async function () {
        const r = await someone();
        wdGives = "wvGsYesAAAAA";
        pages[wdGives] = page("Tom Marlow", T.slice(0, 20), 9);
        await lookup(r);
        await until(() => asked(wdGives), "a co-author's publications under another name: asked");
        assert.strictEqual(line(wdGives), "The name on it differs from the one here. Publications known here: 20 of the 20 listed. Given by Wikidata.");
        await shot("c-name");
        act(wdGives, "yes").click();
        await until(() => q(".wv-pp-gs"), "its figures");
        assert.strictEqual(q(".wv-pp-gs").getAttribute("data-wv-pp-gs"), "9");
        assert.deepEqual(lines(r), [wdGives + " wikidata chosen"]);
        assert.isNull(asked(wdGives));
        assert.lengthOf(reads, 1);
    });

    it("ORCID's stays confirmed: asked about when the name differs, not when its page is refused", async function () {
        const a = await someone();
        orcidGives = "wvGsOrcidAAA";
        pages[orcidGives] = page("Tom Marlow", T.slice(0, 20), 11);
        await lookup(a);
        await until(() => asked(orcidGives), "asked");
        assert.include(line(orcidGives), "Given by ORCID.");
        assert.deepEqual(lines(a), [orcidGives + " orcid confirmed"]);
        assert.isOk(q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar'] .wv-pp-vtext"), "used meanwhile");
        act(orcidGives, "yes").click();
        await until(() => !asked(orcidGives) && q(".wv-pp-gs"), "settled");
        assert.deepEqual(lines(a), [orcidGives + " orcid chosen"]);
        const b = await someone();
        orcidGives = "wvGsOrcidBBB";
        reads = [];
        await lookup(b);
        assert.lengthOf(reads, 1, "refused");
        await until(() => q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar'] .wv-pp-vtext"), "used");
        assert.isNull(asked(orcidGives), "no question for that");
        assert.deepEqual(lines(b), [orcidGives + " orcid confirmed"]);
    });

    it("a pasted address: sure, saved at once; not sure, what was found is said before it is saved; the user's word wins", async function () {
        const r = await someone();
        pages.wvGsPasteAAA = page("R. Fewcombe", T.slice(0, 20), 24);
        pages.wvGsPasteBBB = page("Rae Fewcombe", ["Beds of made-up gravel", "Sand in imaginary water", "On unreal dunes and dust"], 3);
        await paste("wvGsPasteBBB");
        await until(() => asked("wvGsPasteBBB"), "asked in the form");
        assert.deepEqual(lines(r), [], "not saved yet");
        assert.isOk(asked("wvGsPasteBBB").closest("[data-wv-pp-ask='gs']"));
        assert.strictEqual(line("wvGsPasteBBB"), "None of the 3 publications listed is known here.");
        assert.deepEqual(Array.from(asked("wvGsPasteBBB").querySelectorAll("button")).map(txt), ["probably not theirs", "Open Profile", "Yes, It Is Theirs", "No", "Cancel"]);
        await shot("d-pasted");
        asked("wvGsPasteBBB").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        await until(() => !form(), "Escape leaves");
        assert.deepEqual(lines(r), [], "nothing kept");
        await paste("wvGsPasteBBB");
        await until(() => asked("wvGsPasteBBB"), "asked");
        act("wvGsPasteBBB", "yes").click();
        await until(() => q(".wv-pp-gs"), "kept, its figures shown");
        assert.deepEqual(lines(r), ["wvGsPasteBBB me chosen"]);
        assert.strictEqual(q(".wv-pp-gs").getAttribute("data-wv-pp-gs"), "3");
        await forget();
        await until(() => q("[data-wv-pp-act='gs-add']"), "forgotten");
        reads = [];
        await paste("wvGsPasteAAA");
        await until(() => q(".wv-pp-gs"), "sure: kept, no question");
        assert.deepEqual(lines(r).filter((l) => /AAA/.test(l)), ["wvGsPasteAAA me chosen"]);
        assert.lengthOf(reads, 1);
    });

    it("a pasted address whose page is refused: said, and the user's Yes is enough; No is remembered", async function () {
        const r = await someone();
        await paste("wvGsRefusedA");
        await until(() => asked("wvGsRefusedA"), "asked");
        assert.strictEqual(line("wvGsRefusedA"), "Google Scholar did not show this page (it may ask you to prove you are not a robot): it was not checked.");
        assert.isNull(asked("wvGsRefusedA").querySelector("li"));
        await shot("e-refused");
        act("wvGsRefusedA", "no").click();
        await until(() => !form(), "answered");
        assert.deepEqual(lines(r), ["wvGsRefusedA me rejected"]);
        wdGives = "wvGsRefusedA";
        reads = [];
        await lookup(r);
        assert.isNull(asked("wvGsRefusedA"), "no source brings it back");
        assert.deepEqual(reads, []);
        await paste("wvGsRefusedA");
        await until(() => asked("wvGsRefusedA"), "asked: pasted again on purpose");
        act("wvGsRefusedA", "yes").click();
        await until(() => q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar'] .wv-pp-vtext") && !asked("wvGsRefusedA"), "kept");
        assert.include(lines(r), "wvGsRefusedA me chosen");
    });

    it("the page drawn again as the question comes: its first button has the focus all the same", async function () {
        await someone();
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleTabRender"), was = wv._wvPeopleTabRender;
        wv._wvPeopleTabRender = function (w) { was.call(this, w); return was.call(this, w); };
        try {
            await paste("wvGsRefusedA");
            await until(() => form() && asked("wvGsRefusedA"), "asked");
            await until(() => form().contains(win.document.activeElement) && win.document.activeElement.localName === "button", "the focus on its first button");
        }
        finally {
            if (own) wv._wvPeopleTabRender = was; else delete wv._wvPeopleTabRender;
            wv._wvPeopleProfileAsk(win, null);
        }
        await until(() => !form(), "closed");
    });

    // Zotero's own errors are no Error of the plugin's: `e instanceof Error` is false there (updlog141).
    it("a page that could not be read: refused or not, and why in words, with the errors Zotero gives", async function () {
        const H = /** @type {any} */ (Zotero).HTTP, r = await someone(), url = "https://scholar.google.com/citations?user=wvGsErrorAAA&hl=en";
        const none = (status, channel) => new H.UnexpectedStatusException({ status, channel }, url, "HTTP GET " + url + " failed with status code " + status);
        const ask = async (err) => {
            pages.wvGsErrorAAA = err;
            const got = await wv._wvPeopleScholarCheck(r.id, "wvGsErrorAAA");
            return [got.check.none, got.error];
        };
        assert.deepEqual(await ask(none(403, null)), ["refused", "HTTP 403"]);
        assert.deepEqual(await ask(none(429, null)), ["refused", "HTTP 429"]);
        assert.deepEqual(await ask(none(500, null)), ["error", "HTTP 500"]);
        assert.deepEqual(await ask(none(0, { status: 0x804b000d })), ["error", "no connection, 0x804b000d"]);
        assert.deepEqual(await ask(new H.TimeoutException(20000)), ["error", "Request timed out after 20000 ms"]);
    });

    it("typed in the edit mode: Done waits for the answer", async function () {
        const r = await someone();
        pages.wvGsEditAAAA = page("Tom Marlow", T.slice(20, 30), 4);
        wv._wvPeopleTabOpen(win, { personID: r.id, edit: true });
        await until(() => q("[data-wv-pp-act='prof-add']"), "the edit mode");
        q("[data-wv-pp-act='prof-add']").click();
        await until(() => form(), "the form");
        const inp = form().querySelector("input");
        inp.value = "https://scholar.google.com/citations?user=wvGsEditAAAA";
        inp.dispatchEvent(new win.Event("input", { bubbles: true }));
        q("[data-wv-pp-act='page-done']").click();
        await until(() => asked("wvGsEditAAAA"), "asked");
        assert.isOk(q("[data-wv-pp-mode='edit']"), "the edit mode kept");
        act("wvGsEditAAAA", "yes").click();
        await until(() => lines(r).length, "kept");
        assert.deepEqual(lines(r), ["wvGsEditAAAA me chosen"]);
        q("[data-wv-pp-act='page-done']").click();
        await until(() => !q("[data-wv-pp-mode='edit']"), "Done leaves");
    });

    it("compared with the items of the libraries by their name when OpenAlex has no list", async function () {
        const items = [];
        try {
            for (const t of T.slice(0, 5)) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = Zotero.Libraries.userLibraryID;
                it.setField("title", t);
                it.setCreators([{ creatorType: "author", lastName: "Gravelwick", firstName: "Rae" }]);
                await it.saveTx();
                items.push(it);
            }
            const r = await someone([], "Gravelwick");
            await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale, "the index of the libraries up to date");
            wdGives = "wvGsItemsAAA";
            pages[wdGives] = page("Rae Gravelwick", T.slice(0, 20), 8);
            await lookup(r);
            assert.deepEqual(lines(r), [wdGives + " wikidata confirmed"]);
            assert.deepEqual(wv._wvPeopleGetRec(r.id).lines.find((l) => l.fact === "scholar").check, { n: 5, of: 20 });
        }
        finally { for (const it of items) { try { await it.eraseTx(); } catch (e) {} } }
    });
});
