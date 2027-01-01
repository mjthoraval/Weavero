/* global describe, it, before, beforeEach, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The years of the Library Overview tab (src/modules/libover-chart.ts): what is drawn, and what a press, a drag and the keyboard take. Where the
// bars are: test/unit/libover-axis.unit.ts.
//
// The fixture, invented: a collection of 7 papers, published in 1995 (2), 2001, 2010 (3) and without a date; added in 2015, but for two in 2018.
describe("Weavero — the years of the Library Overview", function () {
    this.timeout(120000);
    let wv, win, coll, items = [];
    const PAPERS = [["1995", 2015], ["1995", 2015], ["2001", 2018], ["2010", 2015], ["2010", 2018], ["2010", 2015], ["", 2015]];
    const user = () => Zotero.Libraries.userLibraryID, view = () => wv._wvLoViewOf(win), chart = () => view().box.querySelector(".wv-lo-yr-chart"), svg = () => chart().querySelector("svg");
    const slot = (half, years) => svg().querySelector('.wv-lo-yr-slot[data-wv-lo-half="' + half + '"][data-wv-lo-years="' + years + '"]'), n = (half, years) => Number(slot(half, years).getAttribute("data-wv-lo-n"));
    const chosen = (clock) => { const y = view().saved().st.years[clock]; return [y.inc.map((s) => s.join("-")), y.exc.map((s) => s.join("-"))]; };
    const fire = (type, el, o = {}) => {
        const r = el.querySelector(".wv-lo-yr-hit").getBoundingClientRect();
        el.dispatchEvent(new win[type === "click" ? "MouseEvent" : "PointerEvent"](type, Object.assign({ bubbles: true, cancelable: true, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, o)));
    };
    const press = (half, years, o) => { fire("pointerdown", slot(half, years), o); fire("pointerup", slot(half, years), o); fire("click", slot(half, years), o); };
    const key = (k, o = {}) => chart().dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o)));

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvLoOpen");
        win = Zotero.getMainWindow();
        coll = new Zotero.Collection({ name: "Wv Overview Years", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
        for (const [i, [date, added]] of PAPERS.entries()) {
            const it = new Zotero.Item("journalArticle");
            it.setField("title", "Wv years " + "abcdefg"[i] + " drop on a film");
            if (date) it.setField("date", date);
            it.dateAdded = added + "-06-15 12:00:00";
            it.setCollections([coll.key]);
            await it.saveTx({ skipSelect: true });
            items.push(it);
        }
    });
    beforeEach(async function () {
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope: { lib: user(), coll: coll.key, sub: true } });
        const ok = await wvT.waitFor(() => !!(view() && view().box.getAttribute("data-wv-lo-state") === "ready" && chart() && slot("up", "2010-2010")), 20000, 50);
        assert.isOk(ok, "the years are drawn");
        view().relook({ low: "add", layout: "right" });
    });
    after(async function () {
        if (win) wv._wvLoClose(win);
        for (const it of items) await it.eraseTx();
        if (coll) await coll.eraseTx();
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json"), { ignoreAbsent: true });
    });

    it("published above, added below, the papers without a date at the end; whole pixels", function () {
        assert.deepEqual([n("up", "1995-1995"), n("up", "2001-2001"), n("up", "2010-2010"), n("up", "0-0")], [2, 1, 3, 1]);
        assert.deepEqual([n("down", "2015-2015"), n("down", "2018-2018"), n("down", "2010-2010")], [5, 2, 0]);
        assert.isNull(slot("down", "0-0"), "every paper has a day it was added");
        assert.deepEqual(Array.from(svg().querySelectorAll(".wv-lo-yr-peak")).map((t) => t.textContent), ["3", "5"]);
        for (const r of svg().querySelectorAll("rect")) for (const k of ["x", "y", "width", "height"]) assert.isTrue(Number.isInteger(Number(r.getAttribute(k))), k + " " + r.getAttribute(k));
        assert.isAtMost(Number(svg().getAttribute("width")), svg().parentNode.clientWidth);
        assert.strictEqual(win.getComputedStyle(slot("up", "2010-2010").querySelector(".wv-lo-yr-no")).fill, "rgb(64, 114, 229)", "none has a PDF: the blue of the mark");
    });
    it("a click keeps a year and counts the other half again, another adds, Alt+click hides, the same lets go; the picture stays", function () {
        const was = svg();
        press("up", "2010-2010");
        assert.deepEqual(chosen("pub"), [["2010-2010"], []]);
        assert.deepEqual([n("down", "2015-2015"), n("down", "2018-2018"), n("up", "1995-1995")], [2, 1, 2]);
        assert.deepEqual([slot("up", "2010-2010").getAttribute("data-wv-lo-state"), slot("up", "1995-1995").getAttribute("data-wv-lo-state")], ["1", "0"]);
        press("up", "1995-1995");
        assert.sameMembers(chosen("pub")[0], ["2010-2010", "1995-1995"]);
        press("up", "2010-2010");
        press("up", "1995-1995");
        assert.deepEqual(chosen("pub"), [[], []]);
        press("up", "0-0", { altKey: true });
        assert.deepEqual(chosen("pub"), [[], ["0-0"]]);
        assert.strictEqual(slot("up", "0-0").getAttribute("data-wv-lo-state"), "-1");
        press("up", "0-0");
        assert.deepEqual([chosen("pub"), slot("up", "0-0").getAttribute("data-wv-lo-state")], [[[], []], null], "a click brings a hidden one back, and chooses nothing");
        assert.strictEqual(svg(), was);
    });
    it("ten clicks in a row: the bars stay the same elements, and are drawn as made new; the readout, the choice and the keys' place too", function () {
        /** @type {Array<[string, string, object]>} */
        const CLICKS = [["up", "2010-2010", {}], ["up", "1995-1995", {}], ["down", "2018-2018", {}], ["up", "0-0", { altKey: true }], ["up", "2010-2010", {}], ["up", "2001-2001", {}], ["up", "0-0", {}], ["up", "1995-1995", {}], ["down", "2018-2018", {}], ["up", "2001-2001", {}]];
        const all = () => Array.from(svg().querySelectorAll(".wv-lo-yr-slot")), said = () => win.document.getElementById("wv-rich-tip").textContent;
        // The keys' place is the one thing a new picture has not.
        const drawn = () => { const c = svg().cloneNode(true); for (const e of c.querySelectorAll(".wv-lo-yr-cur")) e.remove(); return c.outerHTML; };
        const anew = () => { const y = chart().closest(".wv-lo-yr"), was = svg(); y.parentNode.textContent = ""; view().relook({}); assert.notStrictEqual(svg(), was, "fixture: made new"); };
        chart().focus();
        // The first key puts them on the last year.
        key("Home");
        key("Home");
        key("ArrowRight");
        const slots = all(), name = chart().getAttribute("aria-activedescendant"), at = win.document.getElementById(name), kept = [], fresh = [];
        assert.strictEqual(at, slot("up", "1996-1996"), "fixture: the keys are on the second year");
        for (const [half, years, o] of CLICKS) {
            fire("pointermove", slot(half, years));
            press(half, years, o);
            kept.push([drawn(), said(), chosen("pub"), chosen("add")]);
            assert.isTrue(all().length === slots.length && all().every((e, i) => e === slots[i]), "the same elements after " + half + " " + years);
            assert.deepEqual([chart().getAttribute("aria-activedescendant"), svg().querySelectorAll(".wv-lo-yr-cur").length], [name, 1]);
            assert.strictEqual(win.document.getElementById(name), at);
        }
        assert.deepEqual([chosen("pub"), chosen("add")], [[[], []], [[], []]], "fixture: back where it began");
        key("ArrowRight");
        assert.strictEqual(win.document.getElementById(chart().getAttribute("aria-activedescendant")), slot("up", "1997-1997"), "the keys go on from there");
        for (const [half, years, o] of CLICKS) {
            press(half, years, o);
            anew();
            fire("pointermove", slot(half, years));
            fresh.push([drawn(), said(), chosen("pub"), chosen("add")]);
        }
        CLICKS.forEach((c, i) => assert.deepEqual(kept[i], fresh[i], "click " + (i + 1) + ", " + c[0] + " " + c[1]));
        assert.isAbove(new Set(kept.map((k) => k[0])).size, 5, "fixture: the clicks change the picture");
    });
    it("Shift+click and a drag take a period; a drag that comes back takes nothing", function () {
        press("up", "1995-1995");
        press("up", "2001-2001", { shiftKey: true });
        assert.deepEqual(chosen("pub"), [["1995-2001"], []]);
        fire("pointerdown", slot("down", "2016-2016"));
        fire("pointermove", slot("down", "2017-2017"));
        fire("pointermove", slot("down", "2018-2018"));
        assert.lengthOf(svg().querySelectorAll(".wv-lo-yr-band"), 1);
        assert.include(win.document.getElementById("wv-rich-tip").textContent, "2016–2018");
        fire("pointerup", slot("down", "2018-2018"));
        fire("click", slot("down", "2018-2018"));
        assert.deepEqual([chosen("add"), chosen("pub")], [[["2016-2018"], []], [["1995-2001"], []]]);
        assert.lengthOf(svg().querySelectorAll(".wv-lo-yr-band"), 0);
        fire("pointerdown", slot("up", "2001-2001"));
        fire("pointermove", slot("up", "2003-2003"));
        fire("pointermove", slot("up", "2001-2001"));
        fire("pointerup", slot("up", "2001-2001"));
        fire("click", slot("up", "2001-2001"));
        assert.deepEqual(chosen("pub"), [["1995-2001"], []]);
    });
    it("the day set aside, pressed: its text is readable whatever the accent (lib/on-accent.ts)", function () {
        const host = view().box.querySelector(".wv-lo-yr-big"), b = win.document.createElementNS("http://www.w3.org/1999/xhtml", "button"), c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"), pen = c.getContext("2d", { willReadFrequently: true }), low = [];
        c.width = c.height = 1;
        // A relative color computes to color(xyz-d65 ...): read as it is painted.
        const lum = (color) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = "#010203"; pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); const d = pen.getImageData(0, 0, 1, 1).data; assert.strictEqual(d[3], 255, "fixture: painted whole: " + color); const [r, g, x] = [d[0], d[1], d[2]].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * x; };
        b.setAttribute("aria-pressed", "true");
        b.textContent = "a day";
        host.appendChild(b);
        try {
            for (const accent of ["#4072e5", "#00ddff", "#e95420", "#ffd500", "#808080", "#000000", "#ffffff"]) {
                b.style.setProperty("--color-accent", accent);
                const s = win.getComputedStyle(b), [x, y] = [lum(s.color), lum(s.backgroundColor)].sort((m, n) => n - m), k = (x + 0.05) / (y + 0.05);
                if (k < 4.5) low.push(accent + " " + k.toFixed(2));
            }
        }
        finally { b.remove(); }
        assert.deepEqual(low, [], "4.5:1 at least");
    });
    it("another tab in front, or this one closed: the readout goes with it", async function () {
        const tip = () => { const t = win.document.getElementById("wv-rich-tip"); return !!t && win.getComputedStyle(t).display !== "none"; };
        fire("pointermove", slot("up", "2010-2010"));
        assert.isTrue(tip(), "on a bar");
        win.Zotero_Tabs.select("zotero-pane");
        assert.isOk(await wvT.waitFor(() => !tip(), 3000, 20), "behind");
        wv._wvLoOpen(win, {});
        assert.isOk(await wvT.waitFor(() => !!slot("up", "2010-2010") && svg().getBoundingClientRect().width > 0, 5000, 50), "in front again");
        fire("pointermove", slot("up", "2010-2010"));
        assert.isTrue(tip(), "again");
        wv._wvLoClose(win);
        assert.isFalse(tip(), "closed");
    });
    it("the keyboard: arrows, Enter, Alt+Enter; the focus stays", function () {
        chart().focus();
        key("End");
        key("End");
        const at = () => win.document.getElementById(chart().getAttribute("aria-activedescendant"));
        assert.strictEqual(at().getAttribute("data-wv-lo-years"), "0-0");
        key("Home");
        assert.strictEqual(at(), slot("up", "1995-1995"));
        assert.include(at().getAttribute("aria-label"), "2 papers published");
        key("Enter");
        assert.deepEqual(chosen("pub"), [["1995-1995"], []]);
        key("ArrowRight");
        key("Enter", { altKey: true });
        assert.deepEqual(chosen("pub"), [["1995-1995"], ["1996-1996"]]);
        key("ArrowDown");
        assert.strictEqual(at(), slot("down", "1996-1996"));
        assert.strictEqual(win.document.activeElement, chart());
    });
    it("added or modified below, chosen in its menu; all modified in this year: said above, not a day to set aside", async function () {
        chart().querySelector('[data-wv-lo="low"]').click();
        const pop = await wvT.waitFor(() => { const p = win.document.getElementById("wv-lo-low-menu"); return p && p.state === "open" ? p : null; }, 10000, 50);
        assert.isOk(pop, "its menu");
        const all = Array.from(pop.querySelectorAll("menuitem"));
        assert.deepEqual(all.map((x) => x.hasAttribute("checked")), [true, false]);
        all[1].doCommand();
        // An entry of an open menu acts once the menu is closed.
        assert.isOk(await wvT.waitFor(() => view().look.low === "mod", 10000, 50), "modified, below");
        assert.strictEqual(n("down", "2015-2015"), 0);
        assert.strictEqual(win.getComputedStyle(view().box.querySelector(".wv-lo-yr-big")).display, "none", "one day alone is no day that stands out");
    });
});
