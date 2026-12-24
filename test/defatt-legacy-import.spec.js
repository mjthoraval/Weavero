/* global describe, it, before, beforeEach, after, assert, Zotero */

// Survey 2026-10-06: `_wvApplyLegacyChoice("import")` meant to keep the
// run-once offer when an import FOUND picks but WROTE none (read-only
// library, DB error) -- but `res.found` was never copied from the import
// result, so the guard could never fire and the offer was spent anyway.

describe("Weavero — default attachment: a failed legacy import keeps the offer", () => {
    let wv;
    const KEYS = ["weavero.defaultChildMigrated", "weavero.defaultChildLegacyChoice", "weavero.defaultChildLegacyPending"];
    const saved = {};
    let ownImport, origImport;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');
        assert.isFunction(wv._wvApplyLegacyChoice);
        for (const k of KEYS) saved[k] = Zotero.Prefs.get(k);
        ownImport = Object.prototype.hasOwnProperty.call(wv, "_wvImportLegacyMappings");
        origImport = wv._wvImportLegacyMappings;
    });

    after(() => {
        if (!wv) return;
        if (ownImport) wv._wvImportLegacyMappings = origImport; else delete wv._wvImportLegacyMappings;
        for (const k of KEYS) {
            try { if (saved[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, saved[k]); } catch (_) {}
        }
    });

    it("picks found but none written: the run-once guard is NOT spent", async () => {
        wv._wvImportLegacyMappings = async () => ({ found: 3, migrated: 0, superseded: 0, unresolved: 3 });
        Zotero.Prefs.set("weavero.defaultChildMigrated", false);
        const res = await wv._wvApplyLegacyChoice("import");
        assert.equal(res.found, 3, "the result carries what the import found");
        assert.notEqual(Zotero.Prefs.get("weavero.defaultChildMigrated"), true, "the offer comes back next time");
    });

    it("picks found and written: the guard is spent", async () => {
        wv._wvImportLegacyMappings = async () => ({ found: 3, migrated: 3, superseded: 0, unresolved: 0 });
        Zotero.Prefs.set("weavero.defaultChildMigrated", false);
        await wv._wvApplyLegacyChoice("import");
        assert.isTrue(Zotero.Prefs.get("weavero.defaultChildMigrated"));
    });
});

