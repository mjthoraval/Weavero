// What a researcher's page says of their places and grants (facts141, the review of 2026-12-24, round 7): the user's word on the
// years wins, a post at the PhD's university is said, a rejection goes everywhere at once. Invented people, places and grants.
import { expect } from "chai";
import { wvPpPlaceAct, wvPpPlaceRows, wvPpPlaces, WvPpPlacesInput } from "../../src/lib/people-places";
import { WvPpLine, WvPpRecord, wvPpAct, wvPpEdit, wvPpIds, wvPpMerge, wvPpNewRecord, wvPpNormalizeRecord, wvPpShown, wvPpGrantLed, wvPpMatchLines, wvPpOrcidOff } from "../../src/lib/people-record";
import { wvPpFromOrcid, wvPpOrcidIsPhd, wvPpYears } from "../../src/lib/people-sources";
import { wvPpInfos } from "../../src/lib/people-list";
import { WvPpPaperGrant, wvPpGrantCard, wvPpGrantSay, wvPpGrantsFromAwards, wvPpGrantsFromOrcid, wvPpIdGrantsLost, wvPpIdGrantUnsaid } from "../../src/lib/people-grants";
import { wvPpGtRows } from "../../src/lib/people-gtable";
import { wvGhAwards } from "../../src/lib/people-holder";
import { wvAnrLines, wvAnrMine } from "../../src/lib/people-anr";
import { wvPpOldTaken } from "../../src/lib/people-asked";
import { wvSfRec } from "../../src/lib/people-srcfilter";

const DAY = "2026-12-24", OA = "https://openalex.org/", W = "0000-0002-1825-0097", R = "0000-0000-0000-0028";
const date = (y: number | null) => (y ? { year: { value: String(y) }, month: null, day: null } : null);
const org = (name: string, country: string) => ({ name, address: { country }, "disambiguated-organization": null });
const job = (name: string, from: number | null, to: number | null, country = "SE") => ({ summaries: [{ "employment-summary": { "role-title": null, "start-date": date(from), "end-date": date(to), organization: org(name, country) } }] });
const phd = (name: string, from: number | null, to: number | null, country = "SE") => ({ summaries: [{ "education-summary": { "role-title": "PhD", "start-date": date(from), "end-date": date(to), organization: org(name, country) } }] });
const orcid = (jobs: unknown[], studies: unknown[] = []) => ({ "activities-summary": { employments: { "affiliation-group": jobs }, educations: { "affiliation-group": studies } } });
const papers = (name: string, years: number[], country = "SE") => [{ id: OA + "A1", affiliations: [{ institution: { id: OA + "I" + name.length, display_name: name, ror: null, country_code: country }, years }] }];
const line = (fact: string, value: string, source: WvPpLine["source"], status: WvPpLine["status"] = "suggested", more: Partial<WvPpLine> = {}): WvPpLine => ({ fact, value, source, status, date: DAY, ...more });
const rec = (...ls: WvPpLine[]): WvPpRecord => { const r = wvPpNewRecord("p1", "Fewcombe", "Rae"); r.lines.push(...ls); return r; };
const again = (r: WvPpRecord) => wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
const list = (r: WvPpRecord, from: WvPpPlacesInput) => wvPpPlaceRows(r, wvPpPlaces(from)).map((x) => [x.name, x.country, x.years, x.status].join("|"));

