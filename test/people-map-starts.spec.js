/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The map of people based on a whole library, on one researcher, or on several (peopleall352; MJT 2026-12-26 23:08: "either with the
// whole library, or from a seed of a single researcher, or multiple researchers"). Invented people and papers.
describe("Weavero — Researchers: the map of all of them, or of several", function () {
    this.timeout(240000);
    let wv, lib, win, doc, saved, size, hadFile = false, items = [], realIx, look;
    const AFT_PATH = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "aft-subset.json"), PLACES = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-map-places.json");
    const DARK = "ui.systemUsesDarkTheme", A = "p-ps-1", B = "p-ps-2", C = "p-ps-3", D = "p-ps-4";
    const P = (last, first, m, t, orcid) => [last, first, "Ph.D.", 0, "fluids", orcid || "", m, t];
    const FIXTURE = {
        v: 1,
        source: { name: "Academic Family Tree", licence: "CC BY 4.0", version: "test", doi: "10.5281/zenodo.0", site: "https://academictree.org/", page: "https://academictree.org/{tree}/peopleinfo.php?pid={pid}", pageVerified: false },
        inst: ["Imaginary Institute of Flows"],
        people: { 901: P("Ostrander", "Wilhelmina", 1, 1, "0000-0002-1825-0097"), 902: P("Brackenbury", "Tobias", 0, 1, "0000-0003-1415-9269"), 910: P("Vasquez-Thorne", "Imelda", 1, 0) },
        edges: [[901, 902, 1, 1990, 1, "On imaginary flows"], [910, 901, 1, 2004, 0, ""]],
        grants: {}, units: { "ostrander|wilhelmina": [901, "B", 5, 6] },
    };
    const PUPILS = Array.from({ length: 60 }, (_x, i) => 940 + i), who = { a: ["Wilhelmina Ostrander", "700100"], b: ["Perpetua Duval", "700200"], c: ["Casimir Ellery", "700300"], m: ["Tobias Brackenbury", "700400"] };
    const team = (t, n) => Array.from({ length: n }, (_x, i) => [["Alma", "Bruno", "Celia", "Dario", "Edda"][i % 5] + " " + t + ["wick", "sen", "ford", "ini", "gard"][i % 5], "71" + t.length + t.charCodeAt(0) + i]);
    const LEFT = team("Marl", 5), RIGHT = team("Quor", 5), LINK = ["Greta Silvane", "700900"];
    // Ellery, with sixty students and no paper.
    FIXTURE.people[930] = P("Ellery", "Casimir", 0, 60, "0000-0000-0000-9305");
    for (const [i, id] of PUPILS.entries()) { FIXTURE.people[id] = P("Pupil" + "abcdefghijklmnopqrstuvwxyz"[i % 26] + "abc"[Math.floor(i / 26)], "Oda", 1, 0); FIXTURE.edges.push([id, 930, 1, 1980 + (i % 30), 0, ""]); }
    let k = 0;
    const work = (title, year, people) => ({ id: "W8800" + (1000 + k), doi: "10.5555/wv-ps-" + k++, title, year, venue: "Journal of Invented Flows", authors: people.slice(0, 3).map((p) => p[0]), nAuthors: people.length,
        more: people.length > 3 ? people.slice(3).map((p) => p[0]) : undefined, aids: people.map((p) => p[1]).join(" "), type: "journalArticle", volume: "", issue: "", pages: "", cited: 0 });
    const plain = (s) => String(s || "").replace(/[\u2066-\u2069]/g, "");
    const root = () => wv._wvPeopleRootOf(win), q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const V = () => wv._wvPpMapView(win);
    const places = () => { const v = V(); return [v.barEl, v.root]; };
    const MA = (s) => places().flatMap((r) => [...(r.matches(s) ? [r] : []), ...r.querySelectorAll(s)]), M = (s) => MA(s)[0] || null;
    const until = async (f, what, ms = 20000) => assert.isOk(await wvT.waitFor(() => (f() ? true : null), ms, 30), what);
    /** The map as it is now, for a failure's words. */
    const mapNow = () => { const v = V(), sc = v && v.map.state.scene, el = v && v.map.box; return v ? JSON.stringify({ start: v.startKey(), built: !!v.built, busy: v.busy, moving: !!v.map.moving, scene: sc ? { empty: !!sc.empty, place: sc.place, spots: (sc.spots || []).length } : null, box: el ? [el.clientWidth, el.clientHeight] : null, tab: !!q(".wv-pp-bpane"), hidden: doc.hidden }) : "no map"; };
    const drawn = async (key, what) => {
        const ok = await wvT.waitFor(() => { const v = V(); return (v && v.startKey() === key && v.built && !v.busy && !v.map.moving && v.map.state.scene && !v.map.state.scene.empty && v.map.state.scene.place === key) || null; }, 20000, 30);
        assert.isOk(ok, what + ": the map of " + key + " drawn, is " + mapNow());
    };
    const keyOf = (last) => { const b = V().built; return b.keys[b.M.people.findIndex((p) => p.last === last)]; };
    const act = (last, id) => V().acts(keyOf(last)).find((a) => a.id === id);
    const heads = () => MA(".wv-pm-fold").map((b) => plain(b.firstElementChild.textContent) + " " + plain(b.lastElementChild.textContent));
    const page = async (id) => { wv._wvPeopleTabOpen(win, { personID: id }); await until(() => q(".wv-pp-main[data-wv-pp-record='" + id + "'] > .wv-pp-bpane") && wv._wvPeopleScopeOf(win, id) !== undefined, "the page of " + id); };
    const open = async (id = A) => {
        wv._wvPpMapwinClose(win);
        await page(id);
        wv._wvPeoplePtabSet(win, "map");
        await until(() => V() && V().at === win, "the view");
        V().start(id);
        Object.assign(V().st, { years: 0, kind: "" });
        V().draw();
        await drawn(id, "the page's own");
    };
    async function shot(name, at = null) {
        const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
        if (!out) return;
        const w = at || V().at, dir = PathUtils.join(out, "people-map-starts");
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
    const rec = (id, last, first, lines = []) => { const r = lib.wvPpNewRecord(id, last, first); r.lines = lines; r.followed = true; r.check = false; return r; };
    const oa = (v) => ({ fact: "openalex", value: v, source: "me", status: "chosen" });

    before(async function () {
        wv = wvT.plugin(); lib = wvT.lib();
        for (const m of ["_wvPpMapView", "_wvPpMapStart", "_wvPpMapFrom", "_wvPpMapwinClose", "_wvPeoplePtabSet", "_wvPeopleTabOpen", "_wvPeopleCacheWrite", "_wvPeopleLibIndexBuild", "_wvAftReset"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        // The machine's own pointer touches nothing here, as in people-map.spec.js: at rest on a row beside the map it lights that person, and only
        // those linked to them keep their names. Events sent to an element still reach it.
        win.document.documentElement.style.pointerEvents = "none";
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        saved = wv._wvPeopleDB.people.slice();
        try { hadFile = await IOUtils.exists(AFT_PATH()); } catch (e) {}
        if (hadFile) this.skip();   // a real extract in this profile: never overwritten
        await IOUtils.makeDirectory(PathUtils.parent(AFT_PATH()), { createAncestors: true, ignoreExisting: true });
        await IOUtils.writeUTF8(AFT_PATH(), JSON.stringify(FIXTURE));
        wv._wvAftReset();
        const db = wv._wvPeopleDB;
        db.people.length = 0;
        db.people.push(rec(A, "Ostrander", "Wilhelmina", [{ fact: "orcid", value: "0000-0002-1825-0097", source: "me", status: "chosen" }, oa("A700100")]), rec(B, "Duval", "Perpetua", [oa("A700200")]), rec(C, "Ellery", "Casimir", [{ fact: "orcid", value: "0000-0000-0000-9305", source: "me", status: "chosen" }, oa("A700300")]), rec(D, "Fennick", "Wren"));
        const cache = (id, w) => wv._wvPeopleCacheWrite(id, { v: 1, date: "2026-12-26T12:00:00.000Z", raw: {}, worksCount: w.length, works: w });
        const both = [work("Splashing of invented droplets", 2010, [who.a, who.b, LINK]), work("Films that never were", 2012, [LINK, who.a, who.b])];
        await cache(A, [...both, ...LEFT.flatMap((p, i) => [work("Impact of a droplet, part " + i, 2000 + i, [who.a, p, LEFT[(i + 1) % 5]]), work("Impact again, part " + i, 2006 + i, [p, who.a])]), work("With the mentor", 1992, [who.a, who.m])]);
        await cache(B, [...both, ...RIGHT.flatMap((p, i) => [work("Granular matter, part " + i, 2001 + i, [who.b, p, RIGHT[(i + 1) % 5]])])]);
        // The library: the same papers' authors, in part, and three who sign with none of them.
        const put = async (title, year, names) => { const it = new Zotero.Item("journalArticle"); it.setField("title", title); it.setField("date", String(year)); it.setCreators(names.map((n) => { const [firstName, ...l] = n.split(" "); return { firstName, lastName: l.join(" "), creatorType: "author" }; })); await it.saveTx(); items.push(it); };
        await put("Splashing of invented droplets", 2010, [who.a[0], who.b[0], LINK[0]]);
        await put("Impact of a droplet, part 0", 2000, [who.a[0], LEFT[0][0], LEFT[1][0]]);
        await put("Impact of a droplet, part 1", 2001, [who.a[0], LEFT[1][0], LEFT[2][0]]);
        await put("Unread papers of the last seed", 2015, ["Wren Fennick", "Oda Yarrowby"]);
        await put("Of nobody kept", 2016, ["Piet Lathomsen", "Vera Mossdale", "Ruben Pellhamer"]);
        // Asked again until the window has it; a smaller screen keeps what it can.
        await wvT.waitFor(() => { if (win.innerWidth >= 1300 && win.innerHeight >= 900) return true; win.resizeTo(1500, 1100); return null; }, 3000, 100);
        // The page's lower part whole: the window's own state, for the setting counts only in a window that has none yet, and a
        // file before this one may have left one (people-gtable folds the page and opens it again: a map 34 px high, not drawn).
        wvT.method("_wvPeoplePsplitSet");
        wv._wvPeoplePsplitSet(win, "max");
        look = wv._wvPeopleLookUp;
        await open();
        await until(() => V().built.M.lines.length, "the family, once the extract is read");
    });

    after(async function () {
        try { win.document.documentElement.style.pointerEvents = ""; } catch (e) {}
        try { if (look) delete wv._wvPeopleLookUp; } catch (e) {}
        try { wv._wvPpMapwinClose(win); } catch (e) {}
        for (const p of ["weavero.people.mapWindow", "weavero.people.psplit.state"]) { try { Zotero.Prefs.clear(p); } catch (e) {} }
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeoplePsplitSet(win, ""); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (realIx !== undefined) wv._wvPpLibIx = realIx;
        for (const it of items) { try { await it.eraseTx(); } catch (e) {} }
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        if (!hadFile) { try { await IOUtils.remove(AFT_PATH()); } catch (e) {} }
        try { wv._wvAftReset(); } catch (e) {}
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
    });

    it("from one to several and back, the tab staying: seeds ringed and apart, those who sign with both between them, the list under headings that say \"together\"", async function () {
        await open();
        assert.isTrue(MA(".wv-pm-seeds")[0].hidden, "one researcher: no row of seeds");
        assert.isOk(act("Duval", "seed"), "a co-author you keep can be a seed");
        assert.isUndefined(act("Silvane", "seed"), "not one who is not in Researchers");
        act("Duval", "seed").run();
        const both = A + "," + B;
        await drawn(both, "two seeds");
        const v = V(), at = (l) => v.map.state.at.get(keyOf(l)), S = v.map.state.scene;
        assert.deepEqual(S.spots.filter((s) => s.seed).map((s) => s.name).sort(), ["Duval", "Ostrander"]);
        assert.isTrue(S.open, "nobody in the middle");
        assert.deepEqual([MA(".wv-conn-map .wv-conn-seed").map((e) => e.getAttribute("data-wv-refs-kind")), MA(".wv-conn-map .wv-conn-seed-ring").length], [["pdf", "pdf"], 4], "each in their own color, with two rings");
        assert.isNull(M(".wv-conn-map .wv-conn-hub"));
        assert.isAbove(Math.hypot(at("Ostrander").x - at("Duval").x, at("Ostrander").y - at("Duval").y), v.map.box.clientWidth * 0.3, "held apart");
        const near = (l, s) => Math.hypot(at(l).x - at(s).x, at(l).y - at(s).y);
        assert.isBelow(near("Silvane", "Ostrander") + near("Silvane", "Duval"), near("Ostrander", "Duval") * 1.4, "who signs with both, between them");
        assert.isBelow(near("Marlwick", "Ostrander"), near("Marlwick", "Duval"));
        assert.isBelow(near("Quorwick", "Duval"), near("Quorwick", "Ostrander"));
        assert.isBelow(at("Brackenbury").y, at("Ostrander").y, "the mentor above");
        assert.isAtLeast(MA(".wv-conn-map .wv-conn-mesh").length, 1, "who signs together is linked, always");
        assert.deepEqual(MA(".wv-pm-chip > span").map((e) => plain(e.textContent)), ["Wilhelmina Ostrander", "Perpetua Duval"]);
        assert.deepEqual(heads(), ["Seeds 2", "Signs with Several Seeds 1", "With Ostrander 7", "With Duval 5"]);
        const rows = MA(".wv-pm-row").map((r) => [plain(r.querySelector("span").textContent), plain((r.querySelector("small") || { textContent: "" }).textContent)]);
        assert.strictEqual(rows.length, v.built.shown.length, "every one drawn has a row");
        for (const [name, n] of rows.slice(2)) assert.match(n, /^((mentor|student)( of \S+)?)? ?(\d+ papers? together)?$/, name);
        assert.strictEqual(rows.find((r) => r[0] === "Vasquez-Thorne, Imelda")[1], "student of Ostrander", "a student without any paper: whose, and nothing more");
        assert.match(rows.find((r) => r[0].startsWith("Brackenbury"))[1], /^mentor of Ostrander/);
        assert.isTrue(["references", "citing"].every((k) => v.map.state.scene.kin.some((t) => t.kind === k)), "seen from the seeds: before them, after them");
        assert.strictEqual(plain(M(".wv-conn-near").textContent), "Show 15 of 15 people");
        assert.strictEqual(plain(M(".wv-pm-base > span:last-child").textContent), "2 Researchers");
        await shot("several");
        assert.deepEqual(MA(".wv-pm-legend > [data-row]").map((e) => e.dataset.row), ["color", "size", "distance", "lines"], "nobody in the middle: no line for the position");
        // The box beside the one pointed at, as on the map of one.
        const s0 = at("Brackenbury"), b0 = v.map.box.getBoundingClientRect(), high = v.map.box.clientHeight, over = (x, y) => v.map.box.dispatchEvent(new v.at.MouseEvent("mousemove", { clientX: b0.left + x, clientY: b0.top + y, bubbles: true, cancelable: true, view: v.at }));
        over(s0.x, s0.y);
        // A box that closed keeps its rows: one that is seen. The map getting its last height closes it, as it should: pointed at again.
        let looks = 0;
        await until(() => { if (!M(".wv-conn-tip").hidden) return MA(".wv-conn-box-row").length; if (++looks % 25 === 0) { const s = at("Brackenbury"); over(s.x, s.y); } return false; }, "its box");
        const box = MA(".wv-conn-box-row").map((r) => [r.dataset.sign, plain(r.children[1].textContent)]);
        assert.strictEqual(box[0][0], "references");
        assert.match(box[0][1], /^mentor of Ostrander/);
        assert.match(box[box.length - 1].join(" "), /^together \d+ papers? together with Ostrander$/);
        assert.isOk(M(".wv-conn-box-row[data-sign='together'] b"), "the number in bold");
        assert.match(MA(".wv-pm-legend [data-row='lines'] .wv-conn-lines").map((e) => plain(e.textContent))[0], /^Brackenbury, on this map:$/);
        assert.strictEqual(v.map.box.clientHeight, high, "the map keeps its height");
        await shot("several-box");
        over(2, 2);
        await until(() => M(".wv-conn-tip").hidden, "the box gone");
        assert.sameMembers(MA(".wv-pm-legend [data-row='lines'] .wv-conn-lines").map((e) => e.dataset.kind), ["references", "citing", "together"], "the lines in the legend");
        // The lines at rest against the map, with their opacity: at least 3 to 1 in both themes; the family's whole over them.
        const rgb = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lum = (c) => { const f = c.map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
        const against = (e) => { const cs = win.getComputedStyle(e), bg = rgb(win.getComputedStyle(M(".wv-pm")).backgroundColor), o = Number(cs.strokeOpacity), c = rgb(cs.stroke).map((x, i) => x * o + bg[i] * (1 - o)), [a, b] = [lum(c), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
        for (const dark of [0, 1]) {
            Services.prefs.setIntPref(DARK, dark);
            await wvT.sleep(400);   // fixed-wait: the theme settles.
            const mesh = MA(".wv-conn-map .wv-conn-mesh").map((e) => [parseFloat(win.getComputedStyle(e).strokeWidth), against(e)]).sort((a, b) => a[0] - b[0]);
            for (let k = 1; k < mesh.length; k++) assert.isBelow(mesh[k][1], mesh[k - 1][1], "the thicker the fainter: " + mesh.join(" | "));
            const n = [mesh[0][1], ...[".wv-pm-legend .wv-conn-tie", ".wv-conn-map .wv-conn-tie[data-kind='references']", ".wv-conn-map .wv-conn-tie[data-kind='citing']"].map((s) => against(M(s)))];
            Zotero.debug("[wv-test] people map: contrast, " + (dark ? "dark" : "light") + ": " + n.map((x) => x.toFixed(2)).join(", "));
            for (const x of n.slice(0, 2)) assert.isAtLeast(x, 3, "seen in the " + (dark ? "dark" : "light") + ": " + n.join(" "));
            for (const x of n.slice(2)) assert.isAtLeast(x, 1.8, "the family's lines are seen: " + n.join(" "));
            assert.strictEqual(win.getComputedStyle(M(".wv-conn-map .wv-conn-tie[data-kind='references']")).strokeOpacity, "1", "a mentor's line keeps its color over a co-author's");
        }
        Services.prefs.clearUserPref(DARK);
        await wvT.sleep(200);   // fixed-wait: the theme back.
        M(".wv-pm-nav").click();
        await drawn(A, "Back");
        assert.strictEqual(v.map.state.scene.name, "Wilhelmina Ostrander", "their family in the middle again");
        MA(".wv-pm-nav")[1].click();
        await drawn(both, "Forward");
        MA(".wv-pm-chip-x")[0].click();
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + B + "']") && q(".wv-pp-bpane").getAttribute("data-wv-pp-ptab") === "map", "one left: their page, on this tab");
        await drawn(B, "one again");
    });

    it("the box and the legend speak of the same person at once, also while the map is on its way", async function () {
        await open();
        act("Duval", "seed").run();
        await drawn(A + "," + B, "two seeds");
        const v = V(), m = v.map, line = () => plain(MA(".wv-pm-legend [data-row='lines'] .wv-conn-lines")[0].textContent), rest = line();
        assert.notMatch(rest, /Brackenbury/, "fixture: nobody is pointed at");
        const back = await wvT.motion(win);
        try {
            // As when the papers of the library have been read again.
            m.draw({ ...m.whole }, 300);
            assert.isOk(m.move, "fixture: on its way");
            m.show(keyOf("Brackenbury"));
            assert.isFalse(M(".wv-conn-tip").hidden);
            assert.match(line(), /^Brackenbury, on this map:$/, "with the box");
            m.show("");
            assert.isTrue(M(".wv-conn-tip").hidden);
            assert.strictEqual(line(), rest, "gone with the box");
            assert.isOk(m.move, "fixture: on its way all the time");
            await until(() => !m.moving, "at rest");
            assert.strictEqual(line(), rest);
        }
        finally { await back(); }
    });

    it("one more seed moves the others little; its publications never read: it says so and offers to, asking nothing by itself", async function () {
        await open();
        const asked = [];
        wv._wvPeopleLookUp = async (_w, id) => { asked.push(id); };
        V().start(A + "," + B);
        await drawn(A + "," + B, "two");
        const v = V(), pos = () => new Map(v.map.state.scene.spots.map((s) => [s.key, [s.x, s.y]])), was = pos();
        M(".wv-pm-chip-add").click();
        const find = M(".wv-pm-find");
        find.value = "fenn";
        find.dispatchEvent(new win.Event("input", { bubbles: true }));
        await until(() => MA(".wv-pm-row").length === 1, "those kept, by the words");
        assert.strictEqual(plain(M(".wv-pm-row > span").textContent), "Fennick, Wren");
        M(".wv-pm-row").click();
        await drawn([A, B, D].join(","), "three");
        const now = pos(), moved = Array.from(was).filter(([key]) => now.has(key)).map(([key, [x, y]]) => Math.hypot(now.get(key)[0] - x, now.get(key)[1] - y)).sort((a, b) => a - b), high = v.map.box.clientHeight;
        assert.isBelow(moved[Math.floor(moved.length / 2)], 0.12 * high, "the others stay about where they were: " + moved.map(Math.round).join(" "));
        assert.include(plain(M(".wv-pm-said").textContent), "The publications of Wren Fennick were never read: only the papers in your libraries are here.");
        assert.isOk(keyOf("Yarrowby"), "from the library's paper");
        assert.deepEqual(asked, [], "nothing asked");
        M(".wv-pm-read").focus();
        M(".wv-pm-read").click();
        assert.deepEqual(asked, [D], "asked at the click");
        v.words();
        assert.strictEqual(doc.activeElement, M(".wv-pm-read"), "the line written again: the keyboard stays on its button");
    });

    it("twenty seeds at most, and it says so", async function () {
        const db = wv._wvPeopleDB, more = Array.from({ length: 17 }, (_x, i) => rec("p-ps-x" + i, "Extra" + "abcdefghijklmnopq"[i], "Nils"));
        db.people.push(...more);
        try {
            await open();
            const key = [A, C, D, ...more.map((r) => r.id)].join(",");
            V().start(key);
            await drawn(key, "twenty");
            assert.strictEqual(MA(".wv-pm-chip").length, 20);
            assert.isTrue(act("Duval", "seed").off.startsWith("20 researchers is the most"), "one more is refused, in words");
            assert.include(plain(M(".wv-pm-said").textContent), "20 researchers is the most a map can be based on: remove one to add another.");
            assert.isTrue(M(".wv-pm-chip-add").disabled);
            const box = M(".wv-pm-seeds");
            assert.isAtMost(box.clientHeight, 66, "a few lines of them");
        }
        finally { for (const r of more) db.people.splice(db.people.indexOf(r), 1); }
    });

    it("a seed with sixty students: thirty-six of them, as on their own map; the others counted, a press away, the keyboard staying on the line", async function () {
        await open();
        const key = A + "," + C;
        V().start(key);
        await drawn(key, "two");
        const pupils = () => V().built.shown.filter((i) => V().built.M.people[i].last.startsWith("Pupil")).length, line = () => plain(M(".wv-conn-near").textContent), slide = M(".wv-conn-near > input"), press = (el, key) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        assert.strictEqual(pupils(), 36);
        const n = V().built.shown.length;
        assert.strictEqual(line(), "Show " + n + " of " + (n + 24) + " people");
        slide.focus();
        press(slide, "End");
        assert.strictEqual(line(), "Show " + (n + 24) + " of " + (n + 24) + " people", "the number at once, the map when the hand stops");
        await until(() => !V().busy && pupils() === 60, "all of them");
        assert.strictEqual(doc.activeElement, slide, "the keyboard stays on it");
        press(slide, "Home");
        await until(() => !V().busy && V().built.shown.length === V().built.sev.net.always.filter(Boolean).length, "the seeds and their families stay");
    });

    /** The map's window on `key`, the main window on the list: no page open. */
    const alone = async (key) => {
        await open();
        wv._wvPpMapStart(win, key);
        await until(() => V() && V().at !== win, "in its window");
        wv._wvPeopleViewOf(win).sel = null;
        wv._wvPeopleTabRender(win);
        await drawn(key, "without a page");
    };
    const title = () => plain(V().at.document.title), host = () => M(".wv-pm").closest(".wv-pp-maphost");

    it("a seed removed, no page open: the map of those left; of the last one alone; then the whole library; never a blank window", async function () {
        const db = wv._wvPeopleDB, X = ["p-ps-r1", "p-ps-r2", "p-ps-r3"], more = [rec(X[0], "Removand", "Una"), rec(X[1], "Removina", "Due"), rec(X[2], "Removosk", "Tre")];
        db.people.push(...more);
        try {
            await alone(X.join(","));
            assert.strictEqual(title(), "3 Researchers — Connections");
            assert.isTrue(await wv._wvPeopleRemove(X[0]));
            wv._wvPeopleTabRender(win);
            assert.strictEqual(title(), "2 Researchers — Connections", "at once");
            await drawn(X[1] + "," + X[2], "two left");
            assert.isTrue(await wv._wvPeopleRemove(X[1]));
            wv._wvPeopleTabRender(win);
            assert.strictEqual(title(), "Tre Removosk — Connections");
            await drawn(X[2], "one left, their page not open");
            wv._wvPeopleTabRender(win);
            assert.notStrictEqual(host().style.visibility, "hidden", "still there at the next drawing");
            assert.isOk(keyOf("Removosk"));
            assert.isTrue(M(".wv-pm-seeds").hidden);
            assert.isNull(wv._wvPeopleViewOf(win).sel, "the main window stays on its list");
            assert.isTrue(await wv._wvPeopleRemove(X[2]));
            wv._wvPeopleTabRender(win);
            assert.strictEqual(title(), "Whole Library — Connections");
            await drawn("*", "none left");
            await page(A);
            assert.strictEqual(V().startKey(), "*", "a library stays, whichever page opens");
        }
        finally { for (const r of more) if (db.people.includes(r)) db.people.splice(db.people.indexOf(r), 1); wv._wvPpMapwinClose(win); }
    });

    it("one left, then a page opens: the window follows it again", async function () {
        const db = wv._wvPeopleDB, x = rec("p-ps-r4", "Removard", "Una");
        db.people.push(x);
        try {
            await alone("p-ps-r4," + B);
            assert.isTrue(await wv._wvPeopleRemove("p-ps-r4"));
            wv._wvPeopleTabRender(win);
            await drawn(B, "one left");
            assert.strictEqual(V().kind, "several");
            await page(B);
            await until(() => V().kind === "one" && !V().busy && V().built, "their page: their map with the family in the middle");
            await page(A);
            await drawn(A, "the page's");
        }
        finally { if (db.people.includes(x)) db.people.splice(db.people.indexOf(x), 1); wv._wvPpMapwinClose(win); }
    });

    it("a seed merged into another researcher: that one in their place", async function () {
        const db = wv._wvPeopleDB, x = rec("p-ps-m1", "Mergeling", "Ada"), y = rec("p-ps-m2", "Mergeling", "Ada");
        db.people.push(x, y);
        try {
            await alone(B + ",p-ps-m1");
            assert.isTrue(await wv._wvPeopleMerge("p-ps-m2", "p-ps-m1"), "merged");
            wv._wvPeopleTabRender(win);
            await drawn(B + ",p-ps-m2", "the one kept");
            assert.strictEqual(title(), "2 Researchers — Connections");
        }
        finally { for (const r of [x, y]) if (db.people.includes(r)) db.people.splice(db.people.indexOf(r), 1); wv._wvPpMapwinClose(win); }
    });

    it("one library: its name with the papers counted in it; removed: the whole library, in words and in the map", async function () {
        await wv._wvPeopleLibIndexBuild();
        await alone("*" + Zotero.Libraries.userLibraryID);
        const name = /** @type {any} */ (Zotero.Libraries.get(Zotero.Libraries.userLibraryID)).name, legend = () => plain(M(".wv-pm-legend [data-row='size']").textContent);
        assert.include(legend(), "papers in “" + name + "”");
        V().pick(keyOf("Fennick"));
        assert.include(plain(M(".wv-pm-card").textContent), "1 paper in “" + name + "”");
        V().start("*987654");
        wv._wvPeopleTabRender(win);
        await drawn("*", "no such library any more");
        assert.include(legend(), "papers in my libraries");
        assert.strictEqual(title(), "Whole Library — Connections");
        wv._wvPpMapwinClose(win);
    });

    it("another researcher looked up: the open map does not start again; one of its own seeds: it does", async function () {
        await open();
        const works = async (id, w) => { const r = wv._wvPeopleGetRec(id); r.lines.push({ fact: "metric.h", value: String(k++), source: "openalex", status: "alternative" }); r.modified = "2026-12-27T0" + (k % 10) + ":00:0" + (k % 7) + ".000Z"; await wv._wvPeopleCacheWrite(id, { v: 1, date: "2026-12-27T12:00:00.000Z", raw: {}, worksCount: w.length, works: w }); wv._wvPeopleTabRender(win); await wvT.sleep(150); };   // fixed-wait: a start again would show by then.
        for (const key of [A + "," + B, "*"]) {
            V().start(key);
            await drawn(key, "at first");
            const was = V().base;
            await works(D, [work("Of somebody else " + key, 2020, [["Wren Fennick", "700800"], ["Nobody Here", "700801"]])]);
            await drawn(key, "after");
            assert.strictEqual(V().base, was, key + ": read once");
        }
        V().start(A + "," + B);
        await drawn(A + "," + B, "two");
        const was = V().base, own = await wv._wvPeopleCacheRead(B);
        await works(B, [...own.works, work("One more of Duval", 2021, [who.b, ["Newly Metwith", "700802"]])]);
        await until(() => V().base !== was && !V().busy && keyOf("Metwith"), "their new co-author");
        await wv._wvPeopleCacheWrite(D, { v: 1, date: "", raw: {}, worksCount: 0 });
    });

    it("a library that never loads is waited for once, whatever the number of seeds", async function () {
        await open();
        const asked = [];
        wv._wvPpIdsPending = () => [77];
        wv._wvPpLibsReady = (l) => { asked.push(Array.from(l)); return new Promise(() => {}); };
        try {
            const key = [A, B, C, D].join(",");
            V().start(key);
            await drawn(key, "four seeds");
            assert.deepEqual(asked, [[77]]);
        }
        finally { delete wv._wvPpIdsPending; delete wv._wvPpLibsReady; }
    });

    it("the whole library, from over the Researchers list: a window of its own; everybody told apart, a researcher kept once; from there one alone in the center", async function () {
        await open();
        await wv._wvPeopleLibIndexBuild();
        wv._wvPeopleTabOpen(win, {});
        const v0 = wv._wvPeopleViewOf(win);
        v0.sel = null; v0.paneSel = null; if (v0.checked) v0.checked.clear();
        wv._wvPeopleTabRender(win);
        await until(() => q("#wv-pp-map-button"), "the button by the list");
        const ink = win.getComputedStyle(q("#wv-pp-map-button .toolbarbutton-icon") || q("#wv-pp-map-button"));
        assert.deepEqual([ink.getPropertyValue("-moz-context-properties"), ink.fill], ["fill", ink.color], "its drawing in the text's color, in the dark too");
        assert.strictEqual(wv._wvPpMapFrom(win), "*");
        await shot("overview", win);
        v0.checked = new Set([A, B]);
        assert.strictEqual(wv._wvPpMapFrom(win), A + "," + B, "the rows checked are the seeds");
        v0.checked.clear();
        q("#wv-pp-map-button").dispatchEvent(new win.Event("command", { bubbles: true }));
        await until(() => V() && V().at !== win, "in its window");
        await drawn("*", "the whole library");
        const v = V(), names = v.built.M.people.map((p) => p.last);
        assert.strictEqual(plain(v.at.document.title), "Whole Library — Connections");
        await shot("window");
        for (const l of ["Ostrander", "Duval", "Fennick", "Silvane", "Marlwick", "Mossdale"]) assert.strictEqual(names.filter((x) => x === l).length, 1, l);
        assert.isTrue(v.built.kept.slice(0, 4).every(Boolean), "those kept first");
        assert.match(plain(M(".wv-conn-near").textContent), /^Show (\d+) of \1 people$/);
        assert.include(MA(".wv-pm-legend span").map((e) => plain(e.textContent)), "papers in my libraries");
        assert.strictEqual(MA(".wv-pm-seeds")[0].hidden, true);
        assert.isEmpty(v.map.state.scene.kin);
        assert.isEmpty(MA(".wv-pm-legend [data-kind='kin']"), "no arrow on the map: none in the legend");
        const file = JSON.parse(await (async () => { await until(() => true, ""); for (let i = 0; i < 50; i++) { try { const t = await IOUtils.readUTF8(PLACES()); if (t.includes('"*"')) return t; } catch (e) {} await wvT.sleep(100); } return "{}"; })());   // fixed-wait: a poll for the file.
        assert.isOk(file.starts && file.starts.some((s) => s.k === "*"), "the places kept");
        const was = v.map.state.scene.spots.map((s) => [s.key, s.x, s.y]), w1 = v.at;
        // The green tile alone: the researchers kept.
        M(".wv-pm-tile[data-kind='kept']").click();
        await until(() => !v.busy && v.built.shown.length === 4, "the researchers kept alone");
        M(".wv-pm-tile[data-kind='kept']").click();
        await until(() => !v.busy && !v.map.moving && v.built.shown.length === was.length, "everybody again");
        for (const [key, x, y] of was) { const s = v.map.state.at.get(key); assert.isBelow(Math.hypot(s.x - x, s.y - y), 25, key + ": where they were"); }
        act("Duval", "center").run();
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + B + "']"), "their page in the main window");
        await drawn(B, "one in the center, in the same window");
        assert.strictEqual(V().at, w1);
        assert.strictEqual(plain(w1.document.title), "Perpetua Duval — Connections");
        M(".wv-pm-nav").click();
        await drawn("*", "Back to the library");
        assert.strictEqual(plain(w1.document.title), "Whole Library — Connections");
    });

    it("in a whole library nobody is looked from: the family's arrow is gray, and before or after for the person pointed at", async function () {
        const db = wv._wvPeopleDB, mentor = rec("p-ps-mentor", "Brackenbury", "Tobias", [{ fact: "orcid", value: "0000-0003-1415-9269", source: "me", status: "chosen" }, oa(who.m[1])]);
        db.people.push(mentor);
        try {
            await open();
            V().start("*");
            await drawn("*", "the whole library");
            const v = V(), at = (k) => MA(".wv-conn-map .wv-conn-tie[data-kind='" + k + "']").length, point = (key) => { const b = v.map.box.getBoundingClientRect(), s = key ? v.map.state.at.get(key) : { x: 3, y: 3 }, W = v.at; v.map.box.dispatchEvent(new W.MouseEvent("mousemove", { clientX: b.left + s.x, clientY: b.top + s.y, bubbles: true, cancelable: true, view: W })); };
            await until(() => v.map.state.scene.kin.length === 1, "the arrow between two of those kept");
            point("");
            await until(() => at("kin") === 1 && !at("references") && !at("citing"), "gray at rest");
            assert.sameMembers(MA(".wv-pm-legend [data-row='lines'] .wv-conn-lines").map((e) => e.dataset.kind), ["kin", "together"]);
            await shot("whole-family");
            point(keyOf("Ostrander"));
            await until(() => at("references") === 1 && !at("kin"), "their mentor: before");
            point(keyOf("Brackenbury"));
            await until(() => at("citing") === 1 && !at("references"), "their student: after");
            point("");
        }
        finally { db.people.splice(db.people.indexOf(mentor), 1); }
    });

    it("the page gets another size: the map goes along in the same frame, from one, from several and from the whole library; at rest nobody has changed sides", async function () {
        await open();
        const frame = () => new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(r)));
        try {
            for (const key of [A, A + "," + B, "*"]) {
                V().start(key);
                await drawn(key, key);
                const v = V(), svg = M(".wv-conn-map svg"), at = () => new Map(v.map.state.scene.spots.map((s) => [s.key, [s.x, s.y]])), size = () => [v.map.box.clientWidth, v.map.box.clientHeight];
                const [w0] = size(), was = at(), of = v.built;
                assert.isAbove(was.size, 3, key + ": some people");
                const px = Math.round(q(".wv-pp-main[data-wv-pp-record]").getBoundingClientRect().width) - 220;
                wvT.pageWidth(win, px);
                await frame();
                const [w1, h1] = size();
                assert.isBelow(w1, w0 - 60, key + ": narrower");
                assert.strictEqual(svg.getAttribute("viewBox"), `0 0 ${w1} ${h1}`, key + ": at once");
                assert.strictEqual(v.built, of, key + ": nothing found anew yet");
                const now = at();
                for (const [k, [x, y]] of now) assert.isTrue(x >= 0 && x <= w1 && y >= 0 && y <= h1, key + ": " + k + " on the map");
                await until(() => v.built !== of && !v.busy && !v.map.moving, key + ": at rest");
                const last = at(), far = Array.from(now).filter(([k]) => last.has(k)).map(([k, [x, y]]) => [Math.round(Math.hypot(last.get(k)[0] - x, last.get(k)[1] - y)), k]).sort((a, b) => b[0] - a[0]);
                globalThis.debug("[wv-test] people map: resized, " + key.length + ": " + w0 + " to " + w1 + " px, the farthest at rest " + JSON.stringify(far.slice(0, 4)));
                assert.isBelow(far[0][0], key === A ? 40 : Math.min(w1, h1) / 3, key + ": nobody goes far");
                wvT.pageWidth(win, 0);
                await until(() => v.map.box.clientWidth === w0 && !v.busy && !v.map.moving && svg.getAttribute("viewBox").startsWith(`0 0 ${w0} `), key + ": wide again");
                await wvT.sleep(250);   // fixed-wait: its own drawing at this size.
                await drawn(key, key + " again");
                if (key === A) assert.deepEqual(Array.from(at()), Array.from(was), "at the first size the first map");
            }
        }
        finally { wvT.pageWidth(win, 0); }
    });

    it("several seeds in a narrow page, at 200 % text and right to left: nothing past the edges, the seeds' names on the map, whole", async function () {
        await open();
        const key = A + "," + B, was = Zotero.Prefs.get("fontSize"), seen = (e) => !!e && e.getClientRects().length > 0;
        V().start(key);
        await drawn(key, "two");
        const fits = (what) => {
            const r = V().root.getBoundingClientRect(), box = V().map.box.getBoundingClientRect(), names = MA(".wv-conn-map svg .wv-conn-name");
            for (const s of [".wv-pm-bar", ".wv-pm-legend", ".wv-pm-side", ".wv-pm-left", ".wv-pm-seeds"]) { const e = M(s); if (seen(e)) assert.isAtMost(e.scrollWidth, e.clientWidth + 1, what + ": " + s); }
            for (const e of MA(".wv-pm-bar .wv-pp-tbrow > *, .wv-pm-legend span, .wv-pm-chip, .wv-pm-chip-add").filter(seen)) { const b = e.getBoundingClientRect(); assert.isTrue(b.left >= r.left - 0.5 && b.right <= r.right + 0.5, what + ": " + e.className + " " + plain(e.textContent)); }
            assert.isAbove(box.height, 90, what + ": room for the map");
            for (const e of names) { const b = e.getBoundingClientRect(); assert.isTrue(b.left >= box.left - 1 && b.right <= box.right + 1, what + ": " + e.textContent + " whole"); }
            assert.includeMembers(names.map((e) => e.textContent), ["Ostrander", "Duval"], what);
            const z = M(".wv-conn-zoom").getBoundingClientRect(), c = M(".wv-conn-near").getBoundingClientRect();
            assert.isTrue(z.bottom <= box.top + 0.5 && c.bottom <= box.top + 0.5 && c.left >= r.left - 0.5 && c.right <= r.right + 0.5, what + ": the cursor and the zoom over the map, whole");
            for (const e of MA(".wv-pm-fold > span").filter(seen)) { assert.isAtMost(e.scrollHeight, e.clientHeight + 1, what + ": " + e.textContent + " whole"); assert.isAtMost(e.scrollWidth, e.clientWidth + 1, what + ": " + e.textContent + " whole"); assert.strictEqual(e.parentElement.title, e.textContent); }
            for (const e of MA(".wv-pm-chip-x, .wv-pm-chip-add").filter(seen)) assert.isAtMost(e.scrollHeight, e.clientHeight + (Zotero.isMac && what === "200 %" ? 5 : 1), what + ": its sign in its circle");   // Known on macOS, where Zotero holds every button at 25 px (its _button.scss): 4 px over with letters twice as large (GitHub, 2026-12-28), to repair after beta.4.
        };
        try {
            for (const px of [900, 640, 480]) {
                wvT.pageWidth(win, px);
                await wvT.sleep(400);   // fixed-wait: the new width, and the map in it.
                await drawn(key, px + "");
                fits(px + "");
                const base = M(".wv-pm-base");
                assert.include(plain(base.getAttribute("aria-label")), "Based On 2 Researchers", px + ": said, whatever is shown");
                if (px === 640) await shot("several-narrow");
            }
            wvT.pageWidth(win, 0);
            Zotero.Prefs.set("fontSize", "2");
            await wvT.sleep(600);   // fixed-wait: the page at its new text size.
            await drawn(key, "200 %");
            fits("200 %");
            for (const e of MA(".wv-pm-legend .wv-conn-said-by, .wv-pm-legend button").filter(seen)) assert.isAtMost(e.scrollHeight - e.clientHeight, 2, "whole at 200 %: " + e.textContent), assert.isAtMost(e.scrollWidth, e.clientWidth + 1, "not cut at 200 %: " + e.textContent);
            for (const e of MA(".wv-pm-legend .wv-pm-marked")) { const [m, t] = Array.from(e.children, (c) => c.getBoundingClientRect()); assert.isTrue(m.bottom > t.top && m.top < t.bottom, "a mark beside its words: " + e.textContent); }
            await shot("several-text200");
            Zotero.Prefs.set("fontSize", was === undefined ? "1.00" : was);
            root().setAttribute("dir", "rtl");
            V().draw();
            await wvT.sleep(400);   // fixed-wait: the page the other way round.
            await drawn(key, "right to left");
            fits("right to left");
            await shot("several-rtl");
        }
        finally {
            wvT.pageWidth(win, 0);
            if (was === undefined) Zotero.Prefs.clear("fontSize"); else Zotero.Prefs.set("fontSize", was);
            if (root()) root().removeAttribute("dir");
        }
    });

    it("\"Based On\" says the three starts and has the way to one more", async function () {
        await open();
        M(".wv-pm-base").click();
        await until(() => doc.getElementById("wv-pm-base-menu"), "the menu");
        const pop = doc.getElementById("wv-pm-base-menu"), of = () => Array.from(pop.children).filter((e) => e.localName === "menuitem").map((e) => plain(e.getAttribute("label")) + (e.getAttribute("checked") === "true" ? " ✓" : ""));
        const l = of();
        assert.strictEqual(l[0], "Whole Library");
        assert.includeMembers(l, ["Wilhelmina Ostrander ✓", "Add a Researcher…"]);
        pop.hidePopup();
        for (const e of MA(".wv-pm-bar button, .wv-pm-bar search-textbox")) assert.isOk(e.getAttribute("aria-label") || e.textContent, "a name for each control");
    });

    it("5,000 papers, 500 people drawn: no step holds the window long", async function () {
        const T = "Bra Cor Del Fen Gal Hes Ilv Jar Kol Lom Mer Nor Ost Pel Quen Ros Sel Tor Ulv Ves Wen Yst Zan".split(" "), E = "bick dane farth gren holt kvist lund mark nell rick stad thorn vik wold yer".split(" "), G = "Ada Bo Cleo Dag Elin Finn Gro Hal Ida Jon Kai Liv Moa Nor Oda Per Runa Siv Tor Una".split(" ");
        let sd = 20261227;
        const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, N = 2400, byLast = new Map(), its = new Map(), idents = new Map(), people = [];
        for (let i = 0; i < N; i++) { const last = T[i % 23] + E[Math.floor(i / 23) % 15] + (i >= 345 ? "a e i o u y".split(" ")[Math.floor(i / 345) % 6] : ""), first = G[(i * 7 + Math.floor(i / 345)) % 20]; people.push({ last, first }); const key = last.toLowerCase(); if (!byLast.has(key)) byLast.set(key, []); byLast.get(key).push({ cid: i + 1, last, first }); its.set(i + 1, []); }
        const dirs = new Map();
        for (let w = 0; w < 5000; w++) {
            const item = 9000000 + w, g = Math.floor(rnd() * rnd() * 240), n = 2 + Math.floor(rnd() * 5);
            idents.set(item, { doi: "10.5555/sp-" + w, title: "sp " + w, type: "journalArticle", venue: "", year: 1980 + (w % 45), mine: true, lib: 1 });
            const on = new Set();
            for (let j = 0; j < n; j++) on.add(1 + (rnd() < 0.08 ? Math.floor(rnd() * N) : g * 10 + Math.floor(rnd() * rnd() * 10)));
            for (const c of on) its.get(c).push([item, true, false, true]);
            dirs.set(item, on);
        }
        const db = wv._wvPeopleDB, more = Array.from({ length: 45 }, (_x, i) => rec("p-sp-" + i, people[i * 10].last, people[i * 10].first));
        await open();
        realIx = wv._wvPpLibIx || null;
        /** @type {Array<() => void>} */
        const back = [];
        db.people.push(...more);
        wv._wvPpLibIx = { ix: { byLast, items: its }, ver: 990000, idents };
        try {
            const gaps = [], told = [], undo = back, tell = (t) => { told.push(t); Zotero.debug("[wv-test] people map: " + t); };
            let on = true, last = win.performance.now(), what = "", mine = 0, deep = 0;   // `mine`: the map's own code since the last beat; the rest of a gap is layout, paint and others.
            const beat = () => { const t = win.performance.now(); if (t - last > 16) gaps.push([Math.round(t - last), what, Math.round(mine)]); last = t; mine = 0; if (on) win.setTimeout(beat, 0); };
            beat();
            // Each piece of the map's own work that holds the window, timed by itself: the machine's other runs lengthen `gaps`.
            const own = new Map(), longest = [], cpu = () => Number(/** @type {any} */ (ChromeUtils).cpuTimeSinceProcessStart) || 0;
            const timed = (name, f) => { const a = win.performance.now(), c = cpu(); deep++; try { return f(); } finally { const ms = win.performance.now() - a, had = own.get(name); if (!had || ms > had[0]) own.set(name, [ms, cpu() - c]); if (!--deep) mine += ms; } };
            const wrap = (o, name) => { const f = o[name], has = Object.prototype.hasOwnProperty.call(o, name); o[name] = function (...args) { return timed(name, () => f.apply(this, args)); }; undo.push(() => { if (has) o[name] = f; else delete o[name]; }); };
            const owns = () => { const l = Array.from(own).filter((e) => e[1][0] >= 5).sort((x, y) => y[1][0] - x[1][0]).slice(0, 14).map(([n, [ms, c]]) => n + " " + Math.round(ms) + " (" + Math.round(c) + ")").join(", "); for (const [n, [ms]] of own) longest.push([ms, what + ": " + n]); own.clear(); return l; };
            for (const name of ["draw", "drawNet", "show", "controls", "words", "scene"]) wrap(V(), name);
            for (const name of ["paint", "take", "names", "draw"]) wrap(V().map, name);
            for (const name of ["_wvPeopleTabRender", "_wvLtContext", "_wvPeopleAllSync", "_wvPpMapSync", "_wvPpMapwinDraw"]) wrap(wv, name);
            const steps = wv._wvSlSteps;
            let nth = 0;
            wv._wvSlSteps = function (g, ...rest) { const k = ++nth; let at = 0; return steps.call(this, { next: () => { at++; return timed("steps " + k, () => g.next()); }, return: (x) => g.return(x) }, ...rest).then((r) => { own.set("steps " + k + " of " + at, own.get("steps " + k) || [0, 0]); own.delete("steps " + k); return r; }); };
            undo.push(() => { delete wv._wvSlSteps; if (wv._wvSlSteps !== steps) wv._wvSlSteps = steps; });
            const t0 = win.performance.now();
            what = "first";
            V().start("*");
            V().st.most = 440;
            V().draw();
            await drawn("*", "many");
            const t1 = win.performance.now(), v = V();
            tell(v.built.M.people.length + " people, " + v.built.shown.length + " drawn, names " + v.map.state.names.length + ", paint " + v.map.state.ms + " ms, all " + Math.round(t1 - t0) + " ms, steps " + JSON.stringify(gaps.splice(0).sort((a, b) => b[0] - a[0]).slice(0, 8)) + "; own: " + owns());
            const said = Array.from(M(".wv-pm-note").children).map((e) => plain(e.textContent).trim()).filter(Boolean);
            assert.match(plain(M(".wv-conn-near").textContent), /^Show 4\d\d of [\d,]+ people$/, "how many are drawn is said by the cursor");
            assert.lengthOf(said, 1, said.join(" | "));
            assert.match(said[0], /weaker links are not drawn/);
            await shot("whole-5000");
            // At every step of the zoom the cursor says how many are in sight.
            const once = (f) => { const a = win.performance.now(); for (let i = 0; i < 100; i++) f(); return ((win.performance.now() - a) / 100).toFixed(3); };
            const says = v.told.says, words = Array.from(M(".wv-conn-near").childNodes);
            v.sight();
            assert.deepEqual(Array.from(M(".wv-conn-near").childNodes), words, "as many in sight: nothing written again");
            tell("the cursor: zooming, as many in sight " + once(() => v.sight()) + " ms, another number " + once(() => { v.told.says.seen = -2; v.sight(); }) + " ms; with the map drawn anew " + once(() => v.cursor()) + " ms, of it the words " + once(() => v.near.draw(says)) + " ms, words and layout " + once(() => { v.near.draw(says); return v.map.box.clientWidth; }) + " ms");
            own.clear();
            for (const [name, run] of /** @type {Array<[string, () => void]>} */ ([["pointing", () => v.map.show(v.built.keys[v.built.shown[3]])], ["not any more", () => v.map.show("")], ["60 more", () => { v.st.most = 480; v.draw(); }], ["the search", () => { v.st.q = "a"; v.words(); }], ["the list", () => { v.st.q = ""; v.words(); }], ["a heading opened", () => { const b = MA(".wv-pm-fold").find((x) => x.getAttribute("aria-expanded") === "false"); if (b) b.click(); }]])) {
                gaps.length = 0; what = name; last = win.performance.now();
                const a = win.performance.now();
                run();
                const sync = Math.round(win.performance.now() - a);
                await until(() => !v.busy && !v.map.moving, name);
                await wvT.sleep(150);   // fixed-wait: what it causes a little later.
                tell(name + ": at once " + sync + " ms, steps " + JSON.stringify(gaps.slice().sort((x, y) => y[0] - x[0]).slice(0, 5)) + "; own: " + owns());
            }
            on = false;
            const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
            if (out) await IOUtils.writeUTF8(PathUtils.join(out, "people-map-starts", "times-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), told.join("\n") + "\n");
            const green = v.built.shown.filter((i) => v.built.kept[i]).map((i) => v.built.keys[i]), named = new Set(v.map.state.names);
            assert.isAtLeast(green.filter((key) => named.has(key)).length, green.length * 0.8, "those kept have their names, also in the crowd");
            // The goal is 50 ms; twice that here, for the other runs of the machine.
            const [ms, piece] = longest.sort((x, y) => y[0] - x[0])[0];
            assert.isAtMost(ms, 100, "the longest piece of work, " + piece);
            assert.isAtLeast(v.built.shown.length, 480);
            assert.match(plain(M(".wv-pm-note").textContent), /^[\d,]+ weaker links are not drawn\.\s*$/);
            assert.match(plain(M(".wv-conn-near").textContent), /^Show \d+ of [\d,]+ people$/);
        }
        finally { for (const f of back.reverse()) f(); wv._wvPpLibIx = realIx; for (const r of more) db.people.splice(db.people.indexOf(r), 1); }
    });
});
