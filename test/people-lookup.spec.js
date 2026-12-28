/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Look Up Online Again, in the researcher page's header (ppcols140).
// MJT 2026-12-20 15:42: "Pressing the refresh button does not do anything". The lookup ran, but
//   - the page was not drawn again before the first await, so the button showed no busy state;
//   - the status line sat at the page's far left in small grey, far from the button at the right;
//   - a Wikidata 429 (the endpoint and then its mirror refusing) was lost.
// The guard: busy before the first await, the button fading in and out (rhead142: it turned as Zotero's sync button does,
// MJT 2026-12-25: "The 'sync' icon for the lookup online button is confusing"), the status line
// right under the header's buttons and kept, a failed source named in plain words.
// And part 12 (MJT 15:42, "Put the online search targets on a third line"): the button's tooltip is
// three lines -- the action, when it was looked up, the sources.
// Written before the code: the busy, spin, place and 429 asserts failed on 1.4.0-dev.28.

describe("Weavero — Researchers: Look Up Online Again says at once that it runs, and what came back", function () {
    this.timeout(90000);
    let wv, win, rec, gate = null, release = null, wdMode = "both";
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁨⁩]/g, "");
    const http = (status) => Object.assign(new Error("HTTP " + status), { status });
    const look = () => q(".wv-pp-head [data-wv-pp-act='lookup']");
    const status = () => q(".wv-pp-status:not([data-wv-pp-readonly])");

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleRefreshFromTab", "_wvPeopleRefresh", "_wvPeopleLoad"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Lookup", "Lena");
        rec.lines.push({ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" });
        await wv._wvPeopleSave([rec]);
        // Nothing leaves the machine: every source answers that it has nothing, each in its own form (another one is a failure:
        // lib/people-answers.ts; an OpenAlex profile without works), Wikidata and its mirror as told.
        const NOTHING = /** @type {[RegExp, any][]} */ ([
            [/api\.openalex\.org\/authors\//, { id: "https://openalex.org/A5000000001", display_name: "Lena Lookup", orcid: null, works_count: 0 }],
            [/api\.openalex\.org\//, { meta: { count: 0 }, results: [] }],
            [/pub\.orcid\.org\//, { person: {}, "activities-summary": {} }],
            [/archives-ouvertes\.fr\//, { response: { numFound: 0, docs: [] } }],
            [/ebi\.ac\.uk\/europepmc\//, { hitCount: 0, resultList: { result: [] } }],
            [/idref\.fr\//, { sudoc: null }],
            [/theses\.fr\//, { personnes: [] }],
            [/data\.gouv\.fr\//, { data: [], meta: { total: 0 } }],
            [/inspirehep\.net\//, { hits: { total: 0, hits: [] } }],
        ]);
        wv._wvPeopleGet = async (url) => {
            const u = String(url);
            if (gate) await gate;
            if (/query\.wikidata\.org/.test(u)) throw http(429);
            if (/qlever/.test(u)) { if (wdMode === "both") throw http(429); return { head: { vars: [] }, results: { bindings: [] } }; }
            // zbMATH Open says it with a 404.
            if (/api\.zbmath\.org\//.test(u)) throw http(404);
            const none = NOTHING.find(([host]) => host.test(u));
            if (!none) throw new Error("no answer made for " + u);
            return JSON.parse(JSON.stringify(none[1]));
        };
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (look() ? true : null), 8000, 40), "the page and its button");
    });

    after(async function () {
        try { delete wv._wvPeopleGet; } catch (e) {}
        wv._wvHostHold = {};
        try { if (wv._wvPpStatus) wv._wvPpStatus.delete(rec.id); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("its tooltip: the action, when it was looked up, the sources -- three lines (part 12)", async function () {
        const b = look();
        assert.isOk(await wvT.waitFor(() => (b.hasAttribute("data-wv-pp-looked") ? true : null), 4000, 30), "the date read");
        const lines = String(b.getAttribute("title")).split("\n");
        assert.lengthOf(lines, 3, b.getAttribute("title"));
        assert.strictEqual(lines[0], "Look Up Online Again");
        assert.match(lines[1], /^(Looked up on \d{4}-\d\d-\d\d|Not looked up online yet)$/);
        assert.strictEqual(lines[2], "OpenAlex, ORCID, HAL, zbMATH Open, theses.fr, IdRef, Wikidata, Europe PMC, INSPIRE-HEP, ANR, Google Scholar, Semantic Scholar", "the two asked last at the end (rhead142)");
    });

    it("busy before the first await: the button fading in and out, not turning as Zotero's sync button, the status line before the header's buttons, on their line", async function () {
        const back = await wvT.motion(win);   // a system that asks for less motion has no fading (GitHub's Windows)
        gate = new Promise((r) => { release = r; });
        const run = wv._wvPeopleRefreshFromTab(win, rec.id);
        try {
            assert.isOk(wv._wvPeopleBusy && wv._wvPeopleBusy.has(rec.id), "busy is set before the lookup's first await");
            assert.isOk(await wvT.waitFor(() => (look() && look().hasAttribute("data-wv-pp-busy") ? true : null), 3000, 20), "the button, busy");
            const img = look().querySelector("img");
            const cs = win.getComputedStyle(img);
            assert.strictEqual(cs.animationName, "wv-pp-asking", "the drawing fades and comes back");
            assert.strictEqual(cs.animationIterationCount, "infinite");
            assert.strictEqual(cs.transform, "none", "a turn is Zotero's sync button's (rhead142)");
            assert.isBelow(Number(cs.opacity), 0.9, "greyed");
            assert.strictEqual(look().getAttribute("aria-busy"), "true");
            const sl = status();
            assert.isOk(sl && !sl.hidden, "the status line shows");
            assert.strictEqual(txt(sl), "Looking them up…");
            // Where the eye is: right before the header's buttons, on their line (rowalign140: it moved the page down).
            const a = q(".wv-pp-head .wv-pp-actions").getBoundingClientRect(), s = sl.getBoundingClientRect();
            assert.isAtMost(s.right, a.left + 0.5, "before the buttons");
            assert.isBelow(a.left - s.right, 24, "right before them: " + (a.left - s.right));
            assert.isBelow(Math.abs((s.top + s.bottom) / 2 - (a.top + a.bottom) / 2), 8, "on their line");
            // No affiliation here: the left column's toggle is in this row, and the message does not push it.
            const tg = q(".wv-pp-head > .wv-pp-tb-toggle");
            assert.isOk(tg, "the toggle after the name");
            const at = tg.getBoundingClientRect().left;
            sl.hidden = true;
            try { assert.approximately(tg.getBoundingClientRect().left, at, 0.5, "the toggle where it is without the message"); }
            finally { sl.hidden = false; }
        }
        finally { release(); gate = null; await run; await back(); }
    });

    it("a source that failed is named in plain words, and the line stays", async function () {
        wdMode = "both";
        await wv._wvPeopleRefreshFromTab(win, rec.id);
        assert.isOk(await wvT.waitFor(() => (look() && !look().hasAttribute("data-wv-pp-busy") ? true : null), 3000, 20), "the button, back");
        const sl = status();
        assert.strictEqual(sl.getAttribute("data-kind"), "error");
        // With the time since wdpolite140 (test/people-polite.spec.js): a refusal without one is a minute.
        assert.match(txt(sl), /Wikidata: too many requests\. Try again after \d{1,2}:\d\d/, txt(sl));
        // Kept until the next action: a redraw keeps it.
        wv._wvPeopleRenderAll();
        await new Promise((r) => win.setTimeout(r, 50));
        assert.include(txt(status()), "Wikidata: too many requests", "kept after a redraw");
        const a = q(".wv-pp-head .wv-pp-actions").getBoundingClientRect(), s = status().getBoundingClientRect();
        assert.isBelow(s.top - a.bottom, 24, "by the buttons");
    });

    it("the endpoint refusing and its mirror answering: said, not an error", async function () {
        wdMode = "mirror";
        // The refusals of the case before are over.
        wv._wvHostHold = {};
        await wv._wvPeopleRefreshFromTab(win, rec.id);
        const sl = status();
        assert.strictEqual(sl.getAttribute("data-kind"), "info");
        assert.include(txt(sl), "Wikidata: too many requests; its mirror answered.", txt(sl));
    });

    // OpenAlex answers 404 for an ORCID iD none of its profiles has (read on 2026-12-27): it was said to be out of reach.
    it("an ORCID iD OpenAlex has nobody for: nothing found, not a source that could not be reached", async function () {
        const was = wv._wvPeopleGet, r = await wv._wvPeopleCreate("Lookup", "Nils");
        let asked = 0;
        try {
            r.lines.push({ fact: "orcid", value: "0000-0000-0007-1010", source: "me", status: "chosen" });
            await wv._wvPeopleSave([r]);
            wdMode = "mirror";
            wv._wvHostHold = {};
            wv._wvPeopleGet = async (url) => { if (/api\.openalex\.org\/authors\/orcid:/.test(String(url))) { asked++; throw http(404); } return was(url); };
            await wv._wvPeopleRefreshFromTab(win, r.id);
            const st = wv._wvPpStatus.get(r.id);
            assert.strictEqual(asked, 1, "fixture: OpenAlex asked by the iD");
            assert.notInclude(st.text, "OpenAlex");
            // What the others gave is counted: ORCID's own word for the iD is a new value the first time.
            assert.match(st.text, /^(Nothing new found|1 new value found)/, st.text);
            assert.isFalse(wv._wvPeopleGetRec(r.id).lines.some((l) => l.fact === "openalex" || l.source === "openalex"), "nothing from OpenAlex");
            assert.strictEqual(st.kind, "info", st.text);
        }
        finally { wv._wvPeopleGet = was; wv._wvPpStatus.delete(r.id); await wv._wvPeopleRemove(r.id); }
    });

    // 2b4a22364: a service that is down (503) was said to have had too many requests.
    it("a source that is down keeps its code in the words; only a 429 is too many requests", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleRefresh"), was = wv._wvPeopleRefresh;
        try {
            for (const [code, yes, no] of [["HTTP 503", "Wikidata could not be reached: HTTP 503.", "too many requests"], ["HTTP 429", "Wikidata: too many requests, try again later.", "could not be reached"]]) {
                wv._wvPeopleRefresh = async () => ({ added: 0, errors: [{ source: "Wikidata", error: code }], candidates: null, notes: [], date: "2026-12-24" });
                await wv._wvPeopleRefreshFromTab(win, rec.id);
                assert.include(txt(status()), yes);
                assert.notInclude(txt(status()), no);
            }
        }
        finally { if (own) wv._wvPeopleRefresh = was; else delete wv._wvPeopleRefresh; }
    });
});
