/* global describe, it, before, after, assert, Zotero, Components, IOUtils, PathUtils, wvT */

// The reader funnel's "Added By" has the name Zotero shows on an annotation, and keeps the annotations of that name. Its chip
// named the user who added the item, Zotero's filter compared the name stored in the annotation, and hid it (2026-12-27).
// The group is a local one of the runner's throwaway profile.
describe("Weavero — the reader's filter popup: Added By, and a tab closed with it open", function () {
    this.timeout(120000);
    const USER = "Wvada Uploader", OWN = "Wvold Penname", POPUP = "wv-reader-filter-popup-v2";
    let wv, win, group, att, reader, own, theirs;
    const idoc = () => reader._iframeWindow.document;
    const shown = () => (Components.utils.waiveXrays(reader._internalReader)._state.annotations || []).filter((a) => !a._hidden).map((a) => String(a.id)).sort();
    const open = async () => {
        wv._wvOpenReaderFilterPopup(reader, idoc(), idoc().querySelector(".wv-reader-filter-btn"));
        const p = await wvT.waitFor(() => idoc().getElementById(POPUP), 5000, 50);
        assert.isOk(p, "fixture: the popup");
        return p;
    };
    const chips = () => [...idoc().querySelectorAll("#" + POPUP + " .wv-rf-people-row .wv-filter-opt")].filter((b) => [USER, OWN].includes(b.textContent.trim()));
    const chip = (name) => { const b = chips().find((x) => x.textContent.trim() === name); assert.isOk(b, "the chip " + name + " among " + chips().map((x) => x.textContent)); return b; };
    const click = (el, alt) => el.dispatchEvent(new (idoc().defaultView).MouseEvent("click", { bubbles: true, cancelable: true, button: 0, altKey: !!alt }));

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvOpenReaderFilterPopup", "_wvCloseReaderFilterPopup", "_wvReaderNativeMatch", "_wvBmFilterCombined"]) wvT.method(m);
        win = Zotero.getMainWindow();
        if (!Zotero.Users.getCurrentUserID()) await Zotero.Users.setCurrentUserID(1);
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id: Zotero.Utilities.rand(100000, 900000), name: "WV-TEST names " + Zotero.Utilities.randomString(4), description: "", editable: true, filesEditable: true, version: 1 });
        await group.saveTx();
        const paper = /** @type {any} */ (new Zotero.Item("journalArticle"));
        paper.libraryID = group.libraryID; paper.setField("title", "WV-TEST names"); await paper.saveTx({ skipSelect: true });
        const path = PathUtils.join(PathUtils.tempDir, "wv-names-" + paper.id + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: paper.id });
        await IOUtils.remove(path, { ignoreAbsent: true });
        const by = 880000 + Zotero.Utilities.rand(1, 40000);
        await Zotero.Users.setName(by, USER);
        const mk = async (i, name) => {
            const a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = group.libraryID; a.parentID = att.id; a.annotationType = "highlight"; a.annotationText = "WV-TEST names " + i;
            a.annotationColor = "#ffd400"; a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|00040" + i + "|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390 - 20 * i, 400, 402 - 20 * i]] });
            if (name) a.annotationAuthorName = name;
            await a.saveTx({ skipSelect: true });
            await a.updateCreatedByUser(by, null);
            return a.key;
        };
        own = await mk(0, OWN); theirs = await mk(1, "");
        reader = await wvT.openReaderTab(att.id);
        assert.isOk(await wvT.waitFor(() => { try { return shown().length === 2 && !!idoc().querySelector(".wv-reader-filter-btn"); } catch (e) { return false; } }, 30000, 100), "fixture: both annotations, the funnel");
    });
    after(async function () {
        try { wvT.closeReaderTab(reader); } catch (e) { /* ignored: closed by its case */ }
        await group.eraseTx();
    });

    it("one chip per name shown on an annotation; the one clicked keeps its annotations", async function () {
        await open();
        assert.sameMembers(chips().map((b) => b.textContent.trim()), [OWN, USER]);
        for (const [name, key] of [[OWN, own], [USER, theirs]]) {
            click(chip(name));
            await wvT.waitFor(() => shown().length === 1, 3000, 50);
            assert.deepEqual(shown(), [key], name);
            click(chip(name));   // off again
            assert.isTrue(await wvT.waitFor(() => shown().length === 2, 3000, 50), "both again");
        }
    });
    it("Alt+click leaves out the annotations of that name, and only those", async function () {
        if (!idoc().getElementById(POPUP)) await open();
        click(chip(OWN), true);
        await wvT.waitFor(() => shown().length === 1, 3000, 50);
        assert.deepEqual(shown(), [theirs]);
        click(chip(OWN), true);
        assert.isTrue(await wvT.waitFor(() => shown().length === 2, 3000, 50), "both again");
        click(chip(OWN), true);
        await wvT.waitFor(() => shown().length === 1, 3000, 50);
        click(chip(OWN));
        assert.isTrue(await wvT.waitFor(() => shown().length === 2, 3000, 50), "a plain click on the excluded name: both again");
        wv._wvCloseReaderFilterPopup(idoc());
    });

    // In My Library Zotero keeps no names and such a filter leaves nothing out: reader-panels-review.spec.js.
    it("the list's filter still names people in a group: who added, who last changed", function () {
        const st = (patch) => Object.assign(wv._wvAnnPaneBlankState(), patch), state = wv._wvAnnPaneState(reader), was = Object.assign({}, state);
        try {
            Object.assign(state, st({ addedBy: [USER] }));
            assert.deepEqual(wv._wvAnnPaneHiddenKeys(reader), [own], "Added By");
            Object.assign(state, st({ addedByExcl: [USER] }));
            assert.deepEqual(wv._wvAnnPaneHiddenKeys(reader), [theirs], "not Added By");
            Object.assign(state, st({ modifiedBy: ["WV-TEST Someone"] }));
            assert.sameMembers(wv._wvAnnPaneHiddenKeys(reader), [own, theirs], "Modified By");
        }
        finally { Object.assign(state, was); }
    });

    it("a search in the bookmarks finds a folder by its name, with what it holds", function () {
        const tree = [{ id: "f", type: "folder", name: "Methods", children: [{ id: "b", type: "page", label: "p. 3" }] }, { id: "c", type: "page", label: "p. 4" }];
        assert.sameMembers([...wv._wvBmFilterCombined(tree, "methods", null).visible], ["f", "b"]);
    });

    // The popup's keys are heard in the main window too: the tab gone, they must not be.
    it("the tab closed with the popup open: Alt and Escape are the main window's again", async function () {
        await open();
        const taken = (key) => { const e = new win.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }); win.document.documentElement.dispatchEvent(e); return e.defaultPrevented; };
        assert.isTrue(taken("Alt"), "fixture: heard while it is open");
        win.Zotero_Tabs.close(reader.tabID);   // what the close-tab key does
        await wvT.sleep(1500);   // fixed-wait: Zotero has let the closed page go
        const keys = [taken("Alt"), taken("Escape")];
        win.document.documentElement.dispatchEvent(new win.PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
        assert.deepEqual({ keys, afterClick: taken("Alt") }, { keys: [false, false], afterClick: false });
    });
});
