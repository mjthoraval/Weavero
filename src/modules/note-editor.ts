// Module: in-note-editor link rendering, editing, and deletion.
//
// Zotero's note editor is a ProseMirror instance running inside
// an iframe (`<note-editor>`). This module:
// - Detects mounted editors and attaches a per-editor observer
//   that re-marks anchor elements as content changes.
// - Injects per-editor CSS so links render with the same colour
//   buckets used everywhere else (http blue / zotero orange /
//   app purple).
// - Right-clicks on rendered link anchors open a small popup
//   with Edit / Open / Copy / Unlink — the editing actions
//   round-trip through the ProseMirror transaction API to
//   preserve undo, structure, and link-mark continuity.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via
// defineProperties.

import type { EditorView } from "prosemirror-view";
import { URL_SCHEMES } from "./url";
import { wvWhenWindowLoaded, wvHtmlEl } from "../lib/dom";
import { wvOutsideClick } from "../lib/dismiss";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvMainWins } from "../lib/windows";
import { wvCloneFor } from "../lib/xray";
import { wvLinkVars } from "../lib/links";
import { wvLinkSpot, wvLinkSpotAt, wvLinkTr, type WvLinkSpot } from "../lib/note-link-edit";
import { wvL10n, wvStr } from "../lib/l10n";
import { wvMenuSeparator } from "../lib/menu";
import { wvItemsLock } from "../lib/unsaved";
import type { NoteEditorEl } from "./note-cite";
import { wvTabSessionErrText } from "../lib/tab-session";
import { wvSleep } from "../lib/timers";

/** The Edit Link panel's width: 380 px, less where the note's pane is narrower. */
const PANEL_W = "min(380px, 100% - 16px)";

/** The window note page `idoc` is in, for what Weavero opens over it: a main window, or a note's own. Never Zotero's
 *  current one: on Zotero 11 that passes over a window without a library, or whose library was not shown yet, and a menu
 *  of a minimized window does not open. Guard: test/note-other-window.spec.js. */
function wvNoteChromeWin(idoc: { defaultView?: { browsingContext?: { topChromeWindow?: Window | null } | null } | null } | null | undefined): Window | null {
    try {
        const w = idoc && idoc.defaultView && idoc.defaultView.browsingContext && idoc.defaultView.browsingContext.topChromeWindow;
        if (w && !w.closed && w.document) return w;
    } catch (e) {}   // ignored: a window that closes
    return Zotero.getMainWindow();
}

class _NoteEditorMixin {
    [k: string]: any;

    /** Render URLs / markdown in items-tree note rows. Each
     *  `<note-row>` (read-only custom element) has a `.note-content`
     *  div populated by upstream via `textContent = note.body`. We
     *  reuse `_markTextLinks(.., {mode:"tree"})` — same path the
     *  note-annotation rows already use. */
    _processNoteRows(doc) {
        if (!this._getEnableNotesPane()) return;
        // No doc → sweep EVERY main window (not just the focused one).
        if (!doc) {
            try {
                const mains = wvMainWins();
                for (const w of mains) { if (w && w.document) this._processNoteRows(w.document); }
            } catch (e) {}
            return;
        }
        // `.note-content` (the note body) is `hidden`/empty in the compact
        // list for most rows -- the VISIBLE text is `.parent-title` (standalone
        // note's first line, or the parent item's title) and `.note-title`.
        // Mark URLs in all three so bare links in the visible row become
        // clickable. Titles use linksOnly so a bibliographic title with `*`/`_`
        // isn't markdown-stripped; the body keeps full markdown rendering.
        const bodies = doc.querySelectorAll("note-row .note-content");
        const titles = doc.querySelectorAll("note-row .parent-title, note-row .note-title");
        this._dbg("[Weavero] _processNoteRows: " + bodies.length + " body(s), "
            + titles.length + " title(s)");
        for (const el of bodies) {
            try { this._markTextLinks(el, { mode: "tree" }); }
            catch (e) { Zotero.debug("[Weavero] note-row body render: " + e); }
        }
        for (const el of titles) {
            try { this._markTextLinks(el, { mode: "tree", linksOnly: true }); }
            catch (e) { Zotero.debug("[Weavero] note-row title render: " + e); }
        }
    }

    /** Render URLs / markdown in the right-pane Notes section
     *  (`<notes-box>` listing child notes for a parent item). Each
     *  row's `.label` span holds the note's first-line excerpt. */
    _processNotesBoxes(doc) {
        if (!this._getEnableNotesPane()) return;
        // No doc → sweep EVERY main window (not just the focused one).
        if (!doc) {
            try {
                const mains = wvMainWins();
                for (const w of mains) { if (w && w.document) this._processNotesBoxes(w.document); }
            } catch (e) {}
            return;
        }
        const labels = doc.querySelectorAll("notes-box .body .row .label");
        this._dbg("[Weavero] _processNotesBoxes: " + labels.length + " label(s)");
        for (const el of labels) {
            try { this._markTextLinks(el, { mode: "tree" }); }
            catch (e) { Zotero.debug("[Weavero] notes-box render: " + e); }
        }
    }

    /** Build the CSS rules that colour `<a>` elements in the note
     *  editor's iframe doc by URL scheme. Uses ATTRIBUTE-PREFIX
     *  selectors (`a[href^="..."]`) — pure CSS, zero DOM mutation,
     *  so we don't fight the rich-text editor's reconciliation
     *  (which was causing the entire note to blink as the editor
     *  re-applied its own DOM, our observer re-tagged anchors, and
     *  the editor re-applied again, ad infinitum).
     *
     *  `zotero://` is gated by the "Zotero links" toggle
     *  (`enableZoteroLinks`) and `http(s)://` by the "URLs" toggle
     *  (`enableInlineUrls`); app-link rules need the master
     *  `enableAppLinks` AND the per-scheme tickbox. */
    _buildNoteEditorCSS() {
        const rules = [
            // Light/dark variants via `prefers-color-scheme` — the
            // note editor iframe doesn't carry our `wv-ui-dark`
            // class, so we drive themed link colours from the OS
            // colour scheme instead. Same hex values as the rest
            // of Weavero's surfaces (PLUGIN_CSS / reader CSS).
            ":root { " + wvLinkVars("light") + " }",
            "@media (prefers-color-scheme: dark) { :root { " + wvLinkVars("dark") + " } }",
            // Hide the note editor's built-in link popup in BOTH
            // modes. View mode (URL + Edit/Unlink buttons) is
            // replaced by Weavero's hover tooltip + right-click
            // menu. Edit mode (`<input>` for URL) is replaced by
            // Weavero's two-field Edit Link panel — a popup-mount
            // observer in `_setupNoteEditorObserver` watches for
            // the popup appearing in edit mode (triggered by
            // Ctrl-K, the toolbar's "Insert link" button, or the
            // Edit button — though the last is unreachable now)
            // and routes through `_takeOverEditorLinkPopup`.
            "body:not(.wv-note-native-link) .popup.link-popup { display: none !important; }",
            // Hand cursor over any `<a href>` — matches the PDF
            // reader's clickable-link cursor. The note editor
            // doesn't set a pointer cursor on anchors by default
            // (its default styling assumes anchors are edited as
            // text); since we take over the click ourselves, we
            // need to advertise that the link is clickable.
            "a[href] { cursor: pointer !important; }",
            // Bare URLs linkified by the injected decoration plugin render as
            // `<span class="wv-note-linkified wv-link-*" data-wv-href="…">`
            // (display-only overlay; the note text is unchanged).
            ".wv-note-linkified { cursor: pointer !important; text-decoration: underline; }",
            ".wv-note-linkified.wv-link-zotero { color: var(--wv-link-zotero) !important; }",
            ".wv-note-linkified.wv-link-http { color: var(--wv-link-http) !important; }",
            ".wv-note-linkified.wv-link-app { color: var(--wv-link-app) !important; }",
            // Heading folding (note-nav.ts; the decorations come from the
            // injected bundle). Hiding lives ONLY here, so removing this
            // sheet (disable, Editor switch off) brings every folded block
            // back. Zotero's drag handle fills the 30px gutter (drag.js:
            // padding - 22), so folding widens it by 16px for the arrow.
            "body.wv-fold-on .primary-editor { padding-inline-start: calc(var(--editor-padding-inline, 30px) + 16px) !important; }",
            ".wv-fold-hidden { display: none !important; }",
            // The arrow hugs Zotero's grab handle (MJT 2026-11-09, "Does the
            // horizontal gap need to be so large?"). The handle is a 24px box
            // whose dots start 8px in (_core.scss .drag-handle svg: circles
            // at x 9 and 14, r 1); drag.js puts it 26px left of a top-level
            // block. The arrow's 14px box starts 6px left of the handle, so
            // its 8px chevron (centred) ends 3px before the dots, and the box
            // covers the handle's empty left strip -- drawn ABOVE the handle
            // (z-index 100 over its 99): a press there folds, the dots still
            // grab, and no strip between the two belongs to neither.
            ".wv-fold-toggle { position: absolute; inset-inline-start: -32px; z-index: 100;"
                + " top: 0; width: 14px; height: 1.25em; display: flex; align-items: center; justify-content: center;"
                + " cursor: pointer; opacity: 0; color: var(--fill-secondary, #888); -moz-user-select: none; user-select: none; }",
            // Zotero's tree twisty (_virtualized-table.scss .twisty): the
            // chevron points down when open, turned -90deg when folded.
            ".wv-fold-toggle svg { width: 8px; height: 8px; fill: currentColor; transition: transform .125s ease; }",
            ".wv-fold-folded .wv-fold-toggle svg { transform: rotate(-90deg); }",
            ".wv-fold-folded:dir(rtl) .wv-fold-toggle svg { transform: rotate(90deg); }",
            ".wv-fold-h:hover .wv-fold-toggle, .wv-fold-folded .wv-fold-toggle { opacity: 1; }",
            ".wv-fold-toggle:hover { color: var(--fill-primary, #333); }",
            ".wv-fold-folded::after { content: ' …'; opacity: .45; }",
            // List folding (2026-11-09): the arrow sits on the item's first
            // line against ZOTERO'S GRAB HANDLE, as the heading arrows do (MJT
            // 2026-11-09). note-editor drag.js puts an LI's handle at the
            // item's left - 4 - 22 - 22 = -48px; the arrow's box starts 6px
            // left of it, as above: -54px. li is position: relative, so the
            // arrow is placed against the item. A top-level item stands
            // 30 + 16 (gutter) + 2rem from the editor's edge: 54px fits.
            // Zotero also gives every li an invisible 100px box left of its
            // first line (_core.scss li:after, margin-left -100px, 1.5em
            // tall: what the pointer hits in the gutter, so drag.js finds the
            // item); as an ::after it would paint over the arrow, which the
            // z-index above also clears.
            ".wv-fold-li > .wv-fold-toggle { inset-inline-start: -54px; height: 1.5em; }",
            // Shown while the pointer is anywhere on the item -- its gutter
            // box included, as a heading's arrow stays lit across its gutter
            // -- but only for the innermost item hovered: a parent's arrow
            // stays out while a sub-item is under the pointer.
            "li:hover:not(:has(li:hover)) > .wv-fold-li > .wv-fold-toggle { opacity: 1; }",
            // The pointer on the block's grab handle (note-nav.ts
            // _wvNnHandleHover marks the arrow): headings and list items.
            ".wv-fold-toggle[data-wv-lit] { opacity: 1; }",
            // WV-TEMP-DRAGHANDLE (2026-11-09, MJT "In narrow windows, cannot
            // click the arrow to fold"). Zotero's grab handle sits where
            // drag.js computes it (--drag-handle-default-inline-offset) plus
            // --drag-handle-max-width-inline-offset, which _core.scss defines
            // for the "comfortable" view only. In the "wide" view (the item
            // pane, note windows, a narrow editor) the sum is an invalid
            // var(), `left` falls back to 0, and EVERY handle sits at the
            // editor's left edge, over the fold arrows and above them
            // (z-index 99), so a press on an arrow grabs the block instead.
            // Defining the term as 0 there puts each handle where drag.js
            // means it to be, next to its block, as in a note tab. Only while
            // the arrows are on; never in the comfortable view, whose own
            // value centres the handle. Retire when Zotero defines the term
            // for every view (work/zotero-upstream-bugs.md).
            ":root:not([contentViewMode=\"comfortable\"]) body.wv-fold-on .drag-handle { --drag-handle-max-width-inline-offset: 0px; }",
            // The note outline lies over the page's left edge, below the
            // toolbar (note-nav.ts OUTLINE_CSS): what sits under the toolbar
            // (find bar, notice, the editor) moves right by its width.
            "body.wv-nn-outline-open .editor > :not(.toolbar) { margin-inline-start: var(--wv-nn-outline-w, 200px) !important; }",
            // The outline replaces Better Notes' left pane (note-nav.ts
            // _wvNnMarkDoc), so its toggle goes too, past the inline display
            // it sets; and Toggle Outline stays at the toolbar's left end
            // whatever lands in `.start` after it: Better Notes prepends its
            // buttons (MJT 2026-11-04), and moving ours back would fight it.
            "body.wv-nn-outline-on .toolbar .bn-toggle-left-pane { display: none !important; }",
            ".toolbar .start .wv-nn-outline-toggle { order: -1; }",
            // A heading reached from the outline or a heading link (note-nav.ts;
            // the injected bundle's inline decoration over the heading TEXT):
            // the reader outline's flash -- selection blue multiplied onto the
            // text (reader-panels.ts _wvDomHighlightRange, #B9DBFF), held 2 s,
            // faded in .3 s. On a dark note, multiply would vanish: the
            // annotation selection colour #71ADFD at 45%, plain.
            "@keyframes wv-nn-flash-light { 0%, 87% { background-color: #B9DBFF; } 100% { background-color: transparent; } }",
            "@keyframes wv-nn-flash-dark { 0%, 87% { background-color: rgba(113, 173, 253, .45); } 100% { background-color: transparent; } }",
            ".wv-nn-flash { animation: wv-nn-flash-light 2.3s ease-out forwards; mix-blend-mode: multiply; border-radius: 2px; }",
            "@media (prefers-color-scheme: dark) { .wv-nn-flash { animation-name: wv-nn-flash-dark; mix-blend-mode: normal; } }",
        ];
        const prefOn = (name) => {
            try { const v = Zotero.Prefs.get("weavero." + name); return v === undefined ? true : !!v; }
            catch (e) { return true; }
        };
        // zotero:// — only when the "Zotero links" toggle (enableZoteroLinks) is on.
        if (prefOn("enableZoteroLinks")) {
            rules.push("a[href^=\"zotero://\"] { color: var(--wv-link-zotero) !important; }");
        }
        // http(s):// — only when the "URLs" toggle (enableInlineUrls) is on.
        if (prefOn("enableInlineUrls")) {
            rules.push("a[href^=\"http://\"], a[href^=\"https://\"]"
                + " { color: var(--wv-link-http) !important; }");
        }
        let appLinksOn = false;
        try { appLinksOn = !!Zotero.Prefs.get("weavero.enableAppLinks"); }
        catch (e) {}
        if (appLinksOn) {
            const prefixes: string[] = [];
            for (const def of URL_SCHEMES) {
                let on = false;
                try { on = !!Zotero.Prefs.get("weavero." + def.pref); }
                catch (e) {}
                if (!on) continue;
                prefixes.push("a[href^=\"" + def.name + def.sep + "\"]");
            }
            if (prefixes.length) {
                rules.push(prefixes.join(", ")
                    + " { color: var(--wv-link-app) !important; }");
            }
        }
        return rules.join("\n");
    }

