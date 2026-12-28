// @ts-nocheck
/* global describe, it, before, after, beforeEach, assert, Zotero, Services, wvT */

// The pane at the left of the academic family tree, and the two lines the page keeps of it (ltpane140, people-lt-pane.ts,
// people-lineage.ts _wvLtSummary). MJT 2026-12-22 16:23: "The mentors and trainees information would fit better as a left
// pane of the academic family tree, giving the most important information at a glance while navigating the tree"; 16:37:
// "Ok" to the pane beside the tree, with Mentors and the three latest Trainees at the end of the page's Facts. Every name
// here is invented; no Academic Family Tree file is read.
describe("Weavero — People: the family tree's left pane, and the mentors and trainees in the page's Facts", function () {
    this.timeout(120000);
    const STATE = "weavero.people.ltPane", WIDTH = "weavero.people.ltPaneW";
    let wv, lib, win, doc, saved, size;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (s) => { const r = root(); return r ? r.querySelector(s) : null; };
    const qa = (s) => { const r = root(); return r ? Array.from(r.querySelectorAll(s)) : []; };
    const seen = (el) => !!el && el.getClientRects().length > 0;
    const T = ".wv-pp-treepane ";
    const pane = () => q(T + ".wv-pp-lt-pane");
    const focusKey = () => { const v = q(T + ".wv-pp-lt-view"); return v && v.getAttribute("data-wv-lt-focus"); };
    const names = (dir) => qa(T + "[data-wv-lt-group='" + dir + "'] .wv-pp-lt-prow").map((r) => r.querySelector(".wv-pp-lt-pwho").textContent);
    const rowOf = (name) => qa(T + ".wv-pp-lt-prow").find((r) => r.querySelector(".wv-pp-lt-pwho").textContent === name);
    const toggle = () => q(".wv-pp-bpane [data-wv-lt-act='pane']");   // on the tabs' line (taboneline150)
    const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    const facts = () => q("[data-wv-pp-sec='facts'] > .wv-pp-facts");
    const chips = (dir) => qa("[data-wv-pp-sec='facts'] [data-wv-lt-sum='" + dir + "'] .wv-pp-lt-chip").map((c) => c.querySelector(".wv-pp-coname").textContent);
    const open = async (id) => {
        wv._wvPeopleTabOpen(win, { personID: id });
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + id + "'] .wv-pp-bpane") ? true : null), 15000, 50), "the page of " + id);
    };
    const tree = async (id) => {
        await open(id);
        wv._wvPeoplePtabSet(win, "tree");
        assert.isOk(await wvT.waitFor(() => (seen(q(T + ".wv-pp-lt-view")) ? true : null), 10000, 50), "the tree");
        // The page keeps where a case before went in its tree.
        wv._wvLtHome(win);
        assert.strictEqual(focusKey(), "r:" + id, "the tree of " + id);
    };
    const rec = (id, last, first, lines) => { const r = lib.wvPpNewRecord(id, last, first); r.lines = lines || []; r.followed = true; r.check = false; return r; };
    const L = (fact, value, years, source) => Object.assign({ fact, value, source: source || "orcid", date: "2026-12-20", status: "confirmed" }, years ? { years } : null);
    const YOUNG = [["Brandvold, Teo", "2010"], ["Tasker-Umi, Wen", "2011"], ["Idowu-Hale, Bram", "2014"], ["Castellane, Sanna", "2016"], ["Ferro-Lind, Jonas", "2017"], ["Nakamori-Westerbrook, Priyadarshini", "2018"], ["Solvang-Reyes, Ida", "2023"], ["Vexley, Omar", "2024"]];

    before(async function () {
        wv = wvT.plugin(); lib = wvT.lib();
        for (const m of ["_wvPeoplePtabSet", "_wvLtSummary", "_wvLtGo", "_wvLtMove", "_wvLtOpenWindow", "_wvLtDestroy", "_wvPeopleTabOpen", "_wvPeopleTabClose"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1700, 1000);
        await wv._wvPeopleLoad();
        const db = wv._wvPeopleDB;
        saved = db.people.slice();
        db.people.length = 0;
        db.people.push(
            rec("p-lp-1", "Marstrand", "Elin", [L("institution", "Institute for Quiet Fluids"), L("phd.year", "2001"), L("link.advisor", "Ansel Orr", "2001", "wikidata"), ...YOUNG.map(([n, y]) => L("link.student", n, y))]),
            rec("p-lp-2", "Orr", "Ansel", [L("institution", "University of Port Aldren"), L("phd.year", "1974"), L("link.advisor", "Berta Quillon", "1974"), L("link.student", "Pelle Ostrander", "1992", "thesesfr"), L("link.student", "Dario Fenwick-Lund", "2004", "thesesfr")]),
            rec("p-lp-3", "Osk", "Mirelle", [L("link.advisor", "Elin Marstrand", "2006")]),
            rec("p-lp-4", "Quillfeather", "Hana", [L("link.advisor", "Elin Marstrand", "2012")]),
            rec("p-lp-5", "Abernathy-Voss", "Luc", [L("link.advisor", "Elin Marstrand", "2020")]),
            rec("p-lp-6", "Nobodyknown", "Zed", [L("institution", "Nowhere")]),
            rec("p-lp-7", "Fourfold", "Ada", ["2001", "2002", "2003", "2004"].map((y, i) => L("link.student", "Trainee " + "ABCD"[i], y))),
            rec("p-lp-8", "Twomentor", "Ivo", [L("link.advisor", "Corin Vane-Ashby", "1998"), L("link.advisor", "Edda Lornquist", "1999")]));
    });
    beforeEach(function () {
        for (const p of [STATE, WIDTH]) try { Zotero.Prefs.clear(p); } catch (e) {}
    });
    after(async function () {
        for (const p of [STATE, WIDTH]) try { Zotero.Prefs.clear(p); } catch (e) {}
        try { wv._wvLtDestroy(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        if (saved) { const db = wv._wvPeopleDB; db.people.length = 0; db.people.push(...saved); }
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
    });

    it("the page's Facts end with the mentors and the three LATEST trainees, the rest behind \"+8 earlier\"; no card of their own; nobody known: no line; never a \"+1\"", async function () {
        await open("p-lp-1");
        assert.isOk(await wvT.waitFor(() => (chips("down").length ? true : null), 10000, 50), "the lines");
        assert.deepEqual(chips("up"), ["Orr, Ansel"]);
        assert.deepEqual(chips("down"), ["Vexley, Omar", "Solvang-Reyes, Ida", "Abernathy-Voss, Luc"], "2024, 2023, 2020");
        assert.strictEqual(q("[data-wv-lt-sum='down'] .wv-pp-lt-summore").textContent, "+8 earlier");
        assert.isNull(q(".wv-pp-sec[data-wv-pp-sec='family']"), "no card");
        const labels = Array.from(facts().querySelectorAll(".wv-pp-flabel")).map((e) => e.textContent);
        assert.deepEqual(labels.slice(-2), ["Mentors", "Trainees"], "the last two lines: " + labels.join());
        const xs = Array.from(facts().querySelectorAll(".wv-pp-flabel")).map((e) => Math.round(e.getBoundingClientRect().left));
        assert.strictEqual(new Set(xs).size, 1, "in the Facts' own columns");
        await open("p-lp-7");
        assert.isOk(await wvT.waitFor(() => (chips("down").length ? true : null), 10000, 50));
        assert.deepEqual(chips("down"), ["Trainee D", "Trainee C", "Trainee B", "Trainee A"].map((n) => n.split(" ").reverse().join(", ")), "four: all of them");
        assert.isNull(q("[data-wv-lt-sum='down'] .wv-pp-lt-summore"));
        await open("p-lp-6");
        assert.isOk(facts(), "the facts");
        assert.isNull(q("[data-wv-pp-sec='family']"), "nobody: no line");
    });

    it("\"+8 earlier\" shows the tree's tab with its pane open, folded or not until then; that is not a choice to remember", async function () {
        Zotero.Prefs.set(STATE, "fold");
        await tree("p-lp-1");
        assert.isFalse(seen(pane()), "folded, as chosen");
        wv._wvPeoplePtabSet(win, "works");
        q("[data-wv-lt-sum='down'] .wv-pp-lt-summore").click();
        assert.isOk(await wvT.waitFor(() => (seen(pane()) ? true : null), 5000, 50), "the pane, open");
        assert.lengthOf(names("down"), 11, "every name");
        assert.strictEqual(Zotero.Prefs.get(STATE), "fold", "the choice as it was");
        toggle().doCommand();
        toggle().doCommand();
        assert.strictEqual(Zotero.Prefs.get(STATE), "open", "the button's is one");
    });

    it("the person in the middle, the mentors, every trainee in the tree's order with their kind and year, how many are in Researchers", async function () {
        await tree("p-lp-1");
        assert.isTrue(seen(pane()), "open");
        assert.strictEqual(q(T + ".wv-pp-lt-pname").textContent, "Marstrand, Elin");
        assert.strictEqual(q(T + ".wv-pp-lt-psub").textContent, "Institute for Quiet Fluids · PhD 2001");
        assert.isNull(q(T + ".wv-pp-lt-phead .wv-pp-lt-open"), "their page is this one");
        assert.deepEqual(names("up"), ["Orr, Ansel"]);
        const down = names("down");
        assert.lengthOf(down, 11);
        const cards = qa(T + ".wv-pp-lt-card[data-level='1']").sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((c) => c.getAttribute("data-wv-lt-key"));
        assert.isAbove(cards.length, 3);
        assert.deepEqual(qa(T + "[data-wv-lt-group='down'] .wv-pp-lt-prow").map((r) => r.getAttribute("data-wv-lt-key")).slice(0, cards.length), cards, "the cards' order");
        assert.strictEqual(q(T + "[data-wv-lt-group='down'] .wv-pp-lt-pcount").textContent, "11");
        assert.strictEqual(q(T + "[data-wv-lt-group='down'] .wv-pp-lt-pend").textContent, "3 in Researchers");
        assert.strictEqual(rowOf("Osk, Mirelle").querySelector(".wv-pp-lt-pkind").textContent, "PhD 2006");
        for (const k of qa(T + ".wv-pp-lt-pkind")) assert.isAtMost(k.scrollWidth, k.clientWidth + 1, "its years whole, whatever the name: " + k.parentElement.textContent);
        assert.isOk(rowOf("Osk, Mirelle").querySelector(".wv-pp-avatar"), "an avatar: in Researchers");
        assert.isOk(rowOf("Vexley, Omar").querySelector(".wv-pp-lt-pring"), "a ring: a name only");
        assert.include(rowOf("Orr, Ansel").getAttribute("title"), "From: Wikidata, read on 2026-12-20", "its source in the tooltip");
        // The pane beside the tree, neither wider than the section.
        const p = pane().getBoundingClientRect(), v = q(T + ".wv-pp-lt-view").getBoundingClientRect(), s = q(".wv-pp-treepane").getBoundingClientRect();
        assert.closeTo(p.width, 260, 1);
        assert.isAtMost(p.right, v.left);
        assert.isAtMost(v.right, s.right + 0.5);
        assert.closeTo(p.height, v.height, 1);
    });

    it("the pane follows the tree and moves it: a click on a name, Enter, a card, Back; the keyboard stays in the pane; the page's researcher marked", async function () {
        await tree("p-lp-1");
        rowOf("Orr, Ansel").click();
        assert.strictEqual(focusKey(), "r:p-lp-2", "a name: as its card");
        assert.strictEqual(q(T + ".wv-pp-lt-pname").textContent, "Orr, Ansel");
        assert.strictEqual(q(T + ".wv-pp-lt-phead .wv-pp-lt-open").getAttribute("aria-label"), "Open this researcher in Researchers", "Open, the cards' icon: not the page's researcher");
        assert.strictEqual(rowOf("Marstrand, Elin").getAttribute("aria-current"), "true");
        assert.deepEqual(names("up"), ["Quillon, Berta"]);
        // The person it came from stays in sight, whole, beside the new one (the master, 2026-12-22 18:56).
        const V = q(T + ".wv-pp-lt-view").getBoundingClientRect();
        for (const k of ["r:p-lp-1", "r:p-lp-2"]) {
            const c = q(T + ".wv-pp-lt-card[data-wv-lt-key='" + k + "']").getBoundingClientRect();
            assert.isTrue(c.left >= V.left && c.right <= V.right && c.top >= V.top && c.bottom <= V.bottom, k + ": whole " + JSON.stringify([c, V]));
        }
        wv._wvLtMove(win, -1);
        assert.strictEqual(q(T + ".wv-pp-lt-pname").textContent, "Marstrand, Elin", "Back");
        q(T + ".wv-pp-lt-card[data-wv-lt-key='r:p-lp-4']").click();
        assert.strictEqual(q(T + ".wv-pp-lt-pname").textContent, "Quillfeather, Hana", "a card");
        wv._wvLtHome(win);
        const all = qa(T + ".wv-pp-lt-prow");
        assert.lengthOf(all.filter((r) => r.getAttribute("tabindex") === "0"), 1, "one stop of the Tab key");
        all[0].focus();
        key(doc.activeElement, "ArrowDown");
        assert.strictEqual(doc.activeElement, all[1]);
        key(doc.activeElement, "End");
        assert.isTrue(doc.activeElement.matches(".wv-pp-lt-psib"), "the last: the siblings' line");
        key(doc.activeElement, "Home");
        assert.strictEqual(doc.activeElement, all[0]);
        key(doc.activeElement, "Enter");
        assert.strictEqual(focusKey(), "r:p-lp-2", "Enter on the mentor");
        assert.strictEqual(doc.activeElement, rowOf("Marstrand, Elin"), "in the pane drawn anew, on the person it came from");
    });

    it("the pointer on a name marks its card, and on a card its name", async function () {
        await tree("p-lp-1");
        const card = q(T + ".wv-pp-lt-card[data-wv-lt-key='r:p-lp-2']"), row = rowOf("Orr, Ansel");
        const over = (el) => el.dispatchEvent(new win.MouseEvent("mouseover", { bubbles: true }));
        over(row.firstElementChild);
        assert.isTrue(card.hasAttribute("data-wv-lt-lit"));
        assert.strictEqual(win.getComputedStyle(card).borderTopWidth, "2px");
        over(rowOf("Osk, Mirelle"));
        assert.isFalse(card.hasAttribute("data-wv-lt-lit"));
        over(card);
        assert.isTrue(row.hasAttribute("data-wv-lt-lit"));
        q(T + ".wv-pp-lt-row").dispatchEvent(new win.MouseEvent("mouseleave"));
        assert.isFalse(row.hasAttribute("data-wv-lt-lit"));
    });

    it("two mentors: each row has its branch's bar at its start and no other line, wherever it falls between two pixels", async function () {
        await tree("p-lp-8");
        // Sixty pictures of the same two rows: the page must not be drawn again under them (what an earlier file saved).
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale && !wv._wvPpRenderPending ? true : null), 20000, 20), "the page at rest");
        const rows = () => qa(T + ".wv-pp-lt-prow[data-wv-lt-branch]");
        assert.strictEqual(rows().length, 2, "a branch each");
        const canvas = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        const faults = [];
        try {
            for (const scale of [1, 1.25, 2]) for (let k = 0; k < 10; k++) {
                for (const i of [0, 1]) {
                    const at = "row " + (i + 1) + ", scale " + scale + ", +0." + k + " px: ";
                    // The page drawn again (the library index built) has new rows: the picture is of a row still there.
                    let el, bmp;
                    for (let turn = 0; !el || !el.isConnected; turn++) {
                        if (turn) (/** @type {any} */ (globalThis).debug || Zotero.debug)("[wv-test] the page was drawn again: " + at + "picture " + (turn + 1));
                        assert.isBelow(turn, 5, at + "the page is drawn again and again");
                        pane().style.paddingTop = 8 + k / 10 + "px";
                        assert.strictEqual(rows().length, 2, at + "a branch each");
                        el = rows()[i];
                        const b = el.getBoundingClientRect();
                        bmp = await wvT.picture(win, new win.DOMRect(b.left, b.top, b.width, b.height), scale);
                    }
                    canvas.width = bmp.width; canvas.height = bmp.height;
                    const g = canvas.getContext("2d", { willReadFrequently: true });
                    g.drawImage(bmp, 0, 0);
                    const px = g.getImageData(0, 0, bmp.width, bmp.height).data;
                    const hued = (x, y) => { const o = 4 * (y * bmp.width + x), c = [px[o], px[o + 1], px[o + 2]]; return Math.max(...c) - Math.min(...c) > 24; };
                    if (!hued(Math.floor(1.5 * scale), Math.floor(bmp.height / 2))) faults.push(at + "no bar");
                    // Past the bar and the round corners, over and under the words.
                    const edge = Math.ceil(2 * scale), x0 = Math.ceil(12 * scale);
                    let n = 0;
                    for (let y = 0; y < bmp.height; y++) if (y < edge || y >= bmp.height - edge) for (let x = x0; x < bmp.width; x++) if (hued(x, y)) n++;
                    if (n) faults.push(at + n + " coloured pixels along its edges");
                }
            }
        }
        finally { pane().style.paddingTop = ""; }
        assert.deepEqual(faults, []);
    });

    it("the other PhD students of the advisor: one folded line at the end, no line under the tree; their sources named once they show", async function () {
        await tree("p-lp-1");
        const b = q(T + ".wv-pp-lt-psib");
        assert.strictEqual(b.textContent, "Also PhD students of Orr, Ansel2");
        assert.strictEqual(b.getAttribute("aria-expanded"), "false");
        assert.isNull(q(T + ".wv-pp-lt-sibs"));
        const line = () => q(T + "> .wv-pp-lt-sources").textContent;
        assert.notInclude(line(), "theses.fr");
        b.click();
        assert.strictEqual(b.getAttribute("aria-expanded"), "true");
        assert.deepEqual(names("sibs"), ["Ostrander, Pelle", "Fenwick-Lund, Dario"]);
        assert.include(line(), "theses.fr");
        rowOf("Ostrander, Pelle").click();
        assert.match(q(T + ".wv-pp-lt-pname").textContent, /^Ostrander, Pelle/, "a click: the tree on them, their name as written");
        assert.deepEqual(names("up"), ["Orr, Ansel"], "known by name alone: the link of the record naming them is theirs");
        wv._wvLtHome(win);
        assert.strictEqual(q(T + ".wv-pp-lt-psib").getAttribute("aria-expanded"), "true", "still open");
        q(T + ".wv-pp-lt-psib").click();
        assert.notInclude(line(), "theses.fr");
    });

    it("the button folds and brings back the pane, the tree takes its room; the edge gives its width, a double-click folds; both kept", async function () {
        await tree("p-lp-1");
        const w0 = q(T + ".wv-pp-lt-view").getBoundingClientRect().width;
        assert.strictEqual(q(".wv-pp-bpane .wv-pp-lt-bar [data-wv-lt-act]"), toggle(), "first of the tools");
        assert.strictEqual(toggle().getAttribute("aria-expanded"), "true");
        toggle().doCommand();
        assert.isFalse(seen(pane()));
        assert.strictEqual(toggle().getAttribute("aria-expanded"), "false");
        assert.isAbove(q(T + ".wv-pp-lt-view").getBoundingClientRect().width, w0 + 200);
        assert.strictEqual(Zotero.Prefs.get(STATE), "fold");
        wv._wvLtGo(win, "r:p-lp-2");
        assert.isFalse(seen(pane()), "still folded at the next step");
        toggle().doCommand();
        assert.isTrue(seen(pane()));
        const h = q(T + ".wv-split[data-wv-split='ltpane']"), r = h.getBoundingClientRect();
        const ev = (type, x) => h.dispatchEvent(new win.PointerEvent(type, { clientX: x, clientY: r.top + 20, button: 0, pointerId: 1, bubbles: true, cancelable: true }));
        const drag = (x) => { ev("pointerdown", r.left + 6); ev("pointermove", x); ev("pointerup", x); };
        drag(r.left + 6 + 80);
        assert.closeTo(pane().getBoundingClientRect().width, 340, 2);
        assert.closeTo(Zotero.Prefs.get(WIDTH), 340, 2);
        const left = pane().getBoundingClientRect().left;
        drag(left + 150);
        assert.closeTo(pane().getBoundingClientRect().width, 180, 2, "never under its floor");
        h.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true }));
        assert.isFalse(seen(pane()), "a double-click");
        toggle().doCommand();
        assert.closeTo(pane().getBoundingClientRect().width, 180, 2, "the width back");
    });

    it("the tree's own window has the same pane", async function () {
        await tree("p-lp-1");
        wv._wvLtOpenWindow(win, "p-lp-1");
        const w = await wvT.waitFor(() => { const x = win._wvLtWin; return x && x._wvLtReady && x.document.querySelector(".wv-pp-lt-pane .wv-pp-lt-prow") ? x : null; }, 15000, 50);
        assert.isOk(w, "the window's pane");
        try {
            const s = (x) => w.document.querySelector(x).getBoundingClientRect();
            assert.isOk(await wvT.waitFor(() => (s(".wv-pp-lt-pane").width > 100 ? true : null), 5000, 50), "shown");
            assert.isAtMost(s(".wv-pp-lt-view").right, w.innerWidth, "nothing out of the window");
            assert.closeTo(s(".wv-pp-lt-pane").height, s(".wv-pp-lt-view").height, 1);
            assert.isAbove(s(".wv-pp-lt-view").height, 200);
            w.document.querySelector(".wv-pp-lt-prow[data-wv-lt-key='r:p-lp-2']").click();
            assert.strictEqual(w.document.querySelector(".wv-pp-lt-view").getAttribute("data-wv-lt-focus"), "r:p-lp-2");
        }
        finally { wv._wvLtDestroy(); }
    });

    it("until a choice is made: folded where there is no room, open where there is; nobody known: no pane", async function () {
        // A window of its own: this one has chosen already.
        await tree("p-lp-1");
        const box = q(".wv-pp-treepane");
        wv._wvLtOpenWindow(win, "p-lp-1");
        const w = await wvT.waitFor(() => { const x = win._wvLtWin; return x && x._wvLtReady && x.document.querySelector(".wv-pp-lt-row") ? x : null; }, 15000, 50);
        try {
            const row = () => w.document.querySelector(".wv-pp-lt-row"), sec = w.document.querySelector("[data-wv-pp-sec='tree']");
            const as = async (px, want) => {
                sec.style.width = px + "px";
                assert.isOk(await wvT.waitFor(() => (Math.abs(row().getBoundingClientRect().width - px) < 60 && row().getAttribute("data-wv-lt-pane") === want ? true : null), 5000, 50), px + " px: " + want);
            };
            await as(800, "fold");
            await as(960, "open");
        }
        finally { wv._wvLtDestroy(); }
        assert.isOk(box);
        await open("p-lp-6");
        wv._wvPeoplePtabSet(win, "tree");
        assert.isOk(await wvT.waitFor(() => (q(T + ".wv-pp-muted") ? true : null), 5000, 50), "the line that says it");
        assert.isNull(pane());
    });
});
