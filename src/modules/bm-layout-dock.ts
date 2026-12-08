// Module: bm-layout-dock -- bookmarks layout "Under the Collection Tree" (plan section B.4; APPROVED
// block, MJT 2026-12-05): the bookmarks in a block of their own UNDER the collections tree, above
// Zotero's tags splitter, looking and acting like Zotero's Tag Selector -- a splitter to size it, a
// grip to fold it, and a bar at its BOTTOM holding the filter field and the funnel, [⌕ field][F].
// No Bookmarks button (dropdownButton false: its menus and drag source stay, bookmarks.ts), nothing
// added to the collections toolbar, so the Researchers button is never among these controls.
//
// ROUGH PROTOTYPE (plan section D, step 1). Works: the block with its splitter (size kept per
// window) and its grip (fold, per window), the shared list (folders, click, middle click, hover
// card, right-click menus, drag and drop: bookmarks-pane.ts), the bottom bar with the always-open
// field and the funnel and its chips (bookmarks.ts _bmRenderTools). Stubs: Sort and New Folder in
// the funnel's panel (today: New Folder from the list's right-click menu; Sort unreachable here,
// a sort chosen elsewhere still applies), the collections funnel's chip (Show only / Hide), the
// Tab-key path into the block, keyboard folding.
//
// SPIKE D0 (read from Zotero's code, 2026-12-05; nothing run): where the block goes beside
// Zotero's tags splitter. libraryView.js (Zotero 11) builds the column as [toolbar][shim]
// [#zotero-collections-tree-container flex=1 > #zotero-collections-tree][#zotero-tags-splitter
// collapse="after"][#zotero-tag-selector-container]. Two places:
//   A. inside the tree container, after the tree -- CHOSEN. The tags splitter keeps its own two
//      neighbours, so a drag of it trades the tags' height against the tree AND the dock together
//      (the Tag Selector behaves as without Weavero), its collapse and Weavero's Tag Selector
//      handle (pane.ts _wvApplyTagSelectorHandle, a ResizeObserver on the splitter's previous
//      sibling) are untouched. The container is a flex column (_virtualized-table.scss
//      `.virtualized-table-container { display: flex; flex-direction: column }`) whose `> div`
//      (the tree) is `flex: 1; overflow: hidden`: the tree takes what the dock leaves, and an
//      inline height our splitter writes on it is overridden by that flex basis. The tree
//      re-measures by itself: virtualized-table.jsx observes its own element with a
//      ResizeObserver (componentDidMount).
//   B. between the container and the tags splitter -- not taken: the tags splitter's closest
//      neighbour would be the dock, so dragging it would resize the bookmarks instead of the tree,
//      and a folded dock (a fixed band) would be what the tags splitter tries to move.
// Zotero 10 builds the same column in zoteroPane.xhtml (BMP_TREE_BOX finds the container on both,
// bookmarks-pane.ts); its geometry was NOT re-read for this prototype.
//
// The block's bottom edge and a short window (bmlT2 triage F, 2026-12-05; read from Zotero's code,
// not measured live):
//   - Zotero's tags splitter (collapse="after") reaches UP into the tree's container: its box
//     starts `calc(1px - var(--draggable-size))` above the container's end (_splitter.scss:1-12,
//     46-48), a transparent grab band (z-index 1) of 4 px (compact) or 7 px (comfortable, Zotero's
//     default: prefs uiDensity, _splitter.scss:21-35); with the Tag Selector closed
//     (state="collapsed") there is none. Zotero's own tree runs under that band; the dock's bar
//     (its field, its funnel) and the folded grip did too, so a press on their lower edge dragged
//     the Tag Selector. The block keeps the band free with a bottom margin of its width
//     (--wv-dk-band).
//   - The container's floor is Zotero's `height: 5.2em` (_collection-tree.scss:66-68; a flex item's
//     automatic minimum is at most its specified size), about 62 px: below the tree's floor plus the
//     dock's DK_MIN_H. There the dock overflowed the container into the Tag Selector's area. Now
//     the tree keeps DK_TREE_MIN (Zotero's tree first), the dock keeps the height the user gave it
//     while the tree has more than its floor, then gives way, scrolling its list (bookmarks-pane.ts
//     `.wv-bmp-list` overflow-y auto, the host `overflow: clip`), down to DK_MIN_H, and below that
//     to whatever the container leaves: its floor is min(DK_MIN_H, the container less the tree's
//     floor, the splitter and the band), a percentage of the container's flexed height.
//
// Splitter rule (src-ts-ui.md, "Decorating a XUL splitter"): the splitter has no child; the grip
// is the dock's own first child (a band like the Tag Selector's 8-px top padding, its pill the
// one Weavero's Tag Selector handle draws, constants.ts `.wv-ts-handle::before`), so it gets its
// own clicks; a drag writes inline heights on the container's children (the tree, the dock): the
// dock's is read back at mouseup, the tree's is taken off at unmount.
//
// State: `by.dock` = { folded?: true, h?: number } (absent: open, DK_DEFAULT_H px).
//
// Guard: test/bm-layout-dock.spec.js, test/bookmarks-layouts.spec.js (the contract).

