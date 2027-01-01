// A tag's name in the Tags of the researchers' right pane, changed where it stands, as in Zotero's own Tags section (MJT 2026-12-31:
// "For the researchers tags, why not do the same as item tags?"). Zotero's own element, <editable-text> (elements/editableText.js), as
// its tagsBox.js uses it: a click opens it, Enter or a click elsewhere saves, Escape gives the name back; emptied, the tag goes. The
// focus then goes to the researchers' list, where Zotero's goes to the items'. Only this researcher's tag changes: the tag of every
// researcher is renamed from the selector (people-tags.ts _wvPeopleTagRename).

import { wvLivePlugin } from "../lib/live";
import { wvL10n } from "../lib/l10n";
import type { WvPpRecord } from "../lib/people-record";
import { WV_PP_TABLE_ID } from "./people-table";

/** What the pane's code answers here (people.ts, people-tags.ts). */
interface TagHost {
    _wvPeopleViewOf(win: Window): { tagEdit?: WvPpTagEditing | null } | null;
    _wvPeopleRootOf(win: Window): Element | null;
    _wvPeopleTagEdit(win: Window, id: string, from: string, text: string): Promise<boolean>;
    _wvPeoplePaneTagAdd(win: Window, id: string, on: boolean, focus?: boolean | "list"): void;
}
/** A tag's name being changed: whose, which, and what is typed. Kept in the view, so a redraw of the tab loses nothing. */
export interface WvPpTagEditing { id: string; name: string; text: string }
type EditableText = XULElement & { value: string; initialValue: string };

/** What Zotero's own Tags section does without its state (tagsBox.js, the prototype of its element). */
interface ZoteroTags { makeMultiline?(editable: Element, value: string): void; openTagSplitterWindow?(tags: string, delimiter: string, textbox: { value: string }): void }
const zoteroTags = (win: Window): ZoteroTags => { const C = win.customElements.get("tags-box"); return C ? C.prototype as unknown as ZoteroTags : {}; };

/** The text of a tag's field with what is pasted in its place, when that is several lines: one tag each. Else null. */
export function wvPpTagPastedLines(e: ClipboardEvent, inp: HTMLInputElement): string | null {
    const str = e.clipboardData ? e.clipboardData.getData("text") : "";
    if (!/[\r\n]/.test(str.trim())) return null;
    const at = inp.selectionStart ?? inp.value.length, to = inp.selectionEnd ?? at;
    return (inp.value.slice(0, at) + str + inp.value.slice(to)).replace(/\r\n?/g, "\n").trim();
}

/** "a, b" or "a; b" pasted: Zotero's own window asks how to split it (tagsBox.js handlePaste, openTagSplitterWindow). Its answer, one tag
 *  per line; "" when it was closed without one; null when the text is not of that kind, and the paste goes on. */
export function wvPpTagSplit(win: Window, e: ClipboardEvent, inp: HTMLInputElement): string | null {
    const Z = zoteroTags(win), at = inp.selectionStart ?? inp.value.length, to = inp.selectionEnd ?? at;
    const text = inp.value.slice(0, at) + (e.clipboardData ? e.clipboardData.getData("text") : "") + inp.value.slice(to);
    const m = /[\p{L}\p{N}]+\s*(,|;)\s*[\p{L}\p{N}]+/iu.exec(text);
    if (!m || !Z.openTagSplitterWindow) return null;
    e.preventDefault();
    const box = { value: text.trim() };
    Z.openTagSplitterWindow(text, m[1], box);
    return box.value;
}

const live = (): TagHost | null => wvLivePlugin() as TagHost | null;

