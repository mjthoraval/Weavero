// Weavero's own strings in the UI it builds (localisation slice 2, menus,
// 2026-11-11; every interface text since the l10n branch, 2026-11-19;
// zotero/zotero CLAUDE.md: "all new strings in Fluent .ftl"). Every message
// lives in src/locale/en-US/weavero.ftl, translated in src/locale/{fr-FR,de,
// es-ES,zh-CN,it-IT}/weavero.ftl; Zotero registers the plugin's locale/ directory at
// startup (xpcom/plugins.js registerLocales), giving each Zotero locale the
// plugin's closest file -- en-US for every language Weavero does not
// translate, where a count reads under THAT locale's plural rules: an en-US
// label that differs for exactly one item selects on `[1]`, not `[one]`
// (French's "one" also takes 0, Japanese has none). A message missing from
// the UI locale's file reads in English (english() below).
//
// Two ways a string reaches the screen:
//  - `wvL10n(el, id, args)`: an element Weavero builds or relabels gets
//    data-l10n-id / data-l10n-args, after weavero.ftl is linked into its
//    document, and Fluent owns its label from then on, as for Zotero's own
//    menus (zoteroPane.js buildCollectionContextMenu). The label is ALSO
//    written at once from the same message, and that is what puts it on
//    screen: Fluent translates asynchronously, and Firefox does not promise
//    a popup's entries are translated before it shows (bug 1737951, open).
//    Usually they are; on the 2026-11-16 CI run (Windows, Zotero 10.0.9) an
//    entry labelled in `popupshowing` was still empty at `popupshown`.
//    MenuManager entries get the same through lib/menu.ts wvMMRegister.
//    Guard: test/menus-l10n.spec.js audits every menu with Fluent paused.
//  - `wvStr(id, args, attr)`: the text itself, synchronously, where Zotero
//    takes a plain string and renders it itself (the reader's context menus:
//    `append({ label })`, xpcom/reader.js _openContextMenu).
// A label never FINDS an element: Weavero keys its own entries on an id, a
// class or a data-wv-* attribute set where they are built, and Zotero's on
// Zotero's own string (Zotero.getString / its Fluent id), which is what
// Zotero itself wrote (test/menus-l10n.spec.js, "in another language").

export const WV_FTL = "weavero.ftl";
const FTL_LINK = `link[rel="localization"][href="${WV_FTL}"]`;
const XUL_NS = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";

let syncL10n: any = null;
/** English alone: false once its construction failed. */
let englishL10n: any = null;
/** The suite's stand-in texts (`wvL10nStub`), ahead of the file. */
let stub: ((id: string, args?: any) => any) | null = null;

function localization(): any {
    if (!syncL10n) {
        // `Localization` is a global of the plugin's sandbox (plugins.js
        // _loadScope, Zotero 9 and later); synchronous, as Zotero.ftl is
        // (xpcom/intl.js).
        const L: any = (globalThis as any).Localization;
        syncL10n = new L([WV_FTL], true);
    }
    return syncL10n;
}

/** weavero.ftl in en-US only (Localization's fourth argument, the locales):
 *  the text a message missing from the UI locale's file falls back to,
 *  whatever Zotero's loader registered for that locale (plugins.js
 *  registerLocales picks ONE plugin file per Zotero locale; the app's own
 *  fallback chain usually reaches en-US too -- the l10n branch's live check,
 *  2026-11-19 -- but Weavero does not count on it). */
function english(): any {
    if (englishL10n === null) {
        try {
            const L: any = (globalThis as any).Localization;
            englishL10n = new L([WV_FTL], true, undefined, ["en-US"]);
        }
        catch (e) {
            Zotero.debug("[Weavero] l10n: no en-US Localization: " + e);
            englishL10n = false;
        }
    }
    return englishL10n || null;
}

function stubbed(id: string, args?: any): string | null {
    if (!stub || !id.startsWith("weavero-")) return null;
    try {
        const v = stub(id, args);
        return v == null ? null : String(v);
    }
    catch (e) { return null; }
}

