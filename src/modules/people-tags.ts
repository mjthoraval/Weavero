// Tags on researchers (MJT 2026-11-26: "I should also be able to tag authors,
// same as for the Zotero items"; his choices, asked the same day): Zotero's
// model, read in the mirror of zotero/zotero and reused as follows --
//   - the TAG SELECTOR at the bottom of the left pane, as under the
//     collections (containers/tagSelectorContainer.jsx, components/
//     tagSelector*.jsx, scss/components/_tagSelector.scss): the coloured tags
//     first, by position, then the tags of the researchers in view, by name; a
//     click selects or deselects a tag (Zotero's selector has no Ctrl or Alt
//     click: none here either); the selected tags combine with AND; the filter
//     box under the list (Zotero's "tagselector-search" string, case- and
//     accent-insensitive), its actions button (Zotero's filter icon) with
//     Deselect all; the tags of the selected researchers marked (MJT's wish:
//     not a Zotero feature);
//   - COLOURED tags (xpcom/data/tags.js): nine at most, an ordered list whose
//     index is the position; Zotero's palette and labels (elements/
//     colorPicker.js, its general.* strings); a dot per coloured tag on each
//     row, as the items list's swatches; the number keys 1-9 toggle that tag
//     on the selected researchers -- every one has it: off for all, else on
//     for all (toggleItemsListTags);
//   - tag NAMES: the researchers' own list; typing suggests the items' tags
//     too (Zotero.Tags.getAll, read only), one spelling across both;
//   - the page's tags (a chip each; in the edit mode a remove button and a
//     field with suggestions, as elements/tagsBox.js adds tags); the right
//     pane's, Zotero's own Tags section of the item pane (MJT 2026-12-02,
//     _wvPeoplePaneTags), the bar's Tag
//     menu for the checked researchers, the table's search finding tags, an
//     optional Tags column (lib/people-list.ts, people-table.ts).
// Stored in people.json (the record's `tags`, the store's `tagColors`), never
// in a library; nothing is synced. Per window: the selection and the filter
// text are the view's (people.ts), not saved.
//
// Mixed onto WeaveroPlugin.prototype after people-table.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr, wvL10n } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, wvActiveOption } from "../lib/dom";
import { wvFocusKeep } from "../lib/focus-keep";
import { wvMenuItem } from "../lib/menu";
import { wvAccelAny } from "../lib/keys";
import { wvMainWins } from "../lib/windows";
import { WvPpRecord } from "../lib/people-record";
import { WV_PP_TABLE_ID } from "./people-table";
import { wvPpKeep } from "./people-kept";
import { wvTtCompare } from "../lib/tabs-tags";
import type { WvTtChip } from "../lib/tabs-tags";
import { wvPpTagLabel, wvPpTagPastedLines, wvPpTagSplit } from "./people-tagrow";
import type { WvPpTagEditing } from "./people-tagrow";
import {
    WV_PP_TAG_PALETTE, WvPpTagColor,
    wvPpTagClean, wvPpTagColorRename, wvPpTagColorSet, wvPpTagCounts, wvPpTagLines, wvPpTagList, wvPpTagPaint, wvPpTagSet, wvPpTagSpelling, wvPpTagSwap,
    wvPpTagSuggest, wvPpTagToggle, wvPpTagsOf,
} from "../lib/people-tags";

declare const Zotero: any;
declare const Services: any;

const live = (): any => wvLivePlugin();
const MENU_TAG = "wv-pp-tagmenu";
const MENU_TAGSEL = "wv-pp-tagsel-menu";
const MENU_BULKTAG = "wv-pp-bulktag-menu";
/** Tag names in the order of Zotero's own lists: the coloured by position, the emoji, then its collation. Zotero.Tags.compareTagsOrder
 *  itself takes the colours of a LIBRARY, never the researchers': its two parts are Zotero's, put together by lib/tabs-tags.ts.
 *  Sorted plainly first: two names its collation holds equal ("pêche", "péché") keep one order in every list. */
function inZoteroOrder(names: string[], colors: WvPpTagColor[]): string[] {
    const U = Zotero.Utilities.Internal, coll = Zotero.getLocaleCollation(), at = new Map(colors.map((c, i): [string, number] => [c.name, i]));
    const chips = names.slice().sort().map((name): WvTtChip => ({ name, count: 0, colors: [], position: at.get(name) ?? null, emoji: !!(U.containsEmoji && U.containsEmoji(name)) }));
    return chips.sort((a, b) => wvTtCompare(a, b, (x, y) => coll.compareString(1, x, y))).map((c) => c.name);
}
/** The items' tag names are read again after this long (a suggestion's source). */
const ITEM_TAGS_TTL = 60000;
const FILTER_ICON = "chrome://zotero/skin/16/universal/filter.svg";

/** What the right pane sets on Zotero's collapsible-section
 *  (elements/collapsibleSection.js): its save and restore of the open state. */
interface WvZSection extends XULElement {
    _saveOpenState?: () => void;
    _restoreOpenState?: () => void;
}

/** A filled circle of `color` for a menu entry's icon. */
const swatch = (color: string) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="6" fill="' + color + '"/></svg>');

