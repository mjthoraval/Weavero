import { MD_REGEX, WV_LINK_SCAN_MAX, wvIsWebURL } from "../lib/links";
import type { WvOpenWindows } from "./open-state";
import { wvListen } from "../lib/listen";
import { wvOpenedInstance } from "../lib/compat";
import { wvSelectLibraryTab } from "../lib/windows";
import { normalize as wvNormalize } from "../lib/text";
import { winOf, wvPopupHost, wvSetBoolAttr } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvCloneFor } from "../lib/xray";
import { wvLinkGlyphEl, WV_LINK_MENU_ICON } from "../lib/link-glyph";
import { wvL10n, wvStr, wvZoteroLabel, wvZoteroText } from "../lib/l10n";
import { wvItemsLock, wvItemsLockedTip } from "../lib/unsaved";
import { wvMenuImage } from "../lib/menu";

// Module: annotation comment text + URL detection + icon
// rendering + annotation model access + related-item nav
// + the right-click "Open Related Item" sub-menu wiring.
//
// Implemented as a class purely to avoid the comma-between-
// methods syntax requirement of object literals — the methods
// are mixed onto WeaveroPlugin.prototype via defineProperties
// from src/index.ts. The class is never instantiated.

// Module-level constants exposed to the host class via getters
// on the mixin prototype (class field initializers don't survive
// the prototype-mixin lift — see filter.ts for the same pattern).
// Canonical definition: src/lib/links.ts (pure, Node-testable).
// Looked for in the first WV_LINK_SCAN_MAX characters, as the renderers do.
const _MD_REGEX_DATA = { test: (s: string): boolean => MD_REGEX.test(String(s).slice(0, WV_LINK_SCAN_MAX)) };

/** The comment icon's tooltip, formatted once: _applyIconState runs for
 *  every annotation row the items list paints. Not kept while the message
 *  is missing (wvStr answers the id). */
let _commentPopupTip = "";
function commentPopupTip(): string {
    if (_commentPopupTip) return _commentPopupTip;
    const s = wvStr("weavero-ann-comment-popup");
    if (s !== "weavero-ann-comment-popup") _commentPopupTip = s;
    return s;
}

// Methods reach across mixin boundaries via `this.foo()` (e.g.
// annotation methods call `this._getInlineLinks()` from prefs
// getters on core, `this.URL_REGEX` from url.ts). The type of
// `this` inside this mixin class only sees this file's methods,
// so cross-module references error without an index signature.
// `[k: string]: any` matches the real runtime semantics (the
// mixed prototype is the union of all module declarations).
class _AnnotationMixin {
    [k: string]: any;
    // Thin adapter over src/lib/text.ts normalize() (pure, Node-testable).
    normalize(t) { return wvNormalize(t); }
    hasURI(t)    { return !!t && this.URL_REGEX.test(this.normalize(t)); }

    /** Whether `t` IS a link Weavero draws: a scheme the user has on at its
     *  very start (the rule of plugin-api.ts openLink). A markdown link's
     *  address is checked with this, never with `hasURI`: an enabled scheme
     *  further in (`other:…&x=https://…`) does not make the address one. */
    isLinkURL(t) {
        if (!t) return false;
        const m = this.URL_REGEX.exec(this.normalize(t));
        return !!m && m.index === 0;
    }

