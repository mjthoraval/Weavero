// One XUL menuitem builder (survey 2026-10-06 §4 #10). Thirteen `mk`
// lambdas built a menuitem by hand -- label, an icon class or image, an
// acceltext, a disabled flag, a command handler wrapped in its own
// try/catch -- each a little differently. The handler's own extras (stop
// propagation, hide the popup first, resolve the live plugin) stay in the
// caller's handler; what every item shares is here.

import { wvL10n } from "./l10n";
import { wvListen } from "./listen";
import { wvLivePlugin } from "./live";
import { winOf } from "./dom";
import { wvWinType } from "./windows";

export interface WvMenuItemSpec {
    /** A label that is DATA (a name, a title): Weavero's own words go in
     *  `l10n` (weavero.ftl; test/menus-l10n.spec.js). */
    label?: string;
    /** Fluent id (+ args): weavero.ftl's, linked into the document first, or
     *  one of Zotero's (lib/l10n.ts wvL10n). */
    l10n?: { id: string; args?: any };
    /** Classes to add, as one string of space-separated names or a list. */
    cls?: string | string[];
    /** An `image` attribute (chrome:// url) -- adds `menuitem-iconic`. */
    image?: string;
    /** A class that carries the icon (`--menuitem-icon` in a sheet) -- adds `menuitem-iconic`. */
    iconClass?: string;
    acceltext?: string;
    disabled?: boolean;
    checked?: boolean;
    /** Extra attributes, verbatim. */
    attrs?: { [name: string]: string };
    /** The command handler; a thrown error is logged, a returned promise's
     *  rejection too (never left unhandled). */
    onCommand?: (ev: any) => any;
}

/** A XUL `menuitem` from `spec`, appended to `parent` when given. */
export function wvMenuItem(doc: any, spec: WvMenuItemSpec, parent?: any): any {
    const mi: any = doc.createXULElement("menuitem");
    if (spec.label != null) mi.setAttribute("label", spec.label);
    if (spec.l10n) wvL10n(mi, spec.l10n.id, spec.l10n.args);
    const classes: string[] = [];
    if (spec.cls) classes.push(...(Array.isArray(spec.cls) ? spec.cls : String(spec.cls).split(/\s+/)).filter(Boolean));
    if (spec.image) { wvMenuImage(mi, spec.image); classes.push("menuitem-iconic"); }
    if (spec.iconClass) classes.push("menuitem-iconic", spec.iconClass);
    for (const c of classes) mi.classList.add(c);
    if (spec.acceltext) mi.setAttribute("acceltext", spec.acceltext);
    if (spec.disabled) mi.setAttribute("disabled", "true");
    if (spec.checked) { mi.setAttribute("type", "checkbox"); mi.setAttribute("checked", "true"); }
    if (spec.attrs) for (const k of Object.keys(spec.attrs)) mi.setAttribute(k, spec.attrs[k]);
    if (spec.onCommand) {
        const fn = spec.onCommand;
        mi.addEventListener("command", (ev: any) => {
            try {
                const r = fn(ev);
                if (r && typeof r.catch === "function") r.catch((e: any) => Zotero.debug("[Weavero] menu command err: " + e));
            }
            catch (e) { Zotero.debug("[Weavero] menu command err: " + e); }
        });
    }
    if (parent) {
        parent.appendChild(mi);
        // Put into a menu that is open (or was opened once): drawn at once by
        // toolkit menu.js, after its popupshowing -- load its icon now.
        if (spec.image) wvMenuIconsEagerOwned(mi);
    }
    return mi;
}

/** An item icon URL from Zotero (`item.getImageSrc()`,
 *  `Zotero.ItemTypes.getImageSrc(type)`) made loadable. Zotero's kebab-case
 *  conversion puts no dash between two capital runs, so `attachmentPDFLink` /
 *  `attachmentEPUBLink` become `attachment-pdflink.svg` / `-epublink.svg`,
 *  files the skin does not have (`attachment-pdf-link.svg`): a linked PDF or
 *  EPUB drew an empty square in every Weavero menu and bookmark row that took
 *  the raw URL (menu audit 2026-12-13, Zotero 11.0-beta.10; MJT 2026-12-14
 *  "fix in Weavero"). Every Weavero use of an item's icon URL goes through
 *  this. Guard: test/menu-linked-icons.spec.js. */
export function wvAttIconFix(src: string | null | undefined): string {
    if (!src) return "";
    return String(src).replace(/attachment-(pdf|epub)link(@\dx)?\.svg$/i, "attachment-$1-link$2.svg");
}