describe("facts141 -- the years of an institution", () => {
    const silt = { orcid: orcid([job("Silt Institute", 2011, null)]), openalex: papers("Silt Institute", [2012, 2018, 2025]) };
    // A look-up adds OpenAlex's lines before ORCID's.
    const both = () => rec(line("institution", "Silt Institute", "openalex", "suggested", { years: "2012–2025" }), line("institution", "Silt Institute", "orcid", "confirmed", { years: "2011–" }));

    it("the years the user typed are the ones shown, in the list as in the field", () => {
        const r = both();
        wvPpEdit(r, "institution", "Silt Institute", DAY, { years: "2013–", replace: "Silt Institute" });
        expect(list(r, silt)).to.deep.equal(["Silt Institute|SE|2013–|chosen"]);
        expect(wvPpShown(r, "institution")[0].years).to.equal("2013–");
    });

    it("Keep changes no year: ORCID's stay ORCID's", () => {
        const r = both();
        expect(list(r, silt)).to.deep.equal(["Silt Institute|SE|2011–|"]);
        wvPpAct(r, "institution", "Silt Institute", "keep");
        expect(list(r, silt)).to.deep.equal(["Silt Institute|SE|2011–|chosen"]);
        expect(wvPpShown(r, "institution")[0].years).to.equal("2011–");
    });

    it("a post ORCID gives without dates, kept, takes none from the papers", () => {
        const r = rec(line("institution", "Silt Institute", "openalex", "suggested", { years: "2012–2025" }), line("institution", "Silt Institute", "orcid", "confirmed"));
        wvPpAct(r, "institution", "Silt Institute", "keep");
        expect(list(r, { ...silt, orcid: orcid([job("Silt Institute", null, null)]) })).to.deep.equal(["Silt Institute|SE||chosen"]);
        expect(wvPpShown(r, "institution")[0].years).to.equal(undefined);
    });

    it("an institution typed without years, which the papers name too, has none; kept from the papers alone, it has theirs", () => {
        const only = { openalex: papers("Silt Institute", [2025]) }, oa = () => rec(line("institution", "Silt Institute", "openalex", "suggested", { years: "2012–2025" }));
        const typed = oa(), kept = oa();
        wvPpEdit(typed, "institution", "Silt Institute", DAY);
        expect(list(typed, only)).to.deep.equal(["Silt Institute|||chosen"]);
        expect(wvPpShown(typed, "institution")[0].years).to.equal(undefined);
        wvPpAct(kept, "institution", "Silt Institute", "keep");
        expect(wvPpShown(kept, "institution")[0].years).to.equal("2012–2025");
        const row = wvPpPlaceRows(kept, wvPpPlaces(only))[0];
        expect([row.years, row.papers]).to.deep.equal(["2025", true]);
        // The user's own years are never said to be those of papers.
        wvPpEdit(kept, "institution", "Silt Institute", DAY, { years: "2025", replace: "Silt Institute" });
        const own = wvPpPlaceRows(kept, wvPpPlaces(only))[0];
        expect([own.years, own.papers]).to.deep.equal(["2025", false]);
    });
});

