// Module: what Weavero draws on a PDF's page, switched off and on from Zotero's own Appearance popup, "Aa" (branch figout, MJT 2026-12-27
// 15:55, "it should be easy to remove all the layers added by Weavero on top of the reader"; "The options would probably fit well in the
// Appearance popup").
//
// - Switches at the popup's end, in Zotero's own markup and look (reader appearance-popup.js, _modal-popup.scss): everything Weavero
//   draws there (weavero.readerPageLayers), and the colours of the words that name a figure, a table or an equation alone
//   (weavero.readerPageColors), greyed while the first is off.
// - A third one: the previews that open when the pointer stands on a citation, a figure, an equation or a link, Zotero's and Weavero's
//   (weavero.readerPagePreviews; MJT 17:01, "Some users asked before the disable all the Zotero popups"). Off, one still opens from
//   the keyboard (Enter on a link). No key held shows one: Ctrl and Shift on a link are a click's (beside, in a window), and hide the
//   preview (reader.ts linkModPopup). Nothing is drawn for one that does not open: the reader's own opener is stopped.
//   Zotero has a switch of its own under way (zotero#6070, reader#265): once it is there, this one is not, and what Weavero opens in
//   Reading Mode, where Zotero shows no switch, follows that one.
// - They stand in the box every message of Weavero's has in Zotero's windows (lib/notice.ts: its icon, its name, its tint), so that nobody
//   takes them for Zotero's (MJT 16:49, "Put some better graphical mark that this part is added from Weavero"). In two parts, each with
//   its heading: what goes with the first ones is Weavero's alone, with the third a feature of Zotero's (MJT 17:25, "It should be clear
//   which of these settings disable some of the Zotero native features, compared to disabling only Weavero features").
//   The previews are Weavero's too (17:38, "it should be more nuanced, as the previews on hover are also modified and enhanced by
//   Weavero"): their heading and tooltip say so. No switch for that part alone (17:39, "Maybe no need for separate options: just to
//   clarify what it does").
// - LAYERS: the marks beside figures, tables, equations and references, the coloured words and the links Weavero adds on them
//   (outline-marks.ts, outline-links.ts, refs.ts _wvRefsMarksOn), the badges of annotations. A bookmark's pin comes when the user asks
//   for it: it stays.
// - React draws the popup each time it opens: the group is put in after the click that opened it, as its last child, which React's own
//   changes leave alone. PDFs only, in Reading Mode too (outline-reading.ts).

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLogoUri } from "../lib/link-glyph";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvNoticeBox, wvNoticeClose } from "../lib/notice";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvUnwrap, wvWrap } from "../lib/wrap";
import type { OlvReader } from "./outline-objects";

const KEY = "readerLooks:click", GROUP_ID = "wv-looks", STYLE_ID = "wv-looks-style", BADGES_ID = "wv-looks-badges";
const SWITCHES = [["readerPageLayers", "weavero-looks-layers"], ["readerPageColors", "weavero-looks-colors"], ["readerPagePreviews", "weavero-looks-previews"]] as const;
/** Zotero's own switch for the previews: its id in the popup, and the reader's state (reader#265). */
const NATIVE_ID = "citation-and-link-previews-enabled", NATIVE_STATE = "citationAndLinkPreviewsEnabled";
const CSS = `
#${GROUP_ID} > .wv-notice { position: relative; margin: 0; padding: 8px; user-select: none; -moz-user-select: none; }
/* The rows have the box's whole width: the icon stands beside the name alone. */
/* The drawing itself: the reader's page does not load a file of the add-on's. */
#${GROUP_ID} .wv-notice-icon { position: absolute; margin: 0; background-image: url("${wvLogoUri(16, "#5a5a5a", "#253c97")}"); }
@media (prefers-color-scheme: dark) { #${GROUP_ID} .wv-notice-icon { background-image: url("${wvLogoUri(16, "#c8c8c8", "#8ea2f2")}"); } }
#${GROUP_ID} .wv-notice-label { padding-inline-start: 22px; line-height: 16px; }
#${GROUP_ID} .wv-notice-body { display: flex; flex-direction: column; gap: 10px; margin-block-start: 8px; }
#${GROUP_ID} .wv-notice-body > .option { gap: 12px; margin: 0; }
#${GROUP_ID} .wv-looks-head { font-size: 11px; line-height: 14px; color: var(--fill-secondary); margin-block-end: -4px; }
#${GROUP_ID} .option + .wv-looks-head { border-block-start: 1px solid var(--fill-quarternary); padding-block-start: 8px; }
#${GROUP_ID} .option > label { flex: 1; min-width: 0; }
#${GROUP_ID} .option > input { flex: none; align-self: center; }
#${GROUP_ID} .option[data-wv-off] > label { opacity: .5; }
`;
/** Doubled classes: over the badges' own rules (reader-panels.ts _wvReaderSetOverlayHideCss). */
const BADGES_CSS = ".wv-marker-badge.wv-marker-badge, .wv-text-annotation-btn.wv-text-annotation-btn { display: none !important; }";

