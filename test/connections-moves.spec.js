/* global describe, it, before, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The Connections window (src/modules/connections-window.ts) where two things happen at once, or one after the other: a filter
// kept while the center changes or the libraries' lists come, more papers than the map holds, a paper erased. From the two
// reviews of 1.4.0-dev.346 (2026-12-26); each case failed on that version.
//
// The fixture, all invented: HUB (2010) has a PDF of 30 references of the years 1980 to 1989, none in the library; OpenAlex, a
// stub (wv._wvPeopleGet), lists 300 papers citing it, a third of them called "Wide ...". Q, in the library, cites HUB, its first
// reference and 24 papers of the library, also "Wide ...", half in one collection and half in another, some of HUB's year:
// linked to HUB through Q alone, they are the last ones, which the map of a small window has no room for. OTHER has 30
// references too, of the years 1990 to 1999.

describe("Weavero — the Connections window, one thing after another", function () {
    this.timeout(240000);
    const AUTO = "weavero.citedByOnlineAuto", auto = Zotero.Prefs.get(AUTO), DOI = "10.5555/wv-moves-hub";
    const NAMES = ["Aldermoor", "Brissac", "Dunmore", "Eskelund", "Gildenhart", "Hollis", "Iverley", "Jorvik"];
    const REFS = 30, CITING = 300, FAR = 24, WIDE = CITING / 3 + FAR, ALL = REFS + CITING + 1 + FAR;
    const made = [], errors = [], log = Zotero.logError;
    let wv, win, hub, q, other, far = [], colls = [];

    const line = (who, year, title) => [`${who}, J. & Second, K. ${year} ${title}.`, "J. Test Mech. 310, 11-40."];
    /** A body page, then "References" and a numbered list, 24 to a page. */
    function fixturePDF(title, entries) {
        const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const put = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + esc(text) + ") Tj ET\n";
        const pages = [put(72, 740, 14, title) + ["We study drops and films, as others did before us.", "The experiments follow the methods of earlier work.", "Our results agree with the literature cited below."].map((t, i) => put(72, 700 - 14 * i, 10, t)).join("")];
        for (let at = 0; at < entries.length; at += 24) {
            let p = at ? "" : put(72, 740, 12, "References"), y = 715;
            entries.slice(at, at + 24).forEach(([a, b], i) => { p += put(72, y, 9, "[" + (at + i + 1) + "]") + put(94, y, 9, a); y -= 11; p += put(94, y, 9, b); y -= 15; });
            pages.push(p);
        }
        const n = pages.length, font = 3 + 2 * n;
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [" + pages.map((_p, i) => (3 + i) + " 0 R").join(" ") + "] /Count " + n + " >>",
            ...pages.map((_p, i) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 " + font + " 0 R >> >> /Contents " + (3 + n + i) + " 0 R >>"),
            ...pages.map((p) => "<< /Length " + p.length + " >>\nstream\n" + p + "endstream"), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
        let body = "%PDF-1.4\n";
        const offs = [];
        objs.forEach((o, i) => { offs.push(body.length); body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        const xref = body.length;
        return body + "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")
            + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    }
    async function article(who, year, title, more = {}) {
        const it = new Zotero.Item("journalArticle");
        it.libraryID = Zotero.Libraries.userLibraryID;
        it.setField("title", title);
        it.setField("date", String(year));
        if (more.doi) it.setField("DOI", more.doi);
        if (more.coll) it.setCollections([more.coll]);
        it.setCreators([{ creatorType: "author", lastName: who, firstName: "J." }, { creatorType: "author", lastName: "Second", firstName: "K." }]);
        await it.saveTx({ skipSelect: true });
        made.push(it);
        return it;
    }
    async function pdfOf(item, entries) {
        const path = PathUtils.join(PathUtils.tempDir, "wv-moves-" + item.id + ".pdf");
        await IOUtils.writeUTF8(path, fixturePDF(item.getField("title"), entries));
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: item.id });
        await IOUtils.remove(path);
        await Zotero.Fulltext.indexItems([att.id], { complete: true });
        made.push(att);
    }

    const until = (f, what, ms = 30000) => wvT.waitFor(() => { try { return f() || null; } catch (e) { return null; } }, ms, 50).then((r) => { assert.isOk(r, what); return r; });
    const now = () => wv._wvConnNow(), R = () => now().round, state = () => now().map.state, passed = () => now().pass.length;
    const $ = (sel) => now().win.document.querySelector(sel), $$ = (sel) => Array.from(now().win.document.querySelectorAll(sel)), plain = (t) => t.replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
    const still = (what = "at rest") => until(() => {
        const n = now(), box = n && n.map && n.map.box;
        return box && !n.busy && (!box.clientHeight || box.querySelector("svg").getAttribute("viewBox") === `0 0 ${box.clientWidth} ${box.clientHeight}`);
    }, what, 60000);
    const press = (el) => el.dispatchEvent(new (now().win.MouseEvent)("click", { bubbles: true, cancelable: true, button: 0 }));
    const key = (el, k, more = {}) => el.dispatchEvent(new (now().win.KeyboardEvent)("keydown", { key: k, bubbles: true, cancelable: true, ...more }));
    const type = (text) => { const i = $(".wv-conn-find > input"); i.focus(); i.value = text; i.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); };
    const headText = () => plain($(".wv-conn-n").textContent), cursorSays = () => plain(Array.from($(".wv-conn-near").childNodes).map((x) => x.textContent).join(" ")).replace(/ ,/g, ",").trim();
    const nodeAt = (i) => R().node(i), wide = (i) => /\bwide\b/i.test(nodeAt(i).tip + " " + nodeAt(i).title), farKeys = () => far.map((it) => "i" + it.id);
    /** An entry of a menu of the legend, chosen; what follows is not waited for. */
    async function pick(menu, entry) {
        press($('.wv-conn-views > [data-menu="display"]'));
        const mi = await until(() => $(`menupopup [data-wv-conn-choice="${menu} ${entry}"]`), "the entry " + entry), pop = mi.closest("menupopup");
        mi.doCommand();
        pop.hidePopup();
        await until(() => !pop.isConnected || pop.state === "closed", "the menu closed");
    }
    const choose = async (menu, entry) => { await pick(menu, entry); await still(entry); };
    const view = async (v) => { press($(`.wv-conn-views [data-view="${v}"]`)); await still(v); };
    /** The filter asks for the words `text`, and `n` papers have them. */
    const ask = async (text, n) => { type(text); await until(() => passed() === n && !now().busy, `“${text}”: ${n} papers`).catch((e) => { throw new Error(e.message + ", not " + passed()); }); await still(); };
    /** The first view, no filter, HUB in the middle, a map that has no room for the last papers. */
    async function home() {
        if (!now()) wv._wvConnOpen(win, hub);
        else if (now().item !== hub.id) wv._wvConnOpen(win, hub);
        await until(() => now().item === hub.id && now().map, "there");
        now().win.resizeTo(860, 600);
        await until(() => $(".wv-conn").dataset.size === "less", "small");
        if (now().sel) key(now().win.document.documentElement, "Escape");
        wv._wvConnClear();
        if (now().choice.view !== "matters") press($('.wv-conn-views [data-view="matters"]'));
        await until(() => now().counted && passed() === ALL && !now().busy, "all papers").catch((e) => { throw new Error(e.message + ", not " + passed() + " of " + ALL); });
        await still();
        assert.isBelow(now().shown.length, ALL - FAR, "fixture: no room for the last papers");
        assert.isTrue(farKeys().every((k) => !state().at.has(k)), "fixture: those of Q are not on the map");
    }
    /** Every paper shown is on the map, and none lies under the middle's disc. */
    function placed(what) {
        const { scene } = state(), under = scene.spots.filter((s) => Math.hypot(s.x - scene.hub.x, s.y - scene.hub.y) < 2).map((s) => s.name);
        assert.deepEqual(under, [], what + ": under the center");
        assert.strictEqual(scene.spots.length, now().shown.length, what + ": as many dots as papers");
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        const L = wvT.lib();
        for (const m of ["_wvConnOpen", "_wvConnNow", "_wvConnPass", "_wvConnClear", "_wvSlSteps", "_wvSlWorkCounts", "_wvCbPass", "_wvRefsFlush", "_wvPeopleGet", "_wvCbKeptForget"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { L.wvClearTimeout(wv._wvCbPassT); wv._wvCbPassT = null; } catch (e) {}
        for (const name of ["Rims and sheets", "Vapor and heat"]) { const c = new Zotero.Collection({ name, libraryID: Zotero.Libraries.userLibraryID }); await c.saveTx(); colls.push(c); }
        hub = await article("Thoranel", 2010, "Drops over a moving wall", { doi: DOI });
        q = await article("Quennell", 2012, "A survey of drops over walls");
        other = await article("Okafor", 2005, "Films drawn from a bath");
        // Of the library, linked through Q alone. The years by fours: HUB's own, and fifty years away.
        for (let i = 0; i < FAR; i++) far.push(await article(NAMES[i % 8], i % 4 ? 1960 : 2010, `Wide rims of kind ${i + 1}`, { coll: colls[i % 2].id }));
        const refs = Array.from({ length: REFS }, (_x, i) => line(NAMES[i % 8], 1980 + i % 10, `Early slow jets in case ${i + 1}`));
        await pdfOf(hub, refs);
        await pdfOf(q, [line("Thoranel", 2010, "Drops over a moving wall"), refs[0], ...far.map((it) => line(it.getCreators()[0].lastName, it.getField("date"), it.getField("title")))]);
        // Their own lists, of one paper linked to them already: without one they would stand apart, around the map, whatever its room.
        for (const it of far) await pdfOf(it, [line("Quennell", 2012, "A survey of drops over walls")]);
        await pdfOf(other, Array.from({ length: REFS }, (_x, i) => line(NAMES[(i + 3) % 8], 1990 + i % 10, `Late thin films in case ${i + 1}`)));
        await wv._wvRefsIndexEnsure();
        await wv._wvRefsFlush();
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbPass("spec");
        await wvT.waitFor(() => !wv._wvCbRunning, 120000, 50);
        await wv._wvCbKeptForget();
        wv._wvOaHold = null;
        const online = Array.from({ length: CITING }, (_x, i) => ({ id: "https://openalex.org/W68000" + (100 + i), doi: "https://doi.org/10.5555/wv-moves-" + i, display_name: `${i % 3 ? "Narrow" : "Wide"} foam edges in case ${i + 1}`, publication_year: 2011 + i % 14,
            primary_location: { source: { display_name: "Test Journal of Drops" } }, authorships: [{ author: { display_name: "J. " + NAMES[i % 8] } }] }));
        wv._wvPeopleGet = async (url) => {
            const u = decodeURIComponent(url);
            if (/doi:.*wv-moves-hub/.test(u)) return { id: "https://openalex.org/W560001", doi: "https://doi.org/" + DOI, cited_by_count: CITING };
            if (/\/works\/doi:/.test(u)) throw Object.assign(new Error("HTTP 404"), { status: 404 });   // one paper it does not have, as OpenAlex
            if (!/cites:W560001/.test(u)) return { meta: { count: 0, next_cursor: null }, results: [] };
            const per = Number((/per[-_]page=(\d+)/.exec(u) || [0, 200])[1]), nth = /[?&]page=(\d+)/.exec(u);
            const at = nth ? (Number(nth[1]) - 1) * per : Number((/cursor=p(\d+)/.exec(u) || [0, 0])[1]);
            return { meta: { count: CITING, next_cursor: at + per < CITING ? "p" + (at + per) : null }, results: online.slice(at, at + per) };
        };
        Zotero.Prefs.set(AUTO, true);
        Zotero.Prefs.clear("weavero.connectionsView");
        // Zotero's own full-text indexing, plain text on a slow disk (Zotero 10, fulltext.js: "queues aren't draining"): not the window's.
        const zft = (e) => typeof e === "string" && /\/xpcom\/fulltext\.js/.test(String(new Error().stack));
        Zotero.logError = (e) => { if (!zft(e)) errors.push(String(e && (/** @type {any} */ (e)).message || e)); return log.call(Zotero, e); };
        wv._wvConnOpen(win, hub);
        await still();
        await wv._wvCbOnlineLoad(hub);
        await home();
    });

    after(async function () {
        Zotero.logError = log;
        Zotero.Prefs.set(AUTO, auto);
        Zotero.Prefs.clear("weavero.connectionsView");
        try { if (now()) now().win.close(); } catch (e) {}
        try { delete wv._wvPeopleGet; wv._wvOaHold = null; await wv._wvCbKeptForget(); } catch (e) {}
        await wvT.erase(...made.slice().reverse(), ...colls);
    });

    // The first case: the fault was there only while the filter had read its papers once since Zotero started.
    it("the paper selected is let go when the filter takes it out, also after the first search", async function () {
        await ask("wide", WIDE);
        const i = now().shown.find((k) => R().direct.get(k));
        wv._wvConnSelect(nodeAt(i).key);
        await still();
        assert.strictEqual(now().sel, nodeAt(i).key, "selected");
        type("zzzz");
        await until(() => !passed() && !now().busy, "no paper has it");
        assert.strictEqual(now().sel, "", "let go");
        assert.isTrue($(".wv-conn-card").hidden, "its card is gone");
    });

    it("a filter kept while another paper is put in the center judges that paper's references, not the former's", async function () {
        await home();
        await ask("1980-1989", REFS);
        wv._wvConnOpen(win, other);
        await until(() => now().item === other.id && now().round && !now().busy, "the other");
        await still();
        assert.strictEqual(R().base.order.length, REFS, "fixture: its references");
        assert.strictEqual(passed(), 0, "none of them is of these years");
        await ask("1990-1994", REFS / 2);
        assert.isTrue(now().pass.every((i) => R().year(i) >= 1990 && R().year(i) <= 1994), "those of these years");
        press($('.wv-conn-nav[data-step="-1"]'));
        await until(() => now().item === hub.id && now().round && !now().busy, "back");
        await still();
        assert.strictEqual(passed(), 0, "and none of the first one's");
    });

    it("a filter that is on when the libraries' lists come: no paper that does not match is shown meanwhile", async function () {
        await home();
        const first = now().win;
        first.close();
        await until(() => first.closed && !now(), "closed");
        wv._wvConnForget();
        const counts = wv._wvSlWorkCounts, pass = wv._wvConnPass, wrong = [];
        let go = null, waited = 0;
        const gate = new Promise((res) => { go = res; });
        wv._wvSlWorkCounts = async function () { await gate; return counts.apply(this, arguments); };
        try {
            wv._wvConnOpen(win, hub);
            await until(() => now().round && !now().counted && R().base.order.length >= REFS + CITING, "its own lists alone");
            type("wide");
            await until(() => passed() === CITING / 3, "those of its own lists");
            wv._wvConnPass = function () {
                const r = pass.apply(this, arguments), n = now();
                if (n.counted) { for (const i of n.pass) if (!wide(i)) wrong.push(nodeAt(i).title || nodeAt(i).tip); }
                return r;
            };
            const steps = wv._wvConnLook;
            wv._wvConnLook = function () { if (now().counted && passed() && passed() < WIDE) waited++; return steps.apply(this, arguments); };
            go();
            try { await until(() => now().counted && passed() === WIDE && !now().busy, "with the libraries' lists"); }
            finally { delete wv._wvConnLook; }
        }
        finally { go(); delete wv._wvSlWorkCounts; delete wv._wvConnPass; }
        assert.isAbove(waited, 0, "those already known stay while the others are read");
        assert.deepEqual(wrong.slice(0, 5), [], wrong.length + " papers that do not match");
    });

    it("What I Am Missing: the number counts the works in no library, without the papers added; zooming brings nobody", async function () {
        await home();
        const n = now().shown.length;
        assert.strictEqual(cursorSays(), `${n} of ${ALL}`);
        await view("missing");
        // It counts the works in no library; a few papers of the libraries stay besides, always the same.
        const { n: rings, of } = now().near, own = now().shown.length - rings, more = now().shown.length;
        assert.isAbove(rings, 20, "fixture");
        assert.isAtMost(own, 30);
        const says = (k) => { const t = cursorSays(); assert.include(t, `${k} of ${of}`); };
        says(rings);
        const at = () => Math.round($(".wv-conn-near > input").getBoundingClientRect().left), stood = at();
        key(now().win.document.documentElement, "+", Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
        await still();
        await until(() => / in sight$/.test(cursorSays()), "how many are in sight");
        says(rings);
        assert.isBelow(Number(/(\d+) in sight/.exec(cursorSays())[1]), rings, "the pale ones do not count");
        assert.strictEqual(at(), stood, "the cursor stays under the hand, whatever its words say");
        assert.strictEqual(now().shown.length, more, "nobody comes or goes");
        key(now().win.document.documentElement, "0", Zotero.isMac ? { metaKey: true } : { ctrlKey: true });
        await still();
    });

    it("the papers a filter lets in while the places are worked out have a place too", async function () {
        await home();
        await ask("wide", WIDE);
        await home();
        const steps = wv._wvSlSteps;
        for (const [menu, entry] of [["size", "shown"], ["dist", "years"]]) {
            let go = null;
            const gate = new Promise((res) => { go = res; });
            wv._wvSlSteps = async function () { await gate; return steps.apply(this, arguments); };
            try {
                await pick(menu, entry);
                assert.isTrue(now().busy, "fixture: being worked out");
                type("wide");
                await until(() => passed() === WIDE, "the filter, meanwhile");
            }
            finally { go(); delete wv._wvSlSteps; }
            await still(entry);
            assert.lengthOf(now().shown, WIDE);
            assert.isTrue(farKeys().every((k) => state().at.has(k)), entry + ": those of Q too");
            placed(entry);
            await home();
        }
    });

    it("the papers a filter lets in stand by the distance and the position chosen", async function () {
        await home();
        await choose("dist", "years");
        const was = Array.from(state().scene.spots, (s) => [s.key, s.x, s.y]);
        await ask("wide", WIDE);
        placed("years");
        const { scene } = state(), out = (s) => Math.hypot((s.x - scene.hub.x) / scene.X, (s.y - scene.hub.y) / scene.Y), apart = (s) => Math.abs(R().year(R().find(s.key)) - 2010);
        const same = scene.spots.filter((s) => apart(s) === 0).map(out), away = scene.spots.filter((s) => apart(s) >= 10).map(out);
        assert.lengthOf(same, FAR / 4, "fixture: of the center's year, all let in by the filter");
        assert.isAbove(away.length, 20);
        assert.isBelow(Math.max(...same), Math.min(...away), "published nearer in time, closer");
        wv._wvConnClear();
        await until(() => passed() === ALL && !now().busy, "all again");
        await still();
        assert.deepEqual(Array.from(state().scene.spots, (s) => [s.key, s.x, s.y]), was, "the same places as before the filter");
        await choose("dist", "ways");
        // Placed by the citations, those in no group stand all around: no word for them, and none that a filter brings (MJT 2026-12-27).
        const named = () => state().scene.words.map((w) => w.text);
        assert.notInclude(named(), "Others");
        await ask("wide", WIDE);
        assert.notInclude(named(), "Others", "with a filter");
        await home();
        // By the years the row of the small groups has its name beside the others' rows, never alone, also when a filter lets others in.
        await choose("pos", "time");
        await ask("wide", WIDE);
        const rows = state().scene.lanes.bands.map((b) => b.text).filter((x) => !!x);
        assert.isTrue(!rows.length || rows.some((x) => x !== "Others"), "one row alone is no “Others”: " + rows.join(" | "));
        await home();
        await choose("pos", "collection");
        await ask("wide", WIDE);
        placed("collection");
        for (const c of colls) {
            const { words, spots } = state().scene, w = words.find((x) => x.text === c.name);
            assert.isOk(w, "the name of " + c.name + " among " + words.map((x) => x.text).join(" | "));
            assert.sameMembers(w.own.map((k) => spots[k].key), far.filter((it) => it.inCollection(c.id)).map((it) => "i" + it.id), "its papers");
        }
        await home();
        placed("home");
    });

    // Rolling review of 2026-12-27 (847-3, I2): the places kept did not know that a collection had changed.
    it("grouped by collection: a paper moved to another one stands with it at once, a new name is the group's", async function () {
        await home();
        await choose("pos", "collection");
        await ask("wide", WIDE);
        const own = (name) => { const { words, spots } = state().scene, w = words.find((x) => x.text === name); return w ? w.own.map((k) => spots[k].key) : []; };
        const [a, b] = colls, it = far.find((x) => x.inCollection(a.id)), k = "i" + it.id, name = a.name, put = async (c) => { it.setCollections([c.id]); await it.saveTx({ skipSelect: true }); };
        assert.include(own(a.name), k, "fixture");
        try {
            await put(b);
            await until(() => own(b.name).includes(k) && !own(a.name).includes(k), "with the other collection");
            await still();
            placed("moved");
            assert.lengthOf(own(b.name), FAR / 2 + 1);
            a.name = "Rims alone";
            await a.saveTx();
            await choose("pos", "linked");
            await choose("pos", "collection");
            await until(() => own("Rims alone").length === FAR / 2 - 1, "its new name");
        }
        finally { a.name = name; await a.saveTx(); await put(a); }
        await until(() => own(name).includes(k), "back");
        await still();
        await home();
    });

    // From the review of 1.4.0-dev.354: collections have their number on the map in order of coming, which a filter changes.
    it("a collection chosen on the map stays the one chosen, whatever a filter lets in", async function () {
        const said = () => plain($('.wv-conn-said [data-wv-said="group"] .wv-chip-value').textContent), word = (c) => $$(".wv-conn-word").find((e) => plain(e.textContent) === c.name), of = (c, l) => l.filter((it) => it.inCollection(c.id)).map((it) => "i" + it.id);
        await home();
        await choose("pos", "collection");
        for (const [k, c] of colls.entries()) {
            await ask("wide", WIDE);
            press(word(c));
            await still("the collection");
            assert.sameMembers(now().list.listed, of(c, far));
            // Its papers of one name, alone: then the first collection there is, whichever it was.
            const own = far.filter((_it, i) => i % 8 === k), others = far.filter((_it, i) => i % 8 === 1 - k);
            await ask(NAMES[k] + " rims", own.length);
            assert.strictEqual(said(), c.name, "a few of it");
            assert.sameMembers(now().list.listed, of(c, own));
            // The other's alone: it is still what is asked for, and has none; the other is not put in its place.
            // By way of all of them: as many papers pass as before, which the wait would take for the answer.
            await ask("wide", WIDE);
            await ask(NAMES[1 - k] + " rims", others.length);
            assert.sameMembers(now().shown.map((i) => nodeAt(i).key), others.map((it) => "i" + it.id), "fixture: the other's alone");
            assert.strictEqual(said(), c.name, "none of it");
            assert.lengthOf(now().list.listed, 0);
            assert.include(headText(), "no paper on the map");
            await ask("wide", WIDE);
            assert.strictEqual(said(), c.name, "back");
            assert.sameMembers(now().list.listed, of(c, far));
            press($('.wv-conn-said [data-wv-said="group"] .wv-chip-remove'));
            await still("let go");
            assert.strictEqual(now().sel, "");
        }
        await home();
    });

    it("the list's head: “N papers cite X” when they are all there, else how many are on the map", async function () {
        await home();
        const kind = (k) => press($(`.wv-conn-show [data-kind="${k}"]`));
        kind("references");
        await until(() => passed() === REFS && !now().busy, "its references");
        assert.strictEqual(headText(), REFS + " works Thoranel 2010 cites");
        kind("references");
        kind("citing");
        await until(() => passed() === CITING + 1 && !now().busy, "what cites it");
        // Fewer by the cursor, half way: how many the map has room for says nothing of it, it starts with 300 of these 301.
        const near = $(".wv-conn-near > input"), stood = near.value, to = async (v) => { near.value = v; near.dispatchEvent(new (now().win.Event)("input", { bubbles: true })); await still("the cursor"); };
        try {
            await to(String((Number(near.min) + Number(near.max)) / 2));
            assert.isBelow(now().shown.length, CITING, "fixture: not all are drawn");
            assert.isAbove(now().shown.length, 0, "fixture: some are");
            assert.strictEqual(headText(), now().shown.length + " papers on the map");
        }
        finally { await to(stood); }
    });

    it("“Closer than …” and “farther away” only where the distance is all the ways to the center", async function () {
        await home();
        // The words of a paper, as the map asks for them.
        const says = () => { const n = now(), c = { round: n.round, hist: { list: [String(hub.id)], at: 0 }, links: [], shown: n.shown, sel: "", choice: n.choice, inside: new Map() }; assert.isAtLeast(n.round.find("i" + q.id), 0); return wv._wvConnAbout(c, "i" + q.id, false).tip.map((t) => plain(t.text)).join(" / "); };
        const foot = () => plain($(".wv-conn-foot > span").textContent), left = ALL - now().shown.length;
        const near = /Closer than \d+ of the \d+ papers|Closer than all \d+ papers|The closest of the \d+ papers/;
        assert.match(says(), near);
        assert.include(says(), "linked " + (/The closest/.test(says()) ? "" : "directly ") + "to " + wv._wvConnShort(now().round, now().round.mid, true), "whose they are, by its name");
        assert.strictEqual(foot(), left + " more, farther away");
        for (const go of [() => choose("dist", "years"), () => choose("dist", "none"), () => view("time")]) {
            await go();
            assert.notMatch(says(), near);
            assert.match(says(), /Cites \S+ \d{4}/);
            assert.strictEqual(foot(), (ALL - now().shown.length) + " more…");
        }
    });

    it("a narrow window: the arrows go from Map to List and back", async function () {
        await home();
        now().win.resizeTo(560, 600);
        await until(() => $(".wv-conn").dataset.size === "narrow", "narrow");
        const page = (p) => $(`.wv-conn-pages [data-page="${p}"]`), on = () => $(".wv-conn").dataset.page;
        press(page("map"));
        await still();
        page("map").focus();
        key(page("map"), "ArrowRight");
        assert.strictEqual(on(), "list");
        assert.strictEqual(now().win.document.activeElement, page("list"), "the keyboard goes with it");
        key(page("list"), "ArrowRight");
        assert.strictEqual(on(), "list", "the last one");
        key(page("list"), "ArrowLeft");
        assert.strictEqual(on(), "map");
        assert.strictEqual(now().win.document.activeElement, page("map"));
    });

    it("from right to left, the arrows go where they point: the views, the number of papers, Map and List", async function () {
        await home();
        const root = $(".wv-conn"), had = [now().win.outerWidth, now().win.outerHeight], views = () => Array.from(root.querySelectorAll(".wv-conn-views [data-view]")), left = (el) => el.getBoundingClientRect().left, seen = () => now().win.document.activeElement;
        root.style.direction = "rtl";
        try {
            press(views()[0]);
            await still("the first view");
            assert.isBelow(left(views()[1]), left(views()[0]), "fixture: the second view stands at the left of the first");
            const [first, second] = views().map((b) => b.dataset.view);
            views()[0].focus();
            key(seen(), "ArrowRight");
            assert.strictEqual(now().choice.view, first, "nothing at its right");
            key(seen(), "ArrowLeft");
            assert.strictEqual(now().choice.view, second);
            await still(second);
            assert.strictEqual(seen(), views()[1], "the keyboard goes with it");
            key(seen(), "ArrowRight");
            assert.strictEqual(now().choice.view, first);
            await still(first);
            const near = $(".wv-conn-near > input");
            near.focus();
            key(near, "Home");
            await still("the fewest");
            const least = now().shown.length;
            key(near, "ArrowLeft");
            await until(() => now().shown.length > least, "more of them at the left");
            await still();
            key(near, "ArrowRight");
            await until(() => now().shown.length === least, "fewer at the right");
            await still();
            now().win.resizeTo(560, 600);
            await until(() => root.dataset.size === "narrow", "narrow");
            const page = (p) => $(`.wv-conn-pages [data-page="${p}"]`);
            press(page("map"));
            await still();
            assert.isBelow(left(page("list")), left(page("map")), "fixture: List stands at the left of Map");
            page("map").focus();
            key(page("map"), "ArrowRight");
            assert.strictEqual(root.dataset.page, "map", "nothing at its right");
            key(page("map"), "ArrowLeft");
            assert.strictEqual(root.dataset.page, "list");
            assert.strictEqual(seen(), page("list"));
            key(page("list"), "ArrowRight");
            assert.strictEqual(root.dataset.page, "map");
        }
        finally {
            root.style.direction = "";
            now().win.resizeTo(...had);
            await until(() => root.dataset.size !== "narrow", "as wide as before");
        }
    });

    it("a paper erased is left out of Back and Forward", async function () {
        await home();
        const nav = (step) => $(`.wv-conn-nav[data-step="${step}"]`), gone = await article("Brissac", 1999, "A paper soon erased"), last = await article("Hollis", 1998, "Another one");
        const to = async (it) => { wv._wvConnOpen(win, it); await until(() => now().item === it.id && !now().busy, "there"); await still(); };
        await to(other); await to(gone); await to(q);
        await gone.eraseTx();
        press(nav(-1));
        await until(() => now().item === other.id && !now().busy, "past the one erased");
        assert.include($(".wv-conn-paper").textContent, "Okafor");
        assert.isFalse(nav(1).disabled);
        press(nav(1));
        await until(() => now().item === q.id && !now().busy, "and forward");
        assert.isTrue(nav(1).disabled);
        // The one in the center erased: the window goes to the one before it.
        await to(last);
        await last.eraseTx();
        await until(() => now().item === q.id && !now().busy, "the one before");
        assert.include($(".wv-conn-paper").textContent, "Quennell");
        assert.isTrue(nav(1).disabled);
    });

    it("no error was logged", function () { assert.deepEqual(errors, []); });
});