describe("facts141 -- a post where they took their PhD", () => {
    const peat = (from: number | null = 2000, to: number | null = 2004) => orcid([], [phd("Peat University", from, to)]);
    const post = (from: number | null, to: number | null, now = to === null) => [{ name: "Peat U.", role: "Senior", phd: false, from, to, now }];

    it("INSPIRE's post there is a line of its own, before the PhD's; the papers of after the PhD are the post's", () => {
        const from = { orcid: peat(), inspire: post(2010, null), openalex: papers("Peat University", [2003, 2012, 2013]), works: [2003, 2012].map((year) => ({ year, at: ["I15"] })) };
        expect(wvPpPlaces(from).map((p) => [p.name, p.phd, p.runs, p.source, p.papers])).to.deep.equal([["Peat University", false, [[2010, null]], "inspire", 1], ["Peat University", true, [[2000, 2004]], "orcid", 1]]);
        expect(list(rec(), from)).to.deep.equal(["Peat University|SE|2010–|", "Peat University|SE|2000–2004|"]);
        expect(wvPpPlaces({ ...from, orcid: peat(null, null) }).map((p) => [p.phd, p.papers])).to.deep.equal([[false, 2], [true, 0]]);
    });

    it("not one within the PhD's own years, nor one INSPIRE says nothing of", () => {
        for (const j of [post(2001, 2004), post(null, null, false)]) expect(wvPpPlaces({ orcid: peat(), inspire: j }).map((p) => p.phd)).to.deep.equal([true]);
    });

    it("an institution another source names, or the user types, is said beside the PhD, without its years", () => {
        const from = { orcid: peat() }, r = rec(line("institution", "Peat University", "scholar"));
        expect(list(r, from)).to.deep.equal(["Peat University|SE||", "Peat University|SE|2000–2004|"]);
        const typed = rec();
        wvPpEdit(typed, "institution", "Peat University", DAY);
        const rows = wvPpPlaceRows(typed, wvPpPlaces(from));
        expect(rows.map((x) => [x.kind, x.years, !!x.place && x.place.phd])).to.deep.equal([["own", "", false], ["place", "2000–2004", true]]);
        // Not where they work: the PhD stays.
        wvPpAct(r, "institution", "Peat University", "reject");
        expect(list(r, from)).to.deep.equal(["Peat University|SE|2000–2004|"]);
    });

    it("Keep or Reject on one of the two lines says nothing of the other, also with a line of before that does not say which", () => {
        const late = { orcid: peat(), openalex: papers("Peat University", [2003, 2012, 2013]) }, ps = wvPpPlaces(late), its = ps.find((p) => p.phd)!, r = rec();
        expect(ps).to.have.length(2);
        wvPpPlaceAct(r, its, "keep", DAY, ps);
        expect(list(r, late), "the papers' place stays hidden").to.deep.equal(["Peat University|SE|2000–2004|chosen"]);
        expect(again(r).lines).to.deep.equal(r.lines);
        expect(list(rec(line("place", "Peat University", "orcid", "chosen")), late)).to.deep.equal(["Peat University|SE|2000–2004|chosen"]);
        const two = { orcid: peat(), inspire: post(2010, null) }, qs = wvPpPlaces(two), k = rec();
        wvPpPlaceAct(k, qs[0], "reject", DAY, qs);
        expect(list(k, two)).to.deep.equal(["Peat University|SE|2000–2004|", "Peat University|SE|2010–|rejected"]);
        wvPpPlaceAct(k, qs[1], "keep", DAY, qs);
        expect(list(k, two)).to.deep.equal(["Peat University|SE|2000–2004|chosen", "Peat University|SE|2010–|rejected"]);
        wvPpPlaceAct(k, qs[0], "restore", DAY, qs);
        expect(k.lines.map((l) => [l.source, l.status])).to.deep.equal([["orcid", "chosen"]]);
    });
    it("ORCID's post there is no PhD line; two posts of INSPIRE's are one line; one begun before the PhD is said", () => {
        const seen = (from: WvPpPlacesInput) => wvPpPlaces(from).map((p) => [p.phd, p.runs]);
        expect(seen({ orcid: orcid([job("Peat University", 2006, 2010)], [phd("Peat University", 2000, 2004)]) })).to.deep.equal([[false, [[2006, 2010]]]]);
        expect(seen({ orcid: orcid([], [phd("", 2000, 2004)]) })).to.deep.equal([]);
        expect(seen({ orcid: peat(), inspire: [...post(2010, 2014), ...post(2014, null)] })).to.deep.equal([[false, [[2010, null]]], [true, [[2000, 2004]]]]);
        expect(seen({ orcid: peat(), inspire: post(1995, 2002) })).to.deep.equal([[true, [[2000, 2004]]], [false, [[1995, 2002]]]]);
    });
    it("a line of before that does not say which, of the post's source, is on the post", () => {
        expect(list(rec(line("place", "Peat University", "inspire", "rejected")), { orcid: peat(), inspire: post(2010, null) }))
            .to.deep.equal(["Peat University|SE|2000–2004|", "Peat University|SE|2010–|rejected"]);
    });
});

