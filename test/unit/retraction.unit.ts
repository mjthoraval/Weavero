// Node-tier unit tests of "is this paper retracted" (src/lib/retraction.ts, retract146). Invented DOIs only; the server
// and Zotero's prefix list are stand-ins.
import { expect } from "chai";
import { WvRtDeps, WvRtRow, wvRtBook, wvRtLook, wvRtOfItems, wvRtPmid, wvRtRetry, wvRtSaidOf } from "../../src/lib/retraction";

/** A stand-in: a key is "h(" + value + ")", a prefix its type and the value's first 6 characters. */
const rig = (listed: string[], rows: WvRtRow[], o: { fail?: boolean; mark?: string | null } = {}) => {
    const st = { asked: [] as string[][], now: 1000, fail: !!o.fail, mark: o.mark === undefined ? "e1" as string | null : o.mark, due: [] as Array<() => void>, wait: null as Promise<void> | null };
    const waits: number[] = [];
    const deps: WvRtDeps = {
        list: () => st.mark,
        key: (t, v) => (t === "d" ? "h(" + v.toLowerCase() + ")" : v),
        prefix: (t, v) => { const p = t + v.toLowerCase().slice(0, 10); return listed.includes(p) ? p : ""; },
        ask: async (ps) => { st.asked.push(ps); await st.wait; if (st.fail) throw new Error("404"); return rows; },
        now: () => st.now,
        soon: (fn) => { st.due.push(fn); },
        failed: (ms) => { waits.push(ms); },
    };
    const book = wvRtBook(deps);
    /** What waits is run, and its answers are in. */
    const run = async () => { for (const f of st.due.splice(0)) f(); for (let i = 0; i < 20; i++) await Promise.resolve(); };
    return { st, book, run, waits };
};
const BAD = "10.5555/BAD.1", BAD_KEY = "h(10.5555/bad.1)";
const row = (o: Partial<WvRtRow> = {}): WvRtRow => ({ doi: BAD_KEY, date: "2020-05-04 00:00:00", retractionDOI: "10.5555/notice.1", reasons: ["Error in Data"], ...o });