export const WV_PP_TAGS_CSS = `
/* The tag selector (scss/components/_tagSelector.scss's values): small tags, 1 x 4 px padding, 4-px corners;
   selected: the background's colour on fill-secondary; coloured: bold, a dot before the name. */
.wv-pp-tagsel { flex: 0 0 auto; max-height: 40%; min-height: 64px; display: flex; flex-direction: column; border-top: 1px solid var(--color-panedivider, rgba(127,127,127,.3)); }
.wv-pp-taglist { flex: 1 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 2px; padding: 9px 8px 8px; scrollbar-width: thin; }
.wv-pp-tagsep { flex: 0 0 100%; height: 4px; }
.wv-pp-tag { border-radius: 4px; cursor: pointer; font-size: 0.85em; line-height: 1.272727273; padding: 1px 4px; white-space: pre; overflow: hidden; text-overflow: ellipsis; max-width: 100%; box-sizing: border-box; color: var(--fill-primary, CanvasText); }
.wv-pp-tag:hover { background-color: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-tag:focus-visible { outline: 2px solid var(--color-focus-outline, var(--accent-blue, #4072e5)); outline-offset: -1px; }
.wv-pp-tag.selected { color: var(--material-background, Canvas); background-color: var(--fill-secondary, GrayText); }
.wv-pp-tag.selected:hover { opacity: .75; }
.wv-pp-tag.colored { font-weight: 600; }
.wv-pp-tag.colored::before { content: " "; display: inline-block; width: 0.636363636em; height: 0.636363636em; margin-inline-end: .272727273em; border-radius: 50%;
  background-color: var(--wv-pp-tagc, currentColor); vertical-align: -0.0909em; border: 1px solid transparent; }
.wv-pp-tag.colored.selected { background-color: var(--wv-pp-tagc, currentColor); }
.wv-pp-tag.colored.selected::before { border-color: var(--material-background, Canvas); }
.wv-pp-tag.disabled { opacity: .6; cursor: default; }
/* The tags of the selected researchers (MJT's wish). */
.wv-pp-tag.wv-pp-tag-hl:not(.selected) { box-shadow: inset 0 0 0 1px var(--fill-secondary, GrayText); }
.wv-pp-tagsel-none { color: var(--fill-secondary, GrayText); font-size: 0.85em; padding: 4px; }
.wv-pp-tagsel-filter { flex: none; display: flex; align-items: center; gap: 4px; margin: 0 8px; padding: 4px 0; border-top: 1px solid var(--color-panedivider, rgba(127,127,127,.3)); }
.wv-pp-tagsel-filter > .wv-pp-tagsel-search { flex: 1 1 auto; min-width: 0; margin: 0; }
.wv-pp-tagsel-actions { flex: none; appearance: none; margin: 0; padding: 3px 4px; border: 0; border-radius: 5px; background: transparent; display: inline-flex; align-items: center;
  -moz-context-properties: fill; fill: var(--fill-secondary, GrayText); cursor: default; }
.wv-pp-tagsel-actions:hover { background-color: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-tagsel-actions > img { width: 16px; height: 16px; }
/* A coloured tag's dot on a row (the items list's swatches). */
.wv-pp-tdots { display: inline-flex; gap: 2px; margin-inline-start: 6px; flex: none; }
.wv-pp-tdot { width: 0.92307692em; height: 0.92307692em; border-radius: 50%; background: var(--wv-pp-tagc, currentColor); }
/* The page's tags. */
.wv-pp-tagchips { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.wv-pp-tagchip { display: inline-flex; align-items: center; gap: 2px; padding: 1px 6px; border-radius: 10px; font-size: 0.92em;
  background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-tagchip.colored { font-weight: 600; }
.wv-pp-tagchip.colored::before { content: ""; width: 0.6em; height: 0.6em; border-radius: 50%; background: var(--wv-pp-tagc, currentColor); margin-inline-end: 2px; }
.wv-pp-tagchip > button { appearance: none; font: inherit; line-height: 1; border: none; background: transparent; color: inherit; padding: 0 2px; margin: 0; border-radius: 6px; cursor: default; }
.wv-pp-tagchip > button:hover { background: var(--fill-quinary, rgba(127,127,127,.25)); }
.wv-pp-tagadd { margin-top: 6px; max-width: 22em; }
.wv-pp-tagadd :is(input, textarea) { width: 100%; box-sizing: border-box; }
.wv-pp-tagadd textarea { display: block; resize: none; }
/* The right pane's Tags (_wvPeoplePaneTags): Zotero's own collapsible-section draws the header and the fold
   (scss/elements/_collapsibleSection.scss); the body takes tags-box's rows, whose rules Zotero keys on the element
   name tags-box (scss/elements/_tagsBox.scss), so they are written here with its values: the body 16 px in, a row
   a grid of the 12-px icon, the name and a 20-px button with 4-px gaps; the icon Zotero's 12-px tag.svg at the skin
   root in --accent-blue (a user tag), tag-fill.svg in the tag's colour for a coloured tag, its name bold; the
   button shown on hover or focus (_mixins.scss contains-toolbarbutton-show-on-hover); the name's box an
   editable-text's, tight (_editableText.scss). Contained: no line of it sets the pane's width (src-ts-ui.md). */
.wv-pp-pane > .wv-pp-sec.wv-pp-tagsbox { contain: inline-size; margin-top: 6px; }
/* The names in the window's own text colour, as the item pane's rows (they inherit the window's -moz-dialogtext,
   global-shared.css): the Researchers tab's root sets the 90 % --fill-primary, which drew them greyer than Zotero's
   (design review 2026-12-02, measured on the shots: 36 against 0 in light, 234 against 251 in dark). */
.wv-pp-tagsbody { display: flex; flex-direction: column; margin: 0; padding-inline-start: 16px; color: -moz-dialogtext; }
.wv-pp-tagrows { display: flex; flex-direction: column; }
.wv-pp-tagrow { display: grid; grid-template-columns: 12px 1fr 20px; align-items: center; column-gap: 4px; }
.wv-pp-tagrow > .wv-pp-tagicon { grid-column: 1; width: 12px; height: 12px; -moz-context-properties: fill;
  background: url("chrome://zotero/skin/tag.svg") center no-repeat; fill: var(--tag-color, var(--accent-blue)); }
.wv-pp-tagrow.colored > .wv-pp-tagicon { background-image: url("chrome://zotero/skin/tag-fill.svg"); }
.wv-pp-tagrow > .wv-pp-taglabel { grid-column: 2; min-width: 0; }
.wv-pp-tagrow.colored > .wv-pp-taglabel { font-weight: 600; }
.wv-pp-tagrow > toolbarbutton { grid-column: 3; margin-inline-start: auto; }
.wv-pp-tagrow > toolbarbutton > image { visibility: hidden; }
.wv-pp-tagrow:is(:hover, :focus-within) > toolbarbutton > image { visibility: inherit; }
.wv-pp-tagrow > .wv-pp-tagadd { grid-column: 2; min-width: 0; margin: 0; max-width: none; }
/* The new row's field: an editable-text's look (_editableText.scss .input: 1-px transparent border, 5-px corners,
   the tight padding; unfocused transparent, the quinary fill on hover; focused the material background and the
   1-px accent ring Zotero draws on every platform: its Windows rule, and focus-ring(true) elsewhere), not the
   native field, which stood taller than the rows. */
.wv-pp-tagrow > .wv-pp-tagadd :is(input, textarea) { appearance: none; margin: 0; font: inherit; line-height: inherit; color: inherit;
  padding: var(--editable-text-tight-padding-block, 1px) var(--editable-text-tight-padding-inline, 3px);
  border: 1px solid transparent; border-radius: 5px; background: transparent; outline: none; }
.wv-pp-tagrow > .wv-pp-tagadd :is(input, textarea):hover:not(:focus) { background: var(--fill-quinary); box-shadow: 0 0 0 1px var(--fill-quinary); }
.wv-pp-tagrow > .wv-pp-tagadd :is(input, textarea):focus { background: var(--material-background, Field); box-shadow: 0 0 0 1px var(--color-accent, AccentColor); }
`;

class _PeopleTagsMixin {
    [k: string]: any;

    // ---- the store ------------------------------------------------------------------------

    /** The coloured tags, in position order (people.json's `tagColors`). */
    _wvPeopleTagColors(): WvPpTagColor[] {
        const db = (this as any)._wvPeopleDB;
        return db && Array.isArray(db.tagColors) ? db.tagColors : [];
    }

    /** Every tag a researcher has, by name. */
    _wvPeopleTagNames(): string[] {
        return Array.from(wvPpTagCounts(this._wvPeopleAllSync()).keys());
    }

    /** A tag's colour set (`color` null: unset), at `position` or kept / last
     *  (Zotero.Tags.setColor); saved. False when a tenth would be coloured. */
    async _wvPeopleTagColorSet(win: any, name: string, color: string | null, position?: number): Promise<boolean> {
        await this._wvPeopleLoad();
        const db = (this as any)._wvPeopleDB;
        if (!db) return false;
        const next = wvPpTagColorSet(this._wvPeopleTagColors(), name, color, position);
        if (!next) {
            try { Services.prompt.alert(win, wvStr("weavero-people-tags", null, null), wvStr("weavero-people-tag-colors-full", null, null)); } catch (e) {}
            return false;
        }
        db.tagColors = next;
        await this._wvPeopleSave();
        return true;
    }

    /** The items' tag names, every library (Zotero.Tags.getAll: read only),
     *  kept a minute. */
    async _wvPeopleItemTags(): Promise<string[]> {
        const P: any = this;
        if (P._wvPpItemTags && Date.now() - P._wvPpItemTags.at < ITEM_TAGS_TTL) return P._wvPpItemTags.names;
        if (P._wvPpItemTagsLoading) return P._wvPpItemTagsLoading;
        P._wvPpItemTagsLoading = (async () => {
            const names = new Set<string>();
            for (const lib of Zotero.Libraries.getAll()) {
                if (lib.libraryType === "feed") continue;
                try { for (const t of await Zotero.Tags.getAll(lib.libraryID)) if (t && t.tag) names.add(String(t.tag)); } catch (e) {}
            }
            P._wvPpItemTags = { names: Array.from(names), at: Date.now() };
            return P._wvPpItemTags.names;
        })().finally(() => { P._wvPpItemTagsLoading = null; });
        return P._wvPpItemTagsLoading;
    }

