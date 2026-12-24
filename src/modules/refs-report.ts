// Module: "Report a Problem with This Reference…" (DEC-43, MJT 2026-12-10, his answers Q1-Q5; built on
// his word of 2026-12-15, "Build now, 1.4.0 if green"). The entry opens GitHub's issue form
// references.yml (.github/ISSUE_TEMPLATE/) in the user's browser, its fields filled in by id
// (lib/ref-report.ts builds the address); the user reviews everything there and submits it, or not.
// Zotero.launchURL on the click is all Weavero does: the form opens on GitHub with these fields filled in
// (the address carries them there), and nothing is public until the user submits it.
//
// WHERE IT IS (Q2 revised 2026-12-20, MJT 12:13-12:14: "I don't think it is useful to use the UI space
// for a report problems button", then "Right-click menus only (Recommended)"; until then Q2 of
// 2026-12-10, "Both menus + reader", put it in the reference card too): the last entry of the
// RIGHT-CLICK menus only --
//   - a References row's right-click (refs.ts _wvRefsSecRow: _wvRefsMenu with `report: "references"`,
//     or _wvRefsWebMenu with `report` for a reference in none of your libraries);
//   - a Cited by row's right-click (cited-by.ts _wvCbSecRow, _wvRefsMenu with `report: "cited-by"`);
//   - the reader's own right-click menu on an in-text citation (createViewContextMenu with a
//     `citation` overlay, or a PDF link Weavero ties to an entry of its list: refs-cards.ts).
// NOT in the reference card -- the menu a click opens: a margin mark or the grey ring
// (_wvRefsMarksDrawIn), a References row's dot (its ⋯ until MJT 2026-12-20 22:33), a Cited by
// row's ⋯ (_wvCbAct "more"). The menu of a feed item's copies (feeds.ts, feeds-badge.ts) has none: it
// is no reference.
//
// WHAT IT HOLDS (Q3): the reference as read, the work Weavero linked it to and the citing paper, each
// work by its DOI when it has one, else by its bibliographic fields (wvRefReportWorkText); the menu and
// the entry's place; Weavero's and Zotero's versions and the system. Never notes, tags, collections,
// file names or paths, the library's name, nor an attachment's title (often a file name): a standalone
// PDF without a parent item gives an empty "citing paper" for the user to fill in. GitHub only (Q4):
// no forum path, no copy button. The words (Q5): "Report a Problem with This Reference…", Title Case,
// the ellipsis because it opens a page, as Zotero's "Report Error…" (zotero.ftl report-error).

import { wvStr } from "../lib/l10n";
import { wvMenuItem, wvMenuItemByLabel, wvMenuSeparator } from "../lib/menu";
import { wvTimeout } from "../lib/timers";
import { wvLivePlugin } from "../lib/live";
import { WvRefReportWork, WvRefReportFields, wvRefReportUrl, wvRefReportDOI, wvRefReportWorkText, wvRefReportSafeUrl } from "../lib/ref-report";
import type { WvRefEntry } from "../lib/ref-list";

declare const Components: { utils: { waiveXrays<T>(o: T): T } };

/** The repository whose form opens (updates.ts has the same for the beta form). */
const REPO = "mjthoraval/Weavero";

/** Which menu a report comes from (the form's "Where" field starts with it). */
export type WvRefReportSurface = "references" | "references-unlinked" | "cited-by" | "citation";

/** What a report is about, as its caller knows it. `entry`: the reference list's entry (its text is
 *  the reference as Weavero read it); `refText`: a reference's text when there is no entry (Zotero's
 *  citation); `linked`: the item Weavero linked the reference to; `citing`: the paper that cites it,
 *  or the item whose attachment the reader shows. */
export interface WvRefReportSpec {
	surface: WvRefReportSurface;
	entry?: WvRefEntry | null;
	refText?: string;
	linked?: Zotero.Item | null;
	citing?: Zotero.Item | null;
	/** "12/45": the entry's place in the paper's list, when known. */
	place?: string;
}

/** A reader or the References section's stand-in (refs.ts _wvRefsLibCtx; cited-by.ts _wvCbSecCtx). */
interface RefsReportCtx {
	itemID?: number;
	libItemID?: number;
	/** The list is Crossref's, not the PDF's (refs-online.ts). */
	wvOnline?: string;
	type?: string;
	_internalReader?: { _primaryView?: unknown };
	_popupset?: Element | null;
}

interface RefsReportHost {
	_wvRefsOn(): boolean;
	_wvUpdInstalled(): string;
	_wvUpdOs(): string;
	_wvRefsEntriesNow?: Map<number, WvRefEntry[]>;
	_wvRefsCardFind?(reader: unknown, v: unknown, link: unknown): { entry: WvRefEntry } | null;
}

interface ReaderMenuEvent {
	append?(...items: Array<{ label: string; disabled?: boolean; onCommand(): void }>): void;
	reader?: RefsReportCtx;
	params?: { overlay?: unknown };
}

