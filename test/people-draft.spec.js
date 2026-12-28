/* global describe, it, before, after, afterEach, assert, Zotero, Services, wvT */

// What the user is typing outlives a look-up (draft140; the master 2026-12-22 18:35). A look-up draws the page again when it
// starts, when a source answers and when it ends, and each redraw makes the page's fields anew: the one-value editor went
// back to the old value (and selected it all, so the next key replaced it), a value the look-up no longer gives took its
// editor away, the Publications' search and the side pane's note lost the keyboard. Every form: its text, the keyboard, the
// caret. Then the whole record: a look-up that answers something else for every fact changes nothing the user said.
// No request leaves this file; invented people.

describe("Weavero — Researchers: what is being typed, and what the user said, outlive a look-up", function () {
    this.timeout(120000);
    let wv, win, doc, rec, answers = {}, gate = null;
    const undo = [];
    const ORCID = "0000-0002-1825-0097", OA = "A5000000001";
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const view = () => wv._wvPeopleViewOf(win);
    const stub = (name, fn) => { const own = Object.prototype.hasOwnProperty.call(wv, name), was = wv[name]; wv[name] = fn; undo.push(() => { if (own) wv[name] = was; else delete wv[name]; }); };
    const answer = async (url) => {
        if (gate) await gate;
        if (url.startsWith("https://pub.orcid.org/")) return answers.orcid || { person: {}, "activities-summary": {} };
        if (url.startsWith("https://api.openalex.org/works?") && answers.works) return { meta: { count: answers.works.length }, results: JSON.parse(JSON.stringify(answers.works)) };
        if (url.startsWith("https://api.openalex.org/works?") || url.startsWith("https://api.openalex.org/awards?")) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.openalex.org/")) return answers.openalex || { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra", orcid: "https://orcid.org/" + ORCID };
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/")) return { personnes: [] };
        if (url.startsWith("https://query.wikidata.org/")) return answers.wikidata || { results: { bindings: [] } };
        // Nothing there, as the ANR says it: an answer of another form is a failure (lib/people-answers.ts).
        if (/data\.gouv\.fr\//.test(url)) return { data: [], meta: { total: 0 } };
        return {};
    };
    const job = (role, org, country, from) => ({ summaries: [{ "employment-summary": { "role-title": role, "start-date": { year: { value: String(from) } }, organization: { name: org, address: { country } } } }] });
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source, status, date: "2026-12-01" }, more || {});
    const ids = () => [L("orcid", ORCID, "me", "chosen"), L("openalex", OA, "me", "chosen")];
    const reset = (lines) => {
        rec.lines = [...ids(), ...lines];
        const v = view();
        if (v) { v.editing = null; v.nameEdit = null; v.evEdit = null; v.evForm = null; v.linkDraft = null; v.tagDraft = null; v.wk.q = ""; v.pageEdit = true; v.pageEditFor = rec.id; }
        wv._wvPeopleCardSetEdit(win, null);
        wv._wvPeopleProfileAsk(win, null);
    };
    const page = (edit) => { const v = view(); v.sel = rec.id; v.pageEdit = edit; v.pageEditFor = edit ? rec.id : null; wv._wvPeopleTabRender(win); };
    /** The text field in `el`: itself, or the one inside Zotero's editable-text. */
    const inner = (el) => (el && el.localName === "editable-text" ? el.querySelector("textarea, input") : el);
    /** Type `text` in the field `find()` gives, the caret inside it, during a look-up; then its end. */
    const typeThrough = async (find, text, what) => {
        const f0 = await wvT.waitFor(() => inner(find()), 5000, 30);
        assert.isOk(f0, what + ": its field");
        await wvT.sleep(60);   // fixed-wait: a form's own first focus (a timer).
        let open;
        gate = new Promise((r) => { open = r; });
        const done = wv._wvPeopleRefresh(rec.id);
        try {
            await wvT.sleep(60);   // fixed-wait: the start's redraw and its timers.
            const f = inner(find()), tools = f.closest(".wv-pp-ptool"), mag = tools && tools.querySelector("[data-wv-pp-tfind]");
            // The Publications' search is folded to its magnifier in this window: opened by it, as a reader does.
            if (mag && mag.getClientRects().length) mag.click(); else f.focus();
            f.value = text;
            f.setSelectionRange(2, 4);
            f.dispatchEvent(new win.Event("input", { bubbles: true }));
            wv._wvPeopleTabRender(win); // what a source's answer does
            await wvT.sleep(60);   // fixed-wait: its timers.
            check(find, text, what + ", during it");
        }
        finally { open(); gate = null; await done; }
        await wvT.sleep(120);   // fixed-wait: the end's redraws and their timers.
        check(find, text, what + ", after it");
    };
    const check = (find, text, what) => {
        const f = inner(find());
        assert.isOk(f, what + ": the field is there");
        assert.strictEqual(f.value, text, what + ": the text");
        const ae = doc.activeElement;
        assert.isTrue(ae === f || f.contains(ae), what + ": the keyboard, on " + (ae && ae.localName + "." + ae.className));
        assert.deepEqual([f.selectionStart, f.selectionEnd], [2, 4], what + ": the caret");
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRefresh", "_wvPeopleTabRender", "_wvPeopleNameEditStart", "_wvPeopleCardSetEdit", "_wvPeopleProfileAsk", "_wvPeopleClipText"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        stub("_wvPeopleGet", (url) => answer(String(url)));
        stub("_wvPeopleClipText", () => "");
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        rec.check = false;
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']"), 8000, 40), "their page");
        try { win.focus(); } catch (e) {}
    });

    afterEach(function () { answers = {}; gate = null; });

    after(async function () {
        try { reset([]); view().pageEdit = false; } catch (e) {}
        for (const u of undo.reverse()) { try { u(); } catch (e) {} }
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    const editor = () => q("[data-wv-pp-editing] input");

    it("a value being edited", async function () {
        reset([L("position", "Professor", "me", "chosen")]);
        view().editing = { fact: "position", value: "Professor" };
        page(true);
        assert.isOk(await wvT.waitFor(() => (editor() && doc.activeElement === editor() ? true : null), 3000, 20), "opened with the keyboard");
        assert.deepEqual([editor().value, editor().selectionStart, editor().selectionEnd], ["Professor", 0, 9], "and its text selected");
        await typeThrough(editor, "Drop catcher", "a value");
    });

    it("a value being edited that the look-up no longer gives", async function () {
        reset([L("position", "Professor", "orcid", "confirmed")]);
        answers.orcid = { "activities-summary": { employments: { "affiliation-group": [job("Dean", "Elsewhere", "NL", 2020)] } } };
        view().editing = { fact: "position", value: "Professor" };
        page(true);
        await typeThrough(editor, "Drop catcher", "a value gone");
        const sb = q("[data-wv-pp-editing] [data-wv-pp-do='save']");
        sb.click();
        assert.isOk(await wvT.waitFor(() => rec.lines.find((l) => l.fact === "position" && l.source === "me"), 5000, 30), "saved");
        assert.deepEqual(rec.lines.filter((l) => l.fact === "position" && l.status === "chosen").map((l) => [l.value, l.source]), [["Drop catcher", "me"]]);
    });

    // rev-people-pane, finding 4 (pplrev141, 2026-12-23): Done made the source's value the user's own.
    it("Done on a value opened and left as it was writes nothing; one that was changed is saved", async function () {
        const mine = () => rec.lines.filter((l) => l.fact === "position" && l.source === "me").map((l) => l.value);
        const open = async () => {
            view().pageEdit = true; view().pageEditFor = rec.id;
            view().editing = { fact: "position", value: "Professor" };
            page(true);
            assert.isOk(await wvT.waitFor(() => editor(), 3000, 20), "the field");
        };
        reset([L("position", "Professor", "orcid", "confirmed", { years: "2018\u2013" })]);
        await open();
        assert.isTrue(await wv._wvPeoplePageEdit(win, false, "done"));
        assert.deepEqual(mine(), []);
        assert.strictEqual(rec.lines.find((l) => l.fact === "position").status, "confirmed");
        await open();
        editor().value = "Drop catcher";
        editor().dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isTrue(await wv._wvPeoplePageEdit(win, false, "done"));
        assert.deepEqual(mine(), ["Drop catcher"]);
        view().pageEdit = true; view().pageEditFor = rec.id;
    });

    // review349 G8 (2026-12-26): the field closed on an identifier with a digit missing, and nothing said why.
    it("an identifier with a digit missing keeps its field, what was typed and the reason; the right one closes it", async function () {
        reset([]);
        rec.lines = rec.lines.filter((l) => l.fact !== "idref");
        view().editing = { fact: "idref", value: null };
        page(true);
        const put = async (text) => {
            const f = await wvT.waitFor(() => editor(), 3000, 20);
            f.value = text;
            f.dispatchEvent(new win.Event("input", { bubbles: true }));
            q("[data-wv-pp-editing] [data-wv-pp-do='save']").click();
        };
        await put("0269");
        const why = await wvT.waitFor(() => q("[data-wv-pp-editing] .wv-pp-everr"), 3000, 20);
        assert.isOk(why, "the reason");
        assert.isAbove(why.getBoundingClientRect().height, 5, "drawn");
        assert.notInclude(why.textContent, "weavero-");
        assert.strictEqual(editor().value, "0269");
        assert.isFalse(await wv._wvPeoplePageEdit(win, false, "done"), "Done stays");
        await put("026927608");
        assert.isOk(await wvT.waitFor(() => !q("[data-wv-pp-editing]"), 3000, 20), "closed");
        assert.deepEqual(rec.lines.filter((l) => l.fact === "idref").map((l) => l.value), ["026927608"]);
    });

    it("a new value", async function () {
        reset([]);
        view().editing = { fact: "web", value: null };
        page(true);
        await typeThrough(editor, "https://ondarra.example.org/", "a new value");
    });

    it("the name's two fields", async function () {
        for (const k of ["last", "first"]) {
            reset([]);
            page(false);
            wv._wvPeopleNameEditStart(win);
            await typeThrough(() => q("[data-wv-pp-name='" + k + "']"), "Ondarrabia", "the " + k + " name");
            wv._wvPeopleNameEditCancel(win);
        }
    });

    it("an event, an evidence, a contact, a custom field, a link, a tag, a profile's address", async function () {
        const forms = {
            "an event's what": [() => { view().evEdit = { rec: rec.id, id: null, date: "", what: "", where: "", link: "", note: "", err: "" }; }, () => q("[data-wv-pp-evfield='what']")],
            "an event's note": [() => { view().evEdit = { rec: rec.id, id: null, date: "", what: "", where: "", link: "", note: "", err: "" }; }, () => q("[data-wv-pp-evfield='note']")],
            "an evidence's link": [() => { view().evForm = { rec: rec.id, fact: "position", value: "Professor", ref: undefined, link: "", quote: "", err: "" }; }, () => q("[data-wv-pp-evf='link']")],
            "an evidence's quote": [() => { view().evForm = { rec: rec.id, fact: "position", value: "Professor", ref: undefined, link: "", quote: "", err: "" }; }, () => q("[data-wv-pp-evf='quote']")],
            "a contact": [() => wv._wvPeopleCardSetEdit(win, { card: "contact", rec: rec.id, id: null, kind: "address", label: "work", custom: "", value: "", err: "" }), () => q("[data-wv-pp-cfield='value']")],
            "a custom field's label": [() => wv._wvPeopleCardSetEdit(win, { card: "custom", rec: rec.id, id: null, kind: "email", label: "", custom: "", value: "", err: "" }), () => q("[data-wv-pp-cfield='label']")],
            "a link's name": [() => {}, () => q("[data-wv-pp-focus='linkname']")],
            "a tag": [() => {}, () => q("[data-wv-pp-focus='tagadd']")],
            "a profile's address": [() => wv._wvPeopleProfileAsk(win, { id: rec.id, at: "ids" }), () => q("[data-wv-pp-ask='ids'] input")],
        };
        const bad = [];
        for (const [what, [open, find]] of Object.entries(forms)) {
            reset([L("position", "Professor", "me", "chosen")]);
            open();
            page(true);
            try { await typeThrough(find, "wv draft text", what); } catch (e) { bad.push(String(e)); }
        }
        assert.deepEqual(bad, []);
    });

    // An advisor whose doctorate is later than theirs is asked about: after No, the next redraw emptied the field.
    it("a link whose dates do not fit: No keeps the letters and the researcher picked, and Done adds nothing; Yes adds it and empties the field", async function () {
        const elder = await wv._wvPeopleCreate("Nevelsund", "Bo");
        let asked = 0, yes = false;
        try {
            elder.check = false;
            elder.lines = [L("phd.year", "2005", "me", "chosen")];
            await wv._wvPeopleSave([elder]);
            reset([L("phd.year", "1999", "me", "chosen")]);
            page(true);
            const f = () => q("[data-wv-pp-focus='linkname']"), kind = () => q("[data-wv-pp-linktype]"), advisors = () => rec.lines.filter((l) => l.fact === "link.advisor");
            const opt = () => q(".wv-pp-pick:not([hidden]) .wv-pp-pickopt[data-wv-pp-person='" + elder.id + "']");
            wv._wvPromptOverride = { confirm: () => { asked++; return yes; } };
            kind().value = "link.advisor";
            const letters = () => { f().focus(); f().value = "nevel"; f().dispatchEvent(new win.Event("input", { bubbles: true })); };
            letters();
            assert.isOk(opt(), "offered");
            opt().click();
            assert.strictEqual(asked, 1, "asked");
            assert.deepEqual(advisors(), []);
            assert.strictEqual(f().value, "nevel");
            const keys = doc.activeElement === f(), picked = !!opt() && opt().getAttribute("aria-selected") === "true";
            wv._wvPeopleTabRender(win);
            assert.deepEqual([f().value, kind().value], ["nevel", "link.advisor"], "the letters, after a redraw too");
            assert.isTrue(keys, "the keyboard");
            assert.isTrue(picked, "the researcher, picked still");
            const marked = await wvT.waitFor(() => (opt() && opt().getAttribute("aria-selected") === "true" ? true : null), 2000, 30);
            // The letters are part of a name that was refused: no link of their own.
            assert.isTrue(await wv._wvPeoplePageEdit(win, false, "done"));
            assert.deepEqual({ marked: !!marked, added: advisors().map((l) => l.value) }, { marked: true, added: [] }, "picked still after a redraw, and Done after No");
            yes = true;
            page(true);
            kind().value = "link.advisor";
            letters();
            opt().click();
            assert.isOk(await wvT.waitFor(() => (advisors().length ? true : null), 5000, 30), "added");
            assert.strictEqual(asked, 2);
            assert.isOk(await wvT.waitFor(() => (f() && f().value === "" ? true : null), 5000, 30), "the field empty");
            assert.isNull(view().linkDraft);
        }
        finally {
            delete wv._wvPromptOverride;
            reset([]);
            await wv._wvPeopleRemove(elder.id);
        }
    });

    it("the Publications' search", async function () {
        reset([]);
        // Every look-up gives it: the field is there with the list.
        answers = { works: [{ id: "https://openalex.org/W1", doi: "https://doi.org/10.5555/draft.1", display_name: "A made-up work", publication_year: 2020, type: "article", cited_by_count: 0,
            authorships: [{ author: { id: "https://openalex.org/" + OA, display_name: "Ute Ondarra" } }] }] };
        await wv._wvPeopleRefresh(rec.id);
        page(false);
        await typeThrough(() => q(".wv-pp-bpane search-textbox"), "made-up", "the search");
        // Redraws one after the other, each before the list of the last is there (what a look-up's end does).
        for (let i = 0; i < 3; i++) wv._wvPeopleTabRender(win);
        await wvT.waitFor(() => (q(".wv-pp-bpane search-textbox") && doc.activeElement !== doc.documentElement && doc.activeElement !== doc.body ? true : null), 3000, 30);
        check(() => q(".wv-pp-bpane search-textbox"), "made-up", "the search, three redraws");
        // The user goes elsewhere: the keyboard stays there.
        wv._wvPeopleTabRender(win);
        const other = q(".wv-pp-nav input, .wv-pp-nav search-textbox, .wv-pp-side [tabindex='0']");
        assert.isOk(other, "somewhere else to go");
        other.focus();
        const went = doc.activeElement;
        await wvT.sleep(400);   // fixed-wait: the list drawn, nothing taken.
        assert.strictEqual(doc.activeElement, went, "the keyboard left where the user went");
        view().wk.q = "";
    });

    it("the note beside the table", async function () {
        reset([]);
        const v = view();
        v.pageEdit = false; v.pageEditFor = null; v.sel = null; v.view = "table"; v.paneSel = rec.id; v.checked = new Set();
        wv._wvPeopleTabRender(win);
        const note = () => { const e = q("[data-wv-pp-panenotes]"); if (!e) wv._wvPeoplePaneFill(win); return e; };
        await typeThrough(note, "wv note being typed", "the note");
        assert.strictEqual(rec.notes, "wv note being typed", "kept");
        rec.notes = "";
    });

    // The pane is filled again once the libraries' items are loaded: the caret was then nowhere, and Ctrl+Z the library's.
    it("the note and a new tag beside the table, the pane filled again when the libraries' items are loaded", async function () {
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeoplePaneWorksReady"), was = wv._wvPeoplePaneWorksReady, bad = [];
        /** @type {any} */
        let ready = null;
        wv._wvPeoplePaneWorksReady = () => new Promise((r) => { ready = r; });
        try {
            for (const key of ["panenotes", "tagadd"]) {
                reset([]);
                const v = view();
                v.pageEdit = false; v.pageEditFor = null; v.sel = null; v.view = "table"; v.paneSel = rec.id; v.checked = new Set();
                v.paneTagAdd = key === "tagadd" ? rec.id : null;
                v.paneTagsOpen = true;
                wv._wvPeopleTabRender(win);
                const find = () => q(".wv-pp-pane [data-wv-pp-focus='" + key + "']");
                const f = await wvT.waitFor(() => inner(find()), 5000, 30);
                assert.isOk(f, key + ": its field");
                f.focus();
                f.value = "wv typed here";
                f.setSelectionRange(2, 4);
                f.dispatchEvent(new win.Event("input", { bubbles: true }));
                v.paneWkWait = null;
                wv._wvPeoplePaneWorksWait(win, rec.id);
                ready();
                assert.isOk(await wvT.waitFor(() => (inner(find()) && inner(find()) !== f ? true : null), 5000, 30), key + ": the pane filled again");
                await wvT.sleep(60);   // fixed-wait: the new field's own timers.
                try { check(find, "wv typed here", key); } catch (e) { bad.push(String(e)); }
            }
            assert.deepEqual(bad, []);
        }
        finally {
            if (own) wv._wvPeoplePaneWorksReady = was; else delete wv._wvPeoplePaneWorksReady;
            const v = view();
            v.paneWkWait = null; v.paneTagAdd = null; v.tagDraft = null;
            rec.notes = "";
            wv._wvPeopleTabRender(win);
        }
    });

    it("a look-up that answers something else for every fact leaves what the user said as it was", async function () {
        const mine = { "position": "Drop catcher", "institution": "Rain Institute", "country": "IS", "phd.institution": "University of Mist", "phd.country": "FI", "phd.year": "1999", "phd.thesis": "On fog", "birth.year": "1970",
            "web": "https://mine.example.org/", "topics": "Puddles", "grant": "My own grant", "name.other": "U. Regen", "scholar": "AbCdEfGhIjKl", "link.advisor": "Alma Nube", "link.coadvisor": "Bo Nevel", "link.postdoc": "Cy Brume", "link.lab": "Di Mlha", "link.linked": "Ed Ceo", "link.student": "Fi Sis" };
        reset([
            ...Object.entries(mine).map(([f, val]) => L(f, val, "me", "chosen")),
            // Kept from a source, and said to be wrong.
            L("web", "https://kept.example.org/", "orcid", "chosen"), L("topics", "Kept topic", "zbmath", "chosen"), L("name.other", "Kept Form", "openalex", "chosen"), L("grant", "Kept grant", "openalex", "chosen"),
            L("institution", "Wrong Institute", "orcid", "rejected"), L("birth.year", "1901", "wikidata", "rejected"), L("web", "https://wrong.example.org/", "orcid", "rejected"), L("name.other", "Wrong Form", "openalex", "rejected"),
        ]);
        Object.assign(rec, { nameBy: "me", notes: "A note.\nTwo lines.", tags: ["rain", "to invite"], contact: [{ id: "c1", kind: "email", label: "work", value: "ute@example.org" }], custom: [{ id: "f1", label: "Office", value: "12" }],
            events: [{ id: "e1", date: "2026-11-25", what: "Seminar", where: "Here" }], hiddenWorks: [{ id: "W9", title: "Not theirs", at: "2026-12-01" }], notSame: ["pother"], followed: true });
        await wv._wvPeopleSave([rec]);
        const said = (r) => JSON.parse(JSON.stringify({ name: [r.last, r.first, r.nameBy], notes: r.notes, tags: r.tags, contact: r.contact, custom: r.custom, events: r.events, hiddenWorks: r.hiddenWorks, notSame: r.notSame, followed: r.followed,
            lines: r.lines.filter((l) => l.source === "me" || l.status === "chosen" || l.status === "rejected").map((l) => [l.fact, l.value, l.source, l.status].join(" | ")).sort() }));
        const before = said(rec);
        assert.isAtLeast(before.lines.length, 29);
        answers.openalex = { id: "https://openalex.org/" + OA, display_name: "Otto Anderson", display_name_alternatives: ["O. Anderson", "Wrong Form"], orcid: "https://orcid.org/" + ORCID,
            last_known_institutions: [{ id: "https://openalex.org/I1", display_name: "Other University", country_code: "NL" }], affiliations: [] };
        answers.orcid = { person: { name: { "given-names": { value: "Otto" }, "family-name": { value: "Anderson" } }, "researcher-urls": { "researcher-url": [{ url: { value: "https://other.example.org/" } }, { url: { value: "https://wrong.example.org/" } }] } },
            "activities-summary": { employments: { "affiliation-group": [job("Dean", "Wrong Institute", "NL", 2020)] },
                educations: { "affiliation-group": [{ summaries: [{ "education-summary": { "role-title": "PhD", "end-date": { year: { value: "2005" } }, organization: { name: "Other PhD School", address: { country: "NL" } } } }] }] } } };
        answers.wikidata = { results: { bindings: [{ p: { value: "http://www.wikidata.org/entity/Q99000001" }, pBirth: { value: "1901-01-01T00:00:00Z" } }] } };
        const r = await wv._wvPeopleRefresh(rec.id);
        assert.deepEqual(r.errors, []);
        for (const [f, val] of [["institution", "Other University"], ["position", "Dean"], ["phd.year", "2005"], ["web", "https://other.example.org/"]]) assert.isOk(rec.lines.find((l) => l.fact === f && l.value === val && l.source !== "me"), "answered: " + f);
        assert.deepEqual(said(rec), before);
        // On disk too.
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        rec = wv._wvPeopleGetRec(rec.id);
        assert.deepEqual(said(rec), before, "read again");
    });
});
