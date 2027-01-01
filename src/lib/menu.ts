// One XUL menuitem builder (survey 2026-10-06 §4 #10). Thirteen `mk`
// lambdas built a menuitem by hand -- label, an icon class or image, an
// acceltext, a disabled flag, a command handler wrapped in its own
// try/catch -- each a little differently. The handler's own extras (stop
// propagation, hide the popup first, resolve the live plugin) stay in the
// caller's handler; what every item shares is here.

import { wvL10n } from "./l10n";
import { wvListen, wvUnlisten } from "./listen";
import { wvLivePlugin } from "./live";
import { winOf, wvIsHiddenOrCollapsed, wvSetBoolAttr } from "./dom";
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
                if (r && typeof r.catch === "function") r.catch((e: any) => Zotero.debug("[Weavero] menu command err: " + (e as Error).message));
            }
            catch (e) { Zotero.debug("[Weavero] menu command err: " + (e as Error).message); }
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

/** Give a XUL `menuitem` or `menu` a tooltip of its own, one its Fluent message does not have. Fluent translates the entry a
 *  moment after it is built and removes such a tooltip, so the entry gives up its Fluent id, its words being written already
 *  (wvL10n). The id stays readable in `data-wv-l10n-id` (test/menus-l10n.spec.js). Guard: test/greyed-reason-kept.spec.js. */
export function wvMenuTip(el: Element, tip: string): void {
    for (const a of ["id", "args"]) {
        const v = el.getAttribute("data-l10n-" + a);
        if (v !== null) el.setAttribute("data-wv-l10n-" + a, v);
        el.removeAttribute("data-l10n-" + a);
    }
    el.setAttribute("tooltiptext", tip);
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

/** Labels in one column: in a menu where an entry has an icon, the entries without one keep the icon's
 *  room, with nothing drawn in it. A bookmark's menu put Go to / Show Only / Show All Sections, Pin to
 *  Toolbar and Remove from Toolbar ~23 px left of the entries with an icon (G-20261220-18). Gecko's own
 *  gutter (toolkit menupopup.js, `needsgutter`; "always": not recomputed at popupshowing): menu.css then lays
 *  out every entry's icon box, on Zotero 11 hidden ("avoids showing the broken image border"), on 10 a XUL
 *  image without a source. Not the iconic class: on Zotero 11 it draws that border, an empty square. Not on
 *  macOS, whose menus are native. Guard: test/bookmark-menu-guifix.spec.js, test/row-menu.spec.js. */
export function wvMenuAlign(menu: Element) {
    try {
        if (Zotero.isMac) return;
        if (menu.querySelector(":scope > :is(.menuitem-iconic, .menu-iconic)")) menu.setAttribute("needsgutter", "always");
    }
    catch (e) { Zotero.logError(e as Error); }
}

/** `pop`, one of Weavero's menus, and every submenu in it, drawn by Gecko on macOS too. Firefox 153 (Zotero 11) shows every
 *  menupopup there as the system's own menu, one opened from a button included (nsXULPopupManager.cpp ShowPopupAtAnchorAsNativeMenu,
 *  `widget.macos.native-anchored-menus`), unless it carries `nonnative`. The system's menu keeps plain entries alone. For a menu that
 *  holds more: a card, rows of buttons, its own ticks, entries that leave it open (`closemenu="none"`). At each opening, before it;
 *  nothing changes off macOS. Never on one of Zotero's. Guards: test/refs-menu-children.spec.js, people-scope-types.spec.js,
 *  libover-view.spec.js. */
export function wvMenuNonNative(pop: Element): void {
    wvSetBoolAttr(pop, "nonnative", true);
    try { for (const sub of pop.querySelectorAll("menupopup")) wvSetBoolAttr(sub, "nonnative", true); }
    catch (e) { Zotero.logError(e as Error); }
}

/** The same column in one of ZOTERO'S menus, while an entry of Weavero's with an icon shows in it (File: MJT 2026-12-30
 *  23:13): `on` false gives the menu back to Gecko, which works the attribute out anew at the next opening. Gecko makes no
 *  room for an icon by itself, on Windows nor on Linux: only for a tick entry (menupopup.js ITEM_NEEDS_GUTTER_SELECTOR,
 *  Firefox 140 and 153; its comment says "icon" for Linux, its selector does not). Zotero sets "always" nowhere, so one
 *  found here is Weavero's, an older build's included. Guard: test/file-menu-pages.spec.js. */
export function wvMenuGutter(menu: Element | null | undefined, on: boolean): void {
    if (!menu || Zotero.isMac) return;
    if (on) { if (menu.getAttribute("needsgutter") !== "always") menu.setAttribute("needsgutter", "always"); }
    else if (menu.getAttribute("needsgutter") === "always") menu.removeAttribute("needsgutter");
}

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
        if (m.menuType === "separator") return out;
        const run = typeof m.onCommand === "function" ? wvMMOnce(m.onCommand) : null;
        if (run) out.onCommand = run;
        if (!m.l10nID && !run) return out;
        const orig = m.onShowing;
        out.onShowing = function (this: any, _ev: any, ctx: any) {
            try {
                const el = ctx && ctx.menuElem;
                if (el && m.l10nID) {
                    const id = el.getAttribute("data-l10n-id") || m.l10nID;
                    let args: any;
                    try { args = JSON.parse(el.getAttribute("data-l10n-args") || "null") || undefined; } catch (e) { args = undefined; }
                    wvL10n(el, id, args);
                }
            }
            catch (e) { Zotero.debug("[Weavero] menu label err: " + e); }
            if (run) wvMMKeepCommand(ctx, run);
            if (typeof orig === "function") return orig.apply(this, arguments as any);
        };
        return out;
    });
}

