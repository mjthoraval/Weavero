/* global describe, it, before, after, assert, Zotero, wvT, Cu */

// GitHub issues #79 and #80 (2026-12-11), one cause: Zotero's note editor
// DRAWS a highlight, a citation and an image annotation through node views
// that set a class only (note-editor node-views/highlight.js, citation.js,
// image.js) -- the `data-annotation` / `data-citation` attributes are the
// STORED form (schema/nodes.js toDOM). Weavero's index reads the stored HTML
// and numbers image annotations as quotes; the live editor matched them by
// position among DOM nodes (#79: the hover card of a highlight after five
// image annotations showed the annotation five entries earlier) or looked
// for the attributes (#80: a Backlinks row into a note opened it at the top,
// never scrolled to the quote). A reference in an open editor is resolved by
// its identity in the editor's ProseMirror model.
//
// The note, in a REAL open editor: 60 filler paragraphs, five image
// annotations drawn as image annotations (embedded-image attachments of the
// note, `data-attachment-key`), a highlight with its joined citation, a
// standalone citation, an underline, a two-item citation cluster, and a
// second occurrence of the first highlight. Written before the fix: both
// tests fail on v1.3.3.

describe("Weavero — references in an open note resolved by identity (#79, #80)", function () {
    this.timeout(180000);
    let wv, win, doc, lib, P3, A3, P4, A4, P5, P6, P7, H, U, N, tabID = null;
    const Y = [];
    const enc = (o) => encodeURIComponent(JSON.stringify(o));
    const NEEDLE = "WVRI";
    const PNG_1x1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    const ann = async (att, type, text, page) => {
        const a = /** @type {any} */ (new Zotero.Item("annotation"));
        a.libraryID = att.libraryID;
        a.parentID = att.id;
        a.annotationType = type;
        if (type !== "image") a.annotationText = text;
        a.annotationColor = "#ffd400";
        a.annotationPageLabel = String(page);
        a.annotationSortIndex = String(page).padStart(5, "0") + "|000001|00000";
        a.annotationPosition = JSON.stringify({ pageIndex: page - 1, rects: [[10, 10, 60, 40]] });
        await a.saveTx();
        return a;
    };
    const filler = (from, n) => {
        let s = "";
        for (let i = from; i < from + n; i++) s += "<p>Filler line " + i + " of the note, long enough to take a line of its own in the editor.</p>";
        return s;
    };
    const tabEditor = () => {
        const tid = win.Zotero_Tabs.getTabIDByItemID(N.id);
        const ed = tid && doc.getElementById(tid) && doc.getElementById(tid).querySelector("note-editor");
        const iwin = ed && ed._editorInstance && ed._editorInstance._iframeWindow;
        const d = iwin && iwin.document;
        return d && d.querySelector(".primary-editor") && (d.body.textContent || "").includes(NEEDLE + " end") ? { tid, iwin, d } : null;
    };
    const rowsOf = () => (wv._wvLkOut(N) || []);
    const rowFor = (pred) => rowsOf().find((r) => pred(r.entry)) || null;
    const describeRow = (r) => (r ? r.entry.ref + " " + r.entry.url + " nth " + r.entry.nth + (r.entry.joined ? " joined" : "") : "null");

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        for (const m of ["_wvLkHoverRow", "_wvLkOut", "_wvBlEnsure", "_wvBlOpenSource", "_wvBlRevealInNote"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; lib = Zotero.Libraries.userLibraryID;
        P3 = await wvT.createItem("journalArticle", { title: "WVRI image paper" });
        A3 = await wvT.createTestPDFItem("wvri-pdf3", { parentItemID: P3.id });
        for (let i = 1; i <= 5; i++) Y.push(await ann(A3, "image", "", i));
        P4 = await wvT.createItem("journalArticle", { title: "WVRI highlight paper" });
        A4 = await wvT.createTestPDFItem("wvri-pdf4", { parentItemID: P4.id });
        H = await ann(A4, "highlight", "highlighted words", 2);
        U = await ann(A4, "underline", "underlined words", 3);
        P5 = await wvT.createItem("book", { title: "WVRI cited five" });
        P6 = await wvT.createItem("book", { title: "WVRI cluster six" });
        P7 = await wvT.createItem("book", { title: "WVRI cluster seven" });
        const uri = (it) => Zotero.URI.getItemURI(it);
        // The note first, then its embedded images (Zotero's own import), so
        // the editor draws each as an image annotation (image.js: attachmentKey).
        N = /** @type {any} */ (new Zotero.Item("note"));
        N.libraryID = lib;
        N.setNote('<div data-schema-version="9"><h1>' + NEEDLE + " note</h1></div>");
        await N.saveTx({ skipSelect: true });
        const bin = win.atob(PNG_1x1);
        const bytes = new win.Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const K = [];
        for (let i = 0; i < 5; i++) {
            const blob = new win.Blob([bytes], { type: "image/png" });
            const att = await Zotero.Attachments.importEmbeddedImage({ blob, parentItemID: N.id });
            K.push(att.key);
        }
        const quote = (a, cls, words) => '<span class="' + cls + '" data-annotation="' + enc({ attachmentURI: uri(A4), annotationKey: a.key, citationItem: { uris: [uri(P4)], locator: String(a.annotationPageLabel) } }) + '">“' + words + "”</span>";
        const cite = (items, text) => '<span class="citation" data-citation="' + enc({ citationItems: items.map(([it, loc]) => ({ uris: [uri(it)], locator: loc })), properties: {} }) + '">(' + text + ")</span>";
        let html = '<div data-schema-version="9"><h1>' + NEEDLE + " note</h1>" + filler(1, 60);
        for (let i = 0; i < 5; i++) {
            html += '<p><img data-attachment-key="' + K[i] + '" width="40" height="20" data-annotation="'
                + enc({ attachmentURI: uri(A3), annotationKey: Y[i].key, citationItem: { uris: [uri(P3)], locator: String(i + 1) } }) + '"></p>';
        }
        html += "<p>" + quote(H, "highlight", "highlighted words") + " " + cite([[P4, "2"]], "Four, p. 2") + "</p>";
        html += "<p>Standalone " + cite([[P5, "9"]], "Five, p. 9") + " here.</p>";
        html += filler(61, 10);
        html += "<p>" + quote(U, "underline", "underlined words") + " alone.</p>";
        html += "<p>Cluster " + cite([[P6, "1"], [P7, "2"]], "Six; Seven") + " end of cluster.</p>";
        html += filler(71, 10);
        html += "<p>Again " + quote(H, "highlight", "highlighted words") + " a second time.</p>";
        html += filler(81, 20) + "<p>" + NEEDLE + " end.</p></div>";
        N.setNote(html);
        await N.saveTx({ skipSelect: true });
        await wv._wvBlEnsure();
        // 5 images + the joined highlight + the underline + the second highlight
        // (quotes), the standalone citation and the cluster's two (citations).
        assert.isOk(await wvT.waitFor(() => rowsOf().length >= 10 || null, 15000), "the index holds N's ten references: " + rowsOf().map(describeRow).join("; "));
    });

    after(async function () {
        try { if (tabID) win.Zotero_Tabs.close(tabID); } catch (e) {}
        await wvT.sleep(500);   // fixed-wait: let the editor's own save settle before the note goes
        await wvT.erase(N, P3, P4, P5, P6, P7);
    });

    const openTab = async () => {
        await win.ZoteroPane.openNote(N.id, { openInWindow: false });
        const ed = await wvT.waitFor(() => {
            const e = tabEditor();
            return e && e.d.querySelectorAll(".primary-editor .regular-image").length === 5 && e.d.querySelectorAll(".primary-editor .citation").length === 3 ? e : null;
        }, 45000, 300);
        assert.isOk(ed, "the note open in a tab, its five image annotations and three citations drawn");
        tabID = ed.tid;
        return ed;
    };

    it("#79: every quote and citation of the live editor resolves to its own index row, image annotations before them or not", async function () {
        const { d } = await openTab();
        const root = d.querySelector(".primary-editor");
        const imgs = [...root.querySelectorAll(".regular-image")], hl = [...root.querySelectorAll(".highlight")];
        const ul = [...root.querySelectorAll(".underline")], ct = [...root.querySelectorAll(".citation")];
        assert.lengthOf(hl, 2, "two highlights drawn");
        assert.lengthOf(ul, 1, "one underline drawn");
        const fails = [];
        const expect = (label, node, pred) => {
            let r = null;
            try { r = wv._wvLkHoverRow(node, N); } catch (e) { r = null; }
            if (!(r && pred(r.entry))) fails.push(label + " -> " + describeRow(r));
        };
        imgs.forEach((el, i) => expect("image " + (i + 1), el, (e) => e.ref === "quote" && e.url === "annotation:" + Y[i].key));
        expect("highlight 1 (joined)", hl[0], (e) => e.ref === "quote" && e.url === "annotation:" + H.key && e.nth === 0 && !!e.joined);
        expect("highlight 2 (second occurrence)", hl[1], (e) => e.ref === "quote" && e.url === "annotation:" + H.key && e.nth === 1);
        expect("underline", ul[0], (e) => e.ref === "quote" && e.url === "annotation:" + U.key);
        // A citation the index joined to the quote before it has no row of
        // its own: it stands for that quote's (one reference, MJT 2026-10-30).
        expect("citation joined to highlight 1", ct[0], (e) => e.ref === "quote" && e.url === "annotation:" + H.key && e.nth === 0 && !!e.joined);
        expect("standalone citation", ct[1], (e) => e.ref === "citation" && e.url === Zotero.URI.getItemURI(P5) && e.locator === "9");
        expect("two-item cluster", ct[2], (e) => e.ref === "citation" && (e.url === Zotero.URI.getItemURI(P6) || e.url === Zotero.URI.getItemURI(P7)));
        assert.deepEqual(fails, [], "each node's own row");
    });

    // The reveal: Backlinks / Links rows into the note scroll to their node
    // and flash it (MJT 2026-10-23, Obsidian's way).
    it("#80: opening a quote, an image annotation, an underline, a citation or a joined pair scrolls the note to it and flashes it", async function () {
        const rows = rowsOf();
        const pick = (pred, what) => { const r = rows.find((x) => pred(x.entry)); assert.isOk(r, "the index row of " + what); return r.entry; };
        const cases = [
            { what: "the second highlight", entry: pick((e) => e.url === "annotation:" + H.key && e.nth === 1, "the second highlight"), nodes: (root) => [root.querySelectorAll(".highlight")[1]] },
            { what: "image annotation 3", entry: pick((e) => e.url === "annotation:" + Y[2].key, "image 3"), nodes: (root) => [root.querySelectorAll(".regular-image")[2]] },
            { what: "the underline", entry: pick((e) => e.url === "annotation:" + U.key, "the underline"), nodes: (root) => [root.querySelector(".underline")] },
            { what: "the standalone citation", entry: pick((e) => e.ref === "citation" && e.url === Zotero.URI.getItemURI(P5), "P5's citation"), nodes: (root) => [root.querySelectorAll(".citation")[1]] },
            { what: "the cluster's second item", entry: pick((e) => e.ref === "citation" && e.url === Zotero.URI.getItemURI(P7), "P7's citation"), nodes: (root) => [root.querySelectorAll(".citation")[2]] },
            { what: "the joined highlight and its citation", entry: pick((e) => e.url === "annotation:" + H.key && e.nth === 0 && e.joined, "the joined highlight"), nodes: (root) => [root.querySelectorAll(".highlight")[0], root.querySelectorAll(".citation")[0]] },
        ];
        const fails = [];
        let first = true;
        for (const c of cases) {
            let ed = tabEditor();
            if (ed) for (const f of [...ed.d.querySelectorAll(".wv-bl-flash")]) f.remove();
            let ok = false;
            if (first) {
                // The real path once: the row's click opens the note's tab and reveals.
                first = false;
                await wv._wvBlOpenSource(N, c.entry);
                ed = tabEditor();
                ok = !!(ed && await wvT.waitFor(() => ed.d.querySelector(".wv-bl-flash"), 5000));
            }
            else ok = await wv._wvBlRevealInNote(null, N, c.entry.url, c.entry.ref, c.entry.nth || 0, !!c.entry.joined);
            ed = tabEditor();
            if (!ok || !ed) { fails.push(c.what + ": no reveal"); continue; }
            const flash = [...ed.d.querySelectorAll(".wv-bl-flash")].pop();
            if (!flash || !flash.children.length) { fails.push(c.what + ": no flash"); continue; }
            const box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
            for (const b of flash.children) { const rc = b.getBoundingClientRect(); box.l = Math.min(box.l, rc.left); box.t = Math.min(box.t, rc.top); box.r = Math.max(box.r, rc.right); box.b = Math.max(box.b, rc.bottom); }
            const want = c.nodes(ed.d.querySelector(".primary-editor"));
            if (want.some((n) => !n)) { fails.push(c.what + ": fixture node missing"); continue; }
            const tgt = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
            for (const n of want) { const rc = n.getBoundingClientRect(); tgt.l = Math.min(tgt.l, rc.left); tgt.t = Math.min(tgt.t, rc.top); tgt.r = Math.max(tgt.r, rc.right); tgt.b = Math.max(tgt.b, rc.bottom); }
            const near = (a, b) => Math.abs(a - b) <= 6;
            if (!(near(box.t, tgt.t) && near(box.b, tgt.b) && near(box.l, tgt.l) && near(box.r, tgt.r))) {
                fails.push(c.what + ": flash " + [box.l, box.t, box.r, box.b].map(Math.round).join(",") + " vs node " + [tgt.l, tgt.t, tgt.r, tgt.b].map(Math.round).join(","));
                continue;
            }
            if (!(tgt.b > 0 && tgt.t < ed.iwin.innerHeight)) fails.push(c.what + ": not scrolled into view (top " + Math.round(tgt.t) + ", view " + ed.iwin.innerHeight + ")");
        }
        assert.deepEqual(fails, [], "each reveal on its own node, in view");
    });

    // GitHub #89 (2026-12-16): the flash is drawn as fixed boxes over the
    // node. They were redrawn on a scroll event only, and each redraw made new
    // boxes at full opacity: a scroll during the fade lit the flash up again,
    // and a layout change that moved the text with no scroll left the flash
    // where the text had been.
    const frames = (w, n) => /** @type {Promise<void>} */ (new Promise((res) => { const f = () => (--n <= 0 ? res(undefined) : w.requestAnimationFrame(f)); w.requestAnimationFrame(f); }));
    const revealUnderline = async () => {
        const ed = tabEditor();
        assert.isOk(ed, "the note open in its tab");
        win.Zotero_Tabs.select(ed.tid);
        for (const f of [...ed.d.querySelectorAll(".wv-bl-flash")]) f.remove();
        const e = rowsOf().find((r) => r.entry.url === "annotation:" + U.key);
        assert.isOk(e, "the underline's index row");
        assert.isTrue(await wv._wvBlRevealInNote(null, N, e.entry.url, e.entry.ref, e.entry.nth || 0, !!e.entry.joined), "the reveal found the underline");
        const flash = ed.d.querySelector(".wv-bl-flash");
        assert.isOk(flash && flash.firstElementChild, "a flash on screen");
        return { ed, flash, sc: ed.d.querySelector(".editor-core"), node: ed.d.querySelector(".primary-editor .underline") };
    };

    it("#89: a scroll during the fade leaves the flash fading", async function () {
        const { ed, flash, sc } = await revealUnderline();
        // What a box is drawn with: its own opacity times the layer's.
        const shown = () => {
            const b = flash.firstElementChild;
            if (!b || !flash.isConnected) return null;
            return Number(ed.iwin.getComputedStyle(b).opacity) * Number(ed.iwin.getComputedStyle(flash).opacity);
        };
        const fading = await wvT.waitFor(() => { const o = shown(); return o != null && o < 0.9 ? { o } : null; }, 5000, 20);
        assert.isOk(fading, "the flash began its fade (drawn at " + shown() + ")");
        assert.isAbove(sc.scrollHeight - sc.clientHeight - sc.scrollTop, 3, "room to scroll the note");
        sc.scrollTop += 3;
        await frames(ed.iwin, 3);
        const after = shown();
        assert.isOk(after != null, "the flash still on screen after the scroll");
        assert.isAtMost(after, fading.o + 0.02, "the flash goes on fading after the scroll (" + fading.o.toFixed(2) + " before, " + after.toFixed(2) + " after)");
    });

    // The text pushed down by a sheet (ProseMirror owns the note's DOM), the
    // scroller's anchoring off as on Zotero 10, whose Firefox did not keep
    // the scroll anchored when the note's image annotations got their size.
    const pushDown = (ed) => {
        const st = ed.d.createElement("style");
        st.textContent = ".editor-core { overflow-anchor: none !important; } .primary-editor { padding-top: 80px !important; }";
        ed.d.head.appendChild(st);
        return st;
    };

    it("#89: the revealed node stays where the reveal put it while the note's layout settles", async function () {
        const { ed, flash, sc, node } = await revealUnderline();
        const s0 = sc.scrollTop, t0 = node.getBoundingClientRect().top, f0 = flash.firstElementChild.getBoundingClientRect().top;
        const st = pushDown(ed);
        try {
            await frames(ed.iwin, 3);
            const t1 = node.getBoundingClientRect().top;
            assert.isAtMost(Math.abs(t1 - t0), 2, "the node kept its place (" + Math.round(t0) + " -> " + Math.round(t1) + ", scrollTop " + Math.round(s0) + " -> " + Math.round(sc.scrollTop) + ")");
            assert.isAbove(sc.scrollTop - s0, 40, "the note scrolled with the text that moved");
            const b = flash.firstElementChild;
            assert.isOk(flash.isConnected && b, "the flash still on screen");
            const f1 = b.getBoundingClientRect().top;
            assert.isAtMost(Math.abs((f1 - f0) - (t1 - t0)), 2, "the flash on the node (flash " + Math.round(f0) + " -> " + Math.round(f1) + ", node " + Math.round(t0) + " -> " + Math.round(t1) + ")");
        }
        finally {
            st.remove();
        }
    });

    it("#89: the flash follows its node when the note's layout moves it without a scroll", async function () {
        const { ed, flash, sc, node } = await revealUnderline();
        // The user takes over (a wheel turn): the reveal no longer holds the
        // node, the flash still has to stay on it.
        ed.d.dispatchEvent(new ed.iwin.Event("wheel"));
        const s0 = sc.scrollTop, t0 = node.getBoundingClientRect().top, f0 = flash.firstElementChild.getBoundingClientRect().top;
        const st = pushDown(ed);
        try {
            await frames(ed.iwin, 3);
            const t1 = node.getBoundingClientRect().top;
            assert.equal(sc.scrollTop, s0, "the note did not scroll");
            assert.isAbove(t1 - t0, 40, "the node moved down (" + Math.round(t0) + " -> " + Math.round(t1) + ")");
            const b = flash.firstElementChild;
            assert.isOk(flash.isConnected && b, "the flash still on screen");
            const f1 = b.getBoundingClientRect().top;
            assert.isAtMost(Math.abs((f1 - f0) - (t1 - t0)), 2, "the flash moved with the node (flash " + Math.round(f0) + " -> " + Math.round(f1) + ", node " + Math.round(t0) + " -> " + Math.round(t1) + ")");
        }
        finally {
            st.remove();
        }
    });

    // The hold corrects a layout shift only (MJT 2026-12-16 21:28): a scroll
    // no input event announced -- a scrollbar drag, an autoscroll, find, a
    // script, Zotero 11's scroll anchoring -- is never undone, and the hold
    // lets go for good.
    it("#89: a scroll during the hold with no input event is not undone", async function () {
        const { ed, flash, sc, node } = await revealUnderline();
        assert.isAbove(sc.scrollHeight - sc.clientHeight - sc.scrollTop, 60, "room to scroll the note");
        const s0 = sc.scrollTop;
        sc.scrollTop = s0 + 50;
        const s1 = sc.scrollTop;
        await frames(ed.iwin, 3);
        assert.isAtMost(Math.abs(sc.scrollTop - s1), 1, "the scroll stays (scrollTop " + Math.round(s0) + " -> " + Math.round(s1) + ", then " + Math.round(sc.scrollTop) + ")");
        const t0 = node.getBoundingClientRect().top, f0 = flash.firstElementChild.getBoundingClientRect().top;
        const st = pushDown(ed);
        try {
            await frames(ed.iwin, 3);
            const t1 = node.getBoundingClientRect().top;
            assert.isAtMost(Math.abs(sc.scrollTop - s1), 1, "the hold let go: a layout change after the scroll is not corrected (scrollTop " + Math.round(s1) + " -> " + Math.round(sc.scrollTop) + ")");
            const b = flash.firstElementChild;
            assert.isOk(flash.isConnected && b, "the flash still on screen");
            const f1 = b.getBoundingClientRect().top;
            assert.isAtMost(Math.abs((f1 - f0) - (t1 - t0)), 2, "the flash moved with the node (flash " + Math.round(f0) + " -> " + Math.round(f1) + ", node " + Math.round(t0) + " -> " + Math.round(t1) + ")");
        }
        finally {
            st.remove();
        }
    });

    // A plain-text address (no anchor) in a note the click opens: the range
    // sits in a text node, and Weavero's linkify decoration, installed a
    // moment after the note loads (note-editor.ts _wvInstallNoteLinkify),
    // makes ProseMirror draw that text again inside its span. The flash,
    // redrawn every frame, must stay on the address until its fade
    // (independent review of the #89 fix, 2026-12-16 22:21).
    it("#89: a plain-text address in a note the click opens keeps its flash until the fade", async function () {
        this.timeout(60000);
        const sel = "zotero://select/library/items/" + P5.key;
        const N3 = /** @type {any} */ (new Zotero.Item("note"));
        N3.libraryID = lib;
        N3.setNote('<div data-schema-version="9"><h1>' + NEEDLE + " plain</h1>" + filler(1, 40) + "<p>Plain " + sel + " here.</p>" + filler(41, 40) + "</div>");
        await N3.saveTx({ skipSelect: true });
        let tid = null;
        try {
            const src = await wvT.waitFor(() => wv._wvBlDirect(P5).find((s) => s.srcID === N3.id && s.url === sel) || null, 15000);
            assert.isOk(src, "the index holds N3's plain-text address");
            await wv._wvBlOpenSource(N3, src);
            const t0 = Date.now();
            tid = win.Zotero_Tabs.getTabIDByItemID(N3.id);
            assert.isOk(tid, "the note opened in a tab");
            const ne = /** @type {any} */ (win.document.getElementById(tid).querySelector("note-editor"));
            const iwin = ne && ne._editorInstance && ne._editorInstance._iframeWindow;
            assert.isOk(iwin, "its editor");
            const d = iwin.document;
            const flash = d.querySelector(".wv-bl-flash");
            assert.isOk(flash && flash.firstElementChild, "a flash on screen after the reveal");
            const addrTop = () => {
                const para = [...d.querySelectorAll(".primary-editor p")].find((p) => p.textContent.includes(sel));
                if (!para) return null;
                const tw = d.createTreeWalker(para, 4);
                let n;
                while ((n = tw.nextNode())) {
                    const i = String(n.nodeValue).indexOf(sel);
                    if (i < 0) continue;
                    const r = d.createRange();
                    r.setStart(n, i);
                    r.setEnd(n, i + sel.length);
                    const rc = r.getClientRects()[0];
                    return rc ? rc.top : null;
                }
                return null;
            };
            const rows = [];
            let linkAt = null;
            const linkedAtStart = !!d.querySelector(".primary-editor .wv-note-linkified");
            while (Date.now() - t0 < 1500 && flash.isConnected) {
                const t = Date.now() - t0;
                const linked = !!d.querySelector(".primary-editor .wv-note-linkified");
                if (linked && linkAt == null) linkAt = t;
                const b = flash.firstElementChild;
                rows.push({ t, n: flash.children.length, fl: b ? Math.round(b.getBoundingClientRect().top) : null, ad: addrTop() == null ? null : Math.round(addrTop()), linked });
                await frames(iwin, 1);
            }
            const line = "[wv89c] " + JSON.stringify({ linkedAtStart, linkAt, rows });
            try { Zotero.debug(line); } catch (e) {}
            try { if (typeof globalThis.debug === "function") globalThis.debug(line); } catch (e) {}
            const empty = rows.filter((r) => !r.n);
            const off = rows.filter((r) => r.n && r.ad != null && Math.abs(r.fl - (r.ad - 1)) > 3);
            assert.deepEqual(empty.map((r) => r.t), [], "the flash stays drawn until its fade (linkify drawn at " + linkAt + " ms, at the start: " + linkedAtStart + ", " + rows.length + " frames)");
            assert.deepEqual(off.map((r) => r.t + ": " + r.fl + " vs " + r.ad), [], "the flash stays on the address");
        }
        finally {
            if (tid) { try { win.Zotero_Tabs.close(tid); } catch (e) {} }
            await wvT.sleep(500);   // fixed-wait: let the editor's own save settle before the note goes
            await wvT.erase(N3);
        }
    });

    it("#89: a newer reveal replaces the flash, and a flash ends by itself", async function () {
        const { ed, flash } = await revealUnderline();
        const e = rowsOf().find((r) => r.entry.url === "annotation:" + H.key && r.entry.nth === 1);
        assert.isOk(e, "the second highlight's index row");
        assert.isTrue(await wv._wvBlRevealInNote(null, N, e.entry.url, e.entry.ref, 1, false), "the second reveal found the highlight");
        assert.lengthOf(ed.d.querySelectorAll(".wv-bl-flash"), 1, "one flash on screen");
        assert.isFalse(flash.isConnected, "the older flash removed");
        const gone = await wvT.waitFor(() => (ed.d.querySelector(".wv-bl-flash") ? null : true), 5000, 50);
        assert.isOk(gone, "the flash ends by itself");
    });
});
