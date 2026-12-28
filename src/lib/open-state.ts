// Where a document is open, as the buttons that open it show it -- pure, no
// Zotero (unit-tested under Node, test/unit/open-state.unit.ts). The Zotero side
// (finding the places, reaching one, marking a button, staying live) is
// modules/open-state.ts.
//
// MJT 2026-12-05: "The buttons to open the reference, or other similar buttons
// to open a tab, should show the information whether this tab is already
// opened in the UI or not, and make it easy to reach that tab, instead of
// opening a new one." Design: work/open-state-2026-12-05.md.
//
// The rule: an open document is REACHED, never duplicated -- but New Window always
// gives a window: a document open only in the button's own window gets a second one,
// its tab stays (MJT 2026-12-26, on New Window's "Go to the open tab": "This should
// open in a new window. Why is it opening in a tab?"). The button that
// reaches it takes Zotero's "selected" look (scss/components/_toolbarbutton.scss
// `[selected]`, --fill-quarternary), and which one says where the document is:
//   Tab     open in a tab of this window (not beside this paper)
//   Split   shown beside this paper (the other side of its split)
//   Window  open in another window (a main window, or a Zotero 10 reader window)
// Each button its own mark: Tab and Window can both be marked. Every tooltip
// says what its click does: no "new" when the click makes nothing new.

/** The three open buttons. */
export type WvOpenAct = "tab" | "split" | "window";

/** One place a document is open: a tab of a main window (loaded or not), or on
 *  Zotero 10 a reader window (`tabID` null). */
export interface WvOpenPlace {
    /** The document (an attachment or a note). */
    itemID: number;
    /** Its window's outer id, as a string -- never the window itself in a
     *  long-lived slot (src-ts-windows.md, "No WeakRef"). */
    winKey: string;
    /** The tab's id; null for a Zotero 10 reader window. */
    tabID: string | null;
    /** The tab's own title. */
    title: string;
    /** The window's name, as the tab group editor names it. */
    winName: string;
    /** A reader is loaded in the tab (an unloaded tab loads when reached). */
    loaded: boolean;
    /** The selected tab of its window: on screen there. */
    selected: boolean;
    /** The other side of the host tab's split, on screen beside it. */
    beside: boolean;
    /** In the host window, the one the button is in. */
    here: boolean;
    /** When its window was last activated (ZoteroPane.lastActivated), 0 unknown. */
    lastActivated: number;
    /** The tab's index in its window's tab order. */
    order: number;
}

/** Which buttons are marked. */
export interface WvOpenMark { tab: boolean; split: boolean; window: boolean }

/** A tooltip of the reaching kind: its Fluent message and arguments, the place
 *  the click reaches, and the other windows it is also open in (one place each). */
export interface WvOpenTip { id: string; args: Record<string, string>; place: WvOpenPlace; also: WvOpenPlace[] }

/** A tab title in a tooltip: cut at this many characters, the last an ellipsis. */
export const WV_OPEN_TITLE_MAX = 60;

/** A title for a tooltip: trimmed, cut at WV_OPEN_TITLE_MAX characters (code
 *  points, not UTF-16 halves) with "…". */
export function wvOpenTitle(s: string | null | undefined): string {
    const t = (typeof s === "string" ? s : "").trim();
    const cs = Array.from(t);
    if (cs.length <= WV_OPEN_TITLE_MAX) return t;
    return cs.slice(0, WV_OPEN_TITLE_MAX - 1).join("").trimEnd() + "…";
}

/** A place's name and whether it is its own: `own` (the tab's title, a reader
 *  window's title) when it says something, else the first of `fallbacks` that
 *  does, trimmed; "" when none does. Zotero adds a reader tab with title '' and
 *  names it later, by a rename() it does not await and that sends no event
 *  (tabs.js add / rename): a tooltip built in between read 'Go to the open tab
 *  “”' until the next tab event (run os2). `named` false: a later pass should
 *  read the place again. */
