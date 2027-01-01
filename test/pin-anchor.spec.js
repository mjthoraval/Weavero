/* global describe, it, before, after, assert, Zotero, wvT, Services */
// (A second block at the end: the pane's WIDTH, WV-TEMP-134569 / 113626.)

// WV-TEMP-134569 (upstream register #43 and #44, MJT's forum 134569, and
// 113626's resize case; MJT 2026-11-02: "Can you fix these 3 in Weavero?",
// plan "One anchoring mechanism" approved). Zotero pins a section by
// scrolling ONCE, in itemDetails.js render() right after the sections' sync
// renders, then never looks again (`overflow-anchor: none` on the
// scroller): a section ABOVE the pinned one that changes height afterwards
// -- the retraction banner a frame late, the attachment preview back from a
// stored zero width, the preview following the pane's width on a resize --
// pushes the pinned section down by its growth. Weavero adds every such
// change to scrollTop while the pin is "armed": from Zotero's own scroll to
// the pinned section until the user scrolls elsewhere. Written before the
// code.

describe("Weavero — WV-TEMP-134569: the pinned section stays at the top while a section above it changes height", function () {
    this.timeout(120000);
    let wv, win, doc, ZP, P, det, pp, saved, probe;

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvWirePinAnchorFix", "_wvTeardownPinAnchorFix", "_wvPinAnchorNeeded", "_wvFixPinAnchor"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        P = await wvT.createItem("journalArticle", { title: "WVANCHOR paper", abstractNote: "WVANCHOR abstract." });
        await ZP.selectItems([P.id]);
        det = await wvT.waitFor(() => { const d = doc.querySelector("#zotero-item-pane item-details"); return d && d._paneParent && d._paneParent.clientHeight && d.getEnabledPane("tags") ? d : null; }, 15000);
        assert.isOk(det, "the library's item pane, with a Tags section");
        pp = det._paneParent;
        // The Attachments section brought up to date for P first. Out of view,
        // Zotero's attachments-box keeps the PREVIOUS item's rows and preview
        // until it is scrolled into view (only its sync render() runs: see
        // WV-TEMP-REG41 in pane.ts, which hides them but leaves their room);
        // a spec before this one that showed a paper with a PDF left 588 px
        // there, and the user-scroll case below then saw Tags jump up by them
        // when Attachments came into view (1.2.1-hotfix runs, 2026-11-23).
        // P has no attachment: in view, the section renders empty.
        try {
            await det.scrollToPane("attachments", "instant");
            const box = det.getEnabledPane("attachments");
            await wvT.waitFor(() => (box && !box.querySelector("attachment-row") && box.getBoundingClientRect().height < 100) || null, 5000);
            await wvT.sleep(150);
        } catch (e) {}
        saved = { pin: det.pinnedPane || "", min: pp.style.getPropertyValue("--min-scroll-height"), top: pp.scrollTop };
    });

    after(async function () {
        try { unprobe(); } catch (e) {}
        try { wv._wvWirePinAnchorFix(win); } catch (e) {}
        try { det.pinnedPane = saved.pin; pp.style.setProperty("--min-scroll-height", saved.min); pp.scrollTop = saved.top; } catch (e) {}
        await wvT.erase(P);
    });

    const top = (id) => det.getEnabledPane(id).getBoundingClientRect().top - pp.getBoundingClientRect().top;
    /** The anchor's layers on scrollToPane (the section locked at the
     *  bottom has one of its own there, pane-lock.ts, 1.2.1-panelock.1). */
    const anchorLayers = (d) => wvT.lib().wvWrapLayers(d, "scrollToPane").map(l => l.layer).filter(l => l !== "paneLock");
    const above = () => det.getEnabledPane("info");
    /** A 300-px block at the end of the Info section's body (the section
     *  element itself is a flex row: a child beside it adds no height): what
     *  a late retraction banner or a regrown preview does to the sections
     *  below it. */
    const probeIn = (px) => {
        unprobe();
        const body = above().querySelector("collapsible-section .body");
        assert.isOk(body, "the Info section's body");
        probe = doc.createElement("div");
        probe.className = "wv-anchor-probe";
        probe.style.cssText = "display:block;height:" + px + "px;";
        body.appendChild(probe);
        return probe;
    };
    const unprobe = () => { if (probe) { probe.remove(); probe = null; } };
    /** Tags pinned and Zotero's own instant scroll to it, as render() does. */
    const pinTags = async () => {
        det.pinnedPane = "tags";
        await det.scrollToPane("tags", "instant");
        await wvT.sleep(120);
        assert.approximately(top("tags"), 0, 1.5, "Tags at the top after Zotero's scroll");
    };
    const settle = () => wvT.sleep(250);

    it("Zotero's item pane still pins with one scroll (the workaround installs only while it does)", function () {
        assert.isTrue(wv._wvPinAnchorNeeded(det), "11.0's scrollToPane scrolls, and item-details watches no section's size");
    });

    it("a section above the pinned one growing by 300 px: the pinned section stays at the top; shrinking back too", async function () {
        await pinTags();
        const h0 = above().getBoundingClientRect().height;
        probeIn(300);
        const grown = await wvT.waitFor(() => above().getBoundingClientRect().height - h0 >= 290 || null, 3000);
        assert.isOk(grown, "the Info section grew by the block");
        const held = await wvT.waitFor(() => Math.abs(top("tags")) <= 1.5 || null, 3000);
        assert.isOk(held, "Tags still at the top: " + top("tags"));
        unprobe();
        await settle();
        assert.approximately(top("tags"), 0, 1.5, "and after the block is gone");
    });

    it("once the user has scrolled elsewhere, nothing is held in place", async function () {
        await pinTags();
        // Up by 200 px. Where Tags then settles is the pane's (Zotero's
        // pin padding goes with the pin): 103 px down on both 1.0.0-beta.1
        // CI runners whatever the scroll, so fixed 150- and 200-px
        // expectations failed while the behaviour held (2026-11-03). What
        // matters: Tags is off the top -- the user scrolled elsewhere.
        pp.scrollTop = Math.max(0, pp.scrollTop - 200);
        await settle();
        const t0 = top("tags");
        assert.isAtLeast(t0, 20, "Tags scrolled down the pane by the user: " + t0);
        probeIn(300);
        await settle();
        assert.isAtLeast(top("tags") - t0, 290, "the growth moved Tags, as the user's scroll position stands: " + top("tags"));
        unprobe();
        await settle();
    });

    // A tab just opened, a section asked for by its button: it reached its place, then Connections above it was filled and pushed it
    // 238 or 259 px down (20 openings of 20, 2026-12-31).
    describe("a section asked for by its button in the side navigation, none pinned", function () {
        let Q = null;
        const show = async (it) => {
            await ZP.selectItems([it.id]);
            assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === it.id) || null, 5000), "fixture: " + it.getField("title") + " shown");
            await settle();
        };
        // Zotero shows an item it has just made: back to P, or "another item" below would be the same one.
        before(async function () { Q = await wvT.createItem("journalArticle", { title: "WVANCHOR another paper", abstractNote: "WVANCHOR abstract." }); await settle(); await show(P); });
        afterEach(async function () { unprobe(); await settle(); });   // a red one leaves no block to the next
        after(async function () { await ZP.selectItems([P.id]); await settle(); await wvT.erase(Q); });
        const ask = async (id) => {
            det.pinnedPane = "";
            pp.scrollTop = 0;
            await settle();
            assert.isAtLeast(top(id), 20, "fixture: " + id + " is not at the top yet");
            const btn = det.sidenav.querySelector('.btn[data-pane="' + id + '"]');
            assert.isOk(btn, "fixture: the button of " + id);
            btn.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, button: 0 }));
        };
        const there = async (id, what) => {
            assert.isOk(await wvT.waitFor(() => (Math.abs(top(id)) <= 1.5 && !det._wvPinAnchor.busy) || null, 5000), what + ": " + top(id));
            await settle();
            assert.approximately(top(id), 0, 1.5, what + ", and it stays");
        };

        it("what stands above it grows, then shrinks: it stays at the top", async function () {
            await ask("tags");
            await there("tags", "the button brings Tags to the top");
            probeIn(300);
            await there("tags", "300 px more above");
            unprobe();
            await there("tags", "and gone again");
            assert.isNotOk(det.pinnedPane, "nothing was pinned");
        });

        it("what grows above while the pane still scrolls to it: at the top in the end", async function () {
            await ask("tags");
            probeIn(300);
            await there("tags", "grown on the way");
            unprobe();
            await settle();
        });

        it("the user scrolls away, or another item is shown: nothing is held", async function () {
            await ask("tags");
            await there("tags", "at the top");
            pp.scrollTop = Math.max(0, pp.scrollTop - 200);
            await settle();
            const t0 = top("tags");
            assert.isAtLeast(t0, 20, "fixture: scrolled away: " + t0);
            probeIn(300);
            await settle();
            assert.isAtLeast(top("tags") - t0, 290, "the growth moves Tags: " + top("tags"));
            unprobe();
            await ask("tags");
            await there("tags", "at the top again");
            assert.strictEqual(det.item.id, P.id, "fixture: still the first item");
            await show(Q);
            // Its sections drawn: a line above Tags can still go (21.3 px on Zotero 10.0.11).
            let last = NaN;
            assert.isOk(await wvT.waitFor(() => { const t = top("tags"), same = Math.abs(t - last) < 0.1; last = t; return same || null; }, 5000, 500), "fixture: Tags stands still");
            const t1 = top("tags"), st1 = pp.scrollTop;
            probeIn(300);
            await settle();
            const said = "another item: Tags from " + t1 + " to " + top("tags") + ", scrolled " + st1 + " to " + pp.scrollTop;
            assert.approximately(pp.scrollTop, st1, 1.5, "the view is not moved, " + said);
            assert.isAtLeast(top("tags") - t1, 200, "the growth moves Tags, " + said);
            unprobe();
            await show(P);
        });

        it("asked for, then locked: the pane stays where it is, and unlocking takes nobody back", async function () {
            const view = wv._wvPaneLockView(det), was = wv._wvPaneLockPref(view);
            const lock = async (ids) => { wv._wvPaneLockSetPref(view, ids); wv._wvPaneLockApplyAll(); await wvT.sleep(600); };   // fixed-wait: the pane laid out again, and what its observers do about it.
            try {
                await ask("tags");
                await there("tags", "at the top");
                const st0 = pp.scrollTop;
                await lock(["tags"]);
                const st1 = pp.scrollTop;
                assert.isAtMost(st1, st0 + 1.5, "locked: the pane did not run on, from " + st0 + " to " + st1);
                probeIn(300);
                await settle();
                assert.approximately(pp.scrollTop, st1, 1.5, "300 px more above: the view stays");
                await lock(was);
                assert.isAtLeast(top("tags"), 100, "unlocked: the view is not taken back to it");
            }
            finally { await lock(was); unprobe(); await settle(); }
        });

        it("the smooth scroll is there, Zotero still counts still frames: what grows then, or grew on the way, is right two frames later", async function () {
            const own = Object.prototype.hasOwnProperty.call(det, "_waitForScroll"), orig = det._waitForScroll;
            assert.isFunction(orig, "fixture: how Zotero waits for the end of its scroll");
            // GitHub's Windows asks for less motion: the pane was at its place in one jump there, no step to see (2027-01-01).
            const motionOff = await wvT.motion(win);
            const ends = [];   // each call held: Zotero can ask twice
            det._waitForScroll = async function (...a) { await orig.apply(this, a); await new Promise((r) => { ends.push(r); }); };
            const frame = () => new Promise((r) => win.requestAnimationFrame(() => win.setTimeout(r, 0)));
            const letGo = () => { for (const r of ends.splice(0)) r(); };
            const over = async () => { assert.isOk(await wvT.waitFor(() => ends.length || null, 5000), "fixture: Zotero's own wait is over"); letGo(); await wvT.waitFor(() => !det._wvPinAnchor.busy || null, 5000); };
            try {
                await ask("tags");
                // There, and standing still: its last pixel takes several frames (a first form of this case began at 1.5 px).
                const b0 = wvT.budget(5000);
                for (let same = 0, last = NaN; same < 6 && !b0.over();) { await frame(); same = pp.scrollTop === last && Math.abs(top("tags")) <= 1.5 ? same + 1 : 0; last = pp.scrollTop; }
                assert.isFalse(b0.over(), "fixture: Tags at the top, the scroll still: " + top("tags"));
                assert.isTrue(det._disableScrollHandler, "fixture: Zotero says its scroll goes on");
                const place = top("tags");
                probeIn(21);
                await frame(); await frame();
                assert.approximately(top("tags"), 0, 1.5, "21 px more above, once there (from " + place + ")");
                assert.isTrue(det._disableScrollHandler, "fixture: Zotero says its scroll still goes");
                await over();
                unprobe();
                // On the way: the scroll goes on by itself, step by step, and the place is put right when it is there.
                await ask("tags");
                probeIn(21);
                const steps = [], b = wvT.budget(5000);
                let there = 0, right = 0, near = 0, t0 = 0, t1 = 0;   // `near`, `t0`, `t1`: when the scroll had 1.5 px left, 1 px, and when it was put right
                for (let n = 1; !right && !b.over(); n++) {
                    await frame();
                    const t = top("tags"), now = win.performance.now();
                    steps.push(Math.round(t * 10) / 10);
                    // Within a pixel of its end, 21 px short of Tags: put right from there on, not before; the last pixels can take several frames each.
                    if (!near && t <= 22.5) near = now;
                    if (!there && t <= 22) { there = n; t0 = now; }
                    if (Math.abs(t) <= 1.5) { right = n; t1 = now; }
                }
                assert.isAbove(right, 0, "21 px more on the way, put right: " + steps.join(", "));
                // Our own wait: four frames, or on a fast screen the time of four at 60 a second.
                const took = (right - there) + " frames, " + Math.round(t1 - t0) + " ms after the last pixel began; the half pixel before it: " + Math.round(t0 - near) + " ms";
                assert.isTrue(right - there <= 4 || t1 - t0 <= 70, "put right " + took + ": " + steps.join(", "));
                assert.isAtLeast(new Set(steps.filter((t) => t > 30)).size, 3, "the scroll not cut short: " + steps.join(", "));
                assert.isTrue(det._disableScrollHandler, "fixture: Zotero says its scroll still goes, the second time");
                await over();
                assert.approximately(top("tags"), 0, 1.5, "and it stays");
                this.test.title += " [" + took + "; " + steps.slice(-9).join(", ") + "]";
            }
            finally {
                await motionOff();
                if (own) det._waitForScroll = orig; else delete det._waitForScroll;
                letGo();
                await wvT.waitFor(() => !det._wvPinAnchor.busy || null, 5000);
            }
        });

        it("Zotero's scroll ended a pixel short: the section asked for is put in its place", async function () {
            const own = Object.prototype.hasOwnProperty.call(det, "_waitForScroll"), orig = det._waitForScroll, ends = [];
            det._waitForScroll = async function (...a) { await orig.apply(this, a); await new Promise((r) => { ends.push(r); }); };
            const frame = () => new Promise((r) => win.requestAnimationFrame(() => win.setTimeout(r, 0)));
            const letGo = () => { for (const r of ends.splice(0)) r(); };
            try {
                // A whole number of pixels above Tags, whatever the fonts: the scroll, on whole pixels, can then bring it right to the top.
                det.pinnedPane = "";
                pp.scrollTop = 0;
                await settle();
                probeIn(1 - top("tags") % 1);
                await ask("tags");
                assert.isOk(await wvT.waitFor(() => ends.length || null, 5000), "fixture: Zotero's own wait is over");
                assert.approximately(top("tags"), 0, 0.3, "fixture: Tags at the top");
                pp.scrollTop -= 1;
                const short = top("tags");
                assert.isTrue(short >= 0.6 && short < 1.5, "fixture: about a pixel short: " + short);
                letGo();
                assert.isOk(await wvT.waitFor(() => !det._wvPinAnchor.busy || null, 5000), "fixture: Zotero's scroll is over");
                await frame(); await frame();
                assert.approximately(top("tags"), 0, 0.6, "put in its place, from " + short);
                assert.isTrue(det._wvPinAnchor.armed, "and held there");
            }
            finally {
                if (own) det._waitForScroll = orig; else delete det._waitForScroll;
                letGo();
                await wvT.waitFor(() => !det._wvPinAnchor.busy || null, 5000);
            }
        });

        it("Zotero still draws after its scroll: what grows meanwhile, or grew on the way, is put right at once", async function () {
            const own = Object.prototype.hasOwnProperty.call(det, "_afterScrollToPane"), orig = det._afterScrollToPane;
            assert.isFunction(orig, "fixture: what Zotero does after its scroll");
            let open = null;
            det._afterScrollToPane = async function (...a) { await new Promise((r) => { open = r; }); return orig.apply(this, a); };
            const over = () => !!open && !det._disableScrollHandler;
            const at = () => (Math.abs(top("tags")) <= 1.5) || null;
            try {
                await ask("tags");
                assert.isOk(await wvT.waitFor(() => (over() && at()) || null, 5000), "fixture: Tags at the top, Zotero's scroll over: " + top("tags"));
                probeIn(300);
                assert.isOk(await wvT.waitFor(at, 600), "grown after the scroll: " + top("tags"));
                assert.isTrue(det._wvPinAnchor.busy, "and Zotero's call still open");
                open(); open = null;
                await wvT.waitFor(() => !det._wvPinAnchor.busy || null, 5000);
                unprobe();
                await ask("tags");
                probeIn(300);
                assert.isOk(await wvT.waitFor(() => (over() && at()) || null, 5000), "grown on the way: " + top("tags"));
                assert.isTrue(det._wvPinAnchor.busy, "and Zotero's call still open, the second time");
                // The user's hand meanwhile: theirs.
                pp.dispatchEvent(new win.WheelEvent("wheel", { bubbles: true, deltaY: -100 }));
                pp.scrollTop -= 150;
                await settle();
                const t0 = top("tags");
                unprobe();
                await settle();
                assert.isBelow(top("tags"), t0 - 200, "the user scrolled: what shrinks above moves Tags, from " + t0);
            }
            finally {
                if (open) open();
                if (own) det._afterScrollToPane = orig; else delete det._afterScrollToPane;
                await wvT.waitFor(() => !det._wvPinAnchor.busy || null, 5000);
                unprobe();
                await settle();
            }
        });
    });

    it("the teardown leaves Zotero's single scroll (the section drifts: the bug the spec sees), the wiring takes it again", async function () {
        wv._wvTeardownPinAnchorFix();
        try {
            // (The section locked at the bottom keeps its own layer there, pane-lock.ts.)
            assert.deepEqual(anchorLayers(det), [], "no anchor layer left on scrollToPane");
            assert.isNotOk(det._wvPinAnchor, "no observer left");
            await pinTags();
            probeIn(300);
            await settle();
            assert.isAtLeast(top("tags"), 290, "Zotero's own pane: Tags pushed down by the block -- the upstream behaviour");
            unprobe();
            await settle();
        }
        finally { wv._wvWirePinAnchorFix(win); }
        assert.deepEqual(anchorLayers(det), ["pinAnchor"]);
        await pinTags();
        probeIn(300);
        const held = await wvT.waitFor(() => Math.abs(top("tags")) <= 1.5 || null, 3000);
        assert.isOk(held, "wired again, held again: " + top("tags"));
        unprobe();
        await settle();
    });

    // The attachment preview grows INSIDE Zotero's own ResizeObserver
    // callback (attachmentPreview.js _handleResize sets --preview-width; the
    // host's `transition: height` cannot animate an auto height, so it
    // jumps), and a size change made inside a resize callback reaches an
    // observer of a SHALLOWER target only on the next tick (the loop's
    // undelivered notifications): the frame in between painted the pinned
    // section pushed down, pulled back a frame later (MJT 2026-11-03, "it
    // flickers quickly before coming back to the correct position. Please
    // fix properly"). Two fixes: a preview above the pinned section whose
    // stored width is stale is sized BEFORE Zotero's pin scroll, so nothing
    // grows after it; and a resize callback settles the anchor in the same
    // call. Zotero's own watch on the preview is paused for the probe, or it
    // would redo the width itself a tick later. FAILED on dev.160.
    it("a stale preview above the pinned section is sized before the pin scroll; a resize callback settles the anchor in the same call", async function () {
        // Missed the shrink by 430 px once in the suite's second half run
        // alone, passed on its rerun (2026-11-03): retried on CI, logged, the
        // anchor's state in the message for the next miss.
        wvT.ciRetries(this, 2);
        const A = await wvT.createTestPDFItem("wvanchor-pdf", { parentItemID: P.id });
        let pv = null;
        try {
            // On Unfiled Items (a search view) Zotero selects the PDF it has just added; on My Library it does not. The
            // collections people-pane and people-scope erase leave the left pane there (Zotero's _selectAfterRowRemoval),
            // and a PDF has no Attachments section (final320, 2026-12-24). The paper again.
            await ZP.selectItems([P.id]);
            assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === P.id && det.getEnabledPane("attachments") && det.getEnabledPane("tags") ? true : null), 15000), "fixture: the pane on the paper, not on its new PDF");
            det.pinnedPane = "";
            await det.scrollToPane("attachments", "instant");
            const box = det.getEnabledPane("attachments");
            pv = await wvT.waitFor(() => (box && box._preview && box._preview.dataset.previewStatus === "success" && box._preview._lastRenderID === A.id) ? box._preview : null, 30000);
            assert.isOk(pv, "the Attachments section's preview, rendered");
            assert.isFalse(pv.disableResize, "the section's preview follows its box's width");
            assert.isOk(pv._resizeOb, "Zotero's own watch on it");
            assert.include(wvT.lib().wvWrapLayers(pv, "_handleResize").map(l => l.layer), "pinAnchor", "its resize callback wrapped");
            const widthVar = () => win.getComputedStyle(pv).getPropertyValue("--preview-width").trim();
            const S = det._wvPinAnchor;
            assert.isOk(S && typeof S.settle === "function" && typeof S.presize === "function", "the anchor, with its settle and presize");
            // How close Tags is held: 1.5 px on Zotero 11; 3 on Zotero 10,
            // whose preview re-fits its page by 1.7-2.5 px after the
            // anchor's move (10.0.6 here, 10.0.7 on both CI runners,
            // 2026-11-03) -- without the anchor the drift is the preview's
            // whole height, 100+ px.
            const TOL = parseInt(Zotero.version, 10) >= 11 ? 1.5 : 3;
            pv._resizeOb.disconnect();
            // Part 1: the stored width stale (what an empty Attachments
            // section leaves: 0px), then Zotero's pin scroll to Tags, below
            // Attachments: the width set before the scroll, no growth after.
            pv.style.setProperty("--preview-width", "0px");
            await settle();
            const moves0 = S.moves;
            det.pinnedPane = "tags";
            const hBefore = det.getEnabledPane("attachments").getBoundingClientRect().height;
            await det.scrollToPane("tags", "instant");
            assert.strictEqual(widthVar(), pv.clientWidth + "px", "sized before the scroll, by Zotero's own width rule");
            const hAfter = det.getEnabledPane("attachments").getBoundingClientRect().height;
            assert.isAbove(hAfter - hBefore, 100, "the section grew by the preview's height before the scroll, not after it");
            await settle();
            assert.approximately(top("tags"), 0, TOL, "Tags at the top");
            // (The page may still re-fit by a few pixels after the scroll --
            // the reader's ratio at the new width -- and the observer holds
            // that: `moves` is not asserted here.)
            // Part 2: shrunk outside any callback, the observer holds Tags on
            // its tick; grown back inside the resize callback, the wrap
            // holds Tags in the same call, before any tick.
            pv.style.setProperty("--preview-width", "0px");
            const held = await wvT.waitFor(() => Math.abs(top("tags")) <= TOL && S.moves > moves0 ? true : null, 3000);
            // The anchor's state with the miss (the suite's second half, run
            // alone, missed by 430 px, 2026-11-03: armed? scroll vs what it
            // expected, the range, Zotero's spacer, the pin).
            const st = () => JSON.stringify({ top: top("tags"), armed: S.armed, busy: S.busy, moves: S.moves, moves0, scrollTop: pp.scrollTop, expected: S.expected,
                scrollHeight: pp.scrollHeight, clientHeight: pp.clientHeight, minScroll: det._minScrollHeight, pin: det.pinnedPane, pinnedId: S.pinnedId });
            assert.isOk(held, "the shrink compensated by the observer: " + st());
            const moves1 = S.moves;
            pv._handleResize();
            assert.strictEqual(widthVar(), pv.clientWidth + "px");
            assert.approximately(top("tags"), 0, TOL, "Tags at the top right after the call");
            assert.isAtLeast(S.moves, moves1 + 1, "settled by the callback's wrap");
            await settle();
            assert.approximately(top("tags"), 0, TOL, "and still");
        }
        finally {
            try { if (pv && pv._resizeOb) pv._resizeOb.observe(pv); } catch (e) {}
            await wvT.erase(A);
        }
    });

    it("a reader tab's context pane gets it too", async function () {
        const A = await wvT.createTestPDFItem("wvanchor-pdf", { parentItemID: P.id });
        const reader = await wvT.openReaderTab(A.id);
        try {
            const cd = await wvT.waitFor(() => doc.getElementById(reader.tabID + "-context"), 15000);
            assert.isOk(cd, "the tab's item-details");
            const layers = await wvT.waitFor(() => { const l = anchorLayers(cd); return l.length ? l : null; }, 5000);
            assert.deepEqual(layers || [], ["pinAnchor"]);
        }
        finally { wvT.closeReaderTab(reader); }
    });
});

