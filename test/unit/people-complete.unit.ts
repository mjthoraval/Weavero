// Node-tier unit tests for the choices behind Look Up What Is Missing (srcauto140; the master, 2026-12-22 13:07: "unit
// cases first for the choices (record by shared works, France sign, 429)"): lib/people-sources.ts. The people, the
// papers and the ids are made up; the shapes are those Semantic Scholar's batch request answered on 2026-12-22 (papers in
// the order asked, null for a DOI it does not know, `abstract` null or absent when it has none).
import { expect } from "chai";
import { WV_PP_RETRY, WV_PP_RETRY_KEY, WV_PP_RETRY_SHORT, wvPpFranceSign, wvPpKeepAbstracts, wvPpRetryWait, wvPpS2Abstracts, wvPpS2Pick, wvPpScholarLinks, wvPpS2Figures } from "../../src/lib/people-sources";
import type { WvPpS2Paper, WvPpWork } from "../../src/lib/people-sources";
import { wvPpAct, wvPpMerge, wvPpNewRecord } from "../../src/lib/people-record";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";

const NOW = new Date("2026-12-22T10:00:00Z");
const blank = () => wvPpNewRecord("c1", "Marlow", "Ines", NOW);
const give = (r: WvPpRecord, rows: Array<[string, string, WvPpLine["source"]]>) => wvPpMerge(r, rows.map(([fact, value, source]) => ({ fact, value, source, status: "suggested" as const })), "2026-12-20");
/** A paper by its authors, "id:name". */
const paper = (...au: string[]): WvPpS2Paper => ({ authors: au.map((a) => ({ authorId: a.split(":")[0], name: a.split(":")[1] })) });
const times = (n: number, p: WvPpS2Paper) => Array.from({ length: n }, () => p);

describe("lib/people-sources -- Semantic Scholar's record, by the works in common", () => {
    it("the main record, not the small one split off, whichever comes first", () => {
        const papers = [paper("9:Ines Marlow", "2:Bo Lime"), ...times(4, paper("1:I. Marlow", "2:Bo Lime")), null];
        expect(wvPpS2Pick(papers, "Marlow", "Ines")).to.deep.equal({ id: "1", shared: 4, of: 5, others: 1 });
    });

    it("a co-author on as many of the works, or on more, is never taken for the researcher", () => {
        expect(wvPpS2Pick([...times(3, paper("1:Ines Marlow", "2:Bo Lime")), paper("2:Bo Lime")], "Marlow", "Ines").id).to.equal("1");
    });

    it("two records with as many works: none; one shared work of several: none; the only work: it", () => {
        expect(wvPpS2Pick([paper("1:Ines Marlow"), paper("2:I. Marlow")], "Marlow", "Ines").id, "a tie").to.equal("");
        expect(wvPpS2Pick([paper("1:Ines Marlow", "2:Ines Marlow")], "Marlow", "Ines").id, "two of that name on one paper").to.equal("");
        expect(wvPpS2Pick([paper("1:Ines Marlow"), ...times(5, paper("3:Cy Plum"))], "Marlow", "Ines").id, "one of six").to.equal("");
        expect(wvPpS2Pick([paper("1:Ines Marlow", "3:Cy Plum")], "Marlow", "Ines").id).to.equal("1");
        expect(wvPpS2Pick([null, { authors: [] }], "Marlow", "Ines")).to.deep.equal({ id: "", shared: 0, of: 0, others: 0 });
    });

    it("a record the user rejected is not taken again: the next one of that name on enough works, or none", () => {
        const papers = [...times(4, paper("1:Ines Marlow", "2:Bo Lime")), ...times(2, paper("9:I. Marlow", "2:Bo Lime"))];
        expect(wvPpS2Pick(papers, "Marlow", "Ines")).to.deep.equal({ id: "1", shared: 4, of: 6, others: 1 });
        expect(wvPpS2Pick(papers, "Marlow", "Ines", ["1"]).id).to.equal("9");
        expect(wvPpS2Pick(papers, "Marlow", "Ines", ["1", "9"]).id).to.equal("");
    });

    it("a name written otherwise: the one author on all of five works, when nobody else is on more than half", () => {
        const alone = [paper("1:Inès de Marlowe", "2:A B"), paper("1:Inès de Marlowe", "3:C D"), ...times(3, paper("1:Inès de Marlowe", "4:E F"))];
        expect(wvPpS2Pick(alone, "Marlow", "Ines").id, "the other is on three of five").to.equal("");
        alone[4] = paper("1:Inès de Marlowe");
        expect(wvPpS2Pick(alone, "Marlow", "Ines").id).to.equal("1");
        expect(wvPpS2Pick(alone.slice(0, 4), "Marlow", "Ines").id, "four works are too few").to.equal("");
    });

    it("an author without an id (Semantic Scholar's null) is nobody", () => {
        expect(wvPpS2Pick([{ authors: [{ authorId: null, name: "Ines Marlow" }] }], "Marlow", "Ines").id).to.equal("");
    });
    it("an author listed twice on one paper counts once; a stranger on three works of five is nobody", () => {
        expect(wvPpS2Pick([paper("1:Ines Marlow", "1:Ines Marlow"), paper("2:I. Marlow")], "Marlow", "Ines").id, "a tie").to.equal("");
        expect(wvPpS2Pick([paper("1:Cy Plum", "2:A B"), paper("1:Cy Plum", "3:C D"), paper("1:Cy Plum"), paper("4:E F"), paper("5:G H")], "Marlow", "Ines").id).to.equal("");
    });
});

