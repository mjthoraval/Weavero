/* global describe, it, before, after, afterEach, assert, Zotero, wvT */

// Edit on a link of a researcher's page (an advisor, a student), when the link bears ids (review of 1.4.0, 2026-12-31).
// Another person typed: the ids of the one before never stay, and the name typed is never dropped. The same person written
// better: the ids stay, the new spelling is stored and shown. No request leaves this file; invented people.

describe("Weavero — Researchers: a link's name edited, when the link has ids", function () {
    this.timeout(60000);
    let wv, win, rec, want = 0;
    const made = [], asked = [];
    const FACT = "link.advisor", REF = { openalex: "A5000000011" };
    // The question's buttons, as confirmEx numbers them.
    const SAME = 0, OTHER = 2;
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const view = () => wv._wvPeopleViewOf(win);
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source, status, date: "2026-12-01" }, more || {});
    const editor = () => q("[data-wv-pp-editing] input");
    const reset = (lines) => {
        rec.lines = lines;
        const v = view();
        v.editing = null; v.nameEdit = null; v.evEdit = null; v.evForm = null; v.linkDraft = null;
        v.sel = rec.id; v.pageEdit = true; v.pageEditFor = rec.id;
        asked.length = 0;
        wv._wvPeopleTabRender(win);
    };
    /** The links standing: the name and the ids each line has. */
    const standing = () => rec.lines.filter((l) => l.fact === FACT && l.status !== "rejected").map((l) => [l.value, l.ref || null]);
    /** The names the page's rows are of. */
    const rows = () => Array.from(wv._wvPeopleRootOf(win).querySelectorAll("[data-wv-pp-sec='links'] [data-wv-pp-fact='" + FACT + "'] .wv-pp-val[data-shown='true']")).map((r) => r.getAttribute("data-value"));
    const type = (f, text) => { f.focus(); f.value = text; f.dispatchEvent(new win.Event("input", { bubbles: true })); };
    /** Edit on the link, as its button does; `text` typed; Save. */
    const retype = async (value, ref, text) => {
        await wv._wvPeopleFactAct(win, rec.id, FACT, value, "edit", ref);
        const f = await wvT.waitFor(() => editor(), 3000, 20);
        assert.isOk(f, "the field");
        assert.strictEqual(f.value, value, "opened with the name");
        type(f, text);
        q("[data-wv-pp-editing] [data-wv-pp-do='save']").click();
        assert.isOk(await wvT.waitFor(() => !q("[data-wv-pp-editing]"), 5000, 30), "saved and closed");
    };
    const person = async (last, first, lines) => {
        const r = await wv._wvPeopleCreate(last, first);
        made.push(r.id);
        r.check = false;
        r.lines = lines;
        await wv._wvPeopleSave([r]);
        return r;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleFactAct", "_wvPeopleFactEdit", "_wvPeoplePageEdit", "_wvPeopleTabRender"]) wvT.method(m);
        win = Zotero.getMainWindow();
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Ondarra", "Ute");
        made.push(rec.id);
        rec.check = false;
        wv._wvPromptOverride = { confirm: () => true, confirmEx: (...a) => { asked.push(String(a[2])); return want; } };
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']"), 8000, 40), "their page");
        try { win.focus(); } catch (e) {}
    });

    afterEach(function () { want = SAME; });

    after(async function () {
        try { reset([]); view().pageEdit = false; view().pageEditFor = null; } catch (e) {}
        delete wv._wvPromptOverride;
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const id of made) { try { await wv._wvPeopleRemove(id); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    // ---- another person

    it("a link the user made, another person typed: that name is stored, without the ids of the one before", async function () {
        want = OTHER;
        reset([L(FACT, "Alma Nube", "me", "chosen", { ref: { ...REF } })]);
        await retype("Alma Nube", REF, "Bo Nevel");
        assert.deepEqual(standing(), [["Bo Nevel", null]]);
    });

    it("a link a source gave, another person typed: that name is stored, without the ids of the one before", async function () {
        want = OTHER;
        reset([L(FACT, "Alma Nube", "wikidata", "suggested", { ref: { ...REF } })]);
        await retype("Alma Nube", REF, "Bo Nevel");
        assert.deepEqual(standing(), [["Bo Nevel", null]]);
    });

    it("another person who is a researcher of the list: their own ids go on the link", async function () {
        want = OTHER;
        await person("Nevelsund", "Ada", [L("openalex", "A5000000012", "me", "chosen")]);
        reset([L(FACT, "Alma Nube", "me", "chosen", { ref: { ...REF } })]);
        await retype("Alma Nube", REF, "Ada Nevelsund");
        assert.deepEqual({ asked: asked.length, standing: standing() }, { asked: 1, standing: [["Ada Nevelsund", { openalex: "A5000000012" }]] });
    });

    it("the question names both; Cancel writes nothing and leaves the field open with what was typed, from Done too", async function () {
        want = 1;
        reset([L(FACT, "Alma Nube", "me", "chosen", { ref: { ...REF } })]);
        await wv._wvPeopleFactAct(win, rec.id, FACT, "Alma Nube", "edit", REF);
        type(await wvT.waitFor(() => editor(), 3000, 20), "Bo Nevel");
        q("[data-wv-pp-editing] [data-wv-pp-do='save']").click();
        assert.isOk(await wvT.waitFor(() => asked.length === 1, 3000, 20), "asked");
        assert.include(asked[0], "Alma Nube");
        assert.include(asked[0], "Bo Nevel");
        assert.notInclude(asked[0], "weavero-");
        assert.isFalse(await wv._wvPeoplePageEdit(win, false, "done"), "Done stays");
        wv._wvPeopleTabRender(win);
        assert.strictEqual(editor() && editor().value, "Bo Nevel", "after a redraw too");
        assert.deepEqual(standing(), [["Alma Nube", REF]]);
    });

    it("the years alone changed: the same person, without a question", async function () {
        reset([L(FACT, "Alma Nube", "me", "chosen", { ref: { ...REF } })]);
        await retype("Alma Nube", REF, "Alma Nube (1999)");
        assert.deepEqual({ asked: asked.length, standing: standing(), years: rec.lines.map((l) => l.years) }, { asked: 0, standing: [["Alma Nube", REF]], years: ["1999"] });
    });

    // ---- the same person, written better

    it("a link the user made, the same person written better: the ids stay, the new spelling is stored and shown", async function () {
        want = SAME;
        reset([L(FACT, "Alma Nube", "me", "chosen", { ref: { ...REF } })]);
        await retype("Alma Nube", REF, "Alma Nubbe");
        assert.deepEqual(standing(), [["Alma Nubbe", REF]]);
        assert.deepEqual(rows(), ["Alma Nubbe"]);
    });

    it("a link a source gave, the same person written better: the source's line stays, the new spelling is the one shown", async function () {
        want = SAME;
        reset([L(FACT, "Alma Nube", "wikidata", "suggested", { ref: { ...REF } })]);
        await retype("Alma Nube", REF, "Alma Nubbe");
        assert.deepEqual(standing(), [["Alma Nube", REF], ["Alma Nubbe", REF]]);
        assert.deepEqual(rows(), ["Alma Nubbe"]);
    });

    it("an accent or a capital put right is the same person, without a question", async function () {
        reset([L(FACT, "Alma Nube", "me", "chosen", { ref: { ...REF } })]);
        await retype("Alma Nube", REF, "Alma Nubé");
        assert.deepEqual({ asked: asked.length, standing: standing() }, { asked: 0, standing: [["Alma Nubé", REF]] });
    });
});
