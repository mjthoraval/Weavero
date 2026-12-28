// Node-tier unit tests for src/lib/band-refs.ts: why the references of a paper are not known, and what a press costs.
import { expect } from "chai";
import { WV_BR_KINDS, wvBrCost, wvBrKind, wvBrPrinted, wvBrQuery, wvBrSaid } from "../../src/lib/band-refs";
import { wvRefWebPick } from "../../src/lib/ref-web";
import type { WvBrFacts } from "../../src/lib/band-refs";

const of = (f: Partial<WvBrFacts> = {}): WvBrFacts => ({ doi: "10.5555/a", unread: false, empty: false, notext: false, openalex: null, crossref: false, ...f });
const NONE = { refs: 0, left: 0 };

describe("lib/band-refs — why the references of a paper are not known", () => {
    it("one reason for each paper", () => {
        const all: Array<[Partial<WvBrFacts>, string]> = [
            [{}, "ask"], [{ openalex: { refs: 9, left: 4 } }, "part"], [{ openalex: NONE }, "none"], [{ openalex: NONE, crossref: true }, "nowhere"],
            [{ openalex: NONE, crossref: true, notext: true }, "notext"], [{ doi: "" }, "nodoi"], [{ doi: "", notext: true }, "nodoi"],
            [{ unread: true }, "unread"], [{ doi: "", unread: true }, "unread"], [{ empty: true }, "empty"], [{ empty: true, openalex: NONE, crossref: true }, "empty"],
        ];
        expect(all.map(([f]) => wvBrKind(of(f)))).to.deep.equal(all.map(([, k]) => k));
        expect(new Set(all.map(([, k]) => k))).to.deep.equal(new Set(WV_BR_KINDS));
    });
    it("the cost: 897 works to name are 9 requests, the lists of 6 papers at Crossref 1, their 144 works 2", () => {
        const part = Array.from({ length: 18 }, (_x, i) => of({ openalex: { refs: 80, left: i < 17 ? 50 : 47 } })), none = Array.from({ length: 6 }, () => of({ openalex: NONE }));
        expect(wvBrCost(part)).to.deep.equal({ papers: 18, requests: 9 });
        expect(wvBrCost([...part, ...none])).to.deep.equal({ papers: 24, requests: 12 });
    });
    it("nobody asked yet: 100 papers are 1 request and 24 for their works at Crossref, then 1 and 2 at OpenAlex for the quarter it has no list of", () => {
        expect(wvBrCost(Array.from({ length: 100 }, () => of()))).to.deep.equal({ papers: 100, requests: 28 });
        expect(wvBrCost([of()])).to.deep.equal({ papers: 1, requests: 2 });
        expect(wvBrCost([of({ crossref: true })])).to.deep.equal({ papers: 1, requests: 2 }, "Crossref has none: OpenAlex alone");
        expect(wvBrCost([of({ empty: true })])).to.deep.equal({ papers: 1, requests: 2 });
    });
    it("nothing for those a press can do nothing about", () => {
        expect(wvBrCost([of({ doi: "" }), of({ unread: true }), of({ openalex: NONE, crossref: true }), of({ openalex: NONE, crossref: true, empty: true }), of({ doi: "", empty: true })])).to.deep.equal({ papers: 0, requests: 0 });
    });
    it("a PDF without references: OpenAlex alone is asked, and not twice", () => {
        const f = { doi: "10.5555/a1", unread: false, empty: true, notext: false, openalex: null, crossref: false };
        expect(wvBrCost([f])).to.deep.equal({ papers: 1, requests: 2 });
        expect(wvBrCost([{ ...f, openalex: { refs: 0, left: 0 } }])).to.deep.equal({ papers: 0, requests: 0 });
        expect(wvBrKind({ ...f, openalex: { refs: 0, left: 0 } })).to.equal("empty");
    });
    it("what Crossref is asked by without a DOI: read back by the check of its answer; nothing where that could not tell", () => {
        const q = wvBrQuery({ who: "Hollis", first: "Rita", year: "1981", title: "Rough <i>plates</i> at “low” pressure" });
        expect(q).to.equal("Hollis, R. (1981). “Rough plates at low pressure”.");
        const work = (title: string, year = 1981, family = "Hollis"): unknown => ({ message: { items: [{ DOI: "10.5555/Wv.81", score: 60, title: [title], author: [{ family }], issued: { "date-parts": [[year]] } }] } });
        expect(wvRefWebPick(work("Rough plates at low pressure"), q, { title: true })?.doi).to.equal("10.5555/wv.81");
        for (const no of [work("Smooth walls at high speed"), work("Rough plates at low pressure", 1995), work("Rough plates at low pressure", 1981, "Quill")]) expect(wvRefWebPick(no, q, { title: true })).to.equal(null);
        expect(wvBrSaid(work("Rough <i>plates</i> at low pressure"), "10.5555/wv.81")).to.equal("Hollis 1981, Rough plates at low pressure");
        expect(wvBrSaid(null, "10.5555/wv.81")).to.equal("");
        const p = { who: "Hollis", first: "", year: "1981", title: "Rough plates at low pressure" };
        for (const bad of [{ who: "" }, { year: "" }, { title: "Rough plates" }, { title: "" }]) expect(wvBrQuery({ ...p, ...bad })).to.equal("");
    });
    it("its answer is compared with all the item has: sure with the journal and the pages, asked about without them or with others", () => {
        const q = wvBrQuery({ who: "Hollis", first: "Rita", year: "1981", title: "Rough plates at low pressure" });
        const p = { by: [{ last: "Hollis", first: "Rita-Mae K." }, { last: "Tarnby", first: "JP" }, { last: "", first: "" }], year: "1981", journal: "Journal of Invented Plates", volume: "12", issue: "3", pages: "345-351", publisher: "", kind: "" };
        const all = wvBrPrinted(q, p);
        expect(all).to.equal("Hollis, R.-M. K., Tarnby, J. P. (1981). “Rough plates at low pressure”. Journal of Invented Plates, 12(3), 345-351.");
        const w = { DOI: "10.5555/wv.81", score: 60, type: "journal-article", title: ["Rough plates at low pressure"], author: [{ given: "Rita-Mae K.", family: "Hollis" }, { given: "J. P.", family: "Tarnby" }], "container-title": ["Journal of Invented Plates"], volume: "12", issue: "3", page: "345-351", issued: { "date-parts": [[1981]] } };
        const doubt = (text: string, o: object = {}): boolean | undefined | null => { const r = wvRefWebPick({ message: { items: [{ ...w, ...o }] } }, text, { title: true }); return r && !!r.doubt; };
        expect(doubt(all)).to.equal(false);
        expect(doubt(q), "by what was sent alone").to.equal(true);
        expect(doubt(wvBrPrinted(q, { ...p, journal: "", volume: "", issue: "", pages: "" })), "no journal in the item").to.equal(true);
        expect(doubt(all, { "container-title": ["Annals of Other Plates"], volume: "40", page: "7-9", issue: "1" }), "printed elsewhere").to.equal(true);
        expect(doubt(all, { author: [w.author[0], { given: "B.", family: "Quill" }] }), "with somebody else").to.equal(true);
        expect(wvBrPrinted(q, { ...p, by: [{ last: "Hollis", first: "Rita" }], journal: "", volume: "", issue: "", pages: "", publisher: "University of Nowhere", kind: "PhD thesis" })).to.equal("Hollis, R. (1981). “Rough plates at low pressure”. PhD thesis, University of Nowhere.");
        const crowd = { ...p, by: [...p.by, ...Array.from({ length: 900 }, (_x, k) => ({ last: "Crowder" + "abcdefghij"[k % 10], first: "Q." }))], journal: "Plates, Films: Law & Order" };
        expect(doubt(wvBrPrinted(q, crowd), { "container-title": ["Plates, Films: Law & Order"] }), "hundreds of authors, a journal with marks in its name").to.equal(false);
        expect(wvBrPrinted("", p)).to.equal("");
    });
});
