// Node-tier unit tests for src/lib/people-list.ts (the Researchers tab's list:
// duplicates, merging, linked researchers, date checks, the funnel's filters
// and the library index) -- plain Node via `npm run test:unit`, no Zotero.
// The in-Zotero people-list.spec.js / people-dupes.spec.js keep the drawn tab.
import { expect } from "chai";
import {
    wvPpDuplicates, wvPpMergeInto, wvPpFindLinked, wvPpDateChecks, wvPpDecade, wvPpInitials, wvPpFilterKeeps, wvPpFiltersCount,
    wvPpFilterClick, wvPpFiltersParse, wvPpLibIndexBuild, wvPpLibCreatorsOf, wvPpLibStatOf, wvPpLibFormsOf,
    WV_PP_TABLE_COLS, wvPpTableSort, wvPpAdvisorName, wvPpAdvisorText, wvPpAdvisorSortKey, wvPpColsOrder, wvPpCapped, wvPpLinkTip,
    wvPpEm, wvPpFontScale, wvPpRowHeight, wvPpFilterValueState, wvPpListFilter, wvPpListSort, wvPpMenuValues, wvPpPaneNarrow, wvPpToggleHolds,
} from "../../src/lib/people-list";
import type { WvPpInfo, WvPpFilters, WvPpLibStat } from "../../src/lib/people-list";
import { wvPpInfos } from "../../src/lib/people-list";
import { wvPpNewRecord, wvPpNormalizeRecord, wvPpMerge, wvPpAct, wvPpShown } from "../../src/lib/people-record";
import { wvPpAnother, wvPpFindNamed, wvPpLinkIs, wvPpTellApart } from "../../src/lib/people-which";
import type { WvPpRecord, WvPpLine, WvPpRef } from "../../src/lib/people-record";

const NOW = new Date("2026-11-29T10:00:00Z");
let n = 0;
/** A record with its fetched lines (fact, value, source[, ref, years]). */
function rec(last: string, first: string, lines: Array<[string, string, WvPpLine["source"], WvPpRef?, string?]> = []): WvPpRecord {
    const r = wvPpNewRecord("p" + (++n), last, first, NOW);
    wvPpMerge(r, lines.map(([fact, value, source, ref, years]) => ({ fact, value, source, status: "suggested", ...(ref ? { ref } : {}), ...(years ? { years } : {}) })), "2026-11-01");
    return r;
}
const pairs = (ds: ReturnType<typeof wvPpDuplicates>) => ds.map((d) => [d.a.last + "," + d.a.first, d.b.last + "," + d.b.first, d.reasons, d.strength]);

describe("lib/people-list -- wvPpDuplicates()", () => {
    it("an id in common is enough; an exact name is enough; initials need the same institution", () => {
        const a = rec("Saubrel", "Aldwin", [["orcid", "0000-0002-1111-1111", "orcid"]]);
        const b = rec("Saubrel", "A.", [["orcid", "0000-0002-1111-1111", "openalex"]]);
        const c = rec("Lostrel", "Dorvin");
        const d = rec("Lostrel", "Dorvin");
        const e = rec("Josserel", "Cristan", [["institution", "MarFlo", "orcid"]]);
        const f = rec("Josserel", "C.", [["institution", "MarFlo", "scholar"]]);
        // Initials alone, no institution in common: not reported.
        const g = rec("Josserel", "C. D.");
        expect(pairs(wvPpDuplicates([a, b, c, d, e, f, g]))).to.deep.equal([
            ["Saubrel,Aldwin", "Saubrel,A.", ["id-orcid", "initials"], 3],
            ["Josserel,Cristan", "Josserel,C.", ["initials", "institution"], 2],
            ["Lostrel,Dorvin", "Lostrel,Dorvin", ["name"], 2],
        ]);
    });
    it("the same institution written two ways, or by its ROR id", () => {
        const a = rec("Josserel", "Cristan", [["institution", "The Dune College", "orcid"]]), b = rec("Josserel", "C.", [["institution", "Dune College", "scholar"]]);
        expect(pairs(wvPpDuplicates([a, b]))).to.deep.equal([["Josserel,Cristan", "Josserel,C.", ["initials", "institution"], 2]]);
        const c = rec("Lostrel", "Dorvin", [["institution", "Silt Institute", "orcid", { ror: "01abcde11" }]]), d = rec("Lostrel", "D.", [["institution", "Institut du Silt", "wikidata", { ror: "01abcde11" }]]);
        expect(pairs(wvPpDuplicates([c, d]))).to.deep.equal([["Lostrel,Dorvin", "Lostrel,D.", ["initials", "institution"], 2]]);
        expect(wvPpDuplicates([a, d, rec("Josserel", "C.", [["institution", "Gravel Lab", "scholar"]])])).to.deep.equal([]);
    });
    it("never two records whose ORCIDs differ, nor a pair the user said is not the same", () => {
        const a = rec("Smith", "John", [["orcid", "0000-0002-1111-1111", "orcid"]]);
        const b = rec("Smith", "John", [["orcid", "0000-0002-2222-2222", "orcid"]]);
        expect(wvPpDuplicates([a, b])).to.deep.equal([]);
        const c = rec("Doe", "Jane"), d = rec("Doe", "Jane");
        c.notSame = [d.id];
        expect(wvPpDuplicates([c, d])).to.deep.equal([]);
        // Two OpenAlex profiles that differ are no clash (OpenAlex splits people).
        const e = rec("Roe", "Ann", [["openalex", "A111", "openalex"]]), f = rec("Roe", "Ann", [["openalex", "A222", "openalex"]]);
        expect(pairs(wvPpDuplicates([e, f]))).to.deep.equal([["Roe,Ann", "Roe,Ann", ["name"], 2]]);
    });
    it("one's name among the other's other forms", () => {
        const a = rec("Thoranel", "Mette-Jane", [["name.other", "Jane Thoranel", "orcid"]]);
        const b = rec("Thoranel", "Jane");
        expect(pairs(wvPpDuplicates([a, b]))).to.deep.equal([["Thoranel,Mette-Jane", "Thoranel,Jane", ["form"], 2]]);
    });
    it("two names at one institution are two people; the other form counts whichever record comes first", () => {
        expect(pairs(wvPpDuplicates([rec("Quill", "Ada", [["institution", "Dune College", "orcid"]]), rec("Marlow", "Bruno", [["institution", "Dune College", "orcid"]])]))).to.deep.equal([]);
        const a = rec("Thistle", "Jane"), b = rec("Thistle", "Ada-Jane", [["name.other", "Jane Thistle", "orcid"]]);
        expect(pairs(wvPpDuplicates([a, b]))).to.deep.equal([["Thistle,Jane", "Thistle,Ada-Jane", ["form"], 2]]);
    });
});

