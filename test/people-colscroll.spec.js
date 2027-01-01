/* global describe, it, before, beforeEach, after, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The two columns of a researcher's page scroll each by itself (MJT 2026-12-31: "I would put different scrollbars on the left
// and on the right"). Side by side: the wheel moves the column under the pointer and never the other, a bar only where there
// is something to scroll, no width changed by it, the row of tabs and the Publications where they are; each column's place
// kept by a tab, a fold, the line between them, a drawing, the edit mode and the Data Sources page, another researcher from the
// top; Page Down in the column that has the keyboard; the jumps land in view. In one column, and on the You page (its citing
// papers lie under both columns): one scroll. Invented researchers.

describe("Weavero — Researchers: each column of a page scrolls by itself", function () {
    this.timeout(120000);
    const PRE = "extensions.zotero.weavero.people.", PREFS = ["split", "split.state", "psplit", "psplit.state", "cards.folded"], DARK = "ui.systemUsesDarkTheme";
    let wv, win, doc, rec, other, unroom;
    const q = (s) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(s) : null; };
    const main = () => q(".wv-pp-main[data-wv-pp-record]");
    const top = () => q(".wv-pp-ptop"), left = () => q(".wv-pp-track-profile"), right = () => q(".wv-pp-overview");
    const row = () => q(".wv-pp-upane > .wv-pp-uhead");
    const R = (e) => e.getBoundingClientRect();
    const until = async (f, what, ms = 15000) => { let v; const ok = await wvT.waitFor(() => { try { v = f(); } catch (e) { v = null; } return v ? true : null; }, ms, 30); assert.isOk(ok, what); return v; };
    const frames = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => win.requestAnimationFrame(r)); };
    const L = (fact, value, source, status) => ({ fact, value, source, status, date: "2026-12-20" });
    const at = () => [left().scrollTop, right().scrollTop].map(Math.round);
    const ready = (id) => until(() => main() && main().getAttribute("data-wv-pp-record") === id && q(".wv-pp-uhead [data-wv-pp-part='all']") && q(".wv-pp-overview .wv-pp-wkbars") && q(".wv-pp-overview .wv-pp-wkblock"), "the page");
    const open = async (id) => { wv._wvPeopleTabOpen(win, { personID: id }); await ready(id); await frames(); };
    /** The scroll of `el` once it moves no more. */
    const rest = async (el) => { let y = -1, still = 0; for (let i = 0; i < 200 && still < 6; i++) { await frames(1); still = el.scrollTop === y ? still + 1 : 0; y = el.scrollTop; } return y; };
    const pointer = (x, y) => { const u = win.windowUtils; if (typeof u.sendMouseEvent === "function") u.sendMouseEvent("mousemove", x, y, 0, 0, 0); else win.synthesizeMouseEvent("mousemove", x, y, { button: 0, clickCount: 0 }); };
    /** Turns of the wheel over the middle of `el`. */
    const wheel = async (el, dy, n = 1) => {
        const r = R(el), u = win.windowUtils, x = r.left + r.width / 2, y = r.top + r.height / 2;
        // The pointer goes there first, as a hand does: until it moves, Gecko gives the wheel to the column it last turned in.
        pointer(x, y);
        await frames(1);
        for (let i = 0; i < n; i++) { u.sendWheelEvent(x, y, 0, dy, 0, win.WheelEvent.DOM_DELTA_PIXEL, 0, 0, 0, 0); await frames(2); }
        await rest(left()); await rest(right());
    };
    const put = async (l, r) => { left().scrollTop = l; right().scrollTop = r; await frames(); assert.deepEqual(at(), [l, r], "fixture: both scrolled"); };
    const kept = async (want, what) => { await wvT.waitFor(() => (String(at()) === String(want) ? true : null), 2000, 30); assert.deepEqual(at(), want, what); };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleUtabSet", "_wvPeopleTabOpen", "_wvPeopleTabRender", "_wvPeopleSplitFoldSet", "_wvPeopleSplitShow", "_wvPeopleCardsFoldSet", "_wvPeopleCacheWrite", "_wvPeoplePageEdit",
            "_wvPeopleSourcesOpen", "_wvPeopleSourcesClose", "_wvPeopleIdLinesReveal", "_wvPpDecideGo", "_wvPeoplePsplitSet", "_wvPeoplePsplitShow"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        for (const k of PREFS) Services.prefs.clearUserPref(PRE + k);
        Zotero.Prefs.set("weavero.people.psplit", 640);
        unroom = await wvT.room(win, 1720, 1000);
        const made = [];
        for (const [last, first] of [["Tarnbrook", "Isolde"], ["Quillfeather", "Bram"]]) {
            const p = await wv._wvPeopleCreate(last, first);
            p.check = false;
            p.lines.push(L("position", "Professor", "orcid", "confirmed"), L("institution", "Imaginary Institute of Flows", "orcid", "confirmed"), L("institution", "University of Nowhere", "scholar", "suggested"),
                L("phd.year", "1992", "orcid", "confirmed"), L("phd.year", "1993", "wikidata", "suggested"), ...Array.from({ length: 18 }, (_x, i) => L("web", "https://page" + i + ".example/", "me", "chosen")));
            p.custom = Array.from({ length: 24 }, (_x, i) => ({ id: "f" + i, label: "Field " + (i + 1), value: "Value " + (i + 1) }));
            await wv._wvPeopleSave([p]);
            const works = Array.from({ length: 90 }, (_x, i) => ({ id: "W66" + made.length + (100 + i), doi: "10.5555/wv-cols-" + made.length + "-" + i, title: "WV-TEST cols paper " + (i + 1), year: 2025 - i % 24, venue: "Journal of Imaginary Flows " + (1 + i % 31),
                authors: [first + " " + last, "Iris Bellamy" + String.fromCharCode(97 + i % 26), "Ngozi Okafor"], nAuthors: 3, type: "journalArticle", volume: "", issue: "", pages: "", cited: i }));
            await wv._wvPeopleCacheWrite(p.id, { v: 1, date: "2026-12-23T07:00:00.000Z", raw: {}, worksCount: works.length, works });
            made.push(p);
        }
        [rec, other] = made;
        // Both columns longer than their place, whatever the screen: the line over the Publications goes up until they are.
        await open(rec.id);
        const over = () => Math.min(...[left(), right()].map((e) => e.scrollHeight - (R(top()).bottom - R(e).top)));
        for (const v of [640, 690, 730, 770, 810, 850]) {   // the share of the Publications
            Zotero.Prefs.set("weavero.people.psplit", v);
            wv._wvPeoplePsplitShow(main(), v);
            await frames(6);
            if (over() >= 130) break;
        }
    });

    beforeEach(async function () {
        wvT.pageWidth(win, 0);
        wv._wvPeopleSplitFoldSet(win, false); wv._wvPeoplePsplitSet(win, ""); wv._wvPeopleCardsFoldSet(win, new Set());
        await open(rec.id);
        wv._wvPeopleUtabSet(win, "overview");
        await frames();
        for (const e of [top(), left(), right()]) e.scrollTop = 0;
        await frames();
    });

    after(async function () {
        // Away: what the next file draws would lie under it, hovered.
        try { pointer(0, 0); } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); wvT.pageWidth(win, 0); wv._wvPeopleCardsFoldSet(win, new Set()); wv._wvPeopleTabClose(win); } catch (e) {}
        for (const p of [rec, other]) try { if (p) await wv._wvPeopleRemove(p.id); } catch (e) {}
        for (const k of PREFS) Services.prefs.clearUserPref(PRE + k);
        try { if (unroom) await unroom(); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    const longs = () => { for (const [k, e] of /** @type {Array<[string, any]>} */ ([["left", left()], ["right", right()]])) assert.isAbove(e.scrollHeight - e.clientHeight, 80, "fixture: the " + k + " column is longer than its place: " + e.scrollHeight + " in " + e.clientHeight); };

    it("the wheel moves the column under the pointer, to its end and past it, the other not at all; the header, the tabs and the Publications stay", async function () {
        longs();
        const fixed = () => [q(".wv-pp-head"), row(), q(".wv-pp-bpane"), q(".wv-pp-main > .wv-split")].map((e) => Math.round(R(e).top * 10) / 10), was = fixed();
        for (const [el, not, what] of /** @type {Array<[() => any, () => any, string]>} */ ([[left, right, "left"], [right, left, "right"]])) {
            await wheel(el(), 60);
            assert.isAbove(el().scrollTop, 5, what + ": it scrolls");
            assert.strictEqual(not().scrollTop, 0, what + ": the other stays");
            await wheel(el(), 400, 12);
            assert.closeTo(el().scrollTop, el().scrollHeight - el().clientHeight, 1, what + ": to its end");
            await wheel(el(), 400, 3);
            assert.strictEqual(not().scrollTop, 0, what + ": past its end, the other stays");
            assert.deepEqual([top().scrollTop, main().scrollTop], [0, 0], what + ": nothing around them scrolls");
            assert.deepEqual(fixed(), was, what + ": what is around them stays");
            // The end of a column is in view, over the control of the line below.
            const last = Array.from(el().querySelectorAll("*")).filter((e) => e.getClientRects().length && !e.closest(".wv-pp-wkscroll")).reduce((y, e) => Math.max(y, R(e).bottom), 0);
            assert.isAtMost(last, R(q(".wv-pp-pctl")).top + 1, what + ": its last line over the line's control");
            el().scrollTop = 0;
            await frames();
        }
        // What passes under the row of tabs is not met on it.
        right().scrollTop = 80;
        await frames();
        const r = R(row());
        for (const y of [r.top + 4, r.bottom - 5]) { const e = doc.elementFromPoint(r.left + r.width * 0.45, y); assert.isFalse(!!e && !!e.closest(".wv-pp-overview"), "at " + y); }
    });

    it("a bar only where there is something to scroll, and no width changed by it; the right column's end is its row's", async function () {
        const w = () => [left().clientWidth, right().clientWidth, R(q("[data-wv-pp-sec='facts']")).width, R(q(".wv-pp-overview > *")).width].map(Math.round), long = w();
        longs();
        assert.closeTo(R(q(".wv-pp-overview > *")).right, R(row()).right, 1, "the Overview is as wide as the row over it");
        const html = (h) => { const d = doc.createElementNS("http://www.w3.org/1999/xhtml", "div"); d.style.height = h + "px"; return d; };
        // Everything in both columns out, then something longer than them.
        const hide = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
        hide.textContent = "[data-wv-pp-sec='facts'] > :not(.wv-pp-sectitle), [data-wv-pp-sec='ids'], .wv-pp-col > .wv-pp-sec:not([data-wv-pp-sec='facts']), .wv-pp-overview .wv-pp-wkblock { display: none !important; }";
        doc.documentElement.appendChild(hide);
        try {
            await frames();
            for (const [k, e] of /** @type {Array<[string, any]>} */ ([["left", left()], ["right", right()]])) assert.isAtMost(e.scrollHeight, e.clientHeight, k + ": nothing to scroll");
            assert.deepEqual(w(), long, "as wide without its bar");
            const a = left().appendChild(html(1500)), b = right().appendChild(html(1500));
            await frames();
            assert.deepEqual(w(), long, "and with it again");
            a.remove(); b.remove();
        }
        finally { hide.remove(); }
        assert.isAtMost(main().scrollWidth, main().clientWidth, "nothing past the page's width");
    });

    it("each column keeps its place: another tab and back, a fold, the line between them, the left column hidden and shown, a drawing, the edit mode, the Data Sources page", async function () {
        longs();
        const want = [50, 40];
        await put(...want);
        for (const t of ["notes", "disagree", "overview"]) { wv._wvPeopleUtabSet(win, t); await frames(); assert.strictEqual(Math.round(left().scrollTop), want[0], t + ": the left column"); }
        await kept(want, "back on the Overview");
        wv._wvPeopleSplitShow(q(".wv-pp-tracks"), 420); await frames();
        await kept(want, "the line between them moved");
        wv._wvPeopleSplitFoldSet(win, true); await frames();
        assert.strictEqual(Math.round(right().scrollTop), want[1], "the left column hidden: the right one");
        wv._wvPeopleSplitFoldSet(win, false); await frames();
        await kept(want, "and shown again");
        wv._wvPeoplePsplitSet(win, "max"); await frames();
        wv._wvPeoplePsplitSet(win, ""); await frames();
        await kept(want, "the whole part folded away and back");
        wv._wvPeopleTabRender(win); await ready(rec.id);
        await kept(want, "drawn again");
        wv._wvPeopleUtabSet(win, "notes"); await frames();
        wv._wvPeopleTabRender(win); await until(() => row(), "drawn again on the Notes"); await frames();
        wv._wvPeopleUtabSet(win, "overview"); await ready(rec.id);
        await kept(want, "drawn again on another tab");
        await wv._wvPeoplePageEdit(win, true);
        await until(() => main().getAttribute("data-wv-pp-mode") === "edit", "the edit mode");
        await wv._wvPeoplePageEdit(win, false, "done"); await ready(rec.id);
        await kept(want, "after the edit mode");
        wv._wvPeopleSourcesOpen(win, rec.id); await until(() => q(".wv-pp-dsbody"), "the Data Sources page");
        wv._wvPeopleSourcesClose(win); await ready(rec.id);
        await kept(want, "after the Data Sources page");
        // A section folded: its head under the pointer, the other column still.
        const h = q("[data-wv-pp-sec='facts'] [data-wv-pp-cardhead], [data-wv-pp-sec='facts'][data-wv-pp-cardhead], [data-wv-pp-sec='facts'] > .wv-pp-sectitle"), y = R(h).top;
        h.click(); await frames();
        assert.closeTo(R(q("[data-wv-pp-sec='facts'] > .wv-pp-sectitle")).top, y, 0.6, "the head where it was");
        assert.strictEqual(Math.round(right().scrollTop), want[1], "the other column too");
        q("[data-wv-pp-sec='facts'] > .wv-pp-sectitle").click(); await frames();
    });

    it("another researcher from the top, and the same one opened again from the list", async function () {
        await put(50, 40);
        await open(other.id);
        await frames(6);
        assert.deepEqual(at(), [0, 0], "the other one's page");
        await put(30, 20);
        q("[data-wv-pp-act='back']").click();
        await until(() => !main(), "the list");
        await open(other.id);
        await frames(6);
        assert.deepEqual(at(), [0, 0], "opened again");
    });

    it("the keyboard: Page Down and Page Up move the column it is in, not the other", async function () {
        longs();
        for (const [el, not, sel, what] of /** @type {Array<[() => any, () => any, string, string]>} */ ([[left, right, "[data-wv-pp-sec='ids'] [tabindex='0'], .wv-pp-track-profile [data-wv-pp-cardhead]", "left"], [right, left, ".wv-pp-overview [data-wv-pp-cardhead]", "right"]])) {
            const f = q(sel);
            assert.isOk(f && el().contains(f), "fixture: a stop of the keyboard in the " + what + " column");
            f.focus({ preventScroll: true });
            assert.strictEqual(doc.activeElement, f, what + ": it has the keyboard");
            wvT.realKey(win, "PageDown");
            assert.isAbove(await rest(el()), 20, what + ": Page Down");
            assert.strictEqual(not().scrollTop, 0, what + ": not the other");
            wvT.realKey(win, "PageUp");
            assert.strictEqual(await rest(el()), 0, what + ": Page Up");
        }
    });

    it("the jumps land in view: a fact in Sources disagree, the Identifiers from the end of the column; the other column stays", async function () {
        const inside = (e, box) => { const a = R(e), b = R(box); return a.top >= b.top - 1 && a.bottom <= b.bottom + 1; };
        left().scrollTop = 60;
        await frames();
        wv._wvPeopleUtabSet(win, "disagree");
        await frames();
        wv._wvPpDecideGo(win, "phd.year", false);
        await frames();
        assert.isTrue(inside(q(".wv-pp-decide [data-wv-pp-decide='phd.year']"), q(".wv-pp-decide")), "the fact");
        assert.strictEqual(Math.round(left().scrollTop), 60, "the left column stays");
        wv._wvPeopleUtabSet(win, "overview");
        await put(left().scrollHeight - left().clientHeight, 40);
        wv._wvPeopleIdLinesReveal(win);
        await rest(left());
        const s = R(q("[data-wv-pp-sec='ids']")), b = R(left());
        assert.isTrue(s.bottom > b.top + 20 && s.top < b.bottom - 20, "the Identifiers");
        assert.strictEqual(Math.round(right().scrollTop), 40, "the right column stays");
    });

    it("in one column, and on the You page: one scroll, as before", async function () {
        const one = (what) => {
            assert.strictEqual(win.getComputedStyle(top()).overflowY, "auto", what);
            assert.isAbove(top().scrollHeight - top().clientHeight, 80, what + ": it scrolls");
            for (const e of [left(), right()]) assert.strictEqual(win.getComputedStyle(e).overflowY, "visible", what + ": no scroll inside");
        };
        wvT.pageWidth(win, 780);
        await frames();
        one("one column");
        top().scrollTop = 90;
        await frames();
        wv._wvPeopleUtabSet(win, "notes"); await frames();
        wv._wvPeopleUtabSet(win, "overview"); await frames();
        assert.closeTo(top().scrollTop, 90, 1, "its place kept");
        wvT.pageWidth(win, 0);
        await frames();
        rec.self = true;
        try {
            wv._wvPeopleTabRender(win); await ready(rec.id);
            assert.isOk(q(".wv-pp-ptop > [data-wv-pp-sec='citing']"), "fixture: what lies under both columns");
            one("the You page");
        }
        finally { delete rec.self; wv._wvPeopleTabRender(win); await ready(rec.id); }
    });

    // Pictures: only when WV_TEST_OUT names a folder (.claude/rules/tests.md), at twice the size, as
    // <WV_TEST_OUT>/colscroll/<wide|narrow>-<top|left|right|both>-<light|dark>.png.
    it("pictures: wide and in one column, each column scrolled, light and dark (only with WV_TEST_OUT)", async function () {
        const out = Services.env.exists("WV_TEST_OUT") ? Services.env.get("WV_TEST_OUT") : "";
        if (!out) return;
        pointer(0, 0);
        const dir = PathUtils.join(out, "colscroll");
        await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
        const shot = async (name, px) => {
            for (const [dark, tone] of [[0, "light"], [1, "dark"]]) {
                Services.prefs.setIntPref(DARK, Number(dark));
                await wvT.sleep(400);   // fixed-wait: the theme's repaint.
                const r = R(main());
                assert.closeTo(r.width, px || r.width, 2, name + ": the page's width");
                const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, R(q(".wv-pp-bpane")).top - r.top + 150)), 2, "white");
                const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                await IOUtils.write(PathUtils.join(dir, name + "-" + tone + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        };
        for (const [name, l, r] of /** @type {Array<[string, number, number]>} */ ([["top", 0, 0], ["left", 120, 0], ["right", 0, 90], ["both", 200, 60]])) { await put(l, r); await shot("wide-" + name, 0); }
        await put(120, 0);
        wv._wvPeopleUtabSet(win, "disagree"); await frames();
        await shot("wide-disagree", 0);
        wv._wvPeopleUtabSet(win, "overview");
        wvT.pageWidth(win, 780); await frames();
        for (const [name, y] of /** @type {Array<[string, number]>} */ ([["top", 0], ["scrolled", 160]])) { top().scrollTop = y; await frames(); await shot("narrow-" + name, 780); }
        Services.prefs.clearUserPref(DARK);
        wvT.pageWidth(win, 0);
    });
});
