// Node-tier unit tests for the one request of Zotero's lookup of a DOI (src/lib/crossref-lookup.ts; nowatch358, 2026-12-28). The lookup
// and Zotero.HTTP are stand-ins; the real ones are in test/add-crossref-same.spec.js and test/add-crossref.spec.js.
import { assert, expect } from "chai";
import { wvAxLead, wvCrIsDoiAsk, wvCrLead, wvCrNotThere } from "../../src/lib/crossref-lookup";

const G = globalThis as unknown as { Zotero?: unknown }, had = Object.getOwnPropertyDescriptor(G, "Zotero");
const URL1 = "https://doi.org/10.5555%2Fa", HEAD = { headers: { Accept: "x" } };
type Ask = (url: string, options?: object) => Promise<string>;
type Sent = { method: string; url: string; options: { headers?: object; errorDelayMax?: number; noRetryOnThrottle?: boolean; notificationCallbacks: { asyncOnChannelRedirect(a: unknown, b: object, c: number, d: object): void } } };

describe("crossref-lookup", () => {
    let sent: Sent[], plain: string[], told: string[], answer: (s: Sent) => unknown;
    /** A lookup as Zotero makes one: its box is made when it starts. */
    const lookup = () => ({
        _sandboxManager: undefined as undefined | { sandbox: { requestText?: Ask } },
        _generateSandbox() { this._sandboxManager = { sandbox: { requestText: async (u: string) => { plain.push(u); return "Zotero's"; } } }; return "made"; },
    });
    /** One led, started: how it asks, and what it met. */
    const led = () => {
        const tr = lookup(), met = wvCrLead(tr, "10.5555/A", (who) => told.push(who));
        assert.equal(tr._generateSandbox(), "made");
        return { ask: tr._sandboxManager!.sandbox.requestText as Ask, met };
    };
    const refusal = (status: number, retry?: string) => Object.assign(new Error("HTTP " + status), { status, xmlhttp: { getResponseHeader: () => retry ?? null } });
    const caught = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as Error; } return null; };
    const redirect = (s: Sent, host: string) => { let r = -1; s.options.notificationCallbacks.asyncOnChannelRedirect(null, { URI: { asciiHost: host } }, 0, { onRedirectVerifyCallback: (x: number) => { r = x; } }); return r; };

    beforeEach(() => {
        sent = []; plain = []; told = []; answer = () => ({ response: "the record" });
        G.Zotero = { HTTP: { request: async (method: string, url: string, options: Sent["options"]) => { const s = { method, url, options }; sent.push(s); return answer(s); } } };
    });
    after(() => { if (had) Object.defineProperty(G, "Zotero", had); else delete G.Zotero; });

    it("doi.org asked for that DOI's record, and nothing else, is ours", () => {
        expect(["https://doi.org/10.5555%2Fa", "https://doi.org/10.5555/a", "https://doi.org/ra/10.5555%2Fa", "https://doi.org/10.5555%2Fother", "https://doi.org/10.5555/100%", "https://doi.org.example/10.5555", "http://doi.org/10.5555/a", "https://api.crossref.org/works/10.5555"].map((u) => wvCrIsDoiAsk(u, HEAD, "10.5555/A"))).to.deep.equal([true, true, false, false, false, false, false, false]);
        assert.isTrue(wvCrIsDoiAsk(URL1, {}, "10.5555/a"));
        assert.isFalse(wvCrIsDoiAsk(URL1, { ...HEAD, method: "POST" }, "10.5555/a"));
    });

    it("asked once, with the translator's own headers, no try again by Zotero; another address stays Zotero's", async () => {
        const { ask, met } = led();
        assert.equal(await ask(URL1, HEAD), "the record");
        assert.lengthOf(sent, 1);
        const o = sent[0].options;
        expect([sent[0].method, sent[0].url, o.headers, o.errorDelayMax, o.noRetryOnThrottle]).to.deep.equal(["GET", URL1, HEAD.headers, 0, true]);
        assert.isNull(met());
        assert.equal(await ask("https://elsewhere.example/", HEAD), "Zotero's");
        assert.lengthOf(sent, 1);
    });

    it("who is asked: doi.org, then Crossref once led there; every redirect is followed", async () => {
        answer = (s) => { expect([redirect(s, "api.crossref.org"), redirect(s, "elsewhere.example")]).to.deep.equal([0, 0]); throw refusal(503, "7"); };
        const { ask, met } = led(), e = await caught(ask(URL1, HEAD));
        assert.equal((e as unknown as { status: number }).status, 503, "the translator is told");
        expect(told).to.deep.equal(["doi.org", "Crossref"]);
        const m = met();
        expect([m?.who, m?.status, m?.said]).to.deep.equal(["Crossref", 503, { why: "refused", after: 7000 }]);
        assert.lengthOf(plain, 0, "not asked again");
    });

    it("no answer: silent after the time limit, failed without a connection; not there is not a failure", async () => {
        const { ask, met } = led();
        answer = () => { throw new Error("Request timed out after 30000 ms"); };
        await caught(ask(URL1, HEAD));
        expect([met()?.said.why, met()?.status, met()?.who]).to.deep.equal(["silent", 0, "doi.org"]);
        answer = () => { throw refusal(0); };
        await caught(ask(URL1, HEAD));
        assert.equal(met()?.said.why, "failed");
        for (const s of [404, 410]) { answer = () => { throw refusal(s); }; await caught(ask(URL1, HEAD)); assert.isTrue(wvCrNotThere(met()), String(s)); }
        answer = () => ({ response: null });
        assert.equal(await ask(URL1, HEAD), "");
        assert.isNull(met(), "the last request counts");
        assert.isFalse(wvCrNotThere(null));
    });

    it("this computer offline: nothing was asked, Zotero says so", async () => {
        const { ask, met } = led();
        answer = () => { throw new Error("Request could not be completed because Zotero is offline"); };
        assert.isNotNull(await caught(ask(URL1, HEAD)));
        assert.isNull(met());
        assert.lengthOf(plain, 0);
    });

    it("a fault of ours: Zotero asks", async () => {
        const { ask, met } = led();
        answer = () => { throw new TypeError("x is not a function"); };
        assert.equal(await ask(URL1, HEAD), "Zotero's");
        assert.isNull(met());
    });

    it("arXiv: a feed without a paper, or with its own error, is \"not there\"; a paper goes on, its journal's DOI said; anything else is Zotero's", async () => {
        const entry = (id: string, more = "") => '<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>' + id + "</id>" + more + "</entry></feed>";
        const run = async (text: string) => {
            const then: boolean[] = [], tr = lookup();
            tr._generateSandbox = function () { this._sandboxManager = { sandbox: { requestText: async () => text } }; return "made"; };
            const met = wvAxLead(tr, async (doi) => { then.push(doi); });
            tr._generateSandbox();
            const e = await caught((tr._sandboxManager!.sandbox.requestText as Ask)("https://export.arxiv.org/api/query?id_list=x"));
            return [!!e, wvCrNotThere(met()), then];
        };
        expect(await run('<feed xmlns="http://www.w3.org/2005/Atom"></feed>')).to.deep.equal([true, true, []]);
        expect(await run(entry("http://arxiv.org/api/errors#incorrect_id_format_for_x"))).to.deep.equal([true, true, []]);
        expect(await run(entry("http://arxiv.org/abs/2101.00001v1"))).to.deep.equal([false, false, [false]]);
        expect(await run(entry("http://arxiv.org/abs/2101.00001v1", "<arxiv:doi>10.5555/a</arxiv:doi>"))).to.deep.equal([false, false, [true]]);
        expect(await run("<html>busy</html>")).to.deep.equal([false, false, [false]]);
    });

    it("a lookup without the place we know is left alone", () => {
        assert.isNull(wvCrLead({}, "10.5555/a", () => assert.fail("told"))());
        const tr = { _generateSandbox: () => 1 };
        wvCrLead(tr, "10.5555/a", () => {});
        assert.equal(tr._generateSandbox(), 1, "no box: made as it is");
    });
});
