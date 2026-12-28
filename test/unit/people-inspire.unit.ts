import { expect } from "chai";
import { wvPpFromInspire, wvPpInspireCareer, wvPpInspireFills, wvPpInspireKept, wvPpInspireUrl } from "../../src/lib/people-inspire";
import { wvPpInspireNearest, wvPpInspireSame } from "../../src/lib/people-org";
import { WvPpLine, wvPpNewRecord, wvPpNormalizeRecord } from "../../src/lib/people-record";
import { wvPpPlaceRows, wvPpPlaces, wvPpPlacesOf } from "../../src/lib/people-places";
import { wvPpStoreDoc } from "../../src/lib/people-store";

// The shape of an answer of inspirehep.net/api/authors (read 2026-12-22); the people are invented.
const ORCID = "0000-0002-1825-0097", OTHER = "0000-0000-0007-1010";
const ids = (orcid: string, bai: string) => [{ schema: "ORCID", value: orcid }, { schema: "INSPIRE BAI", value: bai }, { schema: "INSPIRE ID", value: "INSPIRE-00000001" }];
const meta = (over: Record<string, unknown> = {}) => ({
    name: { value: "Orme, Ada B.", preferred_name: "Ada B. Orme", native_names: ["オーム・エイダ"] }, control_number: 1000001,
    ids: [...ids(ORCID, "A.B.Orme.1"), { schema: "GOOGLESCHOLAR", value: "AbCdEfGhIjKL" }, { schema: "SPIRES", value: "HEPNAMES-1" }],
    positions: [
        { institution: "Example U., Physics Dept.", rank: "SENIOR", start_date: "2004-09", current: true },
        { institution: "Sample Inst.", rank: "POSTDOC", start_date: "2000", end_date: "2004", current: false },
        { institution: "Old Town U.", rank: "PHD", start_date: "1996", end_date: "2000-06" },
        { institution: "Old Town U.", rank: "UNDERGRADUATE", start_date: "1992", end_date: "1996" },
    ],
    advisors: [{ name: "Vale, Otto", degree_type: "phd", record: { $ref: "https://inspirehep.net/api/authors/1000002" } }, { name: "Reed, Mia", degree_type: "other" }],
    urls: [{ value: "https://ada.example.org/" }], ...over,
});
const answer = (...ms: unknown[]) => ({ hits: { total: ms.length, hits: ms.map((m) => ({ metadata: m })) } });
const val = (ls: WvPpLine[], fact: string) => ls.filter((l) => l.fact === fact).map((l) => l.value);

