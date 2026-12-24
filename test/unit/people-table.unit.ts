// Node-tier unit tests for the Researchers table's stored columns
// (src/modules/people-table.ts wvPpColsParse over lib/people-list.ts
// WV_PP_TABLE_COLS, pure: no Zotero at import or call time) -- plain Node via
// `npm run test:unit`. The drawn table: test/people-contacts.spec.js,
// test/people-table.spec.js.
//
// The pref `weavero.people.columns` of a user of 1.3.0-dev.118 and earlier
// names six columns (name, institution, country, papers, phd, tags). Three
// came after it (MJT 2026-12-02): papersMine, papersGroups, advisor. What was
// stored must read back as it was, and the new columns must find their place
// in an order the user chose (lib wvPpColsOrder).
import { expect } from "chai";
import { wvPpColsParse } from "../../src/modules/people-table";
import { wvPpColsOrder } from "../../src/lib/people-list";

describe("modules/people-table -- wvPpColsParse()", () => {
    // Widths from a resize, an order from a title dragged (PhD year first), the sort on Papers, Country shown by hand.
    const OLD = {
        phd: { width: 60, ordinal: 0 },
        name: { width: 369, ordinal: 1 },
        institution: { width: 560, ordinal: 2 },
        country: { ordinal: 3, shown: true },
        papers: { width: 244, ordinal: 4, sortDirection: -1 },
        tags: { ordinal: 5 },
    };

    it("a pref stored before the new columns reads back whole: widths, ordinals, the sort, shown", () => {
        expect(wvPpColsParse(JSON.stringify(OLD))).to.deep.equal(OLD);
        expect(wvPpColsParse(OLD)).to.deep.equal(OLD);
    });
    it("its order holds once the new columns join: My Library and Group Libraries after the total, the advisor after the PhD year", () => {
        const o = wvPpColsOrder(wvPpColsParse(JSON.stringify(OLD)));
        expect(Object.keys(o).sort((x, y) => o[x] - o[y])).to.deep.equal(["phd", "advisor", "name", "disagree", "institution", "country", "papers", "papersMine", "papersGroups", "tags"]);
    });
    it("the default order of before 2026-12-22, stored by a width dragged: the total first now; the same order chosen since: kept", () => {
        const was = ["name", "disagree", "institution", "country", "papersMine", "papersGroups", "papers", "phd", "advisor", "tags"];
        const old: Record<string, { ordinal: number; width?: number; led?: boolean }> = Object.fromEntries(was.map((k, i) => [k, { ordinal: i }]));
        old.papers.width = 120;
        const orderOf = (json: unknown) => { const o = wvPpColsOrder(wvPpColsParse(JSON.stringify(json))); return Object.keys(o).sort((x, y) => o[x] - o[y]); };
        expect(orderOf(old)).to.deep.equal(["name", "disagree", "institution", "country", "papers", "papersMine", "papersGroups", "phd", "advisor", "tags"]);
        old.papers.led = true;
        expect(orderOf(old)).to.deep.equal(was);
    });
    it("the new columns' own choices are kept; what is not a column, or not valid, is dropped", () => {
        const json = JSON.stringify({
            papersMine: { width: 80, ordinal: 3, sortDirection: -1 },
            papersGroups: { shown: false },
            advisor: { shown: true, width: 200 },
            name: { shown: false, width: -5 },
            bogus: { width: 100 },
            phd: { sortDirection: 2, ordinal: "1" },
        });
        expect(wvPpColsParse(json)).to.deep.equal({
            papersMine: { width: 80, ordinal: 3, sortDirection: -1 },
            papersGroups: { shown: false },
            advisor: { width: 200, shown: true },
        });
    });
    it("nothing stored, or not JSON: no choice", () => {
        expect(wvPpColsParse("{}")).to.deep.equal({});
        expect(wvPpColsParse("not json")).to.deep.equal({});
        expect(wvPpColsParse(null)).to.deep.equal({});
        expect(wvPpColsParse("[1]")).to.deep.equal({});
    });
});
