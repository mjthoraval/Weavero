// Whose grant is it, told by the papers that name it (nsfc140; MJT 2026-12-22 22:47: "They are also in my papers
// acknowledgements"). Invented people; the shapes are OpenAlex's.
import { expect } from "chai";
import { WV_GH_MAX, WvGhFact, wvGhAsk, wvGhAwards, wvGhBatches, wvGhCarry, wvGhFacts, wvGhOf, wvGhRead, wvGhSays } from "../../src/lib/people-holder";
import { wvPpGrantCard, wvPpGrantSay, wvPpGrantsFromAwards } from "../../src/lib/people-grants";
import { wvPpAct, wvPpMerge, wvPpNewRecord, wvPpNormalizeRecord } from "../../src/lib/people-record";

type Au = [id: string, name: string, pos?: string, raw?: string];
const work = (id: string, awards: string[], ...au: Au[]) => ({ id: "https://openalex.org/" + id, awards: awards.map((g) => ({ id: "https://openalex.org/" + g })),
    authorships: au.map(([a, name, pos, raw]) => ({ author: { id: a ? "https://openalex.org/" + a : null, display_name: name, orcid: null }, raw_author_name: raw || name, author_position: pos || "middle", is_corresponding: false })) });
const RAE = { last: "Fewcombe", first: "Rae", ids: ["A1"] };
const page = (...results: object[]) => [{ results }];
const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_x, i) => f(i));

