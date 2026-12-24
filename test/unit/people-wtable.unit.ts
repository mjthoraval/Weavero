// Node-tier unit tests for the Publications table's columns (src/modules/people-wtable.ts: their default order and what
// is read of the pref `weavero.people.workColumns`; pure) -- plain Node via `npm run test:unit`. The drawn table:
// test/people-wtable.spec.js.
import { expect } from "chai";
import { WV_PP_WT_COLS, wvPpWtColsRead } from "../../src/modules/people-wtable";

describe("modules/people-wtable -- the columns' order and the pref's form", () => {
    it("the In Your Libraries circle is the first column, left of the title (MJT 2026-12-22 12:40)", () => {
        expect([...WV_PP_WT_COLS]).to.deep.equal(["lib", "title", "authors", "year", "venue", "volume", "pages", "issue", "attach", "annots", "cited"]);
    });
    const STORED = {
        title: { width: 333, ordinal: 0 },
        authors: { ordinal: 1, shown: false },
        year: { ordinal: 2, sortDirection: -1 },
        venue: { ordinal: 3 },
        lib: { ordinal: 7 },
        cited: { ordinal: 8 },
    };
    it("an order stored before (form 2, form 1, none) is dropped once: the widths, the sort and the columns shown stay", () => {
        for (const v of [2, 1, undefined]) {
            expect(wvPpWtColsRead(JSON.stringify(Object.assign(v ? { v } : {}, STORED))), "form " + v).to.deep.equal({
                title: { width: 333 }, authors: { shown: false }, year: { sortDirection: -1 },
            });
        }
    });
    it("an order the user makes from now on (form 3) is kept, the circle moved included", () => {
        expect(wvPpWtColsRead(JSON.stringify(Object.assign({ v: 3 }, STORED)))).to.deep.equal(STORED);
    });
});
