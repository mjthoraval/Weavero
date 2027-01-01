/* global describe, it, before, beforeEach, afterEach, after, assert, Zotero, IOUtils, PathUtils, wvT */

// What the Suggested tab, the Connections window and the feeds send by themselves (online-unasked.spec.js: the sections and the
// researcher's page). Seen from outside, as there: every request of Weavero leaves through Zotero.HTTP.request, replaced here; it
// writes each address down and answers with invented records. Nothing goes online.
//
// "Ask OpenAlex for citing papers automatically" is ON here as users have it; the runner turns it off for the whole suite.
describe("Weavero — what the Suggested tab, the Connections window and the feeds send by themselves", function () {
    this.timeout(180000);
    const made = [], sent = [], P = [];
    let wv, lib, win, unroom;
    /** @type {any} */ let request;
    const AUTO = "weavero.citedByOnlineAuto", OPENALEX = "weavero.sources.openalex";
    const HOST = "https://wv-oup-pictures.invalid/", PICTURES = 12;
    /** Words of the fixture's titles and names: none may leave. */
    const WORDS = /teacup|saucer|kettle|spoon|ladle|Marrowby|Tolliver|Fenwicke|Oxenholm|Pettigrue|WV-TEST/i;
    const ENTRIES = [
        ["Fenwicke, J. & Oxenholm, K. 2021 Rim growth in a cold saucer.", "arXiv:2101.90071."],
        ["Pettigrue, M. & Oxenholm, P. 2020 Bubbles beneath a hot kettle.", "J. Test Mech. 12, 101. doi:10.5555/wv-oup-far"],
        ["Fenwicke, R. 2021 Thin films on a bent spoon.", "J. Test Mech. 13, 201. doi:10.5555/wv-oup-mine"],
    ];
    let png = null;

    const until = (f, what, ms = 60000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    // fixed-wait: a request that must not come has nothing to wait for; one that comes leaves within a moment of the page at rest.
    const quiet = () => wvT.sleep(2000);
    const plain = (u) => decodeURIComponent(u).replace(/\+/g, " ");

    /** Each request is to OpenAlex, and names papers by DOI or by OpenAlex's own ids alone. */
    function onlyIds() {
        for (const u of sent) {
            const a = new URL(u), one = /^\/works\/doi:(.+)$/.exec(decodeURIComponent(a.pathname));
            assert.equal(a.host, "api.openalex.org", u);
            const params = Array.from(a.searchParams.keys()).filter((k) => !["filter", "select", "sort", "per_page", "page", "cursor"].includes(k));
            assert.deepEqual(params, [], "nothing else is said: " + u);
            const f = /^(?:doi|cites|ids\.openalex):(.+)$/.exec(a.searchParams.get("filter") || "");
            assert.isTrue(!!one !== !!f, "one paper, or a list of papers: " + u);
            for (const v of one ? [one[1]] : f[1].split("|")) assert.match(v.replace(/^"|"$/g, "").replace(/^https:\/\/(doi|openalex)\.org\//, ""), /^(10\.\d{4,}\/\S+|W\d+)$/, u);
            assert.notMatch(plain(u), WORDS, "no word of a paper");
        }
    }

    function fixturePDF(title) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, z, t) => "BT /F1 " + z + " Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
        const p1 = put(72, 740, 14, title) + put(72, 700, 10, "We study drops and films, as others did before us.") + put(72, 686, 10, "The experiments follow the methods of earlier work.");
        let p2 = put(72, 740, 12, "References"), y = 715;
        ENTRIES.forEach(([a, c], i) => { p2 += put(72, y, 9, "[" + (i + 1) + "]") + put(90, y, 9, a); y -= 11; p2 += put(90, y, 9, c); y -= 15; });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article(name, title, doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", "2021");
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "R." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(item) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-oup-" + item.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title")));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }
    /** OpenAlex's record of an invented work, by its DOI or its id. */
    const record = (key) => {
        const n = /^W\d+$/.test(key) ? key : "W77" + Array.from(key).reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1000000, 7);
        return { id: "https://openalex.org/" + n, doi: "https://doi.org/" + (n === key ? "10.5555/wv-oup-" + n.toLowerCase() : key), display_name: "Invented work " + n, publication_year: 2019, cited_by_count: 2, is_retracted: false,
            related_works: ["https://openalex.org/W880001", "https://openalex.org/W880002"], referenced_works: ["https://openalex.org/W880003"],
            primary_location: { source: { display_name: "Annals of Test Mechanics" } }, locations: [], biblio: {}, authorships: [{ author: { display_name: "A. Nobody" } }], abstract_inverted_index: null };
    };
    function answer(url) {
        const a = new URL(url), one = /^\/works\/doi:(.+)$/.exec(decodeURIComponent(a.pathname)), f = /^(doi|cites|ids\.openalex):(.+)$/.exec(a.searchParams.get("filter") || "");
        if (one) return record(one[1]);
        const results = !f ? [] : f[1] === "cites" ? [record("W880004")] : f[2].split("|").map((v) => record(v.replace(/^"|"$/g, "")));
        return { meta: { count: results.length, next_cursor: null }, results };
    }

    before(async function () {
        made.length = P.length = 0;
        wv = wvT.plugin(); lib = wvT.lib();
        for (const m of ["_wvSgOpen", "_wvSgClose", "_wvSgViewOf", "_wvConnOpen", "_wvConnNow", "_wvCbPass", "_wvRefsIndexEnsure", "_wvRefsFlush", "_wvCbKeptForget", "_wvGaForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, 1500, 1000);
        win.Zotero_Tabs.select("zotero-pane");
        try { lib.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        P.push(await article("Marrowby", "WV-TEST oup droplets in a teacup", "10.5555/wv-oup-1"), await article("Tolliver", "WV-TEST oup fingering on a ladle", "10.5555/wv-oup-2"));
        // Cited by both, in the library without a PDF: its list of references is OpenAlex's to give.
        await article("Fenwicke", "Thin films on a bent spoon", "10.5555/wv-oup-mine");
        // The item pane shows a paper nobody can be asked about.
        const away = await article("Marrowby", "WV-TEST oup away", "");
        for (const p of P) await pdfOf(p);
        await win.ZoteroPane.selectItem(away.id);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);

        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = 300; c.height = 200;
        const g = c.getContext("2d");
        g.fillStyle = "rgb(40,120,60)"; g.fillRect(0, 0, 300, 200);
        png = Uint8Array.from(win.atob(c.toDataURL("image/png").split(",")[1]), (x) => x.charCodeAt(0));

        const H = /** @type {any} */ (Zotero.HTTP);
        request = H.request;
        H.request = async (method, url, options) => {
            // The runner's reporter, and Zotero's own requests to its own server (online-unasked.spec.js).
            if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) || /^https?:\/\/([^/]+\.)?zotero\.org\//.test(url) || !/^https?:/.test(url)) return request.call(H, method, url, options);
            // Zotero reads the feed itself.
            if (url.startsWith(HOST) && /\.xml$/.test(url)) throw new Error("no such feed (stand-in)");
            sent.push(url);
            if (url.startsWith(HOST)) return { status: 200, response: png.buffer.slice(0), getResponseHeader: (n) => (/^content-type$/i.test(n) ? "image/png" : null) };
            const response = new URL(url).host === "api.openalex.org" ? answer(url) : {};
            return { status: 200, response, responseText: JSON.stringify(response), getResponseHeader: () => null };
        };
    });
    beforeEach(async function () { await wv._wvCbKeptForget(); wv._wvOaHold = null; wv._wvGaForget(); sent.length = 0; });

    after(async function () {
        if (request) /** @type {any} */ (Zotero.HTTP).request = request;
        try { wv._wvSgClose(win); } catch (e) {}
        try { if (wv._wvConnNow()) wv._wvConnNow().win.close(); } catch (e) {}
        try { await wv._wvCbKeptForget(); wv._wvGaForget(); } catch (e) {}
        const dir = PathUtils.join(Zotero.DataDirectory.dir, "weavero");
        for (const f of ["suggested.json", "suggested-tabs.json"]) await IOUtils.remove(PathUtils.join(dir, f), { ignoreAbsent: true });
        await IOUtils.remove(PathUtils.join(dir, "suggested"), { ignoreAbsent: true, recursive: true });
        await wvT.erase(...made.slice().reverse());
        try { if (unroom) await unroom(); } catch (e) {}
    });

    describe("the Suggested tab", function () {
        const view = () => wv._wvSgViewOf(win), box = () => win.document.querySelector("#tabs-deck > [data-wv-suggested]"), q = (s) => box().querySelector(s);
        const idle = (what) => until(() => view() && !view().busy && view().settled && view().calc && view().calc.rows && !/…$/.test(q(".wv-sg-count").textContent), what);
        const open = async () => {
            wv._wvSgOpen(win, { base: { kind: "items", lib: Zotero.Libraries.userLibraryID, keys: P.map((p) => p.key) } });
            await idle("counted");
            // The arXiv preprint and the paper in none of the libraries: what there would be to ask about.
            assert.isAtLeast(box().querySelectorAll(".wv-sg-list .wv-sg-row").length, 2, "fixture: suggestions in the list");
        };
        afterEach(async function () { wv._wvSgClose(win); await until(() => !box(), "closed"); });

        it("opened, looked at, opened again: nobody is asked, though the papers have DOIs and one suggestion is a preprint", async function () {
            await wvT.withPref(AUTO, true, async () => {
                await open();
                await quiet();
                assert.deepEqual(sent, []);
                win.Zotero_Tabs.select("zotero-pane");
                wv._wvSgOpen(win, {});
                await idle("in front again");
                await quiet();
                assert.deepEqual(sent, []);
            });
        });

        it("Find Similar pressed: OpenAlex alone, by DOIs and its own ids, no title and no name", async function () {
            await wvT.withPref(AUTO, true, async () => {
                await open();
                q('[data-wv-sg="ask"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
                const mi = await until(() => Array.from(win.document.querySelectorAll("menupopup menuitem")).find((x) => x.closest("menupopup").state === "open" && (x.getAttribute("label") || "").startsWith("Find Similar")), "its menu"), m = mi.closest("menupopup");
                assert.deepEqual(sent, [], "not by opening the menu");
                mi.dispatchEvent(new win.Event("command", { bubbles: true }));
                if (m.isConnected) m.hidePopup();
                await until(() => sent.length, "asked");
                await idle("the answers in");
                await quiet();
                assert.isTrue(sent.some((u) => plain(u).includes("10.5555/wv-oup-1") && plain(u).includes("10.5555/wv-oup-2")), "the two papers: " + sent.join(" "));
                onlyIds();
            });
        });
    });

    describe("the Connections window", function () {
        const now = () => wv._wvConnNow();
        const open = async () => {
            assert.isOk(wv._wvConnOpen(win, P[0]), "a window");
            await until(() => now() && now().item === P[0].id && now().map && !now().busy, "at rest");
        };
        afterEach(async function () { if (now()) now().win.close(); await until(() => !now(), "closed"); });

        it("“Ask OpenAlex for citing papers automatically” unticked: nobody is asked", async function () {
            await wvT.withPref(AUTO, false, async () => {
                await open();
                await quiet();
                assert.deepEqual(sent, []);
            });
        });

        it("OpenAlex unticked among the services: nobody is asked, and nobody else instead", async function () {
            await wvT.withPref(AUTO, true, () => wvT.withPref(OPENALEX, false, async () => {
                await open();
                await quiet();
                assert.deepEqual(sent, []);
            }));
        });

        it("as Weavero comes: OpenAlex alone, by DOIs and its own ids, no title and no name", async function () {
            await wvT.withPref(AUTO, true, async () => {
                await open();
                await until(() => sent.length, "asked by itself");
                await until(() => !now().busy, "at rest again");
                await quiet();
                assert.isTrue(sent.some((u) => plain(u).includes("10.5555/wv-oup-1")), "the paper in the middle: " + sent.join(" "));
                onlyIds();
            });
        });
    });

    describe("a feed", function () {
        const SEC = 'item-pane-custom-section[data-pane$="weavero-graphical-abstract"]';
        const url = (i) => HOST + i + ".png", iv = () => win.ZoteroPane.itemsView;
        /** @type {any} */ let feed = null;
        const ids = [];
        const pic = () => { const s = win.document.querySelector("#zotero-item-pane " + SEC); return s && s.querySelector(".wv-ga-pic"); };
        /** Row `i`'s picture drawn; the section is brought into view until it is, as a user scrolls to it. */
        async function drawn(i) {
            let said = "";
            const ok = await wvT.waitFor(() => {
                const p = pic(), d = win.document.querySelector("#zotero-item-pane item-details");
                said = JSON.stringify({ tab: win.Zotero_Tabs.selectedID, selected: iv().getSelectedItems(true), wanted: ids[i], section: wv._wvGaSecKey, there: !!d, src: p && p.getAttribute("data-wv-ga-src"), state: p && p.getAttribute("data-wv-ga-state"), sent });
                if (p && p.getAttribute("data-wv-ga-src") === url(i) && p.getAttribute("data-wv-ga-state") === "shown") return true;
                try { if (!d.isPaneVisible(wv._wvGaSecKey)) d.scrollToPane(wv._wvGaSecKey, "instant").catch(() => {}); } catch (e) { said += " " + e; }
                return null;
            }, 20000, 50);
            assert.isOk(ok, "fixture: row " + i + "'s picture; " + said);
        }

        before(async function () {
            win.Zotero_Tabs.select("zotero-pane");
            feed = new /** @type {any} */ (Zotero).Feed();
            Object.assign(feed, { name: "WV-TEST oup", description: "", url: HOST + Zotero.Utilities.randomString() + ".xml", refreshInterval: 1440, cleanupReadAfter: 60, cleanupUnreadAfter: 90 });
            await feed.saveTx();
            ids.length = 0;
            for (let i = 0; i < PICTURES; i++) {
                const it = new /** @type {any} */ (Zotero).FeedItem("journalArticle");
                it.libraryID = feed.libraryID;
                it.guid = "wv-oup-" + Zotero.Utilities.randomString();
                it.setField("title", "WV-TEST oup kettle " + i);
                // The picture of paper i is url(i). All of it before the feed is shown: a paper saved later moves in the list.
                it.setField("abstractNote", '<p><img src="' + url(i) + '"/></p><p>A saucer and a spoon, part ' + i + ".</p>");
                // One with a DOI, which a service could be asked about. Not all: the sections it brings push the picture out of view,
                // and the next rows are fetched only when it is in view as the selection rests (feeds-graphical.ts _wvGaAheadPlan).
                if (i === PICTURES - 1) it.setField("DOI", "10.5555/wv-oup-feed");
                it.isRead = true;
                await it.saveTx();
                ids.push(it.id);
            }
            const cv = win.ZoteroPane.collectionsView, row = "L" + feed.libraryID;
            for (const b = wvT.budget(15000); !b.over() && !(cv.selectedTreeRow && cv.selectedTreeRow.id === row);) { await cv.selectByID(row); await wvT.sleep(60); }
            await iv().waitForLoad();
            await until(() => ids.every((id) => iv().getRowIndexByID(id) !== false), "its rows");
        });
        after(async function () {
            try { await win.ZoteroPane.collectionsView.selectByID("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
            if (feed) await feed.eraseTx();
        });

        it("a paper selected: its picture, the next three and the one before, at the feed's own addresses, nothing else and to nobody else", async function () {
            await wvT.withPref(AUTO, true, async () => {
                // The papers from the top of the list to its end. Feeds are sorted again when their relevance has been worked out: a try
                // counts when the list has not moved meanwhile.
                const order = () => ids.map((id, k) => ({ k, r: iv().getRowIndexByID(id) })).sort((a, b) => a.r - b.r).map((x) => x.k);
                let list = [], still = false;
                const seen = [];
                for (let n = 0; n < 6 && !still; n++) {
                    list = order();
                    seen.push(list.join(" "));
                    await iv().selectItem(ids[list[1]]);
                    await drawn(list[1]);
                    await quiet();
                    if (order().join() !== list.join()) continue;
                    wv._wvGaForget();
                    sent.length = 0;
                    await iv().selectItem(ids[list[5]]);
                    await drawn(list[5]);
                    await wvT.waitFor(() => (sent.length >= 5 ? true : null), 6000, 50);
                    await quiet();
                    still = order().join() === list.join();
                }
                assert.isTrue(still, "fixture: the list at rest; it was " + seen.join(" / ") + " / " + order().join(" "));
                assert.deepEqual(sent.slice().sort(), [4, 5, 6, 7, 8].map((r) => url(list[r])).sort(), "the sixth row selected; the list: " + list + "; in the order asked: " + sent);
                await iv().selectItem(ids[PICTURES - 1]);
                await drawn(PICTURES - 1);
                await quiet();
                assert.deepEqual(sent.filter((u) => !ids.some((_id, i) => u === url(i))), [], "one with a DOI: nobody is asked about it");
            });
        });

        it("“Feeds” unticked: no picture is asked for", async function () {
            await wvT.withPref(AUTO, true, async () => {
                await iv().selectItem(ids[2]);
                await drawn(2);   // on, it is asked for: the silence below says something
                await wvT.withPref("weavero.enableFeeds", false, async () => {
                    await quiet();
                    wv._wvGaForget();
                    sent.length = 0;
                    for (const i of [1, 7]) {
                        await iv().selectItem(ids[i]);
                        // Were the section still there, it is brought into view: out of view it asks for nothing anyway.
                        for (const b = wvT.budget(2500); !b.over();) {
                            const s = win.document.querySelector("#zotero-item-pane " + SEC);
                            if (s && !s.hidden) s.scrollIntoView({ block: "start" });
                            await wvT.sleep(80);
                        }
                    }
                    assert.deepEqual(sent, []);
                });
                await until(() => wv._wvGaSecKey, "on again", 10000);
            });
        });
    });
});