export function wvOpenPlaceName(own: string | null | undefined, fallbacks: Array<string | null | undefined>): { title: string; named: boolean } {
    const said = (s: string | null | undefined) => (typeof s === "string" ? s.trim() : "");
    const o = said(own);
    if (o) return { title: o, named: true };
    for (const f of fallbacks || []) {
        const t = said(f);
        if (t) return { title: t, named: false };
    }
    return { title: "", named: false };
}

/** A pass that found a place unnamed (wvOpenPlaceName `named` false) asks for one
 *  more pass, at most this many in a row: Zotero's rename() of a new tab sends no
 *  event, so nothing else would read the name once it lands. 25 passes, 200 ms
 *  apart in the module (RENAME_MS), are 5 s. */
export const WV_OPEN_RENAME_TRIES = 25;

/** After a pass: the count of rename passes in a row, and whether to ask for
 *  another (`again`). Every place named: the count back to 0, none. Unnamed: one
 *  more while the count stays within WV_OPEN_RENAME_TRIES. A count that cannot be
 *  read (NaN, negative) is 0; one above the bound (Infinity) is the bound -- never
 *  an endless run (review of b95135a1, nit C). */
export function wvOpenRenameNext(tries: number, unnamed: boolean): { tries: number; again: boolean } {
    if (!unnamed) return { tries: 0, again: false };
    let t = Number(tries);
    if (!(t > 0)) t = 0;
    else t = Math.min(Math.floor(t), WV_OPEN_RENAME_TRIES);
    const n = t + 1;
    return { tries: n, again: n <= WV_OPEN_RENAME_TRIES };
}

/** Whether a pass asked now (in `wait` ms; `soft`: a rename retry) takes the
 *  timer slot from the pending one (`pending`, null when none). A rename retry
 *  gives way to any other pass -- that pass reads every name again and asks for
 *  its own retry -- so a tab event's pass is never held back by one (review of
 *  b95135a1, nit A), and never replaces one. Between other passes, as before: a
 *  usual wait (`passMs` or less) joins the pending pass, a longer one (a close,
 *  which must come after the window has left the lists) puts it later. */
export function wvOpenScheduleReplaces(pending: { soft: boolean } | null, wait: number, soft: boolean, passMs: number): boolean {
    if (!pending) return true;
    if (soft) return false;
    if (pending.soft) return true;
    return Number(wait) > passMs;
}

/** The buttons each place marks: Tab for a tab here not beside, Split for the
 *  side beside this paper, Window for any other window. */
export function wvOpenMarkOf(places: WvOpenPlace[]): WvOpenMark {
    const m: WvOpenMark = { tab: false, split: false, window: false };
    for (const p of places || []) {
        if (!p) continue;
        if (!p.here) m.window = true;
        else if (p.beside) m.split = true;
        else m.tab = true;
    }
    return m;
}

/** A button's `data-wv-open` value: "here", "beside", "window", or null when
 *  `act`'s button is not marked. */
export function wvOpenMarkAttr(mark: WvOpenMark, act: WvOpenAct): "here" | "beside" | "window" | null {
    if (act === "tab") return mark.tab ? "here" : null;
    if (act === "split") return mark.split ? "beside" : null;
    return mark.window ? "window" : null;
}

/** The first of `list` by `better` (stable: a tie keeps the earlier one). */
function best(list: WvOpenPlace[], better: (a: WvOpenPlace, b: WvOpenPlace) => boolean): WvOpenPlace | null {
    let out: WvOpenPlace | null = null;
    for (const p of list) if (!out || better(p, out)) out = p;
    return out;
}

/** Within one window: its selected tab, else its first in tab order. */
function inWindow(list: WvOpenPlace[]): WvOpenPlace | null {
    return list.find((p) => p.selected) || best(list, (a, b) => a.order < b.order);
}

/** Among other windows: the most recently activated one (Zotero's own ordering,
 *  ZoteroPane.lastActivated; a tie keeps the first listed), then its own pick. */
