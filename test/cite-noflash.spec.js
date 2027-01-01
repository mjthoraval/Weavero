/* global describe, it, before, after, assert, Zotero, Components, PathUtils, IOUtils, wvT */

// No link of Zotero's shown, then taken away (branch noflash360; MJT 2026-12-30, on the title page
// of a paper of two authors: "When the PDF file first loaded, I saw the blue link on the authors,
// which then disappeared. Is it possible to get directly to the final corrected behaviour?").
// Zotero 11 may link a bare name anywhere ("Lehvorn" among the authors under the title). Weavero
// takes such a link away once it knows that the paper cites by author and year, which its reference
// list tells; the pages are drawn before that. modules/cite-zones.ts holds these links back until
// then (_wvCzHold). Every overlay list the page is GIVEN is recorded here from its first
// composition, not only the last one: that is what the user sees.
// Contracts:
//  1. the title's names are in no list the page is ever given; a real "Smith et al. (2009)", a
//     name with its year and a number are in every one;
//  2. a paper without a list: Zotero's links are given, and stay, an open popup too
//     (`semanticChanged` false);
//  3. a list that never comes: the same, once the time limit is over;
//  4. a list kept from the last opening: right from the first list given, and nothing given again
//     when its structure has been read;
//  5. links given back once are not held again, whatever is forgotten and read after;
//  6. References off: Zotero's page as it is;
//  7. a second view (the split view) opened when the list is known: right from the first;
//  8. a real opening: Weavero's layer is on before page 1 has a link, none ever on the authors' line;
//  9. the links given before the page's structure data (Zotero 11.0's scan ends when it ends): the
//     same, whether the list or the structure comes first, and on a page scrolled to later;
// 10. there too, a paper without a list gets Zotero's links back;
// 11. the reader split: the second view as the first;
// 12. a reading that failed and is tried again keeps the hold, one given up ends it;
// 13. a long list, read in small steps (lib/cite-ready.ts): no page matched against it before its end, the
//     names under the title never given meanwhile, the hold's time limit over or not; then the page is as
//     one opened with the list known;
// 14. the tab closed while its list is read: it stops, nothing drawn; opened again, all is right;
// 15. two papers whose lists are read together: each its own;
// 16. a list that cannot be read: Zotero's links are given back, not held for good;
// 17. a list replaced by a long one: the page keeps what it had until that one is read;
// 18. the same with the first list forgotten and a page composed before the new one comes (a kept list that is
//     not its structure's, a file changed): no drawing without Weavero's citations;
// 19. a list that has really gone takes its citations along: known to be empty at once, never read again at the time limit;
// 20. the same for a kept list whose structure was not read yet: no second hold after that limit.

