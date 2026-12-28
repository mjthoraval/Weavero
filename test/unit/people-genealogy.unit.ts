// Node-tier unit tests for the genealogy model (trees merge plan of 2026-12-11,
// Phase A; MJT's Q1-Q6 all A): the trees branch's data ported onto the shipped
// record (lib/people-record.ts), inert -- declared and normalized, no producer,
// no interface. In a file of its own so that the shipped rules' tests
// (people-record.unit.ts) stay as they were: they are the regression proof.
import { expect } from "chai";
import {
    WV_PP_FACTS, WV_PP_FACTS_LIVE, WV_PP_FACTS_SHOWN, WV_PP_ID_KEYS, WV_PP_LINKOUT_KEYS, WV_PP_LINKS, WV_PP_PREFER, WV_PP_SOURCES,
    wvPpNormId, wvPpSame, wvPpFact, wvPpNormalizeRecord, wvPpNewRecord, wvPpMerge,
    wvPpSourceRefsNorm, wvPpJuryRolesJoin, wvPpThesisNorm,
    wvPpWdNot, wvPpLiveLines, wvPpWdItems, wvPpShown, wvPpGroups, wvPpNameForms, wvPpIds, wvPpRecordIs, wvPpAct, WV_PP_NAME_FACT, wvPpHiddenWorkMatch,
    wvPpRecordIsV2, WV_PP_FACTS_V2, WV_PP_FACTS_V3, WV_PP_FACTS_V4, WV_PP_FACTS_V5, WV_PP_FACTS_V6, WV_PP_SOURCES_V2, WV_PP_SOURCES_V3, WV_PP_SOURCES_V4, WV_PP_SOURCES_V5, WV_PP_SOURCES_V7, WV_PP_LINE_FIELDS_V2,
} from "../../src/lib/people-record";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";
import { wvPpConflicts, wvPpInfos, wvPpLinkQueue, wvPpMergeInto } from "../../src/lib/people-list";
import { wvTrPeopleViews } from "../../src/lib/rel-people";
import { wvCtCounted, wvCtCountedOf } from "../../src/lib/citing";
import { wvPpStoreDoc, wvPpStoreFormat, wvPpStoreReadOnly } from "../../src/lib/people-store";

const NOW = new Date("2026-11-29T10:00:00Z");

