// Node-tier unit tests for the user's own Semantic Scholar key (srcauto140, MJT 2026-12-22 13:08): lib/s2-key.ts. The key
// here is a made-up string. The request itself: test/people-s2-key.spec.js.
import { expect } from "chai";
import { WV_S2_GAP_MS, wvS2Headers, wvS2IsApi, wvS2PauseEnd, wvS2Queue, wvS2Why } from "../../src/lib/s2-key";

const FAKE = "wvFAKEkey0000";
const API = "https://api.semanticscholar.org/graph/v1/paper/batch?fields=abstract";

describe("lib/s2-key -- the user's own Semantic Scholar key", () => {
    it("goes to Semantic Scholar's API alone, over https: no other host, no look-alike", () => {
        expect(wvS2Headers(API, FAKE, { Accept: "application/json" })).to.deep.equal({ "Accept": "application/json", "x-api-key": FAKE });
        for (const url of ["http://api.semanticscholar.org/graph/v1/x", "https://api.semanticscholar.org.example.com/graph", "https://api.semanticscholar.org@example.com/", "https://api-semanticscholar.org/x",
            "https://example.com/https://api.semanticscholar.org/", "https://xapi.semanticscholar.org/", "https://www.semanticscholar.org/author/1", "https://api.semanticscholar.org:8443/x", "https://api.openalex.org/works", " https://api.semanticscholar.org/", ""]) {
            expect(wvS2IsApi(url), url).to.equal(false);
            expect(wvS2Headers(url, FAKE), url).to.deep.equal({});
        }
    });
    it("trimmed; a string that cannot be a key is not sent; the headers given are left as they are", () => {
        const base = { Accept: "a" };
        expect(wvS2Headers(API, "  " + FAKE + "\n", base)["x-api-key"]).to.equal(FAKE);
        expect(base).to.deep.equal({ Accept: "a" });
        for (const k of ["", "two words", "cl\u00e9", "a\r\nHost: x"]) expect(wvS2Headers(API, k), JSON.stringify(k)).to.deep.equal({});
    });
    it("why it did not answer: busy, the key refused (403, a made-up key's answer), else an error", () => {
        expect([429, 503].map((s) => wvS2Why(s, true))).to.deep.equal(["busy", "busy"]);
        expect([401, 403].map((s) => wvS2Why(s, true))).to.deep.equal(["key", "key"]);
        expect(wvS2Why(403, false), "no key sent: not the key's fault").to.equal("error");
        expect([0, 404, 500].map((s) => wvS2Why(s, true))).to.deep.equal(["error", "error", "error"]);
    });
});

// safe140 (review140 area 3, minor, 2026-12-22): the clock set back by an hour or more during a pause: no pause is that long.
describe("lib/s2-key -- wvS2PauseEnd(): the pause after a refusal", () => {
    it("the pause's end; none for one that ends later than any pause lasts", () => {
        const now = 1_000_000_000;
        expect(wvS2PauseEnd(now + 60000, now)).to.equal(now + 60000);
        expect(wvS2PauseEnd(now - 5, now)).to.equal(now - 5);
        expect(wvS2PauseEnd(now + 3600001, now)).to.equal(0);
    });
});

