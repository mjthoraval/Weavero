// Node-tier unit tests for the "Sources disagree" view's Disagreement column
// (src/lib/people-list.ts wvPpConflicts / wvPpConflictText; MJT 2026-12-02:
// "Sources disagree: I do not see immediately where are the disagreements").
// The facts are those of the rule that puts a researcher in that view
// (wvPpInfos' `conflict`); the records are invented.
import { expect } from "chai";
import { wvPpConflicts, wvPpConflictText, wvPpInfos, wvPpMoreOf, wvPpTableSort, wvPpYearsBeside, wvPpYearsMean, wvPpConflictOf } from "../../src/lib/people-list";
import type { WvPpConflictWords } from "../../src/lib/people-list";
import { wvPpNewRecord, wvPpMerge, wvPpAct } from "../../src/lib/people-record";
import type { WvPpRecord, WvPpLine } from "../../src/lib/people-record";

const NOW = new Date("2026-12-02T10:00:00Z");
let n = 0;
type Row = [string, string, WvPpLine["source"]];
/** A record after fetches: each list of lines merged in turn, on its date. */
function rec(last: string, first: string, ...fetches: Row[][]): WvPpRecord {
    const r = wvPpNewRecord("c" + (++n), last, first, NOW);
    fetches.forEach((rows, i) => wvPpMerge(r, rows.map(([fact, value, source]) => ({ fact, value, source, status: "suggested" as const })), "2026-11-0" + (i + 1)));
    return r;
}
const LABELS: Record<string, string> = { "phd.year": "PhD year", "phd.institution": "PhD institution", institution: "Institution", country: "Country", web: "Web page", "link.advisor": "PhD advisor", orcid: "ORCID" };
const SOURCES: Record<string, string> = { orcid: "ORCID", openalex: "OpenAlex", wikidata: "Wikidata", idref: "IdRef", scholar: "Google Scholar", thesesfr: "theses.fr", me: "you" };
const WORDS: WvPpConflictWords = {
    fact: (f) => LABELS[f] || f,
    source: (s) => SOURCES[s] || s,
    one: (value, sources, isNew) => value + " " + sources + (isNew ? " (new)" : ""),
    line: (fact, values) => fact + ": " + values,
};
const text = (r: WvPpRecord) => wvPpConflictText(wvPpConflicts(r), WORDS);

