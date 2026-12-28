// Node-tier unit tests for lib/people-record.ts wvPpDiffer: when the sources of a fact disagree, and when its other values
// are true at the same time (srcdis140; MJT 2026-12-22 16:40, on a researcher listed for three institutions and two
// countries). Every record is invented.
import { expect } from "chai";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpDiffer, wvPpFactBack, wvPpFactLines, wvPpMerge, wvPpNewRecord, wvPpShown } from "../../src/lib/people-record";
import { wvPpConflictOf, wvPpConflicts, wvPpInfos, wvPpMoreOf } from "../../src/lib/people-list";

/** "a b" shown, "c" chosen or new: each value by its sources; the first is the one shown. */
const V = (...vals: string[]) => vals.map((s, i) => ({ sources: s.replace(/[!*]/g, "").split(" ").filter(Boolean), shown: i === 0, chosen: s.includes("!"), isNew: s.includes("*") }));

const NOW = new Date("2026-12-22T10:00:00Z");
let n = 0;
type Row = [string, string, WvPpLine["source"]];
function rec(...fetches: Row[][]): WvPpRecord {
    const r = wvPpNewRecord("d" + (++n), "Testa", "Ann", NOW);
    fetches.forEach((rows, i) => wvPpMerge(r, rows.map(([fact, value, source]) => ({ fact, value, source, status: "suggested" as const })), "2026-12-1" + i));
    return r;
}
const conflict = (r: WvPpRecord) => !!wvPpInfos([r]).get(r.id)?.conflict;

describe("lib/people-record -- wvPpDiffer(): a disagreement, or several values at once", () => {
    it("one value, or none: nothing", () => {
        for (const several of [true, false]) {
            expect(wvPpDiffer(several, [])).to.equal("");
            expect(wvPpDiffer(several, V("orcid"))).to.equal("");
        }
    });

    it("a fact with one right value: any other value is a disagreement, however many sources the one shown has", () => {
        expect(wvPpDiffer(false, V("orcid", "wikidata"))).to.equal("conflict");
        expect(wvPpDiffer(false, V("orcid openalex", "wikidata"))).to.equal("conflict");
        expect(wvPpDiffer(false, V("orcid", "orcid"))).to.equal("conflict");
    });

    it("one that may have several: two sources for the value shown settle it", () => {
        expect(wvPpDiffer(true, V("openalex orcid", "openalex", "openalex"))).to.equal("more");
        expect(wvPpDiffer(true, V("openalex orcid", "wikidata"))).to.equal("more");
    });

    it("one source for the value shown: a disagreement when another source says something else, not when the same one gives both", () => {
        expect(wvPpDiffer(true, V("orcid", "openalex"))).to.equal("conflict");
        expect(wvPpDiffer(true, V("orcid", "orcid"))).to.equal("more");
        expect(wvPpDiffer(true, V("orcid", "openalex orcid"))).to.equal("more");
        expect(wvPpDiffer(true, V("orcid", "orcid", "openalex")), "one of them does").to.equal("conflict");
    });

    it("once the user chose: only what came since, by the same rule", () => {
        expect(wvPpDiffer(false, V("orcid!", "wikidata"))).to.equal("");
        expect(wvPpDiffer(false, V("orcid!", "wikidata*"))).to.equal("conflict");
        expect(wvPpDiffer(true, V("orcid!", "openalex"))).to.equal("");
        expect(wvPpDiffer(true, V("orcid!", "openalex*"))).to.equal("conflict");
        expect(wvPpDiffer(true, V("orcid openalex!", "wikidata*"))).to.equal("more");
        expect(wvPpDiffer(true, V("!", "openalex*")), "typed by the user").to.equal("conflict");
    });
});

