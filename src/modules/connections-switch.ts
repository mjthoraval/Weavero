// One section "Connections" or four (connections.ts): what the user had of the one design goes on in the other -- the
// place in the side navigation, in each window, and the lock. Done at the switch; as a default nobody pressed the switch,
// so it is done as Connections is first there: the lock as it is registered (_wvConnSecSync), the place as a window's side
// navigation is filled (backlinks.ts _wvSidenavPlaceOurs), the folds as the section is made in a window
// (connections.ts _wvConnSecInit), before anything of it is drawn there.

import { wvMainWins } from "../lib/windows";
import { wvConnOrderNext } from "../lib/conn-section";
import { WV_BL_PLUGIN_ID, WV_CONN_PANE_ID, WV_SIDENAV_ORDER } from "./backlinks";

/** The side navigation's order(s) as one section came to them. */
const PREF_ORDER = "weavero.itemPaneConnections.order";
/** The orders kept there: one a window, the last ones. */
const ORDERS_MOST = 20;
/** Set once Connections took a lock of the four. */
const PREF_LOCKED = "weavero.itemPaneConnections.locked";
/** Set once folds of the four were taken: by a window for itself where Zotero keeps folds per window (11). */
const PREF_FOLDS = "weavero.itemPaneConnections.folds";
/** The lines folded (connections.ts). */
const PREF_FOLDED = "weavero.itemPaneConnections.folded";
/** The lines the user opened by hand: a window that comes later with an old fold does not fold them again. */
const PREF_OPENED = "weavero.itemPaneConnections.opened";
const PREF = "weavero.itemPaneConnections";
/** The design the user chose by hand, "" for nobody who did. */
const PREF_CHOSEN = "weavero.itemPaneConnections.chosen";
/** The line that stands for each of the four. */
const LINE: Record<string, string> = { "weavero-references": "references", "weavero-citedby": "citing", "weavero-links": "links", "weavero-backlinks": "backlinks" };

type SideNav = Element & { getPersistedOrder?(): string[] };
type WinPrefs = { setForWindow?(win: Window, key: string, value: string): void };
type WinPane = { ZoteroPane?: { getWindowSettings?(): { prefs?: Record<string, unknown> } } };
interface LockHost {
    _wvPaneLockPref(view: string): string[];
    _wvPaneLockSetPref(view: string, ids: string[]): void;
    _wvPaneLockHeights(): Record<string, number>;
}

/** The four sections Connections stands for, by paneID, in their default order. */
export const wvConnFour = (): string[] => WV_SIDENAV_ORDER.filter((id) => id !== WV_CONN_PANE_ID);

function orders(): string[] {
    try { const a = JSON.parse(String(Zotero.Prefs.get(PREF_ORDER) || "[]")) as unknown; return Array.isArray(a) ? a.map(String) : []; }
    catch (e) { return []; }
}

/** `saved`, a window's order with Connections and the four: known, so that the four come back where they were. */
export function wvConnOrderKnow(saved: string[]): void {
    const all = orders(), now = saved.join(",");
    if (all.indexOf(now) < 0) Zotero.Prefs.set(PREF_ORDER, JSON.stringify(all.concat(now).slice(-ORDERS_MOST)));
}

/** The side navigation's order at the switch. To one: Connections right before the first of the four, whose ids stay
 *  in the saved order (they are Zotero's to keep: itemPaneSidenav.js persistOrder). To four: they are where they
 *  were -- unless an order was saved meanwhile (a section moved): Zotero wrote theirs at its end then, and they come
 *  back where Connections is, in the order they had. */
export function wvConnOrderSwitch(one: boolean): void {
    const wrote: string[] = [], known = orders();
    for (const win of wvMainWins() as unknown as Window[]) {
        const sn = (Array.from(win.document.querySelectorAll("item-pane-sidenav")) as SideNav[]).find((s) => typeof s.getPersistedOrder === "function");
        if (!sn) continue;   // no section order in this Zotero
        const saved = Array.from(sn.getPersistedOrder!() || []).map(String);
        const prefix = (win as unknown as { CSS: { escape(s: string): string } }).CSS.escape(WV_BL_PLUGIN_ID) + "-";
        const next = wvConnOrderNext(saved, one, prefix + WV_CONN_PANE_ID, wvConnFour().map((id) => prefix + id), known);
        if (one) wrote.push(next.join(","));
        if (next.join(",") === saved.join(",")) continue;
        const prefs = Zotero.Prefs as unknown as WinPrefs;
        if (typeof prefs.setForWindow === "function") prefs.setForWindow(win, "sidenav.order", next.join(","));
        else Zotero.Prefs.set("sidenav.order", next.join(","));
    }
    if (one && wrote.length) Zotero.Prefs.set(PREF_ORDER, JSON.stringify(Array.from(new Set(wrote))));
}

/** Connections takes the first of the four's locks, its edge and height, once; the four's stay in the list, for the
 *  day they are back (a section not there locks nothing: pane-lock.ts). */
