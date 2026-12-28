/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The question about a Google Scholar profile stands on its line of the Identifiers and Profiles (gsqrow141, MJT 2026-12-23
// 11:40 "Too much space wasted", with a red box around it over the Publications; 11:41 "Should the Google profile go to the
// identifiers and profiles together?"):
//   - over the Publications: their figures' row alone, nothing under it when there is nothing to say;
//   - on the line: the id, "not confirmed" or "probably not theirs", Open Profile / Yes / No; the rest opens in place;
//   - what a source answers does not move the list the user reads;
//   - Semantic Scholar has its line there too (MJT 11:45): its button, then the author number, Reject and Restore.
// Invented names and pages, no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/gsline/<state>-<width>-<light|dark>-z<major>.png.

describe("Weavero — Researchers: Google Scholar's question and Semantic Scholar on their lines of the identifiers", function () {
    this.timeout(180000);
    let wv, win, unroom, post = null, get = null;
    const undo = [], made = [], launched = [];
    const DARK = "ui.systemUsesDarkTheme";
    const T = Array.from({ length: 40 }, (_x, i) => "Invented study number " + (i + 1) + " of falling pebbles");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 8000, 40).then((r) => assert.isOk(r, what));
    const stub = (name, fn) => { wvT.method(name); wv[name] = fn; undo.push(() => { delete wv[name]; }); };
    const works = () => q("[data-wv-pp-sec='works']");
    const row = (u) => q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar'] > .wv-pp-val[data-value='" + u + "']");
    const mark = (u) => row(u) && row(u).querySelector("[data-wv-pp-gsq-mark]");
    const more = (u) => row(u).querySelector("[data-wv-pp-gsq-more]");
    const act = (u, a) => row(u).querySelector("[data-wv-pp-gsa='" + a + "']");
    const box = () => win.document.querySelector("#tabs-deck > [data-wv-people]");
    /** What stands over the list: from the tabs' line to the table. */
    const over = () => works().querySelector(".wv-pp-wtable").getBoundingClientRect().top - works().querySelector(":scope > .wv-pp-sectitle").getBoundingClientRect().bottom;
    const check = (user, over2) => ({ user, date: "2026-12-23", name: "Mette-Jane Thoranel", position: "Reader, Wold University", fits: true, shared: 2, listed: 20, known: 40, titles: T.slice(30, 35), ...over2 });
    /** A researcher with 40 works known and the profile `user` that Wikidata alone gives (`c`: what its page said). */
    const someone = async (user, c, src = "wikidata", status = "suggested", known = {}) => {
        const r = await wv._wvPeopleCreate("Thoranel", "Mette-Jane", { ref: { orcid: "0000-0002-1825-0097", openalex: "A5088160001" }, source: "me" });
        r.check = false;
        made.push(r);
        if (user) r.lines.push({ fact: "scholar", value: user, source: src, status, date: "2026-12-22" });
        await wv._wvPeopleSave([r]);
        const list = T.map((title, i) => ({ id: "W88160000" + (10 + i), doi: "10.9999/wv-gsline-" + i, title, year: 2020 - (i % 9), venue: "Journal of Pebbles", authors: ["Mette-Jane Thoranel"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: 40 - i }));
        await wv._wvPeopleCacheWrite(r.id, { v: 1, date: "2026-12-22T11:00:00.000Z", raw: {}, works: list, worksCount: list.length, ...(c ? { scholarChecks: { [user]: c } } : {}), ...known });
        wv._wvPeopleTabOpen(win, { personID: r.id });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + r.id + "'] .wv-pp-wtable .row"), "their page");
        return r;
    };
    const wide = async (w) => {
        const b = box();
        b.style.width = b.style.maxWidth = w ? w + "px" : "";
        await wvT.sleep(400);   // fixed-wait: the container queries, the table's columns and the parts' floor settle.
    };
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shot = async (state, w) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "gsline");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
            const r = q(".wv-pp-main").getBoundingClientRect();
            const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 1, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((r2) => c.toBlob(r2));
            await IOUtils.write(PathUtils.join(dir, state + "-" + w + "-" + (dark ? "dark" : "light") + "-z" + major() + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
    };

    before(async function () {
        wv = wvT.plugin();
        win = Zotero.getMainWindow();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleScholarSay", "_wvPeopleSourcesOpen", "_wvPeopleSplitFoldSet"]) wvT.method(m);
        unroom = await wvT.room(win, Math.ceil(1760 * wvT.fontWide(win)), 1050);
        const no = async () => { throw Object.assign(new Error("HTTP 404"), { status: 404 }); };
        stub("_wvPeopleGet", async (...a) => (get ? get(...a) : no()));
        stub("_wvPeopleGetText", no);
        stub("_wvPeoplePost", async (...a) => (post ? post(...a) : no()));
        stub("_wvOaGet", async () => ({ results: [], meta: { count: 0 } }));
        stub("_launchURL", (url) => { launched.push(url); });
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { if (box()) box().style.width = box().style.maxWidth = ""; } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of made) { try { await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("over the Publications: the figures' row at most, at every width", async function () {
        await someone("wvGlFewAAAAA", check("wvGlFewAAAAA"));
        await until(() => q("[data-wv-pp-gsq='wvGlFewAAAAA']"), "asked");
        const got = {};
        for (const w of [1700, 1100, 700, 560]) {
            await wide(w);
            await shot("ask", w);
            const rows = works().querySelector(".wv-pp-tslot[data-wv-pp-toolsof='works']").getBoundingClientRect().height;
            got[w] = [Math.round(over() - rows), works().querySelectorAll("[data-wv-pp-gsq], .wv-pp-wstatus").length];
        }
        await wide(0);
        for (const w of Object.keys(got)) { assert.isAtMost(got[w][0], 12, "nothing under the toolbar at " + w + " px"); assert.strictEqual(got[w][1], 0, "no question, no empty line there at " + w + " px"); }
        await wide(1700);
        assert.isAtMost(over(), 34, "one row at most");
        await wide(0);
    });

    it("the figures' place follows the width alone: the same while the page narrows and while it widens", async function () {
        await someone("wvGlFewAAAAA", check("wvGlFewAAAAA"));
        await until(() => q(".wv-pp-tinfo .wv-pp-stats"), "the figures");
        const at = async (w) => {
            const b = box();
            b.style.width = b.style.maxWidth = w + "px";
            await wvT.sleep(150);   // fixed-wait: the watch on the line's width answers.
            const el = q(".wv-pp-tinfo"), tb = q(".wv-pp-ptool[data-wv-pp-toolsof='works']");
            return el.closest(".wv-pp-tslot") ? "under" : tb.getAttribute("data-wv-pp-tinfo");
        };
        const down = {}, up = {}, W = [];
        for (let w = 1700; w >= 1100; w -= 15) W.push(w);
        await wide(1700);
        for (const w of W) down[w] = await at(w);
        for (const w of W.slice().reverse()) up[w] = await at(w);
        await wide(0);
        assert.isAbove(new Set(Object.values(down)).size, 1, "their place changes between these widths: " + JSON.stringify(down));
        assert.deepEqual(up, down);
    });

    // With people-rest.ts's line ("40 of 1,400 publications read ... Read the Rest"), the only other thing in that row.
    it("the figures, how far the list was read and Semantic Scholar's figures: one row in a wide page, nothing over another in a narrow one", async function () {
        const u = "wvGlReadAAAA", d = "2026-12-22T11:00:00.000Z";
        await someone(u, check(u), "wikidata", "suggested", { worksCount: 1400, worksFrom: 2012, s2: { id: "88160001", h: 17, cites: 804, date: d.slice(0, 10) } });
        await until(() => q(".wv-pp-wread > button") && q(".wv-pp-winfo > .wv-pp-s2"), "the reading line and the figures");
        const tall = {}, first = Math.ceil(1700 * wvT.fontWide(win)), sec = works, part = (x) => sec().querySelector(x);
        const TOOLS = ".wv-pp-ptool[data-wv-pp-toolsof='works']", on = (el) => !!el && el.getClientRects().length > 0;
        for (const w of [first, 1100, 700, 560]) {
            await wide(w);
            await shot("read", w);
            const list = part(".wv-pp-wtable").getBoundingClientRect(), tabs = part(".wv-pp-ptabs").getBoundingClientRect();
            tall[w] = Math.round(over());
            const rb = (x) => part(x).getBoundingClientRect(), say = rb(".wv-pp-wread-text"), b = rb(".wv-pp-wread > button");
            assert.isTrue(b.left >= say.right - 1 && b.top < say.bottom && b.bottom > say.top, "Read the Rest beside its words at " + w + " px");
            const field = on(part("search-textbox"));
            if (field) assert.isAtLeast(rb("search-textbox").width, 145.5, "room to type in the filter at " + w + " px");
            else assert.isTrue(on(part(TOOLS + " [data-wv-pp-tfind]")), "or its magnifier at " + w + " px");
            // headwide150: with the names too long beside the paper's pane the row goes over both; what stands on it may go to its end,
            // what is under it stays in the list's column.
            const wide1 = sec().hasAttribute("data-wv-pp-hwide"), end = (x) => (wide1 && part(x).closest(".wv-pp-sectitle") ? rb(".wv-pp-sectitle").right : list.right);
            const paper = part(".wv-pp-ip"), under = paper && on(paper) ? [["the paper's pane", paper.getBoundingClientRect()]] : [];
            const parts = [".wv-pp-stats", ".wv-pp-wread-text", ".wv-pp-wread > button", field ? "search-textbox" : TOOLS + " [data-wv-pp-tfind]", "[data-wv-pp-wfunnel]", ".wv-pp-s2"].map((x) => [x, rb(x)]);
            parts.forEach(([x, r], i) => {
                assert.isTrue(r.width > 0 && r.left >= list.left - 1 && r.right <= end(x) + 1 && r.bottom <= list.top + 1, x + " over the list, inside its column or the row over the paper's pane, at " + w + " px");
                for (const [y, o] of [["the tabs", tabs], ...under, ...parts.slice(i + 1)]) assert.isFalse(r.left < o.right - 1 && o.left < r.right - 1 && r.top < o.bottom - 1 && o.top < r.bottom - 1, x + " over " + y + " at " + w + " px");
            });
        }
        await wide(0);
        Zotero.debug("[wv-test] gsq toolbar heights " + JSON.stringify(tall));
        // 35 px on GitHub's Mac, with its letters; a second line would add about 30.
        assert.isAtMost(tall[first], Zotero.isMac ? 36 : 34, "one thin line at most in a wide page: " + JSON.stringify(tall));
        // Two lines of figures, the reading line on two, the field: 103 px (the toolbar alone was allowed 130 before).
        assert.isAtMost(tall[560], 106, "in a narrow one: " + JSON.stringify(tall));
    });

    it("on the line of the profile: the id, not confirmed, Open Profile, Yes, No; the rest opened in place, closed at first", async function () {
        const u = "wvGlFewBBBBB";
        await someone(u, check(u));
        await until(() => mark(u) && row(u).getAttribute("data-wv-pp-gsv") === "few", "asked on its line");
        const r = row(u);
        assert.strictEqual(txt(r.closest("[data-wv-pp-sec]").querySelector(".wv-pp-sectitle")), "Identifiers and Profiles");
        assert.strictEqual(r.getAttribute("role"), "group");
        assert.strictEqual(r.getAttribute("aria-label"), "Is this their Google Scholar profile?");
        assert.strictEqual(txt(mark(u)), "not confirmed");
        assert.deepEqual(Array.from(r.querySelectorAll("[data-wv-pp-gsa]")).map(txt), ["Open Profile", "Yes", "No"]);
        assert.include(plain(mark(u).title), "Mette-Jane Thoranel · Reader, Wold University");
        assert.include(plain(mark(u).title), "Publications known here: 2 of the 20 listed. Given by Wikidata.");
        // The keys' order: the id, the mark, the buttons.
        const stops = Array.from(r.querySelectorAll("[tabindex='0'], button")).filter((e) => e.getClientRects().length).map(txt);
        assert.deepEqual(stops, [u, "not confirmed", "Open Profile", "Yes", "No"]);
        assert.strictEqual(mark(u).getAttribute("aria-expanded"), "false");
        assert.lengthOf(more(u).getClientRects(), 0, "closed at first");
        const y = works().querySelector(".wv-pp-wtable").getBoundingClientRect().top;
        mark(u).click();
        assert.strictEqual(mark(u).getAttribute("aria-expanded"), "true");
        assert.isAbove(more(u).getClientRects().length, 0, "opened in place");
        assert.strictEqual(txt(more(u).querySelector("[data-wv-pp-gsq-line]")), "Publications known here: 2 of the 20 listed. Given by Wikidata.");
        assert.deepEqual(Array.from(more(u).querySelectorAll("li")).map(txt), T.slice(30, 33));
        assert.strictEqual(works().querySelector(".wv-pp-wtable").getBoundingClientRect().top, y, "the list where it was");
        for (const w of [1700, 1100, 700, 560]) { await wide(w); await shot("open", w); }
        await wide(0);
        wv._wvPeopleRenderAll();
        await until(() => mark(u) && mark(u).getAttribute("aria-expanded") === "true", "still open after a redraw");
        mark(u).click();
        assert.lengthOf(more(u).getClientRects(), 0, "closed again");
        act(u, "open").click();
        assert.deepEqual(launched.splice(0), ["https://scholar.google.com/citations?user=" + u]);
    });

    it("one that is probably not theirs says so without opening anything; ORCID's too", async function () {
        await someone("wvGlNameAAAA", check("wvGlNameAAAA", { fits: false, name: "Tom Marlow" }));
        await until(() => mark("wvGlNameAAAA") && txt(mark("wvGlNameAAAA")) === "probably not theirs", "said");
        // A bare "Yes" there would read as "yes, not theirs".
        const said = (u) => Array.from(row(u).querySelectorAll("[data-wv-pp-gsa]")).map(txt);
        assert.deepEqual(said("wvGlNameAAAA"), ["Open Profile", "Yes, It Is Theirs", "No"]);
        for (const w of [1700, 560, 390]) {
            await wide(w);
            await shot("not", w);
            const r = row("wvGlNameAAAA").getBoundingClientRect();
            for (const b of row("wvGlNameAAAA").querySelectorAll("[data-wv-pp-gsa]")) { const x = b.getBoundingClientRect(); assert.isTrue(x.width > 0 && x.left >= r.left - 1 && x.right <= r.right + 1, txt(b) + " inside its line at " + w + " px"); }
        }
        await wide(0);
        await someone("wvGlOrcidAAA", check("wvGlOrcidAAA", { shared: 0 }), "orcid", "confirmed");
        await until(() => mark("wvGlOrcidAAA") && txt(mark("wvGlOrcidAAA")) === "probably not theirs", "few of theirs, enough known to tell");
        assert.deepEqual(said("wvGlOrcidAAA"), ["Open Profile", "Yes, It Is Theirs", "No"]);
        await someone("wvGlOrcidBBB", null, "orcid", "confirmed");
        await until(() => row("wvGlOrcidBBB"), "its line");
        assert.isNull(mark("wvGlOrcidBBB"), "ORCID's, nothing against it: no question");
    });

    it("Yes: the mark and the buttons go, the line stays; No: it leaves the line, Restore in the edit mode", async function () {
        const a = await someone("wvGlYesAAAAA", check("wvGlYesAAAAA"));
        await until(() => mark("wvGlYesAAAAA"), "asked");
        act("wvGlYesAAAAA", "yes").focus();
        act("wvGlYesAAAAA", "yes").click();
        await until(() => row("wvGlYesAAAAA") && !mark("wvGlYesAAAAA"), "the line alone");
        assert.isNull(row("wvGlYesAAAAA").querySelector("[data-wv-pp-gsa]"));
        assert.deepEqual(Array.from(row("wvGlYesAAAAA").querySelectorAll("button")).map(txt), [], "no button of its own: Look Up Online reads its figures (rhead142)");
        await until(() => row("wvGlYesAAAAA") && row("wvGlYesAAAAA").contains(win.document.activeElement), "the keyboard stays on the line");
        assert.deepEqual(wv._wvPeopleGetRec(a.id).lines.filter((l) => l.fact === "scholar").map((l) => l.status), ["chosen"]);
        const b = await someone("wvGlNoAAAAAA", check("wvGlNoAAAAAA"));
        await until(() => mark("wvGlNoAAAAAA"), "asked");
        act("wvGlNoAAAAAA", "no").click();
        await until(() => !row("wvGlNoAAAAAA"), "gone from the page");
        wv._wvPeopleTabOpen(win, { personID: b.id, edit: true });
        await until(() => q("[data-wv-pp-mode='edit']") && row("wvGlNoAAAAAA"), "in the edit mode");
        assert.strictEqual(row("wvGlNoAAAAAA").getAttribute("data-status"), "rejected");
        assert.isOk(row("wvGlNoAAAAAA").querySelector("[data-wv-pp-do='restore']"));
        row("wvGlNoAAAAAA").querySelector("[data-wv-pp-do='restore']").click();
        await until(() => mark("wvGlNoAAAAAA"), "back, asked about again");
        await shot("edit", 0);
        assert.deepEqual(Array.from(row("wvGlNoAAAAAA").querySelectorAll("[data-wv-pp-gsa]")).map(txt), [], "Keep and Reject are its buttons there");
    });

    it("several profiles given: each has its line and its question", async function () {
        const r = await someone("wvGlTwoAAAAA", null);
        r.lines.push({ fact: "scholar", value: "wvGlTwoBBBBB", source: "wikidata", status: "suggested", date: "2026-12-22" });
        await wv._wvPeopleSave([r]);
        wv._wvPeopleRenderAll();
        await until(() => mark("wvGlTwoAAAAA") && mark("wvGlTwoBBBBB"), "both asked about");
        assert.isAbove(row("wvGlTwoBBBBB").getBoundingClientRect().top, row("wvGlTwoAAAAA").getBoundingClientRect().bottom - 1, "one under the other");
        await shot("two", 0);
        act("wvGlTwoBBBBB", "yes").click();
        await until(() => row("wvGlTwoBBBBB") && !mark("wvGlTwoBBBBB") && !row("wvGlTwoAAAAA"), "the one kept, alone");
    });

    const S2 = "https://www.semanticscholar.org/author/";
    const s2row = (id) => q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='s2'] > .wv-pp-val[data-value='" + id + "']");
    /** Semantic Scholar's answers: 30 of the papers by author 88160001, 6 by 88160002, both of their name. */
    const answers = (asked) => {
        post = async (_url, body) => { asked.push("papers"); return body.ids.map((d, i) => ({ externalIds: { DOI: d.replace("DOI:", "") }, authors: [i < 30 ? { authorId: "88160001", name: "Mette-Jane Thoranel" } : i < 36 ? { authorId: "88160002", name: "M. Thoranel" } : { authorId: "88160003", name: "Bo Lime" }] })); };
        get = async (url) => { const id = (/author\/(\d+)/.exec(String(url)) || [])[1]; asked.push(id); return { authorId: id, name: "Mette-Jane Thoranel", url: S2 + "Thoranel/" + id, hIndex: id === "88160001" ? 17 : 2, citationCount: 804, paperCount: 38 }; };
    };
    /** Look Up Online Again, the other sources answering nothing: Semantic Scholar is asked after them (rhead142). Not Google
     *  Scholar: the profiles here are only suggested. */
    const look = () => { wv._wvPeopleRefresh = async () => ({ added: 0, errors: [], notes: [], candidates: null, date: "2026-12-25" }); q(".wv-pp-head [data-wv-pp-act='lookup']").click(); };
    /** Where a publication the user reads is, before and after `fn`; the height over the list too. */
    const reading = async (fn) => {
        const vb = () => works().querySelector(".wv-pp-wtable .virtualized-table-body");
        const at = (id) => { const e = works() && works().querySelector(".wv-pp-wtable [data-wv-pp-work='" + id + "']"); return e ? Math.round(e.getBoundingClientRect().top) : null; };
        await until(() => vb() && vb().querySelector(".row"), "the list");
        vb().scrollTop = 200;
        await wvT.sleep(200);   // fixed-wait: the rows of the new place drawn.
        const top = vb().getBoundingClientRect().top;
        const id = Array.from(vb().querySelectorAll("[data-wv-pp-work]")).find((e) => e.getBoundingClientRect().top > top + 30).getAttribute("data-wv-pp-work");
        const y = at(id), h = over();
        await fn();
        await until(() => at(id) != null, "the publication still in sight");
        await wvT.sleep(200);   // fixed-wait: the list drawn at its place.
        return [Math.round(at(id) - y), Math.round(over() - h)];
    };

    it("Semantic Scholar's failure is said on its line, few words; over the Publications nothing moves", async function () {
        await someone("wvGlMsgAAAAA", check("wvGlMsgAAAAA"));
        post = async () => { throw new Error("NS_ERROR_UNKNOWN_HOST"); };
        const seen = [];
        try {
            for (const w of [1700, 1100, 700, 560]) {
                if (wv._wvPpS2Status) wv._wvPpS2Status.clear();
                wv._wvPeopleRenderAll();
                await wide(w);
                await until(() => q(".wv-pp-wtable .row") && !q("[data-wv-pp-fact='s2']"), "no line of its own before it is asked");
                seen.push([w, ...await reading(async () => {
                    look();
                    await until(() => { const m = q("[data-wv-pp-sec='ids'] .wv-pp-s2msg"); return m && txt(m) === "Semantic Scholar could not be reached."; }, "said at " + w);
                })]);
                assert.lengthOf(q("[data-wv-pp-sec='ids']").querySelectorAll("[data-wv-pp-act='s2'], [data-wv-pp-act='gs-read']"), 0, "no button of its own");
                await shot("message", w);
            }
        }
        finally { post = null; delete wv._wvPeopleRefresh; if (wv._wvPpS2Status) wv._wvPpS2Status.clear(); }
        await wide(0);
        assert.deepEqual(seen, [[1700, 0, 0], [1100, 0, 0], [700, 0, 0], [560, 0, 0]], "[width, the publication moved by, the height over the list grew by]");
    });

    it("Semantic Scholar: no line and nothing asked before the click; then the author number most papers point to, its page, how it was found", async function () {
        const r = await someone("wvGlS2AAAAAA", check("wvGlS2AAAAAA")), asked = [];
        answers(asked);
        try {
            await until(() => q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='scholar']"), "the identifiers");
            assert.isNull(q("[data-wv-pp-sec='ids'] [data-wv-pp-fact='s2']"), "no empty line");
            const labelled = () => Array.from(q("[data-wv-pp-sec='ids']").querySelectorAll("[data-wv-pp-flabel]")).map((e) => e.getAttribute("data-wv-pp-flabel"));
            assert.lengthOf(works().querySelectorAll("[data-wv-pp-act]"), 0, "no source's button over the Publications");
            assert.deepEqual(asked, []);
            await shot("s2ask", 0);
            const moved = [];
            for (const w of [1700, 1100, 700, 560]) {
                const c = await wv._wvPeopleCacheRead(r.id), bare = { ...c };
                delete bare.s2; delete bare.s2off;
                await wv._wvPeopleCacheWrite(r.id, bare);
                wv._wvPeopleWorksForget(r.id);
                wv._wvPeopleRenderAll();
                await wide(w);
                await until(() => q(".wv-pp-wtable .row") && !s2row("88160001") && !q(".wv-pp-s2") && !q("[data-wv-pp-two]"), "not asked yet");
                moved.push([w, ...await reading(async () => { look(); await until(() => s2row("88160001") && q("[data-wv-pp-sec='works'] .wv-pp-s2"), "known at " + w); })]);
                await shot("s2", w);
            }
            await wide(0);
            assert.deepEqual(asked.slice(0, 2), ["papers", "88160001"]);
            const labels = labelled();
            assert.strictEqual(labels.indexOf("s2") + 1, labels.indexOf("scholar"), "before Google Scholar, as in Data Sources: " + labels);
            const link = s2row("88160001").querySelector(".wv-pp-vtext"), tip = plain(link.title);
            assert.strictEqual(link.getAttribute("role"), "link");
            assert.include(tip, "Found through their publications with a DOI: 30 of 40 carry this author number.");
            assert.include(tip, "Another author number there has their name, on fewer of them.");
            assert.include(tip, "h-index 17");
            launched.length = 0;
            link.click();
            assert.deepEqual(launched.splice(0), [S2 + "Thoranel/88160001"]);
            assert.strictEqual(q("[data-wv-pp-sec='works'] .wv-pp-s2").getAttribute("data-wv-pp-s2"), "17", "the figures over the Publications");
            assert.deepEqual(moved.map((m) => [m[0], Math.abs(m[1]) <= 1]), [[1700, true], [1100, true], [700, true], [560, true]], "[width, the publication moved by, the height over the list grew by] " + JSON.stringify(moved));
        }
        finally { post = get = null; delete wv._wvPeopleRefresh; }
    });

    it("Semantic Scholar's number rejected: its figures go too, it is not taken again; Restore brings all back, no request", async function () {
        const r = await someone("wvGlS2BBBBBB", check("wvGlS2BBBBBB")), asked = [];
        // As stored before this line existed: no word of how it was found.
        const c = await wv._wvPeopleCacheRead(r.id);
        await wv._wvPeopleCacheWrite(r.id, { ...c, s2: { id: "88160001", name: "Mette-Jane Thoranel", url: S2 + "Thoranel/88160001", h: 17, cites: 804, papers: 38, date: "2026-12-20" }, asked: { s2: { date: "2026-12-20", found: true } } });
        wv._wvPeopleWorksForget(r.id);
        wv._wvPeopleRenderAll();
        answers(asked);
        try {
            await until(() => s2row("88160001") && q(".wv-pp-s2"), "known");
            assert.include(plain(s2row("88160001").querySelector(".wv-pp-vtext").title), "Found through their publications with a DOI.");
            const reject = async () => {
                s2row("88160001").dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
                await until(() => win.document.querySelector("#wv-pp-row-menu menuitem[data-wv-pp-do='reject']"), "Reject in its menu");
                const pop = win.document.getElementById("wv-pp-row-menu");
                pop.querySelector("menuitem[data-wv-pp-do='reject']").doCommand();
                try { pop.hidePopup(); } catch (e) {}
                await until(() => !win.document.querySelector("#wv-pp-row-menu menuitem"), "its menu closed");
            };
            // people.json not written: put back, as before, and said (notsame142: the press looked lost).
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleWrite"), write = wv._wvPeopleWrite, toast = () => win.document.getElementById("wv-pp-notdone-toast");
            wv._wvPeopleWrite = async () => ({ ok: false });
            try {
                await reject();
                await until(toast, "said");
                assert.include(toast().textContent, wvT.lib().wvStr("weavero-unsaved-undone", null, null));
                assert.isOk(s2row("88160001") && q(".wv-pp-s2"), "still there");
                assert.isUndefined(wv._wvPeopleGetRec(r.id).s2off);
            }
            finally { if (own) wv._wvPeopleWrite = write; else delete wv._wvPeopleWrite; }
            await reject();
            await until(() => !toast(), "done at the next press: the notice goes");
            await until(() => !s2row("88160001") && !q(".wv-pp-s2") && !q("[data-wv-pp-fact='s2']"), "gone, with its figures");
            // The page follows the record; the cache is written right after it.
            await until(() => !wv._wvPpCacheMem.get(r.id).s2, "nothing left where every version reads it");
            assert.deepEqual(asked, []);
            assert.deepEqual((wv._wvPeopleGetRec(r.id).s2off || []).map((a) => a.id), ["88160001"], "the researcher's record says so");
            // The cache lost, or made again: it knows nothing of the word (pplrev141e).
            const lost = { ...await wv._wvPeopleCacheRead(r.id) };
            delete lost.s2off;
            await wv._wvPeopleCacheWrite(r.id, lost);
            look();
            await until(() => s2row("88160002") || s2row("88160001"), "asked again");
            assert.isOk(s2row("88160002"), "the next one of their name, not the one rejected");
            wv._wvPeopleTabOpen(win, { personID: r.id, edit: true });
            await until(() => q("[data-wv-pp-mode='edit']") && s2row("88160001"), "in the edit mode");
            assert.strictEqual(s2row("88160001").getAttribute("data-status"), "rejected");
            await shot("s2edit", 0);
            asked.length = 0;
            s2row("88160001").querySelector("[data-wv-pp-do='restore']").click();
            await until(() => s2row("88160001") && s2row("88160001").getAttribute("data-status") !== "rejected" && q("[data-wv-pp-mode='edit']"), "back");
            assert.isOk(s2row("88160001").querySelector("[data-wv-pp-do='reject']"));
            assert.strictEqual((await wv._wvPeopleCacheRead(r.id)).s2.h, 17);
            assert.deepEqual(asked, [], "no request");
            assert.isUndefined(wv._wvPeopleGetRec(r.id).s2off);
            // Rejected in a version that wrote it in the cache alone: taken over before the merge.
            const c2 = { ...await wv._wvPeopleCacheRead(r.id) };
            c2.s2off = [c2.s2];
            delete c2.s2;
            await wv._wvPeopleCacheWrite(r.id, c2);
            const other = await wv._wvPeopleCreate("Quarrel", "Otto");
            try {
                await wv._wvPeopleMerge(other.id, r.id);
                assert.deepEqual((wv._wvPeopleGetRec(other.id).s2off || []).map((a) => a.id), ["88160001"], "merged into another record, its cache gone");
            }
            finally { await wv._wvPeopleRemove(other.id); }
        }
        finally { post = get = null; delete wv._wvPeopleRefresh; }
    });

    it("from the Data Sources page: the gap leads to the line, its column folded away or not", async function () {
        const u = "wvGlGapAAAAA";
        const r = await someone(u, check(u));
        await until(() => mark(u), "asked");
        wv._wvPeopleSplitFoldSet(win, true);
        try {
            wv._wvPeopleSourcesOpen(win, r.id);
            await until(() => q("[data-wv-pp-ds-gap='scholarCheck'] [data-wv-pp-gsq-show]"), "the gap");
            assert.isOk(q("[data-wv-pp-ds-gap='scholarCheck'] [data-wv-pp-gsa='yes']"), "asked there too");
            await shot("sources", 0);
            q("[data-wv-pp-ds-gap='scholarCheck'] [data-wv-pp-gsq-show]").click();
            await until(() => mark(u) && mark(u).getClientRects().length && win.document.activeElement === mark(u), "the line, the keyboard on it");
        }
        finally { wv._wvPeopleSplitFoldSet(win, false); }
    });

    it("the longest words, French and German, and text at 200 %: nothing runs out of the line", async function () {
        const u = "wvGlWordsAAA";
        await someone(u, check(u, { fits: false }));
        await until(() => mark(u), "asked");
        const size = Services.prefs.getCharPref("extensions.zotero.fontSize", "1.00");
        const WORDS = { fr: ["probablement pas le sien", "Ouvrir le profil", "Oui", "Non"], de: ["vermutlich nicht richtig", "Profil öffnen", "Ja", "Nein"] };
        try {
            for (const w of [1700, 390]) for (const f of ["1.00", "2.00"]) for (const l of Object.keys(WORDS)) {
                Services.prefs.setCharPref("extensions.zotero.fontSize", f);
                wv._wvPeopleRenderAll();
                await until(() => mark(u) && row(u).getAttribute("data-wv-pp-gsv") === "name", "drawn");
                const els = [mark(u).firstChild, ...["open", "yes", "no"].map((a) => act(u, a))];
                els.forEach((e, i) => { e.textContent = WORDS[l][i]; });
                await wide(w);
                const r = row(u).getBoundingClientRect();
                for (const b of row(u).querySelectorAll("button")) { const x = b.getBoundingClientRect(); assert.isAtMost(x.right, r.right + 1, l + " " + w + " " + f + ": " + txt(b)); assert.isAtLeast(x.left, r.left - (b === mark(u) ? 5 : 1), "its words on the line's edge, its padding out of it"); }
                const lab = q("[data-wv-pp-sec='ids'] .wv-pp-flabel").getBoundingClientRect(), val = q("[data-wv-pp-sec='ids'] .wv-pp-fvals").getBoundingClientRect();
                assert.equal(val.top >= lab.bottom - 1, w === 390, "the names over the values in a very narrow page only: " + w + " " + f);
                await shot("words-" + l + "-" + f, w);
            }
        }
        finally { Services.prefs.setCharPref("extensions.zotero.fontSize", size); await wide(0); }
    });
});
