// Node-tier tests for src/lib/prefs-guard.ts -- the settings an imported file or a saved copy
// never brings -- and for the prefs table against it: a key that looks like one of them and is
// not held fails here, so a setting added later cannot be forgotten.
import { expect } from "chai";
import { WV_PG_GROUPS, wvPgGroup, wvPgSplit, wvPgRefused } from "../../src/lib/prefs-guard";
import { WV_PREFS, WV_PREF_VALUES } from "../../src/modules/prefs-table";

describe("lib/prefs-guard -- the settings a file never brings", () => {
    it("the update settings, app links and their schemes, the skipped question, links to files", () => {
        for (const k of ["updates.beta", "updates.betaUrl", "updates.releaseUrl", "updates.auto", "updates.lastRun", "updates.somethingNew", "updates"]) expect(wvPgGroup(k), k).to.equal("updates");
        for (const k of ["enableAppLinks", "enableFileScheme", "enableVscodeScheme", "enableZoomScheme", "enableSomethingNewScheme", "appLinkHandlersSkipped", "appLinkPromptsSkipped"]) expect(wvPgGroup(k), k).to.equal("app-links");
        for (const k of ["enableAppLinksSkipConfirm", "appLinksOpened"]) expect(wvPgGroup(k), k).to.equal("skip-confirm");
        for (const k of ["remoteFileLinks", "remoteFileLinksOpened", "localFileLinksOpened"]) expect(wvPgGroup(k), k).to.equal("file-links");
    });
    it("every other setting is brought, a near name and a key Weavero does not know included", () => {
        for (const k of ["enableFilters", "tabGroups", "updatesX", "enableSchemes", "enableUriUtilities", "some.future.key", "constructor", "toString", ""]) expect(wvPgGroup(k), k).to.equal(null);
    });
    it("no key of the prefs table that looks like one of these is missed", () => {
        const like = /updat|scheme|app-?link|file-?link|skip-?confirm|handler|trust|remote/i;
        const keys = [...Object.keys(WV_PREFS), ...Object.keys(WV_PREF_VALUES)].filter((k) => like.test(k));
        expect(keys.length).to.be.greaterThan(20);
        expect(keys.filter((k) => !wvPgGroup(k)), "add them to lib/prefs-guard.ts, or narrow the pattern here").to.deep.equal([]);
    });
    it("splits a file's prefs, and leaves the file's object as it was", () => {
        const prefs = { enableFilters: false, "updates.beta": true, enableMailtoScheme: true };
        expect(wvPgSplit(prefs)).to.deep.equal({ take: { enableFilters: false }, held: { "updates.beta": true, enableMailtoScheme: true } });
        expect(Object.keys(prefs)).to.have.length(3);
        expect(wvPgSplit(null)).to.deep.equal({ take: {}, held: {} });
    });
});

describe("lib/prefs-guard -- what a dialog names", () => {
    const here = (o: Record<string, unknown>) => (k: string) => o[k];
    it("the groups whose value differs from the one here, in a fixed order, each once", () => {
        const held = { remoteFileLinks: true, enableAppLinksSkipConfirm: true, enableMailtoScheme: true, enableTelScheme: true, "updates.betaUrl": "https://example.org/u.json" };
        expect(wvPgRefused(held, here({}))).to.deep.equal(WV_PG_GROUPS);
        expect(wvPgRefused(held, here({ ...held, enableTelScheme: false }))).to.deep.equal(["app-links"]);
    });
    it("nothing when the file agrees with what is here: the same value, or off and empty where nothing is set", () => {
        expect(wvPgRefused({ "updates.beta": true }, here({ "updates.beta": true }))).to.deep.equal([]);
        expect(wvPgRefused({ enableAppLinks: false, "updates.betaUrl": "" }, here({}))).to.deep.equal([]);
        expect(wvPgRefused(null, here({}))).to.deep.equal([]);
    });
    it("off in the file where it is on here is named too: it is not taken either", () => {
        expect(wvPgRefused({ enableAppLinks: false }, here({ enableAppLinks: true }))).to.deep.equal(["app-links"]);
    });
    it("this installation's own records are held without a word", () => {
        expect(wvPgRefused({ "updates.lastCheck": "1", "updates.lastResult": "ok", "updates.lastRun": "1.3.0", appLinkHandlersSkipped: "x", appLinkPromptsSkipped: "x" }, here({}))).to.deep.equal([]);
    });
});
