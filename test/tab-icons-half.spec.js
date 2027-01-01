/* global describe, it, before, after, assert, Zotero, Services, InspectorUtils, wvT */

// The icons of the tabs that hold a page of Weavero's (Researchers, Suggested, Library Overview): the upper half in the tab's ink, the
// lower half in the theme's amber (src/lib/tab-icon.ts; MJT 2026-12-30 23:30, "Yes" to "may I make the Researchers button and the
// three tabs half orange?"). Read from the picture the window draws, not from the rule alone: selected and not, light and dark,
// and in a system's forced colors; the list of the tabs, a pinned tab, a split's head and another window's rows follow.
// The mark before an author stays blue: people-cmark.spec.js. The toolbar's button: people-toolbar-button.spec.js.
describe("Weavero — the icons of its page tabs, their lower half amber", function () {
    this.timeout(90000);
    const DARK = "ui.systemUsesDarkTheme", AMBER = ["rgb(176, 116, 0)", "rgb(251, 191, 36)"];
    let wv, win, doc, ZT, get;
    const user = () => Zotero.Libraries.userLibraryID;
    const PAGES = [
        ["wvpeople", () => wv._wvPeopleTabOpen(win, {}), () => wv._wvPeopleTabClose(win)],
        ["wvsuggested", () => wv._wvSgOpen(win, { base: { kind: "library", lib: user() } }), () => wv._wvSgClose(win)],
        ["wvlibover", () => wv._wvLoOpen(win, { scope: { lib: user() } }), () => wv._wvLoClose(win)],
    ];
    const tabOf = (type) => ZT._tabs.find((t) => String(t.type).startsWith(type));
    const lib = () => ZT._tabs.find((t) => String(t.type).startsWith("library"));
    const iconOf = (type) => doc.querySelector('#tab-bar-container .tab[data-id="' + tabOf(type).id + '"] .tab-icon');
    /** Pixels of `el` as drawn, by what they are: amber or blue, in its upper and its lower half. */
    async function painted(el) {
        const r = el.getBoundingClientRect(), S = 4, bmp = await wvT.picture(win, new win.DOMRect(r.left, r.top, 16, 16), S);
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas"), n = 16 * S;
        c.width = c.height = n;
        const g = c.getContext("2d");
        g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, n, n).data, out = { amberTop: 0, amberBottom: 0, blue: 0 };
        for (let i = 0; i < d.length; i += 4) {
            const [R, G, B] = [d[i], d[i + 1], d[i + 2]], hi = Math.max(R, G, B), lo = Math.min(R, G, B);
            if (hi - lo < 60) continue;   // the ink, the tab
            const h = hi === R ? 60 * ((G - B) / (hi - lo)) : hi === G ? 120 + 60 * ((B - R) / (hi - lo)) : 240 + 60 * ((R - G) / (hi - lo));
            if (h > 25 && h < 55) out[Math.floor(i / 4 / n) < n / 2 ? "amberTop" : "amberBottom"]++;
            else if (h > 190 && h < 250) out.blue++;
        }
        return out;
    }
    /** What is wrong with the icon `el` in the theme `dark`; "" when nothing is. */
    function rule(el, dark) {
        const cs = win.getComputedStyle(el), svg = decodeURIComponent(cs.backgroundImage), wrong = [];
        if (!/<rect x="0" y="8" width="16" height="8"\/>/.test(svg) || !svg.includes("context-fill") || !svg.includes("context-stroke")) wrong.push("not in two halves: " + svg.slice(0, 160));
        if (!/fill/.test(cs.getPropertyValue("-moz-context-properties")) || !/stroke/.test(cs.getPropertyValue("-moz-context-properties"))) wrong.push("the colors do not reach the picture");
        if (cs.fill !== cs.color) wrong.push("above: " + cs.fill + ", the text is " + cs.color);
        if (cs.stroke !== AMBER[dark]) wrong.push("below: " + cs.stroke);
        return wrong.join("; ");
    }
    async function eachTheme(f) {
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                assert.isOk(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark || null, 5000, 40), "fixture: the theme");
                await wvT.sleep(300);   // fixed-wait: the tabs' 0.1-s colour transition, then a picture
                await f(dark, dark ? "dark" : "light");
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
    }
    const pick = async (id) => { ZT.select(id); assert.isOk(await wvT.waitFor(() => ZT.selectedID === id || null, 5000, 40), "fixture: in front"); };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvSgOpen", "_wvSgClose", "_wvLoOpen", "_wvLoClose"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        get = Object.getOwnPropertyDescriptor(wv, "_wvPeopleGet");
        wv._wvPeopleGet = async () => { throw new Error("no request here"); };
        for (const [type, open] of PAGES) {
            /** @type {any} */ (open)();
            assert.isOk(await wvT.waitFor(() => tabOf(type) && iconOf(type), 8000, 50), "fixture: the tab of " + type);
        }
    });
    after(async function () {
        if (!wv || !win) return;
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const [, , close] of PAGES) { try { /** @type {any} */ (close)(); } catch (e) {} }
        if (get) Object.defineProperty(wv, "_wvPeopleGet", get); else delete wv._wvPeopleGet;
        ZT.select(lib().id);
        await wvT.sleep(200);   // fixed-wait: the library back in front
    });

    it("the tab bar, light and dark, the tab in front or not: ink above, amber below, no blue left", async function () {
        const wrong = [];
        await eachTheme(async (dark, theme) => {
            for (const [type] of PAGES) for (const front of [true, false]) {
                await pick(front ? tabOf(type).id : lib().id);
                await wvT.sleep(200);   // fixed-wait: the tab's colour transition
                const el = iconOf(type), what = [type, theme, front ? "in front" : "behind"].join(", ") + ": ", r = rule(el, dark), p = await painted(el);
                if (r) wrong.push(what + r);
                // 16 px at 4 to 1; the least amber of the three is Suggested's thin ring and its paper.
                if (p.amberBottom < 60 || p.amberTop > 4 || p.blue) wrong.push(what + "drawn " + JSON.stringify(p));
            }
        });
        assert.deepEqual(wrong, []);
    });

    it("the list of the tabs, a pinned tab, a split's head and another window's rows show the same icon", async function () {
        const panel = doc.getElementById("zotero-tabs-menu-panel"), wrong = [], probes = [];
        const same = (el, type, what) => {
            if (!el) { wrong.push(what + ": no icon"); return; }
            const a = win.getComputedStyle(el), b = win.getComputedStyle(iconOf(type));
            if (a.backgroundImage !== b.backgroundImage || rule(el, win.matchMedia("(prefers-color-scheme: dark)").matches ? 1 : 0)) wrong.push(what + " " + type + ": " + rule(el, 0) + " " + decodeURIComponent(a.backgroundImage).slice(0, 120));
        };
        const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
        Object.defineProperty(panel, "visible", { value: true, configurable: true });   // Zotero builds the list only while it shows
        try {
            panel.refreshList();
            for (const [type] of PAGES) same(list().querySelector('.row[data-tab-id="' + tabOf(type).id + '"] .icon-item-type'), type, "the list");
            // The two places another state of the window would show: their elements, as tab-split.ts and tabs.ts make them.
            for (const [type] of PAGES) for (const [box, cls, what] of [["", "wv-tsplit-icon", "a split's head"], ["wv-winscope", "icon icon-css tab-icon icon-item-type", "another window's row"]]) {
                const at = doc.createElementNS("http://www.w3.org/1999/xhtml", "div"), i = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
                at.className = box; i.className = cls; i.setAttribute("data-item-type", type);
                at.appendChild(i); doc.getElementById("tabs-deck").parentNode.appendChild(at); probes.push(at);
                same(i, type, what);
            }
            if (typeof ZT.setPinned === "function") for (const [type] of PAGES) {
                const id = tabOf(type).id;
                ZT.setPinned(id, true);
                try {
                    // Weavero draws a pinned tab itself (tabs.ts _wvSyncPinnedMirrors).
                    const el = await wvT.waitFor(() => { const x = doc.querySelector('#wv-pinned-mirrors .wv-pinned-mirror[data-tab-id="' + id + '"] .tab-icon'); return x && x.getAttribute("data-item-type") === type ? x : null; }, 6000, 50);
                    same(el, type, "pinned");
                }
                finally { ZT.setPinned(id, false); }
            }
        }
        finally {
            delete panel.visible;
            for (const p of probes) p.remove();
            try { list().replaceChildren(); } catch (e) {}
        }
        assert.deepEqual(wrong, []);
    });

    it("in the highlighted row of the list the whole icon takes the row's ink; once the list is left, the amber is back", async function () {
        const panel = doc.getElementById("zotero-tabs-menu-panel"), wrong = [];
        const list = () => panel._tabsList || panel.querySelector("#zotero-tabs-menu-list");
        Object.defineProperty(panel, "visible", { value: true, configurable: true });   // Zotero builds the list only while it shows
        let wrap = null;
        try {
            for (const [type] of PAGES) {
                await pick(tabOf(type).id);
                panel.refreshList();
                const row = list().querySelector('.row[data-tab-id="' + tabOf(type).id + '"]'), icon = row && row.querySelector(".icon-item-type");
                wrap = doc.getElementById("zotero-tabs-menu-wrapper");
                assert.isOk(icon && wrap && wrap.contains(row), "fixture: its row");
                for (const r of list().querySelectorAll(".row.selected")) r.classList.remove("selected");
                row.classList.add("selected");   // as tabsMenuPanel.js _selectRow
                const look = () => { const cs = win.getComputedStyle(icon); return [cs.fill === cs.color, cs.stroke === cs.color, cs.stroke]; };
                InspectorUtils.addPseudoClassLock(wrap, ":focus-within");
                const on = look(), ground = win.getComputedStyle(row).backgroundColor;
                InspectorUtils.removePseudoClassLock(wrap, ":focus-within");
                const off = look();
                assert.notStrictEqual(win.getComputedStyle(row).backgroundColor, ground, "fixture: highlighted, then not");
                if (!on[0] || !on[1]) wrong.push(type + ", highlighted: " + on);
                if (!off[0] || !AMBER.includes(off[2])) wrong.push(type + ", the list left: " + off);
            }
        }
        finally {
            if (wrap) InspectorUtils.clearPseudoClassLocks(wrap);
            delete panel.visible;
            try { list().replaceChildren(); } catch (e) {}
        }
        assert.deepEqual(wrong, []);
    });

    it("in a system's forced colors both halves stand out from the tab, at least 3 to 1", async function () {
        if (Zotero.isMac) this.skip();   // the colors Gecko names there are see-through: no contrast to measure
        const top = win.browsingContext.top, rgb = (c) => c.match(/[\d.]+/g).map(Number);
        const lum = (c) => { const [r, g, b] = rgb(c).map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const apart = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        /** The first ground that is not see-through, from the tab up. */
        const ground = (el) => { for (let e = el; e; e = e.parentElement) { const c = win.getComputedStyle(e).backgroundColor, v = rgb(c); if (v.length === 3 || v[3] === 1) return c; } return win.getComputedStyle(doc.documentElement).backgroundColor; };
        const wrong = [];
        try {
            top.forcedColorsOverride = "active";
            await eachTheme(async (_dark, theme) => {
                assert.isTrue(win.matchMedia("(forced-colors)").matches, "fixture: forced colors");
                for (const [type] of PAGES) for (const front of [true, false]) {
                    await pick(front ? tabOf(type).id : lib().id);
                    await wvT.sleep(200);   // fixed-wait: the tab's colour transition
                    const el = iconOf(type), cs = win.getComputedStyle(el), g = ground(el.parentElement);
                    for (const k of ["fill", "stroke"]) if (apart(cs[k], g) < 3) wrong.push([type, theme, front ? "in front" : "behind", k, cs[k], "on", g, apart(cs[k], g).toFixed(2)].join(" "));
                }
            });
        }
        finally { top.forcedColorsOverride = "none"; }
        assert.deepEqual(wrong, []);
    });
});
