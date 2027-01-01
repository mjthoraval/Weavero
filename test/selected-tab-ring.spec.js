/* global describe, it, before, after, assert, Zotero, Services */

// Firefox 157 "nova" selected-tab outline (MJT 2026-09-25). Pref
// weavero.selectedTabRing, default ON since 2026-09-28 (off = Zotero's look): a 1px violet->orange gradient ring on the selected
// tab (masked ::before) instead of Zotero's raised shadow; multi-selected tabs
// keep Weavero's accent outlines. Tab-group lines sit BELOW the tab, in the
// gap, as Firefox's .tab-group-line (they covered the ring's bottom edge when
// drawn inside the tab). FAILS on the pre-feature code (no such pref/sheet;
// group line at bottom: 0).

describe("Weavero — selected-tab outline (Firefox nova)", () => {
    let wv, win, doc, prev;
    const PREF = "weavero.selectedTabRing";

    before(function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv || typeof wv._wvEnsureSelectedTabRing !== "function") wvT.absent('!wv || typeof wv._wvEnsureSelectedTabRing !== "function"');
        win = Zotero.getMainWindow(); doc = win.document;
        prev = Zotero.Prefs.get(PREF);
    });
    after(() => {
        try { Zotero.Prefs.set(PREF, !!prev); } catch (_) {}
        try { wv._wvEnsureSelectedTabRing(doc); } catch (_) {}
    });

    const selectedTab = () => doc.querySelector("#tab-bar-container .tab.selected");

    it("is ON by default (MJT 2026-09-28); off leaves Zotero's raised tab alone", () => {
        const def = Services.prefs.getDefaultBranch("").getBoolPref("extensions.zotero." + PREF, false);
        assert.isTrue(def, "default on");
        Zotero.Prefs.set(PREF, false);
        wv._wvEnsureSelectedTabRing(doc);
        assert.isNull(doc.getElementById("wv-selected-tab-ring"));
        const t = selectedTab();
        if (!t) return;
        assert.notEqual(win.getComputedStyle(t).boxShadow, "none", "Zotero's shadow");
    });

    it("on: the selected tab gets the gradient ring and loses the shadow; off again: back", () => {
        Zotero.Prefs.set(PREF, true);
        wv._wvEnsureSelectedTabRing(doc);
        assert.isNotNull(doc.getElementById("wv-selected-tab-ring"));
        const t = selectedTab();
        assert.isOk(t, "a selected tab in the test window");
        assert.equal(win.getComputedStyle(t).boxShadow, "none");
        const before = win.getComputedStyle(t, "::before");
        assert.include(before.backgroundImage, "linear-gradient");
        assert.equal(before.position, "absolute");
        // nova's pill shape (24px, Firefox 157), and the ring follows it
        assert.equal(win.getComputedStyle(t).borderTopLeftRadius, "24px");
        assert.equal(before.borderTopLeftRadius, "24px");
        // The ring's colours and radius are published for the other surfaces that wear it (the Tabs layout's
        // view switch, left-tabs.spec.js), from constants.ts WV_NOVA_* (MJT 2026-12-06).
        const rootVar = (name) => win.getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
        assert.include(rootVar("--wv-ff-ring"), "linear-gradient", "--wv-ff-ring published");
        assert.include(rootVar("--wv-ff-ring").toLowerCase(), "#b89cff", "violet -> orange");
        assert.equal(rootVar("--wv-ff-pill-radius"), "24px", "--wv-ff-pill-radius published");
        assert.include(before.backgroundImage, "rgb(184, 156, 255)", "the ring painted from the variable");
        Zotero.Prefs.set(PREF, false);
        wv._wvEnsureSelectedTabRing(doc);
        assert.isNull(doc.getElementById("wv-selected-tab-ring"));
        assert.notEqual(win.getComputedStyle(t).boxShadow, "none");
        assert.equal(win.getComputedStyle(t).borderTopLeftRadius, "5px", "Zotero's corners back");
    });

    it("pinned tabs (Weavero's mirrors) get the pill and, selected, the ring", () => {
        // MJT 2026-09-28: the pinned tab kept Zotero's raised square look --
        // pinned tabs are drawn by .wv-pinned-mirror, not by .tab.
        Zotero.Prefs.set(PREF, true);
        wv._wvEnsureSelectedTabRing(doc);
        const bar = doc.getElementById("tab-bar-container");
        let cont = doc.getElementById("wv-pinned-mirrors"), own = false;
        if (!cont) { cont = doc.createElementNS("http://www.w3.org/1999/xhtml", "div"); cont.id = "wv-pinned-mirrors"; bar.appendChild(cont); own = true; }
        const m = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
        m.className = "wv-pinned-mirror selected";
        cont.appendChild(m);
        try {
            const cs = win.getComputedStyle(m);
            assert.equal(cs.borderTopLeftRadius, "24px");
            assert.equal(cs.boxShadow, "none");
            // nova: pinned tabs are circles -- as wide as the 28px tab is tall
            assert.equal(cs.width, "28px", "square, so the 24px radius makes a circle");
            assert.include(win.getComputedStyle(m, "::before").backgroundImage, "linear-gradient");
            m.classList.remove("selected");
            assert.equal(win.getComputedStyle(m, "::before").backgroundImage, "none", "no ring when not selected");
        } finally {
            m.remove();
            if (own) cont.remove();
        }
    });

    it("the pinned-tab rules shrink pins to 28px but never the UNPIN drag preview", () => {
        Zotero.Prefs.set(PREF, true);
        wv._wvEnsureSelectedTabRing(doc);
        const css = doc.getElementById("wv-selected-tab-ring").textContent;
        assert.include(css, ".tab.wv-pinned-tab:not([data-wv-pin-preview='unpin'])");
        assert.include(css, "width: 28px !important");
        Zotero.Prefs.set(PREF, false);
        wv._wvEnsureSelectedTabRing(doc);
        assert.isNull(doc.getElementById("wv-selected-tab-ring"), "off: Weavero's 36px pins untouched");
        Zotero.Prefs.set(PREF, true);
    });

    it("multi-selected tabs keep Weavero's accent outline (Firefox's model)", () => {
        Zotero.Prefs.set(PREF, true);
        wv._wvEnsureSelectedTabRing(doc);
        const css = doc.getElementById("wv-selected-tab-ring").textContent;
        assert.include(css, ".tab.selected:not(.wv-multisel)");
        assert.include(css, ".wv-window-tab.wv-active:not(.wv-multisel)");
        assert.include(css, "prefers-contrast");
    });

    it("tab-group lines sit 4px under the tab (Firefox compact: 0px inside the stack, 4px margin)", () => {
        wv._ensureTabGroupStyles(doc);
        const css = doc.getElementById("wv-tab-group-styles").textContent;
        assert.notInclude(css, "position: absolute; bottom: 0; height: 2px;");
        assert.include(css, "#tab-bar-container .tab.wv-grouped-tab::after {\n  content: \"\"; position: absolute; bottom: -4px; height: 2px;");
    });

    it("inside the tab, Firefox compact nova: 5.5px icon gap, 20px round close 3px in, 1em title fade", () => {
        Zotero.Prefs.set(PREF, true);
        wv._ensureTabGroupStyles(doc);   // re-applies the ring sheet too
        const t = [...doc.querySelectorAll("#tab-bar-container .tabs > .tab")]
            .find(x => x.getBoundingClientRect().width > 0 && x.querySelector(".tab-close") && x.dataset.id !== "zotero-pane");
        if (!t) return;   // the runner shows only the library tab
        const name = t.querySelector(".tab-name"), close = t.querySelector(".tab-close");
        assert.equal(win.getComputedStyle(name).marginInlineStart, "5.5px");
        const c = win.getComputedStyle(close);
        assert.equal(c.width, "20px");
        assert.equal(c.insetInlineEnd, "3px");
        assert.equal(win.getComputedStyle(t).paddingInlineEnd, "23px");
        const css = doc.getElementById("wv-selected-tab-ring").textContent;
        assert.include(css, "black 1em");
        assert.include(css, "black 2em");
    });

    it("#6/#7/#9: filled unselected tabs, multi-selection without tint, nova group chip", () => {
        Zotero.Prefs.set(PREF, true);
        wv._ensureTabGroupStyles(doc);
        const bar = doc.getElementById("tab-bar-container");
        const H = "http://www.w3.org/1999/xhtml";
        const box = doc.createElementNS(H, "div"); box.className = "tabs"; box.style.cssText = "position:absolute;visibility:hidden";
        const plain = doc.createElementNS(H, "div"); plain.className = "tab";
        const multi = doc.createElementNS(H, "div"); multi.className = "tab wv-multisel selected";
        const sel = doc.createElementNS(H, "div"); sel.className = "tab selected";
        const chip = doc.createElementNS(H, "div"); chip.className = "wv-tab-group-chip";
        box.append(plain, multi, sel, chip); bar.appendChild(box);
        try {
            const dark = win.matchMedia("(prefers-color-scheme: dark)").matches;
            // Light: filled pills. Dark: no fill, the strip shows through, as
            // measured in Firefox 157 (MJT 2026-09-29).
            if (dark) assert.equal(win.getComputedStyle(plain).backgroundColor, "rgba(0, 0, 0, 0)", "dark: unselected tab unfilled");
            else assert.notEqual(win.getComputedStyle(plain).backgroundColor, "rgba(0, 0, 0, 0)", "light: unselected tab filled");
            const m = win.getComputedStyle(multi);
            assert.equal(m.backgroundColor, win.getComputedStyle(sel).backgroundColor, "no accent tint: the selected background");
            // #8: Firefox nova's --background-color-box (white / #171519, gray-80)
            assert.equal(win.getComputedStyle(sel).backgroundColor, dark ? "rgb(23, 21, 25)" : "rgb(255, 255, 255)");
            assert.include(m.boxShadow, "inset", "accent outline kept");
            // Firefox nova's focus colour (violet-50 / violet-30), 2px on the selected one
            const dk = win.matchMedia("(prefers-color-scheme: dark)").matches;
            assert.include(m.boxShadow, dk ? "rgb(184, 156, 255)" : "rgb(118, 78, 221)");
            assert.include(m.boxShadow, "2px");
            const c = win.getComputedStyle(chip);
            assert.equal(c.height, "28px");
            assert.equal(c.borderEndStartRadius, "3.5px");
            assert.equal(c.fontWeight, "600");
        } finally { box.remove(); }
    });

    it("C: group colours follow Firefox nova with the design on, Weavero's own when off", () => {
        const dark = win.matchMedia("(prefers-color-scheme: dark)").matches;
        Zotero.Prefs.set(PREF, true);
        assert.equal(wv._tabGroupColorHex("blue"), dark ? "#7bb2ff" : "#455fe7");
        assert.equal(wv._tabGroupTextHex("blue"), dark ? "#111524" : "#ffffff");
        assert.equal(wv._tabGroupColorHex("gray"), dark ? "#949297" : "#515054");
        Zotero.Prefs.set(PREF, false);
        // The Zotero-style look takes Firefox's CLASSIC (non-nova) palette
        // since 2026-10-07 (MJT: "same colours as Firefox", all three
        // differences) -- blue-70/blue-20, text blue-0/blue-70.
        assert.equal(wv._tabGroupColorHex("blue"), dark ? "#84c6ff" : "#0053cb");
        assert.equal(wv._tabGroupTextHex("blue"), dark ? "#0053cb" : "#e2f7ff");
        Zotero.Prefs.set(PREF, true);
    });

    it("orange is a 9th group colour (Firefox's): nova orange with the design, classic orange without", () => {
        const dark = win.matchMedia("(prefers-color-scheme: dark)").matches;
        Zotero.Prefs.set(PREF, true);
        assert.equal(wv._tabGroupColorHex("orange"), dark ? "#ff9565" : "#cd4208");
        Zotero.Prefs.set(PREF, false);
        assert.equal(wv._tabGroupColorHex("orange"), dark ? "#ffb57a" : "#ae2000", "not the blue fallback");
        const g = wv._tabGroupCreate("wv-orange-probe", "orange");
        try { assert.equal(g.color, "orange", "accepted, not normalised to blue"); }
        finally { try { wv._tabGroupDelete(g.id); } catch (e) {} }
        Zotero.Prefs.set(PREF, true);
    });

    it("D: group lines overhang each member by 2px on both sides; A/B: close hover tint and cross colour", () => {
        Zotero.Prefs.set(PREF, true);
        wv._ensureTabGroupStyles(doc);
        const bar = doc.getElementById("tab-bar-container");
        const H = "http://www.w3.org/1999/xhtml";
        const box = doc.createElementNS(H, "div"); box.className = "tabs"; box.style.cssText = "position:absolute;visibility:hidden";
        const first = doc.createElementNS(H, "div"); first.className = "tab wv-grouped-tab wv-group-first";
        const mid = doc.createElementNS(H, "div"); mid.className = "tab wv-grouped-tab";
        box.append(first, mid); bar.appendChild(box);
        try {
            for (const el of [first, mid]) {
                const a = win.getComputedStyle(el, "::after");
                assert.equal(a.left, "-2px"); assert.equal(a.right, "-2px"); assert.equal(a.bottom, "-4px");
            }
        } finally { box.remove(); }
        const css = doc.getElementById("wv-selected-tab-ring").textContent;
        assert.include(css, ".tab-close:hover");
        assert.include(css, ".tab-close .icon,");
    });

    it("narrow tabs (<= 140px, Firefox's tabClipWidth): close buttons only on the selected tab", async function () {
        this.timeout(10000);
        Zotero.Prefs.set(PREF, true);
        wv._ensureTabGroupStyles(doc);
        const bar = doc.getElementById("tab-bar-container");
        const H = "http://www.w3.org/1999/xhtml";
        const box = doc.createElementNS(H, "div"); box.className = "tabs"; box.style.cssText = "position:absolute;left:0;top:0;display:flex";
        const mk = (sel) => { const t = doc.createElementNS(H, "div"); t.className = "tab" + (sel ? " selected" : ""); t.dataset.id = "wv-probe-" + (sel ? "s" : "b"); t.style.cssText = "width:120px;min-width:120px;max-width:120px;flex:none"; const c = doc.createElementNS(H, "div"); c.className = "tab-close"; t.appendChild(c); return t; };
        const bg = mk(false), sel = mk(true);
        box.append(bg, sel); bar.appendChild(box);
        const frames = async () => { for (let i = 0; i < 4; i++) await new Promise(r => { let done = false; win.requestAnimationFrame(() => { done = true; r(undefined); }); win.setTimeout(() => { if (!done) r(undefined); }, 60); }); };
        try {
            win._wvCloseBtnPending = false;
            wv._wvScheduleCloseButtons(win); await frames();
            if (bar.getAttribute("wv-closebuttons") !== "activetab") {
                // hidden runner window: rAF may not tick -- the CSS half still runs
                bar.setAttribute("wv-closebuttons", "activetab");
            }
            assert.equal(win.getComputedStyle(bg.querySelector(".tab-close")).display, "none", "background tab: no close");
            assert.notEqual(win.getComputedStyle(sel.querySelector(".tab-close")).display, "none", "selected tab keeps it");
            // wide again -> mark cleared
            for (const t of [bg, sel]) t.style.cssText = "width:190px;min-width:190px;max-width:190px;flex:none";
            win._wvCloseBtnPending = false;
            wv._wvScheduleCloseButtons(win); await frames();
            if (!win.document.hidden) assert.isFalse(bar.hasAttribute("wv-closebuttons"), "cleared above 140px");
        } finally {
            box.remove(); bar.removeAttribute("wv-closebuttons"); win._wvCloseBtnPending = false;
        }
    });

    // GitHub, 2027-01-01: after a reload, a reader window whose strip came while a measure waited for its frames had no observer.
    it("a strip that comes while a measure waits is watched at once, and once only", () => {
        const watched = [];
        let strip = null;
        const w = /** @type {any} */ ({
            document: { querySelector: (s) => (s === ".wv-window-tabs" ? strip : null), getElementById: () => null },
            ResizeObserver: class { observe(el) { watched.push(el); } disconnect() {} },
            requestAnimationFrame() {},   // the frames do not come
        });
        wv._wvScheduleCloseButtons(w);
        assert.deepEqual([w._wvCloseBtnPending, !!w._wvCloseBtnRO, watched.length], [true, false, 0], "fixture: a measure waits, no strip");
        strip = {};
        for (let i = 0; i < 2; i++) wv._wvScheduleCloseButtons(w);
        assert.deepEqual([!!w._wvCloseBtnRO, watched.length], [true, 1]);
    });

    it("narrow mode never changes tab widths: the selected tab is as wide as the others", () => {
        // dev.13: background tabs got 6px end padding, the selected one 23px;
        // with Zotero's `flex: 1 1 200px; box-sizing: border-box` the selected
        // tab came out ~6px wider and every switch moved the tabs sideways.
        Zotero.Prefs.set(PREF, true);
        wv._ensureTabGroupStyles(doc);
        const bar = doc.getElementById("tab-bar-container");
        const H = "http://www.w3.org/1999/xhtml";
        const box = doc.createElementNS(H, "div"); box.className = "tabs";
        box.style.cssText = "position:absolute;left:0;top:0;display:flex;width:390px;padding:0;column-gap:0";
        const mk = (sel) => { const t = doc.createElementNS(H, "div"); t.className = "tab" + (sel ? " selected" : "");
            const n = doc.createElementNS(H, "div"); n.className = "tab-name"; n.textContent = "A fairly long tab title that overflows";
            const c = doc.createElementNS(H, "div"); c.className = "tab-close"; t.append(n, c); return t; };
        const lead = mk(false), a = mk(false), b = mk(true);   // lead: so a/b are not :first-child
        box.append(lead, a, b); bar.appendChild(box);
        bar.setAttribute("wv-closebuttons", "activetab");
        try {
            const wa = a.getBoundingClientRect().width, wb = b.getBoundingClientRect().width;
            assert.isBelow(wa, 141, "the row is narrow (tabs shrank)");
            assert.approximately(wa, wb, 0.5, "background and selected tab equally wide");
            assert.equal(win.getComputedStyle(a).paddingInlineEnd, win.getComputedStyle(b).paddingInlineEnd, "same padding");
            assert.equal(win.getComputedStyle(a.querySelector(".tab-name")).marginInlineEnd, "-17px", "the title takes the close button's room");
        } finally { box.remove(); bar.removeAttribute("wv-closebuttons"); }
    });

    it("drag previews carry no accent blue with the design on (ghost: pill, selected fill, focus-colour outline; pin/unpin: no outline; group target: the new group's colour); Weavero's blue look off (gated)", () => {
        // MJT 2026-10-15: dragging a tab out of a reader window showed a "blue
        // square" -- the ghost forced its own pre-nova 4px corners and a 36px
        // pin variant after the tabs became 24px pills with 28px pins. A
        // lifted-tab look (the selected fill, no accent; dev.17) made the
        // dropped tab invisible against a dark strip: "go back to the blue
        // rounded focus". MJT 2026-10-16: "drop the blue in all drag cases
        // when in the new Firefox design" -- Firefox marks nothing on a tab
        // dragged into or out of the pins, outlines drag targets in its focus
        // colour (tabs.css --tab-dragover-outline-color) and paints the
        // group-create target with the colour the new group would get.
        const bar = doc.getElementById("tab-bar-container");
        const H = "http://www.w3.org/1999/xhtml";
        const hexRgb = (h) => { const n = parseInt(String(h).replace("#", ""), 16); return "rgb(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ")"; };
        const rootVar = (name) => win.getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
        const box = doc.createElementNS(H, "div"); box.className = "tabs"; box.style.cssText = "position:absolute;visibility:hidden;display:flex";
        const ghost = doc.createElementNS(H, "div"); ghost.className = "tab wv-merge-ghost wv-merge-ghost-regular";
        const pin = doc.createElementNS(H, "div"); pin.className = "tab wv-merge-ghost wv-merge-ghost-pin";
        const sel = doc.createElementNS(H, "div"); sel.className = "tab selected";
        const unpin = doc.createElementNS(H, "div"); unpin.className = "tab wv-pinned-tab selected"; unpin.setAttribute("data-wv-pin-preview", "unpin");
        const toPin = doc.createElementNS(H, "div"); toPin.className = "tab selected"; toPin.setAttribute("data-wv-pin-preview", "pin");
        const target = doc.createElementNS(H, "div"); target.className = "tab wv-group-create-target";
        // Zotero transitions a tab's background-color: without this, a read
        // right after a sheet change still returns the previous colour.
        for (const el of [ghost, pin, sel, unpin, toPin, target]) el.style.transition = "none";
        box.append(ghost, pin, sel, unpin, toPin, target); bar.appendChild(box);
        bar.style.setProperty("--wv-gc-color", "#ff0000");   // what _wvTabGroupDwellTrack sets when a target arms
        try {
            Zotero.Prefs.set(PREF, true);
            wv._ensureTabGroupStyles(doc);
            const cg = win.getComputedStyle(ghost);
            const fill = hexRgb(rootVar("--wv-ff-tab-selected")), focus = hexRgb(rootVar("--wv-ff-focus"));
            assert.equal(cg.borderTopLeftRadius, "24px", "nova pill");
            // The held tab's own ring (the stack's 1px inset in the focus
            // colour), no outline: a 2px outline read as "a blue outline" beside
            // the same-window look (MJT 2026-10-16).
            assert.equal(cg.outlineStyle, "none", "no outline on the ghost");
            assert.include(cg.boxShadow, focus, "the 1px inset ring in Firefox's drag outline colour: " + cg.boxShadow);
            assert.include(cg.boxShadow, "inset", "...inset");
            assert.equal(cg.backgroundColor, fill, "the selected fill");
            // Not faded beyond a tab's own opacity (Zotero's 0.6 in an
            // inactive window on macOS and Linux; see the design-off case).
            assert.equal(cg.opacity, win.getComputedStyle(sel).opacity, "a tab's own opacity");
            assert.equal(win.getComputedStyle(pin).width, "28px", "a pin-to-be is a 28px circle");
            // A multi-tab drag from another window: the ghost carries the
            // same card stack as a same-window multi-drag's held tab.
            ghost.setAttribute("data-wv-stack", "small");
            const shadowStack = win.getComputedStyle(ghost).boxShadow;
            assert.isAtLeast(shadowStack.split(/,\s*(?=rgb)/).length, 3, "small stack: the ring plus a card and its edge: " + shadowStack);
            ghost.removeAttribute("data-wv-stack");
            for (const [el, what] of [[unpin, "unpin preview"], [toPin, "pin preview"]]) {
                const c = win.getComputedStyle(el);
                assert.equal(c.outlineStyle, "none", what + ": no accent outline");
                assert.equal(c.backgroundColor, fill, what + ": the selected fill, not the blue tint");
            }
            const ct = win.getComputedStyle(target);
            assert.include(ct.boxShadow, "rgb(255, 0, 0)", "the group-create target rings in the colour the new group would get");
            assert.notInclude(ct.boxShadow, "rgb(64, 114, 229)", "...not the accent blue");
            // Gated: off, everything is exactly Weavero's pre-design look.
            Zotero.Prefs.set(PREF, false);
            wv._wvEnsureSelectedTabRing(doc);
            const co = win.getComputedStyle(ghost);
            assert.equal(co.borderTopLeftRadius, "4px", "design off: Weavero's own 4px corners, untouched");
            assert.equal(co.outlineStyle, "solid", "design off: the accent outline");
            assert.equal(co.backgroundColor, "rgba(64, 114, 229, 0.12)", "design off: the blue fill");
            // Zotero's own tab opacity: 0.6 in an inactive window on macOS
            // and Linux (scss _tabBar.scss, inactive-opacity) -- the macOS
            // runner's window is one (macOS CI, 2026-11-09).
            assert.equal(co.opacity, win.getComputedStyle(sel).opacity, "design off: a tab's own opacity");
            assert.equal(win.getComputedStyle(pin).width, "36px", "design off: Weavero's 36px pins");
            for (const [el, what] of [[unpin, "unpin preview"], [toPin, "pin preview"]]) {
                const c = win.getComputedStyle(el);
                assert.equal(c.outlineStyle, "solid", "design off: " + what + " keeps the accent outline");
                assert.equal(c.backgroundColor, "rgba(64, 114, 229, 0.12)", "design off: " + what + " keeps the blue tint");
            }
            assert.notInclude(win.getComputedStyle(target).boxShadow, "rgb(255, 0, 0)", "design off: the group-create target ignores the group colour (accent ring)");
        } finally {
            box.remove();
            bar.style.removeProperty("--wv-gc-color");
            Zotero.Prefs.set(PREF, true);
            try { wv._ensureTabGroupStyles(doc); } catch (_) {}
        }
    });

    // Zotero 11: any tab can be the first of the strip. Its close button went from 20 to 16 px there (small140,
    // 2026-12-22). Zotero 11 marks a tab that can be closed `.closable`; Zotero 10 does not, and its first tab is the library.
    it("a closable tab keeps its 20-px close button and its title's room when it becomes the first tab", () => {
        Zotero.Prefs.set(PREF, true);
        wv._ensureTabGroupStyles(doc);
        const bar = doc.getElementById("tab-bar-container");
        const had = bar.getAttribute("wv-closebuttons");
        const strip = doc.createElement("div");
        strip.className = "tabs";
        for (const _ of [0, 1]) {
            const t = doc.createElement("div");
            t.className = "tab closable";
            for (const c of ["tab-name", "tab-close"]) { const e = doc.createElement("div"); e.className = c; t.appendChild(e); }
            strip.appendChild(t);
        }
        bar.appendChild(strip);
        try {
            bar.removeAttribute("wv-closebuttons");
            const look = (t) => {
                const c = win.getComputedStyle(t.querySelector(".tab-close"));
                return { w: c.width, h: c.height, end: c.insetInlineEnd, display: c.display, room: win.getComputedStyle(t).paddingInlineEnd };
            };
            const [first, second] = Array.from(strip.children).map(look);
            assert.deepEqual(second, { w: "20px", h: "20px", end: "3px", display: "flex", room: "23px" }, "fixture: a tab further on");
            assert.deepEqual(first, second, "the first tab the same");
            bar.setAttribute("wv-closebuttons", "activetab");
            const name = (t) => win.getComputedStyle(t.querySelector(".tab-name")).marginInlineEnd;
            assert.equal(name(strip.children[1]), "-17px", "fixture: a narrow strip gives the close button's room to the title");
            assert.equal(name(strip.children[0]), "-17px", "the first tab's too");
        }
        finally {
            strip.remove();
            if (had === null) bar.removeAttribute("wv-closebuttons");
            else bar.setAttribute("wv-closebuttons", had);
        }
    });

    it("the library tab never gets a close button", () => {
        // dev.6: the 20px close rule's display:flex out-ranked Zotero's
        // `.tab:first-child .tab-close { display: none }`.
        Zotero.Prefs.set(PREF, true);
        wv._ensureTabGroupStyles(doc);
        for (const lib of doc.querySelectorAll("#tab-bar-container .tabs > .tab:first-child")) {
            const c = lib.querySelector(".tab-close");
            // A library tab Zotero itself makes closable keeps Zotero's own
            // button: on a Zotero with its own windows every closable tab is
            // closable on macOS (tabs.js _isClosable: there closing the last
            // tab closes the window), and on any system once the window has a
            // second tab -- Zotero's call, not ours (macOS CI on 11.0-beta.4,
            // 2026-11-10).
            if (c && !lib.classList.contains("closable")) assert.equal(win.getComputedStyle(c).display, "none");
        }
    });
});
