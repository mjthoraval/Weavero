// Node-tier tests for the "may be missing" check (scripts/check-nulls-lib.mjs, `npm run check:nulls`; no Zotero).
import { expect } from "chai";
import { parseTsc, judge } from "../../scripts/check-nulls-lib.mjs";

const OUT = [
    "src/lib/a.ts(3,5): error TS2531: Object is possibly 'null'.",
    "src/modules/b.ts(10,1): error TS2322: Type 'null' is not assignable to type 'string'.",
    "  The expected type comes from property 'x'",
    "src/lib/a.ts(9,5): error TS18047: 'cs' is possibly 'null'.",
    "",
].join("\n");

describe("check:nulls", () => {
    it("reads tsc's errors by file, with the lines under them", () => {
        const { files, rest } = parseTsc(OUT);
        expect(rest).to.deep.equal([]);
        expect(Object.keys(files)).to.deep.equal(["src/lib/a.ts", "src/modules/b.ts"]);
        expect(files["src/lib/a.ts"]).to.have.length(2);
        expect(files["src/modules/b.ts"][0].text).to.have.length(2);
    });
    it("Windows paths and line ends", () => {
        expect(Object.keys(parseTsc("src\\lib\\a.ts(3,5): error TS2531: x\r\n").files)).to.deep.equal(["src/lib/a.ts"]);
    });
    it("an error of no file is not a clean run", () => {
        expect(parseTsc("error TS5023: Unknown compiler option 'x'.\n").rest).to.have.length(1);
    });
    it("a listed file may fail, any other must pass; one that passes is ready", () => {
        const { files } = parseTsc(OUT);
        expect(judge(["src/modules/b.ts", "src/modules/c.ts"], files)).to.deep.equal({ bad: ["src/lib/a.ts"], ready: ["src/modules/c.ts"] });
        expect(judge(["src/lib/a.ts", "src/modules/b.ts"], files)).to.deep.equal({ bad: [], ready: [] });
        expect(judge([], {})).to.deep.equal({ bad: [], ready: [] });
    });
});
