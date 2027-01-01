/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils */

// References: a PDF read before shows the list kept by the Cited by index, its structure read once the
// rows are on the screen (refspeed150, 2026-12-26; lib/ref-kept.ts, modules/refs-kept.ts). The list is
// the one read from the structure, or the structure is read first: a file without the field (an older
// version's), another title, a kept list that is not the structure's.
// The fixture: a two-page paper whose three numbered entries Zotero's structure data flags.

describe("Weavero — references: the list kept from the last reading", function () {
    this.timeout(240000);
    const made = [];
    let wv, win, parent, att, reader, plain, texts;

    const ENTRIES = [
        ["Lund, A. 2012 Drops spreading on a cooled plate in dry air.", "J. Test Mech. 701, 31-50."],
        ["Mori, T., Okada, K. & Perez, L. 2014 Bubbles rising in a column of a viscous liquid.", "Phys. Rev. Test 3, 023601."],
        ["Nash, P. 2016 A reference that is in no library of the test profile.", "Exp. Test Fluids 57, 19."],
    ];

    function fixturePDF() {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const p1 = line(72, 740, 14, "WV-TEST the marks come soon") + line(72, 700, 10, "Drops spread [1], and bubbles rise [2]; [3] too.");
        let p2 = line(72, 740, 12, "References");
        let y = 715;
        ENTRIES.forEach(([a, c], i) => { p2 += line(72, y, 9, "[" + (i + 1) + "]"); p2 += line(90, y, 9, a); y -= 11; p2 += line(90, y, 9, c); y -= 15; });
        const objs = [
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream",
            "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream",
        ];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article(title, date, first) {
        const it = new Zotero.Item("journalArticle");
        it.setField("title", title);
        it.setField("date", date);
        it.setCreators([{ creatorType: "author", lastName: first, firstName: "A." }]);
        await it.saveTx();
        return it;
    }
    const bare = (es) => JSON.stringify(es.map((e) => { const o = { ...e }; delete o.cites; return Object.keys(o).sort().map((k) => [k, o[k]]); }));
    const now = () => (wv._wvRefsEntriesNow && wv._wvRefsEntriesNow.get(att.id)) || null;
    const file = async () => { try { return JSON.parse(await IOUtils.readUTF8(wv._wvCbEntPath(att.id), { decompress: true })); } catch (e) { return null; } };
    /** The file once `ok` says so of it, null after `ms` (wvT.waitFor takes no async check). */
    async function fileWhen(ok, ms) {
        for (const b = wvT.budget(ms); ; await wvT.sleep(50)) {
            const d = await file();
            if (d && ok(d)) return d;
            if (b.over()) return null;
        }
    }
    async function shut() {
        const r = reader;
        reader = null;
        // The library's pane, in front once the tab is closed, reads the list of the paper it shows.
        if (win) win.ZoteroPane.itemsView.selection.clearSelection();
        if (!r) return;
        wvT.closeReaderTab(r);
        assert.ok(await wvT.waitFor(() => !Zotero.Reader._readers.includes(r), 10000, 20), "its tab closed");
        // The write it had started ends after the list is whole; one not started yet does not start once the tab is closed.
        assert.ok(await wvT.waitFor(() => !writes.size, 20000, 20), "its writes of the file ended");
    }
    const writes = new Set();
    /** What was stored as the paper's list since it was last forgotten, by whom and when: said when an opening read none (31 Dec 2026). */
    const came = /** @type {string[]} */ ([]);
    let from = "?", forgot = Date.now();
    /** Set while open() runs; the library's pane waits for it. `reads`: the pane's readings under way. */
    let turn = /** @type {Promise<void> | null} */ (null);
    const reads = new Set();
    function noted() {
        for (const [m, who] of [["_wvRefsCachedEntries", "the library's pane, from the structure"], ["_wvRefsStoredEntries", "the library's pane, from the index"]]) {
            if (Object.hasOwn(wv, m)) continue;
            const was = wv[m];
            wv[m] = async function (...a) {
                if (a[0] !== att.id) return was.apply(this, a);
                // While open() runs, the library's pane has the list the reader read, as when the reader is first: the pane was first in
                // one run of three (its list 257 ms after it was forgotten, 31 Dec 2026) and the reader then read none.
                if (turn) { await turn; const known = now(); if (known) return known; }
                const p = was.apply(this, a);
                reads.add(p);
                try { const l = await p; if (l) from = who; return l; }
                finally { reads.delete(p); }
            };
        }
        const map = /** @type {any} */ (wv._wvRefsEntriesNow);
        if (map && !Object.hasOwn(map, "set")) map.set = function (k, l) {
            if (k === att.id) came.push("+" + (Date.now() - forgot) + " ms, " + (wv._wvRefsListEarly(l) ? "the kept file, " : "") + from + ", " + l.length);
            return Object.getPrototypeOf(this).set.call(this, k, l);
        };
    }
    /** `doc` in the place of the file. The case before may have ended with its tab open and its write under way: that one would end over `doc`. */
    const put = async (doc) => { await shut(); await IOUtils.writeUTF8(wv._wvCbEntPath(att.id), JSON.stringify(doc), { compress: true }); };
    const isWhole = () => { const l = now(); return !!l && l.length > 0 && !wv._wvRefsListEarly(l); };

    /** The PDF opened as in a new session: nothing of its list known. Every list it had, in order, `early` or not. */
    async function open() {
        await shut();
        noted();
        let read = () => {};
        turn = new Promise((ok) => { read = ok; });
        const seen = [], had = wv._wvRefsEntries;
        let opened = 0;
        try {
            assert.ok(await wvT.waitFor(() => !reads.size, 20000, 20), "the library's pane reads no list now");
            await wvT.sleep(50);   // fixed-wait: what it had read is stored in a step of its own
            came.length = 0;
            from = "?";
            forgot = Date.now();
            wv._wvRefsForget(att.id);
            wv._wvRefsEntries = async function (...a) { const r = await had.apply(this, a); from = "the reader"; seen.push({ list: r, early: this._wvRefsListEarly(r), text: bare(r) }); return r; };
            opened = Date.now() - forgot;
            reader = await wvT.openReaderTab(att.id);
            assert.ok(await wvT.waitFor(isWhole, 60000, 50), "its list is there, whole");
        }
        finally { delete wv._wvRefsEntries; turn = null; read(); }
        assert.isAbove(seen.length, 0, "fixture: the reader read its list, nobody before it; " + "stored: " + (came.join("; ") || "nothing") + "; opened at +" + opened + " ms, the library shows the paper " + win.ZoteroPane.getSelectedItems(true).includes(parent.id));
        return seen;
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvRefsEntries", "_wvRefsForget", "_wvRefsListEarly", "_wvCbEntPath", "_wvCbPass", "_wvCbKeptDoc", "_wvRefsKeptWrite", "_wvRefsListAwaited"]) wvT.method(m);
        const write = wv._wvRefsKeptWrite;
        wv._wvRefsKeptWrite = function (...x) {
            const p = write.apply(this, x), off = () => writes.delete(p);
            writes.add(p);
            p.then(off, off);
            return p;
        };
        win = Zotero.getMainWindow();
        parent = await article("WV-TEST the kept list", "2026", "Tester");
        made.push(parent);
        made.push(await article("Drops spreading on a cooled plate in dry air", "2012", "Lund"));
        const tmp = PathUtils.join(PathUtils.tempDir, "wv-refs-kept-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(tmp, fixturePDF());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(tmp), parentItemID: parent.id });
        await IOUtils.remove(tmp, { ignoreAbsent: true });
        made.push(att);
        await wv._wvRefsIndexEnsure();
    });

    after(async function () {
        await shut();
        delete wv._wvRefsKeptWrite;
        for (const m of ["_wvRefsCachedEntries", "_wvRefsStoredEntries"]) delete wv[m];
        if (wv._wvRefsEntriesNow) delete (/** @type {any} */ (wv._wvRefsEntriesNow)).set;
        win.Zotero_Tabs.select("zotero-pane");
        await wvT.erase(...made.slice().reverse());
        await wv._wvRefsIndexEnsure();
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("the first opening reads the structure; the index then keeps the list with its texts", async function () {
        const seen = await open();
        assert.isFalse(seen[0].early, "nothing kept yet");
        assert.lengthOf(seen[0].list, ENTRIES.length);
        plain = seen[0].text;
        await wv._wvCbPass("spec", [att.id]);
        assert.ok(await fileWhen((d) => d.src === "sdt" && !!d.d, 60000), "the index's file has the list");
        const d = await file();
        assert.lengthOf(d.d.e, d.x.length);
        texts = d.x.slice();
        assert.equal(d.d.t, "WV-TEST the kept list");
    });

    it("the next opening shows the kept list, the same; its citing places join the same entries", async function () {
        // Zotero's structure of this small paper says no citing place: one given to what is read of it.
        const cite = { page: 0, rects: [[0, 100, 698, 112, 708]] };
        const had = wv._wvRefsWalkLater;
        let seen;
        wv._wvRefsWalkLater = async function (...a) { const r = await had.apply(this, a); r[1].cites = [cite]; return r; };
        try { seen = await open(); }
        finally { delete wv._wvRefsWalkLater; }
        assert.isTrue(seen[0].early, "from what was kept");
        assert.equal(seen[0].text, plain, "texts, boxes, links and labels as read from the structure");
        assert.equal(now(), seen[0].list, "the list was not replaced");
        assert.deepEqual(now()[1].cites[0], cite, "the places read after the rows are its entry's");
    });

    it("a file without the field (an older version's): the structure first, then kept", async function () {
        const d = await file();
        delete d.d;
        await put(d);
        const seen = await open();
        assert.isFalse(seen[0].early);
        assert.ok(await fileWhen((f) => !!f.d, 20000), "kept for the next time");
        const f = await file();
        delete f.d;
        assert.deepEqual(f, d, "and nothing else of the file changed");
    });

    it("a kept list that is not the structure's gives way to it, and is put right", async function () {
        const d = await file();
        d.d.e[0].rects[0][1] += 40;
        await put(d);
        await open();
        assert.ok(await wvT.waitFor(() => isWhole() && bare(now()) === plain, 30000, 50), "the structure's list stands");
        assert.ok(await fileWhen((f) => f.d.e[0].rects[0][1] !== d.d.e[0].rects[0][1], 20000), "the file too");
    });

    it("a kept list whose texts are not the structure's: drawn once more, then gone from the file, so the next opening reads the structure first", async function () {
        const d = await file(), text = d.x[0] + " Not in the PDF.";
        d.x[0] = text;
        let back = null;
        try {
            await put(d);
            const seen = await open();
            assert.isTrue(seen[0].early, "fixture: the changed list is taken first");
            assert.include(seen[0].list[0].text, "Not in the PDF.", "fixture: with its own text");
            assert.ok(await wvT.waitFor(() => isWhole() && bare(now()) === plain, 30000, 50), "the structure's list stands");
            const f = await fileWhen((x) => !x.d, 20000);
            assert.ok(f, "the list is gone from the file");
            assert.equal(f.x[0], text, "its texts are the index's to write");
            const next = await open();
            assert.isFalse(next[0].early, "the structure first");
            assert.ok(next.every((x) => x.text === plain), "one list, drawn once");
        }
        finally {   // the next cases read this file
            d.x[0] = texts[0];
            delete d.d;
            await put(d);
            await open();
            back = await fileWhen((x) => !!x.d, 20000);
        }
        assert.ok(back, "with the right texts the list is kept again");
    });

    it("a reference whose item the user chose: from the first moment of the next opening its answer is the chosen item, and after Let Weavero Decide never that choice", async function () {
        // Two items of one title and year, each with another of the entry's authors: it could be either.
        const title = ENTRIES[1][0].replace(/^.*?2014 /, "").replace(/\.$/, "");
        const two = [await article(title, "2014", "Okada"), await article(title, "2014", "Perez")];
        made.push(...two);
        await wvT.sleep(50);
        await wv._wvRefsFlush();
        /** The second entry's answer at each moment of an opening, from the time its list is there. */
        const answers = async () => {
            const seen = [];
            let going = true;
            await shut();
            wv._wvRefsForget(att.id);
            const look = (async () => {
                for (; going; await wvT.sleep(5)) {
                    const l = now(), r = l && Zotero.Reader._readers.find((x) => x && x.itemID === att.id);
                    if (!r || !wv._wvRefsIx) continue;
                    const a = wv._wvRefsChoiceOf(r, l[1]), h = a && a.hit, s = JSON.stringify({ early: wv._wvRefsListEarly(l), first: h ? h.ids[0] : 0, chosen: !!(h && h.pick), amb: !!(h && h.amb) });
                    if (seen[seen.length - 1] !== s) seen.push(s);
                }
            })();
            try { await open(); await wvT.waitFor(() => seen.length && !JSON.parse(seen[seen.length - 1]).early, 5000, 20); }
            finally { going = false; await look; }
            return seen.map((s) => JSON.parse(s));
        };
        const before = await answers();
        assert.ok(before.length && before.every((a) => a.amb && !a.chosen), "fixture: it could be either: " + JSON.stringify(before));
        const ask = wv._wvRefsChoiceOf(reader, now()[1]), other = two.map((i) => i.id).find((i) => i !== before[0].first);
        try {
            assert.isTrue(await wv._wvRcChoose(att.id, 1, ask.h, other, two.map((i) => i.id)));
            const after = await answers();
            assert.isTrue(after[0].early, "from the kept list");
            assert.ok(after.every((a) => a.chosen && a.first === other), "the chosen item, always: " + JSON.stringify(after));
        }
        finally { await wv._wvRcDecide(att.id, ask.h); }
        const back = await answers();
        assert.isTrue(back[0].early, "from the kept list");
        assert.ok(back.every((a) => a.amb && !a.chosen), "either again, always: " + JSON.stringify(back));
        assert.notInclude(JSON.stringify(await file()), "\"pick\"", "no choice in the kept file");
    });

    it("another title of the paper: the structure first", async function () {
        parent.setField("title", "WV-TEST the kept list, renamed");
        await parent.saveTx();
        const seen = await open();
        assert.isFalse(seen[0].early);
    });

    // The line "Zotero is reading this PDF: 57%…" (modules/refs-reading.ts), with Zotero's reading made to
    // last `ms` and to say the progress `pcts`. What the section showed, every 20 ms.
    async function slowly(ms, pcts) {
        const SDT = /** @type {any} */ (Zotero).SDT, had = SDT.getPack, own = Object.prototype.hasOwnProperty.call(SDT, "getPack");
        await shut();
        wv._wvRefsForget(att.id);
        await IOUtils.remove(wv._wvCbEntPath(att.id), { ignoreAbsent: true });
        // A first reading: no structure cache either, from which the library's pane would give the list at once.
        await IOUtils.remove(PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-sdt-cache"), { ignoreAbsent: true });
        let from = 0;
        SDT.getPack = async function (id, opts) {
            if (id === att.id && opts && opts.onProgress) {
                // The reader's own panel asks for the same reading (Zotero's reader.js), before or after: counted from the first.
                from = from || Date.now();
                for (const p of pcts) { opts.onProgress(p); await wvT.sleep(ms / pcts.length); }
            }
            // Zotero's own progress is not passed on: `pcts` is all that is said.
            return had.call(this, id, id === att.id && opts ? { ...opts, onProgress: undefined } : opts);
        };
        const saw = [], tabs = win.Zotero_Tabs;
        const section = () => win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + tabs.selectedID + '"] item-pane-custom-section[data-pane$="weavero-references"]');
        let going = true, seen = false;
        const look = (async () => {
            while (going) {
                // Zotero draws a section once it is scrolled to (refs-cites.spec.js readerSection).
                const sec = seen ? null : section();
                if (sec && !sec.hidden) { seen = true; sec.closest("item-details").scrollToPane(wv._wvRefsSecKey, "instant"); }
                const l = win.document.querySelector("item-pane-custom-section:not([hidden]) .wv-refs-sec-reading"), last = saw[saw.length - 1];
                const text = l ? l.textContent : "", sec1 = section(), how = sec1 ? (sec1.hidden ? "hidden" : "shown") : "none";
                if (from && (!last || last.text !== text || last.how !== how)) saw.push({ at: Date.now() - from, text, how, node: l });
                await wvT.sleep(20);
            }
        })();
        try {
            win.ZoteroContextPane.collapsed = false;
            reader = await wvT.openReaderTab(att.id);
            assert.ok(await wvT.waitFor(() => win.document.querySelectorAll("item-pane-custom-section:not([hidden]) .wv-refs-sec [data-wv-refs-entry]").length >= ENTRIES.length && isWhole(), 60000, 50), "the list is drawn");
        }
        finally { going = false; await look; if (own) SDT.getPack = had; else delete SDT.getPack; }
        assert.isNull(win.document.querySelector(".wv-refs-sec-reading"), "no line beside the list");
        return saw;
    }

    it("a long first reading: after a second, the line with Zotero's progress, in place, then the list", async function () {
        const was = win.ZoteroContextPane.collapsed;
        try {
            const saw = await slowly(4000, [3, 41.8, 41.9, 90]), on = saw.filter((s) => s.text);
            assert.isAbove(on.length, 1, JSON.stringify(saw.map((s) => [s.at, s.text, s.how])));
            assert.isAtLeast(on[0].at, 950, "not before a second");
            assert.include(on[on.length - 1].text, "90");
            assert.ok(on.some((s) => s.text.includes("41") && !s.text.includes("41.")), "a whole number");
            assert.equal(new Set(on.map((s) => s.node)).size, 1, "the same line, its words changed");
        }
        finally { win.ZoteroContextPane.collapsed = was; }
    });

    it("a quick one: no line", async function () {
        const was = win.ZoteroContextPane.collapsed;
        try { assert.deepEqual((await slowly(400, [10, 80])).filter((s) => s.text), []); }
        finally { win.ZoteroContextPane.collapsed = was; }
    });

    // A reading that fails (Zotero's worker, a file busy): nothing asked for the list again, the section stayed away until
    // something drew it anew 30 s later or more (52 s once, 2026-12-27). `bad`: how many readings fail.
    // Nothing kept stands for them: the index's own pass (cited-by.ts START_DELAY_MS, 30 s after the start, when this comes in a
    // run of this file alone) writes the file taken away here, and the list was there with no reading: 4 runs of 5, 2026-12-30.
    async function failing(bad, until) {
        const had = wv._wvRefsWalk, was = win.ZoteroContextPane.collapsed, reads = [], kept = wv._wvCbKeptDoc;
        await shut();
        wv._wvRefsForget(att.id);
        await IOUtils.remove(wv._wvCbEntPath(att.id), { ignoreAbsent: true });
        wv._wvCbKeptDoc = async function (a) { return a && a.id === att.id ? null : kept.call(this, a); };
        wv._wvRefsWalk = function (s, id, ...a) {
            if (id === att.id) { reads.push(Date.now()); if (reads.length <= bad) throw new Error("wvT: a reading that fails"); }
            return had.call(this, s, id, ...a);
        };
        const rows = () => win.document.querySelectorAll("#zotero-context-pane item-pane-custom-section:not([hidden]) .wv-refs-sec [data-wv-refs-entry]").length;
        try {
            win.ZoteroContextPane.collapsed = false;
            reader = await wvT.openReaderTab(att.id);
            assert.ok(await wvT.waitFor(() => reads.length > 0, 20000, 20), "read once");
            await until({ reads, rows });
        }
        finally { delete wv._wvCbKeptDoc; delete wv._wvRefsWalk; win.ZoteroContextPane.collapsed = was; }
    }

    it("a reading that fails once: read again by itself, a moment later the list is there", async function () {
        await failing(1, async ({ reads, rows }) => {
            assert.ok(await wvT.waitFor(() => reads.length > 1, 8000, 20), "read again: " + reads.length);
            assert.isAtLeast(reads[1] - reads[0], 1500, "not at once");
            assert.ok(await wvT.waitFor(isWhole, 8000, 20), "its list");
            const sec = win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + win.Zotero_Tabs.selectedID + '"] item-pane-custom-section[data-pane$="weavero-references"]');
            assert.ok(await wvT.waitFor(() => sec && !sec.hidden, 5000, 20), "its section");
            sec.closest("item-details").scrollToPane(wv._wvRefsSecKey, "instant");
            assert.ok(await wvT.waitFor(() => rows() >= ENTRIES.length, 8000, 20), "its rows");
        });
    });

    it("a reading that always fails: tried three times in all, then the section says that the text cannot be read", async function () {
        await failing(99, async ({ reads }) => {
            const line = () => { const l = win.document.querySelector("#zotero-context-pane item-pane-custom-section:not([hidden]) .wv-refs-sec-approx"); return l ? l.textContent : ""; };
            assert.ok(await wvT.waitFor(() => reads.length === 2, 8000, 20), "read again");
            await wvT.sleep(5000);   // fixed-wait: nothing more is to happen
            assert.equal(reads.length, 2, "then not before half a minute");
            const awaited = () => { const l = now(); return l ? wv._wvRefsListAwaited(l) : null; };
            assert.deepEqual([now() && now().length, awaited()], [0, true], "the PDF's list is still awaited (cite-zones.ts holds the doubtful links)");
            assert.ok(await wvT.waitFor(() => reads.length === 3, 35000, 50), "once more");
            assert.isAtLeast(reads[2] - reads[1], 29000);
            assert.ok(await wvT.waitFor(() => awaited() === false, 5000, 20), "no longer awaited: " + awaited());
            const sec = win.document.querySelector('#zotero-context-pane item-details[data-tab-id="' + win.Zotero_Tabs.selectedID + '"] item-pane-custom-section[data-pane$="weavero-references"]');
            assert.ok(await wvT.waitFor(() => sec && !sec.hidden, 5000, 20), "the section is there");
            sec.closest("item-details").scrollToPane(wv._wvRefsSecKey, "instant");
            assert.ok(await wvT.waitFor(() => /text cannot be read/.test(line()), 5000, 20), "it says so: " + line());
        });
    });

    it("a reading that failed, another tab selected meanwhile: not tried behind it, read again when the PDF is back in front", async function () {
        await failing(1, async ({ reads }) => {
            const tabs = win.Zotero_Tabs, id = tabs.selectedID;
            tabs.select("zotero-pane");
            await wvT.sleep(4000);   // fixed-wait: nothing is to happen
            assert.equal(reads.length, 1, "not tried behind another tab");
            tabs.select(id);
            assert.ok(await wvT.waitFor(isWhole, 10000, 20), "its list, " + reads.length + " readings");
        });
    });

    it("a reading that failed, the tab closed: not tried", async function () {
        await failing(99, async ({ reads }) => {
            await shut();
            // A slow machine can have read twice before the tab was closed (GitHub's Mac, 2026-12-28): none after it.
            const had = reads.length;
            assert.isBelow(had, 3, "fixture: closed before the last try");
            await wvT.sleep(4000);   // fixed-wait: nothing is to happen
            assert.equal(reads.length, had);
        });
    });

    // The library's index late, or not to be built: the section says so (fault 78, 2026-12-27; refs-reading.ts wvRefsLibrary).
    // `load` stands for the reading of the library; what the section showed meanwhile, as [ms, text].
    // `pane`: in the library's pane, the paper selected, no PDF open; else in the PDF's tab.
    async function withLoad(load, until, pane = false) {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsLoad"), had = wv._wvRefsLoad, was = win.ZoteroContextPane.collapsed, tabs = win.Zotero_Tabs;
        await shut();
        wv._wvRefsForget(att.id);
        wv._wvRefsLoad = function (...a) { return load(() => had.apply(this, a)); };
        wv._wvRefsIx = null;
        const saw = [], t0 = Date.now();
        let going = true, look = null, seen = false;
        const section = () => win.document.querySelector((pane ? "#zotero-item-pane" : '#zotero-context-pane item-details[data-tab-id="' + tabs.selectedID + '"]') + ' item-pane-custom-section[data-pane$="weavero-references"]:not([hidden])');
        const rows = () => (section() ? section().querySelectorAll("[data-wv-refs-entry]").length : 0);
        try {
            if (pane) { tabs.select("zotero-pane"); await win.ZoteroPane.selectItem(made[1].id); await win.ZoteroPane.selectItem(parent.id); }
            else { win.ZoteroContextPane.collapsed = false; reader = await wvT.openReaderTab(att.id); }
            look = (async () => {
                for (; going; await wvT.sleep(20)) {
                    const sec = section();
                    if (sec && !seen) { seen = true; sec.closest("item-details").scrollToPane(wv._wvRefsSecKey, "instant"); }
                    const l = sec && sec.querySelector(".wv-refs-sec-reading"), text = l ? l.textContent : "";
                    if (!saw.length || saw[saw.length - 1][1] !== text) saw.push([Date.now() - t0, text]);
                }
            })();
            return await until({ saw, rows });
        }
        finally {
            going = false;
            if (look) await look;
            if (own) wv._wvRefsLoad = had; else delete wv._wvRefsLoad;
            // In the library's pane nothing of it was changed: set there, Zotero shows a PDF's pane beside the library's.
            if (!pane) win.ZoteroContextPane.collapsed = was;
        }
    }

    it("the library's index late: a line says that the references come, then they are there", async function () {
        let free;
        const gate = new Promise((r) => { free = r; });
        await withLoad(async (go) => { await gate; return go(); }, async ({ saw, rows }) => {
            try { assert.ok(await wvT.waitFor(() => saw.some((s) => /once Weavero has read your library/.test(s[1])), 30000, 50), "the line: " + JSON.stringify(saw)); }
            finally { free(); }
            assert.ok(await wvT.waitFor(() => rows() >= ENTRIES.length, 30000, 50), "the list is drawn");
            assert.ok(await wvT.waitFor(() => !win.document.querySelector(".wv-refs-sec-reading"), 5000, 20), "no line beside it");
        });
    });

    it("the library's index not to be built: a line says so, it is not asked for without end, and the PDF opened again shows its list", async function () {
        let builds = 0;
        await withLoad(async () => { builds++; throw new Error("wvT: the library cannot be read"); }, async ({ saw, rows }) => {
            assert.ok(await wvT.waitFor(() => saw.some((s) => /could not read your library/.test(s[1])), 30000, 50), "the line: " + JSON.stringify(saw) + ", builds " + builds);
            const n = builds;
            await wvT.sleep(3000);   // fixed-wait: nothing more is to happen
            assert.isAtMost(builds - n, 2, "the index built again and again");
            assert.equal(rows(), 0);
        });
        await withLoad((go) => go(), async ({ rows }) => {
            assert.ok(await wvT.waitFor(() => rows() >= ENTRIES.length, 30000, 50), "the list is drawn");
        });
    });

    it("the same in the library's pane, no PDF open: the line, no end-less asking, and the paper selected again a little later shows its list", async function () {
        let builds = 0, bad = true, fails = 0, failedAt = 0;
        await withLoad(async (go) => { builds++; if (bad) { fails++; failedAt = Date.now(); throw new Error("wvT: the library cannot be read"); } return go(); }, async ({ saw, rows }) => {
            assert.ok(await wvT.waitFor(() => saw.some((s) => /could not read your library.*Select or open the paper again/.test(s[1])), 30000, 50), "the line: " + JSON.stringify(saw) + ", builds " + builds);
            const n = builds;
            await wvT.sleep(3000);   // fixed-wait: nothing more is to happen
            assert.isAtMost(builds - n, 2, "the index built again and again");
            assert.equal(rows(), 0);
            bad = false;
            // Looked at before the pause after a failure (20 s or more) is over: after it another part may ask for the index, and the list then
            // comes by itself, as the next case wants it (red with 3 rows, 31 Dec 2026).
            await wvT.sleep(14000);   // fixed-wait: within that pause
            assert.equal(rows(), 0, "nothing asked by itself");
            // As long as so many failures in a row give (lib/index-wait.ts WV_INDEX_WAITS): a tab still being prepared can add one.
            const pause = [0, 20000, 40000, 60000][Math.min(fails, 4) - 1];
            await wvT.sleep(Math.max(0, failedAt + pause - Date.now()) + 500);   // fixed-wait: the rest of it
            await win.ZoteroPane.selectItem(made[1].id);
            await win.ZoteroPane.selectItem(parent.id);
            assert.ok(await wvT.waitFor(() => rows() >= ENTRIES.length, 30000, 50), "the list is drawn: " + JSON.stringify(saw) + ", builds " + builds + ", failed " + fails);
            assert.ok(await wvT.waitFor(() => !win.document.querySelector(".wv-refs-sec-reading"), 5000, 20), "no line beside it");
        }, true);
    });

    it("the same, the index then built for another part: the line gives way to the list, the paper not selected again", async function () {
        let bad = true;
        await withLoad(async (go) => { if (bad) throw new Error("wvT: the library cannot be read"); return go(); }, async ({ saw, rows }) => {
            assert.ok(await wvT.waitFor(() => saw.some((s) => /could not read your library/.test(s[1])), 30000, 50), "the line: " + JSON.stringify(saw));
            assert.equal(rows(), 0);
            bad = false;
            assert.ok(await wvT.waitFor(() => wv._wvRefsIndexNow(), 70000, 200), "the index, asked for by another part");   // the longest pause, 60 s, and the 5 s Cited By's pass leaves after it
            assert.ok(await wvT.waitFor(() => rows() >= ENTRIES.length, 10000, 50), "the list is drawn: " + JSON.stringify(saw));
            assert.ok(await wvT.waitFor(() => !win.document.querySelector(".wv-refs-sec-reading"), 5000, 20), "no line beside it");
        }, true);
    });
});
