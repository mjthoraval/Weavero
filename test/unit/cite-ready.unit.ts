// src/lib/cite-ready.ts: the paper's list read in small steps before its pages ask for it. Invented works only.
import { expect } from "chai";
import { wvCrAsks, wvCrForget, wvCrReady } from "../../src/lib/cite-ready";
import type { WvCrHost } from "../../src/lib/cite-ready";
import { wvCfPrepare } from "../../src/lib/cite-find";
import type { WvCfEntry } from "../../src/lib/cite-find";

const g = globalThis as unknown as { Zotero?: unknown };
/** `n` entries; `read` gets the number of each one whose boxes are looked at, which only its reading does here. */
function listOf(n: number, read: number[], bad = -1): WvCfEntry[] {
    return Array.from({ length: n }, (_, k) => {
        const e = { label: "[" + (k + 1) + "]", text: "[" + (k + 1) + "] A. Orbel, Beads in a tray, J. Trays " + (k + 1) + " (2015) 1." } as WvCfEntry;
        Object.defineProperty(e, "rects", { enumerable: true, get: () => {
            if (k === bad) throw new Error("a dead entry");
            if (read[read.length - 1] !== k) read.push(k);
            return undefined;
        } });
        return e;
    });
}
/** Who asks: `open` says what a reader shows, `told` the views told; `ms` null: a step's own time. */
function hostOf(open: (v: object) => boolean | null = () => true, ms: number | null = 0): WvCrHost & { told: object[] } {
    const told: object[] = [];
    return { told, open, done: (v) => { told.push(v); }, stepMs: () => (ms === null ? undefined : ms) };
}
const later = (ms = 60) => new Promise<void>((r) => { setTimeout(r, ms); });
/** Until `is`, 8 s at most (a step's pause is a timer here, 16 ms on some computers). */
async function until(is: () => boolean): Promise<void> { for (let i = 0; i < 400 && !is(); i++) await later(20); }