export function wvConnLocksTake(P: LockHost): void {
    if (Zotero.Prefs.get(PREF_LOCKED)) return;
    let took = false;
    for (const view of ["library", "reader"]) {
        const list = P._wvPaneLockPref(view);
        const bare = (s: string) => s.replace(/^top:/, "");
        if (list.some((s) => bare(s) === WV_CONN_PANE_ID)) continue;
        const first = wvConnFour().map((id) => list.find((s) => bare(s) === id)).find((s) => !!s);
        if (!first) continue;
        P._wvPaneLockSetPref(view, list.concat((first.startsWith("top:") ? "top:" : "") + WV_CONN_PANE_ID));
        const hs = P._wvPaneLockHeights(), h = hs[bare(first)];
        if (h && !hs[WV_CONN_PANE_ID]) { hs[WV_CONN_PANE_ID] = h; Zotero.Prefs.set("weavero.paneLock.heights", JSON.stringify(hs)); }
        took = true;
    }
    if (took) Zotero.Prefs.set(PREF_LOCKED, "taken");
}

/** What `win` keeps of its own prefs, on Zotero 11; null where folds are one for every window. */
function winOwn(win: Window): Record<string, unknown> | null {
    const zp = (win as unknown as WinPane).ZoteroPane;
    return zp && typeof zp.getWindowSettings === "function" ? zp.getWindowSettings().prefs || {} : null;
}
/** The lines of the four's sections folded in `win`. */
function foldsIn(win: Window, own: Record<string, unknown> | null): string[] {
    const prefix = (win as unknown as { CSS: { escape(s: string): string } }).CSS.escape(WV_BL_PLUGIN_ID) + "-";
    return wvConnFour().filter((id) => { const k = "panes." + prefix + id + ".open"; return (own && k in own ? own[k] : Zotero.Prefs.get(k)) === false; }).map((id) => LINE[id]);
}
const linesOf = (pref: string): string[] => String(Zotero.Prefs.get(pref) || "").split(",").filter((k) => !!k);
/** `kinds` are folded lines from now on. True: one was not. */
function foldLines(kinds: string[]): boolean {
    const was = linesOf(PREF_FOLDED), more = kinds.filter((k) => was.indexOf(k) < 0);
    if (more.length) Zotero.Prefs.set(PREF_FOLDED, was.concat(more).join(","));
    return more.length > 0;
}

/** The user folded the line `kind` by hand, or opened it (`open`). */
export function wvConnLineByHand(kind: string, open: boolean): void {
    const rest = linesOf(PREF_OPENED).filter((k) => k !== kind);
    Zotero.Prefs.set(PREF_OPENED, (open ? rest.concat(kind) : rest).join(","));
}

/** The folds of the four become their lines', once, before the section draws in `win`: whoever had folded Citing Papers, so
 *  that OpenAlex is not asked, is not to be asked for by a line that came open (the master, 2026-12-27). The lines' folds are
 *  one for every window, the four's are a window's own on Zotero 11: folded in one is folded. A window opened from another
 *  has its mark; one that comes back from a state saved before (closed and reopened, a session) has none, and folds no line
 *  the user has opened since. True: a line was folded. */
export function wvConnFoldsTake(win: Window): boolean {
    // What the window keeps itself, not what it would read of the pref: another window's mark is not its own.
    const own = winOwn(win);
    if (own ? own[PREF_FOLDS] : Zotero.Prefs.get(PREF_FOLDS)) return false;
    const folds = foldsIn(win, own);
    if (!folds.length) return false;
    const prefs = Zotero.Prefs as unknown as WinPrefs;
    if (own && typeof prefs.setForWindow === "function") prefs.setForWindow(win, PREF_FOLDS, "taken"); else Zotero.Prefs.set(PREF_FOLDS, "taken");
    const opened = linesOf(PREF_OPENED);
    return foldLines(folds.filter((k) => opened.indexOf(k) < 0));
}
/** At every switch from the four to one, not only the first: Citing Papers folded at that moment, in any window, is a
 *  folded line, and OpenAlex is not asked by itself. The other three keep the lines' own folds. */
export function wvConnCitingFold(): void {
    wvConnLineByHand("citing", false);   // opened before the four came back: their section says it now
    if (wvMainWins().some((w) => foldsIn(w as unknown as Window, winOwn(w as unknown as Window)).indexOf("citing") >= 0)) foldLines(["citing"]);
}

/** The user chooses a design: known as a choice, so that another default later does not change it. Settings' radio writes
 *  the same mark (prefs/index.ts). */
export function wvConnChoose(to: "one" | "four"): void {
    Zotero.Prefs.set(PREF_CHOSEN, to);
    Zotero.Prefs.set(PREF, to);
}
/** At the start, once the defaults are there: the design is the one chosen by hand. Gecko keeps no value of the user's
 *  that is the default, so the pref alone does not tell. */
export function wvConnChosenKeep(): void {
    const to = Zotero.Prefs.get(PREF_CHOSEN);
    if ((to === "one" || to === "four") && Zotero.Prefs.get(PREF) !== to) Zotero.Prefs.set(PREF, to);
}
/** The design changed in another way (about:config, settings restored): that is the choice now. */
export function wvConnChosenFollow(): void {
    if (Zotero.Prefs.get(PREF_CHOSEN)) Zotero.Prefs.set(PREF_CHOSEN, String(Zotero.Prefs.get(PREF)));
}