describe("lib/people-holder", () => {
    it("signs all of its papers, last on them, the others few: probable", () => {
        const h = wvGhOf(page(...times(6, (i) => work("W" + i, ["G1"], ["A" + (10 + i), "Student Number" + "abcdef"[i]], ["A1", "Rae Fewcombe", "last"]))), "G1", RAE)!;
        expect(h).to.deep.equal({ n: 6, of: 6, next: 1, lead: 6 });
        expect(wvGhSays(h)).to.equal(true);
    });

    it("two profiles of one name are one person, theirs and a co-author's alike", () => {
        const mine = wvGhOf(page(...times(6, (i) => work("W" + i, ["G1"], [i % 2 ? "A1" : "A2", "Rae Fewcombe", "last"], ["A" + (10 + i), "Student Number" + "abcdef"[i]]))), "G1", RAE)!;
        expect([mine.n, mine.of]).to.deep.equal([6, 6]);
        const other = wvGhOf(page(...times(6, (i) => work("W" + i, ["G1"], ["A1", "Rae Fewcombe"], [i % 2 ? "A7" : "A8", "Otto Quarrel", "last"]))), "G1", RAE)!;
        expect(other.next).to.equal(6);
        expect(wvGhSays(other)).to.equal(false);
    });

    it("another form of their name, in characters too, is them; a bare initial is nobody sure", () => {
        const who = { last: "Quillfeather", first: "Ada", forms: ["奎艾达"], ids: ["A1"] };
        const h = wvGhOf(page(work("W1", ["G1"], ["A5", "艾达 奎", "last", "奎艾达"]), work("W2", ["G1"], ["A6", "Ada Quillfeather", "last"]), work("W3", ["G1"], ["A9", "A. Quillfeather", "last"])), "G1", who)!;
        expect([h.n, h.of]).to.deep.equal([2, 3]);
    });

    it("a profile that carries their ORCID iD is them, whatever name it has; with another iD, not", () => {
        const ME = "0000-0002-1825-0097", OTHER = "0000-0000-0007-1010";
        const h = (iD: string, orcid?: string) => wvGhOf(page(...times(3, (i) => { const w = work("W" + i, ["G1"], ["A9", "R. Fewcombe", "last"]); Object.assign(w.authorships[0].author, { orcid: "https://orcid.org/" + iD }); return w; })), "G1", { ...RAE, orcid });
        expect(h(ME, ME)).to.deep.equal({ n: 3, of: 3, next: 0, lead: 3 });
        for (const x of [h(OTHER, ME), h(ME)]) expect(x).to.deep.equal({ n: 0, of: 3, next: 3, lead: 0 });
    });

    it("a student signs as much, or more: the papers' as today", () => {
        const close = wvGhOf(page(...times(5, (i) => work("W" + i, ["G1"], ["A1", "Rae Fewcombe", "last"], ...(i < 4 ? [["A3", "Clara Ziegenhals", "first"] as Au] : [])))), "G1", RAE)!;
        expect([close, wvGhSays(close)]).to.deep.equal([{ n: 5, of: 5, next: 4, lead: 5 }, false]);
        const less = wvGhOf(page(...times(5, (i) => work("W" + i, ["G1"], ["A3", "Clara Ziegenhals", "last"], ...(i < 4 ? [["A1", "Rae Fewcombe"] as Au] : [])))), "G1", RAE)!;
        expect(wvGhSays(less)).to.equal(false);
    });

    it("never last nor corresponding: not probable", () => {
        expect(wvGhSays({ n: 10, of: 10, next: 2, lead: 4 })).to.equal(false);
        expect(wvGhSays({ n: 10, of: 10, next: 2, lead: 5 })).to.equal(true);
        const w = work("W1", ["G1"], ["A1", "Rae Fewcombe", "first"]);
        w.authorships[0].is_corresponding = true;
        expect(wvGhOf(page(w), "G1", RAE)!.lead).to.equal(1);
    });

    it("the thresholds, at their edges: 3 papers, 80 %, 40 points ahead", () => {
        expect(wvGhSays({ n: 2, of: 2, next: 0, lead: 2 })).to.equal(false);
        expect(wvGhSays({ n: 3, of: 3, next: 1, lead: 3 })).to.equal(true);
        expect(wvGhSays({ n: 8, of: 10, next: 4, lead: 8 })).to.equal(true);
        expect(wvGhSays({ n: 7, of: 10, next: 2, lead: 7 })).to.equal(false);
        expect(wvGhSays({ n: 8, of: 10, next: 5, lead: 8 })).to.equal(false);
        expect(wvGhSays({ n: 4, of: 10, next: 1, lead: 4 })).to.equal(false);
        expect(wvGhSays({ n: 5, of: 5, next: 5, lead: 5 })).to.equal(false);
        expect(wvGhSays(null)).to.equal(false);
    });

    it("only the papers naming that grant, each once; none, or one without authors: nothing said", () => {
        const w = work("W1", ["G1"], ["A1", "Rae Fewcombe", "last"]);
        const h = wvGhOf([{ results: [w, work("W2", ["G2"], ["A3", "Clara Ziegenhals"]), work("W4", ["G1"])] }, { results: [w] }, null], "G1", RAE);
        expect(h).to.deep.equal({ n: 1, of: 1, next: 0, lead: 1 });
        expect(wvGhOf([], "G1", RAE)).to.equal(null);
    });

    it("a form of the name with initials alone never takes a co-author of that name for them", () => {
        const who = { last: "Quillfeather", first: "Ada", forms: ["A. Quillfeather"], ids: ["A1"] };
        expect(wvGhOf(page(work("W1", ["G1"], ["A9", "A. Quillfeather", "last"])), "G1", who)!.n).to.equal(0);
    });

    it("which grants are worth asking: not already told, the most named first, a hundred at most", () => {
        const g = (id: string, n: number, no = id) => ({ id, name: "", no, by: "", n });
        expect(wvGhAsk([g("G1", 1), g("G2", 2), g("G3", 9), g("G4", 4, "K-7")], ["k 7"])).to.deep.equal(["G3", "G2", "G1"]);
        expect(wvGhAsk(times(150, (i) => g("G" + i, 3)) as never[], []).length).to.equal(WV_GH_MAX);
    });

    const grant = (id: string, size: number, last?: string | null, first?: string | null, orcid?: string) => ({ id: "https://openalex.org/" + id, funded_outputs_count: size, start_year: 2016, end_year: 2019, lead_investigator: last ? { family_name: last, given_name: first || null, orcid: orcid || null } : null });

    it("the holder OpenAlex names: them, somebody else, or nothing sure", () => {
        const who = { last: "Quillfeather", first: "Ada", forms: ["奎艾达"], ids: ["A1"], orcid: "0000-0002-1825-0097" };
        const says = (last: string | null, first?: string | null, orcid?: string, w = who) => wvGhFacts({ results: [grant("G1", 3, last, first, orcid)] }, w).get("G1")!.holder;
        expect([says("Quillfeather", "Ada"), says("Ada", "Quillfeather"), says("Ada Quillfeather"), says("奎", "艾达"), says("Quillfeather", "Bea", "https://orcid.org/0000-0002-1825-0097")]).to.deep.equal(["them", "them", "them", "them", "them"]);
        expect([says("Quarrel", "Otto"), says("王", "小鱼"), says("Quillfeather", "Bea"), says("Quillfeather", "Ada", "0000-0000-0007-1010")]).to.deep.equal(["other", "other", "other", "other"]);
        // An initial; nobody; characters when no form of theirs is in any.
        expect([says("Quillfeather", "A."), says(null), says("王", "小鱼", undefined, { ...who, forms: [] })]).to.deep.equal(["", "", ""]);
        expect(wvGhFacts({ results: [grant("G1", 3)] }, who).get("G1")).to.deep.equal({ size: 3, years: "2016–2019", url: "", holder: "" });
        // Its own page, a web address only.
        const page = (url: string) => wvGhFacts({ results: [{ ...grant("G1", 3), landing_page_url: url }] }, who).get("G1")!.url;
        expect([page("https://grants.example/1"), page("javascript:alert(1)")]).to.deep.equal(["https://grants.example/1", ""]);
    });

    it("then the few they can lead: half of its papers or more, its holder not known; together up to a page of 200, five pages", () => {
        const f = (size: number, holder: WvGhFact["holder"] = "") => ({ size, years: "", url: "", holder });
        const facts = new Map([["G1", f(10)], ["G2", f(900)], ["G3", f(150)], ["G4", f(60)], ["G5", f(0)], ["G6", f(9, "them")], ["G7", f(9, "other")]]);
        expect(wvGhBatches(new Map([["G1", 8], ["G2", 30], ["G3", 90], ["G4", 45], ["G5", 3], ["G6", 9], ["G7", 9], ["G8", 9]]), facts)).to.deep.equal([["G1", "G3"], ["G4"]]);
        // More papers than a page: never judged on a part of them.
        expect(wvGhBatches(new Map([["G9", 190]]), new Map([["G9", f(201)]]))).to.deep.equal([]);
        const many = times(9, (i) => "G" + i);
        expect(wvGhBatches(new Map(many.map((g) => [g, 150])), new Map(many.map((g) => [g, f(150)])))).to.have.lengthOf(5);
    });

    // A look-up: four grants named by their papers.
    const rae = () => wvPpNewRecord("p1", "Fewcombe", "Rae");
    const aw = (id: string, no: string, name = "") => ({ id: "https://openalex.org/" + id, display_name: name, funder_award_id: no, funder_display_name: "Fund" });
    const OWN = [{ results: [...times(3, () => ({ awards: [aw("G1", "K-1"), aw("G2", "K-2", "Dunes")] })), { awards: [aw("G3", "K-3"), aw("G4", "K-4")] }] }];
    const three = (g: string) => times(3, (i) => work("W" + g + i, [g], ["A1", "Rae Fewcombe", "last"], ["A" + (20 + i), "Student Number" + "abc"[i]]));
    const net = (over: { works?: unknown } = {}) => {
        const asked: string[] = [];
        const get = (url: string) => {
            asked.push(url);
            return Promise.resolve(url.includes("/awards?") ? { results: [grant("G1", 3), grant("G2", 3), grant("G3", 5, "Fewcombe", "Rae"), grant("G4", 5, "Quarrel", "Otto")] }
                : "works" in over ? over.works : { meta: { count: 6 }, results: [...three("G1"), ...times(3, (i) => work("X" + i, ["G2"], ["A1", "Rae Fewcombe"], ["A7", "Otto Quarrel", "last"]))] });
        };
        return { asked, get };
    };
    const said = (ls: { id: string; theirs?: string }[]) => ls.map((g) => [g.id, g.theirs]);

    it("a look-up: two requests; the one they sign, the one they are named the holder of; a co-author's is not", async () => {
        const { asked, get } = net();
        const ls = await wvGhRead(rae(), [], ["A1"], "", OWN, get);
        expect(said(ls)).to.deep.equal([["G1", "signs"], ["G2", ""], ["G3", "holder"], ["G4", ""]]);
        expect(ls[1].hold).to.deep.equal({ n: 3, of: 3, next: 3, lead: 0 });
        expect(ls[0].years).to.equal("2016–2019");
        expect(asked).to.have.lengthOf(2);
        expect(asked[0]).to.include("filter=id:G1|G2|G3|G4&");
        expect(asked[1]).to.include("filter=awards.id:G1|G2&");
    });

    it("no answer, or a part of the papers: nothing said, what an earlier look-up told stays; a new word replaces the old one", async () => {
        const before = await wvGhRead(rae(), [], ["A1"], "", OWN, net().get);
        const down = await wvGhRead(rae(), [], ["A1"], "", OWN, () => Promise.resolve(null));
        expect(said(down)).to.deep.equal([["G1", undefined], ["G2", undefined], ["G3", undefined], ["G4", undefined]]);
        expect(wvGhCarry(down, before)).to.deep.equal(before);
        const part = await wvGhRead(rae(), [], ["A1"], "", OWN, net({ works: { meta: { count: 201 }, results: three("G1") } }).get);
        expect(said(part)).to.deep.equal([["G1", undefined], ["G2", undefined], ["G3", "holder"], ["G4", ""]]);
        expect(said(wvGhCarry([{ ...before[0], theirs: "" }], before))).to.deep.equal([["G1", ""]]);
        expect(wvGhCarry(down, undefined)).to.deep.equal(down);
    });

    it("a grant already told is not asked about; a rejected form of the name is not theirs", async () => {
        const r = rae(), { asked, get } = net();
        wvPpMerge(r, [{ fact: "grant", value: "One", source: "orcid", status: "confirmed", grant: { no: "k 1" } }, { fact: "name.other", value: "Otto Quarrel", source: "openalex", status: "suggested" }], "2026-12-22");
        wvPpAct(r, "name.other", "Otto Quarrel", "reject");
        const ls = await wvGhRead(r, [{ fact: "name.other", value: "Otto Quarrel", source: "openalex", status: "suggested" }], ["A1"], "", OWN, get);
        expect(asked[0]).to.include("filter=id:G2|G3|G4&");
        expect(said(ls)[3]).to.deep.equal(["G4", ""]);
    });

    const p = (id: string, no: string, name = "", theirs: "signs" | "" = "signs") => ({ id, name, no, by: "Fund", n: 3, theirs, years: "2016–2019" });
    const ids = (c: ReturnType<typeof wvPpGrantCard>) => [c.own.map((x) => x.title), c.probable.map((x) => x.id), c.papers.map((x) => x.id)];

    it("the card: apart until kept; kept, the user's; rejected, among the papers' for good, saved and updated", () => {
        let r = rae();
        const all = [p("G1", "K-1"), p("G2", "K-2", "Dunes"), p("G3", "K-3", "", "")];
        expect(ids(wvPpGrantCard(r, all))).to.deep.equal([[], ["G1", "G2"], ["G3"]]);
        expect(wvPpGrantCard(r, all).onlyPapers).to.equal(false);
        expect([wvPpGrantSay(r, all[0], "keep", "2026-12-22"), wvPpGrantSay(r, all[1], "reject", "2026-12-22")]).to.deep.equal([true, true]);
        r = wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
        expect(ids(wvPpGrantCard(r, all))).to.deep.equal([["K-1"], [], ["G2", "G3"]]);
        expect(wvPpGrantCard(r, all).own[0]).to.include({ years: "2016–2019", by: "Fund", no: "K-1", url: "https://openalex.org/G1" });
        // The papers' own Keep takes the rejection back; Restore leaves it to be decided again.
        wvPpAct(r, "grant", "Dunes", "restore");
        expect(ids(wvPpGrantCard(r, all))).to.deep.equal([["K-1"], ["G2"], ["G3"]]);
        wvPpGrantSay(r, all[1], "reject", "2026-12-22");
        wvPpGrantSay(r, all[1], "keep", "2026-12-22");
        expect(ids(wvPpGrantCard(r, all))[1]).to.deep.equal([]);
        expect(r.lines.filter((l) => l.fact === "grant")).to.have.lengthOf(2);
    });

    it("two grants of one title are two: the word on one says nothing of the other", () => {
        const r = rae(), a = p("G1", "K-1", "Discovery Grant"), b = p("G2", "K-2", "Discovery Grant");
        wvPpGrantSay(r, a, "reject", "2026-12-22");
        expect(ids(wvPpGrantCard(r, [a, b]))).to.deep.equal([[], ["G2"], ["G1"]]);
        wvPpGrantSay(r, b, "reject", "2026-12-22");
        expect(ids(wvPpGrantCard(r, [a, b]))).to.deep.equal([[], [], ["G1", "G2"]]);
        expect(wvPpGrantSay(r, { id: "G9", name: "", no: "", by: "", n: 1 }, "keep", "2026-12-22")).to.equal(false);
    });

    it("by their ORCID iD: one found by the profile too is there once; another name is said, and kept through a save (grantrev141)", () => {
        const aw = (id: string, no: string, last?: string, first?: string, by = "Silt Council") => ({ id: "https://openalex.org/" + id, display_name: "Title " + no, funder: { display_name: by }, funder_award_id: no, funding_type: "grant",
            lead_investigator: { family_name: last || null, given_name: first || null, orcid: "https://orcid.org/0000-0002-1825-0097" } });
        const who = wvPpNewRecord("p1", "Fewcombe", "Rae");
        const all = wvGhAwards({ results: [aw("G1", "S-1")] }, { results: [aw("G1", "S-1", "Fewcombe", "Rae"), aw("G2", "s 1", "Fewcombe", "Rae"), aw("G3", "S-1", "Fewcombe", "R.", "Dune Fund"), aw("G4", "S-4", "Quarrel", "Otto"), aw("G5", "S-5")] }, who, []);
        expect(all.results.map((a) => [String(a.id).split("/").pop(), a.under || ""])).to.deep.equal([["G1", ""], ["G3", ""], ["G4", "Otto Quarrel"], ["G5", ""]]);
        // A failed answer takes nothing from the other one.
        expect([wvGhAwards(null, { results: [aw("G4", "S-4")] }, who, []).results.length, wvGhAwards({ results: [aw("G1", "S-1")] }, null, who, []).results.length]).to.deep.equal([1, 1]);
        wvPpMerge(who, wvPpGrantsFromAwards(all, []), "2026-12-23");
        const r = wvPpNormalizeRecord(JSON.parse(JSON.stringify(who)))!;
        const under = () => { const c = wvPpGrantCard(r, []); return [...c.own, ...c.openalex].filter((g) => g.no === "S-4").map((g) => g.under); };
        expect([r.lines.filter((l) => l.fact === "grant").every((l) => l.status === "suggested"), under()]).to.deep.equal([true, ["Otto Quarrel"]]);
        wvPpAct(r, "grant", "Title S-4", "keep");
        expect(under()).to.deep.equal([""]);
    });
    it("the advisor's name, just read, is no form of theirs: the advisor's grants stay the advisor's", async () => {
        const ls = await wvGhRead(rae(), [{ fact: "link.advisor", value: "Otto Quarrel", source: "thesesfr", status: "confirmed" }], ["A1"], "", OWN, net().get);
        expect(said(ls)).to.deep.equal([["G1", "signs"], ["G2", ""], ["G3", "holder"], ["G4", ""]]);
    });
    it("a co-author's profiles: one by the iD, two by an initial alone, one by the profile itself", () => {
        const next = (co: (i: number) => Au, orcid: string | null = null) => {
            const ws = times(6, (i) => work("W" + i, ["G1"], ["A1", "Rae Fewcombe", "last"], co(i)));
            for (const w of ws) (w.authorships[1].author as { orcid: string | null }).orcid = orcid;
            return wvGhOf(page(...ws), "G1", RAE)!.next;
        };
        expect(next((i) => (i % 2 ? ["A7", "Otto Quarrel"] : ["A8", "O. Quarrel"]), "https://orcid.org/0000-0002-1825-0097")).to.equal(6);
        expect(next((i) => [i % 2 ? "A7" : "A8", "O. Quarrel"])).to.equal(3);
        expect(next(() => ["A7", "O. Quarrel"])).to.equal(6);
        const ten: WvGhFact = { size: 10, years: "", url: "", holder: "" };
        expect(wvGhBatches(new Map([["G1", 4], ["G2", 5]]), new Map([["G1", ten], ["G2", ten]])), "half of its papers or more").to.deep.equal([["G2"]]);
    });
    it("whose grant an answer means: the one profile left, nobody when two are; ORCID's own line is not a profile's word", () => {
        const OA = "https://openalex.org/", r = rae(), g1 = { id: OA + "G1", display_name: "Dunes", funder_award_id: "K-1", funder: { display_name: "Fund" }, lead_investigator: null, investigators: null };
        const one = (a: object) => wvGhAwards({ results: [a] }, null, r, []).results[0];
        r.lines.push({ fact: "openalex", value: "A1", source: "openalex", status: "rejected" }, { fact: "openalex", value: "A2", source: "openalex", status: "suggested" });
        expect(one(g1).of).to.deep.equal([OA + "A2"]);
        expect(one({ ...g1, lead_investigator: { author: { id: OA + "A1" } } }), "led by the rejected one").to.not.have.property("lead");
        r.lines[0].status = "suggested";
        expect(one(g1), "two of them: not said").to.not.have.property("of");
        r.lines.push({ fact: "grant", value: "Dunes", source: "orcid", status: "confirmed", grant: { no: "K-1", by: "Fund" } });
        expect(wvGhAwards(null, { results: [g1] }, r, []).results[0].iD).to.equal("only");
    });
});