describe("lib/people-list -- wvPpMergeInto()", () => {
    // safe140 (review140 area 2, minor, 2026-12-22): the same line on both records kept the kept record's state only.
    it("a Keep or a Reject given on the record that goes stays; the kept record's own word first", () => {
        const both: Parameters<typeof rec>[2] = [["topics", "Foams", "openalex"], ["topics", "Bubbles", "openalex"], ["topics", "Jets", "openalex"], ["phd.institution", "Lyon", "wikidata"], ["phd.institution", "Paris", "orcid"]];
        const keep = rec("Smith", "John", both), drop = rec("Smith", "J.", both);
        const set = (r: typeof keep, v: string, s: "chosen" | "rejected") => { r.lines.find((l) => l.value === v)!.status = s; };
        const of = (r: typeof keep, v: string) => r.lines.filter((l) => l.value === v).map((l) => l.status);
        set(drop, "Foams", "rejected"); set(drop, "Bubbles", "chosen");
        set(keep, "Jets", "chosen"); set(drop, "Jets", "rejected");
        set(keep, "Paris", "chosen"); set(drop, "Lyon", "chosen");
        wvPpMergeInto(keep, drop);
        expect([of(keep, "Foams"), of(keep, "Bubbles"), of(keep, "Jets"), of(keep, "Paris")]).to.deep.equal([["rejected"], ["chosen"], ["chosen"], ["chosen"]]);
        expect(of(keep, "Lyon"), "one PhD institution is chosen, the kept record's").to.deep.equal(["alternative"]);
    });
    // joinrev141 (2026-12-23): merged by title alone, the second "Discovery Grant" was lost and its Reject went to the first.
    it("two grants of one title are two by their numbers, each with its own Keep or Reject; the same number is one", () => {
        const T = "Discovery Grant";
        const of = (...gs: Array<[string, WvPpLine["source"], WvPpLine["status"], string?]>) => { const r = rec("Fewcombe", "Rae"); for (const [no, source, status, value] of gs) r.lines.push({ fact: "grant", value: value || T, source, status, grant: { by: "Silt Fund", ...(no ? { no } : {}) } }); return r; };
        const say = (r: WvPpRecord) => r.lines.filter((l) => l.fact === "grant").map((l) => [l.value, (l.grant && l.grant.no) || "", l.source, l.status]);
        const drop = of(["K-2", "openalex", "rejected"]);
        expect(say(wvPpMergeInto(of(["K-1", "openalex", "suggested"]), drop))).to.deep.equal([[T, "K-1", "openalex", "suggested"], [T + " (K-2)", "K-2", "openalex", "rejected"]]);
        expect(say(drop), "the record that goes is not changed").to.deep.equal([[T, "K-2", "openalex", "rejected"]]);
        expect(say(wvPpMergeInto(of(["K-1", "openalex", "suggested"]), of(["K-2", "orcid", "confirmed"]))), "from two sources").to.deep.equal([[T, "K-1", "openalex", "suggested"], [T + " (K-2)", "K-2", "orcid", "confirmed"]]);
        expect(say(wvPpMergeInto(of(["K-1", "openalex", "suggested"]), of(["k 1", "openalex", "chosen"])))).to.deep.equal([[T, "K-1", "openalex", "chosen"]]);
        // Told apart on one record, in the other order on the other.
        expect(say(wvPpMergeInto(of(["K-2", "openalex", "suggested"]), of(["K-1", "openalex", "suggested"], ["K-2", "openalex", "rejected", T + " (K-2)"])))).to.deep.equal([[T, "K-2", "openalex", "rejected"], [T + " (K-1)", "K-1", "openalex", "suggested"]]);
        // One grant said by two sources, one of them without its number: both lines stay together.
        expect(say(wvPpMergeInto(of(["K-1", "openalex", "suggested"]), of(["", "orcid", "confirmed"], ["K-2", "openalex", "suggested"])))).to.deep.equal([[T, "K-1", "openalex", "suggested"], [T + " (K-2)", "", "orcid", "confirmed"], [T + " (K-2)", "K-2", "openalex", "suggested"]]);
        expect(say(wvPpMergeInto(of(["", "me", "chosen"]), of(["", "me", "chosen"]))), "no number: by the title").to.deep.equal([[T, "", "me", "chosen"]]);
    });
    it("keep takes drop's lines it lacks, drop's name as a form, the notes, the flags, the earlier creation", () => {
        const keep = rec("Saubrel", "Aldwin", [["orcid", "0000-0002-1111-1111", "orcid"]]);
        const drop = rec("Saubrel", "A.", [["orcid", "0000-0002-1111-1111", "orcid"], ["institution", "UCSB", "scholar"]]);
        keep.notes = "k"; drop.notes = "d"; drop.followed = true; keep.check = false;
        drop.created = "2020-01-01T00:00:00.000Z"; drop.tags = ["x"]; keep.tags = ["x", "y"]; drop.notSame = [keep.id, "p999"];
        const out = wvPpMergeInto(keep, drop);
        expect(out).to.equal(keep);
        expect(keep.lines.map((l) => [l.fact, l.value, l.source, l.status])).to.deep.equal([
            ["orcid", "0000-0002-1111-1111", "orcid", "confirmed"],
            ["institution", "UCSB", "scholar", "suggested"],
            ["name.other", "A. Saubrel", "me", "chosen"],
        ]);
        expect([keep.notes, keep.followed, keep.check, keep.created, keep.tags, keep.notSame]).to.deep.equal(["k\n\nd", true, true, "2020-01-01T00:00:00.000Z", ["x", "y"], ["p999"]]);
    });
    it("drop's name is kept as the user's own where only OpenAlex had it, which is not shown", () => {
        const keep = rec("Quill", "Ada", [["name.other", "Ada Thistlewood", "openalex"]]);
        wvPpMergeInto(keep, rec("Thistlewood", "Ada"));
        expect(keep.lines.map((l) => [l.value, l.source, l.status])).to.deep.include(["Ada Thistlewood", "me", "chosen"]);
        const said = rec("Quill", "Ada", [["name.other", "Ada Thistlewood", "orcid"]]);
        wvPpMergeInto(said, rec("Thistlewood", "Ada"));
        expect(said.lines, "one a sure source gives is there already").to.have.length(1);
    });
    it("a line sure on the record that goes and unsure on the other is sure; not the other way round", () => {
        const of = (sure: boolean) => { const r = rec("Quill", "Ada"); r.lines.push({ fact: "link.advisor", value: "Dorvin Lostrel", source: "thesesfr", status: sure ? "confirmed" : "suggested", ...(sure ? {} : { unsure: true as const }) }); return r; };
        const say = (r: WvPpRecord) => r.lines.map((l) => [l.status, !!l.unsure]);
        expect([say(wvPpMergeInto(of(false), of(true))), say(wvPpMergeInto(of(true), of(false))), say(wvPpMergeInto(of(false), of(false)))]).to.deep.equal([[["confirmed", false]], [["confirmed", false]], [["suggested", true]]]);
    });
    it("a dropped record with the same name adds no form; a copy, not drop's own line objects", () => {
        const keep = rec("Lostrel", "Dorvin"), drop = rec("Lostrel", "Dorvin", [["web", "https://pof.tnw.utwente.nl", "orcid"]]);
        wvPpMergeInto(keep, drop);
        expect(keep.lines.map((l) => l.fact)).to.deep.equal(["web"]);
        expect(keep.lines[0]).to.not.equal(drop.lines[0]);
    });
});

