/* global describe, it, before, after, afterEach, assert, Zotero, wvT */
// The Researchers, Suggested and Library Overview tabs belong to no session: a switch, or New Session, closed them with the
// documents of the session it left, and nothing brought them back (found by hand 2026-12-25). They stay open as they are.
describe("Weavero — a session switch leaves Weavero's own page tabs open", function () {
    this.timeout(120000);
    let wv, win, a, b, rec, doc0, pins0;
    const native = () => !!wvT.nativeWindows();
    const tabs = () => win.Zotero_Tabs._tabs;
    const docs = () => tabs().filter((t) => t.data && t.data.itemID).map((t) => t.data.itemID);
    const pages = () => tabs().filter((t) => /^wv(people|suggested|libover)/.test(String(t.type)));
    const session = (id, it) => ({ id, name: id, created: 1, modified: 1, lastUsed: 1, tabGroups: [], windows: [{ kind: "main", tabs: [
        { type: "reader", title: id, libraryID: it.libraryID, itemKey: it.key, location: null, selected: true }] }] });
    const shows = async (want, what) => {
        await wvT.waitFor(() => docs().join() === want.join(), 20000, 50);
        assert.deepEqual(docs(), want, what);
    };
    const settled = () => wvT.waitFor(() => !wv._wvTabSessionSwitching, 20000, 50);

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvTabSessionSwitch", "_wvTabSessionNewEmpty", "_wvPeopleTabOpen", "_wvPeopleTabClose", "_wvPeopleViewOf", "_wvSgOpen", "_wvLoOpen"]) wvT.method(m);
        win = Zotero.getMainWindows()[0];
        await wv._wvTabSessionInit();
        doc0 = JSON.stringify(wv._wvTabSessionDoc);
        pins0 = JSON.stringify(wv._pinnedTabsGet());
        a = await wvT.createTestPDFItem("wv-pages-a");
        b = await wvT.createTestPDFItem("wv-pages-b");
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Wvpages", "Ana");
        await wv._wvPeopleSave([rec]);
    });
    const start = async () => {
        wv._wvTabSessionDoc = { version: 1, activeSessionId: "a", zpin: 1, sessions: [session("a", a), session("b", b)] };
        await wv._wvTabSessionPersist();
        await Zotero.Reader.open(a.id, null, /** @type {any} */ (native() ? { window: win } : { openInBackground: false }));
        await shows([a.id], "fixture: session a's document");
        const t = wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(t, "fixture: the Researchers tab");
        return t.id;
    };
    afterEach(async function () {
        await settled();
        for (const t of tabs().filter((x) => !String(x.type).startsWith("library")).map((x) => x.id)) { try { win.Zotero_Tabs.close(t); } catch (e) {} }
        wv._pinnedTabsSet(JSON.parse(pins0));
        wv._wvTabSessionDoc = JSON.parse(doc0);
        await wv._wvTabSessionPersist();
        await wvT.sleep(300);   // fixed-wait: the closes above finish their tab-notifier work
    });
    after(async function () {
        try { await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(a, b);
    });

    it("a switch and back: the same Researchers tab, on the same page; the documents change", async function () {
        const id = await start();
        for (const [to, item] of [["b", b], ["a", a]]) {
            await wv._wvTabSessionSwitch(to);
            await settled();
            await shows([item.id], "session " + to + "'s document, alone");
            assert.deepEqual(pages().map((t) => t.id), [id], to + ": the tab is there, once");
            assert.strictEqual(wv._wvPeopleViewOf(win).sel, rec.id, to + ": on the researcher's page");
            const s = wv._wvTabSessionDoc.sessions.find((x) => x.id === to);
            assert.lengthOf(s.windows.flatMap((w) => w.tabs || []), 1, to + ": not in the session");
        }
    });
    it("New Session", async function () {
        const id = await start();
        await wv._wvTabSessionNewEmpty(win);
        await settled();
        await shows([], "no document");
        assert.deepEqual(pages().map((t) => t.id), [id]);
    });
    it("Suggested and Library Overview too", async function () {
        const id = await start();
        const more = [wv._wvSgOpen(win, {}), wv._wvLoOpen(win, {})].filter(Boolean).map((t) => t.id);
        assert.lengthOf(more, 2, "fixture: both tabs");
        await wv._wvTabSessionSwitch("b");
        await settled();
        await shows([b.id], "session b's document");
        assert.sameMembers(pages().map((t) => t.id), [id, ...more]);
    });
});
