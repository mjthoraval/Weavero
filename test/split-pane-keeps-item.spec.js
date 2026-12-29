/* global describe, it, before, beforeEach, after, assert, Services, Zotero, ChromeUtils, wvT */
// Split View, two documents side by side, both item panes open, the left one selected: what is begun in the RIGHT side's pane ends on
// the right side's paper, though Zotero reads the paper only after a wait (relatedBox.js add, attachmentsBox.js, tagsBox.js removeAll).
// Real mouse events, Zotero's own windows and menus; what was written is read from the database. Invented papers.
describe("Weavero — split view: what is begun in a side's pane ends on its paper", function () {
    this.timeout(300000);
    const { setTimeout: later } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
    // The timers of a window stand still while a window it opened waits for an answer: these do not.
    const sleep = (ms) => new Promise((r) => later(r, ms));
    let wv, win, doc, ZT, L, R, T, attL, attR, split, prevSplit, ow, oh, ctxWas;
    const made = [];
    /** A message box nobody waits for: named, and closed, or no press reaches the window in any case after this one. */
    const boxGone = () => [...Services.wm.getEnumerator(null)].filter((w) => !w.closed && wvT.boxText(w))
        .map((w) => { const text = wvT.boxText(w); w.close(); return "; a message box was open: " + text; }).join("");
    const waitFor = async (fn, ms, what) => {
        for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(60)) { try { const v = fn(); if (v) return v; } catch (e) {} }
        throw new Error("timeout waiting for " + (typeof what === "function" ? what() : what) + boxGone());
    };
    const say = (line) => { try { /** @type {any} */ (globalThis).debug("[wv-test] split-item " + Zotero.version + " " + line); } catch (e) {} };
    const tabOf = (att) => ZT._tabs.find((t) => t && t.data && t.data.itemID === att.id) || null;
    const CP = () => win.ZoteroContextPane;
    const ghost = () => doc.getElementById("wv-tsplit-ghost");
    /** The pane one sees in the right side: Weavero's own while the left is selected, Zotero's once the right is. */
    const paneOfRight = () => {
        const det = ZT.selectedID === tabOf(attR).id ? doc.getElementById("zotero-context-pane-inner")._getItemContext(ZT.selectedID) : ghost().querySelector("item-details");
        assert.strictEqual(det.item && det.item.id, R.id, "fixture: the right side's pane shows the right paper");
        return det;
    };
    const mouse = (type, x, y, button) => {
        const u = win.windowUtils;
        if (typeof u.sendMouseEvent === "function") u.sendMouseEvent(type, x, y, button, 1, 0);
        else win.synthesizeMouseEvent(type, x, y, { button, clickCount: 1 });
    };
    /** A real press and release in the middle of `el`; the right button's opens its menu after the release, as on Windows. */
    async function press(el, button = 0, quick = false, held = async () => {}) {
        // The sections draw themselves as they come into view and push the others: pressed only once `el` rests under the pointer.
        let x = 0, y = 0, was = "", hit = null, rest = 0;
        const places = [];   // for a failure's message: each new place, when, and what was under it
        const under = () => hit && (el === hit || el.contains(hit) || hit.contains(el) && hit.localName === "toolbarbutton");
        const t0 = Date.now();
        for (; Date.now() - t0 < 12000 && rest < (quick ? 1 : 4); await sleep(quick ? 10 : 150)) {
            const b = el.getBoundingClientRect();
            x = b.left + b.width / 2; y = b.top + b.height / 2; hit = doc.elementFromPoint(x, y);
            const now = Math.round(x) + "," + Math.round(y);
            rest = under() && now === was ? rest + 1 : 0;
            const at = now + (under() ? "" : " under " + (hit ? hit.localName + (hit.id ? "#" + hit.id : "") : "nothing")) + (el.isConnected ? "" : " taken out of the page");
            if (!places.length || places[places.length - 1].at !== at) places.push({ at, ms: Date.now() - t0 });
            was = now;
            if (!under()) el.scrollIntoView({ block: "center", behavior: "instant" });
        }
        const path = [];
        for (let n = hit; n && path.length < 7; n = n.parentElement) path.push(n.localName + (n.id ? "#" + n.id : "") + "." + n.className);
        const own = el.getBoundingClientRect(), pane = el.closest("item-details") || el, pr = pane.getBoundingClientRect();
        assert.ok(rest >= (quick ? 1 : 4), "fixture: under the pointer at " + was + " (" + own.width + "x" + own.height + ", pane " + [pr.left, pr.top, pr.width, pr.height].map(Math.round) + "): " + path.join(" < ")
            + "; its last places of " + places.length + ": " + places.slice(-12).map((p) => p.ms + " ms " + p.at).join(" | "));
        mouse("mousemove", x, y, 0);
        hit = doc.elementFromPoint(x, y);
        assert.ok(under(), "fixture: still under the pointer once it came there: " + (hit && hit.localName + "." + hit.className));
        mouse("mousedown", x, y, button);
        await sleep(70);
        await held();
        mouse("mouseup", x, y, button);
        if (button === 2) mouse("contextmenu", x, y, 2);
    }
    const windowOf = (rx) => { for (const w of Services.wm.getEnumerator(null)) if (rx.test(String(w.location && w.location.href)) && w.document.readyState === "complete") return w; return null; };
    const inDB = async (it) => ({
        related: (await Zotero.DB.columnQueryAsync("SELECT object FROM itemRelations WHERE itemID=?", it.id)).length,
        links: Number(await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM itemAttachments WHERE parentItemID=? AND linkMode=?", [it.id, Zotero.Attachments.LINK_MODE_LINKED_URL])),
        tags: Number(await Zotero.DB.valueQueryAsync("SELECT COUNT(*) FROM itemTags WHERE itemID=?", it.id)),
    });
    async function result(name) {
        await sleep(800);   // fixed-wait: a user's pace, and the panes at rest
        const left = await inDB(L), right = await inDB(R);
        say(name + ": left " + JSON.stringify(left) + ", right " + JSON.stringify(right));
        return { left, right };
    }
    async function setPaneOpen(open) { if (CP().collapsed === open) { CP().togglePane(); await sleep(700); } }   // fixed-wait: Zotero's pane opens or closes in steps
    async function paper(title) {
        const it = await wvT.createItem("journalArticle", { title });
        made.push(it);
        return it;
    }
    async function pdfOf(it, name) {
        const att = await wvT.createTestPDFItem(name);
        att.parentID = it.id;
        await att.saveTx();
        await Zotero.Reader.open(att.id, null, { openInWindow: false });
        await waitFor(() => tabOf(att), 20000, "a reader tab");
        return att;
    }
    /** "+" of the section `box` in the right side's pane (a file's note editor in it has a Tags and a Related of its own). */
    const plus = (box) => paneOfRight().querySelector(box + " collapsible-section .section-custom-button.add");
    /** The right side selected by a press alone, and the panes at rest. */
    async function selectRightFirst() {
        await press(ghost().querySelector("item-pane-sidenav .btn[data-pane='related']"));
        await waitFor(() => ZT.selectedID === tabOf(attR).id, 5000, "the right side selected");
        await sleep(1500);   // fixed-wait: a user's pace, and the panes at rest
    }
    /** A click in a side's document (the right one), and only until its tab is the one selected. */
    async function pressDocument(att = attR) {
        const b = doc.getElementById(tabOf(att).id).getBoundingClientRect(), x = b.left + b.width * 0.3, y = b.top + b.height * 0.6;
        assert.ok(!ghost().contains(doc.elementFromPoint(x, y)), "fixture: the document is under the pointer");
        mouse("mousemove", x, y, 0); mouse("mousedown", x, y, 0);
        await sleep(40);
        mouse("mouseup", x, y, 0);
        for (const t0 = Date.now(); ZT.selectedID !== tabOf(att).id && Date.now() - t0 < 5000;) await sleep(5);
        assert.equal(ZT.selectedID, tabOf(att).id, "fixture: the side selected by the click");
    }
    /** Relate the third paper from the right side's "+"; `meanwhile` runs while Zotero's window is open. */
    async function relate(meanwhile = async () => {}, quick = false) {
        await press(plus('related-box[data-pane="related"]'), 0, quick);
        const w = await waitFor(() => windowOf(/selectItemsDialog\.xhtml/), 15000, "Zotero's window");
        await waitFor(() => w.loaded && w.itemsView && w.collectionsView, 15000, "its list");
        await sleep(1200);   // fixed-wait: a user's pace, and the panes at rest
        await meanwhile();
        await w.collectionsView.selectLibrary(L.libraryID);
        await sleep(800);   // fixed-wait: Zotero's list draws the library
        await w.itemsView.selectItem(T.id);
        await waitFor(() => w.itemsView.getSelectedItems(true).includes(T.id), 10000, "the paper chosen");
        w.document.querySelector("dialog").acceptDialog();
        await waitFor(() => !windowOf(/selectItemsDialog\.xhtml/), 10000, "its window closed");
        await waitFor(() => L.relatedItems.length + R.relatedItems.length > 0, 10000, "a relation");
    }
    async function addLink(quick = false) {
        await press(plus('attachments-box[data-pane="attachments"]'), 0, quick);
        const popup = await waitFor(() => Array.from(doc.querySelectorAll("attachments-box .add-popup")).find((p) => p.state === "open"), 8000, "the menu of +");
        await sleep(1200);   // fixed-wait: a user's pace, and the panes at rest
        const answer = (async () => {
            const w = await waitFor(() => windowOf(/attachLink\.xhtml/), 15000, "the window for a link");
            await sleep(700);   // fixed-wait: Zotero's window fills its fields
            w.document.getElementById("zotero-attach-uri-input").value = "https://example.com/wv-split";
            w.document.getElementById("zotero-attach-uri-title").value = "WV-TEST link";
            w.document.querySelector("dialog").acceptDialog();
        })();
        popup.activateItem(popup.children[2]);
        await answer;
        await waitFor(() => L.getAttachments().concat(R.getAttachments()).length > 2, 10000, "the link saved");
    }
    /** Remove All Tags from the right side's Tags menu, left open `open` ms, its question answered after a moment. */
    async function removeTags(open) {
        const box = paneOfRight().querySelector('tags-box[data-pane="tags"]');
        const sec = box.querySelector("collapsible-section");
        if (!sec.open) { sec.open = true; await sleep(500); }   // fixed-wait: a user's pace, and the panes at rest
        await waitFor(() => { if (box.querySelector(".row")) return true; sec.scrollIntoView({ block: "center", behavior: "instant" }); return false; }, 12000, () => "the tags drawn (" + JSON.stringify({ boxes: paneOfRight().querySelectorAll("tags-box").length, open: sec.open, item: box.item && box.item.id, right: R.id, tags: R.getTags().length, skip: box.skipRender, hidden: box.hidden, h: sec.getBoundingClientRect().height, html: String(box.innerHTML).slice(0, 700) }) + ")");
        await press(box.querySelector(".row .zotero-box-icon, .row"), 2);
        const popup = await waitFor(() => { const p = box.querySelector("#tags-context-menu"); return p && p.state === "open" && p; }, 8000, "the tags' menu");
        await sleep(open);
        assert.equal(popup.state, "open", "fixture: the menu is still open");
        const answer = (async () => {
            const w = await waitFor(() => windowOf(/commonDialog/), 15000, "Zotero's question");
            await sleep(1500);   // fixed-wait: a user's pace, and the panes at rest
            w.document.getElementById("commonDialog").acceptDialog();
        })();
        popup.activateItem(box.querySelector("#remove-all-item-tags"));
        await answer;
        await waitFor(() => !L.getTags().length || !R.getTags().length, 10000, "the tags removed");
    }

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvTabSplitCreate", "_wvTabSplitSeparate"]) if (typeof wv[m] !== "function") wvT.absent("plugin." + m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        prevSplit = Zotero.Prefs.get("weavero.enableSplitView");
        Zotero.Prefs.set("weavero.enableSplitView", true);
        ow = win.outerWidth; oh = win.outerHeight; ctxWas = CP().collapsed;
        win.resizeTo(1920, 1040);
        await sleep(800);   // fixed-wait: the window takes its size
        L = await paper("WV-TEST left paper"); R = await paper("WV-TEST right paper"); T = await paper("WV-TEST a third paper");
        attL = await pdfOf(L, "wv-item-left"); attR = await pdfOf(R, "wv-item-right");
        made.unshift(attL, attR);
        await sleep(2000);   // fixed-wait: a user's pace, and the panes at rest
    });
    beforeEach(async function () {
        const left = boxGone();
        if (left) say("left by the case before" + left);
        // As if nothing had been done: no relation, no link, two tags each.
        for (const it of [L, R]) {
            for (const o of [T, L, R]) if (o !== it && it.removeRelatedItem(o)) await it.saveTx();
            for (const id of it.getAttachments()) if (id !== attL.id && id !== attR.id) { const a = Zotero.Items.get(id); if (a) await a.eraseTx(); }
            it.setTags([{ tag: "wv one" }, { tag: "wv two" }]);
            await it.saveTx();
        }
        for (const o of [L, R]) if (T.removeRelatedItem(o)) await T.saveTx();
        for (const s of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, s.id);
        const l = tabOf(attL).id, r = tabOf(attR).id;
        ZT.select(l); await sleep(400);   // fixed-wait: the panes come to rest
        split = wv._wvTabSplitCreate(win, l, r, { select: "right" });
        assert.ok(split, "fixture: the split");
        await sleep(1200);   // fixed-wait: a user's pace, and the panes at rest
        await setPaneOpen(true);
        ZT.select(l); await sleep(900);   // fixed-wait: the panes come to rest
        await setPaneOpen(true);
        await sleep(600);   // fixed-wait: a user's pace, and the panes at rest
        assert.equal(ZT.selectedID, l, "fixture: the left side selected");
        paneOfRight();
        const none = { related: 0, links: 0, tags: 2 };
        assert.deepEqual([await inDB(L), await inDB(R)], [none, none], "fixture: nothing done yet");
    });
    after(async function () {
        if (!win) return;
        try { wvT.pointerAway(win); } catch (e) {}   // left where the last press was: the next spec's rows may open there
        for (const w of [windowOf(/selectItemsDialog\.xhtml/), windowOf(/attachLink\.xhtml/), windowOf(/commonDialog/)]) if (w) w.close();
        try { for (const s of (win._wvTSplits || []).slice()) wv._wvTabSplitSeparate(win, s.id); } catch (e) {}
        for (const a of [attL, attR]) { const t = a && tabOf(a); if (t) ZT.close(t.id); }
        await sleep(400);   // fixed-wait: a user's pace, and the panes at rest
        try { ZT.select("zotero-pane"); CP().collapsed = ctxWas; } catch (e) {}
        await wvT.erase(...made);
        if (prevSplit === undefined) Zotero.Prefs.clear("weavero.enableSplitView"); else Zotero.Prefs.set("weavero.enableSplitView", prevSplit);
        try { Zotero.Prefs.clear("weavero.tabSplits"); win.resizeTo(ow, oh); } catch (e) {}
        await sleep(400);   // fixed-wait: the window takes its size
    });

    const DONE = { related: 1, links: 0, tags: 2 }, LINKED = { related: 0, links: 1, tags: 2 }, BARE = { related: 0, links: 0, tags: 0 }, SAME = { related: 0, links: 0, tags: 2 };

    it("Related, + pressed at once: the right paper is related", async function () {
        await relate();
        assert.deepEqual(await result("related, at once"), { left: SAME, right: DONE });
    });
    it("Related, the right side selected first: the right paper is related", async function () {
        await selectRightFirst();
        await relate();
        assert.deepEqual(await result("related, right side selected first"), { left: SAME, right: DONE });
    });
    it("Attachments, + pressed at once, a web link: it goes to the right paper", async function () {
        await addLink();
        assert.deepEqual(await result("attachments, at once"), { left: SAME, right: LINKED });
    });
    it("Attachments, the right side selected first: the web link goes to the right paper", async function () {
        await selectRightFirst();
        await addLink();
        assert.deepEqual(await result("attachments, right side selected first"), { left: SAME, right: LINKED });
    });
    it("Remove All Tags, chosen after a second: the right paper's tags go", async function () {
        await removeTags(1000);
        assert.deepEqual(await result("tags' menu, open 1 s"), { left: SAME, right: BARE });
    });
    it("Remove All Tags, the menu left open for 17 seconds: the right paper's tags go", async function () {
        await removeTags(17000);
        assert.deepEqual(await result("tags' menu, open 17 s"), { left: SAME, right: BARE });
    });
    it("Remove All Tags, the right side selected first: the right paper's tags go", async function () {
        await selectRightFirst();
        await removeTags(1000);
        assert.deepEqual(await result("tags' menu, right side selected first"), { left: SAME, right: BARE });
    });
    it("Related, a click on the right document, + right after: the right paper is related", async function () {
        await pressDocument();
        await relate(undefined, true);
        assert.deepEqual(await result("related, document clicked, no wait"), { left: SAME, right: DONE });
    });
    it("Attachments, a click on the right document, + right after: the web link goes to the right paper", async function () {
        await pressDocument();
        await addLink(true);
        assert.deepEqual(await result("attachments, document clicked, no wait"), { left: SAME, right: LINKED });
    });
    it("Related, the left side selected again while Zotero's window is open: the right paper is related", async function () {
        await relate(async () => { ZT.select(tabOf(attL).id); await sleep(900); });   // fixed-wait: the panes come to rest
        assert.deepEqual(await result("related, left selected meanwhile"), { left: SAME, right: DONE });
    });
    it("Related, the split separated while Zotero's window is open: the right paper is related", async function () {
        await relate(async () => { wv._wvTabSplitSeparate(win, split.id); await sleep(900); });   // fixed-wait: the split is taken down in steps
        assert.deepEqual(await result("related, separated meanwhile"), { left: SAME, right: DONE });
    });
    it("Tags, + pressed at once, a tag typed: it goes to the right paper", async function () {
        await press(plus('tags-box[data-pane="tags"]'));
        await sleep(1200);   // fixed-wait: a user's pace, and the panes at rest
        // On a busy computer the document takes the focus first, and the field has it back later.
        await waitFor(() => doc.activeElement.closest('tags-box[data-pane="tags"] editable-text'), 10000, "the new tag's field");
        const ae = doc.activeElement, field = ae && ae.closest("editable-text"), pane = ae && ae.closest("item-details");
        assert.ok(field && field.closest('tags-box[data-pane="tags"]'), "a new tag is being typed");
        assert.equal(win.getComputedStyle(ae).visibility, "visible", "in a pane on screen");
        assert.equal(pane.item.id, R.id, "the right side's");
        field.value = "wv three";
        ae.blur();
        await waitFor(() => L.getTags().length + R.getTags().length > 4, 8000, "the tag saved");
        assert.deepEqual(await result("tags +, at once"), { left: SAME, right: { related: 0, links: 0, tags: 3 } });
    });
    it("Related, - pressed at once: only the right paper's relation goes", async function () {
        for (const it of [L, R]) { it.addRelatedItem(T); await it.saveTx(); T.addRelatedItem(it); await T.saveTx(); }
        const minus = await waitFor(() => paneOfRight().querySelector('related-box[data-pane="related"] .row .zotero-clicky-minus'), 8000, "the relation's row");
        await press(minus);
        await waitFor(() => L.relatedItems.length + R.relatedItems.length < 2, 8000, "a relation removed");
        assert.deepEqual(await result("related -, at once"), { left: DONE, right: SAME });
    });
    it("the type of the item, chosen in its menu: the right paper's type changes", async function () {
        const type = async (it) => Zotero.ItemTypes.getName(Number(await Zotero.DB.valueQueryAsync("SELECT itemTypeID FROM items WHERE itemID=?", it.id)));
        try {
            const list = paneOfRight().querySelector("info-box #item-type-menu, item-box #item-type-menu");
            await press(list);
            await waitFor(() => list.menupopup.state === "open", 8000, "the types");
            await sleep(1200);   // fixed-wait: a user's pace, and the panes at rest
            const id = String(Zotero.ItemTypes.getID("magazineArticle")), entry = Array.from(list.menupopup.children).find((n) => n.getAttribute("value") === id);
            const answer = (async () => { try { const w = await waitFor(() => windowOf(/commonDialog/), 2500, "a question"); await sleep(1500); w.document.getElementById("commonDialog").acceptDialog(); } catch (e) {} })();   // fixed-wait: a user reading the question
            list.menupopup.activateItem(entry);
            await answer;
            await sleep(800);   // fixed-wait: a user's pace, and the panes at rest
            const got = [await type(L), await type(R)];
            say("item type, at once: left " + got[0] + ", right " + got[1]);
            assert.deepEqual(got, ["journalArticle", "magazineArticle"]);
        }
        finally { for (const it of [L, R]) { it.setType(Zotero.ItemTypes.getID("journalArticle")); await it.saveTx(); } }
    });
    it("Swap First/Last Names in a creator's menu: the right paper's creator changes", async function () {
        const first = async (it) => String(await Zotero.DB.valueQueryAsync("SELECT firstName FROM creators JOIN itemCreators USING (creatorID) WHERE itemID=?", it.id));
        try {
            for (const it of [L, R]) { it.setCreators([{ creatorType: "author", firstName: "Ada", lastName: "Invented" }]); await it.saveTx(); }
            const name = await waitFor(() => paneOfRight().querySelector("#itembox-field-value-creator-0-lastName"), 8000, "the author's row");
            const popup = paneOfRight().querySelector("#zotero-creator-transform-menu");
            await press(name, 2);
            await waitFor(() => popup.state === "open", 8000, "the author's menu");
            await sleep(1200);   // fixed-wait: a user's pace, and the panes at rest
            popup.activateItem(popup.querySelector("#creator-transform-swap-names"));
            await sleep(1500);   // fixed-wait: a user's pace, and the panes at rest
            const got = [await first(L), await first(R)];
            say("creator swap, at once: left " + got[0] + ", right " + got[1]);
            assert.deepEqual(got, ["Ada", "Invented"]);
        }
        finally { for (const it of [L, R]) { it.setCreators([]); await it.saveTx(); } }
    });
    // A field pressed in the right side's pane at once, half typed, then the left document pressed.
    for (const [name, field, get] of /** @type {[string, () => any, (it: any) => any][]} */ ([
        ["the title", () => paneOfRight().querySelector("item-pane-header .title editable-text"), (it) => it.getField("title")],
        ["the abstract", () => paneOfRight().querySelector('abstract-box[data-pane="abstract"] editable-text'), (it) => it.getField("abstractNote")],
        ["a field of Info", () => paneOfRight().querySelector("#itembox-field-value-volume"), (it) => it.getField("volume")],
    ])) {
        it(name + " half typed, then the left document pressed: the right paper has it, the left one nothing", async function () {
            const was = [L, R].map((it) => [it.getField("title"), it.getField("abstractNote"), it.getField("volume")]), left = get(L);
            try {
                await press(field());
                await sleep(1200);   // fixed-wait: a user's pace, and the panes at rest
                const ae = doc.activeElement, pane = ae.closest("item-details");
                assert.ok(pane && pane.item.id === R.id && win.getComputedStyle(ae).visibility === "visible", "the field is being edited in the right side's pane, on screen: " + ae.localName + " " + ae.className);
                ae.setUserInput("WV-TEST half typed");
                await sleep(300);   // fixed-wait: a user's pace
                await pressDocument(attL);
                await sleep(1500);   // fixed-wait: the field is saved when it is left
                say(name + " half typed: left " + JSON.stringify(get(L)) + ", right " + JSON.stringify(get(R)));
                assert.equal(get(L), left, "the left paper's own");
                assert.equal(get(R), "WV-TEST half typed", "the right paper's, saved");
                assert.equal(field().value, "WV-TEST half typed", "shown in the right side's pane");
            }
            finally {
                for (const [i, it] of [L, R].entries()) { ["title", "abstractNote", "volume"].forEach((f, k) => it.setField(f, was[i][k])); await it.saveTx(); }
            }
        });
    }
    // Zotero selects the whole field on a focus that no press made (editableText.js): the next letter would take its place.
    for (const [name, field] of /** @type {[string, () => any][]} */ ([
        ["the title", () => paneOfRight().querySelector("item-pane-header .title editable-text")],
        ["the abstract", () => paneOfRight().querySelector('abstract-box[data-pane="abstract"] editable-text')],
    ])) {
        it(name + " pressed: its words are not all selected", async function () {
            const was = R.getField("abstractNote");
            try {
                R.setField("abstractNote", "WV-TEST words of an abstract"); await R.saveTx();
                await waitFor(() => field().value === (name === "the title" ? R.getField("title") : "WV-TEST words of an abstract"), 8000, "fixture: the field shows its words");
                await press(field());
                await sleep(1300);   // fixed-wait: past the second in which the field may take the focus back
                const ae = doc.activeElement, pane = ae.closest("item-details");
                assert.ok(pane && pane.item.id === R.id && win.getComputedStyle(ae).visibility === "visible" && ae.value.length > 5, "fixture: the field is being edited: " + ae.localName + " " + ae.className);
                say(name + " pressed: selected " + ae.selectionStart + " to " + ae.selectionEnd + " of " + ae.value.length);
                assert.equal(ae.selectionStart, ae.selectionEnd, "a caret, nothing selected");
            }
            finally { R.setField("abstractNote", was); await R.saveTx(); }
        });
    }
    // The everyday order: Zotero gives the document the focus as the side is selected, while the button is still down.
    for (const [name, words, field] of /** @type {[string, () => string, () => any][]} */ ([
        ["the title", () => R.getField("title"), () => paneOfRight().querySelector("item-pane-header .title editable-text")],
        ["the abstract", () => R.getField("abstractNote"), () => paneOfRight().querySelector('abstract-box[data-pane="abstract"] editable-text')],
        ["a tag", () => "wv one", () => Array.from(paneOfRight().querySelectorAll('tags-box[data-pane="tags"] editable-text')).find((e) => e.value === "wv one")],
    ])) {
        it(name + " pressed, the document focused before the release, a letter typed: its words are still there", async function () {
            const was = R.getField("abstractNote");
            try {
                R.setField("abstractNote", "WV-TEST words of an abstract"); await R.saveTx();
                const text = words();
                await waitFor(() => field().value === text, 8000, "fixture: the field shows its words");
                let left = "";
                await press(field(), 0, false, async () => {
                    const inside = () => doc.activeElement && doc.activeElement.closest("item-details");
                    for (const t0 = Date.now(); inside() && Date.now() - t0 < 1500;) await sleep(20);
                    left = inside() ? "by the test" : "by Zotero";
                    if (inside()) doc.getElementById(tabOf(attR).id).querySelector("browser").focus();
                    await sleep(50);
                    assert.isNotOk(inside(), "fixture: the document has the focus before the release");
                });
                await sleep(1300);   // fixed-wait: past the second in which the field may take the focus back
                const ae = doc.activeElement, pane = ae.closest("item-details");
                assert.ok(pane && pane.item.id === R.id && win.getComputedStyle(ae).visibility === "visible", "the field is being edited in the right side's pane: " + ae.localName + " " + ae.className);
                const at = [ae.selectionStart, ae.selectionEnd];
                wvT.realKey(win, "x");
                await sleep(200);   // fixed-wait: a user's pace
                say(name + " pressed, focus moved " + left + ": caret " + at.join("-") + ", now " + JSON.stringify(ae.value));
                if (name !== "a tag") assert.isAbove(at[0], 0, "the caret where it was pressed, not at the start");
                assert.equal(ae.value.length, text.length + 1, "one letter more: " + ae.value);
                assert.equal(ae.value.slice(0, at[0]) + ae.value.slice(at[0] + 1), text, "and every word still there");
                ae.setUserInput(text);
            }
            finally {
                await sleep(300);   // fixed-wait: the field at rest
                R.setField("abstractNote", was); await R.saveTx();
            }
        });
    }
    // Zotero's own menu of a field without the focus: Paste takes the place of all its words (utilities_internal.js updateEditContextMenu).
    it("the abstract, Paste in its right-click menu: the right paper has the pasted words, also once the field is left", async function () {
        const U = Zotero.Utilities.Internal, own = Object.prototype.hasOwnProperty.call(U, "getClipboard"), had = U.getClipboard, was = R.getField("abstractNote"), left = L.getField("abstractNote");
        const field = () => paneOfRight().querySelector('abstract-box[data-pane="abstract"] editable-text');
        U.getClipboard = () => "WV-TEST pasted words";   // the computer's own clipboard stays as it is
        try {
            R.setField("abstractNote", "WV-TEST words of an abstract"); await R.saveTx();
            await waitFor(() => field().value === "WV-TEST words of an abstract", 8000, "fixture: the field shows its words");
            await press(field(), 2);
            const popup = await waitFor(() => { const p = doc.getElementById("zotero-editable-text-menu"); return p && p.state === "open" && p; }, 8000, "the field's menu");
            await sleep(600);   // fixed-wait: a user's pace
            const paste = popup.querySelector('[data-action="paste"]');
            assert.isOk(paste, "fixture: the menu has Paste");
            paste.disabled = false;   // greyed when the computer's clipboard is empty
            popup.activateItem(paste);
            await sleep(1500);   // fixed-wait: the panes at rest
            await pressDocument(attL);
            await sleep(1500);   // fixed-wait: a field is saved when it is left
            say("the abstract, Paste: left " + JSON.stringify(L.getField("abstractNote")) + ", right " + JSON.stringify(R.getField("abstractNote")));
            assert.equal(R.getField("abstractNote"), "WV-TEST pasted words");
            assert.equal(L.getField("abstractNote"), left, "the left paper's own");
        }
        finally {
            if (own) U.getClipboard = had; else delete U.getClipboard;
            R.setField("abstractNote", was); await R.saveTx();
        }
    });
    it("the left side's pane closed, a field of the right one pressed: it is edited in the right side's pane", async function () {
        await setPaneOpen(false);
        assert.equal(ZT.selectedID, tabOf(attL).id, "fixture: the left side selected");
        await press(paneOfRight().querySelector("#itembox-field-value-volume"));
        await sleep(1300);   // fixed-wait: the panes at rest
        assert.isNotOk(ghost(), "fixture: no other pane on screen");
        const ae = doc.activeElement, pane = ae && ae.closest("item-details");
        assert.ok(pane && pane.item.id === R.id && win.getComputedStyle(ae).visibility === "visible", "the field is being edited: " + (ae && ae.localName + " " + ae.className));
    });
    it("the title pressed, then the same side's document at once: the document keeps the focus", async function () {
        await press(paneOfRight().querySelector("item-pane-header .title editable-text"));
        await sleep(200);   // fixed-wait: within the second the field may take the focus back
        await pressDocument(attR);
        await sleep(1300);   // fixed-wait: past that second
        const ae = doc.activeElement;
        assert.isNull(ae && ae.closest("item-details"), "not back in a pane: " + (ae && ae.localName + " " + ae.className));
    });
    it("the title pressed and the document with no pause at all, as on a busy computer: the document keeps the focus", async function () {
        await press(paneOfRight().querySelector("item-pane-header .title editable-text"));
        await pressDocument(attR);
        await sleep(1300);   // fixed-wait: past the second in which the field may take the focus back
        const ae = doc.activeElement;
        assert.isNull(ae && ae.closest("item-details"), "not back in a pane: " + (ae && ae.localName + " " + ae.className));
    });
    it("what changes in a paper while its pane waits is there when it comes back: a tag, a relation, the title; each side", async function () {
        const shown = () => ghost().querySelector("item-details");
        const tags = () => Array.from(shown().querySelectorAll('tags-box[data-pane="tags"] editable-text')).map((e) => e.value).sort();
        // Each side's own pane drawn once.
        for (const a of [attR, attL]) { ZT.select(tabOf(a).id); await sleep(1200); }   // fixed-wait: the panes at rest
        for (const [mine, it, beside] of [[attR, R, attL], [attL, L, attR]]) {
            ZT.select(tabOf(mine).id);
            await sleep(1200);   // fixed-wait: the panes at rest; `it`'s own pane waits now
            const title = it.getField("title");
            try {
                it.addTag("wv later"); it.addRelatedItem(T); it.setField("title", title + ", renamed");
                await it.saveTx();
                await sleep(500);   // fixed-wait: the change reaches the panes
                ZT.select(tabOf(beside).id);
                await waitFor(() => shown().item.id === it.id, 5000, "its own pane");
                await sleep(800);   // fixed-wait: the sections drawn
                assert.deepEqual(tags(), ["wv later", "wv one", "wv two"]);
                assert.equal(shown().querySelectorAll('related-box[data-pane="related"] .row').length, 1, "the relation");
                assert.equal(shown().querySelector("item-pane-header .title editable-text").value, title + ", renamed");
            }
            finally { it.removeTag("wv later"); it.removeRelatedItem(T); it.setField("title", title); await it.saveTx(); }
        }
    });
    it("Attachments, + and its entries for a file and a link to a file: Zotero is asked for the right paper", async function () {
        // Zotero's own file window cannot be answered here: what it is opened for is read instead.
        const ZP = win.ZoteroPane, own = Object.prototype.hasOwnProperty.call(ZP, "addAttachmentFromDialog"), had = ZP.addAttachmentFromDialog, asked = [];
        ZP.addAttachmentFromDialog = (link, id) => { asked.push([link, id]); };
        try {
            for (const k of [0, 1]) {
                ZT.select(tabOf(attL).id);
                await sleep(1200);   // fixed-wait: the panes at rest
                await press(plus('attachments-box[data-pane="attachments"]'));
                const popup = await waitFor(() => Array.from(doc.querySelectorAll("attachments-box .add-popup")).find((p) => p.state === "open"), 8000, "the menu of +");
                await sleep(1200);   // fixed-wait: a user's pace
                popup.activateItem(popup.children[k]);
                await waitFor(() => asked.length > k, 5000, "Zotero asked");
            }
        }
        finally { if (own) ZP.addAttachmentFromDialog = had; else delete ZP.addAttachmentFromDialog; }
        say("attachments, file and link to a file, at once: " + JSON.stringify(asked.map(([link, id]) => [link, id === R.id ? "right" : id === L.id ? "left" : id])));
        assert.deepEqual(asked, [[false, R.id], [true, R.id]]);
    });
    it("a menu opened from the pane keeps it in place until it closes", async function () {
        const was = ghost(), box = was.querySelector('attachments-box[data-pane="attachments"]'), popup = box.querySelector(".add-popup");
        await press(plus('attachments-box[data-pane="attachments"]'));
        await waitFor(() => popup.state === "open", 8000, "the menu");
        // fixed-wait: longer than the limit there was (4 s): nothing may move meanwhile
        await sleep(6000);
        assert.equal(popup.state, "open", "the menu is open");
        assert.strictEqual(ghost(), was, "the pane pressed is still there");
        popup.hidePopup();
        await waitFor(() => ghost() !== was, 5000, "the panes' exchange after the menu");
        assert.equal(ghost().querySelector("item-details").item.id, L.id, "the left side's own");
    });
    it("fifty changes of side: two panes, each with its item, none left after the split", async function () {
        const own = () => Array.from(doc.querySelectorAll(".wv-tsplit-own")), seen = new Map(), took = [];
        for (let i = 0; i < 50; i++) {
            const to = i % 2 ? attL : attR, beside = i % 2 ? R : L;
            const t0 = win.performance.now();
            ZT.select(tabOf(to).id);
            for (; !(ghost() && ghost().querySelector("item-details").item.id === beside.id) && win.performance.now() - t0 < 5000;) await sleep(1);
            ghost().getBoundingClientRect();
            took.push(win.performance.now() - t0);
            await sleep(250);   // fixed-wait: the sections drawn, so that the next change starts at rest
            for (const p of own()) {
                const id = p.querySelector("item-details").item.id;
                assert.equal(seen.has(p) ? seen.get(p) : id, id, "a pane keeps its item, change " + i);
                seen.set(p, id);
            }
        }
        took.sort((a, b) => a - b);
        say("after 50 changes: panes " + own().length + ", made " + seen.size + "; a change: median " + ((took[24] + took[25]) / 2).toFixed(1) + " ms, longest " + took[49].toFixed(1)
            + " ms; elements in the layer " + ghost().parentNode.querySelectorAll("*").length);
        assert.deepEqual([own().length, seen.size], [2, 2], "two panes, made once");
        wv._wvTabSplitSeparate(win, split.id);
        await waitFor(() => !own().length, 5000, "no pane left");
        assert.equal(doc.querySelectorAll("#wv-tsplit-ghost").length, 0);
    });
});
