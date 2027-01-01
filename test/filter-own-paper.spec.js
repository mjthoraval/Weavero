/* global describe, it, before, after, assert, Zotero, wvT */

// After an edit the items filter judges again only the paper that changed (lib/own-paper.ts; speed plan 2026-11-29, B1).
// Until 1.4 every change threw away the filter's answer for every row: 20,834 rows judged for one edited title in an
// invented library of 18,000 papers (2026-12-29).
//
// A row that should be hidden and stays, or the reverse, is worse than a slow filter. So most of this file is one
// comparison, over many invented filters and edits: the list and every answer after the edit, against the same with
// nothing kept (`wv._wvVerdictCache = null`, what every edit did before). The count at the end is red without the change.
describe("Weavero — after an edit the filter judges the paper that changed, and the list is the one a filter from scratch gives", function () {
    this.timeout(300000);
    const Z = /** @type {any} */ (Zotero);
    let wv, win, ZP, rp, user, coll, seed = 5;
    const papers = [], pdfs = [], made = [], own = [];
    const rnd = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); };
    const pick = (l) => l[rnd(l.length)];
    const RED = "#ff6666", YELLOW = "#ffd400", TAGS = ["wv op zorel", "wv op mirut", "wv op kabo"], AUTHORS = ["Wv Bakelo", "Wv Minura"];
    const inWin = (fn) => wv._wvWithFilterWin(win, fn);
    /** The filter applied now, outside the waits of a real edit. */
    const apply = () => inWin(() => wv._wvPinnedApply(win, () => { wv._wvLastApplySig = null; wv._applyItemsListFilterInner({ cascade: true }); }));
    const shown = () => { const out = []; for (let i = 0; i < rp.getRowCount(); i++) { const r = rp.getRow(i); out.push(r.level + ":" + (r.ref && r.ref.id)); } return out; };
    const answers = () => { const v = wv._wvVerdictCache, o = {}; if (v) for (const k of ["map", "match", "desc"]) for (const [id, x] of v[k]) o[k + " " + id] = !!x; return o; };
    const live = (l) => l.filter((x) => Zotero.Items.exists(x.id) && !x.deleted);
    const paper = () => pick(live(papers)), pdf = () => pick(live(pdfs));
    const annJSON = (color, comment) => ({ key: Z.DataObjectUtilities.generateKey(), type: pick(["highlight", "underline"]), color, text: "invented", comment, pageLabel: "1",
        sortIndex: "00000|000" + (100 + rnd(800)) + "|00000", position: { pageIndex: 0, rects: [[72, 700, 160, 715]] }, tags: [] });
    const anns = () => live(pdfs).flatMap((a) => a.getAnnotations());
    const save = async (x, f) => { f(x); await x.saveTx(); };

    const EDITS = {
        "a title": () => save(paper(), (x) => x.setField("title", "Wv op " + rnd(1e6))),
        "another type": () => save(paper(), (x) => x.setType(Zotero.ItemTypes.getID(pick(["book", "journalArticle", "report"])))),
        "a DOI": () => save(paper(), (x) => { if (x.itemType === "journalArticle") x.setField("DOI", rnd(2) ? "10.5555/wv" + rnd(1e6) : ""); }),
        "an abstract": () => save(paper(), (x) => x.setField("abstractNote", rnd(2) ? "invented" : "")),
        "a URL": () => save(paper(), (x) => x.setField("url", rnd(2) ? "https://example.org/" + rnd(99) : "")),
        "the journal": () => save(paper(), (x) => { if (x.itemType === "journalArticle") x.setField("publicationTitle", pick(["Wv Letters", "wv letters", ""])); }),
        "PMID in Extra": () => save(paper(), (x) => x.setField("extra", rnd(2) ? "PMID: 1234" + rnd(99) : "")),
        "the authors": () => save(paper(), (x) => x.setCreators([{ firstName: "Wv", lastName: pick(["Bakelo", "Minura"]), creatorType: "author" }])),
        "a tag of the paper": () => save(paper(), (x) => { const t = pick(TAGS); if (x.hasTag(t)) x.removeTag(t); else x.addTag(t); }),
        "a tag of a PDF": () => save(pdf(), (x) => { const t = pick(TAGS); if (x.hasTag(t)) x.removeTag(t); else x.addTag(t); }),
        "a note": async () => { const n = new Zotero.Item("note"); n.libraryID = user; n.parentID = paper().id; n.setNote("<p>invented " + (rnd(2) ? "https://example.org/x" : "") + "</p>"); await n.saveTx(); },
        "a note's text": async () => { const p = live(papers).find((x) => x.getNotes().length); if (p) await save(Zotero.Items.get(p.getNotes()[0]), (n) => n.setNote("<p>" + (rnd(2) ? "https://example.org/y" : "plain") + "</p>")); },
        "a web link": () => Z.Attachments.linkFromURL({ url: "https://example.org/wv" + rnd(1e6), parentItemID: paper().id, title: "Wv op link" }),
        "an annotation": () => Z.Annotations.saveFromJSON(pdf(), annJSON(pick([RED, YELLOW]), pick(["", "invented", "https://example.org/z"]))),
        "an annotation's colour": async () => { const a = anns(); if (a.length) await save(pick(a), (x) => { x.annotationColor = pick([RED, YELLOW]); }); },
        "an annotation's comment": async () => { const a = anns(); if (a.length) await save(pick(a), (x) => { x.annotationComment = rnd(2) ? "said" : ""; }); },
        "an annotation erased": async () => { const a = anns(); if (a.length) await pick(a).eraseTx(); },
        "a PDF moved to another paper": () => { const to = paper(); return save(pdf(), (x) => { x.parentID = to.id; }); },
        "a PDF in the trash": async () => { if (live(pdfs).length > 3) await Zotero.Items.trashTx([pdf().id]); },
        "a PDF back from the trash": async () => { const t = pdfs.find((x) => x.deleted); if (t) await save(t, (x) => { x.deleted = false; }); },
        "a note erased": async () => { const p = live(papers).find((x) => x.getNotes().length); if (p) await Z.Items.get(p.getNotes()[0]).eraseTx(); },
        "a file erased": async () => {   // never one of the fixture's
            const free = (a) => !pdfs.concat(own).some((f) => f.id === a), p = live(papers).find((x) => x.getAttachments().some(free));
            if (p) await Z.Items.get(p.getAttachments().find(free)).eraseTx();
        },
        "two papers merged": async () => { const a = paper(), b = live(papers).find((x) => x !== a && x.itemType === a.itemType); if (b && live(papers).length > 22) await Z.Items.merge(a, [b]); },
        "a tag renamed": async () => { const id = Z.Tags.getID(TAGS[2]); if (!id || !(await Z.Tags.getTagItems(user, id)).length) return; await Z.Tags.rename(user, TAGS[2], "wv op renamed"); await Z.Tags.rename(user, "wv op renamed", pick(TAGS.slice(1))); },
        "a tag taken off everywhere": async () => { const id = Z.Tags.getID(TAGS[1]); if (id) await Z.Tags.removeFromLibrary(user, [id]); },
        "two papers related": async () => { const a = paper(), b = paper(); if (a !== b) { await save(a, (x) => x.addRelatedItem(b)); await save(b, (x) => x.addRelatedItem(a)); } },
        "a paper in the collection": () => save(paper(), (x) => { if (x.inCollection(coll.id)) x.removeFromCollection(coll.id); else x.addToCollection(coll.id); }),
        "several papers at once": () => Zotero.DB.executeTransaction(async () => { for (const x of live(papers).slice(rnd(5), 9)) { x.setField("abstractNote", rnd(2) ? "invented" : ""); await x.save(); } }),
        "a paper in the trash": async () => { if (live(papers).length > 20) await Zotero.Items.trashTx([paper().id]); },
        "a note or a file of its own": async () => { const l = own.filter((x) => Zotero.Items.exists(x.id)), x = pick(l); if (x.isNote()) await save(x, (n) => n.setNote("<p>" + (rnd(2) ? "https://example.org/o" : "plain") + "</p>")); else await save(x, (f) => { const t = pick(TAGS); if (f.hasTag(t)) f.removeTag(t); else f.addTag(t); }); },
        "a file of its own put under a paper, and out": async () => { const f = own.find((x) => x.isAttachment() && Zotero.Items.exists(x.id)), p = paper(); if (f) await save(f, (x) => { x.parentID = x.parentID ? false : p.id; }); },
        "an annotation from the file": () => Z.Annotations.saveFromJSON(pdf(), Object.assign(annJSON(pick([RED, YELLOW]), ""), { isExternal: true })),
        "a PMCID": () => save(paper(), (x) => x.setField("extra", rnd(2) ? "PMCID: PMC12" + rnd(99) : "")),
        "a paper added": async () => { papers.push(await newPaper()); },
    };
    /** The filters a row's own paper decides (filter-facets.ts, `own`). */
    const OWN = ["annotationColor", "annotationType", "annotationHasComment", "annotationSource", "annotationTag", "itemType", "attachmentFileType", "hasLink", "hasTag", "itemNote", "standaloneNote", "standaloneAttachment", "hasAbstract", "hasDOI", "hasPMID", "hasPMCID", "hasURL", "hasAttachment", "itemFiles", "hasAnnotations", "hasEmbeddedAnnotations", "publication"];
    /** Every filter of the table with a value of each shape; those that look beyond the paper too. */
    const VALUES = {
        annotationColor: [RED, YELLOW], annotationType: ["highlight", "underline"], annotationTag: TAGS, annotationAuthor: AUTHORS, itemType: ["book", "journalArticle"],
        attachmentFileType: ["PDF", "Web Link"], publication: ["Wv Letters", "wv letters"], itemFiles: ["PDF"], addedBy: ["Wv Nobody"], readStatus: ["Read"],
    };
    async function newPaper() {
        const p = await wvT.createItem(pick(["book", "journalArticle"]), { title: "Wv op " + rnd(1e6) });
        made.push(p);
        if (rnd(2)) p.setField("abstractNote", "invented");
        if (rnd(2)) p.addTag(pick(TAGS));
        p.setCreators([{ firstName: "Wv", lastName: pick(["Bakelo", "Minura"]), creatorType: "author" }]);
        await p.saveTx();
        return p;
    }
    const forgetNew = () => { const r = wv._wvRecentlyAddedItemIDs; if (r) r.clear(); };
    const state = (...groups) => ({ groups: groups.map((g) => Object.assign(wv._emptyFilterGroup(), g)), activeGroupIndex: 0 });
    const setFilter = (s) => inWin(() => { wv._filterState = s; });

    before(async function () {
        for (const l of [papers, pdfs, made, own]) l.length = 0;   // a second run in the same Zotero
        wv = wvT.plugin(); win = Zotero.getMainWindow(); ZP = win.ZoteroPane; user = Zotero.Libraries.userLibraryID;
        for (const m of ["_wvPinnedApply", "_applyItemsListFilterInner", "_emptyFilterGroup", "_rowIsPrimary"]) wvT.method(m);
        coll = new Zotero.Collection({ name: "Wv op", libraryID: user });
        await coll.saveTx();
        for (let i = 0; i < 30; i++) papers.push(await newPaper());
        for (let i = 0; i < 8; i++) {
            const a = await wvT.createTestPDFItem("wv-op-" + i, { parentItemID: papers[i * 3].id });
            pdfs.push(a);
            for (let k = 0; k < i % 4; k++) await Z.Annotations.saveFromJSON(a, annJSON(pick([RED, YELLOW]), pick(["", "invented"])));
        }
        await Z.Annotations.saveFromJSON(pdfs[7], Object.assign(annJSON(RED, ""), { isExternal: true }));
        const alone = new Zotero.Item("note"); alone.libraryID = user; alone.setNote("<p>invented, alone</p>"); await alone.saveTx();
        own.push(alone, await wvT.createTestPDFItem("wv-op-alone"));
        made.push(...own);
        // These stay as they are, whatever the edits: a paper with a file and a note of its own, and a file of its own. Without
        // them Item Note and Standalone Attachment had nothing to hide: they varied by rows that should not have been there.
        const still = await wvT.createItem("book", { title: "Wv op still" }), note = new Zotero.Item("note");
        await wvT.createTestPDFItem("wv-op-still", { parentItemID: still.id });
        note.libraryID = user; note.parentID = still.id; note.setNote("<p>invented, it stays</p>"); await note.saveTx();
        made.push(still, await wvT.createTestPDFItem("wv-op-still-alone"));
        await ZP.collectionsView.selectLibrary(user);
        await ZP.itemsView.waitForLoad();
        rp = ZP.itemsView.rowProvider;
        await wvT.sleep(1000);   // fixed-wait: the last redraws of what was made
    });
    after(async function () {
        try { inWin(() => wv._clearAllFilters()); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        for (const p of made) if (Zotero.Items.exists(p.id)) await p.eraseTx();
        if (coll) await coll.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the erased items' last redraws
    });

    /** One edit under one filter: what is wrong, or "". */
    async function compare(name, s, edit) {
        forgetNew();
        setFilter(s);
        wv._wvVerdictCache = null;
        apply();
        await EDITS[edit]();
        forgetNew();
        const kept = wv._wvVerdictCache ? wv._wvVerdictCache.map.size : 0;
        apply();
        const list = shown(), said = answers();
        wv._wvVerdictCache = null;
        apply();
        const list2 = shown(), said2 = answers();
        const bad = Object.keys(said2).filter((k) => k in said && said[k] !== said2[k]);
        return { kept, shown: list2.length, wrong: bad.length || JSON.stringify(list) !== JSON.stringify(list2)
            ? name + ", " + edit + ": " + bad.slice(0, 4).join("; ") + " | rows " + list.length + " / " + list2.length + " | " + list.filter((x) => !list2.includes(x)).concat(list2.filter((x) => !list.includes(x))).slice(0, 5).join(" ") : "" };
    }

    it("each filter of the table, each edit: the same rows in the same order, the same answers", async function () {
        const T = wvT.lib(), dims = Object.keys(wv._emptyFilterGroup()).filter((k) => !/Scope$|Exclude$/.test(k)), wrong = [];
        assert.isOk(T, "fixture");
        let kept = 0, n = 0;
        const varied = new Set();   // some rows shown, some hidden
        const asleep = new Set();   // left aside here (no other plugin's read status, no feed): the filter is off
        const edits = Object.keys(EDITS);
        for (const id of dims) {
            const list = VALUES[id];
            const forms = list ? [{ [id]: [list[0]] }, { [id + "Exclude"]: [pick(list)] }] : [{ [id]: true }, { [id]: false }];
            for (const g of forms) for (let i = 0; i < 9; i++) {
                if (!inWin(() => wv._isFilterActive(state(g)))) asleep.add(id);
                const r = await compare(JSON.stringify(g), state(g), edits[n++ % edits.length]);
                if (r.wrong) wrong.push(r.wrong);
                if (r.kept) kept++;
                if (r.shown > 0 && r.shown < rp._rows.length) varied.add(id);
            }
        }
        assert.deepEqual(wrong, []);
        for (const id of asleep) assert.include(["readStatus", "feedNotInLibrary", "inOtherLibrary", "retracted", "hasOutline"], id, "a filter that did not act was not compared");
        assert.deepEqual(OWN.filter((id) => !varied.has(id)), [], "fixture: a filter that shows all or nothing compares nothing");
        assert.isAbove(kept, n / 3, "fixture: answers were kept in many of the " + n + " cases: " + kept);
    });

    it("two or three filters together, two groups, a collection: the same", async function () {
        const wrong = [], ids = ["annotationColor", "annotationTag", "itemType", "attachmentFileType", "publication", "hasAbstract", "hasDOI", "hasTag", "hasLink", "itemNote", "hasAttachment", "hasAnnotations", "annotationHasComment", "hasRelated", "hasURL"];
        const one = () => { const g = {}; for (let i = 0; i < 1 + rnd(3); i++) { const id = pick(ids), l = VALUES[id]; if (l) g[id + (rnd(3) ? "" : "Exclude")] = [pick(l)]; else g[id] = rnd(3) > 0; } return g; };
        const edits = Object.keys(EDITS);
        for (let i = 0; i < 220; i++) {
            const s = rnd(3) ? state(one()) : state(one(), one());
            if (!rnd(8)) s.collections = [coll.id];
            const r = await compare(JSON.stringify([s.groups.map((g) => Object.fromEntries(Object.entries(g).filter(([k, v]) => !/Scope$/.test(k) && v != null && !(Array.isArray(v) && !v.length)))), s.collections]), s, edits[i % edits.length]);
            if (r.wrong) wrong.push(r.wrong);
        }
        assert.deepEqual(wrong, []);
    });

    // Said row by row, not only compared (the maintainer's cases, 2026-12-31). A child's own row is said only where a
    // filter from scratch opens its paper too: whether it does is not this file's matter.
    it("a child changes: its paper is judged again, from an annotation too; a paper or a file that moves, in the trash, to another collection, merged", async function () {
        const wrong = [], book = async (title) => { const p = await wvT.createItem("book", { title }); made.push(p); return p; };
        const a = await book("Wv op child A"), b = await book("Wv op child B"), file = await wvT.createTestPDFItem("wv-op-child", { parentItemID: a.id });
        /** The edit, then: are these rows shown (or not)? Were the other papers' answers kept (`own`; null: either, as
         *  Zotero 11 says "restore" for an item back from the trash, Zotero 10 only "modify")? The list, against one from scratch. */
        const step = async (name, own, edit, rows) => {
            forgetNew();
            apply();
            const before = wv._wvVerdictCache, were = wrong.length;
            assert.isOk(before, "fixture");
            const r = await edit();
            forgetNew();
            // Kept: the same store. A slow edit leaves the filter's own pass (350 ms after the notice) time to make a new one.
            const kept = own ? !!wv._wvVerdictCache : wv._wvVerdictCache === before;
            if (own !== null && kept !== own) wrong.push(name + ": answers " + (own ? "not kept" : "kept"));
            apply();
            const list = shown();
            for (const [row, want] of rows(r)) if (list.includes(row) !== want) wrong.push(name + ": " + row + (want ? " is not shown" : " is still shown"));
            wv._wvVerdictCache = null;
            apply();
            const list2 = shown();
            if (JSON.stringify(list) !== JSON.stringify(list2)) wrong.push(name + ": another list from scratch: shown " + list.join(" ") + " | from scratch " + list2.join(" "));
            else if (wrong.length > were) wrong.push(name + ": the list was right: " + list.length + " rows, the same from scratch: " + list.join(" "));
            return r;
        };
        const filter = (g, more) => { setFilter(Object.assign(state(g), more)); wv._wvVerdictCache = null; };
        const A = "0:" + a.id, B = "0:" + b.id, F = "1:" + file.id;

        filter({ annotationColor: [RED] });
        const an = await step("a red annotation made", true, () => Z.Annotations.saveFromJSON(file, annJSON(RED, "")), (x) => [[A, true], [F, true], ["2:" + x.id, true], [B, false]]);
        await step("it turns yellow", true, () => save(an, (x) => { x.annotationColor = YELLOW; }), () => [[A, false], [F, false]]);
        await step("red again", true, () => save(an, (x) => { x.annotationColor = RED; }), () => [[A, true]]);
        await step("its file moves to the other paper", true, () => save(file, (x) => { x.parentID = b.id; }), () => [[A, false], [B, true], [F, true], ["2:" + an.id, true]]);
        await step("its file in the trash", false, () => Z.Items.trashTx([file.id]), () => [[B, false]]);
        await step("and back", null, () => save(file, (x) => { x.deleted = false; }), () => [[B, true]]);
        await step("the two papers merged", false, () => Z.Items.merge(a, [b]), () => [[A, true], [F, true], ["2:" + an.id, true], [B, false]]);
        await step("the annotation erased", false, () => an.eraseTx(), () => [[A, false]]);

        filter({ itemNote: true });
        const note = await step("a note made", true, async () => { const n = new Zotero.Item("note"); n.libraryID = user; n.parentID = a.id; n.setNote("<p>invented</p>"); await n.saveTx(); return n; }, () => [[A, true]]);
        await step("the note erased", false, () => note.eraseTx(), () => [[A, false]]);

        filter({ hasAttachment: true });
        await step("its only file erased", false, () => file.eraseTx(), () => [[A, false]]);
        const file2 = await step("a file added", true, () => wvT.createTestPDFItem("wv-op-child-2", { parentItemID: a.id }), () => [[A, true]]);
        filter({ hasAttachment: false });
        await step("the file erased, the filter the other way", false, () => file2.eraseTx(), () => [[A, true]]);

        filter({ itemType: ["book"] });
        await step("the paper in the trash", false, () => Z.Items.trashTx([a.id]), () => [[A, false]]);
        await step("the paper back", null, () => save(a, (x) => { x.deleted = false; }), () => [[A, true]]);
        filter({ itemType: ["book"] }, { collections: [coll.id] });
        await step("into the collection of the filter", false, () => save(a, (x) => x.addToCollection(coll.id)), () => [[A, true]]);
        await step("out of it", false, () => save(a, (x) => x.removeFromCollection(coll.id)), () => [[A, false]]);
        assert.deepEqual(wrong, []);
    });

    it("the comparison finds an answer that is no longer true", async function () {
        const s = state({ itemType: ["book"] }), x = live(papers).find((p) => p.itemType === "book");
        setFilter(s);
        wv._wvVerdictCache = null;
        apply();
        for (const m of ["map", "match"]) wv._wvVerdictCache[m].set(x.id, false);
        apply();
        const list = shown();
        wv._wvVerdictCache = null;
        apply();
        assert.notDeepEqual(list, shown());
    });

    // An apply that races the notice answers from what was there before the edit: the ladder's first pass drops it again.
    it("an old answer given right after the notice does not stay", async function () {
        forgetNew();
        setFilter(state({ itemType: ["book"] }));
        wv._wvVerdictCache = null;
        apply();
        await wvT.sleep(3600);   // fixed-wait: the passes after the last edits are over
        const x = live(papers).find((p) => p.itemType === "book"), y = live(papers).find((p) => p !== x && p.itemType === "book");
        await save(x, (p) => p.setField("title", "Wv op raced"));
        const v = wv._wvVerdictCache;
        assert.isOk(v && v.map.has(y.id), "fixture: the others' answers are kept");
        for (const m of ["map", "match", "desc"]) v[m].set(x.id, false);
        await wvT.sleep(3600);   // fixed-wait: every pass of the ladder
        assert.include(shown(), "0:" + x.id, "a book, still shown");
        assert.isTrue(wv._wvVerdictCache.map.get(x.id));
    });

    it("nor when the filter is cleared before the first pass, and set again", async function () {
        forgetNew();
        setFilter(state({ itemType: ["book"] }));
        wv._wvVerdictCache = null;
        apply();
        await wvT.sleep(3600);   // fixed-wait: the passes after the last edits are over
        const x = live(papers).find((p) => p.itemType === "book");
        await save(x, (p) => p.setField("title", "Wv op raced and cleared"));
        const v = wv._wvVerdictCache;
        assert.isOk(v, "fixture: the others' answers are kept");
        for (const m of ["map", "match", "desc"]) v[m].set(x.id, false);
        setFilter(state());   // off, the store left as it is
        await wvT.sleep(3600);   // fixed-wait: every pass of the ladder
        setFilter(state({ itemType: ["book"] }));
        apply();
        assert.include(shown(), "0:" + x.id, "a book, shown");
    });

    // Its papers may have been judged without their data: which answers hold cannot be told.
    it("a notice that names a paper of a library still loading: every row is judged again", async function () {
        const library = /** @type {any} */ (Zotero.Libraries.get(user)), x = live(papers).find((p) => p.itemType === "book"), y = live(papers).find((p) => p.itemType !== "book");
        const judge = () => { forgetNew(); setFilter(state({ itemType: ["book"] })); wv._wvVerdictCache = null; apply(); assert.isTrue(wv._wvVerdictCache.map.has(y.id), "fixture: judged"); };
        judge();
        await Zotero.Notifier.trigger("modify", "item", [x.id]);
        assert.isOk(wv._wvVerdictCache && wv._wvVerdictCache.map.has(y.id), "loaded: the others' answers are kept");
        await wvT.sleep(3600);   // fixed-wait: every pass of the ladder
        judge();
        wv._wvVerdictCache.map.set(y.id, true);   // as if judged too early
        library.getDataLoaded = () => false;
        try { await Zotero.Notifier.trigger("modify", "item", [x.id]); }
        finally { delete library.getDataLoaded; }
        assert.isNull(wv._wvVerdictCache, "still loading: none is kept");
        await wvT.sleep(3600);   // fixed-wait: every pass of the ladder
        assert.include(shown(), "0:" + x.id);
        assert.notInclude(shown(), "0:" + y.id, "not a book");
    });

    it("a filter with a quick search, an edit, the search cleared: the answers are the new state's", async function () {
        const iv = ZP.itemsView, box = wvT.lib().wvViewEl(win.document, "zotero-tb-search"), mode = Zotero.Prefs.get("search.quicksearch-mode");
        const search = async (text) => { box.value = text; await iv.setFilter("search", text); await wvT.sleep(900); };   // fixed-wait: the search's own re-applies
        const [x, y] = live(papers).filter((p) => p.itemType === "book");
        Zotero.Prefs.set("search.quicksearch-mode", "fields");
        try {
            await save(x, (p) => p.setField("title", "Wvquick one"));
            await save(y, (p) => p.setField("title", "Wvquick two"));
            await wvT.sleep(3600);   // fixed-wait: every pass of the ladder
            forgetNew();
            setFilter(state({ itemType: ["book"] }));
            for (const [name, edit, there] of /** @type {[string, (p: any) => void, boolean][]} */ ([
                ["it no longer has the word", (p) => p.setField("title", "Wv op plain"), true], ["it is no longer a book", (p) => p.setType(Zotero.ItemTypes.getID("report")), false]])) {
                await search("Wvquick");
                apply();
                assert.include(shown(), "0:" + y.id, name + ": fixture, found");
                assert.isBelow(shown().length, live(papers).filter((p) => p.itemType === "book").length, name + ": fixture, the search narrows the list");
                assert.isNotOk(wv._wvVerdictCache.own, name + ": during a search all are judged again");
                await save(x, edit);
                await search("");
                forgetNew();
                apply();
                assert.isTrue(wv._wvVerdictCache.own, name + ": the search is over");
                const list = shown(), said = answers();
                wv._wvVerdictCache = null;
                apply();
                assert.deepEqual(list, shown(), name + ": the list");
                assert.deepEqual(said, answers(), name + ": the answers");
                assert.equal(list.includes("0:" + x.id), there, name);
                assert.include(list, "0:" + y.id, name + ": the other book");
            }
        } finally {
            await search("");
            Zotero.Prefs.set("search.quicksearch-mode", mode);
        }
    });

    it("with no filter on, the changed items do not pile up", async function () {
        inWin(() => wv._clearAllFilters());
        await wvT.sleep(3600);   // fixed-wait: the passes after the last edits are over
        for (const x of live(papers).slice(0, 3)) await save(x, (p) => p.setField("abstractNote", "invented again"));
        assert.isAbove((wv._wvChangedSince.get(win) || new Set()).size, 0, "fixture: they are noted");
        await wvT.sleep(1000);   // fixed-wait: the first pass (350 ms)
        assert.isFalse(wv._wvChangedSince.has(win));
    });

    it("one edited title, by the filter's own way: few rows judged, not the list; a paper that leaves the filter leaves the list", async function () {
        forgetNew();
        setFilter(state({ itemType: ["book"] }));
        wv._wvVerdictCache = null;
        apply();
        await wvT.sleep(3600);   // fixed-wait: the passes after the last edits are over
        const rows = rp._rows.length, own = Object.prototype.hasOwnProperty.call(wv, "_rowIsPrimary"), f = wv._rowIsPrimary;
        // Inside the pass only: the rows on screen ask too, for their colours, ~20 whatever the list's length.
        const judged = new Set(), PHASES = ["_wvFilterApplyCascade", "_wvFilterApplyKeep"], phases = PHASES.map((k) => [k, Object.prototype.hasOwnProperty.call(wv, k), wv[k]]);
        let calls = 0, inPass = 0, passes = 0;
        for (const [k, , g] of phases) wv[k] = function (...a) { inPass++; passes++; try { return g.apply(this, a); } finally { inPass--; } };
        wv._rowIsPrimary = function (it, ...a) { if (inPass) { calls++; if (it) judged.add(it.id); } return f.call(this, it, ...a); };
        try {
            const x = live(papers).find((p) => p.itemType === "book" && !p.getAttachments().length && !p.getNotes().length);
            await save(x, (p) => p.setField("title", "Wv op edited"));
            await wvT.sleep(3600);   // fixed-wait: every pass of the ladder
            assert.include(shown(), "0:" + x.id, "it stays");
            assert.isAbove(passes, 0, "fixture: the filter passed again");
            assert.isTrue(judged.has(x.id), "the paper edited is judged again");
            assert.isBelow(judged.size, 5, "and the others are not: " + judged.size + " of " + rows + " rows, " + calls + " calls");
            await save(x, (p) => p.setType(Zotero.ItemTypes.getID("report")));
            await wvT.waitFor(() => !shown().includes("0:" + x.id), 3000);
            assert.notInclude(shown(), "0:" + x.id, "no longer a book: gone");
        } finally {
            if (own) wv._rowIsPrimary = f; else delete wv._rowIsPrimary;
            for (const [k, had, g] of phases) if (had) wv[k] = g; else delete wv[k];
        }
    });
});
