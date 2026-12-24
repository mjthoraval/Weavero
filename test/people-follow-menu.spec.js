/* global describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// Follow on an author, DEC-48 (MJT 2026-12-15, page states FA1 / FA2; Q7): the right-click of an author in the
// item pane's Info section gets ONE entry, Follow / Unfollow, in the words of the Researchers row menu. With no
// record of that name, Follow makes one (To check) and follows it in one step, no tab opened. When several records
// match, Follow ▸ lists them, one entry per record with what tells them apart, then New Researcher…, as Zotero's
// Add to Collection ▸. A name matched by initials only is never followed on a guess. The pure decision is
// test/unit/feeds-follow.unit.ts ("Follow on an author"); this file drives the entries MenuManager holds
// (people.ts _wvPeopleRegisterMenu) with the context Zotero gives them. Written before the code (feeds48, slice 2b).

describe("Weavero — Researchers: Follow on an author's right-click (DEC-48)", function () {
    this.timeout(60000);
    let wv, doc, item, orig = null, one, two1, two2;
    const peoplePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const byName = (last, first) => (wv._wvPeopleAllSync() || []).filter((r) => r.last === last && r.first === first);
    const followEntry = () => wv._wvPeopleMenus.find((m) => m.menuType === "menuitem" && m.l10nID === "weavero-people-row-menu");
    const pickEntry = () => wv._wvPeopleMenus.find((m) => m.menuType === "submenu");
    /** The context Zotero hands a creator row's entries (itemBox.js: fieldName creator-N-..., the item). */
    const ctxFor = (index) => {
        const c = { fieldName: "creator-" + index + "-lastName", items: [item], menuElem: doc.createXULElement("menuitem"), v: null, en: null };
        c.setVisible = (v) => { c.v = v; };
        c.setEnabled = (e) => { c.en = e; };
        return c;
    };
    const show = (entry, c) => { entry.onShowing(null, c); return c; };
    const label = (c) => c.menuElem.getAttribute("label");
    let tabCalls = [];

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleLoad", "_wvPeopleCreate", "_wvPeopleSetFlag", "_wvPeopleTabOpen"]) wvT.method(m);
        if (!Array.isArray(wv._wvPeopleMenus)) wvT.absent("plugin._wvPeopleMenus");
        doc = Zotero.getMainWindow().document;
        try { orig = await IOUtils.readUTF8(peoplePath()); } catch (e) { orig = null; }
        try { await IOUtils.remove(peoplePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        one = await wv._wvPeopleCreate("Wvhone", "Bo");
        await wv._wvPeopleSetFlag(one.id, "check", false);
        two1 = await wv._wvPeopleCreate("Wvhtwo", "Cy");
        two2 = await wv._wvPeopleCreate("Wvhtwo", "Cy");
        await wv._wvPeopleSetFlag(two2.id, "check", false);
        item = new Zotero.Item("journalArticle");
        item.setField("title", "Wvh follow menu");
        item.setCreators([
            { firstName: "Ann", lastName: "Wvhnone", creatorType: "author" },
            { firstName: "Bo", lastName: "Wvhone", creatorType: "author" },
            { firstName: "Cy", lastName: "Wvhtwo", creatorType: "author" },
        ]);
        await item.saveTx();
        // The tab opener, stubbed on the instance: what it is asked for is the test.
        wv._wvPeopleTabOpen = function (_win, o) { tabCalls.push(o || {}); return null; };
    });

    after(async function () {
        // The switch-over mark's copy goes too: _wvFdSettingsGet reads it when settings.json has no mark, and a later
        // feeds spec in the same profile would run "switched over" (review of c59cfad9, Minor 6).
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "feeds", "move.json"), { ignoreAbsent: true }); } catch (e) {}
        delete wv._wvPeopleTabOpen;
        try { if (item) await item.eraseTx(); } catch (e) {}
        try {
            if (orig == null) await IOUtils.remove(peoplePath(), { ignoreAbsent: true });
            else await IOUtils.writeUTF8(peoplePath(), orig);
        } catch (e) {}
        wv._wvPeopleDB = null;
    });

    it("one record of that name: Follow, then Unfollow, on that record; no Follow ▸", async function () {
        assert.ok(followEntry() && pickEntry(), "the two entries are registered");
        let c = show(followEntry(), ctxFor(1));
        assert.isTrue(c.v, "shown");
        assert.equal(label(c), "Follow");
        assert.equal(c.menuElem.id, "wv-pp-mi-follow");
        assert.isFalse(show(pickEntry(), ctxFor(1)).v, "no Follow ▸ for one record");
        await followEntry().onCommand(null, ctxFor(1));
        assert.isTrue(wv._wvPeopleGetRec(one.id).followed, "followed");
        c = show(followEntry(), ctxFor(1));
        assert.equal(label(c), "Unfollow");
        await followEntry().onCommand(null, ctxFor(1));
        assert.isFalse(wv._wvPeopleGetRec(one.id).followed, "unfollowed");
    });

    it("no record of that name: Follow makes one, To check and followed, and opens no tab", async function () {
        tabCalls = [];
        const c = show(followEntry(), ctxFor(0));
        assert.isTrue(c.v);
        assert.equal(label(c), "Follow");
        await followEntry().onCommand(null, ctxFor(0));
        const made = byName("Wvhnone", "Ann");
        assert.lengthOf(made, 1, "one record made");
        assert.isTrue(made[0].followed, "followed");
        assert.isTrue(made[0].check, "To check");
        assert.equal(made[0].from && made[0].from.key, item.key, "it remembers the item it came from");
        assert.lengthOf(tabCalls, 0, "no tab opened");
        assert.equal(label(show(followEntry(), ctxFor(0))), "Unfollow", "the next opening offers Unfollow");
    });

    it("several records: Follow ▸, one checkbox entry per record with what tells them apart, then New Researcher…", async function () {
        assert.isFalse(show(followEntry(), ctxFor(2)).v, "no plain Follow: it would be a guess");
        const s = show(pickEntry(), ctxFor(2));
        assert.isTrue(s.v, "Follow ▸ shown");
        assert.equal(label(s), "Follow");
        assert.equal(s.menuElem.id, "wv-pp-mi-follow-pick");
        const kids = pickEntry().menus;
        const slots = kids.filter((m) => m.menuType === "menuitem" && m.l10nID === "weavero-people-menu-follow-pick");
        assert.isAtLeast(slots.length, 2);
        const c0 = show(slots[0], ctxFor(2)), c1 = show(slots[1], ctxFor(2)), c2 = show(slots[2], ctxFor(2));
        assert.isTrue(c0.v && c1.v, "one entry per record");
        assert.isFalse(c2.v, "no third entry");
        assert.deepEqual([label(c0), label(c1)], ["Wvhtwo, Cy (To check)", "Wvhtwo, Cy"], "To check tells the first apart");
        for (const c of [c0, c1]) {
            assert.equal(c.menuElem.getAttribute("type"), "checkbox");
            assert.isFalse(wvT.lib().wvBoolAttrOn(c.menuElem, "checked"));
        }
        await slots[1].onCommand(null, ctxFor(2));
        assert.isTrue(wv._wvPeopleGetRec(two2.id).followed, "the one clicked is followed");
        assert.isFalse(wv._wvPeopleGetRec(two1.id).followed, "the other is not");
        assert.isTrue(wvT.lib().wvBoolAttrOn(show(slots[1], ctxFor(2)).menuElem, "checked"), "ticked at the next opening");
        const neu = kids[kids.length - 1];
        assert.equal(neu.l10nID, "weavero-people-menu-follow-new");
        assert.equal(label(show(neu, ctxFor(2))), "New Researcher…");
    });

    it("New Researcher… makes a followed record of that name and opens it in Researchers, to edit", async function () {
        tabCalls = [];
        const kids = pickEntry().menus;
        await kids[kids.length - 1].onCommand(null, ctxFor(2));
        const all = byName("Wvhtwo", "Cy");
        assert.lengthOf(all, 3, "a third record");
        const neu = all.find((r) => r.id !== two1.id && r.id !== two2.id);
        assert.isTrue(neu.followed && neu.check, "followed, To check");
        assert.lengthOf(tabCalls, 1, "Researchers opened");
        assert.equal(tabCalls[0].personID, neu.id);
        assert.isTrue(tabCalls[0].edit, "in edit mode");
    });

    it("seven records of one name: six entries, then Show 1 More, which opens Researchers searched on the name", async function () {
        const win = Zotero.getMainWindow();
        const seven = [];
        for (let i = 0; i < 7; i++) seven.push(await wv._wvPeopleCreate("Wvhseven", "Di"));
        const it7 = new Zotero.Item("journalArticle");
        it7.setField("title", "Wvh follow menu seven");
        it7.setCreators([{ firstName: "Di", lastName: "Wvhseven", creatorType: "author" }]);
        await it7.saveTx();
        const saved = item;
        item = it7;
        try {
            assert.isTrue(show(pickEntry(), ctxFor(0)).v, "Follow ▸ shown");
            const kids = pickEntry().menus;
            const slots = kids.filter((m) => m.menuType === "menuitem" && m.l10nID === "weavero-people-menu-follow-pick");
            const shown = slots.map((s) => show(s, ctxFor(0)).v);
            assert.deepEqual(shown, [true, true, true, true, true, true], "six records listed");
            const more = kids.find((m) => m.l10nID === "weavero-menu-refs-more");
            assert.ok(more, "a More entry after the records");
            assert.isBelow(kids.indexOf(more), kids.findIndex((m) => m.menuType === "separator"), "before New Researcher…");
            const mc = show(more, ctxFor(0));
            assert.isTrue(mc.v, "shown");
            assert.equal(label(mc), "Show 1 More");
            assert.equal(mc.menuElem.id, "wv-pp-mi-follow-more");
            // The real tab for this one: the search is what the entry does.
            delete wv._wvPeopleTabOpen;
            more.onCommand(null, ctxFor(0));
            const v = wv._wvPeopleViewOf(win);
            assert.ok(v && wv._wvPeopleTabOf(win), "Researchers opened in the window");
            assert.equal(v.q, "Wvhseven", "searched on the name");
            assert.equal(v.filter, "all", "every researcher of that name, not only To check or Followed");
            assert.isNull(v.sel, "the list, no page");
            assert.isFalse(show(more, ctxFor(1)).v || false, "no More for an author with no records");
        } finally {
            wv._wvPeopleTabOpen = function (_w, o) { tabCalls.push(o || {}); return null; };
            try { wv._wvPeopleTabClose(win); } catch (e) {}
            item = saved;
            try { await it7.eraseTx(); } catch (e) {}
        }
        // With six or fewer, no More.
        assert.isFalse(show(pickEntry().menus.find((m) => m.l10nID === "weavero-menu-refs-more"), ctxFor(2)).v, "three records: no More");
    });

    it("Researchers switched off: no Follow and no Follow ▸", async function () {
        await wvT.withPref("weavero.enablePeople", false, async () => {
            for (const i of [0, 1, 2]) {
                assert.isFalse(show(followEntry(), ctxFor(i)).v, "Follow hidden, author " + i);
                assert.isFalse(show(pickEntry(), ctxFor(i)).v, "Follow ▸ hidden, author " + i);
            }
        });
    });

    it("not an author's row (a field such as the title): nothing", function () {
        const c = ctxFor(0);
        c.fieldName = "title";
        assert.isFalse(show(followEntry(), c).v);
        const s = ctxFor(0);
        s.fieldName = "title";
        assert.isFalse(show(pickEntry(), s).v);
    });
});