type WvMMCommand = (ev: Event, ctx: unknown) => unknown;

/** The openings of an entry's menu whose command may still come: MenuManager's context of each, and
 *  when (its window's performance.now(), the clock of Event.timeStamp). */
const wvMMShowings = new WeakMap<Element, Array<{ ctx: unknown; at: number }>>();
/** Weavero's own command listener of a MenuManager entry. */
const wvMMOwn = new WeakMap<Element, (ev: Event) => void>();
/** What is to be done a second after a menu's close, for each entry shown in it (wvMMKeepCommand). */
const wvMMAtClose = new WeakMap<Element, Array<() => void>>();

/** The context `ev` was chosen in: the last opening before the user's own command, which Zotero's copy
 *  carries as its source (customElements.js). `ctx`, the listener's, when no opening is known. */
function wvMMChosenIn(ev: Event, ctx: unknown): unknown {
    const el = ev.currentTarget as Element | null;
    const list = el && wvMMShowings.get(el);
    if (!list || !list.length) return ctx;
    const src = (ev as Event & { sourceEvent?: Event | null }).sourceEvent;
    const at = (src && src.type === "command" ? src : ev).timeStamp;
    for (let i = list.length - 1; i > 0; i--) if (list[i].at <= at) return list[i].ctx;
    return list[0].ctx;
}

/** `fn` once per event, with the context it was chosen in, whichever listener hears it first: Weavero's
 *  own (wvMMKeepCommand), MenuManager's, or one MenuManager put on at an earlier opening, with that
 *  opening's items, and has not taken off yet (in an idle callback): the command then ran for the item
 *  clicked before (2026-12-23). Guard: test/menu-latest-showing.spec.js. */
function wvMMOnce(fn: WvMMCommand): WvMMCommand {
    const seen = new WeakSet<Event>();
    return function (this: unknown, ev: Event, ctx: unknown) {
        if (ev && typeof ev === "object") {
            if (seen.has(ev)) return undefined;
            seen.add(ev);
            ctx = wvMMChosenIn(ev, ctx);
        }
        return fn.call(this, ev, ctx);
    };
}

/** This opening of the entry `ctx` is of, kept with a second command listener on it while its menu is
 *  up and a second after. Zotero catches a menu's command, hides the menu and sends the command again
 *  from a window timeout (customElements.js); MenuManager takes its own listener off in an idle callback
 *  after `popuphidden` (menuManager.js _updateMenuEvents). Idle first, and the command ran nothing:
 *  "Lock Tab", 30 of 80 tests on a loaded Zotero 10.0.11 (2026-12-23). This one goes by a later timeout
 *  of the same window, so never before the command. An event runs once (wvMMOnce).
 *  The close is heard by ONE keyed listener a menu, taken off with the instance's others: a plain one an
 *  entry and opening stayed on Zotero's menu when Weavero was updated with the menu up (2026-12-31).
 *  Stopped with the menu up, the entries' own command listeners go with the entries (wvMMUnregister).
 *  Guards: test/menu-command-resend.spec.js, test/zz-reload-listeners.spec.js. */
