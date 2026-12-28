/* global describe, it, before, after, assert, Zotero, wvT */

// Zotero's lookup of a PMID, an ISBN or a DOI waits for its start-up update (`Zotero.Schema.schemaUpdatePromise`), which
// may never end: the popup of Add to My Library said "saving" for good. Nothing is asked of the internet here.
describe("Weavero — Add to My Library while Zotero's start-up update never ends", function () {
    this.timeout(120000);
    const S = /** @type {any} */ (Zotero).Schema, Search = /** @type {any} */ (Zotero).Translate.Search.prototype;
    const EARLY = "Zotero has not finished starting, so it cannot look up papers yet: nothing was added";
    let wv, win, was, free, own, asked = 0;
    const jobs = [];

    const add = async (ids) => {
        const t0 = Date.now(), going = wv._wvAmAdd(win, ids, "WV-TEST late").then((j) => { jobs.push(j); return j; });
        const job = await Promise.race([going, wvT.sleep(45000).then(() => null)]);   // fixed-wait: a bound, the Add ends it first
        assert.isOk(job, "the Add is still saving after 45 s");
        return { job, ms: Date.now() - t0 };
    };

    const hold = () => { S.schemaUpdatePromise = new Promise((resolve) => { free = resolve; }); };

    before(function () {
        wv = wvT.plugin(); win = wvT.win();
        for (const m of ["_wvAmAdd", "_wvAmDone"]) wvT.method(m);
        own = Object.getOwnPropertyDescriptor(Search, "translate");
        Search.translate = async () => { asked++; return []; };
        was = S.schemaUpdatePromise;
        hold();
    });
    after(async function () {
        S.schemaUpdatePromise = was;
        free();
        await wvT.sleep(500);   // fixed-wait: an Add that failed its case ends, its lookup answered by the stand-in above
        if (own) Object.defineProperty(Search, "translate", own); else delete Search.translate;
        for (const j of jobs) { try { wv._wvAmDone(j); } catch (e) { Zotero.debug("[wv-test] " + e); } }
    });

    // First: the wait is 20 s only until it has once been in vain.
    it("several papers, Cancel pressed during the wait, and the update then ends: none is looked up, Crossref's or not", async function () {
        const going = wv._wvAmAddMany(win, [{ pmid: "99999973" }, { isbn: "9780306406157" }, { doi: "10.5555/wv-test-late2" }].map((ids) => ({ ids, hint: "WV-TEST late" })));
        const cancel = () => win.document.querySelector('#wv-am-panel .wv-am-acts [data-wv-am="cancel"]');
        assert.isOk(await wvT.waitFor(cancel, 10000, 20), "Cancel");
        cancel().doCommand();
        S.schemaUpdatePromise = was;
        free();
        const job = await Promise.race([going, wvT.sleep(45000).then(() => null)]);   // fixed-wait: a bound, the Add ends it first
        assert.isOk(job, "the batch ends");
        jobs.push(job);
        hold();
        assert.deepEqual(job.parts.map((p) => p.state), ["cancelled", "cancelled", "cancelled"], job.parts.map((p) => p.error).join(" | "));
        assert.strictEqual(asked, 0, "nothing was looked up");
    });

    it("a PMID: given its time, then said, with Try Again; the next paper is told at once", async function () {
        const one = await add({ pmid: "99999971" });
        assert.deepEqual([one.job.state, one.job.error, one.job.retry], ["failed", EARLY, true]);
        assert.isAtLeast(one.ms, 15000, "it was given its time first");
        for (const ids of [{ isbn: "9780198526636" }, { doi: "10.5555/wv-test-late", arxiv: "" }]) {
            const next = await add(ids);
            assert.deepEqual([next.job.state, next.job.error, next.job.retry], ["failed", EARLY, true], JSON.stringify(ids));
            assert.isBelow(next.ms, 10000, "told at once: " + JSON.stringify(ids));
        }
        assert.strictEqual(asked, 0, "nothing was looked up");
    });

    it("the update has ended: the paper is looked up", async function () {
        S.schemaUpdatePromise = was;
        free();
        const { job } = await add({ pmid: "99999972" });
        assert.strictEqual(asked, 1);
        assert.notStrictEqual(job.error, EARLY);
    });
});