    /** The items' tag names read so far ([] before the first read, which starts). */
    _wvPeopleItemTagsSync(): string[] {
        const P: any = this;
        if (!P._wvPpItemTags || Date.now() - P._wvPpItemTags.at >= ITEM_TAGS_TTL) this._wvPeopleItemTags().catch(() => {});
        return P._wvPpItemTags ? P._wvPpItemTags.names : [];
    }

    /** `name` on (true), off (false) or toggled (null: Zotero's number keys)
     *  for the researchers `ids`; saved. */
    async _wvPeopleTagApply(_win: any, ids: string[], name: string, on: boolean | null): Promise<WvPpRecord[]> {
        await this._wvPeopleLoad();
        const recs = ids.map((id) => this._wvPeopleGetRec(id)).filter(Boolean) as WvPpRecord[];
        const t = wvPpTagClean(name);
        if (!t || !recs.length) return [];
        const changed = on === null ? wvPpTagToggle(recs, t).changed : wvPpTagSet(recs, t, on);
        if (changed.length) await this._wvPeopleSave(changed);
        return changed;
    }

    /** What is typed in a tag field added to ONE researcher: a tag, or one per line; saved once. */
    async _wvPeopleTagTyped(_win: Window, id: string, text: string): Promise<void> {
        await this._wvPeopleLoad();
        const rec: WvPpRecord | null = this._wvPeopleGetRec(id);
        let changed = false;
        if (rec) for (const line of wvPpTagLines(text)) if (wvPpTagSet([rec], this._wvPeopleTagSpell(line), true).length) changed = true;
        if (changed) await this._wvPeopleSave([rec]);
    }

    /** ONE researcher's tag `from` changed to what is typed, empty: removed (tagsBox.js saveTag, item.replaceTag); saved. One spelling:
     *  as another researcher or an item has it; the only one with it may change its accents. False: nothing changed. */
    async _wvPeopleTagEdit(_win: Window, id: string, from: string, text: string): Promise<boolean> {
        await this._wvPeopleLoad();
        const rec: WvPpRecord | null = this._wvPeopleGetRec(id), tags = wvPpTagsOf(rec);
        if (!rec || !tags.includes(from)) return false;
        const shared = (this._wvPeopleAllSync() as WvPpRecord[]).some((r) => r.id !== id && wvPpTagsOf(r).includes(from));
        const names = this._wvPeopleTagNames().filter((n) => shared || n !== from), items = this._wvPeopleItemTagsSync();
        const to: string[] = [];
        for (const line of wvPpTagLines(text)) to.push(wvPpTagSpelling(line, [...to, ...names], items, shared ? undefined : from));
        const next = wvPpTagSwap(tags, from, to);
        if (next.length === tags.length && next.every((t, i) => t === tags[i])) return false;
        if (next.length) rec.tags = next; else delete rec.tags;
        await this._wvPeopleSave([rec]);
        return true;
    }

    /** One spelling (MJT's choice): as a researcher's tag first, else as an item's. */
    _wvPeopleTagSpell(name: string): string {
        return wvPpTagSpelling(name, this._wvPeopleTagNames(), this._wvPeopleItemTagsSync());
    }

    // ---- the selector ---------------------------------------------------------------------

    /** A tag selected or deselected in the selector (a page open goes back to
     *  the table it filters). */
    _wvPeopleTagSel(win: any, name: string) {
        const v = this._wvPeopleViewOf(win);
        if (!v) return;
        const sel = new Set<string>(v.tagSel || []);
        if (sel.has(name)) sel.delete(name); else sel.add(name);
        v.tagSel = Array.from(sel);
        if (v.sel || (v.view && v.view !== "table")) { wvPpKeep(win, v); v.sel = null; v.view = "table"; v.editing = null; v.nameEdit = null; v.evEdit = null; v.evForm = null; v.pageEdit = false; v.pageEditFor = null; }
        this._wvPeopleTabRender(win);
    }

    /** Deselect all. */
    _wvPeopleTagSelClear(win: any) {
        const v = this._wvPeopleViewOf(win);
        if (!v) return;
        v.tagSel = [];
        this._wvPeopleTabRender(win);
    }

    /** The researchers the selection acts on: the checked rows, else the row
     *  selected (the right pane's), else none. */
    _wvPeopleTagTargets(win: any): string[] {
        const v = this._wvPeopleViewOf(win);
        if (!v) return [];
        if (v.checked && v.checked.size) return Array.from(v.checked as Set<string>);
        try {
            const tree = this._wvPeopleTableOf(win);
            const ids = this._wvPeopleTableIds(win);
            if (tree && tree.selection && tree.selection.count && tree.selection.focused >= 0 && ids[tree.selection.focused]) return [ids[tree.selection.focused]];
        } catch (e) {}
        return v.paneSel ? [v.paneSel] : [];
    }

    /** A number key (1-9) on the table: the coloured tag at that position
     *  toggled on the selected researchers. False when no tag has that position. */
    _wvPeopleTagKey(win: any, n: number): boolean {
        const c = this._wvPeopleTagColors()[n - 1];
        if (!c) return false;
        const ids = this._wvPeopleTagTargets(win);
        if (ids.length) this._wvPeopleTagApply(win, ids, c.name, null).catch((e: any) => Zotero.debug("[Weavero] people tag key err: " + e));
        return true;
    }

