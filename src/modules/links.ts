// Module: links (outgoing references), the mirror of Backlinks (MJT
// 2026-10-27, "Ok for the proposed plan"; work/links-feature-plan): where
// an item LINKS OUT. The data is the backlinks index read the other way
// round (backlinks.ts `outBySource`): a paper's section lists the
// references written in its notes and in its attachments' annotations, one
// row each, in two lines -- the note or annotation that carries it, then
// the item it points at, each drawn as the Related section draws an item
// (2026-10-29). A count popup heads each source and shows the TARGET in its
// rows -- its icon, its paper's title, what the reference is ("Link",
// "Citation p. 7", "Quoted annotation p. 4") and where inside that paper it
// points ("→ PDF p. 5") -- over the source's words around it; the hover
// card shows both. A reference nothing resolves (its item gone, or its group
// library not in this profile) is listed greyed and never counted; it
// heals by itself when such an item lands.
//
// Everything here is DERIVED: links, citations and quotes are plain Zotero
// data; nothing is stored. The section registers through the descriptor
// helpers of backlinks.ts and shares its sheet, card, keys and menus.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvSectionPaper } from "../lib/section-paper";
import { wvHtmlEl, wvPopupHost, winOf } from "../lib/dom";
import { wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvItemsTreeEls, wvMainWins } from "../lib/windows";
import { wvLinkGlyphUri, WV_PAPER_SIDE_VIEWBOX, wvLinkSideBody, WV_HEAD_VIEWBOX, wvLinkHeadBody } from "../lib/link-glyph";
import { WV_AMBER_LIGHT, WV_AMBER_DARK, wvAmberHalfIconUri } from "./constants";
import { wvParseCollectionLink, wvCollChain, wvCollPathText, wvCollTrashed } from "../lib/coll-link";
import { WvSectionDesc, WvLkRow, WvBlEnd, wvBlCardFoot, wvBlBodyRegister, wvBlBodyForget, wvBlCardHide, wvBlCardHost, wvBlAnnText, wvBlTargetHl, wvBlModelRefAt, wvBlRowOfModelRef } from "./backlinks";
import { wvStr, wvZoteroLabel, wvZoteroText } from "../lib/l10n";
import { wvItemsLock, wvItemsLockedTip } from "../lib/unsaved";
import type { WvOpenWhere } from "../lib/keys";

/** A note citation node and a quoted annotation node, as the note editor
 *  draws them (its node views set the class alone) or as a note's stored
 *  HTML holds them (the data attribute). The editor draws an image
 *  annotation with neither (div.regular-image): in an open editor the row
 *  behind a node comes from the model (_wvLkHoverRow), never from these. */
const LK_CITATION_SEL = ".citation, [data-citation]";
const LK_QUOTE_SEL = ".highlight, .underline, [data-annotation]";

declare const Zotero: any;

export const WV_LK_PANE_ID = "weavero-links";
const LK_MENU_ID = "wv-links-menu";

/** The glyph: the links chain with the arrow pointing OUT of it
 *  (lib/link-glyph.ts), painted as the Backlinks one is per surface. */
export const WV_LK_ICON_CONTEXT = wvLinkGlyphUri("context-fill", 16, "out");
/** The section HEADER's icon: the same chain and arrow drawn on the 16-px grid it is shown at
 *  (hicon140; lib/link-glyph.ts wvLinkHeadBody), not the 24-unit glyph shrunk to 16 px. */
const LK_ICON_16_LIGHT = wvAmberHalfIconUri(16, WV_HEAD_VIEWBOX, (p) => wvLinkHeadBody(p, "out"), "#5a5a5a", WV_AMBER_LIGHT);
const LK_ICON_16_DARK = wvAmberHalfIconUri(16, WV_HEAD_VIEWBOX, (p) => wvLinkHeadBody(p, "out"), "#c8c8c8", WV_AMBER_DARK);
/** The side navigation's icon: Weavero's amber lower half among Zotero's own icons (g5cf.5,
 *  MJT 2026-12-10; design skill §2.6), as in the section's header. */
const LK_SIDE_LIGHT = wvAmberHalfIconUri(20, WV_PAPER_SIDE_VIEWBOX, (p) => wvLinkSideBody(p, "out"), "#5a5a5a", WV_AMBER_LIGHT);
const LK_SIDE_DARK = wvAmberHalfIconUri(20, WV_PAPER_SIDE_VIEWBOX, (p) => wvLinkSideBody(p, "out"), "#c8c8c8", WV_AMBER_DARK);

const LK_SECTION: WvSectionDesc = {
    paneID: WV_LK_PANE_ID,
    inst: "_wvLkPaneKey", glob: "_wvLkPaneKey", at: "_wvLkUnregisteredAt", timer: "_wvLkRegisterTimer",
    header: { l10nID: "weavero-links-header", icon: LK_ICON_16_LIGHT, darkIcon: LK_ICON_16_DARK },
    sidenav: { l10nID: "weavero-links-sidenav", icon: LK_SIDE_LIGHT, darkIcon: LK_SIDE_DARK },
    bodyXHTML: '<html:div class="wv-lk-body"></html:div>',
    hooks: { init: "_wvLkHookInit", destroy: "_wvLkHookDestroy", itemChange: "_wvLkHookItemChange", render: "_wvLkHookRender", asyncRender: "_wvLkHookAsyncRender" },
    enabled: (p) => { try { return !!p._getEnableLinks() && !p._wvConnSecDesignOne(); } catch (e) { return false; } },
};

const isAnn = (it: any) => !!(it && it.isAnnotation && it.isAnnotation());
const isNote = (it: any) => !!(it && it.isNote && it.isNote());

