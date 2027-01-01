/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// Which figure or equation the pointer means where the words of a list or a range are those of several (lib/doc-mentions.ts wvDoMeant):
// the five sentences of the review of 2026-12-29, in the page (a press rings the mark of what it means; on Zotero 11 a click goes there)
// and in Reading Mode. "(2.3)" in "(2.1)-(2.3)" led to (2.2). And the structure data asked again for a PDF that has changed.

describe("Weavero \u2014 the end of a range and each number of a list lead to their own figure or equation", function () {
    this.timeout(180000);
    const Cu = Components.utils;
    let wv, att, reader, ir;
    const LINES = ["Drops falling on soft solids spread, splash or bounce depending on the impact speed and the", "stiffness of the substrate. We study the first instants of the impact with high-speed imaging"];
    const EQS = ["2.1", "2.2", "2.3", "3.2"];
    /** The start of a sentence, what follows, and what its last (first) number is. */
    const SAID = [
        ["Combining (2.1)\u2013(2.3)", " gives the height of the drop and the time of its contact.", "equation", "2.3"],
        ["Figures 2\u20134", " show the three regimes of the impact on the soft solid.", "figure", "4"],
        ["Combining (3.2) and (2.1)", " gives the width of the drop at the end of the contact.", "equation", "3.2"],
        ["Figs. 4 and 2", " show the first and the last of these regimes on the gel.", "figure", "4"],
        ["Combining (2.1) and (3.2)", " gives the speed of the drop when it leaves the surface.", "equation", "3.2"],
    ];
    function pdf() {
        const text = (font, x, y, size, t) => "BT /" + font + " " + size + " Tf " + x + " " + y + " Td (" + t.replace(/[\\()]/g, "\\$&").replace(/\u2013/g, "\\226") + ") Tj ET\n";
        const prose = (y) => LINES.map((l, i) => text("F1", 72, y - 13 * i, 10, l)).join("");
        const p = [1, 2, 3, 4].map((n) => (n === 1 ? text("F2", 72, 720, 14, "1. Introduction") : "") + prose(698) + "0.2 0.4 0.8 rg 150 400 300 180 re f 0 g\n" + text("F1", 72, 370, 9, "Figure " + n + ". The regime number " + n + ". A drop falls on a gel."));
        p.push(text("F2", 72, 720, 14, "2. Methods") + EQS.map((n, i) => prose(690 - 120 * i) + text("F1", 220, 640 - 120 * i, 11, "a = b + c") + text("F1", 500, 640 - 120 * i, 11, "(" + n + ")")).join(""));
        p.push(prose(720) + SAID.map((s, i) => text("F1", 72, 660 - 60 * i, 10, s[0] + s[1]) + text("F1", 72, 647 - 60 * i, 10, LINES[1])).join(""));
        const o = [], n = p.length;
        o[1] = "<< /Type /Catalog /Pages 2 0 R >>";
        o[2] = "<< /Type /Pages /Kids [" + p.map((_, i) => 5 + i + " 0 R").join(" ") + "] /Count " + n + " >>";
        o[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
        o[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
        p.forEach((s, i) => {
            o[5 + i] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (5 + n + i) + " 0 R >>";
            o[5 + n + i] = "<< /Length " + s.length + " >>\nstream\n" + s + "endstream";
        });
        let body = "%PDF-1.4\n", x = "xref\n0 " + o.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < o.length; i++) { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += i + " 0 obj\n" + o[i] + "\nendobj\n"; }
        return body + x + "trailer\n<< /Size " + o.length + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    const page = () => { const v = ir._primaryView; return { v, app: v._iframeWindow.PDFViewerApplication, doc: v._iframeWindow.document }; };
    const marks = () => Array.from(page().doc.querySelectorAll(".wv-olv-marks .wv-olv-mark"));
    /** All that the text names, of every page: the marks themselves stand on the pages near the one in sight. */
    const named = () => { const l = page().doc.querySelector(".wv-olv-marks"); return (l && l._wvOlvM && Array.from(l._wvOlvM.marked)) || []; };
    const said = () => named().map((o) => o.num).sort().join(" ");
    const TEXT_PAGE = 5;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvOlvRmHit", "_wvOlvPressed", "_wvOutlineSdtRequest"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-range-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, pdf());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path);
        reader = await wvT.openReaderTab(att.id);
        assert.ok(reader, "the reader");
        ir = Cu.waiveXrays(reader._internalReader);
        assert.ok(await wvT.waitFor(() => { try { return page().app.pdfViewer.pagesCount === 6; } catch (e) { return false; } }, 30000), "the PDF");
        assert.ok(await wvT.waitFor(() => marks().length > 0, 30000), "marks");
        assert.equal(said(), "2 2.1 2.2 2.3 3 3.2 4", "fixture: what the text names");
    });
    after(async function () {
        try { wvT.closeReaderTab(reader); } catch (e) {}
        await wvT.sleep(300);   // fixed-wait: the reader's own closing writes
        await wvT.erase(att);
    });

    for (const [start, , kind, num] of SAID) {
        it("in the page, " + start + ": " + num, async function () {
            const { v, app } = page(), w = v._iframeWindow, box = app.pdfViewer.container;
            const o = named().find((x) => x.kind === kind && x.num === num), m = o.refs.find((x) => x.text.startsWith(start));
            assert.ok(m, "fixture: its mention, of " + o.refs.map((x) => x.text).join(" | "));
            const b = m.boxes[m.boxes.length - 1], pg = app.pdfViewer._pages[TEXT_PAGE];
            assert.equal(b[0], TEXT_PAGE);
            // The words in the middle of the view: the last ones are under its edge with the page at its top.
            const px = b[3] - 3, py = (b[2] + b[4]) / 2;
            box.scrollTop = pg.div.offsetTop + pg.viewport.convertToViewportPoint(px, py)[1] - box.clientHeight / 2;
            const composed = typeof v._documentData?._composePage === "function";
            const links = () => Array.from((v._pdfPages[TEXT_PAGE] || {}).overlays || []).filter((q) => q.type === "internal-link" && q.position && Array.from(q.position.rects).some((z) => z[0] <= px && z[2] >= px && z[1] <= py && z[3] >= py));
            if (composed) assert.ok(await wvT.waitFor(() => links().length > 0, 20000), "a link there");
            // The marks come with the pages near the one in sight, a moment after the scroll: the ring is looked for in the press itself.
            assert.ok(await wvT.waitFor(() => marks().some((k) => k._wvOlvO.kind === kind && k._wvOlvO.num === num), 10000, 10), "fixture: its mark is made");
            const at = pg.viewport.convertToViewportPoint(px, py), r = pg.div.getBoundingClientRect(), x = r.left + pg.div.clientLeft + at[0], y = r.top + pg.div.clientTop + at[1];
            const ev = (type, more) => { const el = w.document.elementFromPoint(x, y) || w.document.body; el.dispatchEvent(new (type.startsWith("pointer") ? w.PointerEvent : w.MouseEvent)(type, Cu.cloneInto(Object.assign({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, more), w))); };
            const under = w.document.elementFromPoint(x, y);
            assert.ok(under && under.closest(".page"), "fixture: the page is under the pointer, at " + Math.round(y) + " of " + box.clientHeight);
            ev("pointerdown", { buttons: 1 });
            ev("mousedown", { buttons: 1 });
            assert.deepEqual(marks().filter((k) => k.hasAttribute("data-wv-came")).map((k) => k._wvOlvO.num), [num], "the ring");
            ev("pointerup");
            if (!composed) return;
            const to = app.pdfViewer._pages[o.page], top = () => to.div.offsetTop + to.div.clientTop + to.viewport.convertToViewportPoint(0, o.rect[3])[1] - box.scrollTop;
            // An equation a quarter down the view; a figure whole, its caption in sight.
            const there = () => (kind === "equation" ? Math.abs(top() - box.clientHeight / 4) < 12 : top() > 0 && top() < box.clientHeight);
            assert.ok(await wvT.waitFor(there, 8000), "a click goes to it: " + Math.round(top()) + " of " + box.clientHeight + "; links to " + links().map((l) => l.destinationPosition && l.destinationPosition.pageIndex + ":" + Array.from(l.destinationPosition.rects[0]).map(Math.round)).join(" | "));
        });
    }

    it("in Reading Mode, the same", async function () {
        await ir._setReadingMode(true, true);
        const sdt = () => ir._primarySDTView, st = () => { const l = sdt() && wv._wvOlvRmLayer(sdt()); return l && l._wvOlvR; };
        await sdt().initializedPromise;
        try {
            const hits = () => (st() ? Array.from(st().hits.values()).flat() : []);
            assert.ok(await wvT.waitFor(() => new Set(hits().map((h) => h.o)).size === 7, 20000), "the words found: " + hits().map((h) => String(h.range)).join(" | "));
            const got = SAID.map(([start, , kind, num]) => {
                const h = hits().filter((x) => x.o.kind === kind && x.o.num === num && x.o.refs[x.n].text.startsWith(start)).pop();
                if (!h) return start + ": no words";
                const w = sdt()._iframeWindow;
                h.range.startContainer.parentElement.scrollIntoView({ block: "center" });
                const q = Array.from(h.range.getClientRects()).pop(), x = q.right - 2, y = q.top + q.height / 2, el = w.document.elementFromPoint(x, y) || w.document.body;
                el.dispatchEvent(new w.MouseEvent("mousemove", Cu.cloneInto({ clientX: x, clientY: y, bubbles: true, cancelable: true, composed: true }, w)));
                return start + ": " + (st().over ? st().over.o.num : null);
            });
            assert.deepEqual(got, SAID.map(([start, , , num]) => start + ": " + num));
        }
        finally { await ir._setReadingMode(true, false); }
    });

    it("structure data that has come is asked for again once the PDF is newer; never again and again when what comes is no good", async function () {
        const SDT = /** @type {any} */ (Zotero).SDT, real = SDT.getPack, own = {}, r = { itemID: att.id, _item: att };
        let given = 0;   // to this reader: Zotero, and the open tab, ask for the same data

        let stamp = "sdt:1";
        const stub = (k, f) => { own[k] = Object.prototype.hasOwnProperty.call(wv, k) ? wv[k] : undefined; wv[k] = f; };
        SDT.getPack = async () => ({ ok: true });
        stub("_wvOutlineSdtStamp", async () => stamp);
        stub("_wvOlvPack", (to) => { if (to === r) given++; });
        stub("_wvOutlineSdtRefresh", async () => {});
        try {
            const ask = async () => { const n = given; wv._wvOutlineSdtRequest(r); await wvT.waitFor(() => given > n, 1500); return given; };
            assert.equal(await ask(), 1);
            assert.equal(await ask(), 2, "the PDF has changed: asked again");
            stamp = "";
            assert.equal(await ask(), 3);
            assert.equal(await ask(), 3, "what came is no good for this file: not asked at each draw");
        }
        finally {
            SDT.getPack = real;
            for (const k of Object.keys(own)) { if (own[k] === undefined) delete wv[k]; else wv[k] = own[k]; }
        }
    });
});
