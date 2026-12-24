/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The rows of a researcher's cards: a label and the first line of its values share one baseline (rowalign140). MJT
// 2026-12-22 15:15, "Alignement problem", framing "Other names" about 6 px above its values (the "+3" button was taller
// than the text and centred on it), and 15:20, "Also bad alignement in the edition part of a researcher", framing
// "Country" about 5 px above its boxed value. Measured here in each kind of row, 0.5 px at most, in the view and edit
// modes and in the details pane. With it: a "+N" makes its row no taller, the sources of the edit mode start at one x, a
// name kept with a stray comma is shown without it, and what a look-up said moves nothing.

describe("Weavero — Researchers: a label and its values on one baseline in every row of the cards", function () {
    this.timeout(90000);
    let wv, win, rec, friend;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source, status, date: "2026-12-20" }, more || {});
    const LONG = "Imaginary Institute of Flows, of Drops, of Bubbles and of Everything Else That Moves, Falls, Splashes or Rests";
    const MAIN = ".wv-pp-main[data-wv-pp-record]";

    /** The baseline of an element's first visible text (an avatar's initials are no text of the row): a box without height
     *  put before it stands on it; the text put back after. */
    const baseline = (el) => {
        const doc = win.document, w = doc.createTreeWalker(el, 4 /* SHOW_TEXT */);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
            const p = n.parentElement;
            if (!n.data.trim() || p.closest("[aria-hidden='true'], [hidden]") || !p.getClientRects().length) continue;
            const s = doc.createElementNS("http://www.w3.org/1999/xhtml", "span"), b = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
            b.style.cssText = "display: inline-block; width: 0; height: 0; margin: 0; padding: 0;";
            p.insertBefore(s, n); s.append(b, n);
            const y = b.getBoundingClientRect().bottom;
            p.insertBefore(n, s); s.remove();
            return { y, text: n.data.trim() };
        }
        return null;
    };
    /** Each labelled row under `host`: its label, what its values hold, how far the two baselines are. */
    const rows = (host) => Array.from(host.querySelectorAll(".wv-pp-facts > .wv-pp-flabel")).filter((l) => l.getClientRects().length).map((l) => {
        const v = l.nextElementSibling, a = baseline(l), b = v && baseline(v);
        return a && b ? { label: a.text, value: b.text, off: Math.abs(a.y - b.y), h: v.getBoundingClientRect().height, el: v } : null;
    }).filter(Boolean);
    const straight = (host, what, least) => {
        const rs = rows(host);
        assert.isAtLeast(rs.length, least, what + ": the rows measured");
        for (const r of rs) assert.isAtMost(r.off, 0.5, what + ": " + r.label + " | " + r.value + ": " + r.off.toFixed(2) + " px apart");
        return rs;
    };
    /** The page drawn and at rest: opening it draws it more than once, and what was measured of a drawing gone is 0. */
    const open = async (edit, width) => {
        const v = wv._wvPeopleViewOf(win);
        if (v && v.pageEdit && !edit) await wv._wvPeoplePageEdit(win, false, "cancel");
        wv._wvPeopleTabOpen(win, { personID: rec.id, edit: !!edit });
        const sel = MAIN + "[data-wv-pp-record='" + rec.id + "'][data-wv-pp-mode='" + (edit ? "edit" : "view") + "']";
        let last = null, still = 0;
        const el = await wvT.waitFor(() => {
            const m = q(sel);
            if (!m) { still = 0; return null; }
            m.style.flex = width ? "none" : ""; m.style.minWidth = width ? "0" : ""; m.style.width = m.style.maxWidth = width ? width + "px" : "";
            still = m === last && m.querySelector(".wv-pp-flabel") && m.getBoundingClientRect().width > 0 && (!width || Math.abs(m.getBoundingClientRect().width - width) < 1) ? still + 1 : 0;
            last = m;
            return still >= 8 ? m : null;
        }, 10000, 40);
        assert.isOk(el, "the page at rest: " + sel);
        return el;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleViewOf"]) wvT.method(m);
        win = Zotero.getMainWindow();
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        friend = await wv._wvPeopleCreate("Rowfriend", "Cleo");
        rec = await wv._wvPeopleCreate("Rowline", "Ada");
        rec.check = false;
        rec.lines.push(
            L("orcid", "0000-0002-1825-0097", "me", "chosen"), L("openalex", "A5000000001", "openalex", "confirmed"),
            ...["A Rowline ,", "A. Rowline", "Ada B. Rowline", "Rowline Ada", "Ada Beatrix Rowline", "A. B. Rowline", "Rowline, A. B.", "Adeline Rowline", "Ada Bea Rowline"].map((n, i) => L("name.other", n, i % 2 ? "wikidata" : "orcid", "confirmed")),
            L("position", "Professor", "orcid", "confirmed", { years: "2010–" }),
            L("institution", LONG, "orcid", "confirmed"), L("institution", "University of Nowhere", "idref", "suggested"),
            L("country", "SA", "orcid", "confirmed"), L("country", "SA", "idref", "suggested"),
            L("phd.year", "1992", "orcid", "confirmed"), L("phd.year", "1993", "wikidata", "suggested"),
            L("web", "https://rowline.example/", "me", "chosen"),
            L("link.advisor", "Cleo Rowfriend", "wikidata", "confirmed"), L("link.advisor", "Zoe Unknown", "wikidata", "confirmed"),
            ...["Ann One", "Ben Two", "Cid Three", "Dee Four", "Eve Five", "Fay Six", "Gus Seven"].map((n) => L("link.student", n, "wikidata", "confirmed")));
        await wv._wvPeopleSave([friend, rec]);
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    for (const width of [1200, 900, 520]) {
        it("the page at " + width + " px: every row, whatever is in it (text, +N, chips with an avatar, the mark, a wrapped value)", async function () {
            const main = await open(false, width);
            const rs = straight(main, "view " + width, 6);
            assert.isOk(main.querySelector("[data-wv-pp-fmore]"), "a +N is among them: " + rs.map((r) => r.label + " | " + r.el.textContent).join(" // "));
            assert.isOk(main.querySelector(".wv-pp-vmark"), "and a mark");
            if (width === 1200) {
                // The "+N" and the mark cost no height: a row on one line is as high as a plain one.
                const one = rs.filter((r) => ["Professor (2010–)", "1992"].includes(r.value)).map((r) => r.h);
                assert.strictEqual(one.length, 2, "the plain row and the marked one");
                assert.isAtMost(Math.abs(one[0] - one[1]), 1, "the mark: " + one.join(" and "));
            }
            // "Show fewer" in its turn.
            for (const b of main.querySelectorAll("[data-wv-pp-fmore]")) b.click();
            assert.isOk(await wvT.waitFor(() => q(MAIN + " [data-wv-pp-ffewer]"), 3000, 30), "the values opened");
            straight(q(MAIN), "opened " + width, 6);
            for (const b of Array.from(q(MAIN).querySelectorAll("[data-wv-pp-ffewer]"))) b.click();
        });
    }

    it("a +N: no taller than the text of its line, its click target 24 px high or more", async function () {
        const main = await open(false, 1200);
        assert.isAtLeast(main.querySelectorAll("[data-wv-pp-fmore]").length, 1, "a +N to measure");
        for (const b of main.querySelectorAll("[data-wv-pp-fmore]")) {
            const r = b.getBoundingClientRect(), val = b.parentElement.querySelector(".wv-pp-val:not([hidden])").getBoundingClientRect();
            assert.isAtMost(r.height, Math.max(val.height, 18), b.textContent + ": its height");
            const pad = win.getComputedStyle(b, "::after");
            assert.isAtLeast(r.height + 2 * Math.abs(parseFloat(pad.top)), 24, "what takes the click");
            assert.strictEqual(win.document.elementFromPoint(r.left + r.width / 2, r.top - 3), b, "a click just above it is its own");
        }
    });

    for (const width of [1200, 760, 620]) {
        it("the edit mode at " + width + " px: every label and its first boxed value, or its Add... button; the sources start at one x", async function () {
            const main = await open(true, width);
            const rs = straight(main, "edit " + width, 10);
            assert.isOk(rs.find((r) => r.el.querySelector(".wv-pp-vmark")), "a row whose sources differ");
            assert.isOk(rs.find((r) => !r.el.querySelector(".wv-pp-val")), "a row with only its button");
            for (const sec of main.querySelectorAll("[data-wv-pp-sec]")) {
                const xs = Array.from(sec.querySelectorAll(".wv-pp-facts > .wv-pp-fvals > .wv-pp-val > .wv-pp-vside")).map((e) => e.getBoundingClientRect().left);
                if (xs.length > 1) assert.isAtMost(Math.max(...xs) - Math.min(...xs), 0.5, sec.getAttribute("data-wv-pp-sec") + ": " + xs.map((x) => x.toFixed(1)).join(", "));
            }
            // No line kept for the buttons that only show under the mouse.
            const vals = Array.from(main.querySelectorAll(".wv-pp-facts > .wv-pp-fvals > .wv-pp-val")).filter((e) => e.getClientRects().length);
            assert.isAtLeast(vals.length, 10, "the boxed values");
            // The buttons take a line of their own only where they do not fit beside the sources: in a wide font (DejaVu Sans, 24 % wider
            // buttons) "you" and three buttons need 210 px of the 201 there are at 760 px.
            let beside = 0;
            for (const v of vals) {
                let room = "";
                const side = v.querySelector(".wv-pp-vside"), btns = side && side.querySelector(".wv-pp-vend > .wv-pp-vbtns");
                if (btns) {
                    const s = side.getBoundingClientRect(), of = (sel) => Array.from(side.querySelectorAll(sel)).map((e) => e.getBoundingClientRect()).filter((r) => r.width);
                    const src = of(":scope > .wv-pp-srcs"), bs = of(".wv-pp-vbtns > *"), gap = parseFloat(win.getComputedStyle(btns).columnGap) || 0;
                    const need = bs.reduce((n, r) => n + r.width, 0) + gap * Math.max(0, bs.length - 1), last = src.length ? src[0].right + 8 : s.left;
                    if (last + need > s.right - 0.5) continue;   // 0.4 px too wide on macOS, and rightly on a line of their own.
                    room = ": from " + last.toFixed(1) + ", " + need.toFixed(1) + " px of buttons (their box " + btns.getBoundingClientRect().width.toFixed(1) + ", " + bs.map((r) => r.width.toFixed(1)).join(" + ") + "), to " + s.right.toFixed(1);
                }
                beside++;
                const low = Math.max(...Array.from(v.querySelectorAll(".wv-pp-vtext, .wv-pp-src, .wv-pp-agree, .wv-pp-vmark")).filter((e) => win.getComputedStyle(e).visibility === "visible").map((e) => e.getBoundingClientRect().bottom));
                assert.isAtMost(v.getBoundingClientRect().bottom - low, 8, "nothing empty under " + v.textContent + room);
            }
            // So that the check above is not empty; wide letters (DejaVu Sans) leave the longest row no room even at 1200 px.
            assert.isAtLeast(beside, width === 1200 ? Math.ceil(vals.length * 0.8) : 1, "rows whose buttons fit beside their sources, of " + vals.length);
        });
    }

    it("the details pane: the same", async function () {
        const v = wv._wvPeopleViewOf(win);
        v.sel = null; v.pageEdit = false; v.view = "table"; v.paneSel = rec.id; v.checked = new Set();
        wv._wvPeopleTabRender(win);
        const pane = await wvT.waitFor(() => { const p = q(".wv-pp-pane"); return p && p.querySelector("[data-wv-pp-fact='position']") ? p : null; }, 8000, 40);
        assert.isOk(pane, "the pane");
        straight(pane, "pane", 4);
    });

    it("a name kept with a stray comma is shown without it, the stored value as it was", async function () {
        for (const edit of [false, true]) {
            const main = await open(edit, 1200);
            const row = Array.from(main.querySelectorAll("[data-wv-pp-fact='name.other'] > .wv-pp-val")).find((e) => e.getAttribute("data-value") === "A Rowline ,");
            assert.isOk(row, "its row");
            assert.strictEqual(row.querySelector(".wv-pp-vtext").textContent, "A Rowline");
        }
        assert.isOk(wv._wvPeopleGetRec(rec.id).lines.find((l) => l.value === "A Rowline ,"), "the source's own words kept");
    });

    it("what a look-up said: on the header's line, nothing under it moves", async function () {
        await open(false, 1200);
        const top = () => { const m = q(MAIN); return m.querySelector("[data-wv-pp-sec]").getBoundingClientRect().top - m.getBoundingClientRect().top; };
        const line = () => q(MAIN + " .wv-pp-hstatus");
        assert.isTrue(line().hidden, "nothing said yet");
        const before = top();
        const sl = line(); sl.textContent = "Nothing new for Rowline, Ada."; sl.hidden = false;
        assert.isAtMost(Math.abs(top() - before), 0.5, "the cards stay where they are");
        const acts = q(MAIN + " .wv-pp-actions"), a = sl.getBoundingClientRect(), b = acts.getBoundingClientRect();
        assert.isAtMost(a.right, b.left + 0.5, "before the buttons");
        assert.isBelow(a.top, b.bottom, "on their line");
        sl.textContent = "Something longer was found for this researcher in several sources. ".repeat(12);
        assert.isAtMost(Math.abs(top() - before), 0.5, "a long one: two lines, no more");
        wv._wvPeopleTabRender(win);
    });
});