describe("facts141 -- a place removed is removed everywhere", () => {
    const raw = orcid([job("Silt Institute", 2011, null)]), two = orcid([job("Silt Institute", 2011, null), job("Fjord University", 2009, null, "NO")]);
    const read = (json: unknown) => { const r = rec(); wvPpMerge(r, wvPpFromOrcid(json, W), DAY); return again(r); };
    const of = (r: WvPpRecord, f: string) => (wvPpShown(r, f)[0] || { value: "" }).value;

    it("the list, the name's line, the table and the filters; its country with it; restored, it is all back", () => {
        const r = read(raw), ps = wvPpPlaces({ orcid: raw });
        wvPpPlaceAct(r, ps[0], "reject", DAY, ps);
        expect(list(r, { orcid: raw })).to.deep.equal(["Silt Institute|SE|2011–|rejected"]);
        expect([of(r, "institution"), of(r, "country")]).to.deep.equal(["", ""]);
        const info = wvPpInfos([r]).get("p1")!;
        expect([info.institution, info.country]).to.deep.equal(["", ""]);
        wvPpPlaceAct(r, ps[0], "restore", DAY, ps);
        expect([of(r, "institution"), of(r, "country")]).to.deep.equal(["Silt Institute", "SE"]);
    });

    it("the other post and its country take its place", () => {
        const r = read(two), ps = wvPpPlaces({ orcid: two });
        wvPpPlaceAct(r, ps[0], "reject", DAY, ps);
        expect([of(r, "institution"), of(r, "country")]).to.deep.equal(["Fjord University", "NO"]);
    });

    it("the same from the institution's own Reject; the user's own values stay, and an older record's country goes with its only institution", () => {
        const r = read(raw);
        wvPpAct(r, "institution", "Silt Institute", "reject");
        expect([list(r, { orcid: raw }), of(r, "country")]).to.deep.equal([[], ""]);
        const kept = read(raw), ps = wvPpPlaces({ orcid: raw });
        wvPpAct(kept, "country", "SE", "keep");
        wvPpPlaceAct(kept, ps[0], "reject", DAY, ps);
        expect(of(kept, "country")).to.equal("SE");
        const old = read(raw);
        for (const l of old.lines) delete l.at;
        wvPpPlaceAct(old, ps[0], "reject", DAY, ps);
        expect(of(old, "country")).to.equal("");
    });

    it("the title they had there goes too, with the only post or with one of two; restored, it is back", () => {
        const named = (name: string, role: string, from: number) => { const g = job(name, from, null); g.summaries[0]["employment-summary"]["role-title"] = role as never; return g; };
        for (const two of [false, true]) {
            const raw = orcid([named("Silt Institute", "Professor of Mud", 2011), ...(two ? [named("Moss Academy", "Reader", 2005)] : [])]);
            const r = again(rec(...wvPpFromOrcid(raw, W))), title = () => wvPpShown(r, "position").map((x) => x.value), on = { name: "Silt Institute", ror: "", source: "orcid" as const };
            expect(title()[0]).to.equal("Professor of Mud");
            wvPpPlaceAct(r, on, "reject", DAY);
            expect(title()).to.deep.equal(two ? ["Reader"] : []);
            wvPpPlaceAct(r, on, "restore", DAY);
            expect(title()[0]).to.equal("Professor of Mud");
            // The title the user typed is theirs, wherever it was.
            wvPpEdit(r, "position", "Head of Mud", DAY);
            wvPpPlaceAct(r, on, "reject", DAY);
            expect(title()[0]).to.equal("Head of Mud");
        }
    });

    it("a PhD taken out of the list is not a post: where they work stays", () => {
        const from = { orcid: orcid([], [phd("Peat University", 2000, 2004)]) }, ps = wvPpPlaces(from), r = rec(line("institution", "Peat University", "scholar"));
        wvPpPlaceAct(r, ps[0], "reject", DAY, ps);
        expect(of(r, "institution")).to.equal("Peat University");
        expect(list(r, from)).to.deep.equal(["Peat University|SE||", "Peat University|SE|2000–2004|rejected"]);
    });
    it("only what belongs to the place goes with it", () => {
        const no = line("place", "Silt Institute", "orcid", "rejected"), silt = line("institution", "Silt Institute", "orcid", "confirmed");
        // INSPIRE's short name of the same university.
        expect(of(rec(line("place", "Fjord University", "orcid", "rejected"), line("institution", "Fjord University", "orcid", "confirmed"), line("institution", "Fjord U.", "inspire")), "institution")).to.equal("");
        // But its near-namesake stays (review 12271328-1, I1), and goes with its own.
        const state = line("place", "Fjord State University", "orcid", "rejected"), short = line("institution", "Fjord U.", "inspire");
        expect(of(rec(state, line("institution", "University of Fjord", "openalex"), short), "institution")).to.not.equal("");
        expect(wvPpMatchLines(rec(state, short)).filter((l) => l.fact === "institution").map((l) => l.value)).to.deep.equal(["Fjord U."]);
        const music = line("place", "Dune Institute of Music and Sand", "orcid", "rejected"), dune = line("institution", "Dune Inst.", "inspire"), science = line("institution", "Dune Institute of Science", "openalex");
        expect(wvPpMatchLines(rec(music, science, dune)).filter((l) => l.fact === "institution").map((l) => l.value), "the nearest name's").to.deep.equal(["Dune Institute of Science", "Dune Inst."]);
        // The user's own, set aside since by another of theirs.
        const own = rec(no, line("institution", "Silt Institute", "me", "alternative"), line("institution", "Fjord University", "me", "chosen"));
        expect(wvPpMatchLines(own).filter((l) => l.fact === "institution").map((l) => l.value)).to.deep.equal(["Silt Institute", "Fjord University"]);
        // Rejected, then typed back: the title there stays.
        expect(of(rec({ ...silt, status: "rejected" }, line("institution", "Silt Institute", "me", "chosen"), line("position", "Professor of Mud", "orcid", "confirmed", { at: ["Silt Institute"] })), "position")).to.equal("Professor of Mud");
        // What they work on is of no place.
        expect(of(rec(no, line("institution", "Silt Institute", "scholar"), line("topics", "Mud", "scholar")), "topics")).to.equal("Mud");
        // Another source's institution does not hold ORCID's country.
        expect(of(rec(no, silt, line("country", "SE", "orcid", "confirmed"), line("institution", "Moss Academy", "wikidata")), "country")).to.equal("");
        // A title at an institution the record has no line of.
        expect(of(rec(no, silt, line("position", "Reader", "orcid", "confirmed", { at: ["Moss Academy"] })), "position")).to.equal("Reader");
    });
});