// The pane's WIDTH (MJT 2026-11-19, "Can you fix the bug that the item pane
// scrolls when resizing?" -- the library pane with a section pinned, and
// reader tabs' item pane). Driven as a splitter drag is: nsSplitterFrame
// writes the pane's `width` attribute and inline width, then the
// onmousemove handler runs -- in a TASK between frames, and it flushes
// layout (updateLayoutConstraints reads scrollHeight) -- one write per
// frame; what each frame painted is read in a task after it (a rAF runs
// before the frame's observers). Measured on 1.2.1-dev.3 (11.0-beta.4, the
// runner): a reader tab with Related pinned was DISARMED at the first step
// that took a line off the header -- the taller scroller clamps scrollTop
// at the range's end, which the pinned section's spacer puts exactly at it,
// and the clamp's scroll event came before the observer -- then Related
// ended 95-191 px off the top; the library the same in the runner's
// 1000 x 600 window (47.8 px), plus one painted frame off by the preview's
// whole change (56 px: Zotero's preview observer calls a bound
// `_handleResize`, the wrap never runs from it). With no pin (WV-TEMP-113626)
// the box at the top edge moved with every re-wrap above it.
describe("Weavero — WV-TEMP-134569 / 113626: a change of the item pane's width (a splitter drag) moves neither the pinned section nor what is at the top", function () {
    this.timeout(300000);
    let wv, win, doc, ZP, P, Q, A, det, reader, cd, saved;
    const R = (v) => Math.round(v * 10) / 10;
    const frame = () => new Promise(r => win.requestAnimationFrame(() => r(undefined)));
    const task = () => new Promise(r => win.setTimeout(r, 0));
    const settle = async () => { for (let i = 0; i < 3; i++) await frame(); await wvT.sleep(150); await frame(); await task(); };
    // As above: 1.5 px on Zotero 11, 3 on Zotero 10 (its preview re-fits).
    const TOL = () => (parseInt(Zotero.version, 10) >= 11 ? 1.5 : 3);
    const LONG = "WVWIDTH A rather long article title about drops impacting thin liquid films, bubble entrapment and the way a text wraps when its pane changes width";
    const ABS = "WVWIDTH abstract. " + "We study how a falling drop entraps a bubble when it meets a liquid surface, and how the entrapped bubble rises, splits and finally escapes through the film. ".repeat(6);
    /** The library's item pane and the reader tabs' context pane: what a
     *  drag of their splitter writes, then its onmousemove handler. */
    const LIB = {
        el: () => doc.querySelector("#zotero-item-pane"),
        set(w) { const e = LIB.el(); e.setAttribute("width", String(Math.round(w))); e.style.width = Math.round(w) + "px"; ZP.updateLayoutConstraints(); },
        get: () => LIB.el().getBoundingClientRect().width,
    };
    const CTX = {
        el: () => doc.getElementById("zotero-context-pane"),
        set(w) { const e = CTX.el(); e.setAttribute("width", String(Math.round(w))); e.style.width = Math.round(w) + "px"; win.ZoteroContextPane.update(); },
        get: () => CTX.el().getBoundingClientRect().width,
    };
    const topIn = (d, el) => el.getBoundingClientRect().top - d._paneParent.getBoundingClientRect().top;
    /** The deepest box crossing (or first below) the scroller's top edge:
     *  what is read there (the test's own copy of the rule, pane.ts anchorIn:
     *  no sticky box, no XUL popup or popupset, no box out of the scroller's
     *  flow -- a closed author menu was taken for it, 2026-11-28). */
    const POPUP_TAGS = new Set(["popupset", "menupopup", "panel", "tooltip"]);
    const atEdge = (d) => {
        const pp = d._paneParent, edge = pp.getBoundingClientRect().top;
        const outOfFlow = (c, pos) => pos === "fixed" || (pos === "absolute" && c.offsetParent !== undefined && !(c.offsetParent && pp.contains(c.offsetParent)));
        const walk = (root, depth) => {
            for (const c of Array.from(root.children || [])) {
                if (POPUP_TAGS.has(c.localName)) continue;
                const r = c.getBoundingClientRect();
                if (!r.height) { const a = depth < 12 && c.firstElementChild ? walk(c, depth + 1) : null; if (a) return a; continue; }
                if (r.bottom <= edge + 0.5) continue;
                const pos = win.getComputedStyle(c).position;
                if (pos === "sticky" || outOfFlow(c, pos)) continue;
                if (r.top >= edge - 0.5 || depth >= 12 || !c.firstElementChild) return c;
                return walk(c, depth + 1) || c;
            }
            return null;
        };
        return walk(pp, 0);
    };
    // Big steps, then a slow drag each way: one write per frame.
    const STEPS = [-120, 60, 180, -120, ...new Array(12).fill(-10), ...new Array(12).fill(10)];
    /** `pane` dragged through STEPS from `base`; `el`'s painted offset read
     *  after every frame. The worst frame and the end, from the start. */
    const drag = async (pane, d, el, base) => {
        pane.set(base);
        await settle();
        const ref = topIn(d, el);
        let worst = 0;
        const widths = [];
        for (const step of STEPS) {
            await frame();
            await task();
            const off = topIn(d, el) - ref;
            if (Math.abs(off) > Math.abs(worst)) worst = off;
            pane.set(pane.get() + step);
            widths.push(Math.round(pane.get()));
        }
        await frame();
        await task();
        if (Math.abs(topIn(d, el) - ref) > Math.abs(worst)) worst = topIn(d, el) - ref;
        await settle();
        return { worst: R(worst), end: R(topIn(d, el) - ref), widths: widths.join(",") };
    };
    const reselect = async () => { await ZP.selectItems([Q.id]); await wvT.sleep(300); await ZP.selectItems([P.id]); await wvT.sleep(1200); await settle(); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvFixPinAnchor", "_wvWirePinAnchorFix"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        saved = { size: [win.outerWidth, win.outerHeight], libW: LIB.el().getAttribute("width"), ctxW: CTX.el().getAttribute("width"), ctxCollapsed: !!win.ZoteroContextPane.collapsed };
        // Room for the panes to change width (the runner opens at 1000 px);
        // the height kept, so the preview stays below its height cap.
        win.resizeTo(Math.min(1600, win.screen.availWidth), win.outerHeight);
        await wvT.sleep(800);
        P = await wvT.createItem("journalArticle", { title: LONG, abstractNote: ABS, publicationTitle: "Journal of Fluid Mechanics", volume: "973", pages: "A9", date: "2023" });
        P.setCreators([1, 2, 3, 4, 5].map(i => ({ firstName: "Author" + i, lastName: "Longname-Surname" + i, creatorType: "author" })));
        for (const t of ["bubble entrapment", "drop impact", "thin films", "surface tension", "high-speed imaging"]) P.addTag(t);
        await P.saveTx();
        A = await wvT.createTestPDFItem("wvwidth-pdf", { parentItemID: P.id });
        Q = await wvT.createItem("book", { title: "WVWIDTH other item" });
        await ZP.selectItems([P.id]);
        det = await wvT.waitFor(() => { const d = doc.querySelector("#zotero-item-pane item-details"); return d && d._paneParent && d._paneParent.clientHeight && d.getEnabledPane("related") ? d : null; }, 15000);
        assert.isOk(det, "the library's item pane, with a Related section");
        saved.pin = det.pinnedPane || "";
        // The preview shown once (it is created lazily: #44's precondition).
        det.pinnedPane = "";
        await det.scrollToPane("attachments", "instant");
        const box = det.getEnabledPane("attachments");
        const pv = await wvT.waitFor(() => (box && box._preview && box._preview.dataset.previewStatus === "success" && box._preview._lastRenderID === A.id) ? box._preview : null, 30000);
        assert.isOk(pv, "the Attachments section's preview, rendered");
    });

    after(async function () {
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        try { if (det) det.pinnedPane = saved.pin; } catch (e) {}
        try { if (saved.libW) { LIB.el().setAttribute("width", saved.libW); LIB.el().style.width = saved.libW + "px"; } } catch (e) {}
        try { if (saved.ctxW) CTX.el().setAttribute("width", saved.ctxW); else CTX.el().removeAttribute("width"); } catch (e) {}
        try { if (saved.ctxCollapsed) win.ZoteroContextPane.collapsed = true; } catch (e) {}
        try { win.resizeTo(saved.size[0], saved.size[1]); } catch (e) {}
        await wvT.erase(A, P, Q);
    });

    it("the library pane, Related pinned: held in every painted frame of a drag, still armed", async function () {
        assert.isFalse(doc.hidden, "the runner window is visible (frames and observers run)");
        det.pinnedPane = "related";
        LIB.set(480);
        await reselect();
        const S = det._wvPinAnchor, rel = det.getEnabledPane("related");
        assert.isOk(S && S.armed, "armed by the render's pin scroll");
        assert.approximately(topIn(det, rel), 0, TOL(), "Related at the top");
        const r = await drag(LIB, det, rel, 480);
        assert.isTrue(S.armed, "still armed: " + JSON.stringify(r));
        assert.isAtMost(Math.abs(r.end), TOL(), "Related at the top after the drag: " + JSON.stringify(r));
        assert.isAtMost(Math.abs(r.worst), TOL(), "and in every painted frame: " + JSON.stringify(r));
    });

    it("the scroller growing at the end of its range (the header losing a line) clamps scrollTop: held, not taken for the user's scroll", async function () {
        det.pinnedPane = "related";
        await reselect();
        const S = det._wvPinAnchor, pp = det._paneParent, rel = det.getEnabledPane("related"), hdr = det._header;
        assert.isTrue(S.armed, "armed");
        // The spacer as Zotero's own rule sizes it for the pinned section
        // (_getMinScrollHeightForPane; its scroll handler trims it to that):
        // the range ends at the pinned section, the content below being short.
        det._minScrollHeight = topIn(det, rel) + pp.scrollTop + pp.getBoundingClientRect().height;
        await settle();
        assert.isAtLeast(pp.scrollTop, pp.scrollHeight - pp.clientHeight - 1, "scrollTop at the range's end: " + JSON.stringify({ st: pp.scrollTop, sh: pp.scrollHeight, ch: pp.clientHeight }));
        const h = hdr.getBoundingClientRect().height, cut = Math.min(30, Math.floor(h - 10));
        assert.isAtLeast(cut, 10, "a header to take a line off: " + h);
        const ref = topIn(det, rel);
        try {
            await frame();
            await task();
            const st0 = pp.scrollTop;
            hdr.style.setProperty("max-height", (h - cut) + "px");
            hdr.style.setProperty("overflow", "hidden");
            void pp.scrollHeight;   // the mousemove handler's flush: the clamp now, its scroll event before the observer
            assert.isBelow(pp.scrollTop, st0 - 1, "the taller scroller clamped scrollTop (the case under test)");
            await settle();
            assert.isTrue(S.armed, "still armed: the clamp is layout's");
            assert.approximately(topIn(det, rel) - ref, 0, TOL(), "Related back at the top");
        }
        finally {
            hdr.style.removeProperty("max-height");
            hdr.style.removeProperty("overflow");
            await settle();
        }
        assert.approximately(topIn(det, rel) - ref, 0, TOL(), "and when the header takes its line back");
    });

    it("no pin: the box at the top edge stays put across a drag (library)", async function () {
        det.pinnedPane = "";
        await reselect();
        const pp = det._paneParent;
        pp.scrollTop = Math.round((pp.scrollHeight - pp.clientHeight) / 2);   // the user's scroll
        await settle();
        const el = atEdge(det);
        assert.isOk(el, "a box at the top edge");
        const r = await drag(LIB, det, el, 480);
        assert.isAtMost(Math.abs(r.end), TOL(), el.tagName + " where it was after the drag: " + JSON.stringify(r));
        assert.isAtMost(Math.abs(r.worst), TOL(), "and in every painted frame: " + JSON.stringify(r));
    });

    // A popup of a section, opened once (2026-11-28). Gecko lays a XUL popup
    // out only while it shows and keeps that box once it is closed
    // (nsMenuPopupFrame::CanSkipLayout), where it opened: `position: fixed`
    // (xul.css), it scrolls with nothing. Zotero's author menu sits in the
    // Info section's popupset, BEFORE the rows (itemBox.js): after a
    // right-click on an author -- people.spec.js's -- the walk took the closed
    // menu for the box at the top edge and held it, while the rows moved by
    // a wrapped line (-17.3 / +17.3 px at 360 / 600 px). The test above failed
    // in every full run on Zotero 10 and 11 and passed alone (bisected to
    // people.spec.js). The browser's own anchoring never picks a box outside
    // the scroller's flow (Gecko ScrollAnchorContainer::FindAnchorInList).
    // Written before the fix; the fixture checks keep it from passing on a
    // runner where the closed menu has no box. Except on macOS, where it is
    // skipped (PENDING_ALLOWLIST) when the menu does not open or keeps no
    // box (2026-11-28 review): Zotero opens this menu as a context menu
    // (openPopupAtScreen's third argument, itemBox.js), which Gecko shows as
    // a native NSMenu on a Mac (#48, column-picker-mac.spec.js). That Gecko
    // never lays such a menu out, so its box stays 0, is a guess (the local
    // Firefox mirror has no nsXULPopupManager): the skip asks the state and
    // the box themselves, and asserts them everywhere else.
    it("no pin: a closed popup of a section (Zotero's author menu, right-clicked once) is never the box held at the top edge (library)", async function () {
        const POP = "popupset, menupopup, panel, tooltip";
        const pathOf = (el) => { const out = []; for (let e = el; e && out.length < 6 && e !== det._paneParent; e = e.parentElement) out.push(e.localName + (e.id ? "#" + e.id : "")); return out.reverse().join(" > "); };
        det.pinnedPane = "";
        await reselect();
        LIB.set(480);
        await settle();
        const pp = det._paneParent, info = det.getEnabledPane("info");
        assert.isOk(det._wvPinAnchor && typeof det._wvPinAnchor.capture === "function", "the anchor");
        const pop = info.querySelector("#zotero-creator-transform-menu");
        assert.isOk(pop, "fixture: Zotero's author menu in the Info section");
        try {
            // The first author's row a quarter down the pane, then a right-click
            // on it as people.spec.js makes one: Zotero's row handler
            // (itemBox.js createContextMenuHandler -> handlePopupOpening) opens
            // the menu at the click (openPopupAtScreen).
            const cv = info.querySelector(".creator-type-value");
            assert.isOk(cv, "fixture: an author row in the Info section");
            pp.scrollTop += Math.round(cv.getBoundingClientRect().top - pp.getBoundingClientRect().top - pp.clientHeight / 4);
            await settle();
            const r = cv.getBoundingClientRect(), view = pp.getBoundingClientRect();
            assert.isTrue(r.top > view.top && r.bottom < view.bottom, "fixture: the author row in view: " + JSON.stringify({ row: [R(r.top), R(r.bottom)], view: [R(view.top), R(view.bottom)] }));
            cv.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2,
                screenX: Math.round(win.mozInnerScreenX + r.left + 20), screenY: Math.round(win.mozInnerScreenY + r.top + 5) }));
            const opened = await wvT.waitFor(() => pop.state === "open" || null, 5000, 50);
            if (!opened && Zotero.isMac) this.skip();   // platform: macOS shows a context menu as a native NSMenu (#48), not a popup of Gecko's own
            assert.isOk(opened, "fixture: the author menu opened: " + pop.state);
            pop.hidePopup();
            assert.isOk(await wvT.waitFor(() => pop.state === "closed" || null, 5000, 50), "fixture: and closed: " + pop.state);
            await settle();
            const pr = pop.getBoundingClientRect();
            if (Zotero.isMac && !(pr.height > 0)) this.skip();   // platform: macOS shows a context menu as a native NSMenu (#48), never laid out by Gecko -- no closed box to take
            assert.isAbove(pr.height, 0, "fixture: the closed menu keeps the box it was laid out in (else this test checks nothing): " + JSON.stringify([R(pr.top), R(pr.height)]));
            // The user's scroll: the Language row at the top edge, half of it
            // above (where the test above, run alone, finds the box at the edge).
            const lab = info.querySelector("#itembox-field-language-label");
            assert.isOk(lab, "fixture: the Info section's Language row");
            const lr = lab.getBoundingClientRect();
            pp.scrollTop += Math.round(lr.top - pp.getBoundingClientRect().top + lr.height / 2);
            await settle();
            const edge = pp.getBoundingClientRect().top, ib = info.querySelector("#info-box").getBoundingClientRect(), pb = pop.getBoundingClientRect();
            const geo = JSON.stringify({ edge: R(edge), infoBox: [R(ib.top), R(ib.bottom)], menu: [R(pb.top), R(pb.bottom)], scrollTop: pp.scrollTop });
            assert.isTrue(ib.top < edge && ib.bottom > edge, "fixture: the top edge inside the Info section's #info-box, the popupset's parent: " + geo);
            assert.isAbove(pb.bottom, edge + 0.5, "fixture: the closed menu's box reaches below the top edge: " + geo);
            const S = det._wvPinAnchor;
            assert.isOk(S && S.view && S.view.el, "the anchor keeps the box at the top edge");
            // Strings and booleans, not elements: with a XUL popup as the actual value the failure printed no line in
            // the runner's log (four pre-fix runs, 2026-11-28; cause not found -- an element alone prints).
            assert.strictEqual(pathOf(S.view.el.closest(POP)), "", "the anchor's box is no popup: " + pathOf(S.view.el) + " " + geo);
            const el = atEdge(det);
            assert.isOk(el, "a box at the top edge");
            assert.strictEqual(pathOf(el.closest(POP)), "", "the test's box is no popup either: " + pathOf(el));
            assert.isTrue(S.view.el === el, "the anchor holds the box the test measures: " + pathOf(S.view.el) + " / " + pathOf(el));
            const d = await drag(LIB, det, el, 480);
            assert.isAtMost(Math.abs(d.end), TOL(), pathOf(el) + " where it was after the drag: " + JSON.stringify(d));
            assert.isAtMost(Math.abs(d.worst), TOL(), "and in every painted frame: " + JSON.stringify(d));
        }
        finally {
            try { if (pop && pop.state !== "closed") pop.hidePopup(); } catch (e) {}
        }
    });

    it("a reader tab's item pane, Related pinned: held across a drag of its splitter, still armed", async function () {
        reader = await wvT.openReaderTab(A.id);
        assert.isOk(reader, "a reader tab");
        if (win.ZoteroContextPane.collapsed) win.ZoteroContextPane.collapsed = false;
        cd = await wvT.waitFor(() => { const d = doc.getElementById(reader.tabID + "-context"); return d && d._paneParent && d._paneParent.clientHeight && d.getEnabledPane("related") ? d : null; }, 20000);
        assert.isOk(cd, "the tab's item pane");
        cd.pinnedPane = "related";
        CTX.set(480);
        await settle();
        await cd.render();
        await settle();
        // The pane's own late row drawn BEFORE the drag (T8, 2026-12-20). Zotero's Attachments section, above
        // Related, adds its row for the PDF (22 px) after a DB query (attachmentsBox.js updateRows ->
        // _updateAttachmentIDs -> getBestAttachment -> Zotero.DB.columnQueryAsync, 10.0.11 and 11.0-beta.14):
        // a task, landing up to ~1 s after render() and so at times after drag()'s reference or between a
        // frame and drag()'s read in the task after it. That read then saw Related 22 px down (worst 22, end 0:
        // 4 of 17 legs on 19-20 Dec, Z10 and Z11), a state no frame paints -- the next tick's observer holds
        // the row before its paint (the frame after it read 0 in every red; linux-a runs f1408g1 / h7, probe v6).
        // The row itself is waited for, no time.
        const box = cd.getEnabledPane("attachments");
        const row = await wvT.waitFor(() => (box && !box._asyncRendering && box.querySelector('attachment-row[attachment-id="' + A.id + '"]')) || null, 15000);
        assert.isOk(row, "fixture: the Attachments section's row for the PDF, drawn before the drag");
        await settle();
        const S = cd._wvPinAnchor, rel = cd.getEnabledPane("related");
        assert.isOk(S && S.armed, "armed by the render's pin scroll");
        assert.approximately(topIn(cd, rel), 0, TOL(), "Related at the top, the late row above it held");
        const r = await drag(CTX, cd, rel, 480);
        assert.isTrue(S.armed, "still armed: " + JSON.stringify(r));
        assert.isAtMost(Math.abs(r.end), TOL(), "Related at the top after the drag: " + JSON.stringify(r));
        assert.isAtMost(Math.abs(r.worst), TOL(), "and in every painted frame: " + JSON.stringify(r));
    });

    it("a reader tab, the user scrolled away from the pin: their view stays, the pin is not taken back", async function () {
        assert.isOk(cd, "the previous test's reader tab");
        cd.pinnedPane = "related";
        await cd.render();
        await settle();
        const S = cd._wvPinAnchor, pp = cd._paneParent, rel = cd.getEnabledPane("related");
        pp.scrollTop -= 300;   // the user's scroll
        await settle();
        assert.isFalse(S.armed, "the user's scroll disarmed the pin");
        const el = atEdge(cd);
        assert.isOk(el, "a box at the top edge");
        const r = await drag(CTX, cd, el, 480);
        assert.isFalse(S.armed, "still disarmed");
        assert.isAtLeast(topIn(cd, rel), 100, "Related not taken back to the top: " + R(topIn(cd, rel)));
        assert.isAtMost(Math.abs(r.end), TOL(), el.tagName + " where the user left it: " + JSON.stringify(r));
        assert.isAtMost(Math.abs(r.worst), TOL(), "and in every painted frame: " + JSON.stringify(r));
    });

    it("no pin in a reader tab: the box at the top edge stays put across a drag", async function () {
        assert.isOk(cd, "the reader tab");
        cd.pinnedPane = "";
        await cd.render();
        await settle();
        const pp = cd._paneParent;
        pp.scrollTop = Math.round((pp.scrollHeight - pp.clientHeight) / 2);
        await settle();
        const el = atEdge(cd);
        assert.isOk(el, "a box at the top edge");
        const r = await drag(CTX, cd, el, 480);
        assert.isAtMost(Math.abs(r.end), TOL(), el.tagName + " where it was after the drag: " + JSON.stringify(r));
        assert.isAtMost(Math.abs(r.worst), TOL(), "and in every painted frame: " + JSON.stringify(r));
    });

    it("Zotero's own pin scroll: a scroll the user makes before it settles is not undone; a late growth above is held", async function () {
        det.pinnedPane = "related";
        await reselect();
        const S = det._wvPinAnchor, pp = det._paneParent, rel = det.getEnabledPane("related");
        // The user's wheel and scroll while the pin scroll runs (busy).
        pp.scrollTop -= 200;
        await settle();
        const t0 = win.performance.now();
        const p = det.scrollToPane("related", "instant");
        pp.dispatchEvent(new win.WheelEvent("wheel", { bubbles: true, deltaY: -100 }));
        pp.scrollTop -= 150;
        await p;
        await settle();
        assert.isAtLeast(S.inputAt, t0, "the wheel reached the anchor's input listener");
        assert.isFalse(S.armed, "the user's scroll: nothing held");
        assert.isAtLeast(topIn(det, rel), 100, "Related where the user's scroll put it: " + R(topIn(det, rel)));
        // No input: a section above growing before the pin scroll settles
        // (#43's banner, in the idle gap before scrollToPane resolves) is held.
        pp.scrollTop -= 200;
        await settle();
        const body = det.getEnabledPane("info").querySelector("collapsible-section .body");
        const block = doc.createElement("div");
        block.style.cssText = "display:block;height:300px;";
        const p2 = det.scrollToPane("related", "instant");
        body.appendChild(block);
        try {
            await p2;
            await settle();
            assert.isTrue(S.armed, "armed: no input reached the pane");
            assert.isAtMost(Math.abs(topIn(det, rel)), TOL() + 1, "Related at the top after the late growth: " + R(topIn(det, rel)));
        }
        finally { block.remove(); await settle(); }
        assert.isAtMost(Math.abs(topIn(det, rel)), TOL() + 1, "and after it went: " + R(topIn(det, rel)));
    });
});