describe("lib/people-list -- linked researchers and date checks", () => {
    it("wvPpFindLinked: an id first, else the exact name or a form with no contradicting id, of one alone", () => {
        const a = rec("Lostrel", "Dorvin", [["orcid", "0000-0001-1111-1111", "orcid"]]);
        const b = rec("Lostrel", "Dorvin");
        const c = rec("Quénoé", "Davin", [["name.other", "D. Quenoe", "openalex"]]);
        expect(wvPpFindLinked([a, b], "anyone", { orcid: "0000-0001-1111-1111" })).to.equal(a);
        expect(wvPpFindLinked([a, b], "Dorvin Lostrel", { orcid: "0000-0001-9999-9999" })).to.equal(b);
        // Two of that name and nothing that tells which: nobody, never the first of the list (peoplefix357, review P4).
        for (const all of [[a, b], [b, a]]) expect(wvPpFindLinked(all, "Dorvin Lostrel")).to.equal(null);
        const d = rec("Lostrel", "D.", [["name.other", "Dorvin Lostrel", "openalex"]]);
        const e = rec("Lostrell", "D.", [["name.other", "Dorvin Lostrel", "openalex"]]);
        expect(wvPpFindLinked([d, b], "Dorvin Lostrel"), "their own name before another's form").to.equal(b);
        expect(wvPpFindLinked([d, e], "Dorvin Lostrel"), "another form of two").to.equal(null);
        expect(wvPpFindLinked([a, d], "Dorvin Lostrel", { orcid: "0000-0001-9999-9999" }), "an id tells").to.equal(d);
        expect(wvPpFindNamed([a, b, c, d], "Dorvin Lostrel")).to.deep.equal([a, b]);
        expect(wvPpFindNamed([a, b, c, d], "Dorvin Lostrel", { orcid: "0000-0001-1111-1111" })).to.deep.equal([a]);
        expect(wvPpFindLinked([c], "D. Quenoe")).to.equal(c);
        expect(wvPpFindLinked([a, b, c], "Nobody Here")).to.equal(null);
    });
    it("wvPpTellApart: what tells the researchers of one name from each other, and nothing when nothing does", () => {
        const at = (...l: Array<[string, string, string]>) => rec("Lostrel", "Dorvin", l as never);
        const tell = (...rs: ReturnType<typeof at>[]) => wvPpTellApart(rs);
        expect(tell(at(["institution", "Fjord University", "orcid"], ["orcid", "0000-0001-1111-1111", "orcid"]), at(["institution", "Silt Institute", "orcid"]))).to.deep.equal(["Fjord University", "Silt Institute"]);
        expect(tell(at(["institution", "Fjord University", "orcid"], ["orcid", "0000-0001-1111-1111", "orcid"]), at(["institution", "Fjord University", "scholar"], ["openalex", "A5000000001", "openalex"])))
            .to.deep.equal(["Fjord University · 0000-0001-1111-1111", "Fjord University · A5000000001"]);
        expect(tell(at(["orcid", "0000-0001-1111-1111", "orcid"]), at(["phd.institution", "Peat University", "me"]), at())).to.deep.equal(["0000-0001-1111-1111", "Peat University", ""]);
    });
    it("wvPpAnother: the one of that name with nothing written of them, whom Add Another Researcher made; nobody with a fact, a note, a tag, or followed", () => {
        const full = rec("Lostrel", "Dorvin", [["institution", "Fjord University", "me"]]), empty = rec("Lostrel", "Dorvin");
        expect(wvPpAnother([full, empty])).to.equal(empty);
        expect(wvPpAnother([full])).to.equal(null);
        expect(wvPpAnother([full, empty], {})).to.equal(empty);
        expect(wvPpAnother([full, empty], { wikidata: "Q1" }), "a link with an id: a record that has it").to.equal(null);
        expect(wvPpAnother([])).to.equal(null);
        expect(wvPpAnother([wvPpNormalizeRecord(JSON.parse(JSON.stringify(Object.assign(empty, { id: "p7", check: false }))))!]), "after a restart, looked at").to.have.property("id", "p7");
        for (const more of [{ followed: true }, { notes: "met in Fjord" }, { tags: ["silt"] }, { from: { lib: 1, key: "AAAA1111", title: "Invented" } }, { aft: "12" }, { self: true }, { nameBy: "me" }, { notSame: ["p3"] }, { variants: ["D. Lostrel"] }]) expect(wvPpAnother([Object.assign(rec("Lostrel", "Dorvin"), more) as never]), JSON.stringify(more)).to.equal(null);
    });
    it("wvPpLinkIs: the user's answer puts that researcher's ids on the link, which is then theirs; without an id nothing is written", () => {
        const one = rec("Lostrel", "Dorvin", [["orcid", "0000-0001-1111-1111", "orcid"]]), two = rec("Lostrel", "Dorvin"), s = rec("Quenoe", "Davin", [["link.advisor", "Dorvin Lostrel", "wikidata", undefined, "2001-2005"], ["link.coadvisor", "Dorvin Lostrel", "wikidata"]]);
        const link = (f: string) => { const x = wvPpShown(s, f)[0]; return [wvPpFindLinked([one, two], x.value, x.ref), x.years]; }, was = JSON.stringify(s);
        expect(wvPpLinkIs(s, "link.advisor", "Dorvin Lostrel", undefined, two, "2026-12-27")).to.equal(false);
        expect(JSON.stringify(s)).to.equal(was);
        expect(wvPpLinkIs(s, "link.advisor", "Dorvin Lostrel", undefined, one, "2026-12-27")).to.equal(true);
        expect(link("link.advisor")).to.deep.equal([one, "2001-2005"]);
        expect(link("link.coadvisor"), "the other link was not asked about").to.deep.equal([null, undefined]);
        expect(wvPpShown(s, "link.advisor").length).to.equal(1);
    });
    it("wvPpLinkIs: an answer for one never rewrites the user's own line for another of that name", () => {
        const line = (value: string, source: WvPpLine["source"], ref: WvPpRef): WvPpLine => ({ fact: "link.student", value, source, status: source === "me" ? "chosen" : "confirmed", date: "2026-12-01", ref });
        const NAME = "Orvin Farrow", A = { openalex: "A5000000001" }, I1 = { idref: "111111111" }, I2 = { idref: "222222222" };
        const a = rec("Farrow", "Orvin", [["openalex", A.openalex, "openalex"]]);
        for (const [how, b, ids] of [["ids of one kind", rec("Farrow", "Orvin", [["openalex", "A5000000002", "openalex"]]), { openalex: "A5000000002" }], ["ids of two kinds", rec("Farrow", "Orvin", [["orcid", "0000-0001-1111-1111", "orcid"]]), { orcid: "0000-0001-1111-1111" }]] as const) {
            const s = rec("Quenoe", "Davin");
            s.lines.push(line(NAME, "me", A), line(NAME, "thesesfr", I1), line(NAME, "thesesfr", I2));
            expect(wvPpLinkIs(s, "link.student", NAME, I2, b, "2026-12-28"), how).to.equal(true);
            const mine = s.lines.filter((l) => l.source === "me").map((l) => l.ref);
            expect(mine, how).to.have.length(2);
            expect(mine, how).to.deep.include(A);
            expect(mine, how).to.deep.include({ ...ids, ...I2 });
            expect(wvPpShown(s, "link.student").map((x) => wvPpFindLinked([a, b], x.value, x.ref)), how).to.have.members([a, b]);
            // Said again: nothing more.
            wvPpLinkIs(s, "link.student", NAME, I2, b, "2026-12-29");
            expect(s.lines.filter((l) => l.source === "me"), how).to.have.length(2);
        }
        // The years are those of a line with their ids, never of another's.
        const y = rec("Quenoe", "Davin"), O = { orcid: "0000-0001-1111-1111" };
        y.lines.push({ ...line(NAME, "thesesfr", I1), years: "1992-1997" }, { ...line(NAME, "wikidata", O), years: "2001-2005" });
        expect(wvPpLinkIs(y, "link.student", NAME, O, rec("Farrow", "Orvin", [["orcid", O.orcid, "orcid"]]), "2026-12-28")).to.equal(true);
        expect(y.lines.find((l) => l.source === "me")!.years).to.equal("2001-2005");
        // Nothing would tell the two lines apart on the page: nothing is written.
        const b = rec("Farrow", "Orvin", [["orcid", "0000-0001-1111-1111", "orcid"]]), s = rec("Quenoe", "Davin");
        s.lines.push(line(NAME, "me", A), { ...line(NAME, "wikidata", {}), ref: undefined });
        const was = JSON.stringify(s);
        expect(wvPpLinkIs(s, "link.student", NAME, undefined, b, "2026-12-28")).to.equal(false);
        expect(JSON.stringify(s)).to.equal(was);
    });
    it("two researchers of the advisor's name: the student counts for neither, and no date is checked against a guess", () => {
        const one = rec("Lostrel", "Dorvin", [["phd.year", "2015", "me"]]), two = rec("Lostrel", "Dorvin", [["phd.year", "1980", "me"]]), s = rec("Quenoe", "Davin", [["phd.year", "2010", "me"], ["link.advisor", "Dorvin Lostrel", "me"]]);
        one.id = "one"; two.id = "two"; s.id = "s";
        expect(wvPpDateChecks([one, two, s])).to.deep.equal([]);
        const infos = wvPpInfos([one, two, s]);
        expect([infos.get("one")!.student, infos.get("two")!.student]).to.deep.equal([false, false]);
        expect(wvPpInfos([one, s]).get("one")!.student).to.equal(true);
    });
    it("wvPpDateChecks: an advisor's PhD not before the student's; a link's years that do not hold the PhD year (b + 1 allowed)", () => {
        const adv = rec("Old", "Ann", [["phd.year", "2010", "thesesfr"]]);
        const stu = rec("Young", "Bob", [["phd.year", "2008", "thesesfr"], ["link.advisor", "Ann Old", "thesesfr", undefined, "2001-2004"]]);
        const ok = rec("Fine", "Cy", [["phd.year", "2015", "thesesfr"], ["link.advisor", "Ann Old", "thesesfr", undefined, "2011-2014"]]);
        const issues = wvPpDateChecks([adv, stu, ok]).map((i) => [i.kind, i.rec.last, i.year, i.otherYear, i.years]);
        expect(issues).to.deep.equal([["advisor", "Young", 2008, 2010, ""], ["years", "Young", 2008, 2010, "2001-2004"]]);
    });
    it("wvPpDateChecks: a pair named on both records is one issue; two advisors or two students are two; a student link's years are not the advisor's", () => {
        const old = rec("Old", "Ann", [["phd.year", "2010", "thesesfr"], ["link.student", "Bob Young", "wikidata"]]);
        const elder = rec("Elder", "Eve", [["phd.year", "2012", "thesesfr"]]);
        const young = rec("Young", "Bob", [["phd.year", "2008", "thesesfr"], ["link.advisor", "Ann Old", "thesesfr"], ["link.coadvisor", "Eve Elder", "thesesfr"]]);
        const fresh = rec("Fresh", "Cy", [["phd.year", "2009", "thesesfr"], ["link.advisor", "Ann Old", "thesesfr"]]);
        const sound = rec("Sound", "Sol", [["phd.year", "1990", "thesesfr"], ["link.student", "Cy Fresh", "wikidata", undefined, "2005-2009"]]);
        expect(wvPpDateChecks([old, elder, young, fresh, sound]).map((i) => [i.kind, i.rec.last, i.fact, i.year, i.otherYear])).to.deep.equal([
            ["advisor", "Old", "link.student", 2010, 2008], ["advisor", "Young", "link.coadvisor", 2008, 2012], ["advisor", "Fresh", "link.advisor", 2009, 2010]]);
        const early = rec("Early", "Di", [["phd.year", "2000", "thesesfr"], ["link.advisor", "Nobody Here", "thesesfr", undefined, "2001-2004"]]);
        expect(wvPpDateChecks([early]).map((i) => [i.kind, i.year, i.otherYear, i.years])).to.deep.equal([["years", 2000, null, "2001-2004"]]);
    });
});

