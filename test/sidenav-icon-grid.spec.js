/* global describe, it, before, after, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// Every icon Weavero gives the item pane is drawn for the size it is shown at (design skill §2.3).
// MJT 2026-12-20 13:24, on the References and Cited by side-navigation icons: "They look ugly. Can you
// improve?" -- 24-unit glyphs shown at 20 px put every 2-unit line at 1.67 px, between pixels. Those two
// were redrawn on the 20-px grid that day, the Feeds and Graphical Abstract ones in sicon140; the six
// section HEADERS kept the 24-unit glyphs at 16 px (1.33-px lines) until hicon140, which drew them on
// Zotero's own 16-px grid (chrome/skin/default/zotero/itempane/16/*.svg). An icon whose SVG says another
// size, or whose viewBox is not its shown size, fails here: light and dark, every Weavero section, in the
// side navigation (20 px) and in the section's head (16 px). Both have the amber lower half (§2.6), the head since
// headamber141 (MJT 2026-12-24 10:03: "Why the icons in the item pane do not have the orange botom?").
describe("Weavero — its item-pane icons are drawn on the grid they are shown at: side navigation 20 px, section heads 16 px", function () {
    this.timeout(60000);
    // Weavero's sections (design skill §2.6): each has a side-navigation icon and a head icon.
    const ALL = ["weavero-references", "weavero-citedby", "weavero-links", "weavero-backlinks", "weavero-feeds", "weavero-graphical-abstract"];
    // Where Zotero puts each icon (itemPaneSidenav.js, itemPaneCustomSection.js) and the size it shows it at
    // (scss/elements/_itemPaneSidenav.scss; _itemPaneCustomSection.scss: the head's .title::before, 16 x 16).
    const KINDS = {
        sidenav: { sel: "#zotero-item-pane item-pane-sidenav .btn[data-pane]", prop: "--custom-sidenav-icon-", size: 20 },
        header: { sel: "#zotero-item-pane item-pane-custom-section[data-pane]", prop: "--custom-section-icon-", size: 16 },
    };
    // Each theme's two colours: the ink above, Weavero's amber below (constants.ts WV_AMBER_LIGHT / WV_AMBER_DARK).
    const PAINTS = { light: ["#5a5a5a", "#b07400"], dark: ["#c8c8c8", "#fbbf24"] };
    let win, item, att;
    const ours = (kind) => Array.from(win.document.querySelectorAll(KINDS[kind].sel))
        .filter(b => String(/** @type {any} */ (b).dataset.pane).startsWith(win.CSS.escape("weavero@mjthoraval") + "-"));
    const nameOf = (b) => { const p = String(/** @type {any} */ (b).dataset.pane); return p.slice(p.lastIndexOf("-weavero-") + 1); };
    // The data: URI Zotero put in the element's style.
    const uriOf = (kind, b, theme) => {
        const v = /** @type {any} */ (b).style.getPropertyValue(KINDS[kind].prop + theme).trim();
        const m = /^url\((['"]?)(.*)\1\)$/s.exec(v);
        return m ? m[2] : "";
    };
    const textOf = (uri) => {
        const comma = uri.indexOf(",");
        return /;base64$/.test(uri.slice(0, comma)) ? atob(uri.slice(comma + 1)) : decodeURIComponent(uri.slice(comma + 1));
    };
    const svgOf = (uri) => new win.DOMParser().parseFromString(textOf(uri), "image/svg+xml").documentElement;

    // An icon's faults against its kind's grid, as "<section> <theme>: <what>".
    function faults(kind) {
        const size = KINDS[kind].size;
        const bad = [];
        for (const b of ours(kind)) {
            for (const theme of ["light", "dark"]) {
                const uri = uriOf(kind, b, theme);
                const at = nameOf(b) + " " + theme + ": ";
                if (!uri.startsWith("data:image/svg+xml")) { bad.push(at + "not an SVG data URI"); continue; }
                const svg = svgOf(uri);
                const vb = String(svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
                const w = Number(svg.getAttribute("width")), h = Number(svg.getAttribute("height"));
                if (w !== size || h !== size) bad.push(at + w + " x " + h);
                if (vb.length !== 4 || vb[0] !== 0 || vb[1] !== 0 || vb[2] !== size || vb[3] !== size) bad.push(at + "viewBox " + svg.getAttribute("viewBox"));
            }
        }
        return bad;
    }

    const allThere = () => wvT.waitFor(() => ALL.every(n => ours("sidenav").some(b => nameOf(b) === n) && ours("header").some(b => nameOf(b) === n)) || null, 15000, 100);

    // The four sections are what this file checks: they are not the default (one section, Connections, is).
    let fourBack = null;
    before(async function () { this.timeout(30000); fourBack = await wvT.fourSections(); });
    before(async function () {
        win = Zotero.getMainWindow();
        item = await wvT.createItem("journalArticle", { title: "WV item-pane icon grid", abstractNote: "An abstract." });
        // A linked URL (no file, no network): the Attachments head shows, for the pictures beside Zotero's own.
        att = await Zotero.Attachments.linkFromURL({ url: "https://example.org/wv-icon-grid", parentItemID: item.id, title: "WV icon grid link" });
        await win.ZoteroPane.selectItem(item.id);
        await allThere();
    });

    after(async function () {
        if (att) await wvT.erase(att);
        if (item) await wvT.erase(item);
    });
    after(async function () { this.timeout(30000); if (fourBack) await fourBack(); });

    it("every Weavero section's SIDE-NAVIGATION icon, light and dark: an SVG of 20 x 20 with the viewBox 0 0 20 20", function () {
        assert.includeMembers(ours("sidenav").map(nameOf), ALL, "every Weavero section has its side-navigation button");
        assert.deepEqual(faults("sidenav"), [], "drawn for another size than the 20 px it is shown at (design §2.3)");
    });

    it("every Weavero section's HEAD icon, light and dark: an SVG of 16 x 16 with the viewBox 0 0 16 16", function () {
        assert.includeMembers(ours("header").map(nameOf), ALL, "every Weavero section has its head");
        assert.deepEqual(faults("header"), [], "drawn for another size than the 16 px it is shown at (design §2.3)");
    });

    // Read from the pixels: what is drawn above the middle and what below, not how the SVG says it.
    async function halves() {
        const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
        const near = (d, i, c) => d[i + 3] > 200 && c.every((v, k) => Math.abs(d[i + k] - v) <= 12);
        const bad = [];
        for (const kind of ["sidenav", "header"]) {
            const S = KINDS[kind].size;
            for (const b of ours(kind)) {
                for (const theme of ["light", "dark"]) {
                    const img = new win.Image();
                    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = uriOf(kind, b, theme); });
                    const c = /** @type {any} */ (win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
                    c.width = c.height = S;
                    const g = c.getContext("2d");
                    g.drawImage(img, 0, 0, S, S);
                    const d = g.getImageData(0, 0, S, S).data;
                    const [ink, amber] = PAINTS[theme].map(rgb);
                    const n = { inkAbove: 0, amberAbove: 0, inkBelow: 0, amberBelow: 0 };
                    for (let i = 0; i < d.length; i += 4) {
                        const at = i / 4 < S * S / 2 ? "Above" : "Below";
                        if (near(d, i, ink)) n["ink" + at]++;
                        else if (near(d, i, amber)) n["amber" + at]++;
                    }
                    if (!n.inkAbove || !n.amberBelow || n.amberAbove || n.inkBelow) bad.push(kind + " " + nameOf(b) + " " + theme + " " + JSON.stringify(n));
                }
            }
        }
        return bad;
    }

    it("every icon, in the side navigation and in the head, light and dark: the ink above the middle, Weavero's amber below", async function () {
        assert.deepEqual(await halves(), [], "ink above, amber below (design §2.6)");
    });

    it("the one section Connections, the default: its icon the same way, 20 px and 16 px, its two halves", async function () {
        await wvT.withPref("weavero.itemPaneConnections", "one", async () => {
            const has = (kind) => ours(kind).some(b => nameOf(b) === "weavero-connections");
            assert.isOk(await wvT.waitFor(() => (has("sidenav") && has("header") && !ours("sidenav").some(b => nameOf(b) === "weavero-references")) || null, 15000, 100), "Connections in place of the four");
            assert.deepEqual([...faults("sidenav"), ...faults("header")], [], "drawn for another size than it is shown at");
            assert.deepEqual(await halves(), [], "ink above, amber below");
        });
        assert.isOk(await allThere(), "the four again, for the next case");
    });

    // Pictures (design review), only when WV_TEST_OUT names a folder (.claude/rules/tests.md), as
    // <WV_TEST_OUT>/sicon-shots/<what>-<light|dark>-z<major>.png:
    //  - sidenav-icons: the six side-navigation icons at real size and 10x (nearest pixel);
    //  - head-icons: the six head icons the same way;
    //  - heads: the heads as Zotero draws them (drawSnapshot), Zotero's Info, Abstract and Attachments
    //    first, then Weavero's that show for this item, each at real size and its first 28 px at 8x.
    it("pictures of the icons and heads at real size and zoomed, light and dark (only with WV_TEST_OUT)", async function () {
        let dir = "";
        try { dir = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "sicon-shots") : ""; }
        catch (e) { dir = ""; }
        if (!dir) return;
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const doc = win.document;
        const major = String(Services.appinfo.version).split(".")[0];
        const canvas = (w, h) => {
            const c = /** @type {any} */ (doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
            c.width = w;
            c.height = h;
            return c;
        };
        const save = async (c, name) => {
            const url = c.toDataURL("image/png");
            const bytes = Uint8Array.from(atob(url.split(",")[1]), ch => ch.charCodeAt(0));
            await IOUtils.write(PathUtils.join(dir, name + "-z" + major + ".png"), bytes);
        };
        const DARK = "ui.systemUsesDarkTheme";
        try {
            for (const dark of [0, 1]) {
                const theme = dark ? "dark" : "light";
                Services.prefs.setIntPref(DARK, dark);
                assert.ok(await wvT.waitFor(() => win.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 3000, 50), theme);
                await wvT.sleep(300);   // fixed-wait: the theme's repaint before the snapshots.
                const bg = dark ? "#2b2b2b" : "#f2f2f2";
                const ink = dark ? "#fff" : "#000";
                // The icons alone, each kind at its own size.
                for (const kind of ["sidenav", "header"]) {
                    const S = KINDS[kind].size, Z = 10, cell = S * Z + 24;
                    const c = canvas(ALL.length * cell + 24, S * Z + 64);
                    const g = c.getContext("2d");
                    g.fillStyle = bg;
                    g.fillRect(0, 0, c.width, c.height);
                    const one = canvas(S, S);
                    const g1 = one.getContext("2d");
                    let x = 12;
                    for (const n of ALL) {
                        const b = ours(kind).find(e => nameOf(e) === n);
                        const img = new win.Image();
                        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = uriOf(kind, b, theme); });
                        g1.fillStyle = bg;
                        g1.fillRect(0, 0, S, S);
                        g1.drawImage(img, 0, 0, S, S);
                        g.drawImage(one, x, 12);
                        g.imageSmoothingEnabled = false;
                        g.drawImage(one, 0, 0, S, S, x, 44, S * Z, S * Z);
                        g.fillStyle = ink;
                        g.font = "12px sans-serif";
                        g.fillText(n.replace("weavero-", ""), x + S + 10, 26);
                        x += cell;
                    }
                    await save(c, (kind === "sidenav" ? "sidenav-icons-" : "head-icons-") + theme);
                }
                // The heads in place: Zotero's own first, then Weavero's that show.
                const heads = [];
                for (const p of ["info", "abstract", "attachments"]) {
                    const h = doc.querySelector('#zotero-item-pane collapsible-section[data-pane="' + p + '"] > .head');
                    if (h) heads.push(["zotero " + p, h]);
                }
                for (const b of ours("header")) {
                    const h = b.querySelector("collapsible-section > .head");
                    if (h) heads.push([nameOf(b), h]);
                }
                const W = 220, ZW = 28, ZZ = 8, rowH = 24 * ZZ + 16;
                const shown = heads.filter(([, h]) => { const r = h.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
                const c = canvas(W + 24 + ZW * ZZ + 24 + 200, shown.length * rowH + 16);
                const g = c.getContext("2d");
                g.fillStyle = bg;
                g.fillRect(0, 0, c.width, c.height);
                let y = 8;
                for (const [label, h] of shown) {
                    h.scrollIntoView({ block: "center" });
                    await wvT.sleep(60);   // fixed-wait: the scroll's paint.
                    const r = h.getBoundingClientRect();
                    if (!r.width || !r.height) continue;
                    const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, Math.min(W, r.width), r.height), 1, bg);
                    g.drawImage(bmp, 8, y);
                    g.imageSmoothingEnabled = false;
                    g.drawImage(bmp, 0, 0, ZW, Math.min(24, bmp.height), W + 24, y, ZW * ZZ, Math.min(24, bmp.height) * ZZ);
                    g.fillStyle = ink;
                    g.font = "12px sans-serif";
                    g.fillText(label, W + 24 + ZW * ZZ + 16, y + 16);
                    y += rowH;
                }
                await save(c, "heads-" + theme);
            }
        }
        finally {
            Services.prefs.clearUserPref(DARK);
        }
    });
});
