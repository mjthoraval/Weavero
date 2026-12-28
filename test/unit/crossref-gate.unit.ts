// Node-tier unit tests for Crossref's turns and tries (src/lib/crossref-gate.ts; addsure149, 2026-12-26: adding a paper must
// not fail because Crossref is slow or says "wait"). A made clock: no second is really waited for, nothing is asked.
import { assert, expect } from "chai";
import { WV_CR_ANSWER_MS, WV_CR_LONGEST_MS, WV_CR_SLOW_MS, wvCrDatacite, wvCrGate, wvCrKind, wvCrLimits, wvCrSaid, wvCrTry, type WvCrGroup, type WvCrState } from "../../src/lib/crossref-gate";
import { wvCrAsksAbout } from "../../src/lib/crossref-watch";

/** A clock moved by hand: `go(ms)` runs what is due, in order, and lets every promise settle on the way. */
function clock() {
    let t = 1000, n = 0;
    const due: Array<{ at: number; n: number; fn: () => void }> = [];
    const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
    return {
        now: () => t,
        set: (v: number) => { t = v; },
        after: (ms: number, fn: () => void) => { const d = { at: t + Math.max(0, ms), n: n++, fn }; due.push(d); return () => { const i = due.indexOf(d); if (i >= 0) due.splice(i, 1); }; },
        settle,
        async go(ms: number) {
            const end = t + ms;
            await settle();
            for (;;) {
                due.sort((a, b) => a.at - b.at || a.n - b.n);
                if (!due.length || due[0].at > end) break;
                const d = due.shift()!;
                t = Math.max(t, d.at);
                d.fn();
                await settle();
            }
            t = end;
        },
    };
}
const http = (status: number, retryAfter?: string) => Object.assign(new Error("HTTP " + status), { status, xmlhttp: { getResponseHeader: (h: string) => (h === "Retry-After" ? retryAfter ?? null : null) } });