describe("lib/people-sources -- Semantic Scholar's abstracts", () => {
    it("by the DOI asked, in the order asked; none for an unknown paper, an empty abstract or another paper's answer", () => {
        const got = wvPpS2Abstracts([{ externalIds: { DOI: "10.5555/ONE" }, abstract: " Drops  spread.\n" }, null, { externalIds: { DOI: "10.5555/three" }, abstract: null },
            { externalIds: { DOI: "10.5555/other" }, abstract: "Not this paper." }, { externalIds: {}, abstract: "No DOI said." }], ["10.5555/one", "10.5555/two", "10.5555/three", "10.5555/four", "10.5555/five"]);
        expect([...got]).to.deep.equal([["10.5555/one", "Drops spread."], ["10.5555/five", "No DOI said."]]);
    });

    it("a later Refresh keeps them while OpenAlex has none, with their source and day; OpenAlex's own wins", () => {
        const w = (id: string, more: Partial<WvPpWork>): WvPpWork => ({ id, doi: "10.5555/" + id, title: id, year: 2020, venue: "", authors: [], nAuthors: 0, ...more });
        const prev = [w("a", { abstract: "From S2.", absSrc: "s2", absDate: "2026-12-22" }), w("b", { abstract: "From S2.", absSrc: "s2", absDate: "2026-12-22" }), w("c", { abstract: "Old, OpenAlex's." })];
        const now = wvPpKeepAbstracts([w("a", {}), w("b", { abstract: "OpenAlex now." }), w("c", {}), w("d", {})], prev);
        expect(now.map((x) => [x.abstract, x.absSrc])).to.deep.equal([["From S2.", "s2"], ["OpenAlex now.", undefined], [undefined, undefined], [undefined, undefined]]);
        expect(now[0].absDate).to.equal("2026-12-22");
    });
    it("kept by the DOI, when OpenAlex has given the paper another id", () => {
        const w = (id: string, doi: string, more: Partial<WvPpWork> = {}): WvPpWork => ({ id, doi, title: "Drops", year: 2020, venue: "", authors: [], nAuthors: 0, ...more });
        const [now] = wvPpKeepAbstracts([w("W9", "10.5555/drop")], [w("W1", "10.5555/DROP", { abstract: "From S2.", absSrc: "s2", absDate: "2026-12-22" })]);
        expect([now.abstract, now.absSrc, now.absDate]).to.deep.equal(["From S2.", "s2", "2026-12-22"]);
    });
});