function wvMMKeepCommand(ctx: { menuElem?: Element | null } | null | undefined, run: WvMMCommand): void {
    try {
        const el = ctx && ctx.menuElem;
        const popup = el && el.closest("menupopup");
        const win = el && el.ownerDocument.defaultView;
        const p = wvLivePlugin();
        if (!el || !popup || !win || !p) return;
        const showing = { ctx, at: win.performance.now() };
        const list = wvMMShowings.get(el);
        if (list) list.push(showing);
        else wvMMShowings.set(el, [showing]);
        if (!wvMMOwn.has(el)) {
            const on = (ev: Event) => { if (ev.target === ev.currentTarget) run(ev, ctx); };
            wvMMOwn.set(el, on);
            el.addEventListener("command", on);
        }
        const over = () => {
            const left = (wvMMShowings.get(el) || []).filter((s) => s !== showing);
            if (left.length) { wvMMShowings.set(el, left); return; }
            wvMMShowings.delete(el);
            const on = wvMMOwn.get(el);
            if (on) el.removeEventListener("command", on);
            wvMMOwn.delete(el);
        };
        const owed = wvMMAtClose.get(popup);
        if (owed) owed.push(over);
        else wvMMAtClose.set(popup, [over]);
        wvListen(popup, "lazy:mmKeep", "popuphidden", (ev: Event) => {
            if (ev.target !== popup) return;
            wvUnlisten(popup, "lazy:mmKeep");
            const all = wvMMAtClose.get(popup) || [];
            wvMMAtClose.delete(popup);
            win.setTimeout(() => { for (const f of all) f(); }, 1000);
        }, false, p._wvWireTag());
    }
    catch (e) { Zotero.debug("[Weavero] menu command err: " + (e as Error).message); }
}

/** `MM.registerMenu(opts)` with every entry labelled synchronously and its command kept
 *  (wvMMSyncLabels): the one way Weavero registers with MenuManager. */
export function wvMMRegister(MM: any, opts: any): any {
    return MM.registerMenu(Object.assign({}, opts, { menus: wvMMSyncLabels(opts && opts.menus) }));
}

/** MenuManager marks every entry it renders with `zotero-custom-menu-item` and the
 *  registration's key (menuManager.js _initMenu: `classList.add(CUSTOM_MENU_CLASS,
 *  menuData._key, menuData._mainKey)`). */
const MM_RENDERED = "zotero-custom-menu-item";

/** `MM.unregisterMenu(key)`, then the entries Zotero rendered for it taken out of every
 *  window. Zotero's `unregisterMenu` only forgets the registration (pluginAPIBase.mjs
 *  unregister); the rendered entries stay in their popup until it shows again, and only
 *  the removal at a plugin's shutdown (menuManager.js _unregisterByPluginID) takes them
 *  out -- which finds nothing once the plugin has unregistered itself. Left behind, an
 *  entry keeps its `data-l10n-id` of weavero.ftl, which is unlinked at the disable, and
 *  the item menu's next build rejects at `document.l10n.translateFragment(menu)`
 *  (locateMenu.js buildContextMenu): after a disable, a right-click on an item opened no
 *  menu at all (GUI exploration B-01, linux-b, 2026-12-13). The one way Weavero
 *  unregisters a MenuManager menu. Guard: test/zzz-disable-item-menu.spec.js. */
export function wvMMUnregister(MM: { unregisterMenu?: (key: string) => unknown } | null | undefined, key: unknown): boolean {
    let ok = false;
    try { if (typeof key === "string" && key && MM && typeof MM.unregisterMenu === "function") ok = !!MM.unregisterMenu(key); }
    catch (e) {}
    if (typeof key === "string" && key) wvMMRemoveRendered(key);
    return ok;
}

/** The entries MenuManager rendered for registration `key`, out of every window. */
export function wvMMRemoveRendered(key: string): void {
    try {
        const en = Services.wm.getEnumerator(null);
        while (en.hasMoreElements()) {
            const w = en.getNext() as Window | null;
            try {
                const doc = w && w.document;
                if (!doc) continue;
                for (const el of Array.from(doc.querySelectorAll("." + MM_RENDERED))) {
                    if (el.classList.contains(key)) el.remove();
                }
            }
            catch (e) {}
        }
    }
    catch (e) {}
}