// A scroll by the USER lets go of the pinned section, at once (MJT 2026-12-27 06:41, "I cannot scroll up anymore while
// pinned"). Zotero lowers its spacer to the view's bottom at each scroll (itemDetails.js _handleContainerScroll), down to
// a floor it measured when the section was PINNED: stale once what stands above has grown, or another item is shown. The
// range then ended exactly at the user's new scrollTop, and the anchor took each small step for a clamp of the layout and
// put the section back, wheel step after wheel step. Written before the repair.
describe("Weavero — WV-TEMP-134569: with a section pinned, the user scrolls away from it by any small step", function () {
    this.timeout(180000);
    let wv, win, doc, ZP, P, Q, A, det, id, reader, block, saved, floor;
    const R = (v) => Math.round(v * 10) / 10;
    const frame = () => new Promise(r => win.requestAnimationFrame(() => win.setTimeout(r, 0)));
    const topIn = (d, el) => el.getBoundingClientRect().top - d._paneParent.getBoundingClientRect().top;
    /** Until the scroller has not moved for 8 frames (a wheel's or a key's scroll is smooth). */
    const still = async (d) => {
        const pp = d._paneParent;
        for (let n = 0, same = 0, last = NaN; same < 8 && n < 400; n++) { await frame(); same = pp.scrollTop === last ? same + 1 : 0; last = pp.scrollTop; }
    };
    const see = (d) => { const pp = d._paneParent, S = d._wvPinAnchor || {}; return JSON.stringify({ top: R(pp.scrollTop), max: pp.scrollHeight - pp.clientHeight, spacer: R(d._minScrollHeight), floor: R(d._pinnedPaneMinScrollHeight), view: pp.clientHeight, armed: S.armed, target: R(S.target), expected: R(S.expected), moves: S.moves, pin: d.pinnedPane }); };
    const lastPane = (d) => d.getEnabledPanes().filter((p) => p.getBoundingClientRect().height > 0).pop();
    /** Zotero's floor, as measured when the section was pinned (`floor`), is under what it needs now, and the range ends at that
     *  section: MJT's pane. */
    const stale = (d, el) => {
        const pp = d._paneParent;
        assert.isTrue(d._wvPinAnchor && d._wvPinAnchor.armed, "fixture: armed " + see(d));
        assert.approximately(topIn(d, el), 0, 3, "fixture: the pinned section at the top " + see(d));
        assert.isAtLeast(pp.scrollTop, pp.scrollHeight - pp.clientHeight - 1.5, "fixture: at the end of the range " + see(d));
        assert.isAbove(pp.scrollTop + pp.clientHeight - floor, 150, "fixture: Zotero's own floor " + R(floor) + " is stale " + see(d));
    };
    /** The last section pinned with the short item shown, then the long one. */
    const pinned = async () => {
        await ZP.selectItems([Q.id]);
        assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === Q.id) || null, 10000), "fixture: the short item shown");
        await wvT.sleep(400);   // fixed-wait: its sections drawn.
        det.pinnedPane = "";
        id = lastPane(det).dataset.pane;
        det.pinnedPane = id;
        floor = det._pinnedPaneMinScrollHeight;
        assert.isAbove(floor, 0, "fixture: Zotero measured its floor");
        await ZP.selectItems([P.id]);
        assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === P.id && det._wvPinAnchor && det._wvPinAnchor.armed && !det._wvPinAnchor.busy) || null, 15000), "fixture: the long item shown, armed " + see(det));
        await wvT.sleep(400);   // fixed-wait: what is drawn late above it.
        await still(det);
        const el = det.getEnabledPane(id);
        stale(det, el);
        return el;
    };
    const wheel = (d, dy) => {
        const r = d._paneParent.getBoundingClientRect();
        win.windowUtils.sendWheelEvent(r.left + r.width / 2, r.top + r.height / 2, 0, dy, 0, win.WheelEvent.DOM_DELTA_PIXEL, 0, 0, 0, 0);
    };
    /** As a drag of the scroll bar's thumb: a press, then small steps, one a frame. */
    const thumb = async (d, step, n) => {
        const pp = d._paneParent;
        pp.dispatchEvent(new win.PointerEvent("pointerdown", { bubbles: true }));
        for (let i = 0; i < n; i++) { pp.scrollTop -= step; await frame(); }
        await still(d);
    };
    const press = (key, keyCode) => {
        const C = /** @type {any} */ (Components), t = C.classes["@mozilla.org/text-input-processor;1"].createInstance(C.interfaces.nsITextInputProcessor);
        assert.isTrue(t.beginInputTransactionForTests(win), "fixture: keys can be sent");
        const ev = new win.KeyboardEvent("", { key, code: key, keyCode });
        t.keydown(ev); t.keyup(ev);
    };
    const grow = (d, px) => {
        block = doc.createElement("div");
        block.style.cssText = "display:block;height:" + px + "px;";
        d.getEnabledPane("info").querySelector("collapsible-section .body").appendChild(block);
    };
    const ungrow = () => { if (block) { block.remove(); block = null; } };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow(); doc = win.document; ZP = win.ZoteroPane;
        Q = await wvT.createItem("book", { title: "WVUSER short" });
        P = await wvT.createItem("journalArticle", { title: "WVUSER long", abstractNote: "WVUSER abstract. " + "A drop falls on a made-up road and leaves a small round mark that dries before the next one comes. ".repeat(14) });
        P.setCreators(new Array(12).fill(0).map((_, i) => ({ firstName: "Invented", lastName: "Person" + i, creatorType: "author" })));
        await P.saveTx();
        A = await wvT.createTestPDFItem("wvuser-pdf", { parentItemID: P.id });
        await ZP.selectItems([Q.id]);
        det = await wvT.waitFor(() => { const d = doc.querySelector("#zotero-item-pane item-details"); return d && d._paneParent && d._paneParent.clientHeight && d.getEnabledPane("related") ? d : null; }, 15000);
        assert.isOk(det, "the library's item pane");
        saved = det.pinnedPane || "";
    });
    afterEach(async function () { ungrow(); });
    after(async function () {
        try { if (reader) wvT.closeReaderTab(reader); } catch (e) {}
        try { det.pinnedPane = saved; det._minScrollHeight = 0; } catch (e) {}
        await wvT.erase(A, P, Q);
    });

    it("the wheel: the first step up moves the pane, and five of them move it by their sum", async function () {
        const el = await pinned();
        const st0 = det._paneParent.scrollTop;
        wheel(det, -60);
        await still(det);
        assert.isAtLeast(topIn(det, el), 40, "one step of 60 px up " + see(det));
        assert.isFalse(det._wvPinAnchor.armed, "the anchor let go " + see(det));
        for (let i = 0; i < 4; i++) { wheel(det, -60); await still(det); }
        assert.isAtLeast(st0 - det._paneParent.scrollTop, 200, "five steps of 60 px up " + see(det));
    });

    it("the scroll bar: small steps, one a frame, add up", async function () {
        const el = await pinned();
        const st0 = det._paneParent.scrollTop;
        await thumb(det, 2, 3);
        assert.approximately(st0 - det._paneParent.scrollTop, 6, 1, "three steps of 2 px " + see(det));
        await thumb(det, 5, 20);
        assert.approximately(st0 - det._paneParent.scrollTop, 106, 2, "then twenty of 5 px " + see(det));
        assert.isFalse(det._wvPinAnchor.armed, "the anchor let go " + see(det));
        assert.isAtLeast(topIn(det, el), 100, "the pinned section scrolled down the pane");
    });

    it("the keys: Arrow Up, then Page Up", async function () {
        await pinned();
        const pp = det._paneParent, st0 = pp.scrollTop;
        pp.focus();
        press("ArrowUp", 38);
        await still(det);
        const st1 = pp.scrollTop;
        assert.isBelow(st1, st0 - 5, "Arrow Up " + see(det) + " focus " + (doc.activeElement && (doc.activeElement.id || doc.activeElement.localName)));
        press("PageUp", 33);
        await still(det);
        assert.isBelow(pp.scrollTop, st1 - 100, "Page Up " + see(det));
    });

    it("the focus to a field just above (Tab): its line comes into view and stays", async function () {
        const el = await pinned();
        const pp = det._paneParent, order = det.getEnabledPanes(), prev = order[order.indexOf(el) - 1];
        assert.isOk(prev, "fixture: a section above");
        const f = doc.createElement("button");
        f.textContent = "x"; f.style.cssText = "display:block;height:24px;";
        const body = prev.querySelector("collapsible-section") || prev;
        body.appendChild(f);
        try {
            await still(det);
            stale(det, el);
            f.focus();
            await still(det);
            const r = f.getBoundingClientRect(), v = pp.getBoundingClientRect();
            assert.isTrue(r.top >= v.top - 1 && r.bottom <= v.bottom + 1, "the focused field is in view: " + JSON.stringify([R(r.top - v.top), R(r.height)]) + " " + see(det));
        }
        finally { f.remove(); }
    });

    it("after that, a section above that grows or shrinks takes nobody back; the next item shown stands at the pinned section", async function () {
        const el = await pinned();
        await thumb(det, 10, 6);
        const st = det._paneParent.scrollTop, t0 = topIn(det, el);
        assert.isAtLeast(t0, 50, "scrolled up by 60 px " + see(det));
        grow(det, 300);
        await still(det);
        assert.approximately(det._paneParent.scrollTop, st, 1.5, "the scroll stays the user's " + see(det));
        assert.isAtLeast(topIn(det, el) - t0, 290, "the pinned section moved down with the growth " + see(det));
        ungrow();
        await still(det);
        assert.approximately(topIn(det, el), t0, 1.5, "and back with it, not to the top " + see(det));
        await ZP.selectItems([Q.id]);
        assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === Q.id && det._wvPinAnchor.armed && !det._wvPinAnchor.busy) || null, 10000), "the short item shown " + see(det));
        await still(det);
        assert.strictEqual(det.pinnedPane, id, "the pin is kept");
        assert.approximately(topIn(det, det.getEnabledPane(id)), 0, 3, "the next item stands at the pinned section " + see(det));
    });

    it("after small steps, a change of the pane's width keeps the view the user scrolled to", async function () {
        const el = await pinned(), ip = doc.querySelector("#zotero-item-pane"), w0 = Math.round(ip.getBoundingClientRect().width), had = ip.getAttribute("width");
        const set = async (w) => { ip.setAttribute("width", String(w)); ip.style.width = w + "px"; ZP.updateLayoutConstraints(); await still(det); };
        try {
            await thumb(det, 10, 12);
            const t0 = topIn(det, el);
            assert.isAtLeast(t0, 100, "scrolled up by 120 px " + see(det));
            // Wider and back: what stands above wraps in fewer lines, then in as many as before.
            for (const dw of [40, 120]) {
                await set(w0 + dw);
                await set(w0);
                assert.approximately(topIn(det, el), t0, 4, "the view is where the user left it, after +" + dw + " px and back " + see(det));
            }
        }
        finally { await set(w0); if (had === null) ip.removeAttribute("width"); else ip.setAttribute("width", had); }
    });

    it("a clamp of the layout is still held with that stale floor, and the step after it is the user's", async function () {
        const el = await pinned();
        const pp = det._paneParent, hdr = det._header, h = hdr.getBoundingClientRect().height, cut = Math.min(30, Math.floor(h - 10));
        assert.isAtLeast(cut, 10, "fixture: a header to take a line off: " + h);
        try {
            const st0 = pp.scrollTop;
            hdr.style.setProperty("min-height", "0");   // Zotero gives a header of one line 41 px at least.
            hdr.style.setProperty("max-height", (h - cut) + "px");
            hdr.style.setProperty("overflow", "hidden");
            void pp.scrollHeight;
            assert.isBelow(pp.scrollTop, st0 - 1, "fixture: the taller scroller clamped scrollTop " + see(det));
            await still(det);
            assert.isTrue(det._wvPinAnchor.armed, "still armed " + see(det));
            assert.approximately(topIn(det, el), 0, 3, "the pinned section back at the top " + see(det));
            await thumb(det, 4, 10);
            assert.isFalse(det._wvPinAnchor.armed, "the user's steps let go " + see(det));
            assert.isAtLeast(topIn(det, el), 35, "ten steps of 4 px " + see(det));
        }
        finally { hdr.style.removeProperty("min-height"); hdr.style.removeProperty("max-height"); hdr.style.removeProperty("overflow"); await still(det); }
    });

    // The review of 1.3.12 (2026-12-27): Zotero cuts its spacer to scrollTop + clientHeight at each scroll event, and clientHeight
    // is rounded: under a stale floor a pane of 471.47 px moved up by the fraction at each event, by itself, and the anchor let
    // go. Measured at screen scales of 1.1 and 1.25 (252 and 281 px on Zotero 11, 2 to 5 px on Zotero 10), never at 1, where
    // every place is a whole pixel. No single fraction does it at every scale: all are gone through.
    describe("a screen scale that is no whole number, the pane's height with a fraction of a pixel", function () {
        const PREF = "layout.css.devPixelsPerPx";
        const heightTo = async (frac) => {
            const pp = det._paneParent, hdr = det._header;
            hdr.style.removeProperty("margin-bottom");
            await still(det);
            const h = pp.getBoundingClientRect().height;
            hdr.style.setProperty("margin-bottom", (((h - frac) % 1) + 1) % 1 + "px");
            await still(det);
        };
        const again = async () => {
            await ZP.selectItems([Q.id]);
            await wvT.waitFor(() => (det.item && det.item.id === Q.id) || null, 10000);
            await wvT.sleep(200);   // fixed-wait: its sections drawn.
            await ZP.selectItems([P.id]);
            assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === P.id && det._wvPinAnchor.pinnedId === id && !det._wvPinAnchor.busy) || null, 15000), "the long item again " + see(det));
            await wvT.sleep(400);   // fixed-wait: what is drawn late above it.
        };
        after(async function () {
            det._header.style.removeProperty("margin-bottom");
            Services.prefs.clearUserPref(PREF);
            await wvT.sleep(400);   // fixed-wait: the window laid out at its own scale again.
        });

        for (const scale of ["1.1", "1.25"]) {
            it("scale " + scale + ": nobody touches it, the pinned section stays; small steps are still the user's, and the view stays there", async function () {
                Services.prefs.setCharPref(PREF, scale);
                await wvT.waitFor(() => Math.abs(win.devicePixelRatio - Number(scale)) < 0.05 || null, 5000);
                await wvT.sleep(400);   // fixed-wait: the window laid out at that scale.
                await pinned();
                const bad = [], seen = new Set(), pp = det._paneParent;
                for (const frac of [0.2, 0.25, 0.3, 0.35, 0.4, 0.44, 0.47, 0.49]) {
                    await heightTo(frac);
                    await again();
                    const el = det.getEnabledPane(id), moves = det._wvPinAnchor.moves;
                    let events = 0;
                    const on = () => { events++; };
                    pp.addEventListener("scroll", on);
                    try { for (let i = 0; i < 40; i++) await frame(); }
                    finally { pp.removeEventListener("scroll", on); }
                    const over = R(pp.getBoundingClientRect().height - pp.clientHeight), line = "over by " + over + ", at " + R(topIn(det, el)) + ", " + events + " events " + see(det);
                    seen.add(over);
                    // Off the place Zotero's scroll left it (`target`, up to 1.5 px from the top), not off the top: the anchor
                    // brings it back there by whole pixels, on the screen's own grid. GitHub's machines, 2026-12-27: 1.5 to 1.8 px
                    // off the top, nothing moving; on Linux 1.95 at most in 720 measures, 0.98 at most off the target.
                    // The target itself first: without a number there every comparison would be false, and the case would measure nothing.
                    const target = det._wvPinAnchor.target;
                    if (!Number.isFinite(target) || Math.abs(target) > 1.5) { bad.push("no place to measure from: " + line); continue; }
                    if (!det._wvPinAnchor.armed || Math.abs(topIn(det, el) - target) > 1.5 || events > 4 || det._wvPinAnchor.moves - moves > 1) { bad.push(line); continue; }
                    const st0 = pp.scrollTop;
                    await thumb(det, 2, 10);
                    const st1 = pp.scrollTop;
                    if (det._wvPinAnchor.armed || st0 - st1 < 12) bad.push("ten steps of 2 px moved it by " + R(st0 - st1) + ", " + see(det));
                    for (let i = 0; i < 20; i++) await frame();
                    if (Math.abs(pp.scrollTop - st1) > 1) bad.push("then it went on by itself by " + R(st1 - pp.scrollTop) + ", " + see(det));
                }
                assert.isAtLeast(seen.size, 3, "fixture: the pane's height took several fractions: " + [...seen].join(", "));
                assert.strictEqual(bad.length, 0, "over " + [...seen].join(", ") + ": " + bad.join(" | "));
            });
        }

        it("a section asked for, none pinned: what grows above, and the view does not slide away after it", async function () {
            await ZP.selectItems([P.id]);
            assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === P.id) || null, 10000), "fixture: the long item shown");
            det.pinnedPane = "";
            await wvT.sleep(400);   // fixed-wait: its sections drawn.
            const pp = det._paneParent, bad = [], over = [], places = [];
            for (const frac of [0.2, 0.3, 0.4, 0.45]) {
                ungrow();
                pp.scrollTop = 0;
                await heightTo(frac);
                const el = lastPane(det);
                det.sidenav.querySelector('.btn[data-pane="' + win.CSS.escape(el.dataset.pane) + '"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, button: 0 }));
                // At the top to about half a pixel; what comes late moves it by less than a pixel more (2.2 px off in all before, 2026-12-31).
                const there = await wvT.waitFor(() => (Math.abs(topIn(det, el)) <= 1.5 && !det._wvPinAnchor.busy) || null, 5000);
                assert.isOk(there, "at the top: " + R(topIn(det, el)) + " px " + see(det));
                await still(det);
                const place = topIn(det, el);
                places.push(R(place));
                over.push(R(pp.getBoundingClientRect().height - pp.clientHeight));
                grow(det, 300);
                await still(det);
                const moves = det._wvPinAnchor.moves;
                let worst = 0;
                for (let i = 0; i < 60; i++) { await frame(); worst = Math.max(worst, Math.abs(topIn(det, el) - place)); }
                if (worst > 1.5 || !det._wvPinAnchor.armed || det._wvPinAnchor.moves - moves > 1) bad.push("over by " + over[over.length - 1] + ": " + R(worst) + " px from its place " + R(place) + ", " + (det._wvPinAnchor.moves - moves) + " moves " + see(det));
            }
            assert.isAbove(Math.max(...over), 0.1, "fixture: a height rounded down: " + over.join(", "));
            assert.strictEqual(bad.length, 0, bad.join(" | "));
            this.test.title += " [" + places.join(", ") + " px from the top]";
        });

        it("Zotero's scroll handler still keeps its spacer over that floor", function () {
            assert.match(String(det.constructor), /newMinScrollHeight < this\._pinnedPaneMinScrollHeight/);
        });
    });

    /** Sections asked for by their buttons in `d`, none pinned, then the user's hand (the maintainer's two cases, 2026-12-31). */
    const asked = async (d, where) => {
        const pp = d._paneParent;
        ungrow();
        d.pinnedPane = "";
        pp.scrollTop = 0;
        await still(d);
        const shown = d.getEnabledPanes().filter((p) => p.getBoundingClientRect().height > 0), last = shown[shown.length - 1], mid = shown[Math.floor(shown.length / 2)];
        assert.isAbove(shown.indexOf(mid), 0, "fixture: sections above the middle one");
        const ask = async (el) => {
            const btn = d.sidenav.querySelector('.btn[data-pane="' + win.CSS.escape(el.dataset.pane) + '"]');
            assert.isOk(btn, "fixture: the button of " + el.dataset.pane);
            btn.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, button: 0 }));
            assert.isOk(await wvT.waitFor(() => (Math.abs(topIn(d, el)) <= 1.5 && !d._wvPinAnchor.busy) || null, 5000), where + ": " + el.dataset.pane + " at the top " + see(d));
            await still(d);
        };
        // The last one, a middle one, then one notch of the wheel.
        await ask(last);
        await ask(mid);
        const st0 = pp.scrollTop;
        wheel(d, -60);
        await still(d);
        assert.approximately(st0 - pp.scrollTop, Math.min(60, st0), 20, where + ": the view follows the wheel " + see(d));
        const st1 = pp.scrollTop;
        grow(d, 300);
        await still(d);
        assert.approximately(pp.scrollTop, st1, 1.5, where + ": and nothing pulls it back " + see(d));
        ungrow();
        // The last one; the user scrolls up a little and folds, then unfolds, a section above it that is in sight.
        await ask(last);
        const headOf = (p) => p.querySelector("collapsible-section > .head"), view = () => pp.getBoundingClientRect();
        // Not an empty one: Zotero never unfolds it.
        const inSight = () => shown.slice(0, -1).reverse().find((p) => { const h = headOf(p), r = h && !h.parentElement.empty && h.getBoundingClientRect(), v = view(); return !!r && r.height > 0 && r.top >= v.top + 1 && r.bottom <= v.bottom - 1; });
        for (let i = 0; i < 12 && !inSight(); i++) { wheel(d, -60); await still(d); }
        const over = inSight();
        assert.isOk(over, "fixture: the head of a section above, in sight " + see(d));
        const sec = headOf(over).parentElement, was = sec.open, y0 = headOf(over).getBoundingClientRect().top;
        for (const to of [!was, was]) {
            wvT.realClick(win, headOf(over).querySelector(".twisty") || headOf(over));
            assert.isOk(await wvT.waitFor(() => (sec.open === to) || null, 3000), "fixture: " + over.dataset.pane + (to ? " unfolded" : " folded"));
            await wvT.sleep(500);   // fixed-wait: what is drawn late.
            assert.approximately(headOf(over).getBoundingClientRect().top, y0, 1.5, where + ": " + over.dataset.pane + (to ? " unfolded" : " folded") + ", its head stays under the pointer " + see(d));
        }
    };

    it("a section asked for, none pinned: the wheel moves the view at once, and a section folded above it stays under the pointer (library)", async function () {
        await ZP.selectItems([P.id]);
        assert.isOk(await wvT.waitFor(() => (det.item && det.item.id === P.id) || null, 10000), "fixture: the long item shown");
        det.pinnedPane = "";
        await wvT.sleep(400);   // fixed-wait: its sections drawn.
        await asked(det, "library");
    });

    it("a reader tab's item pane: what stands above grew after the pin, and the wheel and small steps move it", async function () {
        reader = await wvT.openReaderTab(A.id);
        if (win.ZoteroContextPane.collapsed) win.ZoteroContextPane.collapsed = false;
        const cd = await wvT.waitFor(() => { const d = doc.getElementById(reader.tabID + "-context"); return d && d._paneParent && d._paneParent.clientHeight && d.getEnabledPane("related") ? d : null; }, 20000);
        assert.isOk(cd, "the tab's item pane");
        await wvT.sleep(800);   // fixed-wait: its sections drawn.
        const el = lastPane(cd), pin = el.dataset.pane;
        const again = async () => {
            ungrow();
            cd.pinnedPane = "";
            cd._paneParent.scrollTop = 0;
            await still(cd);
            cd.pinnedPane = pin;
            floor = cd._pinnedPaneMinScrollHeight;
            await cd.scrollToPane(pin, "instant");
            await still(cd);
            grow(cd, 300);
            await still(cd);
            stale(cd, el);
        };
        await again();
        wheel(cd, -60);
        await still(cd);
        assert.isAtLeast(topIn(cd, el), 40, "one wheel step of 60 px up " + see(cd));
        await again();
        await thumb(cd, 5, 20);
        assert.isAtLeast(topIn(cd, el), 95, "twenty steps of 5 px up " + see(cd));
        // The same tab, none pinned.
        await asked(cd, "reader");
    });
});
