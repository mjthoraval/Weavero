// Node-tier tests for src/lib/update-channel.ts -- the opt-in beta channel's pure part (MJT 2026-12-09:
// "an opt-in beta model ... always get the latest version immediately"): Mozilla's version order, the kind of
// a build, the Zotero range of a manifest entry, and the choice the hourly check makes. The in-Zotero
// update-version-order.spec.js checks that the comparator here agrees with Gecko's Services.vc.compare.
import { expect } from "chai";
import {
    wvUpdCompare, wvUpdKind, wvUpdFits, wvUpdEntries, wvUpdChoose, wvUpdIssueUrl,
} from "../../src/lib/update-channel";

describe("lib/update-channel -- version order (Mozilla's rule)", () => {
    const less: Array<[string, string]> = [
        ["1.4.0-beta.2", "1.4.0"],          // a beta sorts below its release
        ["1.3.0", "1.4.0-beta.1"],          // and above the release before it
        ["1.4.0-beta.9", "1.4.0-beta.10"],  // numbers compare as numbers
        ["1.3.1-dev.5", "1.3.1"],           // a -dev build below its release
        ["1.3.1-betaopt.2", "1.3.1"],       // a branch build below its release
        ["1.3.1-dev.5", "1.4.0-beta.1"],    // a beta of the next minor overtakes a dev build
        ["1.3.0", "1.3.0.1"],
        ["1.3", "1.3.1"],
        ["10.0.8", "11.0.0-beta.4"],
        ["11.0.0-beta.4", "11.0.0"],
        ["11.0.0", "11.*"],                 // "*" is above every number
    ];
    for (const [a, b] of less) {
        it(a + " < " + b, () => {
            expect(wvUpdCompare(a, b)).to.be.below(0);
            expect(wvUpdCompare(b, a)).to.be.above(0);
        });
    }
    it("equal versions compare 0, a missing part is 0", () => {
        expect(wvUpdCompare("1.3.0", "1.3.0")).to.equal(0);
        expect(wvUpdCompare("1.3", "1.3.0")).to.equal(0);
    });
});

describe("lib/update-channel -- the kind of a build", () => {
    it("release, beta, test", () => {
        expect(wvUpdKind("1.3.0")).to.equal("release");
        expect(wvUpdKind("1.4.0-beta.3")).to.equal("beta");
        expect(wvUpdKind("1.3.1-dev.5")).to.equal("test");
        expect(wvUpdKind("1.3.0-citetab.11")).to.equal("test");
        expect(wvUpdKind("1.3.1-betaopt.2")).to.equal("test");   // a branch named "beta..." is not a beta
        expect(wvUpdKind("1.3.1-issue48.dev.1")).to.equal("test");
        expect(wvUpdKind("")).to.equal("test");
    });
});

describe("lib/update-channel -- the Zotero range of an entry", () => {
    const e = (min?: string, max?: string) => ({ version: "1.4.0", update_link: "x", applications: { zotero: { strict_min_version: min, strict_max_version: max } } });
    it("inside, below, above, open ends", () => {
        expect(wvUpdFits(e("10.0", "11.*"), "11.0.0-beta.4")).to.equal(true);
        expect(wvUpdFits(e("10.0", "11.*"), "11.0.3")).to.equal(true);
        expect(wvUpdFits(e("10.0", "11.*"), "9.0.2")).to.equal(false);
        expect(wvUpdFits(e("10.0", "10.*"), "11.0.0")).to.equal(false);
        expect(wvUpdFits(e(undefined, undefined), "11.0.0")).to.equal(true);
    });
});

describe("lib/update-channel -- reading a manifest", () => {
    it("the entries of the add-on, nothing for another id or a broken file", () => {
        const m = { addons: { "weavero@mjthoraval": { updates: [{ version: "1.3.0", update_link: "a" }, { version: "1.4.0-beta.3", update_link: "b" }] } } };
        expect(wvUpdEntries(m, "weavero@mjthoraval").map(x => x.version)).to.deep.equal(["1.3.0", "1.4.0-beta.3"]);
        expect(wvUpdEntries(m, "other@x")).to.deep.equal([]);
        expect(wvUpdEntries(null, "weavero@mjthoraval")).to.deep.equal([]);
        expect(wvUpdEntries({ addons: { "weavero@mjthoraval": { updates: [{ version: 3 }, { update_link: "z" }] } } }, "weavero@mjthoraval")).to.deep.equal([]);
    });
});