describe("facts141 -- the grants of a rejected ORCID iD", () => {
    const fund = (title: string, no: string) => ({ "funding-summary": [{ type: "grant", title: { title: { value: title } }, organization: { name: "Mud Fund" }, url: { value: "https://fund.example/" + (no || "x") },
        "external-ids": { "external-id": no ? [{ "external-id-value": no, "external-id-relationship": "self" }] : [] } }] });
    const funds = (...g: unknown[]) => ({ "activities-summary": { fundings: { group: g } } });
    const page = (iD: string) => "https://orcid.org/" + iD, id = (iD: string, source: WvPpLine["source"] = "me") => line("orcid", iD, source, source === "me" ? "chosen" : "confirmed", source === "me" ? {} : { url: page(iD) });
    const aw = (n: number, iD: string, prof = "", who = prof) => ({ id: OA + "G" + n, display_name: "Award " + n, funder_award_id: "K-" + n, funder: { display_name: "Mud Fund" }, landing_page_url: "https://fund.example/" + n,
        lead_investigator: { orcid: iD ? page(iD) : null, author: who ? { id: OA + who } : null }, investigators: prof ? [{ author: { id: OA + prof } }] : null });
    const anr = (iD: string, no: string) => wvAnrLines(wvAnrMine([{ code: no, acronym: "SILTY", lead: true, org: "Silt Institute", lab: "L1", last: "Fewcombe", first: "Rae", orcid: iD }], { last: "Fewcombe", first: "Rae", orcids: [iD] }), []);
    const rows = (r: WvPpRecord) => wvPpGtRows(wvPpGrantCard(r, []), () => ({ shown: [], all: [] })).map((x) => x.group + " " + (x.title || x.no) + " " + x.why.k).sort();
    const swap = (r: WvPpRecord) => { wvPpAct(r, "orcid", W, "reject"); wvPpMerge(r, [id(R, "openalex")], DAY); wvPpAct(r, "orcid", R, "keep"); return r; };

    it("go with it also when the right iD stands beside it: ORCID's, the ANR's and OpenAlex's", () => {
        const r0 = rec();
        wvPpMerge(r0, [id(W, "orcid"), ...wvPpGrantsFromOrcid(funds(fund("Mud", "M-1")), page(W)), ...anr(W, "ANR-19-CE30-0001"), ...wvPpGrantsFromAwards(wvGhAwards(null, { results: [aw(1, W)] }, r0, []), [])], DAY);
        const r = again(r0);
        expect(rows(r)).to.deep.equal(["sure Award 1 lead", "sure Mud listed", "sure SILTY lead"]);
        swap(r);
        expect(wvPpIds(r, "orcid")).to.deep.equal([R]);
        expect(rows(r)).to.deep.equal([]);
        // Theirs, listed by the right one too.
        wvPpMerge(r, wvPpGrantsFromOrcid(funds(fund("Mud", "M-1")), page(R)), DAY);
        expect(rows(r)).to.deep.equal(["sure Mud listed"]);
    });

    it("of a record of before, once the right iD's answers are in, or by what its cache says", () => {
        const make = () => { const r = rec(); wvPpMerge(r, [id(W, "orcid"), ...wvPpGrantsFromOrcid(funds(fund("Mud", "M-1"), fund("Clay", "M-2")), page(W)), ...anr(W, "ANR-19-CE30-0001"), ...wvPpGrantsFromAwards(wvGhAwards(null, { results: [aw(1, W)] }, r, []), [])], DAY);
            for (const l of r.lines) if (l.fact === "grant") delete l.of; return swap(r); };
        const r = make();
        expect(rows(r)).to.have.length(4);
        wvPpMerge(r, wvPpGrantsFromOrcid(funds(fund("Clay", "M-2")), page(R)), DAY);
        wvPpIdGrantsLost(r, ["orcid"]);
        expect(rows(r)).to.deep.equal(["sure Award 1 lead", "sure Clay listed", "sure SILTY lead"]);
        wvPpIdGrantsLost(r, ["openalex", "anr"]);
        expect(rows(r)).to.deep.equal(["sure Clay listed"]);
        const c = make(), cache = (iD: string, ...g: unknown[]) => ({ raw: { orcid: { "orcid-identifier": { path: iD }, ...funds(...g) } } });
        expect(wvPpOldTaken(c, cache(R, fund("Clay", "M-2")))).to.equal(true);
        expect(rows(c)).to.deep.equal(["sure Award 1 lead", "sure Clay listed", "sure SILTY lead"]);
        expect(wvPpOldTaken(c, cache(R, fund("Clay", "M-2")))).to.equal(false);
        const w = make();
        wvPpOldTaken(w, cache(W, fund("Clay", "M-2"), fund("Mud", "M-1")));
        expect(rows(w)).to.deep.equal(["sure Award 1 lead", "sure SILTY lead"]);
    });

    it("one a profile of theirs holds too stays, and is no longer said to be led by them, also after a look-up without an iD", () => {
        const r = rec(line("openalex", "A1", "openalex", "suggested", { url: OA + "A1" }), id(W, "orcid"));
        const ask = (byOrcid: unknown) => wvPpMerge(r, wvPpGrantsFromAwards(wvGhAwards({ results: [aw(1, W, "A1", "A9")] }, byOrcid, r, []), []), DAY);
        ask({ results: [aw(1, W, "A1", "A9")] });
        expect(rows(r)).to.deep.equal(["sure Award 1 lead"]);
        wvPpAct(r, "orcid", W, "reject");
        expect(rows(r)).to.deep.equal(["probable Award 1 co"]);
        ask(null);
        expect(rows(again(r))).to.deep.equal(["probable Award 1 co"]);
    });

    it("led by them only according to a profile they rejected: the other one keeps it, as one of its investigators", () => {
        const r = rec(...["A1", "A2"].map((a) => line("openalex", a, "openalex", "suggested", { url: OA + a }))), g = aw(1, "", "A2", "A1");
        wvPpMerge(r, wvPpGrantsFromAwards(wvGhAwards({ results: [g] }, null, r, []), []), DAY);
        expect(rows(r)).to.deep.equal(["sure Award 1 lead"]);
        wvPpAct(r, "openalex", "A1", "reject");
        expect(rows(again(r))).to.deep.equal(["probable Award 1 co"]);
    });
    it("only an iD that no line holds any more is refused", () => {
        expect(wvPpOrcidOff([line("position", "Reader", "orcid", "rejected")])).to.deep.equal([]);
        const no = { ...id(W, "orcid"), status: "rejected" as const };
        expect(wvPpOrcidOff([no])).to.deep.equal([page(W)]);
        expect(wvPpOrcidOff([no, id(W, "me")])).to.deep.equal([]);
        const g = line("grant", "Mud", "openalex", "suggested", { grant: { by: "Mud Fund", iD: "only" } });
        expect([wvPpGrantLed([no, g], g), wvPpGrantLed([no, id(R, "me"), g], g)]).to.deep.equal([false, true]);
    });
    it("of a record of before: which iD found a grant is said only when the cache can tell", () => {
        const old = () => { const r = rec(); wvPpMerge(r, [id(W, "orcid"), ...wvPpGrantsFromOrcid(funds(fund("Mud", "M-1"), fund("Clay", "M-2")), page(W)), ...anr(W, "ANR-19-CE30-0001"), ...wvPpGrantsFromAwards(wvGhAwards(null, { results: [aw(1, W)] }, r, []), [])], DAY);
            for (const l of r.lines) if (l.fact === "grant") delete l.of; return r; };
        const cache = (iD: string, ...g: unknown[]) => ({ raw: { orcid: { "orcid-identifier": { path: iD }, ...funds(...g) } } });
        expect(wvPpOldTaken(old(), cache(W, fund("Mud", "M-1"))), "no iD rejected").to.equal(false);
        const b = swap(old());
        expect(wvPpOldTaken(b, { raw: {} }), "no ORCID record kept").to.equal(false);
        expect(rows(b)).to.have.length(4);
        const c = swap(old());
        wvPpOldTaken(c, cache(R, fund("Clay, renamed", "M-2")));
        expect(rows(c), "the right iD lists it, by its number").to.include("sure Clay listed");
        const d = old();
        wvPpAct(d, "orcid", W, "reject");
        wvPpOldTaken(d, cache(W, fund("Mud", "M-1"), fund("Clay", "M-2")));
        wvPpMerge(d, [id(R, "openalex")], DAY);
        wvPpAct(d, "orcid", R, "keep");
        expect(rows(d), "the only iD there was found them all").to.deep.equal([]);
    });
    it("only an undecided grant that does not say its iD", () => {
        const ls = [line("grant", "Mud", "orcid"), line("institution", "Silt Institute", "orcid"), line("grant", "Mud", "orcid", "chosen"), line("grant", "Mud", "orcid", "rejected"), line("grant", "Mud", "orcid", "confirmed", { of: [page(W)] })];
        expect(ls.map(wvPpIdGrantUnsaid)).to.deep.equal([true, false, false, false, false]);
    });
});