describe("lib/people-list -- the funnel", () => {
    const info = (o: Partial<WvPpInfo> = {}): WvPpInfo => ({ orcid: true, anyId: true, advisor: false, student: false, web: false, conflict: false,
        position: "Professor", institution: "MarFlo", country: "FR", phdCountry: "", phdYear: 2008, birthYear: null, ...o });
    const keeps: Array<[string, WvPpFilters, boolean]> = [
        ["no filter", {}, true],
        ["has ORCID excluded by noOrcid", { noOrcid: true }, false],
        ["noOrcid excluded (Alt)", { not: { noOrcid: true } }, true],
        ["a position, case aside", { position: ["professor"] }, true],
        ["another position", { position: ["Postdoc"] }, false],
        ["one of two positions", { position: ["Postdoc", "PROFESSOR"] }, true],
        ["people3's one string", { country: "fr" as unknown as string[] }, true],
        ["the PhD decade", { phd: ["2000"] }, true],
        ["Unknown PhD country", { phdCountry: [""] }, true],
        ["Unknown birth excluded", { not: { birth: [""] } }, false],
        ["an excluded institution", { not: { institution: ["marflo"] } }, false],
    ];
    for (const [name, f, want] of keeps) it(name + " -> " + want, () => expect(wvPpFilterKeeps(info(), f, null)).to.equal(want));
    it("In your libraries passes neither way before the library is counted", () => {
        expect(wvPpFilterKeeps(info(), { inLib: true }, null)).to.equal(false);
        expect(wvPpFilterKeeps(info(), { not: { inLib: true } }, null)).to.equal(false);
        expect(wvPpFilterKeeps(info(), { inLib: true }, { n: 2, thesis: 0, mine: 0, groups: 2 })).to.equal(true);
        expect(wvPpFilterKeeps(info(), { not: { inLib: true } }, { n: 0, thesis: 0, mine: 0, groups: 0 })).to.equal(true);
    });

    it("a click includes, a second clears; Alt+click excludes, a second clears; a copy each time", () => {
        const f0: WvPpFilters = {};
        const f1 = wvPpFilterClick(f0, "noOrcid", null, false);
        expect(f1).to.deep.equal({ noOrcid: true });
        expect(f0).to.deep.equal({});
        expect(wvPpFilterClick(f1, "noOrcid", null, false)).to.deep.equal({});
        const f2 = wvPpFilterClick(f1, "noOrcid", null, true);
        expect(f2).to.deep.equal({ not: { noOrcid: true } });
        expect(wvPpFilterClick(f2, "noOrcid", null, true)).to.deep.equal({});
        const v1 = wvPpFilterClick({}, "position", "Professor", false);
        expect(v1).to.deep.equal({ position: ["Professor"] });
        expect(wvPpFilterClick(v1, "position", "professor", false)).to.deep.equal({});
        expect(wvPpFilterClick(v1, "position", "Professor", true)).to.deep.equal({ not: { position: ["Professor"] } });
        expect(wvPpFilterClick({}, "bogus", "x", false)).to.deep.equal({});
    });
    it("stored filters parsed: valid parts only, each value once, included wins over excluded", () => {
        expect(wvPpFiltersParse('{"noOrcid":true,"web":"yes","position":["Prof","prof",3],"country":"FR","not":{"noOrcid":true,"country":["FR","DE"]}}'))
            .to.deep.equal({ noOrcid: true, position: ["Prof"], country: ["FR"], not: { country: ["DE"] } });
        expect(wvPpFiltersParse("not json")).to.deep.equal({});
        expect(wvPpFiltersParse(null)).to.deep.equal({});
        expect(wvPpFiltersCount({ noOrcid: true, position: ["a", "b"], not: { web: true } })).to.equal(1 + 2 + 1);
    });
    it("decades and initials", () => {
        expect([wvPpDecade(1969), wvPpDecade(2000), wvPpDecade(null)]).to.deep.equal(["1960", "2000", ""]);
        expect([wvPpInitials("Thoranel", "Mette-Jane"), wvPpInitials("Ødegaard", ""), wvPpInitials("", ""), wvPpInitials("1", "2")]).to.deep.equal(["MT", "Ø", "?", "?"]);
    });
    it("a name in Chinese characters: its family name, never the given name first (hanrev141b)", () => {
        const of = (last: string, first: string) => wvPpInitials(last, first);
        expect(of("奎", "艾达")).to.equal("奎");
        expect(of("奎艾达", "")).to.equal("奎", "the whole name in one field");
        expect([of("欧阳", "艾达"), of("欧阳艾达", "")]).to.deep.equal(["欧", "欧"], "a family name of two characters: its first, the small pictures hold no more");
        expect(of("奎", "Ada")).to.equal("奎", "the given name in Latin letters");
        expect(of("Kui", "艾达")).to.equal("艾K", "not a name in characters: as before");
    });
    it("a click leaves the filter's other values; Unknown clears; Alt+click on an excluded value clears it", () => {
        expect(wvPpFilterClick({ position: ["Reader"] }, "position", "Professor", false)).to.deep.equal({ position: ["Reader", "Professor"] });
        const u = wvPpFilterClick({}, "birth", "", false);
        expect(u).to.deep.equal({ birth: [""] });
        expect(wvPpFilterClick(u, "birth", "", false)).to.deep.equal({});
        expect(wvPpFilterClick({ not: { country: ["DE"] } }, "country", "DE", true)).to.deep.equal({});
        expect(wvPpFilterClick({}, "noOrcid", null, true)).to.deep.equal({ not: { noOrcid: true } });
        const f: WvPpFilters = { birth: [""], not: { country: ["DE"] } };
        expect([wvPpFilterValueState(f, "birth", ""), wvPpFilterValueState(f, "country", "DE"), wvPpFilterValueState(f, "country", "FR")]).to.deep.equal(["in", "out", null]);
        expect(wvPpFiltersParse({ birth: ["", ""] })).to.deep.equal({ birth: [""] });
    });
    it("each toggle reads its own field; the PhD country is not the decade of birth", () => {
        const none = { orcid: true, anyId: true };
        expect(wvPpToggleHolds(info({ orcid: false, anyId: true }), "noOrcid", null)).to.equal(true);
        expect(wvPpToggleHolds(info({ orcid: false, anyId: false }), "noIds", null)).to.equal(true);
        expect(wvPpToggleHolds(info(none), "thesis", { n: 2, thesis: 1, mine: 2, groups: 0 })).to.equal(true);
        for (const k of ["advisor", "student", "web", "conflict"] as const) {
            expect(wvPpToggleHolds(info({ ...none, [k]: true }), k, null), k).to.equal(true);
            expect(wvPpToggleHolds(info(none), k, null), "not " + k).to.equal(false);
        }
        expect(wvPpFilterKeeps(info({ phdCountry: "FR" }), { phdCountry: ["FR"] }, null)).to.equal(true);
    });
    it("a menu's values: counted whatever the case, a country by its name, decades in order, Unknown last", () => {
        const rs = [rec("Aa", "A"), rec("Bb", "B"), rec("Cc", "C"), rec("Dd", "D")];
        const os: Array<Partial<WvPpInfo>> = [{ position: "Professor", country: "DE", birthYear: 1971 }, { position: "professor", country: "NL", birthYear: 1969 },
            { position: "Emeritus", country: "FR", birthYear: 1965 }, { position: "", country: "FR", birthYear: null }];
        const infos = new Map(rs.map((r, i) => [r.id, info(os[i])]));
        const menu = (k: "position" | "country" | "birth") => wvPpMenuValues(rs, infos, k, "en-US").map((x) => [x.value, x.label, x.count]);
        expect(menu("position")).to.deep.equal([["Emeritus", "Emeritus", 1], ["Professor", "Professor", 2], ["", "", 1]]);
        expect(menu("country")).to.deep.equal([["FR", "France", 2], ["DE", "Germany", 1], ["NL", "Netherlands", 1]]);
        expect(menu("birth")).to.deep.equal([["1960", "1960", 2], ["1970", "1970", 1], ["", "", 1]]);
    });
});

