// Node-tier unit tests for lib/people-list.ts wvPpLinkFinder, wvPpDuplicates and wvPpDateChecks over many records (pplrev141):
// the finder answers as wvPpFindLinked does, and a list twice as long reads the records twice as often, not four times.
// Every record is invented.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, WvPpRef, wvPpAct, wvPpNewRecord } from "../../src/lib/people-record";
import { wvPpDateChecks, wvPpDuplicates, wvPpFindLinked, wvPpLinkFinder } from "../../src/lib/people-list";

/** A repeatable "random" number below `n`. */
function dice(seed: number) { let x = seed; return (n: number) => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 65536) % n; }; }
// Two invented names in Chinese characters, cut in two ways: the whole name is what is compared (hanrev141).
const FIRST = ["Ann", "A.", "Anna", "Ben", "B. C.", "", "艾达", "达", "Ana Imagin e"], LAST = ["Testa", "van Nowhere", "Imagin", "Testà", "奎", "奎艾", "Imagin e Testa"];
const ORCID = (i: number) => "0000-0002-1825-00" + String(10 + i);
function people(n: number, seed: number): WvPpRecord[] {
    const d = dice(seed), out: WvPpRecord[] = [];
    for (let i = 0; i < n; i++) {
        const r = wvPpNewRecord("r" + i, LAST[d(LAST.length)], FIRST[d(FIRST.length)], new Date("2026-12-22T10:00:00Z"));
        const add = (fact: string, value: string, ref?: WvPpRef) => r.lines.push({ fact, value, source: "openalex", status: "suggested", ...(ref ? { ref } : {}) } as WvPpLine);
        if (d(3) === 0) add("orcid", ORCID(d(9)));
        if (d(3) === 0) add("openalex", "A500000000" + d(9));
        if (d(4) === 0) add("wikidata.same", "Q9000" + d(9));
        if (d(4) === 0) add("wikidata", "Q9000" + d(9));
        if (d(2) === 0) add("name.other", FIRST[d(FIRST.length)] + " " + LAST[d(LAST.length)]);
        if (d(2) === 0) add("phd.year", String(1990 + d(20)));
        for (let k = d(3); k > 0; k--) add(["link.advisor", "link.student"][d(2)], FIRST[d(FIRST.length)] + " " + LAST[d(LAST.length)], d(2) ? { orcid: ORCID(d(9)) } : undefined);
        if (d(5) === 0) wvPpAct(r, "orcid", ORCID(d(9)), "reject");
        out.push(r);
    }
    return out;
}

describe("lib/people-list -- wvPpLinkFinder()", () => {
    it("finds whom wvPpFindLinked finds: by an id, a name, another form, with ids that contradict, the record itself aside", () => {
        let found = 0;
        for (let seed = 1; seed <= 12; seed++) {
            const all = people(25, seed), d = dice(seed + 100), find = wvPpLinkFinder(all);
            for (let t = 0; t < 120; t++) {
                const name = [FIRST[d(FIRST.length)] + " " + LAST[d(LAST.length)], LAST[d(LAST.length)] + ", " + FIRST[d(FIRST.length)], ""][d(3)], not = "r" + d(25);
                const ref: WvPpRef | undefined = [undefined, { orcid: ORCID(d(9)) }, { wikidata: "q9000" + d(9) }, { orcid: ORCID(d(9)), openalex: "A500000000" + d(9) }][d(4)];
                const want = wvPpFindLinked(all.filter((r) => r.id !== not), name, ref);
                expect((find(name, ref, not) || { id: "" }).id, JSON.stringify({ seed, name, ref, not })).to.equal((want || { id: "" }).id);
                if (want) found++;
            }
        }
        expect(found).to.be.greaterThan(500);
    });
});

describe("lib/people-list -- wvPpDuplicates(), a name in Chinese characters", () => {
    it("cut elsewhere on the other record, it is the same name", () => {
        const a = wvPpNewRecord("a", "奎", "艾达", new Date("2026-12-22T10:00:00Z")), b = wvPpNewRecord("b", "奎艾", "达", new Date("2026-12-22T10:00:00Z"));
        expect(wvPpDuplicates([a, b]).map((d) => d.reasons)).to.deep.equal([["name"]]);
    });
});

describe("lib/people-list -- how often the records are read", () => {
    /** `n` people with different names and ids, five links each; the times any record's lines are read during `f`. */
    const reads = (n: number, f: (all: WvPpRecord[]) => unknown): number => {
        let count = 0;
        const all = Array.from({ length: n }, (_, i) => {
            const r = wvPpNewRecord("r" + i, "Name" + i, "Ann", new Date("2026-12-22T10:00:00Z"));
            const lines: WvPpLine[] = [{ fact: "openalex", value: "A5" + (100000000 + i), source: "openalex", status: "suggested" }, { fact: "phd.year", value: "2001", source: "openalex", status: "suggested" }];
            for (let k = 1; k <= 5; k++) {
                // Every other link leads to nobody here and carries an id: every record is asked for it.
                const value = k % 2 ? "Ann Stranger" + (i + k) : "Ann Name" + (i + k);
                lines.push({ fact: "link.student", value, source: "openalex", status: "suggested", ref: { orcid: ORCID(k) } } as WvPpLine);
            }
            Object.defineProperty(r, "lines", { get() { count++; return lines; } });
            return r;
        });
        f(all);
        return count;
    };
    for (const [name, f] of [["wvPpDuplicates", wvPpDuplicates], ["wvPpDateChecks", wvPpDateChecks]] as const) {
        it(name + ": in step with their number", () => {
            const a = reads(40, f), b = reads(80, f);
            expect(a).to.be.greaterThan(0);
            expect(b / a).to.be.lessThan(2.2);
        });
    }
});
