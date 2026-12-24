/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// The Researchers tab's empty item pane says its message as Zotero's empty item pane does (ipcolor140, MJT 2026-12-22
// 07:48, "Use the correct font color in the item pane": Zotero's "18,108 items in this view" near-white, Weavero's
// "378 publications in this view" dim grey, 11.0-beta.15 dark). Zotero draws its message with <item-message-pane>
// (elements/itemMessagePane.js, the same in Zotero 10 and 11): a XUL <description> in
// groupbox#zotero-item-pane-groupbox[pack=center][align=center] > vbox#zotero-item-pane-message-box. The one rule
// written for it, `.zotero-item-pane-message-box description { padding: 0 2em; color: var(--fill-tertiary) }`
// (scss/elements/_itemDetails.scss), names a CLASS the element does not carry (it is an id), so it never applies:
// Zotero's message takes the colour and font it inherits. Weavero copied that rule (--fill-tertiary, 2em) and drew
// grey. This spec measures both messages in the running Zotero, light and dark: colour, font, line height, and
// centring in their pane, so a later Zotero change shows here. What the window's root draws with (its colour beside
// CanvasText, -moz-DialogText and --fill-primary, its font) is reported in the failure and, with WV_TEST_OUT, in
// <WV_TEST_OUT>/ipcolor/rules-<tone>-z<major>.json, beside side-by-side pictures <tone>-z<major>.png (Zotero's pane
// on the left, Weavero's on the right).

