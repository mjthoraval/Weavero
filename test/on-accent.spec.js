/* global describe, it, before, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// Text on the accent is readable whatever the accent is, light and dark (acctext361; the family tree's central box in dark was
// white on bright cyan, 2026-12-30): the accent is the system's selection color on Linux and macOS, Zotero's blue on Windows
// (src/lib/on-accent.ts). Measured as drawn: the tree's central box of a real page, and each other thing of the researcher pages
// that puts text on the accent, made here with its own classes. Every accent: test/unit/on-accent.unit.ts. An invented
// researcher; no request leaves this file.
//
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/on-accent/<accent>-<light|dark>-z<major>.png, and the contrasts measured, in
// tree-z<major>.txt and others-z<major>.txt; on a tree of before too.

describe("Weavero — Researchers: text on the accent is readable whatever the accent", function () {
    this.timeout(120000);
    let wv, win, saved, unroom = null, probes = null;
    const undo = [], DARK = "ui.systemUsesDarkTheme", ID = "p-acc-1", D = "2026-12-22";
    const ACCENTS = { system: "", blue: "#4072e5", cyan: "#00ddff", orange: "#e95420", yellow: "#ffd500", grey: "#808080", black: "#000000", white: "#ffffff" };
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const until = (f, what) => wvT.waitFor(() => (f() ? true : null), 10000, 40).then((r) => assert.isOk(r, what));
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const SELF = ".wv-pp-treepane .wv-pp-lt-card[data-wv-pp-node='self']";

    // A color as it is painted, whatever its form (a relative color computes to color(xyz-d65 ...)).
    let pen = null;
    const rgba = (color) => {
        if (!pen) { const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"); c.width = c.height = 1; pen = c.getContext("2d", { willReadFrequently: true }); }
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = "#010203";
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
        const d = pen.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const over = (c, bg) => bg.map((v, i) => c[i] * c[3] + v * (1 - c[3]));
    const lum = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    /** The contrast of `el`'s text with what is under it, inside `box`, the thing that has the accent. */
    const contrast = (el, box) => {
        const up = [];
        for (let e = el; e; e = e === box ? null : e.parentElement) up.unshift(e);
        let ground = [255, 255, 255], alpha = 1;
        for (const e of up) {
            const cs = win.getComputedStyle(e);
            ground = over(rgba(cs.backgroundColor), ground);
            alpha *= Number(cs.opacity);
        }
        const ink = rgba(win.getComputedStyle(el).color);
        return ratio(over([ink[0], ink[1], ink[2], ink[3] * alpha], ground), ground);
    };

    const make = (tag, cls, parent, attrs = {}, text = "") => {
        const e = win.document.createElementNS("http://www.w3.org/1999/xhtml", tag);
        e.className = cls;
        for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]);
        if (text) e.textContent = text;
        parent.appendChild(e);
        return e;
    };
    /** Each other thing with text on the accent: [what it is, the box that has the accent, its texts, the list that has the keys]. */
    const build = () => {
        probes = make("div", "", root(), { style: "position: absolute; inset: 0 auto auto 0; z-index: 9; width: 240px;" });
        const all = [];
        const chip = make("button", "wv-pp-chip", probes, { "aria-pressed": "true" });
        all.push(["a chip that is on", chip, [make("span", "wv-pp-chiplab", chip, {}, "Chip"), make("span", "wv-pp-chip-n", chip, {}, "12")]]);
        const opt = make("div", "wv-pp-pickopt", probes, { "aria-selected": "true" });
        all.push(["a picker's row", opt, [make("span", "", opt, {}, "Name"), make("span", "wv-pp-rowsub", opt, {}, "Place")]]);
        // The lists' own sheet, which comes with the first section that has a filter.
        wvT.method("_wvLfSectionInit").call(wv, win.document.createElementNS("http://www.w3.org/1999/xhtml", "div"), win.document);
        const lf = make("span", "wv-lf-chip", probes, { "aria-pressed": "true" }, "Kind");
        all.push(["a list filter's chip", lf, [lf, make("span", "wv-lf-chip-n", lf, {}, "7")]]);
        const ds = make("div", "wv-pp-ds-list", probes), tab = make("button", "wv-pp-ds-tab", ds, { "aria-selected": "true" }, "Source");
        all.push(["a source's row", tab, [tab], ds]);
        const wl = make("div", "wv-pp-wlist", probes, { tabindex: "0" }), work = make("div", "wv-pp-work", wl, { role: "option", "aria-selected": "true" });
        all.push(["a publication's row", work, ["wv-ref-title", "wv-ref-where", "wv-pp-wcited"].map((c) => make("span", c, work, {}, "Words")), wl]);
        const bl = make("div", "wv-pp-wkblock", probes), latest = make("div", "wv-pp-wklatest", bl, { tabindex: "0", "aria-selected": "true" });
        all.push(["a latest work's row", latest, ["wv-ref-title", "wv-ref-where"].map((c) => make("span", c, latest, {}, "Words")), bl]);
        return all;
    };
    const shot = async (name) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        const dir = PathUtils.join(out, "on-accent"), r = q(".wv-pp-treepane").getBoundingClientRect();
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 1, "white");
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const blob = await new Promise((res) => c.toBlob(res, "image/png"));
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
    };
    /** The contrasts measured, beside the pictures. */
    const note = async (name, told) => {
        const out = Services.env.get("WV_TEST_OUT");
        if (!out) return;
        await IOUtils.makeDirectory(PathUtils.join(out, "on-accent"), { createAncestors: true });
        await IOUtils.writeUTF8(PathUtils.join(out, "on-accent", name + "-z" + String(Services.appinfo.version).split(".")[0] + ".txt"), told.join("\n") + "\n");
    };
    /** `fn` for each accent, light and dark. */
    const each = async (fn) => {
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(400);   // fixed-wait: the theme settles.
                for (const name of Object.keys(ACCENTS)) {
                    if (ACCENTS[name]) root().style.setProperty("--color-accent", ACCENTS[name]); else root().style.removeProperty("--color-accent");
                    await fn(name + "-" + (dark ? "dark" : "light"));
                }
            }
        }
        finally { root().style.removeProperty("--color-accent"); Services.prefs.clearUserPref(DARK); }
    };

    before(async function () {
        wv = wvT.plugin();
        const lib = wvT.lib();
        for (const m of ["_wvPeoplePtabSet", "_wvPeopleTabOpen", "_wvPeopleCacheWrite", "_wvPeopleRootOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        unroom = await wvT.room(win, Math.max(win.outerWidth, 1300), Math.max(win.outerHeight, 900));
        stub("_wvPeopleGet", async () => ({}));
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        const r = lib.wvPpNewRecord(ID, "Thoranel", "Mette-Jane");
        r.followed = true;
        r.check = false;
        const fact = (name, value, more = {}) => ({ fact: name, value, ...more, source: "orcid", status: "confirmed", date: D });
        r.lines = [fact("institution", "Institute of Drops"), fact("phd.year", "2010"), fact("link.advisor", "Ansel Orr", { years: "2006" }), fact("link.student", "Brandvold, Teo", { years: "2014" })];
        db.people.push(r);
        await wv._wvPeopleCacheWrite(ID, { v: 1, date: D + "T07:00:00.000Z", raw: {}, worksCount: 0, works: [] });
        wv._wvPeopleTabOpen(win, { personID: ID });
        await until(() => q(".wv-pp-main[data-wv-pp-record='" + ID + "']"), "the page");
        wv._wvPeoplePtabSet(win, "tree");
        await until(() => seen(q(SELF)), "the tree, with its central box");
    });

    after(async function () {
        try { if (probes) probes.remove(); } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvLtDestroy(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the family tree's central box: the name, the initials in their circle, the line under the name", async function () {
        const low = [], told = [];
        const meta = q(SELF + " .wv-pp-lt-meta");
        assert.isOk(meta, "fixture: its second line, the institution and the PhD year");
        // The height is planned with that line (lib/people-tree-card.ts): 8 px under it, as over the name.
        assert.closeTo(q(SELF).getBoundingClientRect().bottom - meta.getBoundingClientRect().bottom, 8, 1.5, "the room under the second line");
        await each(async (at) => {
            const box = q(SELF);
            for (const s of [".wv-pp-lt-name > span", ".wv-pp-lt-av", ".wv-pp-lt-meta"]) {
                const k = contrast(box.querySelector(s), box);
                told.push(at + " " + s + " " + k.toFixed(2));
                if (k < 4.5) low.push(at + " " + s + " " + k.toFixed(2));
            }
            await shot(at);
        });
        await note("tree", told);
        assert.deepEqual(low, [], "4.5:1 at least");
    });

    it("what else has text on the accent: chips, pickers, the rows selected with the keys in their list", async function () {
        const low = [], told = [];
        let all = null;
        // The page drawn again takes them away, and what is out of the page has no color: made again then (each time behind
        // a whole part of the suite, never alone, 2026-12-30: "the ground is the accent's: 1,2,3", rgba's own mark).
        const ready = (at) => {
            if (all && probes.isConnected) return;
            if (all) { try { globalThis.debug("[wv-acc] the page was drawn again before " + at); } catch (e) {} }
            all = build();
            // A real focus matches :focus-within in the active window only, which a runner's need not be.
            for (const [what, , , keys] of all) if (keys) { win.InspectorUtils.addPseudoClassLock(keys, ":focus-within"); assert.isTrue(keys.matches(":focus-within"), what + ": fixture, the keys"); }
        };
        ready("");
        await each(async (at) => {
            ready(at);
            for (const [what, box, texts] of all) {
                assert.isAbove(rgba(win.getComputedStyle(box).backgroundColor)[3], 0.99, at + ", " + what + ": fixture, it has its ground");
                if (/^cyan/.test(at)) { const [r, g, b] = rgba(win.getComputedStyle(box).backgroundColor); assert.isTrue(g > r + 60 && b > r + 60, at + ", " + what + ": fixture, the ground is the accent's: " + [r, g, b]); }
                for (const el of texts) { const k = contrast(el, box), line = at + ", " + what + " ." + el.className + " " + k.toFixed(2); told.push(line); if (k < 4.5) low.push(line); }
            }
        });
        await note("others", told);
        assert.deepEqual(low, [], "4.5:1 at least");
    });

    it("the researchers' table, whose selected row has Zotero's own two colors: the note under the name is not made fainter", function () {
        const table = make("div", "wv-pp-table", root(), { style: "position: absolute; inset: 0 auto auto 0;" });
        try {
            const row = make("div", "row selected", table), note = make("span", "wv-pp-tnote", row, {}, "Words found");
            const cs = win.getComputedStyle(note);
            assert.deepEqual([cs.color, cs.opacity], [win.getComputedStyle(row).color, "1"]);
        }
        finally { table.remove(); }
    });
});
