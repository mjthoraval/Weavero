/* global describe, it, before, assert, Zotero, wvT */

// GUI exploration A2 (linux-a station, 2026-12-13): the hamburger's "New Tab
// Ctrl+T" opened Weavero's Select Items picker while Ctrl+T, on a Zotero with
// its own windows (zotero#6035), is Zotero's New Tab (zoteroPane.xhtml
// key_newTab -> cmd_zotero_newTab -> ZoteroPane.newLibraryTab; Weavero's
// Ctrl+T picker is off there, window-wiring.ts `new-tab-shortcut`). The entry
// now runs what the shortcut runs; on Zotero 10, where Ctrl+T is Weavero's
// picker, both stay the picker.
//
// Its own file: menubar-window-entries.spec.js stands down on a Zotero with
// its own windows (NATIVE_RETIRED), the very Zotero where the bug was. The
// entry's command is a real one on an open popup: doCommand() there is
// delivered, after the menu closes (tests.md, "Menu entries").

describe("Weavero — the hamburger's New Tab does what Ctrl+T does", () => {
	let wv, win, doc;

	before(function () {
		wv = Zotero.Weavero && Zotero.Weavero.plugin;
		if (!wv) wvT.absent("!wv");
		win = Zotero.getMainWindow();
		doc = win.document;
	});

	it("Zotero's New Tab where Zotero has its own windows, Weavero's picker on Zotero 10", async function () {
		const hp = doc.getElementById("wv-hamburger-popup");
		if (!hp && Zotero.isMac) this.skip();   // platform: macOS has no hamburger
		assert.ok(hp, "the hamburger popup exists (Windows, Linux)");
		const nt = Array.from(hp.children).find(el => /^weavero-menu-(hamburger|file)-new-tab$/.test(el.getAttribute("data-l10n-id") || ""));
		assert.ok(nt, "the New Tab entry exists in the hamburger");
		const native = Zotero.Weavero.lib.wvNativeWindows() && !!doc.getElementById("cmd_zotero_newTab");
		const zp = win.ZoteroPane;
		const zpOwn = Object.prototype.hasOwnProperty.call(zp, "newLibraryTab");
		const zpOrig = zp.newLibraryTab;
		const pOwn = Object.prototype.hasOwnProperty.call(wv, "_wvMainNewTabPicker");
		const pOrig = wv._wvMainNewTabPicker;
		const zCalls = [], pCalls = [];
		zp.newLibraryTab = function () { zCalls.push(1); };
		wv._wvMainNewTabPicker = function () { pCalls.push(1); };
		try {
			const hb = doc.querySelector(".wv-hamburger-btn");
			hp.openPopup(hb, "after_start", 0, 0, false, false);
			const opened = await wvT.waitFor(() => hp.state === "open", 3000, 50);
			nt.doCommand();
			await wvT.waitFor(() => zCalls.length + pCalls.length > 0, 3000, 50);
			const seen = "native windows " + native + "; popup opened " + !!opened
				+ "; Zotero's New Tab x" + zCalls.length + ", picker x" + pCalls.length;
			if (native) {
				assert.strictEqual(zCalls.length, 1, "Zotero's New Tab ran, what Ctrl+T runs (" + seen + ")");
				assert.strictEqual(pCalls.length, 0, "the Select Items picker stayed shut (" + seen + ")");
			}
			else {
				assert.strictEqual(pCalls.length, 1, "Zotero 10: Weavero's New Tab picker, what its Ctrl+T opens (" + seen + ")");
				assert.strictEqual(zCalls.length, 0, "no Zotero New Tab on Zotero 10 (" + seen + ")");
			}
		}
		finally {
			if (zpOwn) zp.newLibraryTab = zpOrig;
			else delete zp.newLibraryTab;
			if (pOwn) wv._wvMainNewTabPicker = pOrig;
			else delete wv._wvMainNewTabPicker;
			try { hp.hidePopup(); } catch (e) {}
		}
	});

	// Red before the fix on Zotero 10 (G-20261220-4): "New Tab" and "New Reader Window" opened the Select Items dialog
	// without the "…" their File menu twins have.
	it("New Tab and New Reader Window end with … where they open the Select Items dialog, as in File", function () {
		const hp = doc.getElementById("wv-hamburger-popup");
		if (!hp && Zotero.isMac) this.skip();   // platform: macOS has no hamburger
		const native = Zotero.Weavero.lib.wvNativeWindows() && !!doc.getElementById("cmd_zotero_newTab");
		const ids = Array.from(hp.children).map((el) => el.getAttribute("data-l10n-id"));
		assert.include(ids, native ? "weavero-menu-hamburger-new-tab" : "weavero-menu-file-new-tab");
		assert.include(ids, "weavero-menu-file-new-reader-window");
		const label = (id) => wvT.lib().wvStr(id, null, "label");
		assert.match(label("weavero-menu-file-new-tab"), /…$/, "the dialog's label");
		assert.match(label("weavero-menu-file-new-reader-window"), /…$/, "the dialog's label");
		assert.notMatch(label("weavero-menu-hamburger-new-tab"), /…$/, "Zotero's New Tab opens no dialog");
	});
});
