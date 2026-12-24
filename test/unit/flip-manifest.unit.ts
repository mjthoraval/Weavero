// Node-tier tests for ci/flip-lib.mjs -- what flip.yml writes on the rolling `release` tag (MJT 2026-12-09:
// the beta channel). update.json: the newest release only. update-beta.json: what a beta tester should have,
// the newest beta that is ABOVE the newest release, and the newest release -- so a stable patch flipped during a
// beta line no longer hides the beta (1.2.6, flipped on 6 Dec between 1.3.0-beta.2 and beta.3, did).
// Since 2026-12-23 both also keep the last release that runs on an older Zotero (1.4.0 needs Zotero 10.0.10; 1.3.x runs
// on Zotero 9 and 10.0.0 to 10.0.9 too): the second describe.
import { expect } from "chai";
import { wvFlipManifests } from "../../ci/flip-lib.mjs";
import { wvUpdEntries, wvUpdNewest } from "../../src/lib/update-channel";

const ID = "weavero@mjthoraval";
const ent = (v: string) => ({ version: v, update_link: "https://github.com/mjthoraval/Weavero/releases/download/v" + v + "/weavero.xpi", update_hash: "sha512:" + v, applications: { zotero: { strict_min_version: "10.0", strict_max_version: "11.*" } } });
const file = (...vs: string[]) => ({ addons: { [ID]: { updates: vs.map(ent) } } });
const versions = (m: any) => m ? m.addons[ID].updates.map((u: any) => u.version) : null;

describe("ci/flip-lib -- the manifests a flip writes", () => {
    it("a beta flip: update-beta.json keeps the release beside the beta; update.json untouched", () => {
        const out = wvFlipManifests({ id: ID, entry: ent("1.4.0-beta.1"), currentBeta: file("1.3.0") });
        expect(versions(out.beta)).to.deep.equal(["1.4.0-beta.1", "1.3.0"]);
        expect(out.release).to.equal(null);
    });
    it("the next beta replaces the previous beta, the release stays", () => {
        const out = wvFlipManifests({ id: ID, entry: ent("1.4.0-beta.2"), currentBeta: file("1.4.0-beta.1", "1.3.0") });
        expect(versions(out.beta)).to.deep.equal(["1.4.0-beta.2", "1.3.0"]);
    });
    it("a stable patch during a beta line keeps the beta (the 1.2.6 case)", () => {
        const out = wvFlipManifests({ id: ID, entry: ent("1.3.1"), currentBeta: file("1.4.0-beta.2", "1.3.0") });
        expect(versions(out.beta)).to.deep.equal(["1.4.0-beta.2", "1.3.1"]);
        expect(versions(out.release)).to.deep.equal(["1.3.1"]);
    });
    it("the release of the beta line drops the beta", () => {
        const out = wvFlipManifests({ id: ID, entry: ent("1.4.0"), currentBeta: file("1.4.0-beta.3", "1.3.1") });
        expect(versions(out.beta)).to.deep.equal(["1.4.0"]);
        expect(versions(out.release)).to.deep.equal(["1.4.0"]);
    });
    it("stopping a bad beta: a flip on the previous good beta replaces it", () => {
        const out = wvFlipManifests({ id: ID, entry: ent("1.4.0-beta.2"), currentBeta: file("1.4.0-beta.3", "1.3.1") });
        expect(versions(out.beta)).to.deep.equal(["1.4.0-beta.2", "1.3.1"]);
    });
    it("stopping a bad beta line: a flip on the release drops every beta", () => {
        const out = wvFlipManifests({ id: ID, entry: ent("1.3.1"), currentBeta: file("1.4.0-beta.3", "1.3.1"), dropBeta: true });
        expect(versions(out.beta)).to.deep.equal(["1.3.1"]);
    });
    it("no current file (the first flip, or an old one-entry file)", () => {
        expect(versions(wvFlipManifests({ id: ID, entry: ent("1.4.0-beta.1"), currentBeta: null }).beta)).to.deep.equal(["1.4.0-beta.1"]);
        expect(versions(wvFlipManifests({ id: ID, entry: ent("1.4.0-beta.1"), currentBeta: file("1.4.0-beta.0") }).beta)).to.deep.equal(["1.4.0-beta.1"]);
    });
    it("the entry is written as given (hash, link, range)", () => {
        const out = wvFlipManifests({ id: ID, entry: ent("1.3.1"), currentBeta: null });
        expect(out.release.addons[ID].updates[0]).to.deep.equal(ent("1.3.1"));
    });
});

