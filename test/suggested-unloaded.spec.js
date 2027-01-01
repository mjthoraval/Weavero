/* global describe, it, before, after, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// The Suggested tab (src/modules/suggested-base.ts) on papers of a group library Zotero has not loaded since its start:
// Zotero.Items.get THROWS for them (UnloadedDataException, xpcom/data/dataObjects.js `get`). A tag or a saved search names files,
// notes and annotations too, whose papers were asked of it: one of them and nothing was suggested. A tab on one paper or on a note
// of such a group was taken for one whose base is gone, and did not come back after a restart (found by reading, 2026-12-26).
//
// "Not loaded" is stood in for as in connections-unloaded.spec.js, in a throwaway group with a made-up id. Invented papers only; no
// request is made.
describe("Weavero — Suggested on a group library not loaded yet", function () {
    this.timeout(180000);
    const Items = /** @type {any} */ (Zotero.Items), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const WORKS = [["Aldermoor", 1994, "Falling drops on a curved wall"], ["Brissac", 2003, "Foam edges at small speed"], ["Dunmore", 2011, "Dimples near rupture"]];
    const made = [], errors = [], asked = new Map();
    let wv, win, group, search, note, papers = [], held = null, log = null;

    const line = (w) => [`${w[0]}, J. ${w[1]} ${w[2]}.`, "J. Test Mech. 310, 11-40."];
    /** A body page, then "References" and a numbered list (connections-window.spec.js). */
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const pages = [put(72, 740, 14, title) + ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work."].map((t, i) => put(72, 700 - 14 * i, 10, t)).join("")];
        let p = put(72, 740, 12, "References"), y = 715;
        entries.forEach(([a, b], i) => { p += put(72, y, 9, "[" + (i + 1) + "]") + put(94, y, 9, a); y -= 11; p += put(94, y, 9, b); y -= 15; });
        pages.push(p);
        const n = pages.length, font = 3 + 2 * n;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_p, i) => (3 + i) + " 0 R").join(" ") + "] /Count " + n + " >>",
            ...pages.map((_p, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 " + font + " 0 R >> >> /Contents " + (3 + n + i) + " 0 R >>"),
            ...pages.map((q) => "<< /Length " + q.length + " >>\nstream\n" + q + "endstream"), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article(i) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = group.libraryID;
        it.setField("title", "Slow jets in a narrow gap, part " + (i + 1));
        it.setField("date", String(2015 + i));
        it.setCreators([{ creatorType: "author", lastName: ["Eskelund", "Gildenhart", "Iverley"][i], firstName: "K." }]);
        await it.saveTx();
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-sg-away-" + item.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
        return att;
    }
    async function noteOf(parentID, html, tag) {
        const n = /** @type {any} */ (new Zotero.Item("note"));
        n.libraryID = group.libraryID;
        if (parentID) n.parentID = parentID;
        n.setNote(html);
        if (tag) n.addTag(tag);
        await n.saveTx();
        made.push(n);
        return n;
    }
    /** The group's items as if never loaded, until `go()`; `fail`: its load ends without them. */
    function hold(fail = false) {
        const lib = /** @type {any} */ (Zotero.Libraries.get(group.libraryID)), ids = new Set(made.filter((x) => x.libraryID === group.libraryID).map((x) => x.id));
        const hadGet = own(Items, "get"), get = Items.get, hadWait = own(lib, "waitForDataLoad"), wait = lib.waitForDataLoad;
        let away = true, let1 = null;
        const gate = new Promise((res) => { let1 = res; });
        held = {
            waits: 0, go: () => { let1(); },
            end: () => { away = false; let1(); if (hadGet) Items.get = get; else delete Items.get; if (hadWait) lib.waitForDataLoad = wait; else delete lib.waitForDataLoad; held = null; },
        };
        const me = held;
        Items.get = function (x) {
            const id = away && (Array.isArray(x) ? x : [x]).find((k) => ids.has(Number(k)));
            if (id) {
                // Zotero's own items list may draw the group's rows meanwhile, and its own observers hear of one saved late; a look for a
                // file begun before ends now, and notes at the paper whether it is there (item.js _updateAttachmentStates). None of it happens in a
                // library that is not loaded: they are answered. Code that is not Zotero's (its files are chrome: and
                // resource:), called from there too, is not: its line is nearer. The runner's
                // copies of these specs are chrome: too, and are not Zotero's.
                const by = String(new Error().stack).split("\n").slice(1), own_ = by.findIndex((l) => /(itemTree(Row)?|notifier)\.js|\._updateAttachmentStates@chrome:/i.test(l)), other = by.findIndex((l) => l.includes("@") && !/@(chrome:\/\/(?!zotero-plugin-scaffold-test-runner\/)|resource:)/.test(l));
                if (own_ >= 0 && (other < 0 || own_ < other)) return get.apply(this, arguments);
                // Who asked, for the message of a red: any part of Zotero may, not the tab only.
                asked.set("Item " + id + " not yet loaded", by.slice(0, 6).map((l) => l.replace(/^(.*?)@.*\/([^/]+)$/, "$1@$2")).join(" < "));
            }
            if (id) throw new (/** @type {any} */ (Zotero)).Exception.UnloadedDataException("Item " + id + " not yet loaded");
            return get.apply(this, arguments);
        };
        lib.waitForDataLoad = async function (type) {
            if (type !== "item") return wait.apply(this, arguments);
            me.waits++;
            await gate;
            if (fail) throw new Error("wv-test: the library does not load");
            away = false;
        };
        return held;
    }

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what + "; logged: " + (errors.join(" / ") || "nothing")); return r; });
    const view = () => wv._wvSgViewOf(win), box = () => win.document.querySelector("#tabs-deck > [data-wv-suggested]"), rows = () => Array.from(box().querySelectorAll(".wv-sg-list .wv-sg-row"));
    const name = () => box().querySelector(".wv-sg-base > span").textContent.replace(/[\u2066-\u2069]/g, "");
    /** Opened on `base` as a tab that comes back after a start, the group not loaded. */
    async function back(base, count) {
        hold();
        held.go();   // it loads as soon as it is asked for
        wv._wvSgOpen(win, { st: { base, view: "best", mode: "list", side: true } });
        assert.deepEqual(view().base, base, "on what it was based on");
        await until(() => !view().busy && view().calc && view().calc.rows, "counted");
        assert.strictEqual(view().calc.set.papers.length, count, "its papers");
        assert.deepEqual(errors, [], "no error");
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        const L = wvT.lib();
        for (const m of ["_wvSgOpen", "_wvSgClose", "_wvSgViewOf", "_wvCbPass", "_wvRefsFlush", "_wvRefsIndexEnsure"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
        assert.isBelow(id, 1000000, "a made-up id, in the throwaway range");
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id, name: "WV-TEST not loaded", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await group.saveTx();
        const atts = [];
        for (let i = 0; i < 3; i++) { papers.push(await article(i)); atts.push(await pdfOf(papers[i], WORKS.map(line))); }
        // The tag on a paper itself, on another's file, on the third's note.
        papers[0].addTag("wv-away");
        await papers[0].saveTx();
        atts[1].addTag("wv-away");
        await atts[1].saveTx();
        await noteOf(papers[2].id, "<p>Read.</p>", "wv-away");
        // Saved, the entries of a search are of the group.
        search = /** @type {any} */ (new Zotero.Search());
        search.libraryID = group.libraryID;
        search.name = "WV-TEST away";
        search.addCondition("tag", "is", "wv-away");
        await search.saveTx();
        const cite = (it) => `<span class="citation" data-citation="${encodeURIComponent(JSON.stringify({ citationItems: [{ uris: [Zotero.URI.getItemURI(it)] }], properties: {} }))}">(${it.getField("title")})</span>`;
        note = await noteOf(0, "<h1>Jets, read together</h1><p>" + cite(papers[0]) + cite(papers[1]) + "</p>");
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        const idle = () => wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await idle();
        await wv._wvCbPass("spec");
        await idle();
        log = Zotero.logError;
        // Plain text, or nothing, is logged too, by Zotero as well: its text, and who logged it.
        Zotero.logError = function (e) { { const said = e && /** @type {any} */ (e).message, m = String(said || e), by = asked.get(m) || (said ? "" : String(new Error().stack).split("\n").slice(1, 7).join(" < ")); errors.push(m + (by ? ", asked by " + by : "")); } return log.apply(Zotero, arguments); };
    });
    afterEach(async function () { if (held) held.end(); wv._wvSgClose(win); errors.length = 0; asked.clear(); });
    after(async function () {
        if (log) Zotero.logError = log;
        try { await search.eraseTx(); } catch (e) {}
        wv._wvSgPersist();
        await wvT.lib().wvStoreChain(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "suggested-tabs.json"));
        await wvT.erase(...made.slice().reverse());
        try { await group.eraseTx(); } catch (e) {}
    });

    const found = async () => { await until(() => rows().length === 3, "the three works they cite"); for (const w of WORKS) assert.isTrue(rows().some((r) => r.textContent.includes(String(w[2]))), String(w[2])); };
    it("fixture: Zotero's own observers are answered while the group is held; one that is not Zotero's is refused, and said", async function () {
        hold();
        const id = Zotero.Notifier.registerObserver({ notify: () => { Items.get(papers[0].id); } }, ["item"], "wv-test-away");
        // The last argument, `force`: told now. While a transaction is open, anybody's, trigger() only puts the event aside
        // (xpcom/notifier.js), and the observer is gone before it is told (na4y, 2026-12-29).
        try { await Zotero.Notifier.trigger("modify", "item", [papers[0].id], { [papers[0].id]: { changed: {} } }, true); } finally { Zotero.Notifier.unregisterObserver(id); }
        assert.lengthOf(errors, 1);
        assert.match(errors[0], new RegExp("^Item " + papers[0].id + " not yet loaded, asked by notify@suggested-unloaded\\.spec\\.js"));
    });
    it("a tag on a paper, on another's file and on a third's note: the three papers", async function () {
        await back({ kind: "tag", lib: group.libraryID, tag: "wv-away" }, 3);
        assert.strictEqual(held.waits, 0, "the group is not loaded for that");
        await found();
    });
    it("a saved search that finds them: the same", async function () {
        await back({ kind: "search", lib: group.libraryID, key: search.key }, 3);
        await found();
    });
    it("a note of the group: the tab comes back on it, named by its title once the group is there", async function () {
        await back({ kind: "note", lib: group.libraryID, key: note.key }, 2);
        await found();
        await until(() => name() === "Cited in “Jets, read together”", "its name: " + name());
    });
    it("one paper of the group: the tab comes back on it, named by its title once the group is there", async function () {
        await back({ kind: "items", lib: group.libraryID, keys: [papers[0].key], alone: true }, 1);
        await until(() => name() === papers[0].getField("title"), "its name: " + name());
    });
    it("a start with the group not loaded: the tab recorded on one of its papers stays in the file, and comes back", async function () {
        const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "suggested-tabs.json"), base = { kind: "items", lib: group.libraryID, keys: [papers[0].key], alone: true };
        const recorded = async () => { await wvT.lib().wvStoreChain(file); return (await IOUtils.exists(file)) ? JSON.parse(await IOUtils.readUTF8(file)).tabs.map((t) => t.st.base) : null; };
        wv._wvSgOpen(win, { base });
        await until(() => !view().busy && view().calc && view().calc.rows, "counted");
        wv._wvSgPersist();
        assert.deepEqual(await recorded(), [base], "recorded");
        // The plugin stops and starts again, as with Zotero; the group is asked for by nobody yet, and its load takes its time.
        wv._wvSgDestroy();
        assert.isNull(view(), "closed");
        hold();
        wv._wvSgInit();
        const came = await wvT.waitFor(() => view(), 15000, 50);
        wv._wvSgPersist();
        assert.deepEqual(await recorded(), [base], "still recorded" + (came ? "" : ", and no tab came back"));
        assert.isOk(came, "the tab is back");
        assert.deepEqual(view().base, base, "on the same paper");
        // A shown tab is drawn at the window's next quiet moment, not with the tab itself.
        await until(() => name(), "drawn");
        assert.strictEqual(name(), "1 Selected Paper", "its title is not known yet");
        held.go();
        await until(() => !view().busy && view().calc && view().calc.rows && name() === papers[0].getField("title"), "counted, and named, once the group is there");
        assert.strictEqual(view().calc.set.papers.length, 1);
        assert.deepEqual(errors, [], "no error");
    });
});
