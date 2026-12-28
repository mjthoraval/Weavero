// lib/schema-ready.ts: Zotero's start-up update waited for, with an end (G42, 2026-12-27).
import { expect } from "chai";
import { wvSchemaReady } from "../../src/lib/schema-ready";

describe("wvSchemaReady", () => {
    it("ended well: true, at once", async () => {
        const t0 = Date.now();
        expect(await wvSchemaReady(Promise.resolve(true), 5000)).to.equal(true);
        expect(await wvSchemaReady(undefined, 5000), "nothing to wait for").to.equal(true);
        expect(Date.now() - t0).to.be.lessThan(1000);
    });
    it("refused: false, never a refusal", async () => {
        expect(await wvSchemaReady(Promise.reject(new Error("styles")), 5000)).to.equal(false);
    });
    it("never ended: false after the limit", async () => {
        expect(await wvSchemaReady(new Promise(() => {}), 30)).to.equal(false);
    });
});