    /** A URL that leaves Zotero -- any but zotero:// -- in `t`: what the
     *  filters' Has External Link looks for (MJT 2026-10-30, "Make the Has
     *  Link become Has External Link, so that there is not overlap anymore"
     *  -> "B"). zotero:// links, with Zotero's own citations and quotes, are
     *  Has Item Links' and the Links section's. */
    hasExternalURI(t) {
        if (!t) return false;
        const one = this.URL_REGEX;
        let g = this._urlRegexAll;
        if (!g || g.src !== one.source) g = this._urlRegexAll = { src: one.source, re: new RegExp(one.source, one.flags.replace("g", "") + "g") };
        const text = this.normalize(t);
        g.re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = g.re.exec(text)) !== null) {
            if (!/^zotero:/i.test(m[0])) return true;
            if (!m[0].length) g.re.lastIndex++;
        }
        return false;
    }

    /** Detect Mozilla "dead wrappers" — JS handles to XPCOM objects whose
     *  underlying native object has been destroyed. Common when our
     *  setTimeout / MutationObserver callbacks capture references to
     *  reader windows that the user then closes; accessing any property
     *  on a dead wrapper throws "TypeError: can't access dead object".
     *
     *  Use as a guard at the entry of any callback that holds onto an
     *  element/window/document captured from a closure that may outlive
     *  its target. Returns false if the platform API isn't available
     *  (better to attempt access than to abort everything).
     *
     *  Reference: https://firefox-source-docs.mozilla.org/js/index.html#dead-wrappers */
    _isDead(obj) {
        try {
            const cu: any = ChromeUtils;
            if (typeof cu !== "undefined" && cu.isDeadWrapper) {
                return cu.isDeadWrapper(obj);
            }
            if (typeof Components !== "undefined"
                && Components.utils && Components.utils.isDeadWrapper) {
                return Components.utils.isDeadWrapper(obj);
            }
        } catch(e) {}
        return false;
    }
    /** Markdown marks that the popup renders. Cheap regex; runs only on
     * comments that already failed the hasURI fast path.
     * (Class field syntax wouldn't survive the prototype-mixin lift —
     * field initializers don't appear on the prototype's descriptor
     * set. Getter binds to a module-level constant, same identity
     * every access.) */
    get MD_REGEX() { return _MD_REGEX_DATA; }
    /** Layout / rendering predicate: does this comment have any URL or
     *  markdown content that the popup or inline renderer would format?
     *  NOT a mode-aware icon-show predicate — for that, see _iconWantedFor.
     *
     *  Used to gate the items-tree CSS flex layout (the data-has-rich
     *  attribute) and to short-circuit the right-pane render path when a
     *  comment is plain text. Stays a static union of URL ∨ markdown
     *  because the layout/render setup is needed in both display modes.
     */
    _commentHasIconableContent(t) {
        if (!t) return false;
        const n = this.normalize(t);
        if (this.URL_REGEX.test(n)) return true;
        return this._anyMarkdownEnabled() && this.MD_REGEX.test(n);
    }

    /** Mode-aware icon-show predicate: should we attach a chain icon to a
     *  comment with this text? Used by every surface that decides whether
     *  to render the icon (right pane, reader sidebar, in-PDF popup,
     *  canvas badges, text annotation buttons, items-tree overflow).
     *
     *  Inline mode (inlineLinks=true): byte-equivalent to legacy behaviour.
     *    Only URL-bearing comments get the icon — markdown is rendered
     *    in place so doesn't need a separate indicator.
     *
     *  Icon & Popup mode (inlineLinks=false): the popup is the only access
     *    path to formatted content. Each content type's Settings checkbox
     *    (URLs / App links / Markdown -- the same pref as in Inline mode,
     *    read through _getEnableIconUrls / _getEnableIconAppLinks /
     *    _getEnableIconMarkdown); the icon shows when ANY enabled type is
     *    present in the comment. URLs are classified per-match via matchAll:
     *    a comment containing BOTH http://… and mailto:… triggers the icon
     *    if EITHER toggle is on.
     *
     *  enableAppLinks=false also strips app schemes from URL_REGEX entirely.
     *  _anyMarkdownEnabled() must also be true for the markdown branch to
     *  fire. */
    _iconWantedFor(t) {
        if (!t) return false;
        const n = this.normalize(t);

        if (this._getInlineLinks()) {
            // Inline mode: byte-equivalent to the old _shouldShowIcon.
            return this.URL_REGEX.test(n);
        }

        // Icon & Popup mode: classify URL matches and gate per sub-toggle.
        // URL_REGEX already excludes schemes whose master is off (the
        // URLs / Zotero Links / App Links toggles each remove their
        // alternation from URL_SCHEME_ALT), so any match here is a
        // candidate. The per-mode sub-toggles below are an additional
        // Icon-mode-specific filter — e.g. show URL icons but hide
        // app-link icons.
        if (this.URL_REGEX.test(n)) {
            // Split http vs zotero vs app so each scheme gets its own
            // gate. Coupling http and zotero (the previous behaviour)
            // meant turning off "URLs" hid Zotero-link icons too.
            const re = new RegExp(this.URL_REGEX.source, "gi");
            let hasHttp = false, hasZotero = false, hasAppLink = false;
            for (const m of n.matchAll(re)) {
                if (/^https?:/i.test(m[0])) hasHttp = true;
                else if (/^zotero:/i.test(m[0])) hasZotero = true;
                else hasAppLink = true;
                if (hasHttp && hasZotero && hasAppLink) break;
            }
            if (hasHttp && this._getEnableIconUrls()) return true;
            // Zotero links have no Icon-mode-specific sub-toggle —
            // their master (enableZoteroLinks) is already enforced
            // by URL_SCHEME_ALT, so any match here means the user
            // wants them rendered.
            if (hasZotero) return true;
            if (hasAppLink && this._getEnableIconAppLinks()) return true;
        }

        if (this._getEnableIconMarkdown()
            && this._anyMarkdownEnabled()
            && this.MD_REGEX.test(n)) {
            return true;
        }

        return false;
    }

    /** Returns true if a popup-access icon (the 🔗 / M button) on a comment
     *  would add value beyond what's already rendered inline on the surface.
     *  Used by the right pane, reader sidebar, and reader popup so that all
     *  three surfaces hide the icon when its only purpose has been satisfied
     *  by inline rendering. The items list uses CSS-based visibility driven
     *  by :root classes (wv-icons-only, wv-md-disabled)
     *  which encodes the same logic.
     *
     *  Returns true when:
     *    - icons-only mode (Mode 2): inline rendering is off; icon is the
     *      only access path to view comment formatting.
     *    - markdown is in the comment but inline comment-markdown rendering
     *      is disabled: the popup is the only place markdown shows formatted.
     *  Returns false when:
     *    - inline mode + markdown-render enabled: the inline view shows
     *      everything; the icon would clutter without adding value (overflow
     *      is the caller's concern via direct scrollHeight checks).
     *    - URL-only inline mode: URLs are clickable inline. */
    _iconAddsValueBeyondInline(t) {
        if (!this._getInlineLinks()) return true; // Mode 2 — only access path.
        const n = this.normalize(t || "");
        // Markdown present but inline-md sub-toggle off: popup is the only
        // path to the formatted view.
        if (!this._getEnableCommentMarkdown()
            && this._anyMarkdownEnabled()
            && this.MD_REGEX.test(n)) {
            return true;
        }
        // http/https URL present but URLs sub-toggle off: the popup is
        // the only path to a clickable URL. Match http/https directly
        // (NOT URL_REGEX, which now excludes those when the URLs
        // toggle is off — so URL_REGEX.test would say "no URL" here
        // and we'd skip the icon-needed branch).
        if (!this._getEnableInlineUrls() && /https?:\/\//i.test(n)) {
            return true;
        }
        return false;
    }

    /** Build the inline Lucide-style chain SVG used as the link glyph.
     *  Created via createElementNS so it works in XHTML chrome documents
     *  and in the PDF.js inner iframe alike. The icon inherits its color
     *  from `currentColor`, so it picks up the surrounding text color
     *  (or the amber-disc override for type-3 icons). Sized to 1em so it
     *  scales with the icon container's font-size. */
    /** Build the URL/link icon -- the links glyph (lib/link-glyph.ts):
     *  Weavero's logo WITHOUT its needle and thread, the two chain links
     *  only. Used as the visual marker on annotation comments and other
     *  URL-bearing surfaces. Until 2026-10-23 this drew the whole needle
     *  logo, which MJT found misleading: it read as "Weavero", not "link".
     *
     *  Theme-aware: black chain on light, white on dark, the logo's own
     *  chain colours. */
    _makeLinkSvg(doc) {
        // Theme detection per-doc, NOT per-UI:
        //  - Inner reader iframe (in-page badges) carries
        //    `wv-reader-dark` on its documentElement when the
        //    rendered PDF page is dark (`_applyDynamicReaderTheme`
        //    sets it from the page background luma). That's the
        //    right signal here — the badge sits on the page, not
        //    on the chrome.
        //  - Chrome doc + outer reader iframe carry `wv-ui-dark`
        //    when Zotero's UI is dark. That's the right signal
        //    for surfaces that follow the UI theme (items tree,
        //    right pane, reader sidebar).
        //  - If neither class is set yet (rare race during init),
        //    default to the light variant.
        const isDark = (() => {
            try {
                const root = doc && doc.documentElement;
                const cl = root && root.classList;
                if (cl) {
                    if (cl.contains("wv-reader-dark")) return true;
                    if (cl.contains("wv-ui-dark")) return true;
                }
            } catch (e) {}
            return false;
        })();
        return wvLinkGlyphEl(doc, { cls: "wv-link-svg", paint: isDark ? "#ffffff" : "#000000" });
    }

    /** Build the inline relations SVG — same path as upstream Zotero's
     *  `chrome://zotero/skin/16/universal/related.svg`, but with
     *  `fill="currentColor"` so we can colour it from CSS instead of
     *  needing the chrome-only `context-fill` keyword. Used in the
     *  annotation-header relations icon button (and matches the icon
     *  Zotero shows in the item pane's Related section). */
    _makeRelationsSvg(doc) {
        const svg = wvSvgEl(doc, "svg", { class: "wv-relations-svg", viewBox: "0 0 16 16", "aria-hidden": "true" });
        const p = wvSvgEl(doc, "path", { fill: "currentColor" });
        p.setAttribute("d",
            "M12.5 13H8.5C7.57174 13 6.6815 12.6313 6.02513 11.9749"
            + "C5.36875 11.3185 5 10.4283 5 9.5C5 8.57174 5.36875 7.6815 6.02513 7.02513"
            + "C6.6815 6.36875 7.57174 6 8.5 6H8.908C9.03111 6.32197 9.03111 6.67803 8.908 7"
            + "H8.5C7.83696 7 7.20107 7.26339 6.73223 7.73223C6.26339 8.20107 6 8.83696 6 9.5"
            + "C6 10.163 6.26339 10.7989 6.73223 11.2678C7.20107 11.7366 7.83696 12 8.5 12"
            + "H12.5C13.163 12 13.7989 11.7366 14.2678 11.2678C14.7366 10.7989 15 10.163 15 9.5"
            + "C15 8.83696 14.7366 8.20107 14.2678 7.73223C13.7989 7.26339 13.163 7 12.5 7"
            + "H11.953C11.9778 6.83432 11.9935 6.6674 12 6.5C11.9935 6.3326 11.9778 6.16568 11.953 6"
            + "H12.5C13.4283 6 14.3185 6.36875 14.9749 7.02513C15.6313 7.6815 16 8.57174 16 9.5"
            + "C16 10.4283 15.6313 11.3185 14.9749 11.9749C14.3185 12.6313 13.4283 13 12.5 13Z"
            + "M0 6.5C0 7.42826 0.368749 8.3185 1.02513 8.97487C1.6815 9.63125 2.57174 10 3.5 10"
            + "H4.047C4.02219 9.83432 4.0065 9.6674 4 9.5C4.0065 9.3326 4.02219 9.16568 4.047 9"
            + "H3.5C2.83696 9 2.20107 8.73661 1.73223 8.26777C1.26339 7.79893 1 7.16304 1 6.5"
            + "C1 5.83696 1.26339 5.20107 1.73223 4.73223C2.20107 4.26339 2.83696 4 3.5 4"
            + "H7.5C8.16304 4 8.79893 4.26339 9.26777 4.73223C9.73661 5.20107 10 5.83696 10 6.5"
            + "C10 7.16304 9.73661 7.79893 9.26777 8.26777C8.79893 8.73661 8.16304 9 7.5 9"
            + "H7.092C6.96889 9.32197 6.96889 9.67803 7.092 10H7.5C8.42826 10 9.3185 9.63125 9.97487 8.97487"
            + "C10.6313 8.3185 11 7.42826 11 6.5C11 5.57174 10.6313 4.6815 9.97487 4.02513"
            + "C9.3185 3.36875 8.42826 3 7.5 3H3.5C2.57174 3 1.6815 3.36875 1.02513 4.02513"
            + "C0.368749 4.6815 0 5.57174 0 6.5Z");
        svg.appendChild(p);
        return svg;
    }

    /** The "+" glyph from Zotero's chrome://zotero/skin/16/universal/plus.svg,
     *  rebuilt inline with `fill="currentColor"` so it inherits the
     *  surrounding CSS `color` — no chrome:// URL and no `context-fill`
     *  keyword (that combination drew an invisible box in the reader-window
     *  relations popup). Same path data as the icon Zotero shows on the
     *  item pane's "Related" section add button, so the two match exactly. */
    _makePlusSvg(doc) {
        const svg = wvSvgEl(doc, "svg", { class: "wv-plus-svg", viewBox: "0 0 16 16", "aria-hidden": "true" });
        wvSvgEl(doc, "path", { fill: "currentColor", d: "M14 8H9V3H8V8H3V9H8V14H9V9H14V8Z" }, svg);
        return svg;
    }

    /** Stamp data-has-url on an icon element and (re)populate it with
     *  the chain SVG when the comment has a URL. Markdown-only comments
     *  no longer get a dedicated icon — markdown formatting is still
     *  rendered inline, but the historic amber-disc / "M" letter
     *  decoration is gone. */
    _applyIconState(el, comment) {
        if (!el || !comment) return;
        const n = this.normalize(comment);
        const hasUrl = this.URL_REGEX.test(n);
        if (hasUrl) el.setAttribute("data-has-url", "true");
        else el.removeAttribute("data-has-url");
        if (hasUrl) el.classList.add("wv-has-url");
        else el.classList.remove("wv-has-url");

        const tooltip = commentPopupTip();
        if (el.title !== tooltip) el.title = tooltip;

        const existingSvg = el.querySelector(".wv-link-svg");
        if (hasUrl) {
            if (!existingSvg) {
                while (el.firstChild) el.removeChild(el.firstChild);
                el.appendChild(this._makeLinkSvg(el.ownerDocument));
            }
        } else if (existingSvg || (el.textContent && el.textContent.length)) {
            while (el.firstChild) el.removeChild(el.firstChild);
        }
    }

    /** Extract all <a href> links from a DOM element. */
    collectAnchorURLs(el) {
        if (!el || !el.querySelectorAll) return [];
        return [...el.querySelectorAll("a[href]")]
            .map(a => a.getAttribute("href"))
            .filter(h => h && /^(https?:|zotero:)/i.test(h));
    }

    /** Walk an element and produce text with "\n" inserted at every <br>,
     *  <p>, and <div> boundary. textContent silently drops <br> separators
     *  so a Zotero-rendered multi-line comment ("line 1<br>line 2") reads as
     *  "line 1line 2", which (a) collapses the visual break and (b) lets the
     *  URL regex (which terminates at \s) eat into the next line when a URL
     *  sits at end-of-line. Reading via this helper preserves the line
     *  structure as the user authored it. */
    _readCommentTextWithBreaks(el) {
        if (!el) return "";
        const out: string[] = [];
        const walk = (node) => {
            if (!node) return;
            if (node.nodeType === 3 /* TEXT_NODE */) {
                out.push(node.nodeValue || "");
                return;
            }
            if (node.nodeType !== 1 /* ELEMENT_NODE */) return;
            const tag = (node.tagName || "").toUpperCase();
            if (tag === "BR") {
                out.push("\n");
                return;
            }
            const isBlock = (tag === "P" || tag === "DIV");
            if (isBlock && out.length && !out[out.length - 1].endsWith("\n")) {
                out.push("\n");
            }
            for (const c of node.childNodes) walk(c);
            if (isBlock && out.length && !out[out.length - 1].endsWith("\n")) {
                out.push("\n");
            }
        };
        for (const c of el.childNodes) walk(c);
        return out.join("");
    }

    /** Always read comment text from Zotero's data model, not the DOM. */
    getModelComment(libraryID, annotationKey) {
        if (!annotationKey) return null;
        try {
            const item = Zotero.Items.getByLibraryAndKey(libraryID, annotationKey);
            if (item && item.isAnnotation && item.isAnnotation())
                return item.annotationComment || "";
        } catch (e) {
            Zotero.debug("[Weavero] getModelComment error: " + (e as Error).message);
        }
        return null;
    }

    libraryIDFromReader(reader) {
        return (reader && reader._item)
            ? reader._item.libraryID
            : Zotero.Libraries.userLibraryID;
    }

    /** Resolve an annotation item from the (libraryID, key) pair the
     *  reader exposes. Returns null when nothing matches or the lookup
     *  throws (deleted-since, wrong library, etc.). */
    _getAnnotationItem(libraryID, annotationKey) {
        if (!annotationKey) return null;
        try {
            const item = Zotero.Items.getByLibraryAndKey(libraryID, annotationKey);
            if (item && item.isAnnotation && item.isAnnotation()) return item;
        } catch (e) {
            Zotero.debug("[Weavero] _getAnnotationItem error: " + (e as Error).message);
        }
        return null;
    }

    /** Return the related items of an annotation. Annotations are first-
     *  class items in Zotero's data model and `dc:relation` triples are
     *  stored on them just like any other item, even though the upstream
     *  UI doesn't expose a relations pane for annotations — that gap is
     *  exactly what this feature fills.
     *
     *  Returns an empty array on any failure or when there are no
     *  relations, so callers can use `.length` directly. */
    _getAnnotationRelatedItems(annotationItem) {
        if (!annotationItem) return [];
        try {
            const keys = annotationItem.relatedItems || [];
            if (!keys.length) return [];
            const lib = annotationItem.libraryID;
            const out: Zotero.Item[] = [];
            for (const k of keys) {
                try {
                    const it = Zotero.Items.getByLibraryAndKey(lib, k);
                    if (it) out.push(it);
                } catch (e) {}
            }
            return out;
        } catch (e) {
            Zotero.debug("[Weavero] _getAnnotationRelatedItems error: " + (e as Error).message);
            return [];
        }
    }

    /** Mirror upstream relatedBox.js's `_handleShowItem`: select the
     *  target item in the library pane, switch to the main Zotero tab
     *  (so the selection becomes visible if the user is currently in
     *  a reader tab), and focus the window. Annotations as the target
     *  resolve to their parent attachment selection — `selectItem`
     *  handles that path inside ZoteroPane. */
    _navigateToItem(item, from?: { ZoteroPane?: unknown } | null) {
        if (!item) return;
        try {
            // `from`: the main window the user acted in; else the latest one.
            const win = (from && from.ZoteroPane ? from : Zotero.getMainWindow()) as ReturnType<typeof Zotero.getMainWindow>;
            if (!win) return;
            if (win.ZoteroPane && typeof win.ZoteroPane.selectItem === "function") {
                win.ZoteroPane.selectItem(item.id);
            }
            wvSelectLibraryTab(win);
            win.focus();
        } catch (e) {
            Zotero.debug("[Weavero] _navigateToItem error: " + (e as Error).message);
        }
    }

    /** Wire a contextmenu listener on the given `<annotation-row>` so
     *  right-clicking the row opens the same type-aware menu that the
     *  related-box rows use (Open in Reader, Show in Library, Copy
     *  Item Link, etc.). Resolves the underlying Zotero.Item from the
     *  row's `annotation-id` attribute (set by upstream's
     *  AnnotationRow custom element — see annotationRow.js:64).
     *  Keyed and instance-tagged (lib/listen.ts): repeat scans add
     *  nothing, and a reload replaces the previous instance's handler
     *  instead of stacking a second one (the dataset flag alone was reset
     *  at startup; wiring slice 3, 2026-10-12). */
    _wireAnnotationRowContextMenu(row) {
        if (!row || !row.dataset) return;
        // Pref gate (Relations group → Open Related Item submenu).
        // The right-click handler is bound only when the toggle is on;
        // already-wired rows continue to fire their bound handler
        // until a full surface re-render replaces them.
        if (!this._getEnableOpenRelatedSubmenu()) return;
        try {
            const handler = (e) => {
                try {
                    const idStr = row.getAttribute("annotation-id");
                    const id = idStr ? parseInt(idStr, 10) : NaN;
                    if (!Number.isFinite(id)) return;
                    const item = Zotero.Items.get(id);
                    if (!item) return;
                    e.preventDefault();
                    e.stopPropagation();
                    // Right-pane annotation-rows already live inside the
                    // library view; "Show in Library" would just jump
                    // the items list to the same place the user is
                    // already looking at, so skip it here.
                    this._openRelatedItemContextMenu(
                        item, e.screenX, e.screenY,
                        { skipShowInLibrary: true, row });
                } catch (err) {
                    Zotero.debug("[Weavero] pane row ctx err: " + err);
                }
            };
            wvListen(row, "annRowCtx:contextmenu", "contextmenu", handler, false, (this as any)._wvWireTag());
            row.dataset.wvCtxWired = "1";
        } catch (e) {
            Zotero.debug("[Weavero] _wireAnnotationRowContextMenu err: " + e);
        }
    }

    /** Right-click context menu for a related item (used from the
     *  Weavero relations popup, the right-pane Related section, and
     *  right-pane annotation rows). Builds a fresh chrome XUL
     *  `menupopup` per open with all open options that apply to the
     *  item's type, opens it at the given screen coordinates, and
     *  removes itself on `popuphidden`.
     *
     *  Options listed (filtered by type at build time):
     *    Annotation        Open in <PDF/EPUB/Snapshot> in New Tab / New Window
     *    Attachment        Open <Type> in New Tab / New Window / Show File
     *    Note              Open Note in New Tab / New Window
     *    Regular Item      Open <best attachment type> in New Tab / New Window / View Online
     *    All               Show in Library (unless opts.skipShowInLibrary),
     *                       Copy zotero://select Link, Copy zotero://open Link
     *                       (zotero://note for a note; when one
     *                       applies for this item type), Add Related…
     *
     *  `opts.skipShowInLibrary`: omit the "Show in Library" entry —
     *  used by the right-pane annotation-row wiring where the user
     *  is already viewing the library and the entry would just
     *  jump them around.
     *  `opts.row`: the row clicked. The menu opens in its window, a second
     *  main window or a reader window too, not in the main window used last.
     */
    _openRelatedItemContextMenu(item, screenX, screenY, opts) {
        opts = opts || {};
        if (!item) return;
        const at = opts.row ? winOf(opts.row) : null;
        const win = at && !at.closed && typeof at.document.createXULElement === "function" ? at : Zotero.getMainWindow();
        if (!win) return;
        const doc = win.document;
        const popupset = doc.getElementById("zotero-pane-popupset") || wvPopupHost(doc);
        // Where an entry acts: the clicked main window; from a reader window, which has no library, the latest one.
        const mainWin = () => (win.ZoteroPane && !win.closed ? win : Zotero.getMainWindow());

        const oldPopup = doc.getElementById("wv-related-item-menu");
        if (oldPopup) {
            try { oldPopup.remove(); } catch(e) {}
        }
        const popup = doc.createXULElement("menupopup");
        popup.id = "wv-related-item-menu";

        // `what`: a weavero.ftl id, { id, args }, or { zotero } -- Zotero's own text.
        const append = (what, onCommand, opts) => {
            opts = opts || {};
            const mi = doc.createXULElement("menuitem");
            const w = typeof what === "string" ? { id: what } : what;
            if (w.zotero) wvZoteroLabel(mi, w.zotero);
            else wvL10n(mi, w.id, w.args);
            if (opts.iconURL) {
                mi.classList.add("menuitem-iconic");
                wvMenuImage(mi, opts.iconURL);
            }
            wvSetBoolAttr(mi, "disabled", !!opts.disabled);
            wvItemsLock(mi, opts.lockedTip || "");
            mi.addEventListener("command", () => {
                try { onCommand(); }
                catch (e) {
                    Zotero.debug("[Weavero] rel-ctx cmd err: " + e);
                }
            });
            popup.appendChild(mi);
        };
        // Add a separator — but never two in a row and never as the
        // first element (so groups that turn out empty don't leave a
        // dangling rule).
        const addSep = () => {
            const last = popup.lastElementChild as any;
            if (last && last.localName !== "menuseparator") {
                popup.appendChild(doc.createXULElement("menuseparator"));
            }
        };

        const isAnnotation = !!(item.isAnnotation && item.isAnnotation());
        const isAttachment = !!(item.isAttachment && item.isAttachment());
        const isNote       = !!(item.isNote       && item.isNote());
        const isRegular    = !!(item.isRegularItem && item.isRegularItem());
        let attachmentFilePath = null;
        if (isAttachment) {
            try { attachmentFilePath = item.getFilePathSync && item.getFilePathSync(); }
            catch (e) {}
        }
        // Resolve a "primary attachment" for regular items. Sync
        // walk through attachments — first one with an
        // `attachmentReaderType` (pdf/epub/snapshot) wins, mirroring
        // the criteria Zotero's `_getFirstUsableItem` applies to
        // pick the attachment to open.
        let primaryAttachment: Zotero.Item | null = null;
        if (isRegular) {
            try {
                const attIDs = item.getAttachments && item.getAttachments() || [];
                for (const id of attIDs) {
                    const att = Zotero.Items.get(id);
                    if (!att || !att.isAttachment()) continue;
                    if (att.attachmentReaderType
                            && att.attachmentLinkMode !==
                                Zotero.Attachments.LINK_MODE_LINKED_URL) {
                        primaryAttachment = att;
                        break;
                    }
                }
            } catch (e) {}
        }

        // ---- Type-specific open actions -------------------------------------
        // Icon strategy mirrors Zotero's locateMenu `ViewItem`:
        // when we know the attachment/note type, use the colored
        // item-type icon (red PDF, green snapshot, blue EPUB, …)
        // for the Open-in-Tab/Window rows. Otherwise fall back to
        // the generic universal `new-tab` / `new-window` glyphs.
        // Other actions use Zotero's universal 16px SVG set with
        // names taken from the `$menu-icons` SCSS map (e.g.
        // show-in-library → `library`, view-online → `globe`).
        // The main window's: a reader window's own document does not carry the class.
        const isDark = !!mainWin()?.document.documentElement?.classList.contains("wv-ui-dark");
        const theme = isDark ? "dark" : "light";
        const ICON_NEW_TAB    = "chrome://zotero/skin/16/universal/new-tab.svg";
        const ICON_NEW_WINDOW = "chrome://zotero/skin/16/universal/new-window.svg";
        const ICON_GLOBE      = "chrome://zotero/skin/16/universal/globe.svg";
        const ICON_FOLDER     = "chrome://zotero/skin/16/universal/folder-open.svg";
        const ICON_LIBRARY    = "chrome://zotero/skin/16/universal/library.svg";
        // Same amber-brown as every other chain icon in the plugin
        // (items list `.wv-tree-rel-icon`, sidebar `.wv-btn-relations`,
        // PDF reader marker badge, context-menu "Add related item…"),
        // so the menuitem reads as part of one consistent affordance.
        // Used for the "Add Related…" entry below.
        const linkSvgFill = isDark ? "#ffb84d" : "#7a4a00";
        const linkSvgPath = "M12.5 13H8.5C7.57174 13 6.6815 12.6313 6.02513"
            + " 11.9749C5.36875 11.3185 5 10.4283 5 9.5C5 8.57174 5.36875"
            + " 7.6815 6.02513 7.02513C6.6815 6.36875 7.57174 6 8.5 6H8.908"
            + "C9.03111 6.32197 9.03111 6.67803 8.908 7H8.5C7.83696 7 7.20107"
            + " 7.26339 6.73223 7.73223C6.26339 8.20107 6 8.83696 6 9.5"
            + "C6 10.163 6.26339 10.7989 6.73223 11.2678C7.20107 11.7366"
            + " 7.83696 12 8.5 12H12.5C13.163 12 13.7989 11.7366 14.2678"
            + " 11.2678C14.7366 10.7989 15 10.163 15 9.5C15 8.83696 14.7366"
            + " 8.20107 14.2678 7.73223C13.7989 7.26339 13.163 7 12.5 7H11.953"
            + "C11.9778 6.83432 11.9935 6.6674 12 6.5C11.9935 6.3326 11.9778"
            + " 6.16568 11.953 6H12.5C13.4283 6 14.3185 6.36875 14.9749"
            + " 7.02513C15.6313 7.6815 16 8.57174 16 9.5C16 10.4283 15.6313"
            + " 11.3185 14.9749 11.9749C14.3185 12.6313 13.4283 13 12.5 13Z"
            + "M0 6.5C0 7.42826 0.368749 8.3185 1.02513 8.97487C1.6815 9.63125"
            + " 2.57174 10 3.5 10H4.047C4.02219 9.83432 4.0065 9.6674 4 9.5"
            + "C4.0065 9.3326 4.02219 9.16568 4.047 9H3.5C2.83696 9 2.20107"
            + " 8.73661 1.73223 8.26777C1.26339 7.79893 1 7.16304 1 6.5"
            + "C1 5.83696 1.26339 5.20107 1.73223 4.73223C2.20107 4.26339"
            + " 2.83696 4 3.5 4H7.5C8.16304 4 8.79893 4.26339 9.26777 4.73223"
            + "C9.73661 5.20107 10 5.83696 10 6.5C10 7.16304 9.73661 7.79893"
            + " 9.26777 8.26777C8.79893 8.73661 8.16304 9 7.5 9H7.092C6.96889"
            + " 9.32197 6.96889 9.67803 7.092 10H7.5C8.42826 10 9.3185 9.63125"
            + " 9.97487 8.97487C10.6313 8.3185 11 7.42826 11 6.5C11 5.57174"
            + " 10.6313 4.6815 9.97487 4.02513C9.3185 3.36875 8.42826 3 7.5 3"
            + "H3.5C2.57174 3 1.6815 3.36875 1.02513 4.02513C0.368749 4.6815"
            + " 0 5.57174 0 6.5Z";
        const ICON_LINK = "data:image/svg+xml;utf8,"
            + encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">'
                + '<path fill="' + linkSvgFill + '" d="' + linkSvgPath + '"/>'
                + '</svg>');
        const itemTypeIconURL = (type) => {
            if (type === "pdf" || type === "epub" || type === "snapshot") {
                return "chrome://zotero/skin/item-type/16/" + theme
                    + "/attachment-" + type + ".svg";
            }
            if (type === "note") {
                return "chrome://zotero/skin/item-type/16/" + theme
                    + "/note.svg";
            }
            return null;
        };

        // Helper: read the user's tab-vs-window default preference.
        // Mirrors Zotero's locateMenu — when `openReaderInNewWindow`
        // is on, the Window row appears first as the primary verb.
        let prefersWindow = false;
        try {
            prefersWindow = !!Zotero.Prefs.get("openReaderInNewWindow");
        } catch (e) {}

        // Helper: emit a "Open <Type> in New Tab" + "Open <Type>
        // in New Window" pair with a shared type icon. `l10nID` takes
        // $type and $where (weavero.ftl). `onOpen` is a (inWindow) →
        // action factory.
        const appendOpenPair = (typeStr, l10nID, onOpen) => {
            const icon = itemTypeIconURL(typeStr);
            const tabIcon = icon || ICON_NEW_TAB;
            const winIcon = icon || ICON_NEW_WINDOW;
            const type = readerTypeKey(typeStr);
            const labelTab    = { id: l10nID, args: { type, where: "tab" } };
            const labelWindow = { id: l10nID, args: { type, where: "window" } };
            if (prefersWindow) {
                append(labelWindow, onOpen(true),  { iconURL: winIcon });
                append(labelTab,    onOpen(false), { iconURL: tabIcon });
            } else {
                append(labelTab,    onOpen(false), { iconURL: tabIcon });
                append(labelWindow, onOpen(true),  { iconURL: winIcon });
            }
        };

        // A reader type code (pdf/epub/snapshot/note) as weavero.ftl's
        // $type, "attachment" when unknown.
        const readerTypeKey = (t) => (t === "pdf" || t === "epub" || t === "snapshot" || t === "note") ? t : "attachment";

        if (isAnnotation) {
            // The reader to open is the parent attachment's reader;
            // the annotation key is passed so the reader scrolls to
            // and selects it. Type info comes from the parent.
            let parentReaderType = null;
            let parentID = null;
            try {
                const parent = (item.parentItem)
                    || (item.parentItemID
                        && Zotero.Items.get(item.parentItemID));
                if (parent) {
                    parentID = parent.id;
                    parentReaderType = parent.attachmentReaderType || null;
                }
            } catch (e) {}
            if (parentID) {
                // Phrase it as "Open in PDF in New Tab" — opening an
                // annotation means jumping to it *inside* its document,
                // not opening the doc as an object. (Unknown parent
                // type → "Open in Reader in New Tab".) The icon still
                // uses the parent's type so it reads as a PDF / EPUB /
                // snapshot.
                appendOpenPair(parentReaderType, "weavero-menu-open-annotation-in",
                    (inWindow) => async () => {
                        try {
                            if (inWindow) { await (this as unknown as WvOpenWindows)._wvOpenReaderWindow(null, parentID, { annotationID: item.key }); return; }
                            await Zotero.Reader.open(parentID,
                                { annotationID: item.key } as any,
                                { openInWindow: false });
                            mainWin().focus();
                        } catch (e) {
                            Zotero.debug(
                                "[Weavero] open-annotation err: " + e);
                        }
                    });
            }
        }
        if (isAttachment) {
            appendOpenPair(item.attachmentReaderType,
                "weavero-menu-open-type-in",
                (inWindow) => async () => {
                    try {
                        if (inWindow) { await (this as unknown as WvOpenWindows)._wvOpenReaderWindow(null, item.id); return; }
                        await Zotero.Reader.open(item.id, undefined,
                            { openInWindow: false });
                        mainWin().focus();
                    } catch (e) {
                        Zotero.debug("[Weavero] open-att err: " + e);
                    }
                });
            append("weavero-menu-related-show-file", () => {
                try {
                    if (attachmentFilePath) Zotero.File.reveal(attachmentFilePath);
                } catch (e) {
                    Zotero.debug("[Weavero] show-file err: " + e);
                }
            }, { disabled: !attachmentFilePath, iconURL: ICON_FOLDER });
        }
        if (isNote) {
            // Note: opening a note doesn't go through Zotero.Reader;
            // ZoteroPane.openNote does it, told where: without `openInWindow`
            // it follows Zotero's setting openNoteInNewWindow, and "in New Tab"
            // opened a window.
            appendOpenPair("note", "weavero-menu-open-type-in",
                (inWindow) => () => {
                    try {
                        const zp = mainWin().ZoteroPane;
                        if (inWindow) {
                            if (zp && typeof zp.openNoteWindow === "function") {
                                zp.openNoteWindow(item.id);
                            } else if (zp && typeof zp.openNote === "function") {
                                zp.openNote(item.id, { openInWindow: true });
                            }
                        } else {
                            if (zp && typeof zp.openNote === "function") {
                                zp.openNote(item.id, { openInWindow: false });
                            } else if (zp && typeof zp.openNoteWindow === "function") {
                                zp.openNoteWindow(item.id);
                            } else if (zp) {
                                zp.selectItem(item.id);
                            }
                        }
                        mainWin().focus();
                    } catch (e) {
                        Zotero.debug("[Weavero] open-note err: " + e);
                    }
                });
        }
        if (isRegular) {
            // Order matches Zotero's library context menu (locate
            // menu items at the top, separator, then library
            // navigation): Open in New Tab → Open in New Window →
            // View Online → ─── → Show in Library.
            if (primaryAttachment) {
                const t = primaryAttachment.attachmentReaderType;
                appendOpenPair(t, "weavero-menu-open-type-in",
                    (inWindow) => async () => {
                        try {
                            if (inWindow) { await (this as unknown as WvOpenWindows)._wvOpenReaderWindow(null, primaryAttachment.id); return; }
                            await Zotero.Reader.open(primaryAttachment.id,
                                undefined, { openInWindow: false });
                            mainWin().focus();
                        } catch (e) {
                            Zotero.debug(
                                "[Weavero] open-primary err: " + e);
                        }
                    });
            }
            // View Online — only when the item's URL field is a web page
            // (an http(s) address; a file or an application link is not
            // opened from here). Mirrors Zotero's `ViewOptions.online` check.
            let onlineUrl = "";
            try {
                const u = String((item.getField && item.getField("url")) || "").trim();
                if (wvIsWebURL(u)) onlineUrl = u;
            } catch (e) {}
            if (onlineUrl) {
                append("weavero-menu-tab-view-online", () => {
                    try { Zotero.launchURL(onlineUrl); }
                    catch (e) {
                        Zotero.debug("[Weavero] view-online err: " + e);
                    }
                }, { iconURL: ICON_GLOBE });
            }
        }

        addSep();

        // ---- Library navigation --------------------------------------------
        if (!opts.skipShowInLibrary) {
            // Zotero's own "Show in Library" (general-show-in-library, a value in 9.0, 10 and 11).
            append({ zotero: wvZoteroText("general-show-in-library") }, () => this._navigateToItem(item, mainWin()),
                { iconURL: ICON_LIBRARY });
        }

        addSep();

        // ---- Copy links + Add Related (one group, separator above) ---------
        // The links glyph marks the copy-link entries ("copy a zotero://
        // URI for this item"); Zotero's two-link chain below means "related
        // items". "Copy zotero://open Link" is only added when an
        // open link applies (this item is a file attachment, has a best
        // attachment, or — for an annotation — its parent attachment is
        // openable).
        append("weavero-menu-related-copy-select-link",
            () => this._copyItemLinks([item], "select"),
            { iconURL: WV_LINK_MENU_ICON });
        if (this._buildOpenLink(item)) {
            append({ id: "weavero-menu-related-copy-open-link", args: { target: this._wvOpenLinkTarget([item]) } },
                () => this._copyItemLinks([item], "open"),
                { iconURL: WV_LINK_MENU_ICON });
        }
        // "Add Related…" — opens Zotero's select-items dialog and adds
        // the chosen items as `dc:relation` peers of this one. Chain icon
        // for visual consistency with the rest of the related-item
        // affordances (items-list `.wv-tree-rel-icon`, sidebar
        // `.wv-btn-relations`, PDF reader marker badge).
        append("weavero-menu-related-add-related", () => {
            try { this._addRelatedItemDialog([item], win); }
            catch (e) {
                Zotero.debug("[Weavero] add-related err: " + e);
            }
        }, { iconURL: ICON_LINK, lockedTip: wvItemsLockedTip([item]) });
        // "Remove Relation" — only when the menu was opened from a context
        // that knows the OTHER side of the relation (the relations popup
        // row passes its annotation as opts.sourceItem). GitHub issue #9.
        if (opts.sourceItem && opts.sourceItem.id !== item.id) {
            append("weavero-menu-related-remove-relation", () => {
                try {
                    (this as any)._removeRelatedItem(opts.sourceItem, item, win)
                        .then((done) => {
                            if (!done) return;   // said, and the row stays
                            try {
                                if (typeof opts.onRelationRemoved === "function") {
                                    opts.onRelationRemoved();
                                }
                            } catch (e) {}
                        })
                        .catch((e) => Zotero.debug("[Weavero] remove-related err: " + e));
                } catch (e) {}
            }, { iconURL: ICON_LINK, lockedTip: wvItemsLockedTip([opts.sourceItem, item]) });
        }

        // Typed relations (relations.ts): Confirm / Reject a guessed type, Set Type,
        // Remove Type -- only on a row of an item pane's Related section, which
        // passes the section's item as opts.trOwn.
        if (opts.trOwn) {
            try { (this as unknown as { _wvTrRowMenu(p: Element, own: unknown, rel: unknown): void })._wvTrRowMenu(popup, opts.trOwn, item); }
            catch (e) { Zotero.debug("[Weavero] relations row menu err: " + (e instanceof Error ? e.message : "?")); }
        }

        popupset.appendChild(popup);
        // Its own close only: Set Type's (a submenu's) bubbles here too, and took the whole menu away.
        popup.addEventListener("popuphidden", (e: Event) => {
            if (e.target === popup) { try { popup.remove(); } catch (er) {} }
        });
        try { (popup as any).openPopupAtScreen(screenX, screenY, true); }
        catch (e) {
            Zotero.debug("[Weavero] rel-ctx open err: " + e);
            try { popup.remove(); } catch (e2) {}
        }
    }

    /** Open an annotation directly in the reader at its source location.
     *  Mirrors the `zotero://open?annotation=…` URL-handler path: the
     *  attachment that owns the annotation is what `Zotero.Reader.open`
     *  takes as `itemID`; the annotation's key is passed as
     *  `annotationID` in the location dict so the reader scrolls to
     *  and selects it on open. If the reader for that attachment is
     *  already open in a tab, Zotero re-uses it.
     *
     *  Returns true on success so callers can fall back to
     *  `_navigateToItem` (library-pane selection) when this isn't an
     *  annotation, has no parent, or the open call rejects. */
    async _openAnnotationInReader(ann) {
        if (!ann || !ann.isAnnotation || !ann.isAnnotation()) return false;
        try {
            const parentID = ann.parentItemID;
            if (!parentID) return false;
            const r = wvOpenedInstance(await Zotero.Reader.open(parentID, { annotationID: ann.key } as any));
            // The window that shows it: over a PDF in its own window (Zotero 10) the library came in front (2026-12-31).
            // None handed back: an unloaded tab of the main window was selected.
            try { ((r && r._window) || Zotero.getMainWindow()).focus(); } catch (e) {}
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _openAnnotationInReader err: " + e);
            return false;
        }
    }

    /** Open `item` in a window of its own, Zotero's own Shift rule
     *  (zoteroPane.js viewItems): a note in a note window, an annotation in a
     *  reader window at itself, a file attachment in a reader window, a
     *  regular item as its best attachment. That is Zotero 9/10; on Zotero 11
     *  the same calls open a main window holding only that reader or note tab
     *  -- or, for a note already open in a tab of any window, select and focus
     *  that tab instead (xpcom/data/notes.js open). A file open in a tab of
     *  `host` gets a window all the same (open-state.ts _wvOpenOtherWindow).
     *  False when nothing opens in a window (a regular item
     *  without a readable file): the caller falls back to its plain action.
     *  MJT 2026-10-26, Backlinks rows and the count popups: Shift+click or a
     *  middle click. */
    async _wvOpenItemInNewWindow(item: any, host?: Window | null): Promise<boolean> {
        try {
            if (!item) return false;
            if (item.isNote && item.isNote()) {
                const zp = Zotero.getMainWindow() && Zotero.getMainWindow().ZoteroPane;
                if (!zp) return false;
                await zp.openNote(item.id, { openInWindow: true });
                return true;
            }
            if (item.isAnnotation && item.isAnnotation()) {
                if (!item.parentItemID) return false;
                const reader = await (this as unknown as WvOpenWindows)._wvOpenReaderWindow(host || null, item.parentItemID, { annotationID: item.key });
                await this._wvReaderSelectOnly(reader || this._wvReaderWindowFor(item.parentItemID), item.key);
                return true;
            }
            let att: any = item;
            if (item.isRegularItem && item.isRegularItem()) att = await item.getBestAttachment();
            if (att && att.isAttachment && att.isAttachment() && att.attachmentReaderType) {
                await (this as unknown as WvOpenWindows)._wvOpenReaderWindow(host || null, att.id);
                return true;
            }
        } catch (e) { Zotero.debug("[Weavero] open in new window err: " + e); }
        return false;
    }

    /** The reader WINDOW showing attachment `itemID`, if one is open. */
    _wvReaderWindowFor(itemID: number): any {
        try {
            const main = Zotero.getMainWindow();
            return (Zotero.Reader._readers || []).find((r: any) => r.itemID === itemID && r._window && r._window !== main) || null;
        } catch (e) { return null; }
    }

    // ─────────────────────────────────────────────────────────────────────
    // WV-TEMP-REG39 (upstream register #39, 2026-10-27). The reader's
    // setSelectedAnnotations reads its KeyboardManager's LIVE Shift state
    // when nothing but a navigation triggers it, and a Shift it sees with a
    // selection already there means "extend the range". A Shift+click on a
    // Backlinks / Links row opens or re-targets a reader window while the
    // key is still down: the window's keyboard manager learns the held Shift
    // from the key's typematic keydown once it has focus, and the navigation
    // to the annotation then selected everything between the window's
    // previous selection and it (MJT 2026-10-27: six annotations selected
    // "in the separate window"). After the open: select exactly the one,
    // through an event that carries no modifier, which the reader honours
    // over its keyboard state. RETIRE when a navigate() ignores the live
    // modifiers (register #39).
    // ─────────────────────────────────────────────────────────────────────
    async _wvReaderSelectOnly(reader: any, key: string): Promise<void> {
        try {
            if (!reader || !key) return;
            try { await reader._initPromise; } catch (e) {}
            let ir: any = null;
            for (let i = 0; i < 40; i++) {
                ir = reader._internalReader;
                if (ir && ir._state && ir._state.annotations && ir._state.annotations.length && typeof ir.setSelectedAnnotations === "function") break;
                await new Promise((r) => setTimeout(r, 100));
            }
            if (!ir || !reader._iframeWindow) return;
            try { if (ir._keyboardManager) { ir._keyboardManager.shift = false; ir._keyboardManager.mod = false; } } catch (e) {}
            const iw = reader._iframeWindow;
            ir.setSelectedAnnotations(wvCloneFor([key], iw), false, wvCloneFor({ shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, button: 0 }, iw));
        } catch (e) { Zotero.debug("[Weavero] reader select-only err: " + e); }
    }
}

const _annDescriptors = Object.getOwnPropertyDescriptors(_AnnotationMixin.prototype);
delete (_annDescriptors as any).constructor;
export const annotationMethods = _annDescriptors;
