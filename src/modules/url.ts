// Module: URL handling — scheme registry, URL detection regex,
// link classification, launch dispatch, and the per-scheme
// `network.protocol-handler.warn-external.<x>` sync.
//
// Methods get mixed onto `WeaveroPlugin.prototype` from
// `src/index.ts` via `Object.defineProperties` +
// `Object.getOwnPropertyDescriptors` — that pattern (rather
// than `Object.assign`) preserves getters as getters instead
// of evaluating them once at module load time.

/** User-toggleable URL schemes. The two always-on schemes
 *  (`https?://`, `zotero://`) are baked into URL_REGEX directly;
 *  this list adds optional ones the user can enable in the prefs
 *  pane.
 *    sep "://" → matches `<name>://...`
 *    sep ":"   → matches `<name>:...` (mailto, tel, magnet, …)
 *  Ordering: alphabetical within tier (bare-colon `name:` first,
 *  then slash `name://`). Keep in sync with the SCHEMES list in
 *  prefs.js and the grid in prefs.html. */
import { wvTopBox } from "../lib/top-box";
import { schemeAltPart, joinSchemeAlt, buildUrlRegex, urlLinkClass, wvIsWebURL, wvLinkReadable, wvLinkShown, wvRemoteFileHost, wvURLText, wvRemoteFileTarget, wvFileURLAsRead, wvFileURLParts } from "../lib/links";
import { wvAppLinkPromptSync, wvAppLinkPromptsGet, wvAppLinkPromptsSet } from "../lib/app-link-prompts";
import { wvTimeout } from "../lib/timers";
import { wvInPane, wvReadingAt } from "../lib/reader-pane-at";
import { wvCloneFor } from "../lib/xray";
import { wvL10n, wvStr } from "../lib/l10n";
import { wvListen } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { winOf, wvHtmlEl, wvIsHiddenOrCollapsed } from "../lib/dom";
import { wvBkSha256Sync, wvBkUtf8 } from "../lib/backup";
import { WV_COPY_TIP_MAX, wvCopyTipHead, wvCopyTipSelectHead, wvCslFormatted, wvCopyTipJoin } from "../lib/copy-tip";
import type { WvCopyTipHead } from "../lib/copy-tip";
import { wvIsRunnableFile, wvRemoteFileOpens, wvShareTarget, wvHasNoExtension, wvIsProgramHeader } from "../lib/open-guard";
import { wvTabSessionErrText } from "../lib/tab-session";

// What each scheme opens is said by the Settings pane's tooltips, weavero.ftl's
// weavero-pref-links-scheme-<name> (the table held English `desc` texts nothing
// read until the l10n branch, 2026-11-19).
export const URL_SCHEMES = [
    // ---- Tier 1: bare-colon schemes (name:) -------------------------------
    { name: "magnet",   pref: "enableMagnetScheme",   sep: ":",
      label: "magnet:", },
    { name: "mailto",   pref: "enableMailtoScheme",   sep: ":",
      label: "mailto:", },
    { name: "skype",    pref: "enableSkypeScheme",    sep: ":",
      label: "skype:", },
    { name: "sms",      pref: "enableSmsScheme",      sep: ":",
      label: "sms:", },
    { name: "spotify",  pref: "enableSpotifyScheme",  sep: ":",
      label: "spotify:", },
    { name: "tel",      pref: "enableTelScheme",      sep: ":",
      label: "tel:", },
    // ---- Tier 2: slash schemes (name://) ----------------------------------
    { name: "discord",  pref: "enableDiscordScheme",  sep: "://",
      label: "discord://", },
    { name: "evernote", pref: "enableEvernoteScheme", sep: "://",
      label: "evernote://", },
    { name: "figma",    pref: "enableFigmaScheme",    sep: "://",
      label: "figma://", },
    { name: "file",     pref: "enableFileScheme",     sep: "://",
      label: "file://", },
    { name: "ftp",      pref: "enableFtpScheme",      sep: "://",
      label: "ftp://", },
    { name: "msteams",  pref: "enableMsteamsScheme",  sep: "://",
      label: "msteams://", },
    { name: "notion",   pref: "enableNotionScheme",   sep: "://",
      label: "notion://", },
    { name: "obsidian", pref: "enableObsidianScheme", sep: "://",
      label: "obsidian://", },
    { name: "slack",    pref: "enableSlackScheme",    sep: "://",
      label: "slack://", },
    { name: "vscode",   pref: "enableVscodeScheme",   sep: "://",
      label: "vscode://", },
    { name: "zoommtg",  pref: "enableZoomScheme",     sep: "://",
      label: "zoommtg://", },
];

// Better BibTeX export-translator IDs (stable, registered by the BBT plugin).
// Verified present in the live 10.0-beta runtime via
// `Zotero.Translators.getAllForType("export")`. Used by the "Copy As → BibTeX /
// BibLaTeX" submenu entries, which are only shown when BBT is active.
// Wire version for the ZoteroPane.loadURI hook. BUMP on any change to the
// wrapped closure -- a reload must unhook the stale copy and re-hook.
export const WV_LOADURI_WIRE_V = 5;   // 2: also the paper-key open links (0.22.3-dev.49); 3: note-heading select links; 4: note links (1.0.0-beta.4); 5: items named with a collection (1.4.0)

// Wire version for the Zotero.CommandLineIngester.ingest wrap (stolen-focus
// fix). Same bump discipline as WV_LOADURI_WIRE_V.
export const WV_CMDLINE_WIRE_V = 1;

/** App-link schemes that always get the confirmation prompt, Open without
 *  confirmation or not: Weavero never skips it for them, nor turns off the
 *  profile-wide ask-before-opening (`_applyAppLinkConfirmPref`). */
export const WV_ALWAYS_ASK_SCHEMES: readonly string[] = ["file"];

/** How many file:// links to another computer Weavero remembers as opened
 *  (weavero.remoteFileLinksOpened, a JSON list): past it the oldest goes.
 *  The same cap for the local ones (weavero.localFileLinksOpened) and for the
 *  app links of other libraries (weavero.appLinksOpened). */
export const WV_REMOTE_FILE_LINKS_MAX = 500;

/** The part of an nsIHandlerInfo an app link's question reads and its launch uses. */
interface WvAppHandler {
    preferredAction: number;
    hasDefaultHandler: boolean;
    defaultDescription?: string;
    preferredApplicationHandler?: { name?: string } | null;
    launchWithURI(uri: unknown, ctx: null): void;
}

/** An address longer than this is shown in a box of its own that scrolls (`_wvLinkBoxWatch`). */
const WV_LINK_BOX_FROM = 400;

/** An app link's question: its words, and in them the address as it is shown, with its readable line. */
interface WvAppQuestion { title: string; body: string; ok: string; link: string }

export const BBT_BIBTEX_TRANSLATOR_ID = "ca65189f-8815-4afe-8c8b-8c7c15f0edca";
export const BBT_BIBLATEX_TRANSLATOR_ID = "f895aa0d-f28e-47fe-b247-2ea77c6ed583";

/** One "Copy As" entry. WV_COPY_AS is the ONE source for the main window's
 *  tab menu (MenuManager children, `_wvCopyAsMenuManagerEntries`) and the
 *  reader window's tab menu (XUL, `_wvBuildCopyAsSubmenu`) since 2026-10-21
 *  (survey 2026-10-06 §4, main / reader twins; the items-list menu keeps
 *  its richer variant: collection scoping, per-item link entries, accel
 *  hints). `cite` entries act on the cite-able items (`_wvCiteItemsOf`),
 *  the others on the target items themselves; a separator carries only
 *  `visible`. Every predicate runs at show time, so enabling or disabling
 *  Better BibTeX adds or removes its formats at the next open. */
export interface WvCopyAsEntry {
    key: string;
    sep?: boolean;
    cite?: boolean;
    /** The entry's weavero.ftl message (+ args) for these items. */
    l10n?: (p: any, items: any[]) => { id: string; args?: any };
    visible: (p: any, items: any[]) => boolean;
    run?: (p: any, items: any[]) => void;
    /** Its tooltip: the text `run` copies (`_wvCopyAsTip`); none for the export formats. */
    tip?: (p: WvCopyTipHost, items: unknown[]) => string | null;
}
type WvCopyTipHost = { _wvCopyAsTip(kind: string, items: unknown[], opts?: object): string | null };

export const WV_COPY_AS: WvCopyAsEntry[] = [
    { key: "citation", cite: true, l10n: () => ({ id: "weavero-menu-copy-as-citation" }), visible: (_p, c) => c.length > 0, run: (p, c) => p._copyCitationOrBibliography(c, true), tip: (p, c) => p._wvCopyAsTip("citation", c) },
    { key: "bibliography", cite: true, l10n: () => ({ id: "weavero-menu-copy-as-bibliography" }), visible: (_p, c) => c.length > 0, run: (p, c) => p._copyCitationOrBibliography(c, false), tip: (p, c) => p._wvCopyAsTip("bibliography", c) },
    // Zotero does not auto-generate citation keys: shown only when one exists.
    { key: "citationKey", cite: true, l10n: () => ({ id: "weavero-menu-copy-as-citation-key" }), visible: (p, c) => p._anyHasCitationKey(c), run: (p, c) => p._copyCitationKeys(c), tip: (p, c) => p._wvCopyAsTip("citationKey", c) },
    { key: "sep1", sep: true, visible: (_p, items) => items.length > 0 },
    // ONE link selecting the whole set (`.../items?itemKey=K1,K2` for several).
    { key: "selectLink", l10n: () => ({ id: "weavero-menu-copy-as-select-link", args: { collection: "no" } }), visible: (p, items) => items.some((it: any) => !!p._buildSelectLink(it)), run: (p, items) => p._copyCombinedSelectLink(items, {}), tip: (p, items) => p._wvCopyAsTip("selectLink", items, {}) },
    { key: "openLink", l10n: (p, items) => ({ id: "weavero-menu-copy-as-open-link", args: { target: p._wvOpenLinkTarget(items) } }), visible: (p, items) => items.some((it: any) => !!p._buildOpenLink(it)), run: (p, items) => p._copyItemLinks(items, "open"), tip: (p, items) => p._wvCopyAsTip("openLink", items) },
    { key: "onlineLink", cite: true, l10n: () => ({ id: "weavero-menu-copy-as-online-link" }), visible: (p, c) => p._anyHasWebURL(c), run: (p, c) => p._copyOnlineLibraryLinks(c), tip: (p, c) => p._wvCopyAsTip("onlineLink", c) },
    { key: "sepBbt", sep: true, visible: (p) => p._isBetterBibTeXActive() },
    { key: "bibtex", cite: true, l10n: () => ({ id: "weavero-menu-copy-as-bbt-bibtex" }), visible: (p, c) => p._isBetterBibTeXActive() && c.length > 0, run: (p, c) => p._copyExportToClipboard(c, BBT_BIBTEX_TRANSLATOR_ID) },
    { key: "biblatex", cite: true, l10n: () => ({ id: "weavero-menu-copy-as-bbt-biblatex" }), visible: (p, c) => p._isBetterBibTeXActive() && c.length > 0, run: (p, c) => p._copyExportToClipboard(c, BBT_BIBLATEX_TRANSLATOR_ID) },
];

/** What the Copy As tooltip calls of Zotero's citation engine: the calls of its own copy
 *  (fileInterface.js copyItemsToClipboard). */
interface WvCslEngine {
    updateItems(ids: number[]): void;
    previewCitationCluster(citation: { citationItems: { id: number }[]; properties: object }, pre: unknown[], post: unknown[], format: string): string;
    free?: () => unknown;
}
interface WvCiteZotero {
    Styles: { get(styleID: string): { getCiteProc(locale: string | undefined, format: string, opts: { cache: boolean }): WvCslEngine } | false | null | undefined };
    Cite: { makeFormattedBibliographyOrCitationList(engine: WvCslEngine, items: unknown[], format: string): string };
}

/** Copy As tooltips: per popup, its entries and how each computes its tooltip (registered as
 *  the menu is built); per entry, the tooltip computed for this opening (`_wvCopyTipRow`). */
const copyTipRows = new WeakMap<Element, Map<Element, () => string | null>>();
const copyTipText = new WeakMap<Element, string>();

/** `this` inside urlMethods: the assembled WeaveroPlugin (index.ts mixes these onto its prototype), typed
 *  like the class-based bundles (`[k: string]: any`) until the plugin gets a real type. */
type WvUrlThis = { [k: string]: any };

/** What _wvClickPage reads of a reader: its panes and the page each is at. */
interface WvClickReader {
    _internalReader?: { _secondaryView?: Parameters<typeof wvInPane>[0]; _secondarySDTView?: Parameters<typeof wvInPane>[0]; _state?: { primaryViewStats?: { pageIndex?: number }; secondaryViewStats?: { pageIndex?: number } } };
}

/** Whether Zotero finds `it` in a select link that names `col`: directly in it, and not in the Trash. */
const wvDirectlyIn = (col: Zotero.Collection, it: Zotero.Item | false) =>
    !!it && it.libraryID === col.libraryID && !it.deleted && col.hasItem(it.id);