function inOthers(list: WvOpenPlace[]): WvOpenPlace | null {
    const top = best(list, (a, b) => a.lastActivated > b.lastActivated);
    return top ? inWindow(list.filter((p) => p.winKey === top.winKey)) : null;
}

/** In the host window: the place on screen (selected or beside), else the first
 *  in tab order -- Zotero's own pick (tabs.js getTabIDByItemID). */
function inHere(list: WvOpenPlace[]): WvOpenPlace | null {
    return list.find((p) => p.selected || p.beside) || best(list, (a, b) => a.order < b.order);
}

/** The place `act`'s click reaches, or null (nothing to reach: the button's own
 *  open). Tab: this window first, else another window (question 1 of the
 *  design, "go there"). Window: another window only -- open in this window alone,
 *  nothing to reach: a new window (MJT 2026-12-26). Split: only the side
 *  already beside this paper; a tab elsewhere is moved there by the split's
 *  own open, and one only in another window gets a tab here, as before. */
export function wvOpenPick(places: WvOpenPlace[], act: WvOpenAct): WvOpenPlace | null {
    const all = (places || []).filter(Boolean);
    if (!all.length) return null;
    const here = all.filter((p) => p.here);
    const others = all.filter((p) => !p.here);
    if (act === "split") return here.find((p) => p.beside) || null;
    if (act === "window") return inOthers(others);
    return here.length ? inHere(here) : inOthers(others);
}

/** The tab Split's click lays beside the paper (open-where.ts _wvOpenBeside,
 *  through _wvOpenTabFor's `prefer`) and its tooltip names: the side already
 *  beside it, else this window's first tab of the document in tab order (the
 *  tab that moves) -- never the paper's own tab `fromTab` (its document gets a
 *  second view). Null: none here, the split opens a tab. ONE pick for the click
 *  and the words: they named two different tabs (review 2026-12-05). */
export function wvOpenSplitPick(places: WvOpenPlace[], fromTab?: string | null): WvOpenPlace | null {
    const here = (places || []).filter((p) => !!p && p.here && !!p.tabID && p.tabID !== fromTab);
    return here.find((p) => p.beside) || best(here, (a, b) => a.order < b.order);
}

/** One place per window other than `p`'s, in the order listed. */
function alsoOf(places: WvOpenPlace[], p: WvOpenPlace): WvOpenPlace[] {
    const seen = new Set<string>([p.winKey]);
    const out: WvOpenPlace[] = [];
    for (const q of places) {
        if (!q || seen.has(q.winKey)) continue;
        seen.add(q.winKey);
        out.push(q);
    }
    return out;
}

/** The tooltip `act`'s button takes while its document is open, or null for its
 *  own words (nothing open, or a Split that opens a tab here as before). The
 *  ids are weavero.ftl's; the module adds "Also open in …" from `also`.
 *  `fromTab`: the paper's own tab, which Split never takes (wvOpenSplitPick). */
export function wvOpenTipArgs(places: WvOpenPlace[], act: WvOpenAct, fromTab?: string | null): WvOpenTip | null {
    const all = (places || []).filter(Boolean);
    if (act === "split") {
        const p = wvOpenSplitPick(all, fromTab);
        if (!p) return null;
        return { id: p.beside ? "weavero-open-beside-go" : "weavero-open-split-move", args: { title: wvOpenTitle(p.title) }, place: p, also: alsoOf(all, p) };
    }
    const p = wvOpenPick(all, act);
    if (!p) return null;
    const also = alsoOf(all, p);
    if (p.tabID == null) return { id: "weavero-open-go-reader-window", args: { window: p.winName }, place: p, also };
    if (p.here) return { id: "weavero-open-go-tab", args: { title: wvOpenTitle(p.title) }, place: p, also };
    return { id: "weavero-open-go-tab-in", args: { title: wvOpenTitle(p.title), window: p.winName }, place: p, also };
}