describe("lib/retraction -- wvRtBook()", () => {
    it("a paper whose prefix is not in Zotero's list is not retracted, and nothing is asked", async () => {
        const { st, book, run } = rig([], [row()]);
        expect(book.get({ doi: "10.6666/ok" })).to.equal(null);
        book.want([{ doi: "10.6666/ok" }]);
        await run();
        expect(st.asked).to.deep.equal([]);
    });
    it("a prefix in the list: unknown until the server answers, then the exact DOI, its date and its notice", async () => {
        const { st, book, run } = rig(["d10.5555/ba"], [row()]);
        expect(book.get({ doi: BAD })).to.equal(undefined);
        let told = 0;
        book.want([{ doi: BAD }], () => told++);
        await run();
        expect(st.asked).to.deep.equal([["d10.5555/ba"]]);
        expect(book.get({ doi: BAD })).to.deep.equal({ date: "2020-05-04", url: "https://doi.org/10.5555/notice.1", replaced: false });
        expect(told).to.equal(1);
    });
    it("another paper of the same prefix is not retracted, and its list is not told", async () => {
        const { book, run } = rig(["d10.5555/ba"], [row()]);
        let told = 0;
        book.want([{ doi: "10.5555/bad.2" }], () => told++);
        await run();
        expect(book.get({ doi: "10.5555/bad.2" })).to.equal(null);
        expect(told).to.equal(0);
    });
    it("a failed request is no answer: unknown, asked again later and not before", async () => {
        const { st, book, run } = rig(["d10.5555/ba"], [row()], { fail: true });
        book.want([{ doi: BAD }]);
        await run();
        expect(book.get({ doi: BAD })).to.equal(undefined);
        book.want([{ doi: BAD }]);
        await run();
        expect(st.asked.length).to.equal(1);
        st.now += 61000;
        st.fail = false;
        book.want([{ doi: BAD }]);
        await run();
        expect(st.asked.length).to.equal(2);
        expect(book.get({ doi: BAD })).to.not.equal(null);
        expect(book.get({ doi: BAD })).to.not.equal(undefined);
    });
    it("a list of papers is one request, each prefix once; an answer kept is not asked again", async () => {
        const { st, book, run } = rig(["d10.5555/ba", "p12345"], [row(), row({ doi: undefined, pmid: 12345 })]);
        book.want([{ doi: BAD }, { doi: "10.5555/bad.2" }]);
        book.want([{ pmid: "12345" }, { doi: BAD }]);
        await run();
        expect(st.asked.map((a) => a.slice().sort())).to.deep.equal([["d10.5555/ba", "p12345"]]);
        expect(book.get({ pmid: "12345" })).to.not.equal(null);
        book.want([{ doi: BAD }]);
        await run();
        expect(st.asked.length).to.equal(1);
    });
    it("a list drawn again while the request is on its way is told too, without another request", async () => {
        const { st, book, run } = rig(["d10.5555/ba"], [row()]);
        let answer = () => {}, told = 0;
        st.wait = new Promise<void>((r) => { answer = r; });
        book.want([{ doi: BAD }], () => { told += 1; });
        await run();
        book.want([{ doi: BAD }], () => { told += 10; });
        await run();
        expect(told).to.equal(0);
        answer();
        await run();
        expect(told).to.equal(11);
        expect(st.asked.length).to.equal(1);
    });
    it("Zotero's setting off, or its list not there: unknown, nothing asked", async () => {
        const { st, book, run } = rig(["d10.5555/ba"], [row()], { mark: null });
        expect(book.get({ doi: BAD })).to.equal(undefined);
        book.want([{ doi: BAD }]);
        await run();
        expect(st.asked).to.deep.equal([]);
    });
    it("a new list of Zotero's drops what was answered with the old one", async () => {
        const { st, book, run } = rig(["d10.5555/ba"], [row()]);
        book.want([{ doi: BAD }]);
        await run();
        st.mark = "e2";
        expect(book.get({ doi: BAD })).to.equal(undefined);
    });
    it("a new list of Zotero's says that its server is back: what failed is asked at once", async () => {
        const { st, book, run } = rig(["d10.5555/ba"], [row()], { fail: true });
        book.want([{ doi: BAD }]);
        await run();
        st.fail = false;
        st.mark = "e2";
        book.want([{ doi: BAD }]);
        await run();
        expect(st.asked.length).to.equal(2);
        expect(book.get({ doi: BAD })).to.not.equal(undefined);
    });
    it("a failed request says when the next can go, so that what is drawn is looked up again", async () => {
        const { st, book, run, waits } = rig(["d10.5555/ba"], [row()], { fail: true });
        book.want([{ doi: BAD }]);
        await run();
        expect(waits).to.deep.equal([60000]);
        st.now += 60001;
        book.want([{ doi: BAD }]);
        await run();
        expect(waits).to.deep.equal([60000, 120000]);
    });
    it("a list whose redraw throws stops neither the others nor the next request", async () => {
        const { st, book, run } = rig(["d10.5555/ba", "d10.5555/ne"], [row()]);
        let told = 0;
        // A reader closed meanwhile: its popup is a dead object.
        book.want([{ doi: BAD }], () => { throw new Error("can't access dead object"); });
        book.want([{ doi: BAD }], () => { told++; });
        await run();
        expect(told, "the other list").to.equal(1);
        book.want([{ doi: "10.5555/next.1" }]);
        await run();
        expect(st.asked.length, "asked after it").to.equal(2);
        expect(book.get({ doi: "10.5555/next.1" })).to.equal(null);
    });
    it("no DOI and no PMID: unknown", () => {
        expect(rig([], []).book.get({})).to.equal(undefined);
    });
    it("Zotero's list changed while the request was on its way: that answer is not used", async () => {
        const { st, book, run } = rig(["d10.5555/ba"], [row()]);
        let answer = () => {};
        st.wait = new Promise<void>((r) => { answer = r; });
        book.want([{ doi: BAD }]);
        await run();
        st.mark = "e2";
        expect(book.get({ doi: BAD })).to.equal(undefined);
        answer();
        await run();
        expect(book.get({ doi: BAD })).to.equal(undefined);
    });
    it("more than 300 prefixes: 300 a request", async () => {
        const dois = Array.from({ length: 301 }, (_, i) => "10.55/" + String(i).padStart(4, "0"));
        const { st, book, run } = rig(dois.map((d) => "d" + d), []);
        book.want(dois.map((doi) => ({ doi })));
        await run();
        await run();
        expect(st.asked.map((x) => x.length)).to.deep.equal([300, 1]);
    });
});

