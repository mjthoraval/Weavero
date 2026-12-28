import { assert } from "chai";
import { wvRowsNext, wvRowsReach, wvRowsRest } from "../../src/lib/rows-rest";

describe("rows-rest: how many rows a slice draws", () => {
    it("as many as hold the window for 8 ms, never fewer than 10 nor more than 150, at most twice the last", () => {
        assert.strictEqual(wvRowsNext(10, 4), 20);
        assert.strictEqual(wvRowsNext(20, 0), 40, "too short to be measured");
        assert.strictEqual(wvRowsNext(40, 16), 20);
        assert.strictEqual(wvRowsNext(12, 60), 10);
        assert.strictEqual(wvRowsNext(120, 2), 150);
    });
});

describe("rows-rest: a slice whose drawing fails", () => {
    /** What rows-rest.ts asks of a list; out of any window, so that only the keys draw. */
    class Rows {
        rows: number[] = [];
        style = { minHeight: "" };
        isConnected = false;
        ownerDocument = { defaultView: null };
        get lastElementChild(): { remove(): void } | null {
            const n = this.rows.length;
            return n ? this.at[n - 1] || (this.at[n - 1] = { remove: () => { this.rows.splice(n - 1, 1); this.at.length = n - 1; } }) : null;
        }
        private at: Array<{ remove(): void }> = [];
    }
    const all = { key: "a", ctrlKey: true, metaKey: true, altKey: false, shiftKey: false } as unknown as KeyboardEvent, down = { key: "ArrowDown" } as unknown as KeyboardEvent;
    const G = globalThis as unknown as { Zotero?: unknown };
    let was: unknown, logged: unknown[] = [];
    beforeEach(() => { was = G.Zotero; logged = []; G.Zotero = { isMac: false, logError: (e: unknown) => logged.push(e) }; });
    afterEach(() => { G.Zotero = was; });
    /** 5 rows there, of 60; the row `i` throws when `bad` says so. */
    function list(bad: (i: number) => boolean) {
        const l = new Rows(), el = l as unknown as HTMLElement, tries: number[] = [];
        l.rows = [0, 1, 2, 3, 4];
        wvRowsRest(el, 5, 60, (from, to) => {
            tries.push(from);
            for (let i = from; i < to; i++) { if (bad(i)) throw new Error("no name"); l.rows.push(i); }
            return true;
        });
        return { l, el, tries };
    }
    const upTo = (n: number): number[] => Array.from({ length: n }, (_x, i) => i);

    it("once: drawn again at once, no row left out, none twice", () => {
        let times = 1;
        const { l, el } = list((i) => i === 12 && times-- > 0);
        wvRowsReach(el, down);
        assert.deepEqual(l.rows, upTo(15));
        wvRowsReach(el, all);
        assert.deepEqual(l.rows, upTo(60));
        assert.strictEqual(l.style.minHeight, "", "nothing more to come");
        assert.lengthOf(logged, 0);
    });
    it("one bad row in the middle: the 59 others are there, in order, and one line in the log names its place", () => {
        const { l, el } = list((i) => i === 30);
        for (let k = 0; k < 3; k++) wvRowsReach(el, down);
        assert.deepEqual(l.rows, upTo(35).filter((i) => i !== 30));
        wvRowsReach(el, all);
        assert.deepEqual(l.rows, upTo(60).filter((i) => i !== 30));
        assert.strictEqual(l.style.minHeight, "", "nothing more to come");
        assert.lengthOf(logged, 1);
        assert.match(String(logged[0]), /1 of 60 rows .*: 31 .*no name/);
    });
    it("a list drawn up to a place each time (Cited by) is told which rows to leave out", () => {
        const l = new Rows(), el = l as unknown as HTMLElement;
        l.rows = [0, 1, 2, 3, 4];
        wvRowsRest(el, 5, 60, (_from, to, out) => {
            for (let i = l.rows.length ? l.rows[l.rows.length - 1] + 1 : 0; i < to; i++) if (!out.has(i)) { if (i === 30) throw new Error("no name"); l.rows.push(i); }
            return true;
        });
        for (let k = 0; k < 4; k++) wvRowsReach(el, down);
        wvRowsReach(el, all);
        assert.deepEqual(l.rows, upTo(60).filter((i) => i !== 30));
        assert.lengthOf(logged, 1);
    });
    it("every row throws: each is tried twice at most, then it ends, with one line in the log", () => {
        const { l, el, tries } = list(() => true);
        wvRowsReach(el, down);
        wvRowsReach(el, all);
        wvRowsReach(el, all);
        assert.deepEqual(l.rows, upTo(5));
        assert.lengthOf(tries, 2 + 55, "two slices, then their 55 rows one by one");
        assert.strictEqual(l.style.minHeight, "", "no empty room is kept for them");
        assert.lengthOf(logged, 1);
        assert.match(String(logged[0]), /55 of 60 rows .*: 6, 7, .*\.\.\./);
    });
    it("the list draws something else meanwhile: what was left out is told all the same, once", () => {
        const { el } = list((i) => i === 7);
        wvRowsReach(el, down);
        assert.lengthOf(logged, 0);
        wvRowsRest(el, 5, 5, () => true);
        assert.lengthOf(logged, 1);
    });
});