describe("lib/people-list -- the library index", () => {
    const ix = wvPpLibIndexBuild(
        [{ id: 1, last: "Thoranel", first: "Mette-Jane" }, { id: 2, last: "Thoranel", first: "M.-J." }, { id: 3, last: "Thoranel", first: "M." },
            { id: 4, last: "Thoranel", first: "Jane" }, { id: 5, last: "Thoranel", first: "Pierre" }, { id: 6, last: "Lostrel", first: "D." }],
        [{ cid: 1, item: 100, authored: true, thesis: true }, { cid: 2, item: 101, authored: true, thesis: false }, { cid: 3, item: 102, authored: true, thesis: false },
            { cid: 3, item: 103, authored: false, thesis: false }, { cid: 4, item: 104, authored: true, thesis: false }, { cid: 5, item: 105, authored: true, thesis: false }]);

    it("the creators whose name fits: exact or by initials, never another first name", () => {
        expect(wvPpLibCreatorsOf(rec("Thoranel", "Mette-Jane"), ix).sort()).to.deep.equal([1, 2, 3]);
    });
    it("never a creator written exactly as a form the user rejected", () => {
        const r = rec("Thoranel", "Mette-Jane", [["name.other", "Thoranel, M.", "items"]]);
        wvPpAct(r, "name.other", "Thoranel, M.", "reject");
        expect(wvPpLibCreatorsOf(r, ix).sort()).to.deep.equal([1, 2]);
    });
    it("an other form brings its creators in", () => {
        const r = rec("Thoranel", "Mette-Jane", [["name.other", "Jane Thoranel", "orcid"]]);
        expect(wvPpLibCreatorsOf(r, ix).sort()).to.deep.equal([1, 2, 3, 4]);
    });
    it("the stat counts authored items and authored theses; `all` any role", () => {
        const r = rec("Thoranel", "Mette-Jane");
        // A pair that does not say whose library its item is in counts as a group library's.
        expect(wvPpLibStatOf(r, ix)).to.deep.equal({ n: 3, thesis: 1, mine: 0, groups: 3, items: [100, 101, 102] });
        expect(wvPpLibStatOf(r, ix, true).n).to.equal(4);
        expect(wvPpLibFormsOf(r, ix)).to.deep.equal(["Thoranel, Mette-Jane", "Thoranel, M.-J.", "Thoranel, M."]);
        expect(wvPpLibFormsOf(r, ix, 1)).to.deep.equal(["Thoranel, Mette-Jane"]);
        expect(wvPpLibFormsOf(r, ix, 2)).to.deep.equal(["Thoranel, Mette-Jane", "Thoranel, M.-J."]);
    });
});

// MJT 2026-12-02, on the column "Papers in your libraries": "Can you split into My Library and
// Group Libraries?" -- the same items, counted by the library each one is in.
describe("lib/people-list -- My Library and the group libraries", () => {
    // Items 200-203 are in the user's own library, 210-212 in group libraries. Thoranel is two
    // creators; item 201 carries both, item 203 is hers in another role than author.
    const ix = wvPpLibIndexBuild(
        [{ id: 1, last: "Thoranel", first: "Mette-Jane" }, { id: 2, last: "Thoranel", first: "M.-J." }, { id: 3, last: "Lostrel", first: "Dorvin" },
            { id: 4, last: "Birrel", first: "Jamis" }, { id: 5, last: "Saubrel", first: "Aldwin" }],
        [{ cid: 1, item: 200, authored: true, thesis: true, mine: true }, { cid: 1, item: 201, authored: true, thesis: false, mine: true },
            { cid: 2, item: 201, authored: true, thesis: false, mine: true }, { cid: 2, item: 210, authored: true, thesis: false, mine: false },
            { cid: 1, item: 203, authored: false, thesis: false, mine: true }, { cid: 3, item: 211, authored: true, thesis: false, mine: false },
            { cid: 3, item: 212, authored: true, thesis: true, mine: false }, { cid: 4, item: 202, authored: true, thesis: false, mine: true }]);
    const who = [rec("Thoranel", "Mette-Jane"), rec("Lostrel", "Dorvin"), rec("Birrel", "Jamis"), rec("Saubrel", "Aldwin"), rec("Nobody", "Here")];
    const split = (s: WvPpLibStat) => [s.n, s.mine, s.groups];

    it("the stat splits the authored items by library: an item once, whatever the creators it comes through", () => {
        expect(who.map((r) => split(wvPpLibStatOf(r, ix)))).to.deep.equal([[3, 2, 1], [2, 0, 2], [1, 1, 0], [0, 0, 0], [0, 0, 0]]);
        expect(wvPpLibStatOf(who[0], ix).thesis).to.equal(1);
    });
    it("`all` (any role) splits its own items the same way", () => {
        expect(split(wvPpLibStatOf(who[0], ix, true))).to.deep.equal([4, 3, 1]);
    });
    it("My Library + group libraries = all the papers, for every researcher, authored or any role", () => {
        for (const r of who) {
            for (const all of [false, true]) {
                const s = wvPpLibStatOf(r, ix, all);
                expect(s.mine + s.groups, r.last + (all ? " (any role)" : "")).to.equal(s.n);
                expect(s.n).to.equal((s.items || []).length);
            }
        }
    });
    it("an item told both ways still counts once: the sum holds", () => {
        const odd = wvPpLibIndexBuild([{ id: 1, last: "Birrel", first: "Jamis" }, { id: 2, last: "Birrel", first: "J." }],
            [{ cid: 1, item: 300, authored: true, thesis: false, mine: true }, { cid: 2, item: 300, authored: true, thesis: false, mine: false }]);
        const s = wvPpLibStatOf(rec("Birrel", "Jamis"), odd);
        expect([s.n, s.mine + s.groups]).to.deep.equal([1, 1]);
    });
});

