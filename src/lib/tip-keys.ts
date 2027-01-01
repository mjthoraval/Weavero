// The keyboard shortcut in the tooltips of Zotero's own reader toolbar: "Back (Alt+Left)" (tipkeys358, MJT 2026-12-27:
// "Is there a shortcut for this? Why is it not in the tooltip?"). In the form of Weavero's Undo and Redo beside them.
//
// The buttons are not touched: React writes their `title` again at will, and the overflow menu and screen readers read it.
// Gecko fills Zotero's page tooltip (<tooltip page="true">, XULTooltipElement) in the system group of its `popupshowing`,
// after every ordinary listener; the one listener here comes after that, still before the tooltip has a size, and completes
// the text of THIS showing. Gecko writes the text anew at each showing, so nothing stays behind. Nothing runs between two
// tooltips. A greyed button shows no tooltip in Zotero, and so none here.
//
// The keys are those of the reader of Zotero 10.0.11 and 11.0 (resource://zotero/reader/reader.js, read 2026-12-27; the two
// are the same): KeyboardManager._handleKeyDown, and for the pages PDFView._handleKeyDown (Alt+Up / Alt+Down) and
// PaginatedFlow._handleKeyDown (Page Up / Page Down; a scrolled book has no such key, nor has Reading Mode).
// Without a shortcut there: Toggle Sidebar, Reading Mode, Pick a Color (Alt+8 takes the next color, another act),
// Appearance, Toggle Context Pane.
//
// Guard: test/reader-tip-keys.spec.js; the keys, test/unit/tip-keys.unit.ts.

import { wvStr } from "./l10n";
import { wvListen } from "./listen";
import { wvLivePlugin } from "./live";

const LISTENER = "readerTipKeys";
const READER = "resource://zotero/reader/reader.html";

/** What the shortcut depends on, beside the button. */
export interface WvTipPlace { type: string; mac: boolean; paginated: boolean; readingMode: boolean; readAloud: boolean }
export interface WvTipKey { accel?: boolean; alt?: boolean; shift?: boolean; key: string }

/** The shortcut of one of Zotero's toolbar buttons, by its id or its tool's class; null without one. */
export function wvTipKey(id: string, tool: string, at: WvTipPlace): WvTipKey | null {
    const pdf = at.type === "pdf";
    switch (id) {
        case "zoomOut": return { accel: true, key: "-" };
        case "zoomIn": return { accel: true, key: "+" };
        case "zoomAuto": return { accel: true, key: "0" };
        case "read-aloud": return { accel: true, shift: true, key: "R" };
        // Not while Read Aloud reads: Alt+Left is its own then (the Mac's key is not).
        case "navigateBack": return at.mac ? { accel: true, key: "[" } : at.readAloud ? null : { alt: true, key: "Left" };
        case "previous":
        case "next": {
            const back = id === "previous";
            if (at.readingMode) return null;
            if (pdf) return { alt: true, key: back ? "Up" : "Down" };
            return at.type === "epub" && at.paginated ? { key: back ? "PageUp" : "PageDown" } : null;
        }
    }
    if (tool === "find") return { accel: true, key: "F" };
    const n = (pdf ? ["highlight", "underline", "note", "text", "area", "ink"] : ["highlight", "underline", "note"]).indexOf(tool);
    return n < 0 ? null : { alt: true, key: String(n + 1) };
}

type Say = (id: string, args?: Record<string, string>) => string;

/** Its name, as a menu writes it on this platform. */
export function wvTipKeyName(k: WvTipKey, mac: boolean, say: Say = wvStr): string {
    const names: Record<string, () => string> = {
        Left: () => (mac ? "←" : say("weavero-key-left")),
        Right: () => (mac ? "→" : say("weavero-key-right")),
        Up: () => (mac ? "↑" : say("weavero-key-up")),
        Down: () => (mac ? "↓" : say("weavero-key-down")),
        PageUp: () => say("weavero-key-page-up"),
        PageDown: () => say("weavero-key-page-down"),
    };
    const key = names[k.key] ? names[k.key]() : k.key;
    if (mac) return (k.alt ? "⌥" : "") + (k.shift ? "⇧" : "") + (k.accel ? "⌘" : "") + key;
    return (k.accel ? say("weavero-key-ctrl") + "+" : "") + (k.alt ? say("weavero-key-alt") + "+" : "") + (k.shift ? say("weavero-key-shift") + "+" : "") + key;
}

/** Zotero's words with the key after them; as they are when they end with something in brackets already (the day Zotero
 *  says its keys itself). */
export function wvTipWithKey(words: string, name: string, say: Say = wvStr): string {
    if (!words || !name || /[)）\]]\s*$/.test(words) || words.includes(name)) return words;
    return say("weavero-reader-tip-key", { words, key: name });
}

/** A reader, as read here. */
interface TipReader { type?: string; _type?: string; _internalReader?: { flowMode?: string; _readAloudManager?: { active?: boolean } } }
interface TipPlugin { _findReaderForDoc(d: Document): TipReader | null; _wvReadingModeActive(r: TipReader): boolean }

function onShowing(e: Event): void {
    try {
        const tip = e.target as (Element & { triggerNode?: Node | null }) | null;
        if (!tip || tip.localName !== "tooltip" || e.defaultPrevented) return;
        const node = tip.triggerNode as Element | null, idoc = node && node.ownerDocument;
        if (!node || !idoc || !String(idoc.URL).startsWith(READER)) return;
        const btn = node.closest(".toolbar .toolbar-button"), words = tip.getAttribute("label");
        // The words of the button itself, not of something Weavero puts in it.
        if (!btn || !words || btn.getAttribute("title") !== words) return;
        const lp = wvLivePlugin() as TipPlugin | null, reader = lp && lp._findReaderForDoc(idoc);
        if (!lp || !reader) return;
        const ir = reader._internalReader, mac = !!Zotero.isMac;
        const tool = ["find", "highlight", "underline", "note", "text", "area", "ink"].find((c) => btn.classList.contains(c)) || "";
        const key = wvTipKey(btn.id, tool, { type: String(reader.type || reader._type || ""), mac, paginated: !!ir && ir.flowMode === "paginated",
            readingMode: lp._wvReadingModeActive(reader), readAloud: !!(ir && ir._readAloudManager && ir._readAloudManager.active) });
        if (key) tip.setAttribute("label", wvTipWithKey(words, wvTipKeyName(key, mac)));
    }
    catch (err) { Zotero.logError(err as Error); }
}

/** One listener on a main or reader window's document. */
export function wvTipKeysWire(win: Window, tag: string): void {
    wvListen(win.document, LISTENER, "popupshowing", onShowing, { mozSystemGroup: true }, tag);
}
