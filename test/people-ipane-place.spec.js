/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// The item pane of a researcher's Publications (paperinfo141f; src/modules/people-ipane.ts, people-ipform.ts):
//   - from the line over the lower part of the page to its end, beside the tabs' row (MJT 2026-12-23 21:44: "2: up to the
//     line"), with the Publications shown and beside the list only; another tab has the whole width;
//   - what stood there, Google Scholar's and Semantic Scholar's figures, is at the left after OpenAlex's, in the same form;
//   - "Do not forget the collapse / expand button, same as in the library pane" (MJT 21:47): Zotero's toggle over the icons.
// Invented people and works; nothing is asked of the internet.

describe("Weavero — Researchers: the item pane up to the line, its icons and the figures beside OpenAlex's", function () {
    this.timeout(120000);
    let wv, win, rec, size;
    const SHUT = "weavero.people.ipaneShut", STATE = "weavero.people.psplit.state", GS = "wvPlaceAAAAJ", launched = [];
    const N = 30, W = (i) => "W88171" + (100 + i);
    const q = (s) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(s) : null; };
    const sec = () => q("[data-wv-pp-sec='works']");
    const ip = (S = sec()) => S.querySelector(".wv-pp-ip");
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const R = (el) => el.getBoundingClientRect();
    const plain = (s) => String(s || "").replace(/[\u2068\u2069]/g, "").replace(/\s+/g, " ").trim();
    const toggle = (S = sec()) => S.querySelector("[data-wv-pp-ip-act='toggle-pane']");
    const icons = () => Array.from(ip().querySelectorAll(".wv-pp-ip-nav > [data-wv-ip-nav]"));
    const probe = () => wv._wvPeopleWtProbe(win);
    const until = (fn, what) => wvT.waitFor(() => (fn() ? true : null), 10000, 30).then((v) => assert.isOk(v, what));
    const frames = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => win.requestAnimationFrame(r)); };
    const pick = async (i) => {
        const el = win.document.getElementById("wv-pp-wtbl-row-" + i);
        for (const t of ["mousedown", "mouseup"]) el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, button: 0, view: win }));
        await until(() => ip().querySelector("collapsible-section"), "a publication in the pane");
        await frames();
    };
    const open = async () => {
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        await until(() => sec() && ip() && sec().querySelector(".wv-pp-wtable .row") && probe().ids.length === N && !wv._wvPpRenderPending, "the page");
        await frames();
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeoplePsplitSet", "_wvPeoplePtabSet", "_wvPpPopOpen", "_launchURL"]) wvT.method(m);
        win = Zotero.getMainWindow();
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1500, 1000);
        wv._launchURL = (u) => { launched.push(u); };
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Placer", "Pia", { followed: true });
        rec.check = false;
        rec.lines.push({ fact: "openalex", value: "A8817100001", status: "chosen", source: "manual", date: "2026-12-22" }, { fact: "scholar", value: GS, status: "chosen", source: "manual", date: "2026-12-22" });
        await wv._wvPeopleSave([rec]);
        const works = Array.from({ length: N }, (_, i) => ({ id: W(i), doi: "10.5555/wv-place-" + i, title: "WV-TEST place " + i, year: 2025 - i, venue: "WV-TEST Journal", authors: ["Pia Placer"], nAuthors: 1, type: "journalArticle", volume: "1", issue: "", pages: String(i), cited: i, abstract: "An invented abstract. ".repeat(20) }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-22T07:00:00.000Z", works, worksCount: N,
            raw: { openalex: { A8817100001: { id: "https://openalex.org/A8817100001", works_count: N, cited_by_count: 7204, summary_stats: { h_index: 38, i10_index: 84 } } } },
            scholar: { user: GS, h: 41, i10: 97, cites: 8120, date: "2026-12-21" }, s2: { h: 36, cites: 6900, date: "2026-12-20", url: "https://www.semanticscholar.org/author/88171" } });
        await open();
    });

    afterEach(async function () {
        launched.length = 0;
        wv._wvPeoplePsplitSet(win, "");
        if (Zotero.Prefs.get(SHUT)) wvT.method("_wvPpIfShut").call(wv, win, false);
        Zotero.Prefs.clear(STATE);
        Zotero.Prefs.clear(SHUT);
        const w = wv._wvPpPopOf(win);
        if (w) wv._wvPpPopClose(win);
        const v = wv._wvPeopleViewOf(win);
        if (v) { v.ptab = null; v.wsel = null; }
        wv._wvPeopleRenderAll();
        await open();
    });

    after(async function () {
        delete wv._launchURL;
        for (const p of [SHUT, STATE, "weavero.people.pubsWindow"]) Zotero.Prefs.clear(p);
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (rec) await wv._wvPeopleRemove(rec.id);
        win.resizeTo(...size);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("from the line to the page's end, flush at the right; the tabs' row and its window button end before it", async function () {
        for (const some of [false, true]) {
            if (some) await pick(2);
            const S = R(sec()), P = R(ip()), at = some ? "a publication" : "nothing selected";
            assert.closeTo(P.top, S.top, 1, at + ": from the line");
            assert.closeTo(P.bottom, S.bottom, 1, at + ": to the end");
            assert.closeTo(P.right, S.right, 1, at + ": flush");
            const nav = R(ip().querySelector(".wv-pp-ip-nav"));
            assert.closeTo(nav.top, P.top, 1, at + ": its icons too");
            assert.closeTo(nav.bottom, P.bottom, 1);
            const head = sec().querySelector(".wv-pp-sectitle"), btn = head.querySelector(".wv-pp-popbtn");
            assert.isAtMost(R(btn).right, P.left, at + ": the window button at the left of the pane");
            assert.isAtLeast(R(btn).right, P.left - 40, at + ": at the end of its row");
            const hit = win.document.elementFromPoint(R(btn).left + R(btn).width / 2, R(btn).top + R(btn).height / 2);
            assert.isTrue(btn.contains(hit), at + ": the button can be clicked");
            const table = R(sec().querySelector(".wv-pp-wtable"));
            assert.isAtLeast(table.top, R(head).bottom, at + ": the list under the tabs");
            assert.isAtMost(table.right, P.left - 13, at + ": beside the pane");
        }
    });

    it("the control on the line keeps clear of the pane", async function () {
        await pick(1);
        const c = R(sec().closest(".wv-pp-main").querySelector(":scope > .wv-pp-pctl")), P = R(ip());
        assert.isAbove(c.width, 0, "fixture: the control is there");
        assert.isAtMost(c.right, P.left, "at the left of the pane");
    });

    it("folded, or under another tab, it is not there, and the tabs' row has the whole width", async function () {
        await pick(1);
        const right = () => R(sec().querySelector(".wv-pp-sectitle")).right, whole = R(sec()).right;
        const beside = right();
        for (const tab of ["tree", "grants"]) {
            wv._wvPeoplePtabSet(win, tab);
            await frames();
            assert.equal(sec().getAttribute("data-wv-pp-ptab"), tab, "fixture");
            assert.isFalse(seen(ip()), tab + ": no pane");
            assert.isAbove(right(), beside + 200, tab);
            assert.isAtLeast(right(), whole - 30, tab);
            wv._wvPeoplePtabSet(win, "works");
            await frames();
            assert.isTrue(seen(ip()), "back from " + tab);
        }
        // A tab yet to come.
        sec().setAttribute("data-wv-pp-ptab", "wv-test-other");
        assert.isAtLeast(right(), whole - 30, "any other tab");
        sec().setAttribute("data-wv-pp-ptab", "works");
        wv._wvPeoplePsplitSet(win, "fold");
        await frames();
        assert.isAtLeast(right(), whole - 30, "folded");
    });

    it("the publications in their own window: the same place", async function () {
        const w = wv._wvPpPopOpen(win);
        await until(() => w._wvPpPopReady && w.document.querySelector(".wv-pp-wtable .row"), "the window");
        w.resizeTo(1200, 800);
        await until(() => w.innerWidth > 1000, "its width");
        await wvT.sleep(300);   // fixed-wait: the window's container queries.
        const S = w.document.querySelector("[data-wv-pp-sec='works']"), P = R(ip(S));
        assert.closeTo(P.top, R(S).top, 1);
        assert.closeTo(P.bottom, w.innerHeight, 1.5);
        assert.closeTo(P.right, w.innerWidth, 1.5);
        assert.isTrue(seen(toggle(S)));
    });

    it("Google Scholar's and Semantic Scholar's figures: at the left after OpenAlex's, the numbers over their names, the source and its date; the tooltip, a click and Enter as before", function () {
        const info = sec().querySelector(".wv-pp-winfo"), groups = Array.from(info.querySelectorAll(".wv-pp-stats"));
        assert.lengthOf(groups, 3);
        const [oa, a, b] = groups, gs = [a, b].find((x) => x.hasAttribute("data-wv-pp-gs")), s2 = [a, b].find((x) => x.hasAttribute("data-wv-pp-s2"));
        assert.isOk(gs && s2, "OpenAlex's first");
        const nums = (g) => Array.from(g.querySelectorAll(".wv-pp-stat-v")).map((x) => plain(x.textContent));
        assert.deepEqual(nums(oa), ["38", "84", "7,204"]);
        assert.deepEqual(nums(gs), ["41", "97", "8,120"]);
        assert.deepEqual(nums(s2), ["36", "6,900"], "it gives no i10-index");
        assert.match(plain(gs.querySelector(".wv-pp-stat-src").textContent), /Google Scholar ?· ?2026-12-21$/);
        assert.match(plain(s2.querySelector(".wv-pp-stat-src").textContent), /Semantic Scholar ?· ?2026-12-20$/);
        for (const g of [gs, s2]) {
            assert.strictEqual(win.getComputedStyle(g.querySelector(".wv-pp-stat-v")).fontSize, win.getComputedStyle(oa.querySelector(".wv-pp-stat-v")).fontSize, "the same form");
            assert.isAtMost(R(g).right, R(ip()).left, "in the list's column");
            const first = g.querySelector(".wv-pp-stat-v");
            assert.isBelow(R(first).top, R(first.nextElementSibling).top, "a number over its name");
            assert.strictEqual(g.getAttribute("role"), "link");
            assert.isOk(g.getAttribute("title"));
            assert.match(plain(g.getAttribute("aria-label")), /\d/);
            launched.length = 0;
            g.click();
            g.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            assert.lengthOf(launched, 2);
            assert.include(launched[0], g === gs ? GS : "author/88171");
        }
    });

    it("Zotero's toggle, first over the icons, its words: a click leaves the column of icons and gives the list the room; again, the pane is back", async function () {
        await pick(1);
        const nav = ip().querySelector(".wv-pp-ip-nav"), b = toggle(), wide = R(sec().querySelector(".wv-pp-wtable")).width;
        // Read before the click: the page may be drawn again after it, and this button is then in no page (its place reads 0; GitHub's Ubuntu, 2026-12-26).
        const at = R(b).left;
        assert.strictEqual(nav.firstElementChild, b);
        assert.strictEqual(nav.children[1].className, "wv-pp-ip-navline", "then the line");
        assert.isOk(b.getAttribute("title"));
        assert.strictEqual(b.getAttribute("aria-label"), b.getAttribute("title"));
        const [m] = await win.document.l10n.formatMessages([{ id: "toggle-item-pane" }]);
        assert.strictEqual(b.getAttribute("title"), m.attributes.find((a) => a.name === "tooltiptext").value, "Zotero's words");
        assert.lengthOf(sec().querySelectorAll("[data-wv-pp-ip-act='toggle-pane']"), 1, "one button for it");
        assert.strictEqual(b.getAttribute("aria-expanded"), "true");
        const lib = win.ZoteroPane.itemPane && win.ZoteroPane.itemPane.collapsed;
        b.click();
        await frames();
        assert.strictEqual(toggle().getAttribute("aria-expanded"), "false");
        assert.isFalse(seen(ip().querySelector(".wv-pp-ip-main")));
        assert.isAtMost(R(ip()).width, 40, "the icons alone");
        assert.closeTo(R(toggle()).left, at, 1, "the button where it was");
        assert.isTrue(icons().every(seen));
        assert.isAbove(R(sec().querySelector(".wv-pp-wtable")).width, wide + 200, "the list has the room");
        if (win.ZoteroPane.itemPane) assert.strictEqual(win.ZoteroPane.itemPane.collapsed, lib, "the library's pane as it was");
        // Kept for the next publication and the next draw of the page.
        await wvT.waitFor(() => (probe().sel === 1 ? true : null), 2000, 30);
        wv._wvPeopleRenderAll();
        await until(() => toggle() && !wv._wvPpRenderPending, "drawn again");
        await frames();
        assert.isFalse(seen(ip().querySelector(".wv-pp-ip-main")), "still collapsed");
        toggle().click();
        await frames();
        assert.isTrue(seen(ip().querySelector(".wv-pp-ip-main")));
        assert.closeTo(R(sec().querySelector(".wv-pp-wtable")).width, wide, 2);
    });

    it("collapsed or opened in one window, the pane follows in every other: a second main window's, the Publications window's (notefix141)", async function () {
        const was = Zotero.getMainWindows().slice(), told = [], real = wv._wvNtShown;
        const B = await wvT.openMainWindow();
        const shut = (S) => S.querySelector("[data-wv-pp-ip-act='toggle-pane']").getAttribute("aria-expanded") === "false" && !seen(S.querySelector(".wv-pp-ip > .wv-pp-ip-main"));
        const isOpen = (S) => S.querySelector("[data-wv-pp-ip-act='toggle-pane']").getAttribute("aria-expanded") === "true" && seen(S.querySelector(".wv-pp-ip > .wv-pp-ip-main"));
        const of = (w) => { const S = w && w.document.querySelector("[data-wv-pp-sec='works']"); return S && S.querySelector("[data-wv-pp-ip-act='toggle-pane']") && S.querySelector(".wv-pp-wtable .row") ? S : null; };
        wv._wvNtShown = function (w) { told.push(w); return real.apply(this, arguments); };
        try {
            B.resizeTo(1500, 1000);
            wv._wvPeopleTabOpen(B, { personID: rec.id });
            await until(() => of(B) && of(win) && isOpen(of(B)) && isOpen(of(win)) && !wv._wvPpRenderPending, "both pages, their panes open");
            for (const other of [() => B, () => wv._wvPpPopOf(B)]) {
                const w = other();
                toggle(of(win)).click();
                assert.isTrue(shut(of(win)), "collapsed where it was clicked");
                assert.isTrue(shut(of(w)), "and in the other window");
                told.length = 0;
                toggle(of(w)).click();
                assert.isTrue(isOpen(of(w)), "one click opens it there");
                assert.isTrue(isOpen(of(win)), "and here");
                assert.includeMembers(told, [w, win], "the notes of both are looked at");
                if (w !== B) break;
                await wv._wvPpPopOpen(B);
                await until(() => of(wv._wvPpPopOf(B)) && isOpen(of(wv._wvPpPopOf(B))), "the Publications window of the second");
            }
        }
        finally {
            wv._wvNtShown = real;
            try { if (wv._wvPpPopOf(B)) wv._wvPpPopOf(B).close(); } catch (e) {}
            try { wv._wvPeopleTabClose(B); } catch (e) {}
            await wvT.closeMainWindowsBut(was);
        }
    });

    it("collapsed, a click on a section's icon opens the pane at that section", async function () {
        await pick(1);
        toggle().click();
        await frames();
        ip().querySelector("[data-wv-ip-nav='abstract']").click();
        await frames();
        assert.isTrue(seen(ip().querySelector(".wv-pp-ip-main")));
        assert.strictEqual(toggle().getAttribute("aria-expanded"), "true");
        const s = ip().querySelector("collapsible-section[data-wv-ip-sec='abstract']"), body = ip().querySelector(".wv-pp-ip-body");
        assert.isTrue(s.hasAttribute("open"));
        assert.isBelow(R(s).top, R(body).bottom, "in view");
    });

    it("by the keyboard: Down and Up go from the toggle to the icons and back, Enter and Space press it; with nothing selected the icons are there, off", async function () {
        await until(() => ip().getAttribute("data-wv-pp-ip") === "none", "nothing selected");
        assert.isAbove(icons().length, 0);
        assert.isTrue(icons().every((x) => x.hasAttribute("disabled")));
        assert.isTrue(seen(toggle()));
        await pick(1);
        const key = (k) => win.document.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        toggle().focus();
        assert.strictEqual(win.document.activeElement, toggle(), "it takes the focus");
        assert.strictEqual(toggle().localName, "button", "a button: Enter and Space are its own");
        key("ArrowDown");
        assert.strictEqual(win.document.activeElement, icons()[0]);
        key("ArrowUp");
        assert.strictEqual(win.document.activeElement, toggle());
    });

    it("a narrow page: the pane under the list as before, whatever was collapsed; no toggle there", async function () {
        const m = q(".wv-pp-main[data-wv-pp-record]");
        wv._wvPpIfShut(win, true);
        try {
            m.style.flex = "none"; m.style.minWidth = "0"; m.style.maxWidth = m.style.width = "600px";
            await pick(1);
            await wvT.sleep(200);   // fixed-wait: the container queries.
            assert.isAtLeast(R(ip()).top, R(sec().querySelector(".wv-pp-wtable")).bottom - 1, "under the list");
            assert.isTrue(seen(ip().querySelector(".wv-pp-ip-main")));
            assert.isFalse(seen(toggle()));
            const icon = icons().find((x) => seen(x) && !x.hasAttribute("disabled"));
            assert.isOk(icon, "fixture: a section's icon");
            icon.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1, view: win }));
            assert.strictEqual(Zotero.Prefs.get(SHUT), 1, "an icon pressed here leaves it collapsed in a wide page");
        }
        finally { for (const k of ["flex", "minWidth", "maxWidth", "width"]) m.style[k] = ""; }
    });
});