/** A PDF view of the reader, its hovering (pdf-view.js). */
interface HoverView {
    _focusedObject?: { type?: string; object?: unknown } | null;
    _openOverlayPopup?(overlay: unknown, ...more: unknown[]): unknown;
}
/** The pages still to draw after a switch. */
let later: unknown = null;

export class ReaderLooksMixin {
    declare _wvDestroyed: boolean;
    declare _wvWireTag: () => string;
    declare _wvPref: (name: string) => unknown;
    declare _wvRefsViews: (reader: unknown) => Array<{ _iframeWindow: Window }>;
    declare _wvRefsMarksDraw: (reader: unknown) => void;

    /** Is anything of Weavero's drawn on a page? */
    _wvLooksLayers(): boolean { return !!this._wvPref("readerPageLayers"); }

    /** Have the words that name a figure, a table or an equation their colour? */
    _wvLooksColors(): boolean { return this._wvLooksLayers() && !!this._wvPref("readerPageColors"); }

    /** Zotero's own switch (`state`: the reader's), null where it has none. */
    _wvLooksNative(state: object | null | undefined): boolean | null {
        const st = state ? Components.utils.waiveXrays(state) as { [k: string]: unknown } : null;
        return st && NATIVE_STATE in st ? st[NATIVE_STATE] !== false : null;
    }

    /** Do previews open on hover in a reader of this `state`? */
    _wvLooksHover(state: object | null | undefined): boolean { return this._wvLooksNative(state) ?? !!this._wvPref("readerPagePreviews"); }

    /** May a preview open in `view` for `overlay`? */
    _wvLooksPreview(view: HoverView, overlay: unknown): boolean {
        if (this._wvPref("readerPagePreviews")) return true;
        // The keyboard's own (Enter on a link). Zotero 10 hands a copy of it, `{...overlay, rect}`, whose place is the same object.
        const Cu = Components.utils, at = Cu.waiveXrays(view)._focusedObject;
        if (!at || at.type !== "overlay" || !at.object || !overlay) return false;
        const o = Cu.waiveXrays(at.object) as { position?: object | null }, p = Cu.waiveXrays(overlay) as { position?: object | null };
        return o === p || (!!o.position && o.position === p.position);
    }

    /** The previews of `view` ask the switch (reader.ts _wvWirePreviewLinkZones). `state`: the reader's. */
    _wvLooksWirePreviews(view: HoverView, state: object | null | undefined): void {
        if (this._wvLooksNative(state) !== null) return;
        // Zotero 10 opens them within its hover: stopped as they are delivered (reader.ts).
        if (typeof view._openOverlayPopup === "function") {
            wvWrap(view, "_openOverlayPopup", "looksPreviews", this._wvWireTag(), (orig: (this: HoverView, ...a: unknown[]) => unknown) => function (this: HoverView, ...args: unknown[]) {
                const lp = wvLivePlugin() as ReaderLooksMixin | null;
                // `view`, not `this`: the reader calls it on its own side's object, whose focus is not seen from here.
                return lp && !lp._wvLooksPreview(view, args[0]) ? undefined : orig.call(this, ...args);
            });
        }
    }

    /** `reader`'s page has its switches, once "Aa" is open, and its badges as they say. */
    _wvLooksEnsure(reader: OlvReader, idoc: Document): void {
        if ((reader._type || "pdf") !== "pdf") return;
        wvListen(idoc, KEY, "click", (e: Event) => {
            const t = e.target as Element | null, win = idoc.defaultView;
            if (!win || !t || !t.closest || !t.closest("#appearance, .appearance-popup")) return;
            // Once React has drawn the popup.
            win.requestAnimationFrame(() => { const lp = wvLivePlugin() as ReaderLooksMixin | null; if (lp) lp._wvLooksInsert(idoc); });
        }, true, this._wvWireTag());
        this._wvLooksInsert(idoc);
        this._wvLooksBadges(reader);
    }

    /** The state of the reader whose page `idoc` is. */
    _wvLooksStateOf(idoc: Document): object | null {
        const r = (Zotero.Reader._readers as unknown as OlvReader[]).find((x) => !!x._iframeWindow && x._iframeWindow.document === idoc), ir = r && r._internalReader as { _state?: object } | undefined;
        return (ir && ir._state) || null;
    }

