/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils, wvT, Components */
// The lineage tree of the Researchers tab (branch peoplenet, plan approved by MJT
// 2026-11-25; design work/people-genealogy-ui-survey-2026-11-25.md A1):
//   - the layout, a pure function (lib/people-tree.ts): the person in the centre,
//     mentors ABOVE as generations -- a postdoc host is a generation like a PhD
//     advisor (MJT's choice) --, trainees BELOW, 3 up and 2 down; co-advisors side
//     by side over their student; "+N" for what is not shown (the depth, a cap per
//     card, the source's counted outer ring); Back / Forward / Home;
//   - the Academic Family Tree source (lib/people-aft.ts), read from a SYNTHETIC
//     extract: invented names and ids, no row of the real export;
//   - the tab: the extract read lazily from <data dir>/weavero/aft-subset.json at
//     the first need, each card's sources in its tooltip, one line of
//     them under the tree, Follow on a card not in Researchers, a click re-centres, Back /
//     Forward / Home, zoom, "+N" opens one more generation, CSV / SVG / PNG export.
describe("Weavero — People: the lineage tree and the Academic Family Tree source", function () {
    this.timeout(120000);
    let wv, lib, win, doc;

    // ---- a synthetic extract (format of lib/people-aft.ts) -------------------------------
    // 901 Wilhelmina Ostrander: PhD with 902 Tobias Brackenbury (1990) and 903 Crispin
    // Halloway (1990, both PhD: co-advisors), postdoc with 904 Odile Fennimore (1995).
    // 902's advisor 905 Petronella Ashgrove (1960), hers 908 Barnaby Wexley (1930), his
    // 909 Lucan Ormsby (1900): four generations up. 905 has 2 more mentors the extract
    // only counts. Trainees of 901: 906 Saoirse Lindqvist (PhD 2005), 907 Ignatius
    // Pemberton (PhD 2008), 910 Imelda Vasquez-Thorne (postdoc 2010); 906's student 911
    // Rufus Tamsworth (2015), his 912 Ottilie Yardley (2020): three generations down.
    const P = (last, first, inst, m, t, orcid) => [last, first, "Ph.D.", inst, "fluids", orcid || "", m, t];
    const FIXTURE = {
        v: 1,
        source: { name: "Academic Family Tree", licence: "CC BY 4.0", version: "test", doi: "10.5281/zenodo.0", site: "https://academictree.org/",
            page: "https://academictree.org/{tree}/peopleinfo.php?pid={pid}", pageVerified: false },
        inst: ["Imaginary Institute of Flows", "University of Nowhere", "Fictional Polytechnic"],
        people: {
            901: P("Ostrander", "Wilhelmina", 0, 3, 3, "0000-0002-1825-0097"),
            902: P("Brackenbury", "Tobias", 1, 1, 1),
            903: P("Halloway", "Crispin", 1, 0, 1),
            904: P("Fennimore", "Odile", 2, 0, 1),
            905: P("Ashgrove", "Petronella", 1, 3, 1),
            906: P("Lindqvist", "Saoirse", 0, 1, 1),
            907: P("Pemberton", "Ignatius", 0, 1, 0),
            908: P("Wexley", "Barnaby", 2, 1, 1),
            909: P("Ormsby", "Lucan", 2, 0, 1),
            910: P("Vasquez-Thorne", "Imelda", 0, 1, 0),
            911: P("Tamsworth", "Rufus", 0, 1, 1),
            912: P("Yardley", "Ottilie", -1, 1, 0),
            // Apart from them: 920 Basil Quillfeather trained 921 to 924, each in another way; 921 also trained 922; 925 had all four.
            920: P("Quillfeather", "Basil", 1, 0, 4),
            921: P("Merriweather", "Isolde", 1, 1, 2),
            922: P("Thistlewood", "Ambrose", 2, 2, 1),
            923: P("Corwin", "Lavinia", 0, 1, 1),
            924: P("Dunmore", "Percival", 0, 1, 1),
            925: P("Harkness", "Leopold", 0, 4, 0),
        },
        edges: [
            [901, 902, 1, 1990, 1, "On imaginary flows"],
            [901, 903, 1, 1990, 1, "On imaginary flows"],
            [901, 904, 2, 1995, 2, ""],
            [902, 905, 1, 1960, 1, ""],
            [905, 908, 1, 1930, 2, ""],
            [908, 909, 1, 1900, 2, ""],
            [906, 901, 1, 2005, 0, "Drops that never were"],
            [907, 901, 1, 2008, 0, ""],
            [910, 901, 2, 2010, 0, ""],
            [911, 906, 1, 2015, 0, ""],
            [912, 911, 1, 2020, 0, ""],
            [921, 920, 1, 1949, 1, ""],
            [922, 920, 2, 1954, 1, ""],
            [923, 920, 3, 1961, 1, ""],
            [924, 920, 0, 1929, 1, ""],
            [922, 921, 1, 1950, 1, ""],
            [925, 921, 1, 1980, 1, ""],
            [925, 922, 2, 1982, 1, ""],
            [925, 923, 3, 1984, 1, ""],
            [925, 924, 0, 1975, 1, ""],
        ],
        grants: { 901: [["R01XX000001", 2001, 2006, 6, "1234567"]] },
        units: { "ostrander|wilhelmina": [901, "B", 5, 6], "brackenbury|tobias": [902, "A", 1, 4] },
    };
    const AFT_PATH = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "aft-subset.json");

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const f of ["wvLtLayout", "wvLtHistNew", "wvLtHistGo", "wvLtHistMove", "wvLtCsv", "wvLtRelType", "wvAftSource", "wvAftUnitKey", "wvAftFirstAgrees"]) {
            if (!lib || typeof lib[f] !== "function") wvT.absent("lib." + f);
        }
        for (const m of ["_wvAftLoad", "_wvAftReset", "_wvAftNow", "_wvLtState", "_wvLtGo", "_wvLtMove", "_wvLtHome", "_wvLtZoom", "_wvLtOpenMore", "_wvLtExportTo", "_wvPeopleTabOpen"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
    });

    // ---- the layout (pure) ---------------------------------------------------------------
    const W = 200, H = 80, GX = 16, GY = 56;
    const graphOf = (edges, more) => ({
        mentorsOf: (k) => edges.filter(e => e.trainee === k),
        traineesOf: (k) => edges.filter(e => e.mentor === k),
        moreMentors: (k) => (more && more.up && more.up[k]) || 0,
        moreTrainees: (k) => (more && more.down && more.down[k]) || 0,
    });
    const E = (mentor, trainee, type, years, co) => ({ mentor, trainee, type, years: years || "", co: !!co, src: "people" });
    const EDGES = [
        E("A", "F", "phd", "1990"), E("C", "F", "phd", "1990", true), E("PD", "F", "postdoc", "1995"),
        E("G", "A", "phd", "1960"), E("GG", "G", "phd", "1930"), E("GGG", "GG", "phd", "1900"),
        E("F", "S1", "phd", "2005"), E("F", "S2", "phd", "2008"), E("F", "S3", "postdoc", "2010"),
        E("S1", "SS", "phd", "2015"), E("SS", "SSS", "phd", "2020"),
    ];
    const at = (lay, k) => lay.nodes.find(n => n.key === k) || null;
    const opts = (o) => Object.assign({ up: 3, down: 2, w: W, h: H, gx: GX, gy: GY }, o || {});

    it("layout: mentors above as generations -- a postdoc host is one, like a PhD advisor --, trainees below, 3 up and 2 down", function () {
        const lay = lib.wvLtLayout(graphOf(EDGES), "F", opts());
        const gens = Object.fromEntries(lay.nodes.map(n => [n.key, n.gen]));
        assert.deepEqual(gens, { F: 0, A: -1, C: -1, PD: -1, G: -2, GG: -3, S1: 1, S2: 1, S3: 1, SS: 2 }, JSON.stringify(gens));
        assert.isNull(at(lay, "GGG"), "a fourth generation up is not shown");
        assert.isNull(at(lay, "SSS"), "nor a third one down");
        assert.strictEqual(at(lay, "PD").gen, -1, "the postdoc host: a generation up");
        assert.isBelow(at(lay, "A").y, at(lay, "F").y, "mentors above");
        assert.isAbove(at(lay, "S1").y, at(lay, "F").y, "trainees below");
        const pd = lay.edges.find(e => e.mentor === "PD");
        assert.deepEqual([pd.type, pd.years], ["postdoc", "1995"], "the edge is typed and dated");
        assert.strictEqual(lay.edges.length, 9, "one edge per pair on screen: " + lay.edges.map(e => e.mentor + ">" + e.trainee).join(" "));
    });

    it("layout: \"+N\" counts what is not shown -- past the depth, past a card's cap, and the source's counted ring", function () {
        let lay = lib.wvLtLayout(graphOf(EDGES, { up: { G: 2 } }), "F", opts());
        assert.strictEqual(at(lay, "GG").hidUp, 1, "GGG, past 3 up");
        assert.strictEqual(at(lay, "SS").hidDown, 1, "SSS, past 2 down");
        assert.strictEqual(at(lay, "G").hidUp, 2, "G's 2 mentors the source counts without listing (its GG is shown)");
        assert.strictEqual(at(lay, "F").hidUp, 0);
        lay = lib.wvLtLayout(graphOf(EDGES), "F", opts({ capDown: 2 }));
        assert.deepEqual(["S1", "S2", "S3"].map(k => !!at(lay, k)), [true, true, false], "two trainees a card, by year");
        assert.strictEqual(at(lay, "F").hidDown, 1, "the third one in F's +N");
        lay = lib.wvLtLayout(graphOf(EDGES), "F", opts({ capDown: 2, open: ["F", "GG"] }));
        assert.ok(at(lay, "S3"), "an opened card shows all its trainees");
        assert.strictEqual(at(lay, "GGG") && at(lay, "GGG").gen, -4, "and one generation past the depth");
        assert.strictEqual(at(lay, "GG").hidUp, 0);
    });

    it("layout: co-advisors side by side, centred over their student; a person reached twice is drawn once", function () {
        const edges = EDGES.concat([E("A", "S2", "phd", "2008")]);
        const lay = lib.wvLtLayout(graphOf(edges), "F", opts());
        const a = at(lay, "A"), c = at(lay, "C"), f = at(lay, "F"), pd = at(lay, "PD");
        assert.strictEqual(a.y, c.y, "same row");
        const row = [a, c, pd].sort((x, y) => x.x - y.x);
        assert.deepEqual(row.map(n => n.key), ["A", "C", "PD"], "PhD advisors first, the co-advisor beside, then the postdoc host");
        assert.strictEqual(c.x - a.x, W + GX, "adjacent");
        assert.closeTo((row[0].x + row[2].x) / 2, f.x, 0.01, "centred over F");
        assert.strictEqual(lay.nodes.filter(n => n.key === "A").length, 1, "A once");
        assert.ok(lay.edges.some(e => e.mentor === "A" && e.trainee === "S2"), "and its second edge drawn to that card");
        const xs = lay.nodes.filter(n => n.gen === 1).map(n => n.x).sort((p, q) => p - q);
        for (let i = 1; i < xs.length; i++) assert.isAtLeast(xs[i] - xs[i - 1], W + GX, "no two cards overlap in a row");
    });

    it("history: a new focus drops what was ahead; Back and Forward move along; the same focus twice is one step", function () {
        let h = lib.wvLtHistNew("F");
        h = lib.wvLtHistGo(h, "A");
        h = lib.wvLtHistGo(h, "A");
        h = lib.wvLtHistGo(h, "G");
        assert.deepEqual([h.list, h.at], [["F", "A", "G"], 2]);
        h = lib.wvLtHistMove(h, -1);
        h = lib.wvLtHistMove(h, -1);
        h = lib.wvLtHistMove(h, -1);
        assert.strictEqual(h.list[h.at], "F", "Back stops at the start");
        h = lib.wvLtHistMove(h, 1);
        h = lib.wvLtHistGo(h, "S1");
        assert.deepEqual([h.list, h.at], [["F", "A", "S1"], 2], "G dropped");
    });

    // The Nodus study's idea 8 (MJT 2026-11-26): each advisor's line in its own colour
    // with co-advisors, and the academic siblings.
    it("branches: with two or more mentors, each card above takes the branch of the mentor it was reached through; one mentor, none", function () {
        const lay = lib.wvLtLayout(graphOf(EDGES), "F", opts());
        const br = lib.wvLtBranches(lay, "F");
        const ofKey = (k) => br.get(k);
        assert.strictEqual(new Set([ofKey("A"), ofKey("C"), ofKey("PD")]).size, 3, "three mentors, three branches");
        assert.strictEqual(ofKey("G"), ofKey("A"), "the grand-advisor in A's branch");
        assert.strictEqual(ofKey("GG"), ofKey("A"));
        assert.isUndefined(ofKey("S1"), "nothing below the focus");
        const one = lib.wvLtLayout(graphOf([E("A", "F", "phd", "1990"), E("G", "A", "phd", "1960")]), "F", opts());
        assert.strictEqual(lib.wvLtBranches(one, "F").size, 0, "one mentor: no colours");
    });

    it("siblings: each PhD advisor's other PhD students (co-advisors too), not the postdoc host's; the focus left out", function () {
        const edges = EDGES.concat([E("A", "X1", "phd", "1992"), E("A", "X2", "postdoc", "1993"), E("C", "Y1", "phd", "1988"), E("PD", "Z1", "phd", "1996")]);
        const s = lib.wvLtSiblings(graphOf(edges), "F");
        assert.deepEqual(s.map((g) => [g.mentor, g.siblings, g.more]), [["A", ["X1"], 0], ["C", ["Y1"], 0]]);
        const many = [E("A", "F", "phd", "1990")];
        for (let i = 0; i < 15; i++) many.push(E("A", "K" + i, "phd", String(1991 + i)));
        const m = lib.wvLtSiblings(graphOf(many), "F", 12);
        assert.deepEqual([m[0].siblings.length, m[0].more], [12, 3], "at most 12, the rest counted");
    });

    it("CSV: one row per edge, quoted where needed, the source credited", function () {
        const lay = lib.wvLtLayout(graphOf([E("A", "F", "phd", "1990"), Object.assign(E("B", "F", "postdoc", "1995"), { src: "aft", thesis: "On \"flows\", mostly" })]), "F", opts());
        const csv = lib.wvLtCsv(lay, (k) => ({ name: "N " + k, inst: k === "A" ? "Lab, Inc." : "", aft: k === "B" ? "42" : "" }), (e) => (e.src === "aft" ? { source: "Academic Family Tree (CC BY 4.0)", read: "2026-04" } : { source: "Wikidata (CC0)", read: "2026-12-22" }));
        const lines = csv.trim().split("\r\n");
        assert.strictEqual(lines.length, 3, csv);
        assert.match(lines[0], /^mentor,mentor_institution,/);
        assert.include(csv, "\"Lab, Inc.\"");
        assert.include(csv, "\"On \"\"flows\"\", mostly\"");
        assert.match(lines[0], /,source,source_read$/);
        assert.match(lines[1] + "\n" + lines[2], /,Wikidata \(CC0\),2026-12-22$/m, "each row its own source and day");
        assert.match(lines[1] + "\n" + lines[2], /,Academic Family Tree \(CC BY 4\.0\),2026-04$/m);
        const cells = lib.wvLtCsv(lay, () => ({ name: "=1+1", inst: "@lab", aft: "" }), () => ({ source: "x", read: "" })).split("\r\n")[1].split(",");
        assert.deepEqual(cells.slice(0, 2), ["'=1+1", "'@lab"], "a name is a text, never a formula");
        assert.match(cells[2], /^-?\d+$/, "a generation stays a number");
    });

    // ---- the Academic Family Tree source (pure) -------------------------------------------
    it("source: per person -- mentors, trainees, grants, the tree's institution --, the person of a library author and of an ORCID iD", function () {
        assert.isNull(lib.wvAftSource({ v: 2, people: {}, edges: [] }), "another version: none");
        assert.isNull(lib.wvAftSource(null));
        const s = lib.wvAftSource(JSON.parse(JSON.stringify(FIXTURE)));
        assert.ok(s);
        assert.deepEqual(s.counts(), { people: 18, edges: 20, units: 2, grants: 1 });
        const p = s.person("901");
        assert.deepEqual([p.last, p.first, p.inst, p.mentors, p.trainees, p.orcid], ["Ostrander", "Wilhelmina", "Imaginary Institute of Flows", 3, 3, "0000-0002-1825-0097"]);
        assert.deepEqual(s.mentors("901").map(l => [l.pid, l.type, l.year, l.inst]).sort(),
            [["902", "phd", 1990, "University of Nowhere"], ["903", "phd", 1990, "University of Nowhere"], ["904", "postdoc", 1995, "Fictional Polytechnic"]]);
        assert.strictEqual(s.mentors("901")[0].thesis, "On imaginary flows");
        assert.deepEqual(s.trainees("901").map(l => l.pid + ":" + l.type).sort(), ["906:phd", "907:phd", "910:postdoc"]);
        assert.deepEqual(s.grants("901"), [{ core: "R01XX000001", from: 2001, to: 2006, years: 6, appl: "1234567" }]);
        assert.deepEqual(s.grants("902"), []);
        assert.strictEqual(s.person("912").inst, "", "no institution");
        assert.strictEqual(s.pidOfOrcid("0000-0002-1825-0097"), "901");
        assert.strictEqual(s.pidOfUnit("Ostrander", "Wilhelmina"), "901", "a library author by full name");
        assert.strictEqual(s.pidOfUnit("OSTRANDER", "Wilhelmina M."), "901", "case and middle initials aside");
        assert.strictEqual(s.pidOfUnit("Brackenbury", "Tobias J."), "902");
        assert.isNull(s.pidOfUnit("Brackenbury", "T."), "an author written with an initial alone is never matched");
        assert.isNull(s.pidOfUnit("Brackenbury", "Theodora"), "nor another first name");
        assert.isNull(s.pidOfUnit("Ostrander", "W."));
        assert.strictEqual(s.pageUrl("901"), "https://academictree.org/fluids/peopleinfo.php?pid=901");
        assert.deepEqual([lib.wvLtRelType(0), lib.wvLtRelType(1), lib.wvLtRelType(2), lib.wvLtRelType(3), lib.wvLtRelType(5)], ["ra", "phd", "postdoc", "research", "other"]);
        assert.deepEqual(["Quénoé|Davin", "Le Dizèrn|S.", "Vasquez-Thorne|Imelda", "Øster|Ann"].map(x => (lib.wvAftUnitKey(...x.split("|")) || {}).key),
            ["quenoe|davin", "le dizern|s", "vasquez thorne|imelda", "ster|ann"], "the extract's own folding (its builder's norm)");
    });

    // ---- the tab -------------------------------------------------------------------------
    describe("in the Researchers tab", function () {
        let saved = null, hadFile = false;
        // The whole tree lives in its own window since ppside140 (MJT 2026-12-20 15:28); the page
        // keeps the closest ones as chips, the last lines of its Facts since ltpane140 (people-lineage.ts _wvLtSummary, _wvLtOpenWindow).
        const tw = () => { const w = win._wvLtWin; return w && !w.closed && w._wvLtReady ? w : null; };
        const q = (s) => { const w = tw(); return w ? w.document.querySelector("[data-wv-pp-sec='tree'] " + s) : null; };
        const qa = (s) => { const w = tw(); return w ? Array.from(w.document.querySelectorAll("[data-wv-pp-sec='tree'] " + s)) : []; };
        const pq = (s) => doc.querySelector("[data-wv-pp-sec='family'] " + s);
        const pqa = (s) => Array.from(doc.querySelectorAll("[data-wv-pp-sec='family'] " + s));
        /** The person in the middle of the page's own tree (the bottom pane's tab, treetab140), when it shows. */
        const pageFocus = () => { const v = doc.querySelector(".wv-pp-treepane .wv-pp-lt-view"); return v && v.getClientRects().length ? v.getAttribute("data-wv-lt-focus") : null; };
        const card = (pid) => q(".wv-pp-lt-card[data-aft-pid='" + pid + "']");
        const focusKey = () => { const v = q(".wv-pp-lt-view"); return v && v.getAttribute("data-wv-lt-focus"); };
        const rec = (id, last, first, lines) => { const r = lib.wvPpNewRecord(id, last, first); r.lines = lines || []; r.followed = true; return r; };
        /** The tree window on Ostrander, opened here when no case before left it open, so each case
         *  that reads it stands alone (master's review 2026-12-20 16:45: "draws the tree" leaned on
         *  the case before it). */
        const openTree = async () => {
            if (!tw()) {
                wv._wvPeopleTabOpen(win, { personID: "p-lt-1" });
                wv._wvLtOpenWindow(win, "p-lt-1");
            }
            assert.ok(await wvT.waitFor(() => tw(), 10000, 50), "the tree window");
            return tw();
        };

        before(async function () {
            // No People tab drawing a tree meanwhile: the first read is this suite's.
            try { wv._wvPeopleTabClose(win); } catch (e) {}
            await wv._wvPeopleLoad();
            saved = wv._wvPeopleDB.people.slice();
            try { hadFile = await IOUtils.exists(AFT_PATH()); } catch (e) {}
            if (hadFile) this.skip();   // a real extract in this profile: never overwritten (the runner's fresh profile has none)
            await IOUtils.makeDirectory(PathUtils.parent(AFT_PATH()), { createAncestors: true, ignoreExisting: true });
            await IOUtils.writeUTF8(AFT_PATH(), JSON.stringify(FIXTURE));
            wv._wvAftReset();
            const db = wv._wvPeopleDB;
            db.people.length = 0;
            // Ostrander by her ORCID iD; Lindqvist with no id at all (found by her exact name).
            db.people.push(rec("p-lt-1", "Ostrander", "Wilhelmina", [{ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" }]),
                rec("p-lt-2", "Lindqvist", "Saoirse"));
        });

        after(async function () {
            try { wv._wvLtDestroy(); } catch (e) {}
            try { wv._wvPeopleTabClose(win); } catch (e) {}
            if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
            if (!hadFile) { try { await IOUtils.remove(AFT_PATH()); } catch (e) {} }
            try { wv._wvAftReset(); } catch (e) {}
        });

        it("reads the extract lazily, at the first need, once", async function () {
            assert.isNull(wv._wvAftNow(), "nothing read before a tree asks");
            const s = await wv._wvAftLoad();
            assert.ok(s, "read");
            assert.strictEqual(await wv._wvAftLoad(), s, "kept in memory");
            wv._wvAftReset();
            assert.isNull(wv._wvAftNow());
        });

        // MJT 2026-12-20 15:28: "The family should probably be shown inside the card as a small static
        // display of the closest parent and childs, with an option to open the tree view in a separate window".
        it("the page: two lines at the end of its Facts -- the closest mentors and trainees as chips with the link's kind and dates; no tree in the page before its tab is shown", async function () {
            wv._wvPeopleTabOpen(win, { personID: "p-lt-1" });
            const chips = (dir) => pqa("[data-wv-lt-sum='" + dir + "'] .wv-pp-lt-chip");
            assert.ok(await wvT.waitFor(() => chips("up").length === 3 && chips("down").length === 3, 10000, 50),
                "three mentors and three trainees, once the extract is read: " + JSON.stringify([chips("up").length, chips("down").length]));
            const pids = (dir) => chips(dir).map((c) => c.getAttribute("data-aft-pid")).sort();
            assert.deepEqual(pids("up"), ["902", "903", "904"], "one generation up only");
            assert.deepEqual(pids("down"), ["906", "907", "910"], "one generation down only");
            const lind = chips("down").find((c) => c.getAttribute("data-aft-pid") === "906");
            assert.strictEqual(lind.getAttribute("data-wv-pp-person"), "p-lt-2", "Lindqvist: her record");
            assert.ok(lind.querySelector(".wv-pp-avatar"), "a researcher of yours with her avatar, as the co-authors");
            const pem = chips("down").find((c) => c.getAttribute("data-aft-pid") === "907");
            assert.isNull(pem.querySelector(".wv-pp-avatar"), "Pemberton, not in Researchers: no avatar");
            for (const c of [...chips("up"), ...chips("down")]) {
                assert.match(c.querySelector(".wv-pp-coname").textContent, /\S/, "a name");
                assert.strictEqual(c.getAttribute("role"), "button", "one action, the co-author chips' (ipcolor140 cut 3)");
                assert.strictEqual(c.getAttribute("tabindex"), "0", "reachable by the keyboard");
            }
            assert.ok(pqa(".wv-pp-lt-chiprole").some((e) => /\d{4}/.test(e.textContent)), "the links dated: " + pqa(".wv-pp-lt-chiprole").map((e) => e.textContent).join(" | "));
            for (const c of chips("up")) assert.match(c.getAttribute("title"), /^From: Academic Family Tree \(export of test\)$/m, "its credit in its tooltip (ltpane140: no line of sources under the Facts)");
            assert.isNull(doc.querySelector(".wv-pp-lt-view"), "no tree drawn in the page");
            assert.isNull(pq(".wv-pp-lt-summore"), "nothing hidden around Ostrander");
        });

        // MJT 2026-12-20 22:34, the page's Links card (Wikidata's PhD advisor and student) beside this section: "I feel
        // that they should be consolidated" -- one section, one chip per person whatever source told of the link.
        it("Wikidata's advisors and students merge into the chips: one chip for a person in both sources, a chip for one in Wikidata only, both sources named; the Links card keeps the rest", async function () {
            const r = wv._wvPeopleGetRec("p-lt-1");
            const before = r.lines.slice();
            const L = (fact, value, extra) => Object.assign({ fact, value, source: "wikidata", status: "confirmed", url: "https://www.wikidata.org/wiki/Q1" }, extra || {});
            try {
                // Fennimore written family name first (the same words in another order): her tree chip still.
                r.lines.push(L("link.advisor", "Tobias Brackenbury"), L("link.advisor", "Rosalind Quillfeather", { years: "1991" }),
                    L("link.coadvisor", "Fennimore Odile"), L("link.student", "Ignatius Pemberton"));
                wv._wvPeopleTabOpen(win, { personID: "p-lt-1" });
                wv._wvPeopleTabRender(win);
                const chips = (dir) => pqa("[data-wv-lt-sum='" + dir + "'] .wv-pp-lt-chip");
                assert.ok(await wvT.waitFor(() => chips("up").length === 4, 10000, 50), "the three mentors of the tree and Wikidata's other one: "
                    + chips("up").map((c) => c.textContent).join(" | "));
                const named = (dir, re) => chips(dir).filter((c) => re.test(c.querySelector(".wv-pp-coname").textContent));
                const brack = named("up", /Brackenbury/);
                assert.lengthOf(brack, 1, "Brackenbury, in both sources: one chip");
                assert.strictEqual(brack[0].getAttribute("data-aft-pid"), "902", "the tree's person");
                assert.deepEqual(brack[0].getAttribute("data-wv-lt-from").split(" ").sort(), ["aft", "wikidata"], "both sources on the chip");
                assert.match(brack[0].getAttribute("title"), /Wikidata/, "Wikidata named in its tooltip");
                assert.match(brack[0].getAttribute("title"), /Academic Family Tree/, "the tree named in its tooltip");
                const quill = named("up", /Quillfeather/);
                assert.lengthOf(quill, 1, "Quillfeather, in Wikidata only: a chip");
                assert.isNull(quill[0].getAttribute("data-aft-pid"), "not a person of the tree");
                assert.strictEqual(quill[0].getAttribute("data-wv-lt-from"), "wikidata");
                assert.match(quill[0].textContent, /1991/, "its role text and date kept");
                const fen = named("up", /Fennimore/);
                assert.lengthOf(fen, 1, "Fennimore, her words in another order in Wikidata: one chip");
                assert.deepEqual(fen[0].getAttribute("data-wv-lt-from").split(" ").sort(), ["aft", "wikidata"], "both sources on hers");
                assert.strictEqual(chips("down").length, 3, "Pemberton, a trainee in both: still three trainees");
                assert.deepEqual(named("down", /Pemberton/)[0].getAttribute("data-wv-lt-from").split(" ").sort(), ["aft", "wikidata"]);
                const fromNone = named("up", /Halloway/)[0];
                assert.strictEqual(fromNone.getAttribute("data-wv-lt-from"), "aft", "a chip of the tree alone");
                // The Links card: no advisor nor student in the view mode (they are the chips); gone when they were all it held.
                assert.isNull(doc.querySelector("[data-wv-pp-sec='links']"), "no Links card: the advisors and the student were all it held");
                r.lines.push(L("link.lab", "Halloway Lab"));
                wv._wvPeopleTabRender(win);
                assert.ok(await wvT.waitFor(() => doc.querySelector("[data-wv-pp-sec='links'] [data-wv-pp-fact='link.lab']"), 5000, 50), "a lab link keeps the card");
                assert.isNull(doc.querySelector("[data-wv-pp-sec='links'] [data-wv-pp-fact='link.advisor']"), "without the advisors");
                assert.isNull(doc.querySelector("[data-wv-pp-sec='links'] [data-wv-pp-fact='link.student']"), "nor the student");
                // The edit mode keeps every link in the card (Keep, Reject, Edit).
                await wv._wvPeoplePageEdit(win, true);
                assert.ok(await wvT.waitFor(() => doc.querySelector("[data-wv-pp-sec='links'] [data-wv-pp-fact='link.advisor']"), 5000, 50), "the edit mode: the advisors in the card");
                assert.ok(doc.querySelector("[data-wv-pp-sec='links'] [data-wv-pp-fact='link.student']"), "and the student");
                await wv._wvPeoplePageEdit(win, false, "cancel");
            }
            finally {
                r.lines.length = 0;
                r.lines.push(...before);
                try { wv._wvPeopleTabRender(win); } catch (e) {}
            }
        });

        it("Move to New Window on the Family Tree's tab: the whole tree in a window of its own, with Zotero's window buttons; one per main window", async function () {
            wv._wvPeoplePtabSet(win, "tree");
            doc.querySelector(".wv-pp-bpane .wv-pp-popbtn[data-wv-pp-popof='tree']").click();
            assert.ok(await wvT.waitFor(() => tw(), 10000, 50), "the window");
            const w = tw();
            assert.strictEqual(w.document.documentElement.getAttribute("windowtype"), "zotero:basicViewer", "Zotero's basic viewer");
            // dialog=no: an ordinary window, minimise and maximise (pane.ts's manager, design §3.7).
            try {
                const ci = /** @type {any} */ (Components).interfaces;
                const aw = w.docShell.treeOwner.QueryInterface(ci.nsIInterfaceRequestor).getInterface(ci.nsIAppWindow);
                assert.strictEqual(aw.chromeFlags & ci.nsIWebBrowserChrome.CHROME_OPENAS_DIALOG, 0, "not a dialog");
            } catch (e) { if (e instanceof Error && e.name === "AssertionError") throw e; }
            assert.ok(await wvT.waitFor(() => focusKey() === "r:p-lt-1", 5000, 50), "on the page's researcher");
            assert.include(w.document.title, "Ostrander", "the window names them: " + w.document.title);
            wv._wvLtOpenWindow(win, "p-lt-1");
            assert.strictEqual(win._wvLtWin, w, "asked for again: the same window");
        });

        it("draws the tree: mentors up, trainees down, typed and dated edges; no source written on a card, its tooltip says it", async function () {
            await openTree();
            assert.ok(await wvT.waitFor(() => card("905") && card("906"), 10000, 50), "the cards, once the extract is read");
            const self = q(".wv-pp-lt-card[data-wv-pp-node='self']");
            assert.strictEqual(self.getAttribute("data-wv-pp-person"), "p-lt-1", "the page's person in the centre");
            const lvl = (pid) => Number(card(pid).getAttribute("data-level"));
            assert.deepEqual(["902", "903", "904", "905", "908", "906", "907", "910", "911"].map(lvl), [-1, -1, -1, -2, -3, 1, 1, 1, 2]);
            assert.isNull(card("909"), "4 up: not shown");
            assert.isNull(card("912"), "3 down: not shown");
            assert.strictEqual(card("906").getAttribute("data-wv-pp-person"), "p-lt-2", "Lindqvist: her record, by her exact name");
            assert.strictEqual(card("906").getAttribute("data-people"), "true");
            assert.strictEqual(card("907").getAttribute("data-people"), "false", "Pemberton: not in Researchers");
            const labels = qa(".wv-pp-lt-elabel").map(t => t.textContent);
            assert.ok(labels.some(t => /1995/.test(t)), "an edge dated 1995: " + labels.join(" | "));
            for (const c of qa(".wv-pp-lt-card")) assert.notInclude(c.textContent, "Academic Family Tree", "no source on the card");
            assert.match(card("905").getAttribute("title"), /^PhD 1930\nFrom: Academic Family Tree \(export of test\)\n/, "it is in its tooltip");
            assert.strictEqual(q(".wv-pp-lt-sources").textContent, "Sources: Academic Family Tree (CC BY 4.0, export of test)", "and under the tree");
            assert.match(card("905").querySelector(".wv-pp-lt-inst").getAttribute("title") || "", /\S/, "the tree's institution says what it is");
            const more = card("908").querySelector(".wv-pp-lt-more[data-dir='up']");
            assert.ok(more, "Wexley's +N above");
            assert.strictEqual(more.textContent, "+1");
            const ash = card("905").querySelector(".wv-pp-lt-more[data-dir='up']");
            assert.strictEqual(ash && ash.textContent, "+2", "Ashgrove: the 2 mentors the extract only counts (Wexley is shown)");
            assert.isNull(card("901").querySelector(".wv-pp-lt-more"), "nothing hidden around Ostrander herself");
            // The badge never covers the card's text (MJT 2026-11-26 on peoplenet.15: the "+2" of
            // "Liepholm, Hans Wolfgang" sat over the name): outside the card's top edge.
            // FAILS on 1.3.0-peoplenet.15.
            for (const b of [more, ash]) {
                const c = b.closest(".wv-pp-lt-card");
                const r = b.getBoundingClientRect(), n = c.querySelector(".wv-pp-lt-name").getBoundingClientRect();
                const over = r.left < n.right && n.left < r.right && r.top < n.bottom && n.top < r.bottom;
                assert.isFalse(over, "the badge over the name: " + JSON.stringify([r.top, r.bottom, n.top, n.bottom]));
                assert.isAtMost(r.bottom, c.getBoundingClientRect().top + 0.5, "above the card, outside it");
            }
        });

        // Where each card's first text starts, px under the card's top, by row: on screen; in an exported picture.
        const starts = (rows) => { const by = new Map(); for (const [g, y] of rows) by.set(g, (by.get(g) || []).concat(y)); return Array.from(by.values()); };
        const screenStarts = (cards) => starts(cards.map((c) => [c.getAttribute("data-level"), (c.querySelector(".wv-pp-lt-name > span").getBoundingClientRect().top - c.getBoundingClientRect().top) / (c.getBoundingClientRect().height / c.offsetHeight)]));
        const svgStarts = (svg, cards) => starts(Array.from(svg.querySelectorAll("g")).filter((g) => g.querySelector("rect")).map((g, i) => [cards[i].getAttribute("data-level"),
            Number(g.querySelectorAll("text")[1].getAttribute("y")) - 11.5 - (Number(g.querySelector("rect").getAttribute("y")) - 0.5)]));
        const oneLine = (rows, what) => { for (const r of rows) for (const y of r) assert.closeTo(y, r[0], 0.6, what + ": " + JSON.stringify(rows)); };

        // The master 2026-12-22 19:24: "leave the PhD year off a card when the line above it already says the same year, and
        // only then ... The person in the middle keeps theirs."
        it("a card leaves its PhD year to the line above it, its tooltip says it; the person in the middle keeps theirs", async function () {
            await openTree();
            wv._wvLtHome(tw());
            assert.ok(await wvT.waitFor(() => card("905") && card("906") && focusKey() === "r:p-lt-1", 10000, 50), "the cards");
            const said = (pid) => [(card(pid).querySelector(".wv-pp-lt-year") || {}).textContent || "", card(pid).getAttribute("title").split("\n")[0]];
            const labels = () => qa(".wv-pp-lt-elabel").map((t) => t.textContent);
            for (const y of ["PhD 1960", "PhD 1930", "PhD 2005", "PhD 2015"]) assert.include(labels(), y, "fixture: the line says it");
            assert.strictEqual(said("901")[0], "PhD 1990", "the middle");
            for (const [pid, y] of [["902", "1960"], ["905", "1930"], ["906", "2005"], ["907", "2008"], ["911", "2015"]]) assert.deepEqual(said(pid), ["", "PhD " + y], pid);
            assert.notInclude(labels(), "PhD 1900", "Wexley's advisor is not drawn");
            assert.strictEqual(said("908")[0], "PhD 1900", "so the card says it");
            card("902").click();
            assert.ok(await wvT.waitFor(() => card("902") && card("902").getAttribute("data-focus") === "true", 5000, 50), "Brackenbury in the middle");
            assert.strictEqual(said("902")[0], "PhD 1960", "the middle now");
            assert.deepEqual(said("901"), ["", "PhD 1990"], "the page's person, one row down");
            wv._wvLtHome(tw());
        });

        // The master 2026-12-22 19:55, on a large real tree: stacked labels crossed by the line, one under a card, "nothing says
        // which label belongs to which student".
        it("a mentor of four, one of them also the mentor of another: each label beside its own line, under no card, on no line; the picture has them there too", async function () {
            await openTree();
            // On macOS Gecko's box of a text goes 2 px past what is drawn at each side (3 px from the line for 5 on GitHub's
            // Macs, 2026-12-24; people-pane.spec.js, chartInside).
            const near = Zotero.isMac ? 2.5 : 1.5;
            for (const focus of ["a:925", "a:920"]) {
                wv._wvLtGo(tw(), focus);
                assert.ok(await wvT.waitFor(() => focusKey() === focus && card("924"), 10000, 50), "the cards");
                // A label's own box, without the halo its stroke draws around it (getBoundingClientRect counts that).
                const k = wv._wvLtState(tw()).scale, box = (e) => {
                    if (!e.getBBox) return e.getBoundingClientRect();
                    const g = e.getBBox(), o = e.ownerSVGElement.getBoundingClientRect();
                    return { left: o.left + g.x * k, right: o.left + (g.x + g.width) * k, top: o.top + g.y * k, bottom: o.top + (g.y + g.height) * k };
                };
                const texts = qa(".wv-pp-lt-elabel"), who = (t) => t.getAttribute("data-wv-lt-mentor") + ">" + t.getAttribute("data-wv-lt-trainee");
                const meet = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
                const four = texts.filter((t) => t.getAttribute("data-wv-lt-mentor") === "a:920");
                assert.lengthOf(four, 4, "fixture: " + texts.map(who).join(" "));
                for (const t of four) {
                    const c = box(card(t.getAttribute("data-wv-lt-trainee").slice(2))), b = box(t), mid = (c.left + c.right) / 2;
                    assert.closeTo(Math.min(Math.abs(b.left - mid), Math.abs(b.right - mid)) / k, 5, near, who(t) + ": beside the line into its student's card");
                    assert.isAtMost(b.bottom, c.top + 0.5, "over it");
                    assert.isAtLeast(b.top, c.top - 65 * k - 0.5, "in the gap over it");
                }
                assert.deepEqual(texts.filter((t) => /\(/.test(t.textContent)).map((t) => t.textContent.replace(/[⁨⁩]/g, "")).sort(), ["PhD 1950 (Merriweather)", "PhD 1980 (Merriweather)", "Postdoc until 1954 (Quillfeather)", "Postdoc until 1982 (Thistlewood)", "Research assistant until 1975 (Dunmore)", "Research scientist until 1984 (Corwin)"], "several mentors' labels over one card: which is whose");
                for (const [i, t] of texts.entries()) {
                    for (const c of qa(".wv-pp-lt-card, .wv-pp-lt-more")) assert.isFalse(meet(box(t), box(c)), who(t) + " under " + (c.getAttribute("aria-label") || c.textContent));
                    for (const o of texts.slice(i + 1)) assert.isFalse(meet(box(t), box(o)), who(t) + " on " + who(o));
                    // A line through a label: any point of any line inside its box.
                    const bb = t.getBBox();
                    for (const p of qa(".wv-pp-lt-edge")) {
                        for (let d = 0, n = p.getTotalLength(); d <= n; d += 2) {
                            const pt = p.getPointAtLength(d);
                            assert.isFalse(pt.x > bb.x && pt.x < bb.x + bb.width && pt.y > bb.y && pt.y < bb.y + bb.height, who(t) + " crossed at " + Math.round(pt.x) + "," + Math.round(pt.y));
                        }
                    }
                }
                assert.lengthOf(qa(".wv-pp-lt-eground"), 0, "no line behind a label");
                // A label past the last card is in the drawing (the master 2026-12-22 21:20: the last label at the right was cut).
                const cv = q(".wv-pp-lt-canvas"), ends = texts.map((t) => t.getBBox()), last = Math.max(...qa(".wv-pp-lt-card").map((c) => c.offsetLeft + c.offsetWidth));
                // The drawing as wide as its cards is `last` + 28 px: it fails the check under this for any label that ends past
                // `last` + 8, whatever the font's width (1012 here, 989.7 on GitHub's Windows, for a last card at 962).
                if (focus === "a:925") assert.isAbove(Math.max(...ends.map((b) => b.x + b.width)), last + 10, "fixture: a label that a drawing as wide as its cards would cut");
                for (const [i, b] of ends.entries()) {
                    assert.isAtMost(b.x + b.width, cv.offsetWidth - 20, "in the drawing: " + who(texts[i]));
                    assert.isAtLeast(b.x, 20, "in the drawing: " + who(texts[i]));
                }
                const f = PathUtils.join(PathUtils.tempDir, "wv-lt-labels-" + Date.now() + ".svg");
                try {
                    assert.isTrue(await wv._wvLtExportTo(tw(), "svg", f));
                    const svg = new (win.DOMParser)().parseFromString(await IOUtils.readUTF8(f), "image/svg+xml");
                    const drawn = Array.from(svg.querySelectorAll("text[paint-order]"));
                    assert.deepEqual(drawn.map((t) => t.textContent), texts.map((t) => t.textContent), "the same labels");
                    assert.isAtMost(Math.max(...ends.map((b) => b.x + b.width)), Number(svg.documentElement.getAttribute("width")) - 20, "in the picture, whole");
                    // The end at the line: a label's start on its right, its end on its left.
                    drawn.forEach((t, i) => {
                        const b = ends[i], end = t.getAttribute("text-anchor") === "end";   // As measured before the export: a tree drawn again meanwhile leaves these texts without a box.
                        assert.closeTo(Number(t.getAttribute("x")), end ? b.x + b.width : b.x, near, "beside the same line: " + who(texts[i]));
                        assert.closeTo(Number(t.getAttribute("y")), Number(texts[i].getAttribute("y")), 1.5, "at the same height: " + who(texts[i]));
                    });
                }
                finally { await IOUtils.remove(f, { ignoreAbsent: true }); }
            }
            wv._wvLtHome(tw());
        });

        // treecard140; MJT 2026-12-22 18:35, on three cards of 96 px each: "The cards could probably be made more compact".
        it("a card is as high as what it holds, a row as its fullest card; the action at the end of the name, always in sight, over no text; the picture has the same cards", async function () {
            await openTree();
            wv._wvLtHome(tw());   // The case before leaves another person in the middle when it fails.
            assert.ok(await wvT.waitFor(() => card("905") && card("906"), 10000, 50), "the cards");
            const k = wv._wvLtState(tw()).scale, r = (e) => e.getBoundingClientRect(), dir = PathUtils.join(PathUtils.tempDir, "wv-lt-cards-" + Date.now());
            const rows = new Map();
            for (const c of qa(".wv-pp-lt-card")) { const g = Number(c.getAttribute("data-level")); if (!rows.has(g)) rows.set(g, []); rows.get(g).push(c); }
            const gens = Array.from(rows.keys()).sort((a, b) => a - b);
            const need = (c) => 16 + Math.max(28, 15 * c.querySelectorAll(".wv-pp-lt-name > span").length + (c.querySelector(".wv-pp-lt-meta") ? 1 : 0)
                + (c.querySelector(".wv-pp-lt-meta") ? 14 * (c.querySelector(".wv-pp-lt-meta[data-wv-lt-one]") ? 1 : c.querySelectorAll(".wv-pp-lt-inst, .wv-pp-lt-year").length) : 0));
            const said = [];
            for (const g of gens) {
                const cs = rows.get(g), h = Math.max(...cs.map(need));
                said.push(g + ": " + h);
                for (const c of cs) assert.closeTo(r(c).height / k, h, 0.6, "row " + g + ", " + c.getAttribute("aria-label"));
                assert.isAtMost(h, 75, "row " + g);
                if (rows.has(g + 1)) assert.closeTo((r(rows.get(g + 1)[0]).top - r(cs[0]).bottom) / k, 48, 0.6, "one gap under row " + g);
            }
            for (const c of qa(".wv-pp-lt-card")) {
                const who = c.getAttribute("aria-label"), name = c.querySelector(".wv-pp-lt-name"), body = c.querySelector(".wv-pp-lt-body");
                assert.strictEqual(name.textContent, who, "the whole name");
                for (const l of name.children) assert.isTrue(l.scrollWidth <= l.clientWidth || name.hasAttribute("title"), "a cut name says it whole: " + who);
                assert.isAtMost(r(body).bottom, r(c).bottom - 7 * k, "inside the card: " + who);
                const one = c.querySelector(".wv-pp-lt-meta[data-wv-lt-one]");
                if (one) for (const e of one.querySelectorAll(".wv-pp-lt-inst, .wv-pp-lt-year")) assert.isAtMost(e.scrollWidth, e.clientWidth, "one line, nothing cut: " + who);
                const b = c.querySelector("button.wv-pp-lt-act");
                assert.strictEqual(!!b, c.getAttribute("data-wv-pp-node") !== "self", "an action: " + who);
                if (!b) continue;
                assert.strictEqual(tw().getComputedStyle(b).visibility, "visible", "without the mouse on it");
                assert.isAtLeast(b.tabIndex, 0, "reached by the keyboard");
                assert.match(b.getAttribute("aria-label"), /\S/);
                assert.strictEqual(b.getAttribute("title"), b.getAttribute("aria-label"));
                assert.isAtLeast(r(b).left, r(name.firstElementChild).right - 0.5, "not over the name: " + who);
                assert.isAtMost(r(b).right, r(c).right, "in the card");
                assert.closeTo((r(b).top + r(b).bottom) / 2, (r(name.firstElementChild).top + r(name.firstElementChild).bottom) / 2, 0.6, "on the name's line");
            }
            try {
                await IOUtils.makeDirectory(dir, { createAncestors: true });
                assert.isTrue(await wv._wvLtExportTo(tw(), "svg", PathUtils.join(dir, "c.svg")));
                const svg = new (win.DOMParser)().parseFromString(await IOUtils.readUTF8(PathUtils.join(dir, "c.svg")), "image/svg+xml");
                assert.deepEqual(Array.from(svg.querySelectorAll("g > rect")).map((e) => Number(e.getAttribute("height")) + 1), qa(".wv-pp-lt-card").map((c) => Math.round(r(c).height / k)), "the picture's cards");
                const canvas = q(".wv-pp-lt-canvas"), first = qa(".wv-pp-lt-card")[0];
                assert.deepEqual(svgStarts(svg, qa(".wv-pp-lt-card")).map((r) => r.map(Math.round)), screenStarts(qa(".wv-pp-lt-card")).map((r) => r.map(Math.round)), "the names where they are on screen");
                assert.closeTo(Number(svg.querySelector("g > rect").getAttribute("y")) - 0.5, parseFloat(first.style.top), 0.01, "where they are on screen");
                assert.isAtLeast(Number(svg.documentElement.getAttribute("height")), parseFloat(canvas.style.height), "the whole tree in it");
            }
            finally { await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true }).catch(() => {}); }
            this.test.title += ", " + said.join("; ");
        });

        // The master 2026-12-22 16:21, on MJT 16:20: "It is probably good to show credits in the academic family tree in a
        // fair way, same format everywhere".
        it("one, two and three sources: each card's tooltip names them with their day, one line under the tree names every one with its licence, always in sight; the person's pages in the right-click menu; the exports", async function () {
            const r = wv._wvPeopleGetRec("p-lt-1");
            const before = r.lines.slice();
            const L = (fact, value, source, date, ref) => ({ fact, value, source, date, ref, status: "confirmed" });
            const LINE = "Sources: theses.fr (Licence Ouverte) · Wikidata (CC0) · Academic Family Tree (CC BY 4.0, export of test)";
            const urls = [], orig = wv._launchURL, own = Object.prototype.hasOwnProperty.call(wv, "_launchURL");
            const dir = PathUtils.join(PathUtils.tempDir, "wv-lt-sources-" + Date.now());
            try {
                r.lines.push(L("link.advisor", "Tobias Brackenbury", "wikidata", "2026-12-22", { wikidata: "Q902" }), L("link.advisor", "Tobias Brackenbury", "thesesfr", "2026-12-21", { idref: "902902902" }),
                    L("link.advisor", "Rosalind Quillfeather", "wikidata", "2026-12-22", { wikidata: "Q999" }), L("link.advisor", "Crispin Halloway", "wikidata", "2026-12-22"));
                await openTree();
                wv._wvLtHome(tw());
                wv._wvLtDraw(tw());
                const named = (re) => qa(".wv-pp-lt-card").find((c) => re.test(c.getAttribute("aria-label")));
                assert.ok(await wvT.waitFor(() => named(/Quillfeather/) && card("902"), 10000, 50), "the cards");
                const from = (c) => c.getAttribute("title").split("\n").find((l) => l.startsWith("From: "));
                assert.strictEqual(from(named(/Quillfeather/)), "From: Wikidata, read on 2026-12-22", "one source, its day");
                assert.strictEqual(from(card("903")), "From: Wikidata (2026-12-22) and Academic Family Tree (export of test)", "two");
                assert.strictEqual(from(card("902")), "From: theses.fr (2026-12-21), Wikidata (2026-12-22), and Academic Family Tree (export of test)", "three");
                assert.strictEqual(q(".wv-pp-lt-sources").textContent, LINE, "under the tree");
                // One line for the first text of a whole row (the master 2026-12-22 19:24): a name alone beside fuller cards.
                assert.isNull(named(/Quillfeather/).querySelector(".wv-pp-lt-meta"), "fixture: a name alone");
                assert.isTrue(!!card("902").querySelector(".wv-pp-lt-meta"), "fixture: a fuller card in its row");
                oneLine(screenStarts(qa(".wv-pp-lt-card")), "on screen");
                for (const u of ["https://www.wikidata.org/", "https://creativecommons.org/publicdomain/zero/1.0/", "https://academictree.org/", "https://creativecommons.org/licenses/by/4.0/"]) {
                    assert.isOk(q(".wv-pp-lt-sources [role='link'][data-url='" + u + "']"), "a link: " + u);
                }
                // The page's tab, its pane too low for the tree: the line stays in sight.
                wv._wvPeopleTabOpen(win, { personID: "p-lt-1" });
                wv._wvLtDestroy();
                wv._wvPeoplePtabSet(win, "tree");
                const line = () => doc.querySelector(".wv-pp-treepane > .wv-pp-lt-sources");
                assert.ok(await wvT.waitFor(() => line() && line().getClientRects().length && line().textContent === LINE, 10000, 50), "the tab's line");
                const pane = line().parentElement;
                pane.style.flex = "none";
                pane.style.height = "130px";
                try {
                    assert.isAbove(pane.scrollHeight, pane.clientHeight + 10, "fixture: the tree does not fit");
                    const a = line().getBoundingClientRect(), p = pane.getBoundingClientRect();
                    assert.isAtMost(a.bottom, p.bottom + 1, "not scrolled away");
                    assert.isAtLeast(a.top, p.top, "whole");
                }
                finally { pane.style.flex = ""; pane.style.height = ""; }
                // The menus, in the page's tab: Brackenbury's three pages, Quillfeather's one, Halloway's of the tree.
                wv._launchURL = (u) => { urls.push(u); };
                const menuOf = async (c) => {
                    const ev = new (win.MouseEvent)("contextmenu", { bubbles: true, cancelable: true, button: 2 });
                    c.dispatchEvent(ev);
                    assert.isTrue(ev.defaultPrevented, "a menu");
                    const items = await wvT.waitFor(() => { const m = doc.getElementById("wv-pp-lt-chipmenu"); const l = m && Array.from(m.querySelectorAll("menuitem")); return l && l.length && l.every((x) => x.getAttribute("label")) ? l : null; }, 5000, 30);
                    assert.ok(items, "its entries");
                    return items;
                };
                const page = (s) => doc.querySelector(".wv-pp-treepane .wv-pp-lt-card" + s);
                const m1 = await menuOf(page("[data-aft-pid='902']"));
                assert.deepEqual(m1.map((m) => [m.getAttribute("label"), m.getAttribute("data-url")]), [["Open in Wikidata", "https://www.wikidata.org/wiki/Q902"],
                    ["Open in Academic Family Tree", "https://academictree.org/fluids/peopleinfo.php?pid=902"], ["Open in theses.fr", "https://theses.fr/902902902"]]);
                m1[1].doCommand();
                assert.ok(await wvT.waitFor(() => urls.length > 0, 5000, 30), "it opens");
                assert.deepEqual(urls, ["https://academictree.org/fluids/peopleinfo.php?pid=902"]);
                const m2 = await menuOf(page("[data-aft-pid='906']"));
                assert.deepEqual(m2.map((m) => m.getAttribute("label")), ["Open Researcher Page", "Open in Academic Family Tree"], "Lindqvist, a researcher of yours");
                doc.getElementById("wv-pp-lt-chipmenu").hidePopup();
                // The exports of the same tree.
                await IOUtils.makeDirectory(dir, { createAncestors: true });
                assert.isTrue(await wv._wvLtExportTo(win, "svg", PathUtils.join(dir, "t.svg")));
                const svg = new (win.DOMParser)().parseFromString(await IOUtils.readUTF8(PathUtils.join(dir, "t.svg")), "image/svg+xml");
                oneLine(svgStarts(svg, Array.from(doc.querySelectorAll(".wv-pp-treepane .wv-pp-lt-card"))), "in the picture");
                const texts = Array.from(svg.querySelectorAll("text")).map((t) => t.textContent);
                assert.include(texts.join(" · "), "Sources: theses.fr (Licence Ouverte) · Wikidata (CC0) · Academic Family Tree (CC BY 4.0, export of test)", "the picture's foot: the same line");
                assert.lengthOf(texts.filter((t) => /Academic Family Tree/.test(t)), 1, "once, on no card");
                assert.include(Array.from(svg.querySelectorAll("g > title")).map((t) => t.textContent), "From: Wikidata, read on 2026-12-22", "a card's sources in its title");
                assert.isTrue(await wv._wvLtExportTo(win, "csv", PathUtils.join(dir, "t.csv")));
                const csv = await IOUtils.readUTF8(PathUtils.join(dir, "t.csv"));
                assert.include(csv, "theses.fr (Licence Ouverte); Wikidata (CC0); Academic Family Tree (CC BY 4.0),2026-12-21; 2026-12-22; test", "a row's sources and their days");
            }
            finally {
                if (own) wv._launchURL = orig; else delete wv._launchURL;
                try { doc.getElementById("wv-pp-lt-chipmenu").hidePopup(); } catch (e) {}
                r.lines.length = 0;
                r.lines.push(...before);
                try { wv._wvPeoplePtabSet(win, "works"); wv._wvPeopleTabRender(win); } catch (e) {}
                try { await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true }); } catch (e) {}
            }
        });

        it("\"+N\" opens one more generation; a click re-centres; Back, Forward and Home", async function () {
            await openTree();
            assert.ok(await wvT.waitFor(() => card("908"), 10000, 50), "Wexley's card");
            card("908").querySelector(".wv-pp-lt-more[data-dir='up']").click();
            assert.ok(await wvT.waitFor(() => card("909"), 5000, 50), "Ormsby, a fourth generation up");
            // MJT 2026-11-25: "Can I go back to the state before clicking +44?" -- the
            // opened card says Show fewer where its +N was; a click folds it back.
            // FAILS on 1.3.0-peoplenet.7: no way back.
            const fewer = card("908").querySelector(".wv-pp-lt-fewer[data-dir='up']");
            assert.ok(fewer, "Show fewer, where +1 was");
            fewer.click();
            assert.ok(await wvT.waitFor(() => !card("909"), 5000, 50), "folded back: Ormsby hidden again");
            assert.strictEqual(card("908").querySelector(".wv-pp-lt-more[data-dir='up']").textContent, "+1", "+1 again");
            card("908").querySelector(".wv-pp-lt-more[data-dir='up']").click();
            assert.ok(await wvT.waitFor(() => card("909"), 5000, 50), "and open again");
            const startFocus = focusKey();
            card("902").click();
            assert.ok(await wvT.waitFor(() => focusKey() && focusKey() !== startFocus, 5000, 50), "re-centred");
            assert.strictEqual(Number(card("902").getAttribute("data-level")), 0, "Brackenbury in the centre");
            assert.strictEqual(Number(card("905").getAttribute("data-level")), -1, "his advisor one up");
            assert.strictEqual(Number(card("901").getAttribute("data-level")), 1, "Ostrander one down");
            const tobias = focusKey();
            q("[data-wv-lt-act='back']").click();
            assert.ok(await wvT.waitFor(() => focusKey() === startFocus, 5000, 50), "Back");
            q("[data-wv-lt-act='forward']").click();
            assert.ok(await wvT.waitFor(() => focusKey() === tobias, 5000, 50), "Forward");
            q("[data-wv-lt-act='home']").click();
            assert.ok(await wvT.waitFor(() => focusKey() === startFocus, 5000, 50), "Home");
            // Enter on a card re-centres too.
            card("906").dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            assert.ok(await wvT.waitFor(() => Number(card("906") && card("906").getAttribute("data-level")) === 0, 5000, 50), "Enter re-centres");
            q("[data-wv-lt-act='home']").click();
            assert.ok(await wvT.waitFor(() => focusKey() === startFocus, 5000, 50));
        });

        it("Follow on a card not in Researchers makes their record, followed; zoom changes the scale", async function () {
            const btn = card("907").querySelector(".wv-pp-lt-follow");
            assert.ok(btn, "Follow");
            btn.click();
            const made = await wvT.waitFor(() => wv._wvPeopleAllSync().find(r => r.last === "Pemberton"), 5000, 50);
            assert.ok(made, "a record");
            assert.deepEqual([made.first, made.followed, made.aft], ["Ignatius", true, "907"], "followed, tied to the tree person");
            assert.ok(await wvT.waitFor(() => card("907") && card("907").getAttribute("data-people") === "true", 5000, 50), "the card is theirs now");
            assert.ok(card("907").querySelector(".wv-pp-lt-open"), "with Open in place of Follow");
            const s0 = wv._wvLtState(tw()).scale;
            q("[data-wv-lt-act='zoomin']").click();
            assert.isAbove(wv._wvLtState(tw()).scale, s0, "zoomed in");
            assert.match(q(".wv-pp-lt-canvas").style.transform, /scale\(/);
            q("[data-wv-lt-act='zoomout']").click();
            q("[data-wv-lt-act='zoomout']").click();
            assert.isBelow(wv._wvLtState(tw()).scale, s0, "zoomed out");
        });

        // grantrev141: both iDs known and different, the name decides nothing.
        it("a tree person whose ORCID iD is another one is nobody of that name's: neither the record's nor a link's", function () {
            const X = "0000-0001-2345-6789", Y = "0000-0000-0007-1045";
            const data = JSON.parse(JSON.stringify(FIXTURE));
            data.people[902][5] = Y;    // found by the library author's name
            data.people[903][5] = Y.toLowerCase();    // found by the one exact name
            const src = lib.wvAftSource(data);
            const pid = (last, first, orcid, status) => wv._wvLtPidOfRec(rec("x", last, first, orcid ? [{ fact: "orcid", value: orcid, source: "openalex", status: status || "suggested" }] : []), src);
            assert.deepEqual([pid("Brackenbury", "Tobias", X), pid("Halloway", "Crispin", X)], [null, null], "another iD");
            assert.deepEqual([pid("Brackenbury", "Tobias"), pid("Halloway", "Crispin")], ["902", "903"], "no iD: the name");
            assert.strictEqual(pid("Brackenbury", "Tobias", X, "rejected"), "902", "an iD that is not theirs says nothing");
            assert.strictEqual(pid("Fennimore", "Odile", X), "904", "the tree knows no iD: the name");
        });

        it("Follow pressed twice, on a card and on the map: one record for both", async function () {
            // Review 12271334-1, I2.
            const r = wv._wvPeopleGetRec("p-lt-1"), before = r.lines.slice(), n0 = wv._wvPeopleDB.people.length;
            try {
                r.lines.push({ fact: "link.advisor", value: "Rosalind Inkpen", source: "wikidata", status: "suggested", ref: { wikidata: "Q4242" } });
                const [a, b] = await Promise.all([wv._wvLtFollow(win, "n:rosalind inkpen"), wv._wvLtFollow(win, "n:rosalind inkpen")]);
                assert.strictEqual(a.id, b.id);
                assert.lengthOf(wv._wvPeopleDB.people.filter((x) => x.last === "Inkpen"), 1);
                // The tree as it was drawn does not know the record yet.
                const c = await wv._wvLtFollow(win, "n:rosalind inkpen");
                assert.strictEqual(c && c.id, a.id, "once more, later");
                assert.strictEqual(wv._wvPeopleDB.people.length, n0 + 1);
            }
            finally {
                r.lines = before;
                wv._wvPeopleDB.people.splice(n0);
                await wv._wvPeopleSave();
            }
        });

        it("a link's ids stay suggested on the record Follow or a click makes, from the source that gave them; the user's own stay theirs (grantrev141)", async function () {
            const ORCID = "0000-0001-2345-6789", r = wv._wvPeopleGetRec("p-lt-1"), before = r.lines.slice(), n0 = wv._wvPeopleDB.people.length;
            const ids = (x) => x.lines.map((l) => [l.fact, l.value, l.source, l.status]);
            const orig = wv._wvPeopleTabOpen, own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleTabOpen");
            try {
                r.lines.push({ fact: "link.advisor", value: "Rosalind Inkpen", source: "wikidata", status: "suggested", ref: { orcid: ORCID, wikidata: "Q4242" } },
                    { fact: "link.advisor", value: "Rosalind Inkpen", source: "thesesfr", status: "confirmed", ref: { idref: "123456789", orcid: ORCID } },
                    { fact: "link.linked", value: "Hester Vane", source: "me", status: "chosen", ref: { orcid: "0000-0000-0007-1045" } });
                const a = await wv._wvLtFollow(win, "n:rosalind inkpen");
                assert.isTrue(a.followed);
                const want = [["orcid", ORCID, "wikidata", "suggested"], ["idref", "123456789", "thesesfr", "confirmed"], ["wikidata", "Q4242", "wikidata", "suggested"]];
                assert.deepEqual(ids(a), want, "Follow");
                wv._wvPeopleDB.people.splice(n0);
                for (const l of r.lines.slice(before.length)) l.fact = "link.linked";
                wv._wvPeopleTabOpen(win, { personID: "p-lt-1" });
                wv._wvPeopleTabRender(win);
                const shown = [];
                wv._wvPeopleTabOpen = (_w, o) => { shown.push(o && o.personID); };
                for (const { name, lines } of [{ name: "Rosalind Inkpen", lines: want }, { name: "Hester Vane", lines: [["orcid", "0000-0000-0007-1045", "me", "chosen"]] }]) {
                    const last = name.split(" ")[1];
                    const vt = await wvT.waitFor(() => Array.from(doc.querySelectorAll("[data-wv-pp-fact='link.linked'] .wv-pp-vtext")).find((e) => e.textContent.includes(last)), 5000, 50);
                    assert.ok(vt, "their row: " + name);
                    const had = shown.length;
                    vt.click();
                    // Their page is opened last: one opened after this case would be the next one's page.
                    assert.ok(await wvT.waitFor(() => shown.length > had, 5000, 20), "their page is asked for: " + name);
                    assert.deepEqual(ids(wv._wvPeopleAllSync().find((x) => x.last === last)), lines, name);
                }
            }
            finally {
                if (own) wv._wvPeopleTabOpen = orig; else delete wv._wvPeopleTabOpen;
                r.lines = before;
                wv._wvPeopleDB.people.splice(n0);
                await wv._wvPeopleSave();
            }
        });

        it("exports CSV, SVG (with the attribution) and PNG", async function () {
            const dir = PathUtils.join(PathUtils.tempDir, "wv-lt-export-" + Date.now());
            await IOUtils.makeDirectory(dir, { createAncestors: true });
            try {
                const csvPath = PathUtils.join(dir, "t.csv"), svgPath = PathUtils.join(dir, "t.svg"), pngPath = PathUtils.join(dir, "t.png");
                assert.isTrue(await wv._wvLtExportTo(tw(), "csv", csvPath), "csv");
                const csv = await IOUtils.readUTF8(csvPath);
                assert.include(csv, "Brackenbury");
                assert.include(csv, "Academic Family Tree (CC BY 4.0)");
                assert.isTrue(await wv._wvLtExportTo(tw(), "svg", svgPath), "svg");
                const svg = await IOUtils.readUTF8(svgPath);
                assert.match(svg, /^<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
                assert.include(svg, "Academic Family Tree");
                assert.include(svg, "CC BY 4.0, export of test");
                assert.isTrue(await wv._wvLtExportTo(tw(), "png", pngPath), "png");
                const png = await IOUtils.read(pngPath);
                assert.deepEqual(Array.from(png.slice(0, 4)), [0x89, 0x50, 0x4e, 0x47], "a PNG");
            }
            finally { try { await IOUtils.remove(dir, { recursive: true }); } catch (e) {} }
        });

        it("an export the folder refuses is said, with the file and the reason", async function () {
            // Its folder is a file: refused everywhere (a missing folder is made by the write itself).
            const file = PathUtils.join(PathUtils.tempDir, "wv-lt-file-" + Date.now()), path = PathUtils.join(file, "t.csv");
            await IOUtils.writeUTF8(file, "x");
            const orig = Zotero.alert, saw = [];
            Zotero.alert = (_w, _t, m) => { saw.push(String(m)); };
            try {
                for (const kind of ["csv", "svg", "png"]) assert.isFalse(await wv._wvLtExportOrSay(tw(), kind, path), kind);
            }
            finally { Zotero.alert = orig; await IOUtils.remove(file, { ignoreAbsent: true }); }
            assert.lengthOf(saw, 3, "said each time (until 2026-12-26 it was in the log only)");
            for (const m of saw) assert.include(m, path, "which file");
        });

        // rev-people-pane, finding 5 (pplrev141, 2026-12-23): a card with the record's internal id for a name.
        it("a researcher removed leaves the tree window's history, one merged is the one kept there; the window's own removed, it closes", async function () {
            await openTree();
            const db = wv._wvPeopleDB, w = tw();
            const add = (id, last) => db.people.push(rec(id, last, "Ann"));
            const visit = (id) => { wv._wvLtTurnTo(w, id); wv._wvLtTurnTo(w, "p-lt-1"); wv._wvLtDraw(w); };
            const back = () => { wv._wvLtMove(w, -1); return focusKey(); };
            const text = () => w.document.querySelector("[data-wv-pp-sec='tree']").textContent;
            add("p-lt-8", "Testavale"); add("p-lt-9", "Testamora");
            visit("p-lt-9");
            assert.isTrue(await wv._wvPeopleRemove("p-lt-9"));
            assert.strictEqual(focusKey(), "r:p-lt-1", "still on the one shown");
            assert.notStrictEqual(back(), "r:p-lt-9", "Back is whoever came before, never the one removed");
            assert.notInclude(text(), "p-lt-9");
            visit("p-lt-8");
            assert.isTrue(await wv._wvPeopleMerge("p-lt-2", "p-lt-8"));
            assert.strictEqual(back(), "r:p-lt-2", "the one kept");
            assert.notInclude(text(), "p-lt-8");
            add("p-lt-7", "Testaluna");
            // The window follows the page: the one removed is the one the page shows.
            wv._wvPeopleTabOpen(win, { personID: "p-lt-7" });
            assert.isOk(await wvT.waitFor(() => focusKey() === "r:p-lt-7", 5000, 50), "the window on them: " + focusKey());
            assert.isTrue(await wv._wvPeopleRemove("p-lt-7"));
            assert.isOk(await wvT.waitFor(() => w.closed, 5000, 50), "their tree window goes with them");
        });

        it("with the tree in its window, a chip of someone not in Researchers turns that tree to them; destroy() closes the window", async function () {
            await openTree();
            const chip = await wvT.waitFor(() => pq("[data-wv-lt-sum='down'] .wv-pp-lt-chip[data-aft-pid='910']"), 5000, 50);
            assert.ok(chip, "tree person 910's chip on the page");
            assert.isFalse(chip.hasAttribute("data-wv-pp-person"), "fixture: not in Researchers");
            const w = tw();
            chip.click();
            assert.ok(await wvT.waitFor(() => focusKey() === "a:910", 5000, 50), "the tree on them: " + focusKey());
            assert.strictEqual(tw(), w, "in the window already open");
            wv._wvLtDestroy();
            assert.ok(await wvT.waitFor(() => w.closed, 5000, 50), "closed by destroy()");
            assert.isNull(win._wvLtWin, "forgotten");
        });

        // ipcolor140 cut 3, MJT 2026-12-22 08:02: "It is confusing to have 2 different behaviour" -- a known
        // researcher's chip opened their page, the others the tree. Now as the co-author chips of "In your
        // libraries" (people-pane.ts): one click for every chip, the known one's page in its right-click menu.
        it("every chip: one and the same click, the tree on them; a researcher of yours keeps the avatar and their page is in the right-click menu", async function () {
            wv._wvPeopleTabOpen(win, { personID: "p-lt-1" });
            const chipOf = (pid) => pq("[data-wv-lt-sum] .wv-pp-lt-chip[data-aft-pid='" + pid + "']");
            assert.ok(await wvT.waitFor(() => chipOf("906") && chipOf("910"), 10000, 50), "Lindqvist's and Vasquez-Thorne's chips");
            // 910, not 907: the Follow test above makes Pemberton (907) a researcher of yours; 910 stays outside
            // Researchers through the whole spec (the "a chip of someone not in Researchers" test relies on it too).
            const opened = [];
            const orig = wv._wvPeopleTabOpen;
            const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleTabOpen");
            wv._wvPeopleTabOpen = function (_w, o) { opened.push(o && o.personID); return orig.apply(this, arguments); };
            const out = { z: Zotero.version, chips: [] };
            try {
                for (const pid of ["906", "910"]) {
                    const chip = chipOf(pid);
                    const known = chip.hasAttribute("data-wv-pp-person");
                    const tip = chip.getAttribute("title") || "";
                    const before = opened.length;
                    // The tree's key for them: a researcher of yours by their record ("r:<id>", as the page's own
                    // person "r:p-lt-1"), anyone else by the tree's id ("a:<pid>").
                    const want = known ? "r:" + chip.getAttribute("data-wv-pp-person") : "a:" + pid;
                    chip.click();
                    assert.ok(await wvT.waitFor(() => pageFocus() === want, 5000, 50), pid + ": the click shows the page's tree on them, " + want + ": " + pageFocus());
                    assert.strictEqual(opened.length, before, pid + ": the click opens no page");
                    assert.isNotOk(win._wvLtWin, "nor a window");
                    // The keyboard: Enter does the same.
                    wv._wvLtHome(win);
                    wv._wvPeoplePtabSet(win, "works");
                    assert.isNull(pageFocus(), "back on the Publications");
                    const chip2 = chipOf(pid);
                    chip2.dispatchEvent(new (win.KeyboardEvent)("keydown", { key: "Enter", bubbles: true, cancelable: true }));
                    assert.ok(await wvT.waitFor(() => pageFocus() === want, 5000, 50), pid + ": Enter too, " + want + ": " + pageFocus());
                    out.chips.push({ pid, known, role: chip2.getAttribute("role"), avatar: !!chip2.querySelector(".wv-pp-avatar"), tipLast: tip.split("\n").pop() });
                }
                assert.deepEqual(out.chips.map((c) => c.known), [true, false], "fixture: Lindqvist yours, Vasquez-Thorne not");
                assert.strictEqual(out.chips[0].tipLast, out.chips[1].tipLast, "the same action named in both tooltips");
                assert.isTrue(out.chips[0].avatar, "Lindqvist keeps her avatar");
                // Vasquez-Thorne (not yours): their page on the Academic Family Tree alone.
                const vasq = chipOf("910");
                const ev2 = new (win.MouseEvent)("contextmenu", { bubbles: true, cancelable: true, button: 2 });
                vasq.dispatchEvent(ev2);
                assert.isTrue(ev2.defaultPrevented, "a menu too");
                const pop2 = await wvT.waitFor(() => doc.getElementById("wv-pp-lt-chipmenu"), 3000, 30);
                assert.deepEqual(Array.from(pop2.querySelectorAll("menuitem")).map((m) => m.getAttribute("data-wv-lt-chipmenu")), ["academictree"], "no researcher page to open");
                // Lindqvist's right-click menu: Open Researcher Page, which opens her page.
                const lind = chipOf("906");
                const ev = new (win.MouseEvent)("contextmenu", { bubbles: true, cancelable: true, button: 2 });
                lind.dispatchEvent(ev);
                assert.isTrue(ev.defaultPrevented, "her chip has a menu of its own");
                const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-lt-chipmenu"), 3000, 30);
                assert.ok(pop, "the menu");
                const items = Array.from(pop.querySelectorAll("menuitem"));
                out.menu = items.map((m) => [m.getAttribute("data-wv-lt-chipmenu"), m.getAttribute("label") || ""]);
                assert.deepEqual(out.menu.map((m) => m[0]), ["open-page", "academictree"], "their page, then the source's: " + JSON.stringify(out.menu));
                assert.ok(await wvT.waitFor(() => items[0].getAttribute("label") === "Open Researcher Page" || null, 3000, 30), "the co-author chips' label: " + items[0].getAttribute("label"));
                // Zotero's customElements.js closes an open menu on its command and sends the command again after a
                // timeout: the page opens a moment later, and the menu closes by itself.
                assert.isNull(doc.querySelector("[data-wv-pp-record='p-lt-2']"), "her page is not shown yet");
                items[0].doCommand();
                await wvT.waitFor(() => opened.length > 0, 3000, 30);
                assert.deepEqual(opened, ["p-lt-2"], "her page asked for, once");
                assert.ok(await wvT.waitFor(() => doc.querySelector("[data-wv-pp-record='p-lt-2']"), 10000, 50), "her page shown");
                // macOS shows it as the system's own menu, which a click closes and a script's command does not.
                if (Zotero.isMac) { try { pop.hidePopup(); } catch (e) {} }
                assert.isOk(await wvT.waitFor(() => !doc.getElementById("wv-pp-lt-chipmenu") || null, 5000, 30), "the menu closed");
            }
            finally {
                if (own) wv._wvPeopleTabOpen = orig; else delete wv._wvPeopleTabOpen;
                try { wv._wvLtDestroy(); } catch (e) {}
                // The card, light and dark, for the report.
                try {
                    const dir = PathUtils.join(Services.env.get("WV_TEST_OUT") || PathUtils.tempDir, "ltchips");
                    await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
                    wv._wvPeopleTabOpen(win, { personID: "p-lt-1" });
                    for (const tone of ["light", "dark"]) {
                        Services.prefs.setIntPref("ui.systemUsesDarkTheme", tone === "dark" ? 1 : 0);
                        await wvT.sleep(400); // fixed-wait: the theme's repaint (variables re-resolved)
                        const sec = doc.querySelector("[data-wv-pp-sec='facts']");
                        if (!sec) continue;
                        sec.scrollIntoView({ block: "center" });
                        await wvT.sleep(150); // fixed-wait: the scroll's relayout
                        const r = sec.getBoundingClientRect();
                        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 1, tone === "dark" ? "black" : "white");
                        const cv = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                        cv.width = bmp.width; cv.height = bmp.height;
                        cv.getContext("2d").drawImage(bmp, 0, 0);
                        const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
                        await IOUtils.write(PathUtils.join(dir, "chips-" + tone + "-z" + parseInt(Zotero.version) + ".png"), new Uint8Array(await blob.arrayBuffer()));
                    }
                    await IOUtils.writeUTF8(PathUtils.join(dir, "chips-z" + parseInt(Zotero.version) + ".json"), JSON.stringify(out, null, 1));
                }
                catch (e) { Zotero.debug("[Weavero test] ltchips shot: " + e); }
                finally { try { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); } catch (e) {} }
            }
        });

        // The window has no `wv-ui-dark` and none of the main sheet: its links were the system's (dark red under Ubuntu's
        // theme) while the tab's were Weavero's blue (2026-12-22).
        it("the window's links have the tab's colour, light and dark", async function () {
            const w = await openTree(), P = lib.WV_LINK_PALETTE.http;
            const rgb = (hex) => "rgb(" + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ") + ")";
            const link = () => w.document.querySelector(".wv-pp-lt-sources [role='link']");
            assert.isOk(await wvT.waitFor(link, 8000, 50), "the sources' line");
            const pref = "ui.systemUsesDarkTheme", had = Services.prefs.prefHasUserValue(pref) ? Services.prefs.getIntPref(pref) : null;
            try {
                for (const [dark, hex] of [[0, P.light], [1, P.dark]]) {
                    Services.prefs.setIntPref(pref, dark);
                    const tone = dark ? "dark" : "light", colour = () => w.getComputedStyle(link()).color;
                    assert.isOk(await wvT.waitFor(() => (w.matchMedia("(prefers-color-scheme: dark)").matches === !!dark ? true : null), 3000, 30), "the window turned " + tone);
                    // Gecko answers matchMedia first and restyles up to 60 ms later (25 switches on each Zotero, 2026-12-23):
                    // read at once, the link still had the light colour, 13 runs of 22 on one machine.
                    await wvT.waitFor(() => (colour() === rgb(hex) ? true : null), 3000, 20);
                    assert.strictEqual(colour(), rgb(hex), tone);
                }
            }
            finally { if (had === null) Services.prefs.clearUserPref(pref); else Services.prefs.setIntPref(pref, had); }
        });

        // src-ts-windows.md, T9 alertsleak 2026-12-20 (master's review 16:45): the hold went in at the
        // window's load, so a window closed before it kept win._wvLtWin -- the closed window and its DOM.
        it("a tree window closed before its load: the main window lets it go, and its unload listener too", async function () {
            const keys = () => Object.keys(/** @type {any} */ (win)._wvListen || {}).filter((k) => k.startsWith("lazy:ltWin:"));
            const w = wv._wvLtOpenWindow(win, "p-lt-1");
            assert.ok(w, "opened");
            assert.strictEqual(win._wvLtWin, w, "held while open");
            assert.deepEqual(keys(), ["lazy:ltWin:mainUnload"], "the main window's one keyed listener");
            w.close();
            assert.ok(await wvT.waitFor(() => win._wvLtWin === null, 5000, 30), "let go: " + String(win._wvLtWin));
            assert.deepEqual(keys(), [], "its listener gone with it");
            // And a later open is a new window, held again.
            const w2 = wv._wvLtOpenWindow(win, "p-lt-1");
            assert.ok(w2 && w2 !== w, "a new window");
            assert.ok(await wvT.waitFor(() => w2._wvLtReady === true || null, 10000, 50), "drawn");
            wv._wvLtDestroy();
            assert.ok(await wvT.waitFor(() => w2.closed, 5000, 50), "closed by destroy()");
            assert.isNull(win._wvLtWin);
            assert.deepEqual(keys(), [], "destroy() takes the listener off too");
        });
    });
});