describe("lib/people-record -- genealogy: sources and link-out ids (trees plan Phase A)", () => {
    it("the identity keys stay the four shipped ones, in their order", () => {
        expect([...WV_PP_ID_KEYS]).to.deep.equal(["orcid", "openalex", "idref", "wikidata"]);
    });

    it("the Facts section keeps its nine facts, and the research topics after them (gsfacts140)", () => {
        expect(WV_PP_FACTS_SHOWN).to.deep.equal(["position", "institution", "country", "phd.institution", "phd.country", "phd.year", "phd.thesis", "birth.year", "web", "topics"]);
    });

    it("the shipped link facts are the links offered, in their order", () => {
        expect(WV_PP_LINKS).to.deep.equal(["link.advisor", "link.coadvisor", "link.postdoc", "link.lab", "link.linked", "link.student"]);
    });

    it("academictree is a source, suggested on its own, named as its licence asks", () => {
        expect(WV_PP_SOURCES.academictree).to.deep.equal({ name: "Academic Family Tree", auto: "suggested" });
    });

    it("every source is in every preference list (a missing one would rank FIRST)", () => {
        const sources = Object.keys(WV_PP_SOURCES).sort();
        for (const [k, list] of Object.entries(WV_PP_PREFER)) {
            expect([...list].sort(), k).to.deep.equal(sources);
        }
        for (const d of WV_PP_FACTS) expect([...d.prefer].sort(), d.key).to.deep.equal(sources);
    });

    it("the preference lists are the plan's (section 3, row 3)", () => {
        expect(WV_PP_PREFER.phd).to.deep.equal(["me", "thesesfr", "orcid", "idref", "hal", "zbmath", "inspire", "anr", "wikidata", "academictree", "items", "openalex", "scholar", "radar"]);
        expect(WV_PP_PREFER.job).to.deep.equal(["me", "orcid", "openalex", "scholar", "wikidata", "academictree", "thesesfr", "idref", "hal", "zbmath", "inspire", "anr", "items", "radar"]);
        expect(WV_PP_PREFER.id).to.deep.equal(["me", "orcid", "idref", "thesesfr", "hal", "zbmath", "inspire", "anr", "openalex", "wikidata", "academictree", "scholar", "items", "radar"]);
        expect(WV_PP_PREFER.bio).to.deep.equal(["me", "wikidata", "idref", "hal", "zbmath", "inspire", "anr", "orcid", "thesesfr", "openalex", "scholar", "radar", "items", "academictree"]);
        expect(WV_PP_PREFER.name).to.deep.equal(["me", "orcid", "wikidata", "openalex", "items", "idref", "hal", "zbmath", "inspire", "anr", "thesesfr", "scholar", "radar", "academictree"]);
    });

    it("the link-out ids are one-value id facts, never identity keys", () => {
        expect([...WV_PP_LINKOUT_KEYS]).to.deep.equal(["academictree", "mgp", "astrogen", "inspire"]);
        for (const k of WV_PP_LINKOUT_KEYS) {
            const d = wvPpFact(k);
            expect(d, k).to.not.equal(null);
            expect(d!.id, k).to.equal(true);
            expect(d!.multi, k).to.equal(false);
            expect((WV_PP_ID_KEYS as readonly string[]).includes(k), k).to.equal(false);
        }
    });

    const ids: Array<[string, string, string]> = [
        ["academictree", "https://academictree.org/chemistry/peopleinfo.php?pid=00123", "123"],
        ["academictree", "123456", "123456"],
        ["academictree", "1234567", "1234567"],
        ["academictree", "12345678", ""],
        ["academictree", "0", ""],
        ["academictree", "Lostrel", ""],
        ["mgp", "https://www.mathgenealogy.org/id.php?id=7298", "7298"],
        ["mgp", "7298", "7298"],
        ["astrogen", "https://astrogen.aas.org/front/show_ag.php?agnumber=1234", "1234"],
        ["inspire", "D.Lostrel.1", "D.Lostrel.1"],
        ["inspire", "https://inspirehep.net/authors?q=ids.value:J.M.Thoranel.2", "J.M.Thoranel.2"],
        ["inspire", "Lostrel", ""],
        // The shipped ids are as they were.
        ["orcid", "https://orcid.org/0000-0002-1825-0097", "0000-0002-1825-0097"],
        ["wikidata", "q42", "Q42"],
    ];
    for (const [fact, v, want] of ids) {
        it("wvPpNormId(" + fact + ", " + JSON.stringify(v) + ") = " + JSON.stringify(want), () => expect(wvPpNormId(fact, v)).to.equal(want));
    }

    it("an INSPIRE id is compared as written, case aside", () => {
        expect(wvPpSame("inspire", "D.Lostrel.1", "d.lostrel.1")).to.equal(true);
    });
});

describe("lib/people-record -- genealogy: pending facts (trees plan Phase A, step 4)", () => {
    const PENDING = ["wikidata.same", "place", "link.mentor", "link.mentee", "link.committee", "link.juryof"];

    it("the pending facts are declared, and only those", () => {
        expect(WV_PP_FACTS.filter((d) => d.pending).map((d) => d.key)).to.deep.equal(PENDING);
        expect(WV_PP_FACTS_LIVE.map((d) => d.key)).to.deep.equal(WV_PP_FACTS.filter((d) => !PENDING.includes(d.key)).map((d) => d.key));
    });

    it("no pending fact is a link offered, a fact shown or an identity key", () => {
        for (const k of PENDING) {
            expect(WV_PP_LINKS, k).to.not.include(k);
            expect(WV_PP_FACTS_SHOWN, k).to.not.include(k);
            expect(WV_PP_ID_KEYS as readonly string[], k).to.not.include(k);
        }
    });

    it("a pending fact's lines are kept on load (their data round-trips)", () => {
        const r = wvPpNormalizeRecord({
            id: "p1", last: "Lostrel", first: "Dorvin", lines: [
                { fact: "link.mentor", value: "Sievert Grosswind", source: "wikidata", status: "suggested", ref: { wikidata: "q1234" } },
                { fact: "wikidata.same", value: "q999007101", source: "me", status: "rejected" },
            ],
        })!;
        expect(r.lines.map((l) => [l.fact, l.value, l.status])).to.deep.equal([
            ["link.mentor", "Sievert Grosswind", "suggested"], ["wikidata.same", "q999007101", "rejected"]]);
        expect(r.lines[0].ref).to.deep.equal({ wikidata: "Q1234" });
        expect(wvPpNormId("wikidata.same", "https://www.wikidata.org/wiki/q999007101")).to.equal("Q999007101");
    });

    it("pending facts put nobody in Sources disagree, the info or the link queue", () => {
        const a = wvPpNewRecord("pa", "Lostrel", "Dorvin", NOW);
        wvPpMerge(a, [
            { fact: "link.mentor", value: "Sievert Grosswind", source: "wikidata", status: "suggested" },
            { fact: "link.committee", value: "Pierre Dupont", source: "thesesfr", status: "suggested" },
        ], "2026-12-01");
        wvPpMerge(a, [{ fact: "link.mentor", value: "Leor Kadrovan", source: "wikidata", status: "suggested" }], "2026-12-02");
        expect(a.lines.some((l) => l.isNew)).to.equal(true);
        expect(wvPpConflicts(a)).to.deep.equal([]);
        const info = wvPpInfos([a]).get("pa")!;
        expect(info.conflict).to.equal(false);
        expect(info.advisor).to.equal(false);
        expect(wvPpLinkQueue([a])).to.deep.equal([]);
    });

    it("pending link facts give no relation view", () => {
        const recs = [{ id: "pa", lines: [
            { fact: "orcid", value: "0000-0002-1825-0097", source: "orcid", status: "confirmed" },
            { fact: "link.mentor", value: "B", source: "wikidata", status: "suggested", ref: { orcid: "0000-0000-0007-1010" } },
            { fact: "link.juryof", value: "C", source: "thesesfr", status: "confirmed", ref: { orcid: "0000-0003-1415-9269" } },
        ] as WvPpLine[] }];
        expect(wvTrPeopleViews(recs)).to.deep.equal([]);
    });
});

