// The "Item Has:" line of the items filter: under the paperclip, one button per kind of file an item can have (MJT
// 2026-12-29, "I want to filter the items that do not have a PDF file attachment"; "an expand button that would add another
// line [...] It would stay opened until closed"). Click = the item has one, Alt+click = it has none. Several clicked: one is
// enough; several Alt+clicked: none of them; both: two chips, both true -- so, unlike the other rows, the two lists live
// side by side.
//
// It asks about the ITEM, as the paperclip; the band of the Attachment group (attachmentFileType) asks about each file.
// Kinds as there: the icon Zotero draws, a linked file by its kind; a web link is no file. An attachment in the trash does not
// count (Zotero.Item.getAttachments leaves them out). A file alone at the top of the list is no item with files: neither a
// click nor an Alt+click keeps it.
//
// Its two halves: the rule (wvItemFiles, read by filter.ts's WV_DIM_TESTS, the paperclip's too) and the line (wvItemHasAttach).
// Guards: test/filter-item-has.spec.js, test/filter-item-has-line.spec.js.

import { wvHtmlEl } from "../lib/dom";
import { wvFilterIconTile, wvFilterTileFocus } from "../lib/filter-tile";
import { wvStr } from "../lib/l10n";
import { wvTriLists } from "../lib/tri-state";

/** The kinds, in the line's order: the value (filter.ts _ATTACHMENT_FILE_TYPES), its tooltip. Last: any other file. */
const KINDS: ReadonlyArray<readonly [value: string, tip: string]> = [
    ["attachmentPDF", "weavero-filter-itemhas-pdf-tip"], ["attachmentEPUB", "weavero-filter-itemhas-epub-tip"],
    ["attachmentSnapshot", "weavero-filter-itemhas-snapshot-tip"], ["attachmentImage", "weavero-filter-itemhas-image-tip"],
    ["attachmentVideo", "weavero-filter-itemhas-video-tip"], ["attachmentFile", "weavero-filter-itemhas-other-tip"],
];
/** A kind's bit; none for a word that is no kind. */
const bitOf = (kind: string): number => { const i = KINDS.findIndex((k) => k[0] === kind); return i < 0 ? 0 : 1 << i; };
const OTHER = bitOf("attachmentFile");
/** One setting for every window, closed at first. */
const PREF = "weavero.filterItemHasOpen";

/** What the filter keeps about an item's files (filter.ts WV_FACETS): whether it has one, and the kinds as bits once asked. */
export interface WvFileFacet { hasFile?: boolean; files?: number }

/** The two fields of the line in a filter group. */
export interface WvItemHasGroup { itemFiles?: string[]; itemFilesExclude?: string[] }

/** Is one of the line's buttons on in `g`? */
export const wvItemHasOn = (g: WvItemHasGroup | null | undefined): boolean => !!g && !!((g.itemFiles && g.itemFiles.length) || (g.itemFilesExclude && g.itemFilesExclude.length));

/** The files of `item`: 0 when it has none, else its kinds as bits. One walk through its attachments, kept in `e`. Without
 *  `all` it stops at the first file (the paperclip alone asks no more): then any number but 0. */
export function wvItemFiles(e: WvFileFacet, item: Zotero.Item, all: boolean, kindOf: (att: Zotero.Item) => string): number {
    if (e.files !== undefined) return e.files;
    if (!all && e.hasFile !== undefined) return e.hasFile ? OTHER : 0;
    let bits = 0;
    try {
        for (const id of item.getAttachments()) {
            const a = Zotero.Items.get(id);
            if (!a || !a.isFileAttachment()) continue;
            if (!all) { bits = OTHER; break; }
            bits |= bitOf(kindOf(a)) || OTHER;
        }
    }
    catch (err) { return 0; }   // its attachments not loaded yet: asked again at the next pass
    e.hasFile = bits !== 0;
    if (all) e.files = bits;
    return bits;
}

