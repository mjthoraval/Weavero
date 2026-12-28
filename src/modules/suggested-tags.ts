// Module: the popup of the Suggested tab's Based On > Tags (suggested-base-menu.ts): the tags of one library, those with a color first,
// in Zotero's own order, each with the number of papers it leads to; several can be ticked, and one switch says whether a paper has them all or
// at least one (MJT 2026-12-27, "Can I also do based on a tag, or several tags?"). The chips and their search are the tabs funnel's
// (tabs.ts _wvTabsTagChip, lib/tabs-tags.ts). Nothing changes in the tab before Show Suggestions is pressed: each other set is counted anew,
// and the choice made in the one that is there goes with it.

import { wvHtmlEl } from "../lib/dom";
import { wvOutsideClick, wvReachableDocs } from "../lib/dismiss";
import { wvStr } from "../lib/l10n";
import { wvPpEm } from "../lib/people-list";
import { wvPopupKeys, wvPopupKeysOff } from "../lib/popup-keys";
import { wvSlSortSteps } from "../lib/set-lists";
import { wvTabsTagChipRules } from "../lib/style";
import { wvSgTagBase, wvSgTagsAny, wvSgTagsOf } from "../lib/suggest-tags";
import { wvTtCompare, wvTtShown } from "../lib/tabs-tags";
import type { WvTtChip, WvTtFilter } from "../lib/tabs-tags";
import { WV_SG_LIB_TAGS, wvSgBaseItems } from "./suggested-base";
import type { WvSgBase } from "./suggested-base";
import { wvSgLive } from "./suggested-count";

const ID = "wv-sg-tags", ESC = "lazy:sg-tags-esc", P = "#" + ID;
/** Chips drawn at once with no words typed: a library may have tens of thousands of tags. */
const DRAWN = 300;
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);

export const WV_SG_TAGS_CSS = `${wvTabsTagChipRules(P).join("\n")}
${P} { position: fixed; z-index: 100; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; width: 24.6em; max-width: calc(100vw - 16px); padding: 10px; overflow: hidden; border-radius: 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.35));
  background: var(--material-toolbar, Canvas); color: var(--fill-primary, CanvasText); box-shadow: 0 4px 16px rgba(0,0,0,0.25); font: message-box; font-size: ${wvPpEm(13)}; outline: none; user-select: none; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background); }
${P} > * { flex: none; }
.wv-sgt-head { display: flex; align-items: baseline; gap: 6px; min-width: 0; font-weight: 600; }
.wv-sgt-head > span:last-child { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; color: var(--fill-secondary, GrayText); }
${P} .wv-filter-search-input { min-width: 0; height: max(24px, 2em); box-sizing: border-box; margin: 0; color: inherit; font: inherit; }
${P} > .wv-tabs-menu-tag-row { flex: 1 1 auto; min-height: 3em; max-height: 18em; overflow-y: auto; }
${P} .wv-filter-opt { font-size: inherit; }
.wv-sgt-how { display: flex; gap: 2px; }
.wv-sgt-end { display: flex; align-items: center; gap: 8px; min-width: 0; }
.wv-sgt-n { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-sgt-end > button { flex: none; margin: 0; appearance: none; }
.wv-sgt-end > button:disabled { opacity: 0.5; }
:is(.wv-sgt-end > button, .wv-sgt-how > button):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
`;

type TagsHost = NonNullable<ReturnType<typeof wvSgLive>> & { _wvTabsTagChip(doc: Document, c: WvTtChip, f: WvTtFilter, faded: boolean, libs: string, toggle: (alt: boolean, kb: boolean) => void): HTMLElement; _wvSignificantInitials(label: string): string | null | undefined };
type Colors = Map<string, { color: string; position: number }>;

/** The colors of a library's tags. Zotero throws for a library not loaded yet, a group nobody looked at since the start: read from its database. */
async function colorsOf(lib: number): Promise<Colors> {
    try { return Zotero.Tags.getColors(lib) as unknown as Colors; }
    catch (e) {
        const v = await Zotero.DB.valueQueryAsync("SELECT value FROM syncedSettings WHERE setting='tagColors' AND libraryID=?", [lib]) as string | false;
        const l = v ? JSON.parse(v) as Array<{ name: string; color: string }> : [];
        return new Map((Array.isArray(l) ? l : []).map((x, position) => [x.name, { color: x.color, position }]));
    }
}
/** The tags of a library, in the order of Zotero's tag selector (Zotero.Tags.compareTagsOrder). Null: stopped. */
async function tagsOf(host: TagsHost, lib: number, me: { stop: boolean }, win: Window): Promise<WvTtChip[] | null> {
    const colors = await colorsOf(lib), rows = await Zotero.DB.queryAsync(WV_SG_LIB_TAGS, [lib]) as unknown as Array<{ name: string; n: number }>;
    const U = Zotero.Utilities.Internal as unknown as { containsEmoji?(s: string): boolean }, coll = (Zotero as unknown as { getLocaleCollation(): { compareString(mode: number, a: string, b: string): number } }).getLocaleCollation();
    const chips = Array.from(rows).map((r): WvTtChip => { const c = colors.get(r.name); return { name: r.name, count: r.n, colors: c ? [{ color: c.color, libraryIDs: [lib] }] : [], position: c ? c.position : null, emoji: !!(U.containsEmoji && U.containsEmoji(r.name)) }; });
    return host._wvSlSteps(wvSlSortSteps(chips, (a, b) => wvTtCompare(a, b, (x, y) => coll.compareString(1, x, y))), me, win);
}

