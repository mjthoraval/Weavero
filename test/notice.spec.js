/* global describe, it, before, beforeEach, afterEach, assert, Zotero */

// The Weavero mark (MJT 2026-11-28, on the Software Update window's Weavero
// line: "it will be confusing to the user where it is coming from ... a small
// box with a different background color and the Weavero icon";
// work/wvmark-plan-2026-11-28.md). Every message Weavero adds to one of
// Zotero's own windows is ONE box, built by lib/notice.ts: Weavero's icon
// (decorative), the bold label "Weavero", then the text, on a tint of
// Weavero's blue with a bar at its start; a warning keeps the icon and the
// label and takes an amber bar and tint. The toasts (_wvToast: broken link,
// link refused, default attachments, backups) are such boxes, their titles
// no longer start "Weavero --" (the label says it), and the plugin's teardown
// takes an open one away with its timer and the sheet. The Software Update
// window's box is guarded in update-other-instance.spec.js.
//
// FAILS before 1.3.0-wvmark: no lib.wvNoticeBox / wvNoticeStyle /
// wvNoticeUnstyle, a toast with its own inline colours and no mark, no
// _wvToastTeardown, titles starting "Weavero --", the relate-across-libraries
// alert (reader.ts) with an empty title.

describe("Weavero — the Weavero mark: lib/notice.ts and the toasts", function () {
    this.timeout(30000);
    const XHTML = "http://www.w3.org/1999/xhtml";
    const STYLE = "wv-notice-style";
    const LOCALES = ["en-US", "fr-FR", "de", "es-ES", "zh-CN", "it-IT"];
    const TOAST_TITLES = ["weavero-misc-link-toast-title", "weavero-misc-link-refused-title", "weavero-defatt-legacy-title", "weavero-defatt-result-title"];
    /** @type {any} */ let wv;
    /** @type {any} */ let lib;
    /** @type {any} */ let win;
    /** @type {any} */ let doc;
    /** @type {any[]} */ const made = [];

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        for (const f of ["wvNoticeBox", "wvNoticeBody", "wvNoticeStyle", "wvNoticeUnstyle", "wvStr"]) {
            if (!lib || typeof lib[f] !== "function") wvT.absent("Zotero.Weavero.lib." + f);
        }
        wvT.method("_wvToast");
        win = Zotero.getMainWindow();
        doc = win.document;
    });

    // A toast an earlier spec left up (a broken-link toast lives 11 s) would
    // stand in this spec's checks of "the last box gone".
    beforeEach(function () {
        for (const n of doc.querySelectorAll(".wv-notice")) { try { n.remove(); } catch (e) {} }
        try { lib.wvNoticeUnstyle(doc); } catch (e) {}
    });

    afterEach(function () {
        for (const n of made.splice(0)) { try { n.remove(); } catch (e) {} }
        for (const n of doc.querySelectorAll("[id^='wv-test-notice']")) { try { n.remove(); } catch (e) {} }
        try { lib.wvNoticeUnstyle(doc); } catch (e) {}
    });

    // A fixed host in the main window, laid out but not seen, in a direction.
    const host = (dir, top) => {
        const h = doc.createElementNS(XHTML, "div");
        h.setAttribute("dir", dir);
        h.style.cssText = "position: fixed; top: " + top + "px; left: 0; width: 360px; visibility: hidden; direction: " + dir + ";";
        doc.documentElement.appendChild(h);
        made.push(h);
        return h;
    };
    const marked = (box, what) => {
        assert.isTrue(box.classList.contains("wv-notice"), what + ": a .wv-notice box");
        assert.equal(box.getAttribute("role"), "note", what + ": a note");
        assert.equal(box.getAttribute("aria-label"), lib.wvStr("weavero-notice-name", null, null), what + ": named by weavero-notice-name");
        assert.equal(box.getAttribute("aria-label"), "Added by Weavero", what + ": the name says who added it (en-US runner)");
        const icon = box.querySelector(":scope > .wv-notice-icon");
        assert.isOk(icon, what + ": Weavero's icon first in the box");
        assert.equal(icon.getAttribute("aria-hidden"), "true", what + ": the icon is decorative");
        const label = box.querySelector(":scope > .wv-notice-main > .wv-notice-label");
        assert.isOk(label, what + ": the label");
        assert.equal(label.localName, "strong", what + ": the label is bold text");
        assert.equal(label.textContent, lib.wvStr("weavero-notice-label", null, null), what + ": the label's message");
        assert.equal(label.textContent, "Weavero", what + ": the label says Weavero");
        assert.isOk(icon.compareDocumentPosition(label) & 4 /* FOLLOWING */, what + ": the icon, then the label");
        return { icon, label };
    };

    it("the box: the icon, the label, the name, then the text (a string a line, a node as it is)", () => {
        const node = doc.createElementNS(XHTML, "span");
        node.textContent = "a node of the caller's";
        const box = lib.wvNoticeBox(doc, ["the first line", node], { id: "wv-test-notice-a" });
        made.push(box);
        assert.equal(box.namespaceURI, XHTML, "an HTML element, in a XUL window too");
        assert.equal(box.localName, "div");
        assert.equal(box.id, "wv-test-notice-a");
        assert.isFalse(box.isConnected, "built, not placed: the caller places it");
        assert.isFalse(box.classList.contains("wv-notice-warn"), "info by default");
        marked(box, "the box");
        const body = lib.wvNoticeBody(box);
        assert.isOk(body, "the body");
        assert.isTrue(body.classList.contains("wv-notice-body"));
        assert.lengthOf(body.children, 2, "one child per part");
        assert.isTrue(body.children[0].classList.contains("wv-notice-line"), "a string is a line");
        assert.equal(body.children[0].textContent, "the first line");
        assert.strictEqual(body.children[1], node, "a node goes in as it is");
        assert.isOk(doc.getElementById(STYLE), "building a box writes the sheet into its document");
        const one = lib.wvNoticeBox(doc, "a single part", { cls: "wv-test-extra" });
        made.push(one);
        assert.isTrue(one.classList.contains("wv-test-extra"), "more classes from opts.cls");
        assert.equal(lib.wvNoticeBody(one).textContent, "a single part", "one string is one part");
    });

    it("the look: logical properties -- the bar at the start, padding-inline -- in both directions", () => {
        const a = lib.wvNoticeBox(doc, ["Left to right"]);
        const b = lib.wvNoticeBox(doc, ["Right to left"]);
        host("ltr", 0).appendChild(a);
        host("rtl", 120).appendChild(b);
        const ca = win.getComputedStyle(a), cb = win.getComputedStyle(b);
        assert.equal(ca.borderInlineStartWidth, "3px", "a 3-px bar at the start");
        assert.equal(ca.borderInlineStartStyle, "solid");
        assert.equal(ca.borderLeftWidth, "3px", "left to right: the bar on the left");
        assert.equal(ca.borderRightWidth, "0px", "left to right: nothing on the right");
        assert.equal(cb.borderRightWidth, "3px", "right to left: the bar on the right");
        assert.equal(cb.borderLeftWidth, "0px", "right to left: nothing on the left");
        for (const [cs, d] of [[ca, "ltr"], [cb, "rtl"]]) {
            assert.equal(cs.paddingInlineStart, "8px", d + ": padding-inline start");
            assert.equal(cs.paddingInlineEnd, "8px", d + ": padding-inline end");
            assert.equal(cs.borderTopLeftRadius, "4px", d + ": rounded 4 px");
        }
        // The icon sits at the start, the text after it, whichever way.
        const ia = a.querySelector(".wv-notice-icon").getBoundingClientRect(), la = a.querySelector(".wv-notice-label").getBoundingClientRect();
        const ib = b.querySelector(".wv-notice-icon").getBoundingClientRect(), lb = b.querySelector(".wv-notice-label").getBoundingClientRect();
        assert.isBelow(ia.left, la.left, "left to right: the icon left of the label " + JSON.stringify([ia.left, la.left]));
        assert.isAbove(ib.right, lb.right, "right to left: the icon right of the label " + JSON.stringify([ib.right, lb.right]));
        assert.equal(Math.round(ia.width), 16, "the icon is 16 px");
        // The sheet names no physical side (Zotero ships RTL locales).
        const css = String(doc.getElementById(STYLE).textContent);
        assert.include(css, "border-inline-start", "the sheet's bar is logical");
        assert.include(css, "padding-inline", "the sheet's padding is logical");
        assert.notMatch(css, /(?:margin|padding|border|inset)-(?:left|right)\b|(?:^|[\s;{])(?:left|right)\s*:/, "no left or right in the sheet");
    });

    it("the warn variant: the same icon and label, another bar and tint", () => {
        const h = host("ltr", 0);
        const i = lib.wvNoticeBox(doc, ["info"]);
        const w = lib.wvNoticeBox(doc, ["warn"], { variant: "warn" });
        h.appendChild(i);
        h.appendChild(w);
        assert.isTrue(w.classList.contains("wv-notice-warn"), "the warn class");
        const mi = marked(i, "info"), mw = marked(w, "warn");
        const ci = win.getComputedStyle(i), cw = win.getComputedStyle(w);
        assert.notEqual(cw.borderInlineStartColor, ci.borderInlineStartColor, "the bar's colour differs");
        assert.notEqual(cw.backgroundColor, ci.backgroundColor, "the tint differs");
        assert.equal(cw.borderInlineStartWidth, "3px", "the same bar");
        assert.equal(win.getComputedStyle(mw.label).color, win.getComputedStyle(mi.label).color, "the label keeps Weavero's colour");
        assert.equal(win.getComputedStyle(mw.icon).backgroundImage, win.getComputedStyle(mi.icon).backgroundImage, "the same icon");
    });

    it("the sheet: written once per document, its icons the add-on's PNG pair, removed by unstyle", async () => {
        lib.wvNoticeUnstyle(doc);
        assert.isNull(doc.getElementById(STYLE), "no sheet after unstyle");
        const s1 = lib.wvNoticeStyle(doc);
        const s2 = lib.wvNoticeStyle(doc);
        made.push(lib.wvNoticeBox(doc, "x"), lib.wvNoticeBox(doc, "y"));
        assert.strictEqual(s2, s1, "the same element");
        assert.lengthOf(doc.querySelectorAll("#" + STYLE), 1, "one sheet in the document");
        const css = String(s1.textContent);
        const root = String(wv._rootURI || "");
        assert.match(root, /\/$/, "the plugin's root URI");
        for (const f of ["icon-light-16.png", "icon-dark-16.png"]) {
            assert.include(css, root + "icons/" + f, "the icon " + f + " from the add-on's root");
            const res = await fetch(root + "icons/" + f);
            assert.isOk(res.ok, "the file exists: " + f);
        }
        assert.include(css, "prefers-color-scheme: dark", "a dark-theme palette");
        assert.include(css, "forced-colors: active", "forced colours keep the bar and the label");
        assert.include(css, "color-mix(", "the tint is mixed with the window's background");
        assert.include(css, "#253c97", "Weavero's blue");
        lib.wvNoticeUnstyle(doc);
        assert.isNull(doc.getElementById(STYLE), "removed by unstyle");
    });

    it("an info toast is the box, floating, dismissed by a click with its sheet", () => {
        assert.isNull(doc.querySelector(".wv-notice"), "no Weavero box in the window before");
        let dismissed = 0;
        const box = wv._wvToast("A title", ["Line one", "Line two"], { id: "wv-test-notice-toast", accent: "info", onDismiss: () => { dismissed++; } });
        made.push(box);
        assert.isOk(box && box.isConnected, "the toast is in the window");
        marked(box, "info toast");
        assert.isTrue(box.classList.contains("wv-notice-toast"), "a toast box");
        assert.isFalse(box.classList.contains("wv-notice-warn"), "info: Weavero's tint");
        const title = box.querySelector(".wv-notice-body > .wv-notice-title");
        assert.isOk(title, "the title in the box's body");
        assert.equal(title.textContent, "A title");
        assert.deepEqual([...box.querySelectorAll(".wv-notice-body > .wv-notice-line")].map(n => n.textContent), ["Line one", "Line two"], "the messages, one line each");
        assert.equal(win.getComputedStyle(box).position, "fixed", "floating over the window");
        assert.equal(box.title, lib.wvStr("weavero-misc-toast-dismiss"), "says a click dismisses it");
        assert.isOk(doc.getElementById(STYLE), "the sheet is in the window");
        box.click();
        assert.isFalse(box.isConnected, "a click dismisses it");
        assert.equal(dismissed, 1, "onDismiss ran once");
        assert.isNull(doc.getElementById(STYLE), "the last box gone, its sheet goes too");
    });

    it("a warning toast: amber, and no accent at all is a warning too (the backups' toasts)", () => {
        const a = wv._wvToast("Amber", ["x"], { id: "wv-test-notice-amber", accent: "amber" });
        const b = wv._wvToast("Plain", ["y"], { id: "wv-test-notice-plain" });
        made.push(a, b);
        for (const [box, what] of [[a, "amber"], [b, "no accent"]]) {
            assert.isOk(box && box.isConnected, what + ": shown");
            marked(box, what);
            assert.isTrue(box.classList.contains("wv-notice-warn"), what + ": the warn variant");
            assert.isTrue(box.classList.contains("wv-notice-toast"), what + ": a toast");
        }
        const again = wv._wvToast("Amber again", ["z"], { id: "wv-test-notice-amber", accent: "amber" });
        made.push(again);
        assert.isFalse(a.isConnected, "a toast with the same id replaces the open one");
        assert.lengthOf(doc.querySelectorAll("#wv-test-notice-amber"), 1);
    });

    it("a decision toast: its buttons in the box, the body inert", () => {
        let picked = null;
        const box = wv._wvToast("A question", ["Pick one"], {
            id: "wv-test-notice-ask", accent: "info",
            actions: [{ label: "First", onClick: () => { picked = "first"; } }, { label: "Second", onClick: () => { picked = "second"; } }],
        });
        made.push(box);
        marked(box, "decision");
        const buttons = box.querySelectorAll(".wv-notice-body > .wv-notice-actions > button");
        assert.lengthOf(buttons, 2, "the two answers, in the box");
        assert.isFalse(box.classList.contains("wv-notice-dismiss"), "not dismissed by a click");
        box.click();
        assert.isTrue(box.isConnected, "a click on the body answers nothing");
        assert.isNull(picked);
        buttons[1].click();
        assert.equal(picked, "second", "the button's answer");
        assert.isFalse(box.isConnected, "answered, the toast goes");
    });

    it("the plugin's teardown takes an open toast away, with its timer and the sheet", () => {
        const teardown = wvT.method("_wvToastTeardown");
        const box = wv._wvToast("Open", ["at the teardown"], { id: "wv-test-notice-open", accent: "info", autoCloseMs: 600000 });
        made.push(box);
        assert.isTrue(box.isConnected, "open");
        teardown.call(wv);
        assert.isFalse(box.isConnected, "the teardown removed it");
        assert.lengthOf(doc.querySelectorAll(".wv-notice-toast"), 0, "no toast left in the window");
        assert.isNull(doc.getElementById(STYLE), "nor the sheet");
        assert.include(wvT.src("destroy"), "_wvToastTeardown", "destroy() runs it");
    });

    it("the toast titles say what happened, without the 'Weavero --' prefix, in every locale", () => {
        for (const loc of LOCALES) {
            const L = new win.Localization(["weavero.ftl"], true, undefined, [loc]);
            const res = L.formatMessagesSync(TOAST_TITLES.map(id => ({ id })));
            TOAST_TITLES.forEach((id, i) => {
                const t = res[i] && res[i].value;
                assert.isOk(t && String(t).trim(), loc + " " + id + ": formats");
                assert.notMatch(String(t), /^\s*Weavero\b/, loc + " " + id + ": the label says Weavero, the title does not repeat it: " + JSON.stringify(t));
            });
            const [label, name, title] = L.formatMessagesSync([{ id: "weavero-notice-label" }, { id: "weavero-notice-name" }, { id: "weavero-dialog-title" }]);
            assert.equal(label && label.value, "Weavero", loc + ": the label is the name");
            assert.equal(title && title.value, "Weavero", loc + ": a dialog's title is the name");
            assert.include(String(name && name.value), "Weavero", loc + ": the accessible name names Weavero");
        }
    });

    it("no Weavero dialog has an empty title (the relate-across-libraries alert)", async () => {
        const root = await wvT.rootURI();
        const src = await (await fetch(root + "index.js")).text();
        assert.isAbove(src.length, 100000, "the plugin bundle was read");
        const empty = [...src.matchAll(/\b(?:Zotero\.alert|Services\.prompt\.(?:alert|confirm|confirmEx|prompt))\(\s*[^,()]*(?:\(\))?\s*,\s*(?:""|'')\s*,/g)].map(m => m[0].replace(/\s+/g, " "));
        assert.deepEqual(empty, [], "a dialog titled \"\" looks like Zotero's own");
        assert.equal(lib.wvStr("weavero-dialog-title", null, null), "Weavero");
    });
});
