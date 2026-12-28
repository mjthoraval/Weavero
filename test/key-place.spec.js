/* global describe, it, before, afterEach, assert, Zotero, wvT, Services */

// Where the user's own keys (OpenAlex, Semantic Scholar) are kept (upgrev141c). Weavero 1.3.x copies every setting of
// `extensions.zotero.weavero.` into its backups, its exports and its Reset Settings copies, and does not know the keys:
// after a return to it they would be written there. So they live beside that branch, where no version of Weavero lists.
// Guards:
//  - a key set is under no name of the branch;
//  - a key typed in a 1.4.0 test build, when it was in the branch, is moved at a start: once, and the old name is empty;
//  - a key already at the new place is never replaced by the old one;
//  - nothing to move: nothing set.
// The keys are made-up strings; nothing is asked online.

describe("Weavero — the user's keys are kept apart from the settings", function () {
    this.timeout(30000);
    const BR = "extensions.zotero.weavero.";
    const FAKE = "wvFAKEkey0000", OTHER = "wvFAKEkey1111";
    const FIRST = { oa: "openalexApiKey", s2: "semanticScholarApiKey" };
    let wv, NOW;
    const b = () => Services.prefs.getBranch(BR);
    /** The names of the branch whose value holds `text`: what a version that copies the whole branch would write. */
    const named = (text) => b().getChildList("").filter((k) => {
        try { return b().getPrefType(k) === b().PREF_STRING && b().getStringPref(k).includes(text); } catch (e) { return false; }
    });
    const clean = () => {
        for (const k of ["oa", "s2"]) {
            wvT.key(k === "oa" ? "openalex" : "s2", "");
            if (b().prefHasUserValue(FIRST[k])) b().clearUserPref(FIRST[k]);
        }
    };

    before(function () {
        wv = wvT.plugin();
        const lib = wvT.lib();
        if (!lib || typeof lib.WV_OA_KEY_PREF !== "string" || typeof lib.WV_S2_KEY_PREF !== "string") wvT.absent("the keys' names");
        NOW = { oa: lib.WV_OA_KEY_PREF, s2: lib.WV_S2_KEY_PREF };
        wvT.method("_wvRegisterDefaultPrefs");
        clean();
    });
    afterEach(clean);

    it("a key set is under no name of Weavero's settings, encrypted or not", async function () {
        for (const k of ["oa", "s2"]) Zotero.Prefs.set(NOW[k], FAKE);
        assert.deepEqual(named(FAKE), []);
        for (const s of ["openalex", "s2"]) {
            await wv._wvKeyUnlock(s);
            const sealed = Zotero.Prefs.get(wvT.lib().WV_KEY_SERVICES[s].sealed);
            assert.strictEqual(sealed, wvT.keyStore.seal(FAKE), "fixture: " + s + " encrypted");
            assert.deepEqual(named(sealed), []);
        }
    });

    it("a key typed in a test build of 1.4.0 is moved at a start, once", function () {
        for (const k of ["oa", "s2"]) b().setStringPref(FIRST[k], FAKE + k);
        wv._wvRegisterDefaultPrefs();
        for (const k of ["oa", "s2"]) assert.strictEqual(Zotero.Prefs.get(NOW[k]), FAKE + k, k);
        assert.deepEqual(named(FAKE), [], "the old names are empty");
        // Emptied by the user since: a later start brings nothing back.
        for (const k of ["oa", "s2"]) Zotero.Prefs.set(NOW[k], "");
        wv._wvRegisterDefaultPrefs();
        for (const k of ["oa", "s2"]) assert.strictEqual(Zotero.Prefs.get(NOW[k]), "", k + " stays empty");
    });

    it("a key already at the new place stays; the old one goes", function () {
        for (const k of ["oa", "s2"]) { Zotero.Prefs.set(NOW[k], OTHER); b().setStringPref(FIRST[k], FAKE); }
        wv._wvRegisterDefaultPrefs();
        for (const k of ["oa", "s2"]) assert.strictEqual(Zotero.Prefs.get(NOW[k]), OTHER, k);
        assert.deepEqual(named(FAKE), []);
    });

    it("no key: an empty text by default, and nothing is set at a start", function () {
        wv._wvRegisterDefaultPrefs();
        for (const k of ["oa", "s2"]) {
            assert.strictEqual(Zotero.Prefs.get(NOW[k]), "", k);
            assert.isFalse(Services.prefs.prefHasUserValue("extensions.zotero." + NOW[k]), k);
            assert.strictEqual(Services.prefs.getDefaultBranch("").getStringPref("extensions.zotero." + NOW[k] + ".sealed"), "", k + ", encrypted");
        }
    });
});
