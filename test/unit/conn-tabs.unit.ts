// The tab of the Connections window's right side, inside what its filter line says (src/modules/connections-tabs.ts).

import { assert } from "chai";
import { wvCfNone, wvCfSame } from "../../src/lib/conn-filter";
import { wvScopeNext } from "../../src/lib/scope-chip";
import { wvConnTabJoin, wvConnTabSplit } from "../../src/modules/connections-tabs";

describe("connections-tabs: the diamond and the tab are one switch", () => {
    const st = { ...wvCfNone(), text: "drops", kinds: { inc: ["citing"], exc: ["links"] } };
    const press = (tab: "map" | "similar", kind: string, alt = false) => { const on = wvConnTabJoin(st, tab); return wvConnTabSplit({ ...on, kinds: wvScopeNext(on.kinds, kind, alt) }); };

    it("there and back changes no filter", () => {
        for (const tab of ["map", "similar"] as const) {
            const back = wvConnTabSplit(wvConnTabJoin(st, tab));
            assert.strictEqual(back.tab, tab);
            assert.deepEqual(back.st, st);
            assert.isTrue(wvCfSame(back.st, st));
        }
        assert.deepEqual(st.kinds, { inc: ["citing"], exc: ["links"] }, "what was given is not changed");
    });
    it("a click on the diamond opens its tab, or goes back; Alt+click hides nothing", () => {
        assert.strictEqual(press("map", "similar").tab, "similar");
        assert.strictEqual(press("similar", "similar").tab, "map");
        for (const tab of ["map", "similar"] as const) assert.strictEqual(press(tab, "similar", true).tab, "map");
        for (const tab of ["map", "similar"] as const) for (const alt of [false, true]) assert.deepEqual(press(tab, "similar", alt).st, st);
    });
    it("another kind filters and leaves the tab", () => {
        for (const tab of ["map", "similar"] as const) {
            const got = press(tab, "references");
            assert.strictEqual(got.tab, tab);
            assert.sameMembers(got.st.kinds.inc, ["citing", "references"]);
        }
    });
});