describe("lib/people-list -- the table's order by the new columns", () => {
    const a = rec("Aa", "Ann"), b = rec("Bb", "Bob"), c = rec("Cc", "Cy"), d = rec("Dd", "Di"), f = rec("Ff", "Flo");
    f.followed = true;
    const all = [a, b, c, d, f];
    const infos = new Map<string, WvPpInfo>();
    const lib = new Map<string, WvPpLibStat>([[a.id, { n: 5, thesis: 0, mine: 1, groups: 4 }], [b.id, { n: 3, thesis: 0, mine: 3, groups: 0 }],
        [c.id, { n: 2, thesis: 0, mine: 0, groups: 2 }], [d.id, { n: 0, thesis: 0, mine: 0, groups: 0 }], [f.id, { n: 1, thesis: 0, mine: 1, groups: 0 }]]);
    const lasts = (rs: WvPpRecord[]) => rs.map((r) => r.last).join(" ");

    // Ff is followed: it sits where its value puts it, never first for its star.
    it("My Library, group libraries: as Papers -- none last either way, ties by name, the followed in place", () => {
        expect(lasts(wvPpTableSort(all, infos, "papers", "desc", lib))).to.equal("Aa Bb Cc Ff Dd");
        expect(lasts(wvPpTableSort(all, infos, "papersMine", "desc", lib))).to.equal("Bb Aa Ff Cc Dd");
        expect(lasts(wvPpTableSort(all, infos, "papersMine", "asc", lib))).to.equal("Aa Ff Bb Cc Dd");
        expect(lasts(wvPpTableSort(all, infos, "papersGroups", "desc", lib))).to.equal("Aa Cc Bb Dd Ff");
        expect(lasts(wvPpTableSort(all, infos, "papersGroups", "asc", lib))).to.equal("Cc Aa Bb Dd Ff");
        // Before the libraries are counted: by name.
        expect(lasts(wvPpTableSort(all, infos, "papersMine", "desc", null))).to.equal("Aa Bb Cc Dd Ff");
    });
    // MJT 2026-12-20 21:40 (the table by Name, A to Z, two starred researchers on top): "The stars to follow
    // should not affect the order driven by the column headers".
    it("by Name: A to Z and Z to A whoever is followed -- a star moves no row", () => {
        expect(lasts(wvPpTableSort(all, infos, "name", "asc", lib))).to.equal("Aa Bb Cc Dd Ff");
        expect(lasts(wvPpTableSort(all, infos, "name", "desc", lib))).to.equal("Ff Dd Cc Bb Aa");
        const g = Object.assign(rec("Bb", "Bea"), { followed: true });
        expect(lasts(wvPpTableSort([f, d, g, c, b, a], infos, "name", "asc", lib))).to.equal("Aa Bb Bb Cc Dd Ff");
        expect(wvPpTableSort([f, d, g, c, b, a], infos, "name", "asc", lib).map((r) => r.first).slice(1, 3)).to.deep.equal(["Bea", "Bob"]);
    });

    // MJT 2026-12-02: "Add PhD advisor as possible column for researchers."
    it("the advisors' text: the names as shown, \"; \" between them (a name may hold a comma)", () => {
        expect(wvPpAdvisorText(["Lostrel, Dorvin", "Mikhel Le Barvel"])).to.equal("Lostrel, Dorvin; Mikhel Le Barvel");
        expect(wvPpAdvisorText([" Quénoé, Davin ", "", "  "])).to.equal("Quénoé, Davin");
        expect(wvPpAdvisorText([])).to.equal("");
    });
    it("their sort key: the first advisor's text, case and accents aside; none without an advisor", () => {
        expect(wvPpAdvisorSortKey(["Quénoé, Davin", "Aaron, Zed"])).to.equal("quenoe davin");
        expect(wvPpAdvisorSortKey(["", "Émile Zola"])).to.equal("emile zola");
        expect(wvPpAdvisorSortKey([])).to.equal(null);
        expect(wvPpAdvisorSortKey(["  "])).to.equal(null);
    });
    // Review 2026-12-02: an advisor who is not in Researchers was written as the link's value ("Sigmar
    // Thorvelsen") beside one who is ("Lostrel, Dorvin"), and the column sorted last names among first names.
    // One order for both, as the page's Links rows and the lineage tree write a link (wvPpNameTextAs).
    it("an advisor's name: the list's order, in Researchers or not", () => {
        const lostrel = { last: "Lostrel", first: "Dorvin" };
        expect(wvPpAdvisorName(lostrel, "D. Lostrel", "last")).to.equal("Lostrel, Dorvin");
        expect(wvPpAdvisorName(lostrel, "D. Lostrel", "first")).to.equal("Dorvin Lostrel");
        expect(wvPpAdvisorName(null, "Sigmar Thorvelsen", "last")).to.equal("Thorvelsen, Sigmar");
        expect(wvPpAdvisorName(null, "Sigmar Thorvelsen", "first")).to.equal("Sigmar Thorvelsen");
        // A particle stays with the last name; a value its source wrote "Last, First" is read as such.
        expect(wvPpAdvisorName(null, "Mikhel Le Barvel", "last")).to.equal("Le Barvel, Mikhel");
        expect(wvPpAdvisorName(null, "Grosswind, Sievert", "first")).to.equal("Sievert Grosswind");
        expect(wvPpAdvisorName(null, "  Grosswind ", "last")).to.equal("Grosswind");
        expect(wvPpAdvisorName({ last: "Lostrel", first: "" }, "Dorvin Lostrel", "last")).to.equal("Lostrel");
        expect(wvPpAdvisorName(null, "", "last")).to.equal("");
    });
    it("the table by advisor, some in Researchers and some not: one order, by the last name", () => {
        const adv = new Map<string, string[]>([
            [a.id, [wvPpAdvisorName({ last: "Lostrel", first: "Dorvin" }, "Dorvin Lostrel", "last")]],
            [b.id, [wvPpAdvisorName(null, "Sievert Grosswind", "last")]],
            [c.id, [wvPpAdvisorName(null, "Andrel Prosperond", "last")]],
        ]);
        // Ff (followed, no advisor) last with Dd, by name: a star moves no row (MJT 2026-12-20).
        expect(lasts(wvPpTableSort(all, infos, "advisor", "asc", lib, undefined, adv))).to.equal("Bb Aa Cc Dd Ff");
        expect(lasts(wvPpTableSort(all, infos, "advisor", "desc", lib, undefined, adv))).to.equal("Cc Aa Bb Dd Ff");
    });
    it("the table by advisor: A to Z by the first one, reversed Z to A; a researcher without an advisor last either way", () => {
        const adv = new Map<string, string[]>([[a.id, ["Zola, Émile"]], [b.id, ["Élan, Vital", "Abel, Niels"]], [c.id, ["lostrel, dorvin"]], [f.id, []]]);
        expect(lasts(wvPpTableSort(all, infos, "advisor", "asc", lib, undefined, adv))).to.equal("Bb Cc Aa Dd Ff");
        expect(lasts(wvPpTableSort(all, infos, "advisor", "desc", lib, undefined, adv))).to.equal("Aa Cc Bb Dd Ff");
        expect(lasts(wvPpTableSort(all, infos, "advisor", "asc", lib))).to.equal("Aa Bb Cc Dd Ff");
    });
    it("Papers up, none last, and before the count; Country by its name; PhD year; Tags", () => {
        expect(lasts(wvPpTableSort(all, infos, "papers", "asc", lib))).to.equal("Ff Cc Bb Aa Dd");
        expect(lasts(wvPpTableSort(all, infos, "papers", "asc", null))).to.equal("Aa Bb Cc Dd Ff");
        const of = (last: string, country: string, year: string, tags: string[]) => Object.assign(rec(last, "Zed", country ? [["country", country, "orcid"], ["phd.year", year, "orcid"]] : []), { tags });
        const rs = [of("Aa", "DE", "2001", ["Soap"]), of("Bb", "NL", "1999", ["jets", "foam"]), of("Cc", "FR", "2005", []), of("Dd", "", "", ["art"])], known = wvPpInfos(rs);
        const names: Record<string, string> = { DE: "Germany", NL: "Netherlands", FR: "France" };
        const by = (col: string) => lasts(wvPpTableSort(rs, known, col, "asc", null, (c) => names[c]));
        expect([by("country"), by("phd"), by("tags")]).to.deep.equal(["Cc Aa Bb Dd", "Bb Aa Cc Dd", "Dd Bb Aa Cc"]);
    });
});