/** `item.getImageSrc()` through wvAttIconFix; "" when it has none or throws. */
export function wvItemIconURL(item: { getImageSrc?: () => string } | null | undefined): string {
    try {
        return item && typeof item.getImageSrc === "function" ? wvAttIconFix(item.getImageSrc()) : "";
    }
    catch (_) {
        return "";
    }
}

/** The menu entries whose `image` Weavero set (wvMenuImage). Kept here, not
 *  as an attribute: Weavero also puts its icon on one of Zotero's own entries
 *  (the tab menu's Show in Library, pane.ts), which a `data-wv*` mark would
 *  pass off as Weavero's (menus-l10n.spec.js / l10n-fit.spec.js audit such
 *  entries). Weak: a menu that goes away takes its entries with it. */
const wvMenuImgEntries = new WeakSet<Element>();
/** The window listener's key (wvMenuIconsWire). */
const WV_MENU_ICONS_KEY = "menuIconsEager";

/** THE way Weavero gives a XUL `menu` / `menuitem` its `image` icon (the
 *  `*-iconic` class stays the caller's). Zotero 11 (Firefox 153) draws the
 *  attribute as an `<html:img loading="lazy">`, which Firefox 153 ESR can leave
 *  unloaded for good in a popup (Mozilla bug 2084270, wontfix on ESR 153): the
 *  16-px box is laid out, nothing is drawn (the reference card's empty band,
 *  MJT 2026-12-02). The entry is remembered as Weavero's, so the window's
 *  popupshowing pass (wvMenuIconsWire) loads its icon at once -- and only
 *  Weavero's: Zotero's own `image` menus (Move To, Locate, the reader's
 *  colours) are left as Zotero draws them. An entry already drawn gets its
 *  icon now. Guard: test/menu-icons-eager.spec.js (also: no other
 *  `setAttribute("image"` in the bundle). */
export function wvMenuImage(el: Element | null | undefined, url: string): void {
    if (!el) return;
    el.setAttribute("image", url);
    wvMenuImgEntries.add(el);
    wvMenuIconsEagerOwned(el);
    // Windows the wiring tables do not cover (the hidden-collections manager,
    // Settings): wired at first use. Main, reader and note windows are wired
    // by their own tables, which also own the listener's undo
    // (window-wiring.ts "menu-icons-eager", reader.ts _ensureNoteWindowTabStrip).
    try {
        const w = winOf(el);
        if (!WV_TABLE_WINDOWS.includes(wvWinType(w))) wvMenuIconsWire(w);
    } catch (e) {}
}
const WV_TABLE_WINDOWS = ["navigator:browser", "zotero:reader", "zotero:note"];

/** Load at once the icon of every Weavero entry (wvMenuImage) at or under
 *  `root`. toolkit menu.js puts the img as the entry's own child
 *  (MozMenuItem.fragment, MozMenu.render). */
export function wvMenuIconsEagerOwned(root: Element | null | undefined): void {
    try {
        if (!root || typeof root.querySelectorAll !== "function") return;
        for (const img of Array.from(root.querySelectorAll("img.menu-icon[loading='lazy']"))) {
            const host = img.parentElement;
            if (!host || !wvMenuImgEntries.has(host)) continue;
            try { img.setAttribute("loading", "eager"); } catch (e) {}
        }
    } catch (e) {}
}

/** One BUBBLE-phase `popupshowing` listener on `win`: it runs after every
 *  builder of the popup (Zotero's, Weavero's) and after toolkit menu.js's
 *  window CAPTURE pass that renders the popup's entries (their img made), and
 *  before the popup's first layout (XUL makes its frames after the event).
 *  Never at popupshown: by then the lazy check has run. A submenu gets its
 *  own pass when its popupshowing bubbles here. `tag` defaults to the live
 *  instance's (wvListen replaces another instance's listener). */
export function wvMenuIconsWire(win: EventTarget | null | undefined, tag?: string): void {
    try {
        if (!win || typeof win.addEventListener !== "function") return;
        let t = tag;
        if (!t) {
            const p: { _wvWireTag?: () => string } | null = wvLivePlugin();
            t = p && typeof p._wvWireTag === "function" ? p._wvWireTag() : "";
        }
        if (!t) return;
        wvListen(win, WV_MENU_ICONS_KEY, "popupshowing", wvMenuIconsOnShowing, false, t);
    } catch (e) {}
}

function wvMenuIconsOnShowing(e: Event & { originalTarget?: EventTarget | null }): void {
    try {
        wvMenuIconsEagerOwned((e.originalTarget || e.target) as Element | null);
    } catch (er) {}
}