describe("lib/people-record -- genealogy: a line's new fields (trees plan Phase A, step 5)", () => {
    const load = (line: Record<string, unknown>) => wvPpNormalizeRecord({ id: "p1", last: "Lostrel", first: "Dorvin", lines: [line] })!.lines[0];
    const base = { fact: "link.advisor", value: "Sievert Grosswind", source: "wikidata", status: "suggested" };

    it("via is a Q id, normalized; anything else is dropped", () => {
        expect(load({ ...base, via: "q999007101" }).via).to.equal("Q999007101");
        expect(load({ ...base, via: "https://www.wikidata.org/wiki/Q5" }).via).to.equal("Q5");
        expect(load({ ...base, via: "nonsense" })).to.not.have.property("via");
    });

    it("rev is true or absent", () => {
        expect(load({ ...base, rev: true }).rev).to.equal(true);
        expect(load({ ...base, rev: false })).to.not.have.property("rev");
        expect(load({ ...base, rev: "true" })).to.not.have.property("rev");
    });

    it("sourceRefs: http(s) URLs or Q ids, each once, at most six, labels kept", () => {
        const refs = [
            { url: "https://www.genealogy.math.ndsu.nodak.edu/id.php?id=1", label: "MGP" },
            { qid: "q1234", label: "Mathematics Genealogy Project" },
            { url: "javascript:alert(1)" },
            { url: "ftp://example.org/x" },
            { label: "nothing to point at" },
            "a string",
            null,
            { url: "https://www.genealogy.math.ndsu.nodak.edu/id.php?id=1" },
            { url: "https://a.example/1" }, { url: "https://a.example/2" }, { url: "https://a.example/3" }, { url: "https://a.example/4" }, { url: "https://a.example/5" },
        ];
        const got = load({ ...base, sourceRefs: refs }).sourceRefs!;
        expect(got).to.deep.equal([
            { url: "https://www.genealogy.math.ndsu.nodak.edu/id.php?id=1", label: "MGP" },
            { qid: "Q1234", label: "Mathematics Genealogy Project" },
            { url: "https://a.example/1" }, { url: "https://a.example/2" }, { url: "https://a.example/3" }, { url: "https://a.example/4" },
        ]);
        expect(wvPpSourceRefsNorm("not a list")).to.deep.equal([]);
        expect(load({ ...base, sourceRefs: [{ url: "javascript:x" }] })).to.not.have.property("sourceRefs");
    });

    it("juryRole keeps the known roles, each once", () => {
        expect(load({ ...base, fact: "link.committee", juryRole: "examiner, Chair,boss,examiner" }).juryRole).to.equal("examiner,chair");
        expect(load({ ...base, fact: "link.committee", juryRole: "boss" })).to.not.have.property("juryRole");
        expect(wvPpJuryRolesJoin("examiner", "reviewer")).to.equal("examiner,reviewer");
        expect(wvPpJuryRolesJoin(undefined, "")).to.equal("");
    });

    it("thesis is a theses.fr NNT or a library item", () => {
        expect(load({ ...base, thesis: "2016pa066123" }).thesis).to.equal("2016PA066123");
        expect(load({ ...base, thesis: "item:1/abcd1234" }).thesis).to.equal("item:1/ABCD1234");
        expect(load({ ...base, thesis: "item:x/ABCD1234" })).to.not.have.property("thesis");
        expect(wvPpThesisNorm("thesis")).to.equal("");
    });

    it("a Refresh: via separates lines; rev and sourceRefs are replaced, juryRole joins, thesis is set", () => {
        const r = wvPpNewRecord("p1", "Lostrel", "Dorvin", NOW);
        const adv = (extra: Partial<WvPpLine>): WvPpLine => ({ fact: "link.mentor", value: "Sievert Grosswind", source: "wikidata", status: "suggested", ...extra });
        wvPpMerge(r, [adv({ rev: true, sourceRefs: [{ url: "https://x.example/1" }] }), adv({ via: "Q5" })], "2026-12-01");
        expect(r.lines.map((l) => l.via || "")).to.deep.equal(["", "Q5"]);
        wvPpMerge(r, [adv({ sourceRefs: [{ qid: "Q9" }] })], "2026-12-02");
        expect(r.lines[0]).to.not.have.property("rev");
        expect(r.lines[0].sourceRefs).to.deep.equal([{ qid: "Q9" }]);
        expect(r.lines[0].date).to.equal("2026-12-02");
        expect(r.lines[1].date).to.equal("2026-12-01");
        // The status stays the source's own (people-record's merge rule).
        expect(r.lines.map((l) => l.status)).to.deep.equal(["suggested", "suggested"]);

        const c = wvPpNewRecord("p2", "Dupont", "Pierre", NOW);
        const jury = (role: string): WvPpLine => ({ fact: "link.committee", value: "Anne Martin", source: "thesesfr", status: "suggested", juryRole: role, thesis: "2016PA066123" });
        wvPpMerge(c, [jury("examiner")], "2026-12-01");
        wvPpMerge(c, [jury("chair")], "2026-12-02");
        expect(c.lines).to.have.length(1);
        expect(c.lines[0].juryRole).to.equal("examiner,chair");
        expect(c.lines[0].thesis).to.equal("2016PA066123");
        expect(c.lines[0].status).to.equal("confirmed");
    });

    it("merging two records keeps two lines that differ by via", () => {
        const keep = wvPpNewRecord("pk", "Lostrel", "Dorvin", NOW);
        const drop = wvPpNewRecord("pd", "Lostrel", "D.", NOW);
        keep.lines.push({ fact: "link.mentor", value: "Sievert Grosswind", source: "wikidata", status: "suggested" });
        drop.lines.push({ fact: "link.mentor", value: "Sievert Grosswind", source: "wikidata", status: "suggested", via: "Q5" });
        drop.lines.push({ fact: "link.mentor", value: "Sievert Grosswind", source: "wikidata", status: "suggested" });
        wvPpMergeInto(keep, drop);
        expect(keep.lines.filter((l) => l.fact === "link.mentor").map((l) => l.via || "")).to.deep.equal(["", "Q5"]);
    });
});

