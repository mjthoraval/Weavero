/* global describe, it, before, after, afterEach, assert, Zotero, PathUtils, IOUtils, wvT */

// A PDF attached to the paper in view (refspane357, 2026-12-27): References follows without another paper being selected, and
// without Cited By, whose pass reads a new PDF 90 s later at the earliest -- it is held back here. Until then the section said
// "This item has no PDF ..." under a paper that had one, or stayed hidden after the PDF had been read in a tab.
// Every paper and name is invented; nothing is asked online (an offer is only shown).

describe("Weavero — References after a PDF is attached to the paper in view", function () {
    this.timeout(120000);
    const made = [], NO_PDF = "This item has no PDF to read its references from.";
    let wv, win, reader = null, n = 0;

    const LINES = [["WV-TEST a paper that gets its PDF late", "We study drops and films, as others did before us [1, 2, 3]."],
        ["References", "[1] Adams, J., Brown, K. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120.",
            "[2] Davis, M. & Evans, P. 2019 Bubble entrapment beneath falling droplets of viscous oil.", "Phys. Rev. Test 4, 053601.",
            "[3] Quinn, R. 2017 Capillary waves on a stretched liquid sheet at high speed.", "J. Test Mech. 820, 1-20."]];
    /** Two pages of LINES; a number in brackets stands apart, as a printed list's. */
    function pdf() {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const c = LINES.map((ls) => {
            const at = (x, y, t) => "BT /F1 10 Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
            let y = 755, list = false;
            return ls.map((t) => {
                const m = /^(\[\d\]) (.*)$/.exec(t);
                list = list || !!m;
                y -= list && !m ? 11 : 15;
                return m ? at(72, y, m[1]) + at(90, y, m[2]) : at(list ? 90 : 72, y, t);
            }).join("");
        });
        const page = (k) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + k + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            ...c.map((s) => "<< /Length " + s.length + " >>\nstream\n" + s + "endstream")];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    /** A paper with a DOI and no file, selected in the library, its section saying so. */
    async function paperInView() {
        const it = await wvT.createItem("journalArticle", { title: "WV-TEST a paper that gets its PDF late " + ++n, date: "2024", DOI: "10.5555/wv.late." + n });
        made.push(it);
        win.Zotero_Tabs.select("zotero-pane");
        await win.ZoteroPane.selectItem(it.id);
        await shows("the line", () => said() === NO_PDF);
        await intoView();
        return it;
    }
    async function attach(it) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-late-" + n + "-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: it.id });
        await IOUtils.remove(path);
        made.push(att);
        return att;
    }
    const sec = () => { const s = win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-references"]'); return s && !(/** @type {any} */ (s)).hidden ? s : null; };
    const said = () => { const s = sec(), b = s && s.querySelector(".wv-refs-online-say"); return b ? b.textContent : ""; };
    const rows = () => { const s = sec(); return s ? Array.from(s.querySelectorAll(".wv-refs-sec-row")).filter((r) => r.getBoundingClientRect().height > 0) : []; };
    const pane = () => /** @type {any} */ (win.document.querySelector("#zotero-item-pane item-details"));
    /** What there is, and what Zotero holds back (as test/refs-fulltext.spec.js says it), for a failure's message. */
    function state() {
        const s = /** @type {any} */ (win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-references"]')), it = win.ZoteroPane.getSelectedItems()[0];
        const look = it && wv._wvRefsLibProbes && wv._wvRefsLibProbes.get(it.id);
        return JSON.stringify({ shown: !!sec(), said: said(), rows: rows().length, skip: s && s.skipRender, sync: s && s._syncRenderPending, async: s && s._asyncRenderPending,
            inView: !!(s && pane().isPaneVisible(s.dataset.pane)), look: look && { att: look.att, kind: look.kind, why: look.why, atts: look.atts, busy: look.busy } });
    }
    async function shows(what, fn, ms) { assert.ok(await wvT.waitFor(fn, ms || 8000, 50), what + ": " + state()); }
    /** The section scrolled into view: out of view, Zotero leaves one that owes a redraw until the scroll that shows it. */
    async function intoView() {
        await shows("the section", () => sec());
        await pane().scrollToPane(/** @type {any} */ (sec()).dataset.pane, "instant");
        await shows("the section in view", () => pane().isPaneVisible(/** @type {any} */ (sec()).dataset.pane));
    }
    /** Back in the library, the paper not selected again. */
    async function back(it) {
        win.Zotero_Tabs.select("zotero-pane");
        assert.equal(win.ZoteroPane.getSelectedItems()[0].id, it.id, "fixture: still selected");
        await intoView();
    }
    /** `att` opened in a tab and its references read there. */
    async function readInTab(att) {
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "the PDF opened");
        assert.ok(await wvT.waitFor(() => { const d = wv._wvRefsDocRows(reader); return d && d.total === 3; }, 40000, 100), "fixture: its three references read in the tab");
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(function () {
        wv = wvT.plugin();
        for (const m of ["_wvRefsLibProbe", "_wvRefsLibRecheck", "_wvRefsDocRows", "_wvCbPass"]) wvT.method(m);
        win = Zotero.getMainWindow();
        // Cited By's pass would read the PDF too and hide the fault: none runs here.
        wv._wvCbPass = async () => {};
    });
    afterEach(function () { if (reader) wvT.closeReaderTab(reader); reader = null; });
    after(async function () {
        delete wv._wvCbPass;
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        await wvT.erase(...made.slice().reverse());
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("the PDF is attached: the section no longer says that there is none", async function () {
        await attach(await paperInView());
        await shows("the line is gone", () => said() !== NO_PDF, 4000);
    });

    it("then read in a tab: back in the library its references are there, the paper not selected again", async function () {
        const it = await paperInView();
        await readInTab(await attach(it));
        await back(it);
        await shows("its three references", () => rows().length === 3);
    });

    it("the section in view when the PDF's tab opened: back in the library its references are there with no scroll, nothing chosen", async function () {
        const it = await paperInView();
        const att = await attach(it);
        await readInTab(att);
        assert.equal(rows().length, 0, "fixture: not drawn while the PDF is in front");
        win.Zotero_Tabs.select("zotero-pane");
        assert.equal(win.ZoteroPane.getSelectedItems()[0].id, it.id, "fixture: still selected");
        await shows("its three references, unscrolled", () => rows().length === 3);
        assert.isTrue(pane().isPaneVisible(/** @type {any} */ (sec()).dataset.pane), "fixture: the section in view, this test having scrolled nothing: " + state());
    });

    it("the PDF in the trash: its list goes and the section says that there is no PDF; out of it, the list is back; erased, it goes for good", async function () {
        const it = await paperInView(), att = await attach(it);
        await readInTab(att);
        wvT.closeReaderTab(reader); reader = null;
        await back(it);
        await shows("its three references", () => rows().length === 3);
        att.deleted = true; await att.saveTx();
        await shows("no PDF", () => said() === NO_PDF && !rows().length);
        att.deleted = false; await att.saveTx();
        await shows("the three again", () => rows().length === 3);
        made.splice(made.indexOf(att), 1);
        await att.eraseTx();
        await shows("no PDF, erased", () => said() === NO_PDF && !rows().length);
    });

    it("the same in the one section, Connections: its References line counts the three, and none once the PDF is in the trash", async function () {
        await wvT.withPref("weavero.itemPaneConnections", "one", async () => {
            const one = () => { const s = /** @type {any} */ (win.document.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-connections"]')); return s && !s.hidden ? s : null; };
            const count = () => { const s = one(), c = s && s.querySelector('.wv-conn-kind[data-kind="references"] .wv-conn-count'); return c ? parseInt(c.textContent.replace(/[\u2066-\u2069]/g, ""), 10) || 0 : 0; };
            const it = await wvT.createItem("journalArticle", { title: "WV-TEST a paper that gets its PDF late " + ++n, date: "2024", DOI: "10.5555/wv.late." + n });
            made.push(it);
            win.Zotero_Tabs.select("zotero-pane");
            await win.ZoteroPane.selectItem(it.id);
            const att = await attach(it);
            await readInTab(att);
            win.Zotero_Tabs.select("zotero-pane");
            assert.equal(win.ZoteroPane.getSelectedItems()[0].id, it.id, "fixture: still selected");
            await shows("Connections", () => one());
            await pane().scrollToPane(one().dataset.pane, "instant");
            assert.ok(await wvT.waitFor(() => count() === 3, 8000, 50), "three references, not " + count() + ": " + state());
            att.deleted = true; await att.saveTx();
            assert.ok(await wvT.waitFor(() => count() === 0, 8000, 50), "none of a PDF in the trash: " + count());
        });
    });
});