describe("facts141 -- the Grants tab", () => {
    it("a grant the user rejected stays rejected while a source of data is chosen or hidden", () => {
        const p: WvPpPaperGrant = { id: "G7", name: "Drops on mud", no: "K-7", by: "Mud Fund", n: 3, theirs: "holder" }, r = rec(line("openalex", "A1", "openalex"));
        wvPpGrantSay(r, p, "reject", DAY);
        for (const sel of [null, { inc: ["openalex"], exc: [] }, { inc: [], exc: ["wikidata"] }]) {
            expect(wvPpGrantCard(wvSfRec(r, sel), [p], r).probable, JSON.stringify(sel)).to.deep.equal([]);
        }
    });

    it("a grant ORCID lists without its number has the number another source gives", () => {
        const r = rec(line("grant", "Drops on mud", "orcid", "confirmed", { grant: { by: "Mud Fund" } }), line("grant", "Drops on mud", "openalex", "suggested", { grant: { by: "Mud Fund Ltd", no: "K-1" } }));
        const c = wvPpGrantCard(r, []).orcid;
        expect(c.map((x) => [x.by, x.no])).to.deep.equal([["Mud Fund", "K-1"]]);
    });

    it("400 grants held and 400 named in papers are matched without comparing each with each", () => {
        const r = rec(...Array.from({ length: 400 }, (_x, i) => line("grant", "Étude of held mud number " + i, "openalex", "suggested", { grant: { by: "Mud Fund", no: "H-" + i } })));
        const named = Array.from({ length: 400 }, (_x, i): WvPpPaperGrant => ({ id: "G" + i, name: i % 40 ? "Étude of named mud number " + i : "Etude of held mud number " + i, no: i % 40 ? "N-" + i : "", by: "Mud Fund", n: 1 }));
        // Counted, not timed: how often a text is taken apart to be compared.
        const was = String.prototype.normalize;
        let n = 0;
        String.prototype.normalize = function (this: string, f?: string) { n++; return was.call(this, f as "NFC"); };
        let c;
        try { c = wvPpGrantCard(r, named); } finally { String.prototype.normalize = was; }
        expect([c.openalex.length, c.papers.length, c.openalex.filter((x) => x.papers).length]).to.deep.equal([400, 390, 10]);
        expect(n).to.be.below(8000);
    });
});