describe("lib/people-list -- wvPpConflicts(), wvPpConflictText()", () => {
    it("a one-value fact with two values and no choice: each value with its source, the shown one first", () => {
        const r = rec("Testa", "Ann", [["phd.year", "1988", "wikidata"], ["phd.year", "1989", "idref"]]);
        // IdRef is confirmed on its own and comes before Wikidata for a PhD: its value is the one shown.
        expect(wvPpConflicts(r)).to.deep.equal([{ fact: "phd.year", values: [
            { value: "1989", sources: ["idref"], isNew: false },
            { value: "1988", sources: ["wikidata"], isNew: false },
        ] }]);
        expect(text(r)).to.equal("PhD year: 1989 IdRef · 1988 Wikidata");
    });

    it("the sources that agree on a value are listed together; several facts are joined with \"; \", in the record's order of facts", () => {
        const r = rec("Testb", "Bob", [
            ["phd.institution", "Univ. A", "orcid"], ["phd.institution", "Univ. A", "openalex"], ["phd.institution", "Univ. B", "wikidata"],
            ["phd.year", "2001", "thesesfr"], ["phd.year", "2002", "wikidata"],
        ]);
        expect(text(r)).to.equal("PhD institution: Univ. A ORCID, OpenAlex · Univ. B Wikidata; PhD year: 2001 theses.fr · 2002 Wikidata");
    });

    it("the years of a value: once when its sources give the same, else each source's own; none for a value whose sources give none", () => {
        const r = wvPpNewRecord("years", "Testy", "Yann", NOW);
        const l = (value: string, source: WvPpLine["source"], years?: string): WvPpLine => Object.assign({ fact: "institution", value, source, status: "suggested" as const, date: "2026-12-20" }, years ? { years } : {});
        r.lines.push(l("Univ. A", "scholar", "2024–2026"), l("Univ. A", "orcid", "2023–"), l("Univ. B", "scholar", "2019"), l("Univ. C", "wikidata"));
        const more = wvPpMoreOf(r, "institution") || [];
        expect(more.map((x) => [x.value, wvPpYearsBeside(x.from)])).to.have.deep.members([
            ["Univ. A", more.find((x) => x.value === "Univ. A")!.from.map((f) => ({ years: f.source === "orcid" ? "2023–" : "2024–2026", sources: [f.source] }))],
            ["Univ. B", [{ years: "2019", sources: ["scholar"] }]], ["Univ. C", []]]);
        expect(wvPpYearsBeside([{ source: "orcid", years: "2023–" }, { source: "wikidata" }, { source: "me", years: "2023–" }])).to.deep.equal([{ years: "2023–", sources: ["orcid", "me"] }]);
    });

    it("what the years mean: OpenAlex's are the papers', the others' the job's", () => {
        expect(wvPpYearsMean("2024–2026", "openalex")).to.deep.equal({ kind: "papers", from: "2024", to: "2026" });
        expect(wvPpYearsMean("2024", "openalex")).to.deep.equal({ kind: "paper", from: "2024", to: "" });
        expect(wvPpYearsMean("2023–", "orcid")).to.deep.equal({ kind: "since", from: "2023", to: "" });
        expect(wvPpYearsMean("2018-2022", "me")).to.deep.equal({ kind: "span", from: "2018", to: "2022" });
        expect(wvPpYearsMean("2018", "wikidata")).to.deep.equal({ kind: "year", from: "2018", to: "" });
        expect(wvPpYearsMean("the nineties", "me")).to.equal(null);
    });

    it("a value that came after the others is marked new; of a fact that takes several values, only the new ones are listed", () => {
        const r = rec("Testc", "Cy", [["web", "https://a.example", "orcid"], ["country", "FR", "orcid"]], [["web", "https://b.example", "openalex"], ["country", "DE", "scholar"]]);
        expect(wvPpConflicts(r).map((c) => c.fact)).to.deep.equal(["country", "web"]);
        expect(text(r)).to.equal("Country: FR ORCID · DE Google Scholar (new); Web page: https://b.example OpenAlex (new)");
    });

    it("a rejected value is not listed; a choice settles the fact; a value that comes after it is listed against the one kept, older alternatives are not", () => {
        const r = rec("Testd", "Dee", [["institution", "Univ. A", "orcid"], ["institution", "Univ. B", "scholar"], ["institution", "Univ. C", "wikidata"]]);
        wvPpAct(r, "institution", "Univ. C", "reject");
        expect(text(r)).to.equal("Institution: Univ. A ORCID · Univ. B Google Scholar");
        wvPpAct(r, "institution", "Univ. A", "keep");
        expect(text(r), "a choice settles it").to.equal("");
        wvPpMerge(r, [{ fact: "institution", value: "Univ. D", source: "idref", status: "suggested" }], "2026-11-20");
        expect(text(r)).to.equal("Institution: Univ. A ORCID · Univ. D IdRef (new)");
    });

    it("a value set aside by a choice is not new when another source gives it too", () => {
        const r = rec("Testm", "Mo", [["phd.year", "2008", "wikidata"], ["phd.year", "2009", "orcid"]]);
        wvPpAct(r, "phd.year", "2008", "keep");
        wvPpMerge(r, [{ fact: "phd.year", value: "2009", source: "idref", status: "suggested" }], "2026-12-20");
        expect(text(r)).to.equal("");
        wvPpMerge(r, [{ fact: "phd.year", value: "2010", source: "thesesfr", status: "suggested" }], "2026-12-21");
        expect(text(r), "a third year is").to.contain("2010");
    });

    it("a country is written as the caller shows it", () => {
        const r = rec("Teste", "Eve", [["country", "FR", "orcid"], ["country", "NL", "scholar"]]);
        const names: Record<string, string> = { FR: "France", NL: "Netherlands" };
        expect(wvPpConflictText(wvPpConflicts(r), Object.assign({}, WORDS, { value: (_f: string, v: string) => names[v] || v }))).to.equal("Country: France ORCID · Netherlands Google Scholar");
    });

    it("the same rule as the view: a researcher has a text exactly when wvPpInfos says its sources disagree; the other forms of a name never count", () => {
        const all = [
            rec("Testf", "Fay", [["phd.year", "1988", "wikidata"], ["phd.year", "1989", "idref"]]),
            rec("Testg", "Gus", [["phd.year", "1990", "wikidata"], ["institution", "Univ. A", "orcid"]]),
            rec("Testh", "Hal", [["name.other", "H. Testh", "orcid"]], [["name.other", "Hal J. Testh", "openalex"]]),
            rec("Testi", "Ida", [["web", "https://a.example", "orcid"]], [["web", "https://b.example", "openalex"]]),
            rec("Testj", "Jo"),
        ];
        const infos = wvPpInfos(all);
        for (const r of all) expect(wvPpConflicts(r).length > 0, r.last).to.equal(infos.get(r.id)!.conflict);
        expect(all.filter((r) => wvPpConflicts(r).length).map((r) => r.last)).to.deep.equal(["Testf", "Testi"]);
    });

    // Review 2026-12-02: the separators were ASCII whatever the language; the Chinese text mixed them with its
    // full-width colon. The caller hands the language's own.
    it("the separators are the caller's: between sources, values and facts", () => {
        const r = rec("Testz", "Zed", [["phd.institution", "Univ. A", "orcid"], ["phd.institution", "Univ. A", "idref"], ["phd.institution", "Univ. B", "openalex"], ["phd.year", "1988", "wikidata"], ["phd.year", "1989", "idref"]]);
        const plain = text(r);
        expect(plain, "two sources on one value, two values, two facts: " + plain).to.include(", ").and.to.include(" · ").and.to.include("; ");
        const zh = wvPpConflictText(wvPpConflicts(r), Object.assign({}, WORDS, { sep: { sources: "、", values: " / ", facts: "；" } }));
        expect(zh).to.include("、").and.to.include(" / ").and.to.include("；");
        expect(zh).to.not.include(", ").and.to.not.include(" · ").and.to.not.include("; ");
    });

    it("no conflict: no text", () => {
        expect(wvPpConflicts(rec("Testk", "Kim", [["phd.year", "1990", "wikidata"]]))).to.deep.equal([]);
        expect(wvPpConflictText([], WORDS)).to.equal("");
    });
    it("the spelling shown, a source once, the ids of a link; a span of one year is that year", () => {
        expect(text(rec("Testl", "Lou", [["phd.institution", "Dune college", "wikidata"], ["phd.institution", "Dune College", "orcid"], ["phd.institution", "Fjord University", "idref"]])))
            .to.equal("PhD institution: Dune College Wikidata, ORCID · Fjord University IdRef");
        const v = rec("Testm", "Moe", [["phd.year", "1988", "wikidata"], ["phd.year", "1989", "orcid"]]);
        v.lines.push({ fact: "phd.year", value: "1988", source: "wikidata", status: "suggested", via: "Q5" });
        expect(text(v)).to.equal("PhD year: 1989 ORCID · 1988 Wikidata");
        const a = rec("Testn", "Nan", [["link.advisor", "Ada Nomen", "thesesfr"]]), ref = { orcid: "0000-0002-1111-1111" };
        wvPpMerge(a, [{ fact: "link.advisor", value: "Bruno Marlow", source: "wikidata", status: "suggested", ref }], "2026-11-20");
        expect((wvPpConflictOf(a, "link.advisor") || []).map((x) => [x.value, x.ref])).to.deep.equal([["Bruno Marlow", ref]]);
        expect(wvPpYearsMean("2018–2018", "openalex")).to.deep.equal({ kind: "paper", from: "2018", to: "" });
    });
});

describe("lib/people-list -- wvPpTableSort() by the Disagreement column", () => {
    it("by the text shown, a researcher without one last either way", () => {
        const a = rec("Alpha", "A"), b = rec("Beta", "B"), c = rec("Gamma", "C");
        const texts = new Map([[a.id, "PhD year: 1989 IdRef"], [c.id, "Institution: Univ. A ORCID"]]);
        const infos = wvPpInfos([a, b, c]);
        const names = (dir: "asc" | "desc") => wvPpTableSort([a, b, c], infos, "disagree", dir, null, undefined, null, texts).map((r) => r.last);
        expect(names("asc")).to.deep.equal(["Gamma", "Alpha", "Beta"]);
        expect(names("desc")).to.deep.equal(["Alpha", "Gamma", "Beta"]);
    });
});