describe("lib/people-record -- genealogy: one live-lines rule (trees plan Phase A, step 6)", () => {
    // Dorvin Lostrel's record holds a same-person item the user rejected (Q66) and
    // one kept (Q77); lines came through each.
    const lostrel = (): WvPpRecord => {
        const r = wvPpNewRecord("pl", "Lostrel", "Dorvin", NOW);
        r.lines.push(
            { fact: "orcid", value: "0000-0002-1825-0097", source: "orcid", status: "confirmed" },
            { fact: "wikidata", value: "Q55", source: "wikidata", status: "suggested" },
            { fact: "wikidata.same", value: "Q66", source: "me", status: "rejected" },
            { fact: "wikidata.same", value: "Q77", source: "me", status: "chosen" },
            { fact: "institution", value: "University of Twente", source: "orcid", status: "confirmed" },
            { fact: "institution", value: "Somewhere Else", source: "wikidata", status: "suggested", via: "Q66" },
            { fact: "birth.year", value: "1963", source: "wikidata", status: "suggested", via: "Q66" },
            { fact: "birth.year", value: "1964", source: "wikidata", status: "suggested", via: "Q77" },
            { fact: WV_PP_NAME_FACT, value: "D. Lostrel", source: "orcid", status: "confirmed" },
            { fact: WV_PP_NAME_FACT, value: "Dieter Lostrel", source: "wikidata", status: "suggested", via: "Q66" },
            { fact: "link.advisor", value: "Sievert Grosswind", source: "wikidata", status: "suggested", via: "Q66", ref: { orcid: "0000-0000-0007-1010" } },
            { fact: "openalex", value: "A9999", source: "wikidata", status: "suggested", via: "Q66" },
        );
        return r;
    };

    it("the rejected item's lines are out of the live lines; the kept item's stay", () => {
        const r = lostrel();
        expect(wvPpWdNot(r)).to.deep.equal(["Q66"]);
        const live = wvPpLiveLines(r);
        expect(live.filter((l) => l.via === "Q66")).to.deep.equal([]);
        expect(live.filter((l) => l.via === "Q77")).to.have.length(1);
        expect(r.lines).to.have.length(12);
    });

    it("out of the shown values and the groups: no conflict on the institution", () => {
        const r = lostrel();
        expect(wvPpShown(r, "institution").map((s) => [s.value, s.values, s.conflict])).to.deep.equal([["University of Twente", 1, false]]);
        expect(wvPpGroups(r, "institution")).to.have.length(1);
        expect(wvPpShown(r, "birth.year").map((s) => s.value)).to.deep.equal(["1964"]);
        expect(wvPpConflicts(r)).to.deep.equal([]);
    });

    it("out of the name forms (author matching, Citing my work)", () => {
        expect(wvPpNameForms(lostrel())).to.deep.equal(["D. Lostrel"]);
    });

    it("out of the ids the fetches go by, and of the link queue and relation views", () => {
        const r = lostrel();
        expect(wvPpIds(r, "openalex")).to.deep.equal([]);
        expect(wvPpLinkQueue([r])).to.deep.equal([]);
        expect(wvTrPeopleViews([r])).to.deep.equal([]);
    });

    it("the same lines count again once the item is restored", () => {
        const r = lostrel();
        expect(wvPpAct(r, "wikidata.same", "Q66", "restore")).to.equal(true);
        expect(wvPpWdNot(r)).to.deep.equal([]);
        expect(wvPpNameForms(r)).to.deep.equal(["D. Lostrel", "Dieter Lostrel"]);
        expect(wvPpIds(r, "openalex")).to.deep.equal(["A9999"]);
    });

    it("a kept same-person item names the person; a rejected one does not", () => {
        const r = lostrel();
        expect(wvPpRecordIs(r, { wikidata: "Q77" })).to.equal(true);
        expect(wvPpRecordIs(r, { wikidata: "Q55" })).to.equal(true);
        expect(wvPpRecordIs(r, { wikidata: "Q66" })).to.equal(false);
        expect(wvPpWdItems(r)).to.deep.equal({ own: "Q55", also: ["Q77"] });
    });

    it("a record with no via line reads exactly as before (the no-op proof)", () => {
        const r = wvPpNewRecord("p0", "Thoranel", "Mette-Jane", NOW);
        wvPpMerge(r, [
            { fact: "institution", value: "MarFlo", source: "orcid", status: "suggested" },
            { fact: "institution", value: "Ecole polytechnique", source: "scholar", status: "suggested" },
            { fact: WV_PP_NAME_FACT, value: "M.-J. Thoranel", source: "items", status: "suggested" },
            { fact: "link.advisor", value: "Sigmar Thorvelsen", source: "thesesfr", status: "suggested" },
        ], "2026-12-01");
        expect(wvPpLiveLines(r)).to.equal(r.lines);
        const groups = wvPpGroups(r, "institution");
        expect(groups.map((g) => g.map((l) => l.value))).to.deep.equal([["MarFlo"], ["Ecole polytechnique"]]);
        expect(wvPpShown(r, "institution").map((s) => s.value)).to.deep.equal(["MarFlo"]);
        expect(wvPpNameForms(r)).to.deep.equal(["M.-J. Thoranel"]);
    });
});

