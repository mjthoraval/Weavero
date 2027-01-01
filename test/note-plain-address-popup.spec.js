/* global describe, it, before, after, expect, Zotero, Components, wvT */

// Issue #90, links140 (MJT 2026-12-17, "Choice 1."): an address unlinked with the Unlink of
// ZOTERO'S OWN link popup stays plain text when URLs are turned on again. The popup shows only
// while URLs are off (Weavero steps aside), so the whole gesture is real here: a press on the link,
// a press on the popup's Unlink button, then URLs on. note-plain-address.spec.js (e) calls
// removeURL directly; this file presses the button, as note-native-link-popup.spec.js does (the
// press helpers are that file's, kept the same: Gecko's own press where the runner has
// windowUtils.sendMouseEvent, Zotero 10; the same order scripted and hit-tested elsewhere).
// Module: src/modules/plain-addrs.ts `_wvPaPopupPress`; wiring: note-nav.ts `noteNav:linkPopup`.

describe("Weavero — Zotero's own popup Unlink keeps an address plain (#90)", function () {
    const Cu = Components.utils;
    const P = (k) => "weavero." + k;
    const NEEDLE = "WV-PLAIN-ADDR-POPUP-90";
    const X = "https://example.org/unlinked";
    const Y = "https://example.org/other";
    const PREFS = ["enableLinksAndRelations", "enableNotes", "enableInlineUrls"];
    const prefBak = {};
    /** @type {any} */ let win;
    /** @type {any} */ let wv;
    /** @type {any} */ let note = null;
    /** @type {any} */ let edoc = null;
    /** @type {any} */ let iwin = null;
    let downs = 0;
    const onDown = () => { downs++; };

    function editorDoc() {
        for (const ne of win.document.querySelectorAll("note-editor")) {
            const f = ne.querySelector("iframe#editor-view");
            const d = f && f.contentDocument;
            if (d && d.querySelector(".ProseMirror") && (d.body.textContent || "").includes(NEEDLE)) return d;
        }
        return null;
    }
    const pm = () => edoc.querySelector(".ProseMirror");
    const linkOf = (text) => [...pm().querySelectorAll("a")].find((a) => a.textContent === text) || null;
    const spans = (href) => [...edoc.querySelectorAll(".wv-note-linkified")].filter((s) => s.getAttribute("data-wv-href") === href);
    function shownPopup() {
        const p = edoc.querySelector(".popup.link-popup");
        if (!p) return null;
        const r = p.getBoundingClientRect();
        return iwin.getComputedStyle(p).display !== "none" && r.width > 0 && r.height > 0 ? p : null;
    }
    const popupState = () => {
        const p = edoc.querySelector(".popup.link-popup");
        return p ? "display " + iwin.getComputedStyle(p).display + ", body class " + edoc.body.className : "no popup";
    };
    const stored = () => /** @type {any} */ (Zotero.Items.get(note.id)).getNote();

    function commonAncestor(a, b) {
        for (let n = a; n; n = n.parentNode) if (n.contains && n.contains(b)) return n;
        return edoc.documentElement;
    }
    function scriptedPress(x, y) {
        const opts = (type) => Cu.cloneInto({ bubbles: true, cancelable: true, composed: true,
            clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: /down$/.test(type) ? 1 : 0,
            detail: 1, pointerId: 1, pointerType: "mouse", isPrimary: true }, iwin);
        const at = () => edoc.elementFromPoint(x, y) || edoc.body;
        const t1 = at();
        const compat = t1.dispatchEvent(new iwin.PointerEvent("pointerdown", opts("pointerdown")));
        const t2 = at();
        let mdOk = true;
        if (compat) mdOk = t2.dispatchEvent(new iwin.MouseEvent("mousedown", opts("mousedown")));
        if (mdOk) {
            const f = t2.closest && t2.closest("button, input, a[href]");
            if (pm().contains(t2)) {
                pm().focus();
                const cp = edoc.caretPositionFromPoint(x, y);
                if (cp && cp.offsetNode) iwin.getSelection().collapse(cp.offsetNode, cp.offset);
            }
            else if (f) f.focus();
        }
        const t3 = at();
        t3.dispatchEvent(new iwin.PointerEvent("pointerup", opts("pointerup")));
        if (compat) t3.dispatchEvent(new iwin.MouseEvent("mouseup", opts("mouseup")));
        commonAncestor(t2, t3).dispatchEvent(new iwin.MouseEvent("click", opts("click")));
    }
    async function press(el, what) {
        const r = el.getClientRects()[0] || el.getBoundingClientRect();
        expect(r.width * r.height, "fixture: " + what + " laid out").to.be.above(0);
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const before = downs;
        const wu = iwin.windowUtils;
        if (wu && typeof wu.sendMouseEvent === "function") {
            wu.sendMouseEvent("mousedown", x, y, 0, 1, 0);
            wu.sendMouseEvent("mouseup", x, y, 0, 1, 0);
        }
        else scriptedPress(x, y);
        expect(downs - before, "fixture: one pointerdown reached the editor for " + what).to.equal(1);
        await wvT.sleep(50);   // the editor's selectionchange and React's render come on later tasks
    }

    before(async function () {
        this.timeout(60000);
        wv = Zotero.Weavero && Zotero.Weavero.plugin;
        if (!wv) wvT.absent("plugin");
        win = Zotero.getMainWindow();
        for (const k of PREFS) { prefBak[k] = Zotero.Prefs.get(P(k)); Zotero.Prefs.set(P(k), true); }
        Zotero.Prefs.set(P("enableInlineUrls"), false);
        note = new Zotero.Item("note");
        note.libraryID = Zotero.Libraries.userLibraryID;
        note.setNote('<div data-schema-version="9"><p>' + NEEDLE + "</p>"
            + '<p>Link: <a href="' + X + '">' + X + "</a></p>"
            + "<p>Copy: " + X + "</p>"
            + "<p>Other: " + Y + "</p>"
            + "<p>Plain words with no link at all, long enough to press on.</p></div>");
        await note.saveTx();
        await win.ZoteroPane.selectItem(note.id);
        edoc = await wvT.waitFor(() => {
            const d = editorDoc();
            return d && d.getElementById("weavero-note-editor-styles") ? d : null;
        }, 30000);
        expect(edoc, "fixture: the note's editor, wired by Weavero").to.be.ok;
        iwin = edoc.defaultView;
        iwin.addEventListener("pointerdown", onDown, true);
    });

    after(function () { wvT.pointerAway(win); });   // left where the last press was
    after(async function () {
        this.timeout(20000);
        try { if (iwin) iwin.removeEventListener("pointerdown", onDown, true); } catch (e) {}
        for (const k of PREFS) {
            if (prefBak[k] === undefined) Zotero.Prefs.clear(P(k));
            else Zotero.Prefs.set(P(k), prefBak[k]);
        }
        if (note) {
            try {
                const k = wv._wvPaKey(note);
                if (wv._wvPa && wv._wvPa.notes[k]) { delete wv._wvPa.notes[k]; await wv._wvPaFlush(); }
            }
            catch (e) {}
            await wvT.sleep(1500);   // fixed-wait: the editor's save debounce after the last edit
            try { await note.eraseTx(); } catch (e) {}
        }
    });

    it("Unlink pressed in Zotero's popup with URLs off, then URLs on: the address stays plain, every copy", async function () {
        this.timeout(30000);
        // URLs off: Zotero's own popup shows on the link.
        const a = linkOf(X);
        expect(a, "fixture: the link X").to.be.ok;
        await press(a, "the link X");
        const p = await wvT.waitFor(() => shownPopup(), 4000);
        expect(p, "Zotero's link popup shows on X (" + popupState() + ")").to.be.ok;
        const btns = p.querySelectorAll("button");
        expect(btns.length, "fixture: the popup's view mode (Edit, Unlink)").to.equal(2);
        await press(btns[1], "the popup's Unlink button");
        expect(await wvT.waitFor(() => !linkOf(X), 3000), "X is no link any more (" + popupState() + ")").to.equal(true);
        expect(await wvT.waitFor(() => !stored().includes('href="' + X + '"'), 8000), "the saved note lost the link").to.equal(true);
        // The record is made 300 ms and 1200 ms after the press (plain-addrs.ts).
        await wvT.sleep(1500);   // fixed-wait: the popup-press check's second pass (1200 ms)
        // URLs on: Y becomes clickable, X does not (neither the unlinked text nor its plain copy).
        Zotero.Prefs.set(P("enableInlineUrls"), true);
        try { wv._refreshNoteLinkifyRegex(); } catch (e) {}
        const yOn = await wvT.waitFor(() => spans(Y).length === 1 ? true : null, 10000, 100);
        expect(yOn, "URLs on: the other address is clickable").to.equal(true);
        expect(spans(X).length, "URLs on: the address unlinked in Zotero's popup stays plain, both copies").to.equal(0);
        expect(pm().textContent, "its text stays").to.include("Link: " + X);
        const k = wv._wvPaKey(note);
        const rec = (wv._wvPa && wv._wvPa.notes[k] || []).find((x) => x.a === X);
        expect(rec, "recorded in Weavero's data").to.be.ok;
        expect(rec.by).to.equal("unlink");
        expect(stored(), "the note's HTML holds the address as plain text").to.include(X);
    });
});
