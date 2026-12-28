/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// "Why relevant", a line per reason to be read at a glance (whyrel140, MJT 2026-12-22 15:49: "This should be
// better structured so that it can be read faster and find the useful information at a glance"; src/modules/feeds.ts
// _wvFdWhyHead and _wvFdWhyBuild, src/lib/feed-why.ts): one header line enough alone, then what the reason names first, its kind in one column after it, a line as
// long as its part of the weight; what it names leads somewhere where a way exists; many names on one line, "+N".
//
// The section is drawn into a box of a chosen width, from scores written by hand (synthetic names): nothing is
// scored, no page is opened (the ways out are stubbed on the instance).

describe("Weavero — Why relevant at a glance: a line per reason (whyrel140)", function () {
    this.timeout(120000);
    let wv, win, doc, feed, FI, NEAR, person, recs0, pane = null, body = null;
    const stubs = [];
    const FOLD = "weavero.feedsWhyFolded";
    const X = "http://www.w3.org/1999/xhtml";
    const FOLLOWED = ["Sandvik, Ingrid T.", "Oduya, Chidi", "Vandenbroucke, Marguerite", "Papadimitriou, Alexandros"];
    const CREATORS = [["Sandvik", "Ingrid T."], ["Oduya", "Chidi"], ["Vandenbroucke", "Marguerite"], ["Papadimitriou", "Alexandros"], ["Wvwhyauthor", "Min Si"],
        ["奎", "艾达"], ["奎", "满"]];

    const stub = (name, fn) => { wvT.method(name); wv[name] = fn; stubs.push(name); };
    const row = (k) => body.querySelector(".wv-fd-reason[data-wv-fd-kind='" + k + "']");
    const names = (k) => [...row(k).querySelectorAll(".wv-fd-nm")].filter((n) => !n.hidden).map((n) => n.textContent);
    const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));

    /** The section of FI with these reasons, in a box of `width` px of text. */
    function draw(reasons, width, more) {
        undraw();
        wv._wvFdRecs.set(FI.id, Object.assign({ g: "why", score: 71, inLib: false, libIDs: [], reasons, rel: [NEAR.id] }, more || {}));
        pane = doc.createElementNS(X, "div");
        pane.style.cssText = "position: fixed; top: 0; left: 0; width: " + width + "px; font-size: 13px;";
        body = doc.createElementNS(X, "div");
        pane.appendChild(body);
        doc.documentElement.appendChild(pane);
        wv._wvFdSecInit({ body, doc, refresh: () => {} });
        wv._wvFdSecBuild(body, doc, FI);
    }
    function undraw() {
        if (!pane) return;
        wv._wvFdSecDestroy({ body });
        pane.remove();
        pane = body = null;
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvFdSecBuild", "_wvFdSecInit", "_wvFdSecDestroy", "_wvFdWhyBuild", "_wvFdWhyFit"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        NEAR = await wvT.createItem("journalArticle", { title: "WV-TEST why: air films beneath a drop", date: "2019" });
        NEAR.setCreators([{ creatorType: "author", lastName: "Wvwhyauthor", firstName: "Min Si" }]);
        await NEAR.saveTx();
        feed = new Zotero.Feed();
        Object.assign(feed, { name: "WV-TEST why feed", description: "", url: "https://wv-why.invalid/" + Zotero.Utilities.randomString() + ".xml",
            refreshInterval: 1440, cleanupReadAfter: 60, cleanupUnreadAfter: 90 });
        await feed.saveTx();
        FI = new Zotero.FeedItem("journalArticle");
        FI.libraryID = feed.libraryID;
        FI.guid = "wv-why-" + Zotero.Utilities.randomString();
        FI.setField("title", "WV-TEST why: a feed item");
        FI.setCreators(CREATORS.map(([lastName, firstName]) => ({ creatorType: "author", lastName, firstName })));
        // Read from the start: Zotero marks a selected unread feed item read 1 s later (zoteroPane.js startItemReadTimeout ->
        // FeedItem#toggleRead -> saveTx), and the end of that save reads the authors again: the one a case had just added was
        // gone, its name plain text (final325, 2026-12-24). A read item makes that timer return at once (feeds-graphical.spec.js).
        FI.isRead = true;
        await FI.saveTx();
        await wv._wvPeopleLoad();
        person = await wv._wvPeopleCreate("Sandvik", "Ingrid T.", { followed: true });
        recs0 = wv._wvFdRecs;
        wv._wvFdRecs = new Map(recs0 || []);
    });

    afterEach(function () {
        undraw();
        for (const n of stubs.splice(0)) delete wv[n];
        Zotero.Prefs.clear(FOLD);
    });

    after(async function () {
        wv._wvFdRecs = recs0;
        try { if (person) await wv._wvPeopleRemove(person.id); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        await wvT.erase(NEAR);
    });

    /** @returns {any[]} */
    const FOUR = () => [
        { k: "followed", w: 40, names: [FOLLOWED[0]] }, { k: "author", w: 30, names: ["Min Si Wvwhyauthor"] },
        { k: "lib", w: 20, n: 9, id: NEAR.id, s: 0.3 }, { k: "journal", w: 10, name: "Journal of Test Fluid Mechanics", n: 1764 },
    ];

    it("each line says what, then its kind; the kinds share one left edge; the score is a number of its own", function () {
        draw(FOUR(), 306);
        const rows = [...body.querySelectorAll(".wv-fd-reason")];
        const said = rows.map((r) => [r.querySelector(".wv-fd-val").textContent, r.querySelector(".wv-fd-kind").textContent]);
        assert.deepEqual(said, [["Sandvik, Ingrid T.", "Followed"], ["Min Si Wvwhyauthor", "In your libraries"], ["Very close", "Paper you have"],
            ["Journal of Test Fluid Mechanics", "1,764 papers"]]);
        const left = (sel) => rows.map((r) => Math.round(r.querySelector(sel).getBoundingClientRect().left * 2) / 2);
        for (const sel of [".wv-fd-ric", ".wv-fd-val", ".wv-fd-kind"]) assert.equal(new Set(left(sel)).size, 1, sel + " in one column: " + left(sel));
        const lh = rows.map((r) => Math.round(r.getBoundingClientRect().height));
        assert.isAtMost(Math.max(...lh), 26, "one line each: " + lh);
        assert.equal(body.querySelector(".wv-fd-score").textContent, "71");
        // The first and the second (at least half as much) stand out.
        assert.deepEqual(rows.map((r) => win.getComputedStyle(r.querySelector(".wv-fd-val")).fontWeight), ["600", "600", "400", "400"]);
    });

    // The related papers' titles as Zotero draws them (whytitle141): the feeds' pane and the researcher's pane are one code.
    it("a related paper's title: <i> and <sub> drawn, never written; a plain \"<\" as it is; the tooltips without tags", async function () {
        const MARKED = "WV-TEST why: rings, <i>rims</i> and H<sub>2</sub>O splashes", PLAIN = "WV-TEST why: impact at Re < 1 and We > 5";
        const marked = await wvT.createItem("journalArticle", { title: MARKED, date: "2020" }), plain = await wvT.createItem("journalArticle", { title: PLAIN, date: "2021" });
        try {
            const reasons = [{ k: "lib", w: 20, n: 9, id: marked.id, s: 0.3 }], more = { rel: [marked.id, plain.id] };
            const check = (where) => {
                const text = (it) => body.querySelector(".wv-fd-row[data-wv-fd-item='" + it.id + "'] .wv-fd-text");
                const m = text(marked), p = text(plain);
                assert.equal(m.querySelector(".wv-ref-who").textContent, "2020", where + ": as every list draws a paper (modules/ref-line.ts)");
                assert.equal(m.querySelector(".wv-ref-title").textContent, "WV-TEST why: rings, rims and H2O splashes", where);
                assert.equal(m.querySelector("i").textContent, "rims", where);
                assert.equal(m.querySelector("sub").textContent, "2", where);
                assert.equal(win.getComputedStyle(m.querySelector("i")).fontStyle, "italic", where);
                assert.equal(p.querySelector(".wv-ref-title").textContent, PLAIN, where);
                assert.isNull(p.querySelector("i, sub"), where);
                assert.include(row("lib").title, "WV-TEST why: rings, rims and H2O splashes", where + ": the reason's tooltip");
                for (const el of body.querySelectorAll("*")) for (const at of ["title", "aria-label"]) assert.notMatch(el.getAttribute(at) || "", /<\/?(i|sub)>/, where + ": " + at);
                // Two lines at the most, cut by the width.
                assert.isAtMost(m.querySelector(".wv-ref-what").getBoundingClientRect().height, 2 * parseFloat(win.getComputedStyle(m).lineHeight || "20") + 4, where);
            };
            draw(reasons, 200, more);
            check("the feeds' pane");
            body.textContent = "";
            wv._wvFdWhyDraw(body, doc, { id: "p:wv-test", title: "WV-TEST why: a paper", abs: "", creators: [], ctx: null }, wv._wvFdRecs.get(FI.id));
            check("the researcher's pane");
        }
        finally { undraw(); await wvT.erase(marked, plain); }
    });

    // A paper of yours in a group whose items are not loaded yet (small142): Zotero.Items.get throws for it. Its row never
    // came, and none of the papers after it had its closeness -- they lost their numbers and their order.
    it("a related paper in a library not loaded yet: the others keep their closeness; it comes with its own once loaded", async function () {
        const I = /** @type {any} */ (Zotero.Items), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
        const lib = /** @type {any} */ (Zotero.Libraries.get(Zotero.Libraries.userLibraryID));
        const far = await wvT.createItem("journalArticle", { title: "WV-TEST why: quokka zebrafish", abstractNote: "quokka zebrafish lanterns", date: "2018" });
        const close = await wvT.createItem("journalArticle", { title: "WV-TEST why: splash rims", abstractNote: "splash rims feed droplets", date: "2020" });
        const hadGet = own(I, "get"), get = I.get, hadWait = own(lib, "waitForDataLoad"), wait = lib.waitForDataLoad, ix = wv._wvFdIx;
        /** @type {() => void} */ let load = () => {};
        const gate = new Promise((res) => { load = () => res(undefined); });
        let loaded = false, asked = 0;
        const rows = () => [...body.querySelectorAll(".wv-fd-row")].map((r) => [Number(r.getAttribute("data-wv-fd-item")), r.querySelector(".wv-fd-relscore") ? Number(r.querySelector(".wv-fd-relscore").textContent) : null]);
        try {
            // An index of a few papers, enough to weigh the words.
            wv._wvFdIx = { corpus: { n: 10, minDf: 1, df: new Map(["splash", "rim", "rims", "feed", "droplet", "droplets"].map((w) => /** @type {[string, number]} */ ([w, 2]))), defIdf: 2, limit: 10, ids: [], vecs: [] } };
            const paper = { id: "p:wv-far", title: "splash rims feed", abs: "droplets", creators: [], ctx: null };
            const rec = { g: "why", score: 71, inLib: false, libIDs: [], reasons: [], rel: [far.id, NEAR.id, close.id] };
            const numbers = () => { body.textContent = ""; wv._wvFdWhyDraw(body, doc, paper, rec); return rows(); };
            draw([], 306);
            const all = numbers();
            assert.equal(all.length, 3, "fixture: three related papers: " + JSON.stringify(all));
            assert.equal(all[0][0], close.id, "fixture: the closest first");
            assert.isAbove(Number(all[0][1]), 0, "fixture: with its closeness");
            I.get = function (ids) {
                if (!loaded && (Array.isArray(ids) ? ids : [ids]).some((x) => Number(x) === far.id)) throw new (/** @type {any} */ (Zotero)).Exception.UnloadedDataException("Item " + far.id + " not yet loaded");
                return get.apply(this, arguments);
            };
            lib.waitForDataLoad = async function () { asked++; await gate; loaded = true; };
            assert.deepEqual(numbers(), all.filter((x) => x[0] !== far.id), "meanwhile: the others, in their order, with their numbers");
            assert.equal(asked, 1, "its library is asked for, once");
            load();
            assert.isOk(await wvT.waitFor(() => rows().length === 3 || null, 5000, 20), "it comes once its library is loaded: " + JSON.stringify(rows()));
            assert.deepEqual(rows(), all, "as if it had been there from the start");
        }
        finally {
            loaded = true; load();
            if (hadGet) I.get = get; else delete I.get;
            if (hadWait) lib.waitForDataLoad = wait; else delete lib.waitForDataLoad;
            wv._wvFdIx = ix;
            undraw();
            await wvT.erase(far, close);
        }
    });

    it("how much each reason counts: a line in proportion, words in the tooltip, no number", function () {
        draw(FOUR(), 306);
        const w = (k) => row(k).querySelector(".wv-fd-bar > span").getBoundingClientRect().width / row(k).querySelector(".wv-fd-bar").getBoundingClientRect().width;
        for (const [k, share] of [["followed", 0.4], ["author", 0.3], ["lib", 0.2], ["journal", 0.1]]) assert.approximately(w(String(k)), Number(share), 0.02, String(k));
        assert.equal(row("followed").title, "Followed author: Sandvik, Ingrid T.\nCounts most in the score");
        assert.include(row("journal").title, "Counts a little in the score");
    });

    it("a scored feed's own words stay text, apart, and Weavero's lines claim no part of its score", function () {
        draw([{ k: "radar", w: 1e6, t: "cites 3 of your papers" }, { k: "author", w: 9, names: ["Min Si Wvwhyauthor"] }], 306);
        const own = row("radar");
        assert.equal(own.textContent, "cites 3 of your papers");
        assert.equal(win.getComputedStyle(own).fontStyle, "italic");
        assert.isNull(own.closest(".wv-fd-reasons"), "not among the lines");
        assert.isNull(body.querySelector(".wv-fd-bar"), "no bar");
        assert.equal(row("author").title, "Authors in your libraries: Min Si Wvwhyauthor");
    });

    it("many names: what fits, then +N, which opens in place and closes again; a wider pane shows more", async function () {
        draw([{ k: "followed", w: 70, names: FOLLOWED.slice() }], 236);
        const all = ["Sandvik", "Oduya", "Vandenbroucke", "Papadimitriou"];
        const n = names("followed").length;
        assert.isAtLeast(n, 1);
        assert.isBelow(n, 4, "not all of them in 236 px");
        const more = row("followed").querySelector(".wv-fd-more");
        assert.equal(more.textContent, "+" + (4 - n));
        const h = row("followed").getBoundingClientRect().height;
        click(more);
        assert.deepEqual(names("followed"), all, "all, in place");
        assert.isAbove(row("followed").getBoundingClientRect().height, h, "on more lines");
        assert.equal(more.getAttribute("aria-expanded"), "true");
        click(more);
        assert.equal(names("followed").length, n, "closed again");
        pane.style.width = "600px";
        assert.ok(await wvT.waitFor(() => names("followed").length === 4 && more.hidden, 5000, 50), "all fit in a wide pane: " + names("followed"));
        pane.style.width = "236px";
        assert.ok(await wvT.waitFor(() => names("followed").length === n && !more.hidden, 5000, 50), "and fewer again: " + names("followed"));
    });

    it("names in Chinese characters: whole, the family name first, in the line and in its tooltip (hanrev141b)", function () {
        // As a researcher's record is named; as a score kept from before 1.4.0 has an author's name.
        draw([{ k: "followed", w: 40, names: ["奎, 艾达", "奎, 满", FOLLOWED[1]] }, { k: "author", w: 30, names: ["满 奎"] }], 600);
        assert.deepEqual(names("followed"), ["奎艾达", "奎满", "Oduya"]);
        assert.include(row("followed").title, ": 奎艾达, 奎满, " + FOLLOWED[1]);
        assert.deepEqual(names("author"), ["奎满"]);
        assert.include(row("author").title, ": 奎满");
        const nm = row("author").querySelector(".wv-fd-nm");
        assert.match(nm.title, /^奎满\n/, "the name's own tooltip");
        // The narrowest pane: never the family name alone.
        draw([{ k: "author", w: 30, names: ["奎艾达"] }], 150);
        assert.deepEqual(names("author"), ["奎艾达"]);
    });

    const head = () => body.querySelector(".wv-fd-head");
    const icons = () => [...head().querySelectorAll(".wv-fd-icons > .wv-fd-ric")];
    const NINE = () => FOUR().concat([
        { k: "own", w: 9, id: NEAR.id, s: 0.4 }, { k: "watched", w: 8, q: ["Air films"] }, { k: "alert", w: 7, q: ["leidenfrost"] },
        { k: "cited", w: 6, names: ["Oduya, Chidi"] }, { k: "watchedNear", w: 5, id: NEAR.id, s: 0.3 },
    ]);

    it("the header: one line, the score, the reasons by their icons (5 at most, then +N), each said in its tooltip", function () {
        for (const w of [236, 306, 600]) {
            draw(FOUR(), w, { inLib: true });
            const h = head().getBoundingClientRect();
            assert.isAtMost(h.height, 24, "one line at " + w);
            const mid = [...head().children].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; });
            assert.isAtMost(Math.max(...mid) - Math.min(...mid), 1.5, "all on it at " + w + ": " + mid);
            assert.isAtMost(head().scrollWidth, head().clientWidth, "it all fits at " + w);
            assert.isAtLeast(head().querySelector(".wv-fd-meter").getBoundingClientRect().width, 24, "the bar is a bar at " + w);
        }
        assert.equal(icons().length, 4);
        assert.isNull(head().querySelector(".wv-fd-iconsmore"));
        assert.deepEqual(icons().map((e) => e.title), ["followed", "author", "lib", "journal"].map((k) => row(k).title), "as the lines below");
        draw(NINE(), 236, { inLib: true });
        assert.equal(icons().length, 5);
        const more = head().querySelector(".wv-fd-iconsmore");
        assert.equal(more.textContent, "+4");
        assert.equal(more.title.split("\n").length, 4, "the four others: " + more.title);
        assert.isAtMost(head().scrollWidth, head().clientWidth, "nine reasons fit too");
        const bar = head().querySelector(".wv-fd-meter").getBoundingClientRect().width;
        assert.isTrue(bar === 0 || bar >= 16, "a bar, or none: never a dot (" + bar + " px)");
        const twisty = head().querySelector(".wv-fd-twisty");
        assert.equal(twisty.getAttribute("aria-label"), "Relevance 71, 9 reasons");
        for (const sel of [".wv-fd-score", ".wv-fd-meter", ".wv-fd-icons"]) assert.equal(head().querySelector(sel).getAttribute("aria-hidden"), "true", sel + " said once");
        draw([FOUR()[0]], 306);
        assert.equal(head().querySelector(".wv-fd-twisty").getAttribute("aria-label"), "Relevance 71, 1 reason");
    });

    it("\"Already in your library\": whole with room, its icon alone without, named either way", async function () {
        draw(FOUR(), 600, { inLib: true });
        const inl = head().querySelector(".wv-fd-inlibline"), t = inl.querySelector(":scope > span:last-child");
        assert.isAbove(t.getClientRects().length, 0, "read in a wide pane");
        pane.style.width = "236px";
        assert.ok(await wvT.waitFor(() => !t.getClientRects().length, 5000, 50), "its icon alone in a narrow one");
        assert.isAbove(inl.getBoundingClientRect().width, 8, "the icon stays");
        assert.equal(inl.getAttribute("aria-label"), t.textContent);
        draw(FOUR(), 600);
        assert.equal(head().querySelector(".wv-fd-inlibline").getClientRects().length, 0, "nothing when it is not there");
    });

    it("the header folds the lines, from the line or its twisty, in every pane, and for the next item", function () {
        draw(FOUR(), 306);
        const shown = () => row("followed").getClientRects().length > 0;
        const twisty = () => head().querySelector(".wv-fd-twisty");
        assert.isTrue(shown(), "open at first");
        assert.equal(twisty().getAttribute("aria-expanded"), "true");
        click(head().querySelector(".wv-fd-score"));
        assert.isFalse(shown());
        assert.equal(twisty().getAttribute("aria-expanded"), "false");
        assert.isAbove(head().getClientRects().length, 0, "the header stays");
        draw(FOUR(), 306);
        assert.isFalse(shown(), "remembered");
        click(twisty());
        assert.isTrue(shown());
        assert.equal(row("followed").querySelector(".wv-fd-nm").textContent, "Sandvik, Ingrid T.", "the names fitted once shown");
        draw(FOUR(), 306);
        assert.isTrue(shown(), "remembered too");
    });

    it("the ⓘ opens the guide's section, and folds nothing", function () {
        const urls = [];
        stub("_launchURL", (u) => { urls.push(u); });
        draw(FOUR(), 306);
        const guide = head().querySelector("button.wv-fd-doc");
        assert.equal(guide.title, "How the relevance is computed: open the online guide");
        assert.equal(guide.getAttribute("aria-label"), guide.title);
        click(guide);
        assert.deepEqual(urls, ["https://mjthoraval.github.io/Weavero/features/feeds#why-relevant"]);
        assert.equal(head().querySelector(".wv-fd-twisty").getAttribute("aria-expanded"), "true");
    });

    it("one name in a narrowing pane: whole, its initials, the surname, and only then cut", async function () {
        draw([{ k: "followed", w: 70, names: [FOLLOWED[0]] }, { k: "alert", w: 30, q: ["leidenfrost"] }], 306);
        const el = row("followed").querySelector(".wv-fd-nm"), val = el.parentElement;
        assert.equal(el.textContent, "Sandvik, Ingrid T.");
        const seen = [];
        for (let w = 306; w >= 120; w -= 6) {
            pane.style.width = w + "px";
            wv._wvFdWhyFit(body.querySelector(".wv-fd-sec"));
            if (seen[seen.length - 1] !== el.textContent) seen.push(el.textContent);
            if (el.textContent !== "Sandvik") assert.isAtMost(el.scrollWidth, val.clientWidth + 1, w + " px: not cut: " + el.textContent);
        }
        assert.deepEqual(seen, ["Sandvik, Ingrid T.", "Sandvik, I. T.", "Sandvik"]);
        pane.style.width = "306px";
        assert.ok(await wvT.waitFor(() => el.textContent === "Sandvik, Ingrid T.", 5000, 50), "whole again with room");
        assert.include(row("followed").title, "Sandvik, Ingrid T.", "whole in the tooltip");
    });

    it("a close paper: the tooltip names it; no row below, no way to it", function () {
        draw(FOUR(), 306);
        const T = "WV-TEST why: air films beneath a drop";
        assert.equal(row("lib").title, "Very close to a paper in your libraries\n" + T + "\nCounts a lot in the score");
        assert.include(row("lib").querySelector(".wv-fd-go").title, T);
        draw(FOUR(), 306, { rel: [] });
        assert.isNull(row("lib").querySelector(".wv-fd-go"));
        assert.include(row("lib").title, T);
    });

    // Zotero's accent blue is one colour for both themes: 2.2:1 on its own dark tint (WCAG asks 4.5 of text, 3 of a mark).
    it("light and dark: the bars at 3:1 on their box, the tags' text at 4.5:1", async function () {
        const P = "ui.systemUsesDarkTheme", had = Services.prefs.prefHasUserValue(P) ? Services.prefs.getIntPref(P) : null;
        const parse = (c) => { const v = (c.match(/[\d.]+/g) || []).map(Number); return v.length === 3 ? [...v, 1] : v; };
        const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
        /** The colour seen behind `el`'s content: its grounds, laid one on the other up to the opaque pane. */
        const ground = (el) => {
            const up = [];
            for (let e = el; e; e = e.parentElement) { const c = parse(win.getComputedStyle(e).backgroundColor); up.push(c); if (c[3] === 1) break; }
            return up.reverse().reduce((under, c) => under.map((u, i) => c[i] * c[3] + u * (1 - c[3])), [0, 0, 0]);
        };
        /** @type {[string, string, number][]} */
        const MARKS = [["score", ".wv-fd-meter", 3], ["weight", ".wv-fd-bar", 3], ["tag", ".wv-fd-reltag", 4.5]];
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(P, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), "theme " + dark);
                draw(FOUR(), 306);
                pane.style.background = "var(--material-sidepane)";
                assert.equal(parse(win.getComputedStyle(pane).backgroundColor)[3], 1, "an opaque pane to measure on");
                const got = {};
                for (const [n, sel, min] of MARKS) {
                    const el = body.querySelector(sel);
                    assert.ok(el, n + " is drawn");
                    got[n] = n === "tag" ? ratio(parse(win.getComputedStyle(el).color).slice(0, 3), ground(el)) : ratio(ground(el.firstElementChild), ground(el.parentElement));
                    assert.isAtLeast(got[n], min, (dark ? "dark " : "light ") + n);
                }
                Zotero.debug("[wv-test] feeds-why contrast " + (dark ? "dark " : "light ") + JSON.stringify(got));
            }
        }
        finally {
            if (had === null) Services.prefs.clearUserPref(P); else Services.prefs.setIntPref(P, had);
        }
    });

    it("nothing widens the pane, however long the names", function () {
        const long = "Proceedings of the Imaginary Society: Mathematical, Physical and Engineering Sciences, Series A";
        draw([{ k: "alert", w: 50, q: ["\"" + long + "\"", "leidenfrost"] }, { k: "followed", w: 40, names: FOLLOWED.slice() }, { k: "journal", w: 9, name: long, n: 312 }], 180, { inLib: true });
        const edge = pane.getBoundingClientRect().right + 0.5;
        const out = [...body.querySelectorAll(".wv-fd-summary, .wv-fd-summary *")].filter((e) => !e.hidden && e.getBoundingClientRect().right > edge && !e.closest("svg"));
        assert.deepEqual(out.map((e) => e.className), [], "nothing past the pane's edge");
        pane.style.width = "min-content";
        assert.isAtMost(body.querySelector(".wv-fd-sec").getBoundingClientRect().width, 1, "no width of its own");
    });

    // Review of 26 Dec 2026, J20: the names come from an index of every library, and one paper not loaded stopped the click.
    it("an author's papers, one of them in a group not opened yet: My Library's are selected, else the group's", async function () {
        const I = /** @type {any} */ (Zotero.Items), had = ["get", "getLibraryAndKeyFromID"].map((k) => [k, Object.prototype.hasOwnProperty.call(I, k), I[k]]);
        const FAR = 987654321, LIB = 987654, calls = [];
        let ids = [NEAR.id, FAR];
        stub("_wvPeopleItemsByName", async () => ids);
        stub("_wvPeopleWtShowInLib", async (_w, list) => { calls.push(list); return true; });
        I.get = function (x) {
            if (Number(x) === FAR) throw new (/** @type {any} */ (Zotero).Exception.UnloadedDataException)("Item " + FAR + " not yet loaded");
            return had[0][2].apply(this, arguments);
        };
        I.getLibraryAndKeyFromID = function (x) { return Number(x) === FAR ? { libraryID: LIB, key: "WVFARAWY" } : had[1][2].apply(this, arguments); };
        try {
            draw([{ k: "author", w: 30, names: ["Min Si Wvwhyauthor"] }], 306);
            click(row("author").querySelector(".wv-fd-go"));
            assert.ok(await wvT.waitFor(() => calls.length === 1, 5000, 30), "the click selects");
            assert.deepEqual(calls[0], [NEAR.id]);
            ids = [FAR];
            click(row("author").querySelector(".wv-fd-go"));
            assert.ok(await wvT.waitFor(() => calls.length === 2, 5000, 30), "only in the group: selected there");
            assert.deepEqual(calls[1], [FAR]);
        }
        finally { for (const [k, own, was] of had) { if (own) I[k] = was; else delete I[k]; } }
    });

    it("what a reason names leads to it: the page, the papers, the related row, the alerts; a journal is plain text", async function () {
        const calls = [];
        stub("_wvPeopleTabOpen", (w, o) => { calls.push(["page", w === win, o.personID]); });
        stub("_wvPeopleWtShowInLib", async (w, ids) => { calls.push(["papers", w === win, ids]); return true; });
        stub("_wvFdAlertsOpen", (w) => { calls.push(["alerts", w === win]); return null; });
        draw(FOUR().concat([{ k: "alert", w: 8, q: ["leidenfrost"] }, { k: "cited", w: 7, names: ["Oduya, Chidi"] }]), 306);
        const go = (k) => row(k).querySelector(".wv-fd-go");
        click(go("followed"));
        click(go("author"));
        assert.ok(await wvT.waitFor(() => calls.length === 2, 10000, 50), "two ways taken: " + JSON.stringify(calls));
        assert.deepEqual(calls, [["page", true, person.id], ["papers", true, [NEAR.id]]]);
        go("alert").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.deepEqual(calls[2], ["alerts", true], "by the keyboard too");
        const rel = body.querySelector(".wv-fd-row[data-wv-fd-item='" + NEAR.id + "']");
        assert.isFalse(rel.classList.contains("wv-fd-lit"));
        click(go("lib"));
        assert.isTrue(rel.classList.contains("wv-fd-lit"), "the related paper lit");
        assert.isNull(go("journal"), "no way to a journal's papers");
        assert.isNull(go("cited"), "not in Researchers: plain text");
        for (const a of body.querySelectorAll(".wv-fd-go")) assert.deepEqual([a.getAttribute("role"), a.getAttribute("tabindex")], ["link", "0"], a.textContent);
    });

    it("a followed name two researchers fit opens the followed one (rev-feeds 7)", async function () {
        const two = [];
        const was = FI.getCreators();
        try {
            two.push(await wv._wvPeopleCreate("Wvwhytwin", "Jamis"));
            two.push(await wv._wvPeopleCreate("Wvwhytwin", "John", { followed: true }));
            FI.setCreators(was.concat([{ creatorType: "author", lastName: "Wvwhytwin", firstName: "J." }]));
            await FI.saveTx();
            assert.equal(FI.getCreators().at(-1).lastName, "Wvwhytwin", "fixture: the paper keeps its new author");
            assert.equal(wv._wvPeopleFindByName("Wvwhytwin", "J.")[0].rec.id, two[0].id, "fixture: the other one is found first");
            const calls = [];
            stub("_wvPeopleTabOpen", (_w, o) => { calls.push(o.personID); });
            draw([{ k: "followed", w: 40, names: ["Wvwhytwin, John"] }], 306);
            click(row("followed").querySelector(".wv-fd-go"));
            assert.deepEqual(calls, [two[1].id], "John's page");
        }
        finally {
            undraw();
            for (const r of two) { try { await wv._wvPeopleRemove(r.id); } catch (e) {} }
            FI.setCreators(was);
            await FI.saveTx();
        }
    });

    // The three reds of the full run on dev.148 (2026-12-22): the library's index of creators, read once and kept, is read
    // again by itself only while a Researchers tab is open. Without one, a paper added since was missing from the click.
    it("an author's papers are the library's of now: one added since the index was read, no Researchers tab open", async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        assert.isOk(await wv._wvPeopleLibIndexBuild(), "the index, read before the paper is there");
        const late = await wvT.createItem("journalArticle", { title: "WV-TEST why: added since", date: "2021" });
        try {
            const calls = [];
            stub("_wvPeopleWtShowInLib", async (...a) => { calls.push(a[1]); return true; });
            const press = async () => {
                const n = calls.length;
                draw(FOUR(), 306);
                click(row("author").querySelector(".wv-fd-go"));
                assert.ok(await wvT.waitFor(() => calls.length > n, 10000, 50), "the way taken");
                return calls[n].slice().sort((a, b) => a - b);
            };
            late.setCreators([{ creatorType: "author", lastName: "Wvwhyauthor", firstName: "Min Si" }]);
            await late.saveTx();
            assert.deepEqual(await press(), [NEAR.id, late.id].sort((a, b) => a - b), "both");
            // Changed while the index is being read: read once more, not the one under way.
            const reading = wv._wvPeopleLibIndexBuild();
            late.deleted = true;
            await late.saveTx();
            assert.deepEqual(await press(), [NEAR.id], "in the trash since");
            await reading;
        }
        finally { await wvT.erase(late); }
    });
});
