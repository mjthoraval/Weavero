// A click on an entry of the Researchers page's left pane (people-table.ts _wvPeopleRenderNav): the rule is lib/people-leftpick.ts, kept in
// the page's view. A plain click chooses the entry alone, Ctrl+click (Cmd on a Mac) adds it or takes it away, Alt+click leaves a value out.
import { wvAccel, wvAccelAny } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import type { WvPpFilters } from "../lib/people-list";
import { wvPpBrowseCount, wvPpPickNext, type WvPpEntry, type WvPpPick, type WvPpPicked, type WvPpPickHow } from "../lib/people-leftpick";
import type { WvPpView } from "./people";
import { wvPpKeep } from "./people-kept";

/** The part of a page's view that holds the choice: `filter` or `fix` the first entry, `also` those added to it. */
interface PickView {
    view?: string | null; filter: "check" | "followed" | "all"; fix?: "conflict" | "noOrcid" | "notes" | null; also?: WvPpEntry[]; ff: WvPpFilters;
    sel?: string | null; editing?: unknown; nameEdit?: unknown; evEdit?: unknown; checked?: Set<string>;
}
interface Host {
    _wvPeopleViewOf(win: Window): WvPpView | null;
    _wvPeopleSaveFilters(win: Window, ff: WvPpFilters): void;
    _wvPeopleTabsPersistSoon(): void;
}
const viewOf = (v: { view?: string | null }): WvPpPick["view"] => (v.view === "queue" || v.view === "dupes" ? v.view : "table");

/** The entries chosen in view `v`; none: every researcher. */
export function wvPpEntriesOf(v: Pick<PickView, "view" | "filter" | "fix" | "also"> | null): WvPpEntry[] {
    if (!v || viewOf(v) !== "table") return [];
    const first = v.fix || (v.filter === "followed" || v.filter === "check" ? v.filter : null);
    return [...(first ? [first] : []), ...(v.also || [])];
}
/** Entry `key` of the pane is chosen in `v`; Researchers when nothing in the pane is. */
export function wvPpEntryOn(v: PickView | null, key: string): boolean {
    if (!v) return key === "all";
    if (viewOf(v) !== "table") return key === v.view;
    const on: string[] = wvPpEntriesOf(v);
    return key === "all" ? !on.length && !wvPpBrowseCount(v.ff || {}) : on.includes(key);
}

/** `on` clicked in `win`'s pane. The table (or the entry's screen) shows; saved, as every filter of the list. */
export function wvPpPickClick(win: Window, lp: Host, on: WvPpPicked, how: WvPpPickHow) {
    const v = lp._wvPeopleViewOf(win);
    if (!v) return;
    const next = wvPpPickNext({ view: viewOf(v), entries: wvPpEntriesOf(v), ff: v.ff || {} }, on, how, !!v.sel);
    wvPpKeep(win, v);   // what is typed in the page that is left
    v.sel = null; v.editing = null; v.nameEdit = null; v.evEdit = null;
    if (v.checked) v.checked.clear();
    const [first, ...also] = next.entries, shown = first === "followed" || first === "check";
    v.view = next.view;
    v.filter = shown ? first : "all";
    v.fix = first && !shown ? first : null;
    v.also = also;
    Zotero.Prefs.set("weavero.people.show", v.filter);
    lp._wvPeopleSaveFilters(win, next.ff);
    lp._wvPeopleTabsPersistSoon();
}

/** Button `b` of the pane: `go` at a click and from the keyboard, with what the keys held mean. */
export function wvPpPickOn(b: HTMLElement, go: (how: WvPpPickHow) => void) {
    b.addEventListener("click", (e: MouseEvent) => go(e.altKey ? "out" : wvAccelAny(e) ? "add" : "only"));
    b.addEventListener("keydown", (e: KeyboardEvent) => {
        // Zotero presses the focused button itself, without the keys held (lib/popup-keys.ts wvAltPress, which the page has for Alt).
        if ((e.key !== "Enter" && e.key !== " ") || e.defaultPrevented || !wvAccel(e) || e.altKey) return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) go("add");
    });
}
/** The gestures' line of an entry's tooltip, after its own `tip`. */
export const wvPpPickTip = (tip: string | null): string => [tip, wvStr("weavero-people-pick-tip", { platform: Zotero.isMac ? "mac" : "other" }, null)].filter(Boolean).join("\n");
