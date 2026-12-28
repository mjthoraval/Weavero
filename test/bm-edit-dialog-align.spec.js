/* global describe, it, before, afterEach, assert, Zotero, Services, PathUtils, IOUtils, wvT */

// The Edit Bookmark window's fields: found by hand 2026-12-25 on 1.4.0-dev.27, the Title field stood 4 px to the right of
// its caption and of the Comment field. Measured in light and dark, with every field the window can have.
// With WV_TEST_OUT: pictures in <WV_TEST_OUT>/editdlg/<light|dark>-z<major>.png and the measures beside them.

describe("Weavero — the fields of the Edit Bookmark window are in line", function () {
    this.timeout(30000);
    const DARK = "ui.systemUsesDarkTheme";
    let wv, win, doc;
    const panel = () => doc.getElementById("wv-bm-editdlg-panel");

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_bmShowEditDialog");
        win = Zotero.getMainWindow(); doc = win.document;
    });
    afterEach(function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        panel()?.remove();
        doc.getElementById("wv-test-editdlg")?.remove();
    });

    /** An open panel is a window of its own, which drawSnapshot does not paint: a copy of its box in the main window. */
    async function picture(box, name, sizes) {
        let dir = "";
        try { if (Services.env.exists("WV_TEST_OUT")) dir = PathUtils.join(Services.env.get("WV_TEST_OUT"), "editdlg"); } catch (e) {}
        if (!dir) return;
        const copy = box.cloneNode(true), r0 = box.getBoundingClientRect();
        copy.id = "wv-test-editdlg";
        copy.setAttribute("style", "position:fixed;left:40px;top:80px;z-index:99999;width:" + r0.width + "px;box-sizing:border-box;");
        const from = box.querySelectorAll("input, textarea");
        copy.querySelectorAll("input, textarea").forEach((f, i) => { f.value = from[i].value; });
        doc.documentElement.appendChild(copy);
        await wvT.sleep(300); // fixed-wait: the theme's repaint
        const r = copy.getBoundingClientRect();
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left - 10, r.top - 10, r.width + 20, r.height + 20), 2, "white");
        const c = /** @type {any} */ (doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + ".png"), bytes);
        await IOUtils.writeUTF8(PathUtils.join(dir, name + ".json"), JSON.stringify(sizes, null, 1));
        copy.remove();
    }

    for (const dark of [0, 1]) {
        it("captions, Title, URL and Comment: the same left and right edges, " + (dark ? "dark" : "light"), async function () {
            Services.prefs.setIntPref(DARK, dark);
            assert.isOk(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), "fixture: the theme");
            wv._bmShowEditDialog(doc, win, { titleValue: "WV-TEST a bookmark", urlValue: "https://example.com/wv", commentValue: "WV-TEST a comment", onSave: async () => {} });
            assert.isOk(await wvT.waitFor(() => panel() && panel().state === "open", 5000, 20), "fixture: the window");
            const box = panel().querySelector(".wv-bm-editdlg"), b = box.getBoundingClientRect();
            const sizes = Array.from(box.querySelectorAll(".wv-bm-editdlg-caption, input, textarea")).map((el) => {
                const r = el.getBoundingClientRect();
                return { what: el.localName === "div" ? "caption " + el.textContent : el.localName, left: +(r.left - b.left).toFixed(2), right: +(b.right - r.right).toFixed(2), top: +(r.top - b.top).toFixed(2), height: +r.height.toFixed(2) };
            });
            await picture(box, (dark ? "dark" : "light") + "-z" + parseInt(Zotero.version, 10), sizes);
            assert.lengthOf(sizes, 6, "fixture: three captions, three fields");
            const said = JSON.stringify(sizes);
            for (const s of sizes) {
                assert.closeTo(s.left, sizes[0].left, 0.05, s.what + ", left edge: " + said);
                assert.closeTo(s.right, sizes[0].right, 0.05, s.what + ", right edge: " + said);
            }
        });
    }
});
