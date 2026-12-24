// Node-tier tests for ci/flip-lib.mjs wvTakesLatest -- which release GitHub's "Latest" names, and so what the README's
// download link gives (2026-12-23: a patch for Zotero 9 after 1.4.0 must not take it).
import { expect } from "chai";
import { wvTakesLatest } from "../../ci/flip-lib.mjs";

// As GitHub lists them: newest first by date, the rolling tag among them.
const NOW = ["v1.4.0", "v1.3.11", "v1.3.10", "release", "v1.2.6", ""];

describe("ci/flip-lib, wvTakesLatest -- which release becomes GitHub's Latest", () => {
    it("the next release does", () => {
        for (const v of ["1.4.1", "1.5.0", "2.0.0"]) expect(wvTakesLatest(v, NOW), v).to.equal(true);
    });
    it("a patch on an older line does not (1.3.12 after 1.4.0)", () => {
        for (const v of ["1.3.12", "1.2.7"]) expect(wvTakesLatest(v, NOW), v).to.equal(false);
    });
    it("numbers, not text: 1.3.10 is above 1.3.9, and 1.10.0 above 1.9.0", () => {
        expect(wvTakesLatest("1.3.10", ["v1.3.9"])).to.equal(true);
        expect(wvTakesLatest("1.3.9", ["v1.3.10"])).to.equal(false);
        expect(wvTakesLatest("1.10.0", ["v1.9.0"])).to.equal(true);
        expect(wvTakesLatest("1.9.1", ["v1.10.0"])).to.equal(false);
    });
    it("the highest version decides, wherever it stands in the list", () => {
        expect(wvTakesLatest("1.3.12", ["v1.3.11", "v1.4.0", "v1.2.6"])).to.equal(false);
    });
    it("a version with a suffix never does, and one in the list does not count", () => {
        for (const v of ["1.5.0-beta.1", "1.5.0-rc.1", "1.5.0-dev.3"]) expect(wvTakesLatest(v, NOW), v).to.equal(false);
        expect(wvTakesLatest("1.4.1", [...NOW, "v1.5.0-beta.2"])).to.equal(true);
    });
    it("the first release, and tags that name no version", () => {
        expect(wvTakesLatest("1.0.0", [])).to.equal(true);
        expect(wvTakesLatest("1.0.0", ["release", "test-builds", ""])).to.equal(true);
    });
    it("the same version, already out, does not", () => {
        expect(wvTakesLatest("1.4.0", NOW)).to.equal(false);
    });
});
