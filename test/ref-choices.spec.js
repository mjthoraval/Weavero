/* global Services, describe, it, before, after, beforeEach, afterEach, assert, Zotero, wvT, PathUtils, IOUtils, Components */
// A reference that matches several of the user's items (MJT 2026-12-18 "R"; modules/ref-choices.ts,
// the card in refs.ts): the card shows a row for each in place of the abstract, the user says which
// one the reference names, and Weavero remembers it, on this computer, in its own file.
//
// The fixture: the paper P (a PDF, its reference list read from its full text) cites
//   [1] "Bubble bursting at a free surface" by Brown, Jones, Smith and Taylor, 2020 -- the library
//       holds TWO works of that title and year, A (first author Jones) and B (Smith), neither the
//       entry's first author: the matcher cannot tell (refs-match.spec.js "refkeys: ambiguous");
//   [2] X, one work: nothing to choose;
//   [3] a work the library does not hold (the full text's list is cut from three entries on).
// The matching rules and the store's are unit tests (test/unit/ref-choices.unit.ts); here: the card,
// the file, what the marks, the References list and Cited by answer, the trash, a merge, undo, keys.
describe("Weavero — a reference that matches several items: the user's choice", function () {
    this.timeout(180000);
    const made = [];
    let wv, L, win, doc;
    let P, pdf, A, B, X;
    const TITLE = "Bubble bursting at a free surface";
    const E1 = ["Brown, C., Jones, B., Smith, A. & Taylor, D. 2020 " + TITLE + ".", "In Proceedings of a meeting on drops and films."];
    const E2 = ["Adams, J. & Clark, L. 2016 Drop impact on a heated plate in a vacuum chamber.", "J. Test Mech. 812, 101-120."];
    const E3 = ["Quinn, R. 2017 Capillary waves on a stretched liquid sheet at high speed.", "J. Test Mech. 820, 1-20."];
    const ENTRIES = [E1, E2, E3].map((e, i) => ({ text: "[" + (i + 1) + "] " + e.join(" "), label: String(i + 1), page: 1, rects: [] }));

    /** A two-page PDF: a body, then "References" and the numbered entries (cited-by.spec.js's). */
    function fixturePDF(title, entries) {
        const esc = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        let p1 = line(72, 740, 14, title), y = 700;
        for (const t of ["We study drops and films, as others did before us [1].", "The experiments follow the methods of earlier work [2].", "Our results agree with the literature cited below."]) { p1 += line(72, y, 10, t); y -= 14; }
        let p2 = line(72, 740, 12, "References");
        y = 715;
        entries.forEach(([a, c], i) => {
            p2 += line(72, y, 9, "[" + (i + 1) + "]") + line(90, y, 9, a); y -= 11;
            p2 += line(90, y, 9, c); y -= 15;
        });
        const page = (n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>";
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>", page(6), page(7),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            "<< /Length " + p1.length + " >>\nstream\n" + p1 + "endstream", "<< /Length " + p2.length + " >>\nstream\n" + p2 + "endstream"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        let x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        for (const o of offs) x += String(o).padStart(10, "0") + " 00000 n \n";
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    async function article(fields, first) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        for (const [k, v] of Object.entries(fields)) it.setField(k, v);
        it.setCreators([{ creatorType: "author", lastName: first, firstName: "A." }]);
        await it.saveTx();
        made.unshift(it);
        return it;
    }
    const copyOf = (first, more) => article(Object.assign({ title: TITLE, date: "2020" }, more || {}), first);

    // ---- what the reference answers

    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "");
    const ctx = () => ({ wvLib: true, itemID: pdf.id, _window: win, tabID: null, type: "pdf" });
    const hit = () => { const a = wv._wvRefsChoiceOf(ctx(), ENTRIES[0]); return a && a.hit; };
    const works = (h) => (h && h.amb) || [];
    const citersOf = (it) => L.wvCbCiters(wv._wvCbIx, it.id).filter(id => id === pdf.id);
    const citedBy = () => [A, B].map(it => citersOf(it).length);
    const recU = () => (wv._wvCbIx.recs.get(pdf.id) || {}).u || [];
    const file = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "ref-choices.json");
    /** The file once it holds `n` choices (a choice does not wait for its write). */
    async function written(n) {
        let d = null;
        for (let i = 0; i < 100; i++) {
            try { d = JSON.parse(await IOUtils.readUTF8(file())); } catch (e) { d = null; }
            if (d && d.choices.length === n) return d;
            await wvT.sleep(50);
        }
        throw new Error("the file never held " + n + " choice(s): " + JSON.stringify(d));
    }
    const scope = () => wv._wvRcUndoScopeOf({ libraryID: pdf.libraryID, itemKey: pdf.key });
    const until = (fn, ms) => wvT.waitFor(() => { try { return fn() || null; } catch (e) { return null; } }, ms || 8000, 30);
    /** The library's changes taken in, now (their own timer waits). */
    async function settle() { await wvT.sleep(50); await wv._wvRefsFlush(); }
    const hOf = () => wv._wvRefsChoiceOf(ctx(), ENTRIES[0]).h;

    /** What the library holds that a choice must never change. */
    async function fingerprint() {
        const rows = await Zotero.DB.queryAsync("SELECT itemID, version, dateModified, synced FROM items ORDER BY itemID");
        const parts = rows.map(r => r.itemID + ":" + r.version + ":" + r.dateModified + ":" + r.synced);
        for (const t of ["itemData", "itemTags", "itemRelations", "itemNotes", "itemCreators", "collectionItems"]) parts.push(t + "=" + await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM " + t));
        return parts.join("|");
    }

    // ---- the card

    const card = (m) => m.querySelector(".wv-refs-card");
    const cands = (m) => Array.from(m.querySelectorAll(".wv-refs-cand"));
    const candIDs = (m) => cands(m).map(r => Number(r.getAttribute("data-wv-refs-cand")));
    const act = (m, a, id) => m.querySelector('[data-wv-refs-act="' + a + '"]' + (id ? '[data-wv-refs-item="' + id + '"]' : ""));
    const libBtn = (m) => m.querySelector('menugroup.wv-refs-btn-row > [data-wv-refs-act="library"]');
    const str = (id, args, attr) => L.wvStr("weavero-refs-choice-" + id, args || null, attr || null);
    const modeOf = (m) => { const b = m.querySelector(".wv-refs-choice"); return b ? b.getAttribute("data-wv-refs-choice") : ""; };
    const chosenCard = (m, it) => until(() => modeOf(m) === "chosen" && card(m).getAttribute("data-wv-refs-card") === String(it.id));
    const hidden = (el) => !el || win.getComputedStyle(el).display === "none" || !el.getBoundingClientRect().height;

    async function openMenu() {
        const old = doc.getElementById("wv-refs-menu");
        if (old) await closeMenu(old);
        const h = hit();
        assert.ok(h, "fixture: the reference is found");
        wv._wvRefsMenu(ctx(), h.ids, "none", doc.getElementById("tab-bar-container") || doc.documentElement, { entry: ENTRIES[0] });
        const m = await until(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; });
        assert.ok(m, "the menu on screen");
        await wvT.sleep(100);   // fixed-wait: the menu's first layout settles (refs-menu-children.spec.js openMenu)
        return m;
    }
    async function closeMenu(m) {
        try { m.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => !doc.getElementById("wv-refs-menu"), 3000, 20);
    }
    const open = (m) => m.isConnected && m.state === "open";
    /** A trusted key in the main window (the popup manager takes no scripted key). */
    function key(k, accel) {
        const t = Components.classes["@mozilla.org/text-input-processor;1"].createInstance(Components.interfaces.nsITextInputProcessor);
        if (!t.beginInputTransactionForTests(win)) throw new Error("text input processor busy");
        const codes = { ArrowDown: 40, ArrowUp: 38, Enter: 13, z: 90 };
        const mod = accel && new win.KeyboardEvent("", { key: Zotero.isMac ? "Meta" : "Control", code: Zotero.isMac ? "MetaLeft" : "ControlLeft", keyCode: Zotero.isMac ? 224 : 17 });
        const ev = new win.KeyboardEvent("", { key: k, code: k === "z" ? "KeyZ" : k, keyCode: codes[k] });
        if (mod) t.keydown(mod);
        t.keydown(ev);
        t.keyup(ev);
        if (mod) t.keyup(mod);
    }

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvRcChoose", "_wvRcDecide", "_wvRcForgetLoaded", "_wvRefsChoiceOf", "_wvRefsMenuAgain", "_wvCbChoicesMoved", "_wvCbPass", "_wvRefsFlush"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        P = await article({ title: "WV-TEST a paper citing a work of two items", date: "2024" }, "Tester");
        A = await copyOf("Jones", { publicationTitle: "WV-TEST Journal of Drops", volume: "57", issue: "3", pages: "450-460", abstractNote: "The abstract of A, on bubbles that burst." });
        B = await copyOf("Smith", { publicationTitle: "WV-TEST Letters on Films", volume: "31", pages: "77-80", abstractNote: "The abstract of B, on films that break." });
        X = await article({ title: "Drop impact on a heated plate in a vacuum chamber", date: "2016", volume: "812", pages: "101-120" }, "Adams");
        const path = PathUtils.join(PathUtils.tempDir, "wv-rc-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF("WV-TEST a paper citing a work of two items", [E1, E2, E3]));
        pdf = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: P.id });
        made.unshift(pdf);
        try { await IOUtils.remove(path); } catch (e) {}
        await Zotero.Fulltext.indexItems([pdf.id], { complete: true });
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        (wv._wvRefsEntriesNow || (wv._wvRefsEntriesNow = new Map())).set(pdf.id, ENTRIES);
    });

    /** No choice, no undo step, the two items there. */
    async function clean() {
        const m = doc.getElementById("wv-refs-menu");
        if (m) await closeMenu(m);
        for (const it of [A, B]) if (it.deleted) { it.deleted = false; await it.saveTx(); }
        await settle();
        await wv._wvRcDecide(pdf.id, hOf());
        wv._wvUndoStacks().delete(scope());
        await until(() => citedBy().join() === "1,0" && recU().length === 1);
    }
    beforeEach(clean);
    afterEach(async function () { const m = doc.getElementById("wv-refs-menu"); if (m) await closeMenu(m); });

    after(async function () {
        try { for (const r of Zotero.Reader._readers.slice()) if (r.itemID === pdf.id) wvT.closeReaderTab(r); } catch (e) {}
        try { if (wv._wvRefsEntriesNow) wv._wvRefsEntriesNow.delete(pdf.id); } catch (e) {}
        await until(() => !Zotero.Reader._readers.some(r => r.itemID === pdf.id));
        try { win.Zotero_Tabs.select("zotero-pane"); } catch (e) {}
        await wvT.erase(...made);
        try { await IOUtils.remove(file(), { ignoreAbsent: true }); wv._wvRcForgetLoaded(); } catch (e) {}
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("before the choice: the mark's answer is uncertain, Cited by lists the paper under the first item only, and says it is uncertain", function () {
        assert.deepEqual(works(hit()), [A.id, B.id], "two works fit");
        assert.isUndefined(hit().pick);
        assert.deepEqual(citedBy(), [1, 0], "under the first, as before");
        assert.deepEqual(recU().length, 1, "one uncertain entry");
        assert.isTrue(wv._wvCbUnsureRow({ att: pdf.id }, A.id), "its row says so");
        assert.deepEqual(citersOf(X).length, 1, "X is cited");
        assert.isFalse(wv._wvCbUnsureRow({ att: pdf.id }, X.id), "and surely");
    });

    it("the card before the choice: the printed reference, the hint, one row per item as Related draws one, each with Use This Item; no abstract; the library button uncertain", async function () {
        const m = await openMenu();
        assert.equal(modeOf(m), "ask");
        const c = card(m);
        assert.include(c.querySelector(".wv-refs-card-webref").textContent, "Brown, C., Jones, B., Smith, A. & Taylor, D. 2020 " + TITLE, "the reference as the paper prints it");
        assert.equal(plain(c.querySelector(".wv-refs-card-hint").textContent),
            "2 possible items in your libraries – choose the one this reference names");
        assert.notInclude(m.textContent, "The abstract of", "no abstract");
        assert.deepEqual(candIDs(m), [A.id, B.id], "a row each");
        const [ra, rb] = cands(m);
        const lib = /** @type {any} */ (Zotero.Libraries.get(A.libraryID)).name;
        // The paper as every list draws one (modules/ref-line.ts), then what tells two copies apart: the library.
        const said = (r) => [".wv-ref-who", ".wv-ref-title", ".wv-ref-where", ".wv-refs-cand-det"].map((c) => r.querySelector(".wv-refs-cand-text " + c).textContent);
        assert.deepEqual(said(ra), ["Jones 2020", A.getDisplayTitle(), "WV-TEST Journal of Drops 57 (3), 450–460", lib]);
        assert.deepEqual(said(rb), ["Smith 2020", B.getDisplayTitle(), "WV-TEST Letters on Films 31, 77–80", lib]);
        assert.ok(ra.querySelector(".wv-refs-card-type .icon-item-type"), "Zotero's item-type icon");
        for (const it of [A, B]) {
            const b = act(m, "choose", it.id);
            assert.ok(b, "its button");
            assert.equal(b.getAttribute("label"), "Use This Item");
            assert.include(b.getAttribute("aria-label"), TITLE, "a screen reader hears which item");
        }
        // Laid out: the button whole at the row's end, the text beside it, inside the card's 420 px.
        for (const r of cands(m)) {
            const box = r.getBoundingClientRect(), b = r.querySelector('[data-wv-refs-act="choose"]').getBoundingClientRect(), t = r.querySelector(".wv-refs-cand-text").getBoundingClientRect();
            assert.isAtMost(box.width, 420);
            assert.isAtMost(t.right, b.left + 0.5, "the text ends before the button");
            assert.isAtMost(b.right, box.right + 0.5, "the button inside the row");
            assert.approximately(b.top + b.height / 2, box.top + box.height / 2, 0.75, "centred on the row");
        }
        // The buttons act on the first item until the choice; the library button says it is uncertain.
        const lb = libBtn(m);
        assert.equal(lb.getAttribute("data-wv-refs-copy"), String(A.id));
        assert.isTrue(lb.hasAttribute("data-wv-refs-uncertain"));
        const after1 = win.getComputedStyle(lb, "::after");
        assert.equal(after1.width, "10px", "the uncertain mark drawn after its name");
        assert.include(after1.maskImage, "svg", "as a mask in the mark's colour");
    });

    it("which paper is meant, in the smallest window: the menu is as wide as its rows need, and nothing of a row is out of it", async function () {
        const size = [win.outerWidth, win.outerHeight], text = wv._wvRefsCandText;
        // The longest words a row can have.
        wv._wvRefsCandText = () => ({ ref: { cite: "Hollis et al. 2010", title: "Scaling laws for the contact time of bouncing drops on soft and textured substrates at moderate Reynolds numbers, in many words", pub: "Journal of Invented Flows and Interfacial Phenomena in Small Containers", journal: true, nums: " 655 (2), 1012\u20131038" }, lib: "A library of a very long name that no line of a menu holds whole, by far" });
        try {
            win.resizeTo(200, 200);
            await wvT.sleep(300);   // fixed-wait: the window manager's answer to the size.
            const m = await openMenu(), box = m.querySelector(".wv-refs-choice"), edge = m.getBoundingClientRect(), seen = [];
            assert.isAtLeast(box.getBoundingClientRect().width, 400, "the rows' own width, whatever the window's (" + win.innerWidth + " px)");
            assert.lengthOf(cands(m), 2);
            for (const r of cands(m)) for (const s of [".wv-ref-what", ".wv-ref-where", ".wv-ref-nums", ".wv-refs-cand-det", '[data-wv-refs-act="choose"]']) {
                const b = r.querySelector(s).getBoundingClientRect();
                seen.push(s + " " + Math.round(b.left) + "-" + Math.round(b.right));
                assert.isAtLeast(b.left, edge.left - 0.5, s + " in the menu");
                assert.isAtMost(b.right, edge.right + 0.5, s + " in the menu, " + Math.round(edge.width) + " px wide: " + seen.join(", "));
            }
            for (const r of cands(m)) assert.isAtMost(r.querySelector(".wv-ref-nums").scrollWidth, r.querySelector(".wv-ref-nums").clientWidth + 1, "the numbers whole");
            for (const r of cands(m)) assert.isAtMost(r.querySelector(".wv-refs-cand-text").getBoundingClientRect().right, r.querySelector('[data-wv-refs-act="choose"]').getBoundingClientRect().left + 0.5, "the words not under the button");
            if (Services.env.get("WV_TEST_OUT")) await IOUtils.writeUTF8(PathUtils.join(Services.env.get("WV_TEST_OUT"), "smallest-menu-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), "window " + win.innerWidth + " menu " + edge.width + " rows " + box.getBoundingClientRect().width + " | " + seen.join(", ") + "\n");
        }
        finally { wv._wvRefsCandText = text; win.resizeTo(size[0], size[1]); await wvT.sleep(200); }   // fixed-wait: the size back before the next case.
    });

    it("Use This Item: the menu stays, the chosen item's own card with its abstract and \"Chosen by you · Change\"; the file holds it; nothing is written to the library", async function () {
        const before1 = await fingerprint();
        const m = await openMenu();
        act(m, "choose", B.id).doCommand();
        assert.ok(await chosenCard(m, B), "B's card, in place");
        assert.isTrue(open(m), "the menu stays open");
        assert.include(card(m).textContent, "The abstract of B");
        const line = m.querySelector(".wv-refs-choice-line");
        assert.equal(line.querySelector(".wv-refs-choice-by").textContent, "Chosen by you");
        assert.include(line.querySelector(".wv-refs-choice-by").getAttribute("title"), "on this computer");
        assert.equal(act(m, "choice-change").getAttribute("label"), "Change");
        assert.equal(libBtn(m).getAttribute("data-wv-refs-copy"), String(B.id), "the buttons act on B");
        assert.isFalse(libBtn(m).hasAttribute("data-wv-refs-uncertain"), "surely");
        assert.isBelow(line.getBoundingClientRect().bottom, libBtn(m).getBoundingClientRect().bottom, "the line over the buttons");
        // The answer everywhere: sure, B.
        assert.deepEqual(hit().ids, [B.id]);
        assert.isUndefined(hit().amb, "no uncertain mark any more");
        // The file: keys, never local ids; the other item named.
        const c = await written(1);
        assert.equal(c.format, "weavero-ref-choices");
        assert.equal(c.choices.length, 1);
        const k = c.choices[0];
        assert.deepEqual([k.lib, k.item, k.att, k.i, k.to, k.others], ["u", P.key, pdf.key, 0, { lib: "u", key: B.key }, [{ lib: "u", key: A.key }]]);
        assert.equal(k.h, hOf());
        assert.equal(await fingerprint(), before1, "no item, relation, tag or note touched");
    });

    // ---- a choice that is not saved: the notice

    const toast = () => doc.getElementById("wv-rc-unsaved-toast");
    /** `fn(calls)` with the notice never shown yet; `calls()`: how many choices were not saved. No dialog. */
    async function unsaved(fn) {
        const fresh = () => { if (toast()) toast().click(); if (wv._wvUnsavedTold) wv._wvUnsavedTold.delete("rc"); };
        const alert = Zotero.alert, say = wv._wvRcNotSaved;
        let calls = 0, dialogs = 0;
        fresh();
        Zotero.alert = () => { dialogs++; };
        wv._wvRcNotSaved = function () { calls++; return say.call(this); };
        try { await fn(() => calls); assert.equal(dialogs, 0, "no dialog"); }
        finally { Zotero.alert = alert; delete wv._wvRcNotSaved; fresh(); }
    }
    const choose = (it) => wv._wvRcChoose(pdf.id, 0, hOf(), it.id, [A.id, B.id]);

    it("choices whose file cannot be written: said once, they hold for the session; the write that saves them closes the notice, a later failure is said again (refrev141)", async function () {
        const tmp = file() + ".tmp";
        const block = () => IOUtils.makeDirectory(tmp, { ignoreExisting: true }); // the write's own temporary file cannot be made
        const free = () => IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
        const saved = async (it) => {
            for (let i = 0; i < 400; i++) {
                try { if (JSON.parse(await IOUtils.readUTF8(file())).choices[0].to.key === it.key) return true; } catch (e) {}
                await wvT.sleep(50);
            }
            return false;
        };
        await unsaved(async (calls) => {
            try {
                await block();
                assert.isTrue(await choose(B));
                assert.deepEqual(hit().ids, [B.id], "it holds now");
                assert.ok(await until(toast, 20000), "a notice");
                assert.include(toast().textContent, "could not be saved");
                toast().click();
                assert.isTrue(await choose(A));
                assert.ok(await until(() => calls() === 2, 20000), "the second one is not saved either: " + calls());
                assert.isNull(toast(), "said once");
                await wv._wvRcDecide(pdf.id, hOf());
                assert.ok(await until(() => calls() === 3, 20000), "nor the third, Let Weavero Decide: " + calls());
                assert.isNull(toast(), "three choices, one message");
                await free();
                assert.isTrue(await choose(B));
                assert.ok(await saved(B), "on disk");
                await block();
                assert.isTrue(await choose(A));
                assert.ok(await until(toast, 20000), "a failure after that is said");
                await free();
                assert.isTrue(await choose(B));
                assert.ok(await until(() => !toast(), 20000), "on disk again: the notice is gone");
            }
            finally { await free(); }
        });
    });

    it("a file of choices that is not ours to write over: the choices hold for the session, and the user is told once that they are not saved (refrev141)", async function () {
        await written(0);
        const later = JSON.stringify({ format: "weavero-ref-choices", version: 999, choices: [] });
        await IOUtils.writeUTF8(file(), later);
        wv._wvRcForgetLoaded();
        try {
            await unsaved(async (calls) => {
                assert.isTrue(await choose(B));
                assert.deepEqual(hit().ids, [B.id], "it holds now");
                assert.ok(await until(toast), "a notice");
                assert.include(toast().textContent, "could not be saved");
                toast().click();
                assert.isTrue(await choose(A));
                assert.ok(await until(() => calls() === 2), "the second one is not saved either: " + calls());
                assert.isNull(toast(), "said once");
                await wv._wvRcDecide(pdf.id, hOf());
                assert.ok(await until(() => calls() === 3), "nor the third, Let Weavero Decide: " + calls());
                assert.isNull(toast(), "three choices, one message");
                assert.equal(await IOUtils.readUTF8(file()), later, "the file as it was");
            });
        }
        finally {
            await IOUtils.remove(file(), { ignoreAbsent: true });
            wv._wvRcForgetLoaded();
            await wv._wvRefsFlush();
        }
    });

    it("Cited by follows the choice: the paper under the chosen item alone, surely; its record from the paper's own full text", async function () {
        await wv._wvRcChoose(pdf.id, 0, hOf(), B.id, [A.id, B.id]);
        assert.ok(await until(() => citedBy().join() === "0,1"), "cited: B, not A -- " + citedBy());
        assert.deepEqual(recU(), [], "nothing uncertain");
        assert.isFalse(wv._wvCbUnsureRow({ att: pdf.id }, B.id));
        // A whole pass finds it up to date, and one over a forgotten record reads the same.
        await wv._wvCbPass("spec");
        assert.deepEqual(citedBy(), [0, 1], "after a pass");
        // "Let Weavero Decide": as before.
        await wv._wvRcDecide(pdf.id, hOf());
        assert.ok(await until(() => citedBy().join() === "1,0" && recU().length === 1), "back: " + citedBy());
    });

    it("Change: both rows, the chosen one marked, the abstract away; another item can be chosen; Let Weavero Decide asks again", async function () {
        const m = await openMenu();
        act(m, "choose", B.id).doCommand();
        assert.ok(await chosenCard(m, B));
        act(m, "choice-change").doCommand();
        assert.ok(await until(() => modeOf(m) === "change"), "the rows again");
        assert.isTrue(open(m));
        assert.deepEqual(candIDs(m), [A.id, B.id], "in the same order");
        assert.notInclude(m.textContent, "The abstract of");
        assert.equal(card(m).querySelector(".wv-refs-card-hint").textContent, str("hint-change"));
        const rb = cands(m)[1];
        assert.equal(rb.querySelector(".wv-refs-cand-chosen").textContent, "✓ Chosen");
        assert.notEqual(win.getComputedStyle(rb).backgroundColor, win.getComputedStyle(cands(m)[0]).backgroundColor, "its row shaded");
        assert.isNull(act(m, "choose", B.id), "no button on the chosen one");
        assert.isFalse(hidden(act(m, "choice-decide")), "Let Weavero Decide");
        assert.equal(act(m, "choice-decide").getAttribute("label"), "Let Weavero Decide");
        const words = act(m, "choice-decide").querySelector(".menu-text") || act(m, "choice-decide").querySelector(".menu-iconic-text");
        if (words) assert.approximately(words.getBoundingClientRect().left, rb.querySelector(".wv-refs-cand-text").getBoundingClientRect().left, 1, "under the titles");
        act(m, "choose", A.id).doCommand();
        assert.ok(await chosenCard(m, A), "A chosen instead");
        assert.deepEqual(hit().ids, [A.id]);
        act(m, "choice-change").doCommand();
        assert.ok(await until(() => modeOf(m) === "change"));
        act(m, "choice-decide").doCommand();
        assert.ok(await until(() => modeOf(m) === "ask"), "the question again");
        assert.deepEqual(works(hit()), [A.id, B.id]);
        await written(0);   // forgotten in the file too
    });

    it("Ctrl+Z: in the open card one step back; in the paper's own undo list a choice and a forgotten choice are one step each, redo included", async function () {
        const m = await openMenu();
        act(m, "choose", B.id).doCommand();
        assert.ok(await chosenCard(m, B));
        await until(() => wv._wvUndoPeek(scope()).undo);
        key("z", true);
        assert.ok(await until(() => modeOf(m) === "ask"), "the choice taken back, the card still there");
        assert.isTrue(open(m));
        assert.deepEqual(works(hit()), [A.id, B.id]);
        await closeMenu(m);
        // The paper's tab (Ctrl+Z there runs its scopes, reader-panels.ts _wvTabUndoScopes).
        assert.equal(wv._wvUndoPeek(scope()).redo, L.wvStr("weavero-undo-refs-choose", null, null), "it can be redone");
        await wv._wvUndoRun(scope(), "redo");
        assert.deepEqual(hit().ids, [B.id], "redone");
        await wv._wvRcDecide(pdf.id, hOf());
        assert.deepEqual(works(hit()), [A.id, B.id]);
        await wv._wvUndoRun(scope(), "undo");
        assert.deepEqual(hit().ids, [B.id], "Let Weavero Decide undone: B again");
        await wv._wvUndoRun(scope(), "undo");
        assert.deepEqual(works(hit()), [A.id, B.id], "and the choice before it");
    });

    it("the chosen item in the trash: not applied, the item left is the answer, no question; restored, it applies again; the file keeps it all along", async function () {
        await wv._wvRcChoose(pdf.id, 0, hOf(), B.id, [A.id, B.id]);
        B.deleted = true;
        await B.saveTx();
        await settle();
        assert.deepEqual(hit().ids, [A.id], "A alone");
        assert.isUndefined(hit().amb, "no tie");
        assert.isUndefined(hit().pick);
        assert.ok(await until(() => citedBy()[0] === 1), "Cited by: under A now");
        const m = await openMenu();
        assert.equal(modeOf(m), "", "A's own card");
        assert.include(card(m).textContent, "The abstract of A");
        await closeMenu(m);
        await written(1);   // never cleaned while in the trash
        B.deleted = false;
        await B.saveTx();
        await settle();
        assert.deepEqual(hit().ids, [B.id], "restored: B again");
        assert.ok(await until(() => citedBy().join() === "0,1"), "and in Cited by: " + citedBy());
    });

    it("the chosen item merged into another: the choice follows it, no question again", async function () {
        const B2 = await copyOf("Smith", { publicationTitle: "WV-TEST Letters on Films", volume: "31", pages: "77-80" });
        await settle();
        await wv._wvRcChoose(pdf.id, 0, hOf(), B2.id, [A.id, B.id]);
        assert.equal(hit().pick.cands.length, 2, "B and its copy are one work");
        await Zotero.Items.merge(B, [B2]);
        await settle();
        assert.deepEqual(hit().ids, [B.id], "the master");
        assert.isUndefined(hit().amb);
        const m = await openMenu();
        assert.ok(await chosenCard(m, B), "still chosen by you");
        await closeMenu(m);
    });

    it("an item added later that fits too: the choice stays, and Change names it under \"1 more possible item\"", async function () {
        await wv._wvRcChoose(pdf.id, 0, hOf(), B.id, [A.id, B.id]);
        const C = await copyOf("Taylor", { publicationTitle: "WV-TEST Third Journal" });
        try {
            await settle();
            assert.deepEqual(hit().ids, [B.id], "B stays");
            assert.deepEqual([hit().pick.cands, hit().pick.fresh], [[A.id, B.id], [C.id]]);
            const m = await openMenu();
            assert.equal(modeOf(m), "chosen");
            act(m, "choice-change").doCommand();
            assert.ok(await until(() => modeOf(m) === "change"));
            assert.deepEqual(candIDs(m), [A.id, B.id, C.id]);
            const more = m.querySelector(".wv-refs-choice-more");
            assert.equal(plain(more.textContent), "1 more possible item");
            assert.isAbove(more.getBoundingClientRect().top, cands(m)[1].getBoundingClientRect().top, "under the first two");
            assert.isBelow(more.getBoundingClientRect().top, cands(m)[2].getBoundingClientRect().top, "over the new one");
            act(m, "choose", C.id).doCommand();
            assert.ok(await chosenCard(m, C), "it can be chosen");
            await closeMenu(m);
        }
        finally { await wvT.erase(C); await settle(); }
    });

    it("after a restart: the file read again, the choice applies; a file of a later format is never written over", async function () {
        await wv._wvRcChoose(pdf.id, 0, hOf(), B.id, [A.id, B.id]);
        await written(1);
        wv._wvRcForgetLoaded();
        wv._wvRefsIx.seq++;
        assert.deepEqual(works(hit()), [A.id, B.id], "fixture: nothing in memory");
        wv._wvRefsIx = null; wv._wvRefsIxBuilding = null;
        wv._wvRefsIxGen = (wv._wvRefsIxGen || 0) + 1;
        assert.ok(await wv._wvRefsIndexEnsure(), "the index built again, as at a start");
        assert.deepEqual(hit().ids, [B.id], "the choice with it");
        const kept = await IOUtils.readUTF8(file());
        const later = JSON.stringify({ format: "weavero-ref-choices", version: 2, choices: { not: "ours" } });
        wv._wvRcNotSaved = () => {}; // the notice has its own tests above
        try {
            await IOUtils.writeUTF8(file(), later);
            wv._wvRcForgetLoaded();
            await wv._wvRcChoose(pdf.id, 0, hOf(), A.id, [A.id, B.id]);
            await wvT.sleep(400);   // fixed-wait: a write that must NOT come has no signal
            assert.equal(await IOUtils.readUTF8(file()), later, "left as it is");
            assert.deepEqual(hit().ids, [A.id], "the choice holds for the session");
        }
        finally { delete wv._wvRcNotSaved; await IOUtils.writeUTF8(file(), kept); wv._wvRcForgetLoaded(); }
    });

    it("safety: a choice, its undo and redo, a restart, the file deleted -- no item, version or dateModified of the library ever changes", async function () {
        const before1 = await fingerprint();
        const n0 = await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM items");
        const restart = async () => {
            // As at a start (the test above): nothing in memory, the undo history gone with the session,
            // and no answer cached -- the cache is keyed by the index's seq, which an index built again
            // of the same library reaches again (refs.ts _wvRefsMatchText); a new process has none.
            wv._wvRcForgetLoaded();
            wv._wvUndoStacks().delete(scope());
            wv._wvRefsHitCache = null;
            wv._wvRefsIx = null; wv._wvRefsIxBuilding = null;
            wv._wvRefsIxGen = (wv._wvRefsIxGen || 0) + 1;
            assert.ok(await wv._wvRefsIndexEnsure(), "the index built again");
        };
        const m = await openMenu();
        act(m, "choose", B.id).doCommand();
        assert.ok(await chosenCard(m, B), "chosen: B");
        await closeMenu(m);
        await written(1);
        await until(() => wv._wvUndoPeek(scope()).undo);
        await wv._wvUndoRun(scope(), "undo");
        assert.deepEqual(works(hit()), [A.id, B.id], "undone: the question again");
        await written(0);
        await wv._wvUndoRun(scope(), "redo");
        assert.deepEqual(hit().ids, [B.id], "redone");
        await written(1);
        await restart();
        assert.deepEqual(hit().ids, [B.id], "after the restart: read back from the file");
        // The undo the brief and the docs name: the file deleted.
        await IOUtils.remove(file());
        await restart();
        assert.deepEqual(works(hit()), [A.id, B.id], "the file gone: the matcher's answer, the question again");
        assert.equal(await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM items"), n0, "as many items as before");
        assert.equal(await fingerprint(), before1, "no item's version, dateModified or synced flag, no relation, tag, note or collection changed");
    });

    it("the keys: Down reaches a row's button, Enter chooses; the highlight goes on to Change, Enter there shows the rows", async function () {
        const m = await openMenu();
        const active = () => m.querySelector("[_moz-menuactive]");
        for (let i = 0; i < 12 && !(active() && active().getAttribute("data-wv-refs-item") === String(B.id)); i++) { key("ArrowDown"); await wvT.sleep(80); }
        assert.equal(active() && active().getAttribute("data-wv-refs-item"), String(B.id), "B's Use This Item by the keys");
        key("Enter");
        assert.ok(await chosenCard(m, B), "chosen");
        assert.ok(await until(() => active() === act(m, "choice-change")), "the highlight on Change");
        key("Enter");
        assert.ok(await until(() => modeOf(m) === "change"), "the rows");
        assert.ok(await until(() => active() === act(m, "choose", A.id)), "the highlight on the first Use This Item");
        assert.isTrue(open(m));
    });

    // Pressed with the mouse, a button goes with the menu's old content and nothing is highlighted (a key's Enter puts the
    // highlight on what took its place, above). The next Up or Down goes on from the place of the button pressed: the
    // entry now there, or the one before it (showmore142).
    describe("the buttons pressed with the mouse, then a key", function () {
        const lit = (m) => m.querySelector("[_moz-menuactive]");
        const name = (el) => !el ? "nothing" : (el.getAttribute("data-wv-refs-act") || el.localName) + (el.hasAttribute("data-wv-refs-item") ? (Number(el.getAttribute("data-wv-refs-item")) === A.id ? " A" : " B") : "");
        const move = (x, y) => {
            const u = win.windowUtils;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent("mousemove", x, y, 0, 0, 0);
            else win.synthesizeMouseEvent("mousemove", x, y, { button: 0, clickCount: 0 });
        };
        /** `el` pressed with the pointer, which rests there; the menu then in `mode`, nothing highlighted. */
        async function press(m, el, mode) {
            const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
            move(x - 1, y);
            await wvT.sleep(250);   // fixed-wait: past Gecko's 200 ms of tolerance (XULButtonElement.cpp kTolerance)
            move(x, y);
            assert.ok(await until(() => lit(m) === el), "the pointer highlights " + name(el) + ", not " + name(lit(m)));
            await wvT.sleep(1100);   // fixed-wait: a key pressed within the last second counts as what ran the entry (refs.ts keyAt)
            wvT.realClick(win, el);
            assert.ok(await until(() => modeOf(m) === mode), "the menu filled again: " + mode + ", not " + modeOf(m));
            assert.ok(await until(() => !lit(m)), "nothing highlighted: " + name(lit(m)));
        }
        /** The entry `k` highlights. */
        async function goes(m, k) {
            const was = lit(m);
            key(k);
            await until(() => lit(m) && lit(m) !== was);
            await wvT.sleep(100);   // fixed-wait: the highlight may move once more
            return name(lit(m));
        }
        afterEach(function () { move(2, 2); });

        it("Use This Item: Down goes to Change, then to the card's buttons", async function () {
            const m = await openMenu();
            await press(m, act(m, "choose", B.id), "chosen");
            assert.equal(await goes(m, "ArrowDown"), "choice-change");
            assert.equal(await goes(m, "ArrowDown"), "library");
        });
        it("Change: Down goes to the first Use This Item", async function () {
            await wv._wvRcChoose(pdf.id, 0, hOf(), B.id, [A.id, B.id]);
            const m = await openMenu();
            await press(m, act(m, "choice-change"), "change");
            assert.equal(await goes(m, "ArrowDown"), "choose A");
        });
        for (const [k, to] of [["ArrowDown", "choose B"], ["ArrowUp", "choose A"]]) it("Let Weavero Decide: " + k + " goes on from its place, " + to, async function () {
            await wv._wvRcChoose(pdf.id, 0, hOf(), B.id, [A.id, B.id]);
            const m = await openMenu();
            await press(m, act(m, "choice-change"), "change");
            await press(m, act(m, "choice-decide"), "ask");
            assert.equal(await goes(m, k), to);
        });
    });

    it("a reference one item fits has no choice to make: its card as before", async function () {
        const a = wv._wvRefsChoiceOf(ctx(), ENTRIES[1]);
        assert.deepEqual(a.hit.ids, [X.id]);
        wv._wvRefsMenu(ctx(), [X.id], "none", doc.getElementById("tab-bar-container") || doc.documentElement, { entry: ENTRIES[1] });
        const m = await until(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; });
        assert.equal(modeOf(m), "");
        assert.isNull(m.querySelector(".wv-refs-cand"));
        assert.isFalse(libBtn(m).hasAttribute("data-wv-refs-uncertain"));
    });

    // reflib140 (MJT 2026-12-21, "Why 3 items are matching when I can find only 1 in my library?"):
    // one paper in My Library and twice in a group, each library writing it its own way, is ONE
    // work -- no question, the plain card, every copy behind its library button.
    it("one paper in several libraries, twice in one: one work, no choice to make", async function () {
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        assert.isBelow(id, 1000000, "a made-up group id, in the throwaway range");
        const g = /** @type {any} */ (new Zotero.Group());
        Object.assign(g, { id, name: "WV-TEST reflib group", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await g.saveTx();
        const extra = [];
        try {
            const put = async (libraryID, title, creator, more) => {
                const it = new Zotero.Item("journalArticle");
                it.libraryID = libraryID;
                it.setField("title", title);
                for (const [k, v] of Object.entries(more)) it.setField(k, v);
                it.setCreators([creator]);
                await it.saveTx();
                extra.push(it);
                return it;
            };
            const mine = await put(Zotero.Libraries.userLibraryID, "Capillary Waves on a Stretched Liquid Sheet at High Speed",
                { creatorType: "author", lastName: "Quinn", firstName: "R." }, { date: "2017-03-02", publicationTitle: "WV-TEST Journal of Test Mechanics", volume: "820", issue: "4", pages: "1-20" });
            const g1 = await put(g.libraryID, "Capillary waves on a stretched liquid sheet at high speed",
                { creatorType: "author", lastName: "Quinn", firstName: "R." }, { date: "2017", volume: "820", pages: "1-20" });
            // The creator typed in one field.
            const g2 = await put(g.libraryID, "Capillary waves on a stretched liquid sheet at high speed",
                { creatorType: "author", lastName: "Quinn R.", fieldMode: 1 }, { date: "2017", volume: "820", pages: "1-20" });
            await settle();
            const a = await until(() => { const x = wv._wvRefsChoiceOf(ctx(), ENTRIES[2]); return x && x.hit && x.hit.ids.length === 3 ? x : null; });
            assert.ok(a, "the reference found, with its three copies: " + JSON.stringify(wv._wvRefsChoiceOf(ctx(), ENTRIES[2]).hit));
            assert.sameMembers(a.hit.ids, [mine.id, g1.id, g2.id]);
            assert.equal(a.hit.ids[0], mine.id, "the copy shown: the paper's own library's");
            assert.isUndefined(a.hit.amb, "no uncertain answer");
            assert.isUndefined(a.hit.pick);
            wv._wvRefsMenu(ctx(), a.hit.ids, "none", doc.getElementById("tab-bar-container") || doc.documentElement, { entry: ENTRIES[2] });
            const m = await until(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; });
            assert.equal(modeOf(m), "", "no question");
            assert.isNull(m.querySelector(".wv-refs-cand"), "no row to choose");
            assert.isNull(m.querySelector(".wv-refs-card-hint"), "no hint");
            assert.equal(card(m).getAttribute("data-wv-refs-card"), String(mine.id));
            assert.isFalse(libBtn(m).hasAttribute("data-wv-refs-uncertain"));
            await closeMenu(m);
        }
        finally {
            await wvT.erase(...extra);
            try { await g.eraseTx(); } catch (e) {}
            await settle();
        }
    });

    // Since citefmt140 (MJT 2026-12-20 22:26, "References' format") the row's own mark -- the
    // References rows' -- is the uncertain one, not a second mark at its end.
    it("the Cited by section's row: its mark the uncertain one before the choice, the plain dot under the chosen item after", async function () {
        const sec = () => /** @type {any} */ (doc.querySelector('#zotero-item-pane item-pane-custom-section[data-pane$="weavero-citedby"]'));
        const rowIn = () => { const s = sec(); return s && s.querySelector('.wv-cb-row[data-wv-cb-item="' + P.id + '"]'); };
        const show = async (it) => {
            await win.ZoteroPane.selectItem(it.id);
            const d = /** @type {any} */ (doc.querySelector("#zotero-item-pane item-details"));
            try { await d.scrollToPane(wv._wvCbSecKey, "instant"); } catch (e) {}
        };
        win.Zotero_Tabs.select("zotero-pane");
        await show(A);
        const row = await until(rowIn, 15000);
        assert.ok(row, "P under A");
        const mk = row.querySelector(":scope > .wv-refs-mark");
        assert.ok(mk && mk.hasAttribute("data-wv-refs-uncertain") && mk.querySelector("circle[stroke-dasharray]"), "the uncertain mark");
        assert.equal(row.querySelectorAll(".wv-refs-mark").length, 1, "one mark, the row's");
        assert.include(mk.getAttribute("title"), "Several items in your libraries could be the one this paper cites");
        const rb = row.getBoundingClientRect(), mb = mk.getBoundingClientRect();
        assert.isAbove(mb.width, 0, "drawn");
        assert.isAtMost(mb.right, rb.right + 0.5, "inside the row");
        await wv._wvRcChoose(pdf.id, 0, hOf(), B.id, [A.id, B.id]);
        // A is cited by nothing now: its section goes, whatever it drew last.
        assert.ok(await until(() => hidden(rowIn())), "gone from A at once");
        await show(B);
        const row2 = await until(rowIn, 15000);
        assert.ok(row2, "under B");
        const mk2 = row2.querySelector(":scope > .wv-refs-mark");
        assert.ok(mk2 && !mk2.hasAttribute("data-wv-refs-uncertain") && !mk2.querySelector("circle[stroke-dasharray]"), "the plain dot");
    });

    it("in the paper's tab: the mark beside the entry is the uncertain one, its card asks, and after the choice it is the plain one", async function () {
        wv._wvRefsEntriesNow.delete(pdf.id);   // the reader's own list, not the fixture's
        const r = await wvT.openReaderTab(pdf.id);
        try {
            assert.ok(r, "the PDF opened");
            const view = r._internalReader._primaryView;
            const marks = () => Array.from(view._iframeWindow.document.querySelectorAll(".wv-refs-bibmark"));
            const one = () => marks().find(m => m.getAttribute("data-wv-refs-entry") === "0");
            assert.ok(await until(() => one() && marks().length >= 2, 40000), "a mark per entry: " + marks().length);
            assert.isTrue(one().hasAttribute("data-wv-refs-uncertain"), "[1] uncertain");
            const es = await wv._wvRefsEntries(pdf.id);
            wv._wvRefsMenu(r, hit() ? hit().ids : [A.id], "primary", one(), { entry: es[0] });
            const m = await until(() => { const p = doc.getElementById("wv-refs-menu"); return p && p.state === "open" ? p : null; });
            assert.ok(m, "its card");
            assert.equal(modeOf(m), "ask");
            act(m, "choose", B.id).doCommand();
            assert.ok(await chosenCard(m, B));
            await closeMenu(m);
            assert.ok(await until(() => one() && !one().hasAttribute("data-wv-refs-uncertain"), 15000), "the plain mark");
            // The tab's undo: the step is in the list its Undo button and Ctrl+Z read.
            assert.ok(wv._wvTabUndoScopes(r).some(s => s.scope === scope()), "the tab's undo holds it");
            await wv._wvUndoRun(scope(), "undo");
            assert.ok(await until(() => one() && one().hasAttribute("data-wv-refs-uncertain"), 15000), "undone: uncertain again");
        }
        finally {
            wvT.closeReaderTab(r);
            await until(() => !Zotero.Reader._readers.some(x => x.itemID === pdf.id));
            win.Zotero_Tabs.select("zotero-pane");
            (wv._wvRefsEntriesNow || (wv._wvRefsEntriesNow = new Map())).set(pdf.id, ENTRIES);
        }
    });
});
