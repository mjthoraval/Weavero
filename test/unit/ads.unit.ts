// SciX (NASA ADS): what is asked and how an answer is read (src/lib/ads.ts, ads150). Every answer here is invented.
import { expect } from "chai";
import { WV_AD_ON, WV_AD_Q_MOST, WV_AD_URL, wvAdBibcode, wvAdCited, wvAdExtra, wvAdGroups, wvAdHeaders, wvAdHoldOf, wvAdLeft, wvAdLists, wvAdPage, wvAdWorks } from "../../src/lib/ads";

const answer = (docs: object[], numFound = docs.length) => ({ responseHeader: { status: 0 }, response: { numFound, start: 0, docs } });
const work = (o: object) => ({ id: "W1", doi: "", title: "A film of air under a drop", year: "2010", authors: [], pub: "", ...o });

describe("SciX (NASA ADS) (lib/ads.ts)", () => {
    it("off until it was tried with a real key", () => {
        expect(WV_AD_ON).to.equal(false);
    });
    it("the key goes in the header, to ADS's own address over https alone", () => {
        expect(wvAdHeaders(WV_AD_URL.paper("10.5555/a.1"), " k1 ", { Accept: "x" })).to.deep.equal({ Accept: "x", Authorization: "Bearer k1" });
        for (const url of ["http://api.adsabs.harvard.edu/v1/", "https://api.adsabs.harvard.edu.example/", "https://scixplorer.org/", "https://api.openalex.org/works"]) expect(wvAdHeaders(url, "k1"), url).to.deep.equal({});
        expect(wvAdHeaders(WV_AD_URL.paper("10.5555/a.1"), "")).to.deep.equal({});
        for (const url of Object.values(WV_AD_URL).map((f) => (f as (d: unknown, n: number) => string)(f === WV_AD_URL.paper || f === WV_AD_URL.citing ? "10.5555/a.1" : ["10.5555/a.1"], 0))) expect(url).to.match(/^https:\/\/api\.adsabs\.harvard\.edu\/v1\/search\/query\?/).and.not.match(/abstract|key|token/);
    });
    it("a question is short enough, holds each paper once, and none that would break the quotes", () => {
        const dois = Array.from({ length: 90 }, (_x, i) => "10.5555/s0022112(09)99" + String(i).padStart(4, "0")), g = wvAdGroups([...dois, dois[3], '10.5555/a"b', "10.5555/a\\b", ""]);
        expect(g.flat()).to.deep.equal(dois);
        expect(g.length).to.be.within(3, 6);
        for (const l of g) expect(WV_AD_URL.names(l, 0).split("&q=")[1].length).to.be.at.most(WV_AD_Q_MOST);
        expect(decodeURIComponent(WV_AD_URL.lists(["10.5555/a.1", "10.5555/b.2"]).split("&q=")[1]).replace(/\+/g, " ")).to.equal('doi:("10.5555/a.1" OR "10.5555/b.2")');
        expect(WV_AD_URL.names(["10.5555/a.1"], 2000)).to.contain("&start=2000");
    });
    it("how often a paper is cited; -1 for one ADS lacks; no list is no answer", () => {
        expect(wvAdCited(answer([{ bibcode: "2010TeJD..1....1T", citation_count: 7 }, { bibcode: "2009arXiv", citation_count: 9 }]))).to.equal(9);
        expect(wvAdCited(answer([{ bibcode: "2010TeJD..1....1T", citation_count: 0 }]))).to.equal(0);
        expect(wvAdCited(answer([]))).to.equal(-1);
        for (const x of [null, "", {}, { message: "no" }, { response: {} }]) expect(wvAdCited(x)).to.equal(null);
    });
    it("a work: names as the other services write them, no tag in the title, its DOI bare", () => {
        const r = wvAdWorks(answer([{ bibcode: "2010TeJD..1....1T", doi: ["10.5555/A.1"], title: ["Drops of H<SUB>2</SUB>O  on a wall, p < 2"], year: "2010", pub: "Test Journal", author: ["Thoranel, Mette-Jane", "The Drop Team"] }, null as unknown as object, { bibcode: "x" }], 40));
        expect(r).to.deep.equal({ count: 40, works: [{ id: "ads:2010TeJD..1....1T", doi: "10.5555/a.1", title: "Drops of H2O on a wall, p < 2", year: "2010", authors: ["Mette-Jane Thoranel", "The Drop Team"], pub: "Test Journal" }] });
        expect(wvAdBibcode("ads:2010A&A...1....1T")).to.equal("2010A&A...1....1T");
        expect(wvAdBibcode("W12")).to.equal("");
        expect(wvAdPage("2010A&A...1....1T")).to.equal("https://ui.adsabs.harvard.edu/abs/2010A%26A...1....1T/abstract");
    });
    it("the lists: by DOI, none for a paper ADS lacks or has no list of", () => {
        const l = wvAdLists(answer([{ doi: ["10.5555/A.1"], reference: ["r1", "r2", "r1"] }, { doi: ["10.5555/b.2"] }, { doi: ["10.5555/z"], reference: ["r3"] }]), ["10.5555/a.1", "10.5555/b.2", "10.5555/c.3"]);
        expect(Array.from(l!)).to.deep.equal([["10.5555/a.1", ["ads:r1", "ads:r2"]], ["10.5555/b.2", []], ["10.5555/c.3", []]]);
        expect(wvAdLists({}, [])).to.equal(null);
    });
    it("what is new: not a DOI already there, nor the same title a year apart; each once", () => {
        const known = [work({ doi: "10.5555/a.1" })];
        const got = wvAdExtra([
            work({ id: "ads:1", doi: "10.5555/a.1", title: "Another title of it" }), work({ id: "ads:2", title: "A Film of Air under a Drop", year: "2011" }),
            work({ id: "ads:3", year: "2015" }), work({ id: "ads:4", doi: "10.5555/n.1", title: "Waves on a sheet of soap" }), work({ id: "ads:5", title: "Waves on a sheet of soap" }),
            work({ id: "ads:6", title: "Errata" }), work({ id: "ads:7", title: "Errata" }),
        ], known).map((w) => w.id);
        expect(got).to.deep.equal(["ads:3", "ads:4", "ads:6", "ads:7"]);
    });
    it("a refusal: the key's, the day's until ADS's own hour or midnight UTC, or a moment's; else none", () => {
        const now = Date.UTC(2026, 11, 26, 15), midnight = Date.UTC(2026, 11, 27);
        expect(wvAdHoldOf(401, null, null, now)).to.deep.equal({ kind: "key", until: Infinity });
        expect(wvAdHoldOf(429, "0", String((now + 3600000) / 1000), now)).to.deep.equal({ kind: "budget", until: now + 3600000 });
        for (const reset of [null, "", "x", "1435190400"]) expect(wvAdHoldOf(429, "0", reset, now), String(reset)).to.deep.equal({ kind: "budget", until: midnight });
        expect(wvAdHoldOf(429, "4000", null, now)!.kind).to.equal("busy");
        expect(wvAdHoldOf(503, null, null, now)!.kind).to.equal("busy");
        for (const s of [200, 400, 404, 500]) expect(wvAdHoldOf(s, null, null, now)).to.equal(null);
        expect([wvAdLeft("4990"), wvAdLeft("0"), wvAdLeft(null), wvAdLeft("many")]).to.deep.equal([4990, 0, null, null]);
    });
});
