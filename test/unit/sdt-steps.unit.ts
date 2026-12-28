// Node-tier unit tests for lib/sdt.ts wvSdtMaterializeSteps (review of tworefs, 2026-12-17,
// finding 1): a pack's structure read one compressed chunk at a time, with a pause between steps,
// is the structure materialize() gives in one block; a pause after which the work is no longer
// wanted ends it. The pack reader is a stand-in with the module's own shape (index.chunkBlockStarts,
// getMetadata, getCatalog, getBlocks, materialize); the real module is read in Zotero by
// test/refs-cites.spec.js.
import { assert } from "chai";
import { wvSdtMaterializeSteps } from "../../src/lib/sdt";

/** A reader of `chunks` chunks of `per` top-level blocks each; `clock.t` moves 5 ms per chunk read. */
function fakeReader(chunks: number, per: number, clock: { t: number }) {
    const starts: number[] = [];
    for (let c = 0; c <= chunks; c++) starts.push(c * per);
    const block = (i: number) => ({ type: "paragraph", content: [{ text: "block " + i }] });
    return {
        header: { schemaVersion: "1.0" },
        index: { chunkBlockStarts: starts },
        reads: 0,
        async getMetadata() { return { processor: { type: "pdf" } }; },
        async getCatalog() { return { pages: [{ label: "1" }] }; },
        async getBlocks(a: number, b: number) {
            this.reads++;
            clock.t += 5;
            const out = [];
            for (let i = a; i <= b; i++) out.push(block(i));
            return out;
        },
        async materialize() {
            const content = [];
            for (let i = 0; i < chunks * per; i++) content.push(block(i));
            return { schemaVersion: "1.0", metadata: await this.getMetadata(), catalog: await this.getCatalog(), content };
        },
    };
}

describe("lib/sdt -- a pack read in steps (wvSdtMaterializeSteps)", () => {
    it("gives what materialize() gives, one chunk per read, with a pause each time the step's time has passed", async () => {
        const clock = { t: 0 };
        const rd = fakeReader(10, 3, clock);
        let pauses = 0;
        const got = await wvSdtMaterializeSteps(rd, async () => { pauses++; }, () => false, 8, () => clock.t);
        assert.deepEqual(got, await rd.materialize());
        assert.equal(rd.reads, 10, "one read per chunk");
        // 5 ms a chunk, a pause once 8 ms have passed: after every second chunk.
        assert.equal(pauses, 5, "paused between steps");
    });

    it("stops at a pause once the work is no longer wanted", async () => {
        const clock = { t: 0 };
        const rd = fakeReader(10, 3, clock);
        let pauses = 0;
        const got = await wvSdtMaterializeSteps(rd, async () => { pauses++; }, () => pauses >= 2, 8, () => clock.t);
        assert.isNull(got);
        assert.isBelow(rd.reads, 10, "the rest never read");
    });

    it("a reader without the chunk index is materialized in one go", async () => {
        const clock = { t: 0 };
        const rd = fakeReader(2, 2, clock);
        const bare = { materialize: () => rd.materialize() };
        assert.deepEqual(await wvSdtMaterializeSteps(bare, async () => {}, () => false), await rd.materialize());
    });
    it("an empty chunk is not read", async () => {
        const clock = { t: 0 }, rd = fakeReader(2, 3, clock);
        rd.index.chunkBlockStarts.splice(1, 0, 3);   // 0, 3, 3, 6
        assert.deepEqual(await wvSdtMaterializeSteps(rd, async () => {}, () => false, 8, () => clock.t), await rd.materialize());
        assert.equal(rd.reads, 2);
    });
});
