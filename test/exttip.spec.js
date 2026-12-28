/* global describe, it, before, after, assert, Zotero, wvT */

// External-link URL tip (2026-08-27). Upstream shows NO popup for external
// links -- it writes the URL into the whole PAGE DIV's `title`, and Gecko
// re-shows a title tooltip only after the pointer leaves the element (the
// entire page), so the "popup" appeared once per page visit and never again.
// Weavero owns the dwell timing (hide on move, show on every stop) and
// renders an IN-CONTENT div inside the reader iframe, styled live from a
// chrome <tooltip> donor. OS popup widgets are banned for this tip: a manual
// <tooltip> stops painting after native-engine interference, and even a
// panel's OS window went visible-but-blank under dwell churn (both proven
// 2026-08-27 -- EnumWindows/CopyFromScreen evidence in the tooltip register).

describe("Weavero — external-link URL tip", () => {
    let wv, win;

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvExtTipRender !== "function") wvT.absent('!wv || typeof wv._wvExtTipRender !== "function"');
        win = Zotero.getMainWindow();
    });

    after(function () {
        try {
            const donor = win && win.document.getElementById("wv-exttip-style-donor");
            if (donor) donor.remove();
        } catch (e) {}
    });

    const stubPv = () => {
        const d = win.document.implementation.createHTMLDocument("wv-exttip-test");
        return { _iframeWindow: { document: d, innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1 } };
    };
    const stubReader = (pv) => ({ _window: win, _internalReader: { _primaryView: pv } });
    const tipIn = (pv) => pv._iframeWindow.document.getElementById("wv-exttip");

    it("renders an IN-CONTENT div (no OS popup) with the URL and donor styling", () => {
        const pv = stubPv();
        wv._wvExtTipRender(stubReader(pv), pv, "https://doi.org/10.1000/a", 200, 200);
        const tip = tipIn(pv);
        assert.isOk(tip, "div rendered inside the reader document");
        assert.equal(tip.textContent, "https://doi.org/10.1000/a");
        assert.equal(tip.style.position, "fixed");
        assert.equal(tip.style.pointerEvents, "none");
        assert.notEqual(tip.style.whiteSpace, "nowrap", "wraps like the native tooltip");
        assert.isOk(tip.style.maxWidth, "native wrap width applied");
        assert.isOk(tip.style.background, "donor background applied");
        assert.isOk(win.document.getElementById("wv-exttip-style-donor"), "chrome donor exists");
        assert.isNotOk(win._wvExtTipEl, "no chrome popup element is created");
        assert.isTrue(wv._wvExtTipDivVisible(pv));
    });

    it("positions below the cursor by the native 21px gap", () => {
        const pv = stubPv();
        wv._wvExtTipRender(stubReader(pv), pv, "https://doi.org/10.1000/b", 100, 100);
        assert.equal(tipIn(pv).style.top, "121px");
        assert.equal(tipIn(pv).style.left, "100px");
    });

    it("a move hides the div and re-arms the dwell timer", () => {
        const pv = stubPv();
        const timers = [];
        // NOT Object.create(win): Window accessors (document,
        // getComputedStyle) throw when invoked through a derived object --
        // both dwell cases failed that way on the v0.19.3 gate run.
        const reader = {
            _internalReader: { _primaryView: pv },
            _window: {
                document: win.document,
                getComputedStyle: win.getComputedStyle.bind(win),
                setTimeout: (_fn, ms) => { timers.push(ms); return timers.length; },
                clearTimeout: () => {},
            },
        };
        wv._wvExtTipRender(reader, pv, "https://doi.org/10.1000/c", 100, 100);
        assert.isTrue(wv._wvExtTipDivVisible(pv));
        wv._wvExtTipOnMove(reader, { clientX: 500, clientY: 500 });
        assert.isFalse(wv._wvExtTipDivVisible(pv), "hidden on move");
        assert.equal(timers.length, 1, "dwell timer armed");
        assert.isAtLeast(timers[0], 200, "a real dwell, not instant");
    });

    it("reader-doc link eligibility: text!=url only, no titled links", () => {
        const d = win.document.implementation.createHTMLDocument("wv-doceligible");
        const mk = (href, text, title) => {
            const a = d.createElement("a");
            a.setAttribute("href", href); a.textContent = text;
            if (title) a.setAttribute("title", title);
            d.body.appendChild(a); return a;
        };
        assert.isOk(wv._wvExtTipDocEligible(mk("https://doi.org/10.1/x", "Phys. Fluids 29")),
            "journal-name link discloses its URL");
        assert.isOk(wv._wvExtTipDocEligible(mk("https://doi.org/10.1/x", "https://doi.org/10.1/x")),
            "text == url ALSO discloses (suppression reverted 2026-08-28: read as broken)");
        assert.isNull(wv._wvExtTipDocEligible(mk("https://doi.org/10.1/x", "CrossRef", "tip")),
            "native title wins");
        assert.isNull(wv._wvExtTipDocEligible(mk("#", "empty")), "hash href skipped");
    });

    it("jitter within the native 7px tolerance keeps a visible tip", () => {
        const pv = stubPv();
        const timers = [];
        const reader = {
            _internalReader: { _primaryView: pv },
            _window: {
                document: win.document,
                getComputedStyle: win.getComputedStyle.bind(win),
                setTimeout: (_fn, ms) => { timers.push(ms); return timers.length; },
                clearTimeout: () => {},
            },
        };
        wv._wvExtTipRender(reader, pv, "https://doi.org/10.1000/j", 300, 300);
        pv._wvExtTipShownAt = { x: 300, y: 300 };
        wv._wvExtTipOnMove(reader, { clientX: 305, clientY: 296 });   // within 7px
        assert.isTrue(wv._wvExtTipDivVisible(pv), "tip survives jitter");
        assert.equal(timers.length, 0, "no countdown restarted for jitter");
        wv._wvExtTipOnMove(reader, { clientX: 330, clientY: 300 });   // beyond 7px
        assert.isFalse(wv._wvExtTipDivVisible(pv), "real movement hides");
        assert.equal(timers.length, 1, "movement re-arms the dwell");
    });

    // Gecko's own pointer (a scripted event never leaves a page): over the PDF page or the reader's own page, then off it.
    describe("the pointer leaves the page (review of dev.349, G56)", function () {
        this.timeout(120000);
        const URL_ = "https://doi.org/10.1000/left";
        /** @type {any} */
        let pdf = null;
        /** @type {any} */
        let reader = null;
        /** @type {any} */
        let pv = null;

        before(async () => {
            for (const m of ["_wvWireExternalLinkTip", "_wvWireReaderDocLinkTip", "_wvExtTipRenderIn", "_wvExtTipShow", "_wvExtTipDocShow"]) wvT.method(m);
            pdf = await wvT.createTestPDFItem("wv-exttip-leave");
            reader = await wvT.openReaderTab(pdf.id);
            pv = await wvT.waitFor(() => { const v = reader._internalReader._primaryView; return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication && v._iframe ? v : null; }, 20000);
            assert.isOk(pv, "the PDF view");
            wv._wvWireExternalLinkTip(reader);
            wv._wvWireReaderDocLinkTip(reader);
        });
        after(async () => {
            wvT.pointerAway(win);
            if (reader) await wvT.closeReaderTab(reader);
            await wvT.erase(pdf);
        });

        const move = (x, y) => {
            const u = win.windowUtils;
            if (typeof u.sendMouseEvent === "function") u.sendMouseEvent("mousemove", x, y, 0, 0, 0);
            else win.synthesizeMouseEvent("mousemove", x, y, { button: 0, clickCount: 0 });
        };
        /** Points of the main window over the PDF page, and over the reader's own page (its toolbar). */
        const places = () => {
            const o = reader._iframe.getBoundingClientRect(), f = pv._iframe.getBoundingClientRect();
            return { pdf: [o.left + f.left + f.width / 2, o.top + f.top + f.height / 2], doc: [o.left + o.width / 2, o.top + 8] };
        };
        const cases = /** @type {Array<[string, "pdf" | "doc", () => any, string, () => any]>} */ ([
            ["the PDF page", "pdf", () => pv._iframeWindow, "_wvExtTipShow", () => pv._wvExtTipEvt],
            ["the reader's own page", "doc", () => reader._iframeWindow, "_wvExtTipDocShow", () => reader._wvExtTipDocEvt],
        ]);
        for (const [what, where, frame, show, heard] of cases) {
            it(what + ": the address shown goes, and none opens afterwards", async () => {
                const tip = () => frame().document.getElementById("wv-exttip");
                const own = Object.getOwnPropertyDescriptor(wv, show);
                const real = wv[show];
                /** Dwells that ran out with a point still under the pointer. */
                let opened = 0;
                wv[show] = (...a) => { if (heard()) opened++; return real.apply(wv, a); };
                try {
                    const [x, y] = places()[where];
                    wvT.pointerAway(win);
                    move(x, y);
                    move(x + 12, y);
                    assert.isOk(await wvT.waitFor(() => opened === 1, 5000), "fixture: the pointer rests on the page");
                    wv._wvExtTipRenderIn(reader, frame(), URL_, 60, 60);
                    assert.isOk(tip(), "fixture: shown");
                    wvT.pointerAway(win);
                    const gone = !!(await wvT.waitFor(() => !tip(), 2000));
                    // Across the page and off it at once: the dwell must not run out behind the pointer.
                    move(x, y);
                    move(x + 12, y);
                    const n = opened;
                    wvT.pointerAway(win);
                    await wvT.sleep(900);   // fixed-wait: longer than the 500 ms dwell
                    assert.deepEqual([gone, opened - n], [true, 0], "[the shown one gone, dwells that ran out after the pointer left]");
                }
                finally {
                    if (own) Object.defineProperty(wv, show, own); else delete wv[show];
                    try { const t = tip(); if (t) t.remove(); } catch (e) {}
                }
            });
        }
    });
});