describe("lib/retraction -- wvRtRetry()", () => {
    it("a look far away does not keep the next try from being near; one that comes before the try serves it", () => {
        const r = wvRtRetry();
        expect(r.next(60100)).to.equal(1000);
        expect(r.next(900)).to.equal(null);
        expect(r.next(null)).to.equal(2000);
    });
    it("fifty rows drawn at once are one try; the wait doubles from one look to the next, a minute at the most", () => {
        const r = wvRtRetry(), looks: Array<number | null> = [];
        for (let look = 0; look < 8; look++) {
            looks.push(r.next(null));
            for (let row = 1; row < 50; row++) expect(r.next(looks[look])).to.equal(null);
        }
        expect(looks).to.deep.equal([1000, 2000, 4000, 8000, 16000, 32000, 60000, 60000]);
        r.reset();
        expect(r.next(null)).to.equal(1000);
    });
});

describe("lib/retraction -- wvRtLook()", () => {
    /** A clock moved by hand, and what is set on it. */
    const clock = () => {
        const c = { now: 0, set: new Map<number, { at: number; fn: () => void }>(), most: 0, n: 0, ran: [] as number[] };
        const look = wvRtLook({
            now: () => c.now,
            set: (fn, ms) => { c.set.set(++c.n, { at: c.now + ms, fn }); c.most = Math.max(c.most, c.set.size); return c.n; },
            clear: (t) => { c.set.delete(t as number); },
        }, () => { c.ran.push(c.now); });
        const to = (end: number) => {
            for (;;) {
                const next = Array.from(c.set).filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
                if (!next) break;
                c.set.delete(next[0]); c.now = next[1].at; next[1].fn();
            }
            c.now = end;
        };
        return { c, look, to };
    };
    it("the nearer look wins, never two at once; the later one asked for still comes, at its time", () => {
        const { c, look, to } = clock();
        look.soon(60100, true);    // a request failed: its server is asked again then
        to(5000);
        look.soon(1000);           // a list not there yet
        expect(look.left()).to.equal(1000);
        to(6000);
        expect(c.ran).to.deep.equal([6000]);
        to(200000);
        expect(c.ran).to.deep.equal([6000, 60100]);
        expect(c.most).to.equal(1);
    });
    it("a later one asked for while a nearer waits comes too; the same again is one look", () => {
        const { c, look, to } = clock();
        look.soon(1000); look.soon(1000); look.soon(60100, true);
        to(200000);
        expect(c.ran).to.deep.equal([1000, 60100]);
        expect(c.most).to.equal(1);
        expect(look.left()).to.equal(null);
    });
    it("the list missing for 33 s, then found again: its long wait goes, a near look comes, and missing again it is looked for in a second", () => {
        const { c, look, to } = clock(), r = wvRtRetry();
        const missing = () => { const ms = r.next(look.left()); if (ms !== null) look.soon(ms); };
        const found = () => { if (r.reset()) look.soon(50); };
        for (let t = 0; t <= 33000; t += 500) { to(t); missing(); }
        expect(look.left()).to.be.above(20000);
        found();
        expect(look.left()).to.equal(50);
        to(33050); found();
        expect(look.left()).to.equal(null);
        missing();
        expect(look.left()).to.equal(1000);
        const n = c.ran.length;
        to(34050);
        expect(c.ran.length).to.equal(n + 1);
        to(300000);
        expect(c.ran.length).to.equal(n + 1);
    });
    it("stopped: none comes, and none is set", () => {
        const { c, look, to } = clock();
        look.soon(1000); look.stop(); look.soon(10);
        to(200000);
        expect(c.ran).to.deep.equal([]);
        expect(c.n).to.equal(1);
    });
});

