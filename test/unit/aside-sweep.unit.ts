// modules/aside-sweep.ts: when the caches' unreadable copies are looked at. Never at the start; later, and only
// while nobody uses the computer; once a day after a whole pass. What goes: store-aside.unit.ts.
import { expect } from "chai";
import { wvAsideInit, wvAsideDestroy } from "../../src/modules/aside-sweep";

describe("modules/aside-sweep: when", () => {
    const G = globalThis as unknown as Record<string, unknown>;
    const NAMES = ["setTimeout", "clearTimeout", "IOUtils", "PathUtils", "Zotero"];
    const was: Record<string, unknown> = {};
    const real = globalThis.setTimeout;
    const MIN = 60000;
    let timers: Array<{ f: () => void; ms: number }> = [], listed = 0;
    beforeEach(() => {
        for (const k of NAMES) was[k] = G[k];
        timers = []; listed = 0;
        G.setTimeout = (f: () => void, ms: number) => { const t = { f, ms }; timers.push(t); return t; };
        G.clearTimeout = (t: { f: () => void; ms: number }) => { timers = timers.filter((x) => x !== t); };
        G.PathUtils = { join: (...a: string[]) => a.join("/"), filename: (p: string) => p };
        G.IOUtils = { getChildren: async () => { listed++; return []; } };
        G.Zotero = { DataDirectory: { dir: "/d" }, debug() {}, logError(e: unknown) { throw e; } };
    });
    afterEach(() => { wvAsideDestroy(); for (const k of NAMES) G[k] = was[k]; });
    const run = async () => { const t = timers.shift() as { f: () => void; ms: number }; t.f(); await new Promise((r) => real(r, 10)); };

    it("a quarter of an hour after the start; the user there: 5 minutes later; away: done, and again in a day", async () => {
        let idle = 0;
        wvAsideInit({ _wvSbIdleMs: () => idle });
        expect(listed, "nothing at the start").to.equal(0);
        expect(timers.map((t) => t.ms)).to.deep.equal([15 * MIN]);
        await run();
        expect(listed).to.equal(0);
        expect(timers.map((t) => t.ms)).to.deep.equal([5 * MIN]);
        idle = 3 * MIN;
        await run();
        expect(listed).to.be.greaterThan(0);
        expect(timers.map((t) => t.ms)).to.deep.equal([24 * 60 * MIN]);
    });

    it("not while Remove Built Data runs; off with the plugin", async () => {
        const host: { _wvDestroyed?: boolean; _wvSbCleaning?: unknown; _wvSbIdleMs(): number } = { _wvSbCleaning: {}, _wvSbIdleMs: () => 60 * MIN };
        wvAsideInit(host);
        await run();
        expect(listed).to.equal(0);
        wvAsideDestroy();
        expect(timers).to.deep.equal([]);
        wvAsideInit(host);
        host._wvDestroyed = true;
        await run();
        expect(listed).to.equal(0);
        expect(timers, "no timer after the end").to.deep.equal([]);
    });
});
