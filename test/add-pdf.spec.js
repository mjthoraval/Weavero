/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils, atob */

// Add to My Library brings the PDF (add-missing.ts, brief addpdf140; MJT 2026-12-21 ~20:05: "For the Rivera paper,
// it is not able to add the PDF file when I do the Add to My library, but find full text from the item in the
// library can find the pdf file. For the Moita paper, both failed. But going to the page and accepting the
// Cloudflare check was successfull"; 20:12 "Full Text + browser + fold (Recommended)"):
//   1. after the save, an item without a PDF gets Zotero's own Find Full Text (Zotero.Attachments.addAvailableFile),
//      one at a time over every Add; the popup's line says "Searching for available files…", then the PDF's title,
//      or "No file found"; skipped when Zotero's "attach associated files" is off;
//   2. no PDF: "Get the PDF in Your Browser" opens https://doi.org/<DOI> (Open in Browser's path) and one muted line
//      says to save it there with the Zotero Connector;
//   3. the fold: a NEW item with the same DOI and a PDF (the Connector's copy) is merged into the first item with
//      Zotero's own merge, with a notice and Undo (Zotero's own undo of the merge) -- never another library's item.
// The lookup AND Find Full Text are STAND-INS: no network, no publisher. Every item is made in the runner's My
// Library (and one throwaway group with a made-up id), and erased at the end.

