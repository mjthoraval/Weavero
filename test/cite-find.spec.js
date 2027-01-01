/* global describe, it, before, after, assert, Zotero, wvT, Components */

// The in-text citations and the figure / table / equation / section references that
// Zotero 11 misses, added by Weavero in the reader's page data (branch citefind; MJT
// 2026-12-04, "Weavero detects the citations itself"; plan
// work/citefind-plan-2026-12-04.md section 7, items 1-11). The matcher itself is
// test/unit/cite-find.unit.ts; this is the reader side (modules/cite-zones.ts): the
// citeZones layer of the view's PDFDocumentData._composePage, fed synthetic pages in the
// reader's own compartment, as test/cite-zones.spec.js does. A page composed at an index
// with no structure data of Zotero's comes back from Zotero as it was handed in, so the
// fixtures carry `semanticFlowRevision` themselves where a page "has its structure data"
// (Zotero's composePage sets it, semantic-overlays.mjs). The paper's reference list is
// handed to Weavero as refs.ts keeps it (`_wvRefsEntriesNow`, set again before each
// compose: the reader's own read of the test PDF may replace it at any time).
// Contracts:
//  1. an addition lives in the reader's compartment, Zotero's shape, `_wvCiteAdded`;
//  2. nothing is added without structure data, nor with References off (D1, D4);
//  3. Zotero's false numbered citation (an exponent) is hidden, the real "[2]" added;
//  4. a page composed three times hands back the SAME objects, matched once (B1);
//  5. one area per line, as Zotero's; the PDF's year link inside it dropped (A4);
//  6. a candidate crossing one of Zotero's citations is skipped, Zotero's kept as it is;
//     a real one beside a hidden false one is added (B7);
//  7. the list arriving late composes the pages again once no pointer is down (A2),
//     `semanticChanged` false where nothing of Zotero's was hidden (B3);
//  8. the citation popup shows the entry with Weavero's rows; the click and a modified
//     click go to the entry (B8); 8b: the same from real events -- a click lands on the
//     entry under Zotero's mark (5 s), Tab reaches the citation, Enter opens its popup;
//     8d: in a caption (text the finder skips) Zotero's links on a name, to every work with
//     that name, give way to the one work of the names and the year;
//  9. References switched off then on with a reader open composes again (B2);
// 10. the reader's teardown gives Zotero's page back;
// 11. a figure reference: the PDF's link on its number stretched over "Figure 4(a)", an
//     unlinked "Figure 3" pointed at its caption (section 4);
// 12. such a target outlives its page's release, arrives with a page loaded later (that
//     page composed again, its match reused), and comes from the structure data for a page
//     never loaded (review 2026-12-04);
// 13. an OCR text layer whose spaces were lost (Medwin et al. 1992, MJT 2026-12-05): a name
//     glued to "et al." or to the word before it, a list entry whose initial moved, each
//     added; Zotero's own citation beside them kept as it is.
// 14. Zotero's matched link on a figure panel "Fig. 6(d)" sent to a body paragraph
//     (Backhaus et al. 2011, MJT 2026-12-05 "A reference to a figure still highlights a full
//     paragraph"): left out, the PDF's own link on the number stretched over the reference;
//     the matched "Fig. 6" whose destination is the caption kept, marked `_wvCzOnCaption`
//     for the preview net (review of cites1205, 2026-12-05).
// 15. "Supplementary Fig. 8" / "Extended Data Fig. 8" are their own series: each to its own
//     caption (the structure data's), Zotero's matched link to the supplementary caption kept,
//     "Fig. 8" to the main FIGURE 8 only (review of cites1205, 2026-12-05).