describe("lib/people-record -- genealogy: hidden works (trees plan Phase A, step 7; Q5)", () => {
    it("hiddenWorks are kept on load: an id each, once; DOI kept; bad entries dropped", () => {
        const r = wvPpNormalizeRecord({
            id: "p1", last: "Lostrel", first: "Dorvin", lines: [], hiddenWorks: [
                { id: "W123", doi: "10.1017/jfm.2020.1", title: "A homonym's paper", at: "2026-12-01" },
                { id: "W123", title: "twice" },
                { id: "", title: "no id" },
                { title: "no id either" },
                "W9",
                { id: "item:1/ABCD1234", title: "", at: "" },
            ],
        })!;
        expect(r.hiddenWorks).to.deep.equal([
            { id: "W123", doi: "10.1017/jfm.2020.1", title: "A homonym's paper", at: "2026-12-01" },
            { id: "item:1/ABCD1234", title: "", at: "" },
        ]);
        expect(wvPpNormalizeRecord({ id: "p2", last: "X", first: "", lines: [], hiddenWorks: [] })).to.not.have.property("hiddenWorks");
    });

    it("a work is matched by its id, else by its DOI (case aside)", () => {
        const r = { hiddenWorks: [{ id: "W123", doi: "10.1017/JFM.2020.1", title: "", at: "" }] };
        expect(wvPpHiddenWorkMatch(r, { id: "W123" })).to.equal(true);
        expect(wvPpHiddenWorkMatch(r, { id: "W999", doi: "10.1017/jfm.2020.1" })).to.equal(true);
        expect(wvPpHiddenWorkMatch(r, { id: "W999", doi: "10.1017/jfm.2020.2" })).to.equal(false);
        expect(wvPpHiddenWorkMatch(r, { id: "W999" })).to.equal(false);
        expect(wvPpHiddenWorkMatch({}, { id: "W123" })).to.equal(false);
    });

    it("merging two records joins their hidden works by id", () => {
        const keep = wvPpNewRecord("pk", "Lostrel", "Dorvin", NOW);
        const drop = wvPpNewRecord("pd", "Lostrel", "D.", NOW);
        keep.hiddenWorks = [{ id: "W1", title: "a", at: "2026-12-01" }];
        drop.hiddenWorks = [{ id: "W1", title: "a again", at: "2026-12-02" }, { id: "W2", title: "b", at: "2026-12-02" }];
        wvPpMergeInto(keep, drop);
        expect(keep.hiddenWorks!.map((h) => [h.id, h.title])).to.deep.equal([["W1", "a"], ["W2", "b"]]);
    });

    it("Q5: a work hidden on the You record is not counted, whatever the toggles", () => {
        const art = { id: "W1", oaType: "article", doi: "10.1/a" };
        const hidden = [{ id: "W1", title: "", at: "" }];
        expect(wvCtCounted(art, null, hidden)).to.equal(false);
        expect(wvCtCounted(art, { add: ["W1"], drop: [] }, hidden)).to.equal(false);
        expect(wvCtCounted({ id: "W2", oaType: "article", doi: "10.1/A" }, null, [{ id: "W9", doi: "10.1/a", title: "", at: "" }])).to.equal(false);
        // No hidden works: as before.
        expect(wvCtCounted(art, null)).to.equal(true);
        expect(wvCtCounted(art, null, [])).to.equal(true);
        expect(wvCtCountedOf([art, { id: "W2", oaType: "article" }], null, hidden).map((w) => w.id)).to.deep.equal(["W2"]);
    });
});

