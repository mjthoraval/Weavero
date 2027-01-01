/* global describe, it, before, after, assert, Zotero, wvT, ChromeUtils */

// With a filter on, whatever changes in the library leaves the selection on the papers the user chose: Move to Trash, a drag
// and the item pane act on it. On 2026-12-31 an edit under a filter on files, notes or a highlight's colour lost the selection
// or put it on another paper; a probe made by hand found it, the suite was green. Here every kind of filter meets every kind
// of change. Place, sort direction and what is selected take turns, so that each of them meets each filter's changes.
// Edits of a listed paper have their own cases in filter-edit-rows.spec.js.
describe("Weavero — with a filter on, a change in the library never moves the selection to another paper", function () {
    this.timeout(240000);
    const OFF = false;   // true, on a trial branch only: the same steps in Zotero without Weavero, no filter
    const Z = /** @type {any} */ (Zotero), WORD = "wvgap", MODE = "search.quicksearch-mode", RED = "#ff6666", YELLOW = "#ffd400", TAG = "wv gap tag", N = 24;
    let wv = null, win, ZP, box, modeBack, sortBack, group;
    /** One library's papers. Even: what every filter asks for. Odd: none of it.
     *  @type {Record<string, any>[]} */
    const libs = [];
    /** @type {any} */
    let L;
    const iv = () => ZP.itemsView, rp = () => iv().rowProvider, quietly = { skipSelect: true };
    const inWin = (fn) => wv._wvWithFilterWin(win, fn), forgetNew = () => { if (wv && wv._wvRecentlyAddedItemIDs) wv._wvRecentlyAddedItemIDs.clear(); };
    const resting = async () => {
        if (wv) await wvT.waitFor(() => (win._wvFilterApplying || wv._filterApplying ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's and the list's own re-applies (80 and 300 ms) are over
    };

    // ---- the library
    const note = async (p, save = true) => { const n = new Zotero.Item("note"); n.libraryID = p.libraryID; n.parentID = p.id; n.setNote("<p>invented</p>"); await (save ? n.saveTx(quietly) : n.save(quietly)); return n; };
    const link = (p) => Z.Attachments.linkFromURL({ url: "https://example.org/gap", parentItemID: p.id, title: "a link", saveOptions: quietly });
    const change = async (x, f) => { f(x); await x.saveTx(quietly); };
    async function library(libraryID) {
        const l = { id: libraryID, papers: [], links: [], notes: [], marks: [], made: [], coll: null, evens: null };
        libs.push(l);
        for (const [k, name] of [["coll", "Wv gap"], ["evens", "Wv gap evens"]]) { l[k] = new Zotero.Collection({ name, libraryID }); await l[k].saveTx(quietly); }
        for (let i = 0; i < N; i++) {
            const hit = !(i % 2), p = new Zotero.Item(hit ? "book" : "journalArticle");
            p.libraryID = libraryID; p.setField("title", "Wv gap " + String(i).padStart(2, "0") + " " + WORD);
            if (hit) p.setField("abstractNote", "invented");
            p.addToCollection(l.coll.id); if (hit) p.addToCollection(l.evens.id);
            await p.saveTx(quietly); l.papers.push(p);
            const pdf = await wvT.createTestPDFItem("wv-gap-" + i, { parentItemID: p.id, saveOptions: quietly }), a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = libraryID; a.parentID = pdf.id; a.annotationType = "highlight"; a.annotationText = "invented"; a.annotationColor = hit ? RED : YELLOW;
            a.annotationPageLabel = "1"; a.annotationSortIndex = "00000|000100|00000"; a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[72, 700, 160, 715]] });
            if (hit) a.addTag(TAG);
            await a.saveTx(quietly); l.marks.push(a);
            l.links.push(hit ? await link(p) : null); l.notes.push(hit ? await note(p) : null);
        }
        return l;
    }
    /** What makes paper `n` match or not, by what the filter looks at. */
    const TURN = {
        files: async (n, on) => { if (on) L.links[n] = await link(L.papers[n]); else await L.links[n].eraseTx(); },
        notes: async (n, on) => { if (on) L.notes[n] = await note(L.papers[n]); else await L.notes[n].eraseTx(); },
        colour: (n, on) => change(L.marks[n], (a) => { a.annotationColor = on ? RED : YELLOW; }),
        tag: (n, on) => change(L.marks[n], (a) => { if (on) a.addTag(TAG); else a.removeTag(TAG); }),
        type: (n, on) => change(L.papers[n], (p) => p.setType(Zotero.ItemTypes.getID(on ? "book" : "journalArticle"))),
        abstract: (n, on) => change(L.papers[n], (p) => p.setField("abstractNote", on ? "invented" : "")),
        collection: (n, on) => change(L.papers[n], (p) => { if (on) p.addToCollection(L.evens.id); else p.removeFromCollection(L.evens.id); }),
    };
    /** [name, the filter's group, the rest of the filter, what decides]
     *  @type {[string, any, () => any, string[]][]} */
    const FILTERS = [
        ["files", { attachmentFileType: ["attachmentWebLink"] }, () => ({}), ["files"]],
        ["notes", { itemNote: true }, () => ({}), ["notes"]],
        ["a highlight's colour", { annotationColor: [RED] }, () => ({}), ["colour"]],
        ["a highlight's tag", { annotationTag: [TAG] }, () => ({}), ["tag"]],
        ["the item type", { itemType: ["book"] }, () => ({}), ["type"]],
        ["an item type left out", { itemTypeExclude: ["journalArticle"] }, () => ({}), ["type"]],
        ["an abstract", { hasAbstract: true }, () => ({}), ["abstract"]],
        ["a collection", {}, () => ({ collections: [L.evens.id] }), ["collection"]],
    ];

    // ---- the list
    /** "8" = the paper 8, "8/note" = a note of its own, "new" = a paper that is not of the 24. */
    const name = (x) => { const top = x.topLevelItem, n = L.papers.findIndex((p) => p.id === top.id); return (n < 0 ? "new" : String(n)) + (top === x ? "" : "/" + x.itemType); };
    const picked = () => ZP.getSelectedItems().map(name).sort().join(" + ") || "nothing";
    const all = () => Array.from({ length: rp().getRowCount() }, (_, i) => rp().getRow(i)).filter((r) => r && r.ref && r.ref.id);
    const listed = () => all().filter((r) => !r.level).map((r) => name(r.ref)).filter((n) => n !== "new");
    const place = (id) => { for (let i = 0, n = rp().getRowCount(); i < n; i++) { const r = rp().getRow(i); if (r && r.ref && r.ref.id === id) return i; } return -1; };
    const open = (n) => { const r = rp().getRow(place(L.papers[n].id) + 1); return !!r && r.level > 0; };
    /** By its twisty, as the user does. Of a paper open already whose rows the filter hides, the first click closes it. */
    const openUp = async (n) => { for (let i = 0; i < 2 && !open(n); i++) { rp().toggleOpenState(place(L.papers[n].id)); await wvT.sleep(400); } };   // fixed-wait: the list is drawn
    const drawnPicked = () => Array.from(iv().domEl.querySelectorAll('.row.selected[id*="-row-"]')).filter((e) => e.getBoundingClientRect().height)
        .map((e) => (e.querySelector(".cell.title .cell-text") || e.querySelector(".cell.title") || e).textContent.trim());
    const sort = async (dir) => {
        if (iv().getSortField() === "title" && iv().getSortDirection() === dir) return;
        // A column with no stored setting loses its direction when Zotero makes its columns anew (itemTree.jsx, `_getColumns`): in a new profile the list
        // went back to A to Z. Shown and stored, as a user's is.
        const prefs = Object.assign({}, iv()._getColumnPrefs()); prefs.title = Object.assign({}, prefs.title, { hidden: false }); iv()._storeColumnPrefs(prefs);
        await iv()._handleColumnSort(iv()._getColumns().findIndex((c) => c.dataKey === "title"), dir);
        await iv().waitForLoad();
        await wvT.sleep(300);   // fixed-wait: the columns are made anew after the sort
        assert.deepEqual([iv().getSortField(), iv().getSortDirection()], ["title", dir], "fixture: the sort");
        await iv().sort();   // the sort above may have read the columns of before (`getSortDirection`): the direction said and not followed
    };
    const type = async (text) => { box.value = text; await ZP.search(true); await resting(); };
    const clear = () => { if (wv) inWin(() => wv._clearAllFilters()); };

    before(async function () {
        libs.length = 0;
        win = wvT.win(); ZP = win.ZoteroPane; box = OFF ? ((iv().domEl.closest("library-view") || { getElement: () => null }).getElement("zotero-tb-search") || win.document.getElementById("zotero-tb-search")) : wvT.lib().wvViewEl(win.document, "zotero-tb-search");
        if (!OFF) for (const m of ["_emptyFilterGroup", "_applyItemsListFilter", "_clearAllFilters", "_wvWithFilterWin"]) wvT.method(m);
        modeBack = wvT.nativeWindows() ? Z.Prefs.getForWindow(win, MODE) : Z.Prefs.get(MODE);
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, "fields"); else Z.Prefs.set(MODE, "fields");
        if (!Z.Users.getCurrentUserID()) await Z.Users.setCurrentUserID(1);   // a highlight in a group has an author
        let id;
        do { id = Zotero.Utilities.rand(100000, 1000000); } while (Zotero.Groups.getLibraryIDFromGroupID(id));   // a made-up group of this profile, which never syncs
        group = /** @type {any} */ (new Zotero.Group());
        Object.assign(group, { id, name: "WV-TEST gap group", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await group.saveTx();
        await library(Zotero.Libraries.userLibraryID);
        await library(group.libraryID);
        if (OFF) {
            const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            await (await AddonManager.getAllAddons()).find((a) => /weavero/i.test(a.id)).disable();
            await wvT.sleep(3000);   // fixed-wait: what a disable leaves for later is over
        }
        else wv = wvT.plugin();
        await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await iv().waitForLoad();
        sortBack = await wvT.pinTitleSort(iv());
    });
    after(async function () {
        try { clear(); await type(""); await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); await iv().waitForLoad(); await sort(1); if (sortBack) await sortBack(); }
        catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        if (wvT.nativeWindows()) Z.Prefs.setForWindow(win, MODE, modeBack); else Z.Prefs.set(MODE, modeBack);
        for (const l of libs) { await wvT.erase(...l.made.filter((x) => Zotero.Items.exists(x.id)), ...l.papers); for (const c of [l.coll, l.evens]) if (c) await c.eraseTx(); }
        if (group) await group.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the erased items' last redraws
    });

    const PLACES = ["a collection", "My Library", "a group library"], CHOSEN = ["one paper", "two papers", "a row under a paper"];
    /** @type {typeof FILTERS} */
    const TURNS = OFF ? ["none", "none again", "none, a third time"].map((n) => [n, {}, () => ({}), ["abstract"]]) : FILTERS;
    TURNS.forEach(([what, patch, rest, by], f) => {
        for (const s of [0, 1]) {
            const where = PLACES[(f + s) % 3], dir = (f + s) % 2 ? -1 : 1, chosen = CHOSEN[(f + 2 * s) % 3];
            it("a filter on " + what + (s ? " over a search" : "") + ", " + where + ", " + (dir > 0 ? "A to Z" : "Z to A") + ", " + chosen + " selected", async function () {
                // ---- the list as the user has it
                L = libs[where === PLACES[2] ? 1 : 0];
                clear();
                if (where === PLACES[0]) await ZP.collectionsView.selectCollection(L.coll.id); else await ZP.collectionsView.selectLibrary(L.id);
                await iv().waitForLoad();
                await type(s ? WORD : ""); await sort(dir); await iv().collapseAllRows(); await resting(); forgetNew();
                if (wv) inWin(() => {
                    wv._filterState = Object.assign({ groups: [Object.assign(wv._emptyFilterGroup(), patch)], activeGroupIndex: 0 }, rest()); wv._renderFilterBar();
                    wv._applyItemsListFilter({ cascade: true, deliberate: true });
                });
                await resting();
                const there = new Set(L.papers.map((_, i) => i).filter((i) => OFF || !(i % 2)).map(String)), problems = [];
                assert.sameMembers(listed(), [...there], "fixture: the papers listed");
                const titles = all().filter((r) => !r.level && name(r.ref) !== "new").map((r) => r.ref.getDisplayTitle());
                assert.deepEqual(titles, titles.slice().sort((a, b) => (a < b ? -dir : dir)), "fixture: the order");
                for (const n of [4, 8]) await openUp(n);
                assert.isTrue(open(4) && open(8), "fixture: two papers are open");
                const choose = () => {
                    iv().selection.select(place(L.papers[8].id) + (chosen === CHOSEN[2] ? 1 : 0));
                    if (chosen === CHOSEN[1]) iv().selection.toggleSelect(place(L.papers[14].id));
                };
                choose(); await resting();
                const right = picked();
                assert.match(right, { "one paper": /^8$/, "two papers": /^14 \+ 8$/, "a row under a paper": /^8\/\w+$/ }[chosen], "fixture: selected");

                // ---- one change after another, as they come; the selection looked at all along
                /** `ok`: is this selection right? `ms`: after the change; the filter's first two passes come 350 and 800 ms after it. */
                const step = async (change, act, ok = (now) => now === right, ms = 950) => {
                    const seen = new Set();
                    let on = true;
                    const look = (async () => { while (on) { seen.add(picked()); await wvT.sleep(40); } })();
                    await act(); forgetNew();
                    await wvT.sleep(ms);   // fixed-wait: the passes after a change
                    on = false; await look;
                    const now = picked(), wrong = [...seen].filter((x) => !ok(x)), say = (/** @type {string} */ t) => problems.push(change + ": " + t);
                    if (!ok(now)) say("selected at the end: " + now); else if (wrong.length) say("selected for a moment: " + wrong.join(", then "));
                    if (now === right) {
                        const at = rp().getRow(iv().selection.focused), titles = ZP.getSelectedItems().map((x) => x.getDisplayTitle());
                        if (!at || !at.ref || !right.split(" + ").includes(name(at.ref))) say("the keyboard is on " + (at && at.ref ? name(at.ref) : "no row"));
                        const odd = drawnPicked().filter((t) => !titles.includes(t));
                        if (odd.length) say("drawn as selected: " + odd.join(", "));
                        const pane = (ZP.itemPane.data || []).filter((x) => x && x.itemType).map(name).sort().join(" + ");
                        if (pane !== right) say("the item pane is on " + (pane || "nothing"));
                    }
                    const l = listed(), more = l.filter((n) => !there.has(n)), less = [...there].filter((n) => !l.includes(n));
                    if (more.length) say("listed by mistake: " + more.join(", "));
                    if (less.length) say("no longer listed: " + less.join(", "));
                    if (new Set(l).size !== l.length) say("a paper listed twice");
                    // Under a search Zotero itself closes them: it makes its rows anew after each change (seen without Weavero, 10.0.12 and 11.0.1).
                    if (!s && !less.includes("4") && !open(4)) { say("the paper opened by hand is closed"); await openUp(4); }
                    if (now !== right && place(L.papers[8].id) >= 0) { await openUp(8); choose(); await wvT.sleep(150); }   // fixed-wait: the next change starts from the user's choice
                };
                const P = L.papers, flip = (n) => change(P[n], (p) => { const t = p.getField("title"); p.setField("title", (t.startsWith("Zz") ? "Aa" : "Zz") + t.slice(2)); });
                const added = async (title) => { const p = new Zotero.Item("book"); p.libraryID = L.id; p.setField("title", title); p.setField("abstractNote", "invented"); p.addToCollection(L.coll.id); p.addToCollection(L.evens.id); await p.save(quietly); L.made.push(p); return p; };
                const trash = (n, yes) => change(P[n], (p) => { p.deleted = yes; });
                const turn = async (n, on) => { if (on) there.add(String(n)); else there.delete(String(n)); for (const k of by) await TURN[k](n, on); };
                let extra, extra2, one, two;

                await step("a title changes, the paper is one the filter hides", () => flip(3));
                await step("a note is added to the selected paper", async () => { extra = await note(P[8]); });
                await step("a link is added to another paper", async () => { extra2 = await link(P[2]); });
                await step("that note is erased", () => extra.eraseTx());
                await step("that link is erased", () => extra2.eraseTx());
                if (!OFF) {
                    await step("a hidden paper starts to match", () => turn(1, true));
                    await step("it no longer matches", () => turn(1, false));
                    await step("another listed paper no longer matches", () => turn(2, false));
                    await step("it matches again", () => turn(2, true));
                }
                await step("another listed paper goes to the trash", () => { there.delete("2"); return trash(2, true); });
                await step("it comes back", () => { there.add("2"); return trash(2, false); });
                await step("a paper the filter hides goes to the trash", () => { if (OFF) there.delete("5"); return trash(5, true); });
                await step("that one comes back", () => { if (OFF) there.add("5"); return trash(5, false); });
                await step("a paper is added, by nobody at this window", () => Zotero.DB.executeTransaction(async () => { one = await added("Aa gap added " + WORD); }));
                await step("a sync: papers changed, one added, one in the trash, one erased", () => {
                    there.delete("20");
                    return Zotero.DB.executeTransaction(async () => {
                        for (const n of [0, 3, 6, 7, 10, 12]) { P[n].addTag("wv gap sync " + P[n].getTags().length); P[n].setField("title", (n % 4 ? "Aa" : "Zz") + P[n].getField("title").slice(2)); await P[n].save(quietly); }
                        // The note on a paper that stays: a paper erased while it is open takes the next one's row with it, Zotero's own fault.
                        two = await added("Ab gap synced " + WORD); await note(P[10], false);
                        P[20].deleted = true; await P[20].save(quietly);
                        await one.erase();
                    });
                });
                await step("the next sync takes it back", () => { there.add("20"); return Zotero.DB.executeTransaction(async () => { P[20].deleted = false; await P[20].save(quietly); await two.erase(); }); }, undefined, 4200);

                // ---- the selected paper itself goes: another one LISTED may be selected (Zotero takes the next), a hidden one never
                const stays = (x) => x === "nothing" || x.split(" + ").every((n) => there.has(n.split("/")[0]) || right.split(" + ").includes(n));
                await step("the selected paper goes to the trash", () => { there.delete("8"); return trash(8, true); }, stays, 1500);
                await step("the selected paper comes back", () => { there.add("8"); return trash(8, false); }, stays, 1500);
                if (!OFF) {
                    // The row under it may be the very one erased here: Zotero then takes the next one.
                    const kept = chosen === CHOSEN[2] ? stays : (x) => x === "nothing" || x.split(" + ").every((n) => right.split(" + ").includes(n));
                    await step("the selected paper no longer matches", () => turn(8, false), kept, 1500);
                    await step("the selected paper matches again", () => turn(8, true), stays, 4200);
                }
                assert.deepEqual(problems, [], problems.join("; "));   // in words: a red that is green at its second try prints this line alone
            });
        }
    });
});
