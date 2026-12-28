// The grants of the ANR's open data (src/lib/people-anr.ts). People, projects and numbers are invented; the columns are those of
// the ANR's files as read on 2026-12-23.
import { assert } from "chai";
import { WV_ANR_FILES, wvAnrByOrcid, wvAnrByName, wvAnrCoauthors, wvAnrRead, wvAnrNamed, wvAnrLines, wvAnrMine, wvAnrRows, wvAnrTeams, wvAnrTitles } from "../../src/lib/people-anr";
import { wvPpGrantNo } from "../../src/lib/people-grantid";

const ME = "0000-0002-1825-0097", OTHER = "0000-0000-0007-1010", P = "Projet.Partenaire.", R = P + "Responsable_scientifique.";
const row = (code: string, last: string, first: string, orcid: string | null, o: { org?: string; lab?: string; lead?: boolean } = {}) => ({ "Projet.Code_Decision": code, "Projet.Acronyme": "DROPLET",
    [P + "Est_coordinateur"]: !!o.lead, [P + "Nom_organisme"]: o.org || "Laboratoire des Gouttes", [P + "Code_RNSR"]: o.lab || null, [R + "Nom"]: last, [R + "Prenom"]: first, [R + "ORCID"]: orcid });
const answer = (...data: object[]) => ({ data, meta: { page: 1, page_size: 200, total: data.length } });
const who = { last: "Fewcombe", first: "Raé-Lou", orcids: [ME] };

