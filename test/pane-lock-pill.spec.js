/* global describe, it, before, beforeEach, after, assert, Zotero, Services, wvT */

// The pill of a locked item-pane section (src/modules/pane-lock-pill.ts; MJT 2026-12-30: "Make the pill clickable, so that
// it can be collapsed quickly, same as the one I did for the tag selector"). Until then it was a 24 x 2 px picture on the
// section's edge, gone once the section was folded; written before the code. The clicks are trusted ones, at the pill's
// place on the screen: what lies over it would take them.

describe("Weavero — the pill of a locked item-pane section folds it and brings it back", function () {
    this.timeout(180000);
    let wv, win, doc, ZP, P, A, A2, feed = null, F1 = null;
    const LOCKS = ["weavero.paneLock.library", "weavero.paneLock.feed", "weavero.paneLock.reader", "weavero.paneLock.heights"];
    const OPENS = ["panes.abstract.open", "panes.info.open", "panes.libraries-collections.open", "panes.attachments.open", "panes.related.open"];
    const saved = {}, DARK = "ui.systemUsesDarkTheme";
    const LONG = Array.from({ length: 60 }, (_, i) => "WVPILL abstract line " + (i + 1) + " with enough words to wrap in a narrow item pane.").join(" ");

    const libDet = () => (ZP.itemPane && ZP.itemPane.querySelector && ZP.itemPane.querySelector("item-details")) || doc.querySelector("#zotero-item-pane item-details");
    const secOf = (p) => p.querySelector(":scope > collapsible-section");
    const headOf = (p) => secOf(p).querySelector(":scope > .head");
    const pillOf = (p) => p.querySelector(":scope > .wv-panelock-pill");
    const box = (el) => el.getBoundingClientRect();
    const seen = (el) => !!el && box(el).height > 0;
    const winOf = (el) => el.ownerDocument.defaultView;
    const frames = (w, n = 3) => new Promise((res) => { let i = 0; const f = () => (++i >= n ? res(null) : w.requestAnimationFrame(f)); w.requestAnimationFrame(f); });
    const heights = () => JSON.parse(String(Zotero.Prefs.get("weavero.paneLock.heights") || "{}"));
    const near = (a, b, d = 1.5) => Math.abs(a - b) <= d;
    /** The edge the pill is on: a section's outer edge at its divider. */
    const isTop = (p) => p.classList.contains("wv-panelock-top");
    const clearLocks = () => { for (const k of LOCKS) { try { Zotero.Prefs.clear(k); } catch (e) {} } };
    async function lock(det, id, pos) {
        wv._wvPaneLockSet(det, id, pos);
        const p = det.getEnabledPane(id);
        assert.ok(await wvT.waitFor(() => p.classList.contains("wv-panelock-locked") && isTop(p) === (pos === "top"), 5000, 30), id + " locked at the " + pos);
        await frames(winOf(p));
        return p;
    }
    async function show(item) {
        const cv = ZP.collectionsView;
        await cv.selectByID("L" + item.libraryID);
        await ZP.itemsView.waitForLoad();
        await ZP.selectItems([item.id]);
        const det = await wvT.waitFor(() => { const d = libDet(); return d && d.item && d.item.id === item.id && d._paneParent.clientHeight && d.getEnabledPane("abstract") ? d : null; }, 15000);
        assert.isOk(det, "the item pane shows " + item.id);
        await frames(win);
        return det;
    }
    /** A press on the pill at its middle, moves of `steps` px in turn, a release there, and the click Gecko sends then. */
    function press(p, steps) {
        const w = winOf(p), pill = pillOf(p), b = box(pill), x = b.left + b.width / 2, y = b.top + b.height / 2, root = p.ownerDocument.documentElement;
        const ev = (t, dy, buttons) => new w.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, buttons, clientX: x, clientY: y + dy });
        pill.dispatchEvent(ev("mousedown", 0, 1));
        for (const dy of steps) root.dispatchEvent(ev("mousemove", dy, 1));
        root.dispatchEvent(ev("mouseup", steps.length ? steps[steps.length - 1] : 0, 0));
        pill.dispatchEvent(ev("click", steps.length ? steps[steps.length - 1] : 0, 0));
    }
    /** A real click on `p`'s pill; gives what it met, for the message of a red. */
    function clickTold(p) {
        const w = winOf(p), met = [], place = () => { const b = box(pillOf(p)); return [b.top, b.bottom].map((y) => Math.round(y * 10) / 10).join("-"); };
        const see = (e) => { met.push(e.type + " on " + (e.target && (e.target.className || e.target.localName))); }, before = place();
        for (const t of ["mousedown", "mouseup", "click"]) w.addEventListener(t, see, true);
        try { wvT.realClick(w, pillOf(p)); }
        finally { for (const t of ["mousedown", "mouseup", "click"]) w.removeEventListener(t, see, true); }
        return " (the pill at " + before + ", then " + place() + "; the section " + Math.round(box(p).height) + " px high; " + (met.join(", ") || "no event") + ")";
    }
    /** Click `p`'s pill for real until its section is open (`open`) or folded, the pane drawn so. */
    async function clickTo(p, open, what) {
        const w = winOf(p);
        assert.ok(seen(pillOf(p)), what + ": the pill is there");
        const told = clickTold(p);
        assert.ok(await wvT.waitFor(() => secOf(p).open === open && p.classList.contains("wv-panelock-closed") === !open, 3000, 30), what + ": " + (open ? "open" : "folded") + " by a click on the pill" + told);
        await frames(w);
        assert.ok(seen(pillOf(p)), what + ": the pill still there");
        assert.strictEqual(headOf(p).getAttribute("aria-expanded"), String(open), what + ": Zotero's header says the same");
    }
    /** Folded to its end: Zotero's fold takes 0.2 s, and under 20 px of its header it still moves, the pill of a section
     *  locked at the bottom with it. So: the same height on four drawn frames in turn. */
    async function headAlone(p) {
        const w = winOf(p), small = () => box(p).height < box(headOf(p)).height + 20;
        if (!await wvT.waitFor(small, 3000, 30)) return false;
        let last = -1, same = 0;
        for (let i = 0; i < 120 && same < 3; i++) {
            const h = box(p).height;
            same = h === last ? same + 1 : 0;
            last = h;
            await new Promise((res) => w.requestAnimationFrame(res));
        }
        return same >= 3 && small();
    }
    /** The whole round on one locked section: fold, back at its height, the twisty and the pill one state. */
    async function round(p, what) {
        const h = box(p).height, w = winOf(p);
        await clickTo(p, false, what);
        assert.ok(await headAlone(p), what + ": folded, its header alone: " + box(p).height);
        await clickTo(p, true, what);
        assert.ok(await wvT.waitFor(() => near(box(p).height, h), 3000, 30), what + ": back at its height " + h + ": " + box(p).height);
        // Folded by its twisty, brought back by the pill.
        wvT.realClick(w, headOf(p).querySelector(":scope > .twisty"));
        assert.ok(await wvT.waitFor(() => !secOf(p).open && p.classList.contains("wv-panelock-closed"), 3000, 30), what + ": folded by the twisty");
        await frames(w);
        await clickTo(p, true, what + ", after the twisty");
        await wvT.waitFor(() => near(box(p).height, h), 3000, 30);
    }
    /** The pill's target, 48 px wide, lies on its section, over nothing that is read or clicked. */
    function clear(p, what) {
        const t = box(pillOf(p)), s = box(p), h = box(headOf(p)), body = secOf(p).open ? box(secOf(p).querySelector(":scope > :not(.head)")) : null;
        assert.ok(near(t.width, 48, 0.1), what + ": 48 px wide, " + t.width);
        assert.isAtLeast(t.height, 9 - 0.1, what + ": 9 px high");
        assert.ok(near(t.left + t.width / 2, s.left + s.width / 2, 1), what + ": in the middle");
        assert.ok(t.top >= s.top - 0.1 && t.bottom <= s.bottom + 0.1, what + ": inside the section, not over what is beside it: " + [t.top, t.bottom, s.top, s.bottom]);
        if (isTop(p)) assert.isAtLeast(t.top, (body && body.height ? body.bottom : h.bottom) - 0.1, what + ": under the section's last row");
        else assert.isAtMost(t.bottom, h.top + 0.1, what + ": above the header's title, padlock and twisty");
        const d = p.ownerDocument;
        for (const [dx, dy] of [[2, 1], [24, 4], [46, 8]]) assert.strictEqual(d.elementFromPoint(t.left + dx, t.top + dy), pillOf(p), what + ": the pill is hit at " + [dx, dy]);
        for (const b of headOf(p).querySelectorAll(":scope > toolbarbutton")) {
            const r = box(b);
            if (r.height) assert.ok(b.contains(d.elementFromPoint(r.left + r.width / 2, r.top + 1)), what + ": the header's " + b.className + " is hit at its top");
        }
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPaneLockSet", "_wvPaneLockApplyAll", "_wvPaneLockDestroy", "_wvPaneLockWire", "_wvApplyTagSelectorHandle"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        const B = Services.prefs.getBranch("extensions.zotero.");
        for (const k of [...LOCKS, ...OPENS, "weavero.abstractFourLines", "uiDensity"]) saved[k] = B.prefHasUserValue(k) ? Zotero.Prefs.get(k) : undefined;
        clearLocks();
        Zotero.Prefs.set("weavero.abstractFourLines", false);
        P = await wvT.createItem("journalArticle", { title: "WVPILL paper", abstractNote: LONG });
        A = await wvT.createTestPDFItem("wvpill-pdf", { parentItemID: P.id });
        A2 = await wvT.createTestPDFItem("wvpill-pdf-window", { parentItemID: P.id });
        feed = /** @type {any} */ (new Zotero.Feed());
        Object.assign(feed, { name: "WV-TEST pill feed", description: "", url: "https://wv-pill-test.invalid/" + Zotero.Utilities.randomString() + ".xml", refreshInterval: 24 * 60, cleanupReadAfter: 60, cleanupUnreadAfter: 90 });
        await feed.saveTx({ skipSelect: true });
        F1 = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        F1.libraryID = feed.libraryID;
        F1.guid = "wv-pill-" + Zotero.Utilities.randomString();
        F1.setField("title", "WVPILL feed item about drops");
        F1.setField("abstractNote", "Drops impacting a pool.");
        await F1.saveTx({ skipSelect: true });
    });

    beforeEach(function () {
        clearLocks();
        for (const k of OPENS) { try { Zotero.Prefs.set(k, true); } catch (e) {} }
        wv._wvPaneLockApplyAll();
        wvT.pointerAway(win);
    });

    after(async function () {
        clearLocks();
        for (const k of Object.keys(saved)) { try { if (saved[k] === undefined) Zotero.Prefs.clear(k); else Zotero.Prefs.set(k, saved[k]); } catch (e) {} }
        try { wv._wvPaneLockApplyAll(); wvT.pointerAway(win); } catch (e) {}
        try { await ZP.collectionsView.selectByID("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        await wvT.erase(A, A2, P);
    });

    it("a click folds the section to its header, the next brings it back at its remembered height, at the bottom and at the top; its twisty and the pill are one state", async function () {
        Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ abstract: 170 }));
        const det = await show(P);
        for (const pos of ["bottom", "top"]) {
            const p = await lock(det, "abstract", pos);
            assert.ok(near(box(p).height, 170), pos + ": the remembered height " + box(p).height);
            await round(p, pos);
            assert.strictEqual(heights().abstract, 170, pos + ": no height written by the clicks");
        }
        await clickTo(det.getEnabledPane("abstract"), false, "top");
        assert.strictEqual(Zotero.Prefs.get("panes.abstract.open"), false, "Zotero's own remembered state");
    });

    it("the pill's target covers neither the header nor a row, open and folded, at both ends, in both densities and in a narrow pane; it adds no height", async function () {
        const det = await show(P), pane = doc.getElementById("zotero-item-pane"), was = pane.style.width;
        try {
            for (const density of ["compact", "comfortable"]) {
                Zotero.Prefs.set("uiDensity", density);
                for (const width of ["", "1px"]) {
                    pane.style.width = width || was;
                    await frames(win);
                    for (const pos of ["bottom", "top"]) {
                        for (const id of ["info", "abstract", "attachments", "libraries-collections"]) {
                            const p = await lock(det, id, pos), what = [density, width || "wide", pos, id].join(", ");
                            assert.ok(await wvT.waitFor(() => secOf(p).open && !p.classList.contains("wv-panelock-closed"), 5000, 30), what + ": open");
                            clear(p, what);
                            const pill = pillOf(p), h = box(p).height;
                            pill.style.display = "none";
                            assert.ok(near(box(p).height, h, 0.1), what + ": no height added: " + h + ", without it " + box(p).height);
                            pill.style.removeProperty("display");
                            secOf(p).open = false;
                            assert.ok(await wvT.waitFor(() => p.classList.contains("wv-panelock-closed"), 3000, 30), what + ": folded");
                            assert.ok(await headAlone(p), what + ": folded to its end");
                            clear(p, what + ", folded");
                            const f = box(p).height;
                            pill.style.display = "none";
                            assert.ok(near(box(p).height, f, 0.1), what + ", folded: no height added: " + f + ", without it " + box(p).height);
                            pill.style.removeProperty("display");
                            secOf(p).open = true;
                            wv._wvPaneLockSet(det, id, "");
                            assert.ok(await wvT.waitFor(() => !pillOf(p), 3000, 30), what + ": unlocked, no pill");
                        }
                    }
                }
            }
        }
        finally {
            pane.style.width = was;
            if (saved.uiDensity === undefined) Zotero.Prefs.clear("uiDensity"); else Zotero.Prefs.set("uiDensity", saved.uiDensity);
        }
    });

    it("drawn as the Tag Selector's pill, light and dark: its size, corners, gray and pointer; its tooltip says what a click does", async function () {
        const had = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null, det = await show(P);
        Zotero.Prefs.set("weavero.tagSelectorHandle", true);
        wv._wvApplyTagSelectorHandle(win);
        const tag = doc.querySelector(".wv-ts-handle");
        assert.isOk(tag, "fixture: the Tag Selector's pill");
        const look = (el) => {
            const b = win.getComputedStyle(el, "::before"), t = win.getComputedStyle(el);
            return { w: b.width, h: b.height, corner: b.borderTopLeftRadius, color: b.backgroundColor, target: t.width, cursor: t.cursor };
        };
        try {
            const p = await lock(det, "abstract", "bottom"), colors = [];
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 5000, 50), "fixture: the theme");
                await frames(win);
                assert.deepEqual(look(pillOf(p)), look(tag), dark ? "dark" : "light");
                colors.push(look(pillOf(p)).color);
            }
            assert.notStrictEqual(colors[0], colors[1], "a gray per theme");
            assert.strictEqual(look(pillOf(p)).w, "32px");
            assert.strictEqual(look(pillOf(p)).cursor, "pointer");
            assert.strictEqual(win.getComputedStyle(p).cursor, "ns-resize", "the edge beside it resizes");
            assert.strictEqual(win.getComputedStyle(p).backgroundImage, "none", "the old mark is gone");
            assert.strictEqual(pillOf(p).getAttribute("tooltiptext"), "Collapse section (drag to resize)");
            await clickTo(p, false, "folded");
            assert.ok(await wvT.waitFor(() => pillOf(p).getAttribute("tooltiptext") === "Expand section", 3000, 30), "folded: Expand section");
        }
        finally {
            if (had === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, had);
        }
    });

    it("a press on the pill that moves resizes and folds nothing; one that moves less than 4 px is a click; no resize while folded", async function () {
        Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ abstract: 150 }));
        const det = await show(P);
        for (const pos of ["bottom", "top"]) {
            Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ abstract: 150 }));
            const p = await lock(det, "abstract", pos), taller = pos === "top" ? 1 : -1;
            assert.ok(await wvT.waitFor(() => near(box(p).height, 150), 3000, 30), pos + ": 150 px");
            press(p, [taller * 20, taller * 50]);
            await frames(win);
            assert.isTrue(secOf(p).open, pos + ": a drag folds nothing");
            assert.ok(near(box(p).height, 200), pos + ": 50 px taller: " + box(p).height);
            assert.strictEqual(heights().abstract, 200, pos + ": remembered");
            // There and back: still a drag.
            press(p, [taller * 30, 0]);
            await frames(win);
            assert.isTrue(secOf(p).open, pos + ": moved and back, no fold");
            assert.ok(near(box(p).height, 200), pos + ": and the same height");
            // The hand trembles: a click.
            press(p, [taller * 2, taller * 3]);
            assert.ok(await wvT.waitFor(() => !secOf(p).open && p.classList.contains("wv-panelock-closed"), 3000, 30), pos + ": 3 px, a click");
            await frames(win);
            assert.strictEqual(heights().abstract, 200, pos + ": no height written");
            assert.ok(await headAlone(p), pos + ": folded to its end");
            const h = box(p).height;
            const w0 = pillOf(p), b = box(w0), ev = (t, dy, n) => new win.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, buttons: n, clientX: b.left + 24, clientY: b.top + 4 + dy });
            w0.dispatchEvent(ev("mousedown", 0, 1));
            doc.documentElement.dispatchEvent(ev("mousemove", taller * 60, 1));
            await frames(win);
            assert.ok(near(box(p).height, h, 0.1), pos + ": folded, a drag changes nothing: " + h + ", then " + box(p).height);
            assert.strictEqual(heights().abstract, 200);
            doc.documentElement.dispatchEvent(ev("mouseup", taller * 60, 0));
            await clickTo(p, true, pos + ", after all that");
            assert.ok(await wvT.waitFor(() => near(box(p).height, 200), 3000, 30), pos + ": back at 200 px");
        }
    });

    // Zotero folds from the content's whole height (--open-height), of which a locked section shows a part: it was drawn over
    // the pane, 1099 px high for one of 200, and the other locked sections shrunk to nothing meanwhile.
    it("a fold only gets smaller: at no frame is the section higher than it was open, nor another locked one smaller", async function () {
        Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ abstract: 120, info: 100 }));
        const det = await show(P);
        for (const pos of ["bottom", "top"]) {
            const info = await lock(det, "info", pos), abs = await lock(det, "abstract", pos);
            await wvT.waitFor(() => near(box(abs).height, 120) && near(box(info).height, 100), 3000, 30);
            const open = box(abs).height, other = box(info).height, body = secOf(abs).querySelector(":scope > :not(.head)");
            assert.isAbove(body.scrollHeight, 2 * open, "fixture: more text than room");
            assert.isAbove(other, 60, "fixture: the other section is open");
            const seenH = [], t0 = win.performance.now();
            wvT.realClick(win, pillOf(abs));
            while (win.performance.now() - t0 < 400) {
                await new Promise((res) => win.requestAnimationFrame(res));
                seenH.push([Math.round(win.performance.now() - t0), box(abs).height, box(info).height, box(body).bottom - box(abs).bottom]);
            }
            const told = pos + ", [ms, its height, the other's, its text past its edge]: " + JSON.stringify(seenH);
            assert.isFalse(secOf(abs).open, pos + ": folded");
            assert.ok(seenH.every((f) => f[1] <= open + 1), "higher than open (" + open + "), " + told);
            assert.ok(seenH.every((f) => f[2] >= other - 1), "the other one smaller (" + other + "), " + told);
            assert.ok(seenH.every((f) => f[3] <= 1), "text out of its section, " + told);
            assert.ok(await headAlone(abs), pos + ": its header alone");
            secOf(abs).open = true;
            await wvT.waitFor(() => near(box(abs).height, open), 3000, 30);
        }
    });

    it("several locked sections: each its own pill; an empty one has none; the unlocked ones none; a teardown takes them all, the wiring brings them back", async function () {
        const det = await show(P), pills = () => Array.from(det._paneParent.querySelectorAll(".wv-panelock-pill"));
        const info = await lock(det, "info", "top"), abs = await lock(det, "abstract", "bottom"), tags = await lock(det, "tags", "bottom");
        assert.isTrue(secOf(tags).empty, "fixture: no tag");
        assert.isFalse(seen(pillOf(tags)), "an empty section: no pill");
        assert.deepEqual(pills().filter(seen).map((x) => x.parentElement.dataset.pane).sort(), ["abstract", "info"], "one each");
        await clickTo(abs, false, "Abstract");
        assert.isTrue(secOf(info).open, "Info as it was");
        await clickTo(info, false, "Info");
        await clickTo(abs, true, "Abstract");
        assert.isFalse(secOf(info).open, "Info still folded");
        P.addTag("wv-pill-tag");
        await P.saveTx();
        assert.ok(await wvT.waitFor(() => !secOf(tags).empty && seen(pillOf(tags)), 5000, 50), "a tag added: its pill");
        P.removeTag("wv-pill-tag");
        await P.saveTx();
        assert.ok(await wvT.waitFor(() => secOf(tags).empty && !seen(pillOf(tags)), 5000, 50), "and gone with it");
        wv._wvPaneLockApplyAll();
        wv._wvPaneLockApplyAll();
        assert.lengthOf(pills(), 3, "never doubled");
        assert.deepEqual(wvT.lib().wvListenKeys(pillOf(abs)).map((k) => k.key), ["paneLock:pill"], "one listener");
        try {
            wv._wvPaneLockDestroy();
            assert.lengthOf(pills(), 0, "the teardown leaves none");
        }
        finally { wv._wvPaneLockWire(win); }
        assert.ok(await wvT.waitFor(() => pills().length === 3, 3000, 30), "wired again");
        wv._wvPaneLockSet(det, "info", "");
        assert.ok(await wvT.waitFor(() => !pillOf(info), 3000, 30), "unlocked: its pill gone");
    });

    it("in the feeds: Why relevant, locked from the start", async function () {
        const cv = ZP.collectionsView, id = "L" + feed.libraryID;
        assert.ok(await wvT.waitFor(() => cv.getRowIndexByID(id) !== false, 15000, 100), "the feed's row");
        await cv.selectByID(id);
        await ZP.itemsView.waitForLoad();
        await ZP.itemsView.selectItem(F1.id);
        const p = await wvT.waitFor(() => {
            const d = libDet(), s = d && d.item && d.item.id === F1.id && wv._wvFdSecKey && d.getEnabledPane(wv._wvFdSecKey);
            return s && s.classList.contains("wv-panelock-locked") && secOf(s).open && box(s).height > 60 ? s : null;
        }, 15000, 100);
        assert.isOk(p, "Why relevant locked");
        await frames(win);
        clear(p, "Why relevant");
        await round(p, "Why relevant");
    });

    it("in a reader tab's item pane", async function () {
        const ctx = win.ZoteroContextPane, was = !!ctx.collapsed;
        ctx.collapsed = false;
        let reader = null;
        try {
            reader = await wvT.openReaderTab(A.id);
            const det = await wvT.waitFor(() => { const d = doc.getElementById(reader.tabID + "-context"); return d && d._paneParent && d._paneParent.clientHeight && d.getEnabledPane("abstract") && secOf(d.getEnabledPane("abstract")) ? d : null; }, 20000);
            assert.isOk(det, "the tab's item pane");
            for (const pos of ["bottom", "top"]) {
                const p = await lock(det, "abstract", pos);
                clear(p, pos);
                await round(p, pos);
            }
        }
        finally {
            try { if (!!ctx.collapsed !== was) ctx.collapsed = was; } catch (e) {}
            if (reader) wvT.closeReaderTab(reader);
        }
    });

    it("in a reader window's item pane", async function () {
        // On Zotero 11 a main window with the reader's tab, on Zotero 10 a window of its own kind.
        const theirs = () => /** @type {any[]} */ (Zotero.Reader._readers).find((r) => r.itemID === A2.id && r._window && r._window !== win && !r._window.closed);
        await Zotero.Reader.open(A2.id, null, { openInWindow: true });
        const rw = await wvT.waitFor(() => (theirs() ? theirs()._window : null), 60000, 100);
        assert.isOk(rw, "a reader window");
        try {
            const det = await wvT.waitFor(() => {
                if (rw.ZoteroContextPane && rw.ZoteroContextPane.collapsed) rw.ZoteroContextPane.collapsed = false;
                const id = theirs() && theirs().tabID;
                const d = rw.document.getElementById("wv-reader-item-details") || (id && rw.document.getElementById(id + "-context"));
                const p = d && d._paneParent && d.getEnabledPane("abstract");
                return p && secOf(p) && d._paneParent.clientHeight > 150 && d.item && d.item.id === P.id && rw.document.getElementById("wv-panelock-style") ? d : null;
            }, 60000, 100);
            assert.isOk(det, "its item pane");
            for (const pos of ["bottom", "top"]) {
                const p = await lock(det, "abstract", pos);
                clear(p, "reader window, " + pos);
                await round(p, "reader window, " + pos);
            }
        }
        finally {
            try { rw.close(); } catch (e) {}
            await wvT.waitFor(() => rw.closed, 5000, 100);
            await wvT.settleSecondaryWindows();
            wvT.purgeDeadReaders();
        }
    });

    // <WV_TEST_OUT>/lockpill/<light|dark>-<what>-z<major>.png: the locked sections open and folded, beside the Tag Selector's
    // pill open and folded.
    it("pictures, light and dark, open and folded, beside the Tag Selector's (only with WV_TEST_OUT)", async function () {
        if (!Services.env.exists("WV_TEST_OUT")) return;
        const dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "lockpill"), major = String(Services.appinfo.version).split(".")[0];
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const shot = async (name, r, scale) => {
            const bmp = await wvT.picture(win, new win.DOMRect(r.left, r.top, r.width, r.height), scale);
            const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            c.getContext("2d").drawImage(bmp, 0, 0);
            const blob = await new Promise((res) => c.toBlob(res, "image/png"));
            await IOUtils.write(PathUtils.join(dir, name + "-z" + major + ".png"), new Uint8Array(await blob.arrayBuffer()));
        };
        /** 230 px around `el`'s middle, `up` px above and `down` under it. */
        const around = (el, up, down) => { const b = box(el), x = b.left + b.width / 2, y = b.top + b.height / 2; return { left: x - 115, top: y - up, width: 230, height: up + down }; };
        const had = Services.prefs.prefHasUserValue(DARK) ? Services.prefs.getIntPref(DARK) : null;
        const pane = doc.getElementById("zotero-item-pane"), width = pane.style.width, ct = doc.getElementById("zotero-tag-selector-container");
        const tagTo = async (open) => { if (ct.hasAttribute("collapsed") === open) await wv._wvTagSelectorHandleToggle(win); await frames(win, 6); };
        Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify({ info: 130, abstract: 150 }));
        Zotero.Prefs.set("weavero.tagSelectorHandle", true);
        wv._wvApplyTagSelectorHandle(win);
        const tagWas = !ct.hasAttribute("collapsed"), det = await show(P);
        try {
            const info = await lock(det, "info", "top"), abs = await lock(det, "abstract", "bottom"), tag = doc.querySelector(".wv-ts-handle");
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 5000, 50);
                const name = dark ? "dark-" : "light-";
                for (const open of [true, false]) {
                    secOf(info).open = open; secOf(abs).open = open;
                    await tagTo(open);
                    await wvT.waitFor(() => abs.classList.contains("wv-panelock-closed") === !open && info.classList.contains("wv-panelock-closed") === !open, 3000, 30);
                    await wvT.sleep(400);   // fixed-wait: Zotero's fold animation (0.2 s), drawn to its end
                    const s = open ? "open" : "folded";
                    await shot(name + s + "-window", { left: 0, top: 0, width: win.innerWidth, height: win.innerHeight }, 1);
                    await shot(name + s + "-pane", box(det), 2);
                    await shot(name + s + "-zoom-tag", around(tag, 30, 30), 4);
                    await shot(name + s + "-zoom-bottom", around(pillOf(abs), 30, 30), 4);
                    await shot(name + s + "-zoom-top", around(pillOf(info), 30, 30), 4);
                    if (open) {
                        pane.style.width = "1px";
                        await frames(win, 6);
                        await shot(name + "open-narrow", box(det), 2);
                        pane.style.width = width;
                        await frames(win, 6);
                    }
                }
            }
        }
        finally {
            pane.style.width = width;
            await tagTo(tagWas);
            if (had === null) Services.prefs.clearUserPref(DARK); else Services.prefs.setIntPref(DARK, had);
        }
    });
});
