// One rule for "the name typed finds this person" (review 12271334-1, I1) and the researchers of many authors at once (I3):
// lib/people-record.ts wvPpOwnText, people-map.ts wvPmFind, people-starts.ts wvPsFind, people-list.ts wvPpNameFinder.
// Every person is invented.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, wvPpNewRecord, wvPpNameMatch, wvPpOwnText, wvPpTel } from "../../src/lib/people-record";
import { wvPpFindByName, wvPpNameFinder } from "../../src/lib/people-list";
import { wvPmFind } from "../../src/lib/people-map";
import { wvPsFind } from "../../src/lib/people-starts";

const P = [["奎", "艾达"], ["山田", "恵"], ["Kvistgaard", "Élodie"], ["Lostrel", "Dorvin M."], ["欧阳", "艾达"], ["Quillfeather", ""]].map(([last, first]) => ({ last, first }));

describe("a name typed finds its person, on the map of one and of several", () => {
    const rows: Array<[string, string[]]> = [
        ["奎艾达", ["奎"]], ["奎 艾达", ["奎"]], ["艾达 奎", ["奎"]], ["艾达", ["奎", "欧阳"]], ["欧阳艾达", ["欧阳"]], ["山田恵", ["山田"]], ["奎艾", ["奎"]],
        ["Lostrel, Dorvin", ["Lostrel"]], ["dorvin lostrel", ["Lostrel"]], ["elodie KVIST", ["Kvistgaard"]], ["quillfeather", ["Quillfeather"]], ["dorvinlostrel", []], ["奎达", []],
    ];
    for (const [typed, want] of rows) it(typed + ": " + (want.join(", ") || "nobody"), () => {
        expect(wvPmFind(P, typed).map((p) => p.last)).to.deep.equal(want);
        expect(wvPsFind(P.map(wvPpOwnText), typed).map((i) => P[i].last)).to.deep.equal(want);
    });
    it("the whole name typed comes before one it begins", () => {
        expect(wvPmFind([{ last: "奎", first: "艾达明" }, { last: "奎", first: "艾达" }], "奎艾达").map((p) => p.first)).to.deep.equal(["艾达", "艾达明"]);
    });
});

/** A repeatable "random" number below `n`. */
function dice(seed: number) { let x = seed; return (n: number) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 65536) % n; }; }
const LAST = ["Testa", "Testà", "van Nowhere", "Nowhere", "Imagin-Rell", "Imagin", "O'Marrow", "Omarrow", "奎", "奎艾", "欧阳", "Łostrel", "Lostrel", ""];
const FIRST = ["Ann", "A.", "Anna", "Ann B.", "A. B.", "Ben", "B. C.", "", "艾达", "达", "Élodie", "E."];

describe("lib/people-list -- wvPpNameFinder(), the researchers of a long author list", () => {
    /** What _wvPeopleFindByName answered before: every record, its other forms when its own name is not an exact fit. */
    const before = (recs: WvPpRecord[], last: string, first: string) => {
        const forms = (r: WvPpRecord) => r.lines.filter((l) => l.fact === "name.other" && l.status !== "rejected").map((l) => l.value.split(", "));
        return recs.map((r) => {
            const all = [[r.last, r.first], ...forms(r)].map(([l, f]) => wvPpNameMatch(l, f || "", last, first));
            return { id: r.id, match: all.includes("exact") ? "exact" : all.find(Boolean) || null };
        }).filter((x) => x.match).sort((a, b) => (a.match === "exact" ? 0 : 1) - (b.match === "exact" ? 0 : 1));
    };
    // One case per throw of the dice: the eight in one took 1.3 s of the 2 s a case may take (2026-12-28).
    for (let seed = 1; seed <= 8; seed++) it("answers as a reading of every record: own names, other forms, rejected ones, exact names first (" + seed + ")", () => {
        let hits = 0;
        const d = dice(seed), recs = Array.from({ length: 60 }, (_x, i) => {
            const r = wvPpNewRecord("r" + i, LAST[d(LAST.length - 1)], FIRST[d(FIRST.length)], new Date("2026-12-27T10:00:00Z"));
            for (let k = d(3); k > 0; k--) r.lines.push({ fact: "name.other", value: LAST[d(8)] + ", " + FIRST[d(7)], source: "openalex", status: d(4) ? "suggested" : "rejected" } as WvPpLine);
            return r;
        });
        const find = wvPpNameFinder(recs);
        for (const l of LAST) for (const f of FIRST) {
            const got = find(l, f).map((h) => ({ id: h.rec.id, match: h.match })), why = JSON.stringify({ seed, l, f });
            expect(got, why).to.deep.equal(wvPpFindByName(recs, l, f).map((h) => ({ id: h.rec.id, match: h.match })));
            expect(got, why).to.deep.equal(before(recs, l, f));
            hits += got.length;
        }
        expect(hits).to.be.greaterThan(125);
    });
});

describe("lib/people-record -- wvPpTel(), what a click on a phone number opens", () => {
    // Review 12271334-1, M1. The numbers are reserved for examples.
    const rows: Array<[string, string]> = [["+33 (0)1 99 00 12 34", "+33199001234"], ["+44 (0)20 7946 0123", "+442079460123"], ["(+33) (0)1 99 00 12 34", "+33199001234"], ["0033 (0)1 99 00 12 34", "0033199001234"], ["+33(0)1.99.00.12.34", "+33199001234"], ["+39 (0)6 9900 1234", "+390699001234"], ["0039 (0)6 9900 1234", "00390699001234"], ["+378 (0)549 900123", "+3780549900123"], ["+33 1 99 00 12 34", "+33199001234"], ["(0)1 99 00 12 34", "0199001234"], ["01 99 00 12 34", "0199001234"], ["+1 (202) 555-0101", "+12025550101"]];
    for (const [typed, want] of rows) it(typed, () => { expect(wvPpTel(typed)).to.equal("tel:" + want); });
});
