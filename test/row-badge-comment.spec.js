/* global describe, it, before, after, afterEach, assert, Zotero, IOUtils, PathUtils, wvT */

// A group library's items list: the name of the member who added an annotation (Weavero's badge) stands INSIDE the row's
// comment cell. The comment's text is read from that cell, and until 2026-12-26 the name was read with it: "great point" by
// Wvada showed as "great pointWvada" without its badge, and a comment ending in a link opened the link with the name at its end.
// The group is a local one of the runner's throwaway profile (a random id, never a real group's); the runner never syncs.

describe("Weavero — the items list: a comment and the name of who added it stay two things", function () {
    this.timeout(90000);
    /** @type {any} */ let wv;
    /** @type {any} */ let win;
    /** @type {any} */ let doc;
    /** @type {any} */ let ZP;
    /** @type {any} */ let group;
    /** @type {any} */ let P;
    /** @type {Record<string, any>} */ const A = {};
    const ONE = "Wvada Marginalia", TWO = "Wvbo Cardigan";
    let ME = "";
    const PREFS = ["weavero.inlineLinks", "weavero.enableItemsList"];
    /** @type {Record<string, any>} */ const was = {};

    /** What each row is to show: the text drawn, the text kept for the popup, the names, the addresses its links open. */
    const want = () => ({
        plain: { text: "great point", kept: "great point", names: [ONE], links: [] },
        link: { text: "see https://doi.org/10.1000/x", kept: "see https://doi.org/10.1000/x", names: [ONE], links: ["https://doi.org/10.1000/x"] },
        rich: { text: "bold words, https://example.org/rich", kept: "**bold** words, https://example.org/rich", names: [TWO], links: ["https://example.org/rich"] },
        second: { text: "https://example.org/two", kept: "https://example.org/two", names: [TWO], links: ["https://example.org/two"] },
        mine: { text: "mine https://example.org/own", kept: "mine https://example.org/own", names: [ME], links: ["https://example.org/own"] },
    });

    const cellOf = (a) => {
        const i = ZP.itemsView.getRowIndexByID(a.id);
        if (i === false || i === undefined) return null;
        const row = [...doc.querySelectorAll(".annotation-row")].find((r) => String(r.id).endsWith("-row-" + i));
        return row ? row.querySelector(".cell.annotation-comment") : null;
    };
    const namesIn = (cell) => [...cell.querySelectorAll(".wv-annotation-added-by")].map((b) => b.textContent);
    const shown = () => {
        /** @type {Record<string, any>} */ const out = {};
        for (const k of Object.keys(want())) {
            const cell = cellOf(A[k]), wrap = cell && cell.querySelector(".wv-text-wrap");
            out[k] = wrap ? {
                text: wrap.textContent, kept: cell.getAttribute("data-comment-text"), names: namesIn(cell),
                links: [...cell.querySelectorAll(".wv-url-span")].map((s) => s.getAttribute("data-href") || s.textContent),
            } : null;
        }
        return out;
    };
    /** Every row drawn by Weavero, with the member's name known to it. */
    const drawn = () => Object.keys(want()).every((k) => { const c = cellOf(A[k]); return c && c.hasAttribute("data-wv-added-by") && c.querySelector(".wv-text-wrap"); });
    const settled = async (what) => {
        assert.isOk(await wvT.waitFor(() => drawn() || null, 15000, 50), "the rows are drawn: " + what);
        await wvT.sleep(400);   // fixed-wait: a second pass within it must change nothing (cells are not drawn again under 300 ms).
    };

    before(async () => {
        wv = wvT.plugin();
        win = wvT.win();
        doc = win.document;
        ZP = win.ZoteroPane;
        for (const p of PREFS) was[p] = Zotero.Prefs.get(p);
        let uid = Zotero.Users.getCurrentUserID();
        if (!uid) { await Zotero.Users.setCurrentUserID(1); uid = 1; }
        if (!Zotero.Users.getName(uid)) await Zotero.Users.setName(uid, "WV Test User");
        ME = Zotero.Users.getName(uid);
        group = /** @type {any} */ (new Zotero.Group());
        group.id = Zotero.Utilities.rand(100000, 900000);
        group.name = "WV-TEST row badge " + Zotero.Utilities.randomString(4);
        group.description = "";
        group.editable = true;
        group.filesEditable = true;
        group.version = Zotero.Utilities.rand(1000, 10000);
        await group.saveTx();
        P = /** @type {any} */ (new Zotero.Item("journalArticle"));
        P.libraryID = group.libraryID;
        P.setField("title", "WV-TEST-ROWBADGE paper");
        await P.saveTx();
        const path = PathUtils.join(PathUtils.tempDir, "wv-rowbadge-" + P.id + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = /** @type {any} */ (await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: P.id }));
        await IOUtils.remove(path, { ignoreAbsent: true });
        const ids = [880000 + Zotero.Utilities.rand(1, 40000), 930000 + Zotero.Utilities.rand(1, 40000)];
        await Zotero.Users.setName(ids[0], ONE);
        await Zotero.Users.setName(ids[1], TWO);
        const w = want();
        let n = 0;
        for (const [k, by] of /** @type {[string, number][]} */ ([["plain", ids[0]], ["link", ids[0]], ["rich", ids[1]], ["second", ids[1]], ["mine", uid], ["bare", ids[0]]])) {
            const a = /** @type {any} */ (new Zotero.Item("annotation"));
            a.libraryID = group.libraryID;
            a.parentID = att.id;
            a.annotationType = "highlight";
            a.annotationText = "WV-TEST-ROWBADGE text " + ++n;
            a.annotationComment = w[k] ? w[k].kept : "";
            a.annotationColor = "#ffd400";
            a.annotationSortIndex = "00000|00040" + n + "|00000";
            a.annotationPosition = JSON.stringify({ pageIndex: 0, rects: [[100, 390 - 20 * n, 400, 402 - 20 * n]] });
            await a.saveTx();
            await a.updateCreatedByUser(by, null);
            A[k] = a;
        }
        if (win.Zotero_Tabs.selectedID !== "zotero-pane") win.Zotero_Tabs.select("zotero-pane");
        await ZP.collectionsView.selectLibrary(group.libraryID);
        await ZP.selectItems([A.plain.id]);
    });

    afterEach(() => { for (const p of PREFS) if (Zotero.Prefs.get(p) !== was[p]) Zotero.Prefs.set(p, was[p]); });

    after(async () => {
        try { await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID); } catch (e) { Zotero.debug("[wv-test] " + e); }
        if (group) await group.eraseTx();
    });

    it("each comment is its own text, its links open their own address, and the name is on its badge", async () => {
        await settled("first");
        assert.deepEqual(shown(), want());
    });

    it("the same once the rows are drawn again, and after one more pass", async () => {
        await settled("before");
        ZP.itemsView.tree.invalidate();
        await wvT.sleep(50);   // fixed-wait: the tree draws at its next frame.
        await settled("again");
        assert.deepEqual(shown(), want());
        wv._markCellLinks(doc);
        assert.deepEqual(shown(), want(), "a pass that has nothing to draw");
    });

    it("a press on a row's comment icon, and its click from the keyboard, open the popup with the comment alone", async () => {
        await settled("before the presses");
        const own = Object.getOwnPropertyDescriptor(wv, "openCommentPopup"), w = /** @type {Record<string, any>} */ (want());
        /** @type {string[]} */ let got = [];
        wv.openCommentPopup = (text) => { got.push(text); };
        const mouse = (el, type, detail) => el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, composed: true, view: win, button: 0, detail }));
        try {
            // Without the text kept on the cell, it is read from what the cell shows, where the member's name stands too.
            for (const kept of [true, false]) for (const k of Object.keys(w)) for (const how of ["press", "keyboard"]) {
                const cell = cellOf(A[k]), icon = cell.querySelector(".wv-tree-icon"), text = cell.getAttribute("data-comment-text"), what = k + ", " + how + (kept ? "" : ", no text kept");
                assert.isOk(icon, "fixture: the icon of " + k);
                got = [];
                try {
                    if (!kept) cell.removeAttribute("data-comment-text");
                    if (how === "press") for (const type of ["mousedown", "mouseup", "click"]) mouse(icon, type, 1);
                    else mouse(icon, "click", 0);
                }
                finally { cell.setAttribute("data-comment-text", text); }
                await wvT.waitFor(() => got.length || null, 3000, 10);
                await wvT.sleep(30);   // fixed-wait: a second popup of the same press would be asked for by now.
                assert.deepEqual(got, [kept ? w[k].kept : w[k].text], what);
            }
        }
        finally { if (own) Object.defineProperty(wv, "openCommentPopup", own); else delete wv.openCommentPopup; }
    });

    /** Every stored comment, from the database and as Zotero holds it. */
    const stored = async () => {
        /** @type {Record<string, any>} */ const out = {};
        for (const k of Object.keys(A)) out[k] = [await Zotero.DB.valueQueryAsync("SELECT comment FROM itemAnnotations WHERE itemID=?", A[k].id) || "", A[k].annotationComment || ""];
        return out;
    };
    const asMade = () => Object.fromEntries(Object.keys(A).map((k) => { const c = /** @type {Record<string, any>} */ (want())[k]; return [k, c ? [c.kept, c.kept] : ["", ""]]; }));

    // The two places that write a comment: Weavero's Edit Bookmark window and the field of the reader's sidebar.
    it("the stored comments stay letter for letter: drawn, pointed at, opened, edited and left again", async () => {
        await settled("before");
        assert.deepEqual(await stored(), asMade(), "as made");
        const popup = () => { const p = doc.getElementById("weavero-panel"); return p && p.style.display === "block" ? p : null; };
        for (const inline of [true, false]) {
            Zotero.Prefs.set("weavero.inlineLinks", inline);
            await wvT.waitFor(() => (cellOf(A.link).querySelector(".wv-text-wrap") && !!cellOf(A.link).querySelector(".wv-url-span") === inline ? true : null), 5000, 50);
            for (const k of Object.keys(want())) {
                const at = cellOf(A[k]), icon = at.querySelector(".wv-tree-icon");
                for (const el of [at, at.querySelector(".wv-url-span"), icon].filter(Boolean)) for (const t of ["mouseover", "mousemove"]) el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, view: win }));
                wv.openCommentPopup(at.getAttribute("data-comment-text"), { anchorNode: icon || at });
                assert.isOk(popup(), "its popup: " + k);
                popup().hidePopup();
            }
        }
        assert.deepEqual(await stored(), asMade(), "pointed at, its popup opened and closed");

        /** @type {string[]} */ const saved = [];
        const obs = Zotero.Notifier.registerObserver({ notify: (/** @type {string} */ ev, /** @type {string} */ _type, /** @type {any} */ ids) => { if (ev === "modify") for (const k of Object.keys(A)) if (ids.includes(A[k].id)) saved.push(k); } }, ["item"], "wv-test-row-badge");
        const panel = () => doc.getElementById("wv-bm-editdlg-panel");
        /** Edits row `k` in the Edit Bookmark window. */
        const edit = async (/** @type {string} */ k, /** @type {(field: HTMLTextAreaElement) => void} */ change, /** @type {string} */ button) => {
            let done = 0;
            await wv._bmShowBookmarkEditor(win, { id: "wv-rowbadge-" + k, type: "item", libraryID: group.libraryID, itemKey: A[k].key, label: "WV-TEST " + k }, {
                rename: async () => {}, resetName: async () => {}, setUrl: async () => {}, setComment: async () => {}, reRender: () => { done++; },
            });
            assert.isOk(await wvT.waitFor(() => (panel() && panel().state === "open" ? true : null), 5000, 20), "the window: " + k);
            const field = panel().querySelector("textarea");
            assert.strictEqual(field.value, A[k].annotationComment || "", "the field holds the comment alone: " + k);
            field.focus();
            change(field);
            panel().querySelector(button).click();
            assert.isOk(await wvT.waitFor(() => (!panel() ? true : null), 5000, 20), "closed: " + k);
            return done;
        };
        const SAVE = ".wv-bm-editdlg-btn-primary", CANCEL = ".wv-bm-editdlg-btn:not(.wv-bm-editdlg-btn-primary)";
        try {
            for (const k of Object.keys(A)) {
                await edit(k, () => {}, SAVE);
                await edit(k, (f) => { if (!f.readOnly) f.value += " typed"; }, CANCEL);
            }
            assert.deepEqual([await stored(), saved], [asMade(), []], "left as they were: nothing written");
            // The window may close before Zotero has the comment saved (1.3): waited for, in the database and in Zotero.
            const now = async (/** @type {string} */ c) => { let m = (await stored()).mine; for (let i = 0; i < 100 && !(m[0] === c && m[1] === c); i++) { await wvT.sleep(50); m = (await stored()).mine; } return m; };
            await edit("mine", (f) => { f.value += "!"; }, SAVE);
            assert.deepEqual(await now(want().mine.kept + "!"), [want().mine.kept + "!", want().mine.kept + "!"], "one letter typed: that letter, no name");
            await edit("mine", (f) => { f.value = want().mine.kept; }, SAVE);
            await now(want().mine.kept);
            assert.deepEqual(await stored(), asMade(), "and back");
            assert.deepEqual(saved.filter((k) => k !== "mine"), [], "no other annotation written");
        } finally {
            Zotero.Notifier.unregisterObserver(obs);
            if (panel()) panel().remove();
        }

        const reader = await wvT.openReaderTab(P.getAttachments()[0], 30000);
        try {
            const rdoc = () => reader._iframeWindow && reader._iframeWindow.document;
            const fieldOf = (/** @type {string} */ k) => { const r = rdoc() && rdoc().querySelector('[data-sidebar-annotation-id="' + A[k].key + '"]'); return r ? r.querySelector(".comment .content") : null; };
            // Its annotations on show, as a user has them.
            await wvT.waitFor(() => (reader._internalReader && rdoc() ? true : null), 15000, 50);
            reader._internalReader.toggleSidebar(true);
            reader._internalReader.setSidebarView("annotations");
            for (const k of Object.keys(want())) {
                assert.isOk(await wvT.waitFor(() => fieldOf(k), 20000, 100), "its field in the reader's sidebar: " + k);
                assert.strictEqual(fieldOf(k).textContent, /** @type {Record<string, any>} */ (want())[k].kept, "the field holds the comment alone: " + k);
                fieldOf(k).click();
                // One's own can be written in; the others' stay closed to writing.
                if (k === "mine") assert.isOk(await wvT.waitFor(() => (fieldOf(k) && fieldOf(k).isContentEditable ? true : null), 10000, 50), "open for editing");
                fieldOf(k).focus();
                await wvT.sleep(50);   // fixed-wait: the reader takes the field over at its focus.
                fieldOf(k).blur();
            }
            await wvT.sleep(1500);   // fixed-wait: what must not come (the reader saves a moment after).
        } finally { wvT.closeReaderTab(reader); }
        assert.deepEqual(await stored(), asMade(), "the reader's field entered and left");
        win.Zotero_Tabs.select("zotero-pane");
    });

    it("links as icons, then as text again: the comments and the names stay", async () => {
        await settled("before");
        Zotero.Prefs.set("weavero.inlineLinks", false);
        const icons = want();
        for (const k of Object.keys(icons)) { icons[k].text = icons[k].kept; icons[k].links = []; }
        await wvT.waitFor(() => (JSON.stringify(shown()) === JSON.stringify(icons) ? true : null), 5000, 50);
        assert.deepEqual(shown(), icons, "as icons");
        Zotero.Prefs.set("weavero.inlineLinks", true);
        await wvT.waitFor(() => (JSON.stringify(shown()) === JSON.stringify(want()) ? true : null), 5000, 50);
        assert.deepEqual(shown(), want(), "as text");
    });

    it("links in the items list off: Zotero's plain comment, and the name still on its badge", async () => {
        await settled("before");
        const plain = () => {
            /** @type {Record<string, any>} */ const out = {};
            for (const k of Object.keys(want())) {
                const cell = cellOf(A[k]);
                out[k] = cell && [[...cell.childNodes].filter((c) => c.nodeType === 3).map((c) => c.data).join(""), ...namesIn(cell)];
            }
            return out;
        };
        /** @type {Record<string, any>} */ const w = {};
        for (const [k, v] of Object.entries(want())) w[k] = [v.kept, ...v.names];
        Zotero.Prefs.set("weavero.enableItemsList", false);
        await wvT.waitFor(() => (JSON.stringify(plain()) === JSON.stringify(w) ? true : null), 5000, 50);
        assert.deepEqual(plain(), w);
        // The other links switch, turned meanwhile: the rows are written again, with nothing of Weavero's to draw in them.
        for (const inline of [false, true]) {
            Zotero.Prefs.set("weavero.inlineLinks", inline);
            assert.deepEqual(plain(), w, "links as text " + (inline ? "on" : "off") + ": at once");
        }
    });

    it("a pass over rows already as they should be writes nothing, so none starts another", async () => {
        const writes = async (/** @type {() => void} */ pass) => {
            /** @type {string[]} */ const seen = [];
            const mo = new win.MutationObserver((/** @type {MutationRecord[]} */ l) => { for (const m of l) seen.push(m.type + " " + (/** @type {Element} */ (m.target).className || m.target.nodeName)); });
            mo.observe(ZP.itemsView.domEl, { childList: true, subtree: true, characterData: true });
            try { pass(); await wvT.sleep(1000); }   // fixed-wait: what must not come.
            finally { mo.disconnect(); }
            return seen;
        };
        const still = async () => { let n = 1; for (let i = 0; i < 10 && n; i++) n = (await writes(() => {})).length; assert.strictEqual(n, 0, "the list comes to rest"); };
        await settled("before");
        await still();
        assert.deepEqual(await writes(() => wv._markCellLinks(doc)), [], "links on");
        Zotero.Prefs.set("weavero.enableItemsList", false);
        await still();
        assert.isTrue(Object.keys(want()).every((k) => !cellOf(A[k]).querySelector(".wv-text-wrap")), "fixture: the links are taken away");
        assert.deepEqual(await writes(() => wv._markCellLinks(doc)), [], "links off");
        await still();
    });

    it("an annotation without a comment keeps its name beside its text", async () => {
        const i = ZP.itemsView.getRowIndexByID(A.bare.id);
        const row = await wvT.waitFor(() => [...doc.querySelectorAll(".annotation-row")].find((r) => String(r.id).endsWith("-row-" + i)) || null, 5000, 50);
        assert.isOk(row, "its row");
        assert.deepEqual([...row.querySelectorAll(":scope > .wv-annotation-added-by")].map((b) => b.textContent), [ONE]);
        assert.notInclude(row.querySelector(".cell.title").textContent, ONE);
    });
});