describe("lib/people-store -- genealogy: data safety (trees plan Phase A)", () => {
    // A record carrying EVERY field the store knows, the shipped ones and the new ones.
    const everything = (): Record<string, unknown> => ({
        id: "p1", last: "Lostrel", first: "Dorvin", nameBy: "me", variants: [],
        lines: [
            { fact: "orcid", value: "0000-0002-1825-0097", source: "orcid", status: "confirmed", url: "https://orcid.org/0000-0002-1825-0097", date: "2026-12-01" },
            { fact: "institution", value: "University of Twente", source: "me", status: "chosen", years: "1998–2026", isNew: true,
                ev: { group: null, key: "ABCD1234", page: "3", quote: "Physics of Fluids group", title: "A paper" } },
            { fact: WV_PP_NAME_FACT, value: "D. Lostrel", source: "items", status: "suggested" },
            { fact: "link.advisor", value: "Sievert Grosswind", source: "items", status: "suggested", ref: { orcid: "0000-0000-0007-1010" }, thesis: "item:1/ABCD1234" },
            { fact: "link.mentor", value: "Leor Kadrovan", source: "wikidata", status: "suggested", ref: { wikidata: "Q1" }, rev: true, via: "Q77",
                sourceRefs: [{ url: "https://example.org/ref", label: "A page" }, { qid: "Q2" }] },
            { fact: "link.committee", value: "Anne Martin", source: "thesesfr", status: "confirmed", juryRole: "examiner,chair", thesis: "2016PA066123" },
            { fact: "wikidata.same", value: "Q77", source: "me", status: "chosen" },
            { fact: "academictree", value: "123", source: "academictree", status: "suggested" },
            { fact: "mgp", value: "7298", source: "wikidata", status: "suggested" },
            { fact: "astrogen", value: "1234", source: "wikidata", status: "suggested" },
            { fact: "inspire", value: "D.Lostrel.1", source: "wikidata", status: "suggested" },
            // Format 3 (ids140), found by themselves: no format of their own.
            { fact: "scholar", value: "abcdefghijkl", source: "wikidata", status: "suggested" },
            { fact: "hal", value: "a-person", source: "hal", status: "suggested" },
            { fact: "profile.other", value: "Loop profile 12", source: "orcid", status: "confirmed", page: "https://loop.example.org/12" },
        ],
        followed: true, check: false, notes: "met at APS DFD",
        from: { lib: 1, key: "ABCD1234", title: "A paper", doi: "10.1/x" }, aft: "4567",
        events: [{ id: "e1", date: "2026-11", what: "Seminar", where: "MarFlo", link: "https://example.org/s", note: "n" }],
        contact: [{ id: "c1", kind: "email", label: "work", value: "d@example.org" }],
        custom: [{ id: "f1", label: "Office", value: "B-12" }],
        notSame: ["p9"], tags: ["turbulence"], self: true,
        own: { add: ["W1"], drop: ["W2"] },
        hiddenWorks: [{ id: "W3", doi: "10.1/y", title: "A homonym's paper", at: "2026-12-01" }],
        created: "2026-11-29T10:00:00.000Z", modified: "2026-12-01T10:00:00.000Z",
    });

    it("round trip: a record with every field, the shipped and the new, reads back as itself", () => {
        const once = wvPpNormalizeRecord(everything())!;
        expect(once).to.deep.equal(everything());
        const twice = wvPpNormalizeRecord(JSON.parse(JSON.stringify(wvPpStoreDoc([once], null))).people[0]);
        expect(twice).to.deep.equal(once);
    });

    it("a store with a genealogy field is written as format 2, which this build reads and writes", () => {
        const doc = wvPpStoreDoc([wvPpNormalizeRecord(everything())!], null);
        expect(doc.v).to.equal(2);
        expect(wvPpStoreReadOnly({ status: "ok", doc })).to.equal("");
    });

    it("an older version: a B0 build (format 1 at most) opens that file read-only, never writes over it", () => {
        const doc = wvPpStoreDoc([wvPpNormalizeRecord(everything())!], null);
        // B0's own rule, as shipped in 1.4.0 (lib/people-store.ts at 2d0e9b5c): number and <= 1.
        const b0ReadOnly = (v: unknown) => (v == null ? "" : typeof v === "number" && v <= 1 ? "" : "newer");
        expect(b0ReadOnly(doc.v)).to.equal("newer");
    });

    it("a store with no genealogy field stays format 1, so 1.4.0 keeps writing it", () => {
        const r = wvPpNewRecord("p1", "Thoranel", "Mette-Jane", NOW);
        wvPpMerge(r, [{ fact: "institution", value: "MarFlo", source: "orcid", status: "suggested" }], "2026-12-01");
        expect(wvPpStoreDoc([r], null).v).to.equal(1);
        expect(wvPpStoreFormat([])).to.equal(1);
        const shipped = wvPpNormalizeRecord(everything())!;
        shipped.lines = shipped.lines.filter((l) => !WV_PP_FACTS_V2.includes(l.fact) && l.source !== "academictree");
        for (const l of shipped.lines) for (const k of WV_PP_LINE_FIELDS_V2) delete (l as unknown as Record<string, unknown>)[k];
        delete shipped.hiddenWorks;
        expect(wvPpStoreFormat([shipped])).to.equal(1);
        shipped.hiddenWorks = [];
        expect(wvPpStoreFormat([shipped])).to.equal(1, "an empty list is nothing to keep");
    });

    it("each genealogy fact, source and field alone makes format 2", () => {
        const base = (): Record<string, unknown> => ({ id: "p1", last: "X", first: "", lines: [{ fact: "web", value: "https://x.example", source: "me", status: "chosen" }] });
        expect(wvPpRecordIsV2(base())).to.equal(false);
        for (const f of WV_PP_FACTS_V2) expect(wvPpRecordIsV2({ ...base(), lines: [{ fact: f, value: "1", source: "me", status: "chosen" }] }), f).to.equal(true);
        expect(wvPpRecordIsV2({ ...base(), lines: [{ fact: "web", value: "1", source: "academictree", status: "suggested" }] })).to.equal(true);
        for (const k of WV_PP_LINE_FIELDS_V2) expect(wvPpRecordIsV2({ ...base(), lines: [{ fact: "web", value: "1", source: "me", status: "chosen", [k]: "x" }] }), k).to.equal(true);
        expect(wvPpRecordIsV2({ ...base(), hiddenWorks: [{ id: "W1" }] })).to.equal(true);
        expect(wvPpRecordIsV2(null)).to.equal(false);
        expect(wvPpRecordIsV2("p1")).to.equal(false);
    });

    it("the facts of format 2 are exactly the facts this port added (format 1's are the shipped ones)", () => {
        const shipped = ["orcid", "openalex", "idref", "wikidata", WV_PP_NAME_FACT, "position", "institution", "country", "phd.institution",
            "phd.country", "phd.year", "phd.thesis", "birth.year", "web", "link.advisor", "link.coadvisor", "link.postdoc", "link.lab",
            "link.linked", "link.student"];
        expect(WV_PP_FACTS.map((d) => d.key).filter((k) => !shipped.includes(k) && !WV_PP_FACTS_V3.includes(k) && !WV_PP_FACTS_V4.includes(k) && !WV_PP_FACTS_V5.includes(k) && !WV_PP_FACTS_V6.includes(k)).sort()).to.deep.equal([...WV_PP_FACTS_V2].sort());
        expect(Object.keys(WV_PP_SOURCES).filter((k) => !["orcid", "openalex", "thesesfr", "idref", "wikidata", "radar", "items", "me", ...WV_PP_SOURCES_V3, ...WV_PP_SOURCES_V4, ...WV_PP_SOURCES_V5, ...WV_PP_SOURCES_V7].includes(k))).to.deep.equal([...WV_PP_SOURCES_V2]);
    });

    it("a damaged file: wrong types in the new fields are dropped, the rest of the record is kept, nothing throws", () => {
        const bad = {
            id: "p1", last: "Lostrel", first: "Dorvin",
            lines: [
                { fact: "link.mentor", value: "Leor Kadrovan", source: "wikidata", status: "suggested", via: 42, rev: "yes", sourceRefs: { url: "https://x" }, juryRole: ["chair"], thesis: 7 },
                { fact: "academictree", value: "123", source: "nobody", status: "suggested" },
                { fact: "link.unknown", value: "Z", source: "wikidata", status: "suggested" },
                null, "line", { fact: "orcid" },
            ],
            hiddenWorks: "W1",
            own: "nonsense",
        };
        const r = wvPpNormalizeRecord(bad)!;
        expect(r.lines).to.deep.equal([{ fact: "link.mentor", value: "Leor Kadrovan", source: "wikidata", status: "suggested" }]);
        expect(r).to.not.have.property("hiddenWorks");
        expect(wvPpNormalizeRecord({ id: "p2", last: "X", first: "", hiddenWorks: [null, 3, { id: 5 }] })).to.not.have.property("hiddenWorks");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: 8, people: [bad] } })).to.equal("newer");
        expect(wvPpStoreReadOnly({ status: "ok", doc: { v: "2", people: [] } })).to.equal("newer");
    });

    // review350 M1 (2026-12-26): a line with the name alone let the second of two different iDs in, in two orders of six.
    it("an advisor's name alone, and two different ORCID iDs of that name: two people, in every order", () => {
        const L = (source: string, ref?: object) => ({ fact: "link.advisor", value: "Rae Fewcombe", source, status: "suggested", ...(ref ? { ref } : {}) });
        const perms = <T,>(a: T[]): T[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
        const n = (ls: object[]) => perms(ls).map((lines) => wvPpGroups({ id: "p1", last: "Thoranel", first: "Mette-Jane", lines } as unknown as WvPpRecord, "link.advisor").length);
        const a = L("orcid", { orcid: "0000-0001-0000-0001" }), b = L("idref", { orcid: "0000-0002-0000-0002" }), q = L("wikidata", { wikidata: "Q1" });
        expect(n([L("me"), a, b])).to.deep.equal([2, 2, 2, 2, 2, 2]);
        expect(n([a, q, L("idref", { orcid: "0000-0001-0000-0001", wikidata: "Q2" })])).to.deep.equal([2, 2, 2, 2, 2, 2]);
        expect(n([L("me"), a, q]), "nothing says they are two").to.deep.equal([1, 1, 1, 1, 1, 1]);
    });
    it("read again: an advisor from two items is two lines; two references stay two; the own item is not its own double", () => {
        const adv = { fact: "link.advisor", value: "Dorvin Lostrel", source: "wikidata", status: "suggested" };
        const r = wvPpNormalizeRecord({ id: "p1", last: "Quill", first: "Ada", lines: [adv, { ...adv, via: "Q9000077" }] })!;
        expect(r.lines.map((l) => l.via)).to.deep.equal([undefined, "Q9000077"]);
        expect(wvPpSourceRefsNorm([{ qid: "Q9000001" }, { qid: "Q9000002" }])).to.deep.equal([{ qid: "Q9000001" }, { qid: "Q9000002" }]);
        r.lines.push({ fact: "wikidata", value: "Q9000055", source: "me", status: "chosen" }, { fact: "wikidata.same", value: "Q9000055", source: "me", status: "chosen" }, { fact: "wikidata.same", value: "Q9000077", source: "me", status: "chosen" });
        expect(wvPpWdItems(r)).to.deep.equal({ own: "Q9000055", also: ["Q9000077"] });
    });
});
