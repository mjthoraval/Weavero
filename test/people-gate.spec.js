/* global describe, it, before, after, assert, Zotero, Services, wvT */
// People was in testing (MJT 2026-11-25: "keep that people part in testing for
// a while before releasing"; branch peoplenet): `weavero.enablePeople` was ON by
// default in pre-release builds only (prefs-table.ts `devOnly`). From 1.3.0 it is
// ON by default in every build, the release included (MJT 2026-12-08, "W1:
// Researchers on in 1.3.0": Gecko keeps no user value equal to the default, so a
// beta tester's own "on" was not stored, and a release default of off would have
// switched Researchers off for every tester). The user's OFF wins either way.
// The devOnly mechanism itself stays (the saved-search folders):
// prefs-registry.spec.js.
describe("Weavero — People is on by default in every build, the release included", function () {
    this.timeout(30000);
    let wv;
    const KEY = "extensions.zotero.weavero.enablePeople";
    const D = () => Services.prefs.getDefaultBranch("");
    const B = () => Services.prefs.getBranch("");

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvIsPrerelease");
        wvT.method("_wvPrefDefault");
        wvT.method("_wvRegisterTableDefaults");
        wvT.method("_wvPeopleOn");
    });

    it("a version with a suffix is a pre-release; a bare version, a release candidate (-rc.N), or none, is a release", function () {
        const v = (x) => wv._wvIsPrerelease(x);
        assert.deepEqual(["1.3.0-dev.91", "1.3.0-peoplenet.1", "1.2.3-hotfix.4", "1.3.0", "10.0.0", "", null, undefined, 3].map(v),
            [true, true, true, false, false, false, false, false, false]);
        assert.deepEqual(["1.3.8-rc.5", " 1.3.8-rc.12 ", "1.3.8-rc", "1.3.8-rcfix.1", "1.3.8-fix-rc.1"].map(v), [false, false, true, true, true], "only -rc.N after the bare version");
        // The trial rows have the release's defaults in a release candidate, so what is tried is what ships.
        const T = wv._wvPrefsTable(), trials = Object.keys(T).filter(k => T[k].devOnly);
        for (const k of Object.keys(T)) assert.strictEqual(wv._wvPrefDefault(k, "1.3.8-rc.5"), wv._wvPrefDefault(k, "1.3.8"), k + ": the same default in 1.3.8-rc.5 as in 1.3.8");
        for (const k of trials) if (T[k].def === true) assert.isTrue(wv._wvPrefDefault(k, "1.3.8-dev.5"), k + ": still on in a -dev build");
    });

    it("this build registers enablePeople on, whatever its version", function () {
        assert.isTrue(wv._wvPrefDefault("enablePeople"), "the table's answer for " + wv._version);
        for (const v of ["1.3.0", "1.3.0-beta.4", "1.3.0-dev.134", "1.3.1"]) {
            assert.isTrue(wv._wvPrefDefault("enablePeople", v), "on by default on " + v);
        }
        assert.isTrue(D().getBoolPref(KEY), "the default branch (what Settings' checkbox reads)");
        // Every other row keeps its own default.
        assert.strictEqual(wv._wvPrefDefault("enableFeeds"), true);
        assert.strictEqual(wv._wvPrefDefault("enableAppLinks"), false);
    });

    // Another build's defaults through _wvRegisterTableDefaults(version), never by
    // changing wv._version: the version is part of the wire tag (_wvWireTag), and
    // a collections-tree refresh inside that moment (the devOnly search-folders
    // default flips with it) re-wrapped under the borrowed tag and dropped the
    // search folders' twisty layer -- search-folders.spec.js failed after this
    // spec (dev.99 triage, 2026-11-27).
    it("a release build is on by default, as a pre-release; the user's OFF wins and survives an update", async function () {
        const version = wv._version;
        const tag = wv._wvWireTag();
        const hadUser = B().prefHasUserValue(KEY);
        const userVal = hadUser ? B().getBoolPref(KEY) : null;
        const settle = () => wvT.sleep(120);   // the people pref observer's 30 ms debounce, then its apply
        try {
            if (hadUser) B().clearUserPref(KEY);
            wv._wvRegisterTableDefaults("1.3.0");
            assert.isTrue(D().getBoolPref(KEY), "a release: default on");
            assert.isTrue(wv._wvPeopleOn(), "and the feature on");
            Zotero.Prefs.set("weavero.enablePeople", false);
            assert.isTrue(B().prefHasUserValue(KEY), "the user's OFF is stored");
            assert.isFalse(wv._wvPeopleOn(), "the user's OFF wins over the release default");
            // The same choice survives an update, either way.
            wv._wvRegisterTableDefaults("1.3.1-dev.1");
            assert.isFalse(wv._wvPeopleOn(), "still off on a pre-release");
            wv._wvRegisterTableDefaults("1.3.1");
            assert.isFalse(wv._wvPeopleOn(), "still off on the next release");
            B().clearUserPref(KEY);
            await settle();
            wv._wvRegisterTableDefaults("1.3.0-peoplenet.1");
            assert.isTrue(D().getBoolPref(KEY), "a pre-release: default on");
            assert.isTrue(wv._wvPeopleOn(), "and the feature on");
            assert.strictEqual(wv._version, version, "the build's version untouched");
            assert.strictEqual(wv._wvWireTag(), tag, "and so the wire tag");
        }
        finally {
            wv._wvRegisterTableDefaults();
            try { if (B().prefHasUserValue(KEY)) B().clearUserPref(KEY); } catch (e) {}
            if (hadUser) B().setBoolPref(KEY, userVal);
            await settle();
        }
        assert.isTrue(D().getBoolPref(KEY), "the build's own default is back");
    });
});
