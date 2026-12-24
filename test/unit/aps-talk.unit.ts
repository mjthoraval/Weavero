// Node-tier unit tests for lib/aps-talk.ts (aps140, MJT 2026-12-22 13:18): which links are asked, what an answer means, when
// a page is the talk's, and what counts as missing (lib/people-srcstat.ts). Made-up talks and people. The page itself, which
// needs a DOM: test/people-aps-talks.spec.js.
import { expect } from "chai";
import { WV_APS_HOSTS, wvApsAnswer, wvApsSameTitle, wvApsTalkURL } from "../../src/lib/aps-talk";
import { wvPpKeepAbstracts, wvPpWorks } from "../../src/lib/people-sources";
import type { WvPpWork } from "../../src/lib/people-sources";
import { wvPsPlan, wvPsStats, wvPsTalks, wvPsTalksNone } from "../../src/lib/people-srcstat";
import type { WvPsInput, WvPsWork } from "../../src/lib/people-srcstat";
import { wvPpNewRecord } from "../../src/lib/people-record";

describe("lib/aps-talk", () => {
    it("asks the two sites alone, by their exact names, over https", () => {
        expect(WV_APS_HOSTS).to.deep.equal(["meetings.aps.org", "meetings-archive.aps.org"]);
        expect(wvApsTalkURL("https://meetings.aps.org/Meeting/ABC01/Session/X1.2")).to.equal("https://meetings.aps.org/Meeting/ABC01/Session/X1.2");
        expect(wvApsTalkURL("http://meetings-archive.aps.org/abc/2001/x1/2/")).to.equal("https://meetings-archive.aps.org/abc/2001/x1/2/");
        expect(wvApsTalkURL("/abc/2001/x1/2", "https://meetings.aps.org/Meeting/ABC01/Session/X1.2"), "a redirect's relative address").to.equal("https://meetings.aps.org/abc/2001/x1/2");
        for (const no of ["https://journals.aps.org/prl/abstract/1", "https://meetings.aps.org.example.com/a", "https://x.meetings.aps.org/a", "https://meetings.aps.org:8443/a",
            "https://me:pw@meetings.aps.org/a", "ftp://meetings.aps.org/a", "javascript:alert(1)", "https://meetings.aps.org/", "", null, undefined]) expect(wvApsTalkURL(no), String(no)).to.equal("");
        expect(wvApsTalkURL("https://example.com/a", "https://meetings.aps.org/b"), "a redirect elsewhere").to.equal("");
    });

    it("a refusal stops it; a page that is gone has none; the rest is a failure", () => {
        expect([200, 301, 302, 308, 404, 410].map(wvApsAnswer)).to.deep.equal(["page", "moved", "moved", "moved", "gone", "gone"]);
        for (const s of [401, 403, 429, 503]) expect(wvApsAnswer(s), String(s)).to.equal("refused");
        for (const s of [0, 204, 500, 502, 520]) expect(wvApsAnswer(s), String(s)).to.equal("failed");
    });

    it("the page's title is the talk's: case, accents, markup and punctuation apart, a name joined at an end allowed; another talk's is not", () => {
        const same = (a: string, b: string) => { expect(wvApsSameTitle(a, b), a + " | " + b).to.equal(true); expect(wvApsSameTitle(b, a)).to.equal(true); };
        const not = (a: string, b: string) => { expect(wvApsSameTitle(a, b), a + " | " + b).to.equal(false); expect(wvApsSameTitle(b, a)).to.equal(false); };
        same("Drops on a made-up surface", "Drops on a Made-Up Surface.");
        same("H<sub>2</sub>O drops: an étude", "H2O Drops – an etude");
        same("Rings under a falling drop", "Rings under a falling drop MARLOW");
        not("Drops on a made-up surface", "Drops on a real surface");
        not("Splashing", "Splashing of drops");
        not("Rings under a falling drop", "Rings under a falling drop and a rising bubble");
        not("", "Drops");
    });

    it("OpenAlex's works keep their own link only when it is a talk's page there", () => {
        const w = (n: number, url: string | null) => ({ id: "https://openalex.org/W" + n, display_name: "Talk " + n, primary_location: { landing_page_url: url } });
        const got = wvPpWorks({ results: [w(1, "https://meetings.aps.org/Meeting/ABC01/Session/X1.2"), w(2, "https://doi.org/10.5555/a"), w(3, null)] });
        expect(got.map((x) => x.page)).to.deep.equal(["https://meetings.aps.org/Meeting/ABC01/Session/X1.2", undefined, undefined]);
    });

    it("a later lookup keeps the abstract of a talk, which has no DOI", () => {
        const w = (id: string, more?: Partial<WvPpWork>): WvPpWork => ({ id, doi: "", title: id, year: 2012, venue: "", authors: [], nAuthors: 0, ...more });
        const now = wvPpKeepAbstracts([w("W1"), w("W2"), w("W3", { abstract: "OpenAlex now." })],
            [w("W1", { abstract: "From the page.", absSrc: "aps", absDate: "2026-12-22" }), w("W3", { abstract: "From the page.", absSrc: "aps", absDate: "2026-12-22" })]);
        expect(now.map((x) => [x.abstract, x.absSrc, x.absDate])).to.deep.equal([["From the page.", "aps", "2026-12-22"], [undefined, undefined, undefined], ["OpenAlex now.", undefined, undefined]]);
    });
});

