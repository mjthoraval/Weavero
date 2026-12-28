/* global describe, it, before, after, assert, Zotero, Services, IOUtils, PathUtils, wvT */

// The co-authors of a researcher's page (coauthors150, 2026-12-26). Their count holds only the papers that are surely
// theirs: a chip "Kumar, A. Ashok 34" held the papers of an Ashok, an Amit and an Aditi, joined by their initials. And a
// list of 3,700 papers with 5,000 co-authors is read in short turns, the list on screen meanwhile, given up when another
// researcher is chosen: it held the window for 0.7 s. Invented names and profiles throughout.
//
// With WV_TEST_OUT: the turns' lengths in <WV_TEST_OUT>/coauthors-z<major>.json, a picture of the tooltip beside it.

describe("Weavero — Researchers: a co-author's count is sure, and a long list never holds the window", function () {
    this.timeout(180000);
    let wv, win, few, big, other, size;
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/[\u202f\u00a0]/g, " ");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const LIB = ".wv-pp-upane [data-wv-pp-libitems]";
    const onPage = () => { const m = q(".wv-pp-main[data-wv-pp-record]"); return m ? m.getAttribute("data-wv-pp-record") : ""; };
    const chip = (name) => q(LIB + " .wv-pp-cochip[data-wv-pp-coauthor='" + name + "']");
    const count = (name) => { const c = chip(name); return c ? Number(plain(c.querySelector(".wv-pp-cocount").textContent)) : null; };
    const listed = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.length : 0; };
    const until = async (f, what, ms = 30000) => { const ok = await wvT.waitFor(() => (f() ? true : null), ms, 30); assert.isOk(ok, what); };
    const clear = () => { const v = wv._wvPeopleViewOf(win); if (v && v.wk) { v.wk.inc = {}; v.wk.exc = {}; v.wk.q = ""; } };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : ""; } catch (e) { return ""; } };
    const major = () => String(Services.appinfo.version).split(".")[0];
    const work = (i, tag, people, year = 2020) => ({ id: "W" + tag + (10000 + i), doi: "10.5555/wv-co-" + tag + "-" + i, title: "WV-TEST co " + tag + " " + i, year, venue: "Journal of Invented Flows " + (i % 40),
        authors: people.slice(0, 3).map((p) => p[0]), nAuthors: people.length, more: people.length > 3 ? people.slice(3).map((p) => p[0]) : undefined, aids: people.map((p) => p[1]).join(" "),
        type: "journalArticle", volume: "", issue: "", pages: "", cited: 0 });
    const cache = (id, works) => wv._wvPeopleCacheWrite(id, { v: 1, date: "2026-12-26T12:00:00.000Z", raw: {}, worksCount: works.length, works });
    const person = async (last, first, id) => { const r = await wv._wvPeopleCreate(last, first, { ref: { openalex: "A" + id } }); r.check = false; await wv._wvPeopleSave([r]); return r; };

    // The big list: 3,700 papers; 5,200 co-authors, 1,300 of them of one last name, two forms and two profiles for some.
    // Each signs again 1,300 papers further, and once at least with the whole name: initials alone may be another's.
    const NP = 3700, NC = 5200;
    const A = ["ba", "ce", "di", "fo", "gu", "ha", "je", "ki", "lo", "mu", "na", "pe", "qui", "ro", "su", "ta", "ve", "wi", "xo", "zu"];
    const word = (n) => { let s = "", k = n + 400; while (k > 0) { s += A[k % 20]; k = Math.floor(k / 20); } return s[0].toUpperCase() + s.slice(1); };
    const coauthor = (k, form) => { const first = word(k * 7 + 1), last = k % 4 ? word((k % 900) + 9000) : "Korvel"; return [(form ? first[0] + "." : first) + " " + last, String(700000 + k + (k % 50 === 3 && form ? 50000 : 0))]; };
    const bigWorks = () => Array.from({ length: NP }, (_, i) => work(i, "88", [["Orla Bigsworth", "600001"], ...Array.from({ length: 6 }, (_x, j) => coauthor(j < 2 ? (i * 13 + j * 7) % 300 : (i * 4 + j - 2) % NC, (Math.floor(i / 1300) + i + j) % 5 === 0))], 1980 + (i % 45)));

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleRootOf", "_wvPeopleCacheWrite", "_wvPeopleWtProbe", "_wvPeopleViewOf", "_wvPeopleScopeSet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1720, 1250);
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        few = await person("Winterfold", "Ada", "500001");
        big = await person("Bigsworth", "Orla", "600001");
        other = await person("Harrowgate", "Lux", "500009");
        const me = ["Ada Winterfold", "500001"];
        const of = (n, from, ...p) => Array.from({ length: n }, (_, i) => work(from + i, "87", [me, ...p]));
        await cache(few.id, [...of(6, 0, ["T. Orvin Belsk", "500002"]), ...of(4, 10, ["Tamsin Belsk", "500003"]), ...of(3, 20, ["T. Orvin Belsk", "500004"]), ...of(2, 30, ["Iris Bellamy", "500005"])]);
        await cache(big.id, bigWorks());
        await cache(other.id, [work(1, "86", [["Lux Harrowgate", "500009"], ["Iris Bellamy", "500005"]])]);
    });

    after(async function () {
        try { delete wv._wvPeopleScopeSet; } catch (e) {}
        try { clear(); wv._wvPeopleTabClose(win); } catch (e) {}
        for (const r of [few, big, other]) { try { if (r) await wv._wvPeopleRemove(r.id); } catch (e) {} }
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
    });

    it("the papers under another profile of the name are not counted but said; another given name is another chip; a click shows as many papers as the chip says", async function () {
        wv._wvPeopleTabOpen(win, { personID: few.id });
        await until(() => onPage() === few.id && chip("Belsk, T. Orvin") && listed() === 15, "the page");
        assert.deepEqual([count("Belsk, T. Orvin"), count("Belsk, Tamsin"), count("Bellamy, Iris")], [6, 4, 2]);
        const says = plain(chip("Belsk, T. Orvin").getAttribute("aria-description"));
        assert.include(says, "6 publications together");
        assert.include(says, "3 more publications under the same name: this may be another person, or another OpenAlex profile of the same one");
        assert.notInclude(plain(chip("Belsk, Tamsin").getAttribute("aria-description")), "more publication");
        for (const [name, n] of [["Belsk, T. Orvin", 6], ["Belsk, Tamsin", 4]]) {
            chip(name).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, view: win }));
            await until(() => listed() === n, name + ": the list on " + n + " (" + listed() + ")");
            chip(name).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, view: win }));
            await until(() => listed() === 15, "every paper again");
        }
    });

    it("5,200 co-authors: the list on screen before they are told apart, then the overview; every turn short; given up for another researcher", async function () {
        // The index of the libraries, read again after the items of the specs before: when its reading ends it draws the page
        // again, which asks anew, and this test's own request below is then rightly given up. At rest before that page opens
        // (nothing here changes an item), on a page: with none on screen the index is not read.
        wv._wvPeopleTabOpen(win, { personID: few.id });
        await until(() => onPage() === few.id, "a page on screen");
        assert.isOk(await wvT.peopleRest(wv), "the index of the libraries at rest");
        const real = wv._wvPeopleScopeSet, seen = { rows: null, list: 0, told: 0 };
        wv._wvPeopleScopeSet = function (...a) {
            if (a[1].id !== big.id) return real.apply(this, a);
            seen.rows = a[2];
            return real.apply(this, a).then((ok) => { seen.told = Date.now(); seen.ok = ok; return ok; });
        };
        try {
            wv._wvPeopleTabOpen(win, { personID: big.id });
            await until(() => { if (!seen.list && onPage() === big.id && listed() === NP) seen.list = Date.now(); return seen.list; }, "the list", 60000);
            await until(() => seen.ok && q(LIB + " .wv-pp-cochip"), "the co-authors", 60000);
        }
        finally { delete wv._wvPeopleScopeSet; }
        const total = Number(plain(q(LIB + " [data-wv-pp-wk='coauthors'] .wv-pp-wkcount").textContent).replace(/\D/g, ""));
        assert.strictEqual(total, 5212, "the 5,200, and 12 initials that fit several of them");
        // The turns: from the moment the reading goes on (it asks whether its page is still there) to the next pause.
        const turns = [], ask = win.requestIdleCallback;
        let from = Date.now();
        win.requestIdleCallback = function (f, o) { turns.push(Date.now() - from); return ask.call(win, f, o); };
        let ok, all;
        const t0 = Date.now();
        try { ok = await wv._wvPeopleScopeSet(win, big, seen.rows, null, () => { from = Date.now(); return true; }); all = Date.now() - t0; }
        finally { win.requestIdleCallback = ask; }
        const sorted = turns.slice().sort((a, b) => a - b), at = (x) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * x))];
        const said = { zotero: Zotero.version, papers: NP, coauthors: total, turns: turns.length, median: at(0.5), p90: at(0.9), longest: sorted[sorted.length - 1], working: turns.reduce((a, b) => a + b, 0), all, coauthorsAfterList: seen.told - seen.list };
        if (outDir()) { await IOUtils.makeDirectory(outDir(), { ignoreExisting: true, createAncestors: true }); await IOUtils.writeUTF8(PathUtils.join(outDir(), "coauthors-z" + major() + ".json"), JSON.stringify(said)); }
        assert.strictEqual(ok, true);
        assert.isAbove(turns.length, 3, "in turns: " + JSON.stringify(said));
        // The machine may take the processor away within one turn: nine in ten are judged.
        assert.isAtMost(said.p90, 16, JSON.stringify(said));
        // Another researcher: the reading stops, and the page is theirs.
        const late = wv._wvPeopleScopeSet(win, big, seen.rows, null);
        wv._wvPeopleTabOpen(win, { personID: other.id });
        await until(() => onPage() === other.id && count("Bellamy, Iris") === 1, "the other's page");
        assert.strictEqual(await late, false, "given up");
        assert.strictEqual(await wv._wvPeopleScopeSet(win, big, seen.rows, null, () => false), false, "its page gone: given up at the first pause");
        assert.strictEqual(count("Bellamy, Iris"), 1);
    });
});
