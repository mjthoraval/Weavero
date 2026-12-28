/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// A researcher's profiles elsewhere on their page (ids140; MJT 2026-12-22 11:33 "Is there an automatic way to fill this
// information, and add it to the profile?", 11:36 "I had more profiles on my CV. Any of the missing ones could be added?"):
// an update fills them from ORCID, Wikidata and HAL, one line each in Identifiers with its source; "Add Profile…" in the
// edit mode takes a pasted address of any of the sites; the Google Scholar form under the Publications opens in place
// and is filled in from the clipboard; nothing is asked of the sites themselves, but the first page of a Google Scholar
// profile the user gives. Invented names and ids throughout.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/profiles/<state>-<wide|480>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: profiles on other sites, found at an update or added by their address", function () {
    this.timeout(90000);
    let wv, win, rec, bare, winSize, clip = "";
    const undo = [], calls = [], launched = [];
    const DARK = "ui.systemUsesDarkTheme";
    const ORCID = "0000-0002-1825-0097", GS = "AbCdEfGhIjKl", AM = "53f4aa11dabfaedd74d3bbcc";
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const ids = () => q("[data-wv-pp-sec='ids']");
    const row = (fact) => (ids() ? ids().querySelector("[data-wv-pp-fact='" + fact + "']") : null);
    const values = (fact) => (row(fact) ? Array.from(row(fact).querySelectorAll(".wv-pp-val")).map((e) => e.getAttribute("data-value")) : []);
    const facts = () => Array.from(ids().querySelectorAll("[data-wv-pp-fact]")).map((e) => e.getAttribute("data-wv-pp-fact"));
    const form = (at) => q("[data-wv-pp-ask='" + at + "']");
    const field = (at) => form(at).querySelector("input");
    const said = (at) => { const s = form(at).querySelector("[data-wv-pp-asksay]"); return s.hidden ? "" : s.textContent; };
    const type = (at, t) => { field(at).value = t; field(at).dispatchEvent(new win.Event("input", { bubbles: true })); };
    const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 6000, 40).then((r) => assert.isOk(r, what));
    const show = async (r, edit) => {
        wv._wvPeopleTabOpen(win, { personID: r.id, edit: !!edit });
        // The page already open keeps its edit mode: left as its Done button leaves it.
        const done = !edit && await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + r.id + "']") ? true : null), 6000, 40) && q("[data-wv-pp-mode='edit']") && q("[data-wv-pp-act='page-done']");
        if (done) done.click();
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + r.id + "']") && !!q("[data-wv-pp-mode='edit']") === !!edit, "the page");
    };
    const major = () => String(Services.appinfo.version).split(".")[0];
    const lit = (value) => ({ type: "literal", value }), uri = (value) => ({ type: "uri", value });
    const wd = (...rows) => ({ results: { bindings: rows.map(([p, v]) => ({ p: uri("http://www.wikidata.org/entity/Q999"), idp: uri("http://www.wikidata.org/prop/direct/" + p), idv: lit(v) })) } });
    const ext = (type, value, url) => ({ "external-id-type": type, "external-id-value": value, "external-id-url": url ? { value: url } : null, "external-id-relationship": "self" });
    const ORC = { person: { name: { "given-names": { value: "Ute" }, "family-name": { value: "Ondarra" } },
        "external-identifiers": { "external-identifier": [ext("ResearcherID", "A-1234-2015", "http://www.researcherid.com/rid/A-1234-2015"), ext("Scopus Author ID", "7001234567"), ext("Loop profile", "12345", "https://loop.example.org/people/12345")] },
        "researcher-urls": { "researcher-url": [{ url: { value: "https://www.researchgate.net/profile/Ute-Ondarra" } }] } } };
    const answer = (url) => {
        if (url.startsWith("https://pub.orcid.org/")) return JSON.parse(JSON.stringify(ORC));
        if (url.startsWith("https://api.archives-ouvertes.fr/")) return { response: { docs: [{ idHal_s: "ute-ondarra", orcidId_s: ["https://orcid.org/" + ORCID] }] } };
        if (url.startsWith("https://query.wikidata.org/")) return wd(["P1960", GS], ["P1153", "7001234567"], ["P10466", "000012345678"], ["P5647", "CN-B1ABCDEF"], ["P5776", AM]);
        if (url.startsWith("https://www.idref.fr/services/id2idref/")) return { sudoc: null };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://tabular-api.data.gouv.fr/")) return { data: [], meta: { total: 0 } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        return null;
    };
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };

    const shot = async (state) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "profiles");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        // The page's column as it is now: an index built after an update draws the page again.
        const size = (px) => {
            const m = q(".wv-pp-main[data-wv-pp-record]"), v = px ? px + "px" : "";
            m.style.flex = px ? "none" : ""; m.style.minWidth = px ? "0" : ""; m.style.maxWidth = v; m.style.width = v;
            return m;
        };
        await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 8000, 50);
        for (const [w, px] of [["wide", 0], ["480", 480]]) {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                size(px);
                await wvT.sleep(350);   // fixed-wait: the theme and the layout settle before the picture.
                const at = form("gs") || ids();
                if (at) at.scrollIntoView({ block: "center" });
                await wvT.sleep(150);   // fixed-wait: the scroll painted.
                const r = size(px).getBoundingClientRect();
                const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(r.width, 1100), Math.min(r.height, 900)), 1, "white");
                const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((r2) => c.toBlob(r2));
                await IOUtils.write(PathUtils.join(dir, state + "-" + w + "-" + (dark ? "dark" : "light") + "-z" + major() + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
            Services.prefs.clearUserPref(DARK);
            size(0);
        }
    };

    before(async function () {
        calls.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleGet", "_wvPeopleClipText", "_wvPeopleProfileAsk", "_wvPeopleProfileSet", "_wvPeopleRefresh", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        winSize = [win.outerWidth, win.outerHeight];
        try { win.resizeTo(Math.max(win.outerWidth, 1500), Math.max(win.outerHeight, 1000)); } catch (e) {}
        // The clipboard fills a field on its focus event, which a window that is not the active one never sends.
        assert.isOk(await wvT.waitFor(() => { if (Services.focus.activeWindow === win) return true; win.focus(); return null; }, 5000, 100), "fixture: the window active");
        stub("_wvPeopleGet", async (url) => { calls.push(url); const a = answer(url); if (!a) { const e = /** @type {any} */ (new Error("HTTP 404")); e.status = 404; throw e; } return a; });
        // As when OpenAlex is turned off in Settings: nothing taken from it, nothing said (an empty list is no answer for a profile).
        stub("_wvOaGet", async (url) => { calls.push(url); throw Object.assign(new Error("OpenAlex is off in Settings"), { wvOff: "openalex" }); });
        stub("_wvPeopleGetText", async (url) => { calls.push(url); throw new Error("not in this spec"); });
        stub("_wvPeopleClipText", () => clip);
        stub("_launchURL", (url) => { launched.push(url); });
        rec = await wv._wvPeopleCreate("Ondarra", "Ute", { ref: { orcid: ORCID }, source: "me" });
        bare = await wv._wvPeopleCreate("Fewcombe", "Rae");
        for (const r of [rec, bare]) r.check = false;
        await wv._wvPeopleSave([rec, bare]);
        const works = [{ id: "W8815000001", doi: "", title: "WV-TEST profiles work", year: 2020, venue: "Journal of Invented Flows", authors: ["Rae Fewcombe"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 1 }];
        await wv._wvPeopleCacheWrite(bare.id, { v: 1, date: "2026-12-22T11:00:00.000Z", raw: {}, works, worksCount: 1 });
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleProfileAsk(win, null); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [rec, bare]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { win.resizeTo(...winSize); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("an update fills them in: one line each, its link; no site of theirs is asked", async function () {
        await show(rec);
        assert.notInclude(facts(), "scholar", "none known yet, and no empty row");
        const res = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual((res && res.errors) || [], [], "no error");
        await until(() => values("hal").length, "filled in");
        assert.deepEqual(facts().filter((f) => f !== "name.other"), ["orcid", "wikidata", "scholar", "researcherid", "scopus", "hal", "researchgate", "aminer", "cnki", "baidu", "profile.other"], "in the table's order, the empty ones hidden");
        assert.deepEqual(["scholar", "researcherid", "scopus", "hal", "researchgate", "aminer", "cnki", "baidu", "profile.other"].map((f) => values(f).join()), [GS, "A-1234-2015", "7001234567", "ute-ondarra", "Ute-Ondarra", AM, "000012345678", "CN-B1ABCDEF", "Loop profile 12345"]);
        assert.strictEqual(ids().querySelector("[data-wv-pp-flabel='baidu']").textContent, "Baidu Scholar");
        launched.length = 0;
        for (const f of ["researcherid", "scopus", "hal", "baidu", "profile.other"]) row(f).querySelector("[role='link']").click();
        assert.deepEqual(launched, ["https://www.webofscience.com/wos/author/record/A-1234-2015", "https://www.scopus.com/authid/detail.uri?authorId=7001234567", "https://cv.hal.science/ute-ondarra",
            "https://xueshu.baidu.com/scholarID/CN-B1ABCDEF", "https://loop.example.org/people/12345"], "each opens its own page");
        for (const c of calls) assert.match(c, /^https:\/\/(api\.openalex\.org|pub\.orcid\.org|api\.archives-ouvertes\.fr|api\.zbmath\.org|www\.ebi\.ac\.uk|inspirehep\.net|tabular-api\.data\.gouv\.fr|www\.idref\.fr|theses\.fr|query\.wikidata\.org)\//, "asked only of the sources: " + c);
        assert.lengthOf(calls.filter((c) => c.startsWith("https://api.archives-ouvertes.fr/")), 1, "HAL once");
        // One line a row: each as high as ORCID's.
        const h = row("orcid").getBoundingClientRect().height;
        const parts = (f) => [...row(f).querySelectorAll("*")].map((e) => { const r = e.getBoundingClientRect(); return e.localName + "." + String(e.className || "").split(" ")[0] + " " + Math.round(r.top - row(f).getBoundingClientRect().top) + "+" + r.height; }).join(", ");
        for (const f of ["scholar", "aminer", "profile.other"]) assert.closeTo(row(f).getBoundingClientRect().height, h, 1, f + ": " + parts(f) + "; orcid: " + parts("orcid"));
        await shot("filled");
    });

    it("a web page that is one of the profiles shown is not listed again; it stays in the record, in the edit mode, and comes back when the profile is not shown", async function () {
        const WEB = ["https://www.researchgate.net/profile/Ute-Ondarra/", "https://orcid.org/" + ORCID, "https://scholar.google.com/citations?hl=fr&user=" + GS, "https://ondarra.example.org/"];
        const v = wv._wvPeopleViewOf(win), had = JSON.parse(JSON.stringify(rec.lines));
        const webs = () => [...wv._wvPeopleRootOf(win).querySelectorAll("[data-wv-pp-fact='web'] .wv-pp-val")].map((e) => e.getAttribute("data-value"));
        const draw = async () => { wv._wvPeopleTabRender(win); await until(() => webs().length, "the facts drawn"); };
        try {
            rec.lines = had.filter((l) => l.fact !== "web").concat(WEB.map((value) => ({ fact: "web", value, source: "orcid", status: "confirmed" })));
            await show(rec);
            await draw();
            assert.deepEqual(webs(), ["https://ondarra.example.org/"]);
            assert.lengthOf(rec.lines.filter((l) => l.fact === "web"), 4, "all four kept in the record");
            await show(rec, true);
            await until(() => webs().length, "the edit mode drawn");
            assert.sameMembers(webs(), WEB, "the edit mode lists what is stored");
            v.pageEdit = false;
            await wv._wvPeopleFactAct(win, rec.id, "researchgate", "Ute-Ondarra", "reject");
            await draw();
            assert.sameMembers(webs(), [WEB[0], WEB[3]], "the profile rejected: the page is listed");
        }
        finally { v.pageEdit = false; rec.lines = had; await wv._wvPeopleSave([rec]); }
    });

    it("in the edit mode, each with its source and Keep, Reject, Edit; one Add Profile, no empty row for the sites that have none", async function () {
        await show(rec, true);
        assert.isNull(row("scholarmate"), "no empty row");
        const chips = Array.from(row("scopus").querySelectorAll(".wv-pp-src")).map((e) => [e.getAttribute("data-source"), e.getAttribute("data-status")]);
        assert.sameDeepMembers(chips, [["orcid", "confirmed"], ["wikidata", "suggested"]]);
        assert.deepEqual(Array.from(row("hal").querySelectorAll(".wv-pp-src")).map((e) => e.textContent), ["HAL"]);
        assert.lengthOf(ids().querySelectorAll("[data-wv-pp-act='prof-add']"), 1);
        assert.isNull(row("scopus").querySelector("[data-wv-pp-do='add']"), "Add Profile stands for it");
        assert.strictEqual(q("[data-wv-pp-act='prof-add']").textContent, "Add Profile…");
        await shot("edit");
    });

    it("Add Profile: the address says which site; another page or another site is said, nothing written; Save writes it as the user's", async function () {
        clip = "some words";
        q("[data-wv-pp-act='prof-add']").click();
        await until(() => form("ids") && win.document.activeElement === field("ids"), "the form, its field focused");
        assert.isNull(q("[data-wv-pp-act='prof-add']"), "in the button's place");
        assert.deepEqual([field("ids").value, said("ids")], ["", ""], "words on the clipboard are no address");
        assert.include(form("ids").querySelector("label").textContent, "ResearchGate, AMiner, CNKI, Baidu Scholar, ScholarMate");
        type("ids", "https://www.scholarmate.com/P/QbY3Ab");
        assert.strictEqual(said("ids"), "ScholarMate · QbY3Ab");
        await shot("form");
        type("ids", "https://kns.cnki.net/kcms2/author/detail?v=abc");
        key(field("ids"), "Enter");
        assert.strictEqual(said("ids"), "That is a page of CNKI, but not of a profile.");
        type("ids", "https://example.org/me");
        form("ids").querySelector("[data-wv-pp-do='save']").click();
        assert.strictEqual(said("ids"), "That is not the address of a profile on one of these sites.");
        assert.isFalse(rec.lines.some((l) => l.source === "me" && l.fact !== "orcid"), "nothing written");
        await shot("bad");
        type("ids", "https://www.scholarmate.com/P/QbY3Ab");
        key(field("ids"), "Enter");
        await until(() => values("scholarmate").length, "its row");
        assert.deepEqual(rec.lines.filter((l) => l.fact === "scholarmate").map((l) => [l.value, l.source, l.status]), [["QbY3Ab", "me", "chosen"]]);
        assert.isNull(form("ids"), "closed");
        assert.isOk(q("[data-wv-pp-act='prof-add']"), "the button back");
    });

    it("Done saves an address typed in the open form, and stays when it is none; Cancel drops it, as for every form of the page", async function () {
        const addr = "https://www.scopus.com/authid/detail.uri?authorId=57001234567";
        const open = async (t) => {
            await show(bare, true);
            q("[data-wv-pp-act='prof-add']").click();
            await until(() => form("ids"), "the form");
            type("ids", t);
        };
        clip = "";
        await open("https://example.org/me");
        q("[data-wv-pp-act='page-done']").click();
        await until(() => said("ids"), "refused, the reason said");
        assert.isOk(q("[data-wv-pp-mode='edit']"), "the edit mode kept");
        type("ids", addr);
        q("[data-wv-pp-act='page-cancel']").click();
        await until(() => !q("[data-wv-pp-mode='edit']"), "Cancel leaves");
        assert.deepEqual(values("scopus"), [], "nothing kept");
        await open(addr);
        q("[data-wv-pp-act='page-done']").click();
        await until(() => !q("[data-wv-pp-mode='edit']") && values("scopus").length, "Done leaves, the profile kept");
        assert.deepEqual(values("scopus"), ["57001234567"]);
        // What the clipboard gave alone is the form's Save's: Done leaves it.
        clip = "https://cv.hal.science/r-fewcombe";
        await show(bare, true);
        q("[data-wv-pp-act='prof-add']").click();
        await until(() => form("ids") && field("ids").value === clip, "filled in from the clipboard");
        q("[data-wv-pp-act='page-done']").click();
        await until(() => !q("[data-wv-pp-mode='edit']"), "Done leaves");
        assert.deepEqual(values("hal"), [], "never saved by itself");
        clip = "";
    });

    it("one the user removed stays away at the next update; one they typed is kept over the sources'", async function () {
        await wv._wvPeopleFactAct(win, rec.id, "researchgate", "Ute-Ondarra", "reject");
        await wv._wvPeopleProfileSet(rec.id, "hal", "u-ondarra");
        await wv._wvPeopleRefresh(rec.id);
        await show(rec);
        assert.deepEqual([values("researchgate"), values("hal")], [[], ["u-ondarra"]]);
    });

    // The library index, read again 2 s after any item changes, draws the page: between the click and the field's focus, it
    // left the form open without the caret (final326 part m, Zotero 10.0.11, 2026-12-24).
    it("the page drawn again right after the click on Add Google Scholar profile: the form has the caret all the same", async function () {
        clip = "";
        await show(bare);
        await until(() => q("[data-wv-pp-act='gs-add']"), "Add Google Scholar profile");
        q("[data-wv-pp-act='gs-add']").click();
        // This draw, then the click's own right after it, both before the field's focus.
        wv._wvPeopleTabRender(win);
        try {
            await until(() => form("gs"), "the form");
            await until(() => win.document.activeElement === field("gs"), "the caret in its field");
        }
        finally { wv._wvPeopleProfileAsk(win, null); }
        await until(() => !form("gs"), "closed");
    });

    // Past 50 researchers, one's cache leaves the memory: the page's next draw reads it from the disk, then draws these lines again.
    it("the lines drawn again once the researcher's cache is read: what is being typed in the form keeps its caret", async function () {
        clip = "";
        await show(bare);
        await until(() => q("[data-wv-pp-act='gs-add']"), "Add Google Scholar profile");
        q("[data-wv-pp-act='gs-add']").click();
        await until(() => form("gs") && win.document.activeElement === field("gs"), "the form");
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleIdLinesDraw"), was = wv._wvPeopleIdLinesDraw;
        let drawn = 0;
        wv._wvPeopleIdLinesDraw = function (...a) { drawn++; return was.apply(this, a); };
        try {
            type("gs", "wv typed here");
            field("gs").setSelectionRange(2, 4);
            wv._wvPpCacheMem.delete(bare.id);
            wv._wvPeopleTabRender(win);
            assert.strictEqual(drawn, 1);
            await until(() => drawn > 1, "drawn again after the read");
            await wvT.sleep(60);   // fixed-wait: the new field's own timers.
            assert.strictEqual(field("gs").value, "wv typed here");
            assert.strictEqual(win.document.activeElement, field("gs"), "the keyboard");
            assert.deepEqual([field("gs").selectionStart, field("gs").selectionEnd], [2, 4], "the caret");
        }
        finally {
            if (own) wv._wvPeopleIdLinesDraw = was; else delete wv._wvPeopleIdLinesDraw;
            wv._wvPeopleProfileAsk(win, null);
        }
        await until(() => !form("gs"), "closed");
    });

    it("no Google Scholar profile known: the form opens in place, filled in from the clipboard on coming back from the browser, saved by Save alone", async function () {
        clip = "";
        // MJT 2026-12-22 15:18: a middle initial in the record found nobody.
        bare.first = "Rae T.";
        await show(bare);
        await until(() => q("[data-wv-pp-act='gs-add']"), "Add Google Scholar profile");
        q("[data-wv-pp-act='gs-add']").click();
        await until(() => form("gs"), "the form");
        await until(() => win.document.activeElement === field("gs"), "the caret in its field");
        assert.strictEqual(q("[data-wv-pp-act='gs-add']").getAttribute("aria-expanded"), "true");
        launched.length = 0;
        const find = q("[data-wv-pp-act='gs-find']");
        find.click();
        assert.deepEqual(launched, ["https://scholar.google.com/citations?view_op=search_authors&mauthors=Rae%20Fewcombe"], "in the user's browser, without the middle initial");
        assert.include(find.title.replace(/[\u2068\u2069]/g, ""), "Search Google Scholar for Rae Fewcombe in your browser", "the tooltip says what is searched");
        // Another site's profile is not taken for a Scholar one; the right one is, and only filled in.
        const back = () => { field("gs").blur(); field("gs").focus(); };
        clip = "https://www.researchgate.net/profile/Rae-Fewcombe"; back();
        assert.strictEqual(field("gs").value, "");
        clip = "https://scholar.google.com/citations?user=" + GS + "&hl=en"; back();
        assert.deepEqual([field("gs").value, said("gs")], [clip, "Filled in from the clipboard. Save keeps it."]);
        assert.isFalse(bare.lines.some((l) => l.fact === "scholar"), "not saved yet");
        await shot("scholar");
        key(field("gs"), "Escape");
        await until(() => !form("gs"), "Escape leaves");
        assert.isFalse(bare.lines.some((l) => l.fact === "scholar"));
        q("[data-wv-pp-act='gs-add']").click();
        await until(() => form("gs") && field("gs").value === clip, "filled in as it opens");
        form("gs").querySelector("[data-wv-pp-do='save']").click();
        // Its page is looked at before it is kept (people-scholar-check.spec.js); here it cannot be read.
        await until(() => q("[data-wv-pp-gsq='" + GS + "'] [data-wv-pp-gsa='yes']"), "is it theirs");
        assert.isFalse(bare.lines.some((l) => l.fact === "scholar"), "asked first");
        q("[data-wv-pp-gsq='" + GS + "'] [data-wv-pp-gsa='yes']").click();
        await until(() => !q("[data-wv-pp-gsq]") && values("scholar").length, "known, and a line of the Identifiers");
        assert.deepEqual(bare.lines.filter((l) => l.fact === "scholar").map((l) => [l.value, l.source, l.status]), [[GS, "me", "chosen"]]);
        assert.deepEqual(calls.filter((c) => /scholar\.google|researchgate|scholarmate|cnki|baidu|aminer|scopus|webofscience/.test(c)), ["https://scholar.google.com/citations?user=" + GS + "&hl=en"], "nothing asked of these sites but the page of the profile given, once");
    });
});
