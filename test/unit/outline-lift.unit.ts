import { assert } from "chai";
import { wvOlRemoveLifting } from "../../src/lib/outline-lift";

type E = { t: string; indentLevel?: number | null };
const read = (s: string): E[] => s.split(" ").map((x) => { const [t, l] = x.split(":"); return { t, indentLevel: Number(l) }; });
const cut = (s: string, t: string) => { const a = read(s); wvOlRemoveLifting(a, a.findIndex((e) => e.t === t)); return a.map((e) => e.t + ":" + e.indentLevel).join(" "); };

describe("outline-lift: an entry deleted, what was under it takes its place", () => {
    it("the children one level up, what is under them with them; the rest untouched", () => {
        assert.strictEqual(cut("1:0 1.1:1 2:0 2.1:1 2.1.1:2 2.2:1 3:0 3.1:1", "2"), "1:0 1.1:1 2.1:0 2.1.1:1 2.2:0 3:0 3.1:1");
    });
    it("a section inside a chapter", () => {
        assert.strictEqual(cut("1:0 1.1:1 1.1.1:2 1.2:1 2:0", "1.1"), "1:0 1.1.1:1 1.2:1 2:0");
    });
    it("nothing under it: it alone goes", () => {
        assert.strictEqual(cut("1:0 2:0 3:0", "2"), "1:0 3:0");
        assert.strictEqual(cut("1:0 1.1:1", "1.1"), "1:0");
    });
    it("a level skipped: the children come to its place, not under the entry before", () => {
        assert.strictEqual(cut("1:0 2:0 a:2 b:3 c:1 d:2 3:0", "2"), "1:0 a:0 b:1 c:0 d:1 3:0");
    });
    it("no level is level 0; no such entry changes nothing", () => {
        const a: E[] = [{ t: "x" }, { t: "y", indentLevel: 1 }, { t: "z", indentLevel: null }];
        wvOlRemoveLifting(a, 0);
        assert.deepEqual(a, [{ t: "y", indentLevel: 0 }, { t: "z", indentLevel: null }]);
        wvOlRemoveLifting(a, 7);
        assert.lengthOf(a, 2);
    });
});