/** The separators of each popup that the tidy hid (wvMenuSepTidy), to give
 *  back at its close. Weak, and no DOM mark: they are Zotero's and
 *  MenuManager's as often as Weavero's. */
const wvSepTidied = new WeakMap<Element, Element[]>();

/** Hide, while `popup` is open, each separator that would show first, last or
 *  right after another shown separator; give back the ones hidden before that
 *  no longer need it. Visibility is read from the attributes only: at
 *  popupshowing a closed popup's content has no style yet. A separator the
 *  tidy hid counts as shown, so the pass can run again (at popupshown) and
 *  only change what changed. GUI exploration 2026-12-13: two separators in a
 *  row in the item menu (B-02: MenuManager's group separator with all of
 *  Weavero's group hidden, then Weavero's own before Add Related), the
 *  Trash's menu ending on that group separator (B-09), three in a row in File
 *  with the Researchers tab selected (A5: Zotero hides every entry typed for
 *  the library or the reader and keeps its untyped separators). Guard:
 *  test/menu-separators.spec.js. */
export function wvMenuSepTidy(popup: Element | null | undefined): void {
    try {
        if (!popup) return;
        const mine = wvSepTidied.get(popup) || [];
        const shown: Element[] = [];
        for (const el of Array.from(popup.children)) {
            if (el.localName === "menupopup" || el.localName === "template") continue;
            if (mine.includes(el) || !wvIsHiddenOrCollapsed(el)) shown.push(el);
        }
        const hide: Element[] = [];
        let prevSep = true;   // a separator first in the menu goes
        for (const el of shown) {
            const isSep = el.localName === "menuseparator";
            if (isSep && prevSep) hide.push(el);
            else prevSep = isSep;
        }
        // The last shown entry a separator: it goes too.
        for (let i = shown.length - 1; i >= 0; i--) {
            const el = shown[i];
            if (hide.includes(el)) continue;
            if (el.localName === "menuseparator") hide.push(el);
            break;
        }
        for (const el of mine) if (!hide.includes(el)) (el as XULElement).hidden = false;
        for (const el of hide) if (!(el as XULElement).hidden) (el as XULElement).hidden = true;
        if (hide.length) wvSepTidied.set(popup, hide);
        else wvSepTidied.delete(popup);
    } catch (e) {}
}

/** Give back the separators the tidy hid in `popup`. */
export function wvMenuSepRestore(popup: Element | null | undefined): void {
    try {
        if (!popup) return;
        for (const el of wvSepTidied.get(popup) || []) (el as XULElement).hidden = false;
        wvSepTidied.delete(popup);
    } catch (e) {}
}

/** Tidy `popup`'s separators on every open (wvMenuSepTidy), given back at
 *  its close. Called by a builder of the popup at its popupshowing: the pass
 *  listens on the popup's PARENT, so the bubbling popupshowing reaches it
 *  after every listener on the popup itself -- Zotero's builder, MenuManager's
 *  hooks, Weavero's -- and before the first layout; again at popupshown for
 *  a plugin that decides later (one more layout, only when something
 *  changed). A listener added to the parent during that popupshowing still
 *  hears it (the parent's listeners are read when the event gets there).
 *  `lazy:` keys, per popup id, taken off by destroy() with the others. */
export function wvMenuSepTidyArm(popup: Element | null | undefined, tag: string): void {
    try {
        const parent = popup && popup.parentNode;
        if (!popup || !parent || !tag) return;
        const k = "lazy:sepTidy:" + (popup.id || "popup");
        const onShow = (e: Event) => { if (e.target === popup) wvMenuSepTidy(popup); };
        const onHidden = (e: Event) => { if (e.target === popup) wvMenuSepRestore(popup); };
        wvListen(parent, k + ":showing", "popupshowing", onShow, false, tag);
        wvListen(parent, k + ":shown", "popupshown", onShow, false, tag);
        wvListen(popup, k + ":hidden", "popuphidden", onHidden, false, tag);
    } catch (e) {}
}

/** A XUL `menuseparator`, appended to `parent` when given. */
export function wvMenuSeparator(doc: any, parent?: any): any {
    const sep: any = doc.createXULElement("menuseparator");
    if (parent) parent.appendChild(sep);
    return sep;
}
