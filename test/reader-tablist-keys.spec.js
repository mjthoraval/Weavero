/* global describe, it, before, assert, Zotero */

// Issue #78, plan commit 10 (U4): the reader window's tab list moves its
// highlight with Arrow Up / Down, Home and End and opens the row with Enter.
// Its handler looked for `.row[data-wv-tab-id]`, an attribute only the strip's
// `.wv-window-tab` elements carry (reader.ts _wvWTBuildTabEl): since the list
// became the shared render's clone of the main window's menu, no row matched
// and every key did nothing. The rows it walks are now the shared render's
// rows that are shown.

describe("Weavero — reader window tab list: the arrow keys walk the shown rows", function () {
    let wv;

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvWTKbdRows");
        wvT.method("_wvWTEnsureTabListPanel");
    });

    it("the keyboard handler walks _wvWTKbdRows, never the strip's attribute", () => {
        const src = wvT.src("_wvWTEnsureTabListPanel");
        // The BUILT text: esbuild calls the local `list` `list2` once a module has a top-level `list`
        // (lib/people-grants.ts, 1.4.0-dev.161), and `rows` `rows2` (lib/people-epmc.ts, dev.177): wvT.code.
        assert.match(src, /\brows\d* = [^;]*\b_wvWTKbdRows\(list\d*\)/, "the handler takes its rows from the shared rule");
        assert.notInclude(src, "data-wv-tab-id", "no row of the list carries the strip's attribute");
    });

    it("wvT.code finds a piece of code whatever number the build gave its locals, and nothing else", () => {
        const c = wvT.code;
        assert.match("this.f(rp2, view)", c("this.f(rp, view)"));
        assert.match("x.v = { keep: keep2, len }", c("x.v = { keep, len }"));
        assert.match('wvWrap3(rp, "getRow")', c('wvWrap(rp, "getRow")'));
        assert.notMatch('wrap(rp, "getRow2")', c('wrap(rp, "getRow")'), "a word in quotes stays as it is");
        assert.notMatch("w2.setTimeout5(", c("w.setTimeout("), "a member's name too");
        assert.notMatch("this.f(rq, view)", c("this.f(rp, view)"));
        assert.lengthOf("abort(); abort2(1)".match(c("abort(", "g")), 2);
    });

    it("every kind of row the shared render draws, shown, in order; hidden ones skipped", () => {
        const doc = Zotero.getMainWindow().document;
        const el = (cls, attrs, text) => {
            const e = doc.createElement("div");
            e.className = cls;
            for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
            if (text) e.textContent = text;
            return e;
        };
        const list = el("", { id: "wv-wtl-list" });
        // This window's tab, a library home row, another window's tab.
        list.appendChild(el("row", { "data-tab-id": "t1" }, "Tab one"));
        list.appendChild(el("row", { "data-wv-home": "true" }, "My Library"));
        list.appendChild(el("row", { "data-wv-library": "1", "data-wv-itemid": "5" }, "Other window tab"));
        // Hidden by the search or the funnel, by a live group, by the attribute.
        list.appendChild(el("row wv-tabs-menu-row-hidden", { "data-wv-library": "1" }, "Filtered out"));
        list.appendChild(el("row wv-tgrow-hidden", { "data-tab-id": "t2" }, "Folded group member"));
        const attrHidden = el("row", { "data-tab-id": "t3" }, "Hidden attribute");
        attrHidden.hidden = true;
        list.appendChild(attrHidden);
        // A scope the filter hid, and a collapsed window: only its header row shows.
        const gone = el("wv-sessscope wv-tabs-menu-scope-hidden");
        gone.appendChild(el("row", { "data-wv-library": "1" }, "In a hidden scope"));
        list.appendChild(gone);
        const collapsed = el("wv-winscope wv-win-collapsed");
        collapsed.appendChild(el("row", { "data-wv-home": "true" }, "Collapsed window header"));
        const body = el("wv-win-body");
        body.appendChild(el("row", { "data-wv-library": "1" }, "Under a collapsed window"));
        collapsed.appendChild(body);
        collapsed.appendChild(el("row", { "data-wv-library": "1" }, "Collapsed window row"));
        list.appendChild(collapsed);
        // A stored session's record, shown.
        const sess = el("wv-sessscope");
        sess.appendChild(el("row", { "data-wv-library": "2", "data-wv-itemid": "9" }, "Session record"));
        list.appendChild(sess);
        // A strip tab is not a row of the list.
        list.appendChild(el("wv-window-tab", { "data-wv-tab-id": "t9" }, "Strip tab"));

        const got = wv._wvWTKbdRows(list).map((r) => r.textContent);
        assert.deepEqual(got, ["Tab one", "My Library", "Other window tab", "Collapsed window header", "Session record"]);
        assert.deepEqual(wv._wvWTKbdRows(null), []);
    });
});