interface CitationOverlay {
	type?: string;
	references?: ArrayLike<{ text?: string }>;
}

const errText = (e: unknown) => (e as Error | null)?.message ?? String(e as string);

/** A field of `item`, "" when it has none or the read throws (a field the type lacks). */
function field(item: Zotero.Item, name: string): string {
	try { return String(item.getField(name, false, true) || "").trim(); }
	catch (e) { return ""; }
}

class _RefsReportMixin {
	/** `item` as a report names it: a regular item's own bibliographic fields; an attachment's or a
	 *  note's parent; null for a standalone attachment or note (its title is often a file name). The
	 *  DOI: the DOI field, else a "DOI:" line of Extra (only that line is read, as refs.ts
	 *  _wvRefsSelfDOIs does); the arXiv id: an arXiv "Archive ID", else an arXiv URL. */
	_wvRefsReportWork(item: Zotero.Item | null | undefined): WvRefReportWork | null {
		try {
			let it = item || null;
			if (it && !it.isRegularItem()) it = it.parentItem || null;
			if (!it || !it.isRegularItem()) return null;
			let doi = wvRefReportDOI(field(it, "DOI"));
			if (!doi) {
				const m = field(it, "extra").match(/^\s*DOI:\s*(\S+)/im);
				if (m) doi = wvRefReportDOI(m[1]);
			}
			const rawUrl = field(it, "url");
			// Only an http(s) link, without user name or password: never a file path or a credential.
			const url = wvRefReportSafeUrl(rawUrl);
			let arxiv = "";
			const aid = field(it, "archiveID");
			if (/^arxiv:/i.test(aid)) arxiv = aid.replace(/^arxiv:\s*/i, "");
			else {
				const m = rawUrl.match(/arxiv\.org\/(?:abs|pdf)\/([^?#\s]+?)(?:v\d+)?(?:\.pdf)?(?:[?#]|$)/i);
				if (m) arxiv = m[1];
			}
			const creators: string[] = [];
			try {
				for (const c of it.getCreators() as Array<{ firstName?: string; lastName?: string; name?: string }>) {
					const last = String(c.lastName || c.name || "").trim(), first = String(c.firstName || "").trim();
					if (last || first) creators.push(last && first ? last + ", " + first : last || first);
				}
			}
			catch (e) {}
			return {
				doi, title: field(it, "title"), creators, year: field(it, "year"),
				publication: field(it, "publicationTitle"), volume: field(it, "volume"), issue: field(it, "issue"),
				pages: field(it, "pages"), url, arxiv,
			};
		}
		catch (e) { return null; }
	}

	/** The paper a reader (or the References section's stand-in) shows: its attachment's parent. */
	_wvRefsReportCitingOf(ctx: RefsReportCtx | null | undefined): Zotero.Item | null {
		try {
			const id = (ctx && (ctx.libItemID || ctx.itemID)) || 0;
			const it = id ? Zotero.Items.get(id) : null;
			return it || null;
		}
		catch (e) { return null; }
	}

	/** The entry's place in its paper's list, "12/45", or "". */
	_wvRefsReportPlace(ctx: RefsReportCtx | null | undefined, entry: WvRefEntry | null | undefined): string {
		try {
			const P = this as unknown as RefsReportHost;
			const list = entry && ctx && ctx.itemID && P._wvRefsEntriesNow ? P._wvRefsEntriesNow.get(ctx.itemID) : null;
			const i = list ? list.indexOf(entry!) : -1;
			return i >= 0 ? (i + 1) + "/" + list!.length + (ctx!.wvOnline ? " list=Crossref" : "") : "";
		}
		catch (e) { return ""; }
	}

	/** The form's fields for `spec`. */
	_wvRefsReportFields(spec: WvRefReportSpec): WvRefReportFields {
		const P = this as unknown as RefsReportHost & _RefsReportMixin;
		const e = spec.entry || null;
		const where: string[] = ["menu=" + spec.surface];
		if (e && e.label) where.push("entry=" + String(e.label).trim());
		if (spec.place) where.push("place=" + spec.place);
		try {
			const pg = e && e.rects && e.rects[0] ? Number(e.rects[0][0]) : NaN;
			if (Number.isInteger(pg) && pg >= 0) where.push("page=" + (pg + 1));
		}
		catch (er) {}
		let weavero = "", os = "";
		try { weavero = String(P._wvUpdInstalled() || ""); } catch (er) {}
		try { os = String(P._wvUpdOs() || ""); } catch (er) {}
		return {
			reference: (e && e.text) || spec.refText || "",
			linked: wvRefReportWorkText(P._wvRefsReportWork(spec.linked)),
			paper: wvRefReportWorkText(P._wvRefsReportWork(spec.citing)),
			where: where.join(" "),
			weavero, zotero: String(Zotero.version || ""), os,
		};
	}

	/** The address of the pre-filled form for `spec` (opens nothing). */
	_wvRefsReportUrl(spec: WvRefReportSpec): string {
		return wvRefReportUrl(REPO, this._wvRefsReportFields(spec));
	}

	/** The entry's command: the form in the browser, through Zotero's own launcher. */
	_wvRefsReportOpen(spec: WvRefReportSpec): string | null {
		try {
			const url = this._wvRefsReportUrl(spec);
			Zotero.launchURL(url);
			return url;
		}
		catch (e) { Zotero.debug("[Weavero] references report err: " + errText(e)); return null; }
	}

	/** The entry at the end of a reference's menu `pop`, after a separator: words set at once (a menu is
	 *  sized by its first layout), the report made only on the click (`spec` is read then). */
	_wvRefsReportItem(doc: Document, pop: Element, spec: () => WvRefReportSpec): Element | null {
		try {
			wvMenuSeparator(doc, pop);
			const mi = wvMenuItem(doc, {
				label: wvStr("weavero-menu-refs-report", null, "label"),
				attrs: { "data-wv-refs-act": "report" },
				onCommand: () => {
					const lp = wvLivePlugin() as unknown as _RefsReportMixin | null;
					if (lp) lp._wvRefsReportOpen(spec());
				},
			}, pop);
			mi.setAttribute("tooltiptext", wvStr("weavero-refs-report-tip", null, "title"));
			return mi;
		}
		catch (e) { Zotero.debug("[Weavero] references report entry err: " + errText(e)); return null; }
	}

	/** The entry's tooltip in the reader's menu, which says what will be sent, as in the reference's own
	 *  menu (G-20261220-12): Zotero makes that menu from a label and a command only (reader.js
	 *  _openContextMenu), so the tooltip goes on as the menu opens. Guard: test/refs-report.spec.js. */
	_wvRefsReportTipArm(ps: Element | null | undefined, label: string) {
		if (!ps || typeof ps.addEventListener !== "function") return;
		const onShow = (ev: Event) => {
			const mi = wvMenuItemByLabel(ev.target, label) as Element | null;
			if (!mi) return;
			mi.setAttribute("tooltiptext", wvStr("weavero-refs-report-tip", null, "title"));
			off();
		};
		const off = () => ps.removeEventListener("popupshowing", onShow, true);
		ps.addEventListener("popupshowing", onShow, true);
		wvTimeout(off, 3000);
	}

	/** The reader's right-click menu on an in-text citation (createViewContextMenu): the entry when the
	 *  point is on one of Zotero's citations (its references' text) or on a PDF link Weavero ties to an
	 *  entry of its list (refs-cards.ts _wvRefsCardFind), in a PDF, with References on. */
	_wvRefsReportViewMenu(event: ReaderMenuEvent | null | undefined) {
		try {
			const P = this as unknown as RefsReportHost & _RefsReportMixin;
			if (!event || typeof event.append !== "function" || !event.reader || event.reader.type !== "pdf") return;
			if (!P._wvRefsOn()) return;
			const reader = event.reader;
			const Cu = Components.utils;
			const o = event.params && event.params.overlay ? Cu.waiveXrays(event.params.overlay as CitationOverlay) : null;
			if (!o || !o.type) return;
			let entry: WvRefEntry | null = null;
			let refText = "";
			if (o.type === "citation") {
				const texts: string[] = [];
				const refs = o.references;
				for (let k = 0; refs && k < Number(refs.length); k++) {
					const t = String((refs[k] && refs[k].text) || "").trim();
					if (t) texts.push(t);
				}
				refText = texts.join("\n");
			}
			else if (o.type === "internal-link" && typeof P._wvRefsCardFind === "function") {
				const ir = reader._internalReader ? Cu.waiveXrays(reader._internalReader) : null;
				const pv = ir && ir._primaryView ? Cu.waiveXrays(ir._primaryView) : null;
				const f = pv ? P._wvRefsCardFind(reader, pv, o) : null;
				entry = f ? f.entry : null;
			}
			if (!entry && !refText) return;
			const citingID = reader.itemID || 0;
			const place = entry ? P._wvRefsReportPlace(reader, entry) : "";
			const ent = entry, txt = refText;
			const label = wvStr("weavero-menu-refs-report", null, "label");
			P._wvRefsReportTipArm(reader._popupset, label);
			event.append({
				label,
				disabled: false,
				onCommand: () => {
					const lp = wvLivePlugin() as unknown as _RefsReportMixin | null;
					if (!lp) return;
					let citing: Zotero.Item | null = null;
					try { citing = citingID ? Zotero.Items.get(citingID) || null : null; } catch (e) {}
					lp._wvRefsReportOpen({ surface: "citation", entry: ent, refText: txt, citing, place });
				},
			});
		}
		catch (e) { Zotero.debug("[Weavero] references report (reader menu) err: " + errText(e)); }
	}
}

const _refsReportDescriptors = Object.getOwnPropertyDescriptors(_RefsReportMixin.prototype);
delete (_refsReportDescriptors as { constructor?: unknown }).constructor;
export const refsReportMethods = _refsReportDescriptors;