describe("lib/crossref-gate -- turns", () => {
    it("one request at a time, first come first sent; a search a second, a DOI's record five a second", async () => {
        const c = clock(), g = wvCrGate(c), log: string[] = [];
        const ask = async (name: string, kind: "one" | "list", ms: number) => {
            const end = await g.take(kind);
            log.push(name + "@" + (c.now() - 1000));
            c.after(ms, () => { log.push(name + " ends@" + (c.now() - 1000)); end(); });
        };
        void ask("a", "list", 100); void ask("b", "list", 3000); void ask("c", "one", 50); void ask("d", "one", 50); void ask("e", "list", 10);
        await c.go(20000);
        // a's start + 1000 = b; b is slow, c waits for its end; c's start + 200 = d; d's start + 200 = e.
        expect(log).to.deep.equal(["a@0", "a ends@100", "b@1000", "b ends@4000", "c@4000", "c ends@4050", "d@4200", "d ends@4250", "e@4400", "e ends@4410"]);
    });

    it("a turn given back twice counts once; one never given back ends by itself", async () => {
        const c = clock(), g = wvCrGate(c);
        const end = await g.take("one");
        end(); end();
        let second = 0, third = 0;
        void g.take("one").then(() => { second = c.now(); });
        void g.take("one").then(() => { third = c.now(); });
        await c.go(1000);
        expect(second).to.equal(1200);
        expect(third, "the second still has it").to.equal(0);
        await c.go(300000);
        expect(third, "kept no longer than two minutes").to.equal(1200 + 120000);
    });

    it("nobody is asked during a refusal's wait; the one refused goes first after it", async () => {
        const c = clock(), g = wvCrGate(c), log: string[] = [];
        g.hold(7000);
        const ask = (name: string, front?: boolean) => g.take("one", { front }).then((end) => { log.push(name + "@" + (c.now() - 1000)); end(); });
        void ask("a"); void ask("b"); void ask("refused", true);
        await c.go(6999);
        expect(log).to.deep.equal([]);
        await c.go(5000);
        expect(log).to.deep.equal(["refused@7000", "a@7200", "b@7400"]);
    });

    it("a wait longer than a minute: whoever waits, or comes, learns until when", async () => {
        const c = clock(), g = wvCrGate(c);
        const end = await g.take("one"), waits = g.take("one").then(() => null, (e: unknown) => e);
        g.hold(600000);
        const e = await waits as { status: number; until: number };
        expect([e.status, e.until]).to.deep.equal([429, 1000 + 600000]);
        end();
        expect((await g.take("list").then(() => null, (x: unknown) => x) as { until: number }).until).to.equal(601000);
        await c.go(600000 - WV_CR_LONGEST_MS);
        let on = 0;
        void g.take("one").then(() => { on = c.now(); });
        await c.go(WV_CR_LONGEST_MS);
        expect(on, "a minute left: waited for").to.equal(601000);
    });

    it("one nobody wants any more takes no turn, at once when told to look", async () => {
        const c = clock(), g = wvCrGate(c);
        const end = await g.take("one");
        let want = true, said = "", after = false;
        void g.take("one", { off: () => !want }).then(() => { said = "sent"; }, (e: Error) => { said = e.message; });
        void g.take("one").then(() => { after = true; });
        want = false;
        g.poke();
        await c.settle();
        expect(said).to.equal("given up");
        expect(after).to.equal(false);
        end();
        await c.go(200);
        expect(after).to.equal(true);
    });

    it("one with little patience gives up, and the others keep their turns", async () => {
        const c = clock(), g = wvCrGate(c);
        const end = await g.take("one");
        let said = "", next = false;
        void g.take("list", { patience: 5000, front: true }).then(() => { said = "sent"; }, (e: Error) => { said = e.message; });
        void g.take("one").then(() => { next = true; });
        await c.go(4999);
        expect(said).to.equal("");
        await c.go(1);
        expect(said).to.match(/timed out/);
        end();
        await c.go(200);
        expect(next).to.equal(true);
    });

    it("a clock set back costs one wait at most", async () => {
        const c = clock(), g = wvCrGate(c);
        c.set(9e6);
        (await g.take("list"))();
        g.hold(3000);
        c.set(1000);
        let on = 0;
        void g.take("list").then(() => { on = c.now(); });
        await c.go(3000);
        expect(on).to.be.within(1000, 4000);
    });
});