describe("lib/people-srcstat -- the talk pages", () => {
    const rec = wvPpNewRecord("t1", "Kumquat", "Ada", new Date("2026-12-22T10:00:00Z"));
    const work = (id: string, more: Partial<WvPsWork>): WvPsWork => ({ id, oa: true, doi: false, abs: false, itemAbs: false, inLib: false, ...more });
    const input = (works: WvPsWork[], more?: Partial<WvPsInput>): WvPsInput => ({ rec, looked: "2026-12-20", works, worksCount: works.length, figures: [], aft: null, asked: {}, france: false, scholarLinks: [],
        absAsked: "2026-12-20", talksAsked: "2026-12-21", order: ["openalex", "s2", "aps", "scholar", "me"], local: ["me"], today: "2026-12-22", ...more });
    // 1 to read; 2 read, without one; 3 read, with one; 4 its item has one; 5 a paper with a DOI; 6 neither.
    const WORKS = [work("W1", { talk: true }), work("W2", { talk: true, talkNo: true }), work("W3", { talk: true, abs: true, talkAbs: true }), work("W4", { talk: true, itemAbs: true }), work("W5", { doi: true }), work("W6", {})];
    const gap = (i: WvPsInput) => wvPsStats(i).gaps.find((g) => g.key === "abstracts");

    it("only the talks without an abstract anywhere, not read yet, are asked for", () => {
        expect(wvPsTalks(WORKS)).to.deep.equal(["W1"]);
        expect(gap(input(WORKS))).to.deep.equal({ key: "abstracts", sources: ["s2", "aps"], act: "s2abs", n: 4, ask: 1, talks: 1 });
        const only = gap(input([WORKS[0], WORKS[5]]));
        expect(only).to.deep.equal({ key: "abstracts", sources: ["aps"], act: "talks", n: 2, talks: 1 });
        expect(wvPsPlan([only!]), "by the one button").to.deep.equal(["talks"]);
        expect(gap(input([WORKS[1], WORKS[5]]))).to.deep.equal({ key: "abstracts", sources: [], act: "none", n: 2, no: 1, date: "", noTalk: 1, talkDate: "2026-12-21" });
    });

    it("their abstracts are credited to the pages; the pages are a source only for someone with talks there", () => {
        const s = wvPsStats(input(WORKS));
        expect(s.sources.find((x) => x.key === "aps")).to.deep.equal({ key: "aps", values: 0, date: "2026-12-21", kinds: [{ kind: "abstracts", n: 1 }] });
        expect(s.sources.find((x) => x.key === "openalex")!.kinds).to.deep.equal([{ kind: "works", n: 6 }]);
        expect(wvPsStats(input([WORKS[0]])).silent).to.include("aps");
        expect(wvPsStats(input([WORKS[4]])).silent).to.not.include("aps");
    });

    it("works read before their link was kept: one click looks them up again first", () => {
        const g = gap(input([WORKS[5]], { linksUnread: true }));
        expect(g).to.include({ act: "none", relook: true });
        expect(wvPsPlan([g!])).to.deep.equal(["lookup"]);
        expect(gap(input([WORKS[4]], { linksUnread: true })), "a paper with a DOI is no talk").to.not.have.property("relook");
    });

    it("a page without an abstract is asked again after half a year", () => {
        const aps = { date: "2026-12-22", none: ["W2"] };
        expect(wvPsTalksNone({ aps }, "2027-06-01")).to.deep.equal(["W2"]);
        expect(wvPsTalksNone({ aps }, "2027-07-01")).to.deep.equal([]);
        expect(wvPsTalksNone(null, "2026-12-22")).to.deep.equal([]);
    });
});
