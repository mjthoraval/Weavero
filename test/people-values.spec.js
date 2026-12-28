/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// The facts of a researcher whose sources differ (srcdis140). MJT 2026-12-22 15:02, framing the card "Sources disagree" at
// the head of the page: "I do not understand why Sources disagree is a title here?"; 16:43: "Or even better, in a tab on the
// right pane?", "So that it is shown only when the number on the tab says that something need to be checked."; 16:49: "The
// pane is only for deciding when sources disagree". So: a third tab of the upper right column, Sources disagree, there only
// while there is something to decide, its number how many; each fact with its values, "Use This" on each, the profile in view
// beside it. Nothing moves under the pointer: a fact decided keeps its lines, with Undo on the value kept, until the tab is
// left. On the fact's own row a quiet mark ("2 values") opens the tab there. Several values true at the same time (two institutions, two countries) are no disagreement: "2 more" on the row,
// its values in place. The rule: test/unit/people-differ.unit.ts. The details pane: people-contacts.spec.js 1b, 1c.

describe("Weavero — Researchers: the facts to decide in the Sources disagree tab, marked on their rows; several values at once in place", function () {
    this.timeout(90000);
    let wv, win, doc, rec, same, several, size;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const txt = (el) => String((el && el.textContent) || "").replace(/[⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source, status, date: "2026-12-20" }, more || {});
    const field = (f) => q(".wv-pp-main [data-wv-pp-fact='" + f + "']");
    const mark = (f) => { const x = field(f); return x && x.querySelector(".wv-pp-vmark"); };
    const box = (f) => { const x = field(f); return x && x.querySelector(".wv-pp-vbox"); };
    const utab = () => { const p = q(".wv-pp-main .wv-pp-upane"); return p && p.getAttribute("data-wv-pp-utab"); };
    const utabs = () => qa(".wv-pp-main .wv-pp-uhead .wv-pp-ptab").map((b) => txt(b.querySelector(".wv-pp-ptablab")) + ((b.querySelector(".wv-pp-ptabn") && " " + txt(b.querySelector(".wv-pp-ptabn"))) || ""));
    const disTab = () => q(".wv-pp-main .wv-pp-uhead [data-wv-pp-ptabof='disagree']");
    const disRow = (f) => q(".wv-pp-main .wv-pp-decide [data-wv-pp-decide='" + f + "']");
    const disFacts = () => qa(".wv-pp-main .wv-pp-decide [data-wv-pp-decide]").map((e) => e.getAttribute("data-wv-pp-decide"));
    const btn = (f, value) => Array.from(disRow(f).querySelectorAll(".wv-pp-vopt")).find((o) => o.getAttribute("data-value") === value).querySelector("button");
    const word = (b) => txt(Array.from(b.querySelectorAll("span")).find((x) => !x.hasAttribute("aria-hidden")));
    const optsOf = (host) => Array.from(host.querySelectorAll(".wv-pp-vopt")).map((o) => [txt(o.querySelector(".wv-pp-vtext")), word(o.querySelector("button")), txt(o.querySelector(".wv-pp-vsrc"))]);
    const click = (el, detail) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, detail: detail || 1 }));
    const shown = (el) => { if (!el) return false; const r = el.getBoundingClientRect(), t = q(".wv-pp-main .wv-pp-ptop").getBoundingClientRect(); return r.height > 0 && r.top >= t.top - 1 && r.bottom <= t.bottom + 1; };
    const open = async (id, edit) => {
        wv._wvPeopleTabOpen(win, { personID: id, edit: !!edit });
        const sel = ".wv-pp-main[data-wv-pp-record='" + id + "'][data-wv-pp-mode='" + (edit ? "edit" : "view") + "']";
        assert.isOk(await wvT.waitFor(() => (q(sel) ? true : null), 8000, 40), "the page: " + sel);
    };
    const key = (el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleFactAct", "_wvPpValuesMark", "_wvPpValuesSet", "_wvPpDecideDraw", "_wvPpDecideGo", "_wvPpDecide", "_wvPpDecideLeave", "_wvPeopleUtabOf", "_wvPeopleDisagreeOpen"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        // Two columns with room: the tab beside the profile, whatever another file left.
        for (const k of ["split", "split.state", "psplit", "psplit.state"]) Services.prefs.clearUserPref("extensions.zotero.weavero.people." + k);
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1700, 1200);
        await wvT.waitFor(() => (win.innerWidth >= 1500 ? true : null), 3000, 50);
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        same = await wv._wvPeopleCreate("Valsame", "Ada");
        same.check = false;
        same.lines.push(L("institution", "King Abdullah University of Science and Technology (KAUST)", "orcid", "confirmed"),
            L("institution", "King Abdullah University of Science and Technology", "scholar", "suggested"));
        rec = await wv._wvPeopleCreate("Valdiff", "Bo");
        rec.check = false;
        rec.lines.push(
            L("orcid", "0000-0002-1825-0097", "me", "chosen"),
            L("position", "Professor", "orcid", "confirmed"),
            L("institution", "Imaginary Institute of Flows and of Everything That Moves", "orcid", "confirmed"),
            L("institution", "University of Nowhere", "scholar", "suggested", { date: "2026-12-19" }),
            L("phd.year", "1992", "orcid", "confirmed"), L("phd.year", "1993", "wikidata", "suggested"),
            L("web", "https://a.example/", "orcid", "confirmed"), L("web", "https://b.example/", "openalex", "suggested", { isNew: true }),
            L("link.advisor", "Zoe Advisor", "wikidata", "suggested", { isNew: true }));
        // Someone listed at three places in two countries, the ones shown given by two sources.
        several = await wv._wvPeopleCreate("Valmore", "Cy");
        several.check = false;
        several.lines.push(L("institution", "University of Nowhere", "scholar", "confirmed"), L("institution", "University of Nowhere", "orcid", "confirmed"),
            L("institution", "Imaginary Institute for Flows", "scholar", "suggested"), L("institution", "Nowhere Center for Fluids", "scholar", "suggested"),
            L("country", "NL", "scholar", "confirmed"), L("country", "NL", "orcid", "confirmed"), L("country", "DE", "scholar", "suggested"));
        await wv._wvPeopleSave([same, rec, several]);
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("the institution of the shot, its acronym in one source: no card, no mark, one value, nobody listed for it", async function () {
        await open(same.id);
        assert.isNull(q("[data-wv-pp-sec='disagree']"), "no Sources disagree card");
        assert.isNull(q(".wv-pp-main .wv-pp-vmark"), "no mark");
        assert.deepEqual(qa(".wv-pp-main [data-wv-pp-fact='institution'] .wv-pp-val").map((e) => e.getAttribute("data-value")), ["King Abdullah University of Science and Technology (KAUST)"]);
        assert.isFalse(wv._wvPeopleDisagreeTexts().has(same.id), "not in the view");
        assert.isTrue(wv._wvPeopleDisagreeTexts().has(rec.id), "the one whose sources differ is");
    });

    it("three institutions, two countries: no tab, nobody listed; \"2 more\" on the row, its tooltip the others and their source; a click opens them in place, Escape closes them", async function () {
        await open(several.id);
        assert.deepEqual(utabs(), ["Overview", "Notes"], "nothing to decide: no third tab");
        assert.isNull(q(".wv-pp-main .wv-pp-decide"), "nor its panel");
        assert.isFalse(wv._wvPeopleDisagreeTexts().has(several.id), "not in the view");
        assert.deepEqual(qa(".wv-pp-main .wv-pp-vmark").map((m) => m.closest("[data-wv-pp-fact]").getAttribute("data-wv-pp-fact") + ": " + txt(m)).sort(), ["country: 1 more", "institution: 2 more"]);
        const tip = (f) => mark(f).getAttribute("title").replace(/[⁦-⁩]/g, "").split("\n");
        assert.deepEqual(tip("institution"), ["Other institutions:", "Imaginary Institute for Flows", "Nowhere Center for Fluids", "From: Google Scholar, read on 2026-12-20"]);
        assert.strictEqual(tip("country")[0], "Other countries:");
        assert.strictEqual(tip("country")[1], "Germany");
        const top = () => field("country").getBoundingClientRect().top, y0 = top();
        mark("institution").click();
        const b = box("institution");
        assert.isOk(b, "open");
        assert.strictEqual(mark("institution").getAttribute("aria-expanded"), "true");
        assert.isAbove(top(), y0, "in place: what follows moves down now, not before");
        assert.deepEqual(optsOf(b), [
            ["University of Nowhere", "Use This", "Google Scholar, ORCID"], ["Imaginary Institute for Flows", "Use This", "Google Scholar"], ["Nowhere Center for Fluids", "Use This", "Google Scholar"]]);
        assert.strictEqual(b.querySelector(".wv-pp-vsrc").getAttribute("title").replace(/[⁦-⁩]/g, ""), "Google Scholar · 2026-12-20, ORCID · 2026-12-20", "the days in the tooltip");
        // Its button and its sources beside a value's first line, however long it is; one column each.
        const long = b.querySelectorAll(".wv-pp-vtext")[1], was = long.textContent;
        long.textContent = "Imaginary Institute for Flows, Drops, Bubbles, Films, Jets and Everything Else That Moves in a Very Long Name of Its Own";
        const rows = Array.from(b.querySelectorAll(".wv-pp-vopt")).map((o) => ({ t: o.querySelector(".wv-pp-vtext").getBoundingClientRect(), u: o.querySelector("button").getBoundingClientRect(), s: o.querySelector(".wv-pp-vsrc").getBoundingClientRect() }));
        for (const r of rows) {
            assert.isAtMost(r.t.right, r.u.left, "the value before its button");
            assert.isBelow(r.u.top, r.t.top + 12, "the button on the first line");
            assert.isBelow(r.s.top, r.t.top + 12, "the sources too");
            assert.closeTo(r.u.left, rows[0].u.left, 1, "one column");
        }
        long.textContent = was;
        wv._wvPeopleTabRender(win);
        assert.isOk(await wvT.waitFor(() => (box("institution") && box("institution") !== b ? true : null), 4000, 30), "still open after a redraw");
        const first = box("institution").querySelector("button");
        first.focus();
        key(first, "Escape");
        assert.isNull(box("institution"), "closed");
        assert.strictEqual(doc.activeElement, mark("institution"), "the focus on the mark");
        assert.closeTo(top(), y0, 1, "back as it was");
        // The other one is the right one: said once, nothing left on the row.
        mark("institution").click();
        Array.from(box("institution").querySelectorAll(".wv-pp-vopt")).find((o) => o.getAttribute("data-value") === "Imaginary Institute for Flows").querySelector("button").click();
        assert.isOk(await wvT.waitFor(() => (field("institution") && !mark("institution") && txt(field("institution").querySelector(".wv-pp-vtext")) === "Imaginary Institute for Flows" ? true : null), 6000, 40), "the value taken");
    });

    it("the years beside a value, quieter, its tooltip what they mean; each source's own when they differ; none for a country; in the row and in the tab", async function () {
        const y = await wv._wvPeopleCreate("Valyears", "Di");
        try {
            y.check = false;
            y.lines.push(L("institution", "University of Nowhere", "orcid", "confirmed", { years: "2023–" }), L("institution", "University of Nowhere", "scholar", "suggested", { years: "2024–2026" }),
                L("institution", "Imaginary Institute for Flows", "scholar", "suggested", { years: "2019–2021" }), L("institution", "Nowhere Center for Fluids", "wikidata", "suggested"),
                L("country", "NL", "orcid", "confirmed"), L("country", "NL", "scholar", "suggested"), L("country", "DE", "scholar", "suggested"),
                L("link.advisor", "Zoe Advisor", "openalex", "suggested", { isNew: true, years: "2001–2004" }));
            await wv._wvPeopleSave([y]);
            await open(y.id);
            const years = (host) => Array.from(host.querySelectorAll(".wv-pp-vopt")).map((o) => Array.from(o.querySelectorAll(".wv-pp-vyears > span")).map((s) => [txt(s), s.getAttribute("title").replace(/[\u2066-\u2069]/g, "")]));
            mark("institution").click();
            const b = box("institution"), got = years(b);
            assert.sameDeepMembers(got[0], [["ORCID 2023–", "Since 2023"], ["Google Scholar 2024–2026", "From 2024 to 2026"]]);
            assert.deepEqual(got.slice(1), [[["2019–2021", "From 2019 to 2021"]], []]);
            const val = b.querySelector(".wv-pp-vtext"), ys = val.querySelector(".wv-pp-vyears"), src = b.querySelector(".wv-pp-vsrc");
            assert.notStrictEqual(win.getComputedStyle(ys).color, win.getComputedStyle(val).color, "quieter");
            assert.isAtMost(ys.getBoundingClientRect().right, src.getBoundingClientRect().left, "before the sources");
            mark("country").click();
            assert.deepEqual(years(box("country")), [[], []], "a country has none");
            disTab().click();
            const row = await wvT.waitFor(() => (disRow("link.advisor") && disRow("link.advisor").getClientRects().length ? disRow("link.advisor") : null), 4000, 30);
            assert.isOk(row, "the tab");
            assert.deepEqual(years(row), [[["2001–2004", "Years from: OpenAlex"]]]);
        }
        finally {
            // The tab chosen is kept for the next researcher.
            const o = q(".wv-pp-main .wv-pp-uhead [data-wv-pp-ptabof='overview']");
            if (o) o.click();
            await wv._wvPeopleRemove(y.id);
        }
    });

    it("facts to decide: the tab last, named as the left pane's list, its number how many, Overview shown; the mark on a row quiet, at its end, its tooltip each value with its source", async function () {
        await open(rec.id);
        assert.isNull(q("[data-wv-pp-track='profile'] [data-wv-pp-sec='disagree']"), "no card");
        assert.deepEqual(utabs(), ["Overview", "Notes", "Sources disagree 4"]);
        assert.strictEqual(utab(), "overview", "Overview by default, whatever the number");
        assert.deepEqual(disTab().getAttribute("title").split("\n"), ["Sources disagree", "4 facts to check"]);
        assert.strictEqual(disTab().getAttribute("aria-label"), "Sources disagree 4");
        assert.strictEqual(q(".wv-pp-decide").getClientRects().length, 0, "its content not shown");
        assert.deepEqual(disFacts().sort(), ["institution", "link.advisor", "phd.year", "web"]);
        assert.deepEqual(qa(".wv-pp-main .wv-pp-vmark").map((m) => m.closest("[data-wv-pp-fact]").getAttribute("data-wv-pp-fact") + ": " + txt(m)).sort(), ["institution: 2 values", "phd.year: 2 values", "web: 1 new"]);
        const m = mark("institution"), row = m.closest(".wv-pp-val"), vt = row.querySelector(".wv-pp-vtext");
        assert.strictEqual(m.localName, "button");
        assert.deepEqual(m.getAttribute("title").replace(/[⁦-⁩]/g, "").split("\n"), ["2 values: the sources disagree",
            "Imaginary Institute of Flows and of Everything That Moves (ORCID · 2026-12-20)", "University of Nowhere (Google Scholar · 2026-12-19)"]);
        const lines = vt.getClientRects(), last = lines[lines.length - 1], mb = m.getBoundingClientRect();
        // The mark begins where the words end: its left and their right are one place, but the right is a sum of two rounded
        // numbers, up to 0.0001 px more where a letter's width is no whole number of pixels (Windows).
        assert.isOk(mb.left >= last.right - 0.5 || mb.top >= last.bottom - 4, "after the value's last word: the mark " + JSON.stringify(mb) + ", the value's lines " + JSON.stringify(Array.from(lines)) + ", its row " + JSON.stringify(row.getBoundingClientRect()));
        assert.isAtMost(row.getBoundingClientRect().height, Math.ceil(vt.getBoundingClientRect().height) + 20, "the value has the row's whole width");
        assert.isAtMost(m.getBoundingClientRect().right, field("institution").getBoundingClientRect().right + 1, "inside the card");
        assert.isBelow(parseFloat(win.getComputedStyle(m).fontSize), parseFloat(win.getComputedStyle(vt).fontSize), "smaller than the value");
        assert.notStrictEqual(win.getComputedStyle(m).color, win.getComputedStyle(vt).color, "quieter");
        assert.isOk((await win.fetch("chrome://zotero/skin/16/universal/input-dual.svg")).ok, "Zotero ships its drawing");
        assert.lengthOf(qa(".wv-pp-main .wv-pp-vbox"), 0, "nothing open");
        // The mark costs its row no height.
        const plain = field("position").getBoundingClientRect().height, one = field("phd.year").getBoundingClientRect().height;
        assert.isAtMost(Math.abs(one - plain), 1.5, "a marked row as high as another: " + one + " / " + plain);
    });

    it("a click on the mark: the tab, at that fact, marked for a moment, nothing moved on the left; the keyboard goes there with it", async function () {
        await open(rec.id);
        const y0 = field("phd.year").getBoundingClientRect().top, t0 = disTab().getBoundingClientRect().top;
        click(mark("phd.year"));
        assert.strictEqual(utab(), "disagree");
        assert.strictEqual(disTab().getAttribute("aria-selected"), "true");
        assert.isOk(disRow("phd.year").hasAttribute("data-wv-pp-lit"), "marked");
        assert.isOk(shown(disRow("phd.year")), "in view");
        assert.isNull(box("phd.year"), "nothing opened in the row");
        assert.closeTo(field("phd.year").getBoundingClientRect().top, y0, 1, "the profile stays");
        assert.closeTo(disTab().getBoundingClientRect().top, t0, 1, "the row of tabs too");
        assert.deepEqual(optsOf(disRow("institution")), [
            ["Imaginary Institute of Flows and of Everything That Moves", "Use This", "ORCID · 2026-12-20"], ["University of Nowhere", "Use This", "Google Scholar · 2026-12-19"]]);
        const says = (f) => Array.from(disRow(f).querySelectorAll(".wv-pp-vopt")).map((o) => txt(o.querySelector(".wv-pp-vshown")));
        assert.deepEqual(says("institution"), ["shown", ""], "the value the page shows now");
        assert.deepEqual(says("web").filter(Boolean), [], "not of a fact with several");
        const pr = q(".wv-pp-decide").getBoundingClientRect();
        for (const e of disRow("institution").querySelectorAll(".wv-pp-vsrc")) assert.isAtMost(e.getBoundingClientRect().right, pr.right + 1, "inside");
        assert.isOk(await wvT.waitFor(() => (disRow("phd.year").hasAttribute("data-wv-pp-lit") ? null : true), 4000, 60), "only for a moment");
        // From the keyboard: Enter on a button is a click without a pointer (detail 0).
        wv._wvPeopleUtabSet(win, "overview");
        mark("institution").focus();
        mark("institution").click();
        assert.strictEqual(utab(), "disagree");
        assert.strictEqual(doc.activeElement, disRow("institution").querySelector("button"), "on its first button");
    });

    it("Use This: the value taken, its row on the left marked; the number one less; the fact keeps its lines, Undo where the button was, the focus on it; a double-click takes nothing back", async function () {
        assert.strictEqual(utab(), "disagree");
        const facts = disFacts(), b = btn("institution", "University of Nowhere"), r0 = b.getBoundingClientRect(), y0 = disRow("phd.year").getBoundingClientRect().top;
        const w0 = new Map(Array.from(disRow("institution").querySelectorAll(".wv-pp-vopt")).map((o) => [o.getAttribute("data-value"), o.querySelector(".wv-pp-vtext").getBoundingClientRect().width]));
        b.focus();
        click(b);
        assert.isOk(await wvT.waitFor(() => (field("institution") && !mark("institution") && txt(field("institution").querySelector(".wv-pp-vtext")) === "University of Nowhere" ? true : null), 6000, 40), "the value taken");
        assert.deepEqual(utabs(), ["Overview", "Notes", "Sources disagree 3"]);
        assert.strictEqual(utab(), "disagree", "still there");
        assert.deepEqual(disFacts(), facts, "every fact at its place");
        const u = btn("institution", "University of Nowhere"), r1 = u.getBoundingClientRect();
        assert.strictEqual(word(u), "Undo");
        for (const e of ["left", "top", "width", "height"]) assert.closeTo(r1[e], r0[e], 1, "Undo where Use This was: " + e);
        assert.closeTo(disRow("phd.year").getBoundingClientRect().top, y0, 1, "nothing moved under the pointer");
        assert.strictEqual(word(btn("institution", "Imaginary Institute of Flows and of Everything That Moves")), "Use This", "the other can still be chosen");
        assert.isNull(disRow("institution").querySelector(".wv-pp-vshown"), "decided: \"kept by you\" alone");
        // Whatever the font: the words "shown" and "kept by you" have their place before and after (GitHub's Ubuntu: a long
        // value went from two lines to one, and Undo 17 px up).
        for (const o of disRow("institution").querySelectorAll(".wv-pp-vopt")) assert.closeTo(o.querySelector(".wv-pp-vtext").getBoundingClientRect().width, w0.get(o.getAttribute("data-value")), 1, "the room of a value: " + o.getAttribute("data-value"));
        assert.isOk(await wvT.waitFor(() => (field("institution").hasAttribute("data-wv-pp-lit") ? true : null), 2000, 20), "the fact marked on the left");
        assert.isOk(await wvT.waitFor(() => (doc.activeElement === btn("institution", "University of Nowhere") ? true : null), 3000, 30), "the focus");
        assert.deepEqual(rec.lines.filter((l) => l.fact === "institution").map((l) => l.status).sort(), ["alternative", "chosen"]);
        // Undo changes the record at once, before it is saved: nothing to wait for.
        click(u, 2);
        assert.deepEqual(rec.lines.filter((l) => l.fact === "institution").map((l) => l.status).sort(), ["alternative", "chosen"], "the second click of a double-click");
    });

    it("Undo: the fact as it was, to decide again; the other tab chosen: what was decided goes from the list", async function () {
        click(btn("institution", "University of Nowhere"));
        assert.isOk(await wvT.waitFor(() => (mark("institution") && utabs()[2] === "Sources disagree 4" ? true : null), 6000, 40), "back");
        assert.deepEqual(rec.lines.filter((l) => l.fact === "institution").map((l) => [l.source, l.status]).sort(), [["orcid", "confirmed"], ["scholar", "suggested"]], "its lines as before");
        assert.deepEqual(optsOf(disRow("institution")).map((o) => o[1]), ["Use This", "Use This"]);
        click(btn("institution", "University of Nowhere"));
        assert.isOk(await wvT.waitFor(() => (!mark("institution") ? true : null), 6000, 40), "decided");
        click(q("[data-wv-pp-ptabof='notes']"));
        assert.strictEqual(utab(), "notes");
        assert.deepEqual(disFacts().sort(), ["link.advisor", "phd.year", "web"], "the three left");
        click(disTab());
        assert.isNull(disRow("institution"));
    });

    it("opened from the \"Sources disagree\" view: the page on that tab, that page alone, at the first fact; All data sources opens the page of that name", async function () {
        wv._wvPeopleUtabSet(win, "overview");
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, {});
        wv._wvPeopleDisagreeOpen(win, rec.id);
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + rec.id + "'][data-wv-pp-mode='view']") && utab() === "disagree" ? true : null), 6000, 40), "on the tab");
        // The page may be drawn more than once as it opens: the fact of now is marked.
        assert.isOk(await wvT.waitFor(() => (disRow(disFacts()[0]) && disRow(disFacts()[0]).hasAttribute("data-wv-pp-lit") ? true : null), 1200, 30), "at the first");
        await open(several.id);
        assert.strictEqual(utab(), "overview", "another researcher: the tab chosen before");
        await open(rec.id);
        click(mark("phd.year"));
        const all = q(".wv-pp-decide .wv-pp-ds-link");
        assert.strictEqual(txt(all), "All data sources");
        click(all);
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-ds]") ? true : null), 6000, 40), "the Data Sources page");
    });

    it("the last fact decided: the number goes, the tab stays and says so, Undo there; left, it goes; opened again, Overview and Notes only", async function () {
        wv._wvPeopleTabClose(win);
        wv._wvPeopleTabOpen(win, {});
        wv._wvPeopleDisagreeOpen(win, rec.id);
        assert.isOk(await wvT.waitFor(() => (disFacts().length === 3 ? true : null), 6000, 40), "three left");
        assert.isNull(q(".wv-pp-dnone"), "not said before");
        const facts = disFacts();
        for (let i = 0; i < 3; i++) {
            click(disRow(facts[i]).querySelector("button"));
            assert.isOk(await wvT.waitFor(() => (disRow(facts[i]) && disRow(facts[i]).hasAttribute("data-wv-pp-decided") ? true : null), 6000, 40), facts[i]);
        }
        assert.deepEqual(utabs(), ["Overview", "Notes", "Sources disagree"], "no number");
        assert.strictEqual(utab(), "disagree", "the tab stays");
        assert.deepEqual(disFacts(), facts, "every fact at its place");
        assert.strictEqual(txt(q(".wv-pp-dnone")), "Nothing left to decide.");
        assert.strictEqual(q(".wv-pp-dnone").getAttribute("role"), "status");
        assert.lengthOf(qa(".wv-pp-main .wv-pp-vmark"), 0, "no mark left");
        assert.isFalse(wv._wvPeopleDisagreeTexts().has(rec.id), "nor in the view");
        // The last one taken back, and decided again.
        click(q(".wv-pp-decide [data-wv-pp-decide='" + facts[2] + "'] [data-wv-pp-do='undo']"));
        assert.isOk(await wvT.waitFor(() => (utabs()[2] === "Sources disagree 1" && !q(".wv-pp-dnone") ? true : null), 6000, 40), "one again");
        click(disRow(facts[2]).querySelector("button"));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-dnone") ? true : null), 6000, 40), "none");
        click(q("[data-wv-pp-ptabof='overview']"));
        assert.deepEqual(utabs(), ["Overview", "Notes"], "left: gone");
        assert.isNull(q(".wv-pp-decide"));
        assert.strictEqual(utab(), "overview");
        await open(several.id);
        await open(rec.id);
        assert.deepEqual(utabs(), ["Overview", "Notes"]);
    });

    it("a draw of the page that starts while another takes the old one out: one page, the last one", async function () {
        // From outside any DOM event, as a timer's or an observer's: the elements' own callbacks then let waiting promises run.
        await new Promise((done) => Services.tm.dispatchToMainThread(() => {
            try { wv._wvPeopleTabOpen(win, { personID: rec.id }); wv._wvPeopleTabRender(win); wv._wvPeopleTabRender(win); }
            finally { done(null); }
        }));
        await open(rec.id);
        // The one before may stay over it until its list is read (people-redraw-blank.spec.js), no longer.
        assert.lengthOf(Array.from(doc.querySelectorAll(".wv-pp-root:not([data-wv-pp-held])")), 1);
        assert.isOk(await wvT.waitFor(() => (doc.querySelectorAll(".wv-pp-root").length === 1 ? true : null), 8000, 40), "one page left");
    });

    it("left for the list and opened again: what was decided is not brought back", async function () {
        rec.lines = rec.lines.filter((l) => l.fact !== "phd.year").concat([L("phd.year", "1992", "orcid", "confirmed"), L("phd.year", "1993", "wikidata", "suggested")]);
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleDisagreeOpen(win, rec.id);
        assert.isOk(await wvT.waitFor(() => (disRow("phd.year") ? true : null), 6000, 40), "to decide");
        click(disRow("phd.year").querySelector("button"));
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-dnone") ? true : null), 6000, 40), "decided");
        const v = wv._wvPeopleViewOf(win);
        v.sel = null;
        wv._wvPeopleTabRender(win);
        wv._wvPeopleTableOpen(win, rec.id, false);
        assert.isOk(await wvT.waitFor(() => (q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']") ? true : null), 6000, 40), "opened again");
        assert.deepEqual(utabs(), ["Overview", "Notes"]);
        assert.strictEqual(utab(), "overview");
    });

    it("a narrow row: the drawing and the number, the whole name for a screen reader and in the tooltip", async function () {
        rec.lines = rec.lines.filter((l) => l.fact !== "phd.year").concat([L("phd.year", "1992", "orcid", "confirmed"), L("phd.year", "1993", "wikidata", "suggested")]);
        await wv._wvPeopleSave([rec]);
        await open(rec.id);
        const main = q(".wv-pp-main[data-wv-pp-record]");
        try {
            const lab = () => disTab().querySelector(".wv-pp-ptablab").getClientRects().length;
            main.style.maxWidth = main.style.width = "860px";
            assert.isOk(await wvT.waitFor(() => (lab() ? true : null), 3000, 30), "860: the name");
            main.style.maxWidth = main.style.width = "400px";
            assert.isOk(await wvT.waitFor(() => (lab() ? null : true), 3000, 30), "400: no name");
            assert.isAbove(disTab().querySelector(".wv-pp-ptabn").getBoundingClientRect().width, 0, "its number");
            assert.isAbove(disTab().querySelector(".wv-pp-ptabicon").getBoundingClientRect().width, 0, "its drawing");
            assert.strictEqual(disTab().getAttribute("aria-label"), "Sources disagree 1");
            assert.match(disTab().getAttribute("title"), /^Sources disagree\n1 fact to check$/);
        }
        finally { main.style.maxWidth = main.style.width = ""; }
    });

    it("the edit mode: the same mark on the value's row, no button (every value is there with its own)", async function () {
        rec.lines = rec.lines.filter((l) => l.fact !== "phd.year").concat([L("phd.year", "1992", "orcid", "confirmed"), L("phd.year", "1993", "wikidata", "suggested")]);
        await wv._wvPeopleSave([rec]);
        await open(rec.id, true);
        assert.isNull(q(".wv-pp-main .wv-pp-upane"), "no tabs in the edit mode");
        const m = mark("phd.year");
        assert.isOk(m, "marked");
        assert.strictEqual(m.localName, "span");
        assert.strictEqual(txt(m), "2 values");
        assert.isNull(box("phd.year"));
        assert.lengthOf(Array.from(field("phd.year").querySelectorAll(".wv-pp-val")), 2, "both values, each with its buttons");
    });
});
