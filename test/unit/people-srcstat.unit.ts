// Node-tier unit tests for the Data Sources page's numbers (src/lib/people-srcstat.ts; srcpage140, MJT 2026-12-22:
// "including all statistics of where the data already included and what could still be used to complete the data").
// Every expected number is counted by hand from the invented record beside it.
import { expect } from "chai";
import { WV_PS_OLD_DAYS, wvPsAsked, wvPsDays, wvPsEpmc, wvPsEpmcNone, wvPsKindOf, wvPsNoneKeep, wvPsPlan, wvPsS2None, wvPsStats, wvPsTalksNone } from "../../src/lib/people-srcstat";
import type { WvPsInput, WvPsWork } from "../../src/lib/people-srcstat";
import { WV_PP_FACTS_LIVE, wvPpAct, wvPpEdit, wvPpMerge, wvPpNewRecord } from "../../src/lib/people-record";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";

const NOW = new Date("2026-12-22T10:00:00Z");
const ORDER = ["openalex", "orcid", "thesesfr", "idref", "wikidata", "academictree", "s2", "scholar", "radar", "items", "me"];
let n = 0;
type Row = [string, string, WvPpLine["source"]];
const fetched = (r: WvPpRecord, date: string, rows: Row[]) =>
    wvPpMerge(r, rows.map(([fact, value, source]) => ({ fact, value, source, status: "suggested" as const })), date);
const blank = () => wvPpNewRecord("s" + (++n), "Kumquat", "Ada", NOW);
const input = (rec: WvPpRecord, more?: Partial<WvPsInput>): WvPsInput =>
    ({ rec, looked: "2026-12-20", works: [], worksCount: 0, figures: [], aft: null, asked: {}, france: true, scholarLinks: [], absAsked: "", order: ORDER, local: ["radar", "items", "me"], today: "2026-12-22", ...more });
const work = (s: string): WvPsWork => ({ oa: s.includes("o"), doi: s.includes("d"), abs: s.includes("a"), itemAbs: s.includes("i"), inLib: s.includes("l") });

/** A researcher with a bit of everything, looked up twice. */
function full(): WvPpRecord {
    const r = blank();
    fetched(r, "2026-11-01", [
        ["openalex", "A5000000001", "openalex"], ["orcid", "0000-0002-1825-0097", "openalex"], ["institution", "Univ. A", "openalex"], ["name.other", "A. Kumquat", "openalex"],
        ["orcid", "0000-0002-1825-0097", "orcid"], ["institution", "Univ. A", "orcid"], ["position", "Professor", "orcid"], ["phd.year", "2001", "orcid"],
        ["birth.year", "1975", "wikidata"], ["link.advisor", "Bo Lime", "wikidata"], ["name.other", "Kumquat, Ada Z.", "items"],
    ]);
    fetched(r, "2026-12-20", [["openalex", "A5000000001", "openalex"]]);
    return r;
}