    /** Inject (or refresh) our colour stylesheet inside the note
     *  editor's iframe doc. Replaces any prior version of the
     *  stylesheet so toggling `enableAppLinks` or a scheme tick
     *  flips colours immediately on the next call. */
    _ensureNoteEditorStyles(idoc) {
        if ((this as any)._wvDestroyed) return;   // torn down — never re-inject
        if (!idoc) return;
        let s = idoc.getElementById("weavero-note-editor-styles");
        if (!s) {
            s = idoc.createElement("style");
            s.id = "weavero-note-editor-styles";
            try { (idoc.head || idoc.documentElement).appendChild(s); }
            catch (e) { return; }
        }
        const css = this._buildNoteEditorCSS();
        if (s.textContent !== css) s.textContent = css;
    }

    /** Whether Weavero should take over a note link with this href — i.e. swallow
     *  the click, show the hover tooltip, take the right-click menu, and suppress
     *  the editor's native popup. Gated by the same "Show:" toggles as the link
     *  colouring: zotero:// → enableZoteroLinks, http(s):// → enableInlineUrls,
     *  app schemes → enableAppLinks + the per-scheme tickbox. When a scheme's
     *  toggle is OFF, Weavero steps aside and the native popup-then-click works.
     *  A scheme Weavero does not know is never taken over: Zotero's own popup
     *  shows it first, as it would without Weavero (security review
     *  2026-11-22: a single click opened it). */
    _noteTakeoverForHref(href) {
        try {
            const h = String(href || "").trim();
            if (!h) return true;
            const on = (name) => {
                try { const v = Zotero.Prefs.get("weavero." + name); return v === undefined ? true : !!v; }
                catch (e) { return true; }
            };
            if (/^zotero:\/\//i.test(h)) return on("enableZoteroLinks");
            if (/^https?:\/\//i.test(h) || /^www\./i.test(h)) return on("enableInlineUrls");
            for (const def of URL_SCHEMES) {
                if (h.toLowerCase().startsWith((def.name + def.sep).toLowerCase())) {
                    return on("enableAppLinks") && on(def.pref);
                }
            }
            return false;
        } catch (e) { return false; }
    }

    /** Per-`<note-editor>` setup. CSS-only approach — we inject our
     *  scheme-color stylesheet into the iframe doc once on load, and
     *  re-inject (rebuild the rules) whenever the user toggles
     *  enableAppLinks or any individual scheme. NO MutationObserver
     *  on the editor's body: prior version used one to re-tag `<a>`
     *  classes on mutation, which fought the rich-text editor's
     *  reconciliation and produced an infinite blink-loop. CSS
     *  attribute-prefix selectors (`a[href^="..."]`) need no
     *  per-mutation work at all. */
    /** Inject the bundled ProseMirror decoration-plugin script into the note
     *  editor iframe (PAGE compartment) so bare URLs render clickable without
     *  editing the note. `Decoration` can't be built from chrome (Xray), so we
     *  run a version-matched bundle (note-editor-inject.js) in the iframe's
     *  own compartment (`_wvNoteInjectLoad`: no eval, the note-editor CSP of
     *  Zotero 10.0.10 and 11.0-beta.8 refuses it). The script is
     *  idempotent per view. Colour + click are handled Weavero-side (CSS on
     *  `.wv-note-linkified`, click on `[data-wv-href]`). */
    async _wvInstallNoteLinkify(iframe) {
        if ((this as any)._wvDestroyed) return;
        // FIRST, before the fetch and before any attempt: an editor with no
        // note in it can never install. Zotero keeps <note-editor> elements
        // mounted and empty in the item pane and every reader context pane,
        // and each attempt evaluates the 342KB inject bundle in the page
        // compartment (~80ms). Measured 2026-08-22: 125 calls, ~10s total,
        // on editors that had nothing to decorate. The per-iframe load
        // observer calls us again when a note actually arrives.
        try {
            const host0 = iframe && iframe.closest ? iframe.closest("note-editor") : null;
            if (host0 && !host0.item) return;
        } catch (_) {}
        try {
            if (!(this as any)._wvNoteInjectCode) {
                const root = String((this as any)._rootURI || "");
                if (!root) return;
                const resp = await fetch(root + "note-editor-inject.js");
                (this as any)._wvNoteInjectCode = await resp.text();
                // The bundle's own INJECT_V, read out of the built text so
                // chrome and page can never disagree by a forgotten hand
                // bump (the gate below used to hardcode `>= 4`, which would
                // have kept v5's issue-#37 fix out of every open editor).
                // 0 when unparseable -> the gate falls back to re-eval,
                // which is always correct, just not free.
                const m = /INJECT_V\s*=\s*(\d+)/.exec((this as any)._wvNoteInjectCode)
                    || /__wvNoteInjectV\s*=\s*(\d+)/.exec((this as any)._wvNoteInjectCode);
                (this as any)._wvNoteInjectCodeV = m ? Number(m[1]) : 0;
            }
            // Liveness gate after the await: a reload mid-fetch would have a
            // DEAD instance inject its (older) bundle (issue #27 bug class).
            if (!(this as any)._wvLive()) return;
            const iwin = iframe && iframe.contentWindow;
            if (!iwin) return;
            // One attempt = (inject if needed) + install. Cheap when already
            // injected: just re-calls the page-side installer, which is
            // idempotent via the plugin-spec marker. A transient
            // "err: …editorView is undefined" during updateState actually
            // LANDS the plugin (verified live); the next call then returns
            // "already", so errors self-heal on any later attempt.
            let relit = false;   // the links were off, not painted again yet
            const attempt = (): string => {
                try {
                    const wj = (iwin as any).wrappedJSObject;
                    // No note shown in the page yet -- on Zotero 11 the iframe even
                    // holds an empty page (about:blank) until its first note: the
                    // bundle would find no view, and its 370 KB ran for nothing, some
                    // 24 ms on the main thread WHILE Zotero loads the note page, which
                    // came that much later (2026-12-22: 197 ms against 172, medians of
                    // 10, 11.0-beta.10). The bundle itself says "no-view" without this
                    // object; said here, the wait below goes on the same.
                    // Guard: test/note-inject-blank.spec.js.
                    if (!wj || !wj._currentEditorInstance) return "no-view";
                    // Always push the current pref-gated URL_REGEX source + the
                    // master enable flag before (re)installing so the editor
                    // honours the live "Show:" toggles and the "Editor" toggle,
                    // exactly like every other surface.
                    try {
                        if (wj) {
                            wj.__wvLinkifyRegexSrc = String((this as any).URL_REGEX.source);
                            const on = !!this._getEnableNotes();
                            if (on && wj.__wvLinkifyEnabled === false) relit = true;
                            wj.__wvLinkifyEnabled = on;
                        }
                    } catch (e) {}
                    // The addresses this note keeps as plain text (plain-addrs.ts).
                    try { this._wvPaPush(iframe); } catch (e) {}
                    try { this._wvNnSetFlags(iframe); } catch (e) {}
                    // Re-eval the bundle when the page carries an OLDER inject
                    // script (plugin was updated while the editor stayed open)
                    // -- the page-side installer dedups, so re-eval is safe.
                    const pageV = wj && Number(wj.__wvNoteInjectV || 0);
                    const codeV = Number((this as any)._wvNoteInjectCodeV || 0) || Infinity;
                    if (wj && typeof wj.__wvInstallNoteLinkify === "function" && pageV >= codeV) {
                        const r = String(wj.__wvInstallNoteLinkify());
                        // Repaint after a fresh install so decorations appear
                        // immediately (not only on the next edit). Also when the
                        // links were off: the instance before switched them off as
                        // it ended (_stripNotes), and a note open during a reload or
                        // an update showed none until its next edit (2026-12-26,
                        // test/zz-reload-note-open.spec.js).
                        if ((r === "installed" || (r === "already" && relit)) && typeof wj.__wvRedecorateNotes === "function") {
                            relit = false;
                            try { wj.__wvRedecorateNotes(); } catch (e) {}
                        }
                        // Repair dead plugin views (the upstream missing-destroy
                        // bug, armed when Better Notes injects too) -- cheap
                        // no-op when healthy, so safe on every sweep.
                        try {
                            if (typeof wj.__wvHealNotePluginViews === "function") {
                                const h = String(wj.__wvHealNotePluginViews());
                                if (h.indexOf("healed") === 0 || h.indexOf("heal-err") === 0) {
                                    this._dbg("[Weavero] note plugin-view heal: " + h);
                                }
                            }
                        } catch (e) {}
                        return r;
                    }
                    return this._wvNoteInjectLoad(iwin);
                } catch (e: any) { return "chrome-err: " + (e && e.message); }
            };
            // The outline and the folds read the page's heading code, which
            // this install brings, and the page speaks only of edits and
            // folds: a first render ahead of the install stayed empty until
            // the note was edited. The bundle's first fetch makes that the
            // first note after every start (a reader window's note tab,
            // test/note-reader-window-wire.spec.js, 2026-11-04). Render again
            // when the code lands, on "already" too (a first install often
            // lands on a transient "err", the next call saying "already"),
            // and once per editor view, not on every sweep: a note loaded
            // into the same iframe gets a new view, and the panel of the note
            // before it would stay (note-outline.spec.js, a bare note in the
            // item pane). The page's fold tag names the view.
            const landed = (r: string) => {
                if (r !== "installed" && r !== "already") return;
                try {
                    const idoc: any = iframe.contentDocument;
                    const wj: any = iframe.contentWindow && iframe.contentWindow.wrappedJSObject;
                    const tag = wj && typeof wj.__wvFoldViewTag === "function" ? String(wj.__wvFoldViewTag() || "") : "";
                    // The instance is part of the mark: the page outlives a reload of
                    // Weavero, and the mark of the instance before held this draw
                    // back, which left the new one a single draw (notepanel141).
                    const mark = tag + "|" + this._wvWireTag();
                    if (!idoc || !tag || idoc._wvNnCodeLanded === mark) return;
                    idoc._wvNnCodeLanded = mark;
                    const ne = iframe.closest("note-editor");
                    // After the store is read, as the wiring's own draw: whether the
                    // outline starts open is kept there.
                    if (ne) {
                        this._wvNvLoad().catch(() => {}).then(() => {
                            if (iframe.contentDocument === idoc) this._wvNnSync(ne, iframe, "init");
                        });
                    }
                    // The view is there before the page's toolbar (React draws it in
                    // a task of its own), which holds the outline's button: drawn
                    // again once it comes, or the button stayed away until the next
                    // edit (2026-12-23). An editor without a toolbar: 10 s, then no more.
                    if (ne && !idoc.querySelector(".toolbar .start")) this._wvNnToolbarLate(ne, iframe, idoc).catch(() => {});
                } catch (_) {}
            };
            const first = attempt();
            this._dbg("[Weavero] note linkify inject: " + first);
            if (first === "installed" || first === "already") { landed(first); return; }
            // The editor's view is created asynchronously WHEN A NOTE LOADS
            // into this editor -- possibly long after the iframe doc loaded
            // (wireUp time). Timers inside the page compartment never fire
            // (verified live), so retry from chrome. This loop covers the
            // load-lag; the per-sweep call in _processNoteEditors covers
            // notes opened much later into a pre-created editor.
            // ONE poller per iframe. The loop below waits up to 15 x 700ms,
            // and nothing used to stop a second call starting its own loop on
            // the same editor -- so every sweep and every tab switch during a
            // load spawned another. Switching tabs while a window reloads
            // stacked 41 concurrent pollers, the slowest running 29s, and
            // blocked the main thread for 12s: closing and reopening a PDF
            // appeared to hang Zotero (MJT, 2026-08-22). The cheap attempt()
            // above still runs on every call, so a later caller that finds the
            // editor ready still installs immediately -- only the WAITING is
            // deduplicated.
            // Never poll an editor with NO note in it. Zotero keeps
            // <note-editor> elements mounted and empty in the item pane and in
            // every reader's context pane -- measured 2026-08-22: all five in
            // a normal window were empty, four of them invisible. The loop
            // below can never succeed there, so each sweep spent 15 x 700ms
            // per empty editor for nothing, and reopening a PDF (which rebuilds
            // those panes) stalled the main thread. The per-iframe load
            // observer calls us again when a note actually arrives, which is
            // the only moment the install can work.
            if ((iframe as any)._wvLinkifyPolling) return;
            (iframe as any)._wvLinkifyPolling = true;
            try {
            for (let i = 0; i < 15; i++) {
                await (Zotero as any).Promise.delay(700);
                if ((this as any)._wvDestroyed) return;
                const r = attempt();
                if (r === "installed" || r === "already") {
                    this._dbg("[Weavero] note linkify installed (attempt " + (i + 2) + "): " + r);
                    landed(r);
                    return;
                }
                // The window went away, or neither loader could run the
                // bundle. Said once per reason: until 2026-12-04 this stop
                // was silent, and every page-side note feature was off on
                // 11.0-beta.8 with nothing in the debug output.
                if (r.indexOf("chrome-err") === 0) { this._wvNoteInjectStopLog(r); return; }
            }
            } finally { try { (iframe as any)._wvLinkifyPolling = false; } catch (_) {} }
        } catch (e) {
            this._dbg("[Weavero] _wvInstallNoteLinkify err: " + e);
        }
    }

    /** Draw the outline and its button again when the page's toolbar comes. */
    async _wvNnToolbarLate(ne: Element, iframe: HTMLIFrameElement, idoc: Document): Promise<void> {
        for (let i = 0; i < 100; i++) {
            await wvSleep(100);
            if (this._wvDestroyed || !ne.isConnected || iframe.contentDocument !== idoc) return;
            if (idoc.querySelector(".toolbar .start")) { this._wvNnSync(ne, iframe, "init"); return; }
        }
    }

    /** Run the inject bundle in the note-editor page's own realm; what the
     *  loader returns, as a string ("undefined" for this bundle with either
     *  loader: the install itself is the next attempt's, which finds
     *  `__wvInstallNoteLinkify` defined). Zotero 11.0-beta.8 gives editor.html a
     *  Content-Security-Policy without 'unsafe-eval' (note-editor a17b7c5,
     *  zotero 1c1c07c0b; Zotero's own eval there became a wrappedJSObject
     *  call), and so does Zotero 10.0.10, stable (note-editor 2a79d175, its
     *  cherry-pick), and the page refuses an eval() even when chrome calls it
     *  through the waived window: every page-side note feature (folds, the
     *  outline, heading links, bare-URL links, link to citation) was off on
     *  beta.8 (linux-a gate mt164, 2026-12-04) and on 10.0.10. loadSubScript
     *  into the waived window compiles the file in the page's realm with no
     *  eval for the CSP to refuse, its globals land on the page's window as
     *  eval's did, and it runs on Zotero 10 too (spike nedcsp, 2026-12-04, on
     *  10.0.8 and 11.0-beta.8; on beta.8 the page's eval and Function are
     *  refused by the CSP, a data: URL subscript throws and a script element
     *  never runs; a Sandbox with the page as prototype runs on both, but in a
     *  realm of its own, not the page's). The eval stays as the fallback
     *  where the subscript load throws: Zotero 10 up to 10.0.9 and 11 up to
     *  beta.7 have no CSP on the page. `_wvNoteInjectVia` says which one ran.
     *  Guard: test/note-editor-csp.spec.js. */
    _wvNoteInjectLoad(iwin) {
        const Cu = Components.utils;
        const page = Cu.waiveXrays(iwin);
        let subErr = "";
        try {
            const url = String(this._rootURI || "") + "note-editor-inject.js";
            const r = Services.scriptloader.loadSubScriptWithOptions(url, { target: page, ignoreCache: true });
            this._wvNoteInjectVia = "subscript";
            return String(r);
        }
        catch (e) {
            subErr = wvTabSessionErrText(e);
        }
        try {
            const r = page.eval(String(this._wvNoteInjectCode || ""));
            this._wvNoteInjectVia = "eval";
            return String(r);
        }
        catch (e) {
            throw new Error("subscript: " + subErr + "; eval: " + wvTabSessionErrText(e));
        }
    }

    /** The install poller stops at a "chrome-err" answer. Say why in the
     *  debug output, once per reason. */
    _wvNoteInjectStopLog(reason: string) {
        try {
            const seen: Set<string> = this._wvNoteInjectStops || (this._wvNoteInjectStops = new Set());
            if (seen.has(reason)) return;
            seen.add(reason);
            Zotero.debug("[Weavero] note editor bundle not installed, stopped: " + reason);
        }
        catch (_) {}
    }

    /** After a "Show:" scheme toggle OR the master "Editor" toggle changes,
     *  push the new pref-gated URL_REGEX source + enable flag into every open
     *  note-editor iframe and force a re-scan, so decorations re-scope (or
     *  clear entirely) live -- no reload. Sweeps main + pop-out windows. */
    _refreshNoteLinkifyRegex() {
        if ((this as any)._wvDestroyed) return;
        const src = (() => { try { return String((this as any).URL_REGEX.source); } catch (e) { return ""; } })();
        const enabled = !!this._getEnableNotes();
        const docs: any[] = [];
        try {
            const mains = wvMainWins();
            for (const w of mains) { if (w && w.document) docs.push(w.document); }
        } catch (e) {}
        try {
            for (const wt of ["zotero:note", "zotero:reader"]) {
                const en = Services.wm.getEnumerator(wt);
                while (en.hasMoreElements()) { const win: any = en.getNext(); if (win && win.document) docs.push(win.document); }
            }
        } catch (e) {}
        for (const doc of docs) {
            try {
                for (const ne of doc.querySelectorAll("note-editor")) {
                    const fr = ne.querySelector("iframe#editor-view") || ne.querySelector("iframe");
                    const iwin = fr && fr.contentWindow;
                    const wj = iwin && (iwin as any).wrappedJSObject;
                    if (!wj) continue;
                    try { wj.__wvLinkifyRegexSrc = src; wj.__wvLinkifyEnabled = enabled; } catch (e) {}
                    try { this._wvPaPush(fr); } catch (e) {}
                    try { this._wvNnSetFlags(fr); } catch (e) {}
                    try { if (typeof wj.__wvRedecorateNotes === "function") wj.__wvRedecorateNotes(); } catch (e) {}
                }
            } catch (e) {}
        }
    }

    _setupNoteEditorObserver(noteEditorEl) {
        if ((this as any)._wvDestroyed) return;   // plugin torn down — never re-wire
        if (!noteEditorEl) return;
        if (!this._noteEditorObservers) {
            this._noteEditorObservers = new WeakMap();
        }
        // Guard on the IFRAME, not the <note-editor> element: Better Notes'
        // editor rebuild swaps the iframe inside the SAME element, so an
        // element-level flag left the replacement iframe without a load
        // listener (native blue links after restore). Each sweep re-checks
        // the CURRENT iframe; wireUp itself is idempotent per document.
        const iframe = noteEditorEl.querySelector("iframe#editor-view")
            || noteEditorEl.querySelector("iframe");
        if (!iframe) {
            this._dbg("[Weavero] note-editor: no iframe found inside <note-editor>");
            return;
        }
        // Instance-identity tokens (not booleans): a plugin reload tears down
        // styles/listeners but leaves stale flags on surviving documents and
        // iframes — a boolean guard then blocks the NEW instance from ever
        // re-wiring (observed live: every editor unwired after a reload).
        // NO early return when already wired: BN can replace the iframe's
        // DOCUMENT through paths that never fire the iframe `load` event, so
        // every sweep must re-attempt the CURRENT document (wireUp is
        // idempotent per document). Only the load listener is keyed (below).
        const wireUp = () => {
            try {
                // Torn-down instance: destroy() removes the load listener,
                // but one already being dispatched still lands here.
                if ((this as any)._wvDestroyed) return;
                const idoc = iframe.contentDocument;
                if (!idoc) return;
                // Idempotent PER DOCUMENT — the editor iframe RELOADS its
                // content document when the note actually loads (the initial
                // about:blank reports readyState "complete", so a one-shot
                // wire-up landed on the placeholder and the REAL document came
                // up unwired: native blue links after every session restore).
                // The persistent load listener below re-runs this for each
                // fresh document; the old doc's listeners die with it.
                if (idoc._wvNoteLinksWired === this) return;
                idoc._wvNoteLinksWired = this;
                const iwin = idoc.defaultView;
                this._ensureNoteEditorStyles(idoc);

                // Aggressive click suppression. The note editor's
                // link-popup widget can be wired to any of:
                //   pointerdown / mousedown / mouseup / click /
                //   auxclick (right-click) / contextmenu
                // We swallow ALL of them at capture phase on the
                // iframe document. Only `click` (left-button) and
                // `contextmenu` actually do something — the others
                // just stop the editor's popup from appearing.
                //
                // `findAnchor` walks up from text-node targets; some
                // editor framework events fire with a Text node as
                // target, which has no .closest method.
                const findAnchor = (e) => {
                    let t = e.target;
                    if (t && t.nodeType === 3) t = t.parentNode;
                    if (!t || !t.closest) return null;
                    // Real `<a>` links OR bare-URL decoration spans (the injected
                    // linkify plugin renders `<span … data-wv-href="…">`).
                    return t.closest("a[href], [data-wv-href]");
                };
                // `<a>` carries `href`; decoration spans carry `data-wv-href`.
                const hrefOf = (a) => a
                    ? (a.getAttribute("href") || a.getAttribute("data-wv-href") || "")
                    : "";
                // Swallow left-click only on mousedown/mouseup/pointerdown.
                // Calling preventDefault on a RIGHT-click mousedown
                // also suppresses the contextmenu event in Firefox —
                // which would silently kill our `onContext` handler.
                // For right-click we let the events pass through and
                // rely on `onContext` (capture) to take over.
                const swallowLeft = (e) => {
                    if (e.button !== 0) return null;
                    const a = findAnchor(e);
                    if (!a) return null;
                    const href = hrefOf(a);
                    // Scheme whose toggle is OFF → don't take over: let the event
                    // through so the editor's native link popup appears.
                    if (!this._noteTakeoverForHref(href)) return null;
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
                    return a;
                };
                const onPointerDown = (e) => {
                    // Sync the popup-hide flag to the link under the pointer BEFORE
                    // the editor shows its native link popup. An off-scheme link
                    // (its toggle is off) sets the body class, so the blanket
                    // popup-hide CSS skips it and the native popup shows; on-scheme
                    // links (and non-links) clear it so the popup stays hidden.
                    // A press INSIDE that popup (its Unlink and Edit buttons, its
                    // address, the edit field) leaves the flag as it is: the
                    // press is on no link, and clearing the flag hid the popup
                    // under the press, so the click never reached the button
                    // (issue #90, 2026-12-17: Unlink and Edit did nothing).
                    let inPopup = false;
                    try {
                        let t = e.target;
                        if (t && t.nodeType === 3) t = t.parentNode;
                        inPopup = !!(t && t.closest && t.closest(".popup.link-popup"));
                    } catch (er) {}
                    if (!inPopup) try {
                        const a = findAnchor(e);
                        const href = hrefOf(a);
                        const takeover = !!a && this._noteTakeoverForHref(href);
                        idoc.body.classList.toggle("wv-note-native-link", !!a && !takeover);
                    } catch (er) {}
                    swallowLeft(e) || swallowMiddle(e);
                };
                // The middle button on a link: a new tab in the background
                // (open-where.ts), its press taken -- no autoscroll, no paste.
                const swallowMiddle = (e) => {
                    if (e.button !== 1) return null;
                    const a = findAnchor(e);
                    if (!a || !this._noteTakeoverForHref(hrefOf(a))) return null;
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
                    return a;
                };
                // Where a link opens (open-where.ts): plain here, Ctrl/Cmd
                // beside the note (Zotero's own Ctrl/Cmd+click only opens it,
                // note-editor link.js), Shift a new window, the middle button a
                // background tab. A web or app link goes to its browser or app
                // whatever is held.
                const openLink = (a, where) => {
                    const href = hrefOf(a);
                    if (!href) return;
                    const lp: any = wvLivePlugin();
                    if (!lp) return;
                    if (where === "here" || !/^zotero:\/\//i.test(href)) { lp._launchURL(href, lp._wvLinkLibrary(iframe), iframe); return; }
                    let host: any = null;
                    try { const tw = iwin && iwin.browsingContext && iwin.browsingContext.topChromeWindow; if (tw && tw.Zotero_Tabs) host = tw; } catch (er) {}
                    Promise.resolve(lp._wvOpenTarget(host, { url: href }, where, iframe)).catch(() => {});
                };
                const onMouseDown   = (e) => { swallowLeft(e) || swallowMiddle(e); };
                const onMouseUp     = (e) => { swallowLeft(e) || swallowMiddle(e); };
                const onAuxClick    = (e) => {
                    swallowLeft(e);
                    const a = swallowMiddle(e);
                    if (a) openLink(a, "background");
                };
                const onClick = (e) => {
                    const a = swallowLeft(e);
                    if (!a) return;   // off-scheme (toggle off) → native click/popup
                    const lp: any = wvLivePlugin();
                    const where = lp ? lp._wvOpenWhere(e) : "here";
                    if (where === null) return;   // macOS Control+click: the link menu
                    openLink(a, where);
                };

                // Right-click on `<a>` → custom menu. Right-click
                // elsewhere → let Firefox show its textbox-contextmenu.
                //
                // We cancel the current timer, hide the panel, then
                // open the menu. The hover delay is otherwise
                // unaffected — onOut handles the case where the
                // cursor leaves the iframe (e.g. moves to the menu).
                const onContext = (e) => {
                    const a = findAnchor(e);
                    if (!a) return;
                    // Decoration spans aren't real links to edit → native menu.
                    if (a.tagName !== "A") return;
                    // Off-scheme (toggle off) → let the native context menu through.
                    if (!this._noteTakeoverForHref(a.getAttribute("href"))) return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
                    if (this._noteLinkTooltipTimer) {
                        try { iwin.clearTimeout(this._noteLinkTooltipTimer); }
                        catch(err) {}
                        this._noteLinkTooltipTimer = null;
                    }
                    this._hideLinkTooltipFromIframe();
                    this._dbg("[Weavero] note-link contextmenu: opening custom");
                    this._openNoteLinkContextMenu(a, idoc, e.screenX, e.screenY, { ne: noteEditorEl, iframe, x: e.clientX, y: e.clientY });
                };

                // Hover → tooltip showing the URL, with a delay
                // before appearing and dismissed on movement
                // (matches the PDF reader's link hover popup,
                // which is driven by `PopupDelayer`).
                //
                // Model: every `mousemove` cancels the pending
                // open-timer; if the cursor stays still over a
                // link for `_NOTE_TOOLTIP_DELAY_MS` ms, the timer
                // fires and the panel opens at the position
                // captured at the last-move time. The panel is
                // hidden as soon as movement resumes.
                // 500 ms — matches the annotation-comment URL-span
                // hover delay (`_setupUrlHoverWidget` in the items
                // tree). The PDF reader's link tooltip is faster
                // (100 ms via `PopupDelayer`); we deliberately
                // mirror the in-app behaviour the user already sees
                // in annotation comments rather than the reader.
                const DELAY_MS = 500;
                // The hover card on a zotero:// link, a note citation or a
                // quoted annotation (links.ts _wvLkHoverCardShow; MJT
                // 2026-11-03, "Hovering on a Zotero link in a note or an
                // annotation, or a Note Citation in a note should display a
                // similar preview as in the item pane"): after the rows'
                // rest (450 ms) while the pointer stays on the node; gone
                // when it moves off it, leaves the editor, presses or types.
                // Those nodes get no link tooltip (the card says more).
                let cardNode: any = null, cardTimer: any = null;
                const cardHide = () => {
                    if (cardTimer) { try { iwin.clearTimeout(cardTimer); } catch (err) {} cardTimer = null; }
                    if (cardNode) { const n = cardNode; cardNode = null; try { this._wvLkHoverCardHide(n); } catch (err) {} }
                };
                // A node is claimed (its tooltip put away) only when it has a
                // card: a link the card cannot show -- a collection gone, a
                // saved search, a library, an address the index does not
                // read -- keeps its address tooltip. Until
                // 1.3.0-trial1202.15 every zotero:// node was claimed, and a
                // collection link showed nothing at all (MJT 2026-12-04).
                // The node last found without a card, not asked again while
                // the pointer stays on it (every move would look it up).
                let cardNone: Element | null = null;
                const cardMove = (e) => {
                    // The Item Links switch off: no card node, the link's
                    // tooltip as before (MJT 2026-11-03).
                    const raw = this._wvLkCardOn() ? this._wvLkHoverNode(e.target) : null;
                    if (raw !== cardNone) cardNone = null;
                    const cn = raw && raw !== cardNone ? raw : null;
                    if (cn === cardNode) return !!cn;
                    cardHide();
                    if (!cn) return false;
                    let has = false;
                    try { has = this._wvLkHoverHasCard(cn, noteEditorEl.item); } catch (err) {}
                    if (!has) { cardNone = cn; return false; }
                    cardNone = null;
                    cardNode = cn;
                    cardTimer = iwin.setTimeout(() => {
                        cardTimer = null;
                        try {
                            const item = noteEditorEl.item;
                            if (item && cn.isConnected && cardNode === cn) this._wvLkHoverCardShow(cn, item);
                        } catch (err) {}
                    }, 450);
                    return true;
                };
                wvListen(idoc, "lkcard:down", "mousedown", cardHide, true, (this as any)._wvWireTag());
                wvListen(idoc, "lkcard:key", "keydown", cardHide, true, (this as any)._wvWireTag());
                const onMove = (e) => {
                    if (cardMove(e)) {
                        if (this._noteLinkTooltipTimer) {
                            try { iwin.clearTimeout(this._noteLinkTooltipTimer); } catch (err) {}
                            this._noteLinkTooltipTimer = null;
                        }
                        if (this._noteLinkTooltipCurrentAnchor) this._hideLinkTooltipFromIframe();
                        return;
                    }
                    const a = findAnchor(e);
                    // PERSIST MODE (hidden pref weavero.tooltipPersist):
                    // industry standard (surveyed 2026-08-27) — the open
                    // tooltip stays while the pointer remains on the SAME
                    // anchor; movement resets the 5s stationary auto-hide.
                    // Default (off) keeps the original hide-on-move model.
                    if (a && this._noteLinkTooltipCurrentAnchor === a
                            && this._wvTooltipPersist && this._wvTooltipPersist()) {
                        if (this._noteLinkTooltipAutopop) {
                            try { iwin.clearTimeout(this._noteLinkTooltipAutopop); } catch (err) {}
                        }
                        this._noteLinkTooltipAutopopWin = iwin;
                        this._noteLinkTooltipAutopop = iwin.setTimeout(() => {
                            this._noteLinkTooltipAutopop = null;
                            this._hideLinkTooltipFromIframe();
                        }, 5000);
                        return;
                    }
                    // Cancel any pending open — every movement
                    // restarts the delay window.
                    if (this._noteLinkTooltipTimer) {
                        try { iwin.clearTimeout(this._noteLinkTooltipTimer); }
                        catch(err) {}
                        this._noteLinkTooltipTimer = null;
                    }
                    // Hide an already-open tooltip on any movement
                    // (PDF reader behaviour: tooltip is "discarded
                    // when moving the mouse again").
                    if (this._noteLinkTooltipCurrentAnchor) {
                        this._hideLinkTooltipFromIframe();
                    }
                    if (!a) return;
                    const href = hrefOf(a);
                    if (!href) return;
                    // Off-scheme (toggle off) → no Weavero tooltip; native handles it.
                    if (!this._noteTakeoverForHref(href)) return;
                    // Capture the current cursor position; the
                    // panel will anchor here when the timer fires.
                    const sx = e.screenX;
                    const sy = e.screenY;
                    this._noteLinkTooltipTimer = iwin.setTimeout(() => {
                        this._noteLinkTooltipTimer = null;
                        // The cursor has been still over a link for
                        // the full delay — open the tooltip.
                        this._showLinkTooltipFromIframe(href, sx, sy, a);
                        // Persist mode: arm the 5s stationary auto-hide from
                        // the moment of showing (Windows TTDT_AUTOPOP model);
                        // kept-moves in onMove re-arm it.
                        if (this._wvTooltipPersist && this._wvTooltipPersist()) {
                            if (this._noteLinkTooltipAutopop) {
                                try { iwin.clearTimeout(this._noteLinkTooltipAutopop); } catch (err) {}
                            }
                            this._noteLinkTooltipAutopopWin = iwin;
                            this._noteLinkTooltipAutopop = iwin.setTimeout(() => {
                                this._noteLinkTooltipAutopop = null;
                                this._hideLinkTooltipFromIframe();
                            }, 5000);
                        }
                    }, DELAY_MS);
                };
                const onOut = (e) => {
                    // `mouseout` from the iframe doc fires when the
                    // cursor leaves the entire iframe (e.g. into the
                    // sidebar / chrome / our right-click menu).
                    // Hide the tooltip AND cancel any pending open
                    // timer — without the cancel, the last
                    // `mousemove` before crossing the iframe boundary
                    // would leave a 500 ms timer scheduled, and the
                    // tooltip would pop up on top of the menu.
                    if (!e.relatedTarget) {
                        this._dbg("[Weavero] tooltip out: cursor left iframe");
                        cardHide();
                        if (this._noteLinkTooltipTimer) {
                            try {
                                iwin.clearTimeout(this._noteLinkTooltipTimer);
                            } catch(err) {}
                            this._noteLinkTooltipTimer = null;
                        }
                        this._hideLinkTooltipFromIframe();
                    }
                };

                idoc.addEventListener("pointerdown", onPointerDown, true);
                idoc.addEventListener("mousedown",   onMouseDown,   true);
                idoc.addEventListener("mouseup",     onMouseUp,     true);
                idoc.addEventListener("auxclick",    onAuxClick,    true);
                idoc.addEventListener("click",       onClick,       true);
                idoc.addEventListener("contextmenu", onContext,     true);
                idoc.addEventListener("mousemove",   onMove,        true);
                idoc.addEventListener("mouseout",    onOut,         true);

                // Watch for the editor's link popup mounting in
                // edit mode (Ctrl-K, toolbar "Insert link" button,
                // or any other path that calls `pluginState.link.
                // toggle()`). When detected, hand off to our own
                // Edit Link panel via `_takeOverEditorLinkPopup`.
                // The popup is hidden by our CSS in either mode,
                // but we still need to detect it to know when the
                // user wants to edit/create a link.
                // The same observer watches for a new editor VIEW. A note loaded
                // into this editor gets one in the SAME iframe: no `load` fires,
                // and the main window's observer cannot see in here, so the
                // page's plugins stayed off it until some unrelated sweep. URLs
                // stayed plain, fold arrows were gone and a heading link never
                // lit up (MJT 2026-11-05, 4 of 4 note switches in the item
                // pane). One compare per batch; the install only on a new view.
                // Only once that view is IN the page: the instance has it
                // earlier, and an install then lands on the old toolbar, so the
                // outline toggle went with it (note-outline.spec.js).
                let viewInst: any = null;
                const popupMo = new iwin.MutationObserver((mutations) => {
                    try {
                        const ci = (iwin as any).wrappedJSObject._currentEditorInstance;
                        const view = ci && ci._editorCore && ci._editorCore.view;
                        const id = view && view.dom && view.dom.isConnected ? ci.instanceID : null;
                        if (id && id !== viewInst) {
                            viewInst = id;
                            if (this._getEnableNotes()) this._wvInstallNoteLinkify(iframe);
                        }
                    } catch (e) {}
                    for (const m of mutations) {
                        if (m.type !== "childList") continue;
                        for (const n of m.addedNodes) {
                            if (!n || n.nodeType !== 1) continue;
                            // With the caret in a link the popup is there
                            // already, hidden, and only its input comes
                            // (Ctrl+K then showed nothing, 2026-12-23).
                            const inside = n.closest && n.closest(".popup.link-popup");
                            const cands = inside
                                ? [inside]
                                : (n.querySelectorAll
                                    ? n.querySelectorAll(".popup.link-popup")
                                    : []);
                            for (const p of cands) {
                                // VIEW popups are governed by the body-class CSS —
                                // leave them. Only the EDIT popup (has an input) is
                                // handed to Weavero's Edit Link panel.
                                if (!p.querySelector("input")) continue;
                                // Off-scheme link (its toggle is off) → native editing
                                // too: the body flag is set, so don't take over.
                                if (idoc.body.classList.contains("wv-note-native-link")) continue;
                                if (p.dataset.weaveroSeen === "1") continue;
                                p.dataset.weaveroSeen = "1";
                                // Defer one tick so React's useLayoutEffect has run
                                // and pluginState.link.popup is settled.
                                // The mark is for one batch only: the popup stays
                                // in the page when the takeover finds nothing to
                                // do, and the next Ctrl+K must be seen.
                                iwin.setTimeout(() => {
                                    try {
                                        delete p.dataset.weaveroSeen;
                                        this._takeOverEditorLinkPopup(idoc, p);
                                    } catch(err) {
                                        Zotero.debug("[Weavero] popup "
                                            + "takeover err: " + err);
                                    }
                                }, 0);
                            }
                        }
                    }
                });
                popupMo.observe(idoc.body || idoc.documentElement,
                    { childList: true, subtree: true });

                // Bare-URL linkify in the editor BODY: display-only, via an
                // injected ProseMirror decoration plugin (DOM-wrapping is
                // reverted by ProseMirror; a decoration overlay is not). The
                // plugin can't be built from chrome (`Decoration` is unreachable
                // across the Xray boundary), so we inject a bundled script into
                // the iframe -- see `_wvInstallNoteLinkify`. Gated on the same
                // "Editor" toggle as the rest of the editor link handling.
                // Folding, the outline and heading links (note-nav.ts):
                // wired before the install so the page's first change
                // event already finds its listener.
                try { this._wvNoteNavWire(noteEditorEl, iframe, idoc); }
                catch (e) { this._dbg("[Weavero] note nav wire: " + e); }
                if (this._getEnableNotes()) {
                    try { this._wvInstallNoteLinkify(iframe); }
                    catch (e) { this._dbg("[Weavero] note linkify install: " + e); }
                }

                this._noteEditorObservers.set(noteEditorEl,
                    { iframe, idoc, popupMo,
                      listeners: { onPointerDown, onMouseDown, onMouseUp,
                                   onAuxClick, onClick, onContext,
                                   onMove, onOut } });
                this._dbg("[Weavero] note-editor wired (styles + listeners + popup MO)");
            } catch (e) {
                Zotero.debug("[Weavero] note-editor wireUp err: " + e);
            }
        };
        try {
            // PERSISTENT listener (not {once}) — every reload of the
            // editor iframe (initial real load, note switch, DOM re-mount)
            // gets a fresh wire-up; wireUp itself is idempotent per document.
            // DOMContentLoaded, as Zotero's own noteEditor.js: the iframe is
            // type="content", and the element never gets such a page's `load`.
            // With `load`, the real page had no stylesheet until some later
            // sweep, while the wait in _wvInstallNoteLinkify had already put
            // the fold arrows in it (huge chevrons, G-20261220-6; seen
            // 2026-12-22). Guard: test/note-inject-blank.spec.js.
            // Keyed: a reload's instance replaces the previous one's listener
            // (it used to stay, bailing on _wvDestroyed, for the session).
            wvListen(iframe, "noteEditor:load", "DOMContentLoaded", wireUp, false, (this as any)._wvWireTag());
            if (iframe.contentDocument && iframe.contentDocument.readyState === "complete") {
                wireUp();
            }
        } catch (e) {
            Zotero.debug("[Weavero] note-editor setup err: " + e);
        }
    }

    /** Walk every wired-up note editor and refresh its colour
     *  stylesheet. Called from the pref observer when an
     *  app-link / scheme pref changes so the new colour palette
     *  takes effect without requiring a window reopen. */
    /** Build + open the chrome XUL `menupopup` shown on right-click
     *  of an `<a>` inside a note editor. Items: Add Citation After Link
     *  (a link to an item: note-cite.ts, the note's own menu does not open
     *  here) / sep / Open Link in Split View / sep / Copy Link / sep /
     *  Edit Link… / Unlink, these two greyed with the reason in a note the
     *  user only reads: Zotero's editor refuses the change there. Uses
     *  screen coords to position correctly even though the click event came
     *  from the iframe doc; `at`: the editor, and the click in its page.
     *  Idempotent — removes any prior popup first.
     *  Guard: test/note-link-menu.spec.js. */
    _openNoteLinkContextMenu(anchor, idoc, screenX, screenY, at: { ne: NoteEditorEl; iframe: Element; x: number; y: number }) {
        if (!anchor) return;
        const win = wvNoteChromeWin(idoc);
        if (!win) return;
        const doc = win.document;
        const popupset = doc.getElementById("zotero-pane-popupset")
            || doc.documentElement;
        const old = doc.getElementById("wv-note-link-menu");
        if (old) { try { old.remove(); } catch(e) {} }
        const popup: any = doc.createXULElement("menupopup");
        popup.id = "wv-note-link-menu";

        const href = anchor.getAttribute("href") || "";
        const append = (l10nID: string, fn) => {
            const mi = doc.createXULElement("menuitem");
            wvL10n(mi, l10nID);
            mi.addEventListener("command", () => {
                try { fn(); }
                catch(e) { Zotero.debug("[Weavero] note-link menu cmd err: " + e); }
            });
            popup.appendChild(mi);
            return mi;
        };
        const sep = () => popup.appendChild(doc.createXULElement("menuseparator"));

        try {
            const cite: Element | null = this._wvNcLinkEntry(doc, at.ne, at.iframe, at.x, at.y, href);
            if (cite) { popup.appendChild(cite); wvMenuSeparator(doc, popup); }
        } catch (e) { Zotero.debug("[Weavero] note-link menu, citation: " + wvTabSessionErrText(e)); }

        // Split view (tab-split.ts): the link's target beside this note, in the
        // window the note is shown in; from a window without tabs (Zotero 10's note
        // window), beside the main window's tab.
        try {
            let host: any = Zotero.getMainWindow();
            try {
                const tw = idoc && idoc.defaultView && idoc.defaultView.browsingContext
                    && idoc.defaultView.browsingContext.topChromeWindow;
                if (tw && tw.Zotero_Tabs) host = tw;
            } catch (e) {}
            if (href && typeof (this as any)._wvTabSplitLinkOK === "function" && (this as any)._wvTabSplitLinkOK(host, href)) {
                append("weavero-menu-notelink-open-split", () => { (this as any)._wvTabSplitOpenLink(host, href); });
                sep();
            }
        } catch (e) {}
        append("weavero-menu-notelink-copy", () => {
            try {
                if (href) Zotero.Utilities.Internal.copyTextToClipboard(href);
            } catch(e) { Zotero.debug("[Weavero] copy-link err: " + e); }
        });
        sep();
        const ctx = this._getNoteEditorLinkPlugin(idoc);
        // Both, as for the citation above: a note already in this editor when its group became read-only
        // turns the element to "view" and keeps its editable page (Zotero's noteEditor.js, `set item`).
        const locked = at.ne.mode !== "edit" || (ctx && !ctx.view.editable) ? wvStr("weavero-note-cite-why-readonly") : "";
        wvItemsLock(append("weavero-menu-notelink-edit", () => {
            this._editNoteLink(anchor, idoc);
        }), locked);
        wvItemsLock(append("weavero-menu-notelink-unlink", () => {
            this._unlinkNoteLink(anchor, idoc);
        }), locked);

        popupset.appendChild(popup);
        popup.addEventListener("popuphidden", () => {
            try { popup.remove(); } catch(e) {}
        });
        try { popup.openPopupAtScreen(screenX, screenY, true); }
        catch(e) {
            Zotero.debug("[Weavero] note-link menu open err: " + e);
            try { popup.remove(); } catch(e2) {}
        }
    }

    /** Resolve the note editor's ProseMirror link plugin from an
     *  iframe document. The editor exposes itself via the iframe
     *  window's `_currentEditorInstance` (see upstream
     *  note-editor/src/index.zotero.js) — we reach through
     *  `wrappedJSObject` to bypass the chrome-side Xray wrapper.
     *
     *  Returns `{ editorCore, view, link }` or `null`. */
    _getNoteEditorLinkPlugin(idoc) {
        if (!idoc) return null;
        const iwin = idoc.defaultView;
        if (!iwin) return null;
        try {
            const w = iwin.wrappedJSObject || iwin;
            const editorInstance = w._currentEditorInstance;
            const editorCore = editorInstance && editorInstance._editorCore;
            const link = editorCore
                && editorCore.pluginState
                && editorCore.pluginState.link;
            if (!link || !link.view) return null;
            return { editorCore, view: link.view, link };
        } catch (e) {
            Zotero.debug("[Weavero] _getNoteEditorLinkPlugin err: " + e);
            return null;
        }
    }

    /** Position the editor's caret inside `anchor` so the link
     *  plugin's `setURL` / `removeURL` can find the surrounding
     *  link mark range via `getMarkRangeAtCursor`. */
    _positionCursorInLink(view, anchor) {
        try {
            const target = anchor.firstChild || anchor;
            const dompos = view.posAtDOM(target, 0);
            const $pos = view.state.doc.resolve(dompos);
            // Both TextSelection and the base Selection class expose
            // a static `.near` that returns a valid selection close
            // to a resolved position. The iframe's prosemirror bundle
            // is shared with the existing selection's class, so we
            // pick it up from the live state instead of trying to
            // import prosemirror-state from chrome.
            const Sel = view.state.selection.constructor;
            const newSel = (Sel && typeof Sel.near === "function")
                ? Sel.near($pos)
                : null;
            if (!newSel) return false;
            view.dispatch(view.state.tr.setSelection(newSel));
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] _positionCursorInLink err: " + e);
            return false;
        }
    }

    /** Edit Link command: the panel with the link's text and address. Both
     *  are written in one transaction, one undo step (`_applyNoteLinkPanel`). */
    _editNoteLink(anchor, idoc) {
        if (!anchor || !idoc) return;
        const ctx = this._getNoteEditorLinkPlugin(idoc);
        if (!ctx) {
            Zotero.debug("[Weavero] edit-link: editor link plugin "
                + "unavailable");
            return;
        }
        const spot = this._noteLinkSpot(ctx.view, anchor);
        if (!spot) return;
        this._showLinkEditPanel(idoc, anchor, spot, anchor.getAttribute("href") || "");
    }

    /** The passage of the link an `<a>` of the page belongs to: the whole link
     *  (lib/note-link-edit.ts), or the element's own text when the note holds
     *  no link there. */
    _noteLinkSpot(view: EditorView, anchor: Node): WvLinkSpot | null {
        try {
            const doc = view.state.doc;
            const from = view.posAtDOM(anchor, 0);
            return wvLinkSpotAt(doc, from)
                || wvLinkSpot(doc, from, view.posAtDOM(anchor, anchor.childNodes.length));
        } catch (e) {
            Zotero.debug("[Weavero] note-link spot err: " + e);
            return null;
        }
    }

    /** Write what the panel holds: the link's address over `spot`, and its
     *  text when the passage is plain text (`newText` null: left as it is).
     *  An empty field is a cancel. False: not written (the note changed under
     *  the panel, or its editor is gone), so the panel stays, with what was typed.
     *
     *  The editor's prosemirror-* runs in the iframe's (content) realm, this
     *  in chrome: `MarkType.create(attrs)` reads `attrs.href`, undefined on a
     *  bare chrome object, hence the clone; an array of marks handed over
     *  would be refused, hence `addMark` with one mark. */
    _applyNoteLinkPanel(idoc: Document, spot: WvLinkSpot, newText: string | null, newUrl: string): boolean {
        const url = (newUrl || "").trim();
        if (!url || newText === "") return true;
        // The editor of NOW: a synced change of the note gives a new view.
        const ctx = this._getNoteEditorLinkPlugin(idoc);
        if (!ctx) return false;
        try {
            const view: EditorView = ctx.view;
            const now = wvLinkSpot(view.state.doc, spot.from, spot.to);
            if (now.text !== spot.text || now.plain !== spot.plain) {
                Zotero.debug("[Weavero] note link not written: the note changed under the panel");
                return false;
            }
            // A new text alone keeps the link as it is, its title included.
            const mark = spot.mark && spot.mark.attrs.href === url ? spot.mark
                : view.state.schema.marks.link.create(wvCloneFor({ href: url, title: null }, idoc.defaultView));
            const tr = wvLinkTr(view.state, spot, newText, mark);
            if (tr.docChanged) view.dispatch(tr);
            try { view.focus(); } catch (e) {}   // written all the same
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] note link err: " + e);
            return false;
        }
    }

    /** Take over the editor's built-in link popup when it mounts in
     *  edit mode. Detected by the popup-mount MutationObserver in
     *  `_setupNoteEditorObserver`. Reads `pluginState.link.popup`
     *  to determine the context (cursor in existing link vs new
     *  link from selection), cancels the editor's popup, and opens
     *  Weavero's two-field Edit Link panel. */
    _takeOverEditorLinkPopup(idoc, _popupEl) {
        const ctx = this._getNoteEditorLinkPlugin(idoc);
        if (!ctx) return;
        const pluginPopup = ctx.link && ctx.link.popup;
        if (!pluginPopup || !pluginPopup.active) return;
        // Only take over when the editor's link plugin entered
        // popup-edit mode explicitly — `pluginPopup.edit === true`
        // is set by `toggle()` (Ctrl-K / toolbar "Insert link"
        // button) and NOT by the regular `update()` path that
        // re-evaluates the popup whenever the cursor enters a
        // link. Right-clicking a link updates the selection to
        // the click point, which fires `update()` and mounts the
        // popup in view mode; without this guard our takeover
        // would race the right-click context menu and steal the
        // interaction.
        if (!pluginPopup.edit) return;

        const anchor = pluginPopup.node || null;
        const initUrl = pluginPopup.href || "";
        let spot: WvLinkSpot | null = null;
        if (anchor) spot = this._noteLinkSpot(ctx.view, anchor);
        else {
            try {
                const sel = ctx.view.state.selection;
                spot = wvLinkSpot(ctx.view.state.doc, sel.from, sel.to);
            } catch (e) {}
        }

        try { ctx.link.cancel(); } catch(e) {}
        if (!spot) return;
        this._dbg("[Weavero] popup takeover: isEdit=" + !!anchor
            + " initUrl=" + initUrl
            + " initText=" + JSON.stringify(spot.text));
        this._showLinkEditPanel(idoc, anchor, spot, initUrl);
    }

    /** Build and open the Edit Link popup. Implemented as an HTML
     *  overlay INSIDE the iframe document (positioned `absolute`
     *  in body coords) rather than as a chrome XUL panel. That
     *  gives us three things for free:
     *  - **Natural clipping at the editor's frame** — the iframe's
     *    overflow clips anything that scrolls past its viewport,
     *    so the popup looks "as if it lived in the text" the same
     *    way the note's own content does.
     *  - **Native scroll** — wheel events over the popup bubble
     *    to the iframe doc and scroll the editor; with a XUL
     *    panel (separate OS window) wheel events were captured
     *    by the panel and the editor stayed put.
     *  - **No reposition on scroll** — `position: absolute` in
     *    body coords means the popup moves with the body's
     *    scrolled content automatically; no scroll listener.
     *
     *  Position source:
     *  - If `anchor` is given (existing-link edit), position from
     *    `anchor.getBoundingClientRect()` + iwin scroll offset.
     *  - Else (a new link on a selection) from
     *    `view.coordsAtPos(spot.from)`.
     *  Text that is more than plain text of one paragraph is shown and cannot
     *  be typed in: the field would write bare characters over the citation,
     *  the image or the second paragraph (review 2026-12-23). */
    _showLinkEditPanel(idoc, anchor, spot: WvLinkSpot, initUrl: string) {
        if (!idoc) return;
        const win = wvNoteChromeWin(idoc);
        if (!win) return;
        const chromeDoc = win.document;
        const iwin = idoc.defaultView;
        if (!iwin) return;

        // Tear down any prior overlay (defensive against fast
        // double-invocations).
        const prior = idoc.querySelector(".wv-link-edit-overlay");
        if (prior) {
            try { prior.remove(); } catch(e) {}
        }

        // One-time CSS injection into the iframe doc head. Subsequent
        // calls reuse the existing stylesheet.
        const STYLE_ID = "wv-link-edit-style";
        if (!idoc.getElementById(STYLE_ID)) {
            const style = wvHtmlEl(idoc, "style");
            style.id = STYLE_ID;
            style.textContent = ""
                + ".wv-link-edit-overlay{"
                +   "position:absolute;z-index:100000;"
                +   "background:#ffffff;color:#000;"
                +   "padding:14px 16px 12px;"
                // Never wider than the note's pane (320 px at its
                // narrowest): Apply was out of sight there.
                +   "width:" + PANEL_W + ";"
                +   "border:1px solid rgba(0,0,0,0.20);"
                +   "border-radius:6px;"
                +   "box-shadow:0 4px 16px rgba(0,0,0,0.18);"
                +   "font:menu;font-size:13px;line-height:1.4;"
                +   "box-sizing:border-box;"
                + "}"
                + ".wv-link-edit-overlay .row{"
                +   "display:flex;align-items:center;"
                +   "margin-bottom:10px;gap:10px;"
                + "}"
                + ".wv-link-edit-overlay .row label{"
                +   "width:42px;font-weight:600;flex-shrink:0;"
                +   "color:#4a9eff;"
                + "}"
                + ".wv-link-edit-overlay .row input{"
                +   "flex:1;min-width:0;padding:5px 8px;"
                +   "background:#fff;color:inherit;"
                +   "border:1px solid rgba(0,0,0,0.30);"
                +   "border-radius:4px;font:inherit;outline:none;"
                + "}"
                + ".wv-link-edit-overlay .row input:focus{"
                +   "border-color:#4a9eff;"
                +   "box-shadow:0 0 0 2px rgba(74,158,255,0.25);"
                + "}"
                + ".wv-link-edit-overlay .row input[readonly]{"
                +   "background:#f0f0f0;color:#595959;"
                +   "border-color:rgba(0,0,0,0.12);cursor:default;"
                + "}"
                // Why Apply wrote nothing. `width:0;min-width:100%`: it wraps, and never widens the panel.
                + ".wv-link-edit-overlay .why{"
                +   "width:0;min-width:100%;margin-bottom:10px;overflow-wrap:anywhere;overflow-y:auto;"
                + "}"
                + ".wv-link-edit-overlay .buttons{"
                +   "display:flex;flex-wrap:wrap;justify-content:flex-end;"
                +   "gap:8px;margin-top:6px;"
                + "}"
                + ".wv-link-edit-overlay button{"
                +   "padding:5px 14px;border-radius:4px;"
                +   "font:inherit;cursor:pointer;"
                +   "border:1px solid rgba(0,0,0,0.20);"
                +   "background:#f6f6f6;color:inherit;"
                + "}"
                + ".wv-link-edit-overlay button:hover{background:#ececec;}"
                + ".wv-link-edit-overlay button.apply{"
                +   "background:#4a9eff;color:#fff;"
                +   "border-color:#2c7fe0;font-weight:600;"
                + "}"
                + ".wv-link-edit-overlay button.apply:hover{"
                +   "background:#2c7fe0;"
                + "}"
                + "@media (prefers-color-scheme: dark){"
                +   ".wv-link-edit-overlay{"
                +     "background:#2b2b2b;color:#fff;"
                +     "border-color:rgba(255,255,255,0.30);"
                +     "box-shadow:0 4px 16px rgba(0,0,0,0.50);"
                +   "}"
                +   ".wv-link-edit-overlay .row input{"
                +     "background:#1e1e1e;color:#fff;"
                +     "border-color:rgba(255,255,255,0.30);"
                +   "}"
                +   ".wv-link-edit-overlay .row input[readonly]{"
                +     "background:#333333;color:#b8b8b8;"
                +     "border-color:rgba(255,255,255,0.12);"
                +   "}"
                +   ".wv-link-edit-overlay button{"
                +     "background:#3a3a3a;"
                +     "border-color:rgba(255,255,255,0.30);"
                +   "}"
                +   ".wv-link-edit-overlay button:hover{background:#4a4a4a;}"
                + "}";
            try {
                (idoc.head || idoc.documentElement).appendChild(style);
            } catch(e) {}
        }

        const overlay = wvHtmlEl(idoc, "div");
        overlay.className = "wv-link-edit-overlay";

        const makeRow = (labelText, value) => {
            const row = wvHtmlEl(idoc, "div");
            row.className = "row";
            const label = wvHtmlEl(idoc, "label", undefined, labelText);
            const input = wvHtmlEl(idoc, "input");
            input.type = "text";
            input.value = value || "";
            row.appendChild(label);
            row.appendChild(input);
            return { row, input };
        };

        const textRow = makeRow(wvStr("weavero-note-link-edit-text"), spot.text);
        if (!spot.plain) {
            textRow.input.readOnly = true;
            textRow.row.title = textRow.input.title = wvStr("weavero-note-link-edit-text-locked");
        }
        const urlRow  = makeRow(wvStr("weavero-note-link-edit-url"),  initUrl);
        overlay.appendChild(textRow.row);
        overlay.appendChild(urlRow.row);

        const btns = wvHtmlEl(idoc, "div", "buttons");
        const cancelBtn = wvHtmlEl(idoc, "button", undefined, wvStr("weavero-common-cancel"));
        const applyBtn = wvHtmlEl(idoc, "button", undefined, wvStr("weavero-note-link-edit-apply"));
        applyBtn.className = "apply";
        btns.appendChild(cancelBtn);
        btns.appendChild(applyBtn);
        overlay.appendChild(btns);

        // The note editor's actual scrolling element is
        // `.editor-core` (overflow:auto), with `.relative-container`
        // (position:relative) as its only child — that's where the
        // editor's own popups live (LinkPopup, HighlightPopup, …).
        // Append our overlay to `.relative-container` so it:
        //   - scrolls with the editor's content (no manual reposition)
        //   - is clipped at `.editor-core`'s overflow edge
        //     (the editor's frame, matching the note's text)
        //   - lets wheel events bubble up to `.editor-core` so
        //     scrolling works while the cursor is over the popup
        // Position is `top`/`left` relative to `.relative-container`,
        // computed from the link's viewport rect minus the
        // container's viewport rect.
        const relativeContainer = idoc.querySelector(
            ".editor-core .relative-container");
        const host = relativeContainer
            || idoc.body
            || idoc.documentElement;
        let top = 0, left = 0, linkH = 0;
        try {
            let linkRect: { left: number; right: number; top: number; bottom: number } | null = null;
            if (anchor) {
                linkRect = anchor.getBoundingClientRect();
            } else {
                const ctx = this._getNoteEditorLinkPlugin(idoc);
                if (ctx) {
                    const c = ctx.view.coordsAtPos(spot.from);
                    if (c) {
                        linkRect = {
                            left: c.left, right: c.right,
                            top: c.top, bottom: c.bottom,
                        };
                    }
                }
            }
            if (linkRect) {
                linkH = linkRect.bottom - linkRect.top;
                if (relativeContainer) {
                    const cr = relativeContainer.getBoundingClientRect();
                    top  = linkRect.bottom - cr.top;
                    left = linkRect.left   - cr.left;
                } else {
                    // Fallback when container missing: use viewport
                    // coords directly (less ideal, but better than
                    // nothing).
                    top  = linkRect.bottom;
                    left = linkRect.left;
                }
            }
        } catch(e) {}
        overlay.style.top  = (top + 4) + "px";
        // At the link, or as far left of it as the whole panel needs; in CSS,
        // so that it holds while the pane is resized.
        overlay.style.left = "clamp(8px, " + left + "px, calc(100% - " + PANEL_W + " - 8px))";

        try {
            host.appendChild(overlay);
        } catch(e) {
            Zotero.debug("[Weavero] link-edit overlay append err: " + e);
            return;
        }
        // No room under the link for all of it: over the link, or, where there
        // is none either, at the bottom of what is in sight. A link that is itself
        // out of sight (Ctrl+K after a scroll): the nearest place in sight. (Scrolling
        // the note is not enough: a short one has nowhere to go.)
        try {
            const core = idoc.querySelector(".editor-core");
            if (core) {
                const c = core.getBoundingClientRect(), o = overlay.getBoundingClientRect();
                const low = c.top + core.clientHeight - 8 - o.height;
                let y = o.top;
                if (y > low) {
                    const over = o.top - 4 - linkH - 4 - o.height;
                    y = over >= c.top + 8 ? Math.min(over, low) : low;
                }
                y = Math.max(y, c.top + 8);
                if (y !== o.top) overlay.style.top = (top + 4 + y - o.top) + "px";
            }
        } catch(e) {}

        let done = false;
        let off: (() => void) | null = null;
        const close = () => {
            if (done) return;
            done = true;
            try { overlay.remove(); } catch(e) {}
            if (off) { try { off(); } catch(e) {} off = null; }
        };
        // A press anywhere but the overlay -- in the note document or in the
        // chrome around it -- closes it.
        off = wvOutsideClick({ panel: overlay, docs: [idoc, chromeDoc], owner: this, onOutside: () => close() });

        // Stop event propagation INSIDE the overlay so we don't
        // re-trigger editor handlers (cursor moves, link click, …)
        // when the user interacts with the popup. Applied at
        // capture-phase on the overlay itself.
        const stop = (e) => { e.stopPropagation(); };
        overlay.addEventListener("mousedown", stop, false);
        overlay.addEventListener("mouseup",   stop, false);
        overlay.addEventListener("click",     stop, false);

        // Focus-trap: keep Tab/Shift-Tab cycling within the popup
        // instead of escaping into the editor's content. Standard
        // UX pattern for modal/inline dialogs.
        const focusables = [textRow.input, urlRow.input,
            cancelBtn, applyBtn];
        overlay.addEventListener("keydown", (e) => {
            if (e.key !== "Tab") return;
            const idx = focusables.indexOf(idoc.activeElement);
            e.preventDefault();
            e.stopPropagation();
            const len = focusables.length;
            let next;
            if (idx === -1) {
                next = focusables[0];
            } else if (e.shiftKey) {
                next = focusables[(idx - 1 + len) % len];
            } else {
                next = focusables[(idx + 1) % len];
            }
            try { next.focus(); } catch(err) {}
        }, true);

        cancelBtn.addEventListener("click", (e) => {
            e.preventDefault();
            close();
        });
        applyBtn.addEventListener("click", (e) => {
            e.preventDefault();
            const t = spot.plain ? textRow.input.value : null;
            const u = urlRow.input.value;
            if (this._applyNoteLinkPanel(idoc, spot, t, u)) { close(); return; }
            // Closed on a refusal, the panel took the typed address with it and said
            // nothing (review 2026-12-23). Guard: test/note-link-panel.spec.js.
            let why: HTMLElement | null = overlay.querySelector(".why");
            if (!why) {
                why = wvHtmlEl(idoc, "div", "why", wvStr("weavero-note-link-edit-not-written")) as HTMLElement;
                why.setAttribute("role", "alert");
                overlay.insertBefore(why, btns);
            }
            // A low page has no room for all of it: the reason scrolls (two lines at least),
            // the buttons stay in sight.
            const core = idoc.querySelector(".editor-core");
            why.style.maxHeight = "";
            const over = core ? overlay.offsetHeight + 16 - core.clientHeight : 0;
            if (over > 0) why.style.maxHeight = Math.max(36, why.offsetHeight - over) + "px";
            try { overlay.scrollIntoView({ block: "nearest" }); urlRow.input.focus(); urlRow.input.select(); } catch (err) {}
        });

        const keyHandler = (e) => {
            if (e.key === "Enter") {
                e.preventDefault(); e.stopPropagation();
                applyBtn.click();
            } else if (e.key === "Escape") {
                e.preventDefault(); e.stopPropagation();
                close();
            } else {
                // Stop other keys too — we don't want Ctrl-K /
                // arrow keys / etc. to reach the editor's keymap
                // while the user is typing in our inputs.
                e.stopPropagation();
            }
        };
        textRow.input.addEventListener("keydown", keyHandler);
        urlRow.input.addEventListener("keydown", keyHandler);

        // Focus the URL input after the overlay is in the DOM.
        win.setTimeout(() => {
            try { urlRow.input.focus(); urlRow.input.select(); }
            catch(e) {}
        }, 0);
    }

    /** Unlink command — strip the `<a>` mark, keeping the text. */
    _unlinkNoteLink(anchor, idoc) {
        if (!anchor || !idoc) return;
        const ctx = this._getNoteEditorLinkPlugin(idoc);
        if (!ctx) {
            Zotero.debug("[Weavero] unlink: editor link plugin "
                + "unavailable");
            return;
        }
        if (!this._positionCursorInLink(ctx.view, anchor)) return;
        // Read before the removal: the anchor leaves the page with its mark.
        const text = String(anchor.textContent || "");
        try {
            ctx.link.removeURL();
            this._dbg("[Weavero] unlink: removeURL dispatched");
            // An address unlinked stays plain (issue #90, plain-addrs.ts).
            const item = this._wvPaItemOfDoc(idoc);
            if (item) this._wvPaOnUnlink(item, text);
        } catch (e) {
            Zotero.debug("[Weavero] unlink removeURL err: " + e);
        }
    }

    /** Show the URL tooltip for a note-editor link hover. Anchored
     *  to the cursor at the time the iframe-doc `mousemove` timer
     *  fired (i.e. where the user came to rest over the link).
     *  Implemented as a XUL `<panel>` parented to the note's window's
     *  popupset — the iframe is cross-doc, so direct `openPopup
     *  (anchor)` does not work; we use `openPopupAtScreen` with
     *  the captured screen coordinates. */
    _showLinkTooltipFromIframe(href, screenX, screenY, anchorEl) {
        if (!href) return;
        try {
            const win = wvNoteChromeWin(anchorEl && anchorEl.ownerDocument);
            if (!win || !win.document) return;
            const doc = win.document;
            // `any` because XUL panel APIs (state, hidePopup,
            // openPopupAtScreen) live outside HTMLElement.
            let panel: any = doc.getElementById("wv-note-link-tooltip-panel");
            if (!panel) {
                const popupset = doc.getElementById("zotero-pane-popupset")
                    || doc.documentElement;
                panel = doc.createXULElement("panel");
                panel.id = "wv-note-link-tooltip-panel";
                // Plain panel (no `type="arrow"`). With an arrow
                // panel, Mozilla auto-decides above vs below based
                // on available space and sometimes overlaps the
                // cursor — causing a mouseout→hide→mouseover→show
                // flicker loop. A plain panel lets us position
                // explicitly and reliably below the link.
                panel.setAttribute("noautofocus", "true");
                panel.setAttribute("noautohide", "true");
                panel.setAttribute("level", "top");
                panel.setAttribute("ignorekeys", "true");
                // Zero out the system XUL panel chrome's own padding
                // (Mozilla's default theme adds ~6-10 px) so only the
                // description's tight padding shows visually.
                panel.style.padding    = "0";
                panel.style.margin     = "0";
                panel.style.minWidth   = "0";
                panel.style.minHeight  = "0";
                const desc: any = doc.createXULElement("description");
                desc.id = "wv-note-link-tooltip-desc";
                desc.style.maxWidth = "60ch";
                desc.style.padding  = "2px 6px";
                desc.style.margin   = "0";
                panel.appendChild(desc);
                popupset.appendChild(panel);
            }
            const desc = doc.getElementById("wv-note-link-tooltip-desc");
            if (desc) desc.textContent = href;
            // Position the panel just below the cursor — same shape
            // as the PDF reader's link hover tooltip. We're called
            // ONCE when the iframe-doc mousemove timer fires (after
            // the user has held still over a link for the hover
            // delay), so the position captured at the timer-arm
            // time is the right place to anchor.
            let sx = (typeof screenX === "number") ? screenX + 4  : 0;
            let sy = (typeof screenY === "number") ? screenY + 18 : 0;
            try {
                if (panel.state === "open" || panel.state === "showing") {
                    panel.hidePopup();
                }
                panel.openPopupAtScreen(sx, sy, false, null);
                this._noteLinkTooltipPanel = panel;
                this._noteLinkTooltipCurrentAnchor = anchorEl || null;
                this._dbg("[Weavero] tooltip: open href=" + href
                    + " sx=" + sx + " sy=" + sy);
            } catch (e) {
                Zotero.debug("[Weavero] tooltip open err: " + e);
            }
        } catch (e) {
            Zotero.debug("[Weavero] note-link tooltip err: " + e);
        }
    }

    _hideLinkTooltipFromIframe() {
        this._noteLinkTooltipCurrentAnchor = null;
        // A stale persist-mode auto-hide must not kill the NEXT tooltip
        // shown within its 5s window — clear it on every hide.
        if (this._noteLinkTooltipAutopop && this._noteLinkTooltipAutopopWin) {
            try { this._noteLinkTooltipAutopopWin.clearTimeout(this._noteLinkTooltipAutopop); } catch (e) {}
            this._noteLinkTooltipAutopop = null;
        }
        try {
            // The one shown, whatever window is in front by now; it goes with it: the note's window is not
            // always one the disable cleans.
            const tip = this._noteLinkTooltipPanel as (Element & { hidePopup(): void }) | null | undefined;
            this._noteLinkTooltipPanel = null;
            if (tip) {
                tip.hidePopup();
                tip.remove();
                this._dbg("[Weavero] tooltip: hide");
            }
        } catch (e) {}
    }

    _refreshAllNoteEditorStyles() {
        try {
            // Right-pane editors live in the main window; pop-out
            // editors in `zotero:note` windows.
            const docs: Document[] = [];
            try {
                const mains = wvMainWins();
                for (const w of mains) { if (w && w.document) docs.push(w.document); }
            } catch (e) {}
            try {
                const winEnum = Services.wm.getEnumerator("zotero:note");
                while (winEnum.hasMoreElements()) {
                    const w = winEnum.getNext() as any;
                    if (w && w.document) docs.push(w.document);
                }
            } catch (e) {}
            for (const d of docs) {
                if (!d) continue;
                for (const ne of d.querySelectorAll("note-editor")) {
                    try {
                        const ifr = ne.querySelector<HTMLIFrameElement>("iframe#editor-view")
                            || ne.querySelector<HTMLIFrameElement>("iframe");
                        const idoc = ifr && ifr.contentDocument;
                        if (idoc) this._ensureNoteEditorStyles(idoc);
                    } catch (e) {}
                }
            }
        } catch (e) {
            Zotero.debug("[Weavero] _refreshAllNoteEditorStyles err: " + e);
        }
    }

    /** Find every `<note-editor>` across the main window AND every
     *  pop-out `zotero:note` window, and wire it up. Idempotent — the
     *  `_noteEditorObservers` WeakMap dedupes. */
    _processNoteEditors(doc) {
        if ((this as any)._wvDestroyed) return;   // plugin torn down — never re-wire
        if (!this._getEnableNotes()) return;
        // No explicit doc → sweep EVERY main window, not just the focused one
        // (`getMainWindow()`): managed windows' note editors were left with
        // native blue links after a restore because every no-arg sweep only
        // covered the anchor and the per-window load hook can miss editors
        // that were already loaded when it wired.
        const mainDocs: any[] = [];
        if (doc) mainDocs.push(doc);
        else {
            try {
                const mains = wvMainWins();
                for (const w of mains) { if (w && w.document) mainDocs.push(w.document); }
            } catch (e) { try { mainDocs.push(Zotero.getMainWindow().document); } catch (e2) {} }
        }
        let mainCount = 0;
        for (const md of mainDocs) {
            try { (this as any)._wvNnMarkDoc(md); } catch (e) {}
            for (const ne of md.querySelectorAll("note-editor")) {
                this._setupNoteEditorObserver(ne);
                mainCount++;
                this._wvNoteInstallIn(ne);
            }
            // The reader CONTEXT PANE builds its <note-editor> elements
            // lazily on first render — often after every post-restore sweep
            // has run, so they sat unwired (native blue links; restart-
            // protocol finding, 2026-07-04). Watch for them.
            try { this._wvWireContextPaneNoteWatch(md); } catch (e) {}
        }
        let popoutCount = 0;
        try {
            const winEnum = Services.wm.getEnumerator("zotero:note");
            while (winEnum.hasMoreElements()) {
                const w = winEnum.getNext() as any;
                const wd = w && w.document;
                if (!wd) continue;
                for (const ne of wd.querySelectorAll("note-editor")) {
                    this._setupNoteEditorObserver(ne);
                    popoutCount++;
                    this._wvNoteInstallIn(ne);
                }
            }
        } catch (e) {
            Zotero.debug("[Weavero] note-window enumerate err: " + e);
        }
        // Weavero's multi-tab READER windows host note tabs too (a surface
        // added after this sweep was written — their editors showed native
        // blue links because nothing ever wired them).
        let readerCount = 0;
        try {
            const rEnum = Services.wm.getEnumerator("zotero:reader");
            while (rEnum.hasMoreElements()) {
                const w = rEnum.getNext() as any;
                const wd = w && w.document;
                if (!wd) continue;
                for (const ne of wd.querySelectorAll("note-editor")) {
                    this._setupNoteEditorObserver(ne);
                    readerCount++;
                    this._wvNoteInstallIn(ne);
                }
            }
        } catch (e) {
            Zotero.debug("[Weavero] reader-window note enumerate err: " + e);
        }
        this._dbg("[Weavero] _processNoteEditors: main=" + mainCount
            + " popout=" + popoutCount + " readerWin=" + readerCount);
    }

    /** Re-attempt the page-side install on every sweep, in every window: the
     *  editor VIEW is created when a note loads into the editor, which can be
     *  long after wireUp's retry window (editors are pre-created by the pane),
     *  and a note window's iframe loads before its editor holds the note, so
     *  wireUp's own attempt finds none. Note windows and reader windows were
     *  left out until 2026-11-04: no outline or fold arrows there until a
     *  plugin reload. Cheap when already installed ("already" via the
     *  plugin-spec marker, no re-eval), and it returns at once on an editor
     *  with no note. */
    _wvNoteInstallIn(ne: any) {
        try {
            const fr = ne.querySelector("iframe#editor-view") || ne.querySelector("iframe");
            if (fr) this._wvInstallNoteLinkify(fr);
        } catch (e) {}
    }

    /** Watch a main window's context pane for LAZILY-CREATED note editors:
     *  the notes pane beside a reader tab builds its <note-editor> elements
     *  on first render, after the post-restore sweeps have already run —
     *  those editors showed native blue links until some unrelated sweep
     *  happened to fire. Wires each editor the moment it's added. Instance-
     *  identity guarded with predecessor disconnect (reload-proof); the
     *  callback only READS the observed subtree (wiring touches the editor's
     *  iframe document), so it can't feed itself mutations. */
    _wvWireContextPaneNoteWatch(doc: any) {
        try {
            const pane = doc.getElementById("zotero-context-pane");
            if (!pane) return;
            if ((pane as any)._wvCtxNoteWatchBy === this) return;
            try { (pane as any)._wvCtxNoteWatchOff?.(); } catch (e) {}
            const win = doc.defaultView;
            if (!win) return;
            const obs = new (win as any).MutationObserver((muts: any[]) => {
                try {
                    if ((this as any)._wvDestroyed) return;
                    const live = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (live !== this) return;   // stale closure after a plugin reload
                    for (const m of muts) {
                        for (const n of (m.addedNodes || []) as any) {
                            if (!n || n.nodeType !== 1) continue;
                            if (n.localName === "note-editor") { this._setupNoteEditorObserver(n); continue; }
                            if (n.querySelectorAll) {
                                for (const ne of n.querySelectorAll("note-editor")) this._setupNoteEditorObserver(ne);
                            }
                        }
                    }
                } catch (e) {}
            });
            obs.observe(pane, { childList: true, subtree: true });
            (pane as any)._wvCtxNoteWatchBy = this;
            (pane as any)._wvCtxNoteWatchOff = () => {
                try { obs.disconnect(); } catch (e) {}
                (pane as any)._wvCtxNoteWatchBy = null;
            };
        } catch (e) {}
    }

    /** Pop-out note window listener — onOpenWindow fires when a
     *  `chrome://zotero/content/note.xhtml` window is created. On
     *  load, scan the new document for `<note-editor>` elements and
     *  wire them up. */
    _setupNoteWindowListener() {
        if (this._noteWindowListener) return;
        // After a note window's `load` fires, the <note-editor>
        // element isn't always in the DOM yet — XUL custom-element
        // upgrades happen asynchronously. Poll briefly (up to ~1s)
        // until at least one editor element is found, then wire it.
        const tryWire = (w, retries) => {
            try {
                if (!w || !w.document) return;
                if (!this._getEnableNotes()) return;
                let count = 0;
                for (const ne of w.document.querySelectorAll("note-editor")) {
                    this._setupNoteEditorObserver(ne);
                    // Its content comes later still (reader.ts _wvNoteTabWire):
                    // the sweep there brings the outline and the fold arrows.
                    try { (this as any)._wvNoteTabWire(w, { type: "note", noteEditor: ne }); } catch (e) {}
                    count++;
                }
                this._dbg("[Weavero] tryWire pop-out note: count="
                    + count + " retriesLeft=" + retries);
                if (count === 0 && retries > 0) {
                    try {
                        w.setTimeout(() => tryWire(w, retries - 1), 100);
                    } catch (e) {}
                }
            } catch (e) {
                Zotero.debug("[Weavero] tryWire err: " + e);
            }
        };
        const onLoad = (w) => {
            try {
                const url = w && w.location && w.location.href;
                if (!url || !/note\.xhtml/.test(url)) return;
                tryWire(w, 10);
            } catch (e) {
                Zotero.debug("[Weavero] note-win load err: " + e);
            }
        };
        const listener = {
            // Required interface methods — `wm.addListener` silently
            // fails / drops the listener if any of the three are
            // missing, which is why our previous build didn't see
            // pop-out note windows.
            onOpenWindow: (xulWindow) => {
                try {
                    const w = xulWindow.docShell && xulWindow.docShell.domWindow;
                    if (!w) return;
                    wvWhenWindowLoaded(w, onLoad);   // not a readyState check: see lib/dom.ts
                } catch (e) {
                    Zotero.debug("[Weavero] onOpenWindow err: " + e);
                }
            },
            onCloseWindow: () => {},
            onWindowTitleChange: () => {},
        };
        try { Services.wm.addListener(listener); }
        catch (e) {
            Zotero.debug("[Weavero] wm.addListener err: " + e);
            return;
        }
        this._noteWindowListener = listener;
        this._dbg("[Weavero] note-window listener registered");
    }

    _teardownNoteWindowListener() {
        if (!this._noteWindowListener) return;
        try { Services.wm.removeListener(this._noteWindowListener); }
        catch (e) {}
        this._noteWindowListener = null;
    }

    /** Revert decorated note surfaces to plain text. Mirrors
     *  `_stripRightPane` / `_stripItemsList`. Called when the user
     *  unticks Notes, and at destroy(). */
    _stripNotes() {
        try {
            // EVERY surface the wiring pass reaches must be stripped: ALL
            // main windows (secondary windows host note tabs too), pop-out
            // note windows, AND reader windows (`_processNoteEditors`
            // enumerates zotero:reader — a disable previously left those
            // editors rendering Weavero links).
            const docs: any[] = [];
            try {
                const mains = wvMainWins();
                for (const w of mains) { if (w && w.document) docs.push(w.document); }
            } catch (e) { try { docs.push(Zotero.getMainWindow().document); } catch (e2) {} }
            for (const wtype of ["zotero:note", "zotero:reader"]) {
                try {
                    const winEnum = Services.wm.getEnumerator(wtype);
                    while (winEnum.hasMoreElements()) {
                        const w = winEnum.getNext() as any;
                        if (w && w.document) docs.push(w.document);
                    }
                } catch (e) {}
            }
            for (const doc of docs) {
                if (!doc) continue;
                // Context-pane lazy-editor watcher (added by _processNoteEditors).
                try { (doc.getElementById("zotero-context-pane") as any)?._wvCtxNoteWatchOff?.(); } catch (e) {}
                // Context-notes rows (titles + bodies) + right-pane notes-box labels
                for (const span of doc.querySelectorAll(
                        "note-row .note-content .wv-url-span,"
                        + " note-row .parent-title .wv-url-span,"
                        + " note-row .note-title .wv-url-span,"
                        + " notes-box .body .row .label .wv-url-span") as any) {
                    span.replaceWith(doc.createTextNode(span.textContent || ""));
                }
                // Note editor iframes (right-pane + pop-out): we
                // never modify the editor's DOM (CSS-only colouring
                // via attribute selectors), so all that's needed is
                // removing our injected stylesheet — the editor's
                // own anchor colours come back automatically.
                // Plus detach the capture-phase listeners we wired
                // on `idoc` so plugin-disable / strip-on-toggle-off
                // doesn't leave stale handlers intercepting clicks.
                try { this._wvNoteNavStripDoc(doc); } catch (e) {}
                for (const ne of doc.querySelectorAll("note-editor") as any) {
                    try { this._wvNoteNavStrip(ne); } catch (e) {}
                    try {
                        const iframe = ne.querySelector("iframe#editor-view")
                            || ne.querySelector("iframe");
                        const idoc = iframe && iframe.contentDocument;
                        if (!idoc) continue;
                        const s = idoc.getElementById("weavero-note-editor-styles");
                        if (s) s.remove();
                        // The link panel left open, and its style.
                        for (const el of idoc.querySelectorAll(".wv-link-edit-overlay, #wv-link-edit-style")) el.remove();
                        // The injected ProseMirror plugin stays in the editor (an
                        // uninstall is a reconfigure, the t.destroy risk): switch
                        // its decorations off, as the Editor toggle does. Left on
                        // until 1.0.5-dev.7, the editor kept Weavero's link
                        // decorations after a disable (zzz-disable-leftovers.spec.js).
                        try {
                            const wj: any = iframe.contentWindow && (iframe.contentWindow as any).wrappedJSObject;
                            if (wj && wj.__wvLinkifyEnabled !== undefined) {
                                wj.__wvLinkifyEnabled = false;
                                if (typeof wj.__wvRedecorateNotes === "function") wj.__wvRedecorateNotes();
                            }
                        } catch (e) {}
                        // Remove the iframe load listener and clear the
                        // per-document token, so a future instance re-wires
                        // cleanly. (`_wvLoadWired`: older builds' iframe claim.)
                        wvUnlisten(iframe, "noteEditor:load");
                        try { (iframe as any)._wvLoadWired = null; } catch (e) {}
                        try { (idoc as any)._wvNoteLinksWired = null; } catch (e) {}
                        // Detach our listeners if we have them recorded.
                        if (this._noteEditorObservers
                                && this._noteEditorObservers.has(ne)) {
                            const entry = this._noteEditorObservers.get(ne);
                            const L = entry && entry.listeners;
                            if (L) {
                                try { idoc.removeEventListener("pointerdown", L.onPointerDown, true); } catch(e) {}
                                try { idoc.removeEventListener("mousedown",   L.onMouseDown,   true); } catch(e) {}
                                try { idoc.removeEventListener("mouseup",     L.onMouseUp,     true); } catch(e) {}
                                try { idoc.removeEventListener("auxclick",    L.onAuxClick,    true); } catch(e) {}
                                try { idoc.removeEventListener("click",       L.onClick,       true); } catch(e) {}
                                try { idoc.removeEventListener("contextmenu", L.onContext,     true); } catch(e) {}
                                try { idoc.removeEventListener("mousemove",   L.onMove,        true); } catch(e) {}
                                try { idoc.removeEventListener("mouseout",    L.onOut,         true); } catch(e) {}
                            }
                            // Disconnect the popup-mount observer so
                            // it doesn't fire after the editor is
                            // torn down (or after plugin disable).
                            if (entry && entry.popupMo) {
                                try { entry.popupMo.disconnect(); } catch(e) {}
                            }
                            this._noteEditorObservers.delete(ne);
                        }
                    } catch (e) {}
                }
                // Drop the hover tooltip panel + suppress flag too.
                try {
                    const tipPanel: any = doc.getElementById(
                        "wv-note-link-tooltip-panel");
                    if (tipPanel) {
                        try { tipPanel.hidePopup(); } catch(e) {}
                        try { tipPanel.remove(); } catch(e) {}
                    }
                    // Old `<div>` widget id from a pre-XUL-panel build.
                    const oldTip = doc.getElementById("wv-note-link-tooltip");
                    if (oldTip) oldTip.remove();
                } catch(e) {}
                // The timer was scheduled with the iframe window's
                // setTimeout — that window is being torn down with
                // the iframe, so the timer queue goes with it. Just
                // null the handle so a stale id doesn't linger.
                this._noteLinkTooltipTimer = null;
            }
        } catch (e) {
            Zotero.debug("[Weavero] _stripNotes err: " + e);
        }
    }
}

const _noteDescriptors = Object.getOwnPropertyDescriptors(_NoteEditorMixin.prototype);
delete (_noteDescriptors as any).constructor;
export const noteEditorMethods = _noteDescriptors;