class _LinksMixin {
    _wvLkInit() { this._wvLkApplySectionPref(); }

    _wvLkDestroy() {
        const self: any = this;
        try { self._wvBlUnregisterSectionFor(LK_SECTION); } catch (e) {}
        self._wvLkCountCache = null;
        for (const w of wvMainWins()) {
            try { const m = w.document.getElementById(LK_MENU_ID); if (m) m.remove(); } catch (e) {}
        }
    }

    /** The section registered or not: its pref, and the design chosen (connections.ts). */
    _wvLkSectionSync() {
        const P = this as unknown as { _wvBlRegisterSectionFor(d: WvSectionDesc): boolean; _wvBlUnregisterSectionFor(d: WvSectionDesc): void };
        if (LK_SECTION.enabled(this)) P._wvBlRegisterSectionFor(LK_SECTION);
        else P._wvBlUnregisterSectionFor(LK_SECTION);
    }

    /** Register or unregister the section after the pref it follows. */
    _wvLkApplySectionPref() {
        const self: any = this;
        this._wvLkSectionSync();
        self._wvConnSecSync();
        // The reader cards' Links buttons follow the switch (2026-10-28).
        try { self._wvBlRefreshReaders(); } catch (e) {}
        // A Has Item Links chip follows the switch (dormant while it is
        // off): redraw the chip bar and re-apply, as Has Backlinks does.
        try {
            const g = self._filterState && self._filterState.groups;
            if (g && g.some((x: any) => x && x.hasItemLinks != null)) {
                self._renderFilterBar();
                self._applyItemsListFilter({ deliberate: true });
            }
        } catch (e) {}
    }

    // ---- the section's hooks (thin dispatchers to the live instance) -----

    _wvLkHookInit({ body, doc, refresh }: any) {
        const self: any = this;
        try {
            self._wvBlEnsureFtl(doc.defaultView);
            self._wvBlEnsureStyle(doc);
            wvBlBodyRegister(body, refresh);
        } catch (e) {}
    }

    _wvLkHookDestroy({ body }: any) {
        try { wvBlBodyForget(body); } catch (e) {}
    }

    _wvLkHookItemChange({ body, doc, item, setEnabled, setL10nArgs }: any) {
        const self: any = this;
        try {
            // Not for a feed item (backlinks.ts _wvBlHookItemChange, 2026-11-22).
            const ok = !!(item && !item.isFeedItem && (
                (item.isRegularItem && item.isRegularItem())
                || (item.isAttachment && item.isAttachment())
                || isNote(item) || isAnn(item)));
            setEnabled(ok);
            if (ok) this._wvLkHeader(body, doc, setL10nArgs, item, self._wvBlReady());
        } catch (e) { try { setEnabled(false); } catch (e2) {} }
    }

    // A render with no item leaves the section as it is (a section rebuilt
    // in a background tab has none until the tab is selected; backlinks.ts).
    _wvLkHookRender({ body, item, doc, setL10nArgs }: any) {
        const self: any = this;
        try {
            if (!item || !self._wvBlReady()) return;
            this._wvLkRenderBody(body, item, doc);
            this._wvLkHeader(body, doc, setL10nArgs, item);
        } catch (e) {}
    }

    async _wvLkHookAsyncRender({ body, item, doc, setL10nArgs }: any) {
        const self: any = this;
        try {
            if (!item) return;
            const shown = wvSectionPaper(body), of = shown();
            await self._wvBlEnsure();
            await self._wvBlLoadFor(item, "links");
            if (!body.isConnected || shown() !== of) return;
            this._wvLkRenderBody(body, item, doc);
            this._wvLkHeader(body, doc, setL10nArgs, item);
        } catch (e) {}
    }

    /** The section's header for `item`, over the whole item: the resolved
     *  references in the title (MJT 2026-10-30, "Show the total number
     *  instead in the title"), the broken ones beside it ($broken); then the
     *  counts beside the title -- its own (a note's, an annotation's), its
     *  notes' and its annotations' links, the internal ones -- the window's
     *  filter on them (pane-scope.ts). The broken references keep the
     *  section open (not `empty`) when nothing resolves. Before the index is
     *  built: 0, and `empty` left alone. */
    _wvLkHeader(body: any, doc: any, setL10nArgs: any, item: any, ready = true) {
        const self: any = this;
        const c = ready ? self._wvLkSectionCounts(item) : null;
        const sec = body && body.closest ? body.closest("collapsible-section") : null;
        // The title counts the resolved links alone ("16 Links"); the broken
        // ones have their count at the end of the counts (MJT 2026-10-30,
        // "Can you put a broken link icon and make it a toggle at the end?").
        self._wvBlSetHeader(body, doc, setL10nArgs, c ? c.all : 0, c ? c.broken : null);
        // The counts by their icons (MJT 2026-10-29, "I would like to use
        // the icons as filter toggles"; 2026-10-30, the item's own first);
        // the links and Zotero's references by theirs; the internal links,
        // by theirs ("option 4 with an icon"); the broken links last.
        try {
            const f = c ? self._wvScopeFilterIn(sec, "links") : null;
            self._wvScopeSetCounts(self._wvScopeSectionTitle(body), c && self._wvScopeHasChildren(item) ? c.lv : null, "In",
                c ? { n: c.loops, of: c.all, what: "links" } : null, f ? { kind: "links", sec, f, item } : null,
                c ? { refs: c.refs, broken: c.broken } : null);
        } catch (e) {}
    }

