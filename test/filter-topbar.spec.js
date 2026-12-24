/* global describe, it, before, after, assert, Zotero, wvT */

// The main funnel's frame after the collections-funnel redesign (DEC-31 / DEC-33, MJT 2026-12-09/10;
// work/coll-funnel-redesign-2026-12-09.html): the Alt+click hint in the top bar ("Top bar, all
// funnels", Q2), no bottom hint; Escape in the Tag field as Zotero's search boxes
// (elements/searchTextbox.js: the first clears the text, the next hides the list, the next closes
// the popup; Q9); 8 px around the content as Zotero's tabs menu (_tabsMenuPanel.scss
// `--panel-padding: 8px`). The collections funnel's side: coll-funnel.spec.js.
describe("Weavero — the main funnel's top bar, Escape order and 8-px frame", function () {
    this.timeout(90000);
    let wv, win, doc, item;
    const inWin = (fn) => wv._wvWithFilterWin(win, fn);
    const popup = () => doc.getElementById("wv-filter-popup");
    const inner = () => { const p = popup(); return p && p.querySelector(".wv-filter-panel-inner"); };
    const input = () => inner() && inner().querySelector(".wv-filter-search-input");
    const box = () => inner() && inner().querySelector(".wv-filter-tag-list");
    const say = (line) => {
        try { Zotero.debug(line); } catch (e) {}
        try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
    };
    async function openPopup() {
        try { const p = popup(); if (p && p.state === "open") p.hidePopup(); } catch (e) {}
        await wvT.waitFor(() => { const p = popup(); return !p || p.state === "closed" || null; }, 3000, 50);
        inWin(() => wv._openFilterPanel());
        const p = await wvT.waitFor(() => { const x = popup(); return x && x.state === "open" && x.querySelector(".wv-filter-popup-headbar") ? x : null; }, 10000, 50);
        assert.ok(p, "the filter popup opened");
        await wvT.sleep(400);   // fixed-wait: the tag values load (async), then render (filter-suggest-lazy.spec.js)
        return p;
    }
    const escAt = (el) => {
        const ev = new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        el.dispatchEvent(ev);
        return ev;
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_openFilterPanel", "_wvWithFilterWin", "_clearAllFilters", "_emptyFilterGroup"]) wvT.method(m);
        win = /** @type {any} */ (Zotero.getMainWindow()); doc = win.document;
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        item = await wvT.createItem("book", { title: "WV-TEST topbar" });
        item.addTag("wvtopbar-one");
        item.addTag("wvtopbar-two");
        await item.saveTx({ skipSelect: true });
        wv._cachedAnnotationTags = null;
        wv._unifiedSearchMode = "tag";
        inWin(() => { wv._filterState = { groups: [wv._emptyFilterGroup()], activeGroupIndex: 0 }; });
    });

    after(async function () {
        try { const p = popup(); if (p) p.hidePopup(); } catch (e) {}
        try { inWin(() => wv._clearAllFilters()); } catch (e) {}
        try { await item.eraseTx(); } catch (e) {}
        wv._cachedAnnotationTags = null;
    });

    it("the Alt+click hint sits in the top bar, between the title and Clear; no bottom hint", async function () {
        const p = await openPopup();
        const head = p.querySelector(".wv-filter-popup-headbar");
        const hint = head.querySelector(".wv-filter-head-hint");
        assert.ok(hint, "the hint in the head bar");
        assert.match(hint.textContent, /Alt/);
        const title = head.querySelector(".wv-filter-popup-headtitle");
        assert.ok(title && (title.compareDocumentPosition(hint) & 4), "after the title");
        const clear = head.querySelector(".wv-filter-clear-btn");
        if (clear) assert.ok(hint.compareDocumentPosition(clear) & 4, "before Clear");
        assert.isNull(p.querySelector(".wv-filter-bottom-controls, .wv-filter-bottom-hint"), "no bottom hint");
        const hr = hint.getBoundingClientRect(), tr = title.getBoundingClientRect();
        assert.isAtMost(Math.abs((hr.top + hr.height / 2) - (tr.top + tr.height / 2)), 2, "on the title's line");
    });

    // Zotero's key handler (zoteroPane.js handleKeyDown) presses a button without its Alt (keyrev141).
    it("Alt+Enter on a tile excludes, as Alt+click", async function () {
        win.focus(); // a real key needs the active window (tabs-menu-funnel-focus.spec.js)
        await openPopup();
        // A tile in sight: the item types are in a closed list.
        const tile = () => { const ic = inner().querySelector("button.wv-filter-opt [data-item-type='attachmentPDF']"); return ic && ic.closest("button"); };
        assert.isOk(tile(), "fixture: the PDF tile");
        tile().focus();
        assert.strictEqual(doc.activeElement, tile(), "fixture: the tile has the focus");
        wvT.realKey(win, "Enter", { alt: true });
        assert.isOk(await wvT.waitFor(() => (tile() && tile().dataset.excluded === "true" ? true : null), 3000, 50), "excluded");
        inWin(() => wv._clearAllFilters());
    });

    it("Escape in the Tag field: the first clears the text and keeps the list, the next hides the list, the next closes the popup", async function () {
        const p = await openPopup();
        input().dispatchEvent(new win.FocusEvent("focus"));
        assert.notStrictEqual(box().style.display, "none", "fixture: the list shown on focus");
        input().value = "wvtopbar";
        input().dispatchEvent(new win.Event("input", { bubbles: true }));
        let ev = escAt(input());
        assert.isTrue(ev.defaultPrevented, "the first Escape taken");
        assert.strictEqual(input().value, "", "the first Escape clears the text");
        assert.notStrictEqual(box().style.display, "none", "the list stays");
        assert.strictEqual(p.state, "open");
        ev = escAt(input());
        assert.isTrue(ev.defaultPrevented, "the second Escape taken");
        assert.strictEqual(box().style.display, "none", "the second Escape hides the list");
        assert.strictEqual(p.state, "open", "the popup stays");
        escAt(input());
        assert.ok(await wvT.waitFor(() => (p.state === "closed" || p.state === "hiding") || null, 3000, 50), "the third Escape closes the popup (" + p.state + ")");
    });

    it("8 px around the content, as Zotero's tabs menu; the content box adds none", async function () {
        const p = await openPopup();
        const el = inner();
        const out = { varPad: win.getComputedStyle(p).getPropertyValue("--panel-padding").trim(), innerPad: win.getComputedStyle(el).padding };
        const part = p.shadowRoot && p.shadowRoot.querySelector("[part~='content']");
        if (part) {
            const cs = win.getComputedStyle(part);
            out.partPad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(" ");
            const pr = part.getBoundingClientRect(), ir = el.getBoundingClientRect();
            out.gapLeft = +(ir.left - pr.left - (parseFloat(cs.borderLeftWidth) || 0)).toFixed(2);
            out.gapTop = +(ir.top - pr.top - (parseFloat(cs.borderTopWidth) || 0)).toFixed(2);
        }
        const r = p.getBoundingClientRect();
        out.popup = Math.round(r.width) + " x " + Math.round(r.height);
        say("[wv-test] main funnel frame: " + JSON.stringify(out));
        assert.strictEqual(out.varPad, "8px", JSON.stringify(out));
        assert.strictEqual(out.innerPad, "0px", JSON.stringify(out));
        if (out.partPad !== undefined) {
            assert.strictEqual(out.partPad, "8px 8px 8px 8px", JSON.stringify(out));
            assert.approximately(out.gapLeft, 8, 0.5, JSON.stringify(out));
            assert.approximately(out.gapTop, 8, 0.5, JSON.stringify(out));
        }
    });
});
