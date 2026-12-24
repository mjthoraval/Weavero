/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */
// The Researchers item pane's two buttons and side icons, in ANY language (paperinfo141b): no word is cut from 250 to
// 600 px, and everything sits in the middle of its box. Nothing here expects English: run it with WV_TEST_LOCALE=fr-FR,
// de, es-ES, it-IT and zh-CN too (.claude/rules/tests.md). Invented papers only.
describe("Weavero — Researchers: the item pane's buttons in this language, and their centring", function () {
    this.timeout(120000);
    let wv, win, rec, FILE, NONE;
    const made = [];
    const root = () => wv._wvPeopleRootOf(win);
    const ip = () => root().querySelector("[data-wv-pp-sec='works'] .wv-pp-ip");
    const acts = () => Array.from(ip().querySelectorAll(".wv-pp-ip-acts > button"));
    const W = (o) => Object.assign({ id: "W8810055001", doi: "10.5555/wv-words-web", title: "WV-TEST words", year: 2026, venue: "", authors: ["Paula Wvwords"], nAuthors: 1, type: "journalArticle", abstract: "WV-TEST text." }, o);
    const data = (o) => ({ r: Object.assign({ w: W(), ids: null, kind: "web", type: "journalArticle", venue: "WV-TEST Journal", volume: "1", issue: "", pages: "2", url: "https://doi.org/10.5555/wv-words-web" }, o) });
    const papers = () => [["web", data()], ["file", data({ w: W({ id: "W8810055002" }), ids: [FILE.id], kind: "pdf", url: "" })], ["none", data({ w: W({ id: "W8810055003" }), ids: [NONE.id], kind: "nopdf", url: "" })]];
    const size = (w, h) => { ip().style.cssText = "width: " + w + "px; height: " + (h || 500) + "px !important; min-height: 0 !important; max-height: none !important; flex: none;"; };
    const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleIpFill", "_wvPpIfBtnFit"]) wvT.method(m);
        win = Zotero.getMainWindow();
        const mk = async (n) => { const it = await wvT.createItem("journalArticle", { title: "WV-TEST words " + n, DOI: "10.5555/wv-words-" + n, url: "https://wv-words.invalid/" + n }); made.push(it); return it; };
        FILE = await mk(1); NONE = await mk(2);
        const dir = PathUtils.join(PathUtils.tempDir, "wv-words-" + Date.now()), f = PathUtils.join(dir, "Text.pdf");
        await IOUtils.makeDirectory(dir); await IOUtils.writeUTF8(f, wvT.minimalPDFBytes());
        const a = await Zotero.Attachments.importFromFile({ file: Zotero.File.pathToFile(f), parentItemID: FILE.id });
        a.attachmentContentType = "application/pdf"; await a.saveTx();
        await IOUtils.remove(dir, { recursive: true });
        await wv._wvPeopleLoad();
        rec = await wv._wvPeopleCreate("Wvwords", "Paula", { followed: true });
        const works = Array.from({ length: 24 }, (_, i) => W({ id: "W88100551" + (10 + i), doi: "10.5555/wv-words-l" + i, title: "WV-TEST listed " + i }));
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: "2026-12-21T19:00:00.000Z", raw: {}, worksCount: works.length, works });
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (root() && root().querySelector(".wv-pp-wlist .wv-pp-work") && ip() && ip().clientWidth > 0 ? true : null), 15000, 50), "the page");
        assert.isOk(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpRenderPending ? true : null), 15000, 50), "at rest");
        await wvT.sleep(300);   // fixed-wait: the table's own last fill.
    });
    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        await wvT.erase(...made);
        try { const ZT = win.Zotero_Tabs; ZT.select(ZT._tabs.find((t) => String(t.type).startsWith("library")).id); } catch (e) {}
    });

    it("no word is cut from 250 to 600 px: whole, short or an icon; the long form in the tooltip and for a screen reader", function () {
        const seen = new Map();
        const sizes = [];
        for (let w = 250; w <= 600; w += 10) sizes.push([w, 500]);
        for (let w = 520; w <= 600; w += 10) sizes.push([w, 200]);   // a low pane: the head beside the text, narrower.
        for (const [w, h] of sizes) for (const [name0, d] of papers()) {
            const name = name0 + (h < 500 ? " (low pane)" : "");
            size(w, h);
            wv._wvPeopleIpFill(win, ip(), d);
            const at = Zotero.locale + ", " + name + ", " + w + " px";
            assert.lengthOf(acts(), 2, at);
            for (const b of acts()) {
                const t = b.querySelector(".wv-pp-ip-btxt"), long = t.getAttribute("data-wv-long"), short = t.getAttribute("data-wv-short");
                assert.isOk(long, at);
                assert.isAtMost(t.scrollWidth, t.clientWidth, at + ", cut: " + t.textContent);
                assert.include([long, short], t.textContent, at);
                assert.strictEqual(b.getAttribute("aria-label"), long, at);
                assert.isOk(b.getAttribute("title"), at);
                assert.isAtMost(b.getBoundingClientRect().right, ip().querySelector(".wv-pp-ip-head").getBoundingClientRect().right, at + ", inside");
                const shown = win.getComputedStyle(t).display === "none" ? "(icon)" : t.textContent;
                const list = seen.get(name) || seen.set(name, []).get(name), say = b.getAttribute("data-wv-pp-ip-act") + " " + shown;
                if (!list.some((x) => x[0] === say)) list.push([say, w]);
            }
        }
        this.test.title += " [" + Zotero.locale + ": " + Array.from(seen, ([n, l]) => n + " = " + l.map((x) => x[0] + " from " + x[1]).join(", ")).join("; ") + "]";
    });

    it("the buttons' icons, words and arrows, and the side icons, in the middle of their boxes, to half a pixel", async function () {
        const off = new Map();
        const put = (what, a, b, axes) => { const p = mid(a), r = mid(b); for (const i of axes) { const k = what + (i ? " dy" : " dx"), v = p[i] - r[i]; if (!off.has(k) || Math.abs(off.get(k)) < Math.abs(v)) off.set(k, v); } };
        let alone = 0;
        for (const w of [190, 250, 296, 360, 480, 600]) for (const [, d] of papers()) {
            size(w);
            wv._wvPeopleIpFill(win, ip(), d);
            await wvT.waitFor(() => (Array.from(ip().querySelectorAll(".wv-pp-ip-acts img")).every((i) => i.complete) ? true : null), 5000, 20);
            for (const b of acts()) {
                const B = b.getBoundingClientRect(), t = b.querySelector(".wv-pp-ip-btxt"), box = b.querySelector("[anonid='button-image-and-text-box']");
                const im = Array.from(b.querySelectorAll("img")).find((x) => !x.classList.contains("split-menu-button-dropmarker") && x.getBoundingClientRect().width > 0);
                const shown = t.getBoundingClientRect().width > 0;
                if (im && box && !shown) alone++;
                if (im) put("icon", im.getBoundingClientRect(), B, [1]);
                if (shown) put("words", t.getBoundingClientRect(), B, [1]);
                // What is drawn, as one: the icon and the words.
                const parts = [im, shown ? t : null].filter(Boolean).map((x) => x.getBoundingClientRect());
                const l = Math.min(...parts.map((r) => r.left)), r2 = Math.max(...parts.map((r) => r.right));
                put(box ? "icon and words" : "plain button", { left: l, width: r2 - l, top: B.top, height: B.height }, box ? box.getBoundingClientRect() : B, [0]);
                const ch = b.querySelector(".split-menu-button-dropmarker");
                if (ch) put("arrow", ch.getBoundingClientRect(), b.querySelector("[anonid='dropmarker-box']").getBoundingClientRect(), [0]), put("arrow", ch.getBoundingClientRect(), B, [1]);
            }
            const nav = ip().querySelector(".wv-pp-ip-nav"), N = nav.getBoundingClientRect(), line = parseFloat(win.getComputedStyle(nav).borderInlineStartWidth) || 0;
            if (N.width) for (const b of nav.querySelectorAll("button")) if (b.getClientRects().length) {
                const cs = win.getComputedStyle(b);
                assert.strictEqual(cs.backgroundPosition, "50% 50%");
                assert.match(cs.backgroundSize, /^20px( auto)?$/);
                put("side icon", b.getBoundingClientRect(), { left: N.left + line, width: N.width - line, top: 0, height: 0 }, [0]);
            }
        }
        assert.isAbove(alone, 0, "a button with a menu showed its icon alone");
        const said = Array.from(off, ([k, v]) => k + " " + v.toFixed(2)).join(", ");
        this.test.title += " [" + said + "]";
        // macOS's own font: 1 px up and 2 px to the start on GitHub's machines (2026-12-24; its style sheets alone, on
        // Linux, change nothing). Not to be seen, and half a pixel stays the limit on the other systems, for the same CSS.
        const most = Zotero.isMac ? 2 : 0.5;
        for (const [k, v] of off) assert.isAtMost(Math.abs(v), most, k + "; all: " + said);
    });
});