describe("lib/crossref-gate -- with the user's address (crossmail150)", () => {
    /** Asks of `ms` each through `g`, noted as they start and end; how many were open at most. */
    function asks(c: ReturnType<typeof clock>, g: ReturnType<typeof wvCrGate>) {
        const log: string[] = [];
        let open = 0, most = 0;
        const ask = async (name: string, kind: "one" | "list", ms: number, plain = false) => {
            const end = await g.take(kind, { plain });
            log.push(name + "@" + (c.now() - 1000));
            most = Math.max(most, ++open);
            c.after(ms, () => { open--; end(); });
        };
        return { log, ask, most: () => most };
    }

    it("three at a time, three searches and ten records a second", async () => {
        const c = clock(), g = wvCrGate(c, () => true), a = asks(c, g);
        for (const n of ["a", "b", "c", "d", "e"]) void a.ask(n, "one", 3000);
        await c.go(20000);
        expect(a.log).to.deep.equal(["a@0", "b@100", "c@200", "d@3000", "e@3100"]);
        expect(a.most()).to.equal(3);
        a.log.length = 0;
        for (const n of ["a", "b", "c", "d"]) void a.ask(n, "list", 50);
        await c.go(20000);
        expect(a.log).to.deep.equal(["a@20000", "b@20334", "c@20668", "d@21002"]);
    });

    it("Zotero's own lookups, which name nobody, stay one at a time, five a second; three of all kinds together", async () => {
        const c = clock(), g = wvCrGate(c, () => true), a = asks(c, g);
        void a.ask("z1", "one", 1000, true); void a.ask("z2", "one", 1000, true); void a.ask("w1", "one", 5000); void a.ask("w2", "list", 5000); void a.ask("w3", "one", 5000);
        await c.go(20000);
        expect(a.log).to.deep.equal(["z1@0", "w1@0", "w2@0", "z2@1000", "w3@2000"]);
        expect(a.most()).to.equal(3);
    });

    it("an address typed or cleared counts from the next request", async () => {
        const c = clock();
        let mail = false;
        const g = wvCrGate(c, () => mail), a = asks(c, g);
        for (const n of ["a", "b", "c", "d"]) void a.ask(n, "one", 1000);
        await c.go(500);
        expect(a.log).to.deep.equal(["a@0"]);
        mail = true;
        await c.go(1000);
        expect(a.log, "from the next one that starts").to.deep.equal(["a@0", "b@1000", "c@1100", "d@1200"]);
        mail = false;
        a.log.length = 0;
        void a.ask("e", "one", 1000); void a.ask("f", "one", 1000);
        await c.go(5000);
        expect(a.log).to.deep.equal(["e@2000", "f@3000"]);
    });

    it("what an answer says of its limits slows it down, and never makes it faster than the page says", async () => {
        const c = clock(), g = wvCrGate(c, () => true), a = asks(c, g);
        g.limits("one", true, { gap: 500, at: 2 });
        for (const n of ["a", "b", "c"]) void a.ask(n, "one", 2000);
        await c.go(10000);
        expect(a.log).to.deep.equal(["a@0", "b@500", "c@2000"]);
        g.limits("one", true, { gap: 1, at: 50 });
        a.log.length = 0;
        for (const n of ["a", "b", "c", "d"]) void a.ask(n, "one", 2000);
        await c.go(10000);
        expect(a.log).to.deep.equal(["a@10000", "b@10100", "c@10200", "d@12000"]);
        // Without an address: its own limits, and never more than one.
        g.limits("list", false, { gap: 3000, at: 50 });
        a.log.length = 0;
        void a.ask("p", "list", 10, true); void a.ask("q", "list", 10, true);
        await c.go(10000);
        expect(a.log).to.deep.equal(["p@20000", "q@23000"]);
    });

    it("a refusal's wait holds all, with an address too", async () => {
        const c = clock(), g = wvCrGate(c, () => true), a = asks(c, g);
        g.hold(7000);
        void a.ask("a", "one", 10); void a.ask("b", "list", 10); void a.ask("z", "one", 10, true);
        await c.go(6999);
        expect(a.log).to.deep.equal([]);
        await c.go(1);
        expect(a.log).to.deep.equal(["a@7000", "b@7000", "z@7000"]);
    });

    it("the limits' headers read", () => {
        const of = (h: Record<string, string>) => wvCrLimits((n) => h[n.toLowerCase()] ?? null);
        expect(of({ "x-rate-limit-limit": "10", "x-rate-limit-interval": "1s", "x-concurrency-limit": "3" })).to.deep.equal({ gap: 100, at: 3 });
        expect(of({ "x-rate-limit-limit": "3", "x-rate-limit-interval": "1" })).to.deep.equal({ gap: 334, at: null });
        expect(of({ "x-rate-limit-limit": "1", "x-rate-limit-interval": "9999s" }), "a minute at most").to.deep.equal({ gap: WV_CR_LONGEST_MS, at: null });
        for (const h of [{}, { "x-rate-limit-limit": "0", "x-rate-limit-interval": "1s", "x-concurrency-limit": "0" }, { "x-rate-limit-limit": "many", "x-rate-limit-interval": "1h", "x-concurrency-limit": "-1" }]) expect(of(h as Record<string, string>)).to.deep.equal({ gap: null, at: null });
        expect(wvCrLimits(() => { throw new Error("no such header"); })).to.deep.equal({ gap: null, at: null });
    });
});

