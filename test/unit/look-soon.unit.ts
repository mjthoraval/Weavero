// One look repeated for a while: one timer however often it is asked for, and none once it is over or stopped.
import { expect } from "chai";
import { WvLookSoon } from "../../src/lib/look-soon";

describe("lib/look-soon", () => {
    /** A clock moved by hand: what was asked of it, and how many timers it holds. */
    const world = (look = () => {}) => {
        const timers = new Map<number, { fn: () => void; ms: number; next: number }>();
        const w = {
            t: 0, made: 0, looks: 0, thrown: 0,
            get held() { return timers.size; },
            run(ms: number) {
                for (const end = w.t + ms; w.t < end;) {
                    w.t += 50;
                    for (const x of [...timers.values()]) if (x.next <= w.t) { x.next += x.ms; try { x.fn(); } catch (e) { w.thrown++; } }
                }
            },
            soon: null as unknown as WvLookSoon,
        };
        w.soon = new WvLookSoon(() => { w.looks++; look(); }, 250, 5000, {
            every: (fn, ms) => { timers.set(++w.made, { fn, ms, next: w.t + ms }); return w.made; },
            clear: (id) => { timers.delete(id as number); },
        });
        return w;
    };

    it("asked: it looks at once, then every 250 ms for 5 s, and no timer is left", () => {
        const w = world();
        w.soon.ask();
        expect([w.looks, w.held, w.soon.running]).to.deep.equal([1, 1, true]);
        w.run(5000);
        expect([w.looks, w.held, w.soon.running]).to.deep.equal([21, 0, false]);
        w.run(20000);
        expect(w.looks).to.equal(21);
    });
    it("thirty tabs restored in 3 s: one timer, which goes on for 5 s after the last", () => {
        const w = world();
        for (let i = 0; i < 30; i++) { w.soon.ask(); w.run(100); }
        expect([w.made, w.held]).to.deep.equal([1, 1]);
        w.run(4700);   // the last ask at 2900 + 5000 = 7900, to a turn of 250
        expect([w.t, w.held]).to.deep.equal([7700, 1]);
        w.run(200);
        expect([w.made, w.held]).to.deep.equal([1, 0]);
    });
    it("asked again after it ended: a new search", () => {
        const w = world();
        w.soon.ask(); w.run(6000); w.soon.ask();
        expect([w.made, w.held]).to.deep.equal([2, 1]);
    });
    it("stopped: no timer, no look, and a later ask starts nothing", () => {
        const w = world();
        w.soon.ask(); w.run(500); w.soon.stop();
        const n = w.looks;
        w.soon.ask(); w.run(6000);
        expect([w.looks, w.held, w.made]).to.deep.equal([n, 0, 1]);
    });
    it("a look that throws at every turn: it ends all the same", () => {
        const w = world(() => { if (w.looks > 1) throw new Error("WV-TEST"); });
        w.soon.ask(); w.run(6000);
        expect([w.looks, w.thrown, w.held]).to.deep.equal([21, 20, 0]);
    });
    it("stopped by the look itself: no timer either", () => {
        const w = world(() => { if (w.looks === 3) w.soon.stop(); });
        w.soon.ask(); w.run(6000);
        expect([w.looks, w.held]).to.deep.equal([3, 0]);
    });
});