import type { WvBmHost, WvBmLayout, WvBmLayoutState, WvBmWin } from "./bm-layouts";
import { wvLivePlugin } from "../lib/live";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";

/** The live plugin, at event time (a listener on a node this layout built). */
const wvBmLive = (): WvBmHost | null => wvLivePlugin() as WvBmHost | null;

const DK_ID = "dock";
const DK_DEFAULT_H = 180;
/** The bar (~30 px) and about one row under the grip. The floor a splitter drag stops at; in a
 *  short container the block goes below it (header: "a short window"). */
const DK_MIN_H = 72;
/** The tree's floor under the dock: two rows. With the dock's splitter (1 px net: its margins take
 *  back all but 1 px of its box, _splitter.scss:1-12) and the widest band (7 px) it fits in Zotero's
 *  own floor for the container, 5.2em = 62.4 px at Zotero's 12-px font. */
const DK_TREE_MIN = 48;
/** On the column while a layout is mounted there (bm-layouts.ts WV_BM_LAYOUT_ATTR: a literal here,
 *  bm-layouts.ts imports this module). */
const DK_ATTR = "data-wv-bm-layout";

/** The window's dock state, as read back. */
interface WvDkState { folded: boolean; h: number | null }

function dkNorm(raw: unknown): WvDkState {
    const d = (raw && typeof raw === "object" ? raw : {}) as WvBmLayoutState;
    const h = typeof d.h === "number" && Number.isFinite(d.h) && d.h >= DK_MIN_H ? Math.round(d.h) : null;
    return { folded: d.folded === true, h };
}

/** Only what differs from the defaults. */
function dkCompact(st: WvDkState): WvBmLayoutState | null {
    const out: WvBmLayoutState = {};
    if (st.folded) out.folded = true;
    if (st.h && st.h !== DK_DEFAULT_H) out.h = st.h;
    return Object.keys(out).length ? out : null;
}

function dkSet(win: WvBmWin, change: (st: WvDkState) => void) {
    const p = wvBmLive();
    if (!p) return;
    const st = dkNorm(p._wvBmpLayoutState(win, DK_ID));
    change(st);
    p._wvBmpSetLayoutState(win, DK_ID, dkCompact(st) || {});
}

