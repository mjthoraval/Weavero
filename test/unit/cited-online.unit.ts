// Node-tier unit tests for src/lib/cited-online.ts: Citing Papers' online part -- OpenAlex's
// answers read, the rows' authors and the matcher's text (the in-Zotero guard is
// test/cited-by.spec.js "the online part (OpenAlex)").
import { expect } from "chai";
import { wvCoDoi, wvCoWorkId, wvCoCited, wvCoHttpStatus, wvCoWhy, wvCoFailed, wvCoAfter, wvCoAsk, wvCoPage, wvCoInitials, wvCoAuthors, wvCoRefText, wvCoUrl, wvCoSplit, wvCoMerge, wvCoHead, wvCoNext, WvCoWork } from "../../src/lib/cited-online";
import { WV_PP_API } from "../../src/lib/people-sources";

describe("lib/cited-online — OpenAlex's citing works", () => {
    it("a DOI as OpenAlex writes it, bare and lower-case; none for anything else", () => {
        expect(wvCoDoi("https://doi.org/10.1017/JFM.2012.329")).to.equal("10.1017/jfm.2012.329");
        expect(wvCoDoi("doi:10.1103/PhysRevFluids.1.1")).to.equal("10.1103/physrevfluids.1.1");
        expect(wvCoDoi(null)).to.equal("");
        expect(wvCoDoi("https://openalex.org/W1")).to.equal("");
    });
    it("a work's id", () => {
        expect(wvCoWorkId({ id: "https://openalex.org/W2741809807" })).to.equal("W2741809807");
        expect(wvCoWorkId({ id: "https://openalex.org/A123" })).to.equal("");
        expect(wvCoWorkId(null)).to.equal("");
    });
    it("OpenAlex's count of citing works for the work: cited_by_count, -1 for none", () => {
        expect(wvCoCited({ id: "https://openalex.org/W4412403261", cited_by_count: 3 })).to.equal(3);
        expect(wvCoCited({ cited_by_count: 0 })).to.equal(0);
        expect(wvCoCited({ cited_by_count: "3" })).to.equal(-1);
        expect(wvCoCited({})).to.equal(-1);
        expect(wvCoCited(null)).to.equal(-1);
    });
    it("an error's HTTP status: its status field, else \"HTTP nnn\" in its message, else 0", () => {
        expect(wvCoHttpStatus(Object.assign(new Error("x"), { status: 429 }))).to.equal(429);
        expect(wvCoHttpStatus(new Error("HTTP 429 for https://api.openalex.org/works"))).to.equal(429);
        expect(wvCoHttpStatus("HTTP 503")).to.equal(503);
        expect(wvCoHttpStatus(new Error("offline"))).to.equal(0);
        expect(wvCoHttpStatus(null)).to.equal(0);
    });
    it("why a request failed: its status, else a timeout, no connection, a stop; never \"unknown error\" for one of Zotero.HTTP's", () => {
        // Zotero.HTTP's exceptions are made on ANOTHER global's Error: no `instanceof Error` in the plugin (updlog141).
        const foreign = (o: object) => Object.assign(Object.create(null) as object, o);
        expect(wvCoWhy(foreign({ status: 503, message: "HTTP GET https://api.openalex.org/works/doi:10.5555/x failed with status code 503" }))).to.deep.equal({ kind: "http", status: 503, text: "HTTP 503" });
        expect(wvCoWhy(foreign({ message: "Request timed out after 30000 ms" }))).to.deep.equal({ kind: "timeout", status: 0, text: "Request timed out after 30000 ms" });
        expect(wvCoWhy(foreign({ message: "Request cancelled" })).kind).to.equal("stopped");
        expect(wvCoWhy(foreign({ message: "Request could not be completed because Zotero is offline" })).kind).to.equal("offline");
        // No status at all: what the channel says.
        const channel = (channelStatus: number) => wvCoWhy(foreign({ status: 0, channelStatus, message: "HTTP GET https://api.openalex.org/works/doi:10.5555/x failed with status code 0" }));
        expect(channel(0x804b000d)).to.deep.equal({ kind: "offline", status: 0, text: "no connection, 0x804b000d" });
        expect(channel(0x804b000e).kind, "NS_ERROR_NET_TIMEOUT").to.equal("timeout");
        expect(channel(0x804b0002), "NS_BINDING_ABORTED: Zotero closes").to.deep.equal({ kind: "stopped", status: 0, text: "stopped, 0x804b0002" });
        expect(channel(0x80004004).kind, "NS_ERROR_ABORT").to.equal("stopped");
        expect(wvCoWhy(foreign({ status: 0, channelStatus: null, message: "HTTP GET x failed with status code 0" })).text).to.equal("no connection");
        expect(wvCoWhy(new Error("not a list"))).to.deep.equal({ kind: "other", status: 0, text: "not a list" });
        expect(wvCoWhy("odd").text).to.equal("odd");
        expect(wvCoWhy(null)).to.deep.equal({ kind: "other", status: 0, text: "unknown error" });
    });
    it("the line for a failure: its own reason, never \"cannot be reached\" for another one", () => {
        const said = (e: unknown, limited = false, on = true) => { const l = wvCoFailed(wvCoWhy(e), limited, on); return l[0].replace("weavero-", "") + (l[1] && l[1].why ? ":" + l[1].why + ":" + l[1].status : ""); };
        expect(said({ status: 500 })).to.equal("citedby-online-failed:http:500");
        expect(said({ status: 0 })).to.equal("citedby-online-failed:offline:0");
        expect(said({ message: "Request timed out after 30000 ms" })).to.equal("citedby-online-failed:timeout:0");
        // An answer that is no list, one given up: it did not answer, but it was reached, or nobody knows.
        expect(said(new Error("not a list"))).to.equal("citedby-online-failed:other:0");
        expect(said({ message: "Request cancelled" })).to.equal("citedby-online-failed:stopped:0");
        // Too many requests, by its status or by what the caller knows.
        expect(said({ status: 429 })).to.equal("citedby-online-limit");
        expect(said(null, true)).to.equal("citedby-online-limit");
        // Turned off in Settings while it was asked: that, whatever else went wrong.
        expect(said({ status: 500 }, true, false)).to.equal("source-off");
        expect(wvCoFailed(null, false, true)).to.deep.equal(["weavero-citedby-online-failed", { why: "other", status: "0" }]);
    });
    it("a page: its works, OpenAlex's count, the next cursor; a work without an id or a title left out", () => {
        const p = wvCoPage({
            meta: { count: 1234, next_cursor: "IlsxNjA5" },
            results: [
                { id: "https://openalex.org/W1", doi: "https://doi.org/10.1234/A", display_name: "A  title\n here", publication_year: 2020,
                    primary_location: { source: { display_name: "Journal of Fluid Mechanics" } },
                    authorships: [{ author: { display_name: "Mette-Jane Thoranel" } }, { raw_author_name: "S. T. Thoroddsen" }] },
                { id: "https://openalex.org/W2", display_name: "", publication_year: 2021 },
                { display_name: "no id" },
                { id: "https://openalex.org/W3", doi: null, display_name: "Bare", primary_location: null, authorships: null },
            ],
        });
        expect(p).to.deep.equal({
            count: 1234, next: "IlsxNjA5", listed: 4,
            works: [
                { id: "W1", doi: "10.1234/a", title: "A title here", year: "2020", authors: ["Mette-Jane Thoranel", "S. T. Thoroddsen"], pub: "Journal of Fluid Mechanics" },
                { id: "W3", doi: "", title: "Bare", year: "", authors: [], pub: "" },
            ],
        });
        expect(wvCoPage({ meta: { count: 3, next_cursor: null }, results: [] })).to.deep.equal({ works: [], count: 3, next: "", listed: 0 });
        expect(wvCoPage({ meta: { count: 3 }, results: [{ id: "https://openalex.org/W1" }] }), "a work without a title is listed, not kept").to.deep.equal({ works: [], count: 3, next: "", listed: 1 });
        expect(wvCoPage({ error: "x" })).to.equal(null);
    });
    it("where a work is: volume, issue, pages, and what its source is when that is no journal; asked for in the same request", () => {
        const one = (o: object) => { const { volume, issue, pages, place } = wvCoPage({ results: [{ id: "W1", display_name: "A", ...o }] })!.works[0]; return [volume, issue, pages, place]; };
        const at = (type: string) => ({ source: { display_name: "S", type } });
        expect(one({ primary_location: at("journal"), biblio: { volume: "12", issue: "3", first_page: "45", last_page: "67" } })).to.deep.equal(["12", "3", "45–67", undefined]);
        expect(one({ primary_location: at("journal"), biblio: { volume: "70", issue: null, first_page: "114502", last_page: "114502" } })).to.deep.equal(["70", undefined, "114502", undefined]);
        expect(one({ primary_location: at("repository"), biblio: { volume: null, issue: null, first_page: null, last_page: null } })).to.deep.equal([undefined, undefined, undefined, "repository"]);
        expect(one({ biblio: null })).to.deep.equal([undefined, undefined, undefined, undefined]);
        expect(WV_PP_API.openalexCiting("W1", "#1")).to.match(/[=,]biblio[,&]/);
        expect(WV_PP_API.openalexWorksById(["W1"])).to.match(/[=,]biblio[,&]/);
    });
    it("an abstract asked for: its words in their order; null when OpenAlex has none; nothing when it was not asked", () => {
        const w = (o: object) => ({ id: "https://openalex.org/W1", display_name: "T", ...o });
        const one = (o: object) => { const x = wvCoPage({ meta: { count: 1 }, results: [w(o)] })!.works[0]; return [x.abs, x.rel]; };
        expect(one({ abstract_inverted_index: { bounce: [1], Drops: [0], "twice.": [2] } })).to.deep.equal(["Drops bounce twice.", undefined]);
        expect(one({ abstract_inverted_index: null })).to.deep.equal([undefined, null]);
        expect(one({ abstract_inverted_index: {} })).to.deep.equal([undefined, null]);
        expect(one({})).to.deep.equal([undefined, undefined]);
    });
    it("how often each citing paper is cited in all comes in the same request; 0 is a number, none is none", () => {
        expect(WV_PP_API.openalexCiting("W1", "")).to.match(/[=,]cited_by_count[,&]/);
        expect(wvCoPage({ results: [{ id: "W1", display_name: "A", cited_by_count: 12 }, { id: "W2", display_name: "B", cited_by_count: 0 }, { id: "W3", display_name: "C" }] })!.works.map((w) => w.total)).to.deep.equal([12, 0, undefined]);
    });
    it("authors as the References card writes them: initials, three, then et al.", () => {
        expect(wvCoInitials("Mette-Jane Thoranel")).to.equal("M.-J. Thoranel");
        expect(wvCoInitials("Sigurdur T. Thoroddsen")).to.equal("S. T. Thoroddsen");
        expect(wvCoInitials("Plato")).to.equal("Plato");
        expect(wvCoAuthors(["Ann Adams", "Bo Brown", "Cy Clark", "Di Dunn"], "et al.")).to.equal("A. Adams, B. Brown, C. Clark et al.");
        expect(wvCoAuthors(["Ann Adams"], "et al.")).to.equal("A. Adams");
        expect(wvCoAuthors([], "et al.")).to.equal("");
    });
    it("the matcher's text: authors, year, title, journal, DOI; the address: the DOI's, else OpenAlex's page", () => {
        const w = { id: "W1", doi: "10.1/a", title: "T", year: "2020", authors: ["A B"], pub: "J" };
        expect(wvCoRefText(w)).to.equal("A B (2020) T. J doi:10.1/a");
        expect(wvCoUrl(w)).to.equal("https://doi.org/10.1/a");
        expect(wvCoUrl({ ...w, doi: "" })).to.equal("https://openalex.org/W1");
        // joinrev141 (2026-12-23): an old Wiley DOI ends with "#", where an address's path ends.
        const old = "10.1002/(sici)1097-0363(19990815)30:7<835::aid-fld867>3.0.co;2-#";
        const url = new URL(wvCoUrl({ ...w, doi: old }));
        expect([url.hash, decodeURIComponent(url.pathname)]).to.deep.equal(["", "/" + old]);
    });
    it("the requests: the item by its DOI, then its citing works, 200 a page, cursor paging, newest first", () => {
        expect(WV_PP_API.openalexWorkId("10.1/a")).to.equal("https://api.openalex.org/works/doi:10.1/a?select=id,doi,cited_by_count,related_works");
        // What a DOI or an id may hold never becomes a part of the request.
        expect(WV_PP_API.openalexWorkId("10.1000/a?b#c&d%2F")).to.equal("https://api.openalex.org/works/doi:10.1000/a%3Fb%23c%26d%252F?select=id,doi,cited_by_count,related_works");
        expect(WV_PP_API.openalexWork("10.1002/(SICI)1:2<3::AID>3.0.CO;2-A")).to.include("/works/doi:10.1002/(SICI)1:2%3C3::AID%3E3.0.CO%3B2-A?select=");
        expect(new URL(WV_PP_API.openalexWork("10.1000/../../authors/A1")).pathname).to.match(/^\/works\/doi:10\.1000%2F/);
        expect(WV_PP_API.openalexAuthor("orcid:0000-0001-0000-0000")).to.include("/authors/orcid:0000-0001-0000-0000?select=");
        expect(WV_PP_API.openalexAuthor("A1?x=1")).to.include("/authors/A1%3Fx%3D1?select=");
        expect(WV_PP_API.openalexWorks(["A1", "A2&x"])).to.include("filter=author.id:A1|A2%26x&per_page=");
        for (const f of [WV_PP_API.openalexAwards, WV_PP_API.openalexGrants, WV_PP_API.openalexGrantWorks]) expect(f(["G1", "G2&x"])).to.include("id:G1|G2%26x&per_page=");
        const u = WV_PP_API.openalexCiting("W1", "");
        expect(u).to.match(/^https:\/\/api\.openalex\.org\/works\?filter=cites:W1&per_page=200&cursor=\*&select=/);
        expect(u).to.include("sort=publication_year:desc");
        expect(WV_PP_API.openalexCiting("W1", "a+b/=")).to.include("cursor=a%2Bb%2F%3D");
        expect(u).to.not.include("mailto");
        // Rank by Relevance on: one field more in the same request, nothing else.
        expect(u).to.not.include("abstract");
        expect(WV_PP_API.openalexCiting("W1", "", true).replace(",abstract_inverted_index", "")).to.equal(u);
    });

    // OpenAlex refuses its cursor without a key after the first page (HTTP 401; seen 2026-12-22 22:56, and
    // help.openalex.org/guides/page-through-results: "following `next_cursor` returns a 401"; "You can only access
    // the first 10,000 results" by page number). Until then Citing Papers stopped at 200 without a key.
    it("without a key the pages are asked by number; with one by the cursor", () => {
        expect(wvCoAsk("", 0, false)).to.equal("#1");
        expect(wvCoAsk("", 0, true)).to.equal("*");
        expect(wvCoAsk("abc", 1, true)).to.equal("abc");
        expect(wvCoAsk("abc", 1, false), "the key taken out of Settings after the first page").to.equal("#2");
        expect(wvCoAsk("#2", 1, true), "a key put in Settings after the first page: on by number").to.equal("#2");
        const u = WV_PP_API.openalexCiting("W1", "#2");
        expect(u).to.match(/^https:\/\/api\.openalex\.org\/works\?filter=cites:W1&per_page=200&page=2&select=/);
        expect(u).to.not.include("cursor");
    });
    it("by number: on until all are listed, or until OpenAlex's first 10,000", () => {
        const page = (count: number, listed = 200, next = "") => ({ works: [], count, next, listed });
        expect(wvCoAfter("#1", page(450), 200)).to.deep.equal({ next: "#2", capped: false });
        expect(wvCoAfter("#3", page(450, 50), 450)).to.deep.equal({ next: "", capped: false });
        expect(wvCoAfter("#1", page(200), 200)).to.deep.equal({ next: "", capped: false });
        expect(wvCoAfter("#2", page(450, 0), 200), "an empty page ends the list, whatever the count says").to.deep.equal({ next: "", capped: false });
        expect(wvCoAfter("#50", page(10001), 10000), "the 10,001st cannot be had by number").to.deep.equal({ next: "", capped: true });
        expect(wvCoAfter("#50", page(10000), 10000)).to.deep.equal({ next: "", capped: false });
        expect(wvCoAfter("#1", page(450, 200, "abc"), 200), "the cursor of an answer by number is not used").to.deep.equal({ next: "#2", capped: false });
        expect(wvCoAfter("*", page(20000, 200, "abc"), 200)).to.deep.equal({ next: "abc", capped: false });
        expect(wvCoAfter("abc", page(20000, 0, ""), 20000)).to.deep.equal({ next: "", capped: false });
    });

    // The two parts (citehead140): a paper is in one of them only, so their counts add up.
    const co = (id: string, year = "2024"): WvCoWork => ({ id, doi: "", title: "T " + id, year, authors: [], pub: "" });
    it("the two parts: a row of yours left out, one of yours without a row joins yours, the rest only on OpenAlex", () => {
        const hits = new Map([["W1", { ids: [10, 11] }], ["W2", { ids: [20] }]]);
        const r = wvCoSplit([co("W1"), co("W2", "2021"), co("W3"), co("W4", "")], hits, new Set([11, 99]));
        expect(r.yours.map((x) => [x.co.id, x.year])).to.deep.equal([["W2", 2021]]);
        expect(r.only.map((x) => [x.co.id, x.year])).to.deep.equal([["W3", 2024], ["W4", 0]]);
        expect(r.only[0].hit).to.equal(null);
    });
    it("a paper of yours OpenAlex lists twice (preprint and article) is one paper", () => {
        const hits = new Map([["W1", { ids: [10] }], ["W2", { ids: [12, 10] }]]);
        const r = wvCoSplit([co("W1"), co("W2")], hits, new Set());
        expect(r.yours.map((x) => x.co.id)).to.deep.equal(["W1"]);
        expect(r.only).to.deep.equal([]);
    });
    it("a paper whose PDF is read later leaves OpenAlex's rows: the split is decided at each draw", () => {
        const hits = new Map([["W1", { ids: [10] }]]);
        expect(wvCoSplit([co("W1")], hits, new Set()).yours).to.have.length(1);
        expect(wvCoSplit([co("W1")], hits, new Set([10])).yours).to.have.length(0);
    });
    it("yours that came through OpenAlex among yours, by year; yours keep their order", () => {
        const mine = [{ year: 2024, k: "a" }, { year: 2024, k: "b" }, { year: 2020, k: "c" }, { year: 0, k: "d" }];
        const extra = [{ year: 0, k: "z" }, { year: 2020, k: "y" }, { year: 2024, k: "x" }, { year: 2026, k: "w" }];
        expect(wvCoMerge(mine, extra).map((r) => (r as { k: string }).k).join("")).to.equal("wabxcydz");
        expect(wvCoMerge(mine, [])).to.equal(mine);
        expect(wvCoMerge([], extra).map((r) => (r as { k: string }).k).join("")).to.equal("wxyz");
    });
    it("the header: the sum of the parts once OpenAlex's list is read; OpenAlex's own count before", () => {
        const base = { yours: 4, only: 4, started: true, more: false, count: 7 };
        expect(wvCoHead(base)).to.deep.equal({ state: "counted", count: 8, part: false });
        // 4 yours + 4 only = 8, though OpenAlex counts 7: one of yours is not in its list.
        expect(wvCoHead({ yours: 10, only: 194, started: true, more: true, count: 1240 })).to.deep.equal({ state: "counted", count: 1240, part: true });
        // Not read yet: OpenAlex's count when it is known and says more than yours, else yours alone.
        // Some of yours OpenAlex does not list: more in the list already than its count, never a title below its own list.
        expect(wvCoHead({ yours: 15, only: 195, started: true, more: true, count: 205 })).to.deep.equal({ state: "counted", count: 210, part: false });
        expect(wvCoHead({ yours: 1, only: 0, started: false, more: false, count: 3 })).to.deep.equal({ state: "counted", count: 3, part: true });
        expect(wvCoHead({ yours: 5, only: 0, started: false, more: false, count: 3 })).to.deep.equal({ state: "counted", count: 5, part: false });
        expect(wvCoHead({ yours: 2, only: 0, started: false, more: false, count: -1 })).to.deep.equal({ state: "counted", count: 2, part: false });
        expect(wvCoHead({ yours: 0, only: 0, started: false, more: false, count: -1 })).to.deep.equal({ state: "none", count: 0, part: false });
        expect(wvCoHead({ yours: 0, only: 0, started: true, more: false, count: 0 })).to.deep.equal({ state: "none", count: 0, part: false });
    });
    it("the next page: 200, or what is left", () => {
        expect(wvCoNext(1240, 200)).to.equal(200);
        expect(wvCoNext(250, 200)).to.equal(50);
        expect(wvCoNext(200, 200)).to.equal(1);
    });
});

describe("lib/cited-online -- the parts of a name", () => {
    it("a particle is the surname's, \"Jr.\" no surname, \"Quill, Ada\" read too", () => {
        for (const [name, want] of [["Ada van der Quill", "A. van der Quill"], ["Orvil Tamsen Jr.", "O. Tamsen Jr."], ["Orvil Tamsen III", "O. Tamsen III"], ["Ren Ii", "R. Ii"], ["Ren Iii", "R. Iii"], ["Orvil Tamsen JR", "O. Tamsen JR"], ["Orvil Tamsen jr.", "O. Tamsen jr."], ["Quill, Ada B.", "A. B. Quill"],
            ["Mette-Jane Thoranel", "M.-J. Thoranel"], ["Ada Van Quill", "A. V. Quill"], ["van der Quill", "van der Quill"], ["Tamsen Jr.", "Tamsen Jr."], ["Quill", "Quill"], ["", ""]]) expect(wvCoInitials(name), name).to.equal(want);
    });
});