    /** The selector, at the bottom of the left pane: the tags, then the filter
     *  box and the actions button. Its scope: the researchers the table shows. */
    _wvPeopleRenderTagSel(win: any, side: any, v: any) {
        const doc = win.document;
        const scope: WvPpRecord[] = this._wvPeopleTableRows(win);
        const colors = this._wvPeopleTagColors();
        const entries = wvPpTagList(scope, colors, v.tagSel || [], v.tagQ || "", (names) => inZoteroOrder(names, []));
        // The tags of the selected researchers, marked.
        const hl = new Set<string>();
        for (const id of this._wvPeopleTagTargets(win)) for (const t of wvPpTagsOf(this._wvPeopleGetRec(id))) hl.add(t);
        const box = wvHtmlEl(doc, "div", "wv-pp-tagsel", undefined, side);
        const list = wvHtmlEl(doc, "div", "wv-pp-taglist", undefined, box);
        list.setAttribute("role", "group");
        list.setAttribute("aria-label", wvStr("weavero-people-tags", null, null));
        if (!entries.length) wvHtmlEl(doc, "div", "wv-pp-tagsel-none", wvStr("weavero-people-tagsel-none", null, null), list);
        let sep = false;
        for (const t of entries) {
            if (!sep && t.color == null && entries[0].color != null) { wvHtmlEl(doc, "div", "wv-pp-tagsep", undefined, list); sep = true; }
            const el = wvHtmlEl(doc, "div", "wv-pp-tag", undefined, list);
            el.setAttribute("data-wv-pp-tag", t.name);
            el.setAttribute("data-wv-pp-focus", "tag-" + t.name);
            el.setAttribute("role", "checkbox");
            el.setAttribute("tabindex", "0");
            el.setAttribute("aria-checked", t.selected ? "true" : "false");
            if (t.disabled) { el.classList.add("disabled"); el.setAttribute("aria-disabled", "true"); }
            if (t.selected) el.classList.add("selected");
            if (hl.has(t.name)) el.classList.add("wv-pp-tag-hl");
            if (t.color) {
                el.classList.add("colored");
                el.setAttribute("data-color", t.color);
                el.style.setProperty("--wv-pp-tagc", wvPpTagPaint(t.color));
            }
            wvHtmlEl(doc, "span", undefined, t.name, el);
            el.setAttribute("title", t.name);
            const name = t.name;
            const pick = () => { if (el.classList.contains("disabled")) return; const lp: any = live(); if (lp) lp._wvPeopleTagSel(win, name); };
            el.addEventListener("click", pick);
            el.addEventListener("keydown", (e: any) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
            el.addEventListener("contextmenu", (e: any) => { e.preventDefault(); const lp: any = live(); if (lp) lp._wvPeopleTagMenu(win, name, e.screenX, e.screenY); });
        }
        const pane = wvHtmlEl(doc, "div", "wv-pp-tagsel-filter", undefined, box);
        const s = doc.createXULElement("search-textbox");
        s.className = "wv-pp-tagsel-search";
        s.setAttribute("data-wv-pp-focus", "tagsearch");
        // Zotero's own string (zotero.ftl tagselector-search: "Filter Tags").
        s.setAttribute("data-l10n-id", "tagselector-search");
        s.setAttribute("data-l10n-attrs", "placeholder");
        if (v.tagQ) s.setAttribute("value", v.tagQ);
        pane.appendChild(s);
        try { if (v.tagQ && s.value !== v.tagQ) s.value = v.tagQ; } catch (e) {}
        // As the table's search: a field the redraw replaced is ignored.
        const onFilter = () => { if (!s.isConnected) return; const lp: any = live(); const vv = lp && lp._wvPeopleViewOf(win); if (!lp || !vv || vv.ime) return; const val = String(s.value || ""); if (val === (vv.tagQ || "")) return; vv.tagQ = val; lp._wvPeopleTabRender(win); };
        s.addEventListener("input", onFilter);
        s.addEventListener("command", onFilter);
        s.addEventListener("wv-composed", onFilter);
        const act = wvHtmlEl(doc, "button", "wv-pp-tagsel-actions", undefined, pane);
        act.setAttribute("type", "button");
        act.setAttribute("data-wv-pp-act", "tagsel-actions");
        const tip = wvStr("weavero-people-tagsel-actions", null, "title");
        act.setAttribute("title", tip);
        act.setAttribute("aria-label", tip);
        act.setAttribute("aria-haspopup", "menu");
        const img = wvHtmlEl(doc, "img", undefined, undefined, act);
        img.setAttribute("src", FILTER_ICON);
        img.setAttribute("alt", "");
        act.addEventListener("click", () => {
            const lp: any = live();
            if (!lp) return;
            lp._wvPeopleMenuAt(win, MENU_TAGSEL, act, 0, 0, (pop: any) => {
                wvMenuItem(doc, { l10n: { id: "weavero-people-tagsel-deselect" }, attrs: { "data-wv-pp-tagsel": "deselect" }, disabled: !(v.tagSel && v.tagSel.length),
                    onCommand: () => { const lp2: any = live(); if (lp2) lp2._wvPeopleTagSelClear(win); } }, pop);
            });
        });
    }

    /** A tag's menu (a right-click in the selector): its colour (Zotero's
     *  palette) and position, Remove color, Rename, Delete. */
    _wvPeopleTagMenu(win: any, name: string, x: number, y: number): any {
        const doc = win.document;
        const colors = this._wvPeopleTagColors();
        const at = colors.findIndex((c) => c.name === name);
        const sub = (act: string, attrs: Record<string, string>, fill: (p: any) => void, parent: any) => {
            const m = doc.createXULElement("menu");
            wvL10n(m, "weavero-people-tag-menu", { act });
            for (const k of Object.keys(attrs)) m.setAttribute(k, attrs[k]);
            const p = doc.createXULElement("menupopup");
            fill(p);
            m.appendChild(p);
            parent.appendChild(m);
            return m;
        };
        return this._wvPeopleMenuAt(win, MENU_TAG, null, x, y, (pop: any) => {
            sub("color", { "data-wv-pp-tagmenu": "color" }, (p: any) => {
                for (const c of WV_PP_TAG_PALETTE) {
                    let label = c.color;
                    try { label = Zotero.getString(c.label) || c.color; } catch (e) {}
                    const mi = wvMenuItem(doc, { label, image: swatch(c.color), attrs: { "data-wv-pp-tagcolor": c.color },
                        onCommand: () => { const lp: any = live(); if (lp) return lp._wvPeopleTagColorSet(win, name, c.color); } }, p);
                    if (at >= 0 && colors[at].color === c.color) { mi.setAttribute("type", "radio"); wvSetBoolAttr(mi, "checked", true); }
                }
            }, pop);
            if (at >= 0) {
                sub("position", { "data-wv-pp-tagmenu": "position" }, (p: any) => {
                    for (let i = 0; i < colors.length; i++) {
                        const mi = wvMenuItem(doc, { label: String(i + 1), attrs: { "data-wv-pp-tagpos": String(i + 1), type: "radio" },
                            onCommand: () => { const lp: any = live(); if (lp) return lp._wvPeopleTagColorSet(win, name, colors[at].color, i); } }, p);
                        if (i === at) wvSetBoolAttr(mi, "checked", true);
                    }
                }, pop);
                wvMenuItem(doc, { l10n: { id: "weavero-people-tag-menu", args: { act: "nocolor" } }, attrs: { "data-wv-pp-tagmenu": "nocolor" },
                    onCommand: () => { const lp: any = live(); if (lp) return lp._wvPeopleTagColorSet(win, name, null); } }, pop);
            }
            pop.appendChild(doc.createXULElement("menuseparator"));
            wvMenuItem(doc, { l10n: { id: "weavero-people-tag-menu", args: { act: "rename" } }, attrs: { "data-wv-pp-tagmenu": "rename" },
                onCommand: () => { const lp: any = live(); if (lp) return lp._wvPeopleTagRename(win, name); } }, pop);
            wvMenuItem(doc, { l10n: { id: "weavero-people-tag-menu", args: { act: "delete" } }, attrs: { "data-wv-pp-tagmenu": "delete" },
                onCommand: () => { const lp: any = live(); if (lp) return lp._wvPeopleTagDelete(win, name); } }, pop);
        });
    }

    /** The selected tags of every main window's list: a tag renamed or deleted in one window, still selected in another,
     *  left that one's list empty. */
    _wvPeopleTagSelEach(f: (sel: string[]) => string[]) {
        for (const w of wvMainWins()) { const v = this._wvPeopleViewOf(w); if (v && v.tagSel) v.tagSel = f(v.tagSel); }
    }

    /** A tag renamed for every researcher (`to`: else asked), its colour and
     *  selection following; merged into a tag of that name already there. */
    async _wvPeopleTagRename(win: any, from: string, to?: string): Promise<boolean> {
        let next = to;
        if (next == null) {
            const val: any = { value: from };
            let ok = false;
            try { ok = Services.prompt.prompt(win, wvStr("weavero-people-tags", null, null), wvStr("weavero-people-tag-rename-prompt", { name: from }, null), val, null, {}); } catch (e) {}
            if (!ok) return false;
            next = String(val.value || "");
        }
        const t = wvPpTagSpelling(next, this._wvPeopleTagNames().filter((n) => n !== from), this._wvPeopleItemTagsSync(), from);
        if (!t || t === from) return false;
        await this._wvPeopleLoad();
        const changed: WvPpRecord[] = [];
        for (const r of this._wvPeopleAllSync()) {
            const tags = wvPpTagsOf(r);
            if (!tags.includes(from)) continue;
            const out: string[] = [];
            for (const x of tags) { const y = x === from ? t : x; if (!out.includes(y)) out.push(y); }
            r.tags = out;
            changed.push(r);
        }
        const db = (this as any)._wvPeopleDB;
        if (db) db.tagColors = wvPpTagColorRename(this._wvPeopleTagColors(), from, t);
        this._wvPeopleTagSelEach((sel) => Array.from(new Set(sel.map((x) => (x === from ? t : x)))));
        await this._wvPeopleSave(changed);
        return true;
    }

    /** A tag taken from every researcher (asked first unless `ask` false), its
     *  colour too. */
    async _wvPeopleTagDelete(win: any, name: string, ask = true): Promise<boolean> {
        await this._wvPeopleLoad();
        const recs = this._wvPeopleAllSync().filter((r: WvPpRecord) => wvPpTagsOf(r).includes(name));
        if (ask) {
            let ok = false;
            try { ok = Services.prompt.confirm(win, wvStr("weavero-people-tags", null, null), wvStr("weavero-people-tag-delete-ask", { name, count: recs.length }, null)); } catch (e) {}
            if (!ok) return false;
        }
        const changed = wvPpTagSet(recs, name, false);
        const db = (this as any)._wvPeopleDB;
        if (db) db.tagColors = this._wvPeopleTagColors().filter((c) => c.name !== name);
        this._wvPeopleTagSelEach((sel) => sel.filter((x) => x !== name));
        await this._wvPeopleSave(changed);
        return true;
    }

    // ---- the rows, the bar ------------------------------------------------------------------

    /** A row's dots: its coloured tags, by position (the items list's swatches). */
    _wvPeopleTagDots(doc: any, parent: any, rec: WvPpRecord) {
        const tags = wvPpTagsOf(rec);
        if (!tags.length) return;
        const colored = this._wvPeopleTagColors().filter((c) => tags.includes(c.name));
        if (!colored.length) return;
        const box = wvHtmlEl(doc, "span", "wv-pp-tdots", undefined, parent);
        box.setAttribute("aria-hidden", "true");
        for (const c of colored) {
            const d = wvHtmlEl(doc, "span", "wv-pp-tdot", undefined, box);
            d.setAttribute("data-color", c.color);
            d.setAttribute("title", c.name);
            d.style.setProperty("--wv-pp-tagc", wvPpTagPaint(c.color));
        }
    }

    /** The bar's Tag menu for the checked researchers: each tag (checked when
     *  every one has it; a click toggles it as the number keys do), then New tag. */
    _wvPeopleBulkTagMenu(win: any, anchor: any): any {
        const v = this._wvPeopleViewOf(win);
        const ids: string[] = v && v.checked ? Array.from(v.checked as Set<string>) : [];
        const doc = win.document;
        const colors = this._wvPeopleTagColors();
        const names = this._wvPeopleTagNames();
        const order = inZoteroOrder(names, colors);
        const recs = ids.map((id) => this._wvPeopleGetRec(id)).filter(Boolean) as WvPpRecord[];
        return this._wvPeopleMenuAt(win, MENU_BULKTAG, anchor, 0, 0, (pop: any) => {
            for (const n of order) {
                const all = recs.length > 0 && recs.every((r) => wvPpTagsOf(r).includes(n));
                const c = colors.find((x) => x.name === n);
                const mi = wvMenuItem(doc, { label: n, attrs: { "data-wv-pp-bulktag": n, type: "checkbox", autocheck: "false" },
                    onCommand: () => { const lp: any = live(); if (lp) return lp._wvPeopleTagApply(win, ids, n, null); } }, pop);
                if (c) mi.setAttribute("style", "font-weight: 600");
                wvSetBoolAttr(mi, "checked", all);
            }
            if (order.length) pop.appendChild(doc.createXULElement("menuseparator"));
            wvMenuItem(doc, { l10n: { id: "weavero-people-bulk-tag-new" }, attrs: { "data-wv-pp-bulktag-new": "true" },
                onCommand: () => { const lp: any = live(); if (lp) return lp._wvPeopleBulkTagAdd(win); } }, pop);
        });
    }

    /** New tag for the checked researchers (`name`: else asked), in the one
     *  spelling. */
    async _wvPeopleBulkTagAdd(win: any, name?: string): Promise<WvPpRecord[]> {
        const v = this._wvPeopleViewOf(win);
        const ids: string[] = v && v.checked ? Array.from(v.checked as Set<string>) : [];
        if (!ids.length) return [];
        let typed = name;
        if (typed == null) {
            await this._wvPeopleItemTags().catch(() => []);
            const val: any = { value: "" };
            let ok = false;
            try { ok = Services.prompt.prompt(win, wvStr("weavero-people-tags", null, null), wvStr("weavero-people-tag-new-prompt", null, null), val, null, {}); } catch (e) {}
            if (!ok) return [];
            typed = String(val.value || "");
        }
        const t = this._wvPeopleTagSpell(typed);
        if (!t) return [];
        return this._wvPeopleTagApply(win, ids, t, true);
    }

    // ---- the page -------------------------------------------------------------------------

    /** The tags of `rec` in the order every Tags list shows them, as the item pane's Tags. */
    _wvPeopleTagsSorted(rec: WvPpRecord): string[] { return inZoteroOrder(wvPpTagsOf(rec), this._wvPeopleTagColors()); }

    /** The page's Tags: a chip each (coloured first, by position); in the edit
     *  mode a remove button on each and a field adding one, with suggestions
     *  -- the researchers' tags, then the items'. Nothing in the view mode
     *  when there is no tag. (The right pane draws Zotero's Tags section
     *  instead: _wvPeoplePaneTags.) */
    _wvPeopleRenderTagsSec(win: any, col: any, rec: WvPpRecord, v: any) {
        const doc = win.document;
        const edit = !!(v && v.pageEdit);
        const tags = this._wvPeopleTagsSorted(rec);
        if (!edit && !tags.length) return;
        const colors = this._wvPeopleTagColors();
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, col);
        sec.setAttribute("data-wv-pp-sec", "tags");
        wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-tags", null, null), sec);
        const chips = wvHtmlEl(doc, "div", "wv-pp-tagchips", undefined, sec);
        for (const t of tags) {
            const chip = wvHtmlEl(doc, "span", "wv-pp-tagchip", undefined, chips);
            chip.setAttribute("data-wv-pp-tag", t);
            const c = colors.find((x) => x.name === t);
            if (c) { chip.classList.add("colored"); chip.setAttribute("data-color", c.color); chip.style.setProperty("--wv-pp-tagc", wvPpTagPaint(c.color)); }
            wvHtmlEl(doc, "span", undefined, t, chip);
            if (!edit) continue;
            const x = wvHtmlEl(doc, "button", undefined, "×", chip);
            x.setAttribute("type", "button");
            x.setAttribute("data-wv-pp-tagdel", "true");
            const tip = wvStr("weavero-people-tag-remove", { name: t }, null);
            x.setAttribute("title", tip);
            x.setAttribute("aria-label", tip);
            x.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleTagApply(win, [rec.id], t, false).catch(() => {}); });
        }
        if (!chips.firstChild) chips.remove();
        if (!edit) return;
        const box = this._wvPeopleTagField(win, sec, rec, false);
        const inp = box.querySelector("input");
        if (inp) inp.setAttribute("placeholder", wvStr("weavero-people-tag-add", null, "placeholder"));
    }

    /** A field adding a tag to `rec` (Enter, or a suggestion picked), with
     *  suggestions -- the researchers' tags, then the items' --, in `parent`:
     *  the page's edit mode, or the right pane's new row (`inPane`). What was
     *  typed survives a redraw of the tab (the view's tagDraft). Returns the
     *  field's box. */
    _wvPeopleTagField(win: Window, parent: Element, rec: WvPpRecord, inPane: boolean): HTMLElement {
        const doc = win.document;
        const box: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-pickbox wv-pp-tagadd", undefined, parent);
        const view: { tagDraft?: { id: string; pane: boolean; text: string } | null } | null = this._wvPeopleViewOf(win);
        const draft = view && view.tagDraft && view.tagDraft.id === rec.id && view.tagDraft.pane === inPane ? view.tagDraft.text : "";
        // Several lines pasted (below): shown on several, one tag each, as Zotero's makeMultiline. Enter is then a new line.
        const lines = draft.split("\n").length, multi = lines > 1;
        const inp: HTMLInputElement = wvHtmlEl(doc, multi ? "textarea" : "input", undefined, undefined, box);
        if (multi) inp.setAttribute("rows", String(Math.min(lines + 1, 8))); else inp.setAttribute("type", "text");
        inp.setAttribute("data-wv-pp-focus", "tagadd");
        inp.setAttribute("aria-label", wvStr("weavero-people-tag-add", null, "placeholder"));
        if (!multi) for (const [k, x] of [["role", "combobox"], ["aria-autocomplete", "list"], ["aria-expanded", "false"]]) inp.setAttribute(k, x);
        // What was typed before a redraw of the tab took the field away (the
        // view's tagDraft): the new field starts from it. The redraw gives the
        // focus and the caret back (people.ts _wvPeopleTabRender), and the
        // focus opens the suggestions again.
        if (draft) inp.value = draft;
        const keepDraft = () => {
            const lp = live(); const vv = lp && lp._wvPeopleViewOf(win);
            if (vv) vv.tagDraft = inp.value ? { id: rec.id, pane: inPane, text: inp.value } : null;
        };
        // Not a <datalist>: Zotero's main window never shows one (the Links' add row).
        const pick: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-pick", undefined, box);
        pick.setAttribute("role", "listbox");
        pick.hidden = true;
        let opts: Array<{ el: HTMLElement; name: string }> = [];
        let active = -1;
        const close = () => { pick.hidden = true; active = -1; inp.setAttribute("aria-expanded", "false"); wvActiveOption(inp, pick, null); };
        const setActive = (i: number) => { active = i; opts.forEach((o, j) => o.el.setAttribute("aria-selected", j === i ? "true" : "false")); wvActiveOption(inp, pick, opts[i] ? opts[i].el : null); };
        const choose = (name: string) => {
            close();
            const lp = live();
            if (!lp || !name.trim()) return;
            inp.value = "";
            keepDraft();
            lp._wvPeopleTagTyped(win, rec.id, name).catch((e: unknown) => Zotero.logError(e as Error));
            // Back to one line, also when nothing was new.
            if (multi) lp._wvPeopleTabRender(win);
        };
        const fill = () => {
            const lp = live();
            if (!lp) return;
            pick.textContent = "";
            opts = [];
            active = -1;
            wvActiveOption(inp, pick, null);
            if (multi || !inp.value.trim()) { close(); return; }
            const list: Array<{ name: string; from: string }> = wvPpTagSuggest(inp.value, lp._wvPeopleTagNames(), lp._wvPeopleItemTagsSync(), wvPpTagsOf(lp._wvPeopleGetRec(rec.id)));
            for (const s of list) {
                const o: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-pickopt", undefined, pick);
                o.setAttribute("role", "option");
                o.setAttribute("aria-selected", "false");
                o.setAttribute("data-wv-pp-tagsugg", s.name);
                o.setAttribute("data-from", s.from);
                wvHtmlEl(doc, "div", "wv-pp-rowname", s.name, o);
                o.addEventListener("mousedown", (e: MouseEvent) => { e.preventDefault(); });
                o.addEventListener("click", () => { try { choose(s.name); } catch (e) {} });
                opts.push({ el: o, name: s.name });
            }
            pick.hidden = !opts.length;
            inp.setAttribute("aria-expanded", opts.length ? "true" : "false");
        };
        inp.addEventListener("focus", () => {
            const lp = live();
            if (lp) lp._wvPeopleItemTags().then(() => { if (inp.isConnected && inp.value.trim()) fill(); }).catch(() => {});
        });
        inp.addEventListener("blur", () => { try { close(); } catch (e) {} });
        inp.addEventListener("input", () => { try { keepDraft(); fill(); } catch (e) {} });
        inp.addEventListener("paste", (e: ClipboardEvent) => {
            const lp = live(), vv = lp && lp._wvPeopleViewOf(win);
            if (multi || !vv) return;
            const text = wvPpTagPastedLines(e, inp);
            if (text === null) {
                const split = wvPpTagSplit(win, e, inp);
                // Its answer is saved at once; closed without one, what was typed before the paste stays.
                if (split) choose(split);
                return;
            }
            e.preventDefault();
            vv.tagDraft = { id: rec.id, pane: inPane, text };
            lp._wvPeopleTabRender(win);
            const r = lp._wvPeopleRootOf(win), f: HTMLTextAreaElement | null = r && r.querySelector("textarea[data-wv-pp-focus='tagadd']");
            if (f) { f.focus(); f.setSelectionRange(text.length, text.length); }
        });
        inp.addEventListener("keydown", (e: KeyboardEvent) => {
            try {
                if (multi && (e.key === "ArrowDown" || e.key === "ArrowUp" || (e.key === "Enter" && !e.shiftKey))) { e.stopPropagation(); return; }
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    if (pick.hidden) { fill(); if (opts.length) setActive(e.key === "ArrowDown" ? 0 : opts.length - 1); return; }
                    if (!opts.length) return;
                    setActive(e.key === "ArrowDown" ? Math.min(active + 1, opts.length - 1) : Math.max(active - 1, 0));
                }
                else if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!pick.hidden && opts[active]) choose(opts[active].name);
                    else if (inp.value.trim()) choose(inp.value);
                    // The pane's field, empty: put away and the focus to the list, as Zotero's empty new
                    // row goes on Enter (tagsBox.js handleKeyDown -> saveTag); with Shift it stays (addNew).
                    // Not by a key held down: its repeats would then act on the list (Enter opens the page).
                    else if (inPane && !e.shiftKey) {
                        const lp = e.repeat ? null : live();
                        if (lp) lp._wvPeoplePaneTagAdd(win, rec.id, false, "list");
                    }
                }
                // The pane's field, a tag typed: added, and the field stays for the next one, as Zotero's does when the focus
                // leaves it by the key (tagsBox.js saveTag). Empty: Tab goes on.
                else if (e.key === "Tab" && inPane && inp.value.trim() && !wvAccelAny(e) && !e.altKey) {
                    e.preventDefault();
                    e.stopPropagation();
                    choose(!pick.hidden && opts[active] ? opts[active].name : inp.value);
                }
                else if (e.key === "Escape" && !pick.hidden) {
                    e.preventDefault();
                    e.stopPropagation();
                    close();
                }
                // The pane's field: Escape puts it away, what was typed with it --
                // Zotero's editable-text goes back to its first value (empty for a
                // new row, editableText.js) and the empty new row goes
                // (tagsBox.js saveTag), the focus to the list.
                else if (e.key === "Escape" && inPane) {
                    e.preventDefault();
                    e.stopPropagation();
                    const lp = e.repeat ? null : live();
                    if (lp) lp._wvPeoplePaneTagAdd(win, rec.id, false, "list");
                }
            }
            catch (err) {}
        });
        return box;
    }

    /** The right pane's Tags (MJT 2026-12-02: "The tags on the researchers
     *  should appear in the researcher pane", then, on its line with only a
     *  "+": "For tags, use the same kind of section as for the item pane of
     *  PDF files"): the item pane's Tags section, for every researcher, with
     *  no tag too. Zotero's own collapsible-section (elements/
     *  collapsibleSection.js) with the Tags section's pane id draws the
     *  header -- Zotero's Tags icon, "N Tags" (zotero.ftl section-tags), its
     *  "+" (extra-buttons="add") and its twisty -- and folds the body as in
     *  the item pane; no tag: its empty state (the twisty greyed, nothing to
     *  open). The body: a row per tag as tags-box draws one (elements/
     *  tagsBox.js addDynamicRow; WV_PP_TAGS_CSS) -- Zotero's 12-px tag icon,
     *  the name, Zotero's minus (zotero-clicky-minus) shown on hover --; "+"
     *  adds a new row with the icon and the field, as tagsBox.js newTag.
     *  Its open state is the window's own (the view's paneTagsOpen): the
     *  section's Zotero methods that read and write panes.<pane>.open are
     *  replaced on the element by a no-op -- the item pane's Tags section keeps
     *  its own state, and no pref of Zotero's is written for Weavero. No
     *  section menu: Zotero's acts on the item pane (Pin Section, Collapse
     *  Other Sections). The storage is the researchers' (people.json, through
     *  _wvPeopleTagApply), as the page's. */
    _wvPeoplePaneTags(win: Window, pane: Element, rec: WvPpRecord) {
        const doc = win.document;
        const v: { paneTagAdd?: string | null; paneTagsOpen?: boolean; tagDraft?: { id: string; pane: boolean; text: string } | null; tagEdit?: WvPpTagEditing | null } | null = this._wvPeopleViewOf(win);
        if (v && v.paneTagAdd && v.paneTagAdd !== rec.id) {
            // Another researcher shown with the field open: what was typed is
            // added to the one it was typed for, as Zotero saves an open tag
            // field before the item changes (tagsBox.js item setter ->
            // blurOpenField); a click on the list's row redraws the pane before
            // any blur.
            const d = v.tagDraft;
            if (d && d.pane && d.id === v.paneTagAdd && d.text.trim()) {
                this._wvPeopleTagTyped(win, d.id, d.text).catch((e: unknown) => Zotero.logError(e as Error));
            }
            v.paneTagAdd = null;
            if (v.tagDraft && v.tagDraft.pane) v.tagDraft = null;
        }
        // The same for a tag's name being changed (people-tagrow.ts); the tag gone meanwhile, nothing is.
        const ed = v && v.tagEdit;
        if (v && ed && (ed.id !== rec.id || !wvPpTagsOf(rec).includes(ed.name))) {
            v.tagEdit = null;
            if (ed.id !== rec.id) this._wvPeopleTagEdit(win, ed.id, ed.name, ed.text).catch((e: unknown) => Zotero.logError(e as Error));
        }
        const adding = !!(v && v.paneTagAdd === rec.id);
        const tags = this._wvPeopleTagsSorted(rec);
        const colors = this._wvPeopleTagColors();
        const wrap: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-sec wv-pp-tagsbox", undefined, pane);
        wrap.setAttribute("data-wv-pp-sec", "tags");
        // It holds Zotero's element and classes: the shutdown sweep removes it
        // whole, never unwraps it (src-ts-ui.md, data-wv-owned).
        wrap.setAttribute("data-wv-owned", "people-tags");
        const sec = doc.createXULElement("collapsible-section") as WvZSection;
        sec.setAttribute("data-pane", "tags");
        sec.setAttribute("extra-buttons", "add");
        sec.setAttribute("no-context-menu", "true");
        sec.setAttribute("data-l10n-id", "section-tags");
        sec.setAttribute("data-l10n-args", JSON.stringify({ count: tags.length }));
        // The header's words at once (Fluent writes the same a moment later).
        const label = wvStr("section-tags", { count: tags.length }, "label");
        if (label && label !== "section-tags") sec.setAttribute("label", label);
        wvSetBoolAttr(sec, "empty", !tags.length && !adding);
        wvSetBoolAttr(sec, "open", adding || !(v && v.paneTagsOpen === false));
        // Zotero's save and restore of panes.tags.open, replaced on this element
        // by a function of its own window that does nothing (the window's
        // Function.prototype): no Weavero function is left on Zotero's element or
        // in its pref observer, whatever outlives the plugin. The state is
        // recorded from the section's own "toggle" event below.
        const noop = (win as Window & { Function: FunctionConstructor }).Function.prototype as () => void;
        sec._saveOpenState = noop;
        sec._restoreOpenState = noop;
        const body: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-tagsbody", undefined, sec);
        const list: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-tagrows", undefined, body);
        list.setAttribute("role", "list");
        let userTag = "";
        try { userTag = String(Zotero.getString("pane.item.tags.icon.user") || ""); }
        catch (e) {}
        if (userTag === "pane.item.tags.icon.user") userTag = "";
        // Zotero's minus at a row's end (zotero.ftl section-button-remove), its
        // icon shown on hover or focus.
        const minus = (r: HTMLElement): Element => {
            const del = doc.createXULElement("toolbarbutton");
            del.className = "zotero-clicky zotero-clicky-minus";
            del.setAttribute("tabindex", "0");
            wvL10n(del, "section-button-remove");
            r.appendChild(del);
            return del;
        };
        const row = (name: string | null): HTMLElement => {
            const r: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-tagrow", undefined, list);
            r.setAttribute("role", "listitem");
            const icon: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-tagicon", undefined, r);
            icon.setAttribute("aria-hidden", "true");
            // Zotero's words on the icon, as tags-box's updateRow sets them: a
            // researcher's tag is always a user's.
            if (userTag) icon.setAttribute("title", userTag);
            if (name == null) { r.classList.add("wv-pp-tagnew"); return r; }
            r.setAttribute("data-wv-pp-tag", name);
            const c = colors.find((x) => x.name === name);
            if (c) { r.classList.add("colored"); r.setAttribute("data-color", c.color); r.style.setProperty("--tag-color", wvPpTagPaint(c.color)); }
            const back = wvPpTagLabel(win, r, rec, name), del = minus(r);
            // Pressed while the name is being changed: the tag goes, it is not saved under what was typed.
            del.addEventListener("mousedown", (e: Event) => { if (!(e as MouseEvent).button) back(); });
            del.setAttribute("data-wv-pp-tagdel", "true");
            del.setAttribute("data-wv-pp-focus", "tagdel-" + name);
            // The row goes with its minus, and the focus with it: it goes to the
            // researchers' list, as Zotero's minus sends it to the items list
            // (tagsBox.js updateRow) -- only when it went nowhere.
            del.addEventListener("command", () => {
                const lp = live();
                if (!lp) return;
                // A tag added just before, its write still under way: its end no longer sends the focus to "+".
                const vv = lp._wvPeopleViewOf(win);
                if (vv) vv.tagBack = null;
                lp._wvPeopleTagApply(win, [rec.id], name, false).then(() => {
                    const lp2 = live();
                    const root = lp2 && lp2._wvPeopleRootOf(win);
                    const tbl: HTMLElement | null = root ? root.querySelector("#" + WV_PP_TABLE_ID) : null;
                    const ae = doc.activeElement;
                    if (tbl && (!ae || !ae.isConnected || ae === doc.documentElement || ae === doc.body)) tbl.focus();
                }).catch(() => {});
            });
            return r;
        };
        for (const t of tags) row(t);
        if (adding) {
            // The new row as tagsBox.js newTag draws it: the icon, the field,
            // and Zotero's minus, which drops the row (its click on a row with
            // no tag). The focus leaving the field ends the row as Zotero's
            // saveTag does on blur: a tag typed is added (design review
            // 2026-12-02: it stayed typed and unsaved, and went with the next
            // researcher), and the row goes. Not when the window only loses
            // the focus (the field stays the document's active element) nor
            // when a redraw took the field with the focus in it (the draft is
            // kept); the focus
            // gone to the section's own buttons (Tab to the minus) comes back
            // to "+", as the redraw replaces them.
            const nr = row(null);
            const box = this._wvPeopleTagField(win, nr, rec, true);
            const cancel = minus(nr);
            cancel.setAttribute("data-wv-pp-tagcancel", "true");
            cancel.addEventListener("command", () => { const lp = live(); if (lp) lp._wvPeoplePaneTagAdd(win, rec.id, false); });
            const inp = box.querySelector<HTMLInputElement>("[data-wv-pp-focus='tagadd']");
            if (inp) {
                inp.addEventListener("blur", (e: FocusEvent) => {
                    // Read now: a redraw may come before the step below. It took the field, not what the focus began by
                    // leaving it: until 1.4.0 an empty field then stayed open, and a tag typed was not saved.
                    const left = inp.isConnected && doc.activeElement !== inp;
                    const toOurs = wrap.contains((e.relatedTarget as Element | null) || doc.activeElement);
                    win.setTimeout(() => {
                        try {
                            const ae = doc.activeElement, gone = !inp.isConnected;
                            if (ae === inp || (gone && !left)) return;
                            const lp = live();
                            const vv = lp && lp._wvPeopleViewOf(win);
                            if (!vv || vv.paneTagAdd !== rec.id) return;
                            const now = gone ? ae && ae.closest(".wv-pp-tagsbox") : wrap;
                            // The field drawn since has the focus: in use again, as when it never left.
                            if (gone && now && ae && ae.getAttribute("data-wv-pp-focus") === "tagadd") return;
                            const back = !!now && now.contains(ae) || (gone && toOurs && (!ae || ae === doc.body || ae === doc.documentElement));
                            const t = inp.value.trim();
                            if (!t) { lp._wvPeoplePaneTagAdd(win, rec.id, false, back); return; }
                            // Put away first, so the save's redraw draws no field.
                            vv.paneTagAdd = null;
                            if (vv.tagDraft && vv.tagDraft.pane) vv.tagDraft = null;
                            // Its end comes with the people.json write, late on a loaded disk: by then the user
                            // may have opened the field again (its text theirs) or put the focus elsewhere. So it
                            // leaves a field opened since alone, and brings the focus back to "+" only when it is
                            // still in the Tags section or went nowhere (the pane's redraw below replaces "+").
                            // Until 1.4.0-ptagflake140.1 it put away whatever field was open (its text dropped) and
                            // took the focus to "+" from wherever it was: a row's minus sent it to the researchers'
                            // list, and it came back to "+" (dev81g, Zotero 10, 2026-12-22; a write held 1.5 s did
                            // it every time).
                            // Nor when a row's minus was pressed or has the focus: the removal sends it to the list, and until
                            // 2026-12-24 this end took it to "+" (sfm-near, Zotero 10). Guard: test/people-tags.spec.js.
                            const mine = vv.tagBack = {};
                            const done = () => {
                                const lp2 = live();
                                const v2 = lp2 && lp2._wvPeopleViewOf(win);
                                if (!lp2 || !v2 || v2.paneTagAdd) return;
                                const ae = doc.activeElement;
                                const ours = !ae || !ae.isConnected || ae === doc.documentElement || ae === doc.body
                                    || !!(ae.closest && ae.closest(".wv-pp-tagsbox") && !ae.closest("[data-wv-pp-tagdel]"));
                                lp2._wvPeoplePaneTagAdd(win, rec.id, false, back && ours && v2.tagBack === mine);
                            };
                            lp._wvPeopleTagTyped(win, rec.id, t).then(done, done);
                        }
                        catch (e) {}
                    }, 0);
                });
            }
        }
        // Connected last: Zotero's section builds its header around the body.
        wrap.appendChild(sec);
        const add = sec.querySelector(":scope > .head > toolbarbutton.add");
        if (add) {
            add.setAttribute("data-wv-pp-act", "tag-add");
            // A redraw of the tab under "+" gives it the focus back (people.ts
            // _wvPeopleTabRender keeps it on a data-wv-pp-focus key only): the
            // people.json save of a tag added on blur redraws before its
            // continuation puts the focus on "+", and any later redraw dropped
            // it (gate m119f123, Z11, 2026-12-05: "the focus back on '+'").
            add.setAttribute("data-wv-pp-focus", "tagplus");
        }
        // As Zotero's "+" (tagsBox.js _handleAddButtonClick: the open field saved, then a new one). A press on it leaves the
        // focus in the field (collapsibleSection.js _handleMouseDown), so no blur saves what is typed: until 1.4.0 it was lost.
        // The new field does not wait for the write: the save's redraw keeps it, with its focus and what is typed in it meanwhile.
        sec.addEventListener("add", () => {
            const lp = live();
            if (!lp) return;
            const vv = lp._wvPeopleViewOf(win), d = vv && vv.paneTagAdd === rec.id ? vv.tagDraft : null;
            const t = d && d.pane && d.id === rec.id && d.text.trim();
            if (t) lp._wvPeopleTagTyped(win, rec.id, t).catch((e: unknown) => Zotero.logError(e as Error));
            lp._wvPeoplePaneTagAdd(win, rec.id, true);
        });
        sec.addEventListener("toggle", () => {
            const lp = live();
            const vv = lp && lp._wvPeopleViewOf(win);
            if (vv && !sec.hasAttribute("empty")) vv.paneTagsOpen = sec.hasAttribute("open");
        });
        // Zotero's section menu acts on the item pane: never opened from here
        // (no-context-menu above; a Zotero without it stops here too).
        wrap.addEventListener("contextmenu", (e: MouseEvent) => {
            const t = e.target as Element | null;
            if (t && t.closest && t.closest(".head")) e.stopPropagation();
        }, true);
        // Space or Enter on "+" or a row's minus clicks it: the section leaves
        // that to its owner ("Let itemPane.js listener handle space or Enter
        // clicks", collapsibleSection.js), as zoteroSearch.js handleKeyPress
        // does for its own toolbarbuttons.
        wrap.addEventListener("keydown", (e: KeyboardEvent) => {
            const t = e.target as XULElement | null;
            if (!t || t.localName !== "toolbarbutton" || (e.key !== " " && e.key !== "Enter")) return;
            if (wvAccelAny(e) || e.altKey || e.repeat) return;
            e.preventDefault();
            e.stopPropagation();
            t.click();
        });
    }

    /** The pane's tag field opened (`on`, the section open with it) or put
     *  away for the researcher `id`; the focus goes to the field, or back to
     *  "+" -- unless `focus` is false (the field put away because the focus
     *  went elsewhere) or "list" (to the researchers' list, where Zotero's goes
     *  to the items'). */
    _wvPeoplePaneTagAdd(win: Window, id: string, on: boolean, focus: boolean | "list" = true) {
        try {
            const v = this._wvPeopleViewOf(win);
            if (!v) return;
            v.paneTagAdd = on ? id : null;
            if (on) v.paneTagsOpen = true;
            // The field put away, or opened anew: nothing typed in it.
            if (v.tagDraft && v.tagDraft.pane) v.tagDraft = null;
            const r = this._wvPeopleRootOf(win), pane: HTMLElement | null = r ? r.querySelector(".wv-pp-pane") : null;
            const kept = !focus && pane ? wvFocusKeep(pane) : null;
            this._wvPeoplePaneFill(win);
            if (kept) kept();
            if (!focus) return;
            const list: HTMLElement | null = r && !on && focus === "list" ? r.querySelector("#" + WV_PP_TABLE_ID) : null;
            const el: HTMLElement | null = list || (r ? r.querySelector(on ? ".wv-pp-pane [data-wv-pp-focus='tagadd']" : ".wv-pp-pane [data-wv-pp-act='tag-add']") : null);
            if (el) el.focus();
        }
        catch (e) { Zotero.debug("[Weavero] people pane tag add err: " + (e instanceof Error ? e.message : "")); }
    }
}

const _tagsDescriptors = Object.getOwnPropertyDescriptors(_PeopleTagsMixin.prototype);
delete (_tagsDescriptors as any).constructor;
export const peopleTagsMethods = _tagsDescriptors;