/** Load every `image` icon under `root` (a menupopup, open or about to open)
 *  at once. Zotero 11 (Firefox 153) draws an entry's `image` as an
 *  `<html:img loading="lazy" class="menu-icon">` (toolkit elements/menu.js,
 *  `.menu-icon: srcset=image`; Firefox 143+, bug 1979338), and Firefox 153
 *  ESR's intersection check can clip a popup's icon away, so it never loads:
 *  the box is laid out, nothing is drawn in it (Mozilla bug 2084270, fixed in
 *  Firefox 161, wontfix on ESR 153; Firefox's own workaround, bug 2009279,
 *  loads menu icons eagerly). MJT 2026-12-02: the reference menu's button row
 *  was an empty band, the link's row had no icon. Zotero 10 (Firefox 140)
 *  draws a xul:image without the attribute: nothing to do. Icons drawn from
 *  a sheet (`--menuitem-icon`) are CSS images, never lazy. */
export function wvMenuIconsEager(root: ParentNode | null | undefined): void {
    try {
        if (!root || typeof root.querySelectorAll !== "function") return;
        for (const img of Array.from(root.querySelectorAll("img.menu-icon[loading='lazy']"))) {
            try { img.setAttribute("loading", "eager"); } catch (e) {}
        }
    } catch (e) {}
}

/** The menuitem of `popup` whose label is exactly `label`. For the entries
 *  Zotero renders from a plugin's plain-text label (the reader's context
 *  menus: xpcom/reader.js _openContextMenu gives them nothing else), the
 *  label Weavero passed -- from weavero.ftl, in any language -- is the only
 *  handle. Compared as a string: a CSS selector built from it broke on a
 *  translation's quote (test/menus-l10n.spec.js). */
export function wvMenuItemByLabel(popup: any, label: string): any {
    try {
        for (const el of (popup && popup.querySelectorAll ? popup.querySelectorAll("menuitem") : [])) {
            if (el.getAttribute("label") === label) return el;
        }
    } catch (e) {}
    return null;
}

/** Zotero's MenuManager labels an entry only through its data-l10n-id
 *  (xpcom/pluginAPI/menuManager.js: `menuElem.dataset.l10nId`), and Fluent
 *  translates that asynchronously -- not always before the popup is on
 *  screen: Firefox does not promise it (bug 1737951, open), and the
 *  2026-11-16 CI run on Windows, Zotero 10.0.9, saw an entry labelled in
 *  `popupshowing` still empty at `popupshown`. So every Weavero
 *  registration passes its `menus` through this: an entry with an l10nID
 *  writes its text synchronously in `onShowing` (lib/l10n.ts wvL10n, the
 *  element's own current id and args), before its own hook runs, which may
 *  relabel it the same way. A hook relabels with wvL10n(ctx.menuElem, ...),
 *  never with MenuManager's ctx.setL10nArgs (asynchronous again).
 *  Guard: test/menus-l10n.spec.js, every audit with Fluent paused. */
export function wvMMSyncLabels(menus: any[]): any[] {
    return (menus || []).map((m: any) => {
        if (!m || typeof m !== "object") return m;
        const out: any = Object.assign({}, m);
        if (Array.isArray(m.menus)) out.menus = wvMMSyncLabels(m.menus);
        if (!m.l10nID || m.menuType === "separator") return out;
        const orig = m.onShowing;
        out.onShowing = function (this: any, ev: any, ctx: any) {
            try {
                const el = ctx && ctx.menuElem;
                if (el) {
                    const id = el.getAttribute("data-l10n-id") || m.l10nID;
                    let args: any;
                    try { args = JSON.parse(el.getAttribute("data-l10n-args") || "null") || undefined; } catch (e) { args = undefined; }
                    wvL10n(el, id, args);
                }
            }
            catch (e) { Zotero.debug("[Weavero] menu label err: " + e); }
            if (typeof orig === "function") return orig.apply(this, arguments as any);
        };
        return out;
    });
}

/** `MM.registerMenu(opts)` with every entry labelled synchronously
 *  (wvMMSyncLabels): the one way Weavero registers with MenuManager. */
export function wvMMRegister(MM: any, opts: any): any {
    return MM.registerMenu(Object.assign({}, opts, { menus: wvMMSyncLabels(opts && opts.menus) }));
}

/** A XUL `menuseparator`, appended to `parent` when given. */
export function wvMenuSeparator(doc: any, parent?: any): any {
    const sep: any = doc.createXULElement("menuseparator");
    if (parent) parent.appendChild(sep);
    return sep;
}