/** Does an item with these `files` have one of the kinds in `list`? */
export const wvItemHasAny = (files: number, list: readonly string[]): boolean => list.some((k) => (files & bitOf(k)) !== 0);

type Labels = { _ATTACHMENT_FILE_TYPES: Array<{ value: string; label: string }> };
const opOf = (list: readonly string[] | null, exclude: boolean): string => {
    const several = !!list && list.length > 1;
    return wvStr(exclude ? (several ? "weavero-filter-chip-op-has-none-of" : "weavero-filter-chip-op-has-no")
        : (several ? "weavero-filter-chip-op-has-any-of" : "weavero-filter-chip-op-has"));
};
const namesOf = (p: Labels, list: readonly string[]): string =>
    list.map((v) => (p._ATTACHMENT_FILE_TYPES.find((d) => d.value === v) || { label: v }).label).join(", ");

/** The line's chip above the list (filter.ts WV_CHIPS): "Item | has no | PDF". */
export const WV_ITEMHAS_CHIP = {
    op: opOf,
    fill: (p: Labels, _doc: Document, seg: HTMLElement, list: string[] | null): void => { seg.textContent = namesOf(p, list || []); },
};

export interface WvItemHasHost extends Labels {
    _activeGroup(): WvItemHasGroup | null;
    _renderFilterBar(): void;
    _applyItemsListFilter(o: { cascade: boolean }): unknown;
}

/** The arrow beside the paperclip of `section` (the row of filter.ts _renderParentHasFieldsSection, just drawn), and the
 *  line under it while it is open. Nothing where there is no paperclip: a feed. */
export function wvItemHasAttach(p: WvItemHasHost, doc: Document, section: HTMLElement, refreshAll: () => void): void {
    const clip = section.querySelector<HTMLElement>("[data-wv-dim='hasAttachment']");
    if (!clip) return;
    section.classList.add("wv-itemhas-sec");
    const slot: HTMLElement = wvHtmlEl(doc, "span", "wv-itemhas-slot");
    clip.replaceWith(slot);
    slot.append(clip);
    const arrow: HTMLButtonElement = wvHtmlEl(doc, "button", "wv-itemhas-arrow", undefined, slot);
    arrow.type = "button";
    wvHtmlEl(doc, "span", "wv-itemhas-tw", undefined, arrow);
    let line: HTMLElement | null = null;
    const draw = () => {
        const open = !!Zotero.Prefs.get(PREF), g = p._activeGroup() || {}, on = wvItemHasOn(g);
        const said = ([[g.itemFiles, false], [g.itemFilesExclude, true]] as Array<[string[] | undefined, boolean]>)
            .filter(([l]) => l && l.length).map(([l, x]) => wvStr("weavero-filter-dim-item-files") + " " + opOf(l!, x) + " " + namesOf(p, l!));
        arrow.setAttribute("aria-expanded", String(open));
        arrow.title = open ? wvStr("weavero-filter-itemhas-hide-tip")
            : on ? wvStr("weavero-filter-itemhas-on-tip", { filters: said.join("; ") }) : wvStr("weavero-filter-itemhas-show-tip");
        arrow.setAttribute("aria-label", arrow.title);
        arrow.classList.toggle("wv-itemhas-on", on && !open);
        if (line) line.remove();
        line = open ? kindsLine(p, doc, section, g, refreshAll) : null;
    };
    arrow.addEventListener("click", (e) => {
        e.stopPropagation();
        Zotero.Prefs.set(PREF, !line);   // what this panel shows: another window's may have changed the setting since
        draw();
    });
    draw();
}