export const urlMethods = {
    /** Source string for the alternation between the always-on schemes
     *  (`https?://`, `zotero://`) and any user-enabled extra schemes
     *  from `URL_SCHEMES`. Cached on the instance and invalidated by
     *  the pref observer when an `enable*Scheme` toggle changes.
     *  Returned WITHOUT outer parentheses or body suffix so callers
     *  that build their own combined regex (e.g. the markdown TOKEN
     *  regex) can drop it in directly. */
    get URL_SCHEME_ALT() {
        if (this._urlSchemeAltCache) return this._urlSchemeAltCache;
        const parts: string[] = [];
        // URLs toggle (v0.8.2) — when off, http/https are excluded from
        // the regex so plain web URLs render as text. One pref for both
        // display modes (enableInlineUrls; the icon mode's copy is gone,
        // 2026-10-13). Default ON.
        let httpUrlsOn = true;
        try {
            const v = Zotero.Prefs.get("weavero.enableInlineUrls");
            httpUrlsOn = v === undefined ? true : !!v;
        } catch (e) {}
        if (httpUrlsOn) {
            parts.push("https?:\\/\\/");
            // Schemeless `www.` web links (gated by the same URLs toggle).
            // `\b` avoids matching mid-word (e.g. "awww."); launch prepends
            // https:// (see _launchURL) and urlLinkClass buckets it as http.
            parts.push("\\bwww\\.");
        }
        // Zotero links toggle (v0.8.1) — when off, zotero:// is
        // excluded from the URL regex so deep links render as plain
        // text. Default ON. Mirrors the App Links pattern below.
        let zoteroLinksOn = true;
        try {
            const v = Zotero.Prefs.get("weavero.enableZoteroLinks");
            zoteroLinksOn = v === undefined ? true : !!v;
        } catch (e) {}
        if (zoteroLinksOn) parts.push("zotero:\\/\\/");
        // Master "App links" toggle gates ALL URL_SCHEMES — when off,
        // even ticked individual schemes don't render. This lets the
        // user opt out of every non-web scheme with one click.
        let appLinksOn = false;
        try { appLinksOn = !!Zotero.Prefs.get("weavero.enableAppLinks"); }
        catch (e) {}
        if (appLinksOn) {
            for (const def of URL_SCHEMES) {
                try {
                    if (Zotero.Prefs.get("weavero." + def.pref)) {
                        // Assembly rules live in src/lib/links.ts.
                        parts.push(schemeAltPart(def.name, def.sep));
                    }
                } catch (e) {}
            }
        }
        // Empty-parts sentinel and join rules live in src/lib/links.ts.
        this._urlSchemeAltCache = joinSchemeAlt(parts);
        return this._urlSchemeAltCache;
    },

    /** Is `scheme` one of the App-link schemes the user has enabled (its
     *  own tick AND the App links master)? The same rule as the URL regex
     *  above; the no-prompt launch path must never be wider than it. */
    _wvAppSchemeEnabled(scheme: string): boolean {
        try {
            if (!scheme) return false;
            if (!Zotero.Prefs.get("weavero.enableAppLinks")) return false;
            const s = String(scheme).toLowerCase();
            return URL_SCHEMES.some((def: any) => def.name === s && !!Zotero.Prefs.get("weavero." + def.pref));
        } catch (e) { return false; }
    },

    /** Whether a link of `scheme` opens without the confirmation prompt: the
     *  user asked for that (Open without confirmation, in the shared link
     *  settings) for a scheme they enabled -- and never a scheme in
     *  WV_ALWAYS_ASK_SCHEMES, whatever is ticked: a file link always gets the prompt. */
    _wvSkipConfirmFor(scheme: string): boolean {
        try {
            const s = String(scheme || "").toLowerCase();
            if (!s || WV_ALWAYS_ASK_SCHEMES.includes(s)) return false;
            if (!Zotero.Prefs.get("weavero.enableAppLinksSkipConfirm")) return false;
            return this._wvAppSchemeEnabled(s);
        } catch (e) { return false; }
    },

    /** Single-match regex for a URL in plain text (rules in
     *  src/lib/links.ts buildUrlRegex: the body stops at whitespace and
     *  common trailing punctuation; never inside an `xmlns` value, #56).
     *  Cached and invalidated with `URL_SCHEME_ALT`. */
    get URL_REGEX() {
        if (this._urlRegexCache) return this._urlRegexCache;
        this._urlRegexCache = buildUrlRegex(this.URL_SCHEME_ALT);
        return this._urlRegexCache;
    },

    /** Classify a URL into one of three CSS class buckets so each kind
     *  is colour-coded distinctly across all surfaces:
     *    `wv-link-http`   — http(s)://… (default web links, blue)
     *    `wv-link-zotero` — zotero://…  (Zotero deep links, orange)
     *    `wv-link-app`    — anything else (mailto:, obsidian://,
     *                       slack://, …) — the user-enabled
     *                       App-link schemes, purple. */
    _urlLinkClass(url) {
        return urlLinkClass(url);   // thin adapter — src/lib/links.ts
    },

    // ---- zotero:// item-link builders -------------------------------------
    // Shared by every "Copy … Link" affordance (items-list right-click
    // menu, related-item / right-pane menus, reader annotation menu,
    // reader-tab menu). Two link kinds:
    //   • SELECT — `zotero://select/<lib>/items/<key>` — works for any
    //     item type (regular, attachment, note, annotation); just
    //     selects the item in the library.
    //   • OPEN   — `zotero://open/<lib>/items/<key>[?annotation=…]`
    //     — for a *stored file* attachment (any type), the annotation's
    //     parent attachment, or a regular item ITSELF (its own key since
    //     0.22.3-dev.49; Weavero opens its best attachment -- see
    //     _buildOpenLink for why that form is Weavero-only).
    //     Clicking it does exactly what Zotero's own `zotero://open`
    //     handler does (`Zotero.FileHandlers.open`): PDF / EPUB / HTML-
    //     snapshot files open in Zotero's reader (or the user's
    //     configured external reader), every other file type opens with
    //     the OS default app — same as double-clicking the attachment.
    //     Returns null for linked-URL attachments (no file) and items with
    //     no attachment. A NOTE's open link is Better Notes' form,
    //     `zotero://note/<u | groupID>/<key>/`, not `zotero://open`: Zotero's
    //     handler ignores a note, and this form opens the note with EITHER
    //     plugin running (MJT 2026-11-05, see _buildNoteLink). Zotero
    //     registers both `zotero://open` and `zotero://open-pdf`; we emit
    //     the shorter modern `zotero://open` form.

    /** "library" for the user library, "groups/<gid>" for a group. */
    _zoteroLibPrefix(libraryID) {
        try {
            if (libraryID !== Zotero.Libraries.userLibraryID) {
                const gid = Zotero.Groups.getGroupIDFromLibraryID(libraryID);
                if (gid) return "groups/" + gid;
            }
        } catch (e) {}
        return "library";
    },

    /** The collection currently selected in the library pane's left
     *  tree, as a `zotero://select` scope segment, or null when the
     *  selected row isn't a real collection (library root, a saved
     *  search, My Publications, Trash, …) or no main window is open.
     *  Used so "Copy zotero://select Link" from inside a collection produces
     *  `zotero://select/<lib>/collections/<collKey>/items/<itemKey>` —
     *  Zotero navigates to that collection (expanding its ancestors)
     *  before selecting the item. Only the leaf collection key fits in
     *  the URL; the full path is reconstructed on click.
     *  Null unless EVERY one of `items` is directly in the collection and not in the Trash:
     *  Zotero looks for a link's items only among the collection's own (xpcom/api.js,
     *  Collection.getChildItems), so for a child, or a paper shown from a subcollection, the
     *  link found nothing on a computer without Weavero; of several, it selected the direct
     *  ones only (2026-12-30). hasItem alone still says yes for an item in the Trash. */
    _currentCollectionScope(win, items: Zotero.Item[]) {
        try {
            const zp = (win || Zotero.getMainWindow())?.ZoteroPane;
            if (!zp) return null;
            const col = this._wvSelectedCollection(win);
            if (!col || !col.key || !items.length) return null;
            if (!items.every((it) => wvDirectlyIn(col, it))) return null;
            return {
                scope: this._zoteroLibPrefix(col.libraryID) + "/collections/" + col.key,
                libraryID: col.libraryID,
            };
        } catch (e) { return null; }
    },

    /** Whether `uri` names items with a collection and Zotero alone would not select them all: one is not
     *  directly in the collection, or the collection is gone. A link Zotero follows well stays its own: on
     *  Zotero 11 it picks the library tab that shows the link's library, handleZoteroURI the one in use. */
    _wvIsStrayCollectionLink(uri: string): boolean {
        const m = /^zotero:\/\/select\/(?:library|groups\/(\d+))\/collections\/([^/?#]+)\/items(?:[/?]|$)/i.exec(uri);
        if (!m) return false;
        try {
            const u = new URL(uri);
            const lib = m[1] ? Zotero.Groups.getLibraryIDFromGroupID(Number(m[1])) : Zotero.Libraries.userLibraryID;
            const col = lib && Zotero.Collections.getByLibraryAndKey(lib, m[2]);
            if (!col || col.deleted) return true;
            const one = /\/items\/([^/]+)/.exec(u.pathname);
            const keys = one ? [one[1]] : (u.searchParams.get("itemKey") || "").split(",").filter(Boolean);
            return !keys.length || !keys.every((k) => wvDirectlyIn(col, Zotero.Items.getByLibraryAndKey(lib, k)));
        } catch (e) {
            Zotero.logError(e as Error);
            return true;   // a link that cannot be judged: handleZoteroURI says what is wrong with it
        }
    },

    /** `zotero://select/…/items/<key>` for any item, or null.
     *  When `collScope` (from `_currentCollectionScope`) is given and
     *  the item lives in that same library, the link is scoped to that
     *  collection so clicking it navigates there first. */
    _buildSelectLink(item, collScope?) {
        if (!item || !item.key) return null;
        if (collScope && collScope.scope && collScope.libraryID === item.libraryID) {
            return "zotero://select/" + collScope.scope + "/items/" + item.key;
        }
        return "zotero://select/" + this._zoteroLibPrefix(item.libraryID)
            + "/items/" + item.key;
    },

    /** ONE `zotero://select` link that selects every item in `items`:
     *    1 item   → the plain path form (`…/items/<key>`)
     *    2+ items → the multi-key query form (`…/items?itemKey=K1,K2,…`)
     *  — which Zotero's own select handler accepts (it splits `itemKey`
     *  on commas). `collScope` (from `_currentCollectionScope`) scopes
     *  the link to that collection when all items live there. Returns
     *  null if `items` is empty or spans multiple libraries (no single
     *  link can express that — the caller should fall back to one link
     *  per item). */
    _buildCombinedSelectLink(items, collScope?) {
        const arr = (Array.isArray(items) ? items : [items]).filter((i) => i && i.key);
        if (!arr.length) return null;
        if (arr.length === 1) return this._buildSelectLink(arr[0], collScope);
        const lib = arr[0].libraryID;
        if (!arr.every((i) => i.libraryID === lib)) return null;
        const useScope = collScope && collScope.scope && collScope.libraryID === lib;
        const base = useScope ? collScope.scope : this._zoteroLibPrefix(lib);
        return "zotero://select/" + base + "/items?itemKey=" + arr.map((i) => i.key).join(",");
    },

    /** Copy the single combined Select link for `items` to the
     *  clipboard. Falls back to newline-joined per-item links if a
     *  single link can't express the selection (items span libraries).
     *  Returns the number of links copied (1 for the combined form). */
    _copyCombinedSelectLink(items, opts?) {
        const arr = (Array.isArray(items) ? items : [items]).filter((i) => i && i.key);
        if (!arr.length) return 0;
        const combined = this._buildCombinedSelectLink(arr, opts && opts.collScope);
        const text = this._wvCombinedSelectText(arr, opts);
        if (!text) return 0;
        try {
            Zotero.Utilities.Internal.copyTextToClipboard(text);
        } catch (e) {
            Zotero.debug("[Weavero] _copyCombinedSelectLink err: " + e);
            return 0;
        }
        return combined ? 1 : arr.length;
    },

    /** The text `_copyCombinedSelectLink` copies (its Copy As tooltip shows it): the one link,
     *  else one select link per line. "" when there is none. */
    _wvCombinedSelectText(items, opts?): string {
        const arr = (Array.isArray(items) ? items : [items]).filter((i) => i && i.key);
        if (!arr.length) return "";
        const collScope = opts && opts.collScope;
        return this._buildCombinedSelectLink(arr, collScope)
            || arr.map((i) => this._buildSelectLink(i, collScope)).filter(Boolean).join("\n");
    },

    /** True when `att` is a stored (not linked-URL) file attachment —
     *  i.e. it has an on-disk file `zotero://open` can hand to the
     *  reader or the OS default app. Excludes linked-URL "attachments"
     *  (web links, which have no file) and notes. */
    _isOpenableFileAttachment(att) {
        try {
            if (!att || !att.isAttachment || !att.isAttachment()) return false;
            if (att.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_URL) {
                return false;
            }
            return !!(att.isFileAttachment && att.isFileAttachment());
        } catch (e) { return false; }
    },

    /** Off Windows: whether `path` is a PROGRAM by what it is rather than by
     *  its name -- the name rule (lib/open-guard.ts) cannot see a script
     *  without an extension (Ubuntu W15, 2026-11-24: a `#!/bin/sh` file
     *  without one, opened from a link after Open, went to the desktop's
     *  application for shell scripts). MJT 2026-11-24, "Bit + program
     *  content": the executable bit AND either a program's first bytes
     *  (wvIsProgramHeader: `#!`, ELF, Mach-O, universal binary) or a name with
     *  no extension (macOS Terminal runs an extension-less +x text file as a
     *  shell script). The bit alone is not enough: NTFS and exFAT drives are
     *  often mounted with every file +x, and a PDF there must still be asked
     *  about, not refused. A folder is never one: Unix's isExecutable has no
     *  folder check (nsLocalFileUnix.cpp: access(X_OK), which a searchable
     *  folder passes), and a folder link opens the file manager. A file that
     *  is not there is not one either (the callers say "not found" or let
     *  Zotero do). Windows: false -- the extension decides there, as the
     *  system does (`_wvExecBitApplies`, which the guard specs switch on).
     *  Cannot tell -- the bit, or the first bytes of a file that has it: true,
     *  never run. Guards: file-links.spec.js, open-guard.spec.js. */
    async _wvRunsAsProgram(path: string): Promise<boolean> {
        try {
            if (!this._wvExecBitApplies()) return false;
            const f: any = Zotero.File.pathToFile(path);
            if (!f.exists() || f.isDirectory()) return false;
            if (!f.isExecutable()) return false;
        } catch (e) {
            Zotero.debug("[Weavero] executable-bit check err: " + e);
            return true;
        }
        if (wvHasNoExtension(path)) return true;
        try {
            const head = await IOUtils.read(path, { maxBytes: 4 });
            return wvIsProgramHeader(head);
        } catch (e) {
            Zotero.debug("[Weavero] program-header read err: " + e);
            return true;
        }
    },

    /** Whether the executable bit decides anything here (not on Windows). */
    _wvExecBitApplies(): boolean {
        return !Zotero.isWin;
    },

    /** Whether a link, a row or a card may open the attachment `att` (security
     *  review 2026-11-22). A file Zotero's own reader shows opens. A file the
     *  system would run (lib/open-guard.ts, or off Windows a program by its
     *  bit and content: `_wvRunsAsProgram`) is never opened from there: it is
     *  refused with a notice. Any other file -- one Zotero cannot show, or
     *  shows only through an external viewer the user set -- opens in another
     *  application only after the user confirms, the real file name in front
     *  of them. Anything that is not a stored file is not this check's.
     *  `askExternal: false` opens that other file with no question, as Zotero's
     *  own double-click does (zoteroPane.js viewAttachment): ONLY for a row that
     *  names the attachment itself -- the reference menu's rows of a cited item's
     *  files (MJT 2026-11-24, "Open, no question"). A program is refused all the
     *  same. */
    async _wvMayOpenAttachment(att: any, win?: any, opts?: { askExternal?: boolean }): Promise<boolean> {
        try {
            if (!att || !att.isAttachment || !att.isAttachment()) return true;
            if (!this._isOpenableFileAttachment(att)) return true;
            const type = att.attachmentReaderType || "";
            let viewer = "";
            try { viewer = type ? String(Zotero.Prefs.get("fileHandler." + type) || "") : ""; } catch (e) {}
            if (type && !viewer) return true;
            let name = "";
            let path = "";
            try { const p = await att.getFilePathAsync(); if (p) { path = String(p); name = PathUtils.filename(p); } } catch (e) {}
            if (!name) { try { name = String(att.attachmentFilename || ""); } catch (e) {} }
            if (wvIsRunnableFile(name) || (path && await this._wvRunsAsProgram(path))) {
                (this as any)._wvShowLinkRefused(wvStr("weavero-misc-link-refused-runnable", { name }), win);
                return false;
            }
            if (type) return true;   // the external viewer the user chose for this type
            if (opts && opts.askExternal === false) return true;
            return !!(this as any)._wvAskOpenExternal(win, name);
        } catch (e) {
            Zotero.debug("[Weavero] _wvMayOpenAttachment err: " + e);
            return false;
        }
    },

    /** Whether "Open in External Viewer" (the items menu, the tab menu) may
     *  hand the file `path` of the attachment `att` to the system
     *  (Zotero.launchFile). A file the system would run is refused with
     *  Weavero's notice, on every Zotero version: the same rule as
     *  `_wvMayOpenAttachment` (lib/open-guard.ts, and off Windows
     *  `_wvRunsAsProgram`). Then Zotero's own check where it has one:
     *  11.0-beta.8 (112fe9309, "Refuse executable files however they're
     *  opened") refuses in `Zotero.FileHandlers.canLaunch` every file
     *  `isExecutable()` calls one, with its own alert; asked as a file the user
     *  opens from his own list (`fromLink: false`), it asks nothing else. Until
     *  this check (1.3.0-trial1202) the entry launched any file, a program
     *  included. A check that fails: false, nothing opens. Guard:
     *  test/open-guard.spec.js ("Open in External Viewer refuses a program
     *  file"). */
    async _wvMayLaunchExternal(att: Zotero.Item | null, path: string, win?: Window): Promise<boolean> {
        try {
            const name = PathUtils.filename(path);
            if (wvIsRunnableFile(name) || await this._wvRunsAsProgram(path)) {
                this._wvShowLinkRefused(wvStr("weavero-misc-link-refused-runnable", { name }), win);
                return false;
            }
            const FH = (Zotero as unknown as { FileHandlers?: { canLaunch?: (p: string, o: { libraryID?: number, fromLink?: boolean, window?: Window }) => boolean } }).FileHandlers;
            if (FH && typeof FH.canLaunch === "function") {
                return !!FH.canLaunch(path, { libraryID: att ? att.libraryID : undefined, fromLink: false, window: win });
            }
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _wvMayLaunchExternal err: " + wvTabSessionErrText(e));
            return false;
        }
    },

    /** The question before a file opens in another application: Open or
     *  Cancel, Cancel the default. True: Open. */
    _wvAskOpenExternal(win: any, name: string): boolean {
        try {
            const w = (win && win.document) ? win : Zotero.getMainWindow();
            const ps: any = Services.prompt;
            const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING
                + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL
                + ps.BUTTON_POS_1_DEFAULT;
            return ps.confirmEx(w, wvStr("weavero-misc-open-external-title"),
                wvStr("weavero-misc-open-external-message", { name: name || "?" }),
                flags, wvStr("weavero-misc-open-external-button"), "", "", null, {}) === 0;
        } catch (e) {
            Zotero.debug("[Weavero] _wvAskOpenExternal err: " + e);
            return false;
        }
    },

    /** The web page a paper with no file of its own opens: its URL field when
     *  that is an http(s) address, else its DOI at doi.org, else the first
     *  http(s) URL of its attachments -- what Zotero's View Online offers
     *  (locateMenu.js), never a file or an application link. Null: none. */
    _wvItemWebURL(item: any): string | null {
        try {
            if (!item || !item.getField) return null;
            const url = String(item.getField("url") || "").trim();
            if (wvIsWebURL(url)) return url;
            const doi = item.getField("DOI");
            const clean = doi && (Zotero.Utilities as any).cleanDOI ? (Zotero.Utilities as any).cleanDOI(doi) : null;
            if (clean) return "https://doi.org/" + encodeURIComponent(clean);
            if (item.isRegularItem && item.isRegularItem()) {
                for (const id of item.getAttachments() || []) {
                    const a: any = Zotero.Items.get(id);
                    const u = a ? String(a.getField("url") || "").trim() : "";
                    if (wvIsWebURL(u)) return u;
                }
            }
        } catch (e) {}
        return null;
    },

    /** For a regular item, pick the attachment an "Open" link should
     *  target — preferring PDF, then EPUB, then HTML snapshot, then any
     *  other stored file attachment (which `zotero://open` opens with
     *  the OS default app). Linked-URL attachments are skipped (no
     *  file). Returns the attachment Zotero.Item or null. Sync — relies
     *  on the item's attachments already being loaded (true for items
     *  shown in any UI surface). Mirrors the spirit of
     *  `getBestAttachment()` without the async DB round-trip. */
    _openableAttachmentFor(item) {
        try {
            if (!item || !item.isRegularItem || !item.isRegularItem()) return null;
            // The user's chosen default wins over the ranking below, exactly
            // as it does for double-click. This one is the worst place to get
            // wrong: the chosen key is BAKED INTO the link, so a "Copy
            // zotero://open Link" built from the heuristic keeps opening the other file
            // forever -- for the user and for anyone they send it to (found
            // 2026-08-04). Only a stored FILE attachment can be a link target
            // (`zotero://open` requires one), so a chosen note or linked URL
            // correctly falls through to the ranking.
            try {
                const chosen = this._wvGetDefaultChild && this._wvGetDefaultChild(item);
                if (chosen && !chosen.deleted && this._isOpenableFileAttachment(chosen)) {
                    return chosen;
                }
            } catch (e) {}
            const ids = (item.getAttachments && item.getAttachments()) || [];
            const rank = (t) => (t === "pdf" ? 0 : t === "epub" ? 1 : t === "snapshot" ? 2 : 3);
            let best: Zotero.Item | null = null, bestRank = 99;
            for (const id of ids) {
                // `Zotero.Items.get` returns FALSE for a missing id (typed since
                // zotero-types 4.1.3) -- guard before touching the item.
                const att = Zotero.Items.get(id);
                if (!att || !this._isOpenableFileAttachment(att)) continue;
                const r = rank(att.attachmentReaderType);
                if (r < bestRank) { best = att; bestRank = r; }
            }
            return best;
        } catch (e) { return null; }
    },

    /* ---- PDF selection links -------------------------------------------
     *
     *  A PDF position (`{pageIndex, rects}`) has no representation in
     *  `zotero://open`: `OpenExtension` maps only annotation / page / cfi /
     *  sel, and the latter two are EPUB / snapshot selectors. Yet the reader
     *  itself handles positions fully -- `pdf-view.js` navigate() scrolls to
     *  `location.position` and calls `_highlightPosition()` on it. So only the
     *  URL vocabulary is missing, and `wvpos` supplies it.
     *
     *  Design constraints this satisfies:
     *    • SELF-CONTAINED -- the position travels inside the link, so it does
     *      not break when a bookmark/outline entry that produced it is deleted,
     *      renamed, or never existed on the reader's machine.
     *    • DEGRADES -- `page` is always emitted alongside, and Zotero ignores
     *      unknown query params, so a plain install still opens the right page.
     *      (Weavero's own link handler in index.ts reads `wvpos`.)
     *    • Carries the selected TEXT as a fallback for a future resolver: rects
     *      are exact but tied to this exact file, text survives re-pagination.
     */

    /** Encode `{position, text}` into a `wvpos` payload: compact JSON, base64,
     *  URL-safe. Coordinates are rounded to 2dp -- sub-point precision is
     *  meaningless for a highlight and costs link length. */
    _wvEncodeSelectionPos(sel: any): string | null {
        try {
            const p = sel && sel.position;
            if (!p || !Array.isArray(p.rects) || !p.rects.length) return null;
            const r2 = (n: any) => Math.round(Number(n) * 100) / 100;
            const payload: any = {
                p: p.pageIndex || 0,
                r: p.rects.map((r: any) => [r2(r[0]), r2(r[1]), r2(r[2]), r2(r[3])]),
            };
            // Format version. Bump on any breaking change to the payload;
            // the decoder stays tolerant of every version it has ever read.
            payload.v = 1;
            // TEXT FALLBACK, role-based (designed with the user 2026-08-02;
            // W3C TextQuoteSelector semantics for the context fields):
            //   short  (< 60)   -> full `t` + 16-char `tp`/`ts` context, which
            //                      disambiguates WHICH occurrence of a common
            //                      phrase was meant ("Figure 3" x20).
            //   medium (60-400) -> full `t` alone; a quote this long is unique
            //                      in a document and its end is start+length.
            //   long   (> 400)  -> `t` = FIRST 200 + `tt` = LAST 200. Same 400
            //                      budget as the old head-only cap, but the
            //                      tail lets a resolver recover the EXACT span
            //                      (end = tail match + 200) instead of only the
            //                      first 400 chars. A 200-char tail is unique,
            //                      so the interior-occurrence failure that
            //                      killed using `ts` as end anchor cannot
            //                      happen. `tt` present == "t is truncated".
            const t = String((sel.text || "")).replace(/\s+/g, " ").trim();
            if (t) {
                if (t.length > 400) {
                    payload.t = t.slice(0, 200);
                    payload.tt = t.slice(-200);
                } else {
                    payload.t = t;
                    if (t.length < 60) {
                        const tp = String(sel.prefix || "").replace(/\s+/g, " ").slice(-16);
                        const ts = String(sel.suffix || "").replace(/\s+/g, " ").slice(0, 16);
                        if (tp) payload.tp = tp;
                        if (ts) payload.ts = ts;
                    }
                }
            }
            // KIND. A pin is a POINT, stored as a zero-area rect
            // (`rects: [[x,y,x,y]]`, `anchor: "point"`). Encoding it like a text
            // selection would decode fine and then paint a zero-area highlight
            // -- i.e. nothing, while reporting success. Say so explicitly, and
            // fall back to detecting degeneracy so links built from pin
            // bookmarks that predate this flag still resolve correctly.
            const degenerate = payload.r.every((x: any) => x[2] - x[0] === 0 && x[3] - x[1] === 0);
            if (p.anchor === "point" || degenerate) payload.k = "pin";
            const json = JSON.stringify(payload);
            const b64 = btoa(unescape(encodeURIComponent(json)));
            return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        } catch (e) { return null; }
    },

    /** Inverse of `_wvEncodeSelectionPos`. Returns `{position, text}` or null. */
    _wvDecodeSelectionPos(raw: string): any {
        try {
            if (!raw) return null;
            let b64 = String(raw).replace(/-/g, "+").replace(/_/g, "/");
            while (b64.length % 4) b64 += "=";
            const json = decodeURIComponent(escape(atob(b64)));
            const o = JSON.parse(json);
            if (!o || !Array.isArray(o.r) || !o.r.length) return null;
            const degenerate = o.r.every((x: any) => x[2] - x[0] === 0 && x[3] - x[1] === 0);
            return {
                position: { pageIndex: Number(o.p) || 0, rects: o.r },
                version: Number(o.v) || 0,
                text: typeof o.t === "string" ? o.t : "",
                // Present only when `text` is the truncated HEAD of a long
                // selection: the last 200 chars, for exact-span recovery.
                textTail: typeof o.tt === "string" ? o.tt : "",
                // TextQuoteSelector-style context (short selections only).
                prefix: typeof o.tp === "string" ? o.tp : "",
                suffix: typeof o.ts === "string" ? o.ts : "",
                kind: (o.k === "pin" || degenerate) ? "pin" : "text",
            };
        } catch (e) { return null; }
    },

    /** Intercept `zotero://open…&wvpos=…` at `ZoteroPane.loadURI`.
     *
     *  THE choke point for links arriving from OUTSIDE Zotero:
     *  `commandLineHandler.js` routes an external `zotero://` click to
     *  `mainWindow.ZoteroPane.loadURI(uri.spec)` with the URL still intact,
     *  before Zotero's protocol handler parses it and drops params it doesn't
     *  know. Weavero's own link surfaces call `handleZoteroURI` directly, so
     *  they never reached here -- which is why a link clicked in another app
     *  only ever landed on the page (trace ring stayed empty, 2026-07-31).
     *
     *  Only wvpos links, paper-key open links (Zotero ignores a regular
     *  item's key, 0.22.3-dev.49), note-heading links (`?wvheading=`, Zotero
     *  selects the note and drops the heading) and note links Better Notes is
     *  not there to take are diverted; everything else calls
     *  straight through, so no existing behaviour changes. Versioned re-wiring (not a boolean):
     *  a reload must be able to unhook the STALE closure and re-hook, or the
     *  dead copy keeps running -- the trap `Notes.open` / `Reader.open` hit. */
    _wvWireLoadURIHook(win: any) {
        try {
            const zp: any = win && win.ZoteroPane;
            if (!zp || typeof zp.loadURI !== "function") return;
            if (zp._wvLoadURIWired === WV_LOADURI_WIRE_V) return;
            // Peel any earlier version before installing this one.
            if (zp._wvOrigLoadURI) {
                try { zp.loadURI = zp._wvOrigLoadURI; } catch (e) {}
                delete zp._wvOrigLoadURI;
                delete zp._wvLoadURIWired;
            }
            const orig = zp.loadURI;
            zp._wvOrigLoadURI = orig;
            zp.loadURI = function (uri: any, ...rest: any[]) {
                try {
                    // Resolve the LIVE plugin at call time -- never close over
                    // `this`; the wrap outlives any single plugin instance.
                    const plugin: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    if (plugin && typeof uri === "string"
                        && /^zotero:\/\/open/i.test(uri)
                        && (/[?&]wvpos=/i.test(uri) || plugin._wvIsPaperOpenLink(uri))) {
                        // wvpos: a position Zotero's handler drops; a paper's
                        // key: a link Zotero's handler ignores (_buildOpenLink).
                        plugin._wvLinkRing("loadURI: intercepted " + (/[?&]wvpos=/i.test(uri) ? "wvpos" : "paper-key open") + " link");
                        Promise.resolve(plugin.handleZoteroURI(uri)).catch(() => {});
                        return;
                    }
                    if (plugin && typeof uri === "string"
                        && /^zotero:\/\/select\//i.test(uri) && /[?&]wvheading=/i.test(uri)) {
                        plugin._wvLinkRing("loadURI: intercepted note-heading link");
                        Promise.resolve(plugin.handleZoteroURI(uri)).catch(() => {});
                        return;
                    }
                    // Items named with a collection: Zotero finds only those directly in
                    // it, and none once it is gone; links copied before 1.4.0 name it for
                    // any item (_currentCollectionScope). handleZoteroURI finds the item.
                    if (plugin && typeof uri === "string" && plugin._wvIsStrayCollectionLink(uri)) {
                        plugin._wvLinkRing("loadURI: intercepted select link with a collection");
                        Promise.resolve(plugin.handleZoteroURI(uri)).catch((e) => Zotero.logError(e));
                        return;
                    }
                    // A note link: Better Notes' own, unless it names a heading
                    // (the id is Weavero's) or that plugin is not there to
                    // take it, when Zotero has no handler for the link at all.
                    if (plugin && typeof uri === "string" && /^zotero:\/\/note\//i.test(uri)
                        && (/[?&]wvheading=/i.test(uri) || !plugin._wvNoteExtension(uri))) {
                        plugin._wvLinkRing("loadURI: intercepted note link");
                        Promise.resolve(plugin.handleZoteroURI(uri)).catch(() => {});
                        return;
                    }
                } catch (e) {}
                return orig.apply(this, [uri, ...rest]);
            };
            zp._wvLoadURIWired = WV_LOADURI_WIRE_V;
            // Ring the successful wire — its ABSENCE in Zotero._wvLinkLog is
            // what diagnosed the unwired-window case (2026-08-05).
            try { this._wvLinkRing("loadURI hook wired (v" + WV_LOADURI_WIRE_V + ")"); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] _wvWireLoadURIHook err: " + e); }
    },

    /** Restore the native `loadURI` (shutdown / window unload). */
    _wvUnwireLoadURIHook(win: any) {
        try {
            const zp: any = win && win.ZoteroPane;
            if (zp && zp._wvOrigLoadURI) {
                zp.loadURI = zp._wvOrigLoadURI;
                delete zp._wvOrigLoadURI;
                delete zp._wvLoadURIWired;
            }
        } catch (e) {}
    },

    /** The window that already shows the document a `zotero://open` link
     *  targets — a reader window, or whichever main window hosts its tab —
     *  or null when the document isn't open anywhere (or the URL doesn't
     *  name an item). Used by the CommandLineIngester wrap to focus the
     *  RIGHT window on external link delivery. */
    _wvLinkTargetWindow(spec: string): any {
        try {
            const m = String(spec).match(/^zotero:\/\/open\/(?:library|groups\/(\d+))\/items\/([A-Z0-9]{8})/i);
            if (!m) return null;
            let libraryID = Zotero.Libraries.userLibraryID;
            if (m[1]) {
                const g: any = Zotero.Groups.get(parseInt(m[1], 10));
                if (!g) return null;
                libraryID = g.libraryID;
            }
            const item: any = Zotero.Items.getByLibraryAndKey(libraryID, m[2].toUpperCase());
            if (!item) return null;
            // The link normally names an attachment; if it names a regular
            // item, any of its attachments' readers counts as the target.
            const ids = new Set<number>([item.id]);
            try {
                if (item.isRegularItem && item.isRegularItem()) {
                    for (const aid of (item.getAttachments() || [])) ids.add(aid);
                }
            } catch (e) {}
            for (const r of ((Zotero as any).Reader && (Zotero as any).Reader._readers || [])) {
                try {
                    if (!r || !ids.has(r.itemID)) continue;
                    const w = r._window;   // main window for a ReaderTab, the
                                           // standalone window for window readers
                    if (w && !w.closed) return w;
                } catch (e) {}
            }
            return null;
        } catch (e) { return null; }
    },

    /** Fix the "stolen focus" on external links: `CommandLineIngester.ingest`
     *  unconditionally does `mainWindow.focus()` before loadURI (upstream
     *  commandLineHandler.js) -- so a link whose target lives in ANOTHER
     *  window briefly raised the last-active main window (its tab bar
     *  flashing over the target window read as a phantom tab, 2026-08-05).
     *  Wrap ingest: when the linked document is already open somewhere,
     *  focus ITS window and route the URL through loadURI WITHOUT the main
     *  raise; anything else falls through to the original untouched.
     *  Versioned re-wiring; live plugin resolution (reload-safe). */
    _wvWireCmdLineIngester() {
        try {
            const CI: any = (Zotero as any).CommandLineIngester;
            if (!CI || typeof CI.ingest !== "function") return;
            if (CI._wvIngestWired === WV_CMDLINE_WIRE_V) return;
            if (CI._wvOrigIngest) {
                try { CI.ingest = CI._wvOrigIngest; } catch (e) {}
                delete CI._wvOrigIngest;
                delete CI._wvIngestWired;
            }
            const orig = CI.ingest;
            CI._wvOrigIngest = orig;
            CI.ingest = async function (...args: any[]) {
                try {
                    const plugin: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    if (plugin) {
                        const { CommandLineOptions } = ChromeUtils.importESModule(
                            "chrome://zotero/content/modules/commandLineOptions.mjs");
                        const uri: any = CommandLineOptions.url;
                        if (uri && uri.schemeIs && uri.schemeIs("zotero")) {
                            const tw = plugin._wvLinkTargetWindow(uri.spec);
                            if (tw) {
                                plugin._wvLinkRing("cmdline: target open in “"
                                    + String(tw.document && tw.document.title || "?").slice(0, 20)
                                    + "” — focusing it, skipping the main-window raise");
                                try { tw.focus(); } catch (e) {}
                                const mw: any = Zotero.getMainWindow();
                                if (mw && mw.ZoteroPane) {
                                    try { mw.ZoteroPane.loadURI(uri.spec); } catch (e) {}
                                }
                                // Consume the URL so the original ingest can't
                                // re-handle it (and re-raise the main window);
                                // its file/CSL handling still runs below.
                                CommandLineOptions.url = null;
                            }
                        }
                    }
                } catch (e) {}
                return orig.apply(this, args);
            };
            CI._wvIngestWired = WV_CMDLINE_WIRE_V;
            this._wvLinkRing("cmdline ingester wired (v" + WV_CMDLINE_WIRE_V + ")");
        } catch (e) { Zotero.debug("[Weavero] _wvWireCmdLineIngester err: " + e); }
    },

    /** Restore the native ingest (shutdown). */
    _wvUnwireCmdLineIngester() {
        try {
            const CI: any = (Zotero as any).CommandLineIngester;
            if (CI && CI._wvOrigIngest) {
                CI.ingest = CI._wvOrigIngest;
                delete CI._wvOrigIngest;
                delete CI._wvIngestWired;
            }
        } catch (e) {}
    },

    /** The right-clicked point, in PDF coordinates: `{pageIndex, x, y}`.
     *  Resolves the page from the clicked element, then converts through that
     *  page's viewport (`convertToPdfPoint` expects coordinates relative to the
     *  page div, hence the rect subtraction). Null when the click wasn't over a
     *  rendered page, or was over Reading Mode's text. */
    _wvClickPointToPdf(reader: any, event: any): any {
        try {
            const ir = reader && reader._internalReader;
            // COORDINATE SOURCE: the reader's view context menu carries the
            // click as `x` / `y` (see createViewContextMenu in the reader's
            // context-menu.js -- `x: params.x, y: params.y`), NOT clientX /
            // clientY. Reading only the DOM-event names made this return null
            // every time, so the entry never appeared (2026-07-31). Accept all
            // three shapes.
            const pick = (...vals: any[]) => vals.find((v) => Number.isFinite(v));
            const p0 = (event && event.params) || {};
            let cx = pick(event && event.clientX, event && event.x, p0.clientX, p0.x);
            let cy = pick(event && event.clientY, event && event.y, p0.clientY, p0.y);
            if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
            // The pane under the point: a split reader has two.
            const pv = ir && (wvInPane(ir._secondaryView, cx, cy) ? ir._secondaryView : ir._primaryView || ir._lastView);
            const win = pv && pv._iframeWindow;
            const app = win && (win.PDFViewerApplication
                || (win.wrappedJSObject && win.wrappedJSObject.PDFViewerApplication));
            if (!app || !app.pdfViewer || wvReadingAt(ir, cx, cy)) return null;
            // COORDINATE SPACES: the menu's x/y are in the READER's space,
            // while page rects come from the nested pdf.js iframe. Comparing
            // them directly shifted every point by the iframe's offset, so
            // clicks genuinely inside the sheet tested as outside it and the
            // pin entries vanished (2026-07-31). Same conversion the existing
            // pin capture uses (`_wvCaptureReaderPosition`).
            try {
                if (pv._iframe) {
                    const br = pv._iframe.getBoundingClientRect();
                    cx -= br.x;
                    cy -= br.y;
                }
            } catch (e) {}
            const pages = app.pdfViewer._pages || [];
            // STRICTLY inside a page. A point outside the sheet has no PDF
            // coordinates, so a pin there is meaningless -- clamping a margin
            // click to the page edge (tried briefly) just invents a position
            // the user never indicated. Outside a page, callers get null and
            // omit the entry; the page-level link remains available.
            for (let i = 0; i < pages.length; i++) {
                const pageView = pages[i];
                if (!pageView || !pageView.div || !pageView.viewport) continue;
                const r = pageView.div.getBoundingClientRect();
                if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) continue;
                const pt = pageView.viewport.convertToPdfPoint(cx - r.left, cy - r.top);
                if (!pt) return null;
                return { pageIndex: i, x: pt[0], y: pt[1] };
            }
        } catch (e) {}
        return null;
    },

    /** The page a right-click is on (0-based), when the reader names no word under it: the page under the point, else --
     *  beside the pages -- the one the clicked pane of the reader is at. Null when neither is known. */
    _wvClickPage(reader: WvClickReader, event: { params?: { x?: number; y?: number } }): number | null {
        try {
            const pt = this._wvClickPointToPdf(reader, event);
            if (pt) return pt.pageIndex;
            const ir = reader && reader._internalReader, st = ir && ir._state, p = (event && event.params) || {};
            const stats = st && (p.x !== undefined && p.y !== undefined && wvInPane(ir._secondarySDTView || ir._secondaryView, p.x, p.y) ? st.secondaryViewStats : st.primaryViewStats);
            if (stats && typeof stats.pageIndex === "number" && stats.pageIndex >= 0) return stats.pageIndex;
        } catch (e) {}
        return null;
    },

    /** Place the pin once the target page has actually RENDERED, then confirm
     *  it survived.
     *
     *  A fixed delay was a guess, and the log showed why it fails: `built` only
     *  means the page has a div and a viewport, so the pin could be placed at
     *  `renderingState: 0`, and the render triggered by our own scroll then
     *  wiped it (a marker lives in the page's layer). The highlight path never
     *  hit this because `_wvOutlineHighlightInPlace` already waits for
     *  `renderingState === 3`.
     *
     *  So: wait for state 3, place, then re-check once -- if a late render
     *  still took it, place it again. 2026-08-01. */
    _wvPlacePinWhenRendered(reader: any, pv: any, pageIndex: number, rects: any[], tries?: number, seqIn?: number) {
        const n = tries || 0;
        // Generation stamp: every NEW placement request (a fresh link click)
        // invalidates all in-flight poll loops and clear timers from earlier
        // clicks. Without it, N rapid clicks left N flat 2200 ms clears all
        // racing the ONE current pin, so it vanished at whatever remainder the
        // oldest timer happened to hold ("disappears at inconsistent times
        // when clicked several times", 2026-08-05). Same convention as the
        // highlight path's _wvHlSeq.
        let seq: any = seqIn;
        if (seq == null) {
            (pv as any)._wvLinkPinSeq = ((pv as any)._wvLinkPinSeq || 0) + 1;
            seq = (pv as any)._wvLinkPinSeq;
        }
        const live = () => (pv as any)._wvLinkPinSeq === seq;
        const st = wvTimeout;
        try {
            const app = pv && pv._iframeWindow
                && (pv._iframeWindow.PDFViewerApplication
                    || (pv._iframeWindow.wrappedJSObject
                        && pv._iframeWindow.wrappedJSObject.PDFViewerApplication));
            const pgv = app && app.pdfViewer && app.pdfViewer._pages
                && app.pdfViewer._pages[pageIndex];
            const rendered = !!(pgv && pgv.div && pgv.viewport && pgv.renderingState === 3);
            if (rendered && !live()) {
                this._wvLinkRing("pin: placement superseded by a newer click (seq " + seq + ")");
                return;
            }
            if (rendered) {
                // HOLD it. The default marker self-fades 2.2s after placement,
                // but a link opens a document that is still settling -- the
                // reader's own navigation lands after ours -- so the fade can
                // expire before the view even arrives, leaving the right spot
                // with no pin on it (reported 2026-08-01). Place it persistent
                // and clear it on OUR clock, timed from when the view is
                // actually there.
                this._wvReaderShowPin(reader, { pageIndex, rects }, undefined, { persist: true });
                this._wvLinkRing("pin placed (renderingState=3, tries=" + n + ")");
                // Cleared 2200ms after the pin STOPS MOVING (see the watcher
                // below), matching _wvReaderShowPin's own startFade(2200)
                // convention -- an earlier flat 6s made link pins linger about
                // three times longer than every other marker in the plugin.

                // RE-PLACE after layout settles, unconditionally.
                //
                // On a link that OPENS the document (vs one already in a tab),
                // pdf.js lays pages out with estimated heights and then
                // REFLOWS once they are all measured. The pin is positioned
                // absolutely from pageView.div.offsetTop at placement time, so
                // the reflow moves the page and strands the marker at the old
                // offset -- measured as a client top of 24088 against a 962px
                // viewport, i.e. document-space coordinates that the container
                // scroll no longer applies to. Re-placing recomputes them
                // against the settled layout; it also covers the older case of
                // a late render simply dropping the element (2026-08-01).
                // Clear on the plugin's usual marker convention
                // (_wvReaderShowPin's own startFade(2200)).
                //
                // NO reflow watcher here: dev.20/21 re-placed the pin whenever
                // the page's offsetTop moved, on the theory that a fresh open
                // reflowed underneath it. The trace disproved that -- the
                // watcher never fired once, and the page never moved. The real
                // difference is the pin's PARENT on a freshly-opened document
                // (its rect comes back in document coords, i.e. it is not
                // inside the scrolling container), so the watcher was pure
                // complexity on the path.
                st(() => { try { if (live()) this._wvClearStalePin(pv); } catch (e) {} }, 2200);

                return;
            }
        } catch (e) {}
        // ~18s of patience. 6s proved too tight in practice: a page that has
        // to render from scratch (heavy PDF, slow machine, or a window Gecko
        // is throttling because it lacks focus) can exceed it, and giving up
        // is unrecoverable -- the pin never appears at all. Idle polls are
        // near-free; the ring records a give-up either way (2026-08-01).
        if (n < 120) {
            st(() => { if (live()) this._wvPlacePinWhenRendered(reader, pv, pageIndex, rects, n + 1, seq); }, 150);
        } else {
            this._wvLinkRing("pin: page never reached renderingState 3");
        }
    },

    /** Capped ring for the wvpos link path, baked into the BUILD so a failing
     *  click is already recorded rather than needing to be reproduced live
     *  (the lesson from the sidebar-oscillation hunt). Read with
     *  `Zotero._wvLinkLog.join("\n")`. */
    _wvLinkRing(m: string) {
        try {
            const Z: any = Zotero as any;
            if (!Z._wvLinkLog) Z._wvLinkLog = [];
            Z._wvLinkLog.push(new Date().toISOString().slice(11, 23) + " " + m);
            if (Z._wvLinkLog.length > 200) Z._wvLinkLog.shift();
        } catch (e) {}
    },

    /** Paint the `wvpos` highlight after a link has opened the document.
     *
     *  The reader DOES navigate to `location.position`, and its own
     *  `_highlightPosition()` runs -- but that just stores the object and
     *  re-renders, and the object we handed it was built in CHROME. Read from
     *  the view's compartment its `rects` come back undefined, so nothing is
     *  painted: the link lands on the right words with no highlight (reported
     *  2026-07-31). Zotero never hits this because its own positions are built
     *  inside the view.
     *
     *  So re-apply it through `_wvOutlineHighlightInPlace`, which already does
     *  the `cloneInto` dance for exactly this reason and is what the outline's
     *  own navigation uses. Polls briefly because the reader may still be
     *  opening when the link is followed. */
    _wvHighlightAfterOpen(itemID: number, position: any, tries?: number, kindIn?: string) {
        const n = tries || 0;
        const kind = kindIn
            || ((position && position.anchor === "point") ? "pin" : null)
            || ((position && Array.isArray(position.rects)
                 && position.rects.length
                 && position.rects.every((x: any) => x[2] - x[0] === 0 && x[3] - x[1] === 0))
                ? "pin" : "text");
        try {
            const reader: any = (Zotero.Reader._readers || [])
                .find((r: any) => r.itemID === itemID);
            if (!n) this._wvLinkRing("highlightAfterOpen: enter item=" + itemID
                + " readers=" + (Zotero.Reader._readers || []).length
                + " matched=" + !!reader);
            const ir = reader && reader._internalReader;
            const pv = ir && (ir._primaryView || ir._lastView);
            const rects = position && position.rects;
            const pageIndex = (position && position.pageIndex) || 0;
            if (!n && Array.isArray(rects) && rects.length) this._wvReaderPlaceOff(itemID);
            // READING MODE arrival. The PDF view is hidden there -- its pages
            // may never render, and the base-view highlight/pin would paint
            // into a view the user cannot see, so a link opening into an
            // RM-restored reader silently did nothing (review bug,
            // 2026-08-02). Route through the RM navigation instead: it maps
            // the PDF-space position into the reflow, lands it by the same
            // quarter rule, and shows the spotlight highlight (text) or the
            // RM pin marker (point).
            try {
                if (reader && this._wvReadingModeActive(reader)) {
                    const sdtv = this._wvOutlineRmView(reader);
                    if (sdtv) {
                        this._wvLinkRing("highlightAfterOpen: RM route page="
                            + pageIndex + " kind=" + kind);
                        const idoc = reader._iframeWindow && reader._iframeWindow.document;
                        const node: any = { title: "", position: { pageIndex, rects } };
                        if (kind === "pin") node.position.anchor = "point";
                        Promise.resolve(this._wvOutlineRmNavigate(reader, idoc, node)).catch(() => {});
                        return;
                    }
                    // RM is on but the SDT view isn't built yet (the reader is
                    // still opening) -- keep polling, same budget as the base
                    // path.
                    if (n < 120) {
                        const st0 = wvTimeout;
                        st0(() => this._wvHighlightAfterOpen(itemID, position, n + 1, kind), 150);
                    } else {
                        this._wvLinkRing("highlightAfterOpen: RM view never became ready");
                    }
                    return;
                }
            } catch (e) {}
            // Wait for the target page to be BUILT -- both the scroll (which
            // reads the page viewport) and the highlight need real layout.
            let built = false;
            try {
                const app = pv && pv._iframeWindow
                    && (pv._iframeWindow.PDFViewerApplication
                        || (pv._iframeWindow.wrappedJSObject
                            && pv._iframeWindow.wrappedJSObject.PDFViewerApplication));
                const pageView = app && app.pdfViewer && app.pdfViewer._pages
                    && app.pdfViewer._pages[pageIndex];
                built = !!(pageView && pageView.div && pageView.viewport);
                // DEADLOCK BREAKER: pdf.js only builds pages near the viewport,
                // so waiting for the target page to be built before scrolling
                // to it waits forever when the reader is parked elsewhere --
                // observed as `built=false` for the full poll (2026-07-31).
                // Drive the page in first; the build then follows and the
                // quarter-rule scroll below refines the landing.
                if (!built && app && app.pdfViewer) {
                    if (n === 0 || n === 12 || n === 30) {
                        // A PRIMITIVE assignment, not scrollPageIntoView({...}):
                        // an options object built in chrome reads as empty
                        // across the Xray boundary, so the call no-ops WITHOUT
                        // throwing -- which is why the catch-fallback never ran
                        // (2026-07-31). Same class of bug as the highlight.
                        try { app.pdfViewer.currentPageNumber = pageIndex + 1; } catch (e2) {}
                        try {
                            const iw: any = pv._iframeWindow;
                            const Cu: any = (Components as any).utils;
                            if (iw && Cu) {
                                app.pdfViewer.scrollPageIntoView(
                                    wvCloneFor({ pageNumber: pageIndex + 1 }, iw));
                            }
                        } catch (e3) {}
                    }
                }
            } catch (e) {}

            if (built && Array.isArray(rects) && rects.length) {
                this._wvLinkRing("highlightAfterOpen: PAINT page=" + pageIndex
                    + " rects=" + rects.length + " afterTries=" + n);
                // TOPMOST rect drives the scroll: PDF y grows upward, so the
                // visually highest line is the one with the largest y1.
                let top = rects[0];
                for (const r of rects) if (r && r[3] > top[3]) top = r;
                // The QUARTER rule -- the same landing every outline and
                // bookmark navigation uses, rather than the reader's centring
                // (asked 2026-07-31).
                // Through the one landing (reader-land.ts _wvReaderLand): the last word
                // over the reader's own `page=` navigation or saved place, which come later
                // on a document just opened.
                this._wvReaderLand(reader, { pageIndex, rect: top }, () => {
                    if (kind === "pin") {
                        // A point gets the PIN MARKER -- highlighting a zero-area
                        // rect paints nothing at all.
                        this._wvLinkRing("highlightAfterOpen: PIN page=" + pageIndex + " afterTries=" + n);
                        // DEFER past the scroll. The marker is appended into the
                        // page's layer, and the scroll we just issued makes pdf.js
                        // re-render that page -- dropping a pin added in the same
                        // tick (observed: the PIN branch ran, no element survived).
                        // `_wvOutlineNavPageTop` defers its page marker by 260ms for
                        // the same reason.
                        this._wvPlacePinWhenRendered(reader, pv, pageIndex, rects, 0);
                        return;
                    }
                    const gen = this._wvHlNext(pv);
                    this._wvOutlineHighlightInPlace(pv, pageIndex, rects, gen, 0);
                }, { view: pv }).catch((e: Error) => this._wvLinkRing("highlightAfterOpen: landing threw " + e.message));
                return;
            }
        } catch (e) {}
        if (n >= 60) {
            this._wvLinkRing("highlightAfterOpen: not there after 60 tries, waited for without looking");
            this._wvHighlightLate(itemID, position, kind).catch((e: Error) => this._wvLinkRing("highlightAfterOpen: late landing threw " + e.message));
        }
        if (n < 60) {
            const st = wvTimeout;
            st(() => this._wvHighlightAfterOpen(itemID, position, n + 1, kind), 150);
        }
    },

    /** The same when the PDF was not there after _wvHighlightAfterOpen's 9 s (60 x 150 ms): the
     *  one landing waits for it (reader-land.ts _wvReaderOpened, _wvReaderLand), however long a
     *  held disk takes. Reading mode, known only once the reader is there, goes its own way. */
    async _wvHighlightLate(itemID: number, position: { pageIndex?: number; rects?: number[][] } | null, kind: string): Promise<void> {
        const rects = position && position.rects;
        if (!Array.isArray(rects) || !rects.length) return;
        const pageIndex = (position && position.pageIndex) || 0;
        const reader = await this._wvReaderOpened(null, itemID);
        await this._wvReaderLand(reader, async () => {
            if (!this._wvReadingModeActive(reader)) return { pageIndex, rect: wvTopBox(rects) };
            this._wvHighlightAfterOpen(itemID, position, 0, kind);
            return null;
        }, (pv) => {
            if (kind === "pin") this._wvPlacePinWhenRendered(reader, pv, pageIndex, rects, 0);
            else this._wvOutlineHighlightInPlace(pv, pageIndex, rects, this._wvHlNext(pv), 0);
        });
    },

    /** The 16-char context around a SHORT selection, read from the page's own
     *  text layer: `{prefix, suffix}` or null. Both the page text and the
     *  selection are whitespace-normalised the same way before matching, since
     *  the text layer breaks lines where the selection string does not. Any
     *  failure (page not rendered, text not found, selection spanning pages)
     *  returns null and the link is simply built without context -- the fields
     *  are an enhancement, never a requirement. */
    async _wvSelectionContext(reader: any, position: any, text: string): Promise<any> {
        try {
            const here = this._wvReaderPanes(reader)[0];   // the pane selected in has its page loaded
            const iw: any = here && here.view && here.view._iframeWindow;
            const app = iw && (iw.PDFViewerApplication
                || (iw.wrappedJSObject && iw.wrappedJSObject.PDFViewerApplication));
            const pageView = app && app.pdfViewer && app.pdfViewer._pages
                && app.pdfViewer._pages[(position && position.pageIndex) || 0];
            if (!pageView || !pageView.pdfPage) return null;
            const tc = await pageView.pdfPage.getTextContent();
            if (!tc || !tc.items) return null;
            let pageText = "";
            for (const it of tc.items) pageText += (it.str || "") + " ";
            pageText = pageText.replace(/\s+/g, " ");
            const needle = String(text || "").replace(/\s+/g, " ").trim();
            if (!needle) return null;
            const i = pageText.indexOf(needle);
            if (i < 0) return null;
            return {
                prefix: pageText.slice(Math.max(0, i - 16), i),
                suffix: pageText.slice(i + needle.length, i + needle.length + 16),
            };
        } catch (e) { return null; }
    },

    /** Full selection link: `<base>?page=<N>&wvpos=<payload>`. `page` first so
     *  a plain Zotero (which ignores `wvpos`) still lands on the right page. */
    _wvBuildSelectionPosLink(linkBase: string, sel: any): string | null {
        try {
            const enc = this._wvEncodeSelectionPos(sel);
            if (!enc) return null;
            const pageIndex = (sel.position && Number.isInteger(sel.position.pageIndex))
                ? sel.position.pageIndex : 0;
            return linkBase + "?page=" + (pageIndex + 1) + "&wvpos=" + enc;
        } catch (e) { return null; }
    },

    /** `zotero://open/…` link for an item, or null when no openable
     *  file applies:
     *    stored file attachment → …/items/<key>
     *    annotation             → …/items/<parentAttachmentKey>?annotation=<key>
     *    regular item           → …/items/<itemKey>  (the PAPER's key)
     *    note                   → zotero://note/… (_buildNoteLink)
     *    linked-URL / no-attachment / other → null
     *  A paper's link carries its own key, not its best attachment's (MJT
     *  2026-10-26: "Copying the open link from an item should just use the
     *  item key of the parent item"): it survives a replaced PDF and is
     *  the paper's backlink. A deliberate exception to "links work without
     *  Weavero": Zotero's own handler ignores a regular item's key
     *  (OpenExtension, "is not a file attachment"; MJT's zotero-dev request
     *  KqL6Tx88SRw, 2026-08-04, unanswered) -- Weavero opens what a
     *  double-click opens (handleZoteroURI, the loadURI hook). Offered only
     *  when the paper has something to open now. */
    _buildOpenLink(item) {
        if (!item) return null;
        try {
            if (item.isAnnotation && item.isAnnotation()) {
                const parent = item.parentItem
                    || (item.parentItemID && Zotero.Items.get(item.parentItemID));
                if (!this._isOpenableFileAttachment(parent)) return null;
                return "zotero://open/" + this._zoteroLibPrefix(parent.libraryID)
                    + "/items/" + parent.key + "?annotation=" + item.key;
            }
            if (item.isNote && item.isNote()) return this._buildNoteLink(item);
            if (item.isAttachment && item.isAttachment()) {
                if (!this._isOpenableFileAttachment(item)) return null;
                return "zotero://open/" + this._zoteroLibPrefix(item.libraryID)
                    + "/items/" + item.key;
            }
            if (item.isRegularItem && item.isRegularItem()) {
                if (!this._openableAttachmentFor(item)) return null;
                return "zotero://open/" + this._zoteroLibPrefix(item.libraryID)
                    + "/items/" + item.key;
            }
        } catch (e) {}
        return null;
    },

    /** A note's open link, in Better Notes' form ("u" for My Library, else
     *  the group's id). `zotero://open` was weighed and declined (MJT
     *  2026-11-05): Zotero's handler ignores a note, so such a link would need
     *  Weavero, while this one opens with either plugin, Better Notes keeps
     *  seeing it, and the links already written use it. Neither works with
     *  no plugin at all; a select link does. */
    _buildNoteLink(item) {
        try {
            if (item.libraryID === Zotero.Libraries.userLibraryID) return "zotero://note/u/" + item.key + "/";
            const gid = Zotero.Groups.getGroupIDFromLibraryID(item.libraryID);
            return gid ? "zotero://note/" + gid + "/" + item.key + "/" : null;
        } catch (e) { return null; }
    },

    /** The `zotero://note` extension Better Notes registers, or null. */
    _wvNoteExtension(url: string): any {
        try {
            const handler: any = Services.io.getProtocolHandler("zotero").wrappedJSObject;
            const ext = handler && typeof handler.getExtension === "function"
                ? handler.getExtension(Services.io.newURI(url, null, null)) : null;
            return ext && ext.noContent && typeof ext.doAction === "function" ? ext : null;
        } catch (e) { return null; }
    },

    /** Whether `url` is a `zotero://open` link whose key names a REGULAR
     *  item (the paper form `_buildOpenLink` writes): Zotero's own handler
     *  ignores it, Weavero opens it. */
    _wvIsPaperOpenLink(url: string): boolean {
        try {
            const m = /^zotero:\/\/open(?:-pdf)?\/(?:library|groups\/(\d+))\/items\/([^/?#]+)/i.exec(String(url || ""));
            if (!m) return false;
            const libID = m[1] ? Zotero.Groups.getLibraryIDFromGroupID(Number(m[1])) : Zotero.Libraries.userLibraryID;
            const it: any = libID && Zotero.Items.getByLibraryAndKey(libID, m[2]);
            return !!(it && it.isRegularItem && it.isRegularItem());
        } catch (e) { return false; }
    },

    /** Whether `item`'s open link (if any) opens in an *external* app
     *  rather than Zotero's reader — i.e. the file it points at is not
     *  a PDF / EPUB / HTML snapshot. Used to suffix the "Copy
     *  zotero://open Link" menu label with "(external app)" so the user knows the
     *  link won't open inside Zotero. Returns false when there's no
     *  open link at all (the menu entry is hidden in that case). */
    _isExternalOpenTarget(item) {
        try {
            if (!item) return false;
            let att: Zotero.Item | false | null = null;
            if (item.isAnnotation && item.isAnnotation()) {
                att = item.parentItem
                    || (item.parentItemID && Zotero.Items.get(item.parentItemID));
            } else if (item.isAttachment && item.isAttachment()) {
                att = item;
            } else if (item.isRegularItem && item.isRegularItem()) {
                att = this._openableAttachmentFor(item);
            }
            if (!att || !this._isOpenableFileAttachment(att)) return false;
            const t = att.attachmentReaderType;
            return !(t === "pdf" || t === "epub" || t === "snapshot");
        } catch (e) { return false; }
    },

    /** What the open link(s) of `items` are, for the labels that name them
     *  (`$target` in weavero.ftl): "note" when every one is a note's
     *  (zotero://note/..., `_buildNoteLink`), "external" for one item whose
     *  file opens in another application, else "open". */
    _wvOpenLinkTarget(items) {
        let n = 0, one: Zotero.Item | null = null, notes = true;
        for (const it of items) {
            if (!this._buildOpenLink(it)) continue;
            n++;
            one = one || it;
            if (!(it.isNote && it.isNote())) notes = false;
            if (n > 1 && !notes) return "open";   // said, however many follow
        }
        if (n && notes) return "note";
        return n === 1 && this._isExternalOpenTarget(one) ? "external" : "open";
    },

    /** Copy `items`' links to the clipboard, one per line.
     *  kind="select" → one line per item; `opts.collScope` (from
     *    `_currentCollectionScope`) scopes the links to that collection.
     *  kind="open"   → only items that have an open link contribute.
     *  Returns the number of links copied (0 = nothing copied). */
    _copyItemLinks(items, kind, opts?) {
        const links = this._wvItemLinks(items, kind, opts);
        if (!links.length) return 0;
        try {
            Zotero.Utilities.Internal.copyTextToClipboard(links.join("\n"));
        } catch (e) {
            Zotero.debug("[Weavero] _copyItemLinks err: " + e);
            return 0;
        }
        return links.length;
    },

    /** The links `_copyItemLinks` copies, one per line (its Copy As tooltip shows them). */
    _wvItemLinks(items, kind, opts?): string[] {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        const collScope = opts && opts.collScope;
        const links: string[] = [];
        for (const it of arr) {
            const link = kind === "open"
                ? this._buildOpenLink(it)
                : this._buildSelectLink(it, collScope);
            if (link) links.push(link);
        }
        return links;
    },

    // ---- "Copy As" submenu: citation / bibliography / export / web link ----

    /** Resolve the cite style + locale for Copy Citation / Copy Bibliography.
     *  Reuses the user's QuickCopy default (`export.quickCopy.setting`, e.g.
     *  `bibliography=http://www.zotero.org/styles/<id>`) so it matches what
     *  drag-copy / Ctrl+Shift+C produce. Falls back to the first visible style
     *  when the QuickCopy default is an `export=` translator (no cite style). */
    _wvCiteStyleAndLocale() {
        let style: string | null = null;
        let locale: string | null = null;
        try {
            const setting = Zotero.Prefs.get("export.quickCopy.setting");
            const obj: any = setting && Zotero.QuickCopy.unserializeSetting(setting);
            if (obj && obj.mode === "bibliography" && obj.id) style = obj.id;
            if (obj && obj.locale) locale = obj.locale;
        } catch (e) {}
        if (!locale) { try { locale = Zotero.Prefs.get("export.quickCopy.locale") as any; } catch (e) {} }
        if (!style) {
            try {
                const vis = Zotero.Styles.getVisible();
                if (vis && vis.length) style = vis[0].styleID;
            } catch (e) {}
        }
        return { style, locale };
    },

    /** Copy a citation (asCitations=true) or bibliography (false) for `items`
     *  to the clipboard, using the user's QuickCopy cite style. Copies plain
     *  text + HTML flavors (asHTML=false → both), so it pastes correctly into
     *  both plain and rich targets. Returns true on success. */
    _copyCitationOrBibliography(items, asCitations) {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        if (!arr.length) return false;
        try {
            const win: any = Zotero.getMainWindow();
            const FI = win && win.Zotero_File_Interface;
            if (!FI || typeof FI.copyItemsToClipboard !== "function") return false;
            const { style, locale } = this._wvCiteStyleAndLocale();
            if (!style) return false;
            FI.copyItemsToClipboard(arr, style, locale || undefined, false, !!asCitations);
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _copyCitationOrBibliography err: " + e);
            return false;
        }
    },

    /** The two versions Zotero's copy puts on the clipboard for `items` -- built with the calls
     *  of `Zotero_File_Interface.copyItemsToClipboard` (fileInterface.js, 11.0-beta.13 841-890;
     *  10.0.8 the same, plus `free()`), for the Copy As tooltip. null when there is no style. */
    _wvCiteOutputs(items, asCitations: boolean): { text: string; html: string } | null {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        if (!arr.length) return null;
        const { style, locale } = this._wvCiteStyleAndLocale();
        if (!style) return null;
        const Z = Zotero as unknown as WvCiteZotero;
        const st = Z.Styles.get(style);
        if (!st) return null;
        const eng = st.getCiteProc(locale || undefined, "html", { cache: true });
        try {
            if (asCitations) {
                eng.updateItems(arr.map((it) => it.id));
                const citation = { citationItems: arr.map((it) => ({ id: it.id })), properties: {} };
                const html = eng.previewCitationCluster(citation, [], [], "html");
                return { html, text: eng.previewCitationCluster(citation, [], [], "text") };
            }
            const html = Z.Cite.makeFormattedBibliographyOrCitationList(eng, arr, "html");
            return { html, text: Z.Cite.makeFormattedBibliographyOrCitationList(eng, arr, "text") };
        }
        finally {
            // As each version's copy: Zotero 10 frees the engine (citeproc-js: `free = () => 0`,
            // style.js; a citeproc-rs engine is never cached), 11's engines have no `free`.
            if (typeof eng.free === "function") { try { eng.free(); } catch (e) {} }
        }
    },

    /** The Copy As tooltip of `kind` for `items` (MJT 2026-12-19, option A of the copy-as
     *  report): the text the entry copies, built by the copy's own builder -- its first
     *  WV_COPY_TIP_MAX lines, or for a citation or a bibliography its first WV_COPY_TIP_MAX
     *  items (a bibliography of 50 takes ~150 ms) -- then "and N more", then, when the rich
     *  version differs from the plain one, the line on formatting. null: no tooltip. `opts`:
     *  the copy's own (`collScope`). */
    _wvCopyAsTip(kind: string, items, opts?): string | null {
        try {
            const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
            if (!arr.length) return null;
            const more = (n: number): string | null => (n > 0 ? wvStr("weavero-menu-copy-as-tip-more", { count: n }, null) : null);
            if (kind === "citation" || kind === "bibliography") {
                const out = this._wvCiteOutputs(arr.slice(0, WV_COPY_TIP_MAX), kind === "citation");
                if (!out) return null;
                // A bibliography always differs (its hanging indent, its COinS span).
                const fmt = kind === "bibliography" || wvCslFormatted(out.html)
                    ? wvStr("weavero-menu-copy-as-tip-formatted", null, null) : null;
                return wvCopyTipJoin(out.text, more(arr.length - WV_COPY_TIP_MAX), fmt) || null;
            }
            let h: WvCopyTipHead | null = null;
            if (kind === "citationKey") h = wvCopyTipHead(this._wvCitationKeys(arr).join("\n"));
            else if (kind === "selectLink") h = wvCopyTipSelectHead(this._wvCombinedSelectText(arr, opts));
            else if (kind === "selectLinks") h = wvCopyTipHead(this._wvItemLinks(arr, "select", opts).join("\n"));
            else if (kind === "openLink") h = wvCopyTipHead(this._wvItemLinks(arr, "open").join("\n"));
            else if (kind === "onlineLink") h = wvCopyTipHead(this._wvOnlineLinks(arr).join("\n"));
            if (!h) return null;
            return wvCopyTipJoin(h.head, more(h.rest), null) || null;
        }
        catch (e) {
            Zotero.debug("[Weavero] copy-as tip " + kind + " err: " + (e instanceof Error ? e.message : "?"));
            return null;
        }
    },

    /** Forget the Copy As entries registered on `pop` (a menu rebuilt from scratch). */
    _wvCopyTipReset(pop) {
        if (pop) copyTipRows.delete(pop);
    },

    /** Give `el`, an entry of the Copy As popup `pop`, the tooltip `tip()` returns -- computed
     *  once per opening, just after `pop` is shown, so the menu opens as fast as before; `null`
     *  takes the entry out. Called when the entry is built or, MenuManager, in its onShowing. */
    _wvCopyTipRow(pop, el, tip: (() => string | null) | null) {
        try {
            if (!pop || !el) return;
            let rows = copyTipRows.get(pop);
            if (!rows) { rows = new Map(); copyTipRows.set(pop, rows); }
            copyTipText.delete(el);
            el.removeAttribute("tooltiptext");
            if (!tip) { rows.delete(el); return; }
            rows.set(el, tip);
            const tag = this._wvWireTag();
            // popupshown bubbles from a submenu: only this popup's own (src-ts.md).
            wvListen(pop, "lazy:wv-copytip-shown", "popupshown", (ev: Event) => {
                if (ev.target !== pop) return;
                wvTimeout(() => {
                    const lp = wvLivePlugin();
                    if (lp && pop.state === "open") lp._wvCopyTipsFill(pop);
                }, 0);
            }, false, tag);
            // A Fluent pass after the fill (a re-translation of the entry) removes the
            // tooltiptext its message lacks: the entry highlighted -- before Gecko's 500 ms
            // tooltip delay -- gets the computed text back, never recomputed.
            wvListen(pop, "lazy:wv-copytip-active", "DOMMenuItemActive", (ev: Event) => {
                const t = ev.target as Element | null;
                const s = t && copyTipText.get(t);
                if (t && s && t.getAttribute("tooltiptext") !== s) t.setAttribute("tooltiptext", s);
            }, false, tag);
        }
        catch (e) { Zotero.debug("[Weavero] copy-as tip row err: " + (e instanceof Error ? e.message : "?")); }
    },

    /** Compute and write the tooltips of the Copy As popup `pop`'s entries (shown ones only). */
    async _wvCopyTipsFill(pop): Promise<number> {
        const rows = copyTipRows.get(pop);
        if (!rows || !rows.size) return 0;
        const els = [...rows.keys()].filter((el) => el.parentNode === pop && !wvIsHiddenOrCollapsed(el));
        const tips: [Element, string, () => string | null][] = [];
        for (const el of els) {
            const fn = rows.get(el)!;
            let t: string | null = null;
            try { t = fn(); } catch (e) {}
            if (t) tips.push([el, t, fn]);
        }
        // Fluent removes, at each pass over an entry, a tooltiptext its message lacks: let the
        // pass this opening started (wvL10n, MenuManager's l10nID) finish first.
        try {
            const l10n = pop.ownerDocument && pop.ownerDocument.l10n;
            const named = els.filter((el) => el.hasAttribute("data-l10n-id"));
            if (l10n && named.length && typeof l10n.translateElements === "function") await l10n.translateElements(named);
        }
        catch (e) {}
        if (this._wvDestroyed) return 0;
        let n = 0;
        for (const [el, t, fn] of tips) {
            // Registered again meanwhile (the menu reopened): that opening fills it.
            if (copyTipRows.get(pop) !== rows || rows.get(el) !== fn) continue;
            copyTipText.set(el, t);
            if (el.getAttribute("tooltiptext") !== t) el.setAttribute("tooltiptext", t);
            n++;
        }
        return n;
    },

    /** Copy `items` in an export format (e.g. a Better BibTeX translator) to the
     *  clipboard via Zotero's own export-to-clipboard path. Async (translation),
     *  but fire-and-forget — the API writes to the clipboard when done. */
    _copyExportToClipboard(items, translatorID) {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        if (!arr.length || !translatorID) return false;
        try {
            const win: any = Zotero.getMainWindow();
            const FI = win && win.Zotero_File_Interface;
            if (!FI || typeof FI.exportItemsToClipboard !== "function") return false;
            FI.exportItemsToClipboard(arr, { mode: "export", id: translatorID });
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _copyExportToClipboard err: " + e);
            return false;
        }
    },

    /** True when Better BibTeX is installed and active (so the BibTeX/BibLaTeX
     *  "Copy As" entries should appear). */
    _isBetterBibTeXActive() {
        try {
            const bbt: any = (Zotero as any).BetterBibTeX;
            return !!(bbt && typeof bbt === "object" && !bbt.uninstalled);
        } catch (e) { return false; }
    },

    /** The cite-able items behind `items`: an attachment's or a child note's
     *  regular parent (citing an attachment cites its parent), else the item
     *  itself; duplicates (two attachments of one parent) collapsed. */
    _wvCiteItemsOf(items: any): any[] {
        const out: any[] = []; const seen = new Set();
        for (const it of (Array.isArray(items) ? items : [items]).filter(Boolean)) {
            let ci: any = it;
            try {
                if (it.parentID && ((it.isAttachment && it.isAttachment()) || (it.isNote && it.isNote()))) ci = Zotero.Items.get(it.parentID) || it;
            } catch (e) {}
            if (ci && !seen.has(ci.id)) { seen.add(ci.id); out.push(ci); }
        }
        return out;
    },

    /** The "Copy As" entry list (for the guard). */
    _wvCopyAsEntries(): WvCopyAsEntry[] { return WV_COPY_AS; },

    /** Populate a <menupopup> `sub` with the "Copy As" entries for the item(s)
     *  returned by `getItems()` -- one item or an array -- from WV_COPY_AS: the
     *  reader- and note-window tab menus (XUL). Multi-selected tabs pass the
     *  whole selection (2026-09-03: copies acted on the clicked tab only while
     *  Move/Close/Pin took the selection). The targets are re-read at command
     *  time. */
    _wvBuildCopyAsSubmenu(doc: any, sub: any, getItems: () => any) {
        const self: any = this;
        const targetItems = (): any[] => {
            try {
                const r: any = getItems();
                return (Array.isArray(r) ? r : [r]).filter(Boolean);
            } catch (e) { return []; }
        };
        try {
            const items = targetItems();
            const cites = self._wvCiteItemsOf(items);
            self._wvCopyTipReset(sub);
            for (const en of WV_COPY_AS) {
                const set = en.cite ? cites : items;
                if (!en.visible(self, set)) continue;
                if (en.sep) { sub.appendChild(doc.createXULElement("menuseparator")); continue; }
                const mi = doc.createXULElement("menuitem");
                const l = en.l10n!(self, set);
                wvL10n(mi, l.id, l.args);
                mi.setAttribute("data-wv-key", en.key);
                // The tooltip: what the command would copy now (it re-reads the targets too).
                if (en.tip) {
                    self._wvCopyTipRow(sub, mi, () => {
                        const lp = wvLivePlugin();
                        const now = targetItems();
                        return lp ? en.tip!(lp, en.cite ? lp._wvCiteItemsOf(now) : now) : null;
                    });
                }
                mi.addEventListener("command", (e: any) => {
                    try { e.stopPropagation(); } catch (er) {}
                    try {
                        const now = targetItems();
                        const arr = en.cite ? self._wvCiteItemsOf(now) : now;
                        if (arr.length) en.run!(self, arr);
                    } catch (er) { Zotero.debug("[Weavero] copy-as cmd err: " + er); }
                });
                sub.appendChild(mi);
            }
        } catch (e) { Zotero.debug("[Weavero] _wvBuildCopyAsSubmenu err: " + e); }
    },

    /** The "Copy As" entries as Zotero MenuManager children (the main window's
     *  tab menu): each child sets its own label and visibility in onShowing
     *  (MenuManager builds submenu children lazily on hover, with the same
     *  context). `itemsOf(ctx)` resolves the target items -- the whole tab
     *  multi-selection when the clicked tab is part of it. */
    _wvCopyAsMenuManagerEntries(itemsOf: (ctx: any) => any[]): any[] {
        const self: any = this;
        const setOf = (en: WvCopyAsEntry, ctx: any): any[] => {
            let items: any[] = [];
            try { items = itemsOf(ctx) || []; } catch (e) {}
            return en.cite ? self._wvCiteItemsOf(items) : items;
        };
        return WV_COPY_AS.map((en) => {
            if (en.sep) {
                return {
                    menuType: "separator",
                    onShowing: (_ev: any, ctx: any) => { try { ctx.setVisible(en.visible(self, setOf(en, ctx))); } catch (e) {} },
                };
            }
            return {
                menuType: "menuitem",
                onShowing: (_ev: any, ctx: any) => {
                    const el = ctx && ctx.menuElem;
                    const pop = el && el.parentNode;
                    try {
                        const set = setOf(en, ctx);
                        if (!en.visible(self, set)) { ctx.setVisible(false); self._wvCopyTipRow(pop, el, null); return; }
                        ctx.setVisible(true);
                        const l = en.l10n!(self, set);
                        wvL10n(el, l.id, l.args);
                        // MenuManager keeps the element between openings: registered again each time.
                        self._wvCopyTipRow(pop, el, en.tip ? () => {
                            const lp = wvLivePlugin();
                            return lp ? en.tip!(lp, setOf(en, ctx)) : null;
                        } : null);
                    } catch (e) { try { ctx.setVisible(false); self._wvCopyTipRow(pop, el, null); } catch (e2) {} }
                },
                onCommand: (_ev: any, ctx: any) => {
                    try { const set = setOf(en, ctx); if (set.length) en.run!(self, set); }
                    catch (e) { Zotero.debug("[Weavero] copy-as cmd err: " + e); }
                },
            };
        });
    },

    /** Online (web) library URL for an item — the page on zotero.org:
     *    user library  → https://www.zotero.org/<username>/items/<key>
     *    group library → https://www.zotero.org/groups/<groupID>/items/<key>
     *  Annotations resolve to their parent attachment (annotations have no web
     *  page of their own). Null when not logged in (user libraries) or the
     *  group id can't be resolved. Mirrors zotero/zotero#2917's `getItemWebURL`,
     *  which isn't in the released client yet. */
    _buildItemWebURL(item) {
        try {
            if (!item || !item.key) return null;
            let target = item;
            if (item.isAnnotation && item.isAnnotation()) {
                target = item.parentItem
                    || (item.parentItemID && Zotero.Items.get(item.parentItemID)) || null;
            }
            if (!target || !target.key) return null;
            const base = "https://www.zotero.org/";
            const libraryID = target.libraryID;
            if (libraryID !== Zotero.Libraries.userLibraryID) {
                const gid = Zotero.Groups.getGroupIDFromLibraryID(libraryID);
                if (!gid) return null;
                return base + "groups/" + gid + "/items/" + target.key;
            }
            const username = (Zotero.Users.getCurrentUsername
                && Zotero.Users.getCurrentUsername()) || null;
            if (!username) return null;
            return base + encodeURIComponent(username) + "/items/" + target.key;
        } catch (e) { return null; }
    },

    /** True when at least one of `items` yields a web-library URL. */
    _anyHasWebURL(items) {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        return arr.some((it) => !!this._buildItemWebURL(it));
    },

    /** Copy the web-library URL(s) for `items`, one per line. */
    _copyOnlineLibraryLinks(items) {
        const urls = this._wvOnlineLinks(items);
        if (!urls.length) return 0;
        try { Zotero.Utilities.Internal.copyTextToClipboard(urls.join("\n")); }
        catch (e) { Zotero.debug("[Weavero] _copyOnlineLibraryLinks err: " + e); return 0; }
        return urls.length;
    },

    /** The web-library URLs `_copyOnlineLibraryLinks` copies, one per line. */
    _wvOnlineLinks(items): string[] {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        return arr.map((it) => this._buildItemWebURL(it)).filter(Boolean);
    },

    /** Read an item's citation key — the NATIVE Zotero `citationKey` field
     *  (item field 9). Better BibTeX populates/manages this same field when
     *  active, so this one accessor returns the right key either way. "" when
     *  the item has no key. */
    _itemCitationKey(item) {
        try {
            const k = item && item.getField && item.getField("citationKey");
            return k ? String(k).trim() : "";
        } catch (e) { return ""; }
    },

    /** True when at least one of `items` has a non-empty citation key (so the
     *  "Citation Key" menu entry is only shown when there's something to copy —
     *  common to be empty without BBT, since Zotero doesn't auto-generate one). */
    _anyHasCitationKey(items) {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        return arr.some((it) => !!this._itemCitationKey(it));
    },

    /** Copy the citation key(s) for `items`, one per line, skipping items with
     *  no key. Returns the number copied. */
    _copyCitationKeys(items) {
        const keys = this._wvCitationKeys(items);
        if (!keys.length) return 0;
        try { Zotero.Utilities.Internal.copyTextToClipboard(keys.join("\n")); }
        catch (e) { Zotero.debug("[Weavero] _copyCitationKeys err: " + e); return 0; }
        return keys.length;
    },

    /** The keys `_copyCitationKeys` copies, one per line. */
    _wvCitationKeys(items): string[] {
        const arr = (Array.isArray(items) ? items : [items]).filter(Boolean);
        return arr.map((it) => this._itemCitationKey(it)).filter(Boolean);
    },

    /** Launch a URL the way Zotero would — with a fast no-prompt path
     *  for app-link schemes (mailto:, obsidian://, slack://, …) gated
     *  on the user's `enableAppLinksSkipConfirm` preference.
     *
     *  When skip-confirm is OFF (default): fall through to
     *  `Zotero.launchURL`, which goes through `svc.loadURI` → OS
     *  dispatch → Firefox's "Open with…" prompt. The user gets the
     *  safety dialog they expect.
     *
     *  When skip-confirm is ON: call `handlerInfo.launchWithURI`
     *  directly on the user-stored handler info. This bypasses the
     *  prompt entirely. We use the user-stored variant
     *  (`getProtocolHandlerInfo`, not `…FromOS`) so the
     *  `alwaysAskBeforeHandling` / `preferredAction` overrides set
     *  by `_applyAppLinkConfirmPref` are honored. Skip-confirm is about the
     *  user's own library: a link of a group library, or of a place that
     *  cannot be told, asks once (`_wvOpenAppLinkOnce`).
     *
     *  `libraryID`: the library the link comes from (`_wvLinkLibrary`); `from`: a
     *  node beside or in the link, whose window a link to a note opens in. */
    _launchURL(url, libraryID?: number | null, from?: unknown) {
        if (!url) return undefined;
        // Read as the system will read it: every rule below sees the address that opens.
        url = wvURLText(url);
        // Schemeless `www.` links (uniform autolink -- URL_REGEX matches them
        // as web links): give them an https scheme before dispatch.
        if (/^www\./i.test(url)) url = "https://" + url;
        // A file on another computer is not opened from a link: on Windows
        // the attempt alone connects to that computer and signs in to it --
        // unless the user allowed such links in Settings, and then each one
        // asks once (`_wvOpenRemoteFileLink`).
        url = this._wvFileURLRead(url);
        const remote = wvRemoteFileHost(url);
        if (remote !== null) {
            this._wvOpenRemoteFileLink(url, remote);
            return undefined;
        }
        try {
            // zotero:// URLs must NOT go through the OS dispatch
            // (which would trigger Firefox's "Allow this site to open
            // the zotero link with Zotero?" prompt). Route them
            // through our internal handler that knows how to dispatch
            // zotero://select / zotero://open / zotero://note paths
            // directly into ZoteroPane / Reader / openNote.
            if (url.startsWith("zotero://")) {
                this.handleZoteroURI(url, from ? { from } : undefined);
                return undefined;
            }
            const cls = this._urlLinkClass(url);
            if (cls === "wv-link-app") {
                const m = /^([a-z][a-z0-9+.-]+):/i.exec(url);
                const scheme = m && m[1].toLowerCase();
                // ONLY a scheme the user enabled in Settings (and the App
                // links master, under Links and Relations: prefs.4, MJT
                // 2026-10-17) takes the no-prompt path, and never a file link
                // (`_wvSkipConfirmFor`): `wv-link-app` is every non-web scheme,
                // so "open without confirmation" for one scheme used to hand
                // ANY scheme in a shared note (ms-msdt:, search-ms:, ...)
                // straight to the OS handler (survey 2026-10-06). Everything
                // else falls through to Zotero.launchURL and its prompt.
                if (scheme && this._wvSkipConfirmFor(scheme)) {
                    const svc = this._wvLaunchSvcOverride || Components.classes[
                        "@mozilla.org/uriloader/external-protocol-service;1"]
                        .getService(Components.interfaces.nsIExternalProtocolService);
                    const handlerInfo = svc.getProtocolHandlerInfo(scheme);
                    const own = libraryID != null && libraryID === Zotero.Libraries.userLibraryID;
                    if (handlerInfo && !own) {
                        // No application to name: Zotero's launch and Gecko's own question, below.
                        if (this._wvAppLinkApp(handlerInfo) !== null) {
                            this._wvOpenAppLinkOnce(url, scheme, handlerInfo, libraryID);
                            return undefined;
                        }
                    }
                    else if (handlerInfo) {
                        const uri = Services.io.newURI(url, null, null);
                        handlerInfo.launchWithURI(uri, null);
                        return undefined;
                    }
                }
            }
        } catch (e) {
            Zotero.debug("[Weavero] _launchURL direct err: " + e);
            // fall through
        }
        // A file on this computer the system would RUN is refused before any handler is asked, as from
        // every other link and row (lib/open-guard.ts), a handler for file links or not.
        const path = /^file:/i.test(url) ? this._wvLocalFilePath(url) : null;
        const runs = path ? this._wvFileLinkRuns(path) : false;
        if (!runs) return this._wvLaunchURLOut(url);
        const refuse = () => { (this as unknown as { _wvShowLinkRefused(m: string): void })._wvShowLinkRefused(wvStr("weavero-misc-link-refused-runnable", { name: path })); };
        if (runs === true) { refuse(); return undefined; }
        return runs.then((r: boolean) => (r ? refuse() : this._wvLaunchURLOut(url)));
    },

    // ─────────────────────────────────────────────────────────────────────────
    // "Open without confirmation dialog" and the links of other libraries (MJT
    // 2026-12-22: "Ask once per link"). The setting is the user's word about
    // their own links; a link of a group library was written by any of its
    // members. Such a link -- and one whose library cannot be told -- asks the
    // first time: Weavero's own question, as for a file on another computer,
    // with the whole address, the library and the application (Gecko's names
    // the scheme and the application alone: ContentDispatchChooser.sys.mjs,
    // permissionDialog.js). Open launches it and remembers that exact address
    // (its SHA-256, weavero.appLinksOpened, at most WV_REMOTE_FILE_LINKS_MAX);
    // switching the setting off forgets them (prefs-observers.ts).
    // Guard: test/app-link-once.spec.js.
    // ─────────────────────────────────────────────────────────────────────────

    /** The library a link comes from, by where it is: `from` is a node beside or
     *  in the link (of a main window, a reader's page or a note's), or the id of
     *  the tab it is in. Null when that does not tell. A surface that knows says
     *  so on an ancestor: `data-wv-lib`, "" for "cannot be told". */
    _wvLinkLibrary(from: unknown): number | null {
        type Lib = { libraryID?: number } | null | undefined;
        const lib = (it: Lib | false): number | null => (it && typeof it.libraryID === "number" ? it.libraryID : null);
        try {
            if (typeof from === "string") {
                for (const w of Zotero.getMainWindows()) {
                    const t = w.Zotero_Tabs && w.Zotero_Tabs._tabs.find((x: { id: string }) => x.id === from);
                    if (t) return t.data && t.data.itemID ? lib(Zotero.Items.get(t.data.itemID)) : null;
                }
                return null;
            }
            const el = from as Element | null;
            if (!el || el.nodeType !== 1) return null;
            // What a document or a note holds: of that document's or note's own library, whatever its
            // elements say (the attribute below is for Weavero's own surfaces).
            const w = winOf(el), bc = w && w.browsingContext;
            const readers = (Zotero.Reader && Zotero.Reader._readers) || [];
            const readerIn = (b: unknown) => (b ? readers.find((r: { _iframeWindow?: Window }) => r._iframeWindow && r._iframeWindow.browsingContext === b) : null);
            const reader = (r: { _item?: Lib; itemID?: number }) => lib(r._item || (r.itemID !== undefined && Zotero.Items.get(r.itemID)));
            const page = readerIn(bc && bc.parent);
            if (page) return reader(page);
            const frame = bc && bc.embedderElement, note = frame && frame.closest ? frame.closest("note-editor") as Element & { item?: Lib } | null : null;
            if (note) return lib(note.item);
            const said = el.closest("[data-wv-lib]");
            if (said) { const v = said.getAttribute("data-wv-lib"); return v ? Number(v) : null; }
            // A row of the items list: of its own window's.
            const row = el.closest("#zotero-items-tree [id*='-row-']");
            if (row) {
                const m = /-row-(\d+)$/.exec(row.id), view = w && w.ZoteroPane && w.ZoteroPane.itemsView;
                const r = m && view ? view.getRow(Number(m[1])) : null;
                return lib(r && r.ref);
            }
            type Owner = Element & { annotation?: Lib; item?: Lib };
            const ann = el.closest("annotation-row") as Owner | null;
            if (ann && ann.annotation) return lib(ann.annotation);
            const owner = el.closest("note-editor, related-box, item-details") as Owner | null;
            if (owner && owner.item) return lib(owner.item);
            const r = readerIn(bc);
            return r ? reader(r) : null;
        } catch (e) { return null; }
    },

    /** The application that opens a scheme's links: its name, "" when the system
     *  has one it does not name, null when there is none to open them with. */
    _wvAppLinkApp(h: WvAppHandler): string | null {
        try {
            const helper = h.preferredApplicationHandler;
            if (h.preferredAction === Components.interfaces.nsIHandlerInfo.useHelperApp && helper) return String(helper.name || "");
            return h.hasDefaultHandler ? String(h.defaultDescription || "") : null;
        } catch (e) { return null; }
    },

    /** What is remembered of an address. */
    _wvAppLinkKey(url: string): string {
        return wvBkSha256Sync(wvBkUtf8(url));
    },

    /** The app links of other libraries the user opened (their keys), oldest first. */
    _wvAppLinksList(): string[] {
        try {
            const a: unknown = JSON.parse(String(Zotero.Prefs.get("weavero.appLinksOpened") || "[]"));
            return Array.isArray(a) ? a.filter((k): k is string => typeof k === "string" && !!k) : [];
        } catch (e) { return []; }
    },

    /** The setting off: they are forgotten. */
    _wvAppLinksSync() {
        try {
            if (Zotero.Prefs.get("weavero.enableAppLinksSkipConfirm")) return;
            if (Services.prefs.prefHasUserValue("extensions.zotero.weavero.appLinksOpened")) Zotero.Prefs.clear("weavero.appLinksOpened");
        } catch (e) {}
    },

    /** A click on an app link of another library, the setting on: asked the first
     *  time, opened, remembered. The launch goes to the application directly, never
     *  through Zotero.launchURL (whose loadURI asks again); one that fails says so. */
    _wvOpenAppLinkOnce(url: string, scheme: string, handler: WvAppHandler, libraryID: number | null | undefined) {
        const key = this._wvAppLinkKey(url), known = this._wvAppLinksList().includes(key);
        if (!known && !this._wvAskOpenAppLink(null, this._wvAppLinkQuestion(url, scheme, this._wvAppLinkApp(handler), libraryID))) return;
        try { handler.launchWithURI(Services.io.newURI(url, null, null), null); }
        catch (e) {
            Zotero.debug("[Weavero] app link: launch failed: " + (e instanceof Error ? e.name : ""));
            const said = wvLinkShown(url);   // a notice, not the question: a long address is cut there
            (this as unknown as { _wvShowLinkRefused(m: string): void })._wvShowLinkRefused(wvStr("weavero-misc-link-local-file-failed", { name: said.length > 120 ? said.slice(0, 120) + "…" : said }));
            return;
        }
        if (known) return;
        try {
            const list = this._wvAppLinksList();
            list.push(key);
            Zotero.Prefs.set("weavero.appLinksOpened", JSON.stringify(list.slice(-WV_REMOTE_FILE_LINKS_MAX)));
        } catch (e) { Zotero.debug("[Weavero] app links: not remembered"); }
    },

    /** The question's words: where the link comes from, the whole address on its
     *  own line, the same easier to read when it holds percent codes, what opens it.
     *  In a box that scrolls the readable line comes first (MJT 2026-12-22 22:09). */
    _wvAppLinkQuestion(url: string, scheme: string, app: string | null, libraryID: number | null | undefined): WvAppQuestion {
        const readable = wvLinkReadable(url);
        const lines = [wvLinkShown(url)];
        if (readable) lines.push(wvStr("weavero-misc-open-app-link-readable", { link: readable }));
        if (lines.join("\n").length > WV_LINK_BOX_FROM) lines.reverse();
        const link = lines.join("\n");
        let from = "";
        try {
            const l = libraryID != null ? Zotero.Libraries.get(libraryID) : null;
            const library = l ? wvLinkShown(l.name, true) : "";
            if (l && l.libraryType === "group") from = wvStr("weavero-misc-open-app-link-from-group", { library });
            else if (l && l.libraryType === "feed") from = wvStr("weavero-misc-open-app-link-from-feed", { library });
        } catch (e) {}
        return {
            title: wvStr("weavero-misc-open-app-link-title"),
            body: [
                from || wvStr("weavero-misc-open-app-link-from-unknown"),
                link,
                (app ? wvStr("weavero-misc-open-app-link-with", { app: wvLinkShown(app, true) }) : wvStr("weavero-misc-open-app-link-with-default", { scheme }))
                    + " " + wvStr("weavero-misc-open-app-link-trust"),
            ].join("\n\n"),
            ok: wvStr("weavero-misc-open-app-link-button"),
            link,
        };
    },

    /** Open or Cancel, Cancel the default. True: Open. `_wvPromptOverride`: the
     *  spec's stand-in for Services.prompt, as below. */
    _wvAskOpenAppLink(win: Window | null, q: WvAppQuestion): boolean {
        const box = q.link.length > WV_LINK_BOX_FROM ? this._wvLinkBoxWatch(q) : null;
        try {
            const ps = (this as unknown as { _wvPromptOverride?: WvPromptService })._wvPromptOverride || Services.prompt as WvPromptService;
            const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING
                + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL
                + ps.BUTTON_POS_1_DEFAULT;
            return ps.confirmEx((win || Zotero.getMainWindow()) as unknown as mozIDOMWindowProxy, q.title, q.body, flags, q.ok, "", "", null, { value: false }) === 0
                && (!box || box.shown());   // an address the question could not show whole is not opened
        } catch (e) { Zotero.debug("[Weavero] app link: the question failed"); return false; }
        finally { if (box) box.stop(); }
    },

    /** A long address in the question about to open: in a box that scrolls, the
     *  words around it and the buttons in sight. Gecko's dialog grows with its
     *  text, past the screen's end, and cuts a text at 10000 characters
     *  (commonDialog.js sizeToContent, CommonDialog.sys.mjs croppedMessage).
     *  `shown`: the box was there with the whole address. */
    _wvLinkBoxWatch(q: WvAppQuestion): { shown(): boolean; stop(): void } {
        let shown = false;
        const put = (w: Window) => {
            try {
                if (shown || !w.location.href.endsWith("/commonDialog.xhtml")) return;
                const args = (w as unknown as { arguments?: { 0?: nsIPropertyBag } }).arguments;
                const bag = args && args[0] && args[0].QueryInterface(Components.interfaces.nsIPropertyBag);
                if (!bag || bag.getProperty("title") !== q.title || bag.getProperty("text") !== q.body) return;
                const body = w.document.getElementById("infoBody"), at = q.body.indexOf("\n\n" + q.link + "\n\n");
                if (!body || at < 0) return;
                const box = wvHtmlEl(w.document, "div", "wv-link-box", q.link);
                box.setAttribute("tabindex", "0");
                box.setAttribute("style", "max-height: 12em; overflow-y: auto; padding: 4px 6px; border: 1px solid color-mix(in srgb, currentColor 30%, transparent); border-radius: 4px;");
                body.replaceChildren(q.body.slice(0, at) + "\n\n", box, "\n" + q.body.slice(at + q.link.length + 4));
                shown = true;
                (w as unknown as { sizeToContent(): void }).sizeToContent();
            } catch (e) { Zotero.debug("[Weavero] app link: the address's box failed"); }
        };
        const seen = { observe(w: Window, topic: string) {
            // After the dialog's own listener, on the document, that writes its text.
            if (topic === "domwindowopened") w.addEventListener("DOMContentLoaded", () => put(w));
        } } as unknown as nsIObserver;
        Services.ww.registerNotification(seen);
        return { shown: () => shown, stop: () => { try { Services.ww.unregisterNotification(seen); } catch (e) {} } };
    },

    /** Whether the file link to `path` names what the system would run: by its name, or off Windows by its
     *  executable bit and its first bytes (`_wvRunsAsProgram`, read only when the bit is there). A folder is
     *  none, whatever its name -- but a macOS application is a folder. */
    _wvFileLinkRuns(path: string): boolean | Promise<boolean> {
        let bit = this._wvExecBitApplies();
        try {
            const f = Zotero.File.pathToFile(path);
            const there = f.exists();
            if (there && f.isDirectory()) return Zotero.isMac && wvIsRunnableFile(path);
            bit = bit && there && f.isExecutable();
        } catch (e) { Zotero.debug("[Weavero] file link check: not readable (" + (e instanceof Error ? e.message : "") + ")"); }
        return wvIsRunnableFile(path) || (bit ? this._wvRunsAsProgram(path) : false);
    },

    /** `_launchURL`'s last step: Zotero's own launch, and what follows when the system has no handler. */
    _wvLaunchURLOut(url: string) {
        try { Zotero.launchURL(url); }
        catch (e) {
            // 10.0.2 STABLE (Gecko 140.15.0esr) ships a `Zotero.launchURL`
            // that throws NS_ERROR_ILLEGAL_VALUE for every non-HTTP scheme
            // -- 140.15 made loadURI's triggering principal mandatory and
            // upstream only added it in 10.0.3-beta.1 (30f26d6b3, forums
            // 133709). Until then, every mailto:/obsidian:// click on the
            // default (confirm) path died in this catch. Do what the fix
            // does. Retire when strict_min_version >= 10.0.3.
            if (this._wvLaunchNonHttpWithPrincipal(url)) return undefined;
            // A file on this computer, and the system has no handler for
            // file links (stock Ubuntu): Weavero's own question, then the
            // file itself (`_wvOpenLocalFileLink`). A link to another
            // computer never gets here (returned above). Its promise is
            // handed back for the guard spec; callers need not wait.
            if (/^\s*file:/i.test(String(url))) {
                return this._wvOpenLocalFileLink(url);
            }
            Zotero.debug("[Weavero] _launchURL fallback err: " + e);
        }
        return undefined;
    },

    // ─────────────────────────────────────────────────────────────────────────
    // file:// links to another computer (MJT 2026-11-23: "Should be possible to
    // activate from the settings. Still clickable, but just ask confirmation the
    // first time using such a link"). Off (the default): refused with a notice,
    // as since the security review. On (weavero.remoteFileLinks, under the file
    // scheme in Settings): a link not opened before asks once -- Weavero's own
    // question, the full target and the server in front of the user, Cancel the
    // default -- and Open launches it and remembers it; a remembered link opens
    // with no question. Remembered per LINK (wvRemoteFileTarget's key), never per
    // server: another link planted to the same server asks again. At most
    // WV_REMOTE_FILE_LINKS_MAX, the oldest dropped; switching the setting off
    // forgets them (prefs-observers.ts, and here at the next click). A file the
    // system would run (lib/open-guard.ts) is refused even then, as from any
    // link; on Windows a folder named like one is shown in its place, never
    // opened. Guard: test/file-links.spec.js.
    // ─────────────────────────────────────────────────────────────────────────

    /** Whether file:// links to another computer may open: the setting, under
     *  the switches the file scheme itself needs (App links, file://). */
    _wvRemoteFileLinksOn(): boolean {
        try {
            if (!Zotero.Prefs.get("weavero.remoteFileLinks")) return false;
            return this._wvAppSchemeEnabled("file");
        } catch (e) { return false; }
    },

    /** The links to another computer the user has opened (their keys), oldest
     *  first. */
    _wvRemoteFileLinksList(): string[] {
        try {
            const raw = String(Zotero.Prefs.get("weavero.remoteFileLinksOpened") || "");
            if (!raw) return [];
            const a = JSON.parse(raw);
            return Array.isArray(a) ? a.filter((k: any) => typeof k === "string" && k) : [];
        } catch (e) { return []; }
    },

    /** Remember the link `key` (the oldest dropped past the cap). */
    _wvRemoteFileLinksRemember(key: string) {
        try {
            const list = this._wvRemoteFileLinksList().filter((k: string) => k !== key);
            list.push(key);
            while (list.length > WV_REMOTE_FILE_LINKS_MAX) list.shift();
            Zotero.Prefs.set("weavero.remoteFileLinksOpened", JSON.stringify(list));
        } catch (e) { Zotero.debug("[Weavero] remote file links: remember err: " + e); }
    },

    /** The setting off: the remembered links are forgotten. */
    _wvRemoteFileLinksSync() {
        try {
            if (Zotero.Prefs.get("weavero.remoteFileLinks")) return;
            if (Services.prefs.prefHasUserValue("extensions.zotero.weavero.remoteFileLinksOpened")) {
                Zotero.Prefs.clear("weavero.remoteFileLinksOpened");
            }
        } catch (e) {}
    },

    /** A click on a file:// link to another computer (`host`, as
     *  wvRemoteFileHost reads it). */
    _wvOpenRemoteFileLink(url: string, host: string) {
        try {
            const at = wvRemoteFileTarget(url), t = at && Zotero.isWin ? wvShareTarget(at) : at;
            if (!this._wvRemoteFileLinksOn() || !t || t.host === "?") {
                this._wvRemoteFileLinksSync();
                (this as any)._wvShowLinkRefused(wvStr("weavero-misc-link-refused-remote-file", { host: (t && t.host !== "?") ? t.host : host }));
                return;
            }
            // The name rule only: off Windows such a link names no path on this
            // computer whose executable bit could be read (`_wvRunsAsProgram`),
            // and on Windows the extension decides anyway (W15, 2026-11-24).
            const how = this._wvRemoteFileHow(url, t.path);
            if (!how) {
                (this as any)._wvShowLinkRefused(wvStr("weavero-misc-link-refused-runnable", { name: t.unc }));
                return;
            }
            if (!this._wvRemoteFileLinksList().includes(t.key)) {
                // The one question of this click: the launch below goes to the
                // system directly, never through Zotero.launchURL (whose
                // loadURI would ask again).
                if (!this._wvAskOpenRemoteFile(null, t)) return;
                this._wvRemoteFileLinksRemember(t.key);
            }
            if (how === "show") this._wvLaunchPath(t.unc, true);
            else this._wvLaunchRemoteFile(t, url);
        } catch (e) { Zotero.debug("[Weavero] _wvOpenRemoteFileLink err: " + e); }
    },

    /** What a click does with `url`, whose path is `path` (open-guard.ts wvRemoteFileOpens); null, refused, for an address
     *  that cannot be read. */
    _wvRemoteFileHow(url: string, path: string): "launch" | "show" | null {
        if (Zotero.isWin) return wvRemoteFileOpens(path, true);
        try {
            const read = Services.io.newURI(url, null, null).QueryInterface(Components.interfaces.nsIURL).filePath;
            if (!wvRemoteFileOpens(decodeURIComponent(read), false)) return null;
        } catch (e) { Zotero.debug("[Weavero] remote file link: not read (" + (e instanceof Error ? e.message : "") + ")"); return null; }
        return wvRemoteFileOpens(path, false);
    },

    /** The question before a link to another computer opens the first time:
     *  Open or Cancel, Cancel the default. True: Open. */
    _wvAskOpenRemoteFile(win: any, t: { host: string; unc: string }): boolean {
        try {
            const w = (win && win.document) ? win : Zotero.getMainWindow();
            const ps: any = Services.prompt;
            const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING
                + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL
                + ps.BUTTON_POS_1_DEFAULT;
            return ps.confirmEx(w, wvStr("weavero-misc-open-remote-file-title"),
                wvStr("weavero-misc-open-remote-file-message", { host: t.host, target: t.unc }),
                flags, wvStr("weavero-misc-open-remote-file-button"), "", "", null, {}) === 0;
        } catch (e) {
            Zotero.debug("[Weavero] _wvAskOpenRemoteFile err: " + e);
            return false;
        }
    },

    /** Launch a link to another computer the user has allowed. Windows: the
     *  UNC path, launched as a file (nsIFile.launch, what Zotero.launchFile
     *  does first -- the system opens it, Gecko asks nothing). Elsewhere: the
     *  system's own handler for the address (launchWithURI on the OS handler,
     *  no Gecko prompt either). Never Zotero.launchURL: its loadURI shows
     *  Gecko's "open this link?" prompt -- a second question. */
    _wvLaunchRemoteFile(t: { unc: string }, url: string): boolean {
        try {
            if (Zotero.isWin) return this._wvLaunchPath(t.unc);
            return this._wvLaunchViaOS(url);
        } catch (e) { Zotero.debug("[Weavero] _wvLaunchRemoteFile err: " + e); return false; }
    },

    /** Windows: hand the path to the system (ShellExecute through
     *  nsIFile.launch); a failure is logged, never handed on to a prompt.
     *  `show`: shown in its folder (nsIFile.reveal), never launched. */
    _wvLaunchPath(path: string, show?: boolean): boolean {
        try {
            const f: any = Zotero.File.pathToFile(path);
            if (show) f.reveal(); else f.launch();
            return true;
        } catch (e) { Zotero.debug("[Weavero] remote file link: launch err: " + e); return false; }
    },

    /** Elsewhere: the system's handler for `url`, without Gecko's prompt. */
    _wvLaunchViaOS(url: string): boolean {
        try {
            const Ci = Components.interfaces;
            const svc = Components.classes["@mozilla.org/uriloader/external-protocol-service;1"]
                .getService(Ci.nsIExternalProtocolService);
            const found: any = {};
            const hi = svc.getProtocolHandlerInfoFromOS("file", found);
            if (!hi) return false;
            hi.preferredAction = Ci.nsIHandlerInfo.useSystemDefault;
            hi.launchWithURI(Services.io.newURI(url, null, null), null);
            return true;
        } catch (e) { Zotero.debug("[Weavero] remote file link: OS launch err: " + e); return false; }
    },

    // ─────────────────────────────────────────────────────────────────────────
    // file:// links to a file on THIS computer when the system has no handler
    // for file links (MJT 2026-11-24: "Ask, then open"). Stock Ubuntu sets no
    // x-scheme-handler/file default: Zotero.launchURL throws "Handler not found
    // for 'file' URLs", the 10.0.2 shim finds no handler either, and until
    // 1.2.3 a click did nothing and said nothing (Ubuntu, Zotero 11, 2026-11-24).
    // Weavero then asks -- its own question, the full path in front of the
    // user, Cancel the default, as for a link to another computer -- and opens
    // the FILE the way Zotero opens an attachment it cannot show
    // (Zotero.launchFile: the system's application for that type of file). An
    // Open is remembered per link (the exact path, weavero.localFileLinksOpened,
    // the same cap); a file the system would run (lib/open-guard.ts, or off
    // Windows its executable bit with a program's start or no extension:
    // `_wvRunsAsProgram`) is refused and never asked about -- also once
    // remembered; a missing file, a Cancel and a failed launch each
    // say so. Where the system has a handler (Windows, macOS, a desktop that
    // sets one) nothing changes: Zotero.launchURL and its prompt.
    // Guard: test/file-links.spec.js.
    // ─────────────────────────────────────────────────────────────────────────

    /** A file: URL as Zotero reads it before it is opened (lib/links.ts). */
    _wvFileURLRead(url: string): string {
        return wvFileURLAsRead(url, (u) => wvFileURLParts(Services.io.newURI(u, null, null).QueryInterface(Components.interfaces.nsIFileURL)));
    },

    /** The path on this computer a file: URL names, or null (no file: URL, a
     *  file on another computer, or no path Gecko can make of it). */
    _wvLocalFilePath(url: string): string | null {
        try {
            const s = this._wvFileURLRead(String(url || "").trim());
            if (!/^file:/i.test(s) || wvRemoteFileHost(s) !== null) return null;
            const f: any = Services.io.newURI(s, null, null)
                .QueryInterface(Components.interfaces.nsIFileURL).file;
            return f && f.path ? String(f.path) : null;
        } catch (e) { return null; }
    },

    /** Whether a local file link may open at all: App links and the file
     *  scheme -- what makes it a link in the first place. */
    _wvLocalFileLinksOn(): boolean {
        try {
            return this._wvAppSchemeEnabled("file");
        } catch (e) { return false; }
    },

    /** The local file links the user opened after the question (their
     *  paths), oldest first. */
    _wvLocalFileLinksList(): string[] {
        try {
            const raw = String(Zotero.Prefs.get("weavero.localFileLinksOpened") || "");
            if (!raw) return [];
            const a = JSON.parse(raw);
            return Array.isArray(a) ? a.filter((k: any) => typeof k === "string" && k) : [];
        } catch (e) { return []; }
    },

    /** Remember the local file link `path` (the oldest dropped past the cap). */
    _wvLocalFileLinksRemember(path: string) {
        try {
            const list = this._wvLocalFileLinksList().filter((k: string) => k !== path);
            list.push(path);
            while (list.length > WV_REMOTE_FILE_LINKS_MAX) list.shift();
            Zotero.Prefs.set("weavero.localFileLinksOpened", JSON.stringify(list));
        } catch (e) { Zotero.debug("[Weavero] local file links: remember err: " + e); }
    },

    /** A click on a file:// link to a file on this computer that the system
     *  has no handler for (`_launchURL`, after Zotero.launchURL threw). Async:
     *  the program check reads the file's first bytes. */
    async _wvOpenLocalFileLink(url: string): Promise<void> {
        const refuse = (id: string, name: string) => {
            try { (this as any)._wvShowLinkRefused(wvStr(id, { name })); } catch (e) {}
        };
        try {
            const path = this._wvLocalFilePath(url);
            if (!path) {
                refuse("weavero-misc-link-local-file-failed", String(url).slice(0, 200));
                return;
            }
            if (!this._wvLocalFileLinksOn()) {
                refuse("weavero-misc-link-local-file-not-opened", path);
                return;
            }
            if (wvIsRunnableFile(path) || await this._wvRunsAsProgram(path)) {
                refuse("weavero-misc-link-refused-runnable", path);
                return;
            }
            let exists = false;
            try { exists = !!Zotero.File.pathToFile(path).exists(); } catch (e) {}
            if (!exists) {
                refuse("weavero-misc-link-local-file-missing", path);
                return;
            }
            if (!this._wvLocalFileLinksList().includes(path)) {
                // The one question of this click: the launch below opens the
                // file, never the link (no Gecko prompt after it).
                if (!this._wvAskOpenLocalFile(null, path)) {
                    refuse("weavero-misc-link-local-file-not-opened", path);
                    return;
                }
                this._wvLocalFileLinksRemember(path);
            }
            if (!this._wvLaunchLocalFile(path)) refuse("weavero-misc-link-local-file-failed", path);
        }
        catch (e) { Zotero.debug("[Weavero] _wvOpenLocalFileLink err: " + e); }
    },

    /** The question before a local file link opens the first time: Open or
     *  Cancel, Cancel the default. True: Open. `_wvPromptOverride` is the
     *  guard spec's stand-in for Services.prompt (test/file-links.spec.js). */
    _wvAskOpenLocalFile(win: any, path: string): boolean {
        try {
            const w = (win && win.document) ? win : Zotero.getMainWindow();
            const ps: any = (this as any)._wvPromptOverride || Services.prompt;
            const flags = ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING
                + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL
                + ps.BUTTON_POS_1_DEFAULT;
            return ps.confirmEx(w, wvStr("weavero-misc-open-local-file-title"),
                wvStr("weavero-misc-open-local-file-message", { target: path }),
                flags, wvStr("weavero-misc-open-local-file-button"), "", "", null, {}) === 0;
        } catch (e) {
            Zotero.debug("[Weavero] _wvAskOpenLocalFile err: " + e);
            return false;
        }
    },

    /** Open `path` as Zotero opens an attachment it cannot show:
     *  Zotero.launchFile (nsIFile.launch -- on Linux the desktop's application
     *  for the file's type --, then Zotero's fallback launcher). Never
     *  Zotero.launchURL: no file-link handler is the reason we are here. */
    _wvLaunchLocalFile(path: string): boolean {
        try {
            Zotero.launchFile(path);
            return true;
        } catch (e) { Zotero.debug("[Weavero] local file link: launch err: " + e); return false; }
    },

    /** Launch a NON-HTTP URL through the external protocol service WITH a
     *  triggering principal -- the exact call `Zotero.launchURL` makes from
     *  10.0.3-beta.1 on, and what 10.0.2's copy is missing on Gecko 140.15
     *  (upstream 30f26d6b3, forums 133709). Returns true when dispatched,
     *  false when this URL is not the shim's business (http/https, the
     *  schemes upstream refuses, zotero://) or no OS handler exists -- the
     *  caller then logs the original error as before.
     *
     *  `svcOverride` is for the guard spec (test/app-link-launch.spec.js):
     *  a fake service records what it was handed instead of opening an app.
     *
     *  RETIRE WHEN strict_min_version >= 10.0.3: every supported build then
     *  carries the principal itself and this becomes a dead branch. */
    _wvLaunchNonHttpWithPrincipal(url, svcOverride?) {
        try {
            if (!url || typeof url !== "string") return false;
            const m = /^([a-z][a-z0-9+.-]+):/i.exec(url);
            if (!m) return false;
            const scheme = m[1].toLowerCase();
            if (["http", "https", "javascript", "data", "chrome", "resource", "zotero"]
                .includes(scheme)) return false;
            const svc = svcOverride
                || (this as any)._wvLaunchSvcOverride
                || Components.classes["@mozilla.org/uriloader/external-protocol-service;1"]
                    .getService(Components.interfaces.nsIExternalProtocolService);
            const found: any = {};
            svc.getProtocolHandlerInfoFromOS(scheme, found);
            if (!found.value) return false;
            svc.loadURI(
                Services.io.newURI(url, null, null),
                Services.scriptSecurityManager.getSystemPrincipal(),
            );
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _wvLaunchNonHttpWithPrincipal err: " + e);
            return false;
        }
    },

    /** Sync the per-scheme `network.protocol-handler.warn-external.<x>`
     *  Firefox prefs to match the user's "Open without confirmation"
     *  choice. When the master is on AND a scheme is enabled, set the
     *  per-scheme warn-external pref to FALSE — clicks open the app
     *  directly with no prompt. Otherwise CLEAR our override so the
     *  default behaviour (prompt) returns.
     *
     *  Called at init() and from the pref observer whenever any of:
     *    - weavero.enableAppLinks
     *    - weavero.enableAppLinksSkipConfirm
     *    - weavero.enable*Scheme
     *  changes. Idempotent — re-applying yields the same prefs.
     *
     *  We use `clearUserPref` to revert (instead of writing `true`)
     *  so the user's profile stays clean and the system default
     *  (`network.protocol-handler.warn-external-default = true`)
     *  takes effect for any scheme we don't manage. */
    _applyAppLinkConfirmPref() {
        try {
            // App links through its getter: Links and Relations gates it, so
            // with that master off Firefox's prompt comes back for every
            // scheme (prefs.4; the raw read left it suppressed).
            const masterAppLinks = !!(this as any)._getEnableIconAppLinks();
            const skip = !!Zotero.Prefs.get("weavero.enableAppLinksSkipConfirm");

            // Modern Firefox shows TWO different dialogs depending on
            // the scheme + how it's registered:
            //   1. A simple "warn external" prompt — controlled by
            //      `network.protocol-handler.warn-external.<scheme>`.
            //   2. An app-picker prompt with a "Choose a different
            //      application" link — controlled by the handler
            //      service's `alwaysAskBeforeHandling` flag.
            // Skipping needs BOTH to be set. We touch the pref AND the
            // handler info per scheme; either one alone leaves the
            // user with a prompt for many real-world schemes.
            let externalSvc: nsIExternalProtocolService | null = null, handlerSvc: nsIHandlerService | null = null;
            try {
                externalSvc = Components.classes[
                    "@mozilla.org/uriloader/external-protocol-service;1"]
                    .getService(Components.interfaces.nsIExternalProtocolService);
                handlerSvc = Components.classes[
                    "@mozilla.org/uriloader/handler-service;1"]
                    .getService(Components.interfaces.nsIHandlerService);
            } catch (e) {
                Zotero.debug("[Weavero] handler-svc unavailable: " + e);
            }

            // The schemes whose handler Weavero itself set to "don't ask": only
            // those are given back. Until 1.0.5-dev.7 every start set "ask" on
            // all 17 schemes, which undid a user's own "remember my choice"
            // (alignment review 2026-11-11, survey §2 #29).
            const mine = wvAppLinkSkippedGet();
            const mineBefore = mine.join(",");
            // The same for the prompt pref (lib/app-link-prompts.ts wvAppLinkPromptSync).
            const kept = wvAppLinkPromptsGet(), prompts = kept || [];
            const promptsBefore = prompts.join(",");
            for (const def of URL_SCHEMES) {
                let enabledThis = false;
                try { enabledThis = !!Zotero.Prefs.get("weavero." + def.pref); }
                catch (e) {}
                // A scheme that always asks (file) is never switched to "don't
                // ask": that switch is profile-wide and would also take the
                // prompt off Zotero's own file-link opens. An earlier switch of
                // Weavero's is given back below like any other.
                const shouldSkip = masterAppLinks && skip && enabledThis
                    && !WV_ALWAYS_ASK_SCHEMES.includes(def.name);

                // ---- (1) warn-external pref --------------------------------
                try {
                    wvAppLinkPromptSync(prompts, !kept, def.name, shouldSkip, WV_ALWAYS_ASK_SCHEMES.includes(def.name));
                } catch (e) {
                    Zotero.debug("[Weavero] warn-external sync ("
                        + def.name + ") err: " + e);
                }

                // ---- (2) handler service -----------------------------------
                if (!externalSvc || !handlerSvc) continue;
                try {
                    const handlerInfo = externalSvc.getProtocolHandlerInfo(def.name);
                    if (!handlerInfo) continue;
                    const at = mine.indexOf(def.name);
                    if (shouldSkip) {
                        // It opens without a question already, and not by Weavero: the user's own choice.
                        if (at === -1 && !handlerInfo.alwaysAskBeforeHandling) continue;
                        handlerInfo.alwaysAskBeforeHandling = false;
                        // The application the user chose for it stays; else the system's.
                        const I = Components.interfaces.nsIHandlerInfo;
                        if (handlerInfo.preferredAction !== I.useHelperApp || !handlerInfo.preferredApplicationHandler) {
                            handlerInfo.preferredAction = I.useSystemDefault as number;
                        }
                        if (at === -1) mine.push(def.name);
                    } else if (at !== -1) {
                        // Restore the safe default: ask before
                        // handling. We don't try to remember whatever
                        // value was there before — the safe behaviour
                        // is to ask, which matches Firefox's default
                        // for any scheme the user hasn't customised.
                        handlerInfo.alwaysAskBeforeHandling = true;
                        mine.splice(at, 1);
                    } else {
                        continue;   // not ours: the user's own choice stays
                    }
                    handlerSvc.store(handlerInfo);
                } catch (e) {
                    Zotero.debug("[Weavero] handler-svc sync ("
                        + def.name + ") err: " + e);
                }
            }
            if (mine.join(",") !== mineBefore) wvAppLinkSkippedSet(mine);
            if (!kept || prompts.join(",") !== promptsBefore) wvAppLinkPromptsSet(prompts);
        } catch (e) {
            Zotero.debug("[Weavero] _applyAppLinkConfirmPref err: " + e);
        }
    },

    /** Put the handler service's "ask before handling" back for every scheme
     *  Weavero set to "don't ask", as the non-skip branch above does, and
     *  forget them. destroy() runs it on a disable or an uninstall; the next
     *  start sets them again if the user still wants no prompt. */
    _wvAppLinkHandlersRestore() {
        try {
            const mine = wvAppLinkSkippedGet();
            if (!mine.length) return;
            const externalSvc = Components.classes["@mozilla.org/uriloader/external-protocol-service;1"]
                .getService(Components.interfaces.nsIExternalProtocolService);
            const handlerSvc = Components.classes["@mozilla.org/uriloader/handler-service;1"]
                .getService(Components.interfaces.nsIHandlerService);
            for (const name of mine) {
                try {
                    const hi = externalSvc.getProtocolHandlerInfo(name);
                    if (!hi || hi.alwaysAskBeforeHandling) continue;
                    hi.alwaysAskBeforeHandling = true;
                    handlerSvc.store(hi);
                } catch (e) {}
            }
            wvAppLinkSkippedSet([]);
        } catch (e) {
            Zotero.debug("[Weavero] _wvAppLinkHandlersRestore err: " + e);
        }
    },
} satisfies ThisType<WvUrlThis>;

/** `weavero.appLinkHandlersSkipped`: the schemes whose handler Weavero set to
 *  "don't ask" (comma-separated), so that only those are ever given back. */
const WV_APPLINK_SKIPPED_PREF = "weavero.appLinkHandlersSkipped";
function wvAppLinkSkippedGet(): string[] {
    try {
        const v = Zotero.Prefs.get(WV_APPLINK_SKIPPED_PREF);
        return typeof v === "string" && v ? v.split(",").filter(Boolean) : [];
    } catch (e) { return []; }
}
function wvAppLinkSkippedSet(names: string[]) {
    try {
        if (names.length) Zotero.Prefs.set(WV_APPLINK_SKIPPED_PREF, names.join(","));
        else Zotero.Prefs.clear(WV_APPLINK_SKIPPED_PREF);
    } catch (e) {}
}