describe("lib/people-srcstat -- wvPsStats()", () => {
    it("each source: its values, by kind, and the day it last gave one; the page's order; a value two sources give counts for each; an institution or a name read in papers for none", () => {
        const s = wvPsStats(input(full()));
        expect(s.sources).to.deep.equal([
            { key: "openalex", values: 2, date: "2026-12-20", kinds: [{ kind: "ids", n: 2 }] },
            { key: "orcid", values: 4, date: "2026-11-01", kinds: [{ kind: "ids", n: 1 }, { kind: "jobs", n: 2 }, { kind: "phd", n: 1 }] },
            { key: "wikidata", values: 2, date: "2026-11-01", kinds: [{ kind: "birth", n: 1 }, { kind: "links", n: 1 }] },
            { key: "items", values: 1, date: "2026-11-01", kinds: [{ kind: "names", n: 1 }] },
        ]);
        expect(s.silent, "the outside sources that gave nothing, not asked yet; never the user's own").to.deep.equal(["thesesfr", "idref", "academictree", "s2", "scholar"]);
    });

    it("the totals: each distinct value once, in one group, and the groups add up", () => {
        const r = full();
        wvPpAct(r, "position", "Professor", "keep");
        wvPpEdit(r, "web", "https://kumquat.example/", "2026-12-21");
        wvPpAct(r, "birth.year", "1975", "reject");
        const t = wvPsStats(input(r)).totals;
        // openalex id, orcid, institution, 1 name (the one read in papers left out), position, phd year, advisor, web = 8; the birth year rejected.
        expect(t.values).to.equal(8);
        expect({ chosen: t.chosen, items: t.items, confirmed: t.confirmed, suggested: t.suggested, aside: t.aside, rejected: t.rejected })
            .to.deep.equal({ chosen: 2, items: 1, confirmed: 3, suggested: 2, aside: 0, rejected: 1 });
        expect(t.chosen + t.items + t.confirmed + t.suggested + t.aside, "the groups add up").to.equal(t.values);
    });

    it("a value set aside for the one the user kept is counted apart; a rejected value counts for no source", () => {
        const r = blank();
        fetched(r, "2026-12-20", [["phd.year", "2001", "orcid"], ["phd.year", "2002", "thesesfr"], ["country", "FR", "orcid"]]);
        wvPpAct(r, "phd.year", "2001", "keep");
        wvPpAct(r, "country", "FR", "reject");
        const s = wvPsStats(input(r));
        expect([s.totals.values, s.totals.chosen, s.totals.aside, s.totals.rejected]).to.deep.equal([2, 1, 1, 1]);
        expect(s.sources.map((x) => [x.key, x.values])).to.deep.equal([["orcid", 1], ["thesesfr", 1]]);
    });

    it("\"from your items only\" is a value no other source gives", () => {
        const r = blank();
        fetched(r, "2026-12-20", [["name.other", "A. Kumquat", "items"], ["name.other", "A. Kumquat", "wikidata"], ["name.other", "Kumquat, Ada Z.", "items"]]);
        const s = wvPsStats(input(r));
        expect([s.totals.values, s.totals.items, s.totals.suggested]).to.deep.equal([2, 1, 1]);
        expect(s.sources.map((x) => [x.key, x.values])).to.deep.equal([["wikidata", 1], ["items", 2]]);
    });

    it("works: all, from OpenAlex, from the items alone, with a DOI, with an abstract from either side, in a library", () => {
        const s = wvPsStats(input(full(), { works: ["oda", "od", "odil", "o", "l", "dil"].map(work) }));
        expect(s.totals).to.include({ works: 6, worksOa: 4, worksItems: 2, doi: 4, abs: 3, inLib: 3 });
        expect(s.sources[0].kinds.slice(-2)).to.deep.equal([{ kind: "works", n: 4 }, { kind: "abstracts", n: 1 }]);
        expect(s.sources.find((x) => x.key === "items")!.kinds).to.deep.equal([{ kind: "names", n: 1 }, { kind: "works", n: 3 }]);   // every paper of a library, the one OpenAlex lists too
        expect(s.gaps.find((g) => g.key === "abstracts"), "3 of the 6 have none; one is an OpenAlex work with a DOI, which Semantic Scholar can be asked about")
            .to.deep.equal({ key: "abstracts", sources: ["s2"], act: "s2abs", n: 3, ask: 1 });
    });

    it("figures and the Academic Family Tree's links count for their sources, with their own dates, and are no values of the record", () => {
        const s = wvPsStats(input(full(), {
            figures: [{ source: "openalex", n: 3, date: "2026-12-20" }, { source: "s2", n: 3, date: "2026-12-21T08:00:00Z" }],
            aft: { up: 2, down: 5, date: "2025-06-01" },
        }));
        const of = (k: string) => s.sources.find((x) => x.key === k);
        expect(of("s2")).to.deep.equal({ key: "s2", values: 0, date: "2026-12-21", kinds: [{ kind: "figures", n: 3 }] });
        expect(of("academictree")).to.deep.equal({ key: "academictree", values: 0, date: "2025-06-01", kinds: [{ kind: "links", n: 7 }] });
        expect(s.totals.values).to.equal(wvPsStats(input(full())).totals.values);
    });

    it("what only the user gives counts as theirs, apart: contact details, custom fields, events", () => {
        const r = { ...full(), contact: [{}, {}], custom: [{}], events: [{}] } as unknown as WvPpRecord;
        expect(wvPsStats(input(r)).sources.find((x) => x.key === "me")!.kinds).to.deep.equal([{ kind: "typed", n: 4 }]);
        expect(wvPsStats(input(full())).sources.find((x) => x.key === "me")).to.equal(undefined);
    });

    it("a source the page does not know yet is still counted, after the others", () => {
        const r = blank();
        r.lines.push({ fact: "web", value: "https://a.example/", source: "hal" as WvPpLine["source"], status: "suggested", date: "2026-12-20" });
        r.lines.push({ fact: "country", value: "FR", source: "orcid", status: "confirmed", date: "2026-12-20" });
        expect(wvPsStats(input(r)).sources.map((x) => [x.key, x.values])).to.deep.equal([["orcid", 1], ["hal", 1]]);
    });

    it("never looked up: said first, and every gap the lookup can fill asks for it", () => {
        const g = wvPsStats(input(blank(), { looked: "" })).gaps;
        expect(g.map((x) => [x.key, x.act])).to.deep.equal([["never", "lookup"], ["openalex", "lookup"], ["orcid", "lookup"], ["idref", "lookup"], ["wikidata", "lookup"],
            ["job", "lookup"], ["phd", "lookup"], ["birth", "lookup"], ["advisor", "lookup"], ["scholar", "scholar"]]);
        expect(g.find((x) => x.key === "birth")!.sources, "Wikidata and IdRef have a birth year").to.deep.equal(["wikidata", "idref"]);
        expect(g.find((x) => x.key === "job")!.sources).to.deep.equal(["orcid", "openalex", "idref"]);
    });

    it("looked up lately: what is still missing is the user's to add", () => {
        const g = wvPsStats(input(full(), { works: [work("od")] })).gaps;
        expect(g.map((x) => [x.key, x.act, x.fact])).to.deep.equal([["idref", "add", "idref"], ["wikidata", "add", "wikidata"],
            ["scholar", "scholar", undefined], ["s2Figures", "s2", undefined], ["abstracts", "s2abs", undefined]]);
    });

    it("no identifier at all: a lookup lists the profiles to pick from, however recent the last one", () => {
        const g = wvPsStats(input(blank())).gaps;
        expect(g[0]).to.deep.include({ key: "openalex", act: "lookup" });
        expect(g[1]).to.deep.include({ key: "orcid", act: "add" });
    });

    it("looked up long ago: past " + WV_PS_OLD_DAYS + " days, not on the day itself", () => {
        expect(wvPsDays("2026-06-25", "2026-12-22")).to.equal(180);
        const at = (looked: string) => wvPsStats(input(full(), { looked })).gaps.map((x) => x.key + ":" + x.act);
        expect(at("2026-06-25")).to.not.include("old:lookup");
        expect(at("2026-06-24")).to.include("old:lookup").and.to.include("idref:lookup");
    });

    it("the family tree's advisor fills the advisor gap, its students alone do not; Google Scholar: the profile, then its figures", () => {
        const r = blank();
        const keys = (more: Partial<WvPsInput>) => wvPsStats(input(r, more)).gaps.map((x) => x.key);
        expect(keys({ aft: { up: 1, down: 0, date: "" } })).to.not.include("advisor");
        expect(keys({ aft: { up: 0, down: 3, date: "" } })).to.include("advisor");
        r.lines.push({ fact: "scholar", value: "abcDEF123AAJ", source: "me", status: "chosen" });
        expect(keys({})).to.include("scholarFigures").and.to.not.include("scholar");
        expect(keys({ figures: [{ source: "scholar", n: 3, date: "2026-12-20" }] })).to.not.include("scholarFigures");
    });

    it("no PhD in the record, a year in the Academic Family Tree: the gap stays, and says it", () => {
        const phd = (more: Partial<WvPsInput>, r = blank()) => wvPsStats(input(r, more)).gaps.find((x) => x.key === "phd");
        expect(phd({ aft: { up: 1, down: 0, date: "", phd: "1992" } })).to.include({ act: "add", fact: "phd.institution", aft: "1992" });
        expect(phd({ aft: { up: 1, down: 0, date: "", phd: "" } })).to.not.have.property("aft");
        expect(phd({})).to.not.have.property("aft");
        const r = blank();
        r.lines.push({ fact: "phd.year", value: "1991", source: "me", status: "chosen" });
        expect(phd({ aft: { up: 1, down: 0, date: "", phd: "1992" } }, r)).to.equal(undefined);
    });

    it("Semantic Scholar is offered only with an OpenAlex work that has a DOI; works past the ones read are said", () => {
        const keys = (w: string[], count = 0) => wvPsStats(input(full(), { works: w.map(work), worksCount: count })).gaps;
        expect(keys(["oa", "dl"]).map((x) => x.key), "the DOI is an item's, not an OpenAlex work's").to.not.include("s2Figures");
        expect(keys(["oad"], 700).find((x) => x.key === "worksMore")).to.deep.equal({ key: "worksMore", sources: ["openalex"], act: "rest", n: 699 });
        const most = wvPsStats(input(full(), { works: Array.from({ length: 5000 }, () => work("oad")), worksCount: 6000 })).gaps;
        expect(most.find((x) => x.key === "worksMore"), "as many as Weavero reads").to.deep.equal({ key: "worksMore", sources: [], act: "none", n: 1000 });
        // worksall141b: a profile never read, or an end not known: one line, one button.
        const cut = (o: object) => wvPsStats(input(full(), { works: [work("oad")], worksCount: 700, ...o })).gaps.filter((x) => x.key.startsWith("works"));
        expect(cut({ worksLack: 1, worksOpen: true })).to.deep.equal([{ key: "worksLack", sources: ["openalex"], act: "rest", n: 1 }]);
        expect(cut({ worksOpen: true }).map((x) => [x.key, x.act])).to.deep.equal([["worksOpen", "rest"]]);
        expect(keys([]).find((x) => x.key === "works"), "a profile and no works: look up").to.deep.include({ act: "lookup" });
    });

    it("every fact in play has a kind of its own, none falls into \"other\"", () => {
        expect(WV_PP_FACTS_LIVE.filter((d) => wvPsKindOf(d.key) === "other").map((d) => d.key)).to.deep.equal([]);
    });

    // ---- srcauto140 (the master, 2026-12-22 13:07) ----

    it("the sources that gave nothing: asked, with the day, apart from those not asked yet", () => {
        const at = (date: string, found = false) => ({ date, found });
        const s = wvPsStats(input(full(), { asked: { openalex: at("2026-12-20", true), thesesfr: at("2026-12-20"), idref: at("2026-12-20"), academictree: at("2026-12-22") } }));
        expect(s.empty, "the newest first; a source that gave values is in neither list").to.deep.equal([{ date: "2026-12-22", sources: ["academictree"] }, { date: "2026-12-20", sources: ["thesesfr", "idref"] }]);
        expect(s.silent).to.deep.equal(["s2", "scholar"]);
        // Wikidata answered, and the user rejected all it gave: it did not find nothing, and it was asked.
        const r = blank();
        fetched(r, "2026-12-20", [["birth.year", "1975", "wikidata"]]);
        wvPpAct(r, "birth.year", "1975", "reject");
        const s2 = wvPsStats(input(r, { asked: { wikidata: at("2026-12-20", true) } }));
        expect(s2.silent).to.not.include("wikidata");
        expect(s2.empty).to.deep.equal([]);
    });

    it("no tie to France: no IdRef gap, and theses.fr is no way to complete the PhD or the advisor", () => {
        const of = (france: boolean) => wvPsStats(input(blank(), { looked: "", france })).gaps;
        expect(of(false).map((g) => g.key)).to.not.include("idref");
        expect(of(false).find((g) => g.key === "phd")!.sources).to.deep.equal(["orcid"]);
        expect(of(false).find((g) => g.key === "birth")!.sources).to.deep.equal(["wikidata"]);
        expect(of(false).find((g) => g.key === "job")!.sources).to.deep.equal(["orcid", "openalex"]);
        expect(of(false).find((g) => g.key === "advisor")!.sources).to.deep.equal(["wikidata", "academictree"]);
        expect(of(true).find((g) => g.key === "phd")!.sources).to.deep.equal(["orcid", "thesesfr"]);
    });

    // netset141 (MJT 2026-12-23 06:36, "Kept and marked"): a service turned off in Settings is not asked any more.
    it("a source turned off: what it gave still counts; no gap offers to ask it, and it is not among those not asked yet", () => {
        const of = (off: string[], more: Partial<WvPsInput> = {}) => wvPsStats(input(full(), { off, ...more }));
        const on = of([]), off = of(["wikidata", "s2", "scholar"], { works: [work("od")] });
        expect(off.sources.map((x) => [x.key, x.values])).to.deep.equal(on.sources.map((x) => [x.key, x.values]));
        expect(off.silent).to.not.include.members(["wikidata"]).and.to.not.include("s2");
        for (const g of off.gaps) for (const k of ["wikidata", "s2"]) expect(g.sources, g.key).to.not.include(k);
        expect(off.gaps.map((g) => g.key)).to.not.include.members(["s2Figures"]).and.to.not.include("scholarFigures");
        // Every source of a gap off: the gap stays, with nobody to ask.
        const birth = wvPsStats(input(blank(), { off: ["wikidata", "idref", "thesesfr"] })).gaps.find((g) => g.key === "birth");
        expect(birth).to.deep.include({ sources: [], act: "add" });
    });

    it("all the sources of a lookup off: no lookup is planned; Google Scholar off: none of its pages is read", () => {
        const LOOK = ["openalex", "orcid", "hal", "zbmath", "thesesfr", "idref", "wikidata", "epmc", "inspire", "anr"];
        const gaps = wvPsStats(input(blank(), { looked: "", off: LOOK })).gaps;
        expect(gaps.map((g) => g.key)).to.not.include("never");
        expect(wvPsPlan(gaps, LOOK)).to.not.include("lookup");
        expect(wvPsPlan(wvPsStats(input(blank(), { looked: "" })).gaps)).to.include("lookup");
        const links = [{ user: "AbCdEfGhIjKl", url: "https://scholar.google.com/citations?user=AbCdEfGhIjKl", sources: ["wikidata"] }];
        const g = wvPsStats(input(blank(), { scholarLinks: links, off: ["scholar"] })).gaps;
        expect(wvPsPlan(g, ["scholar"])).to.not.include("scholarCheck").and.to.not.include("scholarRead");
    });

    it("\"nothing from X at the last lookup\" names only the sources really asked", () => {
        const birth = (asked: WvPsInput["asked"]) => wvPsStats(input(blank(), { asked })).gaps.find((g) => g.key === "birth")!;
        expect(birth({ wikidata: { date: "2026-12-20", found: false } })).to.deep.include({ vain: true, sources: ["wikidata"], act: "add" });
        expect(birth({ openalex: { date: "2026-12-20", found: true } }), "Wikidata was not asked: no identifier").to.not.have.property("vain");
    });

    it("a Google Scholar profile a source links to is offered; without one, its address is the user's to give", () => {
        const links = [{ user: "AbCdEfGhIjKl", url: "https://scholar.google.com/citations?user=AbCdEfGhIjKl", sources: ["wikidata"] }];
        expect(wvPsStats(input(blank(), { scholarLinks: links })).gaps.find((g) => g.key === "scholarCheck")).to.deep.include({ act: "scholarUse", links });
        const r = blank();
        r.lines.push({ fact: "scholar", value: "AbCdEfGhIjKl", source: "wikidata", status: "suggested" });
        const g = wvPsStats(input(r, { scholarLinks: links })).gaps;
        expect(g.map((x) => x.key), "asked before anything is read").to.not.include.members(["scholarFigures"]).and.to.not.include("scholar");
        expect(wvPsPlan(g.filter((x) => x.act === "scholarUse")), "its page not read yet: read, to compare").to.deep.equal(["scholarCheck"]);
        const read = links.map((l) => ({ ...l, check: { user: l.user, date: "2026-12-22", name: "Ute Ondarra", position: "", fits: true, shared: 2, listed: 20, known: 30, titles: [] } }));
        expect(wvPsPlan(wvPsStats(input(r, { scholarLinks: read })).gaps.filter((x) => x.act === "scholarUse")), "read: the user's to answer").to.deep.equal([]);
        expect(wvPsStats(input(blank())).gaps.find((g) => g.key === "scholar")).to.deep.include({ act: "scholar" });
    });

    it("abstracts: how many can be asked for, then how many no source has; the ones Semantic Scholar gave count as its own", () => {
        const w = (s: string, more: Partial<WvPsWork> = {}): WvPsWork => ({ ...work(s), ...more });
        const gap = (works: WvPsWork[], absAsked = "") => wvPsStats(input(full(), { works, absAsked })).gaps.find((g) => g.key === "abstracts");
        // Five without: two to ask for, one asked in vain, one without a DOI, one of the user's items only.
        const list = [w("oda"), w("od"), w("od"), w("od", { s2No: true }), w("o"), w("dl")];
        expect(gap(list)).to.deep.equal({ key: "abstracts", sources: ["s2"], act: "s2abs", n: 5, ask: 2 });
        const after = [w("oda"), w("oda", { s2: true }), w("od", { s2No: true }), w("od", { s2No: true }), w("o"), w("dl")];
        expect(gap(after, "2026-12-22")).to.deep.equal({ key: "abstracts", sources: [], act: "none", n: 4, no: 2, date: "2026-12-22" });
        const s = wvPsStats(input(full(), { works: after, absAsked: "2026-12-22" }));
        expect(s.sources.find((x) => x.key === "s2")).to.deep.equal({ key: "s2", values: 0, date: "2026-12-22", kinds: [{ kind: "abstracts", n: 1 }] });
        expect(s.sources[0].kinds.find((k) => k.kind === "abstracts"), "OpenAlex's own").to.deep.equal({ kind: "abstracts", n: 1 });
        expect(s.totals.abs).to.equal(2);
    });

    it("Europe PMC: every work it lists counts for it, its own ones apart in the totals; its abstracts asked for before Semantic Scholar's", () => {
        const w = (s: string, more: Partial<WvPsWork> = {}): WvPsWork => ({ ...work(s), ...more });
        const works = [w("oda"), w("oda", { epmc: "MED/1", epmcAbs: true, pre: 1 }), w("od", { epmc: "MED/2" }), w("o", { epmc: "MED/3" }), w("odi", { epmc: "MED/4" }), w("od", { epmc: "MED/5", epmcNo: true }),
            w("d", { epmc: "PPR/PPR6", epmcOwn: true }), w("da", { epmc: "MED/7", epmcOwn: true, epmcAbs: true }), w("d")];
        const s = wvPsStats(input(full(), { works, epmcRead: "2026-12-21", order: ["openalex", "epmc", "s2", "scholar", "items", "me"] }));
        expect(s.totals).to.include({ works: 9, worksOa: 6, worksEpmc: 2, worksItems: 1, abs: 4 });
        expect(s.sources.find((x) => x.key === "epmc")).to.deep.equal({ key: "epmc", values: 0, date: "2026-12-21", kinds: [{ kind: "works", n: 7 }, { kind: "preprints", n: 1 }, { kind: "abstracts", n: 2 }] });
        expect(s.sources[0].kinds.find((k) => k.kind === "abstracts"), "OpenAlex's own").to.deep.equal({ kind: "abstracts", n: 1 });
        // Without one: MED/2, /3, /5, PPR6 and the item; with a DOI and in OpenAlex: MED/2 and /5.
        expect(s.gaps.find((g) => g.key === "abstracts")).to.deep.equal({ key: "abstracts", sources: ["epmc", "s2"], act: "s2abs", n: 5, ask: 2, epmc: 3 });
        expect(wvPsEpmc(works)).to.deep.equal(["MED/2", "MED/3", "PPR/PPR6"]);
        const plan = wvPsPlan(s.gaps);
        expect(plan.indexOf("epmcAbs")).to.be.greaterThan(-1).and.lessThan(plan.indexOf("s2abs"));
        const only = wvPsStats(input(full(), { works: [w("o", { epmc: "MED/3" })] })).gaps.find((g) => g.key === "abstracts");
        expect(only, "by Look Up What Is Missing alone, no button").to.deep.equal({ key: "abstracts", sources: ["epmc"], act: "talks", n: 1, epmc: 1 });
        expect(wvPsPlan([only!]), "its own request, no look-up").to.deep.equal(["epmcAbs"]);
        expect(wvPsPlan([{ ...only!, relook: true }]), "one that may find more").to.deep.equal(["lookup", "epmcAbs"]);
        // One kept before 2026-12-27 may lack a part: Europe PMC alone is asked for it again, while it is on and until it said no.
        const old = (o: object, more: object = {}) => wvPsStats(input(full(), { works: [w("oda", { epmc: "MED/8", epmcAbs: true, epmcOld: true, ...o })], ...more })).gaps.find((g) => g.key === "abstracts");
        expect(old({})).to.deep.equal({ key: "abstracts", sources: ["epmc"], act: "talks", n: 1, epmc: 1 });
        expect(wvPsEpmc([w("oda", { epmc: "MED/8", epmcOld: true }), w("oda", { epmc: "MED/9" })])).to.deep.equal(["MED/8"]);
        expect([old({ epmcNo: true }), old({ itemAbs: true }), old({ epmcOld: false }), old({}, { off: ["epmc"] })]).to.deep.equal([undefined, undefined, undefined, undefined]);
        const vain = wvPsStats(input(full(), { works: [w("o", { epmc: "MED/3", epmcNo: true })], epmcAsked: "2026-12-22" })).gaps.find((g) => g.key === "abstracts");
        expect(vain).to.deep.equal({ key: "abstracts", sources: [], act: "none", n: 1, no: 1, date: "", noEpmc: 1, epmcDate: "2026-12-22" });
        expect(wvPsPlan([vain!])).to.deep.equal([]);
    });

    it("Europe PMC's list never read for somebody it can be asked about: a look-up may help their abstracts", () => {
        const gap = (more: Partial<WvPsInput>) => wvPsStats(input(full(), { works: [work("o")], ...more })).gaps.find((g) => g.key === "abstracts")!;
        expect(gap({}).relook).to.equal(undefined);
        expect(gap({ epmcUnread: true }).relook).to.equal(true);
    });

    it("the abstracts Europe PMC has none of are not asked for again before six months", () => {
        expect(wvPsEpmcNone({ epmcabs: { date: "2026-12-01", none: ["MED/1"] } }, "2026-12-22")).to.deep.equal(["MED/1"]);
        expect(wvPsEpmcNone({ epmcabs: { date: "2026-05-01", none: ["MED/1"] } }, "2026-12-22")).to.deep.equal([]);
        expect(wvPsEpmcNone(null, "2026-12-22")).to.deep.equal([]);
    });

    it("Semantic Scholar asked in vain for figures: no gap for six months, then again", () => {
        const keys = (date: string) => wvPsStats(input(full(), { works: [work("oda")], asked: { s2: { date, found: false } } })).gaps.map((g) => g.key);
        expect(keys("2026-12-20")).to.not.include("s2Figures");
        expect(keys("2026-06-01")).to.include("s2Figures");
    });

    it("one click asks what the gaps need, in order, and nothing that cannot be asked", () => {
        const plan = (more: Partial<WvPsInput>, r = full()) => wvPsPlan(wvPsStats(input(r, more)).gaps);
        expect(plan({ works: [work("od")] })).to.deep.equal(["lookup", "s2", "s2abs"]);
        const r = full();
        r.lines.push({ fact: "scholar", value: "abcDEF123AAJ", source: "me", status: "chosen" });
        expect(plan({ works: [work("oda")] }, r)).to.deep.equal(["lookup", "s2", "scholarRead"]);
        // Everything of the lookup's there: only what is missing is asked.
        fetched(r, "2026-12-20", [["idref", "12345678X", "idref"], ["wikidata", "Q42", "wikidata"], ["phd.institution", "Univ. A", "orcid"]]);
        const figures = [{ source: "s2", n: 3, date: "2026-12-20" }, { source: "scholar", n: 3, date: "2026-12-20" }];
        expect(plan({ works: [work("oda")], figures }, r)).to.deep.equal([]);
        expect(plan({ works: [work("oda"), work("o")], worksCount: 900, figures }, r), "the older works: read, without a whole lookup; works without a DOI: nothing to ask").to.deep.equal(["rest"]);
        expect(wvPsPlan(wvPsStats(input(r, { works: [work("oda")], worksCount: 900, figures })).gaps, ["openalex"]), "OpenAlex off").to.not.include("rest");
        expect(plan({ works: [work("od")], figures }, r)).to.deep.equal(["s2abs"]);
    });

    it("what each source answered: the lookup's own table, else what an older cache shows", () => {
        const r = full();
        expect(wvPsAsked(r, null)).to.deep.equal({});
        // Before srcauto140: the answers kept, and theses.fr with IdRef asked because the record has an ORCID iD.
        const old = { date: "2026-12-20", raw: { orcid: {}, hal: {}, wikidata: {} }, s2: { date: "2026-12-21" } };
        expect(wvPsAsked(r, old)).to.deep.equal({ openalex: { date: "2026-12-20", found: true }, orcid: { date: "2026-12-20", found: true }, hal: { date: "2026-12-20", found: false }, wikidata: { date: "2026-12-20", found: true },
            thesesfr: { date: "2026-12-20", found: false }, idref: { date: "2026-12-20", found: false }, s2: { date: "2026-12-21", found: true } });
        expect(wvPsAsked(blank(), { date: "2026-12-20" }), "no identifier: only OpenAlex").to.deep.equal({ openalex: { date: "2026-12-20", found: true } });
        expect(wvPsAsked(r, { ...old, asked: { wikidata: { date: "2026-12-22", found: false }, s2: { date: "2026-01-01", found: false } } }), "the newer word stands")
            .to.deep.include({ wikidata: { date: "2026-12-22", found: false }, s2: { date: "2026-12-21", found: true } });
    });

    it("the abstracts Semantic Scholar has none of are not asked for again before six months", () => {
        const c = (date: string) => ({ s2abs: { date, none: ["10.5555/A"] } });
        expect(wvPsS2None(c("2026-12-01"), "2026-12-22")).to.deep.equal(["10.5555/a"]);
        expect(wvPsS2None(c("2026-05-01"), "2026-12-22")).to.deep.equal([]);
        expect(wvPsS2None(null, "2026-12-22")).to.deep.equal([]);
    });

    // G42 (2026-12-27): one day for all the works asked in vain, today's at every asking.
    it("somebody looked up every few months: each work asked in vain is asked for again six months after its own asking", () => {
        const got = new Set<string>();
        let kept: ReturnType<typeof wvPsNoneKeep> = wvPsNoneKeep(null, ["MED/1", "MED/2"], got, "2026-01-10");
        expect(kept, "one asking: no day of its own to keep").to.deep.equal({ date: "2026-01-10", none: ["MED/1", "MED/2"] });
        // A new paper in April: only that one is asked for.
        kept = wvPsNoneKeep(kept, ["MED/3"], got, "2026-04-10");
        expect(wvPsEpmcNone({ epmcabs: kept }, "2026-04-10")).to.deep.equal(["MED/1", "MED/2", "MED/3"]);
        // 2026-07-09 is 180 days after 2026-01-10: the last day; then the first two are asked for, the third is not.
        expect(wvPsDays("2026-01-10", "2026-07-09")).to.equal(WV_PS_OLD_DAYS);
        expect(wvPsEpmcNone({ epmcabs: kept }, "2026-07-09")).to.deep.equal(["MED/1", "MED/2", "MED/3"]);
        for (const none of [wvPsEpmcNone({ epmcabs: kept }, "2026-07-10"), wvPsTalksNone({ aps: kept }, "2026-07-10"), wvPsS2None({ s2abs: kept }, "2026-07-10").map((d) => d.toUpperCase())]) expect(none).to.deep.equal(["MED/3"]);
        // One of them given at last, the other still not.
        kept = wvPsNoneKeep(kept, ["MED/2"], new Set(["MED/1"]), "2026-07-10");
        expect(kept).to.deep.equal({ date: "2026-07-10", none: ["MED/3", "MED/2"], days: { "MED/3": "2026-04-10" } });
    });

    it("a list kept by an earlier version, one day for all: that day is each work's", () => {
        const was = { date: "2026-03-01", none: ["MED/1"] }, kept = wvPsNoneKeep(was, ["MED/2"], new Set<string>(), "2026-05-01");
        expect(wvPsEpmcNone({ epmcabs: kept }, "2026-08-28")).to.deep.equal(["MED/1", "MED/2"]);
        expect(wvPsEpmcNone({ epmcabs: kept }, "2026-08-29")).to.deep.equal(["MED/2"]);
        expect(wvPsNoneKeep({ date: "?", none: "x", days: 3 }, [], new Set<string>(), "2026-05-01")).to.deep.equal({ date: "2026-05-01", none: [] });
    });
    it("each gap by its own source; the days and kinds of what was read", () => {
        const fig = (source: string) => [{ source, n: 3, date: "2026-12-20" }], gaps = (r: WvPpRecord, more: Partial<WvPsInput>) => wvPsStats(input(r, more)).gaps;
        const s = full(); s.lines.push({ fact: "scholar", value: "abcDEF123AAJ", source: "me", status: "chosen" });
        expect(gaps(s, { works: [work("oda")], figures: fig("openalex") }).map((g) => g.key)).to.include.members(["scholarFigures", "s2Figures"]);
        expect(gaps(full(), { works: Array.from({ length: 5000 }, () => work("oad")), worksCount: 6000, worksLack: 1 }).map((g) => g.key).filter((k) => k.startsWith("works"))).to.deep.equal(["worksMore"]);
        const o = blank(); fetched(o, "2026-12-20", [["orcid", "0000-0002-1825-0097", "orcid"]]);
        expect(gaps(o, {}).find((g) => g.key === "openalex")!.act).to.equal("add");
        const sc = [{ key: "scholar" as const, sources: ["scholar"], act: "scholar" as const }];
        expect([wvPsPlan(sc), wvPsPlan(sc, ["orcid", "wikidata"])]).to.deep.equal([["lookup"], []]);
        expect(["birth.year", "grant", "web", "topics", "kumquat"].map(wvPsKindOf)).to.deep.equal(["birth", "grants", "web", "topics", "other"]);
        const f = full(); fetched(f, "2026-12-20", [["phd.institution", "Univ. A", "thesesfr"]]);
        const asked = wvPsAsked(f, { date: "2026-12-20", scholar: { date: "2026-12-19" } });
        expect([asked.thesesfr.found, asked.scholar]).to.deep.equal([true, { date: "2026-12-19", found: true }]);
        expect(wvPsDays("", "2026-12-22")).to.equal(0);
        const at = (w: Partial<WvPsWork>, more: Partial<WvPsInput>) => wvPsStats(input(full(), { works: [{ ...work("oda"), epmc: "MED/1", ...w }], epmcRead: "2026-12-01", ...more })).sources.find((x) => x.key === "epmc")!.date;
        expect([at({}, {}), at({ epmcAbs: true }, { epmcAsked: "2026-12-21" })]).to.deep.equal(["2026-12-01", "2026-12-21"]);
    });
});