describe("lib/crossref-gate -- tries", () => {
    /** `answers`: what each try gets: [ms it takes, a value or an error]. */
    function made(answers: Array<[number, unknown]>, o: { tries?: number; silent?: number; off?: () => boolean; group?: WvCrGroup; g?: ReturnType<typeof wvCrGate>; c?: ReturnType<typeof clock> } = {}) {
        const c = o.c || clock(), g = o.g || wvCrGate(c), sent: number[] = [], states: string[] = [];
        let done: unknown = null;
        const p = wvCrTry(g, c, {
            tries: o.tries || 3, silent: o.silent, off: o.off, group: o.group,
            on: (s: WvCrState | null) => { states.push(s ? s.at + (s.at === "wait" ? ":" + s.why : "") + "@" + (c.now() - 1000) : "end"); },
            run: async (t) => {
                const end = await g.take("list", t);
                const [ms, a] = answers[sent.length] || [0, new Error("one try too many")];
                sent.push(c.now() - 1000);
                t.sent();
                try { return await new Promise((ok, no) => { c.after(ms, () => (a instanceof Error ? no(a) : ok(a))); }); }
                finally { end(); }
            },
        }).then((r) => { done = r; return r; });
        return { c, g, sent, states, p, got: () => done };
    }

    it("a slow answer is waited for, and said to be slow after 5 s", async () => {
        const m = made([[12000, "found"]]);
        await m.c.go(12000);
        expect(m.got()).to.deep.equal({ ok: true, value: "found" });
        expect(m.states).to.deep.equal(["asked@0", "slow@" + WV_CR_SLOW_MS, "end"]);
        expect(WV_CR_ANSWER_MS, "three times the slowest measured, 10.3 s").to.be.at.least(30000);
    });

    it("refused with Retry-After: asked again after it, not before", async () => {
        const m = made([[80, http(429, "7")], [300, "found"]]);
        await m.c.go(20000);
        expect(m.got()).to.deep.equal({ ok: true, value: "found" });
        expect(m.sent).to.deep.equal([0, 7080]);
        expect(m.states).to.deep.equal(["asked@0", "wait:refused@80", "asked@7080", "end"]);
    });

    it("refused without a time: 5 s, then 15 s, then it ends, with the reason; the next paper waits too", async () => {
        const m = made([[80, http(429)], [80, http(503)], [80, http(429)], [0, "too many"]]);
        await m.c.go(60000);
        expect(m.sent).to.deep.equal([0, 5080, 20160]);
        const r = m.got() as { ok: boolean; why: string; until: number };
        expect([r.ok, r.why, r.until]).to.deep.equal([false, "refused", 0]);
    });

    it("Retry-After 0 is a second; a date is read", async () => {
        const m = made([[0, http(429, "0")], [0, http(429, new Date(1000 + 9000).toUTCString())], [0, "found"]]);
        await m.c.go(20000);
        expect(m.sent).to.deep.equal([0, 1000, 9000]);
    });

    it("asked to wait longer than a minute: not waited for, and until when is said", async () => {
        const m = made([[80, http(429, "600")], [0, "too many"]]);
        await m.c.go(100);
        const r = m.got() as { ok: boolean; why: string; until: number };
        expect([r.ok, r.why, r.until]).to.deep.equal([false, "refused", 1080 + 600000]);
        expect(m.sent).to.have.length(1);
    });

    it("never answered: tried again, a bounded number of times; anything else, and not found, once", async () => {
        const slow = () => new Error("Request timed out after 30000 ms");
        const m = made([[30000, slow()], [30000, slow()], [30000, slow()], [0, "too many"]]);
        await m.c.go(200000);
        expect(m.sent).to.deep.equal([0, 35000, 80000]);
        expect((m.got() as { why: string }).why).to.equal("silent");
        const two = made([[30000, slow()], [30000, slow()], [0, "too many"]], { silent: 2 });
        await two.c.go(200000);
        expect(two.sent).to.deep.equal([0, 35000]);
        for (const e of [new Error("Zotero is offline"), http(404), http(403), http(400)]) {
            const one = made([[10, e], [0, "too many"]]);
            await one.c.go(60000);
            expect(one.sent, e.message).to.have.length(1);
            expect((one.got() as { ok: boolean }).ok).to.equal(false);
        }
    });

    it("cancelled while it waits: not sent again, at once", async () => {
        let off = false;
        const m = made([[80, http(429, "30")], [0, "too many"]], { off: () => off });
        await m.c.go(1000);
        off = true;
        m.g.poke();
        await m.c.settle();
        expect((m.got() as { why: string }).why).to.equal("cancelled");
        await m.c.go(60000);
        expect(m.sent).to.have.length(1);
    });

    it("cancelled while it is asked: its answer is not used", async () => {
        let off = false;
        const m = made([[3000, "found"]], { off: () => off });
        await m.c.go(1000);
        off = true;
        await m.c.go(3000);
        expect((m.got() as { why: string }).why).to.equal("cancelled");
    });

    it("a batch: after two papers in a row that used up their tries the rest is not asked; an answer in between starts again", async () => {
        const c = clock(), g = wvCrGate(c), dead: Array<[number, unknown]> = [[0, http(429)], [0, http(429)], [0, http(429)]];
        const group: WvCrGroup = { bad: 0 };
        const one = made(dead, { c, g, group }), two = made([[0, "found"]], { c, g, group }), three = made(dead, { c, g, group }), four = made(dead, { c, g, group }), five = made([[0, "found"]], { c, g, group });
        await c.go(300000);
        expect((two.got() as { ok: boolean }).ok).to.equal(true);
        expect([one, three, four].map((m) => m.sent.length)).to.deep.equal([3, 3, 3]);
        expect(five.sent, "not asked").to.have.length(0);
        const r = five.got() as { ok: boolean; why: string; rest?: boolean };
        expect([r.ok, r.why, r.rest]).to.deep.equal([false, "refused", true]);
    });
});