/** One popup, for one tab. `anchor`: the Based On button as it is now (the tab draws it again); `go`: the tab on another base. */
export class WvSgTags {
    private pop: { el: HTMLElement; stop: () => void; me: { stop: boolean } } | null = null;
    constructor(private win: Window & typeof globalThis, private anchor: () => HTMLElement | null, private go: (b: WvSgBase) => void) {}

    get open(): boolean { return !!this.pop; }
    close(focus = false): void {
        const o = this.pop;
        if (!o) return;
        this.pop = null;
        o.me.stop = true;
        o.stop();
        o.el.remove();
        const a = this.anchor();
        if (a) { a.setAttribute("aria-expanded", "false"); if (focus) a.focus({ preventScroll: true }); }
    }

    /** On the tags of the library of `b`; those `b` is based on are ticked. */
    async show(b: WvSgBase): Promise<void> {
        this.close();
        const host = wvSgLive() as TagsHost | null, win = this.win, doc = win.document, at = this.anchor();
        if (!host || !at) return;
        const el = wvHtmlEl(doc, "div", undefined, undefined, doc.documentElement) as HTMLElement, me = { stop: false };
        el.id = ID;
        el.setAttribute("data-wv-tag", host._wvWireTag());
        el.setAttribute("role", "dialog");
        el.style.direction = win.getComputedStyle(at).direction;
        const ticked = new Set(b.kind === "tag" ? wvSgTagsOf(b) : []), f: WvTtFilter = { include: ticked, exclude: new Set() };
        let either = b.kind === "tag" && wvSgTagsAny(b), chips: WvTtChip[] | null = null, found = 0, asked = 0;

        const head = wvHtmlEl(doc, "div", "wv-sgt-head", undefined, el), lib = Zotero.Libraries.get(b.lib) as { name: string } | false;
        wvHtmlEl(doc, "span", "", say("tags-title"), head);
        const where = wvHtmlEl(doc, "span", "", lib ? lib.name : "", head) as HTMLElement;
        where.title = where.textContent || "";
        el.setAttribute("aria-label", say("tags-title"));
        const wrap = wvHtmlEl(doc, "div", "wv-filter-search-wrap", undefined, el), q = wvHtmlEl(doc, "input", "wv-filter-search-input", undefined, wrap) as HTMLInputElement;
        q.type = "text";
        q.placeholder = wvStr("weavero-tabs-tag-field", null, "placeholder");
        q.setAttribute("aria-label", q.placeholder);
        q.setAttribute("spellcheck", "false");
        const row = wvHtmlEl(doc, "div", "wv-tabs-menu-tag-row", undefined, el) as HTMLElement, how = wvHtmlEl(doc, "div", "wv-sgt-how", undefined, el) as HTMLElement, end = wvHtmlEl(doc, "div", "wv-sgt-end", undefined, el);
        how.setAttribute("role", "radiogroup");
        how.setAttribute("aria-label", say("tags-title"));
        const n = wvHtmlEl(doc, "span", "wv-sgt-n", undefined, end) as HTMLElement, done = wvHtmlEl(doc, "button", "wv-sg-act", say("tags-go"), end) as HTMLButtonElement;
        n.setAttribute("role", "status");
        n.title = say("tags-counts-tip");
        done.dataset.wvSg = "tags-go";

        const base = (): WvSgBase | null => wvSgTagBase(b.lib, ticked, either);
        /** How many papers that makes; the button waits for it. */
        const count = async (): Promise<void> => {
            const mine = ++asked, to = base(), ix = host._wvRefsIx;
            if (!to) { found = 0; n.textContent = ""; done.disabled = true; return; }
            const l = ix ? await wvSgBaseItems(to, ix.items as unknown as ReadonlyMap<number, { lib: number }>) : null;
            if (mine !== asked || me.stop) return;
            found = l ? l.length : 0;
            n.textContent = l ? say("papers", { count: found }) : "";
            done.disabled = !!l && !found;
        };
        const counted = (): void => { void count().catch((e) => Zotero.logError(e as Error)); };
        const tick = (name: string): void => { if (ticked.has(name)) ticked.delete(name); else ticked.add(name); draw(); counted(); };
        const hows = ([false, true] as const).map((v) => {
            const x = wvHtmlEl(doc, "button", "wv-conn-view", say("tags-how", { any: v ? "yes" : "no" }), how) as HTMLElement;
            x.dataset.wvSg = v ? "tags-any" : "tags-all";
            x.title = say("tags-how-tip", { any: v ? "yes" : "no" });
            x.setAttribute("role", "radio");
            x.addEventListener("click", () => { either = v; draw(); counted(); });
            return x;
        });
        const draw = (): void => {
            hows.forEach((x, i) => x.setAttribute("aria-checked", String(either === (i === 1))));
            if (!chips) return;
            const ae = doc.activeElement as HTMLElement | null, had = ae && row.contains(ae) ? ae.dataset.tag : undefined, was = row.scrollTop, typed = q.value.trim();
            const s = wvTtShown(chips, typed, ticked, (x) => host._wvSignificantInitials(x) || ""), l = typed || s.chips.length <= DRAWN ? s.chips : s.chips.filter((c, i) => i < DRAWN || ticked.has(c.name));
            row.replaceChildren();
            let colored = false;
            for (const c of l) {
                if (!typed && colored && c.position === null) wvHtmlEl(doc, "div", "wv-tabs-tag-sep", undefined, row);
                colored = c.position !== null;
                const chip = host._wvTabsTagChip(doc, c, f, !c.count, "", () => tick(c.name));
                chip.title = c.name + "\n" + say("papers", { count: c.count });
                row.append(chip);
            }
            const more = s.more + s.chips.length - l.length;
            if (more) wvHtmlEl(doc, "span", "wv-tabs-tag-more", wvStr("weavero-filter-suggest-more", { count: more }), row);
            if (!l.length) wvHtmlEl(doc, "span", "wv-tabs-tag-more", say("tags-none", { typed: typed ? "yes" : "no" }), row);
            row.scrollTop = was;
            if (had !== undefined) Array.from(row.querySelectorAll<HTMLElement>("[data-tag]")).find((x) => x.dataset.tag === had)?.focus({ preventScroll: true });
        };
        const apply = (): void => { const to = base(); if (!to || done.disabled) return; this.close(true); this.go(to); };
        done.addEventListener("click", apply);
        q.addEventListener("input", () => { row.scrollTop = 0; draw(); });
        q.addEventListener("keydown", (e) => {
            if (e.key !== "Enter" && e.key !== "ArrowDown") return;
            e.preventDefault();
            e.stopPropagation();
            const l = Array.from(row.querySelectorAll<HTMLElement>("[data-tag]"));
            if (e.key === "ArrowDown") { l[0]?.focus(); return; }
            // With words typed the first that is not ticked yet; without, what is ticked.
            if (!q.value.trim()) { apply(); return; }
            const first = l.find((x) => !ticked.has(x.dataset.tag || ""));
            q.value = "";
            if (first) tick(first.dataset.tag!); else draw();
        });

        const place = (): void => {
            const a = this.anchor();
            if (!a) return;
            const r = a.getBoundingClientRect(), rtl = el.style.direction === "rtl", top = Math.round(r.bottom + 2);
            el.style.top = top + "px";
            el.style.maxHeight = win.innerHeight - top - 8 + "px";
            el.style.left = Math.round(Math.max(8, Math.min(rtl ? r.right - el.offsetWidth : r.left, win.innerWidth - el.offsetWidth - 8))) + "px";
        };
        win.addEventListener("resize", place);
        const undo = wvOutsideClick({ panel: el, docs: wvReachableDocs(doc), owner: host as object, keep: () => [], onOutside: () => this.close() });
        // The words first, then the popup.
        wvPopupKeys({ win, key: ESC, panel: el, tag: host._wvWireTag(), active: () => true, close: () => { if (q.value && doc.activeElement === q) { q.value = ""; draw(); } else this.close(true); } });
        this.pop = { el, me, stop: () => { win.removeEventListener("resize", place); undo(); wvPopupKeysOff(win, ESC); } };
        at.setAttribute("aria-expanded", "true");
        done.disabled = true;
        wvHtmlEl(doc, "span", "wv-tabs-tag-more", wvStr("weavero-setlists-busy", null, null), row);
        draw();
        place();
        q.focus({ preventScroll: true });
        counted();
        const got = await tagsOf(host, b.lib, me, win);
        if (!got || me.stop) return;
        chips = got;
        // Ticked, and gone since: it can still be let go of.
        for (const t of ticked) if (!chips.some((c) => c.name === t)) chips.push({ name: t, count: 0, colors: [], position: null, emoji: false });
        draw();
        place();
    }
}