describe("lib/people-list -- the table's columns and their order", () => {
    const orderOf = (o: Record<string, number>) => Object.keys(o).sort((x, y) => o[x] - o[y]);
    // "disagree" (MJT 2026-12-02, the Sources disagree view's column) right after the name, also in an order stored before it.
    const DEFAULT = ["name", "disagree", "institution", "country", "papers", "papersMine", "papersGroups", "phd", "advisor", "tags"];

    it("the columns, in their default order", () => {
        expect([...WV_PP_TABLE_COLS]).to.deep.equal(DEFAULT);
    });
    it("every column gets an ordinal, 0 to n - 1; no order stored: the default one", () => {
        expect(wvPpColsOrder({})).to.deep.equal(Object.fromEntries(DEFAULT.map((k, i) => [k, i])));
        expect(orderOf(wvPpColsOrder({ name: { width: 300 }, papers: { sortDirection: -1 } }))).to.deep.equal(DEFAULT);
    });
    it("an order the user chose before the new columns: kept; My Library and Group Libraries after the total, the advisor after the PhD year", () => {
        const old = { phd: { ordinal: 0 }, name: { ordinal: 1 }, papers: { ordinal: 2 }, institution: { ordinal: 3 }, country: { ordinal: 4 }, tags: { ordinal: 5 } };
        expect(orderOf(wvPpColsOrder(old))).to.deep.equal(["phd", "advisor", "name", "disagree", "papers", "papersMine", "papersGroups", "institution", "country", "tags"]);
    });
    it("ordinals stored for some columns only (a resize stores the columns it touched): the others beside their default neighbour", () => {
        // VirtualizedTable's onResize(…, true) writes the resized columns' prefs alone (virtualized-table.jsx).
        const some = { name: { ordinal: 0, width: 369 }, institution: { ordinal: 1, width: 560 }, papers: { ordinal: 3, width: 244 }, phd: { ordinal: 4, width: 40 } };
        expect(orderOf(wvPpColsOrder(some))).to.deep.equal(DEFAULT);
        // An order chosen before the Tags column existed: Tags after the column it follows by default.
        expect(orderOf(wvPpColsOrder({ institution: { ordinal: 0 }, name: { ordinal: 1 }, country: { ordinal: 2 }, phd: { ordinal: 3 }, papers: { ordinal: 4 } })))
            .to.deep.equal(["institution", "name", "disagree", "country", "phd", "advisor", "tags", "papers", "papersMine", "papersGroups"]);
    });
    it("equal or odd ordinals: the default order between equals, what is no number is not an ordinal", () => {
        expect(orderOf(wvPpColsOrder({ tags: { ordinal: 0 }, name: { ordinal: 0 }, phd: { ordinal: NaN } })))
            .to.deep.equal(DEFAULT);
    });
});

// The right pane's lists (MJT 2026-12-02, "Still plenty of space: why not use it?"): every row up to the
// cap, the rest behind "N more"; one row over the cap is shown, a "1 more" line would take its room.
describe("lib/people-list -- wvPpCapped()", () => {
    it("under the cap, at it and one over it: every row, no \"more\"", () => {
        expect(wvPpCapped(0, 12)).to.deep.equal({ shown: 0, more: 0 });
        expect(wvPpCapped(7, 12)).to.deep.equal({ shown: 7, more: 0 });
        expect(wvPpCapped(12, 12)).to.deep.equal({ shown: 12, more: 0 });
        expect(wvPpCapped(13, 12)).to.deep.equal({ shown: 13, more: 0 });
    });
    it("past it: the cap's rows and the count of the rest", () => {
        expect(wvPpCapped(14, 12)).to.deep.equal({ shown: 12, more: 2 });
        expect(wvPpCapped(96, 12)).to.deep.equal({ shown: 12, more: 84 });
        expect(wvPpCapped(250, 100)).to.deep.equal({ shown: 100, more: 150 });
        expect(wvPpCapped(250, 200)).to.deep.equal({ shown: 200, more: 50 });
        expect(wvPpCapped(250, 300)).to.deep.equal({ shown: 250, more: 0 });
    });
});

describe("lib/people-list -- wvPpLinkTip()", () => {
    it("what a link shows under the pointer: an item's card with no title beside it, else its address, after what the link says", () => {
        // MJT 2026-12-02 ("Use the Weavero tooltip"): the pane's item link had its zotero:// address for a tooltip.
        const item = "zotero://select/library/items/ABCD2345";
        expect(wvPpLinkTip(item, 1)).to.deep.equal({ card: true, title: "" });
        expect(wvPpLinkTip(item, 1, "said beside")).to.deep.equal({ card: true, title: "" });
        expect(wvPpLinkTip("https://orcid.org/0000-0002-1825-0097", 0)).to.deep.equal({ card: false, title: "https://orcid.org/0000-0002-1825-0097" });
        expect(wvPpLinkTip("https://example.org/a", 0, "Confirmed · 2026-11-01")).to.deep.equal({ card: false, title: "Confirmed · 2026-11-01 — https://example.org/a" });
        expect(wvPpLinkTip(null, 0, "  Confirmed  ")).to.deep.equal({ card: false, title: "Confirmed" });
        // An item the libraries no longer hold: its address is all there is to say.
        expect(wvPpLinkTip(item, 0)).to.deep.equal({ card: false, title: item });
        expect(wvPpLinkTip(undefined, 0)).to.deep.equal({ card: false, title: "" });
        expect(wvPpLinkTip("", NaN, "")).to.deep.equal({ card: false, title: "" });
    });
});

// MJT 2026-12-02: "Is the font size in the researchers tab consistent with the rest of the UI, and adjustable
// in a similar way?" -- Zotero's View > Font Size (the pref `fontSize`, a string such as "1.00") and density
// (`uiDensity`) reach the tab: sizes written as shares of Zotero's --zotero-font-size (13 px at the default),
// rows as Zotero's VirtualizedTable sizes its own (virtualized-table.jsx _getRowHeight: 6 px more when comfortable).
describe("lib/people-list -- the tab follows Zotero's font size and density", () => {
    it("wvPpEm: a size drawn for the 13-px default, as a share of Zotero's font size", () => {
        expect(wvPpEm(13)).to.equal("var(--zotero-font-size, 1rem)");
        expect(wvPpEm(12)).to.equal("calc(var(--zotero-font-size, 1rem) * 0.9231)");
        expect(wvPpEm(11)).to.equal("calc(var(--zotero-font-size, 1rem) * 0.8462)");
        expect(wvPpEm(10)).to.equal("calc(var(--zotero-font-size, 1rem) * 0.7692)");
        expect(wvPpEm(14)).to.equal("calc(var(--zotero-font-size, 1rem) * 1.0769)");
    });
    it("wvPpFontScale: the pref as a factor, 1 when it says nothing, kept between 0.7 and 2", () => {
        expect(wvPpFontScale("1.00")).to.equal(1);
        expect(wvPpFontScale("1.3")).to.equal(1.3);
        expect(wvPpFontScale(1.15)).to.equal(1.15);
        expect(wvPpFontScale(undefined)).to.equal(1);
        expect(wvPpFontScale("large")).to.equal(1);
        expect(wvPpFontScale(0)).to.equal(1);
        expect(wvPpFontScale(5)).to.equal(2);
        expect(wvPpFontScale(0.1)).to.equal(0.7);
    });
    it("wvPpRowHeight: the row as before at the default; taller with the font, 6 px more when comfortable", () => {
        // Until 2026-12-02: max(30, round(text + 14)), whatever Zotero's settings.
        expect(wvPpRowHeight(16, "1.00", "compact")).to.equal(30);
        expect(wvPpRowHeight(17.33, "1.00", "compact")).to.equal(31);
        expect(wvPpRowHeight(16, "1.00", "comfortable")).to.equal(36);
        // The avatar (26 px at the default, 2 em) leads at larger sizes: round(26 x 1.3) + 4.
        expect(wvPpRowHeight(16, "1.3", "compact")).to.equal(38);
        expect(wvPpRowHeight(16, 1.5, "comfortable")).to.equal(49);
        expect(wvPpRowHeight(NaN, undefined, undefined)).to.equal(30);
    });
});