describe("lib/crossref-gate -- what it reads", () => {
    it("a DOI's record or a search; a DOI that is DataCite's", () => {
        expect(wvCrKind("https://api.crossref.org/works/10.5555/a%2Fb")).to.equal("one");
        for (const u of ["https://api.crossref.org/works?query.bibliographic=a&rows=2", "https://api.crossref.org/works?filter=doi:10.1/a", "https://api.crossref.org/works/"]) expect(wvCrKind(u), u).to.equal("list");
        expect(["10.48550/arXiv.2101.1", "10.5281/zenodo.1", "10.5555/a", "10.52811/a"].map(wvCrDatacite)).to.deep.equal([true, true, false, false]);
    });

    it("an error: refused (429, a server's fault), silent (a time limit), or failed", () => {
        const at = 1000;
        expect(wvCrSaid(http(429, "3"), at)).to.deep.equal({ why: "refused", after: 3000 });
        expect(wvCrSaid(http(502), at)).to.deep.equal({ why: "refused", after: null });
        expect(wvCrSaid(new Error("timeout"), at).why).to.equal("silent");
        expect(wvCrSaid(http(404), at).why).to.equal("failed");
        expect(wvCrSaid(null, at).why).to.equal("failed");
    });

    it("a request is known by its DOI, encoded, or handed on inside another address, and no other one", () => {
        const doi = "10.5555/A(b).1", u = "https://api.crossref.org/v1/works/" + encodeURIComponent(doi.toLowerCase()) + "/transform";
        for (const x of [u, "https://doi.org/" + doi, "https://elsewhere.example/?u=" + encodeURIComponent(u)]) assert.isTrue(wvCrAsksAbout(x, doi), x);
        assert.isFalse(wvCrAsksAbout("https://doi.org/10.5555%2Fother", doi));
        assert.isFalse(wvCrAsksAbout("https://doi.org/100%", doi), "not an encoded address");
        assert.isTrue(wvCrAsksAbout("https://doi.org/10.5555%2Fother", ""), "no DOI known beforehand");
    });
});
