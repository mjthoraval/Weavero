// Node-tier unit tests for a researcher's page seen through its sources of data (src/lib/people-srcfilter.ts;
// srcfilter140, MJT 2026-12-22 16:01). The people and the values are invented.
import { expect } from "chai";
import { WvSfSel, wvSfClick, wvSfConflicts, wvSfLines, wvSfOn, wvSfPass, wvSfRec, wvSfRowSources } from "../../src/lib/people-srcfilter";
import { wvPpAct, wvPpGroups, wvPpMerge, wvPpNewRecord } from "../../src/lib/people-record";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";
import type { WvPsStats } from "../../src/lib/people-srcstat";

const NOW = new Date("2026-12-22T10:00:00Z");
const only = (...k: string[]): WvSfSel => ({ inc: k, exc: [] }), hide = (...k: string[]): WvSfSel => ({ inc: [], exc: k });
let n = 0;
function person(rows: Array<[string, string, WvPpLine["source"]]>): WvPpRecord {
    const r = wvPpNewRecord("f" + (++n), "Quarrendon", "Isolde", NOW);
    wvPpMerge(r, rows.map(([fact, value, source]) => ({ fact, value, source, status: "suggested" as const })), "2026-12-20");
    return r;
}
const shown = (r: WvPpRecord): string[] => [...new Set(r.lines.map((l) => l.fact + "=" + l.value))];