describe("lib/people-list -- wvPpCapped(), odd caps", () => {
    it("a cap that is no positive number caps nothing", () => {
        expect(wvPpCapped(40, 0)).to.deep.equal({ shown: 40, more: 0 });
        expect(wvPpCapped(40, NaN)).to.deep.equal({ shown: 40, more: 0 });
        expect(wvPpCapped(-3, 12)).to.deep.equal({ shown: 0, more: 0 });
    });
});

describe("lib/people-list -- wvPpInfos(): the year of a date", () => {
    it("wherever it stands in it", () => {
        const of = (v: string) => { const r = rec("Quill", "Ada", [["phd.year", v, "me"]]); return wvPpInfos([r]).get(r.id)!.phdYear; };
        expect(["2008", "June 2008", "2008-06-12", "12/06/2008", "soon", "120081"].map(of)).to.deep.equal([2008, 2008, 2008, 2008, null, null]);
    });
});

describe("lib/people-list -- wvPpInfos(): who has students", () => {
    const has = (all: WvPpRecord[], r: WvPpRecord) => wvPpInfos(all).get(r.id)!.student;
    it("an advisor with the student's own name, in either order of the records", () => {
        const student = rec("Nomen", "Ada", [["link.advisor", "Ada Nomen", "thesesfr"]]), advisor = rec("Nomen", "Ada");
        expect([has([student, advisor], advisor), has([advisor, student], advisor), has([student, advisor], student)]).to.deep.equal([true, true, false]);
    });
    it("an advisor linked by the second of their two ORCID iDs", () => {
        const a = "0000-0002-1825-0097", b = "0000-0000-0007-1010";
        const old = rec("Old", "Ann", [["orcid", a, "openalex"], ["orcid", b, "wikidata"]]);
        for (const orcid of [a, b]) expect(has([old, rec("Young", "Bea", [["link.advisor", "Ann Old", "wikidata", { orcid }]])], old), orcid).to.equal(true);
        expect(has([old, rec("Young", "Bea", [["link.advisor", "Ann Old", "wikidata", { orcid: "0000-0002-1111-1111" }]])], old), "another person's iD").to.equal(false);
    });
});

describe("lib/people-list -- wvPpListFilter()", () => {
    it("To check, Followed, With notes, All; and the funnel's filters", () => {
        const a = rec("Abel", "Zoe"), b = rec("Birch", "Yan", [["web", "https://a.example", "orcid"]]), c = rec("Cole", "Xia");
        b.check = false; b.followed = true; c.check = false; c.notes = "Met in the hall";
        const all = [a, b, c], infos = wvPpInfos(all);
        const shown = (show: string, filters: WvPpFilters = {}) => wvPpListFilter(all, infos, { show, q: "", filters }, null).map((r) => r.last).join(" ");
        expect([shown("all"), shown("check"), shown("followed"), shown("notes")]).to.deep.equal(["Abel Birch Cole", "Abel", "Birch", "Cole"]);
        expect(shown("all", { web: true })).to.equal("Birch");
    });
});

describe("lib/people-list -- wvPpInfos()", () => {
    const taught = (...all: WvPpRecord[]) => { const infos = wvPpInfos(all); return all.filter((r) => infos.get(r.id)!.student).map((r) => r.id); };
    it("an advisor link names a researcher: by an id, by the name when no id contradicts, an own name before another form", () => {
        const a = rec("Old", "Ann", [["orcid", "0000-0002-1111-1111", "orcid"]]), b = rec("Old", "Ann");
        const link = (name: string, orcid?: string) => rec("Young", "Bob", [["link.advisor", name, "thesesfr", orcid ? { orcid } : undefined]]);
        expect(taught(a, b, link("A. Old", "0000-0002-1111-1111"))).to.deep.equal([a.id]);
        expect(taught(a, b, link("Ann Old", "0000-0002-9999-9999"))).to.deep.equal([b.id]);
        const own = rec("Quill", "Ada"), form = rec("Quillfeather", "Ada", [["name.other", "Ada Quill", "orcid"]]);
        expect(taught(own, form, link("Ada Quill"))).to.deep.equal([own.id]);
        expect(taught(link("Nobody Here")), "an advisor who is not in Researchers").to.deep.equal([]);
        expect(taught(rec("Nomen", "Ada", [["link.advisor", "Ada Nomen", "thesesfr"]])), "never their own student").to.deep.equal([]);
    });
    it("every field, of a full record and of an empty one", () => {
        const full = rec("Full", "Flo", [["orcid", "0000-0002-1111-1111", "orcid"], ["link.advisor", "Ann Old", "thesesfr"], ["web", "https://a.example", "orcid"],
            ["position", "Reader", "orcid"], ["institution", "Dune College", "orcid"], ["country", "nl", "orcid"], ["phd.country", "FR", "thesesfr"], ["phd.year", "2008", "thesesfr"], ["birth.year", "1979", "wikidata"]]);
        const bare = rec("Bare", "Ben"), infos = wvPpInfos([full, bare]);
        expect(infos.get(full.id)).to.deep.equal({ orcid: true, anyId: true, advisor: true, student: false, web: true, conflict: false,
            position: "Reader", institution: "Dune College", country: "NL", phdCountry: "FR", phdYear: 2008, birthYear: 1979 });
        expect(infos.get(bare.id)).to.deep.equal({ orcid: false, anyId: false, advisor: false, student: false, web: false, conflict: false,
            position: "", institution: "", country: "", phdCountry: "", phdYear: null, birthYear: null });
    });
});

describe("lib/people-list -- wvPpListSort()", () => {
    it("each sort, the unknown last, ties by last name", () => {
        const a = rec("Abel", "Zoe"), b = rec("Birch", "Yan"), c = rec("Cole", "Xia"), d = rec("Dorn", "");
        [a.created, b.created, c.created, d.created] = ["2026-03-01", "2026-01-01", "2026-02-01", ""];
        [a.modified, b.modified, c.modified, d.modified] = ["2026-04-01", "2026-06-01", "2026-05-01", ""];
        const i = (institution: string, phdYear: number | null, birthYear: number | null) => ({ institution, phdYear, birthYear } as WvPpInfo);
        const infos = new Map([[a.id, i("Univ. B", 2001, 1970)], [b.id, i("Univ. A", 1999, 1980)], [c.id, i("Univ. A", 2005, 1960)], [d.id, i("", null, null)]]);
        const st = (n: number): WvPpLibStat => ({ n, thesis: 0, mine: n, groups: 0 });
        const lib = new Map([[a.id, st(2)], [b.id, st(5)], [c.id, st(2)]]);
        const want: Record<string, string> = { last: "Abel Birch Cole Dorn", first: "Cole Birch Abel Dorn", added: "Abel Cole Birch Dorn", modified: "Birch Cole Abel Dorn",
            items: "Birch Abel Cole Dorn", institution: "Birch Cole Abel Dorn", phdYear: "Birch Abel Cole Dorn", birthYear: "Cole Abel Birch Dorn" };
        for (const [sort, names] of Object.entries(want)) expect(wvPpListSort([d, c, b, a], infos, sort, lib).map((r) => r.last).join(" "), sort).to.equal(names);
    });
});

describe("lib/people-list -- wvPpPaneNarrow()", () => {
    it("under 927 px, 727 with the left pane shut; 8 px more to come back", () => {
        expect([926, 927].map((w) => wvPpPaneNarrow(w, false, false))).to.deep.equal([true, false]);
        expect([726, 727].map((w) => wvPpPaneNarrow(w, true, false))).to.deep.equal([true, false]);
        expect([934, 935].map((w) => wvPpPaneNarrow(w, false, true))).to.deep.equal([true, false]);
    });
});
