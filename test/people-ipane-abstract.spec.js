/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// The abstract in the Researchers tab's item pane, pabs140 (MJT 2026-12-21 20:09, on a work "Not in your libraries"
// selected, the pane's empty space under Open in Browser: "Can I see the abstract in the researcher pane?"):
//   - a work your libraries hold: Zotero's abstractNote of the copy shown (the References card's own text), under
//     the pane's heading for it;
//   - a work none of them holds: OpenAlex's abstract, which the works request now brings (abstract_inverted_index,
//     rebuilt as text by lib/openalex.ts wvOaAbstract; the unit tests: test/unit/openalex-abstract.unit.ts), at the
//     pane's end, then its source, muted ("From OpenAlex · date");
//   - the heading is Zotero's own word (zotero.ftl pane-abstract), on Zotero's own section since paperinfo141; selectable;
//     no abstract, no section;
//   - four lines, then More, as on the References card (MJT 2026-12-23); More is remembered from paper to paper.

describe("Weavero — Researchers: the item pane shows the selected work's abstract", function () {
    this.timeout(90000);
    let wv, win, rec, P, Q;
    const made = [];
    const DATE = "2026-12-21T19:00:00.000Z";
    const LONG = "WV-TEST long abstract. " + Array.from({ length: 120 }, (_, i) => "word" + i).join(" ") + " The end.";
    const SHORT = "WV-TEST a short abstract.";
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const ip = () => q("[data-wv-pp-sec='works'] .wv-pp-ip");
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "").trim();
    const heading = () => { try { return String(/** @type {any} */ (Zotero).ftl.formatValueSync("pane-abstract") || "") || "Abstract"; } catch (e) { return "Abstract"; } };
    const web = (w) => ({ r: { w: Object.assign({ id: "W8810099101", doi: "10.5555/wv-pabs-web", title: "WV-TEST a paper on the web", year: 2026, venue: "", authors: ["Paula Abs"], nAuthors: 1 }, w),
        ids: null, kind: "web", type: "journalArticle", venue: "WV-TEST Journal", volume: "1", issue: "", pages: "", url: "https://doi.org/10.5555/wv-pabs-web" } });
    const lib = (item) => ({ r: { w: { id: "W8810099102", doi: String(item.getField("DOI") || ""), title: item.getField("title"), year: 2026, venue: "", authors: [], nAuthors: 0 },
        ids: [item.id], kind: "pdf", type: "journalArticle", venue: "", volume: "", issue: "", pages: "", url: "" } });
    const secOf = (pane) => pane.querySelector("collapsible-section[data-wv-ip-sec='abstract']");
    const FOLDS = "weavero.people.ipaneFolds", PIN = "weavero.people.ipanePin";
    const absOf = () => ip().querySelector(".wv-pp-ip-abstext"), moreOf = () => ip().querySelector("[data-wv-pp-ip='abstract'] .wv-refs-card-more");
    const lines = () => Math.round(absOf().clientHeight / parseFloat(win.getComputedStyle(absOf()).lineHeight));
    const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, button: 0, view: win }));
    const fill = (data) => { wv._wvPeopleIpFill(win, ip(), data); return ip(); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleIpFill", "_wvPeopleWorkSelect", "_wvPeopleCacheWrite", "_wvPeopleIpAbsWeb"]) wvT.method(m);
        win = Zotero.getMainWindow();
        const mk = async (title, doi, abs) => {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", title);
            it.setField("DOI", doi);
            if (abs) it.setField("abstractNote", abs);
            await it.saveTx();
            made.push(it);
            return it;
        };
        P = await mk("WV-TEST pabs with an abstract", "10.5555/wv-pabs-lib1", "WV-TEST Zotero's own abstract of the item.");
        Q = await mk("WV-TEST pabs without an abstract", "10.5555/wv-pabs-lib2", "");
        rec = await wv._wvPeopleCreate("Abs", "Paula");
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: DATE, raw: {}, worksCount: 2, works: [
            { id: "W8810099111", doi: "10.5555/wv-pabs-c1", title: "WV-TEST cached work with an abstract", year: 2026, venue: "", authors: ["Paula Abs"], nAuthors: 1, type: "journalArticle", abstract: SHORT },
            { id: "W8810099112", doi: "10.5555/wv-pabs-c2", title: "WV-TEST cached work without one", year: 2025, venue: "", authors: ["Paula Abs"], nAuthors: 1, type: "journalArticle" },
        ] });
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (ip() ? true : null), 15000, 50), "the item pane");
        // The page settled: the works section is drawn again once its list comes from the cache, and that draw
        // replaces the pane -- a pane held from before it measures 0 (seen: pabs140 cut 2's first runs).
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-wlist .wv-pp-work[data-wv-pp-work='W8810099111']") && ip() && ip().clientWidth > 0 ? true : null), 15000, 50), "the list drawn, the pane laid out");
        await wvT.sleep(300);   // fixed-wait: a last redraw after the list's (the table's sizes).
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a work none of your libraries holds: OpenAlex's abstract in its section after Info, under Zotero's heading, then its source", function () {
        const pane = fill(web({ abstract: SHORT }));
        assert.strictEqual(pane.getAttribute("data-wv-pp-ip"), "web");
        const box = pane.querySelector("[data-wv-pp-ip='abstract']");
        assert.isOk(box, "the abstract");
        assert.strictEqual(box.getAttribute("data-wv-pp-ip-abs-src"), "openalex");
        const sec = secOf(pane);
        assert.isTrue(sec.contains(box));
        assert.strictEqual(sec.previousElementSibling, pane.querySelector("collapsible-section[data-wv-ip-sec='info']"), "after Info, as in the feeds");
        assert.isOk(pane.querySelector("[data-wv-pp-ip-act='web']"), "Open in Browser still there");
        assert.strictEqual(txt(sec.querySelector(".head .title")), heading(), "Zotero's own word (pane-abstract)");
        const abs = box.querySelector(".wv-pp-ip-abstext");
        assert.strictEqual(txt(abs), SHORT);
        assert.strictEqual(win.getComputedStyle(abs).userSelect, "text", "selectable");
        const src = box.querySelector("[data-wv-pp-ip='abstract-src']");
        assert.isTrue(!!(abs.compareDocumentPosition(src) & win.Node.DOCUMENT_POSITION_FOLLOWING), "after the text");
        assert.isTrue(moreOf().hidden, "it fits in four lines: no More");
        assert.match(txt(src), /OpenAlex/, "says its source");
        const c = win.getComputedStyle(src).color, t = win.getComputedStyle(abs).color;
        assert.notStrictEqual(c, t, "muted: " + c + " vs " + t);
    });

    it("a long one: four lines, then More; More is remembered from paper to paper and after the page is closed, until Less; by keyboard too", async function () {
        const OTHER = LONG.replace("long", "second long");
        try {
            Zotero.Prefs.clear(FOLDS);
            fill(web({ abstract: LONG }));
            assert.strictEqual(lines(), 4, "four lines at first");
            assert.isFalse(moreOf().hidden, "More");
            const more = txt(moreOf());
            click(moreOf());
            const less = txt(moreOf());
            assert.notStrictEqual(less, more, "Less in its place");
            assert.isAbove(lines(), 4, "whole");
            assert.isAtMost(absOf().scrollHeight, absOf().clientHeight + 1, "nothing cut");
            fill(web({ id: "W8810099103", abstract: OTHER }));
            assert.strictEqual(txt(absOf()), OTHER);
            assert.isAbove(lines(), 4, "the next one whole too");
            assert.strictEqual(txt(moreOf()), less);
            fill(web({ abstract: SHORT }));
            assert.isTrue(moreOf().hidden, "one that fits: no Less either");
            fill(lib(P));
            assert.isTrue(moreOf().hidden, "nor for an item of yours");

            // The page closed and opened again.
            wv._wvPeopleTabClose(win);
            wv._wvPeopleTabOpen(win, { personID: rec.id });
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-wlist .wv-pp-work[data-wv-pp-work='W8810099111']") && ip() && ip().clientWidth > 0 ? true : null), 15000, 50), "the page again");
            assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending ? true : null), 15000, 50), "at rest");
            await wvT.sleep(300);   // fixed-wait: a last redraw after the list's.
            fill(web({ abstract: LONG }));
            assert.isAbove(lines(), 4, "whole still");

            for (const [k, n, word] of [["Enter", "four", more], [" ", "whole", less], [" ", "four", more]]) {
                const b = moreOf();
                b.focus();
                b.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
                assert.strictEqual(lines() === 4 ? "four" : "whole", n, "the key " + JSON.stringify(k));
                assert.strictEqual(txt(moreOf()), word);
                assert.strictEqual(win.document.activeElement, b, "the focus stays on it");
            }
            fill(web({ abstract: OTHER }));
            assert.strictEqual(lines(), 4, "after Less, the next one in four lines");
        }
        finally { Zotero.Prefs.clear(FOLDS); }
    });

    it("More with a section gone to: it stays at the top; Less from far down shows the first lines; the section unfolded has its More", async function () {
        const pane = ip(), keep = pane.style.cssText;
        try {
            Zotero.Prefs.clear(FOLDS);
            pane.style.setProperty("height", "300px", "important");
            pane.style.setProperty("min-height", "0", "important");
            pane.style.setProperty("align-self", "start");
            const at = (k) => pane.querySelector("collapsible-section[data-wv-ip-sec='" + k + "']").getBoundingClientRect().top - pane.querySelector(".wv-pp-ip-body").getBoundingClientRect().top;
            for (const how of ["gone to", "pinned"]) {
                Zotero.Prefs.clear(FOLDS);
                if (how === "pinned") Zotero.Prefs.set(PIN, "why");
                fill(web({ abstract: LONG }));
                await wvT.sleep(60);   // fixed-wait: the pane's observer.
                if (how === "gone to") click(pane.querySelector("[data-wv-ip-nav='why']"));
                assert.closeTo(at("why"), 0, 1, how);
                for (const w of ["More", "Less"]) {
                    click(moreOf());
                    assert.closeTo(at("why"), 0, 1, how + ", " + w);
                    await wvT.sleep(60);   // fixed-wait: the pane's observer.
                    assert.closeTo(at("why"), 0, 1, how + ", " + w + ", later");
                }
                const b = pane.querySelector(".wv-pp-ip-body");
                assert.isAbove(parseFloat(b.style.paddingBottom) || 0, 0, "fixture: room made under the last section");
                b.scrollTop = 0;
                assert.isOk(await wvT.waitFor(() => (b.style.paddingBottom === "" ? true : null), 2000, 20), how + ": scrolled away, no empty room left under the sections");
            }
            Zotero.Prefs.clear(PIN);
            Zotero.Prefs.clear(FOLDS);
            fill(web({ abstract: LONG + " " + LONG }));
            click(moreOf());
            const body = pane.querySelector(".wv-pp-ip-body");
            body.scrollTop = moreOf().getBoundingClientRect().top - body.getBoundingClientRect().top - 40;
            assert.isBelow(at("abstract"), -40, "fixture: read to its end");
            click(moreOf());
            assert.closeTo(at("abstract"), 0, 1, "Less: the abstract's first lines");

            Zotero.Prefs.set(FOLDS, "abstract:0");
            fill(web({ abstract: LONG }));
            secOf(pane).setAttribute("open", "");
            assert.isOk(await wvT.waitFor(() => (!moreOf().hidden && lines() === 4 ? true : null), 3000, 30), "unfolded: four lines and More");
        }
        finally { pane.style.cssText = keep; Zotero.Prefs.clear(PIN); Zotero.Prefs.clear(FOLDS); }
    });

    it("a long one, whole: not cut nor squeezed; the pane's sections scroll, its head stays", async function () {
        Zotero.Prefs.set(FOLDS, "abstract-whole:1");
        const pane = fill(web({ abstract: LONG }));
        const abs = pane.querySelector(".wv-pp-ip-abstext"), body = pane.querySelector(".wv-pp-ip-body"), head = pane.querySelector(".wv-pp-ip-head");
        assert.strictEqual(txt(abs), LONG, "the whole text");
        assert.isAtMost(abs.scrollHeight, abs.clientHeight + 1, "nothing cut");
        const keep = pane.style.cssText;
        try {
            // Its rules on the height are the page's grid's; here the pane is made short.
            pane.style.setProperty("height", "300px", "important");
            pane.style.setProperty("min-height", "0", "important");
            pane.style.setProperty("align-self", "start");
            assert.isAbove(body.scrollHeight, body.clientHeight, "more than the pane holds");
            const top = head.getBoundingClientRect().top;
            body.scrollTop = 80;
            await wvT.sleep(30);   // fixed-wait: scroll.
            assert.isAbove(body.scrollTop, 0, "it scrolls");
            assert.closeTo(head.getBoundingClientRect().top, top, 0.5, "the head does not");
            assert.strictEqual(pane.scrollTop, 0);
        }
        finally { pane.style.cssText = keep; Zotero.Prefs.clear(FOLDS); }
    });

    it("no abstract: nothing, no empty heading", function () {
        for (const w of [{}, { abstract: "" }, { abstract: "   " }]) {
            const pane = fill(web(w));
            assert.isNull(pane.querySelector("[data-wv-pp-ip='abstract']"), JSON.stringify(w));
            assert.isNull(secOf(pane), JSON.stringify(w));
            assert.isNull(pane.querySelector("[data-wv-ip-nav='abstract']"), "nor in the side navigation");
            assert.isOk(pane.querySelector("[data-wv-pp-ip='notinlib']"), "the rest of the pane drawn");
        }
    });

    it("a work your libraries hold: Zotero's abstractNote under the same heading, no source line; none: no heading", function () {
        let pane = fill(lib(P));
        assert.strictEqual(pane.getAttribute("data-wv-pp-ip"), "lib");
        assert.strictEqual(txt(secOf(pane).querySelector(".head .title")), heading());
        const all = pane.querySelectorAll("[data-wv-pp-ip='abstract']");
        assert.lengthOf(all, 1, "never OpenAlex's beside it");
        const abs = all[0].querySelector(".wv-pp-ip-abstext");
        assert.strictEqual(txt(abs), "WV-TEST Zotero's own abstract of the item.");
        assert.strictEqual(win.getComputedStyle(abs).userSelect, "text", "selectable");
        assert.isNull(pane.querySelector("[data-wv-pp-ip='abstract-src']"), "no source line: the user's own item");
        pane = fill(lib(Q));
        assert.isNull(secOf(pane), "no abstract: no heading");
        assert.isNull(pane.querySelector(".wv-pp-ip-abstext"));
    });

    it("from the list: a cached work's abstract (the Refresh's) when its row is selected, with the Refresh's date", async function () {
        const row = (id) => q(".wv-pp-wlist .wv-pp-work[data-wv-pp-work='" + id + "']");
        assert.isOk(await wvT.waitFor(() => (row("W8810099111") ? true : null), 10000, 50), "the cached work's row");
        wv._wvPeopleWorkSelect(win, row("W8810099111"), {});
        const box = ip().querySelector("[data-wv-pp-ip='abstract']");
        assert.isOk(box, "its abstract");
        assert.strictEqual(txt(box.querySelector(".wv-pp-ip-abstext")), SHORT);
        assert.include(txt(box.querySelector("[data-wv-pp-ip='abstract-src']")), DATE.slice(0, 10), "the Refresh's date");
        wv._wvPeopleWorkSelect(win, row("W8810099112"), {});
        assert.isNull(ip().querySelector("[data-wv-pp-ip='abstract']"), "the other has none");
        wv._wvPeopleWorkSelect(win, null, { list: q(".wv-pp-wlist") });
    });

    it("at the pane's narrowest width: the abstract wraps inside it, no sideways scroll", async function () {
        const pane = ip();
        const keep = pane.style.width;
        try {
            pane.style.width = "260px";
            fill(web({ abstract: LONG.replace("word5 ", "Supercalifragilisticexpialidociouslylongunbrokenword ") }));
            await wvT.sleep(30);   // fixed-wait: layout.
            const box = pane.querySelector("[data-wv-pp-ip='abstract']");
            for (const el of box.children) if (!el.hidden) assert.isAtMost(Math.round(el.getBoundingClientRect().right), Math.round(pane.getBoundingClientRect().right), "inside the pane: " + el.className);
            assert.isAtMost(pane.scrollWidth, pane.clientWidth, "no sideways scroll");
            const body = pane.querySelector(".wv-pp-ip-body");
            assert.isAtMost(body.scrollWidth, body.clientWidth, "nor in the sections");
        }
        finally { pane.style.width = keep; }
    });

    // The pane's pictures, light and dark (design review): only when WV_TEST_OUT names a folder (.claude/rules/tests.md),
    // as <WV_TEST_OUT>/pabs-shots/<state>-<width>-<light|dark>-z<major>.png, the pane's own box drawn from the window.
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "pabs-shots") : ""; }
        catch (e) { return ""; }
    };
    async function shot(name) {
        const doc = win.document;
        await wvT.sleep(200);   // fixed-wait: layout and the theme's repaint.
        const r = ip().getBoundingClientRect();
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 900)), 1, "white");
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(shotDir(), name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }

    it("pictures of the pane, light and dark, default and narrowest width (only with WV_TEST_OUT)", async function () {
        if (!shotDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        const pane = ip();
        const keep = pane.style.width;
        // The pane as tall as its content for the pictures (this fixture's list has two works, so the pane is short
        // and would show its first lines only); its own scrolling is the spec's above.
        pane.style.alignSelf = "start";
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                for (const [wname, width] of [["default", ""], ["narrow", "260px"]]) {
                    pane.style.width = width;
                    fill(web({ abstract: LONG }));
                    await shot("web-long-" + wname + "-" + tone);
                    Zotero.Prefs.set(FOLDS, "abstract-whole:1");
                    fill(web({ abstract: LONG }));
                    await shot("web-long-whole-" + wname + "-" + tone);
                    Zotero.Prefs.clear(FOLDS);
                    fill(web({ abstract: SHORT }));
                    await shot("web-short-" + wname + "-" + tone);
                    fill(web({}));
                    await shot("web-none-" + wname + "-" + tone);
                    fill(lib(P));
                    await shot("lib-" + wname + "-" + tone);
                    fill(lib(Q));
                    await shot("lib-none-" + wname + "-" + tone);
                }
            }
        }
        finally {
            pane.style.width = keep;
            pane.style.alignSelf = "";
            Services.prefs.clearUserPref(DARK);
        }
    });
});