describe("lib/people-srcfilter", () => {
    it("a value shows when one of its sources is wanted: chosen, or none is, and not hidden", () => {
        expect(wvSfPass(null, [])).to.equal(true);
        expect(wvSfPass(only("orcid"), ["orcid", "wikidata"])).to.equal(true);
        expect(wvSfPass(only("orcid"), ["wikidata"])).to.equal(false);
        expect(wvSfPass(hide("orcid"), ["orcid", "wikidata"])).to.equal(true);
        expect(wvSfPass(hide("orcid", "wikidata"), ["orcid", "wikidata"])).to.equal(false);
        expect(wvSfPass({ inc: ["orcid", "openalex"], exc: ["openalex"] }, ["openalex"])).to.equal(false);
        expect([wvSfOn(null), wvSfOn(only()), wvSfOn(hide("me"))]).to.deep.equal([false, false, true]);
    });

    it("a disagreement stays whole while a wanted source gives something for its fact, and goes with the last one", () => {
        const r = person([["phd.year", "1992", "orcid"], ["phd.year", "1993", "wikidata"], ["birth.year", "1960", "wikidata"], ["birth.year", "1961", "openalex"]]);
        const facts = (s: WvSfSel | null) => wvSfConflicts(r, s).map((c) => c.fact + " " + c.values.map((v) => v.value).sort().join("/")).sort();
        const both = facts(null);
        expect(both).to.have.length(2);
        expect(facts(only("orcid"))).to.deep.equal(["phd.year 1992/1993"], "Wikidata's year still there to compare with");
        expect(facts(only("wikidata"))).to.deep.equal(both);
        expect(facts(only("idref"))).to.deep.equal([]);
        expect(facts(hide("wikidata"))).to.deep.equal(both, "ORCID and OpenAlex have their word");
        expect(facts(hide("wikidata", "openalex"))).to.deep.equal(["phd.year 1992/1993"]);
    });

    it("a click chooses or lets go, Alt+click hides or lets go, several at once; the one before is not changed", () => {
        const a = wvSfClick(null, "orcid", false);
        expect(a).to.deep.equal(only("orcid"));
        const b = wvSfClick(a, "openalex", false);
        expect(b).to.deep.equal(only("orcid", "openalex"));
        expect(wvSfClick(b, "orcid", false)).to.deep.equal(only("openalex"));
        expect(wvSfClick(b, "orcid", true)).to.deep.equal({ inc: ["openalex"], exc: ["orcid"] });
        expect(wvSfClick(hide("orcid"), "orcid", true)).to.deep.equal(only());
        expect(wvSfClick(hide("orcid"), "orcid", false), "a click on a hidden one: back").to.deep.equal(only());
        expect(a).to.deep.equal(only("orcid"));
    });

    it("the record as the wanted sources tell it: a value two sources give stays, with both its lines; the record is not touched", () => {
        const r = person([["institution", "Fell University", "orcid"], ["institution", "Fell University", "wikidata"], ["phd.year", "2001", "wikidata"], ["country", "SE", "scholar"]]);
        const before = JSON.stringify(r);
        const s = wvSfRec(r, only("orcid"));
        expect(shown(s)).to.deep.equal(["institution=Fell University"]);
        expect(s.lines.map((l) => l.source)).to.have.members(["orcid", "wikidata"]);
        expect(shown(wvSfRec(r, hide("wikidata")))).to.have.members(["institution=Fell University", "country=SE"]);
        expect(shown(wvSfRec(r, hide("wikidata", "orcid")))).to.deep.equal(["country=SE"]);
        expect(JSON.stringify(r)).to.equal(before);
        expect(wvSfRec(r, only()), "nothing chosen: the record itself").to.equal(r);
    });

    it("a value set aside for another shows once the kept one is left out; a rejected value never comes back", () => {
        const r = person([["phd.year", "2001", "orcid"], ["phd.year", "2002", "thesesfr"], ["country", "SE", "scholar"]]);
        wvPpAct(r, "phd.year", "2001", "keep");
        wvPpAct(r, "country", "SE", "reject");
        const status = (x: WvPpRecord) => wvPpGroups(x, "phd.year").map((g) => g[0].value + " " + g[0].status);
        const s = wvSfRec(r, only("thesesfr"));
        expect(status(s)).to.deep.equal(["2002 suggested"]);
        expect(r.lines.find((l) => l.value === "2002")!.status, "the record keeps its own").to.equal("alternative");
        expect(shown(wvSfRec(r, only("openalex")))).to.deep.equal([]);
    });

    it("what only the user gives -- contact details, custom fields, events -- is theirs", () => {
        const r = { ...person([]), contact: [{ x: 1 }], custom: [{ x: 1 }], events: [{ x: 1 }] } as unknown as WvPpRecord;
        const c = (x: WvPpRecord) => [(x.contact || []).length, (x.custom || []).length, (x.events || []).length];
        expect(c(wvSfRec(r, only("me")))).to.deep.equal([1, 1, 1]);
        expect(c(wvSfRec(r, only("orcid")))).to.deep.equal([0, 0, 0]);
        expect(c(wvSfRec(r, hide("me")))).to.deep.equal([0, 0, 0]);
        expect(c(wvSfRec(r, hide("orcid")))).to.deep.equal([1, 1, 1]);
    });

    it("a publication: OpenAlex's when it lists it, your items' when you have it, the source of its abstract", () => {
        expect(wvSfRowSources({ w: { id: "W12" }, ids: [3] })).to.deep.equal(["openalex", "items"]);
        expect(wvSfRowSources({ w: { id: "W12" }, ids: [] })).to.deep.equal(["openalex"]);
        expect(wvSfRowSources({ w: { id: "item-3" }, ids: [3] })).to.deep.equal(["items"]);
        expect(wvSfRowSources({ w: { id: "W12" }, epmc: { at: "MED/1" } }), "listed by both").to.deep.equal(["openalex", "epmc"]);
        expect(wvSfRowSources({ w: { id: "epmc-MED-4", abstract: "Words.", absSrc: "epmc" }, ids: [3], epmc: { at: "MED/4" } })).to.deep.equal(["items", "epmc"]);
        expect(wvSfRowSources({ w: { id: "W12", abstract: "Words.", absSrc: "s2" } })).to.deep.equal(["openalex", "s2"]);
        expect(wvSfRowSources({ w: { id: "W12", absSrc: "s2" } }), "no abstract: nothing from there").to.deep.equal(["openalex"]);
    });

    it("the popup's lines: values, papers, abstracts and figures apart; a source chosen that gives nothing any more keeps its line", () => {
        const stats = { sources: [
            { key: "openalex", values: 2, date: "", kinds: [{ kind: "ids", n: 1 }, { kind: "links", n: 1 }, { kind: "works", n: 5 }, { kind: "abstracts", n: 4 }, { kind: "figures", n: 3 }] },
            { key: "epmc", values: 0, date: "", kinds: [{ kind: "works", n: 4 }, { kind: "preprints", n: 1 }, { kind: "abstracts", n: 1 }] },
            { key: "s2", values: 0, date: "", kinds: [{ kind: "abstracts", n: 2 }] },
        ] } as unknown as WvPsStats;
        expect(wvSfLines(stats, hide("hal"))).to.deep.equal([
            { key: "openalex", values: 2, papers: 5, abs: 4, figures: 3 },
            { key: "epmc", values: 0, papers: 4, abs: 1, figures: 0 },
            { key: "s2", values: 0, papers: 0, abs: 2, figures: 0 },
            { key: "hal", values: 0, papers: 0, abs: 0, figures: 0 },
        ]);
    });
    it("two hidden one after the other; a source has one line; a value set aside stays so beside the kept one; the talks' abstracts", () => {
        expect(wvSfClick(hide("orcid"), "wikidata", true)).to.deep.equal(hide("orcid", "wikidata"));
        expect(wvSfLines({ sources: [{ key: "s2", values: 0, date: "", kinds: [] }] } as unknown as WvPsStats, only("s2"))).to.have.length(1);
        const r = person([["phd.year", "2001", "orcid"], ["phd.year", "2002", "thesesfr"], ["country", "SE", "scholar"]]);
        wvPpAct(r, "phd.year", "2001", "keep"); wvPpAct(r, "country", "SE", "reject");
        expect(wvSfRec(r, only("orcid", "thesesfr")).lines.map((l) => l.value + " " + l.status).sort()).to.deep.equal(["2001 chosen", "2002 alternative"]);
        expect(shown(wvSfRec(r, only("scholar")))).to.deep.equal([]);
        expect(wvSfRowSources({ w: { id: "W1", abstract: "Words.", absSrc: "aps" } })).to.deep.equal(["openalex", "aps"]);
    });
});
