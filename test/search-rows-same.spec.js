/* global describe, it, before, after, assert, Zotero, wvT */

// What a search and a filter no longer do for nothing (speed plan 2026-11-29, piece 4), and that the list is the same:
//  - the chevrons of hidden children: only open papers are counted (filter.ts `_wvComputeChevronMapsForQuickSearch`);
//  - the default file first: no setting is read when none could change the order (attachments.ts `wvDefattInPlace`);
//  - a rebuild of the rows is drawn once, by Zotero, and by us only when Zotero does not (filter-redraw.ts);
//  - a filter pass asks once whether the filter is on (filter.ts `passState`).
// Each has a count, red before the change, and a comparison with the rule as it was, written here.
describe("Weavero — a search does less, and shows the same rows, chevrons, order and colours", function () {
    this.timeout(180000);
    const Z = /** @type {any} */ (Zotero), WORD = "wvsameword", SHOW = "weavero.showContextAttachmentRows";
    let wv, win, ZP, iv, rp, user, coll, modeBack;
    const papers = [];
    const resting = async () => {
        await wvT.waitFor(() => ((win._wvFilterApplying || wv._filterApplying) ? null : true), 5000, 50);
        await wvT.sleep(900);   // fixed-wait: the search's own re-applies (80 and 300 ms windows) are over
    };
    const box = () => wvT.lib().wvViewEl(win.document, "zotero-tb-search");
    const search = async (text) => { box().value = text; await iv.setFilter("search", text); };
    const at = (id) => { for (let i = 0; i < rp.getRowCount(); i++) { const r = rp.getRow(i); if (r && r.ref && r.ref.id === id) return i; } return -1; };
    const twisty = async (id) => { await rp.toggleOpenState(at(id)); await resting(); };
    const counting = async (host, name, fn, which = /** @type {(a: any[]) => boolean} */ (() => true)) => {
        const own = Object.prototype.hasOwnProperty.call(host, name), f = host[name];
        let n = 0;
        host[name] = function (...a) { if (which(a)) n++; return f.apply(this, a); };
        try { await fn(); } finally { if (own) host[name] = f; else delete host[name]; }
        return n;
    };

    before(async function () {
        papers.length = 0;   // a second run in the same Zotero
        wv = wvT.plugin(); win = wvT.win(); ZP = win.ZoteroPane; user = Zotero.Libraries.userLibraryID;
        for (const m of ["_wvComputeChevronMapsForQuickSearch", "_wvDefattDerived", "_wvFilterActiveEff", "_applyItemsListFilterInner"]) wvT.method(m);
        modeBack = Zotero.Prefs.get("search.quicksearch-mode");
        Zotero.Prefs.set("search.quicksearch-mode", "fields");
        coll = new Zotero.Collection({ name: "Wv same rows", libraryID: user });
        await coll.saveTx();
        const link = (p, title) => Z.Attachments.linkFromURL({ url: "https://example.org/" + encodeURIComponent(title), parentItemID: p.id, title });
        const note = async (p, text) => { const n = new Zotero.Item("note"); n.libraryID = user; n.parentID = p.id; n.setNote("<p>" + text + "</p>"); await n.saveTx(); };
        for (let i = 0; i < 16; i++) {
            const p = await wvT.createItem("journalArticle", { title: "Wv same " + String(i).padStart(2, "0") + (i % 4 === 3 ? " " + WORD : "") });
            p.addToCollection(coll.id); await p.saveTx();
            papers.push(p);
            // None, one, two or three children; in half of the papers one of them has the word.
            for (let k = 0; k < i % 4; k++) await link(p, "wv file " + k + (k === 0 && i % 8 < 4 ? " " + WORD : ""));
            if (i % 3 === 0) await note(p, "wv note " + (i % 2 ? WORD : ""));
        }
        await ZP.collectionsView.selectCollection(coll.id);
        iv = ZP.itemsView; rp = iv.rowProvider;
        assert.isOk(await wvT.waitFor(() => rp.getRowCount() >= papers.length, 15000), "fixture: the papers are listed");
        await resting();
    });
    after(async function () {
        try { wv._clearAllFilters(); await search(""); } catch (e) { Zotero.logError(/** @type {Error} */ (e)); }
        Zotero.Prefs.set("search.quicksearch-mode", modeBack);
        for (const p of papers) if (Zotero.Items.exists(p.id)) await p.eraseTx();
        if (coll) await coll.eraseTx();
        await wvT.sleep(500);   // fixed-wait: the erased items' last redraws
    });

    // ---- the chevrons

    /** The rule as it was: every paper of the list counted, open or not. Answers what can be seen: paper -> [the child that carries the chevron, how many are hidden]. */
    const chevronsAsBefore = () => {
        const vs = wv._wvApplyViewStOf(rp), found = vs.baseSearchIDs || rp.searchItemIDs, parents = rp.searchParentIDs, by = vs.userRevealedAllIDs, rows = rp._rows, out = {};
        if (!rp.searchMode || !found) return out;
        const inList = new Set(rows.map((r) => r.ref.id));
        for (const r of rows) {
            const x = r.ref;
            const kids = x.isRegularItem() ? [...x.getAttachments(), ...x.getNotes()] : x.isFileAttachment() ? x.getAnnotations().map((a) => a.id) : [];
            const seen = kids.filter((id) => found.has(id) || (parents && parents.has(id)));
            const hidden = kids.filter((id) => !seen.includes(id) && !(inList.has(id) && !(by && by.has(x.id))));
            const first = rows.find((c) => c.ref.parentItemID === x.id);
            if (hidden.length && seen.length && first) out[x.id] = [first.ref.id, hidden.length];
        }
        return out;
    };
    const chevrons = () => {
        const vs = wv._wvApplyViewStOf(rp), out = {};
        for (const [id, child] of vs.firstVisible || []) out[id] = [child, vs.hiddenCounts.get(id)];
        return out;
    };

    it("the chevrons: found by the search, opened and closed by hand, revealed, a child edited -- as with every paper counted", async function () {
        const same = (when) => assert.deepEqual(chevrons(), chevronsAsBefore(), when);
        await wvT.withPref(SHOW, false, async () => {
            await search(WORD); await resting();
            assert.isNotEmpty(Object.keys(chevronsAsBefore()), "fixture: the search leaves chevrons");
            same("found by the search");
            const open = papers.filter((p) => { const i = at(p.id); return i >= 0 && rp.getRow(i).isOpen; });
            assert.isNotEmpty(open, "fixture: the search opened papers");
            for (const p of open.slice(0, 3)) {
                await twisty(p.id); same("closed: " + p.getField("title"));
                await twisty(p.id); same("opened again: " + p.getField("title"));
            }
            iv.collapseAllRows(); await resting(); same("all closed");
            await iv.expandAllRows(); await resting(); same("all opened");
            await search(""); await resting(); same("no search");
            await search(WORD); await resting(); same("the search again");
            // Revealed through its chevron, as a click on it does.
            const id = Number(Object.keys(chevrons())[0]), vs = wv._wvApplyViewStOf(rp);
            if (!vs.userRevealedAllIDs) vs.userRevealedAllIDs = new Set();
            vs.userRevealedAllIDs.add(id); vs.chevRefreshInFlight = true;
            await iv.refresh(); await resting();
            assert.isOk(chevrons()[id], "a revealed paper keeps its chevron"); same("revealed");
            vs.userRevealedAllIDs.delete(id); vs.chevRefreshInFlight = true;
            await iv.refresh(); await resting(); same("hidden again");
            // A child that gains the word, one that loses it.
            const kid = /** @type {any} */ (Zotero.Items.get(id)).getAttachments().map((k) => Zotero.Items.get(k));
            for (const k of kid) {
                const was = k.getField("title");
                k.setField("title", was.includes(WORD) ? "wv plain" : was + " " + WORD); await k.saveTx(); await resting(); same("a child edited: " + was);
                k.setField("title", was); await k.saveTx(); await resting(); same("put back: " + was);
            }
            await search(""); await resting();
        });
    });

    it("a closed paper's children are not read for the chevrons", async function () {
        await search("wv same"); await resting();
        iv.collapseAllRows(); await resting();
        assert.isTrue(rp._rows.every((r) => !r.isOpen) && rp._rows.length >= papers.length, "fixture: every paper listed, all closed");
        wv._wvApplyViewStOf(rp).chevronIn = null;
        const n = await counting(Zotero.Item.prototype, "getAttachments", () => { wv._wvComputeChevronMapsForQuickSearch(rp); });
        assert.equal(n, 0);
        await search(""); await resting();
    });

    // ---- the default file first

    it("the default file first: every state under every setting, each changed while the list is open", async function () {
        const proto = /** @type {any} */ (Zotero.Item.prototype), SET = ["enableDefaultChild", "defattSortFirstDefault", "defattSortFirstAuto"].map((k) => "weavero." + k);
        const p = await wvT.createItem("journalArticle", { title: "Wv same files" });
        papers.push(p);
        const kid = async (type, o) => { const a = /** @type {any} */ (new Zotero.Item(type)); a.libraryID = user; a.parentID = p.id; o(a); await a.saveTx(); return a; };
        const file = (t, ty) => kid("attachment", (a) => { a.attachmentLinkMode = Zotero.Attachments.LINK_MODE_IMPORTED_URL; a.attachmentContentType = ty; a.setField("title", t); });
        // The page sorts before the file: the automatic winner (the PDF) is not first by itself.
        const kids = [await file("wv a page", "text/html"), await file("wv b file", "application/pdf"), await file("wv c file", "application/pdf"),
            await kid("note", (n) => n.setNote("<p>wv one</p>")), await kid("note", (n) => n.setNote("<p>wv two</p>"))];
        /** The rule, from Zotero's own order. */
        const rule = (which, trashed) => {
            const own = proto[which === "getNotes" ? "_wvDefattOrigGetNotes" : "_wvDefattOrigGetAtts"].call(p, trashed), [on, first, auto] = SET.map((k) => Zotero.Prefs.get(k) !== false);
            if (!on || own.length < 2) return own;
            const pick = kids.find((k) => !k.deleted && k.hasTag(wv._wvOpenByDefaultTag)), win = which === "getNotes" ? null : wv._wvBestAttachmentHeuristicSync(p);
            const lead = first && pick && own.includes(pick.id) ? pick.id : auto && win && own.includes(win.id) ? win.id : null;
            return lead == null ? own : [lead, ...own.filter((x) => x !== lead)];
        };
        const wrong = [];
        let moved = 0;
        const all = (state) => {
            for (let m = 0; m < 8; m++) {
                SET.forEach((k, i) => Zotero.Prefs.set(k, !(m & (1 << i))));
                for (const which of ["getAttachments", "getNotes"]) for (const trashed of [false, true]) for (const again of [1, 2]) {
                    const got = p[which](trashed), want = rule(which, trashed);
                    if (want[0] !== proto[which === "getNotes" ? "_wvDefattOrigGetNotes" : "_wvDefattOrigGetAtts"].call(p, trashed)[0]) moved++;
                    if (String(got) !== String(want)) wrong.push([state, "settings off: " + SET.filter((_, i) => m & (1 << i)), which, trashed, again, got, want].join(" | "));
                }
            }
        };
        try {
            all("no default");
            for (const k of kids) { await wv._wvSetDefaultChild(k); all("default: " + k.getDisplayTitle()); await wv._wvClearDefaultChild(k); }
            await wv._wvSetDefaultChild(kids[2]);
            await Zotero.Items.trashTx([kids[2].id]); all("the default in the trash");
            kids[2].deleted = false; await kids[2].saveTx(); all("back from the trash");
            await wv._wvClearDefaultChild(kids[2]);
        } finally { for (const k of SET) Zotero.Prefs.clear(k); }
        assert.deepEqual(wrong, []);
        assert.isAbove(moved, 20, "the comparison meets orders that change");
    });

    it("a paper whose files are in the right order: no setting is read for them", async function () {
        const p = papers.find((x) => x.getAttachments().length === 3);
        wv._wvDefattDerived(p);
        const n = await counting(Zotero.Prefs, "get", () => { for (let i = 0; i < 50; i++) p.getAttachments(); }, (a) => /defatt|enableDefaultChild/.test(String(a[0])));
        assert.equal(n, 0);
    });

    // ---- one redraw

    const drawn = () => {
        const out = [], list = iv.tree._jsWindow;
        for (let i = list.getFirstVisibleRow(); i <= Math.min(list.getLastVisibleRow(), rp.getRowCount() - 1); i++) {
            const el = list.getElementByIndex(i);
            out.push(i + ": " + (el ? el.querySelector(".cell.title .cell-text, .cell.primary .cell-text, .cell-text").textContent + (el.classList.contains("context-row") ? " (grey)" : "") : "not drawn"));
        }
        return out;
    };
    /** What is on screen against the same drawn once more. */
    const drawnRight = (when) => { const was = drawn(); assert.isNotEmpty(was, "fixture: rows on screen"); iv.tree.invalidate(); assert.deepEqual(was, drawn(), when); };

    it("right after a search, a clear and a refresh the rows on screen are the list's, with their colours", async function () {
        for (const [when, f] of /** @type {[string, () => Promise<any>][]} */ ([["a search", () => search(WORD)], ["the search cleared", () => search("")], ["another search", () => search("wv file")], ["a refresh", () => iv.refresh()], ["cleared again", () => search("")]])) {
            await f();
            drawnRight(when + ", at once");
            await resting();
            drawnRight(when + ", at rest");
        }
        await search(WORD);
        const p = papers.find((x) => at(x.id) >= 0);
        const was = p.getField("title");
        p.setField("title", "Wv same edited " + WORD); await p.saveTx(); await resting();
        drawnRight("a paper edited during a search");
        assert.isOk(drawn().some((t) => t.includes("Wv same edited")), "the new title is on screen");
        p.setField("title", was); await p.saveTx();
        await search(""); await resting();
    });

    it("a refresh draws the list once", async function () {
        const n = await counting(iv.tree, "invalidate", async () => { await rp.refresh(); await wvT.sleep(300); });   // fixed-wait: a second redraw would have come
        assert.equal(n, 1);
    });

    it("a rebuild Zotero does not draw is still drawn", async function () {
        const list = iv.tree._jsWindow, cell = () => list.getElementByIndex(list.getFirstVisibleRow()).querySelector(".cell-text");
        const was = cell().textContent;
        cell().textContent = "wv stale";
        await rp._refresh();
        assert.equal(await wvT.waitFor(() => (cell().textContent === was ? was : null), 2000, 10), was);
    });

    // ---- the filter's pass

    it("a filter pass asks once whether the filter is on, and the next one asks again", async function () {
        const s = { groups: [Object.assign(wv._emptyFilterGroup(), { hasAttachment: true })], activeGroupIndex: 0 };
        const inWin = (fn) => wv._wvWithFilterWin(win, fn), PANE = "weavero.enableItemsTreeFilter";
        const apply = () => inWin(() => wv._wvPinnedApply(win, () => { wv._wvLastApplySig = null; wv._wvVerdictCache = null; wv._applyItemsListFilterInner({ cascade: true }); }));
        inWin(() => { const r = wv._wvRecentlyAddedItemIDs; if (r) r.clear(); wv._filterState = s; });
        try {
            let shown;
            const n = await counting(wv, "_wvFilterActiveEff", () => { apply(); shown = rp.getRowCount(); });
            assert.isBelow(n, 10, "asked for the pass, not for each of the " + papers.length + " papers");
            const one = papers[0], judged = () => inWin(() => wv._rowIsPrimary(papers.find((x) => x.getAttachments().length), inWin(() => wv._filterState)));
            assert.isBelow(shown, rp._rows.length, "fixture: papers without a file are hidden");
            assert.isBelow(at(one.id), 0, "fixture: this one is");
            const before = judged();
            await wvT.withPref(PANE, false, async () => {
                assert.isFalse(judged(), "outside a pass the setting is asked");
                apply();
                assert.equal(rp.getRowCount(), rp._rows.length, "the pane off: nothing filters at the next pass");
            });
            apply();
            assert.equal(rp.getRowCount(), shown, "on again: as before");
            assert.equal(judged(), before);
        } finally { inWin(() => wv._clearAllFilters()); }
    });
});
