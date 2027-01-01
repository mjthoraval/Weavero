/* global describe, it, before, after, assert, Zotero, wvT */

// Two forms open at once in the edit mode of a researcher's page (review of 1.4.0, 2026-12-31): what is typed in one and not saved
// stays when a link is added, or when another value is to be edited. No request leaves this file; invented people.

describe("Weavero — Researchers: two forms of the edit mode open at once", function () {
    this.timeout(60000);
    let wv, win, rec;
    const made = [];
    const q = (sel) => { const r = wv._wvPeopleRootOf(win); return r ? r.querySelector(sel) : null; };
    const view = () => wv._wvPeopleViewOf(win);
    const L = (fact, value, source, status, more) => Object.assign({ fact, value, source, status, date: "2026-12-01" }, more || {});
    const editor = () => q("[data-wv-pp-editing] input");
    const linkname = () => q("[data-wv-pp-focus='linkname']");
    const reset = (lines) => {
        rec.lines = lines;
        const v = view();
        v.editing = null; v.nameEdit = null; v.evEdit = null; v.evForm = null; v.linkDraft = null;
        v.sel = rec.id; v.pageEdit = true; v.pageEditFor = rec.id;
        wv._wvPeopleTabRender(win);
    };
    const type = (f, text) => { f.focus(); f.value = text; f.dispatchEvent(new win.Event("input", { bubbles: true })); };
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
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => q(".wv-pp-main[data-wv-pp-record='" + rec.id + "']"), 8000, 40), "their page");
        try { win.focus(); } catch (e) {}
    });

    after(async function () {
        try { reset([]); view().pageEdit = false; view().pageEditFor = null; } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        for (const id of made) { try { await wv._wvPeopleRemove(id); } catch (e) {} }
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    // ---- two forms at once

    it("a value typed and not saved stays when a link is added by its name, and is saved after", async function () {
        reset([L("position", "Professor", "me", "chosen")]);
        await wv._wvPeopleFactAct(win, rec.id, "position", "Professor", "edit");
        type(await wvT.waitFor(() => editor(), 3000, 20), "Drop catcher");
        type(linkname(), "Cy Brume");
        linkname().dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.isOk(await wvT.waitFor(() => rec.lines.some((l) => l.value === "Cy Brume"), 5000, 30), "the link added");
        await wvT.sleep(60);   // fixed-wait: the redraw after the save.
        assert.strictEqual(editor() && editor().value, "Drop catcher", "what was typed");
        assert.isTrue(await wv._wvPeoplePageEdit(win, false, "done"));
        assert.isTrue(rec.lines.some((l) => l.fact === "position" && l.value === "Drop catcher" && l.status === "chosen"), "Done saves it");
    });

    it("a value typed and not saved stays when a link is added by a pick in the list", async function () {
        const p = await person("Nevelsund", "Bo", []);
        reset([L("position", "Professor", "me", "chosen")]);
        await wv._wvPeopleFactAct(win, rec.id, "position", "Professor", "edit");
        type(await wvT.waitFor(() => editor(), 3000, 20), "Drop catcher");
        type(linkname(), "nevel");
        const opt = q(".wv-pp-pick:not([hidden]) .wv-pp-pickopt[data-wv-pp-person='" + p.id + "']");
        assert.isOk(opt, "offered");
        opt.click();
        assert.isOk(await wvT.waitFor(() => rec.lines.some((l) => String(l.fact).startsWith("link.")), 5000, 30), "the link added");
        await wvT.sleep(60);   // fixed-wait: the redraw after the save.
        assert.strictEqual(editor() && editor().value, "Drop catcher", "what was typed");
    });

    it("the other way round: a link's name typed and not added stays when a value is edited and saved", async function () {
        reset([L("position", "Professor", "me", "chosen")]);
        type(linkname(), "Cy Brume");
        await wv._wvPeopleFactAct(win, rec.id, "position", "Professor", "edit");
        const f = await wvT.waitFor(() => editor(), 3000, 20);
        assert.strictEqual(linkname().value, "Cy Brume", "with the value's field open");
        type(f, "Drop catcher");
        q("[data-wv-pp-editing] [data-wv-pp-do='save']").click();
        assert.isOk(await wvT.waitFor(() => !q("[data-wv-pp-editing]"), 5000, 30), "saved");
        assert.strictEqual(linkname().value, "Cy Brume", "after it");
        assert.isTrue(rec.lines.some((l) => l.fact === "position" && l.value === "Drop catcher"));
    });

    // ---- another value to be edited

    it("Edit on another value: the field with unsaved text stays, has the keyboard and says why; saved, the other one opens", async function () {
        reset([L("position", "Professor", "me", "chosen"), L("institution", "Rain Institute", "me", "chosen")]);
        await wv._wvPeopleFactAct(win, rec.id, "position", "Professor", "edit");
        type(await wvT.waitFor(() => editor(), 3000, 20), "Drop catcher");
        await wv._wvPeopleFactAct(win, rec.id, "institution", "Rain Institute", "edit");
        const box = () => q("[data-wv-pp-editing]");
        assert.deepEqual([box().getAttribute("data-wv-pp-editing"), editor().value], ["position", "Drop catcher"], "the field and its text");
        assert.strictEqual(win.document.activeElement, editor(), "the keyboard");
        const why = box().querySelector(".wv-pp-everr");
        assert.isOk(why, "the reason");
        assert.notInclude(why.textContent, "weavero-");
        box().querySelector("[data-wv-pp-do='save']").click();
        assert.isOk(await wvT.waitFor(() => !box(), 5000, 30), "saved");
        assert.isTrue(rec.lines.some((l) => l.fact === "position" && l.value === "Drop catcher" && l.status === "chosen"));
        await wv._wvPeopleFactAct(win, rec.id, "institution", "Rain Institute", "edit");
        assert.deepEqual([box().getAttribute("data-wv-pp-editing"), editor().value], ["institution", "Rain Institute"]);
    });

    it("Add on another value, and Add on the Data Sources page: the field with unsaved text stays, and a link's name typed too", async function () {
        reset([L("position", "Professor", "me", "chosen")]);
        await wv._wvPeopleFactAct(win, rec.id, "position", "Professor", "edit");
        type(await wvT.waitFor(() => editor(), 3000, 20), "Drop catcher");
        type(linkname(), "Cy Brume");
        const said = () => [q("[data-wv-pp-editing]") && q("[data-wv-pp-editing]").getAttribute("data-wv-pp-editing"), editor() && editor().value, linkname().value];
        const add = Array.from(wv._wvPeopleRootOf(win).querySelectorAll("[data-wv-pp-do='add']")).find((b) => b.closest("[data-wv-pp-fact]") && b.closest("[data-wv-pp-fact]").getAttribute("data-wv-pp-fact") !== "position");
        assert.isOk(add, "an Add button");
        add.click();
        assert.deepEqual(said(), ["position", "Drop catcher", "Cy Brume"], "Add");
        for (const fact of ["country", "link.advisor"]) {
            wv._wvPeopleSourcesDo(win, rec.id, "add", fact);
            assert.deepEqual(said(), ["position", "Drop catcher", "Cy Brume"], "Data Sources, " + fact);
        }
    });

    it("a field opened and left as it was gives way to the next one", async function () {
        reset([L("position", "Professor", "me", "chosen"), L("institution", "Rain Institute", "me", "chosen")]);
        await wv._wvPeopleFactAct(win, rec.id, "position", "Professor", "edit");
        assert.isOk(await wvT.waitFor(() => editor(), 3000, 20));
        await wv._wvPeopleFactAct(win, rec.id, "institution", "Rain Institute", "edit");
        assert.strictEqual(q("[data-wv-pp-editing]").getAttribute("data-wv-pp-editing"), "institution");
        assert.isNull(q(".wv-pp-everr"));
    });

    it("the reason the field stays is on a line of its own, inside its section, and nothing of the row leaves it", async function () {
        reset([L("position", "Professor", "me", "chosen")]);
        await wv._wvPeopleFactAct(win, rec.id, "position", "Professor", "edit");
        type(await wvT.waitFor(() => editor(), 3000, 20), "Drop catcher");
        await wv._wvPeopleFactAct(win, rec.id, "country", "", "edit");
        const why = await wvT.waitFor(() => q("[data-wv-pp-editing] .wv-pp-everr"), 3000, 20);
        assert.isOk(why, "the reason");
        const box = q("[data-wv-pp-editing]"), R = (e) => e.getBoundingClientRect(), row = R(box), said = R(why);
        for (const e of box.querySelectorAll("input, button")) {
            assert.isAtLeast(said.top, R(e).bottom - 1, "under " + (e.textContent || "the field"));
            assert.isAtMost(R(e).right, row.right + 1, "inside: " + (e.textContent || "the field"));
        }
        assert.isAtMost(said.right, row.right + 1, "the reason inside");
        assert.isAbove(said.width, 0.9 * row.width, "as wide as the row");
        assert.isAtMost(row.right, R(box.closest(".wv-pp-sec") || box.parentElement).right, "inside its section");
        assert.isAtMost(box.scrollWidth, box.clientWidth + 1, "nothing cut");
    });
});
