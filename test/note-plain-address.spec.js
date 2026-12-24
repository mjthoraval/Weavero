// Addresses kept as plain text in a note (issue #90, links140; MJT
// 2026-12-17, "Choice 1.": switch off single links, no new setting).
// URLs on: every address clickable except those the person switched off;
// the note's text and HTML never change; a real link stays a link; an
// address unlinked (Weavero's Unlink, Zotero's own popup) stays plain; the
// choice survives URLs off and on and a restart; erasing the note drops it.
// Module: src/modules/plain-addrs.ts; page half: note-editor-inject.ts.

describe("Weavero — addresses kept as plain text in notes (#90)", function () {
	const P = (k) => "weavero." + k;
	const NEEDLE = "WV-PLAIN-ADDR-TEST";
	const A = "https://example.com/a";
	const B = "https://example.com/b";
	const C = "https://example.com/c";
	const U = "https://example.com/u";
	const POP = "https://example.com/p";
	const HTML = '<div data-schema-version="9">'
		+ "<p>" + NEEDLE + " " + A + " and " + B + ", then " + A + " again.</p>"
		+ "<p>" + C + "</p>"
		+ '<p>Real: <a href="' + A + '">' + A + "</a></p>"
		+ '<p>To unlink: <a href="' + U + '">' + U + "</a></p>"
		+ '<p>Popup: <a href="' + POP + '">' + POP + "</a></p>"
		+ "</div>";
	let wv, win, note = null;
	const prefBak = {};

	const editor = () => {
		for (const ne of win.document.querySelectorAll("note-editor")) {
			const fr = ne.querySelector("iframe#editor-view") || ne.querySelector("iframe");
			const d = fr && fr.contentDocument;
			if (d && d.querySelector(".ProseMirror") && (d.body.textContent || "").includes(NEEDLE)) return { ne, fr, d };
		}
		return null;
	};
	const spans = (href) => {
		const e = editor();
		if (!e) return [];
		return [...e.d.querySelectorAll(".wv-note-linkified")].filter((s) => s.getAttribute("data-wv-href") === href);
	};
	const view = () => {
		const e = editor();
		const w = e && e.fr.contentWindow.wrappedJSObject;
		return w && w._currentEditorInstance && w._currentEditorInstance._editorCore.view;
	};
	const docJSON = () => JSON.stringify(view().state.doc.toJSON());
	const stored = () => { const it = Zotero.Items.get(note.id); return it ? it.getNote() : ""; };
	const redecorate = () => { try { wv._refreshNoteLinkifyRegex(); } catch (e) {} };
	const resetChoices = async () => {
		const k = wv._wvPaKey(note);
		if (wv._wvPa && wv._wvPa.notes[k]) { delete wv._wvPa.notes[k]; wv._wvPaSave(); }
		redecorate();
		await wvT.waitFor(() => spans(A).length >= 2 ? true : null, 10000, 100);
	};

	before(async function () {
		this.timeout(60000);
		wv = Zotero.Weavero && Zotero.Weavero.plugin;
		if (!wv) wvT.absent("plugin");
		win = Zotero.getMainWindow();
		for (const k of ["enableLinksAndRelations", "enableNotes", "enableInlineUrls"]) {
			prefBak[k] = Zotero.Prefs.get(P(k));
			Zotero.Prefs.set(P(k), true);
		}
		note = new Zotero.Item("note");
		note.libraryID = Zotero.Libraries.userLibraryID;
		note.setNote(HTML);
		await note.saveTx();
		await win.ZoteroPane.selectItem(note.id);
		const got = await wvT.waitFor(() => {
			try { wv._processNoteEditors(); } catch (e) {}
			return spans(B).length ? true : null;
		}, 45000, 300);
		expect(got, "fixture: the note's addresses are decorated").to.be.ok;
	});

	after(async function () {
		this.timeout(20000);
		for (const k of Object.keys(prefBak)) {
			if (prefBak[k] === undefined) Zotero.Prefs.clear(P(k));
			else Zotero.Prefs.set(P(k), prefBak[k]);
		}
		if (note) {
			try {
				const k = wv._wvPaKey(note);
				if (wv._wvPa && wv._wvPa.notes[k]) { delete wv._wvPa.notes[k]; await wv._wvPaFlush(); }
			}
			catch (e) {}
			await wvT.sleep(1500);   // fixed-wait: the editor's save debounce (tests.md)
			try { await note.eraseTx(); } catch (e) {}
		}
	});

	it("(a) an address kept as plain text is not decorated, nor any other copy of it in the note", async function () {
		this.timeout(20000);
		await resetChoices();
		expect(spans(A).length, "both copies of A start decorated").to.be.at.least(2);
		expect(wv._wvPaSet(note, [A], true, "menu")).to.equal(1);
		await wvT.waitFor(() => spans(A).length === 0 ? true : null, 10000, 100);
		expect(spans(A).length, "no copy of A decorated").to.equal(0);
		expect(spans(B).length, "B still decorated").to.equal(1);
		expect(spans(C).length, "C still decorated").to.equal(1);
	});

	it("(a) a real link with that address stays a link", async function () {
		this.timeout(20000);
		const e = editor();
		expect(wv._wvPaList(note)).to.include(A);
		expect(e.d.querySelector('a[href="' + A + '"]'), "the real <a> is still there").to.be.ok;
	});

	it("(b) Make Clickable brings it back", async function () {
		this.timeout(20000);
		expect(wv._wvPaSet(note, [A], false, "menu")).to.equal(1);
		await wvT.waitFor(() => spans(A).length >= 2 ? true : null, 10000, 100);
		expect(spans(A).length).to.be.at.least(2);
		expect(wv._wvPaList(note)).to.not.include(A);
	});

	it("(c) the choice survives URLs off then on, and a restart (read back from the file)", async function () {
		this.timeout(30000);
		await resetChoices();
		wv._wvPaSet(note, [B], true, "menu");
		await wvT.waitFor(() => spans(B).length === 0 ? true : null, 10000, 100);
		await wvT.withPref("weavero.enableInlineUrls", false, async () => {
			redecorate();
			await wvT.waitFor(() => spans(C).length === 0 ? true : null, 10000, 100);
			expect(spans(C).length, "URLs off: nothing decorated").to.equal(0);
		});
		redecorate();
		await wvT.waitFor(() => spans(C).length === 1 ? true : null, 10000, 100);
		expect(spans(B).length, "URLs on again: B still plain").to.equal(0);
		expect(spans(C).length, "URLs on again: C clickable").to.equal(1);
		await wv._wvPaReloadForTest();
		expect(wv._wvPaList(note), "read back from disk").to.include(B);
		const file = PathUtils.join(Zotero.DataDirectory.dir, "weavero", "plain-addresses.json");
		const json = await IOUtils.readJSON(file);
		const entry = (json.notes[wv._wvPaKey(note)] || []).find((x) => x.a === B);
		expect(entry, "the file holds B under the note's key").to.be.ok;
		expect(entry.by).to.equal("menu");
		expect(wv._wvPaKey(note)).to.equal("u:" + note.key);
		redecorate();
		await wvT.sleep(300);   // fixed-wait: give a wrong decoration of B the time to show
		expect(spans(B).length, "after the restart B is still plain").to.equal(0);
	});

	it("(d) one gesture keeps every address of a selection plain, from the note's own menu", async function () {
		this.timeout(30000);
		await resetChoices();
		const v = view();
		const Sel = v.state.selection.constructor;
		const doc = v.state.doc;
		// The first two paragraphs: A (twice), B, C.
		const end = doc.child(0).nodeSize + doc.child(1).nodeSize - 1;
		v.dispatch(v.state.tr.setSelection(Sel.create(doc, 1, end)));
		const e = editor();
		const menu = win.document.createXULElement("menupopup");
		win.document.documentElement.append(menu);
		try {
			wv._wvPaMenuAdd(e.ne, e.fr, menu, null);
			const mi = menu.querySelector("#wv-note-plain-sel-keep");
			expect(mi, "the selection entry").to.be.ok;
			expect(mi.getAttribute("data-l10n-id")).to.equal("weavero-menu-note-addr-sel-plain");
			expect(JSON.parse(mi.getAttribute("data-l10n-args")).n, "3 different addresses").to.equal(3);
			const before = docJSON();
			const html = stored();
			mi.dispatchEvent(new win.Event("command"));
			await wvT.waitFor(() => spans(C).length === 0 ? true : null, 10000, 100);
			expect(spans(A).length + spans(B).length + spans(C).length, "all three plain").to.equal(0);
			expect(docJSON(), "(f) the note's document is unchanged").to.equal(before);
			expect(stored(), "(f) the note's HTML is unchanged").to.equal(html);
		}
		finally { menu.remove(); }
		// The same selection now offers the way back.
		const menu2 = win.document.createXULElement("menupopup");
		win.document.documentElement.append(menu2);
		try {
			wv._wvPaMenuAdd(e.ne, e.fr, menu2, null);
			expect(menu2.querySelector("#wv-note-plain-sel-keep"), "nothing left to keep plain").to.not.be.ok;
			const back = menu2.querySelector("#wv-note-plain-sel-clickable");
			expect(back, "Make Addresses in Selection Clickable").to.be.ok;
			back.dispatchEvent(new win.Event("command"));
			await wvT.waitFor(() => spans(C).length === 1 ? true : null, 10000, 100);
			expect(spans(B).length).to.equal(1);
		}
		finally { menu2.remove(); }
	});

	it("(d) a right-click on one address offers Keep as Plain Text, then Make Clickable", async function () {
		this.timeout(30000);
		await resetChoices();
		const v = view();
		v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.create(v.state.doc, 1, 1)));
		const span = spans(C)[0];
		const r = span.getBoundingClientRect();
		const st = { ctxX: r.left + r.width / 2, ctxY: r.top + r.height / 2, ctxAt: Date.now() };
		const e = editor();
		const menu = win.document.createXULElement("menupopup");
		win.document.documentElement.append(menu);
		try {
			wv._wvPaMenuAdd(e.ne, e.fr, menu, st);
			const keep = menu.querySelector("#wv-note-plain-keep");
			expect(keep, "Keep as Plain Text").to.be.ok;
			expect(keep.getAttribute("data-l10n-id")).to.equal("weavero-menu-note-addr-plain");
			expect(menu.firstChild, "at the top of the menu").to.equal(keep);
			keep.dispatchEvent(new win.Event("command"));
			await wvT.waitFor(() => spans(C).length === 0 ? true : null, 10000, 100);
		}
		finally { menu.remove(); }
		const menu2 = win.document.createXULElement("menupopup");
		win.document.documentElement.append(menu2);
		try {
			wv._wvPaMenuAdd(e.ne, e.fr, menu2, { ...st, ctxAt: Date.now() });
			const mk = menu2.querySelector("#wv-note-plain-clickable");
			expect(mk, "Make Clickable on the plain address").to.be.ok;
			expect(mk.getAttribute("data-l10n-id")).to.equal("weavero-menu-note-addr-clickable");
		}
		finally { menu2.remove(); }
	});

	it("(d) the four messages exist in en-US", async function () {
		const l10n = new Localization(["weavero.ftl"], true);
		const one = l10n.formatMessagesSync([{ id: "weavero-menu-note-addr-plain" }])[0];
		expect(one.attributes.find((x) => x.name === "label").value).to.equal("Keep as Plain Text");
		const sel = l10n.formatMessagesSync([{ id: "weavero-menu-note-addr-sel-plain", args: { n: 3 } }])[0];
		expect(sel.attributes.find((x) => x.name === "label").value).to.match(/Keep Addresses in Selection as Plain Text \(.?3.?\)/);
	});

	it("(e) Weavero's Unlink on a link whose text is an address leaves that address plain", async function () {
		this.timeout(30000);
		const e = editor();
		const a = e.d.querySelector('a[href="' + U + '"]');
		expect(a, "fixture link U").to.be.ok;
		wv._unlinkNoteLink(a, e.d);
		const k = wv._wvPaKey(note);
		const got = await wvT.waitFor(() => (wv._wvPa.notes[k] || []).find((x) => x.a === U) || null, 10000, 100);
		expect(got, "U recorded").to.be.ok;
		expect(got.by).to.equal("unlink");
		expect(await wvT.waitFor(() => !stored().includes('href="' + U + '"') ? true : null, 15000, 300), "the link left the stored note").to.be.ok;
		expect(spans(U).length, "U is plain text, not decorated").to.equal(0);
	});

	it("(e) the Unlink of Zotero's own link popup leaves the address plain too", async function () {
		this.timeout(30000);
		const e = editor();
		const a = e.d.querySelector('a[href="' + POP + '"]');
		expect(a, "fixture link POP").to.be.ok;
		// A press on a button of Zotero's link popup, then its Unlink
		// (link.removeURL, as the popup's own button does).
		const pop = e.d.createElement("div");
		pop.className = "popup link-popup";
		const btn = e.d.createElement("button");
		pop.append(btn);
		e.d.body.append(pop);
		try {
			wv._wvPaPopupPress({ target: btn }, e.ne, e.fr);
			const ctx = wv._getNoteEditorLinkPlugin(e.d);
			expect(wv._positionCursorInLink(ctx.view, a)).to.be.ok;
			ctx.link.removeURL();
		}
		finally { pop.remove(); }
		const k = wv._wvPaKey(note);
		const got = await wvT.waitFor(() => (wv._wvPa.notes[k] || []).find((x) => x.a === POP) || null, 10000, 100);
		expect(got, "POP recorded").to.be.ok;
		expect(got.by).to.equal("unlink");
		expect(await wvT.waitFor(() => !stored().includes('href="' + POP + '"') ? true : null, 15000, 300), "the link left the stored note").to.be.ok;
	});

	it("(g) erasing a note drops its entry", async function () {
		this.timeout(30000);
		const n2 = new Zotero.Item("note");
		n2.libraryID = Zotero.Libraries.userLibraryID;
		n2.setNote("<p>" + C + "</p>");
		await n2.saveTx();
		const k2 = wv._wvPaKey(n2);
		wv._wvPaSet(n2, [C], true, "menu");
		expect(wv._wvPa.notes[k2], "entry made").to.be.ok;
		await n2.eraseTx();
		const gone = await wvT.waitFor(() => !wv._wvPa.notes[k2] ? true : null, 10000, 100);
		expect(gone, "entry dropped with the note").to.be.ok;
	});
});
