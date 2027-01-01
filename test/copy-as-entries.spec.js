/* global describe, it, before, after, assert, Zotero */

// The "Copy As" entry list (url.ts WV_COPY_AS): one list for the reader
// window's tab menu (XUL builder _wvBuildCopyAsSubmenu) and the main
// window's tab menu (MenuManager children _wvCopyAsMenuManagerEntries).
// Survey 2026-10-06 §4 main / reader twins, 2026-10-21. Throw-away items in
// the runner's library (a parent with a citation key, a child note, a linked
// URL attachment), erased after.

describe("Weavero — Copy As: one entry list for the main window's and the reader window's tab menus", () => {
    let wv, win, parent, note, att, standalone;

    before(async function () {
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        win = Zotero.getMainWindow();
        if (!wv || !win) wvT.absent("!wv");
        for (const m of ["_wvCopyAsEntries", "_wvCiteItemsOf", "_wvBuildCopyAsSubmenu", "_wvCopyAsMenuManagerEntries"]) assert.isFunction(wv[m], m);
        parent = new Zotero.Item("journalArticle");
        parent.setField("title", "WV copy-as parent");
        parent.setField("citationKey", "wvCopyAsKey");
        await parent.saveTx();
        note = new Zotero.Item("note");
        note.parentID = parent.id;
        note.setNote("<p>wv copy-as child note</p>");
        await note.saveTx();
        att = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wv-copy-as", parentItemID: parent.id, title: "wv copy-as link" });
        standalone = new Zotero.Item("note");
        standalone.setNote("<p>wv copy-as standalone</p>");
        await standalone.saveTx();
    });

    after(async function () {
        for (const it of [standalone, parent]) { try { if (it) await it.eraseTx(); } catch (e) {} }
    });

    function withStubs(stubs, fn) {
        const saved = Object.keys(stubs).map((name) => {
            const own = Object.prototype.hasOwnProperty.call(wv, name);
            const orig = wv[name];
            wv[name] = stubs[name];
            return { name, own, orig };
        });
        try { return fn(); }
        finally { for (const s of saved) { if (s.own) wv[s.name] = s.orig; else delete wv[s.name]; } }
    }
    /** The labels the list should produce for `items`, from the live predicates. */
    function expectedLabels(items) {
        const cites = wv._wvCiteItemsOf(items);
        const out = [];
        for (const en of wv._wvCopyAsEntries()) {
            const set = en.cite ? cites : items;
            if (!en.visible(wv, set)) continue;
            if (en.sep) { out.push("-"); continue; }
            // Each entry names its weavero.ftl message (localisation slice 2).
            const l = en.l10n(wv, set);
            out.push(Zotero.Weavero.lib.wvStr(l.id, l.args));
        }
        return out;
    }

    it("the list: ten entries in the canonical order; the cite-able items are the parents of child attachments and notes, duplicates collapsed, standalone items themselves", () => {
        assert.deepEqual(wv._wvCopyAsEntries().map(e => e.key), ["citation", "bibliography", "citationKey", "sep1", "selectLink", "openLink", "onlineLink", "sepBbt", "bibtex", "biblatex"]);
        assert.deepEqual(wv._wvCiteItemsOf([att, note]).map(i => i.id), [parent.id], "a child attachment and a child note cite their parent, once");
        assert.deepEqual(wv._wvCiteItemsOf([parent, att]).map(i => i.id), [parent.id]);
        assert.deepEqual(wv._wvCiteItemsOf([standalone]).map(i => i.id), [standalone.id], "a standalone note is its own cite target");
        assert.deepEqual(wv._wvCiteItemsOf([]), []);
    });

    it("the XUL builder: the visible entries in order with the live predicates (Citation Key shows for a keyed parent), commands run on the targets re-read at command time", () => {
        const doc = win.document;
        const sub = /** @type {any} */ (doc.createXULElement("menupopup"));
        let targets = [att];
        wv._wvBuildCopyAsSubmenu(doc, sub, () => targets);
        const got = [...sub.children].map(c => c.localName === "menuseparator" ? "-" : c.getAttribute("label"));
        assert.deepEqual(got, expectedLabels([att]), "the entries the predicates allow, in order");
        assert.include(got, "Citation"); assert.include(got, "Citation Key"); assert.include(got, "zotero://select Link");
        assert.strictEqual(got.indexOf("-"), 3, "the separator after the cite entries");
        const byKey = (k) => [...sub.children].find(c => c.getAttribute("data-wv-key") === k);
        const calls = [];
        withStubs({ _copyCitationOrBibliography: (items, asCit) => calls.push(["cite", items.map(i => i.id), asCit]), _copyCombinedSelectLink: (items) => calls.push(["select", items.map(i => i.id)]) }, () => {
            byKey("citation").dispatchEvent(new win.Event("command", { bubbles: true }));
            assert.deepEqual(calls[0], ["cite", [parent.id], true], "Citation cites the attachment's parent");
            targets = [note];
            byKey("selectLink").dispatchEvent(new win.Event("command", { bubbles: true }));
            assert.deepEqual(calls[1], ["select", [note.id]], "the targets are re-read at command time; zotero://select Link takes the items themselves");
        });
        const sub2 = /** @type {any} */ (doc.createXULElement("menupopup"));
        wv._wvBuildCopyAsSubmenu(doc, sub2, () => []);
        assert.strictEqual(sub2.children.length, 0, "nothing for no items");
    });

    // The labels say what is copied (issue #93): a note's link is
    // zotero://note/..., every other open link zotero://open/...
    it("the open link's label names the link it copies: zotero://note for notes, zotero://open otherwise", () => {
        const str = Zotero.Weavero.lib.wvStr;
        const label = (id, items) => str(id, { target: wv._wvOpenLinkTarget(items) });
        const entry = wv._wvCopyAsEntries().find(e => e.key === "openLink");
        const l = entry.l10n(wv, [note]);
        assert.strictEqual(str(l.id, l.args), "zotero://note Link", "Copy As on a note");
        assert.match(wv._buildOpenLink(note), /^zotero:\/\/note\//, "which is what it copies");
        assert.strictEqual(label("weavero-menu-related-copy-open-link", [note]), "Copy zotero://note Link");
        assert.strictEqual(label("weavero-menu-copy-as-open-links-separate", [note, standalone]), "zotero://note Links (Separate Links per Item)", "notes only");
        // The parent has no file: its open link is given here.
        const orig = wv._buildOpenLink;
        withStubs({ _buildOpenLink: (it) => (it === parent ? "zotero://open/library/items/" + it.key : orig.call(wv, it)), _isExternalOpenTarget: () => false }, () => {
            assert.strictEqual(label("weavero-menu-copy-as-open-link", [parent]), "zotero://open Link", "a paper");
            assert.strictEqual(label("weavero-menu-related-copy-open-link", [parent]), "Copy zotero://open Link");
            assert.strictEqual(label("weavero-menu-copy-as-open-links-separate", [note, parent]), "zotero://open Links (Separate Links per Item)", "a mixed selection");
        });
        withStubs({ _buildOpenLink: () => "zotero://open/library/items/ABCD2345", _isExternalOpenTarget: () => true }, () => {
            assert.strictEqual(label("weavero-menu-copy-as-open-link", [parent]), "zotero://open Link (external app)");
        });
    });

    it("the MenuManager adapter: one child per entry, label and visibility from the same predicates in onShowing, commands on the resolved set", () => {
        const doc = win.document;
        let items = [att];
        const entries = wv._wvCopyAsMenuManagerEntries(() => items);
        assert.strictEqual(entries.length, wv._wvCopyAsEntries().length);
        const show = (en) => { const ctx = { items, menuElem: doc.createXULElement("menuitem"), vis: null, setVisible(v) { this.vis = v; } }; en.onShowing(null, ctx); return ctx; };
        const labels = entries.map((en, _i) => { const ctx = show(en); return ctx.vis ? (en.menuType === "separator" ? "-" : ctx.menuElem.getAttribute("label")) : null; }).filter(x => x !== null);
        assert.deepEqual(labels, expectedLabels([att]), "the same entries as the XUL builder");
        assert.strictEqual(entries[3].menuType, "separator"); assert.strictEqual(entries[7].menuType, "separator");
        const calls = [];
        withStubs({ _copyCitationOrBibliography: (its, asCit) => calls.push(["cite", its.map(i => i.id), asCit]), _copyCitationKeys: (its) => calls.push(["key", its.map(i => i.id)]) }, () => {
            entries[1].onCommand(null, { items });
            assert.deepEqual(calls[0], ["cite", [parent.id], false], "Bibliography on the parent");
            entries[2].onCommand(null, { items });
            assert.deepEqual(calls[1], ["key", [parent.id]], "Citation Key on the parent");
        });
        items = [];
        assert.isTrue(entries.every(en => !show(en).vis), "no items: every child hidden");
    });

    it("the two tab menus build from the list and keep no entry of their own; the reader's Copy As is gated by the URI-utilities option", () => {
        const main = String(wv._registerTabContextMenu);
        assert.include(main, "_wvCopyAsMenuManagerEntries(", "the main tab menu takes the adapter");
        for (const own of ['"Citation Key"', "bbtEntry", "citeEntry", "bibItemsOf"]) assert.notInclude(main, own, "no entry of its own: " + own);
        const xul = String(wv._wvBuildCopyAsSubmenu);
        assert.include(xul, "WV_COPY_AS");
        assert.notInclude(xul, '"Citation Key"');
        const reader = String(wv._ensureReaderWindowTabContextMenu);
        assert.include(reader, "_wvBuildCopyAsSubmenu");
        assert.include(reader, "_getEnableCopyItemLink", "the reader's Copy As is gated");
    });

    // Copy As tooltips (MJT 2026-12-19, option A of the copy-as report): an entry's tooltip is
    // the text its own copy puts on the clipboard -- its first 3 lines or items, then "and N
    // more" -- and, for a citation or a bibliography whose rich version differs from the plain
    // one, a line on formatting. Computed once the menu is shown (_wvCopyTipsFill), kept
    // through a later Fluent pass (Fluent removes a tooltiptext its message lacks).
    describe("tooltips: the text each entry copies", () => {
        const lib = () => Zotero.Weavero.lib;
        const FMT = () => lib().wvStr("weavero-menu-copy-as-tip-formatted", null, null);
        const MORE = (n) => lib().wvStr("weavero-menu-copy-as-tip-more", { count: n }, null);
        const norm = (s) => String(s || "").replace(/\r\n/g, "\n").replace(/\s+$/, "");
        const clipText = () => norm(Zotero.Utilities.Internal.getClipboard("text/plain"));
        const clipHtml = () => String(Zotero.Utilities.Internal.getClipboard("text/html") || "");
        // The rule of lib/copy-tip.ts wvCslFormatted, written again here on purpose.
        const richHtml = (h) => /<(i|b|em|strong|sup|sub|a)(\s[^>]*)?>/i.test(h) || /<span\s[^>]*\bstyle\s*=\s*["']\s*[^"'\s]/i.test(h);
        const SENTINEL = "wv-copy-tip-sentinel";
        let extra = [];

        before(async function () {
            for (const t of ["Alpha", "Beta", "Gamma", "Delta"]) {
                const it = new Zotero.Item("journalArticle");
                it.setField("title", "WV copy-as tip " + t);
                it.setField("citationKey", "wvTip" + t);
                await it.saveTx();
                extra.push(it);
            }
        });
        after(async function () {
            for (const it of extra) { try { await it.eraseTx(); } catch (e) {} }
            extra = [];
        });

        /** A popup in the main window's document, removed by `done`. */
        function hostPopup() {
            const doc = win.document;
            const pop = doc.createXULElement("menupopup");
            (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(pop);
            return pop;
        }
        /** The tooltip Gecko shows on `mi`: read once the entry is highlighted (DOMMenuItemActive,
         *  which the pointer sends before the tooltip delay). A menu filled here without being
         *  shown still has Fluent's pass for its new entries ahead: it lands at a later refresh
         *  tick -- the first wait, a copy's -- and removes the tooltiptext the entries' messages
         *  lack; the highlight puts it back (probe cptprobe1, 2026-12-19: removed 74 ms after the
         *  build with no copy, kept with Fluent's observer paused; a menu opened for real kept
         *  every tooltip). */
        function tipOf(mi) {
            mi.dispatchEvent(new win.Event("DOMMenuItemActive", { bubbles: true }));
            return mi.getAttribute("tooltiptext");
        }
        /** Run `mi`'s command; the clipboard's plain text after it. */
        async function copyOf(mi) {
            Zotero.Utilities.Internal.copyTextToClipboard(SENTINEL);
            mi.dispatchEvent(new win.Event("command", { bubbles: true }));
            await wvT.waitFor(() => clipText() !== SENTINEL, 3000);
            return clipText();
        }
        /** One item: the tooltip, the formatting line set aside, is the copied text. */
        async function assertTipIsCopy(mi, key) {
            const tip = tipOf(mi);
            assert.isOk(tip, key + ": a tooltip");
            const fmtTail = "\n\n" + FMT();
            const hasFmt = tip.endsWith(fmtTail);
            const shown = hasFmt ? tip.slice(0, -fmtTail.length) : tip;
            const copied = await copyOf(mi);
            assert.strictEqual(shown, copied, key + ": the tooltip shows the copied text");
            if (key === "citation" || key === "bibliography") {
                const want = key === "bibliography" || richHtml(clipHtml());
                assert.strictEqual(hasFmt, want, key + ": the formatting line only when the rich version differs (html: " + clipHtml().slice(0, 200) + ")");
            }
            else assert.isFalse(hasFmt, key + ": no formatting line on a plain-text copy");
        }

        it("the XUL builder (reader and note windows, the references' Copy As): each entry's tooltip is what its command copies, kept through a later Fluent pass", async function () {
            const doc = win.document;
            const sub = hostPopup();
            try {
                wv._wvBuildCopyAsSubmenu(doc, sub, () => [att]);
                const entries = [...sub.children].filter((c) => c.localName === "menuitem");
                assert.isTrue(entries.every((c) => !c.hasAttribute("tooltiptext")), "nothing computed while the menu is built");
                const n = await wv._wvCopyTipsFill(sub);
                const keyed = entries.filter((c) => !/^bib(la)?tex$/.test(c.getAttribute("data-wv-key")));
                assert.strictEqual(n, keyed.length, "a tooltip for every entry but the export formats");
                // A Fluent pass over the entries after the fill: highlighting an entry (before
                // Gecko's tooltip delay) gives its tooltip back.
                const before = entries.map((c) => c.getAttribute("tooltiptext"));
                await doc.l10n.translateElements(entries);
                for (const c of entries) c.dispatchEvent(new win.Event("DOMMenuItemActive", { bubbles: true }));
                assert.deepEqual(entries.map((c) => c.getAttribute("tooltiptext")), before, "kept through a Fluent pass");
                assert.deepEqual(entries.map((c) => c.getAttribute("label")), expectedLabels([att]).filter((l) => l !== "-"), "the labels untouched");
                for (const c of keyed) await assertTipIsCopy(c, c.getAttribute("data-wv-key"));
            }
            finally { sub.remove(); }
        });

        it("opened for real: the popup's own popupshown fills it once; a submenu's popupshown bubbling up does not", async function () {
            const doc = win.document;
            const sub = hostPopup();
            const inner = doc.createXULElement("menupopup");
            const calls = [];
            const orig = wv._wvCopyTipsFill;
            try {
                wv._wvBuildCopyAsSubmenu(doc, sub, () => [att]);
                sub.appendChild(inner);
                wv._wvCopyTipsFill = function (p) { calls.push(p); return orig.call(this, p); };
                inner.dispatchEvent(new win.Event("popupshown", { bubbles: true }));
                sub.openPopupAtScreen(win.screenX + 40, win.screenY + 40, false);
                await wvT.waitFor(() => sub.state === "open", 3000);
                assert.strictEqual(sub.state, "open", "the menu opened");
                const keyMi = sub.querySelector('[data-wv-key="citationKey"]');
                await wvT.waitFor(() => !!keyMi.getAttribute("tooltiptext"), 3000);
                assert.deepEqual(calls, [sub], "one fill, for the popup itself, not for the submenu's bubbled event");
                assert.strictEqual(keyMi.getAttribute("tooltiptext"), "wvCopyAsKey");
            }
            finally {
                delete wv._wvCopyTipsFill;
                if (wv._wvCopyTipsFill !== orig) wv._wvCopyTipsFill = orig;
                try { sub.hidePopup(); } catch (e) {}
                sub.remove();
            }
        });

        it("several items: the first three, then \"and N more\"; the combined Select link cut after its third key", async function () {
            const doc = win.document;
            const sub = hostPopup();
            const five = [parent, ...extra];
            try {
                wv._wvBuildCopyAsSubmenu(doc, sub, () => five);
                await wv._wvCopyTipsFill(sub);
                const byKey = (k) => sub.querySelector(`[data-wv-key="${k}"]`);
                // Citation Key: one key per line.
                const keyTip = tipOf(byKey("citationKey"));
                const keys = (await copyOf(byKey("citationKey"))).split("\n");
                assert.lengthOf(keys, 5);
                assert.strictEqual(keyTip, keys.slice(0, 3).join("\n") + "\n" + MORE(2));
                // Select Link: one link for the five.
                const selTip = tipOf(byKey("selectLink"));
                const link = await copyOf(byKey("selectLink"));
                const m = /^(.*itemKey=)(.*)$/.exec(link);
                assert.isOk(m, "a combined link: " + link);
                assert.strictEqual(selTip, m[1] + m[2].split(",").slice(0, 3).join(",") + ",…\n" + MORE(2));
                // Bibliography: three entries, each in the copied list, the count, the formatting line.
                const bibTip = tipOf(byKey("bibliography"));
                const bib = await copyOf(byKey("bibliography"));
                assert.isTrue(bibTip.endsWith("\n" + MORE(2) + "\n\n" + FMT()), "count, then the formatting line: " + bibTip);
                const shownEntries = bibTip.slice(0, -("\n" + MORE(2) + "\n\n" + FMT()).length).split("\n").filter((l) => l.trim());
                assert.lengthOf(shownEntries, 3, "three entries: " + bibTip);
                for (const e of shownEntries) assert.include(bib, e.trim(), "a shown entry is in the copied bibliography");
                // Citation: computed on three items, then the count.
                assert.include(tipOf(byKey("citation")), "\n" + MORE(2));
            }
            finally { sub.remove(); }
        });

        it("the MenuManager adapter (main window's tab menu): registered in onShowing, filled once shown, cleared when the entry hides at the next opening", async function () {
            const doc = win.document;
            const pop = hostPopup();
            try {
                let items = [att];
                const entries = wv._wvCopyAsMenuManagerEntries(() => items);
                const els = entries.map((en) => pop.appendChild(doc.createXULElement(en.menuType === "separator" ? "menuseparator" : "menuitem")));
                const show = () => entries.forEach((en, i) => en.onShowing(null, { items, menuElem: els[i], setVisible(v) { els[i].hidden = !v; } }));
                show();
                await wv._wvCopyTipsFill(pop);
                const keyIdx = wv._wvCopyAsEntries().findIndex((e) => e.key === "citationKey");
                const selIdx = wv._wvCopyAsEntries().findIndex((e) => e.key === "selectLink");
                assert.strictEqual(els[keyIdx].getAttribute("tooltiptext"), "wvCopyAsKey");
                assert.strictEqual(els[selIdx].getAttribute("tooltiptext"), wv._buildSelectLink(att));
                // Commands on the resolved set copy what the tooltip says.
                Zotero.Utilities.Internal.copyTextToClipboard(SENTINEL);
                entries[selIdx].onCommand(null, { items });
                assert.strictEqual(clipText(), els[selIdx].getAttribute("tooltiptext"));
                // The next opening, nothing to act on: every entry hidden, no tooltip left.
                items = [];
                show();
                assert.isTrue(els.every((el) => !el.hasAttribute("tooltiptext")), "registration clears the last opening's tooltip");
                assert.strictEqual(await wv._wvCopyTipsFill(pop), 0, "nothing to fill");
            }
            finally { pop.remove(); }
        });

        it("the items list's Copy As: the tooltips follow the selection and the collection scope of its own entries", async function () {
            const doc = win.document;
            const menu = doc.getElementById("zotero-itemmenu");
            if (!menu) wvT.absent("#zotero-itemmenu");
            const fire = (type, el) => el.dispatchEvent(new win.Event(type, { bubbles: true }));
            await win.ZoteroPane.selectItems([parent.id, extra[0].id]);
            try {
                fire("popupshowing", menu);
                const copyAs = doc.getElementById("wv-itemmenu-copy-as");
                assert.isOk(copyAs, "the Copy As submenu");
                const sub = copyAs.querySelector("menupopup");
                assert.strictEqual(await wv._wvCopyTipsFill(sub) > 0, true, "tooltips filled");
                const keyMi = doc.getElementById("wv-itemmenu-copy-citekey");
                const keyTip = tipOf(keyMi);
                assert.sameMembers(String(keyTip).split("\n"), ["wvCopyAsKey", "wvTipAlpha"], "both keys, one per line");
                assert.strictEqual(keyTip, await copyOf(keyMi), "in the order copied");
                const sepMi = doc.getElementById("wv-itemmenu-copy-select-sep");
                assert.strictEqual(tipOf(sepMi), await copyOf(sepMi), "the separate Select links, as copied (with the collection scope the command uses)");
                const selMi = doc.getElementById("wv-itemmenu-copy-select");
                assert.strictEqual(tipOf(selMi), await copyOf(selMi));
                await assertTipIsCopy(doc.getElementById("wv-itemmenu-copy-bibliography"), "bibliography");
                await assertTipIsCopy(doc.getElementById("wv-itemmenu-copy-citation"), "citation");
            }
            finally { try { fire("popuphidden", menu); } catch (e) {} }
        });

        // colllink366 (2026-12-30): with a collection selected every copied Select link named it, also for a child item,
        // which Zotero does not find there. The links themselves: test/unit/coll-item-link.unit.ts.
        it("in a collection: its name rides along only when every item is directly in it, read again at command time", async function () {
            const doc = win.document, ZP = win.ZoteroPane, menu = doc.getElementById("zotero-itemmenu");
            if (!menu) wvT.absent("#zotero-itemmenu");
            const fire = (type) => menu.dispatchEvent(new win.Event(type, { bubbles: true }));
            const args = (id) => JSON.parse(doc.getElementById(id).getAttribute("data-l10n-args")).collection;
            const coll = new Zotero.Collection({ name: "WV copy-as collection" });
            await coll.saveTx({ skipSelect: true });
            const base = "zotero://select/library/", named = base + "collections/" + coll.key + "/";
            try {
                await Zotero.DB.executeTransaction(() => coll.addItems([parent.id, extra[0].id]));
                await ZP.collectionsView.selectCollection(coll.id);
                // The two papers, and the child under its paper once that one is opened.
                assert.isOk(await wvT.waitFor(() => ZP.itemsView.getRowIndexByID(extra[0].id) !== false && ZP.itemsView.getRowIndexByID(parent.id) !== false, 15000, 50), "fixture: the collection is listed");
                assert.strictEqual(wv._wvSelectedCollection(win).id, coll.id, "fixture: the collection is selected");
                const select = async (...its) => {
                    await ZP.selectItems(its.map((i) => i.id));
                    assert.sameMembers(ZP.getSelectedItems().map((i) => i.id), its.map((i) => i.id), "fixture: selected");
                };
                /** @type {Array<[any[], string, string[]]>} The items, what the entry says, the links. */
                const rows = [
                    [[parent], "yes", [named + "items/" + parent.key]],
                    [[att], "no", [base + "items/" + att.key]],
                    [[parent, extra[0]], "yes", [named + "items/" + parent.key, named + "items/" + extra[0].key]],
                    [[att, extra[0]], "no", [base + "items/" + att.key, base + "items/" + extra[0].key]],
                ];
                for (const [its, said, links] of rows) {
                    const what = its.map((i) => i.getDisplayTitle()).join(" + ");
                    await select(...its);
                    fire("popupshowing");
                    try {
                        assert.strictEqual(args("wv-itemmenu-copy-select"), said, what + ": what the entry says");
                        const one = await copyOf(doc.getElementById("wv-itemmenu-copy-select"));
                        if (its.length === 1) assert.strictEqual(one, links[0], what);
                        else {
                            assert.match(one, said === "yes" ? new RegExp("^" + named + "items\\?itemKey=") : /^zotero:\/\/select\/library\/items\?itemKey=/, what);
                            assert.strictEqual(args("wv-itemmenu-copy-select-sep"), said, what + ": the separate links' entry");
                            assert.sameMembers((await copyOf(doc.getElementById("wv-itemmenu-copy-select-sep"))).split("\n"), links, what);
                        }
                    }
                    finally { fire("popuphidden"); }
                }
                // The selection changes while the menu is there: the link is that of the items it copies.
                await select(parent);
                fire("popupshowing");
                try {
                    await select(att);
                    assert.strictEqual(await copyOf(doc.getElementById("wv-itemmenu-copy-select")), base + "items/" + att.key, "the items read at command time");
                }
                finally { fire("popuphidden"); }
            }
            finally {
                await ZP.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
                await coll.eraseTx();
            }
        });
    });
});
