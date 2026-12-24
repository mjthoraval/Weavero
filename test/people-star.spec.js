/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */
// The star of a followed researcher is ONE drawing at ONE size, 16 x 16 px as the icons beside it (MJT 2026-12-22
// 12:47: "Maybe a larger star would be easier to see? Keep same size everywhere it is used"), in the four places that
// show it: the left list's Followed, a table row's action, the details pane, the page's head. Red until 1.4.0-dev.104:
// the characters ★ / ☆ at 13.65 px. Its room over the PhD year: test/people-contacts.spec.js 8 and 9.
describe("Weavero — Researchers: the star of a followed researcher, one drawing at 16 px everywhere", function () {
    this.timeout(60000);
    let wv, win;
    const R = {};
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const nav = (k) => q(".wv-pp-side [data-wv-pp-nav='" + k + "']");
    const row = (r) => q(".wv-pp-table .row[data-wv-pp-person='" + r.id + "'] [data-wv-pp-ract='follow']");
    const rect = (el) => el.getBoundingClientRect();
    const mid = (el) => { const r = rect(el); return [r.left + r.width / 2, r.top + r.height / 2]; };
    /** What is wrong with the star in `host`, followed or not. */
    function faults(host, followed) {
        if (!host) return ["no star's place"];
        const svg = host.querySelector("svg"), bad = [];
        if (!svg) return ["no drawing: \"" + host.textContent + "\""];
        const r = rect(svg), p = svg.querySelector("path");
        if (Math.abs(r.width - 16) > 0.1 || Math.abs(r.height - 16) > 0.1) bad.push("shown at " + r.width + " x " + r.height);
        if (svg.getAttribute("viewBox") !== "0 0 16 16") bad.push("viewBox " + svg.getAttribute("viewBox"));
        if (host.textContent) bad.push("text beside it: " + host.textContent);
        if (p.getAttribute("fill") !== (followed ? "currentColor" : "none")) bad.push("fill " + p.getAttribute("fill"));
        const a = mid(svg), b = mid(host);
        for (const i of [0, 1]) if (Math.abs(a[i] - b[i]) > 0.5) bad.push("off its place's middle by " + (a[i] - b[i]));
        return bad;
    }
    const shape = (host) => host.querySelector("svg > path").getAttribute("d");

    before(async function () {
        wv = wvT.plugin(); win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        R.on = await wv._wvPeopleCreate("Wvstar", "On"); R.on.followed = true; R.on.check = false;
        R.off = await wv._wvPeopleCreate("Wvstar", "Off"); R.off.check = false;
        await wv._wvPeopleSave([R.on, R.off]);
        wv._wvPeopleTabOpen(win, {});
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.filter = "all"; v.view = "table"; v.fix = null; v.q = "";
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => row(R.on) && row(R.off), 8000, 40), "the table's rows");
    });
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of Object.values(R)) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the left list and the table's rows: 16 x 16, filled when followed, the outline when not; the list's rows no taller for it", function () {
        const left = nav("followed").querySelector(".wv-pp-navstar");
        assert.deepEqual({ left: faults(left, true), followed: faults(row(R.on), true), not: faults(row(R.off), false) }, { left: [], followed: [], not: [] });
        assert.deepEqual([shape(row(R.on)), shape(row(R.off))], [shape(left), shape(left)], "one shape");
        assert.closeTo(mid(left.querySelector("svg"))[1], mid(nav("followed").querySelector(".wv-pp-navlab"))[1], 0.5, "centred on the entry's name");
        assert.closeTo(rect(nav("followed")).height, rect(nav("check")).height, 0.1, "as tall as the entry without a star");
        assert.strictEqual(win.getComputedStyle(row(R.on)).color, win.getComputedStyle(left).color, "one colour when followed");
    });

    it("light theme: a followed star's outline is Weavero's darker amber, its fill Zotero's yellow; dark theme: one colour, a lighter yellow (funicon140, popscroll140)", function () {
        const r = root(), was = r.style.colorScheme;
        const lines = (scheme) => {
            r.style.colorScheme = scheme;
            return [nav("followed").querySelector(".wv-pp-navstar"), row(R.on)].map((h) => { const s = win.getComputedStyle(h.querySelector("svg > path")); return [s.fill === win.getComputedStyle(h).color, s.stroke === s.fill ? "same" : s.stroke]; });
        };
        try {
            assert.deepEqual(lines("light"), [[true, "rgb(176, 116, 0)"], [true, "rgb(176, 116, 0)"]]);
            assert.deepEqual(lines("dark"), [[true, "same"], [true, "same"]]);
            // A lighter yellow than Zotero's in the dark (MJT 2026-12-22 14:57, "A bit lighter yellow for the stars").
            const paints = () => [nav("followed").querySelector(".wv-pp-navstar"), row(R.on)].map((h) => win.getComputedStyle(h).color);
            assert.deepEqual(paints(), ["rgb(255, 200, 61)", "rgb(255, 200, 61)"]);
            r.style.colorScheme = "light";
            const y = win.document.createElement("span"); y.style.color = "var(--accent-yellow)"; r.appendChild(y);
            const zotero = win.getComputedStyle(y).color; y.remove();
            assert.deepEqual(paints(), [zotero, zotero], "light: Zotero's yellow");
            r.style.colorScheme = "light";
            const o = win.getComputedStyle(row(R.off).querySelector("svg > path"));
            assert.strictEqual(o.stroke, win.getComputedStyle(row(R.off)).color, "not followed: the text's colour");
        }
        finally { r.style.colorScheme = was; }
    });

    it("right-to-left: after the count, on its left, still centred", function () {
        const r = root(), was = r.getAttribute("dir");
        r.setAttribute("dir", "rtl");
        try {
            const left = nav("followed").querySelector(".wv-pp-navstar");
            assert.isAtMost(rect(left).right, rect(nav("followed").querySelector(".wv-pp-navn")).left + 0.5, "past the count");
            assert.deepEqual([faults(left, true), faults(row(R.on), true)], [[], []]);
        }
        finally { if (was === null) r.removeAttribute("dir"); else r.setAttribute("dir", was); }
    });

    it("the details pane: the same star; in the selected row, the row's text colour", async function () {
        for (const [r, on] of [[R.on, true], [R.off, false]]) {
            wv._wvPeopleTableOf(win).selection.select(wv._wvPeopleTableIds(win).indexOf(r.id));
            const star = await wvT.waitFor(() => { const s = q(".wv-pp-pane .wv-pp-actions [data-wv-pp-act='follow']"); return s && s.getAttribute("aria-pressed") === String(on) ? s : null; }, 5000, 30);
            assert.deepEqual(faults(star, on), [], "followed: " + on);
            assert.strictEqual(shape(star), shape(row(R.on)));
            const sel = row(r).closest(".row");
            assert.isTrue(sel.classList.contains("selected"), "fixture: the row is selected");
            assert.strictEqual(win.getComputedStyle(row(r)).color, win.getComputedStyle(sel).color, "readable on the selection");
            assert.strictEqual(win.getComputedStyle(row(r).querySelector("svg > path")).stroke, win.getComputedStyle(sel).color, "its outline too");
        }
    });

    it("the page's head: the same star; a click fills it, aria-pressed and the tooltip as before", async function () {
        const star = () => q(".wv-pp-main[data-wv-pp-record='" + R.off.id + "'] .wv-pp-head [data-wv-pp-act='follow']");
        wv._wvPeopleTableOpen(win, R.off.id, false);
        assert.isOk(await wvT.waitFor(star, 5000, 30), "the page");
        const d = shape(star());
        assert.deepEqual([faults(star(), false), star().getAttribute("aria-pressed"), star().getAttribute("title")], [[], "false", "Follow"]);
        // The head's icons stay on the line the character gave them, beside the name (baselines, people.ts .wv-pp-head).
        const at = () => ["name", "lookup"].map((k) => rect(q(k === "name" ? ".wv-pp-main .wv-pp-head .wv-pp-name" : ".wv-pp-main .wv-pp-head [data-wv-pp-act='lookup']")).top);
        const btn = star(), svg = btn.querySelector("svg"), now = at();
        svg.replaceWith("☆");
        const then = at();
        btn.lastChild.replaceWith(svg);
        assert.closeTo(now[1] - now[0], then[1] - then[0], 0.6, "the icons against the name, as with the character");
        // On the drawing itself: the press reaches the button.
        const [x, y] = mid(star());
        assert.strictEqual(win.document.elementFromPoint(x, y).closest("button"), star(), "the button under the star's middle");
        star().click();
        assert.isOk(await wvT.waitFor(() => (star() && star().getAttribute("aria-pressed") === "true" ? true : null), 5000, 30), "followed");
        assert.deepEqual([faults(star(), true), star().getAttribute("title"), shape(star())], [[], "Unfollow", d]);
    });
});