    // ---- the hover card where the reference is written -----------------
    // (LK_CITATION_SEL / LK_QUOTE_SEL: the nodes as the editor draws them,
    // or as a note's stored HTML holds them.)
    // MJT 2026-11-03: "Hovering on a Zotero link in a note or an annotation,
    // or a Note Citation in a note should display a similar preview as in
    // the item pane" (intake: the note editors and the reader sidebar's
    // annotation comments). The card is the Item Links row's
    // (backlinks.ts _wvBlCardShow), opened on the node as drawn where the
    // text is read -- a zotero:// anchor or Weavero's own link span, a note
    // citation node, a quoted annotation node -- in the chrome window of
    // whatever frame holds it (blCardHost). The index row behind the node
    // gives the reference and its target: by address for a link (the k-th
    // of that address when a note writes it twice); a citation or a quote in
    // an open editor by its identity in the editor's model (GitHub #79), in
    // stored-form HTML by order (the index lists them in text order). The note editor's
    // hook is in note-editor.ts (its mousemove, after the rows' rest), the
    // sidebar's in reader.ts (_renderPreviewPanel, _wvBlCardHover).

    /** The nearest node a card can stand for, from an event target. The
     *  editor DRAWS a citation and a highlight through node views that set
     *  the class alone (note-editor node-views/citation.js, highlight.js;
     *  the `data-citation` / `data-annotation` attributes are the stored
     *  form, nodes.js toDOM), so the classes are what to match there. */
    _wvLkHoverNode(target: any): any {
        try {
            let t = target;
            if (t && t.nodeType === 3) t = t.parentNode;
            if (!t || !t.closest) return null;
            return t.closest('a[href^="zotero://"], [data-wv-href^="zotero://"], [data-href^="zotero://"], ' + LK_CITATION_SEL + ", " + LK_QUOTE_SEL);
        } catch (e) { return null; }
    }

    _wvLkHoverKind(node: any): "link" | "citation" | "quote" | null {
        try {
            if (!node || !node.matches) return null;
            if (node.matches(LK_CITATION_SEL)) return "citation";
            if (node.matches(LK_QUOTE_SEL)) return "quote";
            if (node.matches("a[href], [data-wv-href], [data-href]")) return "link";
        } catch (e) {}
        return null;
    }

