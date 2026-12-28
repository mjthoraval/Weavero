import { assert } from "chai";
import { wvPaneRecordRead, wvWithoutIdleDates } from "../../src/lib/ann-pane-record";

describe("the annotations pane's filter record (lib/ann-pane-record.ts)", () => {
    it("what a cleared date leaves is no record", () => {
        for (const left of [{ dateAddedN: 3 }, { dateAddedUnit: "w" }, { dateModN: 2, dateModUnit: "m" }, { dateAddedMode: null, dateAddedNeg: true }, { dateModFrom: "2026-01-01", dateModTo: "2026-02-01" }]) assert.isNull(wvPaneRecordRead(left), JSON.stringify(left));
    });
    it("an empty record is the choice to show everything", () => assert.deepEqual(wvPaneRecordRead({}), {}));
    it("a date in use keeps its parts, the idle one beside it goes, the rest stays", () => {
        assert.deepEqual(wvPaneRecordRead({ dateAddedMode: "last", dateAddedN: 3, dateAddedNeg: true, dateModN: 5, types: ["ink"] }), { dateAddedMode: "last", dateAddedN: 3, dateAddedNeg: true, types: ["ink"] });
        assert.deepEqual(wvPaneRecordRead({ typesExcl: ["ink"], dateAddedN: 3 }), { typesExcl: ["ink"] });
    });
    it("the record given is left as it was", () => { const r = { dateAddedN: 3 }; wvWithoutIdleDates(r); assert.deepEqual(r, { dateAddedN: 3 }); });
});
