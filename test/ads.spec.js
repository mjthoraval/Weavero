/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// SciX (NASA ADS), a source with the user's own key (ads150; MJT 2026-12-26: "Add the key in the settings to use this source"; src/modules/
// ads.ts, cited-ads.ts, online-lists.ts): there by itself in a development build only; silent without a key; asked once for a paper in view, its list only
// when it counts more than OpenAlex; kept 30 days in a folder of its own, OpenAlex's file without it; a refused key said once and not asked
// again; on the Connections window's map, the list OpenAlex does not have. Nothing leaves: every answer is invented, SciX's caught at
// Zotero.HTTP.request, under the one gate, OpenAlex's at wv._wvPeopleGet.
//
// STAR has no PDF; OpenAlex lists two papers citing it, SciX four: these two (one by its DOI, one by its title a year apart) and two more.
// QUIET is cited twice for both. HUB's PDF prints LONE, an item without a PDF: OpenAlex has no list of it, SciX one of two works.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/scix/<state>-<light|dark>-z<major>.png.

describe("Weavero — SciX (NASA ADS), a source with the user's own key", function () {
    this.timeout(180000);
    const BR = "extensions.zotero.weavero.", DARK = "ui.systemUsesDarkTheme", AUTO = "weavero.citedByOnlineAuto", TRIAL = "weavero.adsTrial", KEY = "wvFAKEscixKey0000", auto = Zotero.Prefs.get(AUTO), made = [];
    const W = (who, second, year, title, doi) => ({ who, second, year, title, doi: doi ? "10.5555/wv.2026." + doi : "" });
    const WORK = {
        star: W("Norwood", "Eskelund", 2004, "Stars that ripple like a falling drop", "star1"), quiet: W("Oldfield", "Hollis", 2005, "Quiet disks that both services know", "quiet1"),
        hub: W("Aldermoor", "Brissac", 2014, "Drops that float on their own air film", "sxhub1"), lone: W("Dunmore", "Tamsin", 2001, "Comet tails that one service has a list of", "lone1"),
        pad: W("Tamsin", "Hollis", 1994, "Bubbles that one paper alone prints", "sxpad1"), pad2: W("Dunmore", "Yarrow", 1979, "Ripples that one paper alone prints", "sxpad2"),
    };
    const X = (n, year, title, doi) => ({ bibcode: "2020Made...." + n, doi: doi ? [doi] : undefined, title: [title], year: String(year), pub: "Invented Letters of Astronomy", author: ["Quennell, Mette", "Jorvik, A."], first_author: "Quennell, Mette" });
    const O = (n, year, title, doi) => ({ id: "https://openalex.org/W77" + n, doi: "https://doi.org/" + doi, display_name: title, publication_year: year, authorships: [{ author: { display_name: "Mette Quennell" } }] });
    const SAME = "10.5555/wv.2026.same1", BOTH = [O(1, 2012, "Rims seen in a spiral arm", SAME), O(2, 2010, "Preprints of a slow accretion", "10.5555/wv.2026.pre1")];
    const MORE = [X(1, 2012, "Rims seen in a spiral arm", SAME), X(2, 2011, "Preprints of a slow accretion", ""), X(3, 2016, "Shocks around a made up star", "10.5555/wv.2026.new1"), X(4, 2009, "Dust <SUB>2</SUB> of an invented comet", "")];
    let key = KEY, gone = false, wv, win, items = {}, asked = [], calls = [], http, real, status = 200, left = "4990", total = 4, pw = null, late = null;

    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)"), put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const pages = [put(72, 740, 14, title) + ["We study drops and films, as others did before us.", "Our results agree with the literature cited below."].map((t, i) => put(72, 700 - 14 * i, 10, t)).join("")];
        let p = put(72, 740, 12, "References"), y = 715;
        entries.forEach(([a, b], i) => { p += put(72, y, 9, "[" + (i + 1) + "]") + put(94, y, 9, a); y -= 11; p += put(94, y, 9, b); y -= 15; });
        pages.push(p);
        const n = pages.length, font = 3 + 2 * n;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_p, i) => (3 + i) + " 0 R").join(" ") + "] /Count " + n + " >>",
            ...pages.map((_p, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 " + font + " 0 R >> >> /Contents " + (3 + n + i) + " 0 R >>"),
            ...pages.map((q) => "<< /Length " + q.length + " >>\nstream\n" + q + "endstream"), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    function article(w) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", w.title);
        it.setField("date", String(w.year));
        it.setField("publicationTitle", "Test Journal of Drops");
        if (w.doi) it.setField("DOI", w.doi);
        it.setCreators([w.who, w.second].filter((n) => !!n).map((lastName) => ({ creatorType: "author", lastName, firstName: "J." })));
        return it;
    }
    async function withPDF(it, list) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-sx-" + it.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(it.getField("title"), list.map((n) => { const w = WORK[n]; return [`${w.who}, J. & ${w.second}, K. ${w.year} ${w.title}.`, "J. Test Mech. 310, 11-40." + (w.doi ? " https://doi.org/" + w.doi : "")]; })));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: it.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
        return att;
    }
    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const bare = (t) => String(t || "").replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
    const det = () => Array.from(win.document.querySelectorAll("item-details")).find((d) => (/** @type {any} */ (d).tabType === "library" || d.closest("#zotero-item-pane")) && d.getBoundingClientRect().width > 0);
    const sec = () => /** @type {any} */ (det() && det().querySelector('item-pane-custom-section[data-pane$="weavero-citedby"]'));
    const rows = () => Array.from(sec() ? sec().querySelectorAll(".wv-cb-list > [data-wv-lf-row]") : []);
    const kept = () => { const e = sec() && sec().querySelector(".wv-cb-kept:not([hidden])"); return bare(e && e.textContent); };
    const go = () => sec() && sec().querySelector(".wv-cb-online-go:not([hidden])");
    const press = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    const dir = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "cited-by", "ads"), files = async (d = dir()) => ((await IOUtils.exists(d)) ? (await IOUtils.getChildren(d)).map((p) => PathUtils.filename(p)).filter((n) => !/\.tmp$/.test(n)) : []);
    const written = () => until(() => !Object.keys(/** @type {any} */ (Zotero)._wvStoreChains || {}).length, "written");
    const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
    const show = async (it) => {
        const other = it === items.star ? items.pad : items.star;
        await win.ZoteroPane.selectItem(other.id);
        await win.ZoteroPane.selectItem(it.id);
        wv._wvCbSecRefreshAll();
        await until(() => sec() && !sec().hidden && sec().querySelector(".wv-cb-sec"), "the section");
        try { await det().scrollToPane(sec().dataset.pane, "instant"); } catch (e) {}
        wv._wvCbSecRefreshAll();
    };
    const start = () => { asked = []; calls = []; wv._wvCbOnlineForget(); };
    const citing = () => asked.filter((u) => /q=citations/.test(u)), papers = () => asked.filter((u) => /fl=bibcode,citation_count/.test(u));

    async function shot(w, state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        await IOUtils.makeDirectory(PathUtils.join(out, "scix"), { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(0, 0, w.innerWidth, w.innerHeight), 1.5, "white");
            const cv = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            cv.width = bmp.width; cv.height = bmp.height;
            cv.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(out, "scix", state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPeopleGet", "_wvCbKeptForget", "_wvCbOnlineForget", "_wvAdsNow", "_wvCbShowOf", "_wvConnOpen", "_wvConnNow"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const n of Object.keys(WORK)) if (n !== "pad2") items[n] = article(WORK[n]);
        await Zotero.DB.executeTransaction(async () => { for (const it of Object.values(items)) await it.save(); });
        made.push(...Object.values(items));
        await withPDF(items.hub, ["lone", "pad", "pad2"]);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        wv._wvPeopleGet = async (url) => {
            calls.push(url);
            await wvT.sleep(30);   // fixed-wait: a network answer's delay
            const u = decodeURIComponent(url), n = u.includes("/works/doi:") ? Object.keys(WORK).find((k) => u.includes(WORK[k].doi)) : "";
            if (n) return { id: "https://openalex.org/W880" + Object.keys(WORK).indexOf(n), doi: "https://doi.org/" + WORK[n].doi, cited_by_count: 2 };
            if (/\/works\/doi:/.test(u)) throw Object.assign(new Error("HTTP 404"), { status: 404 });   // one paper it does not have, as OpenAlex
            if (/filter=cites:/.test(u)) return { meta: { count: 2, next_cursor: null }, results: BOTH };
            if (/referenced_works/.test(u)) return { meta: {}, results: [WORK.lone, ...(late ? [late] : [])].map((w, i) => ({ id: "https://openalex.org/W99" + i, doi: "https://doi.org/" + w.doi, referenced_works: [] })) };
            return { meta: { count: 0, next_cursor: null }, results: [] };
        };
        http = /** @type {any} */ (Zotero.HTTP); real = http.request;
        http.request = async (_m, url, opts, ...rest) => {
            if (!/^https:\/\/api\.adsabs\.harvard\.edu\//.test(String(url))) return real.call(http, _m, url, opts, ...rest);
            asked.push(decodeURIComponent(String(url).replace(/\+/g, " ")));
            assert.strictEqual(opts.headers.Authorization, "Bearer " + key, "the key in the header");
            assert.isTrue(opts.anon, "no cookie");
            await wvT.sleep(30);   // fixed-wait: a network answer's delay
            const u = asked[asked.length - 1], docs = status !== 200 ? [] : /fl=bibcode,citation_count/.test(u) ? [{ bibcode: "2004Made", citation_count: u.includes(WORK.quiet.doi) ? 2 : total }]
                : /q=citations/.test(u) ? MORE : /fl=doi,reference/.test(u) ? [...(gone ? [] : [{ doi: [WORK.lone.doi], reference: ["2020Made....3", "2020Made....9"] }]), ...(late && u.includes(late.doi) ? [{ doi: [late.doi], reference: ["2020Made....9"] }] : [])]
                    : [...(gone ? [] : [{ ...X(3, 2016, "Shocks around a made up star", "10.5555/wv.2026.new1") }]), { ...X(9, 1991, WORK.star.title, WORK.star.doi) }];
            return { status, response: status === 200 ? { response: { numFound: docs.length, start: 0, docs } } : { error: "invented" }, getResponseHeader: (n) => (n === "X-RateLimit-Remaining" ? left : null) };
        };
    });

    after(async function () {
        if (http && real) http.request = real;
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        try { if (wv._wvConnNow()) wv._wvConnNow().win.close(); } catch (e) {}
        delete wv._wvPeopleGet;
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        Zotero.Prefs.set(AUTO, auto);
        wvT.key("ads", "");
        Zotero.Prefs.clear(TRIAL);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        await wvT.erase(...made.slice().reverse());
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("off: with a key typed, neither asked nor in Settings", async function () {
        // As the settings on trial: offered in a -dev.N or a branch's build, not in a beta nor a release; the hidden setting goes before.
        // Read off the version's name: a public beta has none of it (until 2026-12-28 another setting's default stood for this, and it is on there).
        assert.strictEqual(wv._wvAdsNow().there, /-/.test(wv._version) && !/-(beta|rc)\./.test(wv._version), "by itself, in this build, " + wv._version);
        assert.deepEqual(["1.4.0-dev.351", "1.4.0-join351.1", "1.4.0-beta.5", "1.4.0-rc.1", "1.4.0"].map((v) => wv._wvAdsNow(v).there), [true, true, false, false, false]);
        Zotero.Prefs.set(TRIAL, true);
        assert.isTrue(wv._wvAdsNow("1.4.0-beta.5").there, "the hidden setting");
        Zotero.Prefs.set(TRIAL, false);
        assert.isFalse(wv._wvAdsNow("1.4.0-dev.351").there, "and off by it");
        wvT.key("ads", KEY);
        Zotero.Prefs.set(AUTO, true);
        await show(items.star);
        await until(() => rows().length === 2 && /From OpenAlex/.test(kept()), "OpenAlex's two");
        assert.deepEqual(asked, []);
        wvT.key("ads", "");
    });

    it("on, without a key: silent, and the section says nothing of it", async function () {
        Zotero.Prefs.set(TRIAL, true);
        Zotero.Prefs.set(AUTO, true);
        start();
        await show(items.star);
        await until(() => rows().length === 2 && /From OpenAlex/.test(kept()), "OpenAlex's two");
        assert.deepEqual(asked, []);
        assert.notInclude(kept(), "SciX");
    });

    it("with a key: two requests for a paper in view, the works OpenAlex lacks in their places, the source named", async function () {
        wvT.key("ads", KEY);
        start();
        await show(items.star);
        await until(() => rows().length === 4, "two more: " + rows().length);
        assert.lengthOf(papers(), 1); assert.lengthOf(citing(), 1); assert.lengthOf(asked, 2);
        assert.isTrue(asked.every((u) => u.includes('"' + WORK.star.doi + '"')), "this paper alone");
        const text = rows().map((r) => bare(r.querySelector(".wv-refs-sec-text").textContent));
        assert.deepEqual(text.map((t) => ["Shocks", "Rims", "Preprints", "Dust"].findIndex((w) => t.includes(w))), [0, 1, 2, 3], "newest first: " + text);
        assert.include(text[3], "Dust 2 of an invented comet", "no tag of a formula");
        const tips = rows().map((r) => bare(r.getAttribute("title")));
        assert.deepEqual(tips.map((t) => /SciX \(NASA ADS\)/.test(t)), [true, false, false, true]);
        assert.include(kept(), "SciX (NASA ADS): 2 more (" + today() + ").");
        assert.strictEqual(wv._wvAdsNow().left, 4990);
        await shot(win, "citing");
    });

    it("kept in a folder of its own, OpenAlex's file without it; after a start nothing is asked again", async function () {
        await written();
        assert.lengthOf(await files(), 1, "one file");
        const online = PathUtils.join(PathUtils.parent(dir()), "online");
        for (const n of await files(online)) assert.notInclude(await IOUtils.readUTF8(PathUtils.join(online, n), { decompress: true }), "ads:", n);
        const text = await IOUtils.readUTF8(PathUtils.join(dir(), (await files())[0]), { decompress: true });
        assert.include(text, "ads:2020Made....3");
        assert.notInclude(text, KEY);
        start();
        await show(items.star);
        await until(() => rows().length === 4 && /2 more/.test(kept()), "the four, from the disk");
        assert.deepEqual(asked, []);
    });

    it("Ask Again asks both; what was there stays until then", async function () {
        const again = sec().querySelector(".wv-cb-kept .wv-cb-again");
        press(again);
        await until(() => papers().length === 1, "asked again");
        assert.lengthOf(rows(), 4);
        await until(() => citing().length === 1 && rows().length === 4 && /2 more/.test(kept()), "and there");
    });

    it("no more than OpenAlex: one request, no row, not asked again", async function () {
        start();
        await show(items.quiet);
        await until(() => papers().length === 1, "asked how many");
        await until(() => rows().length === 2 && /From OpenAlex/.test(kept()), "OpenAlex's two");
        for (let i = 0; i < 3; i++) await show(items.quiet);
        assert.lengthOf(asked, 1);
        assert.notInclude(kept(), "SciX");
    });

    it("a DOI that cannot be asked for, a backslash in it: as one SciX does not have, nothing asked, the section not left empty", async function () {
        const odd = article(W("Farrow", "Hollis", 2003, "Threads whose number has a backslash in it", "odd1\\2"));
        await odd.saveTx();
        made.push(odd);
        assert.match(wv._wvCbOnlineDoi(odd), /\\/, "it is still there");
        start();
        await win.ZoteroPane.selectItem(items.pad.id);
        await win.ZoteroPane.selectItem(odd.id);
        wv._wvCbSecRefreshAll();
        await until(() => sec() && !sec().hidden && sec().querySelector(".wv-cb-sec"), "shown until the answers");
        try { await det().scrollToPane(sec().dataset.pane, "instant"); } catch (e) {}
        wv._wvCbSecRefreshAll();
        await until(() => calls.length && !wv._wvCbShowOf(odd, []), "hidden once OpenAlex has none");
        assert.deepEqual(asked, []);
    });

    it("automatic requests off: a line to press asks it", async function () {
        Zotero.Prefs.set(AUTO, false);
        await wv._wvCbKeptForget();
        start();
        await show(items.star);
        await until(() => go(), "OpenAlex's line");
        press(go());
        await until(() => go() && go().getAttribute("data-wv-cb-online") === "ads", "then SciX's");
        assert.strictEqual(go().textContent, "Also ask SciX (NASA ADS)");
        assert.deepEqual(asked, []);
        press(go());
        await until(() => rows().length === 4 && !go(), "the four");
        Zotero.Prefs.set(AUTO, true);
    });

    it("a key typed in Settings, or taken out: the section on screen follows at once, without a restart", async function () {
        // As the field in Settings does (prefs/index.ts), the section in view all along: nothing here draws it again.
        const put = (k) => wv._wvKeyPut("ads", k), ads = () => go() && go().getAttribute("data-wv-cb-online") === "ads";
        try {
            Zotero.Prefs.set(AUTO, false);
            await put("");
            await wv._wvCbKeptForget();
            start();
            await show(items.star);
            await until(() => go(), "OpenAlex's line");
            press(go());
            await until(() => rows().length === 2 && !go(), "OpenAlex's two, and no more to ask");
            await put(KEY);
            await until(ads, "a key: SciX's line is there", 8000);
            await put("");
            await until(() => !go(), "no key: it is gone", 8000);
            Zotero.Prefs.set(AUTO, true);
            await until(() => rows().length === 2 && !go(), "as it was");
            assert.deepEqual(asked, []);
            await put(KEY);
            await until(() => rows().length === 4, "a key: asked by itself, the four", 8000);
            assert.lengthOf(asked, 2);
        }
        finally { Zotero.Prefs.set(AUTO, true); wvT.key("ads", KEY); }
    });

    it("a refused key: said, and nothing more is asked, for no other paper, until another key", async function () {
        await wv._wvCbKeptForget();
        start();
        status = 401;
        await show(items.star);
        await until(() => /refused your key/.test(kept()), "said");
        assert.lengthOf(asked, 1);
        await shot(win, "key");
        await show(items.quiet);
        await until(() => rows().length === 2 && /From OpenAlex/.test(kept()), "OpenAlex's two");
        assert.lengthOf(asked, 1);
        assert.deepEqual(await files(), [], "a refusal is not kept");
        status = 200;
        key = KEY + "b";
        wvT.key("ads", key);
        await show(items.quiet);
        await until(() => asked.length === 2, "another key: asked");
        assert.notInclude(kept(), "refused");
    });

    // ---- the one section and the window (adsconn359, the master 2026-12-27: with "one section" a user with a key got nothing from SciX) ----
    const now = () => wv._wvConnNow(), $ = (sel) => now().win.document.querySelector(sel), states = () => $('.wv-conn-states > [data-kind="citing"]:not([hidden])');
    /** The works of the round that SciX alone listed; the button under the list with these words. */
    const theirs = () => (now() && now().round ? now().round.base.order.map((i) => now().round.node(i)).filter((n) => n.raw && n.raw.co && n.raw.co.id.startsWith("ads:")) : []), button = (t) => states() && Array.from(states().querySelectorAll("button")).find((b) => b.textContent === t);
    const shut = async () => { if (now()) now().win.close(); await until(() => !now(), "closed"); };
    /** A PDF chosen in the main window, whose own Citing Papers asks too, for the paper it shows: for a PDF the section is hidden. (With
     *  nothing chosen it is not: the pane's other pages keep their size under the message, and the section counts as in view.) */
    const alone = async () => {
        const pdf = items.hub.getAttachments()[0], at = () => win.ZoteroPane.getSelectedItems(true);
        await win.ZoteroPane.selectItem(pdf);
        await until(() => at().length === 1 && at()[0] === pdf && sec() && sec().hidden, "a PDF chosen behind the window").catch((e) => { throw new Error(e.message + ": chosen " + at() + ", not " + pdf + "; the section " + (sec() ? (sec().hidden ? "hidden" : "shown") : "absent")); });
    };
    const open = async (what) => { assert.isOk(wv._wvConnOpen(win, what, "citing"), "a window"); await until(() => now() && now().map && now().round && now().round.whole, "its round", 60000); };

    it("the Connections section, its few rows: asked as Citing Papers does, once, for the paper in view; its works among the rows, SciX named; no more than OpenAlex: one request", async function () {
        const PREF = "weavero.itemPaneConnections", was = Zotero.Prefs.get(PREF), conn = () => det() && det().querySelector('item-pane-custom-section[data-pane$="weavero-connections"]');
        const kind = () => conn() && conn().querySelector('.wv-conn-kind[data-kind="citing"]'), count = () => bare(kind() && kind().querySelector(".wv-conn-count").textContent);
        const seen = async (it) => { await win.ZoteroPane.selectItem(items.pad.id); await win.ZoteroPane.selectItem(it.id); await until(() => { if (kind()) kind().scrollIntoView({ block: "center" }); return /Citing/.test(count()); }, "the line of citing papers"); };
        try {
            Zotero.Prefs.set(PREF, "one");
            await until(() => conn() && !sec(), "one section");
            await wv._wvCbKeptForget();
            start();
            await seen(items.star);
            await until(() => { kind().scrollIntoView({ block: "center" }); return count() === "4 Citing Papers"; }, "four").catch((e) => { throw new Error(e.message + ", not " + count() + "; asked " + asked.length + ", OpenAlex " + calls.length); });
            assert.lengthOf(papers(), 1); assert.lengthOf(citing(), 1); assert.lengthOf(asked, 2);
            assert.isTrue(asked.every((u) => u.includes('"' + WORK.star.doi + '"')), "this paper alone");
            const few = await until(() => { const l = Array.from(kind().querySelectorAll(".wv-refs-sec-row")); return l.length >= 3 && l; }, "its few rows"), first = few.find((r) => r.textContent.includes("Quennell") && /Shocks/.test(r.textContent));
            assert.isOk(first, "one of SciX's among them");
            assert.include(bare(first.getAttribute("title")), "SciX (NASA ADS)");
            for (let i = 0; i < 3; i++) wv._wvConnSecRefresh();
            await wvT.sleep(400);   // fixed-wait: long enough for a request, to see that none is made.
            assert.lengthOf(asked, 2, "drawn again, not asked again");
            await shot(win, "one-section");
            await seen(items.quiet);
            await until(() => asked.length === 3 && papers().length === 2, "the next paper: how many");
            await until(() => count() === "2 Citing Papers", "OpenAlex's two");
            assert.lengthOf(citing(), 1, "and no list");
        }
        finally {
            Zotero.Prefs.set(PREF, was);
            await until(() => sec() && !conn(), "the sections as they were");
        }
    });

    it("the Connections window: the same for the paper in the center; SciX's works on the map, named with the day, linked to their pages; Ask Again asks both", async function () {
        await alone();
        await wv._wvCbKeptForget();
        start();
        try {
            await open(items.star);
            await until(() => theirs().length === 2 && !now().busy, "two more", 60000).catch((e) => { throw new Error(e.message + ", not " + theirs().length + "; asked " + asked.length); });
            assert.lengthOf(papers(), 1); assert.lengthOf(citing(), 1);
            await until(() => states() && bare(states().textContent).includes("SciX (NASA ADS): 2 more (" + today() + ")."), "said under the list").catch((e) => { throw new Error(e.message + ", not " + bare(states() && states().textContent)); });
            const n = theirs().find((x) => x.raw.co.id === "ads:2020Made....3"), s = await until(() => now().map.state.scene.spots.find((x) => x.key === n.key), "on the map"), b = now().map.box.getBoundingClientRect(), w = now().win;
            now().map.box.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true, cancelable: true, clientX: b.left + s.x, clientY: b.top + s.y }));
            await until(() => !$(".wv-conn-tip").hidden, "the hover");
            assert.include(bare($(".wv-conn-tip").getAttribute("aria-label")), "Source: SciX (NASA ADS)");
            const urls = [];
            wv._launchURL = (u) => { urls.push(u); };
            try { wv._wvConnAct(n.key, "web", now().map.box); } finally { delete wv._launchURL; }
            assert.lengthOf(urls, 1);
            assert.match(urls[0], /^https:\/\/ui\.adsabs\.harvard\.edu\/abs\/2020Made/, "its page there");
            await shot(w, "window");
            asked = []; calls = [];
            (await until(() => button("Ask Again"), "Ask Again")).click();
            await until(() => papers().length === 1 && citing().length === 1 && calls.some((u) => /cites/.test(decodeURIComponent(u))), "both asked");
            await until(() => theirs().length === 2 && !now().busy, "and there");
        }
        finally { await shut(); }
    });

    it("several papers in the center: none of them is asked for", async function () {
        await alone();
        await wv._wvCbKeptForget();
        start();
        try {
            await open([items.star, items.quiet]);
            await until(() => calls.filter((u) => /cites:/.test(decodeURIComponent(u))).length === 2 && !now().busy, "OpenAlex asked about both", 60000);
            await wvT.sleep(600);   // fixed-wait: long enough for a request, to see that none is made.
            // The map asks for the lists of references of the papers without a PDF, several in a request (online-lists.ts): that alone may be asked.
            assert.deepEqual(asked.filter((u) => !/fl=doi,reference&|q=references\(/.test(u)), [], "SciX, who cites them");
        }
        finally { await shut(); }
    });

    it("the window with automatic requests off: SciX by a press, after OpenAlex's", async function () {
        await alone();
        Zotero.Prefs.set(AUTO, false);
        await wv._wvCbKeptForget();
        start();
        try {
            await open(items.star);
            (await until(() => states() && states().querySelector("button:not([disabled])"), "OpenAlex's press")).click();
            const press2 = await until(() => button("Also ask SciX (NASA ADS)"), "then SciX's");
            assert.lengthOf(papers(), 0);
            press2.click();
            await until(() => theirs().length === 2, "two more");
            await until(() => !button("Also ask SciX (NASA ADS)"), "nothing more to press");
            assert.lengthOf(papers(), 1);
        }
        finally { await shut(); Zotero.Prefs.set(AUTO, true); }
    });

    it("the map: the list OpenAlex does not have, by two requests, its source on the hover, kept", async function () {
        const now = () => wv._wvConnNow(), $ = (s) => now().win.document.querySelector(s), R = () => now().round;
        const at = () => R().base.order.find((i) => R().g.ids[i].includes(items.lone.id));
        await wv._wvCbKeptForget();
        start();
        const lists = () => asked.filter((u) => /fl=doi,reference|q=references/.test(u));
        assert.isOk(wv._wvConnOpen(win, items.hub), "a window");
        await until(() => now().map && R() && R().whole && !now().busy && R().read(at()), "the list counts", 60000);
        assert.strictEqual(R().from(at()), "ads");
        // Its list, then the names of the works in it; the star, on the map as well and without a PDF, may be asked for in another round.
        assert.lengthOf(lists().filter((u) => u.includes(WORK.lone.doi)), 2, lists().join("\n"));
        assert.isAtMost(lists().length, 4, "bounded");
        assert.isFalse(lists().some((u) => u.includes(WORK.hub.doi)), "a paper with a PDF: never");
        await until(() => !now().busy, "drawn");
        const tip = async () => { const w = now().win, b = now().map.box.getBoundingClientRect(), key = R().node(at()).key, s = now().map.state.scene.spots.find((x) => x.key === key); now().map.box.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true, cancelable: true, clientX: b.left + s.x, clientY: b.top + s.y })); await until(() => !$(".wv-conn-tip").hidden, "the hover"); return bare($(".wv-conn-tip").getAttribute("aria-label")); };
        assert.include(await tip(), "References from SciX (NASA ADS)");
        await shot(now().win, "map");
        now().win.close();
        await until(() => !now(), "closed");
        await written();
        assert.include(await files(), "lists.jsonlz4", "kept");
        start();
        assert.isOk(wv._wvConnOpen(win, items.hub), "again");
        await until(() => now().map && R() && R().whole && !now().busy && R().read(at()), "from the disk", 60000);
        assert.lengthOf(lists(), 0);
        now().win.close();
        await until(() => !now(), "closed");
    });

    it("Remove Built Data: its lists are forgotten in memory too, and the next answer does not write them again", async function () {
        const now = () => wv._wvConnNow(), R = () => now().round, file = PathUtils.join(dir(), "lists.jsonlz4"), text = () => IOUtils.readUTF8(file, { decompress: true });
        assert.include(await text(), "2020Made....3", "fixture: LONE's list, on the disk and in memory");
        // The run's own steps (sdt-build.ts _wvSbCleanRun), for this folder alone.
        const free = await wv._wvCbReset();
        await written();
        await IOUtils.remove(dir(), { recursive: true, ignoreAbsent: true });
        free();
        // From now on SciX has no list of LONE: what the file says of it can only be what was removed.
        gone = true;
        late = W("Yarrow", "Farrow", 2002, "Sand that sings on a made up planet", "late1");
        items.late = article(late);
        items.hub2 = article(W("Farrow", "Brissac", 2015, "Songs of the sand on made up planets", "sxhub2"));
        for (const it of [items.late, items.hub2]) { await it.saveTx(); made.push(it); }
        Object.assign(WORK, { late, pad3: W("Hollis", "Dunmore", 1983, "Grains that one paper alone prints", "sxpad3"), pad4: W("Eskelund", "Yarrow", 1972, "Dunes that one paper alone prints", "sxpad4") });
        await withPDF(items.hub2, ["late", "pad3", "pad4"]);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        asked = [];
        assert.isOk(wv._wvConnOpen(win, items.hub2), "a window");
        const at = () => R().base.order.find((i) => R().g.ids[i].includes(items.late.id));
        await until(() => now().map && R() && R().whole && !now().busy && R().read(at()), "another paper's list", 60000);
        assert.strictEqual(R().from(at()), "ads");
        assert.isTrue(asked.some((u) => /fl=doi,reference/.test(u) && u.includes(late.doi)), "asked");
        now().win.close();
        await until(() => !now(), "closed");
        await written();
        assert.include(await text(), late.doi, "the new one is kept");
        assert.notInclude(await text(), "2020Made....3", "the removed one is not back");
    });

    // Where its key is, with the two others: prefs-keys.spec.js.
    it("Settings: its line, the tick greyed without a key, what is left today", async function () {
        const FOLDS = [BR + "_prefsOpenG5", BR + "_prefsOpenG11"], saved = FOLDS.map((p) => (Services.prefs.prefHasUserValue(p) ? Services.prefs.getStringPref(p) : null));
        try {
            for (const there of [false, true]) {
                Zotero.Prefs.set(TRIAL, there);
                Services.prefs.setStringPref(FOLDS[1], "@A,@B,g11-sources");
                pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
                const id = await until(() => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k)), "Weavero's pane");
                const doc = pw.document, q = (s) => doc.querySelector(s);
                await pw.Zotero_Preferences.navigateToPane(id);
                await until(() => q(".wv-pane[data-wv-fold-ready]"), "the folds bound");
                const g = doc.getElementById("wv-g5-literature");
                if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-collapse-arrow").click();
                const s = q('.wv-g11[data-wv-head="g11-sources"]');
                if (s.classList.contains("wv-sub-collapsed")) s.querySelector(":scope > label").click();
                await until(() => q("#wv-src-n-openalex").getBoundingClientRect().height > 0, "Data Sources open");
                const high = () => q("#wv-src-n-ads").getBoundingClientRect().height;
                if (!there) { assert.strictEqual(high(), 0, "not offered"); assert.strictEqual(q("#wv-ads-key").getBoundingClientRect().height, 0); }
                else {
                    await until(() => high() > 0 && /left/.test(q("#wv-src-n-ads").parentElement.querySelector(".wv-src-today").textContent), "its line");
                    assert.strictEqual(q("#wv-src-n-ads").textContent, "SciX (NASA ADS)");
                    assert.match(bare(q("#wv-src-n-ads").parentElement.querySelector(".wv-src-today").textContent), /^\d+ today, 4,?990 left$/);
                    assert.isFalse(q("#wv-src-c-ads").disabled || q("#wv-src-c-ads").getAttribute("disabled") === "true", "a key is there");
                    assert.strictEqual(q("#wv-ads-key").type, "password", "masked");
                    q("#wv-src-n-ads").scrollIntoView({ block: "center" });
                    await shot(pw, "settings");
                    wvT.key("ads", "");
                    await until(() => q("#wv-src-c-ads").getAttribute("disabled") === "true", "greyed without one");
                    await shot(pw, "settings-nokey");
                }
                pw.close();
                await wvT.waitFor(() => !Services.wm.getEnumerator("zotero:pref").hasMoreElements() || null, 8000, 50);
            }
        }
        finally { FOLDS.forEach((p, i) => { if (saved[i] === null) Services.prefs.clearUserPref(p); else Services.prefs.setStringPref(p, saved[i]); }); }
    });
});
