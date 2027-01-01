// WV-TEMP-NOTEROOT (no forum thread yet; memory study, 2026-12-30): the side pane of a closed tab stayed in memory.
// Zotero's note editor (elements/noteEditor.js connectedCallback, 10.0.11 and 11.0) registers itself with the window's
// translations (`document.l10n.connectRoot(this)`) and with its `unload` (a listener without a name), and undoes neither.
// The one of an Attachment section holds the button beside it, whose listener holds the section, whose neighbours are all
// the sections of the pane: about 0.24 MB for each reader tab opened and closed, 0.45 with the plugin's sections in it. The
// `unload` listener is out of reach, so the editor is taken out of what it was in: alone, it holds next to nothing.
// Retire when noteEditor.js lets go of both itself.
import { wvAbs4Gone } from "./abstract-lines";

/** The parts of a pane that something outside the pane still holds once it is gone. */
const HELD = "#attachment-note-editor, abstract-box";

/** The parts of a removed node to let go of, if it is gone for good. A node that was only moved is connected again by the time
 *  the observer is told. */
function wvPaneGoneParts(node: Element): Element[] {
    if (node.isConnected) return [];
    const parts = node.firstElementChild ? Array.from(node.querySelectorAll(HELD)) : [];
    if (node.matches(HELD)) parts.push(node);
    return parts;
}

/** Zotero's note editor of a pane that is gone, let go of. */
function wvNoteEditorGone(editor: Element): void {
    try { editor.ownerDocument.l10n?.disconnectRoot(editor); }
    catch (e) { Zotero.logError(e as Error); }
    editor.remove();
}

/** A node taken out of a main window (the pane observer, pane.ts). An item pane gone for good -- a closed reader tab's, contextPane.js
 *  _removeItemContext -- is let go of: by the section lock, whose observers held it and the reader preview in it (a closed reader's
 *  documents stayed alive on Zotero 10, reader-leak spec, 2026-11-22), and by the pin anchor, whose size watch held it by each section.
 *  Zotero empties a pane it removes, and each section it builds again, so their parts come here one by one. */
export function wvPaneNodeGone(plugin: { _wvPaneLockUnwireDet(det: Node): void; _wvUnfixPinAnchor(det: Node): void }, node: Node): void {
    if (node.nodeType !== 1 || node.isConnected) return;
    const el = node as Element;
    if (el.localName === "item-details") {
        try { plugin._wvPaneLockUnwireDet(el); }
        catch (e) { Zotero.logError(e as Error); }
        plugin._wvUnfixPinAnchor(el);
    }
    for (const part of wvPaneGoneParts(el)) {
        if (part.localName === "abstract-box") wvAbs4Gone(part);
        else wvNoteEditorGone(part);
    }
}
