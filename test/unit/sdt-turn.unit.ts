// lib/sdt-turn.ts: never two large structures in memory together. The pass's reading gives way to the
// reader's and the pane's, which never wait.
import { assert } from "chai";
import { wvSdtAlone, wvSdtHeld, wvSdtHold, wvSdtWhile } from "../../src/lib/sdt-turn";

const tick = () => new Promise<void>((r) => { setTimeout(r, 0); });

/** A pass whose pause ends at the next task, and whose waits are counted. */
function host(over: { onSleep?: () => void; halt?: () => boolean; pace?: () => Promise<void>; wake?: () => void } = {}) {
    const h = { sleeps: 0, pace: over.pace || tick, wake: over.wake || (() => {}), halt: over.halt || (() => false),
        sleep: async () => { h.sleeps++; if (over.onSleep) over.onSleep(); await tick(); } };
    return h;
}

/** A reading of `n` steps that says how many structures are in memory. */
const mem = { now: 0, most: 0 };
const up = () => { mem.now++; mem.most = Math.max(mem.most, mem.now); };
const reading = (n: number, starts: { n: number }) => async (pace: () => Promise<void>) => {
    starts.n++;
    up();
    try { for (let i = 0; i < n; i++) await pace(); return "list"; }
    finally { mem.now--; }
};

describe("one large structure at a time (lib/sdt-turn.ts)", () => {
    beforeEach(() => { mem.now = 0; mem.most = 0; assert.isFalse(wvSdtHeld(), "nothing left held"); });

    it("reads at once when nothing is held", async () => {
        const h = host(), starts = { n: 0 };
        assert.equal(await wvSdtAlone(true, h, reading(3, starts)), "list");
        assert.deepEqual([starts.n, h.sleeps], [1, 0]);
    });

    it("waits while the pane holds one, then reads", async () => {
        let held = true;
        wvSdtHold(() => held);
        const starts = { n: 0 };
        const h = host({ onSleep: () => { assert.equal(starts.n, 0, "not started while held"); if (h.sleeps === 3) held = false; } });
        assert.equal(await wvSdtAlone(true, h, reading(3, starts)), "list");
        assert.deepEqual([starts.n, h.sleeps], [1, 3]);
    });

    it("lets go of its paper when the pane asks, and reads it again afterwards", async () => {
        const starts = { n: 0 };
        let end: () => void = () => {};
        const h = host({ onSleep: () => { assert.equal(starts.n, 1, "not started again while the pane reads"); if (h.sleeps === 3) { mem.now--; end(); } } });
        const pass = wvSdtAlone(true, h, reading(50, starts));
        await tick(); await tick();
        assert.equal(starts.n, 1);
        const pane = wvSdtWhile(new Promise<void>((r) => { end = r; }));
        await tick();
        assert.equal(mem.now, 0, "the pass's is gone within a task");
        up();
        assert.equal(await pass, "list");
        await pane;
        assert.deepEqual([starts.n, mem.most], [2, 1]);
    });

    it("is woken from a long pause", async () => {
        let go: () => void = () => {}, wakes = 0, pauses = 0;
        const h = host({
            pace: () => { pauses++; return pauses === 1 ? new Promise<void>((r) => { go = r; }) : tick(); },
            wake: () => { wakes++; go(); },
        });
        const starts = { n: 0 };
        const pass = wvSdtAlone(true, h, reading(2, starts));
        await tick();
        await wvSdtWhile(tick());
        assert.equal(await pass, "list");
        assert.deepEqual([wakes, starts.n], [1, 2]);
        await wvSdtWhile(tick());
        assert.equal(wakes, 1, "no pass to wake any more");
    });

    it("a small one never waits, nor gives way", async () => {
        let held = true;
        wvSdtHold(() => held);
        const h = host(), starts = { n: 0 };
        assert.equal(await wvSdtAlone(false, h, reading(3, starts)), "list");
        assert.deepEqual([starts.n, h.sleeps], [1, 0]);
        held = false;
    });

    it("stops with the pass, waiting or reading", async () => {
        let held = true, halt = false;
        wvSdtHold(() => held);
        const h = host({ onSleep: () => { halt = true; }, halt: () => halt }), starts = { n: 0 };
        assert.isNull(await wvSdtAlone(true, h, reading(3, starts)));
        assert.equal(starts.n, 0);
        held = false;
    });

    it("a hold that never ends does not stop the pass for good", async () => {
        let held = true;
        wvSdtHold(() => held);
        const h = { ...host(), sleep: () => Promise.resolve() }, starts = { n: 0 };
        assert.equal(await wvSdtAlone(true, h, reading(3, starts)), "list");
        assert.equal(starts.n, 1);
        held = false;
    });

    it("a hold that is over goes with the next one, no pass asking", () => {
        const asked = [0, 0];
        wvSdtHold(() => { asked[0]++; return false; });
        wvSdtHold(() => { asked[1]++; return false; });
        const first = asked[0];
        assert.equal(first, 1, "asked once, when the second came");
        wvSdtHold(() => false);
        assert.deepEqual(asked, [1, 1], "the first is no longer there");
        assert.isFalse(wvSdtHeld());
    });

    it("an error of the reading is handed on, and a failed reading holds nothing", async () => {
        let said = "";
        try { await wvSdtAlone(true, host(), () => Promise.reject(new Error("bad pack"))); } catch (e) { said = (e as Error).message; }
        assert.equal(said, "bad pack");
        try { await wvSdtWhile(Promise.reject(new Error("no file"))); } catch (e) { said = (e as Error).message; }
        assert.equal(said, "no file");
        assert.isFalse(wvSdtHeld());
        wvSdtHold(() => { throw new Error("gone"); });
        assert.isFalse(wvSdtHeld());
    });
});