// Default Attachment (PikaPei) 1.1.0, released 2026-10-28, stores a NEW pick as
// an automatic (type 1) tag on the chosen FILE attachment -- "default-attach"
// unless renamed in its settings (pref extensions.zotero.defaultattachment
// .tagName, trimmed), no tag at all when its useTag pref is off -- and still
// reads 1.0.0's pref picks beside it, the tag winning in an editable library
// (its src/modules/default-attachment.ts: useTag, markerTag,
// getTaggedAttachment, getPreferredAttachment). Weavero's import read the pref
// only, so a pick made with 1.1.0 was never offered: detection found 0 and the
// import wrote nothing. The data shape alone, no plugin needed; the compat
// tier (plugin-compat.spec.js) checks the shape against the real 1.1.0.
describe("Weavero — default attachment: Default Attachment 1.1.0's tag picks", () => {
    const MAP = "extensions.zotero.defaultattachment.mappings";
    const TAGNAME = "extensions.zotero.defaultattachment.tagName";
    const USETAG = "extensions.zotero.defaultattachment.useTag";
    const DA_TAG = "default-attach";
    const KEYS = ["weavero.defaultChildMigrated", "weavero.defaultChildLegacyPending",
                  "weavero.defaultChildLegacyChoice", "weavero.enableDefaultChild"];
    const saved = {}, savedDA = {};
    // parent: A (a PDF, Zotero's own pick) and B (the user's pick); p2: C alone.
    let wv, parent, attA, attB, p2, attC;

    // The tag the way 1.1.0 writes it: automatic, on the child, Date Modified untouched.
    const daTag = async (att, name) => { att.addTag(name || DA_TAG, 1); await att.saveTx({ skipDateModifiedUpdate: true }); };
    const unTag = async (att, name) => {
        try {
            if (att && att.hasTag(name || DA_TAG)) { att.removeTag(name || DA_TAG); await att.saveTx({ skipDateModifiedUpdate: true }); }
        } catch (e) { /* already gone */ }
    };
    const unmark = async (att) => { try { await wv._wvClearDefaultChild(att); } catch (e) {} };
    // A library flag as Zotero's accessor reads it (library.js: prototype
    // getters; Libraries.get returns the cached instance that item.js
    // isEditable and DataObject.library read), shadowed for one case.
    const withLibFlags = async (flags, fn) => {
        const lib = /** @type {any} */ (Zotero.Libraries.get(parent.libraryID));
        for (const k of Object.keys(flags)) Object.defineProperty(lib, k, { get: () => flags[k], configurable: true });
        try { return await fn(); }
        finally { for (const k of Object.keys(flags)) delete lib[k]; }
    };
    const pickFor = async (item) => {
        const { picks } = await wv._wvLegacyPicks();
        return picks.find(p => String(p.parentID) === String(item.id));
    };

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent('!wv');
        for (const k of KEYS) saved[k] = Zotero.Prefs.get(k);
        for (const k of [MAP, TAGNAME, USETAG]) {
            try { savedDA[k] = Zotero.Prefs.get(k, true); } catch (e) { savedDA[k] = undefined; }
            try { Zotero.Prefs.clear(k, true); } catch (e) {}
        }
        if (Zotero.Prefs.get("weavero.enableDefaultChild") === false) Zotero.Prefs.clear("weavero.enableDefaultChild");
        const lib = Zotero.Libraries.userLibraryID;
        parent = new Zotero.Item("journalArticle");
        parent.libraryID = lib;
        parent.setField("title", "WV-TEST DA 1.1.0 tag parent");
        await parent.saveTx();
        // A, a PDF, is Zotero's own pick (PDF first in item.js getBestAttachments);
        // B is the one the user chose with the plugin. No file on disk is needed.
        const mkAtt = async (title, contentType) => {
            const a = new Zotero.Item("attachment");
            a.libraryID = lib;
            a.parentID = parent.id;
            a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
            a.attachmentContentType = contentType;
            a.setField("title", title);
            await a.saveTx();
            return a;
        };
        attA = await mkAtt("WV-TEST DA 1.1.0 A", "application/pdf");
        attB = await mkAtt("WV-TEST DA 1.1.0 B", "text/plain");
        // A second item with one child, for a 1.0.0 pref pick beside the tag picks.
        p2 = new Zotero.Item("journalArticle");
        p2.libraryID = lib;
        p2.setField("title", "WV-TEST DA 1.1.0 pref parent");
        await p2.saveTx();
        attC = new Zotero.Item("attachment");
        attC.libraryID = lib;
        attC.parentID = p2.id;
        attC.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
        attC.attachmentContentType = "application/pdf";
        attC.setField("title", "WV-TEST DA 1.1.0 C");
        await attC.saveTx();
    });

    // Every case starts from the same state, whatever the previous one left
    // (tests.md: never rely on the previous test's trailing restore): none of
    // the plugin's prefs, no tag, no Weavero mark, no run-once decision.
    beforeEach(async () => {
        for (const k of [MAP, TAGNAME, USETAG]) {
            try { Zotero.Prefs.clear(k, true); } catch (e) {}
        }
        for (const k of ["weavero.defaultChildMigrated", "weavero.defaultChildLegacyPending", "weavero.defaultChildLegacyChoice"]) {
            Zotero.Prefs.clear(k);
        }
        for (const att of [attA, attB, attC]) {
            await unmark(att);
            await unTag(att);
        }
    });

    after(async () => {
        if (!wv) return;
        for (const k of [MAP, TAGNAME, USETAG]) {
            try { if (savedDA[k] === undefined) Zotero.Prefs.clear(k, true); else Zotero.Prefs.set(k, savedDA[k], true); } catch (e) {}
        }
        for (const k of KEYS) {
            try { if (saved[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, saved[k]); } catch (_) {}
        }
        for (const it of [attC, p2, attB, attA, parent]) {
            try { if (it) await it.eraseTx(); } catch (e) { /* already gone */ }
        }
    });

    it("detection finds a 1.1.0 tag pick (no pref pick at all) and asks", async () => {
        Zotero.Prefs.clear("weavero.defaultChildMigrated");
        Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        await daTag(attB);
        try {
            const r = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.isTrue(r.ran, "detection ran");
            assert.equal(r.found, 1, "the tag pick is found");
            assert.equal(Number(Zotero.Prefs.get("weavero.defaultChildLegacyPending")), 1, "the question is queued");
            assert.isFalse(wv._wvIsDefaultChild(attB), "nothing imported before the user answers");
        }
        finally {
            await unTag(attB);
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });

    it("the import marks the tagged child, getBestAttachment opens it, the plugin's tag stays", async () => {
        // Before tagging: under the compat tier the real plugin runs too, and
        // its own wrapper would already answer B once its tag is there.
        const native = await parent.getBestAttachment();
        assert.equal(native && native.id, attA.id, "Zotero's own pick with no pick made (fixture sanity)");
        await daTag(attB);
        try {
            const r = await wv._wvImportLegacyMappings();
            assert.equal(r.found, 1, "one pick found");
            assert.equal(r.migrated, 1, "one pick imported");
            assert.lengthOf(r.unresolved, 0);
            assert.isTrue(wv._wvIsDefaultChild(attB), "Weavero's mark on the child the plugin chose");
            assert.isFalse(wv._wvIsDefaultChild(attA));
            const best = await parent.getBestAttachment();
            assert.equal(best && best.id, attB.id, "Weavero opens the 1.1.0 pick");
            assert.isTrue(attB.hasTag(DA_TAG), "the plugin's own tag is left where it was");
        }
        finally {
            await unmark(attB);
            await unTag(attB);
        }
    });

    it("a renamed tag (its Settings -> Tag name) is read under its new name only", async () => {
        Zotero.Prefs.set(TAGNAME, "  wv-test-my-pick  ", true);   // the plugin trims it
        await daTag(attB, "wv-test-my-pick");
        await daTag(attA, DA_TAG);   // the old name no longer counts for the plugin
        try {
            const r = await wv._wvImportLegacyMappings();
            assert.equal(r.found, 1, "the renamed tag's pick only");
            assert.isTrue(wv._wvIsDefaultChild(attB), "the child carrying the renamed tag");
            assert.isFalse(wv._wvIsDefaultChild(attA), "not the child carrying the old name");
        }
        finally {
            Zotero.Prefs.clear(TAGNAME, true);
            await unmark(attB);
            await unTag(attB, "wv-test-my-pick");
            await unTag(attA);
        }
    });

    it("with its tags switched off (useTag false) only its pref picks count, as in the plugin", async () => {
        Zotero.Prefs.set(USETAG, false, true);
        await daTag(attB);
        try {
            const r = await wv._wvImportLegacyMappings();
            assert.equal(r.found, 0, "the plugin itself ignores the tag then");
            assert.isFalse(wv._wvIsDefaultChild(attB));
        }
        finally {
            Zotero.Prefs.clear(USETAG, true);
            await unTag(attB);
        }
    });

    it("a pref pick and a tag pick for the same item count once, the tag winning as in the plugin", async () => {
        const map = JSON.stringify({ [parent.id]: attA.id });
        Zotero.Prefs.set(MAP, map, true);
        await daTag(attB);
        try {
            const r = await wv._wvImportLegacyMappings();
            assert.equal(r.found, 1, "one item, one pick");
            assert.equal(r.migrated, 1);
            assert.isTrue(wv._wvIsDefaultChild(attB), "the tag pick (the plugin's precedence in an editable library)");
            assert.isFalse(wv._wvIsDefaultChild(attA), "not the 1.0.0 pref pick");
            assert.equal(Zotero.Prefs.get(MAP, true), map, "its pref is left byte-identical");
        }
        finally {
            Zotero.Prefs.clear(MAP, true);
            await unmark(attB);
            await unTag(attB);
        }
    });

    it("never overwrites a Weavero choice made for the same item", async () => {
        await wv._wvSetDefaultChild(attA);
        await daTag(attB);
        try {
            const r = await wv._wvImportLegacyMappings();
            assert.equal(r.migrated, 0);
            assert.equal(r.superseded, 1, "reported as superseded, not lost");
            assert.isTrue(wv._wvIsDefaultChild(attA), "the Weavero choice is kept");
            assert.isFalse(wv._wvIsDefaultChild(attB));
        }
        finally {
            await unmark(attA);
            await unTag(attB);
        }
    });

    // Review of defatt11.1 (2026-11-28): the tag syncs, Weavero's mark too. On
    // a second computer that received both, every pick is already Weavero's
    // (or another Weavero choice supersedes it): Import wrote nothing, so the
    // run-once offer was kept, and the question plus an "Imported 0 picks"
    // toast came back at every start.
    it("Import spends the offer when every pick is already Weavero's or superseded by a Weavero choice", async () => {
        await daTag(attB);
        try {
            await wv._wvSetDefaultChild(attB);
            const res = await wv._wvApplyLegacyChoice("import");
            assert.equal(res.alreadyMarked, 1, "the pick was seen, and is Weavero's already");
            assert.equal(res.migrated, 0, "nothing to write: the child carries Weavero's mark already");
            assert.isTrue(Zotero.Prefs.get("weavero.defaultChildMigrated"), "already marked: the offer is spent");
            await unmark(attB);
            Zotero.Prefs.clear("weavero.defaultChildMigrated");
            await wv._wvSetDefaultChild(attA);
            const res2 = await wv._wvApplyLegacyChoice("import");
            assert.equal(res2.migrated, 0, "nothing to write: the user chose A with Weavero");
            assert.equal(res2.superseded, 1);
            assert.isTrue(Zotero.Prefs.get("weavero.defaultChildMigrated"), "superseded: the offer is spent");
        }
        finally {
            await unmark(attA);
            await unmark(attB);
            await unTag(attB);
        }
    });

    it("detection asks only about picks that still need Weavero: not one it holds, not one a Weavero choice supersedes", async () => {
        // A count queued by an earlier start (or an older build) is withdrawn too.
        Zotero.Prefs.set("weavero.defaultChildLegacyPending", 1);
        await wv._wvSetDefaultChild(attB);
        await daTag(attB);
        try {
            const r = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.isTrue(r.ran);
            assert.equal(r.found, 0, "the child carries Weavero's mark already");
            assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyPending"), "no question queued");
            await unmark(attB);
            await wv._wvSetDefaultChild(attA);
            // Detection again, not the run-once guard: the first run may have
            // taken the decision as made (the case below).
            Zotero.Prefs.clear("weavero.defaultChildMigrated");
            Zotero.Prefs.set("weavero.defaultChildLegacyPending", 1);
            const r2 = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.isTrue(r2.ran);
            assert.equal(r2.found, 0, "the item has a Weavero choice already");
            assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyPending"), "no question queued");
        }
        finally {
            await unmark(attA);
            await unmark(attB);
            await unTag(attB);
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });

    // Review of defatt11.2 (2026-11-28): the run-once guard is a LOCAL pref
    // (Zotero.Prefs, not synced), while the plugin's tag and Weavero's mark
    // sync with the library. A second computer whose picks were all Weavero's
    // already found nothing to ask and never spent its guard; when the user
    // later cleared that Weavero pick (only Weavero's mark goes, the plugin's
    // tag stays), the pick came back as "todo" there and was offered again --
    // Import wrote the cleared choice back, and sync carried it everywhere.
    // FAILS on b07e18bf: detection only cleared the pending count.
    it("a computer that never answered takes picks imported elsewhere as the answer: a pick cleared later is not offered back", async () => {
        await daTag(attB);
        try {
            await wv._wvSetDefaultChild(attB);   // both tags, as synced from a computer that imported
            const r = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.equal(r.found, 0, "nothing to ask");
            assert.isTrue(Zotero.Prefs.get("weavero.defaultChildMigrated"), "the decision is taken as made: the guard is spent");
            assert.equal(Zotero.Prefs.get("weavero.defaultChildLegacyChoice"), "synced", "and recorded as arrived by sync");
            // The user clears the Weavero pick later, on either computer.
            await unmark(attB);
            const r2 = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.isFalse(r2.ran, "never looked at again");
            assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyPending"), "the cleared pick is not offered back");
            // A pick still to do keeps the question, an imported pick beside it or not.
            Zotero.Prefs.clear("weavero.defaultChildMigrated");
            await wv._wvSetDefaultChild(attB);
            Zotero.Prefs.set(MAP, JSON.stringify({ [p2.id]: attC.id }), true);
            const r4 = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.equal(r4.found, 1, "the pick still to do");
            assert.equal(Number(Zotero.Prefs.get("weavero.defaultChildLegacyPending")), 1, "asked, as before");
            assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildMigrated"), "not decided yet");
        }
        finally {
            Zotero.Prefs.clear(MAP, true);
            await unmark(attB);
            await unTag(attB);
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });

    // Review of defatt11.3 (2026-11-28): the rule above also took a pick a
    // DIFFERENT Weavero choice supersedes as the answer. That choice proves no
    // import: on a computer running Weavero the user chose A; on another one
    // running only that plugin, which does not read Weavero's mark, they
    // picked B for the same item. At the next start here B's synced tag was
    // "superseded", the guard was spent with no question ever answered, and
    // every pick made later with that plugin was never offered.
    // FAILS on 9e8c0234: attachments.ts:1377 counted "superseded" in
    // `resolved` and :1408-1410 spent the guard ("synced"), so the first
    // isUndefined fails, and the second run returned at :1347 (ran false).
    it("a pick a Weavero choice supersedes answers nothing: a pick made later with that plugin is still offered", async () => {
        await wv._wvSetDefaultChild(attA);   // a Weavero choice, made on its own
        await daTag(attB);                   // that plugin's pick for the same item, synced in
        try {
            const r = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.isTrue(r.ran);
            assert.equal(r.found, 0, "nothing to ask: the Weavero choice stands");
            assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildMigrated"), "no answer given anywhere: the question stays open");
            assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyChoice"), "and no answer recorded");
            // Later, a pick made with that plugin for another item.
            await daTag(attC);
            const r2 = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.isTrue(r2.ran, "still looking");
            assert.equal(r2.found, 1, "the later pick");
            assert.equal(Number(Zotero.Prefs.get("weavero.defaultChildLegacyPending")), 1, "is asked about");
        }
        finally {
            await unmark(attA);
            await unTag(attB);
            await unTag(attC);
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });

    // Review of defatt11.3 (2026-11-28): a pick Weavero cannot write YET
    // ("readOnly") beside one an import marked. `_wvApplyLegacyChoice` keeps
    // the offer for such a pick so it comes back once writable, but the next
    // detection spent the guard on the imported pick alone and dropped it for
    // good. FAILS on 9e8c0234: attachments.ts:1376-1378 counted the
    // alreadyMarked pick in `resolved` and the readOnly one nowhere, and
    // :1408-1410 spent the guard, so the isUndefined fails, and the run after
    // returned at :1347 (found 0).
    it("a pick Weavero cannot write yet keeps the question open beside an imported one, and is offered once writable", async () => {
        await daTag(attB);
        await wv._wvSetDefaultChild(attB);   // imported elsewhere: both tags on B
        // 1.1.0 keeps its pick in its pref where it cannot tag (canTag): here
        // a stored file in a library whose files the user cannot edit.
        Zotero.Prefs.set(MAP, JSON.stringify({ [p2.id]: attC.id }), true);
        try {
            await withLibFlags({ filesEditable: false }, async () => {
                const r = await wv._wvMigrateDefaultAttachmentPlugin();
                assert.equal(r.found, 0, "nothing Weavero can write now");
                assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyPending"), "no question queued");
                assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildMigrated"), "the pick waiting for write access keeps the question open");
            });
            // Files editable again (the group's settings changed, say).
            const r2 = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.isTrue(r2.ran, "still looking");
            assert.equal(r2.found, 1, "writable now: offered");
            assert.equal(Number(Zotero.Prefs.get("weavero.defaultChildLegacyPending")), 1, "the question is queued");
        }
        finally {
            Zotero.Prefs.clear(MAP, true);
            await unmark(attB);
            await unTag(attB);
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });

    // A synced tag in a group the user cannot edit: Weavero cannot write its
    // mark there, the import failed on it, kept the offer, and asked again at
    // every start. Here the tag scan skips the library.
    it("detection does not ask about a pick in a library the user cannot edit", async () => {
        await daTag(attB);
        try {
            await withLibFlags({ editable: false }, async () => {
                const r = await wv._wvMigrateDefaultAttachmentPlugin();
                assert.equal(r.found, 0, "Weavero could not write that pick");
                assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyPending"), "no question queued");
            });
        }
        finally {
            await unTag(attB);
        }
    });

    // The same refusal reached through the pick's own state ("readOnly",
    // `_wvLegacyPickState`, item.js isEditable): a pref pick in a library the
    // user cannot edit -- Default Attachment 1.1.0 writes its pref exactly
    // where it cannot tag (default-attachment.ts canTag, setDefaultAttachment)
    // -- and a tag pick on a stored file in a group whose files the user
    // cannot edit, which the tag scan keeps. Review of defatt11.2: no case
    // reached that state, so deleting its check stayed green while both picks
    // were asked about at every start.
    it("detection does not ask about a pref pick in a library the user cannot edit (readOnly)", async () => {
        Zotero.Prefs.set(MAP, JSON.stringify({ [parent.id]: attB.id }), true);
        try {
            await withLibFlags({ editable: false }, async () => {
                const r = await wv._wvMigrateDefaultAttachmentPlugin();
                assert.equal(r.found, 0, "Zotero would refuse the write");
                assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyPending"), "no question queued");
                assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildMigrated"), "and no decision taken: the offer waits until it can be written");
            });
        }
        finally {
            Zotero.Prefs.clear(MAP, true);
        }
    });

    it("detection does not ask about a tag pick on a stored file in a group whose files the user cannot edit (readOnly)", async () => {
        await daTag(attB);
        try {
            await withLibFlags({ filesEditable: false }, async () => {
                const r = await wv._wvMigrateDefaultAttachmentPlugin();
                assert.equal(r.found, 0, "Zotero would refuse the write (an imported file)");
                assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildLegacyPending"), "no question queued");
                assert.isUndefined(Zotero.Prefs.get("weavero.defaultChildMigrated"), "and no decision taken");
            });
        }
        finally {
            await unTag(attB);
        }
    });

    // Where Default Attachment cannot tag (a group whose files the user cannot
    // edit) its pref pick wins -- but only while it is valid: its
    // getMappedAttachment returns null for a child gone, trashed or moved to
    // another item, and getPreferredAttachment then falls back to the tag
    // (v1.1.0 default-attachment.ts:61-69, :81). Weavero kept the stale pref
    // pick, reported it unresolved, and never offered the tag pick the plugin
    // opens. FAILS on b07e18bf (attachments.ts:1525 skipped the tag pick
    // whenever the pref pick did not lose).
    it("where its pref pick wins, a stale one gives way to the tag pick, as in the plugin", async () => {
        await daTag(attB);
        try {
            await withLibFlags({ filesEditable: false }, async () => {
                for (const [why, stale] of [["moved to another item", attC.id], ["deleted", 2147480000]]) {
                    Zotero.Prefs.set(MAP, JSON.stringify({ [parent.id]: stale }), true);
                    const p = await pickFor(parent);
                    assert.isOk(p, why + ": a pick for the item");
                    assert.equal(Number(p.attID), attB.id, why + ": the tag pick, which the plugin opens");
                    assert.equal(p.source, "tag", why);
                }
                // A valid pref pick still wins there (`getMappedAttachment(parent) ?? ...`).
                Zotero.Prefs.set(MAP, JSON.stringify({ [parent.id]: attA.id }), true);
                const p = await pickFor(parent);
                assert.equal(p && Number(p.attID), attA.id, "a valid pref pick wins where the plugin cannot tag");
                assert.equal(p.source, "pref");
            });
        }
        finally {
            Zotero.Prefs.clear(MAP, true);
            await unTag(attB);
        }
    });

    // Items load per library, lazily (zotero.js init; Library.waitForDataLoad),
    // and Items.get on an id registered but not loaded THROWS
    // (UnloadedDataException, dataObjects.js get). Detection runs right after
    // Zotero's init, before a group -- or even My Library -- has its items: one
    // tag pick there made detection report 0, the pref picks lost with it, and
    // the import reject as a whole. Here My Library plays the unloaded one
    // until something waits for its items. ONE case per wait, each with only
    // the pick that needs it (review of defatt11.2): a case holding both picks
    // stayed green with either wait deleted, the pref path's wait loading the
    // library the tag scan needed and the other way round.
    const unloaded = async (fn) => {
        const L = /** @type {any} */ (Zotero.Libraries.get(parent.libraryID));
        const I = /** @type {any} */ (Zotero.Items);
        const fixture = new Set([parent.id, attA.id, attB.id, p2.id, attC.id]);
        const st = { loaded: true };
        const ownGet = Object.prototype.hasOwnProperty.call(I, "get");
        const origGet = I.get;
        const ownWait = Object.prototype.hasOwnProperty.call(L, "waitForDataLoad");
        const origWait = L.waitForDataLoad;
        I.get = function (ids) {
            if (!st.loaded) {
                for (const id of [].concat(ids)) {
                    if (!fixture.has(Number(id))) continue;
                    const Z = /** @type {any} */ (Zotero);
                    const E = Z.Exception && Z.Exception.UnloadedDataException;
                    throw E ? new E("Item " + id + " not yet loaded") : new Error("Item " + id + " not yet loaded");
                }
            }
            return origGet.apply(this, arguments);
        };
        L.waitForDataLoad = function (type) {
            if (type === "item") st.loaded = true;
            return origWait.apply(this, arguments);
        };
        try {
            await fn(st);
        }
        finally {
            st.loaded = true;
            if (ownGet) I.get = origGet; else delete I.get;
            if (ownWait) L.waitForDataLoad = origWait; else delete L.waitForDataLoad;
        }
    };

    // Tag picks only, as 1.1.0 leaves them (its setDefaultAttachment removes
    // the pref pick when it tags, default-attachment.ts:106): only the tag
    // scan's own wait loads the library.
    it("a tag pick in a library whose items are not loaded yet is found and imported", async () => {
        await daTag(attB);
        try {
            await unloaded(async (st) => {
                st.loaded = false;
                const r = await wv._wvMigrateDefaultAttachmentPlugin();
                assert.isTrue(st.loaded, "the tag scan waited for the library's items");
                assert.equal(r.found, 1, "the tag pick");
                st.loaded = false;
                const imp = await wv._wvImportLegacyMappings();
                assert.equal(imp.migrated, 1, "imported");
                assert.isTrue(wv._wvIsDefaultChild(attB));
            });
        }
        finally {
            await unmark(attB);
            await unTag(attB);
        }
    });

    // A 1.0.0 pref pick and no tag anywhere: only the pref path's own wait
    // loads the library.
    it("a pref pick in a library whose items are not loaded yet is found and imported", async () => {
        Zotero.Prefs.set(MAP, JSON.stringify({ [p2.id]: attC.id }), true);
        try {
            await unloaded(async (st) => {
                st.loaded = false;
                const r = await wv._wvMigrateDefaultAttachmentPlugin();
                assert.isTrue(st.loaded, "the pref path waited for the library's items");
                assert.equal(r.found, 1, "the pref pick");
                st.loaded = false;
                const imp = await wv._wvImportLegacyMappings();
                assert.equal(imp.migrated, 1, "imported");
                assert.isTrue(wv._wvIsDefaultChild(attC));
            });
        }
        finally {
            Zotero.Prefs.clear(MAP, true);
            await unmark(attC);
        }
    });

    // Review of defatt11.2 (2026-11-28): detection became async (it waits for
    // libraries to load), while the window-load entry (window-wiring.ts
    // "legacy-prompt") read the pending count as it stood. On Zotero 11 the
    // boot window's library view loads while this start's detection still
    // runs (libraryView.js notifyMainWindowLoad, plugins.js init), so the
    // window showed the count an EARLIER start had queued -- and a question
    // already on screen stayed there when detection then found nothing to
    // ask: Import answered "Imported 0 picks", Keep using Default Attachment
    // switched Weavero's feature off for nothing. FAILS on b07e18bf: the
    // stale question shows at once and is never withdrawn.
    // Review of defatt11.3: the case let detection run free, so with the wait
    // in `_wvShowLegacyPrompt` deleted the stale question still showed, was
    // then withdrawn by detection (found 0), and the case stayed green. Here
    // detection is HELD inside its scan until the case releases it, and finds
    // ONE pick, so nothing withdraws a stale count: with the wait deleted
    // (attachments.ts:1785-1789 on 9e8c0234) the question shows "3" during
    // the call, before the release, and keeps it.
    it("the window's question waits for this start's detection, and a question with nothing left to ask is withdrawn", async () => {
        const win = Zotero.getMainWindow();
        const doc = win.document;
        const notice = () => doc.getElementById("wv-defatt-notice");
        const drop = () => { const el = notice(); if (el) el.remove(); };
        const ownPicks = Object.prototype.hasOwnProperty.call(wv, "_wvLegacyPicks");
        const origPicks = wv._wvLegacyPicks;
        const unhold = () => { if (ownPicks) wv._wvLegacyPicks = origPicks; else delete wv._wvLegacyPicks; };
        /** @type {any} */
        let release = () => {};
        drop();
        try {
            // This start finds one pick still to import; an earlier start queued 3.
            await daTag(attB);
            const gate = new Promise((res) => { release = res; });
            let held = false;
            wv._wvLegacyPicks = async function () {
                held = true;
                await gate;
                return origPicks.apply(this, arguments);
            };
            Zotero.Prefs.set("weavero.defaultChildLegacyPending", 3);
            const detecting = wv._wvMigrateDefaultAttachmentPlugin();
            const showing = wv._wvShowLegacyPrompt(win);   // the window loading meanwhile
            assert.isTrue(await wvT.waitFor(() => held, 5000), "fixture: detection is held in its scan");
            assert.isNull(notice(), "nothing shown while this start's detection runs");
            release();
            const r = await detecting;
            await showing;
            unhold();
            assert.equal(r.found, 1, "this start finds one pick");
            const el = notice();
            assert.isOk(el, "the question, once detection has ended");
            assert.match(el.textContent, /(^|\D)1(\D|$)/, "this start's count: " + el.textContent);
            assert.notMatch(el.textContent, /(^|\D)3(\D|$)/, "not the earlier start's: " + el.textContent);
            // The question is on screen; detection now finds nothing to ask.
            await unTag(attB);
            const r2 = await wv._wvMigrateDefaultAttachmentPlugin();
            assert.equal(r2.found, 0);
            assert.isNull(notice(), "withdrawn: nothing left to ask");
        }
        finally {
            release();
            unhold();
            drop();
            await unTag(attB);
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });

    // Review of defatt11.3 (2026-11-28): answering in one main window left
    // the same question live in the others (Zotero 11 restores several at a
    // cold start, and each asks from its window load). Import there ran the
    // import again ("Imported 0 picks"); Keep using Default Attachment there
    // switched the feature off right after an import. The answer -- given
    // here straight through `_wvApplyLegacyChoice`, as the answering window's
    // button does, its own toast removing itself (index.ts _wvToast) --
    // withdraws the question from every main window, at once, before the
    // import's first await. FAILS on 9e8c0234: `_wvApplyLegacyChoice`
    // (attachments.ts:1691-1751) touches no window, so the question stays.
    // Review of defatt11.4: the case put the question in one window and read
    // that one only, so a withdrawal narrowed to Zotero.getMainWindow() still
    // passed. A second main window (wvT.openMainWindow: Zotero's own where it
    // has them, else Weavero's) holds the question too, and both lose it.
    it("an answer withdraws the question from every main window, before the import's work", async function () {
        this.timeout(90000);
        // Timers from the first window, captured before the second opens (tests.md).
        const win = Zotero.getMainWindow();
        const sleep = (ms) => new Promise(r => win.setTimeout(r, ms));
        const noticeIn = (w) => w.document.getElementById("wv-defatt-notice");
        const dropIn = (w) => { try { const el = noticeIn(w); if (el) el.remove(); } catch (e) { /* a closing window */ } };
        dropIn(win);
        // Opened with no count queued: its own window-load question
        // (window-wiring.ts "legacy-prompt") finds nothing to ask.
        const w2 = await wvT.openMainWindow(30000);
        assert.isOk(w2, "fixture: a second main window");
        try { win.focus(); } catch (e) {}
        try {
            // Never closed before it has loaded (tests.md).
            assert.isOk(await wvT.waitFor(() => w2.document.readyState === "complete", 15000), "fixture: the second window has loaded");
            // A boolean, not assert.include: chai inspects the window for its message and a
            // ChromeWindow's properties throw NS_ERROR_NOT_AVAILABLE there (empty message; dft140p probe).
            assert.isTrue(Zotero.getMainWindows().includes(w2), "fixture: Zotero counts it as a main window");
            Zotero.Prefs.set("weavero.defaultChildLegacyPending", 2);
            await wv._wvShowLegacyPrompt(win);
            await wv._wvShowLegacyPrompt(w2);
            assert.isOk(noticeIn(win), "fixture: the question in the first window");
            assert.isOk(noticeIn(w2), "fixture: the question in the second window");
            const answering = wv._wvApplyLegacyChoice("import");   // from a third window, say
            assert.isNull(noticeIn(win), "withdrawn at once from the first window");
            assert.isNull(noticeIn(w2), "withdrawn at once from the second window");
            await answering;
            assert.isNull(noticeIn(win), "and not back after the import: first window");
            assert.isNull(noticeIn(w2), "and not back after the import: second window");
        }
        finally {
            dropIn(win);
            dropIn(w2);
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
            try { w2.close(); } catch (e) {}
            // fixed-wait: a poll of the second window's close, bounded at 6 s, on the first window's timers (tests.md).
            for (let i = 0; i < 60 && Zotero.getMainWindows().includes(w2); i++) await sleep(100);
            try { win.focus(); } catch (e) {}
        }
    });

    // Review of defatt11.4 (2026-11-29): a main window that finished loading
    // DURING an Import (Zotero 11's New Window, a slow session restore) asked
    // the question again. The answer withdraws the questions already on
    // screen, but the count stays queued until the import ends, and that
    // window's load (window-wiring.ts "legacy-prompt") read it: Keep using
    // Default Attachment there switched the feature off right after the
    // import, Import there ran a second import beside the first. While an
    // answer runs, no window asks; once it has ended, a queued count asks as
    // before. FAILS on 1d669f3f: `_wvShowLegacyPrompt` (attachments.ts
    // :1817-1887) gates only on the detection wait, the switch, the count --
    // still 2, cleared at :1777 after the import -- and a question already in
    // that window, withdrawn at :1724; so the question shows while the import
    // is held, and the first isNull fails.
    it("no window asks while an answer runs: a window loading during an Import shows no question", async () => {
        const win = Zotero.getMainWindow();
        const notice = () => win.document.getElementById("wv-defatt-notice");
        const drop = () => { const el = notice(); if (el) el.remove(); };
        const ownImport = Object.prototype.hasOwnProperty.call(wv, "_wvImportLegacyMappings");
        const origImport = wv._wvImportLegacyMappings;
        const unhold = () => { if (ownImport) wv._wvImportLegacyMappings = origImport; else delete wv._wvImportLegacyMappings; };
        /** @type {any} */
        let release = () => {};
        /** @type {any} */
        let answering = null;
        drop();
        try {
            const gate = new Promise((res) => { release = res; });
            let held = false;
            // The import's work, held until the case releases it; it writes nothing.
            wv._wvImportLegacyMappings = async () => {
                held = true;
                await gate;
                return { found: 2, migrated: 2, superseded: 0, alreadyMarked: 0, unresolved: [] };
            };
            Zotero.Prefs.set("weavero.defaultChildLegacyPending", 2);
            answering = wv._wvApplyLegacyChoice("import");   // answered in another window
            assert.isTrue(held, "fixture: the import is under way, held");
            await wv._wvShowLegacyPrompt(win);   // this window loading meanwhile
            assert.isNull(notice(), "no question while the answer runs");
            release();
            await answering;
            answering = null;
            assert.isNull(notice(), "none once the import has ended");
            // Ended: a count queued again (a later detection) asks as before.
            Zotero.Prefs.set("weavero.defaultChildLegacyPending", 1);
            await wv._wvShowLegacyPrompt(win);
            assert.isOk(notice(), "the question again once the answer has ended");
        }
        finally {
            release();
            if (answering) { try { await answering; } catch (e) { /* logged by the answer */ } }
            unhold();
            drop();
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });

    // Review of defatt11.3 (2026-11-28): with the feature off detection does
    // not run, yet a window loading then still asked with the count an
    // EARLIER start had queued, and a question on screen stayed when the
    // feature was switched off. Import there wrote inert marks and spent the
    // offer the README promises back when the feature returns.
    // FAILS on 9e8c0234: the pref watch returns at once when the feature goes
    // off (attachments.ts:1456), so the first isNull fails; and
    // `_wvShowLegacyPrompt` (:1781-1841) never reads the switch.
    it("no question while the feature is off: switching it off withdraws one on screen, a window loading then shows none", async () => {
        const win = Zotero.getMainWindow();
        const notice = () => win.document.getElementById("wv-defatt-notice");
        const drop = () => { const el = notice(); if (el) el.remove(); };
        drop();
        try {
            Zotero.Prefs.set("weavero.defaultChildLegacyPending", 3);
            await wv._wvShowLegacyPrompt(win);
            assert.isOk(notice(), "fixture: the question is on screen");
            Zotero.Prefs.set("weavero.enableDefaultChild", false);
            assert.isNull(notice(), "withdrawn when the feature is switched off");
            await wv._wvShowLegacyPrompt(win);   // a window loading while it is off
            assert.isNull(notice(), "no question while the feature is off");
        }
        finally {
            // Back on: the pref watch runs detection again (nothing to find
            // here, so it clears the count) and asks if need be. Let it settle.
            Zotero.Prefs.clear("weavero.enableDefaultChild");
            try { await wv._wvLegacyDetection; } catch (e) { /* logged by detection */ }
            await wvT.sleep(50);
            drop();
            Zotero.Prefs.clear("weavero.defaultChildLegacyPending");
        }
    });
});

// Default Attachment 1.1.0 handles any FILE attachment (its menu shows for a
// file attachment whose parent has two or more; menu.ts onPopupShowing,
// getSelectedAttachment: isFileAttachment) and stores each pick as a synced
// tag; only its 1.0.0 was PDF-only. The question's offer line said Weavero
// works "for any attachment, linked URL or note, not just PDFs", in all six
// languages (review of defatt11.2, a false claim about another developer's
// plugin). FAILS on b07e18bf.
describe("Weavero — default attachment: the import question describes Default Attachment truthfully", () => {
    it("no language says that plugin handles PDFs only", () => {
        const win = Zotero.getMainWindow();
        const ids = ["weavero-defatt-legacy-running-offer", "weavero-defatt-legacy-leftover-offer"];
        for (const loc of ["en-US", "fr-FR", "de", "es-ES", "zh-CN", "it-IT"]) {
            const l10n = new win.Localization(["weavero.ftl"], true, undefined, [loc]);
            const res = l10n.formatMessagesSync(ids.map(id => ({ id })));
            ids.forEach((id, i) => {
                const text = res[i] && res[i].value;
                assert.isOk(text, loc + " " + id + " formats");
                assert.notMatch(text, /PDF/, loc + " " + id + ": " + text);
            });
        }
    });
});

// MY LIBRARY ONLY (MJT 2026-12-20 12:18, "My Library only (Recommended)"):
// Default Attachment's picks in a GROUP library were counted and, on Import,
// written as Weavero's tag into the shared group, for every member after sync.
// Now neither store reaches a group: its tag is not scanned there, a pref pick
// whose item lives there is dropped, and `_wvLegacyPickState` refuses any pick
// outside My Library (the second lock). FAILS on 3f397c929 (attachments.ts
// scanned every editable library and listed every pref pick).
// The group is made in the temp profile with a MADE-UP id (random, below
// 1,000,000; the runner's profile has no sync account) and erased at the end,
// as in bm-groupid.spec.js; no real group is ever touched.
describe("Weavero — default attachment: the legacy import stays in My Library", function () {
    this.timeout(30000);
    const MAP = "extensions.zotero.defaultattachment.mappings";
    const DA_TAG = "default-attach";
    const KEYS = ["weavero.defaultChildMigrated", "weavero.defaultChildLegacyPending",
                  "weavero.defaultChildLegacyChoice", "weavero.enableDefaultChild"];
    const saved = {};
    let savedMap;
    let wv, group = null, gParent, gTagged, gParent2, gPrefAtt, mParent, mAtt;
    const made = [];

    const freeGroupID = () => {
        for (;;) {
            const id = Zotero.Utilities.rand(100000, 1000000);
            if (!Zotero.Groups.getLibraryIDFromGroupID(id)) return id;
        }
    };
    const mkItem = async (libraryID, title) => {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = libraryID;
        it.setField("title", title);
        await it.saveTx();
        made.unshift(it);
        return it;
    };
    const mkAtt = async (parent, title) => {
        const a = new Zotero.Item("attachment");
        a.libraryID = parent.libraryID;
        a.parentID = parent.id;
        a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_FILE;
        a.attachmentContentType = "application/pdf";
        a.setField("title", title);
        await a.saveTx();
        made.unshift(a);
        return a;
    };
    const daTag = async (att) => { att.addTag(DA_TAG, 1); await att.saveTx({ skipDateModifiedUpdate: true }); };
    /** Every tag of an item's row in the database, so a write the cache hides still shows. */
    const dbTags = async (item) => ((await Zotero.DB.columnQueryAsync(
        "SELECT name FROM itemTags JOIN tags USING (tagID) WHERE itemID=?", [item.id])) || []).map(n => String(n));

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("!wv");
        for (const m of ["_wvLegacyPicks", "_wvLegacyPickState", "_wvImportLegacyMappings", "_wvMigrateDefaultAttachmentPlugin"]) {
            if (typeof wv[m] !== "function") wvT.method("plugin." + m);
        }
        for (const k of KEYS) saved[k] = Zotero.Prefs.get(k);
        try { savedMap = Zotero.Prefs.get(MAP, true); } catch (e) { savedMap = undefined; }
        if (Zotero.Prefs.get("weavero.enableDefaultChild") === false) Zotero.Prefs.clear("weavero.enableDefaultChild");
        group = new Zotero.Group();
        Object.assign(group, { id: freeGroupID(), name: "wv-defatt-mylib-test", description: "", editable: true,
            filesEditable: true, version: Zotero.Utilities.rand(1000, 10000), archived: false });
        await group.saveTx();
        assert.isTrue(/** @type {any} */ (Zotero.Libraries.get(group.libraryID)).editable, "fixture: the test group is editable");
        // In the group: a 1.1.0 tag pick, and a 1.0.0 pref pick.
        gParent = await mkItem(group.libraryID, "WV-TEST DA group tag parent");
        await mkAtt(gParent, "WV-TEST DA group A");
        gTagged = await mkAtt(gParent, "WV-TEST DA group B");
        await daTag(gTagged);
        gParent2 = await mkItem(group.libraryID, "WV-TEST DA group pref parent");
        gPrefAtt = await mkAtt(gParent2, "WV-TEST DA group C");
        // In My Library: one tag pick, still offered.
        mParent = await mkItem(Zotero.Libraries.userLibraryID, "WV-TEST DA mylib parent");
        await mkAtt(mParent, "WV-TEST DA mylib A");
        mAtt = await mkAtt(mParent, "WV-TEST DA mylib B");
        await daTag(mAtt);
    });

    beforeEach(() => {
        for (const k of ["weavero.defaultChildMigrated", "weavero.defaultChildLegacyPending", "weavero.defaultChildLegacyChoice"]) {
            Zotero.Prefs.clear(k);
        }
        Zotero.Prefs.set(MAP, JSON.stringify({ [gParent2.id]: gPrefAtt.id }), true);
    });

    after(async function () {
        if (!wv) return;
        try { if (mAtt) await wv._wvClearDefaultChild(mAtt); } catch (e) {}
        try { if (savedMap === undefined) Zotero.Prefs.clear(MAP, true); else Zotero.Prefs.set(MAP, savedMap, true); } catch (e) {}
        for (const k of KEYS) {
            try { if (saved[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, saved[k]); } catch (_) {}
        }
        for (const it of made) { try { await it.eraseTx(); } catch (e) {} }
        try { if (group) await group.eraseTx(); } catch (e) {}
    });

    it("neither store lists a group's pick; My Library's still is", async () => {
        const { picks, otherLibrary } = await wv._wvLegacyPicks();
        const ids = picks.map(p => Number(p.attID));
        assert.include(ids, mAtt.id, "My Library's tag pick is listed");
        assert.notInclude(ids, gTagged.id, "the group's tag pick is not");
        assert.notInclude(ids, gPrefAtt.id, "nor the group's pref pick");
        assert.equal(otherLibrary, 1, "the group's pref pick is counted as left alone");
    });

    it("detection counts My Library's pick only", async () => {
        const r = await wv._wvMigrateDefaultAttachmentPlugin();
        assert.isTrue(r.ran, "detection ran");
        assert.equal(r.found, 1, "My Library's pick only");
        assert.equal(r.waiting, 0, "a group's pick does not wait either: it keeps no question open");
        assert.equal(Number(Zotero.Prefs.get("weavero.defaultChildLegacyPending")), 1);
    });

    it("the import writes nothing into the group, and leaves its old tag and pref as they were", async () => {
        const before = { tagged: (await dbTags(gTagged)).sort(), pref: (await dbTags(gPrefAtt)).sort() };
        const mapBefore = Zotero.Prefs.get(MAP, true);
        const r = await wv._wvImportLegacyMappings();
        assert.equal(r.migrated, 1, "My Library's pick imported");
        assert.isTrue(wv._wvIsDefaultChild(mAtt), "Weavero's mark in My Library");
        assert.isFalse(wv._wvIsDefaultChild(gTagged), "no mark on the group's tag pick");
        assert.isFalse(wv._wvIsDefaultChild(gPrefAtt), "no mark on the group's pref pick");
        assert.deepEqual((await dbTags(gTagged)).sort(), before.tagged, "the group's tagged child unchanged in the database");
        assert.deepEqual((await dbTags(gPrefAtt)).sort(), before.pref, "the group's pref child unchanged in the database");
        assert.include(await dbTags(gTagged), DA_TAG, "the old plugin's tag stays in the group");
        assert.equal(Zotero.Prefs.get(MAP, true), mapBefore, "the old plugin's pref is byte-identical");
        await wv._wvClearDefaultChild(mAtt);
    });

    it("the second lock: a group pick handed to the import directly is refused, not written", async () => {
        assert.equal(wv._wvLegacyPickState({ parentID: gParent.id, attID: gTagged.id }).state, "otherLibrary");
        assert.equal(wv._wvLegacyPickState({ parentID: gParent2.id, attID: gPrefAtt.id }).state, "otherLibrary");
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvLegacyPicks");
        const orig = wv._wvLegacyPicks;
        wv._wvLegacyPicks = async () => ({ picks: [
            { parentID: gParent.id, attID: gTagged.id, source: "tag" },
            { parentID: gParent2.id, attID: gPrefAtt.id, source: "pref" },
        ], unparsable: false, otherLibrary: 0 });
        try {
            const r = await wv._wvImportLegacyMappings();
            assert.equal(r.migrated, 0, "nothing written");
            assert.deepEqual(r.unresolved.map(u => u.reason), ["otherLibrary", "otherLibrary"]);
            assert.notInclude(await dbTags(gTagged), "▶️ wv-defatt", "no mark in the group");
            assert.notInclude(await dbTags(gPrefAtt), "▶️ wv-defatt", "no mark in the group");
        }
        finally {
            if (own) wv._wvLegacyPicks = orig; else delete wv._wvLegacyPicks;
        }
    });

    it("the question and the Settings text say My Library, in every language", () => {
        const win = Zotero.getMainWindow();
        const names = { "en-US": "My Library", "fr-FR": "Ma bibliothèque", "de": "Meine Bibliothek",
            "es-ES": "Mi biblioteca", "zh-CN": "我的文库", "it-IT": "Biblioteca personale" };
        for (const loc of Object.keys(names)) {
            const l10n = new win.Localization(["weavero.ftl"], true, undefined, [loc]);
            const res = l10n.formatMessagesSync([
                { id: "weavero-defatt-legacy-running", args: { count: 2 } },
                { id: "weavero-defatt-legacy-leftover", args: { count: 1 } },
                { id: "weavero-pref-defatt-import" },
            ]);
            for (const m of res) {
                assert.isOk(m && m.value, loc + " formats");
                assert.include(m.value, names[loc], loc + ": " + m.value);
            }
        }
    });
});