describe("lib/cite-ready -- the list read in small steps", function () {
    this.timeout(20000);   // `until` waits 8 s at most, twice in a case: a busy computer passed the 2 s of mocha (2026-12-31)
    let was: unknown, errors: unknown[];
    beforeEach(() => { was = g.Zotero; errors = []; g.Zotero = { logError: (e: unknown) => { errors.push(e); } }; });
    afterEach(() => { g.Zotero = was; });

    it("one entry a step here, never the whole list in the task that asks; the views told once, then it is ready", async () => {
        const read: number[] = [], es = listOf(12, read), h = hostOf(), a = {}, b = {};
        expect(wvCrReady(es, a, h)).to.equal(false);
        expect(read, "the first step").to.deep.equal([0]);
        expect(wvCrReady(es, b, h), "asked again: the same reading").to.equal(false);
        expect(read).to.deep.equal([0]);
        expect([wvCrAsks(a), wvCrAsks(b)]).to.deep.equal([true, true]);
        await until(() => h.told.length >= 2);
        expect(read, "each entry once, in order").to.deep.equal(es.map((_e, i) => i));
        expect(h.told).to.deep.equal([a, b]);
        expect([wvCrAsks(a), wvCrAsks(b)], "nothing waits any more").to.deep.equal([false, false]);
        expect(wvCrReady(es, a, h)).to.equal(true);
        const fresh = wvCfPrepare(listOf(12, []));
        expect(wvCfPrepare(es).parsed, "as one read afresh").to.deep.equal(fresh.parsed);
        expect(errors).to.deep.equal([]);
    });
    it("a busy Zotero: the steps go before the ordinary tasks that wait, and after input and a paint", async () => {
        // The main thread's queue as Gecko keeps it: the highest priority first, then the order of arrival (4: normal, 6: input, 7: a paint).
        const q: { p: number; n: number; run: () => void }[] = [], said: string[] = [], sv = globalThis as unknown as { Services?: unknown }, had = sv.Services;
        let n = 0;
        const put = (run: () => void, p = 4) => { q.push({ p, n: n++, run }); };
        sv.Services = { tm: { dispatchToMainThread: put } };
        try {
            const read: number[] = [], es = listOf(5, read), h = hostOf();
            for (let i = 0; i < 20; i++) put(() => { said.push("work"); });
            expect(wvCrReady(es, {}, h)).to.equal(false);
            for (let turn = 0; turn < 60 && q.length; turn++) {
                if (turn === 1) { put(() => { said.push("click"); }, 6); put(() => { said.push("paint"); }, 7); }
                q.sort((x, y) => y.p - x.p || x.n - y.n);
                const before = read.length;
                (q.shift() as { run: () => void }).run();
                await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
                if (read.length > before) said.push("step");
            }
            expect(h.told).to.have.lengthOf(1);
            expect(said.slice(0, 7), "one entry a step").to.deep.equal(["step", "paint", "click", "step", "step", "step", "work"]);
        }
        finally { sv.Services = had; }
    });
    it("a short list is read at once, as an empty one", () => {
        const read: number[] = [], h = hostOf(() => true, null), v = {};
        expect(wvCrReady(listOf(8, read), v, h)).to.equal(true);
        expect(read).to.have.lengthOf(8);
        expect(wvCrReady([], v, h)).to.equal(true);
        expect([wvCrAsks(v), h.told.length]).to.deep.equal([false, 0]);
    });
    it("the tab closed meanwhile: it stops, without an error, and tells nobody; opened again, it goes on to its end", async () => {
        const read: number[] = [], es = listOf(60, read), v = {};
        let open = true;
        const h = hostOf(() => open);
        wvCrReady(es, v, h);
        open = false;
        await later();
        const n = read.length;
        expect(n).to.be.below(20);
        await later();
        expect(read.length, "stopped").to.equal(n);
        expect([wvCrAsks(v), h.told.length, errors.length]).to.deep.equal([false, 0, 0]);
        const w = {}, all = hostOf();
        expect(wvCrReady(es, w, all)).to.equal(false);
        await until(() => all.told.length > 0);
        expect(all.told).to.deep.equal([w]);
    });
    it("a view given up (wvCrForget), and the plugin gone, stop it too; another view that waits keeps it", async () => {
        const r1: number[] = [], r2: number[] = [], r3: number[] = [], a = {}, b = {}, c = {}, d = {};
        const h = hostOf(() => false), gone = hostOf(() => null);
        const one = listOf(12, r1), two = listOf(12, r2), three = listOf(12, r3);
        wvCrReady(one, a, h); wvCrForget(a);
        wvCrReady(two, b, h); wvCrReady(two, c, h); wvCrForget(b);
        wvCrReady(three, d, gone);
        await until(() => h.told.length > 0);
        expect([r1.length, r2.length, r3.length]).to.deep.equal([1, 12, 1]);
        expect(h.told, "a view no reader was seen to show waits as well (one being made)").to.deep.equal([c]);
        expect([a, b, c, d].map(wvCrAsks)).to.deep.equal([false, false, false, false]);
    });
    it("a list replaced by another: the view waits for the new one alone; two papers each get their own", async () => {
        const old: number[] = [], r1: number[] = [], r2: number[] = [], a = {}, b = {}, h = hostOf();
        wvCrReady(listOf(12, old), a, h);
        const one = listOf(12, r1), two = listOf(15, r2);
        wvCrReady(one, a, h); wvCrReady(two, b, h);
        await until(() => h.told.length >= 2);
        expect([old.length, r1.length, r2.length]).to.deep.equal([1, 12, 15]);
        expect(h.told).to.have.members([a, b]);
        expect(h.told).to.have.lengthOf(2);
    });
    it("a list that cannot be read: the view is told all the same, once, and the error goes to the log", async () => {
        const h = hostOf(), v = {}, es = listOf(12, [], 5);
        expect(wvCrReady(es, v, h)).to.equal(false);
        await until(() => h.told.length > 0);
        await later();
        expect(h.told).to.deep.equal([v]);
        expect(errors.map((e) => (e as Error).message)).to.deep.equal(["a dead entry"]);
        expect(wvCrReady(es, v, h), "not begun again").to.equal(true);
    });
    it("a reader half gone, whose open() throws: that view is let go, never waited for without end; another one still gets its list", async () => {
        const read: number[] = [], es = listOf(12, read), a = {}, b = {}, h = hostOf((v) => { if (v === a) throw new Error("a dead reader"); return true; });
        expect(wvCrReady(es, a, h), "asked: no error in the page's drawing").to.equal(false);
        expect(wvCrReady(es, b, h)).to.equal(false);
        await until(() => h.told.length > 0);
        expect(h.told).to.deep.equal([b]);
        expect([wvCrAsks(a), wvCrAsks(b)]).to.deep.equal([false, false]);
        expect(wvCrReady(es, a, h), "the list is read").to.equal(true);
        // It alone: the reading stops, and a view that asks later has it begun again.
        const r2: number[] = [], two = listOf(12, r2), c = {}, only = hostOf(() => { throw new Error("a dead reader"); }), later2 = hostOf();
        expect(wvCrReady(two, c, only)).to.equal(false);
        await later();
        expect([wvCrAsks(c), only.told.length, r2.length]).to.deep.equal([false, 0, 1]);
        expect(wvCrReady(two, c, later2)).to.equal(false);
        await until(() => later2.told.length > 0);
        expect(later2.told).to.deep.equal([c]);
    });
    it("a reading that ends on an error of its own: the list counts as read and the views are told", async () => {
        const es = listOf(12, []), v = {}, h = hostOf();
        let asked = 0;
        h.stepMs = () => { if (++asked > 3) throw new Error("no clock"); return 0; };
        expect(wvCrReady(es, v, h)).to.equal(false);
        await until(() => h.told.length > 0);
        expect([h.told.length, wvCrAsks(v), wvCrReady(es, v, h)]).to.deep.equal([1, false, true]);
        expect(errors.map((e) => (e as Error).message)).to.deep.equal(["no clock"]);
    });
    it("with its own time a step ends once its time is over", () => {
        const read: number[] = [], es = listOf(4000, read), t0 = Date.now();
        expect(wvCrReady(es, {}, hostOf(() => null, null))).to.equal(false);
        expect(read.length).to.be.within(1, 3999);
        expect(Date.now() - t0, "ms, 6 and one entry").to.be.below(40);
    });
});
