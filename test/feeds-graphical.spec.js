/* global describe, it, before, after, assert, Zotero, Services, ChromeUtils, wvT */

// The Graphical Abstract section (src/modules/feeds-graphical.ts,
// src/lib/graphical-abstract.ts; MJT 2026-11-22, "Ok for the Graphical
// Abstract section"). A feed item whose abstract carries a picture (Journal of
// Fluid Mechanics: `<div class="abstract" data-abstract-type="graphical">`,
// its first `<p>` holding the figure) gets a section of its own with the
// picture alone, fitted to the pane's width, a click showing it full size;
// Zotero's Abstract section then draws the text only. Feed items without a
// picture, and every library item, are left as Zotero has them.
//
// No network: the picture's address is an https one (the only kind the
// section loads), and the spec stands in for the fetch through the plugin's
// own seam, `_wvGaFetch` (an instance property shadows the prototype's), with
// the bytes of a PNG drawn here. The pure parts are checked directly.

describe("Weavero — Feeds: the Graphical Abstract section", function () {
    this.timeout(180000);
    let wv, L, win, feed = null, lib1 = null;
    let G1, G2, G3, G4, G5, G6;
    let PNG = null;
    const calls = [];
    const W = 2400, H = 1200;
    const SEC = 'item-pane-custom-section[data-pane$="weavero-graphical-abstract"]';
    const URL1 = "https://wv-ga-test.invalid/content/S0022112026121557_figAb.png";
    const URL3 = "https://wv-ga-test.invalid/fail/missing.png";
    const ABS1 = '<div xmlns="http://www.w3.org/1999/xhtml" class="abstract" data-abstract-type="graphical"><p style="float: left;">'
        + '<img class="graphic" alt="" src="' + URL1 + '"/></p><p>WVGA-TEXT-1 In this work, we describe a drop &amp; its bubble.</p></div>';
    const ABS2 = "<p>WVGA-TEXT-2 A plain abstract &amp; nothing more.</p>";
    const ABS3 = '<div class="abstract"><p><img src="' + URL3 + '"/></p><p>WVGA-TEXT-3 A picture that never comes.</p></div>';
    const ABS4 = '<p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="/></p><p>WVGA-TEXT-4 An inline picture.</p>';

    // The formulas of an abstract's text as pictures (the Journal of Fluid Mechanics' feed, 2026-12; gaformula141).
    const formula = (n) => '<span class="inlineFormula"><span class="alternatives"><img class="inline-graphic mathjax-alternative mathjax-alt-graphic mathjax-off" data-mimesubtype="png" data-type="" src="'
        + "https://wv-ga-test.invalid/binary/urn:example.org:id:binary:20260101:S0000000000000005:S0000000000000005_inline" + n + '.png" /><span class="mathjax-tex-wrapper" data-mathjax-type="texmath"></span></span></span>';
    const URL5 = "https://wv-ga-test.invalid/content/S0000000000000005_figAb.png?pub-status=live";
    const TEXT5 = '<div xmlns="http://www.w3.org/1999/xhtml" class="abstract" data-abstract-type="normal"><p>WVGA-TEXT-5 Bubbles with sizes ranging from ' + formula(1) + " to " + formula(2) + " m rise at "
        + formula(3) + ". " + formula(4) + " is the largest, and " + formula(5) + " the smallest.</p></div>";
    const ABS5 = '<div xmlns="http://www.w3.org/1999/xhtml" class="abstract" data-abstract-type="graphical"><p style="float: left;"><img class="graphic" orientation="" mimesubtype="png" mimetype="image" position="float" type="" href="S0000000000000005_figAb.png" src="'
        + URL5 + '" alt="Content of image described in text." /></p></div>' + TEXT5;

    const iv = () => win.ZoteroPane.itemsView;
    const pane = () => win.document.getElementById("zotero-item-pane");
    const section = () => pane() && pane().querySelector(SEC);
    async function showRow(id) {
        const cv = win.ZoteroPane.collectionsView;
        // Select FIRST, then check (MJT 2026-12-06, feedsel): a row the current left-pane tab hides is not in the
        // tree until the select switches the tab to the one that shows it; the retry covers a row a refresh is still adding.
        await cv.selectByID(id);
        for (let k = 0; k < 150 && !(cv.selectedTreeRow && cv.selectedTreeRow.id === id); k++) { await wvT.sleep(100); await cv.selectByID(id); }   // fixed-wait: a row a refresh is still adding, bounded at 15 s
        assert.ok(await wvT.waitFor(() => cv.getRowIndexByID(id) !== false, 15000, 100), "collection-tree row " + id + " present");
        assert.ok(await wvT.waitFor(() => cv.selectedTreeRow && cv.selectedTreeRow.id === id, 15000, 50), "collection-tree row " + id + " selected");
        await iv().waitForLoad();
        await wvT.waitFor(() => iv().collectionTreeRows && iv().collectionTreeRows[0] && iv().collectionTreeRows[0].id === id, 10000, 50);
    }
    async function show(item) {
        await showRow("L" + item.libraryID);
        await iv().selectItem(item.id);
        await wvT.waitFor(() => { const b = abstractBox(); return b && b.item && b.item.id === item.id; }, 10000, 50);
    }
    /** Zotero's Abstract section of the main item pane. A feed abstract's browser
     *  that a section move left dead is dropped first, as WV-TEMP-feedabstract
     *  (upstream-fixes.ts, citations branch) does: without it every later feed
     *  abstract stays blank, whatever this feature does. */
    function abstractBox() {
        const b = pane() && pane().querySelector("abstract-box");
        try { if (b && b._feedAbstractBrowser && (!b._feedAbstractBrowser.isConnected || !b._feedAbstractBrowser.browsingContext)) b._feedAbstractBrowser = null; } catch (e) {}
        return b;
    }
    const details = () => pane() && pane().querySelector("item-details");
    const inView = (paneID) => { try { return !!details().isPaneVisible(paneID); } catch (e) { return null; } };
    /** `get()` once the pane `paneID` has drawn it, the pane brought into view at each poll until then. Zotero
     *  draws a pane's async part (a custom section's onAsyncRender, the Abstract's feed browser) only once it is
     *  in view (itemDetails.js render: "Only execute async render for visible panes"; _handleIntersection), and a
     *  render that lands after a scroll puts the pane back where it was: one scroll before the wait left the
     *  section below a 490-px pane, never drawn (no fetch), and the Abstract out of view without its feed browser
     *  (Z11 here 2026-12-22, 6 reds in 10 runs alone; sicon1/sicon2, fdZ10, dfx10). */
    function drawnInView(paneID, get, ms) {
        return wvT.waitFor(() => {
            const v = get();
            if (v) return v;
            try {
                const d = details();
                if (d && !d.isPaneVisible(paneID)) { const p = d.scrollToPane(paneID, "instant"); if (p && p.catch) p.catch(() => {}); }
            } catch (e) {}
            return null;
        }, ms, 100);
    }
    /** What Zotero's Abstract section hands its FeedAbstract actor for the item
     *  it shows (setContent's html), on a fresh render of the section. A render
     *  Zotero starts meanwhile (a section registered or gone re-renders the
     *  pane) sends too: every one must say the same. */
    async function abstractHTML() {
        const box = abstractBox();
        assert.ok(box, "the Abstract section");
        // Every FeedAbstract actor's queries, those of a browser inside this Abstract
        // section kept: the class's own (Zotero's actor module, one instance for the
        // app), since the actor a render reaches is its browser's CURRENT window
        // global's -- a browser made for the render has a new one (Zotero 10).
        const { FeedAbstractParent } = ChromeUtils.importESModule("chrome://zotero/content/actors/FeedAbstractParent.mjs");
        const proto = FeedAbstractParent.prototype;
        assert.isFalse(Object.prototype.hasOwnProperty.call(proto, "sendQuery"), "fixture: no spy left");
        const sent = [];
        proto.sendQuery = function (name, data) {
            try {
                const emb = this.browsingContext && this.browsingContext.embedderElement;
                if (name === "setContent" && emb && box.contains(emb)) sent.push(String(data && data.html));
            } catch (e) {}
            return Object.getPrototypeOf(proto).sendQuery.apply(this, arguments);
        };
        try { await box._forceRenderAll(); }
        finally { delete proto.sendQuery; }
        assert.isAtLeast(sent.length, 1, "a setContent");
        assert.deepEqual([...new Set(sent)], [sent[0]], "every render the same");
        return sent[0];
    }
    /** A feed abstract's html without what brings its text to a library item's place (wvGaFlush): the rule in front
     *  and the margins cleared at its two ends. */
    const plain = (h) => h.replace(/^<style><!--[^>]*--><\/style>/, "").replace(/ style="margin-block(?:-start|-end)?: 0(?:px)?;"/g, "");
    const asParsed = (h) => new win.DOMParser().parseFromString(h, "text/html").body.innerHTML;
    /** The Abstract section of `item` as drawn: the space above its first inked row, left of its first line and
     *  below its last inked row, in the section's body, px. */
    async function abstractSpace(item) {
        await show(item);
        const el = () => { const b = abstractBox(); return item.isFeedItem ? b._feedAbstractBrowser : b._abstractField; };
        assert.ok(await drawnInView("abstract", () => { const e = el(); return e && e.isConnected && inView("abstract") && e.getBoundingClientRect().height > 10; }, 15000), "drawn: " + item.getField("title"));
        await abstractBox()._forceRenderAll();
        const read = async () => {
            // Drawn again, a feed's abstract has no height until its page answers. Measured then, the body was 289 x 0, and
            // an empty rectangle is refused however often it is asked for (GitHub's macOS, 2026-12-24 and 25).
            assert.ok(await wvT.waitFor(() => { const e = el(); return (e && e.getBoundingClientRect().height > 10) || null; }, 15000, 20), "the text has its height: " + item.getField("title"));
            const b = abstractBox().querySelector(".body").getBoundingClientRect();
            const bmp = await wvT.picture(win, new win.DOMRect(b.x, b.y, b.width, b.height), 2).catch((e) => {
                const n = abstractBox().querySelector(".body").getBoundingClientRect(), f = el();
                throw new Error(item.getField("title") + ": body now " + n.width + " x " + n.height + " at " + n.x + ", " + n.y + ", text " + (f ? f.getBoundingClientRect().height + " px" + (f.isConnected ? "" : ", out of the page") : "gone") + ", hidden " + win.document.hidden + "; " + e.message);
            });
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = bmp.width; c.height = bmp.height;
            const g = c.getContext("2d", { willReadFrequently: true });
            g.drawImage(bmp, 0, 0);
            const d = g.getImageData(0, 0, c.width, c.height).data;
            const ink = (x, y) => { const k = 4 * (y * c.width + x); return Math.abs(d[k] - d[0]) + Math.abs(d[k + 1] - d[1]) + Math.abs(d[k + 2] - d[2]) > 150; };
            let top = -1, bottom = -1, left = c.width;
            for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (ink(x, y)) {
                if (top < 0) top = y;
                bottom = y;
                if (y < top + 16) left = Math.min(left, x);
                break;
            }
            return top < 0 ? null : { top: top / 2, left: left / 2, below: (c.height - 1 - bottom) / 2 };
        };
        // The page is painted, and its height comes back, in their own time: twice the same reading.
        let last = "", got = null;
        for (let i = 0; i < 40; i++) {
            const now = await read(), key = JSON.stringify(now);
            if (now && key === last) { got = now; break; }
            last = key;
            await wvT.sleep(200);   // fixed-wait: the same reading twice, 200 ms apart, bounded at 8 s
        }
        assert.ok(got, "read: " + item.getField("title"));
        return got;
    }
    async function makeFeed(name) {
        const f = /** @type {any} */ (new Zotero.Feed());
        f.name = name;
        f.description = "";
        f.url = "https://wv-ga-test.invalid/" + Zotero.Utilities.randomString() + ".xml";
        f.refreshInterval = 24 * 60;
        f.cleanupReadAfter = 60;
        f.cleanupUnreadAfter = 90;
        await f.saveTx();
        return f;
    }
    async function feedItem(title, abstractNote) {
        const it = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
        it.libraryID = feed.libraryID;
        it.guid = "wv-ga-" + Zotero.Utilities.randomString();
        it.setField("title", title);
        it.setField("abstractNote", abstractNote);
        // Read from the start: Zotero marks a selected unread feed item read 1 s later (zoteroPane.js
        // startItemReadTimeout -> FeedItem#toggleRead: isRead set, then an awaited saveTx), and the item
        // reads as changed during that save -- "nothing changed on the item" failed so (dev118tl gate,
        // 2026-12-01, the previous test 374 ms long). A read item makes that timer return at once.
        it.isRead = true;
        await it.saveTx();
        return it;
    }
    /** The colour the remote page of browser `b` shows at (x, y), CSS px: a
     *  snapshot of what its content process drew (WindowGlobalParent
     *  drawSnapshot), so the picture is seen, not inferred from a size. */
    async function pixelAt(b, x, y) {
        try {
            const wg = b && b.browsingContext && b.browsingContext.currentWindowGlobal;
            if (!wg) return null;
            const bmp = await wg.drawSnapshot(new win.DOMRect(Math.floor(x), Math.floor(y), 2, 2), 1, "rgb(255,0,255)");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = 2; c.height = 2;
            const g = c.getContext("2d");
            g.drawImage(bmp, 0, 0);
            return Array.from(g.getImageData(0, 0, 1, 1).data.slice(0, 3));
        }
        catch (e) { return null; }
    }
    const near = (px, rgb) => !!px && px.every((v, i) => Math.abs(v - rgb[i]) <= 16);
    const GREEN = [0x2a, 0x7a, 0x5a], WHITE = [255, 255, 255];
    /** The fixture's picture drawn in `b` at `w` CSS px wide: green at a corner,
     *  white inside its white block (natural 200-800 x 200-600). */
    async function drawsPicture(b, w) {
        const k = w / W;
        let a = null, c = null;
        for (let i = 0; i < 40; i++) {
            a = await pixelAt(b, 3, 3);
            c = await pixelAt(b, 500 * k, 400 * k);
            if (near(a, GREEN) && near(c, WHITE)) return true;
            await wvT.sleep(150);
        }
        return "corner " + JSON.stringify(a) + ", block " + JSON.stringify(c);
    }

    /** A PNG of W x H drawn here: its bytes. */
    function pngBytes() {
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = W; c.height = H;
        const g = c.getContext("2d");
        g.fillStyle = "#2a7a5a"; g.fillRect(0, 0, W, H);
        g.fillStyle = "#ffffff"; g.fillRect(200, 200, 600, 400);
        const bin = win.atob(c.toDataURL("image/png").split(",")[1]);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    }

    // The Feeds tab off, set explicitly (leftTabFeeds, on by default since 2026-12-06):
    // on, a feed's selection takes the column to the Feeds tab, whose tree leaves the libraries out. This spec holds the column without it; feeds-tab.spec.js holds it on.
    let feedsHad;
    before(async function () {
        feedsHad = Services.prefs.getBranch("extensions.zotero.").prefHasUserValue("weavero.leftTabFeeds") ? Zotero.Prefs.get("weavero.leftTabFeeds") : undefined;
        Zotero.Prefs.set("weavero.leftTabFeeds", false);
        assert.ok(await wvT.waitFor(() => !Zotero.getMainWindow().document.querySelector(".wv-lt-tab-feeds") || null, 8000, 50), "fixture: the Feeds tab off, no [Feeds] button");
    });

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        L = wvT.lib();
        for (const m of ["_wvFdOn", "_wvGaFetch", "_wvGaStandIn", "_wvGaParse", "_wvGaShowFull", "_wvGaCloseFull", "_wvGaForget", "_wvGaApply", "_wvGaStop"]) wvT.method(m);
        for (const f of ["wvGaParse", "wvGaFlush", "wvGaPictureURL", "wvGaSniff", "wvGaFit", "wvGaDataURI", "wvGaAttr", "WV_GA_LB_MARGIN", "WV_GA_MAX_PICS"]) {
            if (L[f] === undefined) wvT.absent("lib." + f);
        }
        win = Zotero.getMainWindow();
        assert.isTrue(wv._wvFdOn(), "Feeds on (the default)");
        PNG = pngBytes();
        wv._wvGaForget();
        wv._wvGaFetch = async function (url) {
            calls.push(String(url));
            if (/\/fail\//.test(url)) throw new Error("HTTP 404 (the spec's stand-in)");
            // A static host's word for it: the bytes say what they are.
            return { bytes: PNG, type: "application/octet-stream" };
        };
        feed = await makeFeed("WV-TEST graphical abstracts");
        G1 = await feedItem("WV-TEST graphical abstract", ABS1);
        G2 = await feedItem("WV-TEST plain abstract", ABS2);
        G3 = await feedItem("WV-TEST picture that fails", ABS3);
        G4 = await feedItem("WV-TEST inline data picture", ABS4);
        G5 = await feedItem("WV-TEST figure and formulas", ABS5);
        G6 = await feedItem("WV-TEST formulas alone", TEXT5);
        lib1 = await wvT.createItem("journalArticle", { title: "WV-TEST library item with a picture in its abstract", abstractNote: ABS1 });
    });

    after(async function () {
        try { wv._wvGaCloseFull(win); } catch (e) {}
        try { delete wv._wvGaFetch; } catch (e) {}
        try { wv._wvGaForget(); } catch (e) {}
        try { await showRow("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
        await wvT.erase(...[lib1].filter(Boolean));
    });

    after(function () {
        try { if (feedsHad === undefined) Zotero.Prefs.clear("weavero.leftTabFeeds"); else Zotero.Prefs.set("weavero.leftTabFeeds", feedsHad); } catch (e) {}
    });

    // ---- the pure parts (lib/graphical-abstract.ts) ----

    it("takes http(s) pictures only, resolved against the feed's address", function () {
        const base = "https://www.cambridge.org/core/rss/product/id/X";
        assert.equal(L.wvGaPictureURL("http://static.cambridge.org//content/a.png", base), "http://static.cambridge.org//content/a.png");
        assert.equal(L.wvGaPictureURL("//static.cambridge.org/b.jpg", base), "https://static.cambridge.org/b.jpg", "protocol-relative: the feed's scheme");
        assert.equal(L.wvGaPictureURL("/c.png", base), "https://www.cambridge.org/c.png", "relative: the feed's host");
        for (const bad of ["data:image/png;base64,AAAA", "javascript:alert(1)", "file:///C:/x.png", "chrome://zotero/skin/x.svg", "blob:https://a/b", "about:blank", "", null, "   "]) {
            assert.isNull(L.wvGaPictureURL(bad, base), String(bad));
        }
        assert.isNull(L.wvGaPictureURL("/c.png", null), "relative without a base: nothing");
        assert.equal(L.wvGaPictureURL("https://a.example/x.png", "not an address"), "https://a.example/x.png", "an absolute src despite a bad base");
    });

    it("finds an abstract's pictures and gives the abstract back without them, its text kept", function () {
        const P = win.DOMParser;
        const r = L.wvGaParse(ABS1, "https://x.example/feed.xml", P);
        assert.ok(r, "a picture");
        assert.deepEqual(r.pics.map(p => p.src), [URL1]);
        assert.notInclude(r.stripped, "<img", "no picture left");
        assert.notInclude(r.stripped, "float: left", "the picture's own paragraph went with it");
        assert.include(r.stripped, "WVGA-TEXT-1 In this work, we describe a drop &amp; its bubble.", "the text as it was");
        assert.include(r.stripped, 'data-abstract-type="graphical"', "the abstract's own element kept");
        // A tracking pixel is no picture; a data: picture is none of this section's.
        assert.isNull(L.wvGaParse('<p>Text</p><img src="http://feeds.feedburner.com/~r/x/~4/y" height="1" width="1"/>', null, P));
        assert.isNull(L.wvGaParse(ABS4, null, P));
        assert.isNull(L.wvGaParse(ABS2, null, P));
        assert.isNull(L.wvGaParse("", null, P));
        // Mixed: only what the section shows leaves the abstract.
        const m = L.wvGaParse('<p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="/></p><p><img src="https://a.example/1.png" alt=" A  figure "/></p><p>T</p>', null, P);
        assert.deepEqual(m.pics, [{ src: "https://a.example/1.png", alt: "A figure" }]);
        assert.include(m.stripped, "data:image/gif", "the data: picture stays in the abstract");
        assert.notInclude(m.stripped, "a.example", "the shown one is gone");
        // More than the section shows: the rest stays in the abstract.
        const many = Array.from({ length: L.WV_GA_MAX_PICS + 1 }, (_, i) => '<img src="https://a.example/' + i + '.png">').join("") + "<p>T</p>";
        const mr = L.wvGaParse(many, null, P);
        assert.equal(mr.pics.length, L.WV_GA_MAX_PICS);
        assert.include(mr.stripped, "https://a.example/" + L.WV_GA_MAX_PICS + ".png", "the one past the limit stays");
    });

    it("takes the figure, never the formulas: they stay in the text, in their place", function () {
        const P = win.DOMParser;
        const doc = (h) => new P().parseFromString(h, "text/html").body.innerHTML;
        const r = L.wvGaParse(ABS5, "https://x.example/feed.xml", P);
        assert.deepEqual(r.pics.map(p => p.src), [URL5], "the figure alone");
        assert.equal(r.stripped, doc(TEXT5), "the text as it was, its 5 formulas in their places");
        assert.isNull(L.wvGaParse(TEXT5, null, P), "formulas alone: no figure");
        // The part that says it is graphical: its pictures alone, the others stay.
        const g = L.wvGaParse('<p><img src="https://a.example/logo.png"/></p><section class="graphical-abstract"><img src="https://a.example/ga.jpg"/></section><p>T</p>', null, P);
        assert.deepEqual(g.pics.map(p => p.src), ["https://a.example/ga.jpg"]);
        assert.include(g.stripped, "https://a.example/logo.png");
    });

    it("knows a formula by what the page says of it, and one figure without a word on it stays a figure", function () {
        const P = win.DOMParser;
        const pics = (h) => { const r = L.wvGaParse(h, null, P); return r ? r.pics.map(p => p.src) : []; };
        const X = "https://a.example/x.png";
        const F = '<img src="' + X + '"/>';
        const formulas = {
            "its class": '<p>' + '<img class="latex" src="' + X + '"/> is large.</p>',
            "an inline wrapper's class": '<p><span class="MathJax_Preview">' + F + "</span> Is large.</p>",
            "a displayed equation's block": '<div class="disp-formula">' + F + "</div><p>T</p>",
            "a formula element": "<p><inline-formula>" + F + "</inline-formula></p>",
            "its address": '<p><img src="https://a.example/1_IEq1_HTML.gif"/></p>',
            "TeX as its alt text": '<p><img src="' + X + '" alt="$\\alpha_1$"/></p>',
            "the height of a line": '<p><img src="' + X + '" width="90" height="18"/></p>',
            "the height of a line, in its style": '<p><img src="' + X + '" style="vertical-align: -0.5ex; height: 2.2ex"/></p>',
            "the middle of a sentence": "<p>Sizes from " + F + " to 3 m.</p>",
            "the middle of a sentence, in elements": "<p><b>Sizes</b> <i>from <span>" + F + "</span></i> to 3 m.</p>",
        };
        for (const [what, h] of Object.entries(formulas)) assert.deepEqual(pics(h), [], "a formula by " + what);
        const figures = {
            "alone before the text (no class)": '<img xmlns="http://www.w3.org/1999/xhtml" src="' + X + '" alt="A drop"/><p>Text.</p>',
            "in its own paragraph": "<p>" + F + "</p><div>Journal</div>",
            "after a line break": "<p>We describe a drop<br/>" + F + "<br/>and its bubble</p>",
            "at the start of the text's paragraph": "<p>" + F + "we describe a drop</p>",
            "after the abstract's heading": "<div>Abstract " + F + " We describe a drop</div>",
            "floating in a sentence": '<p>We describe <img style="float: right" src="' + X + '"/> a drop</p>',
            "large in a sentence": '<p>We describe <img width="500" height="300" src="' + X + '"/> a drop</p>',
            "in a block named after a journal of maths": '<div class="math"><p>' + F + "</p><p>Text.</p></div>",
            "its height in per cent": '<p><img height="20%" src="' + X + '"/></p>',
        };
        for (const [what, h] of Object.entries(figures)) assert.deepEqual(pics(h), [X], "a figure " + what);
    });

    it("an abstract starts at its first line and ends at its last one, the spaces between its paragraphs kept", function () {
        const P = win.DOMParser;
        const flush = (h) => { const o = L.wvGaFlush(h, [5, 4, 3, 2], P); assert.match(o, /^<style><!-- body \{ margin: 5px 4px 3px 2px \} --><\/style>/); return o.replace(/^<style>.*?<\/style>/, ""); };
        assert.equal(flush("<div> <p>A</p> <p>B</p><p>C</p>\n</div>"), '<div><p style="margin-block-start: 0px;">A</p> <p>B</p><p style="margin-block-end: 0px;">C</p></div>');
        assert.equal(flush("<p> </p><div><span></span></div><br>Text<p>B</p><br><p></p>"), 'Text<p style="margin-block-end: 0px;">B</p>', "what is empty at the ends goes");
        assert.equal(flush("A<br><br>B"), "A<br><br>B", "inside, nothing is touched");
        assert.equal(flush('<p><img src="https://a.example/x.png"></p>').replace(/ style="[^"]*"/, ""), '<p><img src="https://a.example/x.png"></p>', "a picture is not empty");
        assert.equal(L.wvGaFlush("  ", [5, 5, 5, 5], P), "  ", "nothing: nothing");
        assert.equal(flush("A&nbsp;B &amp;nbsp; &lt; C"), "A\u00A0B &amp;nbsp; &lt; C", "a no-break space stays the character");
        // Zotero's one-line summary of the section reads this html with its tags taken out.
        assert.equal(Zotero.Utilities.cleanTags(L.wvGaFlush("<p>A drop</p>", [5, 5, 5, 5], P)).trim(), "A drop");
    });

    it("reads what the bytes are and their size, and fits a picture into a box", function () {
        const png = L.wvGaSniff(PNG, "application/octet-stream");
        assert.deepEqual(png, { mime: "image/png", w: W, h: H });
        const gif = L.wvGaSniff(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x2C, 0x01, 0xC8, 0x00, 0, 0, 0]));
        assert.deepEqual(gif, { mime: "image/gif", w: 300, h: 200 });
        // A JPEG: SOI, an APP0 segment, then SOF0 with height 0x0190 (400) and width 0x0258 (600).
        const jpg = L.wvGaSniff(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x04, 0x4A, 0x46, 0xFF, 0xC0, 0x00, 0x11, 0x08, 0x01, 0x90, 0x02, 0x58, 0x03, 0, 0, 0, 0]));
        assert.deepEqual(jpg, { mime: "image/jpeg", w: 600, h: 400 });
        assert.isNull(L.wvGaSniff(new TextEncoder().encode("<html><body>Not found</body></html>"), "text/html"), "an error page is no picture");
        const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>');
        assert.equal(L.wvGaSniff(svg, "image/svg+xml").mime, "image/svg+xml");
        assert.isNull(L.wvGaSniff(svg, "application/octet-stream"), "SVG only when the server says so");
        assert.deepEqual(L.wvGaFit(W, H, 1000, 800), [1000, 500]);
        assert.deepEqual(L.wvGaFit(100, 50, 1000, 800), [100, 50], "never enlarged");
        assert.deepEqual(L.wvGaFit(W, H, 4000, 300), [600, 300]);
        assert.deepEqual(L.wvGaFit(0, 0, 1000, 800), [0, 0]);
        assert.equal(L.wvGaDataURI("image/png", new Uint8Array([1, 2, 3])), "data:image/png;base64,AQID");
        assert.equal(L.wvGaDataURI("image/png", new Uint8Array([1, 2])), "data:image/png;base64,AQI=");
        assert.equal(L.wvGaDataURI("image/png", new Uint8Array([1])), "data:image/png;base64,AQ==");
        assert.equal(L.wvGaDataURI("image/png", PNG), "data:image/png;base64," + win.btoa(String.fromCharCode.apply(null, Array.from(PNG))));
        assert.equal(L.wvGaAttr('a"b<c>&d'), "a&quot;b&lt;c&gt;&amp;d");
    });

    // The folded section's one-line summary is Zotero's: the abstract's html with its tags taken out (abstractBox.js
    // _renderFeedItem), "&amp;" and "&lt;" included. Weavero hands it another html: the summary stays Zotero's.
    it("the folded summary of a feed's abstract is Zotero's own, character for character", async function () {
        const doc = '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>WV-TEST</title><link>https://wv-ga-test.invalid/</link><description>x</description>'
            + "<item><title>WV-TEST signs</title><guid>wv-ga-signs</guid><link>https://wv-ga-test.invalid/1</link>"
            + "<description><![CDATA[<p>WVGA-TEXT-S We find p &lt; 0.05, A &amp; B at 5&nbsp;mm &gt; 3\u202Fmm, \"so\".</p>]]></description></item></channel></rss>";
        const file = PathUtils.join(PathUtils.tempDir, "wv-ga-signs-" + Zotero.Utilities.randomString() + ".xml");
        await IOUtils.writeUTF8(file, doc);
        let html = null;
        const fr = new (/** @type {any} */ (Zotero)).FeedReader(PathUtils.toFileURI(file));
        try {
            await fr.process();
            const it = new fr.ItemIterator();
            const first = await it.next().value;
            html = first && first.abstractNote;
        }
        finally { try { fr.terminate("done"); } catch (e) {} await IOUtils.remove(file, { ignoreAbsent: true }); }
        assert.include(String(html), "WVGA-TEXT-S", "fixture: read by Zotero's own feed reader");
        const item = await feedItem("WV-TEST signs", html);
        const summary = async () => {
            await show(item);
            assert.ok(await drawnInView("abstract", () => { const b = abstractBox(); return b && b._feedAbstractBrowser && b._section.summary; }, 15000), "drawn");
            await abstractBox()._forceRenderAll();
            return abstractBox()._section.summary;
        };
        const on = await summary();
        const had = Object.prototype.hasOwnProperty.call(wv, "_wvGaStandIn");
        wv._wvGaStandIn = () => null;   // Zotero's section as without Weavero
        let off;
        try { off = await summary(); }
        finally { if (!had) delete wv._wvGaStandIn; }
        assert.include(off, "p &lt; 0.05, A &amp; B", "Zotero's own: a Zotero that decodes these needs no more here");
        assert.include(off, "5\u00A0mm");
        assert.equal(on.trim(), off.trim(), "with Weavero " + JSON.stringify(on) + ", without " + JSON.stringify(off));
    });

    // ---- the section and Zotero's Abstract ----

    it("a feed item with a picture: the section draws it alone at the pane's width, in a sandboxed browser like Zotero's", async function () {
        // The section on another picture first, and none kept: a second try (CI's retries) finds the section drawn for G1
        // already, leaves it so, and fetches nothing (macOS, 2026-12-25). An item without a picture only hides it.
        await show(G5);
        assert.ok(await wvT.waitFor(() => { const s = section(), p = s && !s.hidden && s.querySelector(".wv-ga-pic"); return !!p && p.getAttribute("data-wv-ga-src") === URL5; }, 10000, 50), "the section on the other picture");
        wv._wvGaForget();
        calls.length = 0;
        await show(G1);
        const sec = await wvT.waitFor(() => { const s = section(); return s && !s.hidden ? s : null; }, 10000, 100);
        assert.ok(sec, "the section is shown");
        try { await pane().querySelector("item-details").scrollToPane(wv._wvGaSecKey, "instant"); } catch (e) {}
        const pic = await drawnInView(wv._wvGaSecKey, () => sec.querySelector(".wv-ga-pic[data-wv-ga-state='shown']"), 15000);
        assert.ok(pic, "the picture is drawn: " + (sec.querySelector(".wv-ga-pic") || {}).outerHTML + ", in view: " + inView(wv._wvGaSecKey) + ", fetched: " + JSON.stringify(calls));
        assert.equal(pic.getAttribute("data-wv-ga-src"), URL1);
        // Once the selection has rested 300 ms, the pictures of the rows next to it are fetched ahead (_wvGaAhead): a slow
        // drawing finds them asked too, and which rows those are is the list's order (macOS, 2026-12-25).
        assert.deepEqual(calls.filter((u) => u !== URL3 && u !== URL5), [URL1], "fetched once, the abstract's own address: " + JSON.stringify(calls));
        const b = pic.querySelector("browser.wv-ga-browser");
        assert.ok(b, "a browser");
        assert.equal(b.getAttribute("type"), "content");
        assert.equal(b.getAttribute("messagemanagergroup"), "feedAbstract", "Zotero's FeedAbstract actor draws it");
        assert.equal(b.browsingContext.sandboxFlags & 0xFFFFF, 0xFFFFF, "every sandbox flag, as Zotero's");
        // 2400 x 1200 fitted to the pane: half as high as wide.
        const fitted = await wvT.waitFor(() => {
            const r = b.getBoundingClientRect();
            return r.width > 50 && Math.abs(r.height - r.width / 2) <= 2 ? r : null;
        }, 15000, 100);
        assert.ok(fitted, "at the pane's width: " + JSON.stringify(b.getBoundingClientRect()));
        assert.strictEqual(await drawsPicture(b, fitted.width), true, "the content process drew the picture at that width");
        assert.include(String(win.getComputedStyle(sec.querySelector(".wv-ga-sec")).contain), "inline-size", "contain: inline-size (never widens the pane)");
        // Its icon shows in the side navigation (double quotes only in the data: URI).
        const nav = pane().querySelector('item-pane-sidenav [data-pane$="weavero-graphical-abstract"]');
        const navImg = nav && win.getComputedStyle(nav.querySelector(".icon, image") || nav).backgroundImage;
        assert.ok(navImg && navImg !== "none", "the side navigation's icon: " + navImg);
        // In or out of Zotero's process as Zotero's own feed-abstract browser (out on
        // Zotero 11; in on Zotero 10, whose Firefox showed nothing in a remote one).
        // Last: Zotero makes that browser once its Abstract is in view, which may
        // scroll the section away.
        const own = await drawnInView("abstract", () => { const ab = abstractBox(); return ab && ab._feedAbstractBrowser; }, 10000);
        assert.ok(own, "Zotero's own feed-abstract browser, in view: " + inView("abstract"));
        assert.equal(b.getAttribute("remote"), own.getAttribute("remote"), "remote as Zotero's own");
        if (parseInt(Services.appinfo.platformVersion, 10) >= 153) assert.equal(b.getAttribute("remote"), "true", "Zotero 11: out of process");
    });

    it("Zotero's Abstract of that item gets the text without the picture; the item itself is untouched", async function () {
        await show(G1);
        const html = await abstractHTML();
        assert.notInclude(html, "<img", "no picture in Zotero's Abstract");
        assert.include(html, "WVGA-TEXT-1 In this work", "its text");
        assert.equal(G1.getField("abstractNote"), ABS1, "the item's abstract as it was");
        assert.isFalse(G1.hasChanged(), "nothing changed on the item");
        const stored = await Zotero.DB.valueQueryAsync("SELECT value FROM itemData JOIN itemDataValues USING (valueID) WHERE itemID=? AND fieldID=?",
            [G1.id, Zotero.ItemFields.getID("abstractNote")]);
        assert.equal(String(stored), ABS1, "nothing written");
    });

    it("a feed item without a picture: no section, Zotero's Abstract whole", async function () {
        const before = calls.length;
        for (const [it, abs] of [[G2, ABS2], [G4, ABS4]]) {
            await show(it);
            assert.ok(await wvT.waitFor(() => { const s = section(); return !s || s.hidden; }, 5000, 50), "no section for " + it.getField("title"));
            assert.equal(plain(await abstractHTML()), asParsed(abs), "Zotero's Abstract whole for " + it.getField("title"));
        }
        // The pictures of the rows next to it may be, ahead (_wvGaAhead).
        assert.deepEqual(calls.slice(before).filter((u) => ![URL1, URL3, URL5].includes(u)), [], "nothing fetched of theirs");
    });

    it("a figure and formulas: the section shows the figure alone, Zotero's Abstract keeps the formulas in the text", async function () {
        calls.length = 0;
        await show(G5);
        const sec = await wvT.waitFor(() => { const s = section(); return s && !s.hidden ? s : null; }, 10000, 100);
        assert.ok(sec, "the section is shown");
        assert.ok(await drawnInView(wv._wvGaSecKey, () => sec.querySelector(".wv-ga-pic[data-wv-ga-state='shown']"), 15000), "the figure is drawn");
        assert.deepEqual(Array.from(sec.querySelectorAll(".wv-ga-pic")).map((p) => p.getAttribute("data-wv-ga-src")), [URL5], "one picture");
        assert.deepEqual(calls.filter((u) => /_inline/.test(u)), [], "no formula fetched");
        const html = await abstractHTML();
        assert.equal(plain(html), asParsed(TEXT5), "the text whole, its formulas in their places");
    });

    it("formulas and no figure: no section, Zotero's Abstract whole", async function () {
        calls.length = 0;
        await show(G6);
        assert.ok(await wvT.waitFor(() => { const s = section(); return !s || s.hidden; }, 5000, 50), "no section");
        assert.equal(plain(await abstractHTML()), asParsed(TEXT5), "Zotero's Abstract, all of it");
        assert.deepEqual(calls.filter((u) => ![URL1, URL3, URL5].includes(u)), [], "nothing fetched of its own");
    });

    it("a picture that does not load: the section says so", async function () {
        await show(G3);
        const sec = await wvT.waitFor(() => { const s = section(); return s && !s.hidden ? s : null; }, 10000, 100);
        assert.ok(sec, "the section is shown");
        try { await pane().querySelector("item-details").scrollToPane(wv._wvGaSecKey, "instant"); } catch (e) {}
        const pic = await wvT.waitFor(() => sec.querySelector(".wv-ga-pic[data-wv-ga-state='failed']"), 10000, 100);
        assert.ok(pic, "failed");
        assert.equal(pic.querySelector(".wv-ga-note").textContent, L.wvStr("weavero-ga-failed", null, null));
        assert.isNull(pic.querySelector("browser"), "no browser for it");
        assert.include(calls, URL3);
    });

    it("a library item is left alone, whatever its abstract holds", async function () {
        const before = calls.length;
        await show(lib1);
        assert.ok(await wvT.waitFor(() => { const s = section(); return !s || s.hidden; }, 5000, 50), "no section");
        const box = abstractBox();
        assert.ok(await wvT.waitFor(() => box._abstractField && box._abstractField.value === ABS1, 5000, 50), "Zotero's own abstract field, the whole text");
        assert.isNotOk(box._feedAbstractBrowser, "no feed browser");
        assert.isNull(wv._wvGaStandIn(box), "no stand-in for a library item");
        assert.equal(calls.length, before, "nothing fetched");
    });

    // WV-TEMP-134893c (430cdf0d2; its guard, this file, was green without it: here a library item's Abstract is always in
    // view). Drawing a library item drops the feed's browser; with that item's Abstract out of view, Zotero's record of
    // the feed item as drawn stays, and the same feed item shown again gets no browser: a blank abstract.
    it("a feed item shown again after a library item has its abstract again", async function () {
        await show(G2);
        const box = await drawnInView("abstract", () => { const b = abstractBox(); return b && b._feedAbstractBrowser && b._feedAbstractBrowser.browsingContext ? b : null; }, 15000);
        assert.ok(box, "fixture: the feed abstract's browser");
        await wvT.waitFor(() => box._asyncRenderItemID === G2.id || null, 5000, 50);
        // What a library item's draw does (abstractBox.js _renderRegularItem), its Abstract out of view: no async draw of it.
        box._discardFeedAbstractBrowser();
        assert.isNotOk(box._feedAbstractBrowser, "fixture: the browser dropped");
        await box.asyncRender();
        assert.ok(box._feedAbstractBrowser && box._feedAbstractBrowser.isConnected, "the feed item drawn again: its browser");
    });

    it("a feed abstract starts, is indented and ends as a library item's", async function () {
        // The same first and last letter everywhere: the same ink at the same place.
        const T = "HWe describe a drop and its bubble, in a text of a few lines, to see where the first one starts and where the last one ends.H";
        const lib2 = await wvT.createItem("journalArticle", { title: "WV-TEST plain library abstract", abstractNote: T });
        const at = {};
        let want;
        try {
            want = await abstractSpace(lib2);
            for (const [what, abs] of Object.entries({
                "a figure and a text in divisions": ABS5.slice(0, ABS5.indexOf("</div>") + 6) + '<div class="abstract" data-abstract-type="normal"><p>' + T + "</p></div>",
                "a paragraph": "<p>" + T + "</p>",
                "text alone": T,
                "a line, a paragraph, breaks": T.slice(0, 40) + "<br/><p>" + T + "</p><br/>",
            })) at[what] = await abstractSpace(await feedItem("WV-TEST space: " + what, abs));
        }
        // Left in the library, it turned specs far behind it red (prefs-observer, people-works-scroll; 2026-12-23).
        finally { await wvT.erase(lib2); }
        for (const [what, got] of Object.entries(at)) {
            for (const k of ["top", "left", "below"]) assert.closeTo(got[k], want[k], 1, k + " for " + what + ": " + JSON.stringify(at) + ", a library item: " + JSON.stringify(want));
        }
    });

    it("a click shows the picture full size over the window; Escape or a click closes it", async function () {
        await show(G1);
        const sec = await wvT.waitFor(() => { const s = section(); return s && !s.hidden ? s : null; }, 10000, 100);
        try { await pane().querySelector("item-details").scrollToPane(wv._wvGaSecKey, "instant"); } catch (e) {}
        const hit = await wvT.waitFor(() => sec.querySelector(".wv-ga-pic[data-wv-ga-state='shown'] .wv-ga-hit"), 15000, 100);
        assert.ok(hit, "the picture takes a click");
        assert.equal(hit.getAttribute("role"), "button");
        const open = async () => {
            hit.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
            const lb = await wvT.waitFor(() => win.document.getElementById("wv-ga-lightbox"), 5000, 50);
            assert.ok(lb, "the full-size view");
            return lb;
        };
        const lb = await open();
        const b = await wvT.waitFor(() => lb.querySelector("browser.wv-ga-browser"), 10000, 50);
        assert.ok(b, "drawn in a browser of its own");
        assert.equal(b.getAttribute("messagemanagergroup"), "feedAbstract");
        assert.equal(b.browsingContext.sandboxFlags & 0xFFFFF, 0xFFFFF, "sandboxed as the section's");
        const m = 2 * L.WV_GA_LB_MARGIN;
        const [fw, fh] = L.wvGaFit(W, H, win.innerWidth - m, win.innerHeight - m);
        assert.equal(b.style.width, fw + "px", "its natural size, fitted to the window");
        assert.ok(await wvT.waitFor(() => Math.abs(b.getBoundingClientRect().height - fh) <= 1, 10000, 50), "height " + b.getBoundingClientRect().height + " for " + fh);
        assert.ok(await wvT.waitFor(() => lb.querySelector(".wv-ga-hit"), 10000, 50), "drawn");
        assert.strictEqual(await drawsPicture(b, fw), true, "the content process drew it at that size");
        lb.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-ga-lightbox"), 3000, 50), "Escape closes it");
        const lb2 = await open();
        const hit2 = await wvT.waitFor(() => lb2.querySelector(".wv-ga-hit"), 10000, 50);
        (hit2 || lb2).dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
        assert.ok(await wvT.waitFor(() => !win.document.getElementById("wv-ga-lightbox"), 3000, 50), "a click closes it");
    });

    it("switched off: no section, Zotero's Abstract shows the picture again, nothing of the feature left; on again, all of it", async function () {
        await show(G1);
        const proto = win.customElements.get("abstract-box").prototype;
        const layers = () => L.wvWrapLayers(proto, "_renderFeedItem").map(l => l.layer);
        assert.include(layers(), "graphicalAbstract", "on: the layer on Zotero's Abstract");
        await wvT.withPref("weavero.enableFeeds", false, async () => {
            assert.ok(await wvT.waitFor(() => !wv._wvGaSecKey, 5000, 50), "the section unregistered");
            assert.notInclude(layers(), "graphicalAbstract", "the Abstract given back");
            assert.isNull(win.document.getElementById("wv-ga-lightbox"), "no full-size view");
            assert.isNull(win.document.getElementById("wv-ga-sec-style"), "no sheet");
            assert.isNull(wv._wvGaStandIn(abstractBox()), "no stand-in");
            const html = await abstractHTML();
            assert.equal(html, ABS1, "Zotero's Abstract with its picture, as Zotero has it");
        });
        assert.ok(await wvT.waitFor(() => !!wv._wvGaSecKey && layers().includes("graphicalAbstract"), 8000, 50), "on again");
        // The Feeds' own deferred pass after switching on (feeds.ts _wvFdApply: the column's
        // registration, then 600 ms later a re-sort of the feed views) lands before the
        // teardown switches collections: once, a switch right after it crashed Zotero
        // (libraryView itemSelected -> "elem is null" in itemPane.js, whose feed buttons --
        // setTranslateButton / setReadLabel -- were not there; 2026-11-22, not reproduced
        // with this wait).
        await wvT.sleep(1500);
    });
});
