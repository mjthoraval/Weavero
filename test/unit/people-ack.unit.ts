// What a paper's acknowledgements say of a grant (nsfc140; MJT 2026-12-22 22:47: "They are also in my papers
// acknowledgements"). Invented people, funders and numbers.
import { expect } from "chai";
import { WvAkName, wvAkAll, wvAkInitials, wvAkPaper } from "../../src/lib/people-ack";
import { wvGhCarry, wvGhSaid } from "../../src/lib/people-holder";

const RAE: WvAkName = { last: "Fewcombe", first: "Rae" }, OTTO: WvAkName = { last: "Quarrel", first: "Otto" }, WU: WvAkName = { last: "Wu", first: "Xiaoyan" };
const says = (text: string, no = "WRC-2019-0417", me: WvAkName[] = [RAE], others: WvAkName[] = [OTTO]) => wvAkPaper(text, [no], me, others).get(no) || "";

describe("lib/people-ack", () => {
    it("initials: hyphens, particles, a Chinese name by its syllables, either order; none for a name in characters", () => {
        expect(wvAkInitials({ last: "van der Berg", first: "Anne-Lise" })).to.include.members(["ALVDB", "ALB", "AB"]);
        expect(wvAkInitials(WU)).to.include.members(["XYW", "XW", "WXY"]);
        expect(wvAkInitials({ last: "奎", first: "艾达" })).to.deep.equal([]);
    });

    it("who acknowledges it: them, a co-author; by initials or by name", () => {
        expect(says("R.F. acknowledges the Wold Research Council (Grant No. WRC-2019-0417).")).to.equal("me");
        expect(says("RF was partially supported by WRC-2019-0417.")).to.equal("me");
        expect(says("R. Fewcombe thanks the Wold Research Council, WRC 2019-0417.")).to.equal("me");
        expect(says("O. Q. gratefully acknowledges support from the Council under Grant Nos. SILT-77 and WRC-2019-\n0417.")).to.equal("other");
        expect(says("R.F. is supported by SILT-77; O.Q. by WRC-2019-0417.")).to.equal("other");
    });

    it("a last name of two letters is a name; its initial must be theirs, and tells two of one last name apart", () => {
        const bo: WvAkName = { last: "Wu", first: "Bo" };
        expect(says("X. Wu is partially supported by the Council (No. WRC-2019-0417).", undefined, [WU], [OTTO])).to.equal("me");
        expect(says("X. Wu is partially supported by the Council (No. WRC-2019-0417).", undefined, [OTTO], [WU])).to.equal("other");
        expect(says("B. Wu is supported by WRC-2019-0417.", undefined, [WU], [OTTO])).to.equal("");
        expect(says("B. Wu is supported by WRC-2019-0417.", undefined, [WU], [bo])).to.equal("other");
        expect(says("Prof. Wu is supported by WRC-2019-0417.", undefined, [WU], [OTTO])).to.equal("me");
        expect(says("Prof. Wu is supported by WRC-2019-0417.", undefined, [WU], [bo])).to.equal("");
    });

    it("said after the number: to, received by, in brackets, a list of numbers", () => {
        for (const t of ["This work was supported by the Council (WRC-2019-0417 to R.F.).", "Supported by the Council (WRC-2019-0417) received by RF, and SILT-77 received by OQ.",
            "Funded by the Council [no. WRC-2019-0417, RF].", "We thank the Council, grant WRC-2019-0417 (R.F.).", "Funded by the Council (WRC-2019-0417, SILT-77812) awarded to RF."]) expect(says(t), t).to.equal("me");
        expect(says("Funded by WRC-2019-0417 to O.Q., and SILT-77812 to R.F.")).to.equal("other");
    });

    it("a name in full, after somebody's initials", () => {
        expect(says("R.F. is supported by SILT-77 and Otto Quarrel acknowledges WRC-2019-0417.")).to.equal("other");
        expect(says("R.F. is supported by SILT-77 and Otto B. Quarrel acknowledges WRC-2019-0417.")).to.equal("other");
        expect(says("O.Q. is supported by SILT-77 and Rae Fewcombe acknowledges WRC-2019-0417.")).to.equal("me");
        expect(says("R.F. is supported by SILT-77. This work was funded by the Council (WRC-2019-0417 to Otto Quarrel).")).to.equal("other");
        expect(says("R.F. is supported by SILT-77; Otto Quarrel and Rae Fewcombe acknowledge WRC-2019-0417.")).to.equal("");
        expect(says("R.F. thanks Otto Quarrel for the drops, and acknowledges WRC-2019-0417.")).to.equal("me");
    });

    // review350 F1 (2026-12-26): every author's full name went into one pattern; 3,000 authors held the window for 18 s.
    it("a paper of 3,000 authors: only those named near the grant are looked for", () => {
        const abc = (i: number) => String.fromCharCode(97 + (i % 26), 97 + (Math.floor(i / 26) % 26), 97 + Math.floor(i / 676));
        const many: WvAkName[] = Array.from({ length: 3000 }, (_x, i) => ({ last: "Zor" + abc(i), first: "Al" + abc(i) }));
        const text = ("We thank the staff of the laboratory for their help. ".repeat(20) + "R.F. is supported by SILT-77 and Alaba Zoraba acknowledges WRC-2019-0417. ").repeat(5);
        const longest = (others: WvAkName[]) => {
            const Was = globalThis.RegExp; let n = 0;
            globalThis.RegExp = new Proxy(Was, { construct: (t, a) => { n = Math.max(n, String(a[0]).length); return new t(a[0], a[1]); } });
            try { return [says(text, undefined, [RAE], others), n]; } finally { globalThis.RegExp = Was; }
        };
        const few = longest(many.slice(26, 27)), all = longest(many);
        expect([few[0], all[0]], "the same answer").to.deep.equal(["other", "other"]);
        expect(all[1], "and no longer pattern").to.equal(few[1]);
    });

    it("everybody's, both's, nobody's, initials two authors share: nothing said", () => {
        for (const t of ["The authors acknowledge the Council (WRC-2019-0417).", "This work was supported by the Council (WRC-2019-0417).", "R.F. and O.Q. acknowledge WRC-2019-0417.", "Z.Z. acknowledges WRC-2019-0417.",
            "R.F. thanks the staff for their help. Additional funding came from WRC-2019-0417.", "R.F. acknowledges SILT-77. We also acknowledge WRC-2019-0417."]) expect(says(t), t).to.equal("");
        expect(says("R.F. acknowledges WRC-2019-0417.", undefined, [RAE], [{ last: "Fitch", first: "Ruth" }])).to.equal("");
    });

    it("the number whole, not a part of another; a short one is anything's; one paper saying both says nothing", () => {
        expect(says("R.F. acknowledges grant 911402011.", "11402011")).to.equal("");
        expect(says("R.F. acknowledges page 12.", "12")).to.equal("");
        expect(says("R.F. acknowledges WRC-2019-0417. O.Q. acknowledges WRC-2019-0417.")).to.equal("");
        expect([wvAkAll(["me", "me"]), wvAkAll(["other"]), wvAkAll(["me", "other"]), wvAkAll([])]).to.deep.equal(["me", "other", "", ""]);
    });

    // The master 2026-12-22 23:19: what went wrong in a count over many papers' acknowledgements.
    it("a postal code is no grant's number; a short number counts after a word that says so", () => {
        for (const t of ["R.F. is supported by the Wold Research Council, 12 Silt Road, Wold 100417, and by SILT-77.", "R.F. acknowledges Quill University (Wold 100417).", "R.F. thanks the Council, 100417 Wold."]) expect(says(t, "100417"), t).to.equal("");
        for (const t of ["R.F. acknowledges the Council (Grant No. 100417).", "R.F. is supported by the Council under grants 100416 and 100417.", "R.F. acknowledges the Council, project number 100417."]) expect(says(t, "100417"), t).to.equal("me");
        expect(says("R.F. acknowledges the Council (11402011).", "11402011")).to.equal("me");
        expect(says("Two funds of the Wold Council (317040, O.Q. and 314059, R.F.).", "314059")).to.equal("me");
    });

    it("two funders in one sentence: the second number is not given to the first person", () => {
        for (const t of ["R.F. acknowledges the Wold Council (SILT-77812); O.Q. the Silt Fund (WRC-2019-0417).", "R.F. thanks the Wold Council for SILT-77812, and O.Q. the Silt Fund for WRC-2019-0417."]) {
            expect(says(t), t).to.not.equal("me");
            expect(says(t, "SILT-77812"), t).to.equal("me");
        }
        const g = (id: string, by: string) => ({ id, name: "", no: "K-10001", by, n: 2, theirs: "" as const });
        // One number under two funders: the paper means one of them, which is not known.
        expect(wvGhSaid([g("G1", "Wold Council"), g("G2", "Silt Fund")], new Map([["K-10001", "me"]])).map((x) => x.theirs)).to.deep.equal(["", ""]);
    });

    it("a funder's name however it is spelt: only the number and the person are read", () => {
        for (const f of ["National Natural Science Foundation of China", "National Nature Science Foundation of China", "National Science Foundation of China", "NSFC"]) expect(says("R.F. acknowledges the " + f + " (Grant No. 99990417).", "99990417"), f).to.equal("me");
    });

    it("what it does to a grant: theirs, or not; the holder OpenAlex names stays; kept when a later look-up is silent", () => {
        const g = (theirs: "holder" | "signs" | "", no = "K-10001") => ({ id: "G1", name: "", no, by: "", n: 2, theirs });
        const of = (theirs: "holder" | "signs" | "", s: "me" | "other") => wvGhSaid([g(theirs)], new Map([["K-10001", s]]))[0].theirs;
        expect([of("", "me"), of("signs", "me"), of("signs", "other"), of("holder", "other"), of("holder", "me")]).to.deep.equal(["said", "said", "", "holder", "holder"]);
        expect(wvGhSaid([g("signs", "")], new Map())).to.deep.equal([g("signs", "")]);
        const { theirs: _t, ...bare } = g("");
        expect(wvGhCarry([bare], wvGhSaid([g("")], new Map([["K-10001", "me"]])))[0]).to.include({ theirs: "said", said: "me" });
    });
    it("the sentence the number is in, after others; a list of co-authors with a comma before its and", () => {
        expect(says("The wells were drilled in spring. R.F. thanks the staff for their help. Additional funding came from WRC-2019-0417.")).to.equal("");
        expect(says("The wells were drilled in spring. The data are public. Here R.F. acknowledges WRC-2019-0417.")).to.equal("me");
        expect(says("O.Q., Y.Z., and C.T. acknowledge WRC-2019-0417.", undefined, [RAE], [OTTO, { last: "Zell", first: "Yva" }, { last: "Thorn", first: "Cy" }])).to.equal("other");
    });
    it("initials: no syllables in a name that has none, or whose syllables are written apart; none without a first name", () => {
        expect(wvAkInitials({ last: "Fewcombe", first: "Ruth" })).to.deep.equal(["RF", "FR"]);
        expect(wvAkInitials({ last: "Wu", first: "Li Na" })).to.deep.equal(["LNW", "LW", "WLN"]);
        expect(wvAkInitials({ last: "Wold Dune Collaboration", first: "" })).to.deep.equal([]);
    });
});
