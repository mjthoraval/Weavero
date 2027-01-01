// The queue of a collections tree's rebuilds (search-folders.ts _wvSfReload over group-fold.ts _wvGfReloadKeep): one that
// never ends holds neither the next one nor who waits for it, and the tree's select events come back. The clock is the test's.
import { expect } from "chai";
import { searchFoldersMethods } from "../../src/modules/search-folders";
import { groupFoldMethods } from "../../src/modules/group-fold";

interface Queue { _wvSfReload(cv: object): Promise<void>; _wvSfReloadDiag(cv: object): { busy: boolean }; _wvGfReloadsRunning(cv: object): number }

describe("the queue of a collections tree's rebuilds", function () {
    const G = globalThis as unknown as Record<string, unknown>, realTimeout = globalThis.setTimeout, realNow = Date.now;
    const saved: Record<string, PropertyDescriptor | undefined> = {};
    let now = 0, timers: { f: () => void; at: number }[] = [];
    const flush = async () => { for (let i = 0; i < 5; i++) await new Promise<void>((ok) => { realTimeout(ok, 0); }); };
    const pass = async (ms: number) => {
        now += ms;
        for (const t of timers.filter((x) => x.at <= now)) { timers = timers.filter((x) => x !== t); t.f(); }
        await flush();
    };
    const plugin = () => Object.defineProperties({ _wvWireTag: () => "t", _wvDestroyed: false }, { ...groupFoldMethods, ...searchFoldersMethods }) as unknown as Queue;
    /** A tree whose rebuilds end when the test says so: `ends[i]()`. */
    const tree = () => {
        const ends: (() => void)[] = [];
        const cv = {
            ends, _rows: [], domEl: null, tree: null, getRow: () => ({ id: "L1" }), restoreSelection: async () => true,
            selection: { selectEventsSuppressed: false, selected: new Set([0]), focused: 0, select() {}, toggleSelect() {} },
            refresh: () => new Promise<void>((ok) => { ends.push(ok); }),
        };
        return cv;
    };

    beforeEach(() => {
        for (const k of ["Zotero", "setTimeout", "clearTimeout"]) saved[k] = Object.getOwnPropertyDescriptor(G, k);
        now = 1000; timers = [];
        G.Zotero = { debug() {}, logError() {} };
        G.setTimeout = (f: () => void, ms: number) => { const t = { f, at: now + ms }; timers.push(t); return t; };
        G.clearTimeout = (t: unknown) => { timers = timers.filter((x) => x !== t); };
        Date.now = () => now;
    });
    afterEach(() => {
        Date.now = realNow;
        for (const k of Object.keys(saved)) { const d = saved[k]; if (d) Object.defineProperty(G, k, d); else delete G[k]; }
    });

    it("one that never ends: the next runs, both askers go on, the tree hears selections", async () => {
        const p = plugin(), cv = tree(), done: string[] = [];
        p._wvSfReload(cv).then(() => done.push("first"));
        p._wvSfReload(cv).then(() => done.push("second"));
        await flush();
        expect(cv.ends.length, "one at a time").to.equal(1);
        await pass(10000);
        expect(cv.ends.length, "the next one started").to.equal(2);
        cv.ends[1]();
        await flush();
        expect(done).to.deep.equal(["first", "second"]);
        expect(p._wvSfReloadDiag(cv).busy, "the queue is free").to.equal(false);
        expect(p._wvGfReloadsRunning(cv), "the hung one counts no more").to.equal(0);
        expect(cv.selection.selectEventsSuppressed, "select events held").to.equal(false);
    });

    it("one that never ends, alone: the select events come back too", async () => {
        const p = plugin(), cv = tree();
        p._wvSfReload(cv);
        await flush();
        expect(cv.selection.selectEventsSuppressed, "held while it runs").to.equal(true);
        await pass(10000);
        await pass(100);
        expect(cv.selection.selectEventsSuppressed).to.equal(false);
        expect(p._wvSfReloadDiag(cv).busy).to.equal(false);
    });

    it("one that ends late, after another ran: the tree is drawn once more; a slow one alone: not", async () => {
        const p = plugin(), cv = tree();
        p._wvSfReload(cv);
        p._wvSfReload(cv);
        await flush();
        await pass(10000);
        cv.ends[1]();
        await flush();
        cv.ends[0]();
        await flush();
        expect(cv.ends.length, "once more").to.equal(3);
        cv.ends[2]();
        await flush();
        const slow = tree();
        p._wvSfReload(slow);
        await flush();
        await pass(10000);
        slow.ends[0]();
        await flush();
        expect(slow.ends.length, "a slow one alone").to.equal(1);
        expect(slow.selection.selectEventsSuppressed).to.equal(false);
    });

    // Second reading, 2026-12-31: at 10 s each time, every late end asked for one more, over the one under way.
    it("rebuilds of 12 s each, two asked for: a few runs, then the queue is free", async () => {
        const p = plugin(), cv = tree();
        let runs = 0;
        cv.refresh = () => { runs++; return new Promise<void>((ok) => { timers.push({ f: ok, at: now + 12000 }); }); };
        p._wvSfReload(cv);
        p._wvSfReload(cv);
        await flush();
        for (let s = 0; s < 90; s++) await pass(1000);
        expect(runs).to.equal(3);
        expect(p._wvSfReloadDiag(cv).busy, "the queue is free").to.equal(false);
        expect(cv.selection.selectEventsSuppressed).to.equal(false);
        expect(timers.length, "nothing left on the clock").to.equal(0);
    });

    it("rebuilds that end: no wait, nothing left on the clock", async () => {
        const p = plugin(), cv = tree();
        const both = Promise.all([p._wvSfReload(cv), p._wvSfReload(cv)]);
        await flush();
        cv.ends[0]();
        await flush();
        cv.ends[1]();
        await both;
        expect(cv.ends.length).to.equal(2);
        expect(timers.length).to.equal(0);
        expect(cv.selection.selectEventsSuppressed).to.equal(false);
    });
});