/** The line itself, at the end of `section`. */
function kindsLine(p: WvItemHasHost, doc: Document, section: HTMLElement, g: WvItemHasGroup, refreshAll: () => void): HTMLElement {
    const line: HTMLElement = wvHtmlEl(doc, "div", "wv-itemhas-line", undefined, section);
    const words: HTMLElement = wvHtmlEl(doc, "span", "wv-itemhas-words", wvStr("weavero-filter-itemhas-label"), line);
    words.title = wvStr("weavero-filter-itemhas-label-tip");
    const band: HTMLElement = wvHtmlEl(doc, "span", "wv-itemhas-band", undefined, line);
    band.setAttribute("role", "group");
    band.setAttribute("aria-label", words.textContent || "");
    for (const [kind, tip] of KINDS) {
        const b = wvFilterIconTile(doc, band, { type: kind, tip: wvStr(tip) });
        b.dataset.wvKind = kind;
        if ((g.itemFiles || []).includes(kind)) b.dataset.selected = "true";
        else if ((g.itemFilesExclude || []).includes(kind)) b.dataset.excluded = "true";
        b.addEventListener("click", (e) => {
            e.stopPropagation();
            const now = p._activeGroup();
            if (!now) return;
            const next = wvTriLists(kind, now.itemFiles || [], now.itemFilesExclude || [], e.altKey);
            const inOrder = (l: string[]) => KINDS.map((k) => k[0]).filter((k) => l.includes(k));
            now.itemFiles = inOrder(next.inc);
            now.itemFilesExclude = inOrder(next.exc);
            p._renderFilterBar();
            p._applyItemsListFilter({ cascade: true });
            const back = wvFilterTileFocus(section, ["data-wv-kind"]);
            refreshAll();
            back();
        });
    }
    return line;
}

/** Its styles, in the items filter's sheet (constants.ts). */
export const WV_ITEMHAS_CSS: string[] = [
    ".wv-filter-section.wv-itemhas-sec { flex-direction: column; align-items: stretch; gap: 3px; }",
    ".wv-itemhas-slot { display: inline-flex; align-items: stretch; }",
    ".wv-itemhas-slot > .wv-filter-opt { border-start-end-radius: 0; border-end-end-radius: 0; border-inline-end: none; }",
    // The arrow: Zotero's own twisty (8/universal/chevron-8.svg), to the side closed, down open. A full triangle opens a menu here.
    ".wv-itemhas-arrow { position: relative; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; width: 17px; margin: 0; padding: 0;"
        + " border: 1px solid rgba(127,127,127,0.4); border-radius: 0; border-start-end-radius: 4px; border-end-end-radius: 4px; background: transparent; color: inherit; cursor: pointer; }",
    ".wv-itemhas-arrow:hover { background: rgba(127,127,127,0.12); }",
    ".wv-itemhas-arrow[aria-expanded=\"true\"] { background: rgba(127,127,127,0.18); }",
    ".wv-itemhas-tw { width: 8px; height: 8px; background: url(\"chrome://zotero/skin/8/universal/chevron-8.svg\") center / 8px no-repeat;"
        + " -moz-context-properties: fill, stroke; fill: var(--fill-secondary, currentColor); stroke: var(--fill-secondary, currentColor); transform: rotate(-90deg); }",
    ".wv-itemhas-tw:dir(rtl) { transform: rotate(90deg); }",
    ".wv-itemhas-arrow[aria-expanded=\"true\"] > .wv-itemhas-tw { transform: none; }",
    // Closed while one of its buttons is on: the dot of Weavero's funnel.
    ".wv-itemhas-arrow.wv-itemhas-on::after { content: \"\"; position: absolute; top: 2px; inset-inline-end: 1px; width: 6px; height: 6px; border-radius: 50%; background: var(--color-accent, #5e6ad2); }",
    ".wv-itemhas-line { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 3px 8px; margin: 1px 0; }",
    ".wv-itemhas-words { flex: 1 0 auto; font-size: 12px; opacity: 0.75; padding-inline-start: 4px; white-space: nowrap; }",
    ".wv-itemhas-band { display: flex; gap: 3px; background: rgba(127,127,127,0.18); border-radius: 6px; padding: 3px 6px; }",
];
