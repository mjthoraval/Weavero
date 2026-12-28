/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils, wvT */

// Citing Papers beside a PDF in a window of its own: a row answers as beside a PDF in a tab (cited-by.ts _wvCbSecCtx). On Zotero 10
// that window's item pane has a made-up tab id: its rows were taken for the library's, whose click only selects, with a Split View
// that has no place there (2026-12-27).
//
// The fixture, all invented: A, whose PDF is looked at; B, whose PDF prints A in its references.

describe("Weavero — Citing Papers in a reader window: a click opens the citing PDF", function () {
    this.timeout(180000);
    const PREF = "weavero.itemPaneConnections", made = [], saved = [];
    let wv, win, A, B, pdfA, pdfB, own = null;

    const line = (a, y, t, j) => [a + ", J. & Second, K. " + y + " " + t + ".", j + "."];
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = put(72, 740, 14, title), y = 700;
        for (const t of ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."]) { p1 += put(72, y, 10, t); y -= 14; }
        let p2 = put(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => { p2 += put(72, y, 8, "[" + (i + 1) + "]") + put(90, y, 8, a); y -= 10; p2 += put(90, y, 8, c); y -= 14; });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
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
    async function article(name, year, title) {
        const it = await wvT.createItem("journalArticle", { title, date: String(year) });
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "J." }]);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-citewin-" + item.id + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const a = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([a.id], { complete: true });
        made.push(a);
        return a;
    }
    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    /** The reader of `att` in the window it has of its own. */
    const theirs = () => /** @type {any[]} */ (Zotero.Reader._readers).find((r) => r.itemID === pdfA.id && r._window && r._window !== win && !r._window.closed);
    const pane = () => {
        const w = theirs()._window, id = theirs().tabID;
        if (w.ZoteroContextPane && w.ZoteroContextPane.collapsed) w.ZoteroContextPane.collapsed = false;
        const d = w.document.getElementById("wv-reader-item-details") || Array.from(w.document.querySelectorAll("item-details")).find((x) => id && (x.tabID === id || x.dataset.tabId === id));
        return d && d.item && d.item.id === A.id ? d : null;
    };
    const row = () => {
        const s = Array.from(pane().querySelectorAll("item-pane-custom-section")).find((x) => String(x.dataset.pane).endsWith("-weavero-connections")), k = s.querySelector('.wv-conn-kind[data-kind="citing"]');
        if (!k.querySelector(".wv-refs-sec-row")) k.scrollIntoView({ block: "center" });
        return k.querySelector(".wv-refs-sec-row");
    };
    /** The tabs that hold B's PDF, of every main window. */
    const tabs = () => /** @type {any[]} */ (Zotero.getMainWindows()).flatMap((w) => w.Zotero_Tabs._tabs.filter((t) => t.data && t.data.itemID === pdfB.id).map((t) => ({ w, id: t.id })));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvCbSecCtx", "_wvCbOpenAt", "_wvRefsCanSplit"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (const p of [PREF, PREF + ".folded", PREF + ".shown", "weavero.citedByOnlineAuto", "weavero.readerItemPane"]) saved.push([p, Zotero.Prefs.get(p)]);
        Zotero.Prefs.set("weavero.citedByOnlineAuto", false);
        Zotero.Prefs.set("weavero.readerItemPane", true);
        Zotero.Prefs.set(PREF, "one");
        Zotero.Prefs.set(PREF + ".folded", "");
        Zotero.Prefs.set(PREF + ".shown", "");
        A = await article("Tamworthy", 2007, "Rim growth of a droplet hitting a frozen pond");
        B = await article("Wendling", 2022, "What a frozen pond leads to");
        pdfA = await pdfOf(A, [line("Abelwin", 1981, "Jets of brine measured in cells", "J. Test Mech. 200, 1-9")]);
        pdfB = await pdfOf(B, [line("Tamworthy", 2007, "Rim growth of a droplet hitting a frozen pond", "J. Test Mech. 310, 11-40"), line("Bortrik", 1982, "Films of oil measured in cells", "J. Test Mech. 201, 1-9")]);
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await Zotero.Reader.open(pdfA.id, null, { openInWindow: true, allowDuplicate: true });
        await until(theirs, "a reader window", 60000);
        own = theirs()._window;
        await until(() => row(), "the citing paper's row", 60000);
    });

    after(async function () {
        for (const t of tabs()) if (t.w !== own) t.w.Zotero_Tabs.close(t.id);
        if (own && !own.closed) own.close();
        await wvT.waitFor(() => !own || own.closed, 10000, 50);
        for (const [p, v] of saved) { if (v === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, v); }
        wvT.purgeDeadReaders();
        await wvT.erase(...made.slice().reverse());
    });

    it("its rows are those of the PDF looked at: no Split View where the window has no tabs", async function () {
        const r = row(), ctx = wv._wvCbSecCtx(r, A, own.document), acts = Array.from(r.querySelectorAll("[data-wv-cb-act]")).map((b) => b.getAttribute("data-wv-cb-act"));
        assert.isNotOk(ctx.wvLib, "not the library's");
        assert.strictEqual(ctx.itemID, pdfA.id, "the reader of this window");
        assert.include(acts, "tab");
        if (!wvT.nativeWindows()) assert.notInclude(acts, "split", "Split View would split a tab of the main window");
    });

    it("a click opens the citing PDF, at A in its references", async function () {
        const landed = [], real = Object.getOwnPropertyDescriptor(wv, "_wvCbOpenAt"), was = wv._wvCbOpenAt;
        assert.lengthOf(tabs(), 0, "fixture: not open yet");
        wv._wvCbOpenAt = function (ctx, att, cited) { const p = was.call(wv, ctx, att, cited); landed.push([att, cited]); return p; };
        try {
            row().dispatchEvent(new own.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 }));
            await until(() => tabs().length, "the citing PDF opened by a click");
        }
        finally { if (real) Object.defineProperty(wv, "_wvCbOpenAt", real); else delete wv._wvCbOpenAt; }
        assert.deepEqual(landed, [[pdfB.id, A.id]]);
        const t = tabs();
        assert.lengthOf(t, 1, "once");
        // A window of Zotero 10's has no tabs: the main window takes it. On Zotero 11 the window itself does.
        assert.strictEqual(t[0].w, wvT.nativeWindows() ? own : win, "in the window that has tabs");
        assert.isFalse(own.closed, "the window stays");
        await until(() => Zotero.Reader.getByTabID(t[0].id), "its reader");
    });
});
