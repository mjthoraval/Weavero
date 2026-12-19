// Node-tier tests for scripts/update-url.mjs -- the update_url baked into each XPI (MJT 2026-12-09, Q1 and
// Q6): a release and a beta point at the stable update.json (the beta channel is a Weavero setting, not a URL);
// a -dev or branch build at update-dev.json, a file never published, so Zotero's daily check never replaces it.
import { expect } from "chai";
import { wvUpdateUrl, wvBuildKind } from "../../scripts/update-url.mjs";

const BASE = "https://github.com/mjthoraval/Weavero/releases/download/release/";

describe("scripts/update-url -- update_url by version", () => {
    it("a release and a beta: update.json", () => {
        expect(wvUpdateUrl("1.3.0")).to.equal(BASE + "update.json");
        expect(wvUpdateUrl("1.4.0-beta.3")).to.equal(BASE + "update.json");
    });
    it("a -dev or branch build: update-dev.json (never published)", () => {
        expect(wvUpdateUrl("1.3.1-dev.1")).to.equal(BASE + "update-dev.json");
        expect(wvUpdateUrl("1.3.1-betaopt.2")).to.equal(BASE + "update-dev.json");
        expect(wvUpdateUrl("1.3.0-citetab.11")).to.equal(BASE + "update-dev.json");
        expect(wvUpdateUrl("0.21.2-issue48.dev.1")).to.equal(BASE + "update-dev.json");
    });
    it("a release candidate (-rc.N): update.json, so it updates to the release", () => {
        expect(wvUpdateUrl("1.3.8-rc.5")).to.equal(BASE + "update.json");
        expect(wvUpdateUrl("1.3.8-rcx.5")).to.equal(BASE + "update-dev.json");
        expect(wvBuildKind("1.3.8-rc.5")).to.equal("test");
    });
    it("another repository", () => {
        expect(wvUpdateUrl("1.3.0", "someone/weavero-fork")).to.equal("https://github.com/someone/weavero-fork/releases/download/release/update.json");
    });
    it("the kind agrees with the runtime's (src/lib/update-channel.ts)", () => {
        expect(wvBuildKind("1.3.0")).to.equal("release");
        expect(wvBuildKind("1.4.0-beta.10")).to.equal("beta");
        expect(wvBuildKind("1.4.0-betaX")).to.equal("test");
    });
});
