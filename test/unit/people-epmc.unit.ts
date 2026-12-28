// Europe PMC's works beside OpenAlex's (srcmore140; the Weavero master, 2026-12-22 18:33): what is one work, what is a preprint
// of a listed one, what has a row of its own. Shapes recorded from www.ebi.ac.uk/europepmc on 2026-12-22, invented works.
import { expect } from "chai";
import { wvPpEpmcAbsOld, wvPpEpmcAbstracts, wvPpEpmcAbsUrl, wvPpEpmcAuthors, wvPpEpmcJoin, wvPpEpmcKeep, wvPpEpmcListUrl, wvPpEpmcPage, wvPpEpmcText, wvPpEpmcWork, wvPpEpmcWorks } from "../../src/lib/people-epmc";
import { wvPpKeepAbstracts } from "../../src/lib/people-sources";

const TITLE = "Drops that never land on a heated plate";
const row = (o: object) => ({ id: "100", source: "MED", pmid: "100", doi: "10.5555/A.1", title: TITLE + ".", authorString: "Ondarra U, van der Beek RS.", pubYear: "2020", journalTitle: "J Invented Flows", pubType: "journal article", ...o });
const pre = (o: object) => ({ id: "PPR7", source: "PPR", doi: "10.5555/pre.7", title: TITLE, authorString: "Ondarra U, van der Beek RS.", pubYear: "2019", pubType: "preprint", bookOrReportDetails: { publisher: "bioRxiv" }, ...o });
const list = (...rs: object[]) => wvPpEpmcWorks({ hitCount: rs.length, resultList: { result: rs } })!;
const oa = (o: object = {}) => ({ id: "W1", doi: "10.5555/a.1", title: TITLE, year: 2020, authors: ["Ute Ondarra", "Rae van der Beek"], ...o });
const told = (j: ReturnType<typeof wvPpEpmcJoin>) => ({ on: [...j.on].map(([id, x]) => [id, x.pmid || "", (x.pre || []).map((p) => p.id)]), extra: j.extra.map((e) => e.id) });

