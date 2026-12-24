/* global describe, it, before, assert, Zotero, wvT, Services, PathUtils, IOUtils */

// Weavero's link glyphs shown at 16 px are drawn on the 16-px grid (design skill §2.3), as its
// item-pane icons are (sidenav-icon-grid.spec.js). Until micon140 (2026-12-21) every one of them
// was its 24-unit drawing at 16 px, each 2-unit line at 1.33 px, between pixels: the copy-link menu
// entries' chain (WV_LINK_MENU_ICON), the Links / Backlinks / External Links column heads, the
// filter tiles and the count popups' heads (WV_LK_ICON_CONTEXT, WV_BL_ICON_CONTEXT,
// WV_EXT_ICON_CONTEXT), the reader's link bookmarks (wvLinkGlyphMarkup at 16). The ★ Weavero master,
// 2026-12-21 21:06: "WV_LINK_MENU_ICON, WV_LK_ICON_CONTEXT, WV_BL_ICON_CONTEXT and any other Weavero
// menu icon drawn on 24 units and shown at 16 px -> the 16-px grid ... Menu icons keep their current
// colour rules". So: asked for at 16 px, each builder draws on viewBox 0 0 16 16, still painted by
// its host's context-fill.
describe("Weavero — its link glyphs shown at 16 px (menus, column heads, filter tiles, popup heads) are drawn on the 16-px grid", function () {
	this.timeout(60000);
	let lib, doc, win;
	const textOf = (uri) => decodeURIComponent(String(uri).slice(String(uri).indexOf(",") + 1));
	const svgOf = (markup) => new win.DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
	// Every 16-px data URI the plugin draws a link glyph with, by name.
	const uris = () => {
		const out = {
			"copy-link menu (WV_LINK_MENU_ICON)": lib.WV_LINK_MENU_ICON,
			"links glyph at 16": lib.wvLinkGlyphUri("context-fill", 16),
			"item links (out) at 16": lib.wvLinkGlyphUri("context-fill", 16, "out"),
			"backlinks (in) at 16": lib.wvLinkGlyphUri("context-fill", 16, true),
			"external link at 16": lib.wvExternalLinkGlyphUri("context-fill", 16),
		};
		for (const c of /** @type {any} */ (Zotero.ItemTreeManager).getCustomColumns()) {
			const m = /(weaveroLinks|weaveroBacklinks|weaveroExtLinks)$/.exec(String(c.dataKey));
			if (m) out["column head " + m[1]] = c.iconPath;
		}
		return out;
	};
	const faults = (name, svg) => {
		const bad = [];
		const w = Number(svg.getAttribute("width")), h = Number(svg.getAttribute("height"));
		if (w !== 16 || h !== 16) bad.push(name + ": " + w + " x " + h);
		if (String(svg.getAttribute("viewBox")).trim() !== "0 0 16 16") bad.push(name + ": viewBox " + svg.getAttribute("viewBox"));
		return bad;
	};

	before(function () {
		lib = Zotero.Weavero && Zotero.Weavero.lib;
		if (!lib || !lib.WV_EXTLINK_PATHS_16) wvT.absent("!lib.WV_EXTLINK_PATHS_16");
		win = Zotero.getMainWindow();
		doc = win.document;
	});

	it("every 16-px link icon data URI (menus, the three link columns' heads): 16 x 16 with the viewBox 0 0 16 16, painted with context-fill, and it decodes", async function () {
		const all = uris();
		for (const k of ["weaveroLinks", "weaveroBacklinks", "weaveroExtLinks"]) {
			assert.property(all, "column head " + k, "the " + k + " column is registered (its switch is on by default)");
		}
		let bad = [];
		for (const [name, uri] of Object.entries(all)) {
			assert.match(String(uri), /^data:image\/svg\+xml,/, name);
			const t = textOf(uri);
			bad = bad.concat(faults(name, svgOf(t)));
			assert.include(t, 'stroke="context-fill"', name + ": painted by its host (menu, column head, tile), as before");
			const img = new win.Image();
			img.src = String(uri);
			await img.decode();
			assert.strictEqual(img.naturalWidth, 16, name + " decodes at 16 px");
		}
		assert.deepEqual(bad, [], "drawn for another size than the 16 px it is shown at (design §2.3)");
	});

	it("the plain chain keeps the logo's two links verbatim; Links / Backlinks carry the section heads' arrows; External Link its 16-px box and arrow", function () {
		const menu = textOf(lib.WV_LINK_MENU_ICON);
		for (const d of lib.WV_LINK_CHAIN_PATHS) assert.include(menu, d);
		const out = textOf(lib.wvLinkGlyphUri("context-fill", 16, "out"));
		assert.include(out, lib.WV_HEAD_ARROW.out.head);
		assert.include(out, lib.WV_HEAD_ARROW.out.shaft);
		const back = textOf(lib.wvLinkGlyphUri("context-fill", 16, true));
		assert.include(back, lib.WV_HEAD_ARROW.in.head);
		assert.notInclude(back, lib.WV_HEAD_ARROW.out.head, "not the arrow out");
		const ext = svgOf(textOf(lib.wvExternalLinkGlyphUri("context-fill", 16)));
		assert.deepEqual([...ext.querySelectorAll("path")].map(p => p.getAttribute("d")), lib.WV_EXTLINK_PATHS_16);
	});

	it("the inline builders and the reader's markup, asked for 16 px, draw on the same grid; other sizes keep the 24-unit drawing", function () {
		let bad = [];
		bad = bad.concat(faults("wvLinkGlyphEl 16", lib.wvLinkGlyphEl(doc, { size: 16 })));
		bad = bad.concat(faults("wvLinkGlyphEl 16 out", lib.wvLinkGlyphEl(doc, { size: 16, backlink: "out" })));
		bad = bad.concat(faults("wvLinkGlyphEl 16 in", lib.wvLinkGlyphEl(doc, { size: 16, backlink: true })));
		bad = bad.concat(faults("wvExternalLinkGlyphEl 16", lib.wvExternalLinkGlyphEl(doc, { size: 16 })));
		bad = bad.concat(faults("wvLinkGlyphMarkup 16", svgOf(lib.wvLinkGlyphMarkup("currentColor", 16))));
		assert.deepEqual(bad, [], "a 16-px glyph on the 16-px grid");
		// The CSS-sized glyphs (no size) and the loop / broken marks stay on the 24-unit grid.
		assert.strictEqual(lib.wvLinkGlyphEl(doc, {}).getAttribute("viewBox"), "0 0 24 24");
		assert.strictEqual(lib.wvLinkGlyphEl(doc, { size: 16, backlink: "loop" }).getAttribute("viewBox"), "0 0 24 24");
		assert.strictEqual(lib.wvExternalLinkGlyphEl(doc, { size: 20 }).getAttribute("viewBox"), "0 0 24 24");
		// The filter tiles' CSS floods `fill: currentColor` on the <svg>: every node unfilled itself.
		for (const svg of [lib.wvLinkGlyphEl(doc, { size: 16, backlink: "out" }), lib.wvExternalLinkGlyphEl(doc, { size: 16 })]) {
			for (const n of svg.querySelectorAll("g, path")) assert.strictEqual(n.getAttribute("fill"), "none", n.tagName + " sets fill=none itself");
		}
	});

	// Pictures (design review), only when WV_TEST_OUT names a folder (.claude/rules/tests.md):
	// <WV_TEST_OUT>/micon-shots/menu-icons-<light|dark>-z<major>.png -- Zotero's own 16-px related.svg
	// and open-link.svg first, then each Weavero icon, at real size and 10x (nearest pixel), its
	// context-fill painted with the menu's secondary ink of that theme.
	it("pictures of the 16-px link icons beside Zotero's own, light and dark (only with WV_TEST_OUT)", async function () {
		let dir = "";
		try { dir = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "micon-shots") : ""; }
		catch (e) { dir = ""; }
		if (!dir) return;
		await IOUtils.makeDirectory(dir, { ignoreExisting: true });
		const major = String(Services.appinfo.version).split(".")[0];
		const zotero = {};
		for (const n of ["related", "open-link"]) {
			zotero["zotero " + n] = "data:image/svg+xml," + encodeURIComponent(await (await win.fetch("chrome://zotero/skin/16/universal/" + n + ".svg")).text());
		}
		const all = Object.assign(zotero, uris());
		const names = Object.keys(all);
		const S = 16, Z = 10, cell = S * Z + 64;
		for (const theme of ["light", "dark"]) {
			const ink = theme === "dark" ? "#c8c8c8" : "#5a5a5a";
			const bg = theme === "dark" ? "#2b2b2b" : "#f9f9fb";
			const c = /** @type {any} */ (doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
			const perRow = 5;
			c.width = perRow * cell + 24;
			c.height = Math.ceil(names.length / perRow) * (S * Z + 64) + 16;
			const g = c.getContext("2d");
			g.fillStyle = bg;
			g.fillRect(0, 0, c.width, c.height);
			const one = /** @type {any} */ (doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas"));
			one.width = S;
			one.height = S;
			const g1 = one.getContext("2d");
			for (let i = 0; i < names.length; i++) {
				const img = new win.Image();
				const t = textOf(all[names[i]]).replace(/context-fill/g, ink);
				await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = "data:image/svg+xml," + encodeURIComponent(t); });
				g1.fillStyle = bg;
				g1.fillRect(0, 0, S, S);
				g1.drawImage(img, 0, 0, S, S);
				const x = 12 + (i % perRow) * cell, y = 8 + Math.floor(i / perRow) * (S * Z + 64);
				g.drawImage(one, x, y);
				g.imageSmoothingEnabled = false;
				g.drawImage(one, 0, 0, S, S, x, y + 28, S * Z, S * Z);
				g.fillStyle = theme === "dark" ? "#fff" : "#000";
				g.font = "11px sans-serif";
				g.fillText(names[i].replace(/ \(.*\)$/, ""), x + S + 8, y + 12);
			}
			const url = c.toDataURL("image/png");
			await IOUtils.write(PathUtils.join(dir, "menu-icons-" + theme + "-z" + major + ".png"), Uint8Array.from(atob(url.split(",")[1]), ch => ch.charCodeAt(0)));
		}
	});
});