// Keyed on the column's layout ([attr]); the shared sheet (bookmarks-pane.ts BMP_CSS) gives the host
// `flex: 1 1 auto` (1 class): these out-rank it. The bar copies the Tag Selector's filter pane
// (_tagSelector.scss `.tag-selector-filter-pane` 0 8px, `.tag-selector-filter-container` border-top
// panedivider, gap 4px); the field carries Zotero's 16-px magnifier at its start, as Zotero's
// search-textbox draws it (_search.scss `::part(search-icon)`, 6 px in).
const DK = '[data-wv-bm-layout="dock"]';
// The band: Zotero's tags splitter's reach into the container, --draggable-size less 1 px, per
// density (_splitter.scss:21-35; uiProperties.js puts zoteroUIDensity on the window's root), none
// with the Tag Selector closed (state="collapsed", _splitter.scss:6-10). The host's floor is a
// percentage of the container's flexed height (a column flex item of a definite column); were it
// ever unresolved, the floor counts as 0 there (CSS 2 min-height): the block still never passes the
// container, only a splitter drag could then make it smaller than DK_MIN_H.
const DK_CSS = `
${DK} { --wv-dk-band: 4px; }
[zoteroUIDensity="comfortable"] ${DK} { --wv-dk-band: 7px; }
${DK}:has(> [id^="zotero-tags-splitter"][state="collapsed"]) { --wv-dk-band: 0px; }
${DK} .wv-bmpane.wv-bml-dock-host { flex: 0 1 auto; margin-bottom: var(--wv-dk-band);
    min-height: min(${DK_MIN_H}px, calc(100% - ${DK_TREE_MIN + 1}px - var(--wv-dk-band))); }
${DK} :is(#zotero-collections-tree, .zotero-collections-tree) { min-height: ${DK_TREE_MIN}px; }
${DK} .wv-bml-dock-splitter[orient="vertical"] { border-top: 0; border-bottom: var(--material-border-quarternary);
    margin-top: calc(1px - var(--draggable-size)); margin-bottom: -1px; }
${DK} .wv-bml-dock-grip { flex: none; display: flex; align-items: center; justify-content: center; height: 10px;
    cursor: pointer; }
${DK} .wv-bml-dock-grip::before { content: ""; width: 32px; height: 4px; border-radius: 2px; background: var(--fill-tertiary); }
${DK} .wv-bml-dock-grip:hover::before { background: var(--fill-secondary); }
${DK} .wv-bml-dock-host > .wv-bmp-tools { display: none; }
${DK} .wv-bml-dock-bar { flex: none; padding: 0 8px; border-top: var(--material-panedivider); }
${DK} .wv-bml-dock-bar > .wv-bm-actions { display: none !important; }
${DK} .wv-bml-dock-bar .wv-bm-search { display: flex; align-items: center; gap: 4px; padding: 4px 0; }
${DK} .wv-bml-dock-bar .wv-bm-search-input { padding-inline-start: 26px;
    background-image: url("chrome://zotero/skin/16/universal/magnifier.svg"); background-repeat: no-repeat;
    background-position: left 6px center; background-size: 16px 16px;
    -moz-context-properties: fill, fill-opacity; fill: var(--fill-secondary); }
${DK} .wv-bml-dock-bar .wv-bm-search-input:-moz-locale-dir(rtl) { background-position: right 6px center; }
${DK}[data-wv-bmp-mode="folded"] .wv-bml-dock-splitter { display: none !important; }
${DK}[data-wv-bmp-mode="folded"] .wv-bmpane.wv-bml-dock-host { flex: none !important; height: auto !important; min-height: 0;
    border-top: var(--material-panedivider); }
${DK}[data-wv-bmp-mode="folded"] .wv-bml-dock-host > :is(.wv-bmp-list, .wv-bmp-now, .wv-bml-dock-bar) { display: none !important; }
/* The Feeds view (TRIAL, feeds tab; merge of lefttabs): the tree alone. The dock sits inside the
   tree's container, out of the shared sheet's reach (bookmarks-pane.ts BMP_CSS hides a host that
   is the column's child). */
${DK}[data-wv-bmp-mode="feeds"] :is(.wv-bml-dock-splitter, .wv-bmpane.wv-bml-dock-host) { display: none !important; }
`;