/** Formatted messages by id and arguments. A synchronous Fluent format costs
 *  far more than a map lookup, and some paths ask for the same text per row or
 *  per section render (2026-11-21 profile: 125 ms of wvStr in one switch to My
 *  Library). A message depends on its id, its arguments and the UI locale only;
 *  a locale change takes a Zotero restart, which starts a new cache. Only found
 *  messages are kept (one missing while the files register is asked again);
 *  bounded; emptied with the Localization (wvL10nRelease). */
const memo = new Map<string, any>();
const MEMO_MAX = 4000;

function message(id: string, args?: any): any {
    let key: string | null = null;
    try { key = id + "\u0001" + (args == null ? "" : JSON.stringify(args)); }
    catch (e) { key = null; }
    if (key !== null) {
        const hit = memo.get(key);
        if (hit) return hit;
    }
    const m = formatted(id, args);
    if (m && key !== null) {
        if (memo.size >= MEMO_MAX) memo.clear();
        memo.set(key, m);
    }
    return m;
}

/** The formatted message (weavero.ftl, or Zotero's for another id), or null. */
function formatted(id: string, args?: any): any {
    const own = id.startsWith("weavero-");
    try {
        const L = own ? localization() : (Zotero as any).ftl;
        const [m] = L.formatMessagesSync([{ id, args: args || null }]);
        if (m || !own) return m || null;
    }
    catch (e) {
        Zotero.debug("[Weavero] l10n " + id + ": " + e);
        if (!own) return null;
    }
    try {
        const E = english();
        if (!E) return null;
        const [m] = E.formatMessagesSync([{ id, args: args || null }]);
        return m || null;
    }
    catch (e) {
        Zotero.debug("[Weavero] l10n en-US " + id + ": " + e);
        return null;
    }
}

/** A message's text: its `attr` attribute when it has one (`label` by
 *  default), else its value; `attr = null` asks for the value. A missing
 *  message answers its id, so the gap shows instead of an empty entry. */
export function wvStr(id: string, args?: any, attr: string | null = "label"): string {
    const s = stubbed(id, args);
    if (s != null) return s;
    const m = message(id, args);
    if (!m) return id;
    if (attr) {
        for (const a of m.attributes || []) if (a.name === attr) return a.value;
    }
    return m.value != null ? m.value : id;
}

/** One attribute of a message, or null when it has none: a menu entry's
 *  `.acceltext` when it is words ("Middle-click"), which Weavero writes
 *  itself -- Fluent localizes only the attributes Gecko lists for the
 *  element (label, accesskey, tooltiptext...), and leaves acceltext alone. */
export function wvAttr(id: string, attr: string, args?: any): string | null {
    const m = message(id, args);
    if (!m) return null;
    for (const a of m.attributes || []) if (a.name === attr) return a.value;
    return null;
}

/** Link weavero.ftl into `doc` through its window's `MozXULElement`, as the
 *  wiring table's `backlinks-ftl` step does for every main window. True when
 *  the document can translate Weavero's ids. destroy() unlinks the file from
 *  every window (`_wvBlRemoveFtl`), before Zotero unregisters it. */
export function wvFtlEnsure(doc: any): boolean {
    try {
        if (!doc) return false;
        if (doc.l10n && doc.querySelector(FTL_LINK)) return true;
        const win = doc.defaultView;
        const M = win && win.document === doc && win.MozXULElement;
        if (M && typeof M.insertFTLIfNeeded === "function") M.insertFTLIfNeeded(WV_FTL);
        return !!(doc.l10n && doc.querySelector(FTL_LINK));
    }
    catch (e) { return false; }
}

/** Point `el` at a Fluent message -- weavero.ftl's (`weavero-…`), or one of
 *  Zotero's (zotero.ftl is linked in Zotero's windows) -- and write its text
 *  at once. Without Fluent in the document, only the text. */