describe("lib/retraction -- what the source says", () => {
    it("retracted and replaced is said", () => {
        expect(wvRtSaidOf(row({ reasons: ["Retract and Replace"] }), "").replaced).to.equal(true);
    });
    it("a notice with a PMID only: PubMed; the paper's own PMID, or a hash for a DOI, is no notice", () => {
        expect(wvRtSaidOf(row({ retractionDOI: "", retractionPMID: 77 }), "5").url).to.equal("https://pubmed.ncbi.nlm.nih.gov/77/");
        expect(wvRtSaidOf(row({ retractionDOI: "", retractionPMID: 5 }), "5").url).to.equal("");
        expect(wvRtSaidOf(row({ retractionDOI: "da39a3ee5e6b4b0d3255bfef95601890afd80709" }), "").url).to.equal("");
    });
    it("asked by DOI: the row's own PMID is no notice", async () => {
        const book = async (retractionPMID: number) => {
            const soon: Array<() => void> = [], r = { doi: "h1", pmid: 5, date: "2020-01-02", retractionDOI: "", retractionPMID, reasons: [] };
            const b = wvRtBook({ list: () => "1", prefix: () => "h", key: () => "h1", ask: async () => [r], now: () => 0, soon: (f: () => void) => { soon.push(f); } } as unknown as Parameters<typeof wvRtBook>[0]);
            b.want([{ doi: "10.5555/a" }]);
            for (const f of soon) f();
            await new Promise((ok) => { setTimeout(ok, 5); });
            return b.get({ doi: "10.5555/a" })!.url;
        };
        expect([await book(5), await book(77)]).to.deep.equal(["", "https://pubmed.ncbi.nlm.nih.gov/77/"]);
    });
    it("a date that is none is left out", () => {
        expect(wvRtSaidOf(row({ date: "0000-00-00" }), "").date).to.equal("");
        expect(wvRtSaidOf(row({ date: undefined }), "").date).to.equal("");
    });
    it("a printed PMID: the only one, else none", () => {
        expect(wvRtPmid("A. Author. A title. PMID: 1234567.")).to.equal("1234567");
        expect(wvRtPmid("PMID 1234567; PMID 7654321")).to.equal("");
        expect(wvRtPmid("PMCID: PMC1234567")).to.equal("");
    });
});

describe("lib/retraction -- which of your items speak for the cited paper", () => {
    const J = "10.5555/journal.1", A = "10.48550/arxiv.2101.01234";
    const it1 = (bad: boolean, doi: string, pmid = "") => ({ bad, doi, pmid });
    it("your copy has another DOI than the printed one: it says nothing of it", () => {
        expect(wvRtOfItems({ doi: J }, [it1(false, A)])).to.equal(undefined);
        expect(wvRtOfItems({ doi: J }, [it1(true, "10.5555/other.7")])).to.equal(undefined);
    });
    it("the same DOI, however written: Zotero's verdict", () => {
        expect(wvRtOfItems({ doi: "10.5555/JOURNAL.1" }, [it1(true, J)])).to.equal(0);
        expect(wvRtOfItems({ doi: J }, [it1(false, J)])).to.equal(null);
        expect(wvRtOfItems({ doi: A + "v2" }, [it1(true, A)])).to.equal(0);
    });
    it("a printed DOI cut at a line's end is the item's", () => {
        expect(wvRtOfItems({ doi: "10.5555/journal" }, [it1(true, J)])).to.equal(0);
        expect(wvRtOfItems({ doi: "10.5555/" }, [it1(true, J)])).to.equal(0);
        expect(wvRtOfItems({ doi: J }, [it1(true, J + "2")]), "another number").to.equal(undefined);
    });
    it("a preprint is not retracted because its published version is, nor the reverse", () => {
        expect(wvRtOfItems({ doi: A }, [it1(true, J)])).to.equal(undefined);
        expect(wvRtOfItems({ doi: A }, [it1(true, J), it1(false, A)])).to.equal(null);
        expect(wvRtOfItems({ doi: J }, [it1(true, A), it1(false, J)])).to.equal(null);
    });
    it("no identifier printed: an item of the same kind, a preprint or a published paper", () => {
        expect(wvRtOfItems({}, [it1(false, A), it1(true, J)], false)).to.equal(1);
        expect(wvRtOfItems({}, [it1(false, J), it1(true, A)], false)).to.equal(null);
        expect(wvRtOfItems({}, [it1(true, J)], true)).to.equal(null);
        expect(wvRtOfItems({}, [it1(true, "", "77")], false)).to.equal(0);
    });
    it("the items of a row, no reference: the first is the paper", () => {
        expect(wvRtOfItems({}, [it1(false, A), it1(true, J)])).to.equal(null);
        expect(wvRtOfItems({}, [it1(true, J), it1(false, A)])).to.equal(0);
        expect(wvRtOfItems({}, [it1(false, J), it1(true, J)])).to.equal(1);
    });
    it("by the PMID, where the DOIs cannot be compared", () => {
        expect(wvRtOfItems({ pmid: "77" }, [it1(true, J, "77")])).to.equal(0);
        expect(wvRtOfItems({ pmid: "78" }, [it1(true, J, "77")])).to.equal(undefined);
        expect(wvRtOfItems({ doi: J }, [it1(true, "", "77")])).to.equal(undefined);
    });
    it("no item: nothing said", () => {
        expect(wvRtOfItems({ doi: J }, [])).to.equal(undefined);
    });
});
