// Node-tier unit tests for lib/host-hold.ts (wdpolite140; MJT 2026-12-22 18:05, on asking Wikidata and HAL: "Keep. Just test
// to make sure it is not going to be blocked."): a refusal (HTTP 429 or 503) is remembered for the time the host asks, a
// minute without one; the time the user reads; how Weavero names itself to Wikidata.
import { expect } from "chai";
import { wvHoldHost, wvHoldKept, wvHoldLeast, wvHoldTime, wvHoldUntil, wvIsWikidata, wvNamedAgent, wvNamesItself, wvRetryAfterMs } from "../../src/lib/host-hold";

const NOW = Date.parse("2026-12-22T17:00:10Z");

describe("lib/host-hold", () => {
    it("the hosts whose refusal is remembered: Wikidata's query service, its mirror, HAL, IdRef; no other", () => {
        expect(wvHoldHost("https://query.wikidata.org/sparql?query=x")).to.equal("query.wikidata.org");
        expect(wvHoldHost("https://qlever.dev/api/wikidata?query=x")).to.equal("qlever.dev");
        expect(wvHoldHost("https://api.archives-ouvertes.fr/ref/author/?q=x")).to.equal("api.archives-ouvertes.fr");
        expect(wvHoldHost("https://www.idref.fr/12345678X.json")).to.equal("www.idref.fr");
        for (const u of ["https://api.openalex.org/authors/A1", "https://query.wikidata.org.example.com/", "https://example.org/?u=https://qlever.dev/", "no address"]) expect(wvHoldHost(u), u).to.equal("");
    });

    it("Retry-After: seconds or a date (RFC 9110, 10.2.3); anything else says nothing", () => {
        expect(wvRetryAfterMs("186", NOW)).to.equal(186000);
        expect(wvRetryAfterMs(" 0 ", NOW)).to.equal(0);
        expect(wvRetryAfterMs("Tue, 22 Dec 2026 17:02:10 GMT", NOW)).to.equal(120000);
        expect(wvRetryAfterMs("Tue, 22 Dec 2026 16:00:00 GMT", NOW), "a date gone by").to.equal(0);
        for (const v of [null, undefined, "", "soon", "-5", "1.5"]) expect(wvRetryAfterMs(v, NOW), String(v)).to.equal(null);
    });

    it("a 429 and a 503 hold the host for that long, a minute without one; no other failure does", () => {
        expect(wvHoldUntil(429, "186", NOW)).to.equal(NOW + 186000);
        expect(wvHoldUntil(503, "30", NOW)).to.equal(NOW + 30000);
        expect(wvHoldUntil(429, null, NOW)).to.equal(NOW + 60000);
        expect(wvHoldUntil(503, "soon", NOW)).to.equal(NOW + 60000);
        expect(wvHoldUntil(429, "0", NOW), "never at once").to.equal(NOW + 1000);
        // INSPIRE-HEP asks for 5 s after a 429 (its rest-api-doc, Rate limiting), whatever the answer says.
        const least = wvHoldLeast("https://inspirehep.net/api/authors?q=x");
        expect(wvHoldUntil(429, "1", NOW, least)).to.equal(NOW + 5000);
        expect(wvHoldUntil(429, "12", NOW, least)).to.equal(NOW + 12000);
        expect(wvHoldUntil(429, null, NOW, least)).to.equal(NOW + 60000);
        expect(wvHoldLeast("https://query.wikidata.org/sparql")).to.equal(1000);
        for (const s of [0, 200, 400, 404, 500, 502, 504]) expect(wvHoldUntil(s, "186", NOW), String(s)).to.equal(0);
    });

    // Two requests under way at once: refused for an hour, then for no time said (rolling review of 2026-12-27).
    it("of two refusals the one that lasts longer stands, whichever came first", () => {
        const hour = { status: 429, until: NOW + 3600000 }, minute = { status: 503, until: NOW + 60000 };
        expect(wvHoldKept(hour, minute)).to.equal(hour);
        expect(wvHoldKept(minute, hour)).to.equal(hour);
        expect(wvHoldKept(undefined, minute)).to.equal(minute);
        expect(wvHoldKept({ status: 429, until: NOW - 1 }, minute), "one gone by").to.equal(minute);
    });

    it("the time the user reads is never before the end of the hold: the next whole minute; another day's carries its date", () => {
        const at = (ms: number) => wvHoldTime(ms, NOW, "en-GB", "UTC");
        expect(at(NOW + 50000)).to.equal("17:01");
        expect(at(NOW + 51000)).to.equal("17:02");
        expect(at(NOW + 186000)).to.equal("17:04");
        expect(at(NOW + 24 * 3600000)).to.match(/23 Dec.*17:01/);
    });

    it("Weavero names itself, its version and its public page to Wikidata, after Zotero's own words; to no other host", () => {
        const ua = "Mozilla/5.0 (X11; Linux x86_64; rv:153.0) Gecko/20100101 Zotero/11.0";
        expect(wvNamedAgent(ua, "1.4.0")).to.equal(ua + " Weavero/1.4.0 (https://github.com/mjthoraval/Weavero)");
        expect(wvNamedAgent(ua, "")).to.equal(ua + " Weavero (https://github.com/mjthoraval/Weavero)");
        expect(wvNamesItself("https://query.wikidata.org/sparql?query=x")).to.equal(true);
        for (const u of ["https://qlever.dev/api/wikidata?query=x", "https://api.archives-ouvertes.fr/ref/author/", "https://api.openalex.org/authors/A1"]) expect(wvNamesItself(u), u).to.equal(false);
    });

    it("the query service and its mirror are one queue", () => {
        expect(wvIsWikidata("https://query.wikidata.org/sparql?query=x")).to.equal(true);
        expect(wvIsWikidata("https://qlever.dev/api/wikidata?query=x")).to.equal(true);
        expect(wvIsWikidata("https://api.archives-ouvertes.fr/ref/author/")).to.equal(false);
    });
});

// safe140 (review140 area 3, minor, 2026-12-22): a far date in the answer left the host alone until Zotero's restart.
describe("lib/host-hold -- the longest hold", () => {
    it("a day at the most, whatever the answer asks for", () => {
        const now = Date.UTC(2026, 11, 22, 12);
        expect(wvHoldUntil(429, "86400", now) - now).to.equal(86400000);
        expect(wvHoldUntil(429, "99999999", now) - now).to.equal(86400000);
        expect(wvHoldUntil(503, "Fri, 31 Dec 2099 23:59:59 GMT", now) - now).to.equal(86400000);
    });
});