describe("lib/people-sources -- asking a busy service again", () => {
    it("a 429 and a 503: the Retry-After, at least a second, else 5 s then 20 s; three tries in all", () => {
        expect(wvPpRetryWait(429, null, 0, 0)).to.equal(5000);
        expect(wvPpRetryWait(503, null, 1, 5000)).to.equal(20000);
        expect(wvPpRetryWait(429, 7, 0, 0)).to.equal(7000);
        expect(wvPpRetryWait(429, 0, 0, 0), "never at once").to.equal(1000);
        expect(wvPpRetryWait(429, null, WV_PP_RETRY.tries - 1, 25000), "the third refusal is the last").to.equal(null);
    });
    it("anything else is not asked again, nor a wait past a minute in all", () => {
        for (const st of [0, 400, 404, 500]) expect(wvPpRetryWait(st, null, 0, 0), String(st)).to.equal(null);
        expect(wvPpRetryWait(429, 61, 0, 0)).to.equal(null);
        expect(wvPpRetryWait(429, 40, 1, 30000)).to.equal(null);
        expect(wvPpRetryWait(429, 30, 1, 30000)).to.equal(30000);
        // Semantic Scholar without a key: once more, within five seconds.
        expect(wvPpRetryWait(429, null, 0, 0, WV_PP_RETRY_SHORT)).to.equal(3000);
        expect(wvPpRetryWait(429, null, 1, 3000, WV_PP_RETRY_SHORT)).to.equal(null);
        expect(wvPpRetryWait(429, 6, 0, 0, WV_PP_RETRY_SHORT)).to.equal(null);
    });
    it("Semantic Scholar with a key: five tries, longer and longer waits inside the same minute; its Retry-After first (keycheck140)", () => {
        const waits: Array<number | null> = [];
        for (let i = 0, waited = 0; ; i++) { const ms = wvPpRetryWait(429, null, i, waited, WV_PP_RETRY_KEY); waits.push(ms); if (ms === null) break; waited += ms; }
        expect(waits).to.deep.equal([5000, 10000, 20000, 20000, null]);
        expect(wvPpRetryWait(429, 30, 0, 0, WV_PP_RETRY_KEY)).to.equal(30000);
        expect(wvPpRetryWait(429, 61, 0, 0, WV_PP_RETRY_KEY)).to.equal(null);
        expect(wvPpRetryWait(403, null, 0, 0, WV_PP_RETRY_KEY)).to.equal(null);
    });
});

describe("lib/people-sources -- a sign of France", () => {
    const inst = (country_code: string, years: number[]) => ({ institution: { country_code }, years });
    it("none for someone with no tie to France, whatever the sources answered", () => {
        const r = blank();
        give(r, [["country", "NL", "openalex"], ["phd.country", "US", "orcid"], ["openalex", "A5000000001", "openalex"]]);
        expect(wvPpFranceSign(r, null, 0)).to.equal(false);
        expect(wvPpFranceSign(r, { openalex: { A5000000001: { last_known_institutions: [{ country_code: "NL" }], affiliations: [inst("NL", [2001, 2002]), inst("FR", [2010])] } }, orcid: {} }, 0),
            "one French year among an OpenAlex profile's works can be one paper's mistake").to.equal(false);
    });
    it("a country, a PhD, an IdRef id, a value of theses.fr; not one the user rejected", () => {
        for (const row of [["country", "FR", "orcid"], ["phd.country", "FR", "orcid"], ["idref", "12345678X", "idref"], ["phd.thesis", "Gouttes", "thesesfr"]] as Array<[string, string, WvPpLine["source"]]>) {
            const r = blank();
            give(r, [row]);
            expect(wvPpFranceSign(r, null, 0), row.join(" ")).to.equal(true);
            wvPpAct(r, row[0], row[1], "reject");
            expect(wvPpFranceSign(r, null, 0), row.join(" ") + ", rejected").to.equal(false);
        }
    });
    it("somebody of that name on theses.fr; a French institution, past ones too", () => {
        const r = blank();
        expect(wvPpFranceSign(r, null, 1), "a hit").to.equal(true);
        expect(wvPpFranceSign(r, { openalex: { A1: { last_known_institutions: [{ country_code: "FR" }] } } }, 0)).to.equal(true);
        expect(wvPpFranceSign(r, { openalex: { A1: { affiliations: [inst("FR", [2010, 2011])] } } }, 0)).to.equal(true);
        const orcid = { "activities-summary": { employments: { "affiliation-group": [{ summaries: [{ "employment-summary": { "end-date": { year: { value: "2012" } }, organization: { name: "A Lab", address: { country: "FR" } } } }] }] } } };
        expect(wvPpFranceSign(r, { orcid }, 0), "a job that ended").to.equal(true);
        give(r, [["openalex", "A5000000001", "openalex"]]);
        wvPpAct(r, "openalex", "A5000000001", "reject");
        expect(wvPpFranceSign(r, { openalex: { A5000000001: { last_known_institutions: [{ country_code: "FR" }] } } }, 0), "a profile that is not theirs").to.equal(false);
        // The record of an iD the user rejected or changed (pplrev141d).
        const iD = "0000-0002-1825-0097", theirs = { ...orcid, "orcid-identifier": { path: iD } };
        give(r, [["orcid", iD, "orcid"]]);
        expect(wvPpFranceSign(r, { orcid: theirs }, 0)).to.equal(true);
        wvPpAct(r, "orcid", iD, "reject");
        expect(wvPpFranceSign(r, { orcid: theirs }, 0), "an ORCID record that is not theirs").to.equal(false);
        wvPpAct(r, "orcid", iD, "restore");
        expect(wvPpFranceSign(r, { orcid: theirs }, 0), "restored").to.equal(true);
    });
    it("each sign by itself, and what only looks like one", () => {
        const with1 = (fact: string, value: string, source: WvPpLine["source"]) => { const r = blank(); r.lines.push({ fact, value, source, status: "suggested" }); return r; };
        const job = (country: string) => ({ "activities-summary": { employments: { "affiliation-group": [{ summaries: [{ "employment-summary": { organization: { name: "A Lab", address: { country } } } }] }] } } });
        const A = "A5000000001", theirs = with1("openalex", A, "openalex"), home = { institution: { id: "https://openalex.org/I1", country_code: "NO" }, years: [2001, 2002] };
        expect(wvPpFranceSign(with1("birth.year", "1963", "idref"), null, 0), "a value of IdRef's").to.equal(true);
        expect(wvPpFranceSign(with1("name.other", "FR", "orcid"), null, 0), "initials are no country").to.equal(false);
        expect(wvPpFranceSign(blank(), { orcid: job("NL") }, 0), "a job elsewhere").to.equal(false);
        expect(wvPpFranceSign(theirs, { openalex: { [A]: { last_known_institutions: [{ country_code: "FR" }] } } }, 0), "their own profile").to.equal(true);
        expect(wvPpFranceSign(theirs, { openalex: { [A]: { last_known_institutions: [{ id: "https://openalex.org/I2", country_code: "FR" }], affiliations: [home] } } }, 0), "a last place without years").to.equal(true);
        expect(wvPpFranceSign(theirs, { openalex: { [A]: { affiliations: [{ institution: null, years: [2001, 2002] }] } } }, 0)).to.equal(false);
    });
});