describe("Weavero — Add to My Library brings the PDF (Find Full Text, browser, fold)", function () {
    this.timeout(90000);
    let wv, win, MY, origSearch, origFind, prefBefore;
    const made = [];
    const groups = [];
    const finds = [];
    const asked = [];
    const sessions = [];
    let findMode = "attach";
    let findGate = Promise.resolve();
    let saveWithPdf = false;
    let saveGate = Promise.resolve();
    let inFlight = 0, maxInFlight = 0;
    const PREF = "downloadAssociatedFiles";
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const panel = () => win.document.getElementById("wv-am-panel");
    const pdfRow = () => panel() && panel().querySelector(".wv-am-pdf");

    class FakeSearch {
        setIdentifier(id) { this.id = id; }
        async getTranslators() { return [{ label: "WV-TEST fake translator" }]; }
        setTranslator(t) { this.t = t; }
        async translate(opts) {
            asked.push(this.id.DOI);
            await saveGate;
            assert.isFalse(opts.libraryID, "the record alone, which Weavero then saves (add-record.ts)");
            return [{ itemType: "journalArticle", title: "WV-TEST pdf " + (this.id.DOI || ""), DOI: this.id.DOI, creators: [], tags: [], notes: [], attachments: [] }];
        }
    }

    /** Zotero.Attachments.addAvailableFile's stand-in: a local PDF under the item ("attach"), or none. */
    async function fakeFind(item) {
        finds.push(item.id);
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        try {
            await findGate;
            await wvT.sleep(50); // fixed-wait: overlapping calls would show in maxInFlight
            if (findMode !== "attach") return false;
            return await wvT.createTestPDFItem("wv-ap-found", { parentItemID: item.id, title: "Full Text PDF" });
        }
        finally { inFlight--; }
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvAmAdd", "_wvAmAddMany", "_wvAmDone", "_wvAmPdfStep", "_wvAmBrowser", "_wvAmWatch", "_wvAmFold", "_wvAmFoldUndo", "_wvAmFoldReset"]) wvT.method(m);
        win = Zotero.getMainWindow();
        MY = Zotero.Libraries.userLibraryID;
        prefBefore = Zotero.Prefs.get(PREF);
        Zotero.Prefs.set(PREF, true);
        origSearch = Zotero.Translate.Search;
        Zotero.Translate.Search = FakeSearch;
        wv._wvAmLookup = async function (...a) {
            const r = await Object.getPrototypeOf(wv)._wvAmLookup.apply(this, a);
            made.push(...r);
            // The PDF a record brings with it (arXiv's).
            if (saveWithPdf && r[0]) await wvT.createTestPDFItem("wv-ap-oa", { parentItemID: r[0].id, title: "Open-Access PDF" });
            return r;
        };
        origFind = Zotero.Attachments.addAvailableFile;
        Zotero.Attachments.addAvailableFile = fakeFind;
        await win.ZoteroPane.collectionsView.selectLibrary(MY);
    });

    after(async function () {
        try { const p = panel(); if (p) { p.hidePopup(); p.remove(); } } catch (e) {}
        try { const t = win.document.getElementById("wv-am-fold-toast"); if (t) t.remove(); } catch (e) {}
        Zotero.Translate.Search = origSearch;
        delete wv._wvAmLookup;
        Zotero.Attachments.addAvailableFile = origFind;
        Zotero.Prefs.set(PREF, prefBefore === undefined ? true : prefBefore);
        try { wv._wvAmFoldReset(); } catch (e) {}
        const s = /** @type {any} */ (new Zotero.Search());
        s.libraryID = MY;
        s.addCondition("title", "contains", "WV-TEST pdf");
        const ids = await s.search();
        for (const id of new Set(made.map((x) => x.id).concat(ids))) {
            const it = Zotero.Items.get(id);
            if (it && it.libraryID === MY) { try { await it.eraseTx(); } catch (e) {} }
        }
        for (const g of groups) { try { await g.eraseTx(); } catch (e) {} }
        for (const id of sessions) /** @type {any} */ (Zotero).Server.Connector.SessionManager._sessions.delete(id);
    });

    /** An item by id, untyped (the runner's typings make Items.get `false | Item`). */
    const get = (id) => /** @type {any} */ (Zotero.Items.get(id) || {});
    const pdfOf = (item) => item.getAttachments(false).map((id) => Zotero.Items.get(id)).find((a) => a && !a.deleted && a.attachmentContentType === "application/pdf") || null;

    /** The Connector's copy: a new item with `doi` in `libraryID`, then its PDF (as the Connector saves them). */
    async function connectorCopy(libraryID, doi, own = false, pdf = true) {
        const it = /** @type {any} */ (new Zotero.Item("journalArticle"));
        it.libraryID = libraryID;
        it.setField("title", "WV-TEST pdf connector copy");
        it.setField("DOI", doi);
        await it.saveTx();
        if (libraryID === MY) made.push(it);
        // Zotero's own record of a Connector save (server_connector.js SaveItems, saveSession.js); `own`: made by hand.
        if (!own) {
            const M = /** @type {any} */ (Zotero).Server.Connector.SessionManager;
            M.create("wv-test-" + it.key, "saveItems", {})._items.k = it;
            sessions.push("wv-test-" + it.key);
        }
        if (!pdf) return { it, att: null };
        await wvT.sleep(300); // fixed-wait: the Connector's PDF comes after its item
        const att = await wvT.createTestPDFItem("wv-ap-connector", { parentItemID: it.id, title: "ScienceDirect Full Text PDF" });
        return { it, att };
    }

    const notice = () => win.document.getElementById("wv-am-fold-toast");
    const button = (el, words) => Array.from(el.querySelectorAll("button")).find((b) => txt(b) === words);
    const TWICE = "This paper is now twice in your library";
    /** The notice that asks, or null after `ms`. */
    const question = (ms = 15000) => wvT.waitFor(() => { const t = notice(); return t && txt(t).includes(TWICE) ? t : null; }, ms, 50);
    /** The question answered with Merge, and the copy merged; its notice taken away. On a slow disk the question can come
     *  while Zotero is still writing the copy's PDF, 3 s after the copy itself: Merge is then answered "a file is still
     *  being saved to the copy. You will be asked again", and the question that comes back is the one to answer (red of
     *  2026-12-25, the disk held for seconds; mergeclick142). Any other answer, or none, stays a red. What was said. */
    async function merged(copy, why) {
        const said = [];   // what is shown after the click: a red says whether it was refused, and how
        let done = null;
        for (let i = 0; i < 3 && !done; i++) {
            const q = await question();
            assert.ok(q, "asked: " + why + (i ? "; again, after: " + JSON.stringify(said) : ""));
            assert.isFalse(!!get(copy.id).deleted, "nothing before the click: " + why);
            button(q, "Merge").click();
            let later = false;
            done = await wvT.waitFor(() => {
                const n = notice(), x = n ? txt(n) : "";
                if (x && x !== said[said.length - 1]) said.push(x);
                later = x.includes("a file is still being saved to the copy");
                return get(copy.id).deleted || later ? true : null;
            }, 15000, 50);
            if (later) done = null;
            else break;
        }
        assert.ok(done, why + "; shown after the click: " + JSON.stringify(said));
        // The copy is in the trash inside Zotero's merge; the notice comes once the merge has returned.
        const t = await wvT.waitFor(() => { const x = notice(); return x && txt(x).includes("Merged with the copy saved from your browser") ? x : null; }, 8000, 50);
        assert.ok(t, "the notice");
        t.remove();
        return said;
    }

    it("no PDF from the save: Zotero's Find Full Text on the item, the popup says so, then the PDF's title", async function () {
        findMode = "attach";
        finds.length = 0;
        let open;
        findGate = new Promise((r) => { open = r; });
        const p = wv._wvAmAdd(win, { doi: "10.5555/wv-ap-1" }, "");
        const looking = await wvT.waitFor(() => { const r = pdfRow(); return r && r.getAttribute("data-wv-am-pdf") === "looking" ? r : null; }, 8000, 20);
        assert.ok(looking, "the line while Zotero looks");
        assert.equal(txt(looking), "Searching for available files…", "Zotero's own words (findPDF.searchingForAvailableFiles)");
        open();
        const job = await p;
        findGate = Promise.resolve();
        assert.equal(job.state, "saved", job.error);
        assert.deepEqual(finds, [job.item.id], "Find Full Text on the item saved");
        const pdf = pdfOf(job.item);
        assert.ok(pdf, "a PDF under the item");
        assert.equal(job.pdf, "attached");
        assert.equal(pdfRow().getAttribute("data-wv-am-pdf"), "attached");
        assert.equal(txt(pdfRow()), "Full Text PDF", "the attachment's title");
        assert.notOk(panel().querySelector("[data-wv-am='browser']"), "no browser button");
        wv._wvAmDone(job);
    });

    it("a PDF saved with the item (Zotero's open-access one): no Find Full Text", async function () {
        finds.length = 0;
        saveWithPdf = true;
        try {
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-oa" }, "");
            assert.equal(job.state, "saved", job.error);
            assert.deepEqual(finds, [], "nothing looked for");
            assert.equal(job.pdf, "attached");
            assert.equal(txt(pdfRow()), "Open-Access PDF");
            wv._wvAmDone(job);
        }
        finally { saveWithPdf = false; }
    });

    it("Zotero's \"attach associated files\" off: no Find Full Text, no PDF line", async function () {
        finds.length = 0;
        Zotero.Prefs.set(PREF, false);
        try {
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-off" }, "");
            assert.equal(job.state, "saved", job.error);
            assert.deepEqual(finds, [], "nothing looked for");
            assert.notOk(pdfRow(), "no PDF line");
            wv._wvAmDone(job);
        }
        finally { Zotero.Prefs.set(PREF, true); }
    });

    // Alignment study 2026-12-23, cleanup 2: the observer nobody took off again before Zotero's restart.
    it("Weavero turned off while the paper is looked up: no observer is registered for the browser's copy", async function () {
        const Z = /** @type {any} */ (Zotero);
        Zotero.Prefs.set(PREF, false);   // no Find Full Text: the watch comes right after the save
        const off = Object.create(wv);
        let open;
        try {
            wv._wvAmFoldReset();
            assert.isUndefined(Z._wvAmFoldObsID, "fixture: none before");
            saveGate = new Promise((r) => { open = r; });
            const p = off._wvAmAdd(win, { doi: "10.5555/wv-ap-ended" }, "");
            off._wvDestroyed = true;
            open();
            const job = await p;
            assert.equal(job.state, "saved", job.error);
            assert.isUndefined(Z._wvAmFoldObsID, "an observer after the end");
            wv._wvAmDone(job);
            // On: it watches.
            const job2 = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-on" }, "");
            assert.isOk(Z._wvAmFoldObsID, "with Weavero on");
            wv._wvAmDone(job2);
        }
        finally { open(); saveGate = Promise.resolve(); wv._wvAmFoldReset(); Zotero.Prefs.set(PREF, true); }
    });

    // refrev141d (j4-filters 3): every paper of the batch still came, and its file was looked for.
    it("Weavero turned off during an Add of several papers: those under way end, no other starts, no file is looked for", async function () {
        const off = Object.create(wv);
        let open;
        asked.length = finds.length = 0;
        try {
            saveGate = new Promise((r) => { open = r; });
            const p = off._wvAmAddMany(win, // DOIs of DataCite's: Crossref is asked for one paper at a time (add-crossref.spec.js).
                [1, 2, 3, 4, 5, 6].map((n) => ({ ids: { doi: "10.5281/wv-ap-off-" + n }, hint: "" })));
            assert.ok(await wvT.waitFor(() => asked.length === 3, 8000, 20), "fixture: three at once");
            off._wvDestroyed = true;
            open();
            const job = await p;
            assert.lengthOf(asked, 3, "no other paper asked for");
            assert.deepEqual(job.parts.slice(0, 3).map((x) => x.state), ["saved", "saved", "saved"], "those under way end");
            assert.deepEqual(finds, [], "no file looked for");
            wv._wvAmDone(job);
        }
        finally { open(); saveGate = Promise.resolve(); wv._wvAmFoldReset(); }
    });

    it("no PDF found: \"No file found\", the browser button opens doi.org, one muted line on the Connector", async function () {
        findMode = "none";
        const opened = [];
        const had = Object.prototype.hasOwnProperty.call(wv, "_launchURL") ? wv._launchURL : undefined;
        wv._launchURL = (u) => { opened.push(u); };
        try {
            const job = await wv._wvAmAdd(win, { doi: "10.5555/WV-AP-NONE" }, "");
            assert.equal(job.state, "saved", job.error);
            assert.equal(job.pdf, "none");
            const row = pdfRow();
            assert.equal(row.getAttribute("data-wv-am-pdf"), "none");
            assert.include(txt(row), "No file found", "Zotero's own words (findPDF.noFileFound)");
            const b = row.querySelector("[data-wv-am='browser']");
            assert.ok(b, "the browser button");
            assert.equal(b.getAttribute("label"), "Get the PDF in Your Browser");
            assert.include(txt(row), "Zotero Connector", "the line on how to save it there");
            b.doCommand();
            assert.deepEqual(opened, ["https://doi.org/10.5555/wv-ap-none"], "the DOI's page, through _launchURL (Open in Browser's path)");
            wv._wvAmDone(job);
        }
        finally {
            if (had === undefined) delete wv._launchURL; else wv._launchURL = had;
            findMode = "attach";
            wv._wvAmFoldReset();
        }
    });

    it("Add N: one Find Full Text at a time, each paper's own line", async function () {
        findMode = "attach";
        finds.length = 0;
        maxInFlight = 0;
        const job = await wv._wvAmAddMany(win, [
            { ids: { doi: "10.5555/wv-ap-m1" }, hint: "" },
            { ids: { doi: "10.5555/wv-ap-m2" }, hint: "" },
            { ids: { doi: "10.5555/wv-ap-m3" }, hint: "" },
        ]);
        assert.equal(job.state, "saved");
        assert.equal(finds.length, 3, "each paper looked for");
        assert.equal(maxInFlight, 1, "never two at once");
        const rows = Array.from(panel().querySelectorAll(".wv-am-pdf"));
        assert.deepEqual(rows.map((r) => r.getAttribute("data-wv-am-pdf")), ["attached", "attached", "attached"]);
        for (const p of job.parts) assert.ok(pdfOf(p.item), "a PDF under " + p.item.getField("DOI"));
        wv._wvAmDone(job);
    });

    // safe140 (review140 1.5): what is chosen in the popup waited for every paper's file search, then wrote the item's
    // tags and collections whole, over what had been done to it in the library meanwhile.
    describe("the target and the tags chosen in the popup", function () {
        const colls = [];
        const collection = async (name) => {
            const c = /** @type {any} */ (new Zotero.Collection());
            c.libraryID = MY; c.name = name;
            await c.saveTx();
            colls.push(c);
            return c;
        };
        const group = async (files) => {
            let id;
            do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
            const g = /** @type {any} */ (new Zotero.Group());
            Object.assign(g, { id, name: "WV-TEST pdf target", description: "", editable: true, filesEditable: files, version: Zotero.Utilities.rand(1000, 10000), archived: false });
            await g.saveTx();
            groups.push(g);
            return g;
        };
        const tag = (job, words) => { panel().querySelector("[data-wv-am='tags']").value = words; void wv._wvAmTagsCommit(job); };
        const manual = (item) => get(item.id).getTags().filter((t) => !t.type).map((t) => t.tag).sort();
        const row = (state) => wvT.waitFor(() => { const r = pdfRow(); return r && r.getAttribute("data-wv-am-pdf") === state ? r : null; }, 8000, 20);
        /** The job of an Add whose file search is held: `free()` lets every search end, `end` is the Add's end. */
        const held = async (doi) => {
            const n = made.length;
            let free;
            findGate = new Promise((r) => { free = r; });
            const end = wv._wvAmAdd(win, { doi }, "");
            assert.ok(await row("looking"), "the search runs");
            return { item: made[n], end, free: () => { free(); findGate = Promise.resolve(); } };
        };
        /** The job of the popup shown, as its target menu hands it. */
        const jobOf = async (f) => {
            const real = wv._wvAmTagsCommit;
            let job = null;
            wv._wvAmTagsCommit = (j) => { job = j; return null; };
            try { panel().querySelector("[data-wv-am='tags']").dispatchEvent(new win.FocusEvent("blur")); } finally { delete wv._wvAmTagsCommit; if (wv._wvAmTagsCommit !== real) wv._wvAmTagsCommit = real; }
            assert.ok(job, "the popup's job");
            return f ? f(job) : job;
        };
        before(function () { findMode = "attach"; });
        afterEach(function () { findGate = Promise.resolve(); });
        after(async function () { for (const c of colls) { try { await c.eraseTx(); } catch (e) {} } });

        it("go on the item at once, while files are still searched for -- this paper's or another's", async function () {
            const c = await collection("WV-TEST pdf at once");
            const first = await held("10.5555/wv-ap-t1");
            const late = [];
            try {
                const j1 = await jobOf();
                void wv._wvAmChoose(j1, { libraryID: MY, collectionID: c.id });
                tag(j1, "first");
                if (!await wvT.waitFor(() => (get(first.item.id).inCollection(c.id) && manual(first.item).includes("first") ? true : null), 3000, 30)) late.push("its own search");
                const n = made.length;
                const end2 = wv._wvAmAdd(win, { doi: "10.5555/wv-ap-t2" }, "");
                assert.ok(await wvT.waitFor(() => (made.length > n ? true : null), 8000, 20));
                assert.ok(await row("looking"), "waits for its turn");
                const j2 = await jobOf();
                assert.equal(j2.item.id, made[n].id, "fixture: the second paper's popup");
                void wv._wvAmChoose(j2, { libraryID: MY, collectionID: c.id });
                tag(j2, "second");
                if (!await wvT.waitFor(() => (get(made[n].id).inCollection(c.id) && manual(made[n]).includes("second") ? true : null), 3000, 30)) late.push("another paper's search");
                first.free();
                const [a, b] = await Promise.all([first.end, end2]);
                for (const j of [a, b]) assert.ok(pdfOf(get(j.item.id)), "and its file comes");
                wv._wvAmDone(b);
            }
            finally { first.free(); }
            assert.deepEqual(late, [], "written without waiting");
        });

        it("change only what they are: a tag and a collection given in the library meanwhile stay", async function () {
            const mine = await collection("WV-TEST pdf mine"), chosen = await collection("WV-TEST pdf chosen");
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-t3" }, "");
            assert.equal(job.state, "saved", job.error);
            const item = job.item;
            item.addToCollection(mine.id);
            item.addTag("by hand");
            await item.saveTx();
            await wv._wvAmChoose(job, { libraryID: MY, collectionID: chosen.id });
            panel().querySelector("[data-wv-am='tags']").value = "typed, by hand";
            await wv._wvAmTagsCommit(job);
            assert.sameMembers(item.getCollections(), [mine.id, chosen.id], "both collections");
            assert.deepEqual(manual(item), ["by hand", "typed"]);
            await wv._wvAmChoose(job, { libraryID: MY, collectionID: null });
            panel().querySelector("[data-wv-am='tags']").value = "";
            await wv._wvAmTagsCommit(job);
            assert.deepEqual(item.getCollections(), [mine.id], "only the one chosen here goes");
            assert.deepEqual(manual(item), ["by hand"], "only the tag typed here goes");
            // Taken off in the library: another change here does not put it back.
            await wv._wvAmChoose(job, { libraryID: MY, collectionID: chosen.id });
            panel().querySelector("[data-wv-am='tags']").value = "gone";
            await wv._wvAmTagsCommit(job);
            item.removeTag("gone");
            item.removeFromCollection(chosen.id);
            await item.saveTx();
            panel().querySelector("[data-wv-am='tags']").value = "gone, new";
            await wv._wvAmTagsCommit(job);
            assert.deepEqual(manual(item), ["by hand", "new"]);
            assert.deepEqual(item.getCollections(), [mine.id]);
            wv._wvAmDone(job);
        });

        it("another library: at once while another paper's file is searched for, after its own search with its file", async function () {
            const g = await group(true);
            const first = await held("10.5555/wv-ap-t4");
            try {
                const j1 = await jobOf(), n = made.length;
                const end2 = wv._wvAmAdd(win, { doi: "10.5555/wv-ap-t5" }, "");
                assert.ok(await wvT.waitFor(() => (made.length > n ? true : null), 8000, 20));
                assert.ok(await row("looking"));
                const j2 = await jobOf();
                void wv._wvAmChoose(j2, { libraryID: g.libraryID, collectionID: null });
                assert.ok(await wvT.waitFor(() => (j2.item.libraryID === g.libraryID ? true : null), 4000, 30), "the second one there at once");
                const moving = wv._wvAmChoose(j1, { libraryID: g.libraryID, collectionID: null });
                await wvT.sleep(500);   // fixed-wait: a move, if it did not wait.
                assert.equal(j1.item.id, first.item.id, "never taken away under its own search");
                first.free();
                await Promise.all([first.end, end2, moving]);
                for (const j of [j1, j2]) {
                    assert.equal(j.item.libraryID, g.libraryID);
                    assert.ok(pdfOf(get(j.item.id)), "its file is there: " + j.item.getField("DOI"));
                }
                wv._wvAmDone(j2);
            }
            finally { first.free(); }
        });

        /** The row of the library `id` in the popup's tree, scrolled to: the tree draws the rows near the visible ones only
         *  (from the 7th library on, 2026-12-26: a retry's own groups were enough). */
        const placeOf = (id) => wvT.waitFor(() => {
            const row = win.document.querySelector("#wv-am-tree [data-wv-am-place='L" + id + "']");
            const body = win.document.querySelector("#wv-am-panel .wv-am-treebox .virtualized-table-body");
            if (!row && body) body.scrollTop = body.scrollTop + body.clientHeight >= body.scrollHeight ? 0 : body.scrollTop + body.clientHeight;
            return row;
        }, 8000, 60);

        // addpanel141: the tree is a second place to choose from, not a second way to do it.
        it("another library, clicked in the tree while this paper's file is searched for: moved after the search, with its file", async function () {
            await wvT.front(win);   // as it is for the user who clicked Add in it; the next case has it behind
            const g = await group(true);
            const h = await held("10.5555/wv-ap-tree");
            try {
                panel().querySelector("[data-wv-am='more']").doCommand();
                const place = await placeOf(g.libraryID);
                assert.ok(place, "the group is listed");
                place.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
                assert.equal(panel().querySelector("[data-wv-am='target']").getAttribute("label"), g.name, "said at once");
                await wvT.sleep(300); // fixed-wait: a move under the search would show
                assert.isFalse(!!get(h.item.id).deleted, "not taken from under the search");
                h.free();
                const job = await h.end;
                assert.ok(await wvT.waitFor(() => (job.item.libraryID === g.libraryID ? true : null), 5000, 30), "moved");
                assert.ok(await wvT.waitFor(() => (pdfOf(get(job.item.id)) ? true : null), 5000, 30), "its file with it");
                wv._wvAmDone(job);
            }
            finally { h.free(); wv._wvAmFoldReset(); }
        });

        // While Weavero's windows come back after a start (Windows, Zotero 10), a press raises the window it falls in: one
        // that was not in front lost its popup under the press, and the place was not chosen (addfocus145).
        it("the window not in front while the windows come back: a place clicked in the tree is chosen, and the popup stays", async function () {
            const others = Array.from(Services.wm.getEnumerator(null)).filter((w) => w !== win && !w.closed);
            const g = await group(true);
            wv._wvBgRestoreStart({ holdMs: 20000, targetWin: win, anyOs: true });   // nothing on Zotero 11, which brings its windows back itself
            if (others.length) await wvT.front(others[0]);   // before the popup opens: Windows closes one that is open
            const h = await held("10.5555/wv-ap-behind");
            try {
                const mine = panel();
                mine.querySelector("[data-wv-am='more']").doCommand();
                const place = await placeOf(g.libraryID);
                assert.ok(place, "the group is listed");
                const front = Services.focus.activeWindow === win ? "in front" : "behind";
                assert.isTrue(panel() === mine, "fixture: the popup is open");
                place.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
                assert.isTrue(panel() === mine, "the popup is still there after the press (the window was " + front + ")");
                assert.equal(mine.querySelector("[data-wv-am='target']").getAttribute("label"), g.name, "chosen");
                await wvT.sleep(300);   // fixed-wait: a popup closed later would show
                assert.isTrue(panel() === mine, "and stays");
                h.free();
                const job = await h.end;
                assert.ok(await wvT.waitFor(() => (job.item.libraryID === g.libraryID ? true : null), 5000, 30), "moved");
                wv._wvAmDone(job);
            }
            finally { wv._wvBgRestoreStop(); h.free(); wv._wvAmFoldReset(); await wvT.front(win); }
        });

        it("a group that keeps no files: the popup does not go on saying a file is attached", async function () {
            const g = await group(false);
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-t6" }, "");
            assert.equal(job.pdf, "attached");
            await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null });
            assert.equal(job.item.libraryID, g.libraryID, "moved");
            assert.notOk(pdfOf(get(job.item.id)), "Zotero leaves the file out");
            assert.notOk(pdfRow(), "no line on a file");
            wv._wvAmDone(job);
        });

        // refrev141d (j4-filters 2): with Zotero's automatic files off there is no line on a file, and the watch ended there.
        it("automatic files off, then another library: the browser's copy saved there is offered for the merge", async function () {
            const g = await group(true), doi = "10.5555/wv-ap-t8";
            Zotero.Prefs.set(PREF, false);
            try {
                const job = await wv._wvAmAdd(win, { doi }, "");
                await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null });
                assert.equal(job.item.libraryID, g.libraryID, "fixture: moved");
                const { it: copy } = await connectorCopy(g.libraryID, doi);
                await merged(copy, "merged");
                wv._wvAmDone(job);
            }
            finally { Zotero.Prefs.set(PREF, true); wv._wvAmFoldReset(); }
        });

        it("no file found, then another library: the browser's copy saved there is offered for the merge", async function () {
            const g = await group(true);
            findMode = "none";
            try {
                const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-t7" }, "");
                assert.equal(job.pdf, "none");
                await wv._wvAmChoose(job, { libraryID: g.libraryID, collectionID: null });
                const { it: copy } = await connectorCopy(g.libraryID, "10.5555/wv-ap-t7");
                await merged(copy, "merged");
                assert.ok(pdfOf(get(job.item.id)), "its file under the first");
                wv._wvAmDone(job);
            }
            finally { findMode = "attach"; wv._wvAmFoldReset(); }
        });
    });

    describe("the fold: the browser's copy merged into the item, when the user says so", function () {
        // j4-filters: Zotero's own record of a Connector save (SessionManager._sessions, _items) is what the merge reads.
        // Here the Connector's request goes through Zotero's own endpoint, whatever the version keeps.
        it("saved through Zotero's own Connector endpoint: recognised, and offered for the merge", async function () {
            findMode = "none";
            const Z = /** @type {any} */ (Zotero), doi = "10.5555/wv-ap-endpoint", sessionID = "wv-test-endpoint-" + Zotero.Utilities.randomString();
            const job = await wv._wvAmAdd(win, { doi }, "");
            assert.equal(job.pdf, "none");
            sessions.push(sessionID);
            const data = { sessionID, uri: "https://example.invalid/paper", items: [{ id: "one", itemType: "journalArticle", title: "WV-TEST pdf from the endpoint", DOI: doi, creators: [], tags: [], attachments: [], notes: [], seeAlso: [], complete: true }] };
            const r = await new Z.Server.Endpoints["/connector/saveItems"]().init({ method: "POST", pathname: "/connector/saveItems", headers: {}, data });
            assert.equal(Array.isArray(r) ? r[0] : r, 201, "Zotero saved it: " + JSON.stringify(r));
            const s = /** @type {any} */ (new Zotero.Search());
            s.libraryID = MY;
            s.addCondition("title", "is", "WV-TEST pdf from the endpoint");
            const [id] = await s.search();
            assert.isTrue(wv._wvAmFromConnector(id), "known as the Connector's");
            assert.isFalse(wv._wvAmFromConnector(job.item.id), "the Add's own is not");
            await wvT.createTestPDFItem("wv-ap-endpoint", { parentItemID: id, title: "Full Text PDF" });
            await merged({ id }, "merged");
            wv._wvAmDone(job);
        });

        // MJT 2026-12-23 21:23, "Why is merging done automatically?", then "Ask first": until then it was merged at once.
        it("a copy with the same DOI and a PDF: a notice asks, nothing is written before Merge; Undo separates them again", async function () {
            findMode = "none";
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-fold" }, "");
            assert.equal(job.pdf, "none");
            const first = job.item;
            const { it: copy, att } = await connectorCopy(MY, "https://doi.org/10.5555/WV-AP-FOLD");
            const as = (id) => { const x = get(id); return JSON.stringify([x.version, x.dateModified, x.deleted, x.synced, x.getRelations(), x.isAttachment() ? x.parentItemID : x.getAttachments(false)]); };
            const before = [first.id, copy.id, att.id].map(as), written = [];
            const obs = Zotero.Notifier.registerObserver({ notify: (event, _type, ids) => { if ([first.id, copy.id, att.id].some((x) => ids.map(Number).includes(x))) written.push(event); } }, ["item"], "wv-test-fold");
            try {
                const q = await question();
                assert.ok(q, "the question");
                assert.include(txt(q), get(first.id).getDisplayTitle(), "the paper named");
                assert.equal(q.getAttribute("role"), "alert", "said by a screen reader");
                assert.equal(pdfRow().getAttribute("data-wv-am-pdf"), "twice", "the popup's line says the same");
                assert.include(txt(pdfRow()), TWICE);
                assert.equal(pdfRow().querySelector("[data-wv-am='merge']").getAttribute("label"), "Merge");
                await wvT.sleep(1500); // fixed-wait: nothing comes by itself
                assert.deepEqual([first.id, copy.id, att.id].map(as), before, "nothing changed on the three items");
                assert.deepEqual(written, [], "nor was anything written");
                button(q, "Merge").click();
            }
            finally { Zotero.Notifier.unregisterObserver(obs); }
            const done = await wvT.waitFor(() => get(copy.id).deleted ? true : null, 15000, 100);
            assert.ok(done, "the copy went to the trash");
            assert.equal(get(att.id).parentItemID, first.id, "its PDF is under the first item");
            assert.isFalse(!!get(first.id).deleted, "the first item stays");
            // The copy is in the trash inside Zotero's merge; the notice comes once the merge has returned.
            const toast = await wvT.waitFor(() => { const t = notice(); return t && !txt(t).includes(TWICE) ? t : null; }, 8000, 50);
            assert.ok(toast, "the notice");
            assert.include(txt(toast), "Merged with the copy saved from your browser");
            assert.equal(job.pdf, "attached", "the popup's line follows");
            const U = /** @type {any} */ (Zotero).UndoHistory;
            const undoBtn = Array.from(toast.querySelectorAll("button")).find((b) => txt(b) === "Undo");
            assert.isFunction(U && U.getUndoAction, "Zotero 10 and 11 have the undo action the merge's Undo reads");
            assert.ok(undoBtn, "Undo, Zotero's own undo of the merge");
            undoBtn.click();
            const back = await wvT.waitFor(() => !get(copy.id).deleted ? true : null, 8000, 50);
            assert.ok(back, "the copy back from the trash");
            assert.equal(get(att.id).parentItemID, copy.id, "its PDF back under it");
            assert.notOk(pdfOf(get(first.id)), "the first item without it again");
            // Likewise the copy is back inside Zotero's undo; the notice says so once the undo has returned.
            const after = await wvT.waitFor(() => { const t = win.document.getElementById("wv-am-fold-toast"); return t && /separate again/.test(txt(t)) ? t : null; }, 8000, 50);
            assert.ok(after, "the notice after Undo");
            assert.include(txt(after), "the two items are separate again");
            after.remove();
            wv._wvAmDone(job);
        });

        // safe141 (2026-12-23): a second copy made by hand, or a group member's brought by a sync, went to the trash.
        it("never: a copy the Connector did not save", async function () {
            findMode = "none";
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-own" }, "");
            assert.equal(job.pdf, "none");
            const { it: copy, att } = await connectorCopy(MY, "10.5555/wv-ap-own", true);
            await wvT.sleep(4500); // fixed-wait: past the fold's settle time (3 s)
            assert.isFalse(!!get(copy.id).deleted, "it stays");
            assert.isNull(notice(), "nor asked about");
            assert.equal(get(att.id).parentItemID, copy.id, "its PDF under it");
            const { it: saved } = await connectorCopy(MY, "10.5555/wv-ap-own");
            await merged(saved, "the Connector's still is, after it");
            assert.isFalse(!!get(copy.id).deleted, "the other still stays");
            wv._wvAmDone(job);
            wv._wvAmFoldReset();
        });

        it("a copy brought back from the trash keeps what is put on it from then on", async function () {
            findMode = "none";
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-back" }, "");
            const { it: copy } = await connectorCopy(MY, "10.5555/wv-ap-back");
            await merged(copy, "fixture: merged");
            // Late, while it is in the trash: follows it.
            const late = await wvT.createTestPDFItem("wv-ap-late", { parentItemID: copy.id, title: "Late PDF" });
            assert.ok(await wvT.waitFor(() => (get(late.id).parentItemID === job.item.id ? true : null), 8000, 50), "a late file still follows");
            const c = get(copy.id);
            c.deleted = false;
            await c.saveTx();
            const mine = await wvT.createTestPDFItem("wv-ap-mine", { parentItemID: copy.id, title: "My PDF" });
            await wvT.sleep(1000); // fixed-wait: it moved at once
            assert.equal(get(mine.id).parentItemID, copy.id, "the user's own file stays where they put it");
            wv._wvAmDone(job);
            wv._wvAmFoldReset();
        });

        it("Keep Both: the two items stay as they are, a late file with its copy, and the question does not come back", async function () {
            findMode = "none";
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-both" }, "");
            const { it: copy } = await connectorCopy(MY, "10.5555/wv-ap-both");
            const q = await question();
            // Zotero's Tab never gets there: F6 does, and back.
            wv._wvAmDone(job);
            const f6 = () => win.document.documentElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "F6", bubbles: true, cancelable: true }));
            // No focus can be read in a window that is not the active one (another runner's may be).
            for (let i = 0; i < 30 && Services.focus.activeWindow !== win; i++) { win.focus(); await wvT.sleep(50); }
            const from = win.document.getElementById("zotero-tb-search-textbox");
            from.focus();
            const was = win.document.activeElement;
            f6();
            assert.equal(win.document.activeElement, button(q, "Merge"), "F6 reaches the notice");
            f6();
            assert.equal(win.document.activeElement, was, "and goes back");
            f6();
            button(q, "Keep Both").click();
            assert.isNull(notice(), "closed");
            assert.equal(win.document.activeElement, was, "the focus back where it was");
            f6();
            assert.equal(win.document.activeElement, was, "no key left behind");
            assert.isUndefined(job.twice);
            const late = await wvT.createTestPDFItem("wv-ap-both", { parentItemID: copy.id, title: "Late PDF" });
            await wvT.sleep(4500); // fixed-wait: past the fold's settle time (3 s)
            assert.isNull(notice(), "not asked again");
            assert.equal(get(late.id).parentItemID, copy.id, "its file stays with it");
            assert.isFalse(!!get(copy.id).deleted);
            assert.notOk(pdfOf(get(job.item.id)));
        });

        it("ignored, a late file stays with the copy; the popup's own Merge does the same as the notice's", async function () {
            findMode = "none";
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-line" }, "");
            const { it: copy, att } = await connectorCopy(MY, "10.5555/wv-ap-line");
            assert.ok(await question());
            const late = await wvT.createTestPDFItem("wv-ap-line", { parentItemID: copy.id, title: "Late PDF" });
            await wvT.sleep(4500); // fixed-wait: past the fold's settle time (3 s)
            assert.equal(get(late.id).parentItemID, copy.id, "not moved before the merge");
            assert.equal(win.document.querySelectorAll("#wv-am-fold-toast").length, 1, "one notice");
            pdfRow().querySelector("[data-wv-am='merge']").doCommand();
            assert.ok(await wvT.waitFor(() => (get(copy.id).deleted ? true : null), 15000, 50), "merged");
            assert.equal(get(att.id).parentItemID, job.item.id);
            assert.equal(get(late.id).parentItemID, job.item.id);
            assert.ok(await wvT.waitFor(() => (pdfRow().getAttribute("data-wv-am-pdf") === "attached" ? true : null), 5000, 50), "the popup's line follows");
            const t = await wvT.waitFor(() => { const x = notice(); return x && !txt(x).includes(TWICE) ? x : null; }, 8000, 50);
            if (t) t.remove();
            wv._wvAmDone(job);
            wv._wvAmFoldReset();
        });

        it("the question goes when one of the two is deleted or in the trash, and when Weavero ends", async function () {
            findMode = "none";
            const ends = {
                "the copy in the trash": async (_j, c) => { c.deleted = true; await c.saveTx(); },
                "the first erased": async (j) => { await get(j.item.id).eraseTx(); },
                "merged in Zotero": async (j, c) => { await /** @type {any} */ (Zotero.Items).merge(get(j.item.id), [c]); },
                "Weavero's end": async () => { wv._wvAmFoldReset(); },
            };
            let n = 0;
            for (const [why, end] of Object.entries(ends)) {
                const doi = "10.5555/wv-ap-gone" + (++n);
                const job = await wv._wvAmAdd(win, { doi }, "");
                const { it: copy } = await connectorCopy(MY, doi);
                assert.ok(await question(), "asked: " + why);
                await end(job, get(copy.id));
                assert.ok(await wvT.waitFor(() => (notice() ? null : true), 5000, 30), why);
                wv._wvAmDone(job);
                wv._wvAmFoldReset();
            }
        });

        it("at the click all is checked again: another DOI, a PDF in the first, a file still arriving -- one line, nothing merged", async function () {
            findMode = "none";
            const changes = {
                "another DOI": async (_j, c) => { c.setField("DOI", "10.5555/wv-ap-other"); await c.saveTx(); },
                "a PDF in the first": async (j) => { await wvT.createTestPDFItem("wv-ap-first", { parentItemID: j.item.id, title: "Mine" }); },
                "a file still arriving": async (_j, c) => { await wvT.createTestPDFItem("wv-ap-arriving", { parentItemID: c.id, title: "Arriving" }); },
            };
            let n = 0;
            for (const [why, change] of Object.entries(changes)) {
                const doi = "10.5555/wv-ap-again" + (++n), arriving = why.endsWith("arriving");
                const job = await wv._wvAmAdd(win, { doi }, "");
                const { it: copy, att } = await connectorCopy(MY, doi);
                const q = await question();
                assert.ok(q, "asked: " + why);
                await change(job, get(copy.id));
                button(q, "Merge").click();
                const t = await wvT.waitFor(() => { const x = notice(); return x && txt(x).includes("Nothing was merged") ? x : null; }, 3000, 30);
                assert.ok(t, "said: " + why);
                assert.isFalse(!!get(copy.id).deleted, "not merged: " + why);
                assert.equal(get(att.id).parentItemID, copy.id, why);
                if (arriving) await merged(copy, "asked again once the file is there");
                else t.remove();
                wv._wvAmDone(job);
                wv._wvAmFoldReset();
            }
        });

        // mergeclick142 (2026-12-25): the 3 s ran from the copy itself when its PDF was still being written on a slow disk;
        // the question came, and Merge was answered "Nothing was merged yet".
        it("the copy's file still being written when the 3 s are over: the question waits for it, and the first Merge merges", async function () {
            findMode = "none";
            const doi = "10.5555/wv-ap-slowdisk", D = /** @type {any} */ (Zotero.DB), real = D.executeTransaction;
            const own = Object.prototype.hasOwnProperty.call(D, "executeTransaction");
            const job = await wv._wvAmAdd(win, { doi }, "");
            const { it: copy } = await connectorCopy(MY, doi, false, false);
            let early = false, listed = false;
            const watch = setInterval(() => { if (notice()) early = true; if (get(copy.id).getAttachments().length) listed = true; }, 20);
            try {
                D.executeTransaction = (f, o) => real.call(D, async () => {
                    const r = await f();
                    await wvT.sleep(4500);   // fixed-wait: a write as long as a slow disk's, past the 3 s
                    return r;
                }, o);
                await wvT.createTestPDFItem("wv-ap-slowdisk", { parentItemID: copy.id, title: "Full Text PDF" });
            }
            finally { clearInterval(watch); if (own) D.executeTransaction = real; else delete D.executeTransaction; }
            assert.isTrue(listed, "fixture: the copy lists its file while it is written");
            assert.isFalse(early, "not asked while the file is being written");
            const said = await merged(copy, "after the file");
            assert.notInclude(said.join(" "), "Nothing was merged", "at the first click");
            wv._wvAmDone(job);
        });

        it("two papers: one notice at a time, the second after the first is answered", async function () {
            findMode = "none";
            const a = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-two1" }, "");
            const b = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-two2" }, "");
            const { it: ca } = await connectorCopy(MY, "10.5555/wv-ap-two1");
            assert.ok(await question());
            const { it: cb } = await connectorCopy(MY, "10.5555/wv-ap-two2");
            assert.ok(await wvT.waitFor(() => (b.twice ? true : null), 15000, 50), "the second is known");
            assert.equal(win.document.querySelectorAll("#wv-am-fold-toast").length, 1);
            assert.include(txt(notice()), "two1");
            button(notice(), "Merge").click();
            const t = await wvT.waitFor(() => { const x = notice(); return x && button(x, "Undo") ? x : null; }, 15000, 50);
            assert.ok(t, "the first is merged, and Undo is not covered by the second question");
            assert.isTrue(!!get(ca.id).deleted);
            await wvT.sleep(1500); // fixed-wait: past the second question's own retry (1 s)
            assert.ok(t.isConnected, "Undo stays");
            t.remove();
            assert.ok(await wvT.waitFor(() => (notice() && txt(notice()).includes("two2") ? true : null), 5000, 50), "then the second");
            button(notice(), "Keep Both").click();
            assert.isFalse(!!get(cb.id).deleted);
            wv._wvAmDone(a);
            wv._wvAmDone(b);
        });

        // addrest141 (2026-12-24): the question went, and the button had done nothing, without a word.
        it("Zotero's merge fails: said, and the two items stay as they are", async function () {
            findMode = "none";
            const doi = "10.5555/wv-ap-throws", I = /** @type {any} */ (Zotero.Items);
            const own = Object.prototype.hasOwnProperty.call(I, "merge"), real = I.merge;
            const job = await wv._wvAmAdd(win, { doi }, "");
            const { it: copy, att } = await connectorCopy(MY, doi);
            const q = await question();
            assert.ok(q, "asked");
            let tried = 0;
            I.merge = async () => { tried++; throw new Error("WV-TEST merge refused"); };
            try {
                button(q, "Merge").click();
                const t = await wvT.waitFor(() => { const x = notice(); return x && txt(x).includes("Nothing was merged") ? x : null; }, 3000, 30);
                assert.equal(tried, 1, "fixture: tried");
                assert.ok(t, "said");
                t.remove();
            }
            finally { if (own) I.merge = real; else delete I.merge; }
            assert.isFalse(!!get(copy.id).deleted);
            assert.isFalse(!!get(job.item.id).deleted);
            assert.equal(get(att.id).parentItemID, copy.id);
            wv._wvAmDone(job);
            wv._wvAmFoldReset();
        });

        // addrest141: the question was lost with its window, whose Add was kept until Zotero's end.
        it("its window closed: the question comes again in one still open, and the closed window's Add is let go", async function () {
            findMode = "none";
            const doi = "10.5555/wv-ap-window", keep = Zotero.getMainWindows();
            const B = await wvT.openMainWindow();
            assert.isOk(B, "fixture: a second main window");
            try {
                const job = await wv._wvAmAdd(B, { doi }, "", { libraryID: MY, collectionID: null });
                assert.equal(job.pdf, "none");
                wv._wvAmDone(job);
                const { it: copy } = await connectorCopy(MY, doi);
                assert.ok(await wvT.waitFor(() => B.document.getElementById("wv-am-fold-toast"), 15000, 50), "asked in its own window");
                assert.isNull(notice(), "there alone");
                assert.equal(wv._wvAmFoldPrune(Date.now()), 1, "its Add is known");
                await wvT.closeMainWindowsBut(keep);
                assert.ok(await question(5000), "asked again here");
                assert.equal(wv._wvAmFoldPrune(Date.now()), 0, "the closed window's Add is not kept");
                await merged(copy, "and Merge works");
                assert.ok(pdfOf(get(job.item.id)), "its file under the first");
            }
            finally { await wvT.closeMainWindowsBut(keep); wv._wvAmFoldReset(); }
        });

        // addrest141: only the main windows were looked at for a notice still up.
        it("two papers added from a window of a reader's own: the second question does not take the place of the first one's Undo", async function () {
            findMode = "none";
            const arg = /** @type {any} */ ({ uri: "about:blank", options: {} });
            arg.wrappedJSObject = arg;
            const URL = "chrome://zotero/content/standalone/basicViewer.xhtml";
            const W = /** @type {any} */ (Services.ww.openWindow(null, URL, "", "chrome,dialog=no,resizable,width=600,height=500", arg));
            const shown = () => W.document.getElementById("wv-am-fold-toast");
            try {
                assert.ok(await wvT.waitFor(() => (W.document && W.document.documentURI === URL && W.document.readyState === "complete" ? true : null), 10000, 50), "fixture: a window that is not a main one");
                assert.isFalse(Zotero.getMainWindows().includes(W), "fixture");
                const jobs = [];
                for (const n of [1, 2]) jobs.push(await wv._wvAmAdd(W, { doi: "10.5555/wv-ap-own-window" + n }, "", { libraryID: MY, collectionID: null }));
                const { it: ca } = await connectorCopy(MY, "10.5555/wv-ap-own-window1");
                assert.ok(await wvT.waitFor(shown, 15000, 50), "asked there");
                await connectorCopy(MY, "10.5555/wv-ap-own-window2");
                assert.ok(await wvT.waitFor(() => (jobs[1].twice ? true : null), 15000, 50), "the second is known");
                assert.include(txt(shown()), "window1", "the first question stays");
                button(shown(), "Merge").click();
                assert.ok(await wvT.waitFor(() => (get(ca.id).deleted ? true : null), 15000, 50), "merged");
                const t = await wvT.waitFor(() => { const x = shown(); return x && button(x, "Undo") ? x : null; }, 5000, 20);
                assert.ok(t, "Undo is offered");
                await wvT.sleep(1500);   // fixed-wait: past the second question's own retry (1 s)
                assert.ok(t.isConnected, "and stays");
                t.remove();
                assert.ok(await wvT.waitFor(() => (shown() && txt(shown()).includes("window2") ? true : null), 5000, 50), "then the second question");
                for (const j of jobs) wv._wvAmDone(j);
            }
            finally { wv._wvAmFoldReset(); W.close(); }
        });

        it("the watch over, nothing of the Add is kept (its window may be closed)", async function () {
            findMode = "none";
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-over" }, "");
            assert.equal(job.pdf, "none");
            wv._wvAmDone(job);
            assert.equal(wv._wvAmFoldPrune(Date.now()), 1, "watched");
            assert.equal(wv._wvAmFoldPrune(Date.now() + 11 * 60 * 1000), 0);
        });

        it("never: a copy in another library, a copy with another DOI, the user's items after the watch is dropped", async function () {
            findMode = "none";
            const job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-keep" }, "");
            assert.equal(job.pdf, "none");
            // Another library: a throwaway group with a made-up id (the runner never syncs).
            let id;
            do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));
            const g = /** @type {any} */ (new Zotero.Group());
            Object.assign(g, { id, name: "WV-TEST pdf group", description: "", editable: true, filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
            await g.saveTx();
            groups.push(g);
            const inGroup = await connectorCopy(g.libraryID, "10.5555/wv-ap-keep");
            const other = await connectorCopy(MY, "10.5555/wv-ap-elsewhere");
            await wvT.sleep(4500); // fixed-wait: past the fold's settle time (3 s)
            assert.isFalse(!!get(inGroup.it.id).deleted, "the group's item untouched");
            assert.isFalse(!!get(other.it.id).deleted, "another DOI untouched");
            assert.notOk(pdfOf(get(job.item.id)), "nothing merged into the first item");
            // The watch dropped (the plugin's reset): a later copy is the user's own business.
            wv._wvAmFoldReset();
            const late = await connectorCopy(MY, "10.5555/wv-ap-keep");
            await wvT.sleep(4500); // fixed-wait: past the fold's settle time (3 s)
            assert.isFalse(!!get(late.it.id).deleted, "no watch, no fold");
            wv._wvAmDone(job);
            findMode = "attach";
        });
    });

    // The popup's PDF states and the fold's notice, light and dark (design review): only when WV_TEST_OUT names a
    // folder (.claude/rules/tests.md), as <WV_TEST_OUT>/addpdf-shots/<state>-<light|dark>-z<major>.png. The popup
    // is its own widget: its box is copied onto a panel-coloured block in the window (add-missing.spec.js's way).
    const major = () => String(Services.appinfo.version).split(".")[0];
    const shotDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "addpdf-shots") : ""; }
        catch (e) { return ""; }
    };
    async function snap(host, name) {
        await wvT.sleep(200); // fixed-wait: layout and the theme's repaint
        const r = host.getBoundingClientRect();
        const m = 16;
        const rect = new win.DOMRect(Math.max(0, r.left - m), Math.max(0, r.top - m), r.width + 2 * m, r.height + 2 * m);
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(rect, 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(shotDir(), { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(shotDir(), name + "-z" + major() + ".png"), bytes);
    }
    async function shotPanel(name) {
        const doc = win.document;
        const box = panel().querySelector(".wv-am-box").cloneNode(true);
        const state = panel().getAttribute("data-wv-am-state");
        panel().hidePopup();
        if (panel()) panel().remove();
        const host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        host.id = "wv-am-panel";
        host.setAttribute("data-wv-am-state", state);
        host.setAttribute("style", "position: fixed; top: 60px; right: 24px; z-index: 2147483647; background: var(--arrowpanel-background, Field); color: var(--arrowpanel-color, FieldText); border: 1px solid var(--arrowpanel-border-color, ThreeDShadow); border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,.25);");
        host.appendChild(box);
        doc.documentElement.appendChild(host);
        try { await snap(host, name); }
        finally { host.remove(); }
    }

    it("pictures of the popup's states (saving, PDF looking / attached / none) and the fold's notice, light and dark (only with WV_TEST_OUT)", async function () {
        if (!shotDir()) return;
        const DARK = "ui.systemUsesDarkTheme";
        try {
            for (const dark of [0, 1]) {
                const tone = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), tone);
                let saved;
                saveGate = new Promise((r) => { saved = r; });
                const s0 = wv._wvAmAdd(win, { doi: "10.5555/wv-ap-shot-s-" + tone }, "WV-TEST pdf: Effect of chamber pressure on the breakup of a liquid sheet");
                assert.ok(await wvT.waitFor(() => panel() && panel().getAttribute("data-wv-am-state") === "saving", 8000, 20), "saving");
                await shotPanel("saving-" + tone);
                saved();
                saveGate = Promise.resolve();
                await s0;
                let open;
                findGate = new Promise((r) => { open = r; });
                findMode = "attach";
                const p = wv._wvAmAdd(win, { doi: "10.5555/wv-ap-shot-l-" + tone }, "");
                assert.ok(await wvT.waitFor(() => pdfRow() && pdfRow().getAttribute("data-wv-am-pdf") === "looking", 8000, 20), "looking");
                await shotPanel("looking-" + tone);
                open();
                findGate = Promise.resolve();
                await p;
                let job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-shot-a-" + tone }, "");
                assert.equal(job.pdf, "attached");
                await shotPanel("attached-" + tone);
                findMode = "none";
                job = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-shot-n-" + tone }, "");
                assert.equal(job.pdf, "none");
                await shotPanel("none-" + tone);
                wv._wvAmFoldReset();
                wv._wvAmFoldNotice(win, job.item, job.item, {});
                const toast = win.document.getElementById("wv-am-fold-toast");
                assert.ok(toast, "the notice");
                await snap(toast, "fold-notice-" + tone);
                toast.remove();
                const j2 = await wv._wvAmAdd(win, { doi: "10.5555/wv-ap-shot-q-" + tone }, "");
                await connectorCopy(MY, "10.5555/wv-ap-shot-q-" + tone);
                const q = await question();
                assert.ok(q, "the question");
                await snap(q, "twice-notice-" + tone);
                await shotPanel("twice-" + tone);
                wv._wvAmDone(j2);
                wv._wvAmFoldReset();
                findMode = "attach";
            }
        }
        finally { try { Services.prefs.clearUserPref(DARK); } catch (e) {} findMode = "attach"; findGate = Promise.resolve(); saveGate = Promise.resolve(); }
    });
});