/** The grip: a band at the dock's top, its pill folding and unfolding the dock. */
function dkBuildGrip(win: WvBmWin): Element {
    const grip: Element = wvHtmlEl(win.document, "div", "wv-bml-dock-grip");
    grip.setAttribute("role", "button");
    grip.addEventListener("click", (e: Event) => {
        try {
            if ((e as MouseEvent).button !== 0) return;
            e.stopPropagation();
            dkSet(win, (st) => { st.folded = !st.folded; });
        }
        catch (err) {}
    });
    return grip;
}

/** The bar at the dock's bottom: the tools are drawn into it (toolsBox). Escape in an EMPTY field
 *  only leaves it: the shared field closes its row on that key (bookmarks.ts _bmRenderTools), and
 *  the dock's field is always there, as the Tag Selector's. Taken in capture, before the field. */
function dkBuildBar(win: WvBmWin): Element {
    const bar: Element = wvHtmlEl(win.document, "div", "wv-bml-dock-bar");
    bar.addEventListener("keydown", (e: Event) => {
        try {
            const k = e as KeyboardEvent;
            const t = k.target as HTMLInputElement | null;
            if (k.key !== "Escape" || !t || !t.classList || !t.classList.contains("wv-bm-search-input") || t.value) return;
            k.stopPropagation();
            k.preventDefault();
            t.blur();
        }
        catch (err) {}
    }, true);
    return bar;
}

/** The splitter between the tree and the dock: a drag's end keeps the dock's height for the window
 *  (the splitter captures the mouse, so the release lands on it). */
function dkBuildSplitter(win: WvBmWin, sfx: string, tag: string): Element {
    const s = win.document.createXULElement("splitter");
    s.id = "wv-bml-dock-splitter" + sfx;
    s.className = "wv-bml-dock-splitter";
    s.setAttribute("orient", "vertical");
    s.setAttribute("resizebefore", "closest");
    s.setAttribute("resizeafter", "closest");
    s.setAttribute("data-wv-tag", tag);
    s.addEventListener("mouseup", () => {
        try {
            const host = s.nextElementSibling;
            if (!host || !host.classList.contains("wv-bmpane") || !host.isConnected) return;
            const h = Math.round(host.getBoundingClientRect().height);
            dkSet(win, (st) => {
                if (st.folded || !(h >= DK_MIN_H) || h === (st.h || DK_DEFAULT_H)) return;
                st.h = h;
            });
        }
        catch (e) {}
    });
    return s;
}