describe("lib/people-inspire: INSPIRE's author record", () => {
    it("is asked for by an iD, with the fields used alone: no e-mail address, no date of birth", () => {
        const u = new URL(wvPpInspireUrl(ORCID));
        expect(u.origin + u.pathname).to.equal("https://inspirehep.net/api/authors");
        expect(u.searchParams.get("q")).to.equal("ids.value:" + ORCID);
        const f = (u.searchParams.get("fields") || "").split(",");
        expect(f).to.include.members(["name", "ids", "positions.institution", "advisors.name"]);
        expect(f.some((x) => /mail|birth|death|^positions$|^advisors$|contact/i.test(x))).to.equal(false);
        expect(u.searchParams.get("size")).to.equal("2");
    });
    it("a record that brings an e-mail address, an abstract or keywords all the same: none is kept", () => {
        const at = "ada" + "@" + "example.org";
        const got = wvPpInspireKept(answer(meta({ email_addresses: [{ value: at, current: true }], abstracts: [{ value: "Drops." }], keywords: [{ value: "drops" }],
            urls: [{ value: "mailto:" + at }, { value: "https://ada.example.org/" }], positions: [{ institution: "Example U.", rank: "SENIOR", current: true, emails: [at], old_emails: [at] }] })));
        const s = JSON.stringify(got);
        expect(s).to.not.match(/@|mail|abstract|keyword/i);
        expect(val(wvPpFromInspire(got, { orcid: ORCID }), "web")).to.deep.equal(["https://ada.example.org/"]);
        expect(val(wvPpFromInspire(got, { orcid: ORCID }), "institution")).to.deep.equal(["Example U."]);
        // Nothing to leave out: as it came.
        expect(wvPpInspireKept(answer(meta()))).to.deep.equal(answer(meta()));
        expect(wvPpInspireKept(null)).to.equal(null);
    });
    it("gives the ids, the PhD, the post held now, the advisor and the page, all suggested", () => {
        const ls = wvPpFromInspire(answer(meta()), { orcid: ORCID });
        expect(val(ls, "inspire")).to.deep.equal(["A.B.Orme.1"]);
        expect(val(ls, "orcid")).to.deep.equal([ORCID]);
        expect(val(ls, "scholar")).to.deep.equal(["AbCdEfGhIjKL"]);
        expect(val(ls, "phd.institution")).to.deep.equal(["Old Town U."]);
        expect(val(ls, "phd.year")).to.deep.equal(["2000"]);
        expect(ls.filter((l) => l.fact === "institution").map((l) => [l.value, l.years])).to.deep.equal([["Example U., Physics Dept.", "2004–"]]);
        expect(val(ls, "web")).to.deep.equal(["https://ada.example.org/"]);
        expect(ls.every((l) => l.source === "inspire" && l.status === "suggested" && l.url === "https://inspirehep.net/authors/1000001")).to.equal(true);
    });
    it("names the PhD advisor in the usual order, with their page there; never one it does not call so, nor one it hides", () => {
        const one = wvPpFromInspire(answer(meta()), { orcid: ORCID }).filter((l) => l.fact === "link.advisor");
        expect(one.map((l) => [l.value, l.page])).to.deep.equal([["Otto Vale", "https://inspirehep.net/authors/1000002"]]);
        expect(val(wvPpFromInspire(answer(meta({ advisors: [{ name: "Vale, Otto", degree_type: "phd", hidden: true }] })), { orcid: ORCID }), "link.advisor")).to.deep.equal([]);
        expect(val(wvPpFromInspire(answer(meta({ advisors: [{ name: "Stonnel, Ira, Jr.", degree_type: "phd" }] })), { orcid: ORCID }), "link.advisor")).to.deep.equal(["Ira Stonnel Jr."]);
        expect(val(wvPpFromInspire(answer(meta({ advisors: [{ name: "奎, 艾达", degree_type: "phd" }] })), { orcid: ORCID }), "link.advisor"), "in characters: the family name first").to.deep.equal(["奎艾达"]);
    });
    it("gives the name in its own characters", () => {
        expect(val(wvPpFromInspire(answer(meta()), { orcid: ORCID }), "name.other")).to.include("オーム・エイダ");
    });
    it("counts only the record that carries the very iD", () => {
        expect(wvPpFromInspire(answer(meta({ ids: ids(OTHER, "A.B.Orme.1") })), { orcid: ORCID })).to.deep.equal([]);
        expect(wvPpFromInspire(answer(meta(), meta({ ids: ids(ORCID, "Z.Other.1") })), { orcid: ORCID }), "two records with one iD: nobody knows which").to.deep.equal([]);
        expect(val(wvPpFromInspire(answer(meta({ ids: [{ schema: "INSPIRE BAI", value: "A.B.Orme.1" }] })), { bai: "a.b.orme.1", orcid: ORCID }), "inspire"), "by the id the user kept").to.deep.equal(["A.B.Orme.1"]);
        expect(wvPpFromInspire(answer(meta({ ids: ids(OTHER, "A.B.Orme.1") })), { bai: "A.B.Orme.1", orcid: ORCID }), "it says another ORCID iD").to.deep.equal([]);
        expect(wvPpFromInspire(answer(meta()), { orcid: ORCID, not: ["A.B.Orme.1"] }), "the user said it is not them").to.deep.equal([]);
    });
    it("reads nothing into an answer of another shape", () => {
        for (const x of [null, {}, { hits: 3 }, { hits: { hits: [null, {}, { metadata: { ids: "x" } }] } }]) expect(wvPpFromInspire(x, { orcid: ORCID })).to.deep.equal([]);
    });
    it("its short names of institutions fill a gap, they never stand beside another source's", () => {
        const ls = wvPpFromInspire(answer(meta()), { orcid: ORCID });
        const had: WvPpLine[] = [{ fact: "institution", value: "Example University", source: "orcid", status: "confirmed" }];
        expect(val(wvPpInspireFills(ls, had), "institution")).to.deep.equal([]);
        expect(val(wvPpInspireFills(ls, had), "phd.institution")).to.deep.equal(["Old Town U."]);
        expect(val(wvPpInspireFills(ls, had), "phd.year")).to.deep.equal(["2000"]);
        expect(val(wvPpInspireFills(ls, [{ ...had[0], status: "rejected" }]), "institution"), "one the user removed fills nothing").to.deep.equal(["Example U., Physics Dept."]);
        expect(val(wvPpInspireFills(ls, [{ ...had[0], source: "inspire" }]), "institution"), "its own of last time").to.deep.equal(["Example U., Physics Dept."]);
    });
    it("a career: the posts, then the PhD; no studies before it", () => {
        expect(wvPpInspireCareer(answer(meta()), { orcid: ORCID })).to.deep.equal([
            { name: "Example U., Physics Dept.", role: "Senior", phd: false, from: 2004, to: null, now: true },
            { name: "Sample Inst.", role: "Postdoc", phd: false, from: 2000, to: 2004, now: false },
            { name: "Old Town U.", role: "", phd: true, from: 1996, to: 2000, now: false },
        ]);
        expect(wvPpInspireCareer(answer(meta({ positions: [{ institution: "Sample Inst.", start_date: "1990" }] })), { orcid: ORCID })[0], "no end and not said current: not said to run").to.include({ role: "", from: 1990, to: null, now: false });
    });
    it("knows its short names again in OpenAlex's long ones", () => {
        const same = (a: string, b: string) => wvPpInspireSame(a, b);
        expect(same("Cambridge U., DAMTP", "University of Cambridge")).to.equal(true);
        expect(same("Weizmann Inst.", "Weizmann Institute of Science")).to.equal(true);
        expect(same("Princeton, Inst. Advanced Study", "Institute for Advanced Study")).to.equal(true);
        expect(same("Princeton, Inst. Advanced Study", "Princeton University")).to.equal(false);
        expect(same("Fjord, Inst. Phys.", "Institute of Physics"), "a name that names nothing without its town").to.equal(false);
        expect(same("Fjord, Inst. Marine Mud", "Institute of Marine Mud"), "the town before").to.equal(true);
        expect(same("Marine Mud Inst., Fjord", "Marine Mud Institute"), "the town after").to.equal(true);
        expect(same("Marine Mud Institute", "Marine Mud Institute, Fjord"), "said by the other source, it may be a branch").to.equal(false);
        expect(same("Fjord, Ecole Polytechnique", "École Polytechnique"), "a school elsewhere").to.equal(false);
        expect(same("Ecole Polytechnique, Fjord", "École Polytechnique"), "the same, the town after").to.equal(false);
        expect(same("Fjord, Marine U.", "Marine University"), "a university elsewhere").to.equal(false);
        expect(same("Fjord U., Inst. Marine Mud", "Institute of Marine Mud"), "a university's own is no town").to.equal(false);
        expect(same("Tel Aviv U.", "University of Haifa")).to.equal(false);
        expect(same("Example U.", "University")).to.equal(false);
    });
    // Review 12271328-1, I1: a word left over can name another university.
    const pairs: Array<[string, string, boolean, string]> = [
        ["Fjord State U.", "University of Fjord", false, "the state's"],
        ["Fjord U.", "Fjord State University", false, "the same, the other way"],
        ["Fjord Tech. U.", "University of Fjord", false, "the technical one"],
        ["Fjord U.", "Fjord University of Technology", false, "the same, the other way"],
        ["Fjord U.", "University of Fjord at Dune", false, "a campus"],
        ["Fjord U.", "University of Fjord, Dune", false, "a campus after a comma"],
        ["Fjord U., Dune", "University of Fjord", false, "a campus INSPIRE names"],
        ["Fjord U.", "Fjord Medical University", false, "a university of one subject"],
        ["Fjord U.", "Fjord University of Science", false, "the same"],
        ["Fjord Inst.", "Fjord Institute of Technology", false, "an institute of technology"],
        ["Fjord Inst. Tech.", "Fjord Institute of Technology Dune", false, "and its campus"],
        ["Fjord Inst. Tech.", "Fjord Institute of Fashion Technology", false, "one of another subject"],
        ["Fjord Acad. Sci.", "Fjord Academy of Agricultural Sciences", false, "an academy of one subject"],
        ["Fjord Inst.", "State Institute of Fjord", false, "the state's institute"],
        ["Fjord U.", "University of Fjord", true, "the university"],
        ["Fjord U., Dune", "University of Fjord at Dune", true, "the campus by name"],
        ["Fjord State U.", "Fjord State University", true, "the state's by name"],
        ["Fjord U., DAMTP", "University of Fjord", true, "a department's letters"],
        ["Fjord U., Phys. Dept.", "University of Fjord", true, "a department"],
        ["Fjord U., Math. Inst.", "University of Fjord", true, "an institute of the university"],
        ["Fjord U., Dune, Phys. Dept.", "University of Fjord at Dune", true, "a campus and a department"],
        ["Dune Inst.", "Dune Institute of Science", true, "an institute's longer name"],
        // The second reader's, 27 December: names without "U.".
        ["Ecole Polytechnique", "École Polytechnique Fédérale de Fjord", false, "another school with a longer name"],
        ["Ecole Normale Superieure", "École Normale Supérieure de Fjord", false, "the same"],
        ["Fjord, Max Planck Inst.", "Max Planck Institute for Astronomy, Fjord", false, "one of several in a town"],
        ["Max Planck Inst.", "Max Planck Institute for Marine Mud", false, "one of many"],
        ["Fjord, Inst. Phys.", "Institute of High Energy Physics, Fjord", false, "an institute of one part of it"],
        ["Fjord, Inst. Phys.", "Institute of Theoretical Physics, Fjord", false, "the same"],
        ["Fjord A-M", "Fjord A&M University-Mosstown", false, "a campus"],
        ["Fjord Inst.", "Fjord Polytechnic Institute", false, "a polytechnic one"],
        ["Fjord Inst.", "Fjord Institute of Art", false, "one of one subject"],
        ["Fjord Inst.", "Fjord Institute, Mosstown University", false, "another university's"],
        ["INFN, Fjord", "University of Fjord and INFN, Fjord", false, "two together"],
        ["Fjord Polytechnic", "Fjord Polytechnic University at Mosstown", false, "a campus"],
        ["Fjord U.", "University of Fjord, Southwestern Medical Center", false, "a medical campus"],
        ["Fjord U.", "University of Fjord, School of Medicine at Mosstown", false, "the same"],
        ["Fjord U.", "University of Fjord, Institute of Technology", false, "an institute of technology"],
        ["Fjord U.", "University of Fjord, UFMT", false, "a campus's letters"],
        ["Fjord, Inst. Phys.", "Institute of Physics, Fjord", true, "word for word"],
        ["Fjord A-M", "Fjord A&M University", true, "a university without the word"],
        ["Fjord Tech", "Fjord Institute of Technology", true, "an institute without the word"],
        ["Fjord Tech", "Fjord Tech University", true, "the same"],
        ["Fjord U.", "University of Fjord (UF)", true, "its own letters in brackets"],
        ["Fjord U., Mosstown", "University of Fjord Mosstown-Valley", true, "half of the campus's name"],
        ["Fjord U.", "University of Fjord Department of Physics", true, "a department without a comma"],
        ["Fjord Inst. Tech., Phys. Dept.", "Fjord Institute of Technology", true, "a department of an institute"],
        ["Fjord, Tech. U.", "Technical University of Fjord", true, "the technical one by name"],
        ["Fjord Acad. Sci.", "Fjord Academy of Sciences", true, "an academy"],
        // The next reader's, the same day.
        ["Fjord U., VII", "Fjord University XIII", false, "two numbers"],
        ["Fjord U., VII", "University of Fjord", false, "a number is no department"],
        ["Fjord, Inst. Math.", "Institute of Mathematical Sciences, Fjord", false, "another institute's longer name"],
        ["Fjord, Inst. Phys.", "National Institute of Physics, Fjord", false, "the nation's"],
        ["Fjord U., Astrophys.", "University of Fjord", true, "a department"],
        ["Fjord U., Cosmology", "University of Fjord", true, "another"],
        ["Fjord U., Mech. Aerosp.", "University of Fjord", true, "a third"],
    ];
    for (const [a, b, want, why] of pairs) it(a + " / " + b + ": " + (want ? "one place" : "two") + ", " + why, () => { expect([wvPpInspireSame(a, b), wvPpInspireSame(b, a)]).to.deep.equal([want, want]); });

    it("one word says too little to know a long name by", () => { expect(wvPpInspireSame("Harbor", "Harbor College")).to.equal(false); });
});