describe("the ANR's open data", () => {
    it("asks one file of leads by the ORCID iD, or by the name, for the columns it reads and no other", () => {
        const u = new URL(wvAnrByOrcid(WV_ANR_FILES[0], ME));
        assert.strictEqual(u.host, "tabular-api.data.gouv.fr");
        assert.strictEqual(u.searchParams.get(R + "ORCID__exact"), ME);
        assert.notMatch(u.search, /Aide_allouee|Resume|Adresse/);
        assert.strictEqual(new URL(wvAnrByName(WV_ANR_FILES[0], "Li", "É.")).searchParams.get(R + "Nom__contains"), "Li");
        const n = new URL(wvAnrByName(WV_ANR_FILES[0], "de Müllanger", "Zoé-Anne")).searchParams;
        assert.deepEqual([n.get(R + "Nom__contains"), n.get(R + "Prenom__contains")], ["llanger", "Anne"], "by what has no accent: the ANR lost some");
        const t = new URL(wvAnrTitles(WV_ANR_FILES[0], ["ANR-24-CE99-0001", "x,y", "ANR-23-CE99-0002"]));
        assert.strictEqual(t.searchParams.get("Projet.Code_Decision__in"), "ANR-24-CE99-0001,ANR-23-CE99-0002", "only what is a project's number");
        assert.notMatch(t.search, /Resume/);
        assert.strictEqual(wvAnrTitles(WV_ANR_FILES[0], ["x"]), "");
    });

    it("an answer that is none is null, not an empty list", () => {
        assert.isNull(wvAnrRows(null));
        assert.isNull(wvAnrRows({ errors: [{ title: "Invalid query string" }] }));
        assert.deepEqual(wvAnrRows(answer()), []);
    });

    it("by the iD: the rows that carry it, a project once; the name the ANR gives is kept when it is somebody else's", () => {
        const rows = wvAnrRows(answer(row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", ME, { lead: true }), row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", ME), row("ANR-23-CE99-0002", "MARLOW", "Tom", ME), row("ANR-23-CE99-0003", "FEWCOMBE", "Rae Lou", OTHER)))!;
        assert.deepEqual(wvAnrMine(rows, who).map((g) => [g.code, g.lead, g.under]), [["ANR-24-CE99-0001", true, ""], ["ANR-23-CE99-0002", false, "Tom Marlow"]]);
    });

    describe("by the name", () => {
        const mine = wvAnrMine(wvAnrRows(answer(row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", ME, { lab: "200012345X" })))!, who);
        const said = (rows: object[], o: object = {}) => wvAnrNamed(wvAnrRows(answer(...rows))!, who, { mine, places: [], numbers: [], coauthors: [], teams: [], ...o }).map((g) => g.code + " " + g.sign);
        it("the name alone shows nothing", () => assert.deepEqual(said([row("ANR-07-JCJC-0046", "FEWCOMBE", "Rae Lou", null)]), []));
        it("another iD is another person, whatever the rest says", () => assert.deepEqual(said([row("ANR-17-CE99-0004", "FEWCOMBE", "Rae Lou", OTHER, { lab: "200012345X" })]), []));
        it("another first name, or an initial, is not the name", () => assert.deepEqual(said([row("ANR-17-CE99-0004", "FEWCOMBE", "Tom", null, { lab: "200012345X" }), row("ANR-17-CE99-0005", "FEWCOMBE", "R.", null, { lab: "200012345X" }), row("ANR-17-CE99-0006", "FEWCOMBEY", "Rae Lou", null, { lab: "200012345X" })]), []));
        it("with the laboratory of a grant their iD gave", () => assert.deepEqual(said([row("ANR-17-CE99-0004", "Fewcombe", "Raé Lou", null, { lab: "200012345X" })]), ["ANR-17-CE99-0004 lab"]));
        it("with an institution of theirs, whole words only", () => {
            const rows = [row("ANR-07-JCJC-0046", "FEWCOMBE", "Rae Lou", null, { org: "UNIVERSITE DE WOLD - DELEGATION NORD" }), row("ANR-07-JCJC-0047", "FEWCOMBE", "Rae Lou", null, { org: "Universite de Woldham" })];
            assert.deepEqual(said(rows, { places: ["Université de Wold"] }), ["ANR-07-JCJC-0046 place"]);
            assert.deepEqual(said([row("ANR-07-JCJC-0046", "FEWCOMBE", "Rae Lou", null, { org: "CNRS Alpes" })], { places: ["CNRS", "France"] }), [], "too large to tell anybody");
        });
        it("with a paper of theirs that names the number, however it is written", () => assert.deepEqual(said([row("ANR-07-JCJC-0046", "FEWCOMBE", "Rae Lou", null)], { numbers: ["ANR-07-JCJC-0046-01"] }), ["ANR-07-JCJC-0046 paper"]));
        it("with a co-author who leads another partner of the project", () => {
            const teams = wvAnrRows(answer(row("ANR-07-JCJC-0046", "MARLOW", "Tom", null), row("ANR-07-JCJC-0047", "MARLOW", "T", null)))!;
            const rows = [row("ANR-07-JCJC-0046", "FEWCOMBE", "Rae Lou", null), row("ANR-07-JCJC-0047", "FEWCOMBE", "Rae Lou", null)];
            assert.deepEqual(said(rows, { teams, coauthors: ["Tom Marlow"] }), ["ANR-07-JCJC-0046 coauthor"]);
        });
        it("one the iD gave is not said again", () => assert.deepEqual(said([row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", null, { lab: "200012345X" })]), []));
        it("asks who leads the partners of the projects left", () => assert.strictEqual(new URL(wvAnrTeams(WV_ANR_FILES[1], ["ANR-07-JCJC-0046"])).searchParams.get("Projet.Code_Decision__in"), "ANR-07-JCJC-0046"));
    });

    it("the record's lines: suggested, never confirmed; the English title, else the French one, else the acronym; the start; the ANR's own page", () => {
        const g = wvAnrMine(wvAnrRows(answer(row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", ME), row("ANR-23-CE99-0002", "FEWCOMBE", "Rae Lou", ME), row("ANR-22-CE99-0003", "MARLOW", "Tom", ME)))!, who);
        const t = answer({ "Projet.Code_Decision": "ANR-24-CE99-0001", "Projet.Titre.Francais": "Gouttes", "Projet.Titre.Anglais": " Drops  that wait ", "Projet.T0 scientifique": "2024-10-01", "AAP.Edition": 2024 },
            { "Projet.Code_Decision": "ANR-23-CE99-0002", "Projet.Titre.Francais": "Films", "Projet.Titre.Anglais": null, "Projet.T0 scientifique": null, "AAP.Edition": 2023 });
        assert.deepEqual(wvAnrLines(g, [t]), [
            { fact: "grant", value: "Drops that wait", source: "anr", status: "suggested", of: ["https://orcid.org/0000-0002-1825-0097"], url: "https://anr.fr/Project-ANR-24-CE99-0001", years: "2024", grant: { by: "Agence Nationale de la Recherche", no: "ANR-24-CE99-0001" } },
            { fact: "grant", value: "Films", source: "anr", status: "suggested", of: ["https://orcid.org/0000-0002-1825-0097"], url: "https://anr.fr/Project-ANR-23-CE99-0002", years: "2023", grant: { by: "Agence Nationale de la Recherche", no: "ANR-23-CE99-0002" } },
            { fact: "grant", value: "DROPLET", source: "anr", status: "suggested", of: ["https://orcid.org/0000-0002-1825-0097"], url: "https://anr.fr/Project-ANR-22-CE99-0003", grant: { by: "Agence Nationale de la Recherche", no: "ANR-22-CE99-0003", under: "Tom Marlow" } }]);
    });

    it("an ANR number is one number, with its partner's suffix or not, and without its first letters when the funder says ANR", () => {
        const n = wvPpGrantNo("ANR-19-CE30-0001");
        assert.strictEqual(wvPpGrantNo("anr 19 ce30 0001 01"), n);
        assert.strictEqual(wvPpGrantNo("19-CE30-0001", "Agence Nationale de la Recherche"), n);
        assert.notStrictEqual(wvPpGrantNo("19-CE30-0001", "Wold Research Council"), n);
        assert.strictEqual(wvPpGrantNo("WRC 1"), "wrc1");
        assert.notStrictEqual(wvPpGrantNo("ANR-19-CE30-0001"), wvPpGrantNo("ANR-19-CE30-0002"));
    });

    describe("the whole reading", () => {
        const known = { places: ["Université de Wold"], numbers: [], coauthors: [] };
        const [NEW, OLD] = WV_ANR_FILES;
        const site = (over: (url: string) => unknown = () => undefined) => {
            const asked: string[] = [];
            const get = async (url: string) => {
                asked.push(url);
                const o = over(url);
                if (o !== undefined) return o;
                if (url.includes(NEW.leads) && url.includes("ORCID__exact")) return answer(row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", ME));
                if (url.includes(OLD.leads) && url.includes("Nom__contains")) return answer(row("ANR-07-JCJC-0046", "FEWCOMBE", "Rae Lou", null, { org: "Université de Wold" }), row("ANR-08-BLAN-0099", "FEWCOMBE", "Rae Lou", null, { org: "Ailleurs" }));
                if (url.includes(NEW.projects)) return answer({ "Projet.Code_Decision": "ANR-24-CE99-0001", "Projet.Titre.Anglais": "Drops" });
                return answer();
            };
            return { asked, get };
        };
        it("the iD in both files, the name in both, the titles of what was found; nothing asked that is of no use", async () => {
            const s = site(), ls = await wvAnrRead(who, known, [], s.get);
            assert.deepEqual(ls!.map((l) => [l.value, l.grant!.no, l.grant!.sign]), [["Drops", "ANR-24-CE99-0001", undefined], ["DROPLET", "ANR-07-JCJC-0046", "place"]]);
            assert.deepEqual(ls!.map((l) => l.grant!.org), [undefined, "Université de Wold"], "the institution that is the sign is kept");
            assert.lengthOf(s.asked, 6);
            const more = site();
            await wvAnrRead(who, { ...known, coauthors: ["Tom Marlow"] }, [], more.get);
            assert.lengthOf(more.asked.filter((u) => u.includes(OLD.leads) && u.includes("__in=")), 1, "who leads the project no sign is known of");
            assert.lengthOf(more.asked, 7);
        });
        it("no iD: the name alone; an initial for first name: nothing asked", async () => {
            const s = site();
            assert.lengthOf((await wvAnrRead({ ...who, orcids: [] }, known, [], s.get))!, 1);
            assert.isFalse(s.asked.some((u) => u.includes("ORCID__exact")));
            const none = site();
            assert.deepEqual(await wvAnrRead({ last: "Fewcombe", first: "R.", orcids: [] }, known, [], none.get), []);
            assert.deepEqual(none.asked, []);
        });
        it("found by the name with another iD of theirs: theirs, without one more request; somebody else's iD: not", async () => {
            const by = (orcids: string[]) => { const s = site((u) => (u.includes(OLD.leads) && u.includes("Nom__contains") ? answer(row("ANR-12-BS09-0004", "FEWCOMBE", "Rae Lou", OTHER, { lead: true }), row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", ME)) : undefined)); return { s, ls: wvAnrRead({ ...who, orcids }, known, [], s.get) }; };
            const two = by([ME, OTHER]), one = by([ME]);
            assert.deepEqual((await two.ls)!.map((l) => [l.grant!.no, l.grant!.sign, l.of]), [["ANR-24-CE99-0001", undefined, ["https://orcid.org/" + ME]], ["ANR-12-BS09-0004", undefined, ["https://orcid.org/" + OTHER]]]);
            assert.lengthOf(two.s.asked, 6);
            assert.deepEqual((await one.ls)!.map((l) => l.grant!.no), ["ANR-24-CE99-0001"]);
        });
        it("one answer missing: nothing at all, and no more asked", async () => {
            for (const part of ["ORCID__exact", "Nom__contains", "Projet.Titre"]) {
                const s = site((u) => (u.includes(part) ? null : undefined));
                assert.isNull(await wvAnrRead(who, known, [], s.get), part);
                assert.include(s.asked[s.asked.length - 1], part);
            }
        });
        it("a grant the record has from the ANR keeps the title it is found by", async () => {
            const ls = await wvAnrRead(who, known, [{ fact: "grant", value: "Gouttes", source: "anr", status: "chosen", grant: { no: "ANR-24-CE99-0001" } }], site().get);
            assert.strictEqual(ls![0].value, "Gouttes");
        });
        it("the record's other lines are not the ANR's; only the projects without a sign are asked about", async () => {
            const held = [{ fact: "position", value: "Reader", source: "orcid", status: "confirmed" }, { fact: "grant", value: "Gouttes", source: "orcid", status: "confirmed", grant: { no: "ANR-24-CE99-0001" } }] as never[];
            const s = site(), ls = await wvAnrRead(who, { ...known, coauthors: ["Tom Marlow"] }, held, s.get);
            assert.strictEqual(ls![0].value, "Drops");
            assert.deepEqual(s.asked.filter((u) => u.includes("__in=") && u.includes(OLD.leads)).map((u) => new URL(u).searchParams.get("Projet.Code_Decision__in")), ["ANR-08-BLAN-0099"]);
        });
    });

    it("the national bodies thousands work for are no sign", () => {
        const rows = wvAnrRows(answer(row("ANR-07-JCJC-0046", "FEWCOMBE", "Rae Lou", null, { org: "Centre national de la recherche scientifique - Alpes" })))!;
        assert.deepEqual(wvAnrNamed(rows, who, { mine: [], places: ["Centre National de la Recherche Scientifique"], numbers: [], coauthors: [], teams: [] }), []);
    });

    it("their co-authors: every other author of their works, once", () => {
        const w = (...n: string[]) => ({ results: [{ authorships: n.map((x) => ({ author: { id: "https://openalex.org/" + (x === "Me" ? "A1" : "A" + x.length + "9"), display_name: x } })) }] });
        assert.deepEqual(wvAnrCoauthors([w("Me", "Tom Marlow"), w("Tom Marlow", "Ada Quill"), null, {}], ["A1"]), ["Tom Marlow", "Ada Quill"]);
    });
    it("the laboratory's column, short names, and signs that are none", () => {
        const cols = (i: number) => new URL(wvAnrByOrcid(WV_ANR_FILES[i], ME)).searchParams.get("columns")!;
        assert.include(cols(0), "Code_RNSR"); assert.notInclude(cols(1), "Code_RNSR");
        const n = new URL(wvAnrByName(WV_ANR_FILES[0], "Öz", "Éa")).searchParams;
        assert.deepEqual([n.get(R + "Nom__contains"), n.get(R + "Prenom__contains")], ["Öz", null]);
        const two = { ...who, orcids: [ME, OTHER] }, C = "ANR-07-JCJC-0046", L = "200012345X";
        const mine = (...r: object[]) => wvAnrMine(wvAnrRows(answer(...r))!, two);
        assert.strictEqual(mine(row("ANR-24-CE99-0001", "McBarvel", "Tom", ME))[0].under, "Tom McBarvel");
        assert.deepEqual(mine(...[ME, OTHER, ME].map((x) => row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", x)))[0].orcids, [ME, OTHER]);
        const got = (o: { org?: string; lab?: string }, k: object) => wvAnrNamed(wvAnrRows(answer(row(C, "FEWCOMBE", "Rae Lou", null, o)))!, two, { mine: [], places: [], numbers: [], coauthors: [], teams: [], ...k });
        assert.deepEqual(got({ org: "UNIV X NORD" }, { places: ["Univ. X"] }), []);
        assert.deepEqual(got({ lab: L }, { mine: mine(row("ANR-24-CE99-0001", "MARLOW", "Tom", ME, { lab: L })) }), []);
        assert.deepEqual(got({}, { coauthors: ["T. Marlow"], teams: wvAnrRows(answer(row(C, "MARLOW", "T", null)))! }), []);
        const [g] = got({ lab: L }, { mine: mine(row("ANR-24-CE99-0001", "FEWCOMBE", "Rae Lou", ME, { lab: L }), row("ANR-23-CE99-0002", "FEWCOMBE", "Rae Lou", OTHER, { lab: "other" })) });
        assert.deepEqual([g.sign, g.orcids], ["lab", [ME]]); assert.notProperty(g, "org");
    });
});