describe("Weavero — no citation link shown, then taken away (noflash360)", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    /** @type {any} */ let wv;
    /** @type {any} */ let att;
    /** @type {any} */ let reader;
    /** @type {any} */ let g;
    let next = 910000000 + Math.floor(Math.random() * 100000);

    const AUTHORS = ["Laurent Lehvorn a, Francois Rouvelt b"];
    const BODY = ["as Smith et al. (2009) found, then Rouvelt (2004), and in [2] too"];
    const LIST = ["Lehvorn, L. 2007 The behaviour of trans-illuminating droplets. J. Test Jars. 31, 264-272.",
        "Rouvelt, F. 2004 Layered structure and splitting in compressed suspensions. Test University Press.",
        "Smith, J., Brown, K. & Clark, L. 2009 Drop impact on a heated plate. J. Test Mech. 812, 101-120.",
        "Tayrol, P. D. 1992 Droplets in viscous suspensions. Appl. Test Phys. 4, 718-722."]
        .map((text, k) => ({ text, rects: [[0, 72, 200 - 14 * k, 540, 210 - 14 * k]] }));

    /** A page's characters, one line per string, and the box of a piece of a line. */
    function build(lines) {
        const chars = [];
        lines.forEach((line, k) => {
            let x = 72;
            for (const c of Array.from(line)) {
                if (c === " ") { chars[chars.length - 1].spaceAfter = true; x += 3; continue; }
                chars.push({ c, rect: [x, 700 - 14 * k, x + 5, 710 - 14 * k], sup: false, sub: false, fontName: "ABCDEF+CMR10", fontSize: 10, spaceAfter: false, lineBreakAfter: false });
                x += 5;
            }
            chars[chars.length - 1].lineBreakAfter = true;
        });
        const text = chars.map((c) => c.c).join("");
        const box = (s) => {
            const k = s.replace(/ /g, ""), i = text.indexOf(k);
            if (i < 0) throw new Error("not on the page: " + s);
            const cs = chars.slice(i, i + k.length);
            return [cs[0].rect[0], cs[0].rect[1], cs[cs.length - 1].rect[2], cs[0].rect[3]];
        };
        return { chars, box };
    }
    const P = build(AUTHORS.concat(BODY));
    /** The places looked at: [what, its box, the entry Zotero sends it to]. */
    /** @type {Array<[string, number[], number]>} */
    const PLACES = [["Lehvorn", P.box("Lehvorn"), 0], ["Rouvelt", P.box("Rouvelt"), 1],
        ["Smith et al.", P.box("Smith"), 2], ["Rouvelt (2004)", P.box("Rouvelt (2004)").slice(), 1], ["[2]", P.box("[2]"), 1]];
    PLACES[3][1][2] = PLACES[3][1][0] + 35;   // Zotero's citation is on the name alone, seven letters
    const TITLE = ["Lehvorn", "Rouvelt"], REAL = ["Smith et al.", "Rouvelt (2004)"];

    function use(list, id) {
        if (!wv._wvRefsEntriesNow) wv._wvRefsEntriesNow = new Map();
        wv._wvRefsEntriesNow.set(id, list);
    }
    const forget = (id) => { if (wv._wvRefsEntriesNow) wv._wvRefsEntriesNow.delete(id); };

    /** A view of the reader's shape for attachment `id`, no page drawn yet, Weavero's layer on. `page()`:
     *  Zotero gives the page its structure data and draws it. `given`: every list the page got, as the
     *  places with a citation on them, and what the view was told. */
    function view(id) {
        const W = Cu.waiveXrays(g);
        const sd = Cu.waiveXrays(new W.Object());
        sd.pages = new W.Object(); sd._basicPages = new W.Object(); sd._semanticPages = new W.Object();
        const given = [];
        const on = (ovs) => PLACES.filter(([, b]) => Array.from(ovs || []).some((o) => o.type === "citation"
            && Array.from(o.position.rects).some((r) => r[0] <= b[0] + 1 && r[2] >= b[2] - 1 && Math.abs((r[1] + r[3]) / 2 - (b[1] + b[3]) / 2) < 6))).map(([n]) => n);
        sd._composePage = Cu.exportFunction(function (_i, p) { return p; }, g);
        sd._isInteractionActive = Cu.exportFunction(() => false, g);
        sd._onPageData = Cu.exportFunction((_i, p, o) => { given.push({ on: on(Cu.waiveXrays(p).overlays), ours: Array.from(Cu.waiveXrays(p).overlays || []).filter((x) => x._wvCiteAdded).length, sc: !!(o && o.semanticChanged) }); }, g);
        wv._wvWireCiteZones({ itemID: id, _internalReader: { _primaryView: { _documentData: sd } } });
        assert.isOk(wvT.lib().wvWrapLayers(sd, "_composePage").some((l) => l.layer === "citeZones"), "the layer on");
        /** `structure` false: the page has its characters and Zotero's links, its structure not yet. */
        const page = (structure = true) => {
            const overlays = PLACES.map(([, b, k]) => ({ type: "citation", source: "sdt", position: { pageIndex: 0, rects: [b] },
                references: [{ text: LIST[k].text, position: { pageIndex: 0, rects: [LIST[k].rects[0].slice(1)] } }] }));
            sd._basicPages[0] = Cu.cloneInto({ viewBox: [0, 0, 612, 792], chars: P.chars, overlays, ...(structure ? { semanticFlowRevision: 1 } : {}) }, g);
            if (structure) sd._semanticPages[0] = Cu.cloneInto({}, g);
            sd.pages[0] = sd._composePage(0, sd._basicPages[0]);
            sd._onPageData(0, sd.pages[0], Cu.cloneInto({ semanticChanged: structure }, g));
        };
        return { sd, given, page, end: () => wv._wvCzForget(sd) };
    }
    const all = PLACES.map(([n]) => n);
    const say = (given) => JSON.stringify(given);

    /** Two pages: title, authors and text; an author-year list. */
    function realPDF() {
        const line = (x, y, size, text) => "BT /F1 " + size + " Tf " + x + " " + y + " Td (" + text.replace(/([\\()])/g, "\\$1") + ") Tj ET\n";
        let p1 = line(72, 740, 16, "WV-TEST the behaviour of wetting in small groups") + line(72, 712, 11, AUTHORS[0]);
        ["We study wetting in small groups, as others did before us (Lehvorn 2007; Tayrol 1992).", "The model follows Rouvelt (2004) and the experiments of Smith et al. (2009).",
            "Our results agree with the literature cited below."].forEach((t, i) => { p1 += line(72, 660 - 14 * i, 10, t); });
        let p2 = line(72, 740, 12, "References");
        LIST.forEach((e, i) => { p2 += line(72, 715 - 16 * i, 9, e.text); });
        const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
            ...[6, 7].map((n) => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents " + n + " 0 R >>"),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            ...[p1, p2].map((p) => "<< /Length " + p.length + " >>\nstream\n" + p + "endstream")];
        let body = "%PDF-1.4\n", x = "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n";
        objs.forEach((o, i) => { x += String(body.length).padStart(10, "0") + " 00000 n \n"; body += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
        return body + x + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + body.length + "\n%%EOF\n";
    }
    const newSeen = () => ({ ms: /** @type {Record<string, number>} */ ({}), unwired: 0, ticks: 0, names: 0, lists: /** @type {string[]} */ ([]) });
    /** What the real PDF's opening looked like, each few ms. */
    const seen = newSeen();
    /** One look at a view of the reader (`which`): when each thing is first there; `unwired`, a page 1 with a citation or its
     *  structure and without Weavero's layer; `names`, a citation on the authors' line, under the title. */
    function look(/** @type {any} */ s, t0, which = "_primaryView") {
        const r = /** @type {any} */ ((Zotero.Reader._readers || []).find((q) => q.itemID === att.id));
        const at = (k) => { if (s.ms[k] === undefined) s.ms[k] = Date.now() - t0; };
        s.ticks++;
        if (!r || !r._internalReader) return;
        at("reader");
        const pv = Cu.waiveXrays(r._internalReader)[which];
        if (!pv) return;
        at("view");
        if (pv._iframeWindow && pv._iframeWindow.document && pv._iframeWindow.document.querySelector(".page canvas")) at("page drawn");
        const d = pv._documentData;
        if (!d) return;
        at("data");
        const on = wvT.lib().wvWrapLayers(d, "_composePage").some((l) => l.layer === "citeZones");
        if (on) at("layer");
        const p = d.pages && d.pages[0];
        if (!p) return;
        const cites = Array.from(p.overlays || []).filter((o) => o.type === "citation");
        if (cites.length) at("citations");
        if (typeof p.semanticFlowRevision === "number") at("structure");
        if (!on && (cites.length || typeof p.semanticFlowRevision === "number")) s.unwired++;
        const authors = (o) => Array.from(o.position.rects).some((q) => (q[1] + q[3]) / 2 > 706 && (q[1] + q[3]) / 2 < 726);
        if (cites.some(authors)) s.names++;
        const l = cites.map((o) => (o._wvCiteAdded ? "+" : "") + (authors(o) ? "AUTHORS " : "") + Array.from(o.position.rects[0], (v) => Math.round(v)).join(",")).join(" ");
        if (s.lists[s.lists.length - 1] !== l) s.lists.push(l);
    }
    /** Looks each few ms until page 1 has Weavero's citations, and 1 s more; `ms` at most (Zotero 10: 8 s after the drawing). */
    async function watch(/** @type {any} */ s, t0, which = "_primaryView") {
        await wvT.waitFor(() => { look(s, t0, which); return s.lists.some((l) => l.includes("+")) || (s.ms["page drawn"] !== undefined && Date.now() - t0 > s.ms["page drawn"] + 8000); }, 40000, 5);
        await wvT.waitFor(() => { look(s, t0, which); return null; }, 1000, 5);
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvWireCiteZones", "_wvCzFix", "_wvCzRefreshDoc", "_wvCzForget", "_wvRefsListEarly", "_wvRefsOn"]) wvT.method(m);
        const path = PathUtils.join(PathUtils.tempDir, "wv-cite-noflash-" + Date.now() + ".pdf");
        await IOUtils.writeUTF8(path, realPDF());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path) });
        await IOUtils.remove(path, { ignoreAbsent: true });
        const t0 = Date.now();
        const opening = wvT.openReaderTab(att.id);
        await watch(seen, t0);
        reader = await opening;
        assert.isOk(reader, "a reader");
        globalThis.debug("[wv-test] cite-noflash opening (ms): " + JSON.stringify(seen.ms) + ", looks " + seen.ticks);
        const pv = Cu.waiveXrays(reader._internalReader)._primaryView;
        if (pv._documentData) g = Cu.getGlobalForObject(pv._documentData);
        else if (parseInt(String(Zotero.version), 10) >= 11) wvT.absent("the reader view's _documentData");
    });

    after(async function () {
        try { wvT.closeReaderTab(reader); } catch (e) { /* ignored: the tab may be gone */ }
        if (att) await wvT.erase(att);
    });

    /** A case on Zotero 11's page data. */
    const on11 = (title, fn) => it(title, async function () {
        if (!g) { this.skip(); return; }   // version: Zotero 10 has no page data, nothing to hold
        const id = ++next;
        /** @type {any[]} */ const views = [];
        const open = () => { const v = view(id); views.push(v); return v; };
        try { await fn(id, open); }
        finally { forget(id); for (const v of views) v.end(); }
    });
    /** `v`'s page composed again, as after refs.ts's news of the list. */
    const news = (v) => wv._wvCzRefreshDoc(v.sd);

    on11("1. the names under the title are in no list the page is given; the real citations are in every one", async (id, open) => {
        const v = open();
        v.page();
        assert.lengthOf(v.given, 1, "drawn once");
        assert.deepEqual(v.given[0].on, REAL.concat("[2]"), "the first drawing");
        use(LIST, id);
        news(v);
        for (const d of v.given) {
            for (const n of TITLE) assert.notInclude(d.on, n, "\"" + n + "\" of the title page linked, then not: " + say(v.given));
            for (const n of REAL) assert.include(d.on, n, "a real citation in every drawing: " + say(v.given));
        }
    });

    on11("2. a paper without a list: Zotero's links are given and stay, an open popup too", async (id, open) => {
        const v = open();
        v.page();
        use([], id);
        news(v);
        assert.deepEqual(v.given[v.given.length - 1].on, all, "all of Zotero's: " + say(v.given));
        assert.lengthOf(v.given.slice(1).filter((d) => d.sc), 0, "semanticChanged false: nothing shown was taken away: " + say(v.given));
        const n = v.given.length;
        news(v);
        assert.lengthOf(v.given, n, "nothing more given");
    });

    on11("3. a list that never comes: Zotero's links are given once the time is over", async (_id, open) => {
        wv._wvCzHoldMs = 300;
        try {
            const v = open();
            v.page();
            assert.isOk(await wvT.waitFor(() => (v.given[v.given.length - 1].on.length === all.length ? true : null), 5000, 20), "Zotero's links: " + say(v.given));
            assert.lengthOf(v.given.slice(1).filter((d) => d.sc), 0, "an open popup stays");
        }
        finally { delete wv._wvCzHoldMs; }
    });

    on11("4. a list kept from the last opening: right from the first drawing, nothing given again once its structure is read", async (id, open) => {
        let early = true;
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsListEarly"), was = wv._wvRefsListEarly;
        wv._wvRefsListEarly = (e) => (e === LIST ? early : was.call(wv, e));
        try {
            use(LIST, id);
            const v = open();
            v.page();
            assert.lengthOf(v.given, 1);
            for (const n of TITLE) assert.notInclude(v.given[0].on, n, "the title's names");
            for (const n of REAL) assert.include(v.given[0].on, n, "the real citations");
            early = false;
            news(v);
            assert.lengthOf(v.given, 1, "the same list, whole: nothing given again: " + say(v.given));
        }
        finally { if (own) wv._wvRefsListEarly = was; else delete wv._wvRefsListEarly; }
    });

    on11("5. links given back are not held again when the list is forgotten and read once more", async (id, open) => {
        const v = open();
        v.page();
        use([], id);
        news(v);
        const n = v.given.length;
        forget(id);
        news(v);
        use([], id);
        news(v);
        assert.lengthOf(v.given, n, "no more drawings: " + say(v.given));
        assert.deepEqual(v.given[n - 1].on, all);
    });

    on11("6. References off: Zotero's links as they are, from the first drawing", async (_id, open) => {
        await wvT.withPref("weavero.enableReferences", false, async () => {
            const v = open();
            v.page();
            assert.deepEqual(v.given.map((d) => d.on), [all]);
        });
        // fixed-wait: the settings' own pass (refs.ts _wvRefsApplyPrefs, 50 ms) after the restore.
        await wvT.sleep(200);
    });

    on11("7. a second view of the paper, opened when its list is known: right from the first drawing", async (id, open) => {
        const v = open();
        v.page();
        use(LIST, id);
        news(v);
        const w = open();
        w.page();
        assert.lengthOf(w.given, 1);
        for (const n of TITLE) assert.notInclude(w.given[0].on, n);
        for (const n of REAL) assert.include(w.given[0].on, n);
    });

    on11("12. a reading that failed, tried again: held until then; Zotero's links given back once it is not tried any more", async (id, open) => {
        /** @type {any[]} */ const failed = [];
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsListAwaited"), was = wv._wvRefsListAwaited;
        let tried = true;
        wv._wvRefsListAwaited = (l) => (l === failed ? tried : !!was && was.call(wv, l));
        try {
            use(failed, id);
            const v = open(), w = open();
            v.page(); w.page();
            assert.deepEqual(v.given.map((d) => d.on), [REAL.concat("[2]")], "held after the failure");
            use(LIST, id);
            news(v);
            for (const d of v.given) for (const n of TITLE) assert.notInclude(d.on, n, say(v.given));
            use(failed, id);
            tried = false;
            news(w);
            assert.deepEqual(w.given[w.given.length - 1].on, all, "no more tries: Zotero's links: " + say(w.given));
        }
        finally { if (own) wv._wvRefsListAwaited = was; else delete wv._wvRefsListAwaited; }
    });

    for (const listFirst of [false, true]) {
        on11("9. the links given before the page's structure, the " + (listFirst ? "list" : "structure") + " coming next: never on the title's names", async (id, open) => {
            const v = open();
            v.page(false);
            assert.deepEqual(v.given[0].on, REAL.concat("[2]"), "the first drawing, no structure yet");
            if (listFirst) { use(LIST, id); news(v); v.page(); }
            else { v.page(); use(LIST, id); news(v); }
            // The page left and scrolled to again: without its structure at first, the list known.
            v.page(false);
            v.page();
            for (const d of v.given) {
                for (const n of TITLE) assert.notInclude(d.on, n, "\"" + n + "\" linked: " + say(v.given));
                for (const n of REAL) assert.include(d.on, n, "a real citation in every drawing: " + say(v.given));
            }
        });
    }

    on11("18. the list forgotten, a page composed, then a long one comes and is read in small steps: Weavero's citations are in every drawing", async (id, open) => {
        wv._wvCzStepMs = 0;
        try {
            const v = open(), w = open();
            use(LIST, id);
            v.page(); w.page();
            for (const x of [v, w]) assert.isOk(await wvT.waitFor(() => (now(x).some((s) => s.includes(" true ")) ? true : null), 10000, 5), "the first list's");
            const from = v.given.length, n = matched(id);
            v.given[0].ours = v.given[0].ours || 1;   // its first drawing may come before the first list was read
            forget(id);
            news(w);
            v.page();
            use(long(), id);
            news(v); news(w);
            v.page();
            assert.isOk(await wvT.waitFor(() => (matched(id) > n + 1 ? true : null), 20000, 5), "then with the new one");
            await wvT.sleep(100);   // fixed-wait: the other view's turn
            assert.isAbove(v.given.length, from, "fixture: drawn again meanwhile");
            for (const x of [v, w]) {
                assert.lengthOf(x.given.slice(from).filter((d) => !d.ours), 0, "a drawing without Weavero's citations: " + say(x.given));
                neverTheTitle(x); allReal(x);
            }
        }
        finally { delete wv._wvCzStepMs; }
    });

    on11("19. a list that has gone takes its citations along: found empty, at once; not read again, at the time limit", async (id, open) => {
        const id2 = ++next, v = open(), w = view(id2), ours = (x) => now(x).filter((s) => s.includes(" true ")).length;
        wv._wvCzHoldMs = 300;
        try {
            use(LIST, id); use(LIST, id2);
            v.page(); w.page();
            assert.isAbove(Math.min(ours(v), ours(w)), 0, "fixture: with their list");
            use([], id);
            news(v);
            assert.strictEqual(ours(v), 0, "no references: " + say(now(v)));
            forget(id2);
            news(w);
            assert.isAbove(ours(w), 0, "forgotten: another one may come");
            assert.isOk(await wvT.waitFor(() => (ours(w) ? null : true), 5000, 20), "none came: " + say(now(w)));
        }
        finally { delete wv._wvCzHoldMs; forget(id2); w.end(); }
    });

    on11("20. a kept list, its structure not read yet, forgotten and never read again: Zotero's links are given back at the time limit, not held once more", async (id, open) => {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvRefsListEarly"), was = wv._wvRefsListEarly;
        wv._wvRefsListEarly = (e) => (e === LIST ? true : was.call(wv, e));
        wv._wvCzHoldMs = 600;
        try {
            use(LIST, id);
            const v = open();
            v.page();
            forget(id);
            const t0 = Date.now();
            news(v);
            assert.isOk(await wvT.waitFor(() => (v.given[v.given.length - 1].on.length === all.length ? true : null), 5000, 20), "Zotero's links: " + say(v.given));
            assert.isBelow(Date.now() - t0, 1100, "one time limit (600 ms), not two");
        }
        finally { delete wv._wvCzHoldMs; if (own) wv._wvRefsListEarly = was; else delete wv._wvRefsListEarly; }
    });

    on11("10. a page still without its structure, the paper without a list: Zotero's links are given back", async (id, open) => {
        const v = open();
        v.page(false);
        assert.lengthOf(v.given[0].on, REAL.length + 1);
        use([], id);
        news(v);
        assert.deepEqual(v.given[v.given.length - 1].on, all, say(v.given));
        assert.lengthOf(v.given.filter((d) => d.sc), 0, "nothing shown was taken away");
    });

    /** LIST with `n` more works behind it, its objects new; `mark` in the title of the third, the work of the one citation Weavero adds on the page. */
    const long = (n = 200, mark = "") => LIST.map((e, k) => ({ ...e, text: mark && k === 2 ? e.text.replace("Drop impact", mark + " drop impact") : e.text }))
        .concat(Array.from({ length: n }, (_, k) => ({ text: "Dorvane, T., Quillop, A. & Westrim, B. " + (1950 + (k % 60)) + " Beads in tray " + k + ". J. Test Trays " + (k + 1) + ", 1-9.", rects: [[1, 72, 90, 540, 100]] })));
    /** One entry a step, the time limit at once; `fn` runs so. */
    async function slowly(fn) {
        wv._wvCzStepMs = 0; wv._wvCzHoldMs = 1;
        try { await fn(); }
        finally { delete wv._wvCzStepMs; delete wv._wvCzHoldMs; }
    }
    const matched = (id) => { const s = wv._wvCzReport()[id + ":0"]; return s ? s.matched : 0; };
    /** The page's areas now: kind, place, whose, and the works they go to. */
    const now = (v) => Array.from(v.sd.pages[0].overlays, (o) => [o.type, !!o._wvCiteAdded, JSON.stringify(Array.from(o.position.rects, (r) => Array.from(r, Math.round))), Array.from(o.references || [], (r) => String(r.text)).join("|")].join(" "));
    const neverTheTitle = (v) => { for (const d of v.given) for (const n of TITLE) assert.notInclude(d.on, n, "\"" + n + "\" of the title page linked: " + say(v.given)); };
    const allReal = (v) => { for (const d of v.given) for (const n of REAL) assert.include(d.on, n, "a real citation in every drawing: " + say(v.given)); };

    on11("13. a long list, read in small steps, the hold's time limit over meanwhile: no page matched before its end, the title's names never given; then as opened with it", async (id, open) => {
        await slowly(async () => {
            const v = open();
            v.page();
            const n = matched(id);
            use(long(), id);
            news(v);
            assert.strictEqual(matched(id), n, "not matched against the list in the task that brought it");
            assert.lengthOf(v.given, 1, "nothing drawn yet: " + say(v.given));
            assert.isOk(await wvT.waitFor(() => (matched(id) > n ? true : null), 20000, 5), "matched once it is read");
            neverTheTitle(v); allReal(v);
            assert.isOk(now(v).some((s) => s.includes(" true ")), "Weavero's citations are there: " + say(now(v)));
            const w = open();
            w.page();
            assert.deepEqual(now(v), now(w), "as a view opened with the list known");
            neverTheTitle(w);
            const drawn = v.given.length;
            await wvT.sleep(400);   // fixed-wait: past the limit's second look (250 ms), nothing may come
            assert.lengthOf(v.given, drawn, "nothing more: " + say(v.given));
        });
    });

    on11("14. the tab closed while its list is read: nothing more is drawn; opened again, the page is right", async (id, open) => {
        await slowly(async () => {
            const v = open(), list = long();
            v.page();
            use(list, id);
            news(v);
            const n = matched(id);
            v.end();
            await wvT.sleep(400);   // fixed-wait: the whole reading would be over
            assert.lengthOf(v.given, 1, "nothing drawn in the closed one: " + say(v.given));
            assert.strictEqual(matched(id), n, "nor matched");
            const w = open();
            w.page();
            assert.isOk(await wvT.waitFor(() => (now(w).some((s) => s.includes(" true ")) ? true : null), 20000, 5), "opened again: " + say(w.given));
            neverTheTitle(w); allReal(w);
        });
    });

    on11("15. another paper opened while the list of the first is read: each page has the works of its own list", async (id, open) => {
        const id2 = ++next;
        const v = open(), w = view(id2);
        try {
            await slowly(async () => {
                v.page();
                use(long(200, "Primo"), id);
                news(v);
                w.page();
                use(long(150, "Secondo"), id2);
                news(w);
                const done = (x) => (now(x).some((s) => s.includes(" true ")) ? true : null);
                assert.isOk(await wvT.waitFor(() => done(v) && done(w), 20000, 5), "both: " + say([v.given, w.given]));
            });
            for (const [x, own, other] of [[v, "Primo", "Secondo"], [w, "Secondo", "Primo"]]) {
                const ours = now(x).filter((s) => s.includes(" true ")).join("\n");
                assert.include(ours, own, "its own work");
                assert.notInclude(ours, other, "not the other paper's");
                neverTheTitle(x); allReal(x);
            }
        }
        finally { forget(id2); w.end(); }
    });

    on11("16. a list that cannot be read: Zotero's links are given back", async (id, open) => {
        await slowly(async () => {
            const v = open(), list = long(40);
            v.page();
            Object.defineProperty(list[20], "rects", { get() { throw new Error("wv-test: an entry that cannot be read"); } });
            use(list, id);
            news(v);
            assert.isOk(await wvT.waitFor(() => (v.given[v.given.length - 1].on.length === all.length ? true : null), 10000, 10), "all of Zotero's: " + say(v.given));
        });
    });

    on11("17. the list replaced by a long one: the page keeps its citations until that one is read, and no name of the title is given", async (id, open) => {
        await slowly(async () => {
            const v = open();
            use(LIST, id);
            v.page();
            assert.isOk(await wvT.waitFor(() => (now(v).some((s) => s.includes(" true ")) ? true : null), 10000, 5), "the first list's");
            const before = now(v), drawn = v.given.length, n = matched(id);
            use(long(), id);
            news(v);
            assert.deepEqual(now(v), before, "the same while the new one is read");
            assert.lengthOf(v.given, drawn);
            assert.isOk(await wvT.waitFor(() => (matched(id) > n ? true : null), 20000, 5), "then with the new one");
            neverTheTitle(v); allReal(v);
        });
    });

    it("8. a real opening: Weavero's layer is on before page 1 has a link, and no link is ever on the authors under the title", function () {
        if (!g) {   // version: Zotero 10 has no page data
            assert.isUndefined(seen.ms.layer, "nothing of the citations' is on a view without page data");
            assert.isDefined(seen.ms["page drawn"], "the page is drawn");
            return;
        }
        globalThis.debug("[wv-test] cite-noflash real page, the citations' boxes at each change: " + JSON.stringify(seen.lists));
        assert.isDefined(seen.ms.structure, "fixture: the page got its structure data: " + JSON.stringify(seen.ms));
        assert.isDefined(seen.ms.layer, "the layer on: " + JSON.stringify(seen.ms));
        // 0 to 1 ms after the reader's data in four runs, 238 to 245 ms in three when wired later in the opening (2026-12-30).
        assert.isAtMost(seen.ms.layer - seen.ms.data, 100, "the layer on as soon as the reader has its data: " + JSON.stringify(seen.ms));
        assert.isDefined(seen.ms.citations, "fixture: page 1 got citations: " + JSON.stringify(seen.ms));
        assert.strictEqual(seen.unwired, 0, "never a page with links or structure and without the layer: " + JSON.stringify(seen.ms));
        assert.strictEqual(seen.names, 0, "never a link on the authors' line: " + JSON.stringify(seen.lists));
    });

    it("11. the reader split: the second view's page 1 the same", async function () {
        if (!g) { this.skip(); return; }   // version: Zotero 10 has no page data
        const s = newSeen(), ir = Cu.waiveXrays(reader._internalReader), t0 = Date.now();
        ir.toggleHorizontalSplit(true);
        try { await watch(s, t0, "_secondaryView"); }
        finally { ir.toggleHorizontalSplit(false); }
        globalThis.debug("[wv-test] cite-noflash split (ms): " + JSON.stringify(s.ms) + ", unwired " + s.unwired + ", lists " + JSON.stringify(s.lists));
        assert.isDefined(s.ms.citations, "fixture: its page 1 got citations: " + JSON.stringify(s.ms));
        assert.strictEqual(s.unwired, 0, "never without the layer: " + JSON.stringify(s.ms));
        assert.strictEqual(s.names, 0, "never a link on the authors' line: " + JSON.stringify(s.lists));
    });
});
