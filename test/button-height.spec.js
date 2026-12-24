/* global describe, it, before, after, assert, Zotero, wvT */

// Zotero's Windows sheet gives every HTML button 28 px (scss/win/components/_button.scss): Weavero's small buttons, set among
// words, made their line higher there and nowhere else (cifix141, 2026-12-24). Weavero's one rule (lib/style.ts
// WV_BTN_CSS) gives them the height of what is in them; it must stay weaker than any button's own height, and touch no
// button of Zotero's. Zotero's rule is written into the window here, so that every platform tests it; on macOS its own sheet
// lets no button pass 25 px (scss/components/_button.scss), a cap Windows has not: lifted here.

describe("Weavero — buttons under Zotero's Windows sheet: the height of their words, or their own", function () {
    this.timeout(60000);
    const HTML = "http://www.w3.org/1999/xhtml";
    let wv, win, doc, sheet, box;

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabClose"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        // The Researchers tab brings its own sheet.
        wv._wvPeopleTabOpen(win);
        sheet = doc.createElementNS(HTML, "style");
        sheet.textContent = ":is(button:where(:not(.btn, [type=checkbox], [type=radio]))) { height: 28px; max-height: none; appearance: none; padding: 0; border: 1px solid transparent; }";
        // Before Weavero's sheets, as Zotero's is.
        doc.documentElement.insertBefore(sheet, doc.documentElement.firstChild);
        box = doc.createElementNS(HTML, "div");
        box.style.cssText = "position: fixed; left: 0; top: 0; display: flex; align-items: flex-start; font-size: 13px; line-height: 16px;";
        doc.documentElement.appendChild(box);
    });

    after(function () {
        try { box.remove(); sheet.remove(); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
    });

    const height = (cls) => {
        const b = doc.createElementNS(HTML, "button");
        b.className = cls;
        b.textContent = "Use";
        box.appendChild(b);
        return parseFloat(win.getComputedStyle(b).height);
    };

    it("one with no height of its own is as high as its words; Zotero's keep the 28 px", function () {
        const small = height("wv-test-small"), theirs = height("some-button");
        assert.equal(theirs, 28, "fixture: Zotero's rule at work, and no button of Zotero's changed");
        assert.isBelow(small, 24, "as high as its words");
        assert.isAtLeast(small, 12, "whole");
    });

    it("one with a height of its own keeps it: a row's button, the page's, a tab of the page", function () {
        assert.deepEqual(["wv-pp-ract", "wv-pp-hact", "wv-pp-ptab"].map(height), [22, 24, 28]);
    });
});
