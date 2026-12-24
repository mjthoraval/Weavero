// Node-tier unit tests for lib/people-list.ts wvPpMergeInto (what the user did on the record that goes) and
// lib/people-sources.ts wvPpMetrics (a profile that was not read), pplrev141. Every record is invented.
import { expect } from "chai";
import { WvPpLine, wvPpNewRecord, wvPpShown } from "../../src/lib/people-record";
import { wvPpMergeInto } from "../../src/lib/people-list";
import { wvPpMetrics } from "../../src/lib/people-sources";

const rec = (first: string, lines: Array<Partial<WvPpLine>>) => {
    const r = wvPpNewRecord("p" + first, "Testa", first, new Date("2026-12-23T00:00:00Z"));
    r.lines = lines.map((l) => ({ source: "openalex", status: "suggested", ...l } as WvPpLine));
    return r;
};

describe("lib/people-list -- wvPpMergeInto(), the user's word", () => {
    it("one value kept, one years and one evidence for a line both records hold", () => {
        const ev = { uri: "zotero://select/library/items/ABCD2345" } as unknown as WvPpLine["ev"];
        const keep = rec("Ann", [{ fact: "link.advisor", value: "Nemo Nobodi" }, { fact: "position", value: "Reader" }]);
        const drop = rec("A.", [{ fact: "link.advisor", value: "Nemo Nobodi", ev }, { fact: "position", value: "Reader", years: "2018\u2013" }]);
        wvPpMergeInto(keep, drop);
        expect(keep.lines.find((l) => l.fact === "link.advisor")!.ev).to.deep.equal(ev);
        expect(keep.lines.find((l) => l.fact === "link.advisor")!.ev, "a copy").to.not.equal(ev);
        expect(keep.lines.find((l) => l.fact === "position")!.years).to.equal("2018\u2013");
    });
    for (const fact of ["phd.institution", "institution"]) {
        it(fact + ": a different value kept on each record leaves the kept record's, the other an alternative", () => {
            const keep = rec("Ann", [{ fact, value: "Nowhere", status: "chosen", source: "me" }]), drop = rec("A.", [{ fact, value: "Elsewhere", status: "chosen", source: "me" }]);
            wvPpMergeInto(keep, drop);
            expect(keep.lines.filter((l) => l.fact === fact).map((l) => [l.value, l.status])).to.deep.equal([["Nowhere", "chosen"], ["Elsewhere", "alternative"]]);
        });
        it(fact + ": both hold the two values, each kept another", () => {
            const two = (a: "chosen" | "suggested", b: "chosen" | "suggested") => [{ fact, value: "Elsewhere", status: a }, { fact, value: "Nowhere", status: b }];
            const keep = rec("Ann", two("suggested", "chosen")), drop = rec("A.", two("chosen", "suggested"));
            wvPpMergeInto(keep, drop);
            expect(keep.lines.filter((l) => l.fact === fact && l.status === "chosen").map((l) => l.value)).to.deep.equal(["Nowhere"]);
            expect(wvPpShown(keep, fact)[0].value).to.equal("Nowhere");
        });
    }
    it("a value kept on the record that goes alone: the kept record's others become alternatives", () => {
        const keep = rec("Ann", [{ fact: "institution", value: "Nowhere" }]), drop = rec("A.", [{ fact: "institution", value: "Elsewhere", status: "chosen", source: "me" }]);
        wvPpMergeInto(keep, drop);
        expect(keep.lines.map((l) => [l.value, l.status]).slice(0, 2)).to.deep.equal([["Nowhere", "alternative"], ["Elsewhere", "chosen"]]);
    });
    // pplrev141c (2026-12-23): the word was looked for on the same source's line only.
    const of = (r: ReturnType<typeof rec>, fact: string) => r.lines.filter((l) => l.fact === fact).map((l) => [l.value, l.source, l.status].join(" "));
    it("a value rejected on one record stays rejected when another source gives it on the other, either way", () => {
        for (const [fact, value] of [["institution", "Wrong Hall"], ["link.advisor", "Nemo Nobodi"], ["phd.year", "1901"]]) {
            const no = () => rec("Ann", [{ fact, value, status: "rejected" }]), says = () => rec("A.", [{ fact, value, source: "wikidata" }, { fact, value, source: "orcid", status: "confirmed" }]);
            for (const [keep, drop] of [[no(), says()], [says(), no()]]) {
                wvPpMergeInto(keep, drop);
                expect(of(keep, fact).every((x) => x.endsWith(" rejected")), fact + ": " + of(keep, fact)).to.equal(true);
                expect(wvPpShown(keep, fact)).to.deep.equal([]);
            }
        }
    });
    it("the user's word on both: the kept record's, whichever the sources", () => {
        const line = (status: WvPpLine["status"], source: WvPpLine["source"]) => ({ fact: "topics", value: "Foams", status, source });
        const kept = rec("Ann", [line("chosen", "openalex")]);
        wvPpMergeInto(kept, rec("A.", [line("rejected", "wikidata")]));
        expect(wvPpShown(kept, "topics").map((s) => s.why)).to.deep.equal(["chosen"]);
        const not = rec("Ann", [line("rejected", "openalex")]);
        wvPpMergeInto(not, rec("A.", [line("chosen", "wikidata")]));
        expect(wvPpShown(not, "topics")).to.deep.equal([]);
    });
    it("a value rejected from one source and typed by the user stands, on either record", () => {
        const both = () => rec("Ann", [{ fact: "topics", value: "Foams", status: "rejected" }, { fact: "topics", value: "Foams", status: "chosen", source: "me" }]);
        const says = () => rec("A.", [{ fact: "topics", value: "Foams", source: "wikidata" }]);
        for (const [keep, drop] of [[both(), says()], [says(), both()]]) {
            wvPpMergeInto(keep, drop);
            expect(wvPpShown(keep, "topics").map((s) => s.why)).to.deep.equal(["chosen"]);
        }
    });
});

describe("lib/people-sources -- wvPpMetrics(), a profile that was not read", () => {
    const a = { id: "A1", cited_by_count: 90, summary_stats: { h_index: 9, i10_index: 5 } };
    const works = [{ id: "W1", cited: 3 }, { id: "W2", cited: 1 }] as unknown as Parameters<typeof wvPpMetrics>[1];
    it("one of two: its figures are not said to be the whole person's", () => {
        const m = wvPpMetrics([a, undefined], works)!;
        expect([m.from, m.h, m.profiles]).to.deep.equal(["works", 1, 1]);
    });
    it("the only one, read: its own figures", () => { expect(wvPpMetrics([a], works)!.from).to.equal("openalex"); });
});
