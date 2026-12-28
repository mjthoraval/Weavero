/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// "Suggested" in the one section Connections (src/modules/connections-suggested.ts; MJT 2026-12-26: "Suggested should be a tab in
// the Weavero section, rather than a separate section"): what the paper and the user's papers linked to it lead to, the same list as
// the Suggested tab's, with the reasons; nothing asked of OpenAlex.
//
// The fixture, all invented: P cites A and B, both in the library with a PDF, and Own, in none. A and B cite X0 both, X1..X3 (A) and
// X4..X6 (B); A cites Own too. So P with its two linked papers leads to seven works, Own left out; P alone to Own, as in the tab.
// LONE has no list, and one item link: with nothing at all the section says so in one sentence.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/section-suggested/<state>-<light|dark>-z<major>.png.

describe("Weavero — Suggested in the section Connections", function () {
    this.timeout(180000);
    const PREF = "weavero.itemPaneConnections", DARK = "ui.systemUsesDarkTheme", made = [], saved = [], calls = [];
    let wv, win, zp, P, LONE;

    const line = (a, y, t, j) => [a + ", J. & Second, K. " + y + " " + t + ".", j + "."];
    /** Two pages: a body, then "References" and a numbered list (as test/cited-by.spec.js builds its own). */
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = put(72, 740, 14, title), y = 700;
        for (const t of ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => { p2 += put(72, y, 9, "[" + (i + 1) + "]") + put(90, y, 9, a); y -= 11; p2 += put(90, y, 9, c); y -= 15; });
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
    async function article([name, year, title], doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", String(year));
        if (doi) it.setField("DOI", doi);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "J." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-set-" + item.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }
    const X = [["Eskerby", 2001, "Crown formation in shallow layers of oil"], ["Farrowin", 2006, "High speed imaging of the first contact time"], ["Gildenhu", 2013, "Rebound of cold droplets from waxed leaves"],
        ["Halvorne", 2015, "Bubble bursting at the surface of brine"], ["Ingelram", 1993, "Capillary retraction of thin liquid lamellae"], ["Jorvanel", 2018, "Acoustic signature of a falling raindrop"], ["Dunmorel", 2011, "Spreading laws of shear thinning paint drops"]];
    /** @type {any} */
    const OWN = ["Zellmar", 1990, "An older paper about splashes"];
    /** @type {any} */
    const A = ["Tamsin", 2007, "Rim growth of a droplet hitting a frozen pond"];
    /** @type {any} */
    const B = ["Brisketh", 2003, "Splash thresholds on roughened copper plates"];
    const refs = (l) => l.map((r) => line(r[0], r[1], r[2], "J. Test Mech. 310, 11-40"));

    const until = (f, what, ms = 20000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const sec = () => Array.from(zp.itemPane.querySelectorAll("item-details item-pane-custom-section")).find((s) => String(s.dataset.pane).endsWith("-weavero-connections"));
    const $ = (s) => sec().querySelector(s), $$ = (s) => Array.from(sec().querySelectorAll(s));
    const text = (el) => (el ? String(el.textContent).replace(/[\u2066-\u2069]/g, "").trim() : null);
    const BOX = '.wv-conn-kind[data-kind="suggested"]', chip = () => $('.wv-conn-show > [data-kind="suggested"]'), head = () => text($(BOX + " .wv-conn-count"));
    const rows = () => $$(BOX + " .wv-cs-row"), whys = () => $$(BOX + " .wv-cs-why").map(text), keys = () => rows().map((r) => r.getAttribute("data-wv-conn-row").slice(1));
    const press = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const known = async (n) => {
        const now = () => { const s = sec(), c = s && chip(); return c ? text(c.querySelector(".wv-conn-n")) : null; };
        const ok = await wvT.waitFor(() => now() === String(n), 60000, 50);
        assert.isOk(ok, "its number: " + n + ", not " + now() + "; " + (sec() ? text(sec().querySelector(".wv-conn")) : "no section") + "; selected " + zp.getSelectedItems().map((i) => i.id === P.id ? "P" : i.id === LONE.id ? "LONE" : i.id));
    };
    async function shot(state) {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "section-suggested");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            sec().scrollIntoView({ block: "start" });
            await wvT.sleep(500);   // fixed-wait: the theme settles before the picture.
            const r = sec().getBoundingClientRect(), bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 2, "white");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }
    const pick = async (k) => {
        press($(BOX + " .wv-cs-base > button"));
        const mi = await until(() => win.document.querySelector('[data-wv-conn-choice="' + k + '"]'), "the menu"), pop = mi.closest("menupopup");
        await until(() => pop.state === "open", "open");
        mi.dispatchEvent(new win.Event("command", { bubbles: true }));
        pop.hidePopup();
        await until(() => !pop.isConnected || pop.state === "closed", "closed");
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvConnSecBuild", "_wvSgOpen", "_wvPeopleGet", "_wvCbPass", "_wvCbKeptForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        zp = win.ZoteroPane;
        for (const p of [PREF, PREF + ".folded", PREF + ".shown", "weavero.citedByOnlineAuto", "weavero.suggestedTab"]) saved.push([p, Zotero.Prefs.get(p)]);
        Zotero.Prefs.set("weavero.citedByOnlineAuto", false);
        wv._wvPeopleGet = async (url) => { calls.push(url); return { meta: { count: 0, next_cursor: null }, results: [] }; };
        const a = await article(A), b = await article(B);
        await pdfOf(a, refs([X[0], X[1], X[2], X[3], OWN]));
        await pdfOf(b, refs([X[0], X[4], X[5], X[6]]));
        P = await article(["Lindqvist", 2019, "Oblique impacts on a moving film"]);
        await pdfOf(P, refs([A, B, OWN]));
        LONE = await article(["Nobodin", 1999, "A paper alone in the world"]);
        LONE.addRelatedItem(made[0]);
        await LONE.saveTx();
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        Zotero.Prefs.clear(PREF + ".folded");
        Zotero.Prefs.set(PREF + ".shown", "");
        Zotero.Prefs.set("weavero.suggestedTab", true);
        if (zp.itemPane.collapsed) zp.itemPane.collapsed = false;
        Zotero.Prefs.set(PREF, "one");
        await zp.selectItem(P.id);   // before the wait: with no paper selected the pane may hold no section
        await until(sec, "the one section");
    });

    after(async function () {
        delete wv._wvPeopleGet;
        for (const [p, v] of saved) { if (v === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, v); }
        await wvT.erase(...made.slice().reverse());
    });

    it("the last icon, with its number; its line is folded at first", async function () {
        await known(7);
        assert.deepEqual($$(".wv-conn-show > [data-kind]").map((c) => c.dataset.kind), ["references", "citing", "links", "backlinks", "suggested"]);
        assert.strictEqual(chip().getAttribute("aria-label"), "7 Suggested");
        assert.include($(BOX + " .wv-conn-line .wv-conn-ic") && win.getComputedStyle($(BOX + " .wv-conn-ic")).backgroundImage, "svg", "its icon");
        assert.strictEqual(head(), "7 Suggested");
        assert.strictEqual($(BOX + " .wv-conn-count").title, "Left out: 1 work that this paper cites or that cites it.");
        assert.strictEqual($$(".wv-conn-kind").pop().dataset.kind, "suggested", "after the others");
        assert.lengthOf(rows(), 0);
        assert.strictEqual($(BOX + " .wv-conn-count").getAttribute("aria-expanded"), "false");
        await shot("folded");
    });

    it("unfolded: three, each with its reason in one line; the one both lead to first", async function () {
        press($(BOX + " .wv-conn-count"));
        await until(() => rows().length === 3, "three rows");
        assert.strictEqual(whys()[0], "Cited by 2 of these papers");
        assert.match(whys()[1], /^Cited by (Tamsin 2007|Brisketh 2003)$/);
        assert.match(text(rows()[0].querySelector(".wv-refs-sec-text")), /^Eskerby and Second 2001 Crown formation in shallow layers of oil/);
        assert.strictEqual(text($(BOX + " .wv-conn-all")), "Show All 7");
        assert.isNull($(BOX + " .wv-cs-tab"), "“Show All” opens the tab here");
        assert.isNull($(BOX + " .wv-cs-base"), "what it is based on: when it is shown alone");
        for (const r of rows()) assert.isAtMost(r.getBoundingClientRect().height, 48, "two lines");
        assert.isAtMost($(".wv-conn").scrollWidth, $(".wv-conn").clientWidth + 1, "nothing wider than the pane");
        await shot("few");
    });

    it("its icon lit: all seven, as the tab draws them, and what they are based on; an icon at the end of its line opens the tab on this paper, the same list", async function () {
        press(chip());
        await until(() => rows().length === 7 && $$(".wv-conn-kind").length === 1, "all seven, alone");
        assert.match(text(rows()[0].querySelector(".wv-refs-sec-text")), /^Eskerby and Second 2001 Crown formation in shallow layers of oil$/, "the same row as beside the others");
        for (const r of rows()) assert.isAtMost(r.getBoundingClientRect().height, 48, "two lines");
        assert.strictEqual(text($(BOX + " .wv-cs-base > button")), "This Paper and Your 2 Linked to It");
        const here = keys();
        assert.strictEqual(new Set(here).size, 7);
        assert.isNull($(BOX + " .wv-conn-rows .wv-conn-all"), "nothing more to show");
        // Beside the window's button in the section's head: the same box, icon and ink, whatever the pane's width.
        const tabBtn = () => $(BOX + " .wv-conn-line > toolbarbutton.wv-cs-tab"), winBtn = () => sec().querySelector("collapsible-section > .head > toolbarbutton.wv-conn-window"), p = win.document.getElementById("zotero-item-pane"), had = [p.getAttribute("width"), p.style.width, Zotero.Prefs.get("weavero.connectionsWindow")];
        try {
            Zotero.Prefs.set("weavero.connectionsWindow", true);
            await until(() => winBtn() && !winBtn().hidden && winBtn().getBoundingClientRect().width, "the window's button");
            for (const px of [420, 320, 230]) {
                p.setAttribute("width", String(px));
                p.style.width = px + "px";
                await wvT.sleep(400);   // fixed-wait: the pane's new width, the heads laid out after it.
                await shot("lit-" + px);
                const a = tabBtn(), b = winBtn(), r = a.getBoundingClientRect(), s = b.getBoundingClientRect(), icon = (x) => x.querySelector(".toolbarbutton-icon").getBoundingClientRect(), line = $(BOX + " .wv-conn-line").getBoundingClientRect();
                assert.deepEqual([r.width, r.height, icon(a).width, icon(a).height], [s.width, s.height, icon(b).width, icon(b).height], px + " px: the same box and icon");
                for (const k of ["color", "fill", "borderRadius", "padding", "opacity"]) assert.strictEqual(win.getComputedStyle(a)[k], win.getComputedStyle(b)[k], px + " px: the same " + k);
                assert.approximately(icon(a).left + icon(a).width / 2, r.left + r.width / 2, 0.5, px + " px: centred");
                assert.approximately(icon(a).top + icon(a).height / 2, r.top + r.height / 2, 0.5, px + " px: centred, up and down");
                assert.approximately(r.top + r.height / 2, line.top + line.height / 2, 0.5, px + " px: in the middle of its line");
                assert.approximately(r.right, line.right, 1, px + " px: at the line's end");
                const n = $(BOX + " .wv-conn-count");
                assert.isAtMost(n.scrollWidth, n.clientWidth + 1, px + " px: the name is not cut");
                assert.isAtMost(n.getBoundingClientRect().right, r.left + 0.5, px + " px: nothing over it");
            }
        }
        finally {
            if (had[0] === null) p.removeAttribute("width"); else p.setAttribute("width", had[0]);
            p.style.width = had[1];
            if (had[2] === undefined) Zotero.Prefs.clear("weavero.connectionsWindow"); else Zotero.Prefs.set("weavero.connectionsWindow", had[2]);
        }
        await wvT.sleep(400);   // fixed-wait: the width back.
        const choice = $(BOX + " .wv-cs-base > button"), based = $(BOX + " .wv-cs-base > span").getBoundingClientRect();
        assert.isAtMost(choice.scrollWidth, choice.clientWidth + 1, "the choice is not cut");
        assert.isBelow(based.height, 30, "Based On in one line");
        assert.isNull($(BOX + " .wv-cs-base > .wv-conn-all"), "no words for it under the line");
        const go = tabBtn();
        assert.deepEqual(["tooltiptext", "aria-label", "tabindex"].map((x) => go.getAttribute(x)), ["Open in the Suggested Tab", "Open in the Suggested Tab", "0"]);
        go.focus();
        assert.isTrue(win.document.activeElement === go, "the keyboard reaches it");
        go.doCommand();
        const view = await until(() => { const v = wv._wvSgViewOf(win); return v && v.calc && v.calc.rows && !v.busy && v; }, "the tab", 60000);
        assert.deepEqual(JSON.parse(JSON.stringify(view.base)), { kind: "items", lib: P.libraryID, keys: [P.key] });
        assert.deepEqual(view.calc.rows.map((r) => r.key), here, "the same, in the same order");
        assert.lengthOf(view.calc.rows, 7);
        const Z = win.Zotero_Tabs;
        Z.close(Z._tabs.find((t) => t.type === "weavero-suggested" || /suggested/.test(t.type)).id);
        Z.select("zotero-pane");
        await until(() => rows().length === 7, "back in the library");
    });

    it("the paper alone, chosen under “Based On”: the works it cites that are in no library; the linked ones again", async function () {
        await pick("alone");
        await known(1);
        await until(() => rows().length === 1 && /Zellmar/.test(text(rows()[0])), "the one work");
        assert.strictEqual(text($(BOX + " .wv-cs-base > button")), "This Paper Alone");
        await shot("alone");
        await pick("linked");
        await known(7);
        await until(() => rows().length === 7, "seven again");
    });

    it("another paper, with no list and no link: one line says so, no icon; back at once on the first", async function () {
        await zp.selectItem(LONE.id);
        await until(() => text($(".wv-conn")) === "No references, citing papers or links.", "said");
        assert.isNull(chip());
        await zp.selectItem(P.id);
        await known(7);
        press(chip());
        await until(() => $$(".wv-conn-kind").length === 5, "all five again");
    });

    it("the list of the papers is not there yet: said so, not that a PDF is read; counted once it is. Citing Papers turned off: no line", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsIndexEnsure"), ensure = wv._wvRefsIndexEnsure, note = () => text($(BOX + " .wv-conn-note")), other = made[0];
        const lit = Zotero.Prefs.get(PREF + ".shown");
        try {
            wv._wvRefsIndexEnsure = async () => null;
            await zp.selectItem(other.id);
            await until(() => zp.getSelectedItems()[0] === other && note() && note() !== "reading the PDF", "no more said to be read, but: " + note());
            assert.strictEqual(note(), "not ready yet");
            assert.isNull(chip().querySelector(".wv-conn-n"), "no number");
            press(chip());
            await until(() => text($(BOX + " .wv-cs-say")) === "The list of your papers is not ready yet.", "in a sentence too");
            if (own) wv._wvRefsIndexEnsure = ensure; else delete wv._wvRefsIndexEnsure;
            // Ready: its counter has moved.
            wv._wvRefsIx.seq++;
            wv._wvConnSecRefresh();
            const say = () => text($(BOX + " .wv-cs-say"));
            // It may lead to nothing: that is a number too, and another sentence.
            await until(() => /^\d+$/.test(text(chip().querySelector(".wv-conn-n"))) && $(BOX + " .wv-conn-note").hidden && say() !== "The list of your papers is not ready yet.", "counted").catch((e) => { throw new Error(e.message + "; " + text($(".wv-conn"))); });
            wv._wvCbOn = () => false;
            wv._wvConnSecRefresh();
            await until(() => !chip() && !$(BOX), "no line without Citing Papers");
        }
        finally {
            delete wv._wvCbOn;
            if (own) wv._wvRefsIndexEnsure = ensure; else delete wv._wvRefsIndexEnsure;
            Zotero.Prefs.set(PREF + ".shown", lit);
            wv._wvConnSecRefresh();
            await zp.selectItem(P.id);
            await known(7);
        }
    });

    it("crossed out, it has no line; its setting off: no icon either; nothing was asked of OpenAlex", async function () {
        press(chip(), { altKey: true });
        await until(() => chip().dataset.excluded && !$(BOX), "crossed out");
        press($(".wv-conn-let"));
        await until(() => $(BOX), "back");
        // The switch alone draws the section again (b4read, 2026-12-27: the line stayed, its "Show All" dead).
        Zotero.Prefs.set("weavero.suggestedTab", false);
        await until(() => !chip() && !$(BOX), "gone");
        Zotero.Prefs.set("weavero.suggestedTab", true);
        await known(7);
        assert.deepEqual(calls, []);
    });

    // MJT 2026-12-27: "When I focus on the references, I may want to see more references with scrolling."
    it("lit alone, a long list: by pages in the pane's own scrolling, its line in view; a page more moves nothing, a refresh neither; another paper and back: whole at once; not lit, three", async function () {
        const S1 = ["Ab", "Ber", "Cor", "Dal", "Fen"], S2 = ["ner", "wick", "lund", "mor", "tave"], S3 = ["by", "sen", "ow"], liquids = ["milk", "ink", "resin", "syrup", "brine"], grounds = ["glass", "felt", "steel", "sand", "slate"], ways = ["Slow spreading of", "Sudden freezing of", "Fast jets from"];
        const many = Array.from({ length: 75 }, (_x, i) => [S1[i % 5] + S2[Math.floor(i / 5) % 5] + S3[Math.floor(i / 25)], 1950 + i, ways[Math.floor(i / 25)] + " " + liquids[i % 5] + " drops over " + grounds[Math.floor(i / 5) % 5]]);
        /** @type {any[]} */
        const three = [["Quillam", 2010, "Paint that dries in rings"], ["Rostrand", 2014, "Foams between two moving belts"], ["Selwick", 2016, "Mist collected by a wire mesh"]];
        for (const [i, t] of three.entries()) await pdfOf(await article(t), refs(many.slice(i * 25, i * 25 + 25)));
        const Q = await article(["Trevane", 2022, "Rings, foams and mists"]);
        await pdfOf(Q, refs(three));
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        const more = () => $(BOX + " .wv-conn-rows .wv-conn-all"), lineTop = () => $(BOX + " .wv-conn-line").getBoundingClientRect().top, under = () => sec().querySelector("collapsible-section > .head").getBoundingClientRect().bottom;
        await zp.selectItem(Q.id);
        await until(() => chip() && Number(text(chip().querySelector(".wv-conn-n"))) > 60, "what its papers lead to", 60000);
        const n = Number(text(chip().querySelector(".wv-conn-n")));
        if (!chip().hasAttribute("data-selected")) press(chip());
        await until(() => rows().length === 50 && more(), "a first page");
        assert.strictEqual(text(more()), "Show " + (n - 50) + " more");
        assert.isNull($(BOX + " .wv-conn-less, " + BOX + " .wv-sh-less"), "its button puts it away");
        assert.isTrue(rows().every((r) => text(r.querySelector(".wv-refs-sec-text")).length > 12 && text(r.querySelector(".wv-cs-why"))), "each with its words and its reason");
        await shot("whole");
        rows()[40].scrollIntoView({ block: "center" });
        await until(() => Math.abs(lineTop() - under()) < 2, "its line in view, under the section's title");
        const y = () => rows()[40].getBoundingClientRect().top, was = y();
        press(more());
        await until(() => rows().length === n && !more(), "all of them");
        assert.approximately(y(), was, 1, "a page more moves nothing");
        wv._wvConnSecRefresh();
        await wvT.sleep(400);   // fixed-wait: a refresh that draws would have.
        assert.lengthOf(rows(), n);
        assert.approximately(y(), was, 1, "a refresh neither");
        await zp.selectItem(P.id);
        await until(() => rows().length === 7, "another paper's, all of them");
        await zp.selectItem(Q.id);
        await until(() => rows().length === 50, "and back: a page at once");
        press(chip());
        await until(() => rows().length === 3 && text(more()) === "Show All " + n, "beside the others: three");
        assert.deepEqual(calls, [], "nothing asked of OpenAlex");
        await zp.selectItem(P.id);
        await known(7);
    });

    // MJT 2026-12-27, on a row that said "Lesser 1981" alone: "Why no more metadata?"
    it("a reference that shows no title: where it was published in the title's place, the journal in italics; nothing known of it, who and when, then its entry as printed; the same in Suggested, the references and the window", async function () {
        const PLACE = "Thornavel 1981 Proc. R. Soc. A 377, 289", NOTE = "Q. Ostwick, private note on drops (1984).";
        const untitled = [["M. B. Thornavel, Proc. R. Soc. A 377, 289 (1981).", ""], [NOTE, ""]];
        const c = await article(["Umbrecht", 2009, "Sheets of water leaving a round nozzle"]), d = await article(["Vossmeer", 2012, "Waves on a curtain of glycerol"]);
        await pdfOf(c, [...refs([X[0]]), ...untitled]);
        await pdfOf(d, [...refs([X[4]]), ...untitled]);
        const Q = await article(["Wexcombe", 2021, "Two sheets that meet in the air"]);
        await pdfOf(Q, refs([["Umbrecht", 2009, "Sheets of water leaving a round nozzle"], ["Vossmeer", 2012, "Waves on a curtain of glycerol"]]));
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        const one = (tx, what) => {
            assert.strictEqual(text(tx).replace(/\s+/g, " "), PLACE, what);
            const muted = tx.querySelector(".wv-ref-title"), pub = tx.querySelector(".wv-ref-pub"), W = tx.ownerDocument.defaultView;
            assert.strictEqual(text(muted), "Proc. R. Soc. A 377, 289", what + ": in the title's place");
            assert.strictEqual(text(pub), "Proc. R. Soc. A", what);
            assert.strictEqual(W.getComputedStyle(pub).fontStyle, "italic", what + ": the journal");
            assert.isBelow(tx.getBoundingClientRect().height, 26, what + ": one line");
        };
        const whole = (tx, what) => { assert.strictEqual(text(tx), "Ostwick 1984 " + NOTE, what + ": who and when, then as printed"); assert.isBelow(tx.getBoundingClientRect().height, 26, what + ": one line"); };
        const find = (list, word) => list.find((r) => text(r).includes(word));
        try {
            await zp.selectItem(Q.id);
            await until(() => chip() && Number(text(chip().querySelector(".wv-conn-n"))) >= 3, "what its papers lead to");
            if (!chip().hasAttribute("data-selected")) press(chip());
            const sug = await until(() => { const l = rows(); return find(l, "Thornavel") && find(l, "Ostwick") && l; }, "both in Suggested");
            one(find(sug, "Thornavel").querySelector(".wv-refs-sec-text"), "Suggested");
            whole(find(sug, "Ostwick").querySelector(".wv-refs-sec-text"), "Suggested");
            await shot("untitled");
            press(chip());
            // Among the four kinds: the references of a paper that cites both.
            await zp.selectItem(c.id);
            const REF = '.wv-conn-kind[data-kind="references"] [data-wv-conn-row]';
            const own = await until(() => { const l = $$(REF); return find(l, "Thornavel") && find(l, "Ostwick") && l; }, "both in the references");
            one(find(own, "Thornavel").querySelector(".wv-refs-sec-text"), "the references");
            whole(find(own, "Ostwick").querySelector(".wv-refs-sec-text"), "the references");
            wv._wvConnOpen(win, c);
            const W = await until(() => { const n = wv._wvConnNow(); return n && n.win && !n.busy && n.win.document.querySelectorAll(".wv-conn-side .wv-conn-row").length >= 3 && n.win; }, "the window", 60000);
            const lines = Array.from(W.document.querySelectorAll(".wv-conn-side > .wv-conn-papers > .wv-conn-row")), at = find(lines, "Thornavel");
            one(at.querySelector("[data-wv-ref]"), "the window");
            assert.lengthOf(text(at).match(/377/g), 1, "the window: said once");
            whole(find(lines, "Ostwick").querySelector("[data-wv-ref]"), "the window");
        }
        finally {
            const n = wv._wvConnNow();
            if (n && n.win) n.win.close();
        }
    });
});
