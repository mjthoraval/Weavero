/* global describe, it, before, beforeEach, after, assert, Zotero, PathUtils, IOUtils, wvT */

// The facts of the Library Overview's page (src/modules/libover-facts.ts) and the frame they stand in (src/lib/page-frame.ts): the same whatever is
// chosen, open or one line for each place of the papers, read once the page is there, and where a click on one leads. How they are counted:
// test/unit/libover-facts.unit.ts; the sizes of the frame: test/unit/page-frame.unit.ts.
//
// The fixture, invented: a collection of 5 papers of 1911 to 2020 with one collection in it; one has a PDF with 2 annotations and a note.
describe("Weavero — the facts of the Library Overview", function () {
    this.timeout(120000);
    let wv, win, coll, inner, pdf, items = [];
    const PAPERS = [["Wv the first rim", "1911", "Okuwa"], ["Wv thin rims", "2001", "Okuwa"], ["Wv thick rims", "2010", "Vexholm"], ["Wv dry foams", "2020", "Vexholm"], ["Wv wet foams", "", ""]];
    const user = () => Zotero.Libraries.userLibraryID, view = () => /** @type {any} */ (wv._wvLoViewOf(win)), box = () => view().box, $ = (s) => box().querySelector(s), $$ = (s) => Array.from(box().querySelectorAll(s));
    const bare = (s) => s.replace(/[\u2068\u2069]/g, ""), click = (el, o = {}) => el.dispatchEvent(new win.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, o)));
    const fact = (k) => { const e = $('[data-wv-lo-fact="' + k + '"]'); return e ? bare(e.textContent) : ""; }, all = () => $$("[data-wv-lo-fact]").map((e) => e.dataset.wvLoFact + ": " + bare(e.textContent));
    const pane = () => $(".wv-lo-facts"), shown = (el) => win.getComputedStyle(el).display !== "none", line = () => $(".wv-lo-fline"), open = () => shown(pane()) && !!$(".wv-lo-fcard"), press = () => $$('[data-wv-lo-at="facts"]').find((b) => b.getClientRects().length), link = (k) => $('[data-wv-lo-at="fact ' + k + '"]');
    const count = () => bare($(".wv-lo-count > [role=status]").textContent), row = (l, n) => $$('.wv-lo-list[data-wv-lo-group="' + l + '"] .wv-lo-row').find((r) => r.querySelector(".wv-lo-name").textContent === n);
    const until = async (f, what, ms = 15000) => assert.isOk(await wvT.waitFor(() => !!f(), ms, 30), what + ": " + JSON.stringify([all(), bare(box().textContent).slice(0, 200)]));
    const roomy = async (w, h) => {
        Object.assign(box().style, { minWidth: w + "px", maxWidth: w + "px", minHeight: h - 67 + "px", maxHeight: h - 67 + "px" });
        await until(() => box().clientWidth === w && view().drawn.box === w && Math.abs(view().drawn.body - (h - 108)) < 8, "a page of " + w + " x " + h);
    };
    const start = async (scope) => {
        wv._wvLoClose(win);
        wv._wvLoOpen(win, { scope });
        assert.isOk(await wvT.waitFor(() => !!(view() && box().getAttribute("data-wv-lo-state") === "ready" && $('[data-wv-lo-group="au"]')), 20000, 50), "the page is drawn");
        // A page opens with the look of the one before.
        view().relook({ layout: "above", low: "add", dense: false, size: {}, kind: "type", facts: { open: {}, cards: {}, wide: 0 } });
        await roomy(1909, 965);
        await until(() => fact("ann"), "what is read after the page");
    };
    const inColl = () => ({ lib: user(), coll: coll.key, sub: true });
    const mark = async (n) => {
        const a = new Zotero.Item("annotation");
        Object.assign(a, { libraryID: user(), parentItemID: pdf.id, annotationType: "highlight", annotationText: "wv " + n, annotationColor: "#ffd400", annotationPageLabel: "1", annotationSortIndex: "00000|00010" + n + "|00000", annotationPosition: JSON.stringify({ pageIndex: 0, rects: [[10, 10 + n, 90, 20 + n]] }) });
        await a.saveTx();
        return a;
    };

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvLoOpen");
        win = Zotero.getMainWindow();
        coll = new Zotero.Collection({ name: "Wv Overview Facts", libraryID: user() });
        await coll.saveTx({ skipSelect: true });
        inner = new Zotero.Collection({ name: "Wv Facts Inside", libraryID: user(), parentID: coll.id });
        await inner.saveTx({ skipSelect: true });
        for (const [title, date, who] of PAPERS) {
            const it = new Zotero.Item("journalArticle");
            it.setField("title", title);
            if (date) it.setField("date", date);
            it.setField("publicationTitle", "Wv Rim Letters");
            if (who) it.setCreators([{ creatorType: "author", lastName: who, firstName: "A." }]);
            it.addTag(date === "2001" || date === "2010" ? "wv thin" : "wv rim");
            it.setCollections(date === "2020" ? [coll.key, inner.key] : [coll.key]);
            await it.saveTx({ skipSelect: true });
            items.push(it);
        }
        pdf = await wvT.createTestPDFItem("wv-lo-facts", { parentItemID: items[2].id });
        for (const n of [1, 2]) await mark(n);
        const note = new Zotero.Item("note");
        note.libraryID = user();
        note.parentItemID = items[1].id;
        note.setNote("<p>Wv</p>");
        await note.saveTx();
    });
    beforeEach(() => start(inColl()));
    after(async function () {
        if (win) wv._wvLoClose(win);
        for (const it of items) await it.eraseTx();
        for (const c of [inner, coll]) if (c) await c.eraseTx();
        await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "libover-tabs.json"), { ignoreAbsent: true });
    });

    it("of a collection, counted by hand, in the words of a collection", function () {
        const day = view().ctx && fact("newest").replace(/^.*foams/, "");
        assert.strictEqual(fact("items"), "5");
        assert.strictEqual(fact("years"), "1911–2020 · half since 2010");
        assert.strictEqual(fact("now"), "5 added · 0 in " + (new Date().getFullYear() - 1));
        assert.strictEqual(fact("ann"), "2 on 1 paper");
        assert.strictEqual(fact("notes"), "1 on 1 paper");
        assert.strictEqual(fact("lacking"), "5 papers · Show", "no DOI");
        assert.match(fact("people"), /^2/);
        assert.strictEqual(fact("journals"), "1");
        assert.strictEqual(fact("colls"), "1 inside");
        assert.strictEqual(fact("tags"), "2 put by hand");
        assert.strictEqual(fact("oldest"), "Wv the first rim1911");
        assert.strictEqual(fact("most"), "Wv thick rims2 annotations");
        assert.include(fact("newest"), "Wv wet foams", "of one day, the last one made; " + day);
        assert.match(fact("month"), /5 papers added$/);
        const said = $(".wv-lo-facts .wv-lo-fsaid"), words = "of the whole collection, whatever is chosen";
        assert.strictEqual(bare(said.title), words);
        assert.include([words, "of the whole collection"], bare(said.textContent), "without its end where the font leaves no room");
        assert.isAtMost(said.scrollWidth, said.clientWidth, "no word is cut");
        assert.strictEqual(fact("gone"), "", "Retracted Items are a library's");
        assert.include($('[data-wv-lo-fact="items"] > .wv-lo-fval').title, "merged");
    });

    it("of a collection without what is inside it; one inside that is empty; the years are never cut", async function () {
        const empty = new Zotero.Collection({ name: "Wv Facts Empty", libraryID: user(), parentID: coll.id });
        await empty.saveTx({ skipSelect: true });
        try {
            await start({ ...inColl(), sub: false });
            assert.strictEqual(bare($(".wv-lo-facts .wv-lo-fsaid").title), "of this collection without its subcollections, whatever is chosen");
            await until(() => fact("colls") === "2 inside", "both");
            const tip = bare($('[data-wv-lo-fact="colls"] > .wv-lo-fval').title).split("\n");
            assert.include(tip, "1 of them without a paper");
        }
        finally { await empty.eraseTx(); }
        await start(inColl());
        // The years: whole, or without "half since", never cut, at every width of the pane.
        const seen = new Set();
        for (let wide = 260; wide <= 340; wide += 5) {
            view().relook({ facts: { open: {}, cards: {}, wide } });
            await until(() => Math.abs($(".wv-lo-facts").getBoundingClientRect().width - wide) < 1.5, "a pane of " + wide);
            await wvT.sleep(60);
            const v = $('[data-wv-lo-fact="years"] > .wv-lo-fval');
            assert.isAtMost(v.scrollWidth, v.clientWidth, wide + ": " + v.textContent);
            assert.include(bare(v.title), "half since 2010", "whole in its tooltip");
            seen.add(bare(v.textContent));
        }
        for (const s of seen) assert.include(["1911–2020", "1911–2020 · half since 2010"], s);
    });

    it("Zotero's Tag Selector hides automatic tags: the number is of those put by hand, and says so", async function () {
        const PREF = "tagSelector.showAutomatic", was = Zotero.Prefs.get(PREF);
        try {
            Zotero.Prefs.set(PREF, false);
            await start(inColl());
            await until(() => view().ix && view().ix.autos === false, "read without them");
            assert.strictEqual(fact("tags"), "2 put by hand");
            assert.include(bare($('[data-wv-lo-fact="tags"] > .wv-lo-fval').title), "hides automatic tags");
            view().relook({ facts: { open: { above: false }, cards: {}, wide: 0 } });
            assert.notMatch($(".wv-lo-fline").title, /\btags\b/, "the line does not call them all the tags");
        }
        finally { Zotero.Prefs.set(PREF, was); }
    });

    it("a landmark while no paper is shown: said so; its × gives the keys to the search field", async function () {
        view().act({ ...view().saved().st, q: "nothing is called so" });
        click($('[data-wv-lo-at="fact oldest"]'));
        assert.strictEqual(bare($(".wv-lo-away > span").textContent), "No paper is shown");
        const x = $(".wv-lo-away > button");
        x.focus();
        click(x);
        assert.isTrue(win.document.activeElement === $("[data-wv-lo='search']"));
    });

    it("the same whatever is chosen: a click, Alt+click, a year, words, the tiles; they are not even drawn again", function () {
        const was = all(), first = $(".wv-lo-fcard"), same = (what) => { assert.deepEqual(all(), was, what); assert.strictEqual($(".wv-lo-fcard"), first, what + ": drawn again"); };
        assert.isAbove(was.length, 12);
        click(row("au", "A. Okuwa"));
        assert.strictEqual(count(), "2 of 5 papers");
        same("a researcher");
        click(row("tag", "wv thin"), { altKey: true });
        assert.strictEqual(count(), "1 of 5 papers");
        same("without a tag");
        click($('.wv-lo-tiles [data-wv-lo-at="pos first"]'));
        same("which authors count");
        view().act({ ...view().saved().st, q: "nothing is called so" });
        assert.match(count(), /^0 of 5/);
        same("words");
        assert.isTrue(box().hasAttribute("data-wv-lo-some"));
        click($(".wv-lo-line .wv-chosen-clear"));
        assert.strictEqual(count(), "5 papers");
        same("let go of");
        assert.isFalse(box().hasAttribute("data-wv-lo-some"));
        view().relook({ kind: "todo", low: "mod", tags: { inc: ["own"], exc: [] } });
        same("how the filters are shown");
    });

    it("open at the start; folded to one line, remembered for each place of the papers, saved with the page", async function () {
        const r = (s) => $(s).getBoundingClientRect();
        assert.isTrue(open(), "below");
        assert.approximately(r(".wv-lo-facts").width, 334, 1);
        assert.isAtMost(r(".wv-lo-facts").right, r(".wv-lo-over").left);
        assert.isAtMost(r(".wv-lo-facts").bottom, r(".wv-lo-papers").top);
        assert.approximately(r(".wv-lo-rest").width, 1909, 1, "the papers and their item pane under both");
        assert.strictEqual($(".wv-lo-lists").style.getPropertyValue("--wv-lo-cols"), "4", "the four lists in one row");
        view().relook({ layout: "right" });
        assert.isTrue(open(), "at the right, in a wide page");
        press().focus();
        click(press());
        assert.deepEqual([open(), shown(line()), win.document.activeElement === line()], [false, true, true], "one line, with the keys");
        assert.match(bare(line().textContent), /^Facts5 items · published 1911–2020 · 5 added in /);
        assert.isAtMost(line().querySelector(".wv-lo-fsaid").scrollWidth, line().querySelector(".wv-lo-fsaid").clientWidth, "no word is cut");
        assert.include(line().title, "Show the Facts\n5 items");
        assert.isAtMost(line().getBoundingClientRect().bottom, r(".wv-lo-years").top);
        assert.strictEqual(win.getComputedStyle(line()).color, win.getComputedStyle($(".wv-lo-legend")).color, "as quiet as the legend under it");
        view().relook({ layout: "above" });
        assert.isTrue(open(), "below they are as they were");
        const st = JSON.parse(JSON.stringify(view().saved()));
        assert.deepEqual(st.look.facts.open, { right: false });
        assert.deepEqual(wvT.lib().wvLo.saved(st).look.facts, st.look.facts, "read back");
        assert.deepEqual(wvT.lib().wvLo.saved({ ...st, look: { ...st.look, facts: { open: { right: "no", other: true }, cards: 7, wide: -3 } } }).look.facts, { open: {}, cards: {}, wide: 0 }, "what is no choice is none");
        view().relook({ layout: "right" });
        click(line());
        assert.isTrue(open(), "opened again");
        view().relook({ facts: { open: {}, cards: {}, wide: 0 } });
        await roomy(1280, 720);
        assert.isFalse(open(), "at the right they start as the line where they have no room");
        view().relook({ layout: "above" });
        assert.isTrue(open(), "below they have it");
        await roomy(800, 900);
        assert.deepEqual([open(), line().localName], [false, "div"], "too narrow for a pane: the line alone");
        assert.isFalse(shown($('[data-wv-split="libover-facts"]')));
    });

    it("nothing is cut and every heading is in sight: a low pane folds its last groups, unless the user opened them; a group folded stays so", async function () {
        const name = (k) => $('[data-wv-lo-at="card ' + k + '"]'), state = () => ["papers", "contents", "marks"].map((k) => name(k).getAttribute("aria-expanded")), whole = () => pane().scrollHeight <= pane().clientHeight + 1;
        // The plan makes the filters of a library's lists higher than this fixture's: the page is made as high.
        view().relook({ size: { above: 0.8 } });
        await until(() => whole() && state().join() === "true,true,true", "all three open");
        view().relook({ size: { above: 0.42 } });
        await until(() => state()[0] === "true" && state()[2] === "false", "the last folded: " + state());
        assert.isTrue(whole(), "nothing to scroll");
        assert.match(bare(name("marks").textContent), /^Landmarks.*oldest, most cited, last added$/);
        assert.deepEqual(view().saved().look.facts.cards, {}, "no choice of the user's");
        click(name("marks"));
        assert.strictEqual(state()[2], "true", "opened by the user it stays, and the pane scrolls");
        click(name("papers"));
        assert.deepEqual([state()[0], view().saved().look.facts.cards], ["false", { papers: false, marks: true }]);
        assert.match(bare(name("papers").textContent), /^Papers.*1911–2020/);
    });

    // Months of 60 papers are too many for a fixture: the topics are given, as lib/libover-words.ts makes them (test/unit/libover-words.unit.ts).
    const Y = new Date().getFullYear(), TOPICS = [[Y, 4, "Dry foams", "dry foam"], ...Array.from({ length: 11 }, (_, i) => [Y - 1 - i, 1 + i, "Wv topic " + i, "wv topic " + i])].map(([y, m, text, find]) => ({ month: Number(y) * 100 + Number(m), text, find, n: 1, all: 5 }));
    const topics = () => $$('[data-wv-lo-card="topics"] [data-wv-lo-fact]').filter((e) => e.getClientRects().length), more = () => $('[data-wv-lo-at="topics more"]'), lit = () => $(".wv-lo-yr-lit");
    // In a window that is not the active one (the runner's own) the keys move without their event: it is sent then.
    const keys = (el, type) => {
        let came = false;
        const heard = () => { came = true; };
        el.addEventListener(type, heard);
        el[type]();
        el.removeEventListener(type, heard);
        if (!came) el.dispatchEvent(new win.FocusEvent(type));
    };
    const withTopics = async (l) => {
        await start(inColl());
        // All of the fixture is added today, and one year alone is said in words, without bars: as if another year had been there too.
        const v = view();
        await until(() => v.words.of === v.base && v.words.read, "its own words are read: none");
        assert.isNull($('[data-wv-lo-card="topics"]'), "no month of many papers: no card");
        v.base.oneYear = false;
        v.words = { of: v.base, l, read: true };
        // Under the filters of five papers, whose lists are short, the pane is low whatever the window's height: at the right it is as high as the page.
        v.relook({ layout: "right" });
        await roomy(1909, 965);
        await until(() => !!$('[data-wv-lo-card="topics"]'), "the card");
        return v;
    };

    it("what was being collected month by month: a card after the landmarks, the newest first; +N opens the rest in place, folded it says the newest three", async function () {
        const v = await withTopics(TOPICS);
        assert.deepEqual($$(".wv-lo-fcard").map((e) => e.dataset.wvLoCard), ["papers", "contents", "marks", "topics"]);
        assert.isNull($(".wv-lo-yr-words"), "nothing beside the bars");
        const at = topics(), n = at.length;
        assert.isAtLeast(n, 3);
        assert.isAtMost(n, 8);
        assert.deepEqual(at.map((e) => e.querySelector(".wv-lo-flink").textContent), TOPICS.slice(0, n).map((t) => t.text), "the newest first");
        assert.strictEqual(bare(at[0].querySelector(".wv-lo-fval").textContent), "1", "the papers with these words");
        assert.include(bare(at[0].querySelector(".wv-lo-flink").title), "“Dry foams” is in 1 of the 5 titles added in April " + Y);
        assert.include(at[0].previousElementSibling.textContent, String(Y), "its month at the left");
        assert.strictEqual(bare(more().textContent), "+" + (TOPICS.length - n));
        more().click();
        assert.lengthOf(topics(), TOPICS.length, "all of them, in place");
        assert.strictEqual(win.document.activeElement, topics()[n].querySelector(".wv-lo-flink"), "the keys go on with the first that was not there");
        assert.strictEqual(bare(more().textContent), "Show Fewer");
        more().click();
        assert.lengthOf(topics(), n);
        assert.strictEqual(win.document.activeElement, more());
        // Folded, and in Compact.
        $('[data-wv-lo-at="card topics"]').click();
        assert.lengthOf(topics(), 0);
        assert.strictEqual($('[data-wv-lo-at="card topics"] > small').textContent, "Dry foams, Wv topic 0, Wv topic 1");
        assert.isFalse(v.saved().look.facts.cards.topics, "remembered");
        v.relook({ dense: true, facts: { open: {}, cards: {}, wide: 0 } });
        assert.isAtLeast(topics().length, 3, "in Compact the same card");
        $('[data-wv-lo="low"]').click();
        const m = await wvT.waitFor(() => win.document.getElementById("wv-lo-low-menu"), 5000, 20);
        assert.lengthOf(m.querySelectorAll('[data-wv-lo-entry^="word"]'), 0, "the menu of Added has Added and Modified alone");
        m.hidePopup();
    });

    it("a topic pointed at or with the keys lights the bar of its year; a click takes the papers added in that year with these words; the bar says its topics", async function () {
        const v = await withTopics(TOPICS), b = () => topics()[0].querySelector(".wv-lo-flink"), bar = () => $('.wv-lo-yr-slot[data-wv-lo-half="down"][data-wv-lo-years="' + Y + "-" + Y + '"]'), ev = (t) => b().dispatchEvent(new win.PointerEvent(t, { bubbles: false }));
        assert.isNull(lit());
        ev("pointerenter");
        assert.isOk(lit(), "lit");
        const r = lit().getBoundingClientRect(), s = bar().getBoundingClientRect();
        assert.closeTo(r.left + r.width / 2, s.left + s.width / 2, 2, "over the bar of its year");
        ev("pointerleave");
        assert.isNull(lit());
        keys(b(), "focus");
        assert.isOk(lit(), "by the keys too");
        const next = topics()[1].querySelector(".wv-lo-flink"), here = lit().getBoundingClientRect().left;
        next.dispatchEvent(new win.PointerEvent("pointerenter", { bubbles: false }));
        next.dispatchEvent(new win.PointerEvent("pointerleave", { bubbles: false }));
        assert.isOk(lit(), "the pointer passed over another: the one with the keys is lit again");
        assert.closeTo(lit().getBoundingClientRect().left, here, 1);
        v.relook({ low: "mod" });
        assert.isNull(lit(), "the bars are of another date");
        v.relook({ low: "add" });
        keys(b(), "blur");
        assert.isNull(lit());
        const at = bar().getBoundingClientRect();
        $(".wv-lo-yr-pic > svg").dispatchEvent(new win.PointerEvent("pointermove", { bubbles: true, clientX: at.left + at.width / 2, clientY: at.top + 6 }));
        assert.include(bare(win.document.getElementById("wv-rich-tip").textContent), "April: Dry foams, 1 of 5 papers");
        b().focus();
        click(b());
        assert.strictEqual(win.document.activeElement, b(), "the keys stay on it");
        assert.deepEqual([v.saved().st.q, v.saved().st.years.add.inc], ["dry foam", [[Y, Y]]]);
        assert.match(count(), /^1 of 5/);
        assert.isOk(topics().length, "the card stays");
    });

    it("the years switched to Modified and back: the topics stay, and the keys on theirs", async function () {
        const v = await withTopics(TOPICS), names = () => topics().map((e) => e.querySelector(".wv-lo-flink").textContent), was = names(), at = topics()[1].querySelector(".wv-lo-flink");
        at.focus();
        for (const low of ["mod", "add"]) {
            v.relook({ low });
            assert.deepEqual(names(), was, low);
            assert.strictEqual(win.document.activeElement.dataset.wvLoAt, at.dataset.wvLoAt, low + ": the keys");
        }
    });

    it("a low pane with topics: the contents fold first, then there are fewer topics, never fewer than three; every heading is there", async function () {
        const v = await withTopics(TOPICS), opened = () => $$(".wv-lo-fname").filter((e) => e.getAttribute("aria-expanded") === "true").map((e) => e.dataset.wvLoAt.slice(5)), seen = new Set();
        for (const h of [1300, 1100, 965, 900, 840, 780, 720, 660, 600, 540]) {
            await roomy(1909, h);
            await wvT.sleep(60);
            const o = opened(), p = pane();
            seen.add(o.join());
            if (o.includes("contents")) assert.lengthOf(topics(), 8, h + ": all eight while the contents are there");
            if (o.includes("topics")) assert.isAtLeast(topics().length, 3, String(h));
            else assert.notInclude(o, "marks", h + ": the landmarks fold before the topics");
            assert.lengthOf($$(".wv-lo-fname").filter((e) => e.getClientRects().length), 4);
            if (o.includes("topics")) assert.isAtMost(p.scrollHeight, p.clientHeight + 1, h + ": nothing under the edge");
        }
        assert.isAbove(seen.size, 1, "a high and a low pane were seen: " + Array.from(seen).join(" / "));
        v.relook({ facts: { open: {}, cards: { contents: true, topics: true }, wide: 0 } });
        assert.includeMembers(opened(), ["contents", "topics"], "opened by the user, they stay");
    });

    for (const n of [6, 8]) it("a low pane with " + n + " topics: fewer of them before the heading alone", async function () {
        await withTopics(TOPICS.slice(0, n));
        const seen = new Set();
        for (let h = 1000; h >= 520; h -= 12) {
            await roomy(1909, h);
            await wvT.sleep(30);
            const k = topics().length, p = pane();
            seen.add(k);
            if (!k) continue;
            assert.isAtMost(p.scrollHeight, p.clientHeight + 1, h + ": nothing under the edge");
            if (k < n) assert.strictEqual(bare(more().textContent), "+" + (n - k)); else assert.lengthOf(more().getClientRects(), 0, "all: no line more");
        }
        assert.isOk(Array.from(seen).some((k) => k >= 3 && k < n), "a pane with some of them: " + Array.from(seen).join(", "));
    });

    it("read again after an item is saved: the topics stay in sight, an opened list opened, the keys where they were, until the new ones are read", async function () {
        const v = await withTopics(TOPICS), was = v.base, names = () => topics().map((e) => e.querySelector(".wv-lo-flink")?.textContent).join("|");
        more().click();
        const all = names();
        assert.strictEqual(all.split("|").length, TOPICS.length);
        const at = topics()[2].querySelector(".wv-lo-flink"), key = at.dataset.wvLoAt;
        at.focus();
        // Read again at once, not half a minute after the last reading; the reading of the titles held off: what is seen meanwhile.
        const pace = wvT.lib().WV_LO_PACE, slow = { ...pace };
        Object.assign(pace, { quiet: 100, least: 0, times: 0 });
        v.think = () => {};
        try {
            items[0].setField("extra", "Wv read again");
            await items[0].saveTx();
            await until(() => v.base !== was && box().getAttribute("data-wv-lo-state") === "ready", "read again");
            assert.strictEqual(names(), all);
            assert.strictEqual(bare(more().textContent), "Show Fewer");
            assert.strictEqual(win.document.activeElement.dataset.wvLoAt, key, "the keys");
        }
        finally { delete v.think; Object.assign(pace, slow); }
        v.think();
        await until(() => !$('[data-wv-lo-card="topics"]'), "the new ones are read: the fixture has none");
        // Another place says nothing of this one's.
        v.words = { of: v.base, l: TOPICS, read: true };
        v.think = () => {};
        try { v.rebase({ lib: user(), coll: inner.key, sub: true }); assert.isNull($('[data-wv-lo-card="topics"]')); }
        finally { delete v.think; }
    });

    it("the line beside them: moved, kept for every place, back at a double click", async function () {
        const h = $('[data-wv-split="libover-facts"]'), r = h.getBoundingClientRect(), wide = () => pane().getBoundingClientRect().width, was = wide(), x = r.left + r.width / 2, y = r.top + 60;
        const ev = (t, dx, b) => h.dispatchEvent(new win.PointerEvent(t, { bubbles: true, cancelable: true, button: b ? 0 : -1, buttons: 1, pointerId: 1, isPrimary: true, clientX: x + dx, clientY: y }));
        ev("pointerdown", 0, true);
        for (const dx of [30, 60, 90]) ev("pointermove", dx, false);
        assert.approximately(wide(), was + 90, 2, "while it is dragged");
        ev("pointerup", 90, true);
        await until(() => Math.abs(wide() - was - 90) < 2 && view().saved().look.facts.wide > 0, "kept: " + wide());
        assert.isTrue(open());
        view().relook({ layout: "right" });
        assert.approximately(wide(), was + 90, 2, "at the right too");
        // The filters keep their part of what is left.
        const f = $(".wv-lo-over").getBoundingClientRect().width / (1909 - wide() - 16);
        assert.approximately(f, 0.47, 0.01);
        h.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, button: 0 }));
        await until(() => Math.abs(wide() - was) < 2 && !view().saved().look.facts.wide, "back: " + wide());
        ev("pointerdown", 0, true);
        ev("pointermove", -300, false);
        ev("pointerup", -300, true);
        await until(() => Math.abs(wide() - 260) < 1, "never narrower: " + wide());
    });

    it("a landmark: selected in the list; when it is not among the papers shown the item pane shows it and says so, and nothing chosen changes; selected once it is there", async function () {
        const on = () => $$(".wv-lo-pvt .row.selected").map((r) => Number(r.dataset.wvLoPaper)), away = () => $(".wv-lo-ip .wv-lo-away"), title = () => bare($(".wv-lo-ip .wv-pp-ip-words").textContent);
        await until(() => $$(".wv-lo-pvt .row[data-wv-lo-paper]").length === 5, "the papers");
        click(link("oldest"));
        await until(() => on().join() === String(items[0].id), "selected: " + on());
        assert.deepEqual([away(), count()], [null, "5 papers"]);
        assert.include(title(), "Wv the first rim", "in the item pane");
        click(row("au", "A. Vexholm"));
        const st = JSON.stringify(view().saved().st);
        click(link("oldest"));
        assert.isTrue(shown(away()));
        assert.strictEqual(bare(away().querySelector("span").textContent), "Not among the 2 papers shown");
        assert.include(title(), "Wv the first rim");
        assert.strictEqual(JSON.stringify(view().saved().st), st, "what is chosen stays");
        click(link("most"));
        assert.isNull(away(), "one that is there");
        await until(() => on().join() === String(items[2].id), "selected: " + on());
        click(link("oldest"));
        click(away().querySelector("button"));
        assert.isNull(away(), "closed");
        click(link("oldest"));
        click($(".wv-lo-line .wv-chosen-clear"));
        await until(() => !away() && on().join() === String(items[0].id), "there again: selected");
    });

    it("Incomplete keeps those papers, whatever was chosen (libover-missing.spec.js); Researchers opens their page, Retracted Zotero's Retracted Items", async function () {
        const Z = win.Zotero_Tabs, cv = win.ZoteroPane.collectionsView, asked = [];
        view().act({ ...view().saved().st, q: "thin" });
        click(link("lacking"));
        assert.deepEqual([view().saved().st.q, view().saved().st.of.todo], ["", { inc: ["any"], exc: [] }]);
        assert.strictEqual(count(), "5 of 5 papers");
        const sql = "INSERT INTO retractedItems (itemID, data, flag) VALUES (?, '{}', 0)";
        await Zotero.DB.queryAsync(sql, [items[3].id]);
        cv.selectByID = async (id) => { asked.push([id, Z.selectedID]); return true; };
        try {
            await start({ lib: user() });
            assert.match(fact("gone"), /^1 paper · Show$/);
            assert.match(bare(link("gone").title), /opens Retracted Items in /);
            assert.strictEqual(bare($(".wv-lo-facts .wv-lo-fsaid").title), "of the whole library, whatever is chosen");
            assert.match(fact("colls"), /at the top$/);
            click(link("gone"));
            await wvT.waitFor(() => asked.length, 5000, 20);
            assert.deepEqual(asked, [["R" + user(), "zotero-pane"]]);
        }
        finally {
            delete cv.selectByID;
            await Zotero.DB.queryAsync("DELETE FROM retractedItems WHERE itemID = ?", [items[3].id]);
        }
        const go = wv._wvPeopleTabOpen, on = wv._wvPeopleOn, called = [];
        try {
            wv._wvPeopleTabOpen = (w, o) => { called.push([w === win, o]); };
            view().factGo("people");
        }
        finally { if (Object.prototype.hasOwnProperty.call(wv, "_wvPeopleTabOpen")) { delete wv._wvPeopleTabOpen; if (!wv._wvPeopleTabOpen) wv._wvPeopleTabOpen = go; } }
        assert.deepEqual(called, [[true, {}]]);
        assert.isFunction(on);
    });

    it("read after the page is shown, one query each that only reads; again after an annotation or a note, without the libraries read again", async function () {
        const DB = /** @type {any} */ (Zotero.DB), R = wvT.lib().wvLoReader, pace = wvT.lib().WV_LO_PACE, was = { ...pace }, q = DB.queryAsync, asked = [];
        const FACT = /fulltextItems F ON|itemAnnotations N ON|FROM itemNotes|FROM retractedItems R/;
        Object.assign(pace, { quiet: 100, least: 0, times: 0 });
        DB.queryAsync = function (sql) { if (/wv-libover/.test(String(sql))) asked.push([FACT.test(String(sql)), String(sql), box() && box().getAttribute("data-wv-lo-state")]); return q.apply(this, arguments); };
        try {
            view().act({ ...view().saved().st });
            assert.lengthOf(asked, 0, "a choice asks for nothing");
            const ix = R.now([user()]), extra = await mark(3);
            await until(() => fact("ann") === "3 on 1 paper", "the third annotation");
            assert.strictEqual(R.now([user()]), ix, "the same index");
            const mine = asked.filter((x) => x[0]);
            assert.lengthOf(mine, 4, "four queries");
            assert.lengthOf(asked, 4, "and no other");
            assert.isTrue(mine.every((x) => /^SELECT /.test(x[1]) && x[2] === "ready"), "only once the page is there");
            await extra.eraseTx();
            await until(() => fact("ann") === "2 on 1 paper", "taken away");
            const note = new Zotero.Item("note");
            note.libraryID = user();
            note.parentItemID = items[0].id;
            note.setNote("<p>Wv 2</p>");
            await note.saveTx();
            await until(() => fact("notes") === "2 on 2 papers", "a note more");
            await note.eraseTx();
            await until(() => fact("notes") === "1 on 1 paper", "and less");
        }
        finally { DB.queryAsync = q; Object.assign(pace, was); }
    });
});