describe("lib/people-places: INSPIRE's career in the history", () => {
    const post = (name: string, from: number | null, to: number | null, over: object = {}) => ({ name, role: "Senior", phd: false, from, to, now: to === null, ...over });
    const papers = (...at: Array<[string, string, number[]]>) => [{ affiliations: at.map(([id, display_name, years]) => ({ institution: { id: "https://openalex.org/" + id, display_name, country_code: "NO" }, years })) }];
    const seen = (ps: ReturnType<typeof wvPpPlaces>) => ps.map((p) => [p.name, p.source, p.country, p.runs, p.inPapers, p.phd]);
    const orcid = { "activities-summary": { employments: { "affiliation-group": [{ summaries: [{ "employment-summary": { organization: { name: "Silt Institute" }, "start-date": { year: { value: "2001" } } } }] }] } } };

    it("dates the places of who lists no post on ORCID; OpenAlex's long name and country where it is the same place", () => {
        const ps = wvPpPlaces({ inspire: [post("Fjord U.", 2011, null), post("Dune Inst.", 2007, 2011), post("Old Town U.", 2003, 2007, { phd: true, role: "" })], openalex: papers(["I1", "University of Fjord", [2012, 2013]], ["I2", "Harbor College", [2009, 2010]]), thisYear: 2026 });
        expect(seen(ps)).to.deep.equal([["University of Fjord", "inspire", "NO", [[2011, null]], false, false], ["Dune Inst.", "inspire", "", [[2007, 2011]], false, false],
            ["Harbor College", "openalex", "NO", [[2009, 2010]], true, false], ["Old Town U.", "inspire", "", [[2003, 2007]], false, true]]);
        expect(ps[0].seen, "the papers' years are still told in the tooltip").to.deep.equal([[2012, 2013]]);
    });
    // Review 12271328-1, I1.
    for (const turned of [false, true]) it("each post at its own university, whichever OpenAlex names first" + (turned ? " (the other order)" : ""), () => {
        const two: Array<[string, string, number[]]> = [["I1", "University of Fjord", [2008, 2012]], ["I2", "Fjord State University", [2015, 2020]]];
        const ps = wvPpPlaces({ inspire: [post("Fjord State U.", 2015, null), post("Fjord U.", 2008, 2012)], openalex: papers(...(turned ? two.reverse() : two)), thisYear: 2026 });
        expect(ps.map((p) => [p.name, p.runs]).sort()).to.deep.equal([["Fjord State University", [[2015, null]]], ["University of Fjord", [[2008, 2012]]]]);
    });
    it("the nearest name wins; two as near: no guess, INSPIRE's is a line of its own", () => {
        const at = (...names: string[]) => wvPpPlaces({ inspire: [post("Dune Inst.", 2015, null)], openalex: papers(...names.map((n, i): [string, string, number[]] => ["I" + i, n, [2015]])), thisYear: 2026 }).filter((p) => p.source === "inspire").map((p) => p.name);
        expect(at("Dune Institute of Science", "Dune Institute")).to.deep.equal(["Dune Institute"]);
        expect(at("Dune Institute of Sand and Science", "Dune Institute"), "the exact one, whatever else is there").to.deep.equal(["Dune Institute"]);
        expect(at("Dune Institute of Sand and Science", "Dune Institute of Science"), "neither word for word").to.deep.equal(["Dune Inst."]);
        expect(at("Dune Institute of Science", "Dune Institute of Music")).to.deep.equal(["Dune Inst."]);
        const town = (...ns: string[]) => wvPpPlaces({ inspire: [post("Fjord U., Dune", 2015, null)], openalex: papers(...ns.map((n, i): [string, string, number[]] => ["I" + i, n, [2015]])), thisYear: 2026 }).filter((p) => p.source === "inspire").map((p) => p.name);
        expect(town("University of Fjord", "University of Fjord at Dune"), "the campus by name before the town left over").to.deep.equal(["University of Fjord at Dune"]);
    });
    it("of two that differ by a department alone, the one of the very words, whichever is first", () => {
        for (const ns of [["University of Fjord School of Medicine", "University of Fjord"], ["University of Fjord", "University of Fjord School of Medicine"]]) expect(wvPpInspireNearest("Fjord U.", ns.map((name) => ({ name }))).map((p) => p.name)).to.deep.equal(["University of Fjord"]);
        expect(wvPpInspireNearest("Fjord U., Phys. Dept.", [{ name: "University of Fjord" }]).length).to.equal(1);
    });
    it("a very long run of spaces is read at once", () => { const t = Date.now(); wvPpInspireSame("Fjord" + " ".repeat(200000) + "U.", "University of Fjord"); expect(Date.now() - t).to.be.lessThan(1000); });
    it("a place with too few papers is vouched for by its own name on INSPIRE, not by a near-namesake's", () => {
        const few = (name: string) => wvPpPlaces({ orcid, inspire: [post(name, 2015, 2016)], openalex: papers(["I1", "University of Fjord", [2015]], ["I2", "Fjord State University", [2015]]), thisYear: 2026 }).filter((p) => p.source === "openalex" && !p.few).map((p) => p.name);
        expect(few("Fjord U.")).to.deep.equal(["University of Fjord"]);
        expect(few("Fjord State U.")).to.deep.equal(["Fjord State University"]);
        expect(few("Harbor Coll.")).to.deep.equal([]);
    });
    it("one post on ORCID is enough: the researcher's own word, INSPIRE's career is left out", () => {
        expect(wvPpPlaces({ orcid, inspire: [post("Fjord U.", 2011, null)] }).map((p) => p.name)).to.deep.equal(["Silt Institute"]);
    });
    it("read from the look-up's answer when it is still theirs; its short name in Institution is the same line", () => {
        const r = wvPpNewRecord("Orme", "Ada", "2026-12-22");
        const L = (fact: string, value: string, status: WvPpLine["status"] = "suggested"): WvPpLine => ({ fact, value, source: "inspire", status });
        r.lines = [L("orcid", ORCID), L("institution", "Example U., Physics Dept.")];
        const cache = { raw: { inspire: answer(meta()), openalex: {} } };
        const ps = wvPpPlacesOf(r, cache, 2026);
        expect(ps.map((p) => p.name)).to.deep.equal(["Example U., Physics Dept.", "Sample Inst.", "Old Town U."]);
        expect(wvPpPlaceRows(r, ps).map((x) => [x.kind, x.name])).to.deep.equal([["place", "Example U., Physics Dept."], ["place", "Sample Inst."], ["place", "Old Town U."]]);
        r.lines[0].status = "rejected";
        expect(wvPpPlacesOf(r, cache, 2026)).to.deep.equal([]);
    });
    it("the user's word on a value of INSPIRE's is format 7, and reads back whole; what it gave alone is not", () => {
        const doc = (status: WvPpLine["status"]) => { const r = wvPpNewRecord("Orme", "Ada", "2026-12-22"); r.lines = [{ fact: "phd.year", value: "2000", source: "inspire", status }]; return wvPpStoreDoc([r], null); };
        expect([doc("suggested").v, doc("chosen").v, doc("rejected").v]).to.deep.equal([1, 7, 7]);
        expect(wvPpNormalizeRecord(JSON.parse(JSON.stringify(doc("chosen").people[0])))!.lines).to.deep.equal(doc("chosen").people[0].lines);
    });
    it("another person's id, a rejected neighbour, an ended post, other schemes and addresses", () => {
        const get = (over: object, by: object = { orcid: ORCID }) => wvPpFromInspire(answer(meta(over as Record<string, unknown>)), by);
        expect(get({ ids: [{ schema: "INSPIRE BAI", value: "Z.Other.1" }] }, { bai: "A.B.Orme.1" })).to.deep.equal([]);
        expect(val(get({}, { orcid: ORCID, not: ["Z.Other.1"] }), "inspire")).to.deep.equal(["A.B.Orme.1"]);
        expect(val(get({ positions: [{ institution: "Old Town U.", rank: "PHD", current: true }, { institution: "Sample Inst.", end_date: "2004" }] }), "institution")).to.deep.equal([]);
        expect(val(get({ ids: [...ids(ORCID, "A.B.Orme.1"), { schema: "GOOGLESCHOLAR", value: "AbCdEfGhIjKL" }, { schema: "SPIRES", value: "HEPNAMES-123" }] }), "scholar")).to.deep.equal(["AbCdEfGhIjKL"]);
        const u = get({ urls: ["javascript:alert(1)", "https://ada.example.org/", "https://ada.example.org/", "https://www.researchgate.net/profile/Ada-Orme"].map((value) => ({ value })) });
        expect([val(u, "web"), val(u, "researchgate")]).to.deep.equal([["https://ada.example.org/"], ["Ada-Orme"]]);
        expect(get({ ids: [{ schema: "ORCID", value: ORCID }] }).every((l) => l.value !== "")).to.equal(true);
        const kept: WvPpLine[] = [{ fact: "institution", value: "Example U.", source: "inspire", status: "chosen" }, { fact: "phd.year", value: "2000", source: "inspire", status: "suggested" }];
        expect(wvPpInspireFills(kept, kept.map((l) => ({ ...l, source: "orcid" as const })))).to.deep.equal(kept);
    });
    it("the career is read with INSPIRE's id on the record, and by that id alone once the user kept it", () => {
        const L = (fact: string, value: string, status: WvPpLine["status"] = "suggested"): WvPpLine => ({ fact, value, source: "inspire", status });
        const names = (m: Record<string, unknown>, status: WvPpLine["status"]) => {
            const r = wvPpNewRecord("Orme", "Ada", "2026-12-22");
            r.lines = [L("orcid", ORCID), L("inspire", "A.B.Orme.1", status)];
            return wvPpPlacesOf(r, { raw: { inspire: answer(m), openalex: {} } }, 2026).map((p) => p.name);
        };
        const all = ["Example U., Physics Dept.", "Sample Inst.", "Old Town U."];
        expect(names(meta(), "suggested")).to.deep.equal(all);
        expect(names(meta({ ids: [{ schema: "INSPIRE BAI", value: "A.B.Orme.1" }] }), "chosen")).to.deep.equal(all);
    });
    it("its short name in Institution is the line of OpenAlex's long one", () => {
        const r = wvPpNewRecord("Orme", "Ada", "2026-12-22");
        r.lines = [{ fact: "institution", value: "Fjord U.", source: "inspire", status: "suggested" }];
        const ps = wvPpPlaces({ inspire: [post("Fjord U.", 2011, null)], openalex: papers(["I1", "University of Fjord", [2012, 2013]]) });
        expect(wvPpPlaceRows(r, ps).map((x) => [x.kind, x.name])).to.deep.equal([["place", "University of Fjord"]]);
    });
});