describe("lib/people-sources -- a Google Scholar profile nobody confirmed (ids140's fact \"scholar\")", () => {
    const A = "AbCdEfGhIjKl", B = "zzzzzzzzzzzz";
    it("the ones a source only suggests: each once, with its address and who gives it; never one the user rejected", () => {
        const r = blank();
        give(r, [["scholar", A, "wikidata"], ["scholar", B, "wikidata"], ["web", "https://example.org/marlow", "orcid"]]);
        expect(wvPpScholarLinks(r)).to.deep.equal([{ user: A, url: "https://scholar.google.com/citations?user=" + A, sources: ["wikidata"] }, { user: B, url: "https://scholar.google.com/citations?user=" + B, sources: ["wikidata"] }]);
        wvPpAct(r, "scholar", A, "reject");
        expect(wvPpScholarLinks(r).map((l) => l.user)).to.deep.equal([B]);
    });
    it("nothing to ask once ORCID gives one, or the user kept one", () => {
        const r = blank();
        give(r, [["scholar", A, "wikidata"], ["scholar", B, "wikidata"]]);
        wvPpAct(r, "scholar", B, "keep");
        expect(wvPpScholarLinks(r)).to.deep.equal([]);
        const o = blank();
        wvPpMerge(o, [{ fact: "scholar", value: A, source: "orcid", status: "confirmed" }, { fact: "scholar", value: B, source: "wikidata", status: "suggested" }], "2026-12-20");
        expect(wvPpScholarLinks(o)).to.deep.equal([]);
    });
    it("the figures of the record: zero is a figure, a missing one is none; only an address of theirs is kept", () => {
        const a = { authorId: "77", name: "Ines Marlow", url: "https://www.semanticscholar.org/author/Ines-Marlow/77", hIndex: 0, citationCount: 80, paperCount: 12 };
        expect(wvPpS2Figures(a, "2026-12-22")).to.deep.equal({ id: "77", name: "Ines Marlow", url: a.url, h: 0, cites: 80, papers: 12, date: "2026-12-22" });
        expect(wvPpS2Figures({ ...a, url: "http://elsewhere.example/", paperCount: null }, "2026-12-22")).to.include({ url: "https://www.semanticscholar.org/author/77", papers: 0 });
        for (const no of [null, {}, { ...a, authorId: null }, { ...a, hIndex: null }, { ...a, citationCount: undefined }]) expect(wvPpS2Figures(no, "2026-12-22")).to.equal(null);
    });
});