describe("Weavero — Researchers: the empty item pane's message drawn as Zotero's own", function () {
    this.timeout(120000);
    let wv, win, rec;
    const DARK = "ui.systemUsesDarkTheme";
    const DATE = "2026-12-22T07:00:00.000Z";
    const PROPS = ["color", "font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing"];
    const root = () => wv._wvPeopleRootOf(win);
    const ip = () => { const r = root(); return r ? r.querySelector("[data-wv-pp-sec='works'] .wv-pp-ip") : null; };
    const wvMsg = () => { const p = ip(); return p ? p.querySelector(".wv-pp-ip-empty") : null; };
    const zMsg = () => win.document.querySelector("item-message-pane #zotero-item-pane-message-box > description");
    const ZT = () => win.Zotero_Tabs;
    const major = () => String(Services.appinfo.version).split(".")[0];
    const outDir = () => {
        try { return Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "ipcolor") : ""; }
        catch (e) { return ""; }
    };
    const style = (el) => { const cs = win.getComputedStyle(el); const o = {}; for (const p of PROPS) o[p] = cs.getPropertyValue(p); return o; };
    /** How far the text's box sits from its pane's centre, in px (x, y). */
    const offCentre = (el, pane) => {
        const a = el.getBoundingClientRect(), b = pane.getBoundingClientRect();
        return { x: Math.round(Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2)), y: Math.round(Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2)) };
    };
    const theme = async (dark) => {
        Services.prefs.setIntPref(DARK, dark ? 1 : 0);
        await wvT.waitFor(() => (win.matchMedia("(prefers-color-scheme: dark)").matches === dark ? true : null), 5000, 50);
        await wvT.sleep(300); // fixed-wait: the theme's repaint (variables re-resolved)
    };
    const libraryTab = () => ZT()._tabs.find((t) => String(t.type).startsWith("library"));

    /** Zotero's own message, read in the library tab with nothing selected ("N items in this view"). */
    async function zotero() {
        ZT().select(libraryTab().id);
        await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
        await wvT.waitFor(() => (win.ZoteroPane.itemsView && win.ZoteroPane.itemsView.rowCount > 0 ? true : null), 15000, 50);
        win.ZoteroPane.itemsView.selection.clearSelection();
        const d = await wvT.waitFor(() => { const m = zMsg(); return m && m.textContent.trim() && m.getBoundingClientRect().width > 0 ? m : null; }, 15000, 50);
        assert.isOk(d, "Zotero's message in its empty item pane");
        const pane = d.closest("item-message-pane");
        return { el: d, pane, text: d.textContent.trim(), style: style(d), centre: offCentre(d, pane) };
    }
    /** Weavero's message, read in the Researchers tab with no work selected. */
    async function weavero(variant) {
        const tab = wv._wvPeopleTabOf(win);
        if (tab) ZT().select(tab.id); else wv._wvPeopleTabOpen(win, { personID: rec.id });
        await wvT.waitFor(() => (ip() && ip().clientWidth > 0 ? true : null), 15000, 50);
        await wvT.sleep(200); // fixed-wait: the tab's own redraw on select
        const host = ip().parentElement.querySelector(".wv-pp-wtable");
        const had = host && host.hasAttribute("data-wv-pp-wempty");
        if (variant === "select" && host) host.setAttribute("data-wv-pp-wempty", "true");
        try {
            wv._wvPeopleIpFill(win, ip(), null);
            const m = await wvT.waitFor(() => { const e = wvMsg(); return e && e.getBoundingClientRect().width > 0 ? e : null; }, 15000, 50);
            assert.isOk(m, "Weavero's message (" + variant + ")");
            return { el: m, pane: ip(), text: m.textContent.trim(), style: style(m), centre: offCentre(m, ip()) };
        }
        finally { if (variant === "select" && host && !had) host.removeAttribute("data-wv-pp-wempty"); }
    }

    async function snapPair(z, w, tone) {
        const dir = outDir();
        if (!dir) return;
        const shot = async (pane) => {
            const r = pane.getBoundingClientRect();
            return win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, r.height), 1, "white");
        };
        // Each pane is shot while its own tab shows.
        ZT().select(libraryTab().id);
        await wvT.sleep(300); // fixed-wait: the tab's paint
        const a = await shot(z.pane);
        const t = wv._wvPeopleTabOf(win);
        if (t) ZT().select(t.id);
        await wvT.sleep(300); // fixed-wait: the tab's paint
        const b = await shot(w.pane);
        const gap = 12;
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = a.width + gap + b.width;
        c.height = Math.max(a.height, b.height);
        const g = c.getContext("2d");
        g.fillStyle = "#808080";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(a, 0, 0);
        g.drawImage(b, a.width + gap, 0);
        const bin = atob(c.toDataURL("image/png").split(",")[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        await IOUtils.write(PathUtils.join(dir, tone + "-z" + major() + ".png"), bytes);
    }

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleTabOpen", "_wvPeopleTabOf", "_wvPeopleIpFill", "_wvPeopleCacheWrite"]) wvT.method(m);
        win = Zotero.getMainWindow();
        rec = await wv._wvPeopleCreate("Message", "Ipcolor");
        await wv._wvPeopleCacheWrite(rec.id, { v: 1, date: DATE, raw: {}, worksCount: 2, works: [
            { id: "W8810099201", doi: "10.5555/wv-ipc-1", title: "WV-TEST ipcolor work one", year: 2026, venue: "", authors: ["Ipcolor Message"], nAuthors: 1, type: "journalArticle" },
            { id: "W8810099202", doi: "10.5555/wv-ipc-2", title: "WV-TEST ipcolor work two", year: 2025, venue: "", authors: ["Ipcolor Message"], nAuthors: 1, type: "journalArticle" },
        ] });
        await wv._wvPeopleSave([rec]);
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        assert.isOk(await wvT.waitFor(() => (root() && root().querySelector(".wv-pp-wlist .wv-pp-work[data-wv-pp-work='W8810099201']") && ip() && ip().clientWidth > 0 ? true : null), 15000, 50), "the list drawn, the pane laid out");
        await wvT.sleep(300); // fixed-wait: a last redraw after the list's (the table's sizes)
    });

    after(async function () {
        try { Services.prefs.clearUserPref(DARK); } catch (e) {}
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { if (rec) await wv._wvPeopleRemove(rec.id); } catch (e) {}
        try { ZT().select(libraryTab().id); } catch (e) {}
    });

    for (const dark of [false, true]) {
        const tone = dark ? "dark" : "light";
        it("in " + tone + ": colour, font and line height as Zotero's \"N items in this view\", centred in the pane as Zotero's; the \"Select a publication\" message too", async function () {
            await theme(dark);
            const z = await zotero();
            const w = await weavero("count");
            const s = await weavero("select");
            // What the window root draws with, and which colour value gives it (CanvasText is color's initial value).
            const doc = win.document, rs = win.getComputedStyle(doc.documentElement);
            const probe = (v) => { const e = doc.createElementNS("http://www.w3.org/1999/xhtml", "span"); e.style.color = v; doc.documentElement.appendChild(e); const c = win.getComputedStyle(e).color; e.remove(); return c; };
            const rootInfo = { color: rs.color, fontFamily: rs.fontFamily, fontSize: rs.fontSize, lineHeight: rs.lineHeight,
                CanvasText: probe("CanvasText"), DialogText: probe("-moz-DialogText"), fillPrimary: probe("var(--fill-primary)") };
            const report = { root: rootInfo, zotero: Object.assign({ text: z.text, centre: z.centre }, z.style),
                count: Object.assign({ text: w.text, centre: w.centre }, w.style),
                select: Object.assign({ text: s.text, centre: s.centre }, s.style) };
            if (outDir()) {
                await IOUtils.makeDirectory(outDir(), { ignoreExisting: true });
                await IOUtils.writeJSON(PathUtils.join(outDir(), "rules-" + tone + "-z" + major() + ".json"), report);
            }
            const why = JSON.stringify(report);
            assert.match(w.text, /\d/, "the count message names the number");
            assert.notMatch(s.text, /\d/, "the other message is the hint");
            for (const p of PROPS) {
                assert.strictEqual(w.style[p], z.style[p], "count message " + p + " -- " + why);
                assert.strictEqual(s.style[p], z.style[p], "select message " + p + " -- " + why);
            }
            for (const m of [w, s]) {
                assert.isAtMost(m.centre.x, 2, "centred across the pane, as Zotero's (" + z.centre.x + " px off) -- " + why);
                assert.isAtMost(m.centre.y, 2, "centred down the pane, as Zotero's (" + z.centre.y + " px off) -- " + why);
            }
            assert.isAtMost(z.centre.x, 2, "Zotero's own message centred across its pane -- " + why);
            await snapPair(z, w, tone);
        });
    }
});