    /** The index row behind `node` in `srcItem`'s text; `scope` is where
     *  that text is drawn (a comment's preview, a tree cell: stored-form
     *  HTML), the nodes counted in it; none for a note's open editor. */
    _wvLkHoverRow(node: any, srcItem: any, scope?: any): WvLkRow | null {
        try {
            if (!node || !srcItem) return null;
            const rows: WvLkRow[] = (this as any)._wvLkOut(srcItem) || [];
            if (!rows.length) return null;
            // Its library not loaded: no card this time, loaded for the next.
            const loaded = (r: WvLkRow | null | undefined): WvLkRow | null => {
                if (r && r.away) { void (this as unknown as { _wvBlLoadFor(i: unknown, k: string): Promise<void> | null })._wvBlLoadFor(srcItem, "links"); return null; }
                return r || null;
            };
            const root = scope || node.ownerDocument;
            const kind = this._wvLkHoverKind(node);
            const hrefOf = (n: any) => String(n.getAttribute("href") || n.getAttribute("data-wv-href") || n.getAttribute("data-href") || "").trim();
            if (kind === "link") {
                const href = hrefOf(node);
                if (!/^zotero:\/\//i.test(href)) return null;
                const same = Array.from(root.querySelectorAll("a[href], [data-wv-href], [data-href]")).filter((n: any) => hrefOf(n) === href);
                const k = Math.max(0, same.indexOf(node));
                const hits = rows.filter((r) => r.entry.ref === "link" && r.entry.url === href);
                return loaded(hits[k] || hits[0]);
            }
            // A quote or a citation in a note's open editor: by its identity
            // in the editor's model (backlinks.ts wvBlModelRefs). The editor
            // draws an image annotation with no class or attribute a selector
            // can tell, so the position among the nodes a selector found was
            // one row off per image before a quote (GitHub #79, 2026-12-11).
            // Once the model answers, the position path is never taken: that
            // path is the bug, and a node the index does not hold yet (typed
            // since) gets no card rather than a neighbour's.
            if (!scope) {
                const m = wvBlModelRefAt(node);
                if (m) return m.i >= 0 ? loaded(wvBlRowOfModelRef(rows, m.refs, m.i)) : null;
            }
            if (!kind) return null;
            // Stored-form HTML (no editor): every quote and citation carries
            // its data attribute, images included.
            const all = Array.from(root.querySelectorAll(kind === "citation" ? LK_CITATION_SEL : LK_QUOTE_SEL));
            const k = all.indexOf(node);
            const hits = rows.filter((r) => r.entry.ref === kind);
            return loaded(hits[k >= 0 ? k : 0]);
        } catch (e) { return null; }
    }

    /** Whether `node` has a card to show: a citation or a quote always (no
     *  tooltip of its own to give back), a link when the index has its row
     *  or it selects a collection that is there. A hook that takes a node
     *  over -- and puts its address tooltip away -- asks this first, so a
     *  link with no card keeps its tooltip (a saved search's, a library's, a
     *  gone collection's, an address the index does not read): until
     *  1.3.0-trial1202.15 a collection link showed nothing at all (MJT
     *  2026-12-04, screenshot of "Collection RainDrone" in a note). */
    _wvLkHoverHasCard(node: Element | null, srcItem: Zotero.Item | null, scope?: ParentNode): boolean {
        try {
            if (!this._wvLkCardOn()) return false;
            const kind = this._wvLkHoverKind(node);
            if (!kind) return false;
            if (kind !== "link") return true;
            return !!(this._wvLkHoverRow(node, srcItem, scope) || this._wvLkCollOf(node));
        } catch (e) { return false; }
    }

    /** The collection a link node selects (lib/coll-link.ts, Zotero's own
     *  select routes), when it is in this profile and out of the trash; null
     *  otherwise. A collection in the trash -- itself or a parent, Zotero's
     *  Delete Collection moves it there -- has no row a click can select, so
     *  its link keeps the address tooltip, as a gone one does (review of
     *  2026-12-04: `getByLibraryAndKey` returns it, and it got the card). */
    _wvLkCollOf(node: Element | null): Zotero.Collection | null {
        try {
            if (!node || !node.getAttribute) return null;
            const href = String(node.getAttribute("href") || node.getAttribute("data-wv-href") || node.getAttribute("data-href") || "");
            const cl = wvParseCollectionLink(href);
            if (!cl) return null;
            // A group not in this profile: no library, no card.
            const libID: number | false = cl.group == null ? Zotero.Libraries.userLibraryID : Zotero.Groups.getLibraryIDFromGroupID(cl.group);
            if (!libID || !Zotero.Libraries.get(libID)) return null;
            const coll: Zotero.Collection | false = Zotero.Collections.getByLibraryAndKey(libID, cl.key);
            if (!coll) return null;
            const parentOf = (c: Zotero.Collection) => (c.parentID ? Zotero.Collections.get(c.parentID) || null : null);
            if (wvCollTrashed(coll, parentOf, (c) => !!c.deleted)) return null;
            return coll;
        } catch (e) { return null; }
    }

    /** The card for the reference `node` stands for; true when there is
     *  one. The node carries what the card reads, as a row does. */
    _wvLkHoverCardShow(node: any, srcItem: any, scope?: any): boolean {
        try {
            // The Item Links switch, wherever the card opens: every hook
            // calls through here, so a switch flipped after a node was wired
            // still holds (MJT 2026-11-03).
            if (!this._wvLkCardOn()) return false;
            const row = this._wvLkHoverRow(node, srcItem, scope);
            if (!row) {
                // A collection link names no item, so the index has no row
                // for it: its own card (MJT 2026-12-04).
                const coll = this._wvLkHoverKind(node) === "link" ? this._wvLkCollOf(node) : null;
                if (!coll) return false;
                this._wvLkCollCardShow(node, coll);
                return true;
            }
            // The Item Links card, source on the left: a reference read where
            // it is written goes out from here. Only a Backlinks card is
            // mirrored (from dev.169 to 1.0.0-beta.4-dev.4 this opened that one).
            node._wvLkRow = row;
            (this as any)._wvLkCardShow(node);
            return true;
        } catch (e) { Zotero.debug("[Weavero] link hover card err: " + e); return false; }
    }

    /** The card hidden, wherever `node`'s frame opened it. */
    _wvLkHoverCardHide(node: any): boolean {
        try { return wvBlCardHide(wvBlCardHost(node).doc); } catch (e) { return false; }
    }

    // The items list (MJT 2026-11-03, "I also want the Zotero hover preview
    // in the items list"): a zotero:// address drawn as a Weavero span in
    // the tree -- an annotation's comment, a note annotation's text, a
    // note's first line (pane.ts _markCellLinks) -- gets the card, the row's
    // item its source. Zotero rebuilds a row's cells in place on every
    // render (itemTree.jsx renderItem: `div.innerHTML = ""`), so each new
    // span is wired as it is drawn, with the rows' rest and dismissal
    // (backlinks.ts _wvBlCardHover). Its address tooltip goes when it has a
    // card: the card says more (the tree's restore, pane.ts; a link with no
    // card keeps it, MJT 2026-12-04).

    /** The card for a tree span, its row's item the source; true when shown.
     *  The row's index is the DISPLAYED one (virtualized-table.jsx
     *  `-row-<index>`); `itemsView.getRow` reads the row provider, which a
     *  Weavero filter translates (itemTree.jsx getRow), in the span's own
     *  window. */
    _wvTreeLkCardShow(span: any): boolean {
        try {
            const src = this._wvTreeLkSrc(span);
            return !!src && this._wvLkHoverCardShow(span, src.item, src.scope);
        } catch (e) { return false; }
    }

    /** Whether a tree span has a card (`_wvLkHoverHasCard`, its row's item
     *  the source): the tree's tooltip restore (pane.ts) takes the address
     *  tooltip off only then, so a link with no card keeps it -- a
     *  collection gone, a saved search, a library (MJT 2026-12-04). */
    _wvTreeLkCardHas(span: Element): boolean {
        try {
            const src = this._wvTreeLkSrc(span);
            return !!src && this._wvLkHoverHasCard(span, src.item, src.scope);
        } catch (e) { return false; }
    }

    /** A tree span's source -- its row's note or annotation -- and the cell
     *  its text is drawn in. */
    _wvTreeLkSrc(span: Element): { item: Zotero.Item; scope: ParentNode } | null {
        try {
            const row = span && span.closest && span.closest(".row");
            const m = row && /-row-(\d+)$/.exec(row.id || "");
            if (!m) return null;
            const win = span.ownerDocument.defaultView as (Window & { ZoteroPane?: { itemsView?: { getRow(i: number): { ref?: Zotero.Item } | null } } }) | null;
            const view = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            const r = view && view.getRow(parseInt(m[1], 10));
            const item = r && r.ref;
            if (!item || !(item.isAnnotation() || item.isNote())) return null;
            return { item, scope: span.closest(".cell") || row! };
        } catch (e) { return null; }
    }

    /** Whether the card opens where a reference is written -- a note's
     *  editor, the reader sidebar, the items list: the Item Links section's
     *  switch, the card being its row's (MJT 2026-11-03, "users who don't
     *  like it can disable it"; until dev.172 only the items list asked). */
    _wvLkCardOn(): boolean {
        try { return !!(this as any)._getEnableLinks(); } catch (e) { return false; }
    }

    /** Wire the card on the tree's zotero:// spans not yet wired; idempotent
     *  (keyed listeners), run at the end of each cell-marking pass. */
    _wvTreeLkCardWire(doc: any) {
        try {
            if (!this._wvLkCardOn()) return;
            // Every library tab's tree (a Zotero with its own windows has one per tab).
            for (const tree of wvItemsTreeEls(doc)) {
                // No expando to skip a wired span: the keyed listeners are the
                // record, and a reloaded instance re-wires what an old one left.
                for (const span of tree.querySelectorAll(".row .wv-url-span.wv-link-zotero") as any) {
                    // The address tooltip is taken off at the hover, by the
                    // tree's restore (pane.ts), and only when the span has a
                    // card: a link with none keeps it (MJT 2026-12-04; until
                    // 1.3.0-trial1202.15 it went here, for every span).
                    (this as any)._wvBlCardHover(span, "lkcard", (lp: any) => lp._wvTreeLkCardShow(span));
                }
            }
        } catch (e) { Zotero.debug("[Weavero] tree link card wire err: " + e); }
    }

    // ---- rows ------------------------------------------------------------

    /** The row's title line: the target's paper (a standalone note or
     *  attachment is its own), or why the reference is broken. */
    _wvLkRowHead(r: WvLkRow): string {
        const self: any = this;
        if (!r.target) return wvStr("weavero-bl-broken", { why: r.broken === "library" ? "library" : "item" });
        try {
            const owner = self._wvBlOwnerOf(r.target) || r.target;
            const t = isNote(owner) ? owner.getNoteTitle() : owner.getDisplayTitle();
            return t || wvStr("weavero-common-untitled");
        } catch (e) { return wvStr("weavero-common-untitled"); }
    }

    /** What the reference is, as the Backlinks rows say it
     *  (backlinks.ts _wvBlRowLabel). */
    _wvLkRowLabel(r: WvLkRow): string {
        return (this as any)._wvBlRowLabel(r.entry, r.target);
    }

    /** Where inside its paper the reference points ("→ PDF p. 5",
     *  "→ annotation p. 4", "→ note"); "" at the paper itself. */
    _wvLkChip(r: WvLkRow): string {
        const self: any = this;
        if (!r.target) return "";
        try { return self._wvBlChip(r.entry, r.target, self._wvBlOwnerOf(r.target) || r.target) || ""; } catch (e) { return ""; }
    }

    /** The section row's two lines (MJT 2026-10-29): the note or annotation
     *  the reference is written in, then the item it points at, each drawn
     *  as the Related section draws an item (backlinks.ts `_wvBlEnd`); a
     *  broken one's second line says why, by a plain box. */
    _wvLkPair(doc: any, r: WvLkRow, cont = false): { from: WvBlEnd; to: WvBlEnd; lead: "from"; cont: boolean; mark: "zotero" | "cite" } {
        const self: any = this;
        // The reference's kind, the row's arrow's colour (backlinks.ts blArrow).
        let mark: "zotero" | "cite" = "zotero";
        try { mark = self._wvBlRefKind(r.entry, r.target).mark; } catch (e) {}
        // The target's line, the other end: no file name (backlinks.ts
        // `_wvBlEnd`, MJT 2026-11-02 "Same for the target of links").
        const to: WvBlEnd = r.target ? self._wvBlEnd(doc, r.target, self._wvBlWhere(r.entry, r.target), false) : { icon: this._wvLkIcon(doc, r), main: this._wvLkRowHead(r) };
        // This item's end, the source, leads -- named once over its links
        // (`cont`, MJT 2026-10-29: "the logic for all sections is to show the
        // current item as first line").
        return { from: self._wvBlEnd(doc, r.src), to, lead: "from", cont, mark };
    }

    /** The target's own icon (an annotation in its colour, a note, an
     *  attachment, the item type); a plain box for a broken reference. */
    _wvLkIcon(doc: any, r: WvLkRow): any {
        const self: any = this;
        if (!r.target) return wvHtmlEl(doc, "span", "wv-bl-kind wv-lk-kind-broken");
        return self._wvBlIcon(doc, r.target);
    }

    /** Fill `body` with `item`'s outgoing references; returns the number
     *  resolved (the header's count). "section" (the item pane, the
     *  default) and "subtree": the item's notes and its attachments'
     *  annotations, notes first by title, then annotations in reading
     *  order, the rows in text order. "own": the item alone. In the section
     *  and the count popups alike (MJT 2026-11-02) each source heads its
     *  rows, as the Tags and Related sections head a part (backlinks.ts
     *  `_wvBlHeadGroup`; MJT 2026-10-30, "Option (b)"), each row its target's
     *  line with the arrow down to it, no annotated text, no excerpt (the
     *  card's). A broken reference is drawn greyed in place, not counted,
     *  shown or not by the header's broken count (hidden by default). A
     *  note's or an annotation's own section heads its rows "This item",
     *  each keeping its arrow (MJT 2026-11-03, "keep the "This item" header
     *  ... because the links color now add another information"; from
     *  2026-10-30 to dev.171 it named no source and drew no arrow). */
    _wvLkRenderBody(body: any, item: any, doc: any, scope: "section" | "own" | "subtree" = "section"): number {
        const self: any = this;
        try {
            let host: any = body.querySelector && body.querySelector(".wv-lk-body");
            if (!host) {
                host = body.classList && body.classList.contains("wv-lk-body") ? body : wvHtmlEl(doc, "div", "wv-lk-body", undefined, body);
            }
            wvBlCardHide(doc);
            while (host.firstChild) host.removeChild(host.firstChild);
            if (!item) return 0;
            // The section lists the links that pass the window's filter on
            // its header's counts, by where they are written -- the item
            // itself, its notes, its annotations (pane-scope.ts _wvScopePass;
            // MJT 2026-10-30, "just the same filtering as in the items list");
            // an item with nothing below it is not filtered by level. A
            // broken link -- never an internal one -- is a row as the others
            // are, shown as the broken count says.
            const f = scope === "section" ? self._wvScopeFilterIn(host, "links") : null;
            const lv = !!self._wvScopeHasChildren(item);
            const sources: any[] = self._wvLkSourcesUnder(item, scope === "own" ? "own" : "subtree");
            const levelOf = (src: any) => src.id === item.id ? "own" : self._wvScopeLevelOf(src);
            const passes = (src: any, r: WvLkRow) => self._wvScopePass(f, levelOf(src), !!(r.target && r.entry.internal), lv, !r.target, r.entry.ref);
            // A count popup draws as the section does (MJT 2026-11-02, "I
            // find the display of links from a click on count numbers in the
            // count columns is too complex to read. Keep the same format as
            // in the item pane"): the same source headings and rows. Until
            // dev.147 a popup drew its rows' long form (labels, chips,
            // excerpts).
            const compact = true;
            const cmp = (a: string, b: string) => { try { return Zotero.localeCompare(a, b); } catch (e) { return a < b ? -1 : a > b ? 1 : 0; } };
            const titleOf = (it: any) => { try { return String(it.getNoteTitle() || ""); } catch (e) { return ""; } };
            sources.sort((a, b) => {
                const ra = isAnn(a) ? 1 : 0, rb = isAnn(b) ? 1 : 0;
                if (ra !== rb) return ra - rb;
                if (ra) return cmp(String(a.annotationSortIndex || ""), String(b.annotationSortIndex || "")) || a.id - b.id;
                return cmp(titleOf(a), titleOf(b)) || a.id - b.id;
            });
            const onKey = self._wvBlKeyHandler(host, doc);
            let n = 0;
            // The section's source headings are the Tags and Related
            // sections' (`_wvBlHeadGroup`); a note's or an annotation's own
            // reads "This item".
            const group = (parent: any, src: any, count: number) => {
                if (compact) {
                    const box = self._wvBlHeadGroup(doc, parent, src, item);
                    box._wvBlSetN(count);
                    return box;
                }
                const box = wvHtmlEl(doc, "div", "wv-bl-group", undefined, parent);
                const head = wvHtmlEl(doc, "div", "wv-bl-owner", undefined, box);
                head.appendChild(self._wvBlIcon(doc, src));
                let title = "";
                try { title = self._wvCountSourceLabel(src, item) || ""; } catch (e) { title = ""; }
                title = title || wvStr("weavero-common-untitled");
                wvHtmlEl(doc, "span", "wv-bl-title", title, head);
                const chip = self._wvCountHeadChip(doc, head, src, item);
                head.title = title + (chip ? " · " + chip : "");
                // Its share, as the Backlinks popup's part headings carry
                // theirs (2026-10-28).
                wvHtmlEl(doc, "span", "wv-lk-group-n", String(count), head);
                head.addEventListener("click", (ev: any) => {
                    ev.stopPropagation();
                    try { const p = self._wvBlOpenSource(src, null, { from: head }); if (p && typeof p.catch === "function") p.catch(() => {}); } catch (e) {}
                });
                head.addEventListener("contextmenu", (ev: any) => { ev.preventDefault(); ev.stopPropagation(); self._wvBlOpenMenu(ev, src, self._wvBlOwnerOf(src) || src, item); });
                return box;
            };
            const draw = (parent: any, r: WvLkRow) => {
                    const row = self._wvBlMakeRow(doc, parent, {
                        cls: "wv-lk-row wv-bl-ref-" + r.entry.ref + (r.target ? "" : " wv-lk-broken"),
                        ...(compact
                            ? { pair: this._wvLkPair(doc, r, true) }
                            : { icon: this._wvLkIcon(doc, r), head: this._wvLkRowHead(r), label: this._wvLkRowLabel(r), chip: this._wvLkChip(r) }),
                        // The annotation it is aimed at, its highlighted text
                        // (the chip's "→ annotation p. N"); popups only.
                        targetHl: r.target ? wvBlTargetHl(r.target, self._wvBlOwnerOf(r.target) || null) : null,
                        // A link inside its own item, counted and marked
                        // (MJT 2026-10-29, "Try option 2").
                        internal: r.target && r.entry.internal ? this._wvLkRowHead(r) : null,
                        annText: wvBlAnnText(r.src),
                        segs: r.entry.excerpt.segs,
                        compact,
                        open: (where: WvOpenWhere, rowEl?: any) => self._wvLkOpen(r, { where, win: winOf(row), from: rowEl || row }),
                        menu: (ev: any) => self._wvLkOpenMenu(ev, r),
                        card: (el: any) => self._wvLkCardShow(el),
                        onKey,
                    });
                row._wvLkRow = r;
                row._wvBlItem = item;
                return row;
            };
            // Each source's rows in the text's order, a broken one in its
            // place (MJT 2026-10-30, "1a": the broken count a filter toggle;
            // until dev.120 they sat in one collapsed row at the end).
            for (const src of sources) {
                const shown = (self._wvLkOut(src) as WvLkRow[]).filter((r) => !r.away && passes(src, r));
                if (!shown.length) continue;
                const box = group(host, src, shown.length);
                for (const r of shown) { draw(box, r); if (r.target) n++; }
            }
            return n;
        }
        catch (e) { Zotero.debug("[Weavero] links render err: " + e); return 0; }
    }

    /** A click follows the reference. A note target opens in a tab -- the
     *  note-tab invariant: ZoteroPane.openNote with openInWindow false, in
     *  the row's own main window -- or, with Shift or a middle click, in a
     *  note window; Better Notes' `zotero://note/` form goes through the
     *  link handler, which hands it to that plugin (its workspace, `?line=`).
     *  Any other link opens as written (page, annotation, wvpos); a
     *  citation selects the cited item; a quote opens the quoted
     *  annotation in its file; a broken reference shows where it is written. */
    async _wvLkOpen(r: WvLkRow, opts: { newWindow?: boolean; where?: WvOpenWhere | null; win?: any; from?: any } = {}) {
        const self: any = this;
        try {
            if (!r) return;
            // Where (open-where.ts, MJT 2026-11-17): Shift a new window, Ctrl/Cmd
            // beside the row's tab, the middle button a tab in the background;
            // `newWindow` is the older callers'.
            const where: WvOpenWhere = opts.where || (opts.newWindow ? "window" : "here");
            const from = opts.from || null;
            if (!r.target) { await self._wvBlOpenSource(r.src, r.entry, { where, from }); return; }
            const t = r.target;
            // A link as written goes through the link handler, placed as asked
            // (a window: Zotero's Shift rule on its item first, below).
            const viaLink = async (url: string, w2: WvOpenWhere) => {
                if (w2 === "here") await self.handleZoteroURI(url);
                else await self._wvOpenTarget(opts.win || null, { url }, w2, from);
            };
            if (r.entry.ref === "link" && /^zotero:\/\/note\//i.test(r.entry.url)) { await viaLink(r.entry.url, where); return; }
            if (isNote(t)) {
                if ((where === "beside" || where === "background") && await self._wvOpenTarget(opts.win || null, { item: t }, where, from)) return;
                const w = (opts.win && opts.win.ZoteroPane) ? opts.win : Zotero.getMainWindow();
                if (w && w.ZoteroPane && typeof w.ZoteroPane.openNote === "function") await w.ZoteroPane.openNote(t.id, { openInWindow: where === "window" });
                return;
            }
            if (where === "window" && await self._wvOpenItemInNewWindow(t)) return;
            const w3: WvOpenWhere = where === "window" ? "here" : where;
            if (r.entry.ref === "link") { await viaLink(r.entry.url, w3); return; }
            if (r.entry.ref === "quote" || isAnn(t)) {
                const link = self._buildOpenLink(t);
                if (link) { await viaLink(link, w3); return; }
            }
            if ((w3 === "beside" || w3 === "background") && await self._wvOpenTarget(opts.win || null, { item: t }, w3, from)) return;
            self._wvBlOpenItem(t, "select");
        } catch (e) { Zotero.debug("[Weavero] links open err: " + e); }
    }

    /** The link to copy: a link as written (a broken one too); a citation's
     *  item as a select link; a quote's annotation as an open link. */
    _wvLkLinkOf(r: WvLkRow): string | null {
        const self: any = this;
        if (r.entry.ref === "link" || !r.target) return r.entry.url;
        try { return r.entry.ref === "quote" ? self._buildOpenLink(r.target) : self._buildSelectLink(r.target); } catch (e) { return null; }
    }

    /** The row menu: Show in Library (the target), Copy Link, Show in
     *  Source (the note scrolled to the reference, the annotation in its
     *  file), Add as Related -- the source's item and the target, Zotero's
     *  symmetric relation, never automatic. */
    _wvLkOpenMenu(ev: any, r: WvLkRow) {
        const self: any = this;
        try {
            const from = ev.target, doc = from.ownerDocument;   // the row: Show in Source opens in its window
            const tag = self._wvWireTag();
            let menu: any = doc.getElementById(LK_MENU_ID);
            if (menu && menu.getAttribute("data-wv-tag") !== tag) { menu.remove(); menu = null; }
            if (!menu) {
                menu = doc.createXULElement("menupopup");
                menu.id = LK_MENU_ID;
                menu.setAttribute("data-wv-tag", tag);
                wvPopupHost(doc).appendChild(menu);
            }
            while (menu.firstChild) menu.removeChild(menu.firstChild);
            const t = r.target;
            // Zotero's own "Show in Library" (backlinks.ts _wvBlOpenMenu).
            wvZoteroLabel(wvMenuItem(doc, { disabled: !t, onCommand: () => self._wvBlOpenItem(t, "select") }, menu), wvZoteroText("general-show-in-library"));
            wvMenuItem(doc, {
                l10n: { id: "weavero-menu-ref-copy-link" },
                onCommand: () => { const link = this._wvLkLinkOf(r); if (link) Zotero.Utilities.Internal.copyTextToClipboard(link); },
            }, menu);
            wvMenuItem(doc, {
                l10n: { id: "weavero-menu-ref-show-in-source" },
                onCommand: () => { try { const p = self._wvBlOpenSource(r.src, r.entry, { from }); if (p && typeof p.catch === "function") p.catch(() => {}); } catch (e) {} },
            }, menu);
            const owner = self._wvBlOwnerOf(r.src) || r.src;
            wvMenuSeparator(doc, menu);
            wvItemsLock(wvMenuItem(doc, { l10n: { id: "weavero-menu-ref-add-related" }, disabled: !self._wvBlCanRelate(owner, t), onCommand: () => self._wvBlAddRelated(owner, t, doc.defaultView) }, menu),
                wvItemsLockedTip([owner, t]));
            menu.openPopupAtScreen(ev.screenX, ev.screenY, true);
        } catch (e) { Zotero.debug("[Weavero] links menu err: " + e); }
    }

    /** The hover card: the source's lineage and the reference on the left,
     *  the target's lineage on the right -- or, for a broken reference, the
     *  address as written and why (backlinks.ts _wvBlCardLineage). */
    _wvLkCardShow(row: any) {
        const self: any = this;
        const r: WvLkRow = row._wvLkRow;
        if (!r) return;
        self._wvBlCardOpen(row, (card: any, doc: any) => {
            self._wvBlCardLineage(card, doc, { srcItem: r.src, src: r.entry, target: r.target, broken: r.broken, url: r.entry.url });
            wvHtmlEl(doc, "div", "wv-bl-card-foot", wvBlCardFoot(), card);
        });
    }

    /** The hover card of a collection link (MJT 2026-12-04, "Card for
     *  collections (Recommended)"): the collection's lineage as a link card
     *  draws an item's (backlinks.ts _wvBlCardNode) -- its library on top,
     *  each parent collection under it, the collection last, with how many
     *  items it holds --, each line with the icon Zotero's Libraries and
     *  Collections section gives it (librariesCollectionsBox.js _buildRow:
     *  getCSSIcon("library" | "library-group" | "collection"), the classes
     *  `icon icon-css icon-<name>` that Zotero's rules draw); then what a
     *  click does. The click itself is the link's, unchanged. */
    _wvLkCollCardShow(node: Element, coll: Zotero.Collection) {
        const host = this as unknown as WvLkCardOpener;
        host._wvBlCardOpen(node, (card: HTMLElement, doc: Document) => {
            const chain = wvCollChain(coll, (c) => (c.parentID ? Zotero.Collections.get(c.parentID) || null : null));
            const libID = coll.libraryID;
            // The library's name as Zotero's own rows show it (`Library.name`;
            // Zotero.Libraries.getName is deprecated, libraries.js).
            let libName = "", group = false;
            try {
                const lib = Zotero.Libraries.get(libID);
                libName = String((lib && lib.name) || "");
                group = !!lib && lib.libraryType === "group";
            } catch (e) {}
            const box = wvHtmlEl(doc, "div", "wv-lk-coll", undefined, card);
            box.setAttribute("aria-label", wvCollPathText(libName, chain.map((c) => String(c.name || ""))));
            const line = (icon: string, name: string, depth: number, leaf: boolean) => {
                const n = wvHtmlEl(doc, "div", "wv-bl-card-node", undefined, box);
                n.setAttribute("data-depth", String(Math.min(depth, 3)));
                n.setAttribute("data-kind", icon === "collection" ? "collection" : "library");
                if (leaf) n.setAttribute("data-wv-leaf", "true");
                // Zotero's own icon element, drawn by Zotero's rules (src-ts-dom.md,
                // "To SHOW a Zotero icon elsewhere"); the card sizes the box.
                wvHtmlEl(doc, "span", "icon icon-css icon-" + icon + " wv-bl-kind", undefined, n);
                const body = wvHtmlEl(doc, "div", "wv-bl-card-node-body", undefined, n);
                wvHtmlEl(doc, "div", "wv-bl-card-node-main", name, body);
                return body;
            };
            line(group ? "library-group" : "library", libName, 0, false);
            chain.forEach((c, i) => {
                const body = line("collection", String(c.name || ""), i + 1, i === chain.length - 1);
                if (i !== chain.length - 1) return;
                const n = wvLkCollItemCount(c);
                if (n != null) wvHtmlEl(doc, "div", "wv-bl-card-node-sub", wvStr("weavero-coll-card-items", { count: n }), body);
            });
            wvHtmlEl(doc, "div", "wv-bl-card-foot", wvStr("weavero-coll-card-foot"), card);
        });
    }
}

/** What the card opener of backlinks.ts gives this module. */
interface WvLkCardOpener {
    _wvBlCardOpen(row: Element, fill: (card: HTMLElement, doc: Document) => void): void;
}

/** How many items `coll` holds, as Zotero counts them for the collection's
 *  own menu (zoteroPane.js, the collection menu's hasItems): with "Show
 *  Items from Subcollections" on, the items of its subcollections too
 *  (`getDescendents(false, "item", false)`, each item once), else its own
 *  (`getChildItems(true)`); none in the trash. Null when Zotero cannot say
 *  (its items not loaded). */
function wvLkCollItemCount(coll: Zotero.Collection): number | null {
    try {
        if (Zotero.Prefs.get("recursiveCollections")) {
            const ids = new Set<number>();
            // Flat (`nested` false) and of the one type asked: items only,
            // an item in two subcollections listed twice (collection.js).
            for (const d of coll.getDescendents(false, "item", false) as Array<{ id: number }>) ids.add(d.id);
            return ids.size;
        }
        return coll.getChildItems(true, false).length;
    } catch (e) { return null; }
}

const _linksDescriptors = Object.getOwnPropertyDescriptors(_LinksMixin.prototype);
delete (_linksDescriptors as any).constructor;
export const linksMethods = _linksDescriptors;
// The section, for the list of the Connections window (connections-window.ts).
export { LK_SECTION as WV_LK_SECTION };