describe("Weavero — the citations and references Zotero misses (citefind)", function () {
    this.timeout(120000);
    const Cu = Components.utils;
    /** @type {any} */ let wv;
    /** @type {any} */ let att;
    /** @type {any} */ let reader;
    /** @type {any} */ let pv;
    /** @type {any} */ let dd;
    /** @type {any} */ let g;
    /** @type {any} */ let ir;

    // ---- synthetic pages (laid out as pdf.js gives them: PDF points, y up) ----

    const CW = 5, CH = 10, LS = 14, TOP = 700, X0 = 72;
    /** One line's markup: ^{..} raised, _{..} lowered. */
    function runs(s) {
        const out = [];
        const re = /\^\{([^}]*)\}|_\{([^}]*)\}|([^^_]+)/g;
        let m;
        while ((m = re.exec(s))) {
            if (m[1] !== undefined) out.push({ t: m[1], sup: true });
            else if (m[2] !== undefined) out.push({ t: m[2], sub: true });
            else out.push({ t: m[3] });
        }
        return out;
    }
    /** A page's characters, one line per string, and `box(s, nth)`: the box of the
     *  nth occurrence of `s` (its spaces ignored). `top`: the first line's bottom (a
     *  synthetic page: off the test PDF's 200 x 200 page unless a spec says otherwise). */
    function build(lines, top = TOP) {
        const chars = [];
        lines.forEach((line, k) => {
            const y1 = top - LS * k;
            let x = X0;
            const first = chars.length;
            for (const r of runs(line)) {
                for (const c of Array.from(r.t)) {
                    if (c === " ") {
                        if (chars.length > first) chars[chars.length - 1].spaceAfter = true;
                        x += 3;
                        continue;
                    }
                    const small = r.sup || r.sub;
                    const w = small ? 3.5 : CW;
                    const rect = r.sup ? [x, y1 + 4, x + w, y1 + 11] : r.sub ? [x, y1 - 3, x + w, y1 + 4] : [x, y1, x + w, y1 + CH];
                    chars.push({ c, rect, sup: !!r.sup, sub: !!r.sub, fontName: "ABCDEF+CMR10", fontSize: small ? 7 : 10, spaceAfter: false, lineBreakAfter: false });
                    x += w;
                }
            }
            const last = chars[chars.length - 1];
            last.lineBreakAfter = true;
            last.spaceAfter = false;
        });
        const text = chars.map((c) => c.c).join("");
        const box = (s, nth = 0) => {
            const k = s.replace(/ /g, "");
            let i = -1;
            for (let n = 0; n <= nth; n++) i = text.indexOf(k, i + 1);
            if (i < 0) throw new Error("not on the page: " + s);
            const cs = chars.slice(i, i + k.length);
            return [Math.min(...cs.map((c) => c.rect[0])), Math.min(...cs.map((c) => c.rect[1])), Math.max(...cs.map((c) => c.rect[2])), Math.max(...cs.map((c) => c.rect[3]))];
        };
        return { chars, box };
    }

    /** The reference lists, their boxes on page 1 of the test PDF (index 0). */
    const entryRect = (k) => [0, 72, 200 - 14 * k, 540, 210 - 14 * k];
    const NUM = ["[1] J. Adams, Drop impact on a heated plate, J. Test Mech. 812 (2016) 101.",
        "[2] K. Brown, Bubble entrapment beneath falling drops, J. Test Mech. 820 (2017) 12.",
        "[3] L. Clark, Splashing on thin films, J. Test Mech. 830 (2018) 7.",
        "[4] M. Dunn, Jets from bursting bubbles, J. Test Mech. 840 (2019) 33."]
        .map((text, k) => ({ label: "[" + (k + 1) + "]", text, rects: [entryRect(k)] }));
    const AY = ["Thoranel, M.-J. & Thoroddsen, S. T. 2013 Contraction of an air disk caught between two liquid surfaces. Phys. Rev. E 88, 061001.",
        "Kelvor, J. B. & Mikvas, M. 1983 Bubble oscillations of large amplitude. J. Acoust. Soc. Am. 68, 628-633.",
        "Larvie, J. B. 1990 Surface tension driven flow in a wedge. Q. J. Mech. Appl. Maths 43, 251-273."]
        .map((text, k) => ({ text, rects: [entryRect(k)] }));
    /** An entry's position, as Weavero hands it to the reader (lib/ref-dest.ts wvRefEntryPosition). */
    const posOf = (e) => ({ pageIndex: e.rects[0][0], rects: [e.rects[0].slice(1)] });

    /** The paper's list as refs.ts keeps it, for attachment `id` (the test PDF by default). */
    function use(list, id) {
        if (!wv._wvRefsEntriesNow) wv._wvRefsEntriesNow = new Map();
        wv._wvRefsEntriesNow.set(id || att.id, list);
    }
    /** A page in the reader's compartment; `rev: false` -- no structure data. */
    function pdOf(b, overlays = [], rev = true) {
        const o = { viewBox: [0, 0, 612, 792], chars: b.chars, overlays };
        if (rev) o.semanticFlowRevision = 1;
        return Cu.cloneInto(o, g);
    }
    const compose = (pi, pd) => Cu.waiveXrays(dd._composePage(pi, pd));
    /** Zotero's page as it is: the same object, or -- version: 11.0-beta.11 desktop, where Zotero copies each page
     *  it composes (reader 3fd95ec2, _composePage + composeLegacyLinks) -- the same characters and the same overlay
     *  objects, none added. */
    function assertAsItIs(out, pd, msg) {
        const inp = Cu.waiveXrays(pd);
        if (!dd._linkScan) return assert.strictEqual(out, inp, msg);
        assert.strictEqual(out.chars, inp.chars, msg + " (its characters)");
        const a = Array.from(out.overlays), b = Array.from(inp.overlays);
        assert.strictEqual(a.length, b.length, msg + " (as many overlays)");
        a.forEach((o, i) => assert.strictEqual(o, b[i], msg + " (overlay " + i + ")"));
    }
    const added = (out) => Array.from(out.overlays || []).filter((o) => o._wvCiteAdded);
    const rects = (o) => Array.from(o.position.rects, (r) => Array.from(r, Number));
    const near = (a, b, tol = 0.6) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= tol);
    const zCite = (pi, rect, e) => ({ type: "citation", source: "sdt", position: { pageIndex: pi, rects: [rect] }, references: [{ text: e.text, position: posOf(e) }] });

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvWireCiteZones", "_wvCzFix", "_wvCzRecompose", "_wvCzRefresh", "_wvCzRefreshDoc", "_wvCzReport", "_wvCzForget",
            "_wvReaderUnwireInternals", "_wvLinkClickTarget", "_wvRefsIndexEnsure", "_wvReaderViewsRewire", "_wvSetupReaderLinkClicks", "_wvRefsPrepare"]) wvT.method(m);
        att = await wvT.createTestPDFItem("wv-cite-find");
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(reader, "a reader");
        ir = Cu.waiveXrays(reader._internalReader);
        pv = await wvT.waitFor(() => (ir._primaryView && ir._primaryView._iframeWindow ? ir._primaryView : null), 20000);
        assert.isOk(pv, "the reader's view");
        // version: Zotero 10 has no structure data (no _documentData), nothing to add there.
        if (!pv._documentData) {
            if (parseInt(String(Zotero.version), 10) >= 11) wvT.absent("the reader view's _documentData");
            this.skip();   // version: Zotero 10
            return;
        }
        dd = pv._documentData;
        g = Cu.getGlobalForObject(dd);
        await wvT.waitFor(() => (wvT.lib().wvWrapLayers(dd, "_composePage").some((l) => l.layer === "citeZones") ? true : null), 10000);
        assert.isOk(await wvT.waitFor(() => !!dd.pages[0], 20000), "page 1 composed");
    });

    after(async function () {
        try { if (wv && wv._wvRefsEntriesNow && att) wv._wvRefsEntriesNow.delete(att.id); } catch (e) {}
        try { wvT.closeReaderTab(reader); } catch (e) {}
        if (att) await wvT.erase(att);
    });

    it("1. an added citation lives in the reader's compartment, in Zotero's shape, flagged _wvCiteAdded", function () {
        const B = build(["as shown in [2] and in other work"]);
        use(NUM);
        const out = compose(901, pdOf(B));
        const a = added(out);
        assert.lengthOf(a, 1, "one citation added");
        assert.strictEqual(a[0].type, "citation");
        assert.strictEqual(a[0].source, "sdt");
        assert.strictEqual(Cu.getGlobalForObject(a[0]), g, "built in the reader's compartment");
        assert.strictEqual(Number(a[0].position.pageIndex), 901);
        assert.isTrue(near(rects(a[0])[0], B.box("[2]")), "its area is \"[2]\": " + JSON.stringify(rects(a[0])));
        assert.strictEqual(a[0].references.length, 1);
        assert.strictEqual(String(a[0].references[0].text), NUM[1].text, "entry [2]'s text");
        assert.deepEqual(JSON.parse(JSON.stringify(a[0].references[0].position)), posOf(NUM[1]), "entry [2]'s place");
        assert.strictEqual(a[0].references[0].chars.length, NUM[1].text.length, "its characters, as Zotero's references carry them");
        assert.match(String(a[0].references[0].sourceKey), /^wv:/, "a key of its own (zotero/reader#265)");
    });

    it("2. nothing is added without structure data, nor with References off (D1, D4)", async function () {
        const B = build(["as shown in [2] and in other work"]);
        use(NUM);
        const pd = pdOf(B, [], false);
        assertAsItIs(compose(902, pd), pd, "no structure data: Zotero's page as it is");
        await wvT.withPref("weavero.enableReferences", false, async () => {
            use(NUM);
            const out = compose(903, pdOf(B));
            assert.lengthOf(added(out), 0, "References off");
        });
        // fixed-wait: the settings' own pass (refs.ts _wvRefsApplyPrefs, 50 ms) after the restore.
        await wvT.sleep(200);
    });

    it("3. SIAM p. 1 (case 2): the exponent's false citation is hidden, the real \"[2]\" added", function () {
        const B = build(["the radius grows as t^{2/3} [2] for small times"]);
        use(NUM);
        const falseOne = zCite(904, B.box("2/"), NUM[1]);
        const out = compose(904, pdOf(B, [falseOne]));
        const list = Array.from(out.overlays);
        assert.notOk(list.some((o) => !o._wvCiteAdded && o.type === "citation"), "Zotero's \"2/\" is left out");
        const a = added(out);
        assert.lengthOf(a, 1);
        assert.isTrue(near(rects(a[0])[0], B.box("[2]")), "the real [2]");
    });

    it("4. composed three times: the SAME overlay objects, matched once (B1)", function () {
        const B = build(["see [1] and [3] for this"]);
        use(NUM);
        const pd = pdOf(B);
        const o1 = compose(905, pd), o2 = compose(905, pd), o3 = compose(905, pd);
        const a1 = added(o1);
        assert.lengthOf(a1, 2);
        assert.strictEqual(added(o2)[0], a1[0], "the same object, second compose");
        assert.strictEqual(added(o3)[1], a1[1], "the same object, third compose");
        assert.strictEqual(Cu.waiveXrays(o3.overlays), Cu.waiveXrays(o1.overlays), "the same list");
        const st = wv._wvCzReport()[att.id + ":905"];
        assert.isOk(st, "the page's counts");
        assert.strictEqual(st.matched, 1, "matched once");
        assert.strictEqual(st.reused, 2, "reused twice");
    });

    it("5. one area per line, as Zotero's, and the PDF's year link inside it dropped (A4)", function () {
        const B = build(["as in (Thoranel & Thoroddsen 2013; and Kelvor &", "Mikvas (1983) showed it"]);
        use(AY);
        const link = { type: "internal-link", source: "annotation", position: { pageIndex: 906, rects: [B.box("2013;")] }, destinationPosition: posOf(AY[0]) };
        const out = compose(906, pdOf(B, [link]));
        const a = added(out);
        assert.lengthOf(a, 2, "two citations added");
        assert.strictEqual(String(a[0].references[0].text), AY[0].text);
        const r0 = rects(a[0]);
        assert.lengthOf(r0, 1);
        assert.isTrue(near(r0[0], B.box("Thoranel & Thoroddsen 2013")), "from the first name to the year: " + JSON.stringify(r0));
        assert.strictEqual(String(a[1].references[0].text), AY[1].text);
        assert.lengthOf(rects(a[1]), 2, "\"Kelvor &\" / \"Mikvas (1983)\": a rect per line");
        assert.notOk(Array.from(out.overlays).some((o) => o.type === "internal-link" && o.source === "annotation"), "the year's own link is dropped");
    });

    it("6. a candidate crossing one of Zotero's citations is skipped, Zotero's kept as it is; a real one beside a false one added (B7)", function () {
        const B = build(["see [1] and [2] at t_{1} [3] now"]);
        use(NUM);
        const right = zCite(907, B.box("[1]"), NUM[0]);
        const wrong = zCite(907, B.box("t1"), NUM[0]);
        const pd = pdOf(B, [right, wrong]);
        const out = compose(907, pd);
        const list = Array.from(out.overlays);
        assert.include(list, Cu.waiveXrays(pd).overlays[0], "Zotero's [1], the same object");
        assert.notInclude(list, Cu.waiveXrays(pd).overlays[1], "Zotero's \"t1\" left out");
        const a = added(out);
        assert.deepEqual(a.map((o) => String(o.references[0].text)), [NUM[1].text, NUM[2].text], "[2] and [3] added, [1] not twice");
        assert.isTrue(near(rects(a[1])[0], B.box("[3]")), "the [3] beside the hidden \"t1\"");
    });

    /** A document data of the reader's shape, in its compartment: page `k` of `pages` has
     *  structure data; `_composePage` hands back the basic page (which carries the
     *  revision), `_onPageData` and `_isInteractionActive` are recorded / driven. */
    function stubDoc(pages) {
        const W = Cu.waiveXrays(g);
        const sd = Cu.waiveXrays(new W.Object());
        sd.pages = new W.Object(); sd._basicPages = new W.Object(); sd._semanticPages = new W.Object();
        const st = { active: false, calls: [] };
        sd._composePage = Cu.exportFunction(function (_i, p) { return p; }, g);
        sd._isInteractionActive = Cu.exportFunction(() => st.active, g);
        sd._onPageData = Cu.exportFunction((i, _p, o) => { st.calls.push({ i: Number(i), sc: !!(o && o.semanticChanged) }); }, g);
        pages.forEach((pd, k) => {
            sd._basicPages[k] = pd;
            sd._semanticPages[k] = Cu.cloneInto({}, g);
            sd.pages[k] = pd;
        });
        return { sd, st };
    }

    it("7. the list arriving late: the pages composed again once the click is over, quietly where nothing of Zotero's was hidden (A2, B3)", async function () {
        const FAKE = 900000000 + Math.floor(Math.random() * 1000);
        try {
            wv._wvRefsEntriesNow && wv._wvRefsEntriesNow.delete(FAKE);
            const B0 = build(["as shown in [2] here"]);
            const B1 = build(["the radius grows as t^{2/3} [2] then"]);
            const { sd, st } = stubDoc([pdOf(B0), pdOf(B1, [zCite(1, B1.box("2/"), NUM[1])])]);
            wv._wvWireCiteZones({ itemID: FAKE, _internalReader: { _primaryView: { _documentData: sd } } });
            assert.isOk(wvT.lib().wvWrapLayers(sd, "_composePage").some((l) => l.layer === "citeZones"), "the layer on the stand-in");
            assert.lengthOf(added(sd.pages[0]), 0, "no list yet: nothing added");
            st.calls.length = 0;
            use(NUM, FAKE);
            st.active = true;
            wv._wvCzRefreshDoc(sd);
            // fixed-wait: long enough for several of the wait's own 50 ms rounds.
            await wvT.sleep(300);
            assert.lengthOf(st.calls, 0, "nothing composed while the pointer is down");
            assert.lengthOf(added(sd.pages[0]), 0);
            st.active = false;
            assert.isOk(await wvT.waitFor(() => st.calls.length >= 2, 5000, 20), "both pages composed again: " + JSON.stringify(st.calls));
            const by = Object.fromEntries(st.calls.map((c) => [c.i, c.sc]));
            assert.strictEqual(by[0], false, "page 1: only additions, semanticChanged false (an open popup stays)");
            assert.strictEqual(by[1], true, "page 2: Zotero's \"2/\" left out, semanticChanged true");
            assert.lengthOf(added(sd.pages[0]), 1);
            assert.lengthOf(added(sd.pages[1]), 1);
            // Nothing new: nothing composed, nothing told.
            st.calls.length = 0;
            wv._wvCzRefreshDoc(sd);
            assert.lengthOf(st.calls, 0, "no change, no publish");
        }
        finally { try { wv._wvRefsEntriesNow.delete(FAKE); } catch (e) {} }
    });

    it("7b. a paper of several pages: the page in sight at once, each other one in a task of its own, the nearest first", async function () {
        const FAKE = 900002000 + Math.floor(Math.random() * 1000), own = Object.prototype.hasOwnProperty.call(wv, "_wvCzTurn"), turn = wv._wvCzTurn, per = [];
        try {
            wv._wvRefsEntriesNow && wv._wvRefsEntriesNow.delete(FAKE);
            const { sd, st } = stubDoc([0, 1, 2, 3, 4].map((k) => pdOf(build(["page " + k + ", as shown in [2] here"]))));
            const order = () => st.calls.map((c) => c.i);
            wv._wvCzInSight = () => 3;
            wv._wvWireCiteZones({ itemID: FAKE, _internalReader: { _primaryView: { _documentData: sd } } });
            assert.isOk(await wvT.waitFor(() => st.calls.length >= 5, 5000, 20), "fixture: wired, every page given once: " + order());
            if (turn) wv._wvCzTurn = function (d) { const n = st.calls.length; turn.call(this, d); per.push(st.calls.length - n); };

            st.calls.length = 0;
            use(NUM, FAKE);
            wv._wvCzRefreshDoc(sd);
            assert.deepEqual(order(), [3], "the page in sight, and no other in this task");
            assert.isOk(await wvT.waitFor(() => st.calls.length >= 5, 5000, 20), "all of them: " + order());
            assert.deepEqual(order(), [3, 2, 4, 1, 0], "the nearest first");
            assert.isAtMost(Math.max(...per), 1, "one a task: " + per);
            for (let k = 0; k < 5; k++) assert.lengthOf(added(sd.pages[k]), 1, "page " + k);

            // A press between two pages: the others once it is over. (No references any more: a list only forgotten keeps its citations a while, cite-noflash 18.)
            use([], FAKE);
            st.calls.length = 0;
            wv._wvCzRefreshDoc(sd);
            st.active = true;
            await wvT.sleep(300);   // fixed-wait: what must not come
            assert.deepEqual(order(), [3], "nothing composed while the pointer is down");
            st.active = false;
            assert.isOk(await wvT.waitFor(() => st.calls.length >= 5, 5000, 20), "the others then: " + order());

            // A teardown in the middle: all that is left in its own task, nothing after it.
            use(NUM, FAKE);
            st.calls.length = 0;
            wv._wvCzRefreshDoc(sd);
            wv._wvCzRecompose(sd, { quiet: true });
            assert.sameMembers(order(), [0, 1, 2, 3, 4], "every page, at once");
            await wvT.sleep(200);   // fixed-wait: what must not come
            assert.lengthOf(st.calls, 5, "none left for later");
        }
        finally {
            delete wv._wvCzInSight;
            if (own) wv._wvCzTurn = turn; else delete wv._wvCzTurn;
            try { wv._wvRefsEntriesNow.delete(FAKE); } catch (e) { Zotero.debug("[wv-test] cite-find 7b: " + e); }
        }
    });

    it("7c. a paper just opened: a press that begins after its first page holds the others back until it is over", async function () {
        const FAKE = 900003000 + Math.floor(Math.random() * 1000);
        try {
            wv._wvRefsEntriesNow && wv._wvRefsEntriesNow.delete(FAKE);
            const { sd, st } = stubDoc([0, 1, 2, 3].map((k) => pdOf(build(["page " + k + ", as shown in [2] here"]))));
            const order = () => st.calls.map((c) => c.i);
            wv._wvCzInSight = () => 1;
            wv._wvWireCiteZones({ itemID: FAKE, _internalReader: { _primaryView: { _documentData: sd } } });
            st.active = true;
            await wvT.sleep(300);   // fixed-wait: what must not come
            assert.deepEqual(order(), [1], "the page in sight before the press, nothing under it");
            st.active = false;
            assert.isOk(await wvT.waitFor(() => st.calls.length >= 4, 5000, 20), "the others then: " + order());
            assert.deepEqual(order(), [1, 0, 2, 3], "each once, the nearest first");
            assert.isTrue(st.calls.every((c) => c.sc), "told as changed: this is what drops a popup under a press");
        }
        finally {
            delete wv._wvCzInSight;
            try { wv._wvRefsEntriesNow.delete(FAKE); } catch (e) { Zotero.debug("[wv-test] cite-find 7c: " + e); }
        }
    });

    it("8. the citation popup shows the entry with Weavero's rows; a click goes to the entry, a modified click too (B8)", async function () {
        await wv._wvRefsIndexEnsure();
        const B = build(["as shown in [1] in the plate case"]);
        use(NUM);
        const out = compose(0, pdOf(B));
        const a = added(out)[0];
        assert.isOk(a, "an added citation on page 1");
        const pages = pv._pdfPages;
        const old = pages[0];
        const state = () => { try { return ir._state.primaryViewOverlayPopup || null; } catch (e) { return null; } };
        pages[0] = out;
        try {
            const b = B.box("[1]");
            const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
            const hit = pv._getSelectableOverlay(Cu.cloneInto({ pageIndex: 0, rects: [[cx, cy, cx, cy]] }, g));
            assert.strictEqual(Cu.waiveXrays(hit), a, "the hover and the click pick the added citation");
            assert.deepEqual(JSON.parse(JSON.stringify(a.references[0].position)), posOf(NUM[0]), "a click navigates to references[0].position: entry [1]");
            const t = wv._wvLinkClickTarget(pv, a);
            assert.deepEqual(t && JSON.parse(JSON.stringify(t.position)), posOf(NUM[0]), "a modified click opens entry [1] (reader.ts _wvLinkClickTarget)");
            await pv._openOverlayPopup(a);
            const s = await wvT.waitFor(() => { const x = state(); return x && x.type === "citation" ? x : null; }, 10000, 50);
            assert.isOk(s, "Zotero's citation popup");
            assert.strictEqual(String(s.references[0].text), NUM[0].text);
            const doc = reader._iframeWindow.document;
            const pop = await wvT.waitFor(() => doc.querySelector(".citation-popup"), 10000, 50);
            assert.isOk(pop, "drawn");
            assert.isOk(await wvT.waitFor(() => pop.querySelector("[class*='wv-refs']"), 10000, 50), "Weavero's rows on it");
        }
        finally {
            try { pv._onSetOverlayPopup(null); } catch (e) {}
            pages[0] = old;
        }
    });

    it("8c. two citations a hair over each other: Weavero's stops at its neighbour's edge and still answers right beside it, Zotero's is not touched (refpopup359)", function () {
        const B = build(["see [1] here", "and [3] too"], 120);
        // The second line 1 pt over the first one.
        for (const c of B.chars) if (c.rect[1] < 115) { c.rect[1] += 5; c.rect[3] += 5; }
        const one = B.box("[1]"), three = B.box("[3]"), x = (one[0] + one[2]) / 2;
        assert.deepEqual([one[1], three[3]], [120, 121], "the fixture");
        use(NUM);
        const out = compose(0, pdOf(B)), a = added(out);
        assert.deepEqual(a.map((o) => rects(o)), [[[one[0], 121, one[2], one[3]]], [three]], "the first is cut, the second whole");
        const old = pv._pdfPages[0];
        pv._pdfPages[0] = out;
        try {
            const at = (y) => Cu.waiveXrays(pv._getSelectableOverlay(Cu.cloneInto({ pageIndex: 0, rects: [[x, y, x, y]] }, g)));
            assert.strictEqual(at(121.2), a[0], "right above the cut edge: [1]");
            assert.strictEqual(at(120.8), a[1], "right under it: [3]");
            for (const [y, e] of [[121.2, NUM[0]], [120.8, NUM[2]]]) {
                const t = wv._wvLinkClickTarget(pv, at(y));
                assert.deepEqual(t && JSON.parse(JSON.stringify(t.position)), posOf(e), "a click there goes to its entry");
            }
        }
        finally { pv._pdfPages[0] = old; }
        assert.strictEqual(added(compose(0, pdOf(B)))[0], a[0], "composed again: the same object (B1)");
        // Its neighbour is Zotero's own.
        use(NUM);
        const pd = pdOf(B, [zCite(917, three, NUM[2])]), l = Array.from(compose(917, pd).overlays);
        assert.include(l, Cu.waiveXrays(pd).overlays[0], "Zotero's own object, as it was");
        assert.deepEqual(l.filter((o) => o._wvCiteAdded).map((o) => rects(o)), [[[one[0], 121, one[2], one[3]]]], "Weavero's is the one cut");
    });

    it("8d. a citation in a caption, its name linked by Zotero to every work with that name: a click goes to the one work of the names and the year (wrongwork364)", async function () {
        const list = ["Larvie, J. B., Kelvor, J. B. & Mikvas, M. 1990 Flow in a wedge. Q. J. Mech. Appl. Maths 41, 318-340.",
            "Larvie, J. B., Kelvor, J. B. & Mikvas, M. 1994 Flow in a cone. Q. J. Mech. Appl. Maths 47, 1-20.",
            "Mikvas, M., Larvie, J. B. & Kelvor, J. B. 1997 Flow in a jar. Q. J. Mech. Appl. Maths 50, 1-20."]
            .map((text, k) => ({ text, rects: [entryRect(k)] }));
        const B = build(["Flow in a cone.", "From Larvie et al. (1994)"], 134);
        // The caption's line is marked by Zotero itself, on the copy of the characters its composePage makes
        // from the page's structure data: a mark on the page handed in is one Weavero never reads (until
        // 2026-12-30 this case did that, and ran as body text).
        assert.isOk(await wvT.waitFor(() => dd._semanticDocument, 20000), "Zotero's structure document");
        const inCaption = (pi, pd) => {
            const had = Object.prototype.hasOwnProperty.call(dd._semanticPages, pi), was = dd._semanticPages[pi];
            dd._semanticPages[pi] = Cu.cloneInto({ pageIndex: pi, overlays: [], textFlowRects: { auxiliary: [[0, 119, 612, 131]] } }, g);
            try {
                const o = compose(pi, pd);
                assert.strictEqual(Array.from(o.chars).filter((c) => c.flowClass === "auxiliary").map((c) => c.c).join(""), "FromLarvieetal.(1994)", "the fixture: the second line alone is a caption");
                return o;
            }
            finally { if (had) dd._semanticPages[pi] = was; else delete dd._semanticPages[pi]; }
        };
        const all = zCite(0, B.box("Larvie"), list[0]);
        all.references = list.map((e) => ({ text: e.text, position: posOf(e) }));
        const year = zCite(0, B.box("1994"), list[1]);
        use(list);
        const out = inCaption(0, pdOf(B, [all, year])), a = added(out);
        assert.deepEqual(a.map((o) => Array.from(o.references, (r) => String(r.text))), [[list[1].text]], "one citation added, of one work");
        assert.lengthOf(Array.from(out.overlays).filter((o) => o.type === "citation"), 1, "Zotero's two left out");
        const old = pv._pdfPages[0];
        pv._pdfPages[0] = out;
        try {
            for (const s of ["Larvie", "et al.", "1994"]) {
                const b = B.box(s), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2;
                const hit = Cu.waiveXrays(pv._getSelectableOverlay(Cu.cloneInto({ pageIndex: 0, rects: [[x, y, x, y]] }, g)));
                assert.strictEqual(hit, a[0], "the pointer on \"" + s + "\" meets it");
                assert.deepEqual(JSON.parse(JSON.stringify(hit.references[0].position)), posOf(list[1]), "a click on \"" + s + "\" goes to the work of 1994");
                const t = wv._wvLinkClickTarget(pv, hit);
                assert.deepEqual(t && JSON.parse(JSON.stringify(t.position)), posOf(list[1]), "a modified click too");
            }
        }
        finally { pv._pdfPages[0] = old; }
        // The same caption, Zotero's links right: they stay.
        use(list);
        const right = pdOf(B, [zCite(918, B.box("Larvie"), list[1])]), kept = inCaption(918, right);
        assert.lengthOf(added(kept), 0, "nothing added");
        assert.include(Array.from(kept.overlays), Cu.waiveXrays(right).overlays[0], "Zotero's own object, as it was");
    });

    it("9. References switched off then on with a reader open: the pages composed again without, then with, the additions (B2)", async function () {
        const FAKE = 900001000 + Math.floor(Math.random() * 1000);
        const asked = [];
        wv._wvCzRefresh = (id) => { asked.push(id); };
        try {
            const B0 = build(["as shown in [3] here"]);
            const { sd, st } = stubDoc([pdOf(B0)]);
            use(NUM, FAKE);
            wv._wvWireCiteZones({ itemID: FAKE, _internalReader: { _primaryView: { _documentData: sd } } });
            assert.lengthOf(added(sd.pages[0]), 1, "added, References on");
            st.calls.length = 0;
            await wvT.withPref("weavero.enableReferences", false, async () => {
                assert.isOk(await wvT.waitFor(() => asked.includes(null), 5000, 20), "the switch asks every reader again");
                wv._wvCzRefreshDoc(sd);
                assert.lengthOf(added(sd.pages[0]), 0, "off: the addition goes");
                assert.deepEqual(st.calls, [{ i: 0, sc: false }], "quietly");
            });
            assert.isOk(await wvT.waitFor(() => asked.filter((x) => x === null).length >= 2, 5000, 20), "on again: asked again");
            use(NUM, FAKE);
            wv._wvCzRefreshDoc(sd);
            assert.lengthOf(added(sd.pages[0]), 1, "on: added again");
        }
        finally {
            delete wv._wvCzRefresh;
            try { wv._wvRefsEntriesNow.delete(FAKE); } catch (e) {}
        }
    });

    it("10. the reader's teardown gives Zotero's page back, without the additions", async function () {
        const B = build(["see [2] here"]);
        use(NUM);
        assert.lengthOf(added(compose(910, pdOf(B))), 1);
        wv._wvReaderUnwireInternals(reader);
        try {
            assert.notInclude(wvT.lib().wvWrapLayers(dd, "_composePage").map((l) => l.layer), "citeZones");
            use(NUM);
            const pd = pdOf(B);
            assertAsItIs(compose(911, pd), pd, "Zotero's page as it is");
        }
        finally {
            // Everything the teardown took, back (not only the cite zones): 8b below needs
            // the view's resettable 5-s mark and the link clicks (11.0-beta.8 run cfdT2,
            // 2026-12-05: "the view's highlight is Weavero's resettable one" was undefined).
            wv._wvReaderViewsRewire(reader);
            await wv._wvSetupReaderLinkClicks(reader);
        }
        assert.ok(Cu.waiveXrays(pv)._wvHlPatched, "the view's resettable highlight wired again");
        use(NUM);
        assert.lengthOf(added(compose(912, pdOf(B))), 1, "wired again: added again");
    });

    it("11. \"Figure 4(a)\" with the PDF's link on the \"4\": the link stretched over it; an unlinked \"Figure 3\" pointed at its caption (case 7)", function () {
        const B = build(["shown in Figure 4(a) and in Figure 3 below.", "Figure 3. A drop on a heated plate."]);
        use(NUM);
        const dest = { pageIndex: 0, rects: [[72, 300, 72, 300]] };
        const link = { type: "internal-link", source: "annotation", position: { pageIndex: 913, rects: [B.box("4", 0)] }, destinationPosition: dest };
        const pd = pdOf(B, [link]);
        const out = compose(913, pd);
        const list = Array.from(out.overlays);
        assert.notInclude(list, Cu.waiveXrays(pd).overlays[0], "the link's own object is replaced");
        const st = list.find((o) => o.type === "internal-link" && o._wvCiteStretched);
        assert.isOk(st, "the stretched link");
        assert.isTrue(near(rects(st)[0], B.box("Figure 4(a)")), "over \"Figure 4(a)\": " + JSON.stringify(rects(st)));
        assert.deepEqual(JSON.parse(JSON.stringify(st.destinationPosition)), dest, "its own destination");
        const m = added(out).filter((o) => o.type === "internal-link");
        assert.lengthOf(m, 1, "one new link");
        assert.strictEqual(m[0].source, "matched", "Zotero's own kind of matched link");
        assert.isTrue(near(rects(m[0])[0], B.box("Figure 3", 0)), "over the reference \"Figure 3\"");
        assert.strictEqual(Number(m[0].destinationPosition.pageIndex), 913, "to the caption's page");
        assert.isTrue(near(Array.from(m[0].destinationPosition.rects[0], Number), B.box("Figure 3", 1)), "to the caption \"Figure 3\"");
    });

    // Review 2026-12-04 (F2): spec 8 called the view's methods; here the view's own handlers
    // run, from events, as a user's click and keys reach them (pdf-view.js _handlePointerUp:
    // the overlay under the release and under the press must be the same one, a citation goes
    // to references[0].position; _handleKeyDown, a capture listener on the iframe's window:
    // Tab -> _focusNext, Enter on a focused citation -> _openOverlayPopup).
    // Its own preconditions (gate m119f123, 2026-12-05: red in its first full shard, "the
    // overlay under the pointer" undefined; passed alone, cfdT3). The spec plants its page in
    // the view's live slot (pv._pdfPages IS _documentData.pages), and every legitimate
    // recompose of page 1 puts Zotero's page back there: the page's structure data landing
    // (pdf-document-data.mjs _runSemanticEntry), the page data's second publish (ensurePage),
    // and Weavero's own quiet recompose once the paper's list is read (refs.ts
    // _wvRefsPrepareRun -> cite-zones.ts _wvCzRefresh). Alone, these were over before 8b
    // began; in a loaded shard (lag 0.6 s) the reader had opened about a second earlier, and
    // one of them most likely landed during the 600-ms scroll wait (the red run left no trace
    // of which: the pick's message now says). So: the reader's tab in front, page 1 quiet,
    // Weavero's reaction to it over, the scroll settled -- and only THEN the page planted and
    // picked, in one task.
    // Since citeclick140 (MJT 2026-12-20) a plain click on a citation Weavero matched shows that
    // entry with Weavero's own entry mark (refs.ts _wvRefsCiteClick -> _wvRefsShowEntry), no
    // longer Zotero's navigate and its 5-s mark: refs.spec.js "citeclick" holds the landing and
    // Back; this spec, that the view's own handlers reach the take from a real press/release.
    it("8b. a real click on an added citation shows its entry under Weavero's entry mark; Tab reaches it, Enter opens its popup", async function () {
        await wv._wvRefsIndexEnsure();
        // On the test PDF's page (200 x 200 pt, wvT.minimalPDFBytes): a click lands there
        // only (at y 700 the pointer met no overlay, 11.0-beta.8 run cfdT1, 2026-12-05).
        const B = build(["see [1] here"], 120);
        const W = Cu.waiveXrays(pv);
        const iw = pv._iframeWindow, idoc = iw.document;
        const pages = pv._pdfPages;
        const d = Cu.waiveXrays(dd);
        const Z = reader._window && reader._window.Zotero_Tabs;
        // The reader's tab in front: a point on a page of a tab behind another meets nothing.
        if (Z && reader.tabID && Z.selectedID !== reader.tabID) Z.select(reader.tabID);
        assert.ok(await wvT.waitFor(() => !Z || !reader.tabID || Z.selectedID === reader.tabID, 5000, 50), "the reader's tab is in front");
        // Page 1 as Zotero leaves it: no page data, structure document or page projection on
        // the way (bounded: a structure document that fails for good never settles; traced).
        const q0 = Date.now();
        const sdt = W._sdtIntegration;
        const docP = sdt && sdt._documentPromise;
        let docDone = !docP;
        if (docP) docP.then(() => { docDone = true; }, () => { docDone = true; });
        const quiet = await wvT.waitFor(() => {
            if (!docDone && !d._semanticDocument) return null;
            if (d._pagePromises && d._pagePromises.has(0)) return null;
            if ((d._semanticEntries ? d._semanticEntries.size : 0) + (d._semanticQueue ? d._semanticQueue.size : 0)) return null;
            return d._semanticDocument ? "structure data " + (d._semanticPages[0] ? "on page 1" : "none for page 1") : "no structure document";
        }, 30000, 50);
        wvT.trace("[cite-find 8b] page 1 " + (quiet ? "quiet: " + quiet : "NOT quiet") + " after " + (Date.now() - q0) + " ms");
        // Weavero's reaction to it over: a list read in flight finishes before this call's
        // own run (refs.ts _wvRefsPrepare chains them), then its debounced recompose.
        const prep = await Promise.race([wv._wvRefsPrepare(reader).then(() => "done", () => "done"),
            wvT.sleep(10000).then(() => null)]);   // fixed-wait: a bound on the list read, not a wait
        assert.ok(prep, "Weavero's read of the paper's list finished");
        assert.ok(await wvT.waitFor(() => !wv._wvCzPendT, 5000, 20), "Weavero's recompose of the open readers is done");
        const b = B.box("[1]");
        pv.navigateToPosition(Cu.cloneInto({ pageIndex: 0, rects: [b] }, iw));
        // The scroll settled: the same client box twice 50 ms apart, on page 1 under the point.
        let last = "", cr = [0, 0, 0, 0], x = 0, y = 0;
        const settled = await wvT.waitFor(() => {
            const r = Array.from(pv.getClientRect(Cu.cloneInto(b, iw), 0)).map(Number);
            const k = r.map((v) => v.toFixed(1)).join(",");
            const same = k === last;
            last = k;
            if (!same) return null;
            const px = (r[0] + r[2]) / 2, py = (r[1] + r[3]) / 2;
            const p = pv.pointerEventToPosition(Cu.cloneInto({ clientX: px, clientY: py }, iw));
            if (!p || Number(p.pageIndex) !== 0) return null;
            cr = r; x = px; y = py;
            return true;
        }, 5000, 50);
        assert.ok(settled, "the scroll to page 1 settled with the citation's box under a page: " + last);
        use(NUM);
        const out = compose(0, pdOf(B));
        const a = added(out)[0];
        assert.isOk(a, "an added citation on page 1");
        let old = pages[0];
        const state = () => { try { return ir._state.primaryViewOverlayPopup || null; } catch (e) { return null; } };
        pages[0] = out;
        try {
            const pos = pv.pointerEventToPosition(Cu.cloneInto({ clientX: x, clientY: y }, iw));
            const picked = pv._getSelectableOverlay(pos);
            const why = () => JSON.stringify({ planted: pages[0] === out, pos: pos ? JSON.parse(JSON.stringify(pos)) : null, box: b, client: cr,
                hits: Array.from(idoc.elementsFromPoint(x, y), (e) => e.className && String(e.className).slice(0, 30)).slice(0, 4),
                front: !Z || Z.selectedID === reader.tabID, sem: !!(d._semanticPages && d._semanticPages[0]) });
            assert.strictEqual(Cu.waiveXrays(picked), a, "the overlay under the pointer is the added citation: " + why());
            assert.ok(W._wvHlPatched, "the view's highlight is Weavero's resettable one");
            W._highlightedPosition = null;
            // A mouse press reaches the view as `mousedown` (its pointerdown is ignored for a
            // mouse), the release as `pointerup`.
            // The view acts on the release only when the overlay under it is the one under the
            // press, both read from page 1 as it is at the release (pdf-view.js _handlePointerUp).
            // A recompose of page 1 between the two (Zotero's page back in the slot, see above)
            // leaves no added citation under either, so no navigation: red 3 times in full shards
            // (dl128m, gh7980m1, r138rc8c; 2 % of runs), never alone. Such a click is not the
            // user's case (the page they click is the page drawn): plant the page again and click
            // again, said in the trace; a release that met the planted page and still did not
            // navigate fails with what the view recorded at the press.
            const press = () => {
                const el = idoc.elementFromPoint(x, y) || idoc.body;
                el.dispatchEvent(new iw.MouseEvent("mousedown", Cu.cloneInto({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 1 }, iw)));
                return el;
            };
            const release = (el) => el.dispatchEvent(new iw.PointerEvent("pointerup", Cu.cloneInto({ clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 0, pointerType: "mouse", isPrimary: true, pointerId: 1 }, iw)));
            let clicks = "";
            for (let n = 1; ; n++) {
                const el = press();
                const atPress = { planted: pages[0] === out, pdp: !!W.pointerDownPosition, action: W.action && W.action.type };
                await wvT.sleep(50);
                const atUp = pages[0] === out;
                release(el);
                const ok = await wvT.waitFor(() => idoc.querySelector(".pdfViewer > .wv-refs-entryhl .wv-refs-entryhl-box"), 5000, 50);
                clicks += " click " + n + ": " + JSON.stringify({ atPress, plantedAtRelease: atUp, planted: pages[0] === out, marked: !!ok,
                    zoteroMark: !!W._highlightedPosition, take: wv._wvRefsCiteClickWhy || "-" });
                if (ok) break;
                if (n < 3 && (!atPress.planted || !atUp)) {
                    wvT.trace("[cite-find 8b] page 1 replaced between press and release:" + clicks + ": planted again");
                    pages[0] = out;
                    continue;
                }
                assert.fail("the click showed its entry under Weavero's entry mark:" + clicks);
            }
            assert.notOk(W._highlightedPosition, "no Zotero mark: the click was Weavero's" + clicks);
            const boxes = idoc.querySelectorAll(".pdfViewer > .wv-refs-entryhl .wv-refs-entryhl-box");
            assert.equal(boxes.length, posOf(NUM[0]).rects.length, "a box per box of entry [1]" + clicks);
            try { wv._wvRefsEntryMarkClear(idoc); } catch (e) {}
            // The keyboard: Tab focuses the first object of the page, the arrows walk on.
            // A recompose of page 1 may have put Zotero's page back (above): the spec's page
            // again, said in the trace.
            if (pages[0] !== out) {
                old = pages[0];
                wvT.trace("[cite-find 8b] page 1 replaced after the click (structure data " + !!(d._semanticPages && d._semanticPages[0]) + "): planted again");
                pages[0] = out;
            }
            try { pv._onSetOverlayPopup(null); } catch (e) {}
            W._selectedOverlay = null;
            W._focusedObject = null;
            const key = (k) => idoc.body.dispatchEvent(new iw.KeyboardEvent("keydown", Cu.cloneInto({ key: k, code: k, bubbles: true, cancelable: true }, iw)));
            const focused = () => { const f = W._focusedObject; return f && f.object ? Cu.waiveXrays(f.object) : null; };
            key("Tab");
            assert.ok(await wvT.waitFor(() => !!focused(), 3000, 50), "Tab focused an object of the page");
            for (let n = 0; n < 8 && focused() !== a; n++) { key("ArrowRight"); await wvT.sleep(50); }
            assert.strictEqual(focused(), a, "the added citation takes the keyboard focus");
            key("Enter");
            const s = await wvT.waitFor(() => { const v = state(); return v && v.type === "citation" ? v : null; }, 10000, 50);
            assert.isOk(s, "Enter opens Zotero's citation popup");
            assert.strictEqual(String(s.references[0].text), NUM[0].text);
        }
        finally {
            try { pv._onSetOverlayPopup(null); } catch (e) {}
            try { W._focusedObject = null; } catch (e) {}
            // Only give back the slot the spec still holds: a recompose during the
            // keyboard part may have put Zotero's newer page 1 there, which stays.
            if (pages[0] === out) pages[0] = old;
        }
    });

    // Review 2026-12-04 (F1, F7): the targets of the references no link covers are the
    // document's, not the pages pdf.js holds now. A caption's page released keeps its target;
    // a caption page loaded after the reference's page links it then, that page composed again
    // without a second match; the structure data's captions reach pages never loaded.
    it("12. a figure target outlives its page's release, arrives with a later page, and comes from the structure data", async function () {
        const FAKE = 900002000 + Math.floor(Math.random() * 1000);
        const linkTo = (pg) => added(pg).filter((o) => o.type === "internal-link");
        try {
            // (a) The caption's page loaded: the link; the page released: the link stays.
            const ref = build(["the jet of Figure 3 is thin here"]);
            const cap = build(["Figure 3. A drop on a heated plate."]);
            let { sd } = stubDoc([pdOf(ref), pdOf(cap)]);
            use(NUM, FAKE);
            wv._wvWireCiteZones({ itemID: FAKE, _internalReader: { _primaryView: { _documentData: sd } } });
            const c = (i) => Cu.waiveXrays(sd._composePage(i, sd._basicPages[i]));
            let m = linkTo(c(0));
            assert.lengthOf(m, 1, "a link on \"Figure 3\"");
            assert.strictEqual(Number(m[0].destinationPosition.pageIndex), 1, "to the caption's page");
            const before = Object.assign({}, wv._wvCzReport()[FAKE + ":0"]);
            delete sd._basicPages[1]; delete sd._semanticPages[1]; delete sd.pages[1];
            m = linkTo(c(0));
            assert.lengthOf(m, 1, "page 2 released: the link stays");
            assert.strictEqual(Number(m[0].destinationPosition.pageIndex), 1);
            assert.strictEqual(wv._wvCzReport()[FAKE + ":0"].matched, before.matched, "nothing matched again");
            wv._wvRefsEntriesNow.delete(FAKE);

            // (b) The caption's page loads after the reference's: the reference's page composed
            // again, its match reused (`relinked`).
            ({ sd } = stubDoc([pdOf(ref)]));
            const calls2 = [];
            sd._onPageData = Cu.exportFunction((i) => { calls2.push(Number(i)); }, g);
            use(NUM, FAKE + 1);
            wv._wvWireCiteZones({ itemID: FAKE + 1, _internalReader: { _primaryView: { _documentData: sd } } });
            const c2 = (i) => Cu.waiveXrays(sd._composePage(i, sd._basicPages[i]));
            assert.lengthOf(linkTo(c2(0)), 0, "no caption known yet: no link");
            const matched = wv._wvCzReport()[(FAKE + 1) + ":0"].matched;
            // The wiring's own compose already told the view of page 1 (calls2 holds 0):
            // wait for a NEW call, the one the caption's arrival schedules (300 ms later).
            const seen = calls2.length;
            const cp = pdOf(cap);
            sd._basicPages[1] = cp; sd._semanticPages[1] = Cu.cloneInto({}, g); sd.pages[1] = cp;
            c2(1);
            assert.ok(await wvT.waitFor(() => calls2.slice(seen).includes(0), 5000, 50), "page 1 composed again: " + JSON.stringify(calls2));
            m = linkTo(sd.pages[0]);
            assert.lengthOf(m, 1, "now linked");
            assert.strictEqual(Number(m[0].destinationPosition.pageIndex), 1);
            const s2 = wv._wvCzReport()[(FAKE + 1) + ":0"];
            assert.strictEqual(s2.matched, matched, "not matched again");
            assert.isAtLeast(s2.relinked, 1, "its list rebuilt from the same match");
            wv._wvRefsEntriesNow.delete(FAKE + 1);

            // (c) The structure data's caption on a page never loaded.
            const list = NUM.slice();
            wv._wvCzSetDocTargets(list, { content: [
                { type: "caption", anchor: { pageRects: [[7, 72, 300, 540, 310]] }, content: [{ text: "Figure 5. A caption on a page not loaded." }] },
            ] });
            ({ sd } = stubDoc([pdOf(build(["as Figure 5 shows here"]))]));
            use(list, FAKE + 2);
            wv._wvWireCiteZones({ itemID: FAKE + 2, _internalReader: { _primaryView: { _documentData: sd } } });
            m = linkTo(Cu.waiveXrays(sd._composePage(0, sd._basicPages[0])));
            assert.lengthOf(m, 1, "a link on \"Figure 5\"");
            assert.strictEqual(Number(m[0].destinationPosition.pageIndex), 7, "to page 8, from the structure data");
        }
        finally {
            for (const id of [FAKE, FAKE + 1, FAKE + 2]) { try { wv._wvRefsEntriesNow.delete(id); } catch (e) {} }
        }
    });

    it("13. an OCR text layer (Medwin et al. 1992 p. 1614): a name glued to \"et al.\" or to a word, a damaged list entry; Zotero's own citation kept", function () {
        const OCR = ["Kurgan,A. (1989). \"Underwater sound radiated by impacts and bubbles created by raindrops,\" M. S. thesis.",
            "Pumphrey,H. C., Crum,L. A., andBjorno,L. (1989). \"Underwater sound produced by individual drop impacts,\"",
            "Snyder,D. E. (1990). \"Characteristics of sound radiation from large raindrops,\" M. S. thesis.",
            "WorthingtonA,.M. (1908).,4Study of Splashes (Longmans, Green, London)."]
            .map((text, k) => ({ text, rects: [entryRect(k)] }));
        const B = build(["surface perpendicularly(Pumphreyet al., 1989;Kurgan, 1989) as", "shown by Worthington (1908). 1.1mm.BeforeSnyder(1990) no data"]);
        use(OCR);
        const pd = pdOf(B, [zCite(915, B.box("Kurgan, 1989"), OCR[0])]);
        const out = compose(915, pd);
        assert.include(Array.from(out.overlays), Cu.waiveXrays(pd).overlays[0], "Zotero's \"Kurgan, 1989\", the same object");
        const a = added(out);
        assert.deepEqual(a.map((o) => String(o.references[0].text)), [OCR[1].text, OCR[3].text, OCR[2].text], "Pumphrey, Worthington, Snyder added; Kurgan not twice");
        assert.isTrue(near(rects(a[0])[0], B.box("Pumphreyet al., 1989")), "from the name, \"perpendicularly(\" left out: " + JSON.stringify(rects(a[0])));
        assert.isTrue(near(rects(a[2])[0], B.box("Snyder(1990)")), "\"1.1mm.Before\" left out: " + JSON.stringify(rects(a[2])));
    });

    it("14. Zotero's matched link on \"Fig. 6(d)\" to a body paragraph gives way to the PDF's own link; the matched \"Fig. 6\" on its caption stays (Backhaus et al. 2011)", function () {
        // The paper's strings ("[see Fig. 1(d)]", page 3) with a figure number no other spec uses:
        // the view's targets keep every caption composed so far, two of one number give none.
        const B = build(["unstable [see Fig. 6(d)]. For large H, as in Fig. 6 here.", "FIG. 6. A drop on a heated plate."]);
        use(NUM);
        const PARA = { pageIndex: 0, rects: [[72, 150, 540, 160], [72, 136, 540, 146]] };
        const POINT = { pageIndex: 916, rects: [[72, 560, 72, 560]] };
        const d = B.box("6(d)");
        const fig6 = B.box("Fig. 6", 1);
        const six = [fig6[2] - CW, fig6[1], fig6[2], fig6[3]];
        const matchedPanel = { type: "internal-link", source: "matched", position: { pageIndex: 916, rects: [d] }, destinationPosition: PARA };
        const matchedPlain = { type: "internal-link", source: "matched", position: { pageIndex: 916, rects: [six] }, destinationPosition: { pageIndex: 916, rects: [B.box("FIG. 6. A drop")] } };
        // The PDF's own link: a little larger than Zotero's on the same digits (so the hover took Zotero's).
        const own = { type: "internal-link", source: "annotation", position: { pageIndex: 916, rects: [[d[0] - 0.2, d[1] - 0.4, d[2] + 0.2, d[3] + 0.6]] }, destinationPosition: POINT };
        const pd = pdOf(B, [matchedPanel, matchedPlain, own]);
        const out = compose(916, pd);
        const list = Array.from(out.overlays);
        const zo = Cu.waiveXrays(pd).overlays;
        const links = list.filter((o) => o.type === "internal-link");
        assert.notInclude(list, zo[0], "Zotero's matched link to the paragraph is left out");
        assert.isUndefined(links.find((o) => Number(o.destinationPosition.pageIndex) === 0), "no link to the paragraph at all: " + JSON.stringify(links.map((o) => o.destinationPosition)));
        const st = links.find((o) => o.source === "annotation");
        assert.isOk(st, "the PDF's own link");
        assert.isTrue(!!st._wvCiteStretched, "stretched");
        assert.isTrue(near(rects(st)[0], B.box("Fig. 6(d)")), "over \"Fig. 6(d)\": " + JSON.stringify(rects(st)));
        assert.deepEqual(JSON.parse(JSON.stringify(st.destinationPosition)), POINT, "its own destination (the figure's point)");
        const plain = links.find((o) => o.source === "matched" && Number(o.destinationPosition.pageIndex) === 916);
        assert.isOk(plain, "the matched \"Fig. 6\" on its caption kept");
        assert.isTrue(rects(plain).some((r) => near(r, six) || near(r, fig6)), "over \"6\" or \"Fig. 6\": " + JSON.stringify(rects(plain)));
        // Proven on its caption: marked for the preview net, which trusts it (review of cites1205,
        // 2026-12-05); the PDF's own link stretched carries no such mark.
        assert.isTrue(!!plain._wvCzOnCaption, "the kept caption link is marked _wvCzOnCaption");
        assert.isFalse(!!st._wvCzOnCaption, "the PDF's own link is not");
        assert.strictEqual(Array.from(compose(916, pd).overlays).find((o) => o._wvCzOnCaption), plain, "the same marked object on a later compose (B1)");
        // What the hover takes on the digits of "6(d)": the smallest overlay under the point
        // (pdf-view.js _getSelectableOverlay) -- now the PDF's own link.
        const p = [(d[0] + d[2]) / 2, (d[1] + d[3]) / 2];
        const under = links.filter((o) => rects(o).some((r) => p[0] >= r[0] && p[0] <= r[2] && p[1] >= r[1] && p[1] <= r[3]));
        assert.deepEqual(under.map((o) => String(o.source)), ["annotation"], "only the PDF's own link under the number");
    });

    // Review of cites1205 (2026-12-05): "Supplementary Fig. 8" was read as Figure 8 -- Zotero's
    // right matched link to the supplementary caption hidden, the reference sent to the main
    // caption (Nature Communications in the corpus: "(Supplementary Fig. 5a" -> "Fig. 5 | ...").
    it("15. a Supplementary / Extended Data figure goes to its own caption; Zotero's matched link to it stays", function () {
        const FAKE = 900003000 + Math.floor(Math.random() * 1000);
        try {
            const list = NUM.slice();
            // The structure data's captions, on pages never loaded: the main FIGURE 8, its
            // supplementary namesake, Extended Data Fig. 8.
            wv._wvCzSetDocTargets(list, { content: [
                { type: "caption", anchor: { pageRects: [[5, 72, 300, 540, 310]] }, content: [{ text: "Figure 8. The main figure." }] },
                { type: "caption", anchor: { pageRects: [[9, 72, 300, 540, 310]] }, content: [{ text: "Supplementary Figure 8. Its supplementary namesake." }] },
                { type: "caption", anchor: { pageRects: [[10, 72, 300, 540, 310]] }, content: [{ text: "Extended Data Fig. 8 | Another." }] },
            ] });
            const B = build(["the jet (Supplementary Fig. 8) and the drop (Fig. 8) differ; see", "Extended Data Fig. 8 too."]);
            const SCAP = { pageIndex: 9, rects: [[72, 300, 540, 310]] };
            const matchedSupp = { type: "internal-link", source: "matched", position: { pageIndex: 0, rects: [B.box("8", 0)] }, destinationPosition: SCAP };
            const pd = pdOf(B, [matchedSupp]);
            const { sd } = stubDoc([pd]);
            use(list, FAKE);
            wv._wvWireCiteZones({ itemID: FAKE, _internalReader: { _primaryView: { _documentData: sd } } });
            const out = Cu.waiveXrays(sd._composePage(0, sd._basicPages[0]));
            const links = Array.from(out.overlays).filter((o) => o.type === "internal-link");
            const kept = links.find((o) => o.source === "matched" && Number(o.destinationPosition.pageIndex) === 9);
            assert.isOk(kept, "Zotero's matched link to Supplementary Figure 8 is kept: " + JSON.stringify(links.map((o) => o.destinationPosition)));
            assert.isTrue(!!kept._wvCzOnCaption, "proven on its own caption");
            const to = (p) => links.filter((o) => o._wvCiteAdded && Number(o.destinationPosition.pageIndex) === p);
            assert.lengthOf(to(5), 1, "\"Fig. 8\" to the main FIGURE 8 only");
            assert.lengthOf(to(10), 1, "\"Extended Data Fig. 8\" to its own caption");
            assert.isTrue(near(rects(to(5)[0])[0], B.box("Fig. 8", 1)), "the main reference's area: " + JSON.stringify(rects(to(5)[0])));
        }
        finally {
            try { wv._wvRefsEntriesNow.delete(FAKE); } catch (e) {}
        }
    });

    it("speed: a 4,000-character page matched once within budget, its later composes reuse (plan 2.6)", function () {
        const lines = [];
        for (let k = 0; k < 60; k++) lines.push("The drop spreads on the plate as shown in [" + (1 + (k % 4)) + "] and the film thins slowly over the hours");
        const B = build(lines);
        assert.isAtLeast(B.chars.length, 3500);
        use(NUM);
        const pd = pdOf(B);
        const t0 = Date.now();
        const out = compose(914, pd);
        const first = Date.now() - t0;
        assert.lengthOf(added(out), 60, "every citation");
        const again = [];
        for (let k = 0; k < 5; k++) { const t = Date.now(); compose(914, pd); again.push(Date.now() - t); }
        again.sort((a, b) => a - b);
        const st = wv._wvCzReport()[att.id + ":914"];
        // The plan's targets are 10 ms (match) and 1 ms (reuse) on MJT's PC; the runner's
        // budget is wider (a loaded machine), the numbers are in the message.
        assert.isAtMost(first, 400, "first compose " + first + " ms (match " + (st && st.ms) + " ms)");
        assert.isAtMost(again[2], 25, "a compose again " + again[2] + " ms (median of 5: " + again.join(", ") + ")");
        assert.strictEqual(st.matched, 1);
    });
});
