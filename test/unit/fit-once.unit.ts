import { assert } from "chai";
import { wvFit, wvFitLate, wvFitNow, wvFitTogether } from "../../src/lib/fit-once";

/** Lines whose reads are counted as Gecko lays out: one for the first read after a write. */
function page() {
    let dirty = false, laid = 0;
    const read = (): void => { if (dirty) { dirty = false; laid++; } };
    const line = (fitsAt: number, o: { steps?: number; can?: boolean } = {}) => {
        const el = {} as Element, l = { el, at: -1, puts: [] as number[] };
        return { ...l, line: l, fit: () => wvFit(el, { steps: o.steps || 3, ...(o.can === undefined ? {} : { can: () => { read(); return o.can!; } }), put: (s) => { if (l.at !== s) { l.at = s; dirty = true; } l.puts.push(s); }, over: () => { read(); return l.at < fitsAt; } }) };
    };
    return { line, read, write: () => { dirty = true; }, laid: () => laid };
}

describe("fit-once: lines that give way are measured together", () => {
    it("alone, a line takes the first shape that fits", () => {
        const p = page(), a = p.line(1);
        a.fit();
        assert.deepEqual(a.line.puts, [0, 1]);
    });
    it("the last shape is taken without a read", () => {
        const p = page(), a = p.line(9);
        a.fit();
        assert.deepEqual(a.line.puts, [0, 1, 2]);
        assert.equal(p.laid(), 2);
    });
    it("a line that tells its shape from the first reading: one layout, and it is not asked again; one that is not sure is measured", () => {
        const p = page(), a = p.line(2), b = p.line(1), c = p.line(2);
        const tell = (l: ReturnType<typeof p.line>, to: number) => wvFit(l.el, { steps: 3, put: (s) => { l.line.at = s; l.line.puts.push(s); p.write(); }, over: () => { p.read(); return l.line.at < to; }, to: () => to });
        wvFitTogether(() => { tell(a, 2); tell(b, 1); });
        assert.deepEqual([a.line.puts, b.line.puts], [[0, 2], [0, 1]]);
        assert.equal(p.laid(), 1);
        wvFit(c.el, { steps: 3, put: (s) => { c.line.at = s; c.line.puts.push(s); }, over: () => c.line.at < 2, to: (s) => s });
        assert.deepEqual(c.line.puts, [0, 1, 2]);
    });
    it("a line with nothing to measure keeps its shape", () => {
        const p = page(), a = p.line(1, { can: false });
        a.fit();
        assert.deepEqual(a.line.puts, []);
    });
    it("together: one layout for a shape, whatever the number of lines, each with its own shape", () => {
        const p = page(), ls = [0, 1, 2, 0, 1, 2].map((n) => p.line(n));
        wvFitTogether(() => { for (const l of ls) { l.fit(); assert.equal(l.line.at, -1); } });
        assert.deepEqual(ls.map((l) => l.line.at), [0, 1, 2, 0, 1, 2]);
        assert.equal(p.laid(), 2);
    });
    it("asked for twice, a line is fitted once, as asked last", () => {
        const p = page(), a = p.line(0), seen: string[] = [];
        wvFitTogether(() => {
            wvFit(a.el, { steps: 1, put: () => { seen.push("first"); }, over: () => false });
            wvFit(a.el, { steps: 1, put: () => { seen.push("last"); }, over: () => false });
        });
        assert.deepEqual(seen, ["last"]);
    });
    it("what measures more comes after the lines, and now when it is asked for", () => {
        const p = page(), a = p.line(0), seen: string[] = [];
        wvFitTogether(() => {
            wvFitLate(a.el, () => { seen.push("late at " + a.line.at); });
            a.fit();
            wvFitNow();
            seen.push("then");
        });
        assert.deepEqual(seen, ["late at 0", "then"]);
        wvFitLate(a.el, () => { seen.push("alone"); });
        assert.equal(seen[2], "alone");
    });
    it("an error leaves nothing waiting: the next line is fitted at once", () => {
        const p = page(), a = p.line(0);
        assert.throws(() => wvFitTogether(() => { throw new Error("x"); }), /x/);
        a.fit();
        assert.deepEqual(a.line.puts, [0]);
    });
    it("one that fails is told, and the others are fitted", () => {
        const p = page(), a = p.line(1), b = p.line(2), told: unknown[] = [], g = globalThis as { Zotero?: unknown }, was = g.Zotero;
        const bad = (at: "can" | "put" | "over") => wvFit({} as Element, { steps: 3, can: () => { if (at === "can") throw new Error(at); return true; }, put: () => { if (at === "put") throw new Error(at); }, over: () => { if (at === "over") throw new Error(at); return false; } });
        g.Zotero = { logError: (e: Error) => told.push(e.message) };
        try {
            wvFitTogether(() => { a.fit(); bad("can"); bad("put"); bad("over"); wvFitLate({} as Element, () => { throw new Error("late"); }); wvFitLate(a.el, () => told.push("done")); b.fit(); });
        }
        finally { g.Zotero = was; }
        assert.deepEqual([a.line.at, b.line.at], [1, 2]);
        assert.deepEqual(told, ["can", "put", "over", "late", "done"]);
    });
    it("one inside another is one", () => {
        const p = page(), a = p.line(0), b = p.line(0);
        wvFitTogether(() => { wvFitTogether(() => a.fit()); assert.equal(a.line.at, -1); b.fit(); });
        assert.equal(p.laid(), 1);
    });
});