describe("lib/people-record -- the lines of one linked person", () => {
    const X = "0000-0002-1825-0097", Y = "0000-0000-0007-1010";
    const ln = (value: string, source: WvPpLine["source"], ref: WvPpLine["ref"]): WvPpLine => ({ fact: "link.advisor", value, source, status: "suggested", ref });
    const shown = (...ls: WvPpLine[]) => wvPpShown(rec(...ls), "link.advisor").length;
    it("one person in every order: by the name with one line, by the id with another", () => {
        const a = ln("Dorvin Lostrel", "thesesfr", { idref: "12345678X" }), b = ln("Dorvin Lostrel", "wikidata", { orcid: X }), c = ln("D. Lostrel", "me", { orcid: X });
        for (const o of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) expect(shown(...o), o.map((l) => l.source).join(" ")).to.equal(1);
    });
    it("two people of one name, told apart by their ids, are not joined through a line without one", () => {
        const a = ln("Dorvin Lostrel", "orcid", { orcid: X }), b = ln("Dorvin Lostrel", "wikidata", { orcid: Y }), c = ln("Dorvin Lostrel", "me", {});
        for (const o of [[a, b, c], [b, a, c]]) expect(shown(...o)).to.equal(2);
    });
});

describe("lib/people-sources -- a doctorate on ORCID", () => {
    it("a post-doctoral or pre-doctoral stay is none", () => {
        for (const role of ["Post-doctoral training", "Post doctoral fellow", "Post-doctorat", "Pre-doctoral stay", "Stage pré-doctoral", "Prédoctoral", "Postdoctoral", "Post-PhD fellow"]) expect(wvPpOrcidIsPhd(role), role).to.equal(false);
        for (const role of ["PhD", "Ph.D.", "Doctorat", "DPhil", "Dr. rer. nat.", "Thèse de doctorat", "PhD and post-doctoral training", "Doctoral degree"]) expect(wvPpOrcidIsPhd(role), role).to.equal(true);
    });
    it("ORCID's PhD: its place, its country, its year, once; another degree is none", () => {
        const msc = phd("Reed School", 1998, 2000, "NO");
        msc.summaries[0]["education-summary"]["role-title"] = "MSc";
        const got = wvPpFromOrcid(orcid([], [msc, phd("Peat University", 2000, 2004), phd("Peat University", 2000, 2004)]), W);
        expect(got.filter((l) => l.fact.startsWith("phd.")).map((l) => [l.fact, l.value])).to.deep.equal([["phd.institution", "Peat University"], ["phd.country", "SE"], ["phd.year", "2004"]]);
    });
    it("wvPpYears()", () => {
        expect([wvPpYears(2012, 2018), wvPpYears(2013, 2013), wvPpYears(2013, null), wvPpYears(null, 2013), wvPpYears(null, null), wvPpYears(2015, null, true), wvPpYears(null, null, true)])
            .to.deep.equal(["2012–2018", "2013", "2013", "2013", "", "2015–", ""]);
    });

    it("two posts in one place written two ways: one institution, one country, said to be there once; a post without a start has no years", () => {
        const got = wvPpFromOrcid(orcid([job("silt institute", 2009, null), job("Far Hall", null, null, "NO"), job("Silt Institute", 2015, null)]), W);
        expect(got.filter((l) => l.fact === "institution" || l.fact === "country").map((l) => [l.fact, l.value, l.years, l.at])).to.deep.equal([
            ["institution", "Silt Institute", "2015–", undefined], ["country", "SE", undefined, ["Silt Institute"]],
            ["institution", "Far Hall", undefined, undefined], ["country", "NO", undefined, ["Far Hall"]]]);
    });
    it("an institution keeps the ROR id ORCID gives", () => {
        const g = job("Silt Institute", 2011, null);
        g.summaries[0]["employment-summary"].organization["disambiguated-organization"] = { "disambiguated-organization-identifier": "https://ror.org/01abcde23", "disambiguation-source": "ROR" } as never;
        expect(JSON.stringify(wvPpFromOrcid(orcid([g]), W).find((l) => l.fact === "institution")!.ref)).to.include("01abcde23");
    });
});