export const bmLayoutDock: WvBmLayout = {
    id: "dock",
    built: true,
    rowsIn: "host",
    dropdownButton: false,
    css: DK_CSS,
    // No "+" in the dock: the list's right-click menu adds.
    emptyL10n: "weavero-lt-bm-empty",
    // Row 1 (New Folder, Sort, the magnifier) is drawn and hidden by the sheet; the search row is
    // the bar: [field][funnel], the funnel at the field's end (no funnelAfter: no magnifier button
    // to stand beside -- the field shows Zotero's magnifier at its start). No blurClose: the field
    // stays.
    toolsOpts: { noAdd: true },
    norm: (raw) => dkCompact(dkNorm(raw)),
    mount(p, ctx) {
        const { win, colPane, tag, sfx } = ctx;
        const tb = p._wvBmpTreeBox(colPane);
        if (!tb) return null;
        // The host last in the tree container (spike D0, place A), the splitter right before it.
        const host = p._wvBmpEnsure(win, colPane, null, tb);
        if (!host) return null;
        host.classList.add("wv-bml-dock-host");
        let sp = tb.querySelector(":scope > .wv-bml-dock-splitter");
        if (sp && sp.getAttribute("data-wv-tag") !== tag) { try { sp.remove(); } catch (e) {} sp = null; }
        if (!sp) sp = dkBuildSplitter(win, sfx, tag);
        if (host.previousElementSibling !== sp) tb.insertBefore(sp, host);
        // Inside the host (it goes with it; a host of another instance is built anew): the grip
        // first, the bar last, the shared list between them.
        let grip = host.querySelector(":scope > .wv-bml-dock-grip");
        if (!grip) grip = dkBuildGrip(win);
        if (host.firstElementChild !== grip) host.insertBefore(grip, host.firstElementChild);
        let bar = host.querySelector(":scope > .wv-bml-dock-bar");
        if (!bar) bar = dkBuildBar(win);
        if (host.lastElementChild !== bar) host.appendChild(bar);
        return host;
    },
    apply(p, ctx) {
        const { win, colPane } = ctx;
        const st = dkNorm(ctx.st);
        p._wvBmpSetMode(win, colPane, st.folded ? "folded" : "open");
        // The field is always there (the Tag Selector's): the tools draw the search row while the
        // window's filter state says it is open. Put back to closed at unmount, so another layout
        // does not inherit an open row.
        try { const fs = p._wvBmpFs(win); if (!fs.searchOpen) fs.searchOpen = true; } catch (e) {}
        const host = p._wvBmpHostOf(colPane) as (Element & ElementCSSInlineStyle) | null;
        if (!host) return;
        const h = `${st.h || DK_DEFAULT_H}px`;
        if (host.style.height !== h) host.style.height = h;
        const grip = host.querySelector(":scope > .wv-bml-dock-grip");
        if (grip) {
            const tip = wvStr("weavero-bmpane-fold-tip", { folded: st.folded ? "yes" : "no" });
            if (grip.getAttribute("title") !== tip) grip.setAttribute("title", tip);
            grip.setAttribute("aria-expanded", st.folded ? "false" : "true");
        }
    },
    unmount(p, win, colPane) {
        const was = colPane.getAttribute(DK_ATTR) === DK_ID;
        const tb = p._wvBmpTreeBox(colPane);
        const hadSplitter = !!(tb && tb.querySelector(":scope > .wv-bml-dock-splitter"));
        for (const el of Array.from(colPane.querySelectorAll(".wv-bml-dock-splitter, .wv-bml-dock-grip, .wv-bml-dock-bar"))) {
            try { el.remove(); } catch (e) {}
        }
        for (const host of Array.from(colPane.querySelectorAll(".wv-bmpane.wv-bml-dock-host")) as Array<Element & ElementCSSInlineStyle>) {
            try { host.classList.remove("wv-bml-dock-host"); host.style.removeProperty("height"); } catch (e) {}
        }
        // A drag of our splitter wrote an inline height on the tree (every child of the
        // splitter's box, src-ts-ui.md): Zotero sets none there, so it goes.
        if (tb && hadSplitter) {
            for (const tree of Array.from(tb.children) as Array<Element & ElementCSSInlineStyle>) {
                try { if (!/(^| )wv-/.test(tree.className || "") && tree.style && tree.style.height) tree.style.removeProperty("height"); } catch (e) {}
            }
        }
        // The window's search row back to closed (apply opened it), unless it holds a text.
        if (was) {
            try {
                const fs = p._wvBmpFs(win);
                if (fs.searchOpen && !fs.text) fs.searchOpen = false;
            } catch (e) {}
        }
    },
    toolsBox: (p, colPane) => {
        const host = p._wvBmpHostOf(colPane);
        return host ? host.querySelector(":scope > .wv-bml-dock-bar") : null;
    },
    row2Box: () => null,
    // Ctrl/Cmd+F in the column stays Zotero's collections search, unless the focus is already in
    // the dock (the tree is in view: the column's search is the tree's).
    focusSearch: (p, win, colPane) => {
        const host = p._wvBmpHostOf(colPane);
        const a = win.document.activeElement;
        if (!host || !a || !host.contains(a)) return false;
        return p._wvBmpFocusSearch(win, colPane);
    },
};
