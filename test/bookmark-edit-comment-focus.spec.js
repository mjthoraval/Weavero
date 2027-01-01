/* global describe, it, before, afterEach, after, assert, Zotero, wvT */
// Edit Bookmark from the bookmarks dropdown: a comment typed after a click in its field went into the title (found by hand
// 2026-12-28). The dropdown stands open behind the window, and a press in the window counted as one outside the dropdown.
describe("Weavero — Edit Bookmark: what is typed after a click in Comment goes there", function () {
    this.timeout(30000);
    let wv, win, doc, bm;
    const TITLE = "WV-TEST title";
    const panel = () => doc.getElementById("wv-bm-editdlg-panel");
    const title = () => panel().querySelector("input"), comment = () => panel().querySelector("textarea");
    const drop = () => Array.from(doc.querySelectorAll("panel")).find((p) => p.id !== "wv-bm-editdlg-panel" && p.querySelector(".wv-bm-scroll"));
    const where = () => { const a = doc.activeElement; return a === comment() ? "comment" : a === title() ? "title" : String(a && (a.id || a.localName)); };
    const edit = async () => {
        await wv._bmEditBookmarkDialog(win, bm);
        assert.isOk(await wvT.waitFor(() => panel() && panel().state === "open", 5000, 20), "fixture: the window is open");
    };
    /** A click in Comment, then a letter: where the focus is, and both fields. */
    const typeInComment = async () => {
        assert.isOk(await wvT.waitFor(() => where() === "title", 3000, 20), "fixture: the title has the focus first");
        wvT.realClick(win, comment());
        await wvT.sleep(200); // fixed-wait: a focus taken back late is the fault
        const at = where();
        wvT.realKey(win, "x");
        await wvT.sleep(100); // fixed-wait: the letter's input
        return { at, title: title().value, comment: comment().value };
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_bmEditBookmarkDialog", "_openBookmarksPopup", "_bmHidePopup", "_bmRootArray"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        await wv._bmInit();
        bm = { id: "wv-test-editfocus", type: "url", url: "https://example.com/wv", label: TITLE, created: new Date().toISOString() };
        wv._bmRootArray().push(bm);
        await wv._bmPersistSilent();
    });
    afterEach(function () {
        panel()?.remove();
        try { wv._bmHidePopup(win); } catch (e) {}
    });
    after(async function () { await wv._bmRemove(bm.id); wvT.pointerAway(win); });

    it("control: with no dropdown", async function () {
        await edit();
        assert.deepEqual(await typeInComment(), { at: "comment", title: TITLE, comment: "x" });
    });
    it("from the dropdown", async function () {
        wv._openBookmarksPopup(doc.querySelector(".wv-bm-tb-button") || doc.getElementById("zotero-tb-add"));
        assert.isOk(await wvT.waitFor(() => drop() && drop().state === "open", 5000, 20), "fixture: the dropdown is open");
        await edit();
        assert.deepEqual(await typeInComment(), { at: "comment", title: TITLE, comment: "x" });
    });
    it("a field taken at once keeps the focus: the title does not take it back", async function () {
        await edit();
        comment().focus();
        await wvT.sleep(300); // fixed-wait: the title's own focus comes 50 ms after the opening
        assert.strictEqual(where(), "comment");
    });
});