export function wvL10n(el: any, id: string, args?: any): any {
    if (!el) return el;
    const doc = el.ownerDocument;
    const s = stubbed(id, args);
    if (s != null) {
        try { el.removeAttribute("data-l10n-id"); el.removeAttribute("data-l10n-args"); } catch (e) {}
        el.setAttribute("label", s);
        return el;
    }
    // A message this Localization lacks (one of Zotero's that its sync
    // bundle does not hold, e.g. menubar.ftl's) leaves the label as it is:
    // the document's Fluent writes it, or a fallback set before stays.
    const m = message(id, args);
    if (m) {
        const attrs = m.attributes || [];
        for (const a of attrs) el.setAttribute(a.name, a.value);
        if (!attrs.length && m.value != null) {
            if (el.namespaceURI === XUL_NS) el.setAttribute("label", m.value);
            else el.textContent = m.value;
        }
    }
    const fluent = doc && doc.l10n && (!id.startsWith("weavero-") || wvFtlEnsure(doc));
    if (fluent) doc.l10n.setAttributes(el, id, args || undefined);
    else {
        try { el.removeAttribute("data-l10n-id"); el.removeAttribute("data-l10n-args"); } catch (e) {}
    }
    return el;
}

/** A label that is DATA -- a window's, group's, library's or session's
 *  name, an item's title -- with no word of Weavero's: written as it is and
 *  marked so (`data-wv-data-label`, which test/menus-l10n.spec.js reads). */
export function wvDataLabel(el: any, text: string): any {
    if (!el) return el;
    try { el.removeAttribute("data-l10n-id"); el.removeAttribute("data-l10n-args"); } catch (e) {}
    el.setAttribute("label", text);
    el.setAttribute("data-wv-data-label", "true");
    return el;
}

/** A value of Zotero's own Fluent (Zotero.ftl: zotero.ftl, reader.ftl...),
 *  for a reused id that is a value, not a .label (general-show-in-library):
 *  such an id cannot go on a menuitem as data-l10n-id. "" when missing. */
export function wvZoteroText(id: string, args?: any): string {
    // No args: undefined, never null ("Argument 2 is not an object").
    try { return String((Zotero as any).ftl.formatValueSync(id, args || undefined) || ""); }
    catch (e) { return ""; }
}

/** A menu label of Zotero's own Fluent (`<id>.label`, or another attribute), for the same action elsewhere. "" when missing. */
export function wvZoteroMenuText(id: string, attr = "label"): string {
    try {
        const [m] = (Zotero as unknown as { ftl: { formatMessagesSync(k: Array<{ id: string }>): Array<{ attributes?: Array<{ name: string; value: string }> | null } | null> } })
            .ftl.formatMessagesSync([{ id }]);
        return (m && m.attributes || []).find((a) => a.name === attr)?.value || "";
    }
    catch (e) { return ""; }
}

/** A label that is ZOTERO's own word for the same thing, read through
 *  Zotero (Zotero.getString / Zotero.ftl): it follows Zotero's language
 *  already. Marked `data-wv-zotero-label` for test/menus-l10n.spec.js. */
export function wvZoteroLabel(el: any, text: string): any {
    if (!el) return el;
    try { el.removeAttribute("data-l10n-id"); el.removeAttribute("data-l10n-args"); } catch (e) {}
    el.setAttribute("label", text);
    el.setAttribute("data-wv-zotero-label", "true");
    return el;
}

/** The suite's stand-ins: a function (id, args) -> text, or a map; null
 *  clears. Only weavero.ftl ids are stubbed. */
export function wvL10nStub(fn: any) {
    if (typeof fn === "function") stub = fn;
    else if (fn) stub = (id: string) => (Object.prototype.hasOwnProperty.call(fn, id) ? fn[id] : null);
    else stub = null;
}

/** Drop the cached Localization (destroy(): Zotero unregisters the file
 *  after shutdown, plugins.js unregisterLocales). */
export function wvL10nRelease() {
    syncL10n = null;
    englishL10n = null;
    stub = null;
    memo.clear();
}

/** Two texts in the order of the interface's language, by Zotero's own comparison (Zotero.localeCompare: numbers by
 *  their value, accents and case aside). */
export function wvLocaleCompare(a: string, b: string): number {
    try { return Zotero.localeCompare(a, b); } catch (e) { return a.localeCompare(b); }
}
