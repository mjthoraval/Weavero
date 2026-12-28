// Two grants are the same by their numbers when both have one, by their titles only when one has none; the user's word is
// about that one grant (grantrev141). Invented values.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpEdit, wvPpGroups, wvPpMerge, wvPpNewRecord, wvPpFold } from "../../src/lib/people-record";
import { wvPpGrantCard, wvPpGrantSay, wvPpGrantsFromAwards, wvPpGrantsFromOrcid } from "../../src/lib/people-grants";
import { wvGiApart, wvGiFind, wvGiFinder, wvGiJoin } from "../../src/lib/people-grantid";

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

    // Review 2026-12-27: "101" of one fund rejected, another fund's "101" came in rejected, or lost its title to the first.
    it("a short number at two funders, under two titles: two grants, each with its own word; a longer one, a title or a funder not given, or the same: one", () => {
        const g = (source: "orcid" | "openalex", no: string, value: string, by: string): WvPpLine => ({ ...line(source, no, value), grant: { no, ...(by ? { by } : {}) } });
        const A = "Invented Fund A", B = "Invented Fund B";
        const after = (one: WvPpLine, two: WvPpLine, what?: "reject", times = 2) => {
            const r = rec();
            wvPpMerge(r, [one], DAY);
            if (what) wvPpAct(r, "grant", one.value, what);
            for (let i = 0; i < times; i++) wvPpMerge(r, [two], DAY);
            return r.lines.filter((l) => l.fact === "grant").map((l) => [l.value, l.status]);
        };
        const film = g("orcid", "101", "Thin Films", A), wave = g("openalex", "101", "Ocean Waves", B);
        expect(after(film, wave, "reject")).to.deep.equal([["Thin Films", "rejected"], ["Ocean Waves", "suggested"]]);
        expect(after(film, wave)).to.deep.equal([["Thin Films", "confirmed"], ["Ocean Waves", "suggested"]]);
        const one = [["Thin Films", "rejected"], ["Thin Films", "rejected"]];
        for (const [why, x, y] of [["a long number", g("orcid", "WRC 1", "Thin Films", A), g("openalex", "wrc-1", "Ocean Waves", B)], ["no funder", film, g("openalex", "101", "Ocean Waves", "")],
            ["the same funder", film, g("openalex", "101", "Ocean Waves", "invented fund a")], ["the same title", film, g("openalex", "101", "Thin films", B)], ["no title", film, g("openalex", "101", "101", B)]] as const)
            expect(after(x, y, "reject", 1), why).to.deep.equal(one);
        for (const find of [(v: string, by: string) => wvGiFind([film, wave], v, "101", wvPpFold, by), (v: string, by: string) => wvGiFinder([film, wave], wvPpFold)(v, "101", by)])
            expect([find("Ocean Waves", B), find("Thin Films", A), find("Sand Dunes", "Invented Fund C")]).to.deep.equal([wave, film, undefined]);
        const award = (t: string, by: string) => ({ id: "https://openalex.org/G1", display_name: t, funder_award_id: "101", funder: { display_name: by } });
        expect(wvPpGrantsFromAwards({ results: [award("Ocean Waves", B)] }, [film]).map((l) => l.value), "OpenAlex's own list of grants").to.deep.equal(["Ocean Waves"]);
        expect(wvPpGrantsFromAwards({ results: [award("Ocean Waves", A)] }, [film])).to.deep.equal([]);
    });

    // Found 2026-12-27: the second look-up listed the ANR's grant again under its own title, beside ORCID's of the same number.
    it("the same look-up again: a grant known under another source's title is not listed a second time; two entries of one source stay two", () => {
        const times = (n: number, ...ls: WvPpLine[]) => { const r = rec(); let added = 0; for (let i = 0; i < n; i++) added = wvPpMerge(r, ls.map((l) => ({ ...l })), DAY); return { added, rows: wvPpGroups(r, "grant").map((g) => g.map((l) => l.source + ": " + l.value)) }; };
        const by = "Agence Nationale de la Recherche", gouttes = { ...line("orcid", "", "Gouttes"), grant: { by, no: "ANR-19-CE30-0001" } }, drops = { ...line("openalex", "", "Drops"), source: "anr" as const, grant: { by, no: "ANR-19-CE30-0001" } };
        for (const n of [1, 2, 3]) expect(times(n, gouttes, drops), n + " times").to.deep.equal({ added: n > 1 ? 0 : 2, rows: [["orcid: Gouttes", "anr: Gouttes"]] });
        const sand = line("openalex", "K-1", "Sand"), dunes = line("orcid", "K-1", "Dunes"), silt = line("orcid", "K-1", "Silt");
        for (const ls of [[sand, dunes, silt], [sand, silt, dunes]]) for (const n of [2, 3]) expect(times(n, ...ls).rows, n + " times").to.deep.equal(times(1, ...ls).rows).and.to.have.lengthOf(2);
    });

    // The master's reading of the case above, 2026-12-27: a title corrected at its source stayed the old one for ever.
    describe("a title corrected at its source", () => {
        const old = line("orcid", "K-1", "Dunnes"), now = line("orcid", "K-1", "Dunes");
        const after = (first: WvPpLine[], then: WvPpLine[], word?: (r: WvPpRecord) => void) => {
            const r = rec(), added: number[] = [];
            wvPpMerge(r, first.map((l) => ({ ...l })), DAY);
            if (word) word(r);
            for (let i = 0; i < 2; i++) added.push(wvPpMerge(r, then.map((l) => ({ ...l })), DAY));
            return { added, lines: r.lines.map((l) => [l.source, l.value, l.status]) };
        };
        it("alone: the line takes the new title, and nothing is listed twice", () => {
            expect(after([old], [now])).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunes", "confirmed"]] });
        });
        it("chosen, or rejected: it stays so under the new title", () => {
            for (const [word, status] of [["keep", "chosen"], ["reject", "rejected"]] as const)
                expect(after([old], [now], (r) => wvPpAct(r, "grant", "Dunnes", word)), word).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunes", status]] });
        });
        it("under another source's title: one grant, that title stays", () => {
            const sand = line("openalex", "K-1", "Sand");
            expect(after([sand, old], [sand, now])).to.deep.equal({ added: [0, 0], lines: [["openalex", "Sand", "suggested"], ["orcid", "Sand", "confirmed"]] });
            expect(after([old, sand], [now, sand]), "the other source's under this one's").to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunnes", "confirmed"], ["openalex", "Dunnes", "suggested"]] });
        });
        it("the title the user typed stays, the same or another", () => {
            expect(after([old], [now], (r) => wvPpEdit(r, "grant", "Dunnes", DAY))).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunnes", "chosen"], ["me", "Dunnes", "chosen"]] });
            expect(after([old], [now], (r) => wvPpEdit(r, "grant", "My dunes", DAY, { replace: "Dunnes" }))).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunes", "rejected"], ["me", "My dunes", "chosen"]] });
        });
        it("to a title another line has: the same grant when that one has no number, else told apart by the number", () => {
            const bare = line("openalex", "", "Dunes");
            expect(after([old, bare], [now, bare])).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunes", "confirmed"], ["openalex", "Dunes", "suggested"]] });
            const other = line("openalex", "K-2", "Dunes");
            expect(after([old, other], [now, other])).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunes (K-1)", "confirmed"], ["openalex", "Dunes", "suggested"]] });
        });
        it("one of two grants of a title, or of a number: only that one changes", () => {
            const k2 = line("orcid", "K-2", "Dunnes"), silt = line("orcid", "K-1", "Silt");
            expect(after([old, k2], [now, k2])).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunes", "confirmed"], ["orcid", "Dunnes (K-2)", "confirmed"]] });
            for (const then of [[now, silt], [silt, now]]) expect(after([old, silt], then)).to.deep.equal({ added: [0, 0], lines: [["orcid", "Dunes", "confirmed"], ["orcid", "Silt", "confirmed"]] });
        });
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
    it("found by number under any title, never through a line of another number; by title, the one not rejected", () => {
        const ls = [{ ...line("openalex", "K-1"), status: "rejected" as const }, line("orcid", ""), line("orcid", "K-2", T + " (K-2)")];
        const pair = [ls[0], ls[2]];
        for (const find of [(l: WvPpLine[], v: string, no: string) => wvGiFind(l, v, no, wvPpFold), (l: WvPpLine[], v: string, no: string) => wvGiFinder(l, wvPpFold)(v, no)]) {
            expect(find(ls, T, "K-3")).to.equal(undefined);
            expect(find(ls, "Another title", "k 2")).to.equal(ls[2]);
            expect(find(pair, T, "")).to.equal(ls[2]);
        }
        const same = [line("openalex", "K-1"), line("orcid", "k 1")];
        wvGiApart(same, wvPpFold);
        expect(same.map((l) => l.value)).to.deep.equal([T, T]);
        const silt = line("openalex", "", "Silt"), dunes = line("orcid", "K-1", "Dunes");
        expect(wvGiJoin([dunes], [dunes, silt], silt, wvPpFold)).to.equal("Silt");
    });
    it("no number: told by the title; the ANR's number without its letters is the same grant; a topic is no grant", () => {
        const r = rec(); wvPpMerge(r, [line("openalex", "", "Dunes")], DAY); wvPpMerge(r, [line("orcid", "", "Sand")], DAY);
        expect(r.lines.map((l) => l.value)).to.deep.equal(["Dunes", "Sand"]);
        const by = "Agence Nationale de la Recherche", a = { ...line("orcid", "", "Gouttes"), grant: { by, no: "19-CE30-0001" } }, b = { ...line("openalex", "", "Drops"), grant: { by, no: "ANR-19-CE30-0001" } };
        for (const two of [[a, b], [b, a]]) { const x = rec(); for (const l of two) wvPpMerge(x, [{ ...l }], DAY); expect(wvPpGroups(x, "grant")).to.have.lengthOf(1); }
        const t = rec(); wvPpEdit(t, "topics", "Dunes", DAY); wvPpMerge(t, [line("orcid", "K-1", "Dunes")], DAY);
        expect(t.lines.find((l) => l.fact === "grant")!.value).to.equal("Dunes");
        const two = rec(); wvPpMerge(two, [line("orcid", "1", "Dunes"), line("orcid", "1", "Silt")], DAY);
        expect(wvPpGrantCard(two, [paper("G1", "1", "Dunes")]).orcid.map((x) => [x.title, x.papers])).to.deep.equal([["Dunes", 3], ["Silt", 0]]);
    });
    it("the word on a paper's grant the record has already: no second line", () => {
        const r = rec(); wvPpMerge(r, [line("orcid", "K-1")], DAY);
        wvPpGrantSay(r, paper("G1", "K-1"), "reject", DAY);
        expect(say(r)).to.deep.equal([["orcid", "K-1", "rejected"]]);
    });
});
