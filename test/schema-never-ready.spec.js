/* global describe, it, before, after, assert, Zotero, wvT */

// Zotero's start-up update (`Zotero.Schema.schemaUpdatePromise`: its bundled translators and styles, then its
// server) can fail, or never end. The indexes of references and of backlinks waited for it alone: never ended, no
// index, and every reader of it waited too; refused, no reference index and an EMPTY backlinks index until the next
// start (G42, seen 2026-12-26 in a new profile whose styles could not be put in). Both are read from the database,
// which is ready long before.

describe("Weavero — the indexes are built when Zotero's start-up update fails or never ends", function () {
    this.timeout(120000);
    const S = /** @type {any} */ (Zotero).Schema;
    let wv, was, bl, rix, paper, note;

    /** `fn` with the update as `put` gives it; whoever waited on it meanwhile is let go at the end. */
    const withUpdate = async (put, fn) => {
        let free;
        const p = put(new Promise((resolve) => { free = resolve; }));
        p.catch(() => {});
        S.schemaUpdatePromise = p;
        wv._wvRefsIx = null;
        wv._wvBlIndex = null;
        try { return await fn(); }
        finally { S.schemaUpdatePromise = was; free(true); }
    };
    /** Both indexes, asked for as their readers do; "waiting" after 45 s (the wait's own limit is 20 s). */
    const both = () => {
        const late = wvT.sleep(45000).then(() => "waiting");   // fixed-wait: a bound, either index ends it first
        return Promise.all([Promise.race([wv._wvRefsIndexEnsure(), late]), Promise.race([wv._wvBlEnsure().then(() => "built"), late])]);
    };
    const check = ([refs, links]) => {
        assert.notStrictEqual(refs, "waiting", "the reference index is still waiting after 45 s");
        assert.isOk(refs, "a reference index");
        assert.isTrue(refs.items.has(paper.id), "the paper is in it");
        assert.strictEqual(links, "built", "the backlinks index");
        assert.deepEqual(wv._wvBlDirect(paper).map((s) => s.srcID), [note.id], "the note that links the paper");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvRefsIndexEnsure", "_wvBlEnsure", "_wvBlDirect"]) wvT.method(m);
        was = S.schemaUpdatePromise;
        paper = await wvT.createItem("journalArticle", { title: "WVSNR a paper of Mette-Jane Thoranel" });
        note = new Zotero.Item("note");
        note.libraryID = paper.libraryID;
        note.setNote('<p>See <a href="zotero://select/library/items/' + paper.key + '">the paper</a>.</p>');
        await note.saveTx();
        rix = await wv._wvRefsIndexEnsure();
        await wv._wvBlEnsure();
        bl = wv._wvBlIndex;
        assert.isOk(rix, "the index with an update that ended well");
        assert.deepEqual(wv._wvBlDirect(paper).map((s) => s.srcID), [note.id]);
    });

    after(async function () {
        if (was) S.schemaUpdatePromise = was;
        // The indexes of before, kept fresh by nobody meanwhile: built again at the next touch.
        if (wv && bl) { wv._wvRefsIx = null; wv._wvBlIndex = null; await wv._wvRefsIndexEnsure(); await wv._wvBlEnsure(); }
        await wvT.erase(note, paper);
    });

    it("the update refused", async function () {
        check(await withUpdate((p) => Promise.race([p, Promise.reject(new Error("wvT: the styles could not be put in"))]), both));
    });

    it("the update never ends: built after a while all the same", async function () {
        const t0 = Date.now();
        const got = await withUpdate((p) => p, both);
        check(got);
        assert.isAtLeast(Date.now() - t0, 15000, "it was given its time first");
    });
});
