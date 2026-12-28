import { expect } from "chai";
import { wvNextTask } from "../../src/lib/timers";

describe("lib/timers -- the next task", () => {
    const G = globalThis as unknown as { Services?: unknown; setTimeout: unknown };
    const had = G.Services, real = G.setTimeout;
    let timers = 0;
    beforeEach(() => { timers = 0; G.setTimeout = (f: () => void) => { timers++; queueMicrotask(f); return 0; }; });
    afterEach(() => { G.setTimeout = real; if (had === undefined) delete G.Services; else G.Services = had; });
    it("waits for the main thread's queue, not for a timer", async () => {
        const queue: Array<() => void> = []; let done = false;
        G.Services = { tm: { dispatchToMainThread: (f: () => void) => { queue.push(f); } } };
        const p = wvNextTask().then(() => { done = true; });
        await Promise.resolve(); await Promise.resolve();
        expect([queue.length, timers, done]).to.deep.equal([1, 0, false]);
        queue[0](); await p;
        expect([timers, done]).to.deep.equal([0, true]);
    });
    it("still goes on when the queue refuses the task", async () => {
        G.Services = { tm: { dispatchToMainThread: () => { throw new Error("shutting down"); } } };
        await wvNextTask();
        expect(timers).to.equal(1);
    });
});