    /** The switches in the open popup, as the settings are. */
    _wvLooksInsert(idoc: Document): void {
        const pop = idoc.querySelector(".appearance-popup");
        if (!pop) return;
        const tag = this._wvWireTag();
        let group = idoc.getElementById(GROUP_ID);
        if (group && group.getAttribute("data-wv-tag") !== tag) { group.remove(); group = null; }
        if (!group) {
            wvInjectStyle(idoc, STYLE_ID, CSS);
            const made = wvHtmlEl(idoc, "div", "group") as HTMLElement;
            made.id = GROUP_ID;
            made.setAttribute("data-wv-tag", tag);
            const rows: Element[] = [];
            const native = !!idoc.getElementById(NATIVE_ID) || this._wvLooksNative(this._wvLooksStateOf(idoc)) !== null;
            for (const [pref, words] of SWITCHES) {
                const zotero = pref === "readerPagePreviews";
                if (zotero && native) continue;
                // Without the third, all are Weavero's, as the box says.
                if (!native && (zotero || !rows.length)) rows.push(wvHtmlEl(idoc, "div", "wv-looks-head", wvStr(zotero ? "weavero-looks-zotero" : "weavero-looks-own")));
                const row = wvHtmlEl(idoc, "div", "option"), label = wvHtmlEl(idoc, "label", "", wvStr(words), row);
                rows.push(row);
                const tip = wvStr(words + "-tip");
                row.title = tip;
                const box = wvHtmlEl(idoc, "input", "switch", undefined, row) as HTMLInputElement;
                box.type = "checkbox";
                box.id = "wv-looks-" + pref;
                box.tabIndex = -1;
                box.setAttribute("data-tabstop", "1");
                label.setAttribute("for", box.id);
                box.addEventListener("change", () => { Zotero.Prefs.set("weavero." + pref, box.checked); });
            }
            made.appendChild(wvNoticeBox(idoc, rows) as Element);
            pop.appendChild(made);
            group = made;
        }
        for (const [pref] of SWITCHES) {
            const box = group.querySelector("#wv-looks-" + pref) as HTMLInputElement | null, off = pref === "readerPageColors" && !this._wvLooksLayers();
            if (!box) continue;
            box.checked = !!this._wvPref(pref);
            box.disabled = off;
            (box.parentNode as Element).toggleAttribute("data-wv-off", off);
        }
    }

    /** The badges of the annotations go and come back. */
    _wvLooksBadges(reader: OlvReader): void {
        for (const v of this._wvRefsViews(reader)) {
            const doc = v._iframeWindow.document;
            if (this._wvLooksLayers()) wvRemoveStyle(doc, BADGES_ID);
            else wvInjectStyle(doc, BADGES_ID, BADGES_CSS);
        }
    }

    /** A switch changed (prefs-observers.ts): the switches of every open reader at once; the pages after the switch is seen to move, the one
     *  whose popup is open first, then the others one by one (MJT 16:50, "There is a time delay after clicking on the toggle, before
     *  it shows changed": all of them were drawn within the click). */
    _wvLooksChanged(): void {
        const open: OlvReader[] = [], others: OlvReader[] = [];
        for (const reader of Array.from(Zotero.Reader._readers as unknown as OlvReader[])) {
            const idoc = reader._iframeWindow && reader._iframeWindow.document;
            if (!idoc || (reader._type || "pdf") !== "pdf") continue;
            (idoc.querySelector(".appearance-popup") ? open : others).push(reader);
            this._wvLooksInsert(idoc);
        }
        wvClearTimeout(later);
        const list = [...open, ...others];
        const next = () => {
            const reader = list.shift(), lp = wvLivePlugin() as ReaderLooksMixin | null;
            if (!reader || !lp) return;
            later = wvTimeout(next, 30);
            try {
                // Closed meanwhile: nothing to draw.
                if (!reader._iframeWindow || !(Zotero.Reader._readers as unknown as OlvReader[]).includes(reader)) return;
                lp._wvLooksBadges(reader);
                lp._wvRefsMarksDraw(reader);
            }
            catch (e) { Zotero.logError(e as Error); }
        };
        later = wvTimeout(next, 60);
    }

    /** The plugin's end (refs.ts _wvRefsReaderTeardown). */
    _wvLooksClear(reader: OlvReader): void {
        for (const v of this._wvRefsViews(reader)) {
            wvRemoveStyle(v._iframeWindow.document, BADGES_ID);
            wvUnwrap(v, "_openOverlayPopup", "looksPreviews");
        }
        const idoc = reader._iframeWindow && reader._iframeWindow.document;
        if (!idoc) return;
        wvUnlisten(idoc, KEY);
        const group = idoc.getElementById(GROUP_ID);
        if (group) {
            wvNoticeClose(group.querySelector(".wv-notice"));
            group.remove();
        }
        wvRemoveStyle(idoc, STYLE_ID);
    }
}

const _readerLooksDescriptors = Object.getOwnPropertyDescriptors(ReaderLooksMixin.prototype);
delete (_readerLooksDescriptors as { constructor?: unknown }).constructor;
export const readerLooksMethods = _readerLooksDescriptors;
