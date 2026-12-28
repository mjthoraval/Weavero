// Node-tier unit tests for a name in Chinese characters whose two parts are known (review r3-chinese, 2026-12-23): a merge,
// ORCID's and theses.fr's two fields, the search and the co-authors' chips. Joined "given family" and cut again, such a name
// was read backwards when the given name has one character or the family name two. Every person here is made up.
import { expect } from "chai";
import { WV_PP_NAME_FACT, WvPpLine, WvPpRecord, wvPpFormKey, wvPpMerge, wvPpNameForms, wvPpNewRecord, wvPpNormalizeRecord, wvPpSplitName } from "../../src/lib/people-record";
import { wvHanShown } from "../../src/lib/people-han";
import { wvPpDuplicates, wvPpHitSourcesOf, wvPpInfos, wvPpLibIndexBuild, wvPpLibStatOf, wvPpListFilter, wvPpMergeInto } from "../../src/lib/people-list";
import { wvPwChips, wvPwPeople } from "../../src/lib/people-works";
import { wvPpFromOrcid, wvPpFromThesesPerson } from "../../src/lib/people-sources";

const NOW = new Date("2026-12-23T02:00:00Z");
const DAY = "2026-12-23";
/** [family, given]: one character each; two and two; a given name of one after a family name of two; what cuts right today. */
const NAMES: Array<[string, string]> = [["奎", "满"], ["欧阳", "艾达"], ["欧阳", "满"], ["夏", "侯艾"], ["奎", "艾达"], ["奎林", "艾达"]];
const ID = "0000-0002-1825-0097";
const line = (value: string, source: WvPpLine["source"], status: WvPpLine["status"]): WvPpLine => ({ fact: WV_PP_NAME_FACT, value, source, status });
const latin = (id = "p1"): WvPpRecord => wvPpNewRecord(id, "Quillfeather", "Ada", NOW);
const orcidOf = (last: string, first: string) => ({ person: { name: { "given-names": { value: first }, "family-name": { value: last } } } });
const reload = (r: WvPpRecord) => wvPpNormalizeRecord(JSON.parse(JSON.stringify(r)))!;
const formLines = (r: WvPpRecord) => r.lines.filter((l) => l.fact === WV_PP_NAME_FACT).map((l) => [l.value, l.source, l.status].join("|"));

