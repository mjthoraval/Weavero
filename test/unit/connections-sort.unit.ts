// Node-tier unit tests for src/modules/connections-sort.ts and prefs-table.ts: the order a list of the Connections section
// has until one is chosen (MJT 2026-12-31 00:08, "I would expect the order in the paper to be the default").
import { expect } from "chai";
import { wvLfInConn } from "../../src/modules/connections-sort";
import { WV_PREF_VALUES } from "../../src/modules/prefs-table";

describe("modules/connections-sort — the order until one is chosen", () => {
    const at = (inside: boolean) => ({ closest: () => (inside ? {} : null) }) as unknown as Element;
    const list = (kind: string, sorts: string[]) => ({ kind, sorts }) as unknown as Parameters<typeof wvLfInConn>[1];

    it("references: the paper's, marked as the default and stored as such", () => {
        const l = wvLfInConn(at(true), list("references", ["paper", "year"]));
        expect([l.kind, l.first, l.sorts.join()]).to.deep.equal(["connReferences", "paper", "mine,paper,year"]);
        expect(WV_PREF_VALUES["listSort.connReferences"]).to.equal("paper");
    });
    it("citing papers: the user's first, as before", () => {
        const l = wvLfInConn(at(true), list("citedBy", ["year", "title"]));
        expect([l.kind, l.first, l.sorts.join()]).to.deep.equal(["connCiting", "mine", "mine,year,title"]);
        expect(WV_PREF_VALUES["listSort.connCiting"]).to.equal("mine");
    });
    it("a section of its own, outside Connections: untouched", () => {
        const own = list("references", ["paper"]);
        expect(wvLfInConn(at(false), own)).to.equal(own);
    });
});