describe("lib/people-epmc", () => {
    it("the works of its answer, each once; another answer is none", () => {
        const [a, b, ...rest] = list(row({}), pre({}), row({ id: "PMC5", source: "PMC" }), row({ title: "" }), row({ id: "../x", doi: "", pmid: "" }));
        expect(rest).to.deep.equal([]);
        expect(a).to.deep.equal({ src: "MED", id: "100", doi: "10.5555/a.1", pmid: "100", title: TITLE, year: 2020, venue: "J Invented Flows", by: "Ondarra U, van der Beek RS", pre: false });
        expect([b.pre, b.pmid, b.venue]).to.deep.equal([true, "", "bioRxiv"]);
        expect(list()).to.deep.equal([]);
        for (const x of [null, {}, { resultList: {} }, "no"]) expect(wvPpEpmcWorks(x)).to.equal(null);
    });

    it("its markup goes, escaped or not; a smaller-than sign stays", () => {
        expect(wvPpEpmcText("The &lt;i&gt;Re&lt;/i&gt; &lt; 100 limit of H<sub>2</sub>O &amp; ice&#8217;s <h4>Results</h4>We saw")).to.equal("The Re < 100 limit of H2O & ice’s Results We saw");
        expect(wvPpEpmcText("a &unknown; b < c > d")).to.equal("a &unknown; b < c > d");
        expect(wvPpEpmcText("<p>One <i>two</i></p> three <i four")).to.equal("One two three <i four");
    });

    // Review 2026-12-27: all between the "<" of a comparison and the next ">" was lost.
    it("a comparison written against a letter that is also a tag's name is text; real tags still go", () => {
        const ABS = "The effect was weak (0.01<p<0.05) in group one. Group two did not respond at all. The drops were large (d > 3 mm) and bounced.";
        expect(wvPpEpmcText(ABS)).to.equal(ABS);
        expect(wvPpEpmcText(ABS.replace(/</g, "&lt;").replace(/>/g, "&gt;"))).to.equal(ABS);
        expect([...wvPpEpmcAbstracts({ resultList: { result: [row({ abstractText: "<h4>Results</h4>" + ABS })] } }).values()]).to.deep.equal(["Results " + ABS]);
        expect(list(row({ title: "Films with a<b and c>d." }))[0].title).to.equal("Films with a<b and c>d");
        expect(wvPpEpmcText("One<br/>two<br />three <p class=\"x y\" id='z'>four</p>five <a href=\"https://example.org/?a>b\" target=_blank>six</a>, H<sub >2</sub>O, <I>seven</I>")).to.equal("One two three four five six, H2O, seven");
    });

    it("a long text with tags that never close: read in one pass", () => {
        const many = 60000;
        for (const [tag, end] of [["<p ", ""], ["<i ", ""], ["<i ", "<p>"], ["<p a=\"", "<p>"], ["<p a=b c='", "<p>"], ["<p a", ">"]]) {
            const text = tag.repeat(many) + end, t0 = performance.now(), out = wvPpEpmcText(text);
            expect(performance.now() - t0, tag + end).to.be.below(500);
            expect(out.length, tag + end).to.equal((tag.repeat(many) + (end === "<p>" ? "" : end)).trim().length);
        }
    });

    it("its authors as names are written elsewhere", () => { expect(wvPpEpmcAuthors(list(row({ authorString: "Ondarra U, van der Beek RS, Consortium of Rain." }))[0])).to.deep.equal(["U Ondarra", "RS van der Beek", "Consortium of Rain"]); });

    it("the same DOI, whatever its case, or the same PubMed number: one work, which takes the number", () => {
        expect(told(wvPpEpmcJoin([oa()], list(row({}))))).to.deep.equal({ on: [["W1", "100", []]], extra: [] });
        expect(told(wvPpEpmcJoin([oa({ doi: "", pmid: "100", title: "Another title" })], list(row({ doi: "" }))))).to.deep.equal({ on: [["W1", "100", []]], extra: [] });
    });

    it("a preprint of one listed work, of its year or up to two years later: said in it, no row", () => {
        for (const y of ["2020", "2019", "2018"]) expect(told(wvPpEpmcJoin([oa()], list(pre({ pubYear: y })))), y).to.deep.equal({ on: [["W1", "", ["PPR7"]]], extra: [] });
        expect(told(wvPpEpmcJoin([oa()], list(row({}), pre({ title: "Drops, that never land on a Heated plate" }))))).to.deep.equal({ on: [["W1", "100", ["PPR7"]]], extra: [] });
        // Of a work only Europe PMC has.
        const j = wvPpEpmcJoin([], list(row({}), pre({})));
        expect([told(j).extra, [...j.preOf].map(([k, v]) => [k, v.map((p) => p.id)])]).to.deep.equal([["100"], [["MED/100", ["PPR7"]]]]);
    });

    it("any doubt: a row of its own", () => {
        const own = (works: ReturnType<typeof oa>[], ...rs: object[]) => told(wvPpEpmcJoin(works, list(...rs))).extra;
        expect(own([oa()], pre({ pubYear: "2017" })), "more than two years before").to.deep.equal(["PPR7"]);
        expect(own([oa()], pre({ pubYear: "2021" })), "after the article").to.deep.equal(["PPR7"]);
        expect(own([oa()], pre({ pubYear: "" })), "no year").to.deep.equal(["PPR7"]);
        expect(own([oa(), oa({ id: "W2", doi: "10.5555/b" })], pre({})), "two works of that title").to.deep.equal(["PPR7"]);
        expect(own([oa()], pre({ authorString: "Marsh A, Fewcombe R." })), "nobody in common").to.deep.equal(["PPR7"]);
        expect(own([oa({ title: "Drops on ice" })], pre({ title: "Drops on ice" })), "a short title").to.deep.equal(["PPR7"]);
        expect(own([oa()], row({ id: "101", pmid: "101", doi: "10.5555/other" })), "an article of the same title is no preprint").to.deep.equal(["101"]);
    });

    it("a work the user hid stays hidden", () => {
        expect(told(wvPpEpmcJoin([], list(row({}), pre({ title: "Something else that was never listed" })), (d) => d === "10.5555/a.1")).extra).to.deep.equal(["PPR7"]);
    });

    it("the addresses", () => {
        expect(wvPpEpmcListUrl("0000-0002-1825-0097")).to.equal("https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=AUTHORID%3A%220000-0002-1825-0097%22&resultType=lite&pageSize=1000&sort=P_PDATE_D%20desc&format=json");
        expect(wvPpEpmcPage({ src: "PPR", id: "PPR7" })).to.equal("https://europepmc.org/article/PPR/PPR7");
        expect(decodeURIComponent(wvPpEpmcAbsUrl([{ src: "MED", id: "100" }, { src: "PPR", id: "PPR7" }]))).to.include("query=(EXT_ID:100 AND SRC:MED) OR (EXT_ID:PPR7 AND SRC:PPR)&resultType=core&pageSize=25");
    });

    it("the abstracts by work, as plain text", () => {
        expect([...wvPpEpmcAbstracts({ resultList: { result: [row({ abstractText: "<h4>Aim</h4>To <i>see</i>." }), pre({}), null] } })]).to.deep.equal([["MED/100", "Aim To see."]]);
        expect(wvPpEpmcAbstracts(null).size).to.equal(0);
    });

    it("where a listed work's abstract can be asked for: its article there, before a preprint of it", () => {
        const at = (...rs: object[]) => wvPpEpmcJoin([oa({ id: "W1" })], list(...rs)).on.get("W1")?.at;
        expect(at(row({}))).to.equal("MED/100");
        expect(at(pre({}), row({})), "whatever the order").to.equal("MED/100");
        expect(at(pre({})), "a preprint's abstract is not the article's").to.equal(undefined);
    });

    it("a work of its own as the Publications list it", () => {
        const [a, b] = list(row({}), pre({}));
        expect(wvPpEpmcWork(a)).to.deep.equal({ id: "epmc-MED-100", doi: "10.5555/a.1", title: TITLE, year: 2020, venue: "J Invented Flows", authors: ["U Ondarra", "RS van der Beek"], nAuthors: 2, type: "journalArticle" });
        expect(wvPpEpmcWork({ ...b, abs: "Drops.", absDate: "2026-12-22" })).to.include({ id: "epmc-PPR-PPR7", type: "preprint", abstract: "Drops.", absSrc: "epmc", absDate: "2026-12-22" });
    });

    // peoplegaps150 (2026-12-26): the authors are cut at 600 characters, and the number of authors was that of the cut list.
    it("a paper of a large collaboration: the number of its authors, not of those kept", () => {
        const all = Array.from({ length: 900 }, (_, i) => "Ondarra" + i + " U");
        const [a] = list(row({ authorString: all.join(", ") + "." })), w = wvPpEpmcWork(a);
        expect(w.nAuthors).to.equal(900);
        expect([a.by.length, w.authors]).to.deep.equal([600, ["U Ondarra0", "U Ondarra1", "U Ondarra2"]]);
        const { n: _n, ...old } = a as typeof a & { n?: number };
        expect(wvPpEpmcWork(old).nAuthors, "a list kept before reads as it did").to.equal(wvPpEpmcAuthors(a).length);
        expect(list(row({}))[0], "nothing more is kept for a list that is whole").to.not.have.property("n");
    });

    it("read again, its list keeps the abstracts asked for before", () => {
        const had = list(row({}), pre({})).map((e) => ({ ...e, abs: "Of " + e.id, absDate: "2026-12-01" }));
        expect(wvPpEpmcKeep(list(row({}), row({ id: "9", pmid: "9", doi: "" })), had).map((e) => [e.id, e.abs, e.absDate])).to.deep.equal([["100", "Of 100", "2026-12-01"], ["9", undefined, undefined]]);
        expect(wvPpEpmcKeep(list(row({})), null)[0]).to.not.have.property("abs");
    });

    it("an abstract kept before it was kept whole is known as such, also after its list or OpenAlex's is read again", () => {
        const [e] = list(row({})), old = { ...e, abs: "A part.", absDate: "2026-12-20" }, whole = { ...old, absWhole: true };
        const again = (x: typeof old) => wvPpEpmcKeep(list(row({})), [x])[0];
        expect([old, again(old), whole, again(whole)].map((x) => wvPpEpmcAbsOld(wvPpEpmcWork(x)))).to.deep.equal([true, true, false, false]);
        expect(wvPpEpmcAbsOld(wvPpEpmcWork(e)), "none").to.equal(false);
        const kept = (x: typeof old) => wvPpKeepAbstracts([{ ...wvPpEpmcWork(e) }], [wvPpEpmcWork(x)])[0];
        expect([kept(old), kept(whole)].map((w) => [w.abstract, wvPpEpmcAbsOld(w)])).to.deep.equal([["A part.", true], ["A part.", false]]);
        expect(wvPpEpmcAbsOld({ abstract: "Another source's.", absSrc: "s2" })).to.equal(false);
    });
    it("another database's number is no PubMed number; the first of two copies; no year, no title, a wrong character; one name alone in common", () => {
        expect(list(row({ source: "CBA", pmid: undefined }))[0].pmid).to.equal("");
        expect(list(row({ pubYear: "" }))[0].year).to.equal(null);
        expect(list(row({ title: "" }), row({ id: "9", pmid: "9", doi: "", source: "med/x" }))).to.deep.equal([]);
        expect(wvPpEpmcText("a &#9999999; b")).to.equal("a &#9999999; b");
        expect(told(wvPpEpmcJoin([oa(), oa({ id: "W2" })], list(row({})))).on).to.deep.equal([["W1", "100", []]]);
        const no = [oa({ doi: "", pmid: "100" }), oa({ id: "W2", doi: "", pmid: "100" })];
        expect(told(wvPpEpmcJoin(no, list(row({ doi: "" })))).on).to.deep.equal([["W1", "100", []]]);
        expect(told(wvPpEpmcJoin([oa({ pmid: "100" })], list(row({ doi: "" }), row({ id: "PMC5", source: "PMC", pmid: undefined })))).on).to.deep.equal([["W1", "100", []]]);
        expect(told(wvPpEpmcJoin([oa({ authors: ["Consortium of Rain"] })], list(pre({ authorString: "Consortium of Rain." })))).extra).to.deep.equal([]);
    });
});