describe("a name in characters whose two parts are known is never read backwards", () => {
    for (const [last, first] of NAMES) {
        const whole = last + first, creators = [{ id: 1, last, first }, { id: 2, last: "Quillfeather", first: "Ada" }];
        const ix = wvPpLibIndexBuild(creators, creators.map((c) => ({ cid: c.id, item: 10 + c.id, authored: true, thesis: false })));

        it(last + " + " + first + ": merged into another record, their items still count, and the two parts are the same", () => {
            const keep = latin(), drop = wvPpNewRecord("p2", last, first, NOW);
            wvPpMergeInto(keep, drop);
            const forms = wvPpNameForms(keep);
            expect(forms).to.have.length(1);
            expect(wvPpFormKey(forms[0])).to.equal(whole + "|");
            expect(wvPpSplitName(forms[0])).to.deep.equal({ last, first });
            expect((wvPpLibStatOf(keep, ix).items || []).sort()).to.deep.equal([11, 12]);
            // Read again: nothing changes.
            expect(formLines(reload(keep))).to.deep.equal(formLines(keep));
        });

        it(last + " + " + first + ": the same name in both records adds no form", () => {
            const keep = wvPpNewRecord("p1", last, first, NOW), drop = wvPpNewRecord("p2", whole, "", NOW);
            wvPpMergeInto(keep, drop);
            wvPpMergeInto(keep, wvPpNewRecord("p3", last, first, NOW));
            expect(formLines(keep)).to.deep.equal([]);
        });

        it(last + " + " + first + ": a duplicate of a record that has it as another form", () => {
            const a = latin(), b = wvPpNewRecord("p2", last, first, NOW);
            a.lines.push(line(whole, "openalex", "suggested"));
            expect(wvPpDuplicates([a, b]).map((d) => d.reasons)).to.deep.equal([["form"]]);
        });

        it(last + " + " + first + ": ORCID's two fields", () => {
            const r = latin();
            wvPpMerge(r, wvPpFromOrcid(orcidOf(last, first), ID), DAY);
            const forms = wvPpNameForms(r);
            expect(forms.map(wvPpSplitName)).to.deep.equal([{ last, first }]);
            expect((wvPpLibStatOf(r, ix).items || []).sort()).to.deep.equal([11, 12]);
            // The researcher's own name: no other form of it.
            const own = wvPpNewRecord("p2", last, first, NOW);
            wvPpMerge(own, wvPpFromOrcid(orcidOf(last, first), ID), DAY);
            expect(wvPpNameForms(own)).to.deep.equal([]);
        });

        it(last + " + " + first + ": theses.fr's two fields, an advisor and a student", () => {
            const who = { nom: last, prenom: first };
            const ls = wvPpFromThesesPerson({ theses: {
                auteur: [{ status: "soutenue", titre: "Invented drops", date_soutenance: "2012-01-01", directeurs: [who] }],
                directeur: [{ date_soutenance: "2020-01-01", auteurs: [who] }],
            } }, "000000019").filter((l) => /^link\./.test(l.fact));
            expect(ls.map((l) => l.fact)).to.deep.equal(["link.advisor", "link.student"]);
            for (const l of ls) expect(wvPpSplitName(l.value)).to.deep.equal({ last, first });
        });
    }

    it("a name in Latin letters is written as before", () => {
        const keep = latin(), drop = wvPpNewRecord("p2", "van der Quill", "Ada", NOW);
        wvPpMergeInto(keep, drop);
        expect(formLines(keep)).to.deep.equal(["Ada van der Quill|me|chosen"]);
        expect(wvPpFromOrcid(orcidOf("Quill Feather", "Ada"), ID).filter((l) => l.fact === WV_PP_NAME_FACT).map((l) => l.value)).to.deep.equal(["Ada Quill Feather"]);
    });

    it("a text from outside is read as it was", () => {
        for (const [s, last, first] of [["满 奎", "满", "奎"], ["奎 满", "奎", "满"], ["艾达 薛", "薛", "艾达"], ["艾达 奎", "艾达", "奎"], ["欧阳 艾达", "欧阳", "艾达"]]) expect(wvPpSplitName(s), s).to.deep.equal({ last, first });
    });
});