describe("lib/update-channel -- what a check does", () => {
    const ent = (v: string, max = "11.*") => ({ version: v, update_link: "https://example.invalid/" + v + ".xpi", update_hash: "sha512:00", applications: { zotero: { strict_min_version: "10.0", strict_max_version: max } } });
    const betaJson = [ent("1.3.0"), ent("1.4.0-beta.3")];
    const app = "11.0.0";

    it("beta on, a newer beta: install when Zotero updates Weavero by itself", () => {
        const r = wvUpdChoose({ installed: "1.3.0", beta: true, app, betaEntries: betaJson, releaseEntries: [ent("1.3.0")], autoUpdate: true });
        expect(r.action).to.equal("install");
        expect(r.entry!.version).to.equal("1.4.0-beta.3");
    });
    it("beta on, automatic updates off for Weavero: offer, never install (MJT Q5)", () => {
        const r = wvUpdChoose({ installed: "1.3.0", beta: true, app, betaEntries: betaJson, releaseEntries: [], autoUpdate: false });
        expect(r.action).to.equal("offer");
        expect(r.entry!.version).to.equal("1.4.0-beta.3");
    });
    it("beta on, already the newest: up to date", () => {
        const r = wvUpdChoose({ installed: "1.4.0-beta.3", beta: true, app, betaEntries: betaJson, releaseEntries: [], autoUpdate: true });
        expect(r.action).to.equal("none");
        expect(r.reason).to.equal("latest");
    });
    it("beta on, the release overtook the beta: the release, not an older beta", () => {
        const r = wvUpdChoose({ installed: "1.4.0-beta.3", beta: true, app, betaEntries: [ent("1.4.0"), ent("1.4.0-beta.3")], releaseEntries: [], autoUpdate: true });
        expect(r.action).to.equal("install");
        expect(r.entry!.version).to.equal("1.4.0");
    });
    it("an entry outside this Zotero's range is never chosen", () => {
        const r = wvUpdChoose({ installed: "1.3.0", beta: true, app: "12.0.0", betaEntries: [ent("1.3.0", "12.*"), ent("1.4.0-beta.3", "11.*")], releaseEntries: [], autoUpdate: true });
        expect(r.action).to.equal("none");
    });
    it("beta off: Weavero installs nothing itself (Zotero's own updater follows update.json)", () => {
        const r = wvUpdChoose({ installed: "1.4.0-beta.3", beta: false, app, betaEntries: betaJson, releaseEntries: [ent("1.3.0")], autoUpdate: true });
        expect(r.action).to.equal("none");
        expect(r.reason).to.equal("off");
    });
    it("beta off, Check Now: the newest release above the installed one, as Zotero's Check for Updates would", () => {
        let r = wvUpdChoose({ installed: "1.3.0", beta: false, manual: true, app, betaEntries: betaJson, releaseEntries: [ent("1.3.1"), ent("1.4.0-beta.9")], autoUpdate: true });
        expect(r.action).to.equal("install");
        expect(r.entry.version).to.equal("1.3.1");
        expect(r.reason).to.equal("release");
        r = wvUpdChoose({ installed: "1.3.0", beta: false, manual: true, app, betaEntries: [], releaseEntries: [ent("1.3.1")], autoUpdate: false });
        expect(r.action).to.equal("offer");
        // A beta kept after betas were turned off: nothing until a release above it.
        r = wvUpdChoose({ installed: "1.4.0-beta.3", beta: false, manual: true, app, betaEntries: [], releaseEntries: [ent("1.3.1")], autoUpdate: true });
        expect(r.action).to.equal("none");
        expect(r.reason).to.equal("latest");
    });
    it("a test build is never replaced, even with betas on; a newer release is offered (MJT Q6)", () => {
        for (const v of ["1.3.1-dev.5", "1.3.1-betaopt.2", "1.3.0-citetab.11"]) {
            const r = wvUpdChoose({ installed: v, beta: true, app, betaEntries: [ent("1.4.0-beta.3")], releaseEntries: [ent("1.3.1")], autoUpdate: true });
            expect(r.action, v).to.equal("offer");
            expect(r.entry!.version, v).to.equal("1.3.1");
            expect(r.reason, v).to.equal("test-build");
        }
    });
    it("a test build with no newer release: nothing", () => {
        const r = wvUpdChoose({ installed: "1.3.1-dev.5", beta: false, app, betaEntries: [], releaseEntries: [ent("1.3.0")], autoUpdate: true });
        expect(r.action).to.equal("none");
        expect(r.reason).to.equal("test-build");
    });
});

describe("lib/update-channel -- the Beta report link (MJT 2026-12-09, Q3)", () => {
    it("opens the beta form with the title prefix and the versions filled in", () => {
        const u = new URL(wvUpdIssueUrl("mjthoraval/Weavero", "1.4.0-beta.3", "11.0.0", "Windows"));
        expect(u.origin + u.pathname).to.equal("https://github.com/mjthoraval/Weavero/issues/new");
        expect(u.searchParams.get("template")).to.equal("beta.yml");
        expect(u.searchParams.get("title")).to.equal("[Beta 1.4.0-beta.3] ");
        expect(u.searchParams.get("weavero")).to.equal("1.4.0-beta.3");
        expect(u.searchParams.get("zotero")).to.equal("11.0.0");
        // labels come from the form's own `labels:` key: a labels= parameter needs label permission (404 for testers)
        expect(u.searchParams.has("labels")).to.equal(false);
    });
});