/** The name `name` of `rec`'s tag in the row `parent`. Returns what gives the name back, nothing saved (the row's minus pressed). */
export function wvPpTagLabel(win: Window, parent: Element, rec: WvPpRecord, name: string): () => void {
    const doc = win.document, lab = doc.createXULElement("editable-text") as EditableText;
    const view = () => { const lp = live(); return lp && lp._wvPeopleViewOf(win); };
    const mine = (e: WvPpTagEditing | null | undefined): e is WvPpTagEditing => !!e && e.id === rec.id && e.name === name;
    lab.className = "wv-pp-taglabel";
    lab.setAttribute("tight", "true");
    lab.setAttribute("title", name);
    lab.setAttribute("data-wv-pp-focus", "tagname-" + name);
    wvL10n(lab, "tag-field");
    const v = view(), had = v && v.tagEdit;
    const show = (text: string) => { lab.toggleAttribute("nowrap", !text.includes("\n")); lab.toggleAttribute("multiline", text.includes("\n")); lab.value = text; };
    show(mine(had) ? had.text : name);
    parent.appendChild(lab);
    const inside = () => lab.contains(doc.activeElement);
    const toList = () => { const lp = live(), r = lp && lp._wvPeopleRootOf(win), t = r && r.querySelector<HTMLElement>("#" + WV_PP_TABLE_ID); if (t) t.focus(); };
    /** The change ends with `text` (the name itself: nothing changes). Twice is once: the tag is no longer there. */
    const end = (text: string) => {
        const lp = live(), vv = view();
        if (vv && mine(vv.tagEdit)) vv.tagEdit = null;
        if (text.trim() === name) { if (lab.value !== name || lab.hasAttribute("multiline")) show(name); return; }
        if (!lp) return;
        lp._wvPeopleTagEdit(win, rec.id, name, text).then((did) => {
            if (!did) { if (lab.isConnected && !inside()) show(name); return; }
            // The redraw took the row the focus had gone to (Tab to its minus).
            const ae = doc.activeElement;
            if (!ae || ae === doc.body || ae === doc.documentElement) toList();
        }).catch((e: unknown) => Zotero.logError(e as Error));
    };
    lab.addEventListener("input", (e: Event) => { const vv = view(); if (vv) vv.tagEdit = { id: rec.id, name, text: (e.target as HTMLInputElement).value }; });
    // Before the element's own keys: after a redraw it would take what was typed for the name to give back.
    lab.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key === "Escape") lab.initialValue = name;
        // Shift+Enter: saved, and a new row (tagsBox.js handleKeyDown -> addNew).
        else if (e.key === "Enter" && e.shiftKey && !lab.hasAttribute("multiline")) {
            e.preventDefault();
            e.stopPropagation();
            end(lab.value);
            const lp = live();
            if (lp) lp._wvPeoplePaneTagAdd(win, rec.id, true);
        }
    }, true);
    // Several lines pasted: shown as Zotero shows them, Enter a new line, Shift+Enter saves.
    lab.addEventListener("paste", (e: ClipboardEvent) => {
        if (lab.hasAttribute("multiline")) return;
        const Z = zoteroTags(win), inp = e.target as HTMLInputElement, text = Z.makeMultiline ? wvPpTagPastedLines(e, inp) : null, vv = view();
        if (text === null) {
            const split = wvPpTagSplit(win, e, inp);
            // The window closed without an answer: the name's field is as it was.
            if (split) { show(name); end(split); }
            return;
        }
        e.preventDefault();
        if (vv) vv.tagEdit = { id: rec.id, name, text };
        win.setTimeout(() => { if (lab.isConnected && Z.makeMultiline) Z.makeMultiline(lab, text); }, 0);
    });
    // Both leave the field by themselves; the window not in front, no blur comes, so they are ended here too.
    lab.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        // Several lines: a new line, never the end (the element keeps this key to itself today: editableText.js _handleKeyDown).
        if (e.key === "Enter" && !e.shiftKey && lab.hasAttribute("multiline")) return;
        e.stopPropagation();
        end(e.key === "Enter" ? lab.value : name);
        if (!e.repeat) toList();
    });
    // On the next task, as the new row's field: what was pressed has the focus by then, and the save's redraw gives it back.
    lab.addEventListener("blur", () => { const text = lab.value; if (lab.isConnected) win.setTimeout(() => end(text), 0); });
    // Drawn again by something that did not give the focus back: what is typed is saved, as when the focus leaves.
    if (mine(had)) win.setTimeout(() => { const vv = view(); if (lab.isConnected && !inside() && vv && mine(vv.tagEdit)) end(vv.tagEdit.text); }, 0);
    return () => end(name);
}