describe("a form saved given name first, by the version that joined the parts", () => {
    it("the researcher's own name turned round goes when the record is read; one from another source stays", () => {
        const r = wvPpNewRecord("p1", "奎", "满", NOW);
        r.lines.push(line("满 奎", "orcid", "confirmed"), line("满 奎", "me", "chosen"), line("满 奎", "openalex", "suggested"));
        expect(formLines(reload(r))).to.deep.equal(["满 奎|openalex|suggested"]);
    });

    it("beside the same name written right, it goes; alone, or removed by the user, it stays", () => {
        const r = latin();
        r.lines.push(line("满 奎", "me", "chosen"), line("奎满", "openalex", "suggested"), line("艾达 欧阳", "me", "chosen"), line("舟 奎", "orcid", "rejected"), line("奎舟", "openalex", "suggested"));
        expect(formLines(reload(r))).to.deep.equal(["奎满|openalex|suggested", "艾达 欧阳|me|chosen", "舟 奎|orcid|rejected", "奎舟|openalex|suggested"]);
    });

    it("ORCID asked again: its line is written right in its place, and one the user removed stays removed", () => {
        for (const status of ["confirmed", "rejected"] as const) {
            const r = latin();
            r.lines.push(line("满 奎", "orcid", status));
            wvPpMerge(r, wvPpFromOrcid(orcidOf("奎", "满"), ID), DAY);
            expect(formLines(r)).to.deep.equal(["奎满|orcid|" + status]);
        }
    });

    it("theses.fr asked again: the advisor's name is written right, not a second advisor", () => {
        const r = latin();
        r.lines.push({ fact: "link.advisor", value: "满 奎", source: "thesesfr", status: "confirmed", ref: { idref: "000000027" } }, { fact: "link.advisor", value: "艾达 欧阳", source: "thesesfr", status: "confirmed" });
        wvPpMerge(r, wvPpFromThesesPerson({ theses: { auteur: [{ status: "soutenue", titre: "Invented drops", date_soutenance: "2012-01-01",
            directeurs: [{ nom: "奎", prenom: "满", id: "000000027", has_idref: true }, { nom: "欧阳", prenom: "艾达" }] }] } }, "000000019"), DAY);
        expect(r.lines.filter((l) => l.fact === "link.advisor").map((l) => l.value)).to.deep.equal(["奎满", "欧阳艾达"]);
    });
    it("only the same source's line of the same person is put right, and only when the right one is not there", () => {
        const r = latin();
        r.lines.push(line("满 奎", "orcid", "rejected"), line("奎满", "orcid", "confirmed"));
        wvPpMerge(r, wvPpFromOrcid(orcidOf("奎", "满"), ID), DAY);
        expect(formLines(r)).to.deep.equal(["满 奎|orcid|rejected", "奎满|orcid|confirmed"]);
        const u = latin();
        u.lines.push(line("满 奎", "me", "chosen"));
        wvPpMerge(u, [line("奎满", "orcid", "confirmed")], DAY);
        expect(formLines(u)).to.deep.equal(["满 奎|me|chosen", "奎满|orcid|confirmed"]);
        const w = latin();
        wvPpMerge(w, [line("满 奎", "wikidata", "suggested"), line("奎满", "wikidata", "suggested")], DAY);
        expect(formLines(w)).to.deep.equal(["满 奎|wikidata|suggested", "奎满|wikidata|suggested"]);
        const a = latin(), adv = (value: string, idref: string): WvPpLine => ({ fact: "link.advisor", value, source: "thesesfr", status: "confirmed", ref: { idref } });
        a.lines.push(adv("满 奎", "000000027"));
        wvPpMerge(a, [adv("奎满", "000000035")], DAY);
        expect(a.lines.map((l) => l.value)).to.deep.equal(["满 奎", "奎满"]);
    });
    it("read again: a link to somebody else stays, and a refused name tells nothing", () => {
        const own = wvPpNewRecord("p1", "奎", "满", NOW);
        own.lines.push({ fact: "link.linked", value: "满 奎", source: "me", status: "chosen" });
        expect(reload(own).lines.map((l) => l.value)).to.deep.equal(["满 奎"]);
        const r = latin();
        r.lines.push(line("满 奎", "orcid", "confirmed"), line("奎满", "openalex", "rejected"));
        expect(formLines(reload(r))).to.deep.equal(["满 奎|orcid|confirmed", "奎满|openalex|rejected"]);
    });
    it("a name of one character twice is not turned round: it stays", () => {
        const r = latin();
        r.lines.push(line("奎 奎", "orcid", "confirmed"));
        expect(formLines(reload(r))).to.deep.equal(["奎 奎|orcid|confirmed"]);
    });
});

