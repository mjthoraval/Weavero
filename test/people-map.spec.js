/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT, Ci */

// The Connections tab of a researcher's page (peoplemap150; MJT 2026-12-26): the map of their family and co-authors, in the
// page and in a window of its own. Invented people and papers; a synthetic extract of the Academic Family Tree.
describe("Weavero — Researchers: the Connections tab, a map of people", function () {
    this.timeout(180000);
    let wv, lib, win, doc, saved, size, hadFile = false;
    const AFT_PATH = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "aft-subset.json");
    const PREF = "weavero.peopleMap", WINPREF = "weavero.people.mapWindow", DARK = "ui.systemUsesDarkTheme", ME = "p-pm-1";
    const P = (last, first, m, t, orcid) => [last, first, "Ph.D.", 0, "fluids", orcid || "", m, t];
    const YOUNG = [["Vasquez-Thorne", "Imelda"], ["Tamsworth", "Rufus"], ["Yardley", "Ottilie"], ["Okonjo", "Zadie"]];
    const FIXTURE = {
        v: 1,
        source: { name: "Academic Family Tree", licence: "CC BY 4.0", version: "test", doi: "10.5281/zenodo.0", site: "https://academictree.org/", page: "https://academictree.org/{tree}/peopleinfo.php?pid={pid}", pageVerified: false },
        inst: ["Imaginary Institute of Flows"],
        people: Object.assign({ 901: P("Ostrander", "Wilhelmina", 1, 4, "0000-0002-1825-0097"), 902: P("Brackenbury", "Tobias", 1, 3), 903: P("Ashgrove", "Petronella", 0, 1), 904: P("Fennimore", "Odile", 1, 0), 905: P("Halloway", "Crispin", 1, 0) },
            Object.fromEntries(YOUNG.map(([l, f], i) => [String(910 + i), P(l, f, 1, 0)]))),
        edges: [[901, 902, 1, 1990, 1, "On imaginary flows"], [902, 903, 1, 1960, 1, ""], [904, 902, 1, 1993, 1, ""], [905, 902, 1, 1996, 1, ""], ...YOUNG.map((_n, i) => [910 + i, 901, 1, 2004 + 4 * i, 0, ""])],
        grants: {}, units: { "ostrander|wilhelmina": [901, "B", 5, 6] },
    };
    // Three groups of twenty-seven, each with its papers' words; everybody signs twice at least.
    const FIRST = ["Alma", "Bruno", "Celia", "Dario", "Edda", "Fabio", "Greta", "Hugo", "Ines"], LAST = ["Marlow", "Nestrand", "Pellwick", "Quorn", "Rosskelde", "Silvane", "Tarbock", "Ulverton", "Wexmoor"];
    const co = (g, k) => [FIRST[(k + 3 * g) % 9] + " " + ["", "Bel", "Kor"][g] + (g ? LAST[k % 9].toLowerCase() : LAST[k % 9]) + ["", "sen", "ini"][Math.floor(k / 9)], "7" + g + String(100 + k)];
    const TOPIC = [["Droplet impact on heated solid surfaces", "Splashing of a droplet after impact", "Impact dynamics of a compound droplet"],
        ["Bubble bursting at a free surface", "Jets from a bursting bubble", "Aerosols made by bubble bursting"], ["Thin film rupture in porous media", "Drainage of a thin film", "Thin film flow in porous layers"]];
    const me = ["Wilhelmina Ostrander", "600100"], mentor = ["Tobias Brackenbury", "600200"], pupil = ["Imelda Vasquez-Thorne", "600300"];
    const work = (i, title, year, people) => ({ id: "W8900" + (1000 + i), doi: "10.5555/wv-pm-" + i, title, year, venue: "Journal of Invented Flows", authors: people.slice(0, 3).map((p) => p[0]), nAuthors: people.length,
        more: people.length > 3 ? people.slice(3).map((p) => p[0]) : undefined, aids: people.map((p) => p[1]).join(" "), type: "journalArticle", volume: "", issue: "", pages: "", cited: 0 });
    const works = () => {
        const out = [];
        for (let i = 0; i < 81; i++) { const g = i % 3, k = Math.floor(i / 3); out.push(work(i, TOPIC[g][k % 3] + ", part " + (k + 1), 1998 + g * 8 + (k % 9), [me, ...(g === 1 && k % 2 ? [pupil] : []), co(g, k), co(g, (k + 1) % 27), co(g, k % 5)])); }
        // One paper of two groups: somebody has links inside their group and outside.
        out.push(work(130, "Droplet impact on a thin film", 2003, [me, co(0, 0), co(2, 0)]));
        for (let i = 0; i < 9; i++) out.push(work(100 + i, "Droplet impact on heated solid surfaces, note " + i, 1990 + i, [me, mentor]));
        // Initials that fit two people.
        out.push(work(120, "Droplet notes", 2001, [me, ["Jing Marr", ""]]), work(121, "Droplet remarks", 2002, [me, ["Jun Marr", ""]]), work(122, "Droplet letters", 2003, [me, ["J. Marr", ""]]));
        return out;
    };
    const plain = (s) => String(s || "").replace(/[\u2066-\u2069]/g, "");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const tabOf = (t) => q(".wv-pp-bpane .wv-pp-ptab[data-wv-pp-ptabof='" + t + "']");
    const shown = () => { const p = q(".wv-pp-bpane"); return p ? p.getAttribute("data-wv-pp-ptab") : null; };
    const V = () => wv._wvPpMapView(win);
    // The map, and its tools on the line of the tabs or under it (people-ptools.ts).
    const places = () => { const v = V(); return [v.barEl, v.root]; };
    const MA = (s) => places().flatMap((r) => [...(r.matches(s) ? [r] : []), ...r.querySelectorAll(s)]), M = (s) => MA(s)[0] || null;
    const until = async (f, what, ms = 15000) => assert.isOk(await wvT.waitFor(() => (f() ? true : null), ms, 30), what);
    const drawn = (what) => until(() => { const v = V(); return v && v.built && !v.busy && !v.map.moving && v.map.state.scene && !v.map.state.scene.empty; }, what + ": the map drawn");
    const keyOf = (last) => { const b = V().built; return b.keys[b.M.people.findIndex((p) => p.last === last)]; };
    const card = () => plain((M(".wv-pm-card") || {}).textContent);
    const rowOf = (last) => MA(".wv-pm-row").find((r) => r.textContent.includes(last));
    const press = (el, key, o = {}) => el.dispatchEvent(new (el.ownerGlobal || el.ownerDocument.defaultView).KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...o }));
    const point = (key, type = "mousemove", o = {}) => {
        const map = V().map, b = map.box.getBoundingClientRect(), s = key === "" ? { x: 3, y: 3 } : key === "hub" ? map.state.scene.hub : map.state.at.get(key), W = map.box.ownerDocument.defaultView;
        map.box.dispatchEvent(new W.MouseEvent(type, { clientX: b.left + s.x, clientY: b.top + s.y, bubbles: true, cancelable: true, button: 0, detail: 1, view: W, ...o }));
    };
    // A row of the list with the keyboard's focus lights its person again at each drawing of the page: let go, only the pointer lights.
    const unfocus = () => { const a = V().at.document.activeElement; if (a && a.closest(".wv-pm-row")) a.blur(); };
    // A drawing the page asks for is not known before it comes: the map is at rest once it has drawn nothing new for half a second.
    const atRest = async () => { let S = null, t = 0; await until(() => { const v = V(), now = v.map.state.scene; if (now !== S || v.busy) { S = now; t = Date.now(); } return Date.now() - t > 500; }, "the map at rest"); };
    const tip = () => { const t = M(".wv-conn-tip"); return t && !t.hidden ? plain(t.getAttribute("aria-label")) : ""; };
    const page = async (id) => { wv._wvPeopleTabOpen(win, { personID: id }); await until(() => q(".wv-pp-main[data-wv-pp-record='" + id + "'] > .wv-pp-bpane") && wv._wvPeopleScopeOf(win, id) !== undefined, "the page of " + id); };
    const open = async () => {
        if (wv._wvPpMapwinClose) wv._wvPpMapwinClose(win);
        await page(ME);
        wv._wvPeoplePtabSet(win, "map");
        await until(() => V() && V().at === win, "the view");
        const v = V();
        Object.assign(v.st, { years: 0, kind: "", most: 60, sel: "", grp: "", q: "", extra: [], left: false });
        v.bar.find.value = "";
        v.map.select("");
        v.draw();
        await drawn("the tab");
        v.words();
        v.controls();
    };
    // The line laid over the map: whole in it, on no name; and on nobody (`free`), where the map has such a place.
    const covers = (what, free = true) => {
        const n = M(".wv-pm-note"), map = V().map, box = map.box.getBoundingClientRect(), b = n.getBoundingClientRect(), link = n.querySelector("button");
        assert.isTrue(seen(n), what + ": what is left out is said");
        assert.isTrue(b.left >= box.left && b.right <= box.right && b.top >= box.top && b.bottom <= box.bottom, what + ": inside the map");
        assert.isAtMost(link.getBoundingClientRect().right, b.right + 0.5, what + ": its button is whole");
        const under = map.state.scene.spots.filter((s) => !s.off && Math.hypot(Math.max(b.left - box.left - s.x, 0, s.x - (b.right - box.left)), Math.max(b.top - box.top - s.y, 0, s.y - (b.bottom - box.top))) < s.r);
        if (free) assert.deepEqual(under.map((s) => s.name), [], what + ": it covers nobody");
        for (const e of MA(".wv-conn-map .wv-conn-name:not([data-hub])")) { const c = e.getBoundingClientRect(); assert.isTrue(c.right < b.left + 5 || b.right < c.left + 5 || c.bottom < b.top + 9 || b.bottom < c.top + 9, what + ": not on " + e.textContent); }
    };
    async function shot(name) {
        const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
        if (!out) return;
        const w = V().at, dir = PathUtils.join(out, "people-map");
        await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles before the picture.
            const bmp = await w.browsingContext.currentWindowGlobal.drawSnapshot(new w.DOMRect(0, 0, w.innerWidth, w.innerHeight), 1.5, "white");
            const cv = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            cv.width = bmp.width; cv.height = bmp.height;
            cv.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, name + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
    }

    before(async function () {
        wv = wvT.plugin();
        lib = wvT.lib();
        for (const m of ["_wvPpMapView", "_wvPpMapPut", "_wvPpMapwinOpen", "_wvPpMapwinClose", "_wvPpMapSwitch", "_wvPeoplePtabSet", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleCacheWrite", "_wvPeopleScopeOf", "_wvPeopleWtProbe", "_wvAftReset"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        // The machine's own pointer touches nothing here: in the middle of a small test screen it lies on a row beside the map, which lights
        // its person again after each drawing, over the one this file points at. Events sent to an element still reach it.
        win.document.documentElement.style.pointerEvents = "none";
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        saved = wv._wvPeopleDB.people.slice();
        try { hadFile = await IOUtils.exists(AFT_PATH()); } catch (e) {}
        if (hadFile) this.skip();   // a real extract in this profile: never overwritten (the runner's fresh profile has none)
        await IOUtils.makeDirectory(PathUtils.parent(AFT_PATH()), { createAncestors: true, ignoreExisting: true });
        await IOUtils.writeUTF8(AFT_PATH(), JSON.stringify(FIXTURE));
        wv._wvAftReset();
        const rec = (id, last, first, lines) => { const r = lib.wvPpNewRecord(id, last, first); r.lines = lines; r.followed = true; r.check = false; return r; };
        const oa = (v) => ({ fact: "openalex", value: v, source: "me", status: "chosen" });
        const db = wv._wvPeopleDB, kept = co(0, 1), [first, last] = kept[0].split(" ");
        db.people.length = 0;
        db.people.push(rec(ME, "Ostrander", "Wilhelmina", [{ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" }, oa("A600100")]),
            rec("p-pm-2", "Brackenbury", "Tobias", [oa("A600200")]), rec("p-pm-3", last, first, [oa("A" + kept[1])]));
        const cache = (id, w) => wv._wvPeopleCacheWrite(id, { v: 1, date: "2026-12-26T12:00:00.000Z", raw: {}, worksCount: w.length, works: w });
        await cache(ME, works());
        await cache("p-pm-2", works().slice(-12, -3));
        await cache("p-pm-3", works().slice(0, 1));
        // Asked again until the window has it; a smaller screen keeps what it can.
        await wvT.waitFor(() => { if (win.innerWidth >= 1300 && win.innerHeight >= 900) return true; win.resizeTo(1500, 1100); return null; }, 3000, 100);
        // The page's lower part whole: the window's own state, for the setting counts only in a window that has none yet, and a
        // file before this one may have left one (people-gtable folds the page and opens it again: a map 34 px high, not drawn).
        wvT.method("_wvPeoplePsplitSet");
        wv._wvPeoplePsplitSet(win, "max");
        await open();
        await until(() => V().built.M.lines.length, "the family, once the extract is read");
        await drawn("with the family");
    });

    after(async function () {
        try { win.document.documentElement.style.pointerEvents = ""; } catch (e) {}
        try { wv._wvPpMapwinClose(win); } catch (e) {}
        for (const p of [PREF, WINPREF, "weavero.people.psplit.state"]) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        if (!hadFile) { try { await IOUtils.remove(AFT_PATH()); } catch (e) {} }
        try { wv._wvAftReset(); } catch (e) {}
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
    });

    it("the family is the backbone: mentor above, students below, their lines always there, in the colors of the papers' map; the others are the nearest, and the numbers are those on the map", async function () {
        await open();
        const v = V(), S = v.map.state.scene, at = (k) => v.map.state.at.get(k);
        assert.deepEqual([MA(".wv-conn-map .wv-conn-seed").map((e) => e.getAttribute("data-wv-refs-kind")), MA(".wv-conn-map .wv-conn-seed-ring").length, MA(".wv-conn-map .wv-conn-hub").length], [["pdf"], 2, 0], "the researcher in the center: their own color and two rings, as a paper there");
        assert.strictEqual(plain(M(".wv-conn-map .wv-conn-name[data-hub]").textContent), "Wilhelmina Ostrander", "the name beside it");
        assert.isEmpty(S.spots.filter((s) => s.shape && s.shape !== "pill"), "people are circles");
        assert.isBelow(at(keyOf("Brackenbury")).y, S.hub.y, "the mentor above");
        assert.isAbove(at(keyOf("Vasquez-Thorne")).y, S.hub.y, "a student below");
        const kinds = (k) => S.kin.filter((t) => t.kind === k).length, lines = (k) => MA(".wv-conn-map .wv-conn-tie[data-kind='" + k + "']");
        assert.deepEqual([kinds("references"), kinds("citing"), kinds("kin")], [1 + 1, 4, 1], "before the center the mentor and the mentor's mentor; after it four students; the number's");
        const dash = (e) => win.getComputedStyle(e).strokeDasharray, color = (e) => win.getComputedStyle(e).stroke;
        assert.deepEqual([lines("references").length, lines("citing").length, lines("together").length], [1, 1, 0], "both drawn at rest, no line of papers");
        assert.strictEqual(dash(lines("references")[0]), "none", "solid");
        assert.notStrictEqual(dash(lines("citing")[0]), "none", "dashed");
        assert.notStrictEqual(color(lines("references")[0]), color(lines("citing")[0]));
        const told = () => MA(".wv-pm-legend [data-row='lines'] .wv-conn-lines").map((e) => plain(e.textContent));
        assert.deepEqual(told(), ["1 mentor", "4 students", "signed together", "+9more students, not drawn"], "the legend counts them");
        assert.deepEqual(MA(".wv-pm-legend > [data-row]").map((e) => [e.dataset.row, plain(e.previousElementSibling.textContent)]), [["color", "Color"], ["size", "Size"], ["distance", "Distance"], ["position", "Position"], ["lines", "Lines"]], "the named lines of the papers' map's");
        assert.isEmpty(MA(".wv-pm-legend button:not(.wv-conn-legend-fold)"), "it explains: nothing to press but what folds it");
        const word = (last) => plain(rowOf(last).querySelector("small").textContent);
        assert.match(word("Brackenbury"), /^mentor ?9 papers together$/);
        assert.match(word("Ashgrove"), /^mentor of Brackenbury/);
        assert.match(word("Vasquez-Thorne"), /^student/);
        assert.notMatch(word("Marlow"), /mentor|student/);
        assert.strictEqual(plain(MA(".wv-conn-pill-text")[0].textContent), "+2", "the mentor's other students, a number");
        const people = v.built.M.people, family = people.filter((p) => p.rel), others = people.length - family.length;
        assert.deepEqual(family.map((p) => p.last).sort(), ["Ashgrove", "Brackenbury", "Okonjo", "Tamsworth", "Vasquez-Thorne", "Yardley"]);
        assert.strictEqual(family.find((p) => p.last === "Brackenbury").n, 9, "the mentor is the co-author too: one mark");
        assert.strictEqual(v.map.state.scene.spots.length, 60 + 6 + 1);
        assert.strictEqual(plain(M(".wv-pm-top > .wv-conn-near").textContent), "Show 60 of " + others + " other co-authors");
        assert.isOk(M(".wv-pm-top > .wv-conn-near + .wv-conn-zoom"), "the cursor, then the zoom, as over the papers' map");
        assert.deepEqual(MA(".wv-pm-tile").map((b) => plain(b.textContent)), ["2", "64"], "kept, and not: as many as the map has");
        assert.strictEqual(MA(".wv-conn-dots[data-wv-refs-kind='pdf']").length >= 1, true, "a kept one is green");
        // The co-authors' list says its order, once, and the map agrees with it.
        assert.deepEqual(MA(".wv-pm-order").map((e) => [plain(e.textContent), e.title]), [["Nearest first", "closer = more papers together, above all by few authors"]]);
        const far = Array.from(M(".wv-pm-order").nextElementSibling.children).map((r) => { const s = at(r.dataset.key), box = v.map.box.getBoundingClientRect(); return Math.hypot((s.x - S.hub.x) / box.width, (s.y - S.hub.y) / box.height); });
        assert.strictEqual(far.length, 60);
        assert.isBelow(Math.max(...far.slice(0, 15)), Math.min(...far.slice(-20)), "the first of the list nearer than its last");
        assert.include(plain(M(".wv-pm-note").textContent), "1 person left out: known by initials that fit several.");
        covers("at first");
        await shot("left-out");
        for (const last of ["Brackenbury", "Ashgrove", ...YOUNG.map((y) => y[0])]) assert.include(v.map.state.names, keyOf(last), last + ", of the family: the name is written");
        // Beside its own mark: no co-author's dot stands nearer to it.
        const kin = new Set(v.built.keys.filter((_k, i) => people[i].rel));
        for (const e of MA(".wv-conn-map .wv-conn-name:not([data-hub])").filter((x) => family.some((p) => p.last === x.textContent))) {
            const b = e.getBoundingClientRect(), box = v.map.box.getBoundingClientRect(), own = v.built.keys[v.built.M.people.findIndex((p) => p.rel && p.last === e.textContent)];
            const gap = (s) => Math.hypot(Math.max(b.left - box.left - s.x, 0, s.x - (b.right - box.left)), Math.max(b.top - box.top - s.y, 0, s.y - (b.bottom - box.top))) - s.r;
            const near = v.map.state.scene.spots.filter((s) => s.key !== own && !kin.has(s.key) && s.shape !== "pill").map(gap);
            assert.isAbove(Math.min(...near), 0, e.textContent + ": no co-author's dot under it");
            assert.isBelow(gap(v.map.state.at.get(own)), Math.min(...near) + 4, e.textContent + ": nearest its own mark");
        }
        assert.includeMembers(S.spots.map((s) => s.name), ["Jing Marr", "Jun Marr"], "two of one initial told apart");
        assert.isAtLeast(MA(".wv-conn-word").length, 2, "groups are named: " + MA(".wv-conn-word").map((e) => plain(e.textContent)).join(" | "));
        const b = v.map.box.getBoundingClientRect(), l = M(".wv-pm-legend").getBoundingClientRect(), t = M(".wv-pm-bar").getBoundingClientRect();
        assert.isTrue(t.bottom <= b.top + 0.5 && l.top >= b.bottom - 0.5, "what changes it above, what it means below");
        await shot("rest");
    });

    it("pointing says it in words at once; a click selects, and the side says all; the same again, or Escape, clears", async function () {
        await open();
        const v = V(), k = keyOf("Brackenbury"), high = v.map.box.clientHeight;
        await atRest();
        point(k);
        await until(() => tip(), "words");
        assert.match(tip(), /^Tobias Brackenbury\n+Mentor of Ostrander \(.*1990.*\)\n+From: Academic Family Tree[^]*9 papers together · 1990–1998/);
        const rows = MA(".wv-conn-box-row").map((r) => [r.dataset.sign, plain(r.children[1].textContent)]);
        assert.deepEqual(rows.map((r) => r[0]), ["references", "citing", "", "together"], "a mentor who has one too; their one source, said once");
        for (const sign of ["references", "citing"]) assert.strictEqual(win.getComputedStyle(M(".wv-conn-box-row[data-sign='" + sign + "'] svg")).stroke, win.getComputedStyle(M(".wv-pm-legend .wv-conn-arrow[data-kind='" + sign + "']")).stroke, "the arrow in the box as the line and the legend: " + sign);
        assert.match(rows[0][1], /^mentor of Ostrander \(.*1990.*\)$/);
        assert.match(rows[1][1], /^student of Ashgrove/);
        assert.strictEqual(rows[3][1], "9 papers together, 1990–1998");
        assert.strictEqual(plain(M(".wv-conn-box-lib").textContent), "in my researchers");
        point("");
        point(k, "click");
        await until(() => card(), "the side");
        assert.strictEqual(v.st.sel, k);
        assert.include(card(), "Tobias Brackenbury");
        assert.include(card(), "Imaginary Institute of Flows");
        assert.deepEqual(MA(".wv-pm-act").map((b) => plain(b.textContent)), ["Open Researcher Page", "Put in the Center", "Add to Seeds"], "one you keep");
        point(k, "click");
        assert.strictEqual(v.st.sel, "", "the same again");
        const m = keyOf("Marlow");
        point(m, "click");
        await until(() => rowOf("Nestrand"), "who signed with them");
        assert.isAbove(v.map.state.lines.length, 1, "their lines, and the center's");
        assert.isOk(M(".wv-conn-map .wv-conn-tie[data-kind='references'][data-pale]") && M(".wv-conn-map .wv-conn-tie[data-kind='together'][data-now]"), "the family's step back, theirs are lit");
        const about = () => MA(".wv-pm-legend [data-row='lines'] .wv-conn-lines").map((e) => plain(e.textContent));
        assert.strictEqual(v.map.box.clientHeight, high, "the map keeps its height, whatever its legend says");
        assert.strictEqual(about()[0], "Marlow, on this map:", "in words under the map");
        assert.match(about()[3], /^\d+ signs? with them$/);
        assert.deepEqual(MA(".wv-pm-act").map((b) => plain(b.textContent)), ["Add to Researchers"], "one you do not");
        await shot("selected");
        press(M(".wv-pm-bar"), "Escape");
        assert.strictEqual(v.st.sel, "", "Escape");
        unfocus();
        point("");
        await until(() => about()[0] === "1 mentor", "the legend as before");
        assert.isOk(rowOf("Brackenbury"), "everybody on the map again");
        const pill = v.map.state.scene.spots.find((s) => s.shape === "pill").key;
        const who = () => /Fennimore, Odile/.test(tip()) && /Halloway, Crispin/.test(tip());
        await atRest();
        point(pill);
        await until(who, "pointing at the number says who");
        v.map.draw(v.map.whole, 0);
        await wvT.sleep(200);   // fixed-wait: that they do not go.
        assert.isTrue(who(), "the same drawn again: its words stay");
        point(pill, "click");
        await until(() => MA(".wv-pm-card > div").length === 2, "a number's names");
        assert.sameMembers(MA(".wv-pm-card > div").map((e) => plain(e.textContent)), ["Fennimore, Odile", "Halloway, Crispin"]);
    });

    // 2026-12-28, GitHub's Windows: the words of before, put back by a drawing that ended between a move of the pointer and its frame, stayed.
    it("a drawing that ends just after the pointer has moved: who it is on now is lit; on nobody, the words go", async function () {
        await open();
        const v = V(), from = keyOf("Brackenbury"), to = keyOf("Marlow"), got = {}, lit = (k) => v.map.state.lit === k && !!tip();
        unfocus();
        // Where it starts from is asked for until it is so: another drawing may still end here.
        const off = () => until(() => { if (tip()) point(""); return !tip(); }, "nothing lit"), on = (k) => until(() => { if (!lit(k)) point(k); return lit(k); }, "words of " + k);
        await off();
        await on(from);
        point(to);
        v.map.settle();
        got.next = !!(await wvT.waitFor(() => (lit(to) ? true : null), 3000, 30));
        await off();
        await on(from);
        point("");
        v.map.settle();
        got.gone = !!(await wvT.waitFor(() => (tip() ? null : true), 3000, 30));
        assert.deepEqual(got, { next: true, gone: true });
    });

    it("\"Add to Researchers\" pressed twice makes one record; one made elsewhere meanwhile is not made again", async function () {
        // Review 12271334-1, I2: people.json had them twice.
        const people = wv._wvPeopleDB.people, n0 = people.length, v = V(), ADD = ".wv-pm-act[data-act='add']";
        const of = (last) => people.filter((r) => r.last === last), side = async (last) => { point(""); point(keyOf(last), "click"); await until(() => M(ADD) && card().includes(last), "beside the map: " + last); };
        try {
            await side("Marlow");
            const b = M(ADD);
            b.click();
            assert.isTrue(b.disabled, "the button says so");
            b.dispatchEvent(new b.ownerDocument.defaultView.MouseEvent("click", { bubbles: true }));
            // The side drawn again in between: another button, the same person.
            v.words();
            const again = M(ADD);
            if (again) { assert.isTrue(again.disabled, "drawn again: still so"); again.dispatchEvent(new again.ownerDocument.defaultView.MouseEvent("click", { bubbles: true })); }
            await until(() => of("Marlow").length && MA(".wv-pm-act").some((x) => plain(x.textContent) === "Open Researcher Page"), "one of the researchers now");
            assert.lengthOf(of("Marlow"), 1, "pressed twice, one record");
            await drawn("with them");
            await side("Quorn");
            const p = v.built.M.people.find((x) => x.last === "Quorn"), r = lib.wvPpNewRecord("p-pm-elsewhere", "Quorn", p.first);
            r.lines = [{ fact: "openalex", value: p.id, source: "me", status: "chosen" }];
            people.push(r);
            M(ADD).click();
            await until(() => MA(".wv-pm-act").some((x) => plain(x.textContent) === "Open Researcher Page"), "the map knows the record");
            assert.deepEqual(of("Quorn").map((x) => x.id), ["p-pm-elsewhere"], "not a second one");
        }
        finally {
            // Broken off after the first press, their record still comes: not left to the cases after this one.
            await wvT.waitFor(() => of("Marlow").length || null, 3000, 30);
            people.splice(n0);
            await wv._wvPeopleSave();
            v.st.sel = "";
            v.map.select("");
            v.draw();
            await drawn("as before");
            v.words();
        }
    });

    it("a number selected, then its mentor gone from the tree: let go, the side says who is on the map; never another mentor's", async function () {
        await open();
        const v = V(), tree = async (edges, until_, what) => {
            await IOUtils.writeUTF8(AFT_PATH(), JSON.stringify({ ...FIXTURE, edges }));
            wv._wvAftReset();
            await until(() => { v.draw(); return !v.busy && !v.map.moving && until_(v.built.M); }, what);
        };
        const pick = () => v.pick(v.map.state.scene.spots.find((s) => s.shape === "pill").key), whose = (M_) => M_.folded.map((f) => M_.people[f.of].last).join();
        try {
            pick();
            assert.strictEqual(MA(".wv-pm-card > div").length, 2, "their names");
            // Another mentor, with a number too, in the place of the first.
            await tree([[901, 903, 1, 1990, 1, ""], [904, 903, 1, 1993, 1, ""], [905, 903, 1, 1996, 1, ""]], (m) => whose(m) === "Ashgrove", "another mentor");
            assert.strictEqual(v.st.sel, "", "another mentor's number is not the one selected");
            assert.isOk(rowOf("Ashgrove"), "who is on the map");
            pick();
            await tree([[901, 903, 1, 1990, 1, ""]], (m) => !m.folded.length && m.lines.length === 1, "no number");
            assert.strictEqual(v.st.sel, "", "gone");
            assert.isOk(rowOf("Ashgrove"), "the side is not empty");
        }
        finally { await tree(FIXTURE.edges, (m) => whose(m) === "Brackenbury", "the tree of before"); }
    });

    it("Alt+Left goes back, but on macOS in the search field, where it moves by a word", async function () {
        await open();
        const Z = /** @type {any} */ (Zotero), mac = Z.isMac, find = M(".wv-pm-find"), taken = (el) => !press(el, "ArrowLeft", { altKey: true });
        try {
            Z.isMac = true;
            assert.isFalse(taken(find), "macOS, in the field");
            assert.isTrue(taken(M(".wv-pm-side")), "macOS, elsewhere");
            Z.isMac = false;
            assert.isTrue(taken(find), "Windows and Linux");
        }
        finally { Z.isMac = mac; }
    });

    it("a group's name: pointing at it says how many and lights them, a click lists them", async function () {
        await open();
        const v = V(), el = MA(".wv-conn-word")[0], key = el.dataset.key, b = el.getBoundingClientRect(), W = v.at;
        const on = (type) => MA(".wv-conn-word").find((e) => e.dataset.key === key).dispatchEvent(new W.MouseEvent(type, { clientX: b.left + 8, clientY: b.top + 8, bubbles: true, cancelable: true, button: 0, detail: 1, view: W }));
        const own = v.map.group(key).keys, lit = () => Array.from(v.map.state.about.lit);
        on("mousemove");
        await until(() => tip().includes(String(own.length)), "how many: " + tip());
        assert.sameMembers(lit(), own);
        on("click");
        await until(() => v.st.sel === key, "selected");
        assert.sameMembers(MA(".wv-pm-row").map((r) => r.dataset.key), own, "the side lists them");
        press(M(".wv-pm-bar"), "Escape");
        assert.strictEqual(v.st.sel, "");
    });

    // MJT 2026-12-27, of the papers' map: "When a topic is selected, I would expect it to behave like a filter, even on the links that appear when
    // hovering, so that only the links inside that topic are shown." The same control does the same here.
    it("a group chosen is a filter: somebody of it pointed at has their lines to the others of it and to the center, their words say what is outside; those outside are ground; Escape goes back step by step", async function () {
        await open();
        const v = V(), W = v.at, state = () => v.map.state, ends = (t) => [t.from, t.to];
        const words = () => MA(".wv-conn-word"), word = (key) => words().find((e) => e.dataset.key === key), press_ = (key) => { const b = word(key).getBoundingClientRect(); word(key).dispatchEvent(new W.MouseEvent("click", { clientX: b.left + 8, clientY: b.top + 8, bubbles: true, cancelable: true, button: 0, detail: 1, view: W })); };
        const linked = (k) => new Set(Array.from(v.map.acts.about(k).lit).filter((x) => x !== k));
        // Somebody linked to some of their group, and to people outside.
        let key = "", own = new Set(), p = "";
        for (const w of words()) {
            key = w.dataset.key;
            own = new Set(v.map.group(key).keys);
            p = Array.from(own).find((k) => { const l = Array.from(linked(k)); return l.some((x) => own.has(x)) && l.some((x) => !own.has(x)); }) || "";
            if (p) break;
        }
        assert.isOk(p, "fixture: linked inside and outside");
        const in_ = (t) => ends(t).every((k) => k === "hub" || own.has(k)), said = (l) => l.map((t) => [t.from, t.to, t.kind].join(" ")).sort(), whole = v.map.acts.about(p).ties, inside = whole.filter(in_), all = Array.from(linked(p)), here = all.filter((k) => own.has(k)).length;
        press_(key);
        assert.strictEqual(v.st.sel, key);
        point("");
        await until(() => state().lit === key && word(key), "the group chosen");
        assert.isTrue(word(key).hasAttribute("data-on") && words().every((e) => e.dataset.key === key || e.hasAttribute("data-pale")), "its name is the chosen one");
        assert.isTrue(state().lines.every(in_), "at rest: no line to anybody outside, the family's neither");
        await shot("group-rest");
        point(p);
        await until(() => state().lit === p && tip(), "pointed at");
        assert.deepEqual(said(state().about.ties), said(inside), "the lines inside the group, and to the center");
        assert.isOk(M(".wv-conn-tie[data-own]"), "drawn");
        assert.isTrue(state().lines.every(in_), "none to anybody outside");
        assert.isTrue(Array.from(state().about.lit).every((k) => own.has(k)), "nobody outside is lit");
        assert.include(tip().replace(/\s+/g, " "), `${here} of their ${all.length} links on the map ${here === 1 ? "is" : "are"} in “${v.group(key).text.replace(/\s+/g, " ")}”`);
        const box = MA(".wv-conn-box-row").map((r) => [r.dataset.sign, plain(r.children[1].textContent)]), last = box[box.length - 1];
        assert.deepEqual([last[0], last[1].startsWith(`${here} of their ${all.length} links on the map`)], ["", true], "in the box: its last row, " + JSON.stringify(box));
        assert.strictEqual(box[box.length - 2][0], "together");
        // The legend counts the lines that are drawn, as the box does: those inside the group.
        const signs = v.map.acts.about(p).ties.filter((t) => t.to !== "hub").length;
        assert.include(plain(M(".wv-pm-legend").textContent), signs === 1 ? "1 signs with them" : signs ? signs + " sign with them" : "nobody signs with them", "the legend");
        await shot("group-point");
        point("");
        await until(() => state().lit === key, "the group again");
        await shot("group-after");
        // Somebody outside is ground: no words, no choice but that of the empty map.
        const hub = state().scene.hub, far = state().scene.spots.find((s) => { const q_ = state().at.get(s.key); return !own.has(s.key) && Array.from(own).every((k) => Math.hypot(state().at.get(k).x - q_.x, state().at.get(k).y - q_.y) > 30) && Math.hypot(hub.x - q_.x, hub.y - q_.y) > 60; });
        assert.isOk(far, "fixture: somebody outside, away from the others");
        point(far.key);
        await wvT.sleep(250);   // fixed-wait: that nothing comes.
        assert.strictEqual(state().lit, key);
        assert.strictEqual(tip(), "");
        // Chosen: the same lines, then back to the group, then to the whole map.
        for (const how of ["key", "press"]) {
            const back = () => { if (how === "key") press(M(".wv-pm-bar"), "Escape"); else point(far.key, "click"); };
            point(p, "click");
            assert.strictEqual(v.st.sel, p, how);
            assert.deepEqual(said(state().about.ties), said(inside), how + ": the same lines stay");
            back();
            assert.strictEqual(v.st.sel, key, how + ": back at the group");
            assert.sameMembers(MA(".wv-pm-row").map((r) => r.dataset.key), Array.from(own), how + ": the side lists it");
            back();
            assert.deepEqual([v.st.sel, v.st.grp], ["", ""], how + ": the whole map");
            point("");
            await until(() => word(key), "its name");
            press_(key);
        }
        // From the list of somebody of it, a person outside: the group goes, all their lines are there.
        point(p, "click");
        const other = all.find((k) => !own.has(k));
        MA(".wv-pm-row").find((r) => r.dataset.key === other)?.click();
        if (v.st.sel !== other) v.pick(other);
        assert.deepEqual([v.st.sel, v.st.grp], [other, ""]);
        assert.isFalse(state().about.ties.every(in_), "whole");
        // Another drawing of the same people keeps the group, and who is chosen in it.
        point("");
        v.pick("");
        await until(() => word(key), "its name");
        press_(key);
        v.pick(p);
        v.last = v.want = null;
        v.draw();
        await drawn("again");
        assert.deepEqual([v.st.sel, v.st.grp], [p, key]);
        v.pick("");
        v.pick("");
        assert.strictEqual(v.st.sel, "");
    });

    it("zoomed as the papers' map: the wheel, the buttons, the keys in the view alone; names stand by their marks; another in the center is whole", async function () {
        await open();
        const v = V(), W = v.at, z = v.map.zoom, box = v.map.box, accel = Zotero.isMac ? { metaKey: true } : { ctrlKey: true }, dot = M(".wv-pm-legend i").style.width;
        const still = (what) => until(() => !v.map.moving, what);
        const s = v.map.state.at.get(keyOf("Marlow")), e0 = box.getBoundingClientRect();
        for (let i = 0; i < 4; i++) box.dispatchEvent(new W.WheelEvent("wheel", { deltaY: -100, deltaMode: 0, clientX: e0.left + s.x, clientY: e0.top + s.y, bubbles: true, cancelable: true }));
        await still("the wheel");
        assert.closeTo(z.view.zoom, 2, 0.01, "four notches: twice as large");
        const now = v.map.state.at.get(keyOf("Marlow"));
        assert.isBelow(Math.hypot(now.x - s.x, now.y - s.y), 2, "what is under the pointer stays there");
        assert.isAtLeast(v.map.state.names.length, 3, "names");
        let least = Infinity;
        for (let i = 0; i < 40; i++) { await wvT.sleep(30); least = Math.min(least, v.map.state.names.length); }   // fixed-wait: the legend grows, the map gets smaller.
        assert.isAtLeast(least, 3, "the names stay, whatever the legend's height does");
        // The list of papers read again: another model, the same papers. Nobody moves, no name goes.
        const spots = () => v.map.state.scene.spots.map((p) => [p.key, Math.round(p.x), Math.round(p.y)].join()).join(" "), stood = spots(), old = v.built;
        v.base = { ...v.base, model: {} };
        v.want = null;
        v.draw();
        least = Infinity;
        await until(() => { least = Math.min(least, v.map.state.names.length); return v.built !== old && !v.busy; }, "drawn again");
        for (let i = 0; i < 12; i++) { least = Math.min(least, v.map.moving ? 0 : v.map.state.names.length); await wvT.sleep(30); }   // fixed-wait: a way of 300 ms would be seen.
        assert.isAtLeast(least, 3, "the same papers read again: the names stay");
        assert.strictEqual(spots(), stood, "and everybody where they were");
        for (const el of MA(".wv-conn-map svg .wv-conn-name:not([data-hub])")) {
            const b = el.getBoundingClientRect(), keys = v.map.state.names.filter((k) => v.map.state.at.get(k).name === el.textContent), d = keys.map((k) => v.map.state.at.get(k));
            const gap = Math.min(...d.map((p) => Math.hypot(Math.max(b.left - e0.left - p.x, 0, p.x - (b.right - e0.left)), Math.max(b.top - e0.top - p.y, 0, p.y - (b.bottom - e0.top))) - p.r));
            assert.isBelow(gap, 32, el.textContent + ": by its mark on the screen");
        }
        assert.isAbove(parseFloat(M(".wv-pm-legend i").style.width), parseFloat(dot) - 0.01, "the legend's dots as the map's");
        await shot("zoomed");
        const was = z.view.zoom, out = new W.KeyboardEvent("keydown", { key: "-", bubbles: true, cancelable: true, ...accel });
        q(".wv-pp-ptab").dispatchEvent(out);
        assert.isFalse(out.defaultPrevented, "outside the view the keys are Zotero's");
        assert.strictEqual(z.view.zoom, was);
        press(M(".wv-pm-side"), "0", accel);
        await still("whole");
        assert.strictEqual(z.view.zoom, 1);
        // All of it in sight: a drag moves it too, Fit puts it back.
        const mouse = (type, x, y, more = {}) => { const e = box.getBoundingClientRect(); box.dispatchEvent(new W.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: e.left + x, clientY: e.top + y, ...more })); }, at = () => v.map.state.at.get(keyOf("Marlow")), a = { ...at() };
        mouse("mousedown", 20, 20, { buttons: 1 }); mouse("mousemove", 60, 35, { buttons: 1 }); mouse("mouseup", 60, 35); mouse("click", 60, 35, { detail: 1 });
        await still("moved");
        assert.isBelow(Math.hypot(at().x - a.x - 40, at().y - a.y - 15), 1.5, "whole, and moved");
        assert.isFalse(M(".wv-conn-zoom > [data-act='fit']").disabled);
        M(".wv-conn-zoom > [data-act='fit']").click();
        await still("put back");
        assert.isBelow(Math.hypot(at().x - a.x, at().y - a.y), 0.1, "put back");
        M(".wv-conn-zoom > [data-act='in']").click();
        await still("the button");
        assert.closeTo(z.view.zoom, 1.5, 0.01);
        await page("p-pm-2");
        await until(() => v.rec.id === "p-pm-2" && !v.busy && !v.map.moving && v.map.state.scene.place === "p-pm-2", "another in the center");
        assert.strictEqual(z.view.zoom, 1, "the whole map");
    });

    it("\"Show Them\" lists as many papers as the map says, also for some years", async function () {
        const listed = () => { const p = wv._wvPeopleWtProbe(win); return p ? p.ids.length : 0; };
        for (const years of [0, 20]) {
            await open();
            V().st.years = years;
            V().draw();
            // Words and a filter left in the Publications.
            await until(() => q("[data-wv-pp-wsearch]"), "the Publications drawn");
            const field = q("[data-wv-pp-wsearch]"), wk = wv._wvPeopleViewOf(win).wk;
            field.value = "nothing has these words";
            field.dispatchEvent(new win.Event("command"));
            wk.inc.decade = ["1800"];
            assert.strictEqual(wk.q, "nothing has these words");
            await until(() => !V().busy && V().built, "the years");
            const p = V().built.M.people.find((x) => x.last === "Belnestrand" && !x.rel) || V().built.M.people.filter((x) => !x.rel)[0], n = p.n;
            assert.isAbove(n, 0);
            V().pick(keyOf(p.last));
            assert.include(card(), n === 1 ? "1 paper together" : n + " papers together");
            M(".wv-pm-card .wv-pm-link").click();
            await until(() => shown() === "works" && listed() === n, years + ": the list on " + n + " (" + listed() + ")");
            assert.strictEqual(q("[data-wv-pp-wsearch]").value, "", "no words left in the field");
            wv._wvPeopleWfClear(win, "coauthor", "year");
        }
    });

    it("what is chosen stands in one line over the map: the color, the group, the years, each with its own \u00d7, then Clear; nothing else moves", async function () {
        await open();
        const v = V(), line = () => M(".wv-pm-chosen"), chips = () => MA(".wv-pm-chosen .wv-filter-chip").map((c) => c.dataset.wvSaid), x = (key) => M(".wv-pm-chosen .wv-filter-chip[data-wv-said='" + key + "'] > .wv-chip-remove");
        const rest = async (what) => until(() => !v.busy && !v.map.moving, what), where = () => [".wv-conn-near > input", ".wv-conn-zoom", ".wv-conn-map"].map((q_) => { const b = M(q_).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round).join(); }).join(" ");
        await rest("at first");
        assert.strictEqual(line().children.length, 0, "nothing chosen, nothing said");
        const at = where(), high = line().offsetHeight, group = "grp:" + Array.from(v.built.names.keys())[0], words = v.map.state.scene.words.find((w) => w.key === group).text;
        const all = async () => {
            if (v.st.kind !== "ring") M(".wv-pm-tile[data-kind='ring']").click();
            v.st.years = 20; v.draw(); v.controls();
            await rest("the color and the years");
            if (!v.st.grp) v.pick("grp:" + Array.from(v.built.names.keys())[0]);
            await until(() => chips().length === 3, "three things");
        };
        v.pick(group);
        assert.deepEqual(chips(), ["group"]);
        assert.include(line().textContent, words, "in its words on the map");
        x("group").click();
        assert.deepEqual([v.st.grp, v.st.sel, line().children.length], ["", "", 0], "let go of");
        v.pick(group);
        v.pick(group);
        assert.strictEqual(line().children.length, 0, "pressed again on the map: the same");
        await all();
        assert.deepEqual(chips(), ["kind", "group", "years"], "the color, the group, the years");
        assert.strictEqual(M(".wv-pm-chosen .wv-pm-mark").dataset.wvRefsKind, "web", "the color by its dot");
        for (const c of MA(".wv-pm-chosen .wv-filter-chip")) assert.isAtMost(Math.abs(c.getBoundingClientRect().right - c.querySelector(".wv-chip-remove").getBoundingClientRect().right), 2, c.dataset.wvSaid + ": it ends after its \u00d7");
        assert.strictEqual(where(), at, "the slider, the zoom and the map stand where they were");
        assert.strictEqual(line().offsetHeight, high);
        assert.isTrue(M(".wv-pm-note").hidden, "with these years nobody is left out: the line over the map goes, and the map stays");
        await shot("chosen");
        x("kind").focus();
        x("kind").click();
        await rest("no color");
        assert.strictEqual(v.st.kind, "");
        assert.strictEqual(M(".wv-pm-tile[data-kind='ring']").getAttribute("aria-pressed"), "false", "its tile too");
        assert.isTrue(line().contains(doc.activeElement), "the focus stays in the line");
        x("years").click();
        await rest("all years");
        assert.strictEqual(v.st.years, 0);
        await all();
        M(".wv-pm-chosen .wv-chosen-clear").focus();
        M(".wv-pm-chosen .wv-chosen-clear").click();
        await rest("cleared");
        assert.deepEqual([v.st.kind, v.st.grp, v.st.sel, v.st.years, line().children.length], ["", "", "", 0, 0], "all three");
        assert.isTrue(M(".wv-pm-find").contains(doc.activeElement), "the focus goes to the search");
        assert.strictEqual(where(), at);
        // Narrow: what does not fit is a number, and nothing goes over the edge.
        const page_ = () => M(".wv-pm").parentElement, was = page_().style.maxWidth;
        try {
            await until(() => { page_().style.maxWidth = "420px"; return M(".wv-pm").clientWidth <= 420 && !v.busy; }, "narrow");
            await all();
            const b = line().getBoundingClientRect(), c = M(".wv-pm-chosen .wv-chosen-clear").getBoundingClientRect(), t = M(".wv-pm-top").getBoundingClientRect(), n = M(".wv-conn-near").getBoundingClientRect(), z = M(".wv-conn-zoom").getBoundingClientRect();
            assert.isBelow(Math.abs(n.top + n.bottom - z.top - z.bottom) / 2, 3, "the zoom stays beside the slider");
            assert.isTrue(b.bottom <= t.top + 1 || b.right <= t.left + 1, "the line over them, or beside them");
            assert.isAtMost(c.right, b.right + 1, "Clear is whole");
            assert.isAtMost(b.right, t.right + 1);
            const tall = M(".wv-pm-over").offsetHeight;
            M(".wv-pm-chosen .wv-chosen-clear").click();
            await rest("nothing chosen, narrow");
            assert.strictEqual(M(".wv-pm-over").offsetHeight, tall, "as high with nothing chosen");
            await all();
            await shot("chosen-narrow");
        }
        finally { page_().style.maxWidth = was; Object.assign(v.st, { kind: "", years: 0, grp: "", sel: "" }); v.map.select(""); v.draw(); v.controls(); }
        await rest("wide again");
    });

    it("the choices: kept or not, the years, more people, a search that puts someone on the map, those left out", async function () {
        await open();
        const v = V(), others = () => v.built.shown.filter((i) => !v.built.M.people[i].rel).length;
        const steady = async (what) => { await until(() => v.busy || true, what); await until(() => !v.busy && !v.map.moving, what); };
        M(".wv-pm-tile[data-kind='kept']").click();
        await until(() => others() === 1, "only those you keep");
        assert.strictEqual(M(".wv-pm-tile[data-kind='kept']").getAttribute("aria-pressed"), "true");
        assert.strictEqual(v.map.state.scene.kin.length, 7, "the family stays");
        M(".wv-pm-tile[data-kind='kept']").click();
        await until(() => others() === 60, "everybody again");
        await steady("rest");
        const total = v.built.M.others;
        const slide = M(".wv-conn-near > input"), says = () => plain(M(".wv-conn-near").textContent), to = (t) => { slide.value = String(t); slide.dispatchEvent(new win.Event("input", { bubbles: true })); };
        to(1000);
        assert.strictEqual(says(), "Show " + total + " of " + total + " other co-authors", "the number at once");
        await until(() => others() === total, "all of them");
        await steady("rest");
        to(0);
        assert.match(says(), /^Show 10 of /);
        await until(() => others() === 10 && v.map.state.scene.kin.length === 7, "ten, and the family");
        slide.focus();
        press(slide, "ArrowRight");
        await until(() => others() === 20, "ten more by the keyboard");
        assert.strictEqual(doc.activeElement, slide, "it keeps the keyboard");
        await steady("rest");
        v.st.most = 10; v.draw();
        await until(() => others() === 10, "few");
        await steady("rest");
        const out = v.built.M.people.find((_p, i) => !v.built.shown.includes(i));
        const find = M(".wv-pm-find");
        find.value = out.last.toUpperCase();
        find.dispatchEvent(new win.Event("input", { bubbles: true }));
        press(find, "Enter");
        await until(() => v.built.place.has(keyOf(out.last)) && v.st.sel && card().includes(out.last), "found, on the map, selected");
        press(find, "Escape");
        press(find, "Escape");
        assert.strictEqual(find.value, "", "the search over");
        M(".wv-pm-note .wv-pm-link").focus();
        M(".wv-pm-note .wv-pm-link").click();
        assert.strictEqual(v.st.sel, "", "the map under it is not pressed");
        assert.strictEqual(doc.activeElement, M(".wv-pm-note .wv-pm-link"), "the focus stays on it");
        assert.include(plain(M(".wv-pm-card").textContent), "Marr, J.");
        assert.strictEqual(plain(M(".wv-pm-note .wv-pm-link").textContent), "Hide Their Names");
    });

    it("the keyboard: one stop for the list, the arrows go through it and light the map, Enter selects, Escape comes back to the row", async function () {
        await open();
        const rows = () => MA(".wv-pm-row"), box = rows()[0].parentElement;
        assert.strictEqual(Array.from(box.children).filter((r) => r.tabIndex === 0).length, 1);
        rows()[0].focus();
        press(rows()[0], "ArrowDown");
        assert.strictEqual(doc.activeElement, rows()[1]);
        const key = rows()[1].dataset.key;
        // A window that is not the active one gets no focus event.
        if (!doc.hasFocus()) rows()[1].dispatchEvent(new win.FocusEvent("focus"));
        await until(() => V().map.state.lit === key, "lit on the map");
        V().words();
        assert.strictEqual(doc.activeElement.dataset.key, key, "the list drawn again: on the same person");
        assert.deepEqual(Array.from(rows()[1].parentElement.children).filter((r) => r.tabIndex === 0).map((r) => r.dataset.key), [key], "one stop, there");
        rows()[1].click();   // Enter on a button is its click.
        assert.strictEqual(V().st.sel, key);
        assert.strictEqual(doc.activeElement, M(".wv-pm-card > h3"), "the focus goes with it");
        press(doc.activeElement, "Escape");
        assert.strictEqual(doc.activeElement.dataset.key, key, "back on the row");
        for (const e of MA(".wv-pm-bar button, .wv-pm-bar search-textbox")) assert.isOk(e.getAttribute("aria-label") || e.textContent, "a name for each control");
    });

    it("the right-click's menu is plain; \"Put in the Center\" keeps the tab, Back returns; the page is the map's researcher", async function () {
        await open();
        const k = keyOf("Brackenbury");
        V().menu(k, V().root, 0, 0);
        await until(() => doc.getElementById("wv-pm-menu"), "the menu");
        const pop = doc.getElementById("wv-pm-menu");
        assert.deepEqual(Array.from(pop.children).map((e) => plain(e.getAttribute("label"))), ["Open Researcher Page", "Put in the Center", "Add to Seeds", "Show the 9 Papers They Signed Together", "Copy Name"]);
        pop.hidePopup();
        V().acts(k).find((a) => a.id === "center").run();
        await until(() => q(".wv-pp-main[data-wv-pp-record='p-pm-2']") && shown() === "map" && V().rec.id === "p-pm-2", "their page, on the same tab");
        await drawn("the mentor's map");
        assert.strictEqual(V().map.state.scene.name, "Tobias Brackenbury");
        assert.isFalse(M(".wv-pm-nav").disabled);
        M(".wv-pm-nav").click();
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + ME + "']") && V().rec.id === ME, "Back");
        await drawn("back");
        V().acts(keyOf("Brackenbury")).find((a) => a.id === "page").run();
        await until(() => q(".wv-pp-main[data-wv-pp-record='p-pm-2']") && shown() === "works", "their page on the Publications");
    });

    it("a window of its own: the tab says so, one state in both, it follows the page, and comes back", async function () {
        await open();
        V().st.years = 20;
        q(".wv-pp-bpane .wv-pp-popbtn[data-wv-pp-popof='map']").click();
        await until(() => V() && V().at !== win, "in its window");
        await drawn("the window");
        assert.strictEqual(V().st.years, 20, "what was chosen went with it");
        assert.strictEqual(plain(V().at.document.title), "Wilhelmina Ostrander — Connections");
        const find = V().barEl.querySelector(".wv-pm-find");
        assert.isTrue(!!find.inputField && seen(find.inputField) && !!find.inputField.placeholder, "a search field with its hint, not an empty box");
        assert.strictEqual(shown(), "works", "the page shows another tab");
        wv._wvPeoplePtabSet(win, "map");
        assert.isTrue(seen(q(".wv-pp-mappane > .wv-pp-pophold")), "the tab says where it is");
        await shot("window");
        await page("p-pm-2");
        await until(() => V().rec.id === "p-pm-2", "it follows the page");
        await page(ME);
        const w = V().at;
        w.document.querySelector(".wv-pp-popbtn[data-wv-pp-pop='back']").click();
        await until(() => w.closed && V() && V().at === win && shown() === "map", "back in the page");
        await drawn("the page");
        assert.strictEqual(V().st.years, 20);
        assert.isOk(Zotero.Prefs.get(WINPREF), "its place kept");
    });

    it("those left out: their line keeps its place while the map zooms and is dragged, and has one on nobody again when it stands still", async function () {
        await open();
        const v = V(), box = v.map.box, W = v.at, b = box.getBoundingClientRect(), note = M(".wv-pm-note"), where = () => note.style.left + " " + note.style.top, view = () => JSON.stringify(v.map.zoom.view);
        const frame = () => new Promise((ok) => W.requestAnimationFrame(() => W.setTimeout(ok, 0))), still = () => until(() => !v.busy && !v.map.moving, "it stands still");
        const mouse = (to, type, x, y, buttons) => to.dispatchEvent(new W.MouseEvent(type, { clientX: b.left + x, clientY: b.top + y, bubbles: true, cancelable: true, button: 0, buttons, view: W }));
        await still();
        const at = where(), seen_ = new Set([view()]), told = [];
        const step = async (what, run) => { run(); await frame(); await frame(); seen_.add(view()); if (v.map.zoom.busy) told.push(what + " " + where()); };
        try {
            for (let i = 0; i < 6; i++) await step("wheel", () => box.dispatchEvent(new W.WheelEvent("wheel", { deltaY: -100, deltaMode: 0, clientX: b.left + b.width / 2, clientY: b.top + 40, bubbles: true, cancelable: true })));
            await still();
            covers("zoomed");
            const zoomed = where();
            // Dragged until somebody stands where the line is: the nearest one under it.
            const n = note.getBoundingClientRect(), mid = { x: n.left - b.left + n.width / 2, y: n.top - b.top + n.height / 2 }, under = v.map.state.scene.spots.filter((s) => !s.off && s.y > mid.y + 30 && s.shape !== "pill").sort((a, c) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(c.x - mid.x, c.y - mid.y))[0];
            const from = { x: b.width / 2, y: b.height * 0.7 }, by = { x: mid.x - under.x, y: mid.y - under.y };
            mouse(box, "mousedown", from.x, from.y, 1);
            for (let i = 1; i < 9; i++) await step("drag", () => mouse(W, "mousemove", from.x + by.x * i / 8, from.y + by.y * i / 8, 1));
            const now = v.map.state.at.get(under.key);
            assert.isBelow(Math.hypot(now.x - mid.x, now.y - mid.y), 4, under.name + " is where the line is");
            mouse(W, "mouseup", from.x + by.x, from.y + by.y, 0);
            assert.isAtLeast(seen_.size, 10, "the map did move");
            assert.isAtLeast(told.length, 10, "looked at while it moved");
            assert.deepEqual(told.filter((t) => t !== "wheel " + at && t !== "drag " + zoomed), [], "it stays at " + at + ", then at " + zoomed);
            await still();
            assert.notStrictEqual(where(), zoomed, "it has another place at rest");
            covers("dragged");
        }
        finally { mouse(W, "mouseup", 0, 0, 0); v.map.zoom.go({ zoom: 1, x: 0, y: 0 }); await still(); }
    });

    it("narrow, at 200 % text and from right to left: nothing past its edges, every name whole on the map", async function () {
        await open();
        const was = Zotero.Prefs.get("fontSize");
        const fits = (what) => {
            const r = V().root.getBoundingClientRect();
            for (const s of [".wv-pm-bar", ".wv-pm-legend", ".wv-pm-side", ".wv-pm-left"]) { const e = M(s); if (seen(e)) assert.isAtMost(e.scrollWidth, e.clientWidth + 1, what + ": " + s); }
            for (const e of MA(".wv-pm-bar .wv-pp-tbrow > *, .wv-pm-legend span").filter(seen)) { const b = e.getBoundingClientRect(); assert.isTrue(b.left >= r.left - 0.5 && b.right <= r.right + 0.5, what + ": " + e.className + " " + plain(e.textContent)); }
            const box = V().map.box;
            covers(what, false);
            assert.isTrue(box.clientHeight > 90, what + ": room for the map, " + box.clientHeight);
        };
        try {
            fits("wide");
            for (const px of [900, 640, 420]) {
                wvT.pageWidth(win, px);
                await wvT.sleep(400);   // fixed-wait: the new width, and the map in it.
                await drawn(px + "");
                fits(px + "");
                if (px === 640) { V().pick(keyOf("Brackenbury")); assert.isTrue(seen(M(".wv-pm-side")), "the side over the map's lower part"); await shot("narrow"); V().pick(""); assert.isFalse(seen(M(".wv-pm-side")), "and gone"); }
            }
            wvT.pageWidth(win, 0);
            Zotero.Prefs.set("fontSize", "2");
            await wvT.sleep(600);   // fixed-wait: the page at its new text size.
            await drawn("200 %");
            fits("200 %");
            for (const l of Array.from(root().querySelectorAll(".wv-pp-ptab > .wv-pp-ptablab")).filter(seen)) {
                // Known on macOS, where Zotero holds every button at 25 px (its _button.scss): 3 px over it and 4 under (GitHub, 2026-12-28), to repair after beta.4.
                const t = l.parentElement.getBoundingClientRect(), b = l.getBoundingClientRect(), over = Zotero.isMac ? 5 : 0.5;
                assert.isTrue(b.top >= t.top - over && b.bottom <= t.bottom + over, plain(l.textContent) + ": the tab holds its whole name, " + [b.top, b.bottom, t.top, t.bottom].map((n) => Math.round(n)).join(" "));
            }
            const names = MA(".wv-conn-map svg .wv-conn-name"), at = names.map((e) => e.getBoundingClientRect()), box = V().map.box.getBoundingClientRect();
            assert.closeTo(parseFloat(win.getComputedStyle(names[0]).fontSize), 22, 0.1, "the map's names grow with the text");
            at.forEach((b, i) => {
                assert.isTrue(b.left >= box.left - 1 && b.right <= box.right + 1 && b.top >= box.top - 4 && b.bottom <= box.bottom + 4, names[i].textContent + ": whole");
                // A name's rectangle holds its edge in the map's color too, 1.5 px on each side: 3 between two names.
                at.slice(i + 1).forEach((c, j) => assert.isTrue(b.right < c.left + 5 || c.right < b.left + 5 || b.bottom < c.top + 9 || c.bottom < b.top + 9, names[i].textContent + " on " + names[i + 1 + j].textContent));
            });
            const high = [V().root, V().map.box, M(".wv-pm-legend")].map((e) => Math.round(e.getBoundingClientRect().height)).join(", ");
            Zotero.debug("[wv-test] map at 200 %, high: the tab, the map, the legend " + high);
            assert.include(names.map((e) => e.textContent), "Brackenbury", "the mentor's still written, " + high);
            await shot("text200");
            Zotero.Prefs.set("fontSize", was === undefined ? "1.00" : was);
            root().setAttribute("dir", "rtl");
            await wvT.sleep(400);   // fixed-wait: the page the other way round.
            await drawn("right to left");
            fits("right to left");
            const left = V().map.box.getBoundingClientRect().left, bra = MA(".wv-conn-map .wv-conn-name").find((e) => e.textContent === "Brackenbury");
            // Where its first letter begins, not its rectangle: that holds the name's edge and what the system adds around its letters
            // (4.4 px on GitHub's Mac, 2026-12-28).
            const start = bra.getStartPositionOfChar(0).matrixTransform(bra.getScreenCTM()).x;
            assert.closeTo(start, left + Number(bra.getAttribute("x")), 1, "a name starts where it was placed; its rectangle at " + bra.getBoundingClientRect().left);
            assert.isBelow(M(".wv-pm-side").getBoundingClientRect().left, V().map.box.getBoundingClientRect().left, "the side on the left");
            await shot("rtl");
        }
        finally {
            wvT.pageWidth(win, 0);
            if (was === undefined) Zotero.Prefs.clear("fontSize"); else Zotero.Prefs.set("fontSize", was);
            if (root()) root().removeAttribute("dir");
        }
    });

    it("its tools are on the line of the tabs: beside them or under them, never past the edges; the two tiles, Back, Forward and the years stay; how many are drawn is always read over the map", async function () {
        await open();
        const line = () => q(".wv-pp-bpane > .wv-pp-sectitle"), labs = Array.from(root().querySelectorAll(".wv-pp-bpane .wv-pp-ptablab")), was = labs.map((e) => e.textContent), R = (e) => e.getBoundingClientRect();
        const NAMES = { en: was, de: ["Veröffentlichungen", "Akademischer Stammbaum", "Verbindungen", "Förderungen"] }, told = [];
        assert.lengthOf(labs, 4);
        const kept = () => M(".wv-pm-tile[data-kind='kept']"), ring = () => M(".wv-pm-tile[data-kind='ring']");
        try {
            for (const lang of ["en", "de"]) for (const px of [1440, 1200, 1000, 850, 700, 560]) {
                labs.forEach((e, i) => { e.textContent = NAMES[lang][i]; });
                wvT.pageWidth(win, px);
                for (const kind of ["", "ring"]) {
                    V().st.kind = kind; V().draw();
                    await wvT.sleep(400);   // fixed-wait: the new width, the tools' fit in it, the map after them.
                    await drawn(px + "");
                    const what = lang + " " + px + (kind ? " chosen" : ""), bar = V().barEl, on = bar.parentElement === line(), tabs = R(q(".wv-pp-bpane .wv-pp-ptabs")), pane = R(q(".wv-pp-bpane")), near = M(".wv-conn-near"), find = M(".wv-pm-find"), mag = M("[data-wv-pp-tfind]");
                    told.push(what + ": " + (on ? "line" : "under") + (seen(find) ? " field" : " mag") + (seen(kept()) ? " kept" : "") + (seen(ring()) ? " ring" : ""));
                    for (const e of MA(".wv-pm-nav, .wv-pm-choice")) assert.isTrue(seen(e), what + ": " + e.className + " stays");
                    assert.isTrue(seen(find) !== seen(mag), what + ": the search, or its magnifier");
                    assert.isTrue(seen(kept()) && seen(ring()), what + ": both tiles, which nothing else replaces");
                    if (kind) assert.strictEqual(ring().getAttribute("aria-pressed"), "true", what + ": the filter that is on");
                    for (const e of [...MA(".wv-pm-bar .wv-pp-tbrow > *"), near].filter(seen)) {
                        const b = R(e);
                        assert.isTrue(b.left >= pane.left - 0.5 && b.right <= pane.right + 0.5, what + ": inside the page, " + e.className);
                        assert.isTrue(b.left >= tabs.right - 0.5 || b.top >= tabs.bottom - 0.5, what + ": not over the tabs, " + e.className);
                        assert.isAtMost(b.bottom, R(V().map.box).top + 0.5, what + ": not over the map, " + e.className);
                    }
                    const mids = MA(".wv-pm-bar .wv-pp-tbrow > *").filter(seen).map((e) => (R(e).top + R(e).bottom) / 2);
                    assert.isAtMost(Math.max(...mids) - Math.min(...mids), 4, what + ": the tools on one row");
                    assert.match(seen(near) ? plain(near.textContent) : "", /\d+ of \d+/, what + ": how many are drawn");
                    if (!kind) await shot("line-" + lang + "-" + px); else V().st.kind = "";
                }
            }
            Zotero.debug("[wv-test] map line: " + told.join("; "));
            assert.isTrue(told.some((t) => /: line/.test(t)), told.join("; "));
            // One set of tools whatever draws the page again.
            wv._wvPeopleTabRender(win);
            await drawn("again");
            assert.lengthOf(root().querySelectorAll(".wv-pm-bar"), 1);
            assert.lengthOf(V().barEl.querySelectorAll("[data-wv-pp-tfind]"), 1, "one magnifier");
            wv._wvPeoplePtabSet(win, "grants");
            assert.isFalse(seen(V().barEl), "another tab: not its tools");
        }
        finally { labs.forEach((e, i) => { e.textContent = was[i]; }); wvT.pageWidth(win, 0); const v = V(); if (v) v.st.kind = ""; }
    });

    it("another researcher chosen while a map is being computed, their papers not read yet: the one before is not drawn around their name", async function () {
        await open();
        const v = V(), view = wv._wvPeopleViewOf(win), scope = wv._wvPeopleScopeOf, other = "p-pm-2";
        wv._wvPeopleScopeOf = function (...a) { return a[1] === other ? undefined : scope.apply(this, a); };
        try {
            v.st.most = 40;
            v.draw();
            assert.isTrue(v.busy, "fixture: the first one's map is being computed");
            view.sel = other;
            v.draw();
            await until(() => !v.busy, "nothing computed any more");
            await wvT.sleep(300);   // fixed-wait: nothing may be drawn.
            assert.isNull(v.built, "nobody on the map yet");
            const S = v.map.state.scene;
            assert.include(S.name, "Brackenbury");
            assert.deepEqual([S.empty, S.spots.length], ["wait", 0]);
        }
        finally { delete wv._wvPeopleScopeOf; view.sel = ME; }
        // Their page as the user opens it: it reads the papers, and the map follows.
        await page(other);
        await until(() => v.rec.id === other, "the map is theirs");
        await drawn("once their papers are read");
        assert.include(v.map.state.scene.name, "Brackenbury");
        await open();
    });

    // peoplefix357 (P12): the map was not computed again for another form of a name, by which it tells who has a page.
    it("another form of a name added while the map is open: the co-author of that name is in Researchers now", async function () {
        await open();
        const of = () => { const b = V().built, i = b.M.people.findIndex((p) => p.last === "Marr" && p.first === "Jing"); return i < 0 ? null : b.kept[i]; };
        assert.strictEqual(of(), "", "nobody's yet");
        const r = wv._wvPeopleGetRec("p-pm-3"), lines = r.lines.slice();
        try {
            r.lines.push({ fact: "name.other", value: "Jing Marr", source: "me", status: "chosen" });
            r.modified = "2026-12-27T10:00:00.000Z";
            V().draw();
            await until(() => of() === "p-pm-3", "theirs, the map still open");
        }
        finally {
            r.lines = lines;
            r.modified = "2026-12-27T10:00:01.000Z";
            V().draw();
            await until(() => of() === "", "as before");
        }
    });

    it("nobody's family known: it says so, co-authors only; switched off: no tab, the Publications show, and the tab row's name for a screen reader is without it", async function () {
        const rowName = () => q(".wv-pp-bpane > .wv-pp-sectitle > [role='tablist']").getAttribute("aria-label");
        await page("p-pm-3");
        wv._wvPeoplePtabSet(win, "map");
        await until(() => V() && V().rec && V().rec.id === "p-pm-3" && V().built, "their map");
        assert.match(plain(M(".wv-pm-note").textContent), /No mentor or student of .+ is known: co-authors only\./);
        const v = V(), stop = v.stop;
        let stopped = 0;
        v.stop = () => { stopped++; stop.call(v); };
        try {
            Zotero.Prefs.set(PREF, false);
            await until(() => !tabOf("map") && shown() === "works", "no tab");
            assert.deepEqual([stopped, V() === null], [1, true], "the map in the page stops too");
            assert.strictEqual(rowName(), "Publications, family tree and grants");
        }
        finally { Zotero.Prefs.clear(PREF); }
        await until(() => tabOf("map"), "the tab again");
        assert.strictEqual(rowName(), "Publications, family tree, connections and grants");
        // In each language, the Connections named only with their tab.
        for (const loc of ["en-US", "de", "es-ES", "fr-FR", "it-IT", "zh-CN"]) {
            const say = (id, args) => new win.Localization(["weavero.ftl"], true, undefined, [loc]).formatValueSync(id, args).toLowerCase();
            const name = say("weavero-people-sec-map"), id = "weavero-people-ptabs-label";
            assert.deepEqual([say(id, { map: "yes" }).includes(name), say(id, { map: "no" }).includes(name)], [true, false], loc + ": " + say(id, { map: "yes" }));
        }
    });

    // On in every build since 1.4.0 (MJT 2026-12-31 06:32); in its betas alone before (MJT 2026-12-27 23:42).
    it("a release and a beta show it to who never touched the setting; switched off by hand it stays off, switched on again it stays on", async function () {
        const as = (v) => wv._wvRegisterTableDefaults(v), there = (what) => until(() => tabOf("map"), what), gone = (what) => until(() => q(".wv-pp-bpane .wv-pp-ptab") && !tabOf("map"), what);
        Zotero.Prefs.clear(PREF);
        await page(ME);
        wv._wvPeoplePtabSet(win, "works");   // the cases before chose the map
        try {
            as("1.4.0");
            await there("a release: the tab");
            as("1.4.0-beta.4");
            assert.isTrue(wv._wvPpMapOn(), "on in a beta");
            await there("a beta: the tab");
            assert.notStrictEqual(shown(), "map", "it does not put itself in front");
            Zotero.Prefs.set(PREF, false);
            await gone("switched off in a beta");
            as("1.4.0-beta.5");
            assert.isFalse(wv._wvPpMapOn(), "still off in the next beta");
            as("1.4.0");
            assert.isFalse(wv._wvPpMapOn(), "still off in the release");
            await gone("no tab in the release");
            Zotero.Prefs.set(PREF, true);
            await there("switched on again in a release");
            as("1.4.1");
            assert.isTrue(wv._wvPpMapOn(), "still on in the next one");
        }
        finally { Zotero.Prefs.clear(PREF); wv._wvRegisterTableDefaults(); }
        await there("this build's own default");
    });

    it("shown, it asks nothing online; Researchers switched off, nothing of it is left", async function () {
        const asked = [], obs = { observe: (s) => { try { const u = s.QueryInterface(Ci.nsIHttpChannel).URI; if (!/^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(u.host)) asked.push(u.host); } catch (e) {} } };
        wv._wvPeopleTabClose(win);
        Services.obs.addObserver(obs, "http-on-modify-request");
        try {
            await open();
            await page("p-pm-3");
            wv._wvPeoplePtabSet(win, "map");
            await until(() => V() && V().rec && V().rec.id === "p-pm-3" && V().built, "another's map");
            await wvT.sleep(2000);   // fixed-wait: nothing is to happen
        }
        finally { Services.obs.removeObserver(obs, "http-on-modify-request"); }
        assert.deepEqual(asked, [], "no request");
        await open();
        q(".wv-pp-bpane .wv-pp-popbtn[data-wv-pp-popof='map']").click();
        await until(() => V() && V().at !== win, "in its window");
        const w = V().at;
        try {
            Zotero.Prefs.set("weavero.enablePeople", false);
            await until(() => w.closed && !root() && !V() && !doc.getElementById("wv-pp-map-button"), "no page, no window, no button");
        }
        finally { Zotero.Prefs.clear("weavero.enablePeople"); }
    });
});
