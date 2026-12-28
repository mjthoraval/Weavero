// Node-tier unit tests for src/lib/openalex.ts (oakey140, MJT 2026-12-20 22:51: the user's own OpenAlex key, and a
// "daily limit reached" line instead of empty sections) -- plain Node via `npm run test:unit`. The request itself
// (the key in the header, never logged) and the line on the researcher page: test/people-openalex-key.spec.js.
import { expect } from "chai";
import { WV_PP_API } from "../../src/lib/people-sources";
import { WV_OA_KEY_PAGE, wvOaHeaders, wvOaHoldMs, wvOaIsApi, wvOaKeyClean, wvOaKeyTag, wvOaRedact, wvOaRefusal } from "../../src/lib/openalex";

const FAKE = "wvFAKEkey0000";

describe("lib/openalex -- the user's key", () => {
    it("is sent to OpenAlex's API only, in the Authorization header, and only when set", () => {
        const api = "https://api.openalex.org/works?filter=author.id:A1";
        expect(wvOaHeaders(api, FAKE, { Accept: "application/json" })).to.deep.equal({ Accept: "application/json", Authorization: "Bearer " + FAKE });
        expect(wvOaHeaders(api, "", { Accept: "application/json" })).to.deep.equal({ Accept: "application/json" });
        expect(wvOaHeaders("https://pub.orcid.org/v3.0/0000-0001-0000-0000/record", FAKE)).to.deep.equal({});
        expect(wvOaHeaders("https://openalex.org/W1", FAKE), "the web page, not the API").to.deep.equal({});
        expect(wvOaHeaders("https://api.openalex.org.evil.example/x", FAKE), "a look-alike host").to.deep.equal({});
    });

    it("never goes into the URL", () => {
        const base = { Accept: "application/json" };
        const h = wvOaHeaders("https://api.openalex.org/authors/A1", FAKE, base);
        expect(base, "the caller's headers left as they were").to.deep.equal({ Accept: "application/json" });
        expect(JSON.stringify(h)).to.include(FAKE);
        expect(wvOaIsApi("https://api.openalex.org/authors/A1")).to.equal(true);
    });

    it("a pasted key is trimmed; one that cannot be a key is never sent", () => {
        expect(wvOaKeyClean("  " + FAKE + "\n")).to.equal(FAKE);
        expect(wvOaKeyClean("two words")).to.equal("");
        expect(wvOaKeyClean("clé")).to.equal("");
        expect(wvOaKeyClean(undefined)).to.equal("");
        expect(wvOaKeyClean("x".repeat(201))).to.equal("");
    });

    it("a tag tells keys apart without keeping the key", () => {
        expect(wvOaKeyTag(FAKE)).to.equal(wvOaKeyTag(" " + FAKE));
        expect(wvOaKeyTag(FAKE)).to.not.equal(wvOaKeyTag(FAKE + "1"));
        expect(wvOaKeyTag(FAKE)).to.not.include(FAKE);
        expect(wvOaKeyTag("")).to.equal("");
    });

    it("is redacted from any words", () => {
        expect(wvOaRedact("GET https://api.openalex.org/x?api_key=" + FAKE + " failed, " + FAKE, FAKE)).to.equal("GET https://api.openalex.org/x?api_key=*** failed, ***");
        expect(wvOaRedact("HTTP 429", "")).to.equal("HTTP 429");
    });

    it("the page where a user gets one is OpenAlex's own", () => {
        expect(WV_OA_KEY_PAGE).to.equal("https://openalex.org/settings/api-key");
    });
    // FNV-1a of "a" is 0xE40C292C.
    it("a key's tag stays what it was, so the answers kept with it are found again", () => { expect(wvOaKeyTag("a")).to.equal((0xE40C292C).toString(36)); });
});

describe("lib/openalex -- OpenAlex's refusals", () => {
    // Bodies as help.openalex.org/api/errors gives them (2026-12-16), and the 401 seen live 2026-12-20 22:53.
    it("a spent daily budget: 'budget'", () => {
        expect(wvOaRefusal(429, { error: "Rate limit exceeded", reason: "daily_budget", retryAfter: 48698 })).to.equal("budget");
        expect(wvOaRefusal(429, { error: "Rate limit exceeded", reason: "first_dollar" })).to.equal("budget");
        expect(wvOaRefusal(429, { error: "not_enough_credits" })).to.equal("budget");
        expect(wvOaRefusal(429, null, 48698), "no body: a wait of hours is the reset").to.equal("budget");
    });

    it("too many a second: 'rate' (asked again by the polite rule)", () => {
        expect(wvOaRefusal(429, { error: "Rate limit exceeded", reason: "requests_per_second", perSecondLimit: 10, retryAfter: 0.012 })).to.equal("rate");
        expect(wvOaRefusal(429, null, 1)).to.equal("rate");
        expect(wvOaRefusal(429, null, null)).to.equal("rate");
    });

    it("a key OpenAlex does not know: 'key'; anything else is not a refusal of these kinds", () => {
        expect(wvOaRefusal(401, { error: "Invalid or missing API key" })).to.equal("key");
        expect(wvOaRefusal(401, { error: "API key required for cursor paging" }, null, false), "no key was sent: none was refused").to.equal(null);
        expect(wvOaRefusal(401, null, null, false)).to.equal(null);
        expect(wvOaRefusal(401, { error: "API key required for cursor paging" }), "a key was sent: not taken").to.equal("key");
        expect(wvOaRefusal(403, null)).to.equal(null);
        expect(wvOaRefusal(404, null)).to.equal(null);
        expect(wvOaRefusal(500, null)).to.equal(null);
        expect(wvOaRefusal(0, null)).to.equal(null);
    });

    it("a budget holds until OpenAlex's reset, else an hour, at most a day", () => {
        expect(wvOaHoldMs(120)).to.equal(120000);
        expect(wvOaHoldMs(null)).to.equal(3600000);
        expect(wvOaHoldMs(0)).to.equal(3600000);
        expect(wvOaHoldMs(999999)).to.equal(86400000);
    });
});

// safe141 (2026-12-23): "#" ends an address, so OpenAlex was asked for a DOI cut short (404); with %23 it knows the paper.
describe("lib/people-sources -- a DOI in OpenAlex's address", () => {
    const doi = "10.1002/(sici)1097-0363(19990730)30:6<775::aid-fld864>3.0.co;2-#";
    for (const k of ["openalexWork", "openalexWorkId"] as const) {
        it(k + ": whole, an old Wiley one that ends with \"#\" too", () => {
            const u = new URL(WV_PP_API[k](doi));
            expect(u.hash).to.equal("");
            expect(decodeURIComponent(u.pathname)).to.equal("/works/doi:" + doi);
            expect(WV_PP_API[k]("10.1017/jfm.2021.489")).to.include("/works/doi:10.1017/jfm.2021.489?select=");
        });
    }
});