describe("lib/people-list -- the rule on a record: wvPpConflicts(), wvPpMoreOf()", () => {
    it("three institutions and two countries, the ones shown given by two sources: nobody to list, the others under the one shown", () => {
        const r = rec([
            ["institution", "University of Nowhere", "scholar"], ["institution", "University of Nowhere", "orcid"],
            ["institution", "Imaginary Institute for Flows", "scholar"], ["institution", "Nowhere Center for Fluids", "scholar"],
            ["country", "NL", "scholar"], ["country", "NL", "orcid"], ["country", "DE", "scholar"],
        ]);
        expect(wvPpConflicts(r)).to.deep.equal([]);
        expect(conflict(r)).to.equal(false);
        expect((wvPpMoreOf(r, "institution") || []).map((x) => x.value)).to.deep.equal(["University of Nowhere", "Imaginary Institute for Flows", "Nowhere Center for Fluids"]);
        expect((wvPpMoreOf(r, "country") || []).map((x) => x.value)).to.deep.equal(["NL", "DE"]);
        expect(wvPpConflictOf(r, "institution")).to.equal(null);
        expect(wvPpShown(r, "institution")[0]).to.include({ conflict: false, more: true, values: 3 });
    });

    it("the same person with two PhD years: listed for the year alone", () => {
        const r = rec([["institution", "University of Nowhere", "scholar"], ["institution", "University of Nowhere", "orcid"], ["institution", "Imaginary Institute for Flows", "scholar"], ["phd.year", "2008", "wikidata"], ["phd.year", "2009", "orcid"]]);
        expect(wvPpConflicts(r).map((c) => c.fact)).to.deep.equal(["phd.year"]);
        expect(conflict(r)).to.equal(true);
        expect(wvPpMoreOf(r, "phd.year"), "to check, not more").to.equal(null);
    });

    it("the current institution of one source against another's: to check; chosen by the user: nothing left, not even \"more\"", () => {
        const r = rec([["institution", "University of Nowhere", "orcid"], ["institution", "Imaginary Institute for Flows", "scholar"]]);
        expect(wvPpConflicts(r).map((c) => c.fact)).to.deep.equal(["institution"]);
        wvPpAct(r, "institution", "Imaginary Institute for Flows", "keep");
        expect(wvPpConflicts(r)).to.deep.equal([]);
        expect(wvPpMoreOf(r, "institution")).to.equal(null);
        expect(wvPpShown(r, "institution")[0].value).to.equal("Imaginary Institute for Flows");
    });

    it("a new value of a fact that takes several (a web page) is still to check", () => {
        const r = rec([["web", "https://a.example", "orcid"]], [["web", "https://b.example", "openalex"]]);
        expect(wvPpConflicts(r).map((c) => c.fact)).to.deep.equal(["web"]);
        expect(wvPpMoreOf(r, "web")).to.equal(null);
    });

    it("a choice taken back: the fact as it was, its new values new again; what a source gave since stays, the other facts untouched", () => {
        const r = rec([["phd.year", "2008", "wikidata"], ["phd.year", "2009", "orcid"], ["country", "NL", "orcid"]]);
        const before = JSON.stringify(r.lines), was = wvPpFactLines(r, "phd.year");
        wvPpAct(r, "phd.year", "2008", "keep");
        expect(wvPpShown(r, "phd.year")[0].value).to.equal("2008");
        wvPpFactBack(r, "phd.year", was);
        expect(JSON.stringify(r.lines)).to.equal(before);
        wvPpAct(r, "phd.year", "2008", "keep");
        wvPpMerge(r, [{ fact: "phd.year", value: "2010", source: "idref", status: "suggested" }], "2026-12-20");
        wvPpFactBack(r, "phd.year", was);
        expect((wvPpConflictOf(r, "phd.year") || []).map((x) => x.value).sort()).to.deep.equal(["2008", "2009", "2010"]);
        expect(wvPpShown(r, "country")[0].value).to.equal("NL");
        const w = rec([["web", "https://a.example", "orcid"]], [["web", "https://b.example", "openalex"]]), wl = wvPpFactLines(w, "web");
        wvPpAct(w, "web", "https://b.example", "keep");
        expect(wvPpConflicts(w)).to.deep.equal([]);
        wvPpFactBack(w, "web", wl);
        expect(wvPpConflicts(w).map((c) => c.fact)).to.deep.equal(["web"]);
    });
    it("a choice taken back: the same value given since by another source stays", () => {
        const r = rec([["country", "NL", "orcid"]]), was = wvPpFactLines(r, "country");
        wvPpAct(r, "country", "NL", "keep");
        wvPpMerge(r, [{ fact: "country", value: "NL", source: "wikidata", status: "suggested" }], "2026-12-20");
        wvPpFactBack(r, "country", was);
        expect(r.lines.map((l) => l.source)).to.deep.equal(["orcid", "wikidata"]);
    });
});