describe("the Researchers search finds a name in characters as the tab shows it", () => {
    const find = (r: WvPpRecord, q: string, mode?: "name" | "all") => wvPpListFilter([r], wvPpInfos([r]), { show: "all", q, filters: {}, mode }, null).length === 1;
    it("typed whole, begun, by a part, with a space, in every mode", () => {
        for (const [last, first] of NAMES) {
            const r = wvPpNewRecord("p1", last, first, NOW);
            for (const mode of [undefined, "name", "all"] as const) {
                for (const q of [last + first, (last + first).slice(0, 2), last, first, last + " " + first, first + " " + last]) expect(find(r, q, mode), [last, first, q, mode].join(" ")).to.equal(true);
                expect(find(r, "奎舟", mode)).to.equal(false);
            }
        }
    });
    it("another form kept in two parts is read and shown whole", () => {
        const r = latin();
        wvPpMergeInto(r, wvPpNewRecord("p2", "夏", "侯艾", NOW));
        for (const q of ["夏侯艾", "夏侯"]) expect(find(r, q, "name"), q).to.equal(true);
        expect(wvPpHitSourcesOf(r, ["夏侯艾"], { mode: "name", visible: ["Quillfeather, Ada"] }).map((h) => h.text)).to.deep.equal(["夏侯艾"]);
        expect(["夏, 侯艾", "奎 艾达", "Quill, Ada", "奎满"].map(wvHanShown)).to.deep.equal(["夏侯艾", "奎 艾达", "Quill, Ada", "奎满"]);
    });
    it("another form as it was", () => {
        const r = latin();
        r.lines.push(line("奎艾达", "orcid", "confirmed"), line("Kui Aida", "wikidata", "suggested"));
        for (const q of ["奎艾达", "kui", "aida kui", "Ada Quill"]) expect(find(r, q, "name"), q).to.equal(true);
    });
});

describe("a co-author's chip writes a name in characters whole", () => {
    const labels = (names: Array<[string, string]>) => wvPwChips(wvPwPeople([names.map(([last, first]) => ({ last, first }))], []), 20).map((c) => c.label).sort();
    it("two of one family name, one alone, one in one field", () => {
        expect(labels([["奎", "满"], ["奎", "舟"], ["欧阳", "艾达"], ["林艾达", ""]])).to.deep.equal(["奎满", "奎舟", "林艾达", "欧阳艾达"].sort());
    });
    it("Latin names as before", () => {
        expect(labels([["Quill", "Ada"], ["Quill", "Bo"], ["Zell", "Cy"]])).to.deep.equal(["Quill A.", "Quill B.", "Zell"]);
    });
    it("theses.fr: the theses defended, with their advisors and students; one in progress is not their PhD", () => {
        const ls = wvPpFromThesesPerson({ theses: {
            auteur: [null, { status: "enCours", titre: "Unfinished drops", date_soutenance: "2027-01-01", etablissement_soutenance: { nom: "Reed School" } },
                { status: "soutenue", titre: "Invented drops", date_soutenance: "2012-01-01", etablissement_soutenance: { nom: "Peat University" },
                    directeurs: [{ nom: "Veld", prenom: "Una", id: "000000027", has_idref: true }, { nom: "Lime", prenom: "Bo", id: "000000035", has_idref: false }] },
                { status: "soutenue", titre: "More drops", date_soutenance: "n.d.", etablissement_soutenance: { nom: "Dune College" } }],
            directeur: [{ date_soutenance: null, auteurs: [{ nom: "Plum", prenom: "Cy" }] }, { date_soutenance: "2020-01-01", auteurs: [{ nom: "Quill", prenom: "Ada", id: "000000043", has_idref: true }] }],
        } }, "000000019");
        expect(ls.map((l) => [l.fact, l.value, l.years || "", (l.ref && l.ref.idref) || ""].join("|"))).to.deep.equal(["idref|000000019||", "phd.institution|Peat University||", "phd.country|FR||", "phd.year|2012||",
            "phd.thesis|Invented drops||", "link.advisor|Una Veld|2012|000000027", "link.advisor|Bo Lime|2012|", "phd.institution|Dune College||", "phd.thesis|More drops||", "link.student|Cy Plum||", "link.student|Ada Quill|2020|000000043"]);
        const cy = ls.find((l) => l.value === "Cy Plum")!;
        expect(cy).to.not.have.property("ref");
        expect(cy).to.not.have.property("years");
    });
});
