/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils, wvT */

// A whole list opened by a press in the section Connections (src/lib/rows-rest.ts; MJT 2026-12-27, "draw the rows that fill the
// pane first, the rest in slices after that, so that the press answers as fast as before"): what the press draws, that nothing
// moves while the rest comes, and that the keys reach the rows not there yet. All invented.

describe("Weavero — a whole list in the section “Connections”: its first rows at once, the rest after", function () {
    this.timeout(180000);
    const PREF = "weavero.itemPaneConnections", saved = [], made = [], written = [], REFS = 110, CITERS = 60, SHOWN = { references: REFS, citing: 50 };
    let wv, L, win, zp, P, REST, flush = false, folded = null;

    const until = (f, what, ms = 60000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 10).then((r) => { assert.isOk(r, what); return r; });
    const sec = () => Array.from(zp.itemPane.querySelectorAll("item-details item-pane-custom-section")).find((s) => String(s.dataset.pane).endsWith("-weavero-connections"));
    const kind = (k) => sec().querySelector('.wv-conn-kind[data-kind="' + k + '"]');
    const listOf = (k) => kind(k) && kind(k).querySelector(".wv-refs-sec-list, .wv-cb-list");
    const rows = (k) => Array.from(listOf(k) ? listOf(k).children : []).filter((r) => r.matches(".wv-refs-sec-row"));
    const pane = () => sec().closest(".zotero-view-item");
    const key = (el, k, o = {}) => el.dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
    const accel = Zotero.isMac ? { metaKey: true } : { ctrlKey: true };
    const low = () => { const w = win.innerHeight; return Math.ceil(w / 60); };

    function pdf(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)"), put = (x, y, size, t) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(t) + ") Tj ET\n";
        const pages = [put(72, 740, 14, title) + put(72, 700, 10, "We study drops and films, as others did before us.") + put(72, 686, 10, "Our results agree with the literature cited below.")];
        for (let i = 0; i < entries.length; i += 24) { let p = i ? "" : put(72, 740, 12, "References"), y = 715; entries.slice(i, i + 24).forEach((e, k) => { p += put(72, y, 9, "[" + (i + k + 1) + "]") + put(96, y, 9, e[0]); y -= 11; p += put(96, y, 9, e[1]); y -= 15; }); pages.push(p); }
        const n = pages.length, objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_p, i) => (4 + i) + " 0 R").join(" ") + "] /Count " + n + " >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            ...pages.map((_p, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " + (4 + n + i) + " 0 R >>"), ...pages.map((p) => "<< /Length " + p.length + " >>\nstream\n" + p + "endstream")];
        let body = "%PDF-1.4\n"; const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const x = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + x + "\n%%EOF\n";
    }
    async function article(name, year, title, doi) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const [f, v] of [["title", title], ["date", String(year)], ["DOI", doi]]) if (v) it.setField(f, v);
        it.setCreators([{ creatorType: "author", lastName: name, firstName: "J." }]);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        return it;
    }
    /** The button of `k` pressed, it alone lit; `then` is called in the task that drew its list, before anything else runs. */
    async function open(k, then) {
        Zotero.Prefs.set(PREF + ".shown", "");
        wv._wvConnSecRefresh();
        await until(() => kind("references") && kind("citing") && !kind("references").hasAttribute("data-whole") && !kind("citing").hasAttribute("data-whole"), "none lit");
        pane().scrollTop = 0;
        sec().scrollIntoView({ block: "start" });
        let got = null, err = null;
        const mo = new win.MutationObserver(() => {
            if (got || !kind(k) || !kind(k).hasAttribute("data-whole") || !rows(k).length) return;
            got = { first: rows(k).length };
            try { if (then) then(got); } catch (e) { err = e; }
        });
        mo.observe(sec(), { childList: true, subtree: true, attributes: true });
        try {
            sec().querySelector('.wv-conn-show > [data-kind="' + k + '"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            await until(() => got, "the whole list of " + k);
        }
        finally { mo.disconnect(); }
        if (err) throw err;
        return got;
    }

    before(async function () {
        made.length = 0;
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib(); win = Zotero.getMainWindow(); zp = win.ZoteroPane;
        for (const p of [PREF, PREF + ".shown", PREF + ".folded", "weavero.citedByOnlineAuto", "weavero.suggestedTab"]) saved.push([p, Zotero.Prefs.get(p)]);
        Zotero.Prefs.set("weavero.citedByOnlineAuto", false);
        Zotero.Prefs.set("weavero.suggestedTab", false);
        wv._wvPeopleGet = async () => ({ meta: { count: 0, next_cursor: null }, results: [] });
        P = await article("Marrowby", 2021, "A long survey of splashes", "10.5555/wv-rest-0");
        REST = await article("Restwick", 1999, "Nothing leads here");
        const cap = (s) => s[0].toUpperCase() + s.slice(1), word = (i) => "bdfgklmnprst"[i % 12] + "aeiou"[i % 5] + "lmnrs"[Math.floor(i / 12) % 5] + "aeiou"[Math.floor(i / 5) % 5] + "nd" + "aeiou"[Math.floor(i / 25) % 5] + "r";
        const path = PathUtils.join(PathUtils.tempDir, "wv-rest-" + Date.now() + ".pdf");
        // Some of one line, some of two, so that a row's height is not all the others'.
        await IOUtils.writeUTF8(path, pdf("A long survey of splashes", Array.from({ length: REFS }, (_x, i) => [cap(word(i)) + ", J. " + (1900 + i) + " Splashes of kind " + word(i + 7) + (i % 3 ? " on plates that are heated, tilted, curved and moved" : "") + ".", "J. Test Mech. " + (100 + i) + ", 11-40."])));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: P.id });
        await IOUtils.remove(path);
        made.push(att);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await until(() => !wv._wvCbRunning, "no pass");
        await wv._wvCbPass("spec");
        await until(() => !wv._wvCbRunning, "the pass");
        await wv._wvCbFlush();
        flush = true;
        wv._wvCbFlush = async () => {};   // the citing papers below are in the index alone, never on the disk
        wv._wvCbPass = async () => {};   // and a pass would take them out again: their PDFs are not in the library
        await until(() => !wv._wvCbRunning, "no pass left");
        const lib = Zotero.Libraries.userLibraryID, citers = [];
        await Zotero.DB.executeTransaction(async () => {
            for (let i = 0; i < CITERS; i++) {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = lib;
                it.setField("title", "A later paper of kind " + word(i));
                it.setField("date", String(2022 + i % 4));
                it.setCreators([{ creatorType: "author", lastName: cap(word(i + 3)), firstName: "A." }]);
                await it.save();
                citers.push(it);
            }
        });
        made.push(...citers);
        await wv._wvRefsFlush();
        citers.forEach((it, i) => { L.wvCbPut(wv._wvCbIx, 1730000000 + i, { s: "ft:1:1", src: "ft", p: it.id, l: lib, g: 1, c: [[0, P.id]] }); written.push(1730000000 + i); });
        wv._wvCbWorksCache = null;
        wv._wvConnForget();
        Zotero.Prefs.set(PREF + ".folded", "");
        Zotero.Prefs.set(PREF + ".shown", "");
        Zotero.Prefs.set(PREF, "one");
        if (zp.itemPane.collapsed) zp.itemPane.collapsed = false;
        await zp.selectItem(REST.id);
        await zp.selectItem(P.id);
        await until(() => sec() && kind("references") && kind("citing") && kind("citing").querySelector(".wv-refs-sec-row"), "the section");
        // Zotero's Attachments above it changes height by itself, its preview once it is loaded; it folds little by little.
        const files = pane().querySelector('collapsible-section[data-pane="attachments"], [data-pane="attachments"] > collapsible-section');
        if (files.open) { folded = files; files.open = false; }
        let last = NaN, still = 0;
        await until(() => { const y = pane().scrollTop + sec().getBoundingClientRect().top; still = Math.abs(y - last) < 0.5 ? still + 1 : 0; last = y; return still >= 40; }, "the pane is drawn");
    });
    after(async function () {
        if (folded) folded.open = true;
        if (flush) { delete wv._wvCbFlush; delete wv._wvCbPass; }
        delete wv._wvPeopleGet;
        for (const a of written) L.wvCbDrop(wv._wvCbIx, a);
        for (const [p, v] of saved) { if (v === undefined) Zotero.Prefs.clear(p); else Zotero.Prefs.set(p, v); }
        await wvT.erase(...made.slice().reverse());
    });

    for (const k of ["references", "citing"]) {
        it(k + ": the press draws the rows that fill the window; the others come by themselves, in their order, and nothing moves", async function () {
            const seen = [];
            const got = await open(k, (g) => { g.top = rows(k)[4].getBoundingClientRect().top; g.high = listOf(k).getBoundingClientRect().height; });
            assert.isBelow(got.first, SHOWN[k], "not all in the task of the press");
            assert.isAtLeast(got.first, low(), "the window is full");
            const row = rows(k)[4], list = listOf(k);
            await until(() => { seen.push([rows(k).length, row.getBoundingClientRect().top, list.getBoundingClientRect().height, pane().scrollTop]); return rows(k).length === SHOWN[k] && !list.style.minHeight; }, "all of them", 20000).catch((e) => { throw new Error(e.message + " -- " + JSON.stringify({ n: rows(k).length, same: listOf(k) === list, there: list.isConnected, own: list.children.length, min: list.style.minHeight })); });
            const end = seen[seen.length - 1];
            for (const [n, y, h, at] of seen.concat([[got.first, got.top, end[2], end[3]]])) {
                assert.approximately(y, end[1], 1, "a row stays where it is, with " + n + " there");
                assert.approximately(at, end[3], 1, "nor is the pane scrolled");
                // The first look can fall before the first paint, with the height only guessed.
                if (n > got.first) assert.isAtLeast(h, end[2] * 0.85, "the list has its height from the start, with " + n + " there");
            }
            assert.isTrue(listOf(k) === list && rows(k)[4] === row, "the same list");
            const ids = rows(k).map((r) => r.getAttribute("data-wv-refs-entry") || r.textContent);
            assert.strictEqual(new Set(ids).size, SHOWN[k], "each once");
            // Drawn at once by another way in, they are the same, in the same order.
            wv[k === "citing" ? "_wvCbSecRedraw" : "_wvRefsSecRedraw"](listOf(k).closest(".body"));
            assert.deepEqual(rows(k).map((r) => r.getAttribute("data-wv-refs-entry") || r.textContent), ids, "in their order");
        });

        it(k + ": Down from the last row there goes on to the next, at once", async function () {
            await open(k, (g) => {
                const last = rows(k)[g.first - 1];
                last.setAttribute("tabindex", "0");
                last.focus();
                key(last, "ArrowDown");
                g.at = rows(k).indexOf(win.document.activeElement);
            }).then((g) => { assert.isBelow(g.first, SHOWN[k]); assert.strictEqual(g.at, g.first, "the row after it"); });
            await until(() => rows(k).length === SHOWN[k], "and the rest comes");
            assert.isTrue(rows(k).includes(win.document.activeElement), "the keyboard stays on its row");
        });

        it(k + ": Ctrl+A selects the rows not there yet too", async function () {
            await open(k, (g) => {
                const row = rows(k)[0];
                assert.strictEqual(listOf(k).getAttribute("aria-multiselectable"), "true");
                row.setAttribute("tabindex", "0");
                row.focus();
                key(row, "a", accel);
                g.on = rows(k).filter((r) => r.hasAttribute("data-wv-refs-sel")).length;
            }).then((g) => { assert.isBelow(g.first, SHOWN[k]); assert.strictEqual(g.on, SHOWN[k], "all of them"); });
            assert.strictEqual(listOf(k).style.minHeight, "", "nothing more to come");
            key(rows(k)[0], "ArrowDown");
        });
    }

    it("another paper while the rest comes: nothing of the one before is drawn", async function () {
        await open("references", () => { void zp.selectItem(REST.id); });
        await until(() => !kind("references") || !rows("references").length, "the other paper");
        await wvT.sleep(300);   // fixed-wait: rows that came after it would have by now.
        assert.strictEqual(kind("references") ? rows("references").length : 0, 0);
        await zp.selectItem(P.id);
        await until(() => rows("references").length === REFS, "and back: all of them");
    });
});
