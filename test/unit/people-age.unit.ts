// Node-tier unit tests for lib/people-record.ts wvPpAge (what a source says no more) and for the years of one's own value;
// lib/citing.ts wvCtMerged. Every record is invented.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpAge, wvPpEdit, wvPpMerge, wvPpNewRecord, wvPpShown } from "../../src/lib/people-record";
import { wvPpConflicts } from "../../src/lib/people-list";
import { wvCtMerged, wvCtStoreNorm } from "../../src/lib/citing";

type Row = [string, string, WvPpLine["source"], string?];
const lines = (rows: Row[]): WvPpLine[] => rows.map(([fact, value, source, years]) => ({ fact, value, source, status: "suggested" as const, ...(years ? { years } : {}) }));
const look = (r: WvPpRecord, rows: Row[], whole: WvPpLine["source"][]) => { const ls = lines(rows); wvPpMerge(r, ls, "2026-12-23"); wvPpAge(r, ls, whole); };
const make = () => wvPpNewRecord("a1", "Testa", "Ann", new Date("2026-12-22T10:00:00Z"));
const values = (r: WvPpRecord, fact: string) => r.lines.filter((l) => l.fact === fact).map((l) => l.value);

describe("lib/people-record -- wvPpAge(): what a source says no more", () => {
    it("a new institution takes the old one's place; the facts that do not change in a life are left", () => {
        const r = make();
        look(r, [["institution", "Old Hall", "orcid", "2018–"], ["phd.year", "2008", "orcid"]], ["orcid"]);
        look(r, [["institution", "New Hall", "orcid", "2025–"]], ["orcid"]);
        expect(values(r, "institution")).to.deep.equal(["New Hall"]);
        expect(values(r, "phd.year")).to.deep.equal(["2008"]);
        expect(wvPpConflicts(r)).to.deep.equal([]);
    });
    it("two at once stay two", () => {
        const r = make(), both: Row[] = [["institution", "Old Hall", "orcid"], ["institution", "New Hall", "orcid"]];
        look(r, both, ["orcid"]); look(r, both, ["orcid"]);
        expect(values(r, "institution")).to.deep.equal(["Old Hall", "New Hall"]);
    });
    it("an answer that is not whole ends nothing; nor does OpenAlex saying nothing; ORCID's silence does", () => {
        const r = make();
        look(r, [["institution", "Old Hall", "openalex"], ["position", "Reader", "orcid"]], ["openalex", "orcid"]);
        look(r, [["institution", "New Hall", "openalex"]], []);
        expect(values(r, "institution")).to.deep.equal(["Old Hall", "New Hall"]);
        look(r, [], ["openalex"]);
        expect(values(r, "institution")).to.have.length(2);
        expect(values(r, "position")).to.have.length(1);
        look(r, [], ["orcid"]);
        expect(values(r, "position")).to.deep.equal([]);
    });
    it("another source's line and a rejected one stay", () => {
        const r = make();
        look(r, [["institution", "Old Hall", "orcid"], ["institution", "Old Hall", "openalex"], ["institution", "Wrong Hall", "orcid"]], ["orcid"]);
        wvPpAct(r, "institution", "Wrong Hall", "reject");
        look(r, [["institution", "New Hall", "orcid"]], ["orcid"]);
        expect(r.lines.map((l) => l.value + " " + l.source + " " + l.status)).to.deep.equal(["Old Hall openalex suggested", "Wrong Hall orcid rejected", "New Hall orcid confirmed"]);
    });
    it("what the user kept stays as their word, and the new value disagrees with it, once", () => {
        const r = make();
        look(r, [["institution", "Old Hall", "orcid"]], ["orcid"]);
        wvPpAct(r, "institution", "Old Hall", "keep");
        for (let i = 0; i < 2; i++) look(r, [["institution", "New Hall", "orcid"]], ["orcid"]);
        expect(r.lines.map((l) => l.value + " " + l.source + " " + l.status)).to.deep.equal(["Old Hall me chosen", "New Hall orcid alternative"]);
        expect(wvPpShown(r, "institution")[0]).to.include({ value: "Old Hall", conflict: true });
    });
});

