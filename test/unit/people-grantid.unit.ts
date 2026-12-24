// Two grants are the same by their numbers when both have one, by their titles only when one has none; the user's word is
// about that one grant (grantrev141). Invented values.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpEdit, wvPpGroups, wvPpMerge, wvPpNewRecord } from "../../src/lib/people-record";
import { wvPpGrantCard, wvPpGrantSay, wvPpGrantsFromAwards, wvPpGrantsFromOrcid } from "../../src/lib/people-grants";

const DAY = "2026-12-23", T = "Discovery Grant";
const rec = () => wvPpNewRecord("p1", "Fewcombe", "Rae");
const paper = (id: string, no: string, name = T) => ({ id, name, no, by: "Silt Fund", n: 3, theirs: "signs" as const });
const line = (source: "orcid" | "openalex", no: string, value = T, years = ""): WvPpLine => ({ fact: "grant", value, source, status: source === "orcid" ? "confirmed" : "suggested", grant: { by: "Silt Fund", ...(no ? { no } : {}) }, ...(years ? { years } : {}) });
const say = (r: WvPpRecord) => r.lines.filter((l) => l.fact === "grant").map((l) => [l.source, (l.grant && l.grant.no) || "", l.status]);
const shown = (r: WvPpRecord, papers: Parameters<typeof wvPpGrantCard>[1] = []) => { const c = wvPpGrantCard(r, papers); return { own: c.own.map((x) => x.no), orcid: c.orcid.map((x) => x.no), openalex: c.openalex.map((x) => x.no), probable: c.probable.map((x) => x.no) }; };

describe("lib/people-grantid", () => {
    it("a co-author's grant rejected: theirs of the same title still comes, from OpenAlex and from ORCID", () => {
        for (const source of ["openalex", "orcid"] as const) {
            const r = rec();
            wvPpGrantSay(r, paper("G1", "K-1"), "reject", DAY);
            for (let i = 0; i < 2; i++) wvPpMerge(r, [line(source, "K-2")], DAY);
            expect(say(r), source).to.deep.equal([["openalex", "K-1", "rejected"], [source, "K-2", source === "orcid" ? "confirmed" : "suggested"]]);
            expect(shown(r, [paper("G1", "K-1"), paper("G2", "K-2")]), source).to.deep.equal({ own: [], orcid: source === "orcid" ? ["K-2"] : [], openalex: source === "orcid" ? [] : ["K-2"], probable: [] });
        }
    });

    it("a rejected grant stays rejected under another title, or from another source", () => {
        const r = rec();
        wvPpGrantSay(r, paper("G1", "K-1"), "reject", DAY);
        wvPpMerge(r, [line("orcid", "k 1", "Pebbles that fall"), line("openalex", "K-1", "Falling pebbles")], DAY);
        expect(shown(r, [paper("G1", "K-1")])).to.deep.equal({ own: [], orcid: [], openalex: [], probable: [] });
    });

    it("one kept: the other of its title is still there to keep or reject; one with no number is told by the title", () => {
        const r = rec(), all = [paper("G1", "K-1"), paper("G2", "K-2"), paper("G3", "")];
        wvPpGrantSay(r, all[0], "keep", DAY);
        expect(shown(r, all)).to.deep.equal({ own: ["K-1"], orcid: [], openalex: [], probable: ["K-2"] });
        wvPpGrantSay(r, all[1], "reject", DAY);
        expect(say(r)).to.deep.equal([["openalex", "K-1", "chosen"], ["openalex", "K-2", "rejected"]]);
        const o = rec();
        wvPpMerge(o, [line("orcid", "K-1")], DAY);
        expect(shown(o, all)).to.deep.equal({ own: [], orcid: ["K-1"], openalex: [], probable: ["K-2"] });
        const typed = rec();
        wvPpEdit(typed, "grant", T, DAY);
        expect(shown(typed, all).probable, "typed with no number").to.deep.equal([]);
    });

    it("one source lists two of a title: two grants, each with its period and its own word, whatever their order", () => {
        const fund = (no: string, y: string) => ({ "funding-summary": [{ title: { title: { value: T } }, type: "grant", "external-ids": { "external-id": [{ "external-id-value": no, "external-id-relationship": "self" }] },
            "start-date": { year: { value: y } }, organization: { name: "Silt Fund" } }] });
        const of = (...group: unknown[]) => wvPpGrantsFromOrcid({ "activities-summary": { fundings: { group } } }, "https://orcid.org/x");
        const r = rec();
        wvPpMerge(r, of(fund("A", "2015"), fund("B", "2010")), DAY);
        const b = r.lines.find((l) => l.grant && l.grant.no === "B")!;
        wvPpAct(r, "grant", b.value, "reject");
        wvPpMerge(r, of(fund("B", "2010"), fund("A", "2015")), DAY);
        expect(r.lines.filter((l) => l.fact === "grant").map((l) => [l.grant!.no, l.years, l.status])).to.deep.equal([["A", "2015", "confirmed"], ["B", "2010", "rejected"]]);
        expect(wvPpGrantsFromAwards({ results: ["1", "2"].map((n) => ({ id: "https://openalex.org/G" + n, display_name: T, funder_award_id: n })) }, [])).to.have.lengthOf(2);
    });

    it("the same number from another source is the same grant: one row, both sources; two entries of one source stay two", () => {
        const r = rec();
        wvPpMerge(r, [line("openalex", "K-1", "Falling pebbles")], DAY);
        wvPpMerge(r, [line("orcid", "K 1", "Pebbles that fall")], DAY);
        expect(wvPpGroups(r, "grant").map((g) => g.map((l) => l.source))).to.deep.equal([["openalex", "orcid"]]);
        const two = rec();
        wvPpMerge(two, [line("orcid", "1", "Dunes"), line("orcid", "1", "Silt")], DAY);
        expect(two.lines.map((l) => l.value)).to.deep.equal(["Dunes", "Silt"]);
    });

    it("an answer without the number does not take it off the line", () => {
        const r = rec();
        wvPpGrantSay(r, paper("G1", "K-1"), "reject", DAY);
        wvPpMerge(r, [line("openalex", "")], DAY);
        expect(say(r)).to.deep.equal([["openalex", "K-1", "rejected"]]);
    });

    it("a record saved before: the user's word stays on both, each now has its own row, and one can be restored alone", () => {
        const r = rec();
        r.lines.push({ ...line("openalex", "K-1"), status: "rejected" }, { ...line("orcid", "K-2"), status: "rejected" });
        wvPpMerge(r, [line("orcid", "K-2")], DAY);
        expect(say(r)).to.deep.equal([["openalex", "K-1", "rejected"], ["orcid", "K-2", "rejected"]]);
        expect(wvPpGroups(r, "grant")).to.have.lengthOf(2);
        wvPpAct(r, "grant", r.lines.find((l) => l.source === "orcid")!.value, "restore");
        expect(say(r)).to.deep.equal([["openalex", "K-1", "rejected"], ["orcid", "K-2", "confirmed"]]);
    });
});
