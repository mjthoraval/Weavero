// Node-tier tests for ci/flip-lib.mjs -- what flip.yml writes on the rolling `release` tag (MJT 2026-12-09:
// the beta channel). update.json: the newest release only. update-beta.json: what a beta tester should have,
// the newest beta that is ABOVE the newest release, and the newest release -- so a stable patch flipped during a
// beta line no longer hides the beta (1.2.6, flipped on 6 Dec between 1.3.0-beta.2 and beta.3, did).
import { expect } from "chai";
import { wvFlipManifests } from "../../ci/flip-lib.mjs";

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