describe("ci/flip-lib -- the last release for an older Zotero stays beside the newest", () => {
    // 1.3.x runs on Zotero 9 to 11, 1.4.0 and later on 10.0.10 to 11.
    const zent = (v: string) => { const e = ent(v); e.applications.zotero.strict_min_version = /^1\.3\./.test(v) ? "9.0" : "10.0.10"; return e; };
    const zfile = (...vs: string[]) => ({ addons: { [ID]: { updates: vs.map(zent) } } });
    /** One flip over the two files as they are. */
    const flip = (v: string, release: any, beta: any, o: object = {}) => wvFlipManifests({ id: ID, entry: zent(v), currentRelease: release, currentBeta: beta, ...o });
    /** What a copy at `installed` takes on Zotero `app`: the plugin's own pick, which test/update-version-order.spec.js
     *  checks against Gecko's order. */
    const takes = (m: any, app: string, installed = "1.3.10") => { const e = wvUpdNewest(wvUpdEntries(m, ID), installed, app); return e ? e.version : null; };

    it("the release of 1.4.0: both files keep 1.3.11, and each Zotero takes its own", () => {
        const out = flip("1.4.0", zfile("1.3.11"), zfile("1.4.0-beta.2", "1.3.11"));
        for (const m of [out.release, out.beta]) {
            expect(versions(m)).to.deep.equal(["1.4.0", "1.3.11"]);
            expect(takes(m, "9.0.6")).to.equal("1.3.11");
            expect(takes(m, "10.0.11")).to.equal("1.4.0");
            expect(takes(m, "11.0")).to.equal("1.4.0");
            expect(takes(m, "9.0.6", "1.3.11"), "nothing more on Zotero 9").to.equal(null);
        }
        expect(out.release!.addons[ID].updates[1], "its entry as it was: hash, link, range").to.deep.equal(zent("1.3.11"));
    });
    it("Zotero 10.0.0 to 10.0.9 goes with Zotero 9: 1.3.11, also from a beta flip; from 10.0.10 on, the newest", () => {
        const beta = flip("1.4.0-beta.1", zfile("1.3.11"), zfile("1.3.11"));
        expect(versions(beta.beta)).to.deep.equal(["1.4.0-beta.1", "1.3.11"]);
        const out = flip("1.4.0", zfile("1.3.11"), beta.beta);
        for (const [m, newest] of [[beta.beta, "1.4.0-beta.1"], [out.release, "1.4.0"], [out.beta, "1.4.0"]] as const) {
            for (const app of ["9.0.6", "10.0", "10.0.8", "10.0.9"]) {
                expect(takes(m, app), newest + " on " + app).to.equal("1.3.11");
                expect(takes(m, app, "1.3.11"), newest + " on " + app + ", 1.3.11 installed").to.equal(null);
            }
            for (const app of ["10.0.10", "10.0.11", "11.0"]) expect(takes(m, app), newest + " on " + app).to.equal(newest);
        }
    });
    it("without 1.3.11, it is 1.3.10", () => {
        expect(versions(flip("1.4.0", zfile("1.3.10"), zfile("1.3.10")).release)).to.deep.equal(["1.4.0", "1.3.10"]);
    });
    it("one of the two files missing: the other one gives the older release", () => {
        const a = flip("1.4.0", null, zfile("1.3.11")), b = flip("1.4.0", zfile("1.3.11"), null);
        for (const m of [a.release, a.beta, b.release, b.beta]) expect(versions(m)).to.deep.equal(["1.4.0", "1.3.11"]);
    });
    it("the releases after it keep it too, and only the newest of each", () => {
        const out = flip("1.4.1", zfile("1.4.0", "1.3.11"), zfile("1.4.0", "1.3.11"));
        expect(versions(out.release)).to.deep.equal(["1.4.1", "1.3.11"]);
        expect(versions(out.beta)).to.deep.equal(["1.4.1", "1.3.11"]);
    });
    it("a beta flip after 1.4.0: the beta above both releases, update.json untouched", () => {
        const out = flip("1.5.0-beta.1", zfile("1.4.0", "1.3.11"), zfile("1.4.0", "1.3.11"));
        expect(versions(out.beta)).to.deep.equal(["1.5.0-beta.1", "1.4.0", "1.3.11"]);
        expect(out.release).to.equal(null);
        expect(takes(out.beta, "9.0.6")).to.equal("1.3.11");
        expect(takes(out.beta, "11.0")).to.equal("1.5.0-beta.1");
    });
    it("drop_beta: the betas go, both releases stay", () => {
        const out = flip("1.4.0", zfile("1.4.0", "1.3.11"), zfile("1.5.0-beta.1", "1.4.0", "1.3.11"), { dropBeta: true });
        expect(versions(out.beta)).to.deep.equal(["1.4.0", "1.3.11"]);
        expect(versions(out.release)).to.deep.equal(["1.4.0", "1.3.11"]);
    });
    it("1.3.12 for Zotero 9 after 1.4.0 (newer: keep): 1.4.0 and the beta stay, 1.3.12 replaces 1.3.11", () => {
        const out = flip("1.3.12", zfile("1.4.0", "1.3.11"), zfile("1.5.0-beta.1", "1.4.0", "1.3.11"), { newer: "keep" });
        expect(versions(out.release)).to.deep.equal(["1.4.0", "1.3.12"]);
        expect(versions(out.beta)).to.deep.equal(["1.5.0-beta.1", "1.4.0", "1.3.12"]);
        expect(takes(out.release, "9.0.6", "1.3.11")).to.equal("1.3.12");
        expect(takes(out.release, "10.0.11", "1.3.11")).to.equal("1.4.0");
        expect(takes(out.release, "11.0", "1.4.0"), "a copy at 1.4.0 stays there").to.equal(null);
    });
    it("a bad 1.4.0 stopped by a flip on 1.3.11 (newer: remove): 1.4.0 is offered no more", () => {
        const out = flip("1.3.11", zfile("1.4.0", "1.3.11"), zfile("1.4.0", "1.3.11"), { newer: "remove" });
        expect(versions(out.release)).to.deep.equal(["1.3.11"]);
        expect(versions(out.beta)).to.deep.equal(["1.3.11"]);
    });
    it("the same tag means either: without the choice the flip refuses, and names both", () => {
        for (const v of ["1.3.11", "1.3.12"]) {
            expect(() => flip(v, zfile("1.4.0", "1.3.11"), zfile("1.4.0", "1.3.11")), v).to.throw(/1\.4\.0.*keep.*remove/s);
        }
    });
    it("a bad 1.4.1 stopped by a flip on 1.4.0 asks nothing, and keeps 1.3.11", () => {
        const out = flip("1.4.0", zfile("1.4.1", "1.3.11"), zfile("1.4.1", "1.3.11"));
        expect(versions(out.release)).to.deep.equal(["1.4.0", "1.3.11"]);
        expect(versions(out.beta)).to.deep.equal(["1.4.0", "1.3.11"]);
    });
    it("a bad 1.3.12 stopped by a flip on 1.3.11 (newer: keep): 1.4.0 stays", () => {
        const out = flip("1.3.11", zfile("1.4.0", "1.3.12"), zfile("1.4.0", "1.3.12"), { newer: "keep" });
        expect(versions(out.release)).to.deep.equal(["1.4.0", "1.3.11"]);
    });
    it("a release with the same Zotero range leaves no older one behind (1.3.11 over 1.3.10)", () => {
        const out = flip("1.3.11", zfile("1.3.10"), zfile("1.4.0-beta.1", "1.3.10"));
        expect(versions(out.release)).to.deep.equal(["1.3.11"]);
        expect(versions(out.beta)).to.deep.equal(["1.4.0-beta.1", "1.3.11"]);
    });
});
