/* global describe, it, before, after, assert, Zotero, Services, wvT, PathUtils, IOUtils */

// The annotations under each work of a researcher's Publications (annrows140, MJT 2026-12-22 13:34, layout W1): a twisty
// and a count on a work whose files have some, its annotations as rows under it, one of them whole in the pane at the
// right, found by the table's search, opened in the reader. Read only. Made-up names; the items go with the file.

describe("Weavero — Researchers: a publication's annotations under it", function () {
    this.timeout(120000);
    let wv, win, doc, rec, anns = [], size, orig, group;
    // The file that holds each annotation: its row comes first (attrows140).
    const up = (a) => a.parentItemID;
    const made = [], opened = [];
    const DARK = "ui.systemUsesDarkTheme";
    const N = 400;
    const W = (i) => "W8815000" + String(i).padStart(3, "0");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const probe = () => wv._wvPeopleWtProbe(win);
    const lines = () => (probe() || { lines: [] }).lines;
    const table = () => q(".wv-pp-wtable");
    const rowAt = (i) => doc.getElementById("wv-pp-wtbl-row-" + i);
    const rowOf = (key) => rowAt(lines().indexOf(key));
    const ip = () => q(".wv-pp-ip");
    const until = (fn, what) => wvT.waitFor(() => (fn() ? true : null), 8000, 30).then((v) => assert.isOk(v, typeof what === "function" ? what() : what));
    const mouse = (el, type, o = {}) => el.dispatchEvent(new win.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, view: win }, o)));
    // The page draws itself again when the library's list of papers is read again, and its rows are away meanwhile: wait for the row.
    const shown = (k) => until(() => rowOf(k), "the row of " + k);
    const select = async (key) => { await shown(key); const e = rowOf(key); mouse(e, "mousedown"); mouse(e, "mouseup"); };
    const key = (k, o = {}) => table().querySelector(".virtualized-table").dispatchEvent(new win.KeyboardEvent("keydown", Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
    const twisty = (k) => rowOf(k).querySelector(".wv-pp-wtw");
    const press = async (k) => { await shown(k); const t = twisty(k); mouse(t, "mousedown"); mouse(t, "mouseup"); };
    const search = (s) => { const e = q("[data-wv-pp-wsearch]"); e.value = s; e.dispatchEvent(new win.Event("input", { bubbles: true })); };
    const outDir = () => { try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "annrows") : ""; } catch (e) { return ""; } };

    async function png(name) {
        const dir = outDir();
        if (!dir) return;
        const r = q(".wv-pp-bpane").getBoundingClientRect();
        const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 520)), 1, "white");
        const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = bmp.width; c.height = bmp.height;
        c.getContext("2d").drawImage(bmp, 0, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, name + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), bytes);
    }

    async function file(parent, title) {
        const dir = PathUtils.join(PathUtils.tempDir, "wv-ar-" + parent.id + "-" + title.length);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const path = PathUtils.join(dir, title + ".pdf");
        await IOUtils.writeUTF8(path, wvT.minimalPDFBytes());
        const att = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(path), parentItemID: parent.id });
        att.attachmentContentType = "application/pdf";
        att.setField("title", title);
        await att.saveTx();
        return att;
    }
    async function annot(att, type, text, comment, sort, color, page) {
        const a = new Zotero.Item("annotation");
        a.libraryID = att.libraryID; a.parentID = att.id;
        a.annotationType = type;
        if (text) a.annotationText = text;
        if (comment) a.annotationComment = comment;
        a.annotationColor = color; a.annotationPageLabel = page;
        a.annotationSortIndex = "0000" + sort + "|000001|00000";
        a.annotationPosition = JSON.stringify(type === "ink" ? { pageIndex: 0, width: 1, paths: [[10, 10, 20, 20]] } : { pageIndex: 0, rects: [[10, 10, 60, 20]] });
        await a.saveTx();
        return a;
    }

    before(async function () {
        anns.length = made.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvPaToggle", "_wvPaPane", "_wvPaChanged", "_wvPeopleWtProbe", "_wvPeopleWtSortSet", "_openAnnotationInReader"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document;
        size = [win.outerWidth, win.outerHeight];
        win.resizeTo(1500, 1100);
        Services.prefs.clearUserPref("extensions.zotero.weavero.people.workColumns");
        for (let i = 1; i <= 3; i++) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = Zotero.Libraries.userLibraryID;
            it.setField("title", "WV-TEST ar work " + i);
            it.setField("DOI", "10.5555/wv-ar-" + i);
            it.setField("date", String(2030 - i));
            it.setCreators([{ creatorType: "author", lastName: "Marker", firstName: "Mina" }]);
            await it.saveTx();
            made.push(it);
        }
        const one = await file(made[0], "Main text"), two = await file(made[0], "Supplement");
        // Saved out of reading order.
        anns.push(await annot(one, "note", "", "check this https://example.org/lamella later", "3", "#5fb236", "12"));
        anns.push(await annot(one, "highlight", "The lamella rises before the bubble closes", "", "1", "#ffd400", "3"));
        anns.push(await annot(one, "underline", "thickness of the film", "compare with figure two", "2", "#2ea8e5", "7"));
        anns.push(await annot(two, "ink", "", "", "1", "#a28ae5", "1"));
        anns.push(await annot(await file(made[1], "Only file"), "highlight", "A second paper's words", "zebra remark", "1", "#ff6666", "5"));
        // One paper in My Library and in a group (made up, local), an annotation on each copy.
        const gid = 990140001;
        assert.isNotOk(Zotero.Groups.getLibraryIDFromGroupID(gid), "no group " + gid + " in the throwaway profile");
        group = new Zotero.Group();
        Object.assign(group, { id: gid, name: "wv-annrows-group", description: "", editable: true, filesEditable: true, version: 1, archived: false });
        await group.saveTx();
        for (const lib of [Zotero.Libraries.userLibraryID, group.libraryID]) {
            const it = new Zotero.Item("journalArticle");
            it.libraryID = lib;
            it.setField("title", "WV-TEST ar work 4"); it.setField("DOI", "10.5555/wv-ar-4"); it.setField("date", "2016");
            it.setCreators([{ creatorType: "author", lastName: "Marker", firstName: "Mina" }]);
            await it.saveTx();
            made.push(it);
            anns.push(await annot(await file(it, "Copy"), "highlight", "heliotrope", lib === group.libraryID ? "the group's" : "mine", "1", "#ffd400", "2"));
        }
        if (wv._wvRefsIx) {
            await wvT.waitFor(() => (wv._wvRefsFlushT || (wv._wvRefsPending && wv._wvRefsPending.size) ? true : null), 3000, 20);
            await wv._wvRefsFlush();
        }
        rec = await wv._wvPeopleCreate("Marker", "Mina");
        rec.check = false;
        await wv._wvPeopleSave([rec]);
        const works = [];
        for (let i = 1; i <= N; i++) works.push({ id: W(i), doi: "10.5555/wv-ar-" + i, title: "WV-TEST ar work " + i, year: i <= 3 ? 2030 - i : 2020 - (i % 40), venue: "Journal of Examples", authors: ["Mina Marker"], nAuthors: 1, type: "journalArticle", volume: "", issue: "", pages: "", cited: i });
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-20T16:40:00.000Z", raw: {}, works, worksCount: N });
        await wv._wvPeopleLibIndexBuild();
        orig = Object.getOwnPropertyDescriptor(wv, "_openAnnotationInReader");
        wv._openAnnotationInReader = async (it) => { opened.push(it.id); return true; };
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        // The items saved above have the library index read again 2 s later, and the page drawn again with it: the table is
        // away for that moment. At rest first, as the other specs of this page.
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale && !wv._wvPpRenderPending ? true : null), 20000, 50), "the library index settled");
        await until(() => lines().length === N && rowAt(0) && twisty(W(1)), "their page, every publication");
    });

    after(async function () {
        try { if (orig) Object.defineProperty(wv, "_openAnnotationInReader", orig); else delete wv._openAnnotationInReader; } catch (e) {}
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { if (group) await group.eraseTx(); } catch (e) {}
        try { win.resizeTo(size[0], size[1]); } catch (e) {}
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("a work with annotations has a twisty and its count, one without has neither; the titles stay aligned with their header", async function () {
        assert.isOk(twisty(W(1)).firstChild, "a twisty");
        assert.strictEqual(rowOf(W(1)).querySelector("[data-wv-pp-wannots]").textContent, "4");
        assert.strictEqual(rowOf(W(2)).querySelector("[data-wv-pp-wannots]").textContent, "1");
        assert.isNull(twisty(W(3)).firstChild, "the room alone");
        assert.isNull(rowOf(W(3)).querySelector("[data-wv-pp-wannots]"), "no zero");
        const text = (e) => { const r = doc.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().left; };
        const head = text(table().querySelector(".virtualized-table-header .cell.title .label"));
        for (const k of [1, 3]) assert.approximately(text(rowOf(W(k)).querySelector(".wv-pp-wtitle")), head, 0.5, "work " + k);
        const t = twisty(W(1)).firstChild.getBoundingClientRect(), r = rowOf(W(1)).getBoundingClientRect();
        assert.approximately((t.top + t.bottom) / 2, (r.top + r.bottom) / 2, 0.5, "the twisty on the row's middle");
        assert.strictEqual(rowOf(W(1)).getAttribute("aria-expanded"), "false");
        assert.isFalse(rowOf(W(3)).hasAttribute("aria-expanded"));
        const mk = rowOf(W(1)).querySelector(".wv-pp-wmark").getBoundingClientRect();
        assert.isAbove(mk.left, twisty(W(1)).getBoundingClientRect().right - 0.5, "the arrow first, then the circle");
    });

    // MJT 2026-12-26, dev.348: "The expand arrows should always stay to the left, same as in the library tab". Zotero's are in
    // the row's first cell, whatever its column (virtualized-table.jsx _addIndentAndTwisty).
    it("the arrows stay at the row's start whichever column is first, moved, hidden, narrow or right to left; every title stays over its cells", async function () {
        const T = "weavero.people.workColumns", REST = ["lib", "title", "authors", "year", "venue", "cited", "attach", "annots", "volume", "pages", "issue"];
        const R = (e) => e.getBoundingClientRect(), mid = (e) => R(e).left + R(e).width / 2;
        const text = (e) => { const g = doc.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        const frame = () => new Promise((r) => win.requestAnimationFrame(() => win.requestAnimationFrame(() => r(undefined))));
        const file1 = up(anns[1]), DAR = "ui.systemUsesDarkTheme";
        const head = (k) => table().querySelector(".virtualized-table-header .cell." + k);
        const check = (what, first, rtl = false) => {
            const from = (e, r) => (rtl ? R(r).right - R(e).right : R(e).left - R(r).left), edge = rtl ? "right" : "left";
            const wrong = [], near = (x, y, w) => { if (!(Math.abs(x - y) <= 0.5)) wrong.push(w + ": " + Math.round(x * 100) / 100 + ", not " + Math.round(y * 100) / 100); };
            for (const k of [W(1), W(3)]) {
                const r = rowOf(k), c = r.querySelector(".cell");
                if (c.getAttribute("data-wv-pp-col") !== first) wrong.push("first: " + c.getAttribute("data-wv-pp-col"));
                if (r.querySelectorAll(".wv-pp-wtw").length !== 1 || twisty(k) !== c.firstChild) wrong.push("one room, in the first cell");
                near(from(twisty(k), r), 0, "the arrow's room at the row's start");
                near(R(twisty(k)).width, 16, "its width");
                for (const cell of r.querySelectorAll(".cell")) {
                    const col = cell.getAttribute("data-wv-pp-col");
                    near(R(cell)[edge], R(head(col))[edge], col + " under its title");
                    near(R(cell).width, R(head(col)).width, col + " as wide as its title");
                }
                near(text(r.querySelector(".wv-pp-wtitle"))[edge], text(head("title").querySelector(".label"))[edge], "the word Title over the titles");
                if (r.querySelector(".wv-pp-wmark") && head("lib")) near(mid(r.querySelector(".wv-pp-wmark")), mid(head("lib").querySelector(".wv-pp-wthmark")), "the ring over the circles");
                const n = r.querySelector("[data-wv-pp-wannots]");
                if (n && head("annots")) near(mid(n), mid(head("annots").querySelector(".wv-pp-wthannots")), "the count under its picture");
                const at = r.querySelector(".attachment-type");
                if (k === W(1) && !at) wrong.push("no attachment's icon");
                if (at && head("attach")) near(mid(at), mid(head("attach").querySelector(".wv-pp-wthattach")), "the clip over the icons");
                if (first === "year") near(text(r.querySelector(".wv-pp-wyear"))[edge], text(head("year").querySelector(".label"))[edge], "the year under its title");
            }
            const f = rowOf(file1), icon = (r) => (rtl ? R(rowOf(W(1))).right - R(r.querySelector(".wv-pp-wicon")).right : R(r.querySelector(".wv-pp-wicon")).left - R(rowOf(W(1))).left);
            near(from(twisty(file1), f), 16, "its file's arrow one step in");
            if (first === "lib" || first === "title") near(icon(f), icon(rowOf(W(1))) + 16, "its file's icon one step in from its own");
            assert.deepEqual(wrong, [], what);
        };
        const order = async (list, hide = []) => {
            const o = { v: 3 };
            [...list, ...REST.filter((k) => !list.includes(k))].forEach((k, i) => { o[k] = { ordinal: i }; if (hide.includes(k)) o[k].shown = false; });
            Zotero.Prefs.set(T, JSON.stringify(o));
            wv._wvPeopleWtRebuild(win);
            // The titles and the rows are drawn one after the other: both in the new order, and the same columns.
            const heads = () => Array.from(table().querySelectorAll(".virtualized-table-header .cell .label")).map((l) => REST.find((k) => l.classList.contains(k))).filter(Boolean).join();
            const cells = () => (rowOf(W(1)) && rowOf(W(3)) && rowOf(file1) ? Array.from(rowOf(W(1)).querySelectorAll(".cell")).map((c) => c.getAttribute("data-wv-pp-col")).join() : "no row");
            await until(() => heads() === cells() && heads().split(",")[0] === list[0] && !hide.some((k) => heads().split(",").includes(k)), () => "first " + list[0] + ", without " + hide.join() + ": titles " + heads() + "; cells " + cells());
            await frame();
        };
        const pictures = async (name) => {
            if (!outDir()) return;
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DAR, dark);
                await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50);
                await wvT.sleep(300);   // fixed-wait: the theme's repaint.
                await png("arrow-" + name + (dark ? "-dark" : "-light"));
            }
            Services.prefs.clearUserPref(DAR);
        };
        // The page's lower part whole: in a low window the third paper has no row once the first is open (GitHub's Mac, 2026-12-28).
        wvT.method("_wvPeoplePsplitSet");
        wv._wvPeoplePsplitSet(win, "max");
        await press(W(1));
        await until(() => lines().includes(file1) && rowOf(file1) && rowOf(W(3)), "a paper open");
        // Drawn once the file was looked for on the disk: after the row.
        await until(() => rowOf(W(1)).querySelector(".attachment-type"), "the attachment's icon");
        const box = table();
        try {
            check("the default columns", "lib");
            await pictures("default");
            box.style.width = "320px";
            await frame();
            check("320 px", "lib");
            await pictures("narrow");
            box.style.width = "";
            await frame();
            const vt = box.querySelector(".virtualized-table[dir]");
            vt.setAttribute("dir", "rtl"); box.style.direction = "rtl";
            await frame();
            check("right to left", "lib", true);
            vt.setAttribute("dir", "ltr"); box.style.direction = "";
            await order(["title", "lib"]);
            check("the title first", "title");
            await pictures("title-first");
            for (const k of ["year", "authors", "cited", "annots", "attach"]) {
                await order([k]);
                try { check(k + " first", k); } catch (e) { throw new Error(k + " first: " + e); }
            }
            await order(["title"], ["lib"]);
            check("the circles hidden", "title");
            // Its arrow works there: a press closes it, Right opens it.
            await press(W(1));
            await until(() => lines().length === N, "closed by its arrow");
            await select(W(1));
            key("ArrowRight");
            await until(() => lines().includes(file1), "opened by Right");
        }
        finally {
            try { Services.prefs.clearUserPref(DAR); } catch (e) {}
            wv._wvPeoplePsplitSet(win, "");
            box.style.width = ""; box.style.direction = "";
            const vt = box.querySelector(".virtualized-table[dir='rtl']");
            if (vt) vt.setAttribute("dir", "ltr");
            Zotero.Prefs.clear(T);
            wv._wvPeopleWtRebuild(win);
            await until(() => rowOf(W(1)) && rowOf(W(1)).querySelector(".cell").getAttribute("data-wv-pp-col") === "lib", "the default columns again");
            if (lines().length !== N) await press(W(1));
            await until(() => lines().length === N, "closed");
            key("Escape");
        }
    });

    it("the twisty opens it: its annotations in reading order, file by file, each with its icon, words and page; again closes it", async function () {
        await press(W(1));
        const want = [W(1), up(anns[1]), anns[1].id, anns[2].id, anns[0].id, up(anns[3]), anns[3].id, W(2)];
        await until(() => lines().length === N + 6, "two files and four annotations more");
        assert.deepEqual(lines().slice(0, 8), want);
        await until(() => rowOf(anns[1].id), "drawn");
        const words = (a) => Array.from(rowOf(a.id).querySelectorAll(".cell:not(.wv-pp-wannlead)")).map((c) => c.textContent);
        assert.deepEqual(words(anns[1]), ["“The lamella rises before the bubble closes”", "p. 3"]);
        assert.deepEqual(words(anns[2]), ["“thickness of the film”", "compare with figure two", "p. 7"]);
        assert.deepEqual(words(anns[0]), ["check this https://example.org/lamella later", "p. 12"]);
        assert.lengthOf(words(anns[3]), 2, "an ink one says what it is");
        assert.isNotEmpty(words(anns[3])[0]);
        const icon = (a) => rowOf(a.id).querySelector(".wv-pp-wannicon");
        assert.include(icon(anns[1]).getAttribute("src"), "annotate-highlight.svg");
        assert.strictEqual(win.getComputedStyle(icon(anns[1])).fill, "rgb(255, 212, 0)");
        const lead = rowOf(up(anns[1])).querySelector(".wv-pp-wicon").getBoundingClientRect().right;
        assert.isAbove(icon(anns[1]).getBoundingClientRect().left, lead - 0.5, "a step in from its file's icon");
        assert.strictEqual(rowOf(W(1)).getAttribute("aria-expanded"), "true");
        assert.strictEqual(rowOf(anns[1].id).getAttribute("aria-level"), "3");
        await press(W(1));
        await until(() => lines().length === N, "closed");
    });

    it("the arrows: Right opens, again goes to the first; Left goes to the work, again closes; + and - do all", async function () {
        await select(W(1));
        key("ArrowRight");
        await until(() => lines().length === N + 6, "Right opens");
        // The table takes one move a frame (virtualized-table.jsx oncePerAnimationFrame): each is waited for.
        key("ArrowRight");
        await until(() => ip().getAttribute("data-wv-pp-ip") === "kid", "Right: its first file");
        key("ArrowRight");
        await until(() => ip().getAttribute("data-wv-pp-ip-ann") === String(anns[1].id), "Right: its first annotation");
        key("ArrowLeft");
        await until(() => ip().getAttribute("data-wv-pp-ip") === "kid", "Left: its file");
        const n = lines().length;
        key("ArrowLeft");
        await until(() => lines().length < n, "Left: the file closed");
        key("ArrowLeft");
        await until(() => ip().getAttribute("data-wv-pp-ip-work") === W(1), "Left: its work");
        key("ArrowLeft");
        await until(() => lines().length === N, "Left closes");
        key("+");
        await until(() => lines().length === N + 7 + 5, "+ opens every work's");
        key("-");
        await until(() => lines().length === N, "- closes them");
    });

    it("an annotation selected shows whole in the pane; closing its work selects the work", async function () {
        await press(W(1));
        await until(() => rowOf(anns[0].id), "open");
        await select(anns[0].id);
        await until(() => ip().getAttribute("data-wv-pp-ip-ann") === String(anns[0].id), "the pane");
        const link = ip().querySelector(".wv-pp-ip-annnote .wv-url-span");
        assert.isOk(link, "its link is one");
        assert.strictEqual(link.textContent, "https://example.org/lamella");
        await until(() => ip().querySelector("[data-wv-pp-ip-annfact='date']"), "its date");
        assert.strictEqual(ip().querySelector("[data-wv-pp-ip-annfact='file']").textContent, "Main text", "the file's name: the work has two");
        assert.isNull(ip().querySelector("[data-wv-pp-ip-annfact='library']"), "one library: not named");
        await press(W(1));
        await until(() => ip().getAttribute("data-wv-pp-ip-work") === W(1), "its work's pane");
        await press(W(2));
        await until(() => rowOf(anns[4].id), "the second work open");
        await select(anns[4].id);
        await until(() => ip().querySelector("[data-wv-pp-ip-annfact='date']") && ip().getAttribute("data-wv-pp-ip-ann") === String(anns[4].id), "its pane");
        assert.isNull(ip().querySelector("[data-wv-pp-ip-annfact='file']"), "one file: not named");
        await press(W(2));
        await until(() => lines().length === N, "closed");
    });

    it("a double-click, Enter and the pane's button open the file at the annotation", async function () {
        await press(W(1));
        await until(() => rowOf(anns[2].id), "open");
        opened.length = 0;
        await select(anns[2].id);
        await until(() => ip().getAttribute("data-wv-pp-ip-ann") === String(anns[2].id), "selected");
        ip().querySelector("[data-wv-pp-ip-act='ann-open']").click();
        await until(() => opened.length === 1, "the button");
        key("Enter");
        await until(() => opened.length === 2, "Enter");
        mouse(rowOf(anns[2].id), "dblclick");
        await until(() => opened.length === 3, "a double-click");
        assert.deepEqual([...new Set(opened)], [anns[2].id]);
        await press(W(1));
        await until(() => lines().length === N, "closed");
    });

    it("the search finds an annotation's words: its work stays and opens on the match; cleared, it closes again", async function () {
        search("zebra");
        await until(() => lines().length === 3, "the work, its file and its match");
        assert.deepEqual(lines(), [W(2), up(anns[4]), anns[4].id]);
        search("lamella");
        await until(() => lines().length === 5, "two matches of four, the other file closed");
        assert.deepEqual(lines(), [W(1), up(anns[1]), anns[1].id, anns[0].id, up(anns[3])]);
        await press(W(1));
        await until(() => lines().length === 1, "closed by hand while the search holds it");
        search("");
        await until(() => lines().length === N, "everything back, closed");
    });

    it("a work in two libraries: both copies' files and annotations, each file with its library's name", async function () {
        search("heliotrope");
        const [mine, theirs] = [anns[5], anns[6]];
        await until(() => lines().length === 5 && rowOf(theirs.id), "the work and both");
        assert.sameMembers(lines().slice(1), [up(mine), mine.id, up(theirs), theirs.id]);
        assert.include(rowOf(up(theirs)).textContent, "wv-annrows-group");
        assert.include(rowOf(up(mine)).textContent, Zotero.Libraries.getName(Zotero.Libraries.userLibraryID));
        await select(theirs.id);
        await until(() => ip().getAttribute("data-wv-pp-ip-ann") === String(theirs.id) && ip().querySelector("[data-wv-pp-ip-annfact='library']"), "the pane");
        assert.include(ip().querySelector("[data-wv-pp-ip-annfact='library']").textContent, "wv-annrows-group");
        search("");
        await until(() => lines().length === N, "everything back");
    });

    it("the count's tooltip says what it counts", async function () {
        const n = rowOf(W(1)).querySelector("[data-wv-pp-wannots]");
        mouse(n, "mouseover");
        assert.strictEqual(n.getAttribute("title"), "4 annotations");
    });

    it("the Publications in a window of their own: the twisty opens there too", async function () {
        const w = wv._wvPpPopOpen(win);
        const pl = () => { const p = wv._wvPeopleWtProbe(w); return p ? p.lines : []; };
        const row = (k) => w.document.getElementById("wv-pp-wtbl-row-" + pl().indexOf(k));
        const hit = () => { const t = row(W(2)).querySelector(".wv-pp-wtw"); for (const type of ["mousedown", "mouseup"]) t.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, view: w })); };
        try {
            await until(() => pl().length === N && row(W(2)) && row(W(2)).querySelector(".wv-pp-wtw"), "its table");
            hit();
            await until(() => pl().length === N + 2 && row(anns[4].id), "open");
            assert.include(row(anns[4].id).textContent, "zebra remark");
            hit();
            await until(() => pl().length === N, "closed");
        }
        finally { w.close(); }
        await until(() => !wv._wvPpPopOf(win) && lines().length === N, "back on the page");
    });

    it("the count sorts; the column is Annotations in the menu", async function () {
        wv._wvPeopleWtSortSet(win, "annots", -1);
        await until(() => lines()[0] === W(1) && lines()[1] === W(4) && lines()[2] === W(2), "the most first");
        wv._wvPeopleWtSortSet(win, "annots", 1);
        await until(() => lines()[0] === W(2) && lines()[1] === W(4) && lines()[2] === W(1), "the fewest first, none last");
        wv._wvPeopleWtSortSet(win, "year", -1);
        await until(() => lines()[0] === W(1), "by year again");
        const pop = wv._wvPeopleWtColMenu(win, null, 200, 200);
        try { assert.strictEqual(pop.querySelector("[data-wv-pp-wcolmenu='annots']").getAttribute("label"), "Annotations"); }
        finally { pop.hidePopup(); }
    });

    it("an annotation added, changed or deleted shows by itself, in an open work too", async function () {
        await press(W(2));
        await until(() => lines().length === N + 2, "open");
        const att = Zotero.Items.get(anns[4].parentItemID);
        const a = await annot(att, "highlight", "added later", "", "2", "#ffd400", "6");
        await until(() => lines().includes(a.id) && rowOf(W(2)).querySelector("[data-wv-pp-wannots]").textContent === "2", "added");
        a.annotationText = "changed later"; await a.saveTx();
        await until(() => rowOf(a.id) && /changed later/.test(rowOf(a.id).textContent), "changed");
        const id = a.id;
        await a.eraseTx();
        await until(() => !lines().includes(/** @type {any} */ (id)) && rowOf(W(2)).querySelector("[data-wv-pp-wannots]").textContent === "1", "deleted");
        await press(W(2));
        await until(() => lines().length === N, "closed");
    });

    it("an annotation added or changed leaves the library index alone; the paper changed reads it again", async function () {
        await until(() => !wv._wvPpLibT && !wv._wvPpLibBuilding, "at rest");
        wv._wvPpLibStale = false;
        const a = await annot(Zotero.Items.get(anns[4].parentItemID), "highlight", "quiet", "", "3", "#ffd400", "8");
        a.annotationComment = "still quiet"; await a.saveTx();
        try {
            await until(() => rowOf(W(2)).querySelector("[data-wv-pp-wannots]").textContent === "2", "the list follows");
            assert.isFalse(!!wv._wvPpLibStale, "the index stays");
            made[2].setField("title", "WV-TEST ar work 3"); made[2].setField("extra", "x"); await made[2].saveTx();
            assert.isTrue(!!wv._wvPpLibStale || !!wv._wvPpLibT, "a paper's change marks it");
        }
        finally { await a.eraseTx(); }
        await until(() => rowOf(W(2)).querySelector("[data-wv-pp-wannots]").textContent === "1", "back");
    });

    it("the count for 400 works is one short query", async function () {
        const ids = made.map((x) => x.id);
        for (let i = 0; i < 400; i++) ids.push(900000 + i);
        const t0 = Date.now();
        for (let i = 0; i < 10; i++) await wv._wvPeopleWorksChildren(ids);
        const ms = (Date.now() - t0) / 10;
        Zotero.debug("[Weavero] annrows: the count of 400 works takes " + ms + " ms");
        assert.isBelow(ms, 100);
    });

    it("a file and an annotation have the pane's frame: their parts one under the other, scrolled when too long, and its collapse button (notetwice141)", async function () {
        await press(W(1));
        await until(() => rowOf(anns[0].id), "open");
        const R = (el) => el.getBoundingClientRect(), seen = (el) => !!el && el.getClientRects().length > 0;
        const toggle = () => ip().querySelector("[data-wv-pp-ip-act='toggle-pane']"), main = () => ip().querySelector(":scope > .wv-pp-ip-main");
        const icons = () => Array.from(ip().querySelectorAll(".wv-pp-ip-nav > [data-wv-ip-nav]")).filter(seen);
        try {
            // Zotero's beside a file, a note, annotations in the library: the first at work, the others off.
            const Z = doc.getElementById("zotero-view-item-sidenav"), theirs = () => Array.from(Z.querySelectorAll(".btn[data-pane]")).filter((b) => !b.parentElement.hidden);
            await win.ZoteroPane.selectItem(up(anns[0]));
            await until(() => theirs().some((b) => b.dataset.pane === "attachment-info" && !b.hasAttribute("disabled")), "Zotero's icons beside a file work");
            await win.ZoteroPane.selectItem(anns[0].id);
            await until(() => doc.getElementById("zotero-item-pane").mode === "annotations" && theirs().length && theirs().every((b) => b.hasAttribute("disabled")), "greyed beside an annotation");
            wv._wvPeopleTabOpen(win, {});
            await until(() => rowOf(anns[0].id) && seen(ip()), "the page again");
            for (const [k, parts, there] of [[up(anns[0]), () => main().querySelectorAll(".wv-pp-ip-zot > :not([hidden])"), () => main() && seen(main().querySelector("attachment-box"))],
                [anns[0].id, () => main().children, () => main() && main().querySelector("[data-wv-pp-ip-annfact='date']")]]) {
                await select(k);
                await until(there, "its pane");
                // The page just opened is drawn once more when all is read, and the pane with it: at rest first.
                let kept = null, since = 0;
                await until(() => {
                    if (kept !== main()) { kept = main(); since = Date.now(); }
                    return Date.now() - since > 1200 && there();
                }, "at rest");
                await wvT.sleep(300);   // fixed-wait: Zotero's sections draw themselves.
                let last = 0;
                const shown = Array.from(parts()).filter((c) => R(c).height > 0);
                assert.isAtLeast(shown.length, 3, "its parts");
                for (const c of shown) {
                    assert.isAtLeast(R(c).top, last - 0.5, k + ": under the one before");
                    assert.isAtLeast(R(c).left, R(main()).left - 0.5);
                    assert.isAtMost(R(c).right, R(main()).right + 0.5, k + ": in the pane's width");
                    last = R(c).bottom;
                }
                assert.strictEqual(win.getComputedStyle(main()).overflowY, "auto", "all of it can be reached");
                assert.isAtMost(R(main()).bottom, R(ip()).bottom + 0.5);
                assert.isTrue(seen(toggle()), "the button");
                assert.isAtLeast(R(toggle()).left, R(main()).right - 0.5, "beside it");
                if (k === anns[0].id) assert.isTrue(icons().length > 0 && icons().every((b) => b.hasAttribute("disabled")), "greyed");
                else {
                    assert.deepEqual(icons().map((b) => b.getAttribute("data-wv-ip-nav")), ["attachment-info", "tags", "related"]);
                    for (const b of icons().reverse()) {
                        assert.isFalse(b.hasAttribute("disabled"));
                        assert.isAbove(b.getAttribute("title").length, 0, "its name");
                        b.click();
                        const el = main().querySelector(".wv-pp-ip-zot > [data-pane='" + b.getAttribute("data-wv-ip-nav") + "']");
                        const at = () => Math.abs(R(el).top - R(main()).top) < 2;
                        await until(at, b.getAttribute("title") + " at the top");
                    }
                }
                toggle().click();
                await until(() => !seen(main()) && seen(toggle()) && R(ip()).width < 45, "collapsed to the icons");
                // An icon at work opens the pane too; one that is off does nothing.
                (k === anns[0].id ? toggle() : icons()[1]).click();
                await until(() => seen(main()) && R(ip()).width > 200, "open again");
            }
        }
        finally { wv._wvPpIfShut(win, false); Zotero.Prefs.clear("weavero.people.ipaneShut"); }
        await press(W(1));
        await until(() => lines().length === N, "closed");
    });

    if (outDir()) it("pictures", async function () {
        for (const [theme, dark] of [["light", 0], ["dark", 1]]) {
            Services.prefs.setIntPref(DARK, Number(dark));
            for (const w of [1500, 1000]) {
                win.resizeTo(w, 1100);
                await wvT.sleep(500);   // fixed-wait: the theme's and the window's change.
                await png("closed-" + w + "-" + theme);
                await press(W(1));
                await until(() => rowOf(anns[2].id), "open");
                await select(anns[2].id);
                await until(() => ip().querySelector("[data-wv-pp-ip-annfact='date']"), "the pane");
                await wvT.sleep(200);   // fixed-wait: the twisty's turn.
                await png("open-" + w + "-" + theme);
                await select(up(anns[2]));
                await until(() => ip().querySelector("attachment-box") && ip().querySelector("[data-wv-ip-nav='tags']"), "the file's pane");
                await wvT.sleep(1200);   // fixed-wait: the preview's page is drawn.
                await png("file-" + w + "-" + theme);
                await press(W(1));
                await until(() => lines().length === N, "closed");
            }
        }
    });
});