describe("lib/people-record -- wvPpEdit(): the years of one's own value", () => {
    it("taken off when the value being edited no longer has them; kept when it is typed again elsewhere", () => {
        const r = make();
        wvPpEdit(r, "position", "Professor", "2026-12-22", { years: "2018–2026" });
        wvPpEdit(r, "position", "Professor", "2026-12-23", { years: "" });
        expect(wvPpShown(r, "position")[0].years).to.equal("2018–2026");
        wvPpEdit(r, "position", "Professor", "2026-12-23", { years: "", replace: "Professor" });
        expect(wvPpShown(r, "position")[0].years).to.equal(undefined);
    });
});

describe("lib/citing -- wvCtMerged()", () => {
    it("the baseline of the record merged; seen in either is seen", () => {
        const t = "2026-01-02T03:04:05.000Z";
        const from = wvCtStoreNorm({ v: 1, base: t, cited: [5], diffs: [], citers: { "L1/ABCD2345": { first: t, seen: false }, "L1/ABCD2346": { first: t, seen: false } } });
        const to = wvCtStoreNorm({ v: 1, base: t, cited: [6], diffs: [], citers: { "L1/ABCD2345": { first: t, seen: true }, "L1/ABCD2347": { first: t, seen: true }, "L1/ABCD2348": { first: t, seen: false } } });
        const m = wvCtMerged(from, to);
        expect(m.cited).to.deep.equal([5]);
        expect(Object.keys(m.citers), "one that only the kept record had, seen, does not come back as new").to.deep.equal(["L1/ABCD2345", "L1/ABCD2346", "L1/ABCD2347"]);
        expect(m.citers["L1/ABCD2347"].seen).to.equal(true);
        expect([m.citers["L1/ABCD2345"].seen, m.citers["L1/ABCD2346"].seen]).to.deep.equal([true, false]);
        expect(from.citers["L1/ABCD2345"].seen).to.equal(false);
    });
    it("each source is read alone: its silence, its order, the profiles that gave a value", () => {
        const from = (r: WvPpRecord) => r.lines.filter((l) => l.fact === "institution").map((l) => l.value + " " + l.source);
        const a = make();
        look(a, [["institution", "Old Hall", "orcid"], ["institution", "Old Hall", "openalex"]], ["orcid", "openalex"]);
        look(a, [["institution", "Old Hall", "openalex"], ["institution", "New Hall", "orcid"]], ["orcid", "openalex"]);
        expect(from(a)).to.deep.equal(["Old Hall openalex", "New Hall orcid"]);
        const b = make();
        look(b, [["institution", "Old Hall", "orcid"]], ["orcid"]);
        wvPpEdit(b, "institution", "Old Hall", "2026-12-23");
        look(b, [["institution", "New Hall", "orcid"]], ["orcid"]);
        expect(from(b)).to.deep.equal(["Old Hall me", "New Hall orcid"]);
        const c = make();
        look(c, [["institution", "New Hall", "openalex"], ["institution", "Old Hall", "openalex"], ["institution", "Old Hall", "orcid"], ["institution", "New Hall", "orcid"]], ["orcid"]);
        expect(from(c).slice(2)).to.deep.equal(["Old Hall orcid", "New Hall orcid"]);
        const OA = "https://openalex.org/", l = (fact: string, value: string, source: WvPpLine["source"], url: string): WvPpLine => ({ fact, value, source, url, status: "suggested" });
        const ids = ["A9000001", "A9000002"].map((x) => l("openalex", x, "openalex", OA + x)), d = make();
        wvPpMerge(d, [...ids, ...ids.map((x) => l("institution", "Old Hall", "openalex", x.url!))], "2026-12-23");
        const now = [...ids, l("institution", "Old Hall", "orcid", "https://orcid.org/0000-0000-0000-9001")];
        wvPpMerge(d, now, "2026-12-24");
        wvPpAge(d, now, ["openalex"]);
        expect(d.lines.find((x) => x.fact === "institution" && x.source === "openalex")!.of).to.deep.equal([OA + "A9000001", OA + "A9000002"]);
    });
});
