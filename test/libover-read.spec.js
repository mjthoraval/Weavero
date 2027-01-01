/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT */

// The libraries read for the Library Overview (src/modules/libover-read.ts): what is read of a small invented library, that nothing is written and
// nothing sent, that a change is told once and in its time, and that nothing is observed any more once dropped. The counting itself:
// test/unit/libover-*.unit.ts.
/** Zotero's own objects as the tests wrap them: a method put in and given back. @type {{ DB: any, H: any, N: any, P: any }} */
const { DB, H, N, P } = { DB: Zotero.DB, H: Zotero.HTTP, N: Zotero.Notifier, P: Zotero.Prefs };

describe("Weavero — the Library Overview reads the libraries", function () {
    this.timeout(90000);
    let lib, R, PACE, was, win, coll, inner;
    const made = [], told = [];
    const user = () => Zotero.Libraries.userLibraryID;
    const read = (me = { stop: false }, tick) => R.index([user()], win, me, tick);
    const until = (f, what, ms = 15000) => wvT.waitFor(() => (f() ? true : null), ms, 20).then((r) => assert.isOk(r, what));
    async function paper(title, o = {}) {
        const it = new Zotero.Item(o.type || "journalArticle");
        it.libraryID = user();
        it.setField("title", title);
        for (const [k, v] of Object.entries(o.fields || {})) it.setField(k, v);
        it.setCreators(o.by || []);
        for (const t of o.tags || []) it.addTag(t);
        if (o.colls) it.setCollections(o.colls);
        await it.saveTx();
        made.push(it);
        return it;
    }
    const author = (lastName, firstName, creatorType = "author") => /** @type {any} */ ({ creatorType, lastName, firstName });
    /** The paper of the item `it`, -1 for none. */
    const at = (ix, it) => ix.ids.findIndex((l) => l.includes(it.id));
    const who = (ix, p) => Array.from(ix.who.v.slice(ix.who.at[p], ix.who.at[p + 1]), (i) => ix.people[i].name);
    let A, B, C, D;

    before(async function () {
        lib = wvT.lib();
        R = lib.wvLoReader;
        PACE = lib.WV_LO_PACE;
        if (!R || !PACE) wvT.absent("lib.wvLoReader");
        win = Zotero.getMainWindow();
        was = { ...PACE };
        coll = new Zotero.Collection({ name: "Wv Read Drops", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
        inner = new Zotero.Collection({ name: "Wv Read Rims", libraryID: user(), parentID: coll.id });
        await inner.saveTx({ skipSelect: true });
        A = await paper("Wv slow gels", { by: [author("Okuwa", "Rin"), author("Vexholm", "Ada"), author("Halden", "Bo", "editor")], fields: { date: "2011-03", publicationTitle: "Wv Foam Physics", DOI: "10.5555/wv-lo-a" }, tags: ["wv lo gel"], colls: [inner.id] });
        B = await paper("Wv chapter", { type: "bookSection", by: [author("Okuwa", "Rin")], fields: { bookTitle: "Wv Handbook", extra: "PMID: 7\nDOI: 10.5555/wv-lo-b" } });
        C = await paper("Wv in the trash");
        C.deleted = true;
        await C.saveTx();
        D = await paper("Wv edited", { type: "book", by: [author("Halden", "Bo", "editor"), author("Okuwa", "Rin", "editor")], fields: { date: "2204" } });
        const note = new Zotero.Item("note");
        note.libraryID = user();
        note.setNote("<p>Wv a note alone</p>");
        await note.saveTx();
        made.push(note);
    });
    beforeEach(() => { R.drop(); told.length = 0; Object.assign(PACE, { quiet: 100, least: 0, times: 0 }); });
    afterEach(() => R.drop());
    after(async function () {
        if (PACE) Object.assign(PACE, was);
        for (const it of made) await it.eraseTx();
        for (const c of [inner, coll]) if (c) await c.eraseTx();
    });

    it("papers alone, with their fields as Zotero's columns have them; no note, nothing of the trash", async function () {
        const steps = [], ix = await read({ stop: false }, (done, all) => steps.push([done, all]));
        const [a, b, d] = [A, B, D].map((it) => at(ix, it));
        assert.isAtLeast(Math.min(a, b, d), 0, "the three papers");
        assert.strictEqual(at(ix, C), -1, "in the trash");
        assert.isFalse(ix.ids.some((l) => l.includes(made[made.length - 1].id)), "a note");
        assert.deepEqual([ix.title[a], ix.creator[a], ix.pub[a], ix.year[a], ix.types[ix.type[a]]], ["Wv slow gels", A.firstCreator.replace(/[\u2068\u2069]/g, ""), "Wv Foam Physics", 2011, "journalArticle"]);
        assert.deepEqual([ix.pub[b], ix.year[d], ix.creator[d]], ["Wv Handbook", 0, D.firstCreator.replace(/[\u2068\u2069]/g, "")]);
        assert.deepEqual([who(ix, a), who(ix, d)], [["Rin Okuwa", "Ada Vexholm"], []], "authors, not editors");
        const now = new Date();
        assert.strictEqual(ix.added[a], now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate(), "the day added, the user's own");
        assert.deepEqual(Array.from(ix.tag.v.slice(ix.tag.at[a], ix.tag.at[a + 1]), (i) => ix.tags[i].name), ["wv lo gel"]);
        const c = ix.colls.findIndex((x) => x.id === inner.id);
        assert.deepEqual([ix.colls[c].key, ix.colls[ix.colls[c].up].id, Array.from(ix.colls[c].own)], [user() + "/" + inner.key, coll.id, [a]]);
        assert.deepEqual(steps[0][0], 0);
        assert.deepEqual(steps[steps.length - 1], [steps[0][1], steps[0][1]], "told how far it is, to the end");
    });

    it("all the item types and their fields are read as Zotero reads them", async function () {
        const t = await paper("Wv thesis", { type: "thesis", by: [author("Okuwa", "Rin")], fields: { university: "Wv University" } }), p = await paper("Wv talk", { type: "conferencePaper", by: [author("Okuwa", "Rin")], fields: { proceedingsTitle: "Wv Proceedings" } });
        const f = new Zotero.Item("film");
        f.libraryID = user();
        f.setField("title", "Wv film");
        f.setCreators([author("Halden", "Bo", "director")]);
        await f.saveTx();
        made.push(f);
        const ix = await read();
        for (const it of [t, p, f]) assert.deepEqual([ix.pub[at(ix, it)], ix.creator[at(ix, it)]], [it.getField("publicationTitle", false, true), it.firstCreator], it.getField("title"));
    });

    it("reads only, and sends nothing", async function () {
        const q = DB.queryAsync, r = H.request, asked = [], sent = [];
        DB.queryAsync = function (sql) { asked.push(String(sql)); return q.apply(this, arguments); };
        H.request = function (_method, url) { sent.push(String(url)); return r.apply(this, arguments); };
        try { await read(); }
        finally { DB.queryAsync = q; H.request = r; }
        const mine = asked.filter((s) => s.includes("wv-libover"));
        assert.isAtLeast(mine.length, 8, "the queries");
        assert.deepEqual(mine.filter((s) => !/^SELECT /.test(s)), []);
        assert.deepEqual(sent.filter((u) => /wv-lo/.test(u)), []);
        assert.deepEqual(asked.filter((s) => /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(s) && !/setting|sync/i.test(s)), [], "nothing written meanwhile");
    });

    it("a paper added, tagged, moved and binned is told once, when it is quiet; then the new index has it", async function () {
        const old = await read();
        PACE.quiet = 600;
        R.watch(() => told.push(1));
        const E = await paper("Wv added later", { by: [author("Okuwa", "Rin")] });
        E.addTag("wv lo later");
        await E.saveTx();
        E.addToCollection(coll.id);
        await E.saveTx();
        A.deleted = true;
        await A.saveTx();
        assert.deepEqual(told, [], "not while it moves");
        await until(() => told.length, "told");
        await wvT.sleep(900);   // fixed-wait: a second telling would come within the quiet time.
        assert.strictEqual(told.length, 1);
        assert.strictEqual(R.now([user()]), old, "the old one until somebody asks");
        const ix = await read();
        assert.notStrictEqual(ix, old);
        assert.isAtLeast(at(ix, E), 0);
        assert.strictEqual(at(ix, A), -1);
        assert.strictEqual(await read(), ix, "nothing moved since: the same");
        A.deleted = false;
        await A.saveTx();
    });

    /** Annotation number `n` in the file `att`. */
    async function markIn(att, n) {
        const a = new Zotero.Item("annotation");
        a.libraryID = user();
        a.parentItemID = att.id;
        a.annotationType = "highlight";
        a.annotationText = "wv " + n;
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = "1";
        a.annotationSortIndex = "00000|00010" + n + "|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[10, 10 + n, 90, 20 + n]] });
        await a.saveTx();
    }
    it("annotations: only one that makes a paper annotated is told", async function () {
        const att = await wvT.createTestPDFItem("wv-lo-read", { parentItemID: B.id }), mark = (n) => markIn(att, n);
        try {
            await wvT.sleep(400);   // fixed-wait: the file's own change is over.
            const old = await read();
            R.watch(() => told.push(1));
            assert.strictEqual(old.flag[at(old, B)] & 128, 0);
            await mark(1);
            await until(() => told.length, "the first is told");
            const ix = await read();
            assert.strictEqual(ix.flag[at(ix, B)] & 128, 128);
            told.length = 0;
            await mark(2);
            await wvT.sleep(600);   // fixed-wait: longer than the quiet time of a telling.
            assert.deepEqual(told, [], "a second one is nothing to the page");
        }
        finally { await att.eraseTx(); }
    });

    it("a paper's first annotation, made while its library is read for the first time, the paper read already: told, and in the next index", async function () {
        const att = await wvT.createTestPDFItem("wv-lo-read-first", { parentItemID: B.id }), wv = wvT.plugin();
        wvT.method("_wvSlIdle");
        let go = () => {}, held = 0;
        const gate = new Promise((r) => { go = () => r(undefined); });
        try {
            await wvT.sleep(400);   // fixed-wait: the file's own change is over.
            R.watch(() => told.push(1));
            // The reading waits after each page of papers read.
            wv._wvSlIdle = () => { held++; return gate; };
            const first = read();
            await until(() => held, "fixture: a page of papers is read");
            await markIn(att, 1);
            delete wv._wvSlIdle;
            go();
            const old = await first;
            assert.strictEqual(old.flag[at(old, B)] & 128, 0, "fixture: read before");
            await until(() => told.length, "told");
            const ix = await read();
            assert.strictEqual(ix.flag[at(ix, B)] & 128, 128);
        }
        finally { delete wv._wvSlIdle; go(); await att.eraseTx(); }
    });

    it("not read again a moment after a reading: the one there is, and told when its time comes", async function () {
        const ix = await read();
        PACE.least = 4000;
        R.watch(() => told.push(1));
        A.setField("title", "Wv slow gels again");
        await A.saveTx();
        assert.strictEqual(await read(), ix);
        await wvT.sleep(500);   // fixed-wait: past the quiet time, before the least time between two readings.
        assert.deepEqual(told, []);
        await until(() => told.length, "told in its time");
        PACE.least = 0;
        const next = await read();
        assert.strictEqual(next.title[at(next, A)], "Wv slow gels again");
        A.setField("title", "Wv slow gels");
        await A.saveTx();
    });

    it("Zotero's automatic tags, as its tag selector shows them", async function () {
        const pref = "tagSelector.showAutomatic", had = Zotero.Prefs.get(pref);
        B.addTag("wv lo automatic", 1);
        await B.saveTx();
        try {
            for (const on of [true, false]) {
                Zotero.Prefs.set(pref, on);
                const ix = await read(), t = ix.tags.find((x) => x.name === "wv lo automatic");
                assert.deepEqual([!!t, ix.autos], [on, on]);
                if (t) assert.strictEqual(t.own, 0, "nobody's own");
            }
        }
        finally { Zotero.Prefs.set(pref, had); }
    });

    it("two who ask at once share one reading; one who stops gets nothing, the other all", async function () {
        const q = DB.queryAsync, me = { stop: false };
        let n = 0;
        DB.queryAsync = function (sql) { if (String(sql).includes("FROM items WHERE") && String(sql).includes("wv-libover")) n++; return q.apply(this, arguments); };
        let got;
        try { const both = [read(me), read()]; me.stop = true; got = await Promise.all(both); }
        finally { DB.queryAsync = q; }
        assert.strictEqual(got[0], null);
        assert.isOk(got[1]);
        assert.strictEqual(n, 1);
        const alone = { stop: false }, p = R.index([user(), user()], win, alone);
        assert.strictEqual(await p, got[1], "the same libraries, said twice");
    });

    it("dropped: nothing in memory, nothing observed, a reading under way gives nothing", async function () {
        const on = [N.registerObserver, N.unregisterObserver, P.registerObserver, P.unregisterObserver], ids = new Set();
        N.registerObserver = function () { const id = on[0].apply(this, arguments); if (arguments[2] === "weavero-libover") ids.add(id); return id; };
        N.unregisterObserver = function (id) { ids.delete(id); return on[1].apply(this, arguments); };
        P.registerObserver = function (name) { const s = on[2].apply(this, arguments); if (name === "tagSelector.showAutomatic") ids.add(s); return s; };
        P.unregisterObserver = function (s) { ids.delete(s); return on[3].apply(this, arguments); };
        try {
            R.watch(() => told.push(1));
            const p = read();
            assert.strictEqual(ids.size, 2, "one observer of the libraries, one of the setting");
            R.drop();
            assert.strictEqual(await p, null);
            assert.deepEqual([ids.size, R.now([user()])], [0, null]);
        }
        finally { [N.registerObserver, N.unregisterObserver, P.registerObserver, P.unregisterObserver] = on; }
        B.setField("title", "Wv chapter");
        await B.saveTx();
        await wvT.sleep(400);   // fixed-wait: four times the quiet time.
        assert.deepEqual(told, []);
    });
});
