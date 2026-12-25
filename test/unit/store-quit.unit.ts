// lib/store.ts, "THE QUIT WAITS": the writes issued and not yet on the disk hold Gecko's profile-before-change, by ONE
// blocker that exists only while there are some, for WV_STORE_QUIT_MS at most. Until 2026-12-24 nothing held it: a write
// behind an earlier one of its file was lost with the quit. Real quits of a real Zotero: test/quit/run.mjs.
import { expect } from "chai";
import { wvStoreWrite, WV_STORE_QUIT_MS } from "../../src/lib/store";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const later = globalThis.setTimeout;
const tick = () => new Promise<void>((r) => { later(r, 0); });
const settle = async () => { for (let i = 0; i < 20; i++) await tick(); };

describe("lib/store: a quit waits for the writes in progress", function () {
    // The cases run on turns of a 0 ms timer, about 15 ms each on Windows: 160 of them took 1.7 s of
    // mocha's 2 s, and went over beside a build (2026-12-25).
    this.timeout(30000);
    const saved: Record<string, any> = {};
    /** The blockers of the phase now, and every one ever added. */
    let blockers: { name: string; hold: () => Promise<void> }[] = [];
    let added = 0;
    let refuse = false;
    /** The writes that reached the disk's door: `go` lets one through, `fail` refuses it. */
    let doors: { path: string; go: () => void; fail: () => void }[] = [];
    let log: string[] = [];
    let timers: { fn: () => void; ms: number }[] = [];
    const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout };

    before(() => { for (const k of ["IOUtils", "PathUtils", "Zotero", "setTimeout", "clearTimeout"]) saved[k] = G[k]; });
    after(() => { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; } });
    beforeEach(() => {
        blockers = []; added = 0; refuse = false; doors = []; log = []; timers = [];
        G.PathUtils = { parent: (p: string) => p.replace(/\/[^/]*$/, ""), filename: (p: string) => p.replace(/^.*\//, "") };
        G.Zotero = { debug: (s: string) => { log.push(s); } };
        G.IOUtils = {
            makeDirectory: async () => {},
            writeUTF8: (path: string) => new Promise<void>((go, no) => { doors.push({ path, go, fail: () => no(new Error("refused")) }); }),
            profileBeforeChange: {
                addBlocker(name: string, hold: () => Promise<void>) { if (refuse) throw new Error("phase over"); added++; blockers.push({ name, hold }); },
                removeBlocker(hold: () => Promise<void>) { blockers = blockers.filter((b) => b.hold !== hold); },
            },
        };
        // The long timers (the limit, the retries' waits) fire by hand; a 0 ms one as always.
        G.setTimeout = (fn: () => void, ms?: number) => { if (!ms) return real.set(fn, 0); const t = { fn, ms }; timers.push(t); return t; };
        G.clearTimeout = (t: any) => { if (timers.includes(t)) timers = timers.filter((x) => x !== t); else real.clear(t); };
    });
    // Zotero ends after a quit; here the module goes on, its blocker with it: one more write, ended with nobody waiting, takes it away.
    afterEach(async () => {
        void wvStoreWrite("/d/last.json", {});
        for (let i = 0; i < 5; i++) { doors.splice(0).forEach((d) => d.go()); await settle(); }
        expect(blockers.length).to.equal(0);
    });

    /** The phase begins: every blocker asked. `over` once all have answered. */
    const quit = () => { const st = { over: false }; void Promise.all(blockers.map((b) => b.hold())).then(() => { st.over = true; }); return st; };
    const go = async (name: string) => {
        await settle();
        const i = doors.findIndex((d) => d.path === "/d/" + name);
        expect(i, name + " at the disk's door").to.be.at.least(0);
        doors.splice(i, 1)[0].go();
        await settle();
        await new Promise<void>((r) => real.set(r, 5));
    };

    it("no blocker without a write; one for several; gone with the last", async () => {
        expect(blockers.length).to.equal(0);
        void wvStoreWrite("/d/a.json", { v: 1 });
        void wvStoreWrite("/d/a.json", { v: 2 });
        void wvStoreWrite("/d/b.json", { v: 1 });
        expect([blockers.length, added]).to.deep.equal([1, 1]);
        await go("a.json"); await go("b.json");
        expect(blockers.length, "a.json's second write is not done").to.equal(1);
        await go("a.json");
        expect(blockers.length).to.equal(0);
        void wvStoreWrite("/d/a.json", { v: 3 });
        expect([blockers.length, added], "a later write holds again").to.deep.equal([1, 2]);
        await go("a.json");
        expect(blockers.length).to.equal(0);
    });

    it("the quit goes on when the last write is on the disk, not before; the limit's timer is taken away", async () => {
        void wvStoreWrite("/d/a.json", { v: 1 });
        void wvStoreWrite("/d/a.json", { v: 2 });
        const q = quit();
        await go("a.json");
        expect(q.over, "the second write waits").to.equal(false);
        await go("a.json");
        expect([q.over, timers.length, log.length]).to.deep.equal([true, 0, 0]);
    });

    it("the chain table dropped by our own shutdown changes nothing", async () => {
        void wvStoreWrite("/d/a.json", { v: 1 });
        delete G.Zotero._wvStoreChains;
        const q = quit();
        await settle();
        expect(q.over).to.equal(false);
        await go("a.json");
        expect(q.over).to.equal(true);
    });

    it("a write issued by the caller that awaited the last one is waited for too", async () => {
        void wvStoreWrite("/d/a.json", { v: 1 }).then(() => wvStoreWrite("/d/b.json", { v: 1 }));
        const q = quit();
        await go("a.json");
        expect(q.over).to.equal(false);
        await go("b.json");
        expect(q.over).to.equal(true);
    });

    it("at the limit the quit goes on, and the log names each file once", async () => {
        void wvStoreWrite("/d/a.json", { v: 1 });
        void wvStoreWrite("/d/a.json", { v: 2 });
        void wvStoreWrite("/d/b.json", { v: 1 });
        const q = quit();
        await settle();
        const limit = timers.filter((t) => t.ms === WV_STORE_QUIT_MS);
        expect([q.over, limit.length]).to.deep.equal([false, 1]);
        limit[0].fn();
        await settle();
        expect(q.over).to.equal(true);
        expect(log).to.deep.equal(["[Weavero] quit: gave up waiting for a.json, b.json"]);
        expect(WV_STORE_QUIT_MS, "far below Gecko's 60 s").to.be.at.most(15000);
    });

    it("a write that fails for good lets the quit go", async () => {
        const w = wvStoreWrite("/d/a.json", { v: 1 }, { report: true });
        const q = quit();
        for (let i = 0; i < 4; i++) {
            await settle();
            doors.splice(0).forEach((d) => d.fail());
            await settle();
            const retry = timers.filter((t) => t.ms !== WV_STORE_QUIT_MS);
            timers = timers.filter((t) => !retry.includes(t));
            retry.forEach((t) => t.fn());
        }
        expect((await w).ok).to.equal(false);
        await new Promise<void>((r) => real.set(r, 5));
        expect(q.over).to.equal(true);
    });

    it("the blocker refused (the phase is over), or no such phase: the write goes on", async () => {
        refuse = true;
        const a = wvStoreWrite("/d/a.json", { v: 1 }, { report: true });
        await go("a.json");
        expect((await a).ok).to.equal(true);
        refuse = false;
        delete G.IOUtils.profileBeforeChange;
        const b = wvStoreWrite("/d/b.json", { v: 1 }, { report: true });
        await go("b.json");
        expect((await b).ok).to.equal(true);
    });
});