// safe140 (2026-12-22): "request 2: expected 973 to be at least 1000" (people-s2-key.spec.js, Zotero 10): the turns were
// planned 1100 ms apart, so a request that left late was followed too soon by one that left on time.
describe("lib/s2-key -- wvS2Queue(): a second at least between two sends, whoever asks", () => {
    /** A clock of its own; `late(n)`: how many ms after its time the n-th timer (from 0) ends. */
    const clock = (late: (n: number) => number = () => 0, gap?: number) => {
        const c = { t: 1_000_000_000, n: 0, waits: [] as { at: number; go: () => void }[] };
        const sleep = (ms: number) => new Promise<void>((go) => { c.waits.push({ at: c.t + ms + late(c.n++), go }); });
        const settle = async () => { for (let i = 0; i < 50; i++) await Promise.resolve(); };
        /** Until no timer is left, or `ms` have passed. */
        const run = async (ms = Infinity) => {
            const end = c.t + ms;
            await settle();
            for (let i = 0; c.waits.length; i++) {
                if (i > 1000) throw new Error("never ends");
                c.waits.sort((a, b) => a.at - b.at);
                if (c.waits[0].at > end) break;
                const w = c.waits.shift()!;
                c.t = Math.max(c.t, w.at);
                w.go();
                await settle();
            }
            if (ms !== Infinity) c.t = Math.max(c.t, end);
        };
        return { c, take: wvS2Queue(() => c.t, sleep, gap), run };
    };
    /** `n` asked at once: when each was sent, from the start. */
    const sends = async (n: number, late?: (n: number) => number) => {
        const { c, take, run } = clock(late), t0 = c.t, out: [number, number][] = [];
        for (let i = 0; i < n; i++) void take(() => 0).then(() => out.push([i, c.t - t0]));
        await run();
        return out;
    };
    const G = WV_S2_GAP_MS;

    it("the first at once, the others a gap apart, in the order asked", async () => {
        expect(G).to.be.at.least(1000);
        expect(await sends(4)).to.deep.equal([[0, 0], [1, G], [2, 2 * G], [3, 3 * G]]);
    });
    it("one that leaves late: the next one counts from its real send", async () => {
        expect(await sends(4, (n) => (n === 0 ? 700 : 0))).to.deep.equal([[0, 0], [1, G + 700], [2, 2 * G + 700], [3, 3 * G + 700]]);
        const at = (await sends(8, (n) => [130, 0, 2500, 0, 40, 0, 0][n] || 0)).map((s) => s[1]);
        expect(at).to.have.length(8);
        for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1], "request " + i).to.be.at.least(G);
    });
    it("a timer that ends early is waited for again", async () => {
        const at = (await sends(3, (n) => (n % 2 ? 0 : -3))).map((s) => s[1]);
        expect(at).to.deep.equal([0, G, 2 * G]);
    });
    it("a gap already over: at once; one asked within it waits for what is left", async () => {
        const { c, take, run } = clock(), t0 = c.t, at: number[] = [];
        const ask = () => take(() => 0).then(() => at.push(c.t - t0));
        void ask(); await run(300);
        void ask(); await run(5000);
        void ask(); await run();
        expect(at).to.deep.equal([0, G, 5300]);
    });
    it("a pause, also one that starts while they wait: none before its end, then a gap apart", async () => {
        const { c, take, run } = clock(), t0 = c.t, at: number[] = [];
        let until = 0;
        for (let i = 0; i < 3; i++) void take(() => until).then(() => at.push(c.t - t0));
        await run(500);
        until = t0 + 60000;
        await run();
        expect(at).to.deep.equal([0, 60000, 60000 + G]);
    });
    it("the key removed while they wait: no turn is needed; the queue goes on for the next key", async () => {
        const { take, run } = clock(), got: boolean[] = [];
        let key = true;
        for (let i = 0; i < 3; i++) void take(() => (key ? 0 : null)).then((v) => got.push(v));
        await run(100);
        key = false;
        await run();
        expect(got).to.deep.equal([true, false, false]);
        key = true;
        void take(() => 0).then((v) => got.push(v));
        await run();
        expect(got).to.deep.equal([true, false, false, true]);
    });
    // netgate140 (2026-12-23): theses.fr asks 5 s between two requests; the same queue, its own gap.
    it("another host's gap: counted from the real send too", async () => {
        const { c, take, run } = clock((n) => (n === 0 ? 700 : 0), 5000), t0 = c.t, at: number[] = [];
        for (let i = 0; i < 3; i++) void take(() => 0).then(() => at.push(c.t - t0));
        await run();
        expect(at).to.deep.equal([0, 5700, 10700]);
    });
    it("one that fails does not hold the others", async () => {
        const { take, run } = clock(), got: string[] = [];
        void take(() => { throw new Error("x"); }).catch(() => got.push("failed"));
        void take(() => 0).then(() => got.push("sent"));
        await run();
        expect(got).to.deep.equal(["failed", "sent"]);
    });
    it("the clock set back, during a pause too: a wait that ends, and never a loop without a wait", async () => {
        for (const back of [1000, 1800000, 3590000, 3600000, 3660000, 90000000]) {
            const { c, take, run } = clock(), t0 = c.t, at: number[] = [];
            let until = 0;
            void take(() => until).then(() => at.push(c.t));
            await run(10);
            until = t0 + 60000;
            c.t -= back;
            const from = c.t;
            void take(() => until).then(() => at.push(c.t));
            await run();
            expect(at, "set back by " + back).to.have.length(2);
            expect(at[1] - from, "set back by " + back).to.be.within(G, 3600000 + 60000);
        }
    });
});
